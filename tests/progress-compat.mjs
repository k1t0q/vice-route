import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const baseline='7b74e4f2bec76760787485f4b24676873b742224';
const read=(path,rev)=>rev?execFileSync('git',['show',rev+':'+path],{encoding:'utf8',maxBuffer:128*1024*1024}):readFileSync(new URL('../'+path,import.meta.url),'utf8');
function load(rev){
 const html=read('index.html',rev),context=vm.createContext({window:{},matchMedia:()=>({matches:false})});
 for(const script of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
  const src=script[1].match(/\bsrc="([^"]+)"/);
  if(!src&&script[2].includes('window.VRBootCoverUrl=')&&script[2].includes('document.head.append(preload)'))continue;
  vm.runInContext(src?read(src[1].split('?')[0],rev):script[2],context);
  if(context.window.GuideCore)break;
 }
 return {html,G:context.window.GUIDE,C:context.window.GuideCore};
}
const {html,G,C}=load();
assert(html.includes("localStorage.getItem('vice-route-v1')"),'Saved progress reader changed');
assert(html.includes("localStorage.setItem('vice-route-v1'"),'Saved progress writer changed');
const previous=process.env.PREVIOUS_REVISION||'';
const refs=[...new Set([baseline,...(/^[a-f0-9]{40}$/.test(previous)&&!/^0+$/.test(previous)?[previous]:[])])];
for(const ref of refs){
 const {G:old}=load(ref);
 const saved={items:{},missions:{},counters:{},notes:{},queue:[],current:old.missions[0].id};
 for(const f of old.finds)saved.items[f.id]='done';
 for(const m of old.missions){saved.missions[m.id]=true;saved.notes[m.id]='Legacy note '+m.id;for(const stage of m.stages||[])saved.missions['stage:'+m.id+':'+stage.id]=true;}
 for(const secret of old.secrets)saved.missions[secret.id]=true;
 for(const secret of old.secretIndex)saved.missions['secret-'+secret.id]=true;
 for(const gang of old.gangs){saved.missions['gang-'+gang.id]=true;const next=G.gangs.find(g=>g.id===gang.id);assert(next,'Gang removed: '+gang.id);assert.equal(JSON.stringify(next.loot.slice(0,gang.loot.length)),JSON.stringify(gang.loot),'Loot indices changed: '+gang.id);gang.loot.forEach((_,i)=>saved.missions['loot:'+gang.id+':'+i]=true);}
 for(const c of [...old.collections,...old.cardSets])saved.counters[c.id]=c.total;
 saved.queue=[...old.missions.slice(0,5).map(m=>'mission:'+m.id),...old.finds.slice(0,5).map(f=>'find:'+f.id),...old.gangs.slice(0,5).map(g=>'gang:'+g.id)];
 const restored=C.cleanState(JSON.parse(JSON.stringify(saved)),G);
 for(const bucket of ['items','missions','counters','notes'])for(const [id,value] of Object.entries(saved[bucket]))assert.equal(restored[bucket][id],value,'Progress lost: '+bucket+'/'+id);
 assert.equal(JSON.stringify(restored.queue),JSON.stringify(saved.queue),'Route lost');assert.equal(restored.current,saved.current,'Current mission lost');
 for(const m of old.missions){const next=G.missions.find(x=>x.id===m.id);assert(next,'Mission removed: '+m.id);for(const stage of m.stages||[])assert(next.stages?.some(s=>s.id===stage.id),'Stage removed: '+m.id+'/'+stage.id);}
 console.log('Passed: legacy progress preserved from '+ref.slice(0,12));
}

const empty=C.cleanState({items:{},missions:{}},G),baseProgress=JSON.stringify(C.progress(empty,G));
const hideouts=[...G.gangs,...(G.hideoutExtras||[])];
assert(hideouts.length>0);
for(const g of hideouts){const key='personal:stealth:'+g.id;C.changeMarks(empty,[['missions',key,true]]);}
const restoredStealth=C.cleanState(JSON.parse(JSON.stringify(empty)),G);
for(const g of hideouts)assert.equal(restoredStealth.missions['personal:stealth:'+g.id],true,'Stealth mark lost: '+g.id);
assert.equal(JSON.stringify(C.progress(restoredStealth,G)),baseProgress,'Personal challenges must not affect regular progress');
const key='personal:stealth:'+hideouts[0].id,undo=C.changeMarks(restoredStealth,[['missions',key,false]]);
assert.equal(C.cleanState(restoredStealth,G).missions[key],false);
C.revertMarks(restoredStealth,undo);assert.equal(restoredStealth.missions[key],true);
const unknownStealth=C.cleanState({items:{},missions:{'personal:stealth:invalid-id':true}},G);assert.equal(unknownStealth.missions['personal:stealth:invalid-id'],true,'Unknown legacy marks are retained');assert.equal(JSON.stringify(C.progress(unknownStealth,G)),baseProgress,'Unknown marks must not count towards progress');
console.log('Passed: independent stealth marks, persistence and undo for '+hideouts.length+' hideouts');

