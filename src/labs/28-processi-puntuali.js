/* StatAtlas · Lab 28 — Processi puntuali: «Gli eventi si distribuiscono a caso?» (riprogettazione 2.2, audit §5 LAB 28)
 * Finestra di studio = confine reale del comune di Palermo (ISTAT 2026, EPSG:32633). Eventi SIMULATI, campionati
 * dentro il poligono vero (rigetto sul rettangolo di ingombro). Il numero di eventi n è fissato: tutti i confronti
 * Monte Carlo sono condizionati a n (processo binomiale), non un Poisson con N casuale.
 * K con correzione di bordo «border» (reduced sample): K̂(r) = |A| Σ_{i: b_i ≥ r} #{j ≠ i: d_ij ≤ r} / (n · n_r),
 * n_r = #{i: b_i ≥ r}, b_i = distanza dal confine; L(r) − r = √(K/π) − r. Envelope puntuali 2,5–97,5% e test globale
 * del massimo scarto (MAD) sotto CSR oppure sotto Poisson inomogeneo con l'intensità vera (nota perché simulata). */
(function () {
  'use strict';
  var K, el, S, D, map, run, codeBox, nodes = {}, WIN = null, lv;
  function t(it, en) { return K.t(it, en); }
  function fmt(v, d) { return K.fmt(v, d); }
  var SCEN = {
    casuale: { it: 'Casuale (CSR)', en: 'Random (CSR)' }, aggregato: { it: 'Aggregato (grappoli)', en: 'Clustered' },
    regolare: { it: 'Regolare (distanza minima)', en: 'Regular (minimum distance)' }, gradiente: { it: 'Più eventi verso il centro, senza interazione', en: 'More events towards the centre, no interaction' }
  };
  var RR = []; for (var q = 1; q <= 25; q++) RR.push(q * 0.1); // km

  function setupWindow() {
    if (WIN) return WIN;
    var i = D.byId['082053'], u = D.units[i], rings = u.rings, bb = K.bbox(rings), A = K.area(rings) / 1e6;
    var cen = [u.cx, u.cy]; // centro di riferimento del gradiente: centroide del comune
    WIN = { index: i, rings: rings, bb: bb, A: A, cen: cen };
    return WIN;
  }
  function lambdaRel(p) { return Math.exp(-Math.hypot(p[0] - WIN.cen[0], p[1] - WIN.cen[1]) / 2500); } // intensità relativa del gradiente (max 1)
  function generate(scen, n, seed) {
    var g = new SA.RRNG(seed), pts = [], k;
    if (scen === 'casuale') for (k = 0; k < n; k++) pts.push(K.sampleIn(WIN.rings, g, WIN.bb));
    else if (scen === 'gradiente') while (pts.length < n) { var p = K.sampleIn(WIN.rings, g, WIN.bb); if (g.unif() <= lambdaRel(p)) pts.push(p); }
    else if (scen === 'aggregato') {
      var par = []; for (k = 0; k < 9; k++) par.push(K.sampleIn(WIN.rings, g, WIN.bb));
      while (pts.length < n) { var c = par[Math.floor(g.unif() * par.length)], x = c[0] + 350 * g.norm(), y = c[1] + 350 * g.norm(); if (K.pip(x, y, WIN.rings)) pts.push([x, y]); }
    } else { // inibizione sequenziale semplice, raggio 450 m
      var att = 0; while (pts.length < n && att < 200000) { att++; var p2 = K.sampleIn(WIN.rings, g, WIN.bb); if (pts.every(function (o) { return Math.hypot(o[0] - p2[0], o[1] - p2[1]) >= 450; })) pts.push(p2); }
    }
    return pts;
  }
  /* statistiche (km) */
  function stats(pts) {
    var n = pts.length, P = pts.map(function (p) { return [p[0] / 1000, p[1] / 1000]; });
    var b = pts.map(function (p) { return K.distToBoundary(p[0], p[1], WIN.rings) / 1000; });
    var nn = new Array(n).fill(Infinity), cnt = RR.map(function () { return 0; }), cntN = RR.map(function () { return 0; });
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (i !== j) {
      var d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < nn[i]) nn[i] = d;
      if (d > RR[RR.length - 1]) continue;
      for (var r = 0; r < RR.length; r++) if (d <= RR[r]) { cntN[r]++; if (b[i] >= RR[r]) cnt[r]++; }
    }
    var Kb = RR.map(function (r, k) { var nr = b.filter(function (v) { return v >= r; }).length; return nr ? WIN.A * cnt[k] / (n * nr) : NaN; });
    var Kn = RR.map(function (r, k) { return WIN.A * cntN[k] / (n * (n - 1)); });
    var L = function (Kv) { return Kv.map(function (v, k) { return isFinite(v) ? Math.sqrt(v / Math.PI) - RR[k] : NaN; }); };
    var Lb = L(Kb), Ln = L(Kn), T = Math.max.apply(null, Lb.filter(isFinite).map(Math.abs));
    return { n: n, nn: nn, meanNN: K.mean(nn), b: b, Kb: Kb, Lb: Lb, Ln: Ln, T: T, P: P };
  }
  function newState(prev) {
    var s = { scenario: 'aggregato', n: 120, seed: 2026, level: 'esplora', nsim: 99, nul: 'csr', kde: false, h: 0.6, corr: 'border', selected: null, shown: null, paused: false, regenerations: 0 };
    if (prev) for (var key in s) if (prev[key] !== undefined) s[key] = prev[key];
    s.all = generate(s.scenario, s.n, s.seed); s.shown = s.shown == null || s.shown > s.all.length ? s.all.length : s.shown;
    s.st = stats(s.all); s.patternKey = s.scenario + '|' + s.n + '|' + s.seed; resetSims(s); return s;
  }
  function resetSims(s) { s.simSeed = s.seed + 1; s.srng = new SA.RRNG(s.simSeed); s.sims = []; }
  function simStep() {
    if (S.sims.length >= S.nsim) return false;
    var pts = [], g = S.srng;
    while (pts.length < S.st.n) { var p = K.sampleIn(WIN.rings, g, WIN.bb); if (S.nul === 'csr' || g.unif() <= lambdaRel(p)) pts.push(p); }
    var st = stats(pts); S.sims.push({ Lb: st.Lb, T: st.T, meanNN: st.meanNN }); return true;
  }
  function envelope() {
    if (!S.sims.length) return null;
    return { lo: RR.map(function (_, k) { return K.quantile(S.sims.map(function (s) { return s.Lb[k]; }), 0.025); }), hi: RR.map(function (_, k) { return K.quantile(S.sims.map(function (s) { return s.Lb[k]; }), 0.975); }),
      p: (1 + S.sims.filter(function (s) { return s.T >= S.st.T - 1e-12; }).length) / (S.sims.length + 1), mnn: K.mean(S.sims.map(function (s) { return s.meanNN; })) };
  }
  // generazione progressiva: gli eventi già calcolati dal seed compaiono uno alla volta
  function revealStep() {
    if (S.shown >= S.all.length) return false;
    // a metà della generazione con «Avvia» ci si ferma UNA volta per la previsione (con «Completa» o «Un evento» no)
    if (!S.paused && gen && gen.running && S.shown > 0 && S.shown >= Math.floor(S.all.length / 2)) { S.paused = true; gen.set(false); showPause(); return false; }
    S.shown++;
    if (S.shown >= S.all.length || S.shown % 10 === 0) { resetSims(S); refreshStats(); }
    return true;
  }

  function showPause() {
    var b = nodes.pause; b.innerHTML = ''; b.hidden = false;
    var fb = el('p.mo-say', { style: 'margin:6px 0 0' });
    b.append(el('strong', t('A metà strada: fai una previsione.', 'Halfway: make a prediction.')), el('p', { style: 'margin:4px 0 6px' }, t('Rispetto a eventi caduti del tutto a caso, questi eventi sono…', 'Compared with completely random events, these events are…')),
      el('div.mo-row', [['vicini', t('più vicini', 'closer')], ['caso', t('come il caso', 'as random')], ['lontani', t('più distanziati', 'more spread')]].map(function (o) {
        return SA.ui.button(o[1], { onclick: function () {
          var r = S.st.meanNN / (0.5 / Math.sqrt(S.st.n / WIN.A)), truth = r < 0.85 ? 'vicini' : r > 1.15 ? 'lontani' : 'caso';
          fb.textContent = (o[0] === truth ? '✓ ' : '✗ ') + t('Distanza media dal vicino: ', 'Mean neighbour distance: ') + fmt(S.st.meanNN * 1000, 0) + t(' m contro circa ', ' m against about ') + fmt(500 / Math.sqrt(S.st.n / WIN.A), 0) + t(' m per eventi casuali. La generazione riprende.', ' m for random events. Generation resumes.');
          b.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
          setTimeout(function () { b.hidden = true; if (gen && !gen.running && S.shown < S.all.length) gen.set(true); }, 1600);
        } });
      })), fb, SA.ui.button(t('Salta e continua', 'Skip and continue'), { cls: 'btn-ghost', onclick: function () { b.hidden = true; gen.set(true); } }));
    K.flash(b); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest', behavior: SA.anim && SA.anim.reduced() ? 'auto' : 'smooth' });
  }

  /* ---------- disegno ---------- */
  var gPts, gKde, gSel;
  function overlaySetup() {
    var P = SA.plot, o = map.overlay; while (o.firstChild) o.removeChild(o.firstChild);
    var cp = P.svg('clipPath', { id: 'pp-clip' }, o); P.svg('path', { d: K.pathOf(WIN.rings, map.tx, map.ty) }, cp);
    gKde = P.svg('g', { 'clip-path': 'url(#pp-clip)' }, o); gSel = P.svg('g', null, o); gPts = P.svg('g', null, o);
    P.svg('path', { d: K.pathOf(WIN.rings, map.tx, map.ty), class: 'gwin' }, o);
  }
  function drawPoints() {
    var P = SA.plot; while (gPts.firstChild) gPts.removeChild(gPts.firstChild);
    var r = 4.2 * Math.max(0.6, Math.min(1.6, 260 / Math.sqrt(S.n * 40)));
    for (var i = 0; i < S.shown; i++) P.svg('circle', { cx: map.tx(S.all[i][0]), cy: map.ty(S.all[i][1]), r: i === S.selected ? r * 1.6 : r, class: 'gpt' + (i === S.selected ? ' sel' : i === S.shown - 1 && S.shown < S.all.length ? ' new' : '') }, gPts);
    nodes.counter.textContent = S.shown + ' / ' + S.all.length + t(' eventi', ' events') + (S.paused && S.shown < S.all.length && nodes.pause && !nodes.pause.hidden ? t(' · in pausa per la previsione', ' · paused for the prediction') : '');
  }
  function drawKde() {
    var P = SA.plot; while (gKde.firstChild) gKde.removeChild(gKde.firstChild);
    if (!S.kde) { map.setLegend(legend()); return; }
    var cell = 300, bb = WIN.bb, h = S.h * 1000, vals = [], cells = [];
    for (var y = bb[1] + cell / 2; y < bb[3]; y += cell) for (var x = bb[0] + cell / 2; x < bb[2]; x += cell) {
      var s = 0; for (var i = 0; i < S.shown; i++) { var dx = S.all[i][0] - x, dy = S.all[i][1] - y; s += Math.exp(-(dx * dx + dy * dy) / (2 * h * h)); }
      s = s / (2 * Math.PI * h * h) * 1e6; cells.push([x, y]); vals.push(s); // eventi per km² (senza correzione di bordo)
    }
    var lo = 0, hi = K.quantile(vals, 0.98) || 1, w = cell * map.scale + 0.6;
    cells.forEach(function (c, k) { P.svg('rect', { x: map.tx(c[0]) - w / 2, y: map.ty(c[1]) - w / 2, width: w, height: w, class: 'gcell', style: 'fill:' + K.seqColor(vals[k], lo, hi), 'fill-opacity': 0.72 }, gKde); });
    map.setLegend(el('div', legend(), el('div.geo-legend-title', t('Densità stimata (kernel gaussiano, h = ', 'Estimated density (Gaussian kernel, h = ') + fmt(S.h, 1) + ' km): ' + t('intensità, non interazione', 'intensity, not interaction')),
      K.legendRow([0, 1, 2, 3, 4].map(function (k) { return ['var(--geo-q' + k + ')', fmt(lo + (hi - lo) * k / 5, 1) + '–' + fmt(lo + (hi - lo) * (k + 1) / 5, 1) + (k === 4 ? '+' : '')]; }))));
  }
  function legend() { return el('div.geo-legend-title', t('Eventi simulati nel confine reale del comune di Palermo (area ', 'Simulated events within the real boundary of Palermo (area ') + fmt(WIN.A, 1) + ' km²)'); }
  function drawSel() {
    var P = SA.plot; while (gSel.firstChild) gSel.removeChild(gSel.firstChild);
    var i = S.selected; if (i == null || i >= S.shown) { nodes.unit.innerHTML = ''; nodes.unit.appendChild(el('p.muted', t('Tocca un evento sulla mappa: vedi le distanze dagli altri e il vicino più prossimo.', 'Tap an event on the map: see distances to the others and the nearest neighbour.'))); return; }
    var p = S.all[i], R = 1000, near = [], best = -1, bd = Infinity;
    for (var j = 0; j < S.shown; j++) if (j !== i) { var d = Math.hypot(S.all[j][0] - p[0], S.all[j][1] - p[1]); if (d <= R) near.push(j); if (d < bd) { bd = d; best = j; } }
    near.forEach(function (j) { P.svg('line', { x1: map.tx(p[0]), y1: map.ty(p[1]), x2: map.tx(S.all[j][0]), y2: map.ty(S.all[j][1]), class: 'gpair faint' }, gSel); });
    if (best >= 0) P.svg('line', { x1: map.tx(p[0]), y1: map.ty(p[1]), x2: map.tx(S.all[best][0]), y2: map.ty(S.all[best][1]), class: 'gpair' }, gSel);
    P.svg('circle', { cx: map.tx(p[0]), cy: map.ty(p[1]), r: R * map.scale, class: 'gring' }, gSel);
    var lam = S.shown / WIN.A, exp = lam * Math.PI;
    nodes.unit.innerHTML = '';
    nodes.unit.append(el('h4', t('Evento ', 'Event ') + (i + 1)), el('dl', [[t('Vicino più prossimo', 'Nearest neighbour'), fmt(bd / 1000, 2) + ' km'], [t('Eventi entro 1 km', 'Events within 1 km'), String(near.length)],
      [t('Attesi entro 1 km se casuali', 'Expected within 1 km if random'), fmt(exp, 1) + t(' (senza effetto bordo)', ' (ignoring edges)')], [t('Distanza dal confine', 'Distance to boundary'), fmt(K.distToBoundary(p[0], p[1], WIN.rings) / 1000, 2) + ' km']]
      .reduce(function (a, r) { a.push(el('dt', r[0]), el('dd', r[1])); return a; }, [])));
  }
  function renderStats() {
    if (S.shown < 3) { nodes.big.textContent = '—'; nodes.say.textContent = t('Avvia la generazione degli eventi.', 'Start generating events.'); return; }
    var st = S.st, csr = 0.5 / Math.sqrt(st.n / WIN.A), ratio = st.meanNN / csr, E = envelope();
    nodes.big.innerHTML = ''; nodes.big.append(document.createTextNode(fmt(st.meanNN * 1000, 0) + ' m'), el('small', t('distanza media dal vicino più prossimo', 'mean nearest-neighbour distance')));
    var say = ratio < 0.85 ? t('Gli eventi sono più vicini tra loro di quanto ci si aspetterebbe da eventi casuali: ', 'Events are closer together than random events would be: ') : ratio > 1.15 ? t('Gli eventi si tengono a distanza: più lontani che per caso. ', 'Events keep apart: farther than by chance. ') : t('Distanze simili a quelle di eventi casuali. ', 'Distances similar to random events. ');
    nodes.say.textContent = say + t('per eventi casuali circa ', 'for random events about ') + fmt(csr * 1000, 0) + ' m' + t(' (formula di Clark–Evans, senza correzione di bordo).', ' (Clark–Evans formula, no edge correction).') + (E ? t(' Media nelle simulazioni dello stesso comune: ', ' Mean in simulations within the same window: ') + fmt(E.mnn * 1000, 0) + ' m.' : '');
  }
  function renderL() {
    var P = SA.plot, st = S.st, E = S.level === 'approfondisci' ? envelope() : null, Ls = S.corr === 'border' ? st.Lb : st.Ln;
    var all = Ls.concat(E ? E.lo.concat(E.hi) : []).filter(isFinite), lo = Math.min(-0.3, Math.min.apply(null, all) * 1.1), hi = Math.max(0.3, Math.max.apply(null, all) * 1.1);
    var F = P.frame(nodes.lplot, { W: 520, H: 340, x: [0, RR[RR.length - 1]], y: [+lo.toFixed(2), +hi.toFixed(2)], xlabel: t('distanza r (km)', 'distance r (km)'), ylabel: 'L(r) − r (km)', label: t('Funzione L di Ripley centrata', 'Centred Ripley L function') }), th = F.t, g = F.g;
    if (E) { var d = ''; RR.forEach(function (r, k) { d += (k ? 'L' : 'M') + F.x(r) + ',' + F.y(E.hi[k]); }); for (var k = RR.length - 1; k >= 0; k--) d += 'L' + F.x(RR[k]) + ',' + F.y(E.lo[k]); P.svg('path', { d: d + 'Z', fill: th.c_theory, 'fill-opacity': 0.18 }, g); }
    P.svg('line', { x1: F.x(0), x2: F.x(RR[RR.length - 1]), y1: F.y(0), y2: F.y(0), stroke: th.c_theory, 'stroke-dasharray': '6 4', 'stroke-width': 1.6 }, g);
    P.text(g, F.x(RR[RR.length - 1]) - 4, F.y(0) - 6, t('eventi casuali (CSR): 0', 'random events (CSR): 0'), { 'text-anchor': 'end', fill: th.c_theory, 'font-size': 11 });
    var d2 = ''; Ls.forEach(function (v, k) { if (isFinite(v)) d2 += (d2 ? 'L' : 'M') + F.x(RR[k]) + ',' + F.y(v); }); P.svg('path', { d: d2, fill: 'none', stroke: th.accent, 'stroke-width': 2.8 }, g);
    P.text(g, F.x(0.15), F.y(hi) + 14, Ls[Ls.length - 1] > 0 ? t('sopra 0: più vicini che per caso', 'above 0: closer than chance') : t('sotto 0: più distanziati', 'below 0: more spread out'), { fill: th.ink_3, 'font-size': 11.5 });
  }
  function renderTable() {
    var b = SA.ui.badge, st = S.st, E = envelope(), csr = 0.5 / Math.sqrt(st.n / WIN.A), rows = [];
    rows.push([t('Eventi · area della finestra', 'Events · window area'), '—', st.n + ' · ' + fmt(WIN.A, 1) + ' km²', b('exact')]);
    rows.push([t('Distanza media dal vicino più prossimo', 'Mean nearest-neighbour distance'), fmt(csr * 1000, 0) + ' m (Clark–Evans)', fmt(st.meanNN * 1000, 0) + ' m', b('asym')]);
    if (S.level !== 'esplora') rows.push(['L(1 km) − 1', '0 (CSR)', fmt(st.Lb[9], 3) + ' (border) · ' + fmt(st.Ln[9], 3) + t(' (senza correzione)', ' (no correction)'), b('none')]);
    if (S.level === 'approfondisci') {
      rows.push([t('Test globale del massimo scarto (MAD)', 'Global maximum-deviation test (MAD)'), S.nul === 'csr' ? t('nullo: CSR, n fissato', 'null: CSR, fixed n') : t('nullo: Poisson inomogeneo, intensità vera', 'null: inhomogeneous Poisson, true intensity'), E ? 'T = ' + fmt(st.T, 3) + ' · p = ' + fmt(E.p, 3) + ' (' + S.sims.length + ')' : '—', b('mc')]);
      rows.push([t('Distanza media nel modello nullo', 'Mean distance under the null'), '—', E ? fmt(E.mnn * 1000, 0) + ' m' : '—', b('mc')]);
    }
    nodes.tab.set(rows);
  }
  function interpretation() {
    var E = envelope(), h = '<p><strong>' + t('In parole semplici. ', 'In plain words. ') + '</strong>' + nodes.say.textContent + '</p>';
    if (S.scenario === 'gradiente') h += '<p class="callout warn">' + t('Qui gli eventi sono indipendenti tra loro, ma più frequenti verso il centro del comune. Rispetto a eventi uniformi sembrano aggregati: un gradiente di intensità non prova che gli eventi si attraggano. In Approfondisci prova il nullo «Poisson inomogeneo».', 'Here events are independent but more frequent towards the centre. Compared with uniform events they look clustered: an intensity gradient does not prove that events attract each other. At the Go deeper level try the “inhomogeneous Poisson” null.') + '</p>';
    if (S.level !== 'esplora') h += '<p>' + t('Vicino al confine del comune mancano i vicini che cadrebbero fuori (mare compreso): senza correzione K è sottostimato. La correzione «border» usa solo gli eventi lontani almeno r dal confine.', 'Near the boundary, neighbours that would fall outside (sea included) are missing: without correction K is underestimated. The border correction uses only events at least r from the boundary.') + '</p>';
    if (S.level === 'approfondisci' && E) h += '<p>' + t('Il test globale confronta il massimo scarto |L(r) − r| con quello di ' + S.sims.length + ' configurazioni simulate con lo stesso n nello stesso poligono: p = ' + fmt(E.p, 3) + '. Le bande puntuali non sono un test globale: guardarle a molte distanze moltiplica i confronti.', 'The global test compares the maximum |L(r) − r| with ' + S.sims.length + ' simulated patterns with the same n in the same polygon: p = ' + fmt(E.p, 3) + '. Pointwise bands are not a global test: reading them at many distances multiplies comparisons.') + '</p>';
    nodes.interp.innerHTML = h;
  }
  function applyLevel() {
    nodes.adv.classList.toggle('mo-hidden', S.level !== 'approfondisci'); nodes.comp.classList.toggle('mo-hidden', S.level === 'esplora');
  }
  function refreshStats() { if (S.shown < 3) return; S.st = stats(S.all.slice(0, S.shown)); renderStats(); renderL(); renderTable(); interpretation(); }
  function refresh() { lv.sync(); applyLevel(); drawPoints(); drawKde(); drawSel(); renderStats(); renderL(); renderTable(); interpretation(); }
  function regen(fn) { fn(); S.regenerations++; var lvl = S.level; S = newState(S); S.level = lvl; S.shown = 0; S.paused = false; S.selected = null; if (nodes.pause) nodes.pause.hidden = true; if (sim) { sim.stop(); sim.refresh(); } if (gen) { gen.stop(); gen.refresh(); } refresh(); K.note('processi-puntuali', codeBox); }

  /* ---------- R ---------- */
  function codeR() {
    var ring = WIN.rings[0], signed = 0; for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) signed += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
    var rr = ring.slice(0, ring.length - 1); if (signed < 0) rr = rr.reverse(); // spatstat: contorno esterno in senso antiorario
    var L = K.rHead(28, 'processi puntuali nel comune di Palermo', ['# Finestra: confine del comune di Palermo (semplificato per il disegno), in km.', '# R1: stessa K con correzione border (formula esplicita e spatstat::Kest). Envelope: flusso casuale di R, n fissato.']);
    L.push('library(spatstat)', '', 'wx <- ' + K.rVec(rr.map(function (q) { return q[0] / 1000; }), 10), 'wy <- ' + K.rVec(rr.map(function (q) { return q[1] / 1000; }), 10), 'W <- owin(poly = list(x = wx, y = wy))',
      'area(W)   # browser: ' + WIN.A.toFixed(4) + ' km²', '', '# ' + S.st.n + ' eventi simulati, scenario «' + SCEN[S.scenario].it + '», seed ' + S.seed,
      'x <- ' + K.rVec(S.all.slice(0, S.st.n).map(function (p) { return p[0] / 1000; }), 10), 'y <- ' + K.rVec(S.all.slice(0, S.st.n).map(function (p) { return p[1] / 1000; }), 10), 'X <- ppp(x, y, window = W)', '',
      'r <- seq(0, 2.5, by = 0.1)', 'Kb <- Kest(X, r = r, correction = "border")', 'Lb <- sqrt(Kb$border / pi) - r',
      'Lb_browser <- c(0, ' + S.st.Lb.map(function (v) { return isFinite(v) ? v.toPrecision(10) : 'NA'; }).join(', ') + ')', 'print(round(cbind(r, Lb, Lb_browser), 4))', '',
      '# stessa formula, esplicita: K(r) = |A| sum_{i: b_i >= r} #{j: d_ij <= r} / (n n_r)', 'b <- bdist.points(X); d <- as.matrix(dist(cbind(x, y))); diag(d) <- Inf; n <- npoints(X)',
      'K_man <- sapply(r[-1], function(s) { ok <- b >= s; area(W) * sum(d[ok, ] <= s) / (n * sum(ok)) })', 'stopifnot(max(abs(K_man - Kb$border[-1])) < 1e-8)', '',
      '# envelope e test globale del massimo scarto, condizionati a n = ' + S.st.n, 'set.seed(' + S.simSeed + ')');
    if (S.nul === 'csr') L.push('E <- envelope(X, Lest, nsim = ' + S.nsim + ', correction = "border", simulate = expression(runifpoint(' + S.st.n + ', W)), global = FALSE)');
    else L.push('lam <- function(x, y) exp(-sqrt((x - ' + (WIN.cen[0] / 1000).toFixed(4) + ')^2 + (y - ' + (WIN.cen[1] / 1000).toFixed(4) + ')^2) / 2.5)', 'E <- envelope(X, Lest, nsim = ' + S.nsim + ', correction = "border", simulate = expression(rpoint(' + S.st.n + ', lam, win = W)))');
    L.push('plot(E, . - r ~ r, main = "L(r) - r con envelope")', 'mad.test(X, Lest, nsim = ' + S.nsim + ', correction = "border")   # test globale (sotto CSR)', '');
    return L.join('\n');
  }

  var THEORY = {
    base: function () { return el('div.prose', { html: t(
      '<h3>La domanda</h3><p>Gli eventi (segnalazioni, alberi, negozi…) cadono a caso nel territorio, si raggruppano o si tengono a distanza? Il modello di riferimento è la casualità spaziale completa (CSR): ogni evento cade in un punto qualsiasi della finestra con la stessa probabilità, indipendentemente dagli altri.</p>' +
      '<div class="box def" data-title="Funzione K di Ripley"><p>λK(r) è il numero atteso di altri eventi entro distanza r da un evento tipico. Sotto CSR K(r) = πr², quindi L(r) − r = √(K/π) − r vale 0.</p><div class="eq" data-tex="\\hat K(r) = \\frac{|A|}{n\\,n_r}\\sum_{i:\\,b_i \\ge r}\\#\\{j \\ne i : d_{ij} \\le r\\}"></div></div>' +
      '<p>L − r &gt; 0: eventi più vicini che per caso (aggregazione); &lt; 0: più distanziati (regolarità).</p><div class="callout warn">Intensità e interazione sono cose diverse: più eventi in centro (intensità variabile) producono L &gt; 0 anche se gli eventi non si attraggono.</div>',
      '<h3>The question</h3><p>Do events fall at random, cluster or keep apart? The reference model is complete spatial randomness (CSR).</p>' +
      '<div class="box def" data-title="Ripley’s K"><p>λK(r) is the expected number of other events within r of a typical event. Under CSR K(r) = πr², so L(r) − r = 0.</p><div class="eq" data-tex="\\hat K(r) = \\frac{|A|}{n\\,n_r}\\sum_{i:\\,b_i \\ge r}\\#\\{j \\ne i : d_{ij} \\le r\\}"></div></div>' +
      '<div class="callout warn">Intensity and interaction differ: more events in the centre give L &gt; 0 even without attraction.</div>') }); },
    adv: function () { return el('div.prose', { html: t(
      '<h3>Condizionare a n</h3><p>Le simulazioni usano lo stesso numero di eventi osservato (processo binomiale nella finestra): è il test Monte Carlo condizionato sul totale, diverso da un Poisson omogeneo con N casuale.</p>' +
      '<h3>Bordo e finestra reale</h3><p>La finestra è il confine vero del comune: il mare e i comuni confinanti sono fuori. La correzione «border» (reduced sample) usa solo gli eventi con distanza dal confine b<sub>i</sub> ≥ r. Le simulazioni nello stesso poligono incorporano comunque l’effetto bordo.</p>' +
      '<h3>Envelope e test globale</h3><p>Le bande 2,5–97,5% sono puntuali; il test globale usa T = max<sub>r</sub>|L(r) − r| e p = (1 + #{T* ≥ T})/(S + 1).</p>' +
      '<h3>Nullo inomogeneo</h3><p>Se l’intensità varia, il nullo corretto per l’interazione è un Poisson inomogeneo con la stessa intensità. Qui l’intensità vera è nota perché la simulazione la conosce; con dati reali andrebbe stimata (e la stima rende il test approssimato).</p>',
      '<h3>Conditioning on n</h3><p>Simulations use the observed number of events (binomial process in the window): a Monte Carlo test conditional on the total.</p><h3>Edges and the real window</h3><p>The window is the real municipal boundary. The border correction uses only events with b<sub>i</sub> ≥ r.</p><h3>Envelopes and global test</h3><p>2.5–97.5% bands are pointwise; the global test uses T = max<sub>r</sub>|L(r) − r|.</p><h3>Inhomogeneous null</h3><p>If intensity varies, the right null for interaction is an inhomogeneous Poisson with the same intensity — known here because it is simulated; with real data it must be estimated.</p>') }); }
  };
  function curriculum() {
    K.curriculum('processi-puntuali', {
      obiettivi: ['Riconoscere pattern casuali, aggregati e regolari in una finestra geografica reale', 'Leggere distanze dal vicino più prossimo e la funzione L di Ripley', 'Capire l’effetto bordo e la correzione border', 'Separare intensità variabile e interazione con envelope condizionati a n'],
      valutiamo: [['Eventi', 'punti simulati dentro il confine vero del comune di Palermo'], ['Distanze', 'vicino più prossimo, eventi entro 1 km, Clark–Evans'], ['L(r) − r', 'con e senza correzione di bordo'], ['Test', 'envelope puntuali, test globale MAD, nullo CSR o inomogeneo']],
      tabella: 'Le distanze e L sono calcolate sugli eventi simulati; il valore di riferimento di Clark–Evans ignora il bordo (approssimazione); envelope e p del test globale sono stime Monte Carlo con n fissato.',
      esempio: '<p><strong>Esempio svolto.</strong> 120 eventi aggregati in 9 grappoli: la distanza media dal vicino è molto sotto il valore casuale e L(r) − r esce sopra le bande. Con lo scenario «più eventi verso il centro» L esce sopra le bande di CSR ma resta dentro quelle del Poisson inomogeneo: il segnale era intensità, non interazione.</p>',
      errori: ['Leggere ogni addensamento come interazione tra eventi', 'Ignorare il confine e il mare della finestra', 'Usare le bande puntuali come test globale', 'Dimenticare che gli eventi sono simulati'],
      esercizi: [['Perché si condiziona al numero di eventi n?', 'Per confrontare configurazioni con lo stesso totale: il test riguarda la disposizione, non quanti eventi ci sono.'], ['Perché senza correzione di bordo K è sottostimato?', 'Gli eventi vicini al confine hanno parte del cerchio di raggio r fuori dalla finestra, dove non si osservano eventi.'], ['Che cosa distingue un gradiente di intensità dall’aggregazione?', 'Nel gradiente gli eventi sono indipendenti con densità variabile; nell’aggregazione la presenza di un evento rende più probabili eventi vicini.']],
      riferimenti: ['Ripley B. D. (1977). Modelling spatial patterns. JRSS B 39, 172–212.', 'Diggle P. J. (2013). Statistical Analysis of Spatial and Spatio-Temporal Point Patterns, 3ª ed. CRC.', 'Baddeley A., Rubak E., Turner R. (2015). Spatial Point Patterns: Methodology and Applications with R. CRC.', 'Clark P. J., Evans F. C. (1954). Distance to nearest neighbor as a measure of spatial relationships. Ecology 35, 445–453.']
    }, {
      guida: ['Avvia la generazione: gli eventi compaiono uno alla volta nel confine vero del comune di Palermo. A metà la simulazione si ferma: fai la tua previsione.', 'Tocca un evento: vedi il vicino più prossimo e gli eventi entro 1 km.', 'Cambia scenario e confronta la distanza media con quella attesa per eventi casuali.', 'In Comprendi leggi L(r) − r con e senza correzione di bordo; in Approfondisci simula gli envelope e cambia il modello nullo.'],
      formula: String.raw`L(r)-r=\sqrt{\hat K(r)/\pi}-r`, formulaNote: 'K con correzione border nella finestra del comune; simulazioni con n fissato.'
    }, { blurb: 'Simulated events inside the real boundary of Palermo: random, clustered, regular or inhomogeneous patterns, Ripley’s L with edge correction and conditional envelopes.',
      question: 'Are events distributed at random?', experiment: 'Generate events progressively, inspect distances, compare L with CSR and inhomogeneous envelopes.', limit: 'Events are simulated; an intensity gradient alone does not imply interaction.' },
      ['Recognise random, clustered and regular patterns in a real window', 'Read nearest-neighbour distances and Ripley’s L', 'Understand edge effects and the border correction', 'Separate varying intensity from interaction with envelopes conditional on n']);
    K.challenges('processi-puntuali', [
      { id: 'pp-geo-1', level: 'Comprensione', title: 'Quanto sono vicini?', baseline: true, stage: 0, task: 'Passa dallo scenario aggregato a quello regolare e confronta la distanza media dal vicino più prossimo.',
        question: 'Nel pattern regolare la distanza media dal vicino più prossimo è…', options: ['più grande di quella attesa per eventi casuali.', 'più piccola di quella attesa per eventi casuali.', 'sempre uguale a quella casuale.'], correct: 0,
        explanation: 'Con una distanza minima tra eventi i vicini sono più lontani che sotto CSR.', rule: K.baseRule(function (s, b) { var ok = s.patternKey !== b.patternKey && s.scenario === 'regolare'; return { ready: ok, message: ok ? 'Distanza media: ' + fmt(s.meanNN * 1000, 0) + ' m.' : 'Scegli lo scenario regolare.' }; }) },
      { id: 'pp-geo-2', level: 'Applicazione', title: 'L’effetto del bordo', baseline: true, stage: 1, task: 'Nel livello Comprendi passa da «border» a «nessuna correzione» sullo stesso pattern.',
        question: 'Perché senza correzione L(r) − r scende, soprattutto alle distanze grandi?', options: ['Perché i cerchi attorno agli eventi vicini al confine escono dalla finestra, dove non si contano eventi.', 'Perché gli eventi vengono rigenerati.', 'Perché cambia l’area del comune.'], correct: 0,
        explanation: 'Il bordo nasconde vicini potenziali: la correzione border usa solo eventi lontani almeno r dal confine.', rule: K.baseRule(function (s, b) { var ok = s.corr !== b.corr && s.patternKey === b.patternKey; return { ready: ok, message: ok ? 'Correzione cambiata sullo stesso pattern.' : 'Cambia la correzione senza rigenerare.' }; }) },
      { id: 'pp-geo-3', level: 'Avanzato', title: 'Intensità o interazione?', baseline: true, stage: 2, task: 'Nello scenario «più eventi verso il centro» simula almeno 99 configurazioni con il nullo Poisson inomogeneo.',
        question: 'Se L esce dalle bande di CSR ma non da quelle del Poisson inomogeneo, che cosa concludi?', options: ['Che l’addensamento è spiegato dall’intensità variabile: non c’è evidenza di interazione tra eventi.', 'Che gli eventi si attraggono.', 'Che il test è sbagliato.'], correct: 0,
        explanation: 'Il nullo inomogeneo incorpora l’intensità: resta solo la domanda sull’interazione.', rule: function (s) { var ok = s.scenario === 'gradiente' && s.nul === 'inhom' && (s.nSim || 0) >= 99; return { ready: ok, message: ok ? 'p globale = ' + fmt(s.p, 3) + '.' : 'Simulazioni sotto nullo inomogeneo: ' + (s.nul === 'inhom' ? s.nSim || 0 : 0) + ' di 99.' }; } }
    ], [
      ['How close are they?', 'In the regular pattern the mean nearest-neighbour distance is…', ['larger than expected for random events.', 'smaller than expected for random events.', 'always equal to the random one.'], 'With a minimum distance neighbours are farther than under CSR.'],
      ['The edge effect', 'Why does L(r) − r drop without correction, especially at large distances?', ['Circles around events near the boundary extend outside the window, where no events are counted.', 'Events are regenerated.', 'The area changes.'], 'The border hides potential neighbours.'],
      ['Intensity or interaction?', 'If L leaves the CSR bands but not the inhomogeneous Poisson bands, what do you conclude?', ['The concentration is explained by varying intensity: no evidence of interaction.', 'Events attract each other.', 'The test is wrong.'], 'The inhomogeneous null includes intensity: only interaction is left.']
    ], ['Switch from the clustered to the regular scenario and compare the mean nearest-neighbour distance.', 'At the Understand level switch from “border” to “no correction” on the same pattern.', 'In the “more events towards the centre” scenario simulate at least 99 patterns under the inhomogeneous Poisson null.']);
  }

  var gen, sim, simT = null, dock = null;
  SA.registerLab('processi-puntuali', {
    mount: function (page, info) {
      K = SA.geoKit; el = SA.ui.el; D = K.ds(); setupWindow(); curriculum(); S = newState(S);
      var openT = function (l) { SA.ui.openDrawer(t('Processi puntuali in una finestra reale', 'Point processes in a real window'), THEORY, l); };
      K.header(page, info, t('Gli eventi si distribuiscono a caso? Eventi simulati dentro il confine vero del comune di Palermo: distanze, funzione L, bordo e intensità.', 'Are events distributed at random? Simulated events inside the real boundary of Palermo: distances, the L function, edges and intensity.'), openT);
      var s1 = SA.ui.step('1', t('Domanda', 'Question'));
      s1.body.append(el('p.question', t('Gli eventi cadono a caso, si raggruppano o si tengono a distanza?', 'Do events fall at random, cluster or keep apart?')),
        K.predict('p28', t('Guardando la prima metà degli eventi, la distanza media dal vicino più prossimo sarà…', 'From the first half of events, the mean nearest-neighbour distance will be…'), [['meno', t('minore che per eventi casuali', 'smaller than for random events')], ['uguale', t('circa uguale', 'about the same')], ['piu', t('maggiore', 'larger')]], 'meno',
          t('Nello scenario iniziale (aggregato) è minore. Completa la generazione e verifica nella scheda a destra.', 'In the initial (clustered) scenario it is smaller. Finish the generation and check the card on the right.')));
      var s2 = SA.ui.step('2', t('Esperimento', 'Experiment'), t('Azione sulla mappa', 'Act on the map'));
      lv = K.levels(function () { return S.level; }, function (v) { S.level = v; refresh(); K.note('processi-puntuali', codeBox); }, { esplora: ['Eventi uno alla volta e distanze dal vicino.', 'Events one at a time and neighbour distances.'], comprendi: ['Densità, funzione L e correzione di bordo.', 'Density, L function and edge correction.'], approfondisci: ['Envelope condizionati a n, test globale, nullo inomogeneo.', 'Envelopes conditional on n, global test, inhomogeneous null.'] });
      var mapBox = el('div.mo-map');
      gen = SA.ui.runner({ count: function () { return [S.shown,S.all.length,'eventi']; }, coop: true, step: revealStep, render: function () { drawPoints(); if (S.kde && S.shown % 10 === 0) drawKde(); }, done: function () { return S.shown >= S.all.length; }, progress: function () { return S.shown / S.all.length; }, reset: function () { S.shown = 0; S.paused = false; S.selected = null; if (nodes.pause) nodes.pause.hidden = true; } });
      sim = SA.ui.runner({ count: function () { return [S.sims.length,S.nsim,'simulazioni']; }, coop: true, step: simStep, render: function (full) { if (!simT) simT = SA.anim.throttle(function () { renderL(); renderTable(); renderStats(); interpretation(); }, 160); if (full || S.sims.length >= S.nsim) simT(true); else simT(); }, done: function () { return S.sims.length >= S.nsim; }, progress: function () { return S.sims.length / S.nsim; }, reset: function () { resetSims(S); } });
      nodes.big = el('div.mo-big'); nodes.say = el('p.mo-say'); nodes.counter = el('p.muted', { 'aria-live': 'polite', style: 'margin:6px 0 0' });
      nodes.pause = el('div.mo-pause', { hidden: true, role: 'status' });
      var statCard = K.card(t('Distanze', 'Distances'), nodes.big, nodes.say, nodes.pause);
      var genCard = el('div.mo-card.controls', el('h3', t('Genera gli eventi', 'Generate events')),
        K.select(t('Scenario simulato', 'Simulated scenario'), Object.keys(SCEN).map(function (k) { return [k, t(SCEN[k].it, SCEN[k].en)]; }), S.scenario, function (v) { regen(function () { S.scenario = v; }); }),
        SA.ui.slider(t('Numero di eventi n', 'Number of events n'), { min: 40, max: 250, step: 10, value: S.n, format: String, onchange: function (v) { regen(function () { S.n = v; }); } }), nodes.counter);
      gen.controls(t('Un evento', 'One event')).forEach(function (n) { genCard.appendChild(n); });
      genCard.appendChild(el('label.field', el('span', 'Seed'), el('input', { type: 'number', value: S.seed, min: 1, onchange: function () { var v = Math.max(1, Math.floor(+this.value || 1)); regen(function () { S.seed = v; }); } })));
      nodes.unit = el('div'); var unitCard = el('div.mo-card.mo-unit', nodes.unit);
      nodes.comp = el('div.mo-card.controls', el('h3', t('Densità e bordo', 'Density and edges')),
        el('label.field', { style: 'flex-direction:row;display:flex;gap:8px;align-items:center' }, el('input', { type: 'checkbox', checked: S.kde, onchange: function () { S.kde = this.checked; drawKde(); K.note('processi-puntuali', codeBox); } }), el('span', t('Mostra la densità stimata (KDE)', 'Show estimated density (KDE)'))),
        SA.ui.slider(t('Ampiezza di banda h (km)', 'Bandwidth h (km)'), { min: 0.2, max: 2, step: 0.1, value: S.h, format: function (v) { return fmt(v, 1); }, onchange: function (v) { S.h = v; drawKde(); } }),
        K.select(t('Correzione di bordo per L', 'Edge correction for L'), [['border', t('border (reduced sample)', 'border (reduced sample)')], ['none', t('nessuna correzione', 'no correction')]], S.corr, function (v) { S.corr = v; renderL(); renderTable(); K.note('processi-puntuali', codeBox); }));
      nodes.adv = el('div.mo-card.controls', el('h3', t('Envelope e test globale', 'Envelopes and global test')),
        K.select(t('Modello nullo (n fissato)', 'Null model (fixed n)'), [['csr', t('CSR: eventi uniformi', 'CSR: uniform events')], ['inhom', t('Poisson inomogeneo con l’intensità vera', 'inhomogeneous Poisson with the true intensity')]], S.nul, function (v) { S.nul = v; resetSims(S); sim.stop(); sim.refresh(); renderL(); renderTable(); interpretation(); K.note('processi-puntuali', codeBox); }),
        K.select(t('Simulazioni', 'Simulations'), [[39, '39'], [99, '99'], [199, '199']], S.nsim, function (v) { S.nsim = +v; resetSims(S); sim.stop(); sim.refresh(); renderL(); renderTable(); }));
      sim.speed = 55;
      sim.controls(t('Una simulazione', 'One simulation')).forEach(function (n) { nodes.adv.appendChild(n); });
      s2.body.append(lv.node, el('div.mo-stage.geo-lab', mapBox, el('div.mo-side', statCard, genCard, unitCard, nodes.comp, nodes.adv)));
      var s3 = SA.ui.step('3', t('Osserva e confronta', 'Observe and compare'));
      nodes.lplot = el('div');
      s3.body.append(el('div.fig', el('div.fig-title', el('h3', t('Funzione L di Ripley (centrata)', 'Ripley’s L function (centred)'))), nodes.lplot));
      var s4 = SA.ui.step('4', t('Teoria e simulazione a confronto', 'Theory and simulation'));
      nodes.tab = K.table([t('Quantità', 'Quantity'), t('Teoria', 'Theory'), t('Dati / simulazione', 'Data / simulation'), t('Natura', 'Status')]); s4.body.appendChild(nodes.tab.node);
      var s5 = SA.ui.step('5', t('Interpretazione', 'Interpretation')); nodes.interp = el('div.prose');
      s5.body.append(nodes.interp, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), t(' Condizionamento a n, bordo, envelope, nullo inomogeneo', ' Conditioning on n, edges, envelopes, inhomogeneous null'))));
      var s6 = SA.ui.step('6', t('Riproduci in R', 'Reproduce in R'));
      codeBox = SA.ui.codeBlock(codeR, 'statatlas_lab28_punti_palermo.R');
      s6.body.append(el('p.prose', t('Lo script costruisce la finestra dal confine del comune, ricalcola K con correzione border (stessi numeri) e gli envelope con spatstat.', 'The script builds the window from the municipal boundary, recomputes K with the border correction (same numbers) and the envelopes with spatstat.')), codeBox);
      page.append(s1, s2, s3, s4, s5, s6);
      var ctx = D.contiguity.queen[WIN.index].concat([WIN.index]);
      map = SA.geoMap.create(mapBox, D, { provenance: t('Confine reale ISTAT 2026 del comune di Palermo · eventi simulati', 'Real ISTAT 2026 boundary of Palermo · simulated events'), focus: [WIN.index], selectable: false, inset: false,
        label: t('Eventi simulati nel comune di Palermo', 'Simulated events in Palermo'), labels: [{ index: WIN.index, text: 'Palermo' }],
        onPoint: function (x, y) { var best = null, bd = 500; for (var i = 0; i < S.shown; i++) { var d = Math.hypot(S.all[i][0] - x, S.all[i][1] - y); if (d < bd) { bd = d; best = i; } } S.selected = best; drawPoints(); drawSel(); K.note('processi-puntuali', codeBox); } });
      map.setActive(function (i) { return ctx.indexOf(i) >= 0; });
      map.setFills(function (i) { return i === WIN.index ? 'var(--card)' : null; });
      var tg = K.transportButtons(gen), ts = K.transportButtons(sim), adv = function () { return S.level === 'approfondisci'; }, nadv = function () { return S.level !== 'approfondisci'; };
      K.collapsible(page.querySelector('.mo-side'), [0, 1, 2]);
      dock = K.mobileDock(page, page.querySelector('.mo-stage'), [
        { node: tg.play, primary: true, when: nadv }, { node: tg.step, label: t('Un evento', 'One event'), when: nadv }, { node: tg.finish, label: t('Completa', 'Finish'), when: nadv }, { node: tg.reset, label: t('Ricomincia', 'Restart'), when: nadv },
        { node: ts.play, primary: true, label: function (raw) { return t('Simula: ', 'Simulate: ') + raw; }, when: adv }, { node: ts.finish, label: t('Completa', 'Finish'), when: adv }, { node: tg.play, label: function (raw) { return t('Eventi: ', 'Events: ') + raw; }, when: adv }, { node: ts.reset, label: t('Ricomincia', 'Restart'), when: adv }]);
      overlaySetup(); refresh(); gen.refresh(); sim.refresh(); SA.math && SA.math.typeset(page);
    },
    unmount: function () { if (gen) gen.stop(); if (sim) sim.stop(); if (dock) dock.destroy(); dock = null; map = null; },
    redraw: function () { if (map) refresh(); },
    challengeEvidence: function () { return S ? { label: t('distanza media dal vicino (m)', 'mean neighbour distance (m)'), value: S.st.meanNN * 1000 } : null; },
    challengeState: function () { if (!S) return {}; var E = envelope(); return { scenario: S.scenario, patternKey: S.patternKey, meanNN: S.st.meanNN, corr: S.corr, nul: S.nul, nSim: S.sims.length, p: E ? E.p : NaN, level: S.level, kde: S.kde, shown: S.shown }; },
    exportExperimentState: function () { if (!S) return null; return { kind: 'geo-points-v1', dataset: K.DS, window: '082053', geometryVersion: 'ISTAT-2026-01-01-g', indicatorProvenance: 'simulated', scenario: S.scenario, n: S.n, seed: S.seed, nsim: S.nsim, nul: S.nul, corr: S.corr, kde: S.kde, h: S.h, level: S.level }; },
    importExperimentState: function (s) {
      if (!s || s.kind !== 'geo-points-v1' || s.dataset !== K.DS || !SCEN[s.scenario] || !Number.isInteger(s.seed) || s.seed < 1 || !(s.n >= 40 && s.n <= 250)) throw Error('Invalid spatial state');
      S = newState({ scenario: s.scenario, n: Math.round(s.n), seed: s.seed, nsim: [39, 99, 199].indexOf(s.nsim) >= 0 ? s.nsim : 99, nul: s.nul === 'inhom' ? 'inhom' : 'csr', corr: s.corr === 'none' ? 'none' : 'border', kde: !!s.kde, h: Math.max(0.2, Math.min(2, +s.h || 0.6)), level: K.validLevel(s.level) });
      if (gen) { gen.stop(); gen.refresh(); } if (sim) { sim.stop(); sim.refresh(); } refresh(); if (codeBox) codeBox.refresh();
    }
  });
})();
