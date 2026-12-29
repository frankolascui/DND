# El mapa del mundo, los fondos de los caminos y la portada.
#   python3 mundo.py [mundo-v|mundo-h|fondo-bosque|fondo-luna|fondo-ciudadela|portada]
import sys
from tierras import *
import mares, tierras
def tam(w,h):   # las funciones de mares y tierras miden con W y H: las cambiamos de tamaño
    for m in(mares,tierras,sys.modules[__name__]): m.W,m.H=w,h
def ns(s,sd): return noise(H,W,s,sd)
def pino(b,g,x,y,k,c):
    b.shadow(x+3*k,y+1,7*k,2.6*k,.6); b.part(b.line([(x,y),(x,y-5*k)],2.4*k),'#4a3428',1)
    for i in range(3): r=(7.4-i*1.9)*k; y0=y-3*k-i*4.6*k; b.part(b.poly([(x-r,y0),(x-r*.5,y0-1.6*k),(x,y0-8*k),(x+r*.5,y0-1.6*k),(x+r,y0),(x,y0+1.4*k)]),hx(c)*g.uniform(.86,1.14),2.4*k,1,2,ol=.6)
def copa(b,g,x,y,k,cols): b.shadow(x+3*k,y+2*k,8*k,4*k,.6); b.part(b.line([(x,y+2*k),(x,y-4*k)],2.4*k),'#4a3034',1); hoja_(b,g,x,y-7*k,6.4*k,cols,6)
def monte(b,g,x,y,r,h,c,nieve=None):
    b.shadow(x+r*.4,y+2,r*1.2,r*.3,.6); b.part(b.poly([(x-r,y),(x-r*.55,y-h*.5),(x-r*.2,y-h*.82),(x,y-h),(x+r*.25,y-h*.7),(x+r*.6,y-h*.42),(x+r,y)]),c,r*.7,2.6,3,tex=.13)
    if nieve: b.part(b.poly([(x-r*.3,y-h*.72),(x,y-h),(x+r*.3,y-h*.66),(x+r*.1,y-h*.72),(x,y-h*.6),(x-r*.12,y-h*.72)]),nieve,3,1,2,ol=.8)
def torre(b,x,y,w,h,c,t,luz=(255,170,80)):
    b.part(b.poly([(x-w,y),(x-w,y-h),(x+w,y-h),(x+w,y)]),c,w,1.4,2,tex=.12); b.part(b.poly([(x-w-2,y-h),(x,y-h-w*2.4),(x+w+2,y-h)]),t,w,1,2)
    for i in range(max(1,int(h/16))): brillo2(b,b.poly([(x-1.2,y-h+5+i*13),(x+1.2,y-h+5+i*13),(x+1.2,y-h+9+i*13),(x-1.2,y-h+9+i*13)]),luz)
