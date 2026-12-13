import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
S=np.array(Image.open('/tmp/l1/sheet.png').convert('RGB')).astype(int)
L=S.mean(2); sat=S.max(2)-S.min(2)
def biggest(m):
    lab,n=ndi.label(m); sz=ndi.sum(m,lab,range(1,n+1)); return lab==1+int(np.argmax(sz))
def show(m,box,out,s=3):
    x0,y0,x1,y1=box; c=S[y0:y1,x0:x1].astype(np.uint8); v=c.copy(); mm=m[y0:y1,x0:x1]
    v[~mm]=(v[~mm]*0.25).astype(np.uint8); v[~mm,1]+=90
    im=np.concatenate([c,v],1); Image.fromarray(im).resize((im.shape[1]*s,im.shape[0]*s),Image.NEAREST).save(out)
def boxm(x0,y0,x1,y1):
    b=np.zeros(L.shape,bool); b[y0:y1,x0:x1]=True; return b
def fur_mask(box,furc,extra=None,ring_ok=None,close=5):
    m=furc&boxm(*box)
    if extra is not None: m|=extra
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((close,close),np.uint8))>0
    m=biggest(m); m=ndi.binary_fill_holes(m)
    ring=(cv2.dilate(m.astype(np.uint8),np.ones((5,5),np.uint8))>0)&~m&(L<95)
    if ring_ok is not None: ring&=ring_ok
    return m|ring
light=(L>150)&(sat<70)
grey=(L>85)&(L<215)&(sat<45)
out={}
# Millie in plants (r1 c2): light fur, not green
b=(1100,270,1240,405); fm=fur_mask(b,light&~((S[...,1]>S[...,0]+5)&(sat>40)))
hull=cv2.convexHull(np.argwhere(fm)[:,::-1].astype(np.int32)); H_=np.zeros(L.shape,np.uint8); cv2.fillPoly(H_,[hull],1)
fm|=(H_>0)&(L>45)
fm=ndi.binary_fill_holes(fm)
out['millie-plants']=(b,fm)
# Millie under cork
b=(1105,650,1240,745); mc=fur_mask(b,light)
ear=np.zeros(L.shape,np.uint8); cv2.fillPoly(ear,[np.array([(1128,686),(1131,668),(1140,660),(1151,662),(1157,676),(1152,688)],np.int32)],1)
cv2.fillPoly(ear,[np.array([(1166,690),(1172,668),(1182,662),(1194,664),(1200,676),(1196,692)],np.int32)],1)
corkc=(sat>60)&(S[...,0]>S[...,1]+25)&(S[...,1]>S[...,2]+15)&boxm(1100,640,1240,680)
mc=ndi.binary_fill_holes(mc|((ear>0)&(L>70)&~corkc))
mc=biggest(cv2.morphologyEx(mc.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))>0)
out['millie-cork']=(b,mc)
# Penny under cork
b=(1365,665,1480,745); out['penny-cork']=(b,fur_mask(b,grey|light))
# Penny at bowl: grey fur + mealworm, above the rim
yy,xx=np.mgrid[0:L.shape[0],0:L.shape[1]]
rim=((xx-1431)/66.)**2+((yy-524)/16.)**2<1
rimbody=rim|((yy>=524)&(xx>1362)&(xx<1500))
b=(1365,455,1495,530)
worm=boxm(1405,490,1450,525)&(S[...,0]>150)&(S[...,0]-S[...,2]>50)
pb=fur_mask(b,(grey|light)&~rimbody,extra=worm&~rimbody)&~rimbody
out['penny-bowl']=(b,pb)
for k,(b,m) in out.items():
    np.save(f'/tmp/l1/s/c-{k}.npy',m); show(m,b,f'/tmp/shots/l1-c-{k}.png')
# Penny foraging (r1 c3)
b=(1355,315,1500,405)
pp=fur_mask(b,(grey|light)&~((S[...,1]>S[...,0]+5)&(sat>40))&boxm(1355,315,1500,405))
hull=cv2.convexHull(np.argwhere(pp)[:,::-1].astype(np.int32)); H_=np.zeros(L.shape,np.uint8); cv2.fillPoly(H_,[hull],1)
pp|=(H_>0)&(L>45)
pp=ndi.binary_fill_holes(pp)
out2={'penny-plants':(b,pp)}
for k,(b,m) in out2.items():
    np.save(f'/tmp/l1/s/c-{k}.npy',m); show(m,b,f'/tmp/shots/l1-c-{k}.png')
