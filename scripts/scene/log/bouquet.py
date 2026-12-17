"""Her bouquet (lilies, baby's breath, peonies) from her screenshot, per state: empty (r3), Penny in it (r1), Millie in it (r2)."""
import numpy as np, cv2, json
from PIL import Image
OUT='/tmp/l5/sp/'
bg=np.array(Image.open('/tmp/l5/log-bg0.png').convert('RGB')).astype(float)
H,W=bg.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
X1,Y0=548,100
def feather():
    w=np.clip((X1-xx)/26,0,1)*np.clip((yy-Y0)/30,0,1)
    return w[...,None]
F=feather()
r=[None]+[np.array(Image.open(f'/tmp/l5/r{i}.png').convert('RGB')).astype(float) for i in (1,2,3)]
out=F*r[3]+(1-F)*bg
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save('/tmp/l5/log-bg.png')
boxes=json.load(open(OUT+'boxes.json'))
for who,i,box in [('penny',1,(278,382,95,70,312,450)),('millie',2,(258,346,100,86,258,422))]:
    R=r[i]
    cx,cy,rx,ry,ytop,ybot=box
    Rr,Gg,Bb=R[...,0],R[...,1],R[...,2]; Lr=R.mean(2); sat=R.max(2)-R.min(2)
    E=(((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1)&(yy>=ytop)&(yy<=ybot)
    leaf=(Gg>Rr+8)&(Gg>Bb)
    blue=(Bb>Rr+12)
    yellow=(Rr>200)&(Gg>150)&(Bb<120)
    if who=='penny':
        furm=(sat<45)&(Lr>70)&(Lr<225)
        pinkok=(yy<cy-ry*0.25)|(np.hypot(xx-cx+rx*0.35,yy-cy-ry*0.05)<rx*0.2)   # ears and nose only
    else:
        furm=(sat<70)&(Lr>165)
        pinkok=(yy<cy-ry*0.3)|(np.hypot(xx-cx+rx*0.1,yy-cy-ry*0.05)<rx*0.25)
    pinkc=(Rr-Gg>25)&(Rr>150)&pinkok
    dark=(Lr<70)
    m=E&~leaf&~blue&~yellow&(furm|pinkc|dark)
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(m,8); k=1+int(np.argmax(st[1:,4])); m=(lab==k)
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))>0
    ys,xs=np.where(m); a0,a1,b0,b1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    Image.fromarray(np.dstack([R[b0:b1,a0:a1],m[b0:b1,a0:a1]*255]).astype(np.uint8)).save(OUT+f'{who}-plants.png')
    boxes[f'{who}-plants']=dict(x=int(a0),y=int(b0),w=int(a1-a0),h=int(b1-b0))
    # the bouquet around her (static), with her painted out underneath
    Rs=cv2.inpaint(np.clip(R,0,255).astype(np.uint8),(cv2.dilate(m.astype(np.uint8),np.ones((5,5),np.uint8))),7,cv2.INPAINT_TELEA).astype(float)
    al=F[...,0]; reg=al>0.01; ys,xs=np.where(reg); a0,a1,b0,b1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    Image.fromarray(np.dstack([Rs[b0:b1,a0:a1],al[b0:b1,a0:a1]*255]).astype(np.uint8)).save(OUT+f'{who}-plants-bed.png')
    boxes[f'{who}-plants-bed']=dict(x=int(a0),y=int(b0),w=int(a1-a0),h=int(b1-b0))
    print(who,boxes[f'{who}-plants'])
for k in ['plants-front','millie-plants-lines','penny-plants-lines','penny-bowl-worm']: boxes.pop(k,None)
json.dump(boxes,open(OUT+'boxes.json','w'),indent=1)
