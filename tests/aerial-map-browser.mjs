import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[],requests=[],failed=[];
 page.on('request',r=>{if(r.url().includes('/assets/map-aerial/'))requests.push(r.url())});
 page.on('response',r=>{if(r.url().includes('/assets/map-aerial/')&&r.status()>=400)failed.push(r.url()+': '+r.status())});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:8765/#atlas',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('.atlas-viewport')?.dataset.renderer==='webgl'||document.querySelector('.atlas-viewport')?.dataset.renderer==='leaflet',null,{timeout:60000});
 const read=()=>page.evaluate(()=>({style:localStorage.getItem('vice-route-map-style'),camera:localStorage.getItem('vice-route-atlas-camera-v1'),progress:localStorage.getItem('vice-route-v1')}));
 const before=await read();
 const toggle=page.locator('[data-atlas-map-style]');
 assert(await toggle.isVisible(),'map style switch visible without opening settings');
 await toggle.click();
 await page.waitForFunction(()=>localStorage.getItem('vice-route-map-style')==='aerial');
 await page.waitForFunction(async()=>!!(await window.ViceMapCache.preloadAerial()),null,{timeout:60000});
 await page.waitForTimeout(1200);
 assert(requests.some(u=>u.includes('tiles-v2.bin')),'full packed map requested');
 assert(requests.some(u=>u.includes('overview-full-v1.webp')),'continuous overview requested');
 assert.equal(failed.length,0,failed.join('\n'));
 assert.equal(requests.filter(u=>/\/map-aerial\/[0-7]-\d+-\d+\.webp$/.test(u)).length,0,'no separate tile network downloads with packed cache');
 await page.screenshot({path:'/tmp/vr-aerial-desktop.png'});
 const after=await read();
 assert.equal(after.progress,before.progress);
 if(before.camera&&after.camera){const a=JSON.parse(before.camera),b=JSON.parse(after.camera);assert(Math.abs(a.x-b.x)<1e-4&&Math.abs(a.y-b.y)<1e-4&&Math.abs(a.scale-b.scale)<1e-5,'switching must preserve camera')}
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 assert.equal(errors.length,0,errors.join('\n'));
 await toggle.click();
 await page.waitForFunction(()=>localStorage.getItem('vice-route-map-style')==='normal');
 assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 console.log('AERIAL_SWITCH_OK',before,after,'aerial requests',requests.length);
 const phone=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await phone.goto('http://127.0.0.1:8765/#atlas',{waitUntil:'domcontentloaded'});
 await phone.waitForFunction(()=>['webgl','leaflet'].includes(document.querySelector('.atlas-viewport')?.dataset.renderer),null,{timeout:60000});
 assert(await phone.locator('[data-atlas-map-style]').isVisible(),'mobile map style switch visible without opening settings');
 await phone.locator('[data-atlas-map-style]').click();
 await phone.waitForFunction(async()=>!!(await window.ViceMapCache.preloadAerial()),null,{timeout:60000});
 await phone.waitForTimeout(1200);await phone.screenshot({path:'/tmp/vr-aerial-mobile.png'});
 assert.equal(await phone.locator('[data-atlas-map-style]').getAttribute('aria-pressed'),'true');
 console.log('AERIAL_MOBILE_OK');
 // A corrupt or unavailable HD package must not cause blank tiles or a request storm.
 const fallback=await browser.newPage({viewport:{width:1100,height:800},serviceWorkers:'block'});
 let hdAttempts=0,baseAttempts=0;
 await fallback.route('**/assets/map-aerial/tiles-v2.bin',route=>{hdAttempts++;return route.fulfill({status:200,contentType:'application/octet-stream',body:'truncated HD package'})});
 fallback.on('request',req=>{if(req.url().includes('/assets/map-aerial/tiles-v1.bin'))baseAttempts++});
 await fallback.goto('http://127.0.0.1:8765/#atlas',{waitUntil:'domcontentloaded'});
 await fallback.waitForFunction(()=>['webgl','leaflet'].includes(document.querySelector('.atlas-viewport')?.dataset.renderer),null,{timeout:60000});
 await fallback.locator('[data-atlas-map-style]').click();
 const restored=await fallback.evaluate(async()=>{
  const cache=window.ViceMapCache,pack=await cache.preloadAerial();
  const tiles=await Promise.all([cache.aerialTile(6,23,35),cache.aerialTile(7,46,70),cache.aerialTile(7,47,70)]);
  const images=await Promise.all(tiles.map(tile=>createImageBitmap(tile)));
  const sizes=images.map(img=>[img.width,img.height]);images.forEach(img=>img.close());
  return {version:pack?.version,sizes,status:document.querySelector('[data-map-cache-status]')?.textContent};
 });
 assert.equal(restored.version,1,'fallback uses previous packed map');
 assert(restored.sizes.every(([w,h])=>w>0&&h>0),'fallback tiles decode at both zoom levels');
 assert(restored.status?.includes('базовая детализация'),'fallback status visible');
 assert.equal(hdAttempts,1,'single failed HD request per page');
 assert.equal(baseAttempts,1,'single fallback pack request');
 console.log('AERIAL_FALLBACK_OK',restored);
 await fallback.close();

} finally { await browser.close(); }
