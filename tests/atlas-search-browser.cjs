/* Optional browser regression: npm install --no-save playwright && npx playwright install webkit */
const {strict:assert}=require('node:assert');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{const pathname=decodeURIComponent(req.url.split('?')[0]);const file=path.join(root,pathname==='/'?'index.html':pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}try{res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.webp')?'image/webp':'application/octet-stream');res.end(readFileSync(file))}catch{res.writeHead(404).end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
 browser=await webkit.launch({headless:true});
 const errors=[];
 const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));

 await page.route('https://**/*',r=>r.abort());await page.goto(`http://127.0.0.1:${server.address().port}/#atlas`);
 assert(await page.locator('.atlas-inline-filters').isVisible());assert.equal(await page.locator('[data-atlas-filters]').count(),0,'category choices must stay visible without a dropdown');
 const filterBox=await page.locator('.atlas-inline-filters').boundingBox(),mapBox=await page.locator('.atlas-viewport').boundingBox();assert(filterBox.y+filterBox.height<=mapBox.y,'filters must sit above the map');
 assert(await page.locator('#atlas-search-results').isHidden());
 await page.locator('#search').fill('Fath');const results=page.locator('[data-atlas-search]');assert.equal(await results.count(),7,'partial model name must show every parking location');assert(await results.first().isVisible());
 assert.equal(await page.locator('.atlas-pin-label').count(),0,'no names attached to map symbols');
 const resultBox=await results.first().boundingBox(),searchBox=await page.locator('#search').boundingBox();assert(resultBox.y>searchBox.y,'suggestions appear below search');
 const key=await results.first().getAttribute('data-atlas-search');await results.first().tap();assert(await page.locator('#atlas-search-results').isHidden());assert.equal(await page.locator('#search').inputValue(),'');assert(await page.locator('.atlas-card-host h3').textContent()==='Fathom FR36');
 const selected=page.locator('.leaflet-marker-pane .atlas-pin.is-selected');assert.equal(await selected.getAttribute('data-atlas-pin'),key);const box=await selected.boundingBox();assert.equal(box.width,24);assert.equal(box.height,24);
 await page.locator('[data-atlas-close]').tap();await page.locator('#search').fill('zzzznomatch');assert(await page.locator('#atlas-search-results').textContent().then(s=>s.includes('Ничего не найдено')));
 await page.locator('#clear-search').tap();assert(await page.locator('#atlas-search-results').isHidden());
 await page.locator('#search').fill('Vectre');await page.locator('#search').press('ArrowDown');assert.equal(await page.locator('[data-atlas-search][aria-selected="true"]').count(),1);await page.locator('#search').press('Enter');assert(await page.locator('.atlas-card-host h3').textContent()==='Emperor Vectre');
 await page.locator('#mobile-menu').tap();await page.locator('nav [data-view="missions"]').tap();await page.locator('#search').fill('Fath');assert(await page.locator('#atlas-search-results').isHidden(),'map suggestions stay confined to the map');
 assert.deepEqual(errors,[]);console.log('Passed WebKit: partial-name suggestions, result selection and recentering, compact symbols, no map labels, keyboard navigation, empty/clear states and mission isolation.');
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
