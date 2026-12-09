import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--no-sandbox']});
try{
for(const [width,height] of [[390,844],[430,932],[320,568]]){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 await page.goto('http://127.0.0.1:8765/#tattoos');
 await page.locator('#vr-startup').waitFor({state:'hidden',timeout:30000});
 await page.waitForSelector('.appearance-workspace.is-intro');
 const measure=()=>page.evaluate(()=>{const w=document.querySelector('.appearance-workspace'),s=w.querySelector('.appearance-stage'),p=w.querySelector('.appearance-catalog'),t=w.querySelector('.appearance-tabs'),i=s.querySelector('img[data-hero-still]'),v=s.querySelector('video[data-hero-video]');const r=e=>{const x=e.getBoundingClientRect();return {y:x.y,h:x.height,b:x.bottom}};return {w:r(w),s:r(s),p:r(p),t:r(t),i:r(i),iv:getComputedStyle(i).visibility,vv:getComputedStyle(v).visibility}});
 const near=(a,b,msg)=>assert(Math.abs(a-b)<3,msg+': '+a+' vs '+b);
 let q=await measure();near(q.s.y,q.w.y,'intro top');near(q.s.h,q.w.h,'intro stage height');near(q.i.h,q.s.h,'intro image height');
 await page.locator('[data-appearance-hero="jason"]').click();
 await page.waitForFunction(()=>{const w=document.querySelector('.appearance-workspace');return !w.classList.contains('is-intro')&&!w.classList.contains('is-transitioning')},{timeout:15000});
 q=await measure();near(q.s.y,q.w.y,'selected top');near(q.s.b,q.p.y,'stage meets catalog');near(q.t.b,q.s.b,'navigation bottom');assert(!(q.iv==='visible'&&q.vv==='visible'),'duplicate layers');
 await page.locator('[data-appearance-home]').click();await page.waitForSelector('.appearance-workspace.is-intro',{timeout:15000});q=await measure();near(q.s.h,q.w.h,'return full stage');
 console.log('PASS mobile '+width+'x'+height);await page.close();
}
}finally{await browser.close()}
