# Immo-Atlas – Immobilien- und Standortanalyse Luzern / Zürich

Interaktive Karte mit echten Geodaten, Neubauprojekten, Inseraten, Mikro-/Makrolage,
Quadratmeterpreis-Vergleich und Dashboard. Läuft komplett im Browser (keine Build-Stufe).

## Stand (22.12.2026)

| Phase | Inhalt | Stand |
|---|---|---|
| 1 Karte | Strassen mit Namen, Gebäude (2D/3D), Gewässer, Grünflächen, Bahn/Tram, Gemeinde- und Kreisgrenzen, ÖV, Einkauf, Schulen, Kitas, Gastro, Freizeit, Gesundheit; Adresssuche | fertig (Overture/OSM) |
| 2 Immobilien | 10 recherchierte Neubauprojekte mit Quellen; Inserate | Projekte echt, **Inserate synthetisch** |
| 3 Filter & Daten | Ort, PLZ, Kreis, Kartenausschnitt, Bereich, Radius, Erreichbarkeit, Objektfilter, Markt, Projektstatus; CSV/JSON-Import mit Geocoding, Dubletten- und Ausreisser-Erkennung | fertig im Browser |
| 4 Standort | Mikrolage-Punkte (Distanzen, Gehzeiten, Lärmindikator); Makro je Gemeinde | Mikro fertig, Makro teilweise (BFS-Daten fehlen) |
| 5 Preisvergleich | Vergleichsobjekte (gewichtete Ähnlichkeit), Median/Mittel/Bandbreite, Quartier/Gemeinde/Region, hedonisches Modell mit Zerlegung der Abweichung | fertig, mit echten Daten neu kalibrieren |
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

Neue Region: Bounding-Box in `overture_scan.py`, `overture_extract.py`, `build_data.py` (REG) ergänzen,
Grundpreise in `gen_market.py`, Pipeline laufen lassen. Die App liest Regionen aus `meta.json`.

## Datenherkunft und Grenzen

- Geodaten: Overture Maps Release 2026-12-16.0 (OSM, ODbL; Places teils CDLA). Gebäude-Attribute (Höhe, Geschosse) lückenhaft.
- Baujahr, Wohnungen, Energie je Gebäude: **nicht enthalten** → Import aus GWR (housing-stat.ch) vorgesehen.
- Inserate: **synthetische Beispieldaten** auf echten Wohngebäuden, Preise aus einem Annahmemodell (`gen_market.py`).
  Homegate, ImmoScout24, newhome und Comparis verbieten automatisches Auslesen. Echte Inserate deshalb über
  CSV/JSON-Import, Lizenz/Schnittstelle oder Makler-Feeds.
- Angebotspreise ≠ Transaktionspreise. Jede Bewertung zeigt Herkunft und Aussagekraft.
- Online-Ebenen (Landeskarte, Luftbild, Parzellen, Strassenlärm, Bauzonen) kommen live von geo.admin.ch;
  in der Claude-Artefakt-Vorschau blockiert, auf einer eigenen Webseite (z. B. GitHub Pages) verfügbar.

## Zielarchitektur (nächste Ausbaustufe)

- PostgreSQL + PostGIS: Tabellen `objekt`, `inserat`, `projekt`, `gebaeude`, `quelle`, `beobachtung`
  (jede Angabe mit Quelle, Erhebungs- und Aktualisierungsdatum, Verlässlichkeit, Flag gemessen/geschätzt)
- FastAPI-Backend: Import-Jobs (CSV, Excel, PDF-Exposés, GIS), Dubletten-Abgleich, Vektor-Kacheln
- Frontend: diese App als Basis, später React/Next.js
- Weitere Quellen: GWR, BFS STATPOP/STATENT, Leerwohnungszählung, DiDok-Haltestellen, Lärmkataster,
  kantonale Baugesuche (Amtsblatt), Handänderungen (wo öffentlich)
