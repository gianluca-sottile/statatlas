/* Verifica numerica delle ellissi GLM e della cache dell'istogramma ARIMA. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
global.window=global;
for(const f of ['rng','dist','laws','math','linalg','resampling']) vm.runInThisContext(fs.readFileSync('src/core/'+f+'.js','utf8'),{filename:f});
const SA=global.SA; SA.registerLab=()=>{};
function hook(file,id,body) {
  const src=fs.readFileSync('src/labs/'+file+'.js','utf8'), mark="  SA.registerLab('"+id+"', {";
  assert(src.includes(mark)); vm.runInThisContext(src.replace(mark,body+'\n'+mark),{filename:file});
}
hook('12-glm','glm',`SA._jointTest={init:p=>(S=newState(p)),step:step,get:()=>S,code:codeR};`);
for(const fam of ['logit','pois']) for(const n of [10,50,250]) {
  const g=SA._jointTest, s=g.init({fam,n,M:500,seed:17});
  let a=0,b=0,c=0;
  for(const x of s.x) { const z=s.b0+s.b1*x, mu=fam==='logit'?1/(1+Math.exp(-z)):Math.exp(z), w=fam==='logit'?mu*(1-mu):mu; a+=w;b+=w*x;c+=w*x*x; }
  const det=a*c-b*b, V=s.infoInv;
  assert(Math.abs(V.v00-c/det)<1e-12 && Math.abs(V.v01+b/det)<1e-12 && Math.abs(V.v11-a/det)<1e-12);
  for(let i=0;i<500;i++)g.step();
  assert.equal(s.k,500); assert.equal(s.ok+s.sep,500);
  let inside=0,out=0,h0=0,h1=0;
  for(let i=0;i<s.ok;i++) {
    const u=s.est0[i]-s.b0, v=s.est[i]-s.b1, D=V.v00*V.v11-V.v01*V.v01;
    if((V.v11*u*u-2*V.v01*u*v+V.v00*v*v)/D<=5.991464547107982) inside++;
    if(Math.abs(u)>4.2*s.asd0||Math.abs(v)>4.2*s.asd) out++;
    if(s.est0[i]>=s.hlo0&&s.est0[i]<s.hhi0)h0++;
    if(s.est[i]>=s.hlo&&s.est[i]<s.hhi)h1++;
  }
  assert.equal(s.in95,inside); assert.equal(s.outJoint,out);
  assert.equal(Array.from(s.counts0).reduce((x,y)=>x+y,0),h0); assert.equal(Array.from(s.counts).reduce((x,y)=>x+y,0),h1);
  const L00=Math.sqrt(V.v00),L10=V.v01/L00,L11=Math.sqrt(V.v11-L10*L10),r=Math.sqrt(-2*Math.log(.05));
  for(let i=0;i<48;i++){let z0=r*Math.cos(i*Math.PI/24),z1=r*Math.sin(i*Math.PI/24),u=L00*z0,v=L10*z0+L11*z1,D=V.v00*V.v11-V.v01**2;assert(Math.abs((V.v11*u*u-2*V.v01*u*v+V.v00*v*v)/D-r*r)<1e-9);}
  const code=g.code(); assert(code.includes('b0_hat = s[1, 1]') && code.includes('t(chol(V_teorica))') && code.includes('qchisq(p, df = 2)'));
}
hook('13-arma','arma',`SA._cacheTest={init:p=>(S=newState(p)),step:step,hist:dynamicHistogram,range:seriesRange,get:()=>S,scroll:function(from,target,start,duration,time){scroll={from:from,target:target,start:start,duration:duration};return scrollPosition(time);}};`);
const a=SA._cacheTest,s=a.init({d:1,T:5000,seed:23});
for(let i=0;i<3000;i++)a.step();
let lo=s.lo-10,hi=s.hi+10, counts=a.hist(lo,hi);
function full(){let x=new Array(40).fill(0);for(let i=0;i<s.k;i++){let b=Math.floor((s.x[i]-lo)/((hi-lo)/40));if(b>=0&&b<40)x[b]++;}return x;}
assert.deepEqual(Array.from(counts),full());assert.equal(a.hist(lo,hi),counts);
for(let i=0;i<1000;i++)a.step();assert.equal(a.hist(lo,hi),counts);assert.deepEqual(Array.from(counts),full());
lo-=5; counts=a.hist(lo,hi); assert.deepEqual(Array.from(counts),full());
let range=a.range(null);for(let i=0;i<1000;i++){a.step();range=a.range(range);assert(s.lo>=range[0]&&s.hi<=range[1]);}
assert.equal(a.scroll(10,20,100,50,100),10);assert.equal(a.scroll(10,20,100,50,125),15);assert.equal(a.scroll(10,20,100,50,160),20);
console.log('PASS GLM: matrice di Fisher, ellissi, conteggi e istogrammi per due famiglie; cache ARIMA esatta e scala contenitiva');
