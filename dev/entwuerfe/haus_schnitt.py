"""Schneidet die gerenderten Streifen der Haus-Szene zu den Bildern der Startseite.
Aufruf: python3 haus_schnitt.py <Ordner mit kopf.png, wand.png, shopa.png ...> <Ziel bilder/haus>
Jeder Streifen ist 1170 px breit (3 px je Punkt); y0 = oberer Rand des Streifens in Punkten."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Q, Z = sys.argv[1], sys.argv[2]; os.makedirs(Z, exist_ok=True)

def lade(n):
    p = os.path.join(Q, n + '.png'); return Image.open(p).convert('RGB') if os.path.exists(p) else None
def feld(im, y0, x0, oben, x1, unten): return im.crop((x0*3, (oben-y0)*3, x1*3, (unten-y0)*3))
def boegen(gr, L):
    """Maske mit Rundbögen, L = Liste (x0, x1) in Punkten; vierfach überabgetastet"""
    k = 12; m = Image.new('L', (gr[0]*4, gr[1]*4), 0); d = ImageDraw.Draw(m)
    for a, b in L: a *= k; b *= k; r = (b-a)/2; d.ellipse((a, 0, b-1, 2*r), fill=255); d.rectangle((a, r, b-1, m.size[1]), fill=255)
    return m.resize(gr, Image.LANCZOS)
def sichern(im, n, q=88): im.save(os.path.join(Z, n + '.webp'), quality=q, method=6); print(n, im.size, os.path.getsize(os.path.join(Z, n + '.webp'))//1024, 'KB')

w = lade('wand')
if w:   # nahtlose Putzkachel 390 x 390 Punkte
    a = np.asarray(w.crop((0, 0, 1170, 1170))).astype(float); tief = np.asarray(Image.fromarray(a.astype('uint8')).filter(ImageFilter.GaussianBlur(120))).astype(float)
    a = a - tief + a.reshape(-1, 3).mean(0); r = 150
    for ax in (0, 1):
        b = np.roll(a, 585, ax); t = np.clip(np.abs(np.arange(1170) - 585) / r, 0, 1); t = t*t*(3-2*t); t = t[:, None, None] if ax == 0 else t[None, :, None]; a = b*t + a*(1-t)
    WAND = a.reshape(-1, 3).mean(0); print('Wandton', WAND.round()); sichern(Image.fromarray(a.clip(0, 255).astype('uint8')), 'wand', 93)
k = lade('kopf')
if k and w:
    A = np.asarray(k).astype(float); A += WAND - np.median(A.reshape(-1, 3), 0); k = Image.fromarray(A.clip(0, 255).astype('uint8'))
    im = feld(k, 50, 0, 117, 390, 221); n = np.asarray(im).astype(float); H, W = n.shape[:2]
    dist = np.abs(n - WAND).max(2); m = Image.fromarray(((dist > 9)*255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(7))
    al = np.asarray(m).astype(float); im.putalpha(Image.fromarray(np.clip(al*1.25, 0, 255).astype('uint8'))); sichern(im, 'kopf', 88)
    for name, cx in (('knopf', 292), ('knopf-messing', 346)):
        c = feld(k, 50, cx-26, 58, cx+34, 118); y, x = np.mgrid[0:180, 0:180]; d = np.hypot(x-78-6, y-78-6); d2 = np.hypot(x-78, y-78)
        al = np.maximum(np.clip((82-d)/9, 0, 1), np.clip((71-d2)/4, 0, 1)); c.putalpha(Image.fromarray((al*255).astype('uint8'))); sichern(c, name, 90)
for q, n in (('shopa', 'shop-a'), ('shopb', 'shop-b')):
    i = lade(q)
    if i: sichern(feld(i, 226, 20, 230, 370, 464), n)
i = lade('mitte')
if i:
    b = feld(i, 548, 20, 552, 188, 850); b.putalpha(boegen(b.size, [(0, 168)])); sichern(b, 'rest'); sichern(feld(i, 548, 202, 552, 370, 850), 'bar')
    b = feld(i, 548, 20, 940, 370, 1108); b.putalpha(boegen(b.size, [(60*q, 60*q+50) for q in range(6)])); sichern(b, 'wein')
i = lade('leer')
if i: b = feld(i, 548, 20, 552, 188, 850); b.putalpha(boegen(b.size, [(0, 168)])); sichern(b, 'leer')
for n in ('winter', 'see', 'meer', 'stadt', 'wander'):
    i = lade('z_' + n)
    if i: sichern(feld(i, 1196, 20, 1200, 370, 1402), n if n == 'wander' else 'reise-' + n)
i = lade('liste')
if i: sichern(feld(i, 1486, 20, 1490, 370, 1582), 'liste')
