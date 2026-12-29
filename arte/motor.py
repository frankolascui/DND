import math,random
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd
SS=4
def hx(c): return np.array([int(c[i:i+2],16) for i in(1,3,5)],float)
def spline(P,closed=True,n=8):
    P=[np.array(p,float) for p in P]; N=len(P); out=[]
    for i in range(N if closed else N-1):
        a,b,c,d=(P[(i-1)%N],P[i],P[(i+1)%N],P[(i+2)%N]) if closed else (P[max(0,i-1)],P[i],P[i+1],P[min(N-1,i+2)])
        for k in range(n):
            t=k/n; out.append(tuple(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)))
    if not closed: out.append(tuple(P[-1]))
    return out
_ns={}
def noise(h,w,s,seed):
    k=(h,w,s,seed)
    if k not in _ns:
        g=np.random.default_rng(seed).random((int(h/s)+3,int(w/s)+3)); z=nd.zoom(g,s,order=1)[:h,:w]; _ns[k]=z-.5
    return _ns[k]
class Buf:
    def __init__(s,w,h):
        s.w,s.h=w,h; s.al=np.zeros((h,w,3)); s.n=np.zeros((h,w,3)); s.n[...,2]=1; s.a=np.zeros((h,w),bool); s.e=np.zeros((h,w,3)); s.sp=np.zeros((h,w)); s.seed=1; s.M=None; s.pila=[]; s.g=1.
    def mask(s,f,bb=None):
        out=np.zeros((s.h,s.w),bool); x0,y0,x1,y1=(0,0,s.w,s.h) if bb is None else (max(0,int(bb[0])-2),max(0,int(bb[1])-2),min(s.w,int(bb[2])+3),min(s.h,int(bb[3])+3))
        if x1<=x0 or y1<=y0: return out
        im=Image.new('L',((x1-x0)*SS,(y1-y0)*SS)); f(ImageDraw.Draw(im),x0,y0); out[y0:y1,x0:x1]=np.array(im.resize((x1-x0,y1-y0),Image.BOX))>120; return out
    def _bb(s,P,r=0): X=[p[0] for p in P]; Y=[p[1] for p in P]; return min(X)-r,min(Y)-r,max(X)+r,max(Y)+r
    # --- poses: mientras esté activa, todo lo que se dibuja se gira y se mueve ---
    def T(s,dx=0,dy=0,ang=0,cx=0,cy=0,esc=1):
        c,k=math.cos(math.radians(ang))*esc,math.sin(math.radians(ang))*esc; m=(c,-k,cx+dx-c*cx+k*cy,k,c,cy+dy-k*cx-c*cy); s.pila.append((s.M,s.g))
        if s.M: a=s.M; m=(a[0]*m[0]+a[1]*m[3],a[0]*m[1]+a[1]*m[4],a[0]*m[2]+a[1]*m[5]+a[2],a[3]*m[0]+a[4]*m[3],a[3]*m[1]+a[4]*m[4],a[3]*m[2]+a[4]*m[5]+a[5])
        s.M=m; s.g*=esc
    def F(s): s.M,s.g=s.pila.pop()
    def tr(s,P):
        if not s.M: return P
        a=s.M; return [(a[0]*x+a[1]*y+a[2],a[3]*x+a[4]*y+a[5]) for x,y in P]
    def poly(s,P): return s._poly(s.tr(P))
    def _poly(s,P): return s.mask(lambda d,a,b:d.polygon([((x-a)*SS,(y-b)*SS) for x,y in P],fill=255),s._bb(P))
    def blob(s,P): return s.poly(spline(P))
    def ell(s,cx,cy,rx,ry):
        if s.M: return s.poly([(cx+rx*math.cos(a),cy+ry*math.sin(a)) for a in np.linspace(0,math.tau,28)[:-1]])
        return s.mask(lambda d,a,b:d.ellipse(((cx-rx-a)*SS,(cy-ry-b)*SS,(cx+rx-a)*SS,(cy+ry-b)*SS),fill=255),(cx-rx,cy-ry,cx+rx,cy+ry))
    def line(s,P,w,w2=None,curve=True):
        P=s.tr(P); w2=w if w2 is None else w2; w,w2=max(1,w*s.g),max(1,w2*s.g); Q=spline(P,False) if curve and len(P)>2 else [tuple(p) for p in P]
        def f(d,a,b):
            M=len(Q)
            for i in range(M*4-3):
                t=i/(M*4-4) if M>1 else 0; k=min(M-2,int(t*(M-1))); u=t*(M-1)-k; x=Q[k][0]*(1-u)+Q[k+1][0]*u-a; y=Q[k][1]*(1-u)+Q[k+1][1]*u-b; r=(w+(w2-w)*t)/2*SS
                d.ellipse((x*SS-r,y*SS-r,x*SS+r,y*SS+r),fill=255)
            for i in range(M-1):
                t=i/max(1,M-1); d.line(((Q[i][0]-a)*SS,(Q[i][1]-b)*SS,(Q[i+1][0]-a)*SS,(Q[i+1][1]-b)*SS),fill=255,width=max(1,int((w+(w2-w)*t)*SS)))
        return s.mask(f,s._bb(Q,max(w,w2)))
    def part(s,m,col,r=5,bump=0,bs=2,tex=.06,ol=.42,sp=0,ao=.55,emi=0,tilt=(0,0),clip=None):
        if clip is not None: m=m&clip
        ys=np.flatnonzero(m.any(1)); full=m
        if not len(ys): return m
        xs=np.flatnonzero(m.any(0)); S=(slice(max(0,ys[0]-3),ys[-1]+4),slice(max(0,xs[0]-3),xs[-1]+4)); m=m[S]; al,N,A,E,SP=s.al[S],s.n[S],s.a[S],s.e[S],s.sp[S]
        s.seed+=1; r=max(1,r*s.g); c=hx(col) if isinstance(col,str) else np.array(col,float)
        if ao<1 and A.any():
            sh=nd.binary_dilation(m); z=np.zeros_like(m); z[2:,1:]=m[:-2,:-1]; q=(sh|z)&~m&A; al[q]*=ao
        d=nd.distance_transform_edt(np.pad(m,1))[1:-1,1:-1]; t=np.clip(d/r,0,1); h=r*np.sqrt(1-(1-t)**2)*.9; h=nd.gaussian_filter(h,.7); H_,W_=m.shape
        def nz(k,sd):
            G=np.random.default_rng(sd).random((int(H_/k)+3,int(W_/k)+3)); return nd.zoom(G,k,order=1)[:H_,:W_]-.5
        if bump: h=h+nz(bs,s.seed)*bump
        gy,gx=np.gradient(h); n=np.dstack((-gx+tilt[0],-gy+tilt[1],np.ones_like(h))); n/=np.linalg.norm(n,axis=2,keepdims=True)
        N[m]=n[m]; k=(1+nz(1.5,s.seed+7777)*2*tex)[...,None]; al[m]=(c*k)[m]; A|=m; SP[m]=sp; E[m]=(c*emi) if emi else 0
        if ol<1: al[m&(d<=1.01)]*=ol
        return full
    def px(s,pts,col,emi=0):
        c=hx(col)
        for x,y in s.tr(pts):
            x,y=(int(x),int(y)) if not s.M else (int(round(x)),int(round(y)))
            if 0<=x<s.w and 0<=y<s.h: s.al[y,x]=c; s.a[y,x]=True; s.n[y,x]=(0,0,1); s.e[y,x]=c*emi
    def tint(s,m,col,k=.5):
        s.al[m&s.a]=s.al[m&s.a]*(1-k)+hx(col)*k
    def flip(s):
        for k in('al','n','a','e','sp'): setattr(s,k,getattr(s,k)[:,::-1].copy())
        s.n[...,0]*=-1; return s
    def blit(s,o,x,y,sil=None):
        x,y=int(x),int(y); X0,Y0=max(0,x),max(0,y); X1,Y1=min(s.w,x+o.w),min(s.h,y+o.h)
        if X1<=X0 or Y1<=Y0: return
        S=(slice(Y0,Y1),slice(X0,X1)); O=(slice(Y0-y,Y1-y),slice(X0-x,X1-x)); m=o.a[O]
        for k in('al','n','e','sp'): getattr(s,k)[S][m]=getattr(o,k)[O][m]
        s.a[S]|=m
    def shadow(s,cx,cy,rx,ry,k=.6):
        yy,xx=np.mgrid[0:s.h,0:s.w]; d=((xx-cx)/rx)**2+((yy-cy)/ry)**2; s.al[d<1]*=1-k*.6; s.al[d<.55]*=1-k*.55
BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
def render(b,amb,lights,key=None,q=10,vig=.4,dith=.8):
    yy,xx=np.mgrid[0:b.h,0:b.w].astype(float); L=np.zeros((b.h,b.w,3))+np.array(amb); spec=np.zeros((b.h,b.w))[...,None]*np.ones(3)
    if key:
        (kx,ky,kz),kc=key; v=np.array([kx,ky,kz],float); v/=np.linalg.norm(v); L+=np.clip((b.n@v),0,1)[...,None]*np.array(kc); hv=v+np.array([0,0,1]); hv/=np.linalg.norm(hv); spec+=(np.clip(b.n@hv,0,1)**24*b.sp)[...,None]*np.array(kc)
    for x,y,z,r,c in lights:
        dx,dy=x-xx,y-yy; dz=float(z); D=np.sqrt(dx*dx+dy*dy+dz*dz); g=np.clip(1-np.hypot(dx,dy*1.25)/r,0,1)**1.4
        nl=(b.n[...,0]*dx+b.n[...,1]*dy+b.n[...,2]*dz)/D; L+=(np.clip(nl*.85+.15,0,1.2)*g)[...,None]*np.array(c)
        hz=dz/D+1; hl=np.sqrt((dx/D)**2+(dy/D)**2+hz**2); s=np.clip((b.n[...,0]*dx/D+b.n[...,1]*dy/D+b.n[...,2]*hz)/hl,0,1)**20; spec+=(s*b.sp*g)[...,None]*np.array(c)
    if vig: L*=(1-vig*np.clip((np.hypot((xx-b.w/2)/(b.w/2),(yy-b.h/2)/(b.h/2))-.7)/.7,0,1))[...,None]
    bb=BAY[(yy.astype(int))%4,(xx.astype(int))%4][...,None]*dith; L=np.floor(np.sqrt(np.clip(L,0,9))*q+bb+.5)/q; L=L**2
    out=b.al*L+spec*150; return np.maximum(out,b.e)
def glow(out,x,y,r,c,p=1,q=7):
    yy,xx=np.mgrid[0:out.shape[0],0:out.shape[1]]; k=np.clip(1-np.hypot(xx-x,yy-y)/r,0,1)**2*p; k=np.floor(k*q+BAY[yy%4,xx%4]+.5)/q; out+=np.clip(k,0,1)[...,None]*np.array(c)
def save(a,p,s=1):
    im=Image.fromarray(np.clip(a,0,255).astype('uint8')); im.resize((im.width*s,im.height*s),Image.NEAREST).save(p) if s>1 else im.save(p); return im
