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
  if(width===390){
   const item=page.locator('.appearance-item').first();
   await item.locator('button[data-appearance-item]').click();
   await page.locator('#modal.vr-appearance-locations').waitFor({state:'visible'});
   const sheet=await page.locator('#modal').evaluate(d=>({height:d.getBoundingClientRect().height,rows:d.querySelectorAll('.appearance-place').length}));
   assert.equal(sheet.rows,1,'first tattoo is available in one salon');
   assert(sheet.height<height*.5,'one salon opens a compact sheet');
   await page.locator('#modal #close').click();
   await page.locator('#modal').waitFor({state:'hidden'});
   await page.locator('[data-appearance-zone-open]').click();
   await page.locator('#modal [data-appearance-zone]').first().click();
   await page.locator('#modal').waitFor({state:'hidden'});
   await item.locator('[data-appearance-photo]').click();
   await page.locator('#modal .ink-enlarged').waitFor({state:'visible'});
   await page.locator('#modal #close').click();
   await page.locator('#modal').waitFor({state:'hidden'});
   const old={category:['Часы','Оружие в мире'],secrets:null,salons:{},status:'Найдено',solo:null};
   await page.evaluate(p=>localStorage.setItem('vice-route:atlas-filter-selection-v1',JSON.stringify(p)),old);
   await page.locator('.appearance-map-button').click();
   await page.locator('.atlas-viewport').waitFor({state:'visible'});
   assert.deepEqual(await page.evaluate(()=>atlasSelectedCategories()),['Тату-салоны'],'temporary salon category');
   await page.evaluate(()=>setView('tattoos'));
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route:atlas-filter-selection-v1'))),old,'salon navigation does not overwrite prior filters');
   await page.evaluate(()=>setView('atlas'));
   assert.deepEqual(await page.evaluate(()=>atlasSelectedCategories()),old.category,'saved map categories restored');
   assert.equal(await page.evaluate(()=>findOnly),old.status,'saved map status restored');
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
