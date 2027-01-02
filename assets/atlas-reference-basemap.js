/* GPU atlas: one canvas for the basemap, individual symbols.
 * Map art stays local. Native 512px fragments are cropped from the HD cache;
 * large parent images have a bounded lifetime instead of becoming DOM tiles.
 */
(function(root){
'use strict';
const {homeCamera,constrainCamera,maxScale,routeDisplayPoints}=root.ViceAtlas;
const legacy=root.ViceAtlas.create,scriptURL=typeof document!=='undefined'?document.currentScript?.src:null;
const asset=path=>new URL(path,new URL('.',scriptURL||new URL('assets/atlas-webgl.js',document.baseURI))).href;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const toLngLat=p=>[p.x/4096*360-180,Math.atan(Math.sinh(Math.PI*(1-2*p.y/4096)))*180/Math.PI];
const fromLngLat=p=>({x:(p.lng+180)/360*4096,y:(1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2*4096});
const tilePlan=(z,x,y)=>z>=6?{kind:'hd',key:'5/'+Math.floor(x/2**(z-5))+'/'+Math.floor(y/2**(z-5)),parts:2**(z-5),x:x%2**(z-5),y:y%2**(z-5)}:z===5||z===3?{kind:'direct',key:z+'/'+x+'/'+y}:{kind:z===4?'compose':'overview',z,x,y};
const mobileMap=()=>!!root.matchMedia?.('(pointer: coarse) and (hover: none)').matches;
let library;
function gpuAvailable(){try{if(typeof root.WebGL2RenderingContext!=='function')return false;const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{antialias:false});if(!gl)return false;gl.getExtension('WEBGL_lose_context')?.loseContext();return true}catch{return false}}
function loadLibrary(){return library||(library=import(asset('vendor/maplibre/maplibre-gl.mjs')).then(M=>{M.setWorkerUrl(asset('vendor/maplibre/maplibre-gl-worker.mjs'));M.setWorkerCount(2);M.setMaxParallelImageRequests(mobileMap()?6:10);return M}))}
function createTiles(opts){
 const mobile=mobileMap(),requests=new AbortController(),parents=new Map(),small=new Map();let dead=false;const active={hd:0,small:0},waiters={hd:[],small:[]};
 const url=path=>new URL(path,document.baseURI).href;
 // Limit simultaneous image decoding as well as network requests on phones.
 async function run(fn,lane){const limit=lane==='hd'?(mobile?1:2):(mobile?2:4);if(active[lane]>=limit)await new Promise(resolve=>waiters[lane].push(resolve));else active[lane]++;try{if(dead)throw new DOMException('Atlas closed','AbortError');return await fn()}finally{const next=waiters[lane].shift();if(next)next();else active[lane]--}}
 async function image(path,cache,limit,use){
  if(!cache.has(path)){const entry={users:0,promise:(root.ViceMapCache?root.ViceMapCache.fetch(url(path),{signal:requests.signal}):fetch(url(path),{signal:requests.signal})).then(r=>{if(!r.ok)throw Error('Map tile '+r.status);return r.blob()}).then(blob=>createImageBitmap(blob))};cache.set(path,entry);entry.promise.catch(()=>{if(cache.get(path)===entry)cache.delete(path)})}
  const entry=cache.get(path);cache.delete(path);cache.set(path,entry);entry.users++;
  try{return await use(await entry.promise)}finally{entry.users--;for(const [key,candidate] of cache){if(cache.size<=limit)break;if(!candidate.users){cache.delete(key);candidate.promise.then(b=>b.close()).catch(()=>{})}}}
 }
 function blank(){const c=document.createElement('canvas');c.width=c.height=1;return createImageBitmap(c)}
 async function crop(bitmap,x,y,w,h){return createImageBitmap(bitmap,x,y,w,h,{resizeWidth:512,resizeHeight:512,resizeQuality:'high'})}
 async function direct(z,x,y){if(z===3&&root.VICE_TATTOOS?.mapTiles&&!root.VICE_TATTOOS.mapTiles.includes(x+'-'+y))return blank();const key=z+'/'+x+'/'+y,path=z===3?'assets/map/3-'+x+'-'+y+'.webp':opts.tile(key);if(!path)return blank();try{return await image(path,small,12,b=>createImageBitmap(b))}catch{return blank()}}
 async function tile(z,x,y){
  const plan=tilePlan(z,x,y);
  if(plan.kind==='direct')return direct(z,x,y);
  if(plan.kind==='hd'){
   const path=opts.hdTile?.(plan.key);if(!path)return blank();
   return image(path,parents,6,bitmap=>{const size=bitmap.width/plan.parts;return crop(bitmap,plan.x*size,plan.y*size,size,size)});
  }
  if(plan.kind==='compose'){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');
   const bitmaps=await Promise.all([direct(5,x*2,y*2),direct(5,x*2+1,y*2),direct(5,x*2,y*2+1),direct(5,x*2+1,y*2+1)]);bitmaps.forEach((bitmap,i)=>{ctx.drawImage(bitmap,(i%2)*256,Math.floor(i/2)*256,256,256);bitmap.close()});
   return createImageBitmap(canvas);
  }
  return image('assets/map/overview-low.webp',small,12,bitmap=>{const size=bitmap.width/2**z;return crop(bitmap,x*size,y*size,size,size)});
 }
 return {async load(params,abort){const [z,x,y]=params.url.split('://')[1].split('/').map(Number);if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');let cached=false;const lane=z>=6?'hd':'small';const read=async()=>{if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');const saved=await root.ViceMapCache?.readTile(z,x,y).catch(()=>null);cached=!!saved;return saved};let data=mobile?await run(async()=>{const saved=await read();if(saved)return saved;if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');return tile(z,x,y)},lane):await read();if(!data)data=await run(async()=>{if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');return tile(z,x,y)},lane);if(dead||abort.signal.aborted){data.close();throw new DOMException('Aborted','AbortError')}if(!cached)root.ViceMapCache?.saveTile(z,x,y,data);opts.onNativeTile?.(z,x,y);return {data}},destroy(){dead=true;requests.abort();for(const lane of Object.values(waiters))for(const resolve of lane.splice(0))resolve();for(const cache of [parents,small]){for(const entry of cache.values())entry.promise.then(b=>b.close()).catch(()=>{});cache.clear()}}};
}
// MapLibre requires rasterized symbols. Load supplied artwork directly so SVG
// image elements never need to fetch external resources inside an SVG image.
const markerImageCache=new Map();
function loadMarkerImage(src){
 if(!src)return Promise.resolve(null);
 const url=new URL(src,document.baseURI).href;
 if(!markerImageCache.has(url))markerImageCache.set(url,new Promise(resolve=>{
  const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src=url;
 }));
 return markerImageCache.get(url);
}
async function iconImage(p,found=false,number=0,partial=false,stealth=false){
 const canvas=document.createElement('canvas');canvas.width=number?80:48;canvas.height=48;
 const ctx=canvas.getContext('2d'),dx=number?16:0;
  function finish(){if(partial){ctx.fillStyle='#24211b';ctx.beginPath();ctx.arc(38,38,9,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f4ce65';ctx.beginPath();ctx.arc(38,38,7,-Math.PI/2,Math.PI/2);ctx.lineTo(38,38);ctx.fill()}if(stealth){ctx.fillStyle='#272131';ctx.beginPath();ctx.roundRect(24,23,23,24,7);ctx.fill();ctx.fillStyle='#c6b5fa';ctx.beginPath();ctx.moveTo(36,25);ctx.bezierCurveTo(39,31,34,32,40,35);ctx.bezierCurveTo(41,32,43,33,44,37);ctx.bezierCurveTo(46,45,29,48,28,40);ctx.bezierCurveTo(27,34,34,31,36,25);ctx.fill();ctx.fillStyle='#272131';ctx.beginPath();ctx.moveTo(36,35);ctx.quadraticCurveTo(44,43,36,45);ctx.quadraticCurveTo(30,43,36,35);ctx.fill()}else if(found){ctx.fillStyle='#182a26';ctx.beginPath();ctx.roundRect(25+dx,25,22,22,8);ctx.fill();ctx.fillStyle='#a8f0d7';ctx.font='bold 20px sans-serif';ctx.fillText('✓',28+dx,43)}if(number){ctx.fillStyle='#191522';ctx.strokeStyle='#e8c67d';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(53,0,26,25,7);ctx.fill();ctx.stroke();ctx.fillStyle='#fff5d5';ctx.font='bold 17px sans-serif';ctx.fillText(String(number),number>9?56:61,18)}return ctx.getImageData(0,0,canvas.width,48)}
 const direct=p.el.querySelector('img.atlas-pin-image')?.getAttribute('src')||p.el.querySelector('svg image')?.getAttribute('href');
 const svg=p.el.querySelector('svg')?.outerHTML;
 let image=p.refSprite?.image||(direct?await loadMarkerImage(direct):null);
 if(!image&&svg&&!direct){
  image=await loadMarkerImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"').replaceAll('currentColor','#17151c')));
 }
 if(image){
  ctx.save();
  if(p.refSprite){const {x,y,size}=p.refSprite;ctx.drawImage(image,x,y,size,size,2+dx,1,44,44)}else ctx.drawImage(image,2+dx,1,44,44);ctx.restore();
 }else{
  // Keep the location visible even if an artwork file cannot be decoded.
  ctx.fillStyle='#f3cf64';ctx.strokeStyle='#17151c';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(24+dx,24,17,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 return finish();
}

function create(opts){
 const satelliteHost=['localhost','127.0.0.1','[::1]'].includes(root.location?.hostname)||root.location?.origin==='https://k1t0q.github.io'&&root.location.pathname.startsWith('/vice-route/');
 const satelliteParam=new URLSearchParams(root.location?.search||'').get('gtamap-preview');
 // iOS home-screen web apps may have a separate storage partition from Safari.
 // Default to the new color layer there, without changing progress or map style.
 const standalone=!!(root.navigator?.standalone||root.matchMedia?.('(display-mode: standalone)').matches);
 let satelliteRemembered=null;
 if(satelliteHost)try{satelliteRemembered=root.localStorage.getItem('vice-route-satellite-preview')}catch{}
 const satellitePreview=satelliteHost;
 // Reference never writes the classic map preference.
 root.ViceMapCache?.start(opts.viewport);if(!satellitePreview&&opts.mapStyle==='aerial')root.ViceMapCache?.preloadAerial?.();
 if(!gpuAvailable()){opts.viewport.dataset.renderer='leaflet';const result=legacy(opts);requestAnimationFrame(()=>root.dispatchEvent(new Event('vr-atlas-ready')));return result}
 const el=opts.viewport,mobile=mobileMap();const linearProbe=new URLSearchParams(root.location?.search||'').get('maplinear')!=='0';const fastProfile=mobile&&new URLSearchParams(root.location?.search||'').get('mapfast')!=='0';const renderRatio=Math.min(root.devicePixelRatio||1,fastProfile?1.5:2);let pins=opts.pins;let moving=false,hoverTimer=null,hoverPoint=null;let width=el.clientWidth,height=el.clientHeight;let selected=opts.selected,camera=constrainCamera(opts.camera||homeCamera(width,height),width,height),map,ready=false,dead=false,fallback,resize,tiles,protocol,M,stage,focusMarker,recovering=false,dark=!!opts.dark,aerial=opts.mapStyle==='aerial';
 const hint=root.ViceAtlas.createPinHint(el);const pinByKey=key=>pins.find(p=>p.key===key);function hintPoint(p,point){return map?.project?.(toLngLat(displayPoint(p)))||point}function closestPin(keys,point){return keys.map(pinByKey).filter(Boolean).map(p=>{const q=hintPoint(p,point);return {p,d:Math.hypot(q.x-point.x,q.y-point.y)}}).sort((a,b)=>a.d-b.d)[0]?.p}
 el.dataset.renderer='webgl-loading';opts.plane.hidden=true;el.querySelector('.atlas-markers').hidden=true;
 stage=document.createElement('div');stage.className='atlas-gpu';stage.style.opacity='0';stage.style.background='transparent';el.style.backgroundImage=(dark?'linear-gradient(#0008,#0008),':'')+"url('"+asset(aerial?'map-aerial/overview-full-v1.webp':'map/overview-low.webp')+"')";el.style.backgroundSize=(dark?'100% 100%,':'')+(4096*camera.scale)+'px '+(4096*camera.scale)+'px';el.style.backgroundPosition=(dark?'center,':'')+(width/2-camera.x*camera.scale)+'px '+(height/2-camera.y*camera.scale)+'px';el.style.backgroundRepeat='no-repeat';stage.setAttribute('aria-label','Интерактивная карта: перетаскивание и масштабирование');el.append(stage);
 const snapshot=()=>map?{...fromLngLat(map.getCenter()),scale:2**(map.getZoom()-3)}:camera;
 const iconKey=p=>p.refClusterCount?'ref-cluster-'+p.refClusterCount:p.routeNumber?'route-'+p.routeNumber+(p.el.classList.contains('is-found')?'-found':''):pinKind(p)+(p.el.classList.contains('is-stealth')?(p.el.classList.contains('is-found')?'-stealth-found':'-stealth'):p.el.classList.contains('is-found')?'-found':p.el.classList.contains('is-partial')?'-partial':'');
 const routeData=()=>{const ordered=pins.filter(p=>p.routeNumber).sort((a,b)=>a.routeNumber-b.routeNumber);return {type:'FeatureCollection',features:ordered.length>1?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:ordered.map(toLngLat)}}]:[]}};
 let routeDisplay=new Map(),routeScale=0;
 function syncRouteDisplay(force=false){const scale=snapshot().scale;if(!force&&routeScale===scale)return false;routeScale=scale;const had=routeDisplay.size;routeDisplay=routeDisplayPoints?routeDisplayPoints(pins,scale):new Map();return !!(had||routeDisplay.size)}
 const displayPoint=p=>routeDisplay.get(p.key)||p;
 const leaders=()=>({type:'FeatureCollection',features:pins.filter(p=>routeDisplay.has(p.key)).map(p=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[toLngLat(p),toLngLat(displayPoint(p))]}}))});
 const features=()=>({type:'FeatureCollection',features:pins.map(p=>({type:'Feature',properties:{key:p.key,icon:iconKey(p),found:!!p.refFound,groupFrame:p.el.classList.contains('vr-gang-overview-pin')},geometry:{type:'Point',coordinates:toLngLat(displayPoint(p))}}))});
 const pinKind=p=>p.refArtKey||['gang-kingfishers','gang-kolt','gang-m7','gang-polilla','gang-final','gang-san','gang-ptt','gang-guardia','robbery','jewelry','pawn','robberyStore','payday','robberySafe','randy','wyman','stat','meditation','hideout','race','race-challenge','car','motorcycle','air','helipad','boat','bike','container','weapon','weaponshop','watch','tattoo','hair','shop','unique-clothing','publications','cards','waink','clothing','secret','easter','find'].find(k=>p.el.classList.contains(k))||'car';
 function chosen(){const p=opts.referenceSelectedElement?null:pins.find(p=>p.key===selected);return {type:'FeatureCollection',features:p?[{type:'Feature',properties:{key:p.key,icon:iconKey(p)},geometry:{type:'Point',coordinates:toLngLat(displayPoint(p))}}]:[]}}
 // Explicit opt-in online satellite view on the existing site; default remains unchanged.
  let satelliteAttribution=null,satelliteStatus=null,satelliteTimer=0,satelliteGeneration=0,referenceSatelliteShown=false,referenceFadeTimer=0;
 const satellitePending=new Set(),satelliteErrors=new Set();let satelliteDone=0,satelliteReady=false;const satellitePercent=()=>Math.min(99,Math.floor(100*satelliteDone/Math.max(1,satelliteDone+satellitePending.size+satelliteErrors.size)));
 // Store only cacheable tiles actually viewed or immediately adjacent to the viewport.
 const satelliteCacheName='vice-route-satellite-r2-v1',satelliteLimit=mobile?192:384;
 const mediumName='vice-route-satellite-r2-medium-z4-v1',mediumZoom=4,mediumSide=2**mediumZoom,mediumCount=mediumSide**2,mediumLimit=64*1024*1024;
 let mediumStore=null,mediumInventory=null,mediumBytes=0,mediumTimer=0,mediumAbort=null,mediumJob=null,mediumComplete=false,mediumRetryAt=0,mediumStatus=null;
 const isMedium=path=>path.startsWith(mediumZoom+'/');
 let satelliteStore=null,satelliteWrites=Promise.resolve(),satelliteWarmTimer=0,satelliteWarmAbort=null,satelliteLastCamera=null;
 const satelliteUrl=path=>'https://tiles.gtamap.io/gta6/satellite-r2/'+path+'.webp';
 function connectSatellite(){if(!document.head||document.head.querySelector('[data-vr-satellite-connect]'))return;const link=document.createElement('link');link.rel='preconnect';link.href='https://tiles.gtamap.io';link.crossOrigin='anonymous';link.dataset.vrSatelliteConnect='1';document.head.append(link)}
 if(satellitePreview&&aerial)connectSatellite();
 const satelliteCache=()=>satelliteStore||(satelliteStore=Promise.resolve().then(()=>root.caches?.open(satelliteCacheName)).catch(()=>null));
 const mediumCache=()=>mediumStore||(mediumStore=Promise.resolve().then(()=>root.caches?.open(mediumName)).catch(()=>null));
 // The first visible tile must not wait for a full inventory of the disk cache.
 const inventory=store=>mediumInventory||(mediumInventory=(async()=>{const keys=await store.keys();let bytes=0;for(let i=0;i<keys.length;i+=16){const rows=await Promise.all(keys.slice(i,i+16).map(key=>store.match(key)));for(const r of rows)bytes+=Number(r?.headers.get('x-vr-bytes'))||0}mediumBytes=bytes})().catch(()=>{mediumInventory=null;throw Error('Medium cache inventory unavailable')}));
 const fresh=saved=>saved&&Number(saved.headers.get('x-vr-expires'))>Date.now();
 function mediumAllowed(){return satellitePreview&&aerial&&!!map&&!dead&&!moving&&!document.hidden&&!root.navigator?.connection?.saveData&&!/^(?:slow-)?2g$|^3g$/.test(root.navigator?.connection?.effectiveType||'')&&root.navigator?.onLine!==false}
 function mediumLabel(done){if(done===null){mediumStatus?.remove();mediumStatus=null;return}const host=el.closest?.('.atlas-shell')?.querySelector('.atlas-caption');if(!host)return;if(!mediumStatus){mediumStatus=document.createElement('small');mediumStatus.className='atlas-cache-status';mediumStatus.setAttribute('role','status');host.append(mediumStatus)}mediumStatus.textContent='Кеш · '+Math.floor(100*done/mediumCount)+'%'}
 function cancelMedium(){clearTimeout(mediumTimer);mediumTimer=0;mediumAbort?.abort();mediumLabel(null)}
 function scheduleMedium(){if(!mediumAllowed()||mediumComplete||mediumJob||mediumTimer||Date.now()<mediumRetryAt)return;mediumTimer=setTimeout(()=>{mediumTimer=0;if(!mediumAllowed()||satellitePending.size){scheduleMedium();return}const controller=new AbortController();mediumAbort=controller;mediumJob=(async()=>{const store=await mediumCache();if(!store){mediumRetryAt=Date.now()+60000;return}const saved=new Set();const keys=await store.keys();for(let i=0;i<keys.length;i+=16){if(controller.signal.aborted)return;const batch=keys.slice(i,i+16),rows=await Promise.all(batch.map(key=>store.match(key)));rows.forEach((r,j)=>{if(fresh(r))saved.add(batch[j].url)})}let done=saved.size;const c=snapshot(),span=4096/mediumSide,paths=[];for(let x=0;x<mediumSide;x++)for(let y=0;y<mediumSide;y++)paths.push({path:mediumZoom+'/'+x+'/'+y,d:Math.hypot(x+.5-c.x/span,y+.5-c.y/span)});paths.sort((a,b)=>a.d-b.d);for(const {path} of paths){if(controller.signal.aborted||!mediumAllowed()||satellitePending.size)return;const url=satelliteUrl(path);if(saved.has(url))continue;mediumLabel(done);await satelliteBlob(path,controller.signal,true);if(controller.signal.aborted)return;if(!fresh(await store.match(url))){mediumRetryAt=Date.now()+60000;return}done++;await new Promise(r=>setTimeout(r,mobile?400:250))}mediumComplete=true})().catch(()=>{if(!controller.signal.aborted)mediumRetryAt=Date.now()+30000}).finally(()=>{mediumJob=null;mediumAbort=null;mediumLabel(null);if(!mediumComplete&&mediumAllowed()&&Date.now()>=mediumRetryAt)scheduleMedium()})},1200)}
 async function fetchSatelliteBlob(path,signal,lowPriority=false){
  const url=satelliteUrl(path),mid=isMedium(path),store=await (mid?mediumCache():satelliteCache());
  if(signal.aborted)throw new DOMException('Aborted','AbortError');
  if(store){
   try{const saved=await store.match(url);if(fresh(saved))return await saved.blob();if(saved&&!mid)await store.delete(url)}catch{}
  }
  const controller=new AbortController(),cancel=()=>controller.abort(),timeout=setTimeout(cancel,20000);signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();let response,blob;try{response=await fetch(url,{signal:controller.signal,credentials:'omit',priority:lowPriority?'low':'auto'});if(!response.ok){const error=Error('Satellite HTTP '+response.status);error.noRetry=response.status<500;throw error}blob=await response.blob()}finally{clearTimeout(timeout);signal.removeEventListener('abort',cancel)}
  const control=response.headers.get('cache-control')||'',age=Number(response.headers.get('age')||0),maxAge=Number((control.match(/(?:^|,)\s*max-age=(\d+)/i)||[])[1]||0);
  // Respect origin caching instructions; no-store, private/no-cache or absent lifetime are not persisted.
  if(store&&blob.size>0&&blob.size<2*1024*1024&&maxAge>age&&!/(?:no-store|no-cache|private)/i.test(control)&&!signal.aborted){
   const expires=Date.now()+Math.min(maxAge-age,86400*7)*1000;
   satelliteWrites=satelliteWrites.catch(()=>{}).then(async()=>{try{if(mid){await inventory(store);const old=await store.match(url),oldBytes=Number(old?.headers.get('x-vr-bytes'))||0;if(mediumBytes-oldBytes+blob.size>mediumLimit)return;await store.put(url,new Response(blob,{headers:{'content-type':blob.type,'x-vr-expires':String(expires),'x-vr-bytes':String(blob.size)}}));mediumBytes+=blob.size-oldBytes;return}await store.put(url,new Response(blob,{headers:{'content-type':blob.type,'x-vr-expires':String(expires)}}));const keys=await store.keys();for(const key of keys.slice(0,Math.max(0,keys.length-satelliteLimit)))await store.delete(key)}catch{}});
   if(mid&&lowPriority)await satelliteWrites;
  }
  return blob;
 }
 // Coalesce overlapping overview/detail and adjacent prefetch requests for the same URL.
 const satelliteFlights=new Map();
 function satelliteBlob(path,signal,lowPriority=false){if(signal.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));let job=satelliteFlights.get(path);if(!job||job.controller.signal.aborted){const controller=new AbortController();job={controller,users:0,promise:null};const entry=job;job.promise=fetchSatelliteBlob(path,controller.signal,lowPriority).finally(()=>{if(satelliteFlights.get(path)===entry)satelliteFlights.delete(path)});satelliteFlights.set(path,job)}job.users++;return new Promise((resolve,reject)=>{let released=false;const release=()=>{if(released)return;released=true;signal.removeEventListener('abort',cancel);job.users--;if(!job.users&&satelliteFlights.get(path)===job)job.controller.abort()};const cancel=()=>{release();reject(new DOMException('Aborted','AbortError'))};signal.addEventListener('abort',cancel,{once:true});job.promise.then(blob=>{if(!released){release();if(lowPriority&&isMedium(path))satelliteWrites.then(()=>resolve(blob),()=>resolve(blob));else resolve(blob)}},error=>{if(!released){release();reject(error)}});if(signal.aborted)cancel()})}
 function cancelSatelliteWarm(){clearTimeout(satelliteWarmTimer);satelliteWarmAbort?.abort();satelliteWarmAbort=null}
 function warmSatellite(){
  if(!satellitePreview||!aerial||!map||dead||document.hidden||root.navigator?.connection?.saveData||/^(slow-)?2g$|^3g$/.test(root.navigator?.connection?.effectiveType||''))return;
  cancelSatelliteWarm();
  const current=snapshot(),previous=satelliteLastCamera;satelliteLastCamera=current;
  if(!previous)return;
  const dx=current.x-previous.x,dy=current.y-previous.y;if(Math.hypot(dx,dy)*current.scale<32)return;
  const z=Math.max(1,Math.min(9,Math.round(map.getZoom()))),span=4096/2**z,cols=2**z;
  const left=Math.max(0,Math.floor((current.x-width/(2*current.scale))/span)),right=Math.min(cols-1,Math.floor((current.x+width/(2*current.scale))/span)),top=Math.max(0,Math.floor((current.y-height/(2*current.scale))/span)),bottom=Math.min(cols-1,Math.floor((current.y+height/(2*current.scale))/span));
  const candidates=[],horizontal=Math.abs(dx)>=Math.abs(dy);
  if(horizontal){const x=dx>0?right+1:left-1;for(let y=top;y<=bottom;y++)candidates.push([x,y])}
  else{const y=dy>0?bottom+1:top-1;for(let x=left;x<=right;x++)candidates.push([x,y])}
  const paths=candidates.filter(([x,y])=>x>=0&&y>=0&&x<cols&&y<cols).sort((a,b)=>Math.hypot(a[0]+.5-current.x/span,a[1]+.5-current.y/span)-Math.hypot(b[0]+.5-current.x/span,b[1]+.5-current.y/span)).slice(0,mobile?2:4).map(([x,y])=>z+'/'+x+'/'+y);
  satelliteWarmTimer=setTimeout(async()=>{if(dead||moving||!aerial||document.hidden||satellitePending.size)return;const controller=new AbortController();satelliteWarmAbort=controller;for(const path of paths){if(controller.signal.aborted||moving||!aerial||document.hidden||satellitePending.size)break;try{await satelliteBlob(path,controller.signal,true)}catch{break}}},450);
 }

 function reportSatellite(label){
  if(!satellitePreview)return;
  const host=el.closest('.atlas-shell')?.querySelector('.atlas-caption')||el;
  if(!host)return;
  if(!satelliteStatus){satelliteStatus=document.createElement('small');satelliteStatus.className='atlas-satellite-status';satelliteStatus.setAttribute('role','status');satelliteStatus.style.cssText='display:block;color:inherit;font-size:11px;width:max-content;max-width:100%;white-space:nowrap;line-height:1.4;margin-top:3px'}
  if(satelliteStatus.parentNode!==host)host.append(satelliteStatus);
  satelliteStatus.textContent=label.includes('недоступна')?'Цветная карта недоступна · схема':referenceSatelliteShown?'':'Загрузка цветной карты…';satelliteStatus.hidden=!satelliteStatus.textContent;
 }
 function settleSatellite(){
  if(!aerial||!map?.getSource('gtamap-research'))return;
  if(satellitePending.size){reportSatellite('Satellite · '+satellitePercent()+'%');return}
  if(satelliteErrors.size){reportSatellite('Satellite · часть тайлов недоступна');return}
  if(map.isSourceLoaded('gtamap-research')){satelliteReady=true;if(!referenceSatelliteShown){referenceSatelliteShown=true;for(const id of ['gtamap-overview','gtamap-medium','gtamap-research'])if(map.getLayer(id)){map.setPaintProperty(id,'raster-opacity-transition',{duration:160,delay:0});map.setPaintProperty(id,'raster-opacity',1)}clearTimeout(referenceFadeTimer);referenceFadeTimer=setTimeout(()=>{if(aerial&&referenceSatelliteShown&&map?.getLayer('basemap'))map.setLayoutProperty('basemap','visibility','none')},180)}reportSatellite('Satellite · 100%');scheduleMedium()}else reportSatellite('Satellite · '+satellitePercent()+'%')
 }
 function satelliteLoading(e){
  if(e.sourceId!=='gtamap-research'||!aerial)return;
  if(satelliteReady&&!satellitePending.size){satelliteDone=0;satelliteReady=false}reportSatellite('Satellite · '+satellitePercent()+'%');
 }
 function mediumVisibility(){if(document.hidden)cancelMedium();else scheduleMedium()}
 function satelliteMove(){cancelSatelliteWarm();cancelMedium();if(aerial&&map?.getSource('gtamap-research')){satelliteErrors.clear();satelliteDone=0;satelliteReady=false;settleSatellite()}}
 function syncSatellitePreview(){
  if(!satellitePreview||!map)return;
  if(aerial){
   if(!map.getSource('gtamap-research')){
    satelliteGeneration++;satellitePending.clear();satelliteErrors.clear();satelliteDone=0;satelliteReady=false;satelliteLastCamera=snapshot();connectSatellite();root.ViceMapCache?.pause?.();reportSatellite('Satellite · 0%');
    map.on('sourcedataloading',satelliteLoading);map.on('sourcedata',settleSatellite);map.on('idle',settleSatellite);map.on('movestart',satelliteMove);document.addEventListener('visibilitychange',mediumVisibility);root.addEventListener('online',mediumVisibility);
    map.addSource('gtamap-overview',{type:'raster',tiles:[protocol+'://satellite/{z}/{x}/{y}'],tileSize:512,minzoom:1,maxzoom:1});
    map.addLayer({id:'gtamap-overview',type:'raster',source:'gtamap-overview',paint:{'raster-fade-duration':0,'raster-opacity':0}},'secret-route-outline');
    map.addSource('gtamap-medium',{type:'raster',tiles:[protocol+'://satellite/{z}/{x}/{y}'],tileSize:512,minzoom:mediumZoom,maxzoom:mediumZoom});
    map.addLayer({id:'gtamap-medium',type:'raster',source:'gtamap-medium',minzoom:mediumZoom,paint:{'raster-fade-duration':0,'raster-opacity':0}},'secret-route-outline');
    map.addSource('gtamap-research',{type:'raster',tiles:[protocol+'://satellite/{z}/{x}/{y}'],tileSize:512,minzoom:1,maxzoom:9,attribution:'<a href="https://gtamap.io/credits/" target="_blank" rel="noopener noreferrer">GTAMap.io Satellite</a> · © Rockstar Games / Take-Two'});
    map.addLayer({id:'gtamap-research',type:'raster',source:'gtamap-research',paint:{'raster-fade-duration':0,'raster-opacity':0}},'secret-route-outline');
    satelliteAttribution=document.createElement('details');satelliteAttribution.className='atlas-satellite-credit';
    satelliteAttribution.style.cssText='position:absolute;left:10px;bottom:10px;z-index:4;display:block;width:28px;height:28px;margin:0;padding:0;border:0;background:transparent;color:#e9e9ee;font-size:11px;line-height:1.4;pointer-events:auto';
    const creditToggle=document.createElement('summary');creditToggle.setAttribute('aria-label','Источник спутниковой карты');creditToggle.style.cssText='display:grid;place-items:center;list-style:none;cursor:pointer;width:28px;height:28px;min-height:28px;min-width:28px;margin:0;padding:0;box-sizing:border-box;border:1px solid #ffffff44;background:#141821d9;color:#e9e9ee;border-radius:50%;font-weight:700;font-size:14px;line-height:1';creditToggle.textContent='i';
    const creditText=document.createElement('div');creditText.style.cssText='position:absolute;left:0;bottom:34px;margin:0;padding:6px 9px;border-radius:7px;background:#141821ed;width:max-content;max-width:calc(100vw - 40px);box-sizing:border-box;display:none';creditText.innerHTML='<a href="https://gtamap.io/credits/" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline">GTAMap.io Satellite</a> · © Rockstar Games / Take-Two';
    satelliteAttribution.append(creditToggle,creditText);satelliteAttribution.addEventListener('toggle',()=>{creditText.style.display=satelliteAttribution?.open?'block':'none';creditToggle.style.margin='0'});el.append(satelliteAttribution);
   }
  }else{
   referenceSatelliteShown=false;clearTimeout(referenceFadeTimer);cancelSatelliteWarm();cancelMedium();satelliteGeneration++;satellitePending.clear();satelliteErrors.clear();clearTimeout(satelliteTimer);map.off('sourcedataloading',satelliteLoading);map.off('sourcedata',settleSatellite);map.off('idle',settleSatellite);map.off('movestart',satelliteMove);document.removeEventListener?.('visibilitychange',mediumVisibility);root.removeEventListener?.('online',mediumVisibility);
   if(map.getLayer('gtamap-research'))map.removeLayer('gtamap-research');
   if(map.getSource('gtamap-research'))map.removeSource('gtamap-research');
   if(map.getLayer('gtamap-medium'))map.removeLayer('gtamap-medium');
   if(map.getSource('gtamap-medium'))map.removeSource('gtamap-medium');
   if(map.getLayer('gtamap-overview'))map.removeLayer('gtamap-overview');
   if(map.getSource('gtamap-overview'))map.removeSource('gtamap-overview');
   satelliteAttribution?.remove();satelliteAttribution=null;
   satelliteStatus?.remove();satelliteStatus=null;
  }
 }
 function setMapStyle(value){const changed=aerial!==(value==='aerial');aerial=value==='aerial';if(changed){root.ViceMapCache?.setDisplayLoading?.(aerial?'normal':'aerial',false);root.ViceMapCache?.setDisplayLoading?.(aerial?'aerial':'normal',true)}if(fallback){fallback.setMapStyle?.(value);return}if(!ready||!map)return;if(satellitePreview){
  for(const id of ['overview','basemap'])if(map.getLayer(id))map.setLayoutProperty(id,'visibility',!aerial||!referenceSatelliteShown||id==='overview'?'visible':'none');
  for(const id of ['aerial-map','aerial-overview']){if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id)}
  root.ViceMapCache?.setDisplayLoading?.('aerial',false);root.ViceMapCache?.setDisplayLoading?.('normal',false);
  syncSatellitePreview();setTheme(dark);return
 }if(!aerial&&!map.getSource('aerial-overview')){root.ViceMapCache?.setDisplayLoading?.('normal',false);syncSatellitePreview();return}if(aerial)root.ViceMapCache?.preloadAerial?.();if(!aerial)for(const id of ['overview','basemap'])map.setLayoutProperty(id,'visibility','visible');if(aerial){if(!map.getSource('aerial-overview')){map.addSource('aerial-overview',{type:'image',url:asset('map-aerial/overview-full-v1.webp'),coordinates:[[-180,85.0511287798],[180,85.0511287798],[180,-85.0511287798],[-180,-85.0511287798]]});map.addLayer({id:'aerial-overview',type:'raster',source:'aerial-overview',paint:{'raster-fade-duration':0}},'secret-route-outline');map.addSource('aerial-map',{type:'raster',tiles:[protocol+'://aerial/{z}/{x}/{y}'],tileSize:256,minzoom:0,maxzoom:7});map.addLayer({id:'aerial-map',type:'raster',source:'aerial-map',paint:{'raster-fade-duration':0}},'secret-route-outline')}const hideNormal=()=>{if(!aerial||!map?.getSource('aerial-overview')){map?.off?.('sourcedata',hideNormal);return}if(map.isSourceLoaded&&!map.isSourceLoaded('aerial-overview'))return;for(const id of ['overview','basemap'])map.setLayoutProperty(id,'visibility','none');map.off?.('sourcedata',hideNormal);root.ViceMapCache?.setDisplayLoading?.('aerial',false)};if(map.isSourceLoaded){map.on('sourcedata',hideNormal);hideNormal()}else hideNormal()}else{for(const id of ['aerial-map','aerial-overview']){if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id)}root.ViceMapCache?.setDisplayLoading?.('normal',false)}syncSatellitePreview();setTheme(dark)}
 function setTheme(value){dark=!!value;if(fallback){fallback.setTheme?.(dark);return}if(!map?.getLayer('ocean'))return;const instant={duration:0,delay:0};for(const layer of ['overview','basemap','aerial-overview','aerial-map','gtamap-overview','gtamap-medium','gtamap-research'])if(map.getLayer(layer)){for(const [key,val] of Object.entries({'raster-brightness-max':dark ? .43 : 1,'raster-saturation':dark?-.12:0,'raster-contrast':0})){map.setPaintProperty(layer,key+'-transition',instant);map.setPaintProperty(layer,key,val)}}map.setPaintProperty('ocean','background-color-transition',instant);map.setPaintProperty('ocean','background-color',aerial?(satellitePreview?(dark?'#060f1a':'#0c233e'):(dark?'#050f14':'#0c222f')):(dark?'#183d47':'#2d92ab'));map.triggerRepaint?.()}
 let focusKey=null,focusIcon=null,focusPosition=null,routeSignature=null;
 const photoMarkers=new Map();let photoFilterSignature='';
 function refreshPlaceFilter(){if(!ready||!map)return;const keys=[...(focusKey?[focusKey]:[]),...[...photoMarkers].filter(([,v])=>v.ready).map(([k])=>k)].sort(),sig=keys.join('|');if(sig===photoFilterSignature)return;photoFilterSignature=sig;map.setFilter('places',keys.length?['!', ['in',['get','key'],['literal',keys]]]:null)}
 function syncPhotoMarkers(){if(!ready||!map)return;const wanted=new Map(pins.filter(p=>p.refPhoto&&p.key!==selected).map(p=>[p.key,p]));for(const [key,entry] of photoMarkers){const p=wanted.get(key);if(!p||p.refPhoto!==entry.url){entry.marker.remove();photoMarkers.delete(key)}}for(const [key,p] of wanted){const pos=toLngLat(displayPoint(p));let entry=photoMarkers.get(key);if(entry){entry.marker.setLngLat(pos);entry.marker.getElement().classList.toggle('is-found',!!p.refFound);continue}entry={url:p.refPhoto,ready:false};const element=opts.referencePhotoElement?.(p,ok=>{if(photoMarkers.get(key)!==entry)return;entry.ready=ok;refreshPlaceFilter()});if(!element)continue;element.addEventListener('click',e=>{e.stopPropagation();opts.onOpen(key)});entry.marker=new M.Marker({element,anchor:'bottom',offset:[0,0]}).setLngLat(pos).addTo(map);if(mobile)entry.marker.setSubpixelPositioning?.(true);photoMarkers.set(key,entry)}refreshPlaceFilter()}

 function refreshFocus(){if(!ready||!map)return;const p=pins.find(p=>p.key===selected),key=p?.key??null,icon=p?iconKey(p):null,position=p?displayPoint(p).x+':'+displayPoint(p).y:null;if(focusKey===key&&focusIcon===icon&&focusPosition===position)return;focusKey=key;refreshPlaceFilter();focusIcon=icon;focusPosition=position;focusMarker?.remove();focusMarker=null;if(p){const element=opts.referenceSelectedElement?.(p)||document.createElement('div');element.classList.add('vr-selected-marker');element.setAttribute('aria-hidden','true');const glyph=p.el.querySelector('.atlas-pin-icon')||p.el.querySelector('svg');if(glyph&&!element.hasChildNodes())element.append(glyph.cloneNode(true));focusMarker=new M.Marker({element,anchor:opts.referenceSelectedElement?'bottom':'center',offset:[0,opts.referenceSelectedElement?-5:0]});if(mobile)focusMarker.setSubpixelPositioning?.(true);focusMarker.setLngLat(toLngLat(displayPoint(p))).addTo(map)}}
 function registerClusterImages(){for(const p of pins){if(!p.refClusterCount)continue;const key=iconKey(p);if(map.hasImage(key))continue;const c=document.createElement('canvas');c.width=c.height=72;const ctx=c.getContext('2d');ctx.beginPath();ctx.arc(36,36,31,0,Math.PI*2);ctx.fillStyle='#19202c';ctx.fill();ctx.strokeStyle='#ffcf4f';ctx.lineWidth=3.5;ctx.stroke();ctx.fillStyle='#fff';ctx.font='700 '+(p.refClusterCount>999?19:23)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.refClusterCount),36,36);map.addImage(key,ctx.getImageData(0,0,72,72),{pixelRatio:2})}}
 function refresh(pinsChanged=true){hint.clear();if(ready){registerClusterImages();if(pinsChanged){syncRouteDisplay(true);map.getSource('places').setData(features());map.getSource('route-leaders')?.setData(leaders());const route=routeData(),sig=JSON.stringify(route);if(sig!==routeSignature){routeSignature=sig;map.getSource('secret-route').setData(route)}}map.getSource('chosen').setData(chosen());refreshFocus();syncPhotoMarkers()}}
 function cancelHover(){if(hoverTimer!==null)clearTimeout(hoverTimer);hoverTimer=null;hoverPoint=null;hint.clear()}
 function queueHover(e){if(moving||!ready||!map)return;hoverPoint=e.point;if(hoverTimer!==null)return;hoverTimer=setTimeout(()=>{hoverTimer=null;const point=hoverPoint;hoverPoint=null;if(!point||moving||dead||!map||!ready)return;const hits=map.queryRenderedFeatures(point,{layers:['selected','places']}),p=closestPin([...new Set(hits.map(f=>f.properties.key))],point);const cursor=p?'pointer':'';const style=map.getCanvas().style;if(style.cursor!==cursor)style.cursor=cursor;hint.hover(p,p?hintPoint(p,point):point)},50)}
 let warmTimer=0,warmAbort=null,previousWarmCamera=null;function cancelWarm(){clearTimeout(warmTimer);warmAbort?.abort();warmAbort=null}function warmAhead(){if(!map||!root.ViceMapCache?.fetch||root.navigator?.connection?.saveData)return;cancelWarm();const c=snapshot(),old=previousWarmCamera;previousWarmCamera=c;if(!old)return;const dx=c.x-old.x,dy=c.y-old.y;if(Math.hypot(dx,dy)*c.scale<24)return;const size=128,x=Math.floor((c.x+Math.sign(dx)*(width/2+64)/c.scale)/size),y=Math.floor((c.y+Math.sign(dy)*(height/2+64)/c.scale)/size),hd=c.scale>=8;const paths=[opts[hd?'hdTile':'tile']?.('5/'+x+'/'+y),opts[hd?'hdTile':'tile']?.('5/'+(x+Math.sign(dx))+'/'+(y+Math.sign(dy)))].filter(Boolean);if(!paths.length)return;warmTimer=setTimeout(async()=>{if(dead||moving||!el.isConnected||document.hidden)return;const signal=(warmAbort=new AbortController()).signal;for(const path of new Set(paths)){if(signal.aborted||moving||dead)break;try{const response=await root.ViceMapCache.fetch(path,{signal,priority:'low'});await response.body?.cancel()}catch{}}},650)}let frameProbe=0,frameTimes=[],previousFrame=0,renderCount=0,probeStartedAt=0,probeEnabled=mobile&&new URLSearchParams(root.location?.search||'').has('mapfps');function frameSample(now){if(dead||!moving){frameProbe=0;return}if(previousFrame&&frameTimes.length<600)frameTimes.push(now-previousFrame);previousFrame=now;frameProbe=requestAnimationFrame(frameSample)}function probeStart(){if(!probeEnabled||frameProbe)return;previousFrame=0;frameTimes=[];renderCount=0;probeStartedAt=performance.now();frameProbe=requestAnimationFrame(frameSample)}function probeEnd(){if(!probeEnabled)return;if(frameProbe)cancelAnimationFrame(frameProbe);frameProbe=0;if(frameTimes.length<3)return;const sorted=frameTimes.slice().sort((a,b)=>a-b),avg=frameTimes.reduce((a,b)=>a+b,0)/frameTimes.length;let panel=el.querySelector('.vr-map-fps');if(!panel){panel=document.createElement('output');panel.className='vr-map-fps';el.append(panel)}const elapsed=performance.now()-probeStartedAt;panel.textContent=(fastProfile?'Быстрый режим':'Обычный режим')+' · '+renderRatio+'× · GPU '+Math.round(renderCount*1000/Math.max(1,elapsed))+' FPS · экран '+Math.round(1000/avg)+' FPS · 95% интервалов ≤ '+Math.round(sorted[Math.ceil(sorted.length*.95)-1])+' мс';}let revealTimer;function reveal(){if(dead||!stage)return;clearTimeout(revealTimer);stage.style.opacity='1';el.style.removeProperty('background-image');el.style.removeProperty('background-size');el.style.removeProperty('background-position');el.style.removeProperty('background-repeat')}function clean(){clearTimeout(referenceFadeTimer);satelliteAttribution?.remove();satelliteAttribution=null;cancelSatelliteWarm();cancelMedium();document.removeEventListener?.('visibilitychange',mediumVisibility);root.removeEventListener?.('online',mediumVisibility);satelliteGeneration++;clearTimeout(satelliteTimer);satelliteStatus?.remove();satelliteStatus=null;cancelWarm();if(frameProbe)cancelAnimationFrame(frameProbe);frameProbe=0;el.querySelector('.vr-map-fps')?.remove();el.classList.remove('vr-mobile-map-moving');clearTimeout(revealTimer);el.style.removeProperty('background-image');el.style.removeProperty('background-size');el.style.removeProperty('background-position');el.style.removeProperty('background-repeat');cancelHover();resize?.disconnect();focusMarker?.remove();focusMarker=null;for(const entry of photoMarkers.values())entry.marker.remove();photoMarkers.clear();photoFilterSignature='';if(map){map.remove();map=null}tiles?.destroy();if(protocol)M.removeProtocol(protocol);stage?.remove()}
 function recover(){if(dead||fallback||recovering)return;recovering=true;camera=snapshot();clean();el.dataset.renderer='leaflet';fallback=legacy({...opts,pins,camera,selected,dark,mapStyle:aerial?'aerial':'normal'});root.dispatchEvent(new Event('vr-atlas-ready'))}
 loadLibrary().then(async lib=>{
  if(dead)return;M=lib;tiles=createTiles(opts);protocol='vice-map-'+Math.random().toString(36).slice(2);M.addProtocol(protocol,async(params,abort)=>{
  if(params.url.includes('://satellite/')){
   const generation=satelliteGeneration,path=params.url.split('://satellite/')[1],request={path};
   if(!satellitePreview||!/^\d+\/\d+\/\d+$/.test(path))throw Error('Invalid satellite request');
   if(satelliteReady&&!satellitePending.size){satelliteDone=0;satelliteReady=false}satellitePending.add(request);root.ViceMapCache?.pause?.();settleSatellite();
   try{
    for(let attempt=0;;attempt++){
     try{
      const data=await createImageBitmap(await satelliteBlob(path,abort.signal));
      if(abort.signal.aborted){data.close();throw new DOMException('Aborted','AbortError')}
      if(generation===satelliteGeneration){satelliteErrors.delete(path);satelliteDone++;opts.onSatelliteTile?.(path)}
      return {data};
     }catch(error){
      if(abort.signal.aborted||generation!==satelliteGeneration||error.noRetry||attempt>=1)throw error;
      await new Promise(resolve=>setTimeout(resolve,700));
      if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');
     }
    }
   }catch(error){if(!abort.signal.aborted&&generation===satelliteGeneration)satelliteErrors.add(path);throw error}
   finally{satellitePending.delete(request);if(generation===satelliteGeneration){root.ViceMapCache?.pause?.();settleSatellite()}}
  }
  if(!params.url.includes('://aerial/'))return tiles.load(params,abort);const [z,x,y]=params.url.split('://aerial/')[1].split('/').map(Number);const blob=root.ViceMapCache?.aerialTile?await root.ViceMapCache.aerialTile(z,x,y):await fetch(asset('map-aerial/'+z+'-'+x+'-'+y+'.webp'),{signal:abort.signal}).then(r=>r.blob());if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');const data=await createImageBitmap(blob);if(abort.signal.aborted){data.close();throw new DOMException('Aborted','AbortError')}return {data}});
  // Transparent sea fragments must not crossfade with opaque parent tiles.
  // Raster RGB/alpha interpolation otherwise briefly darkens the ocean.
  map=new M.Map({container:stage,center:toLngLat(camera),zoom:Math.log2(camera.scale)+3,minZoom:Math.log2(homeCamera(width,height).scale)+3,maxZoom:Math.log2(maxScale)+3,renderWorldCopies:false,transformConstrain:(center,zoom)=>{const c=constrainCamera({...fromLngLat(center),scale:2**(zoom-3)},width,height),ll=toLngLat(c);return{center:new M.LngLat(ll[0],ll[1]),zoom:Math.log2(c.scale)+3}},attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,pixelRatio:renderRatio,fadeDuration:0,maxTileCacheSize:satellitePreview?(mobile?80:128):64,maxTileCacheZoomLevels:5,refreshExpiredTiles:false,canvasContextAttributes:{antialias:false},style:{version:8,transition:{duration:0,delay:0},sources:{overview:{type:'image',url:asset('map/overview.webp'),coordinates:[[-180,85.0511287798],[180,85.0511287798],[180,-85.0511287798],[-180,-85.0511287798]]},basemap:{type:'raster',tiles:[protocol+'://{z}/{x}/{y}'],tileSize:256,minzoom:0,maxzoom:7}},layers:[{id:'ocean',type:'background',paint:{'background-color':aerial?(satellitePreview?(dark?'#060f1a':'#0c233e'):(dark?'#050f14':'#0c222f')):(dark?'#183d47':'#2d92ab')}},{id:'overview',type:'raster',source:'overview',paint:{'raster-fade-duration':0,'raster-brightness-max':dark ? .43 : 1,'raster-saturation':dark ? -.12 : 0,'raster-contrast':0}},{id:'basemap',type:'raster',source:'basemap',paint:{'raster-fade-duration':0,'raster-brightness-max':dark ? .43 : 1,'raster-saturation':dark ? -.12 : 0,'raster-contrast':0}}]}});
  map.touchZoomRotate.disableRotation();map.getCanvas().setAttribute('aria-label','Карта Леониды');if(probeEnabled)map.on('render',()=>{if(moving)renderCount++});
  let lastMovePause=0;map.on('movestart',()=>{moving=true;cancelWarm();previousWarmCamera=snapshot();probeStart();cancelHover();if(mobile)el.classList.add('vr-mobile-map-moving');else map.getCanvas().style.cursor='';root.ViceMapCache?.pause()});map.on('moveend',()=>{moving=false;probeEnd();el.classList.remove('vr-mobile-map-moving');camera=snapshot();if(ready&&syncRouteDisplay()){map.getSource('places').setData(features());map.getSource('chosen').setData(chosen());map.getSource('route-leaders')?.setData(leaders());refreshFocus()}opts.onCamera?.(camera);if(satellitePreview&&aerial){warmSatellite();scheduleMedium()}else warmAhead()});map.on('move',()=>{if(!mobile||performance.now()-lastMovePause>180){lastMovePause=performance.now();root.ViceMapCache?.pause()}if(opts.onCameraFrame)opts.onCameraFrame(snapshot())});
  map.on('webglcontextlost',recover);
  map.once('style.load',async()=>{
   try{setTheme(dark);
    const iconJobs=[];
    {const c=document.createElement('canvas');c.width=c.height=72;const ctx=c.getContext('2d');ctx.fillStyle='#211b2b';ctx.strokeStyle='#e72b8b';ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(3,3,66,66,16);ctx.fill();ctx.stroke();iconJobs.push(['gang-group-frame',ctx.getImageData(0,0,72,72)])}
    for(const kind of ['gang-kingfishers','gang-kolt','gang-m7','gang-polilla','gang-final','gang-san','gang-ptt','gang-guardia','robbery','jewelry','pawn','robberyStore','payday','robberySafe','randy','wyman','stat','meditation','hideout','race','race-challenge','car','motorcycle','air','helipad','boat','bike','container','weapon','weaponshop','watch','tattoo','hair','shop','unique-clothing','publications','cards','waink','clothing','secret','easter','find']){let p=pins.find(p=>!p.refClusterCount&&pinKind(p)===kind);if(!p){const button=document.createElement('button');button.className=kind;button.innerHTML=opts.icon?.(kind)||'';p={el:button}}iconJobs.push([kind,iconImage(p)],[kind+'-found',iconImage(p,true)]);if(kind==='hideout'||kind.startsWith('gang-')||kind==='weaponshop')iconJobs.push([kind+'-partial',iconImage(p,false,0,true)]);if(kind==='hideout'||kind.startsWith('gang-'))iconJobs.push([kind+'-stealth',iconImage(p,false,0,false,true)],[kind+'-stealth-found',iconImage(p,true,0,false,true)])}
    const atlas=opts.referenceMarkerAtlas;if(atlas){const sprite=await loadMarkerImage(atlas.url);for(const [i,name] of atlas.names.entries()){const button=document.createElement('button');const img=document.createElement('img');img.className='atlas-pin-image';img.src='assets/reference-icons/'+name+'.webp';button.append(img);const p={el:button,refSprite:sprite?{image:sprite,x:(i%atlas.columns)*atlas.size,y:Math.floor(i/atlas.columns)*atlas.size,size:atlas.size}:null};iconJobs.push(['ref-art-'+name,iconImage(p)],['ref-art-'+name+'-found',iconImage(p,true)])}}
    const routeButton=document.createElement('button');routeButton.className='secret';routeButton.innerHTML=opts.icon?.('secret')||'';
    for(let n=1;n<=17;n++)iconJobs.push(['route-'+n,iconImage({el:routeButton},false,n)],['route-'+n+'-found',iconImage({el:routeButton},true,n)]);
    const icons=await Promise.all(iconJobs.map(async ([key,image])=>[key,await image]));if(dead||!map)return;for(const [key,image] of icons)map.addImage(key,image,{pixelRatio:2});
    map.addSource('secret-route',{type:'geojson',data:routeData()});
    map.addLayer({id:'secret-route-outline',type:'line',source:'secret-route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#17151c','line-width':6,'line-opacity':.8}});
    map.addLayer({id:'secret-route-line',type:'line',source:'secret-route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#f3d28b','line-width':3,'line-opacity':.95,'line-dasharray':[2,1.3]}});
    registerClusterImages();syncRouteDisplay(true);map.addSource('route-leaders',{type:'geojson',data:leaders()});map.addLayer({id:'route-leader-lines',type:'line',source:'route-leaders',paint:{'line-color':'#e8c67d','line-width':1.5,'line-opacity':.8}});map.addSource('places',{type:'geojson',data:features(),cluster:false});map.addSource('chosen',{type:'geojson',data:chosen()});
    map.addLayer({id:'gang-group-frames',type:'symbol',source:'places',filter:['==',['get','groupFrame'],true],layout:{'icon-image':'gang-group-frame','icon-allow-overlap':true,'icon-ignore-placement':true}});
    map.addLayer({id:'places',type:'symbol',source:'places',paint:{'icon-opacity':['case',['boolean',['get','found'],false],.42,1]},layout:{'icon-image':['get','icon'],'icon-allow-overlap':true,'icon-ignore-placement':true,...(linearProbe?{'icon-size':1.0001}:{})}});

    map.addLayer({id:'selected',type:'symbol',source:'chosen',layout:{'icon-image':['get','icon'],'icon-allow-overlap':true,'icon-ignore-placement':true,...(linearProbe?{'icon-size':1.0001}:{})}});
    ready=true;refreshFocus();syncPhotoMarkers();setMapStyle(aerial?'aerial':'normal');setTheme(dark);opts.onCamera?.(snapshot());const showMap=()=>{if(dead||!map)return;el.dataset.renderer='webgl';reveal();root.dispatchEvent(new Event('vr-atlas-ready'))};map.once('idle',showMap);revealTimer=setTimeout(showMap,2500);map.triggerRepaint();
    map.on('click',e=>{const hits=map.queryRenderedFeatures([[e.point.x-12,e.point.y-12],[e.point.x+12,e.point.y+12]],{layers:['selected','places']}),keys=[...new Set(hits.map(f=>f.properties.key))],p=closestPin(keys,e.point);cancelHover();if(keys.length>1&&keys.every(key=>pins.find(p=>p.key===key)?.routeNumber)){const nearest=keys.map(key=>{const p=map.project(toLngLat(displayPoint(pins.find(p=>p.key===key))));return {key,d:Math.hypot(p.x-e.point.x,p.y-e.point.y)}}).sort((a,b)=>a.d-b.d);opts.onOpen(nearest[0].key)}else if(keys.length>1&&opts.onCluster)opts.onCluster(keys);else if(keys.length)opts.onOpen(keys[0]);else opts.onBlank?.()});
    if(mobile){map.on('dblclick',e=>{if(map.queryRenderedFeatures(e.point,{layers:['selected','places']}).length)e.preventDefault?.()})}else{map.on('mousemove',queueHover);map.on('mouseout',()=>{cancelHover();if(map)map.getCanvas().style.cursor=''})}
   }catch(error){console.warn('GPU atlas fallback',error);recover()}
  });
  resize=new ResizeObserver(()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h||w===width&&h===height)return;width=w;height=h;if(map){map.setMinZoom(Math.log2(homeCamera(width,height).scale)+3);map.resize()}});resize.observe(el);
 }).catch(error=>{console.warn('GPU atlas unavailable',error);recover()});
 function move(target,animate=false){target=constrainCamera(target,width,height);camera=target;if(fallback){fallback.fly(target);return}map?.easeTo({center:toLngLat(target),zoom:Math.log2(target.scale)+3,duration:animate&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches?300:0,easing:t=>1-Math.pow(1-t,3)})}
 return {setTheme,setMapStyle,setPins(next,key){pins=next;selected=key;if(fallback)fallback.setPins(next,key);else refresh()},select(key){if((key??null)===(selected??null))return;selected=key;if(fallback)fallback.select(key);else refresh(false)},zoom(factor){if(fallback){fallback.zoom(factor);return}const c=snapshot();move({...c,scale:clamp(c.scale*factor,.15,maxScale)},true)},home(){move(homeCamera(el.clientWidth,el.clientHeight))},fly:move,panSheet(delta,animate=false){if(fallback){fallback.panSheet?.(delta,animate);return}if(!map||!ready||!delta||moving)return;const c=snapshot();const target=constrainCamera({...c,y:c.y+delta/c.scale},width,height);if(animate&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)map.easeTo({center:toLngLat(target),duration:220,easing:t=>1-Math.pow(1-t,3)});else map.jumpTo({center:toLngLat(target)})},camera(){return fallback?fallback.camera():snapshot()},inspect(){return fallback?.inspect?.()||{renderer:el.dataset.renderer,ready,renderedIconKeys:ready&&map?.getLayer('places')?[...new Set(map.queryRenderedFeatures({layers:['places']}).map(f=>f.properties.icon))]:[],renderedFoundKeys:ready&&map?.getLayer('places')?map.queryRenderedFeatures({layers:['places']}).filter(f=>f.properties.found).map(f=>f.properties.key):[],foundOpacity:ready&&map?.getLayer('places')?map.getPaintProperty('places','icon-opacity'):null,referenceSatelliteShown,baseVisible:map?.getLayer('basemap')?map.getLayoutProperty('basemap','visibility')!=='none':false,renderedMarkers:ready&&map?.getLayer('places')?map.queryRenderedFeatures({layers:['places']}).length:0,satelliteReady,satellitePending:satellitePending.size,satelliteErrors:satelliteErrors.size}},refresh(){if(fallback)fallback.refresh();else map?.resize()},destroy(){dead=true;fallback?.destroy();clean()}};
}
root.ViceAtlas={...root.ViceAtlas,create,gpu:{toLngLat,fromLngLat,tilePlan}};
})(window);
