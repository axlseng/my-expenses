"""Move the poodle picture frame down on the Home wall (out of iOS's status-bar blur).
Reads out/home-bg.png (the original clean background), writes out/home-bg-moved.png."""
import numpy as np, cv2, sys
from PIL import Image
SHIFT = int(sys.argv[1]) if len(sys.argv) > 1 else 80
a = np.array(Image.open('/tmp/h2/out/home-bg.png').convert('RGB')).astype(np.float32)
FX0, FX1, FY0, FY1 = 1090, 1279, 26, 167          # frame incl. its shadow
frame = a[FY0:FY1, FX0:FX1].copy()
# wall fill for the whole column band: vertical planks, so reuse the clean rows under the frame
RX0, RX1, RY0, RY1 = 1084, 1285, 0, FY1 + SHIFT + 12
src = a[178:276, RX0:RX1]                           # clean wall rows
reps = int(np.ceil((RY1 - RY0) / (2 * len(src)))) + 1
tile = np.concatenate([src, src[::-1]] * reps, 0)[: RY1 - RY0]
# brightness profile from clean columns either side (light falls from the lamp on the left)
left = a[RY0:RY1, 1062:1084].mean(1); right = a[RY0:RY1, 1286:1300].mean(1)
xs = np.linspace(0, 1, RX1 - RX0)[None, :, None]
prof = (1 - xs) * left[:, None, :] + xs * right[:, None, :]
base = src.mean(0, keepdims=True)                   # per-column plank colour
prof_c = prof - ((1 - xs) * a[178:276, 1062:1084].mean((0, 1)) + xs * a[178:276, 1286:1300].mean((0, 1)))
wall = tile + prof_c
# only replace where the frame was (plus a soft edge); elsewhere the original wall stays
out = a.copy()
m = np.zeros(a.shape[:2], np.float32); m[FY0 - 2:FY1 + 3, FX0 - 3:FX1 + 3] = 1
m = cv2.GaussianBlur(m, (0, 0), 2.0)[..., None]
region = out[RY0:RY1, RX0:RX1]
out[RY0:RY1, RX0:RX1] = m[RY0:RY1, RX0:RX1] * wall + (1 - m[RY0:RY1, RX0:RX1]) * region
# put the frame back, lower; feather its outer 3px into the wall
fm = np.zeros(frame.shape[:2], np.float32); fm[3:-3, 3:-3] = 1; fm = cv2.GaussianBlur(fm, (0, 0), 1.2)[..., None]
y0 = FY0 + SHIFT
out[y0:y0 + frame.shape[0], FX0:FX1] = fm * frame + (1 - fm) * out[y0:y0 + frame.shape[0], FX0:FX1]
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save('/tmp/h2/out/home-bg-moved.png')
print('frame now y', y0, y0 + frame.shape[0])
