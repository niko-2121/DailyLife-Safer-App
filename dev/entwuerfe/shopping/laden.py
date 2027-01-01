import sys,os
ARG=dict(x.split('=') for x in sys.argv[1:]); EN=int(ARG.get('e',1)); PX=float(ARG.get('k',1.33)); SP=int(ARG.get('spp',16)); AUS=ARG.get('out','e.png'); YA,YB=map(float,ARG.get('reg','0-1400').split('-')); NUR=ARG.get('nur','').split(',') if ARG.get('nur') else None
sys.argv=[sys.argv[0]]; sys.path.insert(0,os.getcwd())
exec(compile(open('bar_lib.py').read(),'lib','exec')); import plan
W=390; H=plan.H
ton=mat('Ton',(.60,.385,.275),.93,.42,15,var=.05); petrol=mat('Petrol',(.045,.100,.078),.88,.42,12,var=.06); bord=mat('Bordeaux2',(.27,.050,.058),.9,.4,16,var=.06); rose=mat('Rose',(.66,.50,.43),.93,.42,15,var=.04); grau=mat('Stein',(.50,.485,.46),.93,.42,15,var=.04)
leder=mat('Leder2',(.34,.135,.055),.46,.22,46,var=.08); leinen=mat('Leinen',(.72,.655,.56),.95,.30,90,var=.025); papier=mat('Papier',(.80,.755,.68),.75,.06,60,var=.01,bevel=.004); papier2=mat('Papier2',(.10,.17,.135),.7,.06,60,var=.01,bevel=.004); band=mat('Band',(.72,.45,.19),.36,0,metal=.55,var=0,bevel=.001)
led=mat('LED',(1,.8,.55),emit=((1,.70,.40),12),var=0)
def buegel(x,y,zr,b=.30,holz=None):
    curve([(x,y,zr+.012),(x+.030,y,zr+.030),(x+.045,y,zr),(x,y,zr-.045),(x,y,zr-.09)],.0055,brass)
    curve([(x-b,y+.01,zr-.215),(x-b*.5,y,zr-.135),(x,y,zr-.085),(x+b*.5,y,zr-.135),(x+b,y+.01,zr-.215)],.0155,holz or oak)
def bandkurve(pts,br,m):
    c=bpy.data.curves.new('b','CURVE'); c.dimensions='3D'; c.extrude=br; c.bevel_depth=.0018; c.resolution_u=14; sp=c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.order_u=4; sp.use_endpoint_u=True
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new('b',c); sc.collection.objects.link(o); c.materials.append(m); return o
def paket(x,y,z,sx,sy,sz,m,schleife=True,bm=None,br=.022):
    bm=bm or band; box(x,y,z+sz/2,sx,sy,sz,m); e=.0035; box(x,y,z+sz/2,br*2,sy+e*2,sz+e*2,bm); box(x,y,z+sz/2,sx+e*2,br*2,sz+e*2,bm)
    if schleife:
        zt=z+sz+.004; k=min(sx,sz*1.6)*.9/.5
        for s in (-1,1):
            o=bandkurve([(0,0,0),(s*.06*k,-.01,.075*k),(s*.17*k,-.02,.115*k),(s*.20*k,-.02,.045*k),(s*.10*k,-.01,.008*k),(0,0,.002)],br*.9,bm); o.location=(x,y-.02,zt+.006)
            o=bandkurve([(0,0,.004),(s*.06*k,-.05,.012),(s*.12*k,-.12,.004),(s*.16*k,-.17,.004)],br*.8,bm); o.location=(x,y-.02,zt)
        ball((x,y-.02,zt+.016*k),.020*k,bm,(1.2,1,.9))
