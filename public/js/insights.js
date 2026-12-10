// Live Insights: charts that update in real time over Server-Sent Events.
'use strict';
(function () {
  if (window.CTAP.offline) return; // needs the server; the page shows a note instead
  const { el, ago, fmtDate } = window.CTAP;
  const cream = '#e3d3b4', grid = 'rgba(255,255,255,.08)', text = '#d9d2c5';
  const palette = ['#e3d3b4', '#9aa3ad', '#c9a96e', '#7d8a7a', '#b98b73', '#6f7680', '#d7c08f', '#a7b59a', '#8e7d6b', '#c4c8cf'];
  Chart.defaults.color = text;
  Chart.defaults.font.family = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  Chart.defaults.borderColor = grid;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Chart.defaults.animation = reduce ? false : { duration: 600 };
  const wrap = (s, n = 26) => s.length > n ? s.slice(0, n - 1) + '…' : s;

  const hbar = (id) => new Chart(document.getElementById(id), {
    type: 'bar', data: { labels: [], datasets: [{ data: [], backgroundColor: cream, borderRadius: 4 }] },
    options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } }
  });
  const charts = {
    chairs: hbar('ch-chairs'),
    boxes: hbar('ch-boxes'),
    reactions: new Chart(document.getElementById('ch-reactions'), {
      type: 'doughnut', data: { labels: [], datasets: [{ data: [], backgroundColor: ['#e3d3b4', '#b98b73', '#9aa3ad', '#7d8a7a'], borderColor: '#26272b', borderWidth: 2 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    }),
    time: new Chart(document.getElementById('ch-time'), {
      type: 'line', data: { labels: [], datasets: [{ label: 'Comments', data: [], borderColor: cream, backgroundColor: 'rgba(227,211,180,.15)', fill: true, tension: .3, cubicInterpolationMode: 'monotone', pointRadius: 2 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    }),
    ratings: new Chart(document.getElementById('ch-ratings'), {
      type: 'bar', data: { labels: ['1 ★', '2 ★', '3 ★', '4 ★', '5 ★'], datasets: [{ data: [], backgroundColor: '#c9a96e', borderRadius: 4 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    })
  };
  const setText = (id, s) => { document.getElementById(id).textContent = s; };
  const seen = new Set();

  function update(s) {
    setText('s-total', s.total);
    setText('s-avg', s.averageRating === null ? '–' : s.averageRating.toFixed(1));
    setText('s-rated', s.ratedCount ? `from ${s.ratedCount} rating${s.ratedCount > 1 ? 's' : ''}` : 'no ratings yet');
    setText('s-top', s.topChairs[0] ? s.topChairs[0].label : '–');
    document.getElementById('s-top').style.fontSize = '1.4rem';
    setText('s-watch', s.watching);

    charts.chairs.data.labels = s.topChairs.map((x) => wrap(x.label)); charts.chairs.data.datasets[0].data = s.topChairs.map((x) => x.count); charts.chairs.update();
    charts.boxes.data.labels = s.topBoxes.map((x) => wrap(x.label)); charts.boxes.data.datasets[0].data = s.topBoxes.map((x) => x.count); charts.boxes.update();
    charts.reactions.data.labels = s.reactions.map((x) => x.label); charts.reactions.data.datasets[0].data = s.reactions.map((x) => x.count); charts.reactions.update();
    charts.time.data.labels = s.overTime.map((x) => new Date(x.date + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
    charts.time.data.datasets[0].data = s.overTime.map((x) => x.count); charts.time.update();
    charts.ratings.data.datasets[0].data = s.ratingDist.map((x) => x.count); charts.ratings.update();

    // Text versions for screen readers
    setText('ch-chairs-text', 'Most mentioned chairs: ' + (s.topChairs.map((x) => `${x.label} ${x.count}`).join(', ') || 'none yet'));
    setText('ch-boxes-text', 'Most mentioned boxes: ' + (s.topBoxes.map((x) => `${x.label} ${x.count}`).join(', ') || 'none yet'));
    setText('ch-reactions-text', 'Reactions: ' + s.reactions.map((x) => `${x.label} ${x.count}`).join(', '));
    setText('ch-ratings-text', 'Ratings: ' + s.ratingDist.map((x) => `${x.rating} stars ${x.count}`).join(', '));
    const last7 = s.overTime.slice(-7).reduce((a, x) => a + x.count, 0);
    setText('ch-time-text', `Comments in the last 7 days: ${last7}.`);

    const hl = document.getElementById('top-hl');
    hl.replaceChildren(el('h3', { class: 'small muted' }, 'Hats'), el('ol', {}, s.topHats.length ? s.topHats.map((x) => el('li', {}, '“' + x.label + '” ', el('span', { class: 'muted' }, '(' + x.count + ')'))) : el('li', { class: 'muted' }, 'None yet')),
      el('h3', { class: 'small muted' }, 'Lenses'), el('ol', {}, s.topLenses.length ? s.topLenses.map((x) => el('li', {}, x.label + ' ', el('span', { class: 'muted' }, '(' + x.count + ')'))) : el('li', { class: 'muted' }, 'None yet')));

    const feed = document.getElementById('feed');
    const first = seen.size === 0;
    feed.replaceChildren(...s.recent.map((c) => {
      const isNew = !first && !seen.has(c.id); seen.add(c.id);
      const tags = [c.reaction && c.reaction.label, ...c.chairs.map((x) => x.label)].filter(Boolean).join(' · ');
      return el('li', { class: isNew ? 'new' : '' }, el('strong', {}, c.name || 'Anonymous'), c.isExample ? el('span', { class: 'badge example' }, 'Example') : null, ' ',
        el('time', { class: 'small muted', datetime: c.createdAt, title: fmtDate(c.createdAt) }, ago(c.createdAt)),
        el('div', {}, c.body.length > 140 ? c.body.slice(0, 139) + '…' : c.body), tags ? el('div', { class: 'small muted' }, tags) : null);
    }));
    if (!s.recent.length) feed.append(el('li', { class: 'muted' }, 'Nothing yet.'));
    setText('updated', 'Last update: ' + fmtDate(s.updatedAt));
  }

  const dot = document.getElementById('live-dot'), lt = document.getElementById('live-text');
  const es = new EventSource('/api/stream');
  es.onopen = () => { dot.classList.add('on'); lt.textContent = 'Live.'; };
  es.onerror = () => { dot.classList.remove('on'); lt.textContent = 'Reconnecting…'; };
  es.addEventListener('stats', (e) => update(JSON.parse(e.data)));
  es.addEventListener('watching', (e) => setText('s-watch', JSON.parse(e.data).watching));
})();
