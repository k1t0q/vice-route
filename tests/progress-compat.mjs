import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const baseline='7b74e4f2bec76760787485f4b24676873b742224';
const read=(path,rev)=>rev?execFileSync('git',['show',rev+':'+path],{encoding:'utf8',maxBuffer:128*1024*1024}):readFileSync(new URL('../'+path,import.meta.url),'utf8');
function load(rev){
 const html=read('index.html',rev),context=vm.createContext({window:{}});
 for(const script of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
  const src=script[1].match(/\bsrc="([^"]+)"/);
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
