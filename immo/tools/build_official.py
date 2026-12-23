"""Amtliche Daten -> data/: Parzellen + Bauzonen (Kanton Zürich), Gebäuderegister GWR (BFS), Bevölkerung (BFS),
Kaufpreise Stockwerkeigentum nach Quartier (Stadt Zürich).

Aufruf:  python3 build_official.py <ordner-pkl> <ordner-amtlich> <ziel-datenordner>
Erwartet in <ordner-amtlich>: src/gwr_zh.csv, src/gwr_lu.csv (public.madd.bfs.admin.ch), src/pop.json (BFS px-x-0102010000_101),
src/preis.json (data.stadt-zuerich.ch, bau_hae_preis_stockwerkeigentum_stadtquartier_od5157), src/quart.gml und wfs/*.gml (maps.zh.ch)
Luzern: Parzellendaten sind kostenpflichtig und brauchen eine Freigabe -> hier nicht enthalten.
"""
import sys, json, pickle, glob, csv, collections, os, shutil, math
import adr as adrdatei
from lxml import etree
from pyproj import Transformer
from shapely.geometry import Point, Polygon, MultiPolygon, LineString
from shapely.ops import unary_union
from shapely.strtree import STRtree

PKL, OFF, DST = sys.argv[1:4]
TR = Transformer.from_crs(2056, 4326, always_xy=True)
meta = json.load(open(f"{DST}/meta.json"))
MX, MY = 75900, 111320
GML = "{http://www.opengis.net/gml/3.2}"
KERN = (8.40, 47.30, 8.70, 47.47)  # Stadt und nahe Agglomeration: alle Parzellen
KL_WOHN = {"1110", "1121", "1122", "1130"}


def num(v, f=float):
    try:
        return f(v)
    except (TypeError, ValueError):
        return None


def feats(path, tag):
    for _, el in etree.iterparse(path, tag="{http://mapserver.gis.umn.edu/mapserver}" + tag):
        a = {}
        polys = []
        for c in el:
            n = etree.QName(c).localname
            if n == "geometry":
                for pg in c.iter(GML + "Polygon"):
                    rings = []
                    for pl in pg.iter(GML + "posList"):
                        v = list(map(float, pl.text.split()))
                        rings.append(list(zip(v[0::2], v[1::2])))
                    if rings and len(rings[0]) > 3:
                        polys.append(Polygon(rings[0], [r for r in rings[1:] if len(r) > 3]))
            elif n != "boundedBy":
                a[n] = c.text or ""
        el.clear()
        if polys:
            yield a, polys


def ring_enc(xy, o, simp=0.0):
    pg = Polygon(xy)
    if simp:
        pg = pg.simplify(simp)
    xs, ys = zip(*pg.exterior.coords)
    lon, lat = TR.transform(xs, ys)
    out, px, py = [], 0, 0
    for a, b in zip(lon, lat):
        X, Y = round((a - o[0]) * 1e6), round((b - o[1]) * 1e6)  # 1e-6 Grad ~ 10 cm
        if out and X == px and Y == py:
            continue
        out += [X - px, Y - py]
        px, py = X, Y
    return out


# ---------- Bevölkerung ----------
pop = json.load(open(f"{OFF}/src/pop.json"))
for R in meta["regions"].values():
    for g in R["gemeinden"]:
        if g["n"] in pop:
            a, b, c = pop[g["n"]]
            g.update({"pop": round(c), "pop15": round(a), "pop20": round(b), "grow": round(c / a - 1, 4), "popY0": 2015, "popY1": 2025, "popSrc": "BFS STATPOP"})

# ---------- Kaufpreise je Quartier ----------
preis = collections.defaultdict(list)
for r in json.load(open(f"{OFF}/src/preis.json"))["result"]["records"]:
    p = num(r["HAPreisWohnflaeche"])
    preis[r["RaumLang"]].append([int(r["Stichtagdatjahr"]), int(r["AnzHA"]) if r["AnzHA"].isdigit() else r["AnzHA"].replace("-", "–"), round(p) if p else None])
