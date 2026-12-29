# Jefes de tierra: el Rey Limo, el Shogun sin Rostro y Vhar, el dragón de la ciudadela.
from motor import *
import heroes as H, bestias as B
from heroes import po
from bestias import brillo, tentaculo
s=lambda f=0:math.sin(B.T*1.57+f)
def M(): import misticas; return misticas
def reyLimo():
    m=M(); F=B.FURIA; b=H.lienzo(270,226); g=random.Random(12); C,C2,HI,NU=('#2a8a72','#46c09a',(214,255,236),((20,120,90),(110,240,190))) if not F else ('#8a2a66','#c84a94',(255,220,240),((150,20,80),(255,110,160)))
    po(b,'todo',135,216); po(b,'torso',135,214); q=(0,.02,.04,.02)[B.T]
    X=lambda v:135+v*(1+q); Y=lambda v:214-v*(1-q*1.4)
    P=lambda L:[(X(a),Y(c)) for a,c in L]
    # charco y gotas
    b.part(b.blob(P([(-128,2),(-116,12),(-60,14),(0,16),(64,13),(118,12),(130,2),(100,-6),(0,-8),(-100,-6)])),C,8,1.4,4,sp=1,emi=.12)
    b.part(b.blob(P([(-112,6),(-116,48),(-104,96),(-74,134),(-30,154),(20,156),(70,138),(104,98),(116,48),(112,6),(50,-2),(-50,-2)])),C,54,2.4,7,sp=1,emi=.16,ol=.5)
    # lo que se ha tragado: un caballero, una puerta, un cofre
    def dentro(f): 
        A=b.al.copy(); E_=b.e.copy(); f(); z=np.abs(b.al-A).sum(2)>1; b.al[z]=b.al[z]*.5+hx(C2)*.42; b.e[z]=hx(C2)*.12; b.sp[z]=.5
    def cosas():
        m.calavera(b,X(-66),Y(70),1.5,'#e8e4d0'); m.huesito(b,X(-84),Y(34),34,.5,w=5); m.huesito(b,X(-46),Y(26),26,-.6,w=4.4); m.calavera(b,X(74),Y(30),1.2,'#e8e4d0',dirx=-1)
        b.part(b.poly([(X(56),Y(60)),(X(88),Y(66)),(X(92),Y(88)),(X(60),Y(84))]),'#8a5a34',4,1,3); b.part(b.line([(X(58),Y(74)),(X(90),Y(78))],3),'#d8a83c',1.4,sp=1); b.part(b.ell(X(75),Y(76),4,5),'#d8a83c',1.4,sp=1)
        b.part(b.poly([(X(-22),Y(30)),(X(-34),Y(96)),(X(-29),Y(103)),(X(-26),Y(97)),(X(-14),Y(32))]),'#c8d0e0',2,sp=1); b.part(b.line([(X(-28),Y(28)),(X(-8),Y(32))],5),'#d8a83c',2,sp=1); b.part(b.ell(X(94),Y(52),11,11),'#9aa6bd',5,sp=1); b.part(b.ell(X(94),Y(52),4,4),'#d8a83c',2,sp=1)
        for i in range(12): a=g.uniform(-90,90); b.part(b.ell(X(a),Y(g.uniform(10,40)),3.4,2.6),'#e8c040',1.4,sp=1)
    dentro(cosas)
    for r,c in((25,tuple(k*.7 for k in NU[0])),(20,NU[0]),(14,NU[1]),(7,(250,255,250))): brillo(b,b.ell(X(16),Y(48),r*(1+s()*.04),r),c)
    for i in range(6): a=i/6*math.tau+B.T*.2; brillo(b,b.line([(X(16)+14*math.cos(a),Y(48)+14*math.sin(a)),(X(16)+(28+i%2*5)*math.cos(a+.3),Y(48)+(28+i%2*5)*math.sin(a+.3))],3,1),NU[1],.8)
    for i in range(30): a,c=g.uniform(-94,94),g.uniform(10,128); r=g.uniform(1.4,5); (a/112)**2+(c/150)**2<.74 and (brillo(b,b.ell(X(a),Y(c+(i+B.T)%4*1.6),r,r),HI,.62),brillo(b,b.ell(X(a)+.6,Y(c+(i+B.T)%4*1.6)+.6,r*.6,r*.6),hx(C2),.9))
    # brillos
    for L in([(-92,92),(-76,122),(-44,143),(-10,150),(-26,141),(-56,124),(-78,100),(-86,86)],[(-104,40),(-102,62),(-97,74),(-97,56)],[(86,104),(96,84),(100,66),(94,88)]): brillo(b,b.blob(P(L)),HI)
    po(b,'cabeza',X(0),Y(100))
    for x,r in((-34,11),(20,11.6)):
        b.part(b.ell(X(x),Y(102),r,r*1.4),'#0b1a22',7,ol=1); brillo(b,b.ell(X(x)-3,Y(107),3.6,4.6),(255,255,255)); brillo(b,b.ell(X(x)+4,Y(95),2,2.4),NU[1])
        if F: brillo(b,b.ell(X(x),Y(101),r*.55,r*.85),(255,80,90)); brillo(b,b.ell(X(x),Y(101),2.2,r*.8),(60,6,20))
    if F: [b.part(b.line([(X(x),Y(y)),(X(x2),Y(y2))],7),C,3,1,2,ol=.7) for x,y,x2,y2 in((-52,126,-22,113),(38,127,8,114))]
    m2=b.part(b.blob(P([(-44,76),(-20,80),(6,80),(34,78),(26,60),(8,52),(-18,52),(-36,60)])),'#0b1a22',8,ol=1); [b.part(b.poly(P([(-36+i*11,79),(-28+i*11,79.6),(-32+i*11,70-(i%2)*4)])),HI,2) for i in range(6)]; brillo(b,b.blob(P([(-18,58),(-6,64),(10,62),(12,56),(-4,54)])),NU[1],.8)
    # corona
    b.part(b.blob(P([(-42,146),(-4,140),(36,146),(34,158),(-4,152),(-42,157)])),'#a87826',4,1,3,sp=1)
    b.part(b.poly(P([(-46,150),(-52,186),(-32,170),(-22,194),(-4,170),(14,195),(24,169),(46,185),(38,150),(-4,144)])),'#e6bd5c',5,1.4,3,sp=1); 
    for x,y in((-52,187),(-22,196),(14,197),(46,187)): b.part(b.ell(X(x),Y(y),4.4,4.4),'#d8443c' if x in(-22,14) else '#4aa0e0',2.4,sp=1,emi=.4)
    for x in(-32,-14,4,22): b.part(b.poly(P([(x-5,157),(x,164),(x+5,157),(x,150)])),('#d8443c','#4aa0e0')[(x//18)%2],2,sp=1,emi=.4)
    b.part(b.line(P([(-45,149),(-4,143),(38,149)]),4),'#8a6420',1.6,sp=1); b.F()
    # tentáculos que salen del cuerpo
    for pz,sd in(('brazoD',-1),('brazoI',1)):
        po(b,pz,X(sd*88),Y(80)); L=P([(sd*84,74),(sd*112,96+s(sd)*4),(sd*122,126),(sd*106,148+s(sd)*3)]); b.part(b.line(L,34,15),C,13,1.4,4,sp=1,emi=.18); b.part(b.ell(L[-1][0],L[-1][1],13,12),C2,9,1,3,sp=1,emi=.25); brillo(b,b.line(P([(sd*108-6,100),(sd*114-6,122)]),3.4,1.6),HI); brillo(b,b.ell(L[-1][0]-4,L[-1][1]-4,3,3),HI); b.F()
    b.F(); b.F(); return b
def shogun():
    m=M(); F=B.FURIA; b=H.lienzo(270,226); g=random.Random(4); R,R2,N,N2,O=('#a82c30','#701c26','#34303e','#211e2a','#d8a83c') if not F else ('#c83a2c','#7c2020','#2c2432','#181420','#ffb83c'); LU=(255,70,60) if not F else (255,170,60)
    po(b,'todo',135,216)
    po(b,'cola',150,80); [b.part(b.line([(168+i*14,150-i*4),(182+i*16,40-i*6)],3.4),'#5a3a2c',1.6) for i in(0,1)]
    for i in(0,1): b.part(b.blob([(184+i*16,42-i*6),(220+i*18,38-i*8+s(i)*4),(222+i*16,74-i*4+s(i+1)*4),(214+i*18,112-i*6+s(i)*5),(200+i*16,108),(181+i*15,92)]),(R2,R)[i],6,3,5,tex=.08); b.part(b.ell(200+i*18,62-i*5,10,10)&~b.ell(203+i*18,59-i*5,7,7),O,2,sp=.8)
    b.F()
    # capa y pierna de atrás
    b.part(b.blob([(92,90),(74,130),(60,178),(52,212),(80,206),(100,214),(130,206),(170,214),(196,204),(188,160),(176,96)]),R2,16,5,5,tex=.1); [b.part(b.line(L,2),'#4a121c',1.2,ol=1) for L in([(86,120),(74,170),(70,206)],[(176,120),(182,170),(180,206)])]
    for sd,p in((-1,'piernaA'),(1,'piernaB')):
        x=135+sd*30; po(b,p,x,150); b.part(b.blob([(x-20,146),(x+20,146),(x+26,186),(x+18,194),(x-18,194),(x-26,184)]),N,14,3,4,tex=.1); [b.part(b.line([(x+i*9,152),(x+i*11,190)],1.6),N2,1,ol=1) for i in(-1,0,1)]
        b.part(b.poly([(x-15,184),(x+15,184),(x+13,210),(x-13,210)]),R,7,1.4,3,sp=.6); [b.part(b.line([(x-14,188+i*7),(x+14,188+i*7)],1.8),O,1,sp=.8) for i in range(3)]; b.part(b.blob([(x-16+sd*4,204),(x+14+sd*4,204),(x+22+sd*6,216),(x-20+sd*4,216)]),N2,6,1.4,3,sp=.6); b.F()
    po(b,'torso',135,160)
    def laminas(x0,y0,x1,w0,w1,n,h,c,c2):   # escamas de armadura atadas con cordón
        for k in range(n):
            t=k/max(1,n-1); w=w0+(w1-w0)*t; cx=x0+(x1-x0)*t; y=y0+k*h; b.part(b.poly([(cx-w,y),(cx+w,y),(cx+w+1.5,y+h+2),(cx-w-1.5,y+h+2)]),(c,c2)[k%2],4,1,2,sp=.7,tex=.05)
            for i in range(int(w*2/8)): X=cx-w+5+i*8; b.part(b.line([(X,y+2),(X,y+h-1)],2.2),O if (i+k)%3 else '#e8e0d0',1,ol=.8)
    laminas(135,136,135,30,37,4,9,R,R2); laminas(103,138,95,17,20,4,9,R2,R); laminas(167,138,176,17,20,4,9,R2,R)
    b.part(b.blob([(92,84),(112,74),(158,74),(178,84),(174,116),(166,140),(135,146),(104,140),(96,116)]),N,20,2,4,sp=.6); 
    for y in(98,109,120,131): b.part(b.line([(99,y),(135,y+5),(171,y)],2.2),R,1.2,ol=.8)
    b.part(b.ell(135,108,15,15),O,5,1,3,sp=1); b.part(b.ell(135,108,11.4,11.4),R2,3); brillo(b,b.ell(135,108,8,8)&~b.ell(138,105,6,6),LU)
    b.part(b.line([(98,137),(135,143),(172,137)],8),'#e4dcc8',3,2,2); [b.part(b.blob([(128+i*10,142),(134+i*10,142),(136+i*12,162),(126+i*12,162)]),'#e4dcc8',2.4,1,2) for i in(0,1)]
    # cabeza: yelmo con cuernos y máscara
    po(b,'cabeza',135,76)
    b.part(b.blob([(98,72),(104,44),(135,34),(166,44),(172,72),(180,86),(158,82),(135,86),(112,82),(90,86)]),N2,9,1.6,3,sp=.5); [b.part(b.line([(97-i*2,70+i*5),(110,68+i*5)],2.4),R,1.2) for i in range(3)]; [b.part(b.line([(173+i*2,70+i*5),(160,68+i*5)],2.4),R,1.2) for i in range(3)]
    b.part(b.blob([(112,52),(135,46),(158,52),(159,70),(150,86),(135,92),(120,86),(111,70)]),'#8a1f22' if not F else '#d8402a',10,1.4,3,sp=.7)
    for sd in(-1,1):
        X=lambda v:135+sd*v; b.part(b.poly([(X(4),62),(X(19),55),(X(20),64),(X(8),68)]),'#14080c',1.4,ol=1); brillo(b,b.poly([(X(7),63.6),(X(17),59),(X(17),63.4),(X(9),66)]),LU); brillo(b,b.ell(X(12),62.8,1.7,1.7),(255,255,230)); b.part(b.line([(X(3),58),(X(20),50)],4.4),'#5a1218',2); b.part(b.line([(X(17),72),(X(12),80)],2),'#5a1218',1); b.part(b.poly([(X(8),80),(X(12),80),(X(11),67)]),'#f4ecd4',1.6)
    b.part(b.blob([(121,77),(135,73),(149,77),(145,86),(135,88),(125,86)]),'#1c0a10',3); [b.part(b.poly([(124+i*4.6,76.6),(128+i*4.6,76.4),(126+i*4.6,81)]),'#f4ecd4',1) for i in range(5)]; b.part(b.poly([(131,62),(139,62),(142,72),(128,72)]),'#a82c2c' if not F else '#f05a34',3); m.pelo(b,g,[(121,87),(135,93),(149,87)],'#d8d0c8',9,12,3)
    b.part(b.blob([(100,54),(108,32),(135,20),(162,32),(170,54),(135,46)]),N,12,1.4,3,sp=.8); [b.part(b.line([(135+i*4,22),(135+i*13,48-abs(i))],1.8),O,1,sp=.8) for i in(-2,-1,0,1,2)]; b.part(b.line([(98,54),(135,45),(172,54)],5),O,2.4,sp=1)
    for sd in(-1,1): X=lambda v:135+sd*v; b.part(b.line([(X(16),40),(X(40),20),(X(44),-6),(X(30),-22)],11,2.4),O,4,1,3,sp=1)
    b.part(b.ell(135,36,8,8),O,3,sp=1); b.part(b.ell(135,36,5,5),R,2,sp=1,emi=.3); b.F()
    # hombreras y brazos con dos espadas
    for sd,pz in((-1,'brazoD'),(1,'brazoI')):
        X=lambda v:135+sd*v; po(b,pz,X(46),92)
        fil=lambda a:[(X(x),y) for x,y in a]
        if sd<0:   # espada larga, por delante
            b.part(b.poly(fil([(76,146),(104,86),(126,26),(130,8),(134,30),(120,88),(86,150)])),'#dbe6f6',4,sp=1,ol=.5); b.part(b.line(fil([(82,144),(112,84),(129,24)]),2),'#8fa0c0',1,ol=1)
            if F: brillo(b,b.line(fil([(85,150),(120,90),(134,30)]),2.4),LU)
        else:
            b.part(b.poly(fil([(74,152),(106,112),(128,72),(134,60),(133,80),(114,118),(83,157)])),'#c8d4e8',4,sp=1,ol=.5); b.part(b.line(fil([(80,150),(110,114),(130,74)]),2),'#8090b0',1,ol=1)
            if F: brillo(b,b.line(fil([(83,157),(115,118),(134,78)]),2.4),LU)
        b.part(b.line(fil([(48,98),(66,118),(72,142)]),25,20),N,10,2,3); laminas(X(68),116,X(74),12,11,3,8,R,R2); b.part(b.ell(X(80),152,9,8),O,3,sp=1); b.part(b.line(fil([(82,148),(68,170)]),6.4),N2,2.6,sp=.4); [b.part(b.poly(fil([(76-i*4,155+i*6),(80-i*4,157+i*6),(76-i*4.4,160+i*6)])),'#e8e0d0',1) for i in range(2)]; b.part(b.ell(X(74),155,10,9),N2,5,1.4,2,sp=.4)
        b.part(b.blob(fil([(34,78),(52,68),(70,76),(76,94),(56,98),(38,94)])),N,9,1.4,3,sp=.7); laminas(X(58),86,X(68),20,22,4,8.4,R,R2); b.part(b.line(fil([(36,82),(54,72),(74,82)]),3.6),O,1.6,sp=1); b.F()
    b.F(); b.F(); return b
def dragon():
    m=M(); F=B.FURIA; b=H.lienzo(270,226); g=random.Random(7); C,C2,V,V2=('#4a4654','#2a2834','#8a5a48','#5c3a34') if not F else ('#5a2c30','#30161e','#d8743c','#8a3a24'); LU=(255,150,50) if not F else (255,220,110); CU='#d8c8a4'
    po(b,'todo',135,216)
    # alas
    for sd,pz in((-1,'brazoD'),(1,'brazoI')):
        X=lambda v:135+sd*v; po(b,pz,X(40),110); k=s()*4; top=[(X(66),46-k),(X(96),8-k*1.6)]; T_=[(X(134),40-k),(X(140),92),(X(122),136),(X(92),160),(X(56),158)]
        ml=[(X(34),112),top[0],top[1]]
        for i,t in enumerate(T_): ml.append(t); n=T_[i+1] if i<4 else (X(40),140); ml.append(((t[0]+n[0])/2-sd*12,(t[1]+n[1])/2-10))
        a=b.part(b.poly(ml),V2,9,4,6,tex=.12); v=(noise(b.h,b.w,20,31)>.05)&a; b.al[v]*=.82
        for t in T_: b.part(b.line([top[1],((top[1][0]+t[0])/2+sd*7,(top[1][1]+t[1])/2-4),t],6,2.4),C2,3,1,2); b.part(b.poly([(t[0]-3,t[1]-3),(t[0]+3,t[1]-3),(t[0]+sd*2,t[1]+8)]),CU,1.6)
        b.part(b.line([(X(34),118),top[0],top[1]],17,8),C,7,2.4,3,tex=.12); b.part(b.poly([(top[1][0]-5,top[1][1]+2),(top[1][0]+sd*4,top[1][1]-20),(top[1][0]+5,top[1][1]+2)]),CU,3); b.part(b.poly([(top[0][0]-4,top[0][1]-3),(top[0][0]-sd*6,top[0][1]-16),(top[0][0]+5,top[0][1]-4)]),CU,2.4); b.F()
    po(b,'cola',190,196); tentaculo(b,[(160,202),(206,210),(244,196),(254,168+s(1)*4),(240,150)],28,7,C2); [b.part(b.poly([(x-5,y+3),(x+3,y-13),(x+7,y+3)]),CU,2.4,.8,2) for x,y in((196,195),(214,196),(232,190),(246,176))]; b.part(b.poly([(240,156),(226,138),(240,142),(254,134),(249,152)]),CU,4); b.F()
    # cuerpo y patas
    po(b,'torso',135,206)
    b.part(b.blob([(84,214),(74,176),(84,132),(108,104),(162,104),(186,132),(196,176),(186,214),(135,220)]),C,32,5,4,tex=.14)
    b.part(b.blob([(104,214),(100,176),(110,136),(135,122),(160,136),(170,176),(166,214)]),V,16,1.6,3,tex=.08); [b.part(b.line([(103+abs(4-i),140+i*9),(135,146+i*9),(167-abs(4-i),140+i*9)],2.6),V2,1.4,ol=1) for i in range(8)]
    if F: [brillo(b,b.line([(112,144+i*18),(124,150+i*18),(135,148+i*18),(150,153+i*18),(160,146+i*18)],2.4),(255,190,70)) for i in range(4)]
    for i in range(46):   # escamas
        a=g.uniform(0,math.tau); x,y=135+54*math.cos(a)*g.uniform(.82,1),166+52*math.sin(a)*g.uniform(.6,1); q=b.line([(x-4,y),(x,y+3),(x+4,y)],1.2)&b.a; b.al[q]*=.6
    b.F()
    for sd,p in((-1,'piernaA'),(1,'piernaB')):
        X=lambda v:135+sd*v; po(b,p,X(52),176); b.part(b.blob([(X(38),150),(X(62),142),(X(82),160),(X(80),190),(X(60),200),(X(40),188)]),C,15,3.4,4,tex=.14); b.part(b.line([(X(62),186),(X(68),204)],24,18),C,9,2,3,tex=.12); b.part(b.blob([(X(48),202),(X(76),200),(X(90),214),(X(46),216)]),C2,6,1.6,3); [b.part(b.poly([(X(52+i*11),208),(X(60+i*11),207),(X(59+i*12),221)]),CU,2.4) for i in range(4)]; b.F()
    po(b,'torso',135,206); po(b,'cabeza',130,128)
    # cuello en S y cabeza
    b.part(b.line([(136,134),(146,106),(140,82),(124,66)],46,34),C,18,3.4,3,tex=.14); b.part(b.line([(126,138),(133,108),(126,88)],19,14),V,7,1,3); [b.part(b.line([(118,134-i*9),(127,137-i*9),(136,132-i*9)],2),V2,1,ol=1) for i in range(5)]
    for x,y in((166,118),(166,102),(160,86),(152,70)): b.part(b.poly([(x-7,y+6),(x+13,y-9),(x+2,y+8)]),CU,3,.8,2)
    for d,(x,y) in((0,(146,52)),(1,(126,44))): b.part(b.line([(x,y),(x+20,y-16),(x+44,y-24),(x+62,y-14-d*10)],12,2),CU,5,1.2,3,sp=.4); [b.part(b.line([(x+12+i*9,y-14-i*2.4),(x+15+i*9,y-6-i*3)],1.4),'#8a7a5c',.8,ol=1) for i in range(3)]
    b.part(b.blob([(96,48),(122,34),(146,40),(156,58),(150,78),(128,86),(104,80)]),C,16,3,3,tex=.13)
    b.part(b.blob([(116,74),(92,80),(66,88),(46,92),(48,99),(74,104),(104,100),(130,86)]),C2,7,2,3); m2=b.part(b.blob([(114,70),(84,74),(48,82),(50,92),(80,96),(112,90),(124,78)]),'#2c0c14',4,ol=1)
    k=1.25 if F else 1; [brillo(b,b.blob([(120-r*2.6,78-r*.3),(108-r*3.4,80),(112-r*2,86),(122,82)]),c,1) for r,c in((8*k,(150,40,16)),(5*k,LU),(2*k,(255,255,220)))]
    [b.part(b.poly([(54+i*10,92+i*.6),(60+i*10,92+i*.6),(56.5+i*10,80+i*.8)]),'#f4ecd4',1.8) for i in range(5)]
    b.part(b.blob([(104,46),(84,52),(60,62),(42,66),(37,76),(48,84),(78,79),(110,76),(120,60)]),C,11,2.4,3,tex=.13); [b.part(b.poly([(45+i*10.6,80-i*.8),(52+i*10.6,79-i*.8),(47+i*10.6,92-(i%2)*4)]),'#f4ecd4',1.8) for i in range(6)]
    b.part(b.ell(47,69,3.4,2.4),'#120a10',1.4,ol=1); b.part(b.poly([(40,66),(46,52),(54,63)]),CU,2.4); [b.part(b.poly([(62+i*13,60-i*4),(72+i*13,46-i*4),(74+i*13,57-i*4)]),CU,2.4,.8,2) for i in range(3)]
    b.part(b.line([(82,52),(104,48),(122,54)],7),C2,3,1.4,2); m.ojo(b,103,57,5,LU); b.px([(103,y) for y in range(53,62)],'#2a0808'); b.px([(102,y) for y in range(55,60)],'#2a0808')
    [b.part(b.poly([(134+i*7,74+i*3),(152+i*9,84+i*8),(138+i*6,82+i*3)]),CU,2.4,.8,2) for i in range(3)]
    for i in range(3): x,y=40-i*5,70-i*6+s(i)*2; brillo(b,b.ell(x,y,2.2-i*.5,2.2-i*.5),LU)
    b.F(); b.F(); b.F(); return b
G=lambda f,w,E,luz,luz2:(lambda:B.grande(f,w,E,0,luz),lambda:B.grande(f,w,E,1,luz2))
TODO={}
for n,(a,c) in {'reyLimo':G(reyLimo,226,.98,(150,150,60,150,(.1,.5,.36)),(150,150,60,150,(.6,.12,.36))),'shogun':G(shogun,220,.92,(250,60,60,220,(.45,.14,.1)),(250,60,60,240,(.8,.3,.1))),'dragon':G(dragon,222,.98,(70,90,60,140,(.7,.32,.1)),(90,120,60,200,(.95,.42,.12)))}.items(): TODO[n]=a; TODO[n+'2']=c
