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
let count=0,steps=0; const themes=new Set();
for(const progress of [empty,{items:{},missions:{coffee:true}},all,{items:{},missions:{m159:true}}]){
 let memory=U.clean(null);const pool=U.catalog(G,progress);assert(pool.length>=3); const by=new Map(pool.map(x=>[x.key,x]));
 for(let i=0;i<1000;i++){
  const p=U.generate(G,progress,memory,i+1);assert(p,'generation should succeed');assert(p.stages.length>=3&&p.stages.length<=6);assert(U.validate(p,pool));themes.add(p.theme);
  const keys=p.stages.flatMap(s=>s.options.map(t=>t.kind+':'+t.id));assert.equal(keys.length,new Set(keys).size,'unique planned locations');
  const theme=U.themes.find(t=>t.id===p.theme);if(theme.same){const raids=p.stages.map(s=>s.options[0]).filter(t=>t.type==='raid');assert(raids.every(t=>t.group===raids[0].group),'gang campaigns use one verified faction');}
  for(const s of p.stages){assert(s.options.length>=2);for(const t of s.options){assert(by.has(t.key));assert(t.kind==='gang'||t.kind==='find');assert(t.photo||t.type==='race');assert(Number.isFinite(t.x)&&Number.isFinite(t.y));assert(!t.bonus||!progress.items[t.bonus.id]||progress.items[t.bonus.id]!=='done');}}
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
for(let i=0;i<20;i++){const p=U.generate(G,all,advanced,10000+i);assert(p);levels.add(p.level);advanced=U.start(advanced,p);while(advanced.active)advanced=U.report(advanced,'success',10000+i);}
assert.deepEqual([...levels],[1,2,3]);assert.equal(advanced.history.at(-1).ending,'Безупречный финал');
const endPool=U.catalog(G,all);assert(endPool.some(t=>t.type==='race'));assert(endPool.some(t=>t.type==='robbery'));assert(!endPool.some(t=>t.type==='scan'||t.type==='recover'),'no one-time goals on full save');
assert(!U.catalog(G,empty).some(t=>t.type==='race'||t.type==='robbery'||t.type==='recover'),'do not assume unlocks');
let branches=0;const covered=new Set();
function walk(m,seen=new Set()){
 if(!m.active){assert(m.history.length);return}
 const a=m.active,t=U.current(a),key=t.kind+':'+t.id;
 assert(!seen.has(key),'no actual route repeats a location');const add=new Set(seen);add.add(key);covered.add(t.type);
 for(const status of ['success','partial','failed','unavailable']){branches++;const next=U.report(m,status,Date.now());assert(next!==m);if(next.active&&next.active.index>a.index&&status!=='success')assert.notEqual(next.active.order[0],0,'complication must lead to a distinct preplanned branch');walk(next,add);}
}
for(const progress of [empty,all,{items:{},missions:{m159:true}}]){
 const p=U.generate(G,progress,U.clean(null),123);walk(U.start(U.clean(null),p));
}
assert(covered.has('raid')&&covered.has('photo'));assert(branches>1000);
console.log('Exhaustive branch transitions:',branches,'rare/legendary tiers verified');
assert(themes.size>=7,'varied templates'); console.log('UNDERWORLD PASS',count,'campaigns,',steps,'transitions,',themes.size,'themes');
