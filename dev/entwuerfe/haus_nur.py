# nur.py <Abschnitte,...> <args>: baut nur die genannten Abschnitte der Szene (spart Zeit)
import sys,re
want=sys.argv[1].split(','); sys.argv=[sys.argv[0]]+sys.argv[2:]
s=open('haus_scene.py').read(); i=s.index("if WAND: pass"); j=s.index("# ---------- Licht, Kamera"); b=s[i:j]
p=re.split(r'(?m)^    # ---------- ',b); out=p[0]
for q in p[1:]:
    n=q.split('\n')[0]
    if any(n.startswith(w) for w in want): out+='    # ---------- '+q
# schneller Quader ohne Operatoren
fast='''
def box(cx,cy,cz,sx,sy,sz,m):
    v=[(x*sx/2,y*sy/2,z*sz/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)]; f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new('b'); me.from_pydata(v,[],f); o=bpy.data.objects.new('b',me); sc.collection.objects.link(o); o.location=(cx,cy,cz); me.materials.append(m); return o
_kugel={}
def ball(loc,r,m,s=(1,1,1)):
    k=m.name
    if k not in _kugel:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=40,ring_count=20,location=(0,0,-60)); o=bpy.context.object; link(o,m); bpy.ops.object.shade_smooth(); _kugel[k]=o.data; bpy.data.objects.remove(o)
    o=bpy.data.objects.new('k',_kugel[k]); sc.collection.objects.link(o); o.location=loc; o.scale=(r*s[0],r*s[1],r*s[2]); return o
'''
if want==['XX']: out='pass\n'
exec(compile(s[:i]+fast+out+s[j:],'haus_scene','exec'),{'__name__':'__main__'})
