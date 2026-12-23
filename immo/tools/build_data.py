"""Baut aus den Overture-Auszügen (*.pkl von overture_extract.py) kompakte JSON-Pakete
für die Karten-App: immo/data/<region>_<ebene>.json

Koordinaten: auf 1e-5 Grad (~1 m) gerundet, relativ zum Regionsursprung, delta-codiert.
Aufruf:  python3 build_data.py <ordner-mit-pkl> <ziel-datenordner>
"""
import math
import sys, json, pickle, re, collections, os, glob
import adr as adrdatei
from shapely import wkb
from shapely.geometry import Point, mapping
from shapely.strtree import STRtree

SRC, DST = sys.argv[1], sys.argv[2]
FEIN = 4000  # Kachelgrösse in Metern für Gebäude, kleine Strassen und Wiesen (data/fein/), geladen erst beim Hineinzoomen
MX, MY = 75900, 111320
REG = {
    "zh": {"name": "Zürich", "box": (8.28, 47.20, 8.88, 47.58), "center": (8.5402, 47.3782), "start": (8.43, 47.31, 8.65, 47.45)},
    "lu": {"name": "Luzern", "box": (8.20, 46.98, 8.42, 47.10), "center": (8.3101, 47.0502)},
}
Q = 1e5
RELEASE = "Overture Maps 2026-12-16.0"


def load(n):
    return pickle.load(open(f"{SRC}/{n}.pkl", "rb"))


def enc_line(coords, o):
    out, px, py = [], 0, 0
    for c in coords:
        x, y = round((c[0] - o[0]) * Q), round((c[1] - o[1]) * Q)
        if out and x == px and y == py:
            continue
        out += [x - px, y - py]
        px, py = x, y
    return out


def enc(g, o, tol=0.0):
    if tol:
        g = g.simplify(tol, preserve_topology=True)
    t = g.geom_type
    if t == "Point":
        return "p", [round((g.x - o[0]) * Q), round((g.y - o[1]) * Q)]
    if t == "LineString":
        return "l", [enc_line(g.coords, o)]
    if t == "MultiLineString":
        return "l", [enc_line(l.coords, o) for l in g.geoms]
    if t == "Polygon":
        return "a", [[enc_line(g.exterior.coords, o)] + [enc_line(r.coords, o) for r in g.interiors]]
    if t == "MultiPolygon":
        return "a", [[enc_line(p.exterior.coords, o)] + [enc_line(r.coords, o) for r in p.interiors] for p in g.geoms]
    return None, None


def inbox(g, b):
    x0, y0, x1, y1 = g.bounds
    return not (x1 < b[0] or x0 > b[2] or y1 < b[1] or y0 > b[3])


def nm(r):
    return ((r.get("names") or {}).get("primary") or "").strip()


def dump(path, obj):
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    open(path, "w").write(s)
    print(path, round(len(s) / 1e6, 2), "MB")


# ---------- Grenzen ----------
KREIS_NAME = {"Altstadt": "Kreis 1", "Industriequartier": "Kreis 5"}
divs = load("division_area")
divpts = load("division")
POI_MAP = [
    # (gruppe, kategorien/hierarchie-schlüssel)
    ("bahn", {"train_station", "rail_facility_or_service"}),
    ("oev", {"public_transit_facility_or_service", "ferry_service", "bus_station"}),
    ("einkauf", {"food_and_beverage_store", "convenience_store", "shopping", "discount_store", "department_store",
                 "shopping_mall", "warehouse_club_store", "market", "farmers_market", "grocery_store", "supermarket"}),
    ("apotheke", {"pharmacy_and_drug_store"}),
    ("kita", {"preschool", "child_care_and_day_care", "kindergarten"}),
    ("schule", {"elementary_school", "high_school", "place_of_learning", "education", "college_university",
                "educational_facility", "middle_school", "school"}),
    ("gastro", {"restaurant", "casual_eatery", "cafe", "coffee_shop", "bar", "fast_food_restaurant", "lounge",
                "food_service", "brewery", "smoothie_juice_bar", "bakery"}),
    ("freizeit", {"gym", "sport_or_fitness_facility", "fitness_studio", "swimming_pool", "museum", "theatre_venue",
                  "movie_theater", "library", "sport_field", "sport_court", "playground", "stadium_arena",
                  "cultural_center", "music_venue", "community_center", "sports_and_recreation", "zoo", "beach"}),
    ("gruen", {"park", "garden", "dog_park", "public_plaza"}),
    ("gesundheit", {"hospital", "primary_care_or_general_clinic", "dental_clinic", "pediatric_clinic", "health_care",
                    "medical_service", "outpatient_care_facility"}),
]
# gehören laut Overture zu "Verkehr" oder "Einkauf", sind für die Lagebewertung aber keine Haltestellen oder Läden
POI_OUT = {"automotive_service", "travel_service", "gas_station", "fueling_station", "taxi_or_ride_share_service", "parking", "parking_lot",
           "travel_and_transportation", "ev_charging_station", "airport", "air_transport_facility_or_service", "vehicle_service",
           "auto_dealer", "vehicle_dealer", "rail_facility_or_service"}
