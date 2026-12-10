// The Chair → Hat → Lens → Box tool. Everything here runs in the visitor's browser.
'use strict';
(async function () {
  const { el, content: getContent, download, announce, fmtDate, history } = window.CTAP;
  const C = await getContent();
  const LS = 'ctap.session.v1', SS = 'ctap.custom.v1';
  const MAX_CHAIRS = 4;
  const STEPS = [['chairs', 'Chair(s)'], ['hats', 'Hat(s)'], ['lenses', 'Lens(es)'], ['box', 'Box'], ['map', 'Map out']];

  const blank = () => ({ mode: 'self', chairs: [], hats: [], lenses: [], commitments: [], notes: '', client: '', step: 'chairs' });
  let S = Object.assign(blank(), safeParse(localStorage.getItem(LS)));
  // Custom hats and lenses live only in sessionStorage: gone when the tab closes.
  let X = Object.assign({ hats: [], lenses: [] }, safeParse(sessionStorage.getItem(SS)));
  function safeParse(s) { try { return JSON.parse(s) || {}; } catch { return {}; } }
  function save() { localStorage.setItem(LS, JSON.stringify(S)); sessionStorage.setItem(SS, JSON.stringify(X)); }

  const welcome = document.getElementById('welcome');
  const tool = document.getElementById('tool');
  const stepEl = document.getElementById('step');
  const progress = document.getElementById('progress');

  // ---------- Landing ----------
  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => {
    const keep = S.chairs.length && confirm('You have an earlier session saved. Keep it? Choose Cancel to start fresh.');
    if (!keep) { S = blank(); X = { hats: [], lenses: [] }; }
    S.mode = b.dataset.start; save(); go('chairs');
  }));
  if (S.chairs.length) {
    document.getElementById('resume-wrap').hidden = false;
    document.getElementById('resume').addEventListener('click', () => go(S.step || 'chairs'));
  }

  function go(step) { if (location.hash !== '#' + step) location.hash = step; else render(); }
  window.addEventListener('hashchange', render);

  // ---------- Helpers ----------
  const chosen = () => S.chairs.map((id) => C.byId[id]).filter(Boolean);
  const hatText = (id) => C.hatById[id]?.text || (X.hats.find((h) => h.id === id) || {}).text || id;
  const lensLabel = (id) => C.lensById[id]?.label || (X.lenses.find((l) => l.id === id) || {}).text || id;
  const isHelping = (c) => c.category === 'helping';
  function availableLenses() {
    const groups = [];
    const seenLabels = new Set();
    const hatSet = new Set(S.hats);
    for (const c of chosen()) {
      const ls = c.lenses.filter((l) => !l.hats || l.hats.some((h) => hatSet.has(h)));
      ls.forEach((l) => seenLabels.add(l.label));
      if (ls.length) groups.push({ title: 'From the ' + c.name + ' chair', lenses: ls });
    }
    const shared = (C.sharedLenses || []).filter((l) => l.chairs.some((id) => S.chairs.includes(id)) && !seenLabels.has(l.label));
    if (shared.length) groups.push({ title: 'Common lenses for chairs like yours', lenses: shared });
    return groups;
  }
  function prune() {
    S.hats = S.hats.filter((id) => S.chairs.includes(C.hatById[id]?.chair));
    const ok = new Set(availableLenses().flatMap((g) => g.lenses.map((l) => l.id)));
    S.lenses = S.lenses.filter((id) => ok.has(id));
  }
  function listJoin(a) { return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  function analyze() {
    const cs = chosen();
    const heavy = cs.filter((c) => !isHelping(c)), helping = cs.filter(isHelping);
    const weight = (c) => S.hats.filter((h) => C.hatById[h]?.chair === c.id).length + S.lenses.filter((l) => C.lensById[l]?.chair === c.id).length +
      0.5 * S.lenses.filter((l) => (C.lensById[l]?.chairs || []).includes(c.id)).length + (c.id === 'fearanger' ? 0.25 : 0);
    const ordered = (heavy.length ? heavy : helping).slice().sort((a, b) => weight(b) - weight(a) || S.chairs.indexOf(a.id) - S.chairs.indexOf(b.id));
    const loudest = ordered[0];
    const tie = ordered.length > 1 && weight(ordered[0]) === weight(ordered[1]);
    let boxName;
    if (ordered.length === 1) boxName = loudest.box.name;
    else if (ordered.length === 2 && !tie) boxName = `${ordered[1].short} under ${ordered[0].short} box`;
    else boxName = ordered.map((c) => c.short).join(' + ') + ' box';
    const facilitating = heavy.length === 0;

    const para = [loudest.box.loop];
    const other = ordered[1];
    if (other) { const f = other.box.loop.split('. ')[0].replace(/\.$/, ''); para.push(`The ${other.name} chair adds its own fuel: ${f.charAt(0).toLowerCase() + f.slice(1)}.`); }
    para.push(other || helping.length ? loudest.box.cost.split('. ')[0].replace(/\.$/, '') + '.' : loudest.box.cost);
    if (facilitating) para.push('This is a lighter box. The job here isn’t to get out of it. It’s to keep the road open so it’s there when a heavy chair shows up.');
    else if (helping.length) para.push(`You also picked ${listJoin(helping.map((h) => h.name))}, and that’s good news: a lighter chair within reach is the contrast that makes this box optional.`);

    let stack = '';
    if (cs.length > 1) {
      stack = `You picked ${cs.length} chairs. They may be stacked (running at the same time, one often hiding under the other) or alternating (switching so fast it feels like one mood). `;
      stack += tie ? `It’s hard to tell which one is loudest from your picks. Ask yourself which hat you would say out loud first.` :
        `The ${loudest.name} chair is probably the loudest right now, because it got the most hats and lenses from you. Check underneath it for ${listJoin(ordered.slice(1).map((c) => c.name))}.`;
    }
    if (S.chairs.includes('fearanger')) stack += (stack ? ' ' : '') + 'Fear under anger is a stack all by itself: anger on top doing the talking, fear underneath doing the steering.';
    return { cs, heavy, helping, loudest, ordered, boxName, para: para.join(' '), stack, facilitating };
  }

  function nextStep(a) {
    const t = a.loudest.mapType;
    if (a.facilitating) return { title: 'Keep this road open', text: a.loudest.practice };
    if (t === 'defect') return { title: 'Try this for 60 seconds', text: 'Narrow it down to the one thing that actually went wrong, or sit in the “I forgive myself” chair: “I missed it. That doesn’t make the rest of me defective.”' };
    if (t === 'grievance') return { title: 'Try this', text: 'Swap the big complaint for one specific request with a time attached. Or sit in the “I forgive you” chair for one minute: “That cost me. I’m done collecting.”' };
    if (t === 'addictive') return { title: 'Try this', text: 'Delay the action 10 minutes. Spend those minutes in the witness or curiosity chair: what exactly does the body signal feel like right now?' };
    return { title: 'Try this', text: a.loudest.mapOut.tryInstead };
  }

  // ---------- Progress ----------
  function renderProgress(cur) {
    progress.replaceChildren();
    const i = STEPS.findIndex((s) => s[0] === cur);
    STEPS.forEach(([k, name], j) => progress.append(el('li', { class: j < i ? 'done' : j === i ? 'current' : '', 'aria-current': j === i ? 'step' : null }, name)));
    const ml = document.getElementById('mode-line');
    ml.replaceChildren(S.mode === 'clinician' ? 'Clinician mode: working with a patient. ' : 'Exploring for myself. ',
      el('button', { class: 'btn small secondary', onclick: () => { S.mode = S.mode === 'clinician' ? 'self' : 'clinician'; save(); render(); } }, S.mode === 'clinician' ? 'Switch to self mode' : 'Switch to clinician mode'));
  }

  function actions(...btns) { return el('div', { class: 'sticky-actions no-print' }, ...btns); }
  function actionsStatic(...btns) { return el('div', { class: 'btn-row no-print' }, ...btns); }
  function card({ type = 'checkbox', checked, disabled, onchange, title, desc, extra, name }) {
    const input = el('input', { type, checked: !!checked, disabled: !!disabled, name });
    const lab = el('label', { class: 'choice' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') }, input, title, desc, extra);
    input.addEventListener('change', () => onchange(input.checked));
    return lab;
  }

  // ---------- Step 1: chairs ----------
  function stepChairs() {
    const frag = [];
    frag.push(el('h2', {}, 'Which chair are you in?'));
    frag.push(el('p', {}, 'Think of one moment that keeps happening, or what you’re feeling right now. Pick the chair or chairs that fit. You can pick up to four.'));
    const count = el('span', { class: 'count', 'aria-live': 'polite' });
    const cont = el('button', { class: 'btn', onclick: () => go('hats') }, 'Continue to hats →');
    const update = () => {
      count.textContent = `${S.chairs.length} of ${MAX_CHAIRS} picked`;
      cont.disabled = S.chairs.length === 0;
      cont.setAttribute('aria-disabled', String(S.chairs.length === 0));
    };

    const comboPanel = el('div', { class: 'panel', hidden: true, id: 'combos' },
      el('h3', {}, 'Common combinations'),
      el('p', { class: 'small muted' }, 'These chairs often show up together. Pick one to start with; you can change it after.'),
      el('div', { class: 'cards' }, C.combinations.map((co) => el('button', { class: 'combo', type: 'button', onclick: () => {
        S.chairs = co.chairs.slice(0, MAX_CHAIRS); prune(); save(); render(); announce(co.name + ' selected');
      } }, el('b', {}, co.name), co.chairs.map((id) => C.byId[id]?.name).join(' + '), el('br'), el('span', { class: 'small muted' }, co.why)))));
    const helper = el('button', { class: 'btn secondary', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'combos', onclick: (e) => {
      comboPanel.hidden = !comboPanel.hidden; e.currentTarget.setAttribute('aria-expanded', String(!comboPanel.hidden));
    } }, 'I’m not sure: show me common combinations');
    frag.push(el('div', { class: 'btn-row' }, helper), comboPanel);

    for (const cat of C.categories) {
      const cs = C.chairs.filter((c) => c.category === cat.id);
      if (!cs.length) continue;
      frag.push(el('h3', { class: 'cat' }, cat.name), el('p', { class: 'small muted' }, cat.blurb));
      frag.push(el('div', { class: 'cards' }, cs.map((c) => {
        const on = S.chairs.includes(c.id);
        return card({
          checked: on, disabled: !on && S.chairs.length >= MAX_CHAIRS,
          title: el('span', { class: 'title' }, c.name, isHelping(c) ? el('span', { class: 'badge help' }, 'helps') : null),
          desc: el('span', { class: 'desc' }, c.description),
          extra: el('dl', {}, el('dt', {}, 'Body'), el('dd', {}, c.body), el('dt', {}, 'Pull'), el('dd', {}, c.action)),
          onchange: (v) => {
            if (v && S.chairs.length < MAX_CHAIRS) S.chairs.push(c.id); else S.chairs = S.chairs.filter((x) => x !== c.id);
            prune(); save(); render();
          }
        });
      })));
    }
    frag.push(actions(cont, count));
    update();
    return frag;
  }

  // ---------- Step 2: hats ----------
  function customAdder(kind, placeholder) {
    const list = X[kind];
    const id = 'add-' + kind;
    const input = el('input', { type: 'text', id, maxlength: 160, placeholder });
    const add = () => {
      const t = input.value.trim(); if (!t) return;
      const item = { id: `custom-${kind}-${Date.now()}`, text: t };
      list.push(item); S[kind].push(item.id); save(); render(); announce('Added');
      setTimeout(() => document.getElementById(id)?.focus(), 0);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    return el('div', { class: 'panel' },
      el('label', { for: id }, kind === 'hats' ? 'Add your own hat, in your own words' : 'Add your own lens'),
      el('p', { class: 'small muted' }, 'Kept only for this browser tab. It disappears when you close it.'),
      el('div', { class: 'add-row' }, input, el('button', { class: 'btn secondary', type: 'button', onclick: add }, 'Add')),
      list.length ? el('ul', { class: 'check-list' }, list.map((it) => el('li', {},
        el('label', {}, el('input', { type: 'checkbox', checked: S[kind].includes(it.id), onchange: (e) => {
          if (e.target.checked) S[kind].push(it.id); else S[kind] = S[kind].filter((x) => x !== it.id); save(); render();
        } }), el('span', { class: kind === 'hats' ? 'hat-text' : '' }, it.text)),
        el('button', { class: 'btn small danger', type: 'button', 'aria-label': 'Remove ' + it.text, onclick: () => {
          X[kind] = X[kind].filter((x) => x.id !== it.id); S[kind] = S[kind].filter((x) => x !== it.id); save(); render();
        } }, 'Remove')))) : null);
  }
  function stepHats() {
    if (!S.chairs.length) { go('chairs'); return []; }
    const frag = [el('h2', {}, 'Which hats are you wearing?'),
      el('p', {}, 'Hats are the sentences that come easily in this chair. Pick every one you’ve caught yourself thinking, even a little.'),
      el('p', {}, el('span', { class: 'note' }, 'These are the sentences the chair makes cheap.'))];
    for (const c of chosen()) {
      frag.push(el('div', { class: 'group-head' }, el('h3', {}, 'From the ' + c.name + ' chair')));
      frag.push(el('div', { class: 'cards' }, c.hats.map((h) => card({
        checked: S.hats.includes(h.id),
        title: el('span', { class: 'hat-text' }, '“' + h.text + '”'),
        onchange: (v) => { if (v) S.hats.push(h.id); else S.hats = S.hats.filter((x) => x !== h.id); prune(); save(); render(); }
      }))));
    }
    frag.push(customAdder('hats', 'e.g. “Why does this always happen to me?”'));
    const n = S.hats.length;
    const cont = el('button', { class: 'btn', disabled: n === 0, 'aria-disabled': String(n === 0), onclick: () => go('lenses') }, 'Continue to lenses →');
    frag.push(actions(el('button', { class: 'btn secondary', onclick: () => go('chairs') }, '← Back'), cont,
      el('span', { class: 'count' }, n ? `${n} hat${n > 1 ? 's' : ''} picked` : 'Pick at least one hat')));
    return frag;
  }

  // ---------- Step 3: lenses ----------
  function stepLenses() {
    if (!S.hats.length) { go(S.chairs.length ? 'hats' : 'chairs'); return []; }
    const frag = [el('h2', {}, 'Which lenses feel active?'),
      el('p', {}, 'A lens decides what jumps out at you, what fades, and what you expect next. These are the ones that tend to go with your chairs and hats. Pick the ones that feel switched on.'),
      el('p', { class: 'small muted' }, 'Lenses work on people too. They can put a coat on you, or on someone else, that isn’t really there. ', el('a', { href: 'coats.html#phantom' }, 'Read about phantom coats'), '.')];
    for (const g of availableLenses()) {
      frag.push(el('h3', { class: 'cat' }, g.title));
      frag.push(el('div', { class: 'cards' }, g.lenses.map((l) => card({
        checked: S.lenses.includes(l.id),
        title: el('span', { class: 'title' }, l.label), desc: el('span', { class: 'desc' }, l.text),
        onchange: (v) => { if (v) S.lenses.push(l.id); else S.lenses = S.lenses.filter((x) => x !== l.id); save(); render(); }
      }))));
    }
    frag.push(customAdder('lenses', 'e.g. “Every text from her looks like bad news”'));
    const n = S.lenses.length;
    frag.push(actions(el('button', { class: 'btn secondary', onclick: () => go('hats') }, '← Back'),
      el('button', { class: 'btn', onclick: () => go('box') }, 'Show me my box →'),
      el('span', { class: 'count' }, n ? `${n} lens${n > 1 ? 'es' : ''} picked` : 'Optional, but it sharpens the result')));
    return frag;
  }

  // ---------- Step 4: box ----------
  function summaryBlock(a) {
    const hats = S.hats.map(hatText), lenses = S.lenses.map(lensLabel);
    return el('dl', { class: 'summary' },
      el('dt', {}, 'You are occupying'), el('dd', {}, listJoin(a.cs.map((c) => c.name + ' chair'))),
      el('dt', {}, 'Wearing'), el('dd', {}, el('ul', {}, hats.map((h) => el('li', { class: 'hat-text' }, '“' + h + '”')))),
      el('dt', {}, 'Seeing through'), el('dd', {}, lenses.length ? el('ul', {}, lenses.map((l) => el('li', {}, l))) : el('span', { class: 'muted' }, 'No lens picked')),
      el('dt', {}, 'This circuit is feeding the box'), el('dd', { class: 'boxname' }, a.boxName));
  }
  function stepBox() {
    if (!S.hats.length) { go('chairs'); return []; }
    const a = analyze();
    return [
      el('h2', {}, 'Your box'),
      el('section', { class: 'panel cream', 'aria-label': 'Summary' }, summaryBlock(a)),
      el('section', { class: 'panel' }, el('h3', {}, 'How this box keeps itself going'), el('p', {}, a.para),
        a.stack ? el('p', {}, el('strong', {}, 'More than one chair. '), a.stack) : null),
      el('section', { class: 'panel no-print', 'aria-labelledby': 'coat-link-h' }, el('h3', { id: 'coat-link-h' }, 'Every box has a coat'),
        el('p', {}, 'This box is the inside. Other people only meet its coat, the way it shows on the outside. Want to see what coat this box wears, and what you think others see?'),
        el('a', { class: 'btn secondary', href: 'coat-check.html?box=' + encodeURIComponent(a.boxName) }, 'Coat check for this box')),
      el('p', { class: 'small muted' }, 'Reminder: CTAP is a proposed framework that hasn’t been tested in research yet. This is an educational self-examination aid, not a diagnosis. If something here hits hard, it’s worth talking it over with someone you trust or a professional.'),
      printBlock(a),
      actionsStatic(el('button', { class: 'btn secondary', onclick: () => go('lenses') }, '← Back'),
        el('button', { class: 'btn', onclick: () => go('map') }, 'Show me the map out →'),
        el('button', { class: 'btn secondary', onclick: () => window.print() }, 'Print'))
    ];
  }

  // ---------- Step 5: map out ----------
  function stepMap() {
    if (!S.hats.length) { go('chairs'); return []; }
    const a = analyze();
    const ns = nextStep(a);
    const firstHat = S.hats.length ? hatText(S.hats[0]) : '';
    const firstLens = S.lenses.length ? lensLabel(S.lenses[0]) : '';
    const frag = [el('h2', {}, 'The map out'),
      el('section', { class: 'panel cream' }, el('p', { class: 'small muted' }, 'Your setup'), el('p', { class: 'summary' }, el('span', { class: 'boxname' }, a.boxName)),
        el('p', {}, listJoin(a.cs.map((c) => c.name + ' chair')) + (firstHat ? '. Hat: “' + firstHat.replace(/[.!?]+$/, '') + '”' : '') + (firstLens ? '. Lens: ' + firstLens : '') + '.')),
      el('p', {}, 'You don’t have to make the chair go away. You just have to make it visible. Three moves do most of the work:'),
      el('div', { class: 'steps3' },
        el('div', {}, el('h3', {}, 'See'), el('p', {}, a.facilitating ? 'Notice the body signal and the sentence of this lighter chair together.' : a.loudest.mapOut.see)),
        el('div', {}, el('h3', {}, 'Recognize'), el('p', {}, 'This loop has run before. You know how this one goes. “This is happening” turns into “this is happening again.”')),
        el('div', {}, el('h3', {}, 'Name'), el('p', {}, 'Give it the label you just made, even silently: ', el('strong', {}, '“' + a.boxName + '.”'), ' The words can be clumsy. Once you say them, the whole thing becomes something you can look at.'))),
      el('section', { class: 'panel cream' }, el('h3', {}, ns.title), el('p', {}, ns.text),
        el('h3', {}, C.anyStep.title), el('p', {}, C.anyStep.text))];

    const road = el('section', { class: 'panel' }, el('h3', {}, 'Your road map, chair by chair'));
    for (const c of a.cs) {
      road.append(el('h4', {}, c.name + ' chair'));
      if (isHelping(c)) road.append(el('p', {}, c.practice));
      else road.append(el('ul', {}, el('li', {}, el('strong', {}, 'Catch it: '), c.mapOut.see), el('li', {}, el('strong', {}, 'Hold back fuel: '), c.mapOut.withhold),
        el('li', {}, el('strong', {}, 'Try instead: '), c.mapOut.tryInstead), el('li', {}, el('strong', {}, 'What changes: '), c.mapOut.why)));
    }
    road.append(el('p', { class: 'small muted' }, C.overall));
    frag.push(road);

    const checks = el('section', { class: 'panel' }, el('h3', {}, 'What I’ll do'), el('ul', { class: 'check-list' }, C.commitments.map((t, i) => el('li', {}, el('label', {},
      el('input', { type: 'checkbox', checked: S.commitments.includes(i), onchange: (e) => {
        S.commitments = e.target.checked ? [...new Set([...S.commitments, i])] : S.commitments.filter((x) => x !== i); save(); refreshPrint();
      } }), t)))));
    if (S.mode === 'clinician') {
      checks.append(el('div', { class: 'field' }, el('label', { for: 'client' }, 'Patient initials or label ', el('span', { class: 'hint' }, '(no full names; stays in this browser)')),
        el('input', { type: 'text', id: 'client', maxlength: 40, value: S.client, oninput: (e) => { S.client = e.target.value; save(); refreshPrint(); } })));
    }
    checks.append(el('div', { class: 'field' }, el('label', { for: 'notes' }, S.mode === 'clinician' ? 'Clinician note' : 'Notes to myself'),
      el('textarea', { id: 'notes', maxlength: 4000, oninput: (e) => { S.notes = e.target.value; save(); refreshPrint(); } }, S.notes)));
    frag.push(checks);

    const status = el('div', { class: 'status', role: 'status', 'aria-live': 'polite' });
    const out = el('section', { class: 'panel no-print' }, el('h3', {}, 'Keep it'),
      el('div', { class: 'btn-row' },
        el('button', { class: 'btn', onclick: () => window.print() }, 'Print or save as PDF'),
        el('button', { class: 'btn secondary', onclick: () => download(`ctap-summary-${new Date().toISOString().slice(0, 10)}.txt`, summaryText()) }, 'Download summary'),
        el('a', { class: 'btn secondary', href: mailto() , id: 'mailto' }, 'Email the summary'),
        el('button', { class: 'btn secondary', onclick: () => { snapshot(); status.textContent = 'Saved in this browser. ' + (S.mode === 'clinician' ? 'You can compare it with another time point below.' : 'You can come back to it any time.'); if (S.mode === 'clinician') render(); } }, 'Save this session'),
        el('a', { class: 'btn secondary', href: 'comments.html', onclick: () => localStorage.setItem('ctap.share', JSON.stringify({ chairs: S.chairs, hats: S.hats, lenses: S.lenses, box: a.loudest.id })) }, 'Share in the comments'),
        S.mode === 'clinician' ? el('button', { class: 'btn secondary', onclick: () => download(`ctap-session-note-${(S.client || 'patient').replace(/[^\w-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.txt`, summaryText(true)) }, 'Export session note') : null,
        el('button', { class: 'btn danger', onclick: () => { if (confirm('Clear this session and start over?')) { S = Object.assign(blank(), { mode: S.mode }); X = { hats: [], lenses: [] }; save(); go('chairs'); } } }, 'Start over')),
      status,
      el('p', { class: 'small muted' }, 'Your choices are saved in this browser only, so you can come back. Your own custom hats and lenses are kept for this tab only. ', el('a', { href: 'history.html' }, 'See or delete saved data'), '.'));
    frag.push(out);
    if (S.mode === 'clinician') frag.push(compareSection());
    frag.push(printBlock(a));
    frag.push(actionsStatic(el('button', { class: 'btn secondary', onclick: () => go('box') }, '← Back to the box')));
    return frag;
  }

  // ---------- Output: text, email, print ----------
  function summaryText(clinical) {
    const a = analyze(); const ns = nextStep(a);
    const L = [];
    L.push('THE INTERIOR PARADOX: CTAP SELF-EXAMINATION SUMMARY');
    L.push('Date: ' + fmtDate(new Date().toISOString()));
    if (clinical) L.push('SESSION NOTE (clinician mode)' + (S.client ? '  Patient: ' + S.client : ''));
    L.push('');
    L.push('Chairs: ' + a.cs.map((c) => c.name).join('; '));
    L.push('Hats: ' + S.hats.map((h) => '"' + hatText(h) + '"' + (h.startsWith('custom') ? ' (own words)' : '')).join('; '));
    L.push('Lenses: ' + (S.lenses.map((l) => lensLabel(l) + (l.startsWith('custom') ? ' (own words)' : '')).join('; ') || 'none picked'));
    L.push('Box: ' + a.boxName);
    L.push('');
    L.push('How it keeps itself going: ' + a.para);
    if (a.stack) L.push('More than one chair: ' + a.stack);
    L.push('');
    L.push('Map out: See it. Recognize it. Name it.');
    L.push('Next step: ' + ns.text);
    L.push('For any box: ' + C.anyStep.text);
    if (clinical) {
      L.push(''); L.push('Chair-by-chair road map:');
      for (const c of a.cs) L.push('- ' + c.name + ': ' + (isHelping(c) ? c.practice : `${c.mapOut.see} ${c.mapOut.withhold} ${c.mapOut.tryInstead}`));
    }
    const com = S.commitments.map((i) => C.commitments[i]);
    L.push(''); L.push('Commitments: ' + (com.length ? com.join(' / ') : 'none ticked'));
    if (S.notes) { L.push(''); L.push((clinical ? 'Clinician note: ' : 'Notes: ') + S.notes); }
    L.push(''); L.push('This is an educational self-examination aid, not a diagnostic instrument or a substitute for professional care.');
    L.push('Crisis help: 911 / 999 / 112, US 988, UK Samaritans 116 123, findahelpline.com');
    return L.join('\n');
  }
  function mailto() { return 'mailto:?subject=' + encodeURIComponent('My CTAP summary') + '&body=' + encodeURIComponent(summaryText(S.mode === 'clinician')); }
  function printBlock(a) {
    const ns = nextStep(a);
    const com = S.commitments.map((i) => C.commitments[i]);
    return el('div', { class: 'print-only', id: 'print-block' },
      el('h2', {}, 'CTAP summary · ' + fmtDate(new Date().toISOString()) + (S.mode === 'clinician' && S.client ? ' · Patient: ' + S.client : '')),
      summaryBlock(a), el('p', {}, a.para), a.stack ? el('p', {}, a.stack) : null,
      el('p', {}, el('strong', {}, 'Next step: '), ns.text), el('p', {}, el('strong', {}, 'For any box: '), C.anyStep.text),
      com.length ? el('p', {}, el('strong', {}, 'Commitments: '), com.join(' / ')) : null,
      S.notes ? el('p', {}, el('strong', {}, S.mode === 'clinician' ? 'Clinician note: ' : 'Notes: '), S.notes) : null,
      el('p', { class: 'small' }, 'Educational self-examination aid, not a diagnostic instrument or a substitute for professional care. Crisis: 911 / 999 / 112, US 988, findahelpline.com'));
  }
  function refreshPrint() {
    const old = document.getElementById('print-block'); if (old) old.replaceWith(printBlock(analyze()));
    const m = document.getElementById('mailto'); if (m) m.href = mailto();
  }

  // ---------- Clinician: snapshots and comparing two time points ----------
  // Tool sessions share one saved history with the coat check and the four-coats exercise.
  function snaps() { return history.list().filter((s) => !s.type || s.type === 'box'); }
  function snapshot() {
    const a = analyze();
    history.add({ type: 'box', client: S.client, mode: S.mode, chairs: S.chairs.slice(), hats: S.hats.filter((h) => !h.startsWith('custom')),
      lenses: S.lenses.filter((l) => !l.startsWith('custom')), boxName: a.boxName, commitments: S.commitments.slice(), notes: S.notes });
  }
  function compareSection() {
    const list = snaps();
    const sec = el('section', { class: 'panel no-print', 'aria-labelledby': 'cmp-h' }, el('h3', { id: 'cmp-h' }, 'Compare two time points'));
    if (list.length < 2) { sec.append(el('p', { class: 'muted' }, `Save this session at two different times (for example, today and in four weeks) to compare them here. Saved so far: ${list.length}.`)); return sec; }
    const opt = (s) => el('option', { value: s.id }, `${fmtDate(s.at)}${s.client ? ' · ' + s.client : ''} · ${s.boxName}`);
    const s1 = el('select', { id: 'cmp1' }, list.map(opt)), s2 = el('select', { id: 'cmp2' }, list.map(opt));
    s1.value = list[list.length - 2].id; s2.value = list[list.length - 1].id;
    const outBox = el('div', { class: 'compare' });
    const draw = () => {
      const A = list.find((x) => String(x.id) === s1.value), B = list.find((x) => String(x.id) === s2.value);
      const col = (title, me, other) => {
        const diff = (arr, oth, fn) => el('ul', {}, arr.map((x) => el('li', { class: oth.includes(x) ? '' : 'added' }, fn(x))), oth.filter((x) => !arr.includes(x)).map((x) => el('li', { class: 'removed' }, fn(x))));
        return el('div', { class: 'panel' }, el('h4', {}, title + ': ' + fmtDate(me.at)), el('p', { class: 'boxname' }, me.boxName),
          el('strong', {}, 'Chairs'), diff(me.chairs, other.chairs, (id) => C.byId[id]?.name || id),
          el('strong', {}, 'Hats'), diff(me.hats, other.hats, (id) => '“' + hatText(id) + '”'),
          el('strong', {}, 'Lenses'), diff(me.lenses, other.lenses, lensLabel),
          el('strong', {}, 'Commitments'), el('ul', {}, me.commitments.map((i) => el('li', {}, C.commitments[i]))),
          me.notes ? el('p', {}, el('strong', {}, 'Note: '), me.notes) : null);
      };
      outBox.replaceChildren(col('Earlier', A, B), col('Later', B, A));
    };
    s1.addEventListener('change', draw); s2.addEventListener('change', draw);
    sec.append(el('div', { class: 'add-row' }, el('label', { for: 'cmp1', class: 'sr-only' }, 'Earlier session'), s1, el('label', { for: 'cmp2', class: 'sr-only' }, 'Later session'), s2),
      el('p', { class: 'small muted' }, 'Green items are new in that session. Struck-through items were in the other session and are gone here.'), outBox,
      el('button', { class: 'btn small danger', onclick: () => { if (confirm('Delete all saved tool sessions from this browser? Coat checks are kept.')) { history.save(history.list().filter((s) => s.type && s.type !== 'box')); render(); } } }, 'Delete saved sessions'));
    draw();
    return sec;
  }

  // ---------- Router ----------
  function render() {
    const step = location.hash.replace('#', '');
    if (!STEPS.some((s) => s[0] === step)) { welcome.hidden = false; tool.hidden = true; return; }
    const y = window.scrollY;
    const sameStep = stepEl.dataset.step === step;
    welcome.hidden = true; tool.hidden = false;
    S.step = step; save();
    renderProgress(step);
    const fns = { chairs: stepChairs, hats: stepHats, lenses: stepLenses, box: stepBox, map: stepMap };
    const nodes = fns[step]();
    if (!nodes.length) return;
    // Keep focus on the same control after a re-render
    const active = document.activeElement; const path = active && stepEl.contains(active) ? [...stepEl.querySelectorAll('input,button,textarea,select,a')].indexOf(active) : -1;
    stepEl.replaceChildren(...nodes);
    stepEl.dataset.step = step;
    if (sameStep) { window.scrollTo(0, y); if (path >= 0) { const n = stepEl.querySelectorAll('input,button,textarea,select,a')[path]; if (n) n.focus({ preventScroll: true }); } }
    else { window.scrollTo(0, 0); stepEl.focus({ preventScroll: true }); document.title = STEPS.find((s) => s[0] === step)[1] + ' · The Interior Paradox'; }
  }
  render();
})();
