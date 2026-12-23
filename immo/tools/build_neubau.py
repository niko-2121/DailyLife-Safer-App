"""Fertige Mehrfamilienhäuser seit 2020 aus dem Eidg. Gebäude- und Wohnungsregister (BFS, amtlich).
Schreibt data/<region>_fertig.json und trägt in data/<region>_bau.json ein, ob ein Vorhaben ein Mehrfamilienhaus enthält.
Mehrfamilienhaus = Gebäude mit mindestens 3 Wohnungen.
Aufruf: python3 build_neubau.py <pkl-ordner> <amtlich-ordner> data/   (nach build_official.py)
"""
import sys, csv, json, pickle, collections
from pyproj import Transformer
from shapely.geometry import Point
from shapely.strtree import STRtree

SRC, OFF, DST = sys.argv[1:4]
AB, MINW = 2020, 3
TR = Transformer.from_crs(2056, 4326, always_xy=True)
MX, MY = 75900, 111320
meta = json.load(open(f"{DST}/meta.json"))
num = lambda s: int(float(s)) if s else 0

for rk, R in meta["regions"].items():
    b, o = R["box"], R["origin"]
    trees = {k: (STRtree([g for _, g in v]), v) for k, v in pickle.load(open(f"{SRC}/{rk}_areas.pkl", "rb")).items() if v}

    def locate(lon, lat):
        p, res = Point(lon, lat), {}
        for k, (t, v) in trees.items():
            h = t.query(p, predicate="within")
            if len(h):
                res[k] = v[h[0]][0]
        return res

    ag = collections.defaultdict(list)
    for st, plz, ort, nums in json.load(open(f"{DST}/{rk}_adr.json")):
        for n, x, y in nums:
            px, py = x / 1e5 * MX, y / 1e5 * MY
            ag[(int(px // 100), int(py // 100))].append((px, py, f"{st} {n}".strip(), f"{plz} {ort}".strip()))

    def nah(lon, lat):
        px, py = (lon - o[0]) * MX, (lat - o[1]) * MY
        c = [((q[0] - px) ** 2 + (q[1] - py) ** 2, q) for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2) for q in ag.get((int(px // 100) + i, int(py // 100) + j), [])]
        if not c:
            return "", ""
        d, q = min(c, key=lambda z: z[0])
        return ("" if d < 900 else "bei ") + q[2], q[3]

    fert, wohn = [], collections.defaultdict(list)
    for r in csv.DictReader(open(f"{OFF}/src/gwr_{rk}.csv", encoding="utf-8-sig"), delimiter="\t"):
        w = num(r["GANZWHG"])
        if w and r["GKODE"] and r["GSTAT"] == "1004" and int(r["EGID"]) % 7 == 0:  # Stichprobe von Wohnhäusern
            lon, lat = TR.transform(float(r["GKODE"]), float(r["GKODN"]))
            if b[0] <= lon <= b[2] and b[1] <= lat <= b[3]:
                loc = locate(lon, lat)
                if "gem" in loc:
                    wohn[loc.get("kreis") or loc["gem"]].append([round(lon, 5), round(lat, 5)])
        if w < MINW or not r["GKODE"]:
            continue
        x, y = float(r["GKODE"]), float(r["GKODN"])
        if r["GSTAT"] == "1004" and num(r["GBAUJ"]) >= AB:
            lon, lat = TR.transform(x, y)
            if b[0] <= lon <= b[2] and b[1] <= lat <= b[3]:
                loc = locate(lon, lat)
                if "gem" in loc:
                    fert.append({"x": x, "y": y, "lon": lon, "lat": lat, "j": num(r["GBAUJ"]), "w": w, "f": num(r["GASTW"]), "e": int(r["EGID"]), "t": r["GBEZ"].strip(), "p": r["LPARZ"], "g": loc["gem"], "k": loc.get("kreis")})
    # gleiche Überbauung: gleiches Baujahr, höchstens 60 m auseinander
    par = list(range(len(fert)))

    def find(i):
        while par[i] != i:
            par[i] = par[par[i]]; i = par[i]
        return i

    cell = collections.defaultdict(list)
    for i, q in enumerate(fert):
        cx, cy = int(q["x"] // 60), int(q["y"] // 60)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in cell[(cx + dx, cy + dy)]:
                    if fert[j]["j"] == q["j"] and (fert[j]["x"] - q["x"]) ** 2 + (fert[j]["y"] - q["y"]) ** 2 < 3600:
                        par[find(i)] = find(j)
        cell[(cx, cy)].append(i)
    grp = collections.defaultdict(list)
    for i, q in enumerate(fert):
        grp[find(i)].append(q)
    rows = []
    for v in grp.values():
        big = max(v, key=lambda q: q["w"])
        name = next((q["t"] for q in sorted(v, key=lambda q: -q["w"]) if len(q["t"]) > 3), "")
        rows.append([round(big["lon"], 5), round(big["lat"], 5), big["j"], sum(q["w"] for q in v), len(v), max(q["f"] for q in v), big["g"], big["k"], big["e"], name, *nah(big["lon"], big["lat"]), big["p"]])
    rows.sort(key=lambda q: (-q[2], -q[3]))
    json.dump({"cols": ["lon", "lat", "j", "w", "n", "f", "gem", "kreis", "egid", "name", "adr", "ort", "parz"], "rows": rows}, open(f"{DST}/{rk}_fertig.json", "w"), ensure_ascii=False, separators=(",", ":"))

    # laufende Vorhaben: enthält die Gruppe ein Mehrfamilienhaus?
    B = json.load(open(f"{DST}/{rk}_bau.json"))
    if "mfh" in B["cols"]:
        k = B["cols"].index("mfh"); B["cols"].pop(k); [q.pop(k) for q in B["rows"]]
    e = {int(r["EGID"]): num(r["GANZWHG"]) for r in csv.DictReader(open(f"{OFF}/src/gwr_{rk}.csv", encoding="utf-8-sig"), delimiter="\t")}
    ie = B["cols"].index("egid")
    B["cols"].append("mfh")
    for q in B["rows"]:  # egid = grösstes Gebäude der Gruppe
        q.append(1 if e.get(q[ie], 0) >= MINW else 0)
    alle = sorted(p for v in wohn.values() for p in v)
    pick = lambda v, n: sorted(v)[::max(1, len(v) // n)][:n]
    B["ref"] = {"alle": pick(alle, 200), "gebiet": {k: pick(v, 12) for k, v in sorted(wohn.items())}}  # Vergleichsorte
    json.dump(B, open(f"{DST}/{rk}_bau.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(rk, "fertig:", len(rows), "Überbauungen,", sum(q[3] for q in rows), "Wohnungen; laufend mit MFH:", sum(q[-1] for q in B["rows"]), "von", len(B["rows"]))
