# Escenarios de tierra: la Espesura, la Tierra de la Luna Roja y la Ciudadela del Dragón.
#   python3 tierras.py [bosque|luna|ciudadela]  ->  ../cliente/src/arte/sala-*.png
import sys
from mares import *
def rx(): return np.mgrid[0:H,0:W].astype(float)
def tierra(b,g,cols,sd,ol=.8):   # suelo natural: manchas, terrones y piedras
    yy,xx=rx(); n=nubes(W,H,40,sd)+noise(H,W,5,sd+7)*.35; b.al[:]=mezcla(bandas(.5+n*.95,11),cols); h=noise(H,W,9,sd+3)*3+noise(H,W,3,sd+4)*2.2; gy,gx=np.gradient(h); v=np.dstack((-gx,-gy,np.ones_like(h))); b.n[:]=v/np.linalg.norm(v,axis=2,keepdims=True)
def hierba(b,g,x,y,k,c,n=5):
    for i in range(n): a=-math.pi/2+(i-(n-1)/2)*.32+g.uniform(-.12,.12); L=k*g.uniform(.7,1.2); b.part(b.line([(x+(i-n/2)*1.6,y),(x+(i-n/2)*1.8+math.cos(a)*L*.5,y+math.sin(a)*L*.6),(x+(i-n/2)*2+math.cos(a)*L,y+math.sin(a)*L)],2.2,.9),hx(c)*g.uniform(.8,1.2),1,ol=.8,ao=.8)
def piedra(b,g,x,y,r,c,musgo=None):
    b.shadow(x+r*.2,y+r*.5,r*1.2,r*.45,.7); m=b.part(b.blob([(x-r,y+r*.4),(x-r*.8,y-r*.4),(x-r*.1,y-r*.8),(x+r*.8,y-r*.4),(x+r,y+r*.3),(x,y+r*.6)]),c,r*.7,2.4,3,tex=.14)
    if musgo: q=m&(noise(H,W,5,int(x))>-.02)&(np.mgrid[0:H,0:W][0]<y); b.al[q]=b.al[q]*.35+hx(musgo)*.65
def tronco(b,g,x,y,w,h,c,musgo='#4c6a3a'):
    b.shadow(x+8,y+4,w*2,9,.8); P=[(x-w*1.7,y+3),(x-w*.9,y-14),(x-w*.8+g.uniform(-3,3),y-h*.5),(x-w,y-h),(x+w,y-h),(x+w*.8+g.uniform(-3,3),y-h*.5),(x+w*.9,y-14),(x+w*1.8,y+4),(x+w*.5,y),(x,y+5),(x-w*.6,y)]
    m=b.part(b.blob(P),c,w,3.4,4,tex=.15); [b.al.__setitem__(v,b.al[v]*.5) for v in [b.line([(x+w*k,y-6),(x+w*k*.8+g.uniform(-2,2),y-h*.5),(x+w*k,y-h)],1.2)&m for k in(-.55,-.1,.35,.7)]]
    yy,xx=np.mgrid[0:H,0:W]; q=m&(noise(H,W,6,int(x)+9)>.05)&(xx<x+w*.2); b.al[q]=b.al[q]*.4+hx(musgo)*.6
def hoja_(b,g,x,y,r,cols,n):   # copa de hojas
    for i in range(n): a=g.uniform(0,math.tau); d=r*math.sqrt(g.random()); X,Y=x+math.cos(a)*d*1.5,y+math.sin(a)*d*.62; q=g.uniform(6,11); b.part(b.blob([(X-q,Y),(X-q*.5,Y-q*.6),(X+q*.4,Y-q*.7),(X+q,Y),(X+q*.4,Y+q*.5),(X-q*.5,Y+q*.6)]),hx(g.choice(cols))*g.uniform(.8,1.15)*(1.12-.3*(Y-y+r)/(2*r)),4,2.4,2.4,tex=.18,ol=.62)
