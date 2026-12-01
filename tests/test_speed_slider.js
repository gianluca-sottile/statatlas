/* Velocità 2.3 (modello di Simul2000): aggiornamenti al secondo × passi per aggiornamento,
 * al massimo 4 aggiornamenti per fotogramma, compatibilità con il vecchio indice 0…100. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/core/ui.js'), 'utf8'), context);
const ui = context.window.SA.ui;
function near(value, expected, tol = 1e-9) { assert(Math.abs(value - expected) < tol, [value, expected]); }

// vecchio indice: stessa scala di prima e funzione inversa coerente
near(ui.speedRate(0), 2); near(ui.speedRate(25), 30); near(ui.speedRate(100), 1200);
for (const v of [0, 10, 25, 40, 70, 100]) near(ui.speedIndex(ui.speedRate(v)), v, 1e-6);
// conversione indice → (ups, per): passi al secondo ≈ quelli del vecchio cursore
for (const v of [0, 20, 50, 70, 100]) {
  const q = ui.speedFromIndex(v), rate = ui.speedRate(v);
  assert(q.ups >= 1 && q.ups <= 60 && Number.isInteger(q.per), JSON.stringify(q));
  assert(Math.abs(q.ups * q.per - rate) / rate < 0.35, `indice ${v}: ${q.ups}×${q.per} contro ${rate}`);
}
assert.deepStrictEqual(JSON.parse(JSON.stringify(ui.speedFromIndex(20))), { ups: 17, per: 1 });

// proposta automatica: intero esperimento in circa 25 s a 20 aggiornamenti/s
assert.strictEqual(ui.autoPer(100), 1);
assert.strictEqual(ui.autoPer(1000), 2);
assert.strictEqual(ui.autoPer(10000), 20);
assert.strictEqual(ui.autoPer(100000), 200);

// pianificazione: primo aggiornamento immediato, poi ups·dt aggiornamenti di per passi ciascuno
const p = { ups: 10, per: 100, lastTick: null, speedCredit: 0 };
assert.strictEqual(ui.speedBatch(p, 0), 100, 'primo aggiornamento immediato');
assert.strictEqual(p.updates, 1);
assert.strictEqual(ui.speedBatch(p, 50), 0, 'mezzo intervallo: nessun aggiornamento');
assert.strictEqual(ui.speedBatch(p, 100), 100, 'credito frazionario conservato');
p.ups = 60;
assert.strictEqual(ui.speedBatch(p, 200), 400, 'al massimo 4 aggiornamenti per fotogramma');
assert.strictEqual(p.updates, 4);
assert.strictEqual(ui.speedBatch(p, 201), 0, 'nessun arretrato dopo un fotogramma lungo');
p.lastTick = null;
assert.strictEqual(ui.speedBatch(p, 5000), 100, 'ripartenza con un aggiornamento immediato');
// stato senza ups/per: derivato dal vecchio indice
const legacy = { speed: 70, lastTick: null };
ui.speedBatch(legacy, 0);
assert(legacy.ups >= 1 && legacy.per >= 1);
assert.strictEqual(ui.stepsPerSecond({ ups: 12, per: 50 }), 600);
console.log('PASS velocità Simul2000: ups × per, 4 aggiornamenti/fotogramma, proposta automatica, compatibilità indice');
