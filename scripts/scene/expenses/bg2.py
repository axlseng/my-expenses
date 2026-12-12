"""Step 2 (after bg.py, which removes Penny/Millie from the strip of her sheet; input /tmp/h4/sheet.png is her larger sheet, crop (417,60.59)-(1015,277.09) -> 1428x517).
   Empty toys from her None (idle) cells: the sand where Penny sat and the glass where Millie sat."""
import numpy as np, cv2
from PIL import Image
S=Image.open('/tmp/h4/sheet.png').convert('RGB')
bg=np.array(Image.open('/tmp/h5/out/exp-bg.png').convert('RGB')).astype(float)
def mask_of(name):
    import json; b=json.load(open('/tmp/h5/sp/boxes.json'))[name]
    a=np.array(Image.open(f'/tmp/h5/sp/{name}.png'))[...,3]>0
    m=np.zeros(bg.shape[:2],bool); x,y=round(b['x']),round(b['y']); m[y:y+a.shape[0],x:x+a.shape[1]]=a
    return m
def paste(T,X0,Y0,R,ring_w=6,within=None):
    H,W=T.shape[:2]; reg=np.zeros(bg.shape[:2],bool); reg[Y0:Y0+H,X0:X0+W]=True
    R=R&reg
    full=np.zeros_like(bg); full[Y0:Y0+H,X0:X0+W]=T
    ring=(cv2.dilate(R.astype(np.uint8),np.ones((2*ring_w+1,)*2,np.uint8))>0)&~R&reg
    if within is not None: ring&=within
    # tone-match: shift channel means on the ring
    d=(bg[ring]-full[ring]).mean(0); full+=d
    soft=cv2.GaussianBlur(cv2.dilate(R.astype(np.uint8),np.ones((5,5),np.uint8)).astype(float),(0,0),2)
    soft=soft*reg
    return soft[...,None]*full+(1-soft[...,None])*bg
# --- bath sand: None cell mapped with the bath transform (sheet -> design: (x-312)*2.746, (y-1088)*2.746+160)
F=2.746
x0,y0,x1,y1=312,1088,600,1190
T=np.array(S.resize((round((x1-x0)*F),round((y1-y0)*F)),Image.LANCZOS,box=(x0,y0,x1,y1))).astype(float)
R=mask_of('penny-bath')
R=cv2.dilate(R.astype(np.uint8),np.ones((9,9),np.uint8))>0
R[:, :]&=True
# keep the rim: only where the strip is sand-coloured or was under Penny, and inside the inner rim ellipse
yy,xx=np.mgrid[0:bg.shape[0],0:bg.shape[1]]
inner=((xx-357)/270.)**2+((yy-310)/56.)**2<1
inner2=((xx-357)/262.)**2+((yy-310)/50.)**2<1
R&=inner
bg=paste(T,0,160,R,10,inner2)
# --- jar glass: None cell glass (x 386..496, y 1232..1262) stretched over the jar interior above the peat
G=np.array(S.resize((325,205),Image.LANCZOS,box=(386,1232,496,1262))).astype(float)
R=np.zeros(bg.shape[:2],bool)
poly=np.array([[797,176],[812,158],[1030,158],[1044,176],[1050,300],[786,300]],np.int32)
cv2.fillPoly(R.view(np.uint8),[poly],1)
R=R.astype(bool)
RAW=np.array(Image.open('/tmp/h5/out/exp-raw.png').convert('RGB')).astype(float)
zone=np.zeros_like(R); zone[118:300,762:1080]=True
bg[zone&~R]=RAW[zone&~R]
Rmil=cv2.dilate(mask_of('millie-jar').astype(np.uint8),np.ones((11,11),np.uint8))>0
R|=Rmil&zone
Rm=R.astype(np.uint8)
u8=np.clip(bg,0,255).astype(np.uint8)
# smooth membrane from the glass around her: shrink-inpaint-blur a few passes
sm=cv2.inpaint(u8,Rm,25,cv2.INPAINT_TELEA).astype(float)
ys,xs=np.where(R); y0,y1,x0,x1=ys.min()-2,ys.max()+3,xs.min()-2,xs.max()+3
sub=sm[y0:y1,x0:x1].copy(); Rs=R[y0:y1,x0:x1]
# multigrid-ish Laplace fill: coarse first, then refine
for sc in (8,4,2,1):
    k=np.ones((3,3),np.float32); k[1,1]=0; k/=8
    for _ in range(int(600/sc)):
        av=cv2.filter2D(sub,-1,k,borderType=cv2.BORDER_REPLICATE) if sc==1 else cv2.GaussianBlur(sub,(0,0),sc)
        sub[Rs]=av[Rs]
sm[y0:y1,x0:x1]=sub
hf=G-cv2.GaussianBlur(G,(0,0),6)
full=np.zeros_like(bg); full[125:125+205,760:760+325]=hf
sm[R]+=0.6*full[R]
soft=np.minimum(1,cv2.GaussianBlur(R.astype(float),(0,0),2.5)*1.6)[...,None]
bg=soft*sm+(1-soft)*bg
# --- peat top: her None cell's bumpy peat band over where Millie sat
F=2.89; bx0,by0,bx1,by1=386,1246,496,1284
B=np.array(S.resize((round((bx1-bx0)*F),round((by1-by0)*F)),Image.LANCZOS,box=(bx0,by0,bx1,by1))).astype(float)
Y0=round(300-(1268-by0)*F); X0=764
Rp=mask_of('millie-jar'); Rp=cv2.dilate(Rp.astype(np.uint8),np.ones((9,9),np.uint8))>0
reg=np.zeros_like(Rp); reg[Y0:Y0+B.shape[0],X0:X0+B.shape[1]]=True
reg[:, :776]=False; reg[:, 1068:]=False
Rp&=reg
full=np.zeros_like(bg); full[Y0:Y0+B.shape[0],X0:X0+B.shape[1]]=B
# tone: match the strip's own peat below (rows 380-430 inside the jar) to the band's lower peat
ref=bg[385:430,790:1050].reshape(-1,3).mean(0); low=B[-25:].reshape(-1,3).mean(0)
full[Rp]+= (ref-low)*0.8
w=np.zeros(bg.shape[:2]); w[Rp]=1
yy=np.arange(bg.shape[0])[:,None]; fade=np.clip((Y0+B.shape[0]-yy)/18.,0,1)   # fade out at the bottom into her peat
top=np.clip((yy-(300-4))/8.,0,1)
w=cv2.GaussianBlur(w,(0,0),5)*fade*top
bg=w[...,None]*full+(1-w[...,None])*bg
Image.fromarray(np.clip(bg,0,255).astype(np.uint8)).save('/tmp/h5/out/exp-bg2.png')
