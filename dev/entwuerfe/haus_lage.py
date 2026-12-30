"""Rechnet aus, wo Dinge im Raum auf dem Bildschirm stehen (Prozent des Raumbilds), passend zur Kamera in haus_scene.py."""
LE,UP,DI,H=-10,28,80,1650
def P(x,y,z): return ((LE+(x-LE)*DI/(DI+y))*100+195, H/2-(UP+(z-UP)*DI/(DI+y))*100)
Z=lambda p:-(p-H/2)/100
X=lambda p:(p-195)/100
def slot(name,op,x,y,z,w,h,top=False):
    x0,y0,x1,y1=op; W=x1-x0; HH=y1-y0; k=DI/(DI+y); px,py=P(x,y,z); w=w*100*k; h=h*100*k; y_=py-h if not top else py
    print(f"{name}: left:{(px-w/2-x0)/W*100:.2f}%;top:{(y_-y0)/HH*100:.2f}%;width:{w/W*100:.2f}%;height:{h/HH*100:.2f}%  | {px:.1f},{py:.1f} {w:.0f}x{h:.0f}")
S=(20,230,370,464); f=Z(464)
slot('s1',S,-1.35,.42,f+.385,.58,1.10); slot('s2',S,-.70,.50,f+.185,.62,1.34); slot('s3 haengt',S,.07,.60,f+2.06-.105,1.00,1.02,True); slot('s3 sockel',S,-.04,.68,f+.725,.58,1.12); slot('s4 a',S,.72,.42,f+.325,.72,.86); slot('s4 b',S,.62,.42,f+.325,.68,.86); slot('s5',S,1.40,.48,f+.605,.50,.98)
for i in range(6):
    x0=20+i*60; slot('w%d'%i,(x0,940,x0+50,1108),X(x0+25),.27,Z(1108)+.002,.44,1.36)
L=(20,1490,370,1582); f=Z(1582)
for n,p in (('ul',(-1.38,.40,f+.685)),('ur',(-.14,.40,f+.685)),('ll',(-1.38,.30,f+.085)),('lr',(-.14,.30,f+.085))): a=P(*p); print(n,round((a[0]-20)/350*100,2),round((a[1]-1490)/92*100,2))
f=Z(1402); a=P(.62,.60,f+.21); print('sticker',round((a[0]-20)/350*100,2),round((a[1]-1200)/202*100,2))
R=(20,552,188,850); f=Z(850); cx=(X(20)+X(188))/2
slot('c1',R,cx+.22,.62,f+1.09,.62,.86); slot('c2',R,cx-.36,.40,f+.41,.60,.80)
