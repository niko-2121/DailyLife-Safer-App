"""Räume für das Bars-Fenster: dein=gross|bier|wein|cafe|pub|club|sommer|cocktail|tresen|knopf|wand
Aufruf: python bar_scene.py ding=bier pt=200 pct=50 spp=32 out=x.png   (Ringnische: Bild 2.9 x 2.9 Radien)"""
import sys
ARG=dict(x.split('=') for x in sys.argv[1:]); DING=ARG.get('ding','gross'); PX=int(ARG.get('px',400)); SP=int(ARG.get('spp',24)); AUS=ARG.get('out','x.png')
sys.argv=[sys.argv[0]]
exec(compile(open('bar_lib.py').read(),'lib','exec'))
rs=np.random.default_rng(11)
green=mat('Tannengruen',(.034,.088,.076) if DING!='tresen' else (.017,.048,.041),.88,.42,7,var=.05)
glow=mat('Licht',(1,.8,.55),emit=((1,.66,.34),9),var=0)
# ---------- Glas, Flüssigkeit, Etikett ----------
def hell(m,col):      # Licht fällt durch Glas und Flüssigkeit (ohne teure Kaustik)
    n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']; out=[x for x in n if x.type=='OUTPUT_MATERIAL'][0]; lp=n.new('ShaderNodeLightPath'); t=n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(*[c**.5*.96 for c in col],1); mx=n.new('ShaderNodeMixShader')
    mt=n.new('ShaderNodeMath'); mt.operation='MAXIMUM'; l.new(lp.outputs['Is Shadow Ray'],mt.inputs[0]); l.new(lp.outputs['Is Diffuse Ray'],mt.inputs[1]); l.new(mt.outputs[0],mx.inputs[0]); l.new(p.outputs[0],mx.inputs[1]); l.new(t.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],out.inputs['Surface']); return m
def glas(name,col,trans=1,rough=.01,ior=1.48): return hell(mat(name,col,rough,var=0,trans=trans,ior=ior),col)
klar=glas('klar',(1,1,1)); gruen=glas('gruenglas',(.10,.34,.14)); braun=glas('braunglas',(.50,.20,.05)); rauch=glas('rauch',(.45,.48,.48))
def trank(name,col,em=.0,rough=.02,trans=.85): return hell(mat(name,col,rough,var=0,trans=trans,ior=1.34,emit=(col,em*.45) if em else None),col)
def matt(name,col,r=.5,**k): return mat(name,col,r,var=0,bevel=.001,**k)
kork=matt('kork',(.55,.36,.20),.9); schwarz=matt('schwarz',(.012,.012,.012),.35)
def etikett(bild,loc,r,z0,z1,ang=1.25,rot=0,seg=48):
    vs=[];fs=[];uv=[]
    for i in range(seg+1):
        a=-math.pi/2+rot+(i/seg-.5)*2*ang
        for z,v in ((z0,0),(z1,1)): vs.append((loc[0]+r*math.cos(a),loc[1]+r*math.sin(a),loc[2]+z)); uv.append((i/seg,v))
    for i in range(seg): fs.append((2*i,2*i+2,2*i+3,2*i+1))
    me=bpy.data.meshes.new('e'); me.from_pydata(vs,[],fs); u=me.uv_layers.new()
    for lp in me.loops: u.data[lp.index].uv=uv[lp.vertex_index]
    for p in me.polygons: p.use_smooth=True
    m=bpy.data.materials.new('et'); m.use_nodes=True; n=m.node_tree.nodes; t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(P('l_'+bild+'.png')); p=n['Principled BSDF']; p.inputs['Roughness'].default_value=.62; m.node_tree.links.new(t.outputs['Color'],p.inputs['Base Color']); me.materials.append(m)
    o=bpy.data.objects.new('e',me); sc.collection.objects.link(o)
def rund(p,n=5):   # Profil abrunden (Chaikin), Endpunkte bleiben
    p=[tuple(q) for q in p]
    for _ in range(n):
        q=[p[0]]
        for a,b in zip(p,p[1:]): q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        q.append(p[-1]); p=q
    return p
def gefaess(aussen,loc,m,wand=.012,boden=.03,seg=128):     # Glas mit echter Wandstärke; aussen = Profil von unten Mitte bis Rand
    in_=[(max(0,r-wand),max(z,boden)) for r,z in aussen if r>wand]; in_=[q for i,q in enumerate(in_) if i==0 or q!=in_[i-1]]
    return lathe(aussen+list(reversed(in_))+[(0,boden)],loc,m,1,seg)
