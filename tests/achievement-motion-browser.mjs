import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const profile of [{name:'desktop',viewport:{width:1440,height:900}},{name:'mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1},{name:'reduced',viewport:{width:1440,height:900},reducedMotion:'reduce'}]){
  const {name,...opts}=profile,page=await browser.newPage({reducedMotion:'no-preference',...opts,serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.goto(url+'/#achievements',{waitUntil:'domcontentloaded'});await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  const card=page.locator('.vr-ach-flip').first(),front=card.locator('.vr-ach-front'),back=card.locator('.vr-ach-back');
  await card.scrollIntoViewIfNeeded();
  await card.evaluate(c=>{const el=c.querySelector('.vr-ach-inner'),original=el.animate.bind(el);c._motionCalls=[];el.animate=(frames,options)=>{c._motionCalls.push({frames,options});return original(frames,options)}});
  const saved=await page.evaluate(()=>localStorage.getItem('vice-route-v1'));
  await front.click();await page.waitForFunction(()=>document.querySelector('.vr-ach-flip').classList.contains('is-flipped'));
  assert.equal(await front.getAttribute('aria-expanded'),'true');assert.equal(await back.getAttribute('aria-hidden'),'false');
  let calls=await card.evaluate(c=>c._motionCalls);
  if(name==='reduced'){assert.equal(calls.length,0);assert.equal(await back.evaluate(e=>getComputedStyle(e).transform),'none');}
  else{
   assert.equal(calls.length,1,'no separate animation at midpoint');
   assert.deepEqual(calls[0].frames.map(x=>x.transform),['rotateY(0deg)','rotateY(180deg)']);
   assert.equal(calls[0].options.duration,380);
   assert.equal(await back.evaluate(e=>getComputedStyle(e).backfaceVisibility),'hidden');
  }
  assert.equal(await back.evaluate(e=>getComputedStyle(e).visibility),'visible');
  await back.press('Escape');await page.waitForFunction(()=>!document.querySelector('.vr-ach-flip').classList.contains('is-flipped'));
  calls=await card.evaluate(c=>c._motionCalls);
  if(name!=='reduced'){assert.equal(calls.length,2,'one animation per direction');assert.deepEqual(calls[1].frames.map(x=>x.transform),['rotateY(180deg)','rotateY(0deg)']);}
  assert.equal(await front.getAttribute('aria-expanded'),'false');assert.equal(await back.getAttribute('aria-hidden'),'true');
  assert.equal(await card.evaluate(c=>c.classList.contains('vr-ach-turning')),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('vice-route-v1')),saved);
  if(name==='desktop'){
   await page.locator('.vr-design-switch-desktop').click();
   assert.equal(await page.evaluate(()=>document.body.dataset.vrDesign||''),'');
   await front.click();await page.waitForFunction(()=>document.querySelector('.vr-ach-flip').classList.contains('is-flipped'));assert.equal(await back.evaluate(e=>getComputedStyle(e).transform),'none','classic view retains its original mechanics');
  }
  assert.deepEqual(errors,[]);await page.close();console.log('ACHIEVEMENT_MOTION_PASS',name);
 }
}finally{await browser.close()}
