import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.VR_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const url=process.env.VR_TEST_URL||'http://127.0.0.1:8765/';
try {
 for(const c of [{width:1440,height:900},{width:390,height:844,isMobile:true,hasTouch:true}]){
  const p=await browser.newPage({viewport:{width:c.width,height:c.height},isMobile:!!c.isMobile,hasTouch:!!c.hasTouch,deviceScaleFactor:1,reducedMotion:'reduce'});
  await p.route('https://**/*',r=>r.abort());await p.goto(url+'?atlas=next#atlas',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.VRAtlasNext);
  assert.equal(await p.locator('#vr-next [data-act="plus"],#vr-next [data-act="minus"]').count(),0);
  const zoom=()=>p.evaluate(()=>VRAtlasNext.inspect().map.zoom);
  const before=await zoom();
  if(c.isMobile){
   const session=await p.context().newCDPSession(p);
   const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
   await touch('touchStart',[[150,350],[240,350]]);
   for(let i=1;i<=5;i++){await touch('touchMove',[[150-i*10,350],[240+i*10,350]]);await p.waitForTimeout(22)}
   await touch('touchEnd',[]);
   await p.waitForFunction(z=>VRAtlasNext.inspect().map.zoom>z+.2,before,{timeout:5000});
   await p.waitForTimeout(350);const enlarged=await zoom();
   await touch('touchStart',[[100,350],[290,350]]);
   for(let i=1;i<=5;i++){await touch('touchMove',[[100+i*10,350],[290-i*10,350]]);await p.waitForTimeout(22)}
   await touch('touchEnd',[]);
   await p.waitForFunction(z=>VRAtlasNext.inspect().map.zoom<z-.2,enlarged,{timeout:5000});
  }else{
   await p.mouse.move(720,440);await p.mouse.wheel(0,-500);await p.waitForTimeout(600);const enlarged=await zoom();assert(enlarged>before,`wheel zoom in: ${before} -> ${enlarged}`);await p.mouse.wheel(0,500);await p.waitForTimeout(600);assert(await zoom()<enlarged,`wheel zoom out: ${enlarged} -> ${await zoom()}`);
   const prior=await zoom();await p.locator('.vn-leaflet').focus();await p.keyboard.press('=');await p.waitForFunction(z=>VRAtlasNext.inspect().map.zoom>z,prior,{timeout:5000});
  }
  await p.waitForTimeout(600);await p.locator('.vn-toolrail [data-act="fit"]').click();await p.waitForFunction(z=>VRAtlasNext.inspect().map.zoom<z,before,{timeout:5000});
  console.log('PASS',c.width+'x'+c.height,'no zoom buttons; '+(c.isMobile?'two-finger pinch in/out':'wheel in/out and keyboard')+'; fit');await p.close();
 }
}finally{await browser.close()}
