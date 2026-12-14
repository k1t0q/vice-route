import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--no-sandbox']});
const base='http://127.0.0.1:8765/';
try{
 for(const width of [390,1366]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:width<760,hasTouch:width<760});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(()=>{if(!localStorage.getItem('vice-route-v1'))localStorage.setItem('vice-route-v1',JSON.stringify({items:{rum:'done'},missions:{prologue:true,'stage:side178:trans-1':true}}))});
  await page.goto(base+'#missions');
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.locator('[data-type="Побочное"]').click();
  await page.locator('[data-open="side178"]').first().evaluate(el=>el.click());
  const list=page.locator('.wyman-checklist');
  await list.waitFor();
  assert.equal(await list.locator('.wyman-row').count(),5);
  assert.equal(await list.locator('.wyman-wreck').count(),15);
  assert.equal(await list.locator('button[data-map^="find:wyman-wreck-"]').count(),15);
  assert.equal(await list.locator('button[data-map^="find:catalog-standout-vehicle-"]').count(),5);
  assert(await list.locator('[data-stage="stage:side178:trans-1"]').isChecked());
  const photos=await list.locator('.wyman-row>img').evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{img.loading='eager';await img.decode();return img.naturalWidth>0})));
  assert(photos.every(Boolean));
  assert.equal(await list.locator('details[open]').count(),0);
  assert(await list.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Wyman checklist overflows on '+width);
  await list.locator('[data-stage="stage:side178:trans-collect"]').check();
  assert.equal(await list.locator('progress').getAttribute('value'),'1');
  await list.locator('[data-map="find:wyman-wreck-trans-2"]').click();
  await page.locator('.atlas-card-host [data-stage="stage:side178:trans-2"]').waitFor();
  assert(await page.locator('[data-atlas-pin="find:wyman-wreck-trans-2"]').count());
  await page.locator('.atlas-card-host [data-stage="stage:side178:trans-2"]').check();
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1')));
  assert.equal(state.missions['stage:side178:trans-2'],true);
  assert.equal(state.missions['stage:side178:trans-collect'],true);
  assert.equal(state.missions.prologue,true);
  assert.equal(state.items.rum,'done');
  await page.goto(base+'#missions');
  await page.locator('#vr-startup').waitFor({state:'hidden'});
  await page.locator('[data-type="Побочное"]').click();
  await page.locator('[data-open="side178"]').first().evaluate(el=>el.click());
  assert(await page.locator('.wyman-checklist [data-stage="stage:side178:trans-2"]').isChecked());
  assert.deepEqual(errors,[]);
  console.log('Passed Wyman checklist at width '+width+': 5 photos, 15 map links, legacy stages, restoration and map sync.');
  await page.close();
 }
}finally{await browser.close()}