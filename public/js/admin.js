// Admin page: log in, add/remove resources, moderate comments, export.
'use strict';
(function () {
  if (window.CTAP.offline) return; // needs the server; the page shows a note instead
  const { el, api, fmtDate, fmtSize } = window.CTAP;
  const $ = (id) => document.getElementById(id);
  const A = (url, opts = {}) => api(url, { ...opts, admin: true });

  async function init() {
    const me = await api('/api/admin/me');
    $('login').hidden = me.admin || !me.adminEnabled; $('disabled').hidden = me.adminEnabled; $('dash').hidden = !me.admin;
    if (me.admin) { loadResources(); loadComments(); }
  }
  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api('/api/admin/login', { method: 'POST', body: { password: $('pw').value } }); $('pw').value = ''; init(); }
    catch (err) { $('login-status').className = 'status error'; $('login-status').textContent = err.message; }
  });
  $('logout').addEventListener('click', async () => { await api('/api/admin/logout', { method: 'POST' }); init(); });

  // Add resource
  const form = $('res-form');
  form.addEventListener('change', (e) => {
    if (e.target.name !== 'kind') return;
    const link = form.kind.value === 'link';
    $('file-field').hidden = link; $('url-field').hidden = !link;
    form.querySelectorAll('.chip').forEach((c) => c.classList.toggle('checked', c.querySelector('input').checked));
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = $('res-status'); st.className = 'status'; st.textContent = 'Saving…';
    const fd = new FormData(form);
    if (form.kind.value === 'link') fd.delete('file');
    try {
      await A('/api/admin/resources', { method: 'POST', body: fd });
      st.className = 'status ok'; st.textContent = 'Added. It’s on the Resources page now.';
      form.reset(); form.dispatchEvent(new Event('change')); $('file-field').hidden = false; $('url-field').hidden = true;
      form.querySelectorAll('.chip').forEach((c) => c.classList.toggle('checked', c.querySelector('input').checked));
      loadResources();
    } catch (err) { st.className = 'status error'; st.textContent = err.message; }
  });

  async function loadResources() {
    const rows = await api('/api/resources');
    $('res-rows').replaceChildren(...(rows.length ? rows.map((r) => el('tr', {},
      el('td', {}, el('a', { href: r.url, target: r.kind === 'link' ? '_blank' : null, rel: 'noopener' }, r.title), r.isExample ? el('span', { class: 'badge example' }, 'Example') : null,
        r.description ? el('div', { class: 'small muted' }, r.description) : null),
      el('td', {}, r.kind === 'file' ? `Document · ${r.fileName} · ${fmtSize(r.size)}` : 'Link'),
      el('td', {}, fmtDate(r.createdAt)),
      el('td', {}, el('button', { class: 'btn small secondary', onclick: async () => {
        const t = prompt('Title', r.title); if (t === null) return;
        const d = prompt('Description', r.description); if (d === null) return;
        await A('/api/admin/resources/' + r.id, { method: 'PUT', body: { title: t, description: d } }); loadResources();
      } }, 'Edit'), ' ', el('button', { class: 'btn small danger', onclick: async () => {
        if (!confirm('Delete “' + r.title + '”? This cannot be undone.')) return;
        await A('/api/admin/resources/' + r.id, { method: 'DELETE' }); loadResources();
      } }, 'Delete')))) : [el('tr', {}, el('td', { colspan: 4, class: 'muted' }, 'Nothing yet.'))]));
  }

  async function loadComments() {
    const rows = await A('/api/admin/comments');
    $('cm-rows').replaceChildren(...(rows.length ? rows.map((c) => el('tr', { class: c.hidden ? 'is-hidden' : '' },
      el('td', {}, fmtDate(c.createdAt)),
      el('td', {}, c.name || 'Anonymous', c.isExample ? el('span', { class: 'badge example' }, 'Example') : null),
      el('td', { style: 'max-width:28rem;white-space:pre-wrap' }, c.body),
      el('td', { class: 'small' }, [c.reaction && c.reaction.label, c.rating && c.rating + '★', ...c.chairs.map((x) => x.label), c.box && c.box.label].filter(Boolean).join(' · ')),
      el('td', {}, c.hidden ? 'Hidden' : 'Visible'),
      el('td', {}, el('button', { class: 'btn small secondary', onclick: async () => { await A('/api/admin/comments/' + c.id, { method: 'PATCH', body: { hidden: !c.hidden } }); loadComments(); } }, c.hidden ? 'Show' : 'Hide'), ' ',
        el('button', { class: 'btn small danger', onclick: async () => { if (!confirm('Delete this comment for good?')) return; await A('/api/admin/comments/' + c.id, { method: 'DELETE' }); loadComments(); } }, 'Delete')))) :
      [el('tr', {}, el('td', { colspan: 6, class: 'muted' }, 'No comments yet.'))]));
  }
  $('rm-examples').addEventListener('click', async () => {
    if (!confirm('Remove every resource and comment marked “Example”?')) return;
    const r = await A('/api/admin/remove-examples', { method: 'POST' });
    $('cm-status').className = 'status ok'; $('cm-status').textContent = `Removed ${r.resourcesRemoved} example resources and ${r.commentsRemoved} example comments.`;
    loadResources(); loadComments();
  });
  init();
})();
