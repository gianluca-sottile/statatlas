/* Accettazione strutturale 2.2: i sei laboratori spaziali (26–31) usano geografie reali ISTAT (geo-renderer),
 * dichiarano la provenienza dei valori simulati, hanno sei scene e codice R; nessuno usa più la mappa quadrata. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const labs={'26-moran.js':'moran','27-lisa.js':'lisa','28-processi-puntuali.js':'processi-puntuali','29-variogrammi.js':'variogrammi','30-kriging.js':'kriging','31-regressione-spaziale.js':'regressione-spaziale'};
for(const [f,id] of Object.entries(labs)){
  const src=fs.readFileSync('src/labs/'+f,'utf8');
  assert.ok(!src.includes('SA.spatialUnified'),f+' usa ancora la mappa quadrata');
  assert.ok(src.includes("SA.registerLab('"+id+"'"),f+' non registra '+id);
  assert.ok(src.includes('SA.geoMap.create'),f+' senza mappa reale');
  assert.ok(/simulat/.test(src)&&/ISTAT 2026|K\.provenance/.test(src),f+' senza dichiarazione di provenienza');
  for(const k of ['challengeState','exportExperimentState','importExperimentState','codeBlock']) assert.ok(src.includes(k),f+' manca '+k);
  assert.equal((src.match(/SA\.ui\.step\('/g)||[]).length,6,f+' deve avere sei scene');
}
const build=fs.readFileSync('build.py','utf8');
assert.ok(!build.includes('core/spatial-unified.js')&&build.includes('core/geo-lab-kit.js'));
console.log('PASS sei laboratori spaziali su geografie reali ISTAT, sei scene, provenienza, stato e R');
