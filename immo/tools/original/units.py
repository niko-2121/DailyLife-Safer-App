# Wohnungstabellen aus HTML lesen -> Liste {nr,z,m,etage,p,mb(rutto),mn(etto),st}
import re,html
import lxml.html
from bs4 import BeautifulSoup
def cl(s): return re.sub(r'(?i)\bm ?2\b|(?<=\d)m ?2\b','m²',re.sub(r'\s+',' ',(s or '').replace('\u00ad','').replace('\u00a0',' ').replace('\u202f',' ').replace('\u2009',' ').replace('’',"'").replace('‘',"'").replace('´',"'").replace('½','.5').replace('360°',''))).strip()
def num(s):
    m=re.search(r"\d[\d' ]*(?:[.,]\d+)?",s); 
    if not m: return None
    x=m[0].replace("'",'').replace(' ','').replace(',','.'); 
    try: return float(x)
    except: return None
ST=[('verkauft',r'verkauft|vergeben|notariell'),('vermietet',r'vermietet'),('reserviert',r'reserv'),('frei',r'verfügbar|\bfrei\b|zu verkaufen|zu vermieten|available|interessiert|bewerben|anfragen')]
def stand(s):
    s=s.lower()
    if re.search(r'nicht (mehr )?(verfügbar|frei)',s): return 'vergeben'
    for k,r in ST:
        if re.search(r,s): return k
def etage(s):
    s=cl(s)
    if re.fullmatch(r'(EG|UG|GG|DG|HP|AG|Attika\w*|Dachgeschoss|Erdgeschoss|Gartengeschoss|Hochparterre|Maisonette|Parterre)([ ,+–/-].{0,18})?',s,re.I) or re.fullmatch(r'(\d{1,2}\.?\s*(-|–|/|und|\+)?\s*){1,2}\s*(OG|Obergeschoss|Stock|UG|DG)\b.{0,16}',s,re.I) or re.fullmatch(r'OG ?-?\d{0,2}',s,re.I):
        return re.sub(r'Obergeschoss','OG',re.sub(r'Erdgeschoss','EG',re.sub(r'(\d)\s*\.\s*OG',r'\1. OG',s)))[:22]
def zi(s,kopf=False):
    s=cl(s).replace(',','.')
    m=re.match(r'^(?:ca\. ?)?(\d(?:\.[05])?)\s*(?:\+|½)?\s*(?:-? ?(?:zimmer|zi\b|zi\.|zwg|zw\b|z\b|-zi).*|plus|\+)?$',s,re.I)
    if m:
        v=float(m[1]); w=re.search('[a-z]',s,re.I)
        if 1<=v<=9 and (kopf or '.5' in m[1] or w): return v
    m=re.search(r'(\d(?:\.5)?)\s*-? ?(?:zimmer|zi-|zi\.)',s,re.I)
    if m and 1<=float(m[1])<=9: return float(m[1])
HK={'z':r'^(anz\w*\.? )?(zimmer|zi\.?|rooms?|typ|grösse|zimmerzahl|whg\.?-?typ|wohnungstyp)\b','m':r'wohnfl|nwf|bwf|hnf|hwf|nnf|netto-?(wohn)?fl|brutto-?(wohn)?fl|^(fläche|grösse|m²|m2|wf|fläche \(?m.*|total wf|wohnen|wohnraum|haupt\w*fl\w*|nettofläche\*?|wfl\.?)','x':r'aussen|balkon|garten|sitzpl|terr|loggia|keller|grundst|parzell|umgeb|estrich|galerie|raumh|hobby|platz|reduit|kubatur','p':r'kaufpreis|verkaufspreis|^preise?\b|preis in|preis chf','mb':r'brutto-?(miet|mz)|mietzins brutto|miete brutto|^brutto|mietzins( |$|\*)|^miete\b|miete/m|mtl','mn':r'netto-?(miet|mz)|mietzins netto|^netto(?!.*fl)','e':r'etage|geschoss|stock|ebene|level|lage$','nr':r'^(nr|wohnung|whg|objekt|einheit|wohnungsnr|residenz|haus.*nr|bez)','st':r'status|verfüg|stand'}
def rolle(h):
    h=cl(h).lower()
    if re.search(HK['m'],h) and not re.search(r'aussen|garten|balkon|terr|keller|grundst|sitz',h): return 'm'
    if re.search(HK['x'],h): return 'x'
    for k in('mb','mn','p','z','e','st','nr'):
        if re.search(HK[k],h): return k
def zelle(u,k,c,t):
    if not c or c in '-–': return
    if k=='z': 
        v=zi(c,True)
        if v: u['z']=v
    elif k=='m':
        v=num(c)
        if v and 14<=v<=420: u.setdefault('m',round(v,1))
    elif k in('p','mb','mn'):
        v=num(c)
        if v:
            if v>=250000 and v<2e7: u['p']=int(v)
            elif 700<=v<=15000 and k!='p': u[k]=round(v)
        s=stand(c)
        if s: u['st']=s
    elif k=='e':
        e=etage(c) or (c+'. OG' if re.fullmatch(r'\d{1,2}',c) and c!='0' else 'EG' if c=='0' else None)
        if e: u['e']=e
    elif k=='st':
        s=stand(c)
        if s: u['st']=s
    elif k=='nr' and len(c)<=22 and re.search(r'\d',c): u['nr']=c
