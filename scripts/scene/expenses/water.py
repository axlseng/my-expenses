"""v0.10.2: put the v0.9.2 drinking water back into the sharper Expenses background (she preferred it)."""
import numpy as np
from PIL import Image
a=np.array(Image.open('/tmp/bak/exp-v092/expenses-bg.png').convert('RGB')).astype(float)   # v0.9.2 background
b=np.array(Image.open('/tmp/e2/out/exp-bg2.png').convert('RGB')).astype(float)          # v0.10.1 background
H,W=b.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
m=(((xx-1243)/104.)**2+((yy-372)/30.)**2)
w=np.clip((1.15-m)/0.3,0,1)[...,None]
Image.fromarray((w*a+(1-w)*b).astype(np.uint8)).save('/tmp/e2/out/exp-bg3.png')
