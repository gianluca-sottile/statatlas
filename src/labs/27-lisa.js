/* StatAtlas · Lab 27 — LISA: «Quale comune è diverso dai suoi vicini?» (riprogettazione 2.2, audit §5 LAB 27)
 * Stessi confini reali del lab 26 (391 comuni ISTAT 2026), valori SIMULATI. Analisi sui comuni dell'isola maggiore.
 * Local Moran I_i = z_i (Wz)_i / m2, m2 = Σz²/n (come spdep::localmoran); E[I_i] = −z_i² w_i· /((n−1) m2).
 * Quadranti: mappa DESCRITTIVA. Test locali solo in Approfondisci: permutazione condizionata (z_i fisso, gli altri
 * valori rimescolati), p bilaterale (1 + #{|I*−E| ≥ |I−E|})/(B+1), correzioni BH/BY. Scheda MAUP: comuni → province
 * (aggregazione territoriale valida, media dei comuni ponderata per superficie o semplice). */
(function () {
  'use strict';
  var K, el, S, D, map, run, codeBox, nodes = {}, Wg = null, dock = null;
  function t(it, en) { return K.t(it, en); }
  function fmt(v, d) { return K.fmt(v, d); }
  var SCEN = {
    cluster: { it: 'Gruppi di comuni simili, con due eccezioni', en: 'Clusters of similar municipalities, with two exceptions' },
    hotspot: { it: 'Un’area calda attorno a Catania', en: 'A hotspot around Catania' },
    caso: { it: 'Nessuna struttura: valori indipendenti', en: 'No structure: independent values' }
  };
  var QC = { HH: 'var(--lisa-hh)', LL: 'var(--lisa-ll)', HL: 'var(--lisa-hl)', LH: 'var(--lisa-lh)', NA: 'var(--lisa-ns)' };
  function qName(q) { return { HH: t('alto tra alti', 'high among high'), LL: t('basso tra bassi', 'low among low'), HL: t('alto tra bassi', 'high among low'), LH: t('basso tra alti', 'low among high'), NA: t('non classificato', 'not classified') }[q]; }

  /* ---------- dati ---------- */
  function genW() { if (!Wg) Wg = D.contiguity.queen.map(function (r) { return r.map(function (j) { return { j: j, w: 1 / r.length }; }); }); return Wg; }
  function sar(eps, rho) { var W = genW(), x = eps.slice(); for (var it = 0; it < 2000; it++) { var nx = [], d = 0; for (var i = 0; i < x.length; i++) { var s = 0; W[i].forEach(function (e) { s += e.w * x[e.j]; }); nx[i] = eps[i] + rho * s; d = Math.max(d, Math.abs(nx[i] - x[i])); } x = nx; if (d < 1e-14) break; } return x; }
  function baseValues(scen, seed) {
    var n = D.n, g = new SA.RRNG(seed), eps = [], i; for (i = 0; i < n; i++) eps.push(g.norm());
    var x;
    if (scen === 'caso') x = eps;
    else if (scen === 'hotspot') { var c = D.units[D.byId['087015']]; x = D.units.map(function (u, k) { return 2.4 * Math.exp(-Math.hypot(u.cx - c.cx, u.cy - c.cy) / 25000) + eps[k] * 0.7; }); }
    else x = sar(eps, 0.8);
    var m = K.mean(x), s = K.sd(x), v = x.map(function (a) { return 50 + 15 * (a - m) / s; });
    if (scen === 'cluster') { // due eccezioni deterministiche: il comune con i vicini più alti diventa basso, quello con i vicini più bassi diventa alto
      var lag = genW().map(function (r) { return r.length ? r.reduce(function (s2, e) { return s2 + e.w * v[e.j]; }, 0) : NaN; });
      var main = D.units.filter(function (u) { return u.main; }).map(function (u) { return u.index; });
      var hi = main.reduce(function (a, b) { return lag[b] > lag[a] ? b : a; }), lo = main.reduce(function (a, b) { return lag[b] < lag[a] ? b : a; });
      var lo3 = K.quantile(v, 0.03), hi97 = K.quantile(v, 0.97); v[hi] = lo3; v[lo] = hi97;
    }
    return v;
  }
  function newState(prev) {
    var s = { scenario: 'cluster', seed: 2026, method: 'queen', k: 5, level: 'esplora', view: 'quadranti', B: 499, alpha: 0.05, adjust: 'BH', agg: 'area', edits: {}, selected: null, edited: 0, maupSeen: false };
    if (prev) for (var key in s) if (prev[key] !== undefined) s[key] = prev[key];
    s.base = baseValues(s.scenario, s.seed);
    return recompute(s);
  }
  function recompute(s) {
    s.values = s.base.map(function (v, i) { return s.edits[i] !== undefined ? s.edits[i] : v; });
    var sub = D.units.filter(function (u) { return u.main; }).map(function (u) { return u.index; });
    var w = SA.geoWeights.build(D, sub, { method: s.method, k: s.k, style: 'W' });
    s.subset = sub; s.w = w; s.local = {}; sub.forEach(function (g, l) { s.local[g] = l; });
    s.x = sub.map(function (g) { return s.values[g]; });
    s.L = SA.spatialLocal.local(s.x, w.W);
    s.Iglob = SA.spatialAreal.moran(s.x, w.W).I;
    s.counts = { HH: 0, LL: 0, HL: 0, LH: 0, NA: 0 }; s.L.quadrant.forEach(function (q) { s.counts[q]++; });
    s.valuesKey = s.scenario + '|' + s.seed + '|' + JSON.stringify(s.edits); s.wKey = w.key;
    s.maup = aggregate(s);
    resetPerms(s); return s;
  }
  function resetPerms(s) { s.permSeed = s.seed + 1; s.prng = new SA.RRNG(s.permSeed); s.samples = []; s.p = null; }
  /* una permutazione condizionata per tutti i comuni: per il comune i si estraggono senza reinserimento |N_i| valori
   * tra gli altri n − 1 (equivale a rimescolare gli altri e leggere le posizioni dei vicini, ma costa O(|N_i|)) */
  function conditional(z, W, m2, rng) {
    var n = z.length, out = new Array(n), used = {};
    for (var i = 0; i < n; i++) {
      var row = W[i]; if (!row.length) { out[i] = NaN; continue; }
      var lag = 0, pick = [];
      for (var q = 0; q < row.length; q++) {
        var j; do { j = Math.floor(rng.unif() * (n - 1)); if (j >= i) j++; } while (pick.indexOf(j) >= 0);
        pick.push(j); lag += row[q].w * z[j];
      }
      out[i] = z[i] * lag / m2;
    }
    return out;
  }
  function permStep() { if (S.samples.length >= S.B) return false; S.samples.push(conditional(S.L.z, S.w.W, S.L.m2, S.prng)); S.p = null; return true; }
  function pvals() {
    if (!S.samples.length) return null;
    if (!S.p) { var raw = SA.spatialLocal.pValues(S.L.I, S.L.expected, S.samples, S.w.W); S.p = { raw: raw, adj: SA.spatialLocal.adjust(raw, S.adjust) }; }
    return S.p;
  }
  function nSig() { var p = pvals(); return p ? p.adj.filter(function (v) { return v <= S.alpha; }).length : 0; }
  function nRaw() { var p = pvals(); return p ? p.raw.filter(function (v) { return v <= S.alpha; }).length : 0; }

  /* MAUP: province come unione di comuni dell'isola maggiore; contiguità tra province dai confini comunali */
  function aggregate(s) {
    var codes = [], idx = {}, sumw = {}, sumv = {};
    s.subset.forEach(function (g) { var u = D.units[g], p = u.prov, w = s.agg === 'area' ? u.area : 1; if (idx[p] === undefined) { idx[p] = codes.length; codes.push(p); sumw[p] = 0; sumv[p] = 0; } sumw[p] += w; sumv[p] += w * s.values[g]; });
    codes.sort(function (a, b) { return a - b; }); codes.forEach(function (p, k) { idx[p] = k; });
    var xv = codes.map(function (p) { return sumv[p] / sumw[p]; }), nb = codes.map(function () { return {}; });
    s.subset.forEach(function (g) { var a = idx[D.units[g].prov]; D.contiguity.queen[g].forEach(function (h) { var u = D.units[h]; if (!u.main) return; var b = idx[u.prov]; if (b !== a) nb[a][b] = 1; }); });
    var W = nb.map(function (o) { var ks = Object.keys(o).map(Number).sort(function (a, b) { return a - b; }); return ks.map(function (j) { return { j: j, w: 1 / ks.length }; }); });
    var L = SA.spatialLocal.local(xv, W);
    return { codes: codes, idx: idx, x: xv, W: W, L: L, I: SA.spatialAreal.moran(xv, W).I, nb: nb };
  }

  /* ---------- azioni ---------- */
  function makeDifferent() {
    var i = S.selected != null && S.local[S.selected] !== undefined ? S.selected : D.byId['086009'];
    if (S.selected == null) select(i);
    var med = K.quantile(S.values, 0.5);
    S.edits[i] = S.values[i] >= med ? K.quantile(S.base, 0.03) : K.quantile(S.base, 0.97);
    S.edited++; var sel = S.selected; S = recompute(S); S.selected = sel; if (run) { run.stop(); run.refresh(); } refresh(); K.flash(nodes.selCard); K.note('lisa', codeBox);
  }
  function resetValues() { S.edits = {}; var sel = S.selected; S = recompute(S); S.selected = sel; if (run) { run.stop(); run.refresh(); } refresh(); K.note('lisa', codeBox); }
  function select(i) {
    S.selected = i; map.select(i, false);
    var l = i != null ? S.local[i] : undefined;
    map.setLinks(l !== undefined ? i : null, l !== undefined ? S.w.nb[l].map(function (q) { return S.subset[q]; }) : []);
    renderUnit(); renderScatter();
  }
  function setView(v) { S.view = v; if (v === 'maup') S.maupSeen = true; paint(); syncViews(); K.note('lisa', codeBox); }

  /* ---------- disegno ---------- */
  function paint() {
    var v = S.view, lg;
    if (v === 'valori') {
      var sc = SA.geoMap.quantileScale(S.values, function (a) { return fmt(a, 0); });
      map.setFills(function (i) { return 'var(--geo-q' + sc.cls(S.values[i]) + ')'; });
      lg = el('div', el('div.geo-legend-title', t('Indice fittizio (valori simulati)', 'Fictitious index (simulated values)')), sc.legend);
    } else if (v === 'quadranti' || v === 'significativi') {
      var p = v === 'significativi' ? pvals() : null;
      map.setFills(function (i) { var l = S.local[i]; if (l === undefined) return null; var q = S.L.quadrant[l]; if (p && !(p.adj[l] <= S.alpha)) return QC.NA; return QC[q]; });
      lg = el('div', el('div.geo-legend-title', v === 'quadranti' ? t('Mappa dei quadranti', 'Quadrant map') : t('Mappa di significatività', 'Significance map'),
        el('span.geo-tag' + (v === 'quadranti' ? '.desc' : '.test'), v === 'quadranti' ? t('descrittiva, non test', 'descriptive, not a test') : t('test: p ' + (S.adjust === 'none' ? 'grezzi' : S.adjust) + ' ≤ ' + S.alpha, 'test: ' + (S.adjust === 'none' ? 'raw' : S.adjust) + ' p ≤ ' + S.alpha))),
        K.legendRow(['HH', 'LL', 'HL', 'LH'].map(function (q) { return [QC[q], q + ' · ' + qName(q)]; }).concat([[QC.NA, v === 'quadranti' ? t('non classificato', 'not classified') : t('non significativo', 'not significant')]])));
      if (v === 'significativi' && !p) lg.appendChild(el('p.muted', t('Avvia le permutazioni (Approfondisci) per ottenere i p-value.', 'Run the permutations (Go deeper) to obtain p-values.')));
    } else {
      var M = S.maup, sc2 = SA.geoMap.quantileScale(M.x, function (a) { return fmt(a, 1); });
      map.setFills(function (i) { var u = D.units[i]; if (!u.main) return null; return 'var(--geo-q' + sc2.cls(M.x[M.idx[u.prov]]) + ')'; });
      lg = el('div', el('div.geo-legend-title', t('Stessi valori aggregati per provincia', 'Same values aggregated by province') + ' (' + (S.agg === 'area' ? t('media ponderata per superficie', 'area-weighted mean') : t('media semplice dei comuni', 'simple mean of municipalities')) + ')'), sc2.legend);
    }
    map.setActive(function (i) { return S.local[i] !== undefined; });
    map.setLegend(lg); renderSummary();
  }
  function renderSummary() {
    var c = S.counts, box = nodes.sum; box.innerHTML = '';
    if (S.view === 'maup') {
      var M = S.maup, sel = S.selected != null && D.units[S.selected].main ? M.idx[D.units[S.selected].prov] : null;
      box.append(el('div.mo-big', 'I = ' + fmt(M.I, 3), el('small', t('9 province', '9 provinces'))),
        el('p.mo-say', t('Con i comuni: I = ', 'With municipalities: I = ') + fmt(S.Iglob, 3) + ' (n = ' + S.x.length + '). ' + t('Stessi valori, unità diverse: cambiano sia l’indice sia i gruppi visibili. È il problema dell’unità areale modificabile (MAUP).', 'Same values, different units: both the index and the visible groups change. This is the modifiable areal unit problem (MAUP).')));
      if (sel != null) box.appendChild(el('p.muted', D.units[S.selected].name + ': ' + t('quadrante comunale ', 'municipal quadrant ') + S.L.quadrant[S.local[S.selected]] + ' · ' + t('provinciale ', 'provincial ') + M.L.quadrant[sel] + '.'));
      return;
    }
    box.append(el('div.mo-big', String(c.HL + c.LH), el('small', t('comuni diversi dai vicini (HL + LH)', 'municipalities unlike their neighbours (HL + LH)'))),
      el('p.mo-say', 'HH ' + c.HH + ' · LL ' + c.LL + ' · HL ' + c.HL + ' · LH ' + c.LH + (c.NA ? ' · NA ' + c.NA : '') + '. ' + t('I quadranti descrivono il segno: non dicono se la differenza è più grande del caso.', 'Quadrants describe signs: they do not say whether a difference exceeds chance.')));
    if (S.level === 'approfondisci') box.appendChild(el('p.muted', S.samples.length ? t('Permutazioni: ', 'Permutations: ') + S.samples.length + ' · ' + t('p grezzi ≤ ', 'raw p ≤ ') + S.alpha + ': ' + nRaw() + ' · ' + (S.adjust === 'none' ? '' : S.adjust + ' ≤ ' + S.alpha + ': ' + nSig()) : t('Nessuna permutazione ancora.', 'No permutations yet.')));
  }
  function renderUnit() {
    var box = nodes.unit; box.innerHTML = ''; var i = S.selected;
    if (i == null) { box.appendChild(el('p.muted', t('Clicca un comune (o cercalo) per vedere il suo valore, la media dei vicini e il suo quadrante.', 'Click a municipality (or search) to see its value, its neighbours’ mean and its quadrant.'))); return; }
    var u = D.units[i], l = S.local[i];
    if (l === undefined) { box.append(el('h4', u.name), el('p.muted', t('Isola minore: senza confini in comune non ha vicini ed è esclusa.', 'Minor island: no shared borders, hence no neighbours; excluded.'))); return; }
    var sdz = Math.sqrt(S.L.m2), nb = S.w.nb[l], nbMean = K.mean(nb.map(function (q) { return S.x[q]; })), q = S.L.quadrant[l];
    var rows = [[t('Provincia', 'Province'), SA.geo.provinceName(D, u)], [t('Valore (simulato)', 'Value (simulated)'), fmt(S.values[i], 1)], [t('Media dei ' + nb.length + ' vicini', 'Mean of ' + nb.length + ' neighbours'), fmt(nbMean, 1)],
      [t('Quadrante', 'Quadrant'), q + ' · ' + qName(q)]];
    if (S.level !== 'esplora') rows.push(['z / Wz', fmt(S.L.z[l] / sdz, 2) + ' / ' + fmt(S.L.lag[l] / sdz, 2)], ['I_i · E[I_i]', fmt(S.L.I[l], 3) + ' · ' + fmt(S.L.expected[l], 4)]);
    var p = S.level === 'approfondisci' ? pvals() : null;
    if (p) rows.push([t('p grezzo · corretto', 'raw p · adjusted'), fmt(p.raw[l], 3) + ' · ' + fmt(p.adj[l], 3)]);
    box.append(el('h4', u.name), el('dl', rows.reduce(function (a, r) { a.push(el('dt', r[0]), el('dd', r[1])); return a; }, [])));
  }
  function renderScatter() {
    var P = SA.plot, sdz = Math.sqrt(S.L.m2), zs = S.L.z.map(function (v) { return v / sdz; }), lg = S.L.lag.map(function (v) { return v / sdz; });
    var lim = Math.max(3, Math.ceil(Math.max.apply(null, zs.map(Math.abs).concat(lg.map(Math.abs))) * 2.1) / 2);
    var F = P.frame(nodes.scatter, { W: 520, H: 440, x: [-lim, lim], y: [-lim, lim], xlabel: t('valore del comune (standardizzato)', 'municipality value (standardised)'), ylabel: t('media dei vicini (standardizzata)', 'neighbours’ mean (standardised)'), label: t('Grafico di Moran colorato per quadrante', 'Moran scatterplot coloured by quadrant') });
    var th = F.t, g = F.g, sel = S.selected != null && S.local[S.selected] !== undefined ? S.local[S.selected] : -1, p = S.view === 'significativi' ? pvals() : null;
    P.svg('line', { x1: F.x(0), x2: F.x(0), y1: F.y(-lim), y2: F.y(lim), stroke: th.rule_2 }, g); P.svg('line', { x1: F.x(-lim), x2: F.x(lim), y1: F.y(0), y2: F.y(0), stroke: th.rule_2 }, g);
    var gp = P.svg('g', { class: 'mo-scatter' }, g);
    zs.forEach(function (v, l) {
      var q = S.L.quadrant[l], col = p && !(p.adj[l] <= S.alpha) ? QC.NA : QC[q];
      var c = P.svg('circle', { cx: F.x(v), cy: F.y(lg[l]), r: l === sel ? 7 : 3.6, class: 'pt' + (l === sel ? ' sel' : ''), style: 'fill:' + col, 'fill-opacity': l === sel ? 1 : 0.85, stroke: th.ink_3, 'stroke-width': 0.4, 'data-l': l }, gp);
      var tt = document.createElementNS('http://www.w3.org/2000/svg', 'title'); tt.textContent = D.units[S.subset[l]].name + ' · ' + q; c.appendChild(tt);
    });
    [['HH', 1, 1], ['LL', -1, -1], ['HL', 1, -1], ['LH', -1, 1]].forEach(function (q) { P.text(g, F.x(q[1] * lim * 0.84), F.y(q[2] * lim * 0.88), q[0] + ' ' + S.counts[q[0]], { 'text-anchor': 'middle', fill: th.ink_2, 'font-size': 12.5, 'font-weight': 700 }); });
    gp.addEventListener('click', function (ev) { var c = ev.target.closest && ev.target.closest('circle.pt'); if (!c) return; var gi = S.subset[+c.getAttribute('data-l')]; select(gi); map.focusOn(gi); K.note('lisa', codeBox); });
  }
  function renderPhist() {
    var P = SA.plot, p = pvals(), box = nodes.phist;
    if (!p) { box.innerHTML = ''; box.appendChild(el('p.muted', t('Nel livello Approfondisci avvia le permutazioni: qui comparirà la distribuzione dei p-value locali. Senza alcuna struttura sarebbe circa uniforme e, con α = 0,05, circa il 5% dei comuni risulterebbe «significativo» per caso.', 'At the Go deeper level run the permutations: the distribution of local p-values will appear here. With no structure it would be roughly uniform and, at α = 0.05, about 5% of municipalities would look “significant” by chance.'))); return; }
    var BINS = 20, cnt = new Array(BINS).fill(0), raw = p.raw.filter(isFinite); raw.forEach(function (v) { cnt[Math.min(BINS - 1, Math.floor(v * BINS))]++; });
    var mx = Math.max.apply(null, cnt.concat([raw.length / BINS])) * 1.15;
    var F = P.frame(box, { W: 520, H: 300, x: [0, 1], y: [0, Math.ceil(mx)], xlabel: t('p-value locale grezzo', 'raw local p-value'), ylabel: t('comuni', 'municipalities'), label: t('Istogramma dei p-value locali', 'Histogram of local p-values') }), th = F.t, g = F.g;
    cnt.forEach(function (c, b) { if (c) P.svg('rect', { x: F.x(b / BINS) + 0.5, width: F.x(1 / BINS) - F.x(0) - 1, y: F.y(c), height: F.y(0) - F.y(c), fill: b / BINS < S.alpha ? th.accent : th.c1, 'fill-opacity': 0.7 }, g); });
    P.svg('line', { x1: F.x(0), x2: F.x(1), y1: F.y(raw.length / BINS), y2: F.y(raw.length / BINS), stroke: th.c_theory, 'stroke-dasharray': '6 4' }, g);
    P.text(g, F.x(0.98), F.y(raw.length / BINS) - 6, t('se nessun comune avesse struttura', 'if no municipality had structure'), { 'text-anchor': 'end', fill: th.c_theory, 'font-size': 11 });
  }
  function renderTable() {
    var b = SA.ui.badge, n = S.x.length, p = pvals(), rows = [];
    rows.push([t('Quadranti HH · LL · HL · LH', 'Quadrants HH · LL · HL · LH'), '—', S.counts.HH + ' · ' + S.counts.LL + ' · ' + S.counts.HL + ' · ' + S.counts.LH, b('none')]);
    rows.push([t('Media degli I_i = I globale (W per riga, S0 = n)', 'Mean of I_i = global I (row W, S0 = n)'), fmt(S.Iglob, 4), fmt(K.mean(S.L.I), 4), b('exact')]);
    if (S.level !== 'esplora') rows.push([t('Comuni analizzati · legami in W', 'Municipalities analysed · links in W'), n + ' · ' + S.w.links, S.method === 'knn' ? S.k + ' vicini più prossimi' : S.method, b('exact')]);
    if (S.level === 'approfondisci') {
      rows.push([t('Falsi positivi attesi se nessun comune avesse struttura', 'Expected false positives if no municipality had structure'), 'α · n = ' + fmt(S.alpha * n, 1), p ? t('p grezzi ≤ α: ', 'raw p ≤ α: ') + nRaw() : '—', b(p ? 'mc' : 'exact')]);
      rows.push([t('Comuni significativi dopo correzione', 'Significant after adjustment'), S.adjust === 'none' ? t('nessuna correzione', 'no adjustment') : S.adjust, p ? String(nSig()) + ' / ' + n : '—', b('mc')]);
      rows.push([t('Permutazioni condizionate · seed', 'Conditional permutations · seed'), 'B = ' + S.B, S.samples.length + ' · set.seed(' + S.permSeed + ')', b('mc')]);
    }
    nodes.tab.set(rows);
  }
  function interpretation() {
    var c = S.counts, h = '<p><strong>' + t('In parole semplici. ', 'In plain words. ') + '</strong>' + t('La mappa dei quadranti mostra ' + (c.HL + c.LH) + ' comuni con un valore di segno opposto alla media dei vicini. È una descrizione: anche valori mescolati a caso producono comuni HL e LH.', 'The quadrant map shows ' + (c.HL + c.LH) + ' municipalities whose value has the opposite sign to their neighbours’ mean. It is a description: randomly shuffled values also produce HL and LH municipalities.') + '</p>';
    if (S.level !== 'esplora') h += '<p>' + t('Con i comuni Moran globale vale ' + fmt(S.Iglob, 3) + '; aggregando gli stessi valori alle 9 province vale ' + fmt(S.maup.I, 3) + ' su appena 9 unità: la scala delle unità fa parte della domanda.', 'With municipalities global Moran is ' + fmt(S.Iglob, 3) + '; aggregating the same values to the 9 provinces gives ' + fmt(S.maup.I, 3) + ' on only 9 units: the scale of units is part of the question.') + '</p>';
    if (S.level === 'approfondisci') h += '<p>' + t('Ogni comune ha il suo test: con ' + S.x.length + ' test a livello α = ' + S.alpha + ' ci si aspettano circa ' + fmt(S.alpha * S.x.length, 0) + ' falsi positivi se nessun comune avesse struttura. BH controlla la proporzione attesa di falsi positivi tra i significativi; BY lo fa anche con test dipendenti (come quelli tra comuni vicini), a costo di essere più prudente. Il nullo condizionato tiene fisso il valore del comune e rimescola gli altri: presuppone scambiabilità.', 'Each municipality has its own test: with ' + S.x.length + ' tests at α = ' + S.alpha + ' about ' + fmt(S.alpha * S.x.length, 0) + ' false positives are expected if no municipality had structure. BH controls the expected proportion of false positives among the significant ones; BY also does so under dependence (as between neighbours), at the cost of more caution. The conditional null keeps the municipality’s value fixed and reshuffles the others: it assumes exchangeability.') + '</p>';
    nodes.interp.innerHTML = h;
  }
  function syncViews() {
    var allowed = { esplora: ['valori', 'quadranti'], comprendi: ['valori', 'quadranti', 'maup'], approfondisci: ['valori', 'quadranti', 'significativi', 'maup'] }[S.level];
    if (allowed.indexOf(S.view) < 0) { S.view = 'quadranti'; paint(); }
    nodes.viewBtns.forEach(function (b) { b.hidden = allowed.indexOf(b.dataset.v) < 0; b.setAttribute('aria-pressed', String(b.dataset.v === S.view)); });
    nodes.wCard.classList.toggle('mo-hidden', S.level === 'esplora'); nodes.permCard.classList.toggle('mo-hidden', S.level !== 'approfondisci');
    nodes.aggRow.classList.toggle('mo-hidden', S.view !== 'maup');
  }
  function refresh() { lv.sync(); syncViews(); paint(); select(S.selected); renderPhist(); renderTable(); interpretation(); }
  var heavyT = null; // Macrofase A: aggiornamenti costosi limitati nel tempo (non contati in frame, che in «Completa» non avanzano)
  function heavy() { if (S.view === 'significativi') paint(); else renderSummary(); renderPhist(); renderTable(); renderUnit(); interpretation(); }
  function render(full) {
    if (!heavyT) heavyT = SA.anim.throttle(heavy, 180);
    if (map) map.root.classList.toggle('geo-live', !!(run && run.running));
    if (full || S.samples.length >= S.B) heavyT(true); else heavyT();
  }

  /* ---------- R ---------- */
  function rNb(nb) { return 'c(' + nb.map(function (r) { return '"' + r.map(function (j) { return j + 1; }).join(' ') + '"'; }).reduce(function (a, s2, i) { return a + (i ? (i % 10 ? ', ' : ',\n  ') : '\n  ') + s2; }, '') + '\n)'; }
  function codeR() {
    var L = K.rHead(27, 'LISA sui comuni della Sicilia', ['# R1: stessi I_i, E[I_i] e quadranti (spdep::localmoran). R3: p per permutazione con flusso casuale',
      '#     diverso da quello del browser (localmoran_perm): stessa distribuzione, p diversi entro l’errore Monte Carlo.']);
    L.push('library(spdep)', '', '# valori dei ' + S.x.length + ' comuni analizzati (isola maggiore, ordine per codice ISTAT)',
      'id <- ' + K.rVec(S.subset.map(function (g) { return D.units[g].id; })), 'x <- ' + K.rVec(S.x, 15),
      'nb <- lapply(' + rNb(S.w.nb) + ', function(r) as.integer(strsplit(r, " ")[[1]]))', 'class(nb) <- "nb"; attr(nb, "region.id") <- id',
      'lw <- nb2listw(nb, style = "W")', '', 'lm <- localmoran(x, lw)', 'q  <- attr(lm, "quadr")$mean   # quadranti: Low-Low, High-Low, Low-High, High-High',
      'Ii_browser <- ' + K.rVec(S.L.I, 12), 'stopifnot(max(abs(lm[, "Ii"] - Ii_browser)) < 1e-8)   # R1', 'table(q)', '',
      '# test di permutazione condizionata e correzione per confronti multipli', 'set.seed(' + S.permSeed + ')',
      'lp <- localmoran_perm(x, lw, nsim = ' + S.B + ', alternative = "two.sided")', 'p_raw <- lp[, "Pr(z != E(Ii)) Sim"]',
      'p_adj <- p.adjust(p_raw, method = "' + (S.adjust === 'none' ? 'none' : S.adjust) + '")',
      'cat("p grezzi <=", ' + S.alpha + ', ":", sum(p_raw <= ' + S.alpha + '), "  corretti:", sum(p_adj <= ' + S.alpha + '), "  (attesi per caso:", round(' + S.alpha + ' * length(x), 1), ")\\n")', '',
      '# MAUP: stessi valori aggregati per provincia (' + (S.agg === 'area' ? 'media ponderata per superficie' : 'media semplice') + ')',
      'prov <- ' + K.rVec(S.subset.map(function (g) { return D.units[g].prov; }), 0, 20), 'w_agg <- ' + (S.agg === 'area' ? K.rVec(S.subset.map(function (g) { return D.units[g].area; }), 8) : 'rep(1, length(x))'),
      'xp <- tapply(w_agg * x, prov, sum) / tapply(w_agg, prov, sum)', 'xp   # browser: ' + S.maup.x.map(function (v) { return v.toFixed(3); }).join(', '), '');
    return L.join('\n');
  }

  /* ---------- teoria ---------- */
  var THEORY = {
    base: function () { return el('div.prose', { html: t(
      '<h3>Dal globale al locale</h3><p>Moran globale riassume tutta la mappa in un numero. LISA (Anselin, 1995) scompone quel numero comune per comune: per ogni comune confronta il suo scarto dalla media con la media degli scarti dei vicini.</p>' +
      '<div class="box def" data-title="Local Moran"><div class="eq" data-tex="I_i = \\frac{z_i}{m_2}\\sum_j w_{ij} z_j, \\qquad m_2 = \\frac{1}{n}\\sum_k z_k^2"></div><p>Con pesi standardizzati per riga la media degli I_i è il Moran globale.</p></div>' +
      '<h3>Quadranti</h3><p>HH: alto tra alti; LL: basso tra bassi; HL: alto tra bassi; LH: basso tra alti. La mappa dei quadranti usa solo i segni: è descrittiva, non è un test.</p>' +
      '<div class="callout warn">Un comune colorato HL non è automaticamente «anomalo»: anche valori mescolati a caso producono HL e LH. Per dire «più diverso del caso» serve un test, e con centinaia di test servono correzioni.</div>',
      '<h3>From global to local</h3><p>Global Moran summarises the whole map in a number. LISA (Anselin, 1995) breaks it down municipality by municipality, comparing its deviation with its neighbours’ mean deviation.</p>' +
      '<div class="box def" data-title="Local Moran"><div class="eq" data-tex="I_i = \\frac{z_i}{m_2}\\sum_j w_{ij} z_j, \\qquad m_2 = \\frac{1}{n}\\sum_k z_k^2"></div><p>With row-standardised weights the mean of the I_i equals global Moran.</p></div>' +
      '<h3>Quadrants</h3><p>HH, LL, HL, LH use only signs: the quadrant map is descriptive, not a test.</p>' +
      '<div class="callout warn">An HL municipality is not automatically an “anomaly”: shuffled values also produce HL and LH. Saying “more different than chance” needs a test, and hundreds of tests need adjustment.</div>') }); },
    adv: function () { return el('div.prose', { html: t(
      '<h3>Permutazione condizionata</h3><p>Per il comune i si tiene fisso z<sub>i</sub> e si rimescolano gli altri n − 1 valori tra le posizioni: sotto scambiabilità</p><div class="eq" data-tex="\\E[I_i] = -\\frac{z_i^2\\, w_{i\\cdot}}{(n-1)\\, m_2}"></div><p>Il p-value bilaterale per permutazione è (1 + #{|I*<sub>i</sub> − E| ≥ |I<sub>i</sub> − E|})/(B + 1).</p>' +
      '<h3>Confronti multipli</h3><p>n test locali, fortemente dipendenti perché i vicinati si sovrappongono. Bonferroni è troppo severo; BH (Benjamini–Hochberg) controlla il false discovery rate sotto dipendenza positiva; BY (Benjamini–Yekutieli) sotto dipendenza arbitraria. Le soglie restano convenzioni, non verità.</p>' +
      '<h3>MAUP</h3><p>Aggregare comuni in province è un’aggregazione territorialmente valida: ogni provincia è l’unione dei suoi comuni e il valore è una media (qui ponderata per superficie, perché non usiamo la popolazione). Cambiano n, W e il livello di variabilità: Moran e quadranti cambiano anche se i dati di partenza sono gli stessi.</p>',
      '<h3>Conditional permutation</h3><p>For municipality i, z<sub>i</sub> is kept fixed and the other n − 1 values are reshuffled: under exchangeability</p><div class="eq" data-tex="\\E[I_i] = -\\frac{z_i^2\\, w_{i\\cdot}}{(n-1)\\, m_2}"></div><p>The two-sided permutation p-value is (1 + #{|I*<sub>i</sub> − E| ≥ |I<sub>i</sub> − E|})/(B + 1).</p>' +
      '<h3>Multiple comparisons</h3><p>n local tests, strongly dependent because neighbourhoods overlap. BH controls the false discovery rate under positive dependence; BY under arbitrary dependence.</p>' +
      '<h3>MAUP</h3><p>Aggregating municipalities into provinces is a territorially valid aggregation: each province is the union of its municipalities and the value is a mean (area-weighted here, as population is not used). n, W and variability change, and so do Moran and quadrants.</p>') }); }
  };

  function curriculum() {
    K.curriculum('lisa', {
      obiettivi: ['Leggere valore e media dei vicini di un comune reale', 'Distinguere la mappa dei quadranti (descrittiva) dalla mappa di significatività (test)', 'Usare la permutazione condizionata e correggere per i confronti multipli (BH, BY)', 'Riconoscere il problema dell’unità areale modificabile aggregando i comuni in province'],
      valutiamo: [['Vicinato', 'valore del comune contro media pesata dei vicini'], ['Quadranti', 'HH, LL, HL, LH come descrizione dei segni'], ['Test locali', 'p per permutazione condizionata, α, BH/BY, falsi positivi attesi'], ['MAUP', 'stessi valori su comuni e province']],
      tabella: 'I quadranti e gli I_i sono calcoli esatti sui valori simulati; la media degli I_i coincide con Moran globale per W standardizzata per riga; i p locali sono stime Monte Carlo sotto permutazione condizionata; il numero atteso di falsi positivi è α·n.',
      esempio: '<p><strong>Esempio svolto.</strong> Scenario con due eccezioni: il comune circondato dai valori più alti riceve un valore basso e appare LH; quello circondato dai più bassi appare HL. Con 499 permutazioni il loro p locale è piccolo; ma su 383 test ci si aspettano circa 19 p ≤ 0,05 anche senza alcuna struttura, perciò si usa BH o BY.</p>',
      errori: ['Chiamare «significativo» un comune solo perché è HL o LH', 'Ignorare i confronti multipli', 'Dimenticare che le isole minori non hanno vicini per contiguità', 'Confrontare mappe a scale diverse come se fossero la stessa analisi', 'Trattare valori simulati come dati dei comuni'],
      esercizi: [['Con 383 comuni e α = 0,05, quanti p ≤ 0,05 ci si aspettano se nessun comune avesse struttura?', 'Circa 0,05 · 383 ≈ 19: per questo servono correzioni come BH o BY.'], ['Perché la media degli I_i coincide con il Moran globale qui?', 'Con W standardizzata per riga e senza isolati S0 = n, quindi Σ I_i = S0 · I = n · I.'], ['Che cosa cambia aggregando i comuni in province?', 'n scende a 9, W diventa la contiguità tra province e la variabilità si riduce: Moran e quadranti possono cambiare molto con gli stessi dati.']],
      riferimenti: ['Anselin L. (1995). Local indicators of spatial association — LISA. Geographical Analysis 27, 93–115.', 'Benjamini Y., Hochberg Y. (1995). Controlling the false discovery rate. JRSS B 57, 289–300.', 'Benjamini Y., Yekutieli D. (2001). The control of the false discovery rate under dependency. Annals of Statistics 29, 1165–1188.', 'Openshaw S. (1984). The Modifiable Areal Unit Problem. Geo Books.', 'Istat (2026). Confini delle unità amministrative a fini statistici al 1° gennaio 2026. CC BY 4.0.']
    }, {
      guida: ['Clicca un comune: vedi il suo valore, la media dei vicini e il quadrante.', 'Leggi la mappa dei quadranti: è descrittiva. Prova «Rendi diverso questo comune» e guarda come cambia il suo colore e quello dei vicini.', 'In Comprendi confronta comuni e province (MAUP) e cambia il vicinato.', 'In Approfondisci avvia le permutazioni condizionate, scegli α e la correzione e passa alla mappa di significatività.'],
      formula: String.raw`I_i=\frac{z_i}{m_2}\sum_j w_{ij}z_j`, formulaNote: 'm₂ = Σz²/n, W standardizzata per riga sui comuni dell’isola maggiore.'
    }, { blurb: 'Real Sicilian municipalities, simulated values: quadrant map (descriptive), conditional permutation tests with FDR adjustment, municipalities versus provinces.',
      question: 'Which municipality is unlike its neighbours?', experiment: 'Select a municipality, make it different, compare quadrant and significance maps and aggregate to provinces.', limit: 'Quadrants are descriptive; local tests are many and dependent; values are simulated.' },
      ['Read a real municipality’s value and neighbours’ mean', 'Separate the descriptive quadrant map from the significance map', 'Use conditional permutations and adjust for multiple comparisons (BH, BY)', 'Recognise the modifiable areal unit problem by aggregating to provinces']);
    K.challenges('lisa', [
      { id: 'li-geo-1', level: 'Comprensione', title: 'Un comune diverso dai vicini', baseline: true, stage: 0, task: 'Seleziona un comune e premi «Rendi diverso questo comune».',
        question: 'Il comune diventa HL o LH nella mappa dei quadranti. Che cosa significa?', options: ['Che il suo valore ha segno opposto alla media dei vicini: è una descrizione, non un test.', 'Che è un’anomalia statisticamente significativa.', 'Che i confini del comune sono cambiati.'], correct: 0,
        explanation: 'I quadranti usano solo i segni di z_i e di (Wz)_i: anche valori casuali producono HL e LH.',
        rule: K.baseRule(function (s, b) { var ok = (s.edited || 0) > (b.edited || 0); return { ready: ok, message: ok ? 'Comune modificato.' : 'Rendi diverso almeno un comune.' }; }) },
      { id: 'li-geo-2', level: 'Applicazione', title: 'Comuni o province?', baseline: true, stage: 1, task: 'Nel livello Comprendi apri la vista «Province (MAUP)» senza cambiare i valori.',
        question: 'Perché Moran e i gruppi visibili cambiano passando alle province?', options: ['Perché cambiano le unità, il loro numero e la matrice W, pur con gli stessi dati di partenza.', 'Perché le province hanno valori osservati diversi.', 'Perché l’aggregazione introduce errori di calcolo.'], correct: 0,
        explanation: 'È il problema dell’unità areale modificabile: la scala e la forma delle unità fanno parte dell’analisi.',
        rule: K.baseRule(function (s, b) { var ok = s.maupSeen && s.valuesKey === b.valuesKey; return { ready: ok, message: ok ? 'Confronto comuni/province: I = ' + fmt(s.Iprov, 3) + '.' : 'Apri la vista Province lasciando invariati i valori.' }; }) },
      { id: 'li-geo-3', level: 'Avanzato', title: 'Molti test, pochi segnali', baseline: true, stage: 2, task: 'In Approfondisci esegui almeno 499 permutazioni e applica la correzione BH o BY.',
        question: 'Perché i comuni significativi dopo BH sono meno di quelli con p grezzo ≤ 0,05?', options: ['Perché con centinaia di test alcuni p piccoli capitano per caso; BH controlla la proporzione attesa di falsi positivi.', 'Perché BH cambia i valori dei comuni.', 'Perché le permutazioni sono poche.'], correct: 0,
        explanation: 'Con n test a livello α ci si aspettano circa α·n falsi positivi; la correzione per confronti multipli ne tiene conto.',
        rule: function (s) { var ok = (s.nPerm || 0) >= 499 && (s.adjust === 'BH' || s.adjust === 'BY'); return { ready: ok, message: ok ? s.nSig + ' comuni significativi dopo ' + s.adjust + ' (grezzi: ' + s.nRaw + ').' : 'Permutazioni: ' + (s.nPerm || 0) + ' di 499; correzione: ' + s.adjust + '.' }; } }
    ], [
      ['A municipality unlike its neighbours', 'The municipality becomes HL or LH in the quadrant map. What does it mean?', ['Its value has the opposite sign to its neighbours’ mean: a description, not a test.', 'It is a statistically significant anomaly.', 'Its boundaries changed.'], 'Quadrants use only the signs of z_i and (Wz)_i: random values also produce HL and LH.'],
      ['Municipalities or provinces?', 'Why do Moran and the visible groups change with provinces?', ['Units, their number and W change, even with the same starting data.', 'Provinces have different observed values.', 'Aggregation introduces computing errors.'], 'This is the modifiable areal unit problem.'],
      ['Many tests, few signals', 'Why are fewer municipalities significant after BH than with raw p ≤ 0.05?', ['With hundreds of tests some small p occur by chance; BH controls the expected proportion of false positives.', 'BH changes the values.', 'Too few permutations.'], 'With n tests at level α about α·n false positives are expected.']
    ], ['Select a municipality and press “Make this municipality different”.', 'At the Understand level open the “Provinces (MAUP)” view without changing values.', 'At the Go deeper level run at least 499 permutations and apply BH or BY.']);
  }

  var lv;
  SA.registerLab('lisa', {
    mount: function (page, info) {
      K = SA.geoKit; el = SA.ui.el; D = K.ds(); curriculum(); S = newState(S);
      run = SA.ui.runner({ count: function () { return [S.samples.length,S.B,'permutazioni']; }, coop: true, step: permStep, render: render, done: function () { return S.samples.length >= S.B; }, progress: function () { return S.samples.length / S.B; }, reset: function () { resetPerms(S); } });
      var openT = function (l) { SA.ui.openDrawer(t('LISA su aree reali', 'LISA on real areas'), THEORY, l); };
      K.header(page, info, t('Quale comune è diverso dai suoi vicini? Stessi confini reali del lab 26: dai quadranti descrittivi ai test locali, fino al cambio di scala.', 'Which municipality is unlike its neighbours? Same real boundaries as lab 26: from descriptive quadrants to local tests and a change of scale.'), openT);
      var s1 = SA.ui.step('1', t('Domanda', 'Question'));
      s1.body.append(el('p.question', t('Quale comune è diverso dai suoi vicini, e quanto è sorprendente questa differenza?', 'Which municipality is unlike its neighbours, and how surprising is the difference?')),
        K.predict('p27', t('Se i valori fossero completamente casuali, la mappa dei quadranti mostrerebbe comuni HL o LH?', 'If values were completely random, would the quadrant map show HL or LH municipalities?'), [['si', t('sì, molti', 'yes, many')], ['no', t('no, nessuno', 'no, none')]], 'si',
          t('Sì: circa metà dei comuni cade in HL o LH anche per caso. Prova lo scenario «nessuna struttura».', 'Yes: about half the municipalities fall in HL or LH by chance. Try the “no structure” scenario.')));
      var s2 = SA.ui.step('2', t('Esperimento', 'Experiment'), t('Azione sulla mappa', 'Act on the map'));
      lv = K.levels(function () { return S.level; }, function (v) { S.level = v; refresh(); K.note('lisa', codeBox); }, { esplora: ['Un comune, i suoi vicini, il suo quadrante.', 'One municipality, its neighbours, its quadrant.'], comprendi: ['Cambia vicinato e confronta comuni e province.', 'Change neighbourhood and compare municipalities and provinces.'], approfondisci: ['Test locali per permutazione, α, BH/BY, mappa di significatività.', 'Local permutation tests, α, BH/BY, significance map.'] });
      nodes.viewBtns = [['valori', t('Valori', 'Values')], ['quadranti', t('Quadranti', 'Quadrants')], ['significativi', t('Significatività', 'Significance')], ['maup', t('Province (MAUP)', 'Provinces (MAUP)')]].map(function (v) { return el('button', { type: 'button', 'data-v': v[0], onclick: function () { setView(v[0]); } }, v[1]); });
      var mapBox = el('div.mo-map');
      nodes.sum = el('div'); nodes.selCard = K.card(t('Che cosa mostra la mappa', 'What the map shows'), nodes.sum);
      nodes.unit = el('div'); var unitCard = el('div.mo-card.mo-unit', nodes.unit);
      var act = el('div.mo-card.controls', el('h3', t('Prova', 'Try')),
        K.select(t('Scenario simulato', 'Simulated scenario'), Object.keys(SCEN).map(function (k) { return [k, t(SCEN[k].it, SCEN[k].en)]; }), S.scenario, function (v) { S.scenario = v; S.edits = {}; S = newState(S); if (run) { run.stop(); run.refresh(); } refresh(); K.note('lisa', codeBox); }),
        el('div.mo-actions', SA.ui.button(t('Rendi diverso questo comune', 'Make this municipality different'), { cls: 'btn-primary', onclick: makeDifferent }), SA.ui.button(t('Ripristina i valori', 'Reset values'), { cls: 'btn-ghost', onclick: resetValues })));
      nodes.aggRow = K.select(t('Valore provinciale', 'Provincial value'), [['area', t('media ponderata per superficie', 'area-weighted mean')], ['semplice', t('media semplice dei comuni', 'simple mean')]], S.agg, function (v) { S.agg = v; S.maup = aggregate(S); paint(); interpretation(); if (codeBox) codeBox.refresh(); });
      act.appendChild(nodes.aggRow);
      nodes.wCard = el('div.mo-card.controls', el('h3', t('Vicinato', 'Neighbourhood')),
        K.select('W', [['queen', t('queen: confine in comune (anche un punto)', 'queen: shared border (even a point)')], ['rook', t('rook: confine di lunghezza positiva', 'rook: border of positive length')], ['knn', t('5 vicini più prossimi', '5 nearest neighbours')]], S.method, function (v) { S.method = v; var sel = S.selected; S = recompute(S); S.selected = sel; if (run) { run.stop(); run.refresh(); } refresh(); K.note('lisa', codeBox); }));
      nodes.permCard = el('div.mo-card.controls', el('h3', t('Test locali', 'Local tests')),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px' },
          K.select('B', [[199, '199'], [499, '499'], [999, '999']], S.B, function (v) { S.B = +v; resetPerms(S); run.stop(); run.refresh(); render(true); K.note('lisa', codeBox); }),
          K.select('α', [[0.1, '0,10'], [0.05, '0,05'], [0.01, '0,01']], S.alpha, function (v) { S.alpha = +v; S.p = null; if (S.view === 'significativi') paint(); render(true); K.note('lisa', codeBox); }),
          K.select(t('Correzione', 'Adjustment'), [['none', t('nessuna', 'none')], ['BH', 'BH'], ['BY', 'BY']], S.adjust, function (v) { S.adjust = v; S.p = null; if (S.view === 'significativi') paint(); renderScatter(); render(true); K.note('lisa', codeBox); })));
      run.speed = 70; // B = 499 permutazioni in pochi secondi, con la mappa che si aggiorna
      run.controls(t('Una permutazione', 'One permutation')).forEach(function (n) { nodes.permCard.appendChild(n); });
      s2.body.append(lv.node, el('div.mo-views', { role: 'group', 'aria-label': t('Vista della mappa', 'Map view') }, nodes.viewBtns),
        el('div.mo-stage.geo-lab', mapBox, el('div.mo-side', nodes.selCard, act, unitCard, nodes.wCard, nodes.permCard)));
      var s3 = SA.ui.step('3', t('Osserva e confronta', 'Observe and compare'));
      nodes.scatter = el('div'); nodes.phist = el('div');
      s3.body.append(el('div.duo', el('div.fig', el('div.fig-title', el('h3', t('Grafico di Moran per quadrante', 'Moran scatterplot by quadrant'))), nodes.scatter), el('div.fig', el('div.fig-title', el('h3', t('p-value locali', 'Local p-values'))), nodes.phist)));
      var s4 = SA.ui.step('4', t('Teoria e simulazione a confronto', 'Theory and simulation'));
      nodes.tab = K.table([t('Quantità', 'Quantity'), t('Teoria', 'Theory'), t('Dati / simulazione', 'Data / simulation'), t('Natura', 'Status')]); s4.body.appendChild(nodes.tab.node);
      var s5 = SA.ui.step('5', t('Interpretazione', 'Interpretation'));
      nodes.interp = el('div.prose');
      s5.body.append(nodes.interp, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), t(' Permutazione condizionata, BH/BY, MAUP', ' Conditional permutation, BH/BY, MAUP'))));
      var s6 = SA.ui.step('6', t('Riproduci in R', 'Reproduce in R'));
      codeBox = SA.ui.codeBlock(codeR, 'statatlas_lab27_lisa_sicilia.R');
      s6.body.append(el('p.prose', t('Lo script ricalcola I_i e quadranti con spdep (stessi numeri) e i test con localmoran_perm (flusso casuale diverso: p uguali entro l’errore Monte Carlo).', 'The script recomputes I_i and quadrants with spdep (same numbers) and the tests with localmoran_perm (different random stream: p equal within Monte Carlo error).')), codeBox);
      page.append(s1, s2, s3, s4, s5, s6);
      var lamp = D.byId['084020'], sh = {}; if (lamp !== undefined) sh[lamp] = [-20000, 105000];
      map = SA.geoMap.create(mapBox, D, { provenance: K.provenance(), shift: sh, label: t('Mappa LISA dei comuni siciliani', 'LISA map of Sicilian municipalities'), onSelect: function (i) { select(i); K.note('lisa', codeBox); } });
      var ab = act.querySelectorAll('.mo-actions button'); var tb = K.transportButtons(run), lvl = function (l) { return function () { return S.level === l; }; }, notL = function (l) { return function () { return S.level !== l; }; };
      K.collapsible(page.querySelector('.mo-side'), [0, 1, 2, 4]);
      dock = K.mobileDock(page, page.querySelector('.mo-stage'), [
        { node: ab[0], label: t('Rendi diverso', 'Make different'), primary: true, when: notL('approfondisci') }, { node: ab[1], label: t('Ripristina', 'Reset'), when: notL('approfondisci') },
        { node: tb.play, primary: true, when: lvl('approfondisci') }, { node: tb.step, label: t('Passo', 'Step'), when: lvl('approfondisci') }, { node: tb.finish, label: t('Completa', 'Finish'), when: lvl('approfondisci') }, { node: tb.reset, label: t('Ricomincia', 'Restart'), when: lvl('approfondisci') }]);
      refresh(); run.refresh(); SA.math && SA.math.typeset(page); document.addEventListener('keydown', run.key);
    },
    unmount: function () { if (run) { run.stop(); document.removeEventListener('keydown', run.key); } if (dock) dock.destroy(); dock = null; map = null; },
    redraw: function () { if (map) refresh(); },
    challengeEvidence: function () { return S ? { label: 'HL + LH', value: S.counts.HL + S.counts.LH } : null; },
    challengeState: function () { if (!S) return {}; return { edited: S.edited, view: S.view, maupSeen: S.maupSeen, Iprov: S.maup.I, valuesKey: S.valuesKey, wKey: S.wKey, nPerm: S.samples.length, adjust: S.adjust, nSig: nSig(), nRaw: nRaw(), level: S.level }; },
    exportExperimentState: function () {
      if (!S) return null;
      return { kind: 'geo-lisa-v1', dataset: K.DS, geometryVersion: 'ISTAT-2026-01-01-g', indicatorProvenance: 'simulated', scenario: S.scenario, seed: S.seed, edits: Object.keys(S.edits).map(function (k) { return [D.units[+k].id, S.edits[k]]; }),
        weights: { method: S.method, k: S.k, style: 'W' }, B: S.B, alpha: S.alpha, adjust: S.adjust, agg: S.agg, view: S.view, level: S.level, selectedId: S.selected != null ? D.units[S.selected].id : null };
    },
    importExperimentState: function (s) {
      if (!s || s.kind !== 'geo-lisa-v1' || s.dataset !== K.DS || !SCEN[s.scenario] || !Number.isInteger(s.seed) || s.seed < 1) throw Error('Invalid spatial state');
      var w = s.weights || {}; if (['queen', 'rook', 'knn'].indexOf(w.method) < 0) throw Error('Invalid weights');
      var edits = {}; (s.edits || []).forEach(function (e) { var i = D.byId[e[0]]; if (i === undefined || !isFinite(e[1])) throw Error('Invalid edit'); edits[i] = +e[1]; });
      S = newState({ scenario: s.scenario, seed: s.seed, method: w.method, level: K.validLevel(s.level), B: [199, 499, 999].indexOf(s.B) >= 0 ? s.B : 499, alpha: [0.1, 0.05, 0.01].indexOf(s.alpha) >= 0 ? s.alpha : 0.05,
        adjust: ['none', 'BH', 'BY'].indexOf(s.adjust) >= 0 ? s.adjust : 'BH', agg: s.agg === 'semplice' ? 'semplice' : 'area', view: ['valori', 'quadranti', 'significativi', 'maup'].indexOf(s.view) >= 0 ? s.view : 'quadranti', edits: edits });
      S.selected = s.selectedId && D.byId[s.selectedId] !== undefined ? D.byId[s.selectedId] : null;
      if (run) { run.stop(); run.refresh(); } refresh(); if (codeBox) codeBox.refresh();
    }
  });
})();
