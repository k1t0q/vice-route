"""Generate mobile map tiles from the existing licensed local HD tiles."""
from collections import defaultdict
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
src=ROOT/'assets/map-hd';out=ROOT/'assets/map-medium';out.mkdir(exist_ok=True)
groups=defaultdict(list)
for p in sorted(src.glob('5-*.webp')):
    _,x,y=p.stem.split('-');x,y=int(x),int(y);groups[x//4,y//4].append((x,y,p))
overview=Image.open(ROOT/'assets/map/overview.webp').convert('RGB')
for (gx,gy), items in sorted(groups.items()):
    x,y=gx*512,gy*512
    tile=overview.crop((x,y,x+512,y+512)).resize((1024,1024),Image.Resampling.LANCZOS)
    for tx,ty,p in items:
        with Image.open(p) as im: tile.paste(im.convert('RGB').resize((256,256),Image.Resampling.LANCZOS),((tx%4)*256,(ty%4)*256))
    tile.save(out/f'3-{gx}-{gy}.webp',quality=91,method=4)
print(f'{len(groups)} medium tiles, {sum(p.stat().st_size for p in out.glob("*.webp")):,} encoded bytes')
