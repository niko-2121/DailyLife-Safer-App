# Ankleide aus Nussbaum (Shopping): leere Fächer rendern. s=<Seite a|b|c|d|box|boxleer|kissen|buegel|lade> k=3 spp=30 out=x.png
import sys,os
ARG=dict(x.split('=') for x in sys.argv[1:]); SE=ARG.get('s','a'); PX=float(ARG.get('k',1.3)); SP=int(ARG.get('spp',10)); AUS=ARG.get('out','x.png'); NUR=ARG.get('nur','').split(',') if ARG.get('nur') else None
sys.argv=[sys.argv[0]]; exec(compile(open('bar_lib.py').read(),'lib','exec')); import plan
W=390; H=plan.H
leder=mat('Leder2',(.34,.135,.055),.46,.22,46,var=.08); leinen=mat('Leinen',(.72,.655,.56),.95,.30,90,var=.025); papier=mat('Papier',(.80,.755,.68),.75,.06,60,var=.01,bevel=.004); papier2=mat('Papier2',(.10,.17,.135),.7,.06,60,var=.01,bevel=.004); band=mat('Band',(.72,.45,.19),.36,0,metal=.55,var=0,bevel=.001)
gruen=mat('GruenF',(.075,.135,.105),.9,.42,13,var=.05); bord=mat('BordF',(.16,.028,.034),.9,.4,16,var=.06); grau=mat('Stein',(.50,.485,.46),.93,.42,15,var=.04); travr=trav('TravR',(.70,.62,.51),(.55,.46,.36))
led=mat('LED',(1,.8,.55),emit=((1,.70,.40),12),var=0)
def alcantara(name,col,hell,bump=.5):
    m=mat(name,col,.95,0,var=0,bevel=.02); n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']; tc=[x for x in n if x.type=='TEX_COORD'][0]; bv=[x for x in n if x.type=='BEVEL'][0]
    a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=1.7; a.inputs['Detail'].default_value=4; a.inputs['Roughness'].default_value=.5; a.inputs['Distortion'].default_value=.35; l.new(tc.outputs['Object'],a.inputs['Vector'])   # Strich: hellere und dunklere Felder
    f=n.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=85; f.inputs['Detail'].default_value=8; f.inputs['Roughness'].default_value=.7; l.new(tc.outputs['Object'],f.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.36; e[1].position=.66; e[0].color=(*[c*.90 for c in col],1); e[1].color=(*[min(1,c*1.08) for c in col],1); l.new(a.outputs['Fac'],r.inputs['Fac'])
    q=n.new('ShaderNodeMapRange'); q.inputs['From Min'].default_value=.3; q.inputs['From Max'].default_value=.7; q.inputs['To Min'].default_value=.84; q.inputs['To Max'].default_value=1.12; l.new(f.outputs['Fac'],q.inputs['Value'])
    h=n.new('ShaderNodeHueSaturation'); l.new(r.outputs['Color'],h.inputs['Color']); l.new(q.outputs['Result'],h.inputs['Value']); l.new(h.outputs['Color'],p.inputs['Base Color'])
    b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.006; l.new(f.outputs['Fac'],b.inputs['Height']); l.new(bv.outputs['Normal'],b.inputs['Normal']); l.new(b.outputs['Normal'],p.inputs['Normal'])
    p.inputs['Sheen Weight'].default_value=.85; p.inputs['Sheen Roughness'].default_value=.38; p.inputs['Sheen Tint'].default_value=(*hell,1); p.inputs['Specular IOR Level'].default_value=.12; return m
tabak=alcantara('Alcantara Tanne',(.022,.062,.044),(.42,.62,.52)); sand=alcantara('Alcantara Sand',(.60,.455,.325),(1,.90,.76)); tief=alcantara('Alcantara Tief',(.014,.040,.029),(.25,.40,.33))
def rund(cx,cy,cz,sx,sy,sz,m,r=.05,seg=6):
    o=box(cx,cy,cz,sx,sy,sz,m); b=o.modifiers.new('b','BEVEL'); b.width=r; b.segments=seg; b.limit_method='NONE'
    for f in o.data.polygons: f.use_smooth=True
    return o
def rahmen(cx,cz,bw,bh,r,y0,y1,m,ecke=.07,kante=.035):      # Kastenrahmen aus einem Stück, Ecken gerundet
    def rr(w,h,e): return [(cx+sx*(w/2-e)+e*math.cos(a),cz+sz*(h/2-e)+e*math.sin(a)) for sx,sz,a0 in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for a in [math.radians(a0+10*i) for i in range(10)]]
    o=prism(rr(bw,bh,ecke),y0,y1,m); cutobj(o,prism(rr(bw-2*r,bh-2*r,max(.01,ecke-r*.5)),y0-.2,y1+.2,m)); b=o.modifiers.new('b','BEVEL'); b.width=kante; b.segments=6; b.limit_method='ANGLE'; b.angle_limit=math.radians(40)
    for f in o.data.polygons: f.use_smooth=True
    n=o.modifiers.new('n','WEIGHTED_NORMAL') if False else None; return o
def kissen(cx,y,cz,w,h,d,m,seed=0):          # Uhrenkissen: über die Länge gewölbt, an den Seiten weich gerundet; y = Auflage, d = Höhe zum Betrachter
    nu,nv=72,96; vs=[]; fs=[]
    for j in range(nv+1):
        v=math.sin(math.pi/2*(-1+2*j/nv)); rz=.13; rx=rz*h/w; q=(abs(v)-(1-rz))/rz; g=1 if q<=0 else 1-rx+rx*math.sqrt(max(0,1-q*q))
        for i in range(nu+1):
            u=math.sin(math.pi/2*(-1+2*i/nu)); pu=(1-abs(u)**7)**(1/3.2) if abs(u)<1 else 0; pv=(1-abs(v)**3.0)**(1/2.1) if abs(v)<1 else 0
            x=u*g*(1-.018*(v*v)); z=v; vs.append((cx+x*w/2,y-d*pu*pv,cz+z*h/2))
    for j in range(nv):
        for i in range(nu): a=j*(nu+1)+i; fs.append((a,a+nu+1,a+nu+2,a+1))
    me=bpy.data.meshes.new('ki'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('ki',me); sc.collection.objects.link(o); me.materials.append(m)
    for f in me.polygons: f.use_smooth=True
    return o
def naht(pts,r=.0028,m=None,lang=.034,luecke=.02):   # Steppnaht aus einzelnen Stichen
    for (a,b) in zip(pts,pts[1:]):
        a,b=Vector(a),Vector(b); L=(b-a).length; n=max(1,int(L/(lang+luecke))); d=(b-a)/n
        for i in range(n): p=a+d*(i+.2); q=a+d*(i+.2)+d*(lang/(lang+luecke)); rod(p,q,r,m or faden)
faden=mat('Faden',(.62,.44,.28),.7,0,var=0)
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
def schale(x,y,z,s=1): lathe([(0,0),(.10*s,0),(.12*s,.03*s),(.115*s,.13*s),(.095*s,.17*s),(.09*s,.17*s),(.108*s,.125*s),(.105*s,.03*s),(0,.02*s)],(x,y,z),brass)
FRONT=-.10
def fach(R,m=leinen,tiefe=.66,licht=1.0):
    x0,y0,x1,y1=R; cut(rect(x0,y0,x1,y1),tiefe,m,tgt=body); f=Z(y1); cx=(X(x0)+X(x1))/2; cz=(Z(y0)+Z(y1))/2; w=X(x1)-X(x0); h=Z(y0)-Z(y1); tm=(tiefe+FRONT)/2; tl=tiefe-FRONT
    box(cx,tm,f+.005,w,tl,.010,oak); box(cx,tm,Z(y0)-.006,w,tl,.012,oak)
    for p in (x0,x1): s=1 if p==x0 else -1; box(X(p)+s*.006,tm,cz,.012,tl,h,oakv)
    b=.009; vy=FRONT-.004                                    # feine Messingkante, an den Ecken durchlaufend
    for p in (x0,x1): box(X(p),vy,cz,b,.014,h+b,brass)
    for p in (y0,y1): box(cx,vy,Z(p),w+b,.014,b,brass)
    box(cx,.03,Z(y0)-.020,w-.05,.030,.014,led if licht>.5 else brass); L=lamp('AREA',(cx,.06,Z(y0)-.035),(w*h*5.2+2.4)*licht,(1,.78,.54),w-.06,(math.radians(22),0,0)); L.data.shape='RECTANGLE'; L.data.size_y=.04; return cx,f,w,h
def uhrbox_klein(R,n):
    cx,f,w,h=fach(R,leinen,.62,.30); FL=lamp('AREA',(cx-.5,-3.2,f+h*.5+1.6),34*w*h/1.9,(1,.90,.78),1.2); FL.rotation_euler=Vector((.5,3.5,-1.6)).to_track_quat('-Z','Y').to_euler(); bw=w-.16; bh=h-.16; y=.34; z0=f+.012; kipp=.0
    rund(cx,y,z0+bh/2,bw,.34,bh,tabak,.035); fy=y-.17; r=.055                                # Kasten, zum Betrachter gestellt
    cutobj(bpy.context.scene.objects[-1],prism([(cx-bw/2+r,z0+r),(cx+bw/2-r,z0+r),(cx+bw/2-r,z0+bh-r),(cx-bw/2+r,z0+bh-r)],fy-.2,fy+.17,tief)) if False else None
    iw=bw-2*r; ih=bh-2*r; fw=iw/n
    rahmen(cx,z0+bh/2,bw,bh,r,fy-.11,fy+.02,tabak,.03,.014)
    for i in range(1,n): rund(cx-iw/2+fw*i,fy-.030,z0+bh/2,.030,.10,ih+.02,tabak,.012)
    for i in range(n): kissen(cx-iw/2+fw*(i+.5),fy-.004,z0+bh/2,fw-.05,ih-.03,.085,sand)
    for s in (-1,1): box(cx+s*(bw/2-.02),fy-.112,z0+bh-.02,.05,.004,.05,brass); box(cx+s*(bw/2-.02),fy-.112,z0+.02,.05,.004,.05,brass)
def inhalt(t,R,form):
    x0,y0,x1,y1=R; mx=(x0+x1)/2
    if t=='kleid':
        cx,f,w,h=fach(R,leinen,.74); zr=f+(2.66 if form=='hoch' else 1.84); rod((X(x0),.42,zr),(X(x1),.42,zr),.0125,brass)
        if form=='hoch': box(cx,.35,f+.15,w-.03,.66,.28,oak); box(cx,.014,f+.15,w-.06,.012,.25,oakv); box(cx,0,f+.15,.24,.02,.014,brass); schale(X(x0+155),.36,f+.29)
    elif t=='parf': cx,f,w,h=fach(R,travr,.56); box(cx,.33,f+.065,w-.08,.36,.12,cala)
    elif t=='uhr': uhrbox_klein(R,dict(klein=3,halb=4,breit=7)[form])
    elif t=='home':
        cx,f,w,h=fach(R,gruen,.74)
        if form=='breit': box(X(x0+227),.36,f+.13,.66,.42,.26,stoneh); cyl(X(x0+314),.36,f+.01,f+.50,.27,oakv)
        else: box(cx,.38,f+.05,w-.16,.50,.08,stoneh)
    elif t=='acc':
        cx,f,w,h=fach(R,leinen,.62)
        if form=='reihe': box(cx,.36,f+.07,w-.16,.44,.13,leder)
        else:
            k=.88 if form=='klein' else 1; box(cx,.36,f+.09,w-.26,.42,.17,leder); zx=x0+(84 if form!='klein' else 66)*(1 if form!='breit' else 1); cyl(X(zx),.36,f+.175,f+.175+.185*k,.27*k,cala); ball((X(x0+(28 if form!='klein' else 20)),.30,f+.175+.085*k),.085*k,brass)
    elif t=='gesch':
        cx,f,w,h=fach(R,bord,.66)
        if form=='reihe': box(cx,.38,f+.05,w-.16,.50,.08,stoneh); return
        k=.82 if form=='klein' else 1; m=X(mx)-.20*k
        paket(m-.05*k,.40,f+.01,.66*k,.50*k,.36*k,papier,False); paket(m-.09*k,.39,f+.01+.365*k,.46*k,.40*k,.25*k,papier2); paket(m+.65*k,.30,f+.01,.40*k,.36*k,.30*k,papier2,True,None,.016*k)
        if form=='breit': paket(X(x0+52),.36,f+.01,.52,.44,.52,papier2,True,papier,.02); paket(X(x0+300),.40,f+.01,.74,.46,.30,papier,True); paket(X(x0+338),.22,f+.01,.24,.22,.18,papier2,True,None,.012)
    elif t=='weit':
        cx,f,w,h=fach(R,grau,.74)
        if form=='breit': box(X(x0+223),.38,f+.095,2.60,.50,.17,stoneh)
        else: box(cx,.38,f+.05,w-.16,.50,.08,stoneh)
body=None; alpha=False
if SE in 'abcd':
    P=plan.SEITEN[SE]; ys=[r[1] for r in P.values()]+[r[3] for r in P.values()]; Y0,Y1=min(ys)-26,max(ys)+26; REG=(Y0-4,Y1+4)
    body=prism(rect(-30,Y0-20,420,Y1+20),FRONT,1.0,oakv)
    for n,R in P.items():
        if NUR and n not in NUR: continue
        t,form=n.split('-'); inhalt(t,R,form)
elif SE=='lade':
    R=plan.LADE; REG=(R[1]-10,R[3]+10); body=prism(rect(-30,R[1]-60,420,R[3]+60),FRONT,1.0,oakv); x0,y0,x1,y1=R; cut(rect(*R),.5,dark,tgt=body); cx=(X(x0)+X(x1))/2; cz=(Z(y0)+Z(y1))/2
    o=box(cx,FRONT-.018+.25,cz,X(x1)-X(x0)-.030,.5,Z(y0)-Z(y1)-.030,oakv); rod((cx-.30,FRONT-.085,cz),(cx+.30,FRONT-.085,cz),.016,brass); [rod((cx+s*.24,FRONT-.02,cz),(cx+s*.24,FRONT-.085,cz),.010,brass) for s in (-1,1)]
elif SE in('box','boxleer'):
    # Uhrenbox von oben: weicher Rahmen aus Alcantara, drei Mulden, Deckel nach oben aufgeklappt
    x0,y0,x1,y1=plan.BOX; REG=(plan.DECKEL-16,y1+40); wand=prism(rect(-30,REG[0]-60,420,REG[1]+60),FRONT,1.0,oakv); wand.is_shadow_catcher=True; alpha=True; cx=X(195); z0,z1=Z(y1),Z(y0); bw=X(x1)-X(x0); bh=z1-z0; cz=(z0+z1)/2; A=-.62; r=.135
    rund(cx,FRONT-.03,cz,bw-.02,.10,bh-.02,tief,.03)
    rahmen(cx,cz,bw,bh,r,A,FRONT,tabak)
    iw=bw-2*r; ih=bh-2*r; t=.075; fw=(iw-2*t)/3
    for i in (1,2): rund(cx-iw/2+fw*i+t*(i-.5),(FRONT+A+.10)/2,cz,t,-(A+.10)+FRONT,ih+.04,tabak,.032,8)
    for i in range(3):
        mx=cx-iw/2+fw*(i+.5)+t*i
        if SE=='box': kissen(mx,FRONT-.06,cz,fw-.05,ih-.06,.40,sand)
    e=.045; yk=A-.0005; naht([(cx-bw/2+e,yk,z0+e),(cx+bw/2-e,yk,z0+e),(cx+bw/2-e,yk,z1-e),(cx-bw/2+e,yk,z1-e),(cx-bw/2+e,yk,z0+e)])
    # Deckel: steht schräg nach oben offen, innen gepolstert
    dz=z1+.02; L=Z(plan.DECKEL)-dz; dk=-.30; 
    def dp(u,v,t=0): return (cx+u*bw/2,FRONT-.14+v*dk+t,dz+v*L)
    def platte(u0,v0,u1,v1,t0,t1,m,rr):
        a=rund(0,0,0,(u1-u0)*bw/2,abs(t1-t0),math.hypot(L,dk)*(v1-v0),m,rr,8); a.location=(cx+(u0+u1)/2*bw/2,FRONT-.14+(v0+v1)/2*dk+(t0+t1)/2,dz+(v0+v1)/2*L); a.rotation_euler=(math.atan2(-dk,L),0,0); return a
    platte(-1,0,1,1,.10,.0,tabak,.045); platte(-.94,.075,.94,.925,-.005,-.06,sand,.030)
    LR=rahmen(0,0,bw,math.hypot(L,dk),.07,-.13,0,tabak,.06,.022); LR.rotation_euler=(math.atan2(-dk,L),0,0); LR.location=dp(0,.5)
    SCH=box(cx,dp(0,.5)[1]-.068,dp(0,.5)[2],.92,.010,.21,brass); SCH.rotation_euler=(math.atan2(-dk,L),0,0)
    for s in (-1,1): rod((cx+s*.95-.13,A+.30,z1+.012),(cx+s*.95+.13,A+.30,z1+.012),.026,brass)
elif SE=='kissen':
    x0,y0,x1,y1=plan.KISSEN; REG=(y0-14,y1+14); alpha=True; cx=X((x0+x1)/2); cz=(Z(y0)+Z(y1))/2; kissen(cx,0,cz,X(x1)-X(x0),Z(y0)-Z(y1),.40,sand)
elif SE=='buegel':
    REG=(780,870); alpha=True; x,z=0,Z(800); b=.44
    curve([(x+.012,0,z+.012),(x+.034,0,z+.040),(x+.052,0,z),(x,0,z-.050),(x,0,z-.10)],.0075,brass)
    curve([(x-b,.01,z-.235),(x-b*.5,0,z-.145),(x,0,z-.088),(x+b*.5,0,z-.145),(x+b,.01,z-.235)],.019,oak)
# ---------- Licht, Kamera ----------
NAH=SE in('box','boxleer','kissen')
su=lamp('SUN',(0,0,0),3.0 if NAH else .9,(1,.90,.77)); su.data.angle=math.radians(16 if NAH else 14); su.rotation_euler=Vector((.50,.62,-.78) if NAH else (.62,.72,-.56)).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.95,.92,.90,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55 if SE=='buegel' else .75 if NAH else .42
cam=bpy.data.cameras.new('c'); DI,UP,LE=plan.DI,plan.UP,plan.LE; cam.sensor_fit='VERTICAL'; cam.sensor_height=24; cam.lens=24*DI/(H/100); cam.shift_y=-UP/(H/100); cam.shift_x=-LE/(H/100); cam.clip_end=200
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(LE,-DI,UP); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
r=sc.render; r.threads_mode='FIXED'; r.threads=int(ARG.get('kerne',3)); r.engine='CYCLES'; r.resolution_x=round(W*PX); r.resolution_y=round(H*PX); r.resolution_percentage=100; r.use_border=True; r.use_crop_to_border=True; r.border_min_x=0; r.border_max_x=1; r.border_min_y=1-REG[1]/H; r.border_max_y=1-REG[0]/H
if alpha: r.film_transparent=True; r.image_settings.color_mode='RGBA'
cy=sc.cycles; cy.device='CPU'; cy.samples=SP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.014; cy.use_denoising=True; cy.max_bounces=7; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=6
sc.view_settings.view_transform='Khronos PBR Neutral'; r.filepath=os.path.abspath(AUS); bpy.ops.render.render(write_still=True); print('REG',REG)
