// Chair guide page: every chair, its hats, lenses, box, and practice.
'use strict';
(async function () {
  const { el, content } = window.CTAP;
  const C = await content();
  const root = document.getElementById('chair-guide');
  const toc = document.getElementById('toc');

  // Illustrations from the book, The Interior Paradox. Each carries the credit "Art by Grok".
  const art = (file, alt, label) => el('figure', { class: 'book-art' },
    el('img', { src: 'img/book/' + file + '.jpg', width: 1280, height: 720, loading: 'lazy', decoding: 'async', alt }),
    el('figcaption', {}, label, el('span', { class: 'art-credit' }, 'Art by Grok')));
  const CAT_ART = {
    stacked: ['more-than-one-chair', 'Three armchairs stacked one on top of another, each wearing a different hat.', 'More than one chair at a time'],
  };
  const CHAIR_ART = {
    superstition: ['superstition-chair', 'An armchair with a hat on its seat, surrounded by a horseshoe, a lit candle, stones, and a four-leaf clover.', 'The superstition chair'],
    forced: ['forced-chairs', 'An armchair chained to heavy iron weights on a wooden floor.', 'Chairs we are forced to sit in'],
    witness: ['witness', 'A plain wooden chair facing an armchair stacked with hats.', 'The witness'],
  };
  const MORE_ART = [
    ['negative-positive-energy', 'Two armchairs side by side: the left one in shadow with hats piled on it, the right one lit with a single top hat.', 'Negative and positive energy chairs'],
    ['ego-behind-the-wheel', 'An armchair wearing a top hat, with a large ship’s wheel rising behind it.', 'The ego behind the wheel'],
    ['autopilot', 'An armchair stacked with hats, with a ship’s wheel beside it, in fog.', 'Autopilot'],
    ['boxes-we-didnt-build', 'An armchair with a cracked glass box hanging above it on ropes.', 'Boxes we didn’t build'],
    ['shields-spears', 'Two armchairs facing each other, one beside a round shield, the other beside a spear.', 'Shields, spears, and other people'],
    ['who-drains-whom', 'A pale armchair and a dark armchair facing each other, with a stream of light passing between them.', 'Who drains whom'],
    ['lightbulb-standing-up', 'An armchair stacked with hats, lit by a single glowing bulb hanging above it.', 'The lightbulb and standing up'],
    ['feeding-or-starving-the-box', 'Two cracked glass boxes: one holding a burning fire, the other holding a small green seedling.', 'Feeding the box, or starving it'],
    ['working-vocabulary', 'An armchair, a hat, a magnifying glass and a glass box on a table, with four blank cards laid out in front.', 'A working vocabulary and a simple practice'],
    ['chairs-with-no-name', 'A magnifying glass on a stand, with the outline of a chair drawn in shadow on the wall behind it.', 'Finding chairs that have no name yet'],
    ['thinking-about-thinking', 'An open compass and a magnifying glass, the lens showing an armchair.', 'Thinking about your thinking'],
    ['story-of-flight', 'An armchair beside a small potted plant, with a looping line drawn on the floor like a flight path.', 'The story of flight'],
    ['world-box', 'A large cracked glass box packed with many small chairs and hats.', 'The world box'],
    ['box-becomes-optional', 'An armchair stacked with hats inside a glass case with its door standing open.', 'What changes when the box becomes optional'],
    ['checklist-boxes-to-go', 'Three cracked glass boxes in a row, one tied with rope, one with a padlock, one spilling sand.', 'A checklist for the boxes that need to go'],
    ['wake-up-chair', 'An armchair with a cushion beside an old chest and a hat, in sunlight from a tall window.', 'The wake-up chair'],
    ['edges-of-the-map', 'A wooden desk with a blank sheet of paper and a magnifying glass, and an empty chair pulled up to it.', 'The edges of the map'],
  ];
  const parts = [];
  const section = (id, title, ...kids) => { toc.append(el('li', {}, el('a', { href: '#' + id }, title))); return el('section', { id, 'aria-labelledby': id + '-h' }, el('h2', { id: id + '-h' }, title), ...kids); };

  parts.push(section('nine', 'The whole map in nine sentences', el('ol', {}, C.nineSentences.map((s) => el('li', {}, s)))));
  for (const cat of C.categories) {
    const cs = C.chairs.filter((c) => c.category === cat.id);
    parts.push(section('cat-' + cat.id, cat.name, el('p', { class: 'muted' }, cat.blurb), CAT_ART[cat.id] ? art(...CAT_ART[cat.id]) : null, cs.map((c) => el('article', { class: 'chair-entry', id: 'chair-' + c.id },
      el('h3', {}, c.name, c.category === 'helping' ? el('span', { class: 'badge help' }, 'helps') : null),
      CHAIR_ART[c.id] ? art(...CHAIR_ART[c.id]) : null,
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
  parts.push(section('book-art', 'More illustrations from the book', el('p', {}, 'Illustrations from other chapters of The Interior Paradox.'),
    el('div', { class: 'art-grid' }, MORE_ART.map((a) => art(...a)))));
  parts.push(section('glossary', 'Quick glossary', el('dl', { class: 'kv' }, C.glossary.map((g) => [el('dt', {}, g.term), el('dd', {}, g.meaning)]))));
  parts.push(el('p', { class: 'btn-row' }, el('a', { class: 'btn', href: 'index.html#chairs' }, 'Try the tool'), el('a', { class: 'btn secondary', href: 'coat-check.html' }, 'One-minute coat check')));
  root.replaceChildren(...parts);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
})();
