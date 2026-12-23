import os; IMMO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/'
import re,html,json,glob,unicodedata,sys
sys.path.append(IMMO+'tools'); import adr
def nz(s): return re.sub(r'[^a-z]','',unicodedata.normalize('NFD',s.lower().replace('ü','u').replace('ä','a').replace('ö','o')).encode('ascii','ignore').decode())
P=IMMO+'data/'; O={}
for r in('zh','lu'):
    for x in adr.lade(P+r+'_adr.json'):
        n=x[2]; O.setdefault(nz(n),r); O.setdefault(nz(re.sub(r'\b(ZH|NW|LU|AG|SZ|SG|ZG)$|\(.*|b\. .*| am Rigi','',n)),r)
def cards(f):
    h=open(f).read(); out=[]
    for m in re.finditer(r'<a class="group[^>]+href="/de/projets-neufs/projets/([0-9a-f-]{36})">([\s\S]*?)</a>',h):
        b=m[2]; g=lambda p:(lambda q:html.unescape(re.sub('<[^>]+>','',q[1])).strip() if q else '')(re.search(p,b))
        out.append(dict(id=m[1],badge=g(r'left-3 top-3[^>]*>([^<]*)'),name=g(r'<h3[^>]*>(.*?)</h3>'),ort=g(r'<p class="mt-1 text-sm[^>]*>(.*?)</p>'),kz=g(r'text-emerald-800">([^<]*Wohnung[^<]*|[^<]*CHF[^<]*|[^<]*)</p>'),typ=g(r'bg-stone-100 px-2 py-1">([^<]*)')))
    return out
def all_cards():
    C={}
    for f in sorted(glob.glob('list/*.html')):
        for c in cards(f): C.setdefault(c['id'],c)
    return C
if __name__=='__main__':
    from collections import Counter
    C=all_cards(); A=[c for c in C.values() if nz(c['ort'].split(',')[0]) in O]
    print(len(C),len(A)); print(Counter(c['ort'] for c in A).most_common(80)); print(Counter(c['ort'] for c in C.values() if c not in A).most_common(120)); print(Counter(c['badge'] for c in A),Counter(c['typ'] for c in A))
    json.dump(A,open('sel.json','w'),ensure_ascii=False)
