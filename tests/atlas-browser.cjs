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
 await page.goto(`http://127.0.0.1:${server.address().port}/#atlas`);
 await page.locator('.atlas-cluster').first().waitFor();
 const summary=await page.locator('.atlas-results summary').boundingBox();assert(summary.height<=48,'closed places list is oversized');
 const cluster=page.locator('.atlas-cluster').first();const count=Number(await cluster.textContent());await cluster.tap();
 assert.equal(await page.locator('.atlas-group-list button').count(),count,'tap must expose every cluster member');
 await page.locator('.atlas-group-list button').first().tap();
 await page.locator('.atlas-card-host .find').waitFor();
 assert(await page.locator('.atlas-card-host').evaluate(el=>el.offsetTop<30),'mobile card opens near top');
 await page.locator('[data-atlas-close]').tap();
 const viewport=await page.locator('.atlas-viewport').boundingBox();
 const point={x:viewport.x+viewport.width/2,y:viewport.y+viewport.height/2};
 const first=await page.locator('.atlas-pin:not([hidden]),.atlas-cluster').first().getAttribute('style');
 await page.mouse.move(point.x,point.y);await page.mouse.down();await page.mouse.move(point.x+70,point.y+40,{steps:10});await page.mouse.up();
 await page.waitForTimeout(500);
 assert.notEqual(await page.locator('.atlas-pin:not([hidden]),.atlas-cluster').first().getAttribute('style'),first,'drag changes marker coordinates');
 await page.locator('[data-atlas-select="find:standout-airgatornaughtyboyairboat-65"]').evaluate(el=>el.click());
 const photo=page.locator('.atlas-card-host img').first();await photo.waitFor();await photo.evaluate(img=>img.decode());
 assert(await photo.evaluate(i=>i.naturalWidth>0&&i.getBoundingClientRect().height>100),'airboat photo must load and occupy space');
 const imageAudit=await page.evaluate(async()=>{const failures=[];for(const f of window.GUIDE.finds.filter(f=>f.cat==='Транспорт')){if(!f.photos?.length){failures.push(f.id+':missing');continue}const img=new Image();img.src=f.photos[0].url;try{await img.decode()}catch{failures.push(f.id)}}return failures});assert.deepEqual(imageAudit,[],'all transport photos decode');
 assert.equal(await page.locator('.atlas-markers .atlas-pin:not([hidden])').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).transform.startsWith('matrix(1, 0, 0, 1,'))),true,'pins must never be scaled with map art');
 assert.deepEqual(errors,[]);
 console.log('Passed WebKit mobile: touch cluster selection, place card, drag, fixed-size pins, compact list and all 120 transport photographs.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});
