/* Only immutable map images are intercepted; HTML, data and progress are untouched. */
'use strict';
const version=(new URL(self.location.href).searchParams.get('map')||'day-bb19216b1685').replace(/[^a-zA-Z0-9_-]/g,''),name='vice-route-map-'+version;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url),root=new URL('./',self.location.href).pathname;
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(root+'assets/map')||!/^assets\/(map|map-hd)\/[^/]+\.webp$/.test(url.pathname.slice(root.length)))return;
 event.respondWith((async()=>{let cache;try{cache=await caches.open(name);const saved=await cache.match(event.request);if(saved)return saved}catch{}
  const response=await fetch(event.request);if(response.ok&&cache)event.waitUntil(cache.put(event.request,response.clone()).catch(()=>{}));return response;
 })());
});
