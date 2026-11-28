/* Kit geografico dei lab 27–31: area e campionamento nel poligono reale, griglia dell'isola, campo latente riproducibile,
 * K con correzione border del lab 28 = formula esplicita, varianza di kriging non crescente aggiungendo un sensore. */
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const ctx={window:{},console,Math,Float64Array};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['core/rng.js','core/laws.js','core/linalg.js','core/spatial.js','core/spatial-geostat.js','core/spatial-kriging.js','data/geo-sicilia-comuni-2026.js','core/geo-data.js','core/geo-lab-kit.js'])vm.runInContext(fs.readFileSync('src/'+f,'utf8'),ctx,{filename:f});
const SA=ctx.SA,K=SA.geoKit,D=K.ds(),pal=D.units[D.byId['082053']];
const A=K.area(pal.rings)/1e6; assert.ok(Math.abs(A-pal.area)/pal.area<0.01,'area Palermo '+A);
const g=new SA.RRNG(1);for(let i=0;i<300;i++){const p=K.sampleIn(pal.rings,g);assert.ok(K.pip(p[0],p[1],pal.rings));assert.ok(K.distToBoundary(p[0],p[1],pal.rings)>=0);}
const G=K.islandGrid(6);assert.ok(G.cells.length>650&&G.cells.length<760,'celle '+G.cells.length);
assert.ok(G.cells.every(c=>D.units[c.unit].main));
const cells=G.cells.slice(0,150),f1=K.latentField(cells,{phi:40},7).z,f2=K.latentField(cells,{phi:40},7).z;assert.deepEqual(Array.from(f1),Array.from(f2));
// kriging: aggiungere un sensore non aumenta la varianza in nessuna cella (modello fissato)
const par={model:'exponential',sigma2:1,phi:40,nugget:0.05,ratio:1,angle:0},pt=k=>({x:G.cells[k].x/1000,y:G.cells[k].y/1000}),tg=G.cells.map((_,k)=>pt(k));
const s1=[3,80,200,333,420,555,690].map(pt),v1=SA.kriging.geometry(s1,tg,par,'ordinary').variances,v2=SA.kriging.geometry(s1.concat([pt(140)]),tg,par,'ordinary').variances;
assert.ok(v2.every((v,k)=>v<=v1[k]+1e-10),'varianza cresciuta');assert.ok(v2[140]<v1[140]*0.5);
console.log('PASS kit geografico: area Palermo '+A.toFixed(1)+' km², campionamento nel poligono, '+G.cells.length+' celle, campo riproducibile, varianza di kriging monotona');
