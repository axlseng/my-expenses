"""Cut Penny (eating her mealworm) from Charlotte's picture: everything above the bowl's far rim."""
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
a=np.array(Image.open('/tmp/l7/in/ref.png').convert('RGB')).astype(int)
H,W=a.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
R,G,B=a[...,0],a[...,1],a[...,2]; L=a.mean(2)
rim=(G>R-28)&(G-B>35)&(L>110)
rimtop=np.full(W,H)
for x in range(W):
    r=np.where(rim[:,x]&(yy[:,x]>500))[0]
    if len(r): rimtop[x]=r[0]
rimtop=ndi.median_filter(rimtop,15)
fg=(L>52)&(xx>285)&(xx<1060)&(yy<rimtop[None,:])
fg=cv2.morphologyEx(fg.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
n,lab,st,_=cv2.connectedComponentsWithStats(fg,8); big=1+np.argmax(st[1:,4]); m=lab==big
m=ndi.binary_fill_holes(m)
m=cv2.dilate(m.astype(np.uint8),np.ones((5,5),np.uint8))>0          # keep her soft dark edge
m&=(yy<rimtop[None,:])
np.save('/tmp/l7/penny_mask.npy',m); np.save('/tmp/l7/rimtop.npy',rimtop)
ys,xs=np.where(m); print('box',xs.min(),xs.max(),ys.min(),ys.max(),'rim at centre',rimtop[650])
v=a.copy(); v[~m]=(0,160,0)
Image.fromarray(v.astype(np.uint8)).resize((610,645)).save('/tmp/l7/maskview.png')
