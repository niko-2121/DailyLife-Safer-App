# Gemeinsame Maße: wo steht was. Stellplatz: (Ding, x, y=Tiefe, z, Höhe in Punkten, Art)
H=1650
def X(p): return (p-195)/100
def Z(p): return -(p-H/2)/100
DI,UP,LE=80,28,-10
def lage(x,y,z):
    t=DI/(DI+y); return 195+100*(LE+(x-LE)*t), H/2-100*(UP+(z-UP)*t)
E1=dict(kleid=(20,132,370,352),home=(20,404,188,606),uhr=(202,404,370,606),parf=(20,658,370,806),acc=(20,858,188,1066),gesch=(202,858,370,1066),weit=(20,1118,370,1280))
E2=dict(kleid=(13,142,226,452),parf=(237,142,377,278),uhr=(237,318,377,452),home=(13,492,377,652),acc=(13,692,190,812),gesch=(200,692,377,812),weit=(13,852,377,990))
def dinge(E):
    D=[]
    if E==1:
        R=E1; x0,y0,x1,y1=R['kleid']; zr=Z(y1)+1.86
        for n,px,h,dz in (('ding2',0,0,0),): pass
        for n,px,h in (('ding3',76,86),('ding4',142,102),('ding1',208,85),('ding5',276,90),('ding6',332,120)): D.append((n,X(px),.55,zr-.135,h,'hang'))
        x0,y0,x1,y1=R['home']; f=Z(y1); D+=[('7',X(84),.50,f+.14,88,'steh'),('ding7',X(157),.36,f+.39,44,'steh')]
        x0,y0,x1,y1=R['uhr']; f=Z(y1); D+=[(n,X(px),.43,f+.12+dz,98,'lehn') for n,px,dz in (('24',241,.30),('26',288,.27),('25',335,.30))]
        x0,y0,x1,y1=R['parf']; f=Z(y1); D+=[(n,X(px),.42,f+.26,h,'glas') for n,px,h in (('20',72,86),('21',152,80),('22',235,86),('23',314,84))]
        x0,y0,x1,y1=R['acc']; f=Z(y1); D+=[('ding8',X(104),.40,f+.645,78,'steh'),('11',X(158),.38,f+.385,27,'steh')]
        x0,y0,x1,y1=R['weit']; f=Z(y1); D+=[('ps',X(66),.50,f+.20,100,'steh'),('27',X(238),.52,f+.30,100,'auto')]
    else:
        R=E2; x0,y0,x1,y1=R['kleid']; zr=Z(y1)+2.66
        for n,px,h in (('ding3',68,82),('ding4',112,106),('ding1',156,82),('ding6',197,140)): D.append((n,X(px),.42,zr-.135,h,'hang'))
        x0,y0,x1,y1=R['parf']; f=Z(y1); D+=[(n,X(px),.30,f+.12,h,'glas') for n,px,h in (('20',264,74),('21',310,68),('22',352,74))]
        x0,y0,x1,y1=R['uhr']; f=Z(y1); D+=[(n,X(px),.30,f+.14,86,'lehn') for n,px in (('24',266),('26',307),('25',349))]
        x0,y0,x1,y1=R['home']; f=Z(y1); D+=[('7',X(86),.36,f+.05,112,'steh'),('9',X(174),.40,f+.00,58,'steh'),('ding7',X(240),.36,f+.25,62,'steh'),('ding9',X(327),.36,f+.485,50,'steh')]
        x0,y0,x1,y1=R['acc']; f=Z(y1); D+=[('ding8',X(101),.34,f+.345,66,'steh'),('11',X(157),.34,f+.16,31,'steh')]
        x0,y0,x1,y1=R['weit']; f=Z(y1); D+=[('ps',X(54),.36,f+.02,102,'steh'),('27',X(236),.40,f+.14,98,'auto')]
    return D
