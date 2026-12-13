"""Expenses scene sprites cut straight from her reference sheet (/tmp/h4/sheet.png).
Native: Penny in the bath and Millie in the jar come from the strip itself (raw minus empty bg).
Other states come from her interaction cells, scaled so the toy matches the strip's toy."""
import json, numpy as np, cv2, sys
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0,'/tmp/h5')
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/h5/sp/'
import os; os.makedirs(OUT,exist_ok=True)
S=np.array(Image.open('/tmp/h4/sheet.png').convert('RGB'))
RAW=np.array(Image.open('/tmp/e2/out/exp-raw.png').convert('RGB')).astype(int)
BG=np.array(Image.open('/tmp/e2/out/exp-bg.png').convert('RGB')).astype(int)
Image.MAX_IMAGE_PIXELS=None
S4=np.array(Image.open('/tmp/up/exp-sheet-x4.png').convert('RGB'))
boxes={}
def save(name,rgb,alpha,x,y):
    ys,xs=np.where(alpha>0); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    a=np.dstack([rgb[y0:y1,x0:x1],alpha[y0:y1,x0:x1]]).astype(np.uint8)
    Image.fromarray(a).save(OUT+name+'.png')
    boxes[name]=dict(x=round(float(x+x0),1),y=round(float(y+y0),1),w=int(x1-x0),h=int(y1-y0))
def biggest(m,keep_min=0):
    lab,n=ndi.label(m)
    if n==0: return m
    sz=ndi.sum(m,lab,range(1,n+1))
    out=lab==(1+int(np.argmax(sz)))
    if keep_min:
        for i,s in enumerate(sz):
            if s>=keep_min: out|=lab==i+1
    return out
# ---- native sprites: raw minus empty background ----
def native(name,box,keep_min):
    x0,y0,x1,y1=box
    d=np.abs(RAW[y0:y1,x0:x1]-BG[y0:y1,x0:x1]).max(2)
    m=d>40
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8))>0
    m=biggest(m,keep_min)
    m=ndi.binary_fill_holes(cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))>0)
    m=cv2.dilate(m.astype(np.uint8),np.ones((3,3),np.uint8))>0
    save(name,RAW[y0:y1,x0:x1],np.where(m,255,0),x0,y0)
