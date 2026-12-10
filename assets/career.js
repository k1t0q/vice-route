/* Career ledger: separate from existing game marks. */
(function(root){
'use strict';
const ranks=[
['Новичок Леониды','Обычная · бронза','#df9e76','#9b4255','I'],
['Свой в Vice City','Редкая · серебро','#c5d8ef','#667db4','II'],
['Авторитет','Эпическая · золото','#f7ca70','#b57135','III'],
['Король Леониды','Легендарная · платина','#8be7de','#367a96','IV'],
['Легенда Vice Route','Эксклюзивная','#ffa3ce','#9864e9','V']];
const key='vice-route-career-v1',owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function stats(cards){const total=cards.length*5,count=cards.reduce((s,c)=>s+Math.max(0,Math.min(5,Math.floor(Number(c.level)||0))),0);return {total,count,percent:total?Math.floor(count*100/total):0,rank:total?Math.floor(count*5/total):0}}
function clean(x){const earned={};for(const [k,v] of Object.entries(x?.earned||{}))if(/^(?:rank:[1-5]|level:[a-z0-9-]{1,60}:[1-5])$/.test(k)&&(v===null||typeof v==='string'&&Number.isFinite(Date.parse(v))))earned[k]=v;return {earned,prefs:{sound:true,motion:true}}}
function collect(cards,earned,initial,known,now){const out={...earned},events=[],s=stats(cards);
 const add=(k,title,detail,rank)=>{if(owns(out,k))return;out[k]=initial||!known?null:now;if(!initial&&known)events.push({k,title,detail,rank})};
 for(const c of cards)for(let n=1;n<=Math.min(5,Number(c.level)||0);n++)add('level:'+c.id+':'+n,c.title,'Уровень '+n+' из 5',0);
 for(let n=1;n<=s.rank;n++)add('rank:'+n,ranks[n-1][0],'Карьерный ранг '+ranks[n-1][4]+' · '+n*20+'%',n);
 return {earned:out,events,stats:s}
}
let ledger=clean(null);try{ledger=clean(JSON.parse(root.localStorage.getItem(key)))}catch{}
let started=false,serial=0,queue=[],busy=false,headerSignature='';
const has=k=>owns(ledger.earned,k);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function persist(){try{root.localStorage.setItem(key,JSON.stringify(ledger))}catch{}}
function date(k,compact=false){if(!has(k))return '';const v=ledger.earned[k];return v?new Intl.DateTimeFormat('ru-RU',compact?{day:'2-digit',month:'2-digit',year:'numeric'}:{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(v)):compact?'Получено ранее':'Получено ранее · дата неизвестна'}
function restore(value){if(!value||typeof value!=='object')return;for(const [k,v] of Object.entries(clean(value).earned))if(!has(k)||v&&(ledger.earned[k]===null||Date.parse(v)<Date.parse(ledger.earned[k])))ledger.earned[k]=v;persist()}
function backup(){return JSON.parse(JSON.stringify(ledger))}
/* Each rank adds a mirrored metal feather to its shoulder crest. */
function rankWings(n,metal,edge){
 const feathers=[
 'M17 40 9 37 10 54 18 65 21 55 17 49Z',
 'M15 54 6 48 8 68 20 80 22 70 15 64Z',
 'M17 68 3 61 8 80 25 94 27 84 19 77Z',
 'M22 82 0 74 9 93 34 106 31 96 24 91Z',
 'M16 33 -5 19 1 43 14 56 18 45 12 38Z'];
 if(n<1)return '';
 const half=feathers.slice(0,Math.min(n,5)).map((d,i)=>'<path data-wing-feather="'+(i+1)+'" d="'+d+'" fill="'+metal+'" stroke="'+edge+'" stroke-width="1.15" stroke-linejoin="round"/>').join('');
 return '<g class="vr-rank-wings" data-wing-tier="'+n+'"><g>'+half+'</g><g transform="translate(120 0) scale(-1 1)">'+half+'</g></g>';
}
function legendArt(id,locked){
 const p=locked?{light:'#80798c',mid:'#625b70',dark:'#393344',pink:'#5f586c',violet:'#40384f',sun:'#665e72',sky:'#292536',night:'#191622'}:{light:'#fff8e9',mid:'#e5d6ff',dark:'#65538e',pink:'#ff8bc9',violet:'#8556db',sun:'#ffd2a1',sky:'#583065',night:'#21192e'};
 const u=k=>'url(#'+id+'-'+k+')';
 return '<svg viewBox="-8 0 136 132" class="vr-career-art vr-legend-art" aria-hidden="true"><defs>'+
 '<linearGradient id="'+id+'-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+p.light+'"/><stop offset=".23" stop-color="'+p.mid+'"/><stop offset=".46" stop-color="'+p.dark+'"/><stop offset=".67" stop-color="'+p.light+'"/><stop offset="1" stop-color="'+p.pink+'"/></linearGradient>'+
 '<linearGradient id="'+id+'-sky" x2="0" y2="1"><stop stop-color="'+p.sky+'"/><stop offset=".6" stop-color="'+p.violet+'"/><stop offset="1" stop-color="'+p.night+'"/></linearGradient>'+
 '<linearGradient id="'+id+'-sun" x2="0" y2="1"><stop stop-color="'+p.sun+'"/><stop offset=".6" stop-color="'+p.pink+'"/><stop offset="1" stop-color="'+p.violet+'"/></linearGradient>'+
 '<linearGradient id="'+id+'-letters" gradientUnits="userSpaceOnUse" x1="0" y1="39" x2="0" y2="91"><stop stop-color="'+p.light+'"/><stop offset=".38" stop-color="'+p.mid+'"/><stop offset=".45" stop-color="'+p.light+'"/><stop offset=".57" stop-color="'+p.pink+'"/><stop offset="1" stop-color="'+p.violet+'"/></linearGradient>'+
 '<linearGradient id="'+id+'-shine"><stop stop-color="#fff5ed" stop-opacity="0"/><stop offset=".48" stop-color="#fff5ed" stop-opacity=".85"/><stop offset=".57" stop-color="#fff5ed" stop-opacity=".12"/><stop offset="1" stop-color="#fff5ed" stop-opacity="0"/></linearGradient>'+
 '<clipPath id="'+id+'-clip"><path d="M60 5 108 29 104 79Q98 109 60 128 22 109 16 79L12 29Z"/></clipPath>'+
 '<clipPath id="'+id+'-inner"><path d="M60 16 97 35 94 77Q89 99 60 115 31 99 26 77L23 35Z"/></clipPath>'+
 '</defs>'+
 '<path d="M60 3 109 28 106 79Q99 110 60 130 21 110 14 79L11 28Z" fill="'+p.night+'" stroke="'+u('metal')+'" stroke-width="2.6" stroke-linejoin="round"/>'+
 '<path d="M60 9 102 31 99 78Q93 105 60 122 27 105 21 78L18 31Z" fill="none" stroke="'+p.pink+'" stroke-width=".9"/>'+
 '<path d="M60 16 97 35 94 77Q89 99 60 115 31 99 26 77L23 35Z" fill="'+u('sky')+'" stroke="'+p.mid+'" stroke-width="1.1"/>'+
 '<g clip-path="'+u('inner')+'"><circle cx="60" cy="50" r="31" fill="'+u('sun')+'"/><path d="M28 52H92M28 59H92M29 67H91M34 75H86" stroke="'+p.sky+'" stroke-width="2.5"/>'+
 '<path d="M22 88V71H29V59H35V88H40V76H47V68H53V88H59V77H65V88H70V63H76V56H81V70H86V88H91V76H99V102H22Z" fill="'+p.night+'" opacity=".9"/>'+
 '<path d="M23 92H97M34 96H86M43 100H77" stroke="'+p.pink+'" stroke-width=".7" opacity=".8"/></g>'+
 '<path d="M60 15 64 21 70 23 64 25 60 31 56 25 50 23 56 21Z" fill="'+u('metal')+'" stroke="'+p.night+'" stroke-width="1"/>'+
 rankWings(5,u('metal'),p.night)+
 '<g class="vr-legend-monogram" transform="translate(-2.5 0)"><path d="M28 37H43L51 66 59 37H74L59 86H43Z M79 37H93V86H79Z" fill="'+p.night+'" stroke="'+p.night+'" stroke-width="5" stroke-linejoin="round"/>'+
 '<path d="M28 37H43L51 66 59 37H74L59 86H43Z M79 37H93V86H79Z" fill="'+u('letters')+'" stroke="'+p.light+'" stroke-width="1.15" stroke-linejoin="round"/>'+
 '<path d="M32 40H40L51 76 62 40H70M82 40H90V83" fill="none" stroke="'+p.light+'" stroke-width=".9" opacity=".85"/></g>'+
 '<path d="M27 92H93L83 105H37Z" fill="'+p.night+'" stroke="'+u('metal')+'" stroke-width="1.5"/>'+
 '<path d="M37 98H48M72 98H83" stroke="'+p.pink+'" stroke-width="1.2"/>'+
 '<path class="vr-rank-numeral" d="M55 95L60 102 65 95" stroke="'+p.light+'" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'+
 '<path d="M60 109 64 113 60 117 56 113Z" fill="'+u('metal')+'"/>'+
 '<g class="vr-emblem-effects" clip-path="'+u('clip')+'"><path class="vr-emblem-sheen" d="M-55 -15H-30L-65 150H-90Z" fill="'+u('shine')+'"/></g>'+
 '<g class="vr-emblem-sparks" fill="'+p.light+'"><path class="vr-spark-a" d="M13 21l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/><path class="vr-spark-b" d="M106 68l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z"/><path class="vr-spark-c" d="M94 111l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5Z"/></g></svg>'
}
function art(n,locked=false){
const r=ranks[n-1]||['','','#898393','#494351','0'],id='vr-rank-'+(++serial),c=locked?'#777282':r[2],d=locked?'#433d4c':r[3],g='url(#'+id+')';
if(n===5)return legendArt(id,locked);
const numerals=['M57 97H63M60 97V103M57 103H63','M52 97H56M54 97V103M52 103H56M64 97H68M66 97V103M64 103H68','M48 97H52M50 97V103M48 103H52M58 97H62M60 97V103M58 103H62M68 97H72M70 97V103M68 103H72','M51 97H55M53 97V103M51 103H55M59 97L64 103L69 97','M54 97L60 103L66 97'];
const motifs=[
'<circle cx="60" cy="48" r="26" fill="'+g+'"/><path d="M37 45h46m-45 8h44m-38 8h32" stroke="#573048" stroke-width="2.5"/><path d="M18 82 48 67 72 67 102 82 89 94H31Z" fill="#222034" stroke="'+c+'"/><path d="M44 79Q53 64 48 43L32 37 25 48 29 28 48 36 42 21 29 23 48 16 54 35 66 19 83 28 69 28 58 40 77 34 85 48 70 40 58 45 61 79Z" fill="#211b2c" stroke="'+c+'" stroke-width="1.1"/><path d="m67 81 8-29 12-10-12 1-3-10-5 13-13 2 13 7-6 26" fill="#252036" stroke="'+c+'"/>',
'<circle cx="60" cy="48" r="29" fill="'+g+'"/><path d="M23 80V52h12V35h16v45m1 0V28h8V18h9v62m2 0V41h15v12h11v27Z" fill="#27243c" stroke="'+c+'" stroke-width="1.5"/><path d="M40 43h5m-5 9h5m-5 9h5m12-23h6m-6 10h6m-6 10h6m13-9h6m-6 10h6m10 3h4" stroke="#f9d5a5" stroke-width="2"/><path d="M24 85h72L78 95H42Z" fill="'+g+'"/><path d="m49 90 9-5m10 0 7 5" stroke="#313049" stroke-width="2"/>',
'<circle cx="60" cy="48" r="31" fill="'+g+'" opacity=".65"/><path d="M23 70 36 48 48 42h24l12 6 13 22v13H23Z" fill="'+g+'" stroke="#2b2132" stroke-width="3"/><path d="m39 50 10-5h22l10 5 5 13H34Z" fill="#272238" stroke="#e9b86d"/><path d="M29 70h18l-4 7H29m62-7H73l4 7h14" fill="#fff5c8"/><path d="M48 77h24m-19 4h14" stroke="#302438" stroke-width="3"/><path d="m60 17 4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1Z" fill="#fff0b2" stroke="#ad713b"/>',
'<path d="M60 14 84 34 98 68 77 88 60 97 43 88 22 68 36 34Z" fill="'+g+'" stroke="#e6fff6" stroke-width="1.5"/><path d="m60 14 0 83M36 34h48L60 66 36 34m-14 34 38-2 38 2M43 88 60 66 77 88" stroke="#2d536d" stroke-width="2" fill="none"/><path d="m27 30 9 13 11-22 13 17 13-17 11 22 9-13-7 33H34Z" fill="'+g+'" stroke="#1b3045" stroke-width="2.4"/><path d="M34 68h52" stroke="#e4fff8" stroke-width="3"/>'
];
return '<svg viewBox="-8 0 136 132" class="vr-career-art" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff5da"/><stop offset=".33" stop-color="'+c+'"/><stop offset=".72" stop-color="'+d+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient><clipPath id="'+id+'-clip"><path d="M60 4 112 27 106 82Q99 109 60 128 21 109 14 82L8 27Z"/></clipPath><linearGradient id="'+id+'-shine"><stop stop-color="#fff5ed" stop-opacity="0"/><stop offset=".48" stop-color="#fff5ed" stop-opacity=".85"/><stop offset=".57" stop-color="#fff5ed" stop-opacity=".12"/><stop offset="1" stop-color="#fff5ed" stop-opacity="0"/></linearGradient></defs><path d="M60 4 112 27 106 82Q99 109 60 128 21 109 14 82L8 27Z" fill="#191725" stroke="'+g+'" stroke-width="3"/><path d="M60 11 105 31 99 80Q93 103 60 120 27 103 21 80L15 31Z" fill="none" stroke="'+c+'" stroke-opacity=".5"/>'+rankWings(n,g,'#171624')+'<circle cx="60" cy="56" r="40" fill="none" stroke="'+c+'" stroke-dasharray="2 5" opacity=".65"/><g opacity="'+(locked?.32:1)+'">'+(motifs[n-1]||'<path d="M43 58h34v27H43zM49 58V48a11 11 0 0 1 22 0v10" fill="none" stroke="#a9a0b0" stroke-width="4"/>')+'</g><path d="M29 94h62l-8 12H37Z" fill="#201b2d" stroke="'+c+'"/><path class="vr-rank-numeral" d="'+(numerals[n-1]||'M57 97H63V103H57Z')+'" fill="none" stroke="'+c+'" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><g class="vr-emblem-effects" clip-path="url(#'+id+'-clip)"><path class="vr-emblem-sheen" d="M-55 -15H-30L-65 150H-90Z" fill="url(#'+id+'-shine)"/></g><g class="vr-emblem-sparks" fill="'+c+'"><path class="vr-spark-a" d="M13 21l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/><path class="vr-spark-b" d="M106 68l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z"/><path class="vr-spark-c" d="M94 111l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5Z"/></g></svg>'
}
function sound(){if(!ledger.prefs.sound)return;try{const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return;const ctx=new Audio();ctx.resume().then(()=>{[440,554,659,880].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.095;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.055,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.26)});root.setTimeout(()=>ctx.close().catch(()=>{}),1100)}).catch(()=>{})}catch{}}
function nextToast(){if(busy||!queue.length)return;const el=root.document.getElementById('vr-career-toast');if(!el)return;busy=true;const e=queue.shift();el.innerHTML=(e.rank?art(e.rank):'<span class="vr-career-level-icon">★</span>')+'<div><small>'+ (e.rank?'НОВЫЙ КАРЬЕРНЫЙ РАНГ':'ДОСТИЖЕНИЕ ПОЛУЧЕНО')+'</small><strong>'+esc(e.title)+'</strong><span>'+esc(e.detail)+'</span></div>';el.hidden=false;el.classList.toggle('vr-no-motion',!ledger.prefs.motion);sound();root.setTimeout(()=>{el.hidden=true;busy=false;nextToast()},3500)}
function header(s){const el=root.document.getElementById('vr-career-head');if(!el)return;const n=s.rank,r=ranks[n-1],sig=n+':'+s.percent;if(sig===headerSignature)return;headerSignature=sig;el.innerHTML=art(n);el.title=(r?r[0]:'Без ранга')+' · '+s.percent+'%';el.setAttribute('aria-label','Карьерные награды: '+el.title);el.classList.toggle('is-legend',n===5);el.classList.toggle('vr-no-motion',!ledger.prefs.motion);el.style.setProperty('--rank',r?.[2]||'#898393')}
function refresh(cards,known=false){const next=collect(cards,ledger.earned,!started,known,new Date().toISOString());started=true;if(Object.keys(next.earned).length!==Object.keys(ledger.earned).length){ledger.earned=next.earned;persist()}header(next.stats);const rankEvents=next.events.filter(x=>x.rank),levelEvents=next.events.filter(x=>!x.rank);queue.push(...rankEvents,...levelEvents);nextToast();return next.stats}
function motion(){return ledger.prefs.motion}
function rankOrder(rank){const focus=Math.max(1,Math.min(5,rank||1)),others=[1,2,3,4,5].filter(n=>n!==focus);return [others[0],others[1],focus,others[2],others[3]]}
function render(cards){const s=stats(cards),current=ranks[s.rank-1],precise=s.total?s.count*100/s.total:0,displayPercent=precise.toFixed(1).replace('.',',');const entries=Object.entries(ledger.earned).map(([k,v])=>{const [type,id,n]=k.split(':'),c=cards.find(x=>x.id===id);return {k,v,title:type==='rank'?ranks[Number(id)-1]?.[0]:c?.title||id,detail:type==='rank'?'Карьерный ранг '+id:'Уровень '+n}}).sort((a,b)=>(b.v||'').localeCompare(a.v||''));
return '<section id="vr-career" class="vr-career'+(s.rank===5?' is-legend':'')+(!ledger.prefs.motion?' vr-no-motion':'')+'" aria-labelledby="vr-career-title"><div class="vr-career-top"><div><small>VICE ROUTE / КАРЬЕРА</small><h2 id="vr-career-title">Карьерные награды</h2><p>Твой путь к легенде · '+esc(current?.[0]||'Без ранга')+'</p></div><strong>'+displayPercent+'%</strong></div><div class="vr-career-meter" role="progressbar" aria-label="Общий прогресс достижений" aria-valuenow="'+precise.toFixed(1)+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+precise+'%"></span></div><p class="vr-career-meta">'+s.count+' / '+s.total+' уровней достижений · '+(s.rank===5?'Все ранги открыты':'До следующего ранга: '+((s.rank+1)*20-s.percent)+'%')+'</p><div class="vr-career-grid">'+rankOrder(s.rank).map(n=>{const r=ranks[n-1],k='rank:'+n,earned=has(k),active=s.rank===n,featured=n===(s.rank||1);return '<article class="vr-career-rank '+(earned?'earned':'locked')+(active?' active':'')+(featured?' featured':'')+'" style="--rank:'+r[2]+'" '+(active?'aria-current="true"':'')+'>'+(featured?'<span class="vr-rank-current">'+(active?'ТЕКУЩИЙ РАНГ':'ПЕРВЫЙ РАНГ')+'</span>':'')+'<div class="vr-rank-emblem">'+art(n,!earned)+'</div><small>'+esc(r[1])+'</small><b>'+esc(r[0])+'</b><strong>'+n*20+'%</strong><span class="vr-rank-date" title="'+esc(earned?date(k):'Не получено')+'">'+esc(earned?date(k,true):'Не получено')+'</span>'+(featured?'<span class="vr-rank-next">'+(s.rank===5?'Все ранги открыты':'До следующего: '+((s.rank+1)*20-s.percent)+'%')+'</span>':'')+'</article>'}).join('')+'</div><details class="vr-career-history"><summary>История наград · '+entries.length+'</summary><div class="vr-career-list">'+(entries.map(e=>'<div><div><b>'+esc(e.title)+'</b><small>'+esc(e.detail)+'</small></div><span>'+esc(date(e.k))+'</span></div>').join('')||'<p>Награды пока не получены.</p>')+'</div></details><p class="vr-career-note">Награды остаются в коллекции при изменении каталога. Текущий ранг зависит от актуального прогресса. История хранится в браузере и включается в экспорт.</p></section>'
}
function setting(){/* Retained for compatibility; reward effects are enabled. */}
root.ViceCareer={ranks,stats,clean,collect,art,date,backup,restore,refresh,render,setting,motion,rankOrder};
})(typeof window==='undefined'?globalThis:window);