o = meta["regions"]["zh"]["origin"]
qs = []
for a, polys in feats(f"{OFF}/src/quart.gml", "ogd-0278_arv_basis_up_stadtquartiere_f"):
    if a.get("bfs") != "261":
        continue
    k = a["quartiernummer"]
    qs.append({"n": a["quartiername"], "k": f"Kreis {int(k) // 10}", "c": [ring_enc(p.exterior.coords, o, 3) for p in polys], "p": sorted(preis.get(a["quartiername"], []))})
json.dump({"quelle": "Stadt Zürich, Statistik (OD5157)", "stadt": sorted(preis["Ganze Stadt"]), "kreise": {k: sorted(v) for k, v in preis.items() if k.startswith("Kreis")}, "quart": qs},
          open(f"{DST}/zh_kauf.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("Quartiere", len(qs), "ohne Preis:", [q["n"] for q in qs if not q["p"]])

shutil.rmtree(f"{DST}/pz", ignore_errors=True)
os.makedirs(f"{DST}/pz")
stat = collections.Counter()
for rk, R in meta["regions"].items():
    o, b = R["origin"], R["box"]
    areas = pickle.load(open(f"{PKL}/{rk}_areas.pkl", "rb"))
    trees = {k: (STRtree([g for _, g in v]), v) for k, v in areas.items() if v}

    def locate(lon, lat):
        p, res = Point(lon, lat), {}
        for k, (t, v) in trees.items():
            h = t.query(p, predicate="within")
            if len(h):
                res[k] = v[h[0]][0]
        return res

    # ---------- Gebäuderegister ----------
    rows, gw = [], list(csv.DictReader(open(f"{OFF}/src/gwr_{rk}.csv", encoding="utf-8-sig"), delimiter="\t"))
    gw = [r for r in gw if r["GKODE"] and r["GKODN"]]
    lons, lats = TR.transform([float(r["GKODE"]) for r in gw], [float(r["GKODN"]) for r in gw])
    fert, best, abbr = (collections.defaultdict(lambda: collections.Counter()) for _ in range(3))
    bau, baupt = [], []
    for r, lon, lat in zip(gw, lons, lats):
        if not (b[0] <= lon <= b[2] and b[1] <= lat <= b[3]):
            continue
        loc = locate(lon, lat)
        if "gem" not in loc:
            continue
        w, st, yr = num(r["GANZWHG"], int) or 0, r["GSTAT"], num(r["GBAUJ"], int)
        key = loc.get("kreis") or loc["gem"]
        x, y = float(r["GKODE"]), float(r["GKODN"])
        if st in ("1001", "1002", "1003"):
            baupt.append(Point(x, y))
        if st == "1004":
            best[key]["w"] += w
            if yr and yr >= 2010:
                fert[key][yr] += w
            rows.append((x, y, lon, lat, yr or 0, w, num(r["GASTW"], int) or 0, round(num(r["GAREA"]) or 0), r["GKLAS"], r["LPARZ"]))
        elif st == "1007" and w and num(r["GABBJ"], int):
            abbr[key][int(r["GABBJ"])] += w
        elif st in ("1001", "1002", "1003") and w:
            bau.append({"x": x, "y": y, "lon": lon, "lat": lat, "s": int(st) - 1000, "w": w, "g": loc["gem"], "k": loc.get("kreis"), "f": num(r["GASTW"], int) or 0, "e": r["EGID"], "t": r["GBEZ"].strip(), "p": r["LPARZ"]})
    # Gebäude desselben Status im Umkreis von 60 m zu einem Bauvorhaben zusammenfassen
    par = list(range(len(bau)))

    def find(i):
        while par[i] != i:
            par[i] = par[par[i]]; i = par[i]
        return i

    cell = collections.defaultdict(list)
    for i, q in enumerate(bau):
        cx, cy = int(q["x"] // 60), int(q["y"] // 60)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in cell[(cx + dx, cy + dy)]:
                    if bau[j]["s"] == q["s"] and (bau[j]["x"] - q["x"]) ** 2 + (bau[j]["y"] - q["y"]) ** 2 < 3600:
                        par[find(i)] = find(j)
        cell[(cx, cy)].append(i)
    grp = collections.defaultdict(list)
    for i in range(len(bau)):
        grp[find(i)].append(bau[i])
    # nächste bekannte Adresse (Neubauten haben oft noch keine eigene)
    ag = collections.defaultdict(list)
    for st_, plz, ort, nums in adrdatei.lade(f"{DST}/{rk}_adr.json"):
        for n_, ax, ay in nums:
            px, py = ax / 1e5 * MX, ay / 1e5 * MY
            ag[(int(px // 100), int(py // 100))].append((px, py, f"{st_} {n_}".strip(), f"{plz} {ort}".strip()))

    def nah(lon, lat):
        px, py = (lon - o[0]) * MX, (lat - o[1]) * MY
        c = [((q[0] - px) ** 2 + (q[1] - py) ** 2, q) for i in range(-2, 3) for j in range(-2, 3) for q in ag.get((int(px // 100) + i, int(py // 100) + j), [])]
        if not c:
            return "", ""
        d, q = min(c, key=lambda z: z[0])
        return ("" if d < 900 else "bei ") + q[2], q[3]

    out = []
    for v in grp.values():
        w = sum(q["w"] for q in v)
        big = max(v, key=lambda q: q["w"])
        out.append([round(sum(q["lon"] for q in v) / len(v), 5), round(sum(q["lat"] for q in v) / len(v), 5), big["s"], w, len(v), big["g"], big["k"], int(big["e"]), next((q["t"] for q in sorted(v, key=lambda q: -q["w"]) if q["t"]), ""), *nah(big["lon"], big["lat"]), big["p"]])
    out.sort(key=lambda q: -q[3])
    json.dump({"cols": ["lon", "lat", "s", "w", "n", "gem", "kreis", "egid", "name", "adr", "ort", "parz"], "rows": out, "egids": {max(v, key=lambda q: q["w"])["e"]: [int(q["e"]) for q in v] for v in grp.values() if len(v) > 1}, "fert": fert, "abbr": abbr, "bestand": {k: v["w"] for k, v in best.items()}},
              open(f"{DST}/{rk}_bau.json", "w"), ensure_ascii=False, separators=(",", ":"))
    c = collections.Counter()
    for q in out:
        c[q[2]] += q[3]
    print(rk, "Bauvorhaben", len(out), "Wohnungen je Status", dict(c), "Bestand", sum(v["w"] for v in best.values()))

    # ---------- Parzellen ----------
    tiles = collections.defaultdict(lambda: {"p": [], "g": []})
    tkey = lambda lon, lat: (int((lon - o[0]) * MX // 2000), int((lat - o[1]) * MY // 2000))
    for x, y, lon, lat, yr, w, fl, m2, kl, lp in rows:
        tiles[tkey(lon, lat)]["g"].append([round((lon - o[0]) * 1e5), round((lat - o[1]) * 1e5), yr, w, fl, m2, int(kl) if kl else 0])
    zonen = []
    if rk == "zh":
        zg, za, seen = [], [], set()
        for f in glob.glob(f"{OFF}/wfs/zone_*.gml"):
            for a, polys in feats(f, "ogd-0066_giszhpub_zonenplan_ueberbauungsstand_f"):
                if a["geodb_oid"] in seen:
                    continue
                seen.add(a["geodb_oid"])
                for p in polys:
                    zg.append(p.buffer(0)); za.append(a)
        zt = STRtree(zg)
        gt = STRtree([Point(r[0], r[1]) for r in rows])
        # Verkehrsflächen: Strassen- und Gleisachsen (OSM) als Band; deckt es einen guten Teil der Parzelle, ist sie kein Bauland
        INV = Transformer.from_crs(4326, 2056, always_xy=True)
        base, band = json.load(open(f"{DST}/{rk}_base.json")), []
        klein = [q[0] for f in glob.glob(f"{DST}/fein/{rk}_*.json") for q in json.load(open(f))["r"]]
        for linien, half in (([f["c"] for f in base["road"]] + klein, 4.5), ([f["c"] for f in base["rail"]], 5)):
            for c_ in linien:
                for l in c_:
                    x = y = 0; pts = []
                    for i in range(0, len(l), 2):
                        x += l[i]; y += l[i + 1]; pts.append((o[0] + x / 1e5, o[1] + y / 1e5))
                    if len(pts) > 1:
                        band.append(LineString(list(zip(*INV.transform(*zip(*pts))))).buffer(half))
        bt = STRtree(band)
        nt = STRtree(baupt)
        zidx, seen = {}, set()
        for f in glob.glob(f"{OFF}/wfs/parz_*.gml"):
            for a, polys in feats(f, "ogd-0404_arv_basis_avzh_liegenschaften_f"):
                if a["objid"] in seen:
                    continue
                seen.add(a["objid"])
                p = max(polys, key=lambda q: q.area)
                if not p.is_valid:
                    p = p.buffer(0)
                    if p.geom_type != "Polygon":
                        continue
                c = p.representative_point()
                lon, lat = TR.transform(c.x, c.y)
                if not (b[0] <= lon <= b[2] and b[1] <= lat <= b[3]):
                    continue
                m2 = num(a["flaechenmass"]) or p.area
                if not (KERN[0] <= lon <= KERN[2] and KERN[1] <= lat <= KERN[3]) and not len(zt.query(c, predicate="within")) and not len(gt.query(p, predicate="contains")):
                    continue  # ausserhalb des Kerns keine Äcker und Wälder ohne Gebäude
                h = zt.query(c, predicate="within")
                zi = -1
                if len(h):
                    z = za[h[0]]
                    k = (z["typ_gde_abkuerzung"], z["typ_gde_bezeichnung"], z["wmix"], num(z["ausnuetzungsziffer_max"]), num(z["baumassenziffer_max"]), num(z["ueberbauungsziffer_max"]), num(z["vollgeschosse_max"]), z["gemeinde"])
                    zi = zidx.setdefault(k, len(zidx))
                g = [rows[i] for i in gt.query(p, predicate="contains")]
                yrs = [r[4] for r in g if r[4] and r[7] > 40]
                rund = 4 * math.pi * p.area / p.length ** 2
                hit = bt.query(p, predicate="intersects")
                verk = 0
                if m2 >= 300 and sum(r[7] for r in g) < 0.1 * m2:
                    q = p.buffer(0)
                    verk = int(rund < 0.3 or (len(hit) and unary_union([band[i] for i in hit]).intersection(q).area > 0.3 * q.area))
                if len(nt.query(p, predicate="contains")):
                    verk = 2  # Bauvorhaben auf der Parzelle gemeldet
                stat[("frei", "verkehr", "bau")[verk]] += 1
                tiles[tkey(lon, lat)]["p"].append([a["nummer"], round(m2), zi, sum(r[7] for r in g), sum(r[7] * max(1, r[6]) for r in g), sum(r[5] for r in g), min(yrs) if yrs else 0, ring_enc(p.exterior.coords, o, 0.15)] + ([verk] if verk else []))
        zonen = [list(k) for k in zidx]
        # übliche Dichte je Zone (Geschossfläche laut GWR / Grundstück) = Median der bebauten Parzellen
        dens = collections.defaultdict(list)
        for t in tiles.values():
            for q in t["p"]:
                if q[2] >= 0 and q[3] > 40 and q[1] > 100:
                    dens[q[2]].append(q[4] / q[1])
        for i, z in enumerate(zonen):
            v = sorted(dens.get(i, []))
            med = v[len(v) // 2] if len(v) >= 15 else 0
            z += [round(med, 3) if med > 0.15 else None, len(v)]
        stat["parz"] = len(seen)
    tot = 0
    pack = collections.defaultdict(dict)  # vier Kacheln in einer Datei, sonst werden es zu viele Dateien
    for (i, j), t in tiles.items():
        pack[i // 2, j // 2][f"{i}_{j}"] = t
    for (i, j), t in pack.items():
        s = json.dumps(t, ensure_ascii=False, separators=(",", ":"))
        tot += len(s)
        open(f"{DST}/pz/{rk}_{i}_{j}.json", "w").write(s)
    R["parz"] = sorted(f"{i}_{j}" for i, j in tiles)
    R["zonen"] = zonen
    R["parzellen"] = rk == "zh"
    print(rk, "Kacheln", len(tiles), round(tot / 1e6, 1), "MB, Parzellen", sum(len(t["p"]) for t in tiles.values()), "Zonenarten", len(zonen),
          "mit AZ/BMZ/ÜZ/VG", [sum(1 for z in zonen if z[k]) for k in (3, 4, 5, 6)])
json.dump(meta, open(f"{DST}/meta.json", "w"), ensure_ascii=False, separators=(",", ":"))
