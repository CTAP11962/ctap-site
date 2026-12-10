// Chair guide page: every chair, its hats, lenses, box, and practice.
'use strict';
(async function () {
  const { el, content } = window.CTAP;
  const C = await content();
  const root = document.getElementById('chair-guide');
  const toc = document.getElementById('toc');
  const parts = [];
  const section = (id, title, ...kids) => { toc.append(el('li', {}, el('a', { href: '#' + id }, title))); return el('section', { id, 'aria-labelledby': id + '-h' }, el('h2', { id: id + '-h' }, title), ...kids); };

  parts.push(section('nine', 'The whole map in nine sentences', el('ol', {}, C.nineSentences.map((s) => el('li', {}, s)))));
  for (const cat of C.categories) {
    const cs = C.chairs.filter((c) => c.category === cat.id);
    parts.push(section('cat-' + cat.id, cat.name, el('p', { class: 'muted' }, cat.blurb), cs.map((c) => el('article', { class: 'chair-entry', id: 'chair-' + c.id },
      el('h3', {}, c.name, c.category === 'helping' ? el('span', { class: 'badge help' }, 'helps') : null),
      el('p', {}, c.description),
      el('dl', { class: 'kv' },
        el('dt', {}, 'Feels like'), el('dd', {}, c.body),
        el('dt', {}, 'Pull'), el('dd', {}, c.action),
        el('dt', {}, 'Hats'), el('dd', {}, c.hats.map((h) => '“' + h.text + '”').join(' ')),
        el('dt', {}, 'Lenses'), el('dd', {}, c.lenses.map((l) => l.label + '. ' + l.text).join(' ')),
        el('dt', {}, 'Box'), el('dd', {}, c.box.name + ' (' + c.box.nick + '). ', el('a', { href: 'coat-check.html?box=' + encodeURIComponent(c.box.name) }, 'What coat does it wear?')),
        c.category === 'helping'
          ? [el('dt', {}, 'Practice'), el('dd', {}, c.practice)]
          : [el('dt', {}, 'Map out'), el('dd', {}, `${c.mapOut.see} ${c.mapOut.withhold} ${c.mapOut.tryInstead} ${c.mapOut.why}`),
             el('dt', {}, 'Try instead'), el('dd', {}, (c.tryChairs || []).map((id) => C.byId[id]?.name).filter(Boolean).join(', '))])))));
  }
  parts.push(section('practices', 'The 17 chair practices', el('p', {}, 'One practice for each of the 17 core chairs. The first eleven get you off a costly road. The last six keep a better road open.'),
    el('ol', {}, C.chairs.filter((c) => !c.source).map((c) => el('li', {}, el('strong', {}, c.name + '. '), c.category === 'helping' ? c.practice : `${c.mapOut.see} ${c.mapOut.withhold} ${c.mapOut.tryInstead} ${c.mapOut.why}`))),
    el('p', { class: 'panel cream' }, C.overall)));
  parts.push(section('everyday', 'Seventeen everyday chairs', el('p', {}, 'Every one of these has a job. None is good or bad on its own, and each can go stiff and start costing you.'),
    el('div', { class: 'table-scroll' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Chair', 'Good for', 'Costs when stuck', 'Spot it'].map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, C.everydayChairs.map((e) => el('tr', {}, el('th', { scope: 'row' }, e.name), el('td', {}, e.goodFor), el('td', {}, e.costsWhenStuck), el('td', {}, e.spotIt))))))));
  parts.push(section('coats', 'Boxes wear coats', el('p', {}, 'Every box on this page has a coat: the part other people see, and the part you think you’re showing them. Your lens works on coats too. It can add a coat to you or someone else that isn’t there, or hide one that is. Those are phantom coats.'),
    el('p', { class: 'btn-row' }, el('a', { class: 'btn secondary', href: 'coats.html' }, 'The coats we wear'), el('a', { class: 'btn secondary', href: 'coats.html#phantom' }, 'Phantom coats and lenses'), el('a', { class: 'btn secondary', href: 'coats.html#gallery' }, 'Gallery of 44 coats'))));
  parts.push(section('glossary', 'Quick glossary', el('dl', { class: 'kv' }, C.glossary.map((g) => [el('dt', {}, g.term), el('dd', {}, g.meaning)]))));
  parts.push(el('p', { class: 'btn-row' }, el('a', { class: 'btn', href: 'index.html#chairs' }, 'Try the tool'), el('a', { class: 'btn secondary', href: 'coat-check.html' }, 'One-minute coat check')));
  root.replaceChildren(...parts);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
})();
