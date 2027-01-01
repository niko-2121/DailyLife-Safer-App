# ui_start.py [b,h ...]: Start mit der Nussbaumtür Bild für Bild prüfen (erfundene Daten), Bogen in build/start_<b>x<h>.png
import os, sys, json, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
from waren import artikel
B=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; site=B+'../'; mock=open(B+'test/mocksb4.js').read()
CT={'html':'text/html','js':'application/javascript','png':'image/png','webmanifest':'application/manifest+json','webp':'image/webp','json':'application/json'}
OHNE=False
def handler(r):
    u=r.request.url
    if 'supabase-js' in u: return r.fulfill(body=mock+'\nexport const createClient = window.supabase.createClient;',content_type='application/javascript')
    if u.startswith('http://test.local/'):
        n=u.split('http://test.local/')[1].split('?')[0] or 'index.html'
        if os.path.exists(site+n) and not (OHNE and 'film-' in n): return r.fulfill(body=open(site+n,'rb').read(),content_type=CT[n.rsplit('.',1)[1]])
    return r.abort()
docs=[('places/p%d'%i,{'name':n,'cuisine':c,'city':'Zürich','kind':k,'createdAt':i}) for i,(n,c,k) in enumerate([('Sole','Italienisch','rest'),('Sushi Mo','Japanisch','rest'),('Bar Nord','Cocktailbar','bar')])]
docs=[{'user_id':'u-0-11','path':k,'data':d} for k,d in docs+[('items/'+k,d) for k,d in artikel().items()]]
def seite(p,vw,vh,dsf=1,schritte=True,daten=None,**k):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=dsf,service_workers='block',**k); pg=ctx.new_page(); pg.F=[]; pg.on('pageerror',lambda e:pg.F.append(str(e))); pg.route('**/*',handler)
    pg.goto('http://test.local/index.html'); pg.evaluate("d=>{localStorage.clear();localStorage.setItem('mock_users',JSON.stringify({'ich@test.ch':{pw:'x',id:'u-0-11'}}));localStorage.setItem('mock_user',JSON.stringify({id:'u-0-11',email:'ich@test.ch'}));localStorage.setItem('mock_docs',JSON.stringify(d))}",docs if daten is None else daten)
    if schritte: pg.add_init_script("window.__q=[];window.__ts=1000;window.requestAnimationFrame=function(f){__q.push(f);return __q.length};window.__schritt=function(ms){window.__ts+=ms;var q=__q;__q=[];q.forEach(function(f){f(__ts)})}")
    pg.reload(); pg.wait_for_timeout(1800); return b,pg
def zustand(pg): return pg.evaluate("()=>({intro:!!document.getElementById('intro'),inert:document.querySelector('.wrap').inert,tr:document.querySelector('.wrap').style.transform,hubs:document.querySelectorAll('#hubs > .hub').length})")
if __name__=='__main__':
    with sync_playwright() as p:
        for a in sys.argv[1:] or ['390,844']:
            vw,vh=map(int,a.split(',')); b,pg=seite(p,vw,vh); im=[pg.screenshot()]; z=zustand(pg); assert z['intro'] and z['inert'] and z['hubs'],z
            pg.mouse.click(vw/2,vh*.6); pg.wait_for_timeout(350); i=0; halt={6,20,32,40,48,56,64,72,78,82}
            for n in range(400):
                pg.evaluate('__schritt(34)')
                i=pg.evaluate("()=>document.getElementById('intro')?1:0")
                if not i: break
                if n in halt: pg.wait_for_timeout(60); im.append(pg.screenshot())
                if n%4==0: pg.wait_for_timeout(12)
            z=zustand(pg); e=pg.screenshot(); print(a,'Schritte',n,z,pg.F); assert not z['intro'] and not z['inert'] and not z['tr'],z
            im.append(e)
            k=330/vh; q=[Image.open(io.BytesIO(x)).convert('RGB').resize((int(vw*k),330)) for x in im]; sp=6; o=Image.new('RGB',(sp*(q[0].width+4),2*334)); [o.paste(x,(j%sp*(q[0].width+4),j//sp*334)) for j,x in enumerate(q[:12])]; o.save(B+'build/start_%dx%d.png'%(vw,vh)); b.close()
        if len(sys.argv)<2 or 'ausfall' in os.environ.get('START',''):
            # Filmbilder fehlen, weniger Bewegung, direkter Link auf die Reisen: die Startseite muss trotzdem erscheinen
            for name,ohne,kw in (('ohne Film',True,{}),('weniger Bewegung',False,{'reduced_motion':'reduce'}),('echtes Tempo',False,{})):
                OHNE=ohne; b,pg=seite(p,390,844,schritte=False,**kw); pg.locator('#inTor').click(); pg.wait_for_function("()=>!document.getElementById('intro')",timeout=15000); z=zustand(pg); print(name,z,pg.F); assert not z['tr'] and not z['inert'] and not pg.F
                pg.locator('.hub').filter(has_text='Restaurants').first.click(); pg.wait_for_timeout(300); assert pg.locator('#rwin .sn').count()==2; b.close()
            # leeres Konto: die Hinweise „+ … eintragen“ dürfen nicht durch die geschlossene Tür scheinen (Bild mit und ohne Startseite gleich)
            OHNE=False; b,pg=seite(p,390,844,schritte=False,daten=[]); assert pg.locator('.hr-leer').count()>1; x=pg.screenshot(animations='disabled'); pg.evaluate("document.querySelector('.wrap').style.visibility='hidden'"); y=pg.screenshot(animations='disabled')
            d=ImageChops.difference(Image.open(io.BytesIO(x)).convert('L'),Image.open(io.BytesIO(y)).convert('L')).point(lambda v:255 if v>12 else 0).getbbox(); print('leeres Konto, durchscheinend:',d); assert d is None; b.close()
            b,pg=seite(p,390,844,schritte=False); pg.goto('http://test.local/index.html#reisen'); pg.reload(); pg.wait_for_timeout(1500); assert not zustand(pg)['intro'] and pg.locator('#twin').is_visible(); print('#reisen ok'); b.close()
