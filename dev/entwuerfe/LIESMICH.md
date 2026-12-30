# Startseiten-Entwürfe (30.12.2026), nur Bilder, noch nicht in der App
- **Haus** (vom User gewählt, zweite Fassung): `haus_scene.py pct=100 spp=64 out=final.png [kopf=1|3] [reg=y0-y1]` mit `bpy==5.2.6` (Python 3.13, dazu scipy, pillow). 390×1650 pt, gerendert in 3-facher Auflösung. `kopf=1` = Überschrift in Messing eingelassen, `kopf=3` = reine Gravur; Schrift Forum. `reg` rendert nur einen Streifen.
  - `haus_bilder.py` bereitet freigestellte Produkt- und Flaschenfotos auf (`ob/*.png`) und leitet aus dem Umriss jeder Flasche einen 3D-Körper ab (`wein.json`). `haus_tex.py` malt den Einkaufszettel. `haus.js <bild> <ziel>` setzt die Beschriftung.
  - Idee für die Umsetzung: leere Räume als fertige Bilder, Produkte, Flaschen (Lagerbestand aus `keller/*`), Zahlen, Reise und Zettel live darüber. Landschaft im Reise-Raum je nach Ziel (Berge, See, Meer, Stadt).
- **Grundriss**: `plan.js` (SVG, Linienzeichnung), nicht gewählt.
- Zahlen und Ziele in den Skripten sind erfunden. Echte Daten und Produktbilder des Users nicht ins Repo legen.
