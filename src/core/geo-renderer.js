/* StatAtlas · core/geo-renderer.js — mappa vettoriale persistente (SVG) di una geografia reale.
 * La scena si costruisce UNA volta (un path per unità, bordi, etichette); gli aggiornamenti cambiano solo
 * attributi (fill, classi, linee dei vicini): nessun innerHTML a ogni fotogramma (audit 2.2, REN-01, GEO-01).
 * Interazione: clic/tocco seleziona, trascinamento sposta, rotella con Ctrl/⌘ o pizzico ingrandisce, pulsanti
 * + − ⟲; tastiera: frecce spostano, + − ingrandiscono, Esc annulla la selezione. Ricerca accessibile per nome.
 * Callback: opts.onSelect(index | null), opts.onHover(index | null). Le transizioni di colore si disattivano
 * con prefers-reduced-motion (CSS). */
var SA = window.SA || (window.SA = {});
SA.geoMap = (function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function EN() { return !!(SA.i18n && SA.i18n.isEnglish && SA.i18n.isEnglish()); }
  function t(it, en) { return EN() ? en : it; }
  function niceKm(km) { var c = [1, 2, 5, 10, 20, 25, 50, 100, 200]; for (var i = c.length - 1; i >= 0; i--) if (c[i] <= km) return c[i]; return 1; }

  function create(container, ds, opts) {
    opts = opts || {};
    // opts.shift: { indice: [dx, dy] metri } sposta isole lontane (es. Lampedusa) solo nel disegno, in un riquadro tratteggiato
    var shift = opts.shift || {}, bb = [Infinity, Infinity, -Infinity, -Infinity];
    ds.units.forEach(function (u) { var o = shift[u.index] || [0, 0]; u.rings.forEach(function (r) { r.forEach(function (q) { var x = q[0] + o[0], y = q[1] + o[1]; if (x < bb[0]) bb[0] = x; if (x > bb[2]) bb[2] = x; if (y < bb[1]) bb[1] = y; if (y > bb[3]) bb[3] = y; }); }); });
    if (opts.focus && opts.focus.length) { // vista iniziale su un sottoinsieme (es. un comune): le altre unità restano come contesto
      bb = [Infinity, Infinity, -Infinity, -Infinity];
      opts.focus.forEach(function (k) { ds.units[k].rings.forEach(function (r) { r.forEach(function (q) { bb[0] = Math.min(bb[0], q[0]); bb[2] = Math.max(bb[2], q[0]); bb[1] = Math.min(bb[1], q[1]); bb[3] = Math.max(bb[3], q[1]); }); }); });
      var fp = opts.focusPad || 0.06 * Math.max(bb[2] - bb[0], bb[3] - bb[1]); bb = [bb[0] - fp, bb[1] - fp, bb[2] + fp, bb[3] + fp];
    }
    var W = 1000, pad = 18, sx = (W - 2 * pad) / (bb[2] - bb[0]), H = Math.round((bb[3] - bb[1]) * sx + 2 * pad);
    var tx = function (x) { return pad + (x - bb[0]) * sx; }, ty = function (y) { return pad + (bb[3] - y) * sx; };
    var root = h('div', 'geo-map'), frame = h('div', 'geo-frame');
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'application', 'aria-roledescription': t('mappa interattiva', 'interactive map'),
      'aria-label': opts.label || ds.label, tabindex: 0, preserveAspectRatio: 'xMidYMid meet' });
    var gAll = svg('g', { class: 'geo-world' }, s);
    var gUnits = svg('g', { class: 'geo-units' }, gAll);
    var paths = ds.units.map(function (u) {
      return svg('path', { d: SA.geo.unitPath(u, tx, ty, shift[u.index]), class: 'geo-unit' + (opts.isActive && !opts.isActive(u.index) ? ' geo-off' : ''), 'data-i': u.index, 'fill-rule': 'evenodd' }, gUnits);
    });
    var b = SA.geo.borders(ds, tx, ty, null, shift);
    var gB = svg('g', { class: 'geo-borders', 'pointer-events': 'none' }, gAll);
    svg('path', { d: b.com, class: 'geo-b-com' }, gB); svg('path', { d: b.prov, class: 'geo-b-prov' }, gB); svg('path', { d: b.coast, class: 'geo-b-coast' }, gB);
    Object.keys(shift).forEach(function (k) { // riquadro delle unità spostate
      var u = ds.units[k], o = shift[k], x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      u.rings.forEach(function (r) { r.forEach(function (q) { x0 = Math.min(x0, tx(q[0] + o[0])); x1 = Math.max(x1, tx(q[0] + o[0])); y0 = Math.min(y0, ty(q[1] + o[1])); y1 = Math.max(y1, ty(q[1] + o[1])); }); });
      svg('rect', { x: x0 - 8, y: y0 - 8, width: x1 - x0 + 16, height: y1 - y0 + 16, class: 'geo-shift-box' }, gAll);
      var lb = svg('text', { x: x0 - 8, y: y1 + 22, class: 'geo-shift-label' }, gAll); lb.textContent = u.name + ' · ' + t('posizione spostata', 'position moved');
    });
    var gLinks = svg('g', { class: 'geo-links', 'pointer-events': 'none' }, gAll);
    var gOver = svg('g', { class: 'geo-overlay', 'pointer-events': 'none' }, gAll);
    var gSel = svg('g', { class: 'geo-sel', 'pointer-events': 'none' }, gAll);
    var selPath = svg('path', { class: 'geo-sel-outline', d: '' }, gSel);
    var hovPath = svg('path', { class: 'geo-hover-outline', d: '' }, gSel);
    var labs = [], gLabels = svg('g', { class: 'geo-labels', 'pointer-events': 'none' }, gAll);
    (opts.labels || []).forEach(function (L) {
      var u = ds.units[L.index]; if (!u) return;
      var o = shift[L.index] || [0, 0], g = svg('g', { class: 'geo-label' }, gLabels), x = tx(u.cx + o[0]), y = ty(u.cy + o[1]);
      svg('circle', { cx: x, cy: y, r: 3.2 }, g);
      // i nomi dei comuni sono nomi propri italiani: lang="it" per lettori di schermo e controlli linguistici
      var tt = svg('text', { x: x + 6, y: y - 5, lang: 'it' }, g); tt.textContent = L.text || u.name; labs.push([g.firstChild, tt, x, y]);
    });
    frame.appendChild(s);
    // scala, riquadro Italia, legenda e provenienza sono HTML/SVG sovrapposti: non si deformano con lo zoom
    var scale = h('div', 'geo-scale'), scaleBar = h('span', 'geo-scale-bar'), scaleTxt = h('span', 'geo-scale-txt');
    scale.append(scaleBar, scaleTxt);
    var tools = h('div', 'geo-tools');
    function tool(txt, aria, fn) { var bt = h('button', 'btn btn-icon geo-tool', txt); bt.type = 'button'; bt.setAttribute('aria-label', aria); bt.title = aria; bt.addEventListener('click', fn); tools.appendChild(bt); return bt; }
    tool('+', t('Ingrandisci la mappa', 'Zoom in'), function () { zoomAt(W / 2, H / 2, 1.6); });
    tool('−', t('Riduci la mappa', 'Zoom out'), function () { zoomAt(W / 2, H / 2, 1 / 1.6); });
    tool('⟲', t('Vista iniziale', 'Reset view'), function () { setView(0, 0, W, H); });
    var badge = h('div', 'geo-provenance', opts.provenance || '');
    frame.append(tools, scale, badge);
    if (ds.italy && opts.inset !== false) frame.appendChild(inset(ds));
    var legend = h('div', 'geo-legend');
    // fonte: in inglese si traduce la cornice e si lascia il titolo ufficiale Istat in italiano (lang="it")
    var credit = h('p', 'geo-credit');
    if (SA.i18n && SA.i18n.isEnglish() && /^Confini: Istat, /.test(ds.attribution || '')) {
      var m = /^Confini: Istat, (.*?), CC BY 4\.0\./.exec(ds.attribution);
      credit.appendChild(document.createTextNode('Boundaries: Istat, '));
      var off = h('span', null, m ? m[1] : ''); off.setAttribute('lang', 'it'); credit.appendChild(off);
      credit.appendChild(document.createTextNode(', CC BY 4.0. StatAtlas processing: reprojection to UTM 33N and topological simplification.'));
    } else credit.textContent = ds.attribution;
    // ricerca accessibile: alternativa alla selezione col puntatore (audit §6.3)
    var findWrap = h('label', 'geo-find'), findLbl = h('span', null, t('Cerca un comune', 'Find a municipality'));
    var find = h('input'); find.type = 'search'; find.setAttribute('list', 'geo-list-' + ds.id); find.placeholder = t('es. Enna', 'e.g. Enna');
    var dl = h('datalist'); dl.id = 'geo-list-' + ds.id;
    ds.units.slice().sort(function (a, c) { return a.name.localeCompare(c.name, 'it'); }).forEach(function (u) { var o = h('option'); o.value = u.name; dl.appendChild(o); });
    find.addEventListener('change', function () { var u = ds.units.filter(function (q) { return q.name.toLowerCase() === find.value.trim().toLowerCase(); })[0]; if (u) { select(u.index, true); focusOn(u.index); } });
    findWrap.append(findLbl, find, dl);
    var live = h('p', 'geo-live sr-only'); live.setAttribute('aria-live', 'polite');
    root.append(frame, legend, findWrap, credit, live);
    container.appendChild(root);

    // ---------- vista: viewBox ----------
    var view = { x: 0, y: 0, w: W, h: H };
    function setView(x, y, w, hh) {
      w = Math.min(W, Math.max(W / 12, w)); hh = w * H / W;
      x = Math.max(-w * 0.25, Math.min(W - w * 0.75, x)); y = Math.max(-hh * 0.25, Math.min(H - hh * 0.75, y));
      view = { x: x, y: y, w: w, h: hh };
      s.setAttribute('viewBox', [x, y, w, hh].map(function (v) { return v.toFixed(2); }).join(' '));
      s.style.setProperty('--geo-zoom', (W / w).toFixed(3));
      root.classList.toggle('geo-zoomed', w < W - 1);
      updateScale();
    }
    function zoomAt(cx, cy, f) { var w = view.w / f, hh = view.h / f; setView(cx - (cx - view.x) / f, cy - (cy - view.y) / f, w, hh); }
    function focusOn(i) { var w = Math.min(view.w, W / 3.5); setView(cX(i) - w / 2, cY(i) - w * H / W / 2, w, w * H / W); }
    function clientToView(ev) {
      var r = s.getBoundingClientRect(); if (!r.width) return [W / 2, H / 2];
      var scl = Math.max(view.w / r.width, view.h / r.height), ox = (r.width * scl - view.w) / 2, oy = (r.height * scl - view.h) / 2;
      return [view.x + (ev.clientX - r.left) * scl - ox, view.y + (ev.clientY - r.top) * scl - oy];
    }
    function updateScale() {
      var r = s.getBoundingClientRect(), pxPerUnit = r.width ? r.width / view.w : 0.72;
      var mPerPx = 1 / (sx * pxPerUnit), km = niceKm(mPerPx * 120 / 1000);
      // 2.4 · nomi e punti hanno dimensione costante in pixel: prima su telefono i nomi scendevano sotto i 5 px
      var px = 1 / pxPerUnit, fs = 11.5 * px;
      labs.forEach(function (L) {
        var w = L[1].textContent.length * fs * 0.6, end = L[2] + 6 * px + w > W - 4;
        L[0].setAttribute('r', (2.6 * px).toFixed(2)); L[1].style.fontSize = fs.toFixed(2) + 'px'; L[1].style.strokeWidth = (3 * px).toFixed(2) + 'px';
        L[1].setAttribute('text-anchor', end ? 'end' : 'start'); L[1].setAttribute('x', (L[2] + (end ? -5 : 5) * px).toFixed(2)); L[1].setAttribute('y', (L[3] - 4 * px).toFixed(2));
      });
      scaleBar.style.width = (km * 1000 / mPerPx).toFixed(0) + 'px'; scaleTxt.textContent = km + ' km';
    }
    // ---------- interazione col puntatore ----------
    var pointers = {}, drag = null, moved = false, pinch = null;
    s.addEventListener('pointerdown', function (ev) {
      pointers[ev.pointerId] = [ev.clientX, ev.clientY];
      var ids = Object.keys(pointers);
      if (ids.length === 2) { var a = pointers[ids[0]], c = pointers[ids[1]]; pinch = { d: Math.hypot(a[0] - c[0], a[1] - c[1]), view: Object.assign({}, view) }; drag = null; return; }
      drag = { x: ev.clientX, y: ev.clientY, view: Object.assign({}, view), id: ev.pointerId }; moved = false;
    });
    s.addEventListener('pointermove', function (ev) {
      if (pointers[ev.pointerId]) pointers[ev.pointerId] = [ev.clientX, ev.clientY];
      if (pinch) {
        var ids = Object.keys(pointers); if (ids.length < 2) return;
        var a = pointers[ids[0]], c = pointers[ids[1]], d = Math.hypot(a[0] - c[0], a[1] - c[1]), f = d / pinch.d;
        var mid = clientToView({ clientX: (a[0] + c[0]) / 2, clientY: (a[1] + c[1]) / 2 });
        var v = pinch.view, w = v.w / f; setView(mid[0] - (mid[0] - v.x) / f, mid[1] - (mid[1] - v.y) / f, w, w * H / W); moved = true; ev.preventDefault(); return;
      }
      if (drag && drag.id === ev.pointerId) {
        var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        if (!root.classList.contains('geo-zoomed')) return; // a vista intera il trascinamento non sposta: la pagina scorre
        moved = true; if (s.setPointerCapture) try { s.setPointerCapture(ev.pointerId); } catch (e) {}
        var r = s.getBoundingClientRect(), scl = Math.max(drag.view.w / r.width, drag.view.h / r.height);
        setView(drag.view.x - dx * scl, drag.view.y - dy * scl, drag.view.w, drag.view.h); ev.preventDefault(); return;
      }
      var p = ev.target.closest && ev.target.closest('.geo-unit'); hover(p ? +p.getAttribute('data-i') : null);
    });
    function up(ev) {
      delete pointers[ev.pointerId];
      if (pinch) { if (Object.keys(pointers).length < 2) pinch = null; return; }
      if (drag && drag.id === ev.pointerId && !moved) {
        var p = document.elementFromPoint ? document.elementFromPoint(ev.clientX, ev.clientY) : ev.target;
        p = p && p.closest ? p.closest('.geo-unit') : null;
        if (!p && ev.target.closest) p = ev.target.closest('.geo-unit');
        var ui = p ? +p.getAttribute('data-i') : null;
        if (opts.onPoint) { var vv = clientToView(ev); opts.onPoint(bb[0] + (vv[0] - pad) / sx, bb[3] - (vv[1] - pad) / sx, ui); }
        if (opts.selectable !== false) select(ui, true);
      }
      drag = null;
    }
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', function (ev) { delete pointers[ev.pointerId]; drag = null; pinch = null; });
    s.addEventListener('pointerleave', function () { hover(null); });
    s.addEventListener('wheel', function (ev) {
      if (!(ev.ctrlKey || ev.metaKey)) return; // senza Ctrl/⌘ la rotella fa scorrere la pagina
      ev.preventDefault(); var p = clientToView(ev); zoomAt(p[0], p[1], ev.deltaY < 0 ? 1.25 : 1 / 1.25);
    }, { passive: false });
    s.addEventListener('keydown', function (ev) {
      var st = view.w * 0.12;
      if (ev.key === 'ArrowLeft') setView(view.x - st, view.y, view.w, view.h);
      else if (ev.key === 'ArrowRight') setView(view.x + st, view.y, view.w, view.h);
      else if (ev.key === 'ArrowUp') setView(view.x, view.y - st, view.w, view.h);
      else if (ev.key === 'ArrowDown') setView(view.x, view.y + st, view.w, view.h);
      else if (ev.key === '+' || ev.key === '=') zoomAt(view.x + view.w / 2, view.y + view.h / 2, 1.4);
      else if (ev.key === '-') zoomAt(view.x + view.w / 2, view.y + view.h / 2, 1 / 1.4);
      else if (ev.key === 'Escape') { if (selected == null) return; select(null, true); }
      else return;
      ev.preventDefault(); ev.stopPropagation();
    });
    if (window.ResizeObserver) new ResizeObserver(updateScale).observe(frame);

    // ---------- stato visivo ----------
    var selected = null, hovered = null;
    function outline(i) { return i == null ? '' : paths[i].getAttribute('d'); }
    function select(i, fromUser) {
      selected = i == null || isNaN(i) ? null : i;
      selPath.setAttribute('d', outline(selected));
      if (fromUser && opts.onSelect) opts.onSelect(selected);
      if (selected != null) live.textContent = t('Selezionato: ', 'Selected: ') + ds.units[selected].name;
    }
    function hover(i) {
      if (i === hovered) return; hovered = i; hovPath.setAttribute('d', outline(i));
      if (opts.onHover) opts.onHover(i);
    }
    function setFills(fn) { for (var i = 0; i < paths.length; i++) { var f = fn(i); if (f) paths[i].style.fill = f; else paths[i].style.removeProperty('fill'); } }
    function setActive(fn) { for (var i = 0; i < paths.length; i++) paths[i].classList.toggle('geo-off', !fn(i)); }
    function cX(i) { return tx(ds.units[i].cx + (shift[i] ? shift[i][0] : 0)); }
    function cY(i) { return ty(ds.units[i].cy + (shift[i] ? shift[i][1] : 0)); }
    function setLinks(from, to) { // linee centroide → centroidi dei vicini
      while (gLinks.firstChild) gLinks.removeChild(gLinks.firstChild);
      if (from == null) return;
      to.forEach(function (j) { svg('line', { x1: cX(from), y1: cY(from), x2: cX(j), y2: cY(j) }, gLinks); svg('circle', { cx: cX(j), cy: cY(j), r: 3 }, gLinks); });
      svg('circle', { cx: cX(from), cy: cY(from), r: 4.5, class: 'geo-link-origin' }, gLinks);
    }
    function setMarked(set) { for (var i = 0; i < paths.length; i++) paths[i].classList.toggle('geo-marked', !!(set && set[i])); }
    function setLegend(node) { legend.innerHTML = ''; if (node) legend.appendChild(node); }
    function setProvenance(text) { badge.textContent = text; }
    setView(0, 0, W, H);
    return { root: root, svg: s, select: select, selected: function () { return selected; }, setFills: setFills, setActive: setActive, setLinks: setLinks,
      setMarked: setMarked, setLegend: setLegend, setProvenance: setProvenance, focusOn: focusOn, overlay: gOver, tx: tx, ty: ty, scale: sx, size: [W, H], resetView: function () { setView(0, 0, W, H); }, paths: paths };
  }
  /* riquadro dell'Italia: le regioni semplificate e la Sicilia evidenziata */
  function inset(ds) {
    var I = ds.italy, k = I.unit, minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    I.regions.forEach(function (r) { r.rings.forEach(function (ring) { for (var i = 0; i < ring.length; i += 2) { minx = Math.min(minx, ring[i]); maxx = Math.max(maxx, ring[i]); miny = Math.min(miny, ring[i + 1]); maxy = Math.max(maxy, ring[i + 1]); } }); });
    var w = 120, sc = w / (maxx - minx), hh = (maxy - miny) * sc;
    var box = h('div', 'geo-inset'); box.setAttribute('aria-hidden', 'true');
    var s = svg('svg', { viewBox: '0 0 ' + w + ' ' + hh.toFixed(1) }, box);
    I.regions.forEach(function (r) {
      var d = '';
      r.rings.forEach(function (ring) { for (var i = 0; i < ring.length; i += 2) d += (i ? 'L' : 'M') + ((ring[i] - minx) * sc).toFixed(1) + ',' + ((maxy - ring[i + 1]) * sc).toFixed(1); d += 'Z'; });
      svg('path', { d: d, class: r.code === 19 ? 'geo-inset-on' : 'geo-inset-off' }, s);
    });
    return box;
  }
  /* palette sequenziale a 5 classi (quantili) con colori dei token; restituisce { color(v), legend(node) } */
  function quantileScale(values, labelFmt) {
    var sorted = values.filter(isFinite).slice().sort(function (a, b) { return a - b; }), K = 5, br = [];
    for (var q = 1; q < K; q++) br.push(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length / K))]);
    function cls(v) { var c = 0; while (c < br.length && v >= br[c]) c++; return c; }
    var lg = h('div', 'geo-legend-row');
    for (var c = 0; c < K; c++) {
      var it = h('span', 'geo-legend-item'), sw = h('i', 'geo-sw geo-q' + c);
      var lo = c === 0 ? sorted[0] : br[c - 1], hi = c === K - 1 ? sorted[sorted.length - 1] : br[c];
      it.append(sw, document.createTextNode((labelFmt || String)(lo) + '–' + (labelFmt || String)(hi))); lg.appendChild(it);
    }
    return { cls: cls, breaks: br, legend: lg };
  }
  return { create: create, quantileScale: quantileScale };
})();
