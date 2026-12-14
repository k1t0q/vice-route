import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--no-sandbox']});
const base='http://127.0.0.1:8765/';
try{
 for(const [width,height] of [[320,568],[390,844],[430,932],[1366,768],[1920,1080]]){
  const mobile=width<=760,page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(()=>{if(!localStorage.getItem('vice-route-v1'))localStorage.setItem('vice-route-v1',JSON.stringify({items:{rum:'done'},missions:{prologue:true},queue:[]}))});
  await page.goto(base+'#missions');await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.locator('#mission-status').selectOption('Все');assert(await page.locator('[data-mission="prologue"]').isChecked());
  await page.locator('[data-mission-layout="list"]').click();assert(await page.locator('body.mission-list-view').count());
  assert.equal(await page.locator('.tracker-card .tracker-thumb').first().isVisible(),false);
  await page.locator('[data-mission-layout="cards"]').click();
  assert(await page.locator('.tracker-card').first().isVisible(),'mission cards remain visible');
  assert.equal(await page.locator('.tracker-card .tracker-thumb:visible').count(),0,'mission cards have no photo thumbnails');
  if(mobile)await page.locator('#mobile-menu').click();
  await page.locator('#vr-global-open').click();await page.locator('#vr-global-query').fill('Пролог');
  await page.locator('[data-vr-global-result="mission:prologue"]').waitFor();
  await page.locator('#vr-global-dialog [data-vr-bookmark="mission:prologue"]').click();
  await page.locator('[data-vr-global-mode="saved"]').click();
  assert(await page.locator('[data-vr-global-result="mission:prologue"]').isVisible());
  await page.locator('[data-vr-global-close]').click();
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden'});
  assert(await page.locator('[data-mission="prologue"]').isChecked());
  assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1')).queue.includes('mission:prologue')));
  if(width>=1101){assert.equal(await page.locator('#vr-sidebar-toggle').count(),0,'removed sidebar toggle returned');assert(await page.locator('#main-nav').isVisible())}
  for(const view of ['secrets','achievements','news']){
   await page.goto(base+'#'+view);await page.locator('#vr-startup').waitFor({state:'hidden'});
   assert(await page.locator('#mission-top').isVisible(),view+' heading');
   if(view==='achievements')await page.locator('#achievement-status').selectOption('max');
   if(view==='news')await page.locator('[data-news-tab="game"]').click();
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
   assert(!overflow,view+' horizontal overflow at '+width);
  }
  // Both map themes and retained filters across navigation.
  await page.goto(base+'#atlas');await page.locator('.atlas-shell').waitFor();
  await page.locator('[data-atlas-tools-toggle]').click();
  const theme=page.locator('[data-atlas-theme]');
  const wasDark=await theme.getAttribute('aria-pressed');
  await theme.evaluate(el=>el.click());
  assert.notEqual(await theme.getAttribute('aria-pressed'),wasDark,'map theme did not switch');
  assert.equal(await page.locator('.atlas-shell').evaluate(el=>el.classList.contains('atlas-night')),wasDark!=='true');
  await theme.evaluate(el=>el.click());
  assert.equal(await theme.getAttribute('aria-pressed'),wasDark,'map theme did not restore');
  await page.goto(base+'#missions');
  assert.equal(await page.locator('#mission-status').inputValue(),'Все','mission filter lost after navigation');
  assert(await page.locator('[data-mission="prologue"]').isChecked(),'mission progress lost after navigation');
  await page.goto(base+'#achievements');
  assert.equal(await page.locator('#achievement-status').inputValue(),'max','achievement filter lost after navigation');
  if(width===1920){const result=await page.evaluate(async()=>{const paths=[...new Set([...window.VICE_TATTOOS.items.map(x=>x.image),...window.VICE_BEAUTY.items.filter(x=>x.part==='hair').map(x=>x.image)])];const failures=[];for(let i=0;i<paths.length;i+=12)await Promise.all(paths.slice(i,i+12).map(async src=>{const img=new Image();img.src=src;try{await img.decode();if(img.naturalWidth<1||img.naturalHeight<1)failures.push(src)}catch{failures.push(src)}}));return {checked:paths.length,failures}});assert.deepEqual(result.failures,[]);console.log('Decoded local appearance photos:',result.checked)}
  assert.deepEqual(errors,[]);console.log('PASS V2 interface '+width+'x'+height);await page.close()
 }
}finally{await browser.close()}
