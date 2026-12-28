/* VICE ROUTE: UNDERWORLD. Offline, deterministic scenario planner; game state is player-reported. */
(function(root){
'use strict';
const key='vice-route-underworld-v1', VERSION=1;
const types={raid:'Операция',photo:'Досье',scan:'Находка',race:'Испытание',drive:'Маршрут',robbery:'Контракт',recover:'Возврат',stash:'Эвакуация'};
const results={success:'Выполнено',partial:'С осложнениями',failed:'Провалено',unavailable:'Недоступно'};
const points={raid:120,photo:55,scan:70,race:100,drive:65,robbery:105,recover:110,stash:135};
const OPERATION_TYPES=new Set(['raid','stash','robbery','race']);
const RULESET=3;
const themes=[
 {id:'shadow',name:'Теневая сеть',brief:'Подавить несколько действующих объектов одной группировки и вынести обычную добычу.',steps:['raid','stash','raid'],same:true},
 {id:'echo',name:'Тихий оборот',brief:'После первой зачистки перейти к операциям на обычную добычу и выйти с ней живым.',steps:['raid','stash','stash']},
 {id:'crossroads',name:'Перекрёсток',brief:'Две группировки, один сектор. Первой проверкой определится дальнейший ход дела.',steps:['raid','stash','raid'],multi:true},
 {id:'ghost',name:'Призрачный протокол',brief:'Один противник, три разных испытания точности. Цена ошибки — изменение дальнейшего контракта.',steps:['raid','raid','raid'],same:true},
 {id:'horizon',name:'Разрыв цепи',brief:'Закрыть две вражеские точки и провести заключительную операцию на обычную добычу.',steps:['raid','raid','stash']},
 {id:'velocity',name:'Красная линия',brief:'Зачистка, проверенный гоночный контракт и заключительная зачистка. Только реальные игровые активности.',steps:['raid','race','raid'],race:true},
 {id:'ledger',name:'Цена риска',brief:'Зачистка, повторное игровое ограбление и заключительная операция в том же районе.',steps:['raid','robbery','raid'],robbery:true},
 // Preserve names/IDs for the archives of the first release, but never generate these again.
 {id:'missing',name:'Пропавший след',legacy:true,steps:[]},
 {id:'retrieval',name:'Незакрытые дела',legacy:true,steps:[]}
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
  const kind=['raid','recover','stash'].includes(type)?'gang':'find',photo=o.photos?.[0]?.url||o.image||'';
  if(!photo&&type!=='race')return;
  out.push({key:type+':'+o.id+(extra.event?':'+extra.event.id:'')+(type==='recover'?':'+extra.bonus.id:''),id:o.id,kind,type,title:o.nameRu||o.name||o.title,area:o.region||o.area||'',group:o.group||'',x:m.x,y:m.y,photo,bonus:extra.bonus||null,event:extra.event||null,approach:o.id==='fishing'?'Локация на острове. Для посещения понадобится водный транспорт; если он недоступен, используй запасную точку.':''});
 };
 const early=new Set(['fishing','animals']),mid=new Set(['kingpin','june','cascara','brooks','kolt-stash']),later=new Set(['sunrise','manatee','m7compound','m7grow','palmer']);
 for(const g of G.gangs){
  if(g.edition!=='base'||g.status!=='guide'||pos(g)?.precision!=='location')continue;
  const known=missions['gang-'+g.id]||g.loot?.some((_,i)=>missions['loot:'+g.id+':'+i]);
  if(!known&&!pr.endgame&&!early.has(g.id)&&!(pr.partner&&mid.has(g.id))&&!(pr.chapter>=3&&later.has(g.id)))continue;
  put(g,'raid');
  // Only sites with documented safe/ordinary loot get the extraction objective. No unique item or specific amount required.
  if(g.loot?.some(x=>/сейф|safe/i.test(String(x))))put(g,'stash');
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
function validTarget(t){return !!t&&string(t.key,220)&&string(t.id,160)&&['gang','find'].includes(t.kind)&&has(types,t.type)&&string(t.title)&&typeof t.area==='string'&&typeof t.group==='string'&&finite(t.x)&&finite(t.y)&&typeof t.photo==='string'&&typeof t.approach==='string'&&(t.bonus===null||string(t.bonus?.id,160)&&string(t.bonus?.title))&&(t.event===null||string(t.event?.id,100)&&string(t.event?.title))&&(t.type!=='race'||t.event!==null)&&(t.type!=='recover'||t.bonus!==null)&&(['raid','recover','stash'].includes(t.type)?t.kind==='gang':t.kind==='find');}
function validate(p,pool=null){
 if(!p||!string(p.id,60)||!themes.some(t=>t.id===p.theme)||!string(p.name)||!string(p.brief)||!['Джейсон','Люсия','Текущий персонаж'].includes(p.hero)||!Number.isInteger(p.level)||p.level<1||p.level>3||!Array.isArray(p.stages)||p.stages.length<2||p.stages.length>6||!Number.isFinite(p.radius)||!finite(p.anchor?.x)||!finite(p.anchor?.y))return false;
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
function tactical(p){return validate(p)&&[2,RULESET].includes(p.ruleset)&&p.stages[0].options[0].type==='raid'&&p.stages.every(s=>s.options.every(t=>OPERATION_TYPES.has(t.type)&&t.bonus===null))&&p.stages.filter(s=>['raid','stash'].includes(s.options[0].type)).length>=2}
function clean(x){
 const blank={version:VERSION,active:null,history:[],recent:[],xp:0};
 if(!x||x.version!==VERSION)return blank;
 const validLog=l=>l&&string(l.key,220)&&string(l.location,180)&&string(l.title)&&has(results,l.status)&&finite(l.at)&&Number.isInteger(l.stage)&&l.stage>=0&&l.stage<6;
 const log=xs=>Array.isArray(xs)?xs.filter(validLog).slice(-24):[];
 const history=Array.isArray(x.history)?x.history.filter(a=>a&&string(a.id,60)&&string(a.name)&&themes.some(t=>a.theme===t.id)&&['complete','partial','abandoned','superseded'].includes(a.status)&&finite(a.at)&&finite(a.xp)&&Array.isArray(a.log)).slice(-40).map(a=>({...a,log:log(a.log)})):[];
 const recent=Array.isArray(x.recent)?x.recent.filter(a=>string(a,180)).slice(-60):[];
 let active=null;
 if(x.active&&validate(x.active.plan)&&Number.isInteger(x.active.index)&&x.active.index>=0&&x.active.index<x.active.plan.stages.length&&Array.isArray(x.active.order)&&x.active.order.length>0&&new Set(x.active.order).size===x.active.order.length&&x.active.order.every(n=>Number.isInteger(n)&&n>=0&&n<x.active.plan.stages[x.active.index].options.length)&&Number.isInteger(x.active.attempt)&&x.active.attempt>=0&&x.active.attempt<x.active.order.length&&finite(x.active.xp))active={...x.active,log:log(x.active.log)};
 if(active?.escape&&!(active.plan.ruleset===RULESET&&active.log.at(-1)?.stage===active.index&&active.log.at(-1)?.status==='partial'&&active.log.at(-1)?.escape==='pending'))delete active.escape;
 return {version:VERSION,active,history,recent,xp:finite(x.xp)?Math.max(0,x.xp):0};
}
function masteryFor(memory){
 const m=clean(memory),played=m.history.filter(h=>h.status!=='superseded'&&h.log.some(l=>l.status!=='unavailable'));
 const completed=played.filter(h=>h.status==='complete').length;
 const recent=played.slice(-5).flatMap(h=>h.log.filter(l=>l.status!=='unavailable'));
 const rate=recent.length?recent.filter(l=>l.status==='success').length/recent.length:0;
 return completed>=3&&rate>=.85?3:completed>=1&&rate>=.65?2:1;
}
function generate(G,progress,memory,seed=Date.now()){
 const p=profile(G,progress),pool=catalog(G,progress),rand=rng(seed),mem=clean(memory),raids=pool.filter(x=>x.type==='raid');
 if(raids.length<4)return null; // four distinct operational positions, even for the short early-game dossier
 const tail=mem.history.filter(h=>h.status!=='superseded').slice(-5),level=masteryFor(mem);
 const novelty=t=>{const i=mem.recent.lastIndexOf(location(t));return i===-1?0:9000+450*i};
 const recentThemes=tail.map(x=>x.theme),ordered=themes.filter(t=>!t.legacy&&(!t.race||pool.some(x=>x.type==='race'))&&(!t.robbery||pool.some(x=>x.type==='robbery'))).map(t=>[t,recentThemes.filter(x=>x===t.id).length*4+(t.race ? .9 : 0)+(t.id==='ghost'?1.5:0)+rand()]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 const anchors=raids.map(t=>[t,novelty(t)+rand()*6000]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 // Allocate every main target first; reserves never steal necessary main targets.
 // All branches use real gameplay (no visits, scans, photos, unique item collection or empty driving).
 for(const theme of ordered)for(const anchor of anchors)for(const radius of [2800,4300,6000]){
  const local=pool.filter(t=>distance(anchor,t)<=radius),used=new Set([location(anchor)]),stages=[{options:[anchor]}],mainGroups=new Set([anchor.group]);
  if(theme.same&&anchor.group==='Независимые')continue;
  const slots=[...theme.steps];
  const take=(type,group=null,different=false)=>{
   const candidates=local.filter(t=>t.type===type&&!used.has(location(t))&&(!group||t.group===group)&&(!different||!mainGroups.has(t.group)));
   if(!candidates.length)return null;
   const t=candidates.map(t=>[t,novelty(t)+distance(anchor,t)*.85+rand()*1700]).sort((a,b)=>a[1]-b[1])[0][0];
   used.add(location(t));return t;
  };
  let bad=false;
  for(let i=1;i<slots.length;i++){
   const type=slots[i],group=theme.same&&['raid','stash'].includes(type)?anchor.group:null;
   const different=theme.multi&&i===1;
   let t=take(type,group,different);
   if(!t){bad=true;break}
   stages.push({options:[t]});mainGroups.add(t.group);
  }
  if(bad)continue;
  for(const s of stages){
   const t=s.options[0],group=theme.same&&['raid','stash'].includes(t.type)?anchor.group:null;
   const reserve=take(t.type,group)||take(t.type)||take('raid')||take('stash');
   if(!reserve){bad=true;break}
   s.options.push(reserve);
  }
  if(bad)continue;
  for(let i=1;i<stages.length;i++){
   const s=stages[i],t=s.options[0],alternative=take(t.type==='raid'?'stash':'raid')||take(t.type);
   if(alternative)s.options.push(alternative);
  }
  const hero=p.partner?(mem.history.length%2===0?'Люсия':'Джейсон'):'Текущий персонаж';
  const plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),ruleset:RULESET,theme:theme.id,name:theme.name+(theme.same?' · '+anchor.group:''),brief:theme.brief+(theme.same?' Цель: '+anchor.group+'.':''),hero,level,radius,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages};
  if(tactical(plan)&&validate(plan,pool))return plan;
 }
 // A compact two-step dossier, still with real combat reserves, if the early region has a small pool.
 for(const anchor of anchors){
  const local=raids.filter(t=>distance(anchor,t)<=6000).sort((a,b)=>novelty(a)-novelty(b)||distance(anchor,a)-distance(anchor,b)),other=local.filter(t=>t.id!==anchor.id);
  if(other.length<3)continue;
  const plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),ruleset:RULESET,theme:'crossroads',name:'Локальный протокол',brief:'Две реальные зачистки и две независимые резервные точки. Без случайных находок.',hero:p.partner?(mem.history.length%2===0?'Люсия':'Джейсон'):'Текущий персонаж',level:1,radius:6000,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages:[{options:[anchor,other[1]]},{options:[other[0],other[2]]}]};
  if(tactical(plan)&&validate(plan,pool))return plan;
 }
 return null;
}
function migrate(G,progress,memory,seed=Date.now()){
 const m=clean(memory),a=m.active;if(!a||tactical(a.plan))return m;
 // Discontinue the old non-operational dossier without a failure or lost earned points.
 let next={...m,active:null};
 if(a.log.some(x=>x.status==='success'||x.status==='partial'))next=finish(m,a,'superseded',Date.now());
 const plan=generate(G,progress,next,seed);return plan?start(next,plan):next;
}
function order(stage,recovery=false){return recovery?(stage.options.length===3?[2,0,1]:[1,0]):stage.options.map((_,i)=>i)}
function start(memory,plan){
 const m=clean(memory);if(m.active||!tactical(plan))return m;
 return {...m,active:{plan,index:0,order:order(plan.stages[0]),attempt:0,log:[],xp:0}};
}
function current(active){return active?.plan.stages[active.index]?.options[active.order[active.attempt]]||null}
// A result changes both the preplanned route and the objective. All constraints are
// player-reported GTA VI challenges, never a claim that the website altered the actual game.
function previousResult(a){
 const last=a.log.filter(l=>l.stage<a.index).at(-1);return last?.escape==='caught'?'failed':last?.status||null;
}
function pressure(a){
 return a.log.reduce((n,l)=>l.escape==='caught'?Math.min(3,n+2):l.status==='partial'?Math.min(3,n+1):l.status==='failed'?Math.min(3,n+2):l.status==='success'?Math.max(0,n-1):n,0);
}
function heroFor(a){
 const t=current(a),hero=a.plan.hero;if(t?.type==='race')return 'Доступный герой';
 if(a.plan.ruleset!==RULESET||hero==='Текущий персонаж')return hero;
 // A handoff is predetermined by the stage or a failed operation, not a random setting.
 return (a.index===a.plan.stages.length-1||previousResult(a)==='failed')?(hero==='Люсия'?'Джейсон':'Люсия'):hero;
}
function challenge(a){
 const t=current(a);if(!t)return null;
 if(a.escape)return {id:'escape',title:'Оторваться от игрового розыска',body:'Ты подтвердил, что основная цель выполнена, но розыск активен. Сейчас никаких новых адресов и заданий: продолжай ту же игровую ситуацию, пока розыск не исчезнет или герой не погибнет.',criteria:'Розыск снят, герой жив. Не начинай новый этап до результата.',successLabel:'Розыск снят',partialLabel:'',branch:'Неожиданное осложнение',recovery:true};
 const level=a.plan.level,old=a.plan.ruleset!==RULESET,prior=previousResult(a),last=a.index===a.plan.stages.length-1;
 const heat=pressure(a),recovery=!old&&(prior==='failed'||prior==='partial'||heat>=2);
 const branch=recovery?(heat>=2?'Аварийный контракт':'Восстановление контракта'):prior==='unavailable'?'План изменён':last?'Финальная проверка':a.index===0?'Первый контакт':'Продолжение дела';
 const resource=level===3?'Без потери здоровья и без восполнения брони в ходе этапа.':level===2?'Не восстанавливай здоровье и броню во время этапа.':'Покинь территорию без розыска.';
 const raidBody='Заверши зачистку присутствующих противников GTA VI и покинь игровую базу. Если база пуста или банда ещё не вернулась, запроси резерв. Коллекционные предметы не нужны.';
 const stashBody='Вынеси обычную доступную добычу с игровой точки и уйди живым. Полная зачистка не требуется. Если база пуста или добычи нет, запроси резерв.';
 const make=(id,title,body,criteria,successLabel='Условия выполнены',partialLabel='Цель с нарушением')=>({id,title,body,criteria,successLabel,partialLabel,branch,recovery});
 if(t.type==='raid'){
  if(old)return make('legacy-raid','Закрыть игровую операцию',raidBody,'Без обнаружения. Если тебя заметили, но цель выполнена, отметь осложнение.','Чисто','С обнаружением');
  if(recovery)return make('recover-raid','Исправить последствия',raidBody,'Выполни цель и закончи без розыска. Если розыск остался, но зачистка выполнена — осложнение.','Зачистка без розыска','Зачистка с розыском');
  if(a.index===0){const exact=a.plan.theme==='ghost'||a.plan.theme==='shadow'||a.plan.theme==='echo';return exact?make('first-ghost-'+level,'Незаметный вход',raidBody,'Ни одного обнаружения. '+(level>1?resource:'Покинь территорию живым.'),'Чистая операция'):make('first-control-'+level,'Первый контакт',raidBody,'Зачистка и выход без розыска. '+(level>1?resource:'Не погибай во время этапа.'));}
  if(last)return make('final-'+level,'Финал: чистый выход',raidBody,'Зачистка и выход без розыска. '+(level>1?resource:'Не погибай во время этапа.'));
  if(a.plan.theme==='ghost')return make('ghost-'+level,'Тень без следа',raidBody,'Без обнаружения. '+resource);
  return make('precision-'+level,'Проверка выдержки',raidBody,resource+' '+(level>1?'Не погибай и не начинай этап заново.':'Если цель выполнена, но остался розыск, отметь осложнение.'));
 }
 if(t.type==='stash'){
  if(old)return make('legacy-stash','Вынести обычную добычу',stashBody,'Добыча вынесена — успех. Если вышел живым, но без добычи, отметь частичное выполнение.','Добыча вынесена','Частично');
  if(recovery)return make('recover-stash','Спасти контракт добычей',stashBody,'Покинь игровую территорию с обычной добычей, живым и без розыска. Если добыча вынесена, но розыск остался — осложнение.','Добыча без розыска','Добыча с розыском');
  if(a.plan.theme==='echo')return make('loot-quiet-'+level,'Добыча вместо зачистки',stashBody,'Обычная добыча вынесена без обнаружения. '+(level>1?resource:''),'Добыча без обнаружения','Добыча с нарушением');
  return make('loot-exit-'+level,'Вынос добычи',stashBody,'Добыча вынесена и розыска нет. '+(level>1?resource:''),'Условия выполнены','Добыча с нарушением');
 }
 if(t.type==='robbery')return make('contract-'+level+(recovery?'-recovery':''),'Повторный игровой контракт','Вернись к уже пройденной точке ограбления в GTA VI, только если она снова доступна. Заверши внутриигровую активность и выйди живым. Если точка закрыта, запроси резерв.',level>1&&!recovery?'Активность завершена, без гибели и без восполнения здоровья/брони после начала.':'Активность завершена и герой вышел живым.','Контракт выполнен','Контракт с нарушением');
 if(t.type==='race')return make('race-'+level+(recovery?'-recovery':''),'Проверка на трассе','Открой уже пройденный игровой заезд «'+t.event.title+'» на '+t.title+'. Используй допущенного игрой героя и транспорт.',level===3&&!recovery?'Первое место. Остальной финиш — осложнение.':'Место 1–3. Остальной финиш — осложнение.','Цель достигнута','Финиш без цели');
 return make('legacy','Игровая операция','Выполни указанную игровую активность.','Подтверди только фактический результат.');
}
function finish(m,active,status,at){
 const recovered=active.plan.ruleset===RULESET&&active.log.at(-1)?.status==='success'&&active.log.some(l=>l.status==='partial'||l.status==='failed');
 const ending=status==='superseded'?'Заменено при обновлении':status==='abandoned'?'Архив закрыт':status==='complete'?(active.plan.level===3?'Безупречный финал':'След закрыт'):recovered?'Контракт спасён':active.log.at(-1)?.escape==='escaped'?'Выход подтверждён':active.log.some(l=>l.status==='success'||l.status==='partial')?'Незавершённый след':'Без подтверждения';
 const entry={id:active.plan.id,name:active.plan.name,theme:active.plan.theme,status,ending,at,xp:active.xp,log:active.log};
 return {...m,active:null,history:[...m.history,entry].slice(-40),xp:m.xp+active.xp};
}
function advance(state,next,status,at){
 const a=next,index=a.index+1;delete next.escape;
 if(index===a.plan.stages.length){
  const final=next.plan.stages.map((_,i)=>next.log.filter(l=>l.stage===i).at(-1)?.status);
  return finish(state,next,final.every(x=>x==='success')?'complete':'partial',at);
 }
 return {...state,active:{...next,index,attempt:0,order:order(a.plan.stages[index],status!=='success')}};
}
function report(memory,status,at=Date.now()){
 const m=clean(memory),a=m.active,t=current(a);if(!t||!finite(at))return m;
 if(a.escape){
  if(status!=='success'&&status!=='failed')return m;
  const escaped=status==='success',last=a.log.at(-1);
  const next={...a,log:[...a.log.slice(0,-1),{...last,escape:escaped?'escaped':'caught'}],xp:a.xp+(escaped?40*a.plan.level:0)};
  return advance(m,next,escaped?'partial':'failed',at);
 }
 const pursuit=status==='pursuit';
 if(pursuit&&(a.plan.ruleset!==RULESET||t.type==='race'))return m;
 if(!pursuit&&!has(results,status))return m;
 const outcome=pursuit?'partial':status,objective=challenge(a);
 const record={key:t.key,location:location(t),title:t.event?t.event.title:t.title,status:outcome,at,stage:a.index,...(a.plan.ruleset===RULESET?{objective:objective.id,hero:heroFor(a)}:{}),...(pursuit?{escape:'pending'}:{})};
 const xp=outcome==='success'?points[t.type]*a.plan.level:outcome==='partial'?Math.floor(points[t.type]*a.plan.level/2):0;
 let next={...a,log:[...a.log,record],xp:a.xp+xp},state={...m,recent:[...m.recent,location(t)].slice(-60)};
 if(pursuit)return {...state,active:{...next,escape:true}};
 if(status==='unavailable'&&a.attempt+1<a.order.length)return {...state,active:{...next,attempt:a.attempt+1}};
 return advance(state,next,status,at);
}
function abandon(memory,at=Date.now()){const m=clean(memory);return m.active?finish(m,m.active,'abandoned',at):m}
const mutable=()=>{try{return clean(JSON.parse(root.localStorage.getItem(key)))}catch{return clean(null)}};
function save(m){const cleanState=clean(m);try{root.localStorage.setItem(key,JSON.stringify(cleanState));return true}catch{return false}}
root.VRUnderworld={VERSION,RULESET,types,results,points,themes,profile,catalog,generate,validate,tactical,migrate,clean,start,current,challenge,pressure,heroFor,masteryFor,report,abandon,load:mutable,save,backup:mutable,restore:save};
})(window);
