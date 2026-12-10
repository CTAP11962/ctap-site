// CTAP website server. Start it with:  npm start
// Settings come from a file called .env (copy .env.example) or from your host's settings page.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Load .env if it exists (built into Node 20.12+).
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try { process.loadEnvFile(envFile); } catch (e) { console.warn('Could not read .env:', e.message); }
}

const express = require('express');
const multer = require('multer');
const Database = require('better-sqlite3');

const PORT = parseInt(process.env.PORT || '3000', 10);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const MAX_UPLOAD_MB = parseInt(process.env.MAX_UPLOAD_MB || '25', 10);
const SEED_EXAMPLES = (process.env.SEED_EXAMPLES || 'true').toLowerCase() !== 'false';
const CONTENT_FILE = path.join(__dirname, 'content', 'ctap-content.json');
const COATS_FILE = path.join(__dirname, 'content', 'ctap-coats.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- Secret used to sign the admin login cookie ----------
let SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  const f = path.join(DATA_DIR, '.session-secret');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  SESSION_SECRET = fs.readFileSync(f, 'utf8').trim();
}

// ---------- Content (chairs, hats, lenses, boxes) ----------
let content = null;
let index = null;
function loadContent() {
  const raw = JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'));
  const chairs = new Map(), hats = new Map(), lenses = new Map();
  for (const c of raw.chairs) {
    chairs.set(c.id, c);
    for (const h of c.hats || []) hats.set(h.id, { ...h, chair: c.id });
    for (const l of c.lenses || []) lenses.set(l.id, { ...l, chair: c.id });
  }
  for (const l of raw.sharedLenses || []) lenses.set(l.id, l);
  content = raw;
  index = { chairs, hats, lenses };
}
loadContent();
fs.watchFile(CONTENT_FILE, { interval: 2000 }, () => {
  try { loadContent(); console.log('Content file reloaded.'); }
  catch (e) { console.error('Content file has an error, keeping the old version:', e.message); }
});
let coatsData = JSON.parse(fs.readFileSync(COATS_FILE, 'utf8'));
fs.watchFile(COATS_FILE, { interval: 2000 }, () => {
  try { coatsData = JSON.parse(fs.readFileSync(COATS_FILE, 'utf8')); console.log('Coats file reloaded.'); }
  catch (e) { console.error('Coats file has an error, keeping the old version:', e.message); }
});

// ---------- Database ----------
const db = new Database(path.join(DATA_DIR, 'ctap.db'));
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('file','link')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT,
  stored_name TEXT,
  original_name TEXT,
  mime TEXT,
  size INTEGER,
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  display_name TEXT,
  body TEXT NOT NULL,
  chairs TEXT NOT NULL DEFAULT '[]',
  hats TEXT NOT NULL DEFAULT '[]',
  lenses TEXT NOT NULL DEFAULT '[]',
  box TEXT,
  reaction TEXT,
  rating INTEGER,
  hidden INTEGER NOT NULL DEFAULT 0,
  is_example INTEGER NOT NULL DEFAULT 0,
  ip_hash TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_created ON comments(created_at);
