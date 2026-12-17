"""Penny at the food bowl: her own head from the sheet, raised a little, with a chest, holding a mealworm upright in both paws."""
import sys, os, json, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'/tmp/l2'); from worm import worm
SP='/tmp/l6/sp/'; DST='/tmp/l5/sp/'
bx=json.load(open(SP+'boxes.json')); b=bx['penny-bowl']; RIMY=int(os.environ.get('RIMY','307'))
a=np.array(Image.open(SP+'penny-bowl.png').convert('RGBA')).astype(float)
h,w=a.shape[:2]
import os
Z=float(os.environ.get('Z','1.25')); z=lambda v:int(round(v*Z))
CUT=z(86)                      # rows below are bowl-rim leftovers from her sheet
EXT=z(40); H=CUT+EXT; ss=4
PAD=z(8); cv=np.zeros((H,w+2*PAD,4)); cv[:CUT,PAD:PAD+w]=a[:CUT]; w=w+2*PAD
# take away the old held food and paws at her mouth (inpainted from her own fur), then let her body continue down
yy,xx=np.mgrid[0:H,0:w]
rgb=cv[...,:3].astype(np.uint8); A=cv[...,3]>0
r,g,bb=[cv[...,i] for i in range(3)]
food=(((r-bb>60)&(g>110)&(g-bb>35))|((r-g>40)&(r>170)&(yy>=z(77))))&(yy>=z(72))&(yy<CUT)&(xx>z(20)+PAD)&(xx<z(110)+PAD)
food=cv2.dilate(food.astype(np.uint8),np.ones((5,5),np.uint8))
cv[...,:3]=cv2.inpaint(rgb,food,6,cv2.INPAINT_TELEA)
src=CUT-5
fur=np.median(a[z(40):z(70),z(110):z(150),:3].reshape(-1,3),0); belly=np.median(a[z(66):z(74),z(40):z(56),:3].reshape(-1,3),0)
xs_=np.where(cv[src,:,3]>0)[0]; xl,xr=xs_.min(),xs_.max()
xc=np.arange(w); bw=np.clip(1-((xc-z(62)-PAD)/(34.*Z))**2,0,1)[:,None]
edge=np.clip(np.minimum(xc-xl,xr-xc)/(22.*Z),0,1)[:,None]
colm=(fur*(1-bw)+belly*bw)*(0.78+0.22*edge)
rng=np.random.default_rng(1)
for y in range(src+1,H):
    t=min(1,(y-src)/(10*Z))
    cv[y,:,:3]=(1-t)*cv[src,:,:3]+t*colm+rng.normal(0,2,(w,1))
    bul=6*Z*np.sqrt((y-src)/EXT); cv[y,:,3]=0; cv[y,max(0,int(xl-bul)):min(w,int(xr+bul)+1),3]=255
    cv[y,max(0,int(xl-bul)):xl,:3]=colm[xl]; cv[y,xr:min(w,int(xr+bul)+1),:3]=colm[xr]
line=np.array([58,44,40.])
# dark outline on both sides of the extended body
for y in range(src+1,H):
    xs=np.where(cv[y,:,3]>0)[0]
    if len(xs): cv[y,xs.min():xs.min()+3,:3]=line; cv[y,xs.max()-2:xs.max()+1,:3]=line
