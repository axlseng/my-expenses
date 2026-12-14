"""Make the Log food bowl smaller (S x) about its bottom-centre; fill what it uncovers with wall/stump and bedding."""
import sys, numpy as np, cv2
from PIL import Image
S=float(sys.argv[1]) if len(sys.argv)>1 else 0.8
B=np.array(Image.open('/tmp/l2/out/bg0.png').convert('RGB')).astype(float)
H,W=B.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
R,G,Bl=B[...,0],B[...,1],B[...,2]
green=(R-G<16)&(G-Bl>30)&(G>90)&(xx>580)&(xx<915)&(yy>290)&(yy<482)
green=cv2.morphologyEx(green.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
n,lab,st,_=cv2.connectedComponentsWithStats(green,8); big=1+np.argmax(st[1:,4]); green=(lab==big).astype(np.uint8)
pts=cv2.findNonZero(green); hull=cv2.convexHull(pts)
bowl=np.zeros((H,W),np.uint8); cv2.fillConvexPoly(bowl,hull,1)
core=bowl.copy()
bowl=cv2.dilate(bowl,np.ones((11,27),np.uint8))>0
bowl=bowl|cv2.dilate(bowl.astype(np.uint8),np.ones((31,3),np.uint8),anchor=(1,0))>0
ys,xs=np.where(bowl); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; print('bowl',x0,x1,y0,y1)
# 1) wall + stump: each column continues downward from just above the rim, shaded like the wall right of the bowl
Y0=y0-2
g=np.median(B[:,x1+2:x1+40],1)/np.median(B[Y0,x1+2:x1+40],0)
F=B.copy()
for y in range(Y0,H): F[y,640:x1]=B[Y0,640:x1]*g[y]; F[y,x0:640]=B[Y0,x0:640]
# 2) bedding: mirrored from just beside the bowl
bl=np.interp(xx,[560,640,860,940],[364,366,374,374])
Fb=B.copy()
rows=slice(380,480)
def best(edge,sgn,lo,hi):
    c=[]
    for d in range(lo,hi):
        e=sum(np.abs(B[rows,edge-sgn*k]-B[rows,edge-sgn*k-sgn*d]).sum() for k in range(1,6)); c.append((e,d))
    return min(c)[1]
dl=best(x0,1,58,120); dr=best(x1-1,-1,48,60); print('offsets',dl,dr)
for x in range(x0,x1):
    Fb[:,x]=B[:,x-dl] if x<748 else B[:,x+dr]
for y in range(452,H-28): F[y,630:872]=B[y+28,630:872]
w=np.clip(np.maximum((642-xx)/12,(xx-860)/12),0,1)[...,None]; F=w*Fb+(1-w)*F
soft=cv2.GaussianBlur(bowl.astype(np.float32),(0,0),2.0)
soft=np.maximum(soft,cv2.dilate(core,np.ones((7,7),np.uint8)).astype(np.float32))[...,None]
O=soft*F+(1-soft)*B
# 3) the bowl itself, smaller, same bottom-centre
ys,xs=np.where(core); x0,x1,y0,y1=xs.min()-3,xs.max()+4,ys.min()-3,ys.max()+4
cx,by=748,y1-1
pm=cv2.dilate(core,np.ones((5,5),np.uint8))>0
crop=np.dstack([B[y0:y1,x0:x1],pm[y0:y1,x0:x1]*255]).astype(np.uint8)
w_,h_=round((x1-x0)*S),round((y1-y0)*S)
sc=np.array(Image.fromarray(crop).resize((w_,h_),Image.LANCZOS)).astype(float)
X=round(cx-(cx-x0)*S); Y=round(by-(by-y0)*S)
a=(sc[...,3:]/255); reg=O[Y:Y+h_,X:X+w_]; O[Y:Y+h_,X:X+w_]=a*sc[...,:3]+(1-a)*reg
Image.fromarray(np.clip(O,0,255).astype(np.uint8)).save('/tmp/l3/bg0b.png')
Image.fromarray(np.clip(O,0,255).astype(np.uint8)).crop((540,180,960,517)).resize((840,674)).save('/tmp/l3/crop.png')
np.save('/tmp/l3/bowlmask.npy',np.pad(sc[...,3]>127,0)); open('/tmp/l3/bowlbox.txt','w').write(f'{X} {Y} {w_} {h_}')
print('new bowl box',X,Y,w_,h_)
