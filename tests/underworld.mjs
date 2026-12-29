import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),ctx=vm.createContext({window:{},matchMedia:()=>({matches:false})});
for(const s of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=s[1].match(/\bsrc="([^"]+)"/);
 if(!src&&s[2].includes('window.VRBootCoverUrl=')&&s[2].includes('document.head.append(preload)'))continue;
 vm.runInContext(src?fs.readFileSync(new URL('../'+src[1].split('?')[0],import.meta.url),'utf8'):s[2],ctx);
 if(ctx.window.GuideCore)break;
}
vm.runInContext(fs.readFileSync(new URL('../assets/underworld.js',import.meta.url),'utf8'),ctx);
const G=ctx.window.GUIDE,C=ctx.window.GuideCore,U=ctx.window.VRUnderworld;
const empty={items:{},missions:{}},all={items:Object.fromEntries(G.finds.map(x=>[x.id,'done'])),missions:Object.fromEntries(C.storyRoute(G).map(x=>[x.id,true]))};
for(const f of G.finds.filter(x=>x.raceTracker?.type==='race'))for(const e of f.raceTracker.events)all.missions['extra-race-place:'+f.id+':'+e.id+':1']=true;
let count=0,steps=0; const themes=new Set(),allowed=new Set(['raid','stash','robbery','race','range']);
// An unmarked early-game profile cannot safely form a chain with separate reserves. Never pad it with collectibles.
assert.equal(U.generateLegacy(G,empty,U.clean(null),123),null);
for(const progress of [{items:{},missions:{coffee:true}},{items:{},missions:{m73:true}},all,{items:{},missions:{m159:true}}]){
 let memory=U.clean(null);const pool=U.catalog(G,progress);assert(pool.length>=3); const by=new Map(pool.map(x=>[x.key,x]));
 for(let i=0;i<1000;i++){
  const p=U.generateLegacy(G,progress,memory,i+1);assert(p,'generation should succeed');assert(p.stages.length>=2&&p.stages.length<=6);assert(U.validate(p,pool));assert(U.tactical(p));assert.equal(p.stages[0].options[0].type,'raid','first task is always stealth gameplay');themes.add(p.theme);
  const keys=p.stages.flatMap(s=>s.options.map(t=>t.kind+':'+t.id));assert.equal(keys.length,new Set(keys).size,'unique planned locations');
  const theme=U.themes.find(t=>t.id===p.theme);if(theme.same){const raids=p.stages.map(s=>s.options[0]).filter(t=>['raid','stash'].includes(t.type));assert(raids.every(t=>t.group===raids[0].group),'gang campaigns use one verified faction');}
  for(const s of p.stages){assert(s.options.length>=2);for(const t of s.options){assert(by.has(t.key));assert(allowed.has(t.type),'no scans, photos, sightseeing or one-time collections, even as reserve');assert(t.bonus===null);assert(['gang','find','stat'].includes(t.kind));assert(t.photo||t.type==='race');assert(Number.isFinite(t.x)&&Number.isFinite(t.y));assert(!t.bonus||!progress.items[t.bonus.id]||progress.items[t.bonus.id]!=='done');}}
  memory=U.start(memory,p);assert.equal(memory.active.index,0);
  // Both branch outcomes and unavailable paths are exercised across the seed sweep.
  for(let n=0;memory.active&&n<24;n++){
   const current=U.current(memory.active);assert(current);const status=['success','partial','failed','unavailable','success'][((i>>1)+n)%5];memory=U.report(memory,status,Date.now()+n);steps++;
   const reloaded=U.clean(JSON.parse(JSON.stringify(memory)));assert.equal(JSON.stringify(reloaded),JSON.stringify(memory),'persistent round trip');memory=reloaded;
  }
  assert(!memory.active,'bounded campaign completion');assert(memory.history.length>0);count++;
 }
}
// Reach rare and legendary tiers through real clean results.
let advanced=U.clean(null);const levels=new Set();
for(let i=0;i<20;i++){const p=U.generateLegacy(G,all,advanced,10000+i);assert(p);levels.add(p.level);advanced=U.start(advanced,p);while(advanced.active)advanced=U.report(advanced,'success',10000+i);}
assert.deepEqual([...levels],[1,2,3]);assert.equal(advanced.history.at(-1).ending,'Безупречный финал');
vm.runInContext(fs.readFileSync(new URL('../data/stat-map.js',import.meta.url),'utf8'),ctx);
const pins=new Map(ctx.window.VICE_STAT_POINTS.main.filter(x=>x[0].includes('griffin')||x[0].includes('rodgers')).map(x=>['stat-'+x[0],x[2]]));
const endPool=U.catalog(G,all);
for(const t of endPool.filter(x=>x.type==='range')){const xy=pins.get(t.id);assert(xy,'range target must use exact existing atlas stat ID');assert.equal(t.x,xy[0]);assert.equal(t.y,xy[1]);}assert(endPool.some(t=>t.type==='race'));assert.equal(endPool.filter(t=>t.type==='range').length,12);assert(endPool.some(t=>t.variant==='bank'));assert(endPool.some(t=>t.variant==='payday'));assert(endPool.some(t=>t.type==='robbery'));assert(!endPool.some(t=>t.type==='scan'||t.type==='recover'),'no one-time goals on full save');
assert(!U.catalog(G,empty).some(t=>t.type==='race'||t.type==='range'||t.type==='robbery'||t.type==='recover'),'do not assume unlocks');
let branches=0;const covered=new Set();
function walk(m,seen=new Set()){
 if(!m.active){assert(m.history.length);return}
 const a=m.active,t=U.current(a),key=t.kind+':'+t.id;
 assert(!seen.has(key),'no actual route repeats a location');const add=new Set(seen);add.add(key);covered.add(t.type);
 for(const status of ['success','partial','failed','unavailable']){branches++;const next=U.report(m,status,Date.now());assert(next!==m);if(next.active&&next.active.index>a.index&&status!=='success')assert.notEqual(next.active.order[0],0,'complication must lead to a distinct preplanned branch');walk(next,add);}
}
for(const progress of [{items:{},missions:{coffee:true}},all,{items:{},missions:{m159:true}}]){
 const p=U.generateLegacy(G,progress,U.clean(null),123);walk(U.start(U.clean(null),p));
}
assert(covered.has('raid')&&covered.has('stash'));assert([...covered].every(t=>allowed.has(t)));assert(branches>100);
console.log('Exhaustive branch transitions:',branches,'rare/legendary tiers verified');
assert(themes.size>=5,'varied operational templates'); console.log('UNDERWORLD PASS',count,'campaigns,',steps,'transitions,',themes.size,'themes');

