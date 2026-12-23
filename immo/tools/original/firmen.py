import json,re,collections,sys
from facts import norm,P
R=json.load(open('res.json')); J=json.load(open('js.json'))
T=collections.defaultdict(str)
for r in R: T[r['id']]+='\n'.join(x[1] for x in r['pages'])+'\n'
for i,o in J.items():
    for g in o['pages']:
        for f in g['f']: T[i]+=f['t']+'\n'
FI=r"[A-ZÄÖÜ][\w&.\-’'+/ äöüéè]{1,55}?(?:AG|GmbH|SA|Stiftung|[Gg]enossenschaft|Architekt(?:en|innen|ur)?|Architects|Pensionskasse|Baugenossenschaft)(?: (?:AG|GmbH|ETH|SIA|ETH/SIA|BSA))*"
def such(t,kopf):
    c=collections.Counter()
    for m in re.finditer(r'(?:^|\n)\s*(?:'+kopf+r')\s*:?\s*\|?\s*(?:\n|\s)\s*('+FI+r')(?=\s*(?:\n|,|\||$))',t): c[re.sub(r'\s+',' ',m[1]).strip(' |')]+=1
    return c
BH=r'Bauherr(?:schaft|in|en|)?(?: ?/ ?\w+)?|Eigentümer(?:in|schaft)?|Auftraggeber(?:in|schaft)?|Investor(?:in)?'; AR=r'Architekt(?:ur|en|in)?(?: ?(?:und|&|/) ?[\w-]+){0,2}|Architekturbüro|Projektverfasser'
if __name__=='__main__':
    n=0
    for i,t in T.items():
        p=P[i]; b,a=such(t,BH),such(t,AR)
        for k,c in(('bauherr',b),('architekt',a)):
            if not c: continue
            v=c.most_common(1)[0][0]; alt=p.get(k)
            w=lambda s:set(re.findall(r'\w{4,}',s.lower()))-{'architekten','immobilien','architektur','gmbh','genossenschaft'}
            if alt and (w(alt)&w(v)): n+=1; continue
            print(i,p['name'][:24],k,'| wir',alt,'| seite',list(c)[:3])
    print('bestätigt',n)
