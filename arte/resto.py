# Fondo, objetos del escenario, efectos, dados e interfaz.
#   python3 resto.py  ->  ../cliente/src/arte/*.png
import sys
from motor import *
import sala as S
from sprites import SAL, cuadro, hoja
import heroes as H
from fuentes import crear
RG=random.Random(4)
def guarda(n,a): Image.fromarray(a).save(f'{SAL}/{n}.png'); print(n,a.shape[1],a.shape[0])
def png(n,cs): hoja(n,cs)
CAL=dict(amb=(.5,.48,.58),key=((-.45,-.8,.65),(.7,.66,.62)))
# ---------- objetos ----------
def llama(b,x,y,k,t,f=0):
    for w,h,c in((6,13,(236,92,24)),(4.2,10,(255,162,46)),(2.5,6.5,(255,232,140))):
        s=math.sin(t*1.57+f)*1.6; a=1+math.sin(t*1.57+f*2)*.14
        m=b.blob([(x-w*k,y-k),(x-w*.9*k,y-h*.45*k),(x-w*.2*k+s*.5,y-h*.7*k*a),(x+w*.1*k+s,y-h*1.25*k*a),(x+w*.7*k,y-h*.6*k),(x+w*k,y-k),(x,y+2.5*k)]); b.e[m]=c; b.a|=m
def brasero(t,vol=False):
    b=Buf(56,64); x,y=28,42
    if vol: b.T(6,6,78,28,50)
    for s in(-1,0,1): b.part(b.line([(x+s*5,y+2),(x+s*11,y+15)],2.4),'#565a6b',1.2,sp=.7)
    b.part(b.blob([(x-14,y-7),(x+14,y-7),(x+10,y+3),(x,y+7),(x-10,y+3)]),'#6d6a7c',5,.8,2,sp=.8); b.part(b.poly([(x-15,y-9),(x+15,y-9),(x+15,y-5),(x-15,y-5)]),'#b98a34',2,sp=1)
    for i in range(5): b.part(b.poly([(x-13+i*6,y-5),(x-9+i*6,y-5),(x-11+i*6,y-1)]),'#b98a34',1,sp=1,ol=.8)
    if vol:
        b.F()
        for i in range(9): e=b.ell(34+i*2.3,54+(i%3)*2,2.2,1.6); b.e[e]=(150,50,20) if i%2 else (84,30,24); b.a|=e
        return b
    for i in range(7): e=b.ell(x-9+i*3,y-10-(i%2),2.2,1.8); b.e[e]=(200,70,24) if i%2 else (120,34,20); b.a|=e
    llama(b,x-6,y-10,1.1,t,1); llama(b,x+6,y-10,1.,t,3); llama(b,x,y-11,1.75,t); return b
def columna(rota):
    b=Buf(64,132); g=random.Random(9); cx,w,y1=32,13,122; y0=88 if rota else 8; Y,X=np.mgrid[0:132,0:64]
    P=[(cx-w,y1),(cx-w,y0)]+([(cx-w+i*w*2/6,y0+g.uniform(-9,6)) for i in range(1,6)] if rota else [])+[(cx+w,y0),(cx+w,y1)]
    m=b.part(b.poly(P),'#8f8aa6',w*.95,1.6,3,tex=.12)
    for i in range(-2,3): q=m&(abs(X-(cx+i*w*.38))<.6); b.al[q]*=.58; q=m&(abs(X-(cx+i*w*.38)-1)<.6); b.al[q]*=1.18
    for y in range(y1-22,y0+6,-27): b.al[m&(Y==y)]*=.45
    for h,e,yy0 in((8,5,y1),(5,2.5,y1-8)): b.part(b.poly([(cx-w-e,yy0-h),(cx+w+e,yy0-h),(cx+w+e+1,yy0+2),(cx-w-e-1,yy0+2)]),'#a19cb6',3,1,3,sp=.15)
    if not rota:
        for h,e,yy0 in((6,2.5,y0+12),(7,6,y0+6)): b.part(b.poly([(cx-w-e,yy0-h),(cx+w+e,yy0-h),(cx+w+e-2,yy0+1),(cx-w-e+2,yy0+1)]),'#a19cb6',3,1,3,sp=.15)
    q=(noise(132,64,4,9)>.05)&m&(Y>y1-40); b.al[q]=b.al[q]*.4+np.array([64,94,52])*.6
    return b
def lava(t):
    b=Buf(32,24); g=random.Random(3); m=b.blob([(3,6),(12,1),(24,3),(30,10),(27,20),(15,23),(4,18)]); b.part(m,'#2a1518',3,2,3); k=noise(24,32,4,5)+math.sin(t*2.1)*.07; i=nd.binary_erosion(m,iterations=2)
    for u,c in((-.2,(150,40,18)),(-.02,(226,84,24)),(.14,(255,160,52)),(.3,(255,232,140))): b.e[i&(k>u)]=c
    return b
def losa():
    b=Buf(16,14); from_=__import__('jefe'); from_.roca(b,8,7,6,5,3,grietas=0); return b
# ---------- efectos (colores puros, sin luz) ----------
def lienzo(w,h): return np.zeros((h,w,4),'uint8')
def pinta(a,m,c): a[m]=(*c,255)
def rej(w,h): return np.mgrid[0:h,0:w][::-1].astype(float)
def tajo(i,cols=((196,70,26),(255,150,56),(255,226,150),(255,255,246))):
    a=lienzo(112,112); x,y=rej(112,112); A=np.degrees(np.arctan2(y-56,x-40)); d=np.hypot(x-40,y-56); a0,a1=((-100,-40),(-95,20),(-85,70),(-30,80),(30,85))[i]; t=np.clip((A-a0)/(a1-a0),0,1)
    for r,w,c in zip((60,59,58,57),(18,13,8,3.5),cols): ww=w*np.sin(t*np.pi)**.8*(1,1,1,.7,.35)[i]; pinta(a,(A>a0)&(A<a1)&(d<r)&(d>r-ww),c)
    return a
def estrella(i,cols=((255,170,70),(255,232,160),(255,255,246)),n=16,R=40):
    g=random.Random(i+5); a=lienzo(96,96); b=Buf(96,96); k=(.55,1,1.15,1.2)[i]; w0=(3,3.2,1.8,.9)[i]; r0=(0,0,16,26)[i]
    for j in range(n):
        t=j/n*math.tau+g.uniform(-.12,.12); r=g.uniform(.5,1)*R*k; u=(math.cos(t),math.sin(t)); w=g.uniform(.6,1)*w0; o=(48+u[0]*r0,48+u[1]*r0)
        pinta(a,b.poly([(o[0]-u[1]*w,o[1]+u[0]*w),(48+u[0]*r,48+u[1]*r),(o[0]+u[1]*w,o[1]-u[0]*w)]),cols[j%2])
    if i<2: pinta(a,b.ell(48,48,(9,12)[i],(9,12)[i]),cols[1]); pinta(a,b.ell(48,48,(6,8)[i],(6,8)[i]),cols[2])
    return a
