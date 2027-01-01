# tuer_schnitt.py <ordner mit still_000/sch_001-012/t_013-083> <ziel bilder/tuer> : Filmbilder -> zu.webp und film-0..3.json
import sys, io, os, json, base64, numpy as np; from PIL import Image
Q,Z=sys.argv[1:3]; TON=np.array([.985,.995,1.015]); LETZT=83
def ton(i): a=np.asarray(i.convert('RGBA')).astype(float); a[...,:3]=np.clip(a[...,:3]*TON,0,255); return Image.fromarray(a.round().astype('uint8'))
ton(Image.open(Q+'/still_000.png')).convert('RGB').save(Z+'/zu.webp',quality=84,method=6)
def b(i,q,aq=None): f=io.BytesIO(); i.save(f,'WEBP',quality=q,method=6,**({'alpha_quality':aq} if aq else {})); return base64.b64encode(f.getvalue()).decode()
L=[{'i':i,'b':b(ton(Image.open(Q+'/sch_%03d.png'%i)).convert('RGB'),84)} for i in range(1,13)]
for i in range(13,LETZT+1):
    f=Q+'/t_%03d.png'%i
    if os.path.exists(f): L.append({'i':i,'b':b(ton(Image.open(f)),78,85)})
P=4; gr=[L[:12+12],L[24:42],L[42:60],L[60:]]
for k,g in enumerate(gr):
    with open(Z+'/film-%d.json'%k,'w') as f: f.write('[\n'+',\n'.join(json.dumps(e) for e in g)+'\n]\n')
    print(k,len(g),os.path.getsize(Z+'/film-%d.json'%k)//1000,'KB')
print('zu',os.path.getsize(Z+'/zu.webp')//1000)