def flasche(loc,prof,glasm,fuell=None,fm=None,et=None,deckel='kork',h=None,et_r=None):
    """prof: Liste (r,z) bis Halsende; fuell = Füllhöhe; et = (bild,z0,z1,winkel)"""
    pr=rund(prof,4); lathe([(0,.0)]+pr+[(pr[-1][0]-.010,pr[-1][1])]+[(max(.004,r-.010),max(z,.022)) for r,z in reversed(pr)]+[(0,.022)],loc,glasm,1,112)
    if fuell:
        ip=[(max(.003,r-.0085),max(z,.0205)) for r,z in pr if z<fuell]; zr=ip[-1][0]; lathe([(0,.0205)]+ip+[(zr,fuell),(0,fuell)],loc,fm,1,96)
    if et:
        r=max(q[0] for q in pr if et[1]<=q[1]<=et[2])+.0018; etikett(et[0],loc,r,et[1],et[2],et[3] if len(et)>3 else 1.2,et[4] if len(et)>4 else 0)
    rt,zt=pr[-1]
    if deckel=='kork': lathe([(0,zt-.02),(rt-.011,zt-.02),(rt-.011,zt+.004),(rt+.008,zt+.006),(rt+.010,zt+.045),(rt+.004,zt+.052),(0,zt+.052)],loc,kork)
    elif deckel=='messing': lathe([(0,zt-.01),(rt+.004,zt-.055),(rt+.005,zt+.012),(rt,zt+.016),(0,zt+.016)],loc,brass)
    elif deckel=='schwarz': lathe([(0,zt-.01),(rt+.004,zt-.075),(rt+.005,zt+.010),(rt,zt+.014),(0,zt+.014)],loc,schwarz)
    elif deckel=='kugel': lathe([(0,zt-.02),(rt-.011,zt-.02),(rt-.011,zt+.004),(rt+.004,zt+.006),(rt+.004,zt+.014),(0,zt+.014)],loc,brass); ball((loc[0],loc[1],loc[2]+zt+.050),.040,klar)
    elif deckel=='wein': lathe([(rt+.003,zt-.20),(rt+.0035,zt-.01),(rt+.006,zt-.008),(rt+.006,zt+.004),(rt,zt+.008),(0,zt+.008)],loc,matt('kapsel',(.20,.012,.018),.38))
T_GIN=[(.078,0),(.086,.01),(.086,.30),(.080,.335),(.030,.365),(.027,.46)]; T_RYE=[(.090,0),(.100,.012),(.100,.22),(.095,.265),(.034,.325),(.031,.42)]
T_HOCH=[(.056,0),(.064,.01),(.064,.34),(.056,.40),(.026,.47),(.024,.60)]; T_BAUCH=[(.072,0),(.104,.03),(.118,.13),(.100,.235),(.040,.30),(.030,.34),(.030,.42)]
T_VERM=[(.062,0),(.071,.01),(.071,.30),(.060,.375),(.027,.455),(.025,.565)]; T_WEIN=[(.066,0),(.076,.012),(.076,.37),(.070,.435),(.030,.50),(.0275,.66)]
# ---------- Dinge ----------
def coupe(x,y,z,s=1,farbe=(.92,.10,.02)):
    L=(x,y,z); a=[(0,0),(.145,0),(.150,.006),(.10,.018),(.016,.040),(.0125,.07),(.0125,.34),(.022,.375),(.235,.60)]; p=[(r*s,h*s) for r,h in a]
    i=[(.229,.603),(.020,.392),(0,.388)]; lathe(p+[(r*s,h*s) for r,h in i],L,klar,1,160)
    lathe([(0,.3885*s),(.021*s,.3925*s),(.190*s,.5605*s),(0,.5605*s)],L,trank('coupe',farbe,.22),1,128)
    rod((x-.02*s,y-.03*s,z+.455*s),(x+.225*s,y+.02*s,z+.66*s),.0045*s,brass); ball((x+.085*s,y-.008*s,z+.545*s),.030*s,matt('kirsche',(.20,.004,.010),.12,coat=1)); ball((x+.228*s,y+.022*s,z+.665*s),.011*s,brass)
def shaker(x,y,z,s=1):
    lathe([(0,0)]+[(r*s,h*s) for r,h in rund([(.085,0),(.092,.01),(.115,.36),(.116,.375)],3)]+[(.112*s,.378*s)]+[(r*s,h*s) for r,h in rund([(.110,.38),(.108,.42),(.066,.50),(.062,.515)],3)]+[(.056*s,.517*s)]+[(r*s,h*s) for r,h in rund([(.056,.52),(.055,.585),(.030,.615),(0,.617)],3)],(x,y,z),brass,1,128)
def jigger(x,y,z,s=1): lathe([(r*s,h*s) for r,h in ((0,.085),(.012,.085),(.050,.0),(.053,.0),(.017,.095),(.062,.235),(.059,.235),(.012,.105),(0,.105))],(x,y,z),brass,1,96)
def zitrus(x,y,z,r,c): ball((x,y,z+r*.95),r,mat('zitrus%d'%int(c[0]*99),c,.45,.35,90,var=.05),(1,1,.95))
def eis(x,y,z,g,drehung):
    o=box(x,y,z,g,g,g,klar); o.rotation_euler=drehung; b=o.modifiers.new('b','BEVEL'); b.width=g*.13; b.segments=4; return o
def schaum(x,y,z0,z1,r,hoch=.06,farbe=(.93,.89,.80)):
    lathe([(0,z0),(r,z0),(r,z1)]+[(r*math.cos(t)**.55 if t<1.55 else 0,z1+hoch*math.sin(t)) for t in np.linspace(.05,math.pi/2,14)],(x,y,0),mat('Schaum',farbe,.75,.5,46,var=.02),1,96)
