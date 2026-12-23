# Immo-Atlas – Immobilien- und Standortanalyse Luzern / Zürich

Interaktive Karte mit echten Geodaten, Neubauprojekten, amtlichen Bauvorhaben, Mikro-/Makrolage,
Quadratmeterpreis-Vergleich und Dashboard. Läuft komplett im Browser (keine Build-Stufe).

Alle Daten sind echt. Erfundene Beispieldaten gibt es seit dem 23.12.2026 nicht mehr.

## Stand (23.12.2026)

| Phase | Inhalt | Stand |
|---|---|---|
| 1 Karte | Strassen mit Namen, Gebäude (2D/3D), Gewässer, Grünflächen, Bahn/Tram, Gemeinde- und Kreisgrenzen, ÖV, Einkauf, Schulen, Kitas, Gastro, Freizeit, Gesundheit; Adresssuche | fertig (Overture/OSM) |
| 2 Immobilien | Bauvorhaben aus dem GWR (projektiert, bewilligt, im Bau), fertige Mehrfamilienhäuser seit 2020 (GWR, ab 3 Wohnungen), 1437 Baugesuche für Mehrfamilienhäuser aus dem Amtsblatt (nur Kanton Zürich, seit 2024), 813 Neubauprojekte mit Quellen (97 aus der Websuche, 716 von novanest.ch; 307 mit dem GWR abgeglichen), davon 198 mit Kaufpreisen, 5 Infrastrukturprojekte, Parzellen und Bauzonen (Kanton Zürich) | amtlich bzw. recherchiert |
| 3 Filter & Daten | Ort, PLZ, Kreis, Kartenausschnitt, Bereich, Radius, Erreichbarkeit, Objektfilter, Markt, Projektstatus; CSV/JSON-Import mit Geocoding, Dubletten- und Ausreisser-Erkennung | fertig im Browser |
| 3b Tabelle | Neubau (auch fertige Bauten), Bahn und Strasse, eigene Inserate nach Import, mit eigenen Filtern, Sortierung, Quellenlink je Zeile und „Treffer auf der Karte“ | fertig |
| 4 Standort | Mikrolage-Punkte (Distanzen, Gehzeiten, Lärmindikator); Makro je Gemeinde | Mikro fertig, Makro mit Bevölkerung 2015–2025 (BFS); Einkommen, Beschäftigung, Leerstand fehlen |
| 4b Potenzial | Neubauaktivität, Infrastruktur, Bevölkerungswachstum, Angebotsentwicklung (Gewichte 3/3/2/2) | fertig |
| 5 Preisvergleich | Heatmap (Gebiet, Raster, freie Fläche, echte Kaufpreise Stadt Zürich); Vergleichsobjekte mit einstellbaren Gewichten (Lage, Baujahr, Zustand, Grösse, Ausstattung, Neubau, Aktualität), Median/Mittel/Bandbreite, Quartier/Gemeinde/Region, hedonisches Modell mit Zerlegung der Abweichung | fertig, mit echten Daten neu kalibrieren |
| 6 KI | Exposé-Auslese, Lagetexte, Prognosen | offen |

## Dateien