const migratedPlan=JSON.parse(JSON.stringify(U.generateLegacy(G,all,U.clean(null),555)));delete migratedPlan.ruleset;migratedPlan.theme='missing';migratedPlan.name='Пропавший след';const old=migratedPlan.stages[0].options[0];migratedPlan.stages[0].options[0]={...old,key:'scan:legacy',id:'legacy',kind:'find',type:'scan'};assert(U.validate(migratedPlan));const oldMemory={...U.clean(null),active:{plan:migratedPlan,index:0,order:[0,1],attempt:0,log:[],xp:0}};const replaced=U.migrate(G,all,oldMemory,777);assert(replaced.active&&U.tactical(replaced.active.plan));assert(allowed.has(U.current(replaced.active).type));assert.equal(replaced.history.length,0);assert.equal(replaced.xp,0);assert.notEqual(replaced.active.plan.id,migratedPlan.id);const progressed={...oldMemory,active:{...oldMemory.active,log:[{key:'scan:legacy',location:'find:legacy',title:'Прежняя запись',status:'success',at:10,stage:0}],xp:55}};const preserved=U.migrate(G,all,progressed,778);assert.equal(preserved.history.at(-1).status,'superseded');assert.equal(preserved.xp,55);assert(U.tactical(preserved.active.plan));console.log('PASS legacy active scan replaced without failure or lost XP');

// A repeat player earns harder *objectives*, not additional errands.
let sample=U.clean(null),first=U.generateLegacy(G,all,sample,90210);sample=U.start(sample,first);
const initial=U.challenge(sample.active);assert(initial.id&&initial.criteria&&initial.successLabel);
while(sample.active)sample=U.report(sample,'success',123);
const saved=JSON.stringify(sample),next=U.generateLegacy(G,all,sample,90211);
assert.equal(next.level,2,'a single clean operation unlocks the second tactical tier');
assert.equal(next.stages.length,first.stages.length,'difficulty must not just append stages');
let run=U.start(sample,next),clean=U.report(run,'success',124),complication=U.report(run,'partial',124);
assert.notEqual(U.challenge(clean.active).id,U.challenge(complication.active).id,'result changes the next objective, not merely the address');
assert.notEqual(U.current(clean.active).key,U.current(complication.active).key);
assert.equal(JSON.stringify(sample),saved,'starting a new case preserves prior archive and XP');
const fallback=U.report(run,'unavailable',124);assert.equal(fallback.active.index,0);assert.equal(U.pressure(fallback.active),0,'an unavailable location is not a player failure');
assert.equal(U.challenge(U.clean(JSON.parse(JSON.stringify(run))).active).id,U.challenge(run.active).id,'challenge is stable across reload');
assert.equal(U.pressure(complication.active),1);
console.log('PASS adaptive objectives, consequences and preserved first result');

const pursued=U.report(run,'pursuit',125);assert(pursued.active.escape);assert.equal(pursued.active.index,0);assert.equal(U.challenge(pursued.active).id,'escape');
const restored=U.clean(JSON.parse(JSON.stringify(pursued)));assert.equal(JSON.stringify(restored),JSON.stringify(pursued));
const escaped=U.report(restored,'success',126);assert(!escaped.active.escape);assert.equal(escaped.active.index,1);assert.equal(escaped.active.log[0].escape,'escaped');assert.equal(escaped.active.log[0].status,'partial');assert.equal(escaped.active.xp,pursued.active.xp+40*next.level);
const caught=U.report(restored,'failed',126);assert.equal(caught.active.log[0].escape,'caught');assert.equal(U.pressure(caught.active),2);assert.equal(caught.active.index,1);
const oldV2=JSON.parse(JSON.stringify(U.generateLegacy(G,all,sample,90211,true)));delete oldV2.street;oldV2.ruleset=2;const oldActive=U.start(sample,oldV2);assert.equal(U.migrate(G,all,oldActive).active.plan.ruleset,2);
assert.equal(U.challenge(oldActive.active).id,'legacy-raid');
console.log('PASS real pursuit interlude, save/reload, escape and failure paths; legacy v2 preserved');

// Combat rules are deterministic, admitted by actual mechanics, and varied across
// dossiers. A missing owned weapon swaps only the rule, never the active target.
let veteran=U.clean(null);veteran=U.start(veteran,U.generateLegacy(G,all,veteran,456789));
let rookieRule=U.challenge(veteran.active).rule;
assert(rookieRule && rookieRule.conditions.some(c=>c.id==='no-focus'),'post-story first dossier exercises concentration restriction');
let ruleIds=new Set(),weaponIds=new Set(),mechanics=new Set(),swept=0;
for(let seed=101;seed<301;seed++){
 let m=U.clean(null),p=U.generateLegacy(G,all,m,seed);m=U.start(m,p);
 while(m.active){
  const a=m.active,d=U.challenge(a),r=d.rule,t=U.current(a);assert(r&&r.conditions.length);
  ruleIds.add(r.id);if(r.weapon)weaponIds.add(r.weapon);r.conditions.forEach(x=>mechanics.add(x.id));
  assert.equal(U.challenge(U.clean(JSON.parse(JSON.stringify(m))).active).rule.id,r.id);
  if(['sniper','machine-gun','launcher'].includes(r.weapon))assert(U.openGround(t.id)&&t.type==='raid');
  if(['machine-gun','launcher'].includes(r.weapon))assert.equal(a.plan.level,3);
  if(['shotgun','machine-gun','launcher','sniper'].includes(r.weapon))assert(!d.stealth);
  if(r.id==='melee-only'||r.id==='no-firearms')assert(t.type==='stash'&&t.safeAccess);
  if(t.type==='range')assert(t.kind==='stat'&&r.conditions.every(x=>['no-focus','one-run'].includes(x.id)));
  if(t.type==='race')assert(r.conditions.every(x=>x.id==='one-run'));
  if(r.needsWeapon){
   const swapped=U.replaceRule(m);assert.equal(U.current(swapped.active).key,t.key);assert.equal(swapped.active.index,a.index);assert.equal(swapped.active.xp,a.xp);assert.equal(swapped.recent.length,m.recent.length);assert.equal(swapped.active.log.length,a.log.length);
   assert.equal(U.challenge(swapped.active).rule.needsWeapon,false);assert.notEqual(U.challenge(swapped.active).rule.id,r.id);assert.equal(JSON.stringify(U.replaceRule(swapped)),JSON.stringify(swapped));swept++;
  }
  m=U.report(m,'success',Date.now());
 }
}
assert(ruleIds.size>=8&&weaponIds.size>=3&&mechanics.has('no-focus')&&mechanics.has('weapon-only')&&swept>50,'diverse real-mechanic packs');
const earlyP=U.generateLegacy(G,{items:{},missions:{coffee:true}},U.clean(null),998);
let earlyM=U.start(U.clean(null),earlyP);while(earlyM.active){const d=U.challenge(earlyM.active);assert(!d.rule.conditions.some(x=>x.id==='no-focus'),'not a fake restriction before verified focus access');earlyM=U.report(earlyM,'success',Date.now());}
console.log('PASS',ruleIds.size,'mechanic packs,',weaponIds.size,'weapon classes,',swept,'no-weapon replacements');

