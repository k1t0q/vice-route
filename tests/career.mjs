import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../assets/career.js',import.meta.url),'utf8'),html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const writes=new Map(),window={localStorage:{getItem:k=>writes.get(k)||null,setItem:(k,v)=>writes.set(k,v)},document:{getElementById:()=>null}};
vm.runInNewContext(js,{window});
const C=window.ViceCareer,make=levels=>levels.map((level,i)=>({id:'c'+i,title:'Card '+i,level}));
const now='2026-12-08T12:00:00.000Z';
for(let n=0;n<=60;n++){const cards=make(Array.from({length:12},(_,i)=>Math.min(5,Math.max(0,n-i*5))));const s=C.stats(cards);assert.equal(s.count,n);assert.equal(s.total,60);assert.equal(s.percent,Math.floor(n*100/60));assert.equal(s.rank,Math.floor(n/12))}
const old=C.collect(make([5,2,0,0,0]),{},true,false,now);assert.equal(old.stats.rank,1);assert.equal(old.earned['rank:1'],null);assert.equal(old.earned['level:c0:5'],null);assert.equal(old.events.length,0);
const next=C.collect(make([5,5,0,0,0]),old.earned,false,true,now);assert.equal(next.earned['rank:2'],now);assert.equal(next.earned['level:c1:3'],now);assert.equal(next.earned['rank:1'],null);assert.equal(next.events.length,4);
const undone=C.collect(make([0,0,0,0,0]),next.earned,false,true,now);assert.equal(undone.stats.rank,0);assert.equal(undone.earned['rank:2'],now);assert.equal(undone.events.length,0);
const synced=C.collect(make([5,5,5,0,0]),next.earned,false,false,now);assert.equal(synced.earned['rank:3'],null);assert.equal(synced.events.length,0);
const repeat=C.collect(make([5,5,0,0,0]),next.earned,false,true,now);assert.equal(repeat.events.length,0);
C.refresh(make([0,0,0,0,0]));C.refresh(make([5,0,0,0,0]),true);assert(writes.has('vice-route-career-v1'));assert(!writes.has('vice-route-v1'));
const saved=C.backup();assert(saved.earned['rank:1']);C.restore({earned:{'rank:1':null,'rank:2':now}});assert.equal(C.backup().earned['rank:1'],saved.earned['rank:1']);assert.equal(C.backup().earned['rank:2'],now);
assert(C.render(make([5,0,0,0,0])).includes('Карьерные награды'));assert.equal(new Set([1,2,3,4,5].map(n=>C.art(n))).size,5);
assert(html.includes('let atlasSecretExpanded=false;'));
const atlas=html.match(/function atlasRows\(\)[^\n]+/)[0],context=vm.createContext({G:{finds:[{id:'a',name:'A',catalogActive:true,catalogGroup:'Машины'},{id:'b',name:'B',catalogActive:true,catalogGroup:'Машины'},{id:'c',name:'C',catalogActive:true,catalogGroup:'Тату-салоны',browseOnly:true},{id:'d',name:'D',catalogActive:true,catalogGroup:'Салоны красоты',browseOnly:true}]},state:{items:{a:'done',c:'done'}},category:'Все',query:'',findOnly:'Найдено',window:{VICE_CATALOG:{groups:['Машины','Тату-салоны','Салоны красоты']}},activeSecretRoute:()=>null,statBySecret:new Set(),statMap:[],communityMoved:{},atlasSalonSelection:{},atlasSecretSelection:null,atlasSecretOptions:()=>[],atlasMarkDone:o=>o.id==='a'});
vm.runInContext(html.slice(html.indexOf('function atlasRowsBase(){'),html.indexOf('\nfunction atlasRows(){')),context);context.view='career';vm.runInContext(atlas,context);assert.equal(vm.runInContext("atlasRows().map(r=>r.o.id).join(',')",context),'a');vm.runInContext("findOnly='Все'",context);assert.equal(vm.runInContext("atlasRows().length",context),4);
const links=html.match(/function glitchLinks\(g\)[^\n]+/)[0],lc=vm.createContext({a:(url,label)=>url.includes('allow.test')?'<a href="x">'+label+'</a>':'<span>'+label+'</span>'});vm.runInContext(links,lc);assert.equal(vm.runInContext("glitchLinks({source:'https://other.test',video:'https://other.test'})",lc),'');assert.equal(vm.runInContext('glitchLinks({})',lc),'');assert(vm.runInContext("glitchLinks({source:'https://allow.test'})",lc).includes('Материалы и гайд'));
assert(html.includes('id="vr-startup"'));assert(html.includes('window.VRBoot?.ready()'));assert(html.includes('id="vr-career-head"'));
for(let rank=0;rank<=5;rank++){const order=Array.from(C.rankOrder(rank));assert.equal(order.length,5);assert.equal(new Set(order).size,5);assert.equal(order[2],Math.max(1,rank));}
const featured=C.render(make([5,0,0,0,0]));assert.equal((featured.match(/class="vr-rank-emblem"/g)||[]).length,5);assert.equal((featured.match(/vr-career-rank [^"]*featured/g)||[]).length,1);assert.equal((featured.match(/role="switch"/g)||[]).length,0);
assert.equal(C.clean({prefs:{sound:false,motion:false}}).prefs.sound,true);
assert.equal(C.clean({prefs:{sound:false,motion:false}}).prefs.motion,true);
for(let n=1;n<=5;n++){const svg=C.art(n);assert(svg.includes('class="vr-rank-numeral"'));assert(!svg.includes('<text '));}
assert(html.includes('class="vr-achievement-collection"'));
assert(html.indexOf("window.ViceCareer?.render(cards)")<html.indexOf('<div class="ach-summary">',html.indexOf("function renderAchievements(")));
assert.equal(C.date('level:c0:1',true).includes('дата неизвестна'),false);
const css=readFileSync(new URL('../assets/career.css',import.meta.url),'utf8');assert(css.includes('grid-column:1/-1;grid-row:1'));assert(css.includes('vr-halo-orbit'));assert(css.includes('body aside .vr-rank-head.is-legend{background:none!important;border:0!important'));
const legend=C.art(5),lockedLegend=C.art(5,true);assert(legend.includes('vr-legend-art')&&lockedLegend.includes('vr-legend-art'));assert(legend.includes('#ff8bc9'));assert(lockedLegend.includes('#80798c'));assert(!C.art(4).includes('vr-legend-art'));assert(legend.includes('vr-emblem-sheen'));
for(let n=1;n<=5;n++){for(const locked of [false,true]){const svg=C.art(n,locked);assert(svg.includes('data-wing-tier="'+n+'"'));assert.equal((svg.match(/data-wing-feather=/g)||[]).length,2*n);assert(svg.includes('translate(120 0) scale(-1 1)'));assert(svg.includes('viewBox="-8 0 136 132"'));}}
assert(C.art(5).includes('class="vr-legend-monogram" transform="translate(-2.5 0)"'));
assert(html.includes('id="vr-mobile-compact"'));assert(html.includes('grid-template-columns:repeat(6,minmax(0,1fr))'));assert(html.includes('main>#filters:empty'));assert(css.includes('.vr-career-rank.locked .vr-rank-emblem .vr-legend-art'));assert(!lockedLegend.includes('#fff8e9'));
console.log('Career ranks, dates, backup, undo, map filters, placeholders and startup hooks passed.');
