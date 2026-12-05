const {strict:assert}=require('node:assert');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{const pathname=decodeURIComponent(req.url.split('?')[0]);const file=path.join(root,pathname==='/'?'index.html':pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}try{res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.webp')?'image/webp':'application/octet-stream');res.end(readFileSync(file))}catch{res.writeHead(404).end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
 browser=await webkit.launch({headless:true});const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(`http://127.0.0.1:${server.address().port}/#atlas`);
 const salons=await page.evaluate(()=>Object.keys(window.VICE_TATTOOS.salons));
 for(const id of salons){
  await page.locator(`[data-atlas-select="find:${id}"]`).evaluate(el=>el.click());
  assert.equal(await page.locator('.atlas-card-host .tattoo-salon-card').count(),1,id+': map list opened generic photo-less card');
  const previews=page.locator('.atlas-card-host .salon-preview img');assert.equal(await previews.count(),6,id+': both hero previews');await previews.evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  for(const hero of ['jason','lucia']){
   await page.locator(`.atlas-card-host [data-gallery-hero="${hero}"]`).first().tap();
   await page.waitForFunction(({id,hero})=>document.querySelector('#modal').open&&document.querySelector('#dialog-title')?.textContent===window.GUIDE.finds.find(f=>f.id===id).name&&document.querySelector(`[data-tattoo-hero="${hero}"]`)?.classList.contains('selected'),{id,hero},{timeout:5000});
   const expected=await page.evaluate(({id,hero})=>{const d=window.VICE_TATTOOS;return d.items.filter(t=>t.salons.includes(d.salons[id])&&t.who.includes(hero)).length},{id,hero});
   assert.equal(await page.locator('#modal .tattoo-grid article').count(),expected,id+': '+hero+' incomplete gallery');
   await page.locator('#modal .tattoo-grid img').evaluateAll(imgs=>Promise.all(imgs.slice(0,8).map(i=>i.decode())));
   await page.locator('#close').tap();await page.locator('#modal').waitFor({state:'hidden'});
  }
  await page.locator('[data-atlas-close]').tap();
 }
 const failures=await page.evaluate(async()=>{const out=[];const rows=window.VICE_TATTOOS.items;for(let i=0;i<rows.length;i+=12)await Promise.all(rows.slice(i,i+12).map(async t=>{const image=new Image();image.src=t.image;try{await image.decode();if(image.naturalWidth<100)out.push(t.id)}catch{out.push(t.id)}}));return out});assert.deepEqual(failures,[],'tattoo photograph decoding');
 await page.locator('.nav[data-view="tattoos"]').evaluate(el=>el.click());assert.equal(await page.locator('.tattoo-salon-card').count(),11);assert.equal(await page.locator('.tattoo-salon-card .salon-preview img').count(),66);
 assert.deepEqual(errors,[]);console.log('Passed WebKit: all 11 salon map cards, 22 hero galleries, 66 salon previews and all 490 tattoo photographs.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});
