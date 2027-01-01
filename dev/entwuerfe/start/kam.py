# gemeinsame Kamera-Rechnung (Blender und Zusammensetzen)
import math, json
B,Hh=390,844
def glatt(t): t=max(0,min(1,t)); return t*t*t*(t*(6*t-15)+10)
def sanft(t): t=max(0,min(1,t)); return t*t*(3-2*t)
class Tuer:
    FPS=30; N=84; LENS=30; SB=1.90; DICK=.30; SEITE=2.40; SH=SB*Hh/B; SZ=SH/2-.12; DEND=SH*LENS/24
    @classmethod
    def kam(k,t):
        y0=-9.1; y1=k.SEITE-k.DEND; e=glatt((t-.16)/.84)
        return y0+(y1-y0)*e, 1.75+(k.SZ-1.75)*glatt((t-.25)/.75), .10*(1-glatt((t-.16)/.7))
    @classmethod
    def auf(k,t): return glatt((t-.15)/.55)
    @classmethod
    def dreh(k,t): return glatt(t/.17)
def punkt(k,t,x,y,z): # Welt -> Bild in Punkten (390 x 844)
    cy,cz,sh=k.kam(t); d=y-cy; s=k.LENS/24*Hh/d; return B/2+x*s, Hh/2-(z-cz)*s+sh*Hh, s
