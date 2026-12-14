"""Log scene v2: sharp (x4 sheet), complete idle plants, hamsters at the standard (Home) size."""
import sys, json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0,'/tmp/st'); from streak import restreak, find_ear
Image.MAX_IMAGE_PIXELS=None
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/l4/sp/'
import os; os.makedirs(OUT,exist_ok=True)
S4=np.array(Image.open('/tmp/up/log-sheet-x4.png').convert('RGB'))
S=np.array(Image.open('/tmp/l1/sheet.png').convert('RGB'))
R=np.array(Image.open('/tmp/l1/out/log-raw-hd.png').convert('RGB')).astype(float)
B=np.array(Image.open('/tmp/l2/out/bg0.png').convert('RGB')).astype(float)
H,W=B.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
MILLIE_EYES=60.0; PENNY_EYES=54.0          # standard eye spacing (design px), matches Home's hamsters
boxes={}
def save(name,rgba,x,y):
    al=rgba[...,3]>0; ys,xs=np.where(al)
    y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    Image.fromarray(rgba[y0:y1,x0:x1].astype(np.uint8)).save(OUT+name+'.png')
    boxes[name]=dict(x=round(float(x+x0),1),y=round(float(y+y0),1),w=int(x1-x0),h=int(y1-y0))
def from_sheet(mask,f,anchor,to,grow=0):
    """mask: full-sheet bool (sheet px). Scale by f design px per sheet px so sheet point anchor lands on design point to."""
    if grow: mask=cv2.dilate(mask.astype(np.uint8),np.ones((2*grow+1,)*2,np.uint8))>0
    ys,xs=np.where(mask); x0,x1,y0,y1=xs.min()-2,xs.max()+3,ys.min()-2,ys.max()+3
    w,h=round((x1-x0)*f),round((y1-y0)*f)
    rgb=np.array(Image.fromarray(S4[y0*4:y1*4,x0*4:x1*4]).resize((w,h),Image.LANCZOS))
    al=np.array(Image.fromarray((mask[y0:y1,x0:x1]*255).astype(np.uint8)).resize((w,h),Image.LANCZOS))
    rgba=np.dstack([rgb,np.where(al>127,255,0)]).astype(np.uint8)
    X=to[0]-(anchor[0]-x0)*f; Y=to[1]-(anchor[1]-y0)*f
    return rgba,X,Y
def scale_rgba(rgba,k):
    h,w=rgba.shape[:2]; im=Image.fromarray(rgba).resize((max(1,round(w*k)),max(1,round(h*k))),Image.LANCZOS)
    a=np.array(im); a[...,3]=np.where(a[...,3]>127,255,0); return a
def eyes(rgba,lower=0.62):
    al=rgba[...,3]>0; H_,W_=al.shape
    inner=cv2.erode(al.astype(np.uint8),np.ones((5,5),np.uint8))>0
    L=rgba[...,:3].astype(int).mean(2); m=inner&(L<80); m[int(H_*lower):]=False
    n,lab,st,cen=cv2.connectedComponentsWithStats(m.astype(np.uint8),8)
    bl=sorted([(st[i][4],cen[i][0],cen[i][1]) for i in range(1,n) if st[i][4]>=4],reverse=True)[:2]
    bl=sorted(bl,key=lambda b:b[1]); return [(b[1],b[2]) for b in bl]
def millie_streak(rgba):
    e=eyes(rgba); er=e[-1]; ear=find_ear(rgba,er)
    return restreak(rgba,er,ear) if ear is not None else rgba
def white_lines(box):
    x0,y0,x1,y1=box; c=S[y0:y1,x0:x1].astype(int); m=(c.mean(2)>170)&((c.max(2)-c.min(2))<60)
    M=np.zeros(S.shape[:2],bool); M[y0:y1,x0:x1]=m; return M
def yellow(box):
    x0,y0,x1,y1=box; c=S[y0:y1,x0:x1].astype(int); m=(c[...,0]>160)&(c[...,0]-c[...,2]>45)&(c[...,1]>120)
    M=np.zeros(S.shape[:2],bool); M[y0:y1,x0:x1]=m; return M
cm=lambda k: np.load(f'/tmp/l1/s/c-{k}.npy')

