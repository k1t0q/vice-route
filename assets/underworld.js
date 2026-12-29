/* VICE ROUTE: UNDERWORLD. Offline, deterministic scenario planner; game state is player-reported. */
(function(root){
'use strict';
const key='vice-route-underworld-v1', VERSION=1;
const types={raid:'Операция',photo:'Досье',scan:'Находка',race:'Испытание',range:'Стрельбище',drive:'Маршрут',robbery:'Контракт',recover:'Возврат',stash:'Эвакуация'};
const results={success:'Выполнено',partial:'С осложнениями',failed:'Провалено',unavailable:'Недоступно'};
const points={raid:120,photo:55,scan:70,race:100,range:105,drive:65,robbery:105,recover:110,stash:135};
const OPERATION_TYPES=new Set(['raid','stash','robbery','race','range']);
const STREET_TYPES=new Set(['raid','stash']);
const streetPlan=p=>!!p&&p.stages.every(s=>s.options.every(t=>STREET_TYPES.has(t.type)&&t.kind==='gang'));
const DYNAMIC_CRIME=new Set(['home','vehicle','van','intercept','street','tip','lab']);
const CRIME_RANK={store:1,liquor:1,fastfood:1,deli:1,kiosk:1,gunstore:2,pawn:2,jewelry:2,atm:2,home:2,vehicle:2,street:2,bank:3,payday:3,intercept:3,tip:3,lab:3,vault:4,van:4};
const CRIME_LABEL={store:'Магазин',liquor:'Алкомаркет',fastfood:'Фастфуд',deli:'Кафе',kiosk:'Киоск',gunstore:'Оружейный магазин',pawn:'Ломбард',jewelry:'Ювелирный',atm:'Банкомат',home:'Дом',vehicle:'Угон и продажа',street:'Уличное ограбление',bank:'Банк',payday:'Микрозаймы',intercept:'Преступление в процессе',tip:'Игровая наводка',lab:'Kitty Litter',vault:'Банковское хранилище',van:'Инкассаторский фургон'};
const crimePlan=p=>!!p?.crime&&p.stages.every(s=>s.options.every(t=>t.type==='robbery'&&CRIME_RANK[t.variant]&&(t.kind==='find'&&!t.dynamic||t.kind==='dynamic'&&t.dynamic&&DYNAMIC_CRIME.has(t.variant))));
const repeatablePlan=p=>p?.crime?crimePlan(p):streetPlan(p);
const saleEligible=t=>t?.type==='stash'||t?.type==='robbery'&&(!t.crime||['pawn','jewelry','atm','home','bank','payday','vault','van','intercept','tip'].includes(t.variant));
const RULESET=5, LEGACY_RULESET=4;
const adaptive=p=>p.ruleset>=3&&p.ruleset<=RULESET;
const mechanics=p=>p.ruleset>=4&&p.ruleset<=RULESET;
const campaign=p=>p?.ruleset===RULESET&&p.campaign&&p.stages.length===4;
const themes=[
 {id:'shadow',name:'Теневая сеть',brief:'Подавить несколько действующих объектов одной группировки и вынести обычную добычу.',steps:['raid','stash','raid'],same:true},
 {id:'echo',name:'Тихий оборот',brief:'После первой зачистки перейти к операциям на обычную добычу и выйти с ней живым.',steps:['raid','stash','stash']},
 {id:'crossroads',name:'Перекрёсток',brief:'Две группировки, один сектор. Первой проверкой определится дальнейший ход дела.',steps:['raid','stash','raid'],multi:true},
 {id:'ghost',name:'Призрачный протокол',brief:'Один противник, три разных испытания точности. Цена ошибки — изменение дальнейшего контракта.',steps:['raid','raid','raid'],same:true},
 {id:'horizon',name:'Разрыв цепи',brief:'Закрыть две вражеские точки и провести заключительную операцию на обычную добычу.',steps:['raid','raid','stash']},
 {id:'velocity',name:'Красная линия',brief:'Зачистка, проверенный гоночный контракт и заключительная зачистка. Только реальные игровые активности.',steps:['raid','race','raid'],race:true},
 {id:'range',name:'Полевой экзамен',brief:'Первая операция, конкретный игровой курс стрельбища и заключительное испытание навыка. Без сбора медалей ради галочки.',steps:['raid','range','raid'],range:true},
 {id:'ledger',name:'Цена риска',brief:'Зачистка, повторное игровое ограбление и заключительная операция в том же районе.',steps:['raid','robbery','raid'],robbery:true},
 // The new engine starts on different real activities and can skip or open a
 // contingency node. Narrative is explicitly the website's fictional contract.
 {id:'blackbook',chapter:true,name:'Чёрная бухгалтерия',goal:'Зачистить реальные объекты и подтвердить вынос обычной добычи.',steps:['stash','raid','stash','raid'],opening:'Первая зачистка связана с обычной добычей. Не нужно искать уникальные предметы.',clean:'Первая линия закрыта. Теперь проверь связанный объект, а не возвращайся к пройденному.',trouble:'Первый путь сорвался. Приоритет меняется: сохрани героя и добудь результат на резервной линии.',final:'Последняя проверка сектора. Только результат текущего дела определит, закрыт ли контракт.'},
 {id:'relay',chapter:true,name:'Двойная игра',goal:'Провести две связанные операции разными героями и завершить дело без потери прикрытия.',steps:['raid','stash','raid','stash'],opening:'Первая часть поручена одному герою. Продолжение будет поручено второму, если игра позволяет.',clean:'Первая часть подтверждена. Передай следующую игровую операцию второму герою.',trouble:'План смены героев пересмотрен. Другой герой подхватывает восстановительную цель.',final:'Выведи результат второй линии. Дело закрывается итогом команды, а не количеством зачисток.'},
 {id:'blindspot',chapter:true,name:'Слепая зона',goal:'Зачистки без привычной визуальной помощи; при обнаружении двигаться по новой игровой директиве.',steps:['raid','stash','raid','stash'],opening:'Первая база: незаметная зачистка без концентрации. Обнаружение меняет текущую задачу.',clean:'Тихий результат сохранил основную линию. Следующая цель проверяет, можно ли завершить дело без нового риска.',trouble:'Незаметная линия сорвана. Следующая цель нужна для восстановления дела, а не для повтора той же зачистки.',final:'Финальная добыча. Уход живым и завершённый игровой результат важнее повторного боя.'},
 {id:'fieldproof',chapter:true,name:'Последний экзамен',goal:'Связать конкретное игровое испытание в тире с полевой операцией.',steps:['range','raid','stash','raid'],range:true,fast:true,opening:'Тир — не коллекционная отметка: начни с реального курса. Его исход определит полевое задание.',clean:'Экзамен пройден. Теперь применяется подтверждённый навык на реальной игровой точке.',trouble:'Экзамен не дал чистого результата. Контракт меняется на извлечение и более доступную полевую цель.',final:'Полевой результат подтверждает, что испытание было не просто поездкой в тир.'},
 {id:'redroute',chapter:true,name:'Красный маршрут',goal:'Соединить настоящее гоночное испытание с активными контрактами в одном районе.',steps:['race','stash','raid','raid'],race:true,fast:true,opening:'Начни с настоящего уже открытого заезда. Результат определит следующую фазу дела.',clean:'Заезд закрыт. Переход к активной игровой добыче, без поездок ради отметки.',trouble:'Гоночный результат не получен. Основная линия заменена запасным контрактом.',final:'Замкни маршрут последней игровой операцией.'},
 {id:'bigscore',chapter:true,name:'Цена сделки',goal:'Связать зачистку с обычной продаваемой добычей и подтвердить результат на другой базе.',steps:['stash','raid','stash','raid'],opening:'Начни с реальной базы с обычной добычей. Если добыча продаётся, её фактический сбыт меняет маршрут.',clean:'База закрыта. Теперь проверь боевой результат на отдельной точке.',trouble:'Основная сделка сорвалась. Новый адрес назначен для восстановления дела.',final:'Финальная зачистка на последней подтверждённой базе.'},
 {id:'sector',chapter:true,name:'Перелом',goal:'Проверить несколько реально доступных объектов сектора; при неудаче меняется маршрут всей главы.',steps:['raid','stash','raid','stash'],opening:'Первый объект — точка отсчёта. После твоего отчёта движок откроет одну из двух линий.',clean:'Основной путь открыт. Следующий объект выбран по доступности и истории посещений.',trouble:'Основной путь закрыт. Восстановительная линия не повторяет уже посещённую точку.',final:'Финальная цель сектора. Операция завершается итогом главы, даже если план пришлось менять.'},
 {id:'tempo',chapter:true,name:'Смена темпа',goal:'Одна база, два последовательно раскрываемых стиля боя; затем реальные операции по результату.',steps:['raid','raid','stash','raid'],opening:'После первого фактически обезвреженного противника откроется второй стиль на этой же базе. Заранее выбирать его не нужно.',clean:'Первая база закрыта с изменением игрового подхода. Следующая директива использует другой навык.',trouble:'План изменён после осложнения. Следующая цель остаётся реальной зачисткой.',final:'Финальная зачистка завершает проверку разных игровых подходов.'},
 {id:'professional',chapter:true,name:'Нулевой след',goal:'Зачистки с нелетальным результатом и контролем криминального профиля, без лишних жертв NPC.',steps:['raid','stash','raid','raid'],opening:'Первый контракт — нелетальная зачистка. Подтверждай фактический исход в игре.',clean:'Первый результат получен. Следующее испытание проверит другой способ контролировать бой.',trouble:'Чистая линия нарушена. Приоритет — закончить реальные игровые цели и не подвергать героя лишнему риску.',final:'Финальный результат определяет итог всей главы.'},
 {id:'shortcircuit',chapter:true,fast:true,name:'Короткое замыкание',goal:'Две зачистки с неожиданной сменой правил внутри каждой. Чистый результат закрывает главу досрочно.',steps:['raid','raid','raid','raid'],opening:'Первая база. После первого контакта раскроется новая игровая директива.',clean:'Первая проверка пройдена. На второй базе сценарий вновь изменится после первого контакта.',trouble:'Вместо чистого короткого маршрута открывается резервная зачистка.',final:'Финальная проверка после осложнения.'},
 {id:'limited',chapter:true,name:'Последний резерв',goal:'Зачистки с ограниченным комплектом снаряжения и разными реальными боевыми механиками.',steps:['raid','raid','stash','raid'],opening:'Операция проверяет не количество оружия, а использование доступного комплекта. Следующее правило зависит от исхода.',clean:'Первый контракт закрыт. Следующий объект получает другую проверку боевого навыка.',trouble:'Результат не полный. План Б меняет задачу, а не требует перезапуска сейва.',final:'Заключительная проверка фактического результата.'},
 // Fixed targets have atlas pins. Moving/optional game opportunities are
 // never given a fabricated address; each has a preplanned fixed reserve.
 {id:'cashrun',chapter:true,crime:true,minRank:1,name:'Мелкая наличка',goal:'Три доступных игровых магазина: обычная добыча, без случайных поручений.',slots:[['store'],['liquor'],['store','fastfood'],['fastfood']],opening:'Начни с настоящей игровой точки.',clean:'Перейди к другой категории магазина.',trouble:'План Б: другой подтверждённый магазин.',final:'Последний игровой контракт района.'},
 {id:'foodline',chapter:true,crime:true,minRank:1,name:'Кассовая линия',goal:'Ограбления фастфуда и магазинов с разными ограничениями.',slots:[['fastfood'],['store'],['liquor'],['store','liquor']],opening:'Первый контракт с обычной игровой добычей.',clean:'Следующая точка отличается типом магазина.',trouble:'Резервная реальная торговая точка.',final:'Последний контракт, без выдуманной награды.'},
 {id:'corner',chapter:true,crime:true,minRank:1,name:'Малые точки',goal:'Подтверждённое игровое кафе, киоск и другая торговая точка.',slots:[['deli'],['kiosk'],['store'],['fastfood']],opening:'Начни с настоящей игровой точки кафе.',clean:'Следующий контракт отличается форматом торговой точки.',trouble:'Резерв в обычном игровом магазине.',final:'Финальная торговая точка.'},
 {id:'gunshop',chapter:true,crime:true,minRank:2,name:'Редкая торговая линия',goal:'Подтверждённый игровой оружейный магазин и другие ограбления, без принудительного боя.',slots:[['gunstore'],['pawn','store'],['store'],['liquor']],opening:'Игровая торговая точка; только если действие доступно.',clean:'Следующая реальная торговая точка.',trouble:'Фиксированный резерв без ожидания.',final:'Последний доступный игровой контракт.'},
 {id:'house',chapter:true,crime:true,minRank:2,name:'Частные территории',goal:'Магазин и доступное игровое ограбление дома, если оно реально возможно.',slots:[['liquor'],['home'],['store'],['store']],opening:'Начни с подтверждённого магазина.',clean:'Глава переключается на доступное игровое помещение.',trouble:'Если возможность пропала, продолжай на фиксированной точке.',final:'Вернись к обычной игровой добыче.'},
 {id:'streetline',chapter:true,crime:true,minRank:2,name:'Уличная линия',goal:'Игровой магазин и уличное ограбление только при реальной возможности, без вреда мирным NPC.',slots:[['store'],['street'],['home'],['fastfood']],opening:'Первый игровой контракт в районе.',clean:'Следующая возможность зависит от состояния самой игры.',trouble:'Подтверждённая запасная игровая точка.',final:'Последнее доступное ограбление.'},
 {id:'pawnline',chapter:true,crime:true,minRank:2,name:'Витрины и ломбарды',goal:'Обычная игровая добыча из ломбардов и ювелирных; не требуется уникальный предмет.',slots:[['pawn'],['pawn','jewelry'],['store'],['pawn','jewelry']],opening:'Открытая игровая точка ломбарда.',clean:'Продолжи в другой точке с обычной добычей.',trouble:'Запасной контракт на реальном объекте.',final:'Заверши игровую линию; сбыт только при фактической добыче.'},
 {id:'jewelline',chapter:true,crime:true,minRank:2,name:'Ювелирная линия',goal:'Ограбления игровых ювелирных и ломбардов, с реальным результатом.',slots:[['jewelry'],['pawn'],['store'],['jewelry']],opening:'Первая ювелирная точка.',clean:'Другой тип реального объекта.',trouble:'Доступная запасная операция.',final:'Финальная ювелирная точка.'},
 {id:'vehicleline',chapter:true,crime:true,minRank:2,name:'Перехват транспорта',goal:'Магазин, игровой угон с продажей и ещё один доступный контракт.',slots:[['store'],['vehicle'],['home'],['pawn','store']],opening:'Начни с фиксированной точки.',clean:'Глава открывает реальное игровое действие с транспортом, без выдуманной метки.',trouble:'Если транспортный контракт недоступен, есть резерв.',final:'Доведи последнюю игровую операцию до результата.'},
 {id:'atmline',chapter:true,crime:true,minRank:2,name:'Банкоматы',goal:'Буксируемые игровые банкоматы и реальная операция с транспортом.',slots:[['atm'],['vehicle'],['store'],['atm']],opening:'Проверь доступность отмеченного игрового банкомата и снаряжения.',clean:'Следующий контракт связан с транспортом.',trouble:'Выбери только фактически доступный резерв.',final:'Последний отмеченный игровой банкомат.'},
 {id:'bankline',chapter:true,crime:true,minRank:3,name:'Финансовая линия',goal:'Отдельные повторные ограбления игровых банков и микрозаймов.',slots:[['bank'],['payday'],['jewelry'],['bank']],opening:'Первый банк из доступного игрового каталога.',clean:'Продолжи в другой финансовой точке.',trouble:'Резервная операция по фактической доступности.',final:'Последний игровой банковский контракт.'},
 {id:'paydayline',chapter:true,crime:true,minRank:3,name:'Кредитный риск',goal:'Игровые конторы микрозаймов и банковские задания.',slots:[['payday'],['bank'],['atm'],['payday']],opening:'Первая контора микрозаймов.',clean:'Следующая категория — банк.',trouble:'Резервное реальное ограбление.',final:'Финальная финансовая точка.'},
 {id:'opportunityline',chapter:true,crime:true,minRank:3,name:'Перехват возможности',goal:'Ограбление магазина и фактические криминальные события открытого мира.',slots:[['store'],['intercept'],['home'],['tip']],opening:'Первая фиксированная операция.',clean:'Учитывается только реально появившееся игровое событие, ждать не нужно.',trouble:'Глава не зависит от случайного спавна: есть фиксированный резерв.',final:'Проверь только уже доступную внутриигровую наводку.'},
 {id:'labline',chapter:true,crime:true,minRank:3,name:'Остаток сети',goal:'Только реально открытая незавершённая цель Kitty Litter; после завершения она не требуется.',slots:[['jewelry'],['lab'],['pawn'],['payday']],opening:'Первый реальный контракт.',clean:'Если в игре осталась активная метка лаборатории, она становится текущей целью.',trouble:'Закрытая цепочка не блокирует главу.',final:'Заверши реальный финансовый контракт.'},
 {id:'vaultline',chapter:true,crime:true,minRank:4,name:'Большая игра',goal:'Игровые банковские хранилища и отдельные финансовые точки, только после нужного допуска.',slots:[['vault'],['bank'],['payday'],['vault']],opening:'Первый банк с подтверждённым игровым хранилищем.',clean:'Продолжи на обычной банковской точке.',trouble:'Не жди выдуманной возможности — используй резерв.',final:'Последнее хранилище доступно только по действительной игровой ситуации.'},
 {id:'vanline',chapter:true,crime:true,minRank:4,name:'Инкассация',goal:'Банковский контракт и действительная возможность ограбления игрового инкассаторского фургона.',slots:[['bank'],['van'],['payday'],['bank']],opening:'Начни с фиксированной банковской точки.',clean:'Инкассаторская цель доступна только при фактическом игровом событии.',trouble:'Если фургон недоступен, есть фиксированный резерв.',final:'Заверши финансовую линию.'},
 // Preserve names/IDs for the archives of the first release, but never generate these again.
 {id:'missing',name:'Пропавший след',legacy:true,steps:[]},
 {id:'retrieval',name:'Незакрытые дела',legacy:true,steps:[]}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=v=>Number.isFinite(v);
const pos=o=>o.catalogMap||o.map||o.onlineMap;
const location=t=>t.kind+':'+t.id;
const distance=(a,b)=>a.dynamic||b.dynamic?0:Math.hypot(a.x-b.x,a.y-b.y);
const string=(v,max=400)=>typeof v==='string'&&v.length>0&&v.length<=max;
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
function profile(G,progress){
 const m=progress?.missions||{},r=G.missions.filter(x=>x.type==='Сюжет'&&m[x.id]);
 const chapter=Math.max(1,...r.map(x=>Number(x.ch)||1));
 return {chapter,partner:!!m.coffee||chapter>=3,endgame:!!m.m159,storyKnown:r.length>0,waink:!!m.m15||chapter>=2};
}
const ranges=[
 {id:'stat-secret-stat-griffin',title:'Griffin Shooting Range',x:-2320.1,y:1248.6,area:'Balsero · Vice City',photo:'assets/stat-photos/griffin.webp',courses:[
  ['3-Point Range','Advanced'],['Hook Range','Advanced'],['Loop Range','Advanced'],['Maze Range','Master'],['Compound Range','Master'],['Villa Range','Master']
 ]},
 {id:'stat-secret-stat-rodgers',title:'Rodgers Ranch & Shooting Range',x:-5966.7,y:4553.7,area:'Port Gellhorn',photo:'assets/stat-photos/rodgers.webp',courses:[
  ['Market Range','Master',['pistol','pistol','pistol'],['pistol','pistol','pistol']],['Zombie Range','Master',[],['smg','shotgun','shotgun']],['Hunting Range','Master',[],['pistol','shotgun','pistol']],['Saloon Range','Master',[],['revolver','tactical','tactical']],['Cops & Robbers Range','Master',['sniper','sniper','sniper'],['sniper','sniper','sniper']],['Alien Range','Master',[],[]]
 ]}
];
function catalog(G,p){
 const pr=profile(G,p),missions=p?.missions||{},items=p?.items||{},out=[];
 const put=(o,type,extra={})=>{
  const m=pos(o);if(!m||!finite(m.x)||!finite(m.y)||!string(o.id,160))return;
  const kind=['raid','recover','stash'].includes(type)?'gang':'find',photo=o.photos?.[0]?.url||o.image||'';
  if(!photo&&type!=='race')return;
  out.push({key:type+':'+o.id+(extra.event?':'+extra.event.id:'')+(type==='recover'?':'+extra.bonus.id:''),id:o.id,kind,type,title:o.nameRu||o.name||o.title,area:o.region||o.area||'',group:o.group||'',x:m.x,y:m.y,photo,bonus:extra.bonus||null,event:extra.event||null,approach:o.id==='fishing'?'Локация на острове. Для посещения понадобится водный транспорт; если он недоступен, используй запасную точку.':''});
 };
 const early=new Set(['fishing','animals']),mid=new Set(['kingpin','june','cascara','brooks','kolt-stash']),later=new Set(['sunrise','manatee','m7compound','m7grow','palmer']);
 // Eight formerly uncertain atlas rows have since been confirmed by the
 // full in-game list and the independent CC BY Open GTA 6 Map coordinates.
 const verified=new Set(['farmfix','biker','irons','sound','laperle','kamar','saberfacility','watson']);
 for(const g of [...G.gangs,...(G.hideoutExtras||[])]){
  const known=missions['gang-'+g.id]||missions['extra-'+g.id]||g.loot?.some((_,i)=>missions['loot:'+g.id+':'+i]);
  const admitted=g.edition==='base'&&(g.status==='guide'||verified.has(g.id))||g.id==='small-weed-farm'||g.edition==='ultimate'&&(known||p?.edition==='ultimate');
  if(!admitted||pos(g)?.precision!=='location')continue;
  if(!known&&!pr.endgame&&!early.has(g.id)&&!(pr.partner&&mid.has(g.id))&&!(pr.chapter>=3&&later.has(g.id)))continue;
  put(g,'raid');
  // Only sites with documented safe/ordinary loot get the extraction objective. No unique item or specific amount required.
  if(g.loot?.some(x=>/сейф|safe/i.test(String(x)))){const before=out.length;put(g,'stash');if(out.length>before)out.at(-1).safeAccess=/\b[0-9]{3,8}\b/.test(g.code||'');}
 }
 // Only already completed, map-confirmed retail game events. New bank/vault jobs may need special gear and are excluded.
 if(pr.endgame||pr.chapter>=4||missions.m84)for(const f of G.finds){
  const smallBank=f.robberyKind==='bank'&&(/Небольшой банк|Ограбление кассиров/i.test(f.note||''));
  const unlockedMoney=pr.endgame||!!missions.m91||pr.chapter>=4;
  if((f.robberyKind!=='jewelry'&&!(unlockedMoney&&(f.robberyKind==='payday'||smallBank)))||f.catalogActive===false||items[f.id]!=='done'||pos(f)?.precision!=='location'||!f.photos?.length)continue;
  const before=out.length;put(f,'robbery');if(out.length>before)out.at(-1).variant=f.robberyKind;
 }
 // A prior podium entry establishes that the particular series/event is already unlocked.
 for(const f of G.finds.filter(f=>f.raceTracker?.type==='race')){
  for(const event of f.raceTracker.events||[]){
   if(![1,2,3].some(n=>missions['extra-race-place:'+f.id+':'+event.id+':'+n]))continue;
   if(!pr.partner)continue;
   put(f,'race',{event:{id:event.id,title:event.name}});
  }
 }
 // The ranges are replayable and rent eligible weapons; use only the post-story
 // profile here. Their IDs and coordinates match the existing stats-map pins.
 if(pr.endgame)for(const r of ranges)for(const [i,course] of r.courses.entries())out.push({key:'range:'+r.id+':'+i,id:r.id,kind:'stat',type:'range',title:r.title,area:r.area,group:'',x:r.x,y:r.y,photo:r.photo,bonus:null,event:{id:'range-'+i,title:course[0],advanced:course[1],weapons:course[2]||[],exactWeapons:course[3]||[]},approach:''});
 return out;
}
function streetCatalog(G,p){return catalog(G,p).filter(t=>STREET_TYPES.has(t.type)&&t.kind==='gang')}
function crimeCatalog(G,progress){
 const p=profile(G,progress),m=progress?.missions||{},out=[];
 const put=(f,variant)=>{
  const xy=pos(f);if(!xy||xy.precision!=='location'||!finite(xy.x)||!finite(xy.y)||f.catalogActive===false&&!f.underworldOnly)return;
  out.push({key:'robbery:'+f.id,id:f.id,kind:'find',type:'robbery',crime:true,variant,title:f.nameRu||f.name||f.title,area:f.region||f.area||'',group:'',x:xy.x,y:xy.y,photo:f.photos?.[0]?.url||'',bonus:null,event:null,approach:'',safeAccess:!!f.robberySafes?.length});
 };
 const jewel=!!m.m84||p.chapter>=4||p.endgame,bank=!!m.m91||p.chapter>=4||p.endgame,vault=!!m.m146||!!m.side188;
 for(const f of G.underworldFinds||[]){const v=f.crimeVariant;if(v==='atm'&&!jewel)continue;put(f,v);}
 for(const f of G.finds){
  const v=G.underworldVariants?.[f.sourceId];
  if(v==='pawn'&&p.partner||v==='jewelry'&&jewel||['bank','payday'].includes(v)&&bank||v==='vault'&&vault)put(f,v);
 }
 const dynamic=(variant,title,available)=>{if(available)out.push({key:'robbery:dynamic-'+variant,id:'dynamic-'+variant,kind:'dynamic',type:'robbery',crime:true,dynamic:true,variant,title,area:'Фактическая игровая возможность',group:'',x:null,y:null,photo:'',bonus:null,event:null,approach:''})};
 dynamic('home','Доступное игровое жилище',true);
 dynamic('street','Уличное ограбление в GTA VI',true);
 dynamic('vehicle','Угон и продажа игрового автомобиля',!!m.moses||p.chapter>=3||p.endgame);
 dynamic('intercept','Реальное криминальное событие в открытом мире',true);
 dynamic('van','Доступный игровой инкассаторский фургон',bank&&p.chapter>=4);
 dynamic('tip','Активная внутриигровая наводка',jewel);
 dynamic('lab','Незавершённая операция Kitty Litter',p.chapter>=3&&!m.side194);
 return out;
}
function crimeTargets(G,progress){return [...streetCatalog(G,progress),...crimeCatalog(G,progress)]}
function rng(seed){let n=seed>>>0||1;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296}}
function validTarget(t){if(t?.dynamic)return t.kind==='dynamic'&&t.type==='robbery'&&t.crime===true&&DYNAMIC_CRIME.has(t.variant)&&t.x===null&&t.y===null&&string(t.id,160)&&string(t.key,220)&&string(t.title)&&t.bonus===null&&t.event===null;return !!t&&string(t.key,220)&&string(t.id,160)&&['gang','find','stat'].includes(t.kind)&&has(types,t.type)&&string(t.title)&&typeof t.area==='string'&&typeof t.group==='string'&&finite(t.x)&&finite(t.y)&&typeof t.photo==='string'&&typeof t.approach==='string'&&(t.bonus===null||string(t.bonus?.id,160)&&string(t.bonus?.title))&&(t.event===null||string(t.event?.id,100)&&string(t.event?.title))&&(!['race','range'].includes(t.type)||t.event!==null)&&(t.type!=='recover'||t.bonus!==null)&&(t.type==='range'?t.kind==='stat':['raid','recover','stash'].includes(t.type)?t.kind==='gang':t.kind==='find');}
function validate(p,pool=null){
 if(!p||!string(p.id,60)||!themes.some(t=>t.id===p.theme)||!string(p.name)||!string(p.brief)||!['Джейсон','Люсия','Текущий персонаж'].includes(p.hero)||!Number.isInteger(p.level)||p.level<1||p.level>3||!Array.isArray(p.stages)||p.stages.length<2||p.stages.length>6||!Number.isFinite(p.radius)||!finite(p.anchor?.x)||!finite(p.anchor?.y))return false;
 if(p.ruleset===RULESET&&(!p.campaign||!string(p.campaign.faction,100)||!Number.isInteger(p.campaign.chapter)||p.campaign.chapter<1||!string(p.campaign.goal)||p.stages.length!==4||!themes.find(t=>t.id===p.theme)?.chapter))return false;
 if(p.street&&!repeatablePlan(p))return false;
 const seen=new Set(),available=pool&&new Map(pool.map(t=>[t.key,t]));
 for(const s of p.stages){
  if(!s||!Array.isArray(s.options)||s.options.length<2||s.options.length>3)return false;
  for(const t of s.options){
   if(!validTarget(t)||seen.has(location(t))||distance(p.anchor,t)>p.radius+1)return false;
   if(available){const actual=available.get(t.key);if(!actual||actual.id!==t.id||actual.type!==t.type||actual.variant!==t.variant||distance(actual,t)>1)return false}
   seen.add(location(t));
  }
 }
 return p.crime?crimePlan(p):p.stages.some(s=>s.options[0].type==='raid');
}
function tactical(p){return validate(p)&&[2,3,LEGACY_RULESET,RULESET].includes(p.ruleset)&&(campaign(p)||p.stages[0].options[0].type==='raid')&&p.stages.every(s=>s.options.every(t=>OPERATION_TYPES.has(t.type)&&t.bonus===null))&&(p.crime?crimePlan(p):p.stages.filter(s=>['raid','stash'].includes(s.options[0].type)).length>=2)}
function clean(x){
 const blank={version:VERSION,active:null,history:[],recent:[],xp:0};
 if(!x||x.version!==VERSION)return blank;
 const validLog=l=>l&&string(l.key,220)&&string(l.location,180)&&string(l.title)&&has(results,l.status)&&finite(l.at)&&Number.isInteger(l.stage)&&l.stage>=0&&l.stage<6;
 const log=xs=>Array.isArray(xs)?xs.filter(validLog).slice(-24):[];
 const history=Array.isArray(x.history)?x.history.filter(a=>a&&string(a.id,60)&&string(a.name)&&themes.some(t=>a.theme===t.id)&&['complete','partial','abandoned','superseded'].includes(a.status)&&finite(a.at)&&finite(a.xp)&&Array.isArray(a.log)).slice(-40).map(a=>({...a,log:log(a.log)})):[];
 const recent=Array.isArray(x.recent)?x.recent.filter(a=>string(a,180)).slice(-60):[];
 let active=null;
 if(x.active&&validate(x.active.plan)&&Number.isInteger(x.active.index)&&x.active.index>=0&&x.active.index<x.active.plan.stages.length&&Array.isArray(x.active.order)&&x.active.order.length>0&&new Set(x.active.order).size===x.active.order.length&&x.active.order.every(n=>Number.isInteger(n)&&n>=0&&n<x.active.plan.stages[x.active.index].options.length)&&Number.isInteger(x.active.attempt)&&x.active.attempt>=0&&x.active.attempt<x.active.order.length&&finite(x.active.xp))active={...x.active,log:log(x.active.log)};
 if(active?.ruleSkips){active.ruleSkips=Array.isArray(active.ruleSkips)?active.ruleSkips.filter(x=>x&&Number.isInteger(x.stage)&&x.stage>=0&&x.stage<active.plan.stages.length&&string(x.id,50)).slice(-6):[];}
 if(active?.sale&&!(mechanics(active.plan)&&active.log.at(-1)?.stage===active.index&&active.log.at(-1)?.status==='success'&&active.log.at(-1)?.sale==='pending'))delete active.sale;
 if(active?.shifted&&!(active.plan.street&&active.plan.stages[active.index]?.shift))delete active.shifted;
 if(active?.exposed&&!(campaign(active.plan)&&active.log.at(-1)?.stage===active.index&&active.log.at(-1)?.exposed==='pending'))delete active.exposed;
 if(active?.escape&&!(adaptive(active.plan)&&active.log.at(-1)?.stage===active.index&&active.log.at(-1)?.status==='partial'&&active.log.at(-1)?.escape==='pending'))delete active.escape;
 return {version:VERSION,active,history,recent,xp:finite(x.xp)?Math.max(0,x.xp):0};
}
function masteryFor(memory){
 const m=clean(memory),played=m.history.filter(h=>h.status!=='superseded'&&h.log.some(l=>l.status!=='unavailable'));
 const completed=played.filter(h=>h.status==='complete').length;
 const recent=played.slice(-5).flatMap(h=>h.log.filter(l=>l.status!=='unavailable'));
 const rate=recent.length?recent.filter(l=>l.status==='success').length/recent.length:0;
 return completed>=3&&rate>=.85?3:completed>=1&&rate>=.65?2:1;
}
const RANKS=['','Новичок','Агент','Оперативник','Фантом'],RANK_THRESHOLDS=[0,0,1000,3000,7000];
function rankFor(memory){const xp=clean(memory).xp;return xp>=RANK_THRESHOLDS[4]?4:xp>=RANK_THRESHOLDS[3]?3:xp>=RANK_THRESHOLDS[2]?2:1;}
function rankedContext(profile,mem){
 const ruleFrequency={};for(const h of mem.history)for(const l of h.log)if(l.status!=='unavailable'&&typeof l.rule==='string')ruleFrequency[l.rule]=(ruleFrequency[l.rule]||0)+1;
 return {...rulesContext(profile,mem),director:2,rank:rankFor(mem),ruleFrequency,recentMechanics:mem.history.slice(-5).flatMap(h=>h.log.filter(l=>l.status!=='unavailable').flatMap(l=>Array.isArray(l.mechanics)?l.mechanics:[])).slice(-32)};
}
function rulesContext(profile,memory){
 const history=memory.history.slice(-5),recent=history.flatMap(h=>h.log.filter(l=>l.status!=='unavailable').map(l=>l.rule)).filter(x=>typeof x==='string').slice(-14);
 const missing=history.slice(-3).flatMap(h=>Array.isArray(h.ruleSkips)?h.ruleSkips.map(x=>x.id):[]).filter(x=>typeof x==='string').slice(-9);
 const focus=profile.endgame||profile.chapter>=3;
 const usedFocus=history.some(h=>h.log.some(l=>Array.isArray(l.mechanics)&&l.mechanics.includes('no-focus')&&l.status!=='unavailable'));
 return {focus,partner:profile.partner,recent,missing,firstFocus:focus&&!usedFocus};
}
function generateLegacy(G,progress,memory,seed=Date.now(),street=false,ranked=false){
 const p=profile(G,progress),pool=street?streetCatalog(G,progress):catalog(G,progress),rand=rng(seed),mem=clean(memory),raids=pool.filter(x=>x.type==='raid');
 if(raids.length<4)return null; // four distinct operational positions, even for the short early-game dossier
 const tail=mem.history.filter(h=>h.status!=='superseded').slice(-5),level=ranked?Math.min(rankFor(mem),3):masteryFor(mem),ruleContext=ranked?rankedContext(p,mem):rulesContext(p,mem);
 const novelty=t=>{const i=mem.recent.lastIndexOf(location(t));return i===-1?0:9000+450*i};
 const recentThemes=tail.map(x=>x.theme),ordered=themes.filter(t=>!t.legacy&&!t.chapter&&(!t.race||pool.some(x=>x.type==='race'))&&(!t.robbery||pool.some(x=>x.type==='robbery'))&&(!t.range||pool.some(x=>x.type==='range'))).map(t=>[t,recentThemes.filter(x=>x===t.id).length*4+(t.race ? .9 : 0)+(t.range ? .7 : 0)+(t.id==='ghost'?1.5:0)+rand()]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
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
  const plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),ruleset:LEGACY_RULESET,...(street?{street:true}:{}),ruleContext,theme:theme.id,name:theme.name+(theme.same?' · '+anchor.group:''),brief:theme.brief+(theme.same?' Цель: '+anchor.group+'.':''),hero,level,radius,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages};
  if(tactical(plan)&&validate(plan,pool))return plan;
 }
 // A compact two-step dossier, still with real combat reserves, if the early region has a small pool.
 for(const anchor of anchors){
  const local=raids.filter(t=>distance(anchor,t)<=6000).sort((a,b)=>novelty(a)-novelty(b)||distance(anchor,a)-distance(anchor,b)),other=local.filter(t=>t.id!==anchor.id);
  if(other.length<3)continue;
  const plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),ruleset:LEGACY_RULESET,...(street?{street:true}:{}),ruleContext,theme:'crossroads',name:'Локальный протокол',brief:'Две реальные зачистки и две независимые резервные точки. Без случайных находок.',hero:p.partner?(mem.history.length%2===0?'Люсия':'Джейсон'):'Текущий персонаж',level:ranked?level:1,radius:6000,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages:[{options:[anchor,other[1]]},{options:[other[0],other[2]]}]};
  if(tactical(plan)&&validate(plan,pool))return plan;
 }
 return null;
}
// Chapter selection is conditioned on past outcomes, unplayed activity families,
// and verified location clusters. Every reachable branch exists before start.
function world(memory){
 const m=clean(memory),chapters=m.history.filter(h=>h.campaign&&h.status!=='superseded');
 const groups=new Map(),typesSeen=new Set();let perfect=0,recovered=0,broken=0;
 for(const h of chapters){
  if(h.status==='complete')perfect++;else if(h.campaign?.ending==='recovered')recovered++;else broken++;
  for(const l of h.log.filter(x=>x.status!=='unavailable')){
   if(l.type)typesSeen.add(l.type);
   if(!l.group||l.group==='Независимые')continue;
   const o=groups.get(l.group)||{group:l.group,clean:0,complications:0,visits:0};o.visits++;if(l.status==='success')o.clean++;else o.complications++;groups.set(l.group,o);
  }
 }
 return {chapter:Math.max(0,...chapters.map(h=>Number(h.campaign.chapter)||0))+1,finished:chapters.length,perfect,recovered,broken,groups:[...groups.values()].sort((a,b)=>b.visits-a.visits||a.group.localeCompare(b.group)),types:[...typesSeen]};
}
function generateGang(G,progress,memory,seed=Date.now()){
 const p=profile(G,progress),mem=clean(memory),pool=streetCatalog(G,progress),rand=rng(seed),level=Math.min(rankFor(mem),3),ruleContext=rankedContext(p,mem),ledger=world(mem);
 // Preserve the conservative early-game behaviour, but use the full chapter
 // engine as soon as enough real locations are available.
 if(!p.endgame&&p.chapter<3)return generateLegacy(G,progress,memory,seed,true,true);
 const history=mem.history.slice(-7),latest=history.at(-1),recentThemes=history.map(x=>x.theme),recentTypes=history.flatMap(h=>h.log.filter(l=>l.status!=='unavailable').map(l=>l.type||l.key.split(':')[0]));
 const novelty=t=>{const i=mem.recent.lastIndexOf(location(t));return i===-1?0:9000+450*i};
 const groupVisits=g=>ledger.groups.find(x=>x.group===g)?.visits||0;
 const newStreet=!mem.history.some(h=>h.campaign?.street),priorFaction=latest?.campaign?.faction,unresolved=latest?.status==='partial'&&!!priorFaction;
 const factionBias=g=>!g||g==='Независимые'?0:groupVisits(g)*550+(g===priorFaction?(unresolved?-4200:3200):0);
 const arcList=themes.filter(t=>t.chapter&&!t.crime&&(!['shortcircuit','blindspot'].includes(t.id)||ruleContext.rank>=2)&&(t.id!=='professional'||ruleContext.rank>=3)&&t.steps.every(type=>pool.some(x=>x.type===type))&&(!t.robbery||pool.some(x=>x.type==='robbery'))).map(t=>[t,recentThemes.filter(x=>x===t.id).length*12+recentTypes.filter(x=>x===t.steps[0]).length*.45+(t.steps[0]==='raid'?1:0)+(newStreet&&t.id==='tempo'?-25:0)+(unresolved&&['blackbook','sector','relay'].includes(t.id)?-2:0)+rand()*3]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 for(const theme of arcList){
  const anchors=pool.filter(x=>x.type===theme.steps[0]).map(t=>[t,novelty(t)+factionBias(t.group)+rand()*2000]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
  for(const anchor of anchors)for(const radius of [2800,4300,6000]){
   const local=pool.filter(t=>distance(anchor,t)<=radius),used=new Set([location(anchor)]),stages=[{options:[anchor]}];let bad=false;
   const practiced=anchor.type==='range'?anchor.event.exactWeapons?.[level-1]:null;
   const take=(type,preferGroup='',accept=()=>true)=>{
    const candidates=local.filter(t=>t.type===type&&!used.has(location(t))&&accept(t));
    if(!candidates.length)return null;
    const t=candidates.map(x=>[x,novelty(x)+distance(anchor,x)*.7+factionBias(x.group)*.5+(preferGroup&&x.group!==preferGroup?1800:0)+rand()*1800]).sort((a,b)=>a[1]-b[1])[0][0];used.add(location(t));return t;
   };
   const group=anchor.group&&anchor.group!=='Независимые'?anchor.group:'';
   for(let i=1;i<theme.steps.length;i++){const t=take(theme.steps[i],i===2?'':group,i===1&&practiced==='sniper'?x=>x.type==='raid'&&openGround(x.id):()=>true);if(!t){bad=true;break}stages.push({options:[t]});}
   if(bad)continue;
   // Same-kind reserve preferred, never reuse a location anywhere in the graph.
   for(const [i,stage] of stages.entries()){
    const first=stage.options[0];
    const accept=i===1&&practiced==='sniper'?x=>openGround(x.id):i===0&&first.type==='range'?x=>x.event.exactWeapons?.[level-1]!=='sniper'||openGround(stages[1].options[0].id):()=>true;
    const reserve=take(first.type,first.group,accept);
    if(!reserve){bad=true;break}stage.options.push(reserve);
   }
   if(bad)continue;
   const faction=anchor.kind==='gang'?(anchor.group||'Независимые'):(stages.map(s=>s.options[0].group).find(x=>x&&x!=='Независимые')||'Независимые');
   const lastFaction=latest?.campaign?.faction;
   const followup=latest?.status==='partial'&&lastFaction===faction;
   const lastHero=mem.history.slice().reverse().map(h=>h.log.find(l=>['Люсия','Джейсон'].includes(l.hero))?.hero).find(Boolean);
   const hero=p.partner?(lastHero==='Люсия'?'Джейсон':'Люсия'):'Текущий персонаж';
   if(theme.id==='shortcircuit'){stages[0].shift=true;stages[1].shift=true;}
   if(theme.id==='tempo')stages[0].shift=true;
   else if(theme.id==='limited')stages[1].shift=true;
   const plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),ruleset:RULESET,street:true,ruleContext,theme:theme.id,name:theme.name+' · '+(anchor.kind==='gang'?faction:'Леонида'),brief:theme.goal,hero,level,radius,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages,campaign:{faction,chapter:ledger.chapter,goal:theme.goal,followup,fast:!!theme.fast,opening:anchor.title,skill:practiced||null}};
   if(tactical(plan)&&validate(plan,pool))return plan;
  }
 }
 return generateLegacy(G,progress,memory,seed,true,true);
}
function generateCrime(G,progress,memory,seed=Date.now()){
 const p=profile(G,progress),mem=clean(memory),rank=rankFor(mem),level=Math.min(rank,3),ruleContext=rankedContext(p,mem),rand=rng(seed),ledger=world(mem);
 const pool=crimeCatalog(G,progress).filter(t=>CRIME_RANK[t.variant]<=rank),tail=mem.history.slice(-18),recent=tail.flatMap(h=>h.log.filter(l=>l.status!=='unavailable').map(l=>l.variant));
 const novelty=t=>{const i=mem.recent.lastIndexOf(location(t));return i===-1?0:9000+450*i};
 const choices=themes.filter(t=>t.crime&&t.minRank<=rank&&t.slots.every(slot=>pool.some(x=>slot.includes(x.variant)))).map(t=>[t,tail.filter(h=>h.theme===t.id).length*20+recent.filter(v=>t.slots[0].includes(v)).length*.3+rand()*2]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 for(const theme of choices){
  const anchors=pool.filter(x=>!x.dynamic&&theme.slots[0].includes(x.variant)).map(x=>[x,novelty(x)+rand()*1800]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
  for(const anchor of anchors)for(const radius of [2800,4300,6000]){
   const local=pool.filter(t=>t.dynamic||distance(anchor,t)<=radius),used=new Set([location(anchor)]),stages=[{options:[anchor]}];let bad=false;
   const take=(variants,fixed=false)=>{
    const rows=local.filter(t=>!used.has(location(t))&&(!fixed||!t.dynamic)&&variants.includes(t.variant));
    if(!rows.length)return null;
    const t=rows.map(x=>[x,novelty(x)+distance(anchor,x)*.7+recent.filter(v=>v===x.variant).length*100+rand()*900]).sort((a,b)=>a[1]-b[1])[0][0];used.add(location(t));return t;
   };
   for(let i=1;i<4;i++){const t=take(theme.slots[i]);if(!t){bad=true;break}stages.push({options:[t]});}
   if(bad)continue;
   // A dynamic game event always has a fixed, already admitted alternative.
   for(const stage of stages){const first=stage.options[0],reserve=take([first.variant],true)||take(['store','liquor','fastfood','pawn','jewelry','bank','payday','atm'],true);if(!reserve){bad=true;break}stage.options.push(reserve);}
   if(bad)continue;
   const lastHero=mem.history.slice().reverse().map(h=>h.log.find(l=>['Люсия','Джейсон'].includes(l.hero))?.hero).find(Boolean);
   const hero=p.partner?(lastHero==='Люсия'?'Джейсон':'Люсия'):'Текущий персонаж';
   const plan={id:'UW-'+(seed>>>0).toString(36).toUpperCase().padStart(6,'0'),ruleset:RULESET,street:true,crime:true,ruleContext,theme:theme.id,name:theme.name,brief:theme.goal,hero,level,radius,anchor:{x:anchor.x,y:anchor.y,area:anchor.area},stages,campaign:{faction:'Ограбления',chapter:ledger.chapter,goal:theme.goal,followup:false,fast:false,opening:anchor.title}};
   if(tactical(plan)&&validate(plan,pool))return plan;
  }
 }
 return null;
}
function generate(G,progress,memory,seed=Date.now()){
 const mem=clean(memory),last=mem.history.filter(h=>h.status!=='superseded').at(-1);
 // Alternate complete families, instead of letting the much larger shop pool
 // drown out gang clearances or repeatedly issuing the same activity.
 const preferCrime=!!last?.campaign&&!last.campaign.crime;
 return preferCrime?(generateCrime(G,progress,mem,seed)||generateGang(G,progress,mem,seed)):(generateGang(G,progress,mem,seed)||generateCrime(G,progress,mem,seed));
}
function stepNumber(a){
 const seen=new Set(a.log.map(l=>l.stage));return seen.size+(seen.has(a.index)?0:1);
}
function cover(a){
 let n=3;for(const l of a.log){if(l.status==='failed'||l.escape==='caught')n-=2;else if(l.status==='partial')n-=1;}
 return clamp(n,0,3);
}
function scene(a){
 if(!campaign(a.plan))return null;
 const theme=themes.find(t=>t.id===a.plan.theme),last=a.log.filter(l=>l.stage!==a.index).at(-1),target=current(a),phase=a.index===0?'Входная линия':a.index===1?'Основная линия':a.index===2?'План Б':'Финальная директива';
 const text=a.exposed?(a.exposureMode==='continue'?'Новая директива: заверши оставшуюся зачистку открыто. Предыдущее условие стелса отменено.':'Цель меняется в той же игровой ситуации. Нужно выйти живым: продолжать зачистку не требуется.'):a.shifted?'Первый контакт подтверждён. Новый стиль действует на оставшихся противников на этой же базе.':a.escape?'Включён выход из фактического игрового розыска.':a.sale?'Сценарий ждёт подтверждения реальной игровой продажи.':a.index===0?theme.opening:a.index===1?theme.clean:a.index===2?theme.trouble:theme.final;
 const context=last?('Предыдущий результат: «'+last.title+'» · '+(results[last.status]||last.status)+'.'+(last.sale==='sold'&&a.index===3?' Сбыт подтверждён: промежуточную линию можно закрыть без дополнительного задания.':'')):(target.kind==='gang'?(a.plan.campaign.followup?'Продолжение незакрытой линии '+(target.group||'Независимые')+'.':'Объект группы: '+(target.group||'Независимые')+'.'):'Начальная точка: '+target.title+'.');
 const reserve=a.attempt>0&&!a.exposed&&!a.escape&&!a.sale;
 return {phase:a.exposed?'Изменение плана':reserve?'Резервная директива':a.shifted?'Смена стиля':phase,text:reserve?'Исходная цель недоступна. Следующая проверенная игровая цель: '+(target.event?.title||target.title)+'.':text,context:reserve&&target.group?'Фактическая группа резервной точки: '+target.group+'.':context,target:target?.event?.title||target?.title,step:stepNumber(a),cover:cover(a),goal:a.plan.campaign.goal};
}
function migrate(G,progress,memory,seed=Date.now()){
 const m=clean(memory),a=m.active;if(!a)return m;
 if(!repeatablePlan(a.plan)){
  const next=a.log.some(l=>l.status==='success'||l.status==='partial')?finish(m,a,'superseded',Date.now()):{...m,active:null};
  const plan=generate(G,progress,next,seed);return plan?start(next,plan):next;
 }
 if(a.plan.ruleset>=4&&!a.plan.street&&!a.log.length&&!a.escape&&!a.sale&&!a.exposed){const plan=generate(G,progress,{...m,active:null},seed);if(plan?.street)return start({...m,active:null},plan);}
 if(a.plan.ruleset===LEGACY_RULESET&&!a.log.length&&!a.escape&&!a.sale){const plan=generate(G,progress,{...m,active:null},seed);if(plan&&campaign(plan))return start({...m,active:null},plan);}
 if(tactical(a.plan))return m;
 // Discontinue the old non-operational dossier without a failure or lost earned points.
 let next={...m,active:null};
 if(a.log.some(x=>x.status==='success'||x.status==='partial'))next=finish(m,a,'superseded',Date.now());
 const plan=generate(G,progress,next,seed);return plan?start(next,plan):next;
}
function restartChapter(G,progress,memory,seed=Date.now()){
 const m=clean(memory),a=m.active;if(!a||(campaign(a.plan)&&a.plan.street))return m;
 const next=a.log.some(l=>l.status==='success'||l.status==='partial')?finish(m,a,'superseded',Date.now()):{...m,active:null};
 const plan=generate(G,progress,next,seed);
 return plan&&campaign(plan)?start(next,plan):m;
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
 if(!adaptive(a.plan)||hero==='Текущий персонаж')return hero;
 // A handoff is predetermined by the stage or a failed operation, not a random setting.
 return ((campaign(a.plan)?(a.index===1||a.index===2||a.index===3):(a.index===a.plan.stages.length-1))||previousResult(a)==='failed')?(hero==='Люсия'?'Джейсон':'Люсия'):hero;
}
function baseChallenge(a){
 const t=current(a);if(!t)return null;
 if(a.exposed&&a.exposureMode==='continue')return {id:'exposed-continue',title:'Смена сценария: открытый бой',body:'Ты подтвердил обнаружение. Незаметный этап закончен. Не возвращайся к началу: заверши текущую зачистку оставшихся игровых противников и выйди живым.',criteria:'Зачистка завершена, герой вышел живым.'+(a.plan.ruleContext?.rank===1?'':' С момента этой директивы не восполняй здоровье и броню.'),successLabel:'Зачистку закончил',partialLabel:'',branch:'Ситуация изменилась',recovery:true};
 if(a.exposed)return {id:'exposed',title:'Прервать текущую цель и выйти',body:'Ты подтвердил обнаружение до выполнения цели. Текущая игровая цель отменена. Покинь территорию живым и дождись исчезновения розыска, если он активен.',criteria:'Герой вышел живым и активного розыска нет. Это спасение операции, не чистая зачистка.',successLabel:'Вышел живым',partialLabel:'',branch:'Ситуация изменилась',recovery:true};
 if(a.sale)return {id:'sale',title:'Получить расчёт за игровую добычу',body:'Ты подтвердил, что в сумке есть добыча, которую GTA VI позволяет продать. Воспользуйся доступным внутриигровым скупщиком для этого содержимого и получи оплату. Если вещь уже превратилась в деньги или скупщик недоступен, сообщи об этом без штрафа.',criteria:'Игра подтвердила продажу добычи. Обычная зачистка или поездка без продажи не считаются дополнительным успехом.',successLabel:'Продажа подтверждена',partialLabel:'',branch:'Расчёт по контракту',recovery:false};
 if(a.escape)return {id:'escape',title:'Оторваться от игрового розыска',body:'Ты подтвердил, что основная цель выполнена, но розыск активен. Сейчас никаких новых адресов и заданий: продолжай ту же игровую ситуацию, пока розыск не исчезнет или герой не погибнет.',criteria:'Розыск снят, герой жив. Не начинай новый этап до результата.',successLabel:'Розыск снят',partialLabel:'',branch:'Неожиданное осложнение',recovery:true};
 const level=a.plan.level,old=!adaptive(a.plan),prior=previousResult(a),last=a.index===a.plan.stages.length-1;
 const heat=pressure(a),recovery=!old&&(prior==='failed'||prior==='partial'||heat>=2||(campaign(a.plan)&&a.index===2));
 const branch=recovery?(heat>=2?'Аварийный контракт':'Восстановление контракта'):prior==='unavailable'?'План изменён':last?'Финальная проверка':a.index===0?'Первый контакт':'Продолжение дела';
 const resource=level===3?'Без потери здоровья и без восполнения брони в ходе этапа.':level===2?'Не восстанавливай здоровье и броню во время этапа.':'Покинь территорию без розыска.';
 const raidBody='Зачисти присутствующих игровых противников и покинь точку. Если база пуста или банда не вернулась, запроси резерв.';
 const stashBody=a.plan.street?'Зачисти присутствующих противников и забери обычную доступную добычу на базе. Уникальные предметы не нужны. Если база пуста, запроси резерв. Если зачистка по правилам выполнена, но обычной добычи нет, подтверди только зачистку.':'Вынеси обычную игровую добычу и уйди живым: полная зачистка необязательна. Если добычи нет, запроси резерв.';
 const make=(id,title,body,criteria,successLabel='Условия выполнены',partialLabel='Цель с нарушением')=>({id,title,body,criteria,successLabel,partialLabel,branch,recovery});
 if(t.type==='raid'){
  if(old)return make('legacy-raid','Закрыть игровую операцию',raidBody,'Без обнаружения. Если тебя заметили, но цель выполнена, отметь осложнение.','Чисто','С обнаружением');
  if(recovery)return make('recover-raid','Исправить последствия',raidBody,'Выполни цель и закончи без розыска. Если розыск остался, но зачистка выполнена — осложнение.','Зачистка без розыска','Зачистка с розыском');
  if(a.index===0){const exact=['ghost','shadow','echo','blindspot','relay'].includes(a.plan.theme);return exact?make('first-ghost-'+level,'Незаметный вход',raidBody,'Ни одного обнаружения. '+(level>1?resource:'Покинь территорию живым.'),'Чистая операция'):make('first-control-'+level,'Первый контакт',raidBody,'Зачистка и выход без розыска. '+(level>1?resource:'Не погибай во время этапа.'));}
  if(last)return make('final-'+level,'Финал: чистый выход',raidBody,'Зачистка и выход без розыска. '+(level>1?resource:'Не погибай во время этапа.'));
  if(a.plan.theme==='ghost')return make('ghost-'+level,'Тень без следа',raidBody,'Без обнаружения. '+resource);
  return make('precision-'+level,'Проверка выдержки',raidBody,resource+' '+(level>1?'Не погибай и не начинай этап заново.':'Если цель выполнена, но остался розыск, отметь осложнение.'));
 }
 if(t.type==='stash'){
  if(old)return make('legacy-stash','Вынести обычную добычу',stashBody,'Добыча вынесена — успех. Если вышел живым, но без добычи, отметь частичное выполнение.','Добыча вынесена','Частично');
  if(recovery)return make('recover-stash',a.plan.street?'Восстановительная зачистка с добычей':'Спасти контракт добычей',stashBody,(a.plan.street?'Зачисти базу и выйди с обычной добычей, живым и без розыска.':'Покинь игровую территорию с обычной добычей, живым и без розыска.')+' Если добыча вынесена, но розыск остался — осложнение.','Добыча без розыска','Добыча с розыском');
  if(['echo','blindspot','blackbook'].includes(a.plan.theme))return make('loot-quiet-'+level,a.plan.street?'Тихая зачистка с добычей':'Добыча вместо зачистки',stashBody,(a.plan.street?'Зачистка завершена, обычная добыча вынесена без обнаружения. ':'Обычная добыча вынесена без обнаружения. ')+(level>1?resource:''),'Добыча без обнаружения','Добыча с нарушением');
  return make('loot-exit-'+level,a.plan.street?'Зачистка с добычей':'Вынос добычи',stashBody,(a.plan.street?'Зачистка завершена, добыча вынесена и розыска нет. ':'Добыча вынесена и розыска нет. ')+(level>1?resource:''),'Условия выполнены','Добыча с нарушением');
 }
 if(t.type==='robbery'&&t.crime){
  const variants={
   store:'Получи обычную наличность в доступном игровом магазине.',
   liquor:'Получи обычную наличность в доступном игровом алкомаркете.',
   fastfood:'Получи обычную наличность в доступной игровой точке фастфуда.',
   deli:'Получи обычную наличность в доступном игровом кафе.',
   kiosk:'Получи обычную наличность в доступном игровом киоске.',
   gunstore:'Получи обычную игровую добычу в доступном оружейном магазине, если само действие ограбления возможно.',
   pawn:'Получи обычную игровую добычу в ломбарде; уникальные предметы не нужны.',
   jewelry:'Получи обычную игровую добычу в ювелирном магазине; уникальные предметы не нужны.',
   payday:'Получи обычную игровую добычу в конторе микрозаймов, только если операция доступна.',
   bank:'Выполни доступное игровое ограбление банка, без требования хранилища.',
   vault:'Выполни реальную игровую операцию с банковским хранилищем, только при действительной возможности.',
   atm:'Получи добычу из отмеченного буксируемого игрового банкомата только с доступным в игре снаряжением.',
   home:'Ограбь одно доступное в самой GTA VI жилище и получи обычную игровую добычу.',
   street:'Воспользуйся действительным игровым действием уличного ограбления без вреда мирным NPC.',
   vehicle:'Угони доступный для продажи в самой игре автомобиль и получи подтверждённую игровую оплату.',
   van:'Выполни фактически доступное в игре ограбление инкассаторского фургона и получи обычную добычу.',
   intercept:'Заверши реально возникшее криминальное событие GTA VI и получи доступную игровую добычу.',
   tip:'Выполни уже доступную в игре наводку на ограбление и получи обычную добычу.',
   lab:'Если в игре осталась активная незавершённая лаборатория Kitty Litter, закрой её по игровой цели.'
  };
  const admission=t.dynamic?' Если подходящей возможности сейчас нет, не ищи и не жди — запроси фиксированный резерв.':' Если точка закрыта или необходимая игровая возможность недоступна, запроси резерв.';
  const criteria=(t.variant==='vehicle'?'Игра подтвердила продажу.':t.variant==='lab'?'Игра подтвердила завершение активной операции.':'Реальная игровая добыча получена.')+' Герой вышел живым, мирные NPC не пострадали. '+(level>=2&&!recovery?resource:'');
  return make('crime-'+t.variant,CRIME_LABEL[t.variant],variants[t.variant]+admission,criteria,'Игровая цель выполнена','Цель с нарушением');
 }
 if(t.type==='robbery')return make('contract-'+level+(recovery?'-recovery':''),t.variant==='payday'?'Контракт в микрозаймах':t.variant==='bank'?'Банковский контракт':'Ювелирный контракт','Вернись к уже пройденной точке ограбления в GTA VI, только если она снова доступна. Заверши внутриигровую активность и выйди живым. Если точка закрыта, запроси резерв.',level>1&&!recovery?'Активность завершена, без гибели и без восполнения здоровья/брони после начала.':'Активность завершена и герой вышел живым.','Контракт выполнен','Контракт с нарушением');
 if(t.type==='range'){
  const difficulty=level===1?'Начальный (Beginner)':level===2?'Средний (Intermediate)':t.event.advanced==='Master'?'Мастер (Master)':'Продвинутый (Advanced)';
  return make('range-'+level+(recovery?'-recovery':''),'Полевой экзамен в тире','В игровом меню тира выбери «'+t.event.title+'», сложность '+difficulty+'. '+(campaign(a.plan)?'Если именно эта ступень закрыта, используй резерв.':'Если ступень ещё закрыта, возьми ближайшую открытую более низкую.')+' Подходящее оружие можно арендовать в тире.','Финиш с '+(level===1?'серебряной или золотой':'золотой')+' медалью. Учитывается сам новый результат, не старая отметка.','Результат получен','Финиш без цели');
 }
 if(t.type==='race')return make('race-'+level+(recovery?'-recovery':''),'Проверка на трассе','Открой уже пройденный игровой заезд «'+t.event.title+'» на '+t.title+'. Используй допущенного игрой героя и транспорт.',level===3&&!recovery?'Первое место. Остальной финиш — осложнение.':'Место 1–3. Остальной финиш — осложнение.','Цель достигнута','Финиш без цели');
 return make('legacy','Игровая операция','Выполни указанную игровую активность.','Подтверди только фактический результат.');
}
// GTA VI game-only rule packs. Unknown inventories are never treated as owned.
// Sniper-only contracts are limited to confirmed large exterior/mixed locations;
// strict stealth contracts do not demand a loud weapon or suppressor.
const OPEN_GROUND=new Set(['m7compound','m7grow','saberyard','walker']);
const CLOSE_GROUND=new Set(['kingpin','kolt-stash','manatee','backroom','gas','cigar','sneaker','southside','animals','laperle']);
function openGround(id){return OPEN_GROUND.has(id)}
const conditions={
 'no-focus':{id:'no-focus',title:'Без концентрации',text:'Не включай обычную или боевую концентрацию в течение всего этапа.'},
 'no-tags':{id:'no-tags',title:'Без отметок противников',text:'Не отмечай игровых противников вручную или через бинокль. Мини-карта разрешена.'},
 'one-run':{id:'one-run',title:'Одна попытка',text:'Не перезагружай сохранение и не перезапускай этап до его исхода.'},
 'nonlethal':{id:'nonlethal',title:'Нелетальный исход',text:'В игровой операции обезвредь противников, не убивая их. Если противник погиб, полный успех уже недоступен.'},
 'solo':{id:'solo',title:'Самостоятельная операция',text:'Выполни этап выбранным героем без боевой помощи напарника. Если напарник есть, оставь его вне операции.'},
 'partner':{id:'partner',title:'Работа вдвоём',text:'Начни внутриигровую операцию вместе с Джейсоном и Люсией и закончи её обоими живыми.'},
 'restrained':{id:'restrained',title:'Профессиональный результат',text:'Заверши игровую зачистку без вреда мирным NPC и без лишней агрессии. Не требуем изменения текущего криминального профиля.'},
 'silent-first':{id:'silent-first',title:'Первый контакт скрытно',text:'Первого игрового противника обезвредь скрытно, без выстрелов и без концентрации.'},
 'no-reload':{id:'no-reload',title:'Быстрая смена оружия',text:'Не нажимай ручную перезарядку. Автоматическая перезарядка самой игрой не считается нарушением. Можно переключаться между заряженными игровыми стволами.'},
 'hip-only':{id:'hip-only',title:'Стрельба от бедра',text:'Если используешь огнестрельное оружие, стреляй только без режима прицеливания.'},
 'precision-only':{id:'precision-only',title:'Только точное прицеливание',text:'Все выстрелы из огнестрельного оружия делай в игровом режиме точного прицеливания.'},
 'suppressed-only':{id:'suppressed-only',title:'Бесшумное оружие',text:'Используй только доступное игровое оружие с глушителем; рукопашные действия разрешены.'},
 'no-explosives':{id:'no-explosives',title:'Без взрывов',text:'Не применяй игровую взрывчатку в течение этапа.'},
 'no-cover':{id:'no-cover',title:'Без режима укрытия',text:'Не используй действие прилипания к укрытию. Обычное перемещение и стены разрешены.'},
 'one-gun':{id:'one-gun',title:'Одно огнестрельное оружие',text:'При входе выбери одно уже имеющееся огнестрельное оружие. Не используй другое оружие, взрывчатку или боевые рукопашные атаки до выхода; перезарядка разрешена.'},
 'knife-throw':{id:'knife-throw',title:'Метательный нож',text:'В ходе текущей игровой зачистки хотя бы одного противника нейтрализуй метанием ножа. Остальных можно обезвредить любым разрешённым способом.'},
 'knife-only':{id:'knife-only',title:'Только нож',text:'До конца этой игровой зачистки используй только нож: удары или метание. Если нож больше недоступен, замени правило без смены базы.'},
 'distraction':{id:'distraction',title:'Отвлечение предметом',text:'До первого контакта воспользуйся игровой механикой броска найденного отвлекающего предмета. Если подходящего предмета на базе нет, замени правило.'},
 'whistle':{id:'whistle',title:'Свист',text:'До первого контакта используй игровой свист, чтобы вызвать реакцию охранника. Если соответствующее действие недоступно, замени правило.'},
 'move-npc':{id:'move-npc',title:'Перенос NPC',text:'Во время тихой игровой зачистки воспользуйся действием переноса одного уже обезвреженного противника. Если игра не предлагает действие, замени правило.'},
 'unarmed-only':{id:'unarmed-only',title:'Без оружия',text:'Обезвреживай игровых противников только безоружным ближним боем. Огнестрельное, холодное и метательное оружие не используй.'},
 'melee-counter':{id:'melee-counter',title:'Контратака',text:'Если на этой игровой базе доступен рукопашный контакт, выполни хотя бы одну успешную игровую контратаку. Если такого контакта нет, замени правило.'},
 'found-only':{id:'found-only',title:'Оружие с базы',text:'Продолжи игровую зачистку только оружием, фактически подобранным на этой базе. Если подходящего оружия нет, замени правило.'},
 'quick-swap':{id:'quick-swap',title:'Без оружейного колеса',text:'В ходе игровой зачистки используй два экипированных огнестрельных оружия, переключаясь между ними только быстрым переключением. Обычная перезарядка разрешена.'},
 'sidearms':{id:'sidearms',title:'Только короткоствольное',text:'Из огнестрельного оружия используй только короткоствольное из собственного игрового снаряжения. Взрывчатка и другие типы оружия не разрешены.'},
 'no-consumables':{id:'no-consumables',title:'Без расходников',text:'С начала игровой зачистки не используй расходуемые предметы из колеса, включая восстановление здоровья, брони и концентрации. Боеприпасы разрешены.'},
 'no-resupply':{id:'no-resupply',title:'Без пополнения боезапаса',text:'Не пополняй боезапас вручную из багажника, комплектов или найденных припасов. Перезарядка из текущего запаса и неизбежный автоматический подбор не считаются нарушением.'},
 'cover-only':{id:'cover-only',title:'Стрельба из игрового укрытия',text:'Все выстрелы на этапе делай только в активном режиме укрытия GTA VI. Если игра не даёт подходящего укрытия, замени правило.'},
 'focus-on':{id:'focus-on',title:'Нелетальная боевая концентрация',text:'Используй боевую концентрацию, чтобы нелетально обезвредить хотя бы одного игрового противника. Остальных тоже обезвреживай нелетально. Если способность недоступна, замени правило.'},
 'mark-first':{id:'mark-first',title:'Разведка с отметкой',text:'До первого контакта вручную отметь хотя бы одного реального игрового противника. Если игра не предлагает отметку, замени правило.'},
 'shoulder-swap':{id:'shoulder-swap',title:'Два плеча',text:'В течение этой игровой зачистки используй обе стороны штатного прицеливания GTA VI хотя бы по одному разу.'},
 'throwable-use':{id:'throwable-use',title:'Метательное снаряжение',text:'На этой игровой базе хотя бы один раз используй доступное игровое метательное снаряжение категории взрывчатки. Остальная зачистка свободна. Если снаряжения нет, замени правило.'},
 'blunt-only':{id:'blunt-only',title:'Тупое оружие ближнего боя',text:'В игровой зачистке используй только имеющееся тупое оружие ближнего боя. Ножи, выстрелы и взрывчатка не разрешены.'},
 'stun-gun':{id:'stun-gun',title:'Электрошокер',text:'Нелетально обезвредь хотя бы одного игрового противника имеющимся электрошокером; остальных обезвреживай нелетально. Если электрошокера нет, замени правило; не добывай его специально.'},
 'longarms':{id:'longarms',title:'Только длинноствольное',text:'Из огнестрельного оружия используй только игровые длинноствольные слоты. Остальные виды оружия не разрешены.'},
 'unsuppressed-only':{id:'unsuppressed-only',title:'Без глушителя',text:'На этой открытой игровой зачистке используй только доступное огнестрельное оружие без глушителя.'},
 'flash-use':{id:'flash-use',title:'Светошумовая граната',text:'Во время текущей зачистки используй имеющуюся игровую светошумовую гранату хотя бы один раз. Если её нет, замени правило.'},
 'frag-use':{id:'frag-use',title:'Осколочная граната',text:'Во время текущей зачистки используй имеющуюся игровую осколочную гранату хотя бы один раз. Если её нет, замени правило.'},
 'sticky-use':{id:'sticky-use',title:'Липкая бомба',text:'Во время текущей зачистки используй имеющуюся игровую липкую бомбу хотя бы один раз. Если её нет, замени правило.'},
 'molotov-use':{id:'molotov-use',title:'Коктейль Молотова',text:'Во время текущей зачистки используй имеющийся игровой коктейль Молотова хотя бы один раз. Если его нет, замени правило.'},
 'mask-on':{id:'mask-on',title:'Маска',text:'Перед началом игровой зачистки надень доступную игровую маску и не снимай до конца этапа. Если маски нет, замени правило.'},
 'no-firearms':{id:'no-firearms',title:'Без выстрелов',text:'Не стреляй и не применяй игровую взрывчатку. Рукопашная и обычные отвлечения разрешены.'},
 'melee-only':{id:'melee-only',title:'Только ближний бой',text:'Если требуется атаковать, используй кулаки или игровое оружие ближнего боя; никаких выстрелов, взрывчатки и метательного оружия.'}
};
const classes=[
 {id:'pistol',title:'Пистолеты',text:'Используй только пистолеты, не револьверы. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'},
 {id:'revolver',title:'Револьверы',text:'Используй только револьверы. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'},
 {id:'smg',title:'Пистолеты-пулемёты',text:'Из огнестрельного оружия используй только ПП. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'},
 {id:'shotgun',title:'Дробовики',text:'Из огнестрельного оружия используй только дробовики. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'},
 {id:'rifle',title:'Штурмовые винтовки',text:'Используй только штурмовые винтовки. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'},
 {id:'tactical',title:'Тактические винтовки',text:'Используй только тактические винтовки. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'},
 {id:'machine-gun',title:'Пулемёты',text:'Используй только игровые пулемёты. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'},
 {id:'launcher',title:'Гранатомёты и ракетницы',text:'Используй только оружие игровой категории пусковых установок. Другие классы оружия и боевые рукопашные атаки запрещены.'},
 {id:'sniper',title:'Снайперские винтовки',text:'Из огнестрельного оружия используй только снайперские винтовки. Другие классы оружия, боевые рукопашные атаки и взрывчатка запрещены.'}
];
const hash=s=>{let n=2166136261;for(let i=0;i<s.length;i++){n^=s.charCodeAt(i);n=Math.imul(n,16777619)}return n>>>0};
function robberyRule(a,base){
 const t=current(a),c=a.plan.ruleContext||{},rank=c.rank||a.plan.level,rand=rng(hash(a.plan.id+'|'+t.key+'|'+a.index)),r=[];
 const skip=(a.ruleSkips||[]).some(x=>x.stage===a.index),blocked=new Set([...(c.missing||[]),...(a.ruleSkips||[]).map(x=>x.id)]),recent=[...(c.recent||[]),...a.log.filter(x=>x.status!=='unavailable').map(x=>x.rule)];
 const add=(id,title,text,needsContext=false,weapon=null,needsPartner=false)=>r.push({id,title,conditions:[{id,title,text}],needsContext,weapon,needsWeapon:!!weapon,needsPartner});
 const simple=['store','liquor','fastfood','deli','kiosk','gunstore','home','street','atm','vehicle'].includes(t.variant);
 const combat=['pawn','jewelry','bank','payday','vault','van','intercept','lab'].includes(t.variant);
 add('one-run','Одна попытка',conditions['one-run'].text);
 add('restrained','Без лишней агрессии','Во время игрового контракта не причиняй вреда мирным NPC.');
 if(['store','liquor','fastfood','deli','kiosk','gunstore'].includes(t.variant))add('register-only','Только касса','Получи только обычную игровую наличность из кассы; необязательная добыча не требуется.');
 if(simple&&t.variant!=='vehicle')add('robbery-no-shots','Без выстрелов','Не стреляй и не применяй игровую взрывчатку. Обычные игровые действия ограбления разрешены.');
 if(t.variant==='vehicle')add('vehicle-intact','Сохранить состояние машины','Сдай игровой автомобиль без нового повреждения после получения. Если продажа не подтверждена игрой, цель не засчитана.');
 if(rank>=2){
  if(c.focus)add('focus-off','Без концентрации',conditions['no-focus'].text);
  add('no-consumables','Без расходников',conditions['no-consumables'].text);
  if(!skip&&t.variant!=='vehicle'&&t.variant!=='atm')add('mask-on','Игровая маска',conditions['mask-on'].text,true);
  if(!skip&&t.safeAccess&&['pawn','jewelry','bank','payday'].includes(t.variant))add('ordinary-safe','Обычный игровой сейф','В ходе этой операции получи обычную добычу из доступного сейфа. Если обычной добычи нет или сейф недоступен, замени правило.',true);
 }
 if(rank>=3){
  if(combat)add('no-resupply','Без пополнения боезапаса',conditions['no-resupply'].text);
  if(combat&&!skip){
   for(const w of classes.filter(w=>['pistol','revolver','smg','shotgun','rifle','tactical'].includes(w.id)))add('robbery-'+w.id,'Если возникнет бой: '+w.title,'Если возникнет игровой бой, используй только '+w.title.toLowerCase()+'. Не провоцируй бой специально; мирным NPC вредить нельзя.',false,w.id);
   add('robbery-no-reload','Без ручной перезарядки','Если возникнет игровой бой, не нажимай ручную перезарядку. Автоматическая разрешена.');
  }
  if(!skip&&c.partner&&['pawn','jewelry','bank','payday','vault'].includes(t.variant))add('partner','Вдвоём',conditions.partner.text,true,null,true);
 }
 let pool=r.filter(x=>!blocked.has(x.id)&&(!skip||!x.needsContext&&!x.needsWeapon&&!x.needsPartner));
 if(!pool.length)pool=r.filter(x=>!x.needsContext&&!x.needsWeapon&&!x.needsPartner);
 const fresh=pool.filter(x=>!recent.slice(-4).includes(x.id));if(fresh.length)pool=fresh;
 const chosen=pool.map(x=>[x,recent.filter(y=>y===x.id).length*6+(Number(c.ruleFrequency?.[x.id])||0)*.8+rand()*2]).sort((a,b)=>a[1]-b[1])[0][0];
 const cs=chosen.id==='focus-off'?[conditions['no-focus']]:chosen.conditions.slice(),more=[...(c.focus?['no-focus']:[]),'no-consumables','one-run',...(combat?['no-resupply']:[])].filter(x=>x!==chosen.id&&!(chosen.id==='focus-off'&&x==='no-focus')&&!cs.some(y=>y.id===x));
 // Basic rank gets a single rule. Higher ranks combine compatible gameplay
 // restrictions without requiring a firefight or artificial police pursuit.
 const count=rank>=4?3:rank>=2?2:1;
 if(rank>=2&&!base.recovery)for(const id of more.map(x=>[x,rand()]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])){if(cs.length>=count)break;cs.push(conditions[id]);}
 return {...chosen,conditions:cs,stealth:false};
}
function mechanicRule(a,base){
 const t=current(a),c=a.plan.ruleContext||{},level=a.plan.level,stealth=/ghost|loot-quiet/.test(base.id),modern=c.director===2&&a.plan.street,rank=c.rank||(level===3?4:level);
 const seed=hash(a.plan.id+'|'+a.index+'|'+t.key+'|'+base.id),rand=rng(seed);
 const skipped=Array.isArray(a.ruleSkips)?a.ruleSkips.filter(x=>x.stage===a.index):[],blocked=new Set([...(Array.isArray(c.missing)?c.missing:[]),...(a.ruleSkips||[]).map(x=>x.id)]);
 const used=[...(Array.isArray(c.recent)?c.recent:[]),...a.log.filter(x=>x.status!=='unavailable').map(x=>x.rule)].map(x=>x==='pistol-focus'?'pistol':x);
 const available=[],add=(id,title,cs,weapon=null,weight=0,needsPartner=false,needsContext=false)=>available.push({id,title,conditions:cs,weapon,needsWeapon:!!weapon,needsPartner,...(needsContext?{needsContext:true}:{}),weight});
 const firstFocus=!a.plan.street&&!!c.firstFocus&&a.index===0&&t.type==='raid';
 const focus=!!c.focus;
 if(t.type==='range'){const cs=[focus?conditions['no-focus']:conditions['one-run']];if(level===3&&focus)cs.push(conditions['one-run']);return {id:focus?'range-focus':'range-run',title:focus?'Тир без концентрации':'Одна попытка',conditions:cs,weapon:null,needsWeapon:false,stealth:false};}
 if(t.type==='race')return {id:'one-run',title:conditions['one-run'].title,conditions:[conditions['one-run']],weapon:null,needsWeapon:false,stealth:false};
 if(focus)add('focus-off','Без концентрации',[conditions['no-focus']],null,firstFocus?-30:0);
 add('one-run','Без перезапуска',[conditions['one-run']],null,base.id.startsWith('precision')?1:0);
 if(t.kind==='gang'){
  if(a.plan.street){
   add('restrained','Профессиональная зачистка',[conditions['restrained']],null,stealth?-.4:0);
   add('no-explosives','Без взрывов',[conditions['no-explosives']],null,t.type==='stash'?-.6:.3);
   if(!skipped.length&&!base.recovery&&!firstFocus){
    if(stealth)add('suppressed-only','Тихий контакт',[conditions['suppressed-only']],'suppressed',-.35);
    if(t.type==='raid'&&!stealth&&level>=2){
     add('precision-only','Точное прицеливание',[conditions['precision-only']],null,0);
     if(CLOSE_GROUND.has(t.id))add('hip-only','Без прицела',[conditions['hip-only']],null,-.2);
     if(level>=2)add('no-reload','Два заряженных ствола',[conditions['no-reload']],'two-guns',.1);
    }
   }
   if(a.plan.theme==='professional'&&a.index===0&&t.type==='raid'&&!base.recovery&&!skipped.length&&base.id!=='shift-second'){
    return {id:'nonlethal',title:'Нелетальная зачистка',conditions:[conditions['nonlethal'],conditions['restrained']],weapon:null,needsWeapon:false,stealth};
   }
   if(a.plan.theme==='blindspot'&&a.index===0&&focus&&!base.recovery&&base.id!=='shift-second')return {id:'blind-clear',title:'Слепая зачистка',conditions:[conditions['no-focus'],conditions['no-tags']],weapon:null,needsWeapon:false,stealth:true};
  }
  if(modern&&!base.recovery){
   const addCondition=(id,weapon=null,needsContext=false,weight=0)=>add(id,conditions[id].title,[conditions[id]],weapon,weight,false,needsContext);
   addCondition('no-resupply',null,false,-.1);
   if(level>=2)addCondition('no-consumables');
   if(CLOSE_GROUND.has(t.id)&&t.type==='raid'&&level>=2)addCondition('unarmed-only',null,false,.1);
   if(!skipped.length){
    // A real in-game item or prompt is never assumed to be available.
    addCondition('knife-throw','knife',true,-.4);
    if(CLOSE_GROUND.has(t.id)||stealth)addCondition('knife-only','knife',true,.1);
    addCondition('sidearms','sidearms',false,-.1);
    addCondition('longarms','longarms',false,.1);
    if(!stealth)addCondition('stun-gun','stun-gun',true,-.2);
    if(CLOSE_GROUND.has(t.id)&&t.type==='raid'&&level>=2)addCondition('blunt-only','blunt',true);
    if(!stealth){
     addCondition('shoulder-swap','any');
     if(level>=2){addCondition('quick-swap','two-guns');addCondition('cover-only','any',true);addCondition('unsuppressed-only','unsuppressed');addCondition('flash-use','flash',true);}
     if(t.type==='raid'&&level>=2&&openGround(t.id)){addCondition('throwable-use','explosives',true,-.9);addCondition('frag-use','frag',true,-.9);addCondition('sticky-use','sticky',true,-.9);addCondition('molotov-use','molotov',true,-.9);}
    }
    if(focus&&!stealth)addCondition('focus-on','any',true,-.2);
    if(base.id==='shift-second')addCondition('found-only',null,true,-.3);
    if(base.id!=='shift-second'){
     addCondition('mask-on',null,true,.1);
     if(stealth){
      addCondition('distraction',null,true,-.5);
      addCondition('whistle',null,true,-.5);
      addCondition('move-npc',null,true,-.3);
      addCondition('mark-first',null,true,-.3);
     }
    }
    if(!stealth&&CLOSE_GROUND.has(t.id)&&t.type==='raid'&&level>=2)addCondition('melee-counter',null,true,-1.2);
   }
  }
  add('no-tags','Без разметки врагов',[conditions['no-tags']],null,stealth?-.5:.5);
  add('no-cover','Без прилипания к укрытию',[conditions['no-cover']],null,stealth?1:0);
  if(c.partner&&!skipped.length&&base.id!=='shift-second')add('solo','Один герой',[conditions['solo']],null,.2,true);
  if(t.type==='raid'&&level>=2&&!base.recovery)add('nonlethal','Нелетальная операция',[conditions['nonlethal']],null,.2);
  if(t.type==='stash'&&t.safeAccess&&(!a.plan.street||CLOSE_GROUND.has(t.id))){
   add('no-firearms','Добыча без выстрелов',[conditions['no-firearms']],null,-.65);
   add('melee-only','Рукопашный контракт',[conditions['melee-only']],null,-.55);
  }
  if(!skipped.length&&!base.recovery&&!firstFocus){
   const cs=conditions['one-gun'];
   add('one-gun','Один ствол',[cs],'any',.2);
   for(const w of classes){
    if(['sniper','machine-gun','launcher'].includes(w.id)&&(!openGround(t.id)||t.type!=='raid'))continue;
    if(['machine-gun','launcher'].includes(w.id)&&(level<3||(modern&&rank<4)))continue;
    if(stealth&&['shotgun','sniper','machine-gun','launcher'].includes(w.id))continue;
    if(t.type==='stash'&&['shotgun','sniper','rifle','tactical','machine-gun','launcher'].includes(w.id))continue;
    add(w.id,w.title,[{id:'weapon-only',title:'Только '+w.title.toLowerCase(),text:w.text}],w.id,stealth&&w.id==='pistol'?-.3:-.1);
   }
  }
 }
 if(t.type==='robbery'&&c.partner&&!skipped.length&&!base.recovery)add('partner','Работа вдвоём',[conditions['partner']],null,-.2,true);
 // The first post-story operation after this upgrade explicitly exercises the
 // player's requested Focus restriction. The next stages rotate classes and styles.
 if(firstFocus&&!skipped.length&&level>=2&&!blocked.has('pistol')){
  const w=classes[0];return {id:'pistol-focus',title:'Пистолет без концентрации',conditions:[{id:'weapon-only',title:'Только '+w.title.toLowerCase(),text:w.text},conditions['no-focus']],weapon:'pistol',needsWeapon:true,stealth};
 }
 const prior=a.log.filter(l=>l.stage<a.index).at(-1);
 const practiced=prior?.rangeWeapon;
 const eligible=available.filter(x=>!blocked.has(x.id));
 if(prior?.status==='success'&&practiced&&t.type==='raid'&&!base.recovery&&!skipped.length){
  const carry=eligible.find(x=>x.weapon===practiced);
  if(carry){const cs=carry.conditions.slice();if(focus&&level>=2)cs.push(conditions['no-focus']);return {...carry,id:carry.id,title:carry.title+' · после тира',conditions:cs,stealth};}
  if(campaign(a.plan)&&focus)return {id:'focus-off',title:'Полевой экзамен без концентрации',conditions:[conditions['no-focus']],weapon:null,needsWeapon:false,stealth};
 }
 let pool=eligible.length?eligible:available.filter(x=>!x.needsWeapon&&!x.needsPartner&&!x.needsContext);
 if(modern){
  const easy=new Set(['one-run','restrained','no-explosives','no-resupply','suppressed-only','one-gun','pistol','revolver','smg','shotgun','rifle','tactical','sidearms','longarms','mask-on']);
  const expert=new Set(['knife-only','unarmed-only','melee-counter','blunt-only','found-only','cover-only','stun-gun','throwable-use','frag-use','sticky-use','molotov-use','nonlethal']);
  const ranked=pool.filter(x=>rank===1?easy.has(x.id):rank===2?!expert.has(x.id):true);if(ranked.length)pool=ranked;
  const local=a.log.filter(l=>l.status!=='unavailable').map(l=>l.rule);
  const localFresh=pool.filter(x=>!local.includes(x.id));if(localFresh.length)pool=localFresh;
  const fresh=pool.filter(x=>!used.slice(-3).includes(x.id));if(fresh.length)pool=fresh;
 }
 const chosen=pool.map(x=>[x,x.weight+used.filter(y=>y===x.id).length*6+(modern?(Number(c.ruleFrequency?.[x.id])||0)*.8:0)+rand()*2.2]).sort((a,b)=>a[1]-b[1])[0][0];
 const cs=chosen.conditions.slice();
 if(focus&&chosen.id!=='focus-off'&&chosen.id!=='focus-on'&&(firstFocus||(level===3&&(chosen.needsWeapon||chosen.id==='no-tags')))&&!cs.some(x=>x.id==='no-focus'))cs.push(conditions['no-focus']);
 if(modern&&level>=2&&!base.recovery){
  const seen=[...(c.recentMechanics||[]),...a.log.filter(l=>l.status!=='unavailable').flatMap(l=>l.mechanics||[])];
  const conflicts={'focus-on':['no-focus'],'mark-first':['no-tags'],'cover-only':['no-cover'],'throwable-use':['no-explosives'],'flash-use':['no-explosives'],'frag-use':['no-explosives'],'sticky-use':['no-explosives'],'molotov-use':['no-explosives']};
  const options=['no-tags','no-cover',...(focus?['no-focus']:[]),'no-explosives'].filter(id=>!cs.some(x=>x.id===id)&&!(conflicts[chosen.id]||[]).includes(id)&&!(id==='no-explosives'&&cs.some(x=>['weapon-only','one-gun','no-firearms','melee-only','nonlethal','knife-only','unarmed-only','sidearms','found-only','focus-on','longarms','stun-gun','blunt-only','unsuppressed-only'].includes(x.id))));
  const ranked=options.map(id=>[id,seen.slice(-12).filter(x=>x===id).length+rand()]).sort((a,b)=>a[1]-b[1]);
  const count=rank>=4?3:2;
  for(const [id] of ranked){if(cs.length>=count)break;cs.push(conditions[id]);}
 }
 return {...chosen,conditions:cs,stealth};
}
function challenge(a){
 const base=baseChallenge(a);
 if(base&&a.plan.street&&a.plan.stages[a.index]?.shift&&current(a)?.type==='raid'&&!a.exposed&&!a.escape&&!a.sale){
  if(!a.shifted)return {...base,id:'shift-first',title:'Зачистка · первая фаза',body:'Начни зачистку: первого игрового противника обезвредь скрытно. После этого нажми «Первый контакт завершён», и сценарий раскроет следующий стиль на этой же базе. Если противник один, заверши этап обычным отчётом.',criteria:'Первый контакт скрытно; затем выполнить оставшуюся зачистку по новой директиве.'+(a.plan.ruleContext?.director===2?(a.plan.level===3?' С начала этапа не теряй здоровье и не восполняй броню.':a.plan.level===2?' С начала этапа не восполняй здоровье и броню.':''):''),rule:{id:'silent-first',title:'Без выстрелов на первом контакте',conditions:[a.plan.ruleContext?.rank===1?{...conditions['silent-first'],text:'Первого игрового противника обезвредь скрытно, без выстрелов. Концентрация разрешена.'}:conditions['silent-first']],needsWeapon:false,needsPartner:false},stealth:true,shift:true,successLabel:'Зачистка выполнена',partialLabel:'Цель с нарушением'};
  if(a.plan.ruleContext?.director===2){
   const rule=mechanicRule(a,{...base,id:'shift-second',recovery:false});
   const resources=a.plan.level===3?' С начала этапа не теряй здоровье и не восполняй броню.':a.plan.level===2?' С начала этапа не восполняй здоровье и броню.':'';
   return {...base,id:'shift-second',title:'Новая директива: '+rule.title,body:'Продолжай эту же зачистку. Выполни новое правило для оставшихся игровых противников. Не возвращайся к началу.',criteria:'Оставшиеся противники обезврежены, герой покинул базу живым. Продолжение соответствует новой директиве.'+resources,rule,shifted:true,stealth:false,successLabel:'Зачистка и новое правило выполнены',partialLabel:'Цель с нарушением'};
  }
  const t=current(a),styles=['no-cover','precision-only','one-gun','no-reload','no-tags'];
  if(CLOSE_GROUND.has(t.id))styles.push('hip-only');
  const replaced=(a.ruleSkips||[]).some(x=>x.stage===a.index),id=replaced?'melee-only':styles[hash(a.plan.id+'|'+t.key+'|phase2')%styles.length],c=conditions[id],cs=[c];
  if(id==='no-tags'&&a.plan.ruleContext?.focus)cs.push(conditions['no-focus']);
  else if(!replaced&&id!=='no-explosives')cs.push(conditions['no-explosives']);
  const mode=replaced?'Оставшуюся зачистку проведи рукопашными игровыми действиями.':'Оставшихся противников обезвредь доступным игровым огнестрельным оружием по новому правилу.';
  return {...base,id:'shift-second',title:'Новая директива: '+c.title,body:'Продолжай эту же зачистку. '+mode+' Не возвращайся к началу.',criteria:'Оставшиеся противники обезврежены, герой покинул базу живым. Продолжение соответствует новой директиве.',rule:{id,title:c.title,conditions:cs,weapon:replaced?null:'any',needsWeapon:!replaced,needsPartner:false},shifted:true,stealth:false,successLabel:'Зачистка и новое правило выполнены',partialLabel:'Цель с нарушением'};
 }
 if(!base||!mechanics(a.plan)||a.sale||a.exposed)return base;
 if(a.escape){
  if(a.plan.ruleContext?.rank===1)return base;
  const cs=a.plan.level>=3&&a.plan.ruleContext?.focus?[conditions['no-firearms'],conditions['no-focus']]:[conditions['no-firearms']];
  return {...base,rule:{id:'escape-no-firearms',title:'Выход без выстрелов',conditions:cs,needsWeapon:false,needsPartner:false}};
 }
 const rule=current(a)?.crime?robberyRule(a,base):mechanicRule(a,base);
 // Only a completed game objective qualifies for the partial label. A breach
 // of a rule is not a reason to declare a game location unavailable.
 const task=rule.id==='nonlethal'?{...base,title:'Нелетальная зачистка',body:'Обезвредь присутствующих игровых противников нелетально и покинь базу. Сайт не требует отметки игровой карты или уникальной добычи. Если база пуста, запроси резерв.'}:base;
 return {...task,rule,stealth:rule.stealth,successLabel:'Цель и правила выполнены',partialLabel:'Цель с нарушением'};
}
function ruleTitle(id){
 if(id?.startsWith('robbery-')&&classes.some(x=>x.id===id.slice(8)))return 'При игровом бое: '+classes.find(x=>x.id===id.slice(8)).title;
 if(id==='register-only')return 'Только касса';if(id==='robbery-no-shots')return 'Без выстрелов';if(id==='vehicle-intact')return 'Сохранить автомобиль';if(id==='ordinary-safe')return 'Обычный сейф';if(id==='robbery-no-reload')return 'Без ручной перезарядки';
 if(id==='pistol-focus')return 'Пистолет без концентрации';
 if(id==='focus-off'||id==='range-focus')return 'Без концентрации';
 if(id==='melee-only')return 'Ближний бой';
 if(id==='range-run')return 'Тир: одна попытка';
 if(id==='partner')return 'Вдвоём';
 return classes.find(x=>x.id===id)?.title||conditions[id]?.title||'Игровое правило';
}
function replaceRule(memory){
 const m=clean(memory),a=m.active,d=a&&challenge(a);
 if(!a||a.escape||a.sale||a.exposed||!mechanics(a.plan)||!d?.rule||(!d.rule.needsWeapon&&!d.rule.needsPartner&&!d.rule.needsContext))return m;
 const id=d.rule.weapon==='pistol'?'pistol':d.rule.id;
 return {...m,active:{...a,ruleSkips:[...(a.ruleSkips||[]),{stage:a.index,id}]}};
}
function finish(m,active,status,at){
 const recovered=adaptive(active.plan)&&active.log.at(-1)?.status==='success'&&active.log.some(l=>l.status==='partial'||l.status==='failed');
 const end=active.campaignEnding;
 const ending=status==='superseded'?'Заменено при обновлении':status==='abandoned'?'Архив закрыт':end==='clean'?'Основная линия закрыта':end==='recovered'?'План Б сработал':end==='burned'?'Прикрытие потеряно':status==='complete'?(active.plan.level===3?'Безупречный финал':'След закрыт'):recovered?'Контракт спасён':active.log.at(-1)?.escape?.startsWith('escaped')?'Выход подтверждён':active.log.some(l=>l.status==='success'||l.status==='partial')?'Незавершённый след':'Без подтверждения';
 const entry={id:active.plan.id,name:active.plan.name,theme:active.plan.theme,status,ending,at,xp:active.xp,log:active.log,...(active.ruleSkips?.length?{ruleSkips:active.ruleSkips}:{}),...(campaign(active.plan)?{campaign:{street:!!active.plan.street,crime:!!active.plan.crime,faction:active.plan.campaign.faction,chapter:active.plan.campaign.chapter,goal:active.plan.campaign.goal,ending:end||'incomplete',cover:cover(active),route:[...new Set(active.log.map(l=>l.stage))],unopened:active.plan.stages.filter((_,i)=>!active.log.some(l=>l.stage===i)).map(s=>({title:s.options[0].event?.title||s.options[0].title,type:s.options[0].type}))}}:{})};
 return {...m,active:null,history:[...m.history,entry].slice(-40),xp:m.xp+active.xp};
}
function advance(state,next,status,at){
 const a=next;delete next.escape;delete next.sale;delete next.exposed;delete next.shifted;delete next.exposureMode;
 if(campaign(a.plan)){
  const finalLogs=[...new Map(next.log.map(l=>[l.stage,l])).values()];
  const clean=finalLogs.every(l=>l.status==='success');
  const coverLost=cover(a)===0;
  let index=null;
  if(!coverLost&&a.index!==3){
   if(a.index===0){const paid=a.log.at(-1)?.sale==='sold'&&['blackbook','bigscore','pawnline','jewelline','bankline','paydayline','vaultline','atmline'].includes(a.plan.theme);index=status==='success'?(paid?3:1):2;}
   else if(a.index===1)index=status==='success'?(a.plan.campaign.fast&&a.plan.level>=2?null:3):2;
   else if(a.index===2)index=3;
  }
  if(index===null){
   const closed=!coverLost&&clean;
   const saved=!coverLost&&status==='success'&&!clean;
   const ending=closed?'clean':saved?'recovered':coverLost?'burned':'incomplete';
   next.campaignEnding=ending;
   if(closed||saved)next.xp+=(closed?120:45)*a.plan.level;
   return finish(state,next,closed?'complete':'partial',at);
  }
  return {...state,active:{...next,index,attempt:0,order:order(a.plan.stages[index])}};
 }
 const index=a.index+1;
 if(index===a.plan.stages.length){
  const final=next.plan.stages.map((_,i)=>next.log.filter(l=>l.stage===i).at(-1)?.status);
  return finish(state,next,final.every(x=>x==='success')?'complete':'partial',at);
 }
 return {...state,active:{...next,index,attempt:0,order:order(a.plan.stages[index],status!=='success')}};
}
function report(memory,status,at=Date.now()){
 const m=clean(memory),a=m.active,t=current(a);if(!t||!finite(at))return m;
 if(status==='shift'){
  if(!a.plan.street||!a.plan.stages[a.index]?.shift||t.type!=='raid'||a.shifted||a.exposed||a.escape||a.sale)return m;
  return {...m,active:{...a,shifted:true}};
 }
 if(a.exposed){
  if(!['success','failed'].includes(status))return m;
  const last=a.log.at(-1),survived=status==='success',outcome=survived?'partial':'failed';
  const continued=a.exposureMode==='continue',next={...a,log:[...a.log.slice(0,-1),{...last,status:outcome,exposed:survived?(continued?'rerouted-clear':'withdrawn'):'lost'}],xp:a.xp+(survived?(continued?Math.floor(points[t.type]*a.plan.level/2):25*a.plan.level):0)};
  return advance(m,next,outcome,at);
 }
 if(a.sale){
  if(!['success','failed','sale-skip'].includes(status))return m;
  const last=a.log.at(-1),lost=status==='failed',sold=status==='success',outcome=lost?'partial':'success';
  const base=points[t.type]*a.plan.level;
  const next={...a,log:[...a.log.slice(0,-1),{...last,status:outcome,sale:sold?'sold':lost?'lost':'skipped'}],xp:a.xp+(lost?Math.floor(base/2):base+(sold?55*a.plan.level:0))};
  return advance(m,next,outcome,at);
 }
 if(a.escape){
  if(!['success','partial','failed'].includes(status)||(!adaptive(a.plan)&&status==='partial'))return m;
  const escaped=status!=='failed',last=a.log.at(-1),escape=status==='success'?'escaped':status==='partial'?'escaped-with-breach':'caught';
  const next={...a,log:[...a.log.slice(0,-1),{...last,escape}],xp:a.xp+(status==='success'?40*a.plan.level:status==='partial'?20*a.plan.level:0)};
  return advance(m,next,escaped?'partial':'failed',at);
 }
 const pursuit=status==='pursuit',sale=status==='sale',exposed=status==='exposed',lootMissing=status==='loot-missing';
 if(lootMissing&&(!a.plan.street||t.type!=='stash'))return m;
 if(exposed&&(!campaign(a.plan)||!['raid','stash','robbery'].includes(t.type)))return m;
 if(sale&&(!mechanics(a.plan)||!saleEligible(t)))return m;
 if(pursuit&&(!adaptive(a.plan)||['race','range'].includes(t.type)))return m;
 if(!pursuit&&!sale&&!exposed&&!lootMissing&&!has(results,status))return m;
 const outcome=pursuit||exposed?'partial':sale||lootMissing?'success':status,objective=challenge(a);
 const record={key:t.key,location:location(t),title:t.event?t.event.title:t.title,status:outcome,at,stage:a.index,...(adaptive(a.plan)?{objective:objective.id,hero:heroFor(a)}:{}),...(campaign(a.plan)?{step:stepNumber(a),group:t.group,type:lootMissing?'raid':t.type,area:t.area,...(t.crime?{variant:t.variant}:{})}:{}),...(a.shifted?{firstContact:true}:{}),...(lootMissing?{loot:'unavailable'}:{}),...(objective.rule?{rule:objective.rule.id,mechanics:[...new Set([...(a.shifted?['silent-first',...(a.plan.ruleContext?.rank===1?[]:['no-focus'])]:[]),...objective.rule.conditions.map(c=>c.id)])]}:{}),...(t.type==='range'&&(campaign(a.plan)?t.event.exactWeapons:t.event.weapons)?.[a.plan.level-1]?{rangeWeapon:(campaign(a.plan)?t.event.exactWeapons:t.event.weapons)[a.plan.level-1]}:{}),...(pursuit?{escape:'pending'}:{}),...(sale?{sale:'pending'}:{}),...(exposed?{exposed:'pending'}:{})};
 const xp=sale||exposed?0:outcome==='success'?points[lootMissing?'raid':t.type]*a.plan.level:outcome==='partial'?Math.floor(points[t.type]*a.plan.level/2):0;
 let next={...a,log:[...a.log,record],xp:a.xp+xp},state={...m,recent:[...m.recent,location(t)].slice(-60)};
 if(exposed){const exposureMode=a.plan.street&&t.type==='raid'&&['tempo','limited','sector','relay','shortcircuit'].includes(a.plan.theme)&&cover(a)>=2?'continue':'withdraw';return {...state,active:{...next,exposed:true,exposureMode}};}
 if(pursuit)return {...state,active:{...next,escape:true}};
 if(sale)return {...state,active:{...next,sale:true}};
 if(status==='unavailable'&&a.attempt+1<a.order.length)return {...state,active:{...next,attempt:a.attempt+1,shifted:false}};
 return advance(state,next,outcome,at);
}
function abandon(memory,at=Date.now()){const m=clean(memory);return m.active?finish(m,m.active,'abandoned',at):m}
const mutable=()=>{try{return clean(JSON.parse(root.localStorage.getItem(key)))}catch{return clean(null)}};
function save(m){const cleanState=clean(m);try{root.localStorage.setItem(key,JSON.stringify(cleanState));return true}catch{return false}}
root.VRUnderworld={VERSION,RULESET,RANKS,RANK_THRESHOLDS,rankFor,CRIME_LABEL,crimeCatalog,crimeTargets,crimePlan,repeatablePlan,generateGang,generateCrime,saleEligible,types,results,points,themes,profile,catalog,streetCatalog,streetPlan,generate,generateLegacy,campaign,mechanics,world,scene,stepNumber,cover,validate,tactical,migrate,restartChapter,clean,start,current,challenge,openGround,ruleTitle,replaceRule,pressure,heroFor,masteryFor,report,abandon,load:mutable,save,backup:mutable,restore:save};
})(window);
