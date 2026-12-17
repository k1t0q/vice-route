from PIL import Image,ImageStat
from pathlib import Path
import numpy as np, json, hashlib, io
Image.MAX_IMAGE_PIXELS=None
src=Image.open('/tmp/vr-aerial-full.jpg').convert('RGB')
assert src.size==(14336,16384),src.size
p=Path('assets/map-aerial')
meta=json.loads((p/'source.json').read_text())
M=np.array(meta['calibration'])
inv=np.linalg.inv(M)
ocean=tuple(meta['ocean'])
# 192 pixels per tile at level 7 gives 24,576 pixels across the
# atlas: near the source's native projected resolution (~21,843),
# versus 16,384 previously. No synthesized detail.
n=128; side=192; size=n*side
index={};unique={}
def write_tile(out,key,data):
    digest=hashlib.sha256(data).digest()
    entry=unique.get(digest)
    if entry is None:
        entry=[out.tell(),len(data)];out.write(data);unique[digest]=entry
    index[key]=entry
def patch(x,y):
    a=inv.copy();scale=1536/size
    a[:2,:2]*=scale
    a[:2,2]+=inv[:2,:2]@np.array([x*side*scale,y*side*scale])
    a[:2,:]*=src.height/1536
    return src.transform((side,side),Image.Transform.AFFINE,tuple(a[:2].ravel()),Image.Resampling.BICUBIC,fillcolor=ocean)
def encode(im):
    b=io.BytesIO();im.save(b,format='WEBP',quality=93,method=4);return b.getvalue()
with (p/'tiles-v2.bin').open('wb') as out:
    oldindex=json.loads((p/'tiles-v1.json').read_text())
    with (p/'tiles-v1.bin').open('rb') as old:
        for key,(offset,length) in oldindex.items():
            old.seek(offset);write_tile(out,key,old.read(length))
    for y in range(n):
        for x in range(n):
            im=patch(x,y)
            write_tile(out,f'7-{x}-{y}',encode(im))
        if y%16==0:print('HD_ROW',y,flush=True)
assert len(index)==21845,len(index)
assert (p/'tiles-v2.bin').stat().st_size<95_000_000,'GitHub file size limit'
(p/'tiles-v2.json').write_text(json.dumps(index,separators=(',',':')))
meta.update({'max_native_zoom':7,'high_detail_tile_pixels':side,'high_detail_atlas_pixels':size,'source_resolution_m_per_pixel':1.5,'pack_version':2})
(p/'source.json').write_text(json.dumps(meta,indent=2))
# Compare actual fine tile with the former level-6 crop enlarged to the same size.
x,y=46,70
with Image.open(p/f'6-{x//2}-{y//2}.webp') as im:
    old=im.crop(((x%2)*128,(y%2)*128,(x%2+1)*128,(y%2+1)*128)).resize((384,384),Image.Resampling.BICUBIC)
new=patch(x,y).resize((384,384),Image.Resampling.BICUBIC)
preview=Image.new('RGB',(768,384));preview.paste(old,(0,0));preview.paste(new,(384,0));preview.save('/tmp/aerial-hd-comparison.png')
print('HD_PACK',len(index),len(unique),(p/'tiles-v2.bin').stat().st_size,flush=True)
