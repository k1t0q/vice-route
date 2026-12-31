import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({executablePath:process.env.VR_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const c of [{width:1440,height:900},{width:390,height:844,isMobile:true,hasTouch:true},{width:768,height:1024,isMobile:true,hasTouch:true}]){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},isMobile:!!c.isMobile,hasTouch:!!c.hasTouch,deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**/*',r=>r.abort());
  await p.goto(url+'?atlas=next#atlas',{waitUntil:'domcontentloaded'});
  await p.evaluate(()=>localStorage.setItem('vice-route-v1',JSON.stringify({items:{'vr-watch':'done'},missions:{prologue:true},counters:{},notes:{},queue:[]})));
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.VRAtlasNext,{timeout:30000});
  const info=await p.evaluate(()=>VRAtlasNext.inspect()); assert(info.rows>10000); assert.equal(info.source,10235);assert(info.linked>0);assert((await p.evaluate(()=>VRAtlasNext.rows())).some(r=>r.origin==='mission'));
  const click=async selector=>{await p.locator('#vr-next '+selector).first().click();};
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1')));
  assert.equal((await state()).items['vr-watch'],'done');
  await click('.vn-searchdock [data-act="search"]'); await p.locator('#vn-query').fill('квант');
  await p.locator('[data-mark-row="find:vr-watch"]').first().click();assert.equal((await state()).items['vr-watch'],'todo');await p.locator('[data-mark-row="find:vr-watch"]').first().click();assert.equal((await state()).items['vr-watch'],'done');await p.locator('[data-open="find:vr-watch"]').first().click(); await p.waitForSelector('.vn-sheet[data-mode="detail"]');
  assert.match(await p.locator('.vn-primary').innerText(),/Найдено/);await click('.vn-sheet [data-act="focus"]');await p.waitForTimeout(500);if(c.width<760){const pt=await p.evaluate(()=>{const h=VRAtlasNext.inspect().map.hits.find(h=>h.keys.includes('find:vr-watch'));return {y:h?.y,top:document.querySelector('.vn-sheet').getBoundingClientRect().top}});assert(pt.y<pt.top,JSON.stringify(pt));}
  await click('[data-act="mark"]');assert.equal((await state()).items['vr-watch'],'todo');
  await click('.vn-toast [data-act="undo"]');assert.equal((await state()).items['vr-watch'],'done');
  await click('[data-act="fav"]');assert.equal((await state()).missions['atlas-next:fav:find:vr-watch'],true);
  await click('[data-act="back"]');assert.equal(await p.locator('#vn-query').inputValue(),'квант');
  const open=await p.evaluate(()=>VRAtlasNext.rows().find(r=>r.origin==='open'&&r.track&&r.kind==='watch'));
  await p.evaluate(k=>VRAtlasNext.open(k),open.key);
  await click('[data-act="mark"]');assert.equal((await state()).items['atlas-next-open-'+open.key.slice(5)],'done');
  await click('[data-act="close"]');await click('.vn-toolrail [data-act="layers"]');await click('[data-act="no-kinds"]');assert.equal((await p.evaluate(()=>VRAtlasNext.inspect())).filtered,0);
  await click('[data-solo="watch"]');assert((await p.evaluate(()=>VRAtlasNext.inspect())).filtered>0);
  await click('.vn-toolrail [data-act="home"]');await click('#vn-prog [data-act="favorites"]');assert.equal(await p.locator('[data-open="find:vr-watch"]').count(),1);
  await click('[data-act="route-favorites"]');assert.match(await p.locator('.vn-sheet-head h2').innerText(),/МАРШРУТ/);
  await click('.vn-toolrail [data-act="home"]');await click('.vn-sheet [data-act="vehicles"]');const blackWidow=p.locator('.vn-sheet .vn-row[data-vehicle]').filter({hasText:'Black Widow Emerus'}).first();await blackWidow.click();assert.match(await p.locator('.vn-sheet .vn-detail-title h2').innerText(),/Black Widow Emerus/);assert(await p.locator('.vn-sheet [data-act="vehicle-pins"]').count()>0);await click('.vn-toolrail [data-act="home"]');await click('.vn-sheet [data-act="friends"]');await p.locator('#vn-friend-file').setInputFiles({name:'friend.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({type:'vice-route-comparison-v1',points:['find:vr-watch',open.key]}))});await p.waitForSelector('.vn-sheet [data-act="comparison-clear"]');assert.equal((await state()).items['vr-watch'],'done');await click('.vn-sheet [data-act="comparison-clear"]');await click('.vn-toolrail [data-act="settings"]');assert.match(await p.locator('.vn-sheet-head h2').innerText(),/НАСТРОЙКИ/);
  const geometry=await p.locator('.vn-sheet').evaluate(e=>{let r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,scroll:e.scrollWidth,client:e.clientWidth}});
  assert(geometry.left>=0&&geometry.right<=c.width+1&&geometry.top>=0&&geometry.bottom<=c.height+1&&geometry.scroll<=geometry.client+1,JSON.stringify(geometry));
  if(c.width===1440){const result=await p.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;return new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('worker timeout')),20000),ch=new MessageChannel();ch.port1.onmessage=e=>{if(e.data.done){clearTimeout(timeout);ok(e.data)}};reg.active.postMessage({type:'vr-next-offline-photos',urls:['assets/catalog/watches/d05adc09.webp']},[ch.port2])})});assert(result.ok,result.message);assert(await p.evaluate(async()=>!!await (await caches.open('vice-route-atlas-next-photos-v1')).match(new URL('assets/catalog/watches/d05adc09.webp',location.href))));}
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.VRAtlasNext);
  assert.equal((await state()).items['vr-watch'],'done');assert.equal((await state()).items['atlas-next-open-'+open.key.slice(5)],'done');assert.equal((await state()).missions['atlas-next:fav:find:vr-watch'],true);
  await click('.vn-toolrail [data-act="settings"]');await click('[data-act="legacy-atlas"]');await p.waitForFunction(()=>!document.querySelector('#vr-next'));assert.equal(new URL(p.url()).searchParams.has('atlas'),false);assert.equal((await state()).items['vr-watch'],'done');
  assert.deepEqual(errors,[]); console.log('PASS',c.width+'x'+c.height,info.rows,'rows; search, undo, old/new marks, favorites, filters, route, geometry, reload, classic'); await p.close();
 }
}finally{await browser.close()}
