from motor import *
from heroes import po
import heroes as H
PULSO=0
CALOR=0   # 1 = segunda fase: más grietas y más brillo
ST=['#8b8494','#7a7384','#9b929f','#6e6878']; FE='#565a6b'
def roca(b,cx,cy,rx,ry,seed,col=None,r=None,bump=4,rot=0,n=9,grietas=2,musgo=0):
    g=random.Random(seed); P=[]
    for i in range(n):
        a=i/n*math.tau+g.uniform(-.18,.18); k=g.uniform(.86,1.08); x=math.cos(a)*rx*k; y=math.sin(a)*ry*k; P.append((cx+x*math.cos(rot)-y*math.sin(rot),cy+x*math.sin(rot)+y*math.cos(rot)))
    Q=[]
    for i in range(n):
        a,c=P[i],P[(i+1)%n]; Q+=[a,((a[0]+c[0])/2+g.uniform(-.6,.6),(a[1]+c[1])/2+g.uniform(-.6,.6))]
    m=b.part(b.poly(Q),col or ST[seed%4],r or min(rx,ry)*.55,bump,3,tex=.16)
    # facetas talladas y lascas
    for _ in range(int(rx*ry/70)+1):
        a=g.uniform(0,math.tau); k=g.uniform(.2,.75); x,y=cx+math.cos(a)*rx*k,cy+math.sin(a)*ry*k; L=g.uniform(3,min(rx,ry)*.6); t=g.uniform(.4,1.2)*g.choice((1,-1))
        l=b.line([(x,y),(x+L*math.cos(t),y+L*math.sin(t))],1)&m; b.al[l]*=.5; l2=np.roll(l,1,0)&m; b.al[l2]=np.minimum(b.al[l2]*1.35,255)
    for i in range(grietas+(2 if CALOR and grietas else 0)):
        a=g.uniform(0,math.tau); x,y=cx+math.cos(a)*rx*.5,cy+math.sin(a)*ry*.5; pts=[(x,y)]; t=a+math.pi+g.uniform(-.6,.6)
        for _ in range(g.randint(3,5)): t+=g.uniform(-.8,.8); x+=math.cos(t)*rx*.22; y+=math.sin(t)*ry*.22; pts.append((x,y))
        w=b.line(pts,2.6,1.4,False)&m; b.al[w]=(60,18,14); b.e[w]=(170,48,18); c=b.line(pts,1.3,.8,False)&m; b.e[c]=(255,176,66)
        if g.random()<.7: q=b.line([pts[1],(pts[1][0]+g.uniform(-6,6),pts[1][1]+g.uniform(-6,6))],1,1,False)&m; b.e[q]=(235,96,28)
    if musgo:
        z=(noise(b.h,b.w,3,seed+500)>.08); yy=np.mgrid[0:b.h,0:b.w][0]; q=m&z&(yy<b.tr([(cx,cy)])[0][1]-ry*b.g*(1-musgo)) if not CALOR else m&False; b.al[q]=b.al[q]*.35+np.array([70,104,52])*.65
    return m
def cadena(b,P,s=5,col='#7d8194'):
    Q=spline(P,False,24); acc=0; k=0; last=Q[0]
    for q in Q:
        acc+=math.dist(q,last); last=q
        if acc>=s:
            acc=0; k+=1
            if k%2: m=b.ell(q[0],q[1],3.2,2.4)&~b.ell(q[0],q[1],1.5,.8)
            else: m=b.ell(q[0],q[1],1.6,2.6)
            b.part(m,col,2,ol=.55,sp=.8,ao=.8)
