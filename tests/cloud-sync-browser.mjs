import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),{chromium}=require('playwright'),Core=require('../assets/sync-core.js');
const worker=(await import('../server/sync-worker.mjs')).default;
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../server/sync-schema.sql',import.meta.url),'utf8'));
const DB={prepare(sql){let params=[];return {bind(...values){params=values;return this},async first(){return db.prepare(sql).get(...params)||null},async run(){return {meta:db.prepare(sql).run(...params)}}}},async batch(stmts){db.exec('BEGIN');try{const results=[];for(const s of stmts)results.push(await s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}};
const env={DB,REQUEST_LIMIT:{limit:async()=>({success:true})},PAIR_LIMIT:{limit:async()=>({success:true})}};
const endpoint='https://vice-route-sync.nikitinrf.workers.dev',origin='https://k1t0q.github.io';
const token=(await (await worker.fetch(new Request(endpoint+'/v1/create',{method:'POST',headers:{Origin:origin},body:'{}'}),env)).json()).token;
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),ctx=vm.createContext({window:{},matchMedia:()=>({matches:false})});
for(const s of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=s[1].match(/\bsrc="([^"]+)"/);
 if(!src&&s[2].includes('window.VRBootCoverUrl=')&&s[2].includes('document.head.append(preload)'))continue;
 vm.runInContext(src?readFileSync(new URL('../'+src[1].split('?')[0],import.meta.url),'utf8'):s[2],ctx);
 if(ctx.window.GuideCore)break;
}
vm.runInContext(readFileSync(new URL('../assets/underworld.js',import.meta.url),'utf8'),ctx);
const U=ctx.window.VRUnderworld,G=ctx.window.GUIDE,C=ctx.window.GuideCore;
const progress={items:Object.fromEntries(G.finds.map(x=>[x.id,'done'])),missions:Object.fromEntries(C.storyRoute(G).map(x=>[x.id,true])),notes:{},counters:{},queue:[],current:'swamped',schema:2};
const m=Core.copy(U.start(U.clean(null),U.generate(G,progress,U.clean(null),500)));
const legacyMeta={version:1,token,clock:0,records:{},pending:{},snapshot:Core.flatten(progress),imported:true};
const browser=await chromium.launch({...(process.env.VR_CHROMIUM_PATH?{executablePath:process.env.VR_CHROMIUM_PATH}:{}),args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
async function device(name,opts,operations){
 const page=await browser.newPage({...opts,serviceWorkers:'block',reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(name+': '+e.message));
 await page.route('https://**/*',async r=>{
  const req=r.request();if(!req.url().startsWith(endpoint+'/'))return r.abort();
  const headers=new Headers(req.headers());headers.set('Origin',origin);
  const response=await worker.fetch(new Request(req.url(),{method:req.method(),headers,...(req.postData()?{body:req.postData()}:{})}),env);
  await r.fulfill({status:response.status,headers:{...Object.fromEntries(response.headers),'access-control-allow-origin':new URL(process.env.VR_TEST_URL||'http://127.0.0.1:8765').origin},body:await response.text()});
 });
 await page.addInitScript(({progress,operations,legacyMeta})=>{
  if(!localStorage.getItem('vice-route-sync-v1')){localStorage.setItem('vice-route-v1',JSON.stringify(progress));localStorage.setItem('vice-route-underworld-v1',JSON.stringify(operations));localStorage.setItem('vice-route-sync-v1',JSON.stringify(legacyMeta));}
 },{progress,operations,legacyMeta});
 await page.goto((process.env.VR_TEST_URL||'http://127.0.0.1:8765')+'/#underworld',{waitUntil:'domcontentloaded'});
 await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
 await page.locator('#sync-open[data-status=synced]').waitFor({timeout:15000}).catch(async e=>{console.error(name,'status',await page.locator('#sync-open').getAttribute('data-status'),'message',await page.locator('[data-sync-message]').textContent(),'errors',errors);throw e});
 return page;
}
const current=page=>page.evaluate(()=>window.VRUnderworld.load());
async function sync(page){await page.locator('#sync-open').click();await page.locator('[data-sync-now]').click();await page.locator('#sync-dialog[aria-busy=true]').waitFor({state:'hidden',timeout:30000});await page.locator('[data-sync-close]').click();await page.locator('#sync-open[data-status=synced]').waitFor({timeout:30000})}
try{
 const mobile=await device('mobile',{viewport:{width:390,height:844},isMobile:true,hasTouch:true},Core.copy(U.clean(null)));
 assert.equal((await current(mobile)).active,null);
 const pc=await device('desktop',{viewport:{width:1440,height:900}},m);
 await sync(mobile);assert.deepEqual(await current(mobile),m);assert.equal(await mobile.locator('.uw-active').count(),1);
 assert.equal(await mobile.locator('.uw-card h4').innerText(),await pc.locator('.uw-card h4').innerText());
 const baseline=await mobile.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1')));
 // Report a real in-game phase using the interface, not direct storage mutation.
 await pc.locator('[data-uw-action=shift]').click();await sync(pc);await sync(mobile);
 const shifted=await current(pc);assert(shifted.active.shifted);assert.deepEqual(await current(mobile),shifted);assert.match(await mobile.locator('.uw-card h3').innerText(),/Новая директива/);
 await mobile.locator('[data-uw-action=success]').click();await sync(mobile);await sync(pc);assert.deepEqual(await current(pc),await current(mobile));
 assert.deepEqual(await mobile.evaluate(()=>JSON.parse(localStorage.getItem('vice-route-v1'))),baseline);
 assert.deepEqual(errors,[]);console.log('UNDERWORLD_SYNC_BROWSER_PASS desktop and mobile, actual report actions, old linked metadata, rendered remote state, normal progress preserved');
}finally{await browser.close();db.close()}
