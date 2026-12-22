"""Baustellen/Brachen (OpenStreetMap via Overture) und Infrastrukturprojekte -> data/<region>_sites.json, data/infra.json
Aufruf:  python3 gen_sites.py <ordner-mit-pkl> <ziel-datenordner>
"""
import sys, json, pickle, os
from shapely import wkb
from shapely.strtree import STRtree

SRC, DST = sys.argv[1], sys.argv[2]
TOOLS = os.path.dirname(os.path.abspath(__file__))
meta = json.load(open(f"{DST}/meta.json"))
lu = pickle.load(open(f"{SRC}/land_use.pkl", "rb"))
# Baustellen, die laut Name kein Wohnungsbau sind
NOHOME = ("schul", "bad ", "badi", "kläranlage", "revitalisierung", "anschluss", "vorfeld", "brücke", "campus", "voliere",
          "physik", "sanitäts", "hallen", "überdeckung", "zone west", "zentrum", "uzh", "swiss re", "tunnel", "strasse a", "css", "etappe 2 bahn")
for rk, R in meta["regions"].items():
    o, b = R["origin"], R["box"]
    areas = pickle.load(open(f"{SRC}/{rk}_areas.pkl", "rb"))
    trees = {k: (STRtree([g for _, g in v]), v) for k, v in areas.items() if v}
    rows = []
    for r in lu:
        if r["_r"] != rk or r["class"] not in ("construction", "brownfield"):
            continue
        g = wkb.loads(r["geometry"])
        if g.geom_type not in ("Polygon", "MultiPolygon"):
            continue
        m2 = g.area * 111320 * 75900
        c = g.representative_point()
        if m2 < 150 or not (b[0] <= c.x <= b[2] and b[1] <= c.y <= b[3]):
            continue
        res = {}
        for k, (t, v) in trees.items():
            h = t.query(c, predicate="within")
            if len(h):
                res[k] = v[h[0]][0]
        if "gem" not in res:
            continue
        n = ((r["names"] or {}).get("primary") or "").strip()
        kind = "brache" if r["class"] == "brownfield" else "andere" if any(w in n.lower() + " " for w in NOHOME) else "bau"
        big = max(g.geoms, key=lambda q: q.area) if g.geom_type == "MultiPolygon" else g
        ring, px, py = [], 0, 0
        for x, y in big.simplify(0.00001).exterior.coords:
            X, Y = round((x - o[0]) * 1e5), round((y - o[1]) * 1e5)
            ring += [X - px, Y - py]; px, py = X, Y
        rows.append({"n": n, "k": kind, "m2": round(m2), "x": round(c.x, 5), "y": round(c.y, 5), "c": ring, **res})
    json.dump(rows, open(f"{DST}/{rk}_sites.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(rk, "Baustellen", len(rows))

infra = []
for p in json.load(open(f"{TOOLS}/infra_src.json")):
    R = meta["regions"][p["region"]]
    poi = json.load(open(f"{DST}/{p['region']}_poi.json"))["rows"]
    pts = [q for q in p.pop("xy", [])]
    for name in p.pop("poi", []):
        hit = [r for r in poi if r[0] in ("oev", "bahn") and r[1] == name]
        if hit:
            pts.append([round(R["origin"][0] + hit[0][3] / 1e5, 5), round(R["origin"][1] + hit[0][4] / 1e5, 5)])
        else:
            print("Haltestelle nicht gefunden:", name, [r[1] for r in poi if r[0] in ("oev", "bahn") and name.split(",")[-1].strip().lower() in r[1].lower() and name.split(",")[0].split()[0].lower() in r[1].lower()][:8])
    p["pts"] = pts
    p["quellen"] = [{"t": t, "u": u} for t, u in p["quellen"]]
    infra.append(p)
json.dump(infra, open(f"{DST}/infra.json", "w"), ensure_ascii=False, indent=1)
