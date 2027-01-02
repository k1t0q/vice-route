import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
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
assert(loader.includes("atlas-reference.js?v=22"));
assert(!JSON.stringify(guides).includes('atlas-reference-mission-steps/'));
console.log('PASS',Object.keys(guides).length,'mission guides,',phases,'checkpoints, public photo assets, native sync and operations, independent classic entry');
const facts=JSON.parse(read('data/atlas-reference-vehicle-facts.json'));
const menu=JSON.parse(read('data/atlas-next-game-menu.json')).vehicles;
const byId=new Map(menu.map(v=>[v.id,v]));
for(const [id,f] of Object.entries(facts.models)){
 assert(byId.has(id),'Unknown vehicle '+id);
 for(const field of ['roadScore','dirtScore'])if(f[field]!=null)assert(Number.isInteger(f[field])&&f[field]>=0&&f[field]<=1000,id+' score out of range');
 if(f.tracker!=null)assert(['none','standard','advanced'].includes(f.tracker));
 if(f.keyCloner!=null)assert.equal(typeof f.keyCloner,'boolean');
}
const groups=['Race Bikes','Ultra-Luxe'];
for(const name of groups){const land=menu.filter(v=>v.class===name&&Number.isFinite(v.ratings?.Speed));for(const v of land)assert(Number.isInteger(facts.models[v.id]?.roadScore),v.name+' missing verified overall road rating')}
assert(app.includes("'vehicle-group':vehicleGroupPanel"));
assert(app.includes('function settleDrawer(')&&!app.includes('function settleHome('));
console.log('PASS',Object.keys(facts.models).length,'validated vehicle fact records; scored land vehicles in the two reported sets; shared drawer');

assert(reference.includes('atlas-reference-basemap.js')&&reference.includes('atlas-reference-leaflet.js'));assert(!classic.includes('atlas-reference-basemap.js'));assert(read('assets/atlas-reference-map.js').includes('root.ViceAtlas.create('));console.log('PASS Reference uses generated classic map engine; main entry unchanged');

const markerManifest=JSON.parse(read('assets/reference-icons/manifest.json'));assert(Object.keys(markerManifest).length>=50);for(const [name,entry] of Object.entries(markerManifest)){const file='assets/reference-icons/'+name+'.webp';assert(fs.existsSync(file),file);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),entry.sha256,name+' artwork integrity');assert(entry.source&&entry.changes)}assert(fs.existsSync('assets/reference-icons/sprite.webp'));console.log('PASS licensed reference marker artwork and sprite integrity');
