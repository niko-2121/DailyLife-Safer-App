# Lage: 1. eigene Adressliste, 2. amtlicher Adressdienst (geo.admin.ch), 3. Quartier/Flurname, sonst nur Ort
import json,re,subprocess,urllib.parse,time,os,collections
import sel
C=json.load(open('conv.json')); B={b['id'][:8]:b for b in json.load(open('raw.json'))}
CF='geocache.json'; K=json.load(open(CF)) if os.path.exists(CF) else {}
def ask(q,org):
    k=org+'|'+q
    if k not in K:
        u='https://api3.geo.admin.ch/rest/services/api/SearchServer?'+urllib.parse.urlencode(dict(searchText=q[:95],type='locations',origins=org,sr=4326,limit=6))
        r=subprocess.run(['curl','-sS','-m','20',u],capture_output=True,text=True).stdout; time.sleep(.15)
        try: K[k]=[(re.sub('<[^>]+>','',re.sub(r'<i>.*?</i>','',x['attrs']['label'])).strip(),x['attrs']['x'],x['attrs']['y'],x['attrs']['detail']) for x in json.loads(r)['results']]
        except Exception as e: print('geo',q,r[:80]); return []
    return K[k]
NAN=(8.6876,47.3697)
KTK={'Zürich':'zh','Aargau':'ag','Schwyz':'sz','St. Gallen':'sg','Zug':'zg','Luzern':'lu','Nidwalden':'nw'}
BOX={'zh':(8.28,47.2,8.88,47.58),'lu':(8.2,46.98,8.42,47.1)}
inn=lambda r,x,y:BOX[r][0]<=x<=BOX[r][2] and BOX[r][1]<=y<=BOX[r][3]
def ktok(h,r,b):  # gleicher Kanton, soweit die Antwort einen nennt
    k=KTK.get(b.get('kt'),r); m=re.search(r'\(([A-Z]{2})\)',h[0]); e=re.search(r' ch ([a-z]{2})$',h[3])
    return (not m or m[1].lower()==k) and (not e or e[1]==k)
