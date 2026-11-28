/* StatAtlas · core/animation.js — interpolazione SOLO grafica (Macrofase A, audit §3.2).
 * Nessun accesso a RNG o allo stato statistico: si anima la rappresentazione, il valore finale mostrato è
 * sempre quello esatto. Con prefers-reduced-motion il passaggio è immediato. Una sola rAF per elemento. */
var SA = window.SA || (window.SA = {});
SA.anim = (function () {
  'use strict';
  function reduced() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  /* numero che scorre dal valore mostrato al nuovo: node._animVal conserva il valore attuale */
  function number(node, to, format, ms) {
    if (!node) return;
    var from = typeof node._animVal === 'number' && isFinite(node._animVal) ? node._animVal : to;
    if (node._animRaf) cancelAnimationFrame(node._animRaf);
    node._animVal = to;
    if (reduced() || !isFinite(to) || !isFinite(from) || from === to || !window.requestAnimationFrame) { node.textContent = format(to); return; }
    var t0 = null, dur = ms || 380;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur), v = from + (to - from) * ease(k);
      node.textContent = format(k >= 1 ? to : v);
      node._animRaf = k < 1 ? requestAnimationFrame(step) : null;
    }
    node._animRaf = requestAnimationFrame(step);
  }
  /* limita una funzione costosa a una chiamata ogni ms millisecondi (l'ultima chiamata non va persa) */
  function throttle(fn, ms) {
    var last = 0, timer = null;
    return function (force) {
      var now = Date.now();
      if (force === true || now - last >= ms) { last = now; if (timer) { clearTimeout(timer); timer = null; } fn(true); return; }
      if (!timer) timer = setTimeout(function () { timer = null; last = Date.now(); fn(true); }, ms - (now - last));
    };
  }
  return { reduced: reduced, number: number, throttle: throttle };
})();
