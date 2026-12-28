/* VICE ROUTE: UNDERWORLD. Offline, deterministic scenario planner; game state is player-reported. */
(function(root){
'use strict';
const key='vice-route-underworld-v1', VERSION=1;
const types={raid:'Операция',photo:'Досье',scan:'Находка',race:'Испытание',drive:'Маршрут',robbery:'Контракт',recover:'Возврат'};
const results={success:'Выполнено',partial:'С осложнениями',failed:'Провалено',unavailable:'Недоступно'};
const points={raid:120,photo:55,scan:70,race:100,drive:65,robbery:105,recover:110};
const themes=[
 {id:'shadow',name:'Теневая сеть',brief:'Разобраться с сетью притонов и завершить дело без лишнего шума.',steps:['photo','raid','raid','drive'],same:true},
 {id:'echo',name:'Следы прошлого',brief:'Собрать визуальное досье на район и проверить, что скрывается за знакомыми местами.',steps:['photo','scan','raid','raid']},
 {id:'crossroads',name:'Перекрёсток',brief:'Операция на стыке территорий: два независимых игровых эпизода связаны одним маршрутом.',steps:['raid','drive','raid','photo'],multi:true},
 {id:'ghost',name:'Призрачный протокол',brief:'Серия игровых операций, в которой важен чистый результат, а не количество отметок.',steps:['raid','raid','photo','raid'],same:true},
 {id:'horizon',name:'Горизонт',brief:'Разведать район, проехать его через реальные ориентиры и провести заключительную операцию.',steps:['photo','raid','drive','raid']},
 {id:'velocity',name:'Красная линия',brief:'Связать проверенный гоночный заезд, смену района и операцию в свободном мире.',steps:['drive','race','raid','race'],race:true},
 {id:'missing',name:'Пропавший след',brief:'Найти неподтверждённые в твоём профиле ориентиры и проверить ближайшую игровую операцию.',steps:['scan','photo','raid','scan'],scan:true},
 {id:'ledger',name:'Цена риска',brief:'Связать знакомые игровые ограбления с делом по соседнему притону. Цель каждого эпизода независима от добычи предыдущего.',steps:['robbery','raid','robbery','drive'],robbery:true},
 {id:'retrieval',name:'Незакрытые дела',brief:'Вернуться за пропущенной ценностью по проверенным связям каталога и закрыть отдельную операцию неподалёку.',steps:['photo','recover','raid','drive'],recover:true}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=v=>Number.isFinite(v);
const pos=o=>o.catalogMap||o.map||o.onlineMap;
const location=t=>t.kind+':'+t.id;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const string=(v,max=400)=>typeof v==='string'&&v.length>0&&v.length<=max;
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
function profile(G,progress){
 const m=progress?.missions||{},r=G.missions.filter(x=>x.type==='Сюжет'&&m[x.id]);
 const chapter=Math.max(1,...r.map(x=>Number(x.ch)||1));
 return {chapter,partner:!!m.coffee||chapter>=3,endgame:!!m.m159,storyKnown:r.length>0,waink:!!m.m15||chapter>=2};
}
function catalog(G,p){
 const pr=profile(G,p),missions=p?.missions||{},items=p?.items||{},out=[];
 const put=(o,type,extra={})=>{
  const m=pos(o);if(!m||!finite(m.x)||!finite(m.y)||!string(o.id,160))return;
  const kind=['raid','recover'].includes(type)?'gang':'find',photo=o.photos?.[0]?.url||o.image||'';
  if(!photo&&type!=='race')return;
  out.push({key:type+':'+o.id+(extra.event?':'+extra.event.id:'')+(type==='recover'?':'+extra.bonus.id:''),id:o.id,kind,type,title:o.nameRu||o.name||o.title,area:o.region||o.area||'',group:o.group||'',x:m.x,y:m.y,photo,bonus:extra.bonus||null,event:extra.event||null,approach:o.id==='fishing'?'Локация на острове. Для посещения понадобится водный транспорт; если он недоступен, используй запасную точку.':''});
 };
 const early=new Set(['fishing','animals']),mid=new Set(['kingpin','june','cascara','brooks','kolt-stash']),later=new Set(['sunrise','manatee','m7compound','m7grow','palmer']);
 const finds=new Map(G.finds.map(o=>[o.id,o]));
 for(const g of G.gangs){
  if(g.edition!=='base'||g.status!=='guide'||pos(g)?.precision!=='location')continue;
  const known=missions['gang-'+g.id]||g.loot?.some((_,i)=>missions['loot:'+g.id+':'+i]);
  if(!known&&!pr.endgame&&!early.has(g.id)&&!(pr.partner&&mid.has(g.id))&&!(pr.chapter>=3&&later.has(g.id)))continue;
  let bonus=null;
  for(let i=0;i<(g.loot?.length||0);i++){
   const k='loot:'+g.id+':'+i,id=root.VICE_HIDEOUT_LINKS?.[k],f=finds.get(id);
   if(!f||f.catalogActive===false||missions[k]||[id,...(root.VICE_HIDEOUT_ALIASES?.[id]||[])].some(x=>items[x]==='done'))continue;
   if(!['Оружие','Часы','Транспорт'].includes(f.cat)||f.baseModel||f.status==='disputed')continue;
   bonus={id,title:f.nameRu||f.name};break;
  }
  put(g,'raid',{bonus});
  if(bonus&&pr.partner)put(g,'recover',{bonus});
 }
 // Photo/drive are independent, repeatable player challenges at permanent landmarks.
 // Only the confirmed WAiNK landmark set; never random encounters or inaccessible interiors as required actions.
 for(const f of G.finds){
  if(f.explorationSet!=='waink-locations'||f.status!=='guide'||f.catalogActive===false||!f.photos?.length||!['registered-source','location'].includes(pos(f)?.precision))continue;
  put(f,'photo');put(f,'drive');
  if(items[f.id]!=='done'&&pr.waink)put(f,'scan');
 }
 // Only already completed, map-confirmed retail game events. New bank/vault jobs may need special gear and are excluded.
 if(pr.endgame||pr.chapter>=4||missions.m84)for(const f of G.finds){
  if(f.robberyKind!=='jewelry'||f.catalogActive===false||items[f.id]!=='done'||pos(f)?.precision!=='location'||!f.photos?.length)continue;
  put(f,'robbery');
 }
 // A prior podium entry establishes that the particular series/event is already unlocked.
 for(const f of G.finds.filter(f=>f.raceTracker?.type==='race')){
  for(const event of f.raceTracker.events||[]){
   if(![1,2,3].some(n=>missions['extra-race-place:'+f.id+':'+event.id+':'+n]))continue;
   if(!pr.partner)continue;
   put(f,'race',{event:{id:event.id,title:event.name}});
  }
 }
 return out;
}
function rng(seed){let n=seed>>>0||1;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296}}
function validTarget(t){return !!t&&string(t.key,220)&&string(t.id,160)&&['gang','find'].includes(t.kind)&&has(types,t.type)&&string(t.title)&&typeof t.area==='string'&&typeof t.group==='string'&&finite(t.x)&&finite(t.y)&&typeof t.photo==='string'&&typeof t.approach==='string'&&(t.bonus===null||string(t.bonus?.id,160)&&string(t.bonus?.title))&&(t.event===null||string(t.event?.id,100)&&string(t.event?.title))&&(t.type!=='race'||t.event!==null)&&(t.type!=='recover'||t.bonus!==null)&&(['raid','recover'].includes(t.type)?t.kind==='gang':t.kind==='find');}
function validate(p,pool=null){
 if(!p||!string(p.id,60)||!themes.some(t=>t.id===p.theme)||!string(p.name)||!string(p.brief)||!['Джейсон','Люсия','Текущий персонаж'].includes(p.hero)||!Number.isInteger(p.level)||p.level<1||p.level>3||!Array.isArray(p.stages)||p.stages.length<3||p.stages.length>6||!Number.isFinite(p.radius)||!finite(p.anchor?.x)||!finite(p.anchor?.y))return false;
 const seen=new Set(),available=pool&&new Map(pool.map(t=>[t.key,t]));
 for(const s of p.stages){
  if(!s||!Array.isArray(s.options)||s.options.length<2||s.options.length>3)return false;
  for(const t of s.options){
   if(!validTarget(t)||seen.has(location(t))||distance(p.anchor,t)>p.radius+1)return false;
   if(available){const actual=available.get(t.key);if(!actual||actual.id!==t.id||actual.type!==t.type||distance(actual,t)>1)return false}
   seen.add(location(t));
  }
 }
 return p.stages.some(s=>s.options[0].type==='raid');
}
function clean(x){
 const blank={version:VERSION,active:null,history:[],recent:[],xp:0};
 if(!x||x.version!==VERSION)return blank;
 const validLog=l=>l&&string(l.key,220)&&string(l.location,180)&&string(l.title)&&has(results,l.status)&&finite(l.at)&&Number.isInteger(l.stage)&&l.stage>=0&&l.stage<6;
 const log=xs=>Array.isArray(xs)?xs.filter(validLog).slice(-24):[];
 const history=Array.isArray(x.history)?x.history.filter(a=>a&&string(a.id,60)&&string(a.name)&&themes.some(t=>a.theme===t.id)&&['complete','partial','abandoned'].includes(a.status)&&finite(a.at)&&finite(a.xp)&&Array.isArray(a.log)).slice(-40).map(a=>({...a,log:log(a.log)})):[];
 const recent=Array.isArray(x.recent)?x.recent.filter(a=>string(a,180)).slice(-60):[];
 let active=null;
 if(x.active&&validate(x.active.plan)&&Number.isInteger(x.active.index)&&x.active.index>=0&&x.active.index<x.active.plan.stages.length&&Array.isArray(x.active.order)&&x.active.order.length>0&&new Set(x.active.order).size===x.active.order.length&&x.active.order.every(n=>Number.isInteger(n)&&n>=0&&n<x.active.plan.stages[x.active.index].options.length)&&Number.isInteger(x.active.attempt)&&x.active.attempt>=0&&x.active.attempt<x.active.order.length&&finite(x.active.xp))active={...x.active,log:log(x.active.log)};
 return {version:VERSION,active,history,recent,xp:finite(x.xp)?Math.max(0,x.xp):0};
}
function generate(G,progress,memory,seed=Date.now()){
 const p=profile(G,progress),pool=catalog(G,progress),rand=rng(seed),mem=clean(memory),raids=pool.filter(x=>x.type==='raid');
 if(!raids.length)return null;
 const completed=mem.history.filter(h=>h.status==='complete').length,tail=mem.history.slice(-5),rate=tail.length?tail.reduce((n,h)=>n+(h.status==='complete'),0)/tail.length:0;
 const level=completed>=6&&rate>=.8?3:completed>=2&&rate>=.6?2:1;
 const usedRecent=mem.recent,novelty=t=>{const i=usedRecent.lastIndexOf(location(t));return i===-1?0:9000+450*i};
 const recentThemes=tail.map(x=>x.theme),ordered=themes.filter(t=>(!t.race||pool.some(x=>x.type==='race'))&&(!t.scan||pool.some(x=>x.type==='scan'))&&(!t.robbery||pool.some(x=>x.type==='robbery'))&&(!t.recover||pool.some(x=>x.type==='recover'))).map(t=>[t,recentThemes.filter(x=>x===t.id).length*3+rand()]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 const anchors=raids.map(t=>[t,novelty(t)+rand()*6000]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 for(const theme of ordered)for(const anchor of anchors){
  // The maximum is in atlas map units, not an asserted distance along GTA roads.
  for(const radius of [2800,4300,6000]){
   const local=pool.filter(t=>distance(anchor,t)<=radius),used=new Set();
   if(theme.same&&(anchor.group==='Независимые'||local.filter(t=>t.type==='raid'&&t.group===anchor.group).length<2))continue;
   const slots=theme.steps.slice();
   if(level>=2)slots.push(theme.id==='velocity'?'race':'raid');
   if(level===3)slots.push('photo');
   if(!p.partner&&slots.filter(t=>t==='raid').length>1)for(let i=slots.length-1,have=false;i>=0;i--)if(slots[i]==='raid'){if(have)slots[i]='photo';have=true}
   const take=(type,preferGroup=false,alt=false)=>{
    const priorGroup=stages.find(s=>s.options[0].type==='raid')?.options[0].group;
    const candidates=local.filter(t=>!used.has(location(t))&&t.type===type&&(!preferGroup||type!=='raid'||t.group===anchor.group)&&(!theme.multi||type!=='raid'||alt||!priorGroup||t.group!==priorGroup));
    if(!candidates.length)return null;
    const t=candidates.map(t=>[t,novelty(t)+distance(anchor,t)*.85+(preferGroup&&t.group!==anchor.group?5000:0)+rand()*1700+(alt&&t.type==='raid'&&t.id===anchor.id?400:0)]).sort((a,b)=>a[1]-b[1])[0][0];
    used.add(location(t));return t;
   };
   const stages=[];let bad=false;
   for(let i=0;i<slots.length;i++){
    const type=slots[i],main=take(type,theme.same)||((['scan','race','robbery','recover'].includes(type)||(theme.same||theme.multi)&&type==='raid')?null:take('photo'));
    if(!main){bad=true;break}
    const reserve=take(type,theme.same,true)||take('photo')||take('drive');
    if(!reserve){bad=true;break}
    const recovery=i>0?take(['raid','recover','robbery'].includes(type)?'photo':type==='race'?'race':'drive',false,true):null;
    stages.push({options:[main,reserve,...(recovery?[recovery]:[])]});
   }
   if(bad||stages.length<3)continue;
   const hero=p.partner?(mem.history.length%2===0?'Люсия':'Джейсон'):'Текущий персонаж';
   const plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),theme:theme.id,name:theme.name+(theme.same?' · '+anchor.group:''),brief:theme.brief+(theme.same?' Объединяющая нить: '+anchor.group+'.':''),hero,level,radius,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages};
   if(validate(plan,pool))return plan;
  }
 }
 // Small early-game pool: keep at least one real raid and allow a shorter photo dossier.
 const anchor=anchors[0],local=pool.filter(t=>distance(anchor,t)<=6000),unique=new Map();
 for(const t of local.filter(t=>t.type==='photo').sort((a,b)=>novelty(a)-novelty(b)||distance(anchor,a)-distance(anchor,b)))unique.set(location(t),t);
 const photos=[...unique.values()];
 if(photos.length<5)return null;
 const t=themes[4],plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),theme:t.id,name:t.name,brief:t.brief,hero:'Текущий персонаж',level:1,radius:6000,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages:[{options:[anchor,photos[0]]},{options:photos.slice(1,3)},{options:photos.slice(3,5)}]};
 return validate(plan,pool)?plan:null;
}
function order(stage,recovery=false){return recovery?(stage.options.length===3?[2,0,1]:[1,0]):stage.options.map((_,i)=>i)}
function start(memory,plan){
 const m=clean(memory);if(m.active||!validate(plan))return m;
 return {...m,active:{plan,index:0,order:order(plan.stages[0]),attempt:0,log:[],xp:0}};
}
function current(active){return active?.plan.stages[active.index]?.options[active.order[active.attempt]]||null}
function finish(m,active,status,at){
 const ending=status==='abandoned'?'Архив закрыт':status==='complete'?(active.plan.level===3?'Безупречный финал':'След закрыт'):active.log.some(l=>l.status==='success'||l.status==='partial')?'Незавершённый след':'Без подтверждения';
 const entry={id:active.plan.id,name:active.plan.name,theme:active.plan.theme,status,ending,at,xp:active.xp,log:active.log};
 return {...m,active:null,history:[...m.history,entry].slice(-40),xp:m.xp+active.xp};
}
function report(memory,status,at=Date.now()){
 const m=clean(memory),a=m.active,t=current(a);if(!t||!has(results,status)||!finite(at))return m;
 const record={key:t.key,location:location(t),title:t.event?t.event.title:t.title,status,at,stage:a.index};
 const xp=status==='success'?points[t.type]*a.plan.level:status==='partial'?Math.floor(points[t.type]*a.plan.level/2):0;
 let next={...a,log:[...a.log,record],xp:a.xp+xp},state={...m,recent:[...m.recent,location(t)].slice(-60)};
 if(status==='unavailable'&&a.attempt+1<a.order.length)return {...state,active:{...next,attempt:a.attempt+1}};
 const index=a.index+1;
 if(index===a.plan.stages.length){
  const final=next.plan.stages.map((_,i)=>next.log.filter(l=>l.stage===i).at(-1)?.status);
  return finish(state,next,final.every(x=>x==='success')?'complete':'partial',at);
 }
 return {...state,active:{...next,index,attempt:0,order:order(a.plan.stages[index],status!=='success')}};
}
function abandon(memory,at=Date.now()){const m=clean(memory);return m.active?finish(m,m.active,'abandoned',at):m}
const mutable=()=>{try{return clean(JSON.parse(root.localStorage.getItem(key)))}catch{return clean(null)}};
function save(m){const cleanState=clean(m);try{root.localStorage.setItem(key,JSON.stringify(cleanState));return true}catch{return false}}
root.VRUnderworld={VERSION,types,results,points,themes,profile,catalog,generate,validate,clean,start,current,report,abandon,load:mutable,save,backup:mutable,restore:save};
})(window);
