import json,os,hashlib,collections,re,sys,warnings;warnings.filterwarnings('ignore')
from concurrent.futures import ProcessPoolExecutor
from facts import P
from units import *
R=json.load(open('res.json')); U={}; J=json.load(open('js.json')) if os.path.exists('js.json') else {}
def wert(c): return len([x for x in c if 'm' in x])+.3*len([x for x in c if 'p' in x or 'mb' in x or 'st' in x])
def best(cands,n):
    cands=sorted(cands,key=wert,reverse=True); o=list(cands[0]) if cands else []
    if n and len(o)<n:
        for c in cands[1:]:
            if not c or not all(x.get('nr') for x in c+o): continue
            neu=[x for x in c if x['nr'] not in {y['nr'] for y in o}]
            if neu and len(o)+len(neu)<=n: o+=neu
    return o
def dd(n,L):
    d=dedup([dict(u) for u in L]); return L if n and len(L)==n and len(d)<n and len({u['nr'] for u in L if u.get('nr')}) in(0,n) else d
def job(r):
    C=[]; n=P[r['id']]['wohnungen']
    for u,t in r['pages']:
        for v in {u,r['u']}:
            f='pg/'+hashlib.md5(v.encode()).hexdigest()+'.html'
            if os.path.exists(f):
                try: C.append(dd(n,tabellen(open(f,errors='replace').read())))
                except Exception as e: print('E',r['id'],e)
        C.append(dd(n,text_zeilen(t)))
    for pg in J.get(r['id'],{}).get('pages',[]):
        for f in pg['f']:
            try: C.append(dd(n,tabellen(open('jh/'+f['k']+'.html').read())))
            except Exception as e: print('E',r['id'],e)
            C.append(dd(n,text_zeilen(f['t'])))
    return r['id'],best(C,P[r['id']]['wohnungen'])
with ProcessPoolExecutor(3) as ex:
    for i,b in ex.map(job,R,chunksize=8):
        if b: U[i]=max(U.get(i,[]),b,key=len)
json.dump(U,open('units.json','w'),ensure_ascii=False)
print(len(U),'Projekte',sum(map(len,U.values())),'Wohnungen; mit Preis',sum('p' in x for v in U.values() for x in v),'mit Miete',sum('mb' in x or 'mn' in x for v in U.values() for x in v))
ALT=json.load(open('units_alt.json')) if os.path.exists('units_alt.json') else {}
for i,b in U.items():
    if ALT.get(i)==b: continue
    p=P[i]; z=sorted({x['z'] for x in b if 'z' in x}); m=[x['m'] for x in b if 'm' in x]; q=[x['p'] for x in b if 'p' in x]; q2=[x.get('mb') or x.get('mn') for x in b if 'mb' in x or 'mn' in x]
    print(i,p['name'][:24],'|',p['art'][:5],p['wohnungen'],'->',len(b),'| zi',p.get('zi'),z[:1]+z[-1:],'| m',p.get('m2'),[min(m),max(m)] if m else '','| p',p.get('preisVon'),p.get('preisBis'),[len(q),min(q),max(q)] if q else '','| r',[len(q2),min(q2),max(q2)] if q2 else '',dict(collections.Counter(x.get('st','-') for x in b)))
