/* StatAtlas · Lab 29 — Variogrammi: «Come cambia la somiglianza con la distanza?» (riprogettazione 2.2, audit §5 LAB 29)
 * Sensori con posizioni SIMULATE su celle di 6 km dentro l'isola maggiore (confini reali ISTAT 2026, EPSG:32633).
 * Campo latente gaussiano unico per scenario (covarianza esponenziale in km), errore di misura (nugget) fisso per cella:
 * spostare un sensore legge il medesimo campo, nessuna rigenerazione. Semivarianza empirica
 * γ̂(h_k) = Σ_{(i,j) ∈ N_k} (y_i − y_j)² / (2 |N_k|), classi [k·c/K, (k+1)·c/K), coppie con d ≤ c (come SA.geostat.empirical). */
(function () {
  'use strict';
  var K, el, S, D, map, codeBox, nodes = {}, lv, G, cells, fieldCache = {}, dock = null;
  function t(it, en) { return K.t(it, en); }
  function fmt(v, d) { return K.fmt(v, d); }
  var SCEN = {
    standard: { it: 'Somiglianza fino a circa 120 km (φ = 40 km)', en: 'Similarity up to about 120 km (φ = 40 km)', phi: 40 },
    corto: { it: 'Somiglianza solo a breve distanza (φ = 12 km)', en: 'Similarity only at short range (φ = 12 km)', phi: 12 },
    nessuno: { it: 'Nessuna somiglianza (solo rumore)', en: 'No similarity (noise only)', phi: 0 },
    trend: { it: 'Gradiente nord–sud più campo', en: 'North–south gradient plus field', phi: 40, trend: true }
  };
  var TAU2 = 0.1, SIG2 = 1, SCALE = 10; // valori mostrati: 50 + 10·(Z + errore)
  function field(scen, seed) {
    var key = scen + '|' + seed; if (fieldCache[key]) return fieldCache[key];
    var sc = SCEN[scen], z;
    if (!sc.phi) { var g = new SA.RRNG(seed); z = cells.map(function () { return g.norm(); }); }
    else z = K.latentField(cells, { phi: sc.phi, sigma2: SIG2 }, seed).z;
    if (sc.trend) { var ys = cells.map(function (c) { return c.y; }), m = K.mean(ys), s = K.sd(ys); z = z.map(function (v, k) { return 0.6 * v + 1.2 * (ys[k] - m) / s; }); }
    var gn = new SA.RRNG(seed + 3), noise = cells.map(function () { return Math.sqrt(TAU2) * gn.norm(); });
    fieldCache[key] = { z: z, noise: noise }; return fieldCache[key];
  }
  function pickCells(m, seed) { var g = new SA.RRNG(seed + 7), ids = cells.map(function (_, k) { return k; }), out = []; for (var i = 0; i < m; i++) { var j = i + Math.floor(g.unif() * (ids.length - i)), tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp; out.push(ids[i]); } return out; }
  function newState(prev) {
    var s = { scenario: 'standard', seed: 2026, m: 45, bins: 10, cutoff: 150, level: 'esplora', manual: [], showAll: false, showTruth: false, selA: null, selB: null, moving: false, moves: 0, sensors: null };
    if (prev) for (var key in s) if (prev[key] !== undefined) s[key] = prev[key];
    if (!s.sensors || s.sensors.length !== s.m) s.sensors = pickCells(s.m, s.seed);
    return recompute(s);
  }
  function recompute(s) {
    var F = field(s.scenario, s.seed);
    s.F = F; s.y = s.sensors.map(function (k) { return 50 + SCALE * (F.z[k] + F.noise[k]); });
    s.sites = s.sensors.map(function (k) { return { x: cells[k].x / 1000, y: cells[k].y / 1000 }; });
    s.emp = SA.geostat.empirical(s.sites, s.y, { bins: s.bins, maxDist: s.cutoff });
    s.manual = s.manual.filter(function (p) { return p[0] < s.m && p[1] < s.m; });
    s.layoutKey = s.sensors.join(','); s.valuesKey = s.scenario + '|' + s.seed;
    return s;
  }
  function pairInfo(i, j) { var a = S.sites[i], b = S.sites[j], d = Math.hypot(a.x - b.x, a.y - b.y), g = 0.5 * Math.pow(S.y[i] - S.y[j], 2); return { d: d, g: g, bin: d <= S.cutoff ? Math.min(S.bins - 1, Math.floor(d / S.cutoff * S.bins)) : -1 }; }
  function manualBins() { var s = new Array(S.bins).fill(0), n = new Array(S.bins).fill(0); S.manual.forEach(function (p) { var q = pairInfo(p[0], p[1]); if (q.bin >= 0) { s[q.bin] += q.g; n[q.bin]++; } }); return { gamma: s.map(function (v, k) { return n[k] ? v / n[k] : NaN; }), counts: n }; }
  function theory(h) { var sc = SCEN[S.scenario]; if (sc.trend) return NaN; if (!sc.phi) return h > 0 ? SCALE * SCALE * (TAU2 + SIG2) : 0; return h > 0 ? SCALE * SCALE * (TAU2 + SIG2 * (1 - Math.exp(-h / sc.phi))) : 0; }

  /* ---------- azioni ---------- */
  function onPoint(x, y) {
    if (S.moving && S.selA != null) {
      var c = K.nearestCell(G, x, y); if (c.k < 0 || c.d > 9000 || S.sensors.indexOf(c.k) >= 0) { nodes.msg.textContent = t('Scegli una cella libera dentro l’isola.', 'Pick a free cell inside the island.'); return; }
      S.sensors = S.sensors.slice(); S.sensors[S.selA] = c.k; S.moves++; S.moving = false; S = recompute(S); draw(); K.note('variogrammi', codeBox); return;
    }
    var best = null, bd = 12; S.sites.forEach(function (p, i) { var d = Math.hypot(p.x - x / 1000, p.y - y / 1000); if (d < bd) { bd = d; best = i; } });
    if (best == null) { S.selA = S.selB = null; }
    else if (S.selA == null || (S.selA != null && S.selB != null)) { S.selA = best; S.selB = null; }
    else if (best !== S.selA) S.selB = best;
    drawMap(); renderPair(); K.note('variogrammi', codeBox);
  }
  function addPair() {
    if (S.selA == null || S.selB == null) return;
    var a = Math.min(S.selA, S.selB), b = Math.max(S.selA, S.selB);
    if (!S.manual.some(function (p) { return p[0] === a && p[1] === b; })) S.manual.push([a, b]);
    K.flash(nodes.plotCard); draw(); K.note('variogrammi', codeBox);
  }
  function randomPair() { var g = new SA.RRNG(S.seed * 31 + S.manual.length + 1), a = Math.floor(g.unif() * S.m), b; do { b = Math.floor(g.unif() * S.m); } while (b === a); S.selA = a; S.selB = b; addPair(); renderPair(); }

  /* ---------- disegno ---------- */
  var layer, gTop;
  function drawMap() {
    var P = SA.plot; while (gTop.firstChild) gTop.removeChild(gTop.firstChild);
    var lo = K.quantile(S.y, 0.02), hi = K.quantile(S.y, 0.98);
    if (S.showTruth && S.level === 'approfondisci') { layer.show(true); var zz = S.F.z.map(function (v) { return 50 + SCALE * v; }); layer.paint(function (k) { return K.seqColor(zz[k], lo, hi); }); } else layer.show(false);
    S.manual.forEach(function (p) { var a = S.sites[p[0]], b = S.sites[p[1]]; P.svg('line', { x1: map.tx(a.x * 1000), y1: map.ty(a.y * 1000), x2: map.tx(b.x * 1000), y2: map.ty(b.y * 1000), class: 'gpair faint' }, gTop); });
    if (S.selA != null && S.selB != null) { var a = S.sites[S.selA], b = S.sites[S.selB]; P.svg('line', { x1: map.tx(a.x * 1000), y1: map.ty(a.y * 1000), x2: map.tx(b.x * 1000), y2: map.ty(b.y * 1000), class: 'gpair' }, gTop); }
    S.sites.forEach(function (p, i) { var sel = i === S.selA || i === S.selB; P.svg('circle', { cx: map.tx(p.x * 1000), cy: map.ty(p.y * 1000), r: sel ? 9 : 6.5, class: 'gsensor' + (sel ? ' sel' : ''), style: sel ? null : 'fill:' + K.seqColor(S.y[i], lo, hi) }, gTop); });
    map.setLegend(el('div', el('div.geo-legend-title', t('Sensori simulati: colore = valore dell’indice ambientale fittizio', 'Simulated sensors: colour = value of the fictitious environmental index') + (S.showTruth && S.level === 'approfondisci' ? t(' · sfondo: campo latente vero (simulato)', ' · background: true latent field (simulated)') : '')),
      K.legendRow([0, 1, 2, 3, 4].map(function (k) { return ['var(--geo-q' + k + ')', fmt(lo + (hi - lo) * k / 5, 0) + '–' + fmt(lo + (hi - lo) * (k + 1) / 5, 0)]; }))));
  }
  function unitName(si) { return D.units[cells[S.sensors[si]].unit].name; }
  function renderPair() {
    var box = nodes.pair; box.innerHTML = '';
    if (S.selA == null) { box.appendChild(el('p.muted', t('Tocca due sensori sulla mappa: vedi distanza, differenza e il loro contributo alla semivarianza.', 'Tap two sensors on the map: see distance, difference and their contribution to the semivariance.'))); nodes.addBtn.disabled = true; nodes.moveBtn.disabled = true; return; }
    nodes.moveBtn.disabled = false;
    if (S.selB == null) { box.append(el('h4', t('Sensore ', 'Sensor ') + (S.selA + 1) + ' · ' + unitName(S.selA)), el('p.muted', t('Valore ', 'Value ') + fmt(S.y[S.selA], 1) + '. ' + t('Ora tocca un secondo sensore.', 'Now tap a second sensor.'))); nodes.addBtn.disabled = true; return; }
    var q = pairInfo(S.selA, S.selB); nodes.addBtn.disabled = false;
    box.append(el('h4', unitName(S.selA) + ' ↔ ' + unitName(S.selB)), el('dl', [[t('Distanza', 'Distance'), fmt(q.d, 1) + ' km'], [t('Valori', 'Values'), fmt(S.y[S.selA], 1) + ' · ' + fmt(S.y[S.selB], 1)],
      ['(zᵢ − zⱼ)² / 2', fmt(q.g, 1)], [t('Classe di distanza', 'Distance class'), q.bin >= 0 ? '[' + fmt(q.bin * S.cutoff / S.bins, 0) + ', ' + fmt((q.bin + 1) * S.cutoff / S.bins, 0) + ') km' : t('oltre la distanza massima', 'beyond the cutoff')]]
      .reduce(function (a, r) { a.push(el('dt', r[0]), el('dd', r[1])); return a; }, [])));
  }
  function renderPlot() {
    var P = SA.plot, mb = manualBins(), all = S.showAll || S.level !== 'esplora', emp = S.emp;
    var cloud = S.level !== 'esplora' ? emp.pairs : S.manual.map(function (p) { var q = pairInfo(p[0], p[1]); return { d: q.d, gamma: q.g }; }).filter(function (q) { return q.d <= S.cutoff; });
    var ymax = Math.max(SCALE * SCALE * 2.2, K.quantile(cloud.map(function (q) { return q.gamma; }).concat([1]), 0.97) * 1.05, Math.max.apply(null, emp.gamma.filter(isFinite).concat([1])) * 1.3);
    var F = P.frame(nodes.plot, { W: 560, H: 380, x: [0, S.cutoff], y: [0, Math.ceil(ymax / 10) * 10], xlabel: t('distanza tra sensori (km)', 'distance between sensors (km)'), ylabel: t('semivarianza', 'semivariance'), label: t('Variogramma empirico', 'Empirical variogram') }), th = F.t, g = F.g;
    for (var k = 1; k < S.bins; k++) P.svg('line', { x1: F.x(k * S.cutoff / S.bins), x2: F.x(k * S.cutoff / S.bins), y1: F.y(0), y2: F.m.t, stroke: th.rule, 'stroke-dasharray': '2 4' }, g);
    cloud.forEach(function (q) { P.svg('circle', { cx: F.x(q.d), cy: F.y(Math.min(q.gamma, ymax)), r: S.level === 'esplora' ? 4 : 1.8, fill: S.level === 'esplora' ? th.c2 : th.ink_3, 'fill-opacity': S.level === 'esplora' ? 0.9 : 0.25 }, g); });
    if (S.level === 'approfondisci') { var d = ''; for (var h = 0.5; h <= S.cutoff; h += 1) { var v = theory(h); if (isFinite(v)) d += (d ? 'L' : 'M') + F.x(h) + ',' + F.y(v); } if (d) { P.svg('path', { d: d, fill: 'none', stroke: th.c_theory, 'stroke-width': 2, 'stroke-dasharray': '7 4' }, g); var sc = SCEN[S.scenario];
      P.text(g, F.x(S.cutoff) - 4, F.y(theory(S.cutoff)) - 8, t('modello vero: nugget ', 'true model: nugget ') + fmt(SCALE * SCALE * TAU2, 0) + ' · sill ' + fmt(SCALE * SCALE * (TAU2 + SIG2), 0) + (sc.phi ? ' · range pratico ' + fmt(3 * sc.phi, 0) + ' km' : ''), { 'text-anchor': 'end', fill: th.c_theory, 'font-size': 11 }); } }
    var src = all ? emp : mb;
    src.gamma.forEach(function (v, k) {
      var xc = F.x((k + 0.5) * S.cutoff / S.bins); if (!isFinite(v)) { P.text(g, xc, F.y(0) - 6, '0', { 'text-anchor': 'middle', fill: th.ink_3, 'font-size': 10 }); return; }
      P.svg('circle', { cx: xc, cy: F.y(Math.min(v, ymax)), r: 5 + Math.min(5, Math.sqrt(src.counts[k]) / 2), fill: th.accent, stroke: th.card, 'stroke-width': 1.5 }, g);
      P.text(g, xc, F.y(0) - 6, String(src.counts[k]), { 'text-anchor': 'middle', fill: th.ink_2, 'font-size': 10.5, 'font-weight': 700 });
    });
    P.text(g, F.x(2), F.m.t + 12, all ? t('punti grandi: media di classe di tutte le coppie · numeri: coppie per classe', 'large points: class mean of all pairs · numbers: pairs per class') : t('punti piccoli: le tue coppie · grandi: media di classe', 'small points: your pairs · large: class mean'), { fill: th.ink_3, 'font-size': 11 });
    nodes.cnt.textContent = (all ? emp.pairs.length : S.manual.length) + t(' coppie usate · ', ' pairs used · ') + S.m * (S.m - 1) / 2 + t(' coppie possibili', ' possible pairs');
  }
  function renderTable() {
    var b = SA.ui.badge, emp = S.emp, rows = [];
    if (S.level === 'esplora') {
      var mb = manualBins();
      rows.push([t('Coppie aggiunte a mano', 'Pairs added by hand'), '—', String(S.manual.length), b('none')]);
      rows.push([t('Prima classe [0, ' + fmt(S.cutoff / S.bins, 0) + ') km', 'First class [0, ' + fmt(S.cutoff / S.bins, 0) + ') km'), fmt(theory(S.cutoff / S.bins / 2), 0), mb.counts[0] ? fmt(mb.gamma[0], 1) + ' (' + mb.counts[0] + ')' : '—', b('mc')]);
      rows.push([t('Varianza totale dei valori', 'Total variance of values'), fmt(SCALE * SCALE * (TAU2 + SIG2), 0), fmt(Math.pow(K.sd(S.y), 2), 1), b('mc')]);
    } else emp.gamma.forEach(function (v, k) { rows.push(['[' + fmt(k * S.cutoff / S.bins, 0) + ', ' + fmt((k + 1) * S.cutoff / S.bins, 0) + ') km · ' + emp.counts[k] + t(' coppie', ' pairs'), S.level === 'approfondisci' ? fmt(theory((k + 0.5) * S.cutoff / S.bins), 1) : '—', fmt(v, 1), b(emp.counts[k] ? 'mc' : 'none')]); });
    nodes.tab.set(rows);
  }
  function interpretation() {
    var sc = SCEN[S.scenario], emp = S.emp, first = emp.gamma.find(isFinite), last = emp.gamma.filter(isFinite).slice(-1)[0];
    var h = '<p><strong>' + t('In parole semplici. ', 'In plain words. ') + '</strong>' + t('Ogni coppia di sensori contribuisce con metà del quadrato della differenza. Mediando per classi di distanza: vicino ' + fmt(first, 0) + ', lontano ' + fmt(last, 0) + '. Se la semivarianza cresce con la distanza, i sensori vicini si somigliano di più.', 'Each pair contributes half the squared difference. Averaging by distance class: near ' + fmt(first, 0) + ', far ' + fmt(last, 0) + '. If semivariance grows with distance, nearby sensors are more alike.') + '</p>';
    if (S.level !== 'esplora') h += '<p>' + t('Le classi con poche coppie danno medie instabili: leggi sempre il numero di coppie. Il valore a distanza quasi zero (nugget) raccoglie errore di misura e variabilità a scala più fine della distanza minima tra sensori.', 'Classes with few pairs give unstable means: always read the pair count. The value near zero distance (nugget) collects measurement error and variation finer than the minimum sensor spacing.') + '</p>';
    if (sc.trend) h += '<p class="callout warn">' + t('Con un gradiente nord–sud la semivarianza continua a crescere: la media non è costante e il variogramma mescola trend e dipendenza. Prima si modella il trend, poi si studia il variogramma dei residui.', 'With a north–south gradient semivariance keeps growing: the mean is not constant and the variogram mixes trend and dependence. Model the trend first, then study the residual variogram.') + '</p>';
    if (S.level === 'approfondisci' && !sc.trend) h += '<p>' + t('Il modello vero (esponenziale) ha nugget ' + fmt(SCALE * SCALE * TAU2, 0) + ', sill ' + fmt(SCALE * SCALE * (TAU2 + SIG2), 0) + ' e range pratico 3φ. L’ipotesi di stazionarietà (media costante, dipendenza che dipende solo dalla distanza) rende sensato mediare coppie lontane tra loro sull’isola; l’isotropia permette di ignorare la direzione.', 'The true (exponential) model has nugget ' + fmt(SCALE * SCALE * TAU2, 0) + ', sill ' + fmt(SCALE * SCALE * (TAU2 + SIG2), 0) + ' and practical range 3φ. Stationarity makes it sensible to average pairs across the island; isotropy lets us ignore direction.') + '</p>';
    nodes.interp.innerHTML = h;
  }
  function applyLevel() { nodes.comp.classList.toggle('mo-hidden', S.level === 'esplora'); nodes.truthRow.classList.toggle('mo-hidden', S.level !== 'approfondisci'); nodes.allBtn.classList.toggle('mo-hidden', S.level !== 'esplora'); }
  function draw() { drawMap(); renderPair(); renderPlot(); renderTable(); interpretation(); }
  function refresh() { lv.sync(); applyLevel(); draw(); }
  function regen(fn) { fn(); S.sensors = null; S.manual = []; S.selA = S.selB = null; S = newState(S); refresh(); K.note('variogrammi', codeBox); }

  function codeR() {
    var L = K.rHead(29, 'variogramma empirico di sensori in Sicilia', ['# R1: stessa semivarianza per classe (formula esplicita); gstat come controllo (estremi di classe: convenzioni simili).']);
    L.push('library(gstat); library(sp)', '', '# ' + S.m + ' sensori (centri di celle di 6 km, km in EPSG:32633) e valori simulati, scenario «' + SCEN[S.scenario].it + '»',
      'x <- ' + K.rVec(S.sites.map(function (p) { return p.x; }), 10), 'y <- ' + K.rVec(S.sites.map(function (p) { return p.y; }), 10), 'z <- ' + K.rVec(S.y, 12), '',
      'cutoff <- ' + S.cutoff + '; K <- ' + S.bins, 'd <- as.matrix(dist(cbind(x, y))); g <- outer(z, z, function(a, b) (a - b)^2 / 2)', 'up <- upper.tri(d) & d <= cutoff',
      'cl <- pmin(K - 1, floor(d[up] / cutoff * K))', 'gamma <- tapply(g[up], factor(cl, levels = 0:(K - 1)), mean); np <- table(factor(cl, levels = 0:(K - 1)))',
      'gamma_browser <- c(' + S.emp.gamma.map(function (v) { return isFinite(v) ? v.toPrecision(10) : 'NA'; }).join(', ') + ')', 'print(cbind(da = (0:(K - 1)) * cutoff / K, a = (1:K) * cutoff / K, np = as.vector(np), gamma, gamma_browser))', '',
      'dat <- data.frame(x, y, z); coordinates(dat) <- ~ x + y', 'v <- variogram(z ~ 1, dat, cutoff = cutoff, width = cutoff / K)', 'print(v[, c("np", "dist", "gamma")])');
    if (!SCEN[S.scenario].trend && SCEN[S.scenario].phi) L.push('# modello vero usato nella simulazione (esponenziale, unità del valore mostrato)', 'm_vero <- vgm(psill = ' + SCALE * SCALE * SIG2 + ', model = "Exp", range = ' + SCEN[S.scenario].phi + ', nugget = ' + SCALE * SCALE * TAU2 + ')', 'plot(v, model = m_vero)');
    L.push(''); return L.join('\n');
  }
  var THEORY = {
    base: function () { return el('div.prose', { html: t('<h3>Coppie e distanze</h3><p>Il variogramma risponde a: quanto differiscono due misure in funzione della distanza? Per ogni coppia si calcola metà del quadrato della differenza; si raggruppano le coppie per classi di distanza e si fa la media.</p><div class="box def" data-title="Semivarianza empirica"><div class="eq" data-tex="\\hat\\gamma(h_k) = \\frac{1}{2|N_k|}\\sum_{(i,j)\\in N_k}(z_i - z_j)^2"></div></div><p>Se i sensori vicini si somigliano, γ̂ è piccola a breve distanza e cresce fino a un plateau (sill).</p><div class="callout warn">Le posizioni dei sensori e i valori sono simulati; le distanze sono in km nel sistema metrico EPSG:32633.</div>',
      '<h3>Pairs and distances</h3><p>The variogram answers: how much do two measurements differ as a function of distance? Each pair gives half its squared difference; pairs are grouped by distance class and averaged.</p><div class="box def" data-title="Empirical semivariance"><div class="eq" data-tex="\\hat\\gamma(h_k) = \\frac{1}{2|N_k|}\\sum_{(i,j)\\in N_k}(z_i - z_j)^2"></div></div><div class="callout warn">Sensor positions and values are simulated; distances in km (EPSG:32633).</div>') }); },
    adv: function () { return el('div.prose', { html: t('<h3>Nugget, sill, range</h3><p>Per un campo stazionario con covarianza C(h): γ(h) = C(0) − C(h) + τ². Esponenziale: γ(h) = τ² + σ²(1 − e<sup>−h/φ</sup>); il range pratico (95% del sill) è circa 3φ.</p><h3>Stazionarietà e trend</h3><p>Mediare coppie in luoghi diversi richiede media costante e dipendenza funzione della sola distanza. Un trend fa crescere γ̂ senza plateau.</p><h3>Anisotropia</h3><p>Se la somiglianza dipende dalla direzione servono variogrammi direzionali.</p><h3>Classi</h3><p>Gli estremi di classe sono espliciti: [kc/K, (k+1)c/K). Coppie con d &gt; c sono escluse. Classi vuote non hanno stima.</p>',
      '<h3>Nugget, sill, range</h3><p>For a stationary field with covariance C(h): γ(h) = C(0) − C(h) + τ². Exponential: γ(h) = τ² + σ²(1 − e<sup>−h/φ</sup>); practical range ≈ 3φ.</p><h3>Stationarity and trend</h3><p>Averaging pairs across places requires a constant mean. A trend makes γ̂ grow without a plateau.</p><h3>Anisotropy</h3><p>If similarity depends on direction, directional variograms are needed.</p><h3>Classes</h3><p>Class limits are explicit: [kc/K, (k+1)c/K); empty classes have no estimate.</p>') }); }
  };
  function curriculum() {
    K.curriculum('variogrammi', {
      obiettivi: ['Collegare una coppia di sensori sulla mappa alla sua distanza e al suo contributo (zᵢ − zⱼ)²/2', 'Costruire il variogramma empirico per classi di distanza leggendo il numero di coppie', 'Vedere che spostare un sensore cambia solo le coppie che lo coinvolgono', 'Interpretare nugget, sill, range e i limiti della stazionarietà'],
      valutiamo: [['Coppie', 'distanza in km e semivarianza della singola coppia'], ['Classi', 'estremi espliciti, numero di coppie, media di classe'], ['Campo', 'stesso campo latente per tutte le posizioni dei sensori'], ['Modello', 'esponenziale con nugget; trend come violazione']],
      tabella: 'La semivarianza di classe è una media empirica (Monte Carlo rispetto al campo simulato); il valore teorico viene dal modello esponenziale vero usato per simulare; nello scenario con gradiente non esiste un variogramma stazionario teorico.',
      esempio: '<p><strong>Esempio svolto.</strong> Con φ = 40 km, due sensori a 10 km hanno in media semivarianza circa 10 + 100(1 − e^{−0,25}) ≈ 32; a 120 km circa 105, vicino al sill 110.</p>',
      errori: ['Ignorare il numero di coppie per classe', 'Leggere il variogramma con un trend come dipendenza spaziale', 'Chiamare «osservati» valori simulati', 'Confondere l’IDW o altre interpolazioni con il kriging'],
      esercizi: [['Perché si divide per 2?', 'Perché Var(Zᵢ − Zⱼ) = 2γ(h): la semivarianza è metà della varianza delle differenze.'], ['Che cosa succede alla prima classe se aumenta l’errore di misura?', 'Cresce il nugget: anche sensori vicinissimi differiscono.'], ['Perché un trend nord–sud fa crescere γ̂ senza plateau?', 'La differenza tra medie in luoghi lontani si aggiunge alla variabilità: (μᵢ − μⱼ)² cresce con la distanza.']],
      riferimenti: ['Matheron G. (1963). Principles of geostatistics. Economic Geology 58, 1246–1266.', 'Cressie N. (1993). Statistics for Spatial Data, ed. rivista. Wiley.', 'Diggle P. J., Ribeiro P. J. (2007). Model-based Geostatistics. Springer.', 'Pebesma E. (2004). Multivariable geostatistics in S: the gstat package. Computers & Geosciences 30, 683–691.']
    }, {
      guida: ['Tocca due sensori: vedi distanza, valori e il contributo della coppia.', 'Aggiungi la coppia alla sua classe; ripeti con coppie vicine e lontane.', 'Premi «Mostra tutte le coppie» e leggi il numero di coppie per classe.', 'Sposta un sensore: cambiano solo le sue coppie. In Approfondisci confronta con il modello vero e prova lo scenario con gradiente.'],
      formula: String.raw`\hat\gamma(h_k)=\frac{1}{2|N_k|}\sum_{(i,j)\in N_k}(z_i-z_j)^2`, formulaNote: 'Classi [kc/K, (k+1)c/K), distanze in km (EPSG:32633).'
    }, { blurb: 'Simulated sensors on real Sicily: pick pairs on the map, build the empirical variogram class by class, move sensors on the same latent field.', question: 'How does similarity change with distance?', experiment: 'Select pairs, add them to distance classes, show all pairs, move a sensor, compare with the true model.', limit: 'Positions and values are simulated; a trend breaks stationarity.' },
      ['Link a sensor pair on the map to its distance and its (zᵢ − zⱼ)²/2', 'Build the empirical variogram by distance classes reading pair counts', 'See that moving a sensor changes only its pairs', 'Interpret nugget, sill, range and the limits of stationarity']);
    K.challenges('variogrammi', [
      { id: 'vg-geo-1', level: 'Comprensione', title: 'Una coppia alla volta', baseline: true, stage: 0, task: 'Aggiungi a mano almeno tre coppie di sensori alle classi di distanza.', question: 'Che cosa rappresenta un punto grande del variogramma?', options: ['La media di (zᵢ − zⱼ)²/2 sulle coppie di quella classe di distanza.', 'Il valore di un singolo sensore.', 'La distanza media tra tutti i sensori.'], correct: 0, explanation: 'Ogni classe riassume le coppie con distanza compresa tra i suoi estremi.',
        rule: K.baseRule(function (s, b) { var d = (s.manual || 0) - (b.manual || 0); return { ready: d >= 3, message: 'Coppie aggiunte: ' + Math.max(0, d) + ' di 3.' }; }) },
      { id: 'vg-geo-2', level: 'Applicazione', title: 'Sposta un sensore', baseline: true, stage: 1, task: 'Seleziona un sensore, premi «Sposta il sensore» e toccalo in un’altra cella.', question: 'Quali coppie cambiano?', options: ['Solo quelle che coinvolgono il sensore spostato: le altre distanze e differenze restano uguali.', 'Tutte le coppie, perché il campo viene rigenerato.', 'Nessuna.'], correct: 0, explanation: 'Il campo latente resta lo stesso: il sensore legge il valore della nuova cella.',
        rule: K.baseRule(function (s, b) { var ok = (s.moves || 0) > (b.moves || 0); return { ready: ok, message: ok ? 'Sensore spostato.' : 'Sposta un sensore.' }; }) },
      { id: 'vg-geo-3', level: 'Avanzato', title: 'Trend o dipendenza?', baseline: true, stage: 2, task: 'In Approfondisci scegli lo scenario «Gradiente nord–sud più campo».', question: 'Perché il variogramma non raggiunge un plateau?', options: ['Perché la media cambia nello spazio: le differenze tra medie lontane si sommano alla variabilità.', 'Perché ci sono troppe coppie.', 'Perché il nugget è zero.'], correct: 0, explanation: 'Con un trend la stazionarietà della media non vale: va modellata prima la media.',
        rule: function (s) { var ok = s.scenario === 'trend' && s.level === 'approfondisci'; return { ready: ok, message: ok ? 'Scenario con gradiente in Approfondisci.' : 'Scegli lo scenario con gradiente nel livello Approfondisci.' }; } }
    ], [
      ['One pair at a time', 'What does a large point of the variogram represent?', ['The mean of (zᵢ − zⱼ)²/2 over pairs in that distance class.', 'A single sensor value.', 'The mean distance between sensors.'], 'Each class summarises pairs whose distance lies within its limits.'],
      ['Move a sensor', 'Which pairs change?', ['Only those involving the moved sensor.', 'All pairs, because the field is regenerated.', 'None.'], 'The latent field stays the same.'],
      ['Trend or dependence?', 'Why does the variogram not reach a plateau?', ['Because the mean changes in space.', 'Too many pairs.', 'Zero nugget.'], 'With a trend the mean is not stationary.']
    ], ['Add at least three sensor pairs by hand.', 'Select a sensor, press “Move sensor” and tap another cell.', 'At the Go deeper level choose the “north–south gradient plus field” scenario.']);
  }

  SA.registerLab('variogrammi', {
    mount: function (page, info) {
      K = SA.geoKit; el = SA.ui.el; D = K.ds(); G = K.islandGrid(6); cells = G.cells; curriculum(); S = newState(S);
      var openT = function (l) { SA.ui.openDrawer(t('Variogramma su una geografia reale', 'Variogram on a real geography'), THEORY, l); };
      K.header(page, info, t('Come cambia la somiglianza con la distanza? Sensori simulati sulla Sicilia reale: una coppia alla volta fino al variogramma.', 'How does similarity change with distance? Simulated sensors on real Sicily: one pair at a time up to the variogram.'), openT);
      var s1 = SA.ui.step('1', t('Domanda', 'Question'));
      s1.body.append(el('p.question', t('Due sensori vicini misurano valori più simili di due sensori lontani?', 'Do two nearby sensors measure more similar values than two distant ones?')),
        K.predict('p29', t('Prendi due sensori a 10 km e due a 150 km. La metà del quadrato della differenza sarà in media…', 'Take two sensors 10 km apart and two 150 km apart. Half the squared difference will on average be…'), [['vicini', t('più piccola per i vicini', 'smaller for the near pair')], ['uguale', t('uguale', 'equal')], ['lontani', t('più piccola per i lontani', 'smaller for the far pair')]], 'vicini', t('Nello scenario iniziale sì: aggiungi coppie vicine e lontane e guarda le classi.', 'In the initial scenario yes: add near and far pairs and look at the classes.')));
      var s2 = SA.ui.step('2', t('Esperimento', 'Experiment'), t('Azione sulla mappa', 'Act on the map'));
      lv = K.levels(function () { return S.level; }, function (v) { S.level = v; refresh(); K.note('variogrammi', codeBox); }, { esplora: ['Coppie scelte a mano e classi di distanza.', 'Hand-picked pairs and distance classes.'], comprendi: ['Tutte le coppie, numero di coppie, classi e distanza massima.', 'All pairs, pair counts, classes and cutoff.'], approfondisci: ['Modello vero, nugget, sill, range, trend.', 'True model, nugget, sill, range, trend.'] });
      var mapBox = el('div.mo-map');
      nodes.pair = el('div'); nodes.msg = el('p.muted', { 'aria-live': 'polite', style: 'margin:6px 0 0' });
      nodes.addBtn = SA.ui.button(t('Aggiungi la coppia alla sua classe', 'Add the pair to its class'), { cls: 'btn-primary', onclick: addPair });
      nodes.moveBtn = SA.ui.button(t('Sposta il sensore selezionato', 'Move the selected sensor'), { onclick: function () { if (S.selA == null) return; S.moving = true; S.selB = null; nodes.msg.textContent = t('Tocca una cella libera dell’isola.', 'Tap a free cell of the island.'); drawMap(); } });
      nodes.allBtn = SA.ui.button(t('Mostra tutte le coppie', 'Show all pairs'), { onclick: function () { S.showAll = !S.showAll; renderPlot(); K.note('variogrammi', codeBox); } });
      var pairCard = el('div.mo-card.mo-unit', el('h3', t('Coppia', 'Pair')), nodes.pair, el('div.mo-actions', nodes.addBtn, el('div.mo-row', SA.ui.button(t('Coppia a caso', 'Random pair'), { onclick: randomPair }), nodes.moveBtn), nodes.allBtn), nodes.msg);
      var setCard = el('div.mo-card.controls', el('h3', t('Campo simulato', 'Simulated field')),
        K.select(t('Scenario', 'Scenario'), Object.keys(SCEN).map(function (k) { return [k, t(SCEN[k].it, SCEN[k].en)]; }), S.scenario, function (v) { S.scenario = v; S = recompute(S); draw(); K.note('variogrammi', codeBox); }),
        SA.ui.slider(t('Numero di sensori', 'Number of sensors'), { min: 15, max: 90, step: 5, value: S.m, format: String, onchange: function (v) { regen(function () { S.m = v; }); } }),
        el('label.field', el('span', 'Seed'), el('input', { type: 'number', value: S.seed, min: 1, onchange: function () { var v = Math.max(1, Math.floor(+this.value || 1)); regen(function () { S.seed = v; }); } })));
      nodes.truthRow = el('label.field', { style: 'flex-direction:row;display:flex;gap:8px;align-items:center' }, el('input', { type: 'checkbox', checked: S.showTruth, onchange: function () { S.showTruth = this.checked; drawMap(); } }), el('span', t('Mostra il campo latente vero (simulato)', 'Show the true latent field (simulated)')));
      nodes.comp = el('div.mo-card.controls', el('h3', t('Classi di distanza', 'Distance classes')),
        K.select(t('Numero di classi K', 'Number of classes K'), [[6, '6'], [10, '10'], [15, '15']], S.bins, function (v) { S.bins = +v; S = recompute(S); draw(); K.note('variogrammi', codeBox); }),
        K.select(t('Distanza massima c', 'Cutoff c'), [[100, '100 km'], [150, '150 km'], [200, '200 km']], S.cutoff, function (v) { S.cutoff = +v; S = recompute(S); draw(); K.note('variogrammi', codeBox); }), nodes.truthRow);
      s2.body.append(lv.node, el('div.mo-stage.geo-lab', mapBox, el('div.mo-side', pairCard, setCard, nodes.comp)));
      var s3 = SA.ui.step('3', t('Osserva e confronta', 'Observe and compare'));
      nodes.plot = el('div'); nodes.cnt = el('span.muted');
      nodes.plotCard = el('div.fig', el('div.fig-title', el('h3', t('Variogramma empirico', 'Empirical variogram')), el('div.legend', nodes.cnt)), nodes.plot); s3.body.append(nodes.plotCard);
      var s4 = SA.ui.step('4', t('Teoria e simulazione a confronto', 'Theory and simulation'));
      nodes.tab = K.table([t('Classe / quantità', 'Class / quantity'), t('Teoria', 'Theory'), t('Dati / simulazione', 'Data / simulation'), t('Natura', 'Status')]); s4.body.appendChild(nodes.tab.node);
      var s5 = SA.ui.step('5', t('Interpretazione', 'Interpretation')); nodes.interp = el('div.prose');
      s5.body.append(nodes.interp, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), t(' Nugget, sill, range, stazionarietà, anisotropia', ' Nugget, sill, range, stationarity, anisotropy'))));
      var s6 = SA.ui.step('6', t('Riproduci in R', 'Reproduce in R')); codeBox = SA.ui.codeBlock(codeR, 'statatlas_lab29_variogramma_sicilia.R');
      s6.body.append(el('p.prose', t('Lo script contiene posizioni e valori dei sensori e ricalcola le classi con la stessa regola (e con gstat).', 'The script contains sensor positions and values and recomputes the classes with the same rule (and with gstat).')), codeBox);
      page.append(s1, s2, s3, s4, s5, s6);
      map = SA.geoMap.create(mapBox, D, { provenance: K.provenance('sensori e posizioni simulati', 'simulated sensors and positions'), selectable: false, isActive: function (i) { return D.units[i].main; }, label: t('Sensori simulati sulla Sicilia', 'Simulated sensors on Sicily'), onPoint: onPoint });
      map.setFills(function () { return 'var(--paper-2)'; });
      layer = K.cellsLayer(map, G, 'vg-clip'); gTop = layer.top;
      K.collapsible(page.querySelector('.mo-side'), [0]);
      var rnd = pairCard.querySelector('.mo-row button');
      dock = K.mobileDock(page, page.querySelector('.mo-stage'), [{ node: nodes.addBtn, label: t('Aggiungi coppia', 'Add pair'), primary: true }, { node: rnd, label: t('Coppia a caso', 'Random pair') },
        { node: nodes.moveBtn, label: t('Sposta sensore', 'Move sensor') }, { node: nodes.allBtn, label: function () { return S.showAll ? t('Solo le mie', 'Mine only') : t('Tutte le coppie', 'All pairs'); }, when: function () { return S.level === 'esplora'; } }]);
      refresh(); SA.math && SA.math.typeset(page);
    },
    unmount: function () { if (dock) dock.destroy(); dock = null; map = null; },
    redraw: function () { if (map) refresh(); },
    challengeEvidence: function () { return S ? { label: t('coppie usate', 'pairs used'), value: S.showAll || S.level !== 'esplora' ? S.emp.pairs.length : S.manual.length } : null; },
    challengeState: function () { if (!S) return {}; return { manual: S.manual.length, moves: S.moves, scenario: S.scenario, level: S.level, layoutKey: S.layoutKey, bins: S.bins, cutoff: S.cutoff, showAll: S.showAll }; },
    exportExperimentState: function () { if (!S) return null; return { kind: 'geo-variogram-v1', dataset: K.DS, geometryVersion: 'ISTAT-2026-01-01-g', indicatorProvenance: 'simulated', grid_km: 6, scenario: S.scenario, seed: S.seed, sensors: S.sensors.slice(), manual: S.manual.map(function (p) { return p.slice(); }), bins: S.bins, cutoff: S.cutoff, level: S.level, showAll: S.showAll }; },
    importExperimentState: function (s) {
      if (!s || s.kind !== 'geo-variogram-v1' || s.dataset !== K.DS || !SCEN[s.scenario] || !Number.isInteger(s.seed) || s.seed < 1 || !Array.isArray(s.sensors)) throw Error('Invalid spatial state');
      var sen = s.sensors.map(Number); if (sen.length < 15 || sen.length > 90 || sen.some(function (k) { return !Number.isInteger(k) || k < 0 || k >= cells.length; }) || new Set(sen).size !== sen.length) throw Error('Invalid sensors');
      var man = (s.manual || []).filter(function (p) { return Array.isArray(p) && p[0] >= 0 && p[1] < sen.length && p[0] < p[1]; });
      S = newState({ scenario: s.scenario, seed: s.seed, m: sen.length, sensors: sen, manual: man, bins: [6, 10, 15].indexOf(s.bins) >= 0 ? s.bins : 10, cutoff: [100, 150, 200].indexOf(s.cutoff) >= 0 ? s.cutoff : 150, level: K.validLevel(s.level), showAll: !!s.showAll });
      refresh(); if (codeBox) codeBox.refresh();
    }
  });
})();
