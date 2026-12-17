"""Shrink the Log food bowl from 0.85x to 0.72x on the finished background: only the ring it uncovers is refilled
(wall continues down, bedding copied from just beside the bowl), then the smaller bowl goes back on top."""
import numpy as np, cv2
from PIL import Image
cur=np.array(Image.open('/home/user/my-expenses/public/scene/log/log-bg.png').convert('RGB')).astype(float)
nb=np.array(Image.open('/tmp/l7/bg0b.png').convert('RGB')).astype(float)
H,W=cur.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
def full(box,mask):
    X,Y,w,h=map(int,open(box).read().split()); M=np.zeros((H,W),bool); M[Y:Y+h,X:X+w]=np.load(mask)[:h,:w]; return M
old=full('/tmp/l5/bowlbox.txt','/tmp/l5/bowlmask.npy'); new=full('/tmp/l7/bowlbox.txt','/tmp/l7/bowlmask.npy')
U=cv2.dilate(old.astype(np.uint8),np.ones((5,5),np.uint8))>0
# bedding top line per column, read just outside the old bowl
def bedtop(x):
    col=cur[300:420,x].mean(1); nz=np.where(col>120)[0]; return 300+nz[0] if len(nz) else 372
L,R=np.where(old.any(0))[0][[0,-1]]
bl=np.interp(np.arange(W),[L-6,R+6],[bedtop(L-6),bedtop(R+6)])+4*np.sin(np.arange(W)/5.3)+3*np.sin(np.arange(W)/2.1+1)
print('bed',bedtop(L-6),bedtop(R+6),L,R)
Y0=np.where(old.any(1))[0][0]-2
F=cur.copy()
gr=np.median(cur[:,R+4:R+40],1)/np.maximum(np.median(cur[Y0,R+4:R+40],0),1)   # wall darkening with depth
gr[360:]=gr[359]; gr=np.minimum(gr,1.05)
for x in range(L-3,R+4):
    for y in range(Y0,H):
        if y<bl[x]-2: F[y,x]=cur[Y0,x]*gr[y]
        else:
            sx=2*L-x-6 if x<748 else 2*R-x+6           # bedding mirrored out from beside the bowl, taken a little lower
            F[y,x]=cur[min(H-1,y+26),int(np.clip(sx,0,W-1))]
soft=cv2.GaussianBlur(U.astype(np.float32),(0,0),1.5)[...,None]
O=soft*F+(1-soft)*cur
a=cv2.GaussianBlur(new.astype(np.float32),(0,0),0.6)[...,None]; a=np.where(new[...,None],1,a)
O=a*nb+(1-a)*O
Image.fromarray(np.clip(O,0,255).astype(np.uint8)).save('/tmp/l7/log-bg.png')
Image.fromarray(np.clip(O,0,255).astype(np.uint8)[150:517,520:1000]).resize((960,734)).save('/tmp/l7/crop.png')
