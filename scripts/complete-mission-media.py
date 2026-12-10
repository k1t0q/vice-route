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
# Secondary Russian walkthrough indexes, with images attributed to the exact mission.
GRAND='https://grandsix.gg/ru/walkthrough/'
PARA='https://paradrew.com/ru/gta-6/walkthrough/'
TOWN='https://gtatown.com/ru/track/missions/'
ALIASES.update({'side165':['Maritime Disputes'],'side168':['Skunk Apeology 101'],'side170':['Advanced Skunk Apeonomics'],'side185':["Yasmani's Payday Loans Jobs"],'side202':['Passing the Torch'],'side203':['Backseat Pilot'],'side204':["Pete's Deliveries: Southpoint Airfield"],'side205':["Pete's Deliveries: Avery Allen & Co."],'side212':['Dodo, Rise!'],'side201':['The AudaCity'],'m133':['Rafa',"Rafa's Kidnapping"]})
SECONDARY={}
def load_secondary():
    for url,credit in [(GRAND,'GrandSix'),(PARA,'Paradrew')]:
        try:
            soup,pg=page(url)
            count=0
            if url==PARA:print('Paradrew sample image metadata:',[(i.get('alt','')[:80],(i.get('data-src') or i.get('src') or '')[:180],i.parent.name) for i in soup.select('img[alt]') if i.get('alt')][:12],flush=True)
            for img in soup.select('img[alt]'):
                alt=img.get('alt','').strip()
                title=re.split(r'\s+[—–]\s+',alt,maxsplit=1)[0].strip()
                if not title:continue
                if url==GRAND and not ('скриншот из игры' in alt.casefold() or 'сцена из игры' in alt.casefold()):continue
                # On Paradrew require a nearby mission heading that confirms this exact alt.
                if url==PARA:
                    node=img.parent;ok=False
                    for _ in range(5):
                        if node is None:break
                        heads=node.select('h2,h3,h4')
                        if len(heads)==1 and heads[0].get_text(' ',strip=True)==title:ok=True;break
                        if len(heads)>1:break
                        node=node.parent
                    # The site sometimes renders a card title as a sibling or a nested link.
                    # Exact image alt and exact title in the nearby card are sufficient.
                    if not ok:
                        node=img.parent
                        for _ in range(5):
                            if node is None:break
                            if any(norm(title)==norm(x.get_text(' ',strip=True)) for x in node.select('h2,h3,h4,a,button,strong') if x.get_text(' ',strip=True)):ok=True;break
                            if len(node.select('img'))>3:break
                            node=node.parent
                    if not ok:continue
                src=img.get('data-src') or img.get('data-lazy-src') or img.get('src') or ''
                if not src or src.startswith('data:'):continue
                u=urljoin(pg,src);parts=urlsplit(u)
                if parts.scheme!='https' or any(x in u.lower() for x in ('placeholder','default','logo','avatar','sprite','/characters/','/contacts/')):continue
                if url==GRAND and (parts.hostname!='grandsix.gg' or '/images/missions/' not in parts.path):continue
                if url==PARA and parts.hostname not in ('paradrew.com','www.paradrew.com','cdn.paradrew.com','images.paradrew.com','static.metaforge.app'):continue
                if not norm(title) and not title:continue
                SECONDARY.setdefault(norm(title),[]).append((u,pg,credit,title));count+=1
            print('Indexed',credit,count,'exact mission-labelled photos',flush=True)
        except Exception as e:print('Secondary index unavailable',credit,str(e)[:160],flush=True)

# These two page/hero pairs were manually checked against the actual guide and image.
MANUAL={'m23':('https://gamemapa.com/ru/gta-6/tools/missions/buy-flowers/','https://media.gamemapa.com/art/gta-6/missions/buy-flowers.webp'),'m120':('https://gamemapa.com/ru/gta-6/tools/missions/bad-driver/','https://media.gamemapa.com/art/gta-6/missions/bad-driver.webp')}
 # Final hand-checked image/page pairs. Phone tasks use actual in-game UI, never invented frames.
