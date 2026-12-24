/* StatAtlas · Lab 20 — Regressione sulle componenti principali (PCR) e minimi quadrati parziali (PLS) */
(function () {
  var K = SA.labKit, T = K.t, el, S, R, run, updPred, FOLDS = 5;
  var COR = { low: { it: 'Bassa', en: 'Low', d: 0.9 }, mid: { it: 'Media', en: 'Medium', d: 0.7 }, high: { it: 'Alta', en: 'High', d: 0.45 } };
  var SIG = ['first', 'low', 'all'];
  function weak(p) { return Math.min(5, p); } // direzione a bassa varianza: la quinta

  /* X = Z D^{1/2} Vᵀ: V base ortonormale di coseni (DCT-II), λ_j ∝ d^{j−1} con somma p. Il segnale è θ sui punteggi standardizzati,
   * con varianza 1; σ² = (1 − R²)/R². Tutto è noto, quindi l'errore di previsione di ogni stima si calcola esattamente. */
  function design(s) {
    var p = s.p, d = COR[s.cor].d, V = [], lam = [], sum = 0, i, j, th = new Array(p).fill(0), b = new Array(p).fill(0);
    for (j = 0; j < p; j++) { lam.push(Math.pow(d, j)); sum += lam[j]; } lam = lam.map(function (v) { return v * p / sum; });
    for (i = 0; i < p; i++) { V.push([]); for (j = 0; j < p; j++) V[i].push(Math.sqrt((j ? 2 : 1) / p) * Math.cos(Math.PI * (i + 0.5) * j / p)); }
    if (s.sig === 'first') th[0] = 1; else if (s.sig === 'low') th[weak(p) - 1] = 1; else for (j = 0; j < p; j++) th[j] = 1 / Math.sqrt(p);
    for (i = 0; i < p; i++) for (j = 0; j < p; j++) b[i] += V[i][j] * th[j] / Math.sqrt(lam[j]);
    var cor = 0, c = 0, C = function (a, e) { var q = 0; for (var z = 0; z < p; z++) q += V[a][z] * V[e][z] * lam[z]; return q; };
    for (i = 0; i < p; i++) for (j = i + 1; j < p; j++) { cor += Math.abs(C(i, j)) / Math.sqrt(C(i, i) * C(j, j)); c++; }
    return { V: V, lam: lam, th: th, b: b, cor: cor / c, s2: (1 - s.r2) / s.r2 };
  }
  function newState(prev) {
    var s = { n: 50, p: 10, cor: 'mid', sig: 'low', r2: 0.5, B: 200, seed: 2026, pred: null };
    if (prev) for (var k in s) if (prev[k] !== undefined) s[k] = prev[k];
    s.D = design(s); s.g = new SA.RRNG(s.seed); s.k = 0; s.last = null; s.sum = { pcr: new Array(s.p + 1).fill(0), pls: new Array(s.p + 1).fill(0) };
    s.pick = { pcr: new Array(s.p + 1).fill(0), pls: new Array(s.p + 1).fill(0) }; s.risk = { pcr: 0, pls: 0 }; return s;
  }

  function centre(X, y, id) {
    var n = id.length, p = X[0].length, m = new Array(p).fill(0), my = 0; id.forEach(function (i) { my += y[i] / n; for (var j = 0; j < p; j++) m[j] += X[i][j] / n; });
    return { m: m, my: my, X: id.map(function (i) { return X[i].map(function (v, j) { return v - m[j]; }); }), y: id.map(function (i) { return y[i] - my; }) };
  }
  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  /* coefficienti per k = 0…p. PCR: autovettori di XᵀX; PLS1: algoritmo NIPALS con deflazione di X */
  function pcr(c) {
    var p = c.m.length, G = [], i, j, z, w = new Array(p).fill(0); for (i = 0; i < p; i++) { G.push([]); for (j = 0; j < p; j++) { var s = 0; for (z = 0; z < c.X.length; z++) s += c.X[z][i] * c.X[z][j]; G[i].push(s); } for (z = 0; z < c.X.length; z++) w[i] += c.X[z][i] * c.y[z]; }
    var E = SA.la ? SA.la.symEig(G) : SA.linalg.symEig(G), out = [new Array(p).fill(0)], b = new Array(p).fill(0);
    for (j = 0; j < p; j++) { var v = E.vectors.map(function (r) { return r[j]; }), g = dot(v, w) / E.values[j]; b = b.map(function (q, h) { return q + g * v[h]; }); out.push(b); }
    out.w1 = E.vectors.map(function (r) { return r[0]; }); out.values = E.values; return out;
  }
  function pls(c) {
    var p = c.m.length, X = c.X.map(function (r) { return r.slice(); }), n = X.length, Rm = [], P = [], out = [new Array(p).fill(0)], b = new Array(p).fill(0), h, i, j;
    for (h = 0; h < p; h++) {
      var w = new Array(p).fill(0); for (i = 0; i < n; i++) for (j = 0; j < p; j++) w[j] += X[i][j] * c.y[i];
      var nw = Math.sqrt(dot(w, w)); if (!(nw > 1e-12)) { out.push(b); continue; } w = w.map(function (v) { return v / nw; }); if (h === 0) out.w1 = w.slice();
      var t = X.map(function (r) { return dot(r, w); }), tt = dot(t, t), pl = new Array(p).fill(0); for (i = 0; i < n; i++) for (j = 0; j < p; j++) pl[j] += X[i][j] * t[i] / tt;
      var q = dot(t, c.y) / tt, r = w.slice(); Rm.forEach(function (u, z) { var a = dot(P[z], w); r = r.map(function (v, e) { return v - a * u[e]; }); });
      for (i = 0; i < n; i++) for (j = 0; j < p; j++) X[i][j] -= t[i] * pl[j]; P.push(pl); Rm.push(r); b = b.map(function (v, e) { return v + q * r[e]; }); out.push(b);
    } return out;
  }
  /* errore atteso su una nuova osservazione, dato il campione: σ² + (b̂ − β)ᵀ Σ (b̂ − β) + (errore sull'intercetta)² */
  function risk(b, c) {
    var D = S.D, p = S.p, d = b.map(function (v, i) { return v - D.b[i]; }), s = D.s2, j, i; for (j = 0; j < p; j++) { var u = 0; for (i = 0; i < p; i++) u += D.V[i][j] * d[i]; s += D.lam[j] * u * u; }
    var a = c.my - dot(c.m, b); return s + a * a;
  }
  function step() {
    if (S.k >= S.B) return false;
    var n = S.n, p = S.p, D = S.D, X = [], y = [], i, j, k;
    for (i = 0; i < n; i++) { var z = []; for (j = 0; j < p; j++) z.push(SA.qnorm(S.g.unif())); var e = SA.qnorm(S.g.unif()); X.push(D.V.map(function (v) { var s = 0; for (var h = 0; h < p; h++) s += v[h] * Math.sqrt(D.lam[h]) * z[h]; return s; })); y.push(dot(z, D.th) + Math.sqrt(D.s2) * e); }
    var fold = SA.rs.folds(S.g, n, FOLDS), all = X.map(function (_, q) { return q; }), cv = { pcr: new Array(p + 1).fill(0), pls: new Array(p + 1).fill(0) };
    for (var f = 1; f <= FOLDS; f++) {
      var c = centre(X, y, all.filter(function (q) { return fold[q] !== f; })), M = { pcr: pcr(c), pls: pls(c) };
      all.forEach(function (q) { if (fold[q] !== f) return; var x = X[q].map(function (v, h) { return v - c.m[h]; }); ['pcr', 'pls'].forEach(function (m) { for (k = 0; k <= p; k++) { var r = y[q] - c.my - dot(x, M[m][k]); cv[m][k] += r * r / n; } }); });
    }
    var full = centre(X, y, all), fit = { pcr: pcr(full), pls: pls(full) }, L = { X: X, y: y, c: full, fit: fit, cv: cv, risk: {}, k: {} };
    ['pcr', 'pls'].forEach(function (m) {
      L.risk[m] = fit[m].map(function (b) { return risk(b, full); }); L.k[m] = 0; for (k = 1; k <= p; k++) if (cv[m][k] < cv[m][L.k[m]] - 1e-12) L.k[m] = k;
      L.risk[m].forEach(function (v, q) { S.sum[m][q] += v; }); S.pick[m][L.k[m]]++; S.risk[m] += L.risk[m][L.k[m]];
    });
    S.last = L; S.k++; return true;
  }
  function olsRisk() { var n = S.n, p = S.p; return n > p + 2 ? S.D.s2 * (1 + 1 / n) * (n - 2) / (n - p - 2) : NaN; }

  /* ---------- grafici ---------- */
  function drawPlane() {
    var P = SA.plot, D = S.D, m = weak(S.p) - 1, sx = Math.sqrt(D.lam[0]), sy = Math.sqrt(D.lam[m]), r = 3.4 * Math.max(sx, sy), F = P.frame(R.fig[0], { W: 480, H: 400, x: [-r, r], y: [-r, r], xTicks: 5, xlabel: T('direzione di massima varianza', 'direction of largest variance'), ylabel: T('direzione a bassa varianza', 'low-variance direction'), label: T('Predittori proiettati su due direzioni', 'Predictors projected onto two directions') }), t = F.t, g = F.g, L = S.last;
    if (!L) { P.text(g, F.W / 2, F.y(0) - 10, T('premi Avvia per estrarre un campione', 'press Start to draw a sample'), { 'text-anchor': 'middle', fill: t.ink_3, 'font-size': 13 }); return; }
    var up = [], dn = [], col = function (j) { return D.V.map(function (v) { return v[j]; }); }, v0 = col(0), vm = col(m);
    L.X.forEach(function (x, i) { var q = [F.x(dot(x, v0)), F.y(dot(x, vm))]; (L.y[i] > L.c.my ? up : dn).push(q); });
    P.dots(g, dn, 3.6, t.c1, 0.5); P.tris(g, up, 8, t.accent);
    [[L.fit.pcr.w1, t.c1, 'PCR'], [L.fit.pls.w1, t.c3, 'PLS']].forEach(function (q, h) {
      var a = dot(q[0], v0), b = dot(q[0], vm), s = Math.sqrt(a * a + b * b) || 1; if (a < 0 || (Math.abs(a) < 0.1 && b < 0)) { a = -a; b = -b; } var ex = 0.86 * r * a / s, ey = 0.86 * r * b / s;
      P.svg('line', { x1: F.x(-ex), y1: F.y(-ey), x2: F.x(ex), y2: F.y(ey), stroke: q[1], 'stroke-width': 3, 'stroke-dasharray': h ? '7 4' : null }, g); P.text(g, F.x(ex), F.y(ey) - 8, q[2], { 'text-anchor': 'middle', fill: q[1], 'font-weight': 700, 'font-size': 13 });
    });
  }
  function drawRisk() {
    var P = SA.plot, s2 = S.D.s2, base = s2 + 1, top = base * 1.15, avg = function (m) { return S.sum[m].map(function (v) { return v / S.k; }); }; if (S.k) ['pcr', 'pls'].forEach(function (m) { avg(m).forEach(function (v) { top = Math.max(top, Math.min(v * 1.08, base * 2.2)); }); });
    var F = P.frame(R.fig[1], { W: 720, H: 330, x: [0, S.p], y: [0, +top.toPrecision(2)], xTicks: Math.min(10, S.p), xlabel: T('componenti usate k', 'components used k'), ylabel: T('errore di previsione', 'prediction error'), label: T('Errore di previsione secondo il numero di componenti', 'Prediction error by number of components') }), t = F.t, g = F.g, o = olsRisk();
    P.svg('line', { x1: F.x(0), x2: F.x(S.p), y1: F.y(s2), y2: F.y(s2), stroke: t.ink, 'stroke-dasharray': '3 4', 'stroke-width': 1.3 }, g); P.text(g, F.m.l + 8, F.y(s2) + 15, T('rumore irriducibile σ²', 'irreducible noise σ²'), { fill: t.ink_2, 'font-size': 11.5 });
    if (isFinite(o) && o < F.y.domain[1]) P.marker(g, 'diamond', F.x(S.p), F.y(o), 14, t.c_theory, t.card);
    [['pcr', t.c1, null], ['pls', t.c3, '7 4']].forEach(function (q) {
      if (S.last) P.svg('path', { d: P.path(S.last.risk[q[0]].map(function (v, k) { return [F.x(k), F.y(Math.min(F.y.domain[1], v))]; })), fill: 'none', stroke: q[1], 'stroke-width': 1.2, 'stroke-opacity': 0.4 }, g);
      if (S.k) { var a = avg(q[0]), k0 = a.indexOf(Math.min.apply(null, a)); P.svg('path', { d: P.path(a.map(function (v, k) { return [F.x(k), F.y(Math.min(F.y.domain[1], v))]; })), fill: 'none', stroke: q[1], 'stroke-width': 2.6, 'stroke-dasharray': q[2] }, g); P.marker(g, 'circle', F.x(k0), F.y(a[k0]), 13, t.card, q[1]); }
    });
  }
  function bars(i, A, B, ylab, xlab, label, max, from) {
    var P = SA.plot, k = A.length, F = P.frame(R.fig[i], { W: 720, H: 280, x: [from - 0.6, k - 0.4], y: [0, max], xTicks: Math.min(10, k), xlabel: xlab, ylabel: ylab, label: label }), t = F.t, w = (F.x(1) - F.x(0)) * 0.36;
    [[A, t.c1, -1], [B, t.c3, 0]].forEach(function (q) { q[0].forEach(function (v, j) { if (v > 0) P.svg('rect', { x: F.x(j) + q[2] * w, y: F.y(v), width: w * 0.94, height: F.y(0) - F.y(v), fill: q[1], 'fill-opacity': q[2] ? 0.75 : 0.45, stroke: q[1] }, F.g); }); });
  }
  function drawPick() {
    var f = function (m) { return S.pick[m].map(function (v) { return S.k ? v / S.k : 0; }); }, a = f('pcr'), b = f('pls'), mx = Math.max.apply(null, a.concat(b).concat([0.3]));
    bars(2, a, b, T('quota di campioni', 'share of samples'), T('componenti scelte dalla validazione incrociata', 'components chosen by cross-validation'), T('Numero di componenti scelto', 'Number of components chosen'), Math.min(1, Math.ceil(mx * 11) / 10), 0);
  }
  function drawVar() { // quota di varianza di X e quota del segnale lungo ogni direzione di popolazione
    var lam = [0].concat(S.D.lam.map(function (v) { return v / S.p; })), th = [0].concat(S.D.th.map(function (v) { return v * v; }));
    bars(3, lam, th, T('quota', 'share'), T('componente principale della popolazione', 'population principal component'), T('Varianza dei predittori e segnale', 'Predictor variance and signal'), 1, 1);
  }
  function legends() {
    var t = SA.theme(), two = [K.swatch(t.c1, null, null, 'PCR'), K.swatch(t.c3, '7 4', null, 'PLS')];
    K.legend(R.leg[0], [el('span', el('b', { style: 'color:' + t.accent }, '▲'), T(' y sopra la media', ' y above the mean')), el('span', el('b', { style: 'color:' + t.c1 }, '●'), T(' y sotto la media', ' y below the mean')), el('span.muted', T('linee: prima direzione scelta', 'lines: first direction chosen'))]);
    K.legend(R.leg[1], two.concat([K.swatch(t.c_theory, null, 'diamond', T('minimi quadrati, valore esatto', 'least squares, exact value')), el('span.muted', T('cerchi: minimo della media', 'circles: minimum of the average'))]));
    K.legend(R.leg[2], [K.block(t.c1, 'PCR', 0.75), K.block(t.c3, 'PLS', 0.5)]);
    K.legend(R.leg[3], [K.block(t.c1, T('varianza di X', 'variance of X'), 0.75), K.block(t.c3, T('segnale per y', 'signal for y'), 0.5)]);
  }
  function updateTable() {
    var f = SA.fmt, k = S.k, avg = function (m, q) { return k ? f(S.sum[m][q] / k, 3) : '—'; }, best = function (m) { var a = S.sum[m], q = a.indexOf(Math.min.apply(null, a)); return k ? f(a[q] / k, 3) + ' (k = ' + q + ')' : '—'; }, o = olsRisk();
    R.tbody.innerHTML = '';
    R.tbody.append(K.row([T('Rumore irriducibile σ²', 'Irreducible noise σ²'), f(S.D.s2, 3), '—', '—'], 'exact'),
      K.row([T('Errore senza predittori (k = 0)', 'Error without predictors (k = 0)'), f((S.D.s2 + 1) * (1 + 1 / S.n), 3), avg('pcr', 0), avg('pls', 0)], 'exact'),
      K.row([T('Errore con una componente', 'Error with one component'), '—', avg('pcr', 1), avg('pls', 1)], 'mc'),
      K.row([T('Errore con tutte le componenti (minimi quadrati)', 'Error with all components (least squares)'), f(o, 3), avg('pcr', S.p), avg('pls', S.p)], 'exact'),
      K.row([T('Errore minimo e numero di componenti', 'Smallest error and number of components'), '—', best('pcr'), best('pls')], 'mc'),
      K.row([T('Errore con k scelto dalla validazione incrociata', 'Error with k chosen by cross-validation'), '—', k ? f(S.risk.pcr / k, 3) : '—', k ? f(S.risk.pls / k, 3) : '—'], 'mc'));
    R.kpi.innerHTML = '';
    R.kpi.append(K.kpi(f(S.D.cor, 2), T('correlazione media in valore assoluto fra i predittori', 'mean absolute correlation between predictors')), K.kpi(f(100 * S.D.lam[0] / S.p, 0) + '%', T('varianza dei predittori sulla prima componente', 'predictor variance on the first component')),
      K.kpi(S.last ? S.last.k.pcr + ' · ' + S.last.k.pls : '—', T('componenti scelte nell’ultimo campione: PCR · PLS', 'components chosen in the latest sample: PCR · PLS')), K.kpi(k + ' / ' + S.B, T('campioni di training', 'training samples')));
    if (updPred) updPred();
  }
  function buildPrediction() {
    updPred = K.predict(R.pred, { id: '20', get: function () { return S.pred; }, set: function (v) { S.pred = v; },
      question: T('La prima componente principale spiega gran parte della varianza dei predittori. È anche la più utile per prevedere y?', 'The first principal component explains much of the predictors’ variance. Is it also the most useful for predicting y?'),
      options: [['yes', T('Sì, sempre', 'Yes, always')], ['no', T('Non necessariamente: dipende da dove sta il segnale', 'Not necessarily: it depends on where the signal lies')], ['never', T('No, mai', 'No, never')]],
      feedback: function (v) { return { ok: v === 'no', text: T('Le componenti principali guardano solo X. Se y dipende da una direzione a bassa varianza, PCR la trova tardi. PLS sceglie le direzioni usando anche y, quindi ci arriva prima, ma paga questa libertà con più variabilità.', 'Principal components look only at X. If y depends on a low-variance direction, PCR reaches it late. PLS also uses y to choose its directions, so it gets there sooner, but it pays for that freedom with more variability.') }; } });
  }
  function interpretation() {
    var m = { first: 'Il segnale è lungo la direzione di massima varianza: è il caso ideale per PCR, che lo trova con una sola componente.', low: 'Il segnale è lungo la ' + weak(S.p) + 'ª componente, che ha poca varianza: PCR deve prima accumulare le altre, PLS arriva prima.', all: 'Il segnale è distribuito su tutte le componenti: ogni componente scartata toglie un po’ di informazione, e il numero migliore bilancia distorsione e varianza.' }[S.sig];
    R.interp.innerHTML = '<p>Con predittori molto correlati i minimi quadrati hanno coefficienti instabili. PCR e PLS sostituiscono i predittori con poche <strong>combinazioni ortogonali</strong> e regrediscono y su quelle. PCR le sceglie per spiegare X; PLS per avere covarianza massima con y.</p><p>' + m + '</p>' +
      '<p>Con tutte le componenti i due metodi coincidono con i minimi quadrati: riducono la varianza solo se ci si ferma prima. Il numero di componenti si sceglie con la validazione incrociata, <strong>ripetendo dentro ogni fold</strong> la costruzione delle componenti.</p>' +
      '<p class="muted">PLS usa in genere meno componenti, ma questo non vuol dire che preveda meglio: spesso i due minimi sono vicini. Le componenti dipendono dalla scala: se i predittori hanno unità diverse, vanno standardizzati prima.</p>';
  }
  function codeR() {
    return K.rHead(SA.findLab('pcr-pls').lab.num, 'PCR e PLS').concat(['set.seed(' + S.seed + ')', 'n <- ' + S.n + '; p <- ' + S.p + '; decadimento <- ' + COR[S.cor].d + '; R2 <- ' + S.r2 + '; B <- ' + S.B + '; K <- ' + FOLDS, '',
      '# Popolazione: autovettori V (base di coseni) e autovalori lambda di Sigma, segnale theta sui punteggi standardizzati', 'V <- outer(seq_len(p), seq_len(p), \\(i, j) sqrt(if_else(j == 1, 1, 2) / p) * cos(pi * (i - 0.5) * (j - 1) / p))',
      'lambda <- decadimento^(0:(p - 1)); lambda <- lambda * p / sum(lambda)', 'theta <- ' + (S.sig === 'all' ? 'rep(1 / sqrt(p), p)' : 'as.numeric(seq_len(p) == ' + (S.sig === 'first' ? 1 : weak(S.p)) + ')'), 'beta <- drop(V %*% (theta / sqrt(lambda))); sigma2 <- (1 - R2) / R2', '',
      '# Coefficienti per k = 0, ..., p componenti (colonne)', 'pcr <- function(X, y) { e <- eigen(crossprod(X), symmetric = TRUE); g <- drop(crossprod(e$vectors, crossprod(X, y))) / e$values', '  cbind(0, t(apply(sweep(e$vectors, 2, g, "*"), 1, cumsum))) }',
      'pls <- function(X, y) {                      # PLS1, algoritmo NIPALS', '  R <- P <- matrix(0, p, 0); b <- numeric(p); out <- matrix(0, p, p + 1)', '  for (h in seq_len(p)) {', '    w <- drop(crossprod(X, y)); w <- w / sqrt(sum(w^2)); s <- drop(X %*% w); q <- sum(s * y) / sum(s^2)', '    r <- w; for (j in seq_len(ncol(R))) r <- r - sum(P[, j] * w) * R[, j]',
      '    l <- drop(crossprod(X, s)) / sum(s^2); X <- X - tcrossprod(s, l); P <- cbind(P, l); R <- cbind(R, r)', '    b <- b + q * r; out[, h + 1] <- b', '  }', '  out', '}',
      'metodi <- list(pcr = pcr, pls = pls)', 'errore <- function(b, m, my) sigma2 + colSums(lambda * crossprod(V, b - beta)^2) + (my - drop(m %*% b))^2   # atteso su nuovi dati, esatto', '',
      'replica <- function() {', '  U <- qnorm(matrix(runif(n * (p + 1)), ncol = p + 1, byrow = TRUE)); Z <- U[, seq_len(p)]', '  X <- Z %*% (sqrt(lambda) * t(V)); y <- drop(Z %*% theta) + sqrt(sigma2) * U[, p + 1]', '  fold <- sample(rep_len(seq_len(K), n)); m <- colMeans(X); my <- mean(y); Xc <- sweep(X, 2, m)',
      '  map(metodi, \\(f) {', '    cv <- rowSums(sapply(seq_len(K), \\(k) { tr <- fold != k; mk <- colMeans(X[tr, ]); b <- f(sweep(X[tr, ], 2, mk), y[tr] - mean(y[tr]))', '      colSums((y[!tr] - mean(y[tr]) - sweep(X[!tr, , drop = FALSE], 2, mk) %*% b)^2) })) / n', '    e <- errore(f(Xc, y - my), m, my); tibble(k = 0:p, errore = e, scelto = k == which.min(cv) - 1)', '  }) |> list_rbind(names_to = "metodo")', '}',
      'sim <- map(seq_len(B), \\(i) replica()) |> list_rbind(names_to = "campione")', '', 'medie <- sim |> summarise(errore = mean(errore), .by = c(metodo, k))', 'medie |> pivot_wider(names_from = metodo, values_from = errore)',
      'scelti <- sim |> filter(scelto) |> summarise(errore_cv = mean(errore), k_medio = mean(k), .by = metodo)', 'scelti', 'c(rumore = sigma2, minimi_quadrati = sigma2 * (1 + 1 / n) * (n - 2) / (n - p - 2))   # valori esatti', ''],
      K.R_THEME, ['ggplot(medie, aes(k, errore, colour = metodo, linetype = metodo)) + geom_line(linewidth = 1) + geom_point() + geom_hline(yintercept = sigma2, linetype = "dotted") +', '  scale_colour_manual(values = c(pcr = "#0072B2", pls = "#009E73")) + labs(title = "Errore di previsione e numero di componenti", x = "componenti usate", y = "errore medio") + theme_statatlas()', '',
      '# Pacchetto pls (se installato): stesse stime con pls::pcr() e pls::plsr(method = "oscorespls")', '']).join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: '<h3>Regredire su poche componenti</h3><div class="eq" data-tex="z_h = X w_h, \\qquad \\hat{y} = \\bar{y} + \\sum_{h=1}^{k} \\hat{\\gamma}_h z_h"></div><p>PCR prende come w<sub>h</sub> gli autovettori della covarianza di X. PLS cerca, a ogni passo, la direzione che ha la covarianza più alta con y, ortogonale a quelle già usate.</p>' +
      '<h3>Quando servono</h3><p>Predittori numerosi e correlati: spettri, sensori, questionari. Con pochi predittori poco correlati i minimi quadrati vanno bene.</p>' +
      '<div class="callout warn">Varianza alta non significa utilità per la previsione. E nessuno dei due metodi seleziona variabili: ogni componente le usa tutte. Per la selezione serve il lasso.</div>' }); },
    adv: function () { return el('div.prose', { html: '<h3>PCR come filtro</h3><p>Con la decomposizione X = UDVᵀ i minimi quadrati sono Σ (uⱼᵀy/dⱼ) vⱼ. PCR tiene i primi k termini e azzera gli altri; la ridge li moltiplica per dⱼ²/(dⱼ² + λ): un filtro graduale invece che netto.</p>' +
      '<h3>PLS e sottospazi di Krylov</h3><div class="eq" data-tex="\\hat{\\beta}_{PLS}^{(k)} = \\argmin_{b \\in \\mathcal{K}_k} \\|y - Xb\\|^2, \\quad \\mathcal{K}_k = \\mathrm{span}\\{s, Ss, \\dots, S^{k-1}s\\}"></div><p>con S = XᵀX e s = Xᵀy. Per questo, a parità di k, PLS si adatta al training almeno quanto PCR. La stima non è lineare in y, quindi i gradi di libertà effettivi superano k (Krämer e Sugiyama, 2011).</p>' +
      '<h3>Errore di previsione</h3><p>Dato il campione, l’errore atteso su nuovi dati è σ² + (b̂ − β)ᵀΣ(b̂ − β) più il quadrato dell’errore sull’intercetta: qui Σ e β sono noti e il calcolo è esatto. Con predittori normali i minimi quadrati hanno errore medio σ²(1 + 1/n)(n − 2)/(n − p − 2).</p>' +
      '<h3>Molti predittori</h3><p>Se p cresce con n, la prima direzione di PLS può non essere consistente quando la maggior parte dei predittori è rumore: è il motivo delle versioni sparse.</p>' }); }
  };

  function restart() { run.stop(); S = newState(S); legends(); interpretation(); R.code.refresh(); render(true); run.refresh(); buildPrediction(); }
  function render(full) { [drawPlane, drawRisk, drawPick, drawVar].forEach(function (fn, i) { if (!full && i === 3) return; SA.plot.live(R.fig[i], full, fn); }); if (full || run.due('tbl', 200)) updateTable(); }
  function st() { return S; }
  function buildControls() {
    var c = Object.keys(COR), dec = function (v) { return T(String(v).replace('.', ','), String(v)); }; R.ctrl.innerHTML = '';
    R.ctrl.append(K.select('Dove sta il segnale', st, 'sig', SIG, restart, [T('Nella prima componente', 'In the first component'), T('In una componente a bassa varianza', 'In a low-variance component'), T('In tutte le componenti', 'In all components')]),
      K.select('Correlazione tra i predittori', st, 'cor', c, restart, c.map(function (k) { return T(COR[k].it, COR[k].en); })), K.pair(K.select('n training', st, 'n', [25, 50, 100, 250], restart), K.select('Predittori p', st, 'p', [6, 10, 15], restart)),
      K.select('Quota di varianza spiegabile (R²)', st, 'r2', [0.2, 0.5, 0.8], restart, [0.2, 0.5, 0.8].map(dec)), K.pair(K.select('Campioni B', st, 'B', [50, 200, 1000], restart), K.seedField(st, restart)));
    run.controls('Un campione').forEach(function (n) { R.ctrl.appendChild(n); });
  }
  SA.registerLab('pcr-pls', {
    challengeEvidence: function () { return { label: 'Errore di previsione della PCR con una componente', value: S && S.last ? S.last.risk.pcr[1] : NaN, bounds: [0, 1e4] }; },
    mount: function (page, info) {
      el = SA.ui.el; S = newState(S); updPred = null;
      run = SA.ui.runner({ count: function () { return [S.k, S.B, 'campioni']; }, coop: true, step: step, render: render, done: function () { return S.k >= S.B; }, progress: function () { return S.k / S.B; }, reset: function () { S = newState(S); } });
      R = K.mount(page, info, { title: 'PCR e PLS', theory: THEORY, codeR: codeR,
        lede: 'Molti predittori correlati, poche direzioni da scegliere: conviene guardare la loro varianza o il loro legame con la risposta?',
        question: 'Con molti predittori correlati, su quali combinazioni conviene regredire?', experiment: T('Stesso campione, due modi di scegliere le direzioni', 'Same sample, two ways of choosing directions'),
        figures: [T('La prima direzione di ciascun metodo', 'The first direction of each method'), T('Errore di previsione e componenti', 'Prediction error and components'), T('Quante componenti sceglie la validazione', 'How many components validation chooses'), T('Dove sta la varianza, dove sta il segnale', 'Where the variance is, where the signal is')],
        columns: [T('Quantità', 'Quantity'), T('Teoria', 'Theory'), 'PCR', 'PLS', T('Natura', 'Status')],
        csv: [['Dati CSV', function () { return 'statatlas_lab20_seed' + S.seed + '.csv'; }, function () { var h = ['y']; for (var j = 1; j <= S.p; j++) h.push('x' + j); return [h].concat(S.last ? S.last.X.map(function (x, i) { return [S.last.y[i]].concat(x); }) : []); }],
          ['Errori CSV', function () { return 'statatlas_lab20_errori.csv'; }, function () { return [['k', 'errore_pcr', 'errore_pls']].concat(S.sum.pcr.map(function (v, k) { return [k, S.k ? v / S.k : NaN, S.k ? S.sum.pls[k] / S.k : NaN]; })); }]],
        png: function () { return ['statatlas_lab20.png', 'PCR · PLS', 'n = ' + S.n + ' · p = ' + S.p + ' · seed ' + S.seed]; },
        deeper: T('Filtri spettrali, sottospazi di Krylov, gradi di libertà (livello avanzato)', 'Spectral filters, Krylov subspaces, degrees of freedom (advanced level)'),
        rTitle: T('Stessi campioni, stessi fold, stessi errori', 'Same samples, same folds, same errors'), rNote: T('Richiede R ≥ 4.1 e tidyverse.', 'Requires R ≥ 4.1 and tidyverse.'), rFile: 'statatlas_lab20_pcr_pls.R' });
      buildControls(); buildPrediction(); legends(); interpretation(); render(true); run.refresh();
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { run.stop(); document.removeEventListener('keydown', run.key); },
    redraw: function () { legends(); render(true); }
  });
})();
