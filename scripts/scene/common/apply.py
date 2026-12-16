"""Repaint Millie's streak from her real photos on every drawn Millie (wheel Millie is side-on and already ear-to-eye)."""
import sys; sys.path.insert(0,'/tmp/st')
import numpy as np; from PIL import Image; from streak2 import remove_old, paint_ear, masks, anchors, paint_ends
from streak import find_ear
P='/home/user/my-expenses/public/scene/'
EYES={'home/millie-coin':((38,55),(98,56)),'home/millie-peek':((49,53),(97,53)),
 'expenses/millie-bath':((45,78),(108,85)),'expenses/millie-jar':((48,77),(110,78)),'expenses/millie-bowl':((33,95),(97,98)),
 'log/millie-plants':((48,73),(109,79)),'log/millie-bowl':((65,80),(125,85)),'log/millie-cork':((48,69),(108,71)),
 'settings/millie-burrow':((158,72),(200,69))}
ENDS={'settings/millie-burrow':((172,32),(206,68))}
outs=[]
for f,(l,r) in EYES.items():
    a=np.array(Image.open('/tmp/st/orig/'+f.replace('/','-')+'.png').convert('RGBA'))
    c=remove_old(a,l,r)
    st,en=ENDS.get(f) or anchors(c,r); print(f,'start',[round(v) for v in st],'end',[round(v) for v in en])
    b=paint_ends(c,l,r,st,en); b[...,3]=a[...,3]
    Image.fromarray(b).save(P+f+'.png'); outs.append((a,b))
H=sum(max(a.shape[0],1) for a,b in outs)+10*len(outs); W=max(a.shape[1] for a,b in outs)*2+20
c=Image.new('RGBA',(W,H),(40,120,200,255)); y=0
for a,b in outs:
    c.alpha_composite(Image.fromarray(a),(0,y)); c.alpha_composite(Image.fromarray(b),(a.shape[1]+20,y)); y+=a.shape[0]+10
c.save('/tmp/st/review.png'); print(c.size)