MANUAL_MORE={
  "m118": [
    "https://www.watchpreviously.com/news/gta-6-walkthrough/pay-abes-fee/",
    "https://www.watchpreviously.com/news/gta-6-walkthrough/assets/pay-abes-fee-request.jpg",
    "Previously / GTA6Heists · платёж главы 4"
  ],
  "m157": [
    "https://allthings.how/gta-6-pay-abes-fee/",
    "https://static.allthings.how/wp-content/uploads/2026/12/03-d145s-abe-amount-buck-em.webp",
    "All Things How · платёж главы 5"
  ],
  "m122": [
    "https://metaforge.app/gta-6/gta-6-photo-shoot-walkthrough",
    "https://static.metaforge.app/posts/gta-6/img-1795756966264-owo3u0",
    "MetaForge · получение подарка"
  ],
  "mf-felipe-gift": [
    "https://metaforge.app/gta-6/gta-6-bad-driver-find-felipe-walkthrough",
    "https://static.metaforge.app/posts/gta-6/img-1795756849912-ealqbt",
    "MetaForge · получение подарка"
  ],
  "m128": [
    "https://clutchbase.app/gta6/guides/gta-6-call-nate",
    "https://clutchbase.app/images/gta6/guides/gta-6-call-nate/reminders-nate-call.webp",
    "Clutchbase / Sirloin · экран звонка"
  ],
  "m131": [
    "https://clutchbase.app/gta6/guides/gta-6-call-nate",
    "https://clutchbase.app/images/gta6/guides/gta-6-call-nate/nate-rings.webp",
    "Clutchbase / Sirloin · звонок Нейта"
  ],
  "m133": [
    "https://allthings.how/gta-6-chapter-4-missions-list/",
    "https://static.allthings.how/wp-content/uploads/2026/12/16-rafas-kidnapping-card.webp",
    "All Things How · экран задания"
  ],
  "m142": [
    "https://clutchbase.app/gta6/guides/gta-6-heist-plans-in-place",
    "https://clutchbase.app/images/gta6/guides/gta-6-heist-plans-in-place/story-tab-heist-plans-in-place.webp",
    "Clutchbase / Trophygamers · экран задания"
  ],
  "m147": [
    "https://clutchbase.app/gta6/guides/gta-6-call-valentina-back",
    "https://clutchbase.app/images/gta6/guides/gta-6-call-valentina-back/dialing-valentina.webp",
    "Clutchbase / Sirloin · звонок Валентине"
  ],
  "m94": [
    "https://allthings.how/gta-6-chapter-3-missions-list/",
    "https://static.allthings.how/wp-content/uploads/2026/11/01-story-list-rauls-next-job.webp",
    "All Things How · экран задания"
  ],
  "side164": [
    "https://heistatlas.com/ru/database/missions/check-in-with-kenton/",
    "https://heistatlas.com/_astro/check-in-with-kenton.CSfczHcd_ZSJVvD.webp",
    "HeistAtlas / xMari"
  ],
  "side175": [
    "https://howtovideogame.com/gta-6-bret-target-decks/",
    "https://howtovideogame.com/wp-content/uploads/2026/11/gta-6-bret-target-decks-capture-1.webp",
    "How To Video Game · экран охотничьего задания"
  ],
  "side180": [
    "https://gamemapa.com/ru/gta-6/tools/strangers/pay-the-cellerica-fee/",
    "https://media.gamemapa.com/art/gta-6/strangers/pay-the-cellerica-fee.webp",
    "GameMapa / GTABase"
  ],
  "side187": [
    "https://heistatlas.com/ru/database/missions/yasmanis-bank-jobs/",
    "https://heistatlas.com/_astro/yasmanis-bank-jobs.DMi8-3xB_Z7FyAj.webp",
    "HeistAtlas / LunarGaming · пример банковского задания"
  ]
}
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
def lookup_town(m,ns):
    slugs=[n.replace(' ','-') for n in ns]
    if m['id']=='m118':slugs=['pay-abes-fee-chapter-4','pay-abes-fee']
    if m['id']=='m157':slugs=['pay-abes-fee-chapter-5']
    for sl in slugs:
        try:
            soup,pg=page(TOWN+sl)
            if not pg.startswith(TOWN):continue
            heading=soup.find('h1')
            if not heading or not title_ok(heading.get_text(' ',strip=True),ns):continue
            if m['id'] in ('m118','m157'):
                chapter='Глава '+str(m['ch'])
                if chapter not in soup.get_text(' ',strip=True):continue
            for img in soup.select('img[alt]'):
                alt=norm(img.get('alt',''))
                # GTA Town screenshots are explicitly named and attributed to their footage.
                if not any(a and alt.startswith(a+' ') for a in ns):continue
                rawurl=img.get('data-src') or img.get('data-lazy-src') or img.get('src') or ''
                url=urljoin(pg,rawurl);parts=urlsplit(url)
                if parts.scheme!='https' or parts.hostname!='gtatown.com' or '/img/frames/missions/' not in parts.path:continue
                try:
                    raw,size,final=get_image(url,pg)
                    return m['id'],raw,size,final,pg,'GTA Town · игровой кадр'
                except Exception:continue
        except Exception:continue
    return None

def lookup(m,index):
    ns=names(m)
    urls=[]
    if m['id'] in MANUAL_MORE:
        pg,u,credit=MANUAL_MORE[m['id']]
        try:
            raw,size,final=get_image(u,pg)
            return m['id'],raw,size,final,pg,credit
        except Exception as e: print('manual exact image unavailable',m['id'],str(e)[:160],flush=True)
    if m['id'] in MANUAL:
        pg,u=MANUAL[m['id']]
        try:
            raw,size,final=get_image(u,pg)
            return m['id'],raw,size,final,pg,'GameMapa / GTABase'
        except Exception as e: print('manual unavailable',m['id'],str(e)[:160],flush=True)
    # For same-title errands in different chapters, a list image is not enough.
    if m['id'] not in ('m118','m157'):
        entries=[]
        for n in ns:entries.extend(SECONDARY.get(n,[]))
        # Russian-localized exact title may not have Latin letters; compare actual Unicode alt too.
        if m['title']:
            entries.extend(e for vals in SECONDARY.values() for e in vals if e[3].casefold()==m['title'].casefold())
        for u,pg,credit,title in entries:
            try:
                raw,size,final=get_image(u,pg)
                return m['id'],raw,size,final,pg,credit
            except Exception:continue
    town=lookup_town(m,ns)
    if town:return town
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
load_secondary()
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
