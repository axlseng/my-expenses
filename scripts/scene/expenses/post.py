"""Scale the Expenses hamsters to the standard size (Home's) and give Millie the coin streak."""
import json, sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0,'/tmp/st'); from streak import restreak, find_ear
I='/tmp/e2/sp0/'; O='/tmp/e2/sp/'
bx=json.load(open(I+'boxes.json'))
MILLIE_EYES=60.0; PENNY_EYES=54.0
def eyes(rgba,lower=0.7):
    al=rgba[...,3]>0; H_,W_=al.shape
    inner=cv2.erode(al.astype(np.uint8),np.ones((7,7),np.uint8))>0
    L=rgba[...,:3].astype(int).mean(2); m=inner&(L<85); m[int(H_*lower):]=False
    n,lab,st,cen=cv2.connectedComponentsWithStats(m.astype(np.uint8),8)
    bl=sorted([(st[i][4],cen[i][0],cen[i][1]) for i in range(1,n) if st[i][4]>=6],reverse=True)[:2]
    return sorted([(b[1],b[2]) for b in bl])
def scale(a,k):
    im=Image.fromarray(a).resize((max(1,round(a.shape[1]*k)),max(1,round(a.shape[0]*k))),Image.LANCZOS)
    r=np.array(im); r[...,3]=np.where(r[...,3]>127,255,0); return r
out={}
# sprite -> (anchor in its box: 'bc' bottom-centre, 'bl' bottom-left), lines that follow it
spec={'penny-bath':('bc','penny-bath-arcs'),'millie-bath':('bc','millie-bath-arcs'),'millie-jar':('bc',None),
      'penny-jar':('bc',None),'millie-bowl':('bl','millie-bowl-lines'),'penny-bowl':('bl','penny-bowl-lines')}
manual={'millie-bath':[(65,107),(145,116)],'penny-bath':[(48,81),(105,81)],'penny-jar':[(53,84),(118,87)],'millie-bowl':[(37,100),(100,105)]}
for n,(anc,ln) in spec.items():
    a=np.array(Image.open(I+n+'.png').convert('RGBA')); b=bx[n]
    e=manual.get(n) or eyes(a); d=abs(e[1][0]-e[0][0]) if len(e)==2 else None
    print(n,'eyes',[(round(x),round(y)) for x,y in e],'d',d and round(d,1))
    k=(MILLIE_EYES if n.startswith('millie') else PENNY_EYES)/d
    ax=b['x']+(b['w']/2 if anc=='bc' else 0); ay=b['y']+b['h']
    s=scale(a,k)
    if n.startswith('millie'):
        er=(e[1][0]*k,e[1][1]*k); ear=find_ear(s,er); print('  ear',ear)
        if ear is not None: s=restreak(s,er,ear)
    X=ax-(s.shape[1]/2 if anc=='bc' else 0); Y=ay-s.shape[0]
    Image.fromarray(s).save(O+n+'.png'); out[n]=dict(x=round(X,1),y=round(Y,1),w=s.shape[1],h=s.shape[0])
    if ln:
        l=np.array(Image.open(I+ln+'.png').convert('RGBA')); lb=bx[ln]; ls=scale(l,k)
        Image.fromarray(ls).save(O+ln+'.png')
        out[ln]=dict(x=round(ax+(lb['x']-ax)*k,1),y=round(ay+(lb['y']-ay)*k,1),w=ls.shape[1],h=ls.shape[0])
    print('  k',round(k,2),out[n])
import shutil; shutil.copy(I+'jar-lines.png',O+'jar-lines.png'); out['jar-lines']=bx['jar-lines']
json.dump(out,open(O+'boxes.json','w'),indent=1)