`);

const REACTIONS = {
  resonates: 'Resonates',
  doesnt_fit: 'Doesn’t fit',
  question: 'Question',
  my_experience: 'My experience'
};

// ---------- Example data (first run only) ----------
function seed() {
  if (!SEED_EXAMPLES) return;
  const done = db.prepare("SELECT value FROM meta WHERE key='seeded'").get();
  if (done) return;
  const now = Date.now();
  const iso = (msAgo) => new Date(now - msAgo).toISOString();
  const H = 3600e3, D = 24 * H;
  const insRes = db.prepare(`INSERT INTO resources (kind,title,description,url,stored_name,original_name,mime,size,is_example,created_at)
    VALUES (@kind,@title,@description,@url,@stored_name,@original_name,@mime,@size,1,@created_at)`);
  const seedDir = path.join(__dirname, 'seed');
  const files = [
    { file: 'ctap-at-a-glance-example.pdf', title: 'Example: CTAP at a glance (PDF)', description: 'Example document. A one-page overview of chairs, hats, lenses, and boxes. Replace it with your own.', mime: 'application/pdf' },
    { file: 'chair-log-worksheet-example.docx', title: 'Example: Daily chair log worksheet (Word)', description: 'Example document. A simple worksheet for writing down the chair, hat, lens, and box you caught today.', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
  ];
  for (const f of files) {
    const src = path.join(seedDir, f.file);
    if (!fs.existsSync(src)) continue;
    const stored = crypto.randomBytes(12).toString('hex') + path.extname(f.file);
    fs.copyFileSync(src, path.join(UPLOAD_DIR, stored));
    insRes.run({ kind: 'file', title: f.title, description: f.description, url: null, stored_name: stored, original_name: f.file, mime: f.mime, size: fs.statSync(src).size, created_at: iso(3 * D) });
  }
  const links = [
    { title: 'Example: Find a Helpline (worldwide)', description: 'Example link. Free, confidential crisis lines by country.', url: 'https://findahelpline.com' },
    { title: 'Example: 988 Suicide & Crisis Lifeline (US)', description: 'Example link. Call or text 988 in the United States.', url: 'https://988lifeline.org' },
    { title: 'Example: PsyArXiv preprint server', description: 'Example link. Where the clinical version of CTAP can be posted for researchers.', url: 'https://osf.io/preprints/psyarxiv' }
  ];
  for (const l of links) insRes.run({ kind: 'link', ...l, stored_name: null, original_name: null, mime: null, size: null, created_at: iso(2 * D) });

  const insC = db.prepare(`INSERT INTO comments (display_name,body,chairs,hats,lenses,box,reaction,rating,is_example,created_at)
    VALUES (?,?,?,?,?,?,?,?,1,?)`);
  const ex = [
    ['Example: Sam', 'The grievance chair is me in traffic every single morning. Naming it out loud made me laugh, which kind of broke it.', ['grievance'], ['grievance-h1'], ['grievance-l1'], 'grievance', 'resonates', 5, 9 * D],
    ['Example: Priya', 'Is the comparison chair the same thing as envy, or is envy just one hat it hands you?', ['comparison'], ['comparison-h2'], [], null, 'question', null, 8 * D],
    ['', 'Example comment. Fear under anger, every argument with my brother. The anger is just the part he gets to see.', ['fearanger', 'grievance'], ['fearanger-h3', 'fearanger-h5'], ['fearanger-l2'], 'fearanger', 'my_experience', 4, 6 * D],
    ['Example: Dale', 'I don’t think nostalgia is always a box. Sometimes it’s just a nice memory.', ['nostalgia'], [], [], 'nostalgia', 'doesnt_fit', 3, 5 * D],
    ['Example: Rosa', 'Tried the two-breath witness thing before answering an email from my boss. Smaller spear, for sure.', ['witness', 'overwhelm'], ['witness-h1'], [], 'overwhelm', 'my_experience', 5, 3 * D],
    ['Example: J.', 'Global defect plus self-punishment. That combination explains my whole 20s.', ['defect', 'selfpun'], ['defect-h3', 'selfpun-h1'], ['defect-l2', 'x-past'], 'defect', 'resonates', 5, 2 * D],
    ['', 'Example comment. The quick fix chair with the 10-minute delay actually works for me with my phone.', ['addictive'], ['addictive-h5'], ['addictive-l1'], 'addictive', 'my_experience', 4, 20 * H],
    ['Example: Teo', 'How do you tell a hat from a lens when you are in the middle of it?', ['curiosity'], [], [], null, 'question', null, 6 * H]
  ];
  for (const e of ex) insC.run(e[0], e[1], JSON.stringify(e[2]), JSON.stringify(e[3]), JSON.stringify(e[4]), e[5], e[6], e[7], iso(e[8]));
  db.prepare("INSERT OR REPLACE INTO meta (key,value) VALUES ('seeded', ?)").run(new Date().toISOString());
  console.log('Added example resources and comments (marked “Example”).');
}
seed();

// ---------- Helpers ----------
const parseJSON = (s) => { try { return JSON.parse(s || '[]'); } catch { return []; } };
function label(kind, id) {
  if (kind === 'chair') return index.chairs.get(id)?.name || id;
  if (kind === 'hat') return index.hats.get(id)?.text || id;
  if (kind === 'lens') return index.lenses.get(id)?.label || id;
  if (kind === 'box') return index.chairs.get(id)?.box?.name || id;
  return id;
}
function publicComment(r, admin = false) {
  const chairs = parseJSON(r.chairs), hats = parseJSON(r.hats), lenses = parseJSON(r.lenses);
  const out = {
    id: r.id,
    name: r.display_name || '',
    body: r.body,
    chairs: chairs.map((id) => ({ id, label: label('chair', id) })),
    hats: hats.map((id) => ({ id, label: label('hat', id) })),
    lenses: lenses.map((id) => ({ id, label: label('lens', id) })),
    box: r.box ? { id: r.box, label: label('box', r.box) } : null,
    reaction: r.reaction ? { id: r.reaction, label: REACTIONS[r.reaction] || r.reaction } : null,
    rating: r.rating,
    isExample: !!r.is_example,
    createdAt: r.created_at
  };
  if (admin) out.hidden = !!r.hidden;
  return out;
}
const ipHash = (ip) => crypto.createHmac('sha256', SESSION_SECRET).update(String(ip || '')).digest('hex').slice(0, 16);
const cleanText = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);

// Simple in-memory rate limiter: allow `max` hits per `windowMs` per key.
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { buckets.set(key, arr); return false; }
  arr.push(now); buckets.set(key, arr); return true;
}
setInterval(() => { const now = Date.now(); for (const [k, a] of buckets) if (!a.some((t) => now - t < 3600e3)) buckets.delete(k); }, 600e3).unref();

// ---------- Admin login (signed cookie) ----------
const COOKIE = 'ctap_admin';
const sign = (v) => crypto.createHmac('sha256', SESSION_SECRET + '|' + ADMIN_PASSWORD).update(v).digest('hex');
function makeToken() { const exp = String(Date.now() + 12 * 3600e3); return exp + '.' + sign(exp); }
function readCookie(req, name) {
  const h = req.headers.cookie || '';
  for (const part of h.split(';')) { const [k, ...v] = part.trim().split('='); if (k === name) return decodeURIComponent(v.join('=')); }
  return null;
}
function isAdmin(req) {
  if (!ADMIN_PASSWORD) return false;
  const t = readCookie(req, COOKIE); if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Please log in as admin.' });
  // Basic cross-site protection for changes: browsers can't add this header cross-site without permission.
  if (req.method !== 'GET' && req.get('X-CTAP-Admin') !== '1') return res.status(403).json({ error: 'Missing admin header.' });
  next();
}

// ---------- Live updates (Server-Sent Events) ----------
const clients = new Set();
function stats() {
  const rows = db.prepare('SELECT * FROM comments WHERE hidden = 0').all();
  const count = (arr) => { const m = {}; for (const x of arr) m[x] = (m[x] || 0) + 1; return m; };
  // Items that share a label (e.g. the same lens listed under two chairs) are counted together.
  const top = (m, kind, n = 10) => {
    const byLabel = new Map();
    for (const [id, c] of Object.entries(m)) {
      const l = label(kind, id); const cur = byLabel.get(l) || { id, label: l, count: 0 };
      cur.count += c; byLabel.set(l, cur);
    }
    return [...byLabel.values()].sort((a, b) => b.count - a.count).slice(0, n);
  };
  const chairM = count(rows.flatMap((r) => parseJSON(r.chairs)));
  const hatM = count(rows.flatMap((r) => parseJSON(r.hats)));
  const lensM = count(rows.flatMap((r) => parseJSON(r.lenses)));
  const boxM = count(rows.filter((r) => r.box).map((r) => r.box));
  const reactions = Object.keys(REACTIONS).map((id) => ({ id, label: REACTIONS[id], count: rows.filter((r) => r.reaction === id).length }));
  const rated = rows.filter((r) => r.rating);
  const ratingDist = [1, 2, 3, 4, 5].map((n) => ({ rating: n, count: rated.filter((r) => r.rating === n).length }));
  // Comments per day, last 30 days (UTC dates)
  const days = [];
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  for (let i = 29; i >= 0; i--) { const d = new Date(today.getTime() - i * 864e5); days.push(d.toISOString().slice(0, 10)); }
  const perDay = count(rows.map((r) => r.created_at.slice(0, 10)));
  const recent = db.prepare('SELECT * FROM comments WHERE hidden = 0 ORDER BY created_at DESC, id DESC LIMIT 12').all().map((r) => publicComment(r));
  return {
    total: rows.length,
    ratedCount: rated.length,
    averageRating: rated.length ? Math.round((rated.reduce((s, r) => s + r.rating, 0) / rated.length) * 100) / 100 : null,
    topChairs: top(chairM, 'chair'), topHats: top(hatM, 'hat', 8), topLenses: top(lensM, 'lens', 8), topBoxes: top(boxM, 'box', 8),
    reactions, ratingDist,
    overTime: days.map((d) => ({ date: d, count: perDay[d] || 0 })),
    recent,
    watching: clients.size,
    updatedAt: new Date().toISOString()
  };
}
function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}
let statsTimer = null;
function pushStats() { // small debounce so bursts send one update
  clearTimeout(statsTimer);
  statsTimer = setTimeout(() => broadcast('stats', stats()), 150);
}

// ---------- App ----------
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'self'");
  next();
});
app.use(express.json({ limit: '100kb' }));
// The pages read their wording from these two scripts. When the server is running they are
// built fresh from the JSON files, so edits show up without rebuilding anything.
app.get('/js/content-data.js', (req, res) => { res.type('application/javascript').set('Cache-Control', 'no-cache').send('window.CTAP_CONTENT = ' + JSON.stringify(content) + ';\n'); });
app.get('/js/coats-data.js', (req, res) => { res.type('application/javascript').set('Cache-Control', 'no-cache').send('window.CTAP_COATS = ' + JSON.stringify(coatsData) + ';\n'); });
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/content', (req, res) => res.json(content));

// Resources
const resourceOut = (r) => ({
  id: r.id, kind: r.kind, title: r.title, description: r.description,
  url: r.kind === 'link' ? r.url : `/api/resources/${r.id}/download`,
  fileName: r.original_name, mime: r.mime, size: r.size, isExample: !!r.is_example, createdAt: r.created_at
});
app.get('/api/resources', (req, res) => {
  res.json(db.prepare('SELECT * FROM resources ORDER BY created_at DESC, id DESC').all().map(resourceOut));
});
app.get('/api/resources/:id/download', (req, res) => {
  const r = db.prepare("SELECT * FROM resources WHERE id = ? AND kind = 'file'").get(req.params.id);
  if (!r) return res.status(404).send('Not found');
  const file = path.join(UPLOAD_DIR, path.basename(r.stored_name));
  if (!fs.existsSync(file)) return res.status(404).send('File missing');
  res.download(file, r.original_name);
});

const ALLOWED_EXT = ['.pdf', '.doc', '.docx', '.odt', '.rtf', '.txt', '.md', '.ppt', '.pptx', '.xls', '.xlsx', '.csv', '.epub', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.mp3', '.m4a', '.mp4', '.zip'];
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ALLOWED_EXT.includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('That file type is not allowed. Allowed: ' + ALLOWED_EXT.join(' ')), ok);
  }
});

app.post('/api/admin/login', (req, res) => {
  if (!ADMIN_PASSWORD) return res.status(503).json({ error: 'Admin is switched off. Set ADMIN_PASSWORD (see README) and restart.' });
  if (!rateLimit('login:' + req.ip, 10, 15 * 60e3)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
  const given = Buffer.from(String(req.body?.password || ''));
  const want = Buffer.from(ADMIN_PASSWORD);
  const ok = given.length === want.length && crypto.timingSafeEqual(given, want);
  if (!ok) return res.status(401).json({ error: 'Wrong password.' });
  res.cookie(COOKIE, makeToken(), { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: 12 * 3600e3, path: '/' });
  res.json({ ok: true });
});
app.post('/api/admin/logout', (req, res) => { res.clearCookie(COOKIE, { path: '/' }); res.json({ ok: true }); });
app.get('/api/admin/me', (req, res) => res.json({ admin: isAdmin(req), adminEnabled: !!ADMIN_PASSWORD }));

app.post('/api/admin/resources', requireAdmin, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? `File is bigger than ${MAX_UPLOAD_MB} MB.` : err.message });
    const kind = req.body.kind === 'link' ? 'link' : 'file';
    const title = cleanText(req.body.title, 200);
    const description = cleanText(req.body.description, 2000);
    const cleanup = () => { if (req.file) fs.unlink(req.file.path, () => {}); };
    if (!title) { cleanup(); return res.status(400).json({ error: 'Please give it a title.' }); }
    let url = null;
    if (kind === 'link') {
      cleanup();
      try { const u = new URL(String(req.body.url || '').trim()); if (!['http:', 'https:'].includes(u.protocol)) throw 0; url = u.toString(); }
      catch { return res.status(400).json({ error: 'Please enter a full web address starting with https://' }); }
    } else if (!req.file) return res.status(400).json({ error: 'Please choose a file to upload.' });
    const info = db.prepare(`INSERT INTO resources (kind,title,description,url,stored_name,original_name,mime,size,is_example,created_at)
      VALUES (?,?,?,?,?,?,?,?,0,?)`).run(kind, title, description, url,
      req.file ? req.file.filename : null, req.file ? cleanText(req.file.originalname, 200) : null,
      req.file ? req.file.mimetype : null, req.file ? req.file.size : null, new Date().toISOString());
    const row = db.prepare('SELECT * FROM resources WHERE id = ?').get(info.lastInsertRowid);
    broadcast('resources', { changed: true });
    res.json(resourceOut(row));
  });
});
app.put('/api/admin/resources/:id', requireAdmin, (req, res) => {
  const title = cleanText(req.body?.title, 200), description = cleanText(req.body?.description, 2000);
  if (!title) return res.status(400).json({ error: 'Please give it a title.' });
  const r = db.prepare('UPDATE resources SET title=?, description=? WHERE id=?').run(title, description, req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Not found' });
  broadcast('resources', { changed: true });
  res.json({ ok: true });
});
app.delete('/api/admin/resources/:id', requireAdmin, (req, res) => {
  const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Not found' });
  if (r.stored_name) fs.unlink(path.join(UPLOAD_DIR, path.basename(r.stored_name)), () => {});
  db.prepare('DELETE FROM resources WHERE id = ?').run(r.id);
  broadcast('resources', { changed: true });
  res.json({ ok: true });
});

// Comments
app.get('/api/comments', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '50', 10) || 50, 200);
  const before = parseInt(req.query.before || '0', 10);
  const rows = before
    ? db.prepare('SELECT * FROM comments WHERE hidden = 0 AND id < ? ORDER BY id DESC LIMIT ?').all(before, limit)
    : db.prepare('SELECT * FROM comments WHERE hidden = 0 ORDER BY id DESC LIMIT ?').all(limit);
  res.json(rows.map((r) => publicComment(r)));
});

app.post('/api/comments', (req, res) => {
  const b = req.body || {};
  // Honeypot: real people never see or fill the "website" box. Pretend it worked so bots move on.
  if (b.website) return res.json({ ok: true });
  // Bots tend to submit instantly. People take at least a couple of seconds.
  const startedAt = Number(b.startedAt || 0);
  if (startedAt && Date.now() - startedAt < 2500) return res.status(400).json({ error: 'That was fast. Please take a moment and try again.' });
  const key = 'c:' + req.ip;
  if (!rateLimit(key + ':burst', 1, 15e3) || !rateLimit(key, 6, 10 * 60e3)) {
    return res.status(429).json({ error: 'You’re posting very quickly. Please wait a few minutes and try again.' });
  }
  const body = cleanText(b.body, 2000);
  if (body.length < 2) return res.status(400).json({ error: 'Please write a comment first.' });
  const links = (body.match(/https?:\/\//gi) || []).length;
  if (links > 2) return res.status(400).json({ error: 'Please include no more than two links.' });
  const name = cleanText(b.name, 60);
  const pick = (arr, map, max) => [...new Set((Array.isArray(arr) ? arr : []).map(String))].filter((id) => map.has(id)).slice(0, max);
  const chairs = pick(b.chairs, index.chairs, 4);
  const hats = pick(b.hats, index.hats, 8);
  const lenses = pick(b.lenses, index.lenses, 8);
  const box = b.box && index.chairs.has(String(b.box)) ? String(b.box) : null;
  const reaction = REACTIONS[b.reaction] ? b.reaction : null;
  const rating = Number.isInteger(Number(b.rating)) && Number(b.rating) >= 1 && Number(b.rating) <= 5 ? Number(b.rating) : null;
  const info = db.prepare(`INSERT INTO comments (display_name,body,chairs,hats,lenses,box,reaction,rating,ip_hash,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(name || null, body, JSON.stringify(chairs), JSON.stringify(hats), JSON.stringify(lenses), box, reaction, rating, ipHash(req.ip), new Date().toISOString());
  const c = publicComment(db.prepare('SELECT * FROM comments WHERE id = ?').get(info.lastInsertRowid));
  broadcast('comment', c);
  pushStats();
  res.status(201).json(c);
});

