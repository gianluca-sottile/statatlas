/* Verifica deterministica delle cache incrementali e della finestra Monte Carlo.
 * Esecuzione: node tests/test_canvas_incremental.js. Non sostituisce test browser. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
global.window = global;
for (const f of ['rng.js', 'dist.js', 'laws.js']) require(path.join(__dirname, '../src/core', f));
const SA = global.SA;
SA.registerLab = () => {};
function loadLab(file, lab, hook) {
  const src = fs.readFileSync(path.join(__dirname, '../src/labs', file), 'utf8');
  const marker = "  SA.registerLab('" + lab + "', {";
  assert(src.includes(marker));
  vm.runInThisContext(src.replace(marker, '  ' + hook + '\n' + marker), {filename:file});
}
loadLab('02-bivariata.js', 'bivariata', `SA.__testBi = {
  init: function(p) { S = newState(p); }, step: step, get: function() { return S; }
};`);
for (const model of ['norm', 'quad']) {
  SA.__testBi.init({model, N:10000, seed:23});
  for (let i=0; i<10000; i++) SA.__testBi.step();
  const s=SA.__testBi.get(), cx=new Uint32Array(30), cy=new Uint32Array(30), yr=model==='norm'?[-3.6,3.6]:[-2,7];
  for (let i=0; i<s.k; i++) {
    let x=Math.floor((s.x[i]+3.6)/(7.2/30)), y=Math.floor((s.y[i]-yr[0])/((yr[1]-yr[0])/30));
    if(x>=0 && x<30)cx[x]++; if(y>=0 && y<30)cy[y]++;
  }
  assert.deepEqual([...s.cx],[...cx]); assert.deepEqual([...s.cy],[...cy]);
}
loadLab('13-arma.js', 'arma', `SA.__testArma = {
  init: function(p) { S = newState(p); }, step: step, get: function() { return S; }
};`);
for (const spec of [{p1:0.8,p2:0,th:0,th2:0,d:0,T:5000,seed:44}, {p1:1.2,p2:-0.6,th:0,th2:0,d:0,T:5000,seed:44}]) {
  SA.__testArma.init(spec); for(let i=0;i<spec.T;i++) SA.__testArma.step();
  const s=SA.__testArma.get(), sd=Math.sqrt(s.th0.g0), lo=-4*sd, hi=4*sd, counts=new Uint32Array(40);
  for(let i=0;i<s.k;i++){let b=Math.floor((s.x[i]-lo)/((hi-lo)/40));if(b>=0&&b<40)counts[b]++;}
  assert.deepEqual([...s.fixedHist],[...counts]);
}
SA.__testArma.init({p1:1.02,p2:0,th:0,th2:0,d:0,T:20,seed:44});
assert.equal(SA.__testArma.get().fixedHist,null);

// Minimal Canvas recorder: verifies lifetime, invalidation and plotted ranges without a browser.
function FakeCtx(){this.points=0;}
for(const n of ['setTransform','save','restore','beginPath','rect','clip','stroke','clearRect','fillText','setLineDash','moveTo','closePath','fill','drawImage','arc']) FakeCtx.prototype[n]=function(){};
FakeCtx.prototype.lineTo=function(){this.points++;};
function FakeCanvas(){this.width=0;this.height=0;this.dataset={};this.ctx=new FakeCtx();this.rect={width:720,height:330};}
FakeCanvas.prototype.getContext=function(){return this.ctx;};
FakeCanvas.prototype.getBoundingClientRect=function(){return this.rect;};
global.document={createElement:function(t){assert.equal(t,'canvas');return new FakeCanvas();}};
const fig={isConnected:true,innerHTML:'',firstChild:null};
SA.flow={canvas:function(box,w,h){const c=new FakeCanvas();c.width=w;c.height=h;c.parentNode=box;box.firstChild=c;return c;},fit:function(c){return {ctx:c.ctx,w:c.rect.width,h:c.rect.height,d:1};}};
const theme={sans:'sans-serif',serif:'serif',rule:'#ddd',rule_2:'#aaa',ink_2:'#333',ink_3:'#666',c1:'#456',c2:'#f00',c3:'#0a0',c_theory:'#222',accent:'#a0a'};
SA.theme=Object.assign(()=>theme,{_key:'light'});
SA.plot={size:()=>null,ticks:()=>[0,0.5,1]};
loadLab('03-simulazione.js','simulazione',`SA.__testMc={
  init:function(s,f){S=s;figA=f;mcCanvas=mcLayer=mcMissLayer=mcData=null;mcLayerKey='';mcDrawn=mcFrom=0;},
  draw:drawMcSquare, cache:function(){return {canvas:mcCanvas,layer:mcLayer,miss:mcMissLayer,from:mcFrom,drawn:mcDrawn};}
};`);
const N=1800,u=Float64Array.from({length:N},(_,i)=>(i*79%997)/997),v=Float64Array.from({length:N},(_,i)=>(i*173%991)/991);
const state={mode:'mc',fun:'sq',k:100,u,v}; SA.__testMc.init(state,fig); SA.__testMc.draw();
let cache=SA.__testMc.cache(); assert.equal(cache.drawn,100); assert.equal(cache.from,0);
let hits=cache.layer.ctx.points, misses=cache.miss.ctx.points; assert(hits>0&&misses>0);
SA.__testMc.draw(); assert.equal(cache.layer.ctx.points,hits); assert.equal(cache.miss.ctx.points,misses);
state.k=120; SA.__testMc.draw(); cache=SA.__testMc.cache(); assert.equal(cache.drawn,120); assert(cache.layer.ctx.points>hits || cache.miss.ctx.points>misses);
state.k=1600; SA.__testMc.draw(); assert.equal(SA.__testMc.cache().from,100); assert.equal(SA.__testMc.cache().drawn,1600);
state.k=20; SA.__testMc.draw(); assert.equal(SA.__testMc.cache().from,0); assert.equal(SA.__testMc.cache().drawn,20);
state.u=Float64Array.from(u); SA.__testMc.draw(); assert.equal(SA.__testMc.cache().drawn,20);
SA.theme._key='dark'; SA.__testMc.draw(); assert.equal(SA.__testMc.cache().drawn,20);
fig.firstChild.rect={width:0,height:0}; state.k=21; SA.__testMc.draw(); assert.equal(SA.__testMc.cache().drawn,20);
fig.firstChild.rect={width:720,height:330}; SA.__testMc.draw(); assert.equal(SA.__testMc.cache().drawn,21);
const priorCanvas=SA.__testMc.cache().canvas; fig.firstChild=null; SA.__testMc.draw();
assert.notEqual(SA.__testMc.cache().canvas,priorCanvas); assert.equal(SA.__testMc.cache().drawn,21);
console.log('PASS conteggi incrementali bivariata e ARMA; invalidazione cache Canvas Monte Carlo');
