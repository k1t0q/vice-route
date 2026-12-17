from pathlib import Path
from PIL import Image
import json
p=Path('assets/map-aerial')
# One packed download replaces 5,461 individual network requests.
index={}
with (p/'tiles-v1.bin').open('wb') as out:
    for f in sorted(p.glob('[0-6]-*-*.webp')):
        data=f.read_bytes()
        index[f.stem]=[out.tell(),len(data)]
        out.write(data)
assert len(index)==5461,len(index)
(p/'tiles-v1.json').write_text(json.dumps(index,separators=(',',':')))
# A single continuous full map is visible even before fine tiles decode.
image=Image.new('RGB',(4096,4096))
for y in range(16):
    for x in range(16):
        with Image.open(p/f'4-{x}-{y}.webp') as t:
            image.paste(t,(x*256,y*256))
image.save(p/'overview-full-v1.webp',quality=84,method=4)
print('AERIAL_PACK', (p/'tiles-v1.bin').stat().st_size, (p/'overview-full-v1.webp').stat().st_size)
