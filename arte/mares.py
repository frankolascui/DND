# Escenarios de la expedición: costa bajo la tormenta, el fondo del mar y el gran fondo del mapa.
#   python3 mares.py [costa|abismo|travesia]  ->  ../cliente/src/arte/*.png
import sys
from motor import *
from jefe import cadena
from resto import guarda
W,H,HW=640,360,118
def grano(out,a=5):
    yy,xx=np.mgrid[0:out.shape[0],0:out.shape[1]]; return out+(BAY[yy%4,xx%4]*a)[...,None]
def bandas(a,q=14):
    yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]; return np.floor(np.clip(a,0,1)*q+BAY[yy%4,xx%4]+.5)/q
def mezcla(k,cols):
    k=np.clip(k,0,1)*(len(cols)-1); i=np.clip(k.astype(int),0,len(cols)-2); f=(k-i)[...,None]; C=np.array([hx(c) for c in cols]); return C[i]*(1-f)+C[i+1]*f
def nubes(w,h,s,sd): return noise(h,w,s,sd)*.6+noise(h,w,s/2,sd+1)*.3+noise(h,w,s/4.5,sd+2)*.18
def cielo(w,h,horizonte,sd=0):
    yy,xx=np.mgrid[0:h,0:w].astype(float); k=yy/horizonte; n=nubes(w,h,46,900+sd)+.12*np.sin(yy/9+nubes(w,h,30,930+sd)*9)
    out=mezcla(bandas(.18+k*.55+n*.8,16),('#0b1022','#16203c','#25365a','#3f5a7c','#7f9aa8')); luz=np.clip(1-np.hypot((xx-w*.62)/(w*.34),(yy-horizonte)/(horizonte*.55)),0,1); return out+bandas(luz,9)[...,None]*np.array((70,74,58))
def mar(out,y0,y1,sd=1):
    h,w=out.shape[:2]; yy,xx=np.mgrid[0:h,0:w].astype(float); t=(yy-y0)/(y1-y0); m=(yy>=y0)&(yy<y1); on=np.sin(yy*(.9-.5*t)+noise(h,w,26,950+sd)*14+np.sin(xx/17)*.6)*.5+noise(h,w,7,960+sd)
    c=mezcla(bandas(.25+t*.2+on*.35,12),('#0a1a2c','#123048','#1d4a62','#3c7486','#a8cdd0')); out[m]=c[m]; e=m&(on>.62+.1*t); out[e]=np.array((170,206,208))*.8
def faro(b,x,y,k=1.):
    P=lambda pts:[(x+a*k,y+c*k) for a,c in pts]; b.part(b.blob(P([(-40,6),(-26,-10),(-6,-16),(14,-14),(30,-6),(42,6)])),'#2c3448',8*k,3,4); b.part(b.poly(P([(-10,-12),(-6.5,-66),(6.5,-66),(10,-12)])),'#b9b4b0',9*k,1,3,tex=.1)
    for i in range(3): b.part(b.poly(P([(-9.4+i*.9,-20-i*17),(-8.6+i*.9,-29-i*17),(8.6-i*.9,-29-i*17),(9.4-i*.9,-20-i*17)])),'#7c3a40',8*k,1,3,ol=.7)
    b.part(b.poly(P([(-10,-66),(10,-66),(9,-69),(-9,-69)])),'#4a4658',2); b.part(b.poly(P([(-6,-69),(6,-69),(6,-80),(-6,-80)])),'#ffe9a0',2,emi=1); b.part(b.poly(P([(-8,-80),(8,-80),(0,-90)])),'#7c3a40',3); return (x,y-74*k)
def haz(out,x,y,a,ab,L,c,p=.5):
    yy,xx=np.mgrid[0:out.shape[0],0:out.shape[1]].astype(float); an=np.arctan2(yy-y,xx-x); d=np.hypot(xx-x,yy-y); q=np.clip(1-np.abs(np.angle(np.exp(1j*(an-a))))/ab,0,1)*np.clip(1-d/L,0,1); out+=bandas(q*p,9)[...,None]*np.array(c)