def dibujo(w,h,pos,sd):
    tam(w,h); g=random.Random(sd); b=Buf(w,h); yy,xx=np.mgrid[0:h,0:w].astype(float); LL=[]; ids=list(pos)
    wx=xx+ns(34,sd)*46+ns(12,sd+1)*16; wy=yy+ns(34,sd+2)*46+ns(12,sd+3)*16
    D=np.stack([np.hypot((wx-pos[i][0])*(.82 if w<h else .74),(wy-pos[i][1])*1.02) for i in ids]); cual=D.argmin(0); d=np.sort(D,0); borde=(d[1]-d[0])<2.2
    tierra_=(D[[ids.index(i) for i in ids if i!='fondo']].min(0)<88+ns(18,sd+5)*22)&~((D[ids.index('fondo')]<60))
    # la costa se come un trozo de mar
    cx,cy=pos['costa']; tierra_&=~(np.hypot((wx-cx-(26 if w<h else -4))*.8,(wy-cy-30)*1.1)<34)
    prof=nd.distance_transform_edt(~tierra_); den=nd.distance_transform_edt(tierra_)
    on=np.sin(yy*.9+ns(20,sd+9)*14)*.5+ns(6,sd+10); b.al[:]=mezcla(bandas(np.clip(prof/62,0,1)*.9+on*.1,12),('#5a9aa0','#2f6a80','#1c4660','#122c46','#0a1a30')); b.al[(on>.66)&(prof>4)]=(110,160,176)
    e=(prof>1)&(prof<3.4); b.al[e]=(196,224,216); e=(prof>7)&(prof<8.4)&(on>-.2); b.al[e]=(120,176,182)
    PAL={'bosque':('#26402c','#355a34','#4a7440'),'costa':('#6a6a52','#8a8460','#a89c74'),'luna':('#6a3a3c','#8a4a42','#a8604c'),'fragua':('#3a3038','#54403e','#6c5046'),'ciudadela':('#3c3846','#504a58','#665e6c'),'fondo':('#0a1a30','#0a1a30','#0a1a30')}
    for i,n in enumerate(ids): m=tierra_&(cual==i); b.al[m]=mezcla(bandas(.5+nubes(W,H,26,sd+20+i)*1.1,9),PAL[n])[m]
    m=tierra_&borde; b.al[m]*=.72; m=tierra_&(den<4); b.al[m]=b.al[m]*.4+np.array([150,134,100])*.6
    H_=np.clip(den/9,0,1)*5+ns(9,sd+30)*3+ns(3,sd+31)*1.6; H_[~tierra_]=0; gy,gx=np.gradient(H_); v=np.dstack((-gx,-gy,np.ones_like(H_))); b.n[:]=v/np.linalg.norm(v,axis=2,keepdims=True); b.a[:]=True
    # caminos entre regiones
    T_=[('bosque','luna'),('bosque','fragua'),('costa','luna'),('costa','fragua'),('luna','ciudadela'),('fragua','ciudadela'),('luna','fondo'),('fragua','fondo')]
    # adornos, de atrás hacia delante
    cosas=[]
    for i,n in enumerate(ids):
        x0,y0=pos[n]
        for _ in range({'bosque':46,'costa':9,'luna':26,'fragua':14,'ciudadela':14,'fondo':0}[n]):
            a=g.uniform(0,math.tau); r=g.uniform(26,86); x,y=x0+math.cos(a)*r*1.15,y0+math.sin(a)*r*.92; X,Y=int(x),int(y)
            if 4<X<w-4 and 14<Y<h-4 and tierra_[Y,X] and cual[Y,X]==i and den[Y,X]>5: cosas.append((y,n,x))
    for y,n,x in sorted(cosas):
        if n=='bosque': pino(b,g,x,y,g.uniform(.85,1.25),g.choice(('#2c5a3a','#3a6c3e','#224a36')))
        elif n=='costa': g.random()<.5 and pino(b,g,x,y,.8,'#4a6a44') or piedra(b,g,x,y,g.uniform(3,5),'#7c7a74')
        elif n=='luna': copa(b,g,x,y,g.uniform(.8,1.1),g.choice((('#d85a78','#f08aa0','#b83a5c'),('#c8402c','#e0683a','#98281f'))))
        elif n=='fragua': monte(b,g,x,y,g.uniform(8,13),g.uniform(12,20),'#5a4640')
        elif n=='ciudadela': monte(b,g,x,y,g.uniform(8,14),g.uniform(14,24),'#5a5464','#c8c8d8')
    # el edificio que manda en cada región
    x,y=pos['bosque']; b.shadow(x+6,y+12,24,8,.6); b.part(b.blob([(x-14,y+12),(x-7,y-4),(x-9,y-18),(x+9,y-18),(x+7,y-4),(x+15,y+12)]),'#5a4234',8,2.4,3); hoja_(b,g,x,y-26,17,('#3a7040','#4e8a48','#2a5436','#6aa050'),26); [seta(b,x+k,y+13+abs(k)*.1,.7,c,LL) for k,c in((-20,'#58d8c8'),(20,'#a87af0'))]; brillo2(b,b.ell(x,y+4,3,5),(255,200,110)); LL.append((x,y+2,.6,(255,190,100)))
    x,y=pos['costa']; b.part(b.blob([(x-18,y+13),(x-12,y+4),(x+10,y+3),(x+18,y+13),(x,y+17)]),'#6c6a68',6,2,3); fx=faro(b,x,y+16,.62); LL.append((fx[0],fx[1],.9,(255,220,140)))
    x,y=pos['luna']; torii(b,x-14,y+12,.42)
    for i in range(4): q=(15,12.5,10,7.5)[i]; Y=y+12-i*10; X=x+18; b.part(b.poly([(X-q*.62,Y),(X+q*.62,Y),(X+q*.62,Y-7),(X-q*.62,Y-7)]),'#a83a34',3); brillo2(b,b.poly([(X-1.6,Y-1),(X+1.6,Y-1),(X+1.6,Y-5),(X-1.6,Y-5)]),(255,196,110)); b.part(b.blob([(X-q-1,Y-6),(X-q*.6,Y-9),(X,Y-12),(X+q*.6,Y-9),(X+q+1,Y-6),(X,Y-5.4)]),'#2c2430',3,.8,2)
    LL.append((x+18,y-8,.7,(255,170,90)))
    x,y=pos['fragua']; b.shadow(x+8,y+13,34,9,.6); b.part(b.poly([(x-32,y+13),(x-16,y-12),(x-9,y-26),(x+9,y-26),(x+17,y-10),(x+32,y+13)]),'#4e3c3a',20,3.4,4,tex=.15); brillo2(b,b.ell(x,y-25,8.6,3.2),(255,170,60)); brillo2(b,b.ell(x,y-25,4.6,1.7),(255,244,200)); [brillo2(b,b.line(P,3,1.6),(255,120,40)) for P in([(x-4,y-24),(x-8,y-10),(x-4,y),(x-10,y+12)],[(x+5,y-24),(x+9,y-8),(x+16,y+11)])]; LL.append((x,y-26,1.2,(255,120,40)))
    x,y=pos['ciudadela']; b.shadow(x+6,y+14,36,9,.6); b.part(b.blob([(x-32,y+15),(x-24,y+3),(x,y-1),(x+24,y+3),(x+33,y+15),(x,y+19)]),'#4a4452',8,3,3); [torre(b,x+a,y+c,q,k,'#5c5666','#33202c') for a,c,q,k in((-17,8,5,20),(17,8,5,20),(-8,5,5,30),(9,5,5,28),(0,10,7.4,40))]; brillo2(b,b.ell(x,y+8,2.8,4),(255,130,50)); LL.append((x,y-8,.9,(255,130,60)))
    a=b.poly([(x+30+p*.5,y-40+q*.5) for p,q in((-46,-10),(-30,-24),(-16,-8),(-6,-6),(0,-13),(8,-14),(4,-7),(12,-6),(26,-26),(46,-14),(34,-8),(26,2),(12,2),(4,6),(-4,14),(-3,5),(-14,2),(-30,-2))]); b.al[a]=(16,10,20); b.n[a]=(0,0,1)
    x,y=pos['fondo']; r=np.hypot(xx-x,(yy-y)/.62); an=np.arctan2((yy-y)/.62,xx-x); k=np.sin(an*3+r*.28); m=(r<46); b.al[m]=(mezcla(bandas(np.clip(r/46,0,1),8),('#02060c','#08182a','#12405a','#1f6a80'))[m]); m=(r<46)&(r>9)&(k>.62); b.e[m]=(70,190,200); m=(r<46)&(r>9)&(k>.9); b.e[m]=(200,250,244); [tentaculo_(b,x+s*26,y+8,s) for s in(-1,1)]; LL.append((x,y,1.3,(70,210,220)))
    out=render(b,(.42,.42,.54),[(x,y,24,80*k,tuple(np.array(c)/255*.8)) for x,y,k,c in LL],((-.5,-.7,.6),(.56,.54,.52)),q=11,vig=.55)
    for x,y,k,c in LL: glow(out,x,y,34*k,np.array(c)*.5,.8)
    nb=np.clip(nubes(W,H,40,sd+60)*1.9-.12,0,1)*np.clip(prof/30-.4,0,1); out+=bandas(nb,8)[...,None]*np.array((70,84,104)); return np.clip(out,0,255).astype('uint8')
