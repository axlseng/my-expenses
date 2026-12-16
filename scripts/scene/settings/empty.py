"""Empty burrows: the inside of her 'Empty / Idle' picture, fitted into each burrow opening of the strip."""
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
A=np.array(Image.open('/tmp/s1/w/mock-d.png').convert('RGB')).astype(float)
H,W=A.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
C=np.array(Image.open('/tmp/s1/cells-x4.png').convert('RGB'))
cell=C[(262-260)*4:(600-260)*4,(525-520)*4:(835-520)*4].astype(float)   # empty cell, x4 px
ch,cw=cell.shape[:2]
def opening(img,seed,box):
    L=img.mean(2); R,G,B=img[...,0],img[...,1],img[...,2]
    x0,y0,x1,y1=box
    dk=np.zeros(L.shape,bool); dk[y0:y1,x0:x1]=(L<72)[y0:y1,x0:x1]
    dk=cv2.morphologyEx(dk.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))>0
    lab,n=ndi.label(dk); sz=ndi.sum(dk,lab,list(range(1,n+1))); dk=lab==(1+int(np.argmax(sz)))
    ys,xs=np.where(dk)
    bed=np.zeros(L.shape,bool); bed[y0:y1,xs.min():xs.max()]=(((B<130)&(R>180))|(L>150))[y0:y1,xs.min():xs.max()]
    bed&=(np.mgrid[0:L.shape[0],0:L.shape[1]][0]>ys.min()+(ys.max()-ys.min())*0.4)
    pts=np.c_[np.where(dk|bed)[::-1]].astype(np.int32)
    hull=cv2.convexHull(pts); m=np.zeros(L.shape,np.uint8); cv2.fillConvexPoly(m,hull,1)
    return m>0
cm=opening(cell,None,(int(cw*0.1),int(ch*0.33),int(cw*0.9),int(ch*0.9)))
ys,xs=np.where(cm); cb=(xs.min(),ys.min(),xs.max()+1,ys.max()+1); print('cell opening',cb,(cw,ch))
out=A.copy()
for who,seed,box in [('millie',None,(40,200,420,475)),('penny',None,(455,240,750,470))]:
    m=opening(A,seed,box); ys,xs=np.where(m); b=(xs.min(),ys.min(),xs.max()+1,ys.max()+1); print(who,'opening',b)
    patch=cell[cb[1]:cb[3],cb[0]:cb[2]]
    pw,ph=b[2]-b[0],b[3]-b[1]
    pr=np.array(Image.fromarray(patch.astype(np.uint8)).resize((pw,ph),Image.LANCZOS)).astype(float)
    mm=cv2.GaussianBlur(cv2.erode(m.astype(np.uint8),np.ones((3,3),np.uint8)).astype(np.float32),(0,0),1.2)[...,None]
    tmp=out.copy(); tmp[b[1]:b[3],b[0]:b[2]]=pr
    out=mm*tmp+(1-mm)*out
    np.save(f'/tmp/s1/w/open-{who}.npy',m)
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save('/tmp/s1/w/scene-empty.png')
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).crop((40,230,760,480)).resize((1440,500)).save('/tmp/s1/w/empty-crop.png')
