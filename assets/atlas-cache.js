/* Persistent map files and prepared raster tiles. Never deletes saved entries. */
(function(root){
'use strict';
const scriptURL=typeof document!=='undefined'?document.currentScript?.src:null;
const version=()=>String(root.GUIDE?.mapMeta?.version||'day-bb19216b1685').replace(/[^a-zA-Z0-9_-]/g,'');
const name=()=>'vice-route-map-'+version();
const resolve=path=>new URL(path,document.baseURI).href;
const workerURL=()=>new URL('atlas-cache-worker.js?v=20261217-hybrid1',scriptURL||resolve('assets/atlas-cache.js')).href;
const nativeKey=(z,x,y)=>resolve('assets/map-prepared/'+version()+'/v1/'+z+'/'+x+'/'+y+'.png');
const touchOnly=!!root.matchMedia?.('(pointer: coarse) and (hover: none)').matches;
let opened,worker,started=false,workerFailed=false,writable=true,lastPause=0,status,encoding=0,registration;
const photoPath=/^assets\/(?:photos|mission-photos|beauty|tattoos|appearance|vehicles|catalog|responsive|icons)\/(?:[^/]+\/)*[^/]+\.(?:webp|avif|png|jpe?g|gif)$/i;
// A first visit may display some photos before the service worker takes control.
// Save those already-decoded local images in small batches, using the browser's HTTP cache.
async function warmVisiblePhotos(){
 if(!root.navigator?.serviceWorker?.controller||document.hidden)return;
 const base=new URL('./',document.baseURI),urls=new Set();
 for(const img of document.images||[]){
  if(!img.complete||!img.naturalWidth)continue;
  try{const u=new URL(img.currentSrc||img.src,base);if(u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&photoPath.test(u.pathname.slice(base.pathname.length)))urls.add(u.href)}catch{}
 }
 const list=[...urls].slice(0,80);
 for(let i=0;i<list.length&&!document.hidden;i+=2)await Promise.all(list.slice(i,i+2).map(u=>fetch(u,{cache:'force-cache'}).then(r=>r.body?.cancel()).catch(()=>{})));
}
function registerCache(){
 if(registration||!root.navigator?.serviceWorker)return registration;
 const sw=new URL('../map-cache-sw.js',scriptURL||resolve('assets/atlas-cache.js'));sw.searchParams.set('map',version());sw.searchParams.set('photos','3');sw.searchParams.set('aerial','2');
 root.navigator.serviceWorker.addEventListener('controllerchange',()=>{warmVisiblePhotos().catch(()=>{})});
 registration=root.navigator.serviceWorker.register(sw.href,{scope:new URL('./',sw).href,updateViaCache:'none'}).catch(()=>null);
 root.navigator.storage?.persist?.().catch(()=>{});
 return registration;
}
// Warm the local photo catalog once per browser, without blocking map interaction.
let photoJob=null,photoPauseUntil=0;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function preloadPhotos(data){
 if(photoJob||!root.caches||!root.navigator?.onLine||root.matchMedia?.('(pointer: coarse)').matches||root.navigator.connection?.saveData||/^(?:slow-)?2g|3g$/.test(root.navigator.connection?.effectiveType||''))return photoJob;
 photoJob=(async()=>{
  await sleep(2200);
  const base=new URL('./',document.baseURI),urls=new Set(),seen=new WeakSet();
  function add(value){try{const u=new URL(value,base);if(u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&photoPath.test(u.pathname.slice(base.pathname.length)))urls.add(u.href)}catch{}}
  function visit(value){if(typeof value==='string'){if(value.startsWith('assets/'))add(value);return}if(!value||typeof value!=='object'||seen.has(value)||value.exploration)return;seen.add(value);for(const v of Object.values(value))visit(v)}
  visit(root.VICE_PHOTOS);visit(data);
  const store=await root.caches.open('vice-route-photos-v1'),saved=new Set((await store.keys()).map(r=>r.url)),pending=[...urls].filter(u=>!saved.has(u));let cursor=0;
  async function lane(){while(cursor<pending.length){while(document.hidden||Date.now()<photoPauseUntil||root.navigator.connection?.saveData||[...document.images].some(img=>!img.complete&&img.loading==='eager'&&img.getBoundingClientRect().bottom>0&&img.getBoundingClientRect().top<root.innerHeight))await sleep(800);const url=pending[cursor++];try{const response=await fetch(url,{cache:'force-cache',priority:'low'});if(response.ok&&/^image\//i.test(response.headers.get('content-type')||'')){const headers=new Headers(response.headers);headers.set('x-vice-cached-at',String(Date.now()));headers.delete('content-encoding');headers.delete('content-length');await store.put(url,new Response(response.body,{headers}))}}catch{}await sleep(160)}}
  await lane();
 })().catch(()=>{}).finally(()=>{photoJob=null});
 return photoJob;
}
const saving=new Set();
function cache(){return opened||(opened=Promise.resolve().then(()=>root.caches?.open(name())).catch(()=>null))}
async function match(key){try{return await (await cache())?.match(key)}catch{return null}}
async function fetchFile(path,options={}){
 const key=resolve(path),saved=await match(key);if(saved)return saved;
 const response=await fetch(key,{cache:'force-cache',...options});
 if(response.ok&&writable){const copy=response.clone();cache().then(c=>c?.put(key,copy)).catch(()=>{writable=false})}
 return response;
}
async function readTile(z,x,y){const saved=await match(nativeKey(z,x,y));return saved?createImageBitmap(await saved.blob()):null}
function saveTile(z,x,y,bitmap){
 const key=nativeKey(z,x,y);if(!worker||workerFailed||!writable||saving.has(key)||encoding>=(touchOnly?4:16)||bitmap.width===1)return;
 saving.add(key);encoding++;
 createImageBitmap(bitmap).then(copy=>{try{worker.postMessage({type:'tile',key,bitmap:copy},[copy])}catch{copy.close();saving.delete(key);encoding--}}).catch(()=>{saving.delete(key);encoding--});
}
let deferredStatus=0,aerialStatus=null,displayLoading=null;
function show(){
 const caption=typeof document!=='undefined'&&document.querySelector('.atlas-caption');if(!caption)return;
 const rows=[];
 if(status&&!status.ready)rows.push(status.failed?'Обычная карта · ошибка сохранения':status.finished?'Обычная карта · сохранена частично':('Обычная карта · '+Math.min(99,Math.round(status.percent||0))+'%'));
 if(aerialStatus?.degraded)rows.push(aerialStatus.ready?'Цветная карта · базовая детализация':'Цветная карта · резервная загрузка…');
 else if(aerialStatus&&!aerialStatus.ready)rows.push(aerialStatus.failed?'Цветная карта · ошибка загрузки':aerialStatus.percent==null?'Цветная карта · загрузка…':('Цветная карта · '+Math.min(99,Math.floor(aerialStatus.percent))+'%'));
 if(displayLoading&&!rows.some(t=>t.startsWith(displayLoading==='aerial'?'Цветная карта':'Обычная карта')))rows.push((displayLoading==='aerial'?'Цветная карта':'Обычная карта')+' · подготовка…');
 let text=caption.querySelector('[data-map-cache-status]');
 if(!rows.length){text?.remove();return}
 if(!text){text=document.createElement('small');text.dataset.mapCacheStatus='';text.className='atlas-cache-status';text.setAttribute('role','status');caption.append(text)}
 const value=rows.join('\n');if(text.textContent!==value)text.textContent=value;
}
function setDisplayLoading(mode,active){if(active)displayLoading=mode;else if(displayLoading===mode)displayLoading=null;show()}
function pause(){const now=Date.now();photoPauseUntil=now+(touchOnly?2000:1200);if(worker&&now-lastPause>200){lastPause=now;worker.postMessage({type:'pause',until:photoPauseUntil})}}
function start(viewport){
 show();if(viewport&&!viewport.dataset.mapCacheBound){viewport.dataset.mapCacheBound='1';viewport.addEventListener('pointerdown',pause,{passive:true});viewport.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')pause()},{passive:true});viewport.addEventListener('wheel',pause,{passive:true})}
 if(started)return;started=true;
 cache().then(c=>{
  if(!c)return;
  root.navigator?.storage?.persist?.().catch(()=>{});
  registerCache();
  if(typeof root.Worker!=='function')return;
  status={percent:0};show();try{worker=new root.Worker(workerURL());worker.onmessage=e=>{if(e.data.type==='saved'){saving.delete(e.data.key);encoding=Math.max(0,encoding-1)}else if(e.data.type==='status'){status=e.data;if(status.failed)writable=false;show()}};worker.onerror=()=>{workerFailed=true;status={failed:true};show();saving.clear();encoding=0;worker.terminate()};worker.postMessage({type:'start',cache:name(),manifest:resolve('data/map-cache-manifest.json'),base:resolve('./'),mobile:touchOnly,mediumOnly:true});document.addEventListener('visibilitychange',()=>worker?.postMessage({type:'visible',visible:!document.hidden}))}catch{workerFailed=true;status={failed:true};show()}
 });
}
// Keep a single HD request per page. If it fails, reuse the previous packed map
// rather than starting another 38 MB request for every visible tile.
let aerialJob=null,aerialOverview=null;
const aerialPacks={hd:{version:2,count:21845},base:{version:1,count:5461}};
async function readAerialPack(response,report){
 const total=Number(response.headers.get('content-length'))||0;
 if(!report||!response.body?.getReader)return response.blob();
 const reader=response.body.getReader(),chunks=[];let loaded=0,last=0;
 while(true){const {done,value}=await reader.read();if(done)break;chunks.push(value);loaded+=value.byteLength;const now=Date.now();if(now-last>=180){last=now;aerialStatus.percent=total?100*loaded/total:null;show()}}
 aerialStatus.percent=99;show();return new Blob(chunks,{type:'application/octet-stream'});
}
function validAerialIndex(index,pack,count){
 const entries=Object.entries(index||{});if(entries.length!==count)return false;
 let end=0;
 for(const [key,entry] of entries){if(!Array.isArray(entry)||entry.length!==2)return false;const [offset,length]=entry;if(!/^\d+-\d+-\d+$/.test(key)||!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<=0||offset+length>pack.size)return false;end=Math.max(end,offset+length)}
 return end===pack.size;
}
async function loadAerialPack(spec,report){
 const indexURL=resolve('assets/map-aerial/tiles-v'+spec.version+'.json'),packURL=resolve('assets/map-aerial/tiles-v'+spec.version+'.bin');
 const store=await cache();
 const read=async(cached)=>{
  const [ir,pr]=cached?await Promise.all([store?.match(indexURL),store?.match(packURL)]):await Promise.all([fetch(indexURL,{cache:'reload'}),fetch(packURL,{cache:'reload'})]);
  if(!ir?.ok||!pr?.ok)throw Error('Aerial pack unavailable');
  const [index,pack]=await Promise.all([ir.json(),readAerialPack(pr,report&&!cached)]);
  if(!validAerialIndex(index,pack,spec.count))throw Error('Incomplete aerial pack');
  if(!cached&&store){try{await Promise.all([store.put(indexURL,new Response(JSON.stringify(index),{headers:{'content-type':'application/json'}})),store.put(packURL,new Response(pack,{headers:{'content-type':'application/octet-stream'}}))])}catch{}}
  return {index,pack,version:spec.version};
 };
 try{return await read(true)}catch{}
 // Only remove these two version-specific aerial entries, never other map
 // assets, photos or saved progress. Cache the replacement only once validated.
 if(store){try{await Promise.all([store.delete(indexURL),store.delete(packURL)])}catch{}}
 return read(false);
}
function preloadAerial(){
 if(aerialJob)return aerialJob;
 aerialStatus={percent:null};show();
 aerialOverview=new Image();aerialOverview.src=resolve('assets/map-aerial/overview-full-v1.webp');
 const overviewReady=aerialOverview.decode?aerialOverview.decode().catch(()=>{}):Promise.resolve();
 aerialJob=(async()=>{
  try{const [loaded]=await Promise.all([loadAerialPack(aerialPacks.hd,true),overviewReady]);aerialStatus={ready:true,percent:100};show();return loaded}
  catch{aerialStatus={degraded:true,percent:null};show()}
  try{const loaded=await loadAerialPack(aerialPacks.base,false);aerialStatus={degraded:true,ready:true};show();return loaded}
  catch{aerialStatus={failed:true};show();return null}
 })();
 return aerialJob;
}
async function aerialTile(z,x,y){const key=z+'-'+x+'-'+y,loaded=await preloadAerial();const entry=loaded?.index[key];if(entry)return loaded.pack.slice(entry[0],entry[0]+entry[1],'image/webp');if(z===7){const parent=await aerialTile(6,Math.floor(x/2),Math.floor(y/2)),bitmap=await createImageBitmap(parent);try{const canvas=document.createElement('canvas');canvas.width=canvas.height=192;canvas.getContext('2d').drawImage(bitmap,(x%2)*bitmap.width/2,(y%2)*bitmap.height/2,bitmap.width/2,bitmap.height/2,0,0,192,192);return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Aerial fallback encoding')),'image/webp',.92))}finally{bitmap.close()}}const response=await fetchFile('assets/map-aerial/'+key+'.webp');if(!response.ok)throw Error('Aerial tile '+response.status);return response.blob()}
root.ViceMapCache={fetch:fetchFile,readTile,saveTile,start,pause,preloadPhotos,preloadAerial,aerialTile,setDisplayLoading,show};
// Register even when opening a mission, appearance or secrets deep link directly.
registerCache();
})(window);