def seta(b,x,y,k,c,LL): b.part(b.line([(x,y),(x+k*.6,y-7*k)],3*k,2.2*k),'#d8d0c0',1.4); m=b.part(b.blob([(x-6*k,y-6*k),(x-3*k,y-11*k),(x+3*k,y-11.6*k),(x+7*k,y-6.4*k),(x,y-5*k)]),c,4*k,.6,2,sp=.6,emi=.75); LL.append((x,y-8*k,k*.55,tuple(hx(c))))
def circulo_(b,g,cols,musgo=None):   # losas en círculo bajo el jefe
    CX,CY=464,226
    for r0,r1,n,c in((88,100,40,cols[0]),(60,84,28,cols[1]),(30,56,17,cols[0]),(0,26,6,cols[1])):
        for i in range(n):
            a,q=i/n*math.tau,(i+.9)/n*math.tau; P=[(CX+r*math.cos(t),CY+r*.66*math.sin(t)) for r,t in((r0+.6,a),(r1-.6,a),(r1-.6,(a+q)/2),(r1-.6,q),(r0+.6,q))]
            if g.random()>.12: b.part(b.poly(P),hx(c)*g.uniform(.78,1.12),2.2,1.8,3,tex=.14,ol=.6,ao=.8)
    if musgo:
        yy,xx=np.mgrid[0:H,0:W]; q=(((xx-CX)/102)**2+((yy-CY)/68)**2<1)&(noise(H,W,9,88)>.12); b.al[q]=b.al[q]*.4+hx(musgo)*.6