const hideoutFns=['hideoutLootComplete','hideoutDone'].map(name=>{const line=html.split('\n').find(l=>l.startsWith('function '+name+'('));assert(line,'Missing '+name);return line}).join('\n');
const gang=G.gangs.find(g=>g.loot.length>0),challenge='personal:stealth:'+gang.id,marks={missions:{}};
const hideoutContext=vm.createContext({state:marks,hideoutLootDone:(g,i)=>!!marks.missions['loot:'+g.id+':'+i]});
vm.runInContext(hideoutFns,hideoutContext);
assert.equal(hideoutContext.hideoutDone(gang),false);
marks.missions[challenge]=true;assert.equal(hideoutContext.hideoutDone(gang),false,'Stealth alone must not finish loot');
delete marks.missions[challenge];gang.loot.forEach((_,i)=>marks.missions['loot:'+gang.id+':'+i]=true);
assert.equal(hideoutContext.hideoutLootComplete(gang),true);assert.equal(hideoutContext.hideoutDone(gang),false,'Loot alone must remain outstanding');
marks.missions[challenge]=true;assert.equal(hideoutContext.hideoutDone(gang),true);
marks.missions[challenge]=false;assert.equal(hideoutContext.hideoutDone(gang),false);assert.equal(hideoutContext.hideoutLootComplete(gang),true);
console.log('Passed: hideouts require both loot and stealth completion');

// The parking event and its three existing weapons share one route and saved marks.
const parkingRoute=['washington-ufo-start','catalog-unique-weapon-014','catalog-unique-weapon-015','catalog-unique-weapon-016'];
assert.deepEqual(Array.from(G.secretRoutes['secret-washington-ufo']),parkingRoute);
for(const id of parkingRoute){
 const f=G.finds.find(f=>f.id===id);
 assert(f&&f.secretParent==='secret-washington-ufo','Missing parking route member: '+id);
 assert(Number.isFinite((f.catalogMap||f.map).x),'Missing existing route position: '+id);
}
const parkingSave=C.cleanState({items:Object.fromEntries(parkingRoute.slice(1).map(id=>[id,'done'])),missions:{'secret-washington-ufo-start':true}},G);
for(const id of parkingRoute)assert.equal(parkingSave.items[id],'done','Parking route mark lost: '+id);
assert.equal(parkingSave.missions['secret-washington-ufo-start'],true);
assert(G.finds.filter(f=>parkingRoute.includes(f.id)&&f.catalogGroup==='Оружие в мире').length===3,'Weapon categories changed');
console.log('Passed: parking UFO route reuses three weapons and preserves event/weapon marks');

// Scarface's event and weapon now open one card and share reversible saved marks.
const scarface=G.secretIndex.find(x=>x.id==='gps-43');
const littleFriend=G.finds.find(x=>x.id==='catalog-unique-weapon-011');
assert(scarface&&littleFriend,'Scarface legacy IDs must remain available');
assert.equal(littleFriend.catalogActive,false,'Duplicate weapon pin is still active');
assert.equal(littleFriend.mergedSecretId,scarface.id);
assert.equal(scarface.rewardFindId,littleFriend.id);
for(const saved of [
 {items:{[littleFriend.id]:'done'},missions:{}},
 {items:{},missions:{'secret-gps-43':true}}
]){
 const restored=C.syncCatalogMarks(C.cleanState(saved,G));
 assert.equal(restored.items[littleFriend.id],'done');
 assert.equal(restored.missions['secret-gps-43'],true);
 const previous=C.changeMarks(restored,[['missions','secret-gps-43',false]]);
 assert.equal(restored.items[littleFriend.id],'todo');
 assert.equal(restored.missions['secret-gps-43'],false);
 const reloaded=C.syncCatalogMarks(C.cleanState(JSON.parse(JSON.stringify(restored)),G));
 assert.equal(reloaded.items[littleFriend.id],'todo','Reload resurrected the removed mark');
 assert.equal(reloaded.missions['secret-gps-43'],false);
 C.revertMarks(restored,previous);
 assert.equal(restored.items[littleFriend.id],'done');
 assert.equal(restored.missions['secret-gps-43'],true);
 const changed=C.changeMarks(restored,[['items',littleFriend.id,'todo']]);
 assert.equal(restored.missions['secret-gps-43'],false);
 C.revertMarks(restored,changed);
 assert.equal(restored.missions['secret-gps-43'],true);
}
assert(scarface.photos.some(p=>p.url==='assets/catalog/unique-weapon-011.webp'),'Weapon photo missing from the merged card');
console.log('Passed: Scarface single card preserves event/weapon marks, reload and undo');

