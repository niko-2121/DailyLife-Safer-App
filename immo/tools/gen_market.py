"""Erzeugt
  data/projects.json        – recherchierte Neubauprojekte (echte Quellen, Lage über Adressindex)
  data/<region>_listings.json – SYNTHETISCHE Beispielinserate (klar markiert, keine Marktdaten)

Die Beispielinserate liegen auf echten Wohngebäuden (Overture), Preise folgen einem
einfachen Annahmemodell (Grundpreis je Gemeinde/Kreis x Alter x Zustand x Lage x Zufall).
Sie dienen nur zum Ausprobieren von Filtern, Vergleichsmodell und Dashboard, bis echte
Inserate importiert werden.
Aufruf: python3 gen_market.py <ordner-mit-pkl> <datenordner>
"""
import sys, json, pickle, random, math, datetime
from shapely import wkb
from shapely.geometry import Point, shape
from shapely.strtree import STRtree
from shapely.ops import unary_union

SRC, DST = sys.argv[1], sys.argv[2]
TOOLS = sys.path[0]
random.seed(42)
meta = json.load(open(f"{DST}/meta.json"))
TODAY = datetime.date(2026, 12, 22)

# Annahmen: Grundpreis Eigentumswohnung CHF/m², Bestand mittleres Alter, Stand Ende 2026
BASE = {
    "Kreis 1": 24500, "Kreis 2": 20500, "Kreis 3": 16500, "Kreis 4": 16000, "Kreis 5": 17000, "Kreis 6": 19000,
    "Kreis 7": 22000, "Kreis 8": 21500, "Kreis 9": 14500, "Kreis 10": 16000, "Kreis 11": 13500, "Kreis 12": 13000,
    "Küsnacht (ZH)": 17500, "Zollikon": 18000, "Erlenbach (ZH)": 17000, "Zumikon": 15500, "Kilchberg (ZH)": 16500,
    "Rüschlikon": 16000, "Adliswil": 12500, "Dübendorf": 11800, "Wallisellen": 12000, "Opfikon": 11500,
    "Schlieren": 11000, "Urdorf": 10500, "Regensdorf": 9800, "Volketswil": 9800, "Kloten": 9600, "Rümlang": 9500,
    "Luzern": 11800, "Kriens": 9600, "Horw": 10800, "Meggen": 13800, "Emmen": 8200, "Ebikon": 8700,
    "Adligenswil": 9600, "Hergiswil (NW)": 12200, "Udligenswil": 8600, "Dierikon": 8100, "Stansstad": 10500,
}
DEFAULT = {"zh": 9800, "lu": 8800}
PORTALE = ["Beispielportal A", "Beispielportal B", "Beispielportal C", "Makler-Website (Beispiel)"]
ZUST = ["neuwertig", "renoviert", "teilsaniert", "unsaniert"]


def lonlat(x, y, o):
    return o[0] + x / 1e5, o[1] + y / 1e5


