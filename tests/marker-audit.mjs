import {readFileSync,existsSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';

const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const html=read('index.html'),context=vm.createContext({window:{}});
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=m[1].match(/src="([^"]+)"/);
 vm.runInContext(src?read(src[1].split('?')[0]):m[2],context);
 if(context.window.GuideCore)break;
}
const {GUIDE:G,GuideCore:C,VICE_CATALOG:catalog}=context.window;
const audit=JSON.parse(read('data/marker-audit.json'));
const photoCache=vm.runInNewContext(read('data/photo-cache.js')+';window.VICE_PHOTOS',{window:{}});
const records=new Map(audit.rows.map(r=>[r.id,r]));
assert.equal(records.size,audit.rows.length,'audit IDs must be unique');
const active=G.finds.filter(f=>f.catalogActive);
assert.equal(active.length,audit.summary.active,'catalogue coverage changed without an audit');
let mapped=0,sourceMatches=0,placeOnly=0,provisional=0,unmapped=0;
for(const f of active){
 const r=records.get(f.id);assert(r,'unaudited catalogue entry: '+f.id);
 const splitTransport=r.group==='Машины'&&['Мотоциклы и велосипеды','Воздушный транспорт','Водный транспорт'].includes(f.catalogGroup);const splitWeapon=['Оружие','Оружие в мире','Оружие в магазинах'].includes(r.group)&&['Оружие в мире','Оружие в магазинах'].includes(f.catalogGroup);assert(splitTransport||splitWeapon||r.group===f.catalogGroup,f.id+': wrong filter category');
 const m=f.catalogMap||f.map||f.onlineMap;
 if(m){
  mapped++;assert(Number.isFinite(m.x)&&Number.isFinite(m.y),f.id+': invalid coordinate');
  assert(m.x>=-16384&&m.x<=16384&&m.y>=-16384&&m.y<=16384,f.id+': off-map coordinate');
  assert.equal(m.x,r.map.x,f.id+': audited longitude changed');
  assert.equal(m.y,r.map.y,f.id+': audited latitude changed');
  assert(r.evidence.length,f.id+': no published evidence');
  for(const e of r.evidence)assert(audit.sources[e.source],f.id+': missing source provenance');
  if(r.status==='source-match'){
   sourceMatches++;
   assert(r.evidence.some(e=>Math.hypot(e.x-m.x,e.y-m.y)<=2),f.id+': source mismatch or wrong coordinate scale');
  }else if(r.status==='provisional'){
   provisional++;
   assert(f.mapNote,f.id+': provisional coordinate must be qualified');
   assert(r.evidence.some(e=>e.url?.startsWith('https://')&&e.qualification&&e.x===m.x&&e.y===m.y),f.id+': missing recorded community reference');
  }else{
   assert.equal(r.status,'place-only',f.id+': unsupported mapped status');placeOnly++;
   assert(f.mapNote,f.id+': approximate place must be qualified');
   assert(r.evidence.some(e=>Math.hypot(e.x-m.x,e.y-m.y)<25),f.id+': place marker is too far from the named building');
  }
 }else{
  unmapped++;assert.equal(r.status,'no-coordinate');assert(f.mapNote,f.id+': missing-coordinate explanation');
 }
 for(const p of f.photos||[]){
  // Explicit temporary exceptions: image source is identified, binary not yet cached locally.
  const externalWatchPhotos={"secret-flush-qr":"https://gameta.gg/_ipx/w_960&q_80/media/guides/the-final-flush/02.webp","watch-ashore-navy-chrono":"https://gta6neonmap.com/img/ref/points/p2-watch-04-ashore-chrono-ravella.webp","watch-gene":"https://gta6neonmap.com/img/ref/points/p2-watch-34-haute-grandeur-gene.webp"};
  if(p.url.startsWith('assets/'))assert(existsSync(new URL(p.url,root)),f.id+': missing photograph');
  else if(photoCache[p.url])assert(existsSync(new URL(photoCache[p.url],root)),f.id+': missing cached photograph');
  else assert(p.url===(externalWatchPhotos[f.id]||(f.id==='ufo'?'https://gta6neonmap.com/img/ref/points/egg-find-alien-abduction-quest-part-3-bunker.webp':undefined))||(audit.externalPhotos?.[f.id]||[]).some(e=>e.url===p.url&&e.source===p.source&&e.caption===p.caption),f.id+': unexpected external photograph');
  assert(p.source&&p.caption,f.id+': missing photograph provenance');
 }
}
assert.equal(mapped,audit.summary.mapped);
assert.equal(sourceMatches,audit.summary['source-match']);
assert.equal(placeOnly,audit.summary['place-only']);
assert.equal(provisional,audit.summary.provisional||0);
assert.equal(unmapped,audit.summary['no-coordinate']);
for(const r of audit.rows.filter(r=>r.status==='duplicate')){
 const f=G.finds.find(f=>f.id===r.id),target=G.finds.find(f=>f.id===r.duplicateOf);
 assert(f&&!f.catalogActive&&target?.catalogActive);
 assert.equal(catalog.aliases[f.id],target.id);
 const state=C.cleanState({items:{[f.id]:'done'},missions:{}},G);C.syncCatalogMarks(state);
 assert.equal(state.items[target.id],'done','merged container loses existing progress');
 const before=C.changeMarks(state,[['items',target.id,'todo']]);C.syncCatalogMarks(state);
 assert.equal(state.items[f.id],'todo');C.revertMarks(state,before);
 assert.equal(state.items[target.id],'done');assert.equal(state.items[f.id],'done');
}
const blue=G.finds.find(f=>f.id==='catalog-vehicle-spawn-124');
assert.equal(blue.catalogGroup,'Машины из контейнеров');assert(!blue.baseModel);
assert(G.finds.find(f=>f.id==='scoop-monster').note.includes('не подтверждено'));
assert(!G.finds.find(f=>f.id==='scoop-monster').where.includes('уже открыт'));
console.log(`Passed: all ${active.length} catalogue entries audited; ${mapped} markers, ${sourceMatches} source matches, ${placeOnly} qualified places, ${provisional} provisional references, ${unmapped} explicit missing coordinates; duplicate migration and undo preserved.`);
