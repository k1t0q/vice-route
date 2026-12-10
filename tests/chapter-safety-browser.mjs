import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser=await chromium.launch({args:['--no-sandbox']});
try {
 for (const width of [390,1366,1920]){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:width<760,hasTouch:width<760});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('vice-route-v1',JSON.stringify({missions:{prologue:true},items:{'ultimate-boat':'done'}})));
  await page.goto('http://127.0.0.1:8765/#missions');
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.locator('#mission-chapter').selectOption('4');
  await page.locator('[data-chapter-check="4"] > summary').click();
  const group=page.locator('.vr-chapter-check-group').filter({has:page.locator('[data-find="jack-sheepe"]')});
  const rows=group.locator('.safety-row');assert.equal(await rows.count(),3);
  const stats=await rows.evaluateAll(rows=>rows.map(r=>{
   const l=r.querySelector('label'),b=r.querySelector('button'),s=r.querySelector('.safety-kind');
   const rr=r.getBoundingClientRect(),lr=l.getBoundingClientRect(),br=b.getBoundingClientRect();
   return {height:rr.height,left:lr.left,right:lr.right,labelHeight:lr.height,border:getComputedStyle(l).borderTopWidth,bg:getComputedStyle(l).backgroundColor,kindHeight:s.getBoundingClientRect().height,kindMin:getComputedStyle(s).minHeight,centerDiff:Math.abs((lr.top+lr.bottom-br.top-br.bottom)/2),riskClass:s.className};
  }));
  assert(stats.every(s=>s.border==='0px'&&s.bg==='rgba(0, 0, 0, 0)'&&Math.abs(s.labelHeight-44)<1),JSON.stringify(stats));
  assert(stats.every(s=>s.kindMin==='0px'&&s.centerDiff<1.5),JSON.stringify(stats));
  assert(stats.every(s=>Math.abs(s.right-stats[0].right)<1),JSON.stringify(stats));
  if(width>=1366)assert(Math.max(...stats.map(s=>s.height))-Math.min(...stats.map(s=>s.height))<1,JSON.stringify(stats));
  assert(stats.some(s=>s.riskClass.includes('risk-check')));
  assert.deepEqual(errors,[]);
  console.log('PASS chapter checks '+width+'px '+JSON.stringify(stats));
  await page.close();
 }
} finally {await browser.close()}
