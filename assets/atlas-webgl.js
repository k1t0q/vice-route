/* GPU atlas: one canvas for the basemap, symbols and count bubbles.
 * Map art stays local. Native 512px fragments are cropped from the HD cache;
 * large parent images have a bounded lifetime instead of becoming DOM tiles.
 */
(function(root){
'use strict';
const legacy=root.ViceAtlas.create,scriptURL=typeof document!=='undefined'?document.currentScript?.src:null;
const asset=path=>new URL(path,new URL('.',scriptURL||new URL('assets/atlas-webgl.js',document.baseURI))).href;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const toLngLat=p=>[p.x/4096*360-180,Math.atan(Math.sinh(Math.PI*(1-2*p.y/4096)))*180/Math.PI];
const fromLngLat=p=>({x:(p.lng+180)/360*4096,y:(1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2*4096});
const tilePlan=(z,x,y)=>z>=6?{kind:'hd',key:'5/'+Math.floor(x/2**(z-5))+'/'+Math.floor(y/2**(z-5)),parts:2**(z-5),x:x%2**(z-5),y:y%2**(z-5)}:z===5||z===3?{kind:'direct',key:z+'/'+x+'/'+y}:{kind:z===4?'compose':'overview',z,x,y};
let library;
function gpuAvailable(){try{if(typeof root.WebGL2RenderingContext!=='function')return false;const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{antialias:false});if(!gl)return false;gl.getExtension('WEBGL_lose_context')?.loseContext();return true}catch{return false}}
function loadLibrary(){return library||(library=import(asset('vendor/maplibre/maplibre-gl.mjs')).then(M=>{M.setWorkerUrl(asset('vendor/maplibre/maplibre-gl-worker.mjs'));M.setWorkerCount(2);M.setMaxParallelImageRequests(4);return M}))}
function createTiles(opts){
 const requests=new AbortController(),parents=new Map(),small=new Map();let dead=false,active=0;const waiters=[];
 const url=path=>new URL(path,document.baseURI).href;
 // Limit simultaneous image decoding as well as network requests on phones.
 async function run(fn){if(active>=2)await new Promise(resolve=>waiters.push(resolve));if(dead)throw new DOMException('Atlas closed','AbortError');active++;try{return await fn()}finally{active--;waiters.shift()?.()}}
 async function image(path,cache,limit,use){
  if(!cache.has(path)){const entry={users:0,promise:fetch(url(path),{signal:requests.signal}).then(r=>{if(!r.ok)throw Error('Map tile '+r.status);return r.blob()}).then(blob=>createImageBitmap(blob))};cache.set(path,entry);entry.promise.catch(()=>{if(cache.get(path)===entry)cache.delete(path)})}
  const entry=cache.get(path);cache.delete(path);cache.set(path,entry);entry.users++;
  try{return await use(await entry.promise)}finally{entry.users--;for(const [key,candidate] of cache){if(cache.size<=limit)break;if(!candidate.users){cache.delete(key);candidate.promise.then(b=>b.close()).catch(()=>{})}}}
 }
 function blank(){const c=document.createElement('canvas');c.width=c.height=1;return createImageBitmap(c)}
 async function crop(bitmap,x,y,w,h){return createImageBitmap(bitmap,x,y,w,h,{resizeWidth:512,resizeHeight:512,resizeQuality:'high'})}
 async function direct(z,x,y){const key=z+'/'+x+'/'+y,path=z===3?'assets/map/3-'+x+'-'+y+'.webp':opts.tile(key);if(!path)return blank();try{return await image(path,small,12,b=>createImageBitmap(b))}catch{return blank()}}
 async function tile(z,x,y){
  const plan=tilePlan(z,x,y);
  if(plan.kind==='direct')return direct(z,x,y);
  if(plan.kind==='hd'){
   const path=opts.hdTile?.(plan.key);if(!path)return blank();
   return image(path,parents,3,bitmap=>{const size=bitmap.width/plan.parts;return crop(bitmap,plan.x*size,plan.y*size,size,size)});
  }
  if(plan.kind==='compose'){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');
   for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const bitmap=await direct(5,x*2+dx,y*2+dy);ctx.drawImage(bitmap,dx*256,dy*256,256,256);bitmap.close()}
   return createImageBitmap(canvas);
  }
  return image('assets/map/overview-low.webp',small,12,bitmap=>{const size=bitmap.width/2**z;return crop(bitmap,x*size,y*size,size,size)});
 }
 return {async load(params,abort){const [z,x,y]=params.url.split('://')[1].split('/').map(Number);if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');return run(async()=>{if(abort.signal.aborted)throw new DOMException('Aborted','AbortError');const data=await tile(z,x,y);if(dead||abort.signal.aborted){data.close();throw new DOMException('Aborted','AbortError')}return {data}})},destroy(){dead=true;requests.abort();for(const resolve of waiters.splice(0))resolve();for(const cache of [parents,small]){for(const entry of cache.values())entry.promise.then(b=>b.close()).catch(()=>{});cache.clear()}}};
}
function iconImage(p){
 return new Promise(resolve=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=48;const ctx=canvas.getContext('2d'),colors={car:'#75d8c0',container:'#f3cf64',weapon:'#efb47d',watch:'#8fc9f5',tattoo:'#e4a0c7'},kind=Object.keys(colors).find(k=>p.el.classList.contains(k))||'car';
  ctx.fillStyle=colors[kind];ctx.strokeStyle='#ffffffb3';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(1,1,46,46,11);ctx.fill();ctx.stroke();
  const svg=p.el.querySelector('svg')?.outerHTML;if(!svg){resolve(ctx.getImageData(0,0,48,48));return}const image=new Image();image.onload=()=>{ctx.drawImage(image,9,9,30,30);resolve(ctx.getImageData(0,0,48,48))};image.onerror=()=>resolve(ctx.getImageData(0,0,48,48));image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"').replaceAll('currentColor','#17151c'));
 });
}
function create(opts){
 if(!gpuAvailable()){opts.viewport.dataset.renderer='leaflet';return legacy(opts)}
 const el=opts.viewport,pins=opts.pins;let selected=opts.selected,camera=opts.camera||{x:1735,y:1923,scale:Math.max(el.clientWidth/2300,el.clientHeight/2800)},map,ready=false,dead=false,fallback,resize,tiles,protocol,M,stage,recovering=false;
 el.dataset.renderer='webgl-loading';opts.plane.hidden=true;el.querySelector('.atlas-markers').hidden=true;
 stage=document.createElement('div');stage.className='atlas-gpu';stage.setAttribute('aria-label','Интерактивная карта: перетаскивание и масштабирование');el.append(stage);
 const snapshot=()=>map?{...fromLngLat(map.getCenter()),scale:2**(map.getZoom()-3)}:camera;
 const features=()=>({type:'FeatureCollection',features:pins.filter(p=>p.key!==selected).map(p=>({type:'Feature',properties:{key:p.key,icon:pinKind(p)},geometry:{type:'Point',coordinates:toLngLat(p)}}))});
 const pinKind=p=>['car','container','weapon','watch','tattoo'].find(k=>p.el.classList.contains(k))||'car';
 function chosen(){const p=pins.find(p=>p.key===selected);return {type:'FeatureCollection',features:p?[{type:'Feature',properties:{key:p.key,icon:pinKind(p)},geometry:{type:'Point',coordinates:toLngLat(p)}}]:[]}}
 function refresh(){if(ready){map.getSource('places').setData(features());map.getSource('chosen').setData(chosen())}}
 function clean(){resize?.disconnect();if(map){map.remove();map=null}tiles?.destroy();if(protocol)M.removeProtocol(protocol);stage?.remove()}
 function recover(){if(dead||fallback||recovering)return;recovering=true;camera=snapshot();clean();el.dataset.renderer='leaflet';fallback=legacy({...opts,camera,selected})}
 loadLibrary().then(async lib=>{
  if(dead)return;M=lib;tiles=createTiles(opts);protocol='vice-map-'+Math.random().toString(36).slice(2);M.addProtocol(protocol,tiles.load);
  map=new M.Map({container:stage,center:toLngLat(camera),zoom:Math.log2(camera.scale)+3,minZoom:.3,maxZoom:6,renderWorldCopies:false,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,pixelRatio:Math.min(root.devicePixelRatio||1,2),fadeDuration:0,maxTileCacheSize:32,maxTileCacheZoomLevels:2,refreshExpiredTiles:false,canvasContextAttributes:{antialias:false},style:{version:8,sources:{overview:{type:'image',url:asset('map/overview-low.webp'),coordinates:[[-180,85.0511287798],[180,85.0511287798],[180,-85.0511287798],[-180,-85.0511287798]]},basemap:{type:'raster',tiles:[protocol+'://{z}/{x}/{y}'],tileSize:256,minzoom:0,maxzoom:7}},layers:[{id:'ocean',type:'background',paint:{'background-color':'#2d92ab'}},{id:'overview',type:'raster',source:'overview',paint:{'raster-fade-duration':0}},{id:'basemap',type:'raster',source:'basemap',paint:{'raster-fade-duration':100}}]}});
  map.touchZoomRotate.disableRotation();map.getCanvas().setAttribute('aria-label','Карта Леониды');
  map.on('moveend',()=>{camera=snapshot();opts.onCamera?.(camera)});
  map.on('webglcontextlost',recover);
  map.once('style.load',async()=>{
   try{
    for(const kind of ['car','container','weapon','watch','tattoo']){const p=pins.find(p=>pinKind(p)===kind);if(p){const image=await iconImage(p);if(dead||!map)return;map.addImage(kind,image,{pixelRatio:2})}}
    // Number sprites avoid a remote font server and text layout during gestures.
    map.on('styleimagemissing',e=>{if(!/^count-[0-9]+$/.test(e.id))return;const n=Number(e.id.slice(6));if(n<2||n>pins.length||map.hasImage(e.id))return;const canvas=document.createElement('canvas');canvas.width=canvas.height=56;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.font='bold 23px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(n),28,29);map.addImage(e.id,ctx.getImageData(0,0,56,56),{pixelRatio:2})});
    map.addSource('places',{type:'geojson',data:features(),cluster:true,clusterRadius:32,clusterMaxZoom:10});map.addSource('chosen',{type:'geojson',data:chosen()});
    map.addLayer({id:'groups',type:'circle',source:'places',filter:['has','point_count'],paint:{'circle-radius':13,'circle-color':'#30243c','circle-stroke-width':1,'circle-stroke-color':'#bca4eb'}});
    map.addLayer({id:'counts',type:'symbol',source:'places',filter:['has','point_count'],layout:{'icon-image':['concat','count-',['to-string',['get','point_count']]],'icon-allow-overlap':true,'icon-ignore-placement':true}});
    map.addLayer({id:'places',type:'symbol',source:'places',filter:['!', ['has','point_count']],layout:{'icon-image':['get','icon'],'icon-allow-overlap':true,'icon-ignore-placement':true}});
    map.addLayer({id:'selected-ring',type:'circle',source:'chosen',paint:{'circle-radius':16,'circle-color':'#ffffff','circle-opacity':.95}});
    map.addLayer({id:'selected',type:'symbol',source:'chosen',layout:{'icon-image':['get','icon'],'icon-allow-overlap':true,'icon-ignore-placement':true}});
    ready=true;el.dataset.renderer='webgl';
    map.on('click',async e=>{const hit=map.queryRenderedFeatures([[e.point.x-12,e.point.y-12],[e.point.x+12,e.point.y+12]],{layers:['selected','places','groups']})[0];if(!hit)return;if(hit.properties.cluster){const source=map.getSource('places'),leaves=await source.getClusterLeaves(hit.properties.cluster_id,pins.length,0);if(!dead)opts.onCluster?.(leaves.map(f=>f.properties.key))}else opts.onOpen(hit.properties.key)});
    map.on('mousemove',e=>{map.getCanvas().style.cursor=map.queryRenderedFeatures(e.point,{layers:['selected','places','groups']}).length?'pointer':''});
   }catch(error){console.warn('GPU atlas fallback',error);recover()}
  });
  resize=new ResizeObserver(()=>map?.resize());resize.observe(el);
 }).catch(error=>{console.warn('GPU atlas unavailable',error);recover()});
 function move(target,animate=false){camera=target;if(fallback){fallback.fly(target);return}map?.easeTo({center:toLngLat(target),zoom:Math.log2(target.scale)+3,duration:animate?180:0})}
 return {select(key){selected=key;if(fallback)fallback.select(key);else refresh()},zoom(factor){if(fallback){fallback.zoom(factor);return}const c=snapshot();move({...c,scale:clamp(c.scale*factor,.15,8)},true)},home(){move({x:1735,y:1923,scale:Math.max(el.clientWidth/2300,el.clientHeight/2800)})},fly:move,camera(){return fallback?fallback.camera():snapshot()},refresh(){if(fallback)fallback.refresh();else map?.resize()},destroy(){dead=true;fallback?.destroy();clean()}};
}
root.ViceAtlas={...root.ViceAtlas,create,gpu:{toLngLat,fromLngLat,tilePlan}};
})(window);
