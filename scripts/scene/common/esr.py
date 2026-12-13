"""Real-ESRGAN x4 (anime model) on CPU through ncnn. usage: esr.py in.png out.png [model]"""
import sys, numpy as np, ncnn
from PIL import Image
inp,out=sys.argv[1],sys.argv[2]; model=sys.argv[3] if len(sys.argv)>3 else 'realesrgan-x4plus-anime'
net=ncnn.Net(); net.opt.use_vulkan_compute=False; net.opt.num_threads=8
net.load_param(f'/tmp/esr/r/models/{model}.param'); net.load_model(f'/tmp/esr/r/models/{model}.bin')
im=np.array(Image.open(inp).convert('RGB')); H,W=im.shape[:2]
T=128; P=12; S=4
res=np.zeros((H*S,W*S,3),np.float32)
for y0 in range(0,H,T):
  for x0 in range(0,W,T):
    ya,yb=max(0,y0-P),min(H,y0+T+P); xa,xb=max(0,x0-P),min(W,x0+T+P)
    tile=np.ascontiguousarray(im[ya:yb,xa:xb])
    m=ncnn.Mat.from_pixels(tile,ncnn.Mat.PixelType.PIXEL_RGB,tile.shape[1],tile.shape[0])
    m.substract_mean_normalize([],[1/255.,1/255.,1/255.])
    ex=net.create_extractor(); ex.input('data',m); _,o=ex.extract('output')
    o=np.array(o).transpose(1,2,0)*255
    oy,ox=(y0-ya)*S,(x0-xa)*S; h,w=min(T,H-y0)*S,min(T,W-x0)*S
    res[y0*S:y0*S+h,x0*S:x0*S+w]=o[oy:oy+h,ox:ox+w]
Image.fromarray(np.clip(res,0,255).round().astype(np.uint8)).save(out)
