# La sala del combate: dibuja el fondo una vez y lo guarda como imagen.
from motor import *
from jefe import cadena,roca
W,H=640,360; g=random.Random(5); b=Buf(W,H); b.a[:]=True; yy,xx=np.mgrid[0:H,0:W]; HW=118
# ---- muro de sillares ----
b.al[:]=(34,32,44); y=0; f=0
while y<HW:
    h=g.choice((9,11,12)); x=-g.randint(0,20)
    while x<W:
        w=g.randint(16,32); m=np.zeros((H,W),bool); m[max(0,y):min(HW,y+h-1),max(0,x):max(0,x+w-1)]=1; k=g.uniform(.8,1.15); b.part(m,np.array([84,80,104])*k,2.5,2.2,3,tex=.12,ol=.7,ao=1); x+=w
    y+=h
z=(noise(H,W,7,60)>.12)&(noise(H,W,2,61)>-.1)&(yy<HW); b.al[z]=b.al[z]*.55+np.array([44,66,48])*.45
# ---- suelo de losas irregulares ----
TX,TY=32,24
for j in range(-1,12):
    for i in range(-1,21):
        x,y=i*TX,HW+j*TY; k=g.uniform(.82,1.14); base=np.array(g.choice([(98,94,114),(92,92,110),(100,92,108),(84,82,104)]))*k*.86
        tipo=g.random(); R=[(0,0,TX,TY)] if tipo<.5 else ([(0,0,g.randint(11,20),TY)]+[None] if tipo<.75 else [(0,0,TX,g.randint(9,14)),None])
        if len(R)>1: a=R[0]; R[1]=(a[2],0,TX,TY) if a[3]==TY else (0,a[3],TX,TY)
        for (x0,y0,x1,y1) in R:
            c=[(x+x0+g.uniform(.6,2),y+y0+g.uniform(.6,2)),(x+x1-g.uniform(.6,2),y+y0+g.uniform(.6,2)),(x+x1-g.uniform(.6,2),y+y1-g.uniform(.6,2)),(x+x0+g.uniform(.6,2),y+y1-g.uniform(.6,2))]
            if g.random()<.18: q=g.randrange(4); p=c[q]; u=c[(q+1)%4]; v=c[q-1]; c[q:q+1]=[(p[0]+(v[0]-p[0])*.25,p[1]+(v[1]-p[1])*.25),(p[0]+(u[0]-p[0])*.25,p[1]+(u[1]-p[1])*.25)]
            m=b.poly(c)&(yy>=HW); b.part(m,base*g.uniform(.92,1.07),2.2,1.6,3,tex=.13,ol=.72,ao=1)
            if g.random()<.22:
                X,Y=x+g.uniform(x0,x1),y+y0+1; P=[(X,Y)]
                for _ in range(4): X+=g.uniform(-6,6); Y+=g.uniform(2,6); P.append((X,Y))
                l=b.line(P,1.2,.8,False)&m; b.al[l]*=.4; l=np.roll(l,1,1)&m; b.al[l]*=1.25
mu=(noise(H,W,9,70)>.16)&(noise(H,W,2,71)>-.05)&(yy>HW); b.al[mu]=b.al[mu]*.45+np.array([62,88,54])*.55
# mosaico circular bajo el jefe
CX,CY=464,226
for r0,r1,n,c1,c2 in((92,100,72,'#8a6a34','#5a4326'),(70,90,40,'#4b5a86','#6b3040'),(62,69,60,'#a07a3c','#5a4326'),(36,60,24,'#5d587a','#3f4a72'),(28,35,36,'#8a6a34','#6b3040')):
    for i in range(n):
        a,c=i/n*math.tau,(i+.86)/n*math.tau; e=.66; P=[(CX+r*math.cos(t),CY+r*e*math.sin(t)) for r,t in((r0+.6,a),(r1-.6,a),(r1-.6,c),(r0+.6,c))]
        if g.random()>.06: b.part(b.poly(P),hx((c1,c2)[i%2])*g.uniform(.8,1.12),1.6,1.2,3,tex=.14,ol=.75,ao=1)
