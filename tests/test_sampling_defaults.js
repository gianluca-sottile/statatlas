/* Default e casi n piccoli: test numerici, non sostituiscono il browser. */
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
global.window = global;
for (const f of ['rng','dist','laws','math','linalg','resampling','ml','boost','cluster','nn'])
  vm.runInThisContext(fs.readFileSync('src/core/' + f + '.js','utf8'), {filename:f});
const SA = global.SA;
SA.registerLab = function () {};
function hooks(file,id,extra) {
  const src=fs.readFileSync('src/labs/'+file+'.js','utf8');
  const marker="  SA.registerLab('"+id+"', {";
  assert(src.includes(marker),id);
  vm.runInThisContext(src.replace(marker,`  SA._samplingTest = { init: function(p){ S=newState(p); return S; }, step: typeof step==='function' ? step : null, ${extra || ''} };\n`+marker),{filename:file});
  return SA._samplingTest;
}
let a=hooks('11-test','test'); assert.equal(a.init().delta,0.2);
for (const [file,id,n] of [
 ['14-regressione','regressione',10],['15-regressione-lp','regressione-lp',50],['16-glm','glm',50],
 ['18-quantilica','quantilica',50],['19-penalizzata','penalizzata',50],['21-spline','spline',50],
 ['22-segmentata','segmentata',50],['23-validazione','validazione',100],['25-knn','knn',100],
 ['26-alberi-ensemble','alberi',100],['27-gradient-boosting','boost',100],['28-reti-neurali','reti-neurali',100],
 ['29-pca','pca',50],['30-clustering','clustering',50],['31-dbscan','dbscan',250]]) {
  const s=hooks(file,id).init(); assert.equal(s.n,n,file);
  if (['23-validazione','25-knn','26-alberi-ensemble','27-gradient-boosting'].includes(file)) assert.equal(s.B,1000,file);
  if (file==='28-reti-neurali') assert.equal(s.E,1000);
}
const spline=hooks('21-spline','spline','prepare: prepare, get: function(){return S;}');
for(const method of ['poly','regspline','pspline','kernel']) {
  let s=spline.init({n:10,method}); spline.prepare();
  assert(s.comps.every(c => method==='poly'||method==='regspline' ? c<=8 : true));
  assert(Number.isFinite(s.ex.mse),method); assert(s.curveTable.every(c => Number.isFinite(c.mse)),method);
}
for(const n of [25,50,100,250]) {
  let s=spline.init({n,method:'regspline'}); spline.prepare();
  assert(Number.isFinite(s.ex.mse) && s.curveTable.every(c => Number.isFinite(c.mse)), 'spline n='+n);
}
const cv=hooks('23-validazione','validazione');
let s=cv.init({n:10,pt:0.5,K:10,B:10}); assert.equal(s.K,5); cv.step(); assert(s.partOK); assert(Number.isFinite(s.cur.cv[0]));
const cl=hooks('30-clustering','clustering','code: codeR');
for(const n of [10,25,50,100,250]) {
  s=cl.init({n}); assert.equal(s.X.length,n); assert.equal(s.truth.length,n);
  const expected=Array.from({length:n},(_,i)=>Math.floor(3*i/n)+1);
  assert.deepEqual(s.truth,expected); assert(cl.code().includes('floor((0:(n - 1)) * 3 / n) + 1L'));
}
const boost=hooks('27-gradient-boosting','boost'); s=boost.init({n:10,minLeaf:25,B:10}); boost.step(); assert(s.ok);
for (const [file,id,extra,setup] of [
  ['14-regressione','regressione','',''], ['15-regressione-lp','regressione-lp','',''], ['16-glm','glm','',''],
  ['18-quantilica','quantilica','prepare: setRange','prepare'], ['19-penalizzata','penalizzata','prepare: initPath','prepare'],
  ['22-segmentata','segmentata','',''], ['23-validazione','validazione','',''], ['25-knn','knn','',''],
  ['26-alberi-ensemble','alberi','',''], ['27-gradient-boosting','boost','',''], ['28-reti-neurali','reti-neurali','',''],
  ['29-pca','pca','',''], ['30-clustering','clustering','',''], ['31-dbscan','dbscan','','']
]) {
  const t=hooks(file,id,extra);
  for (const n of [10,25,50,100,250]) {
    const p={n}; if(id==='penalizzata')p.view='path';
    const state=t.init(p); if(setup)t[setup]();
    assert.notEqual(t.step(),false, file+' n='+n);
    assert.equal(state.n,n, file);
  }
}
console.log('PASS nuovi default, spline e CV con n=10, clustering per tutti i valori di n, boosting con foglia minima grande');
