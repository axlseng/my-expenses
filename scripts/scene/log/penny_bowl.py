"""Penny at the food bowl: her own head from the sheet, raised a little, with a chest, holding a mealworm upright in both paws."""
import sys, json, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'/tmp/l2'); from worm import worm
SP=sys.argv[1] if len(sys.argv)>1 else '/tmp/l3/sp/'
bx=json.load(open(SP+'boxes.json')); b=bx['penny-bowl']; RIMY=bx['bowl-front']['y']
a=np.array(Image.open(SP+'penny-bowl.png').convert('RGBA')).astype(float)
h,w=a.shape[:2]
CUT=86                       # rows below are bowl-rim leftovers from her sheet
EXT=40; H=CUT+EXT; ss=4
PAD=8; cv=np.zeros((H,w+2*PAD,4)); cv[:CUT,PAD:PAD+w]=a[:CUT]; w=w+2*PAD
# take away the old held food and paws at her mouth (inpainted from her own fur), then let her body continue down
yy,xx=np.mgrid[0:H,0:w]
rgb=cv[...,:3].astype(np.uint8); A=cv[...,3]>0
r,g,bb=[cv[...,i] for i in range(3)]
food=(((r-bb>60)&(g>110)&(g-bb>35))|((r-g>40)&(r>170)&(yy>=77)))&(yy>=72)&(yy<CUT)&(xx>20+PAD)&(xx<110+PAD)
food=cv2.dilate(food.astype(np.uint8),np.ones((5,5),np.uint8))
cv[...,:3]=cv2.inpaint(rgb,food,6,cv2.INPAINT_TELEA)
src=CUT-5
fur=np.median(a[40:70,110:150,:3].reshape(-1,3),0); belly=np.median(a[66:74,40:56,:3].reshape(-1,3),0)
xs_=np.where(cv[src,:,3]>0)[0]; xl,xr=xs_.min(),xs_.max()
xc=np.arange(w); bw=np.clip(1-((xc-62-PAD)/34.)**2,0,1)[:,None]
edge=np.clip(np.minimum(xc-xl,xr-xc)/22.,0,1)[:,None]
colm=(fur*(1-bw)+belly*bw)*(0.78+0.22*edge)
rng=np.random.default_rng(1)
for y in range(src+1,H):
    t=min(1,(y-src)/10)
    cv[y,:,:3]=(1-t)*cv[src,:,:3]+t*colm+rng.normal(0,2,(w,1))
    bul=6*np.sqrt((y-src)/EXT); cv[y,:,3]=0; cv[y,max(0,int(xl-bul)):min(w,int(xr+bul)+1),3]=255
    cv[y,max(0,int(xl-bul)):xl,:3]=colm[xl]; cv[y,xr:min(w,int(xr+bul)+1),:3]=colm[xr]
line=np.array([58,44,40.])
# dark outline on both sides of the extended body
for y in range(src+1,H):
    xs=np.where(cv[y,:,3]>0)[0]
    if len(xs): cv[y,xs.min():xs.min()+3,:3]=line; cv[y,xs.max()-2:xs.max()+1,:3]=line
def ell(cx,cy,rx,ry): return ((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1
L=cv.copy()
# the mealworm, upright, its top in her mouth
mx,mt=60+PAD,73
d=43.2
wr,wx,wy=worm([(mx+1,mt-1),(mx-5,mt+14),(mx+6,mt+28),(mx-1,mt+46)],0.36*d)
wr=wr.astype(float); al=wr[...,3:]/255
X,Y=int(round(wx)),int(round(wy))
y0,y1=max(0,Y),min(H,Y+wr.shape[0]); x0,x1=max(0,X),min(w,X+wr.shape[1])
reg=L[y0:y1,x0:x1]; src=wr[y0-Y:y1-Y,x0-X:x1-X]; sa=src[...,3:]/255
reg[...,:3]=sa*src[...,:3]+(1-sa)*reg[...,:3]; reg[...,3]=np.maximum(reg[...,3],src[...,3])
# her two pink paws gripping it
pink=np.array([238,172,166.]); pdark=np.array([206,132,130.])
for cx,cy in [(mx-11,mt+17),(mx+12,mt+19)]:
    m=ell(cx,cy,9.5,7); o=cv2.dilate(m.astype(np.uint8),np.ones((4,4),np.uint8))>0
    L[o&~m]=np.r_[line,255]
    t=np.clip((yy-cy+7)/14,0,1)[...,None]; col=pink*(1-0.5*t)+pdark*0.5*t
    L[m,:3]=col[m]; L[m,3]=255
    for k in (-4,0,4): L[int(cy-5),int(cx+k)]=np.r_[pdark*0.8,255]   # tiny toes
L[...,3]=np.where(L[...,3]>127,255,0)
RAISE=round((b['y']+CUT)-(RIMY+0)+26)   # paws sit just above the far rim
Image.fromarray(L.astype(np.uint8)).save(SP+'penny-bowl.png')
b.update(x=round(b['x']-PAD,1),y=round(b['y']-RAISE,1),w=w,h=H)
bx['penny-bowl-lines']['y']=round(bx['penny-bowl-lines']['y']-RAISE,1)
bx.pop('penny-bowl-worm',None)
json.dump(bx,open(SP+'boxes.json','w'),indent=1); print('raise',RAISE,b)
