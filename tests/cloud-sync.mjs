import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),C=require('../assets/sync-core.js'),{create}=require('../assets/sync-client.js');
const worker=(await import('../server/sync-worker.mjs')).default;
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../server/sync-schema.sql',import.meta.url),'utf8'));
const DB={prepare(sql){let params=[];return {bind(...values){params=values;return this},async first(){return db.prepare(sql).get(...params)||null},async run(){return {meta:db.prepare(sql).run(...params)}}}},async batch(stmts){db.exec('BEGIN');try{const results=[];for(const s of stmts)results.push(await s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}};
const env={DB,REQUEST_LIMIT:{limit:async()=>({success:true})},PAIR_LIMIT:{limit:async()=>({success:true})}};
const endpoint='https://sync.example',origin='https://k1t0q.github.io';
const api=(path,body,token)=>worker.fetch(new Request(endpoint+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}),env);
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const initial=()=>({items:{},missions:{},notes:{},counters:{},queue:[],current:'swamped',schema:2});
function device(state=initial(),store=storage()){let offline=false;const device={state,store};device.engine=create({endpoint,storage:store,getState:()=>device.state,applyState:s=>device.state=s,fetch:(url,opts)=>{if(offline)throw Error('offline');return worker.fetch(new Request(url,{...opts,headers:{...opts.headers,Origin:origin}}),env)}});device.offline=v=>offline=v;return device}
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
for(const d of [a,b,c,bReload])d.engine.stop();db.close();console.log('Passed: two-device initial union, private rooms, single-use/expired pairing, concurrent writes, offline restart, removals/undo, reset, notes, disconnect preservation and input/origin checks.');
