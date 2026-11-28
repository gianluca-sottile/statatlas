/* StatAtlas · core/geo-data.js — geografie reali incorporate nel file (nessun fetch: funziona da file://).
 * I dati grezzi stanno in SA.geoData[id] (generati da scripts/build_geo_data.py). Qui si decodificano una sola volta:
 * archi condivisi (coordinate intere × unit metri, differenze successive) → anelli dei comuni in metri UTM 33N.
 * Modello (audit 2.2, §4.8): GeoUnit = { index, id, name, prov, area, cx, cy, lon, lat, main, rings }.
 * Le coordinate restano metriche: le distanze in km sono distanze euclidee nel CRS proiettato dichiarato. */
var SA = window.SA || (window.SA = {});
SA.geo = (function () {
  'use strict';
  var cache = {};
  function decodeArc(d, unit) {
    var out = new Array(d.length / 2), x = 0, y = 0;
    for (var i = 0, k = 0; i < d.length; i += 2, k++) { x += d[i]; y += d[i + 1]; out[k] = [x * unit, y * unit]; }
    return out;
  }
  function dataset(id) {
    if (cache[id]) return cache[id];
    var raw = SA.geoData && SA.geoData[id];
    if (!raw) throw new Error('Geografia non disponibile: ' + id);
    var U = raw.unit, arcs = raw.arcs.map(function (a) { return { owners: a.o, pts: decodeArc(a.d, U) }; });
    var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    var units = raw.units.map(function (u, i) {
      var rings = u.rings.map(function (seq) {
        var ring = [];
        seq.forEach(function (s) {
          var p = arcs[s[0]].pts, part = s[1] === 1 ? p : p.slice().reverse();
          for (var k = ring.length ? 1 : 0; k < part.length; k++) ring.push(part[k]);
        });
        ring.forEach(function (q) { if (q[0] < minx) minx = q[0]; if (q[0] > maxx) maxx = q[0]; if (q[1] < miny) miny = q[1]; if (q[1] > maxy) maxy = q[1]; });
        return ring;
      });
      return { index: i, id: u.id, name: u.name, prov: u.prov, area: u.area, cx: u.cx * U, cy: u.cy * U, lon: u.lon, lat: u.lat, main: u.main, rings: rings };
    });
    var ds = {
      id: raw.id, label: raw.label, attribution: raw.attribution, crs: raw.crs, origin: raw.origin,
      provinces: raw.provinces, units: units, arcs: arcs, n: units.length,
      bbox: [minx, miny, maxx, maxy], contiguity: raw.weights, italy: raw.italy,
      byId: units.reduce(function (m, u) { m[u.id] = u.index; return m; }, {})
    };
    cache[id] = ds;
    return ds;
  }
  /* path SVG di un comune; tx, ty trasformano metri → coordinate della vista (y verso il basso) */
  function unitPath(u, tx, ty, off) {
    var s = ''; off = off || [0, 0];
    u.rings.forEach(function (ring) {
      for (var k = 0; k < ring.length; k++) s += (k ? 'L' : 'M') + tx(ring[k][0] + off[0]).toFixed(1) + ',' + ty(ring[k][1] + off[1]).toFixed(1);
      s += 'Z';
    });
    return s;
  }
  /* bordi da disegnare: costa (arco con un solo comune), confini provinciali, confini comunali */
  function borders(ds, tx, ty, filter, shift) {
    var coast = '', prov = '', com = '';
    ds.arcs.forEach(function (a) {
      if (filter && !a.owners.some(filter)) return;
      var d = '', off = shift && shift[a.owners[0]] || [0, 0];
      for (var k = 0; k < a.pts.length; k++) d += (k ? 'L' : 'M') + tx(a.pts[k][0] + off[0]).toFixed(1) + ',' + ty(a.pts[k][1] + off[1]).toFixed(1);
      if (a.owners.length < 2) coast += d;
      else if (ds.units[a.owners[0]].prov !== ds.units[a.owners[1]].prov) prov += d;
      else com += d;
    });
    return { coast: coast, prov: prov, com: com };
  }
  function provinceName(ds, u) { var p = ds.provinces[String(u.prov)]; return p ? p.name + ' (' + p.sigla + ')' : ''; }
  return { dataset: dataset, unitPath: unitPath, borders: borders, provinceName: provinceName };
})();