def tentaculo_(b,x,y,s):
    from bestias import tentaculo; tentaculo(b,[(x,y+6),(x+s*4,y-8),(x+s*-3,y-20),(x+s*5,y-27)],7,2,'#3a4a78','#8a9ac0')
def camino_(w,h,sd): return None
def fondo_bosque():
    tam(640,820); g=random.Random(71); b=Buf(W,H); yy,xx=np.mgrid[0:H,0:W].astype(float); LL=[]; tierra(b,g,('#16241c','#1f3324','#2a432c','#365434'),2100); b.a[:]=True
    rio=np.abs(xx-330-90*np.sin(yy/150)-ns(40,2110)*60); m=rio<20; b.al[m]=mezcla(bandas(.3+ns(8,2111)*.6+rio/60,7),('#12384a','#1c5262','#2f7480'))[m]; b.n[m]=(0,-.1,1); b.al[(rio>=20)&(rio<24)]=(120,110,84)
    P=[(g.uniform(-10,W+10),g.uniform(0,H+20)) for _ in range(330)]
    for x,y in sorted(P,key=lambda p:p[1]):
        if rio[min(H-1,max(0,int(y))),min(W-1,max(0,int(x)))]<34: continue
        z=g.random(); (pino(b,g,x,y,g.uniform(1.5,2.5),g.choice(('#1f4430','#2a5638','#183828'))) if z<.7 else copa(b,g,x,y,g.uniform(1.5,2.2),('#2c5a34','#3c6e3c','#1f4430')) if z<.9 else seta(b,x,y,g.uniform(.9,1.5),g.choice(('#58d8c8','#a87af0')),LL))
    out=render(b,(.30,.36,.42),[(x,y,24,80*k*1.6,tuple(np.array(c)/255*.8)) for x,y,k,c in LL],((-.5,-.7,.6),(.40,.46,.40)),vig=.25)
    for x,y,k,c in LL: glow(out,x,y,46*k,np.array(c)*.4,.8)
    nb=np.clip(nubes(W,H,70,2130)*1.7,0,1); out+=bandas(nb,8)[...,None]*np.array((40,64,62)); return np.clip(out,0,255).astype('uint8')
