import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
R=np.array(Image.open('/tmp/l1/out/log-raw.png').convert('RGB')).astype(int)
H,W=R.shape[:2]
def show(m,box,out,s=1):
    x0,y0,x1,y1=box; c=R[y0:y1,x0:x1].astype(np.uint8); v=c.copy(); mm=m[y0:y1,x0:x1]
    v[~mm]=(v[~mm]*0.25).astype(np.uint8); v[~mm,1]+=90
    im=np.concatenate([c,v],1); Image.fromarray(im).resize((im.shape[1]*s,im.shape[0]*s),Image.NEAREST).save(out)
def biggest(m):
    lab,n=ndi.label(m); sz=ndi.sum(m,lab,range(1,n+1)); return lab==1+int(np.argmax(sz))
# ---- Penny: grey fur ----
mx=R.max(2); mn=R.min(2); L=R.mean(2); sat=mx-mn
box=(150,150,470,440)
reg=np.zeros((H,W),bool); reg[box[1]:box[3],box[0]:box[2]]=True
grey=(sat<38)&(L>80)&(L<215)&reg
pink=(R[...,0]>170)&(R[...,0]-R[...,1]>35)&(R[...,2]>110)&(R[...,1]>100)&reg  # nose/ears (not purple flowers: those have high blue)
dark=(L<70)&reg
m=grey|pink
m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))>0
m=biggest(m)
m=ndi.binary_fill_holes(m)
np.save('/tmp/l1/s/penny0.npy',m)
show(m,box,'/tmp/shots/l1-seg-pn.png',2)
poly=np.array([(235,170),(262,168),(300,185),(335,190),(357,205),(410,236),(442,295),(446,350),(432,392),(378,410),(300,415),(250,392),(212,330),(170,302),(166,275),(188,232),(212,195)],np.int32)
P=np.zeros((H,W),np.uint8); cv2.fillPoly(P,[poly],1); P=P>0
green=(R[...,1]>R[...,0]+8)&(R[...,1]>R[...,2]+15)&(sat>35)
purple=(R[...,2]>R[...,1]+18)&(R[...,0]>R[...,1])
fur=P&(L>75)&~green&~purple
fur=cv2.morphologyEx(fur.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))>0
fur=biggest(fur); fur=ndi.binary_fill_holes(fur)&~(green&~fur)
Pd=cv2.dilate(P.astype(np.uint8),np.ones((9,9),np.uint8))>0
ring=(cv2.dilate(fur.astype(np.uint8),np.ones((7,7),np.uint8))>0)&~fur&Pd&(L<95)&~green
pm=fur|ring
np.save('/tmp/l1/s/penny.npy',pm)
show(pm,box,'/tmp/shots/l1-seg-pn2.png',2)
pm=pm&~(green&~(cv2.erode(fur.astype(np.uint8),np.ones((3,3),np.uint8))>0)) if False else pm
leaf=green&(sat>45)&P
pm=pm&~leaf
np.save('/tmp/l1/s/penny.npy',pm)
show(pm,box,'/tmp/shots/l1-seg-pn3.png',2)
# ---- Millie ----
mb=(660,30,1020,400)
rb=np.array(Image.open('/tmp/l1/s/rb-ml.png'))>128
M=np.zeros((H,W),bool); M[mb[1]:mb[3],mb[0]:mb[2]]=rb
mpoly=np.array([(700,95),(730,48),(770,45),(790,60),(800,70)],np.int32)  # left ear zone
E=np.zeros((H,W),np.uint8); cv2.fillPoly(E,[np.array([(690,40),(810,40),(810,110),(690,110)],np.int32)],1)
earfur=(E>0)&(L>110)
M|=earfur
M=ndi.binary_fill_holes(cv2.morphologyEx(M.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))>0)
yy,xx=np.mgrid[0:H,0:W]
bowl=(((xx-748)/160.)**2+((yy-334)/30.)**2<1)|((yy>=334)&(xx>=588)&(xx<=908)&(yy<470))
M&=~bowl
M=biggest(M)
ring=(cv2.dilate(M.astype(np.uint8),np.ones((5,5),np.uint8))>0)&~M&(L<90)&~bowl
M|=ring
np.save('/tmp/l1/s/millie.npy',M)
show(M,mb,'/tmp/shots/l1-seg-ml.png',1)