const oldResult={version:1,active:null,xp:360,history:[{id:'UW-1GTD4AG',name:'Перекрёсток',theme:'crossroads',status:'complete',ending:'След закрыт',at:10,xp:360,log:['cascara','june','kingpin'].map((id,i)=>({key:'raid:'+id,location:'gang:'+id,title:id,stage:i,at:10+i,status:'success'}))}],recent:['gang:cascara','gang:june','gang:kingpin']};
const personal=U.start(oldResult,U.generateLegacy(G,{items:{},missions:{m159:true,coffee:true}},oldResult,10300));
assert.equal(personal.xp,360);assert.equal(personal.active.plan.level,2);assert.equal(U.challenge(personal.active).rule.id,'pistol-focus');
const replacedPersonal=U.replaceRule(personal);assert.equal(U.challenge(replacedPersonal.active).rule.id,'focus-off');assert.equal(replacedPersonal.xp,360);assert.equal(replacedPersonal.history[0].id,'UW-1GTD4AG');
const chased=U.report(personal,'pursuit',130);assert.equal(U.challenge(chased.active).rule.id,'escape-no-firearms');
const leftWithBreach=U.report(chased,'partial',131);assert.equal(leftWithBreach.active.log[0].escape,'escaped-with-breach');assert.equal(leftWithBreach.active.xp,chased.active.xp+40);
const old3=JSON.parse(JSON.stringify(U.generateLegacy(G,all,oldResult,10300,true)));delete old3.street;old3.ruleset=3;const old3Active=U.start(oldResult,old3);assert.equal(U.migrate(G,all,old3Active).active.plan.ruleset,3);assert.equal(U.challenge(old3Active.active).rule,undefined);assert(U.report(old3Active,'pursuit').active.escape);
console.log('PASS 360 OP legacy archive, immediately assigned focus + pistol, neutral equipment substitute, v3 preserved');

let saleFixture=null,saleSeq=U.clean(null);
for(let seed=500;seed<540&&!saleFixture;seed++){
 const p=U.generateLegacy(G,all,saleSeq,seed);saleSeq=U.start(saleSeq,p);
 while(saleSeq.active){if(['stash','robbery'].includes(U.current(saleSeq.active).type)){saleFixture=saleSeq;break;}saleSeq=U.report(saleSeq,'success',99);}
}
assert(saleFixture);const pendingSale=U.report(saleFixture,'sale',140),targetSale=U.current(pendingSale.active),saleLevel=pendingSale.active.plan.level;
assert(pendingSale.active.sale);assert.equal(U.challenge(pendingSale.active).id,'sale');assert.equal(pendingSale.active.index,saleFixture.active.index);assert.equal(JSON.stringify(U.clean(JSON.parse(JSON.stringify(pendingSale)))),JSON.stringify(pendingSale));
const sold=U.report(pendingSale,'success',141),skippedSale=U.report(pendingSale,'sale-skip',141),lostSale=U.report(pendingSale,'failed',141);
const lastSale=x=>x.active?.log.at(-1)||x.history.at(-1).log.at(-1);
assert.equal(lastSale(sold).sale,'sold');assert.equal(lastSale(skippedSale).sale,'skipped');assert.equal(lastSale(lostSale).status,'partial');
const totalSale=x=>x.xp+(x.active?.xp||0);
assert.equal(totalSale(sold)-totalSale(skippedSale),55*saleLevel);
assert.equal(totalSale(skippedSale)-totalSale(saleFixture),U.points[targetSale.type]*saleLevel);
assert.equal(totalSale(lostSale)-totalSale(saleFixture),Math.floor(U.points[targetSale.type]*saleLevel/2));
assert.equal(JSON.stringify(U.report(personal,'sale',141)),JSON.stringify(personal),'no fake sale on normal raid');
console.log('PASS actual loot sale interlude, sold/skipped/lost and save compatibility');
const expertWeapons=new Set();let expertMemory=advanced;
for(let seed=2200;seed<2700;seed++){
 let m=U.start(expertMemory,U.generateLegacy(G,all,expertMemory,seed));
 assert.equal(m.active.plan.level,3);
 while(m.active){
  const a=m.active,d=U.challenge(a),r=d.rule,t=U.current(a);if(r.weapon)expertWeapons.add(r.weapon);
  if(['machine-gun','launcher','sniper'].includes(r.weapon))assert(t.type==='raid'&&U.openGround(t.id)&&!d.stealth);
  if(r.weapon==='launcher'||r.weapon==='machine-gun')assert.equal(a.plan.level,3);
  assert(!r.conditions.some(x=>x.id==='weapon-only')||r.weapon);
  assert(new Set(r.conditions.map(x=>x.id)).size===r.conditions.length,'no contradictory duplicate rules');
  m=U.report(m,'success',150);
 }expertMemory=m;
}
assert(expertWeapons.has('machine-gun')&&expertWeapons.has('launcher'),'rare heavy game classes must actually be reachable');
assert([...['pistol','revolver','smg','shotgun','rifle','tactical','sniper','machine-gun','launcher']].every(x=>expertWeapons.has(x)||weaponIds.has(x)));
console.log('PASS all nine weapon classes reachable over veteran trajectories', [...expertWeapons].sort().join(', '));


