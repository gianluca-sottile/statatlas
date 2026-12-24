/* StatAtlas · Lab 01 — Descrivere i dati: media, mediana, quartili, istogramma e boxplot */
(function () {
  var K = SA.labKit, T = K.t, el, S, R, run, updPred, drag = null, frameA = null;
  var ST = SA.stat, JUMP = 100;
  var MIX = function (p) { var F = function (q) { return 0.5 * SA.sf.pnorm((q - 35) / 5) + 0.5 * SA.sf.pnorm((q - 65) / 5); }, a = 0, b = 100; for (var i = 0; i < 60; i++) { var m = (a + b) / 2; if (F(m) < p) a = m; else b = m; } return (a + b) / 2; };
  /* quattro forme con la stessa media di popolazione (50); una uniforme per valore (due per il miscuglio) */
  var LAW = {
    norm: { it: 'Simmetrica (normale)', en: 'Symmetric (normal)', x: [10, 90], med: 50, sd: 10, iqr: 20 * SA.qnorm(0.75), skew: 0,
      gen: function (g) { return 50 + 10 * SA.qnorm(g.unif()); }, f: function (x) { return SA.dens.norm(x, 50, 10); }, r: '50 + 10 * qnorm(runif(n))' },
    exp: { it: 'Asimmetrica a destra', en: 'Right-skewed', x: [20, 140], med: 30 + 20 * Math.LN2, sd: 20, iqr: 20 * Math.log(3), skew: 2,
      gen: function (g) { return 30 - 20 * Math.log1p(-g.unif()); }, f: function (x) { return x < 30 ? 0 : Math.exp(-(x - 30) / 20) / 20; }, r: '30 + qexp(runif(n), rate = 1 / 20)' },
    mix: { it: 'Due gruppi (bimodale)', en: 'Two groups (bimodal)', x: [10, 90], med: 50, sd: Math.sqrt(250), iqr: MIX(0.75) - MIX(0.25), skew: 0,
      gen: function (g) { var c = g.unif() < 0.5 ? 35 : 65; return c + 5 * SA.qnorm(g.unif()); }, f: function (x) { return 0.5 * SA.dens.norm(x, 35, 5) + 0.5 * SA.dens.norm(x, 65, 5); },
      r: 'NULL', r2: ['u <- matrix(runif(2 * n), ncol = 2, byrow = TRUE)   # gruppo, poi valore', 'x <- ifelse(u[, 1] < 0.5, 35, 65) + 5 * qnorm(u[, 2])'] },
    unif: { it: 'Uniforme', en: 'Uniform', x: [10, 90], med: 50, sd: 60 / Math.sqrt(12), iqr: 30, skew: 0,
      gen: function (g) { return 20 + 60 * g.unif(); }, f: function (x) { return x < 20 || x > 80 ? 0 : 1 / 60; }, r: 'runif(n, 20, 80)' }
  };
  var RULES = ['sturges', 'scott', 'fd', 5, 40];
  function L() { return LAW[S.law]; }

  function newState(prev) {
    var s = { law: 'norm', n: 50, out: 0, rule: 'fd', seed: 12, pred: null };
    if (prev) for (var k in s) if (prev[k] !== undefined) s[k] = prev[k];
    var g = new SA.RRNG(s.seed), law = LAW[s.law]; s.data = [];
    for (var i = 0; i < s.n; i++) s.data.push(law.gen(g));
    for (i = s.n - s.out; i < s.n; i++) s.data[i] += JUMP; // errori di registrazione: ultime osservazioni spostate di +100
    s.x = []; s.path = []; s.manual = false; s.k = 0; s.xr = [law.x[0], s.out ? law.x[1] + JUMP : law.x[1]];
    s.data.forEach(function (v) { s.xr[0] = Math.min(s.xr[0], Math.floor(v - 3)); s.xr[1] = Math.max(s.xr[1], Math.ceil(v + 3)); });
    for (i = 0; i < 5; i++) push(s);
    return s;
  }
  function push(s) { s.x.push(s.data[s.k]); s.k++; s.path.push([s.x.length, ST.mean(s.x), ST.median(s.x)]); }
  function step() { if (S.k >= S.n) return false; push(S); return true; }

  /* cinque numeri (quantili di tipo 7, come in R), baffi di Tukey, asimmetria */
  function describe(x) {
    var s = ST.sorted(x), n = s.length, q = function (p) { return ST.quantile(s, p, true); };
    var d = { n: n, mean: ST.mean(s), med: q(0.5), q1: q(0.25), q3: q(0.75), min: s[0], max: s[n - 1], sd: ST.sd(s) };
    d.iqr = d.q3 - d.q1; var lo = d.q1 - 1.5 * d.iqr, hi = d.q3 + 1.5 * d.iqr;
    d.w1 = d.q1; d.w2 = d.q3; d.out = [];
    for (var i = 0; i < n; i++) if (s[i] >= lo) { d.w1 = Math.min(d.q1, s[i]); break; }
    for (i = n - 1; i >= 0; i--) if (s[i] <= hi) { d.w2 = Math.max(d.q3, s[i]); break; }
    var m2 = 0, m3 = 0, dev = [];
    for (i = 0; i < n; i++) { var e = s[i] - d.mean; m2 += e * e / n; m3 += e * e * e / n; dev.push(Math.abs(s[i] - d.med)); if (s[i] < lo || s[i] > hi) d.out.push(s[i]); }
    d.skew = m2 > 0 ? m3 / Math.pow(m2, 1.5) : NaN; d.mad = 1.4826 * ST.median(dev);
    return d;
  }
  function classes(x, d) {
    var r = d.max - d.min, n = x.length, h; if (!(r > 0)) return 1;
    if (typeof S.rule === 'number') return S.rule;
    if (S.rule === 'sturges') return Math.ceil(Math.log2(n) + 1);
    h = S.rule === 'scott' ? 3.5 * d.sd * Math.pow(n, -1 / 3) : 2 * d.iqr * Math.pow(n, -1 / 3);
    return h > 0 ? Math.min(200, Math.ceil(r / h)) : 1;
  }

  /* ---------- grafici ---------- */
  function box(F, d, yc, hh, color) {
    var P = SA.plot, t = F.t, g = F.g, y = F.y(yc), h = Math.abs(F.y(yc + hh) - F.y(yc)), ln = function (a, b, c, e, w) { P.svg('line', { x1: a, y1: b, x2: c, y2: e, stroke: color, 'stroke-width': w || 1.6 }, g); };
    ln(F.x(d.w1), y, F.x(d.q1), y); ln(F.x(d.q3), y, F.x(d.w2), y); ln(F.x(d.w1), y - h / 2, F.x(d.w1), y + h / 2); ln(F.x(d.w2), y - h / 2, F.x(d.w2), y + h / 2);
    P.svg('rect', { x: F.x(d.q1), y: y - h, width: Math.max(1, F.x(d.q3) - F.x(d.q1)), height: 2 * h, fill: color, 'fill-opacity': 0.16, stroke: color, 'stroke-width': 1.6 }, g);
    ln(F.x(d.med), y - h, F.x(d.med), y + h, 3.4);
    if (d.out && d.out.length) P.dots(g, d.out.map(function (v) { return [F.x(v), y]; }), 3, t.accent);
  }
  function jit(i) { return (i * 0.61803398875) % 1; }
  function drawPoints() {
    var P = SA.plot, d = describe(S.x), F = frameA = P.frame(R.fig[0], { W: 720, H: 300, x: S.xr, y: [0, 1], yTicks: false, xlabel: T('valore osservato', 'observed value'), label: T('Osservazioni, media, mediana e boxplot', 'Observations, mean, median and boxplot') });
    var t = F.t, g = F.g, yb = F.y(0);
    F.root.style.touchAction = 'pan-y'; F.root.style.cursor = 'crosshair';
    P.svg('line', { x1: F.x(d.med), x2: F.x(d.med), y1: F.y(0.97), y2: yb, stroke: t.c1, 'stroke-width': 1.4, 'stroke-dasharray': '6 4' }, g);
    P.svg('line', { x1: F.x(d.mean), x2: F.x(d.mean), y1: F.y(0.97), y2: yb, stroke: t.accent, 'stroke-width': 1.4 }, g);
    S.x.forEach(function (v, i) {
      P.svg('circle', { cx: F.x(v), cy: F.y(0.5 + 0.42 * jit(i)), r: S.x.length > 120 ? 4.5 : 6, fill: t.c1, 'fill-opacity': 0.4, stroke: t.c1, 'stroke-width': 1, 'data-i': i, style: 'cursor:grab' }, g);
    });
    box(F, d, 0.24, 0.1, t.c1);
    P.marker(g, 'tri', F.x(d.mean), yb - 8, 15, t.accent);
    var side = d.mean >= d.med ? 1 : -1;
    P.text(g, F.x(d.mean) + 6 * side, F.m.t + 8, T('media ', 'mean ') + SA.fmt(d.mean, 1), { 'text-anchor': side > 0 ? 'start' : 'end', fill: t.accent, 'font-size': 12, 'font-weight': 600 });
    P.text(g, F.x(d.med) - 6 * side, F.m.t + 8, T('mediana ', 'median ') + SA.fmt(d.med, 1), { 'text-anchor': side > 0 ? 'end' : 'start', fill: t.c1, 'font-size': 12, 'font-weight': 600 });
  }
  function drawPath() {
    var P = SA.plot, lo = Infinity, hi = -Infinity; S.path.forEach(function (p) { lo = Math.min(lo, p[1], p[2]); hi = Math.max(hi, p[1], p[2]); });
    lo = Math.min(lo, L().med) - 2; hi = Math.max(hi, 50) + 2;
    var F = P.frame(R.fig[1], { W: 720, H: 250, x: [0, S.n], y: [Math.floor(lo), Math.ceil(hi)], xlabel: T('osservazioni raccolte', 'observations collected'), ylabel: T('valore', 'value'), label: T('Media e mediana al crescere dei dati', 'Mean and median as data accumulate') }), t = F.t;
    [[50, t.accent], [L().med, t.c1]].forEach(function (q) { P.svg('line', { x1: F.x(0), x2: F.x(S.n), y1: F.y(q[0]), y2: F.y(q[0]), stroke: q[1], 'stroke-dasharray': '2 4', 'stroke-width': 1.2 }, F.g); });
    P.svg('path', { d: P.path(S.path.map(function (p) { return [F.x(p[0]), F.y(p[2])]; })), fill: 'none', stroke: t.c1, 'stroke-width': 2, 'stroke-dasharray': '6 3' }, F.g);
    P.svg('path', { d: P.path(S.path.map(function (p) { return [F.x(p[0]), F.y(p[1])]; })), fill: 'none', stroke: t.accent, 'stroke-width': 2.2 }, F.g);
  }
  function drawHist() {
    var P = SA.plot, d = describe(S.x), k = classes(S.x, d), c = new Array(k).fill(0), w = (d.max - d.min) / k || 1, top = 0, j;
    S.x.forEach(function (v) { c[Math.min(k - 1, Math.max(0, Math.ceil((v - d.min) / w) - 1))]++; }); // classi (a, b], la prima chiusa: come hist() in R
    for (j = 0; j < k; j++) top = Math.max(top, c[j] / (S.x.length * w));
    for (j = 0; j <= 100; j++) top = Math.max(top, L().f(S.xr[0] + (S.xr[1] - S.xr[0]) * j / 100));
    var F = P.frame(R.fig[2], { W: 720, H: 250, x: S.xr, y: [0, +(1.12 * top).toPrecision(2)], xlabel: T('valore osservato', 'observed value'), ylabel: T('densità', 'density'), label: T('Istogramma e legge generatrice', 'Histogram and generating law') }), t = F.t;
    for (j = 0; j < k; j++) if (c[j]) {
      var a = d.min + j * w, h = c[j] / (S.x.length * w);
      P.svg('rect', { x: F.x(a), y: F.y(h), width: Math.max(1, F.x(a + w) - F.x(a)), height: F.y(0) - F.y(h), fill: t.c1, 'fill-opacity': 0.22, stroke: t.c1, 'stroke-width': 1 }, F.g);
    }
    P.curve(F, L().f, S.xr[0], S.xr[1], { stroke: t.c_theory, 'stroke-width': 1.8 });
    P.text(F.g, F.W - F.m.r - 6, F.m.t + 12, k + (k === 1 ? T(' classe', ' bin') : T(' classi', ' bins')), { 'text-anchor': 'end', fill: t.ink_3, 'font-size': 12 });
  }
  /* tre insiemi di 101 valori con gli stessi cinque numeri dei dati correnti: gli indici 0, 25, 50, 75, 100 sono esattamente i
   * quantili di tipo 7, quindi il boxplot è identico per costruzione; cambia solo come si dispongono i valori fra i quartili */
  function twins(d) {
    var q = [d.w1, d.q1, d.med, d.q3, d.w2], left = function (u) { return u * u * u; }, right = function (u) { return 1 - Math.pow(1 - u, 3); }, flat = function (u) { return u; };
    return [[T('sparsi in modo regolare', 'evenly spread'), [flat, flat, flat, flat]], [T('due gruppi', 'two groups'), [right, left, right, left]], [T('addensati sulla mediana', 'packed around the median'), [right, right, left, left]]].map(function (s) {
      var x = []; for (var i = 0; i < 100; i++) { var a = Math.floor(i / 25), u = (i - 25 * a) / 25; x.push(q[a] + (q[a + 1] - q[a]) * s[1][a](u)); } x.push(q[4]);
      return { name: s[0], x: x };
    });
  }
  function drawTwins() {
    var P = SA.plot, d = describe(S.x), sets = twins(d), F = P.frame(R.fig[3], { W: 720, H: 300, x: S.xr, y: [0, 4], yTicks: false, xlabel: T('valore', 'value'), label: T('Tre insiemi diversi con lo stesso boxplot', 'Three different data sets with the same boxplot') }), t = F.t, cols = [t.c1, t.c2, t.c3];
    box(F, { w1: d.w1, q1: d.q1, med: d.med, q3: d.q3, w2: d.w2 }, 3.5, 0.2, t.ink);
    sets.forEach(function (s, k) {
      var B = 24, c = new Array(B).fill(0), w = (d.w2 - d.w1) / B || 1, y0 = 2.2 - k * 1.08, mx = 0;
      s.x.forEach(function (v) { c[Math.min(B - 1, Math.floor((v - d.w1) / w))]++; }); mx = Math.max.apply(null, c);
      c.forEach(function (n, j) { if (n) P.svg('rect', { x: F.x(d.w1 + j * w), y: F.y(y0 + 0.58 * n / mx), width: Math.max(1, F.x(d.w1 + w) - F.x(d.w1)), height: F.y(y0) - F.y(y0 + 0.58 * n / mx), fill: cols[k], 'fill-opacity': 0.4, stroke: cols[k], 'stroke-width': 0.8 }, F.g); });
      P.svg('line', { x1: F.x(S.xr[0]), x2: F.x(S.xr[1]), y1: F.y(y0), y2: F.y(y0), stroke: t.rule_2 }, F.g);
      P.text(F.g, F.W - F.m.r - 4, F.y(y0 + 0.74), s.name + T(' · media ', ' · mean ') + SA.fmt(ST.mean(s.x), 1), { 'text-anchor': 'end', fill: cols[k], 'font-size': 12, 'font-weight': 600 });
    });
  }
  function legends() {
    var t = SA.theme();
    K.legend(R.leg[0], [K.swatch(t.accent, null, 'tri', T('media: punto di equilibrio', 'mean: balance point')), K.swatch(t.c1, '6 4', null, T('mediana', 'median')), el('span.muted', T('trascina i punti', 'drag the points'))]);
    K.legend(R.leg[1], [K.swatch(t.accent, null, null, T('media', 'mean')), K.swatch(t.c1, '6 3', null, T('mediana', 'median')), el('span.muted', T('linee sottili: popolazione', 'thin lines: population'))]);
    K.legend(R.leg[2], [K.block(t.c1, T('dati', 'data'), 0.4), K.swatch(t.c_theory, null, null, T('legge generatrice', 'generating law'))]);
    K.legend(R.leg[3], [el('span.muted', T('stessi minimo, quartili, mediana e massimo', 'same minimum, quartiles, median and maximum'))]);
  }

  /* ---------- trascinamento ---------- */
  function toValue(ev) {
    var svg = R.fig[0].querySelector('svg'); if (!svg || !svg.getScreenCTM || !svg.getScreenCTM()) return null;
    var p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
    return clamp(frameA.x.invert(p.matrixTransform(svg.getScreenCTM().inverse()).x));
  }
  function clamp(v) { return Math.max(S.xr[0], Math.min(S.xr[1], v)); }
  function move(i, v) { S.x[i] = clamp(v); S.manual = true; }
  function bindDrag() {
    var f = R.fig[0];
    f.addEventListener('pointerdown', function (ev) {
      var c = ev.target.closest && ev.target.closest('circle[data-i]'); if (!c) return;
      run.stop(); drag = +c.getAttribute('data-i'); f.setPointerCapture(ev.pointerId); ev.preventDefault();
    });
    f.addEventListener('pointermove', SA.ui.perFrame(function (ev) { if (drag == null) return; var v = toValue(ev); if (v == null) return; move(drag, v); drawPoints(); drawHist(); drawTwins(); }));
    var end = function () { if (drag != null) { drag = null; render(true); } };
    f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
    SA.ui.keyPoints(f, { label: 'Osservazioni, modificabili da tastiera', labelEn: 'Observations, editable from the keyboard', step: [1, 0],
      count: function () { return S.x.length; }, get: function (i) { return [S.x[i], 0]; }, at: function (i) { return [frameA.x(S.x[i]), frameA.y(0.5 + 0.42 * jit(i))]; },
      set: function (i, q) { run.stop(); move(i, q[0]); render(true); } });
  }

  /* ---------- tabella e testi ---------- */
  function updateTable() {
    var d = describe(S.x), f = SA.fmt, w = L(), clean = [], i;
    for (i = 0; i < S.k; i++) clean.push(i >= S.n - S.out ? S.data[i] - JUMP : S.data[i]);
    var hit = S.k > S.n - S.out;
    R.tbody.innerHTML = '';
    R.tbody.append(
      K.row([T('Media', 'Mean'), f(50, 2), f(d.mean, 2)], 'exact'),
      K.row([T('Mediana', 'Median'), f(w.med, 2), f(d.med, 2)], 'exact'),
      K.row([T('Deviazione standard', 'Standard deviation'), f(w.sd, 2), f(d.sd, 2)], 'exact'),
      K.row([T('Differenza interquartile Q₃ − Q₁', 'Interquartile range Q₃ − Q₁'), f(w.iqr, 2), f(d.iqr, 2)], 'exact'),
      K.row([T('Asimmetria (terzo momento standardizzato)', 'Skewness (standardized third moment)'), f(w.skew, 2), f(d.skew, 2)], 'exact'));
    R.kpi.innerHTML = '';
    R.kpi.append(K.kpi(f(d.mean - d.med, 2), T('media − mediana', 'mean − median')),
      K.kpi(String(d.out.length), T('punti oltre i baffi (1,5 volte la differenza interquartile)', 'points beyond the whiskers (1.5 times the interquartile range)')),
      K.kpi(f(d.min, 1) + ' · ' + f(d.q1, 1) + ' · ' + f(d.med, 1) + ' · ' + f(d.q3, 1) + ' · ' + f(d.max, 1), T('minimo, Q₁, mediana, Q₃, massimo', 'minimum, Q₁, median, Q₃, maximum'), true));
    if (S.out && hit && !S.manual) R.kpi.append(K.kpi(f(d.mean - ST.mean(clean), 2) + ' · ' + f(d.med - ST.median(clean), 2), T('spostamento di media · mediana dovuto ai valori anomali', 'shift of mean · median caused by the outliers')));
    if (updPred) updPred();
  }
  function buildPrediction() {
    updPred = K.predict(R.pred, { id: '01', get: function () { return S.pred; }, set: function (v) { S.pred = v; },
      question: T('Trascina il valore più grande molto più a destra. Che cosa succede a media e mediana?', 'Drag the largest value far to the right. What happens to the mean and the median?'),
      options: [['both', T('Si spostano entrambe della stessa quantità', 'Both move by the same amount')], ['mean', T('Si sposta solo la media', 'Only the mean moves')], ['none', T('Non si sposta nessuna delle due', 'Neither moves')]],
      feedback: function (v) { return { ok: v === 'mean', text: T('La media è la somma divisa per n: spostare un valore di Δ la sposta di Δ/n. La mediana dipende solo dall’ordine: il valore più grande resta il più grande, quindi non cambia. Prova nel grafico.', 'The mean is the sum divided by n: moving one value by Δ moves it by Δ/n. The median depends only on the ordering: the largest value stays the largest, so nothing changes. Try it on the chart.') }; } });
  }
  function interpretation() {
    R.interp.innerHTML = '<p>La <strong>media</strong> è il punto di equilibrio dei dati: gli scarti si compensano, Σ(xᵢ − x̄) = 0, e ogni valore la tira verso di sé in proporzione alla sua distanza. La <strong>mediana</strong> divide i dati ordinati in due metà e ignora quanto sono lontani gli estremi. ' +
      (S.law === 'exp' ? 'Qui la coda è a destra: la media supera la mediana.' : 'Qui la legge è simmetrica: media e mediana della popolazione coincidono, ma nel campione oscillano.') + '</p>' +
      '<p>Un riassunto è sempre una <strong>perdita di informazione</strong>. Il boxplot mostra cinque numeri e i punti lontani, non la forma: i tre insiemi dell’ultimo grafico hanno boxplot identici. Le leggi «Due gruppi» e «Uniforme» hanno quasi la stessa mediana e la stessa differenza interquartile, ma istogrammi opposti.</p>' +
      '<p class="muted">Anche l’istogramma dipende da una scelta: poche classi nascondono i gruppi, troppe classi mostrano il caso. Guarda sempre i punti prima di riassumerli. Un punto oltre i baffi non è un errore: con dati normali e molte osservazioni circa lo 0,7% dei valori cade fuori.</p>';
  }
  function codeR() {
    var w = L(), num = SA.findLab('descrittiva').lab.num, k = { sturges: 'ceiling(log2(n) + 1)', scott: 'ceiling(diff(range(x)) / (3.5 * sd(x) * n^(-1/3)))', fd: 'ceiling(diff(range(x)) / (2 * IQR(x) * n^(-1/3)))' }[S.rule] || S.rule;
    return K.rHead(num, 'Descrivere i dati').concat(['set.seed(' + S.seed + ')', 'n <- ' + S.n], w.r2 || ['x <- ' + w.r],
      S.out ? ['# Errori di registrazione: le ultime osservazioni sono spostate di +' + JUMP, 'pulito <- x', 'x[(n - ' + (S.out - 1) + '):n] <- x[(n - ' + (S.out - 1) + '):n] + ' + JUMP,
        'c(spostamento_media = mean(x) - mean(pulito), spostamento_mediana = median(x) - median(pulito))'] : [], [
      S.manual ? '# Attenzione: nel browser hai modificato i dati a mano; qui ci sono quelli generati.' : '', '# Riassunti: quantili di tipo 7, come nel boxplot di ggplot2',
      'asimmetria <- function(x) mean((x - mean(x))^3) / mean((x - mean(x))^2)^1.5',
      'riassunto <- tibble(media = mean(x), mediana = median(x), dev_std = sd(x), IQR = IQR(x), asimmetria = asimmetria(x))', 'riassunto', 'quantile(x)', 'sum(x - mean(x))   # zero, a meno dell\'arrotondamento', '',
      '# Media e mediana al crescere dei dati', 'percorso <- tibble(k = seq_len(n), media = cumsum(x) / k, mediana = map_dbl(k, \\(i) median(x[seq_len(i)])))', ''],
      K.R_THEME, ['classi <- ' + k, 'ggplot(tibble(x), aes(x)) +', '  geom_histogram(aes(y = after_stat(density)), breaks = seq(min(x), max(x), length.out = classi + 1),',
      '                 fill = "#0072B2", alpha = 0.25, colour = "#0072B2") +', '  geom_boxplot(aes(y = -0.004), width = 0.004, orientation = "y") +',
      '  geom_vline(xintercept = mean(x), colour = "#9A3412") + geom_vline(xintercept = median(x), linetype = "dashed", colour = "#0072B2") +',
      '  labs(title = "Istogramma e boxplot", subtitle = "Linea continua: media · tratteggio: mediana", x = "valore", y = "densità") + theme_statatlas()', '',
      'percorso |> pivot_longer(-k) |> ggplot(aes(k, value, colour = name, linetype = name)) + geom_line(linewidth = 0.8) +', '  labs(x = "osservazioni raccolte", y = "valore", colour = NULL, linetype = NULL) + theme_statatlas()', '',
      '# Stesso boxplot, dati diversi: 101 valori, gli indici 1, 26, 51, 76, 101 sono i cinque numeri', 'q <- quantile(x, names = FALSE)',
      'riempi <- function(g) c(unlist(map(1:4, \\(a) { u <- (0:24) / 25; q[a] + (q[a + 1] - q[a]) * g[[a]](u) })), q[5])',
      'sx <- \\(u) u^3; dx <- \\(u) 1 - (1 - u)^3; piatto <- \\(u) u', 'insiemi <- list(regolare = riempi(list(piatto, piatto, piatto, piatto)), due_gruppi = riempi(list(dx, sx, dx, sx)), centro = riempi(list(dx, dx, sx, sx)))',
      'sapply(insiemi, quantile)   # colonne identiche', 'sapply(insiemi, mean)       # medie diverse', '']).filter(function (v, i, a) { return !(v === '' && a[i - 1] === ''); }).join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: '<h3>Centro</h3><div class="eq" data-tex="\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i \\qquad \\sum_{i=1}^{n}(x_i - \\bar{x}) = 0"></div><p>La mediana lascia a sinistra e a destra almeno metà dei dati. Con n pari si usa di solito la media dei due valori centrali.</p>' +
      '<h3>Dispersione</h3><p>La deviazione standard s misura la distanza tipica dalla media, nella stessa unità dei dati. La differenza interquartile Q₃ − Q₁ è l’ampiezza della metà centrale: non risente degli estremi.</p>' +
      '<h3>Boxplot</h3><p>Scatola da Q₁ a Q₃, linea alla mediana, baffi fino all’ultimo valore entro 1,5 (Q₃ − Q₁) dalla scatola, punti isolati oltre.</p>' +
      '<div class="callout warn">Le regole sui valori anomali segnalano punti da controllare, non da eliminare.</div>' }); },
    adv: function () { return el('div.prose', { html: '<h3>Media e mediana come soluzioni di un problema di minimo</h3><div class="eq" data-tex="\\bar{x} = \\argmin_{c} \\sum_{i=1}^{n}(x_i - c)^2 \\qquad \\mathrm{Me} \\in \\argmin_{c} \\sum_{i=1}^{n}|x_i - c|"></div><p>È lo stesso legame che porta dai minimi quadrati alla regressione L1. Inoltre |x̄ − Me| ≤ s√((n − 1)/n): media e mediana distano al più una deviazione standard (calcolata con divisore n).</p>' +
      '<h3>Punto di rottura</h3><p>È la quota di dati da corrompere per portare il riassunto fuori da ogni limite: 1/n per la media, circa 1/2 per la mediana e per la MAD, circa 1/4 per la differenza interquartile.</p>' +
      '<h3>Quantili campionari</h3><p>Esistono nove definizioni in uso (Hyndman e Fan, 1996). Qui si usa il tipo 7, predefinito in R: interpolazione lineare in posizione 1 + (n − 1)p.</p>' +
      '<h3>Ampiezza delle classi</h3><p>Il MISE dell’istogramma è minimo con h di ordine n<sup>−1/3</sup>: Scott usa 3,5 s n<sup>−1/3</sup> (riferimento normale), Freedman–Diaconis 2 (Q₃ − Q₁) n<sup>−1/3</sup>, meno sensibile agli estremi.</p>' }); }
  };

  /* ---------- montaggio ---------- */
  function restart() { run.stop(); S = newState(S); legends(); interpretation(); R.code.refresh(); render(true); run.refresh(); buildPrediction(); }
  function render(full) {
    [drawPoints, drawPath, drawHist, drawTwins].forEach(function (fn, i) { SA.plot.live(R.fig[i], full, fn); });
    if (full || run.due('tbl', 200)) updateTable();
  }
  function st() { return S; }
  function buildControls() {
    var keys = Object.keys(LAW); R.ctrl.innerHTML = '';
    R.ctrl.append(K.select('Forma della distribuzione', st, 'law', keys, restart, keys.map(function (k) { return T(LAW[k].it, LAW[k].en); })),
      K.pair(K.select('Numerosità n', st, 'n', [10, 25, 50, 100, 250], restart), K.select('Valori anomali', st, 'out', [0, 1, 3, 5], restart)),
      K.pair(K.select('Classi', st, 'rule', RULES, function () { R.code.refresh(); render(true); }, ['Sturges', 'Scott', 'Freedman–Diaconis', '5', '40']), K.seedField(st, restart)));
    run.controls('Una osservazione').forEach(function (n) { R.ctrl.appendChild(n); });
  }
  SA.registerLab('descrittiva', {
    challengeEvidence: function () { return { label: 'Media − mediana', value: S && S.x.length ? ST.mean(S.x) - ST.median(S.x) : NaN, bounds: [-200, 200] }; },
    exportManualExperimentData: function () { return S && S.manual ? { kind: 'manual-xy-v1', manual: true, points: S.x.map(function (v) { return [v, 0]; }) } : null; },
    importManualExperimentData: function (d) {
      if (!S || !d || d.kind !== 'manual-xy-v1' || d.manual !== true || !Array.isArray(d.points) || d.points.length < 3 || d.points.length > S.n ||
        !d.points.every(function (p) { return Array.isArray(p) && Number.isFinite(p[0]) && p[0] >= S.xr[0] && p[0] <= S.xr[1]; })) throw Error('Invalid manually edited sample');
      run.stop(); S.x = d.points.map(function (p) { return p[0]; }); S.manual = true; render(true); run.refresh();
    },
    mount: function (page, info) {
      el = SA.ui.el; S = newState(S); updPred = null;
      run = SA.ui.runner({ count: function () { return [S.k, S.n, 'osservazioni']; }, step: step, render: render, done: function () { return S.k >= S.n; }, progress: function () { return S.k / S.n; }, reset: function () { S = newState(S); } });
      R = K.mount(page, info, { title: 'Descrivere i dati', theory: THEORY, codeR: codeR,
        lede: 'Pochi numeri per raccontare molti dati: che cosa conservano, che cosa nascondono e quando ingannano.',
        question: 'Quali numeri descrivono bene un insieme di dati, e che cosa si perde riassumendolo?', experiment: T('Raccogli i dati, poi spostali', 'Collect the data, then move them'),
        figures: [T('Osservazioni e boxplot', 'Observations and boxplot'), T('Media e mediana mentre arrivano i dati', 'Mean and median as data arrive'), T('Istogramma', 'Histogram'), T('Stesso boxplot, dati diversi', 'Same boxplot, different data')],
        columns: [T('Quantità', 'Quantity'), T('Popolazione', 'Population'), T('Campione', 'Sample'), T('Natura', 'Status')],
        csv: [['Dati CSV', function () { return 'statatlas_lab01_' + S.law + '_seed' + S.seed + '.csv'; }, function () { return [['osservazione', 'x']].concat(S.x.map(function (v, i) { return [i + 1, v]; })); }]],
        png: function () { return ['statatlas_lab01.png', T('Descrivere i dati', 'Describing data'), T(L().it, L().en) + ' · n = ' + S.x.length + ' · seed ' + S.seed]; },
        deeper: T('Punto di rottura, quantili e ampiezza delle classi (livello avanzato)', 'Breakdown point, quantiles and bin width (advanced level)'),
        rTitle: T('Stessi dati, stessi riassunti', 'Same data, same summaries'), rNote: T('Richiede R ≥ 4.1 e tidyverse.', 'Requires R ≥ 4.1 and tidyverse.'), rFile: 'statatlas_lab01_descrittiva.R' });
      buildControls(); buildPrediction(); legends(); interpretation(); bindDrag(); render(true); run.refresh();
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { run.stop(); document.removeEventListener('keydown', run.key); },
    redraw: function () { legends(); render(true); }
  });
})();
