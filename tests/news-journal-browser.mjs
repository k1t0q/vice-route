import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765';
const browser=await chromium.launch({...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const profile of [{name:'desktop',viewport:{width:1920,height:900}},{name:'mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}]){
  const {name,...opts}=profile,page=await browser.newPage({...opts,reducedMotion:'reduce',serviceWorkers:'block'}),errors=[];
  const rawRequests=[];page.on('request',r=>{if(r.url().includes('raw.githubusercontent.com/k1t0q/vice-route/main/data/'))rawRequests.push(r.url())});
  page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.goto(url+'/#news',{waitUntil:'domcontentloaded'});await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await page.locator('.vr-journal-entry').first().waitFor();
  const saved=await page.evaluate(()=>localStorage.getItem('vice-route-v1'));
  const all=await page.locator('.vr-journal-entry').count();assert(all>=60,'current site updates are included');
  assert.equal(rawRequests.length,0,'same-origin feed must take priority over stale raw mirror');
  const aligned=await page.evaluate(()=>{const a=document.querySelector('.vr-journal').getBoundingClientRect(),b=document.querySelector('.vr-journal-tabs').getBoundingClientRect();return Math.abs(a.left-b.left)<2&&Math.abs(a.right-b.right)<2});assert(aligned,'journal spans available width on desktop and mobile');
  const box=await page.locator('.vr-journal-entry').filter({has:page.getByRole('heading',{name:'Новый дизайн VICE ROUTE'})}).locator('details').evaluate(d=>{const s=d.querySelector('summary'),dr=d.getBoundingClientRect(),sr=s.getBoundingClientRect();return {height:dr.height,top:sr.top-dr.top,bottom:dr.bottom-sr.bottom}});
  assert(box.top<=2&&box.bottom<=2&&Math.abs(box.top-box.bottom)<1,'details summary is centered without inherited padding '+JSON.stringify(box));
  assert(box.height<=(name==='mobile'?46:42),'compact details control '+JSON.stringify(box));
  const arrows=await page.locator('.vr-journal-entry details>summary').evaluateAll(nodes=>nodes.map(n=>{const p=getComputedStyle(n,'::before');return {width:p.width,height:p.height,align:p.alignSelf,mask:p.maskImage,content:p.content}}));
  assert(arrows.length>0&&arrows.every(a=>a.width==='12px'&&a.height==='12px'&&a.align==='center'&&a.mask!=='none'&&a.content==='""'),'all disclosure arrows are centered SVG shapes, not misaligned glyphs');
  assert((await page.locator('.vr-journal-day time').first().getAttribute('datetime'))>='2026-12-29');
  const days=await page.locator('.vr-journal-day time').evaluateAll(a=>a.map(e=>e.getAttribute('datetime')));
  assert.deepEqual(days,[...days].sort().reverse(),'newest dates first');
  const title=await page.locator('.vr-journal-entry h3').first().innerText();await page.locator('#search').fill(title);assert((await page.locator('.vr-journal-entry').count())<all);assert((await page.locator('.vr-journal-entry').first().innerText()).includes(title));await page.locator('#search').fill('');
  await page.locator('[data-news-tab=game]').click();assert((await page.locator('.vr-journal-patch').count())>=3);
  assert((await page.locator('.vr-journal-day time').first().getAttribute('datetime'))>='2026-12-08');assert.match(await page.locator('.vr-journal-hero-status').innerText(),/Сверено:/);
  const patch=page.locator('.vr-journal-patch').first(),details=patch.locator('details');
  assert(!(await details.evaluate(e=>e.open)),'spoiler-sensitive details start closed');await details.locator('summary').click();assert(await details.evaluate(e=>e.open));
  assert.match(await patch.locator('a').first().getAttribute('href'),/^https:\/\/support\.rockstargames\.com\//);
  await page.locator('[data-news-tab=research]').click();assert((await page.locator('.vr-journal-entry').count())>0);
  assert.equal(await page.locator('.vr-journal-entry [data-map]').count(),0,'unverified finds never generate map markers');
  assert((await page.locator('.vr-journal-entry a').count())>0,'research sources remain accessible');
  await page.locator('[data-news-tab=site]').click();
  assert.equal(await page.locator('.vr-journal-entry').count(),all);
  const nav=page.locator('#mobile-menu');
  async function toggle(){if(name==='mobile'&&await nav.getAttribute('aria-expanded')!=='true')await nav.click();await page.locator('.vr-design-switch-'+name).click();if(name==='mobile'&&await nav.getAttribute('aria-expanded')==='true')await nav.click()}
  await toggle();assert.equal(await page.locator('.vr-journal').count(),0);assert.equal(await page.locator('.news-grid .site-news-card').count(),all,'classic journal restores immediately');await toggle();assert.equal(await page.locator('.vr-journal-entry').count(),all);
  assert.equal(await page.evaluate(()=>localStorage.getItem('vice-route-v1')),saved);
  const marker=page.locator('.vr-journal-point[data-map="find:secret-half-respirator-point"]').first();
  await marker.locator('xpath=ancestor::details').locator('summary').click();
  assert.match(await marker.innerText(),/Маска-респиратор/);assert.match(await marker.innerText(),/Capri · Vela Rota Drive/);assert.match(await marker.innerText(),/Примерное место/);
  const markerWidth=await marker.evaluate(e=>{const b=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect(),style=getComputedStyle(e.parentElement);return {ratio:b.width/(p.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)),height:b.height}});
  assert(markerWidth.ratio>.98&&markerWidth.height>=44,'full-width location row '+JSON.stringify(markerWidth));
  await marker.click();await page.waitForURL(/#atlas/);await page.locator('.atlas-shell').waitFor();

  const overflow=await page.evaluate(()=>document.body.scrollWidth>document.documentElement.clientWidth);assert.equal(overflow,false);
  assert.deepEqual(errors,[]);await page.close();console.log('NEWS_JOURNAL_PASS',name);
 }
 const page=await browser.newPage({viewport:{width:1920,height:930},reducedMotion:'reduce',serviceWorkers:'block'});await page.route('https://**/*',r=>r.abort());
 await page.goto(url+'/#atlas',{waitUntil:'domcontentloaded'});await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
 await page.locator('#search').fill('Ламантин');await page.locator('[data-atlas-search="gang:manatee"]').click();const host=page.locator('.atlas-card-host');await host.waitFor({state:'visible'});
 const bounds=()=>host.evaluate(e=>{const rows=[...e.querySelectorAll('.vr-loot-list .hideout-loot-row')];return {gap:e.getBoundingClientRect().bottom-rows.at(-1).getBoundingClientRect().bottom,heights:rows.map(r=>r.getBoundingClientRect().height)}});
 const initial=await bounds();assert(initial.gap>=12&&initial.gap<=18,'hideout bottom padding is compact '+JSON.stringify(initial));assert(initial.heights.every(h=>h>=44),'touch targets preserved');
 const checks=host.locator('.vr-loot-check');assert.equal(await checks.count(),2);await checks.nth(0).click();await checks.nth(1).click();
 const complete=await bounds();assert(complete.gap>=12&&complete.gap<=18,'completed hideout remains compact '+JSON.stringify(complete));assert.match(await host.innerText(),/Ценности собраны/);
 await page.close();console.log('HIDEOUT_PADDING_PASS',initial.gap,complete.gap);
}finally{await browser.close()}
