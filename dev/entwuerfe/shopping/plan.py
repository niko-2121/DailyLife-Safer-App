# Maße der Ankleide: Seiten zum Rendern, Kamera und lage() = Punkt im Raum -> Punkt auf der Seite
H=1650; DI,UP,LE=80,28,-10
def X(p): return (p-195)/100
def Z(p): return -(p-H/2)/100
def lage(x,y,z):
    t=DI/(DI+y); return 195+100*(LE+(x-LE)*t), H/2-100*(UP+(z-UP)*t)
SEITEN=dict(
 a={'kleid-hoch':(13,142,226,452),'parf-klein':(237,142,377,278),'uhr-klein':(237,318,377,452),'parf-halb':(13,500,190,620),'uhr-halb':(200,500,377,620),'acc-halb':(13,670,190,790),'gesch-halb':(200,670,377,790),'weit-halb':(13,840,190,960),'acc-klein':(237,840,377,976)},
 b={'gesch-klein':(13,142,153,278),'weit-klein':(237,142,377,278),'kleid-breit':(13,326,377,536),'parf-breit':(13,584,377,736),'uhr-breit':(13,784,377,936),'home-breit':(13,984,377,1144)},
 c={'acc-breit':(13,142,377,294),'gesch-breit':(13,342,377,494),'weit-breit':(13,542,377,694),'parf-reihe':(13,742,377,932),'home-reihe':(13,980,377,1170)},
 d={'acc-reihe':(13,142,377,332),'gesch-reihe':(13,380,377,570),'weit-reihe':(13,618,377,808)})
LADE=(13,800,377,852); BOX=(13,760,377,1010); DECKEL=650; KISSEN=(145,700,245,920)
