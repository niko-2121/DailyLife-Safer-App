import os; IMMO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/'
# novanest-Rohangaben -> Fakten im Format von projects_src.json (ohne Beschreibungstexte)
import json,re,sys,os,math,collections
import sel
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); import adr
IM=IMMO; B=json.load(open('raw.json')); SRC=json.load(open('src0.json')); NOW=json.load(open(IM+'data/projects.json'))
SRCIDS={p['id'] for p in SRC}; NOW=[p for p in NOW if p['id'] in SRCIDS]
MON=dict((m,i+1) for i,m in enumerate('Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()))
ADR={}; STR=collections.defaultdict(list)
O={'zh':(8.28,47.2),'lu':(8.2,46.98)}
for r in O:
    for st,plz,town,nn in adr.lade(IM+f'data/{r}_adr.json'):
        STR[r].append((st,plz,town,nn))
REG={r:[dict(zip(D['cols'],x),f=f) for f in('bau','fertig') for D in[json.load(open(IM+f'data/{r}_{f}.json'))] for x in D['rows']] for r in O}
def ab(s): return re.sub(r'str\.','strasse',re.sub(r'Str\.','Strasse',s or ''))
def towns(b):
    out=[]
    for t in [b['ort']]+re.split(r'[(),/]| - |-',b['ort']):
        k=sel.nz(t); 
        if k in('zurich','zurichzurich'): return {'zurich'}
        if k: out.append(k)
    return set(out)
NACH={'uitikon':['uitikonwaldegg'],'winkel':['bulach'],'kusnacht':['kusnachtzh','forch','itschnach'],'zollikon':['zollikerberg'],'opfikon':['glattbrugg','glattpark'],'emmen':['emmenbrucke'],'emmenbrucke':['emmen'],'kriens':['obernau'],'horw':['kastanienbaum','stniklausen'],'maur':['ebmatingen','forch','binz'],'lindau':['tagelswangen','winterberg','grafstal'],'regensdorf':['watt','adlikon'],'niederhasli':['oberhasli'],'luzern':['luzern'],'volketswil':['gutenswil'],'uster':['nanikon','niederuster','wermatswil','freudwil'],'fallanden':['pfaffhausen','benglen'],'dubendorf':['gockhausen'],'illnaueffretikon':['effretikon'],'wangenbruttisellen':['bruttisellen','wangen'],
 'rapperswiljona':['rapperswil','jona','wagen'],'jona':['rapperswil'],'wadenswil':['au','schonenberg'],'horgen':['horgenberg','hirzel'],'bubikon':['wolfhausen'],'stafa':['uerikon'],'egg':['esslingen','hinteregg'],'durnten':['tann'],'hombrechtikon':['feldbach'],
 'richterswil':['samstagern'],'russikon':['rumlikon','madetswil'],'zell':['kollbrunn','rikonimtosstal','ramismuhle'],'gossau':['grut','ottikon','bertschikon'],'glattfelden':['zweidlen'],'baden':['dattwil'],'badenturgi':['baden'],'illnau':['effretikon'],'effretikon':['illnau'],
 'wiesendangen':['attikon','bertschikon','gundetswil'],'pfaffikon':['pfaffikon','auslikon'],'bauma':['saland'],'affolternamalbis':['zwillikon'],'merenschwand':['benzenschwil'],'wettswilamalbis':['wettswil'],'freienbach':['pfaffikon','bach','wilen'],'cham':['hagendorn'],'aeugstamalbis':['aeugstertal'],'neftenbach':['aesch','riet','hunikon']}
# Kanton nach Postleitzahl, damit gleichnamige Orte (Pfäffikon, Wangen, Gossau, Buchs) nicht verwechselt werden
def plzkt(p):
    p=int(p or 0)
    if 6000<=p<6300: return {'Luzern','Nidwalden'}
    if 6300<=p<6400: return {'Zug'}
    if p<6000 or p in(8109,8905,8956,8957) or 8916<=p<=8919 or 8962<=p<=8967: return {'Aargau'}
    if p in(8806,8807,8808,8832,8852,8853,8855): return {'Schwyz'}
    if p==8640: return {'Schwyz','St. Gallen'}
    return {'St. Gallen'} if p in(8645,8646,8715,8734) else {'Zürich','Thurgau','Schaffhausen'}
def okstadt(r,b,town,plz):
    if r=='zh' and b.get('kt') and b['kt'] not in plzkt(plz): return False
    T=towns(b); k=sel.nz(re.sub(r'\b(ZH|NW|LU|AG|SZ|SG|ZG)$|\(.*|b\. .*| am Rigi','',town)); k2=sel.nz(town); al=set(T)
    for t in T: al|=set(NACH.get(t,[]))
    return k in al or k2 in al or any(a and k.startswith(a) and len(a)>4 for a in al)
def strfind(b,text,strict):
    """laengster passender Strassenname im Text, mit Hausnummer"""
    best=None; t=ab(text)
    for st,plz,town,nn in STR[b['r']]:
        if len(st)<5 or not okstadt(b['r'],b,town,plz): continue
        i=t.lower().find(st.lower())
        if i<0 or (i>0 and t[i-1].isalpha()): continue
        rest=t[i+len(st):]
        if rest[:1].isalpha(): continue
        m=re.match(r'\s*(?:Nr\.?\s*)?(\d{1,4})\s?([a-zA-Z](?![a-zA-Z]))?',rest)
        if strict and not m and not re.search(r'(strasse|weg|gasse|platz|halde|matt|rain|quai|ring|allee|hof)$',st): continue
        nr=(m[1]+(m[2] or '')) if m else None
        N=[x[0] for x in nn]; nr=nr and nr.lower(); m=m and re.match(r'(\d+)',m[1]); ex=None
        if nr:
            if nr in N: ex=nr
            elif m[1] in N: ex=m[1]
            else:
                w=[(abs(int(re.match(r'\d+',x)[0])-int(m[1])),x) for x in N if re.match(r'\d+',x)]
                w.sort(); near=w and w[0][0]<=6 and w[0][1]
        s=(bool(ex),bool(nr),len(st))
        if best is None or s>best[0]: best=(s,st,plz,ex,(near if nr and not ex else None),nr)
    return best
def zrange(b):
    t=(b.get('zt') or '')+' ; '; t2=t if re.search(r'\d',t) else b['d']
    t2=t2.replace('½','.5').replace(' 1/2','.5'); z=[]
    t2=re.sub(r'\(.*?\)','',t2)
    for m in re.finditer(r'((?:\d(?:[.,]5)?\s*(?:-|–|à|bis|,|et|und|/|oder)*\s*)+)-?\s*(?:Zimmer|Zi\b|pi[eè]ces)',t2):
        z+= [float(x.replace(',','.')) for x in re.findall(r'\d(?:[.,]5)?',m[1])]
    z=[x for x in z if 1<=x<=9]
    return [min(z),max(z)] if z else None
def m2range(b):
    t=(b.get('zt') or '')+' ; '+b['d']; out=[]
    for m in re.finditer(r'(\d{2,3})(?:[.,]\d)?\s*(?:m²|m2)?\s*(?:bis|–|-|und|à)\s*(?:ca\. )?(\d{2,3})(?:[.,]\d)?\s*(?:m²|m2)',t):
        a,c=int(m[1]),int(m[2])
        if 20<=a<c<=400 and not re.search(r'(Terrasse|Garten|Balkon|Büro|Gewerbe|Laden|Loggia|Aussen|Grundst|Parzelle)[^.;]{0,30}$',t[:m.start()]) and not re.match(r'[^.;,]{0,25}(Terrasse|Garten|Balkon|Büro|Gewerbe|Laden|Loggia)',t[m.end():]): out+=[a,c]
    return [min(out),max(out)] if out else None
GEN=re.compile(r'homegate|immoscout|comparis|newhome|facebook|neubauprojekte')
def dom(u): m=re.match(r'https?://(?:www\.)?([^/]+)',u or ''); return m[1].lower() if m else ''
PRIV=set(open('privat.txt').read().split()) if os.path.exists('privat.txt') else set()  # Adressen von Einzelpersonen, bleiben lokal
def privat(m):
    if m.lower() in PRIV: return True
    l=m.split('@')[0].lower(); d=m.split('@')[1].split('.')[0]
    if re.search(r'info|verkauf|kontakt|contact|vermiet|vermarkt|sales|hello|hallo|office|immo|neubau|miet|wohn|home|welcome|mail|beratung|empfang|service|admin|zuerich|luzern|zentrale|team|makler|liegen|bewirt|erst|projekt|markt|real|living|zh|new|admin',l): return False
    return m.lower() in PRIV or bool(re.fullmatch(r'[a-z]+\.[a-z-]+|[a-z]{1,3}',l))
def conv(b):
    d=b['d']; web=b.get('web'); bad=b['badge']; hin=[]
    kauf=bad in('Im Verkauf','Ausverkauft','Kauf und Miete') or re.search(r'Eigentumswohn|Stockwerkeigentum|PPE|zum Verkauf|zum Kauf|zu verkaufen|Käufer|Verkauf(?!sfl)',d)
    miet=bad in('Zu vermieten','Vollvermietet','Kauf und Miete') or re.search(r'Mietwohn|vermiet|zur Miete|Miet-',d,re.I)
    if bad=='Im Verkauf' and not re.search(r'Mietwohn|zur Miete|Miet-',d): miet=False
    if bad in('Zu vermieten','Vollvermietet') and not re.search(r'Eigentumswohn|Stockwerkeigentum|zum Kauf|zum Verkauf',d): kauf=False
    art='Miete und Eigentum' if kauf and miet else 'Eigentum' if kauf else 'Miete' if miet else 'offen'
    m=re.search(r'(\w+ )?(20\d\d)',b.get('bz') or ''); jahr=int(m[2]) if m else None; vor=False
    if jahr: mo=MON.get((m[1] or '').strip(),12); vor=(jahr,mo)<=(2026,12)
    p=dict(id='nn-'+b['id'][:8],region=b['r'],name=re.sub(r'\s+',' ',b['name']).strip(),bauherr=b.get('bt'),architekt=b.get('ar'),wohnungen=b.get('w') or None,zusaetzlich=None,art=art,jahr=jahr,fertig=b.get('bz') or 'offen',quellen=[],stand=b.get('stand'))
    p['_vor']=vor; p['_b']=bad
    if b.get('frei') is not None: p['frei']=b['frei']
    lo,hi=b.get('p0'),b.get('p1')
    if lo and lo>=150000 and 'Eigentum' in art:
        p['preisVon']=int(lo); 
        if hi and hi>lo: p['preisBis']=int(hi)
    z,m2=zrange(b),m2range(b)
    if z: p['zi']=z
    if m2: p['m2']=m2
    if re.search(r'saniert|Sanierung|Totalsan|renoviert|Renovation|umgebaut|Umbau',d) and not re.search(r'Neubau|neue[rsn]? (?:Gebäude|Wohn)',d): p['umbau']=True
    if b['typ']=='Villen': p['haus']=True
    # Einzelne Wohnung: ein Preis, eine Zimmerzahl, eine Fläche
    fl=[int(re.sub(r"\D",'',x)) for x in re.findall(r"(\d{2,3})(?:[.,]\d)?\s*(?:m²|m2)(?=[^.;]{0,25}(?:Wohnfl|,|\.|\)|$))",d)]
    if p.get('preisVon') and 'preisBis' not in p and z and z[0]==z[1] and len(set(re.findall(r'(\d+(?:[.,]\d)?)\s*(?:m²|m2)',d)))==1 and (b.get('w') in(None,1) or b.get('frei')==1):
        v=float(re.search(r'(\d+(?:[.,]\d)?)\s*(?:m²|m2)',d)[1].replace(',','.'))
        if 25<=v<=400: p['_einz']=v
    if web and not GEN.search(dom(web)): p['quellen'].append({'t':'Projektseite','u':web})
    p['quellen'].append({'t':'novanest','u':'https://novanest.ch/de/projets-neufs/projets/'+b['id']})
    k={}
    w=b.get('mk') or b.get('bt'); 
    if w: k['wer']=w
    if b.get('mail') and re.fullmatch(r'[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}',b['mail']):
        if privat(b['mail']): p['_priv']=b['mail']
        else: k['mail']=b['mail'].lower()
    if web: k['web']=web
    if k: p['kontakt']=k
    # Lage
    q=re.sub(r'\bet\b.*','',b.get('adr') or ''); g=strfind(b,q,False) if q else None
    if not (g and (g[3] or g[4])):
        for t in (b['name'],d):
            h=strfind(b,t,True)
            if h and (h[3] or h[4]) and (not g or h[1]==g[1] or not q): g=h; break
        else:
            if not g and not q: g=strfind(b,b['name']+' . '+d,True) if re.search(r'(strasse|weg|gasse)\b',ab(d)) else None
    if g:
        _,st,plz,ex,near,nr=g; p['geo']={'street':st,'plz':plz}
        if ex: p['geo']['nr']=ex
        elif near: p['geo'].update(nr=near,ungenau=1)
        N=[x for s,pl,t,nn in STR[p['region']] if s==st and pl==plz for x in nn]; x=next((x for x in N if x[0]==p['geo'].get('nr')),None) or sorted(N,key=lambda a:a[1])[len(N)//2]
        o=O[p['region']]; p['_pos']=(o[0]+x[1]/1e5,o[1]+x[2]/1e5)
        # Bundesregister
        if ex or near:
            c=[]
            for r in REG[p['region']]:
                if r['w']<3: continue
                rs,rn=(r['adr'].replace('bei ','').rsplit(' ',1)+[''])[:2]; dd=math.hypot((r['lon']-p['_pos'][0])*75900,(r['lat']-p['_pos'][1])*111200)
                same=rs==st and dd<400  # gleiche Strasse in einem anderen Ort zählt nicht
                if (same and rn==p['geo'].get('nr')) or (r['f']=='bau' and dd<(60 if same else 25)) or (r['f']=='fertig' and r.get('j',0)>=2024 and dd<(35 if same else 0)): c.append((dd,r))
            c.sort(key=lambda a:a[0])
            if c: p['geo']['gwr']=c[0][1]['adr']; p['_r']=c[0][1]
    r=p.get('_r')
    p['status']=('verkauf' if bad in('Im Verkauf','Kauf und Miete') else 'miete' if bad=='Zu vermieten' else 'vergeben' if bad in('Ausverkauft','Vollvermietet') else
        ('fertig' if 'j' in r and r['f']=='fertig' else {1:'geplant',2:'bewilligt',3:'in_bau'}[r['s']]) if r else 'fertig' if vor else 'geplant' if bad in('Demnächst','Anmeldung offen') else 'offen')
    return p
if __name__=='__main__':
    C=[conv(b) for b in B]; n=len(C)
    print(n,'mit Adresse',sum(1 for p in C if p.get('geo',{}).get('nr')),'Strasse',sum(1 for p in C if 'geo' in p),'Register',sum(1 for p in C if '_r' in p))
    print(collections.Counter(p['status'] for p in C),collections.Counter(p['art'] for p in C))
    print('einzeln',[(p['name'],p['zi'],p['_einz'],p['preisVon'],p['wohnungen']) for p in C if '_einz' in p]); print('privat',[p['_priv'] for p in C if '_priv' in p])
    json.dump(C,open('conv.json','w'),ensure_ascii=False,indent=1)
    if '-v' in sys.argv:
        for b,p in zip(B,C): print(p['name'],'|',b['ort'],'|',b.get('adr'),'->',{k:v for k,v in p.get('geo',{}).items()},p.get('zi'),p.get('m2'),p.get('preisVon'),p['status'],p['art'],p.get('wohnungen'),p.get('umbau'))
