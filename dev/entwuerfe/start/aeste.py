# Blaetterschatten in drei Lagen (je ein eigenes Bild, schwingt in der App leicht), 1 m = 232 px
import random, math, os, numpy as np; from PIL import Image, ImageDraw, ImageFilter
rs=random.Random(4); AESTE=[]
for q in range(9):
    x0=-.55+rs.uniform(-.2,.25)+q*.05; y0=-.30+q*.16+rs.uniform(-.1,.1); AESTE.append((x0,y0,rs.uniform(.05,.75),rs.uniform(1.5,2.9),rs.uniform(.15,.5),rs.uniform(0,6.28),[ (rs.uniform(.10,.16),rs.uniform(.5,1.0),rs.uniform(-.3,.3)) for _ in range(34)]))
L=[]; alle=AESTE; Z=6.45; XL=-1.75
for k,idx in enumerate(((0,2,4,6,8),(1,5),(3,7))):
    def lage(m0=232,w_=1100,h_=1250,rand=260):
        im=Image.new('L',(w_+rand,h_+rand),0); d=ImageDraw.Draw(im); o=rand/m0
        for n in idx:
            x0,y0,a,ln,kr,ph,bls=alle[n]; pts=[]; x,y,w=x0+o,y0+o,a
            for i in range(35): pts.append((x,y,w)); w+=kr/34; x+=math.cos(w)*ln/34; y+=math.sin(w)*ln/34
            d.line([(p[0]*m0,p[1]*m0) for p in pts],fill=255,width=max(1,int(.012*m0)))
            for i,(lg,sp,r) in enumerate(bls):
                px,py,pw=pts[i+1]; s=1 if i%2 else -1; an=pw+s*sp+r*.5; lx,ly=px+math.cos(an)*lg,py+math.sin(an)*lg; nx,ny=-math.sin(an)*lg*.17,math.cos(an)*lg*.17; mx,my=(px+lx)/2,(py+ly)/2
                d.polygon([(px*m0,py*m0),((px*.7+lx*.3+nx*.85)*m0,(py*.7+ly*.3+ny*.85)*m0),((mx+nx)*m0,(my+ny)*m0),((px*.25+lx*.75+nx*.7)*m0,(py*.25+ly*.75+ny*.7)*m0),(lx*m0,ly*m0),((px*.25+lx*.75-nx*.7)*m0,(py*.25+ly*.75-ny*.7)*m0),((mx-nx)*m0,(my-ny)*m0),((px*.7+lx*.3-nx*.85)*m0,(py*.7+ly*.3-ny*.85)*m0)],fill=255)
        im=im.filter(ImageFilter.GaussianBlur(2.2 if k==0 else 5.5)); return im,rand
    im,rd=lage(); a=np.asarray(im)/255.*(.9 if k==0 else .62)*.25; x0,y0,x1,y1=im.getbbox(); x0=max(0,x0); 
    rgba=np.zeros(a.shape+(4,),'uint8'); rgba[...,:3]=(0,14,46); rgba[...,3]=(a*255).round(); o=Image.fromarray(rgba).crop((x0,y0,x1,y1)); o.save('ast-%d.webp'%(k+1),quality=70,alpha_quality=70,method=6)
    L.append((round(XL+(x0-rd)/232,3),round(Z-(y0-rd)/232,3),round((x1-x0)/232,3),round((y1-y0)/232,3))); print('ast-%d'%(k+1),o.size,os.path.getsize('ast-%d.webp'%(k+1)),L[-1])