ZWEI="cx,f,w,h=fach('kleid'); zr=f+2.66\nrod((X(R['kleid'][0]),.42,zr),(X(R['kleid'][2]),.42,zr),.0125,brass)\nfor n,x,y,z,hh,a in plan.dinge(2):\n    if a=='hang': buegel(x,y,zr,.25 if n!='ding6' else .15)\nbox(cx,.38,f+.15,w-.03,.66,.28,oak); box(cx,.045,f+.15,w-.06,.012,.25,leder); [box(X(p),.03,f+.15,.24,.02,.014,brass) for p in (120,)]\nlathe([(0,0),(.10,0),(.12,.03),(.115,.13),(.095,.17),(.09,.17),(.108,.125),(.105,.03),(0,.02)],(X(168),.36,f+.29),brass)\ncx,f,w,h=fach('parf',trav('TravR',(.70,.62,.51),(.55,.46,.36)),.56); box(cx,.32,f+.065,w-.10,.36,.12,cala)\ncx,f,w,h=fach('uhr',leinen,.56); box(cx,.34,f+.07,w-.10,.36,.13,leder)\nfor p in (266,307,349): o=box(X(p),.40,f+.14+.42,.33,.05,.84,leder)\ncx,f,w,h=fach('home',mat('GruenF',(.075,.135,.105),.9,.42,13,var=.05),.74); box(X(240),.36,f+.13,.66,.42,.26,stoneh); cyl(X(327),.36,f,f+.50,.27,oakv)\ncx,f,w,h=fach('acc',leinen,.62); box(cx,.36,f+.09,1.50,.42,.17,leder); cyl(X(101),.36,f+.175,f+.36,.27,cala); ball((X(44),.30,f+.175+.085),.085,brass)\ncx,f,w,h=fach('gesch',mat('BordF',(.16,.028,.034),.9,.4,16,var=.06),.66); paket(X(262),.40,f+.01,.66,.50,.36,papier,False); paket(X(258),.39,f+.375,.46,.40,.25,papier2); paket(X(332),.30,f+.01,.40,.36,.30,papier2,True,None,.016)\ncx,f,w,h=fach('weit',grau,.74); box(X(236),.38,f+.095,2.60,.50,.17,stoneh)\n"
def will(n): return NUR is None or n in NUR
f=None
if EN==3:
    wall=prism([(X(-60),Z(-60)),(X(450),Z(-60)),(X(450),Z(H+60)),(X(-60),Z(H+60))],0,2.2,plaster); cut(rect(20,132,370,332),.95,inner); f=Z(332); zr=f+1.74; rod((X(20),.45,zr),(X(370),.45,zr),.0125,brass); [buegel(X(p),.45,zr,.44) for p in (107.5,282.5)]
elif EN==1:
    wall=prism([(X(-60),Z(-60)),(X(450),Z(-60)),(X(450),Z(H+60)),(X(-60),Z(H+60))],0,2.2,plaster); R=plan.E1
    if will('kleid'):
        x0,y0,x1,y1=R['kleid']; cut(rect(*R['kleid']),1.15,inner); f=Z(y1); zr=f+1.86
        rod((X(x0+14),.55,zr),(X(x1-14),.55,zr),.0115,brass); [ball((X(p),.55,zr),.018,brass) for p in (x0+14,x1-14)]; [rod((X(p),.55,zr),(X(p),.55,Z(y0)+.03),.0075,brass) for p in (x0+34,x1-34)]
        for n,x,y,z,h,a in plan.dinge(1):
            if a=='hang': buegel(x,y,zr,.27 if n!='ding6' else .15)
        box(X(195),.62,f+.085,3.0,.50,.17,stoneh); lathe([(0,0),(.105,0),(.125,.03),(.12,.13),(.10,.17),(.095,.17),(.113,.125),(.11,.03),(0,.02)],(X(318),.58,f+.17),brass)
    if will('home'):
        x0,y0,x1,y1=R['home']; cut(rect(*R['home']),1.05,ton); f=Z(y1); cyl(X(84),.55,f,f+.14,.53,stoneh); box(X(157),.36,f+.20,.44,.40,.40,oakv)
    if will('uhr'):
        x0,y0,x1,y1=R['uhr']; cut(rect(*R['uhr']),.95,petrol); f=Z(y1)
        box(X(288),.52,f+.06,1.46,.44,.12,nero)
        for p in (241,288,335): box(X(p),.50,f+.12+.62,.36,.08,1.24,stoneh); box(X(p),.435,f+.12+.28,.16,.05,.012,brass)
    if will('parf'):
        x0,y0,x1,y1=R['parf']; cut(rect(*R['parf']),.95,inner); f=Z(y1); box(X(195),.48,f+.13,3.5,.56,.26,stoneh); box(X(195),.90,f+.27,3.46,.02,.02,led); lamp('AREA',(X(195),.84,f+.33),5,(1,.74,.46),3.2,(math.radians(150),0,0)); bpy.context.scene.objects[-1].data.shape='RECTANGLE'; bpy.context.scene.objects[-1].data.size_y=.05
    if will('acc'):
        x0,y0,x1,y1=R['acc']; cut(arch(*R['acc']),.95,rose); f=Z(y1); cyl(X(104),.45,f,f+.66,.36,stone); cyl(X(58),.34,f,f+.30,.16,oakv); ball((X(58),.34,f+.30+.115),.115,brass); box(X(150),.40,f+.20,.30,.34,.40,cala)
    if will('gesch'):
        x0,y0,x1,y1=R['gesch']; cut(arch(*R['gesch']),.95,bord); f=Z(y1); paket(X(272),.50,f,.84,.62,.46,papier,False); paket(X(266),.48,f+.465,.56,.46,.34,papier2); paket(X(338),.34,f,.34,.32,.30,papier2,True,None,.015)
    if will('weit'):
        x0,y0,x1,y1=R['weit']; cut(rect(*R['weit']),.95,grau); f=Z(y1); box(X(66),.50,f+.10,.64,.56,.20,oakv); box(X(239),.46,f+.17,2.46,.62,.34,stoneh)
