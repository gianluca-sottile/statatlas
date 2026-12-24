/* StatAtlas · core/flow.js — motore di disegno continuo per i grafici «vivi».
 * Ripreso, con l'autorizzazione esplicita dell'autore di StatAtlas, dal motore di Simul2000 di Marcello Chiodi
 * (https://github.com/marcellochiodi/simul2000, simul_regressione.html) e adattato a StatAtlas. Il cuore della
 * fluidità sta in quattro scelte:
 *  1. canvas alla risoluzione del dispositivo (fit), ridisegnato senza toccare il DOM;
 *  2. uno STRATO PERMANENTE fuori schermo per ciò che si accumula (rette, coppie di stime): ogni nuovo campione
 *     vi si aggiunge una volta sola, poi a ogni fotogramma basta copiarlo (drawImage);
 *  3. solo l'ultimo campione è disegnato dal vivo e SCIVOLA dalla posizione precedente con un easing cubico, per
 *     una durata legata alla velocità (lento: si vede il movimento; veloce: nessun ritardo);
 *  4. un unico ciclo requestAnimationFrame che ridisegna solo le scene «sporche» o in animazione.
 * Nessuno stato statistico passa di qui: i valori disegnati alla fine di ogni animazione sono quelli esatti. */
var SA = window.SA || (window.SA = {});
SA.flow = (function () {
  'use strict';
  function reduced() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  var ease = function (t) { return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3); };
  /* canvas che riempie la larghezza del contenitore con proporzioni W:H */
  function canvas(container, W, H, label) {
    var cs = SA.plot && SA.plot.size ? SA.plot.size(container, W, H) : null; if (cs) { W = cs.W; H = cs.H; } // 2.4 · telefoni
    var cv = document.createElement('canvas');
    cv.setAttribute('role', 'img'); if (label) cv.setAttribute('aria-label', label);
    cv.style.cssText = 'display:block;width:100%;height:auto;aspect-ratio:' + W + ' / ' + H + ';touch-action:pan-y';
    cv.width = W; cv.height = H; container.innerHTML = ''; container.appendChild(cv);
    return cv;
  }
  function fit(cv) {
    if (!cv.getContext) return null;
    var ctx = cv.getContext('2d'); if (!ctx) return null;
    var r = cv.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
    var cw = r.width || cv.width, ch = r.height || cw * (cv.height / cv.width);
    var w = Math.round(cw * d), h = Math.round(ch * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx: ctx, w: cw, h: ch, d: d };
  }
  function niceStep(span, n) { var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
  function decs(st) { return Math.max(0, -Math.floor(Math.log10(st) + 1e-9)); }
  function fmt(v, d) { return SA.fmt ? SA.fmt(v, d) : v.toFixed(d); }
  /* riquadro con assi e griglia; restituisce le trasformazioni dati → pixel */
  function axes(ctx, w, h, xr, yr, opt) {
    opt = opt || {}; var th = SA.theme(), L = opt.L || 52, R = 12, T = 10, B = opt.B || 34, pw = w - L - R, ph = h - T - B;
    var X = function (x) { return L + (x - xr[0]) / (xr[1] - xr[0]) * pw; }, Y = function (y) { return T + (1 - (y - yr[0]) / (yr[1] - yr[0])) * ph; };
    ctx.font = '11px ' + (th.sans || 'sans-serif'); ctx.lineWidth = 1; ctx.strokeStyle = th.rule; ctx.fillStyle = th.ink_3;
    var sx = niceStep(xr[1] - xr[0], w < 480 ? Math.min(5, opt.nx || 5) : opt.nx || 7), sy = niceStep(yr[1] - yr[0], opt.ny || 6), dx = decs(sx), dy = decs(sy), v;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (v = Math.ceil(xr[0] / sx - 1e-9) * sx; v <= xr[1] + 1e-9; v += sx) { var px = Math.round(X(v)) + 0.5; ctx.beginPath(); ctx.moveTo(px, T); ctx.lineTo(px, T + ph); ctx.stroke(); ctx.fillText(fmt(Math.abs(v) < 1e-12 ? 0 : v, dx), px, T + ph + 5); }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (v = Math.ceil(yr[0] / sy - 1e-9) * sy; v <= yr[1] + 1e-9; v += sy) { var py = Math.round(Y(v)) + 0.5; ctx.beginPath(); ctx.moveTo(L, py); ctx.lineTo(L + pw, py); ctx.stroke(); ctx.fillText(fmt(Math.abs(v) < 1e-12 ? 0 : v, dy), L - 6, py); }
    ctx.strokeStyle = th.rule_2 || th.rule; ctx.strokeRect(L + 0.5, T + 0.5, pw - 1, ph - 1);
    ctx.fillStyle = th.ink_2; ctx.font = 'italic 13px ' + (th.serif || 'serif');
    if (opt.xlabel) { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(opt.xlabel, L + pw / 2, h - 2); }
    if (opt.ylabel) { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(opt.ylabel, L + 6, T + 4); }
    return { X: X, Y: Y, L: L, T: T, pw: pw, ph: ph, clip: function () { ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip(); } };
  }
  /* strato permanente: si ricostruisce solo se cambiano dimensioni, tema o dati di base */
  function layer() {
    var L = { cv: document.createElement('canvas'), key: '', pending: [] };
    L.sync = function (c, key, all) { // all(): elenco completo da ridisegnare quando lo strato si invalida
      if (key !== L.key) { L.key = key; L.cv.width = Math.round(c.w * c.d); L.cv.height = Math.round(c.h * c.d); L.pending = all(); }
    };
    L.paint = function (c, fn) { if (!L.pending.length) return; var x = L.cv.getContext('2d'); x.setTransform(c.d, 0, 0, c.d, 0, 0); fn(x, L.pending); L.pending = []; };
    L.blit = function (c) { c.ctx.drawImage(L.cv, 0, 0, c.w, c.h); };
    L.reset = function () { L.key = ''; L.pending = []; };
    return L;
  }
  /* un solo ciclo rAF per tutte le scene: ridisegna quelle sporche o in animazione */
  var scenes = [], raf = null;
  function loop() {
    raf = null; var t = now(), more = false;
    scenes.forEach(function (s) {
      if (!s.alive) return;
      var anim = t < s.until;
      // l'ultimo fotogramma dopo la fine dell'animazione disegna i valori esatti
      if (s.dirty || anim || s.wasAnim) { s.dirty = false; s.wasAnim = anim; try { s.draw(t); } catch (e) { s.alive = false; if (window.console) console.error('StatAtlas flow', e); } }
      if (s.alive && (s.dirty || t < s.until || s.wasAnim)) more = true;
    });
    scenes = scenes.filter(function (s) { return s.alive; });
    // 2.4 · un disegno può chiamare animate()/invalidate() → kick() ha già prenotato il prossimo fotogramma:
    // prenotarne un altro qui duplicava il ciclo a ogni fotogramma (catene rAF in crescita, scatti nel LAB 13)
    if (more && !raf) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && window.requestAnimationFrame) raf = requestAnimationFrame(loop); }
  function scene(draw) {
    var s = { draw: draw, dirty: true, until: 0, alive: true };
    scenes.push(s); kick();
    return { invalidate: function () { s.dirty = true; kick(); }, animate: function (ms) { s.until = Math.max(s.until, now() + (reduced() ? 0 : ms)); s.dirty = true; kick(); },
      stop: function () { s.alive = false; }, get alive() { return s.alive; } };
  }
  /* durata della scivolata dell'ultimo campione, come in Simul2000: dur = min(600, 900/velocità·1,6) ms */
  function duration(perSecond) { return reduced() ? 0 : Math.min(600, 900 / Math.max(1, perSecond) * 1.6); }
  /* per i laboratori con un proprio ciclo di animazione: segnala che è appena avvenuto un passo */
  var mk = { t: 0, dur: 0 };
  function mark(d) { mk = { t: now(), dur: d }; }
  function stepDur() { return now() - mk.t < 80 ? mk.dur : 0; }
  return { mark: mark, stepDur: stepDur, canvas: canvas, fit: fit, axes: axes, layer: layer, scene: scene, ease: ease, now: now, duration: duration, reduced: reduced, niceStep: niceStep };
})();
