#!/usr/bin/env python3
"""StatAtlas · pipeline cartografica (eseguita SOLO in fase di build, mai nel browser).

Input : confini ISTAT a fini statistici al 1/1/2026, versione generalizzata (shapefile).
Output: src/data/geo-sicilia-comuni-2026.js  (dati incorporati in index.html: nessun fetch, funziona da file://)
        data/geographies/manifest.json        (provenienza, licenza, CRS, sha256, controlli)

Passi (audit 2.2, §4.7–4.8):
  1. verifica sha256 dei file sorgente e lettura del CRS dal .prj (non dedotto dal nome);
  2. selezione dei comuni della Sicilia (COD_REG = 19), ordinati per codice ISTAT PRO_COM_T;
  3. pesi spaziali calcolati sulla geometria ORIGINALE nel CRS sorgente (metrico):
     queen = confini che si toccano anche in un punto, rook = confine condiviso di lunghezza > 1 m;
     isolati (isole minori) dichiarati, nessuna adiacenza inventata;
  4. centroidi e aree in CRS metrico; riproiezione per la visualizzazione in UTM 33N (EPSG:32633);
  5. semplificazione topologica: anelli spezzati in archi condivisi, ogni arco semplificato una sola volta
     (Douglas-Peucker con estremi fissi), quindi i confini comuni restano comuni; controllo di validità;
  6. archi codificati in interi (unità 10 m) con differenze successive; manifest con controlli QA.

Uso: python3 scripts/build_geo_data.py [cartella_Limiti01012026_g]
Richiede: pyshp, shapely >= 2, pyproj.
"""
import hashlib, json, math, sys, collections, datetime
from pathlib import Path
import shapefile
from shapely.geometry import Polygon, MultiPolygon, LineString, shape as shp_shape
from shapely.ops import unary_union
from shapely.validation import explain_validity
from shapely.strtree import STRtree
from pyproj import CRS, Transformer

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "Limiti01012026_g"
COM = SRC_DIR / "Com01012026_g" / "Com01012026_g_WGS84"
PROV = SRC_DIR / "ProvCM01012026_g" / "ProvCM01012026_g_WGS84"
REG = SRC_DIR / "Reg01012026_g" / "Reg01012026_g_WGS84"
OUT_JS = ROOT / "src" / "data" / "geo-sicilia-comuni-2026.js"
OUT_MANIFEST = ROOT / "data" / "geographies" / "manifest.json"
DISPLAY_EPSG = 32633          # UTM 33N: metrico, adatto alla Sicilia (13–15,7° E)
TOL_M = 110.0                 # tolleranza Douglas-Peucker sugli archi (metri)
UNIT = 10.0                   # quantizzazione dell'output (metri)
REG_TOL_M = 4000.0            # riquadro Italia: solo contesto, semplificazione forte

def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""): h.update(chunk)
    return h.hexdigest()

def rings_of(shp):
    pts, parts = shp.points, list(shp.parts) + [len(shp.points)]
    return [pts[a:b] for a, b in zip(parts[:-1], parts[1:])]

def to_geom(shp):
    return shp_shape(shp.__geo_interface__)