def farol(b,x,y,LL,k=1.,c=(255,190,90)):
    b.part(b.poly([(x-5*k,y-14*k),(x+5*k,y-14*k),(x+3*k,y-18*k),(x-3*k,y-18*k)]),'#6b5138',1.5,sp=.8); m=b.poly([(x-4*k,y-14*k),(x+4*k,y-14*k),(x+5*k,y),(x-5*k,y)]); b.a|=m; b.e[m]=c; q=b.ell(x,y-7*k,2.4*k,4*k); b.e[q]=(255,250,226); b.part(b.poly([(x-6*k,y),(x+6*k,y),(x+5*k,y+3*k),(x-5*k,y+3*k)]),'#6b5138',1.5,sp=.8); [b.part(b.line([(x+s*4.4*k,y-14*k),(x+s*5*k,y)],1),'#6b5138',1) for s in(-1,1)]; LL.append((x,y-7*k,k,c))
def suelo(b,g,paleta,hueco,ol=.72,tex=.13):
    yy=np.mgrid[0:H,0:W][0]
    for j in range(-1,11):
        for i in range(-1,21):
            x,y=i*32,HW+j*24; base=hx(g.choice(paleta))*g.uniform(.84,1.12); R=[(0,0,32,24)]
            if g.random()<hueco: a=g.randint(10,21); R=[(0,0,a,24),(a,0,32,24)]
            for x0,y0,x1,y1 in R:
                c=[(x+x0+g.uniform(.5,2),y+y0+g.uniform(.5,2)),(x+x1-g.uniform(.5,2),y+y0+g.uniform(.5,2)),(x+x1-g.uniform(.5,2),y+y1-g.uniform(.5,2)),(x+x0+g.uniform(.5,2),y+y1-g.uniform(.5,2))]
                b.part(b.poly(c)&(yy>=HW),base*g.uniform(.92,1.07),2.4,1.8,3,tex=tex,ol=ol,ao=1,sp=.25)
def tablas(b,g):
    yy=np.mgrid[0:H,0:W][0]
    for j in range(0,22):
        y=HW+j*12-1; x=-g.randint(0,90)
        while x<W:
            w=g.randint(70,150); c=hx(g.choice(('#5a4a48','#4d4244','#665350','#54484c')))*g.uniform(.85,1.12)
            if g.random()>.04:
                m=b.poly([(x+.6,y+g.uniform(0,1.4)),(x+w-.8,y+g.uniform(0,1.4)),(x+w-.8,y+11.4),(x+.6,y+11.4)])&(yy>=HW); b.part(m,c,2.2,1.6,3,tex=.16,ol=.55,ao=1,sp=.35)
                for _ in range(2): v=b.line([(x+g.uniform(4,20),y+g.uniform(3,9)),(x+w*.5,y+g.uniform(3,9)),(x+w-g.uniform(4,20),y+g.uniform(3,9))],1)&m; b.al[v]*=.74
                b.px([(x+3,y+3),(x+3,y+8),(x+w-4,y+3),(x+w-4,y+8)],'#20202c')
            x+=w
def charcos(b,g,n,c,sp=1.):
    yy,xx=np.mgrid[0:H,0:W]; m=(noise(H,W,34,g.randint(1,999))+noise(H,W,13,g.randint(1,999))*.4>n)&(yy>HW+6); e=m&~nd.binary_erosion(m); b.al[m]=b.al[m]*.35+hx(c)*.65; b.n[m]=(0,-.15,1); b.sp[m]=sp; b.al[e]*=.6; return m
