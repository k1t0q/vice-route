import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),C=require('../assets/sync-core.js'),{create}=require('../assets/sync-client.js');
const worker=(await import('../server/sync-worker.mjs')).default;
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../server/sync-schema.sql',import.meta.url),'utf8'));
const DB={prepare(sql){let params=[];return {bind(...values){params=values;return this},async first(){return db.prepare(sql).get(...params)||null},async run(){return {meta:db.prepare(sql).run(...params)}}}},async batch(stmts){db.exec('BEGIN');try{const results=[];for(const s of stmts)results.push(await s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}};
const env={DB,REQUEST_LIMIT:{limit:async()=>({success:true})},PAIR_LIMIT:{limit:async()=>({success:true})}};
const endpoint='https://sync.example',origin='https://k1t0q.github.io';
const api=(path,body,token)=>worker.fetch(new Request(endpoint+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}),env);
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const initial=()=>({items:{},missions:{},notes:{},counters:{},queue:[],current:'swamped',schema:2});
function device(state=initial(),store=storage(),options={}){let offline=false;const device={state,store};device.engine=create({endpoint,storage:store,getState:()=>device.state,applyState:s=>device.state=s,...options,fetch:(url,opts)=>{if(offline)throw Error('offline');return worker.fetch(new Request(url,{...opts,headers:{...opts.headers,Origin:origin}}),env)}});device.offline=v=>offline=v;return device}
const a=device({...initial(),items:{f:'done'},missions:{m:true},notes:{m:'local note'}});await a.engine.start();assert.equal(a.engine.info().status,'synced');
const tokenA=JSON.parse(a.store.getItem('vice-route-sync-v1')).token;
const pair=await a.engine.pair();assert.match(pair.code,/^[A-Z2-9]{4}(?:-[A-Z2-9]{4}){3}$/);
const b=device({...initial(),items:{g:'done'},counters:{collect:3}});await b.engine.join(pair.code);await a.engine.sync();assert.equal(a.state.items.g,'done');assert.equal(b.state.items.f,'done');assert.equal(a.state.counters.collect,3);assert.equal(b.state.notes.m,'local note');
assert.equal((await api('/v1/join',{code:pair.code})).status,404,'pair code is single-use');
assert.equal((await api('/v1/sync')).status,401,'private state requires a bearer credential');
const c=device();await c.engine.start();assert.equal(c.state.items.f,undefined,'different connection cannot read another room');
// A stale, idle device must not resurrect a removal, even when it adds something else offline.
b.offline(true);b.state.items.other='done';b.engine.capture();await b.engine.sync();assert(b.engine.info().pending>0);
delete a.state.items.f;a.engine.capture();await a.engine.sync();b.offline(false);await b.engine.sync();await a.engine.sync();assert.equal(b.state.items.f,undefined);assert.equal(a.state.items.other,'done');
// Undo is a new write, not a local-only UI action.
a.state.items.f='done';a.engine.capture();await a.engine.sync();await b.engine.sync();assert.equal(b.state.items.f,'done');a.state.items.f='todo';a.engine.capture();await a.engine.sync();await b.engine.sync();assert.equal(b.state.items.f,'todo');
// A queued offline change survives an engine restart and is sent after reconnection.
b.offline(true);b.state.missions.offline=true;b.engine.capture();await b.engine.sync();b.engine.stop();const bReload=device(b.state,b.store);await bReload.engine.sync();await a.engine.sync();assert.equal(a.state.missions.offline,true);
// Concurrent unrelated changes are merged by atomic compare-and-swap, not last whole-save wins.
a.state.items.a='done';a.engine.capture();bReload.state.items.b='done';bReload.engine.capture();await Promise.all([a.engine.sync(),bReload.engine.sync()]);await a.engine.sync();await bReload.engine.sync();assert.equal(a.state.items.b,'done');assert.equal(bReload.state.items.a,'done');
// Simultaneous same-field edits converge deterministically.
a.state.notes.m='A';a.engine.capture();bReload.state.notes.m='B';bReload.engine.capture();await Promise.all([a.engine.sync(),bReload.engine.sync()]);await a.engine.sync();await bReload.engine.sync();assert.equal(a.state.notes.m,bReload.state.notes.m);
// Removing all marks is a tombstone write. A subsequent poll must not bring them back.
a.state=initial();a.engine.capture();await a.engine.sync();await bReload.engine.sync();assert.equal(bReload.state.items.a,undefined);assert.equal(bReload.state.missions.m,undefined);
const before=JSON.stringify(a.state);a.engine.disconnect();assert.equal(JSON.stringify(a.state),before,'disconnect never erases progress');assert(a.store.getItem('vice-route-before-sync-v1'),'initial local snapshot backed up before connecting');
const expired=await bReload.engine.pair();db.prepare('UPDATE device_pairs SET expires=0').run();assert.equal((await api('/v1/join',{code:expired.code})).status,404,'expired code cannot grant access');
assert.equal((await api('/v1/sync',{ops:[{key:'__proto__',value:'done',clock:1,actor:'a'.repeat(32)}]},tokenA)).status,400);
assert.equal((await api('/v1/sync',{ops:[{key:'notes:x',value:'x'.repeat(5001),clock:1,actor:'a'.repeat(32)}]},tokenA)).status,400);
assert.equal((await worker.fetch(new Request(endpoint+'/v1/sync',{headers:{Origin:'https://other.example',Authorization:'Bearer '+tokenA}}),env)).status,403);
assert.equal(C.newer({clock:5,actor:'b'},{clock:5,actor:'a'}),true);
// Real Underworld fixtures: previously linked clients migrate without re-pairing.
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),ctx=vm.createContext({window:{},matchMedia:()=>({matches:false})});
for(const s of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=s[1].match(/\bsrc="([^"]+)"/);
 if(!src&&s[2].includes('window.VRBootCoverUrl=')&&s[2].includes('document.head.append(preload)'))continue;
 vm.runInContext(src?readFileSync(new URL('../'+src[1].split('?')[0],import.meta.url),'utf8'):s[2],ctx);
 if(ctx.window.GuideCore)break;
}
vm.runInContext(readFileSync(new URL('../assets/underworld.js',import.meta.url),'utf8'),ctx);
const U=ctx.window.VRUnderworld,G=ctx.window.GUIDE,Guide=ctx.window.GuideCore;
const completeProgress={items:Object.fromEntries(G.finds.map(x=>[x.id,'done'])),missions:Object.fromEntries(Guide.storyRoute(G).map(x=>[x.id,true]))};
const blank=C.copy(U.clean(null)),plan=U.generate(G,completeProgress,blank,500),active=C.copy(U.start(blank,plan));
assert(active.active?.plan.id);
let veteran=blank;
for(let seed=1000;seed<1045;seed++){const p=U.generate(G,completeProgress,veteran,seed);veteran=U.start(veteran,p);for(let n=0;n<12&&veteran.active;n++)veteran=U.report(veteran,U.challenge(veteran.active).shift?'shift':'success',seed+n);}
veteran=C.copy(U.start(veteran,U.generate(G,completeProgress,veteran,1200)));assert.equal(veteran.history.length,40);assert(C.validOperations(veteran),'full retained campaign fits the atomic operation envelope');
const pcV1=device({...initial(),items:{pc:'done'}});await pcV1.engine.start();
const phoneV1=device({...initial(),items:{phone:'done'}});await phoneV1.engine.join((await pcV1.engine.pair()).code);
const pcStore=pcV1.store,phoneStore=phoneV1.store,token=JSON.parse(pcStore.getItem('vice-route-sync-v1')).token;
pcV1.engine.stop();phoneV1.engine.stop();
const v2={syncUnderworld:true,chooseUnderworld:()=>{throw Error('Blank phone must not cause conflict')}};
const mobile=device({...phoneV1.state,underworld:blank},phoneStore,v2);await mobile.engine.sync();
assert.equal((await (await api('/v2/sync',undefined,token)).json()).records[C.UNDERWORLD],undefined,'upgraded blank device never uploads an empty campaign');
const pc=device({...pcV1.state,underworld:active},pcStore,v2);await pc.engine.sync();await mobile.engine.sync();
assert.deepEqual(mobile.state.underworld,active,'current chapter arrives on already paired phone');assert.equal(pc.state.items.phone,'done');
const oldResponse=await (await api('/v1/sync',undefined,token)).json();assert(!Object.hasOwn(oldResponse.records,C.UNDERWORLD),'old client cannot see unsupported new field');
const oldWrite=await api('/v1/sync',{ops:[{key:'items:old-device',value:'done',clock:100,actor:'f'.repeat(32)}]},token);assert.equal(oldWrite.status,200);assert(!Object.hasOwn((await oldWrite.json()).records,C.UNDERWORLD));
await pc.engine.sync();assert.equal(pc.state.items['old-device'],'done');assert.deepEqual(pc.state.underworld,active);
assert.equal((await api('/v1/sync',{ops:[{key:C.UNDERWORLD,value:blank,clock:101,actor:'f'.repeat(32)}]},token)).status,400);
assert.equal((await api('/v2/sync',{ops:[{key:C.UNDERWORLD,value:{version:1,active:{},history:[],recent:[],xp:0},clock:101,actor:'f'.repeat(32)}]},token)).status,400);
assert.equal((await api('/v2/sync',undefined)).status,401);
const advanced=C.copy(U.report(active,U.challenge(active.active).shift?'shift':'success',1900));
mobile.offline(true);mobile.state.underworld=advanced;mobile.engine.capture();await mobile.engine.sync();assert(mobile.engine.info().pending>0);
mobile.engine.stop();const mobileReload=device(mobile.state,mobile.store,v2);await mobileReload.engine.sync();await pc.engine.sync();
assert.deepEqual(pc.state.underworld,advanced,'offline intermediate phase survives restart and reaches PC');
assert.deepEqual(pc.engine.underworldRecovery().state,active,'previous campaign state is recoverable');
let completed=advanced;for(let i=0;i<12&&completed.active;i++)completed=C.copy(U.report(completed,'success',2000+i));
assert(!completed.active);pc.state.underworld=completed;pc.engine.capture();await pc.engine.sync();await mobileReload.engine.sync();
assert.deepEqual(mobileReload.state.underworld,completed,'completion, rank XP and history propagate to phone');
assert.equal(mobileReload.state.items.phone,'done');
// Independently played campaigns on two devices require a deliberate choice.
const other=C.copy(U.start(blank,U.generate(G,completeProgress,blank,822)));
let conflicts=0;
const conflict=device({...initial(),items:{third:'done'},underworld:other},storage(),{syncUnderworld:true,chooseUnderworld:(local,remote)=>{conflicts++;assert.deepEqual(local,other);assert.deepEqual(remote,completed);return 'remote'}});
await conflict.engine.join((await pc.engine.pair()).code);assert.equal(conflicts,1);assert.deepEqual(conflict.state.underworld,completed);
assert.deepEqual(conflict.engine.underworldRecovery().state,other,'locally played alternative kept in recovery');
await conflict.engine.sync();assert.equal(conflicts,1,'prompt occurs only on first import');
assert(conflict.engine.recoverUnderworld());await conflict.engine.sync();await pc.engine.sync();assert.deepEqual(pc.state.underworld,other);assert.equal(pc.state.items.third,'done');assert.equal(pc.state.items.phone,'done');
for(const d of [pc,mobileReload,conflict])d.engine.stop();
console.log('Passed: linked device upgrade, empty-phone safety, active phase, offline operations, archive and XP, old client compatibility, conflicting campaigns and recovery.');
for(const d of [a,b,c,bReload])d.engine.stop();db.close();console.log('Passed: two-device initial union, private rooms, single-use/expired pairing, concurrent writes, offline restart, removals/undo, reset, notes, disconnect preservation and input/origin checks.');
