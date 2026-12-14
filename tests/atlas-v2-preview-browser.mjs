import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const base=process.env.VR_TEST_URL||'http://127.0.0.1:8765/';
const configurations=[
 {engine:chromium,name:'Desktop 1366',width:1366,height:768,mobile:false},
 {engine:chromium,name:'Desktop 1920',width:1920,height:1080,mobile:false},
 {engine:webkit,name:'Mobile 390',width:390,height:844,mobile:true},
 {engine:chromium,name:'Mobile 360',width:360,height:780,mobile:true},
 {engine:webkit,name:'Mobile 430',width:430,height:932,mobile:true},
 {engine:webkit,name:'Mobile 320',width:320,height:568,mobile:true}
];
for(const config of configurations){
 const browser=await config.engine.launch({headless:true,...(config.engine===chromium?{args:['--no-sandbox']}: {})});
 const page=await browser.newPage({viewport:{width:config.width,height:config.height},deviceScaleFactor:config.mobile?2:1,isMobile:config.mobile,hasTouch:config.mobile});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR '+config.name+': '+e.message)});
 try{
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(()=>{localStorage.setItem('vice-route-v1',JSON.stringify({items:{revolver:'done'},missions:{prologue:true},notes:{prologue:'Keep'},queue:[]}));});
  await page.goto(base+'#atlas',{waitUntil:'domcontentloaded'});
  await page.locator('.vr-atlas-bottom-bar').waitFor({state:'visible',timeout:45000});
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:45000});
  const filterSnapshot=()=>page.evaluate(()=>JSON.stringify({cats:[...document.querySelectorAll('#filters [data-atlas-category]')].map(e=>[e.dataset.atlasCategory,e.checked,e.indeterminate]),salons:[...document.querySelectorAll('#filters [data-atlas-salon]')].map(e=>[e.dataset.atlasSalon,e.checked]),status:document.querySelector('#filters [data-find-status].selected')?.dataset.findStatus}));
  const before=await filterSnapshot();
  const savedProgress=await page.evaluate(()=>localStorage.getItem('vice-route-v1'));
  assert(savedProgress,'existing saved progress is present');
  if(config.mobile){
   await page.locator('[data-vr-mobile-search]').click();await page.locator('#search').waitFor({state:'visible'});await page.locator('[data-vr-mobile-search]').click();
   await page.locator('[data-vr-mobile-filters]').click();await page.locator('#filters').waitFor({state:'visible'});await page.locator('[data-vr-filter-close]').click();
   await page.locator('.vr-map-fullscreen').click();
   assert(await page.locator('body.vr-atlas-full-mobile').count(),'fullscreen body');
   await page.locator('[data-vr-mobile-filters]').click();await page.locator('#filters').waitFor({state:'visible'});await page.locator('[data-vr-filter-close]').click();
   await page.locator('[data-vr-mobile-search]').click();await page.locator('#search').waitFor({state:'visible'});await page.locator('[data-vr-mobile-search]').click();
   await page.locator('.vr-map-fullscreen').click();
  }
  assert.equal(await page.locator('.vr-atlas-bottom-bar button:visible').count(),config.mobile?3:1,'three mobile controls and one desktop control');
  await page.locator('[data-vr-regions]').click();await page.locator('.vr-region-panel').waitFor({state:'visible'});
  assert(await page.locator('[data-vr-region-name]').count()>5,'region directory populated');
  await page.locator('.vr-region-search').fill('zz-no-region');assert.equal(await page.locator('[data-vr-region-name]:visible').count(),0);
  await page.locator('.vr-region-search').fill('');
  await page.locator('[data-vr-region-name]').filter({hasText:/\/ [1-9]\d*/}).first().click();await page.locator('.vr-region-progress').waitFor({state:'visible'});
  await page.locator('[data-vr-region-filter]').click();await page.locator('.vr-region-indicator').waitFor({state:'visible'});
  assert.equal(await filterSnapshot(),before,'region selection must not overwrite categories');
  await page.locator('[data-vr-region-clear]').click();
  assert.equal(await filterSnapshot(),before,'clearing region retains category preferences');
  const targets=await page.evaluate(()=>{
   const keys=new Set([...document.querySelectorAll('[data-atlas-select]')].map(e=>e.dataset.atlasSelect));
   const row=window.GUIDE.finds.find(o=>keys.has('find:'+o.id)&&o.catalogActive&&o.photos?.length&&!o.secretParent&&!o.randyStage&&!o.wymanStage&&!o.weaponShop&&!['Тату-салоны','Салоны красоты'].includes(o.cat));
   const entries=[...document.querySelectorAll('[data-atlas-select]')].filter(e=>e.dataset.atlasSelect.startsWith('stat:'));
   const stat=entries.find(e=>e.textContent.includes('Экспериментальный препарат'));
   const chain=entries.find(e=>e.textContent.includes('Президентские бункеры'));
   return [row&&'find:'+row.id,stat?.dataset.atlasSelect,chain?.dataset.atlasSelect].filter(Boolean)
  });
  assert.equal(targets.length,3,'fixtures exist');
  for(const key of targets){
   await page.locator('[data-atlas-select]').evaluateAll((nodes,key)=>nodes.find(n=>n.dataset.atlasSelect===key).click(),key);
   const host=page.locator('.atlas-card-host');await host.waitFor({state:'visible'});
   const footer=host.locator('.vr-atlas-unified-actions').first();await footer.waitFor({state:'visible'});
   const measured=await footer.evaluate(el=>{const box=el.getBoundingClientRect(),children=[...el.children].map(c=>c.getBoundingClientRect());return {width:box.width,children:children.map(r=>({w:r.width,h:r.height,y:r.y})),overflow:el.scrollWidth>el.clientWidth+2}});
   assert(!measured.overflow,'footer horizontal overflow');
   assert(measured.children.every(r=>Math.abs(r.h-40)<2),'equal heights');
   assert(measured.children.every(r=>Math.abs(r.y-measured.children[0].y)<2),'one action row');
   if(measured.children.length===1)assert(Math.abs(measured.width-measured.children[0].w)<2,'single action spans footer');
   if(config.mobile){
    assert(await host.locator('.vr-sheet-scroll').count(),'sheet scroll body');
    const beforeHeight=await host.evaluate(el=>el.getBoundingClientRect().height);
    const handle=host.locator('[data-vr-sheet]');await handle.evaluate(b=>{b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:999,clientY:100}));b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:999,clientY:50}));});
    // Real pointer input is exercised by the browser; this fallback uses a tap.
    if(!(await host.evaluate(el=>el.classList.contains('vr-sheet-expanded'))))await handle.tap();
    assert(await host.evaluate(el=>el.classList.contains('vr-sheet-expanded')),'sheet expands');
    const geom=await host.evaluate(el=>({height:el.getBoundingClientRect().height,map:el.closest('.atlas-shell').getBoundingClientRect().height,overflow:el.scrollWidth>el.clientWidth+2}));
    assert(geom.height>=beforeHeight-2&&geom.height<=geom.map+2&&!geom.overflow,'sheet constrained');
   }
   await host.locator('[data-atlas-close]').click();
   assert.equal(await filterSnapshot(),before,'opening card retains filters');
  }
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),'page horizontal overflow');
  assert.equal(await page.evaluate(()=>localStorage.getItem('vice-route-v1')),savedProgress,'map navigation must not mutate existing progress');
  assert.deepEqual(errors,[],'no page errors');
  console.log('PASS '+config.name+' region catalog, filters, cards and responsive actions');
 }finally{await page.close();await browser.close()}
}
