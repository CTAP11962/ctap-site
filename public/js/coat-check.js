// One-minute coat check. Everything stays in this browser.
'use strict';
(function () {
  const { el, history, fmtDate, announce } = window.CTAP;
  const K = window.CoatKit, D = K.D;
  const $ = (id) => document.getElementById(id);
  const boxInput = $('cc-box'), boxHint = $('cc-box-hint'), conf = $('cc-conf');
  K.fillBoxList($('box-list'));
  K.slider(conf, $('cc-conf-out'));

  const wear = K.picker($('cc-wear-wrap'), 'cc-wear', { onchange: (v) => {
    const c = v && D.byId[v.id];
    boxHint.replaceChildren(...(c ? ['The box this coat often covers: “' + c.box + '”. ',
      el('button', { type: 'button', class: 'btn small secondary', onclick: () => { boxInput.value = c.box; boxInput.focus(); } }, 'Use it')] : []));
  } });
  const seen = K.picker($('cc-seen-wrap'), 'cc-seen');
  const qs = new URLSearchParams(location.search);
  if (qs.get('box')) boxInput.value = qs.get('box').slice(0, 160);
  if (qs.get('coat') && D.byId[qs.get('coat')]) wear.set({ id: qs.get('coat') });

  let current = null;
  function suggest(r) {
    if (r.phantom) return D.phantom(r.phantom).step;
    if (!r.box) return 2;
    if (r.gap === 1 && r.conf < 70) return 4;
    return 3;
  }
  $('cc-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('cc-error'); err.textContent = '';
    const w = wear.get(), s = seen.get();
    if (!w) { err.textContent = 'Pick the coat you think you’re wearing (question 1).'; wear.select.focus(); return; }
    if (!s) { err.textContent = 'Pick the coat you think other people see (question 3).'; seen.select.focus(); return; }
    current = { type: 'coat', wear: w, box: boxInput.value.trim(), seen: s, conf: Number(conf.value), where: $('cc-where').value.trim(), gap: K.gap(w, s), phantom: null };
    current.step = suggest(current);
    drawResult();
    $('cc-result').focus();
  });

  function drawResult() {
    const r = current, box = $('cc-result');
    const gapText = r.gap === 0
      ? 'No gap between the coat you think you’re wearing and the coat you think they see. That can mean you read the room well. It can also mean your own view is doing all the work, because we mostly guess what others see from how we see ourselves. Only asking someone will tell you.'
      : r.gap === 1
        ? `A small gap. You think you’re showing ${r.wear.name}, and you think they see ${r.seen.name}. Two coats from the same group.`
        : `A big gap. You think you’re wearing ${r.wear.name}, and you think they see ${r.seen.name}. ${D.gaps.find((g) => g.pair.join() === '2,4').text}`;
    const confText = r.conf >= 70 && r.gap > 0 ? 'You’re very sure about what they see. A strong, sure guess is exactly where phantom coats like to hide.'
      : r.conf <= 30 ? 'You’re not sure what they see. That’s an honest place to start.' : '';
    const phantomList = (dir, title) => el('fieldset', {}, el('legend', {}, title), el('div', { class: 'check-list' }, D.phantoms.filter((p) => p.dir === dir || p.dir === 'both').map((p) => el('label', {},
      el('input', { type: 'radio', name: 'cc-phantom', value: p.id, checked: r.phantom === p.id, onchange: () => { r.phantom = p.id; r.step = suggest(r); drawDyn(); announce('Suggested step updated'); } }),
      p.label + (p.effect === 'hides' ? ' (hides a coat)' : '')))));
    const dyn = el('div', { id: 'cc-dyn' });
    function drawDyn() {
      const ph = r.phantom && D.phantom(r.phantom), st = D.step(r.step);
      dyn.replaceChildren(ph ? el('p', { class: 'note' }, el('strong', {}, ph.label + '. '), ph.question) : '',
        el('div', { class: 'panel' }, el('h3', {}, `One step to try: ${st.n}. ${st.name}`), el('p', {}, st.text),
          el('p', { class: 'small' }, el('a', { href: 'coats.html#practice' }, 'See all eight steps'))));
    }
    drawDyn();
    box.hidden = false;
    box.replaceChildren(
      el('h2', { id: 'cc-result-h' }, 'Your coat check'),
      el('dl', { class: 'summary' },
        el('dt', {}, 'The coat you think you’re wearing'), el('dd', { class: 'boxname' }, r.wear.name),
        el('dt', {}, 'The box underneath'), el('dd', {}, r.box ? '“' + r.box + '”' : el('span', { class: 'muted' }, 'Not named yet')),
        el('dt', {}, 'The coat you think others see'), el('dd', { class: 'boxname' }, r.seen.name),
        el('dt', {}, 'How sure you are'), el('dd', {}, `${r.conf}% (${K.confWords(r.conf)})`),
        r.where ? [el('dt', {}, 'Where'), el('dd', {}, r.where)] : null),
      el('div', { class: 'gap-meter gap-' + r.gap, role: 'img', 'aria-label': 'Gap: ' + K.gapWords(r.gap) },
        el('span', { class: 'coat-pill' }, r.wear.name), el('span', { class: 'gap-line', 'aria-hidden': 'true' }), el('span', { class: 'coat-pill' }, r.seen.name)),
      el('p', {}, el('strong', {}, K.gapWords(r.gap) + '. '), gapText), confText ? el('p', {}, confText) : '',
      el('section', { class: 'no-print', 'aria-labelledby': 'cc-ph-h' }, el('h3', { id: 'cc-ph-h' }, 'Could a phantom coat be in play?'),
        el('p', { class: 'small' }, 'Your lens can add a coat that isn’t there, on you or on someone else, or hide one that is. Does one of these sound likely?'),
        el('div', { class: 'compare' }, phantomList('self', 'On me'), phantomList('other', 'On someone else')),
        el('label', { class: 'small' }, el('input', { type: 'radio', name: 'cc-phantom', value: '', checked: !r.phantom, onchange: () => { r.phantom = null; r.step = suggest(r); drawDyn(); } }), ' Not sure, or none of these')),
      dyn,
      el('div', { class: 'btn-row no-print' },
        el('button', { class: 'btn', type: 'button', id: 'cc-save', onclick: (ev) => { history.add({ ...r }); ev.currentTarget.disabled = true; ev.currentTarget.textContent = 'Saved'; drawHistory(); announce('Saved to your history in this browser'); } }, 'Save to my history'),
        el('button', { class: 'btn secondary', type: 'button', onclick: () => window.print() }, 'Print'),
        el('button', { class: 'btn secondary', type: 'button', onclick: () => { wear.set(null); seen.set(null); boxInput.value = ''; $('cc-where').value = ''; box.hidden = true; window.scrollTo(0, 0); wear.select.focus(); } }, 'Check another coat'),
        el('a', { class: 'btn secondary', href: 'four-coats.html' }, 'Go deeper: four-coats exercise')),
      el('p', { class: 'small muted print-only' }, 'CTAP is a proposed framework that hasn’t been tested in research yet. Educational self-examination aid, not a substitute for professional care.'));
  }

  function drawHistory() {
    const list = history.list().filter((e) => e.type === 'coat').slice(-8).reverse();
    $('cc-history').replaceChildren(list.length ? el('ul', { class: 'hist' }, list.map((e) => el('li', {},
      el('span', { class: 'muted small' }, fmtDate(e.at) + (e.where ? ' · ' + e.where : '')), el('br'),
      el('strong', {}, e.wear.name), ' → they see ', el('strong', {}, e.seen.name), ` (${K.gapWords(e.gap)}, ${e.conf}% sure)`,
      e.box ? el('div', { class: 'small' }, 'Box: “' + e.box + '”') : null,
      el('button', { class: 'btn small danger', type: 'button', 'aria-label': 'Delete coat check from ' + fmtDate(e.at), onclick: () => { history.remove(e.id); drawHistory(); } }, 'Delete')))) :
      el('p', { class: 'muted' }, 'Nothing saved yet.'));
  }
  drawHistory();
})();
