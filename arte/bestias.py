# Criaturas del mar para la expedición.
#   python3 bestias.py [nombre]  ->  ../cliente/src/arte/*.png
from motor import *
import heroes as H
from heroes import po
from sprites import cuadro, hoja
import sprites as SP
FRIA=dict(amb=(.40,.47,.62),key=((-.45,-.8,.65),(.62,.72,.80)))
T=0
def brillo(b,m,c,k=1.): b.a|=m; b.al[m]=c; b.e[m]=np.array(c)*k
def ojo(b,x,y,r,c=(150,255,226)):
    brillo(b,b.ell(x,y,r+1,r+1),(18,40,46),.4); brillo(b,b.ell(x,y,r,r),c); brillo(b,b.ell(x,y,r*.45,r*.45),(245,255,250))
def percebe(b,x,y,r,s=0):
    g=random.Random(s); b.part(b.blob([(x-r,y+r*.7),(x-r*.6,y-r*.6),(x+r*.6,y-r*.6),(x+r,y+r*.7)]),g.choice(('#cfd2c4','#b9c0b4','#ddd6c0')),r*.6,1,2,tex=.15); m=b.ell(x,y-r*.5,r*.42,r*.3); b.al[m]=(34,30,40)
def alga(b,P,w=2.4,c='#3f6f4c'): b.part(b.line(P,w,w*.5),c,1.4,.6,2,ol=.6)
def tentaculo(b,P,w,w2,c,vent=None):
    m=b.part(b.line(P,w,w2),c,w*.5,1,3,tex=.1)
    if vent:
        Q=spline(P,False,6)
        for i in range(2,len(Q)-1,3):
            t=i/len(Q); r=(w+(w2-w)*t)*.17
            if r>.6: b.part(b.ell(Q[i][0],Q[i][1]+r,r*1.3,r)&m,vent,1,ol=.7)
# ---------- ahogado: marinero hundido ----------
def ahogado():
    b=H.lienzo(84,88); SK,SK2,TE='#6f9a94','#4f7672','#3b4256'; po(b,'todo',40,82)
    po(b,'brazo2',30,40); b.part(b.line([(30,40),(21,50),(16,62)],8,6),SK2,4,1,2); [b.part(b.line([(15,62),(11+i*4,71+(i%2))],2.6,1.2),SK2,1.2) for i in range(3)]; b.F()
    po(b,'piernaA',35,60); b.part(b.line([(35,58),(30,69),(27,79)],9,6),TE,4,1.4,2); b.part(b.blob([(22,77),(31,76),(33,82),(20,83)]),SK2,2); b.F()
    po(b,'piernaB',46,60); b.part(b.line([(46,58),(51,69),(50,79)],9,6),TE,4,1.4,2); b.part(b.blob([(46,77),(54,76),(61,81),(46,83)]),SK,2); b.part(b.line([(47,70),(54,69)],2),'#8d6b3f',1); b.F()
    po(b,'torso',40,60)
    b.part(b.blob([(27,38),(38,31),(52,34),(57,44),(52,60),(48,68),(43,61),(37,69),(32,61),(28,54)]),TE,8,2.4,3,tex=.12)
    b.part(b.blob([(37,36),(49,37),(49,56),(41,57)]),SK,5,1,2)
    for y in(43,47,51): b.part(b.line([(38,y),(43,y+1.6),(48,y)],1.1),SK2,1,ol=1)
    b.part(b.line([(29,56),(41,60),(53,56)],3),'#8d6b3f',1.4,sp=.4); b.part(b.ell(42,59.5,2.6,2.6),'#c9a24a',1.4,sp=1)
    alga(b,[(29,39),(40,46),(50,54),(52,64)],3); alga(b,[(33,58),(31,68),(34,75)],2.2,'#2f5a44')
    for x,y,r,s in((29,40,4,1),(34,35,3,2),(54,42,3,3)): percebe(b,x,y,r,s)
    po(b,'cabeza',45,33)
    b.part(b.blob([(36,18),(45,12),(56,16),(59,26),(55,35),(47,37),(39,33)]),SK,8,1,2)
    b.part(b.blob([(46,30),(57,28),(56,37),(50,39)]),'#1b2a30',2); [b.part(b.poly([(47+i*3,29.5),(49.4+i*3,29.3),(48.4+i*3,33)]),'#d8dcc4',.8) for i in range(3)]
    ojo(b,48,23.5,2.6); ojo(b,55.5,22.5,2)
    for P in([(37,17),(34,27),(33,38)],[(41,14),(38,24),(38,34)],[(46,12),(42,18),(41,26)]): alga(b,P,3,'#2f5a44')
    b.part(b.blob([(33,18),(38,8),(50,6),(58,14),(60,18),(46,15)]),'#2b3145',5,1.6,3); b.part(b.line([(33,18),(46,14),(61,18)],2.2),'#8d6b3f',1); percebe(b,40,10,3,5)
    b.F()
    po(b,'brazo',50,40); b.part(b.line([(51,40),(61,48),(68,58)],9,7),SK,4.5,1,2); b.part(b.blob([(46,37),(56,36),(59,45),(50,47)]),TE,4,2,2); percebe(b,55,39,3,8)
    [b.part(b.line([(68,58),(74+i*1.5,59+i*4.5)],3,1),'#d8dcc4' if i else SK,1.2) for i in range(4)]
    b.F(); b.F(); b.F(); return b
