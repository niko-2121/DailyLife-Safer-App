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
REPO=os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])),'../../weinkeller/assets/')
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
wall=prism([(X(-60),Z(-60)),(X(450),Z(-60)),(X(450),Z(H+60)),(X(-60),Z(H+60))],0,2.2,plaster)
def cutobj(tgt,c):
    b=tgt.modifiers.new('b','BOOLEAN'); b.object=c; b.operation='DIFFERENCE'; b.solver='EXACT'; b.material_mode='TRANSFER'
    bpy.context.view_layer.objects.active=tgt; bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(c)
def cut(pts,depth,m,y0=-.5,tgt=None): cutobj(tgt or wall,prism(pts,y0,depth,m))
if WAND: pass
else:
    # ---------- Kopf ----------
    def text(t,x,y,size,m,font,ext=.02,off=.05,space=1,bev=.002,width=None):
        c=bpy.data.curves.new('t','FONT'); c.body=t; c.font=bpy.data.fonts.load(P(font)); c.size=size; c.extrude=ext; c.bevel_depth=bev; c.space_character=space; c.resolution_u=16
        o=bpy.data.objects.new('t',c); sc.collection.objects.link(o); o.location=(X(x),off,Z(y)); o.rotation_euler=(math.pi/2,0,0); c.materials.append(m); bpy.context.view_layer.update()
        if width: k=width/100/o.dimensions.x; c.size*=k; bpy.context.view_layer.update(); o.location.x-=(min(v[0] for v in o.bound_box))
        return o
    def asmesh(o):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.convert(target='MESH'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0002); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
    if HV=='1':    # eingelassen, Grund aus Messing
        cutobj(wall,asmesh(text('Daily Life',20,196,1,plaster,'forum.ttf',ext=.10,off=0,bev=0,width=350)))
        text('Daily Life',20,196,1,brass,'forum.ttf',ext=.012,off=.085,bev=0,width=350)
    elif HV=='2':  # stehende Messingbuchstaben auf einem Steinsims
        box(0,-.10,Z(200)-.03,3.5,.24,.06,stoneh); text('Daily Life',24,200,1,brass,'marcellus.ttf',ext=.035,off=-.12,bev=.003,width=342)
    else:          # reine Gravur, nur Licht und Schatten
        cutobj(wall,asmesh(text('Daily Life',20,196,1,plaster,'forum.ttf',ext=.15,off=0,bev=0,width=350)))
    for x,m in ((292,plaster),(346,brass)):
        o=lathe([(.22,0),(.22,.055),(.216,.066),(.206,.072),(.194,.0725),(.190,.068),(.12,.074),(0,.078)],(X(x),.0,Z(84)),m,seg=160); o.rotation_euler=(math.pi/2,0,0)
    # ---------- Shopping ----------
    def pic(name,cx,z0,h,y,em=.2,rx=0):
        im=bpy.data.images.load(P(name+'.png')); w=h*im.size[0]/im.size[1]
        m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n['Principled BSDF']; t=n.new('ShaderNodeTexImage'); t.image=im; t.interpolation='Cubic'; t.extension='CLIP'
        l.new(t.outputs['Color'],p.inputs['Base Color']); l.new(t.outputs['Alpha'],p.inputs['Alpha']); p.inputs['Roughness'].default_value=.6; p.inputs['Specular IOR Level'].default_value=.1; l.new(t.outputs['Color'],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=em
        me=bpy.data.meshes.new(name); me.from_pydata([(-w/2,0,0),(w/2,0,0),(w/2,0,h),(-w/2,0,h)],[],[(0,1,2,3)]); uv=me.uv_layers.new()
        for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): uv.data[i].uv=c
        o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=(cx,y,z0); me.materials.append(m); return o
    cut(rect(20,230,370,464),1.2,inner); f=Z(464)
    cyl(-1.35,.50,f,f+.40,.29,stone); box(-.70,.62,f+.10,.60,.62,.20,ash)
    if SHOP=='a':
        zr=f+2.06; rod((-.52,.62,zr),(.66,.62,zr),.011,brass); [rod((x,.62,zr),(x,.62,Z(230)+.02),.008,brass) for x in (-.36,.50)]
        curve([(.07,.62,zr+.012),(.10,.62,zr+.03),(.115,.62,zr),(.07,.62,zr-.05),(.07,.62,zr-.10)],.006,brass); curve([(-.21,.63,zr-.23),(-.06,.62,zr-.14),(.07,.62,zr-.095),(.20,.62,zr-.14),(.35,.63,zr-.23)],.016,oak)
        box(.52,.55,f+.17,1.02,.52,.34,stoneh); ball((.20,.50,f+.40),.075,brass)
    else:
        box(-.04,.72,f+.37,.50,.50,.74,stoneh); box(.62,.52,f+.17,.70,.52,.34,cala)
    cyl(1.40,.52,f,f+.62,.235,oakv)
    # ---------- Restaurants ----------
    if REST=='tisch':
        cut(arch(20,552,188,850),1.6,terra); f=Z(850); cx=(X(20)+X(188))/2
        box(cx,.86,f+.004,1.72,1.7,.02,tex('Boden',REPO+'oak.jpg',.7,.4,rot=(0,0,math.pi/2),tint=(1,.9,.8)))
        def chair(x,y,a):
            q=[]; h=.46
            for dx,dy in ((-.15,-.14),(.15,-.14)): q.append(curve([(dx*.8,dy*.8,h),(dx,dy,h*.5),(dx*1.18,dy*1.18,0)],.0125,dark))
            for dx in (-.14,.14): q.append(curve([(dx*1.15,.20,0),(dx,.15,h*.5),(dx,.155,h),(dx,.19,h+.26)],.0125,dark))
            q.append(curve([(-.14,.17,h+.1),(-.15,.20,h+.30),(-.10,.215,h+.47),(0,.22,h+.52),(.10,.215,h+.47),(.15,.20,h+.30),(.14,.17,h+.1)],.0125,dark)); q.append(curve([(-.085,.165,h+.03),(-.09,.19,h+.25),(0,.205,h+.38),(.09,.19,h+.25),(.085,.165,h+.03)],.009,dark))
            q.append(cyl(0,0,h-.012,h+.018,.185,ash)); q.append(curve([(.15*math.cos(t*.785),.15*math.sin(t*.785),h*.52) for t in range(8)],.008,dark,True))
            e=bpy.data.objects.new('e',None); sc.collection.objects.link(e)
            for p in q: p.parent=e
            e.location=(x,y,f+.015); e.rotation_euler=(0,0,a)
        tz=f+.74; ty=.66
        cyl(cx,ty,tz-.035,tz,.46,cala); cyl(cx,ty,f+.03,tz-.03,.035,dark); lathe([(0,0),(.27,0),(.27,.015),(.12,.035),(.045,.10),(0,.10)],(cx,ty,f+.015),dark)
        chair(cx-.50,.70,math.radians(80)); chair(cx+.50,.74,math.radians(-78))
        def plate(x,y,k=1): lathe([(0,.0),(.085,.0),(.13,.018),(.133,.022),(.085,.009),(0,.009)],(x,y,tz),porc,k)
        rs=np.random.default_rng(3); pasta=mat('Pasta',(.80,.52,.17),.4,var=0); sauce=mat('Sauce',(.55,.035,.012),.3,var=.1,coat=.5)
        px,py=cx-.21,ty-.13; plate(px,py,1.05)
        for i in range(46):
            a0=rs.uniform(0,6.28); rr=rs.uniform(.02,.066); zz=tz+.012+(.068-rr)*.75*rs.uniform(.4,1); n0=rs.integers(4,8); curve([(px+rr*math.cos(a0+t*.8)*rs.uniform(.85,1.1),py+rr*math.sin(a0+t*.8)*rs.uniform(.85,1.1),zz+rs.uniform(-.005,.007)) for t in range(n0)],.0034,pasta)
        for i in range(9): ball((px+rs.normal(0,.018),py+rs.normal(0,.018),tz+.055+rs.uniform(-.008,.006)),rs.uniform(.009,.017),sauce,(1.2,1.2,.7))
        for a0 in (.4,2.4,4.4): o=ball((px+.012*math.cos(a0),py+.012*math.sin(a0),tz+.074),.014,leaf,(1.2,.6,.25)); o.rotation_euler=(0,-.4,a0)
        qx,qy=cx+.21,ty-.12; o=box(qx,qy,tz+.011,.27,.17,.018,nero); rice=mat('Reis',(.86,.85,.80),.7,.6,60,var=0); lachs=mat('Lachs',(.90,.27,.09),.3,var=.1,coat=.5); thun=mat('Thun',(.62,.05,.05),.3,var=.1,coat=.5)
        for i,(dx,mm) in enumerate(((-.085,lachs),(-.03,thun),(.025,lachs),(.08,thun))): ball((qx+dx,qy+.01,tz+.034),.03,rice,(.72,1.35,.62)); ball((qx+dx,qy+.01,tz+.049),.031,mm,(.75,1.45,.36))
        for d in (-.006,.006): rod((qx-.12,qy-.066+d,tz+.026),(qx+.12,qy-.062+d,tz+.026),.0035,sauce)
        for x,y in ((cx-.07,ty+.02),(cx+.30,ty+.10)): lathe([(0,0),(.036,0),(.004,.006),(.004,.085),(.036,.115),(.046,.16),(.038,.215),(.036,.215),(.043,.16),(.033,.118),(0,.09)],(x,y,tz),glass); lathe([(0,.092),(.033,.12),(.041,.15),(0,.15)],(x,y,tz),mat('Wein%d'%int(x*100),(.75,.52,.14) if x<cx else (.22,.006,.02),.1,var=0,trans=.5))
        vx,vy=cx+.05,ty+.20; lathe([(0,0),(.045,0),(.07,.05),(.062,.11),(.022,.16),(.026,.19),(.02,.19),(0,.12)],(vx,vy,tz),stoneh)
        for i in range(6):
            a0=rs.uniform(-1.3,1.3); ln=rs.uniform(.30,.46); pts=[(vx+math.sin(a0)*ln*t*t*.75,vy+rs.normal(0,.01),tz+.17+ln*t*(1-.18*t)) for t in (0,.33,.66,1)]; curve(pts,.0035,oak)
            for k in range(13):
                t=.25+k*.06; p0=(vx+math.sin(a0)*ln*t*t*.75,vy,tz+.17+ln*t*(1-.18*t)); sg=1 if k%2 else -1; an=a0*.9+sg*.8; o=ball((p0[0]+.028*math.sin(an),p0[1]+rs.normal(0,.012),p0[2]+.028*math.cos(an)),.03,leaf,(.24,.12,1)); o.rotation_euler=(rs.normal(0,.3),an,0)
        zl=Z(552); rod((cx,ty,f+1.86),(cx,ty,zl-.01),.0035,dark); lathe([(0,.20),(.022,.20),(.026,.155),(.12,.12),(.215,.0),(.21,.0),(.115,.112),(0,.148)],(cx,ty,f+1.67),brass); ball((cx,ty,f+1.72),.045,glow2); lamp('POINT',(cx,ty,f+1.65),10,(1,.72,.45))
    else:
        rs=np.random.default_rng(3); cut(arch(20,552,188,850),1.3,mat('Hell',(.80,.79,.77),.93,.4,16,var=.03)); f=Z(850); cx=(X(20)+X(188))/2
        box(cx+.22,.72,f+.55,.62,.5,1.10,stoneh); cyl(cx-.36,.46,f,f+.42,.33,stone)
    # ---------- Bars ----------
    cut(rect(202,552,370,850),1.9,green); f=Z(850); cx=(X(202)+X(370))/2; zc=f+1.62; cq=cx; cx+=.16
    box(cx,.97,f+.002,1.72,1.9,.02,nero)
    bw=prism([(cx-1.1,f-.05),(cx+.9,f-.05),(cx+.9,f+3.05),(cx-.9,f+3.05)],1.30,1.50,green); bpy.ops.mesh.primitive_cylinder_add(vertices=160,radius=.64,depth=1,location=(cq+.145,1.4,zc),rotation=(math.pi/2,0,0)); o=bpy.context.object; link(o,brass); cutobj(bw,o)
    box(cx,1.88,zc,1.66,.03,1.5,oakv); bpy.ops.mesh.primitive_torus_add(major_radius=.655,minor_radius=.011,major_segments=160,location=(cq+.145,1.285,zc),rotation=(math.pi/2,0,0)); link(bpy.context.object,glow)
    lamp('AREA',(cx,1.45,zc+.55),4.5,(1,.66,.36),.5,(math.radians(-25),0,0))
    gl=[mat('g%d'%i,c,.06,var=0,coat=1,trans=t) for i,(c,t) in enumerate((((.45,.16,.03),.75),((.05,.13,.05),.4),((.85,.88,.86),.9),((.03,.03,.03),0),((.66,.33,.08),.75),((.30,.12,.04),.4)))]; lab=[mat('l%d'%i,c,.7,var=0) for i,c in enumerate(((.80,.74,.60),(.75,.72,.66),(.72,.62,.44),(.10,.12,.09)))]
    shp=[[(0,0),(.052,0),(.056,.008),(.056,.17),(.045,.205),(.017,.235),(.017,.31),(0,.31)],[(0,0),(.066,0),(.07,.01),(.07,.12),(.055,.155),(.019,.175),(.019,.245),(.026,.25),(.026,.275),(0,.275)],[(0,0),(.044,0),(.046,.008),(.046,.21),(.015,.27),(.015,.35),(0,.35)],[(0,0),(.05,0),(.062,.09),(.05,.18),(.018,.2),(.018,.26),(0,.26)]]
    for zz,w in ((-.40,.94),(.06,1.24)):
        box(cx,1.66,zc+zz,w,.26,.022,oak); n=int(w/.145); 
        for i in range(n):
            x=cx-w/2+.10+(w-.2)*i/(n-1); q=int(rs.integers(0,4)); k=1.02; m=gl[int(rs.integers(0,6))]
            lathe(shp[q],(x,1.63+rs.uniform(-.03,.03),zc+zz+.011),m,k); r=max(p[0] for p in shp[q]); 
            if q!=3: lathe([(r+.0012,.035),(r+.0012,.035+.075)],(x,1.63,zc+zz+.011),lab[int(rs.integers(0,4))],k)
    cx=cq; ct=f+.80; box(cx,.86,f+.39,1.68,.34,.76,oakv)
    for i in range(38): cyl(cx-.83+i*.0449,.685,f+.05,ct-.05,.0215,oakv,v=20)
    box(cx,.84,f+.03,1.68,.40,.05,brass); box(cx,.80,ct-.02,1.72,.52,.05,nero); rod((cx-.84,.60,f+.17),(cx+.84,.60,f+.17),.012,brass)
    for i in range(3):
        x=cx-.50+i*.50; cyl(x,.33,f+.555,f+.615,.115,mat('Leder',(.30,.11,.045),.42,.25,50,var=.12),.12); cyl(x,.33,f+.54,f+.556,.12,brass); cyl(x,.33,f+.03,f+.55,.016,brass); lathe([(0,0),(.12,0),(.12,.01),(.03,.03),(0,.03)],(x,.33,f+.015),brass); curve([(x+.085*math.cos(t*.785),.33+.085*math.sin(t*.785),f+.22) for t in range(8)],.007,brass,True)
    def coupe(x,y): lathe([(0,0),(.055,0),(.055,.004),(.005,.01),(.005,.115),(.10,.205),(.097,.205),(0,.12)],(x,y,ct+.005),glass); lathe([(0,.124),(.078,.19),(0,.19)],(x,y,ct+.005),liquor); ball((x+.03,y,ct+.205),.013,leaf)
    coupe(cx+.28,.68); lathe([(0,0),(.045,0),(.052,.15),(.036,.19),(.026,.20),(.026,.235),(0,.24)],(cx-.02,.74,ct+.005),brass); lathe([(0,0),(.034,0),(.038,.09),(.036,.09),(.032,.006),(0,.006)],(cx-.40,.66,ct+.005),glass); lathe([(0,.008),(.032,.008),(.034,.05),(0,.05)],(cx-.40,.66,ct+.005),gl[0]); box(cx-.40,.66,ct+.045,.03,.03,.03,glass)
    lamp('AREA',(cx,.55,Z(552)-.03),7,(1,.72,.45),.9)
    # ---------- Weine: die echten Flaschen ----------
    wj=json.load(open('wein.json')) if not LEER else {}; order=['w_1','w_1','w_2','w_3','w_4','w_5']; wm={}
    def wmat(n):
        if n in wm: return wm[n]
        m=bpy.data.materials.new(n); m.use_nodes=True; nn=m.node_tree.nodes; l=m.node_tree.links; p=nn['Principled BSDF']; t=nn.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(P(n+'.png')); t.interpolation='Cubic'; t.extension='EXTEND'
        l.new(t.outputs['Color'],p.inputs['Base Color']); l.new(t.outputs['Color'],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=.22; p.inputs['Roughness'].default_value=.34; p.inputs['Coat Weight'].default_value=.0 if n in('w_3','w_4') else .35; p.inputs['Coat Roughness'].default_value=.08; wm[n]=m; return m
    for i,nme in enumerate(order):
        x0=20+i*60; cut(arch(x0,940,x0+50,1108),.66,wine); f=Z(1108); cx=X(x0+25); q=wj.get(nme,{'p':[[0,1]]}); pr=q['p']; hh=1.36 if nme in('w_1','w_2') else (1.33 if nme=='w_5' else 1.24); k=hh/pr[0][1]; seg=96; vs=[];fs=[];uvv=[]
        for a in range(seg):
            t=2*math.pi*a/seg
            for r,z,y in pr: vs.append((r*k*math.cos(t),r*k*math.sin(t),z*k)); uvv.append((q['cx']+r*.975*math.cos(t)/q['W'],1-y/q['H']))
        if not LEER:
            N=len(pr)
            for a in range(seg):
                b=(a+1)%seg
                for j in range(N-1): fs.append((a*N+j,a*N+j+1,b*N+j+1,b*N+j))
            me=bpy.data.meshes.new(nme); me.from_pydata(vs,[],fs); uv=me.uv_layers.new()
            for lp in me.loops: uv.data[lp.index].uv=uvv[lp.vertex_index]
            for p in me.polygons: p.use_smooth=True
            me.materials.append(wmat(nme)); o=bpy.data.objects.new(nme,me); sc.collection.objects.link(o); o.location=(cx,.27,f)
            lathe([(0,0),(.028*1.0,0),(.026,.004),(0,.004)],(cx,.27,f+hh-.004),dark)
        lamp('SPOT',(cx,.30,Z(940)-.05),5,(1,.80,.58),.03,(math.radians(14),0,0),spot_size=1.9,spot_blend=1)
    # ---------- Reisen: Loggia im Engadin ----------
    if ZIEL=='wander':
        cut(rect(20,1200,370,1402),1.5,inner); f=Z(1402); rs=np.random.default_rng(5); ply=[tex('P%d'%i,REPO+'plank.jpg',.7,.5,tint=t) for i,t in enumerate(((1,.93,.84),(.86,.76,.64)))]
        box(.05,.72,f+.05,3.0,1.10,.10,oak); nx_,ny_=300,120; gx=np.linspace(-1.42,1.42,nx_); gy=np.linspace(-.5,.5,ny_)
        def hh(x,y):
            r=0;am=.5;fr=1.25
            for k in range(4): r+=am*(1-abs(MN.noise(Vector((x*fr+9.1,y*fr*1.3+4.4,k*5.1)))*1.8))**2; am*=.45; fr*=2.05
            e=max(0,1-(abs(x-.05)/1.45)**2.6)*max(0,1-(abs(y-.04)/.52)**2.4); return e*(.10+.95*r+.55*math.exp(-((x-.35)/.33)**2-((y-.05)/.3)**2)+.25*math.exp(-((x+.62)/.28)**2-((y-.1)/.3)**2))
        G=np.array([[hh(x,y) for x in gx] for y in gy]); G=G/G.max()*1.42; st=.062; dx=gx[1]-gx[0]; dy=gy[1]-gy[0]
        import contourpy
        from scipy.ndimage import gaussian_filter
        G=gaussian_filter(G,1.6); G=G/G.max()*1.36; cg=contourpy.contour_generator(gx,gy,G)
        for L_ in range(1,24):
            for ln in cg.lines(L_*st):
                if len(ln)<9: continue
                ln=ln[:-1] if np.allclose(ln[0],ln[-1]) else ln; n=len(ln); z0=f+.10+(L_-1)*st; vs=[(p[0],.72+p[1],z0-.001) for p in ln]+[(p[0],.72+p[1],z0+st-.004) for p in ln]
                fs=[tuple(range(n,2*n))]+[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)]; me=bpy.data.meshes.new('lay'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('lay',me); sc.collection.objects.link(o); me.materials.append(ply[L_%2])
        j,i=np.unravel_index(G.argmax(),G.shape); px_,py_,pz_=gx[i],.72+gy[j],f+.10+int(G.max()/st)*st; rod((px_,py_,pz_-.02),(px_,py_,pz_+.26),.006,brass); fl=prism([(px_,pz_+.26),(px_+.15,pz_+.215),(px_,pz_+.17)],py_-.002,py_+.002,mat('Fahne',(.62,.07,.04),.6,var=0))
    else:
        cut(rect(20,1200,370,1402),2.6,plaster); f=Z(1402); cut([(X(20),f-1.6),(X(370),f-1.6),(X(370),f+.5),(X(20),f+.5)],2.6,plaster,y0=1.42); xl=X(20)-.3; n=9
        box(0,.72,f+.02,3.5,1.42,.05,inner)
        for i in range(n): xr=X(20)+.06+(n-i)*.115; box((xl+xr)/2,.98,f+.045+i*.082+.041,xr-xl,.95,.082,plaster)
        schnee=mat('Schnee',(.86,.90,.96),.75,.35,30,var=.02,bevel=.02);  
        if ZIEL=='winter':
            bpy.ops.mesh.primitive_uv_sphere_add(radius=1,location=(.35,1.37,f+.045),segments=96,ring_count=32); o=bpy.context.object; o.scale=(1.75,.075,.035); link(o,schnee); bpy.ops.object.shade_smooth()
        kof=mat('Koffer',(.36,.13,.05),.38,.3,45,var=.12); 
        def rbox(x,y,z,sx,sy,sz,m,r): o=box(x,y,z,sx,sy,sz,m); b=o.modifiers.new('b','BEVEL'); b.width=r; b.segments=6; bpy.context.view_layer.objects.active=o; bpy.ops.object.shade_smooth(); return o
        rbox(.62,.72,f+.045+.24,.66,.24,.44,kof,.045); rbox(.62,.72,f+.045+.24,.672,.022,.452,dark,.01)
        for x in (.52,.92): rbox(x-.1,.72,f+.045+.24,.045,.252,.455,mat('Riemen',(.16,.055,.022),.45,var=.1),.012); box(x-.1,.592,f+.36,.055,.012,.045,brass)
        curve([(.52,.72,f+.50),(.52,.72,f+.56),(.62,.72,f+.575),(.72,.72,f+.56),(.72,.72,f+.50)],.014,dark); box(.62,.596,f+.40,.075,.01,.035,brass)
        for i,(x,c) in enumerate(() if ZIEL!='winter' else ((1.36,(.34,.028,.022)),(1.47,(.34,.028,.022)))):
            m=mat('Ski',c,.25,coat=.6,var=0); L=1.36; pts=[(0,0),(.0,L*.85),(-.03,L*.95),(-.10,L)]; e=bpy.data.meshes.new('ski'); vs=[];w=.040
            P0=[(0,k/20*L*.88) for k in range(21)]+[(-.012*(k**1.7),L*.88+k*.034) for k in range(1,6)]
            for j,(yy,zz) in enumerate(P0): ww=w*(1 if j<22 else (1-(j-21)**2/22)); vs+=[(-ww,yy,zz),(ww,yy,zz),(ww,yy+.016,zz),(-ww,yy+.016,zz)]
            fs=[(0,1,2,3)]
            for j in range(len(P0)-1): fs+=[(4*j+a,4*j+(a+1)%4,4*j+4+(a+1)%4,4*j+4+a) for a in range(4)]
            e.from_pydata(vs,[],fs); o=bpy.data.objects.new('ski',e); sc.collection.objects.link(o); e.materials.append(m); o.location=(x-.02,.92+.06*i,f+.05); o.rotation_euler=(math.radians(-9),math.radians(5+2*i),0); 
            b=box(0,-.02,.62,.05,.05,.13,dark); b.parent=o
        if ZIEL!='winter':
            lathe([(0,0),(.13,0),(.17,.05),(.19,.26),(.205,.27),(.205,.30),(.17,.30),(.16,.26),(0,.26)],(1.36,1.02,f+.045),mat('Topf',(.50,.20,.10),.85,.3,20,var=.1)); erde=ball((1.36,1.02,f+.30),.165,mat('Erde',(.05,.03,.02),.95,var=.1),(1,1,.15))
            rq=np.random.default_rng(8); curve([(1.36,1.02,f+.3),(1.33,1.02,f+.5),(1.38,1.03,f+.72),(1.35,1.02,f+.9)],.016,oak); curve([(1.35,1.02,f+.58),(1.45,1.0,f+.75),(1.50,1.0,f+.90)],.009,oak); curve([(1.36,1.02,f+.62),(1.26,1.03,f+.78),(1.22,1.03,f+.92)],.009,oak)
            lm=[mat('OL%d'%i,c,.55,var=.1) for i,c in enumerate(((.16,.21,.10),(.23,.28,.15),(.10,.15,.07)))]
            lfm=[]
            for q in lm:
                me_=bpy.data.meshes.new('ol'); me_.from_pydata([(0,0,0),(.011,.004,.03),(0,0,.075),(-.011,.004,.03)],[],[(0,1,2,3)]); me_.materials.append(q); lfm.append(me_)
            for k_ in range(1500):
                c_=[(1.35,1.02,1.02,.24),(1.50,1.0,.95,.17),(1.21,1.03,.98,.17)][int(rq.integers(0,3))]; v_=rq.normal(size=3); v_/=np.linalg.norm(v_); rr_=c_[3]*rq.random()**.45
                o=bpy.data.objects.new('ol',lfm[int(rq.integers(0,3))]); sc.collection.objects.link(o); o.location=(c_[0]+v_[0]*rr_,c_[1]+v_[1]*rr_*.8,f+c_[2]+v_[2]*rr_*.85); o.rotation_euler=(float(rq.normal(0,.9)),float(rq.normal(0,.9)),float(rq.uniform(0,6.3)))
        rs=np.random.default_rng(3)
        # Landschaft: See, Wald, Berge
        land=bpy.data.collections.new('land'); sc.collection.children.link(land)
        def toland(o):
            for c in list(o.users_collection): c.objects.unlink(o)
            land.objects.link(o); return o
        MEER=ZIEL=='meer'; STADT=ZIEL=='stadt'; SOMMER=ZIEL!='winter'
        nx,ny=560,300; xs=np.linspace(-3.4,3.4,nx); ys=np.linspace(3.5,5.0,ny); zf=f-.75
        def hgt(x,y):
            sh=.10*math.sin(x*1.3+1)+.06*math.sin(x*3.1); t=max(0,(y-3.95-sh*.7)/.95); r=0; am=.5; fr=1.15; pw=1
            for k in range(7):
                v=1-abs(MN.noise(Vector((x*fr+3.7,y*fr*1.05+1.2,k*7.3)))*1.9); v=max(v,0)**2; r+=v*am*pw; pw=min(1,v*1.4); am*=.5; fr*=2.05
            env=min(t,1.05)**1.5
            if MEER: env*=max(0,min(1,(-.55-x)/.9))+.55*max(0,min(1,(x-2.0)/.5))
            if STADT: env*=.35
            return env*(.05+.60*r)*(.80+.25*math.sin(x*1.9+.4)) if t>0 else 0
        zs=np.array([[hgt(x,y) for x in xs] for y in ys]); sil=lambda k:np.where(zs>.02,zs*k-.75+.42*ys[:,None],-9).max(0); kk=max(np.linspace(.3,2.5,90),key=lambda k:-abs(np.percentile(sil(k),(97 if MEER else 88))-(1.62 if SOMMER else 1.78))); zs=zs*kk; print('k',kk,np.percentile(sil(1),[5,50,95,100])); vs=[(float(x),float(y),float(zf+zs[j,i]-(.03 if zs[j,i]<.004 else 0))) for j,y in enumerate(ys) for i,x in enumerate(xs)]
        fs=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
        me=bpy.data.meshes.new('berg'); me.from_pydata(vs,[],fs); 
        for p in me.polygons: p.use_smooth=True
        o=bpy.data.objects.new('berg',me); land.objects.link(o)
        bm=mat('Berg',(.88,.92,.98),.8,.5,40,var=0,bevel=.001); n_=bm.node_tree.nodes; l_=bm.node_tree.links; g=n_.new('ShaderNodeNewGeometry'); sp=n_.new('ShaderNodeSeparateXYZ'); l_.new(g.outputs['Normal'],sp.inputs[0]); ns=n_.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=9; ns.inputs['Detail'].default_value=8; tc=[x for x in n_ if x.type=='TEX_COORD'][0]; l_.new(tc.outputs['Object'],ns.inputs['Vector'])
        ad=n_.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; l_.new(ns.outputs['Fac'],ad.inputs[0]); ad.inputs[1].default_value=.5; l_.new(sp.outputs['Z'],ad.inputs[2]); rr=n_.new('ShaderNodeValToRGB'); rr.color_ramp.elements[0].position=.70; rr.color_ramp.elements[1].position=.80; rr.color_ramp.elements[0].color=(.17,.165,.18,1); rr.color_ramp.elements[1].color=(.88,.92,.98,1); l_.new(ad.outputs[0],rr.inputs['Fac']); l_.new(rr.outputs['Color'],n_['Principled BSDF'].inputs['Base Color'])
        if SOMMER:
            rr.color_ramp.elements[0].color=(.42,.38,.32,1) if MEER else (.27,.26,.26,1); rr.color_ramp.elements[1].color=(.13,.17,.055,1) if MEER else (.075,.125,.045,1); rr.color_ramp.elements[0].position=.80 if MEER else .66; rr.color_ramp.elements[1].position=.92 if MEER else .80
            gp=n_.new('ShaderNodeSeparateXYZ'); l_.new(g.outputs['Position'],gp.inputs[0]); mr=n_.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=3.7; mr.inputs['From Max'].default_value=5.2; mr.inputs['To Max'].default_value=.62 if not MEER else .25; l_.new(gp.outputs['Y'],mr.inputs['Value'])
            mx=n_.new('ShaderNodeMix'); mx.data_type='RGBA'; l_.new(mr.outputs['Result'],mx.inputs['Factor']); l_.new(rr.outputs['Color'],mx.inputs[6]); mx.inputs[7].default_value=(.42,.55,.68,1); l_.new(mx.outputs[2],n_['Principled BSDF'].inputs['Base Color']); me.materials.append(bm)
        bpy.ops.mesh.primitive_plane_add(size=1,location=(0,3.35,zf)); o=bpy.context.object; o.scale=(8,(4.6 if MEER else 2.3),1); o.location.y=(4.5 if MEER else 3.35); eis=mat('Eis',(.55,.70,.80),.16,.15,3,var=.12) if not SOMMER else mat('Wasser',(.02,.20,.27) if MEER else (.018,.105,.14),.09,.5,26,var=.25); link(o,eis); toland(o)
        tm=mat('Laerche',(.045,.075,.06) if not SOMMER else (.030,.062,.022),.9,var=.2); bpy.ops.mesh.primitive_cone_add(vertices=9,radius1=.028,depth=.11,location=(0,0,-50)); base=bpy.context.object; vs=[];fs=[]
        for k,(r0,z0,z1) in enumerate(((.030,.012,.06),(.024,.038,.085),(.017,.062,.115))):
            b=len(vs); vs+=[(r0*math.cos(a*.6283)*(1 if a%2 else .72),r0*math.sin(a*.6283)*(1 if a%2 else .72),z0) for a in range(10)]+[(0,0,z1)]; fs+=[(b+a,b+(a+1)%10,b+10) for a in range(10)]
        tme=bpy.data.meshes.new('baum'); tme.from_pydata(vs,[],fs); tme.materials.append(tm); bpy.data.objects.remove(base); cnt=0
        for k in range(9000):
            i=int(rs.integers(5,nx-5)); j=int(rs.integers(5,ny-5)); h=zs[j,i]
            dens=.5+.5*MN.noise(Vector((xs[i]*2.2,ys[j]*2.2,5)))
            if .008<h<.20 and ZIEL!='meer' and rs.random()<dens*(1-h/.21)*(.9 if ZIEL=='winter' else .5 if STADT else 1.3):
                o=bpy.data.objects.new('t',tme); land.objects.link(o); o.location=(float(xs[i]),float(ys[j]),zf+h-.006); s_=float(rs.uniform(.30,.58)); o.scale=(s_,s_,s_*1.15); o.rotation_euler=(0,0,float(rs.uniform(0,6))); cnt+=1
        print('baeume',cnt)
        if SOMMER:
            fc=[mat('Fas%d'%i,c,.9,var=.05,bevel=.002) for i,c in enumerate(((.78,.68,.50),(.80,.76,.68),(.70,.47,.30),(.74,.60,.38),(.62,.60,.56)) if not MEER else ((.84,.83,.80),(.82,.80,.75),(.84,.83,.80),(.80,.74,.64),(.84,.82,.78)))]; dk=mat('Dach',(.36,.13,.06),.85,.3,60,var=.15,bevel=.002); dk2=mat('Schiefer',(.10,.11,.125),.7,.3,60,var=.15,bevel=.002); fe=mat('Fenster',(.035,.045,.06),.2,var=0,bevel=.0005); rk=np.random.default_rng(12)
            def haus(x,y,z,w,d,h,rh,col,roof,win=True):
                o=toland(box(x,y,z+h/2,w,d,h,col))
                if rh>0:
                    v=[(-w/2-.004,-d/2-.004,0),(w/2+.004,-d/2-.004,0),(w/2+.004,d/2+.004,0),(-w/2-.004,d/2+.004,0)]; gi=rk.random()<.35 and STADT
                    v+=([(0,-d/2-.004,rh),(0,d/2+.004,rh)] if gi else [(-w/2-.004,0,rh),(w/2+.004,0,rh)]); F=([(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5)] if gi else [(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)]); m_=bpy.data.meshes.new('d'); m_.from_pydata(v,[],F); q_=bpy.data.objects.new('d',m_); land.objects.link(q_); q_.location=(x,y,z+h); m_.materials.append(roof)
                if win:
                    nxw=max(1,int(w/.045)); nzw=max(1,int(h/.07)); vs_=[];fs_=[]
                    for a_ in range(nxw):
                        for c_ in range(nzw):
                            wx=x-w/2+(a_+.5)*w/nxw; wz=z+(c_+.55)*h/nzw; b_=len(vs_); vs_+=[(wx-.0085,y-d/2-.0012,wz-.015),(wx+.0085,y-d/2-.0012,wz-.015),(wx+.0085,y-d/2-.0012,wz+.015),(wx-.0085,y-d/2-.0012,wz+.015)]; fs_.append((b_,b_+1,b_+2,b_+3))
                    m_=bpy.data.meshes.new('w'); m_.from_pydata(vs_,[],fs_); q_=bpy.data.objects.new('w',m_); land.objects.link(q_); m_.materials.append(fe)
            if STADT:
                y=2.75
                while y<4.75:
                    x=-2.2
                    while x<2.9:
                        w=float(rk.uniform(.13,.25)); h=float(rk.uniform(.24,.42)); haus(x+w/2,y+float(rk.uniform(-.02,.02)),zf-.02,w,.24,h,float(rk.uniform(.07,.13)),fc[int(rk.integers(0,5))],dk if rk.random()<.72 else dk2); x+=w+(0 if rk.random()<.86 else .09)
                    y+=.36
                for (x,y,h) in ((-.75,3.75,.92),(1.05,4.35,.80)):
                    haus(x,y,zf,.17,.17,h,0,fc[1],dk2,False); cyl(x,y,zf+h,zf+h+.42,.115,dk2,.002,4).rotation_euler=(0,0,.785); toland(bpy.context.object); haus(x+.26,y+.02,zf,.40,.26,h*.55,.20,fc[1],dk2,False)
                toland(cyl(.25,4.45,zf,zf+.62,.19,fc[1])); q_=lathe([(.20,0),(.19,.09),(.14,.17),(.05,.215),(.03,.225),(.03,.29),(0,.33)],(.25,4.45,zf+.60),mat('Kupfer',(.20,.40,.33),.6,.2,30,var=.12)); toland(q_)
                for k_ in range(120):
                    x=float(rk.uniform(-2.2,2.6)); y=2.75+.36*int(rk.integers(0,6))-.17; toland(ball((x,y,zf+.07),float(rk.uniform(.035,.06)),tm,(1,1,1.25)))
            else:
                cn=0
                for k_ in range(6000):
                    i=int(rk.integers(5,nx-5)); j=int(rk.integers(5,ny-5)); h=zs[j,i]; dn=MN.noise(Vector((xs[i]*1.3,3,1)))
                    if .004<h<(.11 if not MEER else .22) and rk.random()<(.5+dn)*(1-h/.12 if not MEER else .8) and cn<(110 if not MEER else 90):
                        w=float(rk.uniform(.045,.085)); haus(float(xs[i]),float(ys[j]),zf+h-.02,w,.05,float(rk.uniform(.05,.085)),0 if MEER and rk.random()<.7 else .025,fc[int(rk.integers(0,5))],dk,True); cn+=1
                print('haeuser',cn)
                for x,y,q in ((.35,3.62,1.0),(1.15,4.35,.7)) if MEER else ((.15,3.55,.8),):
                    wb=mat('Segel%d'%int(x*100),(.86,.85,.82),.8,var=0); m_=bpy.data.meshes.new('s'); m_.from_pydata([(0,0,.03),(.10,.01,.035),(.005,0,.26),(-.012,0,.045),(-.075,0,.04),(-.008,0,.22)],[],[(0,1,2),(3,4,5)]); m_.materials.append(wb); o=bpy.data.objects.new('s',m_); land.objects.link(o); o.location=(x,y,zf); o.scale=(q,q,q); toland(ball((x+.012*q,y,zf+.012),.085*q,wb,(1,.28,.22)))
        sky=bpy.data.materials.new('sky'); sky.use_nodes=True; nn=sky.node_tree.nodes; nn.clear(); g=nn.new('ShaderNodeTexCoord'); sp=nn.new('ShaderNodeSeparateXYZ'); rr=nn.new('ShaderNodeValToRGB'); e=nn.new('ShaderNodeEmission'); ot=nn.new('ShaderNodeOutputMaterial'); L=sky.node_tree.links; L.new(g.outputs['Generated'],sp.inputs[0]); L.new(sp.outputs['Y'],rr.inputs['Fac']); L.new(rr.outputs['Color'],e.inputs['Color']); L.new(e.outputs[0],ot.inputs[0]); rr.color_ramp.elements[0].position=.42; rr.color_ramp.elements[1].position=.60; rr.color_ramp.elements[0].color=(.93,.80,.68,1); rr.color_ramp.elements[1].color=(.27,.47,.72,1); e.inputs['Strength'].default_value=1.0
        bpy.ops.mesh.primitive_plane_add(size=1,location=(0,5.6,f-.75),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.scale=(10,3.6,1); link(o,sky)
        if MEER: o.location.y=6.6
        su2=lamp('SUN',(0,0,0),5.6,(1,.86,.70),.02); su2.rotation_euler=Vector((.80,.38,-.46)).to_track_quat('-Z','Y').to_euler(); su2.light_linking.receiver_collection=land; su2.light_linking.blocker_collection=land; LANDX=bpy.data.collections.new('landx'); LANDX.children.link(land); LANDX.collection_children[0].light_linking.link_state='EXCLUDE'
    # ---------- Einkaufszettel ----------
    cut(rect(20,1490,370,1582),.62,inner); f=Z(1582)
    box(-.76,.40,f+.05,1.50,.34,.10,oak); im=bpy.data.images.load(P('leerzettel.png' if LEER else 'zettel.png')); m=bpy.data.materials.new('zettel'); m.use_nodes=True; nn=m.node_tree.nodes; t=nn.new('ShaderNodeTexImage'); t.image=im; m.node_tree.links.new(t.outputs['Color'],nn['Principled BSDF'].inputs['Base Color']); m.node_tree.links.new(t.outputs['Color'],nn['Principled BSDF'].inputs['Emission Color']); nn['Principled BSDF'].inputs['Emission Strength'].default_value=.12; nn['Principled BSDF'].inputs['Roughness'].default_value=.9
    N=24; vs=[];fs=[];w=1.24
    for i in range(N+1): s_=i/N; y=.30+.10*s_+.02*math.sin(s_*3.1); z=f+.085+.60*s_; vs+=[(-1.38,y,z),(-1.38+w,y+.012*math.sin(s_*5),z)]
    for i in range(N): fs.append((2*i,2*i+1,2*i+3,2*i+2))
    me=bpy.data.meshes.new('z'); me.from_pydata(vs,[],fs); uv=me.uv_layers.new(); k=0
    for i in range(N):
        for c in ((0,i/N),(1,i/N),(1,(i+1)/N),(0,(i+1)/N)): uv.data[k].uv=c; k+=1
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new('z',me); sc.collection.objects.link(o); me.materials.append(m)
    a,b=Vector((.42,.16,f+.028)),Vector((1.36,.34,f+.028)); rod(a,b,.026,mat('Stift',(.62,.12,.05),.35,var=0,coat=.4)); d=(a-b).normalized(); cy_=rod(a,a+d*.05,.018,ash); rod(a+d*.05,a+d*.075,.006,dark); rod(b,b-d*.05,.027,brass)
# ---------- Licht, Kamera ----------
room=bpy.data.collections.new('room'); sc.collection.children.link(room)
su=lamp('SUN',(0,0,0),3.9,(1,.90,.77)); su.data.angle=math.radians(.9)
if 'LANDX' in globals(): su.light_linking.receiver_collection=LANDX
su.rotation_euler=Vector((.62,.72,-.56)).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.74,.82,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.70
cam=bpy.data.cameras.new('c'); DI,UP,LE=80,28,-10; cam.sensor_fit='VERTICAL'; cam.sensor_height=24; cam.lens=24*DI/(H/100); cam.shift_y=-UP/(H/100); cam.shift_x=-LE/(H/100); cam.clip_end=200
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(LE,-DI,UP); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=W*3; r.resolution_y=H*3; r.resolution_percentage=int(PCT); r.threads_mode='AUTO'
if REG: y0,y1=map(float,REG.split('-')); r.use_border=True; r.use_crop_to_border=True; r.border_min_x=0; r.border_max_x=1; r.border_min_y=1-y1/H; r.border_max_y=1-y0/H
cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.014; cy.use_denoising=True; cy.max_bounces=8; cy.transmission_bounces=8; cy.transparent_max_bounces=12; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=6
sc.view_settings.view_transform='Khronos PBR Neutral'
r.filepath=P(OUT); bpy.ops.render.render(write_still=True)
