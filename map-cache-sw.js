/* Map and photo caches are independent. Never intercept HTML, guide data or progress. */
'use strict';
const version=(new URL(self.location.href).searchParams.get('map')||'day-bb19216b1685').replace(/[^a-zA-Z0-9_-]/g,''),name='vice-route-map-'+version;
const photoName='vice-route-photos-v1',photoAge=7*24*60*60*1000;
const photoPath=/^assets\/(?:photos|mission-photos|beauty|tattoos|appearance|vehicles|catalog|responsive|icons)\/(?:[^/]+\/)*[^/]+\.(?:webp|avif|png|jpe?g|gif)$/i;
const refreshes=new Map(),refreshAttempts=new Set();
self.addEventListener('install',()=>self.skipWaiting());
function retiredShopPhoto(value){
 try{const u=new URL(typeof value==='string'?value:value.url);return u.hostname==='gta6.fbritoferreira.com'&&/^\/screenshots\/(?:gta6-)?(?:convenience-store|liquor-store)-\d+\.webp$/i.test(u.pathname)}catch{return false}
}
async function purgeRetiredShopPhotos(){
 try{for(const name of await caches.keys()){
  if(!name.startsWith('vice-route-external-photos-')&&name!=='vice-route-photos-v1')continue;
  const cache=await caches.open(name);
  for(const key of await cache.keys())if(retiredShopPhoto(key))await cache.delete(key);
 }}catch{}
}
self.addEventListener('activate',event=>event.waitUntil((async()=>{await purgeRetiredShopPhotos();await self.clients.claim()})()));
async function savePhoto(cache,request,response){
 if(!cache||!response.ok||!/^image\//i.test(response.headers.get('content-type')||''))return;
 const headers=new Headers(response.headers);
 headers.set('x-vice-cached-at',String(Date.now()));
 headers.delete('content-encoding');headers.delete('content-length');
 await cache.put(request,new Response(response.body,{status:response.status,statusText:response.statusText,headers}));
}
function refreshPhoto(cache,request){
 const key=request.url;if(refreshes.has(key))return refreshes.get(key);
 const pending=(async()=>{try{const r=await fetch(request,{cache:'no-cache'});if(r.ok)await savePhoto(cache,request,r)}catch{}finally{refreshes.delete(key)}})();
 refreshes.set(key,pending);return pending;
}
async function photoResponse(event){
 let cache,saved;try{cache=await caches.open(photoName);saved=await cache.match(event.request,{ignoreVary:true})}catch{}
 if(saved){
  const at=Number(saved.headers.get('x-vice-cached-at')||0);
  if((!at||Date.now()-at>=photoAge)&&!refreshAttempts.has(event.request.url)){refreshAttempts.add(event.request.url);event.waitUntil(refreshPhoto(cache,event.request))}
  return saved;
 }
 const response=await fetch(event.request,{cache:'force-cache'});
 if(response.ok&&cache)event.waitUntil(savePhoto(cache,event.request,response.clone()).catch(()=>{}));
 return response;
}
// Cache only images actually requested by the interface; opaque entries are bounded.
const externalPrefix='vice-route-external-photos-',externalName=externalPrefix+'stable-v2',externalLimit=128;
let externalStore,externalWrites=Promise.resolve();
function getExternalStore(){return externalStore||(externalStore=(async()=>{return await caches.open(externalName)})().catch(()=>null))}
async function externalPhotoResponse(event){
 const request=event.request,cache=await getExternalStore();
 if(cache){try{const saved=await cache.match(request);if(saved)return saved}catch{}}
 const response=await fetch(request,{cache:'force-cache'});
 if(cache&&(response.type==='opaque'||(response.ok&&/^image\//i.test(response.headers.get('content-type')||'')))){
  const copy=response.clone();
  const task=externalWrites.catch(()=>{}).then(async()=>{try{await cache.put(request,copy);const keys=await cache.keys();for(const key of keys.slice(0,Math.max(0,keys.length-externalLimit)))await cache.delete(key)}catch{}});
  externalWrites=task;event.waitUntil(task);
 }
 return response;
}
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url),root=new URL('./',self.location.href).pathname;
 if(event.request.method!=='GET')return;
 if(retiredShopPhoto(event.request))return;
 if(url.origin!==self.location.origin){if(url.protocol==='https:'&&event.request.destination==='image'&&!event.request.headers.has('range'))event.respondWith(externalPhotoResponse(event));return}
 if(!url.pathname.startsWith(root))return;
 const path=url.pathname.slice(root.length);
 if(event.request.headers?.has('range'))return;
 if(photoPath.test(path)){event.respondWith(photoResponse(event));return}
 if(!/^assets\/(map|map-hd|map-aerial)\/[^/]+\.webp$/.test(path))return;
 event.respondWith((async()=>{let cache;try{cache=await caches.open(name);const saved=await cache.match(event.request);if(saved)return saved}catch{}
  const response=await fetch(event.request);if(response.ok&&cache)event.waitUntil(cache.put(event.request,response.clone()).catch(()=>{}));return response;
 })());
});