# ---------- medusa ----------
def medusa():
    b=H.lienzo(60,66); po(b,'todo',30,30); s=lambda f:math.sin(T*1.57+f)
    for i in range(6): x=17+i*5.2; tentaculo(b,[(x,28),(x+s(i)*4,40),(x-s(i+1)*4,50),(x+s(i*2)*5,61)],2.6,1,('#7a4fb0','#a86ad8')[i%2])
    for i in range(3): x=23+i*7; b.part(b.line([(x,28),(x+s(i)*3,38),(x-s(i)*2,47)],5,2),'#f2a8e0',2,1.4,2,emi=.35)
    w=20+s(0)*1.2; b.part(b.blob([(30-w,30),(30-w*.9,16),(30-w*.4,6),(30+w*.4,6),(30+w*.9,16),(30+w,30),(30+w*.5,33),(30,31),(30-w*.5,33)]),'#8a5ac8',11,1,3,sp=.7,emi=.22)
    b.part(b.blob([(20,14),(27,9),(35,9),(41,15),(38,24),(30,26),(22,24)]),'#c98cf0',8,.6,3,sp=.6,emi=.4)
    for i in range(7): x=30-w+3+i*(w*2-6)/6; brillo(b,b.ell(x,30+(i%2),1.7,1.7),(150,240,255))
    brillo(b,b.ell(30,18,5+s(1)*.6,5+s(1)*.6),(120,220,255)); brillo(b,b.ell(30,18,2.6,2.6),(240,255,255)); b.px([(22,11),(23,10),(24,9),(21,12)],'#ffffff',1)
    b.F(); return b
# ---------- cangrejo acorazado ----------
def pinza(b,x,y,k,c,c2,ab=0,dirx=1):
    X=lambda v:x+v*dirx*k
    b.part(b.blob([(X(-7),y+1*k),(X(-3),y-9*k),(X(7),y-13*k-ab),(X(15),y-10*k-ab),(X(8),y-5*k),(X(5),y+2*k),(X(-1),y+7*k)]),c,6*k,1.6,3,tex=.1)
    b.part(b.blob([(X(3),y+4*k),(X(8),y-2*k+ab*.4),(X(16),y-5*k+ab),(X(15),y+3*k+ab),(X(7),y+9*k)]),c2,4*k,1.2,3)
    for i in range(3 if k<2 else 0): b.part(b.poly([(X(7+i*2.6),y-5.6*k-i*.8*k-ab*.5),(X(9.4+i*2.6),y-6*k-i*.8*k-ab*.5),(X(8.2+i*2.6),y-2.8*k-i*.8*k-ab*.5)]),'#efe2c8',.8)