def bosque():
    g=random.Random(41); b=Buf(W,H); yy,xx=rx(); LL=[]; tierra(b,g,('#1f2a22','#2c3b2a','#3c4d30','#4c5c38','#5e6c42'),1200)
    s=(np.abs(yy-250-22*np.sin(xx/95)-noise(H,W,20,1210)*22)<26)&(xx<400); b.al[s]=b.al[s]*.35+np.array([104,84,62])*.65   # senda
    circulo_(b,g,('#7c8478','#656c66'),'#48663a')
    for _ in range(150): x,y=g.uniform(0,W),g.uniform(HW+6,H); hierba(b,g,x,y,g.uniform(4,8),g.choice(('#55773e','#6a8a48','#3e5c36')),g.choice((3,4,5)))
    for _ in range(46): x,y=g.uniform(0,W),g.uniform(HW+10,H-4); c=g.choice(('#f0e8d8','#c89af0','#f0c860')); b.px([(int(x),int(y)),(int(x)+1,int(y)),(int(x),int(y)-1),(int(x)-1,int(y)),(int(x),int(y)+1)],c); b.px([(int(x),int(y))],'#e8a030')
    for x,y,r in((22,342,14),(300,350,10),(615,336,15),(258,140,8),(598,150,9)): piedra(b,g,x,y,r,'#6c726c','#4c6a3a')
    b.a[:]=False; b.a[HW+2:]=True; b.al[(yy>=HW)&(yy<HW+12)]*=.55
    for x in range(-6,650,13): q=g.uniform(10,20); hoja_(b,g,x,HW-2-g.uniform(0,6),q*.6,('#2c4a30','#365a34','#1f3a2c'),5)
    for x,w,h in((34,15,150),(118,9,140),(196,12,150),(318,10,140),(398,14,150),(548,16,150),(628,12,150)): tronco(b,g,x,HW+g.uniform(4,13),w,h,g.choice(('#5a4638','#4c3c34','#64503c')))
    # estatua antigua cubierta de musgo
    b.shadow(268,HW+8,26,8,.8); b.part(b.poly([(246,HW+8),(249,HW-6),(287,HW-6),(290,HW+8)]),'#747a78',4,2,3,tex=.14); b.part(b.blob([(254,HW-6),(250,HW-38),(258,HW-52),(278,HW-52),(286,HW-38),(282,HW-6)]),'#848a88',10,3,4,tex=.14); b.part(b.blob([(258,HW-52),(258,HW-68),(268,HW-75),(278,HW-68),(278,HW-52)]),'#8c9290',7,2,3,tex=.12); [brillo2(b,b.ell(x,HW-62,1.8,1.4),(130,255,200)) for x in(264,272)]; b.part(b.line([(268,HW-44),(268,HW-6)],3.4),'#a2a8a6',1.4,1,2); b.part(b.line([(259,HW-36),(277,HW-36)],3),'#a2a8a6',1.4,1,2); LL.append((268,HW-62,.5,(90,230,170)))
    q=b.a&(noise(H,W,7,268)>.06)&(np.abs(xx-268)<24)&(yy<HW+8)&(yy>HW-78); b.al[q]=b.al[q]*.35+np.array([74,108,58])*.65
    for x,y,k,c in((60,HW+12,1.3,'#58d8c8'),(72,HW+15,.9,'#58d8c8'),(146,HW+9,1.1,'#a87af0'),(222,HW+12,1.,'#58d8c8'),(350,HW+11,1.3,'#a87af0'),(362,HW+15,.8,'#a87af0'),(436,HW+10,1.1,'#58d8c8'),(504,HW+12,1.3,'#58d8c8'),(516,HW+16,.8,'#58d8c8'),(590,HW+10,1.1,'#a87af0'),(18,H-34,1.4,'#a87af0'),(626,H-52,1.2,'#58d8c8')): seta(b,x,y,k,c,LL)
    for x in range(-10,660,26): hoja_(b,g,x,g.uniform(-4,14),15,('#2c4c2e','#3c6236','#1e3a2a','#4c7440'),7)
    for x,L in((88,52),(160,66),(300,48),(352,70),(470,58),(586,64)): alga_(b,[(x,4),(x+g.uniform(-5,5),L*.5),(x+g.uniform(-4,4),L)],3,'#3c6236')
    out=mezcla(bandas(.2+yy/HW*.55+nubes(W,H,44,1300)*.4,13),('#0c1a24','#16303a','#2a5458','#5a8a80','#a8cbb0'))
    for k,(c,n) in enumerate(((46,17),(28,13))):   # árboles lejanos
        for i in range(n): x=g.uniform(0,W); w=g.uniform(3,8)*(1+k*.5); m=(np.abs(xx-x-np.sin(yy/21+i)*2)<w)&(yy<HW+4); out[m]=out[m]*(.62-k*.2)+np.array([10,24,26])*(.3+k*.3)
    r=render(b,(.36,.44,.46),[(x,y,26,95*max(.8,k*1.6),tuple(np.array(c)/255*.95)) for x,y,k,c in LL]+[(CX_,CY_,80,190,(.24,.34,.2))],((-.35,-.85,.55),(.52,.60,.44)),q=11,vig=.5); out[b.a]=r[b.a]
    for x,a,p in((230,1.25,.34),(420,1.4,.5),(560,1.7,.3)): haz(out,x,-30,a,.13,400,(190,220,150),p)
    for x,y,k,c in LL: glow(out,x,y,30*max(.8,k*1.6),np.array(c)*.42,.8)
    nb=np.clip(nubes(W,H,44,1310)*1.5+.05,0,1)*np.clip(1-np.abs(yy-HW-8)/52,0,1); out+=bandas(nb,8)[...,None]*np.array((60,96,84))
    for _ in range(60): x,y=g.randrange(W),g.randrange(20,H); glow(out,x,y,3.4,np.array((190,240,120))*.9,.9)
    return np.clip(out,0,255).astype('uint8')
