# rest_schnitt.py <Ordner mit nische.png, tisch.png>/ ../../bilder/rest : Nische mit weichem Rand, Tischbild, Wandkachel, Knopf
import sys,os; from PIL import Image; import numpy as np
Q=sys.argv[1]; Z=sys.argv[2].rstrip('/')+'/'; os.makedirs(Z,exist_ok=True); WAND=np.array((50,27,12.))
def sm(t): t=np.clip(t,0,1); return t*t*(3-2*t)
def nische(z,g,q):
    a=np.asarray(Image.open(Q+'nische.png').convert('RGB').resize((g,g),Image.LANCZOS)).astype(float); n=g//20; ecke=np.concatenate([a[-n:,:n].reshape(-1,3),a[-n:,-n:].reshape(-1,3),a[:n,:n].reshape(-1,3),a[:n,-n:].reshape(-1,3)]).mean(0)
    y,x=np.mgrid[0:g,0:g]/(g-1); dx=np.abs(x-.5)/.5; oben=sm(y/.055); seite=1-sm((dx-.90)/.10); unten=1-sm((y-.70)/.22); r=np.hypot(dx,(y-.47)/.5); ecken=1-sm((r-.985)/.16); al=oben*seite*unten*ecken
    w=(1-sm((al-.0)/.9))[...,None]; a=a+(WAND-ecke)*w   # zum Rand hin auf den Ton der Wand ziehen
    o=np.dstack([a,al*255]).round().clip(0,255).astype('uint8'); o=o[:int(g*.90)]; Image.fromarray(o,'RGBA').save(Z+z+'.webp',quality=q,alpha_quality=80,method=6); print(z,o.shape,os.path.getsize(Z+z+'.webp')//1024,'KB',ecke.round())
nische('nische',1080,84); nische('nische-klein',660,82)
i=Image.open(Q+'tisch.png').convert('RGB'); i=i.resize((1170,round(1170*i.height/i.width)),Image.LANCZOS); a=np.asarray(i).astype(float); h,b=a.shape[:2]; y=np.mgrid[0:h,0:b][0]/(h-1); al=1-sm((y-.86)/.14); o=np.dstack([a,al*255]).round().clip(0,255).astype('uint8'); Image.fromarray(o,'RGBA').save(Z+'tisch.webp',quality=84,alpha_quality=80,method=6); print('tisch',i.size,os.path.getsize(Z+'tisch.webp')//1024,'KB')
w=np.asarray(Image.open(Z+'../haus/wand.webp').convert('L')).astype(float); w=w/w.mean(); w=1+(w-1)*1.7; Image.fromarray((WAND[None,None]*w[...,None]).clip(0,255).round().astype('uint8')).save(Z+'wand.webp',quality=80,method=6); print('wand',os.path.getsize(Z+'wand.webp')//1024)
k=np.asarray(Image.open(Z+'../bar/knopf.webp').convert('RGBA')).astype(float); g=sm((k[...,1]-k[...,0]-4)/14)[...,None]; L=k[...,1:2]/76.; neu=np.array((118,58,30.))*L; k[...,:3]=k[...,:3]*(1-g)+neu*g; Image.fromarray(k.round().clip(0,255).astype('uint8'),'RGBA').save(Z+'knopf.webp',quality=92,method=6)
