# Schneidet die gerenderten Bilder zu: Nischen mit weichem Rand, Tresen, Wandkachel, Knopf. Aufruf: bar_schnitt.py <Ordner mit den Bildern>/ ../../bilder/bar
import sys,os
from scipy import ndimage as nd
from PIL import Image; import numpy as np
Q=sys.argv[1]; Z=sys.argv[2].rstrip('/')+'/'; os.makedirs(Z,exist_ok=True)
WAND=np.array((18,45,36.)) 
def maske(n,a,b,pot=1.0):   # a..b: Übergang als Anteil des halben Bildes
    y,x=np.mgrid[0:n,0:n]; r=np.hypot(x-(n-1)/2,y-(n-1)/2)/(n/2); t=np.clip((b-r)/(b-a),0,1); return t*t*(3-2*t)
def halo(a,g):   # Lichtschein auf der Wand: warm statt giftgrün, Grund auf den Ton der Wandkachel gezogen
    y,x=np.mgrid[0:g,0:g]; r=np.hypot(x-(g-1)/2,y-(g-1)/2)/(g/2); k=np.clip((r-.738)/.012,0,1)[...,None]; n=g//14; ecke=np.concatenate([a[:n,:n].reshape(-1,3),a[-n:,:n].reshape(-1,3),a[:n,-n:].reshape(-1,3),a[-n:,-n:].reshape(-1,3)]).mean(0)
    d=a-ecke; L=np.clip(d,0,None).mean(-1,keepdims=True); neu=WAND+np.minimum(d,0)*.8+L*np.array((1.12,.98,.60)); return a*(1-k)+neu*k
def nische(q,z,g,gross=False):
    p=Q+q+'.png'
    if not os.path.exists(p): return print('fehlt',q)
    i=Image.open(p).convert('RGB').resize((g,g),Image.LANCZOS); a=np.asarray(i).astype(float); m=maske(g,.755,.985); a=halo(a,g); o=np.dstack([a,m*255]).round().clip(0,255).astype('uint8'); Image.fromarray(o,'RGBA').save(Z+z+'.webp',quality=84,alpha_quality=80,method=6); print(z,os.path.getsize(Z+z+'.webp')//1024,'KB')
nische('gross','gross',1170)
for q,z in (('bier','bierbar'),('wein','weinbar'),('cafe','cafe'),('pub','pub'),('club','club'),('sommer','sommer'),('cocktail','bar')): nische(q,z,780)
if os.path.exists(Q+'tresen.png'): i=Image.open(Q+'tresen.png').convert('RGB'); i=i.resize((1170,round(1170*i.height/i.width)),Image.LANCZOS); i.save(Z+'tresen.webp',quality=82,method=6); print('tresen',i.size,os.path.getsize(Z+'tresen.webp')//1024,'KB',np.asarray(i)[-6:].mean((0,1)))
w=np.asarray(Image.open(Z+'../haus/wand.webp').convert('L')).astype(float); w=w/w.mean(); w=1+(w-1)*1.5; Image.fromarray((WAND[None,None]*w[...,None]).clip(0,255).round().astype('uint8')).save(Z+'wand.webp',quality=80,method=6); print('wand',w.shape,os.path.getsize(Z+'wand.webp')//1024,'KB')
for q,z in (('knopf','knopf'),('messing','knopf-messing')):
    if not os.path.exists(Q+q+'.png'): print('fehlt',q); continue
    a=np.asarray(Image.open(Q+q+'.png').convert('RGB').resize((180,180),Image.LANCZOS)).astype(float); y,x=np.mgrid[0:180,0:180]; r=np.hypot(x-89.5,y-89.5)/90; innen=np.clip((.742-r)/.012,0,1); wand=np.median(np.concatenate([a[:16,:60].reshape(-1,3),a[:60,:16].reshape(-1,3)]),0).mean(); sch=nd.gaussian_filter(np.where(r>.75,np.clip(1-a.mean(-1)/wand,0,.9),.55),2.2)*.72*np.clip((1-r)/.14,0,1)
    al=innen+(1-innen)*sch; o=np.dstack([a*innen[...,None]+np.array((0,8,5.))*(1-innen[...,None]),al*255]); Image.fromarray(o.round().clip(0,255).astype('uint8'),'RGBA').save(Z+z+'.webp',quality=92,method=6)