def perlen(x,y,z0,z1,r,n,m=None):
    for _ in range(n): a=rs.uniform(0,6.28); q=r*math.sqrt(rs.uniform(.3,1)); ball((x+q*math.cos(a),y-abs(q*math.sin(a)),rs.uniform(z0,z1)),rs.uniform(.0035,.0075),m or klar)
# ---------- Ringnische ----------
ALT=set()
def gross(k,y=.42,b=-.60,dx=0):     # Motiv um den Standpunkt vergrößern
    from mathutils import Matrix
    bpy.context.view_layer.update(); M=Matrix.Translation((dx,y,b))@Matrix.Scale(k,4)@Matrix.Translation((0,-y,-b))
    for o in list(sc.objects):
        if o.name in ALT or o.type in('LIGHT','CAMERA'): continue
        o.matrix_world=M@o.matrix_world
def nische(tiefe=.95,boden=-.60,brett=True,r=1):
    wand=prism([(-1.9,-1.9),(1.9,-1.9),(1.9,1.9),(-1.9,1.9)],0,.10,green); bpy.ops.mesh.primitive_cylinder_add(vertices=256,radius=r,depth=1,location=(0,0,0),rotation=(math.pi/2,0,0)); c=bpy.context.object; link(c,brass); cutobj(wand,c)
    # Laibung aus Nuss, Rückwand aus senkrechten Brettern
    seg=256; vs=[];fs=[]
    for i in range(seg):
        a=2*math.pi*i/seg
        for y in (.10,tiefe): vs.append((r*1.0*math.cos(a),y,r*1.0*math.sin(a)))
    for i in range(seg): j=(i+1)%seg; fs.append((2*i,2*i+1,2*j+1,2*j))
    me=bpy.data.meshes.new('t'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('t',me); sc.collection.objects.link(o); me.materials.append(oak); [setattr(p,'use_smooth',True) for p in me.polygons]
    box(0,tiefe+.09,0,2.4,.02,2.4,matt('Fuge',(.012,.006,.003),.9)); ALT.update(o.name for o in sc.objects)
    for i in range(-5,6): box(i*.2,tiefe+.03+.004*(i%2),0,.196,.05,2.1,oakv)
    bpy.ops.mesh.primitive_torus_add(major_radius=r*1.012,minor_radius=.019,major_segments=256,minor_segments=20,location=(0,-.018,0),rotation=(math.pi/2,0,0)); link(bpy.context.object,glow)
    bpy.ops.mesh.primitive_torus_add(major_radius=r*1.040,minor_radius=.010,major_segments=256,minor_segments=16,location=(0,-.004,0),rotation=(math.pi/2,0,0)); link(bpy.context.object,brass)
    def bord(z,led=True):
        w=2*math.sqrt(max(.01,r*r-z*z))-.02; box(0,.53,z-.022,w,.80,.044,oak); box(0,.125,z-.022,w,.012,.046,brass)
        if led: box(0,.86,z-.052,w*.94,.014,.010,mat('Led',(1,.8,.55),emit=((1,.62,.30),16),var=0))
    if brett: bord(boden)
    ALT.update(o.name for o in sc.objects); return bord
def licht(innen=11,farbe=(1,.76,.50),welt=.05):
    lamp('AREA',(0,.34,.96),innen,farbe,.8); lamp('AREA',(0,.86,.10),2.2,(1,.66,.36),.9,Vector((0,-1,.12)).to_track_quat('-Z','Y').to_euler())
    lamp('AREA',(-2.6,-4.6,3.4),150,(1,.90,.78),1.9,Vector((2.6,5.0,-3.6)).to_track_quat('-Z','Y').to_euler()); lamp('AREA',(2.4,-3.2,-.2),22,(1,.80,.60),.9,Vector((-2.4,3.6,.1)).to_track_quat('-Z','Y').to_euler())
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.86,.70,1); w.node_tree.nodes['Background'].inputs[1].default_value=welt; ALT.update(o.name for o in sc.objects)
def streifen(x,y,z,sx,sz,col,e):   # leuchtende Flächen vor der Nische: geben Glas und Metall saubere Kanten, sonst unsichtbar
    o=box(x,y,z,sx,.02,sz,mat('St%d'%len(sc.objects),(1,1,1),emit=(col,e),var=0)); o.rotation_euler=(0,0,math.atan2(x,-y)); o.visible_diffuse=False; o.visible_camera=False; o.visible_shadow=False; return o
def reflex():
    streifen(-3.0,-3.0,.9,.55,4.2,(1,.92,.80),4.5); streifen(2.7,-3.4,.7,.22,3.6,(1,.84,.66),5); streifen(-.9,-6,2.6,2.4,.5,(1,.90,.76),1.6); streifen(0,-7,-2.4,7,2.2,(.30,.17,.09),.5); ALT.update(o.name for o in sc.objects)
