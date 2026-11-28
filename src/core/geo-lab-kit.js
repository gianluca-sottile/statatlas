/* StatAtlas · core/geo-lab-kit.js — strumenti comuni ai laboratori spaziali 26–31 su geografie reali.
 * Geometria in metri (EPSG:32633), campionamento in poligoni reali (fori, isole), griglia dell'isola maggiore,
 * campo gaussiano latente condiviso (lab 29–30), interfaccia a tre livelli, curricolo e Challenges. */
var SA = window.SA || (window.SA = {});
SA.geoKit = (function () {
  'use strict';
  var DS = 'sicilia-comuni-2026';
  function EN() { return !!(SA.i18n && SA.i18n.isEnglish && SA.i18n.isEnglish()); }
  function t(it, en) { return EN() ? en : it; }
  function fmt(v, d) { return !isFinite(v) ? '—' : SA.fmt ? SA.fmt(v, d) : (+v).toFixed(d); }
  function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
  function sd(a) { var m = mean(a); return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1)); }
  function quantile(a, p) { var b = a.filter(isFinite).sort(function (x, y) { return x - y; }); if (!b.length) return NaN; var x = (b.length - 1) * p, i = Math.floor(x), f = x - i; return b[i] * (1 - f) + b[Math.min(i + 1, b.length - 1)] * f; }
  function pnorm(z) { return SA.sf.pnorm(z); }
  function ds() { return SA.geo.dataset(DS); }
  var PROV = { it: 'Confini reali ISTAT 2026 · valori simulati, non dati osservati', en: 'Real ISTAT 2026 boundaries · simulated values, not observed data' };
  function provenance(extraIt, extraEn) { return t(PROV.it + (extraIt ? ' · ' + extraIt : ''), PROV.en + (extraEn ? ' · ' + extraEn : '')); }

  /* ---------- geometria ---------- */
  function inRing(x, y, r) { var c = false; for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function pip(x, y, rings) { var c = false; rings.forEach(function (r) { if (inRing(x, y, r)) c = !c; }); return c; } // pari-dispari: i fori sono esclusi
  function bbox(rings) { var b = [Infinity, Infinity, -Infinity, -Infinity]; rings.forEach(function (r) { r.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); }); return b; }
  function ringArea(r) { var s = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(s) / 2; }
  function area(rings) { // m²: anelli esterni meno fori (un anello è foro se cade dentro un altro anello)
    return rings.reduce(function (s, r, k) { var hole = rings.some(function (o, h) { return h !== k && inRing(r[0][0], r[0][1], o); }); return s + (hole ? -1 : 1) * ringArea(r); }, 0);
  }
  function segDist(x, y, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0; return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy); }
  function distToBoundary(x, y, rings) { var m = Infinity; rings.forEach(function (r) { for (var i = 0, j = r.length - 1; i < r.length; j = i++) m = Math.min(m, segDist(x, y, r[j], r[i])); }); return m; }
  function sampleIn(rings, rng, bb) { bb = bb || bbox(rings); for (var k = 0; k < 100000; k++) { var x = bb[0] + rng.unif() * (bb[2] - bb[0]), y = bb[1] + rng.unif() * (bb[3] - bb[1]); if (pip(x, y, rings)) return [x, y]; } throw new Error('Campionamento nel poligono non riuscito'); }
  function pathOf(rings, tx, ty) { var d = ''; rings.forEach(function (r) { r.forEach(function (q, k) { d += (k ? 'L' : 'M') + tx(q[0]).toFixed(1) + ',' + ty(q[1]).toFixed(1); }); d += 'Z'; }); return d; }

  /* griglia regolare (lato in km) dentro l'isola maggiore: centro della cella dentro un comune */
  var gridCache = {};
  function islandGrid(cellKm) {
    if (gridCache[cellKm]) return gridCache[cellKm];
    var D = ds(), main = D.units.filter(function (u) { return u.main; }), bbs = main.map(function (u) { return bbox(u.rings); });
    var all = bbox([].concat.apply([], main.map(function (u) { return u.rings; }))), c = cellKm * 1000, cells = [];
    for (var y = all[1] + c / 2; y < all[3]; y += c) for (var x = all[0] + c / 2; x < all[2]; x += c) {
      for (var k = 0; k < main.length; k++) { var b = bbs[k]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if (pip(x, y, main[k].rings)) { cells.push({ x: x, y: y, unit: main[k].index }); break; } }
    }
    gridCache[cellKm] = { cells: cells, cell: c, bbox: all };
    return gridCache[cellKm];
  }
  /* campo gaussiano latente sulle celle (km): stessa realizzazione per sensori, verità e nuovi sensori */
  function latentField(cells, par, seed) {
    var pts = cells.map(function (q) { return { x: q.x / 1000, y: q.y / 1000 }; }), o = Object.assign({ model: 'exponential', sigma2: 1, phi: 40, nugget: 0, ratio: 1, angle: 0 }, par);
    var C = SA.geostat.covariance(pts, o, false), L = null, jit = 0;
    for (var a = 0; a < 6 && !L; a++) { try { if (jit) for (var i = 0; i < C.length; i++) C[i][i] += jit; L = SA.geostat.cholesky(C); } catch (e) { jit = jit ? jit * 10 : 1e-10; } }
    var z = SA.geostat.sample(L, new SA.RRNG(seed));
    return { z: Array.from(z), jitter: jit, pts: pts, params: o };
  }


  /* livello di celle della griglia, ritagliato sull'isola maggiore, sopra la mappa (lab 29–30) */
  function cellsLayer(map, grid, id) {
    var P = SA.plot, o = map.overlay, D = ds(), d = '';
    D.units.forEach(function (u) { if (u.main) d += pathOf(u.rings, map.tx, map.ty); });
    var cp = P.svg('clipPath', { id: id }, o); P.svg('path', { d: d }, cp);
    var g = P.svg('g', { 'clip-path': 'url(#' + id + ')' }, o), w = grid.cell * map.scale + 0.8;
    var rects = grid.cells.map(function (c) { return P.svg('rect', { x: map.tx(c.x) - w / 2, y: map.ty(c.y) - w / 2, width: w, height: w, class: 'gcell' }, g); });
    var top = P.svg('g', null, o);
    return { g: g, top: top, rects: rects, paint: function (fn) { rects.forEach(function (r, k) { var f = fn(k); r.style.fill = f || 'none'; }); }, show: function (b) { g.style.display = b ? '' : 'none'; } };
  }
  function nearestCell(grid, x, y) { var best = -1, bd = Infinity; grid.cells.forEach(function (c, k) { var dd = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y); if (dd < bd) { bd = dd; best = k; } }); return { k: best, d: Math.sqrt(bd) }; }
  function divColor(v, m) { var k = Math.max(0, Math.min(4, Math.floor((v / (m || 1) + 1) / 2 * 5))); return 'var(--geo-d' + k + ')'; }

  /* ---------- interfaccia ---------- */
  var LEVELS = [['esplora', 'Esplora', 'Explore'], ['comprendi', 'Comprendi', 'Understand'], ['approfondisci', 'Approfondisci', 'Go deeper']];
  function levels(get, set, hints) {
    var el = SA.ui.el, hint = el('p.muted', { style: 'margin:0 0 10px' });
    var btns = LEVELS.map(function (L) { return el('button', { type: 'button', 'data-level': L[0], 'aria-pressed': 'false', onclick: function () { set(L[0]); sync(); } }, t(L[1], L[2])); });
    function sync() { var v = get(); btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.level === v)); }); hint.textContent = hints[v] ? t(hints[v][0], hints[v][1]) : ''; }
    return { node: el('div', el('div.mo-levels', { role: 'group', 'aria-label': t('Livello di lettura', 'Reading level') }, btns), hint), sync: sync };
  }
  function validLevel(v) { return LEVELS.some(function (L) { return L[0] === v; }) ? v : 'esplora'; }
  function card(title) { var el = SA.ui.el, c = el('div.mo-card', title ? el('h3', title) : null); for (var i = 1; i < arguments.length; i++) if (arguments[i]) c.appendChild(arguments[i]); return c; }
  function header(page, info, lede, openT) {
    var el = SA.ui.el;
    page.appendChild(el('header.lab-head', el('div', el('div.kicker', info.part.part + ' · ' + info.part.title + ' · ' + t('Laboratorio ', 'Laboratory ') + info.lab.num),
      el('h1', info.lab.title), el('p.lede', lede)), SA.ui.button(t('Approfondisci', 'Explore further'), { icon: 'book', onclick: function () { openT(); } })));
  }
  function select(label, opts, value, onchange) {
    var el = SA.ui.el;
    return el('label.field', el('span', label), el('select', { onchange: function () { onchange(this.value); } }, opts.map(function (o) { return el('option', { value: o[0], selected: String(o[0]) === String(value) }, o[1]); })));
  }
  function predict(name, question, options, correct, feedback) {
    var el = SA.ui.el, fb = el('div.feedback', { role: 'status', hidden: true }), id = name + Date.now();
    return el('details.predict', el('summary', t('La tua previsione (facoltativa)', 'Your prediction (optional)')), el('div.mo-pred', el('p.prose', question),
      el('div.choices', { role: 'radiogroup' }, options.map(function (o, i) {
        return el('div.choice', el('input', { type: 'radio', name: id, id: id + i, value: o[0], onchange: function () { fb.hidden = false; fb.textContent = (o[0] === correct ? '✓ ' : '✗ ') + feedback; } }), el('label', { for: id + i }, o[1]));
      })), fb));
  }
  function table(head) { var el = SA.ui.el, tb = el('tbody'); return { node: el('div.tbl-wrap', el('table.tv.mo-table', el('thead', el('tr', head.map(function (h) { return el('th', h); }))), tb)), body: tb,
    set: function (rows) { tb.innerHTML = ''; rows.forEach(function (r) { tb.appendChild(el('tr', r.map(function (c) { return el('td', c); }))); }); } }; }
  function legendRow(items) { var el = SA.ui.el; return el('div.geo-legend-row', items.map(function (it) { return el('span.geo-legend-item', el('i.geo-sw', { style: 'background:' + it[0] }), it[1]); })); }
  function flash(node) { if (!node) return; node.classList.remove('mo-flash'); void node.offsetWidth; node.classList.add('mo-flash'); }
  function seqColor(v, lo, hi) { var k = hi > lo ? Math.max(0, Math.min(4, Math.floor((v - lo) / (hi - lo) * 5))) : 2; return 'var(--geo-q' + k + ')'; }


  /* ---------- smartphone e tablet: comandi sempre visibili, pannelli a scomparsa ----------
   * La barra in basso NON crea comandi nuovi: inoltra il clic ai pulsanti originali del laboratorio e ne
   * rispecchia stato (disabilitato, etichetta Avvia/Pausa). Compare quando il palcoscenico è sullo schermo
   * e la finestra è ≤ 900 px; sparisce sotto i dialoghi (Challenges, codice R, teoria). */
  function mobileDock(page, stage, items) {
    var dock = document.createElement('nav'); dock.className = 'geo-dock'; dock.hidden = true;
    dock.setAttribute('aria-label', t('Comandi dell’esperimento sempre disponibili', 'Persistent experiment controls'));
    var mq = window.matchMedia ? matchMedia('(max-width: 900px)') : { matches: false }, inView = false, obs = [], io = null, alive = true;
    page.appendChild(dock);
    function build() {
      dock.replaceChildren();
      items.filter(function (it) { return !it.when || it.when(); }).slice(0, 4).forEach(function (it) {
        var src = typeof it.node === 'function' ? it.node() : it.node; if (!src) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'geo-dock-btn' + (it.primary ? ' primary' : '');
        b._get = typeof it.node === 'function' ? it.node : function () { return src; }; b._src = src; b._label = it.label;
        b.addEventListener('click', function () { var cur = b._get(); if (cur && !cur.disabled) cur.click(); setTimeout(sync, 0); });
        dock.appendChild(b);
      });
      sync();
    }
    function labelOf(b) { var raw = b._src.textContent.trim(); return typeof b._label === 'function' ? b._label(raw) : (b._label || raw); }
    function sync() {
      Array.prototype.forEach.call(dock.children, function (b) {
        b._src = b._get() || b._src; var txt = labelOf(b); if (b.textContent !== txt) b.textContent = txt;
        b.disabled = !!b._src.disabled || b._src.getAttribute('data-busy') === '1';
        var pr = b._src.getAttribute('aria-pressed'); if (pr !== null) b.setAttribute('aria-pressed', pr); else b.removeAttribute('aria-pressed');
        b.setAttribute('aria-label', b._src.getAttribute('aria-label') || txt);
      });
      var on = alive && mq.matches && inView && dock.children.length > 0;
      dock.hidden = !on; document.body.classList.toggle('geo-dock-on', on);
    }
    function watch() {
      obs.forEach(function (o) { o.disconnect(); }); obs = [];
      Array.prototype.forEach.call(dock.children, function (b) { var o = new MutationObserver(sync); o.observe(b._src, { attributes: true, childList: true, characterData: true, subtree: true }); obs.push(o); });
    }
    if (window.IntersectionObserver) { io = new IntersectionObserver(function (en) { inView = en[0].isIntersecting; sync(); }, { rootMargin: '-80px 0px -60px 0px' }); io.observe(stage); } else inView = true;
    if (mq.addEventListener) mq.addEventListener('change', sync);
    build(); watch();
    var onLevel = function (e) { if (e.target.closest && e.target.closest('.mo-levels, .mo-views')) setTimeout(function () { if (alive) { build(); watch(); } }, 0); };
    page.addEventListener('click', onLevel);
    return { refresh: function () { build(); watch(); }, sync: sync, node: dock,
      destroy: function () { alive = false; page.removeEventListener('click', onLevel); obs.forEach(function (o) { o.disconnect(); }); if (io) io.disconnect(); if (mq.removeEventListener) mq.removeEventListener('change', sync); document.body.classList.remove('geo-dock-on'); dock.remove(); } };
  }
  /* schede laterali richiudibili sotto i 900 px: il titolo diventa un interruttore; restano aperte quelle indicate */
  function collapsible(side, openIdx) {
    Array.prototype.forEach.call(side.querySelectorAll(':scope > .mo-card'), function (card, k) {
      var h = card.querySelector(':scope > h3'); if (!h) return;
      h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0'); h.classList.add('mo-toggle');
      var set = function (closed) { card.classList.toggle('mo-collapsed', closed); h.setAttribute('aria-expanded', String(!closed)); };
      set((openIdx || [0]).indexOf(k) < 0);
      h.addEventListener('click', function () { set(!card.classList.contains('mo-collapsed')); });
      h.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.click(); } });
    });
  }
  function transportButtons(r) { var tr = r.playBtn.parentNode, b = tr ? tr.querySelectorAll(':scope > button') : []; return { play: r.playBtn, step: b[1], finish: b[2], reset: b[3] }; }

  /* ---------- R ---------- */
  function rVec(a, digits, per) { per = per || 8; var out = [], line = []; a.forEach(function (v, i) { line.push(typeof v === 'number' ? (digits ? (+v).toPrecision(digits) : String(v)) : '"' + v + '"'); if (line.length === per || i === a.length - 1) { out.push(line.join(', ')); line = []; } }); return 'c(\n  ' + out.join(',\n  ') + '\n)'; }
  function rHead(lab, title, lines) {
    return ['# ───────────────────────────────────────────────────────────────', '# StatAtlas · Lab ' + lab + ' — ' + title,
      '# Confini: Istat, confini delle unità amministrative a fini statistici al 1/1/2026 (CC BY 4.0).',
      '# VALORI E POSIZIONI SIMULATI nel browser: non sono dati osservati. Coordinate in metri, EPSG:32633.'].concat(lines || []).concat(['# ───────────────────────────────────────────────────────────────']);
  }

  /* ---------- curricolo, inglese e Challenges installati al montaggio ---------- */
  function curriculum(id, c, p, en, goalsEn) {
    var C = SA.content && SA.content[id], P = SA.pedagogy && SA.pedagogy[id];
    if (C && c) Object.assign(C, c);
    if (P && p) Object.assign(P, p);
    if (SA.english && SA.english.labs && SA.english.labs[id] && en) Object.assign(SA.english.labs[id], en);
    if (SA.englishGoals && goalsEn) SA.englishGoals[id] = goalsEn;
  }
  function challenges(id, bank, en, tasksEn) {
    if (!SA.challenges) return;
    SA.challenges.bank[id] = bank;
    SA.englishChallenges = SA.englishChallenges || {}; SA.englishChallenges[id] = en;
    SA.englishChallenges.pilotTasks = SA.englishChallenges.pilotTasks || {}; SA.englishChallenges.pilotTasks[id] = tasksEn;
  }
  function note(id, codeBox) { if (SA.challenges && SA.challenges.noteStep) SA.challenges.noteStep(id); if (codeBox) codeBox.refresh(); }
  function baseRule(fn) { return function (s, b) { if (!b) return { ready: false, message: t('Apri la sfida per registrare la situazione iniziale.', 'Open the challenge to record the starting point.') }; return fn(s, b); }; }

  return { DS: DS, EN: EN, t: t, fmt: fmt, mean: mean, sd: sd, quantile: quantile, pnorm: pnorm, ds: ds, provenance: provenance,
    pip: pip, inRing: inRing, bbox: bbox, area: area, distToBoundary: distToBoundary, sampleIn: sampleIn, pathOf: pathOf, islandGrid: islandGrid, latentField: latentField, cellsLayer: cellsLayer, nearestCell: nearestCell, divColor: divColor,
    levels: levels, validLevel: validLevel, card: card, header: header, select: select, predict: predict, table: table, legendRow: legendRow, flash: flash, seqColor: seqColor,
    mobileDock: mobileDock, collapsible: collapsible, transportButtons: transportButtons, rVec: rVec, rHead: rHead, curriculum: curriculum, challenges: challenges, note: note, baseRule: baseRule };
})();
