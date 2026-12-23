import json,subprocess,re
from conv import IM,dom
SRC=json.load(open('src0.json')); P={p['id']:p for p in SRC}
keep,fw=json.load(open('merged.json'))
def clean(p):
    p={k:v for k,v in p.items() if not k.startswith('_') and v not in(None,[],{}) or k in('bauherr','architekt','wohnungen','zusaetzlich')}
    p['nn']=1; return p
for p,i in fw:
    q=P[i]; U={x['u'] for x in q['quellen']}; dm={dom(u) for u in U}
    for x in p['quellen']:
        if x['u'] not in U and not (x['t']=='Projektseite' and dom(x['u']) in dm): q['quellen'].append(x)
    k=q.setdefault('kontakt',{}); pk=p.get('kontakt',{})
    if not k.get('mail') and pk.get('mail'): k['mail']=pk['mail']; k['wer']=pk.get('wer',k.get('wer'))
    for f in('wer','web'): 
        if not k.get(f) and pk.get(f): k[f]=pk[f]
    if not k: del q['kontakt']
    for f in('zi','m2','architekt','bauherr','wohnungen','jahr'):
        if not q.get(f) and p.get(f): q[f]=p[f]
    if q.get('fertig') in(None,'offen') and p['fertig']!='offen': q['fertig']=p['fertig']
    if not q.get('preisVon') and p.get('preisVon') and re.search('igentum',q.get('art') or ''):
        q['preisVon']=p['preisVon']; 
        if p.get('preisBis'): q['preisBis']=p['preisBis']
    if p.get('frei') is not None and (p.get('wohnungen') or 0)>=0.5*(q.get('wohnungen') or 0) and not q.get('frei'): q['frei']=p['frei']; q['stand']=p['stand']
    if p['geo'].get('nr') and not p['geo'].get('ungenau') and (q['geo'].get('ungenau') or not set(q['geo'])&{'nr','gwr','osm','bei'}): print('Lage genauer',q['name'],p['geo']); q['geo']=p['geo']
    if p['_b'] in('Im Verkauf','Zu vermieten','Kauf und Miete','Ausverkauft','Vollvermietet') or (p['_b']=='Anmeldung offen' and not q.get('vm')): q['vm']=p['_b']; q['vmStand']=p.get('stand')
    if q['status']!=p['status']: print('Stand',q['name'],q['status'],'| novanest:',p['_b'],p['fertig'])
json.dump(SRC,open(IM+'tools/projects_src.json','w'),ensure_ascii=False,indent=1)
json.dump([clean(p) for p in keep],open(IM+'tools/novanest_src.json','w'),ensure_ascii=False,indent=1); print(len(SRC),len(keep))