def explosion(i):
    a=lienzo(112,112); x,y=rej(112,112); d=np.hypot(x-56,(y-60)*1.1)+noise(112,112,9,20+i)*26+noise(112,112,4,40+i)*10; R=(18,34,44,48,50,50)[i]; hueco=(0,0,0,18,32,42)[i]
    for k,c in((1,(92,60,70)),(.9,(190,64,24)),(.76,(255,140,44)),(.55,(255,216,110)),(.34,(255,252,226))):
        if i>=3 and k<.6: continue
        pinta(a,(d<R*k)&(d>hueco*(2-k)),c if i<4 or k==1 else (90,56,60))
    return a
def proyectil(c1,c2,c3,i,cola=16):
    a=lienzo(44,24); b=Buf(44,24); s=(-1,0,1)[i%3]
    for r,x0,c in((6,cola*.2,c1),(4.4,cola*.5,c2),(2.6,cola*.9,c3)): pinta(a,b.blob([(34+r*.6,12),(32,12-r),(24,12-r*.8+s),(x0+4,12+s*1.5),(24,12+r*.8+s),(32,12+r)]),c)
    return a
def rayo_luz(i):
    a=lienzo(56,150); b=Buf(56,150); w=(3,12,15,9,3)[i]
    for k,c in((1,(255,214,110)),(.62,(255,240,180)),(.3,(255,255,250))): pinta(a,b.poly([(28-w*k,0),(28+w*k,0),(28+w*k*1.2,136),(28-w*k*1.2,136)]),c); 
    for r,c in((1.7,(255,214,110)),(1.1,(255,248,214))): pinta(a,b.ell(28,136,w*r,w*r*.45),c)
    x,y=rej(56,150); a[...,3]=np.where((a[...,3]>0)&((BAY[(y.astype(int))%4,(x.astype(int))%4]+.47)<(.55,1,1,.8,.4)[i]),235,0); return a
def martillo():
    b=Buf(52,52); b.part(b.line([(12,44),(30,20)],4),'#f3d27a',2,emi=.6); b.part(b.poly([(18,14),(32,4),(46,20),(32,30)]),'#ffe9a8',5,sp=1,emi=.75); b.part(b.line([(22,17),(36,27)],2),'#d8a83c',1,emi=.6); return cuadro(b)
def circulo(i):
    a=lienzo(112,72); x,y=rej(112,72); d=np.hypot((x-56)/54,(y-36)/34); A=np.arctan2((y-36)/34,(x-56)/54)+i*.26; c=(255,255,255)
    pinta(a,(abs(d-.94)<.025)|(abs(d-.74)<.02)|((d<.94)&(d>.74)&(np.abs(np.sin(A*6))<.12)),c)
    for k in range(2): 
        t=np.stack([np.cos(A+k*math.pi/3)*d,np.sin(A+k*math.pi/3)*d]); e=np.max([t[0]*math.cos(j*2.094)+t[1]*math.sin(j*2.094) for j in range(3)],0); pinta(a,abs(e-.37)<.02,c)
    return a
def luz():
    x,y=rej(160,160); k=np.clip(1-np.hypot(x-80,y-80)/80,0,1)**1.7; k=np.floor(k*8+BAY[y.astype(int)%4,x.astype(int)%4]+.5)/8; a=np.full((160,160,4),255,'uint8'); a[...,3]=np.clip(k,0,1)*255; return a
def onda(i):
    a=lienzo(160,84); x,y=rej(160,84); d=np.hypot((x-80)/78,(y-42)/40); r=(.35,.6,.82,.97)[i]; w=(.16,.13,.08,.04)[i]; pinta(a,abs(d-r+w)<w,(190,170,160)); pinta(a,abs(d-r+w*.6)<w*.45,(255,236,200)); return a
def particulas():
    # una fila de dibujitos de 9x9: punto, brasa, humo, cruz, copo, esquirla, gota de luz
    D=["#","##|##",".#####.|#######|#######|#######|#######|.#####.","..#..|..#..|#####|..#..|..#..","#.#.#|.###.|#####|.###.|#.#.#","..#..|.##..|####.|.###.|..#..",".#.|###|.#."]
    a=lienzo(9*len(D),9)
    for i,s in enumerate(D):
        f=s.split('|'); ox=i*9+(9-len(f[0]))//2; oy=(9-len(f))//2
        for j,r in enumerate(f):
            for k,ch in enumerate(r):
                if ch=='#': a[oy+j,ox+k]=(255,255,255,255)
    return a
# ---------- dado de 20 caras, en 3D de verdad ----------
def dado(r,cols,ang):
    p=(1+5**.5)/2; V=np.array([(-1,p,0),(1,p,0),(-1,-p,0),(1,-p,0),(0,-1,p),(0,1,p),(0,-1,-p),(0,1,-p),(p,0,-1),(p,0,1),(-p,0,-1),(-p,0,1)],float); V/=np.linalg.norm(V[0])
    C=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    f=V[list(C[0])].mean(0); z=f/np.linalg.norm(f); up=V[0]-z*(V[0]@z); up/=np.linalg.norm(up); R0=np.array([np.cross(up,z),up,z])   # deja una cara mirando al frente
    a,b_,c_=ang; Rx=np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]]); Ry=np.array([[math.cos(b_),0,math.sin(b_)],[0,1,0],[-math.sin(b_),0,math.cos(b_)]]); Rz=np.array([[math.cos(c_),-math.sin(c_),0],[math.sin(c_),math.cos(c_),0],[0,0,1]])
    Q=(Rz@Ry@Rx@R0@V.T).T; w=2*r+8; b=Buf(w,w); c=w/2
    for t in sorted(C,key=lambda t:Q[list(t)].mean(0)[2]):
        T=Q[list(t)]; n=T.mean(0); n/=np.linalg.norm(n)
        if n[2]<=0.02: continue
        b.part(b.poly([(c+v[0]*r*1.04,c-v[1]*r*1.04) for v in T]),cols,2.2,1.4 if r>20 else .6,4,tex=.08,ol=.55,sp=.9,ao=1,tilt=(n[0]*1.3,-n[1]*1.3))
    d=nd.binary_dilation(b.a)&~b.a; b.al[d]=(16,10,18); b.n[d]=(0,0,1); b.a|=d
    return cuadro(b,CAL,[])