def ell(cx,cy,rx,ry): return ((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1
# smooth the seam where her body was extended
seam=cv.copy(); bl=cv2.GaussianBlur(cv[...,:3].astype(np.float32),(0,0),6)
for y in range(src-14,min(H,src+16)):
    t=1-abs(y-(src+1))/15; t=max(0,t)
    seam[y,:,:3]=(1-t)*cv[y,:,:3]+t*bl[y]
cv=seam
d=43.2*Z
# ---- draw at 4x for smooth shapes ----
S4=4
big=cv2.resize(cv.astype(np.float32),(w*S4,H*S4),interpolation=cv2.INTER_CUBIC)
big[...,3]=np.where(cv2.resize(cv[...,3].astype(np.float32),(w*S4,H*S4),interpolation=cv2.INTER_NEAREST)>127,255,0)
orig=big.copy()
P=lambda x,y:(int(round(x*S4)),int(round(y*S4)))
nose=(72+PAD,82); mx,my=nose[0]+0.01*d,nose[1]+0.21*d       # mouth just under her nose
line=(58,44,40,255); pink=(236,170,164,255); pinkd=(205,128,126,255); fur=tuple(float(v) for v in fur)+(255,)
def ell(img,c,ax,ang,col,th=-1): cv2.ellipse(img,P(*c),(int(ax[0]*S4),int(ax[1]*S4)),ang,0,360,col,th,cv2.LINE_AA)
# small mouth opening between her lips where the worm goes in
ell(big,(mx,my+0.03*d),(0.10*d,0.055*d),0,(78,44,42,255))
pY=my+0.30*d
wr,wx,wy=worm([(mx,my),(mx-0.04*d,my+0.28*d),(mx+0.05*d,my+0.52*d),(mx-0.01*d,my+0.80*d)],0.26*d)
wr=cv2.resize(wr,(wr.shape[1]*S4,wr.shape[0]*S4),interpolation=cv2.INTER_CUBIC).astype(np.float32)
X,Y=int(round(wx*S4)),int(round(wy*S4)); hh,ww=wr.shape[:2]
y0,y1=max(0,Y),min(big.shape[0],Y+hh); x0,x1=max(0,X),min(big.shape[1],X+ww)
srcw=wr[y0-Y:y1-Y,x0-X:x1-X]; a_=srcw[...,3:]/255; reg=big[y0:y1,x0:x1]
reg[...,:3]=a_*srcw[...,:3]+(1-a_)*reg[...,:3]; reg[...,3]=np.maximum(reg[...,3],srcw[...,3])
yy4,xx4=np.mgrid[0:big.shape[0],0:big.shape[1]]
# upper lip over the worm tip, with two tiny incisors biting it
lip=(((xx4-mx*S4)/(0.2*d*S4))**2+((yy4-(my-0.05*d)*S4)/(0.085*d*S4))**2<=1)
big[lip]=orig[lip]
for sx in (-1,1):
    cv2.rectangle(big,P(mx+sx*0.004*d-(0.03*d if sx<0 else 0),my+0.02*d),P(mx+sx*0.004*d+(0.03*d if sx>0 else 0),my+0.075*d),(246,238,222,255),-1,cv2.LINE_AA)
# plump cheeks (she is chewing): soft lighter bulge each side of the muzzle
cheek=np.zeros(big.shape[:2],np.float32)
for sx in (-1,1): cv2.ellipse(cheek,P(mx+sx*0.33*d,my-0.02*d),(int(0.17*d*S4),int(0.13*d*S4)),0,0,360,1.0,-1,cv2.LINE_AA)
cheek=cv2.GaussianBlur(cheek,(0,0),0.06*d*S4)[...,None]
big[...,:3]=big[...,:3]*(1-0.18*cheek)+np.array([236,232,228.])*0.18*cheek
furc=np.array(fur[:3]); bel=np.array(belly)
def capsule(img,p0,p1,r0,r1,col,n=24):
    for t in np.linspace(0,1,n):
        c=(p0[0]+(p1[0]-p0[0])*t,p0[1]+(p1[1]-p0[1])*t); r=r0+(r1-r0)*t
        cv2.circle(img,P(*c),max(1,int(r*S4)),col,-1,cv2.LINE_AA)
LN=(58,44,40,255)
SH=tuple(float(v) for v in furc*0.62)+(255,)
for sx in (-1,1):
    off=0.03*d if sx>0 else -0.01*d                    # hands not perfectly mirrored
    wrist=(mx+sx*0.15*d,pY+0.05*d+off); elbow=(mx+sx*0.33*d,pY+0.36*d+off)
    # short furry forearm tucked against her chest: soft shadow under it, lighter fur on top, no hard outline
    M=np.zeros(big.shape[:2],np.float32)
    capsule(M,elbow,wrist,0.14*d,0.088*d,1.0)
    Sd=cv2.GaussianBlur(np.roll(np.roll(M,int(0.05*d*S4),0),int(sx*0.04*d*S4),1),(0,0),0.05*d*S4)
    Ms=cv2.GaussianBlur(M,(0,0),0.012*d*S4)
    big[...,:3]*=(1-0.38*np.clip(Sd-Ms,0,1))[...,None]
    hi=np.zeros_like(M); capsule(hi,(elbow[0]-sx*0.03*d,elbow[1]-0.05*d),(wrist[0]-sx*0.01*d,wrist[1]-0.01*d),0.07*d,0.04*d,1.0)
    hi=cv2.GaussianBlur(hi,(0,0),0.04*d*S4)
    tex=cv2.GaussianBlur(np.random.default_rng(3+sx).normal(0,1,M.shape).astype(np.float32),(0,0),0.012*d*S4)
    tex=tex/tex.std()*5
    armc=(0.75*bel+0.25*furc)*(1+0.12*hi[...,None])-12*(1-hi[...,None])+tex[...,None]
    big[...,:3]=big[...,:3]*(1-Ms[...,None])+armc*Ms[...,None]
    # thin darker edge on the outer side only
    edge=np.clip(cv2.dilate(M,np.ones((5,5),np.uint8))-M,0,1)*np.clip(Sd*2,0,1)
    big[...,:3]=big[...,:3]*(1-0.5*edge[...,None])+np.array(LN[:3])*0.5*edge[...,None]
    # pink palm against the side of the worm
    pc=(mx+sx*0.105*d,pY+0.0*d+off)
    ell(big,pc,(0.085*d,0.10*d),sx*-12,LN); ell(big,pc,(0.068*d,0.083*d),sx*-12,pink)
    ell(big,(pc[0]+sx*0.02*d,pc[1]+0.03*d),(0.035*d,0.04*d),sx*-12,pinkd)
    # three little fingers curling round the front of the worm
    for k in range(3):
        fy=pY-0.07*d+off+k*0.065*d
        f0=(mx+sx*0.10*d,fy); f1=(mx+sx*0.012*d,fy+0.01*d)
        capsule(big,f0,f1,0.036*d,0.032*d,LN,12); capsule(big,f0,f1,0.024*d,0.021*d,pink,12)
        cv2.circle(big,P(f1[0]-sx*0.004*d,f1[1]),max(1,int(0.014*d*S4)),(250,242,236,255),-1,cv2.LINE_AA)   # tiny pale claw
# soften the arm edges into her fur a touch
L=cv2.resize(big,(w,H),interpolation=cv2.INTER_AREA)
L[...,3]=np.where(L[...,3]>127,255,0)
RAISE=round((b['y']+CUT)-(RIMY+0)+z(26))
Image.fromarray(np.clip(L,0,255).astype(np.uint8)).save(DST+'penny-bowl.png')
B5=json.load(open(DST+'boxes.json'))
B5['penny-bowl']=dict(x=round(b['x']-PAD,1),y=round(b['y']-RAISE,1),w=w,h=H)
B5['penny-bowl-lines']=dict(bx['penny-bowl-lines']); B5['penny-bowl-lines']['y']=round(bx['penny-bowl-lines']['y']-RAISE,1)
json.dump(B5,open(DST+'boxes.json','w'),indent=1); print('raise',RAISE,B5['penny-bowl'])
