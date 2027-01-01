# DailyLife Safer – Übergabe für neue Chats

Persönliche Web-App des Users (Deutsch, iPhone, Zürich): Shopping-Wunschregal, Reisen, Restaurants, Bars, Weine, Bergwanderungen und eigene Kategorien. Antworten immer auf Deutsch, kurz und ohne Fachjargon. Der User arbeitet am Handy und schickt oft Screenshots.

## Zwei Versionen – immer beide gleich halten
Jede Design- oder Funktionsänderung kommt in **beide** Versionen, gleiches Layout und Design. Die Daten sind getrennt.

1. **Claude-Artefakt** https://claude.ai/artifact/K8NqyKNwKqmA5dw6S1Ut1N
   - Quelle: `dev/schweberegal.html` (einzige Quelle der Wahrheit für Design und Logik)
   - Daten in der Artefakt-Datenbank (Sammlungen `items`, `trips` (`wish:true` = Wunschreise), `places` (`kind` rest/bar), `wines` (`list` fav/try), `hikes`, `entries` (eigene Kategorien), `lists/einkauf` (Einkaufszettel: `items[{id,t,done}]`, `trash`), `pub/layout`, `pub/meta`, `pub/<kat>/list` für Live-Freigaben)
   - Veröffentlichen: Artifact-Tool mit `file_path` = dev/schweberegal.html und `url` = Artefakt-URL oben. Die Bilder aus `bilder/` sind dort als Dateien mit gleichem Pfad hinterlegt; neue oder geänderte Bilder über `files` mitgeben (`{"bilder/teller/x.webp": "bilder/teller/x.webp"}`, `root` = Repo). `capabilities` weglassen (werden übernommen). Vorher einmal `action: read` auf die URL, sonst wird der Publish abgelehnt.
   - Falls es nur die `claude-artifacts`-Werkzeuge gibt: Slug `92cc2a10-88ad-45a5-a970-dbbc28626359`; `schweberegal.html` vorher in das HTML-Gerüst einpacken, das `read_artifact` in Zeile 1 zeigt, und als `index.html` mit `publish_files` und aktueller `base_version` hochladen.
2. **Eigenständige App (PWA)** https://niko-2121.github.io/DailyLife-Safer-App/ (Pfad mit Groß-/Kleinschreibung!)
   - GitHub Pages aus diesem Repo, Branch `main`, Ordner `/`. `index.html` wird **gebaut**, nicht von Hand bearbeitet.
   - Backend Supabase: `https://qkbxdfyivtmjinsdgbsl.supabase.co`, Publishable Key steht in `config.js`.
     - Tabelle `docs(user_id, path, data jsonb)` mit RLS (`supabase-setup.sql`)
     - Tabelle `shares` + Funktion `get_share(sid)` für eingefrorene Kategorie-Links `#s=<id>` (`supabase/shares.sql`, vom User am 9.11.2026 auszuführen)
     - Edge Function `claude` (`supabase/functions/claude/`, Secrets ANTHROPIC_API_KEY, ALLOWED_EMAILS) für Claude-Funktionen in der App. Am 24.12.2026 nicht deployt.
     - Edge Function `linkinfo` (`supabase/functions/linkinfo/`, optional Secret GOOGLE_MAPS_KEY + ALLOWED_EMAILS): füllt Restaurant-/Bar- und Shopping-Formular aus einem Link und liefert dem Weinkeller Seite und Flaschenbild (`window.dlsLink`, `rfFromLinks`, `urlFromLink`). Nur App; im Artefakt sind die Felder ausgeblendet (kein Internetzugriff). Seit 27.12.2026 deployt (`verify_jwt` an).
     - Erweiterung `http` und `keller_netz.hole(url, 'seite'|'bild')` (`supabase/keller-netz.sql`), seit 27.12.2026 eingerichtet, nur für den Projektinhaber aufrufbar (Weinkeller im Artefakt).
   - Neue Konten starten leer; Startaufbau in `START_LAYOUT`; die Daten des Users bleiben privat.
   - Aus der Cloud-Umgebung ist Supabase und github.io meist nicht erreichbar (Proxy-Allowlist). Pages-Status über `gh run list` prüfen.

