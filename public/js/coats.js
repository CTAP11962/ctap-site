// Coats page: fills in the tables and lists from coats-data.js, and runs the gallery search.
'use strict';
(function () {
  const { el, coats } = window.CTAP;
  const D = coats();
  const $ = (id) => document.getElementById(id);
  const table = (cols, rows, caption) => el('table', { class: 'data' }, caption ? el('caption', { class: 'sr-only' }, caption) : null,
    el('thead', {}, el('tr', {}, cols.map((c) => el('th', { scope: 'col' }, c)))),
    el('tbody', {}, rows.map((r) => el('tr', {}, el('th', { scope: 'row' }, r[0]), r.slice(1).map((x) => el('td', {}, x))))));

  $('four-table').append(table(['Coat', 'What it is', 'Example'], D.fourCoats.map((f) => [f.n + '. ' + f.name, f.what, f.example]), 'The four coats'));
  $('gap-list').append(...D.gaps.flatMap((g) => [el('dt', {}, g.name), el('dd', {}, g.text)]));
  const ph = (p) => el('li', {}, el('strong', {}, p.label + '. '), p.question, ' ', el('span', { class: 'tag' }, p.effect === 'hides' ? 'hides a coat' : 'adds a coat'));
  $('phantom-self').append(...D.phantoms.filter((p) => p.dir !== 'other').map(ph));
  $('phantom-other').append(...D.phantoms.filter((p) => p.dir !== 'self').map(ph));
  const st = (s) => el('li', { id: 'step-' + s.n }, el('strong', {}, s.name + '. '), s.text);
  $('steps-self').append(...D.steps.filter((s) => s.for === 'self').map(st));
  $('steps-other').append(...D.steps.filter((s) => s.for === 'others').map(st));
  $('health-table').append(table(D.health.cols, D.health.rows, 'Healthy and unhealthy coats'));
  $('box-table').append(table(D.boxVsCoat.cols, D.boxVsCoat.rows, 'How a coat differs from a box'));

  // Gallery
  const search = $('coat-search'), cluster = $('coat-cluster'), gallery = $('coat-gallery'), count = $('coat-count');
  cluster.append(...D.clusters.map((c) => el('option', { value: c.id }, c.name)));
  const params = new URLSearchParams(location.search);
  if (params.get('q')) search.value = params.get('q');
  if (params.get('group')) cluster.value = params.get('group');
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");
  function card(c) {
    return el('article', { class: 'coat-card', id: 'coat-' + c.id },
      el('h4', {}, c.name),
      el('p', {}, c.description),
      el('p', { class: 'small' }, el('strong', {}, 'Box often underneath: '), '“' + c.box + '”'),
      el('p', { class: 'small prompt' }, el('strong', {}, 'Ask yourself: '), c.prompt),
      el('details', { class: 'small' }, el('summary', {}, 'For clinicians'),
        el('p', {}, el('strong', {}, 'How it shows and what it’s for: '), c.presentation + '.'),
        c.related ? el('p', {}, el('strong', {}, 'Related idea: '), c.related + '. ', el('span', { class: 'muted' }, 'This marks a link only, not evidence for the coat.')) : null),
      el('a', { class: 'btn small secondary', href: 'coat-check.html?coat=' + c.id }, 'Use in a coat check', el('span', { class: 'sr-only' }, ': ' + c.name)));
  }
  function draw() {
    const q = norm(search.value.trim()), g = cluster.value;
    let n = 0;
    const out = [];
    for (const cl of D.clusters) {
      if (g && cl.id !== g) continue;
      const list = D.coats.filter((c) => c.cluster === cl.id && (!q || norm([c.name, c.description, c.box, c.prompt, c.presentation, cl.name].join(' ')).includes(q)));
      if (!list.length) continue;
      n += list.length;
      out.push(el('section', { class: 'coat-group', 'aria-labelledby': 'cl-' + cl.id }, el('h3', { id: 'cl-' + cl.id }, cl.name, el('span', { class: 'count' }, ' (' + list.length + ')')),
        el('p', { class: 'muted' }, cl.intro), el('div', { class: 'coat-grid' }, list.map(card))));
    }
    gallery.replaceChildren(...(out.length ? out : [el('p', { class: 'muted' }, 'No coats match that. Try a different word, or name your own: this list was never meant to be finished.')]));
    count.textContent = `Showing ${n} of ${D.coats.length} coats` + (q ? ` matching “${search.value.trim()}”` : '') + (g ? ` in ${D.clusterById[g].name}` : '') + '.';
  }
  let t; search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 120); });
  cluster.addEventListener('change', draw);
  draw();
  if (location.hash) { const target = document.querySelector(location.hash); if (target) target.scrollIntoView(); }
})();