def dados():
    for n,r in(('dado',18),('dadoGrande',34)):
        fr=[]
        for col in('#33558f','#a8283a','#b07a24'):
            fr+=[dado(r,col,(i*.9+.5,i*1.25+.7,i*.6)) for i in range(7)]+[dado(r,col,(0,0,0))]
        png(n,fr)
# ---------- interfaz ----------
def panel(w,h,oro='#b98a3c',fondo='#241d33',gemas=True):
    b=Buf(w,h); b.part(np.ones((h,w),bool),oro,3,ol=.35,sp=.5); m=np.zeros((h,w),bool); m[4:h-4,4:w-4]=1; b.part(m,fondo,40,0,6,ol=.4,tex=.03)
    q=m.copy(); q[6:h-6,6:w-6]=0; q[:5]=q[h-5:]=0; q[:,:5]=q[:,w-5:]=0; b.al[q]=(74,58,58); b.n[m]=(0,0,1); b.al[5:h-5,5:w-5][:]=np.where(q[5:h-5,5:w-5,None],(74,58,58),hx(fondo))
    if gemas:
        for cx,cy in((5,5),(w-6,5),(5,h-6),(w-6,h-6)): b.part(b.poly([(cx-5,cy),(cx,cy-5),(cx+5,cy),(cx,cy+5)]),'#e6bd5c',3,sp=1,ol=.4); b.part(b.ell(cx,cy,1.6,1.6),'#d8443c',1,ol=1,sp=1)
    b.a[:]=True; return b
