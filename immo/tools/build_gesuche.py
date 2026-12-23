"""Baugesuche für Mehrfamilienhäuser aus dem Amtsblatt des Kantons Zürich (offene Daten) -> data/zh_gesuche.json
Quelle: Statistisches Amt Kanton Zürich, Datensatz 2982, täglich neu
https://www.web.statistik.zh.ch/ogd/daten/ressourcen/KTZH_00002982_00006183.csv
Auswahl: Neubau, Ersatzneubau oder zusätzliche Wohnungen in Häusern ab 3 Wohnungen. Lage über Parzellennummer, sonst Adresse.
Mehrere Ausschreibungen zur gleichen Parzelle werden zusammengefasst, die neuste zählt.
Aufruf (nach build_neubau.py und build_official.py): python3 build_gesuche.py <baugesuche.csv> <ordner-mit-pkl> data/
"""
import sys, csv, json, re, glob, math, pickle, collections
import adr as adrdatei
from shapely.geometry import Point, Polygon
from shapely.strtree import STRtree

CSV, SRC, DST = sys.argv[1:4]
csv.field_size_limit(10**7)
meta = json.load(open(f"{DST}/meta.json"))
R = meta["regions"]["zh"]
o = R["origin"]

WORT = {w: i for i, w in enumerate("null ein zwei drei vier fünf sechs sieben acht neun zehn elf zwölf".split())}
WORT |= {"eine": 1, "einem": 1, "einer": 1, "eines": 1, "zweier": 2, "dreier": 3}
Z = r"(\d{1,3}|" + "|".join(sorted((w for w in WORT if w != "null"), key=len, reverse=True)) + r")"
zahl = lambda s: int(s) if s.isdigit() else WORT[s.lower()]
OBJ = r"(mehrfamilien|\bmfh|wohnsiedlung|wohnüberbauung|arealüberbauung|wohnh[aä]us|wohngebäude|wohnbau|wohn- (?:und|/) ?gesch|wohn- und gewerbe|terrassenh[aä]us|(?:" + Z + r"|\d+)[- ]?familienh[aä]us|\d+ (?:\w+ )?wohnungen|\d+ wohneinheiten)"
NEU = r"(neubau|ersatzbau|ersatzneubau|neuerstellung|erstellung|überbauung|neu-? und umbau|neubauten)"
STOPP = r"\b(auf|bei|beim|an|am|vor|zu|zum|für|neben|hinter|garage|garagen\w*|carport|mobilfunk\w*|antenne\w*|parkpl\w+|pergola|wintergarten|balkon\w*|lift\w*|velo\w*|schwimmb\w*|pool\w*|stützmauer\w*|erdsonde\w*|wärmepumpe\w*|gartenh\w*|geräteh\w*|unterstand|heizung\w*|dachgauben?|sitzpl\w+|zaun|containe\w*|einfamilienh\w*|efh|doppel\w*|zweifamilien\w*)\b"


def whg(t):
    """Zahl der Wohnungen, wenn sie im Text steht."""
    n = [zahl(a) for a in re.findall(r"(?<![\w.,-])" + Z + r"[ -](?:[\w½-]+[- ]){0,2}?(?:\w*wohnungen|\w*wohneinheiten|wohnung\b|whg\b|we\b)", t, re.I)]
    f = [zahl(a) for a in re.findall(r"(?<!\w)" + Z + r"[- ]?familienh[aä]us", t, re.I)]
    h = [zahl(a) for a in re.findall(r"(?<![\w.-])" + Z + r" (?:neue[nr]? )?(?:mehrfamilienh[aä]user\w*|mfh)", t, re.I)]
    if n and re.search(r"\b(je|à|jeweils)\s+(?:\w+ )?" + Z + r"[ -](?:\w+ )?wohn", t, re.I):
        return max(n) * h[0] if h and len(n) == 1 else None
    return max(n + f, default=None)


def art(t):
    """Neubau / Ersatz / Ausbau oder None, wenn kein Mehrfamilienhaus mit neuen Wohnungen."""
    if re.search(r"mobilfunk|antennen", t, re.I) or re.match(r"(\w+ )?(umbau|umnutzung|sanierung|nutzungsänderung|velounterst)\w*\b(?!.*(neubau|ersatz|wohnungen))", t, re.I):
        return None
    neu = bool(re.match(r"(neu\w* )?(areal|wohn)?überbauung", t, re.I) and re.search(OBJ, t[8:], re.I))
    for m in re.finditer(NEU, t, re.I):
        rest = t[m.end():m.end() + 110]
        x = re.search(OBJ, rest, re.I)
        if m.group(1).lower() == "überbauung" and re.search(r"\((areal|wohn)?$", t[:m.start()], re.I):
            continue
        if x and not re.search(STOPP, rest[:x.start()], re.I):
            neu = True
    if re.search(r"(mehrfamilienh[aä]us\w*|mfh)\s*[,(–:-]*\s*(\(?neubau|ersatzneubau)", t, re.I):
        neu = True
    if neu:
        return "Ersatzneubau" if re.search(r"ersatz(neu)?bau|abbruch|abbrüche|rückbau|abriss", t, re.I) else "Neubau"
    w = whg(t)
    if re.search(r"aufstockung|umnutzung|umbau.{0,60}\bzu\b.{0,30}(wohnung|mehrfam|mfh)|dachausbau|anbau", t, re.I) and w and w >= 3 and re.search(r"mehrfam|mfh|wohnung", t, re.I):
        return "Umbau oder Aufstockung"
    return None


