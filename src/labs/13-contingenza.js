/* StatAtlas · Lab 13 — Tabelle di contingenza: frequenze attese, χ², test esatto di Fisher, V di Cramér, paradosso di Simpson */
(function () {
  var K = SA.labKit, T = K.t, el, S, R, run, updPred, BINS = 40, ALPHA = 0.05, exCache = {}, LF = [0];
  function lf(n) { for (var i = LF.length; i <= n; i++) LF.push(LF[i - 1] + Math.log(i)); return LF[n]; }
  function chiq(p, df) { return SA.laws.get('chisq').q(p, { df: df }); }
  function dims() { return S.dim.split('x').map(Number); }
  function dfree() { var d = dims(); return (d[0] - 1) * (d[1] - 1); }

  /* legge congiunta: righe equiprobabili, prima colonna con probabilità c, le altre uguali;
   * p_ij = r_i c_j (1 + λ a_i b_j) con punteggi standardizzati a e b: φ² = λ², quindi V = λ/√(min(r, k) − 1) */
  function model(s) {
    var d = s.dim.split('x').map(Number), r = d[0], k = d[1], lam = s.V * Math.sqrt(Math.min(r, k) - 1), row = new Array(r).fill(1 / r), col = [], i, j, p = [];
    for (j = 0; j < k; j++) col.push(j ? (1 - s.c) / (k - 1) : s.c);
    var std = function (w) { var x = w.map(function (_, q) { return -q; }), m = 0, v = 0; w.forEach(function (q, z) { m += q * x[z]; }); w.forEach(function (q, z) { v += q * (x[z] - m) * (x[z] - m); }); return x.map(function (q) { return (q - m) / Math.sqrt(v); }); };
    var a = std(row), b = std(col);
    for (i = 0; i < r; i++) for (j = 0; j < k; j++) p.push(row[i] * col[j] * (1 + lam * a[i] * b[j]));
    return { p: p, row: row, col: col, lam: lam };
  }
  function newState(prev) {
    var s = { dim: '2x2', n: 40, V: 0, c: 0.3, sev: 75, B: 1000, seed: 2026, pred: null };
    if (prev) for (var k in s) if (prev[k] !== undefined) s[k] = prev[k];
    s.m = model(s); s.cum = []; var t = 0; s.m.p.forEach(function (q) { t += q; s.cum.push(t); });
    s.g = new SA.RRNG(s.seed); s.k = 0; s.rej = [0, 0, 0]; s.sx = 0; s.sv = 0; s.valid = 0; s.small = 0; s.path = [];
    var d = s.dim.split('x').map(Number); s.hi = chiq(0.9995, (d[0] - 1) * (d[1] - 1)) + 2 * s.n * s.m.lam * s.m.lam; s.h = new Uint32Array(BINS);
    s.tab = sample(s); s.g = new SA.RRNG(s.seed); return s; // la prima tabella mostrata è anche la prima replica
  }
  function sample(s) { var t = new Array(s.cum.length).fill(0), L = s.cum.length - 1; for (var i = 0; i < s.n; i++) { var u = s.g.unif(), j = 0; while (j < L && u >= s.cum[j]) j++; t[j]++; } return t; }

  function analyse(o, r, k) {
    var n = 0, R1 = new Array(r).fill(0), C = new Array(k).fill(0), i, j, x = 0, y = 0, mn = Infinity, e = [];
    o.forEach(function (v, q) { n += v; R1[Math.floor(q / k)] += v; C[q % k] += v; });
    var bad = R1.concat(C).some(function (v) { return v === 0; });
    for (i = 0; i < r; i++) for (j = 0; j < k; j++) { var q = R1[i] * C[j] / n; e.push(q); mn = Math.min(mn, q); }
    if (!bad) { var yc = r === 2 && k === 2 ? Math.min(0.5, Math.abs(o[0] - e[0])) : 0; o.forEach(function (v, z) { x += (v - e[z]) * (v - e[z]) / e[z]; y += Math.pow(Math.abs(v - e[z]) - yc, 2) / e[z]; }); }
    var df = (r - 1) * (k - 1), P = function (v) { return bad ? 1 : SA.sf.gammaPQ(df / 2, v / 2)[1]; };
    return { n: n, R: R1, C: C, e: e, bad: bad, x2: bad ? NaN : x, p: P(x), py: r === 2 && k === 2 ? P(y) : NaN, pf: r === 2 && k === 2 ? fisher(o) : NaN, v: bad ? NaN : Math.sqrt(x / (n * (Math.min(r, k) - 1))), min: mn };
  }
  /* test esatto di Fisher bilaterale, come in R: somma delle tabelle con probabilità non superiore a quella osservata */
  function fisher(o) {
    var a = o[0], r1 = o[0] + o[1], r2 = o[2] + o[3], c1 = o[0] + o[2], n = r1 + r2, lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1), base = lf(r1) + lf(r2) + lf(c1) + lf(n - c1) - lf(n), s = 0, w = [], i;
    for (i = lo; i <= hi; i++) w.push(Math.exp(base - lf(i) - lf(r1 - i) - lf(c1 - i) - lf(r2 - c1 + i)));
    var p0 = w[a - lo] * (1 + 1e-7); w.forEach(function (q) { if (q <= p0) s += q; }); return Math.min(1, s);
  }
  function step() {
    if (S.k >= S.B) return false;
    var d = dims(); S.tab = sample(S); var A = analyse(S.tab, d[0], d[1]);
    if (A.p <= ALPHA) S.rej[0]++; if (A.py <= ALPHA) S.rej[1]++; if (A.pf <= ALPHA) S.rej[2]++;
    if (!A.bad) { S.valid++; S.sx += A.x2; S.sv += A.v; var b = Math.floor(A.x2 / S.hi * BINS); if (b < BINS) S.h[b]++; } if (A.min < 5) S.small++;
    S.k++; if (S.k <= 50 || S.k % Math.ceil(S.B / 250) === 0 || S.k === S.B) S.path.push([S.k, S.rej[0] / S.k, S.rej[1] / S.k, S.rej[2] / S.k]);
    return true;
  }
  /* 2 × 2 con n ≤ 40: probabilità di rifiuto esatta, sommando su tutte le tabelle possibili con totale n */
  function exact() {
    if (S.dim !== '2x2' || S.n > 40) return null;
    var key = [S.n, S.V, S.c].join('|'); if (exCache[key]) return exCache[key];
    var n = S.n, lp = S.m.p.map(Math.log), r = [0, 0, 0];
    for (var a = 0; a <= n; a++) for (var b = 0; a + b <= n; b++) for (var c = 0; a + b + c <= n; c++) {
      var d = n - a - b - c, w = Math.exp(lf(n) - lf(a) - lf(b) - lf(c) - lf(d) + a * lp[0] + b * lp[1] + c * lp[2] + d * lp[3]);
      if (w < 1e-13) continue; var A = analyse([a, b, c, d], 2, 2);
      if (A.p <= ALPHA) r[0] += w; if (A.py <= ALPHA) r[1] += w; if (A.pf <= ALPHA) r[2] += w;
    }
    return (exCache[key] = r);
  }
  /* potenza asintotica: χ² non centrale con parametro nλ² (miscuglio di Poisson) */
  function asymptotic() {
    var df = dfree(), h = S.n * S.m.lam * S.m.lam / 2, c = chiq(1 - ALPHA, df), s = 0, w = Math.exp(-h); if (h === 0) return ALPHA;
    for (var j = 0; j < 400; j++) { s += w * SA.sf.gammaPQ(df / 2 + j, c / 2)[1]; w *= h / (j + 1); } return s;
  }

  /* ---------- grafici ---------- */
  function rowName(i) { return T('riga ', 'row ') + (i + 1); } function colName(j) { return T('colonna ', 'column ') + (j + 1); }
  function drawTable() {
    var P = SA.plot, t = SA.theme(), d = dims(), A = analyse(S.tab, d[0], d[1]), cs = P.size(R.fig[0], 720, 330), W = cs ? cs.W : 720, H = cs ? 300 : 330, L = cs ? 48 : 70, TOP = 26, w = W - L - 8, h = H - TOP - 10, y = TOP, gap = 5;
    var old = R.fig[0].firstChild, root = P.svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': T('Grafico a mosaico con frequenze osservate e attese', 'Mosaic plot with observed and expected counts'), xmlns: 'http://www.w3.org/2000/svg', 'font-family': t.sans, 'font-size': 13 });
    for (var i = 0; i < d[0]; i++) {
      var hh = (h - gap * (d[0] - 1)) * A.R[i] / A.n, x = L; P.text(root, L - 6, y + hh / 2 + 4, rowName(i), { 'text-anchor': 'end', fill: t.ink_2, 'font-size': cs ? 11 : 12.5 });
      for (var j = 0; j < d[1]; j++) {
        var o = S.tab[i * d[1] + j], e = A.e[i * d[1] + j], ww = A.R[i] ? (w - gap * (d[1] - 1)) * o / A.R[i] : 0, z = e > 0 ? (o - e) / Math.sqrt(e) : 0;
        P.svg('rect', { x: x, y: y, width: Math.max(1, ww), height: Math.max(1, hh), fill: z >= 0 ? t.c1 : t.accent, 'fill-opacity': 0.08 + 0.6 * Math.min(1, Math.abs(z) / 3), stroke: z >= 0 ? t.c1 : t.accent, 'stroke-width': 1.2, 'stroke-dasharray': z < 0 ? '4 3' : null }, root);
        if (ww > 34 && hh > 34) { P.text(root, x + ww / 2, y + hh / 2, String(o), { 'text-anchor': 'middle', fill: t.ink, 'font-weight': 700, 'font-size': 17 }); P.text(root, x + ww / 2, y + hh / 2 + 17, '(' + SA.fmt(e, 1) + ')', { 'text-anchor': 'middle', fill: t.ink_2, 'font-size': 12 }); }
        if (i === 0 && (ww > (cs ? 58 : 70) || j === 0)) P.text(root, x + ww / 2, TOP - 9, colName(j), { 'text-anchor': 'middle', fill: t.ink_2, 'font-size': cs ? 11 : 12.5 });
        x += ww + gap;
      }
      y += hh + gap;
    }
    if (old) R.fig[0].replaceChild(root, old); else R.fig[0].appendChild(root);
  }
  function drawChi() {
    var P = SA.plot, df = dfree(), pdf = function (x) { return x <= 0 ? NaN : Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - df / 2 * Math.LN2 - SA.sf.lgamma(df / 2)); }, bw = S.hi / BINS, top = df > 2 ? 1.3 * pdf(df - 2) : 1, crit = chiq(1 - ALPHA, df);
    if (S.valid) for (var i = 0; i < BINS; i++) top = Math.max(top, 1.05 * S.h[i] / (S.valid * bw)); if (df <= 2) top = Math.min(1.6, top);
    var F = P.frame(R.fig[1], { W: 720, H: 270, x: [0, +S.hi.toPrecision(3)], y: [0, +top.toPrecision(2)], xlabel: T('statistica X²', 'X² statistic'), ylabel: T('densità', 'density'), label: T('Distribuzione della statistica X²', 'Distribution of the X² statistic') }), t = F.t;
    P.svg('rect', { x: F.x(crit), y: F.m.t, width: F.W - F.m.r - F.x(crit), height: F.y(0) - F.m.t, fill: t.accent, 'fill-opacity': 0.07 }, F.g);
    P.hist(F, S.h, 0, S.hi, S.valid, t.c1, { smooth: false, opacity: 0.25 }); P.curve(F, pdf, 0.02, S.hi, { stroke: t.c_theory });
    P.text(F.g, F.x(crit) + 5, F.m.t + 12, T('rifiuto oltre ', 'reject beyond ') + SA.fmt(crit, 2), { fill: t.accent, 'font-size': 12 });
    var x2 = analyse(S.tab, dims()[0], dims()[1]).x2; if (isFinite(x2)) P.marker(F.g, 'tri', F.x(Math.min(S.hi, x2)), F.y(0) - 8, 13, t.ink);
  }
  function tests() { return S.dim === '2x2' ? [0, 1, 2] : [0]; }
  function names() { return [T('χ² di Pearson', 'Pearson’s χ²'), T('χ² con correzione di Yates', 'χ² with Yates’ correction'), T('Test esatto di Fisher', 'Fisher’s exact test')]; }
  var DASH = [null, '7 4', '2 3'];
  function drawRates() {
    var P = SA.plot, ex = exact(), mx = 0.1, t = SA.theme(), c = [t.c1, t.c3, t.c2]; S.path.slice(-200).forEach(function (p) { if (p[0] > 20) mx = Math.max(mx, p[1], p[2] || 0, p[3] || 0); });
    var top = Math.min(1, Math.ceil(mx * 12) / 10), F = P.frame(R.fig[2], { W: 720, H: 260, x: [0, S.B], y: [0, top], xlabel: T('tabelle simulate', 'simulated tables'), ylabel: T('frequenza di rifiuto', 'rejection rate'), label: T('Frequenza di rifiuto dei test', 'Rejection rate of the tests') });
    if (S.V === 0) { P.svg('line', { x1: F.x(0), x2: F.x(S.B), y1: F.y(ALPHA), y2: F.y(ALPHA), stroke: t.ink, 'stroke-dasharray': '4 4', 'stroke-width': 1.2 }, F.g); }
    tests().forEach(function (i) {
      if (S.path.length > 1) P.svg('path', { d: P.path(S.path.map(function (p) { return [F.x(p[0]), F.y(Math.min(top, p[i + 1]))]; })), fill: 'none', stroke: c[i], 'stroke-width': 2.2, 'stroke-dasharray': DASH[i] }, F.g);
      if (ex) P.marker(F.g, 'diamond', F.W - F.m.r, F.y(Math.min(top, ex[i])), 11, c[i], t.card);
    });
  }
  /* paradosso di Simpson: calcoli renali (Charig et al., 1986). Successi: A 81/87 piccoli, 192/263 grandi; B 234/270, 55/80 */
  var ST = { A: [81 / 87, 192 / 263], B: [234 / 270, 55 / 80], wB: 80 / 350 };
  function simpson(w) { return { A: (1 - w) * ST.A[0] + w * ST.A[1], B: (1 - ST.wB) * ST.B[0] + ST.wB * ST.B[1] }; }
  function drawSimpson() {
    var P = SA.plot, q = simpson(S.sev / 100), F = P.frame(R.fig[3], { W: 720, H: 270, x: [0, 100], y: [0.6, 1], xlabel: T('calcoli grandi nel gruppo (%)', 'large stones in the group (%)'), ylabel: T('quota di successi', 'success rate'), label: T('Paradosso di Simpson: successo secondo la composizione del gruppo', 'Simpson’s paradox: success rate by group composition') }), t = F.t, g = F.g;
    [[ST.A, t.c1, S.sev, q.A, 'A'], [ST.B, t.accent, 100 * ST.wB, q.B, 'B']].forEach(function (r, i) {
      P.svg('line', { x1: F.x(0), y1: F.y(r[0][0]), x2: F.x(100), y2: F.y(r[0][1]), stroke: r[1], 'stroke-width': 2.4, 'stroke-dasharray': i ? '7 4' : null }, g);
      P.svg('line', { x1: F.x(r[2]), x2: F.x(r[2]), y1: F.y(r[3]), y2: F.y(0.6), stroke: r[1], 'stroke-width': 1, 'stroke-dasharray': '2 3' }, g);
      P.marker(g, 'circle', F.x(0), F.y(r[0][0]), 9, r[1]); P.marker(g, 'circle', F.x(100), F.y(r[0][1]), 9, r[1]); P.marker(g, 'diamond', F.x(r[2]), F.y(r[3]), 17, r[1], t.ink);
      P.text(g, F.x(r[2]) + (r[2] > 60 ? -10 : 10), F.y(r[3]) + (i ? 20 : -10), r[4] + ': ' + SA.fmt(100 * r[3], 1) + '%', { 'text-anchor': r[2] > 60 ? 'end' : 'start', fill: r[1], 'font-weight': 700, 'font-size': 13 });
    });
    P.text(g, F.x(0) + 8, F.y(0.62), T('solo calcoli piccoli', 'small stones only'), { fill: t.ink_3, 'font-size': 11.5 }); P.text(g, F.x(100) - 8, F.y(0.62), T('solo grandi', 'large only'), { 'text-anchor': 'end', fill: t.ink_3, 'font-size': 11.5 });
    R.simpson.textContent = q.A < q.B ? T('Nel totale vince B, in ciascun sottogruppo vince A: paradosso di Simpson.', 'Overall B wins, within each subgroup A wins: Simpson’s paradox.') : T('Nel totale e in ciascun sottogruppo vince A: nessun paradosso.', 'A wins overall and within each subgroup: no paradox.');
  }
  function legends() {
    var t = SA.theme(), c = [t.c1, t.c3, t.c2], n = names();
    K.legend(R.leg[0], [K.block(t.c1, T('più dell’atteso', 'more than expected'), 0.5), K.block(t.accent, T('meno dell’atteso', 'fewer than expected'), 0.5), el('span.muted', T('fra parentesi: frequenze attese', 'in brackets: expected counts'))]);
    K.legend(R.leg[1], [K.block(t.c1, T('tabelle simulate', 'simulated tables'), 0.4), K.swatch(t.c_theory, null, null, 'χ²(' + dfree() + ')'), K.swatch(t.ink, null, 'tri', T('ultima tabella', 'latest table'))]);
    K.legend(R.leg[2], tests().map(function (i) { return K.swatch(c[i], DASH[i], null, n[i]); }).concat(S.V === 0 ? [K.swatch(t.ink, '4 4', null, T('livello dichiarato 5%', 'nominal level 5%'))] : []).concat(exact() ? [el('span.muted', T('rombi: valore esatto', 'diamonds: exact value'))] : []));
    K.legend(R.leg[3], [K.swatch(t.c1, null, 'diamond', T('trattamento A', 'treatment A')), K.swatch(t.accent, '7 4', 'diamond', T('trattamento B', 'treatment B')), R.simpson]);
  }
  function updateTable() {
    var f = SA.fmt, k = S.k, n = names(), ex = exact(), d = dims(), A = analyse(S.tab, d[0], d[1]), as = asymptotic(), df = dfree(), ty = S.V === 0 ? T('Errore di primo tipo · ', 'Type I error · ') : T('Potenza · ', 'Power · ');
    var est = function (c) { if (!k) return '—'; var p = c / k; return f(p, 3) + ' ± ' + f(1.96 * Math.sqrt(p * (1 - p) / k), 3); };
    R.tbody.innerHTML = '';
    tests().forEach(function (i) { R.tbody.appendChild(K.row([ty + n[i], ex ? f(ex[i], 3) : i ? '—' : f(as, 3), est(S.rej[i])], ex ? 'exact' : i ? 'mc' : 'asym')); });
    R.tbody.append(K.row([T('Media della statistica X²', 'Mean of the X² statistic'), f(S.V === 0 ? df * S.n / (S.n - 1) : df + S.n * S.m.lam * S.m.lam, 3), S.valid ? f(S.sx / S.valid, 3) : '—'], S.V === 0 ? 'exact' : 'asym'),
      K.row([T('V di Cramér: valore vero e media delle stime', 'Cramér’s V: true value and mean estimate'), f(S.V, 3), S.valid ? f(S.sv / S.valid, 3) : '—'], 'mc'),
      K.row([T('Tabelle con almeno una frequenza attesa sotto 5', 'Tables with at least one expected count below 5'), '—', k ? f(S.small / k, 3) : '—'], 'mc'));
    R.kpi.innerHTML = '';
    R.kpi.append(K.kpi(isFinite(A.x2) ? f(A.x2, 2) : '—', T('X² dell’ultima tabella, p = ', 'X² of the latest table, p = ') + (A.bad ? '—' : f(A.p, 3))), K.kpi(isFinite(A.v) ? f(A.v, 3) : '—', T('V di Cramér dell’ultima tabella', 'Cramér’s V of the latest table')),
      K.kpi(f(A.min, 1), T('frequenza attesa minima', 'smallest expected count')));
    if (S.dim === '2x2') { R.kpi.append(K.kpi(f(A.pf, 3), T('p-value esatto di Fisher', 'Fisher’s exact p-value'))); var o = S.tab, or = o[0] * o[3] / (o[1] * o[2]); if (isFinite(or) && or > 0) R.kpi.append(K.kpi(f(or, 2), T('rapporto delle quote (odds ratio) campionario', 'sample odds ratio'))); }
    if (updPred) updPred();
  }
  function buildPrediction() {
    updPred = K.predict(R.pred, { id: '13', get: function () { return S.pred; }, set: function (v) { S.pred = v; },
      question: T('Il trattamento A riesce più spesso del B sia nei casi lievi sia in quelli gravi. Può risultare peggiore nel totale?', 'Treatment A succeeds more often than B in both mild and severe cases. Can it look worse overall?'),
      options: [['no', T('No, è impossibile', 'No, that is impossible')], ['yes', T('Sì, se A riceve più casi gravi', 'Yes, if A receives more severe cases')], ['err', T('Solo per errore di calcolo', 'Only through a calculation error')]],
      feedback: function (v) { return { ok: v === 'yes', text: T('Sì: il totale è una media pesata e i pesi dei due gruppi sono diversi. Nei dati di Charig e colleghi (1986) A ha successo nel 93% e nel 73% dei casi, B nell’87% e nel 69%, ma nel totale A scende al 78% e B arriva all’83%.', 'Yes: the overall rate is a weighted average and the two groups have different weights. In the data of Charig and colleagues (1986) A succeeds in 93% and 73% of cases, B in 87% and 69%, yet overall A drops to 78% while B reaches 83%.') }; } });
  }
  function interpretation() {
    R.interp.innerHTML = '<p>Sotto indipendenza la frequenza attesa di una cella è (totale di riga × totale di colonna)/n. La statistica <strong>X²</strong> somma gli scarti al quadrato, ciascuno diviso per l’atteso; il riferimento χ² vale per n grande. Con attese piccole il livello reale può essere diverso dal 5%: la tabella lo calcola senza approssimazioni per le tabelle 2 × 2 fino a n = 40.</p>' +
      '<p>Il test di <strong>Fisher</strong> non usa approssimazioni ma, essendo discreto e condizionato ai totali, sta spesso ben sotto il 5%: è prudente e perde potenza. Anche la correzione di Yates è molto prudente.</p>' +
      '<p>X² cresce con n: non misura la forza del legame. Per quella serve la <strong>V di Cramér</strong>, fra 0 e 1. Attenzione: sotto indipendenza la V stimata non è zero in media, e con n piccolo può sembrare un legame.</p>' +
      '<p>Un’associazione può cambiare segno quando si uniscono sottogruppi diversi (<strong>Simpson</strong>). Nessun test lo segnala: bisogna sapere come i casi sono finiti nei gruppi. Il grafico usa dati reali di uno studio osservazionale; il cursore cambia solo la composizione del gruppo A.</p>';
  }
  function codeR() {
    var d = dims(), two = S.dim === '2x2';
    return K.rHead(SA.findLab('contingenza').lab.num, 'Tabelle di contingenza').concat(['set.seed(' + S.seed + ')', 'r <- ' + d[0] + '; k <- ' + d[1] + '; n <- ' + S.n + '; V <- ' + S.V + '; c1 <- ' + S.c + '; B <- ' + S.B, '',
      '# Legge congiunta: p_ij = r_i c_j (1 + lambda a_i b_j), punteggi standardizzati; V = lambda / sqrt(min(r, k) - 1)', 'righe <- rep(1 / r, r); colonne <- c(c1, rep((1 - c1) / (k - 1), k - 1))',
      'std <- function(w) { x <- -seq_along(w); x <- x - sum(w * x); x / sqrt(sum(w * x^2)) }', 'lambda <- V * sqrt(min(r, k) - 1)', 'P <- outer(righe, colonne) * (1 + lambda * outer(std(righe), std(colonne)))   # righe x colonne', 'soglie <- cumsum(as.vector(t(P)))[-(r * k)]', '',
      'estrai <- function() matrix(tabulate(findInterval(runif(n), soglie) + 1, r * k), r, k, byrow = TRUE)', 'replica <- function() {', '  tab <- estrai()', '  if (any(rowSums(tab) == 0) || any(colSums(tab) == 0)) return(tibble(x2 = NA, p = 1' + (two ? ', p_yates = 1, p_fisher = 1' : '') + ', v = NA, attesa_min = 0))',
      '  q <- suppressWarnings(chisq.test(tab, correct = FALSE))', '  tibble(x2 = unname(q$statistic), p = q$p.value,' + (two ? ' p_yates = suppressWarnings(chisq.test(tab))$p.value, p_fisher = fisher.test(tab)$p.value,' : ''), '         v = sqrt(x2 / (n * (min(r, k) - 1))), attesa_min = min(q$expected))', '}',
      'sim <- map(seq_len(B), \\(b) replica()) |> list_rbind()', 'sintesi <- sim |> summarise(across(starts_with("p"), \\(p) mean(p <= 0.05)), media_x2 = mean(x2, na.rm = TRUE), media_v = mean(v, na.rm = TRUE), attese_piccole = mean(attesa_min < 5))', 'sintesi',
      'gdl <- (r - 1) * (k - 1)', 'c(rifiuto_asintotico = pchisq(qchisq(0.95, gdl), gdl, ncp = n * lambda^2, lower.tail = FALSE))', ''],
      two && S.n <= 40 ? ['# Probabilità di rifiuto esatta del test di Pearson: somma su tutte le tabelle 2 x 2 con totale n', 'tutte <- expand_grid(a = 0:n, b = 0:n, c = 0:n) |> filter(a + b + c <= n) |> mutate(d = n - a - b - c)', 'pr <- with(tutte, exp(lfactorial(n) - lfactorial(a) - lfactorial(b) - lfactorial(c) - lfactorial(d) + a * log(P[1, 1]) + b * log(P[1, 2]) + c * log(P[2, 1]) + d * log(P[2, 2])))',
        'x2 <- with(tutte, n * (a * d - b * c)^2 / ((a + b) * (c + d) * (a + c) * (b + d)))', 'c(livello_esatto_Pearson = sum(pr[is.finite(x2) & x2 >= qchisq(0.95, 1)]))', ''] : [], K.R_THEME, [
      'ggplot(filter(sim, is.finite(x2)), aes(x2)) + geom_histogram(aes(y = after_stat(density)), bins = 40, boundary = 0, fill = "#0072B2", alpha = 0.3) +', '  stat_function(fun = dchisq, args = list(df = gdl), xlim = c(0.05, max(sim$x2, na.rm = TRUE)), colour = "#9A3412") +', '  labs(title = "Statistica X2 e legge chi-quadrato", x = "X2", y = "densità") + theme_statatlas()', '',
      '# Paradosso di Simpson: calcoli renali, Charig et al. (1986), dati reali', 'calcoli <- tribble(~trattamento, ~dimensione, ~successi, ~casi, "A", "piccoli", 81, 87, "A", "grandi", 192, 263, "B", "piccoli", 234, 270, "B", "grandi", 55, 80)',
      'calcoli |> mutate(quota = successi / casi)', 'calcoli |> summarise(quota = sum(successi) / sum(casi), .by = trattamento)', 'w <- ' + S.sev / 100 + '   # quota di calcoli grandi nel gruppo A', 'c(A = (1 - w) * 81 / 87 + w * 192 / 263, B = 289 / 350)', '']).join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: '<h3>Frequenze attese e X²</h3><div class="eq" data-tex="E_{ij} = \\frac{n_{i\\cdot}\\, n_{\\cdot j}}{n} \\qquad X^2 = \\sum_{i,j} \\frac{(O_{ij} - E_{ij})^2}{E_{ij}}"></div><p>Se righe e colonne sono indipendenti e n è grande, X² segue circa una χ² con (r − 1)(k − 1) gradi di libertà.</p>' +
      '<h3>Forza del legame</h3><div class="eq" data-tex="V = \\sqrt{\\frac{X^2}{n\\,(\\min(r, k) - 1)}}"></div><p>Nelle tabelle 2 × 2 si usano anche la differenza fra proporzioni, il rischio relativo e l’odds ratio.</p>' +
      '<div class="callout warn">Le celle devono contenere conteggi di unità distinte. Percentuali, o più risposte della stessa persona, non vanno inserite in un test χ².</div>' }); },
    adv: function () { return el('div.prose', { html: '<h3>Da dove vengono i gradi di libertà</h3><p>Il modello libero ha rk − 1 parametri, quello di indipendenza (r − 1) + (k − 1): la differenza è (r − 1)(k − 1). La statistica del rapporto di verosimiglianza G² = 2ΣO log(O/E) ha lo stesso limite.</p>' +
      '<h3>Test esatto di Fisher</h3><div class="eq" data-tex="P(n_{11} = a \\mid \\text{margini}) = \\frac{\\binom{n_{1\\cdot}}{a}\\binom{n_{2\\cdot}}{n_{\\cdot 1} - a}}{\\binom{n}{n_{\\cdot 1}}}"></div><p>Condizionando ai margini il parametro di disturbo scompare. La legge è discreta: il livello reale è al più α, spesso molto meno. Test non condizionati (Barnard, Boschloo) sono in genere più potenti.</p>' +
      '<h3>Media di X² e distorsione di V</h3><p>Sotto indipendenza, dati margini non nulli, E(X²) = (r − 1)(k − 1) n/(n − 1). Quindi E(V²) è circa (r − 1)(k − 1)/[(n − 1)(min(r, k) − 1)] &gt; 0; Bergsma (2013) propone una correzione.</p>' +
      '<h3>Quando aggregare</h3><p>Se la variabile che divide i sottogruppi influenza sia il trattamento sia l’esito, si confrontano i gruppi a parità di quella variabile. Se invece è una conseguenza del trattamento, dividere può introdurre un errore. La scelta dipende dal meccanismo, non dalla tabella.</p>' }); }
  };

  function restart() { run.stop(); S = newState(S); legends(); interpretation(); R.code.refresh(); render(true); run.refresh(); buildPrediction(); }
  function render(full) {
    [drawTable, drawChi, drawRates, drawSimpson].forEach(function (fn, i) { if (!full && i === 3) return; SA.plot.live(R.fig[i], full, fn); });
    if (full || run.due('tbl', 200)) updateTable();
  }
  function st() { return S; }
  function buildControls() {
    R.ctrl.innerHTML = ''; var dec = function (v) { return T(String(v).replace('.', ','), String(v)); };
    R.ctrl.append(K.pair(K.select('Dimensioni', st, 'dim', ['2x2', '2x3', '3x3'], restart, ['2 × 2', '2 × 3', '3 × 3']), K.select('Numerosità n', st, 'n', [20, 40, 100, 400, 1000], restart)),
      SA.ui.slider('Associazione vera (V di Cramér)', { min: 0, max: 0.25, step: 0.05, value: S.V, format: function (v) { return SA.fmt(v, 2); }, onchange: function (v) { S.V = v; restart(); } }),
      K.select('Probabilità della prima colonna', st, 'c', [0.1, 0.3, 0.5], restart, [0.1, 0.3, 0.5].map(dec)),
      SA.ui.slider('Calcoli grandi nel gruppo A (Simpson)', { min: 0, max: 100, step: 5, value: S.sev, format: function (v) { return v + '%'; }, oninput: function (v) { S.sev = v; drawSimpson(); }, onchange: function (v) { S.sev = v; R.code.refresh(); drawSimpson(); } }),
      K.pair(K.select('Repliche B', st, 'B', [200, 1000, 5000], restart), K.seedField(st, restart)));
    run.controls('Una tabella').forEach(function (n) { R.ctrl.appendChild(n); });
  }
  SA.registerLab('contingenza', {
    challengeEvidence: function () { return { label: 'Frequenza di rifiuto del test χ²', value: S && S.k ? S.rej[0] / S.k : NaN, bounds: [0, 1] }; },
    mount: function (page, info) {
      el = SA.ui.el; S = newState(S); updPred = null;
      run = SA.ui.runner({ count: function () { return [S.k, S.B, 'tabelle']; }, coop: true, step: step, render: render, done: function () { return S.k >= S.B; }, progress: function () { return S.k / S.B; }, reset: function () { S = newState(S); } });
      R = K.mount(page, info, { title: 'Tabelle di contingenza', theory: THEORY, codeR: codeR,
        lede: 'Due variabili qualitative incrociate: quanto le frequenze si allontanano dall’indipendenza, e quanto conta davvero quel legame.',
        question: 'Due caratteri qualitativi sono legati o la tabella è compatibile con l’indipendenza?', experiment: T('Tabelle estratte da una popolazione nota', 'Tables drawn from a known population'),
        figures: [T('Osservato e atteso', 'Observed and expected'), T('La statistica X²', 'The X² statistic'), T('Quanto spesso ogni test rifiuta', 'How often each test rejects'), T('Il paradosso di Simpson (dati reali)', 'Simpson’s paradox (real data)')],
        columns: [T('Quantità', 'Quantity'), T('Teoria', 'Theory'), T('Simulazione ± 1,96 e.s.', 'Simulation ± 1.96 s.e.'), T('Natura', 'Status')],
        csv: [['Dati CSV', function () { return 'statatlas_lab13_seed' + S.seed + '.csv'; }, function () { var d = dims(), A = analyse(S.tab, d[0], d[1]); return [['riga', 'colonna', 'osservata', 'attesa']].concat(S.tab.map(function (v, i) { return [Math.floor(i / d[1]) + 1, i % d[1] + 1, v, A.e[i]]; })); }]],
        png: function () { return ['statatlas_lab13.png', T('Tabelle di contingenza', 'Contingency tables'), S.dim + ' · n = ' + S.n + ' · V = ' + S.V + ' · seed ' + S.seed]; },
        deeper: T('Gradi di libertà, test condizionati, quando aggregare (livello avanzato)', 'Degrees of freedom, conditional tests, when to aggregate (advanced level)'),
        rTitle: T('Stesse tabelle, stessi test', 'Same tables, same tests'), rNote: T('Richiede R ≥ 4.1 e tidyverse.', 'Requires R ≥ 4.1 and tidyverse.'), rFile: 'statatlas_lab13_contingenza.R' });
      R.simpson = el('span.muted'); buildControls(); buildPrediction(); legends(); interpretation(); render(true); run.refresh();
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { run.stop(); document.removeEventListener('keydown', run.key); },
    redraw: function () { legends(); render(true); }
  });
})();