- `index.html`, `app.js` – die App (MapLibre GL 4.7.1 vom CDN, Ersatz in `lib/`)
- `data/` – erzeugte Datenpakete je Region (`zh_*`, `lu_*`), `projects.json`, `meta.json`
- `glyphs/` – Noto-Sans-Glyphen für Kartenbeschriftungen (aus protomaps/basemaps-assets, OFL)
- `tools/` – Datenpipeline:
  1. `overture_scan.py <theme=…/type=…>` – findet passende Parquet-Blöcke im Overture-Release (S3, anonym)
  2. `overture_extract.py <name> <spalten>` – lädt nur diese Blöcke, schneidet auf die Regionen zu
  3. `build_data.py <pkl-ordner> data/` – kompakte JSON-Pakete (Koordinaten delta-codiert, ~1 m)
    4. `gen_sites.py <pkl-ordner> data/` – Baustellenflächen (OSM) und Infrastrukturprojekte (`infra_src.json`)
  5. `build_official.py <pkl-ordner> <amtlich-ordner> data/` – Parzellen, Bauzonen, GWR, Bevölkerung, Kaufpreise.
     **Immer nach `build_data.py` laufen lassen**, weil es `meta.json` ergänzt.
  6. `build_neubau.py <pkl-ordner> <amtlich-ordner> data/` – fertige Mehrfamilienhäuser seit 2020, Kennzeichen `mfh`, Vergleichsorte für das Potenzial
  6b. `build_preise.py <roh-ordner> <bev.json> data/` – bezahlte Preise aus den offenen Daten von Stadt und Kanton Zürich. `build_neubau.py` braucht die frische Ausgabe von `build_official.py` (Feld `egids`)
  7. `build_projects.py <pkl-ordner> data/` – Projekte aus `projects_src.json` verorten und mit dem GWR abgleichen (Feld `geo.gwr` = Adresse im Register)
  7b. `novanest/` – Fakten von novanest.ch in `novanest_src.json` umwandeln, siehe „Novanest“ unten. `build_projects.py` liest beide Dateien
  8. `build_gesuche.py <baugesuche.csv> <pkl-ordner> data/` – Baugesuche (Quelle und Regeln im Kopf des Skripts). CSV wird täglich neu veröffentlicht.
     Steht ein Vorhaben schon im GWR (gleiche Parzelle), hängt das Gesuch am Bauvorhaben, sonst ist es ein eigener Eintrag (blaues Blatt)
- `data/fein/` – Kacheln mit Gebäuden, kleinen Strassen und Grünflächen, werden beim Hineinzoomen geladen (`loadFein`). In `*_base.json` steht nur, was die Übersicht braucht
- `data/*_adr.json` – Adressen im Kurzformat, gelesen mit `tools/adr.py` (`packe`, `lade`) und `decAdr` in `app.js`
- `data/zh_bezahlt.json` – bezahlte Preise je Gemeinde, Quartier und Zimmerzahl (`tools/build_preise.py`)
- `data/pz/` – je vier Kacheln von 2 km in einer Datei, mit Parzellen (nur zh) und Gebäuden des GWR, werden erst beim Hineinzoomen geladen

Neue Region: Bounding-Box in `overture_scan.py`, `overture_extract.py`, `build_data.py` (REG) ergänzen,
Pipeline laufen lassen. Die App liest Regionen aus `meta.json`.

## Datenherkunft und Grenzen

- Geodaten: Overture Maps Release 2026-12-16.0 (OSM, ODbL; Places teils CDLA). Gebäude-Attribute (Höhe, Geschosse) lückenhaft.
- Baujahr, Wohnungen, Bauvorhaben: BFS, Eidg. Gebäude- und Wohnungsregister (frei nutzbar, Quellenangabe Pflicht). Einzelne Meldungen sind veraltet.
- Parzellen und Bauzonen: Kanton Zürich, amtliche Vermessung und Zonenpläne (frei nutzbar). Luzern gibt Parzellen nur mit
  Freigabe und gegen Gebühr ab, darum fehlen sie. „Dichte“ und „Reserve“ vergleichen mit dem Median derselben Zone, das ist kein Baurecht.
  Strassen, Gleise und schmale Streifen werden über OSM-Achsen und die Form erkannt und ausgenommen.
- Kaufpreise je Quartier: Stadt Zürich, Freihandkäufe von Stockwerkeigentum 2009–2025 (CC0). Kleine Quartiere schwanken stark.
- Bevölkerung: BFS, ständige Wohnbevölkerung.
- Inserate: keine mitgeliefert. Die Portale (Homegate, ImmoScout24, newhome, Comparis) werden nicht ausgelesen. Eigene Inserate über CSV/JSON-Import;
  erst dann erscheinen Reiter, Filter, Heatmap und Vergleichsmodell für Inserate.
- Neubauprojekte: aus Suchergebnissen vom 22./23.12.2026, die Originalseiten waren aus der Umgebung nicht erreichbar. Widersprüche stehen im Feld `hinweis`.
- Baugesuche: Auswahl und Wohnungszahl liest das Skript aus dem Ausschreibungstext, Fehler sind möglich. Ob bewilligt wurde, steht dort nicht.
  Links ins Amtsblatt (`amtsblatt.zh.ch`) waren aus der Umgebung nicht prüfbar. Für Luzern fehlt ein offener Datensatz.
