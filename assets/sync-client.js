/* Optional cloud transport. The original vice-route-v1 save remains the local source of truth. */
(function(root){
'use strict';
const C=root.ViceSyncCore,KEY='vice-route-sync-v1',RECOVERY='vice-route-underworld-recovery-v1';
const rand=n=>Array.from(root.crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
function create(opts){
 const storage=opts.storage||root.localStorage,fetcher=opts.fetch||((...args)=>root.fetch(...args)),endpoint=opts.endpoint,syncPath=opts.syncUnderworld?'/v2/sync':'/v1/sync';
 let meta=null,baseline=C.flatten(opts.getState()),busy=false,timer=null,stopped=false,status='local',lastOK=0,lastError='',actor=rand(16),listeners=[];
 try{const saved=JSON.parse(storage.getItem(KEY)||'null');if(saved?.version===1&&/^[a-f0-9]{64}$/.test(saved.token)){meta=saved;meta.records=meta.records||{};meta.pending=meta.pending||{};meta.clock=Number(meta.clock)||0;baseline=meta.snapshot||baseline}}catch{}
 const info=()=>({connected:!!meta,status,lastOK,error:lastError,pending:meta?Object.keys(meta.pending).length:0});
 const emit=()=>{for(const fn of listeners)fn(info())};
 const setStatus=(s,e='')=>{status=s;lastError=e;emit()};
 function persist(){if(!meta)return;meta.snapshot=baseline;storage.setItem(KEY,JSON.stringify(meta))}
 function enqueue(values){for(const [key,value] of Object.entries(values)){const op={key,value,clock:++meta.clock,actor};if(!C.validOp(op)){if(key===C.UNDERWORLD)throw Error('Не удалось синхронизировать операции: сохранение слишком большое или повреждено.');continue;}meta.records=C.merge(meta.records,[op]);meta.pending[key]=op}}
 function capture(state=opts.getState()){
  if(!meta)return;const next=C.flatten(state),changes=Object.create(null);
  for(const key of new Set([...Object.keys(baseline),...Object.keys(next)]))if((key!==C.UNDERWORLD||opts.syncUnderworld&&meta.underworldImported)&&!C.equal(next[key],baseline[key]))changes[key]=C.own(next,key)?next[key]:null;
  if(Object.keys(changes).length){try{enqueue(changes);baseline=next;persist();setStatus('pending');schedule(600)}catch(e){setStatus('error',e.message||'Не удалось сохранить очередь синхронизации.');throw e}}
 }
 function schedule(delay=20000){if(stopped)return;clearTimeout(timer);timer=setTimeout(()=>{void sync()},delay);timer?.unref?.()}
 async function request(path,body,credential=meta?.token){
  const headers={'Content-Type':'application/json'};if(credential)headers.Authorization='Bearer '+credential;
  let r;try{r=await fetcher(endpoint+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})}catch{throw Error('Нет связи с облаком. Отметки сохранены на устройстве.')}
  if(!r.ok){const e=Error(r.status===400?'Проверь код подключения: введи все 16 символов.':r.status===404?'Код истёк или уже использован. Создай новый код на первом устройстве.':r.status===429?'Слишком много попыток. Подожди минуту.':r.status===401?'Подключение больше недоступно. Свяжи устройства заново.':'Нет связи с облаком. Отметки сохранены на устройстве.');e.status=r.status;throw e}
  return r.json();
 }
 function receive(records){if(!records||typeof records!=='object')throw Error('Неверный ответ облака');const ops=Object.entries(records).map(([key,v])=>({key,...v}));if(!ops.every(C.validOp))throw Error('Неверный ответ облака');for(const op of ops)meta.clock=Math.max(meta.clock,op.clock);meta.records=C.merge(meta.records,ops)}
 function backups(){try{const list=JSON.parse(storage.getItem(RECOVERY)||'[]');return Array.isArray(list)?list:[]}catch{return []}}
 function remember(value){
  if(!C.hasOperations(value))return;
  const list=backups();if(C.equal(list[0]?.state,value))return;
  storage.setItem(RECOVERY,JSON.stringify([{saved:Date.now(),state:C.copy(value)},...list].slice(0,5)));
 }
 function apply(){
  const local=opts.getState(),next=C.stateFrom(meta.records,local);
  if(!C.equal(C.flatten(next),C.flatten(local))){
   if(opts.syncUnderworld&&!C.equal(local.underworld,next.underworld))remember(local.underworld);
   opts.applyState(next);
  }
  baseline=C.flatten(opts.getState());persist();
 }
 function importUnderworld(){
  if(!opts.syncUnderworld||meta.underworldImported)return;
  const local=opts.getState().underworld,remote=meta.records[C.UNDERWORLD]?.value;
  if(!C.validOperations(local))throw Error('Сохранение операций недоступно; обмен не выполнен.');
  if(C.hasOperations(local)&&!C.equal(local,remote)){
   if(remote===undefined){enqueue({[C.UNDERWORLD]:local});}
   else{
    // Do not guess which independently played campaign belongs on both devices.
    remember(local);remember(remote);
    if(opts.chooseUnderworld?.(local,remote)==='local')enqueue({[C.UNDERWORLD]:local});
   }
  }
  meta.underworldImported=true;persist();
 }
 async function sync(){
  clearTimeout(timer);if(!meta||stopped)return;if(busy){schedule(1200);return}if(opts.isEditing?.()){schedule(2000);return}
  busy=true;setStatus('syncing');
  try{
   capture();const remote=await request(syncPath);receive(remote.records);capture();
   if(!meta.imported){enqueue(C.initialValues(opts.getState(),meta.records));meta.imported=true;persist()}
   importUnderworld();apply();
   while(Object.keys(meta.pending).length){
    const ops=[];let bytes=16;for(const op of Object.values(meta.pending)){const size=typeof TextEncoder==='function'?new TextEncoder().encode(JSON.stringify(op)).length:JSON.stringify(op).length*3;if(ops.length&&(bytes+size>180000||ops.length>=200))break;ops.push(op);bytes+=size+1}const response=await request(syncPath,{ops});receive(response.records);
    for(const op of ops){const queued=meta.pending[op.key];if(queued?.clock===op.clock&&queued.actor===op.actor)delete meta.pending[op.key]}
    // New input arriving during a network request is queued before any remote state is applied.
    capture();apply();
   }
   lastOK=Date.now();setStatus('synced');
  }catch(e){setStatus('offline',e.message||'Нет связи с облаком. Отметки сохранены на устройстве.');try{persist()}catch{}}
  finally{busy=false;schedule(status==='synced'?20000:15000)}
 }
 async function connect(token){if(meta)throw Error('Сначала отключи текущее устройство');
  storage.setItem('vice-route-before-sync-v1',JSON.stringify({saved:Date.now(),state:opts.getState()}));
  baseline=C.flatten(opts.getState());meta={version:1,token,clock:0,records:{},pending:{},snapshot:baseline,imported:false};persist();await sync();return info();
 }
 async function start(){if(meta)return info();const r=await request('/v1/create',{},null);return connect(r.token)}
 async function join(code){if(meta)throw Error('Это устройство уже подключено');const r=await request('/v1/join',{code},null);return connect(r.token)}
 async function pair(){if(!meta)await start();await sync();if(status!=='synced')throw Error(lastError||'Дождись подключения к облаку');return request('/v1/pair',{})}
 function disconnect(){if(busy)throw Error('Дождись завершения синхронизации');storage.removeItem(KEY);meta=null;clearTimeout(timer);baseline=C.flatten(opts.getState());setStatus('local')}
 function subscribe(fn){listeners.push(fn);fn(info());return()=>listeners=listeners.filter(f=>f!==fn)}
 function stop(){stopped=true;clearTimeout(timer)}
 function recoverUnderworld(){const entry=backups()[0];if(!opts.syncUnderworld||!entry||!C.validOperations(entry.state)||busy)return false;const current=opts.getState();remember(current.underworld);opts.applyState({...current,underworld:entry.state});capture();return true;}
 if(meta){capture();schedule(10)}
 return {info,capture,sync,start,join,pair,disconnect,subscribe,stop,underworldRecovery:()=>backups()[0]||null,recoverUnderworld};
}
root.ViceSync={create,storageKey:KEY};if(typeof module==='object'&&module.exports)module.exports=root.ViceSync;
})(typeof globalThis==='object'?globalThis:this);
