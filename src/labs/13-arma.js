/* StatAtlas · Lab 13 — Serie temporali ARMA(2, 2) e ARIMA(2, 1, 2): generazione, ACF, PACF, stazionarietà.
 * Rimodellato sul modulo ARMA di Simul2000 (M. Chiodi, simul_arma.html), con autorizzazione: quattro finestre
 * affiancate disegnate dal motore canvas (core/flow.js) — serie parziale che scorre, autocorrelazioni empiriche
 * semplici e parziali con le teoriche, serie intera su strato permanente, istogramma dei valori che scivola verso
 * quello osservato. Autocovarianze aggiornate a ogni valore con somme incrementali (esatte, come acf() di R). */
(function () {
  var el, S, BURN = 200, LAGS = 20, BINS = 40;
  var PRESETS = {
    ar1: { label: 'AR(1) persistente', p1: 0.8, p2: 0, th: 0, th2: 0 },
    ar2: { label: 'AR(2) pseudo-ciclico', p1: 1.2, p2: -0.6, th: 0, th2: 0 },
    ma1: { label: 'MA(1)', p1: 0, p2: 0, th: 0.7, th2: 0 },
    ma2: { label: 'MA(2)', p1: 0, p2: 0, th: 0.5, th2: 0.4 },
    arma: { label: 'ARMA(1, 1)', p1: 0.6, p2: 0, th: -0.4, th2: 0 },
    wn: { label: 'Rumore bianco', p1: 0, p2: 0, th: 0, th2: 0 },
    unit: { label: 'Vicino a una radice unitaria', p1: 0.98, p2: 0, th: 0, th2: 0 },
    explo: { label: 'Non stazionario (φ₁ = 1,02)', p1: 1.02, p2: 0, th: 0, th2: 0 }
  };
  function stationary(p1, p2) { return p2 + p1 < 1 && p2 - p1 < 1 && Math.abs(p2) < 1; }
  function invertible(t1, t2) { return t2 + t1 > -1 && t2 - t1 > -1 && Math.abs(t2) < 1; }
  /* radici di z² − a1 z − a2: per (φ₁, φ₂) sono le reciproche delle radici AR, per (−θ₁, −θ₂) quelle MA */
  function recRoots(a1, a2) {
    if (a2 === 0) return a1 === 0 ? [] : [[a1, 0]];
    var d = a1 * a1 + 4 * a2;
    return d >= 0 ? [[(a1 + Math.sqrt(d)) / 2, 0], [(a1 - Math.sqrt(d)) / 2, 0]] : [[a1 / 2, Math.sqrt(-d) / 2], [a1 / 2, -Math.sqrt(-d) / 2]];
  }
  /* ACF teorica dai pesi ψ della rappresentazione MA(∞) */
  function theoryAcf(p1, p2, th, th2) {
    if (!stationary(p1, p2)) return null;
    var N = 4000, psi = new Float64Array(N); psi[0] = 1; psi[1] = p1 + th; psi[2] = p1 * psi[1] + p2 + th2;
    for (var j = 3; j < N; j++) psi[j] = p1 * psi[j - 1] + p2 * psi[j - 2];
    var g = [];
    for (var h = 0; h <= LAGS; h++) { var s = 0; for (j = 0; j + h < N; j++) s += psi[j] * psi[j + h]; g.push(s); }
    return { g0: g[0], rho: g.map(function (v) { return v / g[0]; }) };
  }
  /* PACF via Durbin–Levinson */
  function pacf(rho) {
    var out = [], phi = [], prev = [];
    for (var k = 1; k <= LAGS; k++) {
      var num = rho[k], den = 1;
      for (var j = 1; j < k; j++) { num -= prev[j - 1] * rho[k - j]; den -= prev[j - 1] * rho[j]; }
      var pkk = num / den; phi = [];
      for (j = 1; j < k; j++) phi.push(prev[j - 1] - pkk * prev[k - j - 1]);
      phi.push(pkk); prev = phi; out.push(pkk);
    }
    return out;
  }

  function newState(prev) {
    var s = { preset: 'ar2', p1: 1.2, p2: -0.6, th: 0, th2: 0, d: 0, T: 1000, W: 100, seed: 2026, pred: null };
    if (prev) for (var k in s) if (prev[k] !== undefined) s[k] = prev[k];
    s.rng = new SA.RRNG(s.seed); s.k = 0; s.x = new Float64Array(s.T); s.P = new Float64Array(s.T + 1);
    var x1 = 0, x2 = 0, e1 = 0, e2 = 0; // burn-in: stesse innovazioni e stessa ricorsione dello script R
    for (var t = 0; t < BURN; t++) { var e = s.rng.norm(), x = s.p1 * x1 + s.p2 * x2 + e + s.th * e1 + s.th2 * e2; x2 = x1; x1 = x; e2 = e1; e1 = e; }
    s.state = [x1, x2, e1, e2]; s.integ = 0;
    s.th0 = s.d ? null : theoryAcf(s.p1, s.p2, s.th, s.th2); s.pth = s.th0 ? pacf(s.th0.rho) : null;
    s.fixedHist = s.th0 ? new Uint32Array(BINS) : null;
    s.S1 = 0; s.S2 = 0; s.SH = new Float64Array(LAGS + 1); s.lo = Infinity; s.hi = -Infinity; s.uid = ++UID;
    return s;
  }
  var UID = 0;
  function step() {
    if (S.k >= S.T) return false;
    var st = S.state, e = S.rng.norm(), x = S.p1 * st[0] + S.p2 * st[1] + e + S.th * st[2] + S.th2 * st[3];
    S.state = [x, st[0], e, st[2]];
    if (S.d) { S.integ += x; x = S.integ; }
    var k = S.k; S.x[k] = x; S.P[k + 1] = S.P[k] + x; S.S1 += x; S.S2 += x * x;
    for (var h = 1; h <= LAGS && h <= k; h++) S.SH[h] += x * S.x[k - h]; // Σ xₜ xₜ₋ₕ aggiornata a ogni valore (Simul2000)
    if (x < S.lo) S.lo = x; if (x > S.hi) S.hi = x;
    if (S.fixedHist) {
      var sd = Math.sqrt(S.th0.g0), h0 = -4 * sd, h1 = 4 * sd;
      var bin = Math.floor((x - h0) / ((h1 - h0) / BINS));
      if (bin >= 0 && bin < BINS) S.fixedHist[bin]++;
    }
    S.k++; return true;
  }
  /* autocovarianze empiriche esatte (media e divisore n come acf() di R) dalle somme incrementali */
  function sampleAcf() {
    var n = S.k; if (n < LAGS + 5) return null;
    var m = S.S1 / n, g0 = S.S2 / n - m * m, rho = [1];
    for (var h = 1; h <= LAGS; h++) { var a = S.P[n - h], b = S.P[n] - S.P[h]; rho.push((S.SH[h] - m * (a + b) + (n - h) * m * m) / n / g0); }
    return { g0: g0, rho: rho };
  }

  /* ---------- quattro finestre su canvas (motore di Simul2000) ---------- */
  var cv = {}, L3 = null, scene = null, resizeObserver = null, histShown = null, histShownKey = '', histCache = null, fitCache = {}, yr1 = null, yr3 = null, l3drawn = 0, rootsKey = '';
  var scroll = { from: 0, target: 0, start: 0, duration: 0 };
  function scrollPosition(now) {
    if (!scroll.duration) return scroll.target;
    var u = Math.min(1, Math.max(0, (now - scroll.start) / scroll.duration));
    return scroll.from + (scroll.target - scroll.from) * u;
  }
  function fitWindow(id) {
    if (!fitCache[id]) fitCache[id] = SA.flow.fit(cv[id]);
    else fitCache[id].ctx.setTransform(fitCache[id].d, 0, 0, fitCache[id].d, 0, 0);
    return fitCache[id];
  }
  function dynamicHistogram(lo, hi) {
    var key = [S.uid, lo, hi].join('|'), width = (hi - lo) / BINS;
    if (!histCache || histCache.key !== key || histCache.used > S.k)
      histCache = { key: key, used: 0, counts: new Float64Array(BINS) };
    for (var j = histCache.used; j < S.k; j++) { var b = Math.floor((S.x[j] - lo) / width); if (b >= 0 && b < BINS) histCache.counts[b]++; }
    histCache.used = S.k;
    return histCache.counts;
  }
  function resized() { fitCache = {}; if (L3) L3.reset(); if (scene) scene.invalidate(); }
  function seriesRange(prevR) { // ARMA: ±4 deviazioni standard teoriche; ARIMA o non stazionario: si allarga soltanto
    if (S.th0) { var s = 4 * Math.sqrt(S.th0.g0); return [-s, s]; }
    if (!S.k) return [-5, 5];
    if (prevR && S.lo >= prevR[0] && S.hi <= prevR[1]) return prevR;
    var pad = Math.max(1, (S.hi - S.lo) * 0.25), want = [S.lo - pad, S.hi + pad];
    return prevR ? [Math.min(prevR[0], want[0]), Math.max(prevR[1], want[1])] : want;
  }
  function drawAll() {
    var F = SA.flow, th = SA.theme(), changing = false, i;
    // 1 · serie parziale: gli ultimi W valori che scorrono verso sinistra
    var c1 = fitWindow('w1');
    if (c1) {
      var ctx = c1.ctx, W = S.W, shownEnd = scrollPosition(F.now()), from = Math.max(0, Math.floor(shownEnd - W) - 1); ctx.clearRect(0, 0, c1.w, c1.h);
      if (shownEnd < scroll.target - 0.001) changing = true;
      if (S.th0) yr1 = seriesRange(null);
      else {
        var lo = Infinity, hi = -Infinity; for (i = from; i < S.k; i++) { if (S.x[i] < lo) lo = S.x[i]; if (S.x[i] > hi) hi = S.x[i]; }
        var pad = Math.max(1, (hi - lo) * 0.15), want = S.k ? [lo - pad, hi + pad] : [-5, 5];
        if (!yr1 || F.reduced()) yr1 = want;
        else { yr1 = [yr1[0] + (want[0] - yr1[0]) * 0.15, yr1[1] + (want[1] - yr1[1]) * 0.15]; if (Math.abs(yr1[0] - want[0]) + Math.abs(yr1[1] - want[1]) > 1e-3 * (want[1] - want[0])) changing = true; }
      }
      var A = F.axes(ctx, c1.w, c1.h, [shownEnd - W, shownEnd], yr1, { nx: 6, L: 46, B: 24 }); A.clip();
      if (S.th0) { ctx.strokeStyle = th.ink_3; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(A.L, A.Y(0)); ctx.lineTo(A.L + A.pw, A.Y(0)); ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = th.c1; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.beginPath();
      for (i = from; i < S.k; i++) { var px = A.X(i + 1), py = A.Y(S.x[i]); if (i === from) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
      if (S.k) { ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(A.X(S.k), A.Y(S.x[S.k - 1]), 3.8, 0, 6.2832); ctx.fill(); }
      ctx.restore();
      if (!S.k) { ctx.fillStyle = th.ink_3; ctx.font = '13px ' + th.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Premi ▶: la serie cresce un valore alla volta', c1.w / 2, c1.h / 2); }
    }
    // 3 · serie intera: strato permanente, si aggiungono solo i tratti nuovi
    var c3 = fitWindow('w3');
    if (c3) {
      var x3 = c3.ctx; x3.clearRect(0, 0, c3.w, c3.h);
      var nr = seriesRange(S.th0 ? null : yr3); if (!yr3 || nr[0] !== yr3[0] || nr[1] !== yr3[1]) { yr3 = nr; L3.reset(); }
      var A3 = F.axes(x3, c3.w, c3.h, [0, S.T], yr3, { nx: 6, L: 46, B: 24 });
      var key = [c3.w, c3.h, c3.d, yr3[0], yr3[1], S.uid, SA.theme._key || ''].join('|');
      if (key !== L3.key) { L3.sync(c3, key, function () { return []; }); l3drawn = 0; }
      if (l3drawn < S.k) {
        var lc = L3.cv.getContext('2d'); lc.setTransform(c3.d, 0, 0, c3.d, 0, 0); lc.save(); lc.beginPath(); lc.rect(A3.L, A3.T, A3.pw, A3.ph); lc.clip();
        lc.strokeStyle = th.c1; lc.lineWidth = S.T > 20000 ? 0.6 : 1; lc.globalAlpha = S.T > 20000 ? 0.7 : 0.9; lc.beginPath();
        var s0 = Math.max(0, l3drawn - 1);
        for (i = s0; i < S.k; i++) { var qx = A3.X(i + 1), qy = A3.Y(S.x[i]); if (i === s0) lc.moveTo(qx, qy); else lc.lineTo(qx, qy); }
        lc.stroke(); lc.restore(); l3drawn = S.k;
      }
      L3.blit(c3);
      if (S.k) { x3.fillStyle = th.accent; x3.globalAlpha = 0.14; var a0 = A3.X(Math.max(0, S.k - S.W)); x3.fillRect(a0, A3.T, Math.max(2, A3.X(S.k) - a0), A3.ph); x3.globalAlpha = 1; }
    }
    // 2 · autocorrelazioni semplici e parziali: empiriche (barre) e teoriche (tacche)
    if (!nodes.acfPair.hidden) {
      var E = sampleAcf();
      [['acf', E && E.rho.slice(1), S.th0 && S.th0.rho.slice(1), th.c1, 'semplici'], ['pacf', E && pacf(E.rho), S.pth, th.c2, 'parziali']].forEach(function (q) {
        var c = fitWindow(q[0]); if (!c) return;
        var x = c.ctx; x.clearRect(0, 0, c.w, c.h);
        var A2 = F.axes(x, c.w, c.h, [0.3, LAGS + 0.7], [-1, 1], { nx: 5, ny: 4, L: 36, B: 22 });
        x.fillStyle = th.ink_2; x.font = '600 11px ' + th.sans; x.textAlign = 'right'; x.textBaseline = 'top'; x.fillText(q[4], A2.L + A2.pw - 4, A2.T + 3);
        x.strokeStyle = th.ink_3; x.beginPath(); x.moveTo(A2.L, A2.Y(0)); x.lineTo(A2.L + A2.pw, A2.Y(0)); x.stroke();
        if (S.k > 2) { var b = 1.96 / Math.sqrt(S.k); x.setLineDash([4, 3]); x.beginPath(); x.moveTo(A2.L, A2.Y(b)); x.lineTo(A2.L + A2.pw, A2.Y(b)); x.moveTo(A2.L, A2.Y(-b)); x.lineTo(A2.L + A2.pw, A2.Y(-b)); x.stroke(); x.setLineDash([]); }
        var bw = Math.max(3, A2.pw / (LAGS + 0.4) * 0.55), hh;
        if (q[1]) { x.fillStyle = q[3]; x.globalAlpha = 0.85; for (hh = 1; hh <= LAGS; hh++) { var y0 = A2.Y(0), y1 = A2.Y(Math.max(-1, Math.min(1, q[1][hh - 1]))); x.fillRect(A2.X(hh) - bw / 2, Math.min(y0, y1), bw, Math.abs(y1 - y0)); } x.globalAlpha = 1; }
        if (q[2]) { x.strokeStyle = th.ink; x.lineWidth = 2.2; for (hh = 1; hh <= LAGS; hh++) { var ty = A2.Y(q[2][hh - 1]); x.beginPath(); x.moveTo(A2.X(hh) - bw / 2 - 3, ty); x.lineTo(A2.X(hh) + bw / 2 + 3, ty); x.stroke(); } x.lineWidth = 1; }
      });
    }
    // 4 · istogramma dei valori che scivola verso quello osservato, con la normale teorica N(0, γ(0))
    var c4 = fitWindow('w4');
    if (c4) {
      var x4 = c4.ctx; x4.clearRect(0, 0, c4.w, c4.h);
      var sd = S.th0 ? Math.sqrt(S.th0.g0) : 0, hlo = S.th0 ? -4 * sd : yr3[0], hhi = S.th0 ? 4 * sd : yr3[1], hb = (hhi - hlo) / BINS, cnt = new Float64Array(BINS);
      var visualKey = [S.uid, hlo, hhi].join('|'); if (visualKey !== histShownKey) { histShown = null; histShownKey = visualKey; }
      if (S.fixedHist) cnt.set(S.fixedHist);
      else cnt.set(dynamicHistogram(hlo, hhi));
      var dens = Array.prototype.map.call(cnt, function (c) { return S.k ? c / (S.k * hb) : 0; });
      if (!histShown || histShown.length !== BINS || F.reduced()) histShown = dens.slice();
      else for (i = 0; i < BINS; i++) { histShown[i] += (dens[i] - histShown[i]) * 0.25; if (Math.abs(dens[i] - histShown[i]) > 1e-4 * (Math.abs(dens[i]) + 1e-6)) changing = true; else histShown[i] = dens[i]; }
      var top = 1.15 * Math.max.apply(null, dens.concat([sd ? 1 / (sd * Math.sqrt(2 * Math.PI)) : 1e-9]));
      var A4 = F.axes(x4, c4.w, c4.h, [hlo, hhi], [0, top], { ny: 4, L: 46, B: 24 });
      x4.fillStyle = th.c1; x4.globalAlpha = 0.75;
      histShown.forEach(function (v, j) { if (v > 0) { var xa = A4.X(hlo + j * hb), xb = A4.X(hlo + (j + 1) * hb); x4.fillRect(xa + 0.5, A4.Y(v), Math.max(1, xb - xa - 1), A4.Y(0) - A4.Y(v)); } });
      x4.globalAlpha = 1;
      if (sd) { x4.strokeStyle = th.c_theory; x4.lineWidth = 2; x4.beginPath(); for (var jj = 0; jj <= 160; jj++) { var xv = hlo + (hhi - hlo) * jj / 160, yv = Math.exp(-xv * xv / (2 * S.th0.g0)) / (sd * Math.sqrt(2 * Math.PI)); if (jj) x4.lineTo(A4.X(xv), A4.Y(yv)); else x4.moveTo(A4.X(xv), A4.Y(yv)); } x4.stroke(); }
    }
    if (changing && scene) scene.animate(120);
    titles();
  }
  function titles() {
    var t1 = 'Serie parziale: ultimi ' + Math.min(S.k, S.W) + ' valori', t3 = 'Serie intera (' + S.k.toLocaleString('it-IT') + ' valori su ' + S.T.toLocaleString('it-IT') + ')';
    var f4 = S.th0 ? 'barre: valori osservati · curva: N(0, γ(0)) teorica' : 'processo non stazionario: nessuna distribuzione marginale teorica';
    if (nodes.t1.textContent !== t1) nodes.t1.textContent = t1;
    if (nodes.t3.textContent !== t3) nodes.t3.textContent = t3;
    if (nodes.f4.textContent !== f4) nodes.f4.textContent = f4;
  }
  function drawRoots() {
    var P = SA.plot, f = P.frame(figD, { W: 360, H: 300, x: [-1.5, 1.5], y: [-1.25, 1.25], xlabel: 'parte reale', label: 'Radici reciproche nel piano complesso', m: { t: 14, r: 10, b: 40, l: 38 }, xTicks: 6 });
    var t = f.t, g = f.g, circ = [], clampX = function (v) { return Math.max(-1.45, Math.min(1.45, v)); }, clampY = function (v) { return Math.max(-1.2, Math.min(1.2, v)); };
    for (var i = 0; i <= 120; i++) { var a = 2 * Math.PI * i / 120; circ.push([f.x(Math.cos(a)), f.y(Math.sin(a))]); }
    P.svg('path', { d: P.path(circ), fill: t.c3, 'fill-opacity': 0.06, stroke: t.ink_3 }, g);
    recRoots(S.p1, S.p2).forEach(function (r) { var out = Math.hypot(r[0], r[1]) >= 1; P.marker(g, 'tri', f.x(clampX(r[0])), f.y(clampY(r[1])), 13, out ? t.accent : t.c1); });
    recRoots(-S.th, -S.th2).forEach(function (r) { var out = Math.hypot(r[0], r[1]) >= 1; P.marker(g, 'circle', f.x(clampX(r[0])), f.y(clampY(r[1])), 12, 'none', out ? t.accent : t.c2); });
  }

  var tblBody, kpiBox, fbBox, interpBox, predBox, codeBox, figD, nodes = {};
  function updateTable() {
    var fmt = SA.fmt, b = SA.ui.badge, th = S.th0, sa = sampleAcf(), pt = S.pth, ps = sa ? pacf(sa.rho) : null;
    tblBody.innerHTML = '';
    [['Varianza γ(0)', th && th.g0, sa && sa.g0], ['ρ(1)', th && th.rho[1], sa && sa.rho[1]], ['ρ(2)', th && th.rho[2], sa && sa.rho[2]], ['ρ(5)', th && th.rho[5], sa && sa.rho[5]],
      ['Autocorrelazione parziale φ₂₂', pt && pt[1], ps && ps[1]], ['Autocorrelazione parziale φ₃₃', pt && pt[2], ps && ps[2]]].forEach(function (r) {
      tblBody.appendChild(el('tr', el('td', r[0]), el('td', th ? fmt(r[1], 4) : 'non definita'), el('td', sa ? fmt(r[2], 4) : '—'), el('td', b(th ? 'exact' : 'none'))));
    });
    var st = stationary(S.p1, S.p2), inv = invertible(S.th, S.th2);
    kpiBox.innerHTML = '';
    kpiBox.append(el('div.kpi', el('b', S.k.toLocaleString('it-IT') + ' / ' + S.T.toLocaleString('it-IT')), el('span', 'valori (dopo un burn-in di ' + BURN + ')')),
      el('div.kpi', el('b', S.d ? 'integrato' : st ? 'stazionario' : 'non stazionario'), el('span', S.d ? 'ARIMA(2, 1, 2): somma cumulata di un ARMA' : 'radici reciproche AR ' + (st ? 'dentro' : 'non tutte dentro') + ' il cerchio')),
      el('div.kpi', el('b', inv ? 'invertibile' : 'non invertibile'), el('span', 'radici reciproche MA ' + (inv ? 'dentro' : 'non tutte dentro') + ' il cerchio')));
    updateFeedback(); var key = [S.p1, S.p2, S.th, S.th2, SA.theme._key || ''].join('|'); if (key !== rootsKey) { rootsKey = key; drawRoots(); }
    if (!nodes.tabBox.hidden) acfTable();
  }
  function acfTable() {
    var E = sampleAcf(), pe = E ? pacf(E.rho) : null, rows = [el('tr', ['ritardo', 'semplice', 'teorica', 'parziale', 'teorica'].map(function (h) { return el('th', h); }))];
    for (var h = 1; h <= LAGS; h++) rows.push(el('tr', el('td', String(h)), el('td', E ? SA.fmt(E.rho[h], 4) : '—'), el('td', S.th0 ? SA.fmt(S.th0.rho[h], 4) : '—'), el('td', pe ? SA.fmt(pe[h - 1], 4) : '—'), el('td', S.pth ? SA.fmt(S.pth[h - 1], 4) : '—')));
    nodes.tabBox.innerHTML = ''; nodes.tabBox.appendChild(el('table.tv', rows));
  }
  function buildPrediction() {
    predBox.innerHTML = ''; var name = 'p13-' + Date.now();
    predBox.append(el('p.prose', 'Per un processo MA(1) l’autocorrelazione è nulla oltre il ritardo 1. Che cosa farà invece l’autocorrelazione parziale?'),
      el('div.choices', { role: 'radiogroup' }, [['cut', 'Si annulla anch’essa dopo il ritardo 1'], ['decay', 'Decresce gradualmente, senza annullarsi'], ['const', 'Resta costante']].map(function (o, i) {
        return el('div.choice', el('input', { type: 'radio', name: name, id: name + i, value: o[0], checked: S.pred === o[0], onchange: function () { S.pred = this.value; updateFeedback(); } }), el('label', { for: name + i }, o[1]));
      })));
    fbBox = el('div.feedback', { role: 'status', hidden: true }); predBox.appendChild(fbBox);
  }
  function updateFeedback() {
    if (!S.pred) { fbBox.hidden = true; return; }
    fbBox.hidden = false;
    fbBox.textContent = (S.pred === 'decay' ? '✓ ' : '✗ ') + 'È la dualità tra AR e MA: per un AR(p) la PACF si annulla dopo p e l’ACF decresce; per un MA(q) l’ACF si annulla dopo q e la PACF decresce (con segni alterni se θ > 0). Scegli il modello MA(1) e confronta le due finestre delle autocorrelazioni.';
  }
  function interpretation() {
    var st = stationary(S.p1, S.p2);
    interpBox.innerHTML = '<p>Ogni valore della serie è una combinazione dei valori passati (parte <strong>AR</strong>, coefficienti φ) e degli shock passati (parte <strong>MA</strong>, coefficienti θ), più uno shock nuovo. L’<strong>ACF</strong> misura la memoria complessiva, la <strong>PACF</strong> quella diretta, al netto dei ritardi intermedi.</p>' +
      (S.d ? '<p>Con l’<strong>integrazione</strong> la serie è la somma cumulata di un ARMA: vaga senza tornare, l’istogramma non si stabilizza e le autocorrelazioni empiriche restano vicine a 1. Differenziando una volta si torna all’ARMA.</p>'
        : st ? '<p>Le radici reciproche del polinomio AR stanno dentro il cerchio unitario: il processo è <strong>stazionario</strong>, oscilla attorno a 0 con varianza costante; l’istogramma converge alla normale N(0, γ(0)) e le autocorrelazioni empiriche a quelle teoriche. Più una radice è vicina al bordo, più lunga è la memoria e più valori servono.</p>'
        : '<p>Una radice reciproca sta fuori (o sul bordo) del cerchio: il processo <strong>non è stazionario</strong>. La serie esplode o vaga, le autocorrelazioni teoriche non sono definite e quelle empiriche dipendono da T: non stimano nulla.</p>') +
      '<p class="muted">La banda ±1,96/√T vale per il rumore bianco: barre fuori dalla banda suggeriscono dipendenza, ma su 20 ritardi circa una esce per caso.</p>';
  }
  function codeR() {
    var q = S.th2 ? 2 : 1;
    return ['# ───────────────────────────────────────────────────────────────', '# StatAtlas · Lab 13 — ARIMA(2, ' + S.d + ', ' + q + '): φ = (' + S.p1 + ', ' + S.p2 + '), θ = (' + S.th + ', ' + S.th2 + ')',
      '# Generazione esplicita (non arima.sim) per avere gli stessi numeri di StatAtlas.', '# ───────────────────────────────────────────────────────────────',
      'library(tidyverse)', '', 'set.seed(' + S.seed + ')', 'phi <- c(' + S.p1 + ', ' + S.p2 + '); theta <- c(' + S.th + ', ' + S.th2 + '); T <- ' + S.T + '; burn <- ' + BURN + '; d <- ' + S.d, '',
      'e <- rnorm(burn + T)', 'x <- numeric(burn + T)', 'for (t in seq_along(x)) {',
      '  x1 <- if (t > 1) x[t - 1] else 0; x2 <- if (t > 2) x[t - 2] else 0',
      '  e1 <- if (t > 1) e[t - 1] else 0; e2 <- if (t > 2) e[t - 2] else 0',
      '  x[t] <- phi[1] * x1 + phi[2] * x2 + e[t] + theta[1] * e1 + theta[2] * e2', '}', 'x <- x[-seq_len(burn)]   # scarta il burn-in',
      'if (d == 1) x <- cumsum(x)   # ARIMA(p, 1, q): somma cumulata', '',
      '# Stazionarietà e invertibilità: moduli delle radici (devono superare 1)',
      'Mod(polyroot(c(1, -phi)))', 'Mod(polyroot(c(1, theta)))', '',
      '# ACF e PACF: empiriche e teoriche',
      'confronto <- tibble(ritardo = 1:' + LAGS + ',',
      '  acf_emp  = acf(x, lag.max = ' + LAGS + ', plot = FALSE)$acf[-1],',
      '  acf_teo  = if (d == 0) ARMAacf(ar = phi, ma = theta, lag.max = ' + LAGS + ')[-1] else NA,',
      '  pacf_emp = pacf(x, lag.max = ' + LAGS + ', plot = FALSE)$acf[, 1, 1],',
      '  pacf_teo = if (d == 0) ARMAacf(ar = phi, ma = theta, lag.max = ' + LAGS + ', pacf = TRUE) else NA)', 'confronto', '',
      '# Stima di massima verosimiglianza del modello che ha generato i dati',
      'arima(x, order = c(2, d, ' + q + '), include.mean = FALSE)', '',
      'theme_statatlas <- function(base_size = 12) {', '  theme_minimal(base_size = base_size, base_family = "serif") +',
      '    theme(panel.grid.minor = element_blank(), legend.position = "top",', '          plot.background = element_rect(fill = "#FAF8F3", colour = NA))', '}', '',
      'tibble(t = seq_along(x), x = x) |> ggplot(aes(t, x)) + geom_line(colour = "#0072B2", linewidth = 0.3) + theme_statatlas()',
      'tibble(x = x) |> ggplot(aes(x)) + geom_histogram(aes(y = after_stat(density)), bins = 40, fill = "#0072B2", alpha = 0.6) + theme_statatlas()',
      'confronto |>', '  pivot_longer(-ritardo, names_to = c("funzione", "tipo"), names_sep = "_") |>',
      '  ggplot(aes(ritardo, value, colour = tipo)) +', '  geom_hline(yintercept = c(-1, 1) * 1.96 / sqrt(T), linetype = "dashed", colour = "grey60") +',
      '  geom_point() + geom_line() + facet_wrap(~ funzione) +', '  scale_colour_manual(values = c(emp = "#0072B2", teo = "#D55E00")) +', '  labs(y = NULL) + theme_statatlas()', ''].join('\n');
  }
  var THEORY = {
    base: function () {
      return el('div.prose', { html: '<h3>Il modello</h3><div class="eq" data-tex="X_t = \\varphi_1 X_{t-1} + \\varphi_2 X_{t-2} + \\varepsilon_t + \\theta_1 \\varepsilon_{t-1} + \\theta_2 \\varepsilon_{t-2}, \\quad \\varepsilon_t \\sim N(0, 1) \\text{ rumore bianco}"></div>' +
        '<h3>Stazionarietà</h3><p>Il processo è stazionario se le radici di 1 − φ₁z − φ₂z² stanno fuori dal cerchio unitario (equivalentemente, le reciproche dentro). Per l’AR(2): φ₁ + φ₂ &lt; 1, φ₂ − φ₁ &lt; 1, |φ₂| &lt; 1.</p>' +
        '<h3>Riconoscere il modello</h3><table class="tv"><thead><tr><th></th><th>ACF</th><th>PACF</th></tr></thead><tbody><tr><td>AR(p)</td><td>decresce</td><td>zero dopo p</td></tr><tr><td>MA(q)</td><td>zero dopo q</td><td>decresce</td></tr><tr><td>ARMA</td><td>decresce</td><td>decresce</td></tr></tbody></table>' +
        '<h3>Integrazione</h3><p>Con ARIMA(p, 1, q) la serie osservata è la somma cumulata di un ARMA: non è stazionaria, la varianza cresce con t e le autocorrelazioni empiriche restano vicine a 1 a tutti i ritardi.</p><div class="callout warn">Il burn-in serve a dimenticare il valore iniziale arbitrario xₜ = 0: senza, i primi valori non seguono la legge stazionaria.</div>' });
    },
    adv: function () {
      return el('div.prose', { html: '<h3>Rappresentazione MA(∞)</h3><p>Se il processo è stazionario Xₜ = Σ ψⱼ εₜ₋ⱼ con ψ₀ = 1, ψ₁ = φ₁ + θ₁, ψ₂ = φ₁ψ₁ + φ₂ + θ₂, ψⱼ = φ₁ψⱼ₋₁ + φ₂ψⱼ₋₂ (j ≥ 3). Allora γ(h) = Σ ψⱼψⱼ₊ₕ: è così che StatAtlas calcola l’ACF teorica.</p>' +
        '<h3>Durbin–Levinson</h3><p>La PACF φₖₖ è l’ultimo coefficiente della migliore previsione lineare di Xₜ da Xₜ₋₁, …, Xₜ₋ₖ, e si ottiene ricorsivamente dalle autocorrelazioni.</p>' +
        '<h3>Invertibilità</h3><p>Se |θ₁| &lt; 1 gli shock si ricostruiscono dalle osservazioni passate (εₜ = Σ (−θ₁)ʲ …). Per |θ₁| &gt; 1 esiste un modello invertibile con θ₁ sostituito da 1/θ₁ e la stessa ACF: senza la condizione il modello non è identificabile.</p>' +
        '<h3>Distribuzione delle autocorrelazioni empiriche</h3><p>Per rumore bianco ρ̂(h) ≈ N(0, 1/T) (da qui la banda). Per un processo generico la varianza è data dalla formula di Bartlett e dipende da tutte le autocorrelazioni: con memoria lunga la ρ̂ è molto più variabile, ed è distorta verso zero per T finito.</p>' });
    }
  };


  var run, ctrlBox, tableT = null;
  function restart() { run.stop(); S = newState(S); histShown = null; histCache = null; yr1 = null; yr3 = null; if (L3) L3.reset(); interpretation(); codeBox.refresh(); render(true); run.refresh(); }
  function render(full) {
    if (!run.running || !SA.flow || SA.flow.reduced() || S.k < scroll.target) {
      scroll.from = scroll.target = S.k; scroll.duration = 0;
    } else if (S.k !== scroll.target) {
      var now = SA.flow.now(); scroll.from = scrollPosition(now); scroll.target = S.k; scroll.start = now;
      // 2.4 · la finestra scorre per tutto l'intervallo fino al prossimo aggiornamento (1/ups), con moto continuo:
      // prima durava al massimo 60 ms e poi si fermava in attesa dei nuovi valori (scatti visibili a pochi aggiornamenti/s)
      scroll.duration = Math.min(400, Math.max(16, 1000 / Math.max(1, run.ups || 20)) * 1.05);
    }
    if (scene) { if (run.running && scroll.duration) scene.animate(scroll.duration); else scene.invalidate(); }
    if (!tableT) tableT = SA.anim.throttle(updateTable, 250);
    if (full || !run.running) tableT(true); else tableT();
  }
  function legends() {
    var t = SA.theme(), sw = SA.plot.legendSwatch; nodes.leg2.innerHTML = '';
    nodes.leg2.append(el('span', sw(t.c1, null), 'empiriche'), el('span', sw(t.ink, null), 'teoriche'), el('span', sw(t.ink_3, '4 3'), '±1,96/√T (rumore bianco)'));
  }
  function buildControls() {
    var toggle = ctrlBox.querySelector(':scope > .controls-toggle'); ctrlBox.innerHTML = ''; if (toggle) ctrlBox.appendChild(toggle);
    var sl = function (lab, key, mn, mx) { return SA.ui.slider(lab, { min: mn, max: mx, step: 0.02, value: S[key], format: function (v) { return SA.fmt(v, 2); }, onchange: function (v) { S[key] = v; S.preset = 'custom'; buildControls(); restart(); } }); };
    ctrlBox.append(
      el('label.field', el('span', 'Modello di partenza'), el('select', { onchange: function () { var p = PRESETS[this.value]; S.preset = this.value; S.p1 = p.p1; S.p2 = p.p2; S.th = p.th; S.th2 = p.th2; buildControls(); restart(); } },
        [el('option', { value: 'custom', selected: S.preset === 'custom' }, 'Personalizzato')].concat(Object.keys(PRESETS).map(function (k) { return el('option', { value: k, selected: k === S.preset }, PRESETS[k].label); })))),
      sl('φ₁', 'p1', -2, 2), sl('φ₂', 'p2', -1, 1), sl('θ₁', 'th', -1.5, 1.5), sl('θ₂', 'th2', -1, 1),
      el('label.field', el('span', 'Integrazione'), el('select', { onchange: function () { S.d = +this.value; restart(); } }, [[0, 'nessuna: ARMA(2, 2)'], [1, 'una volta: ARIMA(2, 1, 2)']].map(function (o) { return el('option', { value: o[0], selected: o[0] === S.d }, o[1]); }))),
      el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px' },
        el('label.field', el('span', 'Lunghezza T'), el('select', { onchange: function () { S.T = +this.value; restart(); } }, [400, 1000, 10000, 100000].map(function (v) { return el('option', { value: v, selected: v === S.T }, v.toLocaleString('it-IT')); }))),
        el('label.field', el('span', 'Finestra'), el('select', { onchange: function () { S.W = +this.value; if (scene) scene.invalidate(); } }, [50, 100, 200, 500].map(function (v) { return el('option', { value: v, selected: v === S.W }, String(v)); })))),
      el('label.field', el('span', 'Seed'), el('input', { type: 'number', value: S.seed, min: 1, onchange: function () { S.seed = Math.max(1, Math.floor(+this.value || 1)); restart(); } })));
    if (!run._sp) { run.speed = 50; run._sp = 1; } // circa 100 valori al secondo, come Simul2000
    run.controls('Un valore').forEach(function (n) { ctrlBox.appendChild(n); });
  }

  SA.registerLab('arma', {
    challengeEvidence: function () {
      return { label: 'Ultimo valore della serie', value: S && S.k ? S.x[S.k - 1] : NaN };
    },
    mount: function (page, info) {
      el = SA.ui.el; S = newState(S); histShown = null; histCache = null; fitCache = {}; rootsKey = ''; yr1 = null; yr3 = null;
      scroll = { from: 0, target: 0, start: 0, duration: 0 };
      run = SA.ui.runner({ count: function () { return [S.k,S.T,'valori']; }, coop: true, step: step, render: render, done: function () { return S.k >= S.T; }, progress: function () { return S.k / S.T; }, reset: function () { S = newState(S); histShown = null; histCache = null; yr1 = null; yr3 = null; if (L3) L3.reset(); } });
      var openT = function (l) { SA.ui.openDrawer('Serie temporali ARMA', THEORY, l); };
      page.appendChild(el('header.lab-head', el('div', el('div.kicker', info.part.part + ' · ' + info.part.title + ' · Laboratorio ' + info.lab.num),
        el('h1', info.lab.title), el('p.lede', 'Dati che ricordano il proprio passato. Quattro finestre, come in Simul2000: la serie che scorre, la sua memoria, la serie intera e la distribuzione dei valori.')),
        SA.ui.button('Approfondisci', { icon: 'book', onclick: function () { openT(); } })));
      var s1 = SA.ui.step('1', 'Domanda'); s1.body.appendChild(el('p.question', 'Come si riconosce dalla sola serie osservata il meccanismo che l’ha generata?'));
      var s2 = SA.ui.step('2', 'La tua previsione'); predBox = el('div'); s2.body.appendChild(predBox);
      var s3 = SA.ui.step('3', 'Esperimento', 'Una serie che cresce un valore alla volta');
      ctrlBox = el('div.panel.controls');
      var mk = function (id, W, H, label) { var box = el('div'); cv[id] = SA.flow.canvas(box, W, H, label); return box; };
      nodes.t1 = el('h3'); nodes.t3 = el('h3'); nodes.leg2 = el('div.legend'); nodes.f4 = el('div.legend');
      nodes.tabBox = el('div.tbl-wrap', { hidden: true, style: 'max-height:280px;overflow:auto' });
      nodes.acfPair = el('div.acf-pair', mk('acf', 360, 270, 'Autocorrelazioni semplici empiriche e teoriche'), mk('pacf', 360, 270, 'Autocorrelazioni parziali empiriche e teoriche'));
      var tabs = el('div.seg', { role: 'group', 'aria-label': 'Vista delle autocorrelazioni' });
      [['graf', 'grafici'], ['tab', 'tabella']].forEach(function (o) {
        tabs.appendChild(el('button', { type: 'button', 'aria-pressed': String(o[0] === 'graf'), onclick: function () {
          var me = this; tabs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === me)); });
          nodes.acfPair.hidden = o[0] !== 'graf'; nodes.tabBox.hidden = o[0] === 'graf'; if (o[0] === 'tab') acfTable(); else if (scene) scene.invalidate(); } }, o[1]));
      });
      s3.body.appendChild(el('div.lab-grid', ctrlBox, el('div.figure',
        el('div.fig', el('div.fig-title', nodes.t1), mk('w1', 720, 320, 'Ultimi valori della serie')),
        el('div.fig', el('div.fig-title', el('h3', 'Autocorrelazioni empiriche'), tabs), nodes.acfPair, nodes.tabBox, nodes.leg2),
        el('div.fig', el('div.fig-title', nodes.t3), mk('w3', 720, 320, 'Serie intera')),
        el('div.fig', el('div.fig-title', el('h3', 'Istogramma dei valori')), mk('w4', 720, 320, 'Istogramma dei valori della serie con la normale teorica'), nodes.f4),
        el('div.toolbar', SA.ui.button('Dati CSV', { icon: 'download', cls: 'btn-ghost', onclick: function () {
          var rows = [['t', 'x']]; for (var i = 0; i < S.k; i++) rows.push([i + 1, S.x[i]]); SA.ui.download('statatlas_lab13_seed' + S.seed + '.csv', SA.ui.csv(rows), 'text/csv'); } })))));
      var s4 = SA.ui.step('4', 'Teoria e simulazione a confronto'); tblBody = el('tbody'); kpiBox = el('div.kpis'); figD = el('div');
      s4.body.append(el('div.theory-pair', el('div.tbl-wrap', el('table.tv', el('thead', el('tr', el('th', 'Quantità'), el('th', 'Teoria'), el('th', 'Serie simulata'), el('th', 'Natura'))), tblBody)),
        el('div.fig', el('div.fig-title', el('h3', 'Radici reciproche'), el('div.legend', el('span.muted', '▲ AR · ○ MA · dentro il cerchio = stazionario / invertibile'))), figD)), kpiBox);
      var s5 = SA.ui.step('5', 'Interpretazione'); interpBox = el('div.prose');
      s5.body.append(interpBox, el('p', el('button.btn.btn-ghost', { type: 'button', onclick: function () { openT('adv'); } }, SA.ui.icon('book'), ' Pesi ψ, Durbin–Levinson, invertibilità e Bartlett (livello avanzato)')));
      var s6 = SA.ui.step('6', 'Riproduci in R', 'Stessa ricorsione, stesse innovazioni'); codeBox = SA.ui.codeBlock(codeR, 'statatlas_lab13_arma.R');
      s6.body.append(el('p.prose', 'Usa ARMAacf() per la teoria e arima() per la stima. Richiede R ≥ 4.1 e tidyverse.'), codeBox);
      page.append(s1, s2, s3, s4, s5, s6);
      L3 = SA.flow.layer(); if (scene) scene.stop(); scene = SA.flow.scene(drawAll);
      if (window.ResizeObserver) { resizeObserver = new ResizeObserver(resized); Object.keys(cv).forEach(function (key) { resizeObserver.observe(cv[key]); }); }
      window.addEventListener('resize', resized);
      buildControls(); buildPrediction(); legends(); interpretation(); render(true); run.refresh();
      document.addEventListener('keydown', run.key);
    },
    unmount: function () { run.stop(); document.removeEventListener('keydown', run.key); window.removeEventListener('resize', resized); if (resizeObserver) resizeObserver.disconnect(); resizeObserver = null; if (scene) scene.stop(); scene = null; fitCache = {}; },
    redraw: function () { rootsKey = ''; legends(); resized(); render(true); }
  });
})();
