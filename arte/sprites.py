# Dibuja las hojas de animación de héroes y enemigos.
#   python3 sprites.py   ->  ../cliente/src/arte/*.png
import sys, os
import heroes as H
from motor import *
SAL=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../cliente/src/arte'); os.makedirs(SAL,exist_ok=True)
W,HH,PX,PY=150,112,62,102   # tamaño de cada cuadro y dónde van los pies
LUZ=dict(amb=(.46,.45,.58),key=((-.45,-.8,.65),(.74,.70,.66)))
LADO=[(150,60,36,190,(.55,.30,.14))]     # un poco de luz cálida por la derecha
def cuadro(b,luz=LUZ,lados=LADO):
    o=render(b,luz['amb'],lados,luz['key'],vig=0); o=np.clip(o,0,255)
    return np.dstack((o,b.a*255)).astype('uint8')
def hoja(nombre,cuadros):
    im=Image.fromarray(np.concatenate(cuadros,1),'RGBA'); im.save(f'{SAL}/{nombre}.png'); print(nombre,im.size,len(cuadros)); return im
# --- poses comunes: 0-3 quieto, 4-7 andar, 8-10 atacar, 11 golpe recibido, 12 caído, 13 magia ---
def poses(cae,ataque,magia):
    q=[dict(torso=(0,d,0),capa=(0,d*.5,c),brazo=(0,0,a),brazo2=(0,0,-a)) for d,c,a in((0,0,0),(1,2,2),(1,3,3),(0,1,1))]
    an=[dict(torso=(0,d,2),capa=(-1,d,c),piernaA=(0,d*.5,a),piernaB=(0,d*.5,-a),brazo=(0,0,-a*.35),brazo2=(0,0,a*.6)) for d,a,c in((0,16,6),(-2,4,9),(0,-16,7),(-2,-4,4))]
    return q+an+ataque+[dict(torso=(-4,1,-10),capa=(0,0,-8),brazo=(-2,2,16),brazo2=(0,0,20),piernaB=(2,0,-6)),cae,magia]
AT=[dict(torso=(-3,1,-6),capa=(0,0,-4),brazo=(-3,-2,-62),brazo2=(0,0,20),piernaA=(-2,0,6)),
    dict(torso=(6,1,9),capa=(0,0,14),brazo=(3,1,34),brazo2=(2,0,-30),piernaB=(4,0,-10),piernaA=(-2,0,10)),
    dict(torso=(5,2,7),capa=(0,0,9),brazo=(2,3,58),brazo2=(2,0,-18),piernaB=(4,0,-8),piernaA=(-1,0,6))]
ATM=[dict(torso=(-2,1,-4),brazo=(-3,3,-8),capa=(0,0,3)),dict(torso=(4,0,6),brazo=(7,-7,12),capa=(0,0,-5)),dict(torso=(3,1,4),brazo=(5,-3,8),capa=(0,0,-3))]
HER={ # función, tamaño del dibujo, x de los pies, ataque, pose caído, pose de magia
 'guerrera':(H.guerrera,110,90,44,84,AT,dict(todo=(26,-27,-82),brazo=(2,4,78),capa=(0,0,10)),dict(torso=(-1,0,-3),brazo=(0,-3,-38),capa=(0,0,4))),
 'mago':(H.mago,90,96,42,92,ATM,dict(todo=(30,-27,-82),brazo=(2,8,14)),dict(torso=(0,-2,-3),brazo=(2,-12,4),capa=(0,0,2))),
 'clerigo':(H.clerigo,90,90,42,86,AT,dict(todo=(28,-20,-82),brazo=(2,4,84)),dict(torso=(0,-1,-4),brazo=(-1,-6,-12),capa=(0,0,2))),
 'picaro':(H.picaro,96,84,42,79,AT,dict(todo=(26,-28,-82),brazo=(2,4,80),capa=(0,0,8)),dict(torso=(0,1,2),brazo=(0,0,-20),capa=(0,0,4)))}
def heroe(n):
    f,w,h,fx,fy,at,cae,mag=HER[n]; H.LIENZO=(W,HH,PX-fx,PY-fy); c=[]
    for p in poses(cae,at,mag): H.POSE=p; c.append(cuadro(f()))
    H.POSE={}; return hoja(n,c)
