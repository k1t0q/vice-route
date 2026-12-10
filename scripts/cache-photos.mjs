import vm from 'node:vm';
import {readFileSync,writeFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8');
const ctx=vm.createContext({window:{}});
for(const [,attrs,body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=attrs.match(/\bsrc="([^"]+)"/);
 if(!src && !body.includes('window.GUIDE')&&!body.includes('GuideCore'))continue;
 if(!src&&body.includes('window.vicePhoto=function'))continue;
 vm.runInContext(src?readFileSync(src[1].split('?')[0],'utf8'):body,ctx);
 if(ctx.window.GuideCore)break;
}
const g=ctx.window.GUIDE;
if(!g)throw Error('Missing guide');
const images=new Map();
function add(url,source){if(typeof url==='string'&&url.startsWith('https://'))images.set(url,typeof source==='string'&&source.startsWith('https://')?source:new URL(url).origin+'/')}
for(const o of ['finds','gangs','missions','secretIndex'].flatMap(k=>g[k]||[])){
 for(const p of o.photos||[])add(p.url,p.source);
 add(o.trackerImage,o.sourceUrl);
}
writeFileSync('/tmp/vice-photo-urls.json',JSON.stringify([...images]));
console.log(images.size+' unique photos');
