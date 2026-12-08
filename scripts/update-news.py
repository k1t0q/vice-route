import datetime, json, pathlib, re
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup
P=pathlib.Path('data/news.js')
old=json.loads(P.read_text().removeprefix('window.VICE_NEWS=').strip().rstrip(';'))
patches={x['id']:x for x in old['patches']}
base='https://support.rockstargames.com'
session=requests.Session()
session.headers['User-Agent']='Mozilla/5.0 (compatible; ViceRoutePatchTracker/1.1)'
date_re=r'([A-Za-z]+ \d{1,2}, \d{4})'
def get(url):
    r=session.get(url,timeout=(12,35));r.raise_for_status()
    return BeautifulSoup(r.text,'html.parser')
def date_iso(value):
    return datetime.datetime.strptime(value,'%B %d, %Y').date().isoformat()
def translate(text):
    try:
        r=session.get('https://translate.googleapis.com/translate_a/single',params={'client':'gtx','sl':'en','tl':'ru','dt':'t','q':text},timeout=12);r.raise_for_status()
        return ''.join(x[0] for x in r.json()[0] if x and x[0])
    except Exception: return None
def save(d):
    P.write_text('window.VICE_NEWS='+json.dumps(d,ensure_ascii=False,indent=2)+';\n')
def article_blocks(page,title,default_date):
    heading=next(h for h in page.select('h1,h2,h3') if h.get_text(' ',strip=True)==title)
    node=heading
    while node.parent and not (node.find('li') and 'Last Updated' in node.get_text(' ',strip=True)):
        node=node.parent
    if node.name in ('html','body','[document]'): raise ValueError('Article body not isolated')
    blocks={}
    current_date=default_date
    section='Основные изменения'
    for el in node.find_all(['p','h2','h3','h4','strong','li']):
        if el.find_parent('li') or el.find_parent('nav') or (el.name=='strong' and el.find_parent(['p','h2','h3','h4'])): continue
        val=el.get_text(' ',strip=True)
        if not val or val==title: continue
        dated=re.fullmatch(r'\[?'+date_re+r'\]?',val)
        if dated:
            current_date=date_iso(dated.group(1));section='Основные изменения';continue
        if el.name=='li' and len(val)>=12:
            blocks.setdefault(current_date,{}).setdefault(section,[]).append(val)
        elif re.search(r'(fixes|improvements|new content|gameplay|general|miscellaneous|vehicles|stability|performance)\s*:?$',val,re.I) and len(val)<100:
            section=val
    return blocks
try:
    home=get(base+'/VI')
    links={}
    for a in home.select('a[href]'):
        url=urljoin(base,a['href']);slug=urlparse(url).path
        if urlparse(url).hostname!='support.rockstargames.com': continue
        if re.search(r'/articles/[^/]+/.*(?:gtavi-title-update|grand-theft-auto-vi-title-update|grand-theft-auto-vi-launch-updates|gta-vi-title-update)',slug,re.I):
            links[slug.split('/')[2]]=base+slug
    if not links: raise RuntimeError('No official patch links found')
    for article_id,url in links.items():
        page=get(url)
        text=page.get_text(' ',strip=True)
        date_match=re.search(r'Last Updated:\s*'+date_re,text)
        if not date_match: raise ValueError('Missing official date')
        article_date=date_iso(date_match.group(1))
        title=next((h.get_text(' ',strip=True) for h in page.select('h1,h2,h3') if re.search(r'(Title Update|Launch Updates)',h.get_text(),re.I)),None)
        if not title: raise ValueError('Missing article heading')
        blocks=article_blocks(page,title,article_date)
        if not blocks: raise ValueError('No changes extracted')
        ver=re.search(r'Title Update\s+([\d.]+)',title,re.I)
        for date,block in blocks.items():
            existing=next((p for p in patches.values() if p['date']==date and (p['id']==article_id or p['id'].startswith(article_id+'-'))),None)
            if existing: continue
            id=article_id if article_id not in patches and date==article_date else article_id+'-'+date
            sections=[];english=False
            for heading,items in block.items():
                heading_ru=heading if heading=='Основные изменения' else translate(heading)
                if not heading_ru: english=True
                translated=[]
                for val in items:
                    out=translate(val)
                    if not out: english=True
                    translated.append(out or val)
                sections.append({'title':heading_ru or heading,'items':translated})
            patches[id]={'id':id,'date':date,'title':('Исправления от '+datetime.date.fromisoformat(date).strftime('%d.%m.%Y')) if date!=article_date else ('Обновление '+ver.group(1) if ver else (translate(title) or title)),'version':'PS5 / Xbox Series X|S','url':url,'summary':'Официальные изменения Rockstar Games.','language':'en' if english else 'machine','sections':sections}
    now=datetime.datetime.now(datetime.timezone.utc)
    save({'checked':now.date().isoformat(),'attempted':now.isoformat(),'status':'ok','patches':sorted(patches.values(),key=lambda p:(p['date'],p['id']),reverse=True)})
    print('Official patches and dated blocks:',len(patches))
except Exception as e:
    old['attempted']=datetime.datetime.now(datetime.timezone.utc).isoformat()
    old['status']='error'
    old['error']='Не удалось получить или разобрать официальные патчноуты. Последняя успешная проверка сохранена.'
    save(old)
    print('Official feed check failed; preserving existing entries:',repr(e))