// New campaigns must have different openings and real causal paths rather than
// the previous fixed sequence. Exercise them independently of v4.
const v5Profile={items:{},missions:{m159:true,coffee:true}};
let archive=U.clean(null),v5Count=0,v5Transitions=0,openings=new Set(),routes=new Set(),chapters=new Set();
for(let i=0;i<500;i++){
 const p=U.generateGang(G,all,archive,88000+i);assert(U.campaign(p)&&p.street&&U.streetPlan(p));assert.equal(p.ruleset,5);assert(U.validate(p,U.catalog(G,all)));chapters.add(p.theme);openings.add(p.stages[0].options[0].type);const opening=p.stages[0].options[0];if(opening.kind==='gang')assert.equal(p.campaign.faction,opening.group||'Независимые','do not falsely attach an independent opening to a different gang');else assert(p.name.endsWith('Леонида'),'later faction is not revealed at a non-gang opening');
 assert(p.stages.every(s=>s.options.every(t=>t.type===s.options[0].type)),'no unrelated activity as a replacement in a chapter');const loc=p.stages.flatMap(s=>s.options.map(t=>t.kind+':'+t.id));assert.equal(loc.length,new Set(loc).size);
 let m=U.start(archive,p),actual=[];
 for(let n=0;m.active&&n<16;n++){
  const a=m.active,d=U.challenge(a),sc=U.scene(a),t=U.current(a);assert(d&&sc&&sc.text&&sc.goal&&sc.step>=1);assert(['raid','stash'].includes(t.type)&&t.kind==='gang');
  assert.equal(JSON.stringify(U.clean(JSON.parse(JSON.stringify(m)))),JSON.stringify(m));
  const result=i%5===0?'success':i%5===1?(a.index===0?'partial':'success'):i%5===2?(a.index===1?'partial':'success'):i%5===3?'failed':(n===0?'unavailable':'success');
  const next=U.report(m,result,200+i+n);v5Transitions++;
  if(!next.active||next.active.index!==a.index)actual.push(a.index);
  if(next.active&&next.active.index!==a.index){
   if(a.index===0)assert.equal(next.active.index,result==='success'?1:2);
   if(a.index===1)assert(next.active.index===2||next.active.index===3);
   if(a.index===2)assert.equal(next.active.index,3);
  }
  m=next;
 }
 assert.equal(m.active,null,'chapter must terminate even when no points are available');
 assert.equal(m.history.at(-1).campaign.chapter,p.campaign.chapter);routes.add(m.history.at(-1).campaign.route.join(','));
 assert(m.history.at(-1).campaign.unopened.every(n=>n.title&&['raid','stash'].includes(n.type)));
 archive=m;v5Count++;
}
assert.deepEqual([...openings].sort(),['raid','stash'],'only gang clearances, with or without ordinary loot');assert(chapters.size>=6);assert(routes.size>=4,'simulation produces different real paths');
assert(U.world(archive).chapter>400,'chapter numbering does not reset when archive capacity is reached');
let p5=null;for(let seed=99900;seed<100100;seed++){const p=U.generateGang(G,v5Profile,oldResult,seed);if(U.campaign(p)&&!p.campaign.fast&&['raid','stash','robbery'].includes(p.stages[0].options[0].type)){p5=p;break;}}assert(p5);let run5=U.start(oldResult,p5);
const clean5=U.report(run5,'success',200),breach5=U.report(run5,'partial',200);
assert.equal(clean5.active.index,1);assert.equal(breach5.active.index,2);assert.notEqual(U.current(clean5.active).key,U.current(breach5.active).key);assert.notEqual(U.scene(clean5.active).phase,U.scene(breach5.active).phase);assert.equal(U.cover(clean5.active),3);assert.equal(U.cover(breach5.active),2);
let perfect=clean5;while(perfect.active)perfect=U.report(perfect,'success',201);
assert.equal(perfect.history.at(-1).status,'complete');assert.equal(perfect.history.at(-1).campaign.ending,'clean');assert(perfect.history.at(-1).campaign.unopened.length>=1);assert.deepEqual([...perfect.history.at(-1).campaign.route],[0,1,3]);
let recovered5=breach5;while(recovered5.active)recovered5=U.report(recovered5,'success',201);assert.deepEqual([...recovered5.history.at(-1).campaign.route],[0,2,3]);assert.equal(recovered5.history.at(-1).campaign.ending,'recovered');
let changed5=U.report(clean5,'partial',202);assert.equal(changed5.active.index,2);while(changed5.active)changed5=U.report(changed5,'success',203);assert.deepEqual([...changed5.history.at(-1).campaign.route],[0,1,2,3]);
let burned=U.report(run5,'failed',201);burned=U.report(burned,'failed',202);assert.equal(burned.active,null);assert.equal(burned.history.at(-1).campaign.ending,'burned');
const t5=U.current(run5.active);if(['raid','stash','robbery'].includes(t5.type)){
 const mid5=U.report(run5,'exposed',203);assert(mid5.active.exposed);assert.equal(mid5.active.index,0);assert.equal(U.current(mid5.active).key,t5.key);assert(['exposed','exposed-continue'].includes(U.challenge(mid5.active).id));
 assert.equal(JSON.stringify(U.clean(JSON.parse(JSON.stringify(mid5)))),JSON.stringify(mid5));
 let left=U.report(mid5,'success',204);assert.equal(left.active.index,2);assert(['withdrawn','rerouted-clear'].includes(left.active.log[0].exposed));assert.equal(left.xp,360);assert.equal(U.cover(left.active),2);
}
let salePlan=null;for(let seed=9330;seed<9500;seed++){const p=U.generateGang(G,all,perfect,seed);if(U.campaign(p)&&['blackbook','bigscore'].includes(p.theme)){salePlan=p;break;}}assert(salePlan);
let saleChapter=U.start(perfect,salePlan),salePending=U.report(saleChapter,'sale',200),saleClosed=U.report(salePending,'success',201);
assert.equal(saleClosed.active.index,3,'actual sold loot unlocks a shorter story branch');assert.equal(U.report(saleChapter,'success',200).active.index,1,'ordinary success alone does not skip the middle line');
console.log('PASS causal clean, fallback, four-act, actual sale and mid-stage withdrawal paths');
console.log('PASS new chapter engine',v5Count,'chapters',v5Transitions,'transitions',chapters.size,'story arcs',openings.size,'opening activity families',routes.size,'actual routes');

