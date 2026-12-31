import './gang-map-info.mjs';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].map(x=>{const src=x[1].match(/\bsrc="([^"]+)"/);return src?readFileSync(new URL('../'+src[1].split('?')[0],import.meta.url),'utf8'):x[2]});
for(const source of scripts)new vm.Script(source);
const context=vm.createContext({window:{},matchMedia:()=>({matches:false})});
for(const script of scripts){if(script.includes('window.VRBootCoverUrl=')&&script.includes('document.head.append(preload)'))continue;vm.runInContext(script,context);if(context.window.GuideCore)break;}
const G=context.window.GUIDE,C=context.window.GuideCore;
const brandNav=html.match(/<nav id="main-nav"[\s\S]*?<\/nav>/)[0];
assert.equal((brandNav.match(/class="nav-icon vr-nav-brand-icon"/g)||[]).length,8);
for(const view of ['home','atlas','missions','tattoos','secrets','achievements','underworld','news'])assert(brandNav.includes('data-view="'+view+'"><svg class="nav-icon vr-nav-brand-icon" viewBox="0 0 24 24"'));
assert(html.includes('id="vr-brand-navigation-icons"'));
assert(html.includes('M3.9 18.4 17.1 5.2'));
console.log('Passed: eight custom navigation SVGs and pawn price tag.');
// Legacy map images are now loaded on demand in the browser; load fixtures here.
for(const [prefix,count] of [['modalMapTiles',6],['mapThumbTiles',2]])for(let i=1;i<=count;i++)vm.runInContext(readFileSync(new URL('../data/'+prefix+'-'+i+'.js',import.meta.url),'utf8'),context);
const owners=['finds','gangs','missions','secretIndex'].flatMap(k=>G[k]);
for(const group of ['finds','gangs','missions','secretIndex'])assert.equal(new Set(G[group].map(x=>x.id)).size,G[group].length,`${group}: duplicate IDs`);
assert.equal(G.secretIndex.length,51);
assert(G.finds.filter(f=>f.cat==='Транспорт').length>=100,'transport catalog incomplete');
for(const f of G.finds.filter(f=>f.onlineMap))assert(Number.isFinite(f.onlineMap.x)&&Number.isFinite(f.onlineMap.y)&&f.mapurl,f.id);
assert(G.secretIndex.every(x=>x.map),'every Easter egg needs an internal map');
let scenarios=0;
for(const o of owners.filter(x=>x.map)){
 const m=o.map;assert(Number.isFinite(m.x)&&Number.isFinite(m.y),o.id);
 const bounds=C.mapBounds(m,G.modalMapTiles);assert(bounds,o.id);
 for(let x=bounds.left;x<bounds.right;x++)for(let y=bounds.top;y<bounds.bottom;y++)assert(G.modalMapTiles[`5/${x}/${y}`],`${o.id}: hole in saved map`);
 if(o.mapTileKey)assert(G.mapThumbTiles[o.mapTileKey],`${o.id}: missing thumbnail`);
 for(const [w,h] of [[280,340],[390,340],[814,420],[1200,420]])for(const zoom of [5,5.25,5.5,6,6.5,7])for(const pan of [{x:0,y:0},{x:-1e5,y:-1e5},{x:1e5,y:1e5}]){
  const v=C.mapViewport(m,bounds,w,h,zoom,pan),tx=(m.x+16384)/1024,ty=(16384-m.y)/1024;
  const left=w/2+v.x+(bounds.left-tx)*256*v.scale,right=w/2+v.x+(bounds.right-tx)*256*v.scale;
  const top=h/2+v.y+(bounds.top-ty)*256*v.scale,bottom=h/2+v.y+(bounds.bottom-ty)*256*v.scale;
  assert(left<=1e-6&&right>=w-1e-6&&top<=1e-6&&bottom>=h-1e-6,`${o.id}: empty edge at ${w}px, zoom ${zoom}`);
  if(pan.x===0&&pan.y===0)assert(w/2+v.x>=0&&w/2+v.x<=w&&h/2+v.y>=0&&h/2+v.y<=h,`${o.id}: reset hides marker`);
  scenarios++;
 }
}
for(const m of G.missions)for(const id of [...m.before,...m.items])assert(G.finds.some(f=>f.id===id),`${m.id}: missing find ${id}`);
const initial={items:Object.fromEntries(G.finds.map(f=>[f.id,'done'])),missions:Object.fromEntries([...G.missions.map(m=>m.id),...G.secrets.map(s=>s.id),...G.secretIndex.map(s=>'secret-'+s.id)].map(id=>[id,true])),queue:owners.filter(x=>G.finds.includes(x)).map(x=>'find:'+x.id),counters:{},notes:{}};
const clean=C.cleanState(JSON.parse(JSON.stringify(initial)),G);
assert.equal(Object.keys(clean.items).length,G.finds.length);
for(const id of Object.keys(initial.missions))assert.equal(clean.missions[id],true,`lost progress: ${id}`);
assert.equal(clean.queue.length,G.finds.length);
for(const [k,v] of Object.entries(G.modalMapTiles))assert(v.startsWith('data:image/'),`external tile ${k}`);
console.log(`Passed: ${owners.filter(x=>x.map).length} internal maps, ${scenarios} viewport checks, all 50 Easter eggs, progress round trip, item links and script syntax.`);

// Pinch: continuous zoom, focal-point anchoring, and upper/lower limits.
const pm={x:0,y:0},pb={left:10,right:22,top:10,bottom:22},w=390,h=340;
const a={x:120,y:100},b={x:160,y:150};
const initialView=C.mapViewport(pm,pb,w,h,5.5,{x:0,y:0});
const pinch=C.mapPinch(pm,pb,w,h,5.5,{x:0,y:0},a,b,1.4);
const finalView=C.mapViewport(pm,pb,w,h,pinch.zoom,pinch.pan);
assert(pinch.zoom>5.5&&pinch.zoom<7);
assert(Math.abs((a.x-w/2-initialView.x)/initialView.scale-(b.x-w/2-finalView.x)/finalView.scale)<1e-6);
assert(Math.abs((a.y-h/2-initialView.y)/initialView.scale-(b.y-h/2-finalView.y)/finalView.scale)<1e-6);
assert.equal(C.mapPinch(pm,pb,w,h,6,{x:0,y:0},a,a,100).zoom,7);
assert.equal(C.mapPinch(pm,pb,w,h,6,{x:0,y:0},a,a,0.001).zoom,5);
console.log('Passed: pinch zoom, focal-point anchoring and limits.');

const staged=G.missions.filter(m=>m.stages?.length);assert(staged.length>=7);for(const m of staged){assert.equal(new Set(m.stages.map(s=>s.id)).size,m.stages.length);for(const s of m.stages){const k='stage:'+m.id+':'+s.id;const round=C.cleanState({items:{},missions:{[k]:true}},G);assert.equal(round.missions[k],true,k)}}console.log('Passed: '+staged.reduce((n,m)=>n+m.stages.length,0)+' quest stages and progress round trip.');

const split=C.uniqueMissionFinds({before:['a','a','b'],items:['b','c','c']});assert.equal(JSON.stringify(split),'{"before":["a","b"],"items":["c"]}');
const undoState={items:{a:'skip'},missions:{old:true},counters:{}};
const previous=C.changeMarks(undoState,[['items','a','done'],['missions','new',true],['missions','old',false],['counters','x',2]]);
assert.equal(undoState.items.a,'done');assert.equal(undoState.missions.new,true);C.revertMarks(undoState,previous);assert.equal(JSON.stringify(undoState),'{"items":{"a":"skip"},"missions":{"old":true},"counters":{}}');
for(const m of G.missions)for(const stage of m.stages||[])if(stage.findId){assert(G.finds.some(f=>f.id===stage.findId));const migrated=C.cleanState({items:{},missions:{['stage:'+m.id+':'+stage.id]:true}},G);assert.equal(migrated.items[stage.findId],'done');}
console.log('Passed: deduplicated mission finds, reversible marking and linked quest-stage migration.');

for(const m of G.missions)if(m.earlySafety){for(const id of m.earlySafety.items)assert(G.finds.some(f=>f.id===id),m.id+' missing audit item '+id);for(const id of m.earlySafety.jobs)assert(G.missions.some(x=>x.id===id),m.id+' missing audit job '+id)}
assert(G.missions.find(m=>m.id==='m137').earlySafety.jobs.includes('m120'));assert(G.missions.find(m=>m.id==='swamped').earlySafety.jobs.includes('bell'));assert(G.safety[5].cutoffs.includes('m158'));console.log('Passed: mission-specific missable deadlines.');

for(const m of G.missions){assert(typeof m.goal==='string'&&m.goal.trim().length>=12&&m.goal.length<=220,'Missing or oversized mission goal: '+m.id)}
console.log('Passed: '+G.missions.length+' mission goals (main and optional).');

for(const w of G.safetyWindows){assert(G.missions.some(m=>m.id===w.after));assert(G.missions.some(m=>m.id===w.until));for(const id of w.items||[])assert(G.finds.some(f=>f.id===id));for(const id of w.jobs||[])assert(G.missions.some(m=>m.id===id))}
const route=C.storyRoute(G),at=id=>({items:{},missions:Object.fromEntries(route.slice(0,route.findIndex(m=>m.id===id)+1).map(m=>[m.id,true]))});
const afterDay=at('day'),ad=C.upcomingSafety(afterDay,G);assert(ad.active.some(w=>w.todo.includes('clock')));afterDay.missions.clock=true;assert(!C.upcomingSafety(afterDay,G).active.some(w=>w.todo.includes('clock')));
const beforeHome=at('m21'),bh=C.upcomingSafety(beforeHome,G);assert.equal(bh.next.id,'m27');assert(bh.before.includes('audit-house-repairs'));assert(bh.jobs.includes('m22'));beforeHome.items['audit-house-repairs']='done';assert(!C.upcomingSafety(beforeHome,G).before.includes('audit-house-repairs'));
const beforeDon=at('swamped'),bd=C.upcomingSafety(beforeDon,G);assert.equal(bd.next.id,'don');assert(bd.during.includes('revolver'));assert(!bd.before.includes('revolver'));
const beforePower=at('m135'),bp=C.upcomingSafety(beforePower,G);assert.equal(bp.next.id,'m137');assert(bp.jobs.includes('m120'));assert(!bp.before.includes('felipe'));
const beforeCheckout=at('m70'),bc=C.upcomingSafety(beforeCheckout,G);assert.equal(bc.next.id,'checkout');assert(bc.before.includes('vicki'));
const markState=at('m21');const nextMark=C.changeMarks(markState,[['missions','m27',true]]);assert.equal(C.upcomingSafety(markState,G).last.id,'m27');C.revertMarks(markState,nextMark);assert.equal(C.upcomingSafety(markState,G).next.id,'m27');
console.log('Passed: next-mission safety, active windows, separate in-mission finds, undo and persistent progress.');

const cowboy=G.finds.find(f=>f.id==='cowboy');assert(cowboy?.onlineMap||cowboy?.map,'cowboy map missing');assert(cowboy.mapurl,'cowboy map link missing');

// Release regression: all gallery photographs ship locally; every salon has both heroes.
const ink=context.window.VICE_TATTOOS;
assert(ink&&ink.items.length>=490,'tattoo catalogue missing');
assert.equal(new Set(ink.items.map(t=>t.id)).size,ink.items.length,'duplicate tattoo IDs');
for(const f of G.finds.filter(f=>f.cat==='Тату-салоны')){
 const rows=ink.items.filter(t=>t.salons.includes(ink.salons[f.id]));
 assert(rows.some(t=>t.who.includes('jason')),`${f.id}: Jason gallery missing`);
 assert(rows.some(t=>t.who.includes('lucia')),`${f.id}: Lucia gallery missing`);
}
for(const t of ink.items){const bytes=readFileSync(new URL('../'+t.image,import.meta.url));assert.equal(bytes.subarray(0,4).toString(),'RIFF',t.id);assert.equal(bytes.subarray(8,12).toString(),'WEBP',t.id)}
for(const key of ink.mapTiles)assert(readFileSync(new URL('../assets/map/3-'+key+'.webp',import.meta.url)).length>0,key);
assert(ink.mapTiles.includes('3-3'),'central map tile must not be dropped');
const atlasScope=vm.createContext({lootKey:(g,i)=>'loot:'+g.id+':'+i,G,state:{items:{},missions:{}},window:context.window,view:'atlas',category:'Все',findOnly:'Все',query:'',atlasSelection:null,atlasSalonSelection:{},atlasGangKey:g=>'gang-group:'+String(g.group||'Независимые')});
vm.runInContext(html.match(/const communityMoved=\{[^}]*\};/)[0].replace('const ','var '),atlasScope);
vm.runInContext(html.match(/function hideoutLootDone\(g,i\)\{[\s\S]*?(?=\nfunction renderAtlas)/)[0],atlasScope);
assert(vm.runInContext("atlasRows().every(r=>r.kind!=='mission'&&r.cat!=='Задание')",atlasScope),'missions on atlas');
vm.runInContext("category='Притоны'",atlasScope);assert.equal(vm.runInContext('atlasRows().length',atlasScope),41);assert.equal(G.gangs.length,40);for(const [key,id] of Object.entries(context.window.VICE_HIDEOUT_LINKS)){const [,gid,n]=key.split(':');assert(G.gangs.find(g=>g.id===gid)?.loot[+n]);assert(G.finds.some(f=>f.id===id),id)}
vm.runInContext("category='Тату-салоны'",atlasScope);
assert.equal(vm.runInContext('atlasRows().length',atlasScope),11);
vm.runInContext("query='Blood Sugar'",atlasScope);
assert.equal(vm.runInContext('atlasRows().length',atlasScope),1);

vm.runInContext("category=['Оружие в мире','Оружие в магазинах','Часы'];query=''",atlasScope);
assert.equal(vm.runInContext('atlasRows().length',atlasScope),G.finds.filter(f=>f.catalogActive&&['Оружие в мире','Оружие в магазинах','Часы'].includes(f.catalogGroup)).length+G.secretIndex.filter(o=>['Оружие в мире','Оружие в магазинах','Часы'].includes(o.rewardCatalogGroup)).length,'combined weapon/watch filter must be a union');
vm.runInContext("category=['Машины','Машины из контейнеров']",atlasScope);
assert.equal(vm.runInContext('atlasRows().length',atlasScope),G.finds.filter(f=>f.catalogActive&&['Машины','Машины из контейнеров'].includes(f.catalogGroup)).length,'combined car/container filter must be a union');
vm.runInContext("category=[]",atlasScope);assert.equal(vm.runInContext('atlasRows().length',atlasScope),0,'no checked categories must hide every marker');

const watchRefs=JSON.parse(readFileSync(new URL('../data/watch-localization.json',import.meta.url),'utf8'));
const watchRows=G.finds.filter(f=>f.catalogActive&&f.catalogGroup==='Часы');
assert.equal(new Set(watchRows.filter(f=>f.nameRu).map(f=>f.nameRu)).size,34,'unique localized watches');
for(const [id,names] of Object.entries(watchRefs.entries)){
 const f=watchRows.find(f=>f.id===id),media=watchRefs.models[names.nameRu];
 assert.equal(f.nameRu,names.nameRu,id);assert.equal(f.nameEn,names.nameEn,id);
 assert(f.photos.some(p=>p.url===media.path),id+': missing model render');
 const bytes=readFileSync(new URL('../'+media.path,import.meta.url));
 assert.equal(bytes.subarray(0,4).toString(),'RIFF',id);assert.equal(bytes.subarray(8,12).toString(),'WEBP',id);
}
for(const [from,to] of Object.entries(watchRefs.aliases)){
 for(const id of [from,to]){
  const save=C.cleanState({items:{[id]:'done'},missions:{}},G);C.syncCatalogMarks(save);
  assert.equal(save.items[from],'done');assert.equal(save.items[to],'done');
 }
}
vm.runInContext(html.match(/function browseSalon\(o\)\{[^\n]*\}/)[0],atlasScope);
vm.runInContext(html.match(/function atlasWatchBrandKey\(f\)\{[^\n]*\}/)[0],atlasScope);
vm.runInContext(html.match(/function atlasWatchBrandOptions\(\)\{[^\n]*\}/)[0],atlasScope);
const brandCounts=vm.runInContext('atlasWatchBrandOptions().map(f=>f.total).join(",")',atlasScope);
assert.equal(brandCounts,'12,13,9');
for(const key of ['bg','crowex','novak']){
 atlasScope.category=['Часы'];atlasScope.atlasSalonSelection={'Часы':['watch-brand:'+key]};
 const filtered=vm.runInContext('atlasRows()',atlasScope);
 assert(filtered.length>0&&filtered.every(r=>vm.runInContext('atlasWatchBrandKey',atlasScope)(r.o)==='watch-brand:'+key));
}
vm.runInContext("category=['Часы'];atlasSalonSelection={};query='Платина и синий'",atlasScope);
assert(vm.runInContext("atlasRows().some(r=>r.o.id==='watch-ashore-navy-chrono')",atlasScope),'Russian watch search');
vm.runInContext("query='Chronograph (Navy)'",atlasScope);
assert(vm.runInContext("atlasRows().some(r=>r.o.id==='watch-ashore-navy-chrono')",atlasScope),'original watch search');
vm.runInContext("query='';atlasSalonSelection={};category=[]",atlasScope);
console.log('Passed: 34 watch variants, local model photos, shared progress, brand filters and bilingual search.');


const robberyPoints=G.finds.filter(f=>f.robberyKind&&f.catalogActive),robberyKinds={bank:22,jewelry:35,payday:7};
assert(!('pawn' in context.window.VICE_ROBBERY_TYPES),'pawn shops merged into jewelry filter');
assert(!G.finds.some(f=>f.robberyKind==='pawn'),'no separate pawn-shop records');
for(const id of ["robbery-smash-n-grab-002","robbery-smash-n-grab-004","robbery-smash-n-grab-005","robbery-smash-n-grab-006","robbery-smash-n-grab-009","robbery-smash-n-grab-014","robbery-smash-n-grab-017","robbery-smash-n-grab-018","robbery-smash-n-grab-019","robbery-smash-n-grab-020","robbery-smash-n-grab-021","robbery-smash-n-grab-027","robbery-smash-n-grab-033","robbery-smash-n-grab-034","robbery-smash-n-grab-035"]) assert(robberyPoints.some(f=>f.id===id&&f.robberyKind==='jewelry'&&f.robberyType==='Ювелирные'),'merged legacy pawn location '+id);
assert(!('store' in context.window.VICE_ROBBERY_TYPES),'removed store filter');
assert(!G.finds.some(f=>f.robberyKind==='store'||/^robbery-(?:convenience|liquor)-store-\d+$/.test(f.id)),'removed store records');
assert.equal(G.retiredFindIds.length,87);
const retiredShop=G.retiredFindIds[0],retiredSave=C.cleanState({items:{[retiredShop]:'done'},missions:{}},G);assert.equal(retiredSave.items[retiredShop],'done','legacy save retained without store record');
assert(robberyPoints.some(f=>f.robberySafes.some(s=>s.codes.includes('7869'))),'preserve safe code from removed shop');
assert(robberyPoints.some(f=>f.robberySafes.some(s=>s.codes.includes('1739'))),'preserve reported safe code from removed shop');
assert(!robberyPoints.some(f=>f.photos.some(p=>/\/(?:gta6-)?(?:convenience-store|liquor-store)-\d+\.webp$/.test(p.url))),'retired shop images');
for(const [kind,n] of Object.entries(robberyKinds))assert.equal(robberyPoints.filter(f=>f.robberyKind===kind).length,n,kind+': robbery places incomplete');
assert(robberyPoints.filter(f=>f.robberyKind==='safe').length>=175,'standalone safes missing');
assert.equal(new Set(robberyPoints.map(f=>f.id)).size,robberyPoints.length);
assert(robberyPoints.every(f=>f.catalogGroup==='Ограбления'&&Number.isFinite(f.catalogMap.x)&&Number.isFinite(f.catalogMap.y)&&f.robberySafes.every(x=>x.codes.every(v=>/^\d{3,8}$/.test(v)))));
for(const [id,code] of [['smash-n-grab-027','1680'],['smash-n-grab-011','6815'],['smash-n-grab-007','0104']])assert.equal(robberyPoints.find(f=>f.sourceId===id)?.robberyStoryCode,code);
vm.runInContext("category=['Ограбления'];atlasSalonSelection={}",atlasScope);assert.equal(vm.runInContext('atlasRows().length',atlasScope),robberyPoints.length);
vm.runInContext("atlasSalonSelection={'Ограбления':['robbery-group:bank']}",atlasScope);assert.equal(vm.runInContext('atlasRows().length',atlasScope),22);
vm.runInContext("atlasSalonSelection={};category=[]",atlasScope);
const robberySave=C.cleanState({items:Object.fromEntries(robberyPoints.map(f=>[f.id,'done'])),missions:{}},G);assert(robberyPoints.every(f=>robberySave.items[f.id]==='done'),'robbery progress not preserved');
console.log('Passed: robbery catalogue, coordinates, type filters, story codes, independent progress.');

const robberyDataById=id=>robberyPoints.find(f=>f.sourceId===id);
const linkedRobberySafes=context.window.VICE_ROBBERY_SAFE_LINKS;
assert.equal(Object.keys(linkedRobberySafes).length,49);
for(const [from,to] of Object.entries(linkedRobberySafes)){
 const old=G.finds.find(f=>f.id===from),parent=G.finds.find(f=>f.id===to);
 assert(old&&!old.catalogActive&&parent?.catalogActive&&parent.robberyKind!=='safe');
 assert(old.robberySafes.every(x=>parent.robberySafes.some(y=>x.id===y.id&&x.codes.every(c=>y.codes.includes(c)))));
 const save=C.cleanState({items:{[from]:'done'},missions:{}},G);C.syncCatalogMarks(save);assert.equal(save.items[to],'done');
}
assert.equal(linkedRobberySafes['robbery-safe-117'],'robbery-smash-n-grab-003');
assert.equal(linkedRobberySafes['robbery-safe-170'],'robbery-bank-002');
assert.equal(linkedRobberySafes['robbery-safe-172'],'robbery-bank-023');
assert(robberyPoints.filter(f=>f.robberyKind==='bank').every(f=>f.robberySafes.length>0),'Each bank has its associated safes');
for(const bank of robberyPoints.filter(f=>f.robberyKind==='bank')){
 const anchor=bank.robberySafes.find(s=>s.id===bank.robberyBankAnchor)?.sourceMap;
 assert(anchor&&bank.robberyBankMapOriginal,bank.id+': interior-safe anchor missing');
 assert.equal(bank.catalogMap.x,anchor.x);assert.equal(bank.catalogMap.y,anchor.y);
 assert.equal(bank.catalogMap.id,bank.robberyBankMapOriginal.id,'bank map ID changed');
 assert(Math.hypot(anchor.x-bank.robberyBankMapOriginal.x,anchor.y-bank.robberyBankMapOriginal.y)<40,'bank anchor too far');
}
for(const [from,to] of Object.entries({"robbery-safe-from-liquor-store-008":"robbery-safe-053","robbery-safe-from-convenience-store-050":"robbery-safe-169","robbery-safe-051":"vr-watch","robbery-safe-045":"watch-ashore-navy","robbery-safe-102":"breakfast-watch","robbery-safe-305":"blackeagle"}))assert.equal(context.window.VICE_CATALOG.aliases[from],to);
const hideoutSafeOwners=context.window.VICE_HIDEOUT_SAFE_OWNERS;
assert.equal(hideoutSafeOwners['robbery-safe-016'],'gas');
assert.equal(Object.keys(hideoutSafeOwners).length,5);
for(const [id,owner] of Object.entries(hideoutSafeOwners)){
 const f=G.finds.find(f=>f.id===id),g=G.gangs.find(g=>g.id===owner),slot=g.loot.findIndex(x=>/сейф/i.test(x));
 assert(f&&!f.catalogActive&&f.hideoutSafeOwner===owner&&slot>=0);
 const key='loot:'+owner+':'+slot;assert.equal(context.window.VICE_HIDEOUT_LINKS[key],id);
 assert(!robberyPoints.some(f=>f.id===id));
 assert((f.photos||[]).every(p=>g.photos.some(q=>q.url===p.url)));
 const save=C.cleanState({items:{[id]:'done'},missions:{}},G);assert.equal(save.items[id],'done');
 const prior=C.cleanState({items:{},missions:{[key]:true}},G);assert.equal(prior.missions[key],true);
}

const animalGang=G.gangs.find(g=>g.id==='animals'),animalStash=G.finds.find(f=>f.id==='robbery-safe-061');
assert(!animalStash.catalogActive&&animalGang.loot.length===2);
assert.equal(context.window.VICE_HIDEOUT_LINKS['loot:animals:0'],'robbery-safe-040');
assert.equal(context.window.VICE_HIDEOUT_LINKS['loot:animals:1'],'robbery-safe-061');
assert(animalStash.photos.every(p=>animalGang.photos.some(q=>q.url===p.url)));
const animalState=C.cleanState({items:{'robbery-safe-061':'done'},missions:{}},G);C.syncCatalogMarks(animalState);
assert.equal(animalState.items['robbery-safe-061'],'done');assert.notEqual(animalState.items['robbery-safe-040'],'done');
assert(robberyDataById('smash-n-grab-003').robberySafes.some(s=>s.codes.includes('1237')));
assert(!robberyDataById('safe-117'));
assert(robberyDataById('safe-135'),'unrelated nearby studio safe remains separate');
assert(robberyDataById('safe-140'),'uncertain Decor Plaza safe remains separate');

assert.deepEqual(Array.from(robberyDataById('smash-n-grab-014').robberySafePlan),['keypad','key']);
assert.deepEqual(Array.from(robberyDataById('smash-n-grab-022').robberySafePlan),['keypad']);
assert.equal(robberyDataById('smash-n-grab-022').robberyJob.value,'1632');
assert.equal(robberyDataById('smash-n-grab-023').robberyJob.value,'7256');
assert.equal(robberyDataById('smash-n-grab-024').robberyJob.value,'0502');
assert.equal(robberyDataById('safe-140').robberySafes[0].codes[0],'9010');
const robberyRenderSource=html.slice(html.indexOf('function robberySafeDetails('),html.indexOf('\nfunction findCard(f)',html.indexOf('function robberySafeDetails(')));
const robberyRender=new Function('state','vrAccessCodes','esc','photoGallery','mapAction','vrLootGlyph',robberyRenderSource+';return robberyMapCard')({items:{}},rows=>rows.map(r=>r.label+' '+r.value).join(' '),String,()=>'',()=>'',()=>'');
const fastCashCard=robberyRender(robberyDataById('smash-n-grab-014'));
assert(fastCashCard.includes('3476')&&!/Добыча|Два сейфа|vr-robbery-loot|Сейф 1|Сейф 2|>Кодовый<|>Без кода</.test(fastCashCard));
const uncodedBusiness=robberyPoints.find(f=>f.robberyKind!=='safe'&&!f.robberyJob&&!f.robberyStoryCode&&!f.robberyFixedCode&&!f.robberyReportedCodes?.length&&!f.robberySafes.some(s=>s.codes.length));
assert(uncodedBusiness&&!/vr-robbery-loot|Код сейфа|Сообщавшийся код|Код ищи на месте|Код не нужен/.test(robberyRender(uncodedBusiness)));
assert(robberyRender(robberyDataById('bank-002')).includes('4519')&&robberyRender(robberyDataById('bank-023')).includes('6749'),'bank safe codes must appear in card');
for(const id of ['safe-150','safe-236','safe-278'])assert(robberyDataById(id),'do not merge unresolved neighbouring safe '+id);
const noCodeCard=robberyRender(robberyDataById('safe-103'));
assert(!/Сейфы<\/h4>|Без кода|Код не нужен|Код на месте|Код сейфа/.test(noCodeCard));
const codedCard=robberyRender(robberyDataById('safe-140'));
assert(codedCard.includes('9010')&&!codedCard.includes('Сейфы</h4>'));
for(const f of robberyPoints)assert(robberyRender(f).includes('data-item="'+f.id+'"'));
console.log('Passed: named safe plans, mission combinations, minimal standalone cards.');



assert(!html.includes('src="data/clothing-map.js'),'clothing map must not be loaded');
assert(!html.includes("['clothes','Одежда']"),'clothing catalog must not be visible');
vm.runInContext("category=['Магазины одежды'];query='';findOnly='Все'",atlasScope);assert.equal(vm.runInContext('atlasRows().length',atlasScope),0,'removed clothing shops must not appear on map');
assert(G.secrets.some(s=>s.id==='secret-scared-shit-coveralls'),'unique bonus costume retained in secrets');
assert(html.includes('id="vr-back-to-top"'),'long list return-to-top control');
console.log('Passed: clothing removal, bonus costume and return-to-top control.');
console.log('Passed: 11 character galleries, 490 local images, map tiles, atlas categories and search.');

const vehicleMedia=context.window.VICE_VEHICLE_MEDIA;
const transport=G.finds.filter(f=>vehicleMedia[f.id]);
for(const f of transport){
 assert(vehicleMedia[f.id],`${f.id}: vehicle media missing`);
 assert(f.photos.length&&/^assets\/(vehicles|catalog)\//.test(f.photos[0].url),`${f.id}: local photograph missing`);
 const bytes=readFileSync(new URL('../'+f.photos[0].url,import.meta.url));
 assert(bytes.subarray(0,4).toString()==='RIFF'||bytes[0]===255&&bytes[1]===216,`${f.id}: invalid photograph`);
 if(f.vehiclePhotoScope==='model'&&f.photos[0].url.startsWith('assets/vehicles/'))assert(f.photos[0].caption.includes('не подтверждена')||f.photos[0].caption.includes('требует проверки'),`${f.id}: model photo needs explicit qualification`);
}
const A=context.window.ViceAtlas;
for(const size of [[390,740],[1024,800]])for(const scale of [.2,1,3]){
 const camera={x:1700,y:1900,scale},point={x:123,y:234},next=A.zoomAt(camera,...size,point,1.3);
 for(const [axis,index] of [['x',0],['y',1]])assert(Math.abs(camera[axis]+(point[axis]-size[index]/2)/scale-next[axis]-(point[axis]-size[index]/2)/next.scale)<1e-8,'atlas zoom focal point moved');
}
const crowded=Array.from({length:120},(_,i)=>({key:String(i),x:100+i%12*5,y:100+Math.floor(i/12)*5}));
const grouped=A.clusters(crowded,.5,'7');assert(grouped.some(g=>g.length===1&&g[0].key==='7'),'selected marker must stay independently visible');assert.equal(grouped.flat().length,120);
const labels=A.labelLayout(crowded.map(p=>({...p,width:120})),390,740);const boxes=labels.map(l=>{const p=crowded.find(p=>p.key===l.key);return {x:l.side>0?p.x+22:p.x-142,y:p.y-14,w:120,h:28}});
for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert(!(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y),'atlas labels overlap')}
for(const key of context.window.VICE_ATLAS_DATA.tiles)assert(readFileSync(new URL('../assets/map/'+key.replaceAll('/','-')+'.webp',import.meta.url)).length,'missing local atlas detail');
assert(!html.match(/function mapThumb\(owner,kind\)\{[^\n]*<img/),'nested map preview returned');
assert(/function navigateAtlas\(kind,id(?:,source=null)?\)/.test(html)&&html.includes('navigateAtlas(kind,id,n)'),'unified map routing missing');
console.log(`Passed: ${transport.length} vehicle photographs, local map detail, clusters, label collisions and zoom anchors.`);

// Extra images must refer to existing finds and local files, with explicit provenance.
const placeMedia=readFileSync(new URL('../data/place-media.js',import.meta.url),'utf8');
const placesContext=vm.createContext({window:{GUIDE:G}});vm.runInContext(placeMedia,placesContext);
for(const [id,p] of Object.entries(placesContext.window.VICE_PLACE_MEDIA)){
 assert(G.finds.some(f=>f.id===id),id+': orphan place photograph');
 assert(p.image.startsWith('assets/photos/places/'),id+': external place image');
 assert(readFileSync(new URL('../'+p.image,import.meta.url)).length>1000,id+': empty photograph');
 assert(p.source.startsWith('https://')&&p.caption,id+': missing photograph provenance');
}
console.log('Passed: 10 additional local gameplay photographs with source captions.');

const raceRows=G.finds.filter(f=>f.raceTracker);
assert.equal(raceRows.filter(f=>f.raceTracker.type==='race').reduce((n,f)=>n+f.raceTracker.events.length,0),40);
assert.equal(raceRows.filter(f=>f.raceTracker.type==='challenge').length,13);
for(const f of raceRows){assert(Number.isFinite(f.catalogMap.x)&&Number.isFinite(f.catalogMap.y),f.id);assert.equal(new Set(f.raceTracker.events.map(e=>e.id)).size,f.raceTracker.events.length,f.id);}
const raceProgress=C.cleanState({items:{},missions:{'extra-race-place:race-gellhorn:1:2':true}},G);
assert.equal(raceProgress.missions['extra-race-place:race-gellhorn:1:2'],true);
console.log('Passed: 40 races, 13 challenges, coordinates and placement persistence.');
const catalog=context.window.VICE_CATALOG;
assert.equal(catalog.groups.length,18);for(const group of ['Гонки','Гоночные испытания','Сканы WAiNK','Журналы, книги и комиксы','Коллекционные карточки','Уникальная одежда','Мотоциклы и велосипеды','Воздушный транспорт','Водный транспорт','Секреты и бонусы','Ограбления'])assert(catalog.groups.includes(group),group);
assert.equal(new Set(catalog.rows.map(r=>r.id)).size,catalog.rows.length,'duplicate collection IDs');
assert(catalog.rows.length>=500,'expanded collection missing');
assert(catalog.rows.every(r=>catalog.groups.includes(r.catalogGroup)),'unrequested category returned');
for(const r of catalog.rows){const f=G.finds.find(f=>f.id===r.id);assert(f&&(f.catalogActive||f.catalogDuplicateOf===r.duplicateOf||f.catalogExcluded===r.excluded),r.id+': catalogue item missing or improperly hidden');if(r.image)assert(readFileSync(new URL('../'+r.image,import.meta.url)).length>1000,r.id+': missing local image');}
for(const category of ['standout-vehicle','unique-weapon','luxury-watch']){
 const snapshot=JSON.parse(readFileSync(new URL('../data/catalog-source.json',import.meta.url),'utf8'));
 for(const point of snapshot.rows.filter(p=>p.category===category))assert(catalog.rows.some(r=>r.sourceId===point.id),point.id+': source point omitted');
}
for(const slug of ['fathom-fr36','karin-feroci-98','emperor-vectre'])assert(catalog.rows.filter(r=>r.id.startsWith('requested-'+slug)).length>=4,slug+': parking locations missing');
assert(catalog.rows.filter(r=>r.catalogGroup==='Машины из контейнеров').length>=24,'container vehicles missing');
assert(!html.match(/atlasShowCard\(\);atlasFocus\(o\)/),'tapping marker moves camera again');
console.log('Passed: eleven focused categories, complete imported point set, requested models, local photographs and 24 container-vehicle entries.');

// Duplicate cards retain IDs and reversible completion across old and canonical saves.
for(const [from,to] of Object.entries(catalog.duplicates)){
 const old=G.finds.find(f=>f.id===from);assert(!old.catalogActive||(from==='exp-openmap-clothing-pickups-060'&&old.maskLocationIds?.includes(to)),from+': duplicate must be hidden unless it is a separate pickup location');assert(G.finds.find(f=>f.id===to).catalogActive,to);
 for(const id of [from,to]){
  const state=C.cleanState({items:{[id]:'done'},missions:{}},G);C.syncCatalogMarks(state);assert.equal(state.items[to],'done');
  const previous=C.changeMarks(state,[['items',to,'todo']]);C.syncCatalogMarks(state);assert.equal(state.items[from],'todo');assert.equal(state.items[to],'todo');
  C.revertMarks(state,previous);assert.equal(state.items[from],'done');assert.equal(state.items[to],'done');
 }
}
const active=G.finds.filter(f=>f.catalogActive),norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){const a=active[i],b=active[j],ma=a.catalogMap||a.map||a.onlineMap,mb=b.catalogMap||b.map||b.onlineMap;if(a.baseModel||b.baseModel||norm(a.name)!==norm(b.name)||!ma||!mb)continue;assert(Math.hypot(ma.x-mb.x,ma.y-mb.y)>200,'Repeated nearby special item: '+a.name)}
assert.equal(G.finds.filter(f=>f.catalogActive&&/sultan/i.test(f.name)).length,1,'Moses Sultan must have one catalogue card');assert(!G.finds.find(f=>f.id==='sultan').catalogActive);assert(G.finds.find(f=>f.id==='catalog-standout-vehicle-200').catalogActive);
console.log('Passed: '+Object.keys(catalog.duplicates).length+' audited duplicates hidden, legacy saves and undo preserved, distinct spawn locations retained.');

// Restored guides must remain reachable and visible in collection mode.
const atlasCss=readFileSync(new URL("../assets/atlas-v2.css",import.meta.url),"utf8");
for(const view of ["secrets"]){assert(html.includes(`data-view="${view}"`),view+": menu link missing");assert(!atlasCss.includes(`body.collection-app [data-view="${view}"]`),view+": hidden by collection stylesheet")}
assert(html.includes('data-secret-section')&&!html.includes('class="nav" data-view="gangs"'));console.log("Passed: secret and glitch guides share one visible navigation section.");

// Exhaustive provenance and category coverage for every current map marker.
// Focused routes deliberately show even previously completed steps and ignore unrelated filters.
const routeScope=vm.createContext({G,state:{items:{ufo:'done'}},category:['Машины'],findOnly:'Не найдено',query:'',atlasSelection:{kind:'find',id:'ufo'},mediaOwner:(kind,id)=>G.finds.find(f=>f.id===id),statBySecret:new Set(),window:{VICE_CATALOG:{groups:['Машины']},VICE_HIDEOUT_LINKS:{},VICE_HIDEOUT_ALIASES:{}},atlasMarkDone:()=>false,atlasSecretSelection:null,atlasSalonSelection:{},atlasSecretOptions:()=>[],statMap:[],communityMoved:{}});
for(const name of ['atlasRowsBase','atlasRows','hideoutRows','activeSecretRoute','routeNumber']){const source=name==='atlasRowsBase'?html.slice(html.indexOf('function atlasRowsBase(){'),html.indexOf('\nfunction atlasRows(){')):(name==='atlasRowsBase'?html.slice(html.indexOf('function atlasRowsBase(){'),html.indexOf('\nfunction atlasRows(){')):html.match(new RegExp('function '+name+'\\([^\\n]+'))[0]);vm.runInContext(source,routeScope)}
assert.equal(vm.runInContext('JSON.stringify(atlasRows().map(r=>[r.o.id,routeNumber(r.o.id)]))',routeScope),JSON.stringify([['secret-ufo-road',1],['ufo',5]]));
vm.runInContext("atlasSelection={kind:'find',id:'flush'}",routeScope);
assert.equal(vm.runInContext('JSON.stringify(atlasRows().map(r=>r.o.id))',routeScope),JSON.stringify(G.secretRoutes['secret-flush']));
vm.runInContext('atlasSelection=null',routeScope);
assert.equal(vm.runInContext('atlasRows().length',routeScope),G.finds.filter(f=>f.catalogActive&&f.catalogGroup==='Машины').length);
for(const ids of Object.values(G.secretRoutes)){assert.equal(new Set(ids).size,ids.length);assert(ids.every(id=>G.finds.find(f=>f.id===id)?.catalogActive))}
console.log('Passed: focused route isolation, UFO step 5, ordered flush route, filter restoration and canonical route IDs.');
// Salon filters use existing stable catalogue IDs and remain separate from player progress.
const salonScope=vm.createContext({G,window:context.window,state:{items:{}},category:[],atlasSecretSelection:null,atlasSalonSelection:{},atlasSoloPrevious:null,atlasSelection:null,findOnly:'Все',query:'',atlasSalonCategories:['Тату-салоны','Салоны красоты'],atlasDetailCategories:[],activeSecretRoute:()=>null,statBySecret:new Set(),statMap:[],communityMoved:{},atlasMarkDone:()=>false,atlasSecretOptions:()=>[],atlasSalonExpanded:new Set(),atlasSecretCategory:'Секреты и бонусы',esc:String,atlasIcon:()=>'<svg/>'});
for(const name of ['atlasRowsBase','atlasRows','hideoutRows','atlasSelectedCategories','atlasSalonOptions','atlasSalonSelected','atlasSalonSet','atlasSalonFilterHtml','atlasSoloActive','atlasSoloApply','atlasSoloRestore','atlasSoloButton'])vm.runInContext((name==='atlasRowsBase'?html.slice(html.indexOf('function atlasRowsBase(){'),html.indexOf('\nfunction atlasRows(){')):html.match(new RegExp('function '+name+'\\([^\\n]+'))[0]),salonScope);
vm.runInContext(`
const t=atlasSalonOptions(atlasSalonCategories[0]),h=atlasSalonOptions(atlasSalonCategories[1]);
atlasSalonSet(atlasSalonCategories[0],new Set([t[0].id]));
atlasSalonSet(atlasSalonCategories[1],new Set([h[0].id,h[1].id]));
const before=atlasRows().map(r=>r.o.id);
atlasSoloApply('salon',h[2].id);
const isolated=atlasRows().map(r=>r.o.id);
atlasSoloRestore();
const after=atlasRows().map(r=>r.o.id);
const rendered=atlasSalonFilterHtml(atlasSalonCategories[0],'tattoo');
`,salonScope);
assert.equal(vm.runInContext('t.length',salonScope),11);
assert.equal(vm.runInContext('h.length',salonScope),18);
assert.equal(vm.runInContext('before.length',salonScope),3);
assert.equal(vm.runInContext('JSON.stringify(isolated)',salonScope),vm.runInContext('JSON.stringify([h[2].id])',salonScope));
assert.equal(vm.runInContext('JSON.stringify(before)',salonScope),vm.runInContext('JSON.stringify(after)',salonScope));
assert.equal(vm.runInContext('(rendered.match(/data-atlas-salon="/g)||[]).length',salonScope),11);
assert(html.includes('class="vr-search-icon"')&&html.includes('id="vr-search-and-salon-polish"'));
console.log('Passed: 29 salon filters, individual selection, solo mode, restoration and shared search markup.');
await import('./marker-audit.mjs');

// Explicit side-mission classification overrides the old imported tracker flag.
for(const id of ['side189','side194','billy','m64']){
 const mission=G.missions.find(m=>m.id===id);assert.equal(mission.type,'Побочное');
 assert(!C.storyRoute(G).some(m=>m.id===id),id+': side mission leaked into the story route');
}

await import('./atlas-webgl.mjs');

await import('./map-cache.mjs');

await import('./beauty.mjs');


// Chapter-safety presentation must never create new progress IDs or duplicate checks.
assert.equal(Object.keys(G.chapterSafetyGroups).length,5);
for(const [ch,groups] of Object.entries(G.chapterSafetyGroups)){
 const f=new Set(),j=new Set(),d=G.safety[ch];
 for(const group of groups){
  if(group.anchor)assert(G.missions.some(m=>m.id===group.anchor),group.anchor);
  if(group.after)assert(G.missions.some(m=>m.id===group.after),group.after);
  for(const id of group.items||[]){assert(d.items.includes(id),ch+' unexpected safety item '+id);assert(!f.has(id),ch+' duplicate safety item '+id);f.add(id)}
  for(const id of group.jobs||[]){assert(d.jobs.includes(id),ch+' unexpected safety job '+id);assert(!j.has(id),ch+' duplicate safety job '+id);j.add(id)}
 }
}
const badDriver=G.missions.find(m=>m.id==='m120');
assert(badDriver.dependencyIds.includes('m117'));assert(!badDriver.dependencyIds.includes('m137'));
assert(badDriver.routeOrder<G.missions.find(m=>m.id==='m137').routeOrder);
assert(G.chapterSafetyGroups[4].some(x=>x.anchor==='m137'&&x.phase==='before'&&x.jobs.includes('m120')));
console.log('Passed: structured chapter checks, unique existing IDs and consistent Bad Driver deadline.');

assert(!G.safety[2].items.includes('alvan-glasses'),'optional investigation must not be a chapter deadline');
assert(G.missions.find(m=>m.id==='side172').items.includes('alvan-glasses'),'investigation retains its own reminder');

const preClub=C.upcomingSafety(at(route[route.findIndex(m=>m.id==='m117')-1].id),G);
assert.equal(preClub.next.id,'m117');
assert(!preClub.jobs.includes('m120')&&!preClub.active.some(w=>w.todo.includes('m120')));
assert(!preClub.before.includes('jack-sheepe')&&!preClub.during.includes('francisco'));
const postClub=at('m117'),pc=C.upcomingSafety(postClub,G);
assert(pc.active.some(w=>w.todo.includes('m120')));
postClub.missions.m120=true;
assert(!C.upcomingSafety(postClub,G).active.some(w=>w.todo.includes('m120')));
assert(C.upcomingSafety(postClub,G).active.some(w=>w.todo.includes('mf-felipe-gift')));
const planPower=C.missionSafetyPlan(at('m135'),G,G.missions.find(m=>m.id==='m137'));
assert(planPower.jobs.includes('m120')&&!planPower.before.includes('felipe'));
const planAirport=C.missionSafetyPlan(at('m143'),G,G.missions.find(m=>m.id==='m144'));
assert(planAirport.during.includes('francisco')&&!planAirport.before.includes('jack-sheepe'));
assert(!html.includes('html=chapterSafety('));
console.log('Passed: automatic mission-specific checks, availability windows and no chapter-wide panel.');

assert(!G.missions.find(m=>m.id==='m120').items.includes('felipe'));
assert(G.missions.find(m=>m.id==='mf-felipe-gift').items.includes('felipe'));

// Mission photos are matched by existing stable mission IDs, and new media is always local.
for(const [id,p] of Object.entries(context.window.VICE_MISSION_MEDIA||{})){
 const m=G.missions.find(x=>x.id===id);assert(m&&m.trackerImage===p.path&&m.trackerImageKind==='mission',id);
 assert(/^assets\/mission-photos\/[a-z0-9-]+\.webp$/.test(p.path),id);
 assert(['https://gamemapa.com/ru/gta-6/tools/missions/','https://grandsix.gg/ru/walkthrough/','https://paradrew.com/ru/gta-6/walkthrough/','https://gtatown.com/ru/track/missions/','https://gamemapa.com/ru/gta-6/tools/strangers/','https://heistatlas.com/ru/database/missions/','https://clutchbase.app/gta6/guides/','https://allthings.how/gta-6-','https://www.watchpreviously.com/news/gta-6-walkthrough/','https://metaforge.app/gta-6/','https://howtovideogame.com/gta-6-'].some(url=>p.page.startsWith(url)),id);
 const bytes=readFileSync(new URL('../'+p.path,import.meta.url));assert.equal(bytes.subarray(0,4).toString(),'RIFF',id);assert.equal(bytes.subarray(8,12).toString(),'WEBP',id);
}

// Weapon shops retain the existing per-item identifiers and group only map pins.
const shopWeapons=G.finds.filter(f=>f.catalogActive&&f.catalogGroup==='Оружие в магазинах');
assert.equal(shopWeapons.length,28);assert.equal(new Set(shopWeapons.map(f=>f.weaponShop)).size,24);
// Scarface's Little Friend W-10 is a linked reward, not a second map point.
assert.equal(G.finds.filter(f=>f.catalogActive&&f.catalogGroup==='Оружие в мире').length,103);
const mergedScarfaceWeapon=G.finds.find(f=>f.id==='catalog-unique-weapon-011');assert(mergedScarfaceWeapon&&!mergedScarfaceWeapon.catalogActive&&mergedScarfaceWeapon.mergedSecretId==='gps-43');assert.equal(G.secretIndex.find(x=>x.id==='gps-43').rewardFindId,mergedScarfaceWeapon.id);
for(const id of ['049','050','053','056','060','063','064','066','067','068']){
 const f=shopWeapons.find(x=>x.id==='catalog-unique-weapon-'+id);assert(f&&f.weaponShopName,'missing shop classification '+id);
}
for(const f of G.finds.filter(f=>f.catalogActive&&f.catalogGroup==='Оружие в мире')){
 assert(!/прода[её]тся только|прода[её]тся в|sold only at|sold at/i.test([f.where,f.descriptionEN].join(' ')),'sale classified as world: '+f.id);
}
assert.equal(shopWeapons.filter(f=>f.weaponShop==='phils').length,2);
assert.equal(shopWeapons.filter(f=>f.weaponShop==='black-eagle').length,2);
assert(shopWeapons.every(f=>f.catalogMap&&f.weaponShopName));

// Regression: extra hideout progress must survive serialization, import and undo.
const smallFarm=G.hideoutExtras.find(x=>x.id==='small-weed-farm');
assert(smallFarm,'small weed farm missing');
const farmKey='extra-'+smallFarm.id;
const farmState=C.cleanState({items:{},missions:{[farmKey]:true}},G);
assert.equal(farmState.missions[farmKey],true);
const farmUndo=C.changeMarks(farmState,[['missions',farmKey,false]]);
assert.equal(farmState.missions[farmKey],false);
C.revertMarks(farmState,farmUndo);
assert.equal(C.cleanState(JSON.parse(JSON.stringify(farmState)),G).missions[farmKey],true);
console.log('Passed: extra hideout save/import and undo regression');
const futureSave=C.cleanState({items:{'future-catalog-item':'done'},missions:{'future-mission':true},counters:{'future-collection':4}},G);
assert.equal(futureSave.items['future-catalog-item'],'done');
assert.equal(futureSave.missions['future-mission'],true);
assert.equal(futureSave.counters['future-collection'],4);
const verdant=G.finds.find(f=>f.nameEn==='Verdant Shades');
assert(verdant,'Verdant Shades missing');
assert.equal(C.cleanState(JSON.parse(JSON.stringify({items:{[verdant.id]:'done'},missions:{}})),G).items[verdant.id],'done');
assert(html.includes('vice-route-recovery-v1'),'local recovery backup required');
console.log('Passed: unknown progress and Verdant Shades survive catalog migration');


const raceGuide=context.window.VR_RACE_GUIDE;
for(const f of G.finds.filter(f=>f.raceTracker)){
 const info=raceGuide[f.id];assert.equal(info.length,f.raceTracker.events.length,f.id);
 for(const v of info)assert(f.raceTracker.type==='race'?v.rating&&v.surface&&v.cars:v.target&&v.cars,f.id);
}
assert.equal(G.finds.filter(f=>f.raceTracker?.type==='challenge'&&raceGuide[f.id][0].red).length,7);
assert(!html.includes('jason-lucia-robbery'),'cropped loading artwork must remain excluded');
assert(html.includes("'Часы','Гонки','Гоночные испытания']")&&html.includes('data-atlas-salon-expand')&&html.includes('vr-race-row'),'standard expandable race filters and compact controls');
const raceWebgl=readFileSync(new URL('../assets/atlas-webgl.js',import.meta.url),'utf8');
assert.equal((raceWebgl.match(/'hideout','race','race-challenge','car'/g)||[]).length,2,'race icon registration and type lookup');
console.log('Passed: race guide, unlock targets, compact controls and WebGL race icons.');

assert(!html.includes('Как исправить результат'),'race correction hint must stay removed');
assert(html.includes("['1 место','2 место','3 место']"),'race placement options must be podium only');
