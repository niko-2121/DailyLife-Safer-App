# raum.py k=4.5 spp=64 out=rest.png  : Restaurant-Raum fuer die Startseite (168 x 298 Punkte), gleiche Kamera wie die uebrigen Raeume
import sys; exec(open('bar_lib.py').read()); E=A.get('e','a'); K=float(A.get('k',2)); N2=np.random.default_rng(5)
x0p,x1p,y0p,y1p=20,188,552,850; f=Z(850); cx=(X(20)+X(188))/2
wall=prism([(X(-60),Z(400)),(X(300),Z(400)),(X(300),Z(1000)),(X(-60),Z(1000))],0,2.6,plaster)
def sheen(m,w=.8,r=.35,col=(1,.8,.6)):
    p=m.node_tree.nodes['Principled BSDF']; p.inputs['Sheen Weight'].default_value=w; p.inputs['Sheen Roughness'].default_value=r; p.inputs['Sheen Tint'].default_value=(*col,1); return m
def sweep(prof,a0,a1,loc,m,seg=90,gerade=0): # Profil (r,z) auf einem Bogen, Enden optional gerade nach vorn verlaengert, geschlossen
    st=[]
    if gerade: st.append((a0,-1))
    for i in range(seg+1): st.append((a0+(a1-a0)*i/seg,0))
    if gerade: st.append((a1,1))
    n=len(prof); vs=[]
    for a,g in st:
        for r,z in prof:
            x,y=r*math.cos(a),r*math.sin(a)
            if g: y-=gerade
            vs.append((x,y,z))
    fs=[]; q=len(st)
    for i in range(q-1):
        for k in range(n): fs.append((i*n+k,(i+1)*n+k,(i+1)*n+(k+1)%n,i*n+(k+1)%n))
    fs+= [tuple(range(n))[::-1],tuple((q-1)*n+k for k in range(n))]
    me=bpy.data.meshes.new('s'); me.from_pydata(vs,[],fs); me.validate(); o=bpy.data.objects.new('s',me); sc.collection.objects.link(o); o.location=loc; me.materials.append(m)
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    b=o.modifiers.new('n','EDGE_SPLIT'); b.split_angle=math.radians(50); return o
def dglas():
    m=bpy.data.materials.new('Dglas'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); out=n.new('ShaderNodeOutputMaterial'); mx=n.new('ShaderNodeMixShader'); t=n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(.93,.94,.94,1); g=n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.03; lw=n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.22; r=n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value=.05; r.inputs['To Max'].default_value=.75; l.new(lw.outputs['Facing'],r.inputs['Value']); l.new(r.outputs['Result'],mx.inputs[0]); l.new(t.outputs[0],mx.inputs[1]); l.new(g.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],out.inputs[0]); return m
glass=dglas()
def kappe(prof,a0,a1,loc,m,seg=90,rr=.05,**k): # wie sweep, aber mit rund auslaufenden Enden
    mr=sum(p[0] for p in prof)/len(prof); mz=sum(p[1] for p in prof)/len(prof); st=[]; g=k.get('gerade',0); N=9
    def q(a,vor,sc_): 
        o=[]
        for r,z in prof:
            r2=mr+(r-mr)*sc_; z2=mz+(z-mz)*sc_; o.append((r2*math.cos(a),r2*math.sin(a)-vor,z2))
        return o
    st=[q(a0,g+rr*math.cos(t),.62+.38*math.sin(t)**.8) for t in np.linspace(0,math.pi/2,N)]+[q(a0+(a1-a0)*i/seg,0,1) for i in range(seg+1)]+[q(a1,g+rr*math.cos(t),.62+.38*math.sin(t)**.8) for t in np.linspace(math.pi/2,0,N)]
    n=len(prof); vs=[p for s_ in st for p in s_]; fs=[]; Q=len(st)
    for i in range(Q-1):
        for j in range(n): fs.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
    fs+=[tuple(range(n))[::-1],tuple((Q-1)*n+j for j in range(n))]
    me=bpy.data.meshes.new('s'); me.from_pydata(vs,[],fs); me.validate(); o=bpy.data.objects.new('s',me); sc.collection.objects.link(o); o.location=loc; me.materials.append(m)
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    return o
def rund(x0,z0,x1,z1,r,n=7): # Rechteck mit runden Ecken
    o=[]
    for (px,pz),s in (((x1-r,z0+r),-90),((x1-r,z1-r),0),((x0+r,z1-r),90),((x0+r,z0+r),180)):
        for i in range(n+1): t=math.radians(s+90*i/n); o.append((px+r*math.cos(t),pz+r*math.sin(t)))
    return o
