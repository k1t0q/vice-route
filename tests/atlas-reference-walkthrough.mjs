import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const type=process.env.VR_BROWSER||'webkit',engine=type==='chromium'?chromium:webkit;
const browser=await engine.launch({headless:true,...(type==='chromium'?{args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']}:{} )});
const dir=process.env.VR_QA_DIR;if(dir)fs.mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('vice-route-map-style','normal'));await page.route('https://**/*',r=>process.env.VR_LIVE_PHOTOS==='1'&&r.request().url().startsWith('https://leonidapedia.wiki/')?r.continue():r.abort());
 await page.goto(process.env.VR_TEST_URL||'http://127.0.0.1:8765/reference.html',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.VRAtlasNext&&VRAtlasNext.inspect().rows>1000,null,{timeout:60000});
 const q=s=>page.locator('#vr-next '+s).first(),settle=()=>page.waitForFunction(()=>!document.querySelector('.vn-sheet')?.classList.contains('vn-dragging'),null,{timeout:12000});
 const click=async s=>{await q(s).click();await settle();await page.waitForTimeout(70)},state=()=>page.evaluate(()=>VRAtlasNext.inspect().mode);
 const shot=async label=>{if(dir)await page.screenshot({path:dir+'/'+label+'.png'})};
 async function audit(label){
  const g=await page.evaluate(()=>{let s=document.querySelector('.vn-sheet'),b=s.querySelector('.vn-sheet-body'),r=s.getBoundingClientRect(),h=s.querySelector('.vn-sheet-head').getBoundingClientRect();return{mode:s.dataset.mode,rect:r.toJSON(),body:b.clientWidth,scroll:b.scrollWidth,headBottom:h.bottom,bodyTop:b.getBoundingClientRect().top,text:b.innerText.trim().length,clickable:[...b.querySelectorAll('button:not(:disabled),a,input,select')].filter(e=>e.getBoundingClientRect().width>0).length}});
  assert(g.rect.left>=-1&&g.rect.right<=391&&g.rect.bottom<=845,label+' geometry '+JSON.stringify(g));assert(g.scroll<=g.body+1,label+' horizontal overflow '+JSON.stringify(g));assert(g.text>0,label+' empty');
  await shot(label);console.log('PASS',label,g.mode,'controls',g.clickable)
 }
 const back=async()=>{await click(await state()==='search'?'.vn-search-head button':'.vn-head-back');};
 async function home(){for(let i=0;i<5&&await state()!=='home';i++)await back();if(await state()!=='home')await click('.vn-head-close');if(!await q('.vn-sheet').evaluate(e=>e.classList.contains('vn-expanded'))){await click('.vn-handle');if(!await q('.vn-sheet').evaluate(e=>e.classList.contains('vn-expanded')))await click('.vn-handle')}assert.equal(await state(),'home')}
 async function enter(act){await home();await click('.vn-sheet [data-act="'+act+'"]');assert.equal(await state(),act)}
 await home();await audit('home');
 for(const act of ['vehicles','weapons','collections','activities','progress','missions','crime','underworld','missable','trophies','garages','animals','appearance','favorites','route','friends','achievements','secrets','news']){await enter(act);await audit(act)}
 await enter('weapons');await click('[data-weapon-tab="categories"]');assert.equal(await q('.vn-head-back span').textContent(),'Назад');await click('[data-weapon-group="Дробовики"]');assert.equal(await q('.vn-head-back span').textContent(),'Назад');assert.equal(await page.locator('[data-weapon-group=""]').count(),0,'duplicate group back control');assert(await page.locator('.vn-weapon-ranked').count()>0);await click('[data-weapon]');assert.equal(await q('.vn-head-back span').textContent(),'Назад');await back();assert(await page.locator('.vn-weapon-ranked').count()>0,'back from weapon did not restore group');await back();assert(await page.locator('.vn-group-card[data-weapon-group]').count()>0,'back should return to weapon categories');console.log('PASS one Back button, weapon detail → group → categories');await click('[data-weapon-tab="top"]');await audit('weapons-rating');await click('[data-weapon-sort="damage"]');await audit('weapons-sort');await click('[data-weapon]');if(process.env.VR_LIVE_PHOTOS==='1')await page.waitForFunction(()=>[...document.querySelectorAll('.vn-reference-frame img')].some(i=>i.complete&&i.naturalWidth>0),null,{timeout:15000});await audit('weapon-detail');await back();
 await enter('appearance');await click('[data-ap-hero="lucia"]');await audit('appearance-lucia');await click('[data-ap-section="hair"]');await audit('appearance-hair');await click('[data-ap-section="clothing"]');await audit('appearance-clothing');
 await enter('secrets');await click('[data-secret-tab="upgrades"]');await audit('secrets-upgrades');await click('[data-secret-tab="easter"]');await audit('secrets-easter');
 await enter('news');await click('[data-news-tab="site"]');await page.waitForTimeout(200);await audit('news-site');await click('[data-news-tab="game"]');await audit('news-game');
 await enter('achievements');await click('[data-achievement]');await audit('achievement-detail');
 await home();await click('.vn-sheet [data-kind="watch"]');await audit('watch-catalogue');await click('[data-list-tab="models"]');await audit('watch-models');if(await page.locator('[data-watch-model]').count()){await click('[data-watch-model]');await audit('watch-model')}
 await home();await click('.vn-sheet [data-act="search"]');await q('#vn-query').fill('Emerus');await page.waitForFunction(()=>document.querySelector('#vn-search-results')?.innerText.includes('Emerus'),null,{timeout:10000});await audit('search');
 await home();await click('.vn-handle');await click('.vn-toolrail [data-act="layers"]');await audit('layers');await click('[data-act="hide-found"]');await audit('layers-switch');await click('[data-act="hide-found"]');await click('.vn-overlay-title [data-act="close"]');
 await click('.vn-toolrail [data-act="settings"]');await audit('settings');await click('.vn-sheet [data-act="sync"]');await audit('native-sync');assert.equal(await state(),'sync');assert(page.url().includes('reference.html'));
 await back();await click('.vn-overlay-title [data-act="close"]');assert.equal(await state(),'home');await audit('home-peek');const peek=await q('.vn-sheet').evaluate(e=>e.getBoundingClientRect().toJSON());assert(peek.height<=72&&peek.bottom<=844&&peek.top>=700,JSON.stringify(peek));
 assert.deepEqual(errors,[]);await page.close();
}finally{await browser.close()}
