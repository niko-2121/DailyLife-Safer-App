# tuer.py f=a-b|t=.0 k=1 spp=16 out=tu_%03d.png
import sys; exec(open('bar_lib.py').read()); from kam import *; G=Tuer; K=float(A.get('k',1))
putz=mat('Putz0',(.80,.775,.735),.93,.55,7,var=.03); HW=.85; HH=3.40; r0=HW; zs=HH-r0; B0=-.32
def oben(x): return zs+math.sqrt(max(0,r0*r0-x*x))
loch=[(-HW,-.02),(HW,-.02)]+[(r0*math.cos(math.pi*i/96),zs+r0*math.sin(math.pi*i/96)) for i in range(97)]
o=prism([(-7,B0-.2),(7,B0-.2),(7,11),(-7,11)],0,G.DICK,putz); cutobj(o,prism(loch,-.5,1,putz))
stein=trav('Stufe',(.76,.69,.59),(.64,.56,.46),(1.1,3,1.1)); boden=trav('Boden',(.70,.63,.54),(.60,.52,.43),(.8,2.6,.8))
box(0,-6,B0-.02,30,12.6,.04,boden); box(0,G.SEITE/2+.006,-.012,1.9,G.SEITE-.012,.04,stein); box(0,.02,-.0125,2*HW-.002,.05,.04,stein)
for R_,z0,z1 in ((1.62,B0,B0+.16),(1.26,B0+.16,0)): cyl(0,.02,z0,z1,R_,stein,v=200)
# heller Gang hinter der Tuer
hell=mat('Gang',(.86,.82,.76),.9,.3,9,var=.02)
for s in (-1,1): box(s*1.05,(G.DICK+G.SEITE)/2,2.1,.2,G.SEITE-G.DICK,4.3,hell)
box(0,(G.DICK+G.SEITE)/2,4.22,2.3,G.SEITE-G.DICK,.1,hell)
li=box(0,G.SEITE+.02,2.0,1.9,.02,4.1,mat('Li',(1,1,1),emit=((1,.92,.80),4.2),var=0)); li.visible_camera=False
# Tuerfluegel
nuss=tex('Nussbaum',REPO+'oak.jpg',.62,.36,rot=(0,math.pi/2,0),coat=.25,tint=(.84,.70,.58)); YT=.10
hinge=[]; halb=[]; scheibe=[]
for s in (-1,1):
    e=bpy.data.objects.new('h',None); sc.collection.objects.link(e); e.location=(s*HW,YT,0); kinder=[]
    pts=[(0,.012),(s*HW,.012)]+[(s*r0*math.cos(t),zs+r0*math.sin(t)) for t in np.linspace(0,math.pi/2,40)]
    if s<0: pts=pts[::-1]
    pts=[(x*.992+s*.003,z-.006 if z>1 else z) for x,z in pts]
    kinder.append(prism(pts,YT,YT+.055,nuss)); n=17; bw=HW/n
    for i in range(n):
        x=s*(bw*(i+.5)); h_=oben(abs(x)+bw/2)-.02; o=cyl(x,YT+.004,.03,h_,bw*.47,nuss,v=28); kinder.append(o)
    kinder.append(box(s*.0065,YT+.02,zs/2+r0/2+.0,.009,.075,HH-.03,brass))
    q=bpy.data.objects.new('q',None); sc.collection.objects.link(q); q.location=(0,YT-.035,1.32)
    bpy.context.view_layer.update()
    R_=.235; w0=0 if s<0 else math.pi      # obere Haelfte wird zur linken
    def halbkreis(rr,y0,y1,m,sp=.006):
        a=[(sp*(1 if False else 0)+rr*math.cos(t+math.pi/2+(0 if s<0 else math.pi)),1.32+rr*math.sin(t+math.pi/2+(0 if s<0 else math.pi))) for t in np.linspace(0,math.pi,70)]
        a=[(x+(-sp if s<0 else sp),z) for x,z in a]; return prism(a,y0,y1,m)
    bs=mat('MessingB%d'%s,(.86,.58,.27),.24,0,metal=1,var=0,bevel=.006); bs.node_tree.nodes['Principled BSDF'].inputs['Anisotropic'].default_value=.6
    hk=[halbkreis(R_,YT-.065,YT-.030,bs),halbkreis(R_*.80,YT-.074,YT-.064,bs)]
    for p in hk:
        p.parent=q; p.matrix_parent_inverse=q.matrix_world.inverted()
    for p in kinder+[q]: p.parent=e; p.matrix_parent_inverse=e.matrix_world.inverted()
    hinge.append((s,e)); scheibe.append(q)
su=lamp('SUN',(0,0,0),4.0,(1,.90,.77)); su.data.angle=math.radians(.8); su.rotation_euler=Vector((.60,.62,-.58)).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.76,.84,1,1); bg.inputs[1].default_value=.72
cam=bpy.data.cameras.new('c'); cam.sensor_fit='VERTICAL'; cam.sensor_height=24; cam.lens=G.LENS; cam.clip_start=.02; cam.clip_end=200; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=int(B*K); r.resolution_y=int(Hh*K); r.film_transparent=True; r.image_settings.color_mode='RGBA'
cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=False; cy.use_denoising=True; cy.max_bounces=5; cy.diffuse_bounces=4; cy.glossy_bounces=3; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=4; r.use_persistent_data=True
sc.view_settings.view_transform='Khronos PBR Neutral'
if 'rand' in A:
    x0,y0,x1,y1=map(float,A['rand'].split(',')); r.use_border=True; r.use_crop_to_border=True; r.border_min_x=x0/B; r.border_max_x=x1/B; r.border_min_y=1-y1/Hh; r.border_max_y=1-y0/Hh
def setze(t):
    y,z,sh=G.kam(t); co.location=(0,y,z); cam.shift_y=sh; a=G.auf(t)*math.radians(90)
    for s,e in hinge: e.rotation_euler=(0,0,(-s)*a)
    for q in scheibe: q.rotation_euler=(0,-math.pi/2*(1-G.dreh(t)),0)
if 't' in A: L=[(0,float(A['t']))]
else: a,b=map(int,A['f'].split('-')); st=int(A.get('st',1)); L=[(i,i/(G.N-1)) for i in range(a,b+1,st)]
if A.get('blur','1')=='1' and 't' not in A:
    r.use_motion_blur=True; r.motion_blur_shutter=.45; sc.frame_start=-1; sc.frame_end=G.N+1
    for i in range(-1,G.N+1):
        setze(max(0,min(1,i/(G.N-1)))); co.keyframe_insert('location',frame=i); cam.keyframe_insert('shift_y',frame=i)
        for s,e in hinge: e.keyframe_insert('rotation_euler',frame=i)
        for q in scheibe: q.keyframe_insert('rotation_euler',frame=i)
import time
for i,t in L:
    fn=OUT%i if '%' in OUT else OUT
    if '%' in OUT and os.path.exists(fn): continue
    if r.use_motion_blur: sc.frame_set(i)
    else: setze(t)
    t0=time.time(); r.filepath=P(fn); bpy.ops.render.render(write_still=True); print('BILD',i,round(time.time()-t0,1),flush=True)