CX_,CY_=464,226
def brillo2(b,m,c): b.a|=m; b.e[m]=c
def alga_(b,P,w,c): b.part(b.line(P,w,w*.4),c,1.4,.8,2,ol=.6)
def torii(b,x,y,k,c='#b8322c',c2='#2a1c22'):
    q=lambda L:[(x+a*k,y+d*k) for a,d in L]
    b.shadow(x-30*k,y+3,11*k,4*k,.8); b.shadow(x+34*k,y+3,11*k,4*k,.8)
    for s in(-1,1): b.part(b.poly(q([(s*32-4.6,2),(s*29-4,-78),(s*29+4,-78),(s*32+4.6,2)])),c,5*k,1,3,sp=.3); b.part(b.poly(q([(s*32-6.4,3),(s*32-5.6,-9),(s*32+5.6,-9),(s*32+6.4,3)])),c2,4*k)
    b.part(b.poly(q([(-42,-62),(42,-62),(42,-55),(-42,-55)])),c,3*k,.8,3,sp=.3); b.part(b.poly(q([(-5,-77),(5,-77),(5,-60),(-5,-60)])),c2,2*k); b.part(b.poly(q([(-3.4,-75),(3.4,-75),(3.4,-62),(-3.4,-62)])),'#d8a83c',1.4*k,sp=.8)
    b.part(b.poly(q([(-50,-81),(50,-81),(47,-75),(-47,-75)])),c,3*k,.8,3,sp=.3); b.part(b.blob(q([(-58,-91),(-40,-85.6),(0,-84),(40,-85.6),(58,-91),(54,-81),(0,-79.6),(-54,-81)])),c2,3.4*k,.8,3,sp=.5)
    if k>.6: b.part(b.line(q([(-29,-52),(-14,-45),(0,-52),(14,-45),(29,-52)]),4*k),'#d8c8a0',1.8*k,1.2,2); [b.part(b.poly(q([(i-2.4,-49),(i+2.4,-49),(i+3.6,-43),(i-.6,-42),(i+2.4,-36),(i-3,-37)])),'#f0ece0',1.2) for i in(-15,0,15)]
def cerezo(b,g,x,y,k,cols=('#d85a78','#f08aa0','#b83a5c','#f8b8c4'),d=1):
    def rama(x,y,a,L,w):
        if L<9*k: hoja_(b,g,x,y,11*k,cols,5); return
        x2,y2=x+math.cos(a)*L,y+math.sin(a)*L; b.part(b.line([(x,y),((x+x2)/2+g.uniform(-3,3),(y+y2)/2),(x2,y2)],w,w*.66),'#3c2a30',w*.5,1.6,3,tex=.14); [rama(x2,y2,a+q*g.uniform(.35,.7),L*g.uniform(.6,.78),w*.64) for q in(-1,1)]
    b.shadow(x+6,y+4,26*k,8*k,.8); b.part(b.blob([(x-14*k,y+4),(x-6*k,y-10*k),(x+6*k,y-10*k),(x+15*k,y+4),(x,y+6)]),'#3c2a30',7*k,2,3); rama(x,y-4*k,-math.pi/2+.16*d,34*k,12*k)
