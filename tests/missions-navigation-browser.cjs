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

 await page.route('https://**/*',r=>r.abort());
 await page.addInitScript(()=>{if(!localStorage.getItem('vice-route-v1'))localStorage.setItem('vice-route-v1',JSON.stringify({items:{rum:'done'},missions:{prologue:true}}))});
 await page.goto(`http://127.0.0.1:${server.address().port}/#missions`);
 assert(await page.locator('#chapters').isVisible());assert(await page.locator('[data-type="Сюжет"]').isVisible());
 assert(await page.locator('[data-card-mission]').count()>0);
 await page.locator('#mission-status').selectOption('Все');assert(await page.locator('[data-mission="prologue"]').isChecked(),'saved mission completion survives');
 await page.locator('[data-type="Побочное"]').tap();assert(await page.locator('[data-card-mission]').count()>0,'side missions restored');
 assert.equal(await page.locator('[data-mission-group="story"]').count(),0,'side tab has character groups only');
 const sideIds=await page.locator('[data-mission-group="side"] [data-card-mission]').evaluateAll(els=>els.map(e=>e.dataset.cardMission));assert(sideIds.length>0);
 await page.locator('[data-type="Все"]').tap();assert(await page.locator('[data-mission-group="story"]').count()>0);assert(await page.locator('[data-mission-group="side"]').count()>0);
 const combinedSide=await page.locator('[data-mission-group="side"] [data-card-mission]').evaluateAll(els=>els.map(e=>e.dataset.cardMission));assert.deepEqual(combinedSide,sideIds,'combined view retains side chain grouping and order');
 const combinedIds=await page.locator('[data-card-mission]').evaluateAll(els=>els.map(e=>e.dataset.cardMission));assert.equal(new Set(combinedIds).size,combinedIds.length,'combined list has no duplicate missions');
 await page.locator('[data-type="Побочное"]').tap();
 await page.locator('[data-card-mission] h3 [data-open]').first().tap();assert(await page.locator('#modal').isVisible());await page.locator('#close').tap();
 await page.locator('[data-type="Сюжет"]').tap();await page.locator('#mission-chapter').selectOption('1');
 const ids=await page.locator('[data-card-mission]').evaluateAll(els=>els.map(e=>e.dataset.cardMission));assert(ids.length>0);assert(await page.evaluate(ids=>ids.every(id=>GUIDE.missions.find(m=>m.id===id).ch===1),ids));
 await page.locator('#mobile-menu').tap();assert(await page.locator('nav [data-view="missions"]').isVisible());await page.locator('nav [data-view="atlas"]').tap();
 assert.equal(await page.locator('[data-atlas-select^="mission:"]').count(),0,'missions remain excluded from map');
 await page.locator('#mobile-menu').tap();await page.locator('nav [data-view="missions"]').tap();assert(page.url().endsWith('#missions'));await page.reload();assert(await page.locator('[data-type="Сюжет"]').isVisible());
 assert.deepEqual(errors,[]);console.log('Passed WebKit: visible mission navigation, main/side lists, chapter filters, details, saved completion, direct links and map exclusion.');
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