def costa():
    g=random.Random(21); b=Buf(W,H); yy,xx=np.mgrid[0:H,0:W]; LL=[]; tablas(b,g); m=charcos(b,g,.17,'#2f5268')
    a=(noise(H,W,10,77)>.2)&(noise(H,W,2,78)>-.05)&(yy>HW)&~m; b.al[a]=b.al[a]*.5+np.array([52,84,66])*.5; b.a[:]=False; b.a[HW:]=True
    # barandilla rota, postes y restos
    b.part((yy>=HW-4)&(yy<HW+3),'#6b5a54',2.4,1,3,ol=.5,sp=.3); b.al[(yy>=HW+3)&(yy<HW+11)]*=.5
    for i,x in enumerate(range(16,640,38)):
        if i in(4,5,11): continue
        h=g.randint(20,27); b.part(b.poly([(x-3.5,HW),(x-3,HW-h),(x+3,HW-h-g.randint(0,3)),(x+3.5,HW)]),'#6b5a54',3,1.4,2,tex=.15)
        if i not in(3,10,16): b.part(b.line([(x,HW-h+5),(x+19,HW-h+8+g.uniform(-1,2)),(x+38,HW-h+5)],2.2),'#8c7a5c',1.1,1,2)
    for x,h in((70,92),(300,100),(560,94)):
        b.shadow(x+6,HW+10,18,7,.8); b.part(b.poly([(x-6,HW+9),(x-4.5,HW-h),(x+4.5,HW-h),(x+6,HW+9)]),'#5a4a48',5,1.6,3,tex=.16); b.part(b.line([(x,HW-h+4),(x+16,HW-h),(x+20,HW-h+4)],4),'#5a4a48',2,1,2)
        for r in range(4): b.part(b.poly([(x-6,HW-22-r*3),(x+6,HW-24-r*3),(x+6,HW-22-r*3),(x-6,HW-20-r*3)]),'#a08a64',1,ol=.8)
        cadena(b,[(x+18,HW-h+3),(x+18,HW-h+14)],4); farol(b,x+18,HW-h+34,LL,1.25)
    def barril(x,y): b.shadow(x+3,y+3,13,5,.8); b.part(b.blob([(x-8,y),(x-10,y-10),(x-8,y-20),(x+8,y-20),(x+10,y-10),(x+8,y)]),'#6b4a38',7,1.4,3,tex=.14); [b.part(b.poly([(x-10,y-k),(x+10,y-k),(x+10,y-k+2.4),(x-10,y-k+2.4)]),'#565a6b',1,sp=.8) for k in(6,16)]; b.part(b.ell(x,y-20,8,2.6),'#8c6a4c',2)
    barril(150,HW+14); barril(168,HW+18); barril(438,HW+13); barril(622,352); barril(604,358)
    for x,y in((236,HW+12),(500,HW+14)):
        for k in range(4): b.part(b.ell(x,y-k*2.4,13-k*.7,5)&~b.ell(x,y-k*2.4-.5,6,2),'#b09a6c',2,.8,1.5,ol=.55)
    for x,y,r in((10,340,16),(30,352,12),(330,356,9)): b.part(b.blob([(x-r,y+r*.6),(x-r*.7,y-r*.5),(x+r*.2,y-r*.8),(x+r,y),(x+r*.8,y+r*.7)]),'#4a5268',r*.6,3,3,tex=.15)
    f=Buf(W,H); fx=faro(f,486,96,.86)
    out=cielo(W,H,96); mar(out,92,HW+2); 
    for x,a in((210,-.25),(236,.12)): q=f.line([(x,106),(x+a*70,34)],3.4); f.part(q,'#1a2236',2,ol=1); q=f.line([(x-14+a*40,58),(x+18+a*40,50)],2); f.part(q,'#1a2236',1,ol=1)
    f.part(f.blob([(176,108),(190,96),(240,100),(282,92),(270,110)]),'#1a2236',5,2,3,ol=1)
    r=render(f,(.34,.38,.52),[(fx[0],fx[1],20,60,(1.,.8,.4))],((-.4,-.7,.6),(.3,.34,.42)),vig=0); out[f.a]=r[f.a]
    haz(out,*fx,math.pi*.98,.13,420,(255,226,150),.75); haz(out,*fx,-.12,.16,260,(255,226,150),.6); glow(out,*fx,34,(200,150,70),.9)
    s=render(b,(.36,.42,.58),[(x,y,34,150,(1.15,.72,.3)) for x,y,k,c in LL]+[(486,HW,60,240,(.24,.26,.24))],((-.35,-.85,.55),(.34,.42,.52)),q=11,vig=.45); out[b.a]=s[b.a]
    for x,y,k,c in LL: glow(out,x,y,52,(140,84,28),.8)
    nb=np.clip(nubes(W,H,40,300)*1.6+.05,0,1)*np.clip(1-np.abs(yy-HW-6)/46,0,1); out+=bandas(nb,8)[...,None]*np.array((52,66,82)); return np.clip(out,0,255).astype('uint8')
def coral(b,g,x,y,h,c,LL):
    def rama(x,y,a,L,w):
        if L<4: brillo=b.ell(x,y,1.8,1.8); b.a|=brillo; b.e[brillo]=hx(c)*1.15; return
        x2,y2=x+math.cos(a)*L,y+math.sin(a)*L; b.part(b.line([(x,y),(x2,y2)],w,w*.75),hx(c)*.62,w*.5,.8,2,emi=.12); [rama(x2,y2,a+s*g.uniform(.3,.62),L*g.uniform(.62,.8),w*.72) for s in(-1,1)]
    rama(x,y,-math.pi/2+g.uniform(-.15,.15),h*.36,max(2.4,h*.11)); LL.append((x,y-h*.6,h/60,tuple(hx(c))))
