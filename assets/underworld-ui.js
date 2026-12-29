/* VICE ROUTE: UNDERWORLD interface. The regular atlas and its marks remain independent. */
(function(root){
'use strict';
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const U=root.VRUnderworld;
const ico=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({file:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 1 1 8 0v4"/>',check:'<path d="m5 12 4 4L19 6"/>',cross:'<path d="m6 6 12 12M18 6 6 18"/>',flag:'<path d="M5 22V3m0 1h14l-2 4 2 4H5"/>',eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',alert:'<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3h.01"/>',cash:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9h.01M18 15h.01"/>',route:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h8a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h8"/>'}[name]||'<circle cx="12" cy="12" r="9"/>')+'</svg>';
const statusText={success:'Выполнено',partial:'С осложнениями',failed:'Провалено',unavailable:'Недоступно',complete:'Закрыто',abandoned:'Прервано',superseded:'Заменено'};
const title=t=>t.type==='race'?t.event.title:t.title.replace(/^WAiNK — /,'');
function cardImage(t){
 if(t.photo){
  const u=root.vicePhoto?.(t.photo)||t.photo;
  if(/^https:\/\//.test(u)||/^assets\//.test(u)||/^data:image\//.test(u))return '<div class="uw-image"><div class="uw-image-fallback" aria-hidden="true">'+ico("map")+'<small>Фото недоступно</small></div><img src="'+h(u)+'" alt="Игровой материал: '+h(title(t))+'" loading="eager" decoding="async" referrerpolicy="no-referrer"><span>ИГРОВАЯ ЛОКАЦИЯ</span></div>';
 }
 return '<div class="uw-image uw-graphic">'+ico(t.type==='race'?'flag':'map')+'<span>ТИП ЦЕЛИ · '+h(U.types[t.type])+'</span></div>';
}
function getStatus(x){return x.loot==='unavailable'?'Зачистка выполнена · добычи нет':x.exposed==='rerouted-clear'?'Зачистка после обнаружения':x.exposed==='withdrawn'?'Вышел живым':x.exposed==='lost'?'Выход сорван':x.sale==='sold'?'Продано':x.sale==='lost'?'Добыча потеряна':x.escape==='escaped'?'Розыск снят':x.escape==='escaped-with-breach'?'Розыск снят с нарушением':x.escape==='caught'?'Побег сорван':statusText[x.status]||x.status}
function stageLine(a){
 if(U.campaign(a.plan)){
  const records=[...new Map(a.log.filter(x=>x.stage!==a.index).map(x=>[x.stage,x])).values()];
  return '<div class="uw-stage-list uw-chapter-route" aria-label="Маршрут главы">'+records.map((l,i)=>'<div class="uw-stage is-past"><span class="uw-stage-num">'+ico(l.status==='success'?'check':'cross')+'</span><span><b>'+h(l.title)+'</b><small>'+h(getStatus(l))+'</small></span></div>').join('')+'<div class="uw-stage is-current"><span class="uw-stage-num">'+ico('file')+'</span><span><b>Этап '+String(U.stepNumber(a)).padStart(2,'0')+'</b><small>'+h(U.scene(a).phase)+'</small></span></div>'+(a.index===3?'':'<div class="uw-stage is-locked"><span class="uw-stage-num">'+ico('lock')+'</span><span><b>Следующий этап</b><small>Раскроется по результату</small></span></div>')+'</div>';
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
 return '<div class="uw-cover-meter '+(c<=1?'is-risk':'')+'"><div><span class="uw-kicker" title="Запас прикрытия главы сайта, уменьшается при осложнениях и провалах">ПРИКРЫТИЕ</span><b>'+c+' / 3</b></div><div class="uw-cover-pips">'+[0,1,2].map(n=>'<i class="'+(n<c?'on':'off')+'"></i>').join('')+'</div></div>';
}
function chapterScene(a,command=false){
 const s=U.scene(a);if(!s)return '';
 if(command){
  const showContext=!!a.log.length||!!a.attempt||!!a.escape||!!a.sale||!!a.exposed||!!a.shifted;
  return '<div class="uw-scene uw-command-scene"><div class="uw-scene-label">'+ico('route')+' <span class="uw-kicker">'+h(s.phase)+'</span></div>'+coverMeter(a)+(showContext&&s.context?'<small class="uw-scene-context">'+h(s.context)+'</small>':'')+'<details class="uw-context-details"><summary>Контекст главы</summary><div><p>'+h(s.text)+'</p>'+(!showContext&&s.context?'<small>'+h(s.context)+'</small>':'')+(a.plan.brief?'<small>'+h(a.plan.brief)+'</small>':'')+'</div></details></div>';
 }
 return '<div class="uw-scene"><div class="uw-scene-label">'+ico('route')+' <span class="uw-kicker">'+h(s.phase)+'</span></div><p>'+h(s.text)+'</p>'+(s.context?'<small>'+h(s.context)+'</small>':'')+coverMeter(a)+'</div>';
}
function worldBoard(m){
 const w=U.world(m);
 if(!w.finished)return '';
 return '<section class="uw-world"><div class="uw-section-head"><div><span class="uw-kicker">ТВОЯ КАМПАНИЯ</span><h3>Состояние сети</h3></div><b>'+w.finished+' глав</b></div><div class="uw-world-grid"><div><small>Закрыто чисто</small><b>'+w.perfect+'</b></div><div><small>Спасено</small><b>'+w.recovered+'</b></div><div><small>Не закрыто</small><b>'+w.broken+'</b></div></div>'+(w.groups.length?'<div class="uw-world-factions"><span class="uw-kicker">ИЗВЕСТНЫЕ ЛИНИИ</span>'+w.groups.slice(0,4).map(g=>'<div><b>'+h(g.group)+'</b><span>'+g.clean+' чисто · '+g.complications+' осложн.</span></div>').join('')+'</div>':'')+'</section>';
}
function difficultyLabel(plan){const r=plan.ruleContext?.rank;return U.RANKS[r]?['','I','II','III','IV'][r]+' · '+U.RANKS[r]:['','I · Стандарт','II · Профессионал','III · Эксперт'][plan.level];}
function dossierHead(a,mode='',command=false){
 const isChapter=U.campaign(a.plan),label=isChapter?'ГЛАВА '+String(a.plan.campaign.chapter).padStart(2,'0'):h(a.plan.id),step=isChapter?String(U.stepNumber(a)).padStart(2,'0'):String(a.index+1).padStart(2,'0')+' / '+String(a.plan.stages.length).padStart(2,'0');
 return '<div class="uw-dossier-head"><div><span class="uw-kicker">'+label+' · '+h(difficultyLabel(a.plan).toUpperCase())+'</span><h2>'+h(a.plan.name)+'</h2>'+(!command||mode||!isChapter?'<p>'+h(mode||a.plan.brief)+'</p>':'')+'</div><div class="uw-seal"><span>'+(command?'ЭТАП':isChapter?'ДИРЕКТИВА':'ЭТАП')+'</span><strong>'+step+'</strong></div></div>';
}
function ruleMarkup(rule,blocked){
 if(!rule)return '';
 return '<div class="uw-ruleset"><div class="uw-kicker">ПРАВИЛА ЭТАПА</div>'+rule.conditions.map(c=>'<div class="uw-rule-condition"><b>'+h(c.title)+'</b><span>'+h(c.text)+'</span></div>').join('')+((rule.needsWeapon||rule.needsPartner||rule.needsContext)?'<button type="button" class="uw-rule-swap" data-uw-action="replace-rule" '+(blocked?'disabled':'')+'>'+(rule.needsContext?'Механика или снаряжение недоступны':rule.needsWeapon?'Нет подходящего оружия':'Команда напарника недоступна')+' · заменить правило</button>':'')+'</div>';
}
// Three independent reading groups; the exact scenario text and controls stay untouched.
function focusBrief(d,ruleBox){
 return '<div class="uw-brief"><section class="uw-brief-task"><h5 class="uw-brief-heading">'+ico('flag')+'Задача</h5><p>'+h(d.body)+'</p></section>'+
  (ruleBox?'<section class="uw-brief-rules"><h5 class="uw-brief-heading">'+ico('lock')+'Правила этапа</h5>'+ruleBox+'</section>':'')+
  '<section class="uw-check uw-brief-success"><h5 class="uw-brief-heading">'+ico('check')+'Условия полного успеха</h5><span>'+h(d.criteria)+'</span></section></div>';
}
// The player reports facts, not an ambiguous list of scenario directives.
// Terminal results and intermediate actions remain visually separate.
function reportChoice(action,label,description,tone='neutral',icon='route',blocked=false){
 return '<button type="button" class="uw-report-choice uw-report-'+tone+'" data-uw-action="'+h(action)+'" '+(blocked?'disabled':'')+'><span class="uw-report-icon">'+ico(icon)+'</span><span class="uw-report-copy"><b>'+h(label)+'</b><small>'+h(description)+'</small></span></button>';
}
function reportGroup(name,buttons,css=''){
 return buttons.length?'<div class="uw-report-group '+css+'" role="group" aria-label="'+h(name)+'"><span class="uw-kicker">'+h(name)+'</span><div class="uw-report-grid">'+buttons.join('')+'</div></div>':'';
}
function reportPanel(a,t,d,blocked,focus=false){
 const choice=(action,label,description,tone,icon)=>reportChoice(action,label,description,tone,icon,blocked);
 const reserve=reportChoice('unavailable','Точка недоступна','Закрыта, пуста или нет события — резерв без штрафа.','reserve','route');
 if(blocked)return '<div class="uw-outcomes uw-report" tabindex="-1"><span class="uw-kicker uw-report-heading">Что произошло?</span>'+reserve+'</div>';
 const final=[
  choice('success','Выполнено',d.shift?'Только если противник был один и цель выполнена.':'Цель выполнена, все правила соблюдены.','success','check'),
  choice('partial','С нарушением','Цель выполнена, но нарушено правило.','partial','alert'),
  choice('failed','Провалено','Цель не выполнена или герой погиб.','failed','cross')
 ];
 const events=[],hints=[];
 const addEvent=(hint,...args)=>{hints.push(hint);events.push(choice(...args));};
 // Detection is only a meaningful change while the stealth portion is active.
 // An open second phase cannot be reported as a new detection.
 if(U.campaign(a.plan)&&['raid','stash','robbery'].includes(t.type)&&(d.stealth||d.shift))addEvent('Обнаружение','exposed','Меня заметили','До выполнения цели — сценарий изменится.','event','eye');
 if(a.plan.street&&t.type==='stash')addEvent('Нет добычи','loot-missing','Добычи нет','Зачистка выполнена по правилам, но обычной добычи нет.','event','file');
 if(U.mechanics(a.plan)&&U.saleEligible(t))addEvent('Сбыт','sale','Добыча к продаже','Цель выполнена, добычу нужно продать.','event','cash');
 if(a.plan.ruleset>=3&&!['race','range'].includes(t.type))addEvent('Розыск','pursuit','Розыск после цели','Цель выполнена, но полиция ещё преследует.','event','alert');
 const eventGroup=reportGroup('Продолжить этап',events,'uw-report-events');
 const more=focus&&events.length?'<details class="uw-events-disclosure uw-focus-disclosure"><summary><span>Другие ситуации</span><small>'+h(hints.join(' · '))+'</small></summary>'+eventGroup+'</details>':eventGroup;
 const shift=d.shift?'<div class="uw-report-shift">'+choice('shift','Первый контакт завершён','Открыть новое правило на этой же базе.','continue','route')+'</div>':'';
 return '<div class="uw-outcomes uw-report" tabindex="-1"><span class="uw-kicker uw-report-heading">Как прошёл этап?</span>'+shift+reportGroup('Завершить этап',final,'uw-report-final')+more+'<div class="uw-report-bottom">'+reserve+'</div></div>';
}
function interlude(a,d,ruleBox,command=false){
 const exposed=a.exposed,sale=a.sale,kind=exposed?'Изменение плана':sale?'Сбыт':'Розыск';
 const choice=(action,label,description,tone,icon)=>reportChoice(action,label,description,tone,icon);
 const buttons=exposed?[
  choice('success',a.exposureMode==='continue'?'Зачистка завершена':'Вышел живым',a.exposureMode==='continue'?'Оставшиеся противники обезврежены, герой жив.':'Покинул территорию, розыска нет.','success','check'),
  choice('failed','Провалено','Герой погиб или не сумел выполнить новую цель.','failed','cross')
 ]:sale?[
  choice('success','Добыча продана','Игра подтвердила получение денег.','success','cash'),
  choice('sale-skip','Сбыт недоступен','Добыча осталась, покупателя нет — без штрафа за сбыт.','neutral','route'),
  choice('failed','Добыча потеряна','Товар не удалось сохранить.','failed','cross')
 ]:[
  choice('success','Розыск снят','Герой жив, условия выхода соблюдены.','success','check'),
  ...(d.rule?[choice('partial','С нарушением','Розыск снят, но нарушено условие выхода.','partial','alert')]:[]),
  choice('failed','Провалено','Розыск не снят или герой погиб.','failed','cross')
 ];
 const heading=exposed?'РЕЗУЛЬТАТ НОВОЙ ЦЕЛИ':sale?'РЕЗУЛЬТАТ СБЫТА':'РЕЗУЛЬТАТ РОЗЫСКА';
 return '<div class="uw-active"><div class="uw-chapter-context">'+dossierHead(a,exposed?'Операция сменила цель.':sale?'Добыча получена. Дело не окончено.':'Основная цель получена. Дело не окончено.',command)+(U.campaign(a.plan)?chapterScene(a,command):'')+'</div><article class="uw-card uw-pursuit '+(exposed?'uw-exposed':sale?'uw-sale':'')+'"><div class="uw-card-top"><div><span class="uw-kicker">'+h(d.branch)+'</span><h3>'+h(d.title)+'</h3></div><span class="uw-type">'+kind+'</span></div><div class="uw-card-body">'+(command?focusBrief(d,ruleBox):'<p>'+h(d.body)+'</p>'+ruleBox+'<div class="uw-check"><b>Условие</b><span>'+h(d.criteria)+'</span></div>')+'</div><div class="uw-outcomes uw-report uw-report-interlude">'+reportGroup(heading,buttons,'uw-report-final')+'</div></article></div>';
}
function render(G,progress){
 let m=U.load();const p=U.profile(G,progress);
 const upgrade=m.active&&m.active.plan.ruleset>=4&&!m.active.plan.street&&!m.active.log.length;
 if(m.active&&(!U.tactical(m.active.plan)||!U.repeatablePlan(m.active.plan)||upgrade)){
  const next=U.migrate(G,progress,m);
  if(JSON.stringify(next)!==JSON.stringify(m)&&!U.save(next))return '<div class="uw"><p class="uw-notice">Не удалось сохранить обновлённое дело. Старые данные не изменены.</p></div>';
  m=next;
 }
 const command=root.document?.body?.dataset.vrDesign==='underworld';
 const a=m.active,pool=a?.plan?.crime?U.crimeTargets(G,progress):U.catalog(G,progress),w=U.world(m),total=m.history.filter(a=>a.status!=='superseded').length,closed=m.history.filter(x=>x.status==='complete').length;
 const rankIndex=U.rankFor(m),rank=U.RANKS[rankIndex],nextRank=U.RANK_THRESHOLDS[rankIndex+1];
 const rankBase=U.RANK_THRESHOLDS[rankIndex],roman=['','I','II','III','IV'][rankIndex];
 const stats='<div class="uw-stats"><div class="uw-rank-stat"><span class="uw-rank-badge" aria-hidden="true">'+roman+'</span><div><small>Ранг</small><strong>'+rank+'</strong><progress class="uw-rank-track" aria-label="Прогресс до следующего ранга" max="'+(nextRank?nextRank-rankBase:1)+'" value="'+(nextRank?Math.max(0,m.xp-rankBase):1)+'"></progress><small class="uw-rank-next">'+(nextRank?'Ещё '+(nextRank-m.xp)+' ОП до ранга '+['','I','II','III','IV'][rankIndex+1]:'Максимальный ранг')+'</small></div></div><div><small>Общий опыт</small><strong>'+m.xp+' <i>ОП</i></strong></div><div><small>Закрыто дел</small><strong>'+closed+'<i> / '+total+'</i></strong></div></div>';
 let body='';
 if(!a){
  const preview=U.generate(G,progress,m,1),can=!!preview;
  body='<div class="uw-cover uw-campaign-cover"><div class="uw-kicker">ЛЕОНИДА / СВОБОДНАЯ ИГРА</div><div class="uw-cover-chapter"><span class="uw-kicker">СЛЕДУЮЩАЯ ГЛАВА</span><b>'+String(w.chapter).padStart(2,'0')+'</b></div><h2>UNDERWORLD</h2><p>Следующее дело зависит от тебя.</p><div class="uw-cover-copy">Новые цели, испытания и развязки в свободной игре GTA VI. С каждым рангом условия становятся сложнее, а история твоих операций сохраняется.</div><button type="button" class="uw-primary" data-uw-action="start" '+(can?'':'disabled')+'>'+ico('file')+' Открыть новую главу</button><small>'+h(p.endgame?'Свободная игра после сюжета':p.partner?'Свободное переключение героев подтверждено':'Только цели, доступные по сюжетному прогрессу')+'</small>'+(can?'<span class="uw-next-level">Сложность: '+h(difficultyLabel(preview))+'</span>':'<p class="uw-notice">Недостаточно доступных оперативных точек для дела с резервом.</p>')+'</div>';
  if(total){const last=m.history.at(-1);body+='<div class="uw-last"><span>'+ico('check')+' Последнее дело</span><b>'+h(last.name)+' · '+h(statusText[last.status])+'</b><small>+'+last.xp+' ОП</small></div>'}
  if(!command)body+=worldBoard(m);
 }else{
  const t=U.current(a),d=U.challenge(a),isChapter=U.campaign(a.plan),blocked=!pool.some(x=>x.key===t.key),rule=d.rule,ruleBox=ruleMarkup(rule,blocked);
  const twist=a.attempt?'Резерв · '+a.attempt+' · '+d.branch:d.branch;
  const after=a.log.length?'<span class="uw-mini">'+h(a.log.at(-1).title)+' · '+h(getStatus(a.log.at(-1)))+'</span>':'';
  const jump='<button type="button" class="uw-report-jump">К отчёту <span aria-hidden="true">↓</span></button>';
  const mapAction=t.dynamic?'<p class="uw-notice">Динамическая игровая возможность: точную метку показывает сама GTA VI. Если её сейчас нет, сразу запроси резерв.</p>':'<button type="button" class="uw-map" data-map="'+h(t.kind+':'+t.id)+'">'+ico('map')+' К метке на карте</button>';
  const hero=U.heroFor(a),heroNote=hero!=='Текущий персонаж'&&hero!=='Доступный герой'?'<p class="uw-hero-note">Если смена недоступна, играй текущим героем.</p>':'';
  if(a.escape||a.sale||a.exposed)body=interlude(a,d,ruleBox,command);
  else{
   body='<div class="uw-active"><div class="uw-chapter-context">'+dossierHead(a,'',command)+(isChapter?chapterScene(a,command):'<div class="uw-stage-bar">'+a.plan.stages.map((_,i)=>'<i class="'+(i===a.index?'active':i<a.index?'done':'')+'"></i>').join('')+'</div>')+'</div><div class="uw-main-grid"><article class="uw-card"><div class="uw-target-intro"><div class="uw-card-top"><div><span class="uw-kicker">'+h(twist)+'</span><h3>'+h(isChapter?d.title:rule?rule.title:d.title)+'</h3>'+(!command&&rule&&rule.title!==d.title?'<span class="uw-goal-sub">'+h(isChapter?rule.title:d.title)+'</span>':'')+(isChapter?'<h4 class="uw-target-head">'+h(title(t))+'</h4>':'')+'</div><span class="uw-type">'+h(t.crime?U.CRIME_LABEL[t.variant]:a.plan.street?(t.type==='stash'?'Зачистка + добыча':'Зачистка'):U.types[t.type])+'</span></div>'+cardImage(t)+'</div><div class="uw-card-body">'+(isChapter?'':'<h4>'+h(title(t))+'</h4>')+'<div class="uw-meta"><span>'+ico('map')+h(t.area||'Леонида')+'</span><span class="uw-hero-name">Герой: '+h(hero)+'</span>'+(t.group?'<span>'+h(t.group)+'</span>':'')+'</div><div class="uw-action-row">'+mapAction+jump+'</div>'+heroNote+(command?focusBrief(d,ruleBox):'<span class="uw-task-label uw-kicker">ТВОЯ ЗАДАЧА</span>'+(isChapter?'<p>'+h(d.body)+'</p>'+ruleBox:ruleBox+'<p>'+h(d.body)+'</p>')+'<div class="uw-check"><b>Условия полного успеха</b><span>'+h(d.criteria)+'</span></div>')+(t.approach?'<p class="uw-notice">'+h(t.approach)+'</p>':'')+(blocked?'<p class="uw-notice">Условия допуска изменились. Эту цель нельзя засчитать — используй резерв.</p>':'')+'</div></article><div class="uw-side">'+reportPanel(a,t,d,blocked,command)+(command?'<details class="uw-timeline uw-focus-disclosure"><summary><span>'+(isChapter?'Этапы главы':'Последовательность')+'</span><small>+'+a.xp+' ОП</small></summary><div class="uw-timeline-content">':'<section class="uw-timeline"><span class="uw-kicker">'+(isChapter?'ХРОНИКА ГЛАВЫ':'ДЕТАЛИ ОПЕРАЦИИ')+'</span><h3>'+(isChapter?'Этапы главы':'Последовательность')+'</h3>')+stageLine(a)+'<div class="uw-session uw-pressure"><span>Риск осложнений</span><b>'+(U.pressure(a)===0?'Нет':U.pressure(a)===1?'Повышено':'Высокое')+'</b></div><div class="uw-session"><span>Опыт за главу</span><b>+'+a.xp+' ОП</b></div>'+after+'<button type="button" class="uw-abandon" data-uw-action="abandon">Прервать дело</button>'+(command?'</div></details>':'</section>')+'</div></div></div>';
  }
 }
 if(a&&!a.plan.street&&!a.escape&&!a.sale&&!a.exposed&&(p.endgame||p.chapter>=3))body='<div class="uw-upgrade"><span>Новая автономная кампания доступна. Старые ОП и результаты сохранятся.</span><button type="button" class="uw-rule-swap" data-uw-action="restart-chapter">Начать новую главу без штрафа</button></div>'+body;
 const campaignStats='<details class="uw-focus-disclosure uw-campaign-stats"><summary><span>Прогресс кампании</span><small>'+roman+' · '+h(rank)+' · '+m.xp+' ОП</small></summary>'+stats+worldBoard(m)+'</details>';
 const campaignArchive='<details class="uw-focus-disclosure uw-campaign-archive"><summary><span>Архив операций</span><small>'+m.history.length+'</small></summary>'+archive(m)+'</details>';
 const brand='<div class="uw-brand"><div><span class="uw-kicker">VICE ROUTE / UNDERWORLD</span><h2>Операции</h2></div><span class="uw-live"><i></i> '+(a?'Глава активна':'Нет активной главы')+'</span></div>';
 return '<div class="uw'+(command?' uw-command uw-focus'+(a?' uw-command-active':''):'')+'">'+(command?brand:brand+stats)+body+(command?campaignStats+campaignArchive:archive(m))+'<details class="uw-rules"><summary>Как работает допуск</summary><p>Это автономная вымышленная кампания сайта на основе подтверждённых игровых мест и механик. Она не меняет NPC, не получает телеметрию PS5 и не сбрасывает сохранение GTA VI. Сценарий сам открывает следующую линию, опираясь на фактический результат. Если тебя заметили, сценарий назначает продолжение открытой зачистки или выход живым по фактической ситуации. Некоторые зачистки раскрывают второй стиль после первого контакта на той же базе. Если точка закрыта или недоступна, резерв не штрафует. Для банковских хранилищ нужен подтверждённый сюжетный допуск «Вот где деньги…» или задание инкассаторов; для банкоматов — нужная игровая экипировка. Если база зачищена по правилам, но повторной добычи нет, засчитывается только зачистка. Прикрытие относится только к главе сайта: провал двух тяжёлых директив может закрыть дело досрочно. Все фиксированные цели — подтверждённые места GTA VI. Динамические цели выдаются только как фактическая возможность самой игры с фиксированным резервом, без выдуманной карты или ожидания. Никаких тиров, гонок, сканов и коллекционок.</p><p>Нет подходящего оружия — сценарий заменит условие без смены цели. Если в игре есть реальная продаваемая добыча или активный розыск, можно подтвердить этот факт: откроется дополнительная директива. Старые дела, опыт и обычные отметки сохраняются. <a href="https://github.com/k1t0q/vice-route/blob/main/docs/underworld.md" target="_blank" rel="noopener noreferrer">Правила и источники игровых механик</a>.</p></details></div>';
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
// Only presentation shortcuts; the scenario engine and stored state are unchanged.
root.document?.addEventListener('click',event=>{
 const button=event.target.closest?.('.uw-report-jump');if(!button)return;
 const report=button.closest('.uw-active')?.querySelector('.uw-report');if(!report)return;
 report.focus({preventScroll:true});
 report.scrollIntoView({block:'start',behavior:root.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
});
root.document?.addEventListener('error',event=>{
 const img=event.target;if(img.matches?.('.uw-image img')){img.hidden=true;img.closest('.uw-image')?.classList.add('uw-image-unavailable');}
},true);
root.VRUnderworldUI={render,action};
})(window);
