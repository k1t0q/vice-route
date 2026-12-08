import json,re,datetime,pathlib,time
from urllib.parse import urljoin,urlparse
import requests
from bs4 import BeautifulSoup
P=pathlib.Path('data/news.js')
old=json.loads(P.read_text().removeprefix('window.VICE_NEWS=').strip().rstrip(';'))
patches={x['id']:x for x in old['patches']}
base='https://support.rockstargames.com'
session=requests.Session()
session.headers['User-Agent']='Mozilla/5.0 (compatible; ViceRoutePatchTracker/1.0)'
def get(url):
    r=session.get(url,timeout=30);r.raise_for_status();return BeautifulSoup(r.text,'html.parser')
def translate(text):
    try:
        r=session.get('https://translate.googleapis.com/translate_a/single',params={'client':'gtx','sl':'en','tl':'ru','dt':'t','q':text},timeout=12);r.raise_for_status()
        return ''.join(x[0] for x in r.json()[0] if x and x[0])
    except Exception: return None
try:
    home=get(base+'/VI')
    links={}
    for a in home.select('a[href]'):
        url=urljoin(base,a['href'])
        slug=urlparse(url).path
        if urlparse(url).hostname!='support.rockstargames.com': continue
        if re.search(r'/articles/[^/]+/.*(?:gtavi-title-update|grand-theft-auto-vi-title-update|grand-theft-auto-vi-launch-updates|gta-vi-title-update)',slug,re.I):
            links[slug.split('/')[2]]=base+slug
    if not links: raise RuntimeError('No official patch links found; preserving previous feed')
    for id,url in links.items():
        try:
            page=get(url)
            text=page.get_text(' ',strip=True)
            date_match=re.search(r'Last Updated:\s*([A-Za-z]+ \d{1,2}, \d{4})',text)
            if not date_match: raise ValueError('Missing official date')
            date=datetime.datetime.strptime(date_match.group(1),'%B %d, %Y').date().isoformat()
            if id in patches and patches[id]['date']>=date: continue
            title=next((h.get_text(' ',strip=True) for h in page.select('h1,h2,h3') if re.search(r'(Title Update|Launch Updates)',h.get_text(),re.I)),None)
            if not title: raise ValueError('Missing article heading')
            heading=next(h for h in page.select('h1,h2,h3') if h.get_text(' ',strip=True)==title)
            # Locate the article rather than navigation lists.
            node=heading
            while node.parent and not (node.find('li') and 'Last Updated' in node.get_text(' ',strip=True)): node=node.parent
            if node.name in ('html','body','[document]'): raise ValueError('Article body not isolated')
            sections=[]; current={'title':'Основные изменения','items':[]}; english=False
            for el in node.find_all(['p','h2','h3','h4','strong','li']):
                if el.find_parent('li') or el.find_parent('nav') or (el.name=='strong' and el.find_parent('p')): continue
                val=el.get_text(' ',strip=True)
                if not val or val==title: continue
                if el.name=='li':
                    if len(val)<12: continue
                    # Translate public notes; retain original if the translation endpoint is unavailable.
                    out=translate(val)
                    if not out: english=True
                    current['items'].append(out or val)
                elif re.search(r'(fixes|improvements|new content|gameplay|general|miscellaneous|vehicles|stability|performance)\s*:?$',val,re.I) and len(val)<100:
                    if current['items']: sections.append(current)
                    out=translate(val)
                    if not out: english=True
                    current={'title':out or val,'items':[]}
            if current['items']: sections.append(current)
            if not sections: raise ValueError('No changes extracted')
            ver=re.search(r'Title Update\s+([\d.]+)',title,re.I)
            patches[id]={'id':id,'date':date,'title':'Обновление '+ver.group(1) if ver else (translate(title) or title),'version':'PS5 / Xbox Series X|S','url':url,'summary':'Официальные изменения Rockstar Games.','language':'en' if english else 'machine','sections':sections}
        except Exception as e:
            print('Cannot parse',url,repr(e))
            raise
    now=datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    new={'checked':now,'attempted':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':'ok','patches':sorted(patches.values(),key=lambda p:(p['date'],p['id']),reverse=True)}
    P.write_text('window.VICE_NEWS='+json.dumps(new,ensure_ascii=False,indent=2)+';\n')
    print('Official patches:',len(patches))
except Exception as e:
    old['attempted']=datetime.datetime.now(datetime.timezone.utc).isoformat()
    old['status']='error'
    old['error']='Не удалось получить или разобрать официальные патчноуты. Последняя успешная проверка сохранена.'
    P.write_text('window.VICE_NEWS='+json.dumps(old,ensure_ascii=False,indent=2)+';\n')
    print('Official feed check failed; preserving existing entries:',repr(e))
