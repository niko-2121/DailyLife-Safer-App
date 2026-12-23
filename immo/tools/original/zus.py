# Ergebnis des Abgleichs -> tools/original_src.json
import json,re,collections,sys
from facts import *
from firmen import T
U=json.load(open('units.json')); F=json.load(open('facts.json')); R=json.load(open('res.json')); J=json.load(open('js.json'))
HAND=json.load(open('hand.json')) # geprüfte Einzelfälle: set, nein (Liste nicht übernehmen), notiz
TAG='2026-12-23'; OUT={}; REP=collections.defaultdict(list); Z=collections.Counter()
rj=collections.defaultdict(list)
# von Hand geprüfte Listen: Varianten, Gewerbe, Nebenräume und fremde Objekte weg
FIL={'nn-a21b3038':lambda L:L[:9],'nn-359b2783':lambda L:[u for u in L if 'p' not in u],'nn-c93e9a37':lambda L:[u for u in L if u.get('e')!='Attikawohnung'],'nn-73ab3f0c':lambda L:L[:6],'nn-437d0481':lambda L:L[:8],
 'nn-bc8c5a7a':lambda L:[u for u in L if 'GEWERBE' not in u['nr'].upper()],'nn-bd7c35e4':lambda L:[u for u in L if u.get('nr')],'nn-ee249e76':lambda L:[u for u in L if u.get('e')!='Attikageschoss'],
 'nn-137f21be':lambda L:[u for u in L if u.get('z')!=5.5],'nn-53b38f35':lambda L:[u for u in L if u.get('nr','').startswith('05394.21')],'nn-7639eaf9':lambda L:[u for u in L if u.get('nr')!='300'],
 'nn-54a7fadc':lambda L:[u for u in L if u['m']>=100],'nn-9b178123':lambda L:[u for u in L if u.get('z',0)>=3],'nn-a3c9ffad':lambda L:[u for u in L if u.get('z')!=1]}
def eigene(i):
    # Listen, die nur als Fliesstext gelesen werden können
    t=re.sub(r'[\s\ue000-\uf8ff]+',' ',norm(T[i])); o=[]
    if i=='nn-80b51ac2':
        for m in re.finditer(r"([AB] \d\.\d) (EG|\d\. OG|DG|Attika) (\d\.5) (\d+\.\d) m² (Reserviert|Verkauft|\d'\d{3}'\d{3})",t): o.append((m[1],m[2],m[3],m[4],m[5]))
    if i=='nn-ac11b188':
        for m in re.finditer(r"([AB]\d{3}) \d\.5-Zimmerwohnung (EG|OG|Attika) (\d\.5) (\d+\.\d) [\d.]+ [\d.]+ (reserviert|verkauft|(?:\d')?\d{3}'\d{3})",t): o.append((m[1],m[2],m[3],m[4],m[5]))
    if i=='nn-8a2ec656':
        for m in re.finditer(r"(W\d{3}|Haus \d) (?:Garten-?\w*|Geschosswohnung|Maisonette|Hausteil) (EG / 1\. OG|1\. DG / 2\. DG|EG|1\. ?OG|1\.DG|UG-DG) (\d\.5) (\d+) (?:\d+|-) \d+ (Reserviert|Verkauft|(?:\d')?\d{3}'000)",t): o.append((m[1],m[2],m[3],m[4],m[5]))
    if i=='lu-chaeppeli7':
        for m in re.finditer(r"(?<![\d.])(\d\.\d) (\d\. OG|Attika) (\d\.5) ca\. (\d+\.\d) ca\. [\d.]+ ca\. [\d.]+ (\d'\d{3}'\d{3}|\d{3}'\d{3})\S* +a-\d-\d (Frei|Verkauft|Reserviert)",t): o.append((m[1],m[2],m[3],m[4],m[5],m[6]))
    L=[]; ges=set()
    for x in o:
        if x[0] in ges: continue
        ges.add(x[0]); u={'nr':x[0],'e':x[1],'z':float(x[2]),'m':float(x[3])}
        if x[4][0].isdigit(): u['p']=int(x[4].replace("'",''))
        else: u['st']=x[4].lower()
        if len(x)>5: u['st']=x[5].lower()
        L.append(u)
    return L
for i in('nn-80b51ac2','nn-ac11b188','nn-8a2ec656','lu-chaeppeli7'):
    if i in {r['id'] for r in R}: U[i]=eigene(i); print(i,len(U[i]),[(u['nr'],u['m'],u.get('p'),u.get('st')) for u in U[i]])
