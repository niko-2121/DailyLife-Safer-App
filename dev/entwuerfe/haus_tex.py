import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
rng=np.random.default_rng(5); W,H=1760,920
def noise(n,oct,rough=.5):
    x=np.linspace(0,1,n); y=np.zeros(n); a=1
    for o in range(oct):
        k=2**(o+1)+1; y+=a*np.interp(x,np.linspace(0,1,k),rng.uniform(-1,1,k)); a*=rough
    return y
t=np.linspace(0,1,H)[:,None,None]
im=np.array([88,140,196.])*(1-t)**1.2+np.array([246,214,178.])*(1-(1-t)**1.2); im=np.broadcast_to(im,(H,W,3)).copy()
hor=int(H*.60); X=np.arange(W)
for d,(base,amp,col) in enumerate([(330,130,(150,172,196)),(400,110,(112,142,164)),(470,95,(74,108,122)),(530,55,(42,74,76))]):
    r=base-amp*np.abs(noise(W,9,.52))*1.1-amp*.35*noise(W,3); yy=np.arange(H)[:,None]; m=np.clip(yy-r[None,:],0,1)[...,None]; m[hor:]=0
    c=np.array(col,float); fade=np.clip((yy-r.min())/(hor-r.min()+1),0,1)[...,None]*.45; tone=(1+.10*rng.normal(size=(1,W,1)).repeat(1,0)*0)
    im=im*(1-m)+(c*(1-fade)+np.array([214,200,184.])*fade)*m
w=im[:hor][::-1][:H-hor]; w=np.asarray(Image.fromarray(w.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(5)),float)
yy=np.arange(H-hor); 
for i in range(H-hor):
    s=int(4*np.sin(i*.9)*(1+i/60)); w[i]=np.roll(w[i],s,0)
k=np.clip(yy/(H-hor),0,1)[:,None,None]; im[hor:]=w*(.88-.3*k)+np.array([24,66,84.])*(.12+.3*k)
Image.fromarray(im.clip(0,255).astype('uint8')).save('see.png')
z=Image.new('RGB',(930,590),(250,247,238)); d=ImageDraw.Draw(z)
from fontTools.ttLib import TTFont
f=TTFont('../home/node_modules/@fontsource/caveat/files/caveat-latin-700-normal.woff2'); f.flavor=None; f.save('cav.ttf'); F=ImageFont.truetype('cav.ttf',200)
K=(16,24,48)
for i,s in enumerate(['Milch','Tomaten','Brot']):
    y=20+i*178; d.text((190,y-30),s,font=F,fill=K); d.ellipse((66,y+62,134,y+130),outline=K,width=9)
y=20+2*178; d.line((176,y+112,520,y+96),fill=(200,66,40),width=15); d.line((80,y+92,102,y+116),fill=K,width=13); d.line((102,y+116,150,y+48),fill=K,width=13)
z.save('zettel.png')
