/* StatAtlas · Lab 26 — Autocorrelazione spaziale globale: «I comuni vicini si assomigliano?»
 * Riprogettazione 2.2 (audit del 28/11/2026, §5 LAB 26): confini reali dei 391 comuni siciliani (ISTAT 2026),
 * valori SIMULATI (mai presentati come osservati), pesi queen/rook dalla geometria originale, kNN e distanza sui
 * centroidi metrici. Tre livelli (Esplora · Comprendi · Approfondisci) sullo stesso stato statistico.
 * Riproducibilità: valori da RRNG(seed) come rnorm() di R; permutazioni con SA.rs.permute = sample() di R, nello
 * stesso ordine di spdep::moran.mc con set.seed(seed + 1). I mescolamenti mostrati in Esplora sono le prime
 * permutazioni della distribuzione di riferimento: un solo flusso casuale, nessuna casualità «invisibile». */
(function () {
  'use strict';
  var DS = 'sicilia-comuni-2026', el, S, ds, map, run, codeBox, nodes = {}, Wg = null, dock = null;
  function EN() { return !!(SA.i18n && SA.i18n.isEnglish && SA.i18n.isEnglish()); }
  function t(it, en) { return EN() ? en : it; }
  function fmt(v, d) { return SA.fmt ? SA.fmt(v, d) : (+v).toFixed(d); }
  var SCEN = {
    simili: { it: 'Comuni vicini simili', en: 'Similar neighbours', rho: 0.85 },
    caso: { it: 'Nessuna somiglianza: valori indipendenti', en: 'No similarity: independent values', rho: 0 },
    diversi: { it: 'Comuni vicini diversi tra loro', en: 'Dissimilar neighbours', rho: -0.7 },
    gradiente: { it: 'Gradiente nord–sud', en: 'North–south gradient', trend: true }
  };
  var LEVELS = [['esplora', 'Esplora', 'Explore'], ['comprendi', 'Comprendi', 'Understand'], ['approfondisci', 'Approfondisci', 'Go deeper']];
  var PROVENANCE = { it: 'Confini reali ISTAT 2026 · valori simulati, non dati osservati', en: 'Real ISTAT 2026 boundaries · simulated values, not observed data' };

  /* ---------- modello dei dati: valori sui 391 comuni (indipendenti dal W di analisi) ---------- */
  function genW() { // W di generazione: queen standardizzata per riga su tutti i comuni (isolati: riga vuota)
    if (!Wg) Wg = ds.contiguity.queen.map(function (row) { return row.map(function (j) { return { j: j, w: 1 / row.length }; }); });
    return Wg;
  }
  function baseValues(scen, seed) {
    var n = ds.n, g = new SA.RRNG(seed), eps = [], i, x, sc = SCEN[scen];
    for (i = 0; i < n; i++) eps.push(g.norm());
    if (sc.trend) {
      var ys = ds.units.map(function (u) { return u.cy; }), my = mean(ys), sy = sd(ys);
      x = ys.map(function (y, k) { return (y - my) / sy + 0.5 * eps[k]; });
    } else if (!sc.rho) x = eps.slice();
    else { // (I − ρW) x = ε con iterazione di Jacobi (|ρ| < 1, ‖W‖∞ ≤ 1): converge
      var W = genW(); x = eps.slice();
      for (var it = 0; it < 2000; it++) {
        var nx = new Array(n), diff = 0;
        for (i = 0; i < n; i++) { var s = 0; W[i].forEach(function (e) { s += e.w * x[e.j]; }); nx[i] = eps[i] + sc.rho * s; diff = Math.max(diff, Math.abs(nx[i] - x[i])); }
        x = nx; if (diff < 1e-14) break;
      }
    }
    var m = mean(x), d = sd(x);
    return x.map(function (v) { return 50 + 15 * (v - m) / d; }); // «indice fittizio»: media 50, sd 15
  }
  function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
  function sd(a) { var m = mean(a); return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1)); }

  function newState(prev) {
    var s = { scenario: 'simili', seed: 2026, method: 'queen', k: 5, km: 15, islands: false, level: 'esplora', B: 199, alt: 'greater', pred: null, edits: {}, selected: null };
    if (prev) for (var key in s) if (prev[key] !== undefined) s[key] = prev[key];
    s.base = baseValues(s.scenario, s.seed);
    return recompute(s);
  }
  /* ricalcola valori correnti, insieme di analisi, W, Moran; azzera le permutazioni (dipendono da dati e W) */
  function recompute(s) {
    s.values = s.base.map(function (v, i) { return s.edits[i] !== undefined ? s.edits[i] : v; });
    var cand = ds.units.filter(function (u) { return s.islands || u.main; }).map(function (u) { return u.index; });
    var w = SA.geoWeights.build(ds, cand, { method: s.method, k: s.k, km: s.km, style: 'W' });
    s.dropped = w.isolates.map(function (l) { return cand[l]; });
    if (s.dropped.length) { cand = cand.filter(function (g) { return s.dropped.indexOf(g) < 0; }); w = SA.geoWeights.build(ds, cand, { method: s.method, k: s.k, km: s.km, style: 'W' }); }
    s.subset = cand; s.w = w; s.local = {}; cand.forEach(function (g, l) { s.local[g] = l; });
    s.x = cand.map(function (g) { return s.values[g]; });
    s.mo = SA.spatialAreal.moran(s.x, w.W);
    s.mm = SA.geoWeights.moranMoments(w.W, s.mo.z);
    s.valuesKey = s.scenario + '|' + s.seed + '|' + JSON.stringify(s.edits);
    s.wKey = w.key + (s.islands ? '|isole' : '');
    resetPerms(s);
    return s;
  }
  function resetPerms(s) { s.permSeed = s.seed + 1; s.prng = new SA.RRNG(s.permSeed); s.perms = []; s.lastPerm = null; s.showing = 'obs'; s.shuffles = s.shuffles || 0; }
  function permStep() {
    if (S.perms.length >= S.B) return false;
    var xp = SA.rs.permute(S.prng, S.x);
    S.perms.push(SA.spatialAreal.moran(xp, S.w.W).I); S.lastPerm = xp;
    return true;
  }
  function pMC() {
    var k = S.perms.length; if (!k) return NaN;
    var I = S.mo.I, ge = 0;
    S.perms.forEach(function (v) { if (S.alt === 'greater' ? v >= I - 1e-12 : S.alt === 'less' ? v <= I + 1e-12 : Math.abs(v - S.mm.E) >= Math.abs(I - S.mm.E) - 1e-12) ge++; });
    return (ge + 1) / (k + 1);
  }
  function pNorm() {
    var z = (S.mo.I - S.mm.E) / Math.sqrt(S.mm.V), P = SA.sf && SA.sf.pnorm ? SA.sf.pnorm : function (q) { return 0.5 * (1 + erf(q / Math.SQRT2)); };
    return { z: z, p: S.alt === 'greater' ? 1 - P(z) : S.alt === 'less' ? P(z) : 2 * (1 - P(Math.abs(z))) };
  }
  function erf(x) { var s = x < 0 ? -1 : 1; x = Math.abs(x); var tt = 1 / (1 + 0.3275911 * x); return s * (1 - (((((1.061405429 * tt - 1.453152027) * tt) + 1.421413741) * tt - 0.284496736) * tt + 0.254829592) * tt * Math.exp(-x * x)); }

  /* ---------- azioni dello studente ---------- */
  function shuffle() { // «Mescola gli stessi valori»: la permutazione successiva del flusso, mostrata sulla mappa
    if (S.perms.length >= S.B) { S.B = Math.min(9999, S.B + 100); }
    permStep(); S.showing = 'perm'; S.shuffles++;
    flash(nodes.moCard); render(true); note();
  }
  function restore() { S.showing = 'obs'; render(true); }
  function makeGroup() { // «Crea un gruppo simile»: il comune selezionato e i suoi vicini queen ricevono un valore alto
    var i = S.selected != null ? S.selected : ds.byId['086009']; // Enna, al centro dell'isola
    if (S.selected == null) select(i);
    var hi = S.values.slice().sort(function (a, b) { return a - b; })[Math.floor(0.95 * ds.n)];
    [i].concat(ds.contiguity.queen[i]).forEach(function (j) { S.edits[j] = hi; });
    S = recompute(S); flash(nodes.moCard); refresh(); note();
  }
  function resetValues() { S.edits = {}; S = recompute(S); refresh(); note(); }
  function select(i) {
    S.selected = i; map.select(i, false);
    if (i == null) { map.setLinks(null); renderUnit(); renderScatter(); return; }
    var nb = S.local[i] !== undefined ? S.w.nb[S.local[i]].map(function (l) { return S.subset[l]; }) : [];
    map.setLinks(i, nb); renderUnit(); renderScatter();
  }
  function flash(node) { if (!node) return; node.classList.remove('mo-flash'); void node.offsetWidth; node.classList.add('mo-flash'); }
  function note() { if (SA.challenges && SA.challenges.noteStep) SA.challenges.noteStep('moran'); if (codeBox) codeBox.refresh(); }

  /* ---------- disegno ---------- */
  var scale = null;
  function paintMap() {
    var vals = S.showing === 'perm' && S.lastPerm ? S.lastPerm : null;
    scale = SA.geoMap.quantileScale(S.values, function (v) { return fmt(v, 0); });
    map.setFills(function (i) {
      var v = S.values[i];
      if (vals) { var l = S.local[i]; if (l !== undefined) v = vals[l]; }
      return 'var(--geo-q' + scale.cls(v) + ')';
    });
    map.setActive(function (i) { return S.local[i] !== undefined; });
    var lg = el('div', el('div.geo-legend-title', t('Indice di benessere fittizio (valori simulati)', 'Fictitious well-being index (simulated values)') +
      (S.showing === 'perm' ? t(' · mostrati mescolati', ' · shown shuffled') : '')), scale.legend);
    if (S.subset.length < ds.n) lg.appendChild(el('div.geo-legend-row', el('span.geo-legend-item', el('i.geo-sw', { style: 'background:var(--rule);opacity:.55' }), t('comuni fuori dall’analisi', 'municipalities not analysed'))));
    map.setLegend(lg);
  }
  function plain(I) { // una frase in linguaggio corrente
    var a = Math.abs(I - S.mm.E);
    if (I > 0.3) return t('I comuni vicini hanno valori molto più simili tra loro di quanto ci si aspetterebbe mescolando a caso.', 'Neighbouring municipalities have much more similar values than random shuffling would give.');
    if (I > 0.08) return t('I comuni vicini tendono ad assomigliarsi, ma con molte eccezioni.', 'Neighbouring municipalities tend to be alike, with many exceptions.');
    if (I < -0.08) return t('I comuni vicini tendono ad avere valori diversi: alti accanto a bassi.', 'Neighbouring municipalities tend to differ: high values next to low ones.');
    return a < 0.04 ? t('Nessuna somiglianza evidente: un valore simile si ottiene anche mescolando i valori a caso.', 'No visible similarity: shuffling the values gives a similar index.') : t('Somiglianza debole tra comuni vicini.', 'Weak similarity between neighbours.');
  }
  function renderMoran() {
    var I = S.mo.I, last = S.showing === 'perm' && S.perms.length ? S.perms[S.perms.length - 1] : null;
    if (!nodes.bigNum) { nodes.bigI.innerHTML = ''; nodes.bigNum = el('span'); nodes.bigSmall = el('small'); nodes.bigI.append(document.createTextNode('I = '), nodes.bigNum, nodes.bigSmall); }
    SA.anim.number(nodes.bigNum, I, function (v) { return fmt(v, 3); }); // il valore finale mostrato è quello esatto
    nodes.bigSmall.textContent = t('valori al loro posto', 'values in place');
    nodes.say.textContent = plain(I);
    nodes.strip.innerHTML = '';
    if (S.perms.length) {
      nodes.strip.appendChild(el('span.obs', t('osservato ', 'observed ') + fmt(I, 3)));
      S.perms.slice(-8).forEach(function (v) { nodes.strip.appendChild(el('span', fmt(v, 3))); });
      if (S.perms.length > 8) nodes.strip.appendChild(el('span', '… ' + S.perms.length + t(' mescolamenti', ' shuffles')));
    }
    nodes.shuffleNote.textContent = last != null ? t('Sulla mappa: gli stessi valori mescolati tra i comuni. Moran I di questo mescolamento: ', 'On the map: the same values shuffled across municipalities. Moran’s I of this shuffle: ') + fmt(last, 3) : '';
    nodes.restoreBtn.disabled = S.showing !== 'perm';
  }
  function renderUnit() {
    var box = nodes.unit; box.innerHTML = '';
    var i = S.selected;
    if (i == null) { box.appendChild(el('p.muted', t('Clicca un comune sulla mappa (o cercalo per nome) per vedere il suo valore e i suoi vicini.', 'Click a municipality on the map (or search by name) to see its value and neighbours.'))); return; }
    var u = ds.units[i], l = S.local[i], inA = l !== undefined, nb = inA ? S.w.nb[l] : [];
    var nbMean = nb.length ? mean(nb.map(function (q) { return S.x[q]; })) : NaN;
    var rows = [[t('Provincia', 'Province'), SA.geo.provinceName(ds, u)], [t('Valore (simulato)', 'Value (simulated)'), fmt(S.values[i], 1)],
      [t('Vicini', 'Neighbours'), inA ? String(nb.length) : t('fuori dall’analisi', 'not analysed')], [t('Media dei vicini', 'Neighbours’ mean'), isFinite(nbMean) ? fmt(nbMean, 1) : '—']];
    if (S.level !== 'esplora' && inA) {
      var contrib = S.w.W.length / S.w.s0 * S.mo.z[l] * S.mo.lag[l] / S.mo.ss;
      rows.push([t('Contributo a I', 'Contribution to I'), (contrib >= 0 ? '+' : '') + fmt(contrib, 4)]);
    }
    if (S.level === 'approfondisci') rows.push([t('Codice ISTAT · area', 'ISTAT code · area'), u.id + ' · ' + fmt(u.area, 1) + ' km²']);
    box.append(el('h4', u.name), el('dl', rows.reduce(function (a, r) { a.push(el('dt', r[0]), el('dd', r[1])); return a; }, [])));
    if (!inA) box.appendChild(el('p.muted', S.local[i] === undefined && !u.main && !S.islands ? t('Le isole minori sono escluse: con confini in comune non hanno vicini. Includile e scegli kNN per collegarle.', 'Minor islands are excluded: by shared borders they have no neighbours. Include them and choose kNN to connect them.') : t('Isolato per questo W: escluso dal calcolo.', 'Isolated under this W: excluded from the computation.')));
  }
  function renderScatter() {
    var P = SA.plot, z = S.mo.z, sdz = Math.sqrt(S.mo.ss / z.length), zs = z.map(function (v) { return v / sdz; }), lg = S.mo.lag.map(function (v) { return v / sdz; });
    var lim = Math.max(3, Math.ceil(Math.max.apply(null, zs.map(Math.abs).concat(lg.map(Math.abs))) * 1.05 * 2) / 2);
    var adv = S.level === 'approfondisci';
    var F = P.frame(nodes.scatter, { W: 520, H: 440, x: [-lim, lim], y: [-lim, lim], xlabel: adv ? 'z (valore standardizzato)' : t('valore del comune (standardizzato)', 'municipality value (standardised)'),
      ylabel: adv ? 'Wz (lag spaziale)' : t('media dei vicini (standardizzata)', 'neighbours’ mean (standardised)'), label: t('Grafico di Moran: ogni punto è un comune', 'Moran scatterplot: one point per municipality') });
    var th = F.t, g = F.g, svgns = 'http://www.w3.org/2000/svg';
    P.svg('line', { x1: F.x(0), x2: F.x(0), y1: F.y(-lim), y2: F.y(lim), stroke: th.rule_2 }, g); P.svg('line', { x1: F.x(-lim), x2: F.x(lim), y1: F.y(0), y2: F.y(0), stroke: th.rule_2 }, g);
    var sel = S.selected != null && S.local[S.selected] !== undefined ? S.local[S.selected] : -1, nbset = {};
    if (sel >= 0) S.w.nb[sel].forEach(function (q) { nbset[q] = 1; });
    var gp = P.svg('g', { class: 'mo-scatter' }, g);
    zs.forEach(function (v, l) {
      var c = P.svg('circle', { cx: F.x(v), cy: F.y(lg[l]), r: l === sel ? 7 : nbset[l] ? 5 : 3.4, class: 'pt' + (l === sel ? ' sel' : ''), fill: l === sel ? th.accent : nbset[l] ? th.c2 : th.c1, 'fill-opacity': l === sel || nbset[l] ? 0.95 : 0.45, 'data-l': l }, gp);
      var tt = document.createElementNS(svgns, 'title'); tt.textContent = ds.units[S.subset[l]].name; c.appendChild(tt);
    });
    // retta OLS di Wz su z: con W standardizzata per riga e senza isolati la pendenza è proprio I (S0 = n)
    var slope = S.mo.I * S.w.s0 / z.length;
    P.svg('line', { x1: F.x(-lim), y1: F.y(-lim * slope), x2: F.x(lim), y2: F.y(lim * slope), stroke: th.accent, 'stroke-width': 2.6 }, g);
    P.text(g, F.x(lim) - 6, F.y(lim * slope) + (slope > 0 ? 16 : -8), t('pendenza = I', 'slope = I'), { 'text-anchor': 'end', fill: th.accent, 'font-size': 12, 'font-weight': 700 });
    [['HH', 1, 1], ['LL', -1, -1], ['HL', 1, -1], ['LH', -1, 1]].forEach(function (q) { if (S.level !== 'esplora') P.text(g, F.x(q[1] * lim * 0.86), F.y(q[2] * lim * 0.88), q[0], { 'text-anchor': 'middle', fill: th.ink_3, 'font-size': 12, 'font-weight': 700 }); });
    gp.addEventListener('click', function (ev) { var c = ev.target.closest && ev.target.closest('circle.pt'); if (!c) return; var gi = S.subset[+c.getAttribute('data-l')]; select(gi); map.focusOn(gi); });
  }
  function renderHist() {
    var P = SA.plot, I = S.mo.I, k = S.perms.length, vals = S.perms.concat([I]);
    var lo = Math.min.apply(null, vals.concat([S.mm.E - 0.1])), hi = Math.max.apply(null, vals.concat([S.mm.E + 0.1])), pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    var BINS = 30, cnt = new Array(BINS).fill(0), bw = (hi - lo) / BINS, mx = 1;
    S.perms.forEach(function (v) { cnt[Math.min(BINS - 1, Math.floor((v - lo) / bw))]++; });
    cnt.forEach(function (c) { mx = Math.max(mx, c); });
    var F = P.frame(nodes.hist, { W: 520, H: 300, x: [+lo.toFixed(3), +hi.toFixed(3)], y: [0, Math.max(2, Math.ceil(mx * 1.15))], xlabel: t('Moran I dopo il mescolamento', 'Moran’s I after shuffling'), ylabel: t('mescolamenti', 'shuffles'), label: t('Distribuzione di Moran I mescolando i valori', 'Distribution of Moran’s I under shuffling') });
    var th = F.t, g = F.g;
    cnt.forEach(function (c, b) { if (c) P.svg('rect', { x: F.x(lo + b * bw) + 0.5, width: Math.max(1, F.x(lo + bw) - F.x(lo) - 1), y: F.y(c), height: F.y(0) - F.y(c), fill: th.c1, 'fill-opacity': 0.55 }, g); });
    P.svg('line', { x1: F.x(I), x2: F.x(I), y1: F.m.t, y2: F.y(0), stroke: th.accent, 'stroke-width': 3 }, g);
    P.text(g, F.x(I) + (I > (lo + hi) / 2 ? -6 : 6), F.m.t + 14, t('osservato ', 'observed ') + fmt(I, 3), { 'text-anchor': I > (lo + hi) / 2 ? 'end' : 'start', fill: th.accent, 'font-size': 12, 'font-weight': 700 });
    if (S.level === 'approfondisci') { P.svg('line', { x1: F.x(S.mm.E), x2: F.x(S.mm.E), y1: F.m.t + 20, y2: F.y(0), stroke: th.c_theory, 'stroke-dasharray': '6 4', 'stroke-width': 1.6 }, g); P.text(g, F.x(S.mm.E) + 5, F.m.t + 32, 'E[I] = −1/(n−1)', { fill: th.c_theory, 'font-size': 11 }); }
    if (!k) P.text(g, F.x((lo + hi) / 2), F.y(1), t('Premi «Mescola gli stessi valori» per costruire la distribuzione', 'Press “Shuffle the same values” to build the distribution'), { 'text-anchor': 'middle', fill: th.ink_3, 'font-size': 12.5 });
  }
  function renderTable() {
    var b = SA.ui.badge, pn = pNorm(), p = pMC(), n = S.x.length, rows = [];
    rows.push([t('Moran I osservato', 'Observed Moran’s I'), '—', fmt(S.mo.I, 4), b('none')]);
    rows.push([t('Comuni analizzati · legami in W', 'Municipalities analysed · links in W'), n + ' · ' + S.w.links, methodLabel(), b('exact')]);
    rows.push([t('Valore atteso mescolando: E[I]', 'Expected value under shuffling: E[I]'), fmt(S.mm.E, 4) + ' = −1/(n−1)', S.perms.length ? fmt(mean(S.perms), 4) + t(' (media dei ', ' (mean of ') + S.perms.length + ')' : '—', b(S.perms.length ? 'mc' : 'exact')]);
    if (S.level !== 'esplora') rows.push([t('Mescolamenti con I ≥ osservato · p Monte Carlo', 'Shuffles with I ≥ observed · Monte Carlo p'), '—', S.perms.length ? Math.round(p * (S.perms.length + 1) - 1) + ' / ' + S.perms.length + ' · p = ' + fmt(p, 4) : t('premi Mescola o Avvia', 'press Shuffle or Start'), b('mc')]);
    if (S.level === 'approfondisci') {
      rows.push([t('Deviazione standard di I sotto randomizzazione', 'SD of I under randomisation'), fmt(Math.sqrt(S.mm.V), 4), S.perms.length > 1 ? fmt(sd(S.perms), 4) : '—', b('exact')]);
      rows.push([t('z e p (approssimazione normale)', 'z and p (normal approximation)'), 'z = ' + fmt(pn.z, 2), (pn.p < 1e-4 ? 'p < 0,0001' : 'p = ' + fmt(pn.p, 4)), b('asym')]);
    }
    nodes.tbody.innerHTML = '';
    rows.forEach(function (r) { nodes.tbody.appendChild(el('tr', el('td', r[0]), el('td', r[1]), el('td', r[2]), el('td', r[3]))); });
  }
  function methodLabel() {
    return { queen: t('queen: confine in comune, anche un punto', 'queen: shared border, even a point'), rook: t('rook: confine in comune di lunghezza positiva', 'rook: shared border of positive length'),
      knn: S.k + t(' vicini più prossimi (centroidi)', ' nearest neighbours (centroids)'), distance: t('centroidi entro ', 'centroids within ') + S.km + ' km' }[S.method] + t(', standardizzata per riga', ', row-standardised');
  }
  function interpretation() {
    var I = S.mo.I, p = pMC(), k = S.perms.length, box = nodes.interp;
    var html = '<p><strong>' + t('In parole semplici. ', 'In plain words. ') + '</strong>' + plain(I) + '</p>';
    if (k) html += '<p>' + t('Su ' + k + ' mescolamenti degli stessi valori, ' + Math.round(p * (k + 1) - 1) + ' hanno dato un indice almeno pari a quello osservato.', 'Out of ' + k + ' shuffles of the same values, ' + Math.round(p * (k + 1) - 1) + ' gave an index at least as large as the observed one.') + '</p>';
    if (S.scenario === 'gradiente') html += '<p class="callout warn">' + t('Qui i valori crescono da sud verso nord: anche senza alcuna interazione tra comuni, un andamento geografico della media produce un I positivo. Moran non distingue da solo trend e dipendenza.', 'Here values rise from south to north: even without any interaction between municipalities, a geographic trend in the mean produces a positive I. Moran alone cannot separate trend from dependence.') + '</p>';
    if (S.level !== 'esplora') html += '<p>' + t('I dipende dalla definizione di vicinato: con lo stesso insieme di valori, W diversi confrontano coppie di comuni diverse. Il W scelto qui è: ', 'I depends on the neighbourhood definition: with the same values, different W compare different pairs of municipalities. The W chosen here is: ') + methodLabel() + '.</p>';
    if (S.level === 'approfondisci') html += '<p>' + t('Il p-value per permutazione presuppone che, sotto l’ipotesi nulla, ogni assegnazione dei valori ai comuni sia ugualmente probabile (scambiabilità). Non dice perché i comuni vicini si assomigliano né quanto è forte un eventuale processo che li lega.', 'The permutation p-value assumes that, under the null hypothesis, every assignment of values to municipalities is equally likely (exchangeability). It does not say why neighbours are alike, nor how strong a linking process is.') + '</p>';
    box.innerHTML = html;
  }
  function refresh() { paintMap(); renderMoran(); renderUnit(); renderScatter(); renderHist(); renderTable(); interpretation(); applyLevel(); select(S.selected); }
  var histT = null; // Macrofase A: istogramma e tabella al massimo ~6 volte al secondo durante la simulazione
  function render(full) {
    if (!histT) histT = SA.anim.throttle(function () { renderHist(); renderTable(); }, 160);
    if (full) { paintMap(); renderMoran(); renderHist(); renderTable(); interpretation(); } else { renderMoran(); histT(); }
  }

  /* ---------- livelli ---------- */
  function applyLevel() {
    var L = S.level;
    nodes.levelBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.level === L)); });
    nodes.wControls.classList.toggle('mo-hidden', L === 'esplora');
    nodes.permCard.classList.toggle('mo-hidden', L !== 'approfondisci');
    nodes.formal.classList.toggle('mo-hidden', L !== 'approfondisci');
    nodes.levelHint.textContent = { esplora: t('Una domanda, una mappa, due azioni. Nessuna formula richiesta.', 'One question, one map, two actions. No formula needed.'),
      comprendi: t('Cambia la definizione di vicinato e guarda il contributo del comune selezionato.', 'Change the neighbourhood definition and look at the selected municipality’s contribution.'),
      approfondisci: t('Distribuzione di permutazione, p-value, momenti esatti e codice R.', 'Permutation distribution, p-value, exact moments and R code.') }[L];
  }

  /* ---------- codice R ---------- */
  function rVec(a, digits) { var out = [], line = []; a.forEach(function (v, i) { line.push(typeof v === 'number' ? (digits ? v.toPrecision(digits) : String(v)) : '"' + v + '"'); if (line.length === 8 || i === a.length - 1) { out.push(line.join(', ')); line = []; } }); return 'c(\n  ' + out.join(',\n  ') + '\n)'; }
  function rNb(nb) { return 'c(' + nb.map(function (row) { return '"' + row.map(function (j) { return j + 1; }).join(' ') + '"'; }).reduce(function (acc, s, i) { return acc + (i ? (i % 10 ? ', ' : ',\n  ') : '\n  ') + s; }, '') + '\n)'; }
  function codeR() {
    var sc = SCEN[S.scenario], edits = Object.keys(S.edits).map(Number).sort(function (a, b) { return a - b; });
    var L = ['# ───────────────────────────────────────────────────────────────',
      '# StatAtlas · Lab 26 — Moran globale sui comuni della Sicilia',
      '# Confini: Istat, confini delle unità amministrative a fini statistici al 1/1/2026 (CC BY 4.0).',
      '# VALORI SIMULATI: «indice di benessere fittizio», non dati osservati.',
      '# R0: stessi valori (rigenerati dal seed e confrontati con quelli del browser).',
      '# R1: stesso Moran I e stessi momenti di randomizzazione (spdep::moran.test).',
      '# R2: stesse permutazioni: spdep::moran.mc usa sample(x) in sequenza, come StatAtlas, con set.seed(' + S.permSeed + ').',
      '# ───────────────────────────────────────────────────────────────',
      'library(spdep)   # install.packages("spdep")', '',
      '# 1. I 391 comuni (ordine per codice ISTAT) e la contiguità queen della generazione dei dati',
      'id_tutti <- ' + rVec(ds.units.map(function (u) { return u.id; })),
      'queen_tutti <- ' + rNb(ds.contiguity.queen),
      'nb_da_stringhe <- function(s) lapply(s, function(r) if (nchar(r)) as.integer(strsplit(r, " ")[[1]]) else 0L)',
      'Wg <- matrix(0, 391, 391); qn <- nb_da_stringhe(queen_tutti)',
      'for (i in 1:391) if (qn[[i]][1] > 0) Wg[i, qn[[i]]] <- 1 / length(qn[[i]])', '',
      '# 2. Valori dello scenario «' + sc.it + '» (seed ' + S.seed + ')',
      'set.seed(' + S.seed + ')', 'eps <- rnorm(391)'];
    if (sc.trend) L.push('cy <- ' + rVec(ds.units.map(function (u) { return u.cy; }), 9) + '   # nord del centroide (m, UTM 33N)', 'v <- (cy - mean(cy)) / sd(cy) + 0.5 * eps');
    else if (!sc.rho) L.push('v <- eps');
    else L.push('v <- solve(diag(391) - (' + sc.rho + ') * Wg, eps)   # processo SAR: (I − ρW) v = ε');
    L.push('valori <- 50 + 15 * (v - mean(v)) / sd(v)');
    if (edits.length) L.push('# «Crea un gruppo simile»: valori modificati sulla mappa', 'valori[c(' + edits.map(function (i) { return i + 1; }).join(', ') + ')] <- c(' + edits.map(function (i) { return S.edits[i].toPrecision(17); }).join(', ') + ')');
    L.push('', '# 3. Comuni analizzati e matrice W (' + methodLabel() + ')',
      'analizzati <- c(' + S.subset.map(function (g) { return g + 1; }).reduce(function (acc, v, i) { return acc + (i ? (i % 20 ? ', ' : ',\n  ') : '') + v; }, '') + ')',
      'x <- valori[analizzati]',
      'x_browser <- ' + rVec(S.x, 15),
      'stopifnot(max(abs(x - x_browser)) < 1e-8)   # R0: stessi valori del browser',
      'nb <- nb_da_stringhe(' + rNb(S.w.nb) + ')',
      'class(nb) <- "nb"; attr(nb, "region.id") <- id_tutti[analizzati]',
      'lw <- nb2listw(nb, style = "W")', '',
      '# 4. Moran I, test sotto randomizzazione e test per permutazione',
      'I <- moran(x, lw, length(x), Szero(lw))$I',
      'cat("Moran I =", I, "  (browser:", ' + S.mo.I.toPrecision(15) + ', ")\\n")',
      'moran.test(x, lw, randomisation = TRUE, alternative = "' + S.alt + '")',
      'set.seed(' + S.permSeed + ')',
      'mc <- moran.mc(x, lw, nsim = ' + Math.max(S.B, 99) + ', alternative = "' + S.alt + '")', 'mc',
      'hist(mc$res[1:' + Math.max(S.B, 99) + '], breaks = 30, main = "Moran I mescolando i valori", xlab = "I"); abline(v = I, col = "#9A3412", lwd = 3)', '',
      '# 5. (facoltativo) controllo indipendente di W dai confini ISTAT originali, se il file è disponibile',
      'shp <- "Limiti01012026_g/Com01012026_g/Com01012026_g_WGS84.shp"',
      'if (file.exists(shp) && requireNamespace("sf", quietly = TRUE)) {',
      '  com <- sf::st_read(shp, quiet = TRUE); sic <- com[com$COD_REG == 19, ]; sic <- sic[order(sic$PRO_COM_T), ]',
      '  stopifnot(identical(sic$PRO_COM_T, id_tutti))',
      '  q_r <- poly2nb(sic, queen = TRUE); q_js <- nb_da_stringhe(queen_tutti)',
      '  cat("queen identica a quella del browser:", all(mapply(function(a, b) identical(sort(as.integer(a[a > 0])), sort(b[b > 0])), q_r, q_js)), "\\n")',
      '}', '');
    return L.join('\n');
  }

  /* ---------- teoria (drawer) ---------- */
  var THEORY = {
    base: function () {
      return el('div.prose', { html: t(
        '<h3>La domanda</h3><p>Se conosci il valore di un comune, sai qualcosa anche sui comuni confinanti? Moran I riassume in un numero quanto i valori dei comuni vicini si somigliano, rispetto a una disposizione casuale degli stessi valori.</p>' +
        '<div class="box def" data-title="Definizione"><p>Con <em>z<sub>i</sub></em> = valore del comune <em>i</em> meno la media e <em>w<sub>ij</sub></em> = peso del vicino <em>j</em> (zero se non sono vicini):</p><div class="eq" data-tex="I = \\frac{n}{S_0}\\,\\frac{\\sum_i \\sum_j w_{ij} z_i z_j}{\\sum_i z_i^2}, \\qquad S_0 = \\sum_i \\sum_j w_{ij}"></div></div>' +
        '<h3>Come si legge</h3><p>I &gt; 0: valori simili stanno vicini (alti accanto ad alti, bassi accanto a bassi). I &lt; 0: vicini diversi tra loro. Vicino a −1/(n − 1): nessuna struttura rispetto al mescolamento.</p>' +
        '<h3>Il grafico di Moran</h3><p>Ogni punto è un comune: in ascissa il suo valore, in ordinata la media dei suoi vicini. Con pesi standardizzati per riga la pendenza della retta è proprio I.</p>' +
        '<div class="callout warn">I dipende da chi consideri vicino (W). Lo stesso insieme di valori dà indici diversi con W diversi: la scelta di W fa parte della domanda.</div>',
        '<h3>The question</h3><p>If you know a municipality’s value, do you also learn something about its neighbours? Moran’s I summarises how alike neighbouring values are, compared with a random arrangement of the same values.</p>' +
        '<div class="box def" data-title="Definition"><p>With <em>z<sub>i</sub></em> = value of municipality <em>i</em> minus the mean and <em>w<sub>ij</sub></em> = weight of neighbour <em>j</em> (zero if not neighbours):</p><div class="eq" data-tex="I = \\frac{n}{S_0}\\,\\frac{\\sum_i \\sum_j w_{ij} z_i z_j}{\\sum_i z_i^2}, \\qquad S_0 = \\sum_i \\sum_j w_{ij}"></div></div>' +
        '<h3>How to read it</h3><p>I &gt; 0: similar values cluster. I &lt; 0: neighbours differ. Close to −1/(n − 1): no structure beyond shuffling.</p>' +
        '<h3>The Moran scatterplot</h3><p>One point per municipality: its value against its neighbours’ mean. With row-standardised weights the slope of the line is exactly I.</p>' +
        '<div class="callout warn">I depends on who counts as a neighbour (W). The same values give different indices under different W.</div>') });
    },
    adv: function () {
      return el('div.prose', { html: t(
        '<h3>Ipotesi nulla di scambiabilità</h3><p>Il test per permutazione tiene fissi i valori e i confini e assegna i valori ai comuni a caso: sotto questa nulla, con diagonale di W nulla e valori non costanti,</p><div class="eq" data-tex="\\E[I] = -\\frac{1}{n - 1}"></div><p>e la varianza ha una forma chiusa (Cliff e Ord) che dipende da W attraverso S<sub>0</sub>, S<sub>1</sub>, S<sub>2</sub> e dalla curtosi dei valori. Il p-value Monte Carlo con B permutazioni è (1 + #{I* ≥ I}) / (B + 1).</p>' +
        '<h3>W per aree reali</h3><p>Queen: comuni con un tratto o anche un solo punto di confine in comune. Rook: confine condiviso di lunghezza positiva. Qui sono calcolati sui confini ISTAT originali, prima della semplificazione usata per disegnare la mappa. Le isole minori non hanno confini in comune: restano isolate, a meno di scegliere esplicitamente un W per distanza o kNN.</p>' +
        '<h3>Trend e dipendenza</h3><p>Un gradiente geografico della media (lo scenario nord–sud) genera I &gt; 0 anche con errori indipendenti. Per parlare di dipendenza residua serve un modello per la media (lab 31).</p>' +
        '<h3>Dati simulati, confini veri</h3><p>I valori sono generati da un processo autoregressivo simultaneo (SAR): (I − ρW)v = ε, con ρ positivo (vicini simili), nullo o negativo. ρ e I sono quantità diverse: I è una statistica descrittiva calcolata dai dati, ρ un parametro del modello generatore.</p>',
        '<h3>Exchangeability null</h3><p>The permutation test keeps values and boundaries fixed and assigns values to municipalities at random; under this null, with zero diagonal and non-constant values,</p><div class="eq" data-tex="\\E[I] = -\\frac{1}{n - 1}"></div><p>and the variance has a closed form (Cliff and Ord) depending on W through S<sub>0</sub>, S<sub>1</sub>, S<sub>2</sub> and on the kurtosis of the values. The Monte Carlo p-value with B permutations is (1 + #{I* ≥ I}) / (B + 1).</p>' +
        '<h3>W for real areas</h3><p>Queen: municipalities sharing a stretch or even a single point of border. Rook: shared border of positive length. Both are computed from the original ISTAT boundaries, before the simplification used for drawing. Minor islands share no border and stay isolated unless a distance or kNN W is chosen explicitly.</p>' +
        '<h3>Trend versus dependence</h3><p>A geographic gradient in the mean (north–south scenario) yields I &gt; 0 even with independent errors.</p>' +
        '<h3>Simulated data, real boundaries</h3><p>Values come from a simultaneous autoregressive process (SAR): (I − ρW)v = ε, with positive, zero or negative ρ. ρ and I differ: I is a descriptive statistic, ρ a parameter of the generating model.</p>') });
    }
  };

  /* ---------- curricolo, sfide, inglese: sostituiscono quelli della vecchia mappa quadrata ---------- */
  function curriculum() {
    var c = SA.content && SA.content.moran, p = SA.pedagogy && SA.pedagogy.moran;
    if (c) {
      c.obiettivi = ['Riconoscere una somiglianza tra territori vicini su una mappa reale', 'Confrontare i valori osservati con mescolamenti casuali degli stessi valori', 'Definire il vicinato (queen, rook, kNN, distanza) e vederne l’effetto su Moran I', 'Interpretare il p-value per permutazione e distinguere trend da dipendenza'];
      c.valutiamo = [['Mappa', 'confini reali ISTAT dei comuni siciliani, valori simulati e dichiarati come tali'], ['Mescolamento', 'gli stessi valori riassegnati a caso ai comuni: che cosa resta e che cosa cambia'], ['Vicinato', 'queen, rook, k vicini o distanza: chi viene confrontato con chi'], ['Inferenza', 'distribuzione di permutazione, p-value Monte Carlo e approssimazione normale']];
      c.tabella = 'Moran I è calcolato sui valori dei comuni analizzati e sulla matrice W scelta. E[I] = −1/(n−1) è esatto sotto permutazione uniforme dei valori; la deviazione standard di randomizzazione è esatta (formula di Cliff e Ord); il p-value per permutazione è una stima Monte Carlo; quello normale è un’approssimazione asintotica.';
      c.esempio = '<p><strong>Esempio svolto.</strong> Scenario «comuni vicini simili» (ρ = 0,85), 383 comuni dell’isola maggiore, W queen: I ≈ 0,6. Mescolando 199 volte gli stessi valori, gli indici restano vicini a −1/382 ≈ −0,003 e nessuno si avvicina a 0,6: p = 1/200 = 0,005. Con lo scenario «nessuna somiglianza» I è vicino a zero e il p-value non è piccolo.</p>';
      c.errori = ['Leggere una mappa colorata come prova di dipendenza senza confrontarla con i mescolamenti', 'Dimenticare che I cambia con la definizione di vicinato W', 'Scambiare un gradiente geografico della media per interazione tra comuni', 'Trattare valori simulati come statistiche ufficiali dei comuni', 'Leggere il p-value come probabilità che l’ipotesi nulla sia vera'];
      c.esercizi = [['Perché, mescolando i valori, la media di Moran I è vicina a −1/(n − 1) e non a zero?', 'Sotto permutazione uniforme dei valori con diagonale di W nulla, E[I] = −1/(n − 1): con 383 comuni circa −0,0026.'], ['Con 199 mescolamenti e nessuno con I maggiore o uguale a quello osservato, quanto vale il p-value?', '(0 + 1)/(199 + 1) = 0,005: è il valore minimo con 199 permutazioni.'], ['Perché le isole minori sono escluse con W queen?', 'Non hanno confini in comune con altri comuni: con pesi standardizzati per riga la loro riga sarebbe vuota. Si possono includere con un W kNN, che però collega punti separati dal mare.']];
      c.riferimenti = ['Moran P. A. P. (1950). Notes on continuous stochastic phenomena. Biometrika 37, 17–23.', 'Cliff A. D., Ord J. K. (1981). Spatial Processes: Models and Applications. Pion.', 'Anselin L. (1995). Local indicators of spatial association — LISA. Geographical Analysis 27, 93–115.', 'Bivand R., Pebesma E., Gómez-Rubio V. (2013). Applied Spatial Data Analysis with R, 2ª ed. Springer.', 'Istat (2026). Confini delle unità amministrative a fini statistici al 1° gennaio 2026. CC BY 4.0.'];
    }
    if (p) {
      p.guida = ['Guarda la mappa: i colori sono valori simulati di un indice fittizio sui veri comuni siciliani. Ti sembra che i comuni vicini si somiglino?', 'Premi «Mescola gli stessi valori»: gli stessi colori vengono riassegnati a caso. Confronta Moran I osservato con quelli dei mescolamenti.', 'Clicca un comune: vedi i suoi vicini sulla mappa e il suo punto nel grafico di Moran. Prova «Crea un gruppo simile».', 'Nei livelli Comprendi e Approfondisci cambia il vicinato, costruisci la distribuzione di permutazione e leggi il p-value.'];
      p.formula = String.raw`I=\frac{n}{S_0}\frac{z^{\top}Wz}{z^{\top}z}`;
      p.formulaNote = 'Pesi W standardizzati per riga sui comuni analizzati; isolati esclusi dall’analisi.';
    }
    if (SA.english && SA.english.labs && SA.english.labs.moran) Object.assign(SA.english.labs.moran, {
      blurb: 'Real Sicilian municipalities, simulated values: shuffle the same values, change the neighbourhood and test spatial similarity.',
      question: 'Are neighbouring municipalities more alike than chance would suggest?',
      experiment: 'Shuffle the same values across municipalities, create a cluster of similar values and change the definition of neighbours (queen, rook, kNN, distance).',
      limit: 'Simulated values on real boundaries; a positive Moran’s I does not identify the process that makes neighbours alike, and a geographic trend can produce it.' });
    if (SA.englishGoals) SA.englishGoals.moran = ['Recognise similarity between neighbouring areas on a real map', 'Compare observed values with random shuffles of the same values', 'Define neighbourhoods (queen, rook, kNN, distance) and see their effect on Moran’s I', 'Interpret the permutation p-value and separate trend from dependence'];
    if (!SA.challenges) return;
    SA.challenges.bank.moran = [
      { id: 'mo-geo-1', level: 'Comprensione', title: 'Mescola gli stessi valori', baseline: true, stage: 0,
        task: 'Apri la sfida e premi «Mescola gli stessi valori» almeno tre volte, senza cambiare scenario o vicinato.',
        question: 'Che cosa cambia quando mescoli i valori tra i comuni?',
        options: ['Solo chi sta accanto a chi: media, varianza e confini restano gli stessi, quindi cambia la somiglianza tra vicini.', 'I valori vengono rigenerati dal modello.', 'Cambiano i confini dei comuni e quindi la matrice W.'], correct: 0,
        explanation: 'Il mescolamento riassegna lo stesso insieme di valori ai comuni: la distribuzione resta identica, cambia la disposizione. Moran I misura proprio la disposizione rispetto a W.',
        rule: function (s, b) { if (!b) return { ready: false, message: 'Apri la sfida per registrare la situazione iniziale.' }; var d = (s.shuffles || 0) - (b.shuffles || 0); return { ready: d >= 3 && s.valuesKey === b.valuesKey, message: d >= 3 ? 'Mescolamenti osservati: ' + d + '.' : 'Mescolamenti fatti: ' + Math.max(0, d) + ' di 3.' }; } },
      { id: 'mo-geo-2', level: 'Applicazione', title: 'Stessi valori, vicinato diverso', baseline: true, stage: 1,
        task: 'Passa al livello Comprendi e cambia la definizione di vicinato (per esempio da queen a kNN) senza modificare i valori.',
        question: 'Perché Moran I cambia anche se i valori dei comuni non sono cambiati?',
        options: ['Perché W stabilisce quali coppie di comuni vengono confrontate e con quale peso.', 'Perché la mappa viene ridisegnata con colori diversi.', 'Perché cambia la media dei valori.'], correct: 0,
        explanation: 'I è una funzione dei valori E di W: cambiare il vicinato cambia la domanda statistica, non i dati.',
        rule: function (s, b) { if (!b) return { ready: false, message: 'Apri la sfida per registrare la situazione iniziale.' }; var ok = s.wKey !== b.wKey && s.valuesKey === b.valuesKey; return { ready: ok, message: ok ? 'Nuovo vicinato, stessi valori: I = ' + fmt(s.I, 3) + '.' : 'Cambia il vicinato lasciando invariati i valori.' }; } },
      { id: 'mo-geo-3', level: 'Avanzato', title: 'Quanto è raro questo I?', baseline: true, stage: 2,
        task: 'Nel livello Approfondisci costruisci la distribuzione con almeno 199 mescolamenti sugli stessi dati e leggi il p-value.',
        question: 'Con 199 mescolamenti e nessuno con I maggiore o uguale a quello osservato, p = 1/200 = 0,005. Che cosa significa?',
        options: ['Che, se i valori fossero assegnati ai comuni in modo scambiabile, un I così grande capiterebbe raramente; non dice perché i vicini si somigliano.', 'Che la probabilità che l’ipotesi nulla sia vera è 0,005.', 'Che i comuni si influenzano causalmente.'], correct: 0,
        explanation: 'Il p-value è calcolato sotto la nulla di scambiabilità: misura quanto è insolito I rispetto ai mescolamenti, non la probabilità dell’ipotesi né il meccanismo.',
        rule: function (s) { return { ready: (s.nPerm || 0) >= 199, message: (s.nPerm || 0) >= 199 ? 'Distribuzione con ' + s.nPerm + ' mescolamenti: p = ' + fmt(s.p, 3) + '.' : 'Mescolamenti: ' + (s.nPerm || 0) + ' di 199.' }; } }
    ];
    SA.englishChallenges = SA.englishChallenges || {};
    SA.englishChallenges.moran = [
      ['Shuffle the same values', 'What changes when you shuffle the values across municipalities?', ['Only who sits next to whom: mean, variance and boundaries stay the same, so the similarity between neighbours changes.', 'The values are regenerated by the model.', 'The municipal boundaries and hence the matrix W change.'], 'Shuffling reassigns the same set of values: the distribution is identical, the arrangement changes. Moran’s I measures the arrangement relative to W.'],
      ['Same values, different neighbourhood', 'Why does Moran’s I change although the values did not?', ['Because W decides which pairs of municipalities are compared and with which weight.', 'Because the map is redrawn with different colours.', 'Because the mean of the values changes.'], 'I is a function of the values AND of W: changing the neighbourhood changes the statistical question, not the data.'],
      ['How rare is this I?', 'With 199 shuffles and none at least as large as the observed I, p = 1/200 = 0.005. What does it mean?', ['That, if values were assigned to municipalities exchangeably, such a large I would rarely occur; it does not say why neighbours are alike.', 'That the probability that the null hypothesis is true is 0.005.', 'That municipalities influence each other causally.'], 'The p-value is computed under the exchangeability null: it measures how unusual I is among shuffles, not the probability of the hypothesis or the mechanism.']
    ];
    SA.englishChallenges.pilotTasks = SA.englishChallenges.pilotTasks || {};
    SA.englishChallenges.pilotTasks.moran = ['Open the challenge and press “Shuffle the same values” at least three times, without changing scenario or neighbourhood.', 'Switch to the Understand level and change the neighbourhood definition (e.g. from queen to kNN) without changing the values.', 'In the Go deeper level build the distribution with at least 199 shuffles on the same data and read the p-value.'];
  }

  /* ---------- montaggio ---------- */
  function seg(label, options, value, onchange) {
    var box = el('div.seg', { role: 'group', 'aria-label': label, 'data-trace-name': label });
    options.forEach(function (o) {
      box.appendChild(el('button', { type: 'button', 'aria-pressed': String(o[0] === value), onclick: function () { box.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); this.setAttribute('aria-pressed', 'true'); onchange(o[0]); } }, o[1]));
    });
    return box;
  }
  function changeW(fn) { fn(); var sel = S.selected; S = recompute(S); S.selected = sel; if (run) { run.stop(); run.refresh(); } refresh(); note(); buildWControls(); }
  function buildWControls() {
    var box = nodes.wControls; box.innerHTML = '';
    box.append(el('h3', t('Chi è vicino a chi', 'Who neighbours whom')),
      el('label.field', el('span', t('Vicinato (W)', 'Neighbourhood (W)')), el('select', { onchange: function () { var v = this.value; changeW(function () { S.method = v; }); } },
        [['queen', t('queen: confine in comune (anche un punto)', 'queen: shared border (even a point)')], ['rook', t('rook: confine in comune di lunghezza positiva', 'rook: shared border of positive length')], ['knn', t('k vicini più prossimi', 'k nearest neighbours')], ['distance', t('entro una distanza', 'within a distance')]]
          .map(function (o) { return el('option', { value: o[0], selected: o[0] === S.method }, o[1]); }))));
    if (S.method === 'knn') box.appendChild(SA.ui.slider(t('Numero di vicini k', 'Number of neighbours k'), { min: 1, max: 12, step: 1, value: S.k, format: String, onchange: function (v) { changeW(function () { S.k = v; }); } }));
    if (S.method === 'distance') box.appendChild(SA.ui.slider(t('Distanza massima tra centroidi (km)', 'Maximum centroid distance (km)'), { min: 6, max: 40, step: 1, value: S.km, format: function (v) { return v + ' km'; }, onchange: function (v) { changeW(function () { S.km = v; }); } }));
    box.appendChild(el('label.field', { style: 'flex-direction:row;display:flex;gap:8px;align-items:center' }, el('input', { type: 'checkbox', checked: S.islands, onchange: function () { var v = this.checked; changeW(function () { S.islands = v; }); } }), el('span', t('Includi le isole minori', 'Include the minor islands'))));
    var info = S.dropped.length ? t('Esclusi perché senza vicini con questo W: ', 'Excluded as they have no neighbours under this W: ') + S.dropped.map(function (g) { return ds.units[g].name; }).join(', ') + '.' : S.islands ? t('Isole collegate dal W scelto.', 'Islands linked by the chosen W.') : t('Analisi sui 383 comuni dell’isola maggiore.', 'Analysis on the 383 municipalities of the main island.');
    box.appendChild(el('p.muted', { style: 'margin:0;font-size:.85rem' }, info + ' ' + S.w.links + t(' legami; simmetrico: ', ' links; symmetric: ') + (S.w.symmetric ? t('sì', 'yes') : t('no', 'no')) + '.'));
  }

  SA.registerLab('moran', {
    mount: function (page, info) {
      el = SA.ui.el; ds = SA.geo.dataset(DS); curriculum();
      S = newState(S);
      run = SA.ui.runner({ count: function () { return [S.perms.length,S.B,'permutazioni']; }, coop: true, step: permStep, render: render, done: function () { return S.perms.length >= S.B; }, progress: function () { return S.perms.length / S.B; }, reset: function () { resetPerms(S); } });
      var openT = function (l) { SA.ui.openDrawer(t('Moran I su aree reali', 'Moran’s I on real areas'), THEORY, l); };
      page.appendChild(el('header.lab-head', el('div', el('div.kicker', info.part.part + ' · ' + info.part.title + ' · ' + t('Laboratorio ', 'Laboratory ') + info.lab.num),
        el('h1', info.lab.title), el('p.lede', t('I comuni vicini si assomigliano? Su una mappa vera della Sicilia, confronta i valori con gli stessi valori mescolati a caso.', 'Are neighbouring municipalities alike? On a real map of Sicily, compare the values with the same values shuffled at random.'))),
        SA.ui.button(t('Approfondisci', 'Explore further'), { icon: 'book', onclick: function () { openT(); } })));
      // 1 · Domanda e previsione
      var s1 = SA.ui.step('1', t('Domanda', 'Question'));
      var predName = 'p26-' + Date.now(), fb = el('div.feedback', { role: 'status', hidden: true });
      s1.body.append(el('p.question', t('I comuni vicini si assomigliano più di quanto accadrebbe per caso?', 'Are neighbouring municipalities more alike than chance would make them?')),
        el('details.predict', el('summary', t('La tua previsione (facoltativa)', 'Your prediction (optional)')), el('div.mo-pred', el('p.prose', t('Guarda la mappa nello scenario iniziale. Se mescolassi gli stessi valori tra i comuni, Moran I…', 'Look at the map in the initial scenario. If you shuffled the same values across municipalities, Moran’s I would…')),
          el('div.choices', { role: 'radiogroup' }, [['down', t('scenderebbe vicino a zero', 'drop close to zero')], ['same', t('resterebbe circa uguale', 'stay about the same')], ['up', t('aumenterebbe', 'increase')]].map(function (o, i) {
            return el('div.choice', el('input', { type: 'radio', name: predName, id: predName + i, value: o[0], onchange: function () { S.pred = this.value; fb.hidden = false; fb.textContent = (o[0] === 'down' ? '✓ ' : '✗ ') + t('Premi «Mescola gli stessi valori» e verifica: nello scenario «comuni vicini simili» I passa da circa 0,6 a valori vicini a zero.', 'Press “Shuffle the same values” and check: in the “similar neighbours” scenario I falls from about 0.6 to values near zero.'); } }), el('label', { for: predName + i }, o[1]));
          })), fb)));
      // 2 · Azione sulla mappa
      var s2 = SA.ui.step('2', t('Esperimento', 'Experiment'), t('Azione sulla mappa', 'Act on the map'));
      nodes.levelBtns = LEVELS.map(function (L) { return el('button', { type: 'button', 'data-level': L[0], 'aria-pressed': 'false', onclick: function () { S.level = L[0]; refresh(); note(); } }, t(L[1], L[2])); });
      nodes.levelHint = el('p.muted', { style: 'margin:0 0 10px' });
      var mapBox = el('div.mo-map');
      nodes.bigI = el('div.mo-big'); nodes.bigNum = null; nodes.say = el('p.mo-say'); nodes.strip = el('div.mo-strip', { 'aria-live': 'polite' }); nodes.shuffleNote = el('p.muted', { style: 'margin:6px 0 0;font-size:.85rem' });
      nodes.moCard = el('div.mo-card', el('h3', t('Moran I', 'Moran’s I')), nodes.bigI, nodes.say, nodes.strip, nodes.shuffleNote);
      nodes.restoreBtn = SA.ui.button(t('Rimetti i valori al loro posto', 'Put values back in place'), { cls: 'btn-ghost', onclick: restore });
      var scenSel = el('select', { onchange: function () { S.scenario = this.value; S.edits = {}; S = newState(S); if (run) { run.stop(); run.refresh(); } refresh(); note(); } },
        Object.keys(SCEN).map(function (k) { return el('option', { value: k, selected: k === S.scenario }, t(SCEN[k].it, SCEN[k].en)); }));
      var actions = el('div.mo-card.controls', el('h3', t('Prova', 'Try')),
        el('label.field', el('span', t('Scenario simulato', 'Simulated scenario')), scenSel),
        el('div.mo-actions', SA.ui.button(t('Mescola gli stessi valori', 'Shuffle the same values'), { cls: 'btn-primary', onclick: shuffle }), nodes.restoreBtn,
          el('div.mo-row', SA.ui.button(t('Crea un gruppo simile', 'Create a similar cluster'), { onclick: makeGroup }), SA.ui.button(t('Ripristina i valori', 'Reset values'), { cls: 'btn-ghost', onclick: resetValues }))),
        el('label.field', el('span', 'Seed'), el('input', { type: 'number', value: S.seed, min: 1, onchange: function () { S.seed = Math.max(1, Math.floor(+this.value || 1)); S.edits = {}; S = newState(S); if (run) { run.stop(); run.refresh(); } refresh(); note(); } })));
      nodes.unit = el('div.mo-card.mo-unit');
      nodes.wControls = el('div.mo-card.controls');
      nodes.permCard = el('div.mo-card.controls', el('h3', t('Distribuzione di permutazione', 'Permutation distribution')),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' },
          el('label.field', el('span', t('Mescolamenti B', 'Shuffles B')), el('select', { onchange: function () { S.B = +this.value; resetPerms(S); run.stop(); run.refresh(); render(true); note(); } }, [99, 199, 499, 999].map(function (v) { return el('option', { value: v, selected: v === S.B }, String(v)); }))),
          el('label.field', el('span', t('Alternativa', 'Alternative')), el('select', { onchange: function () { S.alt = this.value; render(true); note(); } }, [['greater', t('I maggiore (vicini simili)', 'greater (similar neighbours)')], ['less', t('I minore (vicini diversi)', 'less (dissimilar neighbours)')], ['two.sided', t('bilaterale', 'two-sided')]].map(function (o) { return el('option', { value: o[0], selected: o[0] === S.alt }, o[1]); })))));
      run.speed = 70; // permutazioni: B = 199 in circa un secondo
      run.controls(t('Un mescolamento', 'One shuffle')).forEach(function (n) { nodes.permCard.appendChild(n); });
      s2.body.append(el('div.mo-levels', { role: 'group', 'aria-label': t('Livello di lettura', 'Reading level') }, nodes.levelBtns), nodes.levelHint,
        el('div.mo-stage.geo-lab', mapBox, el('div.mo-side', nodes.moCard, actions, nodes.unit, nodes.wControls, nodes.permCard)));
      // 3 · Osserva e confronta
      var s3 = SA.ui.step('3', t('Osserva e confronta', 'Observe and compare'));
      nodes.scatter = el('div'); nodes.hist = el('div');
      s3.body.append(el('div.duo', el('div.fig', el('div.fig-title', el('h3', t('Il comune e i suoi vicini', 'A municipality and its neighbours')), el('div.legend', el('span.muted', t('clic su un punto: il comune sulla mappa', 'click a point: the municipality on the map')))), nodes.scatter),
        el('div.fig', el('div.fig-title', el('h3', t('Osservato contro mescolato', 'Observed versus shuffled'))), nodes.hist)));
      // 4 · Teoria e simulazione
      var s4 = SA.ui.step('4', t('Teoria e simulazione a confronto', 'Theory and simulation'));
      nodes.tbody = el('tbody');
      s4.body.append(el('div.tbl-wrap', el('table.tv.mo-table', el('thead', el('tr', el('th', t('Quantità', 'Quantity')), el('th', t('Teoria', 'Theory')), el('th', t('Dati / simulazione', 'Data / simulation')), el('th', t('Natura', 'Status')))), nodes.tbody)));
      // 5 · Interpreta e formalizza
      var s5 = SA.ui.step('5', t('Interpretazione', 'Interpretation'), t('Interpreta e formalizza', 'Interpret and formalise'));
      nodes.interp = el('div.prose');
      nodes.formal = el('div.prose', { html: '<div class="box thm" data-title="' + t('Statistica e momenti', 'Statistic and moments') + '"><div class="eq" data-tex="I = \\frac{n}{S_0}\\frac{z^{\\top} W z}{z^{\\top} z}, \\qquad \\E[I] = -\\frac{1}{n-1}"></div><p>' + t('Varianza sotto randomizzazione: formula di Cliff e Ord con S<sub>0</sub>, S<sub>1</sub>, S<sub>2</sub> e curtosi b<sub>2</sub> (come spdep::moran.test).', 'Variance under randomisation: Cliff and Ord formula with S<sub>0</sub>, S<sub>1</sub>, S<sub>2</sub> and kurtosis b<sub>2</sub> (as in spdep::moran.test).') + '</p></div>' });
      s5.body.append(nodes.interp, nodes.formal, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), t(' Scambiabilità, W per aree reali, trend e SAR (livello avanzato)', ' Exchangeability, W for real areas, trend and SAR (advanced)'))));
      // 6 · Codice R
      var s6 = SA.ui.step('6', t('Riproduci in R', 'Reproduce in R'), t('Stessi valori, stesso W, stesse permutazioni', 'Same values, same W, same permutations'));
      codeBox = SA.ui.codeBlock(codeR, 'statatlas_lab26_moran_sicilia.R');
      s6.body.append(el('p.prose', t('Lo script contiene i codici ISTAT, i valori simulati, la lista dei vicini e il seed delle permutazioni: spdep::moran.mc riproduce la stessa distribuzione. Se scarichi i confini ISTAT, controlla anche W in modo indipendente con sf.', 'The script contains ISTAT codes, simulated values, the neighbour list and the permutation seed: spdep::moran.mc reproduces the same distribution. With the ISTAT boundaries downloaded, it also checks W independently with sf.')), codeBox);
      page.append(s1, s2, s3, s4, s5, s6);
      // mappa: costruita una volta; Lampedusa spostata solo nel disegno, in un riquadro tratteggiato
      var lamp = ds.byId['084020'], shiftO = {}; if (lamp !== undefined) shiftO[lamp] = [-20000, 105000];
      map = SA.geoMap.create(mapBox, ds, { provenance: t(PROVENANCE.it, PROVENANCE.en), shift: shiftO,
        labels: ['082053', '087015', '083048', '086009', '088009', '081021'].map(function (id) { return { index: ds.byId[id] }; }).filter(function (L) { return L.index !== undefined; }),
        label: t('Mappa dei comuni della Sicilia con i valori simulati', 'Map of Sicilian municipalities with simulated values'),
        onSelect: function (i) { select(i); note(); } });
      var K = SA.geoKit, side = page.querySelector('.mo-side'), ab = actions.querySelectorAll('.mo-actions button'); var tb = K.transportButtons(run), lvl = function (l) { return function () { return S.level === l; }; }, notL = function (l) { return function () { return S.level !== l; }; };
      K.collapsible(side, [0, 1, 2]);
      dock = K.mobileDock(page, page.querySelector('.mo-stage'), [
        { node: ab[0], label: t('Mescola', 'Shuffle'), primary: true, when: notL('approfondisci') }, { node: ab[1], label: t('Rimetti', 'Restore'), when: notL('approfondisci') },
        { node: ab[2], label: t('Gruppo simile', 'Cluster'), when: notL('approfondisci') }, { node: ab[3], label: t('Ripristina', 'Reset'), when: notL('approfondisci') },
        { node: tb.play, primary: true, when: lvl('approfondisci') }, { node: ab[0], label: t('Mescola', 'Shuffle'), when: lvl('approfondisci') }, { node: tb.finish, label: t('Completa', 'Finish'), when: lvl('approfondisci') }, { node: tb.reset, label: t('Ricomincia', 'Restart'), when: lvl('approfondisci') }]);
      buildWControls(); refresh(); run.refresh(); SA.math && SA.math.typeset(page);
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { if (run) { run.stop(); document.removeEventListener('keydown', run.key); } if (dock) dock.destroy(); dock = null; map = null; },
    redraw: function () { if (map) refresh(); },
    challengeEvidence: function () { return S ? { label: 'Moran I', value: S.mo.I } : null; },
    challengeState: function () {
      if (!S) return {};
      return { shuffles: S.shuffles, valuesKey: S.valuesKey, wKey: S.wKey, I: S.mo.I, nPerm: S.perms.length, p: pMC(), level: S.level, method: S.method, n: S.x.length, edited: Object.keys(S.edits).length };
    },
    exportExperimentState: function () {
      if (!S) return null;
      return { kind: 'geo-moran-v1', dataset: DS, geometryVersion: 'ISTAT-2026-01-01-g', indicatorProvenance: 'simulated', scenario: S.scenario, seed: S.seed,
        edits: Object.keys(S.edits).map(function (k) { return [ds.units[+k].id, S.edits[k]]; }), weights: { method: S.method, k: S.k, km: S.km, islands: S.islands, style: 'W' },
        B: S.B, alt: S.alt, level: S.level, selectedId: S.selected != null ? ds.units[S.selected].id : null, stats: { I: S.mo.I, n: S.x.length } };
    },
    importExperimentState: function (snap) {
      if (!snap || snap.kind !== 'geo-moran-v1' || snap.dataset !== DS) throw Error('Invalid spatial state');
      if (!SCEN[snap.scenario] || !Number.isInteger(snap.seed) || snap.seed < 1) throw Error('Invalid scenario');
      var w = snap.weights || {}; if (['queen', 'rook', 'knn', 'distance'].indexOf(w.method) < 0) throw Error('Invalid weights');
      var edits = {}; (snap.edits || []).forEach(function (e) { var i = ds.byId[e[0]]; if (i === undefined || !isFinite(e[1])) throw Error('Invalid edit'); edits[i] = +e[1]; });
      S = newState({ scenario: snap.scenario, seed: snap.seed, method: w.method, k: Math.max(1, Math.min(12, w.k | 0 || 5)), km: Math.max(6, Math.min(40, +w.km || 15)), islands: !!w.islands,
        level: LEVELS.some(function (L) { return L[0] === snap.level; }) ? snap.level : 'esplora', B: [99, 199, 499, 999].indexOf(snap.B) >= 0 ? snap.B : 199, alt: ['greater', 'less', 'two.sided'].indexOf(snap.alt) >= 0 ? snap.alt : 'greater', edits: edits });
      S.selected = snap.selectedId && ds.byId[snap.selectedId] !== undefined ? ds.byId[snap.selectedId] : null;
      if (run) { run.stop(); run.refresh(); } buildWControls(); refresh(); if (codeBox) codeBox.refresh();
    }
  });
})();