const oldPool=U.catalog(G,all),oldAnchor=oldPool.find(t=>t.type==='range'&&t.id==='stat-secret-stat-rodgers'),oldReserve=oldPool.find(t=>t.type==='range'&&t.id==='stat-secret-stat-griffin');
const usedOld=new Set([oldAnchor.kind+':'+oldAnchor.id,oldReserve.kind+':'+oldReserve.id]),oldStages=[{options:[oldAnchor,oldReserve]}];
for(const type of ['raid','stash','raid']){
 const opts=[];for(const t of oldPool.filter(x=>x.type===type&&Math.hypot(x.x-oldAnchor.x,x.y-oldAnchor.y)<=6000)){const k=t.kind+':'+t.id;if(usedOld.has(k))continue;usedOld.add(k);opts.push(t);if(opts.length===2)break;}
 assert.equal(opts.length,2);oldStages.push({options:opts});
}
const oldCourse={id:'UW-OLDTIR',ruleset:5,ruleContext:{focus:true,partner:true,recent:[],missing:[],firstFocus:true},theme:'fieldproof',name:'Последний экзамен · Леонида',brief:'Прежнее дело в тире',hero:'Джейсон',level:2,radius:6000,anchor:{x:oldAnchor.x,y:oldAnchor.y,area:oldAnchor.area},stages:oldStages,campaign:{faction:'Независимые',chapter:1,goal:'Прежнее задание в тире',followup:false,fast:true,opening:oldAnchor.title}};
assert(U.tactical(oldCourse));let wrong=U.start(oldResult,oldCourse);
assert.equal(U.current(wrong.active).id,'stat-secret-stat-rodgers');
const notPlayed=U.migrate(G,all,wrong,222);assert(U.streetPlan(notPlayed.active.plan));assert.equal(notPlayed.history.length,1);assert.equal(notPlayed.xp,360);assert.equal(notPlayed.active.plan.theme,'tempo');
wrong=U.report(wrong,'success',220);const wrongXP=wrong.active.xp;
const fixed=U.migrate(G,all,wrong,221);assert(U.streetPlan(fixed.active.plan));assert.equal(fixed.xp,360+wrongXP);assert.equal(fixed.history[0].id,'UW-1GTD4AG');assert.equal(fixed.history.at(-1).status,'superseded');
console.log('PASS retired shooting-range scenario replaced without any penalty or lost XP');

let old4Progress=U.start(oldResult,U.generateLegacy(G,all,oldResult,13000,true));old4Progress=U.report(old4Progress,'success',230);const vested=old4Progress.active.xp;
const nextChapter=U.restartChapter(G,all,old4Progress,13001);assert(U.campaign(nextChapter.active.plan));assert.equal(nextChapter.xp,360+vested);assert.equal(nextChapter.history.at(-1).status,'superseded');assert.equal(nextChapter.history[0].id,'UW-1GTD4AG');assert.equal(nextChapter.active.index,0);
console.log('PASS migration to chapter preserves all earned points and prior archive');

// The first new chapter must actually demonstrate the intra-clearance director,
// not send the player to a different activity. No points or visits are invented.
const streetFirst=U.start(oldResult,U.generateGang(G,v5Profile,oldResult,50001));
assert.equal(streetFirst.active.plan.theme,'tempo');assert(streetFirst.active.plan.street);assert(U.streetPlan(streetFirst.active.plan));
assert.equal(U.current(streetFirst.active).type,'raid');assert(U.challenge(streetFirst.active).shift);
const revealed=U.report(streetFirst,'shift',300);assert(revealed.active.shifted);assert.equal(U.current(revealed.active).key,U.current(streetFirst.active).key);assert.equal(revealed.active.index,0);assert.equal(revealed.active.xp,0);assert.equal(revealed.recent.length,streetFirst.recent.length);assert.equal(revealed.active.log.length,0);
assert(U.challenge(revealed.active).shifted);assert.notEqual(U.challenge(revealed.active).rule.id,U.challenge(streetFirst.active).rule.id);assert.equal(JSON.stringify(U.clean(JSON.parse(JSON.stringify(revealed)))),JSON.stringify(revealed));assert.equal(JSON.stringify(U.report(revealed,'shift')),JSON.stringify(revealed));
const finishedFirst=U.report(revealed,'success',301);assert.equal(finishedFirst.active.log[0].firstContact,true);assert.equal(finishedFirst.active.index,1);
const sameTarget=U.report(streetFirst,'exposed',302);assert.equal(sameTarget.active.exposureMode,'continue');assert.equal(U.challenge(sameTarget.active).id,'exposed-continue');assert.equal(U.current(sameTarget.active).key,U.current(streetFirst.active).key);
const resumed=U.report(sameTarget,'success',303);assert.equal(resumed.active.log[0].exposed,'rerouted-clear');assert.equal(resumed.active.index,2);
let sparse=U.clean(null);const sparseStarts=new Set();
for(let i=0;i<100;i++){const p=U.generateGang(G,v5Profile,sparse,14000+i);assert(U.campaign(p)&&U.streetPlan(p));sparseStarts.add(p.stages[0].options[0].type);let m=U.start(sparse,p);while(m.active)m=U.report(m,'success',301);sparse=m;}
assert.deepEqual([...sparseStarts].sort(),['raid','stash']);console.log('PASS actual mid-clearance change, exposure continuation, and 100 gang-only chapters on sparse marks');
const legacyShift=JSON.parse(JSON.stringify(revealed));delete legacyShift.active.plan.ruleContext.director;
const secondSwap=U.replaceRule(legacyShift);assert.equal(U.current(secondSwap.active).key,U.current(revealed.active).key);assert.equal(secondSwap.active.index,0);assert(secondSwap.active.shifted);assert.equal(U.challenge(secondSwap.active).rule.id,'melee-only');assert.equal(U.challenge(secondSwap.active).rule.needsWeapon,false);assert.equal(JSON.stringify(U.replaceRule(secondSwap)),JSON.stringify(secondSwap));assert.equal(secondSwap.active.xp,0);
console.log('PASS second-phase equipment fallback is same-location and deterministic');
let streetExpert=advanced,mechanicsStreet=new Set(),classesStreet=new Set(),streetTargets=new Set();
for(let i=0;i<350;i++){
 const p=U.generateGang(G,all,streetExpert,910000+i);assert(U.streetPlan(p));let m=U.start(streetExpert,p);
 while(m.active){
  let a=m.active,d=U.challenge(a),t=U.current(a);assert(['raid','stash'].includes(t.type));
  if(d.shift){mechanicsStreet.add(d.rule.id);m=U.report(m,'shift',400);a=m.active;d=U.challenge(a);}
  if(d.rule){mechanicsStreet.add(d.rule.id);if(d.rule.weapon)classesStreet.add(d.rule.weapon);if(['sniper','machine-gun','launcher'].includes(d.rule.weapon))assert(t.type==='raid'&&U.openGround(t.id)&&!d.stealth);}
  streetTargets.add(t.id);m=U.report(m,'success',401);
 }
 streetExpert=m;
}
for(const id of ['silent-first','no-reload','precision-only','hip-only','suppressed-only','nonlethal','blind-clear','focus-off'])assert(mechanicsStreet.has(id),id+' must actually be reachable in the live gang-only generator');
for(const id of ['pistol','revolver','smg','shotgun','rifle','tactical','sniper','machine-gun','launcher'])assert(classesStreet.has(id),id+' must be reachable in live gang-only expert progression');
assert(streetTargets.size>=25);
console.log('PASS 350 clean veteran gang chapters:',mechanicsStreet.size,'distinct gameplay rule packs,',classesStreet.size,'weapon requirements,',streetTargets.size,'real bases');

