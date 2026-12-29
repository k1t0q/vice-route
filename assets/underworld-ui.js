/* VICE ROUTE: UNDERWORLD interface. The regular atlas and its marks remain independent. */
(function(root){
'use strict';
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const U=root.VRUnderworld;
const ico=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({file:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 1 1 8 0v4"/>',check:'<path d="m5 12 4 4L19 6"/>',cross:'<path d="m6 6 12 12M18 6 6 18"/>',flag:'<path d="M5 22V3m0 1h14l-2 4 2 4H5"/>',eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',route:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h8a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h8"/>'}[name]||'<circle cx="12" cy="12" r="9"/>')+'</svg>';
const statusText={success:'Выполнено',partial:'С осложнениями',failed:'Провалено',unavailable:'Недоступно',complete:'Закрыто',abandoned:'Прервано',superseded:'Заменено'};
const title=t=>t.type==='race'?t.event.title:t.title.replace(/^WAiNK — /,'');
function cardImage(t){
 if(t.photo){
  const u=root.vicePhoto?.(t.photo)||t.photo;
  if(/^https:\/\//.test(u)||/^assets\//.test(u)||/^data:image\//.test(u))return '<div class="uw-image"><img src="'+h(u)+'" alt="Игровой материал: '+h(title(t))+'" loading="eager" decoding="async" referrerpolicy="no-referrer"><span>МАТЕРИАЛЫ ДОСЬЕ</span></div>';
 }
 return '<div class="uw-image uw-graphic">'+ico(t.type==='race'?'flag':'map')+'<span>ДЕЛО · '+h(U.types[t.type])+'</span></div>';
}
function getStatus(x){return x.loot==='unavailable'?'Зачистка выполнена · добычи нет':x.exposed==='rerouted-clear'?'Зачистка после обнаружения':x.exposed==='withdrawn'?'Вышел живым':x.exposed==='lost'?'Выход сорван':x.sale==='sold'?'Продано':x.sale==='lost'?'Добыча потеряна':x.escape==='escaped'?'Розыск снят':x.escape==='escaped-with-breach'?'Розыск снят с нарушением':x.escape==='caught'?'Побег сорван':statusText[x.status]||x.status}
function stageLine(a){
 if(U.campaign(a.plan)){
  const records=[...new Map(a.log.filter(x=>x.stage!==a.index).map(x=>[x.stage,x])).values()];
  return '<div class="uw-stage-list uw-chapter-route" aria-label="Маршрут главы">'+records.map((l,i)=>'<div class="uw-stage is-past"><span class="uw-stage-num">'+ico(l.status==='success'?'check':'cross')+'</span><span><b>'+h(l.title)+'</b><small>'+h(getStatus(l))+'</small></span></div>').join('')+'<div class="uw-stage is-current"><span class="uw-stage-num">'+ico('file')+'</span><span><b>Директива '+String(U.stepNumber(a)).padStart(2,'0')+'</b><small>'+h(U.scene(a).phase)+'</small></span></div>'+(a.index===3?'':'<div class="uw-stage is-locked"><span class="uw-stage-num">'+ico('lock')+'</span><span><b>Следующая линия</b><small>Раскроется по результату</small></span></div>')+'</div>';
 }
 return '<div class="uw-stage-list" aria-label="Прогресс дела">'+a.plan.stages.map((s,i)=>{
  const last=a.log.filter(x=>x.stage===i).at(-1),current=i===a.index;
  return '<div class="uw-stage '+(current?'is-current':i<a.index?'is-past':'is-locked')+'"><span class="uw-stage-num">'+(current?ico('file'):i<a.index?ico(last?.status==='success'?'check':'cross'):ico('lock'))+'</span><span><b>Этап '+String(i+1).padStart(2,'0')+'</b><small>'+h(current?'Активен':i<a.index?statusText[last?.status]||'Закрыт':'Засекречен')+'</small></span></div>';
 }).join('')+'</div>';
}
function archive(m){
 const history=m.history.slice().reverse();
 return '<section class="uw-archive"><div class="uw-section-head"><div><span class="uw-kicker">ХРОНИКА</span><h3>Архив операций</h3></div><b>'+history.length+'</b></div>'+(history.length?history.map(a=>{
  const c=a.campaign,notOpened=c&&Array.isArray(c.unopened)?c.unopened:[];
  return '<details class="uw-history"><summary><span class="uw-history-icon">'+ico('file')+'</span><span><b>'+h(a.name)+'</b><small>'+h(a.id)+(a.ending?' · '+h(a.ending):'')+' · '+h(new Date(a.at).toLocaleDateString('ru-RU'))+'</small></span><span class="uw-result '+(a.status==='complete'?'good':'')+'">'+h(statusText[a.status])+'<small>+'+a.xp+' ОП</small></span></summary>'+(c?'<div class="uw-after-action"><span class="uw-kicker">ИТОГ ГЛАВЫ</span><b>'+h(a.ending)+'</b><small>Прикрытие: '+h(c.cover)+'/3 · '+h(c.faction)+'</small></div>':'')+'<ol>'+a.log.map(x=>'<li><span>Этап '+(x.step||x.stage+1)+' · '+h(x.title)+(x.rule?' <small> · '+h(U.ruleTitle(x.rule))+(x.firstContact?' · две фазы':'')+'</small>':'')+'</span><b>'+h(getStatus(x))+'</b></li>').join('')+'</ol>'+(notOpened.length?'<div class="uw-after-action uw-unopened"><span class="uw-kicker">НЕРАСКРЫТАЯ ЛИНИЯ</span>'+notOpened.map(n=>'<small>'+ico('route')+' '+h(n.title)+'</small>').join('')+'</div>':'')+'</details>';
 }).join(''):'<p class="uw-empty">Закрытые дела появятся здесь. История используется при выборе новых целей.</p>')+'</section>';
}
function coverMeter(a){
 const c=U.cover(a);
 return '<div class="uw-cover-meter '+(c<=1?'is-risk':'')+'"><div><span class="uw-kicker">ПРИКРЫТИЕ ГЛАВЫ</span><b>'+c+' / 3</b></div><div class="uw-cover-pips">'+[0,1,2].map(n=>'<i class="'+(n<c?'on':'off')+'"></i>').join('')+'</div></div>';
}
function chapterScene(a){
 const s=U.scene(a);if(!s)return '';
 return '<div class="uw-scene"><div class="uw-scene-label">'+ico('route')+' <span class="uw-kicker">ДИРЕКТИВА '+String(s.step).padStart(2,'0')+' · '+h(s.phase)+'</span></div><p>'+h(s.text)+'</p>'+(s.context?'<small>'+h(s.context)+'</small>':'')+coverMeter(a)+'</div>';
}
function worldBoard(m){
 const w=U.world(m);
 if(!w.finished)return '';
 return '<section class="uw-world"><div class="uw-section-head"><div><span class="uw-kicker">ТВОЯ КАМПАНИЯ</span><h3>Состояние сети</h3></div><b>'+w.finished+' глав</b></div><div class="uw-world-grid"><div><small>Закрыто чисто</small><b>'+w.perfect+'</b></div><div><small>Спасено</small><b>'+w.recovered+'</b></div><div><small>Не закрыто</small><b>'+w.broken+'</b></div></div>'+(w.groups.length?'<div class="uw-world-factions"><span class="uw-kicker">ИЗВЕСТНЫЕ ЛИНИИ</span>'+w.groups.slice(0,4).map(g=>'<div><b>'+h(g.group)+'</b><span>'+g.clean+' чисто · '+g.complications+' осложн.</span></div>').join('')+'</div>':'')+'</section>';
}
function difficultyLabel(plan){const r=plan.ruleContext?.rank;return U.RANKS[r]?['','I','II','III','IV'][r]+' · '+U.RANKS[r]:['','I · Стандарт','II · Профессионал','III · Эксперт'][plan.level];}
function dossierHead(a,mode=''){
 const isChapter=U.campaign(a.plan),label=isChapter?'ГЛАВА '+String(a.plan.campaign.chapter).padStart(2,'0'):h(a.plan.id),step=isChapter?String(U.stepNumber(a)).padStart(2,'0'):String(a.index+1).padStart(2,'0')+' / '+String(a.plan.stages.length).padStart(2,'0');
 return '<div class="uw-dossier-head"><div><span class="uw-kicker">'+label+' · '+h(difficultyLabel(a.plan).toUpperCase())+'</span><h2>'+h(a.plan.name)+'</h2><p>'+h(mode||a.plan.brief)+'</p></div><div class="uw-seal"><span>'+(isChapter?'ДИРЕКТИВА':'ЭТАП')+'</span><strong>'+step+'</strong></div></div>';
}
function ruleMarkup(rule,blocked){
 if(!rule)return '';
 return '<div class="uw-ruleset"><div class="uw-kicker">ПРАВИЛА ЭТАПА</div>'+rule.conditions.map(c=>'<div class="uw-rule-condition"><b>'+h(c.title)+'</b><span>'+h(c.text)+'</span></div>').join('')+((rule.needsWeapon||rule.needsPartner||rule.needsContext)?'<button type="button" class="uw-rule-swap" data-uw-action="replace-rule" '+(blocked?'disabled':'')+'>'+(rule.needsContext?'Механика или снаряжение недоступны':rule.needsWeapon?'Нет подходящего оружия':'Команда напарника недоступна')+' · заменить правило</button>':'')+'</div>';
}
function interlude(a,d,ruleBox){
 const exposed=a.exposed,sale=a.sale,kind=exposed?'Изменение плана':sale?'Сбыт':'Розыск',buttons=exposed?'<button type="button" class="uw-primary" data-uw-action="success">'+ico('check')+' '+h(d.successLabel)+'</button><button type="button" data-uw-action="failed">Погиб / не вышел</button>':sale?'<button type="button" class="uw-primary" data-uw-action="success">'+ico('check')+' Продажа подтверждена</button><button type="button" data-uw-action="sale-skip">Сбыт недоступен</button><button type="button" data-uw-action="failed">Добыча потеряна</button>':'<button type="button" class="uw-primary" data-uw-action="success">'+ico('check')+' Розыск снят</button>'+(d.rule?'<button type="button" data-uw-action="partial">Ушёл с нарушением</button>':'')+'<button type="button" data-uw-action="failed">Побег сорван</button>';
 return '<div class="uw-active">'+dossierHead(a,exposed?'Операция сменила цель.':sale?'Добыча получена. Дело не окончено.':'Основная цель получена. Дело не окончено.')+(U.campaign(a.plan)?chapterScene(a):'')+'<article class="uw-card uw-pursuit '+(exposed?'uw-exposed':sale?'uw-sale':'')+'"><div class="uw-card-top"><div><span class="uw-kicker">'+h(d.branch)+'</span><h3>'+h(d.title)+'</h3></div><span class="uw-type">'+kind+'</span></div><div class="uw-card-body"><p>'+h(d.body)+'</p>'+ruleBox+'<div class="uw-check"><b>Условие</b><span>'+h(d.criteria)+'</span></div></div><div class="uw-outcomes"><div class="uw-result-buttons">'+buttons+'</div></div></article></div>';
}
function render(G,progress){
 let m=U.load();const p=U.profile(G,progress);
 const upgrade=m.active&&m.active.plan.ruleset>=4&&!m.active.plan.street&&!m.active.log.length;
 if(m.active&&(!U.tactical(m.active.plan)||!U.repeatablePlan(m.active.plan)||upgrade)){
  const next=U.migrate(G,progress,m);
  if(JSON.stringify(next)!==JSON.stringify(m)&&!U.save(next))return '<div class="uw"><p class="uw-notice">Не удалось сохранить обновлённое дело. Старые данные не изменены.</p></div>';
  m=next;
 }
 const a=m.active,pool=a?.plan?.crime?U.crimeTargets(G,progress):U.catalog(G,progress),w=U.world(m),total=m.history.filter(a=>a.status!=='superseded').length,closed=m.history.filter(x=>x.status==='complete').length;
 const rankIndex=U.rankFor(m),rank=U.RANKS[rankIndex],nextRank=U.RANK_THRESHOLDS[rankIndex+1];
 const stats='<div class="uw-stats"><div><small>РАНГ</small><strong>'+rank+'</strong><small class="uw-rank-next">'+(nextRank?'До нового ранга: '+(nextRank-m.xp)+' ОП':'Максимальный ранг')+'</small></div><div><small>ОПЫТ</small><strong>'+m.xp+' <i>ОП</i></strong></div><div><small>ЗАКРЫТО</small><strong>'+closed+'<i> / '+total+'</i></strong></div></div>';
 let body='';
 if(!a){
  const preview=U.generate(G,progress,m,1),can=!!preview;
  body='<div class="uw-cover uw-campaign-cover"><div class="uw-cover-mark">'+ico('route')+'</div><div class="uw-kicker">ЛЕОНИДА · АВТОНОМНАЯ КАМПАНИЯ</div><div class="uw-cover-chapter"><span class="uw-kicker">СЛЕДУЮЩАЯ ГЛАВА</span><b>'+String(w.chapter).padStart(2,'0')+'</b></div><h2>UNDERWORLD</h2><p>Дело развивается по твоим действиям.</p><div class="uw-cover-copy">Зачистки банд и весь подтверждённый повторяемый игровой криминал: магазины, ломбарды, ювелирные, банки, банкоматы, транспорт и реальные возможности открытого мира. Ранг открывает более сложные игровые условия постепенно. Новые сочетания правил, смена стиля и память уже пройденных испытаний. Никаких тиров, гонок и коллекций.</div><button type="button" class="uw-primary" data-uw-action="start" '+(can?'':'disabled')+'>'+ico('file')+' Открыть новую главу</button><small>'+h(p.endgame?'Свободная игра после сюжета':p.partner?'Свободное переключение героев подтверждено':'Консервативный допуск ранней главы по отметкам')+'</small>'+(can?'<span class="uw-next-level">Сложность · '+h(difficultyLabel(preview))+'</span>':'<p class="uw-notice">Недостаточно доступных оперативных точек для дела с резервом.</p>')+'</div>';
  if(total){const last=m.history.at(-1);body+='<div class="uw-last"><span>'+ico('check')+' Последнее дело</span><b>'+h(last.name)+' · '+h(statusText[last.status])+'</b><small>+'+last.xp+' ОП</small></div>'}
  body+=worldBoard(m);
 }else{
  const t=U.current(a),d=U.challenge(a),isChapter=U.campaign(a.plan),blocked=!pool.some(x=>x.key===t.key),rule=d.rule,ruleBox=ruleMarkup(rule,blocked);
  const twist=a.attempt?'Резерв · '+a.attempt+' · '+d.branch:d.branch;
  const after=a.log.length?'<span class="uw-mini">'+h(a.log.at(-1).title)+' · '+h(getStatus(a.log.at(-1)))+'</span>':'';
  const hero=U.heroFor(a),heroNote=hero!=='Текущий персонаж'&&hero!=='Доступный герой'?'<p class="uw-hero-note">Если смена героя заблокирована, играй текущим персонажем.</p>':'';
  if(a.escape||a.sale||a.exposed)body=interlude(a,d,ruleBox);
  else{
   body='<div class="uw-active">'+dossierHead(a)+(isChapter?chapterScene(a):'<div class="uw-stage-bar">'+a.plan.stages.map((_,i)=>'<i class="'+(i===a.index?'active':i<a.index?'done':'')+'"></i>').join('')+'</div>')+'<div class="uw-main-grid"><article class="uw-card"><div class="uw-card-top"><div><span class="uw-kicker">'+h(twist)+'</span><h3>'+h(isChapter?d.title:rule?rule.title:d.title)+'</h3>'+(rule&&rule.title!==d.title?'<span class="uw-goal-sub">'+h(isChapter?rule.title:d.title)+'</span>':'')+(isChapter?'<h4 class="uw-target-head">'+h(title(t))+'</h4>':'')+'</div><span class="uw-type">'+h(t.crime?U.CRIME_LABEL[t.variant]:a.plan.street?(t.type==='stash'?'Зачистка + добыча':'Зачистка'):U.types[t.type])+'</span></div>'+cardImage(t)+'<div class="uw-card-body">'+(isChapter?'':'<h4>'+h(title(t))+'</h4>')+'<div class="uw-meta"><span>'+ico('map')+h(t.area||'Леонида')+'</span><span>'+h(hero)+'</span>'+(t.group?'<span>'+h(t.group)+'</span>':'')+'</div>'+heroNote+(isChapter?'<p>'+h(d.body)+'</p>'+ruleBox:ruleBox+'<p>'+h(d.body)+'</p>')+'<div class="uw-check"><b>Условия полного успеха</b><span>'+h(d.criteria)+'</span></div>'+(t.approach?'<p class="uw-notice">'+h(t.approach)+'</p>':'')+(blocked?'<p class="uw-notice">Условия допуска изменились. Эту цель нельзя засчитать — используй резерв.</p>':'')+(t.dynamic?'<p class="uw-notice">Динамическая игровая возможность: точную метку показывает сама GTA VI. Если её сейчас нет, сразу запроси резерв.</p>':'<button type="button" class="uw-map" data-map="'+h(t.kind+':'+t.id)+'">'+ico('map')+' К метке на карте</button>')+'</div><div class="uw-outcomes"><div class="uw-kicker">ОТЧЁТ ПО ЭТАПУ</div>'+(d.shift?'<button type="button" class="uw-shift-action" data-uw-action="shift" '+(blocked?'disabled':'')+'>'+ico('route')+' Первый контакт завершён · новая директива</button>':'')+'<div class="uw-result-buttons"><button type="button" class="uw-primary" data-uw-action="success" '+(blocked?'disabled':'')+'>'+ico('check')+' '+h(d.successLabel)+'</button><button type="button" data-uw-action="partial" '+(blocked?'disabled':'')+'>'+h(d.partialLabel)+'</button><button type="button" data-uw-action="failed" '+(blocked?'disabled':'')+'>Не выполнено</button></div>'+(isChapter&&['raid','stash','robbery'].includes(t.type)?'<button type="button" class="uw-pursuit-action uw-exposed-action" data-uw-action="exposed" '+(blocked?'disabled':'')+'>Обнаружен, цель ещё не получена</button>':'')+(a.plan.street&&t.type==='stash'?'<button type="button" class="uw-pursuit-action" data-uw-action="loot-missing" '+(blocked?'disabled':'')+'>Зачистка по правилам · добычи нет</button>':'')+(U.mechanics(a.plan)&&U.saleEligible(t)?'<button type="button" class="uw-pursuit-action" data-uw-action="sale" '+(blocked?'disabled':'')+'>Условия выполнены · добыча требует сбыта</button>':'')+(a.plan.ruleset>=3&&!['race','range'].includes(t.type)?'<button type="button" class="uw-pursuit-action" data-uw-action="pursuit" '+(blocked?'disabled':'')+'>Цель выполнена · розыск активен</button>':'')+'<button class="uw-reserve" type="button" data-uw-action="unavailable">Недоступно · запросить резерв</button></div></article><div class="uw-side"><section class="uw-timeline"><span class="uw-kicker">'+(isChapter?'ХРОНИКА ГЛАВЫ':'ДЕТАЛИ ОПЕРАЦИИ')+'</span><h3>'+(isChapter?'Открытые линии':'Последовательность')+'</h3>'+stageLine(a)+'<div class="uw-session uw-pressure"><span>Давление дела</span><b>'+(U.pressure(a)===0?'Нет':U.pressure(a)===1?'Повышено':'Высокое')+'</b></div><div class="uw-session"><span>Набрано за дело</span><b>+'+a.xp+' ОП</b></div>'+after+'</section><button type="button" class="uw-abandon" data-uw-action="abandon">Прервать дело</button></div></div></div>';
  }
 }
 if(a&&!a.plan.street&&!a.escape&&!a.sale&&!a.exposed&&(p.endgame||p.chapter>=3))body='<div class="uw-upgrade"><span>Новая автономная кампания доступна. Старые ОП и результаты сохранятся.</span><button type="button" class="uw-rule-swap" data-uw-action="restart-chapter">Начать новую главу без штрафа</button></div>'+body;
 return '<div class="uw"><div class="uw-brand"><div><span class="uw-kicker">VICE ROUTE · КАМПАНИЯ</span><h2>Оперативный архив</h2></div><span class="uw-live"><i></i> Режим сайта</span></div>'+stats+body+archive(m)+'<details class="uw-rules"><summary>Как работает допуск</summary><p>Это автономная вымышленная кампания сайта на основе подтверждённых игровых мест и механик. Она не меняет NPC, не получает телеметрию PS5 и не сбрасывает сохранение GTA VI. Сценарий сам открывает следующую линию, опираясь на фактический результат. Если тебя заметили, сценарий назначает продолжение открытой зачистки или выход живым по фактической ситуации. Некоторые зачистки раскрывают второй стиль после первого контакта на той же базе. Если точка закрыта или недоступна, резерв не штрафует. Для банковских хранилищ нужен подтверждённый сюжетный допуск «Вот где деньги…» или задание инкассаторов; для банкоматов — нужная игровая экипировка. Если база зачищена по правилам, но повторной добычи нет, засчитывается только зачистка. Прикрытие относится только к главе сайта: провал двух тяжёлых директив может закрыть дело досрочно. Все фиксированные цели — подтверждённые места GTA VI. Динамические цели выдаются только как фактическая возможность самой игры с фиксированным резервом, без выдуманной карты или ожидания. Никаких тиров, гонок, сканов и коллекционок.</p><p>Нет подходящего оружия — сценарий заменит условие без смены цели. Если в игре есть реальная продаваемая добыча или активный розыск, можно подтвердить этот факт: откроется дополнительная директива. Старые дела, опыт и обычные отметки сохраняются. <a href="https://github.com/k1t0q/vice-route/blob/main/docs/underworld.md" target="_blank" rel="noopener noreferrer">Правила и источники игровых механик</a>.</p></details></div>';
}
function action(value,G,progress,toast){
 let m=U.load();
 if(m.active&&(!U.tactical(m.active.plan)||!U.repeatablePlan(m.active.plan))){m=U.migrate(G,progress,m);if(!U.save(m)){toast('Не удалось сохранить новое дело');return false}return true}
 if(value==='start'){
  if(m.active)return false;
  const seed=root.crypto?.getRandomValues?.(new Uint32Array(1))[0]||Date.now();const plan=U.generate(G,progress,m,seed);
  if(!plan){toast('Недостаточно подтверждённых доступных точек. Проверь отметки сюжетного прогресса.');return false}
  m=U.start(m,plan);
 }else if(value==='restart-chapter'&&m.active){
  const next=U.restartChapter(G,progress,m,root.crypto?.getRandomValues?.(new Uint32Array(1))[0]||Date.now());
  if(JSON.stringify(next)===JSON.stringify(m)){toast('Новая глава пока недоступна по текущему прогрессу.');return false}m=next;
 }else if(value==='replace-rule'&&m.active){
  const next=U.replaceRule(m);if(JSON.stringify(next)===JSON.stringify(m))return false;m=next;
 }else if(value==='abandon'){
  if(!m.active||!root.confirm('Прервать это дело? Результаты останутся в архиве.'))return false;
  m=U.abandon(m);
 }else if((Object.prototype.hasOwnProperty.call(U.results,value)||['pursuit','sale','sale-skip','exposed','shift','loot-missing'].includes(value))&&m.active){
  const t=U.current(m.active),valid=(m.active.plan.crime?U.crimeTargets(G,progress):U.catalog(G,progress)).some(x=>x.key===t.key);
  if(!m.active.escape&&!m.active.sale&&!m.active.exposed&&!valid&&value!=='unavailable'){toast('Цель недоступна по текущему прогрессу. Запроси резерв.');return false}
  m=U.report(m,value);
 }else return false;
 if(!U.save(m)){toast('Не удалось сохранить дело в браузере. Попробуй снова.');return false}
 return true;
}
root.VRUnderworldUI={render,action};
})(window);