def frei_zeile(cs):
    """ohne Kopfzeile: nach Zellinhalt"""
    u={}
    for c in cs:
        if not c: continue
        if 'e' not in u and etage(c): u['e']=etage(c); continue
        if 'z' not in u and zi(c): u['z']=zi(c); continue
        if re.search(r'm²|m2',c) and 'm' not in u:
            v=num(c); 
            if v and 18<=v<=420: u['m']=round(v,1); continue
        v=num(c)
        if v and 250000<=v<2e7 and re.search(r"['.,–-]|chf",c.lower()): u['p']=int(v); continue
        if v and 900<=v<=15000 and re.search(r"chf|'|\.-|\.–",c.lower()): u.setdefault('_r',[]).append(round(v)); continue
        s=stand(c)
        if s and len(c)<40: u['st']=s
    r=u.pop('_r',None)
    if r:
        u['mb']=max(r)
        if len(r)>=2 and min(r)>max(r)*.75: u['mn']=min(r)
    return u
def tabellen(h):
    out=[]
    s=BeautifulSoup(h,'lxml')
    for t in s.find_all('table'):
        if t.find('table'): continue
        R=[[cl(c.get_text(' ')) for c in tr.find_all(['td','th'],recursive=False)] for tr in t.find_all('tr')]; R=[r for r in R if any(r)]
        if not R: continue
        w=max(map(len,R))
        # senkrechte Datenkarte
        if w<=3 and len(R)>=2:
            u={}; n=0
            for r in R:
                if len(r)<2: continue
                k=rolle(r[0])
                if k and k!='x': n+=1; zelle(u,k,r[1],r)
            if n>=2 and u.get('m') : 
                # Umgebung nach Nummer und Stand absuchen
                out.append(u); continue
        K=None
        for r in R:
            ro=[rolle(c) for c in r]; 
            if sum(1 for x in ro if x)>=2 and not any(re.search(r'\d{2,}',c) for c in r): K=ro; continue
            if K and len(r)>=len(K)-2:
                u={}
                for k,c in zip(K,r):
                    if k and k!='x': zelle(u,k,c,r)
                if 'z' not in u:
                    for c in r:
                        if zi(c): u['z']=zi(c); break
                if 'st' not in u:
                    for c in r:
                        if stand(c) and len(c)<40: u['st']=stand(c)
                if 'e' not in u:
                    for c in r:
                        if etage(c): u['e']=etage(c); break
                if ('z' in u or 'm' in u) and len(u)>=2: out.append(u)
            else:
                u=frei_zeile(r)
                if ('z' in u and 'm' in u) or ('m' in u and ('p' in u or 'mb' in u or 'st' in u)) or('z' in u and ('p' in u or 'mb' in u)): out.append(u)
    return out
def text_zeilen(t):
    """Wohnungen, die als Textblöcke stehen: Zimmerzahl, danach m², Preis und Stand in den nächsten Zeilen"""
    L=[cl(x) for x in t.split('\n')]; L=[x for x in L if x]; out=[]; u=None; d=0
    for x in L:
        y=x.replace(',','.')
        m=re.fullmatch(r'(?:zimmer:? ?)?(\d\.5)(?:[ -]*(?:zimmer|zi)\w*\.?(?:[ -]?[\w-]*wohnung\w*|[ -]?attika\w*)?)?',y,re.I)
        if m:
            if u and 'm' in u and('p' in u or 'mb' in u or 'st' in u): out.append(u)
            u={'z':float(m[1])}; d=0; continue
        if not u: continue
        d+=1
        if d>9: 
            if 'm' in u and('p' in u or 'mb' in u or 'st' in u): out.append(u)
            u=None; continue
        k=re.match(r'^(?:whg|wohnung|wng|nr)\.? ?(?:nr\.? ?)?([\w.\-/]{1,9}\d[\w.]*)$',x,re.I)
        if k and 'nr' not in u: u['nr']=k[1]; continue
        k=re.match(r'^(?:ca\. ?)?(\d{2,3}(?:[.,]\d+)?) ?(?:m²|m2)$',x)
        if k and 'm' not in u: u['m']=float(k[1].replace(',','.')); continue
        if etage(x): u['e']=etage(x); continue
        v=num(x)
        if v and 250000<=v<2e7 and len(x)<26: u['p']=int(v)
        elif len(x)<16 and stand(x): u['st']=stand(x)
    if u and 'm' in u and('p' in u or 'mb' in u or 'st' in u): out.append(u)
    return out
def dedup(U):
    o=[]; idx={}
    for u in U:
        k=(u.get('nr'),) if u.get('nr') and 'm' in u else (u.get('z'),u.get('m'),u.get('e'),u.get('p'),u.get('mb'))
        if k in idx: 
            for a,b in u.items(): idx[k].setdefault(a,b)
            continue
        idx[k]=u; o.append(u)
    return o
