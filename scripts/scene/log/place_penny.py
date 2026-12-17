"""Scale Penny from her picture to the standard Log size (eye spacing 54 design px) and sit her behind the smaller bowl."""
import json, numpy as np, cv2
from PIL import Image
a=np.array(Image.open('/tmp/l7/in/ref.png').convert('RGB'))
m=np.load('/tmp/l7/penny_mask.npy'); rimtop=np.load('/tmp/l7/rimtop.npy')
H,W=m.shape
# eyes
L=a.astype(int).mean(2); d=(L<30)&m&(np.mgrid[0:H,0:W][0]<400)
n,lab,st,cen=cv2.connectedComponentsWithStats(d.astype(np.uint8),8)
bl=sorted([(st[i][4],*cen[i]) for i in range(1,n)],reverse=True)[:2]; bl=sorted(bl,key=lambda b:b[1])
eyes=[(b[1],b[2]) for b in bl]; sp=eyes[1][0]-eyes[0][0]; print('eyes',eyes,'spacing',sp)
f=54.0/sp
# extend her body below the rim cut so a hop never shows a cut edge
ys,xs=np.where(m); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
EXT=int(45/f)
rgba=np.zeros((y1-y0+EXT,x1-x0,4),np.uint8); rgba[:y1-y0,:,:3]=a[y0:y1,x0:x1]; rgba[:y1-y0,:,3]=m[y0:y1,x0:x1]*255
cut=np.array([rimtop[x]-y0 for x in range(x0,x1)])            # first hidden row per column
for j in range(x1-x0):
    c=min(cut[j],y1-y0)-1
    if c<0 or rgba[c-8 if c>=8 else 0,j,3]==0: continue
    src=rgba[max(0,c-14):c-6,j,:3].astype(float).mean(0)
    rgba[c-6:,j,:3]=src.astype(np.uint8); rgba[c-6:,j,3]=255
# keep side edges continuing straight down: only columns that were inside her at the cut
big=Image.fromarray(rgba).resize((round(rgba.shape[1]*f),round(rgba.shape[0]*f)),Image.LANCZOS)
s=np.array(big); s[...,3]=np.where(s[...,3]>127,255,0)
# anchor: her picture's rim-top under her worm -> the new bowl's far rim top, same left-right offset from bowl centre
bx,by,bw,bh=map(int,open('/tmp/l7/bowlbox.txt').read().split())
ref_cx=(30+1150)/2; ref_w=1150-30; mx_ref=(eyes[0][0]+eyes[1][0])/2
off=(mx_ref-ref_cx)/ref_w*bw                                     # her offset, at the new bowl's width
cx=bx+bw/2+off
rx=int(round(mx_ref)); rt=rimtop[rx]
X=cx-(mx_ref-x0)*f; Y=(by+4)-(rt-y0)*f
ys,xs=np.where(s[...,3]>0); s=s[ys.min():ys.max()+1,xs.min():xs.max()+1]; X+=xs.min(); Y+=ys.min()
Image.fromarray(s).save('/tmp/l7/penny-bowl.png')
box=dict(x=round(float(X),1),y=round(float(Y),1),w=int(s.shape[1]),h=int(s.shape[0])); print('penny-bowl',box,'f',round(f,3))
json.dump(box,open('/tmp/l7/penny-bowl.json','w'))
# her little yellow lines, same scale and offset as Penny
A=a.astype(int); yy,xx=np.mgrid[0:H,0:W]
ln=(A[...,0]>150)&(A[...,0]-A[...,2]>90)&(A[...,1]>110)&(A[...,1]>0.70*A[...,0])&(xx<290)&(xx>100)&(yy<330)&(yy>80)
n_,lab_,st_,_=cv2.connectedComponentsWithStats(ln.astype(np.uint8),8)
ln=np.isin(lab_,[i for i in range(1,n_) if st_[i][4]>300])
ln=cv2.dilate(ln.astype(np.uint8),np.ones((3,3),np.uint8))>0
ys,xs=np.where(ln); lx0,lx1,ly0,ly1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
lr=np.dstack([a[ly0:ly1,lx0:lx1],ln[ly0:ly1,lx0:lx1]*255]).astype(np.uint8)
lb=np.array(Image.fromarray(lr).resize((round(lr.shape[1]*f),round(lr.shape[0]*f)),Image.LANCZOS)); lb[...,3]=np.where(lb[...,3]>110,255,0)
Image.fromarray(lb).save('/tmp/l7/penny-bowl-lines.png')
X0=X-xs.min()*0-0  # (placeholder)
LX=cx-(mx_ref-lx0)*f; LY=(by+4)-(rt-ly0)*f
lbox=dict(x=round(float(LX),1),y=round(float(LY),1),w=int(lb.shape[1]),h=int(lb.shape[0])); print('lines',lbox)
json.dump({'penny-bowl':box,'penny-bowl-lines':lbox},open('/tmp/l7/penny-bowl.json','w'))
