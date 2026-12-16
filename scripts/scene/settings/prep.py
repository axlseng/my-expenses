"""Settings scene, step 1: from her mock strip (x4 sharpened, scaled to design px) cut the sleeping hamsters,
their zzz and the bedding in front of them, and rebuild empty burrows behind them."""
import numpy as np, cv2, json
from PIL import Image
from scipy import ndimage as ndi
A=np.array(Image.open('/tmp/s1/w/mock-d.png').convert('RGB')).astype(float)
H,W=A.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
R,G,B=A[...,0],A[...,1],A[...,2]; L=A.mean(2)
bedding=((B<125)&(R>190)&(G>110))|((G>222)&(R>245)&(B<200))
dark=(L<80)
yellowz=(R>165)&(G>135)&(B<150)&(R-B>70)
out={}; BG=A.copy()
def ell(cx,cy,rx,ry): return ((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1
spec={'millie':dict(E=(213,388,124,74),zbox=(215,255,305,325),bl=((73,393),(373,387)),bx=(70,375)),
      'penny':dict(E=(603,392,88,54),zbox=(598,280,672,338),bl=((480,402),(717,398)),bx=(478,720))}
fronts={}
for who,s in spec.items():
    E=ell(*s['E']); cx,cy,rx,ry=s['E']
    core=ell(cx,cy,rx*0.55,ry*0.5)
    gm=np.full((H,W),cv2.GC_BGD,np.uint8)
    gm[E]=cv2.GC_PR_FGD
    gm[E&(dark|((B<110)&(R>190)))]=cv2.GC_PR_BGD
    gm[core&~dark]=cv2.GC_FGD
    bgd=np.zeros((1,65),np.float64); fgd=np.zeros((1,65),np.float64)
    cv2.grabCut(np.clip(A,0,255).astype(np.uint8),gm,None,bgd,fgd,6,cv2.GC_INIT_WITH_MASK)
    body=(gm==cv2.GC_FGD)|(gm==cv2.GC_PR_FGD)
    lab,n=ndi.label(body); sizes=ndi.sum(body,lab,list(range(1,n+1))); body=lab==(1+np.argmax(sizes))
    body=ndi.binary_fill_holes(body)
    body=cv2.morphologyEx(body.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))>0
    front=bedding&cv2.dilate(body.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)&(yy>s['E'][1])
    spr=body&~front
    # sprite (hamster) and her front bedding
    ys,xs=np.where(spr); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    out[who]=dict(x=int(x0),y=int(y0),w=int(x1-x0),h=int(y1-y0))
    Image.fromarray(np.dstack([A[y0:y1,x0:x1],spr[y0:y1,x0:x1]*255]).astype(np.uint8)).save(f'/tmp/s1/sp/{who}-raw.png')
    fronts[who]=front
    zx0,zy0,zx1,zy1=s['zbox']; z=np.zeros_like(yellowz); z[zy0:zy1,zx0:zx1]=yellowz[zy0:zy1,zx0:zx1]
    z=cv2.dilate(z.astype(np.uint8),np.ones((3,3),np.uint8))>0
    ys,xs=np.where(z); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    out[who+'-zzz']=dict(x=int(x0),y=int(y0),w=int(x1-x0),h=int(y1-y0))
    Image.fromarray(np.dstack([A[y0:y1,x0:x1],z[y0:y1,x0:x1]*255]).astype(np.uint8)).save(f'/tmp/s1/sp/{who}-zzz.png')
    # ---- empty burrow behind her ----
    hole=cv2.dilate(spr.astype(np.uint8),np.ones((5,5),np.uint8))>0
    hole&=~front
    zh=cv2.dilate(z.astype(np.uint8),np.ones((5,5),np.uint8))>0
    (lx,ly),(rx,ry)=s['bl']; btop=np.interp(xx,[lx,rx],[ly,ry])
    above=(hole|zh)&(yy<btop)
    img=np.clip(BG,0,255).astype(np.uint8)
    BG=cv2.inpaint(img,(above).astype(np.uint8),9,cv2.INPAINT_TELEA).astype(float)
    # bedding behind her: copied sideways from her own burrow's bedding at the same height
    below=hole&(yy>=btop)
    srcx=[x for x in range(s['bx'][0],s['bx'][1]) if not hole[:,x].any()]
    rng=np.random.default_rng(7)
    xs_h=np.where(below.any(0))[0]
    if len(xs_h):
        seg=rng.choice(len(srcx)-24); off=0
        for x in xs_h:
            if off%20==0: seg=rng.integers(0,len(srcx)-24)
            sx=srcx[seg+off%20]; off+=1
            col=below[:,x]; BG[col,x]=A[col,sx]
    print(who,out[who],out[who+'-zzz'])
Image.fromarray(np.clip(BG,0,255).astype(np.uint8)).save('/tmp/s1/w/scene-empty.png')
np.save('/tmp/s1/w/fronts.npy',np.stack([fronts['millie'],fronts['penny']]))
json.dump(out,open('/tmp/s1/sp/raw-boxes.json','w'),indent=1)
