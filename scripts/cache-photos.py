import hashlib,json,pathlib,urllib.request,concurrent.futures,io
from PIL import Image
root=pathlib.Path('assets/photos')
root.mkdir(parents=True,exist_ok=True)
manifest=pathlib.Path('data/photo-cache.js')
old={}
if manifest.exists():
    raw=manifest.read_text()
    try: old=json.loads(raw.removeprefix('window.VICE_PHOTOS=').rstrip(';\n'))
    except ValueError: pass
def download(pair):
    url,source=pair
    dest=root/(hashlib.sha256(url.encode()).hexdigest()[:32]+'.webp')
    if dest.exists(): return url,str(dest)
    for referer in (source,None):
        headers={'User-Agent':'Mozilla/5.0','Accept':'image/webp,image/avif,image/*,*/*;q=0.8'}
        if referer: headers['Referer']=referer
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=15) as r:
                raw=r.read(20*1024*1024+1)
            if len(raw)>20*1024*1024: continue
            im=Image.open(io.BytesIO(raw))
            im.load()
            if min(im.size)<32: continue
            im.thumbnail((1600,1600))
            im.convert('RGB').save(dest,'WEBP',quality=88)
            return url,str(dest)
        except Exception: pass
    print('Unavailable:',url,flush=True)
    return url,None
pairs=json.loads(pathlib.Path('/tmp/vice-photo-urls.json').read_text())
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
    for url,path in pool.map(download,pairs):
        if path: old[url]=path
old={k:v for k,v in old.items() if pathlib.Path(v).is_file()}
manifest.write_text('window.VICE_PHOTOS='+json.dumps(old,ensure_ascii=False,separators=(',',':'))+';\n')
print('Cached',len(old),'of',len(pairs),'photos')