# ---------- background: old plant cluster out, her idle plants in ----------
Lb=B.mean(2); sat=B.max(2)-B.min(2)
wall=(Lb<50)&(Lb>22)&(sat<25)
ref=wall&(xx>=905)&(xx<=985)
rowbase=np.full((H,3),np.nan)
for y in range(H):
    v=B[y][ref[y]]
    if len(v)>8: rowbase[y]=np.median(v,0)
for c in range(3):
    v=rowbase[:,c]; ok=~np.isnan(v); v[~ok]=np.interp(np.where(~ok)[0],np.where(ok)[0],v[ok])
rowbase=ndi.gaussian_filter1d(rowbase,5,axis=0)
model=np.repeat(rowbase[:,None,:],W,1)
for sx in (215,332,428):
    model[:,sx-1:sx+2]*=0.65
rng=np.random.default_rng(3); model+=rng.normal(0,0.8,(H,W,1))
bed_line=np.where(xx<430,455,np.interp(xx,[430,560],[455,372]))
clus=(xx<430)&(yy<452)
B[clus]=model[clus]
# rest of the old plant cluster above the ground leaves (the purple sprig in front of the stump): wall / stump
B0=B.copy()
SR=278                                            # clean stump row above the sprig
GL=452                                            # her ground leaves stay below this
for x in range(430,530):
    if x<441: B[300:GL,x]=model[300:GL,x]
    else: B[SR:GL,x]=B0[SR,x]
fx=np.clip((530-xx)/8,0,1)[...,None]; fy=np.clip((GL-yy)/1,0,1)[...,None]
reg=(xx>=430)&(xx<536)&(yy>=SR)&(yy<GL)
B=np.where(reg[...,None],fx*B+(1-fx)*B0,B)
# bedding heaped in front of the stump (and over the old ground leaves there), like on its right side
bl=np.interp(np.arange(W),[400,470,560],[452,382,378])
for x in range(388,534):
    k=(x-388)%110; sx=528+(k if k<55 else 109-k)
    for y in range(int(bl[x])-2,H):
        a_=np.clip((y-bl[x])/3,0,1)*np.clip((536-x)/6,0,1)*np.clip((x-388)/14,0,1)
        B[y,x]=a_*B0[y,sx]+(1-a_)*B[y,x]
for x in range(0,136):                              # far left: bedding instead of the cut-off old leaves
    k=(x+23)%110; sx=528+(k if k<55 else 109-k)
    for y in range(446,H):
        a_=np.clip((y-448)/3,0,1)*np.clip((136-x)/14,0,1)
        B[y,x]=a_*B0[y-0,sx]+(1-a_)*B[y,x]
# her idle plants
P=np.load('/tmp/l2/s/plants-rgb.npy'); Pm=np.load('/tmp/l2/s/plants-m.npy')
FP=float(os.environ.get('FP','1.9'))
pw,ph=round(P.shape[1]/4*FP),round(P.shape[0]/4*FP)
Prgb=np.array(Image.fromarray(P).resize((pw,ph),Image.LANCZOS)).astype(float)
Pa=np.array(Image.fromarray((Pm*255).astype(np.uint8)).resize((pw,ph),Image.LANCZOS)).astype(float)/255
PX,PY=int(os.environ.get('PCX','215'))-pw//2,488-ph
Bp=B.copy(); reg=Bp[PY:PY+ph,PX:PX+pw]
Bp[PY:PY+ph,PX:PX+pw]=Pa[...,None]*Prgb+(1-Pa[...,None])*reg
Image.fromarray(np.clip(Bp,0,255).astype(np.uint8)).save('/tmp/l4/log-bg.png')
# leaves in front of whoever forages: her plants' lower leaves
fr=np.zeros((H,W),bool); fr[PY:PY+ph,PX:PX+pw]=Pa>0.5
Pg=np.zeros((H,W,3)); Pg[PY:PY+ph,PX:PX+pw]=Prgb
leaf=(Pg[...,1]>Pg[...,2]+25)|((Pg.mean(2)<70))
front=fr&(yy>=PY+ph*0.86)&leaf
front=cv2.morphologyEx(front.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))>0
save('plants-front',np.dstack([Bp,front*255]).astype(np.uint8),0,0)

# ---------- hamsters ----------
def eye_spacing_sheet(mask):
    ys,xs=np.where(mask); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    rgba=np.dstack([S[y0:y1,x0:x1],mask[y0:y1,x0:x1]*255]).astype(np.uint8)
    e=eyes(rgba); return abs(e[1][0]-e[0][0])