def cangrejo():
    b=H.lienzo(92,66); C,C2='#a8483c','#7c2f30'; po(b,'todo',46,60)
    for sd,p in((-1,'piernaA'),(1,'piernaB')):
        po(b,p,46,46)
        for i in range(3): x=46+sd*(14+i*4); b.part(b.line([(x,46),(x+sd*(9+i*2),40+i*4),(x+sd*(13+i),60-i)],5,2),(C2,C)[sd>0],2.4,1,2)
        b.F()
    po(b,'brazo2',28,40); b.part(b.line([(30,42),(20,38),(15,34)],7,6),C2,3); pinza(b,13,30,.85,C2,'#8f3a38',dirx=-1); b.F()
    po(b,'torso',46,56)
    b.part(b.blob([(22,44),(26,32),(38,24),(54,24),(66,32),(70,44),(62,54),(46,57),(30,54)]),C,12,3,3,tex=.12)
    for P in([(29,36),(46,29),(63,36)],[(26,44),(46,38),(66,44)]): b.part(b.line(P,1.6),C2,1,ol=1)
    for i in range(7): x=26+i*6.6; b.part(b.poly([(x-2.6,34-abs(3-i)*-1.4-8),(x,22-abs(3-i)*-2.2-3),(x+2.6,34-abs(3-i)*-1.4-8)]),'#d9a88a',2)
    for x,y,r,s in((34,34,4.4,1),(41,31,3.4,2),(58,34,4,3),(52,29,3,4),(62,41,3,6)): percebe(b,x,y,r,s)
    alga(b,[(30,33),(26,42),(28,52)],2.6); alga(b,[(47,27),(50,36),(47,44)],2.4,'#2f5a44')
    b.part(b.blob([(34,46),(58,46),(56,54),(46,57),(36,54)]),'#5a2226',3); [b.part(b.line([(39+i*5,48),(38+i*5.2,54)],1.6),'#d9a88a',.8) for i in range(4)]
    for x in(41,55): b.part(b.line([(x,44),(x+1.5,36)],3),C2,1.4); ojo(b,x+1.5,35,2.8,(255,214,96))
    po(b,'brazo',64,42); b.part(b.line([(64,44),(74,42),(77,36)],8,7),C,3.6,1,2); pinza(b,76,31,1.12,C,'#c25a44'); b.F()
    b.F(); b.F(); return b
# ---------- farolero ----------
def farolero():
    b=H.lienzo(84,100); MA,MA2='#3a4668','#26304c'; po(b,'todo',40,94)
    po(b,'capa',38,40); b.part(b.blob([(28,38),(20,58),(14,78),(10,92),(20,89),(28,95),(38,90),(48,95),(57,89),(54,68),(48,40)]),MA,9,3,4,ao=1,tex=.1)
    for P in([(26,50),(20,72),(17,88)],[(35,54),(34,74),(31,90)],[(44,54),(48,72),(49,90)]): b.part(b.line(P,1.6),MA2,1,ol=1)
    for i in range(5): alga(b,[(16+i*8,86),(15+i*8,93),(17+i*8,98)],2,'#2f5a44')
    b.F(); po(b,'torso',40,60)
    b.part(b.blob([(26,44),(36,36),(50,38),(55,50),(50,62),(36,63),(28,56)]),MA,8,2,3); b.part(b.line([(27,57),(40,61),(53,56)],3),'#8d6b3f',1.4); [b.part(b.ell(x,63+i%2*2,2.2,2.6),'#c9a24a',1.2,sp=1) for i,x in enumerate((33,39,46))]
    po(b,'cabeza',42,38); b.part(b.blob([(28,40),(26,24),(34,10),(46,6),(57,16),(59,30),(54,40),(42,44)]),MA,9,2,3); b.part(b.blob([(37,36),(36,24),(43,15),(53,18),(56,29),(52,38),(44,41)]),'#0e1220',5)
    ojo(b,45,27,2.6,(130,230,255)); ojo(b,52.5,26.5,2.1,(130,230,255)); [b.part(b.line([(43+i*3.4,35),(42+i*4,44+i%2*3)],2.6,1),'#7d9a9c',1) for i in range(4)]
    percebe(b,33,18,3.6,3); percebe(b,38,11,2.8,4); b.F()
    po(b,'brazo',50,46); b.part(b.line([(66,96),(65,60),(66,30),(70,14)],3.6),'#6b5138',2,.8,2); b.part(b.line([(70,14),(76,10),(80,16)],2.6),'#6b5138',1.3)
    b.part(b.blob([(47,44),(57,46),(66,52),(66,60),(56,59),(46,54)]),MA,5,1.6,3); b.part(b.ell(66,56,4,3.6),'#7d9a9c',2)
    y=17+math.sin(T*1.57)*.8; b.part(b.line([(80,y),(80,y+3)],1.4),'#c9a24a',1); b.part(b.poly([(74,y+3),(86,y+3),(84,y+7),(76,y+7)]),'#c9a24a',1.6,sp=1); b.part(b.poly([(75,y+7),(85,y+7),(86,y+20),(74,y+20)]),'#2a5a78',3)
    for r,c in((5.4,(60,170,220)),(3.8,(130,230,255)),(2,(240,255,255))): brillo(b,b.ell(80,y+13.5,r*.8,r),c)
    [b.part(b.line([(x,y+7),(x,y+20)],1.2),'#c9a24a',1,sp=1) for x in(75,85)]; b.part(b.poly([(73,y+20),(87,y+20),(85,y+23),(75,y+23)]),'#c9a24a',1.4,sp=1)
    b.F(); b.F(); b.F(); return b
