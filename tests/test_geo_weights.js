/* Macrofase B: geografia reale incorporata (Sicilia, comuni ISTAT 2026) e pesi spaziali per aree.
 * Controlli: ordinamento per codice ISTAT, geometria decodificata, simmetria, rook ⊆ queen, isolati dichiarati,
 * kNN con parità all'indice minore, momenti di Moran sotto randomizzazione contro un calcolo denso indipendente. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const ctx = { window: {}, console }; ctx.window = ctx; vm.createContext(ctx);
['src/core/rng.js', 'src/core/spatial.js', 'src/core/spatial-areal.js', 'src/data/geo-sicilia-comuni-2026.js', 'src/core/geo-data.js', 'src/core/geo-weights.js']
  .forEach(f => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f }));
const SA = ctx.SA, ds = SA.geo.dataset('sicilia-comuni-2026');
assert.equal(ds.n, 391, '391 comuni siciliani');
assert.ok(ds.units.every((u, i) => i === 0 || u.id > ds.units[i - 1].id), 'ordine per PRO_COM_T');
assert.equal(ds.units[ds.byId['082053']].name, 'Palermo'); assert.equal(ds.units[ds.byId['087015']].name, 'Catania');
assert.ok(ds.units.every(u => u.rings.length && u.rings.every(r => r.length >= 4)), 'anelli decodificati');
const bw = ds.bbox[2] - ds.bbox[0], bh = ds.bbox[3] - ds.bbox[1];
assert.ok(bw > 250e3 && bw < 400e3 && bh > 250e3 && bh < 400e3, 'estensione metrica plausibile: ' + bw + ' × ' + bh);
const q = ds.contiguity.queen, r = ds.contiguity.rook;
q.forEach((row, i) => row.forEach(j => assert.ok(q[j].includes(i), 'queen simmetrica')));
r.forEach((row, i) => row.forEach(j => { assert.ok(r[j].includes(i)); assert.ok(q[i].includes(j), 'rook ⊆ queen'); }));
const iso = q.map((row, i) => row.length ? null : ds.units[i].name).filter(Boolean).sort();
assert.equal(JSON.stringify(iso), JSON.stringify(['Favignana', 'Lampedusa e Linosa', 'Lipari', 'Pantelleria', 'Ustica']), 'isolati: isole minori');
const main = ds.units.filter(u => u.main).map(u => u.index);
assert.equal(main.length, 383, 'isola maggiore');
const Wq = SA.geoWeights.build(ds, main, { method: 'queen', style: 'W' });
assert.equal(Wq.isolates.length, 0, 'nessun isolato sull’isola maggiore');
assert.ok(Math.abs(Wq.s0 - main.length) < 1e-9, 'W standardizzata per riga: S0 = n');
const Wk = SA.geoWeights.build(ds, ds.units.map(u => u.index), { method: 'knn', k: 4 });
assert.ok(Wk.nb.every(row => row.length === 4), 'kNN: 4 vicini per riga, anche per le isole');
assert.ok(!Wk.symmetric, 'kNN in generale non simmetrico');
const Wr = SA.geoWeights.build(ds, main, { method: 'rook' }), Wd = SA.geoWeights.build(ds, main, { method: 'distance', km: 12 });
assert.ok(Wr.links < Wq.links && Wr.links > 0.95 * Wq.links, 'rook leggermente più sparso di queen');
// Moran e momenti contro un calcolo denso indipendente
const g = new SA.RRNG(7), x = main.map(() => g.norm());
function dense(Wobj, x) {
  const n = x.length, M = Array.from({ length: n }, () => new Float64Array(n));
  Wobj.W.forEach((row, i) => row.forEach(e => { M[i][e.j] = e.w; }));
  const m = x.reduce((a, b) => a + b, 0) / n, z = x.map(v => v - m);
  let S0 = 0, S1 = 0, S2 = 0, num = 0, den = 0, m4 = 0;
  for (let i = 0; i < n; i++) { let ri = 0, ci = 0; for (let j = 0; j < n; j++) { S0 += M[i][j]; S1 += (M[i][j] + M[j][i]) ** 2; num += M[i][j] * z[i] * z[j]; ri += M[i][j]; ci += M[j][i]; } S2 += (ri + ci) ** 2; den += z[i] * z[i]; m4 += z[i] ** 4; }
  S1 /= 2; const b2 = n * m4 / den / den, E = -1 / (n - 1);
  const V = (n * ((n * n - 3 * n + 3) * S1 - n * S2 + 3 * S0 * S0) - b2 * ((n * n - n) * S1 - 2 * n * S2 + 6 * S0 * S0)) / ((n - 1) * (n - 2) * (n - 3) * S0 * S0) - E * E;
  return { I: n / S0 * num / den, V, z };
}
[Wq, Wr, Wd, SA.geoWeights.build(ds, main, { method: 'knn', k: 6 })].forEach(Wo => {
  const D = dense(Wo, x), I = SA.spatialAreal.moran(x, Wo.W).I, mm = SA.geoWeights.moranMoments(Wo.W, D.z);
  assert.ok(Math.abs(I - D.I) < 1e-12, 'Moran I = calcolo denso (' + Wo.key + ')');
  assert.ok(Math.abs(mm.V - D.V) < 1e-12, 'Var_R = calcolo denso (' + Wo.key + ')');
});
console.log('PASS geografia Sicilia 391 comuni · queen ' + Wq.links + ' legami · rook ' + Wr.links + ' · isolati ' + iso.length + ' · Moran e momenti = calcolo denso');
