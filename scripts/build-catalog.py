"""Build the focused catalogue from the saved, attributed public-map snapshot."""
import json,re,math,pathlib,urllib.request,urllib.parse,concurrent.futures,io,collections,subprocess
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parents[1]
loader=r"""const fs=require('fs'),vm=require('vm'),h=fs.readFileSync('index.html','utf8'),ctx=vm.createContext({window:{}});for(const m of h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){const src=m[1].match(/src="([^"]+)"/);if(src&&src[1].includes('catalog.js'))continue;vm.runInContext(src?fs.readFileSync(src[1].split('?')[0],'utf8'):m[2],ctx);if(ctx.window.GuideCore)break;}process.stdout.write(JSON.stringify(ctx.window.GUIDE));"""
G=json.loads(subprocess.check_output(['node','-e',loader],cwd=ROOT));OLD={f['id']:f for f in G['finds']};P=json.loads((ROOT/'data/catalog-source.json').read_text())['rows'];BASE='https://www.gtabase.com';HEAD={'User-Agent':'Mozilla/5.0','Referer':BASE+'/gta-6/map/'}
watch={1:'watch-argonaut-haute',2:'watch-croc',3:'watch-titanic',4:'watch-sprunk',6:'orca-watch',7:'vr-watch',8:'breakfast-watch',9:'watch-argonaut-steel',10:'rainbow',11:'watch-alcazar',12:'watch-chrono-rose',13:'watch-ambassador-diamond-gold',19:'watch-midas',20:'watch-haute-white',21:'elite',22:'watch-ambassador-rose',23:'watch-quantum-black',24:'watch-quantum-navy',25:'watch-argonaut-rose',27:'watch-ambassador-diamond-platinum',29:'watch-ambassador-gold',30:'dog-watch',31:'watch-battleship',32:'watch-argonaut-bijoux',33:'watch-plutus',34:'watch-haute-green',36:'watch-ashore-navy',37:'ratface-watch',39:'robot-watch',40:'watch-ashore-rose',41:'watch-crystal',42:'watch-haute-blue'}
forced={f'luxury-watch-{n:03}':id for n,id in watch.items()}
forced.update({'standout-vehicle-296':'scoop-black-widow','standout-vehicle-065':'scoop-caliente','standout-vehicle-292':'scoop-pixel','standout-vehicle-293':'scoop-obsidian','standout-vehicle-298':'scoop-cuban','standout-vehicle-288':'scoop-oubliette','standout-vehicle-303':'scoop-flipside','standout-vehicle-297':'scoop-chrome'})
# Exact-name matches preserve earlier IDs; nearby coordinates alone never identify a model.
def norm(s):return re.sub('[^a-z0-9]','',s.lower().replace('über','uber'))
def words(s):return set(re.findall('[a-z0-9]+',s.lower().replace('über','uber')))-{'free','unique','legendary','the','vehicle','car'}
def score(a,b):
 a,b=words(a),words(b);return len(a&b)/max(1,len(a|b))
