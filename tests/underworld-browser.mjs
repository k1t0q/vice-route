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
vm.runInContext(fs.readFileSync(new URL('../assets/underworld.js',import.meta.url),'utf8'),ctx);
const U=ctx.window.VRUnderworld;
const oldResult={version:1,active:null,xp:360,history:[{id:'UW-1GTD4AG',name:'Перекрёсток',theme:'crossroads',status:'complete',ending:'След закрыт',at:10,xp:360,log:['cascara','june','kingpin'].map((id,i)=>({key:'raid:'+id,location:'gang:'+id,title:id,stage:i,at:10+i,status:'success'}))}],recent:['gang:cascara','gang:june','gang:kingpin']};
let rangeFixture=null,seq=U.clean(null);
for(let seed=100;seed<150&&!rangeFixture;seed++){
 const p=U.generateLegacy(G,progress,seq,seed);seq=U.start(seq,p);
 if(p.theme==='range'){seq=U.report(seq,'success',99);if(U.current(seq.active).type==='range'){rangeFixture=JSON.parse(JSON.stringify(seq));break;}}
 while(seq.active)seq=U.report(seq,'success',99);
}
assert(rangeFixture,'real range theme must occur in rotation');
let saleFixture=null,saleSeq=U.clean(null);for(let seed=500;seed<540&&!saleFixture;seed++){const p=U.generateLegacy(G,progress,saleSeq,seed);if(!U.streetPlan(p))continue;saleSeq=U.start(saleSeq,p);while(saleSeq.active){if(['stash','robbery'].includes(U.current(saleSeq.active).type)){saleFixture=JSON.parse(JSON.stringify(saleSeq));break;}saleSeq=U.report(saleSeq,'success',99);}}
assert(saleFixture);
const chapterFixture=JSON.parse(JSON.stringify(U.start(oldResult,U.generateGang(G,progress,oldResult,500))));assert(U.streetPlan(chapterFixture.active.plan)&&chapterFixture.active.plan.theme==='tempo');
let doneChapter=chapterFixture;while(doneChapter.active)doneChapter=U.report(doneChapter,'success',99);
let saleChapterFixture=null;for(let seed=500;seed<700&&!saleChapterFixture;seed++){const p=U.generateGang(G,progress,doneChapter,seed);if(U.campaign(p)&&['blackbook','bigscore'].includes(p.theme))saleChapterFixture=JSON.parse(JSON.stringify(U.start(doneChapter,p)));}
assert(saleChapterFixture);
let v4=null;for(let seed=10300;seed<10400;seed++){const p=U.generateLegacy(G,progress,oldResult,seed);if(U.streetPlan(p)){v4=p;break;}}assert(v4);const legacyActive=U.report(U.start(oldResult,v4),'unavailable',100);
assert.equal(legacyActive.active.plan.ruleset,4);
let lootFallbackFixture=null,reloadFixture=null,rotation=doneChapter;
for(let seed=500;seed<700&&(!lootFallbackFixture||!reloadFixture);seed++){
 let run=U.start(rotation,U.generateGang(G,progress,rotation,seed));
 while(run.active){
  if(U.challenge(run.active).shift)run=U.report(run,'shift',99);
  if(!lootFallbackFixture&&U.current(run.active).type==='stash')lootFallbackFixture=JSON.parse(JSON.stringify(run));
  if(!reloadFixture&&U.challenge(run.active).rule?.id==='no-reload')reloadFixture=JSON.parse(JSON.stringify(run));
  run=U.report(run,'success',99);
 }
 rotation=run;
}
assert(lootFallbackFixture&&reloadFixture);
let fixedCrimeFixture=null,dynamicCrimeFixture=null,crimeSeq={...U.clean(null),xp:7000};
for(let seed=8200;seed<8400&&(!fixedCrimeFixture||!dynamicCrimeFixture);seed++){
 const p=U.generateCrime(G,progress,crimeSeq,seed);let m=U.start(crimeSeq,p);
 while(m.active){
  const t=U.current(m.active);
  if(!fixedCrimeFixture&&t.kind==='find'&&t.id.startsWith('uw-crime-'))fixedCrimeFixture=JSON.parse(JSON.stringify(m));
  if(!dynamicCrimeFixture&&t.dynamic)dynamicCrimeFixture=JSON.parse(JSON.stringify(m));
  m=U.report(m,'success',99);
 }
 crimeSeq=m;
}
assert(fixedCrimeFixture&&dynamicCrimeFixture);
const browser=await chromium.launch({...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765';
try{
 for(const profile of [{name:'desktop',viewport:{width:1440,height:900}},{name:'mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}]){
  const {name,...opts}=profile,page=await browser.newPage({...opts,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.addInitScript(progress=>{if(!localStorage.getItem('vice-route-v1'))localStorage.setItem('vice-route-v1',JSON.stringify(progress))},progress);
  await page.goto(url+'/#underworld',{waitUntil:'domcontentloaded'});
  await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  const get=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-underworld-v1')));
  const choose=async value=>{
   const button=page.locator('[data-uw-action='+value+']');
   if(await button.count()&&!(await button.isVisible())){
    const details=page.locator('.uw-events-disclosure');
    const before=await get();
    await details.locator('summary').click();
    assert.deepEqual(await get(),before,'expanding alternate outcomes preserves state');
   }
   await button.click();
  };

  const baseline=await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1')));
  await page.locator('[data-uw-action=start]').click();await page.locator('.uw-active').waitFor();
  let active=(await get()).active;assert(active);
  const brief=page.locator('.uw-brief'),challenge=U.challenge(active);
  assert.deepEqual(await brief.locator('.uw-brief-heading').allTextContents(),['Задача','Правила этапа','Условия полного успеха']);
  assert.equal(await brief.locator('.uw-brief-task p').textContent(),challenge.body);
  assert.equal(await brief.locator('.uw-brief-success>span').textContent(),challenge.criteria);
  assert.deepEqual(await brief.locator('.uw-rule-condition b').allTextContents(),Array.from(challenge.rule.conditions,c=>c.title));
  assert.deepEqual(await brief.locator('.uw-rule-condition span').allTextContents(),Array.from(challenge.rule.conditions,c=>c.text));
  const spacing=await brief.evaluate(e=>{const rows=[...e.children].map(c=>c.getBoundingClientRect());return rows.slice(1).map((r,i)=>r.top-rows[i].bottom)});
  assert(spacing.every(x=>x>=16),'reading groups are visually separated '+JSON.stringify(spacing));

  assert.equal(await page.locator('.uw-command-active').count(),1,'new command view enabled');
  const fitted=await page.locator('.uw-command').evaluate(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return Math.abs(r.width-p.width)<3});assert(fitted,'operations use the available content width');
  const context=page.locator('.uw-context-details');assert.equal(await context.count(),1);assert.equal(await context.evaluate(e=>e.open),false,'chapter narrative is collapsed initially');
  const beforeContext=await get();await context.locator('summary').click();assert.equal(await context.evaluate(e=>e.open),true);assert((await context.locator('p').innerText()).length>0);await context.locator('summary').click();assert.deepEqual(await get(),beforeContext);
  assert.equal(await page.locator('.uw-command-active .uw-goal-sub').count(),0,'duplicated rule title removed from the target header');
  const toggle=async()=>{if(name==='mobile'&&await page.locator('#mobile-menu').getAttribute('aria-expanded')!=='true')await page.locator('#mobile-menu').click();await page.locator('.vr-design-switch-'+name).click();if(name==='mobile'&&await page.locator('#mobile-menu').getAttribute('aria-expanded')==='true')await page.locator('#mobile-menu').click()};
  await toggle();assert.equal(await page.locator('.uw-command').count(),0,'classic view restored');assert.deepEqual(await get(),beforeContext);await toggle();assert.equal(await page.locator('.uw-command-active').count(),1);assert.deepEqual(await get(),beforeContext,'design switch leaves operation state unchanged');

  assert.equal(await page.locator('.uw-rank-track').count(),1);
  assert.equal(await page.locator('.uw-campaign-stats').evaluate(e=>e.open),false,'campaign stats stay out of the active view');
  assert.equal(await page.locator('.uw-campaign-archive').evaluate(e=>e.open),false,'archive stays out of the active view');
  assert.equal(await page.locator('.uw-timeline').evaluate(e=>e.open),false,'chronology starts collapsed');
  const more=page.locator('.uw-events-disclosure');
  if(await more.count())assert.equal(await more.evaluate(e=>e.open),false,'secondary outcomes start collapsed');
  if(process.env.VR_FOCUS_SCREENSHOT_DIR)await page.screenshot({path:process.env.VR_FOCUS_SCREENSHOT_DIR+'/focus-'+name+'.png',fullPage:true});
  await page.locator('.uw-timeline>summary').click();

  assert.equal(await page.locator('.uw-main-grid .uw-side .uw-report').count(),1);
  const abandon=page.locator('.uw-timeline [data-uw-action=abandon]');assert.equal(await abandon.count(),1,'abandon belongs in the chapter summary');
  const abandonBounds=await abandon.evaluate(e=>{const b=e.getBoundingClientRect(),p=e.closest('.uw-timeline').getBoundingClientRect();return b.left>=p.left&&b.right<=p.right+1&&b.top>=p.top&&b.bottom<=p.bottom+1});
  assert(abandonBounds,'abandon must not float away from the chapter card');
  const beforeAbandon=await get();page.once('dialog',d=>d.dismiss());await abandon.click();assert.deepEqual(await get(),beforeAbandon,'canceling abandonment must preserve the operation');await page.locator('.uw-timeline>summary').click();

  const layout=await page.locator('.uw-main-grid').evaluate(e=>{const target=e.querySelector('.uw-card').getBoundingClientRect(),report=e.querySelector('.uw-report').getBoundingClientRect();return {targetTop:target.top,targetRight:target.right,targetBottom:target.bottom,reportTop:report.top,reportLeft:report.left}});
  if(name==='desktop'){assert(Math.abs(layout.targetTop-layout.reportTop)<2&&layout.reportLeft>=layout.targetRight,'report must be beside active target');}
  else {assert(layout.reportTop>=layout.targetBottom,'mobile report follows active target');await page.locator('.uw-report-jump').click();assert.equal(await page.locator('.uw-report').evaluate(e=>e===document.activeElement),true,'mobile shortcut focuses report');assert.equal((await get()).active.index,0,'report shortcut must not alter active stage');}assert.equal(active.index,0);assert.equal(active.plan.ruleset,5);assert(U.campaign(active.plan)&&U.streetPlan(active.plan)&&active.plan.street);assert.equal(active.plan.theme,'tempo');assert(active.plan.stages.every(s=>s.options.every(t=>['raid','stash'].includes(t.type)&&t.kind==='gang')));assert.notEqual(active.plan.hero,'Текущий персонаж');
  assert.equal(await page.locator('.uw-stage.is-locked').count(),1);assert.equal(await page.locator('.uw-scene').count(),1);assert.match(await page.locator('.uw-stage.is-locked').textContent(),/Раскроется по результату/);
  const title=await page.locator('.uw-card h4').innerText();
  await page.locator('.uw-map').click();await page.locator('.atlas-viewport').waitFor({state:'visible',timeout:30000});
  if(name==='mobile')await page.locator('#mobile-menu').click();
  await page.locator('#main-nav [data-view=underworld]').click();
  await page.locator('.uw-active').waitFor();assert.equal(await page.locator('.uw-card h4').innerText(),title);
  await page.locator('[data-uw-action=unavailable]').click();const reserve=await get();assert.equal(reserve.active.index,0);assert.equal(reserve.active.attempt,1);
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-active').waitFor();
  assert.equal((await get()).active.plan.id,reserve.active.plan.id);assert.equal((await get()).active.attempt,1);
  await page.locator('[data-uw-action=partial]').click();assert.equal((await get()).active.index,2);assert.match(await page.locator('.uw-scene').innerText(),/План Б/i);
  if(name==='mobile'){const geo=await page.locator('.uw-card').evaluate(e=>({bottom:e.getBoundingClientRect().bottom,width:e.getBoundingClientRect().width,sideTop:e.nextElementSibling.getBoundingClientRect().top,sideWidth:e.nextElementSibling.getBoundingClientRect().width,view:document.documentElement.clientWidth,scroll:document.body.scrollWidth}));assert(geo.sideTop>=geo.bottom&&Math.abs(geo.sideWidth-geo.width)<2&&geo.scroll<=geo.view,'mobile timeline must not overlap or overflow');}
  for(let i=0;i<7&&(await get()).active;i++){await page.locator('[data-uw-action=success]').click();}
  assert.equal((await get()).active,null);assert.equal((await get()).history.length,1);assert.equal((await get()).history[0].status,'partial');assert.equal(await page.locator('.uw-history').count(),1);await page.locator('.uw-campaign-archive>summary').click();
  const history=await page.locator('.uw-history').evaluate(e=>e.getBoundingClientRect().height);
  assert(history<=59,'archive row is compact '+history);
  if(name==='mobile'){const geo=await page.evaluate(()=>({header:document.querySelector('body>aside').getBoundingClientRect().bottom,brand:document.querySelector('.uw-brand').getBoundingClientRect().top}));assert(geo.brand>=geo.header-1,'archive heading must not overlap navigation '+JSON.stringify(geo));}
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1'))),baseline,'Underworld must not modify existing progress');
  const compact=await page.locator('.uw-rules').evaluate(e=>({h:e.getBoundingClientRect().height,summary:e.querySelector('summary').getBoundingClientRect().height}));assert(compact.h<=48&&compact.summary<=46,'closed admission disclosure is one compact row '+JSON.stringify(compact));await page.locator('.uw-rules summary').click();assert(await page.locator('.uw-rules').evaluate(e=>e.open));
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),chapterFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await choose('pursuit');
  assert((await get()).active.escape);await page.locator('.uw-pursuit').waitFor();
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-pursuit').waitFor();
  await page.locator('[data-uw-action=success]').click();assert.equal((await get()).active.index,2);assert.equal((await get()).active.log[0].escape,'escaped');assert.equal((await get()).history.length,1);
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),chapterFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  const exposedBefore=(await get()).active.plan.stages[0].options[0].key;await choose('exposed');await page.locator('.uw-exposed').waitFor();assert((await get()).active.exposed);assert.equal((await get()).active.plan.stages[0].options[0].key,exposedBefore);
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-exposed').waitFor();await page.locator('[data-uw-action=success]').click();assert.equal((await get()).active.index,2);assert.equal((await get()).active.log[0].exposed,'rerouted-clear');assert.match(await page.locator('.uw-scene').innerText(),/План Б/i);
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),chapterFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  const firstContactTarget=await page.locator('.uw-card h4').innerText();await page.locator('[data-uw-action=shift]').click();assert((await get()).active.shifted);assert.equal((await get()).active.index,0);assert.equal((await get()).active.xp,0);assert.equal(await page.locator('.uw-card h4').innerText(),firstContactTarget);assert.match(await page.locator('.uw-card h3').innerText(),/Новая директива/);
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});assert.equal(await page.locator('[data-uw-action=shift]').count(),0);assert.equal(await page.locator('.uw-card h4').innerText(),firstContactTarget);
  const report=page.locator('.uw-report');await report.waitFor();
  assert.equal(await report.locator('.uw-report-final button').count(),3);
  assert.deepEqual(await report.locator('.uw-report-final b').allTextContents(),['Выполнено','С нарушением','Провалено']);
  assert.match(await report.locator('.uw-report-events').textContent(),/Розыск после цели/);await report.locator('.uw-events-disclosure summary').click();
  assert.equal(await report.locator('[data-uw-action=exposed]').count(),0);
  assert.match(await report.locator('[data-uw-action=unavailable]').innerText(),/резерв без штрафа/);
  const reportGeometry=await report.evaluate(e=>{const box=e.getBoundingClientRect(),buttons=[...e.querySelectorAll('button')],final=[...e.querySelectorAll('.uw-report-final button')];return {width:box.width,overflow:buttons.some(b=>{const r=b.getBoundingClientRect();return r.left<box.left-1||r.right>box.right+1||b.scrollWidth>b.clientWidth+1}),tops:final.map(b=>Math.round(b.getBoundingClientRect().top)),heights:final.map(b=>b.getBoundingClientRect().height)}});
  assert(!reportGeometry.overflow,'reports must not clip or overflow '+JSON.stringify(reportGeometry));
  assert(reportGeometry.heights.every(x=>x>=44),'touch targets must be at least 44 px');
  assert.equal(new Set(reportGeometry.tops).size,3,'readable vertical result choices on mobile and desktop');
  if(process.env.VR_REPORT_SCREENSHOT_DIR)await report.screenshot({path:process.env.VR_REPORT_SCREENSHOT_DIR+'/report-'+name+'.png'});

  await page.locator('[data-uw-action=success]').click();assert.equal((await get()).active.log[0].firstContact,true);
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),saleChapterFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await choose('sale');await page.locator('.uw-sale').waitFor();await page.locator('[data-uw-action=success]').click();assert.equal((await get()).active.index,3);assert.match(await page.locator('.uw-scene').innerText(),/Сбыт подтверждён/);
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),legacyActive);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-ruleset').waitFor();
  assert.match(await page.locator('.uw-card h3').innerText(),/Пистолет без концентрации/);assert.match(await page.locator('.uw-ruleset').innerText(),/Без концентрации/);
  const mid=(await get()).active;await page.locator('[data-uw-action=replace-rule]').click();
  assert.match(await page.locator('.uw-ruleset').innerText(),/Без концентрации/);assert.equal(await page.locator('[data-uw-action=replace-rule]').count(),0);
  const held=await get();assert.equal(held.active.plan.id,mid.plan.id);assert.equal(held.active.index,mid.index);assert.equal(held.active.xp,mid.xp);assert.equal(held.xp,360);assert.equal(held.history[0].id,'UW-1GTD4AG');
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-ruleset').waitFor();
  assert.match(await page.locator('.uw-ruleset').innerText(),/Без концентрации/);assert.equal(await page.locator('[data-uw-action=replace-rule]').count(),0);
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),saleFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await choose('sale');await page.locator('.uw-sale').waitFor();assert((await get()).active.sale);
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-sale').waitFor();await page.locator('[data-uw-action=success]').click();
  const saleResult=await get();assert.equal((saleResult.active?.log.at(-1)||saleResult.history.at(-1).log.at(-1)).sale,'sold');
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),reloadFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  assert.match(await page.locator('.uw-ruleset').innerText(),/Автоматическая перезарядка самой игрой не считается нарушением/);
  const oldRule=await page.locator('.uw-ruleset').innerText();
  await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  assert.equal(await page.locator('.uw-ruleset').innerText(),oldRule);
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),lootFallbackFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
  await choose('loot-missing');
  const actualLoot=await get(),lootLog=actualLoot.active?.log.at(-1)||actualLoot.history.at(-1).log.at(-1);
  assert.equal(lootLog.loot,'unavailable');assert.equal(lootLog.type,'raid');assert.equal(lootLog.status,'success');
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),rangeFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-card').waitFor();
  const replacedRange=await get();assert(replacedRange.active.plan.street);assert(U.streetPlan(replacedRange.active.plan));assert.equal(replacedRange.xp,rangeFixture.xp+rangeFixture.active.xp);assert.equal(replacedRange.history.at(-1).status,'superseded');assert.doesNotMatch(await page.locator('.uw-card').innerText(),/Shooting Range|Полевой экзамен в тире/);
  const mapKey=await page.locator('.uw-map').getAttribute('data-map');assert.match(mapKey,/^gang:/);
  await page.locator('.uw-map').click();await page.locator('.atlas-viewport').waitFor({state:'visible',timeout:30000});
  assert.equal(await page.evaluate(()=>location.hash),'#atlas','new active goal maps to a gang pin');
  if(name==='mobile')await page.locator('#mobile-menu').click();
  await page.locator('#main-nav [data-view=underworld]').click();
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),fixedCrimeFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-card').waitFor();
  const crimeName=U.current(fixedCrimeFixture.active).title;
  assert.match(await page.locator('.uw-map').getAttribute('data-map'),/^find:uw-crime-/);
  await page.locator('.uw-map').click();await page.locator('.atlas-viewport').waitFor({state:'visible',timeout:30000});
  await page.locator('.atlas-card-host').waitFor({state:'visible',timeout:30000});assert.match(await page.locator('.atlas-card-host').innerText(),/UNDERWORLD/);assert((await page.locator('.atlas-card-host').innerText()).includes(crimeName));
  if(name==='mobile')await page.locator('#mobile-menu').click();
  await page.locator('#main-nav [data-view=underworld]').click();
  await page.evaluate(m=>localStorage.setItem('vice-route-underworld-v1',JSON.stringify(m)),dynamicCrimeFixture);await page.reload();await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});await page.locator('.uw-card').waitFor();
  assert.equal(await page.locator('.uw-map').count(),0);
  assert.match(await page.locator('.uw-card').innerText(),/Динамическая игровая возможность/);
  const oldDynamic=(await get()).active;
  await page.locator('[data-uw-action=unavailable]').click();
  const fixedReserve=(await get()).active;assert.equal(fixedReserve.index,oldDynamic.index);assert(!U.current(fixedReserve).dynamic);assert.equal(fixedReserve.xp,oldDynamic.xp);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1'))),baseline,'crime generator never changes normal checklist progress');
  assert.deepEqual(errors,[],'page errors in '+name);await page.close();console.log('UNDERWORLD_BROWSER_PASS',name);
 }
}finally{await browser.close()}