def coloso():
    b=H.lienzo(230,226); po(b,'todo',114,218)
    # juntas de lava que unen las piedras
    for pieza,px,py,P,w in(('brazoD',172,84,[(150,84),(186,88),(198,112),(199,160)],17),('brazoI',52,84,[(80,84),(46,86),(34,112),(32,160)],17),('',0,0,[(98,150),(88,176),(84,204)],18),('',0,0,[(130,150),(140,178),(146,204)],18)):
        if abs(H.POSE.get(pieza,(0,0,0))[2])>60: continue
        po(b,pieza,px,py); m=b.part(b.line(P,w),'#3a1a1c',5,3,2); m2=b.line(P,w*.45)&(noise(b.h,b.w,3,9)>-.12); b.e[m2]=(214,74,24); m3=b.line(P,w*.2)&(noise(b.h,b.w,2,8)>-.1); b.e[m3]=(255,178,70); b.F()
    po(b,'brazoD',172,84)
    # brazo derecho (fondo, apoyado)
    roca(b,180,82,28,25,3,musgo=.7); roca(b,195,119,21,22,8); b.part(b.poly([(181,132),(213,130),(214,140),(182,143)]),FE,3,sp=.8); roca(b,199,162,23,24,5,r=14)
    for i,(x,y) in enumerate(((184,180),(195,186),(207,184),(217,176))): roca(b,x,y,8,9,20+i,grietas=0)
    b.F()
    # piernas
    roca(b,88,176,21,20,11); roca(b,140,178,22,20,14); roca(b,84,204,27,16,9,musgo=.3); roca(b,146,206,28,15,6,musgo=.3)
    for i,x in enumerate((62,74,87,100)): roca(b,x,214,7,6,30+i,grietas=0)
    for i,x in enumerate((126,139,152,166)): roca(b,x,215,7,6,40+i,grietas=0)
    po(b,'torso',114,170)
    # cadera, faldon de tela rota
    roca(b,114,154,37,20,2); b.part(b.blob([(92,150),(114,156),(138,150),(142,176),(134,170),(129,192),(121,176),(113,198),(106,178),(97,188),(95,170),(88,174)]),'#6b2430',6,3,3,tex=.12); b.part(b.line([(93,153),(114,159),(138,153)],3),'#b98a34',1.5,sp=.8)
    b.part(b.poly([(105,152),(114,147),(124,152),(121,166),(114,171),(107,166)]),'#c9973c',4,sp=1); b.part(b.ell(114,159,4,4),'#ff9a3c',2,emi=1)
    # torso
    roca(b,114,104,52,46,7,r=26,bump=6,grietas=4,musgo=.45,n=13); roca(b,88,84,25,19,12,r=12,grietas=1,musgo=.4); roca(b,140,84,26,20,16,r=12,grietas=1,musgo=.3); roca(b,93,128,18,12,17,grietas=1); roca(b,136,128,19,12,19,grietas=1)
    # nucleo con rejilla
    m=b.part(b.ell(114,108,19,19),FE,4,sp=1); c=b.part(b.ell(114,108,14.5,14.5),'#7a1e10',5); b.e[c]=(200,60,18)
    for r,k in((12+PULSO,(240,104,28)),(9+PULSO,(255,160,52)),(6+PULSO+CALOR*2,(255,214,110)),(3+PULSO+CALOR*2,(255,250,220))): b.e[b.ell(114,107,r,r)]=k
    for a in range(0,360,45): b.part(b.poly([(114+13*math.cos(math.radians(a-7)),108+13*math.sin(math.radians(a-7))),(114+24*math.cos(math.radians(a)),108+24*math.sin(math.radians(a))),(114+13*math.cos(math.radians(a+7)),108+13*math.sin(math.radians(a+7)))]),'#8a8ea2',2,sp=1)
    for x in(107,121): b.part(b.line([(x,96),(x,121)],2),FE,1,sp=1)
    b.part(b.line([(101,108),(127,108)],2),FE,1,sp=1)
    # cadenas cruzadas y armas clavadas
    cadena(b,[(66,72),(84,104),(92,128),(84,150)]); cadena(b,[(166,70),(148,100),(146,130),(158,152)])
    for (x,y,a,L) in((152,62,-62,34),(162,70,-40,28),(74,62,-125,30)):
        t=math.radians(a); u=(math.cos(t),math.sin(t)); b.part(b.line([(x,y),(x+u[0]*L,y+u[1]*L)],2.6),'#aeb6c8',1.2,sp=1); q=(x+u[0]*L*.68,y+u[1]*L*.68); b.part(b.line([(q[0]-u[1]*6,q[1]+u[0]*6),(q[0]+u[1]*6,q[1]-u[0]*6)],2.4),'#8d6b2f',1.2,sp=1); b.part(b.line([q,(x+u[0]*L,y+u[1]*L)],2.6),'#5a3826',1.2)
    po(b,'cabeza',114,76)
    # cabeza: yelmo de piedra con cuernos
    for s in(-1,1):
        X=lambda v:114+s*v
        b.part(b.blob([(X(20),46),(X(34),42),(X(43),30),(X(44),12),(X(50),26),(X(48),42),(X(38),54),(X(22),58)]),'#cbbfa6',5,1.5,2,tex=.12)
        for t in(28,36,43): b.part(b.line([(X(t),42-(t-28)*.7),(X(t+4),51-(t-28)*.9)],1),'#7d6f58',1,ol=1)
    roca(b,114,52,27,27,13,r=13,grietas=1,n=11,musgo=.25)
    b.part(b.blob([(94,46),(114,41),(134,46),(131,62),(122,74),(114,77),(106,74),(97,62)]),'#1a1218',6)
    b.part(b.poly([(91,44),(114,37),(137,44),(136,50),(114,45),(92,50)]),'#8a8ea2',3,sp=1); b.part(b.poly([(111,36),(117,36),(118,62),(114,66),(110,62)]),'#8a8ea2',2.5,sp=1)
    for s in(-1,1):
        e=b.poly([(114+s*5,55),(114+s*17,50),(114+s*16,57),(114+s*8,60)]); b.a|=e; b.e[e]=(255,150,40); e=b.poly([(114+s*8,56),(114+s*14,53.5),(114+s*13,56.5)]); b.e[e]=(255,246,200)
    for i in range(6): b.part(b.poly([(101+i*4.6,66),(105+i*4.6,66),(103+i*4.6,72)]),'#d9cdb2',1)
    for i in range(5): b.part(b.poly([(104+i*4.4,77),(108+i*4.4,77),(106+i*4.4,71)]),'#d9cdb2',1)
    b.part(b.poly([(108,20),(114,8),(120,20),(120,30),(108,30)]),'#c9973c',3,sp=1); b.part(b.ell(114,24,3,3),'#ff9a3c',2,emi=1)
    b.F(); po(b,'brazoI',52,84)
    # hombro y brazo izquierdo en guardia
    roca(b,48,80,28,24,4,r=14,musgo=.75,grietas=1)
    for i in range(3): x=30+i*16; b.part(b.poly([(x-5,66-i%2*3),(x+1,44-i%2*5),(x+7,65-i%2*3)]),'#a39aa8',3,1.5,2)
    roca(b,36,116,22,23,10); b.part(b.poly([(14,128),(51,127),(52,139),(15,141)]),FE,3,sp=.8)
    for x in(20,28,36,45): b.part(b.ell(x,134,1.7,1.7),'#aeb6c8',1.2,sp=1)
    roca(b,31,162,26,25,15,r=15,grietas=3)
    for i,(x,y) in enumerate(((12,178),(24,186),(37,187),(49,179))): roca(b,x,y,9,9,50+i,grietas=0)
    cadena(b,[(33,140),(22,156),(6,170),(8,196),(20,212)],5)
    b.F(); b.F(); b.F()
    return b