## Bauen und testen
```
cd dev
python3 src/mkvorlage.py   # schweberegal.html -> build/dailylife-vorlage.html (ready-Block -> src/local_part.js)
python3 src/build.py       # -> ../index.html (fügt src/supa.js, Konto-UI, PWA, stickers.js ein)
node --check build/check3.js
python3 test/ui_artifact.py  # Playwright, Artefakt mit Mock-DB, Screenshots in build/
python3 test/ui_app.py       # Playwright, App mit Supabase-Mock, testet auch Kategorie-Teilen
python3 test/ui_reisen.py    # Playwright, Reisen-Fenster: Übersicht, Wischen, Liste (erfundene Daten)
python3 test/ui_start.py 390,844 390,664   # Start mit der Tür Bild für Bild, mehrere Bildschirmgrößen; ohne Angabe auch Ausfälle
```
- `test/waren.py`: erfundene Shopping-Artikel und die Shopping-Prüfungen für beide Versionen.
- Chromium: `/usr/bin/google-chrome` (in den Skripten gesetzt). Screenshots bei 390×844 ansehen.
- Echte Daten des Users nie ins Repo legen. `test/seed/<sammlung>/<id>.json` ist optional und lokal (per ArtifactData aus dem Artefakt holen), sonst synthetische Daten.
- `src/build.py` arbeitet mit Textersetzungen auf dem HTML. Wenn eine Ersetzung fehlschlägt, die Fundstelle in schweberegal.html prüfen; `rep_opt` für optionale Stellen.
- `stickers.js` (Stadt-Sticker) liegt im Repo-Root; im Artefakt ist dieselbe Bibliothek inline als `<script id="stklib">`. Neue Sticker an beiden Stellen ergänzen.

## Ablauf bei jeder Änderung
1. `dev/schweberegal.html` bearbeiten (bei App-spezifischem: `dev/src/supa.js` / `build.py`).
2. Bauen, Syntax prüfen, Screenshots ansehen.
3. **Vor jedem Push fremde Commits prüfen** (der User arbeitet manchmal in anderen Chats): `git fetch && git log --oneline HEAD..FETCH_HEAD`, dann `git pull --rebase`. Nie fremde Änderungen überschreiben.
4. Commit + Push (`main`), danach Artefakt veröffentlichen.

## Aufbau von schweberegal.html (Orientierung)
- Ein `<style>` mit vielen Schichten; spätere Blöcke am Ende überschreiben frühere (Notizzettel-/Post-it-Design, Klebestreifen, Pastellfarben pro Kategorie).
- **Startseite „Haus“**: helle Putzwand mit eingelassenen Räumen, gravierte Überschrift „Daily Life“ (Bild, unsichtbarer Text `.vh` im `h1`). Bleibt auch im Dunkelmodus hell; oben eine dunkle Kante in Höhe der Statusleiste (`body::after`). Stil: letzter Block im `<style>`, Schriften `Haus` (Forum), `HausText` (Jost), `HausHand` (Caveat) sind eingebettet.
  - Bauteile: `jHub(kind, label, onclick, raum, zahl, halb)`, `raumEl`, `hBild`; je Bereich `jShop`, `jPlaces`, `jWine`, `jTrips`, `jHike`, `jCustom`, `jList` (Einkaufszettel, Fenster `#lwin`, Funktionen `lz*`). Restaurants, Bars und eigene Kategorien sind halbe Räume (`.halb`), `render()` stellt sie paarweise, ein einzelner steht mittig (`.solo`).
  - Shopping: bis zu fünf Dinge (Stern zuerst) auf festen Plätzen `.s1`–`.s5`; mit Kleidung Raum `shop-a` (Messingstange), sonst `shop-b`. Weine: Flaschen nach Lagerbestand `S.lager` (`lagerSetzen`; App aus `keller/*` in `supa.js`, Artefakt über `kellerListe`), sonst Lieblingsweine; `flascheSauber` säubert die Bilder. Reisen: Ausblick nach Ziel und Monat (`ausblick`, `ZIEL`: winter, see, meer, stadt), Sticker auf dem Koffer.
  - Bilder `bilder/haus/*.webp`: gerendert mit `dev/entwuerfe/haus_scene.py` (Blender, leere Räume `leer=1`), geschnitten mit `dev/entwuerfe/haus_schnitt.py`. Die Plätze in Prozent rechnet `haus_lage.py` aus.
  - Teilen: Teilen-Knopf oben (App: Auswahl `openCatSheet({kind:'teilen'})`, Artefakt: `openShare`) und im Menü bei langem Drücken → `shareCategory` (App: `window.dlsSnapShare`).
