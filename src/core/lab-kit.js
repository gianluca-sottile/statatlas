/* StatAtlas · core/lab-kit.js — struttura comune dei laboratori introdotti con la 3.0.
 * Costruisce le sei tappe (Domanda, La tua previsione, Esperimento, Teoria e simulazione a confronto, Interpretazione,
 * Riproduci in R) con lo stesso aspetto degli altri laboratori. Nessun calcolo statistico: solo interfaccia.
 * t(it, en) sceglie il testo nella lingua corrente; le etichette dei comandi restano in italiano nel codice e sono
 * tradotte dal glossario, così le tracce delle sfide non dipendono dalla lingua. */
var SA = window.SA || (window.SA = {});
SA.labKit = (function () {
  function el() { return SA.ui.el.apply(null, arguments); }
  function t(it, en) { return SA.i18n && SA.i18n.isEnglish() ? en : it; }
  function seed(v) { return Math.max(1, Math.floor(+v || 1)); }

  /* comandi. «state» è una funzione: ogni riavvio crea un nuovo stato, quindi lo si legge al momento della modifica */
  function select(label, state, key, vals, onchange, names, disabled) {
    return el('label.field', el('span', label), el('select', { disabled: !!disabled, onchange: function () {
      state()[key] = isNaN(+this.value) ? this.value : +this.value; onchange();
    } }, vals.map(function (v, i) { return el('option', { value: v, selected: v === state()[key] }, names ? names[i] : String(v)); })));
  }
  function seedField(state, onchange) {
    return el('label.field', el('span', 'Seed'), el('input', { type: 'number', value: state().seed, min: 1, onchange: function () { state().seed = seed(this.value); onchange(); } }));
  }
  function pair() { return el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, Array.prototype.slice.call(arguments)); }

  /* previsione facoltativa: opts = [[valore, testo]…]; feedback(valore) restituisce {ok, text} */
  function predict(box, o) {
    box.innerHTML = '';
    var name = 'p-' + o.id + '-' + Date.now(), fb = el('div.feedback', { role: 'status', hidden: true });
    function update() {
      var v = o.get(); if (!v) { fb.hidden = true; return; }
      var r = o.feedback(v); fb.hidden = false; fb.textContent = (r.ok ? '✓ ' : '✗ ') + r.text;
    }
    box.append(el('p.prose', o.question), el('div.choices', { role: 'radiogroup' }, o.options.map(function (q, i) {
      return el('div.choice', el('input', { type: 'radio', name: name, id: name + i, value: q[0], checked: o.get() === q[0],
        onchange: function () { o.set(this.value); update(); } }), el('label', { for: name + i }, q[1]));
    })), fb);
    update(); return update;
  }

  /* riga di tabella; status: exact, asym, approx, mc, none */
  function row(cells, status) { return el('tr', cells.map(function (c) { return el('td', c); }), el('td', status ? SA.ui.badge(status) : '')); }
  function kpi(value, text, small) { return el('div.kpi', el('b', small ? { style: 'font-size:1.15rem' } : null, value), el('span', text)); }
  function swatch(color, dash, shape, text) { return el('span', SA.plot.legendSwatch(color, dash, shape), text); }
  function block(color, text, opacity) {
    return el('span', el('i', { style: 'display:inline-block;width:12px;height:12px;border-radius:2px;background:' + color + ';opacity:' + (opacity == null ? 1 : opacity) }), ' ' + text);
  }
  function legend(box, items) { box.innerHTML = ''; items.forEach(function (i) { box.appendChild(i); }); }

  function mount(page, info, o) {
    var S = SA.ui.step, r = { fig: [], leg: [], card: [] };
    function openT(l) { SA.ui.openDrawer(o.title, o.theory, l); }
    page.appendChild(el('header.lab-head', el('div', el('div.kicker', info.part.part + ' · ' + info.part.title + ' · Laboratorio ' + info.lab.num),
      el('h1', info.lab.title), el('p.lede', o.lede)), SA.ui.button('Approfondisci', { icon: 'book', onclick: function () { openT(); } })));
    var s1 = S('1', 'Domanda'); s1.body.appendChild(el('p.question', o.question));
    var s2 = S('2', 'La tua previsione'); r.pred = el('div'); s2.body.appendChild(r.pred);
    var s3 = S('3', 'Esperimento', o.experiment); r.ctrl = el('div.panel.controls');
    var figs = el('div.figure');
    o.figures.forEach(function (title) {
      var f = el('div'), l = el('div.legend'), c = el('div.fig', el('div.fig-title', el('h3', title), l), f);
      r.fig.push(f); r.leg.push(l); r.card.push(c); figs.appendChild(c);
    });
    figs.appendChild(el('div.toolbar', o.csv.map(function (c) {
      return SA.ui.button(c[0], { icon: 'download', cls: 'btn-ghost', onclick: function () { SA.ui.download(c[1](), SA.ui.csv(c[2]()), 'text/csv'); } });
    }), SA.ui.button('Figura PNG', { icon: 'download', cls: 'btn-ghost', onclick: function () {
      var p = o.png(); SA.ui.exportPNG(r.fig.map(function (f) { return f.querySelector('svg'); }).filter(Boolean), p[0], [p[1], p[2]]);
    } })));
    s3.body.appendChild(el('div.lab-grid', r.ctrl, figs));
    var s4 = S('4', 'Teoria e simulazione a confronto'); r.tbody = el('tbody'); r.kpi = el('div.kpis');
    s4.body.append(el('div.tbl-wrap', el('table.tv', el('thead', el('tr', o.columns.map(function (c) { return el('th', c); }))), r.tbody)), r.kpi);
    if (o.extra) s4.body.appendChild(o.extra);
    var s5 = S('5', 'Interpretazione'); r.interp = el('div.prose');
    s5.body.append(r.interp, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), ' ' + o.deeper)));
    var s6 = S('6', 'Riproduci in R', o.rTitle); r.code = SA.ui.codeBlock(o.codeR, o.rFile);
    s6.body.append(el('p.prose', o.rNote), r.code);
    page.append(s1, s2, s3, s4, s5, s6);
    return r;
  }
  var R_THEME = ['theme_statatlas <- function(base_size = 12) {', '  theme_minimal(base_size = base_size, base_family = "serif") +',
    '    theme(panel.grid.minor = element_blank(), legend.position = "top",', '          plot.background = element_rect(fill = "#FAF8F3", colour = NA))', '}', ''];
  function rHead(num, title) {
    var bar = '# ───────────────────────────────────────────────────────────────';
    return [bar, '# StatAtlas · Lab ' + num + ' — ' + title, '# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.', bar, 'library(tidyverse)', ''];
  }
  return { t: t, select: select, seedField: seedField, pair: pair, predict: predict, row: row, kpi: kpi, swatch: swatch, block: block, legend: legend, mount: mount, R_THEME: R_THEME, rHead: rHead };
})();