projects_src = json.load(open(f"{TOOLS}/projects_src.json"))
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

    # Adressen in ein Raster für "nächste Adresse"
    grid = {}
    for s, plz, ort, nums in adr:
        for n, x, y in nums:
            if n:
                grid.setdefault((x // 300, y // 300), []).append((x, y, f"{s} {n}", plz, ort))

    def nearest_addr(lon, lat):
        x, y = (lon - o[0]) * 1e5, (lat - o[1]) * 1e5
        gx, gy = int(x // 300), int(y // 300)
        best, bd = None, 1e18
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for a in grid.get((gx + dx, gy + dy), ()):
                    d = (a[0] - x) ** 2 + (a[1] - y) ** 2
                    if d < bd:
                        bd, best = d, a
        return best if bd < 80 ** 2 * 1.0 else None

    # --- Projekte verorten (Mittelpunkt der Strasse) ---
    for p in projects_src:
        if p["region"] != rk:
            continue
        geo = p["geo"]
        if "osm" in geo:  # Schwerpunkt der Baustelle aus OpenStreetMap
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
            text, appr = (f"{geo['street']} {geo['nr']}, {geo['plz']}", False) if geo.get("nr") else (f"Mitte der Strasse {geo['street']}, {geo['plz']}", True)
        lon += geo.get("dx", 0) / 75900
        q = {k: v for k, v in p.items() if k != "geo"}
        q.update({"lon": round(lon, 6), "lat": round(lat, 6), "lageUngefaehr": appr, "lageText": text,
                  "erhoben": "2026-12-22", **locate(lon, lat)})
        projects.append(q)

    # --- Lagefaktoren ---
    base = json.load(open(f"{DST}/{rk}_base.json"))

    def dec(c):
        out, x, y = [], 0, 0
        for i in range(0, len(c), 2):
            x += c[i]; y += c[i + 1]
            out.append(lonlat(x, y, o))
        return out

    lakes = []
    for w in base["water"]:
        for poly in w["c"]:
            ring = dec(poly[0])
            if len(ring) > 3:
                from shapely.geometry import Polygon
                pg = Polygon(ring)
                if pg.area > 2e-5:
                    lakes.append(pg)
    lake = unary_union(lakes) if lakes else None
    from shapely.geometry import LineString
    majors = unary_union([LineString(dec(m)) for m in base["major"] if len(m) >= 4])
    cx, cy = R["center"]

    resid = pickle.load(open(f"{SRC}/{rk}_resid.pkl", "rb"))
    random.shuffle(resid)
    n_act, n_hist = (430, 520) if rk == "zh" else (170, 210)
    listings, nid = [], 0
    for i, (lon, lat, cl, m2, fl, h) in enumerate(resid):
        if len(listings) >= n_act + n_hist:
            break
        loc = locate(lon, lat)
        g = loc.get("gem")
        if not g:
            continue
        key = loc.get("kreis") if g in ("Zürich",) else g
        if g == "Zürich" and not loc.get("kreis"):
            continue
        a = nearest_addr(lon, lat)
        if not a:
            continue
        p = Point(lon, lat)
        dlake = p.distance(lake) * 90000 if lake else 9999
        droad = p.distance(majors) * 90000
        dcent = math.hypot((lon - cx) * 75900, (lat - cy) * 111320)
        house = cl in ("house", "detached", "semidetached_house", "terrace") or (not cl and m2 < 160 and random.random() < 0.5)
        mfh = (not house) and m2 > 350 and random.random() < 0.06
        if house:
            typ = "EFH"
            area = random.choice([110, 125, 140, 150, 165, 180, 200, 230])
            rooms = 4.5 + random.choice([0, 0, 1, 1, 2])
        elif mfh:
            typ = "MFH"
            area = int(m2 * max(fl or 4, 3) * 0.75 / 10) * 10
            rooms = round(area / 30) + 0.0
        else:
            typ = "ETW"
            rooms = random.choice([1.5, 2.5, 2.5, 3.5, 3.5, 3.5, 4.5, 4.5, 4.5, 5.5])
            area = int(rooms * random.uniform(22, 30) + random.uniform(-6, 10))
        neu = random.random() < 0.14
        year = random.randint(2025, 2027) if neu else random.choice(
            [random.randint(1890, 1945), random.randint(1946, 1979), random.randint(1980, 2004), random.randint(2005, 2023)])
        age = 2026 - year
        if neu:
            zust = "neuwertig"
        elif age < 15:
            zust = random.choice(["neuwertig", "renoviert"])
        else:
            zust = random.choices(ZUST[1:], weights=[4, 3, 3])[0]
        f = 1.0
        f *= 1.16 if neu else (1.07 if age < 10 else 1.0 if age < 30 else 0.93)
        f *= {"neuwertig": 1.03, "renoviert": 1.04, "teilsaniert": 0.98, "unsaniert": 0.88}[zust]
        if year < 1940 and zust == "renoviert":
            f *= 1.04  # Altbau-Charme
        f *= (area / 100) ** -0.07
        f *= 1.09 if dlake < 400 else 1.04 if dlake < 900 else 1.0
        f *= 0.94 if droad < 40 else 0.98 if droad < 100 else 1.0
        au = random.choices([1, 2, 3, 4], weights=[1, 3, 5, 2] if neu else [3, 6, 3, 1])[0]
        f *= {1: 0.94, 2: 1.0, 3: 1.06, 4: 1.13}[au]
        merk = [m for m, p in (("Balkon", .7), ("Lift", .5), ("Minergie", .5 if neu else .08), ("Parkplatz", .5), ("Aussicht", .2)) if random.random() < p]
        etage = None if typ != "ETW" else random.randint(0, max(1, (fl or 4) - 1))
        if etage is not None:
            f *= 1 + min(etage, 6) * 0.008
        if typ == "EFH":
            f *= 0.95
        if typ == "MFH":
            f *= 0.68
        hist = len(listings) >= n_act
        if hist:
            d = TODAY - datetime.timedelta(days=random.randint(95, 1000))
        else:
            d = TODAY - datetime.timedelta(days=random.randint(1, 90))
        t_years = (d - TODAY).days / 365
        f *= 1.03 ** t_years  # Preisentwicklung ~ +3 %/Jahr
        ppm = BASE.get(key, DEFAULT[rk]) * f * math.exp(random.gauss(0, 0.075))
        price = int(round(area * ppm / 5000) * 5000)
        nid += 1
        it = {
            "id": f"{rk}-b{nid:04d}", "demo": True, "typ": typ, "neubau": neu, "zimmer": rooms, "flaeche": area,
            "baujahr": year, "zustand": zust, "ausst": au, "merk": merk, "etage": etage, "preis": price, "datum": d.isoformat(),
            "status": "historisch" if hist else "aktiv", "anbieter": random.choice(["Beispiel Immobilien AG", "Muster Treuhand", "Privat (Beispiel)", "Beispiel Makler GmbH"]),
            "portal": random.choice(PORTALE), "verfuegbar": "nach Vereinbarung" if random.random() < 0.6 else (TODAY + datetime.timedelta(days=random.randint(30, 300))).strftime("%m.%Y"),
            "adresse": a[2], "plz": a[3], "ort": a[4], "lon": lon, "lat": lat, **loc,
            "grund": random.choice([350, 420, 500, 600, 750, 900]) if typ == "EFH" else None,
        }
        # bewusst eingebaute Datenprobleme für die Qualitätsprüfung
        r = random.random()
        if r < 0.04:
            it["baujahr"] = None
        elif r < 0.06:
            it["ausst"] = None
        elif r < 0.068:
            it["flaeche"] = it["flaeche"] * 10  # Tippfehler-Ausreisser
        listings.append(it)
    # Dubletten: gleiches Objekt auf zweitem Portal
    act = [x for x in listings if x["status"] == "aktiv"]
    for x in random.sample(act, int(len(act) * 0.06)):
        nid += 1
        y = dict(x)
        y["id"] = f"{rk}-b{nid:04d}"
        y["portal"] = random.choice([p for p in PORTALE if p != x["portal"]])
        y["preis"] = int(round(x["preis"] * random.uniform(0.985, 1.015) / 5000) * 5000)
        y["flaeche"] = x["flaeche"] + random.choice([0, 0, 1, -1])
        y["lon"] += random.uniform(-0.00008, 0.00008)
        y["lat"] += random.uniform(-0.00006, 0.00006)
        listings.append(y)
    for x in listings:
        x["lon"], x["lat"] = round(x["lon"], 6), round(x["lat"], 6)
    print(rk, "Inserate", len(listings))
    json.dump({"hinweis": "SYNTHETISCHE BEISPIELDATEN – keine echten Inserate", "erzeugt": TODAY.isoformat(),
               "annahmen": {"grundpreis_chf_m2": {k: v for k, v in BASE.items()}, "trend_pro_jahr": 0.03},
               "rows": listings}, open(f"{DST}/{rk}_listings.json", "w"), ensure_ascii=False, separators=(",", ":"))

json.dump(projects, open(f"{DST}/projects.json", "w"), ensure_ascii=False, indent=1)
print("Projekte", len(projects))
