// "My saved data": everything this site has saved in this browser, with delete, export and clear.
'use strict';
(function () {
  const { el, history, fmtDate, download, announce } = window.CTAP;
  const $ = (id) => document.getElementById(id);
  const groups = [
    { type: 'box', title: 'Tool sessions (chair, hat, lens, box)', line: (e) => [el('strong', {}, e.boxName ? '“' + e.boxName + '”' : 'Session'), e.client ? ' · ' + e.client : '', ` · ${(e.chairs || []).length} chair(s)`, e.mode === 'clinician' ? ' · clinician mode' : ''] },
    { type: 'coat', title: 'Coat checks', line: (e) => [el('strong', {}, e.wear.name), ' → they see ', el('strong', {}, e.seen.name), ` (${e.conf}% sure)`, e.box ? ' · Box: “' + e.box + '”' : ''] },
    { type: 'fourcoats', title: 'Four-coats entries', line: (e) => [el('strong', {}, e.label || '(no label)'), e.setting ? ' · ' + e.setting : '', ' · ', e.self.name, ' / they see ', e.think.name] }
  ];
  const typeOf = (e) => e.type || 'box';
  function draw() {
    const all = history.list();
    $('h-list').replaceChildren(...groups.map((g) => {
      const list = all.filter((e) => typeOf(e) === g.type).reverse();
      return el('section', { class: 'panel', 'aria-labelledby': 'h-' + g.type }, el('h2', { id: 'h-' + g.type }, g.title, el('span', { class: 'count' }, ` (${list.length})`)),
        list.length ? el('ul', { class: 'hist' }, list.map((e) => el('li', {}, el('span', { class: 'muted small' }, fmtDate(e.at)), el('br'), ...safe(g, e),
          el('button', { class: 'btn small danger', type: 'button', 'aria-label': 'Delete ' + g.title.toLowerCase() + ' entry from ' + fmtDate(e.at), onclick: () => { history.remove(e.id); draw(); announce('Deleted'); } }, 'Delete')))) :
          el('p', { class: 'muted' }, 'Nothing saved.'));
    }));
    $('h-status').textContent = all.length ? `${all.length} saved item${all.length === 1 ? '' : 's'} in this browser.` : 'Nothing is saved in this browser.';
  }
  function safe(g, e) { try { return g.line(e); } catch { return ['Saved item']; } }
  $('h-export').addEventListener('click', () => download('ctap-my-data-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ exported: new Date().toISOString(), entries: history.list() }, null, 2), 'application/json'));
  $('h-clear').addEventListener('click', () => {
    if (!confirm('Delete everything this site has saved in this browser? This can’t be undone.')) return;
    history.clearAll(); draw(); $('h-status').textContent = 'Everything has been cleared from this browser.'; announce('All saved data cleared');
  });
  draw();
})();
