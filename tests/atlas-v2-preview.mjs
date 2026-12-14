import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base='http://127.0.0.1:8765/#atlas';
for(const [engine,browserType,dimensions] of [['Chromium',chromium,[[1366,768],[1920,1080],[390,844]]],['WebKit',webkit,[[360,800],[430,932]]]]){
 const browser=await browserType.launch(engine==='Chromium'?{args:['--no-sandbox']}:{});try{
 for(const [width,height] of dimensions){
  const mobile=width<=760,page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.goto(base);await page.locator('.vr-atlas-bottom-bar').waitFor({timeout:40000});
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:45000});
  if(mobile){
   const buttons=await page.locator('.vr-atlas-bottom-bar button:visible').evaluateAll(nodes=>nodes.map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})));assert.equal(buttons.length,5);assert(buttons.every(b=>b.w>=44&&b.h>=48&&Math.abs(b.w-buttons[0].w)<=1),'mobile navigation equal touch targets');
   await page.locator('[data-vr-mobile-filters]').click();
  }
  await page.locator('.vr-filter-head').waitFor({state:'visible'});await page.screenshot({path:'atlas-v2-filter-'+engine+'-'+width+'.png'});
  assert.match(await page.locator('.vr-filter-pin-count').textContent(),/На карте\s+\d/);
  assert.equal(await page.locator('[data-atlas-categories-all]').count(),0,'duplicate master checkbox removed');
  assert.equal(await page.locator('.vr-filter-quick button').first().evaluate(n=>getComputedStyle(n).borderTopLeftRadius),'8px');
  assert.equal(await page.locator('.atlas-filter-group-head .atlas-filter-symbol svg').first().evaluate(n=>getComputedStyle(n).transform),'none','category icon stays upright');
  const check=page.locator('[data-atlas-category="Медитации"]');
  const group=page.locator('[data-atlas-group-toggle="secrets"]');
  if(await group.getAttribute('aria-expanded')!=='true')await group.click();
  await check.evaluate(n=>{n.checked=false;n.dispatchEvent(new Event('change',{bubbles:true}))});
  assert.equal(await check.isChecked(),false);
  await page.locator('[data-vr-filter-all]').click();assert.equal(await check.isChecked(),true);
  await page.locator('[data-vr-filter-restore]').click();assert.equal(await check.isChecked(),false);
  await page.locator('[data-vr-filter-all]').click();
  await group.scrollIntoViewIfNeeded();
  const bounds=await group.boundingBox();assert(bounds,'group hold target visible');
  const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
  if(mobile){
   await group.evaluate((n,{x,y})=>{const event=new Event('touchstart',{bubbles:true,cancelable:true});Object.defineProperty(event,'touches',{value:[{identifier:1,clientX:x,clientY:y,target:n}]});n.dispatchEvent(event)},{x,y});
  }else{await page.mouse.move(x,y);await page.mouse.down()}
  try{
   await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('vice-route:atlas-filter-selection-v1'));return Array.isArray(s.category)&&s.category.includes('Медитации')&&!s.category.includes('Часы')},{},{timeout:5000,polling:100});
  }catch(error){console.error(engine+' '+width+' hold snapshot:',await page.evaluate(()=>localStorage.getItem('vice-route:atlas-filter-selection-v1')));throw error}
  finally{
   if(mobile){await page.evaluate(()=>document.dispatchEvent(new Event('touchend',{bubbles:true})))}else{await page.mouse.up()}
  }
  const selected=await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route:atlas-filter-selection-v1')).category);
  assert(Array.isArray(selected)&&selected.includes('Медитации')&&!selected.includes('Часы'),'hold isolates the group');
  await page.locator('[data-vr-filter-restore]').click();
  if(mobile)await page.locator('[data-vr-filter-close]').click();
  const original=await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route:atlas-filter-selection-v1')));
  await page.locator('[data-vr-regions]').click();await page.locator('.vr-region-panel').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>window.VICE_ATLAS_TERRITORIES.filter(a=>a.level===0).length),5);assert.equal(await page.evaluate(()=>window.VICE_ATLAS_DISTRICTS.length),10);await page.locator('[data-vr-region-name="Vice-Dale County"]').click();assert(await page.locator('.vr-region-progress').isVisible());assert(await page.locator('[data-vr-region-name="Vice City"]').isVisible());await page.locator('[data-vr-region-name="Vice City"]').click();await page.locator('[data-vr-region-labels]').check();await page.screenshot({path:'atlas-v2-territory-'+engine+'-'+width+'.png'});
  await page.locator('[data-vr-region-fit]').click();
  await page.locator('[data-vr-nearby]').click();await page.locator('[data-vr-near-confirm]').waitFor({state:'visible'});
  await page.locator('[data-vr-near-confirm]').click();
  assert(await page.locator('.vr-near-panel').isVisible());await page.screenshot({path:'atlas-v2-near-'+engine+'-'+width+'.png'});
  assert(await page.evaluate(()=>{const p=JSON.parse(localStorage.getItem('vice-route:player-point-v1'));return Number.isFinite(p.x)&&Number.isFinite(p.y)}));
  await page.locator('[data-vr-near-pref="radius"]').selectOption('2000');
  await page.locator('[data-vr-near-pref="limit"]').selectOption('5');
  assert(await page.locator('[data-vr-near-key]').count()<=5);
  await page.locator('[data-vr-near-close]').click();
  await page.locator('.atlas-results [data-atlas-select^="find:"]').first().evaluate(n=>n.click());
  const card=page.locator('.atlas-card-host');await card.waitFor({state:'visible'});
  assert.equal(await card.locator('[data-atlas-recenter]').count(),0);
  const box=await card.boundingBox(),map=await page.locator('.atlas-shell').boundingBox();
  assert(box.x>=map.x-2&&box.x+box.width<=map.x+map.width+2&&box.y>=map.y-2&&box.y+box.height<=map.y+map.height+2,'card fits the map: '+JSON.stringify({engine,width,height,box,map}));
  if(mobile){assert(await card.locator('.vr-sheet-scroll').isVisible());await card.locator('[data-vr-sheet]').dispatchEvent('pointerdown',{pointerId:2,clientY:100,button:0});await card.locator('[data-vr-sheet]').dispatchEvent('pointerup',{pointerId:2,clientY:40,button:0});assert(await card.evaluate(n=>n.classList.contains('vr-sheet-expanded')))}
  await card.locator('[data-atlas-close]').click();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route:atlas-filter-selection-v1'))),original,'viewing areas and nearby places must not change filters');
  await page.reload();await page.locator('.vr-atlas-bottom-bar').waitFor();await page.locator('[data-vr-nearby]').click();assert(await page.locator('[data-vr-near-clear]').isVisible(),'manual position survives reload');
  await page.locator('[data-vr-near-clear]').click();await page.locator('[data-vr-near-close]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'no horizontal overflow');
  assert.deepEqual(errors,[]);await page.screenshot({path:'atlas-v2-'+engine+'-'+width+'.png'});console.log('PASS '+engine+' '+width+'x'+height);await page.close();
 }
 }finally{await browser.close()}
}
