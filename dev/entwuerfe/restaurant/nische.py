# nische.py m=nische|tisch|leer k=2 spp=24 out=x.png : Restaurants geoeffnet (Entwurf "Abend"), Blick von schraeg oben wie die Teller (50 Grad)
# nische = runde Samtnische mit Marmortisch (400 x 400 Punkte), tisch = Tischplatte ganz nah (430 x 330), leer = nur Boden
import sys; exec(open('bar_lib.py').read()); M=A.get('m','nische'); K=float(A.get('k',1)); N2=np.random.default_rng(5)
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
TAB=(.135,.074,.050); bodenm=mat('Boden',TAB,.78,.35,7,var=.05); samt=sheen(mat('Samt',(.335,.118,.060),.82,.18,260,var=.07,bevel=.003),1.0,.30,(1,.74,.52))
box(0,0,-.02,14,14,.04,bodenm); tz=.74
if M!='leer':
    RT=.545; RL=.735; n=21; da=math.pi/n; rad=RL*da/2*1.10; A0,A1=-.30,math.pi+.30
    # Bank: etwas mehr als ein Halbkreis, Lehne aus senkrechten Wuelsten
    sweep(rund(.50,0,.74,.13,.004),A0+.06,A1-.06,(0,0,0),dark); kappe(rund(.43,.13,.775,.455,.07),A0,A1,(0,0,0),samt,rr=.09)
    def wulst(a,h0,h1):
        x,y=RL*math.cos(a),RL*math.sin(a); lathe([(0,h0),(rad*.9,h0),(rad,h0+.02),(rad,h1-rad)]+[(rad*math.cos(t),h1-rad+rad*math.sin(t)) for t in np.linspace(.15,math.pi/2,10)],(x,y,0),samt,seg=40)
    m_=int(round((A1-A0)/da)); d2=(A1-A0)/m_
    for i in range(m_): wulst(A0+d2*(i+.5),.40,.98)
    # Wandschale aus Putz dahinter, Lichtfuge dazwischen
    schale=mat('Schale',(.205,.118,.082),.9,.5,11,var=.10); HW_=1.20; kappe(rund(.868,0,.925,HW_,.026),A0-.015,A1+.015,(0,0,0),schale,rr=.02); fuge=mat('Fuge',(1,.7,.4),emit=((1,.79,.57),float(A.get('fu',7))),var=0)
    sweep([(.832,.965),(.853,.965),(.853,.978),(.832,.978)],A0+.10,A1-.10,(0,0,0),fuge)
    sweep([(.795,.02),(.872,.02),(.872,.955),(.795,.955)],A0-.005,A1+.005,(0,0,0),samt)
if M!='leer':
    lathe([(0,-.036),(RT-.032,-.036),(RT-.006,-.028),(RT,-.016),(RT-.004,-.004),(RT-.012,0),(0,0)],(0,0,tz),cala); lathe([(RT-.004,-.030),(RT+.006,-.030),(RT+.006,-.012),(RT-.004,-.012)],(0,0,tz),brass)
    lathe([(0,0),(.25,0),(.25,.012),(.24,.018),(0,.018)],(0,0,0),brass); cyl(0,0,.018,tz-.036,.085,stoneh); nr=20
    for i in range(nr): a=2*math.pi*i/nr; cyl(.09*math.cos(a),.09*math.sin(a),.018,tz-.036,.015,stoneh,v=20)
if M=='tisch':
    glas(.40,.10,tz,1.15); lx,ly=-.20,.395
    lathe([(0,0),(.050,0),(.050,.007),(.010,.012),(.0075,.23),(0,.23)],(lx,ly,tz),brass); lathe([(.008,.295),(.036,.287),(.075,.255),(.094,.214),(.092,.214),(.073,.252),(.035,.283),(.008,.290)],(lx,ly,tz),brass); ball((lx,ly,tz+.232),.019,glow2); lamp('POINT',(lx,ly,tz+.215),1.6,(1,.80,.58),.02)
# Licht: warmer Schein von oben links, kaum Umgebung
def zu(p,q): return (Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler()
bg.inputs[0].default_value=(1,.86,.74,1); bg.inputs[1].default_value=.20
p=(-.75,-.25,2.5); l_=lamp('SPOT',p,float(A.get('w',150)),(1,.87,.72),.16,zu(p,(.04,.06,.5))); l_.data.spot_size=math.radians(50); l_.data.spot_blend=1.0
p=(.9,-1.9,2.2); lamp('AREA',p,9,(1,.84,.70),1.4,zu(p,(0,0,.5)))
# Kamera 50 Grad von oben, lange Brennweite
el=math.radians(50.5); DI=14.0; ziel={'nische':(0,.07,.42),'leer':(0,.07,.42),'tisch':(0,.085,tz)}[M]; BR={'nische':2.16,'leer':2.16,'tisch':1.60}[M]; PX=(400,400) if M!='tisch' else (390,360)
cam=bpy.data.cameras.new('c'); cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*DI/BR; cam.clip_end=200; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(ziel[0],ziel[1]-DI*math.cos(el),ziel[2]+DI*math.sin(el)); co.rotation_euler=(math.pi/2-el,0,0); sc.camera=co
r=sc.render; r.engine='CYCLES'; r.resolution_x=int(PX[0]*K); r.resolution_y=int(PX[1]*K)
cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.012; cy.use_denoising=True; cy.max_bounces=8; cy.transparent_max_bounces=12; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=5
sc.view_settings.view_transform='Khronos PBR Neutral'; r.filepath=P(OUT); bpy.ops.render.render(write_still=True)
# Tischmitte im Bild (fuer den Teller)
from bpy_extras.object_utils import world_to_camera_view
for nm,q in (('Mitte',(0,0,tz)),('links',(-RT,0,tz)),('vorn',(0,-RT,tz)),('hinten',(0,RT,tz))): v=world_to_camera_view(sc,co,Vector(q)); print('ORT',nm,round(v.x*PX[0],1),round((1-v.y)*PX[1],1))
