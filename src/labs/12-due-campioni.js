/* StatAtlas · Lab 12 — Confronto tra due campioni: t di Student, Welch, dati appaiati e permutazioni */
(function () {
  var K = SA.labKit, T = K.t, el, S, R, run, updPred, M = 199, ALPHA = 0.05, BINS = 20, tCache = {};
  function tq(p, df) { return SA.laws.get('t').q(p, { df: df }); }
  function pt2(t, df) { return SA.sf.pbeta(df / (df + t * t), df / 2, 0.5); } // P(|T| > |t|)
  var ERR = {
    norm: { it: 'Normali', en: 'Normal', gen: function (g) { return SA.qnorm(g.unif()); }, r: 'qnorm(runif(n))' },
    exp: { it: 'Asimmetrici (esponenziali centrati)', en: 'Skewed (centred exponential)', gen: function (g) { return -Math.log1p(-g.unif()) - 1; }, r: 'qexp(runif(n)) - 1' }
  };

  function newState(prev) {
    var s = { design: 'ind', n1: 10, n2: 50, ratio: 3, delta: 0, rho: 0.7, err: 'norm', perm: 'diff', B: 1000, seed: 2026, pred: null };
    if (prev) for (var k in s) if (prev[k] !== undefined) s[k] = prev[k];
    s.g = new SA.RRNG(s.seed); s.k = 0; s.rej = [0, 0, 0]; s.cov = [0, 0]; s.path = []; s.last = null; s.ci = [];
    s.hist = [new Uint32Array(BINS), new Uint32Array(BINS), new Uint32Array(BINS)]; return s;
  }
  function paired() { return S.design === 'pair'; }
  function sizes() { return paired() ? [S.n1, S.n1] : [S.n1, S.n2]; }
  function mv(x) { var n = x.length, m = 0, v = 0, i; for (i = 0; i < n; i++) m += x[i]; m /= n; for (i = 0; i < n; i++) v += (x[i] - m) * (x[i] - m); return [m, v / (n - 1)]; }

  /* due campioni: σ₁ = rapporto, σ₂ = 1; con dati appaiati y = ρ z₁ + √(1−ρ²) z₂ (prima tutte le z₁, poi le z₂) */
  function draw() {
    var n = sizes(), e = ERR[S.err].gen, z1 = [], z2 = [], i;
    for (i = 0; i < n[0]; i++) z1.push(e(S.g)); for (i = 0; i < n[1]; i++) z2.push(e(S.g));
    return [z1.map(function (z) { return S.ratio * z + S.delta; }), paired() ? z2.map(function (z, j) { return S.rho * z1[j] + Math.sqrt(1 - S.rho * S.rho) * z; }) : z2];
  }
  function student(a, b, n1, n2) { var df = n1 + n2 - 2, sp = ((n1 - 1) * a[1] + (n2 - 1) * b[1]) / df, se = Math.sqrt(sp * (1 / n1 + 1 / n2)), d = a[0] - b[0]; return { d: d, se: se, df: df, t: d / se, p: pt2(d / se, df) }; }
  function welch(a, b, n1, n2) { var u = a[1] / n1, v = b[1] / n2, se = Math.sqrt(u + v), d = a[0] - b[0], df = (u + v) * (u + v) / (u * u / (n1 - 1) + v * v / (n2 - 1)); return { d: d, se: se, df: df, t: d / se, p: pt2(d / se, df) }; }
  function permutation(x, y, obs) {
    var z = x.concat(y), N = z.length, n1 = x.length, n2 = N - n1, c = 0, i, j, tot = 0, tot2 = 0;
    for (i = 0; i < N; i++) { tot += z[i]; tot2 += z[i] * z[i]; }
    for (i = 0; i < M; i++) {
      var id = SA.rs.sample(S.g, N, n1), a = 0, a2 = 0;
      for (j = 0; j < n1; j++) { var v = z[id[j] - 1]; a += v; a2 += v * v; }
      var m1 = a / n1, m2 = (tot - a) / n2, st = m1 - m2;
      if (S.perm === 'welch') st /= Math.sqrt((a2 - n1 * m1 * m1) / (n1 - 1) / n1 + (tot2 - a2 - n2 * m2 * m2) / (n2 - 1) / n2);
      if (Math.abs(st) >= Math.abs(obs) - 1e-10) c++;
    }
    return (1 + c) / (M + 1);
  }
  function signs(d) {
    var n = d.length, c = 0, obs = 0, i, j; for (i = 0; i < n; i++) obs += d[i];
    for (i = 0; i < M; i++) { var s = 0; for (j = 0; j < n; j++) s += S.g.unif() < 0.5 ? -d[j] : d[j]; if (Math.abs(s) >= Math.abs(obs) - 1e-10) c++; }
    return (1 + c) / (M + 1);
  }
  function step() {
    if (S.k >= S.B) return false;
    var q = draw(), x = q[0], y = q[1], n = sizes(), a = mv(x), b = mv(y), A, W = welch(a, b, n[0], n[1]), pp;
    if (paired()) { var d = x.map(function (v, i) { return v - y[i]; }), dd = mv(d), se = Math.sqrt(dd[1] / n[0]); A = { d: dd[0], se: se, df: n[0] - 1, t: dd[0] / se }; A.p = pt2(A.t, A.df); pp = signs(d); }
    else { A = student(a, b, n[0], n[1]); pp = permutation(x, y, S.perm === 'welch' ? W.t : W.d); }
    var h = [A, W].map(function (r) { return tq(1 - ALPHA / 2, r.df) * r.se; }), p = [A.p, W.p, pp];
    p.forEach(function (v, i) { if (v <= ALPHA) S.rej[i]++; S.hist[i][Math.min(BINS - 1, Math.floor(v * BINS - 1e-9))]++; });
    h.forEach(function (w, i) { if (Math.abs([A, W][i].d - S.delta) <= w) S.cov[i]++; });
    var main = paired() ? 0 : 1; S.ci.push([[A, W][main].d, h[main]]); if (S.ci.length > 40) S.ci.shift();
    S.last = { x: x, y: y, a: a, b: b, A: A, W: W, h: h, p: p }; S.k++;
    if (S.k <= 50 || S.k % Math.ceil(S.B / 250) === 0 || S.k === S.B) S.path.push([S.k, S.rej[0] / S.k, S.rej[1] / S.k, S.rej[2] / S.k]);
    return true;
  }

  /* ---------- probabilità di rifiuto teoriche con dati normali ----------
   * Dato (s₁², s₂²) la differenza delle medie è normale e indipendente dalle varianze: si media Φ(·) su una griglia di quantili
   * delle due χ² (punti medi). Student: soglia fissa; Welch: gradi di libertà diversi in ogni nodo. */
  function chiq(df, G) { var L = SA.laws.get('chi2') || SA.laws.get('chisq'), o = []; for (var i = 0; i < G; i++) o.push(L.q((i + 0.5) / G, { df: df })); return o; }
  function theory() {
    var n = sizes(), key = [S.design, n, S.ratio, S.delta, S.rho].join('|'); if (S.err !== 'norm') return [null, null, null];
    if (tCache[key]) return tCache[key];
    var Phi = SA.sf.pnorm, r = [null, null, null], G = 60, s1 = S.ratio * S.ratio, i, j, tail = function (c, sd) { return Phi((-c - S.delta) / sd) + Phi((-c + S.delta) / sd); };
    if (paired()) {
      var sd = Math.sqrt((s1 + 1 - 2 * S.rho * S.ratio) / n[0]), q = chiq(n[0] - 1, 400), c = tq(1 - ALPHA / 2, n[0] - 1), a = 0;
      q.forEach(function (v) { a += tail(c * sd * Math.sqrt(v / (n[0] - 1)), sd); }); r[0] = a / 400;
    } else {
      var q1 = chiq(n[0] - 1, G), q2 = chiq(n[1] - 1, G), se = Math.sqrt(s1 / n[0] + 1 / n[1]), df = n[0] + n[1] - 2, tc = tq(1 - ALPHA / 2, df), st = 0, we = 0;
      for (i = 0; i < G; i++) for (j = 0; j < G; j++) {
        var v1 = s1 * q1[i] / (n[0] - 1), v2 = q2[j] / (n[1] - 1), u = v1 / n[0], w = v2 / n[1], nu = (u + w) * (u + w) / (u * u / (n[0] - 1) + w * w / (n[1] - 1));
        st += tail(tc * Math.sqrt(((n[0] - 1) * v1 + (n[1] - 1) * v2) / df * (1 / n[0] + 1 / n[1])), se); we += tail(tcrit(nu) * Math.sqrt(u + w), se);
      }
      r[0] = st / G / G; r[1] = we / G / G;
    }
    return (tCache[key] = r);
  }
  /* quantile t0,975 per gradi di libertà reali: interpolazione in 1/ν su una griglia calcolata una volta */
  var TC = null;
  function tcrit(nu) {
    if (!TC) { TC = []; for (var i = 0; i <= 400; i++) TC.push(tq(0.975, i ? 400 / i : 1e6)); }
    var u = Math.min(1, 1 / nu) * 400, a = Math.min(399, Math.floor(u)); return TC[a] + (u - a) * (TC[a + 1] - TC[a]);
  }
  function names() {
    return paired() ? [T('t per dati appaiati', 'Paired t'), T('Welch (ignora le coppie)', 'Welch (ignores the pairs)'), T('Permutazione dei segni', 'Sign permutation')]
      : [T('t di Student (varianza comune)', 'Student’s t (common variance)'), T('t di Welch', 'Welch’s t'), S.perm === 'welch' ? T('Permutazione (statistica di Welch)', 'Permutation (Welch statistic)') : T('Permutazione (differenza delle medie)', 'Permutation (difference in means)')];
  }
  function colors(t) { return [t.c2, t.c1, t.c3]; }
  var DASH = [null, '7 4', '2 3'];

  /* ---------- grafici ---------- */
  function drawSample() {
    var P = SA.plot, L = S.last, lim = 4.2 * Math.max(S.ratio, 1), x0 = Math.min(-lim, S.delta - lim), x1 = Math.max(lim, S.delta + lim);
    var F = P.frame(R.fig[0], { W: 720, H: 230, x: [x0, x1], y: [0, 2], yTicks: false, xlabel: T('valore osservato', 'observed value'), label: T('Ultima coppia di campioni', 'Latest pair of samples') }), t = F.t, g = F.g, cl = function (v) { return F.x(Math.max(x0, Math.min(x1, v))); };
    if (!L) { P.text(g, F.W / 2, F.y(1), T('premi Avvia per estrarre i campioni', 'press Start to draw the samples'), { 'text-anchor': 'middle', fill: t.ink_3, 'font-size': 13 }); return; }
    var jit = function (i) { return ((i * 0.618) % 1 - 0.5) * 0.5; }, pr = paired();
    if (pr) L.x.forEach(function (v, i) { P.svg('line', { x1: cl(v), y1: F.y(1.5), x2: cl(L.y[i]), y2: F.y(0.5), stroke: t.ink_3, 'stroke-opacity': 0.35, 'stroke-width': 1 }, g); });
    P.dots(g, L.x.map(function (v, i) { return [cl(v), F.y(1.5 + (pr ? 0 : jit(i)))]; }), 3.4, t.accent, 0.6); P.dots(g, L.y.map(function (v, i) { return [cl(v), F.y(0.5 + (pr ? 0 : jit(i)))]; }), 3.4, t.c4, 0.6);
    [[L.a, L.x.length, 1.5, t.accent, 1], [L.b, L.y.length, 0.5, t.c4, 2]].forEach(function (q) {
      var h = tq(0.975, q[1] - 1) * Math.sqrt(q[0][1] / q[1]), y = F.y(q[2]);
      P.svg('line', { x1: cl(q[0][0] - h), x2: cl(q[0][0] + h), y1: y, y2: y, stroke: t.ink, 'stroke-width': 3 }, g); P.marker(g, 'diamond', cl(q[0][0]), y, 13, q[3], t.ink);
      P.text(g, F.m.l + 6, F.y(q[2] + 0.36), T('gruppo ', 'group ') + q[4] + ' · n = ' + q[1] + ' · s = ' + SA.fmt(Math.sqrt(q[0][1]), 2), { fill: q[3], 'font-size': 12, 'font-weight': 600 });
    });
  }
  function drawRates() {
    var P = SA.plot, th = theory(), mx = 0.1; S.path.slice(-200).forEach(function (p) { if (p[0] > 20) mx = Math.max(mx, p[1], p[2], p[3]); }); th.forEach(function (v) { if (v) mx = Math.max(mx, v); });
    var top = Math.min(1, Math.ceil(mx * 1.2 * 10) / 10), F = P.frame(R.fig[1], { W: 720, H: 260, x: [0, S.B], y: [0, top], xlabel: T('repliche', 'replications'), ylabel: T('frequenza di rifiuto', 'rejection rate'), label: T('Frequenza di rifiuto dei tre test', 'Rejection rate of the three tests') }), t = F.t, g = F.g, c = colors(t);
    if (S.delta === 0) { P.svg('line', { x1: F.x(0), x2: F.x(S.B), y1: F.y(ALPHA), y2: F.y(ALPHA), stroke: t.ink, 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, g); }
    [0, 1, 2].forEach(function (i) {
      if (S.path.length > 1) P.svg('path', { d: P.path(S.path.map(function (p) { return [F.x(p[0]), F.y(Math.min(top, p[i + 1]))]; })), fill: 'none', stroke: c[i], 'stroke-width': 2.2, 'stroke-dasharray': DASH[i] }, g);
      if (th[i] != null) P.marker(g, 'diamond', F.W - F.m.r, F.y(Math.min(top, th[i])), 11, c[i], t.card);
    });
  }
  function drawP() {
    var P = SA.plot, k = S.k, top = 2; if (k) S.hist.forEach(function (h) { h.forEach(function (v) { top = Math.max(top, v * BINS / k); }); });
    var F = P.frame(R.fig[2], { W: 720, H: 250, x: [0, 1], y: [0, Math.ceil(top * 1.05)], xlabel: 'p-value', ylabel: T('densità', 'density'), label: T('Distribuzione dei p-value', 'Distribution of the p-values') }), t = F.t, c = colors(t);
    P.svg('rect', { x: F.x(0), y: F.m.t, width: F.x(ALPHA) - F.x(0), height: F.y(0) - F.m.t, fill: t.ink, 'fill-opacity': 0.06 }, F.g);
    [0, 1, 2].forEach(function (i) { P.hist(F, S.hist[i], 0, 1, k, c[i], { opacity: 0.06, dash: DASH[i] }); });
    if (S.delta === 0) P.svg('line', { x1: F.x(0), x2: F.x(1), y1: F.y(1), y2: F.y(1), stroke: t.ink, 'stroke-dasharray': '4 4', 'stroke-width': 1.3 }, F.g);
  }
  function drawCI() {
    var P = SA.plot, m = 1; S.ci.forEach(function (c) { m = Math.max(m, Math.abs(c[0] - S.delta) + c[1]); }); m = Math.ceil(m * 1.05);
    var F = P.frame(R.fig[3], { W: 720, H: 280, x: [S.delta - m, S.delta + m], y: [0, 41], yTicks: false, xlabel: T('differenza delle medie μ₁ − μ₂', 'difference in means μ₁ − μ₂'), label: T('Ultimi 40 intervalli per la differenza', 'Latest 40 intervals for the difference') }), t = F.t, ok = '', no = '';
    S.ci.forEach(function (c, i) { var s = 'M' + F.x(c[0] - c[1]).toFixed(1) + ',' + F.y(40 - i).toFixed(1) + 'H' + F.x(c[0] + c[1]).toFixed(1); if (Math.abs(c[0] - S.delta) <= c[1]) ok += s; else no += s; });
    if (ok) P.svg('path', { d: ok, stroke: t.c1, 'stroke-width': 2, fill: 'none' }, F.g); if (no) P.svg('path', { d: no, stroke: t.accent, 'stroke-width': 3, fill: 'none' }, F.g);
    P.dots(F.g, S.ci.map(function (c, i) { return [F.x(c[0]), F.y(40 - i)]; }), 2, t.ink);
    P.svg('line', { x1: F.x(S.delta), x2: F.x(S.delta), y1: F.m.t, y2: F.y(0), stroke: t.ink, 'stroke-width': 1.4 }, F.g);
    if (S.delta) P.svg('line', { x1: F.x(0), x2: F.x(0), y1: F.m.t, y2: F.y(0), stroke: t.ink_3, 'stroke-dasharray': '3 3' }, F.g);
  }
  function legends() {
    var t = SA.theme(), c = colors(t), n = names(), three = function () { return n.map(function (s, i) { return K.swatch(c[i], DASH[i], null, s); }); };
    K.legend(R.leg[0], [K.swatch(t.ink, null, 'diamond', T('media e intervallo al 95%', 'mean and 95% interval'))].concat(paired() ? [el('span.muted', T('ogni linea è una coppia', 'each line is a pair'))] : []));
    K.legend(R.leg[1], three().concat(S.delta === 0 ? [K.swatch(t.ink, '4 4', null, T('livello dichiarato 5%', 'nominal level 5%'))] : []).concat(S.err === 'norm' ? [el('span.muted', T('rombi: valore teorico', 'diamonds: theoretical value'))] : []));
    K.legend(R.leg[2], three().concat(S.delta === 0 ? [K.swatch(t.ink, '4 4', null, T('uniforme: test calibrato', 'uniform: calibrated test'))] : []));
    K.legend(R.leg[3], [K.swatch(t.c1, null, null, (paired() ? T('dati appaiati', 'paired data') : 'Welch') + T(': contiene il valore vero', ': contains the true value')), K.swatch(t.accent, null, null, T('non lo contiene', 'misses it'))]);
  }
  function updateTable() {
    var f = SA.fmt, k = S.k, n = names(), th = theory(), L = S.last, sz = sizes();
    var est = function (c) { if (!k) return '—'; var p = c / k; return f(p, 3) + ' ± ' + f(1.96 * Math.sqrt(p * (1 - p) / k), 3); }, ty = S.delta === 0 ? T('Errore di primo tipo · ', 'Type I error · ') : T('Potenza · ', 'Power · ');
    R.tbody.innerHTML = '';
    n.forEach(function (s, i) { R.tbody.appendChild(K.row([ty + s, th[i] == null ? '—' : f(th[i], 3), est(S.rej[i])], th[i] == null ? 'mc' : i === 0 && (paired() || S.ratio === 1) ? 'exact' : 'approx')); });
    R.tbody.append(K.row([T('Copertura dell’intervallo · ', 'Interval coverage · ') + n[0], S.err === 'norm' && (paired() || S.ratio === 1) ? '0,95' : '—', est(S.cov[0])], S.err === 'norm' && (paired() || S.ratio === 1) ? 'exact' : 'mc'),
      K.row([T('Copertura dell’intervallo · ', 'Interval coverage · ') + n[1], paired() ? '—' : '0,95', est(S.cov[1])], paired() ? 'mc' : 'approx'));
    R.kpi.innerHTML = '';
    if (L) {
      var i = paired() ? 0 : 1, Z = [L.A, L.W][i], df = sz[0] + sz[1] - 2, sp = Math.sqrt(((sz[0] - 1) * L.a[1] + (sz[1] - 1) * L.b[1]) / df), hg = (1 - 3 / (4 * df - 1)) * L.W.d / sp;
      R.kpi.append(K.kpi(f(Z.d, 2) + ' [' + f(Z.d - L.h[i], 2) + '; ' + f(Z.d + L.h[i], 2) + ']', T('differenza stimata e intervallo al 95%, ultimo campione', 'estimated difference and 95% interval, latest sample'), true),
        K.kpi(L.p.map(function (p) { return p < 0.001 ? '< 0,001' : f(p, 3); }).join(' · '), T('p-value dei tre test, nello stesso ordine della tabella', 'p-values of the three tests, in table order'), true),
        K.kpi(f(Z.df, 1), T('gradi di libertà', 'degrees of freedom')),
        paired() ? K.kpi(f(L.A.d / (L.A.se * Math.sqrt(sz[0])), 2), T('effetto standardizzato sulle differenze', 'standardized effect on the differences')) : K.kpi(f(hg, 2), T('effetto standardizzato (g di Hedges)', 'standardized effect (Hedges’ g)')));
    } else R.kpi.appendChild(K.kpi('0 / ' + S.B, T('repliche', 'replications')));
    if (updPred) updPred();
  }
  function buildPrediction() {
    updPred = K.predict(R.pred, { id: '12', get: function () { return S.pred; }, set: function (v) { S.pred = v; },
      question: T('Il gruppo piccolo ha la varianza più grande e le due medie sono uguali. Il test t di Student dichiara un errore del 5%: quanto spesso sbaglia davvero?', 'The small group has the larger variance and the two means are equal. Student’s t test claims a 5% error rate: how often is it actually wrong?'),
      options: [['low', T('Meno del 5%', 'Less than 5%')], ['ok', T('Circa il 5%', 'About 5%')], ['high', T('Molto più del 5%', 'Much more than 5%')]],
      feedback: function (v) { return { ok: v === 'high', text: T('Molto di più. La varianza comune è dominata dal gruppo grande, che varia poco: l’errore standard risulta troppo piccolo. Se fosse il gruppo grande a variare di più, accadrebbe il contrario. Welch stima le due varianze separatamente.', 'Much more. The pooled variance is dominated by the large, less variable group, so the standard error is too small. If the large group were the more variable one, the opposite would happen. Welch estimates the two variances separately.') }; } });
  }
  function interpretation() {
    R.interp.innerHTML = paired() ?
      '<p>Le stesse unità sono misurate due volte: conta la <strong>differenza</strong> dentro ogni coppia. Con correlazione ρ = ' + SA.fmt(S.rho, 1) + ' la varianza della differenza è σ₁² + σ₂² − 2ρσ₁σ₂: se ρ &gt; 0 si toglie la variabilità fra le unità. Il test che ignora le coppie usa un errore standard sbagliato: con ρ &gt; 0 rifiuta troppo poco.</p><p>La permutazione dei segni scambia i due valori di ogni coppia. È esatta se, sotto H₀, le differenze sono simmetriche attorno a zero.</p>' :
      '<p>Il test di <strong>Student</strong> suppone varianze uguali. Con gruppi della stessa numerosità regge bene; con numerosità diverse l’errore di primo tipo può allontanarsi molto dal 5%' + (S.ratio > 1 && S.n1 < S.n2 ? ': qui il gruppo piccolo è il più variabile e il test rifiuta troppo.' : S.ratio > 1 && S.n1 > S.n2 ? ': qui il gruppo grande è il più variabile e il test rifiuta troppo poco.' : '.') + ' <strong>Welch</strong> non richiede varianze uguali e perde pochissimo quando lo sono.</p>' +
      '<p>Il test di <strong>permutazione</strong> è esatto se sotto H₀ i due gruppi hanno la <em>stessa distribuzione</em>, non solo la stessa media. Con varianze diverse permutare la differenza delle medie eredita il difetto di Student; permutare la statistica di Welch lo corregge per campioni grandi.</p>';
    R.interp.innerHTML += '<p class="muted">Riporta sempre la differenza stimata con il suo intervallo: il p-value da solo non dice quanto è grande l’effetto. Non scegliere il test dopo un test preliminare sulle varianze: cambia il livello della procedura complessiva.</p>';
  }
  function codeR() {
    var p = paired(), n = sizes(), e = ERR[S.err];
    return K.rHead(SA.findLab('due-campioni').lab.num, 'Confronto tra due campioni').concat(['set.seed(' + S.seed + ')',
      'n1 <- ' + n[0] + '; n2 <- ' + n[1] + '; sigma1 <- ' + S.ratio + '; sigma2 <- 1; delta <- ' + S.delta + (p ? '; rho <- ' + S.rho : '') + '; B <- ' + S.B + '; M <- ' + M, 'errori <- function(n) ' + e.r, '',
      'replica <- function() {', '  z1 <- errori(n1); z2 <- errori(n2)', '  x <- delta + sigma1 * z1', p ? '  y <- sigma2 * (rho * z1 + sqrt(1 - rho^2) * z2)' : '  y <- sigma2 * z2'], p ? [
      '  d <- x - y', '  a <- t.test(d); w <- t.test(x, y)   # con e senza le coppie', '  perm <- replicate(M, sum(ifelse(runif(n1) < 0.5, -d, d)))   # scambia i due valori della coppia', '  p_perm <- (1 + sum(abs(perm) >= abs(sum(d)) - 1e-10)) / (M + 1)'] : [
      '  a <- t.test(x, y, var.equal = TRUE); w <- t.test(x, y)   # Student e Welch', '  z <- c(x, y); N <- n1 + n2',
      S.perm === 'welch' ? '  stat <- function(i) (mean(z[i]) - mean(z[-i])) / sqrt(var(z[i]) / n1 + var(z[-i]) / n2)' : '  stat <- function(i) mean(z[i]) - mean(z[-i])',
      '  perm <- replicate(M, stat(sample.int(N, n1)))', '  p_perm <- (1 + sum(abs(perm) >= abs(stat(seq_len(n1))) - 1e-10)) / (M + 1)']).concat([
      '  tibble(p_a = a$p.value, p_welch = w$p.value, p_perm = p_perm,', '         copre_a = a$conf.int[1] <= delta & delta <= a$conf.int[2], copre_welch = w$conf.int[1] <= delta & delta <= w$conf.int[2],',
      '         diff = mean(x) - mean(y), basso = ' + (p ? 'a' : 'w') + '$conf.int[1], alto = ' + (p ? 'a' : 'w') + '$conf.int[2])', '}',
      'sim <- map(seq_len(B), \\(b) replica()) |> list_rbind()', '', '# ' + (S.delta === 0 ? 'Errore di primo tipo' : 'Potenza') + ' al 5% e copertura degli intervalli; p_a = ' + (p ? 't per dati appaiati' : 't di Student'),
      'sintesi <- sim |> summarise(across(starts_with("p_"), \\(p) mean(p <= 0.05)), across(starts_with("copre"), mean))', 'sintesi', 'sqrt(0.05 * 0.95 / B) * 1.96   # margine Monte Carlo attorno al 5%', ''],
      K.R_THEME, ['sim |> pivot_longer(starts_with("p_"), names_to = "test", values_to = "p") |> ggplot(aes(p)) +', '  geom_histogram(aes(y = after_stat(density)), breaks = seq(0, 1, 0.05), fill = "#0072B2", alpha = 0.3, colour = "#0072B2") +',
      '  geom_hline(yintercept = 1, linetype = "dashed") + facet_wrap(~ test) + labs(title = "Distribuzione dei p-value", x = "p", y = "densità") + theme_statatlas()', '',
      'sim |> slice_tail(n = 40) |> mutate(i = row_number(), contiene = basso <= delta & delta <= alto) |> ggplot(aes(diff, i, colour = contiene)) +', '  geom_pointrange(aes(xmin = basso, xmax = alto), size = 0.2) + geom_vline(xintercept = delta) + labs(x = "differenza delle medie", y = NULL) + theme_statatlas()', '']).join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: '<h3>Due gruppi indipendenti</h3><div class="eq" data-tex="t_W = \\frac{\\bar{x}_1 - \\bar{x}_2}{\\sqrt{s_1^2/n_1 + s_2^2/n_2}} \\qquad t_S = \\frac{\\bar{x}_1 - \\bar{x}_2}{s_p\\sqrt{1/n_1 + 1/n_2}}"></div><p>Student usa una sola stima della varianza, s<sub>p</sub>²; Welch ne usa due e corregge i gradi di libertà.</p>' +
      '<h3>Dati appaiati</h3><p>Se le osservazioni sono a coppie (prima e dopo, due occhi, gemelli), si calcolano le differenze dᵢ e si fa un test su un solo campione. Il disegno si decide prima di raccogliere i dati: non si può scegliere l’analisi che conviene.</p>' +
      '<h3>Permutazioni</h3><p>Se il gruppo di appartenenza non conta, rimescolare le etichette non cambia nulla: il p-value è la quota di rimescolamenti con una differenza almeno grande quanto quella osservata, contando anche quella osservata.</p>' +
      '<div class="callout warn">Un p-value grande non dimostra che i gruppi sono uguali. Guarda l’intervallo: quali differenze restano compatibili con i dati?</div>' }); },
    adv: function () { return el('div.prose', { html: '<h3>Welch–Satterthwaite</h3><div class="eq" data-tex="\\nu = \\frac{(s_1^2/n_1 + s_2^2/n_2)^2}{\\frac{(s_1^2/n_1)^2}{n_1 - 1} + \\frac{(s_2^2/n_2)^2}{n_2 - 1}}"></div><p>Con varianze diverse e ignote (problema di Behrens–Fisher) non si conosce un test esatto semplice, valido per ogni rapporto delle varianze: Welch è un’approssimazione, in genere già buona con una decina di osservazioni normali per gruppo.</p>' +
      '<h3>Perché Student fallisce</h3><p>E(s<sub>p</sub>²) = [(n₁ − 1)σ₁² + (n₂ − 1)σ₂²]/(n₁ + n₂ − 2). Il rapporto fra la varianza vera della differenza e quella stimata tende a [σ₁²/n₁ + σ₂²/n₂] / [E(s<sub>p</sub>²)(1/n₁ + 1/n₂)], che vale circa (n₂σ₁² + n₁σ₂²)/(n₁σ₁² + n₂σ₂²): è 1 se n₁ = n₂ oppure σ₁ = σ₂.</p>' +
      '<h3>Permutazioni studentizzate</h3><p>Il test di permutazione controlla il livello a ogni n sotto l’ipotesi di scambiabilità. Per la sola uguaglianza delle medie, permutare la statistica di Welch dà un test asintoticamente valido anche con varianze diverse (Janssen, 1997; Chung e Romano, 2013).</p>' +
      '<h3>Valore teorico nella tabella</h3><p>Con dati normali x̄₁ − x̄₂ è indipendente da (s₁², s₂²): la probabilità di rifiuto è la media di una somma di Φ su due χ² indipendenti, calcolata qui per integrazione numerica.</p>' }); }
  };

  function restart() { run.stop(); S = newState(S); buildControls(); legends(); interpretation(); R.code.refresh(); render(true); run.refresh(); buildPrediction(); }
  function render(full) {
    [drawSample, drawRates, drawP, drawCI].forEach(function (fn, i) { SA.plot.live(R.fig[i], full, fn); });
    if (full || run.due('tbl', 200)) updateTable();
  }
  function st() { return S; }
  function buildControls() {
    var p = paired(), N = [10, 25, 50, 100], D = [0, 0.5, 1, 1.5, 2]; R.ctrl.innerHTML = '';
    R.ctrl.append(K.select('Disegno', st, 'design', ['ind', 'pair'], restart, [T('Due gruppi indipendenti', 'Two independent groups'), T('Dati appaiati', 'Paired data')]),
      K.pair(K.select('Numerosità n₁', st, 'n1', N, restart), K.select('Numerosità n₂', st, 'n2', N, restart, null, p)),
      K.pair(K.select('Rapporto σ₁/σ₂', st, 'ratio', [1, 2, 3, 5], restart), K.select('Differenza vera', st, 'delta', D, restart, D.map(function (v) { return T(String(v).replace('.', ','), String(v)); }))),
      K.select('Errori', st, 'err', ['norm', 'exp'], restart, [T(ERR.norm.it, ERR.norm.en), T(ERR.exp.it, ERR.exp.en)]),
      K.select('Correlazione nelle coppie', st, 'rho', [0, 0.3, 0.7, 0.9], restart, [0, 0.3, 0.7, 0.9].map(function (v) { return T(String(v).replace('.', ','), String(v)); }), !p),
      K.select('Statistica permutata', st, 'perm', ['diff', 'welch'], restart, [T('Differenza delle medie', 'Difference in means'), T('Statistica di Welch', 'Welch statistic')], p),
      K.pair(K.select('Repliche B', st, 'B', [200, 1000, 5000], restart), K.seedField(st, restart)));
    run.controls('Una nuova replica').forEach(function (n) { R.ctrl.appendChild(n); });
  }
  SA.registerLab('due-campioni', {
    challengeEvidence: function () { return { label: S && S.design === 'pair' ? 'Frequenza di rifiuto del test per dati appaiati' : 'Frequenza di rifiuto del test di Student', value: S && S.k ? S.rej[0] / S.k : NaN, bounds: [0, 1] }; },
    mount: function (page, info) {
      el = SA.ui.el; S = newState(S); updPred = null;
      run = SA.ui.runner({ count: function () { return [S.k, S.B, 'repliche']; }, coop: true, step: step, render: render, done: function () { return S.k >= S.B; }, progress: function () { return S.k / S.B; }, reset: function () { S = newState(S); } });
      R = K.mount(page, info, { title: 'Confronto tra due campioni', theory: THEORY, codeR: codeR,
        lede: 'Tre modi di confrontare due gruppi sugli stessi dati: che cosa suppone ciascuno e che cosa succede quando l’ipotesi non vale.',
        question: 'Due gruppi hanno medie diverse: è una differenza reale o l’effetto del caso, e quanto è grande?', experiment: T('Gli stessi campioni, tre test', 'The same samples, three tests'),
        figures: [T('Ultima coppia di campioni', 'Latest pair of samples'), T('Quanto spesso ogni test rifiuta', 'How often each test rejects'), T('Distribuzione dei p-value', 'Distribution of the p-values'), T('Intervalli per la differenza', 'Intervals for the difference')],
        columns: [T('Quantità', 'Quantity'), T('Teoria', 'Theory'), T('Simulazione ± 1,96 e.s.', 'Simulation ± 1.96 s.e.'), T('Natura', 'Status')],
        csv: [['Dati CSV', function () { return 'statatlas_lab12_seed' + S.seed + '.csv'; }, function () { var r = [['gruppo', 'valore']]; if (S.last) { S.last.x.forEach(function (v) { r.push([1, v]); }); S.last.y.forEach(function (v) { r.push([2, v]); }); } return r; }]],
        png: function () { var n = sizes(); return ['statatlas_lab12.png', T('Confronto tra due campioni', 'Comparing two samples'), 'n₁ = ' + n[0] + ' · n₂ = ' + n[1] + ' · σ₁/σ₂ = ' + S.ratio + ' · δ = ' + S.delta + ' · seed ' + S.seed]; },
        deeper: T('Welch–Satterthwaite, permutazioni studentizzate (livello avanzato)', 'Welch–Satterthwaite, studentized permutations (advanced level)'),
        rTitle: T('Stessi campioni, stesse permutazioni', 'Same samples, same permutations'), rNote: T('Richiede R ≥ 4.1 e tidyverse. Con 1.000 repliche impiega alcuni secondi.', 'Requires R ≥ 4.1 and tidyverse. With 1,000 replications it takes a few seconds.'), rFile: 'statatlas_lab12_due_campioni.R' });
      buildControls(); buildPrediction(); legends(); interpretation(); render(true); run.refresh();
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { run.stop(); document.removeEventListener('keydown', run.key); },
    redraw: function () { legends(); render(true); }
  });
})();