// V7: new plans balance protagonists after the archive cap and rotate
// actual gameplay modifiers rather than just changing chapter names.
let rotation=U.clean(null),newArcs=new Set(),secondRules=new Set(),startHeroes=[],compound=0,autoReload=false,fastClean=false;
for(let i=0;i<100;i++){
 const p=U.generateGang(G,all,rotation,770001+i);
 assert.equal(p.ruleContext.director,2,'new director is pinned in the plan so old chapters do not change');
 startHeroes.push(p.hero);newArcs.add(p.theme);
 let m=U.start(rotation,p),lastRule=null,seen=new Set();
 while(m.active){
  let a=m.active,d=U.challenge(a);
  if(d.shift){
   assert(d.criteria.includes('Первый контакт'));
   m=U.report(m,'shift',800);a=m.active;d=U.challenge(a);
   assert(d.shifted);secondRules.add(d.rule.id);
   assert.equal(U.current(a).key,U.current(U.clean(JSON.parse(JSON.stringify(m))).active).key);
   if(p.level>=2)assert.match(d.criteria,/здоровь/,'mid-clearance directive retains difficulty');
   if(d.rule.needsWeapon){
    const swap=U.replaceRule(m),replacement=U.challenge(swap.active);
    assert(!replacement.rule.needsWeapon&&!replacement.rule.needsPartner);
    assert.notEqual(replacement.rule.id,d.rule.id);
    assert.equal(U.current(swap.active).key,U.current(a).key);
   }
  }
  if(d.rule){
   const ids=d.rule.conditions.map(c=>c.id);
   assert.equal(new Set(ids).size,ids.length);
   if(p.level>=2&&ids.length>=2)compound++;
   if(ids.includes('no-reload')){
    assert.match(d.rule.conditions.find(c=>c.id==='no-reload').text,/автоматическ/i);
    assert.equal(d.rule.weapon,'two-guns');autoReload=true;
   }
   assert.notEqual(d.rule.id,lastRule,'no immediate repeated rule within a newly generated chapter');
   lastRule=d.rule.id;
   seen.add(d.rule.id);
  }
  m=U.report(m,'success',801);
 }
 if(p.theme==='shortcircuit') {assert(m.history.at(-1).campaign.route.length<=3);if(p.level>=2){assert.equal(m.history.at(-1).campaign.route.length,2);fastClean=true;}}
 rotation=m;
}
assert(newArcs.has('shortcircuit')&&fastClean,'two-base clean chapter must be reachable');
assert(secondRules.size>=7,'mid-clearance director uses more than a fixed handful of styles');
assert(compound>100&&autoReload);
const late=startHeroes.slice(45);assert(late.includes('Люсия')&&late.includes('Джейсон'));assert(Math.abs(late.filter(h=>h==='Люсия').length-late.filter(h=>h==='Джейсон').length)<=5);
console.log('PASS V7',newArcs.size,'arcs,',secondRules.size,'second-phase rule types,',compound,'combined challenges, balanced heroes');
// A cleared base cannot be thrown away just because repeatable loot is absent.
let lootMissingFixture=null;
for(let seed=500;seed<700&&!lootMissingFixture;seed++){
 const p=U.generateGang(G,all,rotation,seed);
 let m=U.start(rotation,p);
 while(m.active){
  if(U.current(m.active).type==='stash'){lootMissingFixture=m;break;}
  m=U.report(m,'success',900);
 }
}
assert(lootMissingFixture);
const beforeMissing=lootMissingFixture.xp+lootMissingFixture.active.xp;
const afterMissing=U.report(lootMissingFixture,'loot-missing',901);
const missingLog=afterMissing.active?.log.at(-1)||afterMissing.history.at(-1).log.at(-1);
assert.equal(missingLog.loot,'unavailable');
assert.equal(missingLog.type,'raid');
assert.equal(missingLog.status,'success');
assert.equal(afterMissing.xp+(afterMissing.active?.xp||0)-beforeMissing,U.points.raid*lootMissingFixture.active.plan.level+(afterMissing.active?0:120*lootMissingFixture.active.plan.level));
assert.equal(U.pressure(afterMissing.active||{log:[missingLog]}),0);
assert.equal(JSON.stringify(U.report(streetFirst,'loot-missing')),JSON.stringify(streetFirst));
console.log('PASS unavailable repeat loot preserves the actual clearance, no imaginary loot points');

