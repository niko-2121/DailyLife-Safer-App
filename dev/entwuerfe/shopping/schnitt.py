# Ankleide: gerenderte Seiten in Fächer schneiden und die Stellplätze ausrechnen
# python3 schnitt.py <Ordner mit a.png ua.png b.png ub.png c.png d.png box.png boxleer.png kissen.png buegel.png lade.png> ../../../bilder/shop
# schreibt fach.js = die Zeile "var FACH = ..." für schweberegal.html (ua/ub: nur die Uhrenfächer, heller ausgeleuchtet)
import sys,json,os
from PIL import Image
import numpy as np
import plan as P
from plan import X,Z,lage
VON=sys.argv[1].rstrip('/')+'/'; ZIEL=sys.argv[2].rstrip('/')+'/'; HIER=os.path.dirname(os.path.abspath(__file__))+'/'; FR=-.114; Q=82
Y0={s:min(r[1] for r in S.values())-30 for s,S in P.SEITEN.items()}
DAT={k:VON+k+'.png' for k in 'a ua b ub c d box boxleer kissen buegel lade'.split()}
def kante(R): # äußere Messingkante auf der Seite
    a=lage(X(R[0])-.006,FR,Z(R[1])+.006); b=lage(X(R[2])+.006,FR,Z(R[3])-.006); return a[0],a[1],b[0],b[1]