def glas(x,y,z,k=1,wein=(.25,.006,.02)):
    lathe([(0,0),(.036,0),(.034,.003),(.004,.006),(.0035,.10),(.012,.112),(.036,.135),(.045,.17),(.040,.225),(.0385,.225),(.0435,.17),(.034,.136),(0,.114)],(x,y,z),glass,k); lathe([(0,.1145),(.033,.1365),(.041,.157),(0,.157)],(x,y,z),mat('Wein%d'%len(sc.objects),wein,.08,var=0,trans=.45),k)
def teller(x,y,z,k=1,m=None,dunkel=False):
    m=m or porc; lathe([(0,.002),(.07,.002),(.075,.005),(.135,.016),(.138,.018),(.136,.0205),(.078,.0105),(.07,.009),(0,.009)],(x,y,z),m,k)
    jak=mat('Jakob%d'%len(sc.objects),(.86,.70,.47),.45,.25,60,var=.05,coat=.2); sud=mat('Sud%d'%len(sc.objects),(.72,.36,.05),.12,var=0,coat=1); gr=mat('Kraut%d'%len(sc.objects),(.10,.24,.05),.5,var=.1); rot=mat('Beere%d'%len(sc.objects),(.55,.02,.03),.25,var=0,coat=.6)
    lathe([(0,.0095),(.040,.0095),(.043,.0105),(.036,.0118),(0,.0122)],(x-.006*k,y+.004*k,z),sud,k)
    for dx,dy,r in ((-.022,.006,.019),(.016,.016,.017),(.004,-.018,.018)): cyl(x+dx*k,y+dy*k,z+.011*k,z+.030*k,r*k,jak)
    for i in range(16): a=N2.uniform(0,6.28); d=N2.uniform(0,.026); o=ball((x+d*math.cos(a)*k,y+d*math.sin(a)*k,z+(.032+N2.uniform(0,.014))*k),.0065*k,gr,(1.5,.7,.35)); o.rotation_euler=(N2.uniform(-1,1),N2.uniform(-1,1),a)
    for a in (.5,2.1,3.9,5.2): ball((x+.045*math.cos(a)*k,y+.045*math.sin(a)*k,z+.013*k),.005*k,rot)
