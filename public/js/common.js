// Shared helpers used by every page.
'use strict';
window.CTAP = (function () {
  // Build DOM safely (text is always set with textContent, never as HTML).
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, '');
      else n.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid === null || kid === undefined || kid === false) continue;
      n.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return n;
  }
  async function api(url, opts = {}) {
    const o = { credentials: 'same-origin', ...opts, headers: { ...(opts.headers || {}) } };
    if (o.body && !(o.body instanceof FormData) && typeof o.body !== 'string') { o.body = JSON.stringify(o.body); o.headers['Content-Type'] = 'application/json'; }
    if (o.admin) { o.headers['X-CTAP-Admin'] = '1'; delete o.admin; }
    const r = await fetch(url, o);
    let data = null;
    try { data = await r.json(); } catch { /* not JSON */ }
    if (!r.ok) throw new Error((data && data.error) || ('Something went wrong (' + r.status + ')'));
    return data;
  }
  // True when the page was opened by double-clicking the file (no server).
  const offline = location.protocol === 'file:';
  let contentPromise = null;
  function content() {
    // content-data.js sets window.CTAP_CONTENT, so this works with or without the server.
    const load = window.CTAP_CONTENT ? Promise.resolve(JSON.parse(JSON.stringify(window.CTAP_CONTENT))) : api('/api/content');
    if (!contentPromise) contentPromise = load.then((c) => {
      c.byId = {}; c.hatById = {}; c.lensById = {};
      for (const ch of c.chairs) {
        c.byId[ch.id] = ch;
        for (const h of ch.hats) c.hatById[h.id] = { ...h, chair: ch.id };
        for (const l of ch.lenses) c.lensById[l.id] = { ...l, chair: ch.id };
      }
      for (const l of c.sharedLenses || []) c.lensById[l.id] = l;
      return c;
    });
    return contentPromise;
  }
  let coatsCache = null;
  function coats() {
    if (coatsCache) return coatsCache;
    const d = JSON.parse(JSON.stringify(window.CTAP_COATS || { clusters: [], coats: [] }));
    d.byId = {}; d.clusterById = {};
    for (const c of d.clusters) d.clusterById[c.id] = c;
    for (const c of d.coats) d.byId[c.id] = c;
    d.step = (n) => d.steps.find((s) => s.n === Number(n));
    d.phantom = (id) => d.phantoms.find((p) => p.id === id);
    coatsCache = d; return d;
  }
  // Saved history: one list in this browser's localStorage, shared by the tool, the coat check and the four-coats exercise.
  const HKEY = 'ctap.snapshots.v1';
  const history = {
    list() { try { return (JSON.parse(localStorage.getItem(HKEY)) || {}).list || []; } catch { return []; } },
    save(list) { localStorage.setItem(HKEY, JSON.stringify({ list: list.slice(-300) })); },
    add(entry) { const l = history.list(); const e = { id: Date.now() + Math.floor(Math.random() * 1000), at: new Date().toISOString(), ...entry }; l.push(e); history.save(l); return e; },
    remove(id) { history.save(history.list().filter((e) => String(e.id) !== String(id))); },
    clearAll() {
      for (const store of [localStorage, sessionStorage]) {
        Object.keys(store).filter((k) => k.startsWith('ctap.')).forEach((k) => store.removeItem(k));
      }
    }
  };
  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function ago(iso) {
    const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    if (s < 86400 * 14) return Math.round(s / 86400) + ' days ago';
    return fmtDate(iso);
  }
  function fmtSize(n) { if (!n && n !== 0) return ''; if (n < 1024) return n + ' B'; if (n < 1048576) return (n / 1024).toFixed(0) + ' KB'; return (n / 1048576).toFixed(1) + ' MB'; }
  function download(filename, text, type = 'text/plain') {
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: filename });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function announce(msg) {
    let live = document.getElementById('sr-live');
    if (!live) { live = el('div', { id: 'sr-live', class: 'sr-only', 'aria-live': 'polite' }); document.body.append(live); }
    live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 50);
  }
  // Mobile menu
  document.addEventListener('DOMContentLoaded', () => {
    const t = document.querySelector('.nav-toggle'), nav = document.getElementById('site-nav');
    if (t && nav) t.addEventListener('click', () => { const open = nav.classList.toggle('open'); t.setAttribute('aria-expanded', String(open)); });
    const y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear();
    if (offline) document.querySelectorAll('.server-only-note').forEach((n) => { n.hidden = false; });
  });
  return { el, api, content, coats, history, offline, fmtDate, ago, fmtSize, download, announce };
})();