def abismo():
    g=random.Random(33); b=Buf(W,H); yy,xx=np.mgrid[0:H,0:W]; LL=[]; suelo(b,g,('#46526e','#3c4a66','#525a78','#364660'),.4); m=charcos(b,g,.24,'#16384a')
    gr=np.abs(noise(H,W,26,411)+noise(H,W,9,412)*.5); zo=(noise(H,W,60,415)+noise(H,W,22,416)*.4>.02)&(yy>HW+4); v=(gr<.006)&zo; b.e[v]=(60,210,214); v=(gr<.016)&zo&~v; b.al[v]*=.45
    CX,CY=464,226
    for r0,r1,n,c in((93,99,60,'#7a8cb0'),(70,75,46,'#5a7a92'),(34,38,26,'#7a8cb0')):
        for i in range(n):
            a,q=i/n*math.tau,(i+.8)/n*math.tau; b.part(b.poly([(CX+r*math.cos(t),CY+r*.66*math.sin(t)) for r,t in((r0,a),(r1,a),(r1,q),(r0,q))]),hx(c)*g.uniform(.8,1.1),1.4,1,3,ol=.7,ao=1)
    for i in range(8): a=i/8*math.tau; x,y=CX+84*math.cos(a),CY+84*.66*math.sin(a); q=b.ell(x,y,3.6,2.6); b.e[q]=(90,226,226)
    b.a[:]=False; b.a[HW-2:]=True; b.al[(yy>=HW)&(yy<HW+12)]*=.6; b.part((yy>=HW-6)&(yy<HW+3),'#4a5674',3,2,3,ol=.5)
    # costillas gigantes
    for x,s,h in((40,1,126),(128,1,118),(216,1,104),(424,-1,104),(512,-1,118),(600,-1,126)):
        b.shadow(x,HW+8,20,7,.8); b.part(b.line([(x,HW+9),(x-s*10,HW-44),(x+s*8,HW-h+16),(x+s*46,HW-h-6)],17,5),'#b8b8a8',7,2,3,tex=.12)
        for k in range(3): v=b.line([(x-s*4,HW-8-k*24),(x-s*1,HW-20-k*24)],1); b.al[v]*=.6
    for x,h,c in((76,58,'#ff6aa8'),(92,34,'#ff9a6a'),(176,44,'#58e6d8'),(262,66,'#a87aff'),(280,36,'#58e6d8'),(384,50,'#ff6aa8'),(470,40,'#58e6d8'),(556,62,'#a87aff'),(576,34,'#ff9a6a')): coral(b,g,x,HW+4,h,c,LL)
    for x,y in((330,56),(150,40),(500,46)): cadena(b,[(x,-4),(x+2,y-20)],5); farol(b,x+2,y,LL,1.2,(130,230,255))
    for x,y in((24,336),(610,340),(318,352)): b.shadow(x+3,y+7,15,5,.7); b.part(b.blob([(x-12,y),(x-8,y-12),(x+4,y-14),(x+13,y-5),(x+9,y+5),(x-4,y+8)]),'#c4c2b0',8,1,2); [b.part(b.ell(x+k,y-3,3.2,3.6),'#141824',1) for k in(-3,6)]
    out=mezcla(bandas(.5-yy/HW*.42+nubes(W,H,44,700)*.5,14),('#04070f','#081524','#0e2a3c','#1a4a5c')); 
    for x,y,k in((330,66,1.),):  # algo enorme mira desde lejos
        for s in(-1,1): e=np.hypot((xx-x-s*34)/11,(yy-y)/6.5); out[e<1]=(96,196,190); out[e<.72]=(190,255,240); out[(np.abs(xx-x-s*34)<2)&(np.abs(yy-y)<6)]=(4,12,18); glow(out,x+s*34,y,30,(20,90,90),.8)
    for _ in range(170): x,y=g.randrange(W),g.randrange(HW); out[y,x]=np.array((90,200,200))*g.uniform(.3,1)
    s=render(b,(.34,.42,.60),[(x,y,30,120*max(k,.8),tuple(np.array(c)/255*1.0)) for x,y,k,c in LL]+[(CX,CY,50,150,(.1,.5,.52))],((-.3,-.8,.6),(.26,.38,.50)),q=11,vig=.5); out[b.a]=s[b.a]
    for x,y,k,c in LL: glow(out,x,y,44*max(.7,k),np.array(c)*.42,.8)
    nb=np.clip(nubes(W,H,44,310)*1.5,0,1)*np.clip(1-np.abs(yy-HW-14)/70,0,1); out+=bandas(nb,8)[...,None]*np.array((26,70,78)); return np.clip(out,0,255).astype('uint8')