app.get('/api/stats', (req, res) => res.json(stats()));

app.get('/api/stream', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  clients.add(res);
  res.write(`event: stats\ndata: ${JSON.stringify(stats())}\n\n`);
  const ping = setInterval(() => res.write(': ping\n\n'), 25e3);
  req.on('close', () => { clearInterval(ping); clients.delete(res); broadcast('watching', { watching: clients.size }); });
  broadcast('watching', { watching: clients.size });
});

// Admin: comments
app.get('/api/admin/comments', requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT * FROM comments ORDER BY id DESC LIMIT 1000').all().map((r) => publicComment(r, true)));
});
app.patch('/api/admin/comments/:id', requireAdmin, (req, res) => {
  const r = db.prepare('UPDATE comments SET hidden = ? WHERE id = ?').run(req.body?.hidden ? 1 : 0, req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Not found' });
  broadcast('comments-changed', { id: Number(req.params.id) });
  pushStats();
  res.json({ ok: true });
});
app.delete('/api/admin/comments/:id', requireAdmin, (req, res) => {
  const r = db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Not found' });
  broadcast('comments-changed', { id: Number(req.params.id) });
  pushStats();
  res.json({ ok: true });
});
app.post('/api/admin/remove-examples', requireAdmin, (req, res) => {
  const files = db.prepare('SELECT stored_name FROM resources WHERE is_example = 1 AND stored_name IS NOT NULL').all();
  for (const f of files) fs.unlink(path.join(UPLOAD_DIR, path.basename(f.stored_name)), () => {});
  const a = db.prepare('DELETE FROM resources WHERE is_example = 1').run().changes;
  const b = db.prepare('DELETE FROM comments WHERE is_example = 1').run().changes;
  broadcast('resources', { changed: true }); broadcast('comments-changed', {}); pushStats();
  res.json({ ok: true, resourcesRemoved: a, commentsRemoved: b });
});

// Admin: export
function exportRows() {
  return db.prepare('SELECT * FROM comments ORDER BY id').all().map((r) => {
    const c = publicComment(r, true);
    return {
      id: c.id, created_at: c.createdAt, display_name: c.name, comment: c.body,
      chairs: c.chairs.map((x) => x.label).join('; '), chair_ids: c.chairs.map((x) => x.id).join('; '),
      hats: c.hats.map((x) => x.label).join('; '), hat_ids: c.hats.map((x) => x.id).join('; '),
      lenses: c.lenses.map((x) => x.label).join('; '), lens_ids: c.lenses.map((x) => x.id).join('; '),
      box: c.box ? c.box.label : '', box_id: c.box ? c.box.id : '',
      reaction: c.reaction ? c.reaction.label : '', rating: c.rating ?? '',
      hidden: c.hidden ? 'yes' : 'no', example: c.isExample ? 'yes' : 'no'
    };
  });
}
const stamp = () => new Date().toISOString().slice(0, 10);
app.get('/api/admin/export.json', requireAdmin, (req, res) => {
  res.set('Content-Disposition', `attachment; filename="ctap-comments-${stamp()}.json"`);
  res.json({ exportedAt: new Date().toISOString(), comments: exportRows(), stats: stats() });
});
app.get('/api/admin/export.csv', requireAdmin, (req, res) => {
  const rows = exportRows();
  const cols = rows[0] ? Object.keys(rows[0]) : ['id', 'created_at', 'display_name', 'comment'];
  const esc = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = '\uFEFF' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n');
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="ctap-comments-${stamp()}.csv"`);
  res.send(csv);
});
// Admin: download a backup copy of the database
app.get('/api/admin/backup.db', requireAdmin, async (req, res) => {
  const tmp = path.join(DATA_DIR, `backup-${Date.now()}.db`);
  try {
    await db.backup(tmp);
    res.download(tmp, `ctap-backup-${stamp()}.db`, () => fs.unlink(tmp, () => {}));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

app.listen(PORT, () => {
  console.log(`CTAP site is running. Open http://localhost:${PORT} in your browser.`);
  console.log(`Data folder: ${DATA_DIR}`);
  if (!ADMIN_PASSWORD) console.log('Admin is OFF. Set ADMIN_PASSWORD in .env (see README) to turn it on.');
});