def bild(x0,x1,z0,z1,px,dist=9.5,up=1.1,lx=0):
    for o in sc.objects:
        if o.type=='LIGHT' and o.data.type=='AREA': o.visible_transmission=False; o.visible_glossy=o.location.y<.5
    w_=x1-x0; h_=z1-z0; cam=bpy.data.cameras.new('c'); cam.sensor_fit='HORIZONTAL'; cam.sensor_width=24; cam.lens=24*dist/w_; cam.shift_x=((x0+x1)/2-lx)/w_; cam.shift_y=((z0+z1)/2-up)/w_; cam.clip_end=80
    co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(lx,-dist,up); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
    r=sc.render; r.engine='CYCLES'; r.resolution_x=px; r.resolution_y=round(px*h_/w_); r.resolution_percentage=100; cy=sc.cycles; cy.device='CPU'; cy.samples=SP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.012; cy.use_denoising=True
    cy.max_bounces=14; cy.transmission_bounces=14; cy.glossy_bounces=6; cy.diffuse_bounces=4; cy.transparent_max_bounces=14; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=5
    sc.view_settings.view_transform='Khronos PBR Neutral'; r.filepath=P(AUS); bpy.ops.render.render(write_still=True)
R=1.42
if DING=='gross':
    bord=nische(.95,-.62); bord(.10); licht(13); reflex()
    A=.10; B=-.62; gold=trank('whisky',(.80,.30,.05),.10); rot=trank('amaro',(.55,.035,.015),.16); dkl=trank('rum',(.28,.07,.012),.04); wasser=trank('gin',(.96,.98,1),0); krt=trank('chart',(.34,.42,.06),.04)
    flasche((-.80,.46,A),T_RYE,klar,.24,gold,('rye',.05,.19),'kork'); flasche((-.575,.52,A),T_HOCH,klar,.40,rot,('amaro',.09,.25),'messing'); flasche((-.345,.44,A),T_GIN,klar,.30,wasser,('gin',.07,.235),'kork'); flasche((-.115,.54,A),T_VERM,gruen,None,None,('verm',.075,.245),'schwarz')
    flasche((.125,.45,A),T_BAUCH,klar,.25,gold,None,'kugel'); flasche((.365,.52,A),T_HOCH,klar,.42,krt,('chart',.09,.24),'messing'); flasche((.595,.45,A),T_GIN,rauch,.26,wasser,('mez',.06,.22),'schwarz'); flasche((.81,.50,A),T_RYE,klar,.20,dkl,('rum',.05,.19),'kork')
    flasche((-.60,.55,B),T_VERM,braun,None,None,('rum',.075,.24),'schwarz'); shaker(-.36,.42,B,.86); coupe(.035,.34,B,.98); jigger(.335,.38,B,.9); flasche((.56,.52,B),T_RYE,klar,.25,gold,('rye',.05,.19,1.2),'kork')
    gefaess(rund([(0,0),(.07,0),(.078,.008),(.080,.17)],3),(-.185,.62,B),klar,.007,.02); zitrus(.69,.30,B,.062,(.90,.30,.02)); zitrus(.455,.30,B,.050,(.55,.62,.05))
    bild(-R,R,-R,R,PX)
elif DING=='bier':
    nische(); licht(); reflex(); B=-.60; x,y=-.03,.42; bier=trank('bier',(.95,.50,.06),.62,.02,.8)
    # Krug mit Facetten
    N=12; prof=[(.0,0),(.262,0),(.275,.015),(.262,.06),(.250,.10),(.252,.16),(.254,.24),(.256,.34),(.258,.46),(.260,.56),(.262,.64),(.264,.70),(.268,.755)]; pr=[(0,0)]+rund(prof[1:],3); o=gefaess(pr,(x,y,B),klar,.026,.055,240); me=o.data
    for v in me.vertices:
        a=math.atan2(v.co.y,v.co.x); rr=math.hypot(v.co.x,v.co.y)
        if rr>.24 and .09<v.co.z<.68: k=1-.030*abs(math.sin(a*N/2))*min(1,(v.co.z-.09)/.06)*min(1,(.68-v.co.z)/.06); v.co.x*=k; v.co.y*=k
    lathe([(0,.0545),(.222,.0545),(.2235,.10),(.236,.62),(0,.62)],(x,y,B),bier,1,128); perlen(x,y,B+.10,B+.60,.215,90)
    lathe([(0,.615),(.236,.615),(.2425,.757),(0,.757)],(x,y,B),mat('SchaumI',(.95,.83,.60),.7,.10,44,var=.01,emit=((1,.80,.52),.34)),1,128)
    lathe([(0,.755),(.2425,.755)]+[(.272*math.cos(t)**.5 if t<1.56 else 0,.765+.095*math.sin(t)) for t in np.linspace(.0,math.pi/2,18)],(x,y,B),mat('Schaum',(.97,.93,.84),.7,.16,44,var=.01,emit=((1,.90,.74),.16)),1,128)
    curve([(x+.245,y,B+.60),(x+.36,y,B+.625),(x+.47,y,B+.55),(x+.485,y,B+.38),(x+.46,y,B+.21),(x+.36,y,B+.13),(x+.245,y,B+.16)],.030,klar,res=12)
    # Hopfen
    hm=[mat('Hopfen%d'%i,c,.7,var=.1,bevel=.001) for i,c in enumerate(((.24,.34,.07),(.32,.43,.11),(.19,.28,.05)))]
    for hx,hy,s_,k in ((-.62,.34,1,0),(-.50,.24,.86,.5)):
        for l_ in range(9):
            for q in range(8):
                a=q*.785+l_*.39+k; z=.02+l_*.022; rr=.075*math.sin(math.pi*(l_+1.3)/10.6); o=ball((hx+s_*rr*math.cos(a),hy+s_*rr*math.sin(a),B+s_*(z+.02)),.034*s_,hm[(q+l_)%3],(.75,.75,1)); 
    blatt=curve; 
    for i,(a,b) in enumerate((((-.66,.36,B+.2),(-.74,.38,B+.26)),)): curve([a,((a[0]+b[0])/2,a[1],b[2]),b],.006,hm[2])
    gross(1.34,dx=0.05)
    bild(-R,R,-R,R,PX)
