"""Her idle forage plants (None cell) cut from the x4 sheet."""
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
S4=np.array(Image.open('/tmp/up/log-sheet-x4.png').convert('RGB'))
def cut(box):
    x0,y0,x1,y1=[v*4 for v in box]; c=S4[y0:y1,x0:x1].astype(int)
    L=c.mean(2); sat=c.max(2)-c.min(2)
    bgc=np.median(np.concatenate([c[:8].reshape(-1,3),c[-8:].reshape(-1,3)]),0)
    dist=np.abs(c-bgc).max(2)
    near=(dist<22)
    lab,n=ndi.label(near)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    bg=np.isin(lab,list(border))
    m=~bg
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8))>0
    lab,n=ndi.label(m); sz=ndi.sum(m,lab,range(1,n+1))
    keep=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>400])
    holes=ndi.binary_fill_holes(keep)&~keep
    hl,hn=ndi.label(holes); hs=ndi.sum(holes,hl,range(1,hn+1))
    keep|=np.isin(hl,[i+1 for i,s in enumerate(hs) if s<150])
    ring=(cv2.dilate(keep.astype(np.uint8),np.ones((7,7),np.uint8))>0)&~keep
    keep|=ring
    return c.astype(np.uint8),keep
if __name__=='__main__':
    c,m=cut((822,276,992,406))
    np.save('/tmp/l2/s/plants-rgb.npy',c); np.save('/tmp/l2/s/plants-m.npy',m)
    v=c.copy(); v[~m]=(0,160,0)
    Image.fromarray(v).resize((c.shape[1]//2,c.shape[0]//2)).save('/tmp/shots/l2-plants-cut.png')
    print(c.shape)
