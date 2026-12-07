/* Optional DOM regression: JSDOM_MODULE=/path/to/jsdom node tests/atlas-filter-stability.cjs */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_MODULE||'jsdom');
const root=path.resolve(__dirname,'..'),errors=[];
(async()=>{
 const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!e.message.includes('Could not parse CSS'))errors.push(e.message)});
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script[^>]+src="([^"]+)"[^>]*><\/script>/g,(_,src)=>'<script>'+fs.readFileSync(path.join(root,src.split('?')[0]),'utf8')+(src.startsWith('assets/atlas-engine.js')?'\n;{const create=window.ViceAtlas.create;window.__atlasCreates=0;window.ViceAtlas.create=function(opts){window.__atlasCreates++;const c=create(opts);window.__atlasController=c;return c}}':'')+'</script>');
 const seed={items:{'catalog-scoop-container-324':'done'},missions:{prologue:true},notes:{prologue:'Keep this note'}};
 const dom=new JSDOM(html,{url:'https://example.test/#atlas',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=()=>{};w.ResizeObserver=class{observe(){}disconnect(){}};
  Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return 393}});Object.defineProperty(w.HTMLElement.prototype,'clientHeight',{get(){return 680}});w.localStorage.setItem('vice-route-v1',JSON.stringify(seed));
 }});
 await new Promise(r=>dom.window.addEventListener('load',r,{once:true}));
 const w=dom.window,d=w.document,viewport=d.querySelector('.atlas-viewport'),mapPane=d.querySelector('.leaflet-map-pane'),raster=d.querySelector('.leaflet-tile-pane'),images=[...raster.querySelectorAll('img')],camera=w.__atlasController.camera();assert(images.length>0);
 const groups=w.VICE_CATALOG.groups,all=w.GUIDE.finds.filter(f=>f.catalogActive&&(f.catalogMap||f.map||f.onlineMap));
 d.querySelector('[data-find-status="Все"]').click();
 function check(selector,value){const input=d.querySelector(selector);input.checked=value;input.dispatchEvent(new w.Event('change',{bubbles:true}))}
 function retained(){assert.equal(w.__atlasCreates,1,'filters must not recreate the map');assert.equal(d.querySelector('.atlas-viewport'),viewport);assert.equal(d.querySelector('.leaflet-map-pane'),mapPane);assert.equal(d.querySelector('.leaflet-tile-pane'),raster);assert(images.every(img=>img.isConnected),'existing raster textures must stay mounted');assert.deepEqual(w.__atlasController.camera(),camera,'filters must not move or zoom the map')}
 for(let mask=0;mask<32;mask++){
  check('[data-atlas-categories-all]',false);const selected=groups.filter((_,i)=>mask&(1<<i));for(const cat of selected)check(`[data-atlas-category="${cat}"]`,true);
  assert.equal(d.querySelectorAll('[data-atlas-pin]').length,all.filter(f=>selected.includes(f.catalogGroup)).length);retained();
 }
 check('[data-atlas-categories-all]',true);
 for(const status of ['Найдено','Не найдено','Все']){d.querySelector(`[data-find-status="${status}"]`).click();retained()}
 for(const query of ['Fath','Fathom FR36','no-such-place','']){const input=d.querySelector('#search');input.value=query;input.dispatchEvent(new w.Event('input',{bubbles:true}));retained()}
 const saved=JSON.parse(w.localStorage.getItem('vice-route-v1'));assert.equal(saved.missions.prologue,true);assert.equal(saved.notes.prologue,seed.notes.prologue);assert.deepEqual(errors,[]);dom.window.close();
 console.log('Passed: all 32 category combinations, found statuses and searches retain one map, its raster nodes and camera; saved progress stays intact.');
})().catch(e=>{console.error(e);process.exitCode=1});
