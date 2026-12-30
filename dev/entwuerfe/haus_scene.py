import bpy, math, sys, os, random
import numpy as np
from mathutils import Vector
PCT=int(sys.argv[1]) if len(sys.argv)>1 else 100; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 32
W,H=390,1290; T=0; C,S=math.cos(T),math.sin(T)
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def X(p): return (p-W/2)/100
def Z(p): return -(p-H/2)/100/C        # Bildzeile auf der Fassade (y=0)
def D(px): return px/100
# ---------- Material ----------
def mat(name,col,rough=.85,bump=0,scale=30,metal=0,trans=0,emit=None,var=.03,bevel=.012,ior=1.45,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']
    p.inputs['Base Color'].default_value=(*col,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    p.inputs['Transmission Weight'].default_value=trans; p.inputs['IOR'].default_value=ior; p.inputs['Coat Weight'].default_value=coat
    if emit: p.inputs['Emission Color'].default_value=(*emit[0],1); p.inputs['Emission Strength'].default_value=emit[1]
    tc=n.new('ShaderNodeTexCoord'); bv=n.new('ShaderNodeBevel'); bv.samples=4; bv.inputs['Radius'].default_value=bevel; last=bv.outputs['Normal']
    if var:
        a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=1.6; a.inputs['Detail'].default_value=8; a.inputs['Roughness'].default_value=.62; l.new(tc.outputs['Object'],a.inputs['Vector'])
        r=n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.3; r.inputs['From Max'].default_value=.7; r.inputs['To Min'].default_value=1-var*2; r.inputs['To Max'].default_value=1+var; l.new(a.outputs['Fac'],r.inputs['Value'])
        h=n.new('ShaderNodeHueSaturation'); h.inputs['Color'].default_value=(*col,1); l.new(r.outputs['Result'],h.inputs['Value']); l.new(h.outputs['Color'],p.inputs['Base Color'])
    if bump:
        a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=scale; a.inputs['Detail'].default_value=10; a.inputs['Roughness'].default_value=.6; l.new(tc.outputs['Object'],a.inputs['Vector'])
        b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.02; l.new(a.outputs['Fac'],b.inputs['Height']); l.new(last,b.inputs['Normal']); last=b.outputs['Normal']
    if not trans: l.new(last,p.inputs['Normal'])
    return m
def wood(name,c1,c2,axis=(1,1,14)):
    m=mat(name,c1,.45,0,var=0,bevel=.008); n=m.node_tree.nodes; l=m.node_tree.links; tc=[x for x in n if x.type=='TEX_COORD'][0]
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=axis; l.new(tc.outputs['Object'],mp.inputs['Vector'])
    a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=5; a.inputs['Detail'].default_value=12; a.inputs['Distortion'].default_value=.5; l.new(mp.outputs['Vector'],a.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.34; r.color_ramp.elements[1].position=.68; r.color_ramp.elements[0].color=(*c2,1); r.color_ramp.elements[1].color=(*c1,1); l.new(a.outputs['Fac'],r.inputs['Fac']); l.new(r.outputs['Color'],n['Principled BSDF'].inputs['Base Color']); return m
plaster=mat('Kalkputz',(.80,.785,.755),.92,.35,26,var=.035)
sand=mat('Sand',(.80,.72,.62),.9,.3,26); terra=mat('Terrakotta',(.56,.165,.075),.9,.4,24,var=.07)
green=mat('Tannengrün',(.035,.085,.07),.85,.3,24,var=.08); wine=mat('Bordeaux',(.27,.036,.055),.9,.35,24,var=.08)
stone=mat('Travertin',(.70,.66,.59),.55,.25,60,var=.06,bevel=.006); oak=wood('Eiche',(.47,.27,.125),(.30,.155,.065)); oakv=wood('EicheV',(.40,.215,.095),(.22,.105,.042),(9,9,.7))
brass=mat('Messing',(.83,.56,.23),.36,0,metal=1,var=0,bevel=.004); dark=mat('Stahl',(.025,.024,.024),.4,0,metal=.6,var=0,bevel=.004)
glow=mat('Licht',(1,.8,.55),emit=((1,.62,.28),9),var=0); glow2=mat('Kugel',(1,.9,.75),emit=((1,.72,.42),6),var=0)
glass=mat('Glas',(1,1,1),.02,trans=1,var=0); liquor=mat('Drink',(.95,.16,.05),.2,trans=0,var=0,emit=((1,.16,.04),.5))
# ---------- Körper ----------
def link(o,m):
    o.data.materials.clear(); o.data.materials.append(m); return o
def box(cx,cy,cz,sx,sy,sz,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(cx,cy,cz)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return link(o,m)
def cyl(cx,cy,z0,z1,r,m,r2=None,v=96):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=z1-z0,location=(cx,cy,(z0+z1)/2)); o=bpy.context.object; link(o,m)
    for f in o.data.polygons: f.use_smooth=len(f.vertices)==4
    return o
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=d.length,location=(a+b)/2); o=bpy.context.object; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); link(o,m); bpy.ops.object.shade_smooth(); return o
def lathe(prof,loc,m,s=1,seg=96):
    vs=[];fs=[]
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in prof: vs.append((r*math.cos(a)*s,r*math.sin(a)*s,z*s))
    n=len(prof)
    for i in range(seg):
        j=(i+1)%seg
        for k in range(n-1): fs.append((i*n+k,j*n+k,j*n+k+1,i*n+k+1))
    me=bpy.data.meshes.new('l'); me.from_pydata(vs,[],fs); me.validate(); o=bpy.data.objects.new('l',me); sc.collection.objects.link(o); o.location=loc; me.materials.append(m)
    for f in me.polygons: f.use_smooth=True
    return o
def prism(pts,y0,y1,m):                  # Umriss in x/z, nach hinten gezogen
    n=len(pts); vs=[(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts]
    fs=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('p',me); sc.collection.objects.link(o); me.materials.append(m)
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False); return o
def rect(x0,y0,x1,y1): return [(X(x0),Z(y1)),(X(x1),Z(y1)),(X(x1),Z(y0)),(X(x0),Z(y0))]
def arch(x0,y0,x1,y1,seg=72):
    r=(X(x1)-X(x0))/2; cx=(X(x0)+X(x1))/2; zt=Z(y0)-r
    return [(X(x0),Z(y1)),(X(x1),Z(y1))]+[(cx+r*math.cos(math.pi*i/seg),zt+r*math.sin(math.pi*i/seg)) for i in range(seg+1)]
wall=prism([(X(-60),Z(-60)),(X(450),Z(-60)),(X(450),Z(1350)),(X(-60),Z(1350))],0,2.2,plaster)
def cut(pts,depth,m,y0=-.5):
    c=prism(pts,y0,depth,m); b=wall.modifiers.new('b','BOOLEAN'); b.object=c; b.operation='DIFFERENCE'; b.solver='EXACT'; b.material_mode='TRANSFER'
    bpy.context.view_layer.objects.active=wall; bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(c)
# feine Schattenfugen in der Fassade
for y in (446,836,1096): cut([(X(-60),Z(y+.7)),(X(450),Z(y+.7)),(X(450),Z(y-.7)),(X(-60),Z(y-.7))],.05,plaster)
# ---------- Überschrift: Buchstaben mit Abstand vor der Wand ----------
def text(t,x,y,size,m,font,ext=.014,off=.035,space=1):
    c=bpy.data.curves.new('t','FONT'); c.body=t; c.font=bpy.data.fonts.load(os.path.abspath(font)); c.size=size; c.extrude=ext; c.bevel_depth=.003; c.space_character=space
    o=bpy.data.objects.new('t',c); sc.collection.objects.link(o); o.location=(X(x),-off,Z(y)); o.rotation_euler=(math.pi/2,0,0); o.scale=(1,1/C,1); c.materials.append(m); return o
text('Daily Life',22,140,.80,dark,'jost300.ttf',space=1.0)
# ---------- Shopping: Galerie mit Sockeln ----------
F=lambda y:Z(y)
cut(rect(20,196,370,410),1.15,sand); f=F(410)
def pic(name,cx,z0,h,y,rot=0):
    im=bpy.data.images.load(os.path.abspath('../home/as/%s.png'%name)); w=h*im.size[0]/im.size[1]; hh=h/C
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']; t=n.new('ShaderNodeTexImage'); t.image=im; t.interpolation='Cubic'
    l.new(t.outputs['Color'],p.inputs['Base Color']); l.new(t.outputs['Alpha'],p.inputs['Alpha']); p.inputs['Roughness'].default_value=.6; p.inputs['Specular IOR Level'].default_value=.1; l.new(t.outputs['Color'],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=.22
    me=bpy.data.meshes.new(name); me.from_pydata([(-w/2,0,0),(w/2,0,0),(w/2,0,hh),(-w/2,0,hh)],[],[(0,1,2,3)]); uv=me.uv_layers.new(); 
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): uv.data[i].uv=c
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=(cx,y,z0-.012); o.rotation_euler=(0,rot,0); me.materials.append(m); return o
def plinth(cx,h,w,m,name,ih,round=False,y=.5):
    (cyl(cx,y,f,f+h,w/2,m) if round else box(cx,y,f+h/2,w,w,h,m)); pic(name,cx,f+h,ih,y-.02)
plinth(-1.36,.34,.52,stone,'p1',.92,True); plinth(-.76,.12,.46,plaster,'ps',1.15); plinth(0,.62,.70,stone,'sh',.78); plinth(.80,.26,.62,oak,'p2',.86); plinth(1.42,.50,.42,plaster,'wa',.86,True)
# ---------- Restaurants: hoher Bogen, gedeckter Tisch ----------
cut(arch(20,480,188,800),1.5,terra); f=F(800); cx=(X(20)+X(188))/2
def chair(x,y,a):
    parts=[]; s=.98
    for dx in (-.16,.16):
        for dy in (-.15,.15): parts.append(rod((dx*s,dy*s,0),(dx*.86*s,dy*.86*s,.43*s if dy<0 else .43*s),.013,oak))
        parts.append(rod((dx*.9*s,.145*s,.42*s),(dx*.95*s,.2*s,.86*s),.013,oak))
    parts.append(box(0,0,.44*s,.37*s,.35*s,.028,oak)); parts.append(box(0,.193*s,.78*s,.36*s,.02,.15*s,oak)); 
    e=bpy.data.objects.new('e',None); sc.collection.objects.link(e)
    for p in parts: p.parent=e
    e.location=(x,y,f); e.rotation_euler=(0,0,a)
cyl(cx,.62,f+.68,f+.715,.40,stone); cyl(cx,.62,f+.02,f+.69,.035,stone,.05); cyl(cx,.62,f,f+.03,.23,stone)
chair(cx-.46,.60,math.radians(82)); chair(cx+.46,.66,math.radians(-80))
for a in (-.19,.19):
    lathe([(0,.0),(.075,.0),(.115,.014),(.118,.018),(.075,.006),(0,.006)],(cx+a,.55,f+.716),mat('Porzellan',(.85,.84,.82),.2,var=0,bevel=.001)); lathe([(0,0),(.028,0),(.004,.006),(.004,.07),(.03,.10),(.034,.15),(.03,.15),(.026,.105),(0,.076)],(cx+a*.45,.72,f+.716),glass)
zl=F(480)-.0; rod((cx,.62,f+1.72),(cx,.62,zl-.02),.004,dark)
lathe([(.0,.16),(.03,.16),(.04,.13),(.20,.0),(.196,.0),(.036,.122),(0,.15)],(cx,.62,f+1.56),brass); bpy.ops.mesh.primitive_uv_sphere_add(radius=.045,location=(cx,.62,f+1.59)); link(bpy.context.object,glow2); 
L=bpy.data.lights.new('p','POINT'); L.energy=9; L.color=(1,.72,.45); L.shadow_soft_size=.05; o=bpy.data.objects.new('p',L); o.location=(cx,.62,f+1.52); sc.collection.objects.link(o)
# ---------- Bar: Theke, Hocker, Lichtring ----------
cut(rect(202,480,370,610),1.2,green); f=F(610); cx=(X(202)+X(370))/2
bpy.ops.mesh.primitive_torus_add(major_radius=.29,minor_radius=.014,major_segments=128,location=(cx+.26,1.13,f+.80),rotation=(math.pi/2,0,0)); link(bpy.context.object,glow)
box(cx-.10,.62,f+.245,1.06,.30,.49,oakv)
for i in range(27): cyl(cx-.10-.52+i*.04,.47,f,f+.49,.0195,oakv,v=20)
box(cx-.10,.60,f+.505,1.14,.40,.035,stone)
for i in range(3):
    x=cx-.44+i*.34; cyl(x,.22,f+.34,f+.375,.085,oak); [rod((x+.05*math.cos(a),.22+.05*math.sin(a),f+.34),(x+.09*math.cos(a),.22+.09*math.sin(a),f),.0075,brass) for a in (.8,2.35,3.9,5.5)]
g=(cx+.24,.55,f+.523); lathe([(0,0),(.07,0),(.07,.004),(.006,.012),(.006,.14),(.13,.25),(.126,.25),(0,.146)],g,glass); lathe([(0,.15),(.095,.228),(0,.228)],g,liquor)
lathe([(0,0),(.045,0),(.045,.15),(.014,.20),(.014,.26),(0,.26)],(cx-.42,.62,f+.523),brass); lathe([(0,0),(.05,0),(.05,.16),(.016,.21),(.016,.28),(0,.28)],(cx-.29,.66,f+.523),mat('Fl',(.3,.09,.02),.05,trans=.8,var=0))
L=bpy.data.lights.new('b','AREA'); L.energy=5; L.color=(1,.6,.3); L.size=.6; o=bpy.data.objects.new('b',L); o.location=(cx+.24,1.05,f+.86); o.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(o)
# ---------- Weine: drei Nischen ----------
gb=[((.03,.09,.03),(.62,.60,.54),(.03,.16,.27)),((.10,.085,.02),(.66,.58,.40),(.5,.33,.10)),((.012,.02,.012),(.72,.52,.06),(.02,.02,.022))]
for i in range(3):
    x0=202+i*58.5; cut(arch(x0,668,x0+51,800),.62,wine); f=F(800); cx=X(x0+25.5); k=.98-.05*i
    m=mat('fl%d'%i,gb[i][0],.06,var=0,coat=1); lathe([(0,0),(.105,0),(.112,.012),(.112,.50),(.10,.58),(.04,.70),(.034,.76),(.034,.93),(0,.93)],(cx,.28,f),m,k); lathe([(.1135,.16),(.1135,.40)],(cx,.28,f),mat('et%d'%i,gb[i][1],.7,var=0),k); lathe([(.037,.74),(.037,.945),(0,.945)],(cx,.28,f),mat('ka%d'%i,gb[i][2],.35,metal=.3,var=0),k)
    lathe([(.1142,.35),(.1142,.356)],(cx,.28,f),brass,k); lathe([(.1142,.20),(.1142,.204)],(cx,.28,f),dark,k)
    L=bpy.data.lights.new('w','SPOT'); L.energy=15; L.color=(1,.76,.5); L.spot_size=1.2; L.spot_blend=.8; L.shadow_soft_size=.05; o=bpy.data.objects.new('w',L); o.location=(cx,.2,F(668)-.12); sc.collection.objects.link(o)
# ---------- Reisen: Durchblick auf den See ----------
cut(rect(20,868,370,1060),2.6,plaster); f=F(1060)
n=9; xl=X(20)-.3
for i in range(n):
    xr=X(20)+.16+(n-i)*.165; box((xl+xr)/2,1.62,f+.05+i*.105+.0525,xr-xl,.95,.105,plaster)
box(X(195),1.17,f+.025,3.5,2.33,.05,stone)
box(.92,1.25,f+.055,1.62,1.75,.02,mat('Rand',(.60,.56,.50),.5,.2,60,var=.05))
bpy.ops.mesh.primitive_plane_add(size=1,location=(.92,1.25,f+.069)); o=bpy.context.object; o.scale=(1.50,1.63,1); link(o,mat('Wasser',(.015,.11,.14),.03,.05,6,var=0))
lathe([(0,0),(.012,0),(.012,.16),(.10,.24),(.125,.38),(.11,.66),(.06,.92),(0,1.08)],(1.52,2.12,f+.05),mat('Zypresse',(.018,.05,.022),.95,1.0,16,var=.12))
lathe([(0,0),(.012,0),(.012,.14),(.08,.2),(.10,.32),(.085,.54),(.045,.74),(0,.86)],(1.26,2.2,f+.05),bpy.data.materials['Zypresse'])
im=bpy.data.images.load(os.path.abspath('see.png')); m=bpy.data.materials.new('see'); m.use_nodes=True; nn=m.node_tree.nodes; nn.clear(); e=nn.new('ShaderNodeEmission'); t=nn.new('ShaderNodeTexImage'); t.image=im; ot=nn.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(t.outputs['Color'],e.inputs['Color']); m.node_tree.links.new(e.outputs[0],ot.inputs[0]); e.inputs['Strength'].default_value=1.0
yb=3.2; zb0,zb1=f-1.05,f+1.45; me=bpy.data.meshes.new('see'); me.from_pydata([(-1.9,yb,zb0),(2.9,yb,zb0),(2.9,yb,zb1),(-1.9,yb,zb1)],[],[(0,1,2,3)]); uv=me.uv_layers.new()
for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): uv.data[i].uv=c
o=bpy.data.objects.new('see',me); sc.collection.objects.link(o); me.materials.append(m)
# ---------- Einkaufszettel: Papier in einem Schlitz ----------
cut(rect(20,1118,370,1196),.55,sand); f=F(1196)
im=bpy.data.images.load(os.path.abspath('zettel.png')); m=bpy.data.materials.new('zettel'); m.use_nodes=True; nn=m.node_tree.nodes; t=nn.new('ShaderNodeTexImage'); t.image=im; m.node_tree.links.new(t.outputs['Color'],nn['Principled BSDF'].inputs['Base Color']); nn['Principled BSDF'].inputs['Roughness'].default_value=.9
N=24; vs=[];fs=[];w,hh=1.55,.98
for i in range(N+1):
    s=i/N; y=.10+.36*s+.05*math.sin(s*3.1); z=f+.012+hh*s*.60+.05*math.sin(s*math.pi)
    vs+=[(-1.45,y,z),(-1.45+w,y+.012*math.sin(s*5),z)]