elif DING=='wein':
    nische(); licht(); reflex(); B=-.60; x,y=-.24,.38
    a=[(0,0),(.205,0),(.212,.006),(.15,.018),(.022,.040),(.0135,.075),(.0125,.40),(.024,.445)]+rund([(.024,.445),(.16,.50),(.262,.64),(.245,.84),(.198,1.02)],4); i=[(max(0,r-.0075),z) for r,z in reversed(a) if z>.452]+[(0,.455)]; lathe(a+i,(x,y,B),klar,1,160)
    f=[(r-.0065,z) for r,z in a if z>.453 and z<.70]; lathe([(0,.4545)]+f+[(f[-1][0],.70),(0,.70)],(x,y,B),trank('rotwein',(.30,.006,.018),.05,.02,.8),1,128)
    K=1.62; pr=[(r*K,z*K) for r,z in T_WEIN]; flasche((.32,.50,B),pr,glas('wg',(.035,.085,.035)),None,None,('wein',.13,.47,1.25,-.12),'wein')
    lathe([(0,0)]+rund([(.036,0),(.040,.006),(.038,.125),(.034,.13)],2)+[(0,.13)],(0,0,0),kork).location=(-.60,.26,B+.040); bpy.context.view_layer.update(); k=sc.collection.objects[-1]; k.rotation_euler=(0,math.pi/2,.5)
    gross(1.24,dx=0.03)
    bild(-R,R,-R,R,PX)
elif DING=='cafe':
    nische(); licht(); reflex(); B=-.60; x,y=.26,.34; po=mat('Porz',(.86,.84,.79),.16,var=0,bevel=.001,coat=.6)
    lathe([(0,.012),(.16,.012),(.165,.0),(.175,0),(.33,.045),(.338,.052),(.33,.056),(.19,.026),(0,.026)],(x,y,B),po,1,160); t=rund([(.085,.026),(.10,.03),(.17,.11),(.196,.22),(.20,.285)],4); lathe([(0,.030)]+t+[(.196,.290),(.190,.285)]+[(max(0,r-.013),z+.012) for r,z in reversed(t) if r>.02 and z<.27]+[(0,.042)],(x,y,B),po,1,160)
    lathe([(0,.245),(.1815,.245)],(x,y,B),mat('Crema',(.52,.27,.10),.35,.25,40,var=.16,coat=.3),1,96); curve([(x+.18,y,B+.235),(x+.28,y-.01,B+.265),(x+.315,y-.01,B+.20),(x+.27,y-.01,B+.13),(x+.155,y,B+.115)],.018,po,res=12)
    rod((x-.10,y-.25,B+.052),(x+.17,y-.235,B+.060),.0075,brass); ball((x-.14,y-.25,B+.052),.036,brass,(1.3,.8,.35))
    # Herdkanne, achteckig
    X0,Y0=-.34,.50; al=mat('Alu',(.72,.72,.71),.22,0,metal=1,var=0,bevel=.006)
    def okt(r0,r1,z0,z1,m=al): return cyl(X0,Y0,B+z0,B+z1,r0,m,r1,8)
    for o in (okt(.215,.165,0,.33),okt(.172,.172,.33,.375,brass),okt(.150,.212,.375,.72),okt(.218,.200,.72,.742),okt(.200,.035,.742,.80)):
        o.rotation_euler=(0,0,math.pi/8); [setattr(p,'use_smooth',False) for p in o.data.polygons]
    ball((X0,Y0,B+.835),.032,schwarz); lathe([(0,.79),(.014,.79),(.014,.82),(0,.82)],(X0,Y0,B),schwarz); prism([(X0-.20,B+.70),(X0-.20,B+.50),(X0-.30,B+.715)],Y0-.04,Y0+.04,al)
    curve([(X0+.20,Y0,B+.69),(X0+.36,Y0,B+.70),(X0+.385,Y0,B+.60),(X0+.345,Y0,B+.44)],.026,schwarz,res=12)
    for bx,by,ro in ((-.02,.16,.3),(.06,.22,1.2),(-.08,.24,2.2),(-.66,.28,.8),(.66,.20,.4)): o=ball((bx,by,B+.020),.034,mat('Bohne',(.075,.026,.010),.35,var=.1),(1.25,.85,.62)); o.rotation_euler=(0,0,ro)
    gross(1.42,dx=0.02)
    bild(-R,R,-R,R,PX)
