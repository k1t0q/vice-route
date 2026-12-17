import {readFileSync,statSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const code=readFileSync(new URL('../assets/atlas-cache.js',import.meta.url),'utf8');
const maps=new Map();let requests=0,denied=false,quota=false;
const key=r=>typeof r==='string'?r:r.url;
const caches={async open(name){if(denied)throw Error('Storage unavailable');if(!maps.has(name))maps.set(name,new Map());const entries=maps.get(name);return {async match(r){return entries.get(key(r))?.clone()},async put(r,response){if(quota)throw Error('QuotaExceededError');entries.set(key(r),response.clone())},async keys(){return [...entries.keys()].map(url=>({url}))},delete(){throw Error('Map cache must never evict saved files')}}}};
function page(){const root={caches,GUIDE:{mapMeta:{version:'day-test'}}};const context=vm.createContext({window:root,URL,fetch:async()=>{requests++;return new Response('tile',{headers:{'Content-Type':'image/webp'}})},document:{currentScript:{src:'https://example.test/vice-route/assets/atlas-cache.js'},baseURI:'https://example.test/vice-route/'},createImageBitmap:async blob=>({size:blob.size}),Promise,Date});vm.runInContext(code,context);return root.ViceMapCache}
const api=page(),path='assets/map/5-10-10.webp';
assert.equal(await (await api.fetch(path)).text(),'tile');await new Promise(r=>setTimeout(r,0));const count=requests;
assert.equal(await (await api.fetch(path)).text(),'tile');assert.equal(requests,count,'saved source image must not go back to the network');
const reopened=page();await reopened.fetch(path);assert.equal(requests,count,'saved map files must survive a new page context');
const store=await caches.open('vice-route-map-day-test');await store.put('https://example.test/vice-route/assets/map-prepared/day-test/v1/7/42/40.png',new Response('prepared'));
assert.equal((await reopened.readTile(7,42,40)).size,8,'prepared tiles must be read from persistent storage');
quota=true;assert.equal(await (await api.fetch('assets/map/5-11-11.webp')).text(),'tile');await new Promise(r=>setTimeout(r,0));assert.equal(await (await api.fetch(path)).text(),'tile','storage quota failure must preserve existing files');quota=false;
denied=true;const unavailable=page();assert.equal(await (await unavailable.fetch(path)).text(),'tile','blocked storage must not block map loading');denied=false;

const workerCode=readFileSync(new URL('../assets/atlas-cache-worker.js',import.meta.url),'utf8'),messages=[];
let network=0,closed=false;
const manifest=[{path:'assets/map/a.webp',bytes:4},{path:'assets/map-hd/b.webp',bytes:4}];
const worker=vm.createContext({caches,URL,Response,Blob,Date:{now:()=>Date.now()+10000},setTimeout:fn=>setTimeout(fn,0),fetch:async url=>{if(url.endsWith('.json'))return new Response(JSON.stringify(manifest));network++;return new Response('data')},self:{postMessage:m=>messages.push(m)},OffscreenCanvas:class{constructor(w,h){this.width=w;this.height=h}getContext(){return {drawImage(bitmap){assert(!bitmap.closed)}}}async convertToBlob(){return new Blob(['png'],{type:'image/png'})}}});
vm.runInContext(workerCode,worker);vm.runInContext('resumeAt=0;',worker);
await worker.self.onmessage({data:{type:'start',cache:'worker-test',base:'https://example.test/vice-route/',manifest:'https://example.test/manifest.json'}});
assert.equal(network,2);assert(messages.some(m=>m.type==='status'&&m.ready),'background download must finish with every source file saved');
const bitmap={width:512,height:512,closed:false,close(){this.closed=true;closed=true}};
await worker.self.onmessage({data:{type:'tile',key:'https://example.test/native.png',bitmap}});await new Promise(r=>setTimeout(r,20));assert(closed,'encoder must release its transferred bitmap');assert(await (await caches.open('worker-test')).match('https://example.test/native.png'));
const warm=vm.createContext({caches,URL,Response,Date:{now:()=>Date.now()+10000},setTimeout:fn=>setTimeout(fn,0),fetch:async url=>{assert(url.endsWith('.json'),'a complete saved map must not be downloaded again');return new Response(JSON.stringify(manifest))},self:{postMessage(){}}});vm.runInContext(workerCode,warm);vm.runInContext('resumeAt=0;',warm);await warm.self.onmessage({data:{type:'start',cache:'worker-test',base:'https://example.test/vice-route/',manifest:'https://example.test/manifest.json'}});

// The hybrid preload stores only ordinary medium files; HD is still fetched on demand.
let mediumNetwork=[];
const hybrid=vm.createContext({caches,URL,Response,Date:{now:()=>Date.now()+10000},setTimeout:fn=>setTimeout(fn,0),fetch:async url=>{if(url.endsWith('.json'))return new Response(JSON.stringify(manifest));mediumNetwork.push(url);return new Response('data')},self:{postMessage(){}}});
vm.runInContext(workerCode,hybrid);vm.runInContext('resumeAt=0;',hybrid);
await hybrid.self.onmessage({data:{type:'start',cache:'hybrid-worker-test',base:'https://example.test/vice-route/',manifest:'https://example.test/manifest.json',mediumOnly:true}});
assert.equal(mediumNetwork.length,1);assert(mediumNetwork[0].includes('/assets/map/'));assert(!(await (await caches.open('hybrid-worker-test')).match('https://example.test/vice-route/assets/map-hd/b.webp')));

const listeners={},scope={location:{href:'https://example.test/vice-route/map-cache-sw.js?map=day-test',origin:'https://example.test'},addEventListener:(name,fn)=>listeners[name]=fn,skipWaiting(){},clients:{claim(){}}};
vm.runInNewContext(readFileSync(new URL('../map-cache-sw.js',import.meta.url),'utf8'),{self:scope,caches,URL,fetch:async()=>{requests++;return new Response('network')}});
let response,pending=[];listeners.fetch({request:{url:'https://example.test/vice-route/'+path,method:'GET'},respondWith:p=>response=p,waitUntil:p=>pending.push(p)});assert.equal(await (await response).text(),'tile');await Promise.all(pending);
response=null;listeners.fetch({request:{url:'https://example.test/vice-route/index.html',method:'GET'},respondWith:p=>response=p});assert.equal(response,null,'HTML updates must not be trapped by the map cache');
const files=JSON.parse(readFileSync(new URL('../data/map-cache-manifest.json',import.meta.url),'utf8'));assert.equal(new Set(files.map(f=>f.path)).size,files.length);for(const file of files){assert(/^assets\/(map|map-hd)\/[^/]+\.webp$/.test(file.path));assert.equal(statSync(new URL('../'+file.path,import.meta.url)).size,file.bytes)}
console.log('Passed: persistent map and prepared tiles survive reopening, cache never evicts, quota/storage failures remain usable, worker saves sources and rasters, service worker leaves HTML untouched.');

// Photos use a stable cache independent of map releases and do not block guide updates.
const photoListeners={},photoScope={location:{href:'https://example.test/vice-route/map-cache-sw.js?map=day-test&photos=1',origin:'https://example.test'},addEventListener:(name,fn)=>photoListeners[name]=fn,skipWaiting(){},clients:{claim(){}}};
let photoNetwork=0,failPhoto=false,now=1000000000;
function startPhotoWorker(){vm.runInNewContext(readFileSync(new URL('../map-cache-sw.js',import.meta.url),'utf8'),{self:photoScope,caches,URL,Response,Headers,Date:{now:()=>now},fetch:async()=>{photoNetwork++;if(failPhoto)throw Error('offline');return new Response('photo-'+photoNetwork,{headers:{'Content-Type':'image/webp'}})}});}
startPhotoWorker();
async function photoRequest(path){let response,pending=[];photoListeners.fetch({request:{url:'https://example.test/vice-route/'+path,method:'GET',headers:new Headers()},respondWith:p=>response=p,waitUntil:p=>pending.push(p)});if(!response)return null;const result=await response;await Promise.all(pending);return result.text()}
const photo='assets/mission-photos/m120.webp';
assert.equal(await photoRequest(photo),'photo-1');assert.equal(await photoRequest(photo),'photo-1');assert.equal(photoNetwork,1,'warm photo must not use network');
const photoStore=await caches.open('vice-route-photos-v1');assert(await photoStore.match('https://example.test/vice-route/'+photo));
now+=25*60*60*1000;assert.equal(await photoRequest(photo),'photo-1','warm image remains immediate');assert.equal(photoNetwork,1,'no daily refresh with weekly policy');
now+=7*24*60*60*1000;assert.equal(await photoRequest(photo),'photo-1','stale image displays immediately');assert.equal(photoNetwork,2);assert.equal(await photoRequest(photo),'photo-2','background refresh replaces image');
now+=8*24*60*60*1000;assert.equal(await photoRequest(photo),'photo-2');assert.equal(photoNetwork,2,'only one background refresh per worker session');
startPhotoWorker();failPhoto=true;assert.equal(await photoRequest(photo),'photo-2','offline photo remains available after worker restart');assert.equal(photoNetwork,3);
for(const p of ['index.html','data/mission-media.js','assets/appearance/hero.mp4','assets/atlas-cache.js'])assert.equal(await photoRequest(p),null,p+' must not be cached');
failPhoto=false;quota=true;assert.equal(await photoRequest('assets/beauty/new.webp'),'photo-4','quota errors do not block uncached photos');quota=false;
console.log('Passed: persistent photo cache, immediate warm hits, weekly background refresh, offline fallback, quota handling and no HTML/data/video interception.');

// Only retired retail photos are removed from persistent browser caches.
const retiredPhoto='https://gta6.fbritoferreira.com/screenshots/gta6-convenience-store-002.webp',retainedPhoto='https://gta6.fbritoferreira.com/screenshots/gta6-safe-327.webp';
const retailCacheName='vice-route-external-photos-stable-v2',retailEntries=new Map([[retiredPhoto,new Response('old')],[retainedPhoto,new Response('safe')]]),retailListeners={};
const retailCaches={async keys(){return [retailCacheName,'vice-route-map-day-test']},async open(name){assert.equal(name,retailCacheName,'must not open map caches for photo cleanup');return {async keys(){return [...retailEntries.keys()].map(url=>({url}))},async delete(r){return retailEntries.delete(r.url)}}}};
vm.runInNewContext(readFileSync(new URL('../map-cache-sw.js',import.meta.url),'utf8'),{self:{...scope,addEventListener:(name,fn)=>retailListeners[name]=fn},caches:retailCaches,URL,fetch:async()=>{throw Error('must not fetch retired photos')}});
let purge;retailListeners.activate({waitUntil:p=>purge=p});await purge;
assert(!retailEntries.has(retiredPhoto));assert(retailEntries.has(retainedPhoto));
let intercepted=false;retailListeners.fetch({request:{url:retiredPhoto,method:'GET',destination:'image',headers:new Headers()},respondWith(){intercepted=true}});assert(!intercepted,'retired shop images must not be cached again');
console.log('Passed: retired retail photos removed without evicting safe photos or map data.');
