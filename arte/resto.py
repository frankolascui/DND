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
    H.LIENZO=None; H.POSE={}; import jefe as J; fr=[]
    for f,cx,cy,c in((H.guerrera,47,20,'#7c3040'),(H.picaro,47,22,'#2f5a44'),(H.mago,43,30,'#35508f'),(H.clerigo,43,22,'#8a6f3c'),(J.cascote,42,24,'#4a3a4e'),(J.ascua,30,36,'#5a2a22'),(J.coloso,114,56,'#5a2a22')):
        o=f(); k=2 if f is J.coloso else 1; n=26*k; s=Buf(n,n); s.al[:]=hx(c); y=np.mgrid[0:n,0:n][0]; s.al*=(1.25-y/n*.8)[...,None]; s.a[:]=True; s.blit(o,n//2-cx,n//2-cy); q=r(s); fr.append(q[::k,::k] if k>1 else q)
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
    png('iconos',[ic(f) for f in(espada,estr,poc,habla,bota,reloj,alto,cruz,fuego,dardos,rayos,fogon,corazon,escu,mart,colu,filos,sol,puntos,atras)])
    # rombo de Ímpetu: vacío y lleno
    def gema(c,e): b=Buf(15,17); b.part(b.poly([(1,8.5),(7.5,1),(14,8.5),(7.5,16)]),'#6b4a24',2,sp=1); b.part(b.poly([(3,8.5),(7.5,3.4),(12,8.5),(7.5,13.6)]),c,3,sp=1,emi=e); return r(b)
    png('gema',[gema('#2a2030',0),gema('#ff8a2e',.7)])
    # estados: iconos de 9x9 a mano
    E={'derribado':('#d9a070',"...|..#..|..#..|#####|.###.|..#.."),'asustado':('#c79be8',".###.|#.#.#|#####|#####|#.#.#"),'frenado':('#8fd8ff',"#.#.#|.###.|#####|.###.|#.#.#"),'marcado':('#ff6a5a',".###.|#...#|#.#.#|#...#|.###."),
       'iluminado':('#ffe08a',"#.#.#|.###.|##.##|.###.|#.#.#"),'bendecido':('#ffe9a8',"..#..|..#..|#####|..#..|..#.."),'esquivando':('#9fd0b0',"#...#|##.##|.###.|..#.."),'escondido':('#8a9a8a',".###.|#...#|#####|.#.#."),
       'ayudado':('#7ee08a',"..#..|.###.|#####|..#..|..#.."),'apuntando':('#ff9a5a',"..#..|.###.|##.##|.###.|..#.."),'destrabado':('#c8c0a0',"#..#.|.##.#|.##..|#..#."),'escudo':('#7db4ff',"#####|#####|#####|.###.|..#.."),'cegado':('#b0a0b0',"#...#|.#.#.|..#..|.#.#.|#...#"),'invisible':('#a8e0e8',".#.#.|#.#.#|.#.#.|#.#.#")}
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
