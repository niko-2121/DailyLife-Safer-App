"""Neue Einträge aus merged.json an tools/novanest_src.json anhängen (für Erweiterungen des Kartengebiets).
Aufruf im Arbeitsordner: python3 write_neu.py <pfad zu immo>
Bestehende Einträge bleiben unverändert. Treffer im Bestand werden nur angezeigt und von Hand ergänzt."""
import json, sys
f = sys.argv[1].rstrip('/') + '/tools/novanest_src.json'
M, F = json.load(open('merged.json'))
LEER = ('bauherr', 'architekt', 'wohnungen', 'zusaetzlich')
alt = json.load(open(f)); da = {p['id'] for p in alt}
neu = []
for p in M:
    if p['id'] in da:
        continue
    p = {k: v for k, v in p.items() if not k.startswith('_') and (v not in (None, [], {}) or k in LEER)}
    p['nn'] = 1
    neu.append(p)
print('Bestand', len(alt), 'neu', len(neu), 'Treffer im Bestand:', [(p['name'], i) for p, i in F])
json.dump(alt + neu, open(f, 'w'), ensure_ascii=False, indent=1)
