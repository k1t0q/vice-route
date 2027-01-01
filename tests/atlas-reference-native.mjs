import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const guides=JSON.parse(read('data/atlas-reference-public-missions.json'));
assert.equal(Object.keys(guides).length,119);
let phases=0;
for(const [id,g] of Object.entries(guides)){
 assert(g.steps?.length>0,id+' missing guide');
 for(const [title,desc,photo] of g.steps){assert(title?.trim(),id+' empty step');phases++;if(photo){assert(photo.startsWith('assets/catalog/atlas-reference-official/'),id+' non-public step photo');assert(fs.existsSync(photo),id+' missing step photo')}}
 if(g.cover){assert(g.cover.credit&&g.cover.source,id+' missing artwork credit');assert(fs.existsSync(g.cover.url),id+' missing cover')}
}
assert(phases>=350);
const classic=read('index.html'),reference=read('reference.html'),loader=read('assets/atlas-next-loader.js'),app=read('assets/atlas-reference.js');
assert(reference.includes('manifest-reference.webmanifest'));
assert(reference.includes('syncEngine:()=>cloudSync'));
assert(reference.includes('syncCapture:()=>cloudSync?.capture()'));
assert(!classic.includes('syncEngine:()=>cloudSync'));
assert(!app.includes("action('legacy-underworld'"));
assert(!app.includes("link('legacy-sync'"));
assert(app.includes("underworld:operationsPanel"));
assert(app.includes("sync:syncPanel"));
assert(loader.includes("atlas-reference.js?v=9"));
assert(!JSON.stringify(guides).includes('atlas-reference-mission-steps/'));
console.log('PASS',Object.keys(guides).length,'mission guides,',phases,'checkpoints, public photo assets, native sync and operations, independent classic entry');