elif DING=='pub':
    nische(); licht(); reflex(); B=-.60; x,y=-.10,.40
    pr=[(0,0)]+rund([(.165,0),(.175,.01),(.178,.05),(.215,.60),(.238,.68),(.240,.73),(.226,.79),(.235,.98)],4); gefaess(pr,(x,y,B),klar,.011,.045,160)
    def inn(z0,z1,d=.0095): return [(r-d,z) for r,z in pr if z0<z<z1 and r>.1]
    q=inn(.05,.80); lathe([(0,.0445),(q[0][0],.0445)]+q+[(q[-1][0],.80),(0,.80)],(x,y,B),matt('Stout',(.010,.0045,.003),.06,coat=1),1,128)
    q=inn(.80,.965); lathe([(0,.80),(q[0][0],.80)]+q+[(.2245*math.cos(t)**.45 if t<1.56 else 0,.965+.050*math.sin(t)) for t in np.linspace(.0,math.pi/2,14)],(x,y,B),mat('Creme',(.84,.70,.48),.55,.12,60,var=.02),1,128)
    # Zapfhahn aus Messing
    tx,ty=.40,.50; lathe([(0,0),(.115,0),(.115,.02),(.05,.04),(.036,.06),(.036,.80),(.05,.82),(.05,.86),(0,.90)],(tx,ty,B),brass); curve([(tx,ty,B+.72),(tx-.10,ty-.02,B+.735),(tx-.215,ty-.03,B+.72),(tx-.235,ty-.03,B+.62)],.021,brass,res=12); lathe([(0,0),(.016,0),(.030,.10),(.034,.24),(.022,.30),(0,.305)],(tx,ty-.02,B+.90),matt('Griff',(.015,.05,.033),.22,coat=.8)); lathe([(.018,0),(.024,.006),(.024,.02),(.018,.026)],(tx,ty-.02,B+.895),brass)
    gross(1.2,dx=0.0)
    bild(-R,R,-R,R,PX)
elif DING=='club':
    nische(brett=False); licht(4.5,farbe=(1,.62,.42)); reflex(); C=(0,.42,.06); r=.52
    sp=mat('Spiegel',(.92,.90,.88),.035,0,metal=1,var=0,bevel=.0002); sp2=mat('Spiegel2',(.95,.80,.62),.06,0,metal=1,var=0,bevel=.0002); kern=matt('Kern',(.02,.02,.02),.6); ball(C,r*.985,kern)
    vs=[[],[]];fs=[[],[]]; rows=30
    for i in range(rows):
        p0=math.pi*(i+.5)/rows; n=max(4,int(2*rows*math.sin(p0)))
        for j in range(n):
            a=2*math.pi*(j+.5)/n+ (i%2)*.0; nrm=Vector((math.sin(p0)*math.cos(a),math.sin(p0)*math.sin(a),math.cos(p0))); nn=(nrm+Vector(rs.normal(0,.055,3))).normalized(); u=nn.cross(Vector((0,0,1))).normalized(); v=nn.cross(u); g=r*math.pi/rows*.455; c=Vector(C)+nrm*r; k=0 if rs.random()<.8 else 1; b=len(vs[k]); vs[k]+=[tuple(c+u*sx*g+v*sy*g) for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))]; fs[k].append((b,b+1,b+2,b+3))
    for k,m in ((0,sp),(1,sp2)): me=bpy.data.meshes.new('sp'); me.from_pydata(vs[k],[],fs[k]); o=bpy.data.objects.new('sp',me); sc.collection.objects.link(o); me.materials.append(m)
    lathe([(0,.50),(.05,.50),(.05,.56),(.02,.58),(0,.58)],C,brass); rod((0,.42,.62),(0,.42,.99),.008,brass)
    wn=sc.world.node_tree; n=wn.nodes; l=wn.links; bg=n['Background']; lp=n.new('ShaderNodeLightPath'); b2=n.new('ShaderNodeBackground'); mx=n.new('ShaderNodeMixShader'); tc=n.new('ShaderNodeTexCoord'); no=n.new('ShaderNodeTexVoronoi'); no.inputs['Scale'].default_value=5.5; rp=n.new('ShaderNodeValToRGB'); e=rp.color_ramp.elements
    e[0].position=.10; e[0].color=(1,.86,.66,1); e[1].position=.62; e[1].color=(.10,.045,.03,1); q=e.new(.30); q.color=(.62,.30,.17,1); l.new(tc.outputs['Generated'],no.inputs['Vector']); l.new(no.outputs['Distance'],rp.inputs['Fac']); l.new(rp.outputs['Color'],b2.inputs[0]); b2.inputs[1].default_value=2.1
    l.new(lp.outputs['Is Glossy Ray'],mx.inputs[0]); l.new(bg.outputs[0],mx.inputs[1]); l.new(b2.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],[x for x in n if x.type=='OUTPUT_WORLD'][0].inputs[0])
    # Lichtpunkte auf Rückwand und Laibung
    pm=[mat('Punkt%d'%i,c,emit=(c,e),var=0) for i,(c,e) in enumerate((((1,.80,.55),3.2),((1,.45,.50),2.4),((1,.90,.78),4)))]
    for _ in range(95):
        a=rs.uniform(0,6.28); q=.96*math.sqrt(rs.uniform(.12,1)); X_,Z_=q*math.cos(a),q*math.sin(a); g=rs.uniform(.010,.021); o=box(X_,.938,Z_,g*(1+abs(X_)*.8),.002,g*(1+abs(Z_)*.5),pm[int(rs.integers(0,3))]); o.rotation_euler=(0,float(-a),0)
    bild(-R,R,-R,R,PX)