def interfaz():
    P=dict(amb=(.5,.5,.55),key=((-.5,-.8,.7),(.65,.62,.55)))
    def r(b): return cuadro(b,P,[])
    def liso(a,g):   # el centro, de un solo color: así se estira sin manchas
        h,w=a.shape[:2]; c=a[h//2,w//2].copy(); m=np.zeros((h,w),bool); m[6:h-6,6:w-6]=1
        if g: m[:13,:13]=m[:13,w-13:]=m[h-13:,:13]=m[h-13:,w-13:]=0
        a[m]=c; return a
    png('panel',[liso(r(panel(48,48)),1)]); png('boton',[liso(r(panel(32,24,o,f,False)),0) for o,f in(('#8d6a34','#2e2540'),('#e6bd5c','#4a3560'),('#55505f','#1f1b28'),('#ffe08a','#7c2434'))])
    # retratos
    H.LIENZO=None; H.POSE={}; import jefe as J; import bestias as B; import misticas as MI, jefes2 as J2; fr=[]
    for f,cx,cy,c in((H.guerrera,47,20,'#7c3040'),(H.picaro,47,22,'#2f5a44'),(H.mago,43,30,'#35508f'),(H.clerigo,43,22,'#8a6f3c'),(J.cascote,42,24,'#4a3a4e'),(J.ascua,30,36,'#5a2a22'),(J.coloso,114,56,'#5a2a22'),(B.ahogado,49,25,'#22404a'),(B.medusa,30,20,'#2c2456'),(B.cangrejo,48,38,'#4a2230'),(B.farolero,48,28,'#1c2c4c'),(B.rompequillas,135,136,'#4a2230'),(B.leviatan,128,120,'#14243c'),(MI.limo,48,40,'#1c4a5c'),(MI.trasgo,46,26,'#3a4a24'),(MI.huargo,90,22,'#2c3040'),(MI.ronin,46,27,'#4a2a30'),(MI.kitsune,76,36,'#3a2a5c'),(MI.oni,62,24,'#4a1c1c'),(MI.esqueleto,46,18,'#3a2430'),(MI.gargola,66,24,'#2a3048'),(MI.acolito,46,26,'#4a1c30'),(J2.reyLimo,130,118,'#14483c'),(J2.shogun,135,58,'#4a1c20'),(J2.dragon,86,66,'#2c2030')):
        o=f(); k=2 if f is J.coloso else 4 if f in(B.rompequillas,B.leviatan,J2.reyLimo) else 3 if f in(J2.shogun,J2.dragon) else 1; n=26*k; s=Buf(n,n); s.al[:]=hx(c); y=np.mgrid[0:n,0:n][0]; s.al*=(1.25-y/n*.8)[...,None]; s.a[:]=True; s.blit(o,n//2-cx,n//2-cy); q=r(s); fr.append(q[::k,::k] if k>1 else q)
    png('retratos',fr)
    # iconos del menú, 20x20
    def ic(f): b=Buf(20,20); f(b); d=nd.binary_dilation(b.a,np.ones((3,3)))&~b.a; b.al[d]=(16,10,18); b.n[d]=(0,0,1); b.a|=d; return r(b)
    def espada(b): b.part(b.poly([(7,11),(15,2),(17,1),(17,4),(9,13)]),'#d5e2f5',2,sp=1); b.part(b.line([(4,9),(11,16)],2.4),'#d8a83c',1,sp=1); b.part(b.line([(7,13),(3,17)],2.6),'#7c5334',1)
    def estr(b): b.part(b.poly([(10+(8.4 if i%2==0 else 3.4)*math.sin(i*math.pi/5),10.6-(8.4 if i%2==0 else 3.4)*math.cos(i*math.pi/5)) for i in range(10)]),'#7db4ff',3,sp=1,emi=.55)
    def poc(b): b.part(b.ell(10,13,6,5.4),'#d8443c',4,sp=1,emi=.3); b.part(b.poly([(8,3),(12,3),(12,9),(8,9)]),'#c8d8e8',1.5,sp=1); b.part(b.poly([(7,1),(13,1),(13,4),(7,4)]),'#7c5334',1.2); b.px([(7,11),(7,12),(8,10)],'#ffd0c0')
    def habla(b): b.part(b.blob([(2,8),(5,3),(14,3),(18,8),(14,13),(9,13),(5,18),(6,13),(3,12)]),'#efe6d0',4); b.px([(7,8),(10,8),(13,8),(7,9),(10,9),(13,9)],'#3a2a30')
    def bota(b): b.part(b.blob([(5,2),(11,2),(11,10),(17,12),(18,17),(4,17),(4,9)]),'#8d5f36',3,.5); b.part(b.poly([(4,1),(12,1),(12,5),(4,5)]),'#c9a070',1.5); b.part(b.poly([(3,16),(18,16),(18,18),(3,18)]),'#4a2f22',1)
    def reloj(b): b.part(b.poly([(4,3),(16,3),(11,10),(16,17),(4,17),(9,10)]),'#c8d8e8',2,sp=1); b.part(b.poly([(6,16),(14,16),(10,12)]),'#e6bd5c',1.2,emi=.4); [b.part(b.poly([(3,y),(17,y),(17,y+2.6),(3,y+2.6)]),'#b98a34',1,sp=1) for y in(1,16)]
    def alto(b): b.part(b.poly([(10,1),(18,10),(13,10),(13,18),(7,18),(7,10),(2,10)]),'#ffb35a',3,sp=1,emi=.5)
    def cruz(b): [b.part(b.line(q,4),'#efe6d0',1.6,sp=.5) for q in([(9,2),(9,2.1)],)]; b.part(b.line([(4,2),(16,16)],3.4),'#d5e2f5',1.4,sp=1); b.part(b.line([(16,2),(4,16)],3.4),'#ffb35a',1.4,sp=1,emi=.3)
    def gota(b,x,y,k,c1='#e8541c',c2='#ffc24a'):
        for q,c in((1,c1),(.55,c2)): b.part(b.blob([(x-6*k*q,y),(x-4.5*k*q,y-6*k*q),(x+.5*k,y-14*k*q),(x+5*k*q,y-6*k*q),(x+6*k*q,y),(x,y+3.5*k*q)]),c,2,emi=.6)
    def fuego(b): gota(b,10,14,1.05)
    def dardos(b): [b.part(b.poly([(x+9,y),(x,y-3),(x+2,y),(x,y+3)]),'#c08cff',1.5,sp=1,emi=.5) for x,y in((2,5),(9,10),(2,15))]
    def rayos(b): [b.part(b.line([(2,y0),(17,y1)],3),'#ff8a2e',1.3,sp=1,emi=.6) for y0,y1 in((10,3),(10,10),(10,17))]; b.part(b.ell(3.5,10,3,3),'#ffe08a',1.5,emi=.7)
    def fogon(b): b.part(b.poly([(1,10),(17,1),(19,6),(19,14),(17,19)]),'#d8481c',2,emi=.5); b.part(b.poly([(3,10),(14,5),(15,10),(14,15)]),'#ffc24a',2,emi=.6)
    def corazon(b): b.part(b.blob([(10,18),(2.5,10),(2,5),(6,2.5),(10,6),(14,2.5),(18,5),(17.5,10)]),'#e0405a',4,sp=1,emi=.35); b.px([(5,5),(6,5),(5,6)],'#ffd0d8')
    def escu(b): b.part(b.poly([(3,2),(17,2),(17,10),(10,18.5),(3,10)]),'#b98a34',2,sp=1); b.part(b.poly([(5,4),(15,4),(15,9.5),(10,15.5),(5,9.5)]),'#3f6fc0',3,sp=1)
    def mart(b): b.part(b.line([(4,17),(12,8)],2.6),'#d8a83c',1); b.part(b.poly([(6,6),(12,1),(18,8),(12,13)]),'#ffe9a8',3,sp=1,emi=.55)
    def colu(b): b.T(0,0,28,10,10); b.part(b.poly([(6,3),(14,3),(14,17),(6,17)]),'#a19cb6',4,sp=.3); [b.part(b.poly([(4,y),(16,y),(16,y+3),(4,y+3)]),'#c4bfd6',1.5) for y in(1,16)]; b.F()
    def filos(b): [b.part(b.line(q,2.6),'#d5e2f5',1.2,sp=1) for q in([(5,14),(9,2)],[(11,16),(17,5)])]; [b.part(b.line(q,2.6),'#d8a83c',1) for q in([(2,12),(8,15)],[(8,14),(14,17.5)])]
    def sol(b): [b.part(b.line([(10+4*math.cos(i*.785),10+4*math.sin(i*.785)),(10+9*math.cos(i*.785),10+9*math.sin(i*.785))],2),'#ffc850',1,emi=.6) for i in range(8)]; b.part(b.ell(10,10,5,5),'#fff0b0',3,emi=.7)
    def puntos(b): [b.part(b.ell(x,10,2.6,2.6),'#efe6d0',1.5,sp=1) for x in(3.5,10,16.5)]
    def atras(b): b.part(b.poly([(1,10),(9,2),(9,7),(18,7),(18,13),(9,13),(9,18)]),'#efe6d0',2,sp=.6)
    A=lambda n,r,o=0:[(10+r*math.cos(o+i*math.tau/n),10+r*math.sin(o+i*math.tau/n)) for i in range(n)]
    def giro(b): [b.part(b.line([(10+r*math.cos(a+k*2.09),10+r*math.sin(a+k*2.09)) for a,r in((0,2),(.8,5),(1.5,8),(2.2,9))],3.4,1.4),('#d5e2f5','#9fd0ff','#d5e2f5')[k],1.2,sp=1,emi=.25) for k in range(3)]
    def seismo(b): b.part(b.poly([(1,12),(19,12),(17,18),(3,18)]),'#8a6a4c',3,1); b.part(b.poly([(9,12),(12,12),(10,15),(12,18),(8,18),(9,15)]),'#ffb35a',1,emi=.9); [b.part(b.poly([(x-2.4,11),(x,y),(x+2.4,11)]),'#b98a5c',1.6) for x,y in((4,5),(10,1),(16,5))]
    def hacha(b): b.part(b.line([(5,18),(13,4)],2.6),'#7c5334',1); b.part(b.blob([(10,2),(17,1),(19,8),(15,12),(12,8)]),'#d5e2f5',2.4,sp=1); b.part(b.poly([(9,3),(5,1),(6,7)]),'#c23d2a',1.4,sp=1)
    def luna(b): m=b.ell(10,10,8.4,8.4)&~b.ell(13.4,8,7,7); b.part(m,'#8a7ad8',3,sp=1,emi=.4); b.part(b.poly([(13,5),(14,8),(17,9),(14,10),(13,13),(12,10),(9,9),(12,8)]),'#e6e0ff',1,emi=.8)
    def dagas(b): [(b.part(b.poly([(x,y+7),(x-1.8,y+1),(x,y-3),(x+1.8,y+1)]),'#d5e2f5',1.2,sp=1),b.part(b.line([(x-2.2,y-2.4),(x+2.2,y-2.4)],1.6),'#d8a83c',.8)) for x,y in((4,5),(10,10),(16,4))]
    def ancla(b): b.part(b.line([(10,5),(10,17)],2.8),'#aeb6c8',1.2,sp=1); b.part(b.line([(3,11),(5,16),(10,18),(15,16),(17,11)],2.8),'#aeb6c8',1.2,sp=1); b.part(b.line([(6,7),(14,7)],2.2),'#aeb6c8',1,sp=1); b.part(b.ell(10,3,2.6,2.6)&~b.ell(10,3,1,1),'#d8a83c',1,sp=1)
    def sangre(b): b.part(b.blob([(10,1),(14.5,8),(16,13),(10,18.5),(4,13),(5.5,8)]),'#c8203a',4,sp=1,emi=.4); b.px([(7,12),(7,13),(8,14)],'#ffc0c8')
    def chispa(b): b.part(b.poly([(12,1),(4,11),(9,11),(6,19),(16,8),(11,8),(14,1)]),'#8fd8ff',2,sp=1,emi=.8)
    def bola(b): b.part(b.ell(11,11,7.6,7.6),'#e8541c',4,emi=.6); b.part(b.ell(11.6,11.6,4.6,4.6),'#ffc24a',3,emi=.8); b.part(b.ell(12,12,2,2),'#fff6cf',1,emi=1); [b.part(b.line([(8,6),(x,y)],3,1),'#e8541c',1,emi=.6) for x,y in((1,3),(5,1))]
    def vortice(b): b.part(b.line([(10+r*math.cos(a),10+r*.8*math.sin(a)) for a,r in((k*.7,1+k*.75) for k in range(12))],2,3.2),'#58c0e8',1.4,sp=1,emi=.4); b.part(b.ell(10,10,2,2),'#eafcff',1,emi=.9)
    def copo(b): [b.part(b.line([(10-8*math.cos(a),10-8*math.sin(a)),(10+8*math.cos(a),10+8*math.sin(a))],2.2),'#bfeaff',1,sp=1,emi=.5) for a in(math.pi/2,math.pi/6,-math.pi/6)]; [b.part(b.ell(x,y,1.6,1.6),'#ffffff',1,emi=.8) for x,y in A(6,5,math.pi/2)]
    def ola(b): b.part(b.blob([(1,18),(2,10),(7,3),(14,3),(18,8),(14,8),(12,11),(14,15),(19,18)]),'#2f8fa8',4,sp=1,emi=.3); b.part(b.line([(5,8),(9,4),(14,4),(17,7)],1.8),'#e6fbff',1,emi=.6)
    def zarza(b): b.part(b.line([(3,18),(6,11),(12,11),(14,5),(18,2)],3,1.6),'#4f8f4c',1.3,sp=.4); [b.part(b.poly(q),'#a8d870',1) for q in([(5,12),(1,9),(7,9)],[(10,11),(10,16),(13,11)],[(13,7),(9,4),(14,4)],[(4,16),(9,17),(5,13)])]
    def cuerno(b): b.part(b.line([(3,15),(8,14),(13,9),(16,4)],3,8),'#d9c9a0',2.4,sp=.6); b.part(b.ell(16,4.4,3,3),'#8a6a34',1.4,sp=1); [b.part(b.line(q,1.6),'#ffe08a',.8,emi=.7) for q in([(3,3),(7,6)],[(9,1),(10,4)],[(1,8),(5,9)])]
    def pacto(b): b.part(b.blob([(1,10),(5,5),(10,3.4),(15,5),(19,10),(15,15),(10,16.6),(5,15)]),'#e6dcf5',3,sp=.5); b.part(b.ell(10,10,4.6,4.6),'#8a3fc8',2,sp=1,emi=.5); b.part(b.poly([(10,6),(11.6,10),(10,14),(8.4,10)]),'#12081c',1)
    def eco(b): b.part(b.blob([(10,1.5),(15,8),(14.6,15),(10,18.5),(5.4,15),(5,8)]),'#3fc8c0',4,sp=1,emi=.55); b.part(b.blob([(10,7),(12.4,11),(12,15),(10,16.4),(8,15),(7.6,11)]),'#eafffa',2,emi=.9)
    def casco(b): b.part(b.blob([(3,5),(7,3),(10,5),(13,3),(17,5),(16,16),(10,18.6),(4,16)]),'#8c97ae',4,1,2,sp=1); b.part(b.line([(10,6),(10,17)],1.6),'#d8a83c',1,sp=1); b.part(b.line([(4,11),(16,11)],1.8),'#6b4a38',1)
    def amuleto(b): b.part(b.line([(3,1),(5,8),(10,11),(15,8),(17,1)],1.6),'#d8a83c',.8,sp=1); b.part(b.poly([(10,9),(14.4,13),(10,19),(5.6,13)]),'#e0405a',2.4,sp=1,emi=.45); b.px([(9,12),(8,13)],'#ffd0d8')
    def perla(b): b.part(b.blob([(4,18),(2.6,10),(6,3),(12,1.4),(17,5),(17.6,13),(15,18.4)]),'#6a6480',4,sp=.7); [b.part(b.line(q,1.8),'#7ff0ff',.8,ol=.6,emi=1) for q in([(8,5),(8,15.4)],[(8,5.4),(13,8.4)],[(13,8.4),(8,11)])]
    def farito(b): b.part(b.poly([(6,19),(7.4,7),(12.6,7),(14,19)]),'#d8d0c8',3); b.part(b.poly([(6.6,15),(7,11),(13,11),(13.4,15)]),'#b8323c',3); b.part(b.poly([(7,2.6),(13,2.6),(13,7),(7,7)]),'#ffe08a',1.4,emi=1); b.part(b.poly([(6,3),(14,3),(10,0)]),'#7c2434',1.2); [b.part(b.poly([(x,4.8),(x2,2),(x2,8)]),'#ffe9a0',1,emi=.6) for x,x2 in((6,0),(14,20))]
    def libro(b): b.part(b.poly([(1,4),(10,6),(19,4),(19,16),(10,18.6),(1,16)]),'#6b3040',2); b.part(b.poly([(2.6,3),(9.6,5),(9.6,16),(2.6,14)]),'#efe2bd',2); b.part(b.poly([(10.4,5),(17.4,3),(17.4,14),(10.4,16)]),'#efe2bd',2); b.px([(x,y) for y in(7,9,11) for x in(4,5,6,7,12,13,14,15)],'#8a7a5a')
    # --- esencias de las criaturas (41 a 62) ---
    LIG=lambda b,m,c:(b.a.__ior__(m),b.al.__setitem__(m,c),b.e.__setitem__(m,c))
    def oj(b,x,y,rr,c): LIG(b,b.ell(x,y,rr+.8,rr+.8),(30,16,26)); LIG(b,b.ell(x,y,rr,rr),c)
    def i_limo(b): b.part(b.blob([(1.5,17),(2,10),(6,4),(10,2.4),(14,4),(18,10),(18.5,17),(10,18.6)]),'#4cc8dc',6,sp=1,emi=.3); [LIG(b,b.ell(x,11,1.3,2),(12,36,54)) for x in(8,13)]; b.px([(5,7),(6,6),(5,8),(7,5)],'#ffffff',1)
    def i_trasgo(b): b.part(b.ell(9,12,7,7),'#4a4250',5,sp=1); b.part(b.poly([(11,5),(15,6),(14,9),(10,8)]),'#8d6a34',1.4,sp=1); b.part(b.line([(13,5),(15,2.4),(18,2)],1.8),'#c9b48a',1); LIG(b,b.ell(18,2.4,1.8,1.8),(255,190,70)); b.px([(6,9),(5,10),(7,8)],'#b0a8c0')
    def i_huargo(b): b.part(b.blob([(2,5),(9,3),(18,6),(17,9),(9,8),(3,10)]),'#8a4450',3); b.part(b.blob([(3,16),(9,18),(16,16),(17,13),(9,14.6),(2,12.6)]),'#7c3a48',3); [b.part(b.poly([(x-1.6,8),(x+1.6,8),(x,13.4)]),'#f4ecd6',1.4,sp=.8) for x in(5,9.4,14)]; [b.part(b.poly([(x-1.5,14.6),(x+1.5,14.6),(x,10)]),'#e4dcc4',1.4,sp=.8) for x in(7.2,11.8)]
    def i_ahogado(b): b.part(b.line([(4,18),(7,12),(8,7),(12,4)],3.2,2),'#3f8f5a',1.6); b.part(b.line([(10,18),(13,13),(12,8),(17,5)],3,1.6),'#2f6a4c',1.4); [b.part(b.ell(x,y,2,2),'#cfd2c4',1.4,sp=.6) for x,y in((6,14),(13,12),(9,7))]; [LIG(b,b.ell(x,y,1,1),(150,255,226)) for x,y in((3,4),(16,15),(17,2))]
    def i_medusa(b): [b.part(b.line([(x,9),(x+s,13),(x-s,18)],2,1),'#a86ad8',1,emi=.4) for x,s in((5,1),(8.4,-1),(11.8,1),(15,-1))]; b.part(b.blob([(2,10),(4,4),(10,1.4),(16,4),(18,10),(10,11.6)]),'#8a5ac8',5,sp=1,emi=.35); LIG(b,b.ell(10,6.4,2.4,2.4),(150,240,255))
    def i_cangrejo(b): B.pinza(b,7,13,.9,'#c25a44','#a8483c')
    def i_farol(b): b.part(b.line([(10,1),(10,4)],1.6),'#c9a24a',1,sp=1); b.part(b.poly([(4,4),(16,4),(14.6,7),(5.4,7)]),'#c9a24a',1.6,sp=1); LIG(b,b.poly([(5.4,7),(14.6,7),(15.4,16),(4.6,16)]),(40,110,150)); LIG(b,b.ell(10,11.6,3,4),(130,230,255)); LIG(b,b.ell(10,11.6,1.4,2.2),(244,255,255)); b.part(b.poly([(4,16),(16,16),(15,18.6),(5,18.6)]),'#c9a24a',1.4,sp=1)
    def i_ronin(b): b.part(b.poly([(4,14),(14,5),(18,1),(17.6,5),(12,12),(6,16)]),'#dbe6f6',2,sp=1); b.part(b.line([(2.6,12.4),(7,17.4)],2.6),'#c9973c',1.2,sp=1); b.part(b.line([(4.4,15.4),(1.6,18.4)],2.8),'#3a2630',1.2); LIG(b,b.line([(7,3),(12,1.6)],1.2),(160,220,255))
    def i_kitsune(b): b.part(b.poly([(3,1),(8,6),(12,6),(17,1),(18,9),(10,19),(2,9)]),'#efe8ee',4,sp=.6); [b.part(b.poly([(10+s*6,3),(10+s*6.6,7),(10+s*3.6,6)]),'#d8485a',1,ol=.9) for s in(-1,1)]; [b.part(b.line([(10+s*2,10.6),(10+s*5.4,8.6)],1.8),'#d8485a',.8,ol=.9) for s in(-1,1)]; b.px([(9,17),(10,17),(10,18)],'#2a1820')
    def i_oni(b): b.part(b.line([(6,9),(4,5),(5,.6)],3,1.2),'#f0e0b4',1.4); b.part(b.line([(14,9),(16,5),(15,.6)],3,1.2),'#f0e0b4',1.4); b.part(b.blob([(3,9),(10,6),(17,9),(16,16),(10,19),(4,16)]),'#c23a30',5); [oj(b,x,11,1.2,(255,220,80)) for x in(7,13)]; [b.part(b.poly([(x-1.2,17),(x+1.2,17),(x,13.4)]),'#f4ecd6',1) for x in(7,13)]
    def i_cascote(b): b.part(b.blob([(2,15),(3,7),(8,2.6),(15,4),(18.4,10),(16,17),(8,18.6)]),'#8a7a8c',5,2,2.4); LIG(b,b.line([(8,5),(11,9),(8,12),(12,16)],1.4),(255,150,60))
    def i_ascua(b): gota(b,10,15,1.1); [oj(b,x,12.4,.9,(255,255,230)) for x in(8,12)]
    def i_hueso(b): MI.calavera(b,9,10,.95,'#e4dcc4',(255,120,50))
    def i_gargola(b): b.part(b.poly([(1,16),(3,6),(10,1),(18,2),(15,6),(18.6,9),(14,11),(15,16),(9,14),(7,18.6)]),'#7f879a',3,1.4,2); [b.part(b.line(q,1.6),'#4e566c',.8) for q in([(3,7),(9,10),(14,11)],[(4,6),(9,6),(17,3)],[(3,8),(6,13),(7,18)])]
    def i_acolito(b): b.part(b.line([(10,19),(10,9)],2.6),'#5a3a44',1.2); b.part(b.line([(10,10),(4,7),(5,2)],2.4,1),'#d0983c',1,sp=1); b.part(b.line([(10,10),(16,7),(15,2)],2.4,1),'#d0983c',1,sp=1); gota(b,10,9,.56)
    def i_reylimo(b): b.part(b.poly([(1,16),(1,5),(6,10),(10,2),(14,10),(19,5),(19,16),(10,18.4)]),'#e6bd5c',3,sp=1); [LIG(b,b.ell(x,y,1.5,1.5),c) for x,y,c in((1.8,4.6,(90,170,240)),(10,2.6,(230,80,70)),(18.2,4.6,(90,170,240)),(10,13.4,(90,230,200)))]
    def i_reycang(b): b.part(b.line([(10,18),(10,2)],2.2),'#8a6448',1); b.part(b.blob([(11,3),(18,5),(17,11),(11,12)]),'#d8d0b8',2.4,1.2,2); b.part(b.poly([(1,12),(19,12),(16,18.6),(4,18.6)]),'#a8483c',3,1.2,2); [b.part(b.poly([(x-1.4,13),(x,9.4),(x+1.4,13)]),'#dcae90',1) for x in(4,7.4,13.4,16.6)]
    def i_shogun(b): b.part(b.line([(5,9),(1.6,5),(3,.6)],2.6,1),'#ffc850',1.2,sp=1); b.part(b.line([(15,9),(18.4,5),(17,.6)],2.6,1),'#ffc850',1.2,sp=1); b.part(b.blob([(3,11),(6,5),(10,3.4),(14,5),(17,11),(10,10)]),'#34303e',3,sp=1); b.part(b.blob([(5,10.4),(15,10.4),(14,16),(10,19),(6,16)]),'#a82c30',3,sp=.5); [LIG(b,b.poly([(10+s*1.4,13),(10+s*4.2,11.6),(10+s*4,13.4)]),(255,210,90)) for s in(-1,1)]
    def i_coloso(b): b.part(b.blob([(3,8),(7,3),(15,3),(18,8),(17,15),(11,18.4),(4,15)]),'#7a6270',5,1.6,2.4); [b.part(b.line([(6+i*3.4,4.4),(5.6+i*3.6,10)],1.2),'#4a3a48',.8,ol=1) for i in range(4)]; LIG(b,b.line([(5,13),(9,11.6),(12,14.4),(16,12)],1.5),(255,150,60))
    def i_dragon(b): b.part(b.ell(10,10,9,7),'#3a2a34',3); LIG(b,b.ell(10,10,6.6,5.8),(255,140,40)); LIG(b,b.ell(10,10,4.4,4.6),(255,206,90)); LIG(b,b.ell(10,10,1.3,5.2),(40,8,12)); b.px([(7,7),(8,7),(7,8)],'#ffffff',1)
    def i_leviatan(b): b.part(b.line([(3,18.4),(9,16),(12,10),(9,5),(14,1.8)],6,2.4),'#2f6a9c',2.4,sp=.6); [LIG(b,b.ell(x,y,1,1),(130,240,255)) for x,y in((8,15.4),(11,12),(10.6,8))]; [LIG(b,b.ell(x,y,.9,.9),(200,250,255)) for x,y in((17,8),(4,9),(16,15))]
    def i_absorber(b): [b.part(b.line([(10+rr*math.cos(a+k*2.09),10+rr*math.sin(a+k*2.09)) for a,rr in((.2,3),(1,5.6),(1.8,8),(2.5,9))],3.6,1.2),('#c86aff','#7a4af0','#e0a0ff')[k],1.4,sp=1,emi=.55) for k in range(3)]; LIG(b,b.ell(10,10,2.8,2.8),(255,240,255))
    def i_parar(b): espada(b); LIG(b,b.poly([(14,1),(15.4,4.6),(19,6),(15.4,7.4),(14,11),(12.6,7.4),(9,6),(12.6,4.6)]),(255,236,150)); LIG(b,b.ell(14,6,1.3,1.3),(255,255,255))
    def i_evol(b): [b.part(b.poly([(10,y),(18,y+7),(14,y+7),(10,y+3.6),(6,y+7),(2,y+7)]),c,1.6,sp=1,emi=.5) for y,c in((11,'#5ab0ff'),(6,'#c07aff'),(1,'#ffb43c'))]
    def i_mapa(b): b.part(b.poly([(1,4),(7,2),(13,4.4),(19,2),(19,16),(13,18.4),(7,16),(1,18)]),'#d8c08a',2,.8,2); [b.px(q,c) for q,c in(([(4,13),(5,12),(6,11),(8,10),(9,10),(11,9),(12,8)],'#8a3a2c'),([(14,6),(16,6),(15,7),(14,8),(16,8)],'#c8202a'))]; b.al[:,6:7]*=.7; b.al[:,13:14]*=.7
    png('iconos',[ic(f) for f in(espada,estr,poc,habla,bota,reloj,alto,cruz,fuego,dardos,rayos,fogon,corazon,escu,mart,colu,filos,sol,puntos,atras,
        giro,seismo,hacha,luna,dagas,ancla,sangre,chispa,bola,vortice,copo,ola,zarza,cuerno,pacto,eco,casco,amuleto,perla,farito,libro,
        i_limo,i_trasgo,i_huargo,i_ahogado,i_medusa,i_cangrejo,i_farol,i_ronin,i_kitsune,i_oni,i_cascote,i_ascua,i_hueso,i_gargola,i_acolito,i_reylimo,i_reycang,i_shogun,i_coloso,i_dragon,i_leviatan,
        i_absorber,i_parar,i_evol,i_mapa)])
    # paradas del mapa, 30x30
    def pa(f,fondo): b=Buf(30,30); b.part(b.ell(15,15,14.2,14.2),'#8d6a34',2,sp=1); b.part(b.ell(15,15,12,12),fondo,6,ol=.5); b.T(0,0,0,15,15,1); f(b); b.F(); return r(b)
    def craneo(b,c='#e6dcc4',cu=0):
        if cu: [b.part(b.line([(15+s*5,10),(15+s*10,8),(15+s*11,2)],4,1.2),'#c23d2a' if cu<2 else '#d8a83c',1.6,sp=.8) for s in(-1,1)]
        b.part(b.blob([(8,13),(10,7),(15,5.4),(20,7),(22,13),(19.6,17),(19,22),(11,22),(10.4,17)]),c,6,.6,2); [b.part(b.ell(15+s*3.4,13.4,2.3,2.7),'#2a0c14',1) for s in(-1,1)]; [b.px([(int(15+s*3.4),13)],'#ff5a3c' if cu else '#8a8474',1) for s in(-1,1)]; b.px([(15,17),(14,18),(16,18)]+[(x,y) for x in(13,15,17) for y in(20,21)],'#2a0c14')
    def cruzadas(b): 
        for s in(-1,1): X=lambda v:15+s*v; b.part(b.poly([(X(-5),17),(X(6),4),(X(8.6),3),(X(8.4),6),(X(-2.6),19.6)]),'#d5e2f5',2,sp=1); b.part(b.line([(X(-7.6),15),(X(-1.6),21)],2.4),'#d8a83c',1,sp=1); b.part(b.line([(X(-5),18.6),(X(-8.4),23)],2.6),'#7c5334',1)
    def hog(b): [b.part(b.line(q,3),'#7c5334',1.4) for q in([(7,22),(22,18)],[(8,18),(23,22)])]; llama(b,15,19,1.35,1,1)
    def cofre(b): b.part(b.poly([(6,14),(24,14),(24,23),(6,23)]),'#8a5a34',3,.6); b.part(b.blob([(6,14),(7,8),(15,6.6),(23,8),(24,14)]),'#a06c3e',4,.6); [b.part(b.poly([(x,8),(x+2.4,8),(x+2.4,23),(x,23)]),'#d8a83c',1,sp=1) for x in(8,19.6)]; b.part(b.ell(15,15,2.4,2.8),'#ffe08a',1.2,sp=1,emi=.4)
    def altar(b): b.part(b.poly([(8,23),(9,17),(21,17),(22,23)]),'#8f8aa6',2.4,.6); b.part(b.poly([(7,15),(23,15),(22,18),(8,18)]),'#b4aec8',1.6); b.part(b.poly([(15,3),(19,9),(15,14.6),(11,9)]),'#a87aff',2.4,sp=1,emi=.7); b.px([(14,7),(13,8)],'#ffffff',1)
    def saco(b): b.part(b.blob([(10,11),(20,11),(24,19),(20,24),(10,24),(6,19)]),'#b08a4c',5,1,2); b.part(b.poly([(11,6),(19,6),(18,11),(12,11)]),'#c9a464',2); b.part(b.line([(11,11),(19,11)],2),'#7c2434',1); b.part(b.ell(15,17.6,3,3.4),'#3fc8c0',1.6,emi=.5)
    def duda(b): b.part(b.line([(10.6,10),(12,6.6),(16,5.6),(19.4,8.4),(18.6,12),(15.4,14),(15,17.4)],3.4),'#ffe9a8',1.4,sp=1,emi=.4); b.part(b.ell(15,22.4,2.1,2.1),'#ffe9a8',1,emi=.4)
    png('paradas',[pa(f,c) for f,c in((cruzadas,'#3a4a6e'),(lambda b:craneo(b,cu=1),'#5a2238'),(hog,'#4a2a22'),(cofre,'#3a4030'),(altar,'#38285c'),(saco,'#24484c'),(duda,'#40395c'),(lambda b:craneo(b,'#ffd9a0',2),'#7c1c28'))])
    # rombo de Ímpetu: vacío y lleno
    def gema(c,e): b=Buf(15,17); b.part(b.poly([(1,8.5),(7.5,1),(14,8.5),(7.5,16)]),'#6b4a24',2,sp=1); b.part(b.poly([(3,8.5),(7.5,3.4),(12,8.5),(7.5,13.6)]),c,3,sp=1,emi=e); return r(b)
    png('gema',[gema('#2a2030',0),gema('#ff8a2e',.7)])
    # estados: iconos de 9x9 a mano
    E={'derribado':('#d9a070',"...|..#..|..#..|#####|.###.|..#.."),'asustado':('#c79be8',".###.|#.#.#|#####|#####|#.#.#"),'frenado':('#8fd8ff',"#.#.#|.###.|#####|.###.|#.#.#"),'marcado':('#ff6a5a',".###.|#...#|#.#.#|#...#|.###."),
       'iluminado':('#ffe08a',"#.#.#|.###.|##.##|.###.|#.#.#"),'bendecido':('#ffe9a8',"..#..|..#..|#####|..#..|..#.."),'esquivando':('#9fd0b0',"#...#|##.##|.###.|..#.."),'escondido':('#8a9a8a',".###.|#...#|#####|.#.#."),
       'ayudado':('#7ee08a',"..#..|.###.|#####|..#..|..#.."),'apuntando':('#ff9a5a',"..#..|.###.|##.##|.###.|..#.."),'destrabado':('#c8c0a0',"#..#.|.##.#|.##..|#..#."),'escudo':('#7db4ff',"#####|#####|#####|.###.|..#.."),'cegado':('#b0a0b0',"#...#|.#.#.|..#..|.#.#.|#...#"),'invisible':('#a8e0e8',".#.#.|#.#.#|.#.#.|#.#.#"),'ardiendo':('#ff8a2e',"..#..|.##..|.###.|#####|.###."),'congelado':('#bfeaff',"#####|#...#|#.#.#|#...#|#####"),'encantado':('#ff7ac8',".#.#.|#####|#####|.###.|..#..")}
    a=lienzo(9*len(E),9)
    for i,(c,s) in enumerate(E.values()):
        f=s.split('|'); ox=i*9+2; oy=(9-len(f))//2; a[:,i*9:i*9+9]=(20,14,24,255); a[0,i*9]=a[8,i*9]=a[0,i*9+8]=a[8,i*9+8]=0
        for j,q in enumerate(f):
            for k,ch in enumerate(q):
                if ch=='#': a[oy+j,ox+k]=(*hx(c).astype(int),255)
    guarda('estados',a)
FU=('#ffb35a',)
if __name__=='__main__':
    q=sys.argv[1:] or ['sala','objetos','efectos','dados','interfaz','fuentes']
    if 'sala' in q: guarda('sala',S.fondo())
    if 'objetos' in q: png('brasero',[cuadro(brasero(t),CAL,[]) for t in range(4)]+[cuadro(brasero(0,True),CAL,[])]); png('columna',[cuadro(columna(k),CAL,[]) for k in(0,1)]); png('lava',[cuadro(lava(t),CAL,[]) for t in range(3)]); png('losa',[cuadro(losa(),CAL,[])])
    if 'efectos' in q:
        png('tajo',[tajo(i) for i in range(5)]); png('estrella',[estrella(i) for i in range(4)]); png('explosion',[explosion(i) for i in range(6)])
        for n,c in(('fuego',((214,74,24),(255,160,52),(255,246,200))),('hielo',((60,120,210),(130,210,255),(240,252,255))),('dardo',((120,60,200),(190,130,255),(250,236,255))),('saeta',((200,140,40),(255,220,110),(255,255,240)))): png('p_'+n,[proyectil(*c,i) for i in range(3)])
        png('rayoLuz',[rayo_luz(i) for i in range(5)]); png('martillo',[martillo()]); png('circulo',[circulo(i) for i in range(4)]); png('luz',[luz()]); png('onda',[onda(i) for i in range(4)]); guarda('particulas',particulas())
    if 'dados' in q: dados()
    if 'interfaz' in q: interfaz()
    if 'fuentes' in q:
        for a,n in(('Jersey10','letra'),('Jacquard12','gotica'),('Tiny5','mini')): crear(f'ttf/{a}.ttf',n,SAL)
