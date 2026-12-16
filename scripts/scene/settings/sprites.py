"""Settings scene, step 3: sprites in strip coordinates (Millie with the coin streak), zzz, bedding in front, gear."""
import sys, json, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'/tmp/st'); from streak import restreak, find_ear
OUT='/tmp/s1/out/'; import os; os.makedirs(OUT,exist_ok=True)
rb=json.load(open('/tmp/s1/sp/raw-boxes.json')); OFF=json.load(open('/tmp/s1/w/off.json'))['OFF']
BG=np.array(Image.open('/tmp/s1/w/settings-bg.png').convert('RGB')).astype(float)
H,W=BG.shape[:2]
boxes={}
import streak as ST
def restreak_lit(rgba,eye,ear):
    # her burrow picture is lit warm, so only the strongly orange old patch counts as the patch
    rgb=rgba[...,:3].copy(); al=rgba[...,3]>0
    hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV).astype(int); L=rgb.astype(float).mean(2)
    inner=cv2.erode(al.astype(np.uint8),np.ones((5,5),np.uint8))>0
    patch=inner&(hsv[...,1]>105)&(hsv[...,0]>=8)&(hsv[...,0]<=24)&(L>120)
    patch=cv2.dilate(cv2.morphologyEx(patch.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)),np.ones((5,5),np.uint8)).astype(bool)&inner
    pink=(hsv[...,0]<=8)|(hsv[...,0]>=165)
    patch&=~pink
    out=rgba.copy()
    out[...,:3]=cv2.inpaint(np.ascontiguousarray(rgb),patch.astype(np.uint8),6,cv2.INPAINT_TELEA)
    # coin streak on top, tinted against her own (warm) fur
    fur=np.median(out[...,:3][inner&~patch&(L>190)].reshape(-1,3),0).astype(float)
    M=ST.similarity(ST.EYE0,ST.EAR0,np.array(eye,float),np.array(ear,float))
    Hh,Ww=al.shape
    st=cv2.warpAffine(ST.SOFT.astype(np.float32),M,(Ww,Hh),flags=cv2.INTER_LINEAR)
    hsv2=cv2.cvtColor(np.ascontiguousarray(out[...,:3]),cv2.COLOR_RGB2HSV).astype(int); L2=out[...,:3].astype(float).mean(2)
    ok=inner&(L2>150)&~((hsv2[...,0]<=10)&(hsv2[...,1]>45)); ok=cv2.GaussianBlur(ok.astype(np.float32),(0,0),0.8)
    st=np.clip(st*1.5,0,1)*ok*0.95
    f=out[...,:3].astype(float); mult=ST.ORANGE/np.array([240,228,204.])
    out[...,:3]=np.clip(f*(1-st[...,None])+(f*mult)*st[...,None],0,255).astype(np.uint8)
    print('patch px',patch.sum(),'fur',fur)
    return out
def save(name,rgba,x,y):
    Image.fromarray(rgba.astype(np.uint8)).save(OUT+name+'.png')
    boxes[name]=dict(x=int(x),y=int(y),w=int(rgba.shape[1]),h=int(rgba.shape[0]))
for who in ['millie','penny']:
    s=np.array(Image.open(f'/tmp/s1/sp/{who}-raw.png').convert('RGBA'))
    b=rb[who]; X,Y=b['x']+OFF,b['y']
    if who=='millie':
        eye=(int(os.environ.get('EX','200')),int(os.environ.get('EY','69')))
        ear=find_ear(s,eye) or (180,22); print('millie ear',ear)
        s=restreak_lit(s,eye,ear)
    save(f'{who}-burrow',s,X,Y)
    z=np.array(Image.open(f'/tmp/s1/sp/{who}-zzz.png').convert('RGBA')); zb=rb[who+'-zzz']
    save(f'{who}-burrow-lines',z,zb['x']+OFF,zb['y'])
    # bedding in front of her lower body (from the empty strip, so it matches)
    FR=np.load('/tmp/s1/w/fronts.npy')[0 if who=='millie' else 1]
    MK=np.array(Image.open('/tmp/s1/w/mock-d.png').convert('RGB')).astype(float)
    ys,xs=np.where(FR)
    if len(ys):
        x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
        save(f'{who}-front',np.dstack([MK[y0:y1,x0:x1],FR[y0:y1,x0:x1]*255]),x0+OFF,y0)
g=Image.open('/tmp/s1/sp/gear-raw.png'); g.save(OUT+'gear.png'); print('gear',g.size)
Image.fromarray(BG.astype(np.uint8)).save(OUT+'settings-bg.png')
json.dump(boxes,open(OUT+'boxes.json','w'),indent=1)
for k,v in boxes.items(): print(k,v)
