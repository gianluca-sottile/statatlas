/* Contatore reale del runner: passo, completamento, riavvio e stato iniziale non nullo. */
'use strict';
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
class Node {
  constructor(tag){this.tag=tag;this.nodeType=1;this.children=[];this.style={};this.attrs={};this.classList={add(){}};this.textContent='';}
  appendChild(c){this.children.push(c);return c;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(){}
  set innerHTML(v){this.children=[];}
}
global.window=global;
global.document={createElement:t=>new Node(t),createElementNS:(n,t)=>new Node(t),createTextNode:t=>({nodeType:3,textContent:t}),addEventListener(){},removeEventListener(){}};
global.requestAnimationFrame=()=>1; global.cancelAnimationFrame=()=>{};
vm.runInThisContext(fs.readFileSync('src/core/ui.js','utf8'));
let count=1, total=4;
const r=SA.ui.runner({count:()=>[count,total,'repliche'],progress:()=>count/total,done:()=>count>=total,
  step:()=>{count++;return true;},reset:()=>{count=1;},render:()=>{}});
const counter=r.controls('Una replica')[2];
r.refresh(); assert.equal(counter.textContent,'1 / 4 repliche');
r.stepOnce(); assert.equal(counter.textContent,'2 / 4 repliche');
r.finish(); assert.equal(counter.textContent,'4 / 4 repliche');
r.restart(); assert.equal(counter.textContent,'1 / 4 repliche');
r.destroy();
console.log('PASS contatore del runner: stato iniziale, passo, completamento e riavvio');
