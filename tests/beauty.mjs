import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {strict as assert} from 'node:assert';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),html=read('index.html'),context=vm.createContext({window:{}});
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){const src=m[1].match(/src="([^"]+)"/);vm.runInContext(src?read(src[1].split('?')[0]):m[2],context);if(context.window.GuideCore)break}
const {VICE_BEAUTY:b,GUIDE:g}=context.window,audit=JSON.parse(read('data/beauty-audit.json'));
assert.equal(b.salons.length,18);assert.equal(new Set(b.salons.map(s=>s.id)).size,18);assert.equal(b.items.length,418);assert.equal(new Set(b.items.map(t=>t.id)).size,418);
assert.equal(b.items.filter(t=>t.part==='hair').length,190);assert.equal(b.items.filter(t=>t.part==='beard').length,39);
for(const s of b.salons){assert(s.browseOnly&&s.catalogActive);const a=audit.salons.find(a=>a.id===s.id);assert.equal(s.catalogMap.x,Math.round(((a.sourceX/3+635)*8-16384)*1000)/1000);assert.equal(s.catalogMap.y,Math.round((16384-(a.sourceY/3+635)*8)*1000)/1000);for(const who of ['jason','lucia'])assert(b.items.some(t=>t.who===who&&t.image&&(t.allSalons||t.salons.includes(s.id))),s.id+': hero preview missing')}
for(const t of b.items){assert(t.allSalons||t.salons.length,t.id+': inaccessible catalog item');for(const id of t.salons)assert(b.salons.some(s=>s.id===id));assert(t.source&&t.name);if(t.image){const bytes=readFileSync(new URL('../'+t.image,import.meta.url));assert.equal(bytes.subarray(0,4).toString(),'RIFF',t.id);assert.equal(bytes.subarray(8,12).toString(),'WEBP',t.id)}else assert(audit.missingPhoto.some(a=>a.id===t.id),'missing photo must be explicitly audited')}
assert(g.finds.filter(f=>f.cat==='Тату-салоны').every(f=>f.browseOnly));assert(!html.includes('Салон проверен'));
const scope=vm.createContext({G:g,state:{items:Object.fromEntries(g.finds.filter(f=>f.browseOnly).map(f=>[f.id,'done']))},category:['Тату-салоны','Салоны красоты'],findOnly:'Не найдено',query:''});for(const name of ['atlasRowsBase','atlasRows','hideoutRows'])vm.runInContext(html.match(new RegExp('function '+name+'\\([^\\n]+'))[0],scope);assert.equal(vm.runInContext('atlasRows().length',scope),29,'legacy salon marks must never hide browsing catalogs');
console.log(`Passed: 18 salon positions, 418 unique styles/services, ${audit.withLocalPhoto} local photos, explicit missing-photo states, both heroes and completion-free salon browsing.`);
