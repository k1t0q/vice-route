/* Fetch and encode map files away from the UI thread. Cache entries have no TTL. */
'use strict';
let mobile=false;let store,base,visible=true,resumeAt=Date.now()+2000,failed=false,manifest=[],completed=new Set(),total=0,done=0,lastStatus=0,encoding=false,finished=false;
const queue=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function status(force=false){if(!force&&Date.now()-lastStatus<400)return;lastStatus=Date.now();self.postMessage({type:'status',percent:total?done/total*100:0,ready:manifest.length>0&&completed.size===manifest.length,failed,finished})}
async function write(key,response){if(failed)return false;try{await store.put(key,response);return true}catch{failed=true;status(true);return false}}
async function encode(){if(encoding)return;encoding=true;while(queue.length){while(!failed&&(!visible||Date.now()<resumeAt))await wait(250);const job=queue.shift();try{if(!failed&&typeof OffscreenCanvas==='function'){const canvas=new OffscreenCanvas(job.bitmap.width,job.bitmap.height);canvas.getContext('2d').drawImage(job.bitmap,0,0);const blob=await canvas.convertToBlob({type:'image/png'});await write(job.key,new Response(blob,{headers:{'Content-Type':'image/png'}}))}}catch{}finally{job.bitmap.close();self.postMessage({type:'saved',key:job.key})}}encoding=false}
async function preload(){
 let cursor=0,work=manifest,missed=[];
 async function next(){while(cursor<work.length&&!failed){while(!visible||Date.now()<resumeAt||queue.length||encoding)await wait(250);if(cursor>=work.length||failed)break;const item=work[cursor++],key=new URL(item.path,base).href;if(completed.has(key))continue;try{const response=await fetch(key,{cache:'force-cache',priority:'low'});if(response.ok&&await write(key,response)){completed.add(key);done+=item.bytes;status()}else missed.push(item)}catch{missed.push(item)}}}
 await Promise.all(mobile?[next()]:[next(),next()]);if(missed.length&&!failed){work=missed;missed=[];cursor=0;await wait(1500);await Promise.all([next(),next()])}finished=true;status(true);
}
self.onmessage=async e=>{
 const msg=e.data;
 if(msg.type==='pause'){resumeAt=Math.max(resumeAt,msg.until);return}
 if(msg.type==='visible'){visible=msg.visible;return}
 if(msg.type==='tile'){queue.push(msg);if(store)encode();return}
 if(msg.type!=='start'||store)return;
 try{mobile=!!msg.mobile;base=msg.base;store=await caches.open(msg.cache);encode();manifest=await (await fetch(msg.manifest,{cache:'no-cache'})).json();if(msg.mediumOnly)manifest=manifest.filter(item=>item.path.startsWith('assets/map/'));const keys=new Set((await store.keys()).map(r=>r.url));total=manifest.reduce((n,f)=>n+f.bytes,0);for(const item of manifest){const key=new URL(item.path,base).href;if(keys.has(key)){completed.add(key);done+=item.bytes}}status(true);await preload()}catch{failed=true;status(true)}
};
