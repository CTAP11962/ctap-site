// Comments page: posting form with optional tags, and a live list.
'use strict';
(async function () {
  if (window.CTAP.offline) return; // needs the server; the page shows a note instead
  const { el, api, content, ago, fmtDate, announce } = window.CTAP;
  const C = await content();
  const REACTIONS = [['resonates', 'Resonates'], ['doesnt_fit', 'Doesn’t fit'], ['question', 'Question'], ['my_experience', 'My experience']];
  const form = document.getElementById('comment-form');
  const sel = { chairs: [], hats: [], lenses: [] };
  const startedAt = Date.now();

  function chip(type, name, value, text, checked, onchange) {
    const i = el('input', { type, name, value, checked: !!checked });
    const l = el('label', { class: 'chip' + (checked ? ' checked' : '') }, i, text);
    i.addEventListener('change', () => { onchange(i.checked); if (type === 'radio') l.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('checked', c.querySelector('input').checked)); else l.classList.toggle('checked', i.checked); });
    return l;
  }
  function toggle(arr, v, on) { const i = arr.indexOf(v); if (on && i < 0) arr.push(v); if (!on && i >= 0) arr.splice(i, 1); }

  function drawChairs() {
    document.getElementById('c-chairs').replaceChildren(...C.chairs.map((c) => chip('checkbox', 'chairs', c.id, c.name, sel.chairs.includes(c.id), (on) => {
      if (on && sel.chairs.length >= 4) { announce('You can tag up to four chairs.'); drawChairs(); return; }
      toggle(sel.chairs, c.id, on); drawDependent();
    })));
  }
  function drawDependent() {
    const chairs = sel.chairs.map((id) => C.byId[id]);
    const hats = chairs.flatMap((c) => c.hats);
    const lenses = chairs.flatMap((c) => c.lenses).concat((C.sharedLenses || []).filter((l) => l.chairs.some((id) => sel.chairs.includes(id))));
    sel.hats = sel.hats.filter((h) => hats.some((x) => x.id === h));
    sel.lenses = sel.lenses.filter((h) => lenses.some((x) => x.id === h));
    document.getElementById('c-hats-hint').hidden = !!hats.length;
    document.getElementById('c-lenses-hint').hidden = !!lenses.length;
    document.getElementById('c-hats').replaceChildren(...hats.map((h) => chip('checkbox', 'hats', h.id, '“' + h.text + '”', sel.hats.includes(h.id), (on) => toggle(sel.hats, h.id, on))));
    const seen = new Set();
    document.getElementById('c-lenses').replaceChildren(...lenses.filter((l) => !seen.has(l.label) && seen.add(l.label)).map((l) => chip('checkbox', 'lenses', l.id, l.label, sel.lenses.includes(l.id), (on) => toggle(sel.lenses, l.id, on))));
    const box = document.getElementById('c-box'); const cur = box.value;
    box.replaceChildren(el('option', { value: '' }, 'No box'), ...C.chairs.map((c) => el('option', { value: c.id }, c.box.name + (sel.chairs.includes(c.id) ? '  (your chair)' : ''))));
    box.value = cur;
  }
  document.getElementById('c-reaction').append(chip('radio', 'reaction', '', 'None', true, () => {}), ...REACTIONS.map(([v, t]) => chip('radio', 'reaction', v, t, false, () => {})));
  document.getElementById('c-rating').append(chip('radio', 'rating', '', 'No rating', true, () => {}), ...[1, 2, 3, 4, 5].map((n) => chip('radio', 'rating', String(n), '★'.repeat(n) + ' ' + n, false, () => {})));

  // Coming from the tool's "Share in the comments" button?
  try {
    const share = JSON.parse(localStorage.getItem('ctap.share') || 'null');
    if (share) {
      sel.chairs = (share.chairs || []).filter((id) => C.byId[id]).slice(0, 4);
      sel.hats = (share.hats || []).filter((id) => C.hatById[id]); sel.lenses = (share.lenses || []).filter((id) => C.lensById[id]);
      localStorage.removeItem('ctap.share');
      document.getElementById('c-meta').open = true; document.getElementById('c-prefill-note').hidden = false;
      setTimeout(() => { if (share.box) document.getElementById('c-box').value = share.box; }, 0);
    }
  } catch { /* ignore */ }
  const keepH = sel.hats.slice(), keepL = sel.lenses.slice();
  drawChairs(); sel.hats = keepH; sel.lenses = keepL; drawDependent();

  const body = document.getElementById('c-body'), count = document.getElementById('c-count');
  body.addEventListener('input', () => { count.textContent = body.value.length + ' / 2000'; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.getElementById('c-status');
    status.className = 'status';
    if (body.value.trim().length < 2) { status.className = 'status error'; status.textContent = 'Please write a comment first.'; body.focus(); return; }
    const fd = new FormData(form);
    const payload = {
      name: fd.get('name'), body: body.value, website: fd.get('website'), startedAt,
      chairs: sel.chairs, hats: sel.hats, lenses: sel.lenses, box: document.getElementById('c-box').value || null,
      reaction: fd.get('reaction') || null, rating: fd.get('rating') ? Number(fd.get('rating')) : null
    };
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true; status.textContent = 'Posting…';
    try {
      await api('/api/comments', { method: 'POST', body: payload });
      status.className = 'status ok'; status.textContent = 'Thanks. Your comment is posted, and the live charts just updated.';
      body.value = ''; count.textContent = '0 / 2000';
    } catch (err) { status.className = 'status error'; status.textContent = err.message; }
    finally { btn.disabled = false; }
  });

  // ---------- List ----------
  const list = document.getElementById('comment-list');
  const more = document.getElementById('more');
  let oldest = 0;
  function item(c, isNew) {
    return el('li', { class: 'comment' + (isNew ? ' new' : ''), id: 'comment-' + c.id },
      el('header', {}, el('span', { class: 'who' }, c.name || 'Anonymous'), c.isExample ? el('span', { class: 'badge example' }, 'Example') : null,
        el('time', { class: 'when', datetime: c.createdAt, title: fmtDate(c.createdAt) }, ago(c.createdAt)),
        c.rating ? el('span', { class: 'stars', 'aria-label': `Rated ${c.rating} out of 5` }, '★'.repeat(c.rating) + '☆'.repeat(5 - c.rating)) : null),
      el('div', { class: 'body' }, c.body),
      el('div', { class: 'tags' },
        c.reaction ? el('span', { class: 'tag reaction' }, c.reaction.label) : null,
        c.chairs.map((x) => el('span', { class: 'tag' }, 'Chair: ' + x.label)),
        c.hats.map((x) => el('span', { class: 'tag' }, 'Hat: “' + x.label + '”')),
        c.lenses.map((x) => el('span', { class: 'tag' }, 'Lens: ' + x.label)),
        c.box ? el('span', { class: 'tag' }, 'Box: ' + c.box.label) : null));
  }
  async function load(append) {
    const rows = await api('/api/comments?limit=30' + (append && oldest ? '&before=' + oldest : ''));
    if (!append) list.replaceChildren();
    if (!rows.length && !append) list.append(el('li', { class: 'muted' }, 'No comments yet. Be the first.'));
    rows.forEach((c) => list.append(item(c)));
    if (rows.length) oldest = rows[rows.length - 1].id;
    more.hidden = rows.length < 30;
  }
  more.addEventListener('click', () => load(true));
  await load();

  const live = document.getElementById('c-live');
  const es = new EventSource('/api/stream');
  es.onopen = () => { live.textContent = '· live'; };
  es.onerror = () => { live.textContent = '· reconnecting…'; };
  es.addEventListener('comment', (ev) => {
    const c = JSON.parse(ev.data);
    if (document.getElementById('comment-' + c.id)) return;
    const empty = list.querySelector('li.muted'); if (empty) empty.remove();
    list.prepend(item(c, true));
  });
  es.addEventListener('comments-changed', () => load());
})();