native('penny-bath',(195,170,520,370),150)
# split her motion arcs off the native Penny so they can blink like the cell arcs
_a=np.array(Image.open(OUT+'penny-bath.png')); _al=_a[...,3]>0
_lab,_n=ndi.label(_al); _sz=ndi.sum(_al,_lab,range(1,_n+1)); _body=_lab==1+int(np.argmax(_sz))
_b=boxes['penny-bath']
_arc=_a.copy(); _arc[_body,3]=0; _bd=_a.copy(); _bd[~_body,3]=0
save('penny-bath-arcs',_arc[...,:3],_arc[...,3],_b['x'],_b['y'])
save('penny-bath',_bd[...,:3],_bd[...,3],_b['x'],_b['y'])
native('millie-jar',(770,150,1085,400),0)
# ---- cell sprites ----
def flood(box,seeds,thr=95):
    x0,y0,x1,y1=box; c=S[y0:y1,x0:x1].astype(int); L=c.mean(2)
    dark=cv2.morphologyEx((L<thr).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    lab,n=ndi.label(dark==0); m=np.zeros(L.shape,bool)
    for sx,sy in seeds:
        l=lab[sy-y0,sx-x0]; assert l, (sx,sy)
        m|=lab==l
    m=ndi.binary_fill_holes(m)
    return m
def rembg_mask(name):
    m=np.array(Image.open(f'/tmp/h5/s/rb-{name}.png'))>128
    m=biggest(m); return ndi.binary_fill_holes(m)
def place(name,box,m,f,X0,Y0,ox,oy,grow=2):
    """box: sheet crop; m: mask in crop; map sheet (x,y)->(X0+(x-ox)*f, Y0+(y-oy)*f)"""
    x0,y0,x1,y1=box
    if grow: m=cv2.dilate(m.astype(np.uint8),np.ones((2*grow+1,2*grow+1),np.uint8))>0
    c=S4[y0*4:y1*4,x0*4:x1*4]
    W=round((x1-x0)*f); H=round((y1-y0)*f)
    rgb=np.array(Image.fromarray(c).resize((W,H),Image.LANCZOS))
    al=np.array(Image.fromarray((m*255).astype(np.uint8)).resize((W,H),Image.LANCZOS))
    al=np.where(al>127,255,0)
    save(name,rgb,al,X0+(x0-ox)*f,Y0+(y0-oy)*f)
def light_lines(box,thrL=165):
    x0,y0,x1,y1=box; c=S[y0:y1,x0:x1].astype(int); L=c.mean(2)
    m=L>thrL; m=biggest(m,8)
    return cv2.dilate(m.astype(np.uint8),np.ones((3,3),np.uint8))>0
def yellow(box):
    x0,y0,x1,y1=box; c=S[y0:y1,x0:x1].astype(int)
    m=(c[...,0]>190)&(c[...,1]>175)&(c[...,2]<170)&(c[...,0]-c[...,2]>50)
    m=ndi.binary_opening(m,np.ones((2,2)))
    return biggest(m,6)
def rb_in(name,box,m):
    r=np.array(Image.open(f'/tmp/h5/s/rb-{name}.png'))>128
    rb={'mw':(700,1335,880,1440),'pw':(1040,1335,1200,1440),'pj':(1060,1235,1190,1320)}[name]
    full=np.zeros((1660,1326),bool); full[rb[1]:rb[3],rb[0]:rb[2]]=r
    full=cv2.dilate(full.astype(np.uint8),np.ones((7,7),np.uint8))>0
    return m&full[box[1]:box[3],box[0]:box[2]]
# bath: Millie (rembg) + her arcs; mapping from her Millie column (None + 346)
FB=2.746; BX=lambda off:(312+off)
mb_box=(650,1085,950,1190)
_mb=rembg_mask('mb')
# rembg missed most of her left ear: add it back from the outline flood, limited to the ear's box
_ear=flood(mb_box,[(753,1103),(760,1095),(750,1098)],thr=95)
_lim=np.zeros_like(_ear); _lim[1086-1085:1118-1085,744-650:778-650]=True
_mb=ndi.binary_fill_holes(_mb|(_ear&_lim))
place('millie-bath',mb_box,_mb,FB,0,160,BX(346),1088)
place('millie-bath-arcs',(714,1085,742,1108),light_lines((714,1085,742,1108)),FB,0,160,BX(346),1088,grow=1)
# jar: Penny cell (jar left 1064, bottom 1318) -> strip jar (745, 452)
FJ=3.03
pj_box=(1085,1240,1180,1312)
place('penny-jar',pj_box,rb_in('pj',pj_box,flood(pj_box,[(1110,1268),(1150,1268),(1130,1260)])),FJ,745,452,1064,1318)
None
place('jar-lines',(1180,1203,1230,1245),yellow((1180,1203,1230,1245)),FJ,745,452,1064,1318,grow=1)
# bowl: cell bowl (left 708/1053, rim top 1386) -> strip bowl (1130, 330)
FW=2.42
mw_box=(712,1338,875,1426)
place('millie-bowl',mw_box,rb_in('mw',mw_box,flood(mw_box,[(820,1380),(770,1365),(766,1408)])),FW,1130,330,708,1386)
place('millie-bowl-lines',(712,1345,745,1385),yellow((712,1345,745,1385)),FW,1130,330,708,1386,grow=1)
pw_box=(1090,1340,1200,1425)
place('penny-bowl',pw_box,rb_in('pw',pw_box,flood(pw_box,[(1160,1380),(1130,1365),(1118,1408)])),FW,1130,330,1053,1386)
place('penny-bowl-lines',(1058,1345,1092,1385),yellow((1058,1345,1092,1385)),FW,1130,330,1053,1386,grow=1)
json.dump(boxes,open(OUT+'boxes.json','w'),indent=1)
for k,v in boxes.items(): print(k,v)
# hand placement tweaks (design px)
b=boxes
b['penny-jar']['x']=round(922-b['penny-jar']['w']/2,1)
for n in ('jar-lines',):
    b[n]['x']=1072.0; b[n]['y']=112.0
json.dump(boxes,open(OUT+'boxes.json','w'),indent=1)