def dp(points, tol):
    """Douglas-Peucker con estremi fissi (iterativo)."""
    n = len(points)
    if n <= 2: return list(points)
    keep = [False] * n; keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]; bx, by = points[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
        best, bi = -1.0, -1
        for i in range(a + 1, b):
            px, py = points[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L if L > 0 else math.hypot(px - ax, py - ay)
            if d > best: best, bi = d, i
        if best > tol:
            keep[bi] = True; stack.append((a, bi)); stack.append((bi, b))
    return [p for p, k in zip(points, keep) if k]

def main():
    for ext in (".shp", ".shx", ".dbf", ".prj"):
        assert (Path(str(COM) + ext)).exists(), f"manca {COM}{ext}"
    src_crs = CRS.from_wkt(Path(str(COM) + ".prj").read_text())
    src_epsg = src_crs.to_epsg() or 32632
    assert src_crs.is_projected and src_crs.axis_info[0].unit_name in ("metre", "meter"), "CRS sorgente non metrico"
    tr = Transformer.from_crs(src_crs, CRS.from_epsg(DISPLAY_EPSG), always_xy=True)
    tr_ll = Transformer.from_crs(src_crs, CRS.from_epsg(4326), always_xy=True)

    r = shapefile.Reader(str(COM), encoding="utf-8")
    recs = r.records()
    sel = sorted([i for i, x in enumerate(recs) if x["COD_REG"] == 19], key=lambda i: recs[i]["PRO_COM_T"])
    n = len(sel)
    pr = shapefile.Reader(str(PROV), encoding="utf-8")
    prov_names = {x["COD_PROV"]: (x["DEN_UTS"], x["SIGLA"]) for x in pr.records() if x["COD_REG"] == 19}

    # ---------- geometria originale (CRS sorgente, metri): pesi, centroidi, aree ----------
    geoms = [to_geom(r.shape(i)) for i in sel]
    invalid_src = [recs[sel[k]]["COMUNE"] for k, g in enumerate(geoms) if not g.is_valid]
    geoms = [g if g.is_valid else g.buffer(0) for g in geoms]
    tree = STRtree(geoms)
    queen = [[] for _ in range(n)]; rook = [[] for _ in range(n)]; shared_len = {}
    for a in range(n):
        for b in tree.query(geoms[a]):
            b = int(b)
            if b <= a: continue
            ga, gb = geoms[a], geoms[b]
            if not ga.intersects(gb): continue
            inter = ga.boundary.intersection(gb.boundary)
            L = inter.length
            queen[a].append(b); queen[b].append(a)
            if L > 1.0:
                rook[a].append(b); rook[b].append(a); shared_len[(a, b)] = L
    queen = [sorted(v) for v in queen]; rook = [sorted(v) for v in rook]
    main_island = max(unary_union(geoms).geoms, key=lambda g: g.area)
    on_main = [main_island.intersects(g.representative_point()) for g in geoms]

    # ---------- topologia per la visualizzazione: anelli -> archi condivisi ----------
    def P(pt):  # riproiezione + arrotondamento al decimetro: i vertici comuni restano identici
        x, y = tr.transform(pt[0], pt[1]); return (round(x, 1), round(y, 1))
    rings = []  # (comune k, lista di punti chiusa)
    for k, i in enumerate(sel):
        for ring in rings_of(r.shape(i)):
            pts = [P(p) for p in ring]
            if pts[0] != pts[-1]: pts.append(pts[0])
            rings.append((k, pts))
    owners = collections.defaultdict(set)
    for k, pts in rings:
        for p, q in zip(pts[:-1], pts[1:]):
            owners[(p, q) if p < q else (q, p)].add(k)
    def own(p, q): return frozenset(owners[(p, q) if p < q else (q, p)])
    arcs, arc_index = [], {}
    ring_arcs = []  # per anello: lista di (id arco, verso)
    for k, pts in rings:
        m = len(pts) - 1
        cuts = [j for j in range(m) if own(pts[j - 1], pts[j]) != own(pts[j], pts[j + 1])]
        if not cuts: cuts = [0]
        seq = []
        for c_i, c in enumerate(cuts):
            nxt = cuts[(c_i + 1) % len(cuts)]
            piece = [pts[c]]; j = c
            while True:
                j = (j + 1) % m; piece.append(pts[j])
                if j == nxt: break
            if len(cuts) == 1 and piece[-1] != piece[0]: piece.append(piece[0])
            key = tuple(piece); rkey = tuple(reversed(piece))
            if key in arc_index: seq.append((arc_index[key], 1))
            elif rkey in arc_index: seq.append((arc_index[rkey], -1))
            else:
                arc_index[key] = len(arcs); arcs.append({"pts": piece, "own": sorted(own(piece[0], piece[1]))}); seq.append((len(arcs) - 1, 1))
        ring_arcs.append((k, seq))
    # semplificazione: una sola volta per arco, estremi fissi. Gli anelli che dopo la semplificazione e la
    # quantizzazione risultano degeneri o auto-intersecanti vengono ricostruiti con i loro archi originali
    # (blocco degli archi), ripetendo il controllo finché tutti gli anelli sono validi.
    xs = [p[0] for a in arcs for p in a["pts"]]; ys = [p[1] for a in arcs for p in a["pts"]]
    x0, y0 = math.floor(min(xs) / UNIT) * UNIT, math.floor(min(ys) / UNIT) * UNIT
    def q(pt): return (int(round((pt[0] - x0) / UNIT)), int(round((pt[1] - y0) / UNIT)))
    def dedup(seq):
        out = []
        for p in seq:
            if not out or out[-1] != p: out.append(p)
        return out
    for a in arcs: a["lock"] = False
    src_invalid = set(invalid_src)
    for it in range(10):
        for a in arcs:
            s = a["pts"] if a["lock"] else dp(a["pts"], TOL_M)
            a["s"] = dedup([q(p) for p in s])
            if len(a["s"]) == 1: a["s"] = a["s"] * 2
        bad = set()
        for k, seq in ring_arcs:
            ring = []
            for aid, d in seq:
                s = arcs[aid]["s"] if d == 1 else list(reversed(arcs[aid]["s"]))
                ring.extend(s if not ring else s[1:])
            ring = dedup(ring)
            ok = len(ring) >= 4 and Polygon(ring).area > 0
            if ok and not Polygon(ring).is_valid:
                # le autointersezioni ad anello presenti già nella sorgente (exclavi che si toccano) sono ammesse
                ok = recs[sel[k]]["COMUNE"] in src_invalid and "Ring Self-intersection" in explain_validity(Polygon(ring))
            if not ok: bad.update(aid for aid, d in seq if not arcs[aid]["lock"])
        if not bad: break
        for aid in bad: arcs[aid]["lock"] = True
    locked_arcs = sum(1 for a in arcs if a["lock"])
    still_bad = []
    for k, seq in ring_arcs:
        ring = []
        for aid, d in seq:
            s = arcs[aid]["s"] if d == 1 else list(reversed(arcs[aid]["s"]))
            ring.extend(s if not ring else s[1:])
        ring = dedup(ring)
        pg = Polygon(ring) if len(ring) >= 4 else None
        if pg is None or (not pg.is_valid and not (recs[sel[k]]["COMUNE"] in src_invalid and "Ring Self-intersection" in explain_validity(pg))):
            still_bad.append(recs[sel[k]]["COMUNE"])
    invalid_simpl = sorted(set(still_bad))
    def enc(pts):
        out, px, py = [], 0, 0
        for qx, qy in pts:
            out.extend([qx - px, qy - py]); px, py = qx, qy
        return out
    # aree, perimetri e centroidi (metri, CRS sorgente -> centroide anche in display e lon/lat)
    units = []
    for k, i in enumerate(sel):
        x = recs[i]; g = geoms[k]; c = g.centroid
        cx, cy = tr.transform(c.x, c.y); lon, lat = tr_ll.transform(c.x, c.y)
        units.append({
            "id": x["PRO_COM_T"], "name": x["COMUNE"], "prov": x["COD_PROV"],
            "area": round(g.area / 1e6, 3), "cx": round((cx - x0) / UNIT), "cy": round((cy - y0) / UNIT),
            "lon": round(lon, 5), "lat": round(lat, 5), "main": bool(on_main[k]),
            "rings": [[[aid, d] for aid, d in seq] for kk, seq in ring_arcs if kk == k]
        })
    # riquadro Italia (regioni), semplificazione per poligono: solo contesto visivo
    rr = shapefile.Reader(str(REG), encoding="utf-8")
    italy = []
    for i, x in enumerate(rr.records()):
        g = to_geom(rr.shape(i)).simplify(REG_TOL_M, preserve_topology=True)
        parts = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
        rings_r = []
        for pg in parts:
            if pg.area < 2.5e8: continue
            ext = [tr.transform(px, py) for px, py in pg.exterior.coords]
            rings_r.append([v for xy in ext for v in (int(round((xy[0] - x0) / 1000)), int(round((xy[1] - y0) / 1000)))])
        italy.append({"code": x["COD_REG"], "name": x["DEN_REG"], "rings": rings_r})

    data = {
        "id": "sicilia-comuni-2026", "unit": UNIT, "origin": [x0, y0], "crs": f"EPSG:{DISPLAY_EPSG}",
        "label": "Sicilia · comuni (confini ISTAT al 1° gennaio 2026)",
        "attribution": "Confini: Istat, Confini delle unità amministrative a fini statistici al 1° gennaio 2026 (versione generalizzata), CC BY 4.0. Elaborazione StatAtlas: riproiezione in UTM 33N e semplificazione topologica.",
        "provinces": {str(k): {"name": v[0], "sigla": v[1]} for k, v in sorted(prov_names.items())},
        "units": units, "arcs": [{"o": a["own"], "d": enc(a["s"])} for a in arcs],
        "weights": {"queen": queen, "rook": rook},
        "italy": {"unit": 1000, "regions": italy}
    }
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    OUT_JS.write_text("/* Generato da scripts/build_geo_data.py — non modificare a mano. Fonte e licenza in data/geographies/manifest.json */\n"
                      "var SA = window.SA || (window.SA = {}); SA.geoData = SA.geoData || {};\nSA.geoData['sicilia-comuni-2026'] = " + payload + ";\n", encoding="utf-8")
    n_iso_q = sum(1 for v in queen if not v); n_iso_r = sum(1 for v in rook if not v)
    sym = all(a in queen[b] for a in range(n) for b in queen[a]) and all(a in rook[b] for a in range(n) for b in rook[a])
    rook_sub = all(set(rook[a]) <= set(queen[a]) for a in range(n))
    manifest = {
        "id": "sicilia-comuni-2026", "generated": datetime.date.today().isoformat(), "script": "scripts/build_geo_data.py",
        "geometry_source": "Istat — Confini delle unità amministrative a fini statistici al 1° gennaio 2026, versione generalizzata (Limiti01012026_g, strato Com01012026_g)",
        "source_url": "https://www.istat.it/notizia/confini-delle-unita-amministrative-a-fini-statistici-al-1-gennaio-2018-2/",
        "download_url": "https://www.istat.it/storage/cartografia/confini_amministrativi/generalizzati/2026/Limiti01012026_g.zip",
        "valid_on": "2026-01-01", "license": "CC BY 4.0 (https://www.istat.it/note-legali/) — citazione della fonte e indicazione delle modifiche",
        "modifications": "selezione dei comuni della Sicilia (COD_REG = 19); riproiezione da EPSG:%d a EPSG:%d; semplificazione topologica degli archi (Douglas-Peucker, %g m); quantizzazione a %g m; riquadro Italia dalle regioni semplificate a %g m" % (src_epsg, DISPLAY_EPSG, TOL_M, UNIT, REG_TOL_M),
        "source_crs": src_crs.name, "source_epsg": src_epsg, "display_crs": f"EPSG:{DISPLAY_EPSG}", "metric_crs": f"EPSG:{src_epsg} (pesi, aree, centroidi) · EPSG:{DISPLAY_EPSG} (distanze e disegno)",
        "indicator_mode": "synthetic — valori simulati nel browser, non dati osservati",
        "sha256": {p.name: sha256(p) for p in sorted(COM.parent.iterdir()) if p.suffix in (".shp", ".shx", ".dbf", ".prj")},
        "output_sha256": hashlib.sha256(OUT_JS.read_bytes()).hexdigest(), "output_bytes": OUT_JS.stat().st_size,
        "qa": {
            "n_units": n, "n_main_island": sum(on_main), "n_minor_islands": n - sum(on_main),
            "source_vertices": sum(len(r.shape(i).points) for i in sel),
            "output_vertices": sum(len(a["s"]) for a in arcs), "arcs": len(arcs), "arcs_kept_unsimplified": locked_arcs,
            "invalid_source_geometries": invalid_src, "invalid_after_simplification": invalid_simpl,
            "weights_from": "geometria originale nel CRS sorgente (prima della semplificazione)",
            "queen_links": sum(len(v) for v in queen), "rook_links": sum(len(v) for v in rook),
            "queen_isolates": [units[k]["name"] for k in range(n) if not queen[k]],
            "rook_isolates": [units[k]["name"] for k in range(n) if not rook[k]],
            "symmetric": sym, "rook_subset_of_queen": rook_sub,
            "queen_only_pairs": [[units[a]["name"], units[b]["name"]] for a in range(n) for b in queen[a] if b > a and b not in rook[a]]
        }
    }
    OUT_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    OUT_MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{n} comuni · {len(arcs)} archi · vertici {manifest['qa']['source_vertices']} → {manifest['qa']['output_vertices']} · "
          f"{OUT_JS.stat().st_size / 1024:.0f} KB · isolati queen {n_iso_q}, rook {n_iso_r} · simmetria {sym} · non validi dopo semplificazione {len(invalid_simpl)}")

if __name__ == "__main__":
    main()
