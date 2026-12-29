import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765';
const sections=['home','atlas','missions','tattoos','secrets','achievements','underworld','news'];
const browser=await chromium.launch({...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const screenDir=process.env.VR_DESIGN_SCREENSHOT_DIR;if(screenDir)fs.mkdirSync(screenDir,{recursive:true});
try{
 for(const profile of [{name:'desktop',viewport:{width:1440,height:900}},{name:'mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}]){
  const {name,...opts}=profile,page=await browser.newPage({...opts,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  const design=()=>page.evaluate(()=>document.body.dataset.vrDesign||'');
  const storage=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-design-v1')||'{}'));
  const progress=()=>page.evaluate(()=>({main:localStorage.getItem('vice-route-v1'),operations:localStorage.getItem('vice-route-underworld-v1')}));
  const menu=page.locator('#mobile-menu');
  async function toggle(){
   if(name==='mobile'&&await menu.getAttribute('aria-expanded')!=='true')await menu.click();
   const b=page.locator('.vr-design-switch-'+name);await b.click();
   if(name==='mobile'&&await menu.getAttribute('aria-expanded')==='true')await menu.click();
  }
  async function open(view){
   await page.goto(url+'/#'+view,{waitUntil:'domcontentloaded'});
   await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
   await page.waitForTimeout(view==='atlas'?2000:250);
  }
  for(const view of sections){
   await open(view);assert.equal(await design(),view,view+' starts with the refreshed design');
   const before=await progress();
   const geometry=await page.evaluate(()=>({body:document.body.scrollWidth,viewport:document.documentElement.clientWidth}));
   assert(geometry.body<=geometry.viewport+1,name+' '+view+' horizontal overflow '+JSON.stringify(geometry));
   if(screenDir)await page.screenshot({path:screenDir+'/'+name+'-'+view+'.png'});
   await toggle();assert.equal(await design(),'','classic styling must be restored independently for '+view);
   assert.equal((await storage())[view],true);assert.deepEqual(await progress(),before,'switching view must not alter progress');
   await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});assert.equal(await design(),'','classic selection survives reload');
   await toggle();assert.equal(await design(),view,'new design restores immediately');assert.equal((await storage())[view],undefined);assert.deepEqual(await progress(),before);
  }
  // An old version of one section must not change any other section.
  await open('missions');await toggle();await open('secrets');assert.equal(await design(),'secrets');assert.equal((await storage()).missions,true);
  await open('missions');assert.equal(await design(),'');await toggle();
  // Actual controls, not mockups: flip the current mission and return.
  const current=page.locator('.vr-mission-flip.current').first();
  await current.locator('.vr-mission-front .vr-secret-turn').click();assert(await current.evaluate(e=>e.classList.contains('is-flipped')));
  await open('tattoos');if(name==='mobile'){
   const tab=page.locator('.vr-appearance-sections [data-style-section=unique]').first();
   const box=await tab.boundingBox();assert(box&&box.x+box.width<=390,'all mobile appearance tabs are visible');
  }
  await page.locator('[data-appearance-hero=lucia]').first().click();
  assert.equal(await page.locator('[data-appearance-hero=lucia]').first().getAttribute('aria-pressed'),'true');
  await open('news');const details=page.locator('#content .news-grid details').first();if(await details.count()){await details.locator('summary').click();assert(await details.evaluate(e=>e.open));}
  assert.deepEqual(errors,[],'no page errors in '+name);
  await page.close();console.log('DESIGN_REFRESH_PASS',name);
 }
}finally{await browser.close()}
