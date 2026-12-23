import json,re,math,collections,sys
import sel; from conv import dom,GEN,NOW,SRC,IM,adr
G=json.load(open('geo.json')); raw={b['id'][:8]:b for b in json.load(open('raw.json'))}
STOP=set('zurich luzern neubau wohnen wohnungen projekt areal uberbauung residenz park the am im an der in und kriens horw emmen etappe wohnpark mehrfamilienhaus strasse'.split())
nz=sel.nz
for r_ in('zh','lu'):
    for x in adr.lade(IM+f'data/{r_}_adr.json'): STOP|={nz(t) for t in re.split(r'[^\wäöüÄÖÜ]+',x[2])}
STOP|=set('tower residences'.split())
NOTB={('VIVA39 Opfikonerstrasse 35-39','zh-opfikoner43'),('Wohnen im Obstgarten','zh-obstgarten')}
STOP|=set('schutzenheim zentrum dorf garten seestrasse bahnhofstrasse living'.split())-{'schutzenheim'}
STOP|=set('hongg witikon oerlikon seebach affoltern altstetten albisrieden wollishofen leimbach schwamendingen wipkingen wiedikon hottingen riesbach seefeld fluntern oberstrass unterstrass enge hirslanden friesenberg einheiten moblierte'.split())
def tok(n): return {nz(t) for t in re.split(r'[^\wäöüÄÖÜéè]+',n) if len(nz(t))>3 and nz(t) not in STOP}
def D(a,b): return math.hypot((a[0]-b[0])*75900,(a[1]-b[1])*111200)
nowpos={p['id']:(p['lon'],p['lat']) for p in NOW}; adrs=collections.defaultdict(set)
for p in SRC:
    g=p['geo']; 
    if g.get('nr'): adrs[p['id']].add((g['street'],re.sub(r'\D','',g['nr'])))
    if g.get('gwr'): m=re.match(r'(.*) (\d+)',g['gwr']); m and adrs[p['id']].add((m[1],m[2]))
ortn=lambda t:nz(re.split(r'[(,/]',t)[0]); gemq={p['id']:p.get('gem') for p in NOW}
UR={p['id']:{dom(x['u']) for x in p['quellen']}|{dom(p.get('kontakt',{}).get('web'))} for p in SRC}
GENERIC=re.compile(r'novanest|markstein|goeldi-immobilien|eterni\.ch|meili-unternehmungen|artbau-gu|caranci|homegate|immoscout|neubauprojekte|erstbezug|zentralplus|srf|tsri|stadt-zuerich|luzernerzeitung|nzz|tagesanzeiger|halter\.ch|hiag|mobimo|abz|asgz|homematch|realadvisor|ginesta|walde|comparis|swiss|zueri|bfs|admin|livingluzern|intercity|c-vanoli|romano|losinger|steiner|implenia|tend|wincasa|privera|livit|allreal|psp|marbet|eberli|jego|inizia')
fw=[]; neu=[]
for p in G:
    b=raw[p['id'][3:]]; d=dom(b.get('web')); best=None
    for q in SRC:
        if q['region']!=p['region']: continue
        dd=D(p['_pos'],nowpos[q['id']]) if p.get('_pos') and q['id'] in nowpos else None
        if (dd is None and ortn(raw[p['id'][3:]]['ort'])!=ortn(gemq.get(q['id']) or '')) or (dd or 0)>1500: continue  # anderer Ort
        a=p['geo'].get('nr') and (p['geo']['street'],re.sub(r'\D','',p['geo']['nr'])) in adrs[q['id']]
        t=tok(p['name'])&tok(q['name']); s=0
        if d and d in UR[q['id']] and not GENERIC.search(d): s+=5
        if a: s+=4
        if t and max(map(len,t))>=5: s+=3
        elif t: s+=2
        if dd is not None: s+=2 if dd<80 else 1 if dd<300 else -3 if dd>1200 else 0
        if (p['name'],q['id']) in NOTB: continue
        if s>=3 and (best is None or s>best[0]): best=(s,q['id'],round(dd) if dd is not None else None)
    (fw if best else neu).append((p,best) if best else p)
print('Treffer im Bestand',len(fw)); 
for p,b in fw: print('  ',p['name'],'|',p['geo'].get('street'),p['geo'].get('nr'),'->',b, next(q['name'] for q in SRC if q['id']==b[1]))
# doppelt innerhalb novanest
def rang(p): return (bool(p.get('preisVon')),p['status'] not in('offen','geplant'),bool(p['geo'].get('nr')),bool(p.get('kontakt',{}).get('mail')),bool(p['wohnungen']))
neu.sort(key=rang,reverse=True); keep=[]
for p in neu:
    d=dom(raw[p['id'][3:]].get('web')); m=None
    for q in keep:
        if q['region']!=p['region']: continue
        dq=dom(raw[q['id'][3:]].get('web')); t=tok(p['name'])&tok(q['name']); dd=D(p['_pos'],q['_pos']) if p.get('_pos') and q.get('_pos') and 'ohne' not in p['geo'] and 'ohne' not in q['geo'] else None
        if {p['name'],q['name']} in({'Splendid Houses','Splendid Houses II'},{'Bellavista Due','Überbauung Bellavista'},{'Überbauung Bellavista Due','Überbauung Bellavista'}): continue
        beide=p['geo'].get('nr') and q['geo'].get('nr') and (dd is None or dd>=30)
        if {p['name'],q['name']}=={'Dreispitz Zürich','Dreispitz Zurich-Schwamendingen'}: m=q; break
        same=p['geo'].get('nr') and not p['geo'].get('ungenau') and not q['geo'].get('ungenau') and p['geo'].get('street')==q['geo'].get('street') and p['geo']['nr']==q['geo'].get('nr')
        if (same or (dd is not None and dd<30 and p['geo'].get('nr') and q['geo'].get('nr') and not p['geo'].get('ungenau') and not q['geo'].get('ungenau'))) or (d and d==dq and not GENERIC.search(d) and (dd is None or dd<250) and (t or dd is not None)) or (not beide and t and max(map(len,t))>=6 and (dd is None or dd<150) and raw[p['id'][3:]]['ort'].split(' (')[0]==raw[q['id'][3:]]['ort'].split(' (')[0]): m=q; break
    if m:
        print('  doppelt:',p['name'],'~',m['name'],p['wohnungen'],m['wohnungen'])
        m['quellen']+= [x for x in p['quellen'] if x['u'] not in {y['u'] for y in m['quellen']}]
        for k in('bauherr','architekt','wohnungen','zi','m2','jahr','kontakt','frei'):
            if not m.get(k) and p.get(k): m[k]=p[k]
        if m['fertig']=='offen': m['fertig']=p['fertig']
        if m['art']!=p['art'] and {m['art'],p['art']}=={'Miete','Eigentum'}: m['art']='Miete und Eigentum'
    else: keep.append(p)
print('neu',len(keep),collections.Counter(p['region'] for p in keep))
json.dump([keep,[(p,b[1]) for p,b in fw]],open('merged.json','w'),ensure_ascii=False,indent=1)