import jefe as J
# Coloso: 0-3 quieto, 4-5 andar, 6-7 puñetazo, 8 prepara (brazos arriba), 9 golpea el suelo, 10 dolor
CW,CH,E=290,232,.86
def coloso(calor):
    J.CALOR=calor; c=[]; H.LIENZO=(CW,CH,0,0)
    q=[dict(torso=(0,d,0),cabeza=(0,d*.6,0),brazoI=(0,d*1.3,0),brazoD=(0,d*1.3,0)) for d in(0,1.5,3,1.5)]
    q+=[dict(todo=(0,0,3),torso=(0,1,1),brazoI=(0,-4,4),brazoD=(0,2,3)),dict(todo=(0,0,-3),torso=(0,1,-1),brazoI=(0,2,-3),brazoD=(0,-4,-4))]
    q+=[dict(torso=(6,0,5),brazoI=(4,-16,26),cabeza=(2,0,4),brazoD=(4,2,0)),dict(torso=(-8,4,-7),brazoI=(-16,6,34),cabeza=(-3,2,-4),brazoD=(-4,3,-4))]
    q+=[dict(torso=(0,-3,0),cabeza=(0,-3,0),brazoI=(4,-14,136),brazoD=(-4,-14,-136)),dict(torso=(-4,10,-4),cabeza=(-4,8,-2),brazoI=(-6,14,10),brazoD=(-14,14,12)),dict(torso=(5,2,5),cabeza=(3,2,8),brazoI=(6,2,-10),brazoD=(4,0,-8))]
    for i,p in enumerate(q):
        H.POSE=p; J.PULSO=(0,.7,1.6,.7)[i%4] if i<4 else 1; H.LIENZO=(CW,CH,(CW-230*E)/2/1,CH-226*E-4); 
        b=esc(J.coloso); c.append(cuadro(b,lados=[(118,130,40,90,(.6,.22,.06))]))
    H.POSE={}; J.CALOR=0; J.PULSO=0; return hoja('coloso2' if calor else 'coloso',c)
def esc(f):
    # dibuja más pequeño: encoge todo alrededor de la esquina
    L=H.lienzo
    def l2(w,h): b=Buf(H.LIENZO[0],H.LIENZO[1]); b.T(H.LIENZO[2],H.LIENZO[3],0,0,0,E); return b
    H.lienzo=l2
    try: return f()
    finally: H.lienzo=L
# Cascote y ascua: 0-3 quieto, 4-7 andar, 8-10 atacar, 11 dolor
def cascote():
    H.LIENZO=(96,84,8,10); c=[]
    q=[dict(torso=(0,d,0),cabeza=(0,d*.5,0),brazo=(0,d,0),brazo2=(0,d,0)) for d in(0,1,2,1)]
    q+=[dict(todo=(0,-abs(a)*.12,a*.3),piernaA=(a*.25,0,0),piernaB=(-a*.25,0,0),brazo=(0,0,-a),brazo2=(0,0,a)) for a in(14,0,-14,0)]
    q+=[dict(torso=(-4,0,-8),brazo=(-3,-2,-38),brazo2=(-2,0,10)),dict(torso=(7,2,12),brazo=(12,2,-20),brazo2=(4,0,-14),cabeza=(2,0,4)),dict(torso=(5,2,8),brazo=(9,6,4),cabeza=(1,0,2)),dict(torso=(-5,1,-12),brazo=(-3,0,16),brazo2=(-2,0,16),cabeza=(-2,0,-8))]
    for p in q: H.POSE=p; c.append(cuadro(J.cascote()))
    H.POSE={}; return hoja('cascote',c)
def ascua():
    H.LIENZO=(72,78,6,6); c=[]
    q=[dict(todo=(0,d,0)) for d in(0,-2,-3,-1)]+[dict(todo=(0,d,8)) for d in(0,-2,-3,-1)]+[dict(todo=(-4,-3,-12)),dict(todo=(6,0,14)),dict(todo=(3,0,6)),dict(todo=(-5,1,-18))]
    for i,p in enumerate(q): H.POSE=p; c.append(cuadro(J.ascua(i%4)))
    H.POSE={}; return hoja('ascua',c)
if __name__=='__main__':
    n=sys.argv[1:] or [*HER,'coloso','coloso2','cascote','ascua']
    F={'coloso':lambda:coloso(0),'coloso2':lambda:coloso(1),'cascote':cascote,'ascua':ascua}
    if n[0]=='ver':
        ims=[heroe(k) for k in HER]; S=Image.new('RGB',(W*7,HH*8),'#4a4a66')
        for i,im in enumerate(ims):
            for k in range(14): q=im.crop((k*W,0,k*W+W,HH)); S.paste(q,((k%7)*W,(i*2+k//7)*HH),q)
        S.resize((S.width*2,S.height*2),0).save('/tmp/ff/h.png')
    else: [F[k]() if k in F else heroe(k) for k in n]
