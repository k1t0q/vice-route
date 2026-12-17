"""Import source-attributed rare car images and preserve existing location photos."""
import concurrent.futures, hashlib, io, json, pathlib, re, urllib.request
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[1]
ref = json.loads((ROOT/'data/vehicle-photo-supplement.json').read_text())
records = ref['records']
assert len({r['path'] for r in records}) == len(records)
assert len({id for r in records for id in r['ids']}) == sum(len(r['ids']) for r in records)
def download(r):
    assert re.fullmatch(r'https://steam-pixel\.com/wp-content/themes/astra-child/assets/gta6map/lp/rare/\d+\.webp', r['image'])
    assert re.fullmatch(r'assets/vehicles/steam-pixel-\d+\.webp', r['path'])
    dest = ROOT/r['path']
    dest.parent.mkdir(parents=True,exist_ok=True)
    if not dest.exists():
        req = urllib.request.Request(r['image'],headers={'User-Agent':'Mozilla/5.0','Referer':ref['source']})
        with urllib.request.urlopen(req,timeout=25) as response:
            raw = response.read(8_000_001)
        assert len(raw) <= 8_000_000
        with Image.open(io.BytesIO(raw)) as im:
            im.load()
            assert min(im.size)>=100
            im.thumbnail((1200,900))
            im.convert('RGB').save(dest,'WEBP',quality=88)
    with Image.open(dest) as im:
        im.verify()
    return r
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    results=list(pool.map(download, records))
mapping={id:{'name':r['name'],'image':r['path'],'source':r['source'],'original':r['image']} for r in results for id in r['ids']}
out=ROOT/'data/vehicle-photo-supplement.js'
out.write_text('/* Source-attributed model photos; no progress IDs or map positions changed. */\nwindow.VICE_VEHICLE_PHOTO_SUPPLEMENT='+json.dumps(mapping,ensure_ascii=False,separators=(',',':'))+';\n'+"""(function(g,media){for(const f of g.finds){const m=media[f.id];if(!m||!f.catalogActive)continue;const prior=f.photos||[];f.photos=[{url:m.image,source:m.source,alt:f.name,caption:'Фото этой версии автомобиля · STEAM-PIXEL'},...prior.filter(p=>p.url!==m.image)];f.photoKind='item';f.photoStatus='ready';f.vehiclePhotoScope='variant';}})(window.GUIDE,window.VICE_VEHICLE_PHOTO_SUPPLEMENT);\n""")
print('Downloaded',len(results),'model images for',len(mapping),'catalogue records')