# ---------- jefe: Rompequillas, un cangrejo con un barco encima ----------
FURIA=0
def rompequillas():
    b=H.lienzo(270,222); C,C2,C3=('#9a3f3a','#6b2830','#c0604a') if not FURIA else ('#c23a2c','#7c2028','#f07a48'); po(b,'todo',135,214)
    for sd,p in((-1,'piernaA'),(1,'piernaB')):
        po(b,p,135,160)
        for i in range(4):
            x=135+sd*(34+i*9); P=[(x,158),(x+sd*(24+i*7),134+i*13),(x+sd*(34+i*4),212-i*3)]
            b.part(b.line(P[:2],16,12),(C2,C)[sd>0],6,2,3,tex=.12); b.part(b.line(P[1:],12,4),(C2,C)[sd>0],5,2,3,tex=.12); b.part(b.ell(*P[1],7,7),C3,4,1.6,3); percebe(b,P[1][0],P[1][1]-4,3.4,i)
        b.F()
    po(b,'brazoD',88,132); b.part(b.line([(92,140),(62,132),(46,108)],22,18),C2,9,2.4,3,tex=.12); b.part(b.ell(60,130,11,11),C,6,2,3); pinza(b,44,92,2.5,C2,C,2,-1); [percebe(b,x,y,r,s) for x,y,r,s in((38,96,5,1),(50,84,4,2))]; b.F()
    po(b,'torso',135,190)
    # el barco clavado en el caparazón
    M,M2='#7a5638','#54392a'
    b.part(b.line([(150,96),(158,40),(162,6)],7,4),M,3,1,2); b.part(b.line([(130,36),(192,26)],4.4,3),M,2,1,2)
    b.part(b.blob([(133,38),(160,33),(190,28),(186,44),(192,60),(178,56),(172,70),(160,60),(146,68),(140,54)]),'#b9b39c' if not FURIA else '#d8a88c',7,3.4,5,tex=.1); m=b.blob([(158,42),(168,40),(170,52),(160,54)]); b.part(m,'#3a3448',2)
    b.part(b.poly([(84,96),(78,66),(96,70),(150,74),(204,60),(214,56),(206,100),(188,116),(100,116)]),M,10,2,4,tex=.14)
    for k in range(4): b.part(b.line([(82,76+k*10),(146,84+k*9),(210,68+k*11)],1.6),M2,1,ol=1)
    for x,y in((104,90),(126,93),(150,93),(174,89)): brillo(b,b.ell(x,y,5,5),(60,34,20),.4); brillo(b,b.ell(x,y,3.6,3.6),(255,176,70) if (x!=126 or FURIA) else (40,30,30))
    b.part(b.line([(76,66),(96,71),(150,75),(206,60),(216,55)],5),'#96704a',2,1,2,sp=.2); b.part(b.line([(86,68),(62,50),(50,46)],5,2),M,2)
    [b.part(b.line([(92+i*17,72+(i%2)),(92+i*17,58-(i%3)*2)],2.4),M,1) for i in range(7)]; b.part(b.line([(90,58),(126,57),(196,52)],1.6),'#a08a64',1)
    H_=[(158,40),(120,60),(92,70)]; b.part(b.line(H_,1.4),'#a08a64',.8); b.part(b.line([(160,30),(196,46),(212,58)],1.4),'#a08a64',.8)
    # caparazón
    b.part(b.blob([(66,150),(72,122),(96,104),(135,98),(176,104),(200,122),(206,150),(190,176),(160,190),(135,193),(110,190),(82,176)]),C,26,5,4,tex=.14)
    for P in([(80,128),(108,114),(135,110),(164,114),(192,128)],[(72,148),(104,134),(135,130),(168,134),(200,148)]): b.part(b.line(P,3),C2,1.4,ol=1); 
    g=random.Random(4)
    for i in range(11): x=72+i*12.8; y=132-26*math.sin((i+.5)/11*math.pi); b.part(b.poly([(x-6,y+7),(x+(i-5)*1.3,y-13-(i%2)*4),(x+6,y+7)]),'#dcae90',4,1.4,2)
    for i in range(20): percebe(b,g.uniform(82,190),g.uniform(116,140),g.uniform(3,6.5),i)
    for P in([(90,116),(84,140),(90,166)],[(120,108),(124,130),(118,150)],[(178,112),(186,136),(180,160)],[(150,106),(148,122),(154,138)]): alga(b,P,5,g.choice(('#3f6f4c','#2f5a44')))
    # cara
    b.part(b.blob([(98,158),(135,150),(172,158),(168,180),(152,190),(135,192),(118,190),(102,180)]),'#4a1c24',8,2,3)
    for i in range(6): x=110+i*10; b.part(b.line([(x,164),(x+(135-x)*.16,184)],6,3),C3,2.4,1,2)
    for s in(-1,1): b.part(b.poly([(135+s*30,164),(135+s*14,172),(135+s*10,192),(135+s*26,182)]),C3,4,1.4,2)
    for s in(-1,1):
        x=135+s*24; b.part(b.line([(x,156),(x+s*4,138),(x+s*5,126)],9,7),C2,4,1,2); ojo(b,x+s*5,121,7.5,(255,206,84) if not FURIA else (255,110,60)); b.px([(x+s*5,y) for y in range(116,127)],'#2a0c10')
    b.F()
    po(b,'brazoI',190,138); b.part(b.line([(180,146),(212,140),(228,112)],26,22),C,11,3,3,tex=.12); b.part(b.ell(212,140,14,13),C3,7,2,3); pinza(b,224,92,3.1,C,C3,3)
    [percebe(b,x,y,r,s) for x,y,r,s in((214,98,7,1),(228,80,5,2),(222,110,5,3),(236,66,4,4))]; alga(b,[(214,86),(206,104),(210,120)],4); b.F()
    b.F(); return b
