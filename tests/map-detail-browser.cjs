const {strict:assert}=require('node:assert'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
(async()=>{const server=http.createServer((req,res)=>{const pathname=decodeURIComponent(req.url.split('?')[0]),file=path.join(root,pathname==='/'?'index.html':pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}try{res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.webp')?'image/webp':'application/octet-stream');res.end(fs.readFileSync(file))}catch{res.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{browser=await webkit.launch({headless:true});const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true}),errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));
// Offline test: cached HD tiles must render without a successful external request.
await page.route('https://assets.gta6gps.com/**',r=>{remote.push(r.request().url());return r.abort()});
await page.addInitScript(()=>{if(!localStorage.getItem('vice-route-v1'))localStorage.setItem('vice-route-v1',JSON.stringify({items:{'catalog-vehicle-spawn-127':'done'},missions:{}}))});
await page.goto(`http://127.0.0.1:${server.address().port}/#atlas`);await page.locator('#search').fill('Sultan');assert.equal(await page.locator('[data-atlas-search]').count(),1,'Moses Sultan must appear once in search and map');await page.locator('#clear-search').tap();await page.locator('[data-find-status="Все"]').evaluate(el=>el.click());
for(const id of ['catalog-vehicle-spawn-127','standout-declassecalientepicador-70'])assert.equal(await page.locator(`[data-atlas-select="find:${id}"]`).count(),0,'duplicate must not appear in map list');
assert.equal(await page.locator('[data-atlas-select="find:scoop-royal"]').count(),1);
await page.locator('[data-atlas-select="find:scoop-royal"]').evaluate(el=>el.click());assert(await page.locator('[data-item="scoop-royal"]').isChecked(),'old duplicate completion must appear on the surviving card');
await page.locator('[data-item="scoop-royal"]').evaluate(el=>el.click());
await page.reload();await page.locator('[data-atlas-select="find:scoop-royal"]').evaluate(el=>el.click());assert(!(await page.locator('[data-item="scoop-royal"]').isChecked()),'cleared completion must stay cleared after reload');await page.locator('[data-atlas-close]').tap();
await page.locator('[data-atlas-select="find:catalog-scoop-container-005"]').evaluate(el=>el.click());await page.locator('[data-atlas-close]').tap();
const layer=page.locator('.leaflet-image-layer');assert(await layer.evaluate(el=>!!el.closest('.leaflet-tile-pane')),'overview must be below detailed tiles, not in overlay pane');
for(let i=0;i<6;i++){await page.locator('[data-atlas-zoom="1"]').tap();await page.waitForTimeout(300)}
await page.waitForFunction(()=>[...document.querySelectorAll('img[data-detail-level="7"]')].filter(i=>i.complete&&i.naturalWidth===2048).length>=1);
await page.waitForFunction(()=>[...document.querySelectorAll('.leaflet-tile')].every(i=>i.complete&&i.naturalWidth>0));
const fallback=page.locator('.leaflet-tile[src^="data:image/png"]');assert(await fallback.evaluateAll(imgs=>imgs.every(i=>i.naturalWidth===1)),'fallback images must decode successfully in Safari');
const details=page.locator('img[data-detail-level="7"]');assert(await details.count()>0,'higher zoom must request level 7 instead of stretching level 5');
const visible=await details.evaluateAll(imgs=>imgs.filter(i=>i.naturalWidth===2048).map(i=>({width:i.getBoundingClientRect().width,pixels:i.naturalWidth})));assert(visible.every(i=>i.width<=i.pixels),'native HD tile must not be stretched past source pixels');
assert.equal(await page.locator('.leaflet-tile-container').last().evaluate(el=>Number(getComputedStyle(el.parentElement).zIndex)),2,'detail tile z-index');
const key=await page.evaluate(()=>window.ViceAtlas.tileAddress({z:2,x:33,y:51}).key);assert.equal(key,'7/33/51');
const camera=await page.locator('.leaflet-map-pane').getAttribute('style');const pin=page.locator('.leaflet-marker-pane .atlas-pin').first();if(await pin.count()){await pin.tap();assert.equal(await page.locator('.leaflet-map-pane').getAttribute('style'),camera,'HD layer must not alter marker-selection camera')}
if(await page.locator('[data-atlas-close]').isVisible())await page.locator('[data-atlas-close]').tap();
if(process.env.MAP_DETAIL_SCREENSHOT)await page.screenshot({path:process.env.MAP_DETAIL_SCREENSHOT});assert.deepEqual(errors,[]);console.log('Passed WebKit: overview below raster detail, level-7 HD cache, native pixel density, offline fallback and stable camera.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
