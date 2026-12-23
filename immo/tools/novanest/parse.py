import json,re,html,os,glob
A=json.load(open('sel.json')); MON={m:i+1 for i,m in enumerate('Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split())}
def zahl(s): return int(re.sub(r'\D','',s))
def parse(c):
    h=open(f"det/{c['id']}.html").read(); o=dict(id=c['id'],r=c['r'],name=c['name'],ort=c['ort'].rsplit(',',1)[0],kt=c['ort'].rsplit(',',1)[-1].strip(),badge=c['badge'],typ=c['typ'])
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>',h,re.S):
        try: j=json.loads(m[1])
        except Exception: continue
        for g in j.get('@graph',[]):
            if g.get('name') and g.get('description') and 'address' in g:
                o['typ2']=g['@type']; o['web']=g.get('sameAs'); o['d']=html.unescape(g['description']); o['w']=g.get('numberOfAccommodationUnits') or (g.get('numberOfRooms') if False else None)
                f=g.get('offers') or {}; o['p0'],o['p1']=f.get('lowPrice') or f.get('price'),f.get('highPrice')
    D=dict((a,html.unescape(re.sub('<[^>]+>','',b)).strip()) for a,b in re.findall(r'<dt[^>]*>([^<]*)</dt><dd[^>]*>(.*?)</dd>',h,re.S))
    o.update(adr=D.get('Adresse'),plz=D.get('PLZ'),zt=D.get('Wohnungstypen'),bt=D.get('Bauträger'),mk=D.get('Makler'),ar=D.get('Architekt'),bz=D.get('Bezug'),mail=D.get('Kontakt'))
    m=re.search(r'>(\d+)(?:<!-- -->)? (Wohnungen|Villen|Häuser|Wohnung|Villa)[^<]*(?:<!-- -->)?(?: · (?:<!-- -->)?(\d+) verfügbar)?',h[h.find('<main'):]); t=re.sub(r'\s+',' ',re.sub('(?:<[^>]+>)+','|',h[h.find('</h1>'):h.find('Das Projekt</h2>')].replace('<!-- -->','')))
    m=re.search(r'(\d+) (Wohnung|Villa|Villen|Haus|Häuser)\w*(?:[| ]*·[| ]*(\d+) verfügbar)?',t); 
    if m: o['w']=o['w'] or int(m[1]); o['frei']=int(m[3]) if m[3] else None
    m=re.search(r'Angaben erhoben am (\d+)\. (\w+) (\d{4})',re.sub('<[^>]+>','',h)); o['stand']=f"{m[3]}-{MON[m[2]]:02d}-{int(m[1]):02d}" if m and m[2] in MON else None
    o['extra']=[k for k in D if k not in('Gemeinde','Kanton','Adresse','PLZ','Wohnungstypen','Bauträger','Makler','Architekt','Bezug','Kontakt','Telefon','Mindestpreis','Höchstpreis')]
    return o
if __name__=='__main__':
    B=[parse(c) for c in A if os.path.exists(f"det/{c['id']}.html")]; json.dump(B,open('raw.json','w'),ensure_ascii=False,indent=1)
    n=len(B); print(n,{k:sum(1 for b in B if b.get(k)) for k in('web','d','adr','plz','w','frei','p0','p1','zt','bt','mk','ar','bz','mail','stand')})
    from collections import Counter
    print(Counter(b['badge'] for b in B),Counter(b['bz'] for b in B).most_common(60)); print(Counter(x for b in B for x in b['extra'])); print([b['adr'] for b in B][:70]); print([b['mail'] for b in B if b['mail']]); print([b['zt'] for b in B if b['zt']][:50])
    print([ (b['name'],b['d'][:350]) for b in B if not b['adr']][:14])
