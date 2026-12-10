// Resources page: lists documents and links added by the admin. Updates live.
'use strict';
(function () {
  if (window.CTAP.offline) return; // needs the server; the page shows a note instead
  const { el, api, fmtSize, fmtDate } = window.CTAP;
  const ext = (n) => (n || '').split('.').pop().toUpperCase().slice(0, 4);
  async function load() {
    const list = await api('/api/resources');
    const docs = list.filter((r) => r.kind === 'file'), links = list.filter((r) => r.kind === 'link');
    const item = (r) => el('li', { class: 'res-item' },
      el('span', { class: 'icon', 'aria-hidden': 'true' }, r.kind === 'file' ? ext(r.fileName) : 'LINK'),
      el('div', { class: 'info' }, el('h3', {}, r.title, r.isExample ? el('span', { class: 'badge example' }, 'Example') : null),
        r.description ? el('p', {}, r.description) : null,
        el('p', { class: 'small muted' }, r.kind === 'file' ? `${r.fileName} · ${fmtSize(r.size)} · added ${fmtDate(r.createdAt)}` : new URL(r.url).hostname)),
      r.kind === 'file'
        ? el('a', { class: 'btn small', href: r.url, download: r.fileName }, 'Download', el('span', { class: 'sr-only' }, ' ' + r.title))
        : el('a', { class: 'btn small secondary', href: r.url, target: '_blank', rel: 'noopener' }, 'Open link', el('span', { class: 'sr-only' }, ' ' + r.title + ' (opens in a new tab)')));
    document.getElementById('docs').replaceChildren(...(docs.length ? docs.map(item) : [el('li', { class: 'muted' }, 'No documents yet.')]));
    document.getElementById('links').replaceChildren(...(links.length ? links.map(item) : [el('li', { class: 'muted' }, 'No links yet.')]));
  }
  load().catch((e) => { document.getElementById('docs').replaceChildren(el('li', { class: 'status error' }, e.message)); });
  const es = new EventSource('/api/stream');
  es.addEventListener('resources', () => load());
})();
