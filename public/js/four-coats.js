// Four-coats exercise for clinicians and homework. Everything stays in this browser.
'use strict';
(function () {
  const { el, history, fmtDate, download, announce } = window.CTAP;
  const K = window.CoatKit, D = K.D;
  const $ = (id) => document.getElementById(id);
  const form = $('fc-form'), trustedPanel = $('fc-trusted'), result = $('fc-result');
  form.classList.add('no-print');
  K.fillBoxList($('box-list'));
  K.slider($('fc-conf'), $('fc-conf-out'));
  let manualStep = false, trusted = null, current = null;

  const self = K.picker($('fc-self-wrap'), 'fc-self', { onchange: (v) => {
    const c = v && D.byId[v.id];
    $('fc-box-hint').replaceChildren(...(c ? ['The box this coat often covers: “' + c.box + '”. ',
      el('button', { type: 'button', class: 'btn small secondary', onclick: () => { $('fc-box').value = c.box; autoStep(); } }, 'Use it')] : []));
    autoStep();
  } });
  const think = K.picker($('fc-think-wrap'), 'fc-think', { onchange: () => autoStep() });
  const worn = K.picker($('fc-worn-wrap'), 'fc-worn', { placeholder: 'No evidence yet' });
  const other = K.picker($('fc-other-wrap'), 'fc-other');

  // Use: session / homework chips
  document.querySelectorAll('#fc-use input').forEach((i) => i.addEventListener('change', () => document.querySelectorAll('#fc-use .chip').forEach((c) => c.classList.toggle('checked', c.querySelector('input').checked))));

  // Phantom lenses
  const phBox = (p) => el('label', {}, el('input', { type: 'checkbox', name: 'fc-ph', value: p.id, onchange: autoStep }), p.label + (p.dir === 'both' ? ' (on me or them)' : '') + (p.effect === 'hides' ? ' (hides a coat)' : ''));
  $('fc-ph-self').append(...D.phantoms.filter((p) => p.dir !== 'other').map(phBox));
  $('fc-ph-other').append(...D.phantoms.filter((p) => p.dir === 'other').map(phBox));

  // Healthy-coat questions
  $('fc-health').append(...D.healthQuestions.map((q, i) => el('fieldset', { class: 'hq' }, el('legend', {}, q),
    el('div', { class: 'chips' }, [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, t]) => el('label', { class: 'chip' }, el('input', { type: 'radio', name: 'fc-h' + i, value: v }), t))))));
  $('fc-health').addEventListener('change', (e) => { const fs = e.target.closest('.chips'); if (fs) fs.querySelectorAll('.chip').forEach((c) => c.classList.toggle('checked', c.querySelector('input').checked)); });

  // Practice step
  const stepSel = $('fc-step');
  stepSel.append(...D.steps.map((s) => el('option', { value: s.n }, `${s.n}. ${s.name}` + (s.for === 'self' ? ' (your own coats)' : ' (other people’s coats)'))));
  const showStep = () => { $('fc-step-text').textContent = D.step(stepSel.value).text; };
  stepSel.addEventListener('change', () => { manualStep = true; showStep(); });
  function checkedPhantoms() { return [...document.querySelectorAll('input[name=fc-ph]:checked')].map((i) => i.value); }
  function suggest() {
    const ph = checkedPhantoms();
    if (ph.length) return D.phantom(ph[0]).step;
    if (!$('fc-box').value.trim()) return 2;
    if (!trusted) return 3;
    return K.gap(trusted.coat, think.get()) > 0 ? 4 : 5;
  }
  function autoStep() { if (!manualStep) { stepSel.value = suggest(); showStep(); } }
  $('fc-box').addEventListener('input', autoStep);
  autoStep();

  // Labels for tracking
  const entries = () => history.list().filter((e) => e.type === 'fourcoats');
  function fillLabels() {
    const labels = [...new Set(entries().map((e) => e.label || ''))];
    $('fc-labels').replaceChildren(...labels.filter(Boolean).map((l) => el('option', { value: l })));
    const sel = $('fc-track-label'); const cur = sel.value;
    sel.replaceChildren(...(labels.length ? labels.map((l) => el('option', { value: l }, l || '(no label)')) : [el('option', { value: '' }, 'No saved entries yet')]));
    if (labels.includes(cur)) sel.value = cur;
  }

  // ---------- Trusted other on the same device ----------
  function handOver(on) {
    form.hidden = on; result.hidden = on || !current; trustedPanel.hidden = !on;
    $('fc-track-h').closest('section').hidden = on;
    if (on) { $('fc-trusted-setting').textContent = $('fc-setting').value.trim() ? 'The situation: ' + $('fc-setting').value.trim() : ''; trustedPanel.focus(); window.scrollTo(0, 0); }
  }
  $('fc-trusted-start').addEventListener('click', () => { other.set(trusted ? trusted.coat : null); handOver(true); });
  $('fc-trusted-cancel').addEventListener('click', () => { handOver(false); $('fc-trusted-start').focus(); });
  $('fc-trusted-done').addEventListener('click', () => {
    const c = other.get();
    if (!c) { announce('Please pick a coat first.'); other.select.focus(); return; }
    trusted = { coat: c, words: $('fc-other-words').value.trim(), who: $('fc-other-who').value.trim() };
    other.set(null); $('fc-other-words').value = ''; $('fc-other-who').value = '';
    handOver(false);
    $('fc-trusted-status').hidden = false;
    $('fc-trusted-status').textContent = 'A trusted person’s answer is saved' + (trusted.who ? ` (${trusted.who})` : '') + '. It stays hidden until you show the four coats.';
    $('fc-trusted-clear').hidden = false;
    autoStep();
    announce('Trusted person’s answer saved and hidden');
  });
  $('fc-trusted-clear').addEventListener('click', () => { trusted = null; $('fc-trusted-status').hidden = true; $('fc-trusted-clear').hidden = true; autoStep(); });

  // ---------- Build the entry ----------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('fc-error'); err.textContent = '';
    const s = self.get(), t = think.get();
    if (!s) { err.textContent = 'Pick the coat you think you’re wearing (Coat 2).'; self.select.focus(); return; }
    if (!t) { err.textContent = 'Pick the coat you think they see (Coat 4).'; think.select.focus(); return; }
    const w = worn.get(), o = trusted ? trusted.coat : null;
    current = {
      type: 'fourcoats', label: $('fc-label').value.trim(), setting: $('fc-setting').value.trim(),
      use: document.querySelector('input[name=fc-use]:checked').value,
      self: s, box: $('fc-box').value.trim(), layers: $('fc-layers').value.trim(),
      who: $('fc-who').value.trim(), think: t, conf: Number($('fc-conf').value),
      trusted, worn: w, evidence: $('fc-evidence').value.trim(),
      phantoms: checkedPhantoms(), health: D.healthQuestions.map((q, i) => (document.querySelector(`input[name=fc-h${i}]:checked`) || {}).value || ''),
      step: Number(stepSel.value), notes: $('fc-notes').value.trim(),
      gaps: { '1-2': K.gap(w, s), '1-3': K.gap(w, o), '3-4': K.gap(o, t), '2-4': K.gap(s, t), '2-3': K.gap(s, o) }
    };
    drawResult(false);
    result.focus();
  });

  const gapRows = () => [
    ...D.gaps.map((g) => ({ key: g.pair.join('-'), name: `Coat ${g.pair[0]} and Coat ${g.pair[1]}: ${g.name}`, text: g.text })),
    { key: '2-3', name: 'Coat 2 and Coat 3: What you think you wear and what they see', text: 'The trusted person’s view next to your own. If they see a coat you didn’t name, it may be one you’ve worn so long you’ve stopped noticing it.' }];
  function coatCard(n, title, coat, extra) {
    return el('div', { class: 'four-card' + (coat ? '' : ' unknown') }, el('p', { class: 'kicker' }, 'Coat ' + n), el('h3', {}, title),
      el('p', { class: 'boxname' }, coat ? coat.name : 'Not known'), extra || null);
  }
  function healthSummary(h) {
    const yes = h.filter((x) => x === 'yes').length, answered = h.filter(Boolean).length;
    return answered ? `${yes} of ${D.healthQuestions.length} healthy signs` + (answered < D.healthQuestions.length ? ` (${answered} answered)` : '') : 'Not answered';
  }
  function drawResult(saved) {
    const r = current, st = D.step(r.step);
    const fusedHint = r.trusted && r.gaps['2-3'] === 2 && r.gaps['3-4'] === 2;
    result.hidden = false;
    result.replaceChildren(
      el('h2', { id: 'fc-result-h' }, 'The four coats' + (r.label ? ': ' + r.label : '')),
      el('p', { class: 'small muted' }, [fmtDate(r.at || new Date().toISOString()), r.setting, r.use === 'homework' ? 'Homework' : 'In session'].filter(Boolean).join(' · ')),
      el('div', { class: 'four-grid' },
        coatCard(1, 'Actually wearing', r.worn, r.evidence ? el('p', { class: 'small' }, 'Evidence: ' + r.evidence) : el('p', { class: 'small muted' }, 'Nobody sees this one directly.')),
        coatCard(2, 'You think you’re wearing', r.self, r.box ? el('p', { class: 'small' }, 'Box: “' + r.box + '”') : null),
        coatCard(3, 'Others see' + (r.trusted && r.trusted.who ? ` (${r.trusted.who})` : ''), r.trusted && r.trusted.coat, r.trusted && r.trusted.words ? el('p', { class: 'small' }, '“' + r.trusted.words + '”') : (!r.trusted ? el('p', { class: 'small muted' }, 'No trusted person this time.') : null)),
        coatCard(4, 'You think they see' + (r.who ? ` (${r.who})` : ''), r.think, el('p', { class: 'small' }, `${r.conf}% sure (${K.confWords(r.conf)})`))),
      el('h3', {}, 'The gaps'),
      el('div', { class: 'table-scroll' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Between'), el('th', { scope: 'col' }, 'Gap'), el('th', { scope: 'col' }, 'What it can mean'))),
        el('tbody', {}, gapRows().map((g) => el('tr', { class: r.gaps[g.key] === null ? 'unknown' : '' }, el('th', { scope: 'row' }, g.name),
          el('td', { class: 'gap-cell gap-' + r.gaps[g.key] }, K.gapWords(r.gaps[g.key])), el('td', {}, g.text)))))),
      fusedHint ? el('p', { class: 'note' }, 'The trusted person sees a coat that’s far from both of yours. That can point to a coat worn so long it’s stopped being noticed (a fused coat). Come at it through the box.') : null,
      el('dl', { class: 'kv' },
        el('dt', {}, 'Box underneath'), el('dd', {}, r.box ? '“' + r.box + '”' : 'Not named yet'),
        r.layers ? [el('dt', {}, 'Layers underneath'), el('dd', {}, r.layers)] : null,
        el('dt', {}, 'Lens'), el('dd', {}, r.phantoms.length ? r.phantoms.map((id) => D.phantom(id).label).join('; ') : 'None ticked'),
        el('dt', {}, 'Healthy coat?'), el('dd', {}, healthSummary(r.health)),
        el('dt', {}, 'Practice step'), el('dd', {}, el('strong', {}, `${st.n}. ${st.name}. `), st.text),
        r.notes ? [el('dt', {}, 'Notes'), el('dd', {}, r.notes)] : null),
      r.phantoms.length ? el('ul', { class: 'small' }, r.phantoms.map((id) => el('li', {}, D.phantom(id).label + ': ' + D.phantom(id).question))) : null,
      el('div', { class: 'btn-row no-print' },
        el('button', { class: 'btn', type: 'button', disabled: saved, onclick: (ev) => { const e = history.add({ ...r }); current = e; ev.currentTarget.disabled = true; ev.currentTarget.textContent = 'Saved'; fillLabels(); $('fc-track-label').value = e.label || ''; drawTrack(); announce('Entry saved in this browser'); } }, saved ? 'Saved' : 'Save this entry'),
        el('button', { class: 'btn secondary', type: 'button', onclick: () => window.print() }, 'Print or save as PDF'),
        el('button', { class: 'btn secondary', type: 'button', onclick: () => download(`four-coats-${(r.label || 'entry').replace(/[^\w-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.txt`, summaryText(r)) }, 'Download summary'),
        el('button', { class: 'btn secondary', type: 'button', onclick: newEntry }, 'Start a new entry')),
      el('p', { class: 'small muted' }, 'CTAP and its coat model are proposals that haven’t been tested in research yet. Use this as material for conversation, not as a measurement or a diagnosis.'));
  }
  function newEntry() {
    form.reset(); [self, think, worn].forEach((p) => p.set(null)); trusted = null; current = null; manualStep = false;
    $('fc-trusted-status').hidden = true; $('fc-trusted-clear').hidden = true; result.hidden = true;
    document.querySelectorAll('#fc-form .chip').forEach((c) => c.classList.toggle('checked', c.querySelector('input').checked));
    K.slider($('fc-conf'), $('fc-conf-out')); autoStep(); window.scrollTo(0, 0); $('fc-label').focus();
  }
  function summaryText(r) {
    const L = ['THE FOUR COATS: CTAP EXERCISE SUMMARY', 'Date: ' + fmtDate(r.at || new Date().toISOString())];
    if (r.label) L.push('Patient label: ' + r.label);
    if (r.setting) L.push('Situation: ' + r.setting);
    L.push('Used: ' + (r.use === 'homework' ? 'homework' : 'in session'), '');
    L.push('Coat 1, actually wearing: ' + (r.worn ? r.worn.name + (r.evidence ? ' (evidence: ' + r.evidence + ')' : '') : 'not known'));
    L.push('Coat 2, think I’m wearing: ' + r.self.name);
    L.push('Box underneath: ' + (r.box || 'not named'));
    if (r.layers) L.push('Layers underneath: ' + r.layers);
    L.push('Coat 3, others see: ' + (r.trusted ? r.trusted.coat.name + (r.trusted.who ? ' (' + r.trusted.who + ')' : '') + (r.trusted.words ? ': "' + r.trusted.words + '"' : '') : 'not asked'));
    L.push('Coat 4, think they see: ' + r.think.name + (r.who ? ' (' + r.who + ')' : '') + `, ${r.conf}% sure`, '', 'Gaps:');
    for (const g of gapRows()) L.push(`- ${g.name}: ${K.gapWords(r.gaps[g.key])}`);
    L.push('', 'Lens (possible phantom coats): ' + (r.phantoms.length ? r.phantoms.map((id) => D.phantom(id).label).join('; ') : 'none ticked'));
    L.push('Healthy coat check: ' + healthSummary(r.health));
    D.healthQuestions.forEach((q, i) => L.push(`  ${q} ${r.health[i] || '-'}`));
    const st = D.step(r.step); L.push('', `Practice step ${st.n}, ${st.name}: ${st.text}`);
    if (r.notes) L.push('Notes: ' + r.notes);
    L.push('', 'CTAP is a proposed framework that has not been tested in research yet. Educational self-examination aid, not a diagnostic instrument or a substitute for professional care.');
    return L.join('\n');
  }

  // ---------- Tracking ----------
  let chart = null;
  function drawTrack() {
    const label = $('fc-track-label').value;
    const list = entries().filter((e) => (e.label || '') === label);
    const box = $('fc-track');
    if (!list.length) { box.replaceChildren(el('p', { class: 'muted' }, 'Save an entry to start tracking. Use the same patient label each time.')); $('fc-chart-wrap').hidden = true; return; }
    const csv = () => {
      const cols = ['date', 'label', 'situation', 'use', 'coat_think_wearing', 'box', 'coat_think_they_see', 'confidence', 'coat_others_see', 'trusted_person', 'coat_actually_wearing', 'gap_2_4', 'gap_3_4', 'gap_2_3', 'gap_1_2', 'gap_1_3', 'lenses', 'healthy_signs', 'practice_step', 'notes'];
      const esc = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const rows = list.map((e) => [e.at, e.label, e.setting, e.use, e.self.name, e.box, e.think.name, e.conf, e.trusted ? e.trusted.coat.name : '', e.trusted ? e.trusted.who : '', e.worn ? e.worn.name : '',
        e.gaps['2-4'], e.gaps['3-4'], e.gaps['2-3'], e.gaps['1-2'], e.gaps['1-3'], e.phantoms.map((id) => D.phantom(id).label).join('; '), e.health.filter((x) => x === 'yes').length, e.step, e.notes]);
      download(`four-coats-${(label || 'no-label').replace(/[^\w-]+/g, '_')}.csv`, '\uFEFF' + [cols, ...rows].map((r) => r.map(esc).join(',')).join('\r\n'), 'text/csv');
    };
    box.replaceChildren(
      el('div', { class: 'table-scroll' }, el('table', { class: 'data' },
        el('thead', {}, el('tr', {}, ['Date', 'Situation', 'Think wearing', 'Think they see', 'Sure', 'Others see', 'Gap 2–4', 'Gap 3–4', 'Step', ''].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, list.map((e) => el('tr', {}, el('td', {}, fmtDate(e.at)), el('td', {}, e.setting || ''), el('td', {}, e.self.name), el('td', {}, e.think.name), el('td', {}, e.conf + '%'),
          el('td', {}, e.trusted ? e.trusted.coat.name : '–'), el('td', {}, K.gapWords(e.gaps['2-4'])), el('td', {}, K.gapWords(e.gaps['3-4'])), el('td', {}, String(e.step)),
          el('td', {}, el('button', { class: 'btn small secondary', type: 'button', onclick: () => { current = e; drawResult(true); result.focus(); } }, 'Open'), ' ',
            el('button', { class: 'btn small danger', type: 'button', 'aria-label': 'Delete entry from ' + fmtDate(e.at), onclick: () => { if (confirm('Delete this entry?')) { history.remove(e.id); fillLabels(); drawTrack(); } } }, 'Delete'))))))),
      el('div', { class: 'btn-row' }, el('button', { class: 'btn small', type: 'button', onclick: csv }, 'Download these entries (CSV)')));
    const wrap = $('fc-chart-wrap');
    wrap.hidden = list.length < 2;
    if (list.length < 2 || typeof Chart === 'undefined') return;
    const data = {
      labels: list.map((e) => new Date(e.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
      datasets: [
        { label: 'Gap: think wearing vs think they see (2–4)', data: list.map((e) => e.gaps['2-4']), borderColor: '#e3d3b4', backgroundColor: '#e3d3b4', tension: 0, spanGaps: true },
        { label: 'Gap: others see vs think they see (3–4)', data: list.map((e) => e.gaps['3-4']), borderColor: '#9aa3ad', backgroundColor: '#9aa3ad', borderDash: [6, 4], tension: 0, spanGaps: true }]
    };
    Chart.defaults.color = '#d9d2c5';
    if (chart) chart.destroy();
    chart = new Chart($('fc-chart'), { type: 'line', data, options: { maintainAspectRatio: false, animation: false,
      scales: { y: { min: 0, max: 2, ticks: { stepSize: 1, callback: (v) => ['Same', 'Close', 'Different'][v] } } }, plugins: { legend: { position: 'bottom' } } } });
  }
  $('fc-track-label').addEventListener('change', drawTrack);
  fillLabels(); drawTrack();
})();
