import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';

const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765/#atlas';
for(const [name,engine,options] of [
 ['Chromium',chromium,{viewport:{width:1366,height:900}}],
 ['WebKit mobile',webkit,{...devices['iPhone 13']}]
]){
 const browser=await engine.launch({headless:true,...(name==='Chromium'?{args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
 const context=await browser.newContext({...options,serviceWorkers:'block'});
 const page=await context.newPage();
 const errors=[];page.on('pageerror',err=>errors.push(String(err)));
 let requests=0,blockPack=false;
 await context.route('**/assets/map-aerial/tiles-v2.*',route=>{
  requests++;
  return blockPack?route.abort():route.continue();
 });
 const ready=async()=>{
  await page.waitForFunction(()=>['webgl','leaflet'].includes(document.querySelector('.atlas-viewport')?.dataset.renderer),null,{timeout:90000});
  await page.locator('[data-atlas-map-style]').waitFor({state:'visible',timeout:90000});
 };
 const inspect=()=>page.evaluate(async()=>{
  const cache=window.ViceMapCache,loaded=await cache.preloadAerial();
  if(!loaded)return null;
  const keys=['7-46-70','7-47-70','7-46-71'];
  const sizes=[];
  for(const key of keys){
   const tile=await cache.aerialTile(...key.split('-').map(Number));
   const img=await createImageBitmap(tile);
   sizes.push([img.width,img.height]);img.close();
  }
  return {version:loaded.version,entries:Object.keys(loaded.index).length,bytes:loaded.pack.size,sizes,progress:localStorage.getItem('vice-route-v1')};
 });
 try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await ready();
  const toggle=page.locator('[data-atlas-map-style]');
  const initialProgress=await page.evaluate(()=>localStorage.getItem('vice-route-v1'));
  if(await toggle.getAttribute('aria-pressed')!=='true')await toggle.click();
  const cold=await inspect();
  assert(cold,'HD pack loads');
  assert.equal(cold.version,2);
  assert.equal(cold.entries,21845);
  assert(cold.bytes>30_000_000);
  assert.deepEqual(cold.sizes,[[192,192],[192,192],[192,192]]);
  assert.equal(cold.progress,initialProgress);
  assert(requests>0,'cold start requests HD files');
  const coldRequests=requests;
  await page.screenshot({path:'/tmp/vr-aerial-'+name.replace(/\s+/g,'-')+'-cold.png'});
  blockPack=true;
  await page.reload({waitUntil:'domcontentloaded'});
  await ready();
  assert.equal(await toggle.getAttribute('aria-pressed'),'true','map style persists across reload');
  const warm=await inspect();
  assert.deepEqual(warm,cold,'same HD assets and progress from persistent cache');
  assert.equal(requests,coldRequests,'HD index and pack must not be fetched again');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  assert.equal(requests,coldRequests,'switching must not fetch HD again');
  assert.equal(await page.evaluate(()=>localStorage.getItem('vice-route-v1')),initialProgress);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'/tmp/vr-aerial-'+name.replace(/\s+/g,'-')+'-cached.png'});
  console.log('AERIAL_PERSISTENT_CACHE_OK',name,cold);
 }finally{await context.close();await browser.close()}
}
