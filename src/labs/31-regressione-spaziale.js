/* StatAtlas · Lab 31 — Regressione spaziale: «Perché due case simili costano diversamente?» (riprogettazione 2.2, audit §5 LAB 31)
 * Comuni veri (Palermo e i comuni confinanti, ISTAT 2026), immobili e prezzi SIMULATI. Processo generatore:
 * prezzo = 30 + 1,6·superficie + 140·exp(−d/5 km) + u, u = (I − λW)⁻¹ε (errore SEM su W kNN-6), e superficie
 * crescente con la distanza d dal centro di riferimento → omettere la posizione distorce la pendenza (modello A).
 * Modello B = OLS con coordinate (NON è SAR/SEM). SAR e SEM solo in Approfondisci (SA.spatialRegression, ML profilata
 * su griglia). Validazione: CV casuale contro CV a blocchi geografici, stesso campione. */
(function () {
  'use strict';
  var K, el, S, D, map, codeBox, nodes = {}, lv, CTX = null, dock = null;
  function t(it, en) { return K.t(it, en); }
  function fmt(v, d) { return K.fmt(v, d); }
  var TRUE = { b0: 30, bs: 1.6, amp: 140, scale: 5, lambda: 0.6, sigma: 22 };
  function context() {
    if (CTX) return CTX;
    var p = D.byId['082053'], ids = [p].concat(D.contiguity.queen[p]).filter(function (i) { return D.units[i].main; });
    CTX = { ids: ids, centre: [D.units[p].cx, D.units[p].cy], palermo: p }; return CTX;
  }
  function knnW(P, k) { var n = P.length, nb = []; for (var i = 0; i < n; i++) { var c = []; for (var j = 0; j < n; j++) if (j !== i) c.push([Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]), j]); c.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); nb.push(c.slice(0, k).map(function (q) { return q[1]; }).sort(function (a, b) { return a - b; })); }
    return { nb: nb, W: nb.map(function (r) { return r.map(function (j) { return { j: j, w: 1 / r.length }; }); }) }; }
  function generate(n, seed) {
    var g = new SA.RRNG(seed), C = context(), houses = [];
    var share = C.ids.map(function (i) { return i === C.palermo ? 0.5 : 0.5 / (C.ids.length - 1); });
    C.ids.forEach(function (i, q) { var m = Math.round(n * share[q]); for (var k = 0; k < m; k++) houses.push({ unit: i, p: K.sampleIn(D.units[i].rings, g) }); });
    houses = houses.slice(0, n); while (houses.length < n) houses.push({ unit: C.palermo, p: K.sampleIn(D.units[C.palermo].rings, g) });
    var P = houses.map(function (h) { return [h.p[0] / 1000, h.p[1] / 1000]; }), d = houses.map(function (h) { return Math.hypot(h.p[0] - C.centre[0], h.p[1] - C.centre[1]) / 1000; });
    var s = d.map(function (di) { return Math.max(35, Math.min(220, 60 + 5 * di + 18 * g.norm())); });
    var Wk = knnW(P, 6), eps = houses.map(function () { return TRUE.sigma * g.norm(); }), u = SA.spatialRegression.inverseSpatial(Wk.W, eps, TRUE.lambda);
    var y = s.map(function (si, i) { return TRUE.b0 + TRUE.bs * si + TRUE.amp * Math.exp(-d[i] / TRUE.scale) + u[i]; });
    var mx = K.mean(P.map(function (q) { return q[0]; })), my = K.mean(P.map(function (q) { return q[1]; }));
    return { houses: houses, P: P, d: d, s: s, y: y, Wk: Wk, cx: mx, cy: my };
  }
  function design(model, H, idx) { return idx.map(function (i) { var r = [1, H.s[i]]; if (model === 'B') r.push(H.P[i][0] - H.cx, H.P[i][1] - H.cy); if (model === 'Bd') r.push(H.d[i]); return r; }); }
  function fit(model, H, idx) { var X = design(model, H, idx), y = idx.map(function (i) { return H.y[i]; }), f = SA.spatialRegression.ols(X, y); var my = K.mean(y), tss = y.reduce(function (a, v) { return a + (v - my) * (v - my); }, 0); f.r2 = 1 - f.rss / tss; return f; }
  function predict(f, model, H, idx) { return design(model, H, idx).map(function (r) { return r.reduce(function (a, v, j) { return a + v * f.beta[j]; }, 0); }); }
  function newState(prev) {
    var s = { n: 120, seed: 2026, level: 'esplora', modelB: 'B', color: 'prezzo', excluded: [], selected: null, showWhere: false, cv: null, sp: null, fitsB: 0, whereCount: 0 };
    if (prev) for (var key in s) if (prev[key] !== undefined) s[key] = prev[key];
    s.H = generate(s.n, s.seed); return recompute(s);
  }
  function recompute(s) {
    var H = s.H, all = H.y.map(function (_, i) { return i; }), inc = all.filter(function (i) { return s.excluded.indexOf(i) < 0; });
    s.inc = inc; s.A = fit('A', H, inc); s.B = fit(s.modelB, H, inc);
    s.resA = H.y.map(function (v, i) { return v - predict(s.A, 'A', H, [i])[0]; }); s.resB = H.y.map(function (v, i) { return v - predict(s.B, s.modelB, H, [i])[0]; });
    var Wf = H.Wk.W; s.moranA = SA.spatialAreal.moran(s.resA, Wf).I; s.moranB = SA.spatialAreal.moran(s.resB, Wf).I;
    s.cv = null; s.sp = null; if (s.color === 'resSEM') s.color = 'resA'; s.dataKey = s.n + '|' + s.seed + '|' + s.excluded.join(','); return s;
  }
  /* validazione incrociata a 5 gruppi: casuale contro blocchi geografici (5 fasce est–ovest con lo stesso numero di case) */
  function crossVal() {
    var H = S.H, n = H.y.length, g = new SA.RRNG(S.seed + 5), ids = H.y.map(function (_, i) { return i; });
    for (var i = n - 1; i > 0; i--) { var j = Math.floor(g.unif() * (i + 1)), tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp; }
    var rnd = new Array(n); ids.forEach(function (id, k) { rnd[id] = k % 5; });
    var byX = H.y.map(function (_, i) { return i; }).sort(function (a, b) { return H.P[a][0] - H.P[b][0] || a - b; }), blk = new Array(n); byX.forEach(function (id, k) { blk[id] = Math.min(4, Math.floor(5 * k / n)); });
    function score(folds, model) { var se = 0; for (var f = 0; f < 5; f++) { var tr = [], te = []; for (var q = 0; q < n; q++) (folds[q] === f ? te : tr).push(q); var m = fit(model, H, tr), p = predict(m, model, H, te); te.forEach(function (q, k) { se += Math.pow(H.y[q] - p[k], 2); }); } return Math.sqrt(se / n); }
    S.cv = { rndA: score(rnd, 'A'), blkA: score(blk, 'A'), rndB: score(rnd, S.modelB), blkB: score(blk, S.modelB), blocks: blk };
  }
  function spatialModels() {
    var H = S.H, X = H.y.map(function (_, i) { return [1, H.s[i]]; }), grid = []; for (var r = -0.85; r <= 0.851; r += 0.025) grid.push(+r.toFixed(3));
    var pr = SA.spatialRegression.profiles(H.Wk.W, X, H.y, grid), n = H.y.length;
    var aic = function (ll, k) { return -2 * ll + 2 * k; };
    S.sp = { ols: pr.ols, sar: pr.sar, sem: pr.sem, aic: { ols: aic(pr.ols.logLik, 3), sar: aic(pr.sar.logLik, 4), sem: aic(pr.sem.logLik, 4) }, n: n };
    S.sp.imp = SA.spatialRegression.impacts(H.Wk.W, pr.sar.rho, pr.sar.beta[1]); // SAR: effetto diretto, di ricaduta e totale della superficie
    var W = H.Wk.W, mor = function (v) { return SA.spatialAreal.moran(v, W).I; };
    S.sp.moran = { ols: mor(pr.ols.residual), sar: mor(pr.sar.residual), sem: mor(pr.sem.innovation) };
    var best = ['ols', 'sar', 'sem'].reduce(function (a, k) { return S.sp.aic[k] < S.sp.aic[a] ? k : a; }, 'ols'); S.sp.best = best;
  }

  /* ---------- disegno ---------- */
  var gH;
  function drawMap() {
    var P = SA.plot, H = S.H; while (gH.firstChild) gH.removeChild(gH.firstChild);
    var vals, col, title;
    if (S.color === 'prezzo') { var lo = K.quantile(H.y, 0.05), hi = K.quantile(H.y, 0.95); col = function (i) { return K.seqColor(H.y[i], lo, hi); }; title = t('Prezzo simulato (migliaia di €)', 'Simulated price (thousand €)'); vals = [0, 1, 2, 3, 4].map(function (k) { return ['var(--geo-q' + k + ')', fmt(lo + (hi - lo) * k / 5, 0) + '–' + fmt(lo + (hi - lo) * (k + 1) / 5, 0)]; }); }
    else if (S.color === 'resSEM' && S.sp) { var Rs = S.sp.sem.innovation, ms = 2 * K.sd(S.resA); col = function (i) { return K.divColor(Rs[i], ms); }; title = t('Innovazioni del SEM: ciò che resta dopo aver tolto la dipendenza tra vicini', 'SEM innovations: what is left after removing dependence between neighbours'); vals = [0, 1, 2, 3, 4].map(function (k) { return ['var(--geo-d' + k + ')', fmt(-ms + 2 * ms * k / 5, 0) + '…' + fmt(-ms + 2 * ms * (k + 1) / 5, 0)]; }); }
    else { var R = S.color === 'resA' ? S.resA : S.resB, m = 2 * K.sd(S.resA); col = function (i) { return K.divColor(R[i], m); }; title = (S.color === 'resA' ? t('Residui del modello A (solo superficie)', 'Residuals of model A (floor area only)') : t('Residui del modello B', 'Residuals of model B')) + t(': rosso = costa più del previsto', ': red = costs more than predicted'); vals = [0, 1, 2, 3, 4].map(function (k) { return ['var(--geo-d' + k + ')', fmt(-m + 2 * m * k / 5, 0) + '…' + fmt(-m + 2 * m * (k + 1) / 5, 0)]; }); }
    H.houses.forEach(function (h, i) { var sel = i === S.selected, ex = S.excluded.indexOf(i) >= 0; P.svg('circle', { cx: map.tx(h.p[0]), cy: map.ty(h.p[1]), r: sel ? 9 : S.showWhere ? 6.5 : 5, class: 'gpt' + (sel ? ' sel' : ''), style: sel ? null : 'fill:' + col(i) + ';stroke:var(--ink-2)', 'fill-opacity': ex ? 0.25 : 1 }, gH); });
    if (S.selected != null && S.level !== 'esplora') H.Wk.nb[S.selected].forEach(function (j) { var a = H.houses[S.selected].p, b = H.houses[j].p; P.svg('line', { x1: map.tx(a[0]), y1: map.ty(a[1]), x2: map.tx(b[0]), y2: map.ty(b[1]), class: 'gpair faint' }, gH); });
    map.setLegend(el('div', el('div.geo-legend-title', title), K.legendRow(vals)));
  }
  function renderScatter() {
    var P = SA.plot, H = S.H, x0 = 30, x1 = 230, ys = H.y, lo = Math.floor(Math.min.apply(null, ys) / 50) * 50, hi = Math.ceil(Math.max.apply(null, ys) / 50) * 50;
    var F = P.frame(nodes.scatter, { W: 560, H: 400, x: [x0, x1], y: [lo, hi], xlabel: t('superficie (m²)', 'floor area (m²)'), ylabel: t('prezzo (migliaia di €)', 'price (thousand €)'), label: t('Superficie e prezzo con retta OLS', 'Floor area and price with OLS line') }), th = F.t, g = F.g;
    var bA = S.A.beta, gp = P.svg('g', { class: 'mo-scatter' }, g);
    if (S.level !== 'esplora' || S.showGaps) H.y.forEach(function (v, i) { var f = bA[0] + bA[1] * H.s[i]; P.svg('line', { x1: F.x(H.s[i]), x2: F.x(H.s[i]), y1: F.y(v), y2: F.y(f), stroke: th.rule_2, 'stroke-width': 1 }, g); });
    H.y.forEach(function (v, i) { var sel = i === S.selected, ex = S.excluded.indexOf(i) >= 0; var c = P.svg('circle', { cx: F.x(H.s[i]), cy: F.y(v), r: sel ? 7 : 4, class: 'pt' + (sel ? ' sel' : ''), fill: ex ? 'none' : sel ? th.accent : th.c1, stroke: ex ? th.ink_3 : 'none', 'fill-opacity': 0.7, 'data-i': i }, gp);
      var tt = document.createElementNS('http://www.w3.org/2000/svg', 'title'); tt.textContent = D.units[H.houses[i].unit].name + ' · ' + fmt(H.s[i], 0) + ' m² · ' + fmt(v, 0) + ' k€'; c.appendChild(tt); });
    P.svg('line', { x1: F.x(x0), y1: F.y(bA[0] + bA[1] * x0), x2: F.x(x1), y2: F.y(bA[0] + bA[1] * x1), stroke: th.accent, 'stroke-width': 2.6 }, g);
    P.text(g, F.x(x0) + 8, F.m.t + 14, t('modello A: pendenza ', 'model A: slope ') + fmt(bA[1], 2) + ' k€/m² · R² = ' + fmt(S.A.r2, 2) + t(' · vera: ', ' · true: ') + TRUE.bs, { fill: th.accent, 'font-size': 12, 'font-weight': 700 });
    gp.addEventListener('click', function (ev) { var c = ev.target.closest && ev.target.closest('circle.pt'); if (!c) return; select(+c.getAttribute('data-i')); });
  }
  function select(i) { S.selected = i; drawMap(); renderScatter(); renderUnit(); K.note('regressione-spaziale', codeBox); }
  function renderUnit() {
    var box = nodes.unit; box.innerHTML = ''; var i = S.selected, H = S.H;
    if (i == null) { box.appendChild(el('p.muted', t('Clicca un immobile nel grafico o sulla mappa.', 'Click a property in the plot or on the map.'))); nodes.exBtn.disabled = true; return; }
    nodes.exBtn.disabled = false; nodes.exBtn.textContent = S.excluded.indexOf(i) >= 0 ? t('Reincludi nell’adattamento', 'Include in the fit again') : t('Escludi dall’adattamento', 'Exclude from the fit');
    box.append(el('h4', t('Immobile ', 'Property ') + (i + 1) + ' · ' + D.units[H.houses[i].unit].name), el('dl', [[t('Superficie', 'Floor area'), fmt(H.s[i], 0) + ' m²'], [t('Prezzo (simulato)', 'Price (simulated)'), fmt(H.y[i], 0) + ' k€'], [t('Distanza dal centro', 'Distance to centre'), fmt(H.d[i], 1) + ' km'],
      [t('Residuo A · B', 'Residual A · B'), fmt(S.resA[i], 0) + ' · ' + fmt(S.resB[i], 0) + ' k€']].reduce(function (a, r) { a.push(el('dt', r[0]), el('dd', r[1])); return a; }, [])));
  }
  function renderSummary() {
    nodes.big.innerHTML = ''; nodes.big.append(document.createTextNode('R² ' + fmt(S.A.r2, 2) + ' → ' + fmt(S.B.r2, 2)), el('small', t('modello A → modello B', 'model A → model B')));
    nodes.say.textContent = t('Moran I dei residui: A ' + fmt(S.moranA, 2) + ' → B ' + fmt(S.moranB, 2) + '. ', 'Moran’s I of residuals: A ' + fmt(S.moranA, 2) + ' → B ' + fmt(S.moranB, 2) + '. ') + (S.moranA > 0.2 ? t('Con la sola superficie i residui si raggruppano sulla mappa: manca qualcosa che dipende dalla posizione.', 'With floor area only, residuals cluster on the map: something location-related is missing.') : '');
  }
  function renderTable() {
    var b = SA.ui.badge, rows = [], bB = S.B.beta;
    rows.push([t('Pendenza della superficie (k€/m²)', 'Floor-area slope (k€/m²)'), fmt(TRUE.bs, 1) + t(' (vera)', ' (true)'), 'A: ' + fmt(S.A.beta[1], 3) + ' · B: ' + fmt(bB[1], 3), b('none')]);
    rows.push(['R² · ' + t('Moran dei residui (kNN 6)', 'residual Moran (kNN 6)'), '—', 'A: ' + fmt(S.A.r2, 3) + ' · ' + fmt(S.moranA, 3) + ' | B: ' + fmt(S.B.r2, 3) + ' · ' + fmt(S.moranB, 3), b('none')]);
    if (S.level !== 'esplora') rows.push([t('Errore di previsione (CV, RMSE k€) casuale · a blocchi', 'Prediction error (CV, RMSE k€) random · blocks'), '—', S.cv ? 'A: ' + fmt(S.cv.rndA, 1) + ' · ' + fmt(S.cv.blkA, 1) + ' | B: ' + fmt(S.cv.rndB, 1) + ' · ' + fmt(S.cv.blkB, 1) : t('premi «Valida»', 'press “Validate”'), b('mc')]);
    if (S.level === 'approfondisci') {
      var sp = S.sp;
      rows.push([t('SEM: λ (errore spaziale) · pendenza', 'SEM: λ (spatial error) · slope'), 'λ = ' + fmt(TRUE.lambda, 1) + t(' (+ effetto della posizione omesso)', ' (+ omitted location effect)'), sp ? fmt(sp.sem.rho, 3) + ' · ' + fmt(sp.sem.beta[1], 3) : '—', b('asym')]);
      rows.push([t('SAR: ρ (ritardo della risposta) · pendenza', 'SAR: ρ (lagged response) · slope'), t('non è il modello generatore', 'not the generating model'), sp ? fmt(sp.sar.rho, 3) + ' · ' + fmt(sp.sar.beta[1], 3) : '—', b('asym')]);
      rows.push(['AIC: OLS · SAR · SEM', '—', sp ? fmt(sp.aic.ols, 1) + ' · ' + fmt(sp.aic.sar, 1) + ' · ' + fmt(sp.aic.sem, 1) : '—', b('asym')]);
    }
    nodes.tab.set(rows);
  }
  function renderCv() {
    var P = SA.plot, box = nodes.cvplot;
    if (!S.cv) { box.innerHTML = ''; box.appendChild(el('p.muted', t('Nel livello Comprendi premi «Valida»: confronti l’errore di previsione con gruppi casuali e con blocchi geografici.', 'At the Understand level press “Validate”: compare prediction error with random folds and geographic blocks.'))); return; }
    var v = [['A', t('casuale', 'random'), S.cv.rndA], ['A', t('blocchi', 'blocks'), S.cv.blkA], ['B', t('casuale', 'random'), S.cv.rndB], ['B', t('blocchi', 'blocks'), S.cv.blkB]], mx = Math.max.apply(null, v.map(function (q) { return q[2]; })) * 1.2;
    var F = P.frame(box, { W: 520, H: 300, x: [0, 4], y: [0, Math.ceil(mx / 10) * 10], xlabel: t('modello · tipo di validazione', 'model · validation type'), ylabel: 'RMSE (k€)', label: t('Errore di validazione incrociata', 'Cross-validation error') }), th = F.t, g = F.g;
    v.forEach(function (q, k) { P.svg('rect', { x: F.x(k + 0.15), width: F.x(0.7) - F.x(0), y: F.y(q[2]), height: F.y(0) - F.y(q[2]), fill: k % 2 ? th.accent : th.c1, 'fill-opacity': 0.75 }, g); P.text(g, F.x(k + 0.5), F.y(q[2]) - 6, fmt(q[2], 1), { 'text-anchor': 'middle', fill: th.ink, 'font-size': 12, 'font-weight': 700 }); P.text(g, F.x(k + 0.5), F.y(0) + 30, q[0] + ' · ' + q[1], { 'text-anchor': 'middle', fill: th.ink_2, 'font-size': 11 }); });
  }
  function interpretation() {
    var h = '<p><strong>' + t('In parole semplici. ', 'In plain words. ') + '</strong>' + t('Due case con la stessa superficie costano diversamente soprattutto per dove si trovano. Con la sola superficie (A) la pendenza è distorta (' + fmt(S.A.beta[1], 2) + ' invece di ' + TRUE.bs + '), perché le case grandi stanno più lontano dal centro, e i residui si raggruppano sulla mappa.', 'Two houses with the same floor area cost differently mainly because of where they are. With floor area only (A) the slope is biased (' + fmt(S.A.beta[1], 2) + ' instead of ' + TRUE.bs + '), because large houses lie farther from the centre, and residuals cluster on the map.') + '</p>';
    if (S.level !== 'esplora') h += '<p>' + t('Il modello B aggiunge la posizione come covariata: il guadagno di adattamento viene da lì, non da una «dipendenza spaziale» nel senso di SAR/SEM. Per valutare la previsione in zone nuove servono blocchi geografici: con gruppi casuali le case di prova hanno vicine nel training con errori simili e l’errore sembra più piccolo.', 'Model B adds location as a covariate: the gain comes from there, not from “spatial dependence” in the SAR/SEM sense. To assess prediction in new areas use geographic blocks: with random folds test houses have training neighbours with similar errors and error looks smaller.') + '</p>';
    if (S.level === 'approfondisci') h += '<p>' + t('SAR (ritardo spaziale della risposta, (I − ρW)y = Xβ + ε) e SEM (errore spaziale, y = Xβ + (I − λW)⁻¹ε) sono modelli diversi con ipotesi diverse; qui i dati vengono da un SEM più un effetto della posizione omesso, che un W di 6 vicini assorbe solo in parte. Nel SAR β non è un effetto marginale: gli impatti passano per (I − ρW)⁻¹.', 'SAR ((I − ρW)y = Xβ + ε) and SEM (y = Xβ + (I − λW)⁻¹ε) are different models with different assumptions; here data come from a SEM plus an omitted location effect, which a 6-neighbour W absorbs only partly. In SAR β is not a marginal effect: impacts go through (I − ρW)⁻¹.') + '</p>';
    nodes.interp.innerHTML = h;
  }
  function renderSp() {
    var box = nodes.spOut; box.innerHTML = ''; var sp = S.sp;
    nodes.llfig.classList.toggle('mo-hidden', S.level !== 'approfondisci');
    if (!sp) { box.appendChild(el('p.muted', { style: 'margin:6px 0 0' }, t('Nessuna stima ancora.', 'No estimate yet.'))); nodes.llplot.innerHTML = ''; nodes.llplot.appendChild(el('p.muted', t('Premi «Stima SAR e SEM»: qui vedrai per quale valore di λ (SEM) e ρ (SAR) i dati sono più verosimili.', 'Press “Estimate SAR and SEM”: here you will see which λ (SEM) and ρ (SAR) make the data most likely.'))); return; }
    var name = { ols: 'OLS', sar: 'SAR', sem: 'SEM' };
    var rows = [['', 'OLS', 'SEM', 'SAR'],
      [t('pendenza superficie', 'area slope'), fmt(sp.ols.beta[1], 2), fmt(sp.sem.beta[1], 2), fmt(sp.sar.beta[1], 2)],
      [t('dipendenza', 'dependence'), '—', 'λ = ' + fmt(sp.sem.rho, 2), 'ρ = ' + fmt(sp.sar.rho, 2)],
      [t('Moran dei residui', 'residual Moran'), fmt(sp.moran.ols, 2), fmt(sp.moran.sem, 2), fmt(sp.moran.sar, 2)],
      ['AIC', fmt(sp.aic.ols, 1), fmt(sp.aic.sem, 1), fmt(sp.aic.sar, 1)]];
    box.append(el('table.sp-tab', rows.map(function (r, i) { return el('tr', r.map(function (c, j) { return el(i === 0 || j === 0 ? 'th' : 'td', { class: i > 0 && j > 0 && ['ols', 'sem', 'sar'][j - 1] === sp.best ? 'best' : null }, c); })); })),
      el('p', { style: 'margin:8px 0 0;font-size:.88rem' }, t('Come leggerla. ', 'How to read it. ') + t('AIC più basso = modello preferito dai dati (qui ' + name[sp.best] + '). Il SEM riduce il Moran dei residui da ' + fmt(sp.moran.ols, 2) + ' a ' + fmt(sp.moran.sem, 2) + ': la parte di prezzo condivisa tra vicini viene spiegata dal modello (sulla mappa: «Innovazioni SEM»). La pendenza vera è ' + fmt(TRUE.bs, 1) + ': nessuno dei tre la recupera del tutto, perché l’effetto del centro manca comunque come covariata.', 'Lower AIC = model preferred by the data (here ' + name[sp.best] + '). SEM reduces residual Moran from ' + fmt(sp.moran.ols, 2) + ' to ' + fmt(sp.moran.sem, 2) + ': the price component shared by neighbours is explained by the model (map: “SEM innovations”). The true slope is ' + fmt(TRUE.bs, 1) + ': none recovers it fully, because the centre effect is still missing as a covariate.')),
      el('p.muted', { style: 'margin:6px 0 0;font-size:.84rem' }, t('Nel SAR la pendenza ' + fmt(sp.sar.beta[1], 2) + ' non è l’effetto di un m² in più: aggiungendo un m² a tutte le case il prezzo sale di ' + fmt(sp.imp.total, 2) + ' (diretto ' + fmt(sp.imp.direct, 2) + ' + ricaduta sui vicini ' + fmt(sp.imp.indirect, 2) + ').', 'In SAR the slope ' + fmt(sp.sar.beta[1], 2) + ' is not the effect of one more m²: adding one m² to all houses raises price by ' + fmt(sp.imp.total, 2) + ' (direct ' + fmt(sp.imp.direct, 2) + ' + spillover ' + fmt(sp.imp.indirect, 2) + ').')));
    var P = SA.plot, tr1 = sp.sem.trace, tr2 = sp.sar.trace, all = tr1.concat(tr2).map(function (q) { return q.ll; }), mx = Math.max.apply(null, all), lo = mx - 40;
    var F = P.frame(nodes.llplot, { W: 560, H: 320, x: [-0.85, 0.85], y: [Math.floor(lo), Math.ceil(mx + 3)], xlabel: t('intensità della dipendenza tra vicini (λ per SEM, ρ per SAR)', 'strength of dependence between neighbours (λ for SEM, ρ for SAR)'), ylabel: t('log-verosimiglianza', 'log-likelihood'), label: t('Profili di verosimiglianza di SAR e SEM', 'SAR and SEM likelihood profiles') }), th = F.t, g = F.g;
    [[tr1, th.accent, 'SEM', sp.sem.rho], [tr2, th.c1, 'SAR', sp.sar.rho]].forEach(function (c, k) {
      var d = ''; c[0].forEach(function (q) { if (q.ll >= lo) d += (d ? 'L' : 'M') + F.x(q.rho) + ',' + F.y(q.ll); });
      P.svg('path', { d: d, fill: 'none', stroke: c[1], 'stroke-width': 2.6 }, g);
      var best = c[0].reduce(function (a, q) { return q.ll > a.ll ? q : a; });
      P.svg('line', { x1: F.x(best.rho), x2: F.x(best.rho), y1: F.y(best.ll), y2: F.y(Math.floor(lo)), stroke: c[1], 'stroke-dasharray': '4 3' }, g);
      P.text(g, F.x(best.rho) + (k ? -6 : 6), F.y(best.ll) - 8, c[2] + ' ' + fmt(c[3], 2), { 'text-anchor': k ? 'end' : 'start', fill: c[1], 'font-size': 12, 'font-weight': 700 });
    });
    P.svg('line', { x1: F.x(0), x2: F.x(0), y1: F.m.t, y2: F.y(Math.floor(lo)), stroke: th.rule_2 }, g);
    P.text(g, F.x(0) + 4, F.m.t + 12, t('0 = nessuna dipendenza (OLS)', '0 = no dependence (OLS)'), { fill: th.ink_3, 'font-size': 11 });
    P.text(g, F.x(0.84), F.y(TRUE.lambda > 0 ? Math.floor(lo) : 0) - 8, t('λ vero = ', 'true λ = ') + fmt(TRUE.lambda, 1), { 'text-anchor': 'end', fill: th.c_theory, 'font-size': 11 });
  }
  function applyLevel() { nodes.comp.classList.toggle('mo-hidden', S.level === 'esplora'); nodes.adv.classList.toggle('mo-hidden', S.level !== 'approfondisci'); nodes.colorBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === S.color)); b.hidden = (b.dataset.v === 'resB' && S.level === 'esplora') || (b.dataset.v === 'resSEM' && !(S.sp && S.level === 'approfondisci')); }); }
  function draw() { applyLevel(); drawMap(); renderScatter(); renderUnit(); renderSummary(); renderTable(); renderCv(); renderSp(); interpretation(); }
  function refresh() { lv.sync(); draw(); }

  function codeR() {
    var H = S.H, L = K.rHead(31, 'regressione con immobili simulati a Palermo e dintorni', ['# R1: stessi coefficienti OLS (A e B) e stesso Moran dei residui; SAR/SEM: ML su griglia nel browser,', '#     ottimizzazione continua in spatialreg (differenze dell’ordine del passo di griglia 0,025).']);
    L.push('library(spdep); library(spatialreg)', '', '# ' + H.y.length + ' immobili: coordinate (km, EPSG:32633), superficie (m²), distanza dal centro (km), prezzo (k€) — tutto simulato',
      'x <- ' + K.rVec(H.P.map(function (p) { return p[0]; }), 10), 'y <- ' + K.rVec(H.P.map(function (p) { return p[1]; }), 10), 'sup <- ' + K.rVec(H.s, 10), 'dist <- ' + K.rVec(H.d, 10), 'prezzo <- ' + K.rVec(H.y, 12),
      'incl <- rep(TRUE, length(prezzo))' + (S.excluded.length ? '; incl[c(' + S.excluded.map(function (i) { return i + 1; }).join(', ') + ')] <- FALSE' : ''), '',
      'A <- lm(prezzo ~ sup, subset = incl)', S.modelB === 'Bd' ? 'B <- lm(prezzo ~ sup + dist, subset = incl)' : 'B <- lm(prezzo ~ sup + I(x - mean(x)) + I(y - mean(y)), subset = incl)',
      'coef(A)   # browser: ' + S.A.beta.map(function (v) { return v.toPrecision(8); }).join(', '), 'coef(B)   # browser: ' + S.B.beta.map(function (v) { return v.toPrecision(8); }).join(', '), '',
      'nb <- knn2nb(knearneigh(cbind(x, y), k = 6)); lw <- nb2listw(nb, style = "W")',
      'rA <- prezzo - predict(A, newdata = data.frame(sup, x, y, dist)); rB <- prezzo - predict(B, newdata = data.frame(sup, x, y, dist))',
      'c(moran(rA, lw, length(rA), Szero(lw))$I, moran(rB, lw, length(rB), Szero(lw))$I)   # browser: ' + S.moranA.toFixed(6) + ', ' + S.moranB.toFixed(6), '',
      '# modelli spaziali (solo superficie come covariata, come nel browser)', 'sar <- lagsarlm(prezzo ~ sup, listw = lw); sem <- errorsarlm(prezzo ~ sup, listw = lw)', 'summary(sar); summary(sem); AIC(lm(prezzo ~ sup), sar, sem)', '',
      '# validazione: 5 blocchi geografici (fasce est–ovest) e 5 gruppi casuali', 'blk <- pmin(4, floor(5 * (rank(x, ties.method = "first") - 1) / length(x)))',
      'cv <- function(f, gr) sqrt(mean(unlist(lapply(0:4, function(g) { d <- data.frame(prezzo, sup, x, y, dist); m <- lm(f, d[gr != g, ]); (d$prezzo[gr == g] - predict(m, d[gr == g, ]))^2 }))))',
      'cv(prezzo ~ sup, blk)   # browser: ' + (S.cv ? S.cv.blkA.toFixed(6) : 'premi Valida'), '');
    return L.join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: t('<h3>La domanda</h3><p>Una regressione del prezzo sulla superficie lascia residui: la parte del prezzo che la superficie non spiega. Se i residui si raggruppano sulla mappa, manca una variabile legata alla posizione.</p><div class="box def" data-title="Variabile omessa"><p>Se la posizione z influisce sul prezzo ed è correlata con la superficie x, la pendenza di y su x da sola stima β<sub>x</sub> + β<sub>z</sub>·cov(x, z)/var(x), non β<sub>x</sub>.</p></div><div class="callout warn">Aggiungere le coordinate a un OLS non lo rende un modello SAR o SEM: è sempre un OLS con una covariata di posizione.</div>',
      '<h3>The question</h3><p>Regressing price on floor area leaves residuals. If residuals cluster on the map, a location-related variable is missing.</p><div class="box def" data-title="Omitted variable"><p>If location z affects price and correlates with area x, the slope of y on x alone estimates β<sub>x</sub> + β<sub>z</sub>·cov(x, z)/var(x).</p></div><div class="callout warn">Adding coordinates to OLS does not make it SAR or SEM.</div>') }); },
    adv: function () { return el('div.prose', { html: t('<h3>SAR e SEM</h3><div class="eq" data-tex="\\text{SAR: } y = \\rho W y + X\\beta + \\varepsilon \\qquad \\text{SEM: } y = X\\beta + u,\\; u = \\lambda W u + \\varepsilon"></div><p>Nel SAR la risposta dei vicini entra nel modello (effetti di ricaduta, impatti diretti e indiretti); nel SEM la dipendenza è solo nell’errore e β conserva l’interpretazione di OLS. Stima per massima verosimiglianza gaussiana profilata: log|I − ρW| − (n/2)log σ̂².</p><h3>Validazione spaziale</h3><p>Con errori correlati nello spazio, la CV casuale sottostima l’errore su zone nuove (leakage tra vicini). I blocchi geografici simulano la previsione in aree non osservate.</p>',
      '<h3>SAR and SEM</h3><div class="eq" data-tex="\\text{SAR: } y = \\rho W y + X\\beta + \\varepsilon \\qquad \\text{SEM: } y = X\\beta + u,\\; u = \\lambda W u + \\varepsilon"></div><p>In SAR neighbours’ responses enter the model (spillovers, direct and indirect impacts); in SEM dependence is only in the error. Gaussian profile ML.</p><h3>Spatial validation</h3><p>With spatially correlated errors random CV underestimates error in new areas; geographic blocks mimic prediction in unobserved areas.</p>') }); }
  };
  function curriculum() {
    K.curriculum('regressione-spaziale', {
      obiettivi: ['Leggere retta OLS, scarti e R² nel grafico superficie–prezzo', 'Collegare le osservazioni alla mappa e riconoscere residui raggruppati nello spazio', 'Capire da dove viene il guadagno di un modello con la posizione e valutarlo con blocchi geografici', 'Distinguere OLS con coordinate, SAR e SEM come modelli diversi'],
      valutiamo: [['Retta', 'pendenza, scarti, R², punti esclusi'], ['Mappa', 'prezzi e residui degli stessi immobili su comuni veri'], ['Validazione', 'CV casuale contro blocchi geografici'], ['Modelli spaziali', 'SAR e SEM con W kNN, ML profilata, AIC']],
      tabella: 'I coefficienti OLS sono esatti sul campione simulato; la pendenza vera è nota perché simulata; RMSE di CV sono stime sul campione; SAR/SEM sono stime di massima verosimiglianza su griglia (approssimazione al passo 0,025).',
      esempio: '<p><strong>Esempio svolto.</strong> Con 120 immobili, il modello A stima una pendenza sotto 1,6 k€/m² perché le case grandi sono lontane dal centro, dove i prezzi sono bassi; i residui hanno Moran I nettamente positivo. Il modello con la posizione corregge la pendenza e riduce Moran dei residui.</p>',
      errori: ['Chiamare SAR o SEM un OLS con coordinate', 'Valutare la previsione su zone nuove con CV casuale', 'Interpretare β del SAR come effetto marginale', 'Trattare prezzi simulati come dati di mercato'],
      esercizi: [['Perché la pendenza del modello A è distorta?', 'Perché la distanza dal centro influisce sul prezzo ed è correlata con la superficie: è una variabile omessa.'], ['Perché la CV a blocchi dà un errore più grande?', 'Le case di prova non hanno vicine nel training: niente leakage dagli errori spazialmente correlati.'], ['Che cosa distingue SAR e SEM?', 'Nel SAR la dipendenza passa per la risposta (ρWy), nel SEM solo per l’errore.']],
      riferimenti: ['Anselin L. (1988). Spatial Econometrics: Methods and Models. Kluwer.', 'LeSage J., Pace R. K. (2009). Introduction to Spatial Econometrics. CRC.', 'Roberts D. R. et al. (2017). Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure. Ecography 40, 913–929.', 'Bivand R., Millo G., Piras G. (2021). A review of software for spatial econometrics in R. Mathematics 9, 1276.']
    }, {
      guida: ['Guarda il grafico superficie–prezzo: retta, scarti e R². Escludi un immobile e osserva la retta.', 'Premi «Mostra dove sono» e colora la mappa con i residui del modello A.', 'In Comprendi confronta il modello B (con la posizione) e valida con gruppi casuali e blocchi geografici.', 'In Approfondisci stima SAR e SEM e confronta parametri e AIC.'],
      formula: String.raw`y=X\beta+u,\quad u=\lambda Wu+\varepsilon`, formulaNote: 'Processo generatore: SEM su W kNN-6 più un effetto della posizione; modello B = OLS con coordinate.'
    }, { blurb: 'Simulated properties in real municipalities around Palermo: OLS line, residual map, a location model, geographic cross-validation and SAR versus SEM.', question: 'Why do two similar houses cost differently?', experiment: 'Fit price on floor area, map residuals, add location, compare random and block CV, fit SAR and SEM.', limit: 'Prices and properties are simulated; coordinates in OLS are not SAR/SEM.' },
      ['Read the OLS line, residual gaps and R² in the area–price plot', 'Link observations to the map and spot spatially clustered residuals', 'Understand where a location model gains fit and assess it with geographic blocks', 'Distinguish OLS with coordinates, SAR and SEM as different models']);
    K.challenges('regressione-spaziale', [
      { id: 'rs-geo-1', level: 'Comprensione', title: 'Dove sono i residui?', baseline: true, stage: 0, task: 'Premi «Mostra dove sono» e colora la mappa con i residui del modello A.', question: 'I residui positivi si concentrano vicino al centro. Che cosa suggerisce?', options: ['Che manca una variabile legata alla posizione: la sola superficie non spiega il prezzo.', 'Che la retta è perfetta.', 'Che le case vicine al centro sono più piccole.'], correct: 0, explanation: 'Residui raggruppati nello spazio indicano una covariata omessa o una dipendenza spaziale.',
        rule: K.baseRule(function (s, b) { var ok = (s.whereCount || 0) > (b.whereCount || 0) && s.color === 'resA'; return { ready: ok, message: ok ? 'Moran dei residui A: ' + fmt(s.moranA, 2) + '.' : 'Premi «Mostra dove sono» e scegli i residui di A.' }; }) },
      { id: 'rs-geo-2', level: 'Applicazione', title: 'Da dove viene il guadagno?', baseline: true, stage: 1, task: 'Nel livello Comprendi premi «Valida» per confrontare CV casuale e a blocchi.', question: 'Perché l’errore con i blocchi geografici è più grande?', options: ['Perché le case di prova non hanno vicine nel training: niente vantaggio dagli errori simili tra vicini.', 'Perché i blocchi hanno meno case.', 'Perché il modello cambia.'], correct: 0, explanation: 'La CV casuale lascia «trapelare» informazione tra vicini; i blocchi simulano zone nuove.',
        rule: function (s) { return { ready: !!s.cvDone, message: s.cvDone ? 'Validazione eseguita.' : 'Premi «Valida».' }; } },
      { id: 'rs-geo-3', level: 'Avanzato', title: 'SAR o SEM?', baseline: true, stage: 2, task: 'In Approfondisci stima i modelli SAR e SEM.', question: 'Quale affermazione è corretta?', options: ['SAR mette la risposta dei vicini nel modello; SEM mette la dipendenza solo nell’errore: sono modelli diversi.', 'SAR e SEM sono lo stesso modello con nomi diversi.', 'Un OLS con coordinate è un SEM.'], correct: 0, explanation: 'Le due specificazioni hanno interpretazioni e impatti diversi.',
        rule: function (s) { return { ready: !!s.spDone, message: s.spDone ? 'λ̂ SEM = ' + fmt(s.lambda, 2) + '.' : 'Premi «Stima SAR e SEM».' }; } }
    ], [
      ['Where are the residuals?', 'Positive residuals concentrate near the centre. What does it suggest?', ['A location-related variable is missing.', 'The line is perfect.', 'Houses near the centre are smaller.'], 'Spatially clustered residuals indicate an omitted covariate or spatial dependence.'],
      ['Where does the gain come from?', 'Why is the error larger with geographic blocks?', ['Test houses have no training neighbours: no advantage from similar neighbouring errors.', 'Blocks have fewer houses.', 'The model changes.'], 'Random CV leaks information between neighbours.'],
      ['SAR or SEM?', 'Which statement is correct?', ['SAR puts neighbours’ responses in the model; SEM puts dependence only in the error.', 'They are the same model.', 'OLS with coordinates is a SEM.'], 'The two specifications differ in interpretation and impacts.']
    ], ['Press “Show where they are” and colour the map with model A residuals.', 'At the Understand level press “Validate” to compare random and block CV.', 'At the Go deeper level estimate SAR and SEM.']);
  }

  SA.registerLab('regressione-spaziale', {
    mount: function (page, info) {
      K = SA.geoKit; el = SA.ui.el; D = K.ds(); context(); curriculum(); S = newState(S);
      var openT = function (l) { SA.ui.openDrawer(t('Regressione su comuni reali', 'Regression on real municipalities'), THEORY, l); };
      K.header(page, info, t('Perché due case simili costano diversamente? Immobili simulati in comuni veri attorno a Palermo: retta, residui sulla mappa, posizione e modelli spaziali.', 'Why do two similar houses cost differently? Simulated properties in real municipalities around Palermo: line, residuals on the map, location and spatial models.'), openT);
      var s1 = SA.ui.step('1', t('Domanda', 'Question'));
      s1.body.append(el('p.question', t('Due case della stessa superficie: perché una costa molto più dell’altra?', 'Two houses of the same floor area: why does one cost much more?')),
        K.predict('p31', t('Colorando la mappa con i residui del modello «solo superficie», i residui saranno…', 'Colouring the map with residuals of the “floor area only” model, residuals will be…'), [['raggruppati', t('raggruppati per zona', 'grouped by area')], ['sparsi', t('sparsi a caso', 'scattered at random')]], 'raggruppati', t('Raggruppati: i positivi vicino al centro, dove la posizione vale di più.', 'Grouped: positive near the centre, where location is worth more.')));
      var s2 = SA.ui.step('2', t('Esperimento', 'Experiment'), t('Grafico e mappa collegati', 'Linked plot and map'));
      lv = K.levels(function () { return S.level; }, function (v) { S.level = v; refresh(); K.note('regressione-spaziale', codeBox); }, { esplora: ['Retta superficie–prezzo e residui sulla mappa.', 'Area–price line and residuals on the map.'], comprendi: ['Modello con la posizione e validazione a blocchi.', 'Location model and block validation.'], approfondisci: ['SAR e SEM come modelli diversi.', 'SAR and SEM as different models.'] });
      nodes.colorBtns = [['prezzo', t('Prezzo', 'Price')], ['resA', t('Residui A', 'Residuals A')], ['resB', t('Residui B', 'Residuals B')], ['resSEM', t('Innovazioni SEM', 'SEM innovations')]].map(function (v) { return el('button', { type: 'button', 'data-v': v[0], onclick: function () { S.color = v[0]; draw(); K.note('regressione-spaziale', codeBox); } }, v[1]); });
      var mapBox = el('div.mo-map'); nodes.scatter = el('div');
      nodes.big = el('div.mo-big'); nodes.say = el('p.mo-say');
      nodes.unit = el('div'); nodes.exBtn = SA.ui.button(t('Escludi dall’adattamento', 'Exclude from the fit'), { onclick: function () { var i = S.selected; if (i == null) return; var k = S.excluded.indexOf(i); S.excluded = k >= 0 ? S.excluded.filter(function (q) { return q !== i; }) : S.excluded.concat([i]); var sel = S.selected; S = recompute(S); S.selected = sel; draw(); K.note('regressione-spaziale', codeBox); } });
      var where = SA.ui.button(t('Mostra dove sono', 'Show where they are'), { cls: 'btn-primary', onclick: function () { S.showWhere = true; S.whereCount++; if (S.color === 'prezzo') S.color = 'resA'; draw(); mapBox.scrollIntoView && mapBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); K.note('regressione-spaziale', codeBox); } });
      var side = el('div.mo-side', K.card(t('Adattamento', 'Fit'), nodes.big, nodes.say), el('div.mo-card.mo-unit', el('h3', t('Immobile', 'Property')), nodes.unit, el('div.mo-actions', where, nodes.exBtn)),
        el('div.mo-card.controls', el('h3', t('Campione simulato', 'Simulated sample')), SA.ui.slider(t('Numero di immobili', 'Number of properties'), { min: 60, max: 200, step: 10, value: S.n, format: String, onchange: function (v) { S.n = v; S.excluded = []; S.selected = null; S = newState(S); draw(); K.note('regressione-spaziale', codeBox); } }),
          el('label.field', el('span', 'Seed'), el('input', { type: 'number', value: S.seed, min: 1, onchange: function () { S.seed = Math.max(1, Math.floor(+this.value || 1)); S.excluded = []; S.selected = null; S = newState(S); draw(); K.note('regressione-spaziale', codeBox); } }))));
      nodes.comp = el('div.mo-card.controls', el('h3', t('Modello B e validazione', 'Model B and validation')),
        K.select(t('Modello B: superficie +', 'Model B: floor area +'), [['B', t('coordinate (trend lineare)', 'coordinates (linear trend)')], ['Bd', t('distanza dal centro', 'distance to centre')]], S.modelB, function (v) { S.modelB = v; S.fitsB++; var sel = S.selected; S = recompute(S); S.selected = sel; draw(); K.note('regressione-spaziale', codeBox); }),
        SA.ui.button(t('Valida (5 gruppi casuali e 5 blocchi)', 'Validate (5 random folds and 5 blocks)'), { onclick: function () { crossVal(); S.cvDone = true; draw(); K.note('regressione-spaziale', codeBox); } }));
      nodes.spOut = el('div.sp-out', { 'aria-live': 'polite' });
      nodes.adv = el('div.mo-card.controls', el('h3', t('Modelli spaziali', 'Spatial models')),
        el('p', { style: 'margin:0;font-size:.9rem' }, t('Il clic stima, sugli stessi 120 immobili e con la sola superficie come covariata, due modelli che mettono la dipendenza tra case vicine dentro il modello:', 'The click estimates, on the same properties and with floor area only, two models that put dependence between neighbouring houses inside the model:')),
        el('ul', { style: 'margin:4px 0 6px;padding-left:18px;font-size:.88rem' }, el('li', t('SEM: i vicini condividono una parte dell’errore (ciò che il modello non vede).', 'SEM: neighbours share part of the error (what the model does not see).')), el('li', t('SAR: il prezzo dei vicini entra direttamente nel prezzo della casa.', 'SAR: neighbours’ prices enter the house price directly.'))),
        el('p.muted', { style: 'margin:0 0 6px;font-size:.82rem' }, t('Vicini: le 6 case più prossime, pesi standardizzati per riga. Stima di massima verosimiglianza.', 'Neighbours: the 6 nearest houses, row-standardised weights. Maximum likelihood.')),
        SA.ui.button(t('Stima SAR e SEM', 'Estimate SAR and SEM'), { cls: 'btn-primary', onclick: function () { spatialModels(); S.spDone = true; if (S.color === 'prezzo' || S.color === 'resB') S.color = 'resSEM'; draw(); K.flash(nodes.spOut); if (nodes.spOut.scrollIntoView) nodes.spOut.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); K.note('regressione-spaziale', codeBox); } }), nodes.spOut);
      side.append(nodes.comp, nodes.adv);
      s2.body.append(lv.node, el('div.mo-views', { role: 'group', 'aria-label': t('Colore della mappa', 'Map colour') }, nodes.colorBtns), el('div.mo-stage.geo-lab', el('div', mapBox, el('div.fig', { style: 'margin-top:14px' }, el('div.fig-title', el('h3', t('Superficie e prezzo', 'Floor area and price')), el('div.legend', el('span.muted', t('clic su un punto: lo stesso immobile sulla mappa', 'click a point: the same property on the map')))), nodes.scatter)), side));
      var s3 = SA.ui.step('3', t('Osserva e confronta', 'Observe and compare')); nodes.cvplot = el('div'); nodes.llplot = el('div');
      nodes.llfig = el('div.fig', { style: 'margin-top:14px' }, el('div.fig-title', el('h3', t('Quanto è forte la dipendenza tra vicini? Verosimiglianza di SAR e SEM', 'How strong is dependence between neighbours? SAR and SEM likelihood'))), nodes.llplot);
      s3.body.append(el('div.fig', el('div.fig-title', el('h3', t('Validazione incrociata: casuale contro blocchi', 'Cross-validation: random versus blocks'))), nodes.cvplot), nodes.llfig);
      var s4 = SA.ui.step('4', t('Teoria e simulazione a confronto', 'Theory and simulation'));
      nodes.tab = K.table([t('Quantità', 'Quantity'), t('Verità simulata', 'Simulated truth'), t('Stime', 'Estimates'), t('Natura', 'Status')]); s4.body.appendChild(nodes.tab.node);
      var s5 = SA.ui.step('5', t('Interpretazione', 'Interpretation')); nodes.interp = el('div.prose');
      s5.body.append(nodes.interp, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), t(' SAR, SEM e validazione spaziale', ' SAR, SEM and spatial validation'))));
      var s6 = SA.ui.step('6', t('Riproduci in R', 'Reproduce in R')); codeBox = SA.ui.codeBlock(codeR, 'statatlas_lab31_regressione_palermo.R');
      s6.body.append(el('p.prose', t('Lo script contiene il campione simulato e riproduce OLS, Moran dei residui, SAR/SEM con spatialreg e la CV a blocchi.', 'The script contains the simulated sample and reproduces OLS, residual Moran, SAR/SEM with spatialreg and block CV.')), codeBox);
      page.append(s1, s2, s3, s4, s5, s6);
      map = SA.geoMap.create(mapBox, D, { provenance: t('Confini reali ISTAT 2026 · immobili e prezzi simulati', 'Real ISTAT 2026 boundaries · simulated properties and prices'), focus: CTX.ids, selectable: false, inset: false, label: t('Immobili simulati attorno a Palermo', 'Simulated properties around Palermo'),
        labels: CTX.ids.map(function (i) { return { index: i }; }),
        onPoint: function (x, y) { var best = null, bd = 900; S.H.houses.forEach(function (h, i) { var d = Math.hypot(h.p[0] - x, h.p[1] - y); if (d < bd) { bd = d; best = i; } }); select(best); } });
      map.setActive(function (i) { return CTX.ids.indexOf(i) >= 0; }); map.setFills(function (i) { return CTX.ids.indexOf(i) >= 0 ? 'var(--card)' : null; });
      gH = SA.plot.svg('g', null, map.overlay);
      K.collapsible(side, [0, 1]);
      var vb = nodes.comp.querySelector('button'), sb = nodes.adv.querySelector('button');
      dock = K.mobileDock(page, page.querySelector('.mo-stage'), [{ node: where, label: t('Mostra dove', 'Show where'), primary: true }, { node: nodes.exBtn, label: function (raw) { return /Reinclud|Include/.test(raw) ? t('Reincludi', 'Include') : t('Escludi', 'Exclude'); } },
        { node: vb, label: t('Valida', 'Validate'), when: function () { return S.level !== 'esplora'; } }, { node: sb, label: t('SAR e SEM', 'SAR and SEM'), when: function () { return S.level === 'approfondisci'; } },
        { node: function () { return nodes.colorBtns[S.color === 'resA' ? 0 : 1]; }, label: function () { return S.color === 'resA' ? t('Vedi prezzi', 'Show prices') : t('Vedi residui', 'Show residuals'); } }]);
      refresh(); SA.math && SA.math.typeset(page);
    },
    unmount: function () { if (dock) dock.destroy(); dock = null; map = null; },
    redraw: function () { if (map) refresh(); },
    challengeEvidence: function () { return S ? { label: 'Moran residui A', value: S.moranA } : null; },
    challengeState: function () { if (!S) return {}; return { whereCount: S.whereCount, color: S.color, moranA: S.moranA, moranB: S.moranB, cvDone: !!(S.cv && S.cvDone), spDone: !!(S.sp && S.spDone), lambda: S.sp ? S.sp.sem.rho : NaN, level: S.level, dataKey: S.dataKey, modelB: S.modelB }; },
    exportExperimentState: function () { if (!S) return null; return { kind: 'geo-regression-v1', dataset: K.DS, geometryVersion: 'ISTAT-2026-01-01-g', indicatorProvenance: 'simulated', municipalities: CTX.ids.map(function (i) { return D.units[i].id; }), n: S.n, seed: S.seed, excluded: S.excluded.slice(), modelB: S.modelB, color: S.color, level: S.level }; },
    importExperimentState: function (s) {
      if (!s || s.kind !== 'geo-regression-v1' || s.dataset !== K.DS || !Number.isInteger(s.seed) || s.seed < 1 || !(s.n >= 60 && s.n <= 200)) throw Error('Invalid spatial state');
      var ex = (s.excluded || []).map(Number).filter(function (i) { return Number.isInteger(i) && i >= 0 && i < s.n; });
      S = newState({ n: Math.round(s.n), seed: s.seed, excluded: ex.length > s.n - 10 ? [] : ex, modelB: s.modelB === 'Bd' ? 'Bd' : 'B', color: ['prezzo', 'resA', 'resB'].indexOf(s.color) >= 0 ? s.color : 'prezzo', level: K.validLevel(s.level) });
      refresh(); if (codeBox) codeBox.refresh();
    }
  });
})();
