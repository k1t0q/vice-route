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
function clean(x){const earned={};for(const [k,v] of Object.entries(x?.earned||{}))if(/^(?:rank:[1-5]|level:[a-z0-9-]{1,60}:[1-5])$/.test(k)&&(v===null||typeof v==='string'&&Number.isFinite(Date.parse(v))))earned[k]=v;return {earned,prefs:{sound:x?.prefs?.sound===true,motion:x?.prefs?.motion!==false}}}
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
function date(k){if(!has(k))return '';const v=ledger.earned[k];return v?new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(v)):'Получено ранее · дата неизвестна'}
function restore(value){if(!value||typeof value!=='object')return;for(const [k,v] of Object.entries(clean(value).earned))if(!has(k)||v&&(ledger.earned[k]===null||Date.parse(v)<Date.parse(ledger.earned[k])))ledger.earned[k]=v;persist()}
function backup(){return JSON.parse(JSON.stringify(ledger))}
function art(n,locked=false){
const r=ranks[n-1]||['','','#898393','#494351','0'],id='vr-rank-'+(++serial),c=locked?'#777282':r[2],d=locked?'#433d4c':r[3],g='url(#'+id+')';
const motifs=[
'<circle cx="60" cy="48" r="26" fill="'+g+'"/><path d="M37 45h46m-45 8h44m-38 8h32" stroke="#573048" stroke-width="2.5"/><path d="M18 82 48 67 72 67 102 82 89 94H31Z" fill="#222034" stroke="'+c+'"/><path d="M44 79Q53 64 48 43L32 37 25 48 29 28 48 36 42 21 29 23 48 16 54 35 66 19 83 28 69 28 58 40 77 34 85 48 70 40 58 45 61 79Z" fill="#211b2c" stroke="'+c+'" stroke-width="1.1"/><path d="m67 81 8-29 12-10-12 1-3-10-5 13-13 2 13 7-6 26" fill="#252036" stroke="'+c+'"/>',
'<circle cx="60" cy="48" r="29" fill="'+g+'"/><path d="M23 80V52h12V35h16v45m1 0V28h8V18h9v62m2 0V41h15v12h11v27Z" fill="#27243c" stroke="'+c+'" stroke-width="1.5"/><path d="M40 43h5m-5 9h5m-5 9h5m12-23h6m-6 10h6m-6 10h6m13-9h6m-6 10h6m10 3h4" stroke="#f9d5a5" stroke-width="2"/><path d="M24 85h72L78 95H42Z" fill="'+g+'"/><path d="m49 90 9-5m10 0 7 5" stroke="#313049" stroke-width="2"/>',
'<circle cx="60" cy="48" r="31" fill="'+g+'" opacity=".65"/><path d="M23 70 36 48 48 42h24l12 6 13 22v13H23Z" fill="'+g+'" stroke="#2b2132" stroke-width="3"/><path d="m39 50 10-5h22l10 5 5 13H34Z" fill="#272238" stroke="#e9b86d"/><path d="M29 70h18l-4 7H29m62-7H73l4 7h14" fill="#fff5c8"/><path d="M48 77h24m-19 4h14" stroke="#302438" stroke-width="3"/><path d="m60 17 4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1Z" fill="#fff0b2" stroke="#ad713b"/>',
'<path d="M60 14 84 34 98 68 77 88 60 97 43 88 22 68 36 34Z" fill="'+g+'" stroke="#e6fff6" stroke-width="1.5"/><path d="m60 14 0 83M36 34h48L60 66 36 34m-14 34 38-2 38 2M43 88 60 66 77 88" stroke="#2d536d" stroke-width="2" fill="none"/><path d="m27 30 9 13 11-22 13 17 13-17 11 22 9-13-7 33H34Z" fill="'+g+'" stroke="#1b3045" stroke-width="2.4"/><path d="M34 68h52" stroke="#e4fff8" stroke-width="3"/>',
'<circle cx="60" cy="49" r="32" fill="'+g+'"/><path d="M30 43h60M30 51h60M37 60h46" stroke="#603567" stroke-width="2" opacity=".8"/><path d="M24 83 34 45 44 45 52 73 60 45 72 45 57 88H46Z" fill="'+g+'" stroke="#20182f" stroke-width="2.5"/><path d="M76 45h14l-2 43H74Z" fill="'+g+'" stroke="#20182f" stroke-width="2.5"/><path d="m60 13 5 9 10 1-7 7 1 10-9-5-9 5 1-10-7-7 10-1Z" fill="#fff0c9"/><path d="M22 75 13 60 22 35m76 40 9-15-9-25" stroke="'+c+'" stroke-width="2.5" fill="none"/>'
];
return '<svg viewBox="0 0 120 132" class="vr-career-art" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff5da"/><stop offset=".33" stop-color="'+c+'"/><stop offset=".72" stop-color="'+d+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient></defs><path d="M60 4 112 27 106 82Q99 109 60 128 21 109 14 82L8 27Z" fill="#191725" stroke="'+g+'" stroke-width="3"/><path d="M60 11 105 31 99 80Q93 103 60 120 27 103 21 80L15 31Z" fill="none" stroke="'+c+'" stroke-opacity=".5"/><path d="M18 37 6 48 12 77 22 82m80-45 12 11-6 29-10 5" fill="'+g+'" stroke="#171624"/><circle cx="60" cy="56" r="40" fill="none" stroke="'+c+'" stroke-dasharray="2 5" opacity=".65"/><g opacity="'+(locked?.32:1)+'">'+(motifs[n-1]||'<path d="M43 58h34v27H43zM49 58V48a11 11 0 0 1 22 0v10" fill="none" stroke="#a9a0b0" stroke-width="4"/>')+'</g><path d="M29 94h62l-8 12H37Z" fill="#201b2d" stroke="'+c+'"/><text x="60" y="103" font-family="system-ui,sans-serif" text-anchor="middle" font-size="12" font-weight="800" fill="'+c+'">'+r[4]+'</text></svg>'
}
root.ViceCareer={ranks,stats,clean,collect,art,date,backup,restore};
})(typeof window==='undefined'?globalThis:window);