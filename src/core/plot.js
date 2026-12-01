/* StatAtlas · core/plot.js — micro-libreria SVG.
 * I colori sono scritti come attributi (non classi CSS) così che
 * l'esportazione PNG/SVG conservi l'aspetto del grafico. */
var SA = window.SA || (window.SA = {});

/* Macrofase A: i colori del tema si leggono una volta per tema (getComputedStyle a ogni grafico forzava il
 * ricalcolo degli stili a ogni frame). La cache si invalida cambiando data-theme o lo schema di colori. */
SA.theme = function () {
  var root = document.documentElement, dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)').matches : false;
  var key = (root.getAttribute('data-theme') || '') + '|' + dark;
  if (SA.theme._key === key && SA.theme._t) return SA.theme._t;
  var t = SA.theme._read(); SA.theme._key = key; SA.theme._t = t; return t;
};
SA.theme._read = function () {
  var cs = getComputedStyle(document.documentElement), t = {};
  ['paper', 'paper-2', 'card', 'ink', 'ink-2', 'ink-3', 'rule', 'rule-2', 'accent', 'c1', 'c2', 'c3', 'c4', 'c-theory']
    .forEach(function (k) { t[k.replace('-', '_')] = cs.getPropertyValue('--' + k).trim(); });
  t.serif = cs.getPropertyValue('--serif').trim();
  t.sans = cs.getPropertyValue('--sans').trim();
  return t;
};

