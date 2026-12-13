import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
R=np.array(Image.open('/tmp/l1/out/log-raw-hd.png').convert('RGB')).astype(float)
H,W=R.shape[:2]; L=R.mean(2); mx=R.max(2); mn=R.min(2); sat=mx-mn
pm=np.load('/tmp/l1/s/penny.npy'); mm=np.load('/tmp/l1/s/millie.npy')
yy,xx=np.mgrid[0:H,0:W]
def box(x0,y0,x1,y1):
    b=np.zeros((H,W),bool); b[y0:y1,x0:x1]=True; return b
plines=box(360,120,455,200)&(L>150)&(sat<60)
mlines=box(600,60,675,185)&(R[...,0]>150)&(R[...,2]<R[...,0]-45)
np.save('/tmp/l1/s/plines.npy',plines); np.save('/tmp/l1/s/mlines.npy',mlines)
lines=cv2.dilate((plines|mlines).astype(np.uint8),np.ones((27,27),np.uint8))>0
ph=cv2.dilate(pm.astype(np.uint8),np.ones((11,11),np.uint8))>0
leaf=(R[...,1]>R[...,0]+8)&(R[...,1]>R[...,2]+15)&(sat>45)
ph&=~(leaf&~pm)
ph|=box(352,195,440,305)&~leaf
ph|=box(215,392,260,415)&(sat<40)&(L>90)
bowl=(((xx-748)/160.)**2+((yy-334)/30.)**2<1)|((yy>=334)&(xx>=588)&(xx<=903)&(yy<470))
mh=(cv2.dilate(mm.astype(np.uint8),np.ones((17,17),np.uint8))>0)&~(bowl&~mm)
mh|=box(860,300,914,352)&(R[...,0]>R[...,1]+6)&(L>110)&(R[...,2]>R[...,1]-22)
mh=cv2.dilate(mh.astype(np.uint8),np.ones((3,3),np.uint8))>0
hole=ph|mh|lines
wall=(L<50)&(L>22)&~hole&(sat<25)
ref=np.zeros((H,W),bool); ref[:,460:680]=True; ref[:,1000:1060]=True
ref&=wall
rowbase=np.full((H,3),np.nan)
for y in range(H):
    v=R[y][ref[y]]
    if len(v)>8: rowbase[y]=np.median(v,0)
for c in range(3):
    v=rowbase[:,c]; ok=~np.isnan(v); v[~ok]=np.interp(np.where(~ok)[0],np.where(ok)[0],v[ok])
rowbase=ndi.gaussian_filter1d(rowbase,5,axis=0)
model=np.repeat(rowbase[:,None,:],W,1)
for sx in (215,332,428,756,876,988):
    model[:,sx-1:sx+2]*=0.65
rng=np.random.default_rng(3); model+=rng.normal(0,0.8,(H,W,1))
out=R.copy()
# Penny: all dark (wall above, plant shadow lower down)
shadow=np.median(R[box(0,340,170,440)&(L<55)],0)
t=np.clip((yy-300)/60.,0,1)[...,None]
pen=model*(1-t)+shadow*t
out[ph]=pen[ph]
# lower part of her spot: foliage repeated from the plants on her left, faded in from y 335 to 365
fol=out.copy()
for x in range(150,450):
    ys=np.where(ph[:,x]&(yy[:,x]>=330))[0]
    if len(ys): fol[ys,x]=fol[ys,x-150]
a=np.clip((yy-335)/30.,0,1)[...,None]
out[ph]=(a*fol+(1-a)*out)[ph]
# Millie: wall above a wavy bedding line, bedding copied from below
bed_top=372+6*np.sin(xx/13.)
mw=(mh|lines)&(yy<bed_top)
out[mw]=model[mw]
mb=mh&(yy>=bed_top)
out[mb]=R[np.clip(yy+32,0,H-1)[mb],xx[mb]]
lo=lines&~mh
out[lo]=model[lo]
soft=cv2.GaussianBlur(hole.astype(np.float32),(0,0),2.0)[...,None]
out=soft*out+(1-soft)*R
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save('/tmp/l2/out/bg0.png')
