"""Bezahlte Preise (Handänderungen) für den Raum Zürich -> data/zh_bezahlt.json

Aufruf: python3 build_preise.py <roh-ordner> <bev.json> <data-ordner>
Quellen (offene Daten):
  KTZH_00003158_00006789.json  Kanton Zürich, Eigentumswohnungen je Gemeinde (Median, Quartile, Verkäufe)
  KTZH_00003158_00006788.json  Kanton Zürich, Einfamilienhäuser je Gemeinde
  od5158.json, od5156.json     Stadt Zürich, Stockwerkeigentum nach Baualter und Zimmerzahl
  od5155.json                  Stadt Zürich, Stockwerkeigentum nach Quartier und Zimmerzahl
  bev.json                     BFS, Gemeindenummern und Namen
Es sind Mittelwerte aus Verkäufen. Preise einzelner Wohnungen sind nicht öffentlich.
"""
import collections
import json
import re
import sys

ROH, BEV, DST = sys.argv[1:4]
num = lambda s: float(s) if s not in (None, "", ".") and re.fullmatch(r"[\d.]+", str(s)) else None
meta = json.load(open(f"{DST}/meta.json"))
gem = {g["n"] for g in meta["regions"]["zh"]["gemeinden"]}
bfs = {}
for v in json.load(open(BEV))["variables"]:
    for t in v["valueTexts"]:
        m = re.match(r"\.{6}(\d{4}) (.+)", t)
        if m:
            bfs[int(m[1])] = m[2]
out = {"gem": collections.defaultdict(dict)}
fehlt = set()
for k, f in (("w", "KTZH_00003158_00006789"), ("h", "KTZH_00003158_00006788")):
    by = collections.defaultdict(list)
    for r in json.load(open(f"{ROH}/{f}.json")):
        if r["median"] and r["geoLevelNumber"]:
            by[r["geoLevelNumber"]].append(r)
    for nr, L in by.items():
        n = bfs.get(nr)
        if n not in gem:
            fehlt.add(n or nr)
            continue
        # neuste Angabe; bei gleichem Stand die mit dem kürzesten Zeitraum
        b = max(L, key=lambda r: (r["ref_jahr"], -r["pooling"]))
        ys = sorted((r["ref_jahr"], r["median"], r["verkaeufe"]) for r in L if r["pooling"] == b["pooling"])
        out["gem"][n][k] = {"m": b["median"], "a": b["q25"], "b": b["q75"], "n": b["verkaeufe"], "t": str(b["zeitraum"]), "y": [[y, round(m)] for y, m, _ in ys]}
rec = lambda f: (lambda d: d["result"]["records"] if isinstance(d, dict) else d)(json.load(open(f"{ROH}/{f}.json")))
NEU = {r["BaualterLang_noDM"] for r in rec("od5158")}
neu = next(x for x in NEU if x.startswith("Neubau"))
out["neu"] = sorted([int(r["Stichtagdatjahr"]), int(num(r["AnzHA"]) or 0), num(r["HAPreisWohnflaeche"]), num(r["HAMedianPreis"])] for r in rec("od5158") if r["BaualterLang_noDM"] == neu)
z = lambda r: int(re.match(r"\d", r["AnzZimmerLevel2Lang_noDM"])[0]) if re.match(r"\d", r["AnzZimmerLevel2Lang_noDM"] or "") else None


def drei(L):
    """Mittel der letzten drei Jahre, gewichtet mit der Zahl der Käufe: [Käufe, CHF/m², Median Preis]"""
    L = [(num(r["AnzHA"]), num(r["HAPreisWohnflaeche"]), num(r["HAMedianPreis"])) for r in L if int(r["Stichtagdatjahr"]) >= 2023]
    L = [q for q in L if q[0] and q[1] and q[2]]
    n = sum(q[0] for q in L)
    return [int(n), round(sum(q[0] * q[1] for q in L) / n), round(sum(q[0] * q[2] for q in L) / n, -3)] if n >= 3 else None


g = collections.defaultdict(list)
for r in rec("od5156"):
    if r["BaualterLang_noDM"] == neu and z(r):
        g[z(r)].append(r)
out["neuZ"] = {k: v for k, v in ((k, drei(L)) for k, L in sorted(g.items())) if v}
g = collections.defaultdict(lambda: collections.defaultdict(list))
for r in rec("od5155"):
    if z(r):
        g[r["RaumLang"]][z(r)].append(r)
out["quartZ"] = {q: d for q, d in ((q, {k: v for k, v in ((k, drei(L)) for k, L in sorted(D.items())) if v}) for q, D in g.items()) if d}
json.dump(out, open(f"{DST}/zh_bezahlt.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("Gemeinden", len(out["gem"]), "mit Wohnungen", sum("w" in v for v in out["gem"].values()), "nicht zugeordnet:", sorted(map(str, fehlt)))
print(neu, out["neu"][-4:], out["neuZ"], out["quartZ"].get("Oerlikon"), out["quartZ"].get("Seebach"))