- Quellenlinks: Projekte auf ihre Webseite, Bauvorhaben über die EGID auf den Eintrag im Bundesregister (api3.geo.admin.ch).
- Haltestellen, Läden, Schulen sind auf der Karte nur Punkte und nicht antippbar. Tankstellen, Garagen, Parkplätze und Reisebüros
  sind ausgeschlossen (`POI_OUT` in `build_data.py`), sie standen früher fälschlich bei „ÖV“.
- Angebotspreise ≠ Transaktionspreise. Jede Bewertung zeigt Herkunft und Aussagekraft.
- Online-Ebenen (Landeskarte, Luftbild, Parzellen, Strassenlärm, Bauzonen) kommen live von geo.admin.ch;
  in der Claude-Artefakt-Vorschau blockiert, auf einer eigenen Webseite (z. B. GitHub Pages) verfügbar.

## Erweiterter Umkreis Zürich (seit 23.12.2026)

- **Gebiet:** 8,28 bis 8,88 Ost, 47,20 bis 47,58 Nord, 200 Gemeinden von Baden bis Rapperswil und Winterthur. Startansicht (`start` in `meta.json`) bleibt Zürich mit Glattal.
- **Register:** 2179 laufende Bauvorhaben (16'889 Wohnungen im Bau) und 3358 fertige Überbauungen seit 2020 mit 61'367 Wohnungen. Feld `mix` = [Zimmer, Anzahl, mittlere Fläche] aus dem Wohnungsregister. Halbe Zimmer zählt das Register nicht.
- **Ansicht `#verkauft`** (`renderSold`): fertige Häuser, verkaufte Wohnungen mit zuletzt verlangtem Preis, bezahlte Neubaupreise der Stadt, bezahlte Preise je Gemeinde.
- **Bezahlte Preise:** Stadt Zürich (Stockwerkeigentum nach Baualter und Zimmerzahl, CC0) und Statistik Kanton Zürich (Median je Gemeinde). Einzelne Kaufpreise sind in der Schweiz nicht öffentlich. In zwölf kleinen Quartieren gilt der Wert des Kreises.
- **Nur Kanton Zürich:** Parzellen, Bauzonen, Baugesuche und Gemeindepreise. Für Aargau, Schwyz, Zug und St. Gallen fehlen sie.
- **Andere Verzeichnisse:** Wohnify diente als Hinweisgeber für fünf Projekte (Link je Projekt, drei mit dem Register bestätigt). Baulens und GenosSenschaffen verbieten in ihren AGB das automatische Auslesen, von dort sind keine Daten übernommen.
- **Adressen im Register:** Gleiche Strassennamen gibt es in mehreren Orten, darum zählt in `build_projects.py` auch die Postleitzahl (`register`).

## Zielarchitektur (nächste Ausbaustufe)

- PostgreSQL + PostGIS: Tabellen `objekt`, `inserat`, `projekt`, `gebaeude`, `quelle`, `beobachtung`
  (jede Angabe mit Quelle, Erhebungs- und Aktualisierungsdatum, Verlässlichkeit, Flag gemessen/geschätzt)
- FastAPI-Backend: Import-Jobs (CSV, Excel, PDF-Exposés, GIS), Dubletten-Abgleich, Vektor-Kacheln
- Frontend: diese App als Basis, später React/Next.js
- Weitere Quellen: BFS STATENT, Leerwohnungszählung, DiDok-Haltestellen, Lärmkataster,
  Baugesuche mit Bauherrschaft (Amtsblatt), Handänderungen weiterer Orte

## Kaufpreise und Anfragen
- Felder je Projekt in `tools/projects_src.json`: `whg` (z Zimmer, m Fläche, p Kaufpreis, typ, lage, mk Merkmale, st Stand, u Quelle), `zi` und `m2` (Spanne im Projekt), `baurecht`, `kontakt` (wer, mail, web, note). `build_projects.py` rechnet daraus Preisspanne, `ppmVon`, `ppmMed` und `ppmBis`.
- Alle Preise sind Angebotspreise aus der Websuche vom 23.12.2026, keine bezahlten Preise. Widersprüchliche Angaben sind weggelassen oder im Hinweis genannt. Projekte im Baurecht zählen in den Balken nicht mit.
- „Anfrage stellen“ (`openAnf`, `anfText`): Auswahl der Wohnungen, Fragen und Text. Die Seite sendet nichts selbst, sie öffnet das Mailprogramm (`mailto:`), der Text lässt sich auch kopieren. Gespeichert wird nur im Browser (`immoatlas.anfrage.v1`: Name, Telefon, eigene Adressen, Datum).
- Nur öffentlich belegte Firmenadressen hinterlegen, keine Adressen einzelner Personen.

## Novanest (Stand 23.12.2026)

Von 790 Einträgen für die Kantone Zürich und Luzern liegen 521 in Gemeinden, die die Karte berührt. 87 davon liegen neben
dem Kartenausschnitt, 43 gehören zu Projekten aus der Websuche (dort ergänzt, mit Link), 9 sind Doppel. Bleiben 382 eigene Projekte (`nn-…`).

- **Rechte:** `robots.txt` erlaubt die Projektseiten (nicht `/api/`). Texte, Darstellung und Auswahl dürfen laut Bedingungen nicht ohne
  Zustimmung gewerblich verwendet werden, Bilder gehören ihren Urhebern. Darum nur Fakten in eigener Form, keine Beschreibungen, keine Bilder,
  jeder Eintrag mit Link. Vor einer öffentlichen oder gewerblichen Nutzung bei hello@novanest.ch nachfragen.
- **Ablauf** (in einem leeren Arbeitsordner, langsam, eine Verbindung): `lists.py zurich` / `lists.py lucerne` → `sel.py` → `det.py` → `parse.py` → `conv.py` → `geo.py` → `merge.py` → `write.py`,
  dann `build_projects.py`. `write.py` braucht `src0.json` (= `projects_src.json` ohne novanest-Ergänzungen, aus Commit 545b495).
- **Lage:** Adressliste, sonst amtlicher Adressdienst (geo.admin.ch). 62 nur ungefähr, 71 ohne Adresse (`ohneLage`): nur in der Tabelle, nicht auf der Karte und nicht in Umkreisen.
- **Status:** `miete` = In Vermietung, `vergeben` = verkauft oder vermietet, `offen` = Stand unklar. Bei Treffern im Bestand bleibt der Baustand, die Angabe von novanest steht in `vm`.
- **Kontakte:** nur Firmen- und Projektadressen. Adressen einzelner Personen werden weggelassen.
- **Erweiterung:** 394 weitere Einträge für den grösseren Umkreis geladen, 334 übernommen (die übrigen liegen ausserhalb oder sind doppelt). Dafür statt `write.py` das Skript `write_neu.py` nehmen, es hängt nur Neues an. Diese 334 sind noch nicht mit den Projektseiten verglichen, die Umgebung erreichte sie nicht.
- Baugesuche führt novanest nur für GE, VD, VS, FR, JU und BE, nichts für Zürich oder Luzern.

## Abgleich mit den Projektseiten (Stand 23.12.2026)

Von 472 Projekten hatten 421 eine eigene Seite des Anbieters. 363 davon nennen vergleichbare Zahlen, 43 nicht, 15 waren nicht lesbar oder nicht erreichbar.
Bei 29 Projekten wichen Angaben ab, bei 183 kam etwas dazu (3347 einzelne Wohnungen, davon rund 330 mit Kaufpreis, dazu Mieten und Firmenadressen).

- **Ablauf** (Skripte in `tools/original/`, laufen in einem leeren Arbeitsordner): `crawl.py` lädt die Seiten langsam und beachtet `robots.txt`, `js.js` öffnet im Browser, was nur dort lesbar ist,
  `uscan.py` liest die Wohnungslisten, `zus.py` vergleicht und schreibt `original_src.json`. Danach `build_projects.py`. Pfade in den Skripten anpassen.
- **Regel:** Was auf der Projektseite steht, geht vor. Listen gelten nur, wenn sie zur Wohnungszahl und zu Fläche und Zimmern passen. Einzelfälle stehen in `hand.json` (`set` = von Hand geprüfte Angabe, `nein` = Liste nicht übernehmen).
- **Vorsicht:** Einige Baukasten-Seiten enthalten Reste anderer Projekte (z. B. dieselben Firmen auf vier Seiten). Solche Angaben sind weggelassen.
- **Felder:** `ab` (u Seite, st Ergebnis, ok, korr, neu), `freiStand`, je Wohnung `r` Miete im Monat (`rn` = netto), `st` auch `vermietet`. Ohne `u` stammt die Wohnung von der Seite in `ab.u`.
- Portale (Homegate, ImmoScout24, Comparis, newhome und ähnliche) wurden nicht gelesen.

## Oberfläche seit 23.12.2026 („Karte zuerst“)
- Beim ersten Öffnen fragt ein Fenster (`#startd`) nach Kaufen oder Mieten und der Region. Gespeichert in `S.q.art` (`kauf`, `miete`, `alle`).
- Filterleiste `#fbar`: Kaufen/Mieten, Ort, Preis, Zimmer. Alles andere steht unter „Mehr“ (`#side`). Die Leiste gilt für Karte, Liste, Überblick und Tabelle (`qFit`, `qArt`, `ortQ`, `zQ`, `pQ`).
- `qFit(p)`: 2 = passt, 1 = könnte passen (Preis oder Zimmerzahl unbekannt), 0 = passt nicht. Fälle mit 1 blendet „Auch diese zeigen“ ein.
- Karte mit Preisschildern, links die Projektliste `#lp`, rechts das Projekt `#detail` (Wohnungen, Lage, Preise, Quellen). Am Handy: Liste als eigene Ansicht, Leiste unten, Projekt erst klein, dann gross.
- Überblick (`ueberHtml`): Schritte, Kennzahlen, Preis pro m² nach Gebiet, Wohnungen je Bezugsjahr, günstigste Projekte.
- Projekte, deren Quelle Miete oder Eigentum nicht nennt, erscheinen in beiden Ansichten.

## Kostenrechner
`rechner.js` rechnet (ohne Oberfläche), `renderCalc` in `app.js` zeigt an. Prüfen: `node tools/test_rechner.js`.
- Kaufen: Zins, Abzahlung der zweiten Hypothek auf zwei Drittel in 15 Jahren, Unterhalt; 20 % Eigenmittel, davon 10 % nicht aus der 2. Säule; Tragbarkeit mit kalkulatorischem Zins und höchstens einem Drittel des Einkommens; höchster Kaufpreis.
- Mieten: Wohnkosten, Anteil am Einkommen, Kaution. Mieten aus Projekten gelten als brutto, dann sind die Nebenkosten 0.
- Kaufen oder mieten: Vermögen nach Jahren, ohne Steuern und Verkaufskosten.
- Vorgaben sind änderbare Annahmen: Zins 2 %, kalkulatorisch 5 %, Unterhalt 1 %, Kaufnebenkosten Zürich 0,3 % und Luzern 2 %. Zürich und der Luzerner Notartarif stammen aus nicht amtlichen Quellen.
- Quellen stehen in der App unter „Regeln und Quellen“ (`calcQuellen`).

### Reiter „Vermieten“ (seit 23.12.2026)
`vermieten(i)` in `rechner.js` rechnet Monat für Monat: Nettomiete minus Leerstand, Verwaltung, Unterhalt, Steuern, Zins und Abzahlung, am Ende der Verkauf.
- Kredit: feste Laufzeit bis schuldenfrei (gleiche Rate, nach der Zinsbindung neu gerechnet) oder nur das Nötige (zwei Drittel in zehn Jahren). Dazu Extra-Zahlung und Mietüberschuss.
- `wege`: dreimal das gleiche Geld im Monat, zu 100, 50 oder 0 % in den Kredit, der Rest wird angelegt. Die Schwelle ist der Zins nach Steuern (`zNetto`).
- `irr` ist die Rendite auf das eigene Geld samt Verkauf, `wertNoetig` die Wertsteigerung, ab der sie die andere Anlage erreicht.
- Zinsabzug nach der Regel ab 2029 (Anteil der vermieteten Wohnung am Vermögen), für alle Jahre. Gewinnsteuer Zürich nach § 225 StG, Luzern nur grobe Annahme.
- Annahmen ohne Quelle: Miete 3,5 % des Preises, Verwaltung 5 %, Verkaufskosten 3 %, Grenzsteuersatz 25 %, Empfehlung „anlegen“ erst ab 1 Punkt Abstand.
- Fehlt: Abschreibung (Deutschland), grosse Sanierungen, Vermögenssteuer, Baurechtszins.
