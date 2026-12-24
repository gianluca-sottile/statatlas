/* StatAtlas · core/ui.js — componenti, codice R, esportazioni, drawer */
var SA = window.SA || (window.SA = {});

SA.ui = (function () {
  /* el('div.cls#id', {attr}, children...) */
  function el(spec, attrs) {
    var m = spec.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i), tag = m[1] || 'div';
    var e = document.createElement(tag);
    (m[2].match(/[.#][\w-]+/g) || []).forEach(function (t) {
      if (t[0] === '.') e.classList.add(t.slice(1)); else e.id = t.slice(1);
    });
    var kids = Array.prototype.slice.call(arguments, 2);
    if (attrs && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'html') e.innerHTML = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    (function add(list) {
      list.forEach(function (c) {
        if (c == null || c === false) return;
        if (Array.isArray(c)) add(c);
        else e.appendChild(c.nodeType ? c : document.createTextNode(SA.i18n && SA.i18n.isEnglish() ? SA.i18n.display(String(c)) : String(c)));
      });
    })(kids);
    return e;
  }

  var ICONS = {
    play: '<path d="M5 3l8 5-8 5z" fill="currentColor"/>',
    pause: '<path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/>',
    step: '<path d="M3 3l7 5-7 5zM11 3h2v10h-2z" fill="currentColor"/>',
    reset: '<path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5V5h2.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
    fast: '<path d="M2 3l6 5-6 5zM8 3l6 5-6 5z" fill="currentColor"/>',
    copy: '<rect x="5" y="5" width="8" height="9" rx="1.5" stroke="currentColor" fill="none" stroke-width="1.4"/><path d="M3 11V3.5A1.5 1.5 0 0 1 4.5 2H10" stroke="currentColor" fill="none" stroke-width="1.4"/>',
    download: '<path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M3 13h10" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round"/>',
    book: '<path d="M2 3.5C4 2.5 6 2.5 8 4c2-1.5 4-1.5 6-.5V13c-2-1-4-1-6 .5C6 12 4 12 2 13z" stroke="currentColor" fill="none" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 4v9.5" stroke="currentColor" stroke-width="1.4"/>',
    sun: '<circle cx="8" cy="8" r="3" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    moon: '<path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z" stroke="currentColor" fill="none" stroke-width="1.5" stroke-linejoin="round"/>',
    menu: '<path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    close: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
  };
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name]; return s;
  }
  function button(label, opts) {
    opts = opts || {};
    var b = el('button.btn' + (opts.cls ? '.' + opts.cls.split(' ').join('.') : ''),
      { type: 'button', title: opts.title || null, 'aria-label': opts.aria || null, onclick: opts.onclick || null });
    if (opts.icon) b.appendChild(icon(opts.icon));
    if (label) b.appendChild(document.createTextNode(label));
    return b;
  }

  function toast(msg) {
    var t = document.querySelector('.toast') || document.body.appendChild(el('div.toast', { role: 'status' }));
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  function download(name, content, type) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    var a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function copy(text) {
    var done = function () { toast('Codice copiato'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done);
    else {
      var ta = el('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text;
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
    }
  }

  /* Evidenziazione R minimale */
  function highlightR(src) {
    var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var re = /(#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(\d+(?:\.\d+)?(?:e[+-]?\d+)?L?)\b|\b(function|if|else|for|in|while|return|break|next|TRUE|FALSE|NULL|NA|Inf|library)\b|([A-Za-z_.][\w.]*)(?=\()/g;
    var out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      var cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'k' : 'f';
      out += '<span class="tok-' + cls + '">' + esc(m[0]) + '</span>';
      last = re.lastIndex;
    }
    return out + esc(src.slice(last));
  }
  function codeBlock(getCode, filename) {
    function safeCode() {
      var code = getCode();
      // Un solo punto di normalizzazione per visualizzazione, copia e download.
      code = SA.rCode ? SA.rCode.wrap(code) : code;
      return SA.i18n && SA.i18n.translateRComments ? SA.i18n.translateRComments(code, SA.currentLab) : code;
    }
    var pre = el('pre', { tabindex: '0', 'aria-label': 'Codice R' });
    var box = el('div.code',
      el('div.code-bar', el('span', 'R · tidyverse'),
        el('div.toolbar',
          button('Copia', { icon: 'copy', cls: 'btn-ghost', onclick: function () { copy(safeCode()); } }),
          button('Scarica .R', { icon: 'download', cls: 'btn-ghost', onclick: function () { download(filename, safeCode()); } }))),
      pre);
    box.refresh = function () { pre.innerHTML = highlightR(safeCode()); };
    box.refresh();
    return box;
  }

  /* Esporta grafici SVG e Canvas in un PNG unico, con intestazione. */
  function exportPNG(svgs, filename, header) {
    var t = SA.theme(), scale = 2, W = 0, H = 0, pad = 24, headH = header ? 54 : 0;
    var dims = svgs.map(function (s) {
      if (!s) throw new Error('Grafico non disponibile per esportazione');
      var vb = s.tagName.toLowerCase() === 'canvas' ? { width: +(s.dataset.exportWidth || s.width), height: +(s.dataset.exportHeight || s.height) } : s.viewBox.baseVal;
      W = Math.max(W, vb.width); H += vb.height + 12; return vb;
    });
    var cv = document.createElement('canvas');
    cv.width = (W + 2 * pad) * scale; cv.height = (H + headH + 2 * pad) * scale;
    var ctx = cv.getContext('2d'); ctx.scale(scale, scale);
    ctx.fillStyle = t.card || '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    if (header) {
      ctx.fillStyle = t.ink; ctx.font = '600 17px ' + t.serif; ctx.fillText(header[0], pad, pad + 14);
      ctx.fillStyle = t.ink_3; ctx.font = '12px ' + t.sans; ctx.fillText(header[1] || '', pad, pad + 34);
    }
    var y = pad + headH, i = 0;
    (function next() {
      if (i >= svgs.length) { cv.toBlob(function (b) { download(filename, b); toast('Figura esportata'); }); return; }
      var s = svgs[i], vb = dims[i];
      if (s.tagName.toLowerCase() === 'canvas') { ctx.drawImage(s, pad, y, vb.width, vb.height); y += vb.height + 12; i++; next(); return; }
      var img = new Image();
      var xml = new XMLSerializer().serializeToString(s);
      img.onload = function () { ctx.drawImage(img, pad, y, vb.width, vb.height); y += vb.height + 12; i++; next(); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    })();
  }

  function csv(rows) {
    return rows.map(function (r) {
      return r.map(function (v) { return typeof v === 'number' ? (isFinite(v) ? +v.toPrecision(15) : String(v)) : '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n') + '\n';
  }

  /* Drawer "Approfondisci" con due livelli */
  var drawer, drawerBody, drawerTitle, backdrop, lastFocus, levels, currentLevel = 'base';
  function initDrawer() {
    drawerTitle = el('h2', { id: 'drawer-title', style: 'margin:0;font-size:1.2rem' });
    levels = el('div.seg.seg-tabs', { role: 'group', 'aria-label': 'Sezione' },
      [['base', 'Essenziale'], ['adv', 'Avanzato'], ['ex', 'Esercizi'], ['ref', 'Bibliografia']].map(function (l, i) {
        return el('button', { type: 'button', 'data-level': l[0], 'aria-pressed': String(!i) }, l[1]);
      }));
    levels.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      currentLevel = b.dataset.level; renderLevel();
    });
    drawerBody = el('div.drawer-body');
    drawer = el('aside.drawer', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'drawer-title', 'aria-hidden': 'true' },
      el('div.drawer-head', el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px' },
        el('div', el('div.step-label', 'Approfondisci'), drawerTitle),
        button('', { icon: 'close', cls: 'btn-ghost btn-icon', aria: 'Chiudi', onclick: closeDrawer })), levels),
      drawerBody);
    backdrop = el('div.drawer-backdrop', { onclick: closeDrawer });
    drawer.setAttribute('inert', '');
    document.body.append(drawer, backdrop);
    document.addEventListener('keydown', function (e) {
      if (!drawer.classList.contains('open')) return;
      if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
      if (e.key !== 'Tab') return;
      var focusable = Array.prototype.filter.call(drawer.querySelectorAll('button, a[href], input, select, textarea, [tabindex]'), function (node) {
        return !node.disabled && node.getAttribute('tabindex') !== '-1' && node.getClientRects().length > 0;
      });
      if (!focusable.length) return;
      var first=focusable[0], last=focusable[focusable.length-1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  var content = null;
  /* Contenuti estesi da SA.content[lab corrente]: si aggiungono a quelli propri del laboratorio */
  function extended(level) {
    var c = SA.content && SA.content[SA.currentLab], d = SA.pedagogy && SA.pedagogy[SA.currentLab], box = el('div');
    if (SA.i18n && SA.i18n.isEnglish()) return SA.i18n.englishExtended(SA.currentLab, level, el);
    if (level === 'base') {
      if (c) box.appendChild(el('div.objectives', el('div.step-label', 'Obiettivi di apprendimento'), el('ul', c.obiettivi.map(function (o) { return el('li', o); }))));
      box.appendChild(content.base());
      if (d && d.essenziale) box.appendChild(el('section.prose.pedagogy-extension', { html: '<h2 class="pedagogy-extension-title">Approfondimento essenziale · dal laboratorio al metodo</h2>' + d.essenziale }));
      if (c) box.append(el('div.prose', { html: '<h3>Un esempio svolto</h3><div class="box ex">' + c.esempio + '</div>' }),
        el('div.prose', el('h3', 'Errori frequenti'), el('ul.errlist', c.errori.map(function (e) { return el('li', { html: e }); }))));
    } else if (level === 'adv') {
      box.appendChild(content.adv());
      if (c) box.appendChild(el('div.prose', { html: '<h3 class="sep">Per andare oltre</h3>' + c.avanzato }));
      if (d && d.formula) box.appendChild(el('div.prose.pedagogy-equation',
        el('p.muted', 'Identità di riferimento · condizioni esplicitate sotto'), el('div.eq', { 'data-tex': d.formula }),
        d.formulaNote ? el('p.formula-note', d.formulaNote) : null));
      if (d && d.avanzato) box.appendChild(el('section.prose.pedagogy-extension', { html: '<h2 class="pedagogy-extension-title">Approfondimento avanzato · ipotesi, derivazioni e limiti</h2>' + d.avanzato }));
    } else if (level === 'ex') {
      if (!c) return el('p.muted', 'Esercizi in preparazione.');
      box.appendChild(el('p.muted', 'Prova a risolvere ciascun esercizio prima di aprire la soluzione. Molti si verificano direttamente nel laboratorio.'));
      c.esercizi.forEach(function (q, i) {
        box.appendChild(el('div.exercise', el('div.ex-num', String(i + 1)), el('div', el('p', { html: q[0] }),
          el('details', el('summary', 'Mostra la soluzione'), el('p', { html: q[1] })))));
      });
    } else {
      if (!c) return el('p.muted', 'Bibliografia in preparazione.');
      box.append(el('p.muted', 'Testi e articoli per approfondire i temi del laboratorio.'), el('ol.refs', c.riferimenti.map(function (r) { return el('li', r); })));
    }
    return box;
  }
  /* Formato delle schede: riquadri con intestazione (def, thm, ex, nota), formule composte e numerate,
   * indice interno quando la scheda ha almeno quattro sezioni. */
  var BOX = { def: 'Definizione', thm: 'Risultato', ex: 'Esempio', nota: 'Nota' };
  function decorate(box) {
    box.querySelectorAll('.box').forEach(function (b) {
      if (b.querySelector(':scope > .box-t')) return;
      var kind = Object.keys(BOX).filter(function (k) { return b.classList.contains(k); })[0];
      var t = b.getAttribute('data-title') || (kind ? BOX[kind] : null); if (t) b.insertBefore(el('span.box-t', t), b.firstChild);
    });
    if (SA.math) SA.math.typeset(box);
    var hs = box.querySelectorAll('h3');
    if (hs.length >= 4) {
      var toc = el('nav.sheet-toc', { 'aria-label': 'Indice della scheda' }, el('span.box-t', 'In questa scheda'), el('ol', Array.prototype.map.call(hs, function (h) {
        return el('li', el('button', { type: 'button', onclick: function () { h.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, h.textContent));
      })));
      var first = box.querySelector('.objectives'); if (first) first.parentNode.insertBefore(toc, first.nextSibling); else box.insertBefore(toc, box.firstChild);
    }
    return box;
  }
  function renderLevel() {
    levels.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.level === currentLevel)); });
    drawerBody.innerHTML = '';
    drawerBody.appendChild(decorate(extended(currentLevel)));
    if (SA.i18n && SA.i18n.isEnglish()) SA.i18n.localizeSurface(drawerBody);
    drawerBody.scrollTop = 0;
  }
  function openDrawer(title, c, level) {
    if (!drawer) initDrawer();
    content = c; currentLevel = level || 'base';
    drawerTitle.textContent = (SA.i18n && SA.i18n.isEnglish() && SA.english.labs[SA.currentLab]) ? SA.english.labs[SA.currentLab].title : title;
    levels.querySelectorAll('button').forEach(function(b){var en={base:'Essentials',adv:'Advanced',ex:'Exercises',ref:'References'}, it={base:'Essenziale',adv:'Avanzato',ex:'Esercizi',ref:'Bibliografia'}; b.textContent=(SA.i18n && SA.i18n.isEnglish() ? en : it)[b.dataset.level];});
    renderLevel();
    lastFocus = document.activeElement;
    drawer.removeAttribute('inert');
    drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); backdrop.classList.add('show');
    drawer.querySelector('.drawer-head button[data-level="' + currentLevel + '"]').focus();
    if (SA.mobileTransport) SA.mobileTransport.refresh();
  }
  function closeDrawer() {
    if (!drawer || !drawer.classList.contains('open')) return;
    drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); drawer.setAttribute('inert', ''); backdrop.classList.remove('show');
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({preventScroll:true});
    if (SA.mobileTransport) SA.mobileTransport.refresh();
  }

  function badge(status) {
    var map = { exact: ['st-exact', 'esatto'], asym: ['st-asym', 'asintotico'], approx: ['st-approx', 'approssimato'], mc: ['st-mc', 'Monte Carlo'], none: ['', ''] };
    var b = map[status] || map.none;
    return el('span.badge.' + (b[0] || 'x'), b[1]);
  }

  /* Sezione numerata dell'anatomia del laboratorio */
  function step(num, label, title) {
    var body = el('div.step-body', el('div.step-label', label), title ? el('h2', title) : null);
    var sec = el('section.step', el('div.step-num', { 'aria-hidden': 'true' }, num), body);
    sec.body = body; return sec;
  }

  /* Velocita uniforme 0..100: default 20 (circa 17 passi al secondo) negli esperimenti animati.
   * Il numero e' una posizione di controllo (non un moltiplicatore del tempo):
   * 0 = 2 passi/s, 25 = 30 passi/s, 100 = 1200 passi/s nominali.
   * Interpolazione esponenziale continua, con un budget per frame per non
   * bloccare il thread UI. Dati, seed e ordine delle repliche non cambiano. */
  var SPEED_DEFAULT = 20;
  function speedRate(value) {
    var v = Math.max(0, Math.min(100, isFinite(+value) ? +value : SPEED_DEFAULT));
    return v <= 25 ? 2 * Math.pow(15, v / 25) : 30 * Math.pow(40, (v - 25) / 75);
  }

  /* 2.3 · Velocità con il modello di Simul2000 (M. Chiodi, simul_medie.html, con autorizzazione):
   * due grandezze concrete invece di un indice astratto.
   *   ups = aggiornamenti al secondo (1…60): quante volte al secondo il grafico riceve nuovi risultati;
   *   per = passi per aggiornamento: quante repliche/osservazioni/epoche entrano a ogni aggiornamento.
   * Passi al secondo = ups · per; durata stimata = ⌈passi restanti / per⌉ / ups. Al massimo 4 aggiornamenti
   * per fotogramma (come Simul2000) e nessun recupero dell'arretrato dopo una pausa della scheda.
   * Il vecchio indice 0…100 resta come proprietà derivata (run.speed) per compatibilità con i laboratori. */
  var UPS_DEFAULT = 20, UPS_MAX = 60, PER_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
  function speedIndex(rate) {
    rate = Math.max(2, Math.min(1200, +rate || 2));
    return rate <= 30 ? 25 * Math.log(rate / 2) / Math.log(15) : 25 + 75 * Math.log(rate / 30) / Math.log(40);
  }
  function fromIndex(v) {
    var rate = speedRate(v);
    if (rate <= UPS_MAX) return { ups: Math.max(1, Math.round(rate)), per: 1 };
    var per = PER_STEPS.filter(function (p) { return rate / p <= UPS_MAX; })[0] || PER_STEPS[PER_STEPS.length - 1];
    return { ups: Math.max(1, Math.min(UPS_MAX, Math.round(rate / per))), per: per };
  }
  /* passi per aggiornamento proposti: l'intero esperimento in circa 25 s a 20 aggiornamenti al secondo */
  function autoPer(total) {
    var target = (+total || 0) / (UPS_DEFAULT * 25), per = 1;
    PER_STEPS.forEach(function (p) { if (p <= target) per = p; });
    return per;
  }
  function pace(state) {
    if (!state.ups || !state.per) { var q = fromIndex(state.speed == null ? SPEED_DEFAULT : state.speed); state.ups = q.ups; state.per = q.per; }
    return state;
  }
  function stepsPerSecond(state) { pace(state); return state.ups * state.per; }
  /* Passi da eseguire in questo fotogramma; state.updates = aggiornamenti (disegni) maturati. */
  function speedBatch(state, now) {
    pace(state);
    var t = typeof now === 'number' && isFinite(now) ? now : Date.now();
    if (state.lastTick == null) {
      state.lastTick = t; state.speedCredit = 0; state.updates = 1;
      return state.per; // risposta immediata all'avvio: un aggiornamento
    }
    var dt = Math.max(0, Math.min(100, t - state.lastTick));
    state.lastTick = t;
    state.speedCredit = (state.speedCredit || 0) + state.ups * dt / 1000;
    var u = Math.min(4, Math.floor(state.speedCredit));
    state.speedCredit = u === 4 ? 0 : Math.max(0, state.speedCredit - u); // oltre il tetto l'arretrato si scarta
    state.updates = u;
    return u * state.per;
  }
  function fmtInt(v) { try { return Number(v).toLocaleString(SA.i18n && SA.i18n.isEnglish() ? 'en-GB' : 'it-IT'); } catch (e) { return String(v); } }
  function fmtDur(s, en) {
    if (!isFinite(s)) return '';
    if (s < 1) return en ? 'under 1 s' : 'meno di 1 s';
    if (s < 90) return (en ? 'about ' : 'circa ') + Math.round(s) + ' s';
    return (en ? 'about ' : 'circa ') + Math.round(s / 60) + ' min';
  }
  /* Comando di velocità alla Simul2000. state ha ups/per; info() → [fatti, totale, unità] o null. */
  function speedControl(stateOrFn, info, onChange) {
    var st = typeof stateOrFn === 'function' ? stateOrFn : function () { return stateOrFn; };
    var state = pace(st());
    var en = function () { return !!(SA.i18n && SA.i18n.isEnglish()); };
    var upsOut = el('output'), est = el('p.speed-est', { 'aria-live': 'off' });
    var upsIn = el('input', { type: 'range', min: 1, max: UPS_MAX, step: 1, value: state.ups, 'aria-label': 'Aggiornamenti al secondo',
      oninput: function () { state = st(); state.ups = +this.value; state._speedSet = true; sync(); if (onChange) onChange(); } });
    var perSel = el('select', { 'aria-label': 'Passi per aggiornamento',
      onchange: function () { state = st(); state.per = +this.value; state._speedSet = true; sync(); if (onChange) onChange(); } });
    var perLab = el('span', 'Passi per aggiornamento');
    var box = el('div.field.speed-ctl',
      el('label', el('div.field-row', el('span', 'Aggiornamenti al secondo'), upsOut), upsIn),
      el('label.speed-per', perLab, perSel), est);
    var lastOpts = '';
    function sync() {
      state = pace(st());
      var c = info ? info() : null, total = c ? +c[1] : 0, done = c ? +c[0] : 0, unit = c ? c[2] : '';
      var opts = PER_STEPS.filter(function (p) { return !total || p <= Math.max(1, total) || p === state.per; });
      if (opts.indexOf(state.per) < 0) opts.push(state.per);
      var key = opts.join(',') + '|' + state.per;
      if (key !== lastOpts) {
        perSel.innerHTML = '';
        opts.forEach(function (p) { perSel.appendChild(el('option', { value: p, selected: p === state.per }, fmtInt(p))); });
        perSel.value = String(state.per); lastOpts = key;
      }
      if (+upsIn.value !== state.ups) upsIn.value = state.ups;
      upsOut.textContent = state.ups + '/s';
      var E = en();
      perLab.textContent = E ? 'Steps per update' : unit ? 'Per aggiornamento (' + unit + ')' : 'Passi per aggiornamento';
      var left = Math.max(0, total - done), secs = Math.ceil(left / state.per) / state.ups;
      est.textContent = (E ? fmtInt(state.ups * state.per) + ' per second' : fmtInt(state.ups * state.per) + ' al secondo') +
        (total ? (left ? ' · ' + fmtDur(secs, E) + (E ? ' to the end' : ' alla fine') : '') : '');
    }
    box.sync = sync; sync();
    return box;
  }
  /* compatibilità: vecchio cursore 0…100 (non più usato nei laboratori) */
  function speedSlider(value, setSpeed) {
    var st = { speed: value };
    return speedControl(st, null, function () { setSpeed(speedIndex(st.ups * st.per)); });
  }
  /* Limita un gestore (es. pointermove) a un'esecuzione per fotogramma, con l'ultimo evento ricevuto. */
  function perFrame(fn) {
    var pending = null, raf = null;
    return function (ev) {
      pending = ev;
      if (raf != null) return;
      if (!window.requestAnimationFrame) { fn(ev); return; }
      raf = requestAnimationFrame(function () { raf = null; var e = pending; pending = null; fn(e); });
    };
  }

  /* 2.4 · alternativa da tastiera al trascinamento (WCAG 2.1.1). Il grafico riceve il focus una sola volta;
   * o = { label, count(), get(i), set(i, [x, y]), step: [dx, dy], end(), add(), remove(i), name(i, p) }.
   * Frecce: sposta (Maiusc = passo × 5) · Pag su/giù: cambia punto · Invio: aggiunge · Canc: elimina. */
  function keyPoints(box, o) {
    var i = 0, en = function () { return !!(SA.i18n && SA.i18n.isEnglish()); }, live = el('p.sr-only', { 'aria-live': 'polite' });
    var hint = el('p.key-hint', { id: 'kh-' + Math.random().toString(36).slice(2, 8) });
    var many = o.count() > 1 || o.add, dead = function () { return o.enabled && !o.enabled(); };
    hint.textContent = en()
      ? 'Keyboard: arrows move' + (many ? ' · Page Up/Down change point' : '') + (o.add ? ' · Enter adds · Delete removes' : '')
      : 'Tastiera: frecce per spostare' + (many ? ' · Pag su/giù per cambiare punto' : '') + (o.add ? ' · Invio aggiunge · Canc elimina' : '');
    box.setAttribute('tabindex', '0'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', en() ? o.labelEn || o.label : o.label); box.setAttribute('aria-describedby', hint.id);
    box.classList.add('key-points'); box.parentNode.insertBefore(hint, box.nextSibling); hint.appendChild(live);
    function say() {
      var n = o.count(); i = Math.max(0, Math.min(n - 1, i)); var p = o.get(i);
      live.textContent = (en() ? 'Point ' : 'Punto ') + (i + 1) + (en() ? ' of ' : ' di ') + n + ': ' + SA.fmt(p[0], 2) + '; ' + SA.fmt(p[1], 2);
      ring(); setTimeout(ring, 60); setTimeout(ring, 700); // anche dopo la scivolata dei punti
    }
    function ring() {
      box.querySelectorAll('.key-ring').forEach(function (e) { e.remove(); });
      if (document.activeElement !== box || dead()) return;
      var s = o.at(i), svg = box.querySelector('svg'); if (!s || !svg) return;
      // _axis: resta quando il grafico ridisegna solo i dati
      SA.plot.svg('circle', { class: 'key-ring', cx: s[0], cy: s[1], r: 15, fill: 'none', stroke: SA.theme().ink, 'stroke-width': 2.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none' }, svg)._axis = true;
    }
    box.addEventListener('focus', function () { if (box.matches && !box.matches(':focus-visible')) return; if (!dead()) say(); });
    box.addEventListener('blur', ring);
    box.addEventListener('keydown', function (e) {
      if (dead() || e.target !== box || e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key, m = e.shiftKey ? 5 : 1, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k];
      if (d) { var p = o.get(i); o.set(i, [p[0] + d[0] * m * o.step[0], p[1] + d[1] * m * o.step[1]]); }
      else if (k === 'PageDown' && many) i = (i + 1) % o.count();
      else if (k === 'PageUp' && many) i = (i + o.count() - 1) % o.count();
      else if (k === 'Enter' && o.add) { o.add(); i = o.count() - 1; }
      else if ((k === 'Delete' || k === 'Backspace') && o.remove) o.remove(i);
      else return;
      e.preventDefault(); e.stopPropagation(); say();
    });
    return { ring: ring };
  }

  /* Motore di animazione condiviso: avvia/pausa, passo, completa, ricomincia.
   * o.step() → false a esperimento concluso; o.render(full); o.reset(); o.done(); o.progress() ∈ [0,1] */
  function runner(o) {
    var r = { running: false, frame: 0, raf: null, lastTick: null, speedCredit: 0, ups: UPS_DEFAULT, per: 1 };
    // indice 0…100 derivato (compatibilità): impostarlo fissa ups/per equivalenti e disattiva la proposta automatica
    Object.defineProperty(r, 'speed', { enumerable: true,
      get: function () { return speedIndex(r.ups * r.per); },
      set: function (v) { var q = fromIndex(v); r.ups = q.ups; r.per = q.per; r._speedSet = true; if (r.speedBox) r.speedBox.sync(); } });
    function autoPace() {
      if (r._speedSet || !o.count) return;
      var c = o.count(); if (!c) return;
      r.per = autoPer(c[1]); if (r.speedBox) r.speedBox.sync();
    }
    // D: count calls through the public runner, so a checkpoint can be replayed
    // from the same seed without serialising implementation-private RNG state.
    var experimentSteps = 0;
    var bar = el('i'), counter = el('div.sim-counter', { role: 'status', 'aria-live': 'off' });
    function showProgress() {
      var p = Math.max(0, Math.min(1, o.progress() || 0));
      bar.style.width = (100 * p) + '%';
      var c = o.count ? o.count() : null;
      var terms = { 'osservazioni':'observations', 'coppie':'pairs', 'estrazioni':'draws', 'osservazioni per traiettoria':'observations per path',
        'repliche':'replications', 'intervalli':'intervals', 'valori':'values', 'alberi per metodo':'trees per method', 'alberi':'trees',
        'epoche':'epochs', 'epoche (divergenza)':'epochs (divergence)', 'avvii completati':'completed starts', 'punti classificati':'classified points',
        'permutazioni':'permutations', 'eventi':'events', 'simulazioni':'simulations' };
      var unit = c && SA.i18n && SA.i18n.isEnglish() ? (terms[c[2]] || c[2]) : c && c[2];
      counter.textContent = c ? c[0] + ' / ' + c[1] + ' ' + unit : Math.round(100 * p) + '%';
      if (r.speedBox) { var tn = now_(); if (!r.running || !r._estAt || tn - r._estAt > 250) { r._estAt = tn; r.speedBox.sync(); } }
    }
    function advance() { if (o.done()) return false; experimentSteps++; var ok = o.step(); if (ok !== false && !r.task) r.lastStepAt = now_(); return ok; }
    /* durata della scivolata degli elementi «data-flow» dopo un passo (motore di Simul2000): legata alla velocità;
     * zero con «Completa», a simulazione ferma (salvo subito dopo «un passo») e con prefers-reduced-motion */
    r.tweenDur = function () {
      if (r.task || !SA.flow) return 0;
      if (r.running) return SA.flow.duration(r.ups); // la scivolata dura quanto l'intervallo fra due aggiornamenti
      return r.lastStepAt && now_() - r.lastStepAt < 80 ? SA.flow.duration(1) : 0;
    };
    r.playBtn = button(' Avvia', { icon: 'play', cls: 'btn-primary', onclick: function () { r.set(!r.running); } });
    /* 2.4 · alcuni laboratori mostrano subito il primo campione: il pulsante dice comunque «Avvia» finché
     * l'esperimento non è andato oltre quel primo passo */
    function begun() { var c = o.count ? o.count() : null; return c && isFinite(c[0]) ? c[0] > 1 : o.progress() > 0; }
    function label() {
      r.playBtn.innerHTML = ''; r.playBtn.appendChild(icon(r.running ? 'pause' : 'play'));
      r.playBtn.appendChild(document.createTextNode(r.running ? ' Pausa' : o.done() ? ' Riavvia' : begun() ? ' Riprendi' : ' Avvia'));
      r.playBtn.setAttribute('aria-pressed', String(r.running));
      showProgress();
    }
    /* Macrofase A: i passi statistici dipendono solo dal numero di passi richiesti, non dai frame.
     * Budget di calcolo per frame (~10 ms): i passi non eseguiti restano in coda (credito) e vengono
     * recuperati nei frame successivi; il disegno avviene una sola volta per frame. Un errore non blocca
     * più la pagina in silenzio: il runner si ferma e lo dichiara. */
    function now_() { return window.performance && performance.now ? performance.now() : Date.now(); }
    function fail(err) {
      r.running = false; if (r.raf) cancelAnimationFrame(r.raf); r.raf = null; r.lastTick = null; r.speedCredit = 0;
      if (window.console) console.error('StatAtlas runner', err);
      toast((SA.i18n && SA.i18n.isEnglish() ? 'Simulation stopped by an error: ' : 'Simulazione interrotta da un errore: ') + (err && err.message || err));
      try { o.render(true); } catch (e) {}
      label();
    }
    function loop(now) {
      r.raf = null; if (!r.running) return;
      try {
        // modello di Simul2000: r.updates aggiornamenti maturati, ciascuno di r.per passi; un solo disegno per
        // fotogramma. Budget di ~10 ms: i passi non eseguiti restano in coda (al massimo 4 aggiornamenti).
        var n = speedBatch(r, now) + (r.backlog || 0); r.backlog = 0; r.frame++;
        if (n > 0) {
          var t0 = now_(), i = 0;
          for (; i < n; i++) { if (advance() === false) break; if (now_() - t0 > 10) { i++; break; } }
          if (i < n && !o.done()) r.backlog = Math.min(4 * r.per, n - i);
          o.render(false); showProgress();
        }
        if (o.done()) { r.set(false); announce(); return; }
      } catch (err) { fail(err); return; }
      if (!r.raf && r.running) r.raf = requestAnimationFrame(loop);
    }
    var live = el('p.sr-only.runner-live', { 'aria-live': 'polite' });
    function announce() { live.textContent = (SA.i18n && SA.i18n.isEnglish() ? 'Completed: ' : 'Completato: ') + experimentSteps + (SA.i18n && SA.i18n.isEnglish() ? ' steps.' : ' passi.'); }
    r.set = function (on) {
      if (r.task) return;
      if (on && o.done()) { o.reset(); experimentSteps = 0; o.render(true); } // simulazione finita: «Riavvia» ricomincia con lo stesso seed
      var wasRunning = r.running;
      r.running = !!on && !o.done();
      if (r.running && !wasRunning) { r.lastTick = null; r.speedCredit = 0; r.backlog = 0; }
      if (r.running && !r.raf) r.raf = requestAnimationFrame(loop);
      if (!r.running) {
        if (r.raf) cancelAnimationFrame(r.raf);
        r.raf = null; r.lastTick = null; r.speedCredit = 0;
        o.render(true);
      }
      label();
    };
    /* 2.4 · limita un'operazione secondaria (tabelle, testi) a una volta ogni ms millisecondi durante la corsa;
     * a simulazione ferma restituisce sempre true. I grafici invece si ridisegnano a ogni aggiornamento. */
    r._due = {};
    r.due = function (key, ms) {
      if (!r.running) return true;
      var t = now_(), last = r._due[key] || 0;
      if (t - last >= (ms || 0)) { r._due[key] = t; return true; }
      return false;
    };
    r.stepOnce = function () { if (r.task) return; r.stop(); try { advance(); o.render(true); } catch (err) { fail(err); } label(); };
    // Scheda nascosta: rAF si ferma da solo; al ritorno nessun recupero di passi
    // «invisibili». Il listener viene rimosso da destroy() quando si cambia lab.
    var visibility = function () { if (!document.hidden) { r.lastTick = null; r.speedCredit = 0; r.backlog = 0; } };
    document.addEventListener('visibilitychange', visibility);
    /* Completa: sincrono per i lab leggeri; con o.coop a fette di ~30 ms (UI-01), annullabile, con avanzamento.
     * Durante il lavoro playBtn ha data-busy = "1" (usato anche dagli smoke test). */
    function endBusy() { r.task = null; r.playBtn.removeAttribute('data-busy'); r.playBtn.disabled = false; }
    r.finish = function () {
      if (r.task) return;
      r.stop();
      if (!o.coop) { var guard = 0; while (!o.done() && advance() !== false && guard++ < 1e6); o.render(true); label(); return; }
      if (r.task) return;
      var tk = r.task = { alive: true }; r.playBtn.setAttribute('data-busy', '1'); r.playBtn.disabled = true;
      (function slice() {
        if (!tk.alive) return;
        var t0 = Date.now(), more = true;
        try {
          while (Date.now() - t0 < 30) if (o.done() || advance() === false) { more = false; break; }
          if (more && !o.done()) { o.render(false); showProgress(); setTimeout(slice, 0); }
          else { endBusy(); o.render(true); label(); announce(); }
        } catch (err) { endBusy(); fail(err); }
      })();
    };
    r.restart = function () { r.stop(); o.reset(); experimentSteps = 0; autoPace(); o.render(true); label(); };
    r.stop = function () { r.running = false; if (r.raf) cancelAnimationFrame(r.raf); r.raf = null; r.lastTick = null; r.speedCredit = 0; if (r.task) { r.task.alive = false; endBusy(); } };
    r.destroy = function () { r.stop(); document.removeEventListener('visibilitychange', visibility); };
    r.refresh = function () {
      if (o.progress() === 0) { experimentSteps = 0; autoPace(); } // lab-local parameter reset
      label();
    };
    r.experimentCheckpoint = function () {
      r.set(false); // freeze the simulation before snapshotting it
      return {steps: experimentSteps, progress: o.progress(), finished: o.done()};
    };
    r.restoreExperimentCheckpoint = function (snapshot, callback) {
      r.stop();
      var target = snapshot.steps;
      if (!Number.isSafeInteger(target) || target < 0 || target > 100000)
        return callback(Error('Invalid experiment step count'));
      o.reset(); experimentSteps = 0; o.render(true); label();
      (function slice() {
        var t0 = Date.now();
        try {
          while (experimentSteps < target && !o.done() && Date.now() - t0 < 12) {
            if (advance() === false) break;
          }
          if (experimentSteps < target) {
            if (o.done()) return callback(Error('Experiment ended before saved checkpoint'));
            return setTimeout(slice, 0);
          }
          o.render(true); label();
          if (snapshot.finished && !o.done()) return callback(Error('Finished status does not match checkpoint'));
          callback(null);
        } catch (err) { callback(err); }
      })();
    };
    SA.ui.activeRunner = r;
    r.key = function (e) {
      if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space') { e.preventDefault(); r.set(!r.running); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); r.stepOnce(); }
    };
    r.controls = function (stepTitle) {
      autoPace();
      r.speedBox = speedControl(r, o.count || null, null);
      showProgress();
      return [
        r.speedBox,
        el('div.transport', r.playBtn,
          button('', { icon: 'step', cls: 'btn-icon', aria: stepTitle || 'Un passo', title: (stepTitle || 'Un passo') + ' (→)', onclick: r.stepOnce }),
          button('', { icon: 'fast', cls: 'btn-icon', aria: 'Completa l’esperimento', title: 'Completa l’esperimento', onclick: r.finish }),
          button('', { icon: 'reset', cls: 'btn-icon', aria: 'Ricomincia', title: 'Ricomincia con lo stesso seed', onclick: r.restart })),
        counter, el('div.progress', { 'aria-hidden': 'true' }, bar), live,
        el('p.muted', { style: 'margin:0;font-size:.78rem' }, 'Tastiera: spazio avvia/pausa, → un passo.')];
    };
    return r;
  }

  /* Lavoro pesante a blocchi, cooperativo e annullabile (UI-01): esegue work(i) per i = 0…total−1
   * a fette di ~12 ms, chiama onProgress(i, total) e onDone(); restituisce {cancel()}. */
  function chunked(total, work, onProgress, onDone) {
    var i = 0, alive = true;
    function slice() {
      if (!alive) return;
      var t0 = Date.now();
      while (i < total && Date.now() - t0 < 12) work(i++);
      if (onProgress) onProgress(i, total);
      if (i < total) setTimeout(slice, 0); else if (onDone) onDone();
    }
    setTimeout(slice, 0);
    return { cancel: function () { alive = false; } };
  }

  /* Campo con slider e valore */
  function slider(label, o) {
    var out = el('output', o.format ? o.format(o.value) : String(o.value));
    var inp = el('input', { type: 'range', min: o.min, max: o.max, step: o.step, value: o.value, 'aria-label': label,
      oninput: function () { out.textContent = o.format ? o.format(+this.value) : this.value; if (o.oninput) o.oninput(+this.value); },
      onchange: function () { if (o.onchange) o.onchange(+this.value); } });
    var f = el('label.field', el('div.field-row', el('span', label), out), inp);
    f.input = inp; f.output = out; return f;
  }

  return { el: el, icon: icon, runner: runner, speedRate: speedRate, speedBatch: speedBatch, speedSlider: speedSlider,
    speedControl: speedControl, speedIndex: speedIndex, speedFromIndex: fromIndex, autoPer: autoPer, stepsPerSecond: stepsPerSecond, perFrame: perFrame, keyPoints: keyPoints, slider: slider, chunked: chunked, button: button, toast: toast, download: download, copy: copy, codeBlock: codeBlock,
    exportPNG: exportPNG, csv: csv, openDrawer: openDrawer, closeDrawer: closeDrawer, badge: badge, step: step, highlightR: highlightR,
    releaseRunner: function () { if (SA.ui.activeRunner && SA.ui.activeRunner.destroy) SA.ui.activeRunner.destroy(); SA.ui.activeRunner = null; } };
})();
