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
  function frame(container, o) {
    var t = SA.theme(), W = o.W || 720, H = o.H || 300, m = o.m || { t: 16, r: 16, b: 42, l: 48 };
    // Macrofase A: il nuovo svg sostituisce il vecchio in un'unica operazione (niente contenitore vuoto
    // tra un frame e l'altro, quindi niente salti di layout o di scorrimento).
    var old = container.childNodes.length === 1 && container.firstChild.nodeName.toLowerCase() === 'svg' ? container.firstChild : null;
    if (!old) container.innerHTML = '';
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.label || '',
      'font-family': t.sans, 'font-size': 13, xmlns: NS });
    if (old) container.replaceChild(root, old); else container.appendChild(root);
    // il laboratorio disegna in modo sincrono; il raccordo con il fotogramma precedente parte subito dopo
    if (old && o.morph !== false) schedule(old, root);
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
    var g = svg('g', null, root);
    return { root: root, g: g, x: x, y: y, W: W, H: H, m: m, t: t };
  }


  /* ---------- Macrofase A · transizioni continue tra fotogrammi (stato statistico → vista → disegno) ----------
   * Il laboratorio disegna lo stato ESATTO in un nuovo svg; qui ogni elemento del nuovo svg che corrisponde (per
   * posizione e tipo) a uno del vecchio parte dai valori geometrici mostrati un attimo prima e li raggiunge in
   * ~200 ms con rientro esponenziale: istogrammi che crescono, curve e rette che scivolano, assi che si
   * riadattano. I nuovi elementi compaiono in dissolvenza (nuovo campione, nuovo intervallo). Solo grafica:
   * numeri, testi, seed e ordine dei campioni non cambiano; il valore finale disegnato è sempre quello esatto.
   * Disattivato con prefers-reduced-motion, durante il trascinamento diretto (puntatore premuto) e con o.morph = false. */
  var GEO = { rect: ['x', 'y', 'width', 'height'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'],
    text: ['x', 'y'], path: ['d'], polygon: ['points'], polyline: ['points'] };
  var NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi, M = { ms: 200, active: [], raf: null, pointer: false, queue: [] };
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', function () { M.pointer = true; }, true);
    ['pointerup', 'pointercancel'].forEach(function (ev) { document.addEventListener(ev, function () { M.pointer = false; }, true); });
  }
  function reduced() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function schedule(oldRoot, newRoot) {
    if (SA.plot.smooth === false || M.pointer || reduced() || !window.requestAnimationFrame) return;
    M.queue.push([oldRoot, newRoot]);
    if (M.queue.length === 1) Promise.resolve().then(flush);
  }
  function flush() {
    var q = M.queue; M.queue = [];
    q.forEach(function (p) { if (p[1].isConnected) morph(p[0], p[1]); });
    M.active = M.active.filter(function (e) { return e.el.isConnected; });
    if (M.active.length && !M.raf) M.raf = requestAnimationFrame(tick);
  }
  function morph(a, b) {
    if (a.getAttribute('viewBox') !== b.getAttribute('viewBox')) return;
    var budget = { n: 0, fade: 0 }; pair(a, b, budget);
  }
  function pair(a, b, budget) {
    var ca = a.children, cb = b.children, n = Math.min(ca.length, cb.length), i;
    for (i = 0; i < n; i++) {
      var x = ca[i], y = cb[i], tag = y.tagName.toLowerCase();
      if (x.tagName.toLowerCase() !== tag || ++budget.n > 5000) break;
      var attrs = GEO[tag]; if (attrs) for (var k = 0; k < attrs.length; k++) tween(x, y, attrs[k]);
      if (y.children.length && x.children.length && tag !== 'text') pair(x, y, budget);
    }
    for (; i < cb.length && budget.fade < 60; i++, budget.fade++) fadeIn(cb[i]);
  }
  function tween(x, y, attr) {
    var from = x.getAttribute(attr), to = y.getAttribute(attr);
    if (from == null || to == null || from === to) return;
    var fa = from.match(NUM), ta = to.match(NUM);
    if (!fa || !ta || ta.length > 6000) return;
    if (attr === 'd' && ta.length > fa.length && fa.length >= 2 && (ta.length - fa.length) % 2 === 0) {
      // tracciato che si allunga (traiettorie, serie): i nuovi punti nascono dall'ultimo punto già disegnato
      var ft = from.replace(NUM, '#'), tt = to.replace(NUM, '#');
      if (tt.indexOf(ft.replace(/Z\s*$/i, '')) !== 0) return;
      var lx = fa[fa.length - 2], ly = fa[fa.length - 1];
      while (fa.length < ta.length) fa.push(lx, ly);
    }
    if (fa.length !== ta.length) return;
    if ((attr === 'd' || attr === 'points') && fa.length === from.match(NUM).length && from.replace(NUM, '#') !== to.replace(NUM, '#')) return;
    var f = fa.map(Number), tv = ta.map(Number), tpl = to.split(NUM);
    for (var i = 0; i < f.length; i++) if (!isFinite(f[i]) || !isFinite(tv[i])) return;
    var e = { el: y, attr: attr, f: f, t: tv, tpl: tpl, to: to, t0: now() };
    y.setAttribute(attr, build(e, 0)); M.active.push(e);
  }
  function build(e, k) { var s = e.tpl[0]; for (var i = 0; i < e.f.length; i++) s += (+(e.f[i] + (e.t[i] - e.f[i]) * k).toFixed(2)) + e.tpl[i + 1]; return s; }
  function fadeIn(el) { if (el.animate && /^(circle|rect|line|path|polygon)$/i.test(el.tagName)) { try { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); } catch (err) {} } }
  function tick() {
    M.raf = null; var t = now(), keep = [];
    for (var i = 0; i < M.active.length; i++) {
      var e = M.active[i]; if (!e.el.isConnected) continue;
      var k = Math.min(1, (t - e.t0) / M.ms);
      if (k >= 1) e.el.setAttribute(e.attr, e.to); else { e.el.setAttribute(e.attr, build(e, 1 - Math.pow(1 - k, 3))); keep.push(e); }
    }
    M.active = keep; if (keep.length) M.raf = requestAnimationFrame(tick);
  }
  /* Molti punti (> 3000): disegno su canvas inserito come immagine nello svg; assi ed etichette restano svg */
  function rasterDots(parent, points, r, color, opacity) {
    var root = parent.ownerSVGElement || parent, vb = (root.getAttribute('viewBox') || '').split(/\s+/).map(Number);
    if (vb.length !== 4 || typeof document === 'undefined') return null;
    var c = document.createElement('canvas'), sc = Math.min(2, window.devicePixelRatio || 1) * 1.5, ctx = c.getContext && c.getContext('2d');
    if (!ctx || !c.toDataURL) return null;
    c.width = Math.round(vb[2] * sc); c.height = Math.round(vb[3] * sc);
    ctx.scale(sc, sc); ctx.translate(-vb[0], -vb[1]); ctx.fillStyle = color; ctx.globalAlpha = opacity == null ? 1 : opacity;
    for (var i = 0; i < points.length; i++) { ctx.beginPath(); ctx.arc(points[i][0], points[i][1], r, 0, 6.2832); ctx.fill(); }
    var url; try { url = c.toDataURL('image/png'); } catch (err) { return null; }
    return svg('image', { href: url, x: vb[0], y: vb[1], width: vb[2], height: vb[3], preserveAspectRatio: 'none', 'aria-hidden': 'true' }, parent);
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
    var k = counts.length, bw = (hi - lo) / k, yb = f.y(0), d = 'M' + f.x(lo).toFixed(1) + ',' + yb.toFixed(1);
    for (var i = 0; i < k; i++) {
      var h = Math.max(f.m.t, f.y(counts[i] / (total * bw)));
      d += 'L' + f.x(lo + i * bw).toFixed(1) + ',' + h.toFixed(1) + 'L' + f.x(lo + (i + 1) * bw).toFixed(1) + ',' + h.toFixed(1);
    }
    return svg('path', { d: d + 'L' + f.x(hi).toFixed(1) + ',' + yb.toFixed(1) + 'Z', fill: color, 'fill-opacity': opts.opacity || 0.16,
      stroke: color, 'stroke-width': 1, 'stroke-dasharray': opts.dash || null }, f.g);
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
    if (points.length > 3000) { var im = rasterDots(parent, points, r, color, opacity); if (im) return im; }
    var d = '';
    for (var i = 0; i < points.length; i++) d += 'M' + points[i][0].toFixed(1) + ' ' + points[i][1].toFixed(1) + 'h0';
    return svg('path', { d: d, stroke: color, 'stroke-width': 2 * r, 'stroke-linecap': 'round', 'stroke-opacity': opacity == null ? 1 : opacity, fill: 'none' }, parent);
  }
  function text(parent, x, y, txt, attrs) {
    var a = { x: x, y: y }; for (var k in attrs) a[k] = attrs[k];
    var e = svg('text', a, parent); e.textContent = SA.i18n && SA.i18n.isEnglish() ? SA.i18n.display(String(txt)) : txt; return e;
  }

  return { morphing: function () { return M.active.length; }, hist: hist, curve: curve, text: text, dots: dots, svg: svg, scale: scale, ticks: ticks, frame: frame, marker: marker, path: path, legendSwatch: legendSwatch };
})();
