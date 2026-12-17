from PIL import Image
from pathlib import Path
import numpy as np, json, math
Image.MAX_IMAGE_PIXELS=None
src=Image.open('/tmp/vr-aerial-full.jpg').convert('RGB')
assert src.size==(14336,16384),src.size
# Calibration against the existing 4096-square atlas: 118 RANSAC inliers.
M=np.array([[.7500740962216168,.00025359270363897924,95.6663834673206],[-.00025359270363897924,.7500740962216168,143.9197147203186],[0,0,1]])
inv=np.linalg.inv(M)
ocean=src.getpixel((0,0))
out=Path('assets/map-aerial');out.mkdir(exist_ok=True)
def patch(size,x,y,w,h):
    scale=1536/size
    a=inv.copy()
    a[:2,:2]*=scale
    a[:2,2]+=inv[:2,:2]@np.array([x*scale,y*scale])
    a[:2,:]*=src.height/1536
    return src.transform((w,h),Image.Transform.AFFINE,tuple(a[:2].ravel()),Image.Resampling.BICUBIC,fillcolor=ocean)
patch(1024,0,0,1024,1024).save(out/'overview.webp',quality=84,method=4)
for z in range(7):
    n=2**z; size=256*n
    for y in range(n):
        for x in range(n):
            im=patch(size,x*256,y*256,256,256)
            im.save(out/f'{z}-{x}-{y}.webp',quality=82,method=3)
    print('zoom',z,'tiles',n*n,flush=True)
(out/'source.json').write_text(json.dumps({'source':'https://leonidapedia.wiki/downloads/maps','image':'https://leonidapedia.wiki/media/map-aerial/poster/leonida-aerial-1.5m.jpg','calibration':M.tolist(),'inliers':118,'median_error_1536px':.3559183776,'max_error_1536px':2.9121210575,'ocean':ocean,'max_native_zoom':6},indent=2))
print('AERIAL_READY',sum(p.stat().st_size for p in out.glob('*.webp')),flush=True)
