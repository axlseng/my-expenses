"""Expenses water bowl: hamsters drink from behind the bowl. Makes bowl-front.png (the bowl's walls and near rim,
not the water) and fills the notch her sheet left in the bowl sprites, so their bodies sit behind the bowl."""
import json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
P='/home/user/my-expenses/public/scene/expenses/'
B=np.array(Image.open(P+'expenses-bg.png').convert('RGB')).astype(int)
H,W=B.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
R,G,Bl=B[...,0],B[...,1],B[...,2]
box=(xx>1118)&(xx<1368)&(yy>322)&(yy<482)
bowl=box&(((R-G<28)&(G>95)&(G-Bl>15))|((Bl>R)&(Bl>120)))
bowl=cv2.morphologyEx(bowl.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))>0
lab,n=ndi.label(bowl); s=ndi.sum(bowl,lab,list(range(1,n+1))); bowl=lab==1+int(np.argmax(s))
bowl=ndi.binary_fill_holes(bowl)
bowl=cv2.dilate(bowl.astype(np.uint8),np.ones((5,5),np.uint8))>0          # her dark outline
bowl&=box
ys,xs=np.where(bowl); print('bowl',xs.min(),xs.max(),ys.min(),ys.max())
# the opening (water + inner far wall) stays behind the hamster's face
water=(Bl>R)&(Bl>120)&bowl
wy,wx=np.where(water); cx,cy=wx.mean(),wy.mean(); rx=(wx.max()-wx.min())/2+10; ry=(wy.max()-wy.min())/2+5
print('water',cx,cy,rx,ry)
opening=((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1
frontd_all={}
boxes={}
for who,T in [('millie',1336),('penny',1312)]:
    far=(yy<cy-6)   # far rim behind her face; the rim beside her cheek stays in front
    front=bowl&~opening&~far
    front=cv2.morphologyEx(front.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))>0
    # round the rim's top-right corner
    Rc=12; yc=int(cy-6)
    for y in range(yc,yc+Rc):
        xr=np.where(bowl[y])[0].max()
        for x in range(xr-Rc,xr+1):
            if (x-(xr-Rc))**2+(y-(yc+Rc))**2>Rc**2: front[y,x]=False
    # her dark outline along the new rim edge (where the bowl now overlaps the hamster)
    edge=front&~(cv2.erode(front.astype(np.uint8),np.ones((5,5),np.uint8))>0)&(xx>cx+40)&(yy<cy+14)
    B2=B.copy(); B2[edge]=[52,40,26]
    ys,xs=np.where(front); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    Image.fromarray(np.dstack([B2[y0:y1,x0:x1],front[y0:y1,x0:x1]*255]).astype(np.uint8)).save(P+f'{who}-bowl-front.png')
    boxes[who]=dict(x=int(x0),y=int(y0),w=int(x1-x0),h=int(y1-y0)); print(who,'front',boxes[who])
    n=f'{who}-bowl'; b=json.load(open('/tmp/e4/sprites.json'))[n]
    frontd=cv2.dilate(front.astype(np.uint8),np.ones((1,15),np.uint8))>0
    a=np.array(Image.open(P+n+'.png').convert('RGBA')); al=a[...,3]>0; h,w=al.shape
    fill=np.zeros_like(al); X1=x1+8
    for x in range(w):
        X=int(b['x']+x)
        if not (x0<=X<X1): continue
        col=np.where(al[:,x])[0]
        if len(col)==0: continue
        for y in range(col.min(),h):
            Y=int(b['y']+y)
            if not al[y,x] and Y<H and frontd[Y,X] and not opening[Y,X]: fill[y,x]=True
    rgb=np.ascontiguousarray(a[...,:3]); filled=rgb.copy()
    for y in range(h):
        xs_=np.where(fill[y])[0]
        if not len(xs_): continue
        src=np.where(al[y]&(np.arange(w)>xs_.max()))[0]
        if len(src)>4: filled[y,xs_]=np.median(rgb[y,src[3:10]],0)
        else: fill[y,xs_]=False
    a[...,:3]=np.where(fill[...,None],filled,a[...,:3]); a[...,3]=np.where(fill,255,a[...,3])
    Image.fromarray(a).save(P+n+'.png'); print(n,'filled',fill.sum())
json.dump(boxes,open('/tmp/e4/front.json','w'))