- Fenster: `#swin` Shopping (Kategorie `#win`, Archiv `#arch`), `#twin` Reisen, `#rwin` Restaurants/Bars, `#vwin` Weine (Reiter `#vwTabs`, `S.wlist`), `#hwin` Wanderungen, `#cwin` eigene Kategorien.
- **Start = Nussbaumtür** (`#intro`, seit 1.1.2027, ersetzt die Papierkugel): Antippen dreht die Messingscheibe, die Tür geht auf, die Kamera fährt hinein bis genau auf die echte Startseite. Dahinter liegt wirklich die Seite: `.wrap` wird mitbewegt (`seiteLage`), davor läuft der Film mit durchsichtiger Türöffnung auf `#inBild`. Maße und Kamera (`kam`, `punkt`, `lage`) müssen mit `dev/entwuerfe/start/kam.py` übereinstimmen.
  - `bilder/tuer/`: `zu.webp` (geschlossene Tür), `film-0..3.json` (84 Bilder; 1–12 nur die Scheibe, ab 13 ganzes Bild), `ast-1..3.webp` (Blätterschatten, schwingen per CSS). `sw.js` holt diesen Ordner nur einmal: nach Änderungen `CACHE` hochzählen.
  - Fehlen die Filmbilder oder ist „Bewegung reduzieren“ an, blendet der Start weich über. `#s=` und `#reisen` überspringen ihn, Tests rufen `dlsSkipIntro()`.
- **Restaurants und Bars (`#rwin`, Klasse `.lokal`, ganzer Bildschirm)**: derselbe Raum wie auf der Startseite. Restaurants = Tabakbraun, je Küche eine runde Samtnische mit Marmortisch und Lichtring (`samtEl`, `nischeEl`, `.sn`, die größte Küche oben als `.sn.gross`); der Teller ist ein eigenes Bild in der Tischmitte. Bars (`.isbar`) = der grüne Raum: runde Nischen mit Lichtring (`nischenEl`, `.nis`, die größte Art oben als `.nis.gross`), unten der Tresen (`tresenEl`). Geöffnete Kategorie: naher Tisch oder die Nische (`#rwHero`), darunter die Liste direkt auf der Wand (`karteEl`, Gruppen „Probiert“/„Besucht“ und „Noch offen“, Zeilen `ortRow`). Das Infofenster (`#rdet`) gehört dazu. Stil: Block „Restaurants und Bars“ ganz am Ende des `<style>`, Farben als Variablen (`--tuch`, `--wand`, `--dk` …), Maßeinheit `--u` = 1/390 der Breite. Sieht hell und dunkel gleich aus.
  - Bilder: `bilder/teller/*.webp`, `bilder/rest/*.webp`, `bilder/bar/*.webp` (selbst gerenderte 3D-Bilder; Restaurants: `dev/entwuerfe/restaurant/`, Bars: `dev/entwuerfe/bar_scene.py` + `bar_schnitt.py`). Zuordnung Name -> Bild in `TELLER`/`tellerVon` und `nischeVon` (`barBild`: `Bar` als größte Art bekommt `gross.webp`); unbekannte Küchen bekommen den leeren Teller `weiteres`. Fotos ohne Bild zeigen den Teller oder die Nische als Ersatz. `bilder/regal/` ist das alte Regal und wird nicht mehr benutzt.
  - „Nur im Sommer“ (`SOMMER`) ist bei Bars keine echte Art, sondern sammelt alle Bars mit `summer: true`. Die Reihenfolge ergibt sich aus der Anzahl, deshalb gibt es dort kein „Verschieben“.