SA.plot = (function () {
  var NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function scale(d0, d1, r0, r1) {
    var f = function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); };
    f.invert = function (p) { return d0 + (p - r0) / (r1 - r0) * (d1 - d0); };
    f.domain = [d0, d1]; f.range = [r0, r1];
    return f;
  }
  function ticks(a, b, n) {
    var span = b - a, step = Math.pow(10, Math.floor(Math.log10(span / (n || 5)))), err = (n || 5) / span * step;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var out = [], v = Math.ceil(a / step) * step;
    for (; v <= b + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
    return out;
  }
  function fmtTick(v) { return String(v).replace('.', ',').replace('-', '−'); }

  /* Crea un'area di disegno con assi. Restituisce {root, g, x, y, W, H, m, t} */
  /* massimo dell'asse verticale che scivola durante una simulazione in corso (come yMax in Simul2000);
   * a simulazione ferma l'asse è sempre quello esatto */
  var YMAX = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function smoothY(container, y1) {
    var r = SA.ui && SA.ui.activeRunner, t = nowS();
    if (!YMAX || !r || !r.running || reducedMotion()) { if (YMAX) YMAX.set(container, { v: y1, t: t }); return y1; }
    var m = YMAX.get(container); if (!m) { YMAX.set(container, { v: y1, t: t }); return y1; }
    var dt = Math.min(0.1, Math.max(0, t - m.t)); m.t = t; m.v += (y1 - m.v) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(m.v - y1) < 1e-3 * Math.abs(y1)) m.v = y1;
    return m.v;
  }
  function frame(container, o) {
    if (o.ySmooth && o.y) o = Object.assign({}, o, { y: [o.y[0], smoothY(container, o.y[1])] });
    var t = SA.theme(), W = o.W || 720, H = o.H || 300, m = o.m || { t: 16, r: 16, b: 42, l: 48 };
    // Macrofase A: il nuovo svg sostituisce il vecchio in un'unica operazione (niente contenitore vuoto
    // tra un frame e l'altro, quindi niente salti di layout o di scorrimento).
    var old = container.childNodes.length === 1 && container.firstChild.nodeName.toLowerCase() === 'svg' ? container.firstChild : null;
    /* 2.3 · strato fisso degli assi (come lo sfondo di Simul2000): se dimensioni, intervalli, etichette, tema e
     * lingua non cambiano, si conserva l'svg con griglia, tacche e testi e si ridisegnano solo i dati. Durante una
     * simulazione si evita così di ricreare a ogni fotogramma decine di nodi di testo e linee identici. */
    var en = !!(SA.i18n && SA.i18n.isEnglish());
    var sig = [W, H, m.t, m.r, m.b, m.l, o.x[0], o.x[1], o.y ? o.y[0] : '', o.y ? o.y[1] : '', o.xTicks || 8, o.yTicks,
      o.xlabel || '', o.ylabel || '', o.label || '', en].join('|');
    if (old && old._sig === sig && old._theme === t && SA.plot.reuseAxes !== false) {
      if (old.querySelector('[data-flow]')) flowKeys(old, old); // le posizioni di partenza si leggono prima di svuotare
      for (var c = old.lastChild; c; ) { var prev = c.previousSibling; if (!c._axis) old.removeChild(c); c = prev; }
      old._histIdx = 0;
      var gx = svg('g', null, old);
      return { root: old, g: gx, x: scale(o.x[0], o.x[1], m.l, W - m.r), y: o.y ? scale(o.y[0], o.y[1], H - m.b, m.t) : null, W: W, H: H, m: m, t: t };
    }
    if (!old) container.innerHTML = '';
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.label || '',
      'font-family': t.sans, 'font-size': 13, xmlns: NS });
    root._sig = sig; root._theme = t;
    if (old) container.replaceChild(root, old); else container.appendChild(root);
    root._histIdx = 0; // ordine degli istogrammi in questo fotogramma (per ritrovare le altezze già mostrate)
    if (old && old.querySelector && old.querySelector('[data-flow]')) flowKeys(old, root);
    var x = scale(o.x[0], o.x[1], m.l, W - m.r);
    var y = o.y ? scale(o.y[0], o.y[1], H - m.b, m.t) : null;
    var ax = svg('g', { stroke: t.rule, 'stroke-width': 1 }, root);
    // griglia orizzontale leggera
    if (y && o.yTicks !== false) ticks(o.y[0], o.y[1], 4).forEach(function (v) {
      svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), 'stroke-dasharray': v === 0 ? null : '2 4' }, ax);
      var tx = svg('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end', fill: t.ink_3, stroke: 'none' }, ax);
      tx.textContent = fmtTick(v);
    });
    svg('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: t.rule_2 }, ax);
    ticks(o.x[0], o.x[1], o.xTicks || 8).forEach(function (v) {
      svg('line', { x1: x(v), x2: x(v), y1: H - m.b, y2: H - m.b + 5, stroke: t.rule_2 }, ax);
      var tx = svg('text', { x: x(v), y: H - m.b + 19, 'text-anchor': 'middle', fill: t.ink_3, stroke: 'none' }, ax);
      tx.textContent = fmtTick(v);
    });
    if (o.xlabel) {
      var xl = svg('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle', fill: t.ink_2,
        'font-family': t.serif, 'font-style': 'italic', 'font-size': 13 }, root);
      xl.textContent = SA.i18n && SA.i18n.isEnglish() ? SA.i18n.display(o.xlabel) : o.xlabel;
    }
    if (o.ylabel) {
      var yl = svg('text', { x: m.l + 6, y: Math.max(10, m.t - 4), fill: t.ink_3, 'font-size': 11 }, root);
      yl.textContent = SA.i18n && SA.i18n.isEnglish() ? SA.i18n.display(o.ylabel) : o.ylabel;
    }
    for (var ch = root.firstChild; ch; ch = ch.nextSibling) ch._axis = true; // assi ed etichette: strato fisso
    var g = svg('g', null, root);
    return { root: root, g: g, x: x, y: y, W: W, H: H, m: m, t: t };
  }


  /* ---------- istogrammi che scivolano (metodo di Simul2000, M. Chiodi) ----------
   * Le altezze MOSTRATE inseguono quelle esatte con un rientro esponenziale nel tempo:
   *   mostrata += (esatta − mostrata) · (1 − e^(−dt/0,09)),   dt = secondi dall'ultimo fotogramma (≤ 0,1).
   * Il conteggio e la statistica restano esatti (tabelle, testi, codice R); si anima solo la sagoma dell'istogramma.
   * Le altezze già mostrate si ritrovano per contenitore e ordine di disegno; si riparte da zero se cambiano classi,
   * intervallo o se il numero di repliche diminuisce (nuovo esperimento). Un unico ciclo rAF aggiorna i tracciati
   * finché non coincidono con i valori esatti. Con prefers-reduced-motion il disegno è immediato. */
  var TRACKS = typeof WeakMap !== 'undefined' ? new WeakMap() : null, LIVE = [], RAF = null, TAU = 0.09;
  function nowS() { return (window.performance && performance.now ? performance.now() : Date.now()) / 1000; }
  function reducedMotion() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function histD(f, v, lo, hi) {
    var k = v.length, bw = (hi - lo) / k, yb = f.y(0), d = 'M' + f.x(lo).toFixed(1) + ',' + yb.toFixed(1);
    for (var i = 0; i < k; i++) { var h = Math.max(f.m.t, f.y(v[i])); d += 'L' + f.x(lo + i * bw).toFixed(1) + ',' + h.toFixed(1) + 'L' + f.x(lo + (i + 1) * bw).toFixed(1) + ',' + h.toFixed(1); }
    return d + 'L' + f.x(hi).toFixed(1) + ',' + yb.toFixed(1) + 'Z';
  }
  function approach(tr, target, t) {
    var dt = Math.min(0.1, Math.max(0, t - tr.t)), a = 1 - Math.exp(-dt / TAU), done = true; tr.t = t;
    for (var i = 0; i < target.length; i++) {
      var e = target[i] - tr.v[i]; tr.v[i] += e * a;
      if (Math.abs(target[i] - tr.v[i]) > 1e-3 * Math.max(Math.abs(target[i]), 1e-9)) done = false; else tr.v[i] = target[i];
    }
    return done;
  }
  function loop() {
    RAF = null; var t = nowS(), keep = [];
    LIVE.forEach(function (L) {
      if (!L.el.isConnected || L.tr.el !== L.el) return; // sostituito da un fotogramma più recente
      var done = approach(L.tr, L.target, t);
      L.el.setAttribute('d', histD(L.f, L.tr.v, L.lo, L.hi));
      if (!done) keep.push(L);
    });
    LIVE = keep; if (LIVE.length) RAF = requestAnimationFrame(loop);
  }
  function smoothHeights(f, target, lo, hi, total) {
    var cont = f.root && f.root.parentNode, idx = f.root ? f.root._histIdx++ : 0;
    if (!TRACKS || !cont || reducedMotion() || !window.requestAnimationFrame || SA.plot.smooth === false) return null;
    var list = TRACKS.get(cont); if (!list) { list = []; TRACKS.set(cont, list); }
    var tr = list[idx], t = nowS();
    if (!tr || tr.v.length !== target.length || tr.lo !== lo || tr.hi !== hi || total < tr.total) {
      list[idx] = { v: target.slice(), t: t, lo: lo, hi: hi, total: total }; return null; // primo disegno o nuovo esperimento: valori esatti
    }
    tr.total = total;
    var done = approach(tr, target, t);
    return { tr: tr, done: done };
  }


  /* ---------- elementi con chiave che scivolano dopo un passo (motore di Simul2000) ----------
   * Solo gli elementi che il laboratorio marca con data-flow="chiave" (l'ultima stima, la retta stimata, i punti
   * dell'ultimo campione a x fissati, i centri di k-means) partono dalla posizione del fotogramma precedente con la
   * STESSA chiave e la raggiungono con easing cubico nella durata decisa dal runner (min(600, 900/velocità·1,6) ms).
   * Nessun abbinamento per posizione, nessuna dissolvenza: ciò che non ha chiave si ridisegna com'è. */
  var GEOK = { rect: ['x', 'y', 'width', 'height'], circle: ['cx', 'cy', 'r'], line: ['x1', 'y1', 'x2', 'y2'], path: ['d'], polygon: ['points'], text: ['x', 'y'] };
  var NUMK = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi, KLIVE = [], KRAF = null;
  function flowKeys(old, root) {
    var r = SA.ui && SA.ui.activeRunner, dur = (r && r.tweenDur ? r.tweenDur() : 0) || (SA.flow && SA.flow.stepDur ? SA.flow.stepDur() : 0);
    if (!dur || reducedMotion() || !window.requestAnimationFrame) return;
    var map = {}; old.querySelectorAll('[data-flow]').forEach(function (e) { map[e.getAttribute('data-flow')] = e; });
    Promise.resolve().then(function () {
      if (!root.isConnected) return;
      root.querySelectorAll('[data-flow]').forEach(function (e) {
        var o = map[e.getAttribute('data-flow')], tag = e.tagName.toLowerCase(); if (!o || o.tagName.toLowerCase() !== tag || !GEOK[tag]) return;
        GEOK[tag].forEach(function (attr) { tweenK(o, e, attr, dur); });
      });
      if (KLIVE.length && !KRAF) KRAF = requestAnimationFrame(kloop);
    });
  }
  function tweenK(o, e, attr, dur) {
    var from = o.getAttribute(attr), to = e.getAttribute(attr);
    if (from == null || to == null || from === to) return;
    var fa = from.match(NUMK), ta = to.match(NUMK);
    if (!fa || !ta || fa.length !== ta.length || from.replace(NUMK, '#') !== to.replace(NUMK, '#')) return;
    var f = fa.map(Number), tv = ta.map(Number), tpl = to.split(NUMK);
    e.setAttribute(attr, from); KLIVE.push({ el: e, attr: attr, f: f, t: tv, tpl: tpl, to: to, t0: nowS() * 1000, dur: dur });
  }
  function kloop() {
    KRAF = null; var t = nowS() * 1000, keep = [];
    KLIVE.forEach(function (k) {
      if (!k.el.isConnected) return;
      var u = Math.min(1, (t - k.t0) / k.dur);
      if (u >= 1) { k.el.setAttribute(k.attr, k.to); return; }
      var w = 1 - Math.pow(1 - u, 3), s = k.tpl[0];
      for (var i = 0; i < k.f.length; i++) s += (+(k.f[i] + (k.t[i] - k.f[i]) * w).toFixed(2)) + k.tpl[i + 1];
      k.el.setAttribute(k.attr, s); keep.push(k);
    });
    KLIVE = keep; if (KLIVE.length) KRAF = requestAnimationFrame(kloop);
  }

  function marker(parent, shape, cx, cy, s, fill, stroke) {
    var a = { fill: fill, stroke: stroke || 'none', 'stroke-width': stroke ? 1.5 : null };
    if (shape === 'circle') { a.cx = cx; a.cy = cy; a.r = s * 0.55; return svg('circle', a, parent); }
    var p;
    if (shape === 'tri') p = [[cx, cy - s * 0.7], [cx + s * 0.68, cy + s * 0.5], [cx - s * 0.68, cy + s * 0.5]];
    else p = [[cx, cy - s * 0.75], [cx + s * 0.6, cy], [cx, cy + s * 0.75], [cx - s * 0.6, cy]];
    a.points = p.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ');
    return svg('polygon', a, parent);
  }

  function path(points) {
    var d = '';
    for (var i = 0; i < points.length; i++) d += (i ? 'L' : 'M') + points[i][0].toFixed(1) + ',' + points[i][1].toFixed(1);
    return d;
  }

  /* Campione legenda: linea con tratteggio + simbolo */
  function legendSwatch(color, dash, shape) {
    var s = svg('svg', { viewBox: '0 0 26 12', 'aria-hidden': 'true' });
    svg('line', { x1: 1, x2: 25, y1: 6, y2: 6, stroke: color, 'stroke-width': 2, 'stroke-dasharray': dash }, s);
    if (shape) marker(s, shape, 13, 6, 8, color);
    return s;
  }

  /* Istogramma a gradini come densità: counts su [lo, hi] diviso in counts.length classi */
  function hist(f, counts, lo, hi, total, color, opts) {
    opts = opts || {};
    if (!total) return null;
    var k = counts.length, bw = (hi - lo) / k, target = new Array(k);
    for (var i = 0; i < k; i++) target[i] = counts[i] / (total * bw);
    var sm = opts.smooth === false ? null : smoothHeights(f, target, lo, hi, total);
    var el = svg('path', { d: histD(f, sm ? sm.tr.v : target, lo, hi), fill: color, 'fill-opacity': opts.opacity || 0.16,
      stroke: color, 'stroke-opacity': opts.strokeOpacity == null ? null : opts.strokeOpacity, 'stroke-width': 1, 'stroke-dasharray': opts.dash || null }, f.g);
    if (sm) { sm.tr.el = el; if (!sm.done) { LIVE.push({ el: el, tr: sm.tr, target: target, f: f, lo: lo, hi: hi }); if (!RAF) RAF = requestAnimationFrame(loop); } }
    return el;
  }
  /* Curva y = fn(x) su [lo, hi], tagliata al bordo superiore */
  function curve(f, fn, lo, hi, attrs, n) {
    n = n || 240; var pts = [];
    for (var i = 0; i <= n; i++) { var x = lo + (hi - lo) * i / n, v = fn(x); if (isFinite(v)) pts.push([f.x(x), Math.min(f.y(f.y.domain[0]), Math.max(f.m.t, f.y(v)))]); }
    var a = { d: path(pts), fill: 'none', 'stroke-width': 2.2, 'stroke-linejoin': 'round' };
    for (var k in attrs) a[k] = attrs[k];
    return svg('path', a, f.g);
  }
  /* Molti punti in un solo tracciato: segmenti di lunghezza zero con estremità rotonde (rendering molto più leggero) */
  function dots(parent, points, r, color, opacity) {
    var d = '';
    for (var i = 0; i < points.length; i++) d += 'M' + points[i][0].toFixed(1) + ' ' + points[i][1].toFixed(1) + 'h0';
    return svg('path', { d: d, stroke: color, 'stroke-width': 2 * r, 'stroke-linecap': 'round', 'stroke-opacity': opacity == null ? 1 : opacity, fill: 'none' }, parent);
  }
  function text(parent, x, y, txt, attrs) {
    var a = { x: x, y: y }; for (var k in attrs) a[k] = attrs[k];
    var e = svg('text', a, parent); e.textContent = SA.i18n && SA.i18n.isEnglish() ? SA.i18n.display(String(txt)) : txt; return e;
  }

  return { animating: function () { return LIVE.length + KLIVE.length; }, hist: hist, curve: curve, text: text, dots: dots, svg: svg, scale: scale, ticks: ticks, frame: frame, marker: marker, path: path, legendSwatch: legendSwatch };
})();
