import numpy as np, json
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as N
def big(a):                       # nur das groesste zusammenhaengende Stueck behalten
    al=np.asarray(a.getchannel('A')); l,n=N.label(al>40); s=N.sum(al>40,l,range(1,n+1)); m=l==(1+int(np.argmax(s))); m=N.binary_dilation(m,iterations=1)
    m=N.binary_erosion(N.binary_fill_holes(m),iterations=1); al2=(np.minimum(al,255)*m).astype('uint8'); al2=np.asarray(Image.fromarray(al2).filter(ImageFilter.GaussianBlur(.6))); b=a.copy(); b.putalpha(Image.fromarray(al2)); return b.crop(b.getbbox())
for n,o in (('artikel1','i_1'),('artikel4','i_4'),('artikel5','i_5'),('artikel3','i_3')):
    a=big(Image.open('ob/%s.png'%n))
    if o=='i_4': a=a.resize((a.width*2,a.height*2),3).rotate(8,3,expand=True); a=a.crop(a.getbbox())
    a.save(o+'.png'); print(o,a.size)
p=Image.open('ob/artikel2.png'); k=4; P=Image.new('RGBA',(p.width*k,p.height*k)); g=np.zeros((P.height,P.width,4),'uint8'); g[...,3]=255
xx=np.linspace(0,1,P.width)[None,:]; yy=np.linspace(0,1,P.height)[:,None]; v=236+12*xx-16*yy; g[...,0]=v; g[...,1]=v; g[...,2]=np.minimum(v+6,255)
m=Image.new('L',P.size); ImageDraw.Draw(m).polygon([(13*k,184*k),(108*k,135*k),(116*k,349*k),(17*k,344*k)],fill=255); m=m.filter(ImageFilter.GaussianBlur(1.5)); P.paste(Image.fromarray(g,'RGBA'),(0,0),m); P.alpha_composite(p.resize(P.size,3)); P=P.resize((p.width*2,p.height*2),3)
P=P.crop((0,0,P.width,700)); P=P.crop(P.getbbox()); P.save('i_2.png'); print('ps',P.size)
# Flaschen: Umriss je Zeile -> Drehkoerper
out={}
for n,o in (('flasche1','w_1'),('flasche2','w_2'),('flasche3','w_3'),('flasche4','w_4'),('flasche5','w_5')):
    a=Image.open('ob/%s.png'%n); al=np.asarray(a.getchannel('A'))>128; w=al.sum(1); full=np.median(w[int(len(w)*.5):int(len(w)*.85)])
    ok=w>full*.2; l,c=N.label(ok); s=[(l==i).sum() for i in range(1,c+1)]; r=np.where(l==1+int(np.argmax(s)))[0]; y0,y1=r[0],r[-1]
    L=np.array([np.where(al[y])[0][0] for y in range(y0,y1+1)]); R=np.array([np.where(al[y])[0][-1] for y in range(y0,y1+1)]); cx=float(np.median((L+R)/2)); rad=N.median_filter((R-L+1)/2,9); rad=N.gaussian_filter1d(rad,2.0)
    rad=np.minimum(rad,full/2+1); h=len(rad); nb=int(h*.03)
    for i in range(nb): t=i/nb; rad[h-1-i]=min(rad[h-1-i],full/2*(.90+.10*np.sqrt(1-(1-t)**2)))
    idx=np.unique(np.linspace(0,h-1,170).astype(int)); out[o]=dict(cx=cx/a.width,H=a.height,W=a.width,p=[(float(rad[i]),float(h-1-i),float(y0+i)) for i in idx]); 
    # Raender auffuellen, damit die Seiten keine Luecken zeigen
    q=np.asarray(a.convert('RGBA')).astype(float); rgb=q[...,:3]; e=N.binary_erosion(q[...,3]>200,iterations=5); ii=N.distance_transform_edt(~e,return_distances=False,return_indices=True); rgb=rgb[ii[0],ii[1]]; Image.fromarray(rgb.astype('uint8')).save(o+'.png'); print(o,a.size,y0,y1,full,h/full)
json.dump(out,open('wein.json','w'))