elif DING=='sommer':
    nische(); licht(13); reflex(); B=-.60; x,y=-.02,.40
    a=[(0,0),(.20,0),(.207,.006),(.15,.018),(.024,.042),(.0165,.08),(.0165,.24),(.03,.285)]+rund([(.03,.285),(.20,.33),(.325,.50),(.318,.72),(.262,.93)],4); i=[(max(0,r-.0085),z) for r,z in reversed(a) if z>.293]+[(0,.297)]; lathe(a+i,(x,y,B),klar,1,160)
    f=[(r-.0075,z) for r,z in a if z>.295 and z<.79]; lathe([(0,.2965)]+f+[(f[-1][0],.79),(0,.79)],(x,y,B),trank('Spritz',(.98,.28,.02),.20,.02,.92),1,128); perlen(x,y,B+.36,B+.76,.27,60)
    for q,(ex,ey,ez,g) in enumerate(((-.11,-.10,.745,.15),(.07,-.13,.70,.14),(-.02,.06,.77,.15),(.14,.03,.765,.14),(-.16,.06,.66,.13),(.02,-.12,.53,.14))): eis(x+ex,y+ey,B+ez,g,(float(rs.uniform(0,1)),float(rs.uniform(0,1)),float(rs.uniform(0,1.5))))
    # Orangenscheibe am Rand
    ox,oy,oz=x+.235,y-.06,B+.92; or_=.165; sch=matt('Schale',(.95,.33,.02),.5); fl=mat('Fleisch',(1,.42,.05),.3,.3,30,var=.05,emit=((1,.35,.03),.12)); we=matt('Weiss',(.97,.82,.55),.6); G=[]
    def sc_(r0,m,y0,y1,pts): G.append(prism(pts,y0,y1,m))
    kreis=lambda r_:[(r_*math.cos(t),r_*math.sin(t)) for t in np.linspace(0,2*math.pi,64,endpoint=False)]; sc_(0,sch,-.016,.016,kreis(or_)); sc_(0,we,-.0175,.0175,kreis(or_*.93))
    for q in range(9):
        a0=q*2*math.pi/9+.045; a1=(q+1)*2*math.pi/9-.045; sc_(0,fl,-.019,.019,[(.018*math.cos((a0+a1)/2),.018*math.sin((a0+a1)/2))]+[(or_*.86*math.cos(t),or_*.86*math.sin(t)) for t in np.linspace(a0,a1,9)])
    for o in G: o.location=(ox,oy,oz); o.rotation_euler=(.10,.35,.42)
    rod((x-.07,y-.02,B+.45),(x-.235,y+.02,B+1.20),.0135,brass); 
    sb=matt('Bambus',(.02,.02,.02),.25,coat=.6)
    # Sonnenbrille
    for sx in (-.085,.085):
        bpy.ops.mesh.primitive_torus_add(major_radius=.070,minor_radius=.011,major_segments=64,location=(.56+sx*1.0,.22,B+.078),rotation=(math.pi/2+.18,0,0)); link(bpy.context.object,sb); o=cyl(.56+sx,.22,-.004,.004,.066,matt('Glas dunkel',(.03,.045,.04),.05,coat=1)); o.location=(.56+sx,.22,B+.078); o.rotation_euler=(math.pi/2+.18,0,0)
        rod((.56+sx*1.85,.225,B+.10),(.56+sx*1.7,.46,B+.018),.007,sb)
    curve([(.545,.22,B+.092),(.56,.215,B+.105),(.575,.22,B+.092)],.008,sb); zitrus(-.58,.34,B,.115,(.93,.34,.02)); zitrus(-.46,.20,B,.100,(.95,.40,.03))
    gross(1.1,dx=0.0)
    bild(-R,R,-R,R,PX)
elif DING=='cocktail':
    nische(); licht(); reflex(); B=-.60; coupe(-.20,.34,B,1.55); shaker(.36,.50,B,1.42); jigger(.60,.26,B,1.2); zitrus(-.62,.36,B,.085,(.90,.30,.02)); gross(1.12,dx=0.0); bild(-R,R,-R,R,PX)