- **Shopping = „Ankleide“ (`#swin`, `#win`, `#arch`, Klasse `.ank`, ganzer Bildschirm)**: Einbauschrank aus Nussbaum mit Messingkanten, ein beleuchtetes Fach je Kategorie. Oben heller Putz mit Überschrift und denselben Knöpfen wie auf der Startseite. Sieht hell und dunkel gleich aus. Stil: Block „Shopping „Ankleide““ am Ende des `<style>`, Maßeinheit `--u` = 1/390 der Breite.
  - `thema(kategorie)` wählt die Ausstattung (`kleid`, `parf`, `uhr`, `home`, `acc`, `gesch`, sonst `weit`), `schrankPlan` die Form (`hoch`, `klein`, `halb`, `breit`). Kleidung ist hoch und zieht die nächsten zwei kleinen Kategorien neben sich. Reihenfolge: `layout.fachOrder` (das alte `shopOrder` bleibt unbenutzt liegen), ohne Eintrag `THEMA_FOLGE`. Geschenke zeigen in der Übersicht nur Schachteln.
  - Plätze der Dinge: `FACH` (berechnet mit `dev/entwuerfe/shopping/schnitt.py`), `dingEl` stellt, hängt (`hang`, mit Bügel) oder legt (`uhr`) ein Ding an seinen Platz. `reinBild` säubert die Produktbilder nur für die Anzeige (Saum, lose Reste); die gespeicherten Bilder bleiben unverändert.
  - Geöffnete Kategorie: je zwei Artikel pro Fach (`reihen`, `wareEl`), darunter Name, Marke und klein der Preis (`wareText`). `marke(it)`: eigenes Feld `brand` > bekannte Marke am Link > bekannte Marke im Namen > Name der Webseite (`MARKEN`, `SHOPS`). `preisKurz` zeigt die eingetragene Währung („60 €“, „CHF 330“).
  - Uhren liegen in einer Box aus Alcantara (`uhrReihen`, drei je Reihe). Antippen (`uhrAuf`/`uhrZu`, Fenster `#uhrAuf`, `S.uhr`) fährt das Kissen mit der Uhr hoch, dort „Zur Webseite“, „Gekauft“, „Bearbeiten“.
  - Gekaufte Artikel haben `bought:true`/`boughtAt` und liegen in der Schublade „Gekauft“ (`ladeEl`, `#arch`, `buyItem`); `openItems()` = nicht gekauft. Langes Drücken auf einen Artikel öffnet `openItemSheet` (verschieben, Stern, gekauft). Feste, auch leere Kategorien: `layout.shopCats` (Standard `Parfüme`).
  - Bilder `bilder/shop/*.webp`: selbst gerendert, Anleitung in `dev/entwuerfe/LIESMICH.md`.
- Reisen (`#twin`): zwei Ansichten über `#twTabs` (`S.tview` = `kreis` | `liste`, gemerkt in `localStorage` `dls_tview`). `kreis` = Gesamtübersicht mit Tageskreisen, Stadt-Sticker und eigenem Hotelfoto (`hotelImg`), Antippen öffnet die Wischansicht (`renderKreis`, `tk*`-Funktionen, Zustand `TK`, Stil `.tk-*`). `liste` = bisherige Ansicht (`renderTlist`). Farben nur für den Status: Grün gebucht, Gelb in Planung, Rosa Wunsch.
- **Weine = begehbarer Weinkeller** (eigene Seite in 3D). Der Raum „Weine“ auf der Startseite zeigt die Flaschen im Lager; in der App wächst beim Antippen daraus die Glastür des Kellers auf den ganzen Bildschirm (`tuerAuf`, `bilder/wein-tuer-voll.webp` = echte Startansicht des Kellers, dient dort auch als Standbild beim Laden). Ein Tipp auf den Zettel „Weine“ öffnet den Keller (`openWeine` → `zumKeller`), „+ Wein“ öffnet ihn mit `#neu`. Das alte Fenster `#vwin` erscheint nur noch, wenn keine Kelleradresse da ist, und für geteilte Listen.
  - App: Ordner `weinkeller/`. Er wird **erzeugt** aus dem Claude-Artefakt „Mein Weinkeller“ (gleiche Dateien; nur `host.js` und die `<!--app-->`-Blöcke in `index.html` gibt es nur hier). `python3 dev/src/build_keller.py` baut daraus wieder die Artefakt-Fassung nach `dev/build/weinkeller/`. Jede Änderung in beide Fassungen.
  - Claude: Der Zettel öffnet das Artefakt „Mein Weinkeller“, Adresse im Dokument `lists/keller` = `{url, uid, projekt}` (nicht ins Repo schreiben).
  - Gemeinsame Daten in Supabase `docs`: `keller/<id>` (Wein, gelöscht = `{weg:true,updated}`), `kellerbild/<id>` (`{img}` freigestellte Flasche), `kellerset/app` (abgehakte Rebsorten), `wines/<id>` = Kurzfassung für Zettel und Teilen. Es gilt der jüngste Stand (`updated`). Das Artefakt gleicht über den Supabase-Connector ab (`NETZ.sync` in `js/netz.js`).
  - Flaschenbild über den Link: Seite und Bild holt im Artefakt `keller_netz.hole` (`supabase/keller-netz.sql`), in der App die Edge Function `linkinfo` mit `kind: 'seite' | 'bild'`. Ausgeschnitten wird im Browser (`NETZ.flasche`, `cutBottle`).
  - Ohne Claude (App) gehen Etikett-Scan, Namenssuche im Internet und Beschreibungen nur, wenn die Edge Function `claude` eingerichtet ist.
