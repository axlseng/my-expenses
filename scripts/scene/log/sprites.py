"""Log scene sprites cut from her sheet. Native from the strip: Penny at the plants, Millie at the bowl.
From her interaction cells: Millie at the plants, Penny at the bowl, both under the cork."""
import json, sys, os, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/l1/sp/'
os.makedirs(OUT,exist_ok=True)
S=np.array(Image.open('/tmp/l1/sheet.png').convert('RGB'))
RAW=np.array(Image.open('/tmp/l1/out/log-raw.png').convert('RGB'))
boxes={}
def save(name,rgb,alpha,x,y):
    ys,xs=np.where(alpha>0); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    Image.fromarray(np.dstack([rgb[y0:y1,x0:x1],alpha[y0:y1,x0:x1]]).astype(np.uint8)).save(OUT+name+'.png')
    boxes[name]=dict(x=round(float(x+x0),1),y=round(float(y+y0),1),w=int(x1-x0),h=int(y1-y0))
def native(name,m):
    save(name,RAW,np.where(m,255,0),0,0)
_yy,_xx=np.mgrid[0:RAW.shape[0],0:RAW.shape[1]]
_bowl=(((_xx-748)/160.)**2+((_yy-334)/30.)**2<1)|((_yy>=334)&(_xx>=588)&(_xx<=908)&(_yy<470))
# a few pixels of her own surroundings come along, so the native spots look exactly like her picture
native('penny-plants',cv2.dilate(np.load('/tmp/l1/s/penny.npy').astype(np.uint8),np.ones((9,9),np.uint8))>0)
native('penny-plants-lines',cv2.dilate(np.load('/tmp/l1/s/plines.npy').astype(np.uint8),np.ones((3,3),np.uint8))>0)
native('millie-bowl',(cv2.dilate(np.load('/tmp/l1/s/millie.npy').astype(np.uint8),np.ones((9,9),np.uint8))>0)&~(_bowl&~np.load('/tmp/l1/s/millie.npy')))
native('millie-bowl-lines',cv2.dilate(np.load('/tmp/l1/s/mlines.npy').astype(np.uint8),np.ones((3,3),np.uint8))>0)
def place(name,m,f,X0,Y0,ox,oy,grow=0):
    """m: full-sheet mask; map sheet (x,y) -> (X0+(x-ox)*f, Y0+(y-oy)*f)"""
    if grow: m=cv2.dilate(m.astype(np.uint8),np.ones((2*grow+1,)*2,np.uint8))>0
    ys,xs=np.where(m); x0,x1,y0,y1=xs.min()-2,xs.max()+3,ys.min()-2,ys.max()+3
    c=S[y0:y1,x0:x1]; mm=m[y0:y1,x0:x1]
    Wd=round((x1-x0)*f); Hd=round((y1-y0)*f)
    rgb=np.array(Image.fromarray(c).resize((Wd,Hd),Image.LANCZOS))
    al=np.array(Image.fromarray((mm*255).astype(np.uint8)).resize((Wd,Hd),Image.LANCZOS))
    save(name,rgb,np.where(al>127,255,0),X0+(x0-ox)*f,Y0+(y0-oy)*f)
L=S.astype(int).mean(2)
def yellow(x0,y0,x1,y1):
    c=S[y0:y1,x0:x1].astype(int); m=(c[...,0]>160)&(c[...,0]-c[...,2]>45)&(c[...,1]>120)
    M=np.zeros(L.shape,bool); M[y0:y1,x0:x1]=m; return M
c=lambda k: np.load(f'/tmp/l1/s/c-{k}.npy')
# Millie among the plants: where Penny sits, a little bigger (Syrian)
FP=2.9
place('millie-plants',c('millie-plants'),FP,300,456,1170,405)
place('millie-plants-lines',yellow(1078,266,1122,308),FP,300,456,1170,405,1)
# Penny at the bowl: her bowl -> strip bowl (x 1368->590, rim top 508->305)
FB=315/127
place('penny-bowl',c('penny-bowl'),FB,590,305,1368,508)
place('penny-bowl-lines',yellow(1358,452,1395,495),FB,590,305,1368,508,1)
# under the cork: bottom of her picture on the cork's floor, centred in the opening
FC=2.2
place('millie-cork',c('millie-cork'),FC,1172,466,1172,741)
place('millie-cork-lines',yellow(1080,598,1122,645),FC,1172,466,1172,741,1)
place('penny-cork',c('penny-cork'),FC,1172,466,1422,742)
json.dump(boxes,open(OUT+'boxes.json','w'),indent=1)
for k,v in boxes.items(): print(k,v)
# leaves and flowers in front of whoever forages at the plants (taken from the empty background)
BG=RAW.astype(int)
_pm=np.load('/tmp/l1/s/penny.npy')
sat=BG.max(2)-BG.min(2)
leaf=(BG[...,1]>BG[...,0]+8)&(BG[...,1]>BG[...,2]+15)&(sat>40)
purple=(BG[...,2]>BG[...,1]+15)&(BG[...,0]>BG[...,1])
yy,xx=np.mgrid[0:BG.shape[0],0:BG.shape[1]]
fr=(leaf|purple)&(yy>=340)&(xx>=150)&(xx<470)&~_pm
fr=cv2.morphologyEx(fr.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))>0
pass
fr=cv2.dilate(fr.astype(np.uint8),np.ones((3,3),np.uint8))>0
save('plants-front',BG.astype(np.uint8),np.where(fr,255,0),0,0)
json.dump(boxes,open(OUT+'boxes.json','w'),indent=1)
