"""Verortet die recherchierten Neubauprojekte (tools/projects_src.json) und schreibt data/projects.json.
Lage: Hausnummer, sonst Mitte der Strasse (als ungefähr markiert) oder Baustelle aus OpenStreetMap.
Mit "gwr" (Adresse im Bundesregister) kommen genaue Lage und amtlicher Baustand dazu. Darum nach build_neubau.py laufen lassen.
Es werden keine Daten erfunden: was in den Quellen fehlt, bleibt leer.
Aufruf: python3 build_projects.py <ordner-mit-pkl> data/
"""
import sys, json, pickle
import adr as adrdatei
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
# Abgleich mit den Projektseiten der Anbieter (tools/original/): was dort steht, geht vor
ORIG = json.load(open(f"{TOOLS}/original_src.json"))


def abgleich(p):
    o = ORIG.get(p["id"])
    if not o:
        return p
    p = dict(p)
    s = dict(o.get("set") or {})
    k = {"mail": s.pop("mail", None), "wer": s.pop("wer", None)}
    if any(k.values()):
        p["kontakt"] = {**(p.get("kontakt") or {}), **{a: b for a, b in k.items() if b and (a == "wer" or not (p.get("kontakt") or {}).get("mail"))}}
    for f in ("bauherr", "architekt"):
        if p.get(f):
            s.pop(f, None)
    if s.get("hinweis") and p.get("hinweis"):
        s["hinweis"] = p["hinweis"].rstrip() + " " + s["hinweis"]
    neu, alt = o.get("whg") or [], p.get("whg") or []
    if neu:
        neu = [dict(w) for w in neu]
        preisneu = any(x[0] == "Kaufpreise" for x in o["korr"])
        rest = []
        for a in alt:  # bekannte Angaben (Preis, Merkmale) zur gleichen Wohnung behalten
            t = [w for w in neu if "_" not in w and w.get("z") == a.get("z") and w.get("m") and a.get("m") and abs(w["m"] - a["m"]) <= 1 and (not w.get("p") or not a.get("p") or w["p"] == a["p"])]
            t.sort(key=lambda w: (w.get("p") != a.get("p"), a.get("lage", "?") not in w.get("lage", ""), w["m"] != a["m"]))
            if t:
                w = t[0]
                w["_"] = 1
                if a.get("typ"):
                    w["typ"] = a["typ"]
                if a.get("p") and not w.get("p") and not preisneu:
                    w["p"], w["u"] = a["p"], a["u"]
                if a.get("mk") and a["mk"] not in w.get("mk", ""):
                    w["mk"] = ", ".join(x for x in (w.get("mk"), a["mk"]) if x)
            elif not (preisneu or len(neu) >= .9 * (s.get("wohnungen") or p.get("wohnungen") or 1e9)):
                rest.append(a)
        for w in neu:
            w.pop("_", None)
            l = w.get("lage", "")
            if "typ" not in w:
                if any(x in l for x in ("Attika", "DG", "Dach")):
                    w["typ"] = "Attika oder Dach"
                elif l[:1].isdigit() and "/" not in l and "+" not in l:
                    w["typ"] = "Etage"
        p["whg"] = neu + rest
    p.update({k: v for k, v in s.items() if v is not None})
    if "preisVon" in s and s.get("preisBis") is None:
        p.pop("preisBis", None)
    p["_fix"] = {k: s.get(k) for k in ("preisVon", "preisBis")} if "preisVon" in s else None
    p["ab"] = {k: o[k] for k in ("u", "stand", "st", "ok", "korr", "neu") if o.get(k)}
    return p


projects_src = [abgleich(p) for p in projects_src]
projects = []
SITES = [r for r in pickle.load(open(f"{SRC}/land_use.pkl", "rb")) if r["class"] in ("construction", "brownfield")]
for rk, R in meta["regions"].items():
    o = R["origin"]
    adr = adrdatei.lade(f"{DST}/{rk}_adr.json")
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
            if r["w"] >= 3:
                reg.setdefault(r["adr"], []).append(r)

    def register(p):
        """Eintrag im Bundesregister zur Adresse. Gleiche Strassennamen gibt es in vielen Orten, darum zählt auch die Postleitzahl."""
        geo = p["geo"]
        L = reg.get(geo.get("gwr") or geo.get("bei"), [])
        if geo.get("plz"):
            L = [r for r in L if (r["ort"] or "").startswith(geo["plz"])]
        elif geo.get("gem"):
            L = [r for r in L if r["gem"] == geo["gem"]]
        orte = {r["ort"] for r in L}
        if len(orte) > 1:
            print("REGISTER MEHRDEUTIG", p["id"], p["name"], geo, sorted(orte))
            return None
        b = None
        for r in L:  # laufender Bau vor fertigem Haus, sonst das grösste
            if b is None or ("j" in b and "j" not in r) or r["w"] > b["w"]:
                b = r
        return b

    # --- Projekte verorten ---
    for p in projects_src:
        if p["region"] != rk:
            continue
        geo = p["geo"]
        amt = register(p)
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
        fix = q.pop("_fix", None)
        if fix:
            q.update({k: v for k, v in fix.items() if v})
            if not fix["preisBis"]:
                q.pop("preisBis", None)
        if qm:
            q["ppmVon"], q["ppmBis"] = round(qm[0]), round(qm[-1])
            h = len(qm) // 2
            q["ppmMed"] = round(qm[h] if len(qm) % 2 else (qm[h - 1] + qm[h]) / 2)
        projects.append(q)

with open(f"{DST}/projects.json", "w") as f:  # ein Projekt je Zeile
    f.write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in projects) + "\n]\n")
print("Projekte", len(projects), "von", len(projects_src))