- Reisen kommen auch aus dem Reiseplaner des Users: Felder wie im Formular, dazu `mit` (mit wem). Der Reiseplaner gilt immer als richtig.
- **Reiseplaner als eigene Seite** (Button `#twPlan` im Reisen-Fenster, kein Post-it): App `reiseplaner.html`, wird **gebaut** aus `dev/reiseplaner.html` (dieselbe Quelle wie das Claude-Artefakt „Reiseplaner“) + `dev/src/planer_host.js` mit `python3 dev/src/build_planer.py`. Zurück führt zu `./#reisen` (öffnet das Reisen-Fenster).
  - Gemeinsamer Stand für App und Claude-Artefakt: `docs` Pfad `planer/plan` = `{rev, state}`; beide Seiten gleichen beim Öffnen, Zurückkehren und nach jeder Änderung ab (Drei-Wege-Abgleich `mix`/`planSync` in der Planer-Quelle). `planer/sync` = Zuordnung Planer-Reise -> `trips/<id>`.
  - Die zwei Ansichten heißen **Planer-Modus** (eintragen, intern `normal`) und **Handy-Modus** (nachschauen, intern `handy`). Zwölf Designs in `DES`; „Linie“ und „Tiefe“ haben einen eigenen Aufbau (`NEU()`, `reiseN`, `tagN`, Stil `.neu`), die übrigen nutzen `tripView`. Am Handy: Schrift ab 13 px, Tippflächen ab 44 px, Tagesplan so weit oben wie möglich.
  - `reiseplaner.html#planer` öffnet immer die Übersicht im Planer-Modus (`zumPlaner`); dorthin führt der Tipp auf das iPhone-Widget „Reiseplan“.
  - Abhaken: `S.haken[<Eintrag>] = Zeit in ms` (negativ = Haken entfernt; Hin-/Rückreise `o-<Reise>`/`b-<Reise>`), Ring `hakB`/`mitH`, in beiden Modi, nicht bei Wunschreisen. Das iPhone-Widget schreibt per SQL in dasselbe Feld von `planer/plan` (mit neuer `rev`); Haken, die es noch nicht übertragen konnte, bringt der Link `#planer,<Eintrag>.<1|0>.<Zeit>` mit (`hakAn`).
  - Google Maps im Planer: jedes Lokal bekommt über `karteL` einen Link (selbst eingefügt > aus DailyLife > Suche nach Name und Ort; bei allgemeinen Namen wie „Bar“ keiner). Feld und Knopf: `kartenfeld`. In DailyLife selbst macht das `renderRdet` (`mapsUrl` oder Suche).
  - Jede Änderung am Planer in `dev/reiseplaner.html` machen, bauen **und** im Artefakt „Reiseplaner“ veröffentlichen (Adresse nicht ins Repo schreiben: der Plan ist dort öffentlich lesbar).
  - Im DailyLife-Artefakt öffnet der Button den Planer über die Adresse im Dokument `lists/planer`.
- Flaggen: `FLAG_SVG`, `flagCode`, `cuisineIcon`.
- Zustand in `S`, Rendering über `render()`, `h()` als DOM-Helfer.

## Offene Punkte (Stand 9.11.2026)
- `shares`/`get_share` ist in Supabase eingerichtet (am 24.12.2026 geprüft). Die Edge Function `linkinfo` läuft seit 27.12.2026, `claude` ist noch NICHT deployt (404).
- Neue Einträge aus der App (z. B. „Crest nylon windbreaker“, „Ohrring Anni“, „Restaurant Bindella“) sind noch nicht im Artefakt; dafür braucht es einen vollständigen Export aus der App (Konto → Sicherung herunterladen).
