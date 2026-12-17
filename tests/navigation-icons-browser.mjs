import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--no-sandbox']});
const views=['home','atlas','missions','tattoos','secrets','achievements','news'];
const colors=['rgb(222, 222, 230)','rgb(116, 217, 174)','rgb(142, 183, 245)','rgb(243, 155, 223)','rgb(196, 160, 244)','rgb(244, 206, 101)','rgb(192, 176, 255)'];
try{
 for(const [width,height] of [[320,568],[390,844],[430,932],[1366,900],[1920,1080]]){
  const mobile=width<=760;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  await page.route('https://**/*',r=>r.abort());
  await page.goto('http://127.0.0.1:8765/#home');
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  if(mobile)await page.locator('#mobile-menu').click();
  const nav=page.locator('#main-nav');
  await nav.waitFor({state:'visible'});
  await page.waitForTimeout(300);
  const buttons=nav.locator('button.nav');
  assert.equal(await buttons.count(),7);
  const data=await buttons.evaluateAll(nodes=>nodes.map(b=>{
   const s=b.querySelector('svg.nav-icon'),t=b.querySelector('span'),r=s.getBoundingClientRect(),br=b.getBoundingClientRect(),tr=t.getBoundingClientRect(),c=getComputedStyle(s),bounds=s.getBBox();
   return {view:b.dataset.view,brand:s.classList.contains('vr-nav-brand-icon'),viewBox:s.getAttribute('viewBox'),color:c.color,stroke:s.getAttribute('stroke-width'),width:r.width,height:r.height,fit:r.left>=br.left-1&&r.right<=tr.left+1&&r.top>=br.top-1&&r.bottom<=br.bottom+1&&tr.right<=br.right+1,paint:bounds.width>0&&bounds.height>0,background:c.backgroundColor,border:c.borderTopWidth};
  }));
  assert.deepEqual(data.map(x=>x.view),views);
  assert.deepEqual(data.map(x=>x.color),colors);
  const size=width<=360?22:mobile?23:24;
  for(const d of data){assert(d.brand&&d.paint&&d.fit,JSON.stringify(d));assert.equal(d.viewBox,'0 0 24 24');assert.equal(d.stroke,'2.1');assert(Math.abs(d.width-size)<1&&Math.abs(d.height-size)<1,JSON.stringify(d));assert.equal(d.background,'rgba(0, 0, 0, 0)');assert.equal(d.border,'0px')}
  await nav.locator('[data-view="news"]').click();
  await page.waitForFunction(()=>document.querySelector('#main-nav [data-view="news"]').classList.contains('active'));
  if(mobile){await page.waitForFunction(()=>document.querySelector('#mobile-menu').getAttribute('aria-expanded')==='false');await page.locator('#mobile-menu').click();await nav.waitFor({state:'visible'});}
  assert.equal(await nav.locator('[data-view="news"] svg').evaluate(n=>getComputedStyle(n).color),colors[6]);
  console.log('PASS navigation SVGs, layout, active section '+width+'x'+height);
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.route('https://**/*',r=>r.abort());
 await page.goto('http://127.0.0.1:8765/#atlas');
 await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
 const group=page.locator('[data-atlas-group-toggle="robberies"]');
 await group.waitFor({state:'visible'});if(await group.getAttribute('aria-expanded')==='false')await group.click();
 const pawn=page.locator('#atlas-group-robberies .atlas-only-row').filter({hasText:'Ломбарды'}).locator('svg.vr-game-icon');
 await pawn.waitFor({state:'visible'});
 assert(await pawn.locator('path[d^="M3.9 18.4 17.1 5.2"]').count()>0,'pawn filter uses the selected tag');
 console.log('PASS pawn filter SVG');
 await page.close();
}finally{await browser.close()}
