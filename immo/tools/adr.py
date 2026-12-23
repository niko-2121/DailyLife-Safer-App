"""Adressindex: kompakt ablegen und wieder lesen.

Datei: [[Strasse, PLZ, Ort, "Hausnummern", [dx, dy, ...]], ...]
Hausnummern: Abstand zur letzten reinen Zahl, mit ' davor steht die Nummer im Klartext (z. B. '12a).
Koordinaten: Abstand zur vorigen Adresse in 1/100000 Grad ab Ursprung der Region.
app.js (ensureAdr) liest dasselbe Format.
"""
import json
import re


def packe(adr):
    out = []
    for s, plz, ort, nums in adr:
        h, c, x, y, last = [], [], 0, 0, 0
        for a, b, d in sorted(nums, key=lambda q: (int(re.match(r"\d*", q[0])[0] or 0), q[0])):
            a = a.replace(" ", "")
            c += [b - x, d - y]
            x, y = b, d
            if re.fullmatch(r"[1-9]\d*", a):
                h.append(str(int(a) - last))
                last = int(a)
            else:
                h.append("'" + a)
        out.append([s, plz, ort, " ".join(h), c])
    return out


def lade(pfad):
    out = []
    for s, plz, ort, h, c in json.load(open(pfad)):
        nums, x, y, last = [], 0, 0, 0
        for i, a in enumerate(h.split(" ")):
            x += c[2 * i]
            y += c[2 * i + 1]
            if a.startswith("'"):
                a = a[1:]
            else:
                last += int(a)
                a = str(last)
            nums.append([a, x, y])
        out.append([s, plz, ort, nums])
    return out
