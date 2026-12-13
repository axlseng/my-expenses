"""Paint a pixel-art style mealworm along a curve (design px). Returns rgba layer + its top-left."""
import numpy as np, cv2
from PIL import Image
def bezier(p, n=200):
    p=np.array(p,float); t=np.linspace(0,1,n)[:,None]
    if len(p)==3: return (1-t)**2*p[0]+2*(1-t)*t*p[1]+t**2*p[2]
    return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t**2*p[2]+t**3*p[3]
def worm(points, thick, ss=4):
    pts=bezier(points)
    x0,y0=np.floor(pts.min(0)-thick-4).astype(int); x1,y1=np.ceil(pts.max(0)+thick+4).astype(int)
    W,H=(x1-x0)*ss,(y1-y0)*ss
    P=(pts-[x0,y0])*ss
    body=np.zeros((H,W),np.uint8); out=np.zeros((H,W),np.uint8)
    # taper a little at both ends
    n=len(P); seglen=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; Ltot=seglen[-1]
    for i,(x,y) in enumerate(P):
        u=seglen[i]/Ltot; r=thick*ss/2*(0.75+0.25*np.sin(np.pi*min(1,max(0,u))))
        cv2.circle(body,(int(x),int(y)),int(r),255,-1)
        cv2.circle(out,(int(x),int(y)),int(r+2*ss),255,-1)
    rgb=np.zeros((H,W,3),float)
    base=np.array([226,168,78.]); hi=np.array([248,212,128.]); dark=np.array([150,92,38.]); line=np.array([62,40,26.])
    # shading across the body: lighter on top
    dist=cv2.distanceTransform(body,cv2.DIST_L2,5); dn=dist/(dist.max()+1e-6)
    yy,xx=np.mgrid[0:H,0:W]
    rgb[:]=base
    rgb=rgb*(0.85+0.15*dn[...,None])
    # segments: bands perpendicular to the curve
    from scipy.spatial import cKDTree
    tr=cKDTree(P); d,idx=tr.query(np.c_[xx.ravel(),yy.ravel()]); s=seglen[idx].reshape(H,W)
    period=thick*ss*0.42
    band=((s%period)<period*0.2)
    rgb[band]=dark
    # highlight stripe
    nrm=np.gradient(P,axis=0); nrm=np.c_[-nrm[:,1],nrm[:,0]]; nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)+1e-6
    off=(np.c_[xx.ravel(),yy.ravel()]-P[idx]); side=(off*nrm[idx]).sum(1).reshape(H,W)
    hl=(side<-thick*ss*0.12)&(side>-thick*ss*0.32)&~band
    rgb[hl]=hi
    a=np.zeros((H,W),float); a[out>0]=1
    rgb[(out>0)&(body==0)]=line
    rgba=np.dstack([rgb,a*255]).astype(np.uint8)
    im=Image.fromarray(rgba).resize((W//ss,H//ss),Image.BOX)
    r=np.array(im); r[...,3]=np.where(r[...,3]>110,255,0)
    return r,x0,y0
if __name__=='__main__':
    r,x,y=worm([(10,10),(40,40),(80,20)],13)
    c=Image.new('RGBA',(r.shape[1],r.shape[0]),(120,120,120,255)); c.alpha_composite(Image.fromarray(r)); c.resize((c.width*6,c.height*6),Image.NEAREST).save('/tmp/shots/worm-test.png')
