"""Reisen-Fenster: Gesamtübersicht (Tageskreise), Wischansicht, Liste. Nur erfundene Daten."""
from playwright.sync_api import sync_playwright
import datetime as dt, os
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
full='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>'+open(D+'test/mock2.js').read()+open(D+'schweberegal.html',encoding='utf8').read()+'</body></html>'
tag=lambda n:(dt.date.today()+dt.timedelta(n)).isoformat()
FOTO="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='90'><rect width='120' height='90' fill='teal'/></svg>"
seed={'trips/jetzt':dict(name='Berlin',**{'from':tag(-1)},to=tag(3),booked='all'),'trips/foto':dict(name='Como',**{'from':tag(30)},to=tag(32),booked='hotel',stay='Hotel am See',stayCost='180',hotelImg=FOTO,mit='Eva'),
 'trips/plan':dict(name='Valencia',**{'from':tag(90)},to=tag(93),booked='none',transport='Flug · Swiss',transportCost='CHF 300',stayCost='CHF 260',outTime='12:10'),'trips/wunsch':dict(name='Lissabon',**{'from':tag(120)},to=tag(122),wish=True),
 'trips/ohne':dict(name='Oslo',wish=True),'trips/alt':dict(name='Prag',**{'from':tag(-20)},to=tag(-18),booked='all')}
for i,k in enumerate(seed): seed[k].update(createdAt=i,svg='')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_context(viewport={'width':390,'height':797},has_touch=True).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('**/*',lambda r: r.fulfill(body=full,content_type='text/html') if r.request.url.endswith('/index.html') else r.abort())
    pg.goto('http://test.local/index.html'); pg.evaluate("s=>{sessionStorage.setItem('mockdb',JSON.stringify(s));localStorage.clear()}",seed); pg.reload(); pg.wait_for_timeout(1500); pg.evaluate('window.dlsSkipIntro&&window.dlsSkipIntro()')
    pg.locator('.hub[data-hub=trips]').click(); pg.wait_for_timeout(900); pg.screenshot(path=D+'build/r_alle.png')
    name=lambda:pg.evaluate("[...document.querySelectorAll('.tk-re')].filter(e=>e.getAttribute('aria-hidden')==='false').map(e=>e.querySelector('h3').textContent).join()")
    assert pg.locator('.tk-row b').all_inner_texts()==['Berlin','Como','Valencia','Lissabon'], 'nur datierte, nicht vergangene Reisen'
    assert pg.locator('.tk-ph').count()==1 and pg.locator('.tk-st').count()==4
    assert pg.locator('.tk-row >> nth=1').inner_text().endswith('mit Eva')
    pg.tap('.tk-row >> nth=1'); pg.wait_for_timeout(900); assert name()=='Como'; pg.screenshot(path=D+'build/r_eine.png')
    pg.mouse.move(300,400); pg.mouse.down(); pg.mouse.move(130,400,steps=8); pg.mouse.up(); pg.wait_for_timeout(900); assert name()=='Valencia', name()
    assert 'CHF 560' in pg.locator('.tk-re[aria-hidden=false]').inner_text()
    pg.tap('.tk-go'); pg.wait_for_timeout(500); assert pg.inner_text('#tdName').strip()=='Valencia'; pg.keyboard.press('Escape')
    pg.tap('.tk-zu'); pg.wait_for_timeout(800); assert name()==''
    pg.tap('#twTabs [data-v=liste]'); pg.wait_for_timeout(300); assert pg.locator('#twGrid .tcard').count()==4 and pg.locator('#wishRow .wsk').count()==2
    print('Reisen ok', errs); assert not errs; b.close()
