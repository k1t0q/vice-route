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