def sonne(e,win=.9,col=(1,.90,.77)):
    su=lamp('SUN',(0,0,0),e,col); su.data.angle=math.radians(win); su.rotation_euler=Vector((.62,.72,-.56)).to_track_quat('-Z','Y').to_euler(); return su
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
if E=='a':   # Entwurf A "Abend": runde Samtbank, Stein, Alabaster
    wandm=mat('Tabak',(.190,.112,.080),.9,.5,11,var=.12); samt=sheen(mat('Samt',(.335,.118,.060),.82,.18,260,var=.07,bevel=.003),1.0,.30,(1,.74,.52)); boden=tex('BodenA',REPO+'oak.jpg',.75,.30,rot=(0,0,math.pi/2),tint=(.62,.50,.42),coat=.25)
    cut(arch(20,552,188,850),2.1,wandm); box(cx,1.05,f+.004,1.70,2.1,.02,boden); bx,by=cx,1.06
    # Rueckwand rund
    R=.835; sweep([(R,0),(R+.3,0),(R+.3,3.2),(R,3.2)],0,math.pi,(bx,by,f),wandm,seg=120,gerade=1.02)
    # Bank: Sockel, Sitz, gepolsterte Lehne aus senkrechten Wuelsten
    sweep(rund(.45,.0,.70,.13,.004),0,math.pi,(bx,by,f+.0),dark,gerade=.08)
    kappe(rund(.385,.13,.74,.455,.07),0,math.pi,(bx,by,f),samt,gerade=.07,rr=.10)
    n=19; rr=.718; da=math.pi/n; rad=rr*da/2*1.10
    def wulst(x,y,h0,h1): lathe([(0,h0),(rad*.9,h0),(rad,h0+.02),(rad,h1-rad)]+[(rad*math.cos(t),h1-rad+rad*math.sin(t)) for t in np.linspace(.15,math.pi/2,10)],(x,y,f),samt,seg=40)
    for i in range(n): a=da*(i+.5); wulst(bx+rr*math.cos(a),by+rr*math.sin(a),.40,1.06)
    for s in (-1,1):
        for q in (1,): wulst(bx+s*rr,by-q*da*rr*.98+.0,.40,1.06)
    # Lichtfuge hinter der Lehne
    fuge=mat('Fuge',(1,.7,.4),emit=((1,.79,.56),7),var=0); sweep([(.80,1.00),(.828,1.00),(.828,1.012),(.80,1.012)],math.radians(2),math.radians(178),(bx,by,f),fuge)
    # Tisch
    tx,ty,tz=cx,.66,f+.735; lathe([(0,-.036),(.325,-.036),(.352,-.026),(.357,-.014),(.352,-.003),(.345,0),(0,0)],(tx,ty,tz),cala); nr=18
    lathe([(0,0),(.20,0),(.20,.012),(.19,.018),(0,.018)],(tx,ty,f+.014),brass); cyl(tx,ty,f+.03,tz-.036,.062,stoneh)
    for i in range(nr): a=2*math.pi*i/nr; cyl(tx+.066*math.cos(a),ty+.066*math.sin(a),f+.03,tz-.036,.0125,stoneh,v=20)
    teller(tx-.11,ty-.10,tz,1.0); glas(tx+.17,ty-.02,tz,1.0); glas(tx-.045,ty+.15,tz,1.0)
    # kleine Tischleuchte
    lx,ly=tx+.11,ty+.13; lathe([(0,0),(.042,0),(.042,.006),(.008,.010),(.006,.19),(0,.19)],(lx,ly,tz),brass); lathe([(.006,.245),(.03,.238),(.062,.212),(.078,.178),(.076,.178),(.060,.209),(.029,.234),(.006,.241)],(lx,ly,tz),brass); ball((lx,ly,tz+.192),.016,glow2); lamp('POINT',(lx,ly,tz+.18),1.1,(1,.82,.62),.02)
    # Haengeleuchte: Alabasterschale
    ala=mat('Alabaster',(.90,.78,.62),.32,0,var=0,coat=.3); n=ala.node_tree.nodes; l=ala.node_tree.links; p=n['Principled BSDF']; tc=[q for q in n if q.type=='TEX_COORD'][0]
    no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=4.5; no.inputs['Detail'].default_value=9; no.inputs['Distortion'].default_value=2.6; l.new(tc.outputs['Object'],no.inputs['Vector']); cr=n.new('ShaderNodeValToRGB'); el=cr.color_ramp.elements; el[0].position=.34; el[0].color=(.86,.50,.25,1); el[1].position=.60; el[1].color=(1,.76,.50,1); l.new(no.outputs['Fac'],cr.inputs['Fac']); l.new(cr.outputs['Color'],p.inputs['Emission Color'])
    sp=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'],sp.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=0; mr.inputs['From Max'].default_value=.17; mr.inputs['To Min'].default_value=2.1; mr.inputs['To Max'].default_value=.55; l.new(sp.outputs['Z'],mr.inputs['Value']); l.new(mr.outputs['Result'],p.inputs['Emission Strength'])
    az=f+1.72; py=ty+.1; ku=[(.215*math.cos(t),.165*math.sin(t)) for t in np.linspace(0,math.pi/2-.10,26)]; lathe(ku+[(r_*.95,z_*.95) for r_,z_ in reversed(ku)],(tx,py,az),ala,seg=128); lathe([(.034,.158),(.036,.172),(.014,.178),(.012,.205),(0,.205)],(tx,py,az),brass); rod((tx,py,az+.20),(tx,py,f+3.0),.0032,brass)
    lamp('AREA',(tx,py,az+.02),15,(1,.88,.74),.34); lamp('POINT',(tx,py,az+.42),3.4,(1,.84,.68),.10)
    sonne(.55); bg.inputs[0].default_value=(.90,.88,.92,1); bg.inputs[1].default_value=.20; lamp('AREA',(cx-.5,-1.6,f+1.9),15,(1,.90,.80),1.2,Vector((.3,1.6,-.7)).to_track_quat('-Z','Y').to_euler())
cam=bpy.data.cameras.new('c'); DI,UP,LE=80,28,-10; cam.sensor_fit='VERTICAL'; cam.sensor_height=24; cam.lens=24*DI/(H/100); cam.shift_y=-UP/(H/100); cam.shift_x=-LE/(H/100); cam.clip_end=200
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(LE,-DI,UP); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=int(W*K); r.resolution_y=int(H*K); r.use_border=True; r.use_crop_to_border=True; r.border_min_x=x0p/W; r.border_max_x=x1p/W; r.border_min_y=1-y1p/H; r.border_max_y=1-y0p/H
cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.012; cy.use_denoising=True; cy.max_bounces=9; cy.transmission_bounces=9; cy.transparent_max_bounces=12; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=5
sc.view_settings.view_transform='Khronos PBR Neutral'; r.filepath=P(OUT); bpy.ops.render.render(write_still=True)
