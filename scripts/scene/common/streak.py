"""Give a drawn Millie sprite the same orange streak as the Home coin Millie.
restreak(rgba, eye_r, ear_r) -> rgba. eye_r: centre of her right eye on screen; ear_r: centre of the pink
inside of her right ear on screen. The coin streak is mapped by the eye->ear line (scale + rotation)."""
import numpy as np, cv2
SOFT=np.load('/tmp/st/streak_soft.npy')
EYE0=np.array([98.0,56.0]); EAR0=np.array([116.0,26.0])
ORANGE=np.array([228,174,116],float)
def similarity(p0,q0,p1,q1):
    v0=q0-p0; v1=q1-p1
    s=np.linalg.norm(v1)/np.linalg.norm(v0); ang=np.arctan2(v1[1],v1[0])-np.arctan2(v0[1],v0[0])
    c,sn=s*np.cos(ang),s*np.sin(ang)
    R=np.array([[c,-sn],[sn,c]]); t=p1-R@p0
    return np.float32([[R[0,0],R[0,1],t[0]],[R[1,0],R[1,1],t[1]]])
def restreak(rgba, eye_r, ear_r, strength=0.85):
    a=rgba.copy(); rgb=a[...,:3].copy(); al=a[...,3]>0; H,W=al.shape
    eye=np.array(eye_r,float); ear=np.array(ear_r,float); d=np.linalg.norm(ear-eye)
    hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV).astype(int)
    reg=np.zeros((H,W),bool)
    reg[max(0,int(min(ear[1],eye[1])-1.0*d)):int(eye[1]+0.8*d), max(0,int(eye[0]-0.9*d)):min(W,int(max(ear[0],eye[0])+1.3*d))]=True
    inner=cv2.erode(al.astype(np.uint8),np.ones((5,5),np.uint8))>0
    L=rgb.astype(float).mean(2)
    patch=reg&inner&(hsv[...,1]>58)&(hsv[...,0]>=11)&(hsv[...,0]<=26)&(hsv[...,2]>120)
    patch=cv2.morphologyEx(patch.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))>0
    patch=(cv2.dilate(patch.astype(np.uint8),np.ones((3,3),np.uint8))>0)&inner&(L>120)&(hsv[...,0]>=10)
    furm=inner&reg&~patch&(hsv[...,1]<55)&(L>170)
    cream=np.median(rgb[furm],0).astype(float) if furm.sum()>20 else np.array([240,228,204],float)
    if patch.any():
        lp=L[patch]; ref=np.percentile(lp,70)
        new=cream[None,:]*np.clip(lp/ref,0.8,1.08)[:,None]
        # soft edge: blend 1px border
        rgb[patch]=np.clip(new,0,255).astype(np.uint8)
    M=similarity(EYE0,EAR0,eye,ear)
    st=cv2.warpAffine(SOFT.astype(np.float32),M,(W,H),flags=cv2.INTER_LINEAR)
    hsv2=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV).astype(int); L2=rgb.astype(float).mean(2)
    ok=inner&(L2>150)&~((hsv2[...,0]<=10)&(hsv2[...,1]>45))   # never over eyes, outline or pink ear
    ok=cv2.GaussianBlur(ok.astype(np.float32),(0,0),0.8)
    st*=ok*strength
    f=rgb.astype(float); mult=ORANGE/cream
    f=f*(1-st[...,None])+(f*mult)*st[...,None]
    a[...,:3]=np.clip(f,0,255).astype(np.uint8)
    return a
def find_ear(rgba, eye_r):
    """centre of the pink inner ear above-right of eye_r"""
    rgb=rgba[...,:3]; hsv=cv2.cvtColor(np.ascontiguousarray(rgb),cv2.COLOR_RGB2HSV).astype(int)
    m=(hsv[...,0]<=10)&(hsv[...,1]>40)&(hsv[...,2]>150)&(rgba[...,3]>0)
    ex,ey=eye_r; H,W=m.shape; yy,xx=np.mgrid[0:H,0:W]
    m&=(yy<ey-5)&(xx>ex-15)
    n,lab,st,cen=cv2.connectedComponentsWithStats(m.astype(np.uint8),8)
    if n<2: return None
    i=1+int(np.argmax(st[1:,4])); return tuple(cen[i])