def luna():
    g=random.Random(52); b=Buf(W,H); yy,xx=rx(); LL=[]; tierra(b,g,('#3a2a30','#4c3638','#5e4642','#705648','#806650'),1400)
    # arena rastrillada y losas
    r=np.hypot((xx-464),(yy-226)/.66); q=(r<128); b.al[q]=np.array([146,128,118])*(1-.16*(np.sin(r[q]/2.3)>.35))[:,None]*(1+noise(H,W,3,1420)[q]*.12)[:,None]; q=(r<128)&(r>123); b.al[q]*=.5
    circulo_(b,g,('#6c6470','#565060'))
    for i in range(12):
        x,y=24+i*33+g.uniform(-5,5),262+math.sin(i*.8)*15; b.part(b.blob([(x-15,y),(x-10,y-9),(x+5,y-10),(x+15,y-2),(x+10,y+8),(x-6,y+9)]),hx('#7c7684')*g.uniform(.85,1.1),5,2,3,tex=.13,ol=.6)
    for _ in range(80): x,y=g.uniform(0,W),g.uniform(HW+8,H); (r[int(y),int(x)]>132) and hierba(b,g,x,y,g.uniform(4,9),g.choice(('#7c5a44','#8a6a48','#5c4a40')),g.choice((3,4)))
    for _ in range(330): x,y=g.randrange(2,W-2),g.randrange(HW+6,H-2); b.px([(x,y),(x+1,y)],g.choice(('#f08aa0','#d85a78','#f8b8c4')))
    for x,y in((36,322),(596,330),(330,344)):   # katanas clavadas
        b.shadow(x+4,y+1,8,3,.7); b.part(b.poly([(x-1.8,y),(x+1.8,y),(x+4,y-24),(x+.6,y-24)]),'#c8d4e8',1.4,sp=1); b.part(b.line([(x-3,y-24),(x+8,y-26)],2.4),'#c9973c',1.2,sp=1); b.part(b.line([(x+2.6,y-26),(x+4.6,y-38)],3.4),'#2a1c24',1.4); [b.px([(int(x+3+i*.6),int(y-28-i*4))],'#d8c8a0') for i in range(3)]
    b.a[:]=False; b.a[HW:]=True
    # muro bajo con tejas
    b.part((yy>=HW-22)&(yy<HW+2)&((xx<196)|(xx>330)),'#b0a494',4,1.4,4,tex=.1,ol=.5); m=(yy>=HW-9)&(yy<HW+3)&((xx<196)|(xx>330)); b.part(m,'#4a3c40',2,1,3); b.al[(yy>=HW+3)&(yy<HW+13)]*=.55
    for x in range(-4,650,9):
        if 190<x<330: continue
        b.part(b.poly([(x-5,HW-20),(x-3.6,HW-31),(x+3.6,HW-31),(x+5,HW-20)]),'#3c4254',3,.8,2,sp=.4); b.part(b.ell(x,HW-20,3.4,3),'#545c72',1.4,sp=.6)
    b.part((yy>=HW-34)&(yy<HW-29)&((xx<194)|(xx>332)),'#2c3040',2,.6,3,sp=.4)
    for x in range(20,650,62):
        if 180<x<340: continue
        b.part(b.poly([(x-4,HW+3),(x-4,HW-22),(x+4,HW-22),(x+4,HW+3)]),'#54383a',3,1,3)
    torii(b,262,HW+12,1.15)
    def linterna(x,y,k=1.):
        b.shadow(x+3,y+2,13*k,5*k,.8); [b.part(b.poly([(x-a*k,y-c*k),(x+a*k,y-c*k),(x+d*k,y-e*k),(x-d*k,y-e*k)]),'#7c7a84',w*k,1.4,3,tex=.12) for a,c,d,e,w in((11,0,8,6,3),(4,6,4,24,4),(9,24,10,29,2.4))]; m=b.poly([(x-7*k,y-29*k),(x+7*k,y-29*k),(x+7*k,y-41*k),(x-7*k,y-41*k)]); b.part(m,'#6c6a74',3); q=b.poly([(x-4.6*k,y-31*k),(x+4.6*k,y-31*k),(x+4.6*k,y-39*k),(x-4.6*k,y-39*k)]); b.e[q]=(255,176,84); q=b.ell(x,y-35*k,2.4*k,3*k); b.e[q]=(255,246,214)
        b.part(b.blob([(x-15*k,y-40*k),(x-6*k,y-47*k),(x,y-51*k),(x+6*k,y-47*k),(x+15*k,y-40*k),(x,y-42*k)]),'#8a8892',4*k,1.4,3); b.part(b.ell(x,y-52*k,2.6*k,3*k),'#8a8892',2); LL.append((x,y-35*k,k*.9,(255,170,80)))
    linterna(204,HW+18); linterna(322,HW+18); linterna(570,HW+12,.9); linterna(18,HW+16,1.05)
    cerezo(b,g,118,HW+10,1.15,d=-1); cerezo(b,g,424,HW+8,1.25); cerezo(b,g,622,HW+14,1.05,d=-1.6)
    for x,c in((372,'#a82c30'),(500,'#a82c30'),(70,'#a82c30')): b.part(b.line([(x,HW+8),(x,HW-92)],3),'#4a3038',1.4); b.part(b.blob([(x+2,HW-90),(x+21,HW-88),(x+22,HW-52),(x+19,HW-30),(x+2,HW-34)]),c,4,2.6,4,tex=.1); b.part(b.ell(x+12,HW-66,7,7)&~b.ell(x+15,HW-68,5.4,5.4),'#e8dcc0',1.6)
    out=mezcla(bandas(.1+yy/HW*.7+nubes(W,H,50,1500)*.5,14),('#160c1c','#34162c','#66263a','#a8443e','#e08a5a')); d=np.hypot(xx-262,yy-50)
    m=d<40; out[m]=mezcla(bandas(.55-noise(H,W,13,1510)*.7+(40-d)/160,8),('#a8281e','#d8432a','#f0663a','#ffa060'))[m]
    nb=nubes(W,H,30,1520); m=(np.abs(yy-62-nb*22)<4+nb*9)&(nb>0)&(np.hypot(xx-262,yy-60)<96); out[m]=out[m]*.45+np.array([60,20,36])*.55
    for h,c,s1 in((44,(74,26,44),61),(26,(48,18,34),37)):   # montañas y pagoda
        y0=HW-h-np.abs(((xx[0]+s1*7)%(s1*4))-s1*2)/s1*18-noise(1,W,9,s1)[0]*9; out[yy>=y0]=c
    f=Buf(W,H)
    for i in range(4): w=(30,25,20,15)[i]; y=HW-26-i*17; f.part(f.poly([(488-w*.6,y),(488+w*.6,y),(488+w*.6,y-10),(488-w*.6,y-10)]),'#5a2430',3); [brillo2(f,f.poly([(488+k*8-2,y-2),(488+k*8+2,y-2),(488+k*8+2,y-8),(488+k*8-2,y-8)]),(255,190,96)) for k in((-1,0,1) if i<3 else (0,))]; f.part(f.blob([(488-w-3,y-10),(488-w*.6,y-14),(488,y-18),(488+w*.6,y-14),(488+w+3,y-10),(488,y-9)]),'#241420',3,1,3)
    f.part(f.line([(488,HW-92),(488,HW-112)],2.4),'#241420',1); f.a[HW:]=False; z=render(f,(.6,.45,.55),[],((-.6,-.6,.6),(.5,.3,.3)),vig=0); out[f.a]=z[f.a]
    glow(out,262,50,130,(150,50,30),.8); z=render(b,(.44,.36,.46),[(x,y,30,110*k,(1.1,.62,.26)) for x,y,k,c in LL]+[(262,40,90,330,(.62,.24,.18))],((-.3,-.85,.55),(.52,.40,.40)),q=11,vig=.5); out[b.a]=z[b.a]
    for x,y,k,c in LL: glow(out,x,y,46*k,(150,82,30),.8)
    nb=np.clip(nubes(W,H,42,1530)*1.5,0,1)*np.clip(1-np.abs(yy-HW-8)/46,0,1); out+=bandas(nb,8)[...,None]*np.array((92,46,56)); return np.clip(out,0,255).astype('uint8')
