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
function stageLine(a){
 return '<div class="uw-stage-list" aria-label="Прогресс дела">'+a.plan.stages.map((s,i)=>{
  const last=a.log.filter(x=>x.stage===i).at(-1),current=i===a.index;
  return '<div class="uw-stage '+(current?'is-current':i<a.index?'is-past':'is-locked')+'"><span class="uw-stage-num">'+(current?ico('file'):i<a.index?ico(last?.status==='success'?'check':'cross'):ico('lock'))+'</span><span><b>Этап '+String(i+1).padStart(2,'0')+'</b><small>'+h(current?'Активен':i<a.index?statusText[last?.status]||'Закрыт':'Засекречен')+'</small></span></div>';
 }).join('')+'</div>';
}
function archive(m){
 const history=m.history.slice().reverse();
 return '<section class="uw-archive"><div class="uw-section-head"><div><span class="uw-kicker">ХРОНИКА</span><h3>Архив операций</h3></div><b>'+history.length+'</b></div>'+(history.length?history.map(a=>'<details class="uw-history"><summary><span class="uw-history-icon">'+ico('file')+'</span><span><b>'+h(a.name)+'</b><small>'+h(a.id)+(a.ending?' · '+h(a.ending):'')+' · '+h(new Date(a.at).toLocaleDateString('ru-RU'))+'</small></span><span class="uw-result '+(a.status==='complete'?'good':'')+'">'+h(statusText[a.status])+'<small>+'+a.xp+' ОП</small></span></summary><ol>'+a.log.map(x=>'<li><span>Этап '+(x.stage+1)+' · '+h(x.title)+'</span><b>'+h(x.escape==='escaped'?'Розыск снят':x.escape==='caught'?'Побег сорван':statusText[x.status])+'</b></li>').join('')+'</ol></details>').join(''):'<p class="uw-empty">Закрытые дела появятся здесь. История используется при выборе новых целей.</p>')+'</section>';
}
function render(G,progress){
 let m=U.load();if(m.active&&!U.tactical(m.active.plan)){const next=U.migrate(G,progress,m);if(!U.save(next))return '<div class="uw"><p class="uw-notice">Не удалось сохранить обновлённое дело. Старые данные не изменены. Перезагрузи страницу и проверь свободное место в браузере.</p></div>';m=next}const a=m.active,p=U.profile(G,progress),pool=U.catalog(G,progress);
 const total=m.history.filter(a=>a.status!=='superseded').length,closed=m.history.filter(x=>x.status==='complete').length;
 const rank=m.xp>=7000?'Фантом':m.xp>=3000?'Оперативник':m.xp>=1000?'Агент':'Новичок';
 const stats='<div class="uw-stats"><div><small>РАНГ</small><strong>'+rank+'</strong></div><div><small>ОПЫТ</small><strong>'+m.xp+' <i>ОП</i></strong></div><div><small>ЗАКРЫТО</small><strong>'+closed+'<i> / '+total+'</i></strong></div></div>';
 let body='';
 if(!a){
  const preview=U.generate(G,progress,m,1),can=!!preview;
  body='<div class="uw-cover"><div class="uw-cover-mark">'+ico('file')+'</div><div class="uw-kicker">ЛЕОНИДА · ПОСЛЕСЮЖЕТНЫЙ РЕЖИМ</div><h2>UNDERWORLD</h2><p>Новые дела в знакомом мире.</p><div class="uw-cover-copy">Связанные этапы, разные игровые цели и последствия каждого решения. Сложность зависит от твоих результатов, а не от количества зачисток.</div><button type="button" class="uw-primary" data-uw-action="start" '+(can?'':'disabled')+'>'+ico('file')+' Открыть новое досье</button><small>'+h(p.endgame?'Свободная игра после сюжета':p.partner?'Свободное переключение героев подтверждено':'Консервативный допуск ранней главы по отметкам')+'</small>'+(can?'<span class="uw-next-level">Следующее дело · '+['','I · Стандарт','II · Профессионал','III · Эксперт'][preview.level]+'</span>':'<p class="uw-notice">Недостаточно доступных оперативных точек для дела с резервом. Продолжи сюжет или отметь уже открытые базы.</p>')+'</div>';
  if(total){const last=m.history.at(-1);body+='<div class="uw-last"><span>'+ico('check')+' Последнее дело</span><b>'+h(last.name)+' · '+h(statusText[last.status])+'</b><small>+'+last.xp+' ОП</small></div>'}
 }else{
  const t=U.current(a),d=U.challenge(a),attempt=a.attempt,eligible=pool.find(x=>x.key===t.key),available=!!eligible,blocked=!available;
  const twist=attempt?'Резерв · '+attempt+' · '+d.branch:d.branch;
  const after=a.log.length?'<span class="uw-mini">'+h(a.log.at(-1).title)+' · '+h(statusText[a.log.at(-1).status])+'</span>':'';
  const hero=U.heroFor(a);const heroNote=hero!=='Текущий персонаж'&&hero!=='Доступный герой'?'<p class="uw-hero-note">Если игра временно блокирует смену героя, продолжай текущим персонажем.</p>':'';

  if(a.escape){
   body='<div class="uw-active"><div class="uw-dossier-head"><div><span class="uw-kicker">ВРЕМЕННАЯ ЦЕЛЬ · '+h(a.plan.id)+'</span><h2>'+h(a.plan.name)+'</h2><p>Основная цель получена. Дело не окончено.</p></div><div class="uw-seal"><span>ЭТАП</span><strong>'+String(a.index+1).padStart(2,'0')+' / '+String(a.plan.stages.length).padStart(2,'0')+'</strong></div></div><article class="uw-card uw-pursuit"><div class="uw-card-top"><div><span class="uw-kicker">'+h(d.branch)+'</span><h3>'+h(d.title)+'</h3></div><span class="uw-type">Розыск</span></div><div class="uw-card-body"><p>'+h(d.body)+'</p><div class="uw-check"><b>Условие</b><span>'+h(d.criteria)+'</span></div></div><div class="uw-outcomes"><div class="uw-result-buttons"><button type="button" class="uw-primary" data-uw-action="success">'+ico('check')+' Розыск снят</button><button type="button" data-uw-action="failed">Побег сорван</button></div></div></article></div>';
  }else body='<div class="uw-active"><div class="uw-dossier-head"><div><span class="uw-kicker">'+h(a.plan.id)+' · '+['','I · СТАНДАРТ','II · ПРОФЕССИОНАЛ','III · ЭКСПЕРТ'][a.plan.level]+'</span><h2>'+h(a.plan.name)+'</h2><p>'+h(a.plan.brief)+'</p></div><div class="uw-seal"><span>АКТИВНО</span><strong>'+String(a.index+1).padStart(2,'0')+' / '+String(a.plan.stages.length).padStart(2,'0')+'</strong></div></div><div class="uw-stage-bar">'+a.plan.stages.map((_,i)=>'<i class="'+(i===a.index?'active':i<a.index?'done':'')+'"></i>').join('')+'</div><div class="uw-main-grid"><article class="uw-card"><div class="uw-card-top"><div><span class="uw-kicker">'+h(twist)+'</span><h3>'+h(d.title)+'</h3></div><span class="uw-type">'+h(U.types[t.type])+'</span></div>'+cardImage(t)+'<div class="uw-card-body"><h4>'+h(title(t))+'</h4><div class="uw-meta"><span>'+ico('map')+h(t.area||'Леонида')+'</span><span>'+h(hero)+'</span>'+(t.group?'<span>'+h(t.group)+'</span>':'')+'</div>'+heroNote+'<p>'+h(d.body)+'</p><div class="uw-check"><b>Условия полного успеха</b><span>'+h(d.criteria)+'</span></div>'+(t.approach?'<p class="uw-notice">'+h(t.approach)+'</p>':'')+(blocked?'<p class="uw-notice">Условия допуска изменились. Эту цель нельзя засчитать — используй резерв.</p>':'')+'<button type="button" class="uw-map" data-map="'+h(t.kind+':'+t.id)+'">'+ico('map')+' К метке на карте</button></div><div class="uw-outcomes"><div class="uw-kicker">ОТЧЁТ ПО ЭТАПУ</div><div class="uw-result-buttons"><button type="button" class="uw-primary" data-uw-action="success" '+(blocked?'disabled':'')+'>'+ico('check')+' '+h(d.successLabel)+'</button><button type="button" data-uw-action="partial" '+(blocked?'disabled':'')+'>'+h(d.partialLabel)+'</button><button type="button" data-uw-action="failed" '+(blocked?'disabled':'')+'>'+'Не выполнено'+'</button></div>'+(a.plan.ruleset===U.RULESET&&t.type!=='race'?'<button type="button" class="uw-pursuit-action" data-uw-action="pursuit" '+(blocked?'disabled':'')+'>Цель выполнена · розыск активен</button>':'')+'<button class="uw-reserve" type="button" data-uw-action="unavailable">Недоступно · запросить резерв</button></div></article><div class="uw-side"><section class="uw-timeline"><span class="uw-kicker">ДЕТАЛИ ОПЕРАЦИИ</span><h3>Последовательность</h3>'+stageLine(a)+'<div class="uw-session uw-pressure"><span>Давление дела</span><b>'+(U.pressure(a)===0?'Нет':U.pressure(a)===1?'Повышено':'Высокое')+'</b></div><div class="uw-session"><span>Набрано за дело</span><b>+'+a.xp+' ОП</b></div>'+after+'</section><button type="button" class="uw-abandon" data-uw-action="abandon">Прервать дело</button></div></div></div>';
 }
 return '<div class="uw"><div class="uw-brand"><div><span class="uw-kicker">VICE ROUTE · КОНТРАКТЫ</span><h2>Оперативный архив</h2></div><span class="uw-live"><i></i> Режим сайта</span></div>'+stats+body+archive(m)+'<details class="uw-rules"><summary>Как работает допуск</summary><p>Это автономный режим сайта. Он не меняет игру, не получает телеметрию PS5 и не сбрасывает обычные отметки. Используются подтверждённые места с карты, доступные по твоему профилю. Банды возвращаются после неизвестного интервала; серый значок означает паузу. Только реальные игровые операции: зачистки, обычная добыча, ранее завершённые ограбления и редкие гоночные контракты. Никаких сканов, фотографирования, поисков коллекционных вещей или поездок ради отметки. Чистый результат открывает следующую цель; нарушение условий или провал меняет маршрут и задачу. Одно чисто закрытое дело при стабильных результатах открывает уровень II, три — III. Недоступные точки не оценивают твоё мастерство. Если основная цель выполнена, но в игре активен розыск, сообщи об этом: сценарий откроет дополнительную цель выхода из настоящего игрового преследования. Давление относится только к сценарию сайта, не к розыску в игре. Если основной результат получен, но строгое условие нарушено, выбирай осложнение; если цель не получена — провал. При отсутствии самой цели используй резерв, это не ошибка игрока. Дела сохранены в этом браузере и входят в экспорт прогресса.</p><p><a href="https://www.vice.com/en/article/gta-6-illegal-operations-locations/" target="_blank" rel="noopener noreferrer">Повторяемость операций</a> · <a href="https://www.powerpyx.com/gta-6-all-unique-race-locations-racing-activities" target="_blank" rel="noopener noreferrer">Гонки</a></p></details></div>';
}
function action(value,G,progress,toast){
 let m=U.load();if(m.active&&!U.tactical(m.active.plan)){m=U.migrate(G,progress,m);if(!U.save(m)){toast('Не удалось сохранить новое дело');return false}return true}
 if(value==='start'){
  if(m.active)return false;
  const seed=root.crypto?.getRandomValues?.(new Uint32Array(1))[0]||Date.now();const plan=U.generate(G,progress,m,seed);
  if(!plan){toast('Недостаточно подтверждённых доступных точек. Проверь отметки сюжетного прогресса.');return false}
  m=U.start(m,plan);
 }else if(value==='abandon'){
  if(!m.active||!root.confirm('Прервать это дело? Результаты останутся в архиве.'))return false;
  m=U.abandon(m);
 }else if((Object.prototype.hasOwnProperty.call(U.results,value)||value==='pursuit')&&m.active){
  const t=U.current(m.active),valid=U.catalog(G,progress).some(x=>x.key===t.key);
  if(!m.active.escape&&!valid&&value!=='unavailable'){toast('Цель недоступна по текущему прогрессу. Запроси резерв.');return false}
  m=U.report(m,value);
 }else return false;
 if(!U.save(m)){toast('Не удалось сохранить дело в браузере. Попробуй снова.');return false}
 return true;
}
root.VRUnderworldUI={render,action};
})(window);
