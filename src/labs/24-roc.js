/* StatAtlas · Lab 24 — ROC, soglie e calibrazione di un classificatore probabilistico */
(function () {
  var K = SA.labKit, T = K.t, el, S, R, run, updPred, drag = false, frameA = null, HB = 25, CB = 10;
  function logit(p) { return Math.log(p / (1 - p)); } function expit(x) { return 1 / (1 + Math.exp(-x)); }
  /* probabilità dichiarata = logit⁻¹(a + b · logit della probabilità vera): la trasformazione è crescente, quindi non cambia l'ordine */
  var CAL = {
    ok: { it: 'Calibrate', en: 'Calibrated', a: 0, b: 1 },
    over: { it: 'Troppo estreme', en: 'Overconfident', a: 0, b: 2.5 },
    under: { it: 'Troppo prudenti', en: 'Underconfident', a: 0, b: 0.4 },
    shift: { it: 'Tutte troppo alte', en: 'All too high', a: 1.5, b: 1 }
  };
  function newState(prev) {
    var s = { n: 500, prev: 0.3, d: 1.5, cal: 'ok', thr: 0.5, cost: 1, seed: 2026, pred: null };
    if (prev) for (var k in s) if (prev[k] !== undefined) s[k] = prev[k];
    s.g = new SA.RRNG(s.seed); s.y = []; s.p = []; s.q = []; s.k = 0; s.np = 0; s.rc = null; return s;
  }
  /* un caso: classe Bernoulli(π), poi X ~ N(d·y, 1); probabilità vera dal teorema di Bayes */
  function truth(x) { return logit(S.prev) + S.d * x - S.d * S.d / 2; }
  function step() {
    if (S.k >= S.n) return false;
    var y = S.g.unif() < S.prev ? 1 : 0, x = S.d * y + SA.qnorm(S.g.unif()), z = truth(x), c = CAL[S.cal];
    S.y.push(y); S.q.push(z); S.p.push(expit(c.a + c.b * z)); S.k++; S.np += y; S.rc = null; return true;
  }
  /* sensibilità e 1 − specificità di popolazione alla soglia t sulle probabilità dichiarate */
  function pop(t) {
    var c = CAL[S.cal], z = (logit(t) - c.a) / c.b, x = (z - logit(S.prev) + S.d * S.d / 2) / S.d, Phi = SA.sf.pnorm, se = Phi(S.d - x), fp = Phi(-x), tp = S.prev * se, f = (1 - S.prev) * fp;
    return { se: se, fp: fp, ppv: tp + f > 0 ? tp / (tp + f) : NaN, acc: tp + (1 - S.prev) * (1 - fp), cost: S.cost * S.prev * (1 - se) + f };
  }
  function at(t) {
    var tp = 0, fp = 0; for (var i = 0; i < S.k; i++) if (S.p[i] >= t) { if (S.y[i]) tp++; else fp++; }
    var P = S.np, N = S.k - S.np; return { tp: tp, fp: fp, fn: P - tp, tn: N - fp, se: P ? tp / P : NaN, sp: N ? 1 - fp / N : NaN, ppv: tp + fp ? tp / (tp + fp) : NaN, acc: S.k ? (tp + N - fp) / S.k : NaN, cost: S.k ? (S.cost * (P - tp) + fp) / S.k : NaN };
  }
  /* curva ROC empirica, AUC come quota di coppie ordinate bene, errore standard di DeLong */
  function roc() {
    if (S.rc) return S.rc;
    var id = S.p.map(function (_, i) { return i; }).sort(function (a, b) { return S.p[b] - S.p[a]; }), P = S.np, N = S.k - P, tp = 0, fp = 0, pts = [[0, 0]], pr = [], v1 = [], v0 = [];
    id.forEach(function (i) { if (S.y[i]) { tp++; v1.push(N ? (N - fp) / N : 0); } else { fp++; v0.push(P ? tp / P : 0); } pts.push([N ? fp / N : 0, P ? tp / P : 0]); pr.push([P ? tp / P : 0, tp / (tp + fp)]); }); // punteggi continui: nessuna parità
    var m = SA.stat.mean, va = function (v) { if (v.length < 2) return NaN; var u = m(v), s = 0; v.forEach(function (q) { s += (q - u) * (q - u); }); return s / (v.length - 1); };
    return (S.rc = { pts: pts, pr: pr, auc: P && N ? m(v1) : NaN, se: P > 1 && N > 1 ? Math.sqrt(va(v1) / P + va(v0) / N) : NaN });
  }
  function brier() { var s = 0; for (var i = 0; i < S.k; i++) s += (S.p[i] - S.y[i]) * (S.p[i] - S.y[i]); return S.k ? s / S.k : NaN; }
  function brierPop() { // E[(p − Y)²] = E[(p − q)² + q(1 − q)]: integrale su X, punti medi
    var c = CAL[S.cal], s = 0, G = 800, i, h = (S.d + 14) / G;
    for (i = 0; i < G; i++) { var x = -7 + (i + 0.5) * h, z = truth(x), q = expit(z), p = expit(c.a + c.b * z), f = S.prev * SA.dens.norm(x, S.d, 1) + (1 - S.prev) * SA.dens.norm(x, 0, 1); s += ((p - q) * (p - q) + q * (1 - q)) * f * h; } return s;
  }
  /* ricalibrazione logistica: logit P(Y = 1) = α + β logit(p), per Newton–Raphson */
  function recal() {
    var a = 0, b = 0, L, it, i; if (S.np < 3 || S.k - S.np < 3) return null; L = S.p.map(logit);
    for (it = 0; it < 40; it++) {
      var g0 = 0, g1 = 0, h0 = 0, h1 = 0, h2 = 0; for (i = 0; i < S.k; i++) { var m = expit(a + b * L[i]), w = m * (1 - m), r = S.y[i] - m; g0 += r; g1 += r * L[i]; h0 += w; h1 += w * L[i]; h2 += w * L[i] * L[i]; }
      var D = h0 * h2 - h1 * h1; if (!(D > 1e-12)) return null; var da = (h2 * g0 - h1 * g1) / D, db = (h0 * g1 - h1 * g0) / D; a += da; b += db; if (Math.abs(da) + Math.abs(db) < 1e-10) return { a: a, b: b, se: Math.sqrt(h0 / D) }; if (!(Math.abs(b) < 50)) return null;
    } return null;
  }

  /* ---------- grafici ---------- */
  function drawScores() {
    var P = SA.plot, h = [new Array(HB).fill(0), new Array(HB).fill(0)], mx = 4, i; for (i = 0; i < S.k; i++) h[S.y[i]][Math.min(HB - 1, Math.floor(S.p[i] * HB))]++;
    h[0].forEach(function (v, j) { mx = Math.max(mx, v, h[1][j]); });
    var F = frameA = P.frame(R.fig[0], { W: 720, H: 290, x: [0, 1], y: [-mx * 1.1, mx * 1.1], yTicks: false, xlabel: T('probabilità dichiarata dal modello', 'probability stated by the model'), label: T('Punteggi delle due classi e soglia', 'Scores of the two classes and threshold') }), t = F.t, g = F.g, w = F.x(1 / HB) - F.x(0);
    F.root.style.touchAction = 'pan-y'; F.root.style.cursor = 'ew-resize';
    P.svg('rect', { x: F.x(S.thr), y: F.m.t, width: F.x(1) - F.x(S.thr), height: F.H - F.m.t - F.m.b, fill: t.accent, 'fill-opacity': 0.06 }, g);
    for (i = 0; i < HB; i++) [1, 0].forEach(function (c) { var v = h[c][i]; if (v) { var y0 = F.y(0), y1 = F.y(c ? v : -v); P.svg('rect', { x: F.x(i / HB) + 0.8, y: Math.min(y0, y1), width: w - 1.6, height: Math.abs(y1 - y0), fill: c ? t.accent : t.c1, 'fill-opacity': 0.5 }, g); } });
    P.svg('line', { x1: F.x(0), x2: F.x(1), y1: F.y(0), y2: F.y(0), stroke: t.ink_3 }, g); P.svg('line', { x1: F.x(S.thr), x2: F.x(S.thr), y1: F.m.t, y2: F.H - F.m.b, stroke: t.ink, 'stroke-width': 2.4 }, g);
    P.marker(g, 'circle', F.x(S.thr), F.y(0), 14, t.card, t.ink);
    P.text(g, F.x(S.thr) + (S.thr > 0.6 ? -7 : 7), F.m.t + 12, T('soglia ', 'threshold ') + SA.fmt(S.thr, 2), { 'text-anchor': S.thr > 0.6 ? 'end' : 'start', fill: t.ink, 'font-weight': 700, 'font-size': 12.5 });
  }
  function drawRoc() {
    var P = SA.plot, F = P.frame(R.fig[1], { W: 480, H: 400, x: [0, 1], y: [0, 1], xTicks: 5, xlabel: T('1 − specificità (falsi positivi fra i negativi)', '1 − specificity (false positives among negatives)'), ylabel: T('sensibilità', 'sensitivity'), label: T('Curva ROC', 'ROC curve') }), t = F.t, g = F.g, r = roc(), Phi = SA.sf.pnorm;
    P.svg('line', { x1: F.x(0), y1: F.y(0), x2: F.x(1), y2: F.y(1), stroke: t.ink_3, 'stroke-dasharray': '3 4' }, g);
    P.curve(F, function (x) { return x <= 0 ? 0 : x >= 1 ? 1 : Phi(S.d + SA.qnorm(x)); }, 0, 1, { stroke: t.c_theory, 'stroke-width': 1.8 });
    if (S.np && S.k > S.np) { P.svg('path', { d: P.path(r.pts.map(function (p) { return [F.x(p[0]), F.y(p[1])]; })), fill: 'none', stroke: t.c1, 'stroke-width': 2.4 }, g); var a = at(S.thr); P.marker(g, 'circle', F.x(1 - a.sp), F.y(a.se), 15, t.card, t.ink); P.text(g, F.x(0.97), F.y(0.06), 'AUC = ' + SA.fmt(r.auc, 3), { 'text-anchor': 'end', fill: t.c1, 'font-weight': 700, 'font-size': 14 }); }
  }
  function drawPR() {
    var P = SA.plot, F = P.frame(R.fig[2], { W: 480, H: 400, x: [0, 1], y: [0, 1], xTicks: 5, xlabel: T('sensibilità (recall)', 'sensitivity (recall)'), ylabel: T('precisione', 'precision'), label: T('Curva precisione–sensibilità', 'Precision–recall curve') }), t = F.t, g = F.g, r = roc(), Phi = SA.sf.pnorm;
    P.svg('line', { x1: F.x(0), x2: F.x(1), y1: F.y(S.prev), y2: F.y(S.prev), stroke: t.ink_3, 'stroke-dasharray': '3 4' }, g); P.text(g, F.x(0.02), F.y(S.prev) + (S.prev > 0.12 ? 15 : -6), T('a caso: prevalenza', 'at random: prevalence'), { fill: t.ink_3, 'font-size': 11.5 });
    P.curve(F, function (s) { var fp = Phi(SA.qnorm(s) - S.d); return S.prev * s / (S.prev * s + (1 - S.prev) * fp); }, 0.002, 0.999, { stroke: t.c_theory, 'stroke-width': 1.8 });
    if (S.np) { P.svg('path', { d: P.path(r.pr.map(function (p) { return [F.x(p[0]), F.y(p[1])]; })), fill: 'none', stroke: t.c3, 'stroke-width': 2.2 }, g); var a = at(S.thr); if (isFinite(a.ppv)) P.marker(g, 'circle', F.x(a.se), F.y(a.ppv), 15, t.card, t.ink); }
  }
  function drawCal() {
    var P = SA.plot, F = P.frame(R.fig[3], { W: 480, H: 400, x: [0, 1], y: [0, 1], xTicks: 5, xlabel: T('probabilità dichiarata', 'stated probability'), ylabel: T('frequenza osservata', 'observed frequency'), label: T('Diagramma di affidabilità', 'Reliability diagram') }), t = F.t, g = F.g, n = new Array(CB).fill(0), y = new Array(CB).fill(0), sp = new Array(CB).fill(0), c = CAL[S.cal], i;
    for (i = 0; i < S.k; i++) { var j = Math.min(CB - 1, Math.floor(S.p[i] * CB)); n[j]++; y[j] += S.y[i]; sp[j] += S.p[i]; }
    P.svg('line', { x1: F.x(0), y1: F.y(0), x2: F.x(1), y2: F.y(1), stroke: t.ink_3, 'stroke-dasharray': '3 4' }, g);
    P.curve(F, function (p) { return expit((logit(p) - c.a) / c.b); }, 0.001, 0.999, { stroke: t.c_theory, 'stroke-width': 1.8 });
    n.forEach(function (m, k) { if (!m) return; var f = y[k] / m, z = 1.96, dn = 1 + z * z / m, mid = (f + z * z / 2 / m) / dn, hw = z * Math.sqrt(f * (1 - f) / m + z * z / 4 / m / m) / dn, x = F.x(sp[k] / m); // intervallo di Wilson
      P.svg('line', { x1: x, x2: x, y1: F.y(Math.max(0, mid - hw)), y2: F.y(Math.min(1, mid + hw)), stroke: t.c2, 'stroke-width': 1.8 }, g); P.marker(g, 'circle', x, F.y(f), 7 + 9 * Math.sqrt(m / S.k), t.c2, t.card); });
  }
  function legends() {
    var t = SA.theme();
    K.legend(R.leg[0], [K.block(t.accent, T('classe 1 (sopra)', 'class 1 (above)'), 0.6), K.block(t.c1, T('classe 0 (sotto)', 'class 0 (below)'), 0.6), el('span.muted', T('trascina la soglia', 'drag the threshold'))]);
    K.legend(R.leg[1], [K.swatch(t.c1, null, null, T('dati', 'data')), K.swatch(t.c_theory, null, null, T('popolazione', 'population')), el('span.muted', T('cerchio: soglia corrente', 'circle: current threshold'))]);
    K.legend(R.leg[2], [K.swatch(t.c3, null, null, T('dati', 'data')), K.swatch(t.c_theory, null, null, T('popolazione', 'population'))]);
    K.legend(R.leg[3], [K.swatch(t.c2, null, 'circle', T('dieci classi ± intervallo di Wilson', 'ten bins ± Wilson interval')), K.swatch(t.ink_3, '3 4', null, T('calibrazione perfetta', 'perfect calibration'))]);
  }
  function updateTable() {
    var f = SA.fmt, a = at(S.thr), q = pop(S.thr), r = roc(), rc = recal(), c = CAL[S.cal], z = 1.96, pr = function (p, n) { return n && isFinite(p) ? f(p, 3) + ' ± ' + f(z * Math.sqrt(p * (1 - p) / n), 3) : '—'; };
    R.tbody.innerHTML = '';
    R.tbody.append(K.row([T('Sensibilità alla soglia', 'Sensitivity at the threshold'), f(q.se, 3), pr(a.se, S.np)], 'exact'), K.row([T('Specificità alla soglia', 'Specificity at the threshold'), f(1 - q.fp, 3), pr(a.sp, S.k - S.np)], 'exact'),
      K.row([T('Precisione alla soglia', 'Precision at the threshold'), f(q.ppv, 3), pr(a.ppv, a.tp + a.fp)], 'exact'), K.row([T('Accuratezza alla soglia', 'Accuracy at the threshold'), f(q.acc, 3), pr(a.acc, S.k)], 'exact'),
      K.row([T('AUC (area sotto la ROC)', 'AUC (area under the ROC curve)'), f(SA.sf.pnorm(S.d / Math.SQRT2), 3), isFinite(r.auc) ? f(r.auc, 3) + (isFinite(r.se) ? ' ± ' + f(z * r.se, 3) : '') : '—'], 'exact'),
      K.row([T('Punteggio di Brier', 'Brier score'), f(brierPop(), 3), S.k ? f(brier(), 3) : '—'], 'exact'),
      K.row([T('Pendenza di calibrazione (1 = calibrato)', 'Calibration slope (1 = calibrated)'), f(1 / c.b, 3), rc ? f(rc.b, 3) + ' ± ' + f(z * rc.se, 3) : '—'], 'exact'));
    var ts = 1 / (1 + S.cost), b = at(ts); R.kpi.innerHTML = '';
    R.kpi.append(K.kpi(a.tp + ' · ' + a.fp + ' · ' + a.fn + ' · ' + a.tn, T('veri positivi · falsi positivi · falsi negativi · veri negativi', 'true positives · false positives · false negatives · true negatives'), true),
      K.kpi(f(a.cost, 3), T('costo medio per caso alla soglia corrente', 'average cost per case at the current threshold')), K.kpi(f(ts, 2), T('soglia ottima se le probabilità sono calibrate: 1 / (1 + costo)', 'best threshold if probabilities are calibrated: 1 / (1 + cost)')), K.kpi(f(b.cost, 3), T('costo medio per caso a quella soglia', 'average cost per case at that threshold')));
    if (updPred) updPred();
  }
  function buildPrediction() {
    updPred = K.predict(R.pred, { id: '24', get: function () { return S.pred; }, set: function (v) { S.pred = v; },
      question: T('Un modello rende tutte le sue probabilità più estreme, senza cambiare l’ordine dei casi. Che cosa succede all’AUC?', 'A model makes all its probabilities more extreme without changing the order of the cases. What happens to the AUC?'),
      options: [['down', T('Peggiora', 'It gets worse')], ['same', T('Resta identica', 'It stays the same')], ['up', T('Migliora', 'It improves')]],
      feedback: function (v) { return { ok: v === 'same', text: T('L’AUC dipende solo dall’ordine: è la probabilità che un caso della classe 1 riceva un punteggio più alto di uno della classe 0. Un modello può ordinare bene e dichiarare probabilità sbagliate: scegli «Troppo estreme» e confronta ROC e calibrazione.', 'The AUC depends only on the ordering: it is the probability that a class 1 case scores higher than a class 0 case. A model can rank well and still state wrong probabilities: choose “Overconfident” and compare the ROC curve with calibration.') }; } });
  }
  function interpretation() {
    R.interp.innerHTML = '<p>Un classificatore probabilistico va giudicato su due qualità diverse. La <strong>discriminazione</strong> (ROC, AUC) chiede se i casi della classe 1 ricevono punteggi più alti. La <strong>calibrazione</strong> chiede se, fra i casi a cui il modello assegna 0,7, circa il 70% appartiene davvero alla classe 1.</p>' +
      '<p>' + (S.cal === 'ok' ? 'Qui le probabilità sono calibrate: i punti del diagramma oscillano attorno alla diagonale per puro errore campionario.' : 'Qui l’ordine dei casi è lo stesso di un modello perfetto, quindi ROC e AUC non cambiano; ma le probabilità sono distorte e la curva di calibrazione lascia la diagonale.') + '</p>' +
      '<p>La <strong>soglia</strong> non è una proprietà del modello: è una decisione. Se un falso negativo costa quanto ' + S.cost + (S.cost === 1 ? ' falso positivo' : ' falsi positivi') + ' e le probabilità sono calibrate, il costo atteso è minimo con soglia 1/(1 + ' + S.cost + ') = ' + SA.fmt(1 / (1 + S.cost), 2) + '. Se non sono calibrate, quella soglia è sbagliata.</p>' +
      '<p class="muted">Sensibilità e specificità non dipendono dalla prevalenza; la precisione sì. Con una classe rara un’AUC alta può accompagnarsi a molti falsi allarmi, e l’accuratezza premia chi risponde sempre «no».</p>';
  }
  function codeR() {
    var c = CAL[S.cal];
    return K.rHead(SA.findLab('roc').lab.num, 'ROC, soglie e calibrazione').concat(['set.seed(' + S.seed + ')', 'n <- ' + S.n + '; prevalenza <- ' + S.prev + '; d <- ' + S.d + '; soglia <- ' + S.thr + '; costo_fn <- ' + S.cost, '',
      '# Classe, poi predittore X ~ N(d * y, 1): due uniformi per caso', 'u <- matrix(runif(2 * n), ncol = 2, byrow = TRUE)', 'y <- as.integer(u[, 1] < prevalenza); x <- d * y + qnorm(u[, 2])',
      'logit_vero <- qlogis(prevalenza) + d * x - d^2 / 2          # teorema di Bayes', 'p <- plogis(' + c.a + ' + ' + c.b + ' * logit_vero)                    # probabilità dichiarata', 'dati <- tibble(y, p)', '',
      'alla_soglia <- function(t) dati |> summarise(sensibilita = mean(p[y == 1] >= t), specificita = mean(p[y == 0] < t), precisione = mean(y[p >= t]), accuratezza = mean((p >= t) == y),', '  costo = mean(costo_fn * (y == 1 & p < t) + (y == 0 & p >= t)))', 'metriche <- alla_soglia(soglia)', 'metriche', 'alla_soglia(1 / (1 + costo_fn))   # soglia ottima se p è calibrata', '',
      '# AUC come quota di coppie ordinate bene, errore standard di DeLong', 'p1 <- p[y == 1]; p0 <- p[y == 0]', 'v1 <- map_dbl(p1, \\(s) mean(p0 < s) + mean(p0 == s) / 2); v0 <- map_dbl(p0, \\(s) mean(p1 > s) + mean(p1 == s) / 2)',
      'auc <- mean(v1); es_auc <- sqrt(var(v1) / length(p1) + var(v0) / length(p0))', 'c(AUC = auc, basso = auc - 1.96 * es_auc, alto = auc + 1.96 * es_auc, teorica = pnorm(d / sqrt(2)))', '',
      '# Calibrazione: Brier e ricalibrazione logistica', 'brier <- mean((p - y)^2)', 'ricalibra <- glm(y ~ qlogis(p), family = binomial)', 'c(brier = brier, intercetta = coef(ricalibra)[[1]], pendenza = coef(ricalibra)[[2]])', ''],
      K.R_THEME, ['curva <- dati |> arrange(desc(p)) |> mutate(vp = cumsum(y) / sum(y), fp = cumsum(1 - y) / sum(1 - y), precisione = cumsum(y) / row_number())', 'ggplot(curva, aes(fp, vp)) + geom_step(colour = "#0072B2", linewidth = 0.9) + geom_abline(linetype = "dashed") + coord_equal() +', '  labs(title = "Curva ROC", x = "1 - specificità", y = "sensibilità") + theme_statatlas()',
      'ggplot(curva, aes(vp, precisione)) + geom_line(colour = "#009E73") + geom_hline(yintercept = prevalenza, linetype = "dashed") + ylim(0, 1) + labs(x = "sensibilità", y = "precisione") + theme_statatlas()', '',
      'dati |> mutate(classe = pmin(floor(p * 10), 9)) |> summarise(p_medio = mean(p), frequenza = mean(y), n = n(), .by = classe) |>', '  ggplot(aes(p_medio, frequenza, size = n)) + geom_abline(linetype = "dashed") + geom_point(colour = "#D55E00") + coord_equal(xlim = c(0, 1), ylim = c(0, 1)) +', '  labs(title = "Diagramma di affidabilità", x = "probabilità dichiarata", y = "frequenza osservata") + theme_statatlas()', '']).join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: '<h3>Dalla probabilità alla decisione</h3><p>Fissata una soglia t, il modello dice «classe 1» se p ≥ t. Alzando t diminuiscono i falsi positivi e aumentano i falsi negativi. La curva ROC mostra tutte le soglie insieme.</p>' +
      '<div class="eq" data-tex="\\text{sensibilità} = \\frac{VP}{VP + FN} \\qquad \\text{specificità} = \\frac{VN}{VN + FP} \\qquad \\text{precisione} = \\frac{VP}{VP + FP}"></div>' +
      '<h3>Calibrazione</h3><p>Si raggruppano i casi per probabilità dichiarata e si confronta con la frequenza osservata. Il punteggio di Brier, media di (p − y)², risente sia dell’ordine sia della calibrazione.</p>' +
      '<div class="callout warn">La soglia 0,5 non è una regola: è giusta solo se i due errori costano uguale e le probabilità sono calibrate. Si sceglie su dati diversi da quelli usati per valutare il modello.</div>' }); },
    adv: function () { return el('div.prose', { html: '<h3>AUC e statistica di Mann–Whitney</h3><div class="eq" data-tex="\\mathrm{AUC} = P(p_1 &gt; p_0) + \\tfrac{1}{2} P(p_1 = p_0)"></div><p>È invariante per trasformazioni crescenti del punteggio e non dipende dalla prevalenza. Nel modello binormale con varianze uguali vale Φ(d/√2). La varianza di DeLong usa le componenti strutturali di una U-statistica.</p>' +
      '<h3>Soglia ottima</h3><p>Con costo c per un falso negativo e 1 per un falso positivo, si decide 1 se c·q ≥ 1 − q, cioè q ≥ 1/(1 + c), dove q è la probabilità vera. La regola vale per ogni caso, qualunque sia la prevalenza, perché q la contiene già.</p>' +
      '<h3>Scomposizione di Brier</h3><div class="eq" data-tex="\\E[(p - Y)^2] = \\E[(p - q)^2] + \\E[q(1 - q)], \\quad q = P(Y = 1 \\mid X)"></div><p>Il primo addendo è l’errore del modello, il secondo è incertezza irriducibile. Brier e log-loss sono regole di punteggio proprie: in media sono minime quando p = q.</p>' +
      '<h3>Ricalibrare</h3><p>La ricalibrazione logistica (Platt) stima intercetta e pendenza di logit(y) su logit(p) su dati nuovi: una pendenza minore di 1 indica probabilità troppo estreme, tipiche del sovradattamento. Non cambia l’AUC.</p>' }); }
  };

  function setThr(t) { S.thr = Math.max(0.02, Math.min(0.98, Math.round(t * 100) / 100)); if (R.thr) { R.thr.input.value = S.thr; R.thr.output.textContent = SA.fmt(S.thr, 2); } drawScores(); drawRoc(); drawPR(); }
  function bindDrag() {
    var f = R.fig[0], go = function (ev) { var s = f.querySelector('svg'); if (!s || !s.getScreenCTM || !s.getScreenCTM()) return; var p = s.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; setThr(frameA.x.invert(p.matrixTransform(s.getScreenCTM().inverse()).x)); };
    f.addEventListener('pointerdown', function (ev) { drag = true; f.setPointerCapture(ev.pointerId); go(ev); });
    f.addEventListener('pointermove', SA.ui.perFrame(function (ev) { if (drag) go(ev); }));
    var end = function () { if (!drag) return; drag = false; if (R.thr) R.thr.input.dispatchEvent(new Event('change', { bubbles: true })); };
    f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
  }
  function restart() { run.stop(); S = newState(S); legends(); interpretation(); R.code.refresh(); render(true); run.refresh(); buildPrediction(); }
  function render(full) { [drawScores, drawRoc, drawPR, drawCal].forEach(function (fn, i) { SA.plot.live(R.fig[i], full, fn); }); if (full || run.due('tbl', 250)) updateTable(); }
  function st() { return S; }
  function buildControls() {
    var c = Object.keys(CAL), dec = function (v) { return T(String(v).replace('.', ','), String(v)); }; R.ctrl.innerHTML = '';
    R.thr = SA.ui.slider('Soglia', { min: 0.02, max: 0.98, step: 0.01, value: S.thr, format: function (v) { return SA.fmt(v, 2); }, oninput: setThr, onchange: function (v) { setThr(v); R.code.refresh(); updateTable(); drawCal(); } });
    R.ctrl.append(R.thr, K.select('Probabilità dichiarate', st, 'cal', c, restart, c.map(function (k) { return T(CAL[k].it, CAL[k].en); })),
      K.pair(K.select('Prevalenza', st, 'prev', [0.02, 0.1, 0.3, 0.5], restart, [0.02, 0.1, 0.3, 0.5].map(dec)), K.select('Separazione d', st, 'd', [0.5, 1, 1.5, 2.5], restart, [0.5, 1, 1.5, 2.5].map(dec))),
      K.select('Costo di un falso negativo (in falsi positivi)', st, 'cost', [1, 2, 5, 10], function () { interpretation(); R.code.refresh(); updateTable(); }), K.pair(K.select('Casi n', st, 'n', [100, 500, 2000], restart), K.seedField(st, restart)));
    run.controls('Un caso').forEach(function (n) { R.ctrl.appendChild(n); });
  }
  SA.registerLab('roc', {
    challengeEvidence: function () { return { label: 'Precisione alla soglia', value: S && S.k ? at(S.thr).ppv : NaN, bounds: [0, 1] }; },
    mount: function (page, info) {
      el = SA.ui.el; S = newState(S); updPred = null;
      run = SA.ui.runner({ count: function () { return [S.k, S.n, 'casi']; }, step: step, render: render, done: function () { return S.k >= S.n; }, progress: function () { return S.k / S.n; }, reset: function () { S = newState(S); } });
      R = K.mount(page, info, { title: 'ROC, soglie e calibrazione', theory: THEORY, codeR: codeR,
        lede: 'Un buon modello ordina bene i casi e dichiara probabilità oneste. Sono due qualità diverse, e nessuna delle due decide la soglia al posto tuo.',
        question: 'Come si giudica un modello che restituisce una probabilità, e dove si mette la soglia?', experiment: T('Casi nuovi, uno alla volta', 'New cases, one at a time'),
        figures: [T('Punteggi e soglia', 'Scores and threshold'), T('Curva ROC', 'ROC curve'), T('Precisione e sensibilità', 'Precision and recall'), T('Calibrazione', 'Calibration')],
        columns: [T('Misura', 'Measure'), T('Popolazione', 'Population'), T('Casi osservati ± 1,96 e.s.', 'Observed cases ± 1.96 s.e.'), T('Natura', 'Status')],
        csv: [['Dati CSV', function () { return 'statatlas_lab24_seed' + S.seed + '.csv'; }, function () { return [['y', 'probabilita', 'probabilita_vera']].concat(S.y.map(function (y, i) { return [y, S.p[i], expit(S.q[i])]; })); }]],
        png: function () { return ['statatlas_lab24.png', T('ROC, soglie e calibrazione', 'ROC, thresholds and calibration'), T(CAL[S.cal].it, CAL[S.cal].en) + ' · n = ' + S.k + ' · seed ' + S.seed]; },
        deeper: T('Mann–Whitney, soglia ottima, scomposizione di Brier (livello avanzato)', 'Mann–Whitney, optimal threshold, Brier decomposition (advanced level)'),
        rTitle: T('Stessi casi, stesse curve', 'Same cases, same curves'), rNote: T('Richiede R ≥ 4.1 e tidyverse.', 'Requires R ≥ 4.1 and tidyverse.'), rFile: 'statatlas_lab24_roc.R' });
      buildControls(); buildPrediction(); legends(); interpretation(); bindDrag(); render(true); run.refresh();
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { run.stop(); document.removeEventListener('keydown', run.key); },
    redraw: function () { legends(); render(true); }
  });
})();
