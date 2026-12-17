"""Penny at the food bowl: her own head from the sheet, raised a little, with a chest, holding a mealworm upright in both paws."""
import sys, os, json, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'/tmp/l2'); from worm import worm
SP=sys.argv[1] if len(sys.argv)>1 else '/tmp/l5/sp/'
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
L=cv.copy()
# the mealworm, upright, its top in her mouth
mx,mt=z(60)+PAD,z(73)
d=43.2*Z
wr,wx,wy=worm([(mx+z(1),mt-z(1)),(mx-z(5),mt+z(14)),(mx+z(6),mt+z(28)),(mx-z(1),mt+z(46))],0.36*d)
wr=wr.astype(float); al=wr[...,3:]/255
X,Y=int(round(wx)),int(round(wy))
y0,y1=max(0,Y),min(H,Y+wr.shape[0]); x0,x1=max(0,X),min(w,X+wr.shape[1])
reg=L[y0:y1,x0:x1]; src=wr[y0-Y:y1-Y,x0-X:x1-X]; sa=src[...,3:]/255
reg[...,:3]=sa*src[...,:3]+(1-sa)*reg[...,:3]; reg[...,3]=np.maximum(reg[...,3],src[...,3])
# her two pink paws gripping it
pink=np.array([238,172,166.]); pdark=np.array([206,132,130.])
for cx,cy in [(mx-z(11),mt+z(17)),(mx+z(12),mt+z(19))]:
    m=ell(cx,cy,9.5*Z,7*Z); o=cv2.dilate(m.astype(np.uint8),np.ones((4,4),np.uint8))>0
    L[o&~m]=np.r_[line,255]
    t=np.clip((yy-cy+7*Z)/(14*Z),0,1)[...,None]; col=pink*(1-0.5*t)+pdark*0.5*t
    L[m,:3]=col[m]; L[m,3]=255
    for k in (-z(4),0,z(4)): L[int(cy-z(5)),int(cx+k)]=np.r_[pdark*0.8,255]   # tiny toes
L[...,3]=np.where(L[...,3]>127,255,0)
RAISE=round((b['y']+CUT)-(RIMY+0)+z(26))   # paws sit just above the far rim
Image.fromarray(L.astype(np.uint8)).save(SP+'penny-bowl.png')
b.update(x=round(b['x']-PAD,1),y=round(b['y']-RAISE,1),w=w,h=H)
bx['penny-bowl-lines']['y']=round(bx['penny-bowl-lines']['y']-RAISE,1)
bx.pop('penny-bowl-worm',None)
json.dump(bx,open(SP+'boxes.json','w'),indent=1); print('raise',RAISE,b)
