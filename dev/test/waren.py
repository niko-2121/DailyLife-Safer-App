# Erfundene Shopping-Artikel für die Tests (gezeichnete Formen mit durchsichtigem Hintergrund)
import base64, io
from PIL import Image, ImageDraw
def bild(art, farbe):
    i = Image.new('RGBA', (240, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(i)
    if art == 'shirt': d.polygon([(70, 20), (170, 20), (235, 90), (200, 120), (180, 100), (180, 280), (60, 280), (60, 100), (40, 120), (5, 90)], fill=farbe)
    elif art == 'hose': d.polygon([(70, 5), (170, 5), (185, 295), (130, 295), (120, 90), (110, 295), (55, 295)], fill=farbe)
    elif art == 'flakon': d.rectangle((95, 10, 145, 60), fill=(30, 30, 30, 255)); d.rounded_rectangle((60, 70, 180, 290), 18, fill=farbe)
    elif art == 'uhr': d.rectangle((92, 0, 148, 300), fill=(50, 35, 25, 255)); d.ellipse((50, 80, 190, 220), fill=farbe); d.ellipse((66, 96, 174, 204), fill=(245, 245, 240, 255))
    else: d.rounded_rectangle((20, 90, 220, 280), 20, fill=farbe)
    b = io.BytesIO(); i.save(b, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
L = [('Como Trainingsshirt', 'Kleidung', 'shirt', 'https://www.zalando.ch/como-shirt.html', 60, 'EUR'), ('Harrington Jacke', 'Kleidung', 'shirt', 'https://www.reiss.com/de/x', 255, 'EUR'), ('Leinenhose', 'Kleidung', 'hose', 'https://www.arket.com/x', 89.5, 'EUR'), ('Sneaker weiss', 'Kleidung', 'kasten', 'https://www.unbekannter-laden.ch/p/1', 120, 'CHF'),
     ('Duft Eins', 'Parfüme', 'flakon', 'https://eu.louisvuitton.com/x', 300, 'EUR'), ('Duft Zwei', 'Parfüme', 'flakon', 'https://www.sephora.de/brand/diptyque/p1', 135, 'CHF'),
     ('Uhr Eins', 'Uhren', 'uhr', 'https://www.cartier.com/x', 2000, 'CHF'), ('Franck Muller Galet', 'Uhren', 'uhr', 'https://www.ebay.ch/itm/1', 7000, 'CHF'), ('Uhr Drei', 'Uhren', 'uhr', 'https://www.jaeger-lecoultre.com/x', 6700, 'CHF'), ('Uhr Vier', 'Uhren', 'uhr', 'https://amzn.eu/d/1', None, None),
     ('Vase', 'Home', 'kasten', 'https://www.oyoylivingdesign.com/x', 45, 'EUR'), ('Kerze', 'Geschenke', 'flakon', 'https://www.zara.com/x', 20, 'EUR'), ('Buch', 'Weiteres', 'kasten', 'https://www.orellfuessli.ch/x', 30, 'CHF')]
MARKE = {'Como Trainingsshirt': 'Como60 €', 'Harrington Jacke': 'Reiss255 €', 'Leinenhose': 'Arket89.50 €', 'Sneaker weiss': 'Unbekannter LadenCHF 120'}
def artikel():
    o = {}
    for n, (t, c, a, u, p, w) in enumerate(L):
        o['w%d' % n] = dict(title=t, category=c, url=u, img=bild(a, ((n * 47) % 200 + 30, (n * 83) % 180 + 30, (n * 31) % 160 + 60, 255)), w=240, h=300, createdAt=900 - n)
        if p is not None: o['w%d' % n].update(price=p, currency=w)
    o['w0'].update(fav=True, favAt=1); o['alt'] = dict(o['w10'], title='Alte Lampe', bought=True, boughtAt=1790000000000)
    return o
def pruefen(pg, bild):
    """Übersicht, Kategorie mit Marke und Preis, Uhrenbox, Gekauft"""
    pg.locator('.hub[data-hub=shop]').click(); pg.wait_for_timeout(900); pg.screenshot(path=bild % 'shop')
    assert pg.evaluate("Array.from(document.querySelectorAll('#shelf .sf')).map(e=>e.dataset.cat+':'+e.dataset.form).join()") == 'Kleidung:hoch,Parfüme:klein,Uhren:klein,Home:breit,Geschenke:breit,Weiteres:breit'
    assert pg.evaluate("Array.from(document.querySelectorAll('#swin img')).every(i=>i.naturalWidth>0)"), 'Bild im Schrank fehlt'
    pg.locator('#shelf .sf[data-cat=Kleidung]').click(); pg.wait_for_timeout(900); pg.screenshot(path=bild % 'shop_auf')
    assert pg.evaluate("Object.fromEntries(Array.from(document.querySelectorAll('#winGrid .ware')).map(e=>[e.querySelector('.w-n').textContent,(e.querySelector('.w-m')||{}).textContent]))") == MARKE
    if pg.locator('#winEdit').is_visible():
        pg.locator('#winEdit').click(); pg.locator('#winGrid .pen').nth(3).click(); pg.locator('#edBrand').fill('Mein Laden'); pg.locator('#edSave').click(); pg.wait_for_timeout(400); pg.locator('#winEdit').click()
        assert 'Mein Laden' in pg.locator('#winGrid .ware').nth(3).text_content()
        pg.locator('#winGrid .buy-chk').nth(3).click(); pg.wait_for_timeout(1100); assert pg.locator('#winGrid .ware').count() == 3 and '1 im Archiv' in pg.locator('#winArch').text_content()
        pg.locator('#winArch .lade').click(); pg.wait_for_timeout(300); pg.screenshot(path=bild % 'shop_arch'); pg.locator('#arList .sw-b', has_text='Zurücklegen').click(); pg.wait_for_timeout(300); pg.locator('#arClose').click(); assert pg.locator('#winGrid .ware').count() == 4
    pg.locator('#winBack').click(); pg.locator('#shelf .sf[data-cat=Uhren]').click(); pg.wait_for_timeout(900); pg.screenshot(path=bild % 'uhren')
    assert pg.locator('#winGrid .kasten').count() == 2
    pg.locator('#winGrid .uh').nth(1).click(); pg.wait_for_timeout(1200); pg.screenshot(path=bild % 'uhr_auf')
    assert pg.locator('#uaInfo').text_content().replace('’', "'") == "Franck Muller · CHF 7'000"; assert pg.locator('#uaK .uh-i').evaluate('e=>e.naturalWidth>0')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1000); assert pg.locator('#uhrAuf').is_hidden() and pg.locator('#win').is_visible()
    pg.locator('#winClose').click(); pg.wait_for_timeout(200); assert pg.locator('#swin').is_hidden() and pg.evaluate('document.body.style.overflow') == ''
def geteilt(pg, bild):
    """Ansicht einer geteilten Shopping-Liste: nur schauen"""
    if pg.locator('#swin').is_hidden(): pg.locator('.hub[data-hub=shop]').click(); pg.wait_for_timeout(600)
    pg.locator('#shelf .sf[data-cat=Kleidung]').click(); pg.wait_for_timeout(800); pg.screenshot(path=bild % 'shop_geteilt')
    assert pg.locator('#winGrid .ware').count() == 4 and pg.locator('.buy-chk, .lade, #winEdit:visible, #winAdd:visible, #swAdd:visible').count() == 0
    pg.locator('#winBack').click(); pg.locator('#shelf .sf[data-cat=Uhren]').click(); pg.wait_for_timeout(500); pg.locator('#winGrid .uh').first.click(); pg.wait_for_timeout(1100)
    assert pg.locator('#uaBtns .sw-b').all_text_contents() == ['Zur Webseite']
