import bpy, math, sys, os, random, json
import numpy as np
from mathutils import Vector, noise as MN
A=dict(x.split('=') for x in sys.argv[1:]); PCT=float(A.get('pct',33)); SPP=int(A.get('spp',24)); OUT=A.get('out','r.png'); HV=A.get('kopf','1'); REG=A.get('reg'); LEER=A.get('leer')=='1'; SHOP=A.get('shop','a'); ZIEL=A.get('ziel','winter'); REST=A.get('rest','tisch'); WAND=A.get('wand')=='1'
W,H=390,1650; C=1; S=0
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def X(p): return (p-W/2)/100
def Z(p): return -(p-H/2)/100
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
def P(f): return os.path.abspath(f)
REPO='/home/user/DailyLife-Safer-App/weinkeller/assets/'
def tex(name,f,scale,rough=.45,rot=(0,0,0),tint=None,coat=0,bump=.15,bevel=.006):
    m=mat(name,(1,1,1),rough,0,var=0,bevel=bevel,coat=coat); n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']; tc=[x for x in n if x.type=='TEX_COORD'][0]
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3 if not isinstance(scale,tuple) else scale; mp.inputs['Rotation'].default_value=rot; l.new(tc.outputs['Object'],mp.inputs['Vector'])
    t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(P(f)); t.projection='BOX'; t.projection_blend=.15; l.new(mp.outputs['Vector'],t.inputs['Vector']); o=t.outputs['Color']
    if tint:
        x=n.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs['Factor'].default_value=1; l.new(o,x.inputs[6]); x.inputs[7].default_value=(*tint,1); o=x.outputs[2]
    l.new(o,p.inputs['Base Color']); return m
def trav(name,c1,c2,stretch=(1.2,1.2,9)):
    m=mat(name,c1,.6,0,var=0,bevel=.007); n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']; tc=[x for x in n if x.type=='TEX_COORD'][0]; bv=[x for x in n if x.type=='BEVEL'][0]
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch; l.new(tc.outputs['Object'],mp.inputs['Vector'])
    a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=2.2; a.inputs['Detail'].default_value=12; a.inputs['Roughness'].default_value=.65; a.inputs['Distortion'].default_value=.6; l.new(mp.outputs['Vector'],a.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.33; e[1].position=.67; e[0].color=(*c2,1); e[1].color=(*c1,1); l.new(a.outputs['Fac'],r.inputs['Fac']); l.new(r.outputs['Color'],p.inputs['Base Color'])
    q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=9; q.inputs['Detail'].default_value=6; l.new(mp.outputs['Vector'],q.inputs['Vector']); k=n.new('ShaderNodeValToRGB'); k.color_ramp.elements[0].position=.30; k.color_ramp.elements[1].position=.37; l.new(q.outputs['Fac'],k.inputs['Fac'])
    b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.6; b.inputs['Distance'].default_value=.02; l.new(k.outputs['Color'],b.inputs['Height']); l.new(bv.outputs['Normal'],b.inputs['Normal']); l.new(b.outputs['Normal'],p.inputs['Normal']); return m
plaster=mat('Kalkputz',(.80,.775,.735),.93,.45,14,var=.03); inner=mat('Innenputz',(.79,.735,.655),.93,.4,16,var=.035)
terra=mat('Terrakotta',(.55,.17,.085),.92,.45,15,var=.08); green=mat('Tannengruen',(.045,.105,.085),.85,.4,15,var=.09); wine=mat('Bordeaux',(.30,.055,.065),.9,.4,16,var=.08)
stone=trav('Travertin',(.76,.68,.57),(.56,.47,.37)); stoneh=trav('Travertin hell',(.80,.745,.66),(.66,.59,.49))
oak=tex('Nuss',REPO+'oak.jpg',.9,.38,coat=.15); oakv=tex('NussV',REPO+'oak.jpg',.9,.4,rot=(0,math.pi/2,0)); ash=tex('Eiche',REPO+'plank.jpg',.8,.45,tint=(.95,.88,.8)); nero=tex('Nero',REPO+'nero.jpg',.8,.12,coat=.6); cala=tex('Cala',REPO+'cala.jpg',.55,.14,coat=.6)
brass=mat('Messing',(.86,.56,.24),.26,0,metal=1,var=0,bevel=.004); dark=mat('Stahl',(.022,.021,.021),.42,0,metal=.5,var=0,bevel=.004)
glow=mat('Licht',(1,.8,.55),emit=((1,.62,.30),7),var=0); glow2=mat('Kugel',(1,.9,.75),emit=((1,.74,.46),5),var=0)
glass=mat('Glas',(1,1,1),.02,trans=1,var=0); liquor=mat('Drink',(.95,.16,.05),.2,var=0,emit=((1,.16,.04),.35)); leaf=mat('Blatt',(.16,.21,.09),.6,var=.1); porc=mat('Porzellan',(.84,.83,.80),.18,var=0,bevel=.001,coat=.4)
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

def curve(pts,r,m,cyc=False,res=6):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; c.resolution_u=res; sp=c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.order_u=min(4,len(pts)); sp.use_endpoint_u=not cyc; sp.use_cyclic_u=cyc
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); c.materials.append(m); return o
def ball(loc,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=loc,segments=48,ring_count=24); o=bpy.context.object; o.scale=s; link(o,m); bpy.ops.object.shade_smooth(); return o
def lamp(kind,loc,e,col,size=.05,rot=None,**k):
    L=bpy.data.lights.new('l',kind); L.energy=e; L.color=col
    if kind=='AREA': L.size=size
    else: L.shadow_soft_size=size
    for a,v in k.items(): setattr(L,a,v)
    o=bpy.data.objects.new('l',L); o.location=loc; sc.collection.objects.link(o)
    if rot: o.rotation_euler=rot
    return o
def box(cx,cy,cz,sx,sy,sz,m):
    v=[(x*sx/2,y*sy/2,z*sz/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)]; f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new('b'); me.from_pydata(v,[],f); o=bpy.data.objects.new('b',me); sc.collection.objects.link(o); o.location=(cx,cy,cz); me.materials.append(m); return o
_kugel={}
def ball(loc,r,m,s=(1,1,1)):
    k=m.name
    if k not in _kugel:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=40,ring_count=20,location=(0,0,-60)); o=bpy.context.object; link(o,m); bpy.ops.object.shade_smooth(); _kugel[k]=o.data; bpy.data.objects.remove(o)
    o=bpy.data.objects.new('k',_kugel[k]); sc.collection.objects.link(o); o.location=loc; o.scale=(r*s[0],r*s[1],r*s[2]); return o

wall=None
def cutobj(tgt,c):
    b=tgt.modifiers.new('b','BOOLEAN'); b.object=c; b.operation='DIFFERENCE'; b.solver='EXACT'; b.material_mode='TRANSFER'
    bpy.context.view_layer.objects.active=tgt; bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(c)
def cut(pts,depth,m,y0=-.5,tgt=None): cutobj(tgt or wall,prism(pts,y0,depth,m))