def fondo_luna():
    tam(640,820); g=random.Random(72); b=Buf(W,H); yy,xx=np.mgrid[0:H,0:W].astype(float); LL=[]; tierra(b,g,('#2a1a26','#3c2430','#52303a','#683e40'),2200); b.a[:]=True
    # terrazas de arroz con agua que refleja la luna
    f=ns(120,2210)*1.4+ns(40,2211)*.5+yy/900; q=(f*9)%1; zo=ns(90,2213)+ns(30,2214)*.4>.10; m=(q<.34)&zo; b.al[m]=mezcla(bandas(.35+ns(9,2212)*.7+q,7),('#341a2e','#552636','#7c3a3c'))[m]; b.n[m]=(0,-.1,1); b.sp[m]=.8; m=(q>=.34)&(q<.40)&zo; b.al[m]=(96,68,60)
    P=[(g.uniform(-10,W+10),g.uniform(0,H+20)) for _ in range(120)]
    for i,(x,y) in enumerate(sorted(P,key=lambda p:p[1])):
        z=g.random()
        if i%30==14: torii(b,x,y,.72)
        elif z<.62: copa(b,g,x,y,g.uniform(1.6,2.5),g.choice((('#b84a68','#d87a90','#8a2c4c'),('#a83428','#c85a34','#7c2020'))))
        elif z<.78: b.part(b.line([(x,y),(x,y-26)],2.2),'#4a3038',1); b.part(b.blob([(x+1,y-26),(x+11,y-25),(x+12,y-10),(x+1,y-8)]),'#a82c30',2.4,1.6,3)
        else:
            b.shadow(x+2,y+1,9,4,.7); b.part(b.poly([(x-3,y),(x+3,y),(x+2,y-10),(x-2,y-10)]),'#6c6a74',2,1,2); brillo2(b,b.poly([(x-4,y-10),(x+4,y-10),(x+4,y-17),(x-4,y-17)]),(255,176,90)); b.part(b.blob([(x-8,y-16),(x,y-22),(x+8,y-16),(x,y-17)]),'#7c7a84',2.4,1,2); LL.append((x,y-13,.8,(255,160,80)))
    out=render(b,(.36,.28,.38),[(x,y,24,70,(1.,.55,.24)) for x,y,k,c in LL],((-.5,-.7,.6),(.46,.34,.34)),vig=.25)
    for x,y,k,c in LL: glow(out,x,y,34,(130,70,26),.8)
    nb=np.clip(nubes(W,H,70,2230)*1.7,0,1); out+=bandas(nb,8)[...,None]*np.array((74,34,46)); return np.clip(out,0,255).astype('uint8')
