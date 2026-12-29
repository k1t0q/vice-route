import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const width of [1920,1440,390]){
  const page=await browser.newPage({viewport:{width,height:930},isMobile:width<760,hasTouch:width<760,reducedMotion:'reduce',serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.goto(url+'/#missions',{waitUntil:'domcontentloaded'});await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  const card=page.locator('[data-card-mission=prologue]');
  const geometry=()=>card.evaluate(c=>{
   const f=c.querySelector('.vr-mission-front'),photo=f.querySelector('.vr-mission-cover-blur'),footer=f.querySelector('.vr-mission-footer'),a=footer.querySelector('.vr-secret-turn').getBoundingClientRect(),b=footer.querySelector('.mission-actions label').getBoundingClientRect();
   return {card:c.getBoundingClientRect().width,group:c.parentElement.getBoundingClientRect().width,photo:photo.getBoundingClientRect().width,overlap:a.right>b.left+1,done:c.classList.contains('done'),current:c.classList.contains('current')};
  });
  const active=await geometry();assert(active.current&&!active.done&&!active.overlap,JSON.stringify(active));
  if(width>=1050)assert(active.card>=active.group-2,'active singleton must really span the full row '+JSON.stringify(active));
  else assert(active.photo>=active.card*.85,'mobile image must occupy full width');
  // Reproduce the reported state: Prologue completed, All tasks and All statuses selected.
  await page.evaluate(()=>localStorage.setItem('vice-route-v1',JSON.stringify({missions:{prologue:true},items:{}})));
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.locator('[data-type="Все"]').click();await page.locator('#mission-status').selectOption({label:'Все'});
  const completed=await geometry();assert(completed.done&&!completed.current&&!completed.overlap,JSON.stringify(completed));
  assert(completed.photo>=completed.card*.85,'completed card uses a full-width photo '+JSON.stringify(completed));
  if(width>=1250)assert(completed.card<completed.group*.28,'completed singleton returns to the normal 4-column grid '+JSON.stringify(completed));
  assert.equal(await card.locator('input[data-mission=prologue]').first().isChecked(),true);
  assert.deepEqual(errors,[]);await page.close();console.log('MISSION_SINGLE_CARD_PASS',width,JSON.stringify({active,completed}));
 }
}finally{await browser.close()}
