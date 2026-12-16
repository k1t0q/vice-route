import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--no-sandbox']});
try{
 for(const [width,height] of [[390,844],[430,932],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  const media=[];page.on('request',r=>{if(r.url().includes('/assets/appearance/'))media.push(r.url())});
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
  await page.goto('http://127.0.0.1:8765/#tattoos');
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.waitForSelector('.appearance-mobile-list');
  // Header branding stays intact when the floating experiment is switched off.
  const header=page.locator('body>aside'),menu=page.locator('#mobile-menu');
  assert.equal(await page.locator('html').getAttribute('data-vr-header-mode'),'floating');
  const floating=await header.boundingBox();
  assert(floating.x>=8&&floating.x+floating.width<=width-8,'floating header margins');
  await menu.click();
  await page.locator('#main-nav').waitFor({state:'visible'});
  assert.equal(await menu.getAttribute('aria-expanded'),'true');
  await menu.click();
  assert.equal(await menu.getAttribute('aria-expanded'),'false');
  await page.locator('html').evaluate(n=>n.dataset.vrHeaderMode='fixed');
  const fixed=await header.boundingBox();
  assert(fixed.width>floating.width,'fixed fallback restores full-width header');
  assert.equal(await header.evaluate(n=>getComputedStyle(n,'::after').backgroundImage.includes('linear-gradient')),true,'brand gradient retained');
  await page.locator('html').evaluate(n=>n.dataset.vrHeaderMode='floating');
  console.log('PASS branded header and independent rollback '+width+'x'+height);

  assert.equal(await page.locator('.appearance-stage, .appearance-workspace video').count(),0,'no hero media DOM');
  assert.equal(await page.locator('.appearance-mobile-heroes button').count(),2);
  for(const hero of ['lucia','jason']){
   await page.locator('.appearance-mobile-heroes [data-appearance-hero="'+hero+'"]').click();
   assert.equal(await page.locator('.appearance-mobile-heroes [data-appearance-hero="'+hero+'"]').getAttribute('aria-pressed'),'true');
   assert(await page.locator('.appearance-mobile-list .appearance-item').count()>0,'catalog available');
   const q=await page.evaluate(()=>{const w=document.querySelector('.appearance-mobile-list'),p=w.querySelector('.appearance-catalog'),t=w.querySelector('.appearance-tabs'),g=p.querySelector('.appearance-grid');return {top:p.getBoundingClientRect().top,bottom:p.getBoundingClientRect().bottom,nav:t.getBoundingClientRect().bottom,workspace:w.getBoundingClientRect().bottom,cols:getComputedStyle(g).gridTemplateColumns}});
   assert(Math.abs(q.top-q.nav)<3,'catalog immediately below hero selector');
   assert(Math.abs(q.bottom-q.workspace)<3,'catalog fills remaining viewport');
   assert.equal(q.cols.split(' ').length,2,'two columns');
  }
  assert.equal(media.length,0,'no hero media network requests on mobile');
  // Run independently of the older map and modal assertions.
  await page.locator('[data-appearance-mode="salons"]').click();
  await page.locator('#content [data-tattoo-salon]').first().click();
  const heroSheet=page.locator('#modal.vr-salon-dialog');
  await heroSheet.waitFor({state:'visible'});
  const switcher=heroSheet.locator('.vr-salon-heroes');
  async function checkHeroGeometry(){
   const b=await switcher.evaluate(n=>{const r=n.getBoundingClientRect(),[a,b]=[...n.querySelectorAll('button')].map(b=>b.getBoundingClientRect());return {width:r.width,aw:a.width,bw:b.width,ay:a.top,by:b.top,ah:a.height,bh:b.height,ar:a.right,bl:b.left}});
   assert(Math.abs(b.aw-b.bw)<1,'equal width hero segments');
   assert(Math.abs(b.ay-b.by)<1,'hero segments on same row');
   assert.equal(b.ah,40);assert.equal(b.bh,40);
   assert(b.bl>=b.ar&&b.aw+b.bw>=b.width-15,'segments fill switcher');
  }
  await checkHeroGeometry();
  await switcher.evaluate(n=>n.dataset.testIdentity='original');
  await switcher.locator('[data-tattoo-hero="lucia"]').click();
  assert.equal(await switcher.getAttribute('data-hero'),'lucia');
  assert.equal(await switcher.getAttribute('data-test-identity'),'original','switcher is not rebuilt on hero change');
  await checkHeroGeometry();
  await switcher.locator('[data-tattoo-hero="jason"]').click();
  if(await heroSheet.locator('[data-vr-salon-zone-open]').count()){
   await heroSheet.locator('[data-vr-salon-zone-open]').tap();
   await page.locator('.vr-salon-zone-dialog [data-vr-salon-zone-value]').nth(1).tap();
   await page.locator('.vr-salon-zone-dialog').waitFor({state:'hidden'});
   assert(await heroSheet.isVisible(),'zone selection leaves salon open');
   const focus=await page.evaluate(()=>{const n=document.activeElement;return {tag:n.tagName,id:n.id,outline:getComputedStyle(n).outlineStyle,width:getComputedStyle(n).outlineWidth}});
   assert(focus.outline==='none'||focus.width==='0px','zone selection does not show native focus outline');
   await heroSheet.locator('[data-vr-salon-zone-open]').tap();
   const zoneSheet=page.locator('.vr-salon-zone-dialog');
   await zoneSheet.waitFor({state:'visible'});
   await page.waitForTimeout(250);
   const zGrip=await zoneSheet.locator('.vr-appearance-grip').boundingBox();
   const cdp=await page.context().newCDPSession(page);
   const swipe=async(x,y,dy)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=6;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+dy*i/6}]});await page.waitForTimeout(16)}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   };
   await swipe(zGrip.x+zGrip.width/2,zGrip.y+zGrip.height/2,100);
   await zoneSheet.waitFor({state:'hidden'});
   assert(await heroSheet.isVisible(),'swiping zone picker does not close parent salon');
   await cdp.detach();
  }
  await page.waitForTimeout(400);
  const grip=await heroSheet.locator('.vr-appearance-grip').boundingBox();
  const cdp=await page.context().newCDPSession(page);
  const x=grip.x+grip.width/2,y=grip.y+grip.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=6;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+100*i/6}]});await page.waitForTimeout(16)}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await heroSheet.waitFor({state:'hidden'});
  await cdp.detach();
  console.log('PASS salon focus and real touch swipe '+width+'x'+height);
  await page.locator('[data-appearance-mode="catalog"]').click();
  console.log('PASS horizontal salon hero geometry '+width+'x'+height);

  if(width===390){
   const item=page.locator('.appearance-item').first();
   await item.locator('button[data-appearance-item]').click();
   await page.locator('#modal.vr-appearance-locations').waitFor({state:'visible'});
   const sheet=await page.locator('#modal').evaluate(d=>({height:d.getBoundingClientRect().height,rows:d.querySelectorAll('.appearance-place').length}));
   assert.equal(sheet.rows,1,'first tattoo is available in one salon');
   assert(sheet.height<height*.5,'one salon opens a compact sheet');
   const geometry=await page.locator('#modal').evaluate(d=>{const c=d.querySelector('#close'),r=c.getBoundingClientRect(),box=d.getBoundingClientRect(),g=getComputedStyle(d,'::before');return {width:r.width,height:r.height,top:r.top-box.top,right:box.right-r.right,radius:getComputedStyle(c).borderRadius,grip:g.width,gripTop:g.top}});
   assert.equal(geometry.width,36);assert.equal(geometry.height,36);assert.equal(geometry.radius,'50%');assert.equal(geometry.grip,'38px');assert.equal(geometry.gripTop,'9.5px');
   assert(Math.abs(geometry.top-12)<=1&&Math.abs(geometry.right-12)<=1,'map close offsets');
   const ordered=await page.evaluate(()=>{const root=document.createElement('div');root.innerHTML='<div class="vr-canonical-find"><div class="secret-route-row"><label class="check"><input type="checkbox" data-item="test">Example</label><button data-map="find:test">К метке</button></div><p>Info</p><figure>Photo</figure></div>';window.VRStyleChecklist(root);const step=root.firstElementChild;return [...step.children].map(n=>n.className||n.tagName)});
   assert.deepEqual(ordered,['secret-route-row vr-step-normalized','P','FIGURE','vr-step-actions'],'actions below information and photo');
   await page.locator('#modal #close').click();
   await page.locator('#modal').waitFor({state:'hidden'});
   await page.locator('[data-appearance-zone-open]').click();
   await page.locator('#modal [data-appearance-zone]').first().click();
   await page.locator('#modal').waitFor({state:'hidden'});
   await item.locator('[data-appearance-photo]').click();
   await page.locator('#modal .ink-enlarged').waitFor({state:'visible'});
   await page.locator('#modal #close').click();
   await page.locator('#modal').waitFor({state:'hidden'});
   await page.locator('[data-appearance-mode="salons"]').click();
   await page.locator('#content [data-tattoo-salon]').first().click();
   const salon=page.locator('#modal.vr-salon-dialog');
   await salon.waitFor({state:'visible'});
   assert(await salon.locator('.vr-salon-grid .appearance-item').count()>0,'salon uses shared catalog cards');
   assert.equal(await salon.locator('.vr-salon-grid').evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length),2,'salon mobile two columns');
   const favorite=salon.locator('[data-vr-salon-fav]').first(),key=await favorite.getAttribute('data-vr-salon-fav');
   await favorite.click();
   assert.equal(await favorite.getAttribute('aria-pressed'),'true');
   assert((await page.evaluate(()=>JSON.parse(localStorage.getItem('vr-appearance-favorites')||'[]'))).includes(key),'shared favorite storage');
   await salon.locator('[data-vr-salon-fav-filter]').click();
   assert.equal(await salon.locator('.appearance-item').count(),1,'favorites-only filters salon');
   await salon.locator('[data-vr-salon-fav-filter]').click();
   const search=salon.locator('[data-vr-salon-search]');
   await search.fill('zzzz-unmatched');
   assert.equal(await salon.locator('.appearance-item').count(),0,'search filters without rebuilding header');
   await search.fill('');
   if(await salon.locator('[data-vr-salon-zone-open]').count()){
    await salon.locator('[data-vr-salon-zone-open]').click();
    await page.locator('.vr-salon-zone-dialog [data-vr-salon-zone-value]').first().click();
    await page.locator('.vr-salon-zone-dialog').waitFor({state:'hidden'});
   }
   const photo=salon.locator('[data-vr-salon-photo]').first();
   await photo.locator('img').evaluate(img=>img.decode());
   await photo.click();
   await page.locator('.vr-sheet-photo-dialog').waitFor({state:'visible'});
   await page.locator('.vr-sheet-photo-close').click();
   assert(await salon.isVisible(),'closing map-style photo returns to salon');
   await salon.locator('#close').click();
   await salon.waitFor({state:'hidden'});
   await page.locator('[data-appearance-mode="catalog"]').click();
   await page.locator('[data-appearance-fav-filter]').click();
   assert.equal(await page.locator('#content [data-appearance-fav]').first().getAttribute('data-appearance-fav'),key,'same favorite in general catalog');
   await page.locator('#content [data-appearance-fav]').first().click();
   await page.locator('[data-appearance-fav-filter]').click();
   await page.locator('[data-style-section="hair"]').click();
   await page.locator('[data-appearance-mode="salons"]').click();
   await page.locator('#content [data-hair-salon]').first().click();
   await salon.waitFor({state:'visible'});
   assert(await salon.locator('.appearance-item').count()>0,'hair salon uses same cards');
   await salon.locator('#close').click();
   await salon.waitFor({state:'hidden'});
   await page.locator('[data-style-section="tattoos"]').click();
   await page.locator('[data-appearance-mode="catalog"]').click();
   console.log('PASS unified tattoo and hair salons, photo viewer and shared favorites');
   const old={category:['Часы','Оружие в мире'],secrets:null,salons:{},status:'Найдено',solo:null};
   await page.evaluate(p=>localStorage.setItem('vice-route:atlas-filter-selection-v1',JSON.stringify(p)),old);
   await page.locator('.appearance-map-button').click();
   await page.locator('.atlas-viewport').waitFor({state:'visible'});
   const selected=()=>page.locator('#filters input[data-atlas-category]:checked').evaluateAll(ns=>ns.map(n=>n.dataset.atlasCategory));
   assert.deepEqual(await selected(),['Тату-салоны'],'temporary salon category');
   await page.locator('button[data-view="tattoos"]').first().evaluate(n=>n.click());
   await page.locator('.appearance-mobile-list').waitFor({state:'visible'});
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route:atlas-filter-selection-v1'))),old,'salon navigation does not overwrite prior filters');
   await page.locator('button[data-view="atlas"]').first().evaluate(n=>n.click());
   await page.locator('.atlas-viewport').waitFor({state:'visible'});
   assert.deepEqual((await selected()).sort(),[...old.category].sort(),'saved map categories restored');
   assert.equal(await page.locator('#filters [data-find-status="Найдено"]').getAttribute('aria-pressed'),'true','saved map status restored');
   console.log('PASS compact salon sheet, photo, zone picker and preserved map filters');
  }
  console.log('PASS mobile catalog '+width+'x'+height);await page.close();
 }

 for(const [width,height] of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
  await page.goto('http://127.0.0.1:8765/#atlas/find/revolver');
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.locator('.atlas-card-host').waitFor({state:'visible'});
  const box=await page.evaluate(()=>{const card=document.querySelector('.atlas-card-host').getBoundingClientRect(),map=document.querySelector('.atlas-viewport').getBoundingClientRect();return {top:card.top,bottom:card.bottom,height:card.height,mapTop:map.top,mapBottom:map.bottom,mapHeight:map.height}});
  assert(box.top>=box.mapTop-2,'map card stays inside map');
  assert(box.bottom<=box.mapBottom+2,'map card bottom stays inside map');
  assert(box.height<=box.mapHeight*.56+4,'map remains visible above card');
  await page.locator('[data-atlas-close]').click();
  const toggle=page.locator('[data-atlas-tools-toggle]');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await page.locator('[data-atlas-zoom="1"]').click();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true','zoom keeps tools available');
  await page.locator('.atlas-viewport').dispatchEvent('pointerdown');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator('#atlas-tools-panel').isVisible(),false,'closed tools do not cover map');
  console.log('PASS mobile map card '+width+'x'+height);await page.close();
 }
}finally{await browser.close()}