# ---------- jefe: Leviatán ----------
def leviatan():
    b=H.lienzo(270,226); C,C2,V=('#2f4c6e','#1c2f4c','#7fa8a8') if not FURIA else ('#4a2f6e','#2c1a4a','#c08ab0'); LU=(130,240,255) if not FURIA else (255,90,140); po(b,'todo',135,218)
    s=lambda f:math.sin(T*1.57+f)
    po(b,'cola',190,190)
    tentaculo(b,[(170,196),(214,190),(244,160),(238,120+s(0)*4),(214,104),(222,82)],34,8,C2,None)
    b.part(b.poly([(222,86),(206,60),(226,66),(246,52),(240,76),(232,90)]),C,5,3,3)
    for i in range(5): t=[(228,182),(243,160),(243,136),(236,116),(222,104)][i]; b.part(b.poly([(t[0]-5,t[1]+6),(t[0]+15,t[1]-9),(t[0]+3,t[1]-9)]),V,3,1,2)
    b.F()
    for i,(x,d) in enumerate(((60,-1),(92,-1),(180,1),(208,1))):
        po(b,'piernaA' if i%2 else 'piernaB',x,205); tentaculo(b,[(x+d*-14,196),(x+d*12,206),(x+d*30,190+s(i)*4),(x+d*36,166+s(i)*6),(x+d*24,154)],17,4,(C2,C)[i%2],V); b.F()
    po(b,'torso',135,200)
    b.part(b.blob([(62,210),(54,160),(66,110),(96,72),(140,58),(186,76),(212,122),(214,176),(200,212),(135,218)]),C,34,6,4,tex=.14)
    b.part(b.blob([(82,208),(76,170),(92,150),(135,144),(176,152),(192,176),(184,210),(135,216)]),V,16,3,4,tex=.1)
    for y in(172,184,196,207): b.part(b.line([(84,y),(135,y+6),(186,y)],2),C2,1,ol=1)
    # aletas y crestas
    for i in range(7): x=100+i*15; y=70-14*math.sin((i+.6)/7*math.pi); b.part(b.poly([(x-7,y+10),(x+8+i*1.5,y-24-(i%2)*8),(x+9,y+10)]),C2,5,2,2); b.part(b.line([(x,y+6),(x+7+i*1.5,y-18-(i%2)*8)],1.6),V,1)
    for sd in(-1,1): b.part(b.blob([(135+sd*70,128),(135+sd*106,104),(135+sd*98,128),(135+sd*108,146),(135+sd*90,152),(135+sd*74,162)]),C2,6,3,3); [b.part(b.line([(135+sd*74,136+k*6),(135+sd*(100-k*4),112+k*16)],1.8),V,1) for k in range(3)]
    g=random.Random(8)
    for i in range(26): x,y=g.uniform(70,204),g.uniform(76,134); brillo(b,b.ell(x,y,1.5,1.5),LU,.8)
    for i in range(8): percebe(b,g.uniform(150,204),g.uniform(92,140),g.uniform(3.5,7),i+30)
    po(b,'cabeza',128,150)
    # boca enorme
    b.part(b.blob([(60,132),(78,112),(128,104),(176,112),(196,134),(188,168),(160,190),(126,196),(88,188),(66,164)]),C,12,3,3,tex=.12)
    m=b.part(b.blob([(70,138),(92,126),(128,122),(168,128),(186,142),(174,166),(150,178),(124,181),(94,175),(78,160)]),'#3a0f22',14); brillo(b,b.blob([(104,150),(128,144),(152,150),(148,164),(126,169),(108,164)]),(150,30,60) if FURIA else (70,20,50),.8)
    b.part(b.blob([(100,166),(126,158),(154,166),(146,177),(124,180),(106,176)]),'#8a3450',6,1.4,2)
    for i in range(10): x=76+i*11.6; y=135-11*math.sin((i+.5)/10*math.pi); L=(16,24,14,20,26,18,24,15,22,14)[i]; b.part(b.poly([(x-4,y-2),(x+4,y-2),(x+(i-5)*.6,y+L)]),'#e8e2cc',3,sp=.6)
    for i in range(9): x=86+i*10.6; y=164+14*math.sin((i+.5)/9*math.pi); L=(12,18,13,20,15,19,12,17,12)[i]; b.part(b.poly([(x-4,y+3),(x+4,y+3),(x+(i-4)*.5,y-L)]),'#d6d0b8',3,sp=.6)
    b.part(b.line([(62,132),(80,116),(128,108),(174,116),(194,134)],9),C2,4,2,2)
    for x,r in((84,9),(172,8)): ojo(b,x,108,r,LU); b.px([(x,y) for y in range(103,114)],'#06141c')
    for x in(100,112,146,157): ojo(b,x,98,3,LU)
    # señuelo
    P=[(128,96),(122,50),(94,22),(62,26),(50,46+s(1)*4)]; b.part(b.line(P,8,3),C2,3,1,2); x,y=P[-1]; y+=8
    for r,c in((13,tuple(int(k*.35) for k in LU)),(9.5,tuple(int(k*.7) for k in LU)),(6.5,LU),(3,(255,255,255))): brillo(b,b.ell(x,y,r,r),c)
    [alga(b,[(x-6+i*4,y+10),(x-7+i*4+s(i)*2,y+18),(x-5+i*4,y+25)],2,C) for i in range(4)]
    b.F(); b.F(); b.F(); return b
