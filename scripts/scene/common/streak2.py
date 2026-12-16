"""Millie's orange streak, from her real photos: a soft, light apricot wash of fur that starts on top of her head
between the ears (a little to her left = viewer's right), runs down past the base of that ear and fades out just
above the outer corner of that eye. paint(rgba, eye_l, eye_r) -> rgba (eyes in sprite px, viewer's left/right).
remove_old(rgba, eye_l, eye_r) first turns any older tan patch on the head back into her cream fur."""
import numpy as np, cv2
APRICOT=np.array([0.97,0.78,0.57])          # multiply on her cream fur -> light apricot
def frame(rgba,eye_l,eye_r):
    eL=np.array(eye_l,float); eR=np.array(eye_r,float); d=np.linalg.norm(eR-eL)
    u=(eR-eL)/d; n=np.array([u[1],-u[0]])        # n points up the head
    m=(eL+eR)/2; al=rgba[...,3]>0; H,W=al.shape
    # head top: walk up from between the eyes until her outline ends
    t=0
    for s in np.arange(0,3*d,0.5):
        p=m+n*s; x,y=int(round(p[0])),int(round(p[1]))
        if 0<=x<W and 0<=y<H and al[y,x]: t=s
        elif s>0.3*d: break
    return m,u,n,d,max(t,0.6*d)
def masks(rgba):
    rgb=np.ascontiguousarray(rgba[...,:3]); al=rgba[...,3]>0
    hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV).astype(int); L=rgb.astype(float).mean(2)
    inner=cv2.erode(al.astype(np.uint8),np.ones((5,5),np.uint8))>0
    pink=((hsv[...,0]<=9)|(hsv[...,0]>=165))&(hsv[...,1]>40)
    return rgb,al,hsv,L,inner,pink
def remove_old(rgba,eye_l,eye_r,TH=11):
    m,u,n,d,top=frame(rgba,eye_l,eye_r)
    rgb,al,hsv,L,inner,pink=masks(rgba); H,W=al.shape; yy,xx=np.mgrid[0:H,0:W]
    rel=np.stack([xx-m[0],yy-m[1]],-1); U=(rel@u)/d; V=(rel@n)/top
    head=(V>-0.35)&(V<1.35)&(np.abs(U)<2.0)
    RB=rgb[...,0].astype(int)-rgb[...,2].astype(int)
    base=np.median(RB[inner&head&~pink&(L>170)])
    tan=inner&head&~pink&(RB>base+TH)&(hsv[...,0]>=6)&(hsv[...,0]<=30)&(L>85)
    tan=cv2.dilate(cv2.morphologyEx(tan.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)),np.ones((7,7),np.uint8)).astype(bool)&inner&~pink&(L>85)
    fur=inner&head&~tan&~pink&(hsv[...,1]<45)&(L>170)
    if fur.sum()<20 or not tan.any(): return rgba
    out=rgba.copy()
    # take the colour out of the old patch (Lab: a/b -> her fur's), keep its fur texture, lift its shading a little
    lab=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(float)
    fa,fb=np.median(lab[...,1][fur]),np.median(lab[...,2][fur]); fL=np.median(lab[...,0][fur])
    new=lab.copy(); new[...,1]=fa; new[...,2]=fb
    new[...,0]=np.where(lab[...,0]<fL, lab[...,0]+(fL-lab[...,0])*0.92, lab[...,0])
    fixed=cv2.cvtColor(np.clip(new,0,255).astype(np.uint8),cv2.COLOR_LAB2RGB).astype(float)
    soft=np.clip(cv2.GaussianBlur(tan.astype(np.float32),(0,0),max(1.0,d*0.03))*1.6,0,1)[...,None]
    keep=(pink|(L<85))[...,None]
    f=rgb.astype(float)
    out[...,:3]=np.clip(np.where(keep,f,soft*fixed+(1-soft)*f),0,255).astype(np.uint8)
    return out