def sp(i,n,q=Q): i.save(ZIEL+n+'.webp',quality=q,method=6); print(n,i.size,os.path.getsize(ZIEL+n+'.webp')//1024,'KB')
def pos(R,x,y,z): k=kante(R); p=lage(x,y,z); return round(p[0]-k[0],1),round(p[1]-k[1],1)
F={}
for s,S in P.SEITEN.items():
    for n,R in S.items():
        im=Image.open(DAT[('u' if n.startswith('uhr') else '')+s]).convert('RGB'); k=im.width/390; r=kante(R)
        sp(im.crop(tuple(round((v-(Y0[s] if i%2 else 0))*k) for i,v in enumerate(r))),n)
        t,form=n.split('-'); x0,y0,x1,y1=R; f=Z(y1); w,h=r[2]-r[0],r[3]-r[1]; o=dict(w=round(w,1),h=round(h,1))
        def fest(*L): o['p']=[[*pos(R,X(x0+a),y,f+z),ww,hh] for a,y,z,ww,hh in L]
        def linie(a,b,y,z,nn,ww,hh): p=pos(R,X(x0+a),y,f+z); q=pos(R,X(x0+b),y,f+z); o['l']=[p[0],q[0],p[1],nn,ww,hh]
        if t=='kleid': zr=2.66 if form=='hoch' else 1.84; fest(*[(a,.42,zr,104 if form=='hoch' else 84,178 if form=='hoch' else 140) for a in ((57,95,132,166) if form=='hoch' else (50,116,182,248,314))]); q=pos(R,X(x0+91),.42,f+zr); q2=pos(R,X(x0+273),.42,f+zr); o['r']=[q[0],q2[0],q[1],128,150,pos(R,X(x0+91),.36,f+.01)[1]]
        elif form=='reihe': z=dict(parf=.125,home=.09,gesch=.09,weit=.09,acc=.135)[t]; q=pos(R,X(x0+91),.36,f+z); q2=pos(R,X(x0+273),.36,f+z); o['r']=[q[0],q2[0],q[1],148,138]
        elif t=='parf': linie(7,(x1-x0)-9,.32,.125,dict(klein=3,halb=4,breit=6)[form],60,dict(klein=78,halb=70,breit=92)[form])
        elif t=='uhr':
            nn=dict(klein=3,halb=4,breit=7)[form]; bw=(x1-x0)/100-.16; bh=(y1-y0)/100-.16; iw=bw-.11; fw=iw/nn; z=.012+bh/2; o['m']=[[*pos(R,X((x0+x1)/2)-iw/2+fw*(i+.5),.34-.17-.07,f+z),round((fw-.045)*100),round((bh-.11-.02)*100)] for i in range(nn)]
        elif t=='home' and form=='breit': fest((73,.36,.02,118,114),(227,.36,.262,62,64),(314,.36,.505,56,50),(161,.42,.02,50,58))
        elif t=='acc': 
            if form=='klein': fest((66,.34,.175+.163,58,70),(109,.30,.18,46,42))
            elif form=='halb': fest((84,.34,.362,74,62),(141,.30,.18,58,46))
            else: fest((84,.34,.362,74,84),(168,.32,.18,76,92),(246,.32,.18,76,92),(318,.32,.18,64,92))
        elif t=='weit':
            if form=='breit': fest((41,.34,.02,74,106),(223,.27,.182,238,102))
            else: linie(10,(x1-x0)-12,.38,.09,1 if form=='klein' else 2,(x1-x0) if form=='klein' else 86,88 if form=='klein' else 80)
        F[n]=o
# Uhrenbox: 390 breit, Deckel oben
R=P.BOX; by=P.DECKEL-16; x0,y0,x1,y1=R; bw=(x1-x0)/100; bh=(y1-y0)/100; iw=bw-.27; ih=bh-.27; t=.075; fw=(iw-.15)/3; cx=X(195); cz=(Z(y0)+Z(y1))/2
for n in ('box','boxleer'):
    i=Image.open(DAT[n]).convert('RGBA'); k=i.width/390; al=np.asarray(i.getchannel('A')).astype(float); u=round((lage(0,-.62,Z(y1))[1]-by+4)*k); ra=np.ones(i.height); ra[u:]=np.linspace(1,0,i.height-u)**1.4; i.putalpha(Image.fromarray((al*ra[:,None]).astype('uint8'))); sp(i,'uhr'+n,84)
pl=lage(cx,-.24+.05*0-.15-.068,Z(y0)+.02+(Z(P.DECKEL)-Z(y0)-.02)/2); m=[]
for i in range(3): p=lage(cx-iw/2+fw*(i+.5)+t*i,-.46,cz); m.append([round(p[0],1),round(p[1]-by,1)])
u=lage(X(x0),-.62,Z(y0)); ob=lage(cx,-.10,Z(y0)+.02); F['box']=dict(h=y1+40-by,m=m,b=round((fw-.05)*100),c=round((ih-.06)*100),d=round(ob[1]-by+11.3,1),s=[round(pl[0],1),round(pl[1]-by,1)],u=round(lage(0,-.62,Z(y1))[1]-by,1))
i=Image.open(DAT['kissen']).convert('RGBA'); i=i.crop(i.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()); i.thumbnail((560,1300)); sp(i,'kissen',86); F['box']['k']=[i.width,i.height]
i=Image.open(DAT['buegel']).convert('RGBA'); i=i.crop(i.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()); sp(i,'buegel',86); F['buegel']=[i.width,i.height]
im=Image.open(DAT['lade']).convert('RGB'); k=im.width/390; R=P.LADE; a=lage(X(R[0]),-.10,Z(R[1])); b=lage(X(R[2]),-.10,Z(R[3])); sp(im.crop((round(a[0]*k),round((a[1]-R[1]+10)*k),round(b[0]*k),round((b[1]-R[1]+10)*k))),'lade')
# Holz: gespiegeltes Nussbaumfurnier, nach unten nahtlos, im Ton der gerenderten Front
e=Image.open(HIER+'../../../weinkeller/assets/oak.jpg').convert('RGB').rotate(90,expand=True).resize((585,585),Image.LANCZOS); a=np.asarray(e).astype(float)
ref=np.asarray(Image.open(DAT['d']).convert('RGB')).astype(float); kk=ref.shape[1]/390; ref=ref[int((345-Y0['d'])*kk):int((368-Y0['d'])*kk),int(20*kk):int(370*kk)]
a=(a-a.mean((0,1)))/a.std((0,1))*ref.std((0,1))*.92+ref.mean((0,1)); a=np.concatenate([a,a[:,::-1]],1).clip(0,255).astype('uint8'); sp(Image.fromarray(a),'holz',78); print('Holz',ref.mean((0,1)).round(),ref.std((0,1)).round())
open('fach.js','w').write('  var FACH = '+json.dumps(F,separators=(', ',': ')).replace('"',"'")+';\n')
