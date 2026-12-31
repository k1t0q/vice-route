#!/usr/bin/env python3
"""Import the open community location dataset, not heymandy app data.
Pass locations.json, categories.json, l10n-ru.json and source reference.
"""
import sys,json,re,math,pathlib,hashlib,collections
loc,cat,tr=map(lambda p:json.load(open(p,encoding='utf8')),sys.argv[1:4]);revision=sys.argv[4]
base='https://gta6.fbritoferreira.com/'
regions={'vice':'Vice City','keys':'Leonida Keys','hamlet':'Hamlet','grassrivers':'Grassrivers','watson':'Watson Bay','gellhorn':'Port Gellhorn','kalaga':'Mount Kalaga','ambrosia':'Ambrosia'}
meta={x['key']:{'name':tr['kinds'].get(x['key'],x['name']),'en':x['name'],'group':x['group'],'color':x['colour'],'track':bool(x.get('pinnable')),'completion':bool(x.get('completion'))} for x in cat['kinds']}
rows=[];seen=set();invalid=[]
for o in loc:
 i=o['id'];k=o['kind'];x,y=o['x'],o['y'];assert re.fullmatch(r'[a-z0-9-]+',i),i
 if i in seen: raise Exception('Duplicate id: '+i)
 seen.add(i)
 if k not in meta or not isinstance(x,(int,float)) or not isinstance(y,(int,float)) or not math.isfinite(x+y) or not (0<=x<=1024 and 0<=y<=1024): invalid.append(i);continue
 translation=tr['items'].get(i,{});en=o.get('name') or o['type'];name=translation.get('n') or tr['names'].get(en) or tr['types'].get(en) or en
 desc=o.get('description') or '';ru=translation.get('d') or '';photo=o.get('screenshot');
 if photo and re.search(r'/(?:gta6-)?(?:convenience-store|liquor-store)-\d+\.webp$',photo,re.I): photo=None
 if photo and not re.fullmatch(r'screenshots/[a-zA-Z0-9_.-]+\.(?:webp|jpg|jpeg|png)',photo): photo=None
 # Data values are facts reported by the open source. Preserve language and evidence; never infer missing facts.
 row={'id':i,'kind':k,'x':round(x*32-16384,3),'y':round(16384-y*32,3),'name':name,'en':en,'type':tr['types'].get(o['type'],o['type']),'area':o.get('area') or regions.get(o.get('region'),o.get('region','Леонида')),'desc':ru or desc,'lang':'ru' if ru else ('en' if desc else ''),'photo':base+photo if photo else '', 'ultimate':o.get('edition')=='ultimate','confidence':o.get('confidence') or 'source'}
 if o.get('areas'): row['areas']=[[round(a[0]*32-16384,3),round(16384-a[1]*32,3),round(a[2]*32,3)] for a in o['areas'] if len(a)==3]
 rows.append(row)
result={'source':base,'repo':'https://github.com/fbritoferreira/gta6','license':'CC BY 4.0','revision':revision,'catalog':meta,'rows':rows,'excluded':invalid}
pathlib.Path('data/atlas-next-open.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('Source records:',len(loc),'valid:',len(rows),'excluded:',invalid,'photos:',sum(bool(r['photo']) for r in rows),'Russian descriptions:',sum(r['lang']=='ru' for r in rows));print('sha256:',hashlib.sha256(pathlib.Path('data/atlas-next-open.json').read_bytes()).hexdigest())