def nrs(s):
    return [x for x in re.split(r"[;,/ ]+", s.strip()) if re.search(r"\d", x)]


# --- Parzellen (Mittelpunkt) und Adressen ---
def ring(c):
    x = y = 0; out = []
    for i in range(0, len(c), 2):
        x += c[i]; y += c[i + 1]; out.append((o[0] + x / K, o[1] + y / K))
    return out


K = 1e6
parz = collections.defaultdict(list)
for f in glob.glob(f"{DST}/pz/zh_*.json"):
    for p in [q for t in json.load(open(f)).values() for q in t["p"]]:
        g = Polygon(ring(p[7]))
        c = (g if g.is_valid and g.area else g.convex_hull).representative_point()
        if c.is_empty:
            continue
        parz[p[0]].append((c.x, c.y, p[1]))
adr = collections.defaultdict(list)
norm = lambda s: re.sub(r"[^a-zäöü]", "", s.lower().replace("str.", "strasse"))
for s, plz, ort, L in adrdatei.lade(f"{DST}/zh_adr.json"):
    for n, x, y in L:
        adr[(norm(s), plz)].append((n.lower(), o[0] + x / 1e5, o[1] + y / 1e5))
areas = pickle.load(open(f"{SRC}/zh_areas.pkl", "rb"))
trees = {k: (STRtree([g for _, g in v]), v) for k, v in areas.items() if v}


def ort(lon, lat):
    res = {}
    for k, (t, v) in trees.items():
        h = t.query(Point(lon, lat), predicate="within")
        if len(h):
            res[k] = v[h[0]][0]
    return res


dist = lambda a, b: math.hypot((a[0] - b[0]) * 75900, (a[1] - b[1]) * 111320)
plzort = collections.defaultdict(collections.Counter)  # Postleitzahl -> Gemeinden laut Bundesregister
reg = collections.defaultdict(list)
for f in ("fertig", "bau"):
    D = json.load(open(f"{DST}/zh_{f}.json"))
    for i, r in enumerate(D["rows"]):
        r = dict(zip(D["cols"], r)); plzort[r["ort"][:4]][r["gem"]] += 1
        reg[(r["gem"], r["parz"])].append((f, i, r))

rows = list(csv.DictReader(open(CSV, encoding="utf-8-sig")))
G = collections.OrderedDict()
for r in rows:
    G.setdefault(r["id"], []).append(r)