# ---------- poses ----------
def peque(f,w,h,ox,oy):
    global T; c=[]; H.LIENZO=(w,h,ox,oy)
    q=[dict(torso=(0,d,0),cabeza=(0,d*.5,0),brazo=(0,d*.5,d),brazo2=(0,d*.5,-d),capa=(0,d*.4,d)) for d in(0,1,2,1)]
    q+=[dict(todo=(0,-abs(a)*.1,a*.25),torso=(0,0,3),piernaA=(a*.2,0,a),piernaB=(-a*.2,0,-a),brazo=(0,0,-a*.7),brazo2=(0,0,a*.7),capa=(0,0,a*.3)) for a in(14,0,-14,0)]
    q+=[dict(torso=(-4,0,-9),brazo=(-3,-2,-52),brazo2=(-2,0,12),cabeza=(-1,0,-4)),dict(torso=(7,2,12),brazo=(6,1,14),brazo2=(4,0,-16),cabeza=(2,0,4),capa=(0,0,8)),dict(torso=(5,2,8),brazo=(6,4,36),cabeza=(1,0,2)),dict(torso=(-5,1,-12),brazo=(-3,0,18),brazo2=(-2,0,16),cabeza=(-2,0,-8),capa=(0,0,-6))]
    for i,p in enumerate(q): T=i%4; H.POSE=p; c.append(cuadro(f(),FRIA,[(w,h*.5,30,w*1.2,(.16,.40,.52))]))
    H.POSE={}; T=0; return c