forced.update({'unique-weapon-091':'monty','standout-vehicle-245':'randy-tempesta'})
used=set();rows=[];aliases={};containerNames=[f['name'] for f in OLD.values() if f['id'].startswith('scoop-')]
for p in P:
 id=forced.get(p['id'])
 if not id and p['category']!='luxury-watch':
  cat='Оружие' if p['category']=='unique-weapon' else 'Транспорт';pool=[f for f in OLD.values() if f['cat']==cat and f['id'] not in used and f['id'] not in forced.values()];match=max(pool,key=lambda f:score(f['name'],p['name']),default=None)
  if match and score(match['name'],p['name'])>=.72:id=match['id']
 if not id:id='catalog-'+p['id']
 if id in used:id='catalog-'+p['id']
 used.add(id);cat=p['category'];group={'standout-vehicle':'Машины','unique-weapon':'Оружие','luxury-watch':'Часы','vehicle-spawn':'Машины','scoop-container':'Машины из контейнеров'}[cat]
 container=cat=='scoop-container' or any(norm(n)==norm(p['name']) for n in containerNames) or cat in ['standout-vehicle','vehicle-spawn'] and bool(re.search('container|scoop',p.get('description',''),re.I))
 if container:group='Машины из контейнеров'
 name=OLD[id]['name'] if id in OLD and (cat=='luxury-watch' or id.startswith('scoop-')) else p['name']
 if cat=='luxury-watch' and id not in OLD:name=p['name'].replace('Luxury Watch: ','').replace('Luxury Watch','Коллекционные часы')
 rows.append({'id':id,'sourceId':p['id'],'name':name,'catalogGroup':group,'region':OLD.get(id,{}).get('region','Леонида'),'source':BASE+'/gta-6/map/?marker='+p['id'],'descriptionEN':p.get('description',''),'catalogMap':{'id':p['id'],'x':p['x'],'y':p['y'],'precision':'location','provider':'GTABase / GTADB, CC BY 4.0','source':BASE+'/gta-6/map/?marker='+p['id']},'image':'assets/catalog/'+p['id']+'.webp','imageOriginal':urllib.parse.urljoin(BASE,p['image']) if p.get('image') else '', 'itemSource':urllib.parse.urljoin(BASE,p.get('url') or '/gta-6/map/?marker='+p['id']),'photoCredit':p.get('shot_by') or p.get('submitted_by','GTABase'),'container':bool(container),'baseModel':cat=='vehicle-spawn' and not container})
# Container coordinates read from the same GTABase snapshot. No random cash-only containers.
supp={
 'scoop-royal':('royal-sanchez',-3895,-2058),
 'scoop-lagoon':('lagoon-schafter',1539,1074),
 'scoop-donk':('donk-verus',-1481,640),
 'scoop-muck':('muckspreader-bandito',-2927,-3529),
 'scoop-sandblasted':('sandblasted-cliffhanger',-4018,-1411),
 'scoop-monster':('monster-futo',None,None),
 'scoop-bullion':('bullion-gauntlet',-826,7111),
 'scoop-burning':('burning-cypher',-6376,2960),
 'scoop-smokescreen':('smokescreen-carbon-rs',-6160,3973)}
# Replace the unnamed muscle-car lead with the named vehicle from the same container.
rows=[r for r in rows if r['sourceId']!='scoop-container-033']
for id,(slug,x,y) in supp.items():
 if id in used:continue
 f=OLD[id];r={'id':id,'sourceId':'extra-'+slug,'name':f['name'],'catalogGroup':'Машины из контейнеров','region':f.get('region','Леонида'),'source':BASE+'/gta-6/vehicles/'+slug,'where':f['where'],'note':f.get('note',''),'image':'assets/catalog/extra-'+slug+'.webp','imageOriginal':BASE+'/images/gta-6/vehicles/standouts/'+slug+'.jpg','container':True,'photoCredit':'GTABase'}
 if x is not None:r['catalogMap']={'id':'scoop-'+slug,'x':x,'y':y,'precision':'location','provider':'GTABase / GTADB, CC BY 4.0','source':r['source']}
 rows.append(r);used.add(id)
for f in OLD.values():
 if f['id'] in used or f['id'] in forced.values():continue
 if f['cat'] not in ['Транспорт','Оружие','Часы','Тату-салоны']:continue
 if f['cat']=='Часы' and f['id'] not in ['watch-gene','watch-ashore-navy-chrono']:continue
 group={'Транспорт':'Машины'}.get(f['cat'],f['cat']);r={'id':f['id'],'name':f['name'],'catalogGroup':group,'where':f.get('where',''),'note':f.get('note',''),'region':f.get('region','Леонида')}
 if f.get('photos'):r['image']=f['photos'][0]['url'];r['imageSource']=f['photos'][0]['source'];r['imageCaption']=f['photos'][0].get('caption','Игровое фото / место получения.')
 rows.append(r);used.add(r['id'])
