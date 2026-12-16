"""Settings scene, step 2: widen her burrow picture to the strip size (1428 x 517) with soil, grass and a few of her
flowers, and erase the drawn title (the app draws it)."""
import numpy as np, cv2, json
from PIL import Image
S=np.array(Image.open('/tmp/s1/w/scene-empty.png').convert('RGB')).astype(float)
M=np.array(Image.open('/tmp/s1/w/mock-d.png').convert('RGB')).astype(float)
W,H=1428,517; L0=600; SX0,SX1=24,736          # scene columns kept, placed from canvas x L0
OFF=L0-SX0
rng=np.random.default_rng(11)
# dark sky profile (rows), from columns without title or decor
prof=np.median(M[:,400:760],1)
prof[95:]=prof[60:90].mean(0)
C=np.repeat(prof[:H,None,:],W,1).copy()
# gear from her title, for the app's title
g=M[15:80,45:112]; ga=(np.abs(g-prof[15:80,None,:]).sum(2)>60)
ys,xs=np.where(ga); gb=g[ys.min():ys.max()+1,xs.min():xs.max()+1]; gm=ga[ys.min():ys.max()+1,xs.min():xs.max()+1]
Image.fromarray(np.dstack([gb,gm*255]).astype(np.uint8)).save('/tmp/s1/sp/gear-raw.png')
# scene, title rows replaced by sky
Sc=S.copy(); Sc[:88]=prof[:88,None,:]
sky=(np.abs(Sc[:160]-prof[:160,None,:]).sum(2)<40)
Sc[:160][sky]=np.broadcast_to(prof[:160,None,:],Sc[:160].shape)[sky]
C[:497,L0:L0+(SX1-SX0)]=Sc[:497,SX0:SX1]
filled=np.zeros((H,W),bool); filled[:497,L0:L0+(SX1-SX0)]=True
orig=filled.copy()
core=cv2.erode(orig.astype(np.uint8),np.ones((1,13),np.uint8))>0
filled[:150,:]=True                              # sky everywhere above the grass band
def quilt(target,srcs,P=24,O=8,cand=120,order='lr',align=False):
    """fill target (bool HxW) with patches from srcs (list of canvas rects y0,y1,x0,x1 already filled)"""
    global C,filled
    ys,xs=np.where(target); ty0,ty1,tx0,tx1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    xsteps=list(range(tx0,tx1,P-O)); 
    if order=='rl': xsteps=list(range(tx1-P,tx0-P,-(P-O)))
    for gy in range(ty0,ty1,P-O):
        for gx in xsteps:
            y0,y1,x0,x1=gy,min(H,gy+P),max(0,gx),min(W,gx+P)
            if x1<=x0: continue
            reg=target[y0:y1,x0:x1]
            if not reg.any(): continue
            known=filled[y0:y1,x0:x1]
            best=None;be=1e18
            for _ in range(cand):
                r=srcs[rng.integers(len(srcs))]; sy0,sy1,sx0,sx1=r
                h,w=y1-y0,x1-x0
                if sy1-sy0<h or sx1-sx0<w: continue
                sy=gy if align else rng.integers(sy0,sy1-h+1)
                if align and not (sy0<=sy and sy+h<=sy1): continue
                sx=rng.integers(sx0,sx1-w+1)
                p=C[sy:sy+h,sx:sx+w]
                e=((p-C[y0:y1,x0:x1])**2).sum(2)[known].sum() if known.any() else 0
                if e<be: be,best=e,p.copy()
            if best is None: continue
            unk=(~known).astype(np.uint8)
            d=cv2.distanceTransform(1-unk,cv2.DIST_L2,3) if unk.any() else np.full(unk.shape,99.)
            w_=np.clip(1-d/O,0,1); w_[~known]=1
            w_[core[y0:y1,x0:x1]]=0
            w_=w_*reg
            C[y0:y1,x0:x1]=w_[...,None]*best+(1-w_[...,None])*C[y0:y1,x0:x1]
            filled[y0:y1,x0:x1]|=reg
# --- grass band: from columns with no tall flowers above them, at the same height ---
Lm=M.mean(2)
okcol=[x for x in range(SX0+4,SX1-4) if (np.abs(M[92:146,x]-prof[92:146]).sum(1)<45).all()]
runs=[];s=None
for x in okcol:
    if s is None or x!=p+1:
        if s is not None and p-s>=26: runs.append((s,p))
        s=x
    p=x
if p-s>=26: runs.append((s,p))
print('grass runs',runs)
gsrc=[(146,222,a+OFF,b+OFF) for a,b in runs if a>=500]
for x0,x1,order in [(0,L0+12,'rl'),(L0+(SX1-SX0)-12,W,'lr')]:
    t=np.zeros((H,W),bool); t[146:222,x0:x1]=True; t&=~core
    filled[146:222,x0:x1]&=orig[146:222,x0:x1]
    quilt(t,gsrc,P=30,O=10,cand=150,order=order,align=True)
# --- soil: from soil-only parts of her picture ---
ssrc=[(466,495,26+OFF,734+OFF),(208,243,470+OFF,734+OFF),(340,495,26+OFF,52+OFF)]
for x0,x1,order in [(0,L0+12,'rl'),(L0+(SX1-SX0)-12,W,'lr')]:
    t=np.zeros((H,W),bool); t[212:H,x0:x1]=True; t&=~core
    quilt(t,ssrc,P=28,O=9,cand=150,order=order)
t=np.zeros((H,W),bool); t[495:H,:]=True; t&=~(orig&(np.mgrid[0:H,0:W][0]<495)); orig[495:]=False; filled[495:]=False; core=cv2.erode(orig.astype(np.uint8),np.ones((11,1),np.uint8))>0; core[:480]|=cv2.erode(orig.astype(np.uint8),np.ones((1,13),np.uint8))[:480]>0
quilt(t,ssrc,P=28,O=9,cand=150)
# --- a few of her flowers on the new grass ---
def cut(box):
    x0,y0,x1,y1=box; p=M[y0:y1,x0:x1]; a=np.abs(p-prof[y0:y1,None,:]).sum(2)>55
    a=cv2.morphologyEx(a.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8))>0
    return p,a
def put(box,cx,base,k=1.0,flip=False):
    p,a=cut(box)
    if flip: p,a=p[:,::-1],a[:,::-1]
    h,w=a.shape; nh,nw=round(h*k),round(w*k)
    p=np.array(Image.fromarray(p.astype(np.uint8)).resize((nw,nh),Image.LANCZOS)).astype(float)
    a=np.array(Image.fromarray((a*255).astype(np.uint8)).resize((nw,nh),Image.LANCZOS)).astype(float)/255
    x0=int(cx-nw/2); y0=int(base-nh)
    reg=C[y0:y0+nh,x0:x0+nw]; C[y0:y0+nh,x0:x0+nw]=a[...,None]*p+(1-a[...,None])*reg
ORANGE=(100,92,192,170); PINK=(214,98,292,168); RIGHTF=(580,88,664,176)
put(PINK,250,172,0.8); put(ORANGE,470,172,0.75,flip=True)
put(RIGHTF,1372,180,0.9,flip=True)
Image.fromarray(np.clip(C,0,255).astype(np.uint8)).save('/tmp/s1/w/settings-bg.png')
json.dump(dict(OFF=OFF),open('/tmp/s1/w/off.json','w'))