// V7 mechanics audit: every new concrete rule is reachable, not merely listed.
const auditIds=['knife-throw','knife-only','distraction','whistle','move-npc','unarmed-only','melee-counter','found-only','quick-swap','sidearms','no-consumables','no-resupply','cover-only','focus-on','mark-first','shoulder-swap','throwable-use','mask-on','blunt-only','stun-gun','longarms','unsuppressed-only','flash-use','frag-use','sticky-use','molotov-use'];
const auditSeen=new Set();let audit=rotation,contexts=0;const conflicts={'focus-on':['no-focus'],'mark-first':['no-tags'],'cover-only':['no-cover'],'throwable-use':['no-explosives'],'flash-use':['no-explosives'],'frag-use':['no-explosives'],'sticky-use':['no-explosives'],'molotov-use':['no-explosives'],'knife-only':['weapon-only']};
for(let seed=500000;seed<500500;seed++){
 let run=U.start(audit,U.generateGang(G,all,audit,seed));
 while(run.active){
  if(U.challenge(run.active).shift)run=U.report(run,'shift',921);
  const a=run.active,d=U.challenge(a),r=d.rule;
  if(r){
   auditSeen.add(r.id);
   for(const forbidden of conflicts[r.id]||[])assert(!r.conditions.some(c=>c.id===forbidden),r.id+' cannot require and forbid the same mechanic');
   if(['knife-throw','knife-only'].includes(r.id))assert.equal(r.weapon,'knife');
   if(['throwable-use','frag-use','sticky-use','molotov-use'].includes(r.id))assert(U.openGround(U.current(a).id)&&U.current(a).type==='raid'&&!d.stealth);
   if(['melee-counter','focus-on','unsuppressed-only','flash-use'].includes(r.id))assert(!d.stealth);
   if(['distraction','whistle','mark-first','mask-on','move-npc'].includes(r.id))assert(!d.shifted,'stealth setup cannot be first revealed after the first enemy');
   if(r.needsContext||r.needsWeapon||r.needsPartner){
    const changed=U.replaceRule(run),replacement=U.challenge(changed.active).rule;
    assert.equal(U.current(changed.active).key,U.current(a).key);
    assert.equal(changed.active.xp,a.xp);
    assert.notEqual(replacement.id,r.id);
    assert(!replacement.needsContext&&!replacement.needsWeapon&&!replacement.needsPartner,'replacement is a real no-special-kit fallback');
    if(r.needsContext)contexts++;
   }
  }
  run=U.report(run,'success',922);
 }
 audit=run;
}
assert.deepEqual(auditIds.filter(id=>!auditSeen.has(id)),[],'all verified mechanics must be reachable');
assert(contexts>50);
console.log('PASS detailed mechanics coverage',auditSeen.size,'distinct rules,',contexts,'context fallbacks');

// Exercise the actual render and action entry point without browser-specific state.
let persisted=null;
ctx.window.localStorage={getItem:()=>persisted,setItem:(_,v)=>{persisted=v}};
vm.runInContext(fs.readFileSync(new URL('../assets/underworld-ui.js',import.meta.url),'utf8'),ctx);
U.save(lootMissingFixture);
const markup=ctx.window.VRUnderworldUI.render(G,all);
assert.match(markup,/data-uw-action="loot-missing"/);
assert(ctx.window.VRUnderworldUI.action('loot-missing',G,all,()=>{}));
assert.equal((U.load().active?.log.at(-1)||U.load().history.at(-1).log.at(-1)).loot,'unavailable');
console.log('PASS actual UI render and report action entry point');

// Displayed rank actually controls new challenge difficulty. XP never drops
// after a failure, and active rules never change when rank thresholds are crossed.
const rankFixtures=[{xp:0,rank:1,level:1},{xp:1000,rank:2,level:2},{xp:3000,rank:3,level:3},{xp:7000,rank:4,level:3}];
for(const f of rankFixtures){
 const base={...U.clean(null),xp:f.xp};
 for(let seed=22000;seed<22035;seed++){
  const plan=U.generateGang(G,all,base,seed);
  assert.equal(U.rankFor(base),f.rank);
  assert.equal(plan.ruleContext.rank,f.rank);
  assert.equal(plan.level,f.level);
  let run=U.start(base,plan);
  while(run.active){
   if(U.challenge(run.active).shift)run=U.report(run,'shift',1000);
   const d=U.challenge(run.active),r=d.rule;
   assert(r);
   if(f.rank===1){
    assert.equal(r.conditions.length,1,'novice has one understandable rule at a time');
    assert(!['focus-off','no-cover','no-tags','knife-only','unarmed-only','machine-gun','launcher','nonlethal','blind-clear','throwable-use'].includes(r.id),'no expert challenge for novice');
   }
   if(f.rank<4){assert(r.conditions.length<=2);assert(!['machine-gun','launcher'].includes(r.weapon));}
   run=U.report(run,'success',1001);
  }
  assert(U.rankFor(run)>=f.rank);
 }
}
console.log('PASS four ranks govern mechanic access, combinations and difficulty');