def fondo_ciudadela():
    tam(640,820); g=random.Random(73); b=Buf(W,H); yy,xx=np.mgrid[0:H,0:W].astype(float); LL=[]; tierra(b,g,('#17141e','#242029','#322c36','#423a44'),2300); b.a[:]=True
    r=np.abs(ns(110,2310)+ns(36,2311)*.4); m=r<.012; b.e[m]=(176,72,24); m=r<.006; b.e[m]=(240,150,60); m=(r>=.012)&(r<.028); b.al[m]=(60,24,20)
    P=[(g.uniform(-10,W+10),g.uniform(20,H+30)) for _ in range(105)]
    for i,(x,y) in enumerate(sorted(P,key=lambda p:p[1])):
        z=g.random()
        if z<.42: monte(b,g,x,y,g.uniform(14,26),g.uniform(20,40),'#4a4250','#8a8698' if g.random()<.3 else None)
        elif z<.62: torre(b,x,y,g.uniform(5,8),g.uniform(18,36),'#544c5c','#2c1c26')
        elif z<.82: b.shadow(x+3,y+2,18,5,.7); [b.part(b.poly([(x+k,y),(x+k,y-g.uniform(6,16)),(x+k+8,y-g.uniform(6,16)),(x+k+8,y)]),'#5c5464',3,2,3) for k in(-16,-6,4)]
        else: b.part(b.line([(x,y),(x+4,y-14),(x-2,y-26)],4,1.6),'#2c2228',2,1.4,2); b.part(b.line([(x+2,y-12),(x+12,y-22)],2.4,1),'#2c2228',1)
    y,x=np.mgrid[0:H,0:W]; out=render(b,(.36,.33,.44),[],((-.5,-.7,.6),(.42,.36,.40)),vig=.25); k=nd.gaussian_filter((r<.012).astype(float),9)*1.9; out+=bandas(np.clip(k,0,1),7)[...,None]*np.array((150,62,18))
    nb=np.clip(nubes(W,H,70,2330)*1.7,0,1); out+=bandas(nb,8)[...,None]*np.array((52,30,38)); return np.clip(out,0,255).astype('uint8')
