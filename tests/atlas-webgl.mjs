import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';

// Exercise our adapter and tile lifetime independently of a hardware GPU.
// Browser paint timing is deliberately not inferred from these contract tests.
let legacyCalls=0,lastMap,failGPU=false,inFlight=0,peak=0,closed=0;
const protocols=new Map(),loaded=[];
const tick=()=>new Promise(r=>setTimeout(r,10));
const bitmap=(width,height)=>({width,height,closed:false,close(){if(!this.closed){this.closed=true;closed++}}});
function element(){return {dataset:{},style:{},hidden:false,children:[],classList:{contains:()=>false},append(e){this.children.push(e)},remove(){this.removed=true},setAttribute(){},querySelector(){return null}}}
function canvas(){return {...element(),width:1,height:1,getContext(type){return type==='webgl2'?{getExtension:()=>({loseContext(){}})}:{beginPath(){},roundRect(){},fill(){},stroke(){},fillText(){},drawImage(b){assert(!b.closed,'drawing a released tile')},getImageData:()=>({width:48,height:48,data:new Uint8Array(48*48*4)})}}}}
class GPUMap{
 constructor(options){if(failGPU)throw Error('GPU unavailable');lastMap=this;this.options=options;this.center={lng:options.center[0],lat:options.center[1]};this.zoom=options.zoom;this.sources=new Map();this.layers=[];this.images=new Map();this.events={};this.canvas=element();this.touchZoomRotate={disableRotation(){}};queueMicrotask(()=>this.events['style.load']?.())}
 on(name,fn){this.events[name]=fn;return this}once(name,fn){return this.on(name,fn)}
 getCenter(){return this.center}getZoom(){return this.zoom}getCanvas(){return this.canvas}
 addImage(id,data){this.images.set(id,data)}hasImage(id){return this.images.has(id)}
 addSource(id,source){this.sources.set(id,{...source,setData(data){this.data=data},async getClusterLeaves(){return [{properties:{key:'find:1'}},{properties:{key:'find:2'}}]}})}
 getSource(id){return this.sources.get(id)}addLayer(layer){this.layers.push(layer)}
 getLayer(id){return [...this.options.style.layers,...this.layers].find(l=>l.id===id)}setPaintProperty(id,key,value){const layer=this.getLayer(id);assert(layer);(layer.paint??={})[key]=value}
 easeTo(o){this.center={lng:o.center[0],lat:o.center[1]};this.zoom=o.zoom;this.events.moveend?.()}
 resize(){}remove(){this.removed=true}queryRenderedFeatures(){return Array.isArray(this.hit)?this.hit:this.hit?[this.hit]:[]}
}
const M={LngLat:class{constructor(lng,lat){this.lng=lng;this.lat=lat}},Map:GPUMap,setWorkerUrl(){},setWorkerCount(){},setMaxParallelImageRequests(){},addProtocol:(id,fn)=>protocols.set(id,fn),removeProtocol:id=>protocols.delete(id)};
const root={__M:M,WebGL2RenderingContext:function(){},devicePixelRatio:3,ViceAtlas:{create:()=>{legacyCalls++;return {destroy(){},camera:()=>({x:10,y:20,scale:1})}}}};
const context=vm.createContext({window:root,URL,AbortController,DOMException,Uint8Array,queueMicrotask,setTimeout,clearTimeout,console:{warn(){}},ResizeObserver:class{observe(){}disconnect(){}},document:{currentScript:{src:'https://example.test/assets/atlas-webgl.js'},baseURI:'https://example.test/',createElement:type=>type==='canvas'?canvas():element()},fetch:async url=>{inFlight++;peak=Math.max(peak,inFlight);loaded.push(url);await new Promise(r=>setTimeout(r,1));inFlight--;return {ok:true,blob:async()=>({width:url.includes('map-hd')?2048:url.includes('overview-low')?1024:512,height:url.includes('map-hd')?2048:url.includes('overview-low')?1024:512})}},createImageBitmap:async (image,...args)=>{assert(!image.closed,'cropping a released parent');await new Promise(r=>setTimeout(r,1));assert(!image.closed,'parent must stay alive until crop finishes');const options=args.at(-1);return options?.resizeWidth?bitmap(options.resizeWidth,options.resizeHeight):bitmap(image.width,image.height)}});
let source=readFileSync(new URL('../assets/atlas-webgl.js',import.meta.url),'utf8');
source=source.replace("import(asset('vendor/maplibre/maplibre-gl.mjs'))",'Promise.resolve(root.__M)').replace('root.ViceAtlas={...root.ViceAtlas,create,gpu:{toLngLat,fromLngLat,tilePlan}};','root.ViceAtlas={...root.ViceAtlas,create,gpu:{toLngLat,fromLngLat,tilePlan,createTiles}};');
const savedLegacy=root.ViceAtlas.create;vm.runInContext(readFileSync(new URL('../assets/atlas-engine.js',import.meta.url),'utf8'),context);root.ViceAtlas.create=savedLegacy;vm.runInContext(source,context);
for(const [w,h] of [[393,680],[852,393],[1070,780],[1574,775]]){
 const home=root.ViceAtlas.homeCamera(w,h);assert.equal(home.x,1600);assert.equal(home.y,1952);assert(1900*home.scale<=w+1e-8);assert(2604*home.scale<=h+1e-8);
 const far=root.ViceAtlas.constrainCamera({x:3200,y:500,scale:.15},w,h);assert.equal(far.scale,home.scale,'overview must be the farthest allowed zoom');assert.equal(far.x,1600);assert.equal(far.y,1952,'zoomed-out island must stay in the centre');
}
const {gpu}=root.ViceAtlas;
for(const p of [{x:0,y:0},{x:4096,y:4096},{x:1735,y:1923}]){const [lng,lat]=gpu.toLngLat(p),roundtrip=gpu.fromLngLat({lng,lat});assert(Math.abs(roundtrip.x-p.x)<1e-8);assert(Math.abs(roundtrip.y-p.y)<1e-8)}
for(const z of [6,7])for(const x of [0,33,51,127]){const plan=gpu.tilePlan(z,x,x);assert.equal(plan.kind,'hd');assert(plan.x>=0&&plan.x<plan.parts);assert(plan.y>=0&&plan.y<plan.parts);assert.equal(plan.key,`5/${Math.floor(x/2**(z-5))}/${Math.floor(x/2**(z-5))}`)}
const pins=Array.from({length:5},(_,i)=>({key:'find:'+i,x:1700+i,y:1900+i,el:element()})),viewport=()=>({...element(),clientWidth:393,clientHeight:680,querySelector:()=>element()});
const opts={viewport:viewport(),plane:element(),pins,tile:key=>'assets/map/'+key.replaceAll('/','-')+'.webp',hdTile:key=>'assets/map-hd/'+key.replaceAll('/','-')+'.webp'};
const tiles=gpu.createTiles(opts),controllerAbort=new AbortController();
for(const z of [2,3,4,5,6,7]){const {data}=await tiles.load({url:'test://'+z+'/3/3'},controllerAbort);assert.equal(data.width,512);data.close()}
peak=0;await Promise.all(Array.from({length:8},(_,i)=>tiles.load({url:`test://7/${i*4}/40`},controllerAbort).then(({data})=>data.close())));await tick();assert(peak<=2,'tile decoding must stay bounded');assert(closed>=5,'HD parents must be released by the LRU');
const warmCount=loaded.length;
for(const i of [4,5,6,7]){const {data}=await tiles.load({url:`test://7/${i*4}/40`},controllerAbort);data.close()}
assert.equal(loaded.length,warmCount,'returning to recent HD areas must reuse decoded parents');
const aborted=new AbortController();aborted.abort();await assert.rejects(tiles.load({url:'test://7/0/0'},aborted),{name:'AbortError'});tiles.destroy();
let writes=0;root.ViceMapCache={readTile:async()=>bitmap(512,512),saveTile(){writes++}};
const warmedTiles=gpu.createTiles(opts),warmRequests=loaded.length;const warmed=await warmedTiles.load({url:'test://7/42/40'},controllerAbort);warmed.data.close();assert.equal(loaded.length,warmRequests,'prepared raster must skip parent download and recomposition');assert.equal(writes,0,'prepared raster must not be re-encoded on each visit');warmedTiles.destroy();delete root.ViceMapCache;
let opened,group,camera;
const controller=root.ViceAtlas.create({...opts,onOpen:key=>opened=key,onCluster:keys=>group=keys,onCamera:c=>camera=c});await tick();assert.equal(opts.viewport.dataset.renderer,'webgl');assert.equal(legacyCalls,0);
const constrained=lastMap.options.transformConstrain({lng:80,lat:40},.3);const position=gpu.fromLngLat(constrained.center);assert(Math.abs(position.x-1600)<1e-8);assert(Math.abs(position.y-1952)<1e-8);for(const layer of lastMap.options.style.layers.filter(l=>l.type==='raster'))assert.equal(layer.paint['raster-fade-duration'],0,'raster transitions must not darken transparent ocean fragments');assert.equal(lastMap.options.pixelRatio,2);assert.equal(lastMap.options.maxTileCacheSize,64);assert.equal(lastMap.getSource('places').data.features.length,5);assert.equal(lastMap.layers.filter(l=>l.type==='symbol').length,2);
controller.setTheme(true);assert.equal(lastMap.getLayer('basemap').paint['raster-brightness-max'],.43);assert.equal(lastMap.getLayer('basemap').paint['raster-saturation'],-.12);assert.equal(lastMap.getLayer('ocean').paint['background-color'],'#183d47');assert.equal(lastMap.getLayer('places').paint,undefined);controller.setTheme(false);assert.equal(lastMap.getLayer('basemap').paint['raster-brightness-max'],1);assert.equal(lastMap.getLayer('basemap').paint['raster-saturation'],0);assert.equal(lastMap.getLayer('ocean').paint['background-color'],'#2d92ab');const themedMap=lastMap,themedCamera=controller.camera(),themedPins=lastMap.getSource('places').data;
for(const value of [true,false,true,false]){controller.setTheme(value);assert.equal(lastMap,themedMap);assert.deepEqual(controller.camera(),themedCamera);assert.equal(lastMap.getSource('places').data,themedPins);for(const id of ['overview','basemap']){const paint=lastMap.getLayer(id).paint;assert.equal(paint['raster-brightness-max'],value ? .43 : 1);assert.equal(paint['raster-brightness-max-transition'].duration,0);assert.equal(paint['raster-saturation-transition'].duration,0)}assert.equal(lastMap.getLayer('ocean').paint['background-color-transition'].duration,0)}

