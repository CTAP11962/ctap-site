// Shared pieces for the coat check and the four-coats exercise. Runs in the browser only.
'use strict';
window.CoatKit = (function () {
  const { el, coats } = window.CTAP;
  const D = coats();

  // A coat chooser: a native select grouped by the nine groups, plus "something else".
  function picker(wrap, id, opts = {}) {
    const sel = el('select', { id, 'aria-describedby': id + '-info' },
      el('option', { value: '' }, opts.placeholder || 'Choose a coat…'),
      D.clusters.map((cl) => el('optgroup', { label: cl.name }, D.coats.filter((c) => c.cluster === cl.id).map((c) => el('option', { value: c.id }, c.name)))),
      el('option', { value: '__other' }, 'Something else (I’ll name it)'));
    const otherId = id + '-other';
    const other = el('input', { type: 'text', id: otherId, maxlength: 80, placeholder: 'e.g. the it’s-fine coat' });
    const otherWrap = el('div', { class: 'field other-coat', hidden: true }, el('label', { for: otherId }, 'Name the coat in your own words'), other);
    const info = el('div', { class: 'coat-info small', id: id + '-info', 'aria-live': 'polite' });
    wrap.append(sel, otherWrap, info);
    function show() {
      otherWrap.hidden = sel.value !== '__other';
      const c = D.byId[sel.value];
      info.replaceChildren(...(c ? [el('p', {}, c.description), el('p', {}, el('strong', {}, 'Box often underneath: '), '“' + c.box + '”'), el('p', {}, el('strong', {}, 'Ask yourself: '), c.prompt)] : []));
      if (opts.onchange) opts.onchange(get());
    }
    sel.addEventListener('change', () => { show(); if (sel.value === '__other') other.focus(); });
    other.addEventListener('input', () => opts.onchange && opts.onchange(get()));
    function get() {
      if (sel.value === '__other') { const n = other.value.trim(); return n ? { id: null, name: n, cluster: null } : null; }
      const c = D.byId[sel.value]; return c ? { id: c.id, name: c.name, cluster: c.cluster } : null;
    }
    function set(v) {
      if (!v) { sel.value = ''; other.value = ''; }
      else if (v.id && D.byId[v.id]) sel.value = v.id;
      else { sel.value = '__other'; other.value = v.name || ''; }
      show();
    }
    return { get, set, select: sel };
  }

  // 0 = same coat, 1 = same group, 2 = different group. null if either side is missing.
  function gap(a, b) {
    if (!a || !b) return null;
    if (a.id && b.id) return a.id === b.id ? 0 : (a.cluster === b.cluster ? 1 : 2);
    return a.name.trim().toLowerCase() === b.name.trim().toLowerCase() ? 0 : 2;
  }
  const gapWords = (g) => g === null ? 'Not known' : ['Same coat', 'Close: same group', 'Different coats'][g];
  const confWords = (v) => v >= 80 ? 'very sure' : v >= 60 ? 'fairly sure' : v >= 40 ? 'half sure' : v >= 20 ? 'not very sure' : 'just guessing';

  async function fillBoxList(list) {
    const C = await window.CTAP.content();
    const boxes = [...new Set([...C.chairs.map((c) => c.box.name), ...D.coats.map((c) => c.box)])];
    list.replaceChildren(...boxes.map((b) => el('option', { value: b })));
  }
  function slider(input, out) {
    const upd = () => { out.textContent = `${input.value}%: ${confWords(Number(input.value))}`; input.setAttribute('aria-valuetext', out.textContent); };
    input.addEventListener('input', upd); upd();
  }
  return { D, picker, gap, gapWords, confWords, fillBoxList, slider };
})();