# Requested base models, from the public GTA Town parking overlays (GTADB CC BY 4.0).
parking={
'fathom-fr36':('Fathom FR36',[(28749,31114,'Balsero'),(32286,27280,'Casinoland'),(30771,40793,'Corsair Key'),(32423,28769,'Decor District'),(19118,28447,'Gellhorn'),(19335,28186,'Gellhorn'),(30226,20200,'Millport')]),
'karin-feroci-98':('Karin ’98 Feroci',[(30717,30293,'La Perle'),(29968,31961,'Little Cuba'),(30157,31919,'Little Cuba'),(36380,31284,'Ocean Beach East'),(19643,25872,'Port Gellhorn'),(30057,31665,'Rockridge'),(30231,34024,'Salton')]),
'emperor-vectre':('Emperor Vectre',[(35996,32167,'Ocean Beach West'),(29701,37053,'Southside'),(29545,37024,'Southside'),(29606,36916,'Southside')])}
for slug,(name,points) in parking.items():
 source='https://gtatown.com/garage/vehicles/'+slug
 for x,y,area in points:rows.append({'id':f'requested-{slug}-{x}-{y}','name':name,'catalogGroup':'Машины','region':area,'where':'Возможная стоянка: '+area+'. Проверь припаркованные машины у метки. Если нужной модели нет, вернись после поездки в другой район.','note':'Обычная модель, а не легендарная версия. Появление при каждом посещении не гарантировано.','baseModel':True,'source':source,'catalogMap':{'id':f'{slug}-{x}-{y}','x':(x-32768)/2,'y':(32768-y)/2,'precision':'spawn','provider':'GTA Town / GTADB, CC BY 4.0','source':source},'image':'assets/catalog/'+slug+'.webp','imageOriginal':'https://gtatown.com/img/pc/vehicles/'+slug+'-588.webp','imageCaption':'Базовая модель · GTA Town. Возможная стоянка, не гарантированный спавн.'})
# Translate public directions in batches; cache the completed result in the repository.
cachePath=ROOT/'data/catalog-ru.json';cache=json.loads(cachePath.read_text()) if cachePath.exists() else {};texts=list(dict.fromkeys(r['descriptionEN'] for r in rows if r.get('descriptionEN') and r['descriptionEN'] not in cache));batches=[texts[i:i+6] for i in range(0,len(texts),6)]
def translate(batch):
 q='\n'.join('###'+str(i)+'###\n'+s for i,s in enumerate(batch));u='https://translate.googleapis.com/translate_a/single?'+urllib.parse.urlencode({'client':'gtx','sl':'en','tl':'ru','dt':'t','q':q})
 try:
  response=json.load(urllib.request.urlopen(u,timeout=15));t=''.join(a[0] for a in response[0] if a[0]);parts=re.split(r'###\s*(\d+)\s*###',t);return {batch[int(parts[i])]:parts[i+1].strip() for i in range(1,len(parts)-1,2) if int(parts[i])<len(batch)}
 except Exception:return {}
with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
 for translated in pool.map(translate,batches):cache.update(translated);cachePath.write_text(json.dumps(cache,ensure_ascii=False,separators=(',',':')))
print('directions',len(cache),'of',len(texts),flush=True)
folder=ROOT/'assets/catalog';folder.mkdir(exist_ok=True)
def image(r):
 if not r.get('image') or not r.get('imageOriginal'):return
 p=ROOT/r['image']
 if p.exists():return
 try:
  data=urllib.request.urlopen(urllib.request.Request(r['imageOriginal'],headers=HEAD),timeout=15).read();im=Image.open(io.BytesIO(data));im.thumbnail((1000,700));im.convert('RGB').save(p,'WEBP',quality=84)
 except Exception as e:print('photo missing',r['id'],str(e),flush=True)
