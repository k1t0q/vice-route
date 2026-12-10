"""Only associate images with a matching mission guide, never infer from a contact portrait.
Preserve existing verified frames and identifiers; log every unresolved mission."""
import concurrent.futures, hashlib, io, json, pathlib, re, unicodedata
from urllib.parse import urljoin, urlsplit, unquote
import requests
from bs4 import BeautifulSoup
from PIL import Image
INPUT=json.loads(pathlib.Path('/tmp/vice-mission-media-input.json').read_text())
OUT=pathlib.Path('assets/mission-photos');OUT.mkdir(parents=True,exist_ok=True)
BASE='https://gamemapa.com/ru/gta-6/tools/missions/'
HEAD={'User-Agent':'Mozilla/5.0 (compatible; VICE ROUTE mission preview audit)','Accept':'text/html,image/webp,image/*;q=0.8,*/*;q=0.5'}
def norm(s):
    s=unicodedata.normalize('NFKD',s or '').casefold().replace('’',"'").replace('‘',"'").replace("'",'')
    return ' '.join(re.findall(r'[a-z0-9]+',s))
def slug(s):return norm(s).replace(' ','-')
ALIASES={'m22':['Pick Up Groceries'],'side190':['Dale Mamba'],'side191':['Mansion Thrax'],'side192':['Delivery Day'],'side193':['Collect the Tempesta'],'side195':['Spin On This'],'m133':['Rafa','Rafa’s Kidnapping'],'m145':['Tie Up Loose Ends'],'m147':['Call Valentina Back'],'m157':[], 'mf-felipe-gift':["Collect Felipe's Gift"]}
# These two page/hero pairs were manually checked against the actual guide and image.
MANUAL={'m23':('https://gamemapa.com/ru/gta-6/tools/missions/buy-flowers/','https://media.gamemapa.com/art/gta-6/missions/buy-flowers.webp'),'m120':('https://gamemapa.com/ru/gta-6/tools/missions/bad-driver/','https://media.gamemapa.com/art/gta-6/missions/bad-driver.webp')}
def fetch(url,referer=None,cap=12_000_000):
    hdr=dict(HEAD)
    if referer:hdr['Referer']=referer
    with requests.get(url,headers=hdr,timeout=(6,12),stream=True) as r:
        r.raise_for_status()
        raw=b''
        for part in r.iter_content(65536):
            raw+=part
            if len(raw)>cap:raise ValueError('oversize')
        return raw,r.url
def page(url):
    raw,final=fetch(url,cap=5_000_000)
    return BeautifulSoup(raw,'html.parser'),final
def names(m):return set([norm(m['en']),*(norm(x) for x in ALIASES.get(m['id'],[]))])
def title_ok(text,ns):
    n=norm(text)
    return n in ns or any(n.startswith('gta 6 '+a+' ') or n.startswith('gta vi '+a+' ') or n.startswith(a+' gta 6') for a in ns if a)
def get_image(url,referer):
    raw,final=fetch(url,referer=referer)
    im=Image.open(io.BytesIO(raw));im.load()
    if im.width<400 or im.height<225 or not (1.25<=im.width/im.height<=2.5):raise ValueError('not a landscape preview')
    im=im.convert('RGB');im.thumbnail((1280,720))
    output=io.BytesIO();im.save(output,'WEBP',quality=86,method=4)
    return output.getvalue(),im.size,final
def valid_candidate(img,ns,pg,host):
    alt=norm(img.get('alt',''))
    attrs=[img.get('data-src'),img.get('data-lazy-src'),img.get('src')]
    for attr in attrs:
        if not attr or attr.startswith('data:'):continue
        url=urljoin(pg,attr);parts=urlsplit(url)
        if parts.scheme!='https' or parts.hostname not in host:continue
        path=norm(unquote(parts.path))
        if any(x in path for x in ['placeholder','default image','logo','avatar','icon','sprite','character','contacts','map marker']):continue
        # Exact mission title in alt or exact slug in image filename, rather than arbitrary hero photos.
        file=norm(pathlib.PurePosixPath(unquote(parts.path)).stem)
        exact=any(a and (a in alt or file==a or file.startswith(a+' ')) for a in ns)
        if not exact:continue
        if 'mission' not in path and 'walkthrough' not in path and not alt:continue
        return url
    return None
