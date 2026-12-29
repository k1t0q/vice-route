import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const shots=process.env.VR_STUDIO_SHOTS;
try {
 for(const [name,width,height] of [['desktop',1920,930],['laptop',1440,900],['mobile',390,844],['small',320,568]]){
  const mobile=width<=760,page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'}),errors=[],heroMedia=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/assets/appearance/'))heroMedia.push(r.url())});
  await page.route('https://**/*',r=>r.abort());await page.goto(url+'/#tattoos',{waitUntil:'domcontentloaded'});await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  const studio=page.locator('.vr-studio'),items=studio.locator('.appearance-item');
  await items.first().waitFor();await page.waitForTimeout(200);
  const all=await items.count();assert(all>200);assert((await studio.locator('.vr-studio-count').innerText()).startsWith(String(all)));
  const saved=await page.evaluate(()=>localStorage.getItem('vice-route-v1'));
  const checkGeometry=async()=>{const q=await studio.evaluate(e=>{const sc=e.querySelector('.appearance-catalog-scroll'),r=e.getBoundingClientRect(),box=sc.getBoundingClientRect(),nav=e.querySelector('.appearance-tabs').getBoundingClientRect();return {width:r.width,scrollWidth:e.scrollWidth,height:box.height,top:box.top,bottom:box.bottom,nav:nav.bottom,viewport:innerHeight,documentWidth:document.documentElement.scrollWidth}});assert(q.scrollWidth<=q.width+2,JSON.stringify(q));assert(q.height>80,JSON.stringify(q));assert(q.documentWidth<=width+2,JSON.stringify(q));assert(q.bottom<=q.viewport+2,JSON.stringify(q))};
  await checkGeometry();assert.match(await items.first().innerText(),/Авторская/);
  if(shots&&['desktop','mobile'].includes(name))await page.screenshot({path:shots+'/'+name+'-tattoos.png'});
  const sort=studio.locator('[data-studio-sort]');await sort.selectOption('low');
  const prices=await items.locator('.appearance-meta strong').allTextContents();const pp=prices.filter(x=>x.startsWith('$')).map(x=>Number(x.replace(/[^0-9]/g,'')));assert.deepEqual(pp,[...pp].sort((a,b)=>a-b));
  await sort.selectOption('featured');const first=items.first(),key=await first.locator('[data-appearance-fav]').getAttribute('data-appearance-fav');
  await first.locator('[data-appearance-fav]').click();assert.equal(await first.locator('[data-appearance-fav]').getAttribute('aria-pressed'),'true');
  await studio.locator('[data-appearance-fav-filter]').click();assert.equal(await items.count(),1);assert.equal(await items.first().locator('[data-appearance-fav]').getAttribute('data-appearance-fav'),key);
  await studio.locator('[data-appearance-fav-filter]').click();await first.locator('[data-appearance-fav]').click();
  await first.locator('[data-appearance-item]').click();await page.locator('#modal.vr-appearance-locations').waitFor({state:'visible'});assert((await page.locator('#modal [data-appearance-locate]').count())>0);await page.locator('#modal').evaluate(d=>d.close());
  await studio.locator('[data-appearance-hero=lucia]').click();assert.equal(await studio.locator('[data-appearance-hero=lucia]').getAttribute('aria-pressed'),'true');
  await studio.locator('[data-style-section=hair]').click();assert((await items.count())>0);await checkGeometry();
  if(shots&&['desktop','mobile'].includes(name))await page.screenshot({path:shots+'/'+name+'-hair.png'});
  await studio.locator('[data-appearance-mode=salons]').click();assert((await studio.locator('[data-hair-salon]').count())>0);
  if(shots&&['desktop','mobile'].includes(name))await page.screenshot({path:shots+'/'+name+'-salons.png'});
  await studio.locator('[data-hair-salon]').first().click();await page.locator('#modal.vr-salon-dialog').waitFor({state:'visible'});assert((await page.locator('#modal .appearance-item').count())>0);await page.locator('#modal').evaluate(d=>d.close());
  await studio.locator('[data-style-section=unique]').click();await studio.locator('.vr-exploration-tile').first().waitFor();await checkGeometry();
  const total=await studio.locator('.vr-studio-count').innerText();assert.match(total,/вещ/);
  const tile=studio.locator('.vr-exploration-tile').first();
  assert((await tile.locator('.vr-start-copy').boundingBox()).width>width/(mobile?3:12),'clothing title has enough width');
  await tile.locator('.vr-start-copy').click();await page.locator('.vr-exploration-dialog').waitFor({state:'visible'});assert((await page.locator('.vr-exploration-dialog .vr-exploration-detail').count())>0);await page.locator('.vr-exploration-dialog .vr-catalog-close').click();await page.locator('.vr-exploration-dialog').waitFor({state:'hidden'});
  const suit=studio.locator('.vr-exploration-tile').filter({has:page.getByRole('heading',{name:/Красный костюм/})}).first();
  await suit.locator('.vr-start-copy').click();const detail=page.locator('.vr-studio-detail-dialog');await detail.waitFor({state:'visible'});
  const gallery=detail.locator('.vr-studio-detail-gallery'),slides=gallery.locator('.item-photo'),count=await slides.count();assert(count>1,'red suit has multiple actual photos');assert.equal(await gallery.locator('.item-photo:visible').count(),1);
  const counter=gallery.locator('.vr-studio-photo-count');assert.equal(await counter.innerText(),'1 / '+count);
  await counter.click();assert.equal(await counter.innerText(),'2 / '+count);assert.equal(await gallery.locator('.item-photo:visible').count(),1);assert.equal(await slides.nth(1).isVisible(),true);await counter.press('ArrowLeft');assert.equal(await counter.innerText(),'1 / '+count);
  if(mobile&&width===390){const box=await gallery.boundingBox(),cdp=await page.context().newCDPSession(page);const x=box.x+box.width*.72,y=box.y+box.height*.45;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*18,y}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();assert.equal(await counter.innerText(),'2 / '+count,'touch swipe advances gallery');await counter.press('ArrowLeft');
  }

  const g=await gallery.boundingBox(),w=await slides.first().boundingBox();assert(g&&w&&Math.abs(g.height-w.height)<3,'single-photo-height gallery');assert((await detail.locator('.vr-exploration-detail .bottom').count())===1,'progress and actions preserved');
  if(shots&&['desktop','mobile'].includes(name))await detail.screenshot({path:shots+'/'+name+'-suit-detail.png'});
  await detail.locator('.vr-catalog-close').click();await detail.waitFor({state:'hidden'});


  await studio.locator('[data-studio-clothing-hero=jason]').click();assert.equal(await studio.locator('[data-studio-clothing-hero=jason]').getAttribute('aria-pressed'),'true');
  await studio.locator('[data-studio-clothing-hero=all]').click();assert.equal(await studio.locator('.vr-studio-count').innerText(),total);
  if(shots&&['desktop','mobile'].includes(name))await page.screenshot({path:shots+'/'+name+'-clothes.png'});
  await studio.locator('[data-exploration-search]').fill('zzzz-test-none');assert.match(await studio.locator('.vr-studio-count').innerText(),/^0 /);await studio.locator('[data-exploration-search]').fill('');
  assert.equal(await studio.locator('.vr-studio-count').innerText(),total);
  await studio.locator('[data-style-section=tattoos]').click();await studio.locator('[data-appearance-mode=catalog]').click();
  const nav=page.locator('#mobile-menu');async function toggle(){if(mobile&&await nav.getAttribute('aria-expanded')!=='true')await nav.click();await page.locator('.vr-design-switch-'+(mobile?'mobile':'desktop')).click();if(mobile&&await nav.getAttribute('aria-expanded')==='true')await nav.click()}
  await toggle();assert.equal(await page.locator('.vr-studio').count(),0,'classic restored');assert((await page.locator('.appearance-item').count())>0);await toggle();assert.equal(await page.locator('.vr-studio').count(),1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('vice-route-v1')),saved);
  if(mobile)assert.equal(heroMedia.length,0,'no mobile hero media traffic');
  assert.deepEqual(errors,[]);await page.close();console.log('APPEARANCE_STUDIO_PASS',name);
 }
} finally {await browser.close()}
