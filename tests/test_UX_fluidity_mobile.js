/* Macrofase A e mobile (2.2): contratto statico.
 * Runner con budget per frame ed errori dichiarati; cache del tema; sostituzione atomica degli svg; animazioni
 * solo grafiche con prefers-reduced-motion; barra comandi fissa e pannelli richiudibili nei lab 26–31;
 * pannello parametri richiudibile e trasporto persistente fino a 900 px nei lab 01–25. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const r=f=>fs.readFileSync(f,'utf8');
const ui=r('src/core/ui.js'),plot=r('src/core/plot.js'),anim=r('src/core/animation.js'),kit=r('src/core/geo-lab-kit.js'),mt=r('src/core/mobile-transport.js');
const css=r('src/styles/geo-map.css'),mtcss=r('src/styles/mobile-transport.css'),build=r('build.py');
assert.ok(/now_\(\) - t0 > 10/.test(ui)&&/r\.backlog/.test(ui),'budget per frame');
assert.ok(/function fail\(err\)/.test(ui)&&/catch \(err\) \{ fail\(err\)/.test(ui),'errori dichiarati');
assert.ok(/visibilitychange/.test(ui)&&/runner-live/.test(ui),'scheda nascosta e annuncio di completamento');
assert.ok(/SA\.theme\._key/.test(plot)&&/replaceChild\(root, old\)/.test(plot),'cache tema e swap svg');
assert.ok(/function smoothHeights/.test(plot)&&/1 - Math\.exp\(-dt \/ TAU\)/.test(plot)&&!/function morph|rasterDots|fadeIn/.test(plot)&&!/RRNG/.test(plot),'istogrammi che scivolano (Simul2000), nessuna interpolazione generica');
assert.ok(/prefers-reduced-motion/.test(anim)&&!/RRNG|rng/.test(anim),'animazione solo grafica');
assert.ok(build.includes('core/animation.js'));
assert.ok(/function mobileDock/.test(kit)&&/function collapsible/.test(kit)&&/max-width: 900px/.test(kit));
for(const f of ['26-moran','27-lisa','28-processi-puntuali','29-variogrammi','30-kriging','31-regressione-spaziale']){
  const s=r('src/labs/'+f+'.js');assert.ok(/K\.mobileDock\(/.test(s)&&/K\.collapsible\(/.test(s)&&/dock\.destroy\(\)/.test(s),f+' senza barra mobile');
}
assert.ok(/\.geo-dock:not\(\[hidden\]\)/.test(css)&&/mo-collapsed > :not\(h3\)/.test(css)&&/ux-modal-open \.geo-dock/.test(css));
assert.ok(/max-width: 900px/.test(mt)&&/controls-toggle/.test(mt)&&/controls-collapsed > :not\(\.controls-toggle\):not\(\.transport\)/.test(mtcss));
const flow=r('src/core/flow.js'),l10=r('src/labs/10-regressione.js'),app=r('src/core/app.js');
assert.ok(/drawImage/.test(flow)&&/function layer/.test(flow)&&/function duration/.test(flow)&&build.includes('core/flow.js'),'motore canvas di Simul2000');
assert.ok(/drawEllipses/.test(l10)&&/-2 \* Math\.log\(1 - pc\[0\]\)/.test(l10)&&/S\.in95/.test(l10),'ellissi di equiprobabilità nel lab 10');
assert.ok(/function mapList/.test(app)&&/max-width: 760px/.test(app),'mappa dei laboratori per smartphone');
assert.ok(/SPEED_DEFAULT = 15/.test(ui)&&/r\.tweenDur = function/.test(ui)&&/function flowKeys/.test(plot),'velocità 15 e scivolata degli elementi con chiave');
for(const f of ['04-lgn-tcl','06-stimatori','08-intervalli','11-regressione-lp','12-glm','14-quantilica','17-segmentata','23-pca','24-clustering']) assert.ok(/data-flow/.test(r('src/labs/'+f+'.js')),f+' senza elementi che scivolano');
const lay=r('src/styles/layout.css'),l13=r('src/labs/13-arma.js');
assert.ok(/function arrangeFigures/.test(app)&&/fig-rail/.test(lay)&&/scroll-snap-type: x mandatory/.test(lay)&&/--fig-max-h/.test(lay)&&build.includes('styles/layout.css'),'griglia dei grafici, nastro su smartphone, altezze uniformi');
assert.ok(/SA\.flow\.scene\(drawAll\)/.test(l13)&&/S\.SH\[h\] \+= x \* S\.x\[k - h\]/.test(l13)&&/Autocorrelazione parziale φ₂₂/.test(l13),'lab 13 a quattro finestre come Simul2000');
console.log('PASS Macrofase A (runner, tema, svg, animazioni) e mobile (barra fissa, pannelli a scomparsa, 900 px)');
