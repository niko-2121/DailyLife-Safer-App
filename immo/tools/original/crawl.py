# Projektseiten + passende Unterseiten; pro Host nacheinander, robots.txt beachtet
import json,re,os,subprocess,time,hashlib,html,threading,collections
from urllib.parse import urljoin,urlparse,urldefrag
from urllib.robotparser import RobotFileParser
from concurrent.futures import ThreadPoolExecutor
P=json.load(open('/home/user/DailyLife-Safer-App/immo/data/projects.json')); os.makedirs('pg',exist_ok=True)
SKIP=re.compile(r'homegate|immoscout|comparis|newhome|neubauprojekte\.ch|erstbezug|novanest')
UA='Mozilla/5.0 (compatible; Faktenabgleich/1.0)'
KEY=re.compile(r'wohnung|angebot|preis|verfuegbar|verfügbar|mieten|kaufen|objekt|einheit|apartment|facts|fakten|eckdaten|zahlen|projekt|kontakt|contact|lage|uebersicht|übersicht|miet|vermietung|verkauf|beratung|einblick|architekt|baubeschrieb|termin',re.I)
BAD=re.compile(r'\.(pdf|jpe?g|png|webp|svg|zip|mp4|ics|css|js)(\?|$)|datenschutz|impressum|agb|privacy|login|/en/|/fr/|/it/|wp-json|/feed|mailto:|tel:|javascript:',re.I)
def get(u):
    f='pg/'+hashlib.md5(u.encode()).hexdigest()
    if os.path.exists(f+'.html'): return open(f+'.html',errors='replace').read(),json.load(open(f+'.json'))
    r=subprocess.run(['curl','-sS','-L','--max-redirs','5','--compressed','-m','25','--max-filesize','6000000','-A',UA,'-w','\n%{http_code} %{url_effective} %{content_type}','-o',f+'.html','-H','Accept-Language: de-CH,de',u],capture_output=True,text=True)
    m=r.stdout.strip().split(' ')+['','','']; meta={'u':u,'code':m[0],'eff':m[1],'ct':m[2],'err':r.stderr.strip()[:160]}
    if not os.path.exists(f+'.html'): open(f+'.html','w').close()
    json.dump(meta,open(f+'.json','w')); time.sleep(.7)
    return open(f+'.html',errors='replace').read(),meta
RB={}; 
def robots(u):
    p=urlparse(u); b=f'{p.scheme}://{p.netloc}'
    if b not in RB:
        t,m=get(b+'/robots.txt'); rp=RobotFileParser(); rp.parse(t.splitlines() if m['code']=='200' and '<html' not in t[:500].lower() else []); RB[b]=rp
    return RB[b].can_fetch('Faktenabgleich',u)
def text(h):
    h=re.sub(r'(?is)<(script|style|noscript|svg|head)\b.*?</\1>',' ',h); h=re.sub(r'(?i)</(td|th)>',' | ',h); h=re.sub(r'(?i)<(br|/p|/div|/li|/tr|/h\d|/section|/span|/a)\b[^>]*>','\n',h)
    t=html.unescape(re.sub(r'<[^>]+>',' ',h)); t=re.sub(r'[ \t\u00a0\u202f\u2009]+',' ',t); return re.sub(r'\s*\n\s*','\n',t).strip()
def links(h,base):
    o=[]
    for m in re.finditer(r'(?is)<a\b[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',h):
        u=urldefrag(urljoin(base,html.unescape(m[1])))[0]; a=re.sub(r'<[^>]+>',' ',m[2])
        if u.startswith('http') and urlparse(u).netloc.replace('www.','')==urlparse(base).netloc.replace('www.','') and not BAD.search(u): o.append((u,a.strip()))
    return o
def job(host,items):
    out=[]
    for pid,u in items:
        r={'id':pid,'u':u,'pages':[]}
        try:
            if not robots(u): r['fehler']='robots'; out.append(r); continue
            h,m=get(u); r['code']=m['code']; r['err']=m['err']; eff=m['eff'] or u
            if m['code']!='200': r['fehler']='http '+m['code']; out.append(r); continue
            r['eff']=eff; r['pages'].append((eff,text(h)))
            deep=len(urlparse(u).path.strip('/'))>3 and len(items)>=1 and len([1 for x in items])>1
            seen={eff.rstrip('/'),u.rstrip('/')}; c=[]
            if not deep:
                for l,a in links(h,eff):
                    if l.rstrip('/') in seen: continue
                    s=(3 if re.search(r'wohnung|angebot|preis|verf|miet|einheit|apartment|objekt',l+' '+a,re.I) else 2 if re.search(r'fact|fakt|eckdat|zahl|projekt|kontakt|contact',l+' '+a,re.I) else 1 if KEY.search(l+' '+a) else 0)
                    if s: seen.add(l.rstrip('/')); c.append((s,l))
                c.sort(key=lambda x:-x[0])
            for s,l in c[:7]:
                if not robots(l): continue
                h2,m2=get(l)
                if m2['code']=='200' and 'html' in (m2['ct'] or 'html'): r['pages'].append((m2['eff'],text(h2)))
        except Exception as e: r['fehler']=repr(e)[:200]
        out.append(r)
    with L: RES.extend(out); json.dump(RES,open('res.json','w'),ensure_ascii=False); print(len(RES),host,[(x.get('fehler') or len(x['pages'])) for x in out],flush=True)
L=threading.Lock(); RES=[]; J=collections.defaultdict(list)
for p in P:
    if not any('novanest' in q['u'] for q in p['quellen']): continue
    us=[q['u'] for q in p['quellen'] if q['t']=='Projektseite'] or [p['kontakt'].get('web')] if p.get('kontakt') or any(q['t']=='Projektseite' for q in p['quellen']) else []
    # Treffer im Bestand: auch die übrigen Projektquellen auf eigener Domain
    if not us or not us[0]: us=[q['u'] for q in p['quellen'] if 'novanest' not in q['u']][:1]
    for u in us:
        if u and not SKIP.search(u): J[urlparse(u).netloc.replace('www.','')].append((p['id'],u))
print(len(J),'Hosts',sum(map(len,J.values())),'Seiten')
with ThreadPoolExecutor(14) as ex:
    for h,i in J.items(): ex.submit(job,h,i)
print('ENDE')