specs={'millie-plants':('millie',(1170,383),(262,446)),
       'penny-plants':('penny',(1443,393),(268,446)),
       'millie-cork':('millie',(1160,738),(1180,462)),
       'penny-cork':('penny',(1419,739),(1180,462)),
       'penny-bowl':('penny',(1431,512),None)}
# rim top of the food bowl (far edge) per column
rim=np.full(W,9999)
for x in range(592,904):
    col=B[250:360,x]; nz=np.where(col.mean(1)>85)[0]
    rim[x]=250+nz[0] if len(nz) else 9999
RIM=int(np.median(rim[700:800])); print('rim top',RIM)
specs['penny-bowl']=('penny',(1431,512),(752,RIM+8))
fac={}
for name,(who,anc,to) in specs.items():
    m=cm(name); d=eye_spacing_sheet(m); f=(MILLIE_EYES if who=='millie' else PENNY_EYES)/d; fac[name]=(f,anc,to)
    rgba,X,Y=from_sheet(m,f,anc,to)
    if who=='millie': rgba=millie_streak(rgba)
    save(name,rgba,X,Y); print(name,'eye',round(d,1),'f',round(f,2))
# Millie at the bowl: her own strip picture, scaled
mm=np.load('/tmp/l1/s/millie.npy')
ys,xs=np.where(mm); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
rg=np.dstack([R[y0:y1,x0:x1],mm[y0:y1,x0:x1]*255]).astype(np.uint8)
k=MILLIE_EYES/abs(np.subtract(*[e[0] for e in eyes(rg)]))
sm=millie_streak(scale_rgba(rg,k))
ax,ay=748,300                                    # point of her (design, unscaled) that sits on the rim
X=752-(ax-x0)*k; Y=RIM+10-(ay-y0)*k
save('millie-bowl',sm,X,Y); print('millie-bowl k',round(k,2))
ml=np.load('/tmp/l1/s/mlines.npy'); ys,xs=np.where(ml)
lx0,ly0=xs.min(),ys.min(); lr=np.dstack([np.clip(R,0,255)[ys.min():ys.max()+1,xs.min():xs.max()+1],ml[ys.min():ys.max()+1,xs.min():xs.max()+1]*255]).astype(np.uint8)
save('millie-bowl-lines',scale_rgba(lr,k),752-(ax-lx0)*k,RIM+10-(ay-ly0)*k)
# lines from her cells
for name,box,kind in [('millie-plants-lines',(1078,266,1122,308),'y'),('penny-plants-lines',(1462,292,1508,326),'w'),
                      ('penny-bowl-lines',(1358,452,1395,495),'y'),('millie-cork-lines',(1080,598,1122,645),'y')]:
    f,anc,to=fac[name.replace('-lines','')]
    m=yellow(box) if kind=='y' else white_lines(box)
    rgba,X,Y=from_sheet(m,f,anc,to,1); save(name,rgba,X,Y)
# Penny's mealworm: held under her mouth, tail hanging over the rim (drawn in front of the bowl)
sys.path.insert(0,'/tmp/l2'); from worm import worm
pb=boxes['penny-bowl']; spr=np.array(Image.open(OUT+'penny-bowl.png'))
e=eyes(spr,0.75); d=abs(e[1][0]-e[0][0]); mx=pb['x']+(e[0][0]+e[1][0])/2; my=pb['y']+(e[0][1]+e[1][1])/2
mouth=my+0.42*d
wr,wx,wy=worm([(mx-0.5*d,mouth+0.05*d),(mx-0.1*d,mouth+0.55*d),(mx+0.55*d,mouth+0.35*d),(mx+0.9*d,RIM+0.55*d)],0.36*d)
save('penny-bowl-worm',wr,wx,wy)
# bowl in front of whoever eats
bowl=np.zeros((H,W),bool)
for x in range(590,906):
    if 290<rim[x]<9999: bowl[rim[x]:472,x]=True
bowl&=~((yy>455)&(((xx-748)/158.)**2+((yy-455)/17.)**2>1))
save('bowl-front',np.dstack([Bp,bowl*255]).astype(np.uint8),0,0)
json.dump(boxes,open(OUT+'boxes.json','w'),indent=1)
for k_,v in boxes.items(): print(k_,v)
