"""Download the attributed watch reference renders; preserve original map photos and IDs."""
import json, pathlib, re, urllib.request, io
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[1]
ref = json.loads((ROOT / 'data/watch-localization.json').read_text())
assert len(ref['models']) == 34
catalog = ROOT / 'data/catalog.js'
raw = catalog.read_text()
prefix = 'window.VICE_CATALOG='
start = raw.index(prefix) + len(prefix)
end = raw.index(';\n', start)
data = json.loads(raw[start:end])
rows = {r['id']: r for r in data['rows']}
assert len(rows) == len(data['rows'])
assert all(k in rows and rows[k]['catalogGroup'] == 'Часы' for k in ref['entries'])
for name, model in ref['models'].items():
    assert re.fullmatch(r'https://cdn\.gtafits\.com/gta6/items/renders-v2/256/[a-f0-9]{8}\.webp', model['url'])
    assert re.fullmatch(r'assets/catalog/watches/[a-f0-9]{8}\.webp', model['path'])
    dest = ROOT / model['path']
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        req = urllib.request.Request(model['url'], headers={'User-Agent':'Mozilla/5.0','Referer':model['source']})
        with urllib.request.urlopen(req, timeout=25) as response:
            payload = response.read(2_000_001)
        assert len(payload) <= 2_000_000
        with Image.open(io.BytesIO(payload)) as im:
            im.load()
            assert im.format == 'WEBP' and min(im.size) >= 128
        dest.write_bytes(payload)
    with Image.open(dest) as im:
        im.verify()
for id, names in ref['entries'].items():
    r = rows[id]
    model = ref['models'][names['nameRu']]
    r.update(names, nameLocalizationSource=model['source'], modelImage=model['path'], modelImageSource=model['source'])
for a,b in ref['aliases'].items():
    assert a in rows and b in rows
    assert rows[a]['nameRu'] == rows[b]['nameRu']
    assert data['aliases'].get(a,b) == b
    data['aliases'][a] = b
suffix = raw[end:]
anchor = "if(r.source)f.source=r.source;"
addition = "if(r.modelImage){f.photos=[{url:r.modelImage,source:r.modelImageSource,alt:r.nameRu||r.name,caption:'Внешний вид модели · GTA Fits'},...(f.photos||[]).filter(p=>p.url!==r.modelImage)];f.photoStatus='ready'}"
assert suffix.count(anchor) == 1
if addition not in suffix:
    suffix = suffix.replace(anchor, addition+anchor)
catalog.write_text(raw[:start]+json.dumps(data,ensure_ascii=False,separators=(',',':'))+suffix)
print('Verified', len(ref['models']), 'reference renders for',len(ref['entries']),'existing records')