// Expanded criminal campaign: fixed verified map markers and dynamic opportunities,
// never fabricated map coordinates or unrelated passive errands.
assert.equal(G.underworldFinds.filter(f=>f.crimeVariant==='atm').length,121);
assert.equal(G.underworldFinds.filter(f=>f.crimeVariant==='fastfood').length,21);
assert.equal(G.underworldFinds.filter(f=>['store','liquor'].includes(f.crimeVariant)).length,87);
const crimeFull={...all,missions:{...all.missions,m146:true,side184:true,side185:true,m84:true,m91:true,moses:true}};
const crimePool=U.crimeCatalog(G,crimeFull);
const categories=new Set(crimePool.map(t=>t.variant));
for(const v of ['store','liquor','fastfood','deli','kiosk','gunstore','pawn','jewelry','payday','bank','vault','atm','vehicle','van','home','intercept','street','tip','lab'])assert(categories.has(v),v);
assert.equal(crimePool.filter(t=>t.variant==='bank').length,14);
assert.equal(U.streetCatalog(G,crimeFull).filter(t=>t.type==='raid').length,40,'all 39 standard gang bases plus verified supplemental Small Weed Farm');
assert(!U.streetCatalog(G,crimeFull).some(t=>t.id==='ptt-bonus'),'Ultimate edition cannot be assumed');
assert(U.streetCatalog(G,{...crimeFull,missions:{...crimeFull.missions,'gang-ptt-bonus':true}}).some(t=>t.id==='ptt-bonus'));
assert.equal(crimePool.filter(t=>t.variant==='deli').length,2);
assert.equal(crimePool.filter(t=>t.variant==='kiosk').length,1);
assert.equal(crimePool.filter(t=>t.variant==='gunstore').length,2);
assert.equal(crimePool.filter(t=>t.variant==='vault').length,8);
const earlyCrime=U.crimeCatalog(G,empty);
assert(!earlyCrime.some(t=>['bank','vault','payday','jewelry','pawn','atm','vehicle','van','lab','tip'].includes(t.variant)));
assert(earlyCrime.some(t=>t.variant==='store'));
let crimeMemory={...U.clean(null),xp:7000},crimeThemes=new Set(),playedCategories=new Set(),dynamicReserves=0,gangCases=0,crimeCases=0;
for(let seed=820000;seed<820200;seed++){
 const plan=U.generate(G,crimeFull,crimeMemory,seed);assert(plan&&U.repeatablePlan(plan)&&U.tactical(plan));
 if(plan.crime){crimeCases++;crimeThemes.add(plan.theme);assert(U.validate(plan,crimePool));}
 else gangCases++;
 let run=U.start(crimeMemory,plan);
 while(run.active){
  const a=run.active,t=U.current(a),d=U.challenge(a);assert(d&&['raid','stash','robbery'].includes(t.type));
  if(t.type==='robbery'){
   playedCategories.add(t.variant);
   assert(d.body&&d.criteria);assert(!d.stealth||t.variant!=='atm');
   if(t.dynamic){
    assert(t.x===null&&t.y===null,'no invented location for moving/event targets');
    const replaced=U.report(run,'unavailable',1100);
    if(replaced.active?.index===a.index){assert(!U.current(replaced.active).dynamic);assert.equal(U.pressure(replaced.active),U.pressure(a));dynamicReserves++;}
   }
  }
  run=U.report(run,'success',1101);
 }
 crimeMemory=run;
}
assert(gangCases>50&&crimeCases>50);
assert.deepEqual([...categories].filter(v=>!playedCategories.has(v)),[],'all eligible criminal categories actually generated on a long playthrough');
assert(dynamicReserves>5);
console.log('PASS broad criminal generator:',crimeCases,'crime chapters,',gangCases,'gang chapters,',playedCategories.size,'criminal categories,',crimeThemes.size,'crime chapter types');

let fixedFixture,dynamicFixture,uiMemory={...U.clean(null),xp:7000};
for(let seed=8200;seed<8300&&(!fixedFixture||!dynamicFixture);seed++){
 const plan=U.generateCrime(G,crimeFull,uiMemory,seed);let m=U.start(uiMemory,plan);
 while(m.active){
  const t=U.current(m.active);
  if(!fixedFixture&&t.kind==='find'&&t.id.startsWith('uw-crime-'))fixedFixture=m;
  if(!dynamicFixture&&t.dynamic)dynamicFixture=m;
  m=U.report(m,'success',1200);
 }
 uiMemory=m;
}
assert(fixedFixture&&dynamicFixture);
assert(U.repeatablePlan(fixedFixture.active.plan));
U.save(fixedFixture);let fixedHtml=ctx.window.VRUnderworldUI.render(G,crimeFull);
assert.match(fixedHtml,/data-map="find:uw-crime-/);
assert(!G.finds.some(f=>f.id===U.current(fixedFixture.active).id),'generator-only shop is not restored to the regular catalogue');
U.save(dynamicFixture);let dynamicHtml=ctx.window.VRUnderworldUI.render(G,crimeFull);
assert.match(dynamicHtml,/Динамическая игровая возможность/);
assert.doesNotMatch(dynamicHtml,/data-map="dynamic:/);
assert(ctx.window.VRUnderworldUI.action('unavailable',G,crimeFull,()=>{}));
assert(!U.current(U.load().active).dynamic);
console.log('PASS generator-only shop map link and dynamic reserve via actual UI action');

// Report controls are short, explain their exact meaning and separate results
// from mid-stage transitions and a no-penalty replacement.
U.save(revealed);
const reportHtml=ctx.window.VRUnderworldUI.render(G,all);
assert.match(reportHtml,/Как прошёл этап\?/);
assert.match(reportHtml,/uw-report-final/);
assert.match(reportHtml,/uw-report-events/);
assert.match(reportHtml,/data-uw-action="success"[^>]*>.*?<b>Выполнено<\/b>/);
assert.match(reportHtml,/Цель выполнена, все правила соблюдены/);
assert.match(reportHtml,/Цель выполнена, но нарушено правило/);
assert.match(reportHtml,/Цель не выполнена или герой погиб/);
assert.match(reportHtml,/Розыск после цели/);
assert.match(reportHtml,/без штрафа/i);
assert.doesNotMatch(reportHtml,/data-uw-action="exposed"/,'already revealed open phase has no detection-only action');
U.save(streetFirst);
const openingReport=ctx.window.VRUnderworldUI.render(G,all);
assert.match(openingReport,/data-uw-action="shift"/);
assert.match(openingReport,/Только если противник был один/);
assert.match(openingReport,/data-uw-action="exposed"/);
const activeReport=U.report(streetFirst,'exposed',1300);U.save(activeReport);
const exposureReport=ctx.window.VRUnderworldUI.render(G,all);
assert.match(exposureReport,/РЕЗУЛЬТАТ НОВОЙ ЦЕЛИ/);
assert.match(exposureReport,/data-uw-action="success"/);
assert.doesNotMatch(exposureReport,/data-uw-action="unavailable"/);
console.log('PASS report labels, contextual choices, and distinct interim result');
