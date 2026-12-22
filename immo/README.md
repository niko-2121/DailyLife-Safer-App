# Immo-Atlas – Immobilien- und Standortanalyse Luzern / Zürich

Interaktive Karte mit echten Geodaten, Neubauprojekten, Inseraten, Mikro-/Makrolage,
Quadratmeterpreis-Vergleich und Dashboard. Läuft komplett im Browser (keine Build-Stufe).

## Stand (22.12.2026)

| Phase | Inhalt | Stand |
|---|---|---|
| 1 Karte | Strassen mit Namen, Gebäude (2D/3D), Gewässer, Grünflächen, Bahn/Tram, Gemeinde- und Kreisgrenzen, ÖV, Einkauf, Schulen, Kitas, Gastro, Freizeit, Gesundheit; Adresssuche | fertig (Overture/OSM) |
| 2 Immobilien | Bauvorhaben aus dem GWR (projektiert, bewilligt, im Bau), 16 recherchierte Neubauprojekte, 5 Infrastrukturprojekte, Parzellen und Bauzonen (Kanton Zürich), Inserate | amtlich bzw. recherchiert, **Inserate synthetisch** |
| 3 Filter & Daten | Ort, PLZ, Kreis, Kartenausschnitt, Bereich, Radius, Erreichbarkeit, Objektfilter, Markt, Projektstatus; CSV/JSON-Import mit Geocoding, Dubletten- und Ausreisser-Erkennung | fertig im Browser |
| 3b Tabelle | Neubau, Inserate, Bahn und Strasse mit eigenen Filtern, Sortierung, Quellenlink je Zeile und „Treffer auf der Karte“ | fertig |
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
  4. `gen_market.py <pkl-ordner> data/` – Projekte verorten (`projects_src.json`) und Beispielinserate erzeugen
  5. `gen_sites.py <pkl-ordner> data/` – Baustellenflächen (OSM) und Infrastrukturprojekte (`infra_src.json`)
  6. `build_official.py <pkl-ordner> <amtlich-ordner> data/` – Parzellen, Bauzonen, GWR, Bevölkerung, Kaufpreise.
     **Immer nach `build_data.py` laufen lassen**, weil es `meta.json` ergänzt.
- `data/parz/` – Kacheln von 2 km mit Parzellen (nur zh) und Gebäuden des GWR, werden erst beim Hineinzoomen geladen

Neue Region: Bounding-Box in `overture_scan.py`, `overture_extract.py`, `build_data.py` (REG) ergänzen,
Grundpreise in `gen_market.py`, Pipeline laufen lassen. Die App liest Regionen aus `meta.json`.

## Datenherkunft und Grenzen

- Geodaten: Overture Maps Release 2026-12-16.0 (OSM, ODbL; Places teils CDLA). Gebäude-Attribute (Höhe, Geschosse) lückenhaft.
- Baujahr, Wohnungen, Bauvorhaben: BFS, Eidg. Gebäude- und Wohnungsregister (frei nutzbar, Quellenangabe Pflicht). Einzelne Meldungen sind veraltet.
- Parzellen und Bauzonen: Kanton Zürich, amtliche Vermessung und Zonenpläne (frei nutzbar). Luzern gibt Parzellen nur mit
  Freigabe und gegen Gebühr ab, darum fehlen sie. „Dichte“ und „Reserve“ vergleichen mit dem Median derselben Zone, das ist kein Baurecht.
  Strassen, Gleise und schmale Streifen werden über OSM-Achsen und die Form erkannt und ausgenommen.
- Kaufpreise je Quartier: Stadt Zürich, Freihandkäufe von Stockwerkeigentum 2009–2025 (CC0). Kleine Quartiere schwanken stark.
- Bevölkerung: BFS, ständige Wohnbevölkerung.
- Inserate: **synthetische Beispieldaten** auf echten Wohngebäuden, Preise aus einem Annahmemodell (`gen_market.py`).
  Die Bedingungen der Portale (Homegate, ImmoScout24, newhome, Comparis) sind vor jedem automatischen Auslesen zu prüfen. Echte Inserate deshalb über
  CSV/JSON-Import, Lizenz/Schnittstelle oder Makler-Feeds.
- Quellenlinks: Projekte auf ihre Webseite, Bauvorhaben über die EGID auf den Eintrag im Bundesregister (api3.geo.admin.ch).
- Haltestellen, Läden, Schulen sind auf der Karte nur Punkte und nicht antippbar. Tankstellen, Garagen, Parkplätze und Reisebüros
  sind ausgeschlossen (`POI_OUT` in `build_data.py`), sie standen früher fälschlich bei „ÖV“.
- Angebotspreise ≠ Transaktionspreise. Jede Bewertung zeigt Herkunft und Aussagekraft.
- Online-Ebenen (Landeskarte, Luftbild, Parzellen, Strassenlärm, Bauzonen) kommen live von geo.admin.ch;
  in der Claude-Artefakt-Vorschau blockiert, auf einer eigenen Webseite (z. B. GitHub Pages) verfügbar.

## Zielarchitektur (nächste Ausbaustufe)

- PostgreSQL + PostGIS: Tabellen `objekt`, `inserat`, `projekt`, `gebaeude`, `quelle`, `beobachtung`
  (jede Angabe mit Quelle, Erhebungs- und Aktualisierungsdatum, Verlässlichkeit, Flag gemessen/geschätzt)
- FastAPI-Backend: Import-Jobs (CSV, Excel, PDF-Exposés, GIS), Dubletten-Abgleich, Vektor-Kacheln
- Frontend: diese App als Basis, später React/Next.js
- Weitere Quellen: BFS STATENT, Leerwohnungszählung, DiDok-Haltestellen, Lärmkataster,
  Baugesuche mit Bauherrschaft (Amtsblatt), Handänderungen weiterer Orte
