"""Verortet die recherchierten Neubauprojekte (tools/projects_src.json) und schreibt data/projects.json.
Lage: Hausnummer, sonst Mitte der Strasse (als ungefähr markiert) oder Baustelle aus OpenStreetMap.
Mit "gwr" (Adresse im Bundesregister) kommen genaue Lage und amtlicher Baustand dazu. Darum nach build_neubau.py laufen lassen.
Es werden keine Daten erfunden: was in den Quellen fehlt, bleibt leer.
Aufruf: python3 build_projects.py <ordner-mit-pkl> data/
"""
import sys, json, pickle
from shapely import wkb
from shapely.geometry import Point
from shapely.strtree import STRtree

SRC, DST = sys.argv[1], sys.argv[2]
TOOLS = sys.path[0]
meta = json.load(open(f"{DST}/meta.json"))


def lonlat(x, y, o):
    return o[0] + x / 1e5, o[1] + y / 1e5


projects_src = json.load(open(f"{TOOLS}/projects_src.json"))
# Fakten von novanest.ch (Stand je Eintrag im Feld "stand"), gleiches Format, Lage teils schon mit Koordinaten
projects_src += json.load(open(f"{TOOLS}/novanest_src.json"))
projects = []
SITES = [r for r in pickle.load(open(f"{SRC}/land_use.pkl", "rb")) if r["class"] in ("construction", "brownfield")]
for rk, R in meta["regions"].items():
    o = R["origin"]
    adr = json.load(open(f"{DST}/{rk}_adr.json"))
    areas = pickle.load(open(f"{SRC}/{rk}_areas.pkl", "rb"))
    trees = {k: (STRtree([g for _, g in v]), v) for k, v in areas.items() if v}

    def locate(lon, lat):
        p, res = Point(lon, lat), {}
        for k, (t, v) in trees.items():
            h = t.query(p, predicate="within")
            if len(h):
                res[k] = v[h[0]][0]
        return res

    # amtliche Einträge (Bundesregister) nach Adresse, für Lage und Abgleich des Baustands
    reg = {}
    for f in ("fertig", "bau"):
        D = json.load(open(f"{DST}/{rk}_{f}.json"))
        for r in D["rows"]:
            r = dict(zip(D["cols"], r))
            if r["w"] >= 3 and (r["adr"] not in reg or ("j" in reg[r["adr"]] and f == "bau") or r["w"] > reg[r["adr"]]["w"]):
                reg[r["adr"]] = r

    # --- Projekte verorten ---
    for p in projects_src:
        if p["region"] != rk:
            continue
        geo = p["geo"]
        amt = reg.get(geo.get("gwr") or geo.get("bei"))
        if (geo.get("gwr") or geo.get("bei")) and not amt:
            print("REGISTER FEHLT", p["name"])
        if amt:
            lon, lat, text, appr = amt["lon"], amt["lat"], "bei " + amt["adr"].replace("bei ", ""), "bei" in geo
        elif "lon" in geo:  # Lage vom amtlichen Adressdienst; "ohne" = nur Ort bekannt
            lon, lat, text, appr = geo["lon"], geo["lat"], geo["t"], bool(geo.get("ungenau") or geo.get("ohne"))
        elif "osm" in geo:  # Schwerpunkt der Baustelle aus OpenStreetMap
            hit = [r for r in SITES if r["_r"] == rk and ((r["names"] or {}).get("primary") == geo["osm"])]
            if not hit:
                print("NICHT GEFUNDEN", p["name"]); continue
            c = wkb.loads(hit[0]["geometry"]).representative_point()
            lon, lat, text, appr = c.x, c.y, geo["t"] + " (OpenStreetMap)", False
        else:
            pts = sorted((x, y) for a in adr if a[0] == geo["street"] and a[1] == geo["plz"] for n, x, y in a[3] if geo.get("nr") in (None, n))
            if not pts:
                print("NICHT GEFUNDEN", p["name"]); continue
            lon, lat = lonlat(*pts[len(pts) // 2], o)
            text, appr = (("bei " if geo.get("ungenau") else "") + f"{geo['street']} {geo['nr']}, {geo['plz']}", bool(geo.get("ungenau"))) if geo.get("nr") else (f"Mitte der Strasse {geo['street']}, {geo['plz']}", True)
        if not amt:
            lon += geo.get("dx", 0) / 75900
        q = {k: v for k, v in p.items() if k != "geo"}
        q.update({"lon": round(lon, 6), "lat": round(lat, 6), "lageUngefaehr": appr, "lageText": text,
                  "erhoben": p.get("stand") if p.get("nn") else "2026-12-23", **locate(lon, lat)})
        ort = q.pop("ort", None)
        if not q.get("gem") and ort:  # knapp ausserhalb der geladenen Gemeindegrenzen
            q["gem"] = ort
        if geo.get("ohne"):
            q["ohneLage"] = True
            q.pop("kreis", None)  # Mittelpunkt des Orts sagt nichts über den Kreis
            if p.get("kreis"):
                q["kreis"] = p["kreis"]
        q["plz"] = (amt["ort"][:4] if amt else geo.get("plz") or None)
        if amt and "gwr" in geo:
            q["reg"] = {"egid": amt["egid"], "w": amt["w"], "n": amt["n"], **({"j": amt["j"]} if "j" in amt else {"s": amt["s"]})}
        # Kaufpreis je m² aus den einzelnen Wohnungen (Angebotspreise)
        W = q.get("whg") or []
        pr, qm = [w["p"] for w in W if w.get("p")], sorted(w["p"] / w["m"] for w in W if w.get("p") and w.get("m"))
        if pr:
            alle = pr + [q[k] for k in ("preisVon", "preisBis") if q.get(k)]
            q["preisVon"], q["preisBis"] = min(alle), max(alle)
            if q["preisBis"] == q["preisVon"]:
                del q["preisBis"]
        if qm:
            q["ppmVon"], q["ppmBis"] = round(qm[0]), round(qm[-1])
            h = len(qm) // 2
            q["ppmMed"] = round(qm[h] if len(qm) % 2 else (qm[h - 1] + qm[h]) / 2)
        projects.append(q)

json.dump(projects, open(f"{DST}/projects.json", "w"), ensure_ascii=False, indent=1)
print("Projekte", len(projects), "von", len(projects_src))