// Check card text through the same enrichment entry point used at startup.
const guides=JSON.parse(html.split('const communityGuides=')[1].split(';\nfor(const o of GUIDE.secretIndex')[0]);
const visitContext=vm.createContext({window:{GUIDE:G,VICE_EXPLORATION:{progressBindings:{}}}});
vm.runInContext(readFileSync(new URL('../data/easter-visits.js',import.meta.url),'utf8'),visitContext);
visitContext.window.VR_EASTER_VISITS.enrich(G,guides);
for(const s of G.secrets)assert(s.visit?.retry,s.id+' missing visit troubleshooting');
for(const id of ['gps-40','gps-43','gps-70','gps-71','gps-89','gps-78','gps-79','gps-80','gps-91']){
 const g=guides[id];assert(g.visit?.retry,id+' missing visit troubleshooting');
}
assert.equal(guides['gps-40'].visit.hero,'За Джейсона (описанное прохождение).');
assert.equal(guides['gps-40'].visit.party,'');
for(const v of [...G.secrets.map(s=>s.visit),...Object.values(guides).map(g=>g.visit)].filter(Boolean))for(const key of ['time','hero','party'])assert(!/вдвоём не подтвержд|отдельно не подтвержд|не указан|не указано/.test(v[key]||''),'Unhelpful uncertainty in visit '+key+': '+v[key]);
assert.match(guides['gps-40'].visit.time,/00:00/);
assert.match(guides['gps-40'].steps.join(' '),/крышу/);
assert.match(guides['gps-43'].visit.time,/12:00–13:00/);
assert.match(guides['gps-43'].steps.join(' '),/другой лестнице/);
assert.match(G.secrets.find(s=>s.id==='secret-old-goliath').visit.party,/Оба героя/);
assert.match(G.secrets.find(s=>s.id==='secret-la-llorona').visit.party,/Позже.*вдвоём/);
console.log('Passed: '+G.secrets.length+' secret visit profiles, clown timing and character/partner distinctions');

// Location is a location; starting conditions occur once, above the steps.
for(const o of G.secretIndex){const guide=guides[o.id];if(!guide?.location)continue;assert(!/\b\d{1,2}:\d{2}\b|полуноч|полудн|одному|вдвоём|глав[аеыу]\s*\d/i.test(guide.location),o.id+' has conditions in its location');}
for(const s of G.secrets)if(s.visit)for(const step of s.steps)assert(!/\b\d{1,2}:\d{2}\b/.test(step),s.id+' repeats a clock time in its steps');
assert(!/12:00|13:00/.test(guides['gps-43'].steps.join(' ')));
assert.equal(G.secrets.find(s=>s.id==='secret-kalaga-drain').steps[2].startsWith('Поспи до утра пять раз.'),true,'The wait after changing the water level must remain in sequence');
const lootVm=vm.createContext({G,state:{items:{}},esc:s=>String(s??''),vrLootGlyph:()=>'<svg></svg>'});
const lootStart=html.indexOf('function vrEasterLootHtml('),lootEnd=html.indexOf('\nfunction openEasterLoot(',lootStart);
assert(lootStart>=0&&lootEnd>lootStart);vm.runInContext(html.slice(lootStart,lootEnd),lootVm);
let loot=lootVm.vrEasterLootHtml(scarface);
assert(loot.includes('aria-label="Добыча"'));
assert(loot.includes('data-easter-loot="'+littleFriend.id+'"'));
assert(loot.includes('data-item="'+littleFriend.id+'"'));
assert(loot.includes('0 / 1'));
lootVm.state.items[littleFriend.id]='done';loot=lootVm.vrEasterLootHtml(scarface);assert(loot.includes('1 / 1'));assert(loot.includes('checked'));
assert(html.includes("'easter-loot':openEasterLoot"),'Weapon detail must survive mark refresh');
assert(!html.includes('Источники условий'),'Condition source disclosure returned');
console.log('Passed: conditions stay out of locations/steps; weapon loot opens details and shares progress');
