import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:8765/#atlas',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('.atlas-viewport')?.dataset.renderer==='webgl'||document.querySelector('.atlas-viewport')?.dataset.renderer==='leaflet',{timeout:60000});
 const read=()=>page.evaluate(()=>({style:localStorage.getItem('vice-route-map-style'),camera:localStorage.getItem('vice-route-atlas-camera-v1'),progress:localStorage.getItem('vice-route-v1')}));
 const before=await read();
 const toggle=page.locator('[data-atlas-map-style]');
 await page.locator('[data-atlas-tools-toggle]').click();
 await toggle.click();
 await page.waitForFunction(()=>localStorage.getItem('vice-route-map-style')==='aerial');
 await page.waitForTimeout(3000);
 const after=await read();
 assert.equal(after.progress,before.progress);
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 assert.equal(errors.length,0,errors.join('\n'));
 await toggle.click();
 await page.waitForFunction(()=>localStorage.getItem('vice-route-map-style')==='normal');
 assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 console.log('AERIAL_SWITCH_OK',before,after);
} finally { await browser.close(); }
