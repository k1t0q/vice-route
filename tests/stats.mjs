import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const html=read('index.html').toString();
const context=vm.createContext({window:{}});
vm.runInContext(read('data/stat-map.js').toString(),context);
const points=context.window.VICE_STAT_POINTS;
assert.equal(points.main.length,13);
assert.equal(points.meditations.length,10);
assert.equal(points.meditations.reduce((n,spot)=>n+spot[5].length,0),18);
assert.equal(new Set([...points.main.map(x=>x[0]),...points.meditations.map(x=>x[0])]).size,23);
for(const key of ['berry','hell','ufo','flush','bunker','mill','mushroom','iguana','griffin','rodgers','meditation','rum','merman','steroids']){
 const ext=['rum','merman','steroids'].includes(key)?'jpg':'webp',img=read('assets/stat-photos/'+key+'.'+ext);
 assert(img.length>4000,key+' photograph missing');
}

const guideContext=vm.createContext({window:{}});
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=m[1].match(/src="([^"]+)"/);
 vm.runInContext(src?read(src[1].split('?')[0]).toString():m[2],guideContext);
 if(guideContext.window.GuideCore)break;
}
vm.runInContext(read('data/stat-map.js').toString(),guideContext);
guideContext.G=guideContext.window.GUIDE;
guideContext.statExtraData=JSON.parse(html.match(/const statExtraData=(\[.*?\]);/)[1]);
vm.runInContext("for(const o of statExtraData){G.sources[o.source]=o.guideUrl;if(!G.secrets.some(x=>x.id===o.id))G.secrets.push(o)}",guideContext);
vm.runInContext(html.slice(html.indexOf('const STAT_PHOTOS='),html.indexOf('const labels=',html.indexOf('const STAT_PHOTOS='))),guideContext);
assert.equal(vm.runInContext('G.secrets.filter(s=>s.stat&&s.photo).length',guideContext),14,'all existing progress IDs have images');
assert.equal(vm.runInContext('statMap.filter(o=>statBySecret.has(o.secretId)&&Number.isFinite(o.catalogMap?.x)&&Number.isFinite(o.catalogMap?.y)).length',guideContext),23,'all map points have coordinates and parent cards');
assert(html.includes("category==='Все'?window.VICE_CATALOG.groups.filter(c=>c!=='Характеристики')"),'stats must be off by default');
assert(html.includes('meditationMark(o,hero)'),'character marks must render on map');
assert(html.includes("if(kind==='stat')card=statMapCard(o)"),'map cards must share stat progress');
console.log('Passed: 14 local photos, 23 map places, 18 meditation marks and independent map category.');