cnt=collections.Counter(); out=[]
QU=['Höngg','Witikon','Oerlikon','Seebach','Affoltern','Altstetten','Albisrieden','Wollishofen','Leimbach','Schwamendingen','Wipkingen','Wiedikon','Hottingen','Riesbach','Seefeld','Fluntern','Oberstrass','Unterstrass','Enge','Hirslanden','Friesenberg','Zürichberg','Saatlen','Hirzenbach','Binz','Hard','Escher Wyss']
for p in C:
    b=B[p['id'][3:]]; p['ort']=re.split(r' ?[(,]',b['ort'])[0].strip(); r=p['region']; ort=re.split(r'[(,]',b['ort'])[0].strip(); ort='Zürich' if ort.startswith('Zürich') or ort=='Zurich' else ort; par=re.search(r'\((.*?)\)|Zürich-(\w+)',b['ort']); sub=(par and (par[1] or par[2])) or ''
    if p.get('_pos') and p['geo'].get('nr'): cnt['Adressliste']+=1; out.append(p); continue
    hit=None
    q=re.sub(r'\s*(?:&|\+|/|,|–|\bet\b|\bund\b).*','',b.get('adr') or ''); q=re.sub(r'(\d+[a-zA-Z]?)\s*-\s*\d+.*',r'\1',q)
    ortk=[sel.nz(t) for t in(ort,sub) if t]
    ok=lambda h:any(o in sel.nz(h[0]+h[3]) for o in ortk) or (sel.nz(ort).startswith('nanikon') and 'uster' in h[3])
    if re.search(r'\d',q):
        for h in ask(f'{q} {ort}','address'):
            m=re.search(r'\d+',q)[0]
            if ok(h) and ktok(h,r,b) and sel.nz(re.sub(r'\d.*','',q)).replace('strasse','str').replace('str','') in sel.nz(h[0]).replace('strasse','str').replace('str','') and re.search(r'\b'+m+r'(?!\d)',h[0]): hit=(h,'adr',re.sub(r'\s+\d{4} .*','',h[0])); break
    if not hit and p.get('_pos'): cnt['Strasse']+=1; out.append(p); continue
    if not hit and not re.search(r'\d',q or 'x1'):
        for h in ask(f'{q} {ort}','address,gazetteer'):
            if ok(h) and ktok(h,r,b): hit=(h,'ung',q); break
    if not hit:  # Areal- oder Flurname
        n=re.sub(r'\b(Areal|Überbauung|Wohnen|Wohnpark|Park|Projekt|Neubau|Quartier|Residenz\w*|Etappe|Zürich|Luzern|am|im|an|der|in|'+re.escape(ort)+r')\b|\d+\.?|[«»"()]','',b['name'],flags=re.I).strip(' -–,')
        if len(n)>4:
            for h in ask(f'{n} {ort}','gazetteer'):
                if ok(h) and ktok(h,r,b) and (lambda c:c.startswith(sel.nz(n)) and len(c)-len(sel.nz(n))<=2)(sel.nz(re.sub(r' \(\w\w\).*','',h[0]))) and 'Haltestelle' not in h[0]: hit=(h,'flur',re.sub(r' \(\w\w\).*','',h[0])); break
    if hit:
        h,a,t=hit; x,y=h[1],h[2]
        if not inn(r,x,y): cnt['ausserhalb']+=1; continue
        if a!='adr' and (sel.nz(t) in ortk or t in QU): hit=None
    if hit:
        p['geo']={'lon':round(x,6),'lat':round(y,6),'t':t,**({} if a=='adr' else {'ungenau':1})}; cnt[a]+=1; p['_pos']=(x,y); out.append(p); continue
    # nur Ort
    if ort=='Zürich':
        z=sub+' '+b['name']+' '+b['d']; qu=next((x for x in QU if re.search(r'\b'+x,z)),None); g=ask(f'{qu or "Zürich"} Zürich' if qu else 'Zürich','gazetteer' if qu else 'gg25')
        g=[h for h in g if 'zurich' in sel.nz(h[3])] or [('Zürich',8.5402,47.3782,'')]
    elif ort.startswith('Nänikon'): qu=None; g=[('Nänikon',*NAN,'')]
    elif ort.startswith('Hergiswil'): qu=None; g=[('Hergiswil',8.3094,46.9853,'')]
    else:
        qu=None; kt=' '+KTK.get(b.get('kt'),r); g=next((x for x in ([h for h in ask(q_,o_) if (h[3].endswith(kt) if o_=='gg25' else ktok(h,r,b) and re.match(re.escape(q_)+r'( \(|$)',h[0]))] for q_ in (ort,sub) if q_ for o_ in ('gg25','gazetteer')) if x),[])
    if not g or not inn(r,g[0][1],g[0][2]): cnt['ohne Ort/ausserhalb']+=1; print('weg:',p['name'],b['ort'],g[:1]); continue
    if qu:
        kr={**dict.fromkeys(['Höngg','Wipkingen'],10),**dict.fromkeys(['Witikon','Hirslanden','Hottingen','Fluntern','Zürichberg'],7),**dict.fromkeys(['Oerlikon','Seebach','Affoltern'],11),**dict.fromkeys(['Altstetten','Albisrieden'],9),**dict.fromkeys(['Wollishofen','Leimbach','Enge'],2),**dict.fromkeys(['Schwamendingen','Saatlen','Hirzenbach'],12),**dict.fromkeys(['Wiedikon','Friesenberg','Binz'],3),**dict.fromkeys(['Riesbach','Seefeld'],8),**dict.fromkeys(['Oberstrass','Unterstrass'],6),'Hard':4,'Escher Wyss':5}[qu]
        p['kreis']=f'Kreis {kr}'
    p['geo']={'lon':round(g[0][1],6),'lat':round(g[0][2],6),'t':(qu+', ' if qu else '')+ort,'ohne':1}; cnt['nur Quartier' if qu else 'nur Ort']+=1; out.append(p)
json.dump(K,open(CF,'w'),ensure_ascii=False); json.dump(out,open('geo.json','w'),ensure_ascii=False,indent=1); print(cnt,len(out))
print([(p['name'],p['geo'].get('t')) for p in out if 'lon' in p['geo']])