GROUP_OF = {}
for g, cats in POI_MAP:
    for c in cats:
        GROUP_OF.setdefault(c, g)

places = load("place")
segs = load("segment")
water = load("water")
landuse = load("land_use")
blds = load("building")
addrs = load("address")

meta = {"release": RELEASE, "regions": {}}
os.makedirs(f"{DST}/fein", exist_ok=True)
for f in glob.glob(f"{DST}/fein/*.json"):
    os.remove(f)

for rk, R in REG.items():
    box, o = R["box"], (R["box"][0], R["box"][1])
    reg = {**({"start": R["start"]} if "start" in R else {}), "key": rk, "name": R["name"], "origin": o, "box": box, "center": R["center"], "q": Q}

    # Gemeinden (localadmin), Kreise (macrohood), Quartiere (neighborhood)
    gem, kreis, quart = [], [], []
    for r in divs:
        if r["country"] != "CH" or r["_r"] != rk:
            continue
        g = wkb.loads(r["geometry"])
        c = g.representative_point()
        if not (box[0] <= c.x <= box[2] and box[1] <= c.y <= box[3]):
            continue
        st = r["subtype"]
        if st == "localadmin":
            gem.append((nm(r), g))
        elif st == "macrohood":
            n = nm(r)
            if n in ("Oberstrass", "Unterstrass"):  # liegen in Kreis 6, doppelt
                continue
            n = KREIS_NAME.get(n, n)
            if n.startswith("Kreis "):  # nur Stadt Zürich; Winterthur zählt als eine Gemeinde
                kreis.append((n, g))
        elif st == "neighborhood":
            quart.append((nm(r), g))
    # Gemeinde Zürich / Luzern selbst ist die Kernstadt
    gem_tree = STRtree([g for _, g in gem])
    pops = collections.defaultdict(int)
    popsrc = {}
    for d in divpts:
        if d["country"] != "CH" or not d.get("population") or d["subtype"] not in ("locality", "localadmin"):
            continue
        p = wkb.loads(d["geometry"])
        for i in gem_tree.query(p, predicate="within"):
            n = gem[i][0]
            if d["population"] > pops[n]:
                pops[n] = d["population"]
                popsrc[n] = nm(d)
    bnd = {"gem": [], "kreis": [], "quart": []}
    quart = []  # Overture-"neighborhoods" sind hier meist Einzelsiedlungen -> nicht verwenden
    for key, arr in (("gem", gem), ("kreis", kreis), ("quart", quart)):
        for n, g in arr:
            t, c = enc(g, o, 0.00008)
            item = {"n": n, "t": t, "c": c, "a": round(g.area * 111.32 * 75.9, 2)}
            if key == "gem":
                item["pop"] = pops.get(n)
                item["popSrc"] = popsrc.get(n)
            bnd[key].append(item)
    print(rk, "Gemeinden", len(gem), "Kreise", len(kreis), "Quartiere", len(quart))

    def locate(pt):
        """Gemeinde / Kreis / Quartier für einen Punkt"""
        res = {}
        for key, arr, tree in (("gem", gem, gem_tree), ("kreis", kreis, kreis_tree), ("quart", quart, quart_tree)):
            if not arr:
                continue
            hit = tree.query(pt, predicate="within")
            if len(hit):
                res[key] = arr[hit[0]][0]
        return res

    kreis_tree = STRtree([g for _, g in kreis]) if kreis else None
    quart_tree = STRtree([g for _, g in quart]) if quart else None
    reg["locate"] = None

    fein = collections.defaultdict(lambda: {"b": [], "r": [], "g": []})

    def kachel(g):
        c = g.centroid
        i, j = int((c.x - o[0]) * MX // FEIN), int((c.y - o[1]) * MY // FEIN)
        return fein[(i, j)] if box[0] <= c.x <= box[2] and box[1] <= c.y <= box[3] else None

    # ---------- Basis: Wasser, Grün, Strassen, Bahn ----------
    base = {"water": [], "river": [], "green": [], "road": [], "rail": []}
    for r in water:
        if r["_r"] != rk:
            continue
        g = wkb.loads(r["geometry"])
        if not inbox(g, box):
            continue
        if g.geom_type in ("Polygon", "MultiPolygon") and r["subtype"] in ("lake", "water", "river", "reservoir", "pond", "canal"):
            if g.area < 2e-8:
                continue
            t, c = enc(g, o, 0.00002)
            base["water"].append({"t": t, "c": c, "n": nm(r)})
        elif g.geom_type in ("LineString", "MultiLineString") and r["subtype"] in ("river", "canal"):
            t, c = enc(g, o, 0.00003)
            base["river"].append({"t": t, "c": c, "n": nm(r)})
    GREEN = {("park", "park"), ("recreation", "recreation_ground"), ("recreation", "playground"), ("recreation", "pitch"),
             ("managed", "grass"), ("cemetery", "cemetery"), ("protected", "nature_reserve"), ("horticulture", "allotments"),
             ("golf", "fairway"), ("horticulture", "garden")}
    for r in landuse:
        if r["_r"] != rk or (r["subtype"], r["class"]) not in GREEN:
            continue
        g = wkb.loads(r["geometry"])
        if g.geom_type not in ("Polygon", "MultiPolygon") or g.area < 5e-9:
            continue
        t, c = enc(g, o, 0.00002)
        k = "park" if r["subtype"] in ("park", "protected", "cemetery") else ("sport" if r["class"] in ("pitch", "playground") else "gras")
        if k == "gras" and not nm(r) or g.area * MX * MY < 1500:
            q = kachel(g)
            if q is not None:
                q["g"].append([c, k, t])
            continue
        base["green"].append({"t": t, "c": c, "n": nm(r), "k": k})
    RANK = {"motorway": 1, "trunk": 1, "primary": 2, "secondary": 3, "tertiary": 4, "residential": 5,
            "living_street": 5, "unclassified": 5, "pedestrian": 6}
    major = []  # für Verkehrsbelastung
    for r in segs:
        if r["_r"] != rk:
            continue
        g = wkb.loads(r["geometry"])
        if r["subtype"] == "road" and r["class"] in RANK:
            t, c = enc(g, o, 0.00001)
            if RANK[r["class"]] >= 5:
                q = kachel(g)
                if q is not None:
                    q["r"].append([c, nm(r), RANK[r["class"]]])
            else:
                base["road"].append({"t": t, "c": c, "n": nm(r), "r": RANK[r["class"]]})
            if RANK[r["class"]] <= 2:
                major.append(enc_line(g.simplify(0.0002).coords, o))
        elif r["subtype"] == "rail" and r["class"] in ("standard_gauge", "narrow_gauge", "tram", "funicular"):
            t, c = enc(g, o, 0.00002)
            base["rail"].append({"t": t, "c": c, "k": "tram" if r["class"] == "tram" else "bahn"})
    base["major"] = major
    base["bnd"] = bnd

    # ---------- POIs ----------
    pois = []
    for r in places:
        if r["_r"] != rk or (r.get("confidence") or 0) < 0.55:
            continue
        if r.get("operating_status") and r["operating_status"] != "open":
            continue
        cat = r.get("basic_category")
        grp = GROUP_OF.get(cat)
        if not grp:
            hier = ((r.get("taxonomy") or {}).get("hierarchy") or [])
            for h in reversed(hier):
                if h in GROUP_OF:
                    grp = GROUP_OF[h]
                    break
        if not grp or cat in POI_OUT:
            continue
        p = wkb.loads(r["geometry"])
        if not (box[0] <= p.x <= box[2] and box[1] <= p.y <= box[3]):
            continue
        n = nm(r)
        # Haltestellen ohne Namen sind wertlos
        if grp in ("oev", "bahn") and not n:
            continue
        # In den Quelldaten heissen auch entfernte Haltestellen "Zürich HB"
        if grp in ("oev", "bahn") and n in ("Zürich HB", "Zürich Hauptbahnhof", "Zürich, HB", "Zürich, Hauptbahnhof") and math.hypot((p.x - 8.5403) * 75900, (p.y - 47.3779) * 111320) > 900:
            continue
        pois.append([grp, n, cat or "", round((p.x - o[0]) * Q), round((p.y - o[1]) * Q)])
    print(rk, "POIs", len(pois), collections.Counter(p[0] for p in pois))
    dump(f"{DST}/{rk}_poi.json", {"cols": ["g", "n", "cat", "x", "y"], "rows": pois})

    # ---------- Gebäude ----------
    nbld, siedl = 0, set()
    resid = []
    RES = {"apartments", "house", "detached", "residential", "terrace", "semidetached_house"}
    for r in blds:
        if r["_r"] != rk:
            continue
        g = wkb.loads(r["geometry"])
        if g.geom_type not in ("Polygon", "MultiPolygon"):
            continue
        area_m2 = g.area * 111320 * 75900
        if area_m2 < 15:
            continue
        t, c = enc(g, o, 0.000008)
        if not c:
            continue
        h = r.get("height")
        fl = r.get("num_floors")
        cl = r.get("class") or ""
        q = kachel(g)
        if q is None:
            continue
        nbld += 1
        q["b"].append([c[0] if t == "a" and len(c) == 1 else c, round(h, 1) if h else 0, fl or 0, cl, round(area_m2)])
        if area_m2 >= 60:  # Siedlungsraster 200 m für die Preisfläche
            p0 = g.centroid
            a_, b_ = int((p0.x - o[0]) * MX // 200), int((p0.y - o[1]) * MY // 200)
            siedl |= {(a_ + i, b_ + j) for i in (-1, 0, 1) for j in (-1, 0, 1)}
        if (cl in RES or (not cl and area_m2 > 80)) and area_m2 > 60:
            cp = g.representative_point()
            resid.append((round(cp.x, 6), round(cp.y, 6), cl, round(area_m2), fl or 0, round(h, 1) if h else 0))
    z = sorted((a_ + 5) * 1000 + b_ + 5 for a_, b_ in siedl)
    base["settle"] = [z[0]] + [b_ - a_ for a_, b_ in zip(z, z[1:])] if z else []
    dump(f"{DST}/{rk}_base.json", base)
    tot = 0
    for (i, j), q in fein.items():
        s = json.dumps(q, ensure_ascii=False, separators=(",", ":"))
        tot += len(s)
        open(f"{DST}/fein/{rk}_{i}_{j}.json", "w").write(s)
    reg["fein"] = sorted(f"{i}_{j}" for i, j in fein)
    print(rk, "Gebäude", nbld, "Kacheln", len(fein), round(tot / 1e6, 1), "MB, grösste", round(max(os.path.getsize(f"{DST}/fein/{rk}_{i}_{j}.json") for i, j in fein) / 1e6, 2))
    pickle.dump(resid, open(f"{SRC}/{rk}_resid.pkl", "wb"))

    # ---------- Adressen (Suchindex) ----------
    streets = collections.defaultdict(list)
    for r in addrs:
        if r["_r"] != rk or not r.get("street"):
            continue
        p = wkb.loads(r["geometry"])
        if not (box[0] <= p.x <= box[2] and box[1] <= p.y <= box[3]):
            continue
        ort = ((r.get("address_levels") or [{}])[0] or {}).get("value") or ""
        key = (r["street"], r.get("postcode") or "", ort)
        streets[key].append([r.get("number") or "", round((p.x - o[0]) * Q), round((p.y - o[1]) * Q)])
    adr = [[s, plz, ort, sorted(v, key=lambda a: (len(a[0]), a[0]))] for (s, plz, ort), v in streets.items()]
    print(rk, "Strassen", len(adr), "Adressen", sum(len(a[3]) for a in adr))
    dump(f"{DST}/{rk}_adr.json", adrdatei.packe(adr))

    # Region-Metadaten + Ortszuordnung für spätere Schritte
    reg["gemeinden"] = sorted([{"n": b["n"], "pop": b.get("pop"), "popSrc": b.get("popSrc"), "km2": b["a"]} for b in bnd["gem"]], key=lambda x: x["n"])
    reg["kreise"] = sorted((b["n"] for b in bnd["kreis"]), key=lambda n: int(re.sub(r"\D", "", n) or 0))
    reg["quartiere"] = sorted(b["n"] for b in bnd["quart"])
    meta["regions"][rk] = reg
    pickle.dump({"gem": gem, "kreis": kreis, "quart": quart}, open(f"{SRC}/{rk}_areas.pkl", "wb"))

for r in meta["regions"].values():
    r.pop("locate", None)
dump(f"{DST}/meta.json", meta)