def ciudadela():
    g=random.Random(63); b=Buf(W,H); yy,xx=rx(); LL=[]; suelo(b,g,('#4a4654','#423e4c','#544c56','#3c3846'),.35)
    gr=np.abs(noise(H,W,30,1611)+noise(H,W,10,1612)*.5); zo=(noise(H,W,70,1615)+noise(H,W,24,1616)*.4>.06)&(yy>HW+8); v=(gr<.007)&zo; b.e[v]=(255,140,50); v=(gr<.02)&zo&~v; b.al[v]*=.4
    # alfombra quemada que lleva al trono
    m=(np.abs(yy-226-noise(H,W,14,1620)*5)<27)&(xx<470)&(noise(H,W,11,1621)<.27); b.part(m,'#6b1c26',3,1.6,3,tex=.12,ol=.45); q=m&(np.abs(np.abs(yy-226)-21)<1.3); b.al[q]=hx('#c9973c'); q=m&(np.abs(yy-226)<14)&(((xx//1)%28-14)**2+((yy-226)*1.4)**2<38); b.al[q]=hx('#a8742c')
    circulo_(b,g,('#5c5260','#46404e')); r=np.hypot(xx-464,(yy-226)/.66); q=(np.abs(r-58)<1.2); b.e[q]=(230,96,34)
    for i in range(8): a=i/8*math.tau; x,y=464+72*math.cos(a),226+72*.66*math.sin(a); b.part(b.poly([(x-5,y),(x,y-4.6),(x+5,y),(x,y+4.6)]),'#c9973c',2,sp=.8)
    b.a[:]=False; b.a[HW:]=True
    b.al[(yy>=HW)&(yy<HW+13)]*=.5; b.part((yy>=HW-20)&(yy<HW+2),'#4c4654',3,2,4,ol=.4,tex=.12)
    for x in range(-6,650,22): b.part(b.poly([(x,HW-19),(x,HW-31),(x+13,HW-31),(x+13,HW-19)]),'#565060',3,2,3,tex=.13); b.al[(yy>=HW-12)&(yy<HW-10)&(np.abs(xx-x-11)<10)]*=.6
    from jefe import roca
    for x,h,rt in((62,132,0),(178,132,0),(322,96,1),(424,132,0),(604,132,0)):   # columnas con dragones enroscados
        w=15; b.shadow(x+6,HW+13,28,9,.8); top=HW-h; P=[(x-w,HW+8),(x-w,top)]+([(x-w+i*w/3,top+g.uniform(-9,7)) for i in range(1,6)] if rt else [])+[(x+w,top),(x+w,HW+8)]; b.part(b.poly(P),'#6b6474',w*.9,2,3,tex=.13); b.part(b.poly([(x-w-6,HW+12),(x+w+6,HW+12),(x+w+3,HW),(x-w-3,HW)]),'#7c7484',4,2,3)
        n=3 if not rt else 2
        for i in range(n): y=HW-20-i*30; b.part(b.line([(x-w-2,y),(x,y-13),(x+w+2,y-22)],9,8),'#3a3440',4,1.6,2,sp=.4); [b.part(b.poly([(x-w+4+j*9,y-8-j*6),(x-w+7+j*9,y-16-j*6),(x-w+11+j*9,y-10-j*6)]),'#a89878',1.6) for j in range(3)]
        if not rt: b.part(b.blob([(x-6,HW-104),(x+14,HW-112),(x+30,HW-104),(x+36,HW-96),(x+18,HW-94),(x+2,HW-92)]),'#3a3440',5,1.6,2,sp=.4); brillo2(b,b.ell(x+20,HW-104,2,1.8),(255,130,50)); b.part(b.line([(x+8,HW-108),(x-4,HW-120)],4,1.4),'#a89878',1.6)
    # braseros
    for x,y in((120,HW+16),(262,HW+14),(374,HW+16),(548,HW+14),(22,H-44),(620,H-40)):
        b.shadow(x+3,y+2,14,5,.8); [b.part(b.line([(x+s_*4,y-14),(x+s_*9,y)],2.4),'#3a3038',1.2,sp=.6) for s_ in(-1,1)]; b.part(b.blob([(x-13,y-22),(x+13,y-22),(x+8,y-12),(x-8,y-12)]),'#4a3c40',4,1,2,sp=.7); b.part(b.line([(x-13,y-22),(x+13,y-22)],3),'#8a6434',1.4,sp=1)
        for w,h,c in((10,24,(214,74,24)),(7,17,(255,160,52)),(3.6,10,(255,246,200))): brillo2(b,b.blob([(x-w,y-23),(x-w*.8,y-23-h*.4),(x-w*.2,y-23-h*.8),(x+w*.2,y-23-h),(x+w*.7,y-23-h*.5),(x+w,y-23),(x,y-20)]),c)
        LL.append((x,y-30,1.1,(255,150,60)))
    # el trono, con una calavera enorme detrás
    X,Y=490,HW+8; b.part(b.poly([(X-34,Y),(X-30,Y-66),(X-20,Y-92),(X,Y-104),(X+20,Y-92),(X+30,Y-66),(X+34,Y)]),'#3a323e',9,2.4,3,sp=.4); [b.part(b.poly([(X+s_*q-4,Y-60-k),(X+s_*(q+7),Y-92-k*1.3),(X+s_*q+4,Y-58-k)]),'#5a505e',2.4,sp=.6) for s_ in(-1,1) for q,k in((26,0),(17,22),(6,36))]; b.part(b.poly([(X-19,Y-22),(X-17,Y-74),(X,Y-86),(X+17,Y-74),(X+19,Y-22)]),'#7c2028',5,2,3); [b.part(b.ell(X,Y-52+k*13,3,3),'#c9973c',1.4,sp=1) for k in(-1,0,1)]; b.part(b.poly([(X-32,Y+3),(X+32,Y+3),(X+30,Y-20),(X-30,Y-20)]),'#4c4250',5,2,3,sp=.3); b.part(b.poly([(X-20,Y-18),(X+20,Y-18),(X+22,Y-26),(X-22,Y-26)]),'#93303a',3,1.4,3); [b.part(b.blob([(X+s_*24,Y-20),(X+s_*24,Y-42),(X+s_*34,Y-44),(X+s_*36,Y-20)]),'#5a505e',4,1.4,2,sp=.4) for s_ in(-1,1)]
    for x,y in((40,H-20),(300,H-8),(560,H-10)):   # huesos y armas
        b.part(b.line([(x-16,y+4),(x+16,y-5)],3),'#c8bc9c',1.4); b.part(b.blob([(x-4,y-4),(x-1,y-12),(x+8,y-12),(x+11,y-4),(x+7,y+2),(x-1,y+2)]),'#d4c8a8',5,1,2); [b.part(b.ell(x+k,y-5,1.8,2),'#1c1018',1) for k in(1.4,6.6)]
    out=mezcla(bandas(.08+yy/HW*.62+nubes(W,H,46,1700)*.6,14),('#0c0a16','#1e1626','#3e2230','#7c3428','#d06a30'))
    f=Buf(W,H)   # castillo en llamas, a lo lejos
    for x,w,h in((214,13,58),(238,20,42),(268,11,70),(292,16,48),(140,12,40),(364,12,52),(388,18,36),(560,12,56),(580,18,38),(20,14,50)):
        y=HW-14; f.part(f.poly([(x-w,y),(x-w,y-h),(x+w,y-h),(x+w,y)]),'#241a28',5,1.4,3); f.part(f.poly([(x-w-3,y-h),(x,y-h-w*1.9),(x+w+3,y-h)]),'#16101c',4,1,3); [brillo2(f,f.poly([(x+k-1.4,y-q),(x+k+1.4,y-q),(x+k+1.4,y-q-5),(x+k-1.4,y-q-5)]),(255,160,70)) for k,q in((-w*.4,h*.7),(w*.35,h*.4),(0,h*.5))]
    z=render(f,(.55,.45,.55),[],((.3,-.6,.6),(.6,.36,.24)),vig=0); out[f.a]=z[f.a]
    d=np.hypot(xx-222,yy-28)
    m=d<17; out[m]=np.array((224,214,190))*(1-noise(H,W,7,1711)[m]*.3)[:,None]; glow(out,222,28,60,(90,70,60),.8)
    q=lambda L,k=1.:[(222+a*k,34+c*k) for a,c in L]; dr=b.poly(q([(-46,-10),(-30,-24),(-16,-8),(-6,-6),(0,-13),(8,-14),(4,-7),(12,-6),(26,-26),(46,-14),(34,-8),(26,2),(12,2),(4,6),(-4,14),(-3,5),(-14,2),(-30,-2)],.62)); out[dr&~b.a]=(14,10,18)
    z=render(b,(.36,.33,.44),[(x,y,30,130,(1.15,.60,.24)) for x,y,k,c in LL]+[(464,226,40,150,(.55,.2,.08))],((-.3,-.85,.55),(.38,.34,.42)),q=11,vig=.5); out[b.a]=z[b.a]
    for x,y,k,c in LL: glow(out,x,y,56,(150,74,24),.85)
    nb=np.clip(nubes(W,H,42,1720)*1.5,0,1)*np.clip(1-np.abs(yy-HW-8)/44,0,1); out+=bandas(nb,8)[...,None]*np.array((90,46,34)); return np.clip(out,0,255).astype('uint8')
if __name__=='__main__':
    for n in sys.argv[1:] or ['bosque','luna','ciudadela']: guarda('sala-'+n,globals()[n]())
