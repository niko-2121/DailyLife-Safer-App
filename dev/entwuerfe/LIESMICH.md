# Startseite „Haus“ (seit 30.12.2026 in der App und im Artefakt)
Die Räume sind mit Blender gerenderte leere Bilder; Produkte, Flaschen, Zahlen, Reise und Zettel legt die Seite live darüber.
- `haus_scene.py pct=100 spp=64 out=x.png kopf=3 leer=1 [shop=a|b] [ziel=winter|see|meer|stadt|wander] [rest=tisch|leer] [reg=y0-y1]` mit `bpy==5.2.6` (Python 3.13, dazu scipy, pillow, contourpy). 390×1650 pt, 3-fache Auflösung. `kopf=3` = Gravur (eingebaut), `kopf=1` = Messing. Braucht die Schrift Forum als `forum.ttf` und `leerzettel.png` (930×450, cremeweiß) im Arbeitsordner. Ohne `leer=1` mit Produkten (`i_1..5.png`, `w_1..5`, siehe `haus_bilder.py`, `haus_tex.py`).
- `haus_nur.py <Abschnitte> …` baut nur einzelne Abschnitte und ist deshalb viel schneller, z. B. `haus_nur.py Reisen leer=1 ziel=see reg=1196-1406 out=z_see.png`. Abschnitte: Kopf, Shopping, Restaurants, Bars, Weine, Reisen, Einkaufszettel; `XX wand=1 reg=0-400` = nur Putz.
- Streifen für `haus_schnitt.py`: kopf 50-228, wand 0-400, shopa/shopb 226-468, mitte (Restaurants,Bars,Weine) 548-1112, leer (Restaurants rest=leer) 548-854, z_<ziel> 1196-1406, liste 1486-1586. Danach `haus_schnitt.py <Ordner> ../../bilder/haus`.
- `haus_lage.py` rechnet die Plätze der Dinge in Prozent aus.
- `plan.js` (Grundriss, nicht gewählt), `haus.js` (Beschriftung der Entwurfsbilder).
- Echte Daten und Produktbilder des Users nicht ins Repo legen.

# Bars-Fenster (seit 1.1.2027 in der App und im Artefakt)
- `bar_etiketten.py` zeichnet die erfundenen Flaschenetiketten (`l_*.png`), danach `bar_scene.py ding=gross|bier|wein|cafe|pub|club|sommer|cocktail|tresen|knopf|messing px=900 spp=60 out=fin/bier.png` (gleiche Blender-Umgebung; `gross` und `tresen` mit px=1170, Knöpfe px=180). Je Bild 1–3 Minuten, zum Probieren px=420 spp=14.
- `bar_schnitt.py fin/ ../../bilder/bar` schneidet alles zu: weicher Rand, Lichtschein im Ton der Wand, Wandkachel aus `bilder/haus/wand.webp`.

# Shopping-Fenster „Ankleide“ (seit 1.1.2027 in der App und im Artefakt)
- Einbauschrank aus Nussbaum, ein beleuchtetes Fach je Kategorie, dazu die Uhrenbox aus Alcantara. Der verworfene Entwurf 1 „Räume“ liegt nur noch im Git-Verlauf (Commit a7763a3).
- `shopping/plan.py`: Lage der Fächer auf vier Seiten (a–d), Kamera und `lage()` = Punkt im Raum -> Punkt auf der Seite.
- `shopping/schrank.py s=a k=3 spp=30 out=a.png` rendert eine Seite leerer Fächer (gleiche Blender-Umgebung wie die Bars; im Ordner mit `bar_lib.py`, `plan.py` und `forum.ttf` starten). Dazu `s=box` (Uhrenbox mit Deckel), `boxleer` (ohne Kissen), `kissen` (k=6), `buegel`, `lade`. Die Uhrenfächer einzeln: `s=a nur=uhr-klein,uhr-halb out=ua.png` und `s=b nur=uhr-breit out=ub.png`, sonst überstrahlt ihr Licht die Nachbarn. Eine Seite braucht etwa 3 Minuten, zum Probieren k=1.3 spp=10.
- `shopping/schnitt.py <Ordner> ../../../bilder/shop` schneidet alles zu, macht aus `weinkeller/assets/oak.jpg` die Nussbaum-Kachel `holz.webp` und schreibt `fach.js`. Diese Zeile (`var FACH`: Größen und Stellplätze in 1/390 der Breite) ersetzt die gleichnamige in `schweberegal.html`.

# Start „Die Tür“ (seit 1.1.2027 in der App und im Artefakt)
Gleiche Blender-Umgebung wie die Bars, im Ordner mit `bar_lib.py` und `kam.py` starten.
- `start/tuer.py f=0-0 k=3 spp=24 out=g/still_%03d.png` (geschlossene Tür), `f=1-12 k=3 spp=16 rand=154,514,236,598 out=g/sch_%03d.png` (nur die Scheibe), `f=13-83 k=2 spp=10 out=g/t_%03d.png` (Film mit durchsichtiger Öffnung, etwa 20 Sekunden je Bild). Zum Probieren `t=.42 k=1 spp=8 out=x.png`.
- `start/tuer_schnitt.py g ../../bilder/tuer` packt `zu.webp` und die vier Pakete `film-0..3.json`, `start/aeste.py` zeichnet die Blätterschatten.
- `kam.py` = Kamerafahrt und Lage der Startseite; dieselbe Rechnung steht im Start-Skript von `schweberegal.html`. Immer beide ändern.
- Nicht gewählt: „Die Bögen“ und „Haus bei Nacht“.

# Restaurants „Abend“ (seit 1.1.2027 in der App und im Artefakt)
- `restaurant/raum.py k=4.5 spp=64 out=rest.png` = Raum auf der Startseite (`bilder/haus/rest.webp`, 504×894, Rundbogen wie in `haus_schnitt.py`). Ersetzt den Abschnitt Restaurants aus `haus_scene.py`.
- `restaurant/nische.py m=nische k=2.7 spp=36 out=fin/nische.png` (Samtnische, Blick 50 Grad von oben wie die Teller) und `m=tisch k=3 spp=36 out=fin/tisch.png` (naher Tisch für die geöffnete Küche), danach `restaurant/rest_schnitt.py fin/ ../../bilder/rest`.