else:
    if EN==4: plan.E2.update(reihe=(13,142,377,352))
    wall=prism([(X(-60),Z(-60)),(X(450),Z(-60)),(X(450),Z(H+60)),(X(-60),Z(H+60))],0,2.2,plaster); R=plan.E2; Y0,Y1=128,1040
    cut(rect(-40,Y0,430,Y1+14),1.9,dark); body=prism(rect(-30,Y0,420,Y1),-.10,1.0,oakv); T=.74
    def fach(n,m=leinen,tiefe=T):
        x0,y0,x1,y1=R[n]; cut(rect(x0,y0,x1,y1),tiefe,m,tgt=body); f=Z(y1)
        cx=(X(x0)+X(x1))/2; cz=(Z(y0)+Z(y1))/2; w=X(x1)-X(x0); h=Z(y0)-Z(y1); e=.012       # Nuss-Zarge mit feiner Messingkante
        box(cx,tiefe/2,f+.004,w,tiefe,.010,oak)
        for p in (x0,x1): s=1 if p==x0 else -1; box(X(p)+s*.006,tiefe/2,cz,.012,tiefe,h,oakv)
        box(cx,tiefe/2,Z(y0)-.006,w,tiefe,.012,oak)
        for p in (x0,x1): box(X(p),-.103,cz,.010,.012,h+.01,brass)
        for p in (y0,y1): box(cx,-.103,Z(p),w+.01,.012,.010,brass)
        box(cx,.03,Z(y0)-.020,w-.05,.030,.014,led); L=lamp('AREA',(cx,.06,Z(y0)-.035),w*h*5.2+2.4,(1,.78,.54),w-.06,(math.radians(22),0,0)); L.data.shape='RECTANGLE'; L.data.size_y=.04; return cx,f,w,h
    if EN==4: cx,f,w,h=fach('reihe'); zr=f+1.84; rod((X(13),.42,zr),(X(377),.42,zr),.0125,brass); [buegel(X(p),.42,zr,.44) for p in (104,286)]
    if EN==2: exec(ZWEI)
    box(0,-.03,Z(Y1)-.07,5,.2,.14,dark)
# ---------- Licht, Kamera (wie Startseite) ----------
su=lamp('SUN',(0,0,0),3.9 if EN in(1,3) else .9,(1,.90,.77)); su.data.angle=math.radians(.9 if EN in(1,3) else 14); su.rotation_euler=Vector((.62,.72,-.56)).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.74,.82,1,1) if EN in(1,3) else (.95,.92,.90,1); w.node_tree.nodes['Background'].inputs[1].default_value=.70 if EN in(1,3) else .42
cam=bpy.data.cameras.new('c'); DI,UP,LE=plan.DI,plan.UP,plan.LE; cam.sensor_fit='VERTICAL'; cam.sensor_height=24; cam.lens=24*DI/(H/100); cam.shift_y=-UP/(H/100); cam.shift_x=-LE/(H/100); cam.clip_end=200
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(LE,-DI,UP); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=round(W*PX); r.resolution_y=round(H*PX); r.resolution_percentage=100; r.use_border=True; r.use_crop_to_border=True; r.border_min_x=0; r.border_max_x=1; r.border_min_y=1-YB/H; r.border_max_y=1-YA/H
cy=sc.cycles; cy.device='CPU'; cy.samples=SP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.014; cy.use_denoising=True; cy.max_bounces=7; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=6
sc.view_settings.view_transform='Khronos PBR Neutral'; r.filepath=os.path.abspath(AUS); bpy.ops.render.render(write_still=True)
