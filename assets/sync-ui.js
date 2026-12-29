(function(root){
'use strict';
function attach(engine){
 const button=document.getElementById('sync-open'),dialog=document.getElementById('sync-dialog'),status=dialog.querySelector('[data-sync-status]'),local=dialog.querySelector('[data-sync-local]'),connected=dialog.querySelector('[data-sync-connected]'),codeBox=dialog.querySelector('[data-sync-codebox]'),code=dialog.querySelector('[data-sync-code]'),message=dialog.querySelector('[data-sync-message]');let working=false;const recovery=dialog.querySelector('[data-sync-uw-recovery]');
 const names={local:'Только на этом устройстве',pending:'Прогресс ожидает отправки',syncing:'Синхронизация…',synced:'Прогресс синхронизирован',offline:'Нет связи — прогресс сохранён здесь',error:'Проверь хранилище браузера'};
 engine.subscribe(s=>{if(recovery)recovery.hidden=!engine.underworldRecovery();status.textContent=names[s.status]||names.local;local.hidden=s.connected;connected.hidden=!s.connected;const actual=s.connected&&s.status==='local'?'pending':s.status;const visual=(!root.navigator.onLine&&s.connected&&actual!=='error')?'offline':actual;const short={local:'Связать устройства',pending:'Ожидает отправки',syncing:'Синхронизация…',synced:'Сохранено',offline:'Нет сети',error:'Ошибка сохранения'};button.title=names[visual]||names.local;button.dataset.status=visual;button.setAttribute('aria-label',short[visual]||short.local);button.querySelector('span').textContent=short[visual]||short.local;if(s.error)message.textContent=s.error;else if(!working)message.textContent='';const note=document.getElementById('progress-storage-note');if(note)note.textContent=s.connected?'Прогресс сохраняется на устройстве и синхронизируется с подключёнными устройствами.':'Прогресс сохраняется в этом браузере. Свяжи устройства для автоматической синхронизации.'});
 async function run(fn){if(working)return;working=true;message.textContent='';dialog.setAttribute('aria-busy','true');for(const b of dialog.querySelectorAll('button:not([data-sync-close])'))b.disabled=true;try{await fn()}catch(e){message.textContent=e.message||'Не удалось подключиться. Попробуй ещё раз.'}finally{working=false;dialog.removeAttribute('aria-busy');for(const b of dialog.querySelectorAll('button'))b.disabled=false}}
 button.onclick=()=>{codeBox.hidden=true;message.textContent='';if(recovery)recovery.hidden=!engine.underworldRecovery();dialog.showModal()};
 dialog.querySelector('[data-sync-close]').onclick=()=>dialog.close();
 dialog.querySelector('[data-sync-generate]').onclick=()=>run(async()=>{const p=await engine.pair();code.textContent=p.code;codeBox.hidden=false});
 dialog.querySelector('[data-sync-new-code]').onclick=()=>run(async()=>{const p=await engine.pair();code.textContent=p.code;codeBox.hidden=false});
 dialog.querySelector('[data-sync-join-form]').onsubmit=e=>{e.preventDefault();const input=dialog.querySelector('[data-sync-input]'),value=input.value;input.blur();void run(async()=>{await engine.join(value);dialog.querySelector('[data-sync-input]').value='';codeBox.hidden=true})};
 dialog.querySelector('[data-sync-now]').onclick=()=>run(()=>engine.sync());
 dialog.querySelector('[data-sync-copy]').onclick=()=>run(async()=>{try{await navigator.clipboard.writeText(code.textContent);message.textContent='Код скопирован'}catch{message.textContent='Выдели и скопируй код выше'}});
 if(recovery)recovery.onclick=()=>run(async()=>{
  const entry=engine.underworldRecovery();
  if(!entry||!confirm('Восстановить предыдущие операции?\n'+(entry.state.active?.plan?.name||'Нет активной главы')+' · '+entry.state.xp+' ОП\nОстальные отметки останутся без изменений.'))return;
  if(!engine.recoverUnderworld())throw Error('Дождись завершения синхронизации и повтори.');
  await engine.sync();message.textContent='Предыдущая кампания восстановлена.';
 });
 dialog.querySelector('[data-sync-disconnect]').onclick=()=>run(async()=>{if(engine.info().pending)throw Error('Сначала отправь ожидающие отметки: нажми «Синхронизировать сейчас».');engine.disconnect();codeBox.hidden=true;message.textContent='Устройство отключено. Все отметки остались в этом браузере.'});
 root.addEventListener('offline',()=>{if(engine.info().connected){button.dataset.status='offline';button.title=names.offline;button.setAttribute('aria-label','Нет сети');button.querySelector('span').textContent='Нет сети'}});root.addEventListener('online',()=>{void engine.sync()});root.addEventListener('focus',()=>{void engine.sync()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)void engine.sync()});
}
root.ViceSyncUI={attach};
})(typeof globalThis==='object'?globalThis:this);
