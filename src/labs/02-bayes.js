/* StatAtlas · Lab 02 — Probabilità condizionata e teorema di Bayes: che cosa dice davvero un test diagnostico */
(function () {
  var K = SA.labKit, T = K.t, el, S, R, run, updPred;
  var PREV = [0.001, 0.005, 0.01, 0.05, 0.1, 0.3, 0.5];

  function newState(prev) {
    var s = { prev: 0.01, sens: 0.9, spec: 0.95, N: 1000, seed: 2026, pred: null };
    if (prev) for (var k in s) if (prev[k] !== undefined) s[k] = prev[k];
    s.g = new SA.RRNG(s.seed); s.k = 0; s.cell = new Uint8Array(s.N); // 0 sano −, 1 sano +, 2 malato −, 3 malato +
    s.n = [0, 0, 0, 0]; s.pp = [0, 0]; s.path = []; return s;
  }
  /* una persona: tre uniformi (stato, primo test, secondo test), sempre nello stesso ordine: come in R */
  function person() {
    var ill = S.g.unif() < S.prev, a = S.g.unif(), b = S.g.unif(), p = ill ? S.sens : 1 - S.spec, c = (ill ? 2 : 0) + (a < p ? 1 : 0);
    S.cell[S.k] = c; S.n[c]++; if (a < p && b < p) S.pp[ill ? 1 : 0]++; S.k++;
  }
  function step() {
    if (S.k >= S.N) return false;
    person();
    if (S.n[1] + S.n[3] && (S.k % Math.ceil(S.N / 1000) === 0 || S.k === S.N)) S.path.push([S.k, S.n[3] / (S.n[1] + S.n[3])]);
    return true;
  }
  function theory(prev) {
    var p = prev == null ? S.prev : prev, tp = p * S.sens, fp = (1 - p) * (1 - S.spec), pos = tp + fp, t2 = p * S.sens * S.sens, f2 = (1 - p) * (1 - S.spec) * (1 - S.spec);
    return { pos: pos, ppv: pos > 0 ? tp / pos : NaN, npv: (1 - p) * S.spec / (1 - pos), ppv2: t2 + f2 > 0 ? t2 / (t2 + f2) : NaN, lr: S.spec < 1 ? S.sens / (1 - S.spec) : Infinity, lrn: (1 - S.sens) / S.spec };
  }

  /* ---------- grafici ---------- */
  function cols(t) { return [t.rule_2, t.c2, t.c3, t.accent]; }
  function drawPeople() {
    var P = SA.plot, t = SA.theme(), cs = P.size(R.fig[0], 720, 300), W = cs ? cs.W : 720, nc = S.N === 100 ? (cs ? 10 : 20) : S.N === 1000 ? (cs ? 40 : 50) : (cs ? 80 : 125), nr = Math.ceil(S.N / nc), a = (W - 16) / nc, H = Math.round(a * nr) + 16;
    var old = R.fig[0].firstChild, root = P.svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': T('Una persona per quadratino: stato di salute ed esito del test', 'One square per person: health status and test result'), xmlns: 'http://www.w3.org/2000/svg', 'font-family': t.sans });
    var d = ['', '', '', '', ''], g = S.N > 1000 ? 0.4 : 1.2, q = a - g;
    for (var i = 0; i < S.N; i++) {
      var c = i < S.k ? S.cell[i] : 4, x = 8 + (i % nc) * a, y = 8 + Math.floor(i / nc) * a;
      d[c] += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h' + q.toFixed(1) + 'v' + q.toFixed(1) + 'h' + (-q).toFixed(1) + 'z';
    }
    var cc = cols(t);
    d.forEach(function (s, j) { if (s) P.svg('path', j < 4 ? { d: s, fill: cc[j], 'fill-opacity': j ? 0.95 : 0.55 } : { d: s, fill: 'none', stroke: t.rule, 'stroke-width': 0.6 }, root); });
    if (old) R.fig[0].replaceChild(root, old); else R.fig[0].appendChild(root);
  }
  /* albero delle frequenze naturali: valori attesi su una popolazione di riferimento */
  function drawTree() {
    var P = SA.plot, t = SA.theme(), cs = P.size(R.fig[1], 720, 270), W = cs ? cs.W : 720, H = 270, M = S.prev < 0.005 ? 10000 : 1000, th = theory(), ill = M * S.prev, ok = M - ill;
    var old = R.fig[1].firstChild, root = P.svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': T('Albero delle frequenze attese', 'Tree of expected frequencies'), xmlns: 'http://www.w3.org/2000/svg', 'font-family': t.sans, 'font-size': 13 });
    var f = function (v) { return SA.fmt(v, Math.abs(v - Math.round(v)) > 1e-9 ? 1 : 0); }, w = cs ? 74 : 128, h = 46;
    function node(x, y, v, lab, col, fill) {
      P.svg('rect', { x: x - w / 2, y: y, width: w, height: h, rx: 7, fill: col, 'fill-opacity': fill || 0.12, stroke: col, 'stroke-width': 1.4 }, root);
      P.text(root, x, y + 19, f(v), { 'text-anchor': 'middle', fill: t.ink, 'font-weight': 700, 'font-size': 15 });
      P.text(root, x, y + 36, lab, { 'text-anchor': 'middle', fill: t.ink_2, 'font-size': cs ? 10.5 : 12 });
    }
    function edge(x1, y1, x2, y2, s, side) {
      P.svg('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: t.rule_2, 'stroke-width': 1.5 }, root);
      P.text(root, (x1 + x2) / 2 + 6 * side, (y1 + y2) / 2 + 2, s, { 'text-anchor': side < 0 ? 'end' : 'start', fill: t.ink_3, 'font-size': 11.5 });
    }
    var pc = function (p) { return SA.fmt(100 * p, Math.abs(100 * p - Math.round(100 * p)) > 1e-9 ? 1 : 0) + '%'; }, X = [W / 2, W * 0.27, W * 0.73, W * 0.125, W * 0.375, W * 0.625, W * 0.875], Y = [6, 104, 206], c = cols(t);
    edge(X[0], Y[0] + h, X[1], Y[1], pc(S.prev), -1); edge(X[0], Y[0] + h, X[2], Y[1], pc(1 - S.prev), 1);
    edge(X[1], Y[1] + h, X[3], Y[2], pc(S.sens), -1); edge(X[1], Y[1] + h, X[4], Y[2], pc(1 - S.sens), 1);
    edge(X[2], Y[1] + h, X[5], Y[2], pc(1 - S.spec), -1); edge(X[2], Y[1] + h, X[6], Y[2], pc(S.spec), 1);
    node(X[0], Y[0], M, T('persone', 'people'), t.ink_3); node(X[1], Y[1], ill, T('malate', 'ill'), t.accent); node(X[2], Y[1], ok, T('sane', 'healthy'), t.ink_3);
    node(X[3], Y[2], ill * S.sens, T('test +', 'test +'), c[3], 0.3); node(X[4], Y[2], ill * (1 - S.sens), T('test −', 'test −'), c[2]); node(X[5], Y[2], ok * (1 - S.spec), T('test +', 'test +'), c[1], 0.3); node(X[6], Y[2], ok * S.spec, T('test −', 'test −'), c[0]);
    if (old) R.fig[1].replaceChild(root, old); else R.fig[1].appendChild(root);
    R.treeNote.textContent = T('Fra i positivi: ', 'Among the positives: ') + f(ill * S.sens) + ' / (' + f(ill * S.sens) + ' + ' + f(ok * (1 - S.spec)) + ') = ' + SA.fmt(100 * th.ppv, 1) + '%';
  }
  /* probabilità dopo il test in funzione della prevalenza; ascissa logaritmica (log₁₀ della prevalenza) */
  function drawCurves() {
    var P = SA.plot, F = P.frame(R.fig[2], { W: 720, H: 280, x: [-3, 0], y: [0, 1], xTicks: 1, xlabel: T('probabilità di malattia prima del test (scala logaritmica)', 'probability of disease before the test (log scale)'), ylabel: T('probabilità di malattia dopo il test', 'probability of disease after the test'), label: T('Probabilità dopo il test', 'Probability after the test') });
    var t = F.t, g = F.g, y0 = F.y(0);
    F.root.querySelectorAll('text').forEach(function (e) { if (/^−?[0-9,]+$/.test(e.textContent) && +e.getAttribute('y') > y0) e.setAttribute('fill-opacity', 0); }); // le tacche in log₁₀ sono sostituite da percentuali
    [[0.001, '0,1%'], [0.01, '1%'], [0.1, '10%'], [0.5, '50%']].forEach(function (q) {
      var x = F.x(Math.log10(q[0])); P.svg('line', { x1: x, x2: x, y1: F.m.t, y2: y0 + 5, stroke: t.rule_2, 'stroke-width': 0.8, 'stroke-dasharray': '2 4' }, g);
      P.text(g, x, y0 + 19, T(q[1], q[1].replace(',', '.')), { 'text-anchor': 'middle', fill: t.ink_3, 'font-size': 12 });
    });
    P.curve(F, function (x) { return Math.pow(10, x); }, -3, 0, { stroke: t.ink_3, 'stroke-dasharray': '3 3', 'stroke-width': 1.4 });
    P.curve(F, function (x) { return theory(Math.pow(10, x)).ppv; }, -3, -1e-6, { stroke: t.accent });
    P.curve(F, function (x) { return theory(Math.pow(10, x)).ppv2; }, -3, -1e-6, { stroke: t.c1, 'stroke-dasharray': '7 4' });
    P.curve(F, function (x) { return 1 - theory(Math.pow(10, x)).npv; }, -3, -1e-6, { stroke: t.c3, 'stroke-width': 1.8 });
    var x = F.x(Math.log10(S.prev)), th = theory();
    P.svg('line', { x1: x, x2: x, y1: F.m.t, y2: y0, stroke: t.ink, 'stroke-width': 1 }, g);
    P.marker(g, 'circle', x, F.y(th.ppv), 12, t.card, t.accent); P.marker(g, 'circle', x, F.y(1 - th.npv), 10, t.card, t.c3);
    P.text(g, x + 9, F.y(th.ppv) + (th.ppv > 0.85 ? 18 : -8), SA.fmt(100 * th.ppv, 1) + '%', { fill: t.accent, 'font-size': 13, 'font-weight': 700 });
  }
  function drawPath() {
    var P = SA.plot, th = theory(), F = P.frame(R.fig[3], { W: 720, H: 250, x: [0, S.N], y: [0, 1], xlabel: T('persone esaminate', 'people tested'), ylabel: T('quota di malati fra i positivi', 'share of ill among the positives'), label: T('Stima della probabilità di essere malati dato un test positivo', 'Estimated probability of being ill given a positive test') }), t = F.t, up = [], dn = [];
    for (var i = 1; i <= 80; i++) { var n = S.N * i / 80, e = 1.96 * Math.sqrt(th.ppv * (1 - th.ppv) / Math.max(1, n * th.pos)); up.push([F.x(n), F.y(Math.min(1, th.ppv + e))]); dn.push([F.x(n), F.y(Math.max(0, th.ppv - e))]); }
    P.svg('path', { d: P.path(up.concat(dn.reverse())) + 'Z', fill: t.c_theory, 'fill-opacity': 0.1 }, F.g);
    P.svg('line', { x1: F.x(0), x2: F.x(S.N), y1: F.y(th.ppv), y2: F.y(th.ppv), stroke: t.c_theory, 'stroke-width': 1.8 }, F.g);
    if (S.path.length) P.svg('path', { d: P.path(S.path.map(function (p) { return [F.x(p[0]), F.y(p[1])]; })), fill: 'none', stroke: t.accent, 'stroke-width': 2 }, F.g);
    else P.text(F.g, F.W / 2, F.y(0.5), T('nessun positivo finora', 'no positives so far'), { 'text-anchor': 'middle', fill: t.ink_3, 'font-size': 13 });
  }
  function legends() {
    var t = SA.theme(), c = cols(t);
    K.legend(R.leg[0], [K.block(c[3], T('malato, test +', 'ill, test +')), K.block(c[2], T('malato, test −', 'ill, test −')), K.block(c[1], T('sano, test +', 'healthy, test +')), K.block(c[0], T('sano, test −', 'healthy, test −'), 0.6)]);
    K.legend(R.leg[1], [R.treeNote]);
    K.legend(R.leg[2], [K.swatch(t.accent, null, null, T('dopo un test positivo', 'after a positive test')), K.swatch(t.c1, '7 4', null, T('dopo due positivi', 'after two positives')), K.swatch(t.c3, null, null, T('dopo un negativo', 'after a negative test')), K.swatch(t.ink_3, '3 3', null, T('nessun test', 'no test'))]);
    K.legend(R.leg[3], [K.swatch(t.accent, null, null, T('stima', 'estimate')), K.swatch(t.c_theory, null, null, T('valore di Bayes ± 1,96 e.s.', 'Bayes value ± 1.96 s.e.'))]);
  }

  function updateTable() {
    var th = theory(), f = SA.fmt, n = S.n, pos = n[1] + n[3], neg = n[0] + n[2], p2 = S.pp[0] + S.pp[1];
    var est = function (a, b) { if (!b) return '—'; var p = a / b; return f(p, 3) + ' ± ' + f(1.96 * Math.sqrt(p * (1 - p) / b), 3); };
    R.tbody.innerHTML = '';
    R.tbody.append(K.row(['P(test +)', f(th.pos, 4), est(pos, S.k)], 'exact'),
      K.row([T('P(malato | test +)', 'P(ill | test +)'), f(th.ppv, 4), est(n[3], pos)], 'exact'),
      K.row([T('P(sano | test −)', 'P(healthy | test −)'), f(th.npv, 4), est(n[0], neg)], 'exact'),
      K.row([T('P(malato | due test +)', 'P(ill | two tests +)'), f(th.ppv2, 4), est(S.pp[1], p2)], 'exact'));
    R.kpi.innerHTML = '';
    R.kpi.append(K.kpi(isFinite(th.lr) ? f(th.lr, 1) : '∞', T('rapporto di verosimiglianza di un positivo: sensibilità / (1 − specificità)', 'likelihood ratio of a positive: sensitivity / (1 − specificity)')),
      K.kpi(f(th.lrn, 3), T('rapporto di verosimiglianza di un negativo', 'likelihood ratio of a negative')),
      K.kpi(pos + ' / ' + S.k, T('positivi sulle persone esaminate', 'positives among the people tested')));
    if (updPred) updPred();
  }
  function buildPrediction() {
    var th = theory(), cls = function (p) { return p < 0.25 ? 'a' : p < 0.6 ? 'b' : p < 0.85 ? 'c' : 'd'; };
    updPred = K.predict(R.pred, { id: '02', get: function () { return S.pred; }, set: function (v) { S.pred = v; },
      question: T('Una persona presa a caso risulta positiva. Prevalenza ', 'A person chosen at random tests positive. Prevalence ') + SA.fmt(100 * S.prev, 1) + '%, ' + T('sensibilità ', 'sensitivity ') + SA.fmt(100 * S.sens, 0) + '%, ' + T('specificità ', 'specificity ') + SA.fmt(100 * S.spec, 1) + T('%. Con quale probabilità è malata?', '%. How likely is it that the person is ill?'),
      options: [['a', T('Meno del 25%', 'Less than 25%')], ['b', T('Tra 25% e 60%', 'Between 25% and 60%')], ['c', T('Tra 60% e 85%', 'Between 60% and 85%')], ['d', T('Più dell’85%', 'More than 85%')]],
      feedback: function (v) { return { ok: v === cls(th.ppv), text: T('La probabilità è ', 'The probability is ') + SA.fmt(100 * th.ppv, 1) + '%. ' + T('La sensibilità è P(test + | malato); qui serve P(malato | test +), che dipende anche da quanto è rara la malattia.', 'Sensitivity is P(test + | ill); what matters here is P(ill | test +), which also depends on how rare the disease is.') }; } });
  }
  function interpretation() {
    var th = theory(), f = SA.fmt;
    R.interp.innerHTML = '<p>La sensibilità risponde alla domanda «se sono malato, il test lo vede?». Chi riceve un positivo ha la domanda inversa: «se il test è positivo, sono malato?». Con questi valori la risposta è <strong>' + f(100 * th.ppv, 1) + '%</strong>, non ' + f(100 * S.sens, 0) + '%.</p>' +
      '<p>' + (S.prev <= 0.05 ? 'La malattia è rara: i sani sono così numerosi che anche pochi errori su di loro producono molti falsi positivi.' : 'Con una prevalenza così alta i falsi positivi pesano meno e un positivo è più informativo.') + ' Il test moltiplica le <em>quote</em> malato/sano per il rapporto di verosimiglianza (' + (isFinite(th.lr) ? f(th.lr, 1) : '∞') + '): non fornisce una probabilità da solo, aggiorna quella di partenza.</p>' +
      '<p>Un secondo test positivo porta la probabilità a ' + f(100 * th.ppv2, 1) + '%, ma solo se i due test sbagliano in modo <strong>indipendente dato lo stato di salute</strong>. Ripetere lo stesso esame sullo stesso campione di solito non basta.</p>' +
      '<p class="muted">La prevalenza da usare è quella del gruppo a cui appartiene la persona: in uno screening è bassa, in chi ha sintomi è molto più alta. Dati simulati, non un test reale: non usarli per decisioni cliniche.</p>';
  }
  function codeR() {
    return K.rHead(SA.findLab('bayes').lab.num, 'Probabilità condizionata e teorema di Bayes').concat(['set.seed(' + S.seed + ')',
      'prevalenza <- ' + S.prev + '; sensibilita <- ' + S.sens + '; specificita <- ' + S.spec + '; N <- ' + S.N, '',
      '# Tre uniformi per persona: stato di salute, primo test, secondo test', 'u <- matrix(runif(3 * N), ncol = 3, byrow = TRUE)',
      'persone <- tibble(malato = u[, 1] < prevalenza) |>', '  mutate(p_pos = if_else(malato, sensibilita, 1 - specificita), test1 = u[, 2] < p_pos, test2 = u[, 3] < p_pos)', 'persone |> count(malato, test1)', '',
      '# Teorema di Bayes', 'dopo_positivo <- function(p, k = 1) p * sensibilita^k / (p * sensibilita^k + (1 - p) * (1 - specificita)^k)',
      'dopo_negativo <- function(p) p * (1 - sensibilita) / (p * (1 - sensibilita) + (1 - p) * specificita)',
      'confronto <- tibble(quantita = c("P(+)", "P(malato | +)", "P(sano | -)", "P(malato | ++)"),',
      '  teoria = c(prevalenza * sensibilita + (1 - prevalenza) * (1 - specificita), dopo_positivo(prevalenza), 1 - dopo_negativo(prevalenza), dopo_positivo(prevalenza, 2)),',
      '  simulazione = with(persone, c(mean(test1), mean(malato[test1]), mean(!malato[!test1]), mean(malato[test1 & test2]))))', 'confronto', '',
      '# Stesso risultato sulla scala delle quote: quote finali = quote iniziali x rapporto di verosimiglianza', 'quote <- prevalenza / (1 - prevalenza) * sensibilita / (1 - specificita)', 'c(LR = sensibilita / (1 - specificita), probabilita = if (is.finite(quote)) quote / (1 + quote) else 1)', ''],
      K.R_THEME, ['tibble(p = 10^seq(-3, -0.001, length.out = 300)) |>', '  mutate(`un positivo` = dopo_positivo(p), `due positivi` = dopo_positivo(p, 2), `un negativo` = dopo_negativo(p), `nessun test` = p) |>',
      '  pivot_longer(-p) |> ggplot(aes(p, value, colour = name)) + geom_line(linewidth = 0.9) + geom_vline(xintercept = prevalenza, linetype = "dotted") +',
      '  scale_x_log10(labels = scales::percent) + scale_y_continuous(labels = scales::percent) +', '  labs(title = "Probabilità di malattia dopo il test", x = "prima del test", y = "dopo il test", colour = NULL) + theme_statatlas()', '']).join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: '<h3>Probabilità condizionata</h3><div class="eq" data-tex="P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}, \\quad P(B) &gt; 0"></div><p>Condizionare vuol dire restringere l’attenzione ai casi in cui B è avvenuto: si guardano solo i quadratini positivi e si chiede quanti sono malati.</p>' +
      '<h3>Teorema di Bayes</h3><div class="eq" data-tex="P(M \\mid +) = \\frac{P(+ \\mid M)\\,P(M)}{P(+ \\mid M)\\,P(M) + P(+ \\mid S)\\,P(S)}"></div><p>Con prevalenza 1%, sensibilità 90% e specificità 95%: 0,009 / (0,009 + 0,0495) ≈ 0,154.</p>' +
      '<div class="callout warn">P(test + | malato) e P(malato | test +) sono probabilità diverse. Scambiarle è l’errore più frequente.</div>' }); },
    adv: function () { return el('div.prose', { html: '<h3>Quote e rapporto di verosimiglianza</h3><div class="eq" data-tex="\\frac{P(M \\mid +)}{P(S \\mid +)} = \\frac{P(M)}{P(S)} \\cdot \\frac{P(+ \\mid M)}{P(+ \\mid S)}"></div><p>Sulla scala logaritmica le informazioni si sommano: con k test indipendenti dato lo stato, logit finale = logit iniziale + k log LR.</p>' +
      '<h3>Indipendenza condizionata</h3><p>P(+₁, +₂ | M) = P(+₁ | M) P(+₂ | M) è un’ipotesi. I due esiti restano dipendenti fra loro se lo stato è ignoto, perché entrambi ne portano traccia. Se gli errori sono correlati dato lo stato, l’aggiornamento con LR² è troppo ottimista.</p>' +
      '<h3>Dalla popolazione al modello</h3><p>Lo stesso calcolo, con un parametro al posto dello stato di salute, è l’inferenza bayesiana: distribuzione finale proporzionale a verosimiglianza per distribuzione iniziale.</p>' }); }
  };

  function restart() { run.stop(); S = newState(S); legends(); interpretation(); R.code.refresh(); render(true); run.refresh(); buildPrediction(); }
  function render(full) {
    [drawPeople, drawTree, drawCurves, drawPath].forEach(function (fn, i) { if (!full && (i === 1 || i === 2)) return; SA.plot.live(R.fig[i], full, fn); }); // albero e curve non dipendono dal campione
    if (full || run.due('tbl', 200)) updateTable();
  }
  function st() { return S; }
  function buildControls() {
    var pc = function (d) { return function (v) { return SA.fmt(100 * v, d) + '%'; }; }; R.ctrl.innerHTML = '';
    R.ctrl.append(K.select('Prevalenza', st, 'prev', PREV, restart, PREV.map(function (p) { return T(String(100 * p).replace('.', ','), String(100 * p)) + '%'; })),
      SA.ui.slider('Sensibilità', { min: 0.5, max: 0.99, step: 0.01, value: S.sens, format: pc(0), onchange: function (v) { S.sens = v; restart(); } }),
      SA.ui.slider('Specificità', { min: 0.5, max: 0.995, step: 0.005, value: S.spec, format: pc(1), onchange: function (v) { S.spec = v; restart(); } }),
      K.pair(K.select('Persone N', st, 'N', [100, 1000, 10000], restart), K.seedField(st, restart)));
    run.controls('Una persona').forEach(function (n) { R.ctrl.appendChild(n); });
  }
  SA.registerLab('bayes', {
    challengeEvidence: function () { return { label: 'Quota di malati fra i positivi', value: S && S.n[1] + S.n[3] ? S.n[3] / (S.n[1] + S.n[3]) : NaN, bounds: [0, 1] }; },
    mount: function (page, info) {
      el = SA.ui.el; S = newState(S); updPred = null;
      run = SA.ui.runner({ count: function () { return [S.k, S.N, 'persone']; }, step: step, render: render, done: function () { return S.k >= S.N; }, progress: function () { return S.k / S.N; }, reset: function () { S = newState(S); } });
      R = K.mount(page, info, { title: 'Probabilità condizionata e Bayes', theory: THEORY, codeR: codeR,
        lede: 'Un test accurato, una malattia rara e una domanda che quasi tutti sbagliano: se il test è positivo, quanto devo preoccuparmi?',
        question: 'Se un test diagnostico è positivo, con quale probabilità la persona è davvero malata?', experiment: T('Esamina una popolazione, una persona alla volta', 'Test a population, one person at a time'),
        figures: [T('La popolazione', 'The population'), T('Frequenze attese', 'Expected frequencies'), T('Prima e dopo il test', 'Before and after the test'), T('Malati fra i positivi', 'Ill among the positives')],
        columns: [T('Probabilità', 'Probability'), T('Teorema di Bayes', 'Bayes’ theorem'), T('Simulazione ± 1,96 e.s.', 'Simulation ± 1.96 s.e.'), T('Natura', 'Status')],
        csv: [['Dati CSV', function () { return 'statatlas_lab02_seed' + S.seed + '.csv'; }, function () { var r = [['persona', 'malato', 'test_positivo']]; for (var i = 0; i < S.k; i++) r.push([i + 1, S.cell[i] > 1 ? 1 : 0, S.cell[i] % 2]); return r; }]],
        png: function () { return ['statatlas_lab02.png', T('Probabilità condizionata e Bayes', 'Conditional probability and Bayes'), T('prevalenza ', 'prevalence ') + S.prev + ' · ' + T('sensibilità ', 'sensitivity ') + S.sens + ' · ' + T('specificità ', 'specificity ') + S.spec + ' · seed ' + S.seed]; },
        deeper: T('Quote, rapporto di verosimiglianza, indipendenza condizionata (livello avanzato)', 'Odds, likelihood ratio, conditional independence (advanced level)'),
        rTitle: T('Stesse persone, stessi esiti', 'Same people, same results'), rNote: T('Richiede R ≥ 4.1 e tidyverse.', 'Requires R ≥ 4.1 and tidyverse.'), rFile: 'statatlas_lab02_bayes.R' });
      R.treeNote = el('span'); buildControls(); buildPrediction(); legends(); interpretation(); render(true); run.refresh();
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { run.stop(); document.removeEventListener('keydown', run.key); },
    redraw: function () { legends(); render(true); }
  });
})();
