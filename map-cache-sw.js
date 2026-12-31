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
 const packed=await packedPhoto(event.request);if(packed)return packed;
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
 const packed=await packedPhoto(event.request);if(packed)return packed;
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
/* Opt-in offline pack for the Next atlas. Never cache or modify progress. */
const nextOfflineName='vice-route-atlas-next-v1',nextPhotoName='vice-route-atlas-next-photos-v1';
async function packedPhoto(request){try{if(!(await caches.has(nextPhotoName)))return null;const c=await caches.open(nextPhotoName);return (await c.match(request.url,{ignoreVary:true}))||null}catch{return null}}
self.addEventListener('message',event=>{
 if(event.data?.type!=='vr-next-offline-photos'||!event.ports?.[0])return;
 const port=event.ports[0];event.waitUntil((async()=>{try{
 const raw=event.data.urls;if(!Array.isArray(raw)||raw.length>15000)throw Error('Список фото слишком большой');const root=new URL('./',self.location.href);
 const urls=[...new Set(raw.map(x=>{try{const u=new URL(x,root);if(retiredShopPhoto(u.href))return null;if(u.origin===root.origin&&u.pathname.startsWith(root.pathname)&&photoPath.test(u.pathname.slice(root.pathname.length)))return u.href;if(u.origin==='https://gta6.fbritoferreira.com'&&/^\/screenshots\/[a-zA-Z0-9_.-]+\.(?:webp|jpg|jpeg|png)$/.test(u.pathname))return u.href}catch{}return null}).filter(Boolean))];
 const cache=await caches.open(nextPhotoName);let pos=0,done=0,failed=0;
 async function lane(){while(pos<urls.length){const url=urls[pos++];try{if(!await cache.match(url,{ignoreVary:true})){const r=await fetch(url,{mode:'cors',credentials:'omit',cache:'force-cache'});if(!r.ok||!/^image\//i.test(r.headers.get('content-type')||''))throw Error('Фото недоступно');await cache.put(url,r)}}catch{failed++}done++;if(done%20===0||done===urls.length)port.postMessage({message:'Фото: '+(done-failed)+' / '+urls.length});}}
 await Promise.all(Array.from({length:3},lane));port.postMessage({done:true,ok:!failed,message:failed?'Сохранено '+(done-failed)+' / '+urls.length+' фото. Не загрузилось '+failed+'.':'Сохранено '+done+' проверяемых фото.'});
 }catch(e){port.postMessage({done:true,ok:false,message:'Не удалось сохранить фото: '+e.message})}})());
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='vr-next-offline'||!event.ports?.[0])return;
 const port=event.ports[0];event.waitUntil((async()=>{try{
 const origin=new URL('./',self.location.href),manifest=await fetch(new URL('data/atlas-next-offline.json',origin),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Manifest');return r.json()});
 const atlas=await caches.open(nextOfflineName),maps=await caches.open(name),shell=['?atlas=next',...manifest.shell],tiles=manifest.tiles,total=shell.length+tiles.length;let n=0,fails=0;
 const tasks=[...shell.map(path=>({path,store:atlas})),...tiles.map(path=>({path,store:maps}))];let pos=0;
 async function lane(){while(pos<tasks.length){const {path,store}=tasks[pos++];try{const u=new URL(path,origin);if(u.origin!==origin.origin||!u.pathname.startsWith(origin.pathname))throw Error('Path');const existing=await store.match(u.href);if(!existing||path==='?atlas=next'){const r=await fetch(u.href,{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);await store.put(u.href,r)}}catch{fails++}n++;if(n%12===0||n===total)port.postMessage({message:'Сохранено '+(n-fails)+' / '+total+' файлов'})}}
 await Promise.all(Array.from({length:4},lane));port.postMessage({done:true,ok:fails===0,message:fails?'Не удалось сохранить '+fails+' файлов. Можно повторить.':'Карта и оболочка сохранены ('+total+' файлов).'});
 }catch(e){port.postMessage({done:true,ok:false,message:'Не удалось подготовить офлайн-кэш: '+e.message})}})());
});
async function nextOfflineResponse(event,canonical){try{return await fetch(event.request)}catch(e){const store=await caches.open(nextOfflineName);const saved=await store.match(canonical||event.request);if(saved)return saved;throw e}}
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url),root=new URL('./',self.location.href).pathname;
 if(event.request.method!=='GET')return;
 if(retiredShopPhoto(event.request))return;
 if(url.origin!==self.location.origin){if(url.protocol==='https:'&&event.request.destination==='image'&&!event.request.headers.has('range'))event.respondWith(externalPhotoResponse(event));return}
 if(!url.pathname.startsWith(root))return;
 const path=url.pathname.slice(root.length);
 if(event.request.mode==='navigate'&&url.searchParams.get('atlas')==='next'){event.respondWith(nextOfflineResponse(event,new URL(root+'?atlas=next',self.location.origin).href));return}
 if((event.request.destination==='script'||event.request.destination==='style'||event.request.destination==='font'||/^data\/.*\.(?:js|json)$/.test(path))&&(path.includes('atlas-next')||(()=>{try{return new URL(event.request.referrer).searchParams.get('atlas')==='next'}catch{return false}})())){event.respondWith(nextOfflineResponse(event));return}
 if(event.request.headers?.has('range'))return;
 if(/^assets\/(?:map-icons\/[^/]+\.webp|icons\/vr-(?:icon|brand)-v3\.webp|appearance\/(?:jason|lucia)-hd\.jpg)$/.test(path)&&(()=>{try{return new URL(event.request.referrer).searchParams.get('atlas')==='next'}catch{return false}})()){event.respondWith(nextOfflineResponse(event));return}
 if(photoPath.test(path)){event.respondWith(photoResponse(event));return}
 if(!/^assets\/(map|map-hd|map-aerial)\/[^/]+\.webp$/.test(path))return;
 event.respondWith((async()=>{let cache;try{cache=await caches.open(name);const saved=await cache.match(event.request);if(saved)return saved}catch{}
  const response=await fetch(event.request);if(response.ok&&cache)event.waitUntil(cache.put(event.request,response.clone()).catch(()=>{}));return response;
 })());
});
