import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),ctx=vm.createContext({window:{},matchMedia:()=>({matches:false})});
for(const s of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=s[1].match(/\bsrc="([^"]+)"/);
 if(!src&&s[2].includes('window.VRBootCoverUrl=')&&s[2].includes('document.head.append(preload)'))continue;
 vm.runInContext(src?fs.readFileSync(new URL('../'+src[1].split('?')[0],import.meta.url),'utf8'):s[2],ctx);
 if(ctx.window.GuideCore)break;
}
const G=ctx.window.GUIDE,C=ctx.window.GuideCore,progress={items:Object.fromEntries(G.finds.map(x=>[x.id,'done'])),missions:Object.fromEntries(C.storyRoute(G).map(x=>[x.id,true]))};
for(const f of G.finds.filter(x=>x.raceTracker?.type==='race'))for(const e of f.raceTracker.events)progress.missions['extra-race-place:'+f.id+':'+e.id+':1']=true;
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765';
try{
 for(const profile of [{name:'desktop',viewport:{width:1440,height:900}},{name:'mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}]){
  const {name,...opts}=profile,page=await browser.newPage({...opts,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(progress=>{if(!localStorage.getItem('vice-route-v1'))localStorage.setItem('vice-route-v1',JSON.stringify(progress))},progress);
  await page.goto(url+'/#underworld',{waitUntil:'domcontentloaded'});
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  const get=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-underworld-v1')));
  const baseline=await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1')));
  await page.locator('[data-uw-action=start]').click();await page.locator('.uw-active').waitFor();
  let active=(await get()).active;assert(active);assert.equal(active.index,0);assert.equal(active.plan.ruleset,3);assert.equal(active.plan.stages[0].options[0].type,'raid');assert(active.plan.stages.every(s=>s.options.every(t=>['raid','stash','robbery','race'].includes(t.type))));assert.notEqual(active.plan.hero,'Текущий персонаж');
  assert.equal(await page.locator('.uw-stage.is-locked').count(),active.plan.stages.length-1);
  const title=await page.locator('.uw-card h4').innerText();
  await page.locator('.uw-map').click();await page.locator('.atlas-viewport').waitFor({state:'visible',timeout:30000});
  if(name==='mobile')await page.locator('#mobile-menu').click();
  await page.locator('#main-nav [data-view=underworld]').click();
  await page.locator('.uw-active').waitFor();assert.equal(await page.locator('.uw-card h4').innerText(),title);
  await page.locator('[data-uw-action=unavailable]').click();const reserve=await get();assert.equal(reserve.active.index,0);assert.equal(reserve.active.attempt,1);
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-active').waitFor();
  assert.equal((await get()).active.plan.id,reserve.active.plan.id);assert.equal((await get()).active.attempt,1);
  await page.locator('[data-uw-action=partial]').click();assert.equal((await get()).active.index,1);
  if(name==='mobile'){const geo=await page.locator('.uw-card').evaluate(e=>({bottom:e.getBoundingClientRect().bottom,width:e.getBoundingClientRect().width,sideTop:e.nextElementSibling.getBoundingClientRect().top,sideWidth:e.nextElementSibling.getBoundingClientRect().width,view:document.documentElement.clientWidth,scroll:document.body.scrollWidth}));assert(geo.sideTop>=geo.bottom&&Math.abs(geo.sideWidth-geo.width)<2&&geo.scroll<=geo.view,'mobile timeline must not overlap or overflow');}
  for(let i=0;i<7&&(await get()).active;i++){await page.locator('[data-uw-action=success]').click();}
  assert.equal((await get()).active,null);assert.equal((await get()).history.length,1);assert.equal((await get()).history[0].status,'partial');assert.equal(await page.locator('.uw-history').count(),1);
  const history=await page.locator('.uw-history').evaluate(e=>e.getBoundingClientRect().height);
  assert(history<=59,'archive row is compact '+history);
  if(name==='mobile'){const geo=await page.evaluate(()=>({header:document.querySelector('body>aside').getBoundingClientRect().bottom,brand:document.querySelector('.uw-brand').getBoundingClientRect().top}));assert(geo.brand>=geo.header-1,'archive heading must not overlap navigation '+JSON.stringify(geo));}
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1'))),baseline,'Underworld must not modify existing progress');
  const compact=await page.locator('.uw-rules').evaluate(e=>({h:e.getBoundingClientRect().height,summary:e.querySelector('summary').getBoundingClientRect().height}));assert(compact.h<=48&&compact.summary<=46,'closed admission disclosure is one compact row '+JSON.stringify(compact));await page.locator('.uw-rules summary').click();assert(await page.locator('.uw-rules').evaluate(e=>e.open));
  await page.locator('[data-uw-action=start]').click();
  await page.locator('[data-uw-action=pursuit]').click();
  assert((await get()).active.escape);await page.locator('.uw-pursuit').waitFor();
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-pursuit').waitFor();
  await page.locator('[data-uw-action=success]').click();assert.equal((await get()).active.index,1);assert.equal((await get()).active.log[0].escape,'escaped');assert.equal((await get()).history.length,1);
  assert.deepEqual(errors,[],'page errors in '+name);await page.close();console.log('UNDERWORLD_BROWSER_PASS',name);
 }
}finally{await browser.close()}
