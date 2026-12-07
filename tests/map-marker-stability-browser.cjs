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
 await page.route('**/assets/atlas-engine.js?*',r=>r.fulfill({contentType:'application/javascript',body:readFileSync(path.join(root,'assets/atlas-engine.js'),'utf8').replace(" const transparent="," root.__testMap=map; const transparent=")}));
 await page.goto(`http://127.0.0.1:${server.address().port}/#atlas`);
 await page.locator('.leaflet-marker-pane .atlas-pin').first().waitFor();
 assert.equal(await page.locator('.leaflet-marker-pane .atlas-pin.is-count').count(),0,'count bubbles must stay disabled');
 // Exercise the same engine with three permanent place buttons, including a count bubble.
 const stable=await page.evaluate(async()=>{
  const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;z-index:10000;background:#222';host.innerHTML='<div class="atlas-viewport" style="width:100%;height:100%"><div class="atlas-plane"></div><div class="atlas-markers"></div></div>';document.body.append(host);
  const viewport=host.firstElementChild,pins=[{key:'one',x:2000,y:2000},{key:'two',x:2040,y:2040},{key:'three',x:2041,y:2041}].map(p=>{p.el=document.createElement('button');p.el.className='atlas-pin';p.el.textContent=p.key;return p});
  const controller=ViceAtlas.create({viewport,plane:viewport.querySelector('.atlas-plane'),pins,camera:{x:2000,y:2000,scale:2},tile:()=>null,onOpen:()=>{},onCluster:()=>{}});
  await new Promise(r=>setTimeout(r,60));const pane=viewport.querySelector('.leaflet-marker-pane'),nodes=[...pane.children];let removed=0;const observer=new MutationObserver(records=>{for(const r of records)for(const n of r.removedNodes)if(nodes.includes(n))removed++});observer.observe(pane,{childList:true});
  controller.refresh();controller.refresh();controller.select('one');controller.fly({x:2001,y:2001,scale:2});await new Promise(r=>setTimeout(r,60));
  const result={removed,retained:nodes.every(n=>n.isConnected),nodes:nodes.length};
  const frames=[];let sampling=true;function capture(){const children=[...pane.children];frames.push({visible:children.filter(el=>getComputedStyle(el).visibility!=='hidden'&&getComputedStyle(el).display!=='none').length,zooming:!!viewport.querySelector('.leaflet-zoom-anim')})}function sample(){capture();if(sampling)requestAnimationFrame(sample)}__testMap.on('zoomanim',capture);requestAnimationFrame(sample);
  for(const factor of [1.4,1/1.4,1.4,1/1.4]){controller.zoom(factor);await new Promise(r=>setTimeout(r,350))}sampling=false;result.removed=removed;result.retained=nodes.every(n=>n.isConnected);observer.disconnect();result.frames=frames;result.hidden=!!pane.querySelector('.leaflet-zoom-hide');controller.destroy();host.remove();return result;
 });assert.equal(stable.nodes,3);assert.equal(stable.removed,0,'unchanged place marker layers must never be detached');assert(stable.retained,'stable layers keep their DOM nodes');assert(stable.frames.some(f=>f.zooming),'test must sample active zoom animation');assert(stable.frames.every(f=>f.visible>0),'markers must remain visible during zoom');assert(!stable.hidden);
 assert.deepEqual(errors,[]);console.log('Passed WebKit: markers stay visible during animated zoom; repeated refresh, selection and pan retain unchanged place marker DOM.');
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