def lookup(m,index):
    ns=names(m)
    urls=[]
    if m['id'] in MANUAL:
        pg,u=MANUAL[m['id']]
        try:
            raw,size,final=get_image(u,pg)
            return m['id'],raw,size,final,pg,'GameMapa / GTABase'
        except Exception as e: print('manual unavailable',m['id'],str(e)[:160],flush=True)
    for n in ns:
        for link in index.get(n,[]):
            if link not in urls:urls.append(link)
    # URL is a candidate only; the destination heading must match exactly.
    for n in ns:
        u=BASE+n.replace(' ','-')+'/'
        if u not in urls:urls.append(u)
    # Avoid chapter-ambiguous duplicate Pay Abe titles unless chapter is confirmed.
    for u in urls[:5]:
        try:
            soup,pg=page(u)
            if not pg.startswith(BASE):continue
            heading=soup.find('h1')
            if not heading or not title_ok(heading.get_text(' ',strip=True),ns):continue
            if m['id'] in ('m118','m157'):
                chapter=re.search(r'(?:Глава|Chapter)\s*([1-5])',soup.get_text(' ',strip=True),re.I)
                if not chapter or int(chapter.group(1))!=m['ch']:continue
            candidates=[]
            for img in soup.select('img'):
                val=valid_candidate(img,ns,pg,{'media.gamemapa.com','gamemapa.com'})
                if val and val not in candidates:candidates.append(val)
            for url in candidates[:4]:
                try:
                    raw,size,final=get_image(url,pg)
                    return m['id'],raw,size,final,pg,'GameMapa / GTABase'
                except Exception:continue
        except Exception:continue
    return None
index={}
try:
    soup,final=page(BASE)
    for a in soup.select('a[href]'):
        n=norm(a.get_text(' ',strip=True));u=urljoin(final,a['href'])
        if n and u.startswith(BASE) and u!=BASE and '?' not in u:index.setdefault(n,[]).append(u)
    print('Indexed Russian mission guide links:',len(index),flush=True)
except Exception as e:print('Index unavailable:',str(e)[:200],flush=True)
existing=INPUT['existing'];result=dict(existing);report=[];seen_hash={p.get('sha256') for p in existing.values()}
target=[m for m in INPUT['missions'] if not m['image'] or m['kind']=='character']
with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
    jobs={pool.submit(lookup,m,index):m for m in target}
    for future in concurrent.futures.as_completed(jobs):
        m=jobs[future];x=future.result()
        if not x:
            report.append({'id':m['id'],'title':m['title'],'status':'portrait' if m['kind']=='character' else 'missing'});continue
        id,raw,size,url,pg,credit=x;sha=hashlib.sha256(raw).hexdigest()
        if sha in seen_hash:
            report.append({'id':id,'title':m['title'],'status':'duplicate-image-rejected'});continue
        seen_hash.add(sha);dest=OUT/(id+'.webp');dest.write_bytes(raw)
        result[id]={'path':str(dest),'page':pg,'image':url,'credit':credit,'width':size[0],'height':size[1],'sha256':sha}
        report.append({'id':id,'title':m['title'],'status':'mission-image'})
        print('ADDED',id,m['title'],size,pg,flush=True)
result=dict(sorted(result.items()));report.sort(key=lambda x:x['id'])
pathlib.Path('data/mission-media.js').write_text('// Verified mission-photo records; generated by scripts/complete-mission-media.py.\nwindow.VICE_MISSION_MEDIA='+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n'+'''(function(g,media){for(const m of g.missions){const p=media[m.id];if(!p)continue;m.trackerImage=p.path;m.trackerImageKind='mission';m.trackerImageSource=p.page;m.trackerImageCredit=p.credit;}})(window.GUIDE,window.VICE_MISSION_MEDIA);\n''')
pathlib.Path('data/mission-media-report.json').write_text(json.dumps({'total':len(INPUT['missions']),'new':len(result)-len(existing),'verifiedAdded':len(result),'remaining':sum(x['status']!='mission-image' for x in report),'rows':report},ensure_ascii=False,indent=2)+'\n')
print('Mission media:',len(result)-len(existing),'new;',sum(x['status']!='mission-image' for x in report),'unresolved',flush=True)