# alfombra raida con cenefa
def al(y): return 176+4*math.sin(y/17)
P=[(150,HW)]+[(150+g.uniform(-2,2),y) for y in range(HW+8,H+8,8)]+[(214+g.uniform(-2,2),y) for y in range(H+8,HW,-8)]+[(214,HW)]
m=b.poly(P); hol=(noise(H,W,8,90)>.33); m&=~hol; b.part(m,'#7c2434',3,1.4,2,tex=.12,ol=.5)
for x0,x1,c in((155,157,'#c9973c'),(207,209,'#c9973c'),(160,161,'#3d1420'),(203,204,'#3d1420')): q=m&(xx>=x0)&(xx<=x1); b.al[q]=hx(c)
for k in range(HW+14,H,26):
    for r,c in((10,'#c9973c'),(8,'#4a1826'),(5,'#c9973c'),(3,'#2d6f7d')): q=(abs(xx-182)*.8+abs(yy-k)<r)&m; b.al[q]=hx(c)
    for s in(-1,1): q=(abs(xx-182-s*14)+abs(yy-k-13)<3)&m; b.al[q]=hx('#b98a34')
q=m&((yy+xx//1)%2==0); b.al[q]*=.93
# ---- arquitectura del fondo ----
def vidriera(cx,cols,sd):
    q=random.Random(sd); o=lambda r,y0:[(p,q+17 if q<HW-30 else q) for p,q in [(cx-r,HW-20),(cx-r,y0+16),(cx-r*.7,y0+7),(cx,y0-4),(cx+r*.7,y0+7),(cx+r,y0+16),(cx+r,HW-20)]]
    b.part(b.poly(o(27,12)),'#7d7892',4,1.5,3,sp=.2); b.part(b.poly(o(22,17)),'#5d5872',2,ol=.4); v=b.poly(o(18,21)); b.part(v,'#101020',1,ol=.2)
    pts=[(q.uniform(cx-19,cx+19),q.uniform(32,HW-18)) for _ in range(46)]; D=np.stack([np.hypot(xx-a,(yy-c)*.8) for a,c in pts]); o2=np.sort(D,0); id_=D.argmin(0); lead=(o2[1]-o2[0])<1.1; C=np.array([hx(q.choice(cols)) for _ in pts]); gl=v&~lead; b.al[gl]=C[id_][gl]; k=(1.05-(yy/HW)*.45+noise(H,W,2,sd)*.35)[...,None]; b.e[gl]=(C[id_]*k)[gl]
    fig=v&(((xx-cx)/5)**2+((yy-54)/6)**2<1); b.e[fig]=hx('#ffe7a0'); fig=v&(abs(xx-cx)<3+(yy-60)*.24)&(yy>60)&(yy<92); b.e[fig&~lead]=hx('#dfe9ff')*.85; fig=v&(abs(((xx-cx)**2+(yy-54)**2)**.5-10)<1.1); b.e[fig]=hx('#ffc24a')
    b.e[(v)&(abs(xx-cx)<=0)]=0; b.al[(v)&(abs(xx-cx)<=0)]=(24,22,34)
    b.part(b.poly([(cx-29,HW-21),(cx+29,HW-21),(cx+31,HW-15),(cx-31,HW-15)]),'#8c87a2',2.5,1,3); 
    for i in range(3): X=cx-20+i*20+q.randint(-3,3); hh=q.randint(5,10); b.part(b.poly([(X-2,HW-21-hh),(X+2,HW-21-hh),(X+2.6,HW-20),(X-2.6,HW-20)]),'#e9dcb8',1.4); llama(X,HW-23-hh,.45)
LL=[]
def llama(x,y,k=1.):
    for w,h,c in((6,13,(236,92,24)),(4.2,10,(255,162,46)),(2.5,6.5,(255,232,140))):
        P=[(x-w*k,y-1*k),(x-w*.9*k,y-h*.45*k),(x-w*.2*k,y-h*.7*k),(x+w*.1*k,y-h*1.25*k),(x+w*.7*k,y-h*.6*k),(x+w*k,y-1*k),(x,y+2.5*k)]; m=b.blob(P); b.e[m]=c; b.a|=m
    LL.append((x,y-5*k,k))
def pilar(cx,y0,y1,w=13,roto=False,dy=0):
    b.shadow(cx+6,y1+6,w*1.9,9,.8)
    top=y0 if not roto else y0; P=[(cx-w,y1),(cx-w,top)]+([(cx-w+i*w*2/6,top+g.uniform(-9,6)) for i in range(1,6)] if roto else [])+[(cx+w,top),(cx+w,y1)]
    m=b.part(b.poly(P),'#8f8aa6',w*.95,1.6,3,tex=.12)
    for i in range(-2,3): q=m&(abs(xx-(cx+i*w*.38))<.6); b.al[q]*=.58; q=m&(abs(xx-(cx+i*w*.38)-1)<.6); b.al[q]*=1.18
    for y in range(int(y1)-22,int(y0)+6,-27): q=m&(yy==y); b.al[q]*=.45
    for h,e,yy0 in((8,5,y1),(5,2.5,y1-8)): b.part(b.poly([(cx-w-e,yy0-h),(cx+w+e,yy0-h),(cx+w+e+1,yy0+2),(cx-w-e-1,yy0+2)]),'#a19cb6',3,1,3,sp=.15)
    if not roto:
        for h,e,yy0 in((6,2.5,y0+12),(7,6,y0+6)): b.part(b.poly([(cx-w-e,yy0-h),(cx+w+e,yy0-h),(cx+w+e-2,yy0+1),(cx-w-e+2,yy0+1)]),'#a19cb6',3,1,3,sp=.15)
    q=(noise(H,W,4,int(cx))>.1)&m&(yy>y1-34); b.al[q]=b.al[q]*.4+np.array([64,94,52])*.6
def pendon(cx,y0,L,c,c2):
    b.part(b.line([(cx-17,y0),(cx+17,y0)],2.6),'#b98a34',1.2,sp=1); q=random.Random(cx); P=[(cx-14,y0),(cx+14,y0),(cx+14,y0+L-6)]+[(cx+14-i*4,y0+L+q.uniform(-9,7)) for i in range(1,7)]+[(cx-14,y0+L-4)]; m=b.part(b.poly(P),c,5,3.4,5,tex=.1)
    for e in(11,): q2=m&(abs(abs(xx-cx)-e)<1); b.al[q2]=hx('#c9973c')
    for r,k in((9,c2),(7,c),(5,c2)): q2=m&(((xx-cx)**2+(yy-y0-22)**2)**.5<r); b.al[q2]=hx(k)
    q2=m&(abs(xx-cx)<1.3)&(abs(yy-y0-22)<15); b.al[q2]=hx(c2); 
    for k in range(3): x=cx-8+k*7; q2=m&(abs(xx-x-np.sin(yy/9+k)*1.4)<.8); b.al[q2]*=.68
vidriera(70,['#3b6fd1','#5b45b8','#2fa3b8','#8a3fa8','#c23d5a'],1); vidriera(300,['#c2453a','#d8843a','#8a3fa8','#3b6fd1','#d8b23a'],2); vidriera(560,['#2fa3b8','#3b6fd1','#4fae7a','#5b45b8','#d8b23a'],3)
pendon(130,44,52,'#7c2434','#d8a83c'); pendon(240,44,48,'#2f3f7c','#d9ddeb'); pendon(498,44,50,'#7c2434','#d8a83c')
# zocalo y sombra de contacto
b.part((yy>=HW-13)&(yy<HW-1),'#77728c',3,1.2,3,ol=.5); b.part((yy>=HW-3)&(yy<HW+2),'#8f8aa6',2,.8,3,ol=.5); b.al[(yy>=HW+2)&(yy<HW+12)]*=.55
for x in(24,182-34,182+34,362,518,626): pilar(x,0,HW+10,10)
for P in([(24,16),(60,2),(110,5),(148,18)],[(216,18),(260,3),(330,4),(362,16)],[(362,14),(430,2),(480,4),(518,16)]): cadena(b,P,5)
# calavera, huesos, escombro, velas
def hueso(x,y,a,L=9):
    u=(math.cos(a)*L/2,math.sin(a)*L/2); b.part(b.line([(x-u[0],y-u[1]),(x+u[0],y+u[1])],1.8),'#d9cdb2',1); 
    for s in(-1,1): b.part(b.ell(x+s*u[0],y+s*u[1],1.7,1.6),'#e6dcc4',1,ol=.7)
def craneo(x,y): b.shadow(x+2,y+4,8,3); b.part(b.blob([(x-5,y-3),(x,y-6),(x+5,y-3),(x+4,y+2),(x+2,y+5),(x-3,y+5),(x-5,y+1)]),'#e0d5ba',4,.6,2); b.px([(x-2,y),(x-3,y),(x-2,y+1),(x-3,y+1),(x+2,y),(x+1,y),(x+2,y+1),(x+1,y+1),(x,y+2),(x-1,y+4),(x+1,y+4)],'#241a20')
for _ in range(120):
    x,y=g.uniform(0,W),g.uniform(HW+6,H); r=g.choice((1.3,1.6,2,2.6,3.4)); 
    if abs(x-182)>40 or g.random()<.2: b.al[b.ell(x+1,y+1.3,r+.6,r*.7)]*=.5; b.part(b.ell(x,y,r,r*.8),g.choice(('#8f8aa6','#7a758f','#a19cb6')),r,.8,2,ol=.55)
for x,y,r,s in((612,322,15,3),(596,334,9,5),(626,340,12,8),(420,128,6,9)): b.shadow(x+3,y+r*.6,r*1.4,r*.6); roca(b,x,y,r,r*.8,s,col='#8f8aa6',grietas=0,musgo=.4)
craneo(118,150); hueso(130,156,.5); hueso(108,158,-.7,8); craneo(588,176); hueso(600,182,.2); hueso(270,338,1); craneo(284,342); hueso(300,336,-.3,11)
def brasero(x,y):
    b.shadow(x+2,y+15,17,6,.8)
    for s in(-1,0,1): b.part(b.line([(x+s*5,y+2),(x+s*11,y+15)],2.4),'#565a6b',1.2,sp=.7)
    b.part(b.blob([(x-14,y-7),(x+14,y-7),(x+10,y+3),(x,y+7),(x-10,y+3)]),'#6d6a7c',5,.8,2,sp=.8); b.part(b.poly([(x-15,y-9),(x+15,y-9),(x+15,y-5),(x-15,y-5)]),'#b98a34',2,sp=1)
    for i in range(5): b.part(b.poly([(x-13+i*6,y-5),(x-9+i*6,y-5),(x-11+i*6,y-1)]),'#b98a34',1,sp=1,ol=.8)
    for i in range(7): e=b.ell(x-9+i*3,y-10-(i%2),2.2,1.8); b.e[e]=(200,70,24) if i%2 else (120,34,20); b.a|=e
    llama(x-6,y-10,1.1); llama(x+6,y-10,1.0); llama(x,y-11,1.75)

def fondo():
    L=[(70,120,60,140,(.34,.46,1.0)),(300,122,50,120,(.8,.42,.36)),(560,122,60,130,(.28,.6,.75))]+[(x,y,24,60,(1.1,.6,.26)) for x,y,k in LL]
    out=render(b,(.42,.41,.60),L,((-.45,-.85,.55),(.34,.36,.48)),q=11,vig=.42)
    for cx,c in((70,(70,110,220)),(300,(200,110,90)),(560,(70,170,190))):
        for k in range(3): t=(yy-40)/200; e=abs(xx-(cx-10+k*10)-(yy-40)*.32); q=np.clip(1-e/(4+t*10),0,1)*np.clip(1-t,0,1)*(yy>40); out+=(np.floor(q*5+BAY[yy%4,xx%4]+.5)/5)[...,None]*np.array(c)*.17
    for x,y,k in LL: glow(out,x,y,46*k,(120,56,16),.8)
    nb=np.clip(noise(H,W,34,300)+noise(H,W,14,301)*.5+.05,0,1)*np.clip((yy-HW)/120,0,1); out+=(np.floor(nb*8+BAY[yy%4,xx%4]+.5)/8)[...,None]*np.array((22,26,44))
    return np.clip(out,0,255).astype('uint8')