def flota(f,w,h,ox,oy):
    global T; c=[]; H.LIENZO=(w,h,ox,oy)
    q=[dict(todo=(0,d,0)) for d in(0,-2,-3,-1)]+[dict(todo=(0,d,10)) for d in(0,-2,-3,-1)]+[dict(todo=(-3,-4,-14)),dict(todo=(6,0,16)),dict(todo=(3,0,8)),dict(todo=(-5,1,-20))]
    for i,p in enumerate(q): T=i%4; H.POSE=p; c.append(cuadro(f(),FRIA,[]))
    H.POSE={}; T=0; return c
def grande(f,w,E,furia,luz):
    global T,FURIA; FURIA=furia; c=[]; CW,CH=290,232; H.LIENZO=(CW,CH,(CW-270*E)/2,CH-w*E-4)
    q=[dict(torso=(0,d,0),cabeza=(0,d*.7,0),brazoI=(0,d*1.4,d),brazoD=(0,d*1.4,-d),cola=(0,0,d)) for d in(0,1.5,3,1.5)]
    q+=[dict(todo=(0,0,2.5),brazoI=(0,-4,4),piernaA=(4,-3,3),piernaB=(-3,0,0)),dict(todo=(0,0,-2.5),brazoD=(0,-4,-4),piernaB=(4,-3,-3),piernaA=(-3,0,0))]
    q+=[dict(torso=(5,-2,5),brazoI=(4,-10,16),brazoD=(6,-16,26),cabeza=(6,-6,7)),dict(torso=(-10,5,-7),brazoI=(-8,6,-14),brazoD=(-18,8,-20),cabeza=(-10,5,-8))]
    q+=[dict(torso=(0,-6,0),brazoI=(-4,-20,-34),brazoD=(4,-20,34),cabeza=(0,-9,5),cola=(0,-6,-8)),dict(torso=(-3,10,-2),brazoI=(-4,18,24),brazoD=(-4,18,-20),cabeza=(-6,10,-5),cola=(0,4,8)),dict(torso=(6,2,5),brazoI=(5,3,10),brazoD=(4,2,8),cabeza=(6,1,9))]
    sys_=SP.esc
    for i,p in enumerate(q):
        T=i%4; H.POSE=p; SP.E=E; o=H.lienzo
        def l2(a,b_): z=Buf(CW,CH); z.T(H.LIENZO[2],H.LIENZO[3],0,0,0,E); return z
        H.lienzo=l2
        try: b=f()
        finally: H.lienzo=o
        c.append(cuadro(b,FRIA,[luz]))
    H.POSE={}; T=0; FURIA=0; return c
TODO={'ahogado':lambda:peque(ahogado,104,104,10,14),'cangrejo':lambda:peque(cangrejo,132,88,14,18),'farolero':lambda:peque(farolero,132,124,22,22),'medusa':lambda:flota(medusa,72,84,6,6),
 'reyCangrejo':lambda:grande(rompequillas,222,.98,0,(150,90,50,110,(.5,.26,.1))),'reyCangrejo2':lambda:grande(rompequillas,222,.98,1,(150,90,50,130,(.8,.3,.1))),
 'leviatan':lambda:grande(leviatan,226,.98,0,(60,60,50,150,(.1,.5,.6))),'leviatan2':lambda:grande(leviatan,226,.98,1,(60,60,50,150,(.8,.16,.36)))}
if __name__=='__main__':
    import sys
    for n in sys.argv[1:] or TODO: hoja(n,TODO[n]())
