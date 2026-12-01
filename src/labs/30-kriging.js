/* StatAtlas · Lab 30 — Kriging: «Dove metteresti il prossimo sensore?» (riprogettazione 2.2, audit §5 LAB 30)
 * Isola maggiore reale (confini ISTAT 2026), griglia di 6 km. Un'unica realizzazione del campo latente Z (covarianza
 * esponenziale nota, φ = 40 km) e un errore di misura fisso per cella: ogni nuovo sensore legge lo stesso campo.
 * Kriging del campo LATENTE con SA.kriging (ordinario o semplice), C = σ²ρ(D) + τ²I, varianza σ² − wᵀc − ν.
 * A modello fissato, aggiungere una misura non aumenta la varianza di kriging in alcun punto (proiezione su uno
 * spazio più grande); l'errore effettivo rispetto alla verità simulata invece può aumentare in qualche cella. */
(function () {
  'use strict';
  var K, el, S, D, map, codeBox, nodes = {}, lv, G, cells, layer, gTop, fieldCache = {}, dock = null;
  function t(it, en) { return K.t(it, en); }
  function fmt(v, d) { return K.fmt(v, d); }
  var PAR = { model: 'exponential', sigma2: 1, phi: 40, nugget: 0.05, ratio: 1, angle: 0 }, SC = 10, MU = 50;
  var DESIGNS = { distribuiti: { it: 'Sensori distribuiti sull’isola', en: 'Sensors spread over the island' }, concentrati: { it: 'Sensori concentrati attorno a Palermo', en: 'Sensors concentrated around Palermo' } };
  function field(seed) {
    if (fieldCache[seed]) return fieldCache[seed];
    var z = K.latentField(cells, { phi: PAR.phi, sigma2: PAR.sigma2 }, seed).z, g = new SA.RRNG(seed + 3);
    fieldCache[seed] = { z: z, noise: cells.map(function () { return Math.sqrt(PAR.nugget) * g.norm(); }) }; return fieldCache[seed];
  }
  function design(kind, m) {
    if (kind === 'concentrati') { var p = D.units[D.byId['082053']]; return cells.map(function (c, k) { return [Math.hypot(c.x - p.cx, c.y - p.cy), k]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, m).map(function (a) { return a[1]; }); }
    // punto più lontano (deterministico): parte dalla cella più vicina al baricentro dell'isola
    var cx = K.mean(cells.map(function (c) { return c.x; })), cy = K.mean(cells.map(function (c) { return c.y; })), out = [K.nearestCell(G, cx, cy).k], dmin = cells.map(function (c) { return Infinity; });
    while (out.length < m) { var last = cells[out[out.length - 1]], best = -1, bd = -1; cells.forEach(function (c, k) { dmin[k] = Math.min(dmin[k], Math.hypot(c.x - last.x, c.y - last.y)); if (dmin[k] > bd) { bd = dmin[k]; best = k; } }); out.push(best); }
    return out;
  }
  function newState(prev) {
    var s = { design: 'distribuiti', m: 12, seed: 2026, method: 'ordinary', level: 'esplora', layer: 'prev', added: [], preview: null, history: [], designsSeen: {} };
    if (prev) for (var key in s) if (prev[key] !== undefined) s[key] = prev[key];
    s.designsSeen[s.design] = true;
    return recompute(s);
  }
  function krige(sensorCells, method, F) {
    var sites = sensorCells.map(function (k) { return { x: cells[k].x / 1000, y: cells[k].y / 1000 }; }), y = sensorCells.map(function (k) { return F.z[k] + F.noise[k]; });
    var tg = cells.map(function (c) { return { x: c.x / 1000, y: c.y / 1000 }; }), g = SA.kriging.geometry(sites, tg, PAR, method), pred = SA.kriging.predict(g, y);
    var sd = g.variances.map(function (v) { return Math.sqrt(Math.max(0, v)); }), err = pred.map(function (p, k) { return p - F.z[k]; });
    var cover = err.filter(function (e, k) { return Math.abs(e) <= 1.96 * sd[k]; }).length / err.length;
    return { sites: sites, y: y, g: g, pred: pred, sd: sd, err: err, meanSd: K.mean(sd), maxSd: Math.max.apply(null, sd), rmse: Math.sqrt(K.mean(err.map(function (e) { return e * e; }))), cover: cover };
  }
  function recompute(s) {
    s.F = field(s.seed); s.base = design(s.design, s.m); s.sensors = s.base.concat(s.added.filter(function (k) { return s.base.indexOf(k) < 0; }));
    s.R = krige(s.sensors, s.method, s.F); s.layoutKey = s.design + '|' + s.sensors.join(','); return s;
  }
  function nearestSensorKm(k) { var c = cells[k]; return Math.min.apply(null, S.sensors.map(function (q) { return Math.hypot(cells[q].x - c.x, cells[q].y - c.y) / 1000; })); }

  /* ---------- azioni ---------- */
  function onPoint(x, y) { var c = K.nearestCell(G, x, y); if (c.k < 0 || c.d > 6000) { S.preview = null; } else S.preview = c.k; drawMap(); renderPreview(); K.note('kriging', codeBox); }
  function addHere() {
    var k = S.preview; if (k == null || S.sensors.indexOf(k) >= 0) return;
    var before = { sd: S.R.sd[k], meanSd: S.R.meanSd, rmse: S.R.rmse, maxSd: S.R.maxSd, pred: S.R.pred[k], sdAll: S.R.sd.slice() };
    S.added = S.added.concat([k]); S = recompute(S);
    var worse = S.R.sd.filter(function (v, q) { return v > before.sdAll[q] + 1e-9; }).length;
    S.history.push({ cell: k, name: D.units[cells[k].unit].name, sdB: before.sd, sdA: S.R.sd[k], meanB: before.meanSd, meanA: S.R.meanSd, rmseB: before.rmse, rmseA: S.R.rmse, predB: before.pred, obs: S.F.z[k] + S.F.noise[k], worse: worse });
    K.flash(nodes.prevCard); draw(); K.note('kriging', codeBox);
  }
  function suggest() { var best = 0; S.R.sd.forEach(function (v, k) { if (v > S.R.sd[best]) best = k; }); S.preview = best; drawMap(); renderPreview(); }
  function resetAdded() { S.added = []; S.history = []; S.preview = null; S = recompute(S); draw(); K.note('kriging', codeBox); }

  /* ---------- disegno ---------- */
  function drawMap() {
    var P = SA.plot, R = S.R, L = S.layer, lg, lo, hi;
    if (L === 'prev' || L === 'truth') { var vals = (L === 'prev' ? R.pred : S.F.z).map(function (v) { return MU + SC * v; }), all = S.F.z.map(function (v) { return MU + SC * v; }); lo = K.quantile(all, 0.02); hi = K.quantile(all, 0.98);
      layer.paint(function (k) { return K.seqColor(vals[k], lo, hi); }); lg = [L === 'prev' ? t('Previsione di kriging', 'Kriging prediction') : t('Campo latente vero (simulato)', 'True latent field (simulated)'), [0, 1, 2, 3, 4].map(function (q) { return ['var(--geo-q' + q + ')', fmt(lo + (hi - lo) * q / 5, 0) + '–' + fmt(lo + (hi - lo) * (q + 1) / 5, 0)]; })]; }
    else if (L === 'sd') { lo = 0; hi = SC * Math.max(Math.sqrt(PAR.sigma2), R.maxSd); layer.paint(function (k) { return K.seqColor(SC * R.sd[k], lo, hi); }); lg = [t('Deviazione standard di kriging (incertezza)', 'Kriging standard deviation (uncertainty)'), [0, 1, 2, 3, 4].map(function (q) { return ['var(--geo-q' + q + ')', fmt(hi * q / 5, 1) + '–' + fmt(hi * (q + 1) / 5, 1)]; })]; }
    else { var m = SC * 1.5; layer.paint(function (k) { return K.divColor(SC * R.err[k], m); }); lg = [t('Errore: previsione − verità simulata', 'Error: prediction − simulated truth'), [0, 1, 2, 3, 4].map(function (q) { return ['var(--geo-d' + q + ')', fmt(-m + 2 * m * q / 5, 0) + '…' + fmt(-m + 2 * m * (q + 1) / 5, 0)]; })]; }
    map.setLegend(el('div', el('div.geo-legend-title', lg[0] + t(' · celle di 6 km', ' · 6 km cells')), K.legendRow(lg[1])));
    while (gTop.firstChild) gTop.removeChild(gTop.firstChild);
    var k0 = S.preview;
    if (k0 != null && S.level !== 'esplora') { // pesi di kriging del punto scelto: spessore ∝ |w|, tratteggio se negativo
      var w = SA.kriging.geometry(R.sites, [{ x: cells[k0].x / 1000, y: cells[k0].y / 1000 }], PAR, S.method).weights[0];
      R.sites.forEach(function (p, i) { if (Math.abs(w[i]) < 0.01) return; P.svg('line', { x1: map.tx(cells[k0].x), y1: map.ty(cells[k0].y), x2: map.tx(p.x * 1000), y2: map.ty(p.y * 1000), class: 'gpair', style: 'stroke-width:' + (1 + 7 * Math.abs(w[i])).toFixed(1) + 'px' + (w[i] < 0 ? ';stroke-dasharray:4 3' : '') }, gTop); });
    }
    S.sensors.forEach(function (k, i) { var isNew = i >= S.base.length; P.svg('circle', { cx: map.tx(cells[k].x), cy: map.ty(cells[k].y), r: isNew ? 8 : 6.5, class: 'gsensor' + (isNew ? ' new' : '') }, gTop); });
    if (k0 != null) P.svg('circle', { cx: map.tx(cells[k0].x), cy: map.ty(cells[k0].y), r: 13, class: 'gpreview' }, gTop);
  }
  function renderPreview() {
    var box = nodes.prev; box.innerHTML = ''; var k = S.preview;
    if (k == null) { box.appendChild(el('p.muted', t('Tocca un punto dell’isola: prima di aggiungere il sensore vedi la previsione e la sua incertezza in quel punto.', 'Tap a point on the island: before adding the sensor you see the prediction and its uncertainty there.'))); nodes.addBtn.disabled = true; return; }
    var R = S.R, has = S.sensors.indexOf(k) >= 0; nodes.addBtn.disabled = has;
    box.append(el('h4', D.units[cells[k].unit].name + (has ? t(' · c’è già un sensore', ' · sensor already here') : '')), el('dl', [[t('Previsione', 'Prediction'), fmt(MU + SC * R.pred[k], 1)], [t('Intervallo al 95%', '95% interval'), fmt(MU + SC * (R.pred[k] - 1.96 * R.sd[k]), 1) + ' – ' + fmt(MU + SC * (R.pred[k] + 1.96 * R.sd[k]), 1)],
      [t('Deviazione standard di kriging', 'Kriging standard deviation'), fmt(SC * R.sd[k], 2)], [t('Sensore più vicino', 'Nearest sensor'), fmt(nearestSensorKm(k), 0) + ' km']].concat(S.level === 'approfondisci' ? [[t('Verità simulata · errore', 'Simulated truth · error'), fmt(MU + SC * S.F.z[k], 1) + ' · ' + fmt(SC * R.err[k], 2)]] : [])
      .reduce(function (a, r) { a.push(el('dt', r[0]), el('dd', r[1])); return a; }, [])));
  }
  function renderSummary() {
    var R = S.R, h = S.history[S.history.length - 1]; nodes.big.innerHTML = '';
    nodes.big.append(document.createTextNode(fmt(SC * R.meanSd, 2)), el('small', t('incertezza media sull’isola (dev. st. di kriging)', 'mean uncertainty over the island (kriging SD)')));
    nodes.say.textContent = h ? t('Ultimo sensore a ' + h.name + ': lì l’incertezza è scesa da ' + fmt(SC * h.sdB, 2) + ' a ' + fmt(SC * h.sdA, 2) + '; in media da ' + fmt(SC * h.meanB, 2) + ' a ' + fmt(SC * h.meanA, 2) + '. Misura letta: ' + fmt(MU + SC * h.obs, 1) + ' (prevista ' + fmt(MU + SC * h.predB, 1) + ').', 'Last sensor at ' + h.name + ': uncertainty there fell from ' + fmt(SC * h.sdB, 2) + ' to ' + fmt(SC * h.sdA, 2) + '; on average from ' + fmt(SC * h.meanB, 2) + ' to ' + fmt(SC * h.meanA, 2) + '. Reading: ' + fmt(MU + SC * h.obs, 1) + ' (predicted ' + fmt(MU + SC * h.predB, 1) + ').')
      : t('Dove la mappa dell’incertezza è più scura mancano misure vicine. Scegli un punto e aggiungi un sensore.', 'Where the uncertainty map is darkest, nearby measurements are missing. Pick a point and add a sensor.');
  }
  function renderPlot() {
    var P = SA.plot, R = S.R, dn = cells.map(function (_, k) { return nearestSensorKm(k); }), mx = Math.max.apply(null, dn);
    var F = P.frame(nodes.plot, { W: 520, H: 340, x: [0, Math.ceil(mx / 10) * 10], y: [0, SC * Math.max(Math.sqrt(PAR.sigma2), R.maxSd) * 1.05], xlabel: t('distanza dal sensore più vicino (km)', 'distance to nearest sensor (km)'), ylabel: t('dev. st. di kriging', 'kriging SD'), label: t('Incertezza e distanza dai sensori', 'Uncertainty and distance to sensors') }), th = F.t, g = F.g;
    P.svg('line', { x1: F.x(0), x2: F.x(Math.ceil(mx / 10) * 10), y1: F.y(SC * Math.sqrt(PAR.sigma2)), y2: F.y(SC * Math.sqrt(PAR.sigma2)), stroke: th.c_theory, 'stroke-dasharray': '6 4' }, g);
    P.text(g, F.x(2), F.y(SC * Math.sqrt(PAR.sigma2)) - 6, t('σ: nessuna misura (kriging semplice)', 'σ: no data (simple kriging)'), { fill: th.c_theory, 'font-size': 11 });
    dn.forEach(function (d, k) { P.svg('circle', { cx: F.x(d), cy: F.y(SC * R.sd[k]), r: k === S.preview ? 6 : 2.4, fill: k === S.preview ? th.accent : th.c1, 'fill-opacity': k === S.preview ? 1 : 0.4 }, g); });
    if (S.level === 'esplora') { nodes.plot2.innerHTML = ''; nodes.plot2.appendChild(el('p.muted', t('Nel livello Comprendi qui confronti previsione e verità simulata.', 'At the Understand level compare prediction and simulated truth here.'))); return; }
    var all = S.F.z.map(function (v) { return MU + SC * v; }), lo = Math.floor(Math.min.apply(null, all)), hi = Math.ceil(Math.max.apply(null, all));
    var F2 = P.frame(nodes.plot2, { W: 520, H: 340, x: [lo, hi], y: [lo, hi], xlabel: t('verità simulata', 'simulated truth'), ylabel: t('previsione', 'prediction'), label: t('Previsione contro verità simulata', 'Prediction versus simulated truth') });
    P.svg('line', { x1: F2.x(lo), y1: F2.y(lo), x2: F2.x(hi), y2: F2.y(hi), stroke: F2.t.c_theory, 'stroke-dasharray': '6 4' }, F2.g);
    cells.forEach(function (_, k) { P.svg('circle', { cx: F2.x(all[k]), cy: F2.y(MU + SC * R.pred[k]), r: 2.2, fill: F2.t.c2, 'fill-opacity': 0.45 }, F2.g); });
  }
  function renderTable() {
    var b = SA.ui.badge, R = S.R, other = S.design === 'distribuiti' ? 'concentrati' : 'distribuiti', R2 = krige(design(other, S.m), S.method, S.F), rows = [];
    var lbl = function (d) { return d === 'distribuiti' ? t('distribuiti', 'spread') : t('concentrati', 'concentrated'); };
    rows.push([t('Sensori · celle previste', 'Sensors · predicted cells'), '—', S.sensors.length + ' · ' + cells.length, b('exact')]);
    rows.push([t('Incertezza media (dev. st.) · ' + lbl(S.design) + ' / ' + lbl(other) + ' (' + S.m + ' sensori)', 'Mean uncertainty (SD) · ' + lbl(S.design) + ' / ' + lbl(other) + ' (' + S.m + ' sensors)'), fmt(SC * K.mean(krige(S.base, S.method, S.F).sd), 2) + ' / ' + fmt(SC * R2.meanSd, 2), t('dal modello, non dai dati', 'from the model, not the data'), b('exact')]);
    rows.push([t('Incertezza massima · ' + lbl(S.design) + ' / ' + lbl(other), 'Maximum uncertainty · ' + lbl(S.design) + ' / ' + lbl(other)), fmt(SC * Math.max.apply(null, krige(S.base, S.method, S.F).sd), 2) + ' / ' + fmt(SC * R2.maxSd, 2), '—', b('exact')]);
    if (S.level !== 'esplora') rows.push([t('Errore quadratico medio rispetto alla verità', 'Root mean squared error against the truth'), fmt(SC * Math.sqrt(K.mean(R.sd.map(function (v) { return v * v; }))), 2) + t(' (atteso)', ' (expected)'), fmt(SC * R.rmse, 2), b('mc')]);
    if (S.level === 'approfondisci') {
      rows.push([t('Celle con |errore| ≤ 1,96 dev. st.', 'Cells with |error| ≤ 1.96 SD'), '95%', fmt(100 * R.cover, 1) + '%', b('mc')]);
      var h = S.history[S.history.length - 1]; rows.push([t('Celle con incertezza aumentata dopo l’ultimo sensore', 'Cells whose uncertainty increased after the last sensor'), '0', h ? String(h.worse) : '—', b('exact')]);
    }
    nodes.tab.set(rows);
  }
  function interpretation() {
    var h = '<p><strong>' + t('In parole semplici. ', 'In plain words. ') + '</strong>' + t('Il kriging prevede il campo dove non ci sono sensori pesando le misure vicine; la sua incertezza cresce allontanandosi dai sensori e non dipende dai valori misurati, solo da dove sono i sensori e dal modello.', 'Kriging predicts the field where there are no sensors by weighting nearby measurements; its uncertainty grows away from sensors and depends on where sensors are and on the model, not on measured values.') + '</p>';
    if (S.level !== 'esplora') h += '<p>' + t('Le linee dal punto scelto ai sensori mostrano i pesi di kriging: i sensori vicini pesano di più, quelli «nascosti» dietro altri possono avere peso negativo (tratteggio). Disporre i sensori in modo distribuito riduce soprattutto l’incertezza massima.', 'Lines from the chosen point to the sensors show kriging weights: near sensors weigh more; sensors “screened” by others can have negative weight (dashed). Spreading sensors mostly reduces the maximum uncertainty.') + '</p>';
    if (S.level === 'approfondisci') h += '<p>' + t('La varianza di kriging è l’incertezza prevista dal modello; l’errore osservato rispetto alla verità simulata è una singola realizzazione: in alcune celle può crescere dopo una nuova misura, anche se la varianza non cresce mai. Con il modello giusto circa il 95% delle celle ha |errore| ≤ 1,96 dev. st. Il kriging ordinario stima la media; il semplice la considera nota.', 'Kriging variance is the model’s predicted uncertainty; the observed error against the simulated truth is one realisation: it can increase in some cells after a new measurement, although the variance never increases. With the right model about 95% of cells have |error| ≤ 1.96 SD. Ordinary kriging estimates the mean; simple kriging treats it as known.') + '</p>';
    nodes.interp.innerHTML = h;
  }
  function applyLevel() {
    var allowed = { esplora: ['prev', 'sd'], comprendi: ['prev', 'sd', 'err'], approfondisci: ['prev', 'sd', 'err', 'truth'] }[S.level];
    if (allowed.indexOf(S.layer) < 0) S.layer = 'prev';
    nodes.layerBtns.forEach(function (b) { b.hidden = allowed.indexOf(b.dataset.v) < 0; b.setAttribute('aria-pressed', String(b.dataset.v === S.layer)); });
    nodes.adv.classList.toggle('mo-hidden', S.level !== 'approfondisci');
  }
  function draw() { applyLevel(); drawMap(); renderPreview(); renderSummary(); renderPlot(); renderTable(); interpretation(); }
  function refresh() { lv.sync(); draw(); }

  function codeR() {
    var L = K.rHead(30, 'kriging del campo latente in Sicilia', ['# R1: stesse previsioni e varianze risolvendo le equazioni di kriging in forma esplicita (modello noto).', '# gstat come controllo: vgm(..., Err = nugget) fa prevedere il campo latente invece della misura.']);
    var sel = S.preview != null ? [S.preview] : [];
    var tg = sel.concat([0, Math.floor(cells.length / 3), Math.floor(2 * cells.length / 3)]).filter(function (v, i, a) { return a.indexOf(v) === i; });
    L.push('library(gstat); library(sp)', '', '# sensori (km, EPSG:32633) e misure simulate = 50 + 10 (Z + errore)', 'sx <- ' + K.rVec(S.R.sites.map(function (p) { return p.x; }), 10), 'sy <- ' + K.rVec(S.R.sites.map(function (p) { return p.y; }), 10), 'z <- ' + K.rVec(S.R.y.map(function (v) { return MU + SC * v; }), 12),
      '# modello noto (unità del valore mostrato): esponenziale, sill parziale 100, phi = 40 km, errore di misura 5', 's2 <- ' + SC * SC * PAR.sigma2 + '; phi <- ' + PAR.phi + '; tau2 <- ' + SC * SC * PAR.nugget,
      '# celle di previsione di controllo', 'tx <- ' + K.rVec(tg.map(function (k) { return cells[k].x / 1000; }), 10), 'ty <- ' + K.rVec(tg.map(function (k) { return cells[k].y / 1000; }), 10), '',
      'D  <- as.matrix(dist(cbind(sx, sy))); C <- s2 * exp(-D / phi) + diag(tau2, length(z))', 'c0 <- s2 * exp(-sqrt(outer(sx, tx, "-")^2 + outer(sy, ty, "-")^2) / phi)', 'one <- rep(1, length(z)); Ci <- solve(C)');
    if (S.method === 'ordinary') L.push('nu <- as.vector((t(one) %*% Ci %*% c0 - 1) / as.vector(t(one) %*% Ci %*% one))', 'w <- Ci %*% (c0 - one %o% nu)', 'pred <- as.vector(t(w) %*% z)', 'var <- s2 - colSums(w * c0) - nu');
    else L.push('w <- Ci %*% c0; pred <- 50 + as.vector(t(w) %*% (z - 50)); var <- s2 - colSums(w * c0)');
    L.push('pred_browser <- ' + K.rVec(tg.map(function (k) { return MU + SC * S.R.pred[k]; }), 12), 'sd_browser <- ' + K.rVec(tg.map(function (k) { return SC * S.R.sd[k]; }), 12),
      'stopifnot(max(abs(pred - pred_browser)) < 1e-6, max(abs(sqrt(var) - sd_browser)) < 1e-6)', '',
      'dat <- data.frame(x = sx, y = sy, z); coordinates(dat) <- ~ x + y; nd <- data.frame(x = tx, y = ty); coordinates(nd) <- ~ x + y',
      'k <- krige(z ~ 1, dat, nd, model = vgm(psill = s2, "Exp", range = phi, Err = tau2)' + (S.method === 'simple' ? ', beta = 50' : '') + ')', 'print(cbind(gstat = k$var1.pred, browser = pred_browser))', '');
    return L.join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: t('<h3>Prevedere dove non si misura</h3><p>Il kriging prevede il valore del campo in un punto come combinazione pesata delle misure. I pesi minimizzano l’errore quadratico atteso sotto un modello di covarianza (come quello stimato col variogramma) e, nel kriging ordinario, sommano a 1.</p><div class="box def" data-title="Kriging ordinario"><div class="eq" data-tex="\\hat Z(s_0) = \\sum_i w_i Y_i, \\qquad \\sum_i w_i = 1, \\qquad \\sigma^2_K(s_0) = \\sigma^2 - w^{\\top}c_0 - \\nu"></div></div><p>La varianza di kriging dipende solo dalla posizione dei sensori e dal modello: per questo si può decidere dove mettere un sensore prima di misurare.</p><div class="callout warn">Il campo e le misure sono simulati: è un indice fittizio, non una temperatura osservata.</div>',
      '<h3>Predicting where we do not measure</h3><p>Kriging predicts the field at a point as a weighted combination of measurements; weights minimise the expected squared error under a covariance model and, in ordinary kriging, sum to 1.</p><div class="box def" data-title="Ordinary kriging"><div class="eq" data-tex="\\hat Z(s_0) = \\sum_i w_i Y_i, \\qquad \\sum_i w_i = 1, \\qquad \\sigma^2_K(s_0) = \\sigma^2 - w^{\\top}c_0 - \\nu"></div></div><p>Kriging variance depends only on sensor positions and the model: you can decide where to place a sensor before measuring.</p><div class="callout warn">The field and the readings are simulated.</div>') }); },
    adv: function () { return el('div.prose', { html: t('<h3>Semplice e ordinario</h3><p>Il kriging semplice usa una media nota; l’ordinario la stima imponendo Σw = 1 (moltiplicatore di Lagrange ν). Qui si prevede il campo latente Z: la misura ha in più l’errore τ² (nugget), che entra in C ma non in c₀.</p><h3>Perché la varianza non cresce</h3><p>A modello fissato, la previsione con più misure è la proiezione su uno spazio più grande: l’errore quadratico atteso non può aumentare in nessun punto.</p><h3>Varianza ed errore</h3><p>La varianza è un valore atteso; l’errore rispetto alla verità è una realizzazione. Se il modello è sbagliato (range, nugget, anisotropia), le bande non hanno più la copertura nominale.</p>',
      '<h3>Simple and ordinary</h3><p>Simple kriging uses a known mean; ordinary estimates it with Σw = 1 (Lagrange multiplier ν). Here the latent field Z is predicted: readings add the error τ² (nugget), which enters C but not c₀.</p><h3>Why the variance does not increase</h3><p>With the model fixed, prediction with more data is a projection on a larger space: the expected squared error cannot increase anywhere.</p><h3>Variance and error</h3><p>Variance is an expectation; the error against the truth is one realisation. If the model is wrong, bands lose nominal coverage.</p>') }); }
  };
  function curriculum() {
    K.curriculum('kriging', {
      obiettivi: ['Leggere previsione e incertezza di kriging come due strati distinti su una mappa reale', 'Scegliere dove aggiungere un sensore guardando la varianza prima di misurare', 'Confrontare sensori concentrati e distribuiti a parità di modello', 'Distinguere varianza di previsione ed errore rispetto alla verità simulata'],
      valutiamo: [['Previsione', 'kriging ordinario o semplice del campo latente'], ['Incertezza', 'deviazione standard di kriging, pesi dei sensori'], ['Disegno', 'concentrati contro distribuiti, nuovi sensori sullo stesso campo'], ['Verifica', 'errore rispetto alla verità simulata e copertura al 95%']],
      tabella: 'Previsioni e varianze sono esatte dato il modello (noto); l’errore quadratico medio e la copertura sono calcolati rispetto alla verità simulata (una realizzazione).',
      esempio: '<p><strong>Esempio svolto.</strong> Con 12 sensori attorno a Palermo l’incertezza massima resta vicina a σ = 10 nella Sicilia orientale; con 12 sensori distribuiti scende molto. Aggiungendo un sensore dove l’incertezza è massima la varianza in quel punto crolla e nessuna cella peggiora.</p>',
      errori: ['Chiamare «osservato» un campo simulato', 'Pensare che la varianza di kriging dipenda dai valori misurati', 'Confondere varianza attesa ed errore realizzato', 'Usare l’interpolazione IDW come se fosse kriging'],
      esercizi: [['Perché si può scegliere la posizione di un sensore prima di misurare?', 'La varianza di kriging dipende da posizioni e modello, non dai valori.'], ['Che cosa succede alla varianza lontano da tutti i sensori?', 'Tende a σ² (più l’incertezza sulla media nel kriging ordinario).'], ['Dopo un nuovo sensore l’errore in una cella può crescere?', 'Sì, l’errore è una realizzazione; la varianza attesa invece non cresce.']],
      riferimenti: ['Cressie N. (1993). Statistics for Spatial Data, ed. rivista. Wiley.', 'Diggle P. J., Ribeiro P. J. (2007). Model-based Geostatistics. Springer.', 'Stein M. L. (1999). Interpolation of Spatial Data: Some Theory for Kriging. Springer.', 'Müller W. G. (2007). Collecting Spatial Data: Optimum Design of Experiments for Random Fields, 3ª ed. Springer.']
    }, {
      guida: ['Guarda prima la mappa dell’incertezza: dove mancano misure vicine?', 'Tocca un punto: vedi previsione e incertezza prima di aggiungere il sensore.', 'Aggiungi il sensore e leggi come cambiano incertezza locale, media e la misura letta.', 'Confronta sensori concentrati e distribuiti; in Approfondisci guarda la verità simulata, l’errore e la copertura.'],
      formula: String.raw`\sigma^2_K(s_0)=\sigma^2-w^{\top}c_0-\nu`, formulaNote: 'Kriging ordinario del campo latente; modello esponenziale noto (φ = 40 km, τ² = 0,05σ²).'
    }, { blurb: 'Real Sicily, one simulated latent field: see uncertainty before measuring, add sensors, compare concentrated and spread designs, check errors against the simulated truth.', question: 'Where would you place the next sensor?', experiment: 'Tap a point, read prediction and uncertainty, add the sensor, compare designs.', limit: 'Simulated field; model parameters are known here, which real data never grant.' },
      ['Read kriging prediction and uncertainty as separate layers on a real map', 'Choose where to add a sensor from the variance before measuring', 'Compare concentrated and spread sensors under the same model', 'Separate prediction variance from error against the simulated truth']);
    K.challenges('kriging', [
      { id: 'kr-geo-1', level: 'Comprensione', title: 'Il prossimo sensore', baseline: true, stage: 0, task: 'Tocca un punto senza sensori vicini e aggiungi lì un sensore.', question: 'Che cosa succede all’incertezza vicino al nuovo sensore?', options: ['Scende: la nuova misura informa i punti vicini.', 'Sale, perché c’è un valore in più.', 'Resta uguale ovunque.'], correct: 0, explanation: 'La varianza di kriging diminuisce dove arrivano misure vicine; a modello fissato non cresce da nessuna parte.',
        rule: K.baseRule(function (s, b) { var ok = (s.added || 0) > (b.added || 0); return { ready: ok, message: ok ? 'Sensore aggiunto.' : 'Aggiungi un sensore.' }; }) },
      { id: 'kr-geo-2', level: 'Applicazione', title: 'Concentrati o distribuiti?', baseline: true, stage: 1, task: 'Prova entrambe le disposizioni iniziali dei sensori.', question: 'Con lo stesso numero di sensori, perché quelli distribuiti riducono l’incertezza massima?', options: ['Perché lasciano meno zone lontane da qualsiasi misura.', 'Perché misurano valori più precisi.', 'Perché cambiano il campo simulato.'], correct: 0, explanation: 'L’incertezza dipende dalla distanza dai sensori: distribuirli copre meglio il territorio.',
        rule: function (s) { var ok = s.seenBoth; return { ready: ok, message: ok ? 'Entrambe le disposizioni provate.' : 'Prova anche l’altra disposizione.' }; } },
      { id: 'kr-geo-3', level: 'Avanzato', title: 'Varianza o errore?', baseline: true, stage: 2, task: 'In Approfondisci aggiungi almeno due sensori e guarda la mappa dell’errore.', question: 'Dopo un nuovo sensore l’errore cresce in qualche cella. È una contraddizione?', options: ['No: la varianza è attesa e non cresce; l’errore è una realizzazione e può crescere localmente.', 'Sì: il kriging è sbagliato.', 'Sì: la varianza dovrebbe essere uguale all’errore.'], correct: 0, explanation: 'Varianza di previsione ed errore osservato sono quantità diverse.',
        rule: function (s) { var ok = s.level === 'approfondisci' && (s.added || 0) >= 2 && s.layerSeen; return { ready: ok, message: ok ? 'Copertura: ' + fmt(100 * s.cover, 0) + '%.' : 'Sensori aggiunti: ' + (s.added || 0) + ' di 2; apri la mappa dell’errore in Approfondisci.' }; } }
    ], [
      ['The next sensor', 'What happens to uncertainty near the new sensor?', ['It falls: the new reading informs nearby points.', 'It rises.', 'It stays the same everywhere.'], 'Kriging variance decreases where nearby data arrive.'],
      ['Concentrated or spread?', 'With the same number of sensors, why do spread sensors reduce the maximum uncertainty?', ['They leave fewer areas far from any reading.', 'They measure more precisely.', 'They change the field.'], 'Uncertainty depends on distance to sensors.'],
      ['Variance or error?', 'After a new sensor the error grows in some cells. Is that a contradiction?', ['No: variance is expected and does not grow; error is one realisation.', 'Yes: kriging is wrong.', 'Yes: variance should equal error.'], 'Prediction variance and observed error differ.']
    ], ['Tap a point far from sensors and add a sensor there.', 'Try both initial sensor layouts.', 'At the Go deeper level add at least two sensors and look at the error map.']);
  }

  SA.registerLab('kriging', {
    mount: function (page, info) {
      K = SA.geoKit; el = SA.ui.el; D = K.ds(); G = K.islandGrid(6); cells = G.cells; curriculum(); S = newState(S);
      var openT = function (l) { SA.ui.openDrawer(t('Kriging su una geografia reale', 'Kriging on a real geography'), THEORY, l); };
      K.header(page, info, t('Dove metteresti il prossimo sensore? Un campo simulato sulla Sicilia reale: previsione, incertezza e nuovi sensori sullo stesso campo.', 'Where would you place the next sensor? A simulated field on real Sicily: prediction, uncertainty and new sensors on the same field.'), openT);
      var s1 = SA.ui.step('1', t('Domanda', 'Question'));
      s1.body.append(el('p.question', t('Hai un sensore in più: dove lo metti per conoscere meglio il campo?', 'You have one more sensor: where do you put it to learn the field best?')),
        K.predict('p30', t('Il punto migliore è…', 'The best spot is…'), [['lontano', t('lontano da tutti i sensori', 'far from all sensors')], ['vicino', t('accanto a un sensore che misura un valore alto', 'next to a sensor with a high reading')], ['indiff', t('indifferente', 'irrelevant')]], 'lontano', t('Dove l’incertezza è più alta, cioè lontano dalle misure: la varianza di kriging non dipende dai valori letti.', 'Where uncertainty is highest, far from readings: kriging variance does not depend on readings.')));
      var s2 = SA.ui.step('2', t('Esperimento', 'Experiment'), t('Azione sulla mappa', 'Act on the map'));
      lv = K.levels(function () { return S.level; }, function (v) { S.level = v; refresh(); K.note('kriging', codeBox); }, { esplora: ['Previsione e incertezza, poi un sensore in più.', 'Prediction and uncertainty, then one more sensor.'], comprendi: ['Pesi di kriging, errore, disposizioni a confronto.', 'Kriging weights, error, layouts compared.'], approfondisci: ['Verità simulata, copertura, semplice e ordinario.', 'Simulated truth, coverage, simple and ordinary.'] });
      nodes.layerBtns = [['prev', t('Previsione', 'Prediction')], ['sd', t('Incertezza', 'Uncertainty')], ['err', t('Errore', 'Error')], ['truth', t('Verità simulata', 'Simulated truth')]].map(function (v) { return el('button', { type: 'button', 'data-v': v[0], onclick: function () { S.layer = v[0]; if (v[0] === 'err') S.layerSeen = true; draw(); K.note('kriging', codeBox); } }, v[1]); });
      var mapBox = el('div.mo-map');
      nodes.big = el('div.mo-big'); nodes.say = el('p.mo-say');
      var sumCard = K.card(t('Incertezza', 'Uncertainty'), nodes.big, nodes.say);
      nodes.prev = el('div'); nodes.addBtn = SA.ui.button(t('Aggiungi qui il sensore', 'Add the sensor here'), { cls: 'btn-primary', onclick: addHere });
      nodes.prevCard = el('div.mo-card.mo-unit', el('h3', t('Punto scelto', 'Chosen point')), nodes.prev, el('div.mo-actions', nodes.addBtn, el('div.mo-row', SA.ui.button(t('Dove l’incertezza è massima', 'Where uncertainty is largest'), { onclick: suggest }), SA.ui.button(t('Togli i sensori aggiunti', 'Remove added sensors'), { cls: 'btn-ghost', onclick: resetAdded }))));
      var setCard = el('div.mo-card.controls', el('h3', t('Disposizione iniziale', 'Initial layout')),
        K.select(t('Sensori', 'Sensors'), Object.keys(DESIGNS).map(function (k) { return [k, t(DESIGNS[k].it, DESIGNS[k].en)]; }), S.design, function (v) { S.design = v; S.designsSeen[v] = true; S.added = []; S.history = []; S = recompute(S); draw(); K.note('kriging', codeBox); }),
        el('label.field', el('span', t('Seed del campo', 'Field seed')), el('input', { type: 'number', value: S.seed, min: 1, onchange: function () { S.seed = Math.max(1, Math.floor(+this.value || 1)); S.added = []; S.history = []; S = recompute(S); draw(); K.note('kriging', codeBox); } })));
      nodes.adv = el('div.mo-card.controls', el('h3', t('Metodo', 'Method')), K.select(t('Kriging', 'Kriging'), [['ordinary', t('ordinario (media stimata)', 'ordinary (estimated mean)')], ['simple', t('semplice (media nota)', 'simple (known mean)')]], S.method, function (v) { S.method = v; S = recompute(S); draw(); K.note('kriging', codeBox); }));
      s2.body.append(lv.node, el('div.mo-views', { role: 'group', 'aria-label': t('Strato della mappa', 'Map layer') }, nodes.layerBtns), el('div.mo-stage.geo-lab', mapBox, el('div.mo-side', sumCard, nodes.prevCard, setCard, nodes.adv)));
      var s3 = SA.ui.step('3', t('Osserva e confronta', 'Observe and compare'));
      nodes.plot = el('div'); nodes.plot2 = el('div');
      s3.body.append(el('div.duo', el('div.fig', el('div.fig-title', el('h3', t('Incertezza e distanza', 'Uncertainty and distance'))), nodes.plot), el('div.fig', el('div.fig-title', el('h3', t('Previsione e verità', 'Prediction and truth'))), nodes.plot2)));
      var s4 = SA.ui.step('4', t('Teoria e simulazione a confronto', 'Theory and simulation'));
      nodes.tab = K.table([t('Quantità', 'Quantity'), t('Teoria', 'Theory'), t('Dati / simulazione', 'Data / simulation'), t('Natura', 'Status')]); s4.body.appendChild(nodes.tab.node);
      var s5 = SA.ui.step('5', t('Interpretazione', 'Interpretation')); nodes.interp = el('div.prose');
      s5.body.append(nodes.interp, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), t(' Semplice e ordinario, varianza ed errore', ' Simple and ordinary, variance and error'))));
      var s6 = SA.ui.step('6', t('Riproduci in R', 'Reproduce in R')); codeBox = SA.ui.codeBlock(codeR, 'statatlas_lab30_kriging_sicilia.R');
      s6.body.append(el('p.prose', t('Lo script risolve le equazioni di kriging con il modello noto (stessi numeri del browser) e confronta con gstat.', 'The script solves the kriging equations with the known model (same numbers as the browser) and compares with gstat.')), codeBox);
      page.append(s1, s2, s3, s4, s5, s6);
      map = SA.geoMap.create(mapBox, D, { provenance: K.provenance('campo e sensori simulati', 'simulated field and sensors'), selectable: false, isActive: function (i) { return D.units[i].main; }, label: t('Kriging sulla Sicilia', 'Kriging on Sicily'), onPoint: onPoint });
      layer = K.cellsLayer(map, G, 'kr-clip'); gTop = layer.top;
      K.collapsible(page.querySelector('.mo-side'), [0, 1]);
      var pb = nodes.prevCard.querySelectorAll('.mo-row button');
      dock = K.mobileDock(page, page.querySelector('.mo-stage'), [{ node: nodes.addBtn, label: t('Aggiungi qui', 'Add here'), primary: true }, { node: pb[0], label: t('Incertezza max', 'Max uncertainty') }, { node: pb[1], label: t('Togli aggiunti', 'Remove added') },
        { node: function () { return nodes.layerBtns[S.layer === 'sd' ? 0 : 1]; }, label: function () { return S.layer === 'sd' ? t('Vedi previsione', 'Show prediction') : t('Vedi incertezza', 'Show uncertainty'); } }]);
      refresh(); SA.math && SA.math.typeset(page);
    },
    unmount: function () { if (dock) dock.destroy(); dock = null; map = null; },
    redraw: function () { if (map) refresh(); },
    challengeEvidence: function () { return S ? { label: t('incertezza media', 'mean uncertainty'), value: SC * S.R.meanSd } : null; },
    challengeState: function () { if (!S) return {}; return { added: S.added.length, design: S.design, seenBoth: !!(S.designsSeen.distribuiti && S.designsSeen.concentrati), level: S.level, layer: S.layer, layerSeen: !!S.layerSeen, cover: S.R.cover, meanSd: S.R.meanSd, layoutKey: S.layoutKey }; },
    exportExperimentState: function () { if (!S) return null; return { kind: 'geo-kriging-v1', dataset: K.DS, geometryVersion: 'ISTAT-2026-01-01-g', indicatorProvenance: 'simulated', grid_km: 6, model: PAR, design: S.design, m: S.m, seed: S.seed, added: S.added.slice(), method: S.method, layer: S.layer, level: S.level, preview: S.preview == null ? null : S.preview }; },
    importExperimentState: function (s) {
      if (!s || s.kind !== 'geo-kriging-v1' || s.dataset !== K.DS || !DESIGNS[s.design] || !Number.isInteger(s.seed) || s.seed < 1) throw Error('Invalid spatial state');
      var add = (s.added || []).map(Number); if (add.length > 60 || add.some(function (k) { return !Number.isInteger(k) || k < 0 || k >= cells.length; })) throw Error('Invalid sensors');
      S = newState({ design: s.design, seed: s.seed, added: add.filter(function (k, i) { return add.indexOf(k) === i; }), method: s.method === 'simple' ? 'simple' : 'ordinary', layer: ['prev', 'sd', 'err', 'truth'].indexOf(s.layer) >= 0 ? s.layer : 'prev', level: K.validLevel(s.level) });
      // 2.4: anche la cella in anteprima entra nel codice R (celle di controllo): si conserva nell'esperimento salvato
      if (Number.isInteger(s.preview) && s.preview >= 0 && s.preview < cells.length) S.preview = s.preview;
      refresh(); if (codeBox) codeBox.refresh();
    }
  });
})();
