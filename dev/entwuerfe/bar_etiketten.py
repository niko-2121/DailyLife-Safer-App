# Etiketten (erfundene Namen) als Bilder
from PIL import Image, ImageDraw, ImageFont
F='forum.ttf'; J='jost400.ttf'
def e(n,t,u,bg,fg,w=720,h=420,rand=True,acc=None):
    i=Image.new('RGB',(w,h),bg); d=ImageDraw.Draw(i)
    if rand: d.rectangle((26,26,w-27,h-27),outline=fg,width=3); d.rectangle((36,36,w-37,h-37),outline=fg,width=1)
    f=ImageFont.truetype(F,int(h*.34)); b=d.textbbox((0,0),t,font=f)
    while b[2]-b[0]>w*.78: f=ImageFont.truetype(F,int(f.size*.94)); b=d.textbbox((0,0),t,font=f)
    d.text(((w-b[2]-b[0])/2,h*.27-b[1]*.5),t,font=f,fill=acc or fg); g=ImageFont.truetype(J,int(h*.085)); b=d.textbbox((0,0),u,font=g); d.text(((w-b[2])/2,h*.70),u,font=g,fill=fg); d.line((w*.40,h*.655,w*.60,h*.655),fill=acc or fg,width=3); i.save('l_'+n+'.png')
K=(232,222,200)
e('gin','Gin','WACHOLDER  ·  47 %',(238,233,220),(30,44,38)); e('rye','Rye','ACHT JAHRE IM FASS',(226,210,176),(64,30,14),acc=(120,40,18)); e('amaro','Amaro','BITTER  ·  KRÄUTER',(120,30,22),(238,214,160)); e('verm','Vermut','ROSSO  ·  TORINO',K,(70,24,20),acc=(140,36,26)); e('rum','Rum','DUNKEL  ·  GEREIFT',(28,32,30),(214,176,100)); e('mez','Mezcal','AGAVE  ·  RAUCH',(236,230,214),(36,36,34)); e('wein','Riserva','TOSKANA  ·  2019',(240,234,220),(60,20,24),540,640,acc=(128,28,36)); e('chart','Herbal','130 KRÄUTER',(226,222,190),(38,66,30))