def paint(rgba,eye_l,eye_r,strength=1.0,seed=3):
    m,u,n,d,top=frame(rgba,eye_l,eye_r)
    rgb,al,hsv,L,inner,pink=masks(rgba); H,W=al.shape; yy,xx=np.mgrid[0:H,0:W]
    rel=np.stack([xx-m[0],yy-m[1]],-1); U=(rel@u)/d; V=(rel@n)/top
    # path of the streak (U in eye spacings, V in head heights) and its half width (eye spacings)
    P=np.array([[0.05,0.98],[0.30,0.80],[0.50,0.58],[0.62,0.36],[0.66,0.18]])
    Wd=np.array([0.32,0.30,0.26,0.20,0.12])
    t=np.linspace(0,1,60); idx=t*(len(P)-1); i0=np.floor(idx).astype(int).clip(0,len(P)-2); f=idx-i0
    path=P[i0]*(1-f[:,None])+P[i0+1]*f[:,None]; wid=Wd[i0]*(1-f)+Wd[i0+1]*f
    # distance to path in eye-spacing units (V scaled to the same units)
    k=top/d
    dist=np.full((H,W),9.0); wsel=np.ones((H,W)); along=np.zeros((H,W))
    for (pu,pv),w,tt in zip(path,wid,t):
        dd=np.sqrt((U-pu)**2+((V-pv)*k)**2)
        better=dd/w<dist/wsel
        dist=np.where(better,dd,dist); wsel=np.where(better,w,wsel); along=np.where(better,tt,along)
    a=np.clip(1.15-(dist/wsel),0,1)**1.4          # soft edge
    a*=np.clip(1.0-np.clip(along-0.85,0,1)*4.0,0,1)  # fades out towards the eye
    a*=np.clip(0.85+along*0.3,0,1)*np.clip((1.12-V)/0.12,0,1)  # lighter right at the crown, stays inside her head
    # fur texture: fine strands running down the streak
    rng=np.random.default_rng(seed); nz=rng.random((H,W)).astype(np.float32)
    s=max(1.0,d*0.025)
    ang=np.degrees(np.arctan2(-(P[-1][1]-P[0][1])*k,(P[-1][0]-P[0][0])))
    kl=int(max(5,d*0.35))|1; ker=np.zeros((kl,kl),np.float32); ker[kl//2,:]=1
    M=cv2.getRotationMatrix2D((kl/2-0.5,kl/2-0.5),ang,1.0); ker=cv2.warpAffine(ker,M,(kl,kl)); ker/=ker.sum()
    tex=cv2.filter2D(cv2.GaussianBlur(nz,(0,0),s*0.6),-1,ker); tex=(tex-tex.mean())/(tex.std()+1e-6)
    a*=np.clip(0.82+0.18*tex,0.5,1.15)
    ok=inner&~pink&(L>135)
    ok=cv2.GaussianBlur(ok.astype(np.float32),(0,0),0.7)
    a=np.clip(a,0,1)*ok*strength
    f_=rgb.astype(float); tgt=f_*APRICOT
    out=rgba.copy(); out[...,:3]=np.clip(f_*(1-a[...,None])+tgt*a[...,None],0,255).astype(np.uint8)
    return out
def restreak2(rgba,eye_l,eye_r,**kw):
    return paint(remove_old(rgba,eye_l,eye_r),eye_l,eye_r,**kw)

def paint_ear(rgba,eye_l,eye_r,ear,strength=1.0,seed=3):
    """Streak from the base of her right ear (on screen) down to just above her right eye."""
    rgb,al,hsv,L,inner,pink=masks(rgba); H,W=al.shape; yy,xx=np.mgrid[0:H,0:W]
    eL=np.array(eye_l,float); eR=np.array(eye_r,float); d=np.linalg.norm(eR-eL)
    ear=np.array(ear,float)
    v=eR-ear; up=np.array([0,-1.0])
    A=ear+np.array([-0.20*d,0.16*d])               # left side of the right ear's base
    Bp=eR+np.array([0.20*d,-0.06*d])               # right side of the right eye          # just above the eye
    mid=(A+Bp)/2+np.array([-d*0.32,-d*0.12])     # bows out toward her forehead, following the head's curve
    t=np.linspace(0,1,80)[:,None]
    path=(1-t)**2*A+2*(1-t)*t*mid+t**2*Bp
    wid=(0.30*(1-t[:,0])+0.15*t[:,0])*d
    dist=np.full((H,W),1e9); wsel=np.ones((H,W)); along=np.zeros((H,W))
    for p,w,tt in zip(path,wid,t[:,0]):
        dd=np.hypot(xx-p[0],yy-p[1])
        better=dd/w<dist/wsel
        dist=np.where(better,dd,dist); wsel=np.where(better,w,wsel); along=np.where(better,tt,along)
    # uneven, furry edges: width wobbles along the streak, edge broken up by fine noise
    rng0=np.random.default_rng(seed+1)
    wob=np.interp(along,np.linspace(0,1,7),1+0.22*rng0.standard_normal(7))
    en=cv2.GaussianBlur(rng0.random((H,W)).astype(np.float32),(0,0),max(1.0,d*0.04)); en=(en-en.mean())/(en.std()+1e-6)
    r=dist/(wsel*wob)+0.12*en
    a=np.clip(1.25-r,0,1)**1.1
    a=cv2.GaussianBlur(a.astype(np.float32),(0,0),max(0.8,d*0.02))
    a*=np.clip(1-np.clip(along-0.9,0,1)*6,0,1)
    rng=np.random.default_rng(seed); nz=rng.random((H,W)).astype(np.float32)
    ang=np.degrees(np.arctan2(-(Bp-A)[1],(Bp-A)[0]))
    kl=int(max(5,d*0.3))|1; ker=np.zeros((kl,kl),np.float32); ker[kl//2,:]=1
    M=cv2.getRotationMatrix2D((kl/2-0.5,kl/2-0.5),ang,1.0); ker=cv2.warpAffine(ker,M,(kl,kl)); ker/=ker.sum()
    tex=cv2.filter2D(cv2.GaussianBlur(nz,(0,0),max(1,d*0.015)),-1,ker); tex=(tex-tex.mean())/(tex.std()+1e-6)
    a*=np.clip(0.82+0.18*tex,0.5,1.15)
    ok=cv2.GaussianBlur((inner&~pink&(L>135)).astype(np.float32),(0,0),0.7)
    a=np.clip(a,0,1)*ok*strength
    f=rgb.astype(float); out=rgba.copy()
    out[...,:3]=np.clip(f*(1-a[...,None])+f*np.array([0.96,0.74,0.52])*a[...,None],0,255).astype(np.uint8)
    return out