stat, out = collections.Counter(), []
for gid, rs in G.items():
    r = rs[0]
    t = " ".join(r["projectDescription"].split())
    a = art(t)
    if not a:
        continue
    w = whg(t)
    if w is not None and w < 3:
        stat["unter 3 Wohnungen"] += 1; continue
    stat["Mehrfamilienhäuser Kanton"] += 1
    plz, gde = r["projectLocation_address_swissZipCode"], r["municipality_name"]
    st = r["projectLocation_address_street"].strip(" ,")
    nr = r["projectLocation_address_houseNumber"].strip(" ,")
    m = re.match(r"^(.*?[a-zäöü.])\s+(\d.*)$", st)
    if m and not nr:
        st, nr = m.group(1), m.group(2)
    A = adr.get((norm(st), plz), []) if st else []
    first = (re.findall(r"\d+\s?[a-z]?", nr.lower()) or [""])[0].replace(" ", "")
    ex = [q for q in A if q[0] == first]
    ref = (ex[0][1:], True) if ex else ((sorted(A, key=lambda q: q[1:])[len(A) // 2][1:], False) if A else None)
    # Parzelle: gleiche Nummer gibt es in mehreren Gemeinden, darum Gemeinde oder Nähe zur Adresse verlangen
    cand = []
    for q in rs:
        for n in nrs(q["districtCadastre_relation_cadastre"]):
            for x, y, m2 in parz.get(n, []):
                c = ort(x, y); d = dist((x, y), ref[0]) if ref else None
                gok = c.get("gem", "").split(" (")[0] == gde.split(" (")[0] if gde else c.get("gem") in plzort[plz]
                if (gok and (d is None or d < 1500)) or (d is not None and d < 300):
                    cand.append((d if d is not None else 0, -m2, x, y, n, c))
    if cand:
        cand.sort(key=lambda z: z[:2])
        _, _, x, y, pn, c = cand[0]
        lage = 0
    elif ref:
        (x, y), genau = ref; pn, c, lage = (nrs(r["districtCadastre_relation_cadastre"]) or [""])[0], ort(*ref[0]), 0 if genau else 1
    else:
        stat["ausserhalb oder ohne Lage"] += 1; continue
    if "gem" not in c or c["gem"] not in {g["n"] for g in R["gemeinden"]}:
        stat["ausserhalb oder ohne Lage"] += 1; continue
    if not st:  # Strasse aus der nächsten Adresse
        st = ""
    out.append({"lon": round(x, 5), "lat": round(y, 5), "d": r["publicationDate"], "a": a, "w": w, "gem": c["gem"], "kreis": c.get("kreis"),
                "adr": (st + " " + nr).strip(), "plz": plz, "parz": pn, "t": t[:420] + ("…" if len(t) > 420 else ""),
                "id": gid, "c": int(bool(re.search(r"abänderung|abgeändert|projektänderung|projektanpassung|revisionsprojekt|austausch|geänderte", t, re.I))), "nr": r["publicationNumber"], "bis": r["expirationDate"], "frist": r["entryDeadline"], "u": lage,
                "bh": r["buildingContractor_company_legalForm_de"] or ("Privatperson" if r["buildingContractor_legalEntity_selectType"] == "person" else ""), "z": r["districtCadastre_relation_buildingZone"][:60]})
# gleiche Parzelle zusammenfassen
P = collections.defaultdict(list)
for q in out:
    P[(q["gem"], q["parz"] or q["adr"])].append(q)
fin = []
for v in P.values():
    v.sort(key=lambda q: q["d"], reverse=True)
    q = v[0]
    q["w"] = q["w"] or next((z["w"] for z in v if z["w"]), None)
    q["adr"] = q["adr"] or next((z["adr"] for z in v if z["adr"]), "")
    q["v"] = [z["d"] for z in v[1:]][:6]
    # heutiger Stand laut Bundesregister auf derselben Parzelle, nur wenn dort nach der Ausschreibung gebaut wurde
    first = v[-1]["d"]
    hit = [(f, i, r) for f, i, r in reg.get((q["gem"], q["parz"]), []) if f == "bau" or r["j"] >= int(first[:4])]
    if hit:
        f, i, r = max(hit, key=lambda z: z[2]["w"])
        q["reg"] = [f, r["egid"], r["j"] if f == "fertig" else r["s"], r["w"]]
    if not q["adr"]:  # nächste Adresse als Hilfe zum Finden
        best = min(((dist((q["lon"], q["lat"]), z[1:]), s, z[0]) for (s, p), L in adr.items() if p == q["plz"] for z in L), default=None)
        q["bei"] = 1 if best and best[0] < 150 else 0
        if q["bei"]:
            q["_n"] = (best[1], best[2])
    fin.append(q)
# neu aufgelegte Projekte auf Nachbarparzellen: fast gleiche Wohnungszahl im Umkreis von 150 m, die neuste Fassung zählt
fin.sort(key=lambda q: q["d"], reverse=True)
keep = []
for q in fin:
    z = next((k for k in keep if q["w"] and k["w"] and q["w"] >= 15 and abs(k["w"] - q["w"]) <= 0.1 * q["w"] and k["a"] == q["a"]
              and k["gem"] == q["gem"] and dist((k["lon"], k["lat"]), (q["lon"], q["lat"])) < 150), None)
    if z:
        z["v"] = sorted({*z["v"], q["d"], *q["v"]}, reverse=True)[:6]
        z["reg"] = z.get("reg") or q.get("reg"); stat["neu aufgelegt"] += 1
    else:
        keep.append(q)
fin = keep
name = {norm(s): s for s, *_ in adrdatei.lade(f"{DST}/zh_adr.json")}
for q in fin:
    if "_n" in q:
        s, n = q.pop("_n"); q["adr"] = f"{name[s]} {n}"
    q.setdefault("bei", 0)
fin.sort(key=lambda q: q["d"], reverse=True)
cols = ["lon", "lat", "d", "a", "w", "gem", "kreis", "adr", "plz", "parz", "t", "id", "nr", "bis", "frist", "u", "bei", "bh", "z", "v", "c", "reg"]
json.dump({"stand": max(r["publicationDate"] for r in rows), "von": "2024-01-01", "cols": cols, "rows": [[q.get(c) for c in cols] for q in fin]},
          open(f"{DST}/zh_gesuche.json", "w"), ensure_ascii=False, separators=(",", ":"))
stat["auf der Karte"] = len(fin)
print(dict(stat), "Whg bekannt", sum(1 for q in fin if q["w"]), "Summe", sum(q["w"] or 0 for q in fin), "mit Register", sum(1 for q in fin if q.get("reg")), "ungefähr", sum(q["u"] for q in fin))
print(collections.Counter(q["a"] for q in fin), collections.Counter(q["d"][:4] for q in fin), collections.Counter(q["reg"][0] + str(q["reg"][2]) for q in fin if q.get("reg")))
