/* Persistent map files and prepared raster tiles. Never deletes saved entries. */
(function(root){
'use strict';
const scriptURL=typeof document!=='undefined'?document.currentScript?.src:null;
const version=()=>String(root.GUIDE?.mapMeta?.version||'day-bb19216b1685').replace(/[^a-zA-Z0-9_-]/g,'');
const name=()=>'vice-route-map-'+version();
const resolve=path=>new URL(path,document.baseURI).href;
const workerURL=()=>new URL('atlas-cache-worker.js?v=20261210-idle1',scriptURL||resolve('assets/atlas-cache.js')).href;
const nativeKey=(z,x,y)=>resolve('assets/map-prepared/'+version()+'/v1/'+z+'/'+x+'/'+y+'.png');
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
 const sw=new URL('../map-cache-sw.js',scriptURL||resolve('assets/atlas-cache.js'));sw.searchParams.set('map',version());sw.searchParams.set('photos','1');
 root.navigator.serviceWorker.addEventListener('controllerchange',()=>{warmVisiblePhotos().catch(()=>{})});
 registration=root.navigator.serviceWorker.register(sw.href,{scope:new URL('./',sw).href,updateViaCache:'none'}).catch(()=>null);
 root.navigator.storage?.persist?.().catch(()=>{});
 return registration;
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
 const key=nativeKey(z,x,y);if(!worker||workerFailed||!writable||saving.has(key)||encoding>=16||bitmap.width===1)return;
 saving.add(key);encoding++;
 createImageBitmap(bitmap).then(copy=>{try{worker.postMessage({type:'tile',key,bitmap:copy},[copy])}catch{copy.close();saving.delete(key);encoding--}}).catch(()=>{saving.delete(key);encoding--});
}
function show(){const caption=typeof document!=='undefined'&&document.querySelector('.atlas-caption');if(!caption||!status)return;let text=caption.querySelector('[data-map-cache-status]');if(status.ready){text?.remove();return}if(!text){text=document.createElement('small');text.dataset.mapCacheStatus='';text.className='atlas-cache-status';caption.append(text)}text.textContent=status.failed?'Не удалось сохранить карту':status.finished?'Карта сохранена частично':('Сохраняю карту · '+Math.round(status.percent||0)+'%')}
function pause(){const now=Date.now();if(worker&&now-lastPause>200){lastPause=now;worker.postMessage({type:'pause',until:now+1200})}}
function start(viewport){
 show();if(viewport&&!viewport.dataset.mapCacheBound){viewport.dataset.mapCacheBound='1';viewport.addEventListener('pointerdown',pause,{passive:true});viewport.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')pause()},{passive:true});viewport.addEventListener('wheel',pause,{passive:true})}
 if(started)return;started=true;
 cache().then(c=>{
  if(!c)return;
  root.navigator?.storage?.persist?.().catch(()=>{});
  registerCache();
  if(typeof root.Worker!=='function')return;
  try{worker=new root.Worker(workerURL());worker.onmessage=e=>{if(e.data.type==='saved'){saving.delete(e.data.key);encoding=Math.max(0,encoding-1)}else if(e.data.type==='status'){status=e.data;if(status.failed)writable=false;show()}};worker.onerror=()=>{workerFailed=true;saving.clear();encoding=0;worker.terminate()};worker.postMessage({type:'start',cache:name(),manifest:resolve('data/map-cache-manifest.json'),base:resolve('./')});document.addEventListener('visibilitychange',()=>worker?.postMessage({type:'visible',visible:!document.hidden}))}catch{workerFailed=true}
 });
}
root.ViceMapCache={fetch:fetchFile,readTile,saveTile,start,pause};
// Register even when opening a mission, appearance or secrets deep link directly.
registerCache();
})(window);