elif DING=='tresen':
    # Tresen über die ganze Breite: 390 x 330 Punkte, 1 Einheit = 135 Punkte
    Wb=390/135; x0,x1=-Wb/2,Wb/2; f=0; ct=.80
    wandp=prism([(-4,-1),(4,-1),(4,4),(-4,4)],1.15,1.3,green); box(0,-1.2,f-.05,9,5.2,.1,nero)
    box(0,.86,f+.39,9,.34,.76,oakv)
    for i in range(140): cyl(-3.15+i*.0449,.685,f+.05,ct-.05,.0215,oakv,v=24)
    box(0,.84,f+.03,9,.40,.05,brass); box(0,.80,ct-.02,9,.52,.05,nero); box(0,.5385,ct-.02,9,.004,.012,brass); rod((-4,.60,f+.17),(4,.60,f+.17),.012,brass)
    for i in range(-3,4): rod((i*.72+.36,.60,f+.17),(i*.72+.36,.69,f+.17),.008,brass)
    le=mat('Leder',(.30,.11,.045),.42,.25,50,var=.12)
    for i in range(4):
        x=(i-1.5)*.72; lathe([(0,.545)]+rund([(.112,.545),(.126,.552),(.128,.60),(.118,.625)],3)+[(0,.630)],(x,.33,f),le); lathe([(0,.528),(.124,.528),(.126,.532),(.126,.546),(0,.546)],(x,.33,f),brass); cyl(x,.33,f+.03,f+.55,.016,brass)
        lathe([(0,0)]+rund([(.125,0),(.126,.010),(.035,.026),(.018,.05)],3)+[(0,.05)],(x,.33,f),brass); bpy.ops.mesh.primitive_torus_add(major_radius=.088,minor_radius=.007,major_segments=96,location=(x,.33,f+.215)); link(bpy.context.object,brass); rod((x-.088,.33,f+.215),(x+.088,.33,f+.215),.005,brass)
    cz=ct+.005; coupe(.86,.70,cz,.44); shaker(.60,.80,cz,.50); jigger(.40,.68,cz,.46)
    # kleine Tischleuchte aus Messing
    lx,ly=-.98,.78; lathe([(0,0)]+rund([(.075,0),(.077,.010),(.020,.020),(.0085,.035)],3)+[(.0085,.27),(0,.27)],(lx,ly,cz),brass); sch=[(.135*math.cos(t),.245+.095*math.sin(t)) for t in np.linspace(0,math.pi/2,16)]; lathe(sch+[(r*.97,z-.003) for r,z in reversed(sch)],(lx,ly,cz),brass); ball((lx,ly,cz+.252),.032,mat('Birne',(1,1,1),emit=((1,.72,.42),22),var=0)); lamp('POINT',(lx,ly,cz+.235),1.1,(1,.66,.36),.03)
    lathe([(0,.006),(.05,.006),(.085,.035),(.088,.035),(.055,0),(0,0)],(-.62,.68,cz),brass); [ball((-.62+a,.68+b,cz+.030+c),.021,mat('Olive',(.16,.20,.04),.25,var=.05),(1.15,.95,.95)) for a,b,c in ((-.03,0,0),(.025,-.015,0),(0,.03,.0),(.004,0,.026))]
    lamp('AREA',(-1.9,-3.4,3.6),330,(1,.88,.74),1.6,Vector((1.7,4.3,-3.2)).to_track_quat('-Z','Y').to_euler()); lamp('AREA',(0,.2,2.6),30,(1,.76,.50),1.9); lamp('AREA',(0,-1.6,.5),9,(1,.76,.52),2.2,Vector((0,1,-.1)).to_track_quat('-Z','Y').to_euler())
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.86,.70,1); w.node_tree.nodes['Background'].inputs[1].default_value=.05
    streifen(-3.0,-3.0,1.2,.5,3.6,(1,.92,.80),4); streifen(2.9,-3.2,1.1,.25,3.2,(1,.84,.66),5)
    bild(x0,x1,-.30,1.72,PX,20,5.2)
elif DING=='wand':
    wandp=prism([(-4,-4),(4,-4),(4,4),(-4,4)],0,.3,green); lamp('SUN',(0,0,0),1.05,(1,.90,.78),rot=Vector((.55,.80,-.62)).to_track_quat('-Z','Y').to_euler()); w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=.02; bild(-1.95,1.95,-1.95,1.95,PX)
elif DING in('knopf','messing'):
    wandp=prism([(-4,-4),(4,-4),(4,4),(-4,4)],0,.3,green); kn=mat('Knopfgruen',(.055,.145,.100),.55,.15,20,var=.03) if DING=='knopf' else mat('Messing2',(.90,.66,.34),.30,.05,60,metal=.85,var=.02,bevel=.004); o=lathe([(0,.075)]+[(r,z) for r,z in rund([(.16,.075),(.214,.072),(.22,.060),(.22,.0)],3)],(0,0,0),kn); o.rotation_euler=(math.pi/2,0,0)
    bpy.ops.mesh.primitive_torus_add(major_radius=.2175,minor_radius=.0055,major_segments=128,location=(0,-.064,0),rotation=(math.pi/2,0,0)); link(bpy.context.object,brass)
    su=lamp('SUN',(0,0,0),2.6,(1,.90,.78),rot=Vector((.55,.80,-.62)).to_track_quat('-Z','Y').to_euler()); su.data.angle=.03; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.9,.8,1); w.node_tree.nodes['Background'].inputs[1].default_value=.25; bild(-.30,.30,-.30,.30,PX)
