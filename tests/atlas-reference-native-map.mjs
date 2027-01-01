import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const type=process.env.VR_BROWSER||'webkit', engine=type==='chromium'?chromium:webkit;
const browser=await engine.launch({headless:true,...(type==='chromium'?{args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'],...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{})}:{})});
const base=process.env.VR_TEST_URL||'http://127.0.0.1:8765/reference.html';
const dir=process.env.VR_QA_DIR;
if(dir)fs.mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:2,...(dir?{recordVideo:{dir,size:{width:430,height:932}}}:{})}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('vice-route-map-style','normal'));
 await page.route('https://**/*',r=>process.env.VR_LIVE_SATELLITE==='1'&&r.request().url().startsWith('https://tiles.gtamap.io/gta6/satellite-r2/')?r.continue():r.abort());
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.VRAtlasNext&&VRAtlasNext.inspect().rows>1000&&['webgl','leaflet'].includes(VRAtlasNext.inspect().map.renderer),null,{timeout:60000});
 const q=s=>page.locator('#vr-next '+s).first(),settle=()=>page.waitForFunction(()=>!document.querySelector('.vn-sheet')?.classList.contains('vn-dragging'),null,{timeout:12000});
 const click=async s=>{await q(s).click();await settle();await page.waitForTimeout(100)},shot=async name=>{if(dir)await page.screenshot({path:dir+'/'+name+'.png'})};
 assert.equal(await page.locator('#vr-next .vn-map-host>canvas').count(),0,'no separately redrawn marker canvas');
 // Verify the exact requested layer menu and touch highlight, without changing filters.
 await click('.vn-toolrail [data-act="layers"]');assert.equal(await page.locator('.vn-sheet [data-map-mode]').count(),0,'duplicate map type controls in layers');await click('.vn-overlay-title [data-act="close"]');
 // The floating home panel is the exact animation shown in the user's video.
 const homeTrace=await page.evaluate(async()=>{const s=document.querySelector('.vn-sheet'),b=s.querySelector('.vn-home-search'),trace=[];const sample=()=>{const r=s.getBoundingClientRect(),q=b.getBoundingClientRect();trace.push([r.top,q.left,q.right,q.bottom])};sample();s.querySelector('.vn-handle').click();for(let i=0;i<36;i++){await new Promise(r=>requestAnimationFrame(r));sample()}return trace});await settle();assert(homeTrace.at(-1)[0]<homeTrace[0][0]-100,'home drawer did not open');assert(homeTrace.every((v,i)=>!i||v[0]<=homeTrace[i-1][0]+2),'home drawer jumps back during opening');assert(homeTrace.every(v=>v[1]>=0&&v[2]<=430.5&&v[3]<=932.5),'search leaves viewport');console.log('PASS home sheet motion without position reversal',homeTrace.length,'frames');

 // Use the addressable native renderer with sparse, known local preview photos.
 // Production data is never modified: a disposable in-page fixture tests the same adapter.
 const mini=await page.evaluate(async()=>{const host=document.createElement('div');host.className='vn-map-host';host.style.cssText='position:absolute;inset:0;z-index:10000';host.innerHTML='<div class="vn-leaflet" style="position:absolute;inset:0"></div>';document.querySelector('#vr-next').append(host);const rows=[{key:'preview-a',kind:'vehicle',name:'Vehicle A',x:0,y:0,photos:[{url:'assets/catalog/standout-vehicle-001.webp',scope:'existing'}]},{key:'preview-b',kind:'vehicle',name:'Vehicle B',x:1000,y:0,photos:[{url:'assets/catalog/standout-vehicle-001.webp',scope:'existing'}]},{key:'preview-missing',kind:'vehicle',name:'Vehicle missing',x:-1000,y:0,photos:[{url:'assets/does-not-exist.webp',scope:'existing'}]}];window.__miniHost=host;window.__miniMap=VRAtlasNextMap.create(host,{done:()=>false,onOpen:p=>window.__miniOpened=p.key,onBlank:()=>{},onCluster:()=>{}},{center:[-2048,2048],zoom:0,mode:'day'});window.__miniMap.setRows(rows);return rows.length});assert.equal(mini,3);
 await page.waitForFunction(()=>document.querySelectorAll('#vr-next .vn-map-host:last-child .vn-native-preview.is-ready').length===2,null,{timeout:30000});
 const photo=page.locator('#vr-next .vn-map-host:last-child .vn-native-preview.is-ready').first();
 const box=await photo.boundingBox();assert(box.width>=43&&box.width<=54&&box.height>=35&&box.height<=45);
 assert.equal(await page.locator('#vr-next .vn-map-host:last-child .vn-native-preview.is-ready .vn-native-preview-badge').count(),2);await shot('mini-photo-pins');await photo.click();assert((await page.evaluate(()=>window.__miniOpened))?.startsWith('preview-'));
 await page.evaluate(()=>{window.__miniMap.destroy();window.__miniHost.remove()});
 console.log('PASS photo pins with local image and badge, missing image fallback, no duplicated layer switch');

 await page.waitForFunction(()=>{const m=VRAtlasNext.inspect().map;return m.renderer==='webgl'?m.renderedMarkers>0:document.querySelectorAll('.atlas-leaflet-pin').length>0},null,{timeout:45000});await shot('home');await click('.vn-handle');await click('.vn-sheet [data-act="vehicles"]');await click('[data-vehicle-filter="special"]');
 assert.equal(await q('.vn-vehicle-rating strong').textContent(),'873');assert.equal(await page.locator('[data-vehicle-sort-chip]').count(),7);await shot('ranking');
 await click('[data-vehicle-sort-chip="road"]');assert.equal(await q('.vn-vehicle-rating strong').textContent(),'8.8');await click('[data-vehicle-sort-chip="roadScore"]');
 await click('[data-vehicle-tab="sets"]');await click('[data-vehicle-group="Ultra-Luxe"]');
 assert.equal(await page.locator('.vn-vehicle-ranked').count(),17);assert(await page.locator('.vn-vehicle-locked').count()>=6);await shot('ultra');await q('[data-vehicle-tracker]').selectOption('advanced');assert.equal(await page.locator('.vn-vehicle-ranked').count(),17);await q('[data-vehicle-tracker]').selectOption('standard');
 async function locate(name,key){
  await page.locator('.vn-vehicle-copy').filter({hasText:name}).first().click();await settle();
  assert.equal(await page.locator('[data-act="vehicle-pins"]').count(),1,'one unambiguous map action');await click('.vn-vehicle-map-action');
  await page.waitForFunction(k=>{const a=VRAtlasNext.inspect(),m=a.map,el=document.querySelector('.vn-native-selected'),h=m.hits.find(h=>h.keys.includes(k));return a.mode==='home'&&a.selected===k&&!m.paused&&m.zoom>2.3&&m.hdTilesActive>0&&h&&h.y>200&&h.y<innerHeight-180&&el&&el.getBoundingClientRect().width>40},key,{timeout:35000});
  await page.waitForTimeout(1800);const v=await page.evaluate(k=>{const a=VRAtlasNext.inspect(),h=a.map.hits.find(h=>h.keys.includes(k)),el=document.querySelector('.vn-native-selected'),b=el.getBoundingClientRect();return{h,rect:b.toJSON(),renderer:a.map.renderer,hd:a.map.hdTilesActive}},key);
  assert(Math.abs(v.rect.x+v.rect.width/2-v.h.x)<5);assert(Math.abs(v.rect.bottom+5-v.h.y)<12,JSON.stringify(v));console.log('PASS',name,v.renderer,'HD tile count',v.hd,'selected point',v.h.x.toFixed(1),v.h.y.toFixed(1));await shot(key.replace(':','-'));
 }
 await locate('Purple Drank Emerus','open:standout-vehicle-051');
 // Real mouse movement exercises the actual native map driver, rather than a JS animation mock.
 const trace=[];await page.mouse.move(100,330);await page.mouse.down();for(let i=1;i<=12;i++){await page.mouse.move(100+i*9,330+i*3);const v=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const a=VRAtlasNext.inspect(),h=a.map.hits.find(x=>x.keys.includes(a.selected)),r=document.querySelector('.vn-native-selected')?.getBoundingClientRect();resolve(h&&r?[h.x,h.y,r.x+r.width/2,r.bottom+5]:null)}))));if(v)trace.push(v)}await page.mouse.up();await page.waitForTimeout(500);
 assert(trace.length>=8,'frame samples '+JSON.stringify(trace));assert(new Set(trace.map(x=>Math.round(x[0]))).size>=5,'camera actually moved '+JSON.stringify(trace));const max=Math.max(...trace.map(x=>Math.hypot(x[0]-x[2],x[1]-x[3])));assert(max<14,'native marker drift '+max);console.log('PASS actual camera movement, selected marker tracking, max deviation',max.toFixed(2),'CSS px');
 if(type==='chromium'){
  const c=await page.context().newCDPSession(page),before=await page.evaluate(()=>VRAtlasNext.inspect().map.zoom),touch=(event,pts)=>c.send('Input.dispatchTouchEvent',{type:event,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});
  await touch('touchStart',[[185,380],[245,380]]);for(let n=1;n<=8;n++){const d=30+9*n;await touch('touchMove',[[215-d,380],[215+d,380]]);await page.waitForTimeout(22)}await touch('touchEnd',[]);await page.waitForFunction(z=>VRAtlasNext.inspect().map.zoom>z+.3,before,{timeout:10000});console.log('PASS genuine Chromium two-finger pinch on classic renderer');
 }
 await click('.vn-handle');await click('.vn-handle');await click('.vn-sheet [data-act="vehicles"]');if(await page.locator('[data-vehicle-group="Ultra-Luxe"]').count())await click('[data-vehicle-group="Ultra-Luxe"]');
 await locate('Royal Ruby Emerus','open:standout-vehicle-044');
 await click('.vn-map-style-toggle');const during=await page.evaluate(()=>VRAtlasNext.inspect().map);if(during.renderer==='webgl')assert(during.baseVisible||during.referenceSatelliteShown,'must keep a real basemap visible while switching');if(process.env.VR_LIVE_SATELLITE==='1'){await page.waitForFunction(()=>{const m=VRAtlasNext.inspect().map;return m.satelliteTilesActive>=3&&(m.renderer==='leaflet'||m.referenceSatelliteShown&&m.satelliteReady&&m.satellitePending===0&&m.satelliteErrors===0)},null,{timeout:90000});await page.waitForTimeout(800);console.log('PASS original online GTAMap Satellite tiles',await page.evaluate(()=>VRAtlasNext.inspect().map.satelliteTilesActive));await shot('original-color-HD')}
 assert.equal(await q('.vn-map-style-toggle').textContent(),'Схема');await click('.vn-map-style-toggle');assert.equal(await q('.vn-map-style-toggle').textContent(),'Цвет');
 await click('.vn-handle');await click('.vn-handle');await click('.vn-sheet [data-act="crime"]');
 const pressStyle=async selector=>{const el=q(selector),read=()=>el.evaluate(e=>{const c=getComputedStyle(e);return [c.backgroundColor,c.opacity,c.transform]});await page.mouse.move(8,8);const before=await read(),r=await el.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();let pressed;try{pressed=await read()}finally{await page.mouse.move(8,8);await page.mouse.up()}assert.deepEqual(pressed,before,selector+' changes appearance on press');};
 await pressStyle('.vn-reference-list .vn-category');await pressStyle('.vn-head-back');console.log('PASS touch press keeps category and back button resting appearance');
 // Every existing layer appears once in a familiar or meaningful new group.
 await click('.vn-head-close');await click('.vn-toolrail [data-act="layers"]');
 assert.deepEqual(await page.locator('.vn-layer-expand b').allTextContents(),['Банды','Ограбления','Транспорт','Оружие','Гонки','Внешность','Коллекции','Исследование','Занятия','Миссии и события','Места и сервисы']);
 const tiles=await page.locator('[data-layer-tile]').evaluateAll(es=>es.map(e=>({key:e.dataset.layerTile,n:Number(e.querySelector('small').textContent.split('/').at(-1).replace(/\D/g,''))})));
 assert.equal(new Set(tiles.map(t=>t.key)).size,tiles.length,'layer repeated');assert.equal(tiles.find(t=>t.key==='randy')?.n,18);assert.equal(tiles.find(t=>t.key==='wyman')?.n,15);assert(tiles.some(t=>t.key==='race-challenges')&&tiles.some(t=>t.key==='stats'),'classic subcategories missing');assert.equal(tiles.reduce((n,t)=>n+t.n,0),await page.evaluate(()=>VRAtlasNext.inspect().rows),'some points have no filter');
 assert.equal(await page.locator('[data-act="layers-rest"]').count(),0);await shot('layers-grouped');
 await click('.vn-layer-master [data-act="no-kinds"]');assert.equal(await page.evaluate(()=>VRAtlasNext.inspect().filtered),0);
 await click('[data-layer-expand="transport"]');assert.equal(await q('[data-layer-expand="transport"]').getAttribute('aria-expanded'),'true');assert.equal(await page.evaluate(()=>VRAtlasNext.inspect().filtered),0,'opening a group changes filters');
 const transport=q('[data-layer-group="transport"]'),group=q('[data-layer-group-toggle="transport"]');
 await click('[data-layer-group-toggle="transport"]');assert.equal(await group.getAttribute('aria-checked'),'true');assert.equal(await transport.locator('[data-layer-tile][aria-pressed=false]').count(),0);
 const total=await page.evaluate(()=>VRAtlasNext.inspect().filtered);const n=tiles.find(t=>t.key==='spawns').n;
 await click('[data-layer-tile="spawns"]');assert.equal(await group.getAttribute('aria-checked'),'mixed');assert.equal(await page.evaluate(()=>VRAtlasNext.inspect().filtered),total-n);await shot('layers-expanded');
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.VRAtlasNext&&VRAtlasNext.inspect().rows>1000,null,{timeout:60000});
 if(await page.evaluate(()=>VRAtlasNext.inspect().homeSnap==='full'))await click('.vn-handle');await click('.vn-toolrail [data-act="layers"]');
 assert.equal(await group.getAttribute('aria-checked'),'mixed');assert.equal(await q('[data-layer-tile="spawns"]').getAttribute('aria-pressed'),'false');assert.equal(await q('[data-layer-expand="transport"]').getAttribute('aria-expanded'),'true');assert.equal(await page.evaluate(()=>VRAtlasNext.inspect().filtered),total-n);
 console.log('PASS grouped filters cover all',tiles.length,'layers once, group selection, mixed state, saved precise filters');assert.deepEqual(errors,[]);
 await page.close();
}finally{await browser.close()}