for i in range(N): fs.append((2*i,2*i+1,2*i+3,2*i+2))
me=bpy.data.meshes.new('z'); me.from_pydata(vs,[],fs); uv=me.uv_layers.new(); k=0
for i in range(N):
    for c in ((0,i/N),(1,i/N),(1,(i+1)/N),(0,(i+1)/N)): uv.data[k].uv=c; k+=1
for p in me.polygons: p.use_smooth=True
o=bpy.data.objects.new('z',me); sc.collection.objects.link(o); me.materials.append(m)
a,b=Vector((.45,.12,f+.028)),Vector((1.35,.30,f+.028)); rod(a,b,.026,mat('Stift',(.62,.12,.05),.4,var=0)); d=(a-b).normalized(); rod(a,a+d*.05,.018,oak); rod(a+d*.05,a+d*.075,.006,dark)
# ---------- Licht, Kamera ----------
su=bpy.data.lights.new('sonne','SUN'); su.energy=4.0; su.angle=math.radians(.8); su.color=(1,.90,.77); o=bpy.data.objects.new('sonne',su); o.rotation_euler=Vector((.60,.74,-.52)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.70,.80,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.72
cam=bpy.data.cameras.new('c'); DI,UP,LE=80,23,-10; cam.sensor_fit='VERTICAL'; cam.sensor_height=24; cam.lens=24*DI/(H/100); cam.shift_y=-UP/(H/100); cam.shift_x=-LE/(H/100); cam.clip_end=200
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(LE,-DI,UP); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=W*2; r.resolution_y=H*2; r.resolution_percentage=PCT; r.threads_mode='AUTO'
cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.015; cy.use_denoising=True; cy.max_bounces=8; cy.transmission_bounces=6; cy.transparent_max_bounces=12; cy.caustics_reflective=False; cy.caustics_refractive=False
for v in ('Khronos PBR Neutral','AgX','Standard'):
    try: sc.view_settings.view_transform=v; print('view',v); break
    except Exception as e: print(e)
r.filepath=os.path.abspath(sys.argv[3] if len(sys.argv)>3 else 'r.png'); bpy.ops.render.render(write_still=True)
