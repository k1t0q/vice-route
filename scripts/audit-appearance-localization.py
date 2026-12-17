import csv, json, re, unicodedata, collections, pathlib, sys
def norm(s):
    return ' '.join(unicodedata.normalize('NFKC', s).replace('’', "'").replace('‘', "'").replace('–','-').replace('—','-').casefold().split())
def load(path):
    s=pathlib.Path(path).read_text(encoding='utf-8')
    return json.JSONDecoder().raw_decode(s[s.index('={')+1:])[0]['items']
hair=[x for x in load('data/beauty.js') if x['part']=='hair']
tat=[x for x in load('data/tattoos.js') if not re.search(r'earring|ear |eyebrow|nose|lip|grillz|piercing|septum', ':'.join(x['type'].split(':')[1:]),re.I)]
names={norm(x['en']) for x in hair+tat}
matches=collections.defaultdict(list)
with open('/tmp/vr-en.tsv',encoding='utf-8',newline='') as e, open('/tmp/vr-ru.tsv',encoding='utf-8',newline='') as r:
    for a,b in zip(csv.DictReader(e,delimiter='\t'),csv.DictReader(r,delimiter='\t'),strict=True):
        assert a['id']==b['id']
        n=norm(a['text'])
        if n in names and a['category']=='ui' and b['text'] and re.search('[А-Яа-яЁё]',b['text']) and not b['variants']:
            matches[n].append((a['id'],b['text'],a['label']))
for group,rows in [('hair',hair),('tattoo',tat)]:
    result=[]
    for x in rows:
        opts=matches[norm(x['en'])]
        variants=sorted({y[1] for y in opts})
        result.append({'id':x['id'],'en':x['en'],'current':x['name'],'matches':variants,'keys':[y[0] for y in opts]})
    print(group,'total',len(rows),'unique',sum(len(x['matches'])==1 for x in result),'ambiguous',sum(len(x['matches'])>1 for x in result),'missing',sum(not x['matches'] for x in result))
    pathlib.Path('/tmp/vr-'+group+'-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    for x in result:
        if len(x['matches'])!=1 or x['current']!=x['matches'][0]:
            print('VRNAME '+json.dumps(x,ensure_ascii=False,separators=(',',':')))

# Inspect the actual appearance UI table for punctuation, aliases and variant cases.
import difflib
def loose(s):
    return ''.join(c for c in norm(s) if c.isalnum())
table=[]
with open('/tmp/vr-en.tsv',encoding='utf-8',newline='') as e, open('/tmp/vr-ru.tsv',encoding='utf-8',newline='') as r:
    for a,b in zip(csv.DictReader(e,delimiter='\t'),csv.DictReader(r,delimiter='\t'),strict=True):
        if a['id'].startswith('core/0912/') and a['text'] and b['text']:
            table.append((a['id'],a['text'],b['text'],b['variants']))
for x in hair+tat:
    opts=matches[norm(x['en'])]
    if len({v[1] for v in opts})==1 and any(v[0].startswith('core/0912/') for v in opts):
        continue
    n=loose(x['en'])
    cand=sorted(((difflib.SequenceMatcher(None,n,loose(y[1])).ratio(),y) for y in table),key=lambda z:z[0],reverse=True)[:5]
    print('VRCAND '+json.dumps({'id':x['id'],'en':x['en'],'current':x['name'],'candidates':[{'score':round(score,3),'key':y[0],'en':y[1],'ru':y[2],'variants':y[3]} for score,y in cand if score>=0.58]},ensure_ascii=False,separators=(',',':')))

with open('/tmp/vr-en.tsv',encoding='utf-8',newline='') as e, open('/tmp/vr-ru.tsv',encoding='utf-8',newline='') as r:
    for a,b in zip(csv.DictReader(e,delimiter='\t'),csv.DictReader(r,delimiter='\t'),strict=True):
        t=re.sub(r'~[^~]+~','',a['text']).casefold()
        if a['category']=='ui' and len(t)<150 and ('preppy' in t or ('flamingo' in t and ('fly' in t or '6' in t)) or 'mother' in t and 'nature' in t):
            print('VRLAST '+json.dumps({'key':a['id'],'en':a['text'],'ru':b['text'],'label':a['label'],'variants':b['variants']},ensure_ascii=False,separators=(',',':')))
