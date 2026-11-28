/* StatAtlas · core/geo-weights.js — pesi spaziali per aree reali.
 * queen e rook vengono dalla geometria ORIGINALE (calcolati in build: confine in comune anche in un punto /
 * confine condiviso di lunghezza > 1 m); kNN e distanza usano i centroidi nel CRS metrico (km).
 * Le analisi lavorano su un sottoinsieme ordinato di unità (indici del dataset): gli indici locali 0…m−1 seguono
 * l'ordine del codice ISTAT. Isolati: nessuna adiacenza inventata; per i pesi standardizzati per riga la riga
 * di un isolato resta vuota e l'unità va esclusa dall'analisi (oppure si sceglie un W che la colleghi, es. kNN).
 * Formato W: array di righe [{ j, w }], diagonale nulla — lo stesso di SA.spatial / SA.spatialAreal. */
var SA = window.SA || (window.SA = {});
SA.geoWeights = (function () {
  'use strict';
  function dist2(a, b) { var dx = a.cx - b.cx, dy = a.cy - b.cy; return dx * dx + dy * dy; }
  /* cfg: { method: 'queen' | 'rook' | 'knn' | 'distance', k, km, style: 'W' | 'B' } · subset: indici del dataset */
  function build(ds, subset, cfg) {
    var m = subset.length, local = {}, nb = [], i, j;
    subset.forEach(function (g, l) { local[g] = l; });
    var method = cfg.method || 'queen', style = cfg.style || 'W';
    if (method === 'queen' || method === 'rook') {
      var C = ds.contiguity[method];
      for (i = 0; i < m; i++) nb.push(C[subset[i]].filter(function (g) { return local[g] !== undefined; }).map(function (g) { return local[g]; }).sort(function (a, b) { return a - b; }));
    } else if (method === 'knn') {
      var k = Math.max(1, Math.min(m - 1, cfg.k | 0 || 4));
      for (i = 0; i < m; i++) {
        var ui = ds.units[subset[i]], cand = [];
        for (j = 0; j < m; j++) if (j !== i) cand.push([dist2(ui, ds.units[subset[j]]), j]);
        cand.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); // parità: indice minore, come order() in R
        nb.push(cand.slice(0, k).map(function (c) { return c[1]; }).sort(function (a, b) { return a - b; }));
      }
    } else if (method === 'distance') {
      var r2 = Math.pow((cfg.km || 15) * 1000, 2);
      for (i = 0; i < m; i++) { var row = []; for (j = 0; j < m; j++) if (j !== i && dist2(ds.units[subset[i]], ds.units[subset[j]]) <= r2) row.push(j); nb.push(row); }
    } else throw new Error('Metodo dei pesi sconosciuto: ' + method);
    var W = nb.map(function (row) { var w = style === 'W' && row.length ? 1 / row.length : 1; return row.map(function (j) { return { j: j, w: w }; }); });
    var isolates = []; nb.forEach(function (row, l) { if (!row.length) isolates.push(l); });
    var links = nb.reduce(function (s, r) { return s + r.length; }, 0), s0 = W.reduce(function (s, r) { return s + r.reduce(function (t, e) { return t + e.w; }, 0); }, 0);
    var symmetric = nb.every(function (row, a) { return row.every(function (b) { return nb[b].indexOf(a) >= 0; }); });
    return { method: method, k: cfg.k, km: cfg.km, style: style, subset: subset.slice(), nb: nb, W: W, isolates: isolates, links: links, s0: s0, symmetric: symmetric,
      key: method + (method === 'knn' ? ':' + cfg.k : method === 'distance' ? ':' + cfg.km : '') + '|' + style + '|' + subset.length };
  }
  /* momenti di Moran sotto randomizzazione (Cliff e Ord), come spdep::moran.test(randomisation = TRUE) */
  function moranMoments(W, z) {
    var n = W.length, S0 = 0, S1 = 0, S2 = 0, i, out = new Array(n).fill(0), inn = new Array(n).fill(0), sym = {};
    W.forEach(function (row, a) { row.forEach(function (e) { S0 += e.w; out[a] += e.w; inn[e.j] += e.w; sym[a + ',' + e.j] = e.w; }); });
    W.forEach(function (row, a) { row.forEach(function (e) { var back = sym[e.j + ',' + a] || 0; S1 += Math.pow(e.w + back, 2); if (!back) S1 += e.w * e.w; }); });
    S1 /= 2;
    for (i = 0; i < n; i++) S2 += Math.pow(out[i] + inn[i], 2);
    var m2 = 0, m4 = 0; z.forEach(function (v) { m2 += v * v; m4 += v * v * v * v; });
    var b2 = n * m4 / (m2 * m2), E = -1 / (n - 1);
    var V = (n * ((n * n - 3 * n + 3) * S1 - n * S2 + 3 * S0 * S0) - b2 * ((n * n - n) * S1 - 2 * n * S2 + 6 * S0 * S0)) / ((n - 1) * (n - 2) * (n - 3) * S0 * S0) - E * E;
    return { E: E, V: V, S0: S0, S1: S1, S2: S2, b2: b2 };
  }
  return { build: build, moranMoments: moranMoments };
})();
