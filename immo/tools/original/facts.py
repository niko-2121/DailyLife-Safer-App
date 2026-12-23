# Fakten aus dem Text der Originalseiten lesen, mit Fundstelle
import json,re,collections
P={p['id']:p for p in json.load(open('/home/user/DailyLife-Safer-App/immo/data/projects.json'))}
W={'ein':1,'eine':1,'zwei':2,'drei':3,'vier':4,'fünf':5,'sechs':6,'sieben':7,'acht':8,'neun':9,'zehn':10,'elf':11,'zwölf':12,'dreizehn':13,'vierzehn':14,'fünfzehn':15,'sechzehn':16,'siebzehn':17,'achtzehn':18,'neunzehn':19,'zwanzig':20}
MON={m:i+1 for i,m in enumerate('januar februar märz april mai juni juli august september oktober november dezember'.split())}
def norm(t):
    t=t.replace('½','.5').replace('\u00bd','.5').replace('’',"'").replace('‘',"'").replace('´',"'").replace('`',"'").replace('m 2','m²').replace('m2','m²').replace('M²','m²').replace('\u2011','-').replace('\u00ad','')
    t=re.sub(r'(\d) ?1/2\b',r'\1.5',t); t=re.sub(r'(\d) \.5',r'\1.5',t); t=re.sub(r'(\d),5(?=[ -–]*(?:Zi|zi|-|bis|und|,))',r'\1.5',t); return t
def ctx(t,m,a=50,b=50): return re.sub(r'\s+',' ',t[max(0,m.start()-a):m.end()+b])
ART=r'(?:Eigentums|Miet|Neubau|Familien|Genossenschafts|Attika|Terrassen|Senioren|Alters|Komfort|Dachgeschoss)?-?'
def einheiten(t):
    o=[]
    for m in re.finditer(r'\b(\d{1,3}|'+'|'.join(W)+r')\s+((?:[a-zäöüß,\-]+\s+){0,3})('+ART+r'(?:wohnungen|Wohnungen|wohneinheiten|Wohneinheiten|Residenzen|Appartements|Apartments|Doppeleinfamilienhäuser|Reihenhäuser|Einfamilienhäuser|häuser))',t):
        n=int(m[1]) if m[1].isdigit() else W[m[1].lower()] if m[1].lower() in W else None
        if n is None or n<1 or n>999: continue
        pre=t[max(0,m.start()-14):m.start()]
        if re.search(r'[\d.,]\s*$|(?:nr|je|pro|bis|von|zu|noch|letzte[nr]?|weitere[n]?)\.?\s*$',pre,re.I): continue
        if re.search(r'noch|frei|verfügbar|letzte',m[2]): continue
        o.append((n,m[3],ctx(t,m,40,30)))
    return o
def zimmer(t):
    z=[]
    for m in re.finditer(r'((?:\d(?:\.5)?\s*(?:-|–|bis|und|,|/|\+)?\s*){1,6})-?\s*(?:Zimmer|Zi\b\.?|zimmer|ZIMMER)',t):
        for x in re.findall(r'(?<![\d.])\d(?:\.5)?(?![\d])',m[1]):
            x=float(x)
            if 1<=x<=8.5: z.append(x)
    for m in re.finditer(r'(?i)(?:zimmer|zi\.)\s*[:|\n]\s*(\d(?:\.5)?)(?![\d.])',t): z.append(float(m[1]))
    return z
def preise(t):
    o=[]
    for m in re.finditer(r"(?:CHF|Fr\.|SFr\.)\s*(\d{1,2}[' ]\d{3}[' ]\d{3}|\d{3}[' ]\d{3}|\d{6,8})(?!\d)",t):
        v=int(re.sub(r'\D','',m[1])); 
        if 250000<=v<=20000000: o.append((v,m.start()))
    for m in re.finditer(r"(?<![\d'])(\d{1,2}'\d{3}'\d{3})(?!['\d])(?:\.[-–]{1,2})?",t):
        v=int(re.sub(r'\D','',m[1])); 
        if 400000<=v<=20000000: o.append((v,m.start()))
    return o
def bezug(t):
    o=[]
    for m in re.finditer(r'(?i)(bezug\w*|bezieh\w*|fertigstellung|einzug\w*|erstbezug)([^.]{0,70}?)((?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Frühling|Frühjahr|Sommer|Herbst|Winter|Anfang|Mitte|Ende|\d\. ?Quartal|Q[1-4]|\d{1,2}\.\d{1,2}\.)?\s*/?\s*(20[12]\d)(?:/\d\d(?:\d\d)?)?)',t): o.append((int(m[4]),re.sub(r'\s+',' ',m[3]).strip(),ctx(t,m,20,20)))
    for m in re.finditer(r'(?i)(bezug\w*|bezieh\w*)[^.]{0,30}(per sofort|ab sofort|sofort|nach vereinbarung)',t): o.append((None,m[2],ctx(t,m,10,10)))
    return o
def mails(t,h=''): return sorted(set(x.lower() for x in re.findall(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+',t+' '+h)))
def zeilen(t):
    """Tabellenzeilen: Zimmer, Fläche, Preis, Stand"""
    o=[]
    for z in re.split(r'\n',re.sub(r'\|\s*\n','| ',t)):
        if z.count('|')>=3 and re.search(r'\d',z): o.append(re.sub(r'\s+',' ',z)[:240])
    return o
