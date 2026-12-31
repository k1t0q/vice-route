/* Independent atlas data/search/routing. Existing IDs and state registers are not migrated. */
(function(root){'use strict';
const normalize=v=>String(v??'').toLocaleLowerCase('ru').replace(/ё/g,'е').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const generic=new Set(['safe','watch','luxury watch','сейф','часы','card','collectible card','карточка','vehicle spawn','стоянка','random event','event','оружие','weapon pickup']);
const names=r=>[...new Set([r.name,r.en,r.nameRu,r.nameEn,...(r.aliases||[])].map(normalize).filter(Boolean))];
function matches(r,q){const s=normalize(q);if(!s)return true;const hay=normalize([r.name,r.en,r.area,r.type,r.kindName,r.desc,...(r.aliases||[])].join(' '));return s.split(' ').every(w=>hay.includes(w))}
function merge(original,source){
 const rows=original.map(r=>({...r})),idIndex=new Map(),cells=new Map(),used=new Set();let linked=0;
 function put(m,k,v){if(!m.has(k))m.set(k,[]);m.get(k).push(v)}
 const cell=(x,y,k)=>k+'|'+Math.floor(x/60)+'|'+Math.floor(y/60);
 for(const row of rows){for(const id of new Set(row.sourceIds||[]))if(id)put(idIndex,id,row);if((Number.isFinite(row.x)&&Number.isFinite(row.y)))put(cells,cell(row.x,row.y,row.kind),row)}
 for(const raw of source.rows){const exact=(idIndex.get(raw.id)||[]).filter(r=>r.kind===raw.kind&&distance(r,raw)<=300&&!used.has(r.key));let match=exact.length===1?exact[0]:null;
  if(!match){const cx=Math.floor(raw.x/60),cy=Math.floor(raw.y/60),pool=[];for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)pool.push(...(cells.get(raw.kind+'|'+(cx+dx)+'|'+(cy+dy))||[]));const n=names(raw);const candidates=pool.filter(r=>!used.has(r.key)&&distance(r,raw)<=60&&names(r).some(v=>n.includes(v)&&(!generic.has(v)||distance(r,raw)<=5)));if(candidates.length===1)match=candidates[0];}
  if(match){used.add(match.key);match.associated=raw;linked++;continue}
  const cat=source.catalog[raw.kind];rows.push({...raw,key:'open:'+raw.id,markId:'atlas-next-open-'+raw.id,origin:'open',track:cat.track,completion:cat.completion,kindName:cat.name,color:cat.color,photos:raw.photo?[{url:raw.photo,source:source.repo}]:[],source:source.source+'l/'+raw.id+'/'});
 }
 return {rows,linked};
}
function nearestRoute(rows,start,limit=150){const pool=rows.filter(r=>(Number.isFinite(r.x)&&Number.isFinite(r.y))).slice(),out=[];let current=start;while(pool.length&&out.length<limit){let best=0,bestD=Infinity;for(let i=0;i<pool.length;i++){const dx=pool[i].x-current.x,dy=pool[i].y-current.y,d=dx*dx+dy*dy;if(d<bestD||(d===bestD&&pool[i].key<pool[best].key)){best=i;bestD=d}}current=pool.splice(best,1)[0];out.push(current)}return out}
function cluster(items,size,selected){const singled=[],cells=new Map();for(const p of items){if(p.key===selected||p.routeNumber){singled.push({sx:p.sx,sy:p.sy,points:[p]});continue}const k=Math.floor(p.sx/size)+'|'+Math.floor(p.sy/size);let g=cells.get(k);if(!g){g={sx:0,sy:0,points:[]};cells.set(k,g)}g.sx+=p.sx;g.sy+=p.sy;g.points.push(p)}return [...singled,...[...cells.values()].map(g=>({...g,sx:g.sx/g.points.length,sy:g.sy/g.points.length}))]}
const api={normalize,matches,merge,distance,nearestRoute,cluster};root.VRAtlasNextCore=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
