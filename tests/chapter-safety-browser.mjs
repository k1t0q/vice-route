import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser=await chromium.launch({args:['--no-sandbox']});
try {
 for(const width of [390,1366,1920]){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:width<760,hasTouch:width<760});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.goto('http://127.0.0.1:8765/#missions');
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.evaluate(()=>{const r=GuideCore.storyRoute(GUIDE),missions=Object.fromEntries(r.slice(0,r.findIndex(m=>m.id==='m117')).map(m=>[m.id,true]));for(const id of ['m121','m136'])missions[id]=true;localStorage.setItem('vice-route-v1',JSON.stringify({missions,items:{}}))});
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.locator('#mission-chapter').selectOption('4');
  assert.equal(await page.locator('[data-chapter-check],#content > .next-safety').count(),0,'removed redundant banners stay absent');
  assert.equal(await page.evaluate(()=>nextSafetyData().next.title),'Работа в охране клуба','next-mission calculation preserved');
  assert.equal(await page.locator('[data-card-mission="m117"] .vr-mission-front h3').innerText(),'Работа в охране клуба');
  await page.locator('[data-card-mission="m117"] input[data-mission="m117"]').click();
  const modal=page.locator('#modal .next-safety');
  await modal.waitFor();
  assert(await modal.locator('[data-open="m120"]').isVisible());
  assert.equal(await modal.locator('[data-find="francisco"],[data-find="jack-sheepe"]').count(),0);
  const stats=await modal.locator('.safety-row').evaluateAll(rows=>rows.map(r=>{const l=r.querySelector('label'),b=r.querySelector('button'),s=r.querySelector('.safety-kind'),rr=r.getBoundingClientRect(),lr=l.getBoundingClientRect(),br=b.getBoundingClientRect();return {height:rr.height,labelHeight:lr.height,border:getComputedStyle(l).borderTopWidth,bg:getComputedStyle(l).backgroundColor,kindMin:getComputedStyle(s).minHeight,centerDiff:Math.abs((lr.top+lr.bottom-br.top-br.bottom)/2)}}));
  assert(stats.length&&stats.every(s=>s.border==='0px'&&s.bg==='rgba(0, 0, 0, 0)'&&Math.abs(s.labelHeight-44)<1&&s.kindMin==='0px'&&s.centerDiff<1.5),JSON.stringify(stats));
  await modal.locator('[data-mission="m120"]').click();
  assert.equal(await modal.locator('[data-mission="m120"]').count(),0);
  assert(await modal.locator('[data-open="mf-felipe-gift"]').isVisible());
  assert.deepEqual(errors,[]);console.log('PASS automatic reminders '+width+'px '+JSON.stringify(stats));await page.close();
 }
}finally{await browser.close()}