def portada():
    tam(640,820); g=random.Random(81); yy,xx=np.mgrid[0:H,0:W].astype(float); LL=[]
    out=mezcla(bandas(.06+yy/300*.62+nubes(W,H,60,2400)*.42,16),('#070a18','#111732','#2a2450','#5a3664','#b05a5c')); out[yy>330]=(14,16,30)
    for _ in range(170): x,y=g.randrange(W),g.randrange(170); out[y,x]=np.array((220,220,255))*g.uniform(.35,1)
    d=np.hypot(xx-320,yy-84); m=d<66; cr=noise(H,W,17,2410)*.6+noise(H,W,6,2411)*.35; out[m]=mezcla(bandas(.72-cr*.8-(d/66)**4*.25,9),('#8a7a90','#c8b4a8','#f0e0c0','#fff6dc'))[m]; glow(out,320,84,190,(110,86,96),.9)
    n=nubes(W,H,44,2420); m=(np.abs(yy-126-n*30)<5+n*14)&(n>.02); out[m]=out[m]*.5+np.array([60,40,80])*.5
    # montes lejanos
    for y0,h,c,s1 in((250,70,(56,40,78),23),(276,56,(36,28,58),17)):
        t=y0-h*(.5+.5*np.sin(xx[0]/s1/2.6+s1)*np.sin(xx[0]/s1/1.1))-noise(1,W,9,s1)[0]*16; out[(yy>=t)&(yy<340)]=c
    b=Buf(W,H)
    # peñasco y castillo
    b.part(b.blob([(196,330),(214,268),(246,226),(286,206),(352,204),(394,224),(424,262),(446,330)]),'#3c3650',40,8,5,tex=.16); 
    for i in range(9): x=214+i*26; b.part(b.line([(x,328),(x+6,290+g.uniform(-8,8)),(x+2,250+g.uniform(0,14))],5,2),'#2c2840',2,2,3)
    for x,y,w,h in((258,222,9,44),(384,222,9,46),(280,214,11,64),(362,214,11,70),(300,212,9,50),(341,212,9,54),(320,216,15,92)): torre(b,x,y,w,h,'#5a5270','#2a2038',(255,190,96))
    b.part(b.poly([(250,226),(250,202),(394,202),(394,226)]),'#4e4664',4,2,3); [b.part(b.poly([(x,203),(x,195),(x+7,195),(x+7,203)]),'#5a5270',2) for x in range(250,392,13)]; brillo2(b,b.blob([(312,226),(312,212),(320,205),(328,212),(328,226)]),(255,180,80)); LL.append((320,214,1.4,(255,170,80)))
    # puente
    b.part(b.line([(320,228),(316,262),(330,300),(318,340)],9,18),'#7a6a72',4,2,3)
    # izquierda: bosque. derecha: torii y cerezos
    loma=b.blob([(-20,420),(-20,296),(60,284),(130,300),(200,322),(260,350),(320,372),(380,352),(440,324),(520,300),(600,288),(660,296),(660,420)])
    tb=Buf(W,H); tierra(tb,g,('#141f24','#1d2b30','#273a3a','#334846'),2500); m=(loma|(yy>348+noise(H,W,30,2510)*16)); b.shadow(320,336,150,14,.7)
    for k in('al','n'): getattr(b,k)[m]=getattr(tb,k)[m]
    b.a|=m; e=m&~nd.binary_erosion(m,iterations=2); b.al[e]*=.55
    for x,y in sorted([(g.uniform(-6,214),g.uniform(296,372)) for _ in range(46)],key=lambda p:p[1]): y>286+x*.16 and pino(b,g,x,y,g.uniform(1.6,2.7),g.choice(('#1f4438','#28543c','#183830')))
    torii(b,548,338,.95); cerezo(b,g,612,344,.95,d=-1); cerezo(b,g,470,352,.7)
    for x,y in((508,346),(588,350)): b.part(b.poly([(x-3,y),(x+3,y),(x+2,y-10),(x-2,y-10)]),'#6c6a74',2,1,2); brillo2(b,b.poly([(x-4,y-10),(x+4,y-10),(x+4,y-17),(x-4,y-17)]),(255,176,90)); b.part(b.blob([(x-8,y-16),(x,y-22),(x+8,y-16),(x,y-17)]),'#7c7a84',2.4,1,2); LL.append((x,y-13,.8,(255,160,80)))
    # suelo de abajo: claro del bosque, hoguera y las armas del grupo
    s=(np.abs(xx-320-40*np.sin(yy/70)-noise(H,W,20,2520)*20)<14+(yy-356)*.09)&m; b.al[s]=b.al[s]*.4+np.array([92,78,72])*.6
    for x,y in sorted([(g.choice((g.uniform(-10,190),g.uniform(450,650))),g.uniform(390,820)) for _ in range(90)],key=lambda p:p[1]): pino(b,g,x,y,g.uniform(2.2,4.2),g.choice(('#183830','#1f4438','#142c2a')))
    for _ in range(90): x,y=g.uniform(190,450),g.uniform(380,H); hierba(b,g,x,y,g.uniform(5,9),g.choice(('#2f4a3c','#3c5a44')),4)
    x,y=320,706; b.shadow(x,y+4,60,16,.5); [b.part(b.line(q,7),'#5a3c2c',3,1.4,2) for q in([(x-24,y+8),(x+20,y-4)],[(x-20,y-5),(x+24,y+7)])]
    for w,h,c in((16,44,(214,74,24)),(11,31,(255,160,52)),(6,18,(255,246,200))): brillo2(b,b.blob([(x-w,y),(x-w*.8,y-h*.4),(x-w*.2,y-h*.8),(x+w*.2,y-h),(x+w*.7,y-h*.5),(x+w,y),(x,y+5)]),c)
    LL.append((x,y-14,3.,(255,150,60)))
    b.part(b.poly([(248,716),(252,716),(257,668),(251,660),(246,668)]),'#c8d4e8',2,sp=1); b.part(b.line([(240,672),(262,674)],4),'#c9973c',2,sp=1); b.part(b.line([(252,672),(253,656)],4.4),'#5a3428',2); b.part(b.ell(394,704,17,18),'#8a3038',9,1.4,3,sp=.6); b.part(b.ell(394,704,17,18)&~b.ell(394,704,14,15),'#c9973c',2,sp=1); b.part(b.ell(394,704,5,5),'#c9973c',3,sp=1)
    b.part(b.line([(376,726),(412,640)],4),'#6b4a38',2,1,2); brillo2(b,b.ell(413,636,5,6),(150,130,255)); LL.append((413,636,.7,(140,120,255)))
    z=render(b,(.34,.34,.52),[(x,y,34,110*k,tuple(np.array(c)/255*1.05)) for x,y,k,c in LL]+[(320,80,120,330,(.40,.36,.42))],((-.2,-.85,.5),(.36,.36,.50)),q=11,vig=0); out[b.a]=z[b.a]
    for x,y,k,c in LL: glow(out,x,y,46*k,np.array(c)*.5,.85)
    nb=np.clip(nubes(W,H,60,2530)*1.7+.1,0,1)*np.clip(1-np.abs(yy-300)/90,0,1); out+=bandas(nb,8)[...,None]*np.array((76,66,104))
    q=lambda L,k: [(x0+a*k,y0+c*k) for a,c in L]; x0,y0=404,66; a=b.poly(q([(-46,-10),(-30,-24),(-16,-8),(-6,-6),(0,-13),(8,-14),(4,-7),(12,-6),(26,-26),(46,-14),(34,-8),(26,2),(12,2),(4,6),(-4,14),(-3,5),(-14,2),(-30,-2)],.9)); out[a]=(12,8,22)
    for _ in range(34): x,y=g.randrange(150,490),g.randrange(400,790); glow(out,x,y,3.4,np.array((190,240,120))*.9,.8)
    return np.clip(out,0,255).astype('uint8')
V_={'ciudadela':(98,185),'fondo':(268,180),'luna':(92,330),'fragua':(266,325),'bosque':(98,475),'costa':(262,470)}
H__={'bosque':(116,112),'costa':(120,222),'luna':(322,108),'fragua':(318,222),'ciudadela':(530,110),'fondo':(528,222)}
HAZ={'mundo-v':lambda:dibujo(360,900,V_,3000),'mundo-h':lambda:dibujo(640,360,H__,3100),'fondo-bosque':fondo_bosque,'fondo-luna':fondo_luna,'fondo-ciudadela':fondo_ciudadela,'portada':portada}
if __name__=='__main__':
    for n in sys.argv[1:] or HAZ: guarda(n,HAZ[n]())