assert(lastMap.images.has('hair')&&lastMap.images.has('hair-found'));pins[0].el.classList.contains=k=>['car','is-found'].includes(k);controller.setPins(pins,undefined);assert.equal(lastMap.getSource('places').data.features[0].properties.icon,'car-found');controller.select('find:0');assert.equal(lastMap.getSource('chosen').data.features[0].properties.icon,'car-found');const liveMap=lastMap;controller.setPins(pins.slice(0,3),undefined);assert.equal(lastMap,liveMap);assert(!lastMap.removed);assert.equal(lastMap.getSource('places').data.features.length,3);controller.setPins(pins,undefined);controller.select('find:2');assert.equal(lastMap.getSource('places').data.features.length,4);assert.equal(lastMap.getSource('chosen').data.features[0].properties.key,'find:2');
assert.equal(lastMap.getSource('places').cluster,false);assert(!lastMap.layers.some(l=>l.id==='groups'||l.id==='counts'));assert(!lastMap.events.styleimagemissing);
lastMap.hit={properties:{key:'find:2'}};await lastMap.events.click({point:{x:10,y:10}});assert.equal(opened,'find:2');
lastMap.hit=[{properties:{key:'find:1'}},{properties:{key:'find:2'}},{properties:{key:'find:1'}}];await lastMap.events.click({point:{x:10,y:10}});assert.equal(group.join(','),'find:1,find:2');
controller.fly({x:1400,y:2400,scale:2});assert(Math.abs(camera.x-1400)<1e-8);assert(Math.abs(camera.y-2400)<1e-8);controller.zoom(1.4);assert(Math.abs(controller.camera().scale-2.8)<1e-8);controller.zoom(1000);assert.equal(controller.camera().scale,64,'street-level zoom must extend eight times closer than the old limit');assert.equal(lastMap.options.maxZoom,9);assert.equal(lastMap.options.style.sources.basemap.maxzoom,7,'extra close zoom must reuse native cached tiles');
const overview=root.ViceAtlas.homeCamera(393,680);for(let i=0;i<30;i++)controller.zoom(1/1.4);assert(Math.abs(controller.camera().scale-overview.scale)<1e-8,'repeated zoom out must stop at overview');assert.equal(lastMap.options.minZoom,Math.log2(overview.scale)+3);assert.equal(constrained.zoom,lastMap.options.minZoom,'wheel/pinch constraints must stop at the same zoom');controller.fly({x:4000,y:0,scale:.0001});assert(Math.abs(controller.camera().scale-overview.scale)<1e-8);controller.home();assert(Math.abs(controller.camera().x-1600)<1e-8);assert(Math.abs(controller.camera().y-1952)<1e-8);controller.destroy();assert(lastMap.removed);assert.equal(protocols.size,0);
failGPU=true;const fallback=root.ViceAtlas.create({...opts,viewport:viewport()});await tick();assert.equal(legacyCalls,1,'failed GPU initialization must retain a working map');fallback.destroy();
console.log('Passed: GPU atlas coordinates, bounded 512px tile decoding, HD cache eviction, individual/overlapping place selection, camera controls and fallback.');
