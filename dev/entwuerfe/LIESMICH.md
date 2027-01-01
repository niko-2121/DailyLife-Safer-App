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

# Shopping-Fenster: zwei Entwürfe (1.1.2027, noch nicht eingebaut, der User wählt)
- Entwurf 1 „Räume“: helle Putzwand, ein eigener Raum je Kategorie (`e=1`, geöffnete Kategorie `e=3`). Entwurf 2 „Ankleide“: Einbauschrank aus Nussbaum mit Licht (`e=2`, geöffnet `e=4`).
- `shopping/laden.py e=1 k=3 spp=30 reg=100-1320 out=x.png` rendert die leeren Räume (`e=2` reg=128-1054, `e=3` reg=110-350, `e=4` reg=132-406; im Ordner mit `bar_lib.py` und `plan.py` starten, zum Probieren k=1.3 spp=8). `plan.py`: Maße der Räume, Stellplätze und `lage()` = Punkt im Raum -> Punkt auf der Seite. Die fertigen leeren Räume liegen als `.webp` daneben.
- Die Produkte legt die Seite wie auf der Startseite live darüber (Kleidung hängt an der Stange, Rest steht auf den Podesten, Geschenke bleiben eingepackt).
