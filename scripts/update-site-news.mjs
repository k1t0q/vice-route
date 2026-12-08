import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
const file='data/site-news.json',feed=JSON.parse(fs.readFileSync(file,'utf8'));
const html=fs.readFileSync('index.html','utf8'),context=vm.createContext({window:{}});
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 const src=m[1].match(/\bsrc="([^"]+)"/);
 vm.runInContext(src?fs.readFileSync(src[1].split('?')[0],'utf8'):m[2],context);
 if(context.window.GuideCore)break;
}
const G=context.window.GUIDE;
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0,16);
const current={markers:{},secrets:{},bugs:{}};
for(const f of G.finds){const m=f.catalogMap||f.map||f.onlineMap;if(!f.catalogActive||!m||!Number.isFinite(m.x)||!Number.isFinite(m.y))continue;current.markers[f.id]={name:f.name,group:f.catalogGroup,x:m.x,y:m.y,hash:digest([f.name,f.where,f.note,m.x,m.y])}}
for(const s of G.secrets)current.secrets[s.id]={name:s.title,hash:digest([s.steps,s.warning,s.reward])};
const match=html.match(/const GLITCH_GUIDES=(\[[^\n]*\]);/);
if(match)for(const g of JSON.parse(match[1]))current.bugs[g.title]={name:g.title,hash:digest([g.steps,g.warning,g.status])};
const date=new Date().toISOString().slice(0,10),entries=[];
if(feed.snapshot){
 const before=feed.snapshot;
 const diff=(key)=>Object.entries(current[key]).filter(([id,o])=>before[key]?.[id]?.hash!==o.hash);
 const markers=diff('markers'),fresh=markers.filter(([id])=>!before.markers[id]),changed=markers.filter(([id])=>before.markers[id]),removed=Object.keys(before.markers).filter(id=>!current.markers[id]);
 if(markers.length||removed.length){entries.push({kind:'map',title:'Изменения карты',summary:[fresh.length?'Новых меток: '+fresh.length:'',changed.length?'Уточнено: '+changed.length:'',removed.length?'Снято с карты: '+removed.length:''].filter(Boolean).join(' · '),points:markers.map(([id])=>id),view:'atlas'})}
 for(const [key,kind,label] of [['secrets','secret','Секреты и инструкции'],['bugs','bug','Баги и хитрости']]){const changes=diff(key),deleted=Object.keys(before[key]||{}).filter(id=>!current[key][id]);if(changes.length||deleted.length)entries.push({kind,title:label,summary:[...changes.map(([id,o])=>(before[key]?.[id]?'Уточнено: ':'Добавлено: ')+o.name),...deleted.map(id=>'Удалено: '+before[key][id].name)].join(' · '),view:'secrets'})}
}
for(const e of entries){e.date=date;e.id='auto-'+digest([e, current]);if(!feed.entries.some(x=>x.id===e.id))feed.entries.unshift(e)}
if(entries.length||!feed.snapshot)feed.updated=date;
feed.snapshot=current;
feed.entries=feed.entries.slice(0,200);
fs.writeFileSync(file,JSON.stringify(feed,null,2)+'\n');
console.log('Site feed:',entries.length,'updates;',Object.keys(current.markers).length,'mapped entries');