U['nn-9d64b0f6']=[{'z':4.5,'m':128.2,'p':1890000,'e':'DG','nr':'302 (Variante 1)'}]
for i,g in FIL.items(): U[i]=g(U.get(i,[]))
for r in R: rj[r['id']].append(r)
def gut(u):
    m,z=u.get('m'),u.get('z')
    if z and m and not (12*z+6<=m<=75*z+45): return False
    if not m and not u.get('p') and not u.get('mb') and not u.get('mn'): return False
    if not z and (not m or m<26): return False
    if m and u.get('p') and not 4500<u['p']/m<60000: return False
    if m and u.get('mb') and not 10<u['mb']/m<110: u.pop('mb')
    if m and u.get('mn') and not 10<u['mn']/m<110: u.pop('mn')
    return True
for i,rs in rj.items():
    p=P[i]; t=norm(T[i]); n=len(t); h=HAND.get(i,{}); o={'u':rs[0].get('eff') or rs[0]['u'],'stand':TAG}; ok=[]; korr=[]; neu=[]; s={}
    if n<300 and not U.get(i): 
        o['st']='nicht erreichbar' if any(r.get('fehler') for r in rs) else 'nicht lesbar'; OUT[i]=o; Z[o['st']]+=1; continue
    W=p['wohnungen']; miete=not re.search('eigentum',p['art'] or '',re.I) and 'iete' in (p['art'] or '')
    ein=[x[0] for x in einheiten(t)]; zs=sorted(set(zimmer(t))); pr=sorted(set(v for v,_ in preise(t)))
    # Wohnungsliste
    L=[u for u in U.get(i,[]) if gut(u)]
    # Preis statt Vermerk, während andere Zeilen vergeben oder reserviert sind: noch ausgeschrieben
    if any(u.get('st') in('reserviert','verkauft','vermietet') for u in L):
        for u in L:
            if not u.get('st') and (u.get('p') or u.get('mb') or u.get('mn')): u['st']='frei'
    if any('z' in u for u in L) and W and len(L)>W: L=[u for u in L if 'z' in u]
    if h.get('nein') or len(L)<1 or (W and len(L)>W and not h.get('ja')): 
        if len(L)>1 and not h.get('nein'): REP['zuviel'].append(f"{i} {p['name'][:26]} wir {W} liste {len(L)}")
        L=[]
    N=s.get('wohnungen',h.get('set',{}).get('wohnungen',W)); voll=bool(L and N and len(L)>=.9*N)
    # Wohnungszahl
    if 'wohnungen' in h.get('set',{}): 
        if W: korr.append(['Wohnungen',W,h['set']['wohnungen']])
        else: neu.append('Wohnungszahl')
    elif W and (W in ein or (L and len(L)==W)): ok.append('Wohnungszahl')
    elif W is None and L and len(L)>=5 and not re.search(r'nn-f3095c26',i): s['wohnungen']=len(L); neu.append('Wohnungszahl')
    # Zimmer
    lz=sorted(u['z'] for u in L if u.get('z'))
    if p.get('zi'):
        a,b=p['zi']
        if voll and lz and len(lz)==len(L) and (len(L)>=N or (lz[0]<=a and lz[-1]>=b)):
            if [lz[0],lz[-1]]==[a,b]: ok.append('Zimmer')
            else: s['zi']=[lz[0],lz[-1]]; korr.append(['Zimmer',[a,b],[lz[0],lz[-1]]])
        elif a in zs and b in zs: ok.append('Zimmer')
    elif voll and lz: s['zi']=[lz[0],lz[-1]]; neu.append('Zimmer')
    lm=sorted(u['m'] for u in L if u.get('m'))
    if voll and len(lm)>=.9*len(L):
        if not p.get('m2'): s['m2']=[lm[0],lm[-1]]; neu.append('Wohnflächen')
        elif abs(lm[0]-p['m2'][0])<=1.5 and abs(lm[-1]-p['m2'][1])<=1.5: ok.append('Wohnflächen')
        elif len(L)>=N or (lm[0]<=p['m2'][0] and lm[-1]>=p['m2'][1]): s['m2']=[lm[0],lm[-1]]; korr.append(['Wohnflächen',p['m2'],s['m2']])
    # Preise
    lp=sorted(u['p'] for u in L if u.get('p')); a,b=p.get('preisVon'),p.get('preisBis'); 
    if lp and (len(lp)>=2 or not a):
        c=lp+[x for x in (a,b) if x and x in pr]; v=[min(c),max(c)]
        if not a: neu.append('Kaufpreise')
        elif v[0]==a and (v[1]==b or (b is None and v[1]==a)): ok.append('Kaufpreise')
        else: korr.append(['Kaufpreise',[a,b],v])
        s['preisVon'],s['preisBis']=v[0],(v[1] if v[1]!=v[0] else None)
    elif a and a in pr and (b is None or b in pr): ok.append('Kaufpreise')
    elif pr and not h.get('nein') and not h.get('preisok'): REP['preis'].append(f"{i} {p['name'][:26]} wir {a} {b} seite {pr[:4]}..{pr[-2:]} liste {lp}")
    # Bezug
    bz=bezug(t); jahre={x[0] for x in bz if x[0]}; wj=set(map(int,re.findall(r'20[12]\d',p['fertig'] or '')))
    if 'fertig' in h.get('set',{}): korr.append(['Bezug',p['fertig'],h['set']['fertig']]) if p['fertig'] and p['fertig']!='offen' else neu.append('Bezug')
    elif wj&jahre: ok.append('Bezug')
    elif not wj and jahre: REP['bezug'].append(f"{i} {p['name'][:24]} {p['fertig']} {bz[0][2]}")
    # Stand
    st=collections.Counter(u.get('st') for u in L)
    if voll and sum(v for k,v in st.items() if k)>=.95*len(L):
        fr=st['frei']; 
        if p.get('frei')!=fr: (korr.append(['Frei',p['frei'],fr]) if p.get('frei') is not None else neu.append('Verfügbarkeit'))
        else: ok.append('Verfügbarkeit')
        s['frei']=fr; s['freiStand']=TAG
        if fr==0 and p['status'] in('verkauf','miete','offen','kurz_vor'): korr.append(['Status',p['status'],'vergeben']); s['status']='vergeben'
        if fr>0 and p['status']=='vergeben': s['status']='miete' if miete else 'verkauf'; korr.append(['Status','vergeben',s['status']])
    # Einzelliste
    if L:
        def eint(u):
            q={'z':u.get('z'),'m':u.get('m'),'p':u.get('p')}
            if u.get('mb'): q['r']=u['mb']
            elif u.get('mn'): q['r']=u['mn']; q['rn']=1
            if u.get('e'): q['lage']=u['e']
            if u.get('nr'): q['mk']='Wohnung '+re.sub(r'^(?i:whg\.?|wohnung|wng\.?)\s*','',u['nr'])
            if u.get('st'): q['st']=u['st']
            return {k:v for k,v in q.items() if v is not None}
        o['whg']=[eint(u) for u in L]; neu.append(f'{len(L)} einzelne Wohnungen')
        if any(u.get('mb') or u.get('mn') for u in L): neu.append('Mieten')
    # Firmen, Kontakt
    if 'zi' in h.get('set',{}) and not p.get('zi') and 'Zimmer' not in neu: neu.append('Zimmer')
    if 'hinweis' in h.get('set',{}): neu.append('Hinweis')
    for k in('bauherr','architekt','mail'):
        if k in h.get('set',{}) : 
            if k=='mail':
              if not (p.get('kontakt') or {}).get('mail'): neu.append('E-Mail')
              s['mail']=h['set']['mail']; 
            elif not p.get(k): neu.append({'bauherr':'Bauherrschaft','architekt':'Architektur'}[k])
    for k,v in h.get('set',{}).items(): s[k]=v
    if h.get('notiz'): o['notiz']=h['notiz']
    o['ok'],o['korr'],o['neu'],o['set']=ok,korr,neu,s; o['st']='geprüft' if (ok or korr or neu) else 'nur Name'
    OUT[i]=o; Z[o['st']]+=1; Z['mit Korrektur']+=bool(korr); Z['mit Ergänzung']+=bool(neu); Z['ohne Abweichung']+=bool(ok and not korr)
if __name__=='__main__':
    json.dump(OUT,open('original_src.json','w'),ensure_ascii=False,indent=1)
    print(len(OUT),dict(Z),'Wohnungen',sum(len(o.get('whg',[])) for o in OUT.values()))
    for k,v in REP.items(): print('==',k,len(v)); print('\n'.join(v))
    print('== KORR'); 
    for i,o in OUT.items():
        if o.get('korr'): print(i,P[i]['name'][:24],o['korr'])