# ---------- enemigos pequeños ----------
def cascote():
    b=H.lienzo(80,72); po(b,'todo',40,66)
    po(b,'brazo2',22,34); roca(b,20,40,8,9,3,musgo=.6); roca(b,16,53,9,8,5,grietas=1); b.F()
    po(b,'piernaA',32,54); roca(b,31,60,9,7,9,grietas=0); b.F(); po(b,'piernaB',50,54); roca(b,51,60,9,7,6,grietas=0); b.F()
    po(b,'torso',40,56); roca(b,40,42,18,16,7,r=9,bump=5,grietas=2,musgo=.5,n=11)
    c=b.part(b.ell(40,46,5,5),'#7a1e10',3); b.e[c]=(255,120,36); b.e[b.ell(40,45.5,3,3)]=(255,220,120)
    po(b,'cabeza',42,28); roca(b,42,22,13,11,13,r=7,grietas=1,musgo=.4,n=9); b.part(b.blob([(33,21),(44,17),(55,21),(53,28),(43,30),(35,28)]),'#1a1218',4)
    for x in(41,50): e=b.poly([(x-3,22),(x+3,21),(x+2.5,26),(x-2,26)]); b.a|=e; b.e[e]=(255,150,40); e=b.poly([(x-1.5,23),(x+2,22.4),(x+1.6,25)]); b.e[e]=(255,240,180)
    for x in(34,42,50): b.part(b.poly([(x-3,14),(x,5),(x+3,13)]),'#a39aa8',2,1,2)
    b.F(); b.F()
    po(b,'brazo',58,36); roca(b,60,41,9,9,10,musgo=.4); roca(b,65,54,11,10,15,grietas=1); 
    for i,(x,y) in enumerate(((59,62),(66,63),(72,60))): roca(b,x,y,4,4,20+i,grietas=0)
    b.F(); b.F(); return b
def ascua(t=0):
    b=H.lienzo(60,66); po(b,'todo',30,56)
    def lengua(w,h,c,f,ys=0):
        P=[(30-w,44+ys),(30-w*1.05,34+ys),(30-w*.55+math.sin(t*1.57+f)*3,24-h*.3+ys),(30-w*.1+math.sin(t*1.57+f+1)*4,30-h+ys),(30+w*.4,26-h*.2+ys),(30+w*.95+math.sin(t*1.57+f+2)*2,30+ys),(30+w,43+ys),(30,51+ys)]
        m=b.blob(P); b.a|=m; b.e[m]=c; b.al[m]=c; return m
    lengua(17,24,(150,40,18),0); lengua(15,20,(226,84,24),.6,1); lengua(11.5,14,(255,150,44),1.2,2); lengua(8,8,(255,214,104),1.8,3)
    roca(b,30,46,12,8,7,r=5,grietas=2); 
    for x in(25,36): e=b.poly([(x-3.4,33),(x+2.6,31.5 if x<30 else 33),(x+2.4,38),(x-2.4,38)]); b.e[e]=0; b.al[e]=(48,12,16); e=b.poly([(x-.8,35),(x+1.4,34.4),(x+1.2,37)]); b.e[e]=(255,252,224)
    e=b.blob([(27,40),(31,41.4),(35,40),(33,43),(29,43)]); b.e[e]=0; b.al[e]=(70,16,14)
    for i,(x,y) in enumerate(((10,40),(50,36),(14,22),(47,18))): dy=math.sin(t*1.57+i*1.7)*2.4; roca(b,x,y+dy,3.4-i*.3,3-i*.3,30+i,grietas=0)
    b.F(); return b