def travesia():
    w,h=640,820; g=random.Random(5); yy,xx=np.mgrid[0:h,0:w].astype(float); out=cielo(w,h,168,40); y0=164
    t=(yy-y0)/(h-y0); n=nubes(w,h,60,500); agua=mezcla(bandas(1-np.clip(t*1.05,0,1)**.6+n*.22,18),('#02040a','#050d1a','#0a2034','#123c54','#1f6276','#4a94a0')); m=yy>=y0; out[m]=agua[m]
    for k in range(9): x=40+k*72+g.uniform(-20,20); e=np.abs(xx-x-(yy-y0)*(.28+.03*k%3)); q=np.clip(1-e/(9+t*46),0,1)*np.clip(1-t*2.2,0,1)*m; out+=bandas(q*.5,8)[...,None]*np.array((70,120,116))
    s=(np.abs(yy-y0-np.sin(xx/11)*1.6-np.sin(xx/29)*2.2)<1.3); out[s]=(196,226,220); s=(np.abs(yy-y0-4-np.sin(xx/13+1)*1.8)<.8); out[s]=(110,170,176)
    b=Buf(w,h); fx=faro(b,320,166,1.35)
    # paredes de roca y ruinas que se cierran hacia abajo
    for sd in(-1,1):
        for k in range(26):
            y=y0+30+k*25; an=20+k*3.1+g.uniform(0,26); x=(0 if sd<0 else w); r=g.uniform(24,40); b.part(b.blob([(x,y-r),(x-sd*an,y-r*.6+g.uniform(-6,6)),(x-sd*(an+r*.4),y+g.uniform(-6,6)),(x-sd*an*.8,y+r*.7),(x,y+r)]),hx('#34506a')*(1-k/40),12,5,4,tex=.16)
    for x,y,a,k in((470,330,.16,1.),(150,470,-.2,1.1),(500,610,.1,1.2)):
        b.T(0,0,math.degrees(a),x,y); c=hx('#5a7484')*(1.05-y/1100)
        for i in range(3): b.part(b.poly([(x-40+i*34,y+30),(x-40+i*34,y-34),(x-28+i*34,y-34),(x-28+i*34,y+30)]),c,6,2,3,tex=.12)
        b.part(b.poly([(x-48,y-34),(x+48,y-34),(x+40,y-46),(x-40,y-46)]),c,5,2,3,tex=.12); b.part(b.poly([(x-40,y-46),(x+40,y-46),(x,y-66)]),c,6,2,3,tex=.12); b.F()
    sil=Buf(w,h); P=[(120+i*14,700+math.sin(i/3.2)*26) for i in range(32)]; sil.part(sil.line(P,46,10),'#0a1c2c',18,3,5,ol=.8)
    r=render(sil,(.7,.8,.95),[],((-.2,-.8,.6),(.3,.5,.55)),vig=0); q=sil.a; out[q]=out[q]*.35+r[q]*.65
    for x in(132,152): e=np.hypot(xx-x,yy-690); out[e<4]=(150,255,240); glow(out,x,690,22,(20,110,110),.9)
    r=render(b,(.42,.50,.66),[(fx[0],fx[1],30,150,(1.,.75,.35))],((-.35,-.8,.6),(.42,.52,.58)),vig=0); k=np.clip(1.15-t*.75,.3,1)[...,None]; out[b.a]=(r*np.where(yy[...,None]<y0,1,k))[b.a]
    haz(out,*fx,math.pi*1.04,.11,420,(255,226,150),.8); haz(out,*fx,-.2,.13,420,(255,226,150),.8); glow(out,*fx,60,(210,150,70),.9)
    for _ in range(420): x,y=g.randrange(w),g.randrange(y0+16,h); out[y,x]+=np.array((90,190,190))*g.uniform(.2,.9)
    for _ in range(26): x,y=g.randrange(w),g.randrange(y0+120,h); glow(out,x,y,g.uniform(4,9),np.array(g.choice(((60,220,210),(200,90,160),(110,120,240))))*.9,.9)
    return np.clip(out,0,255).astype('uint8')
if __name__=='__main__':
    for n in sys.argv[1:] or ['costa','abismo','travesia']: guarda({'costa':'sala-costa','abismo':'sala-abismo'}.get(n,n),globals()[n]())