# Same model image is shared by its parking locations.
unique={r.get('image'):r for r in rows if r.get('imageOriginal')}
with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:list(pool.map(image,unique.values()))
for r in rows:
 if r.get('descriptionEN'):r['where']=cache.get(r['descriptionEN']) or 'Место отмечено на карте. '+r['descriptionEN']
 if r.get('where'):
  for a,b in [('инструмент для обрезки','отрезной инструмент'),('инструмент для резки','отрезной инструмент'),('Инструмент для обрезки','Отрезной инструмент')]:r['where']=r['where'].replace(a,b)
 if r.get('container'):r['note']=(r.get('note','')+' Нужен отрезной инструмент из Meet the Heders (глава 3). Перед вывозом машины сделай ручное сохранение.').strip()
 if r.get('image') and not (ROOT/r['image']).exists():r.pop('image')
 r.setdefault('imageCaption','Игровое фото предмета / места получения · '+r.get('photoCredit','GTABase'))
extraPath=ROOT/'data/catalog-extra-locations.json'
extra=json.loads(extraPath.read_text()) if extraPath.exists() else {}
for r in rows:
 if r['id'] in extra:r['catalogMap']=extra[r['id']]
rewardPath=ROOT/'data/catalog-reward-media.json'
rewards=json.loads(rewardPath.read_text()) if rewardPath.exists() else {}
for r in rows:
 reward=rewards.get(r['id'],{})
 if reward.get('image'):
  r['image']=reward['image'];r['imageSource']=reward['source'];r['imageCaption']='Фото уникального оружия из каталога GTABase.'
# Old duplicate cards for the same exact model share completion with their surviving card.
for old in OLD.values():
 if old['id'] in {r['id'] for r in rows}:continue
 candidates=[r for r in rows if norm(r['name'])==norm(old['name'])]
 if candidates:aliases[old['id']]=candidates[0]['id']
counts=dict(collections.Counter(r['catalogGroup'] for r in rows));payload={'updated':'2026-12-05','groups':['Машины','Оружие','Часы','Машины из контейнеров','Тату-салоны'],'counts':counts,'aliases':aliases,'rows':rows}
js='/* GTABase / GTADB contributors, CC BY 4.0. Photo provenance remains per entry. */\nwindow.VICE_CATALOG='+json.dumps(payload,ensure_ascii=False,separators=(',',':'))+';\n'+'''(function(g,c){const byId=new Map(g.finds.map(f=>[f.id,f]));for(const f of g.finds)f.catalogActive=false;for(const r of c.rows){let f=byId.get(r.id);if(!f){f={id:r.id,cat:r.catalogGroup==='Машины'?'Транспорт':r.catalogGroup==='Машины из контейнеров'?'Жёлтые контейнеры':r.catalogGroup,chapter:0,status:'community',deadline:'',photoKind:'item'};g.finds.push(f);byId.set(f.id,f)}f.catalogActive=true;f.catalogGroup=r.catalogGroup;f.name=r.name;f.region=r.region||'Леонида';f.where=r.where||'';f.note=r.note||'';f.baseModel=!!r.baseModel;f.catalogSourceId=r.sourceId||'';if(r.catalogMap){f.catalogMap=r.catalogMap;f.mapNote=''}if(r.image){f.photos=[{url:r.image,source:r.imageSource||r.itemSource||r.source||g.sources.index,alt:r.name,caption:r.imageCaption}];f.photoStatus='ready'}if(r.source)f.source=r.source;if(r.descriptionEN)f.catalogOriginal=r.descriptionEN;}})(window.GUIDE,window.VICE_CATALOG);\n'''
(ROOT/'data/catalog.js').write_text(js);print('catalogue',counts,'total',len(rows),'photos',sum(bool(r.get('image')) for r in rows),'missing',[(r['id'],r['name']) for r in rows if not r.get('image') and r['catalogGroup']!='Тату-салоны'],flush=True)
