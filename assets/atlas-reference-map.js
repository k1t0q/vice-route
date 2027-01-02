/* Native Reference markers over the original classic map engine. */
(function(root){'use strict';
const A=()=>root.VRAtlasNextCore;
const B=root.VRAtlasNextBridge;
const categories={vehicle:'car',weapon:'weapon',watch:'watch',gang:'hideout',safe:'robberySafe',bank:'robbery',smash:'jewelry',payday:'payday',store:'robbery',fence:'pawn',card:'cards',shop:'clothing',clothing:'unique-clothing',race:'race',drone:'race-challenge',range:'weaponshop',arcade:'collectible',map:'map',house:'find',safehouse:'find',loot:'container',scoop:'container',package:'container',treasure:'collectible',doubloon:'collectible',meteorite:'collectible',flamingo:'collectible',waink:'waink',magazine:'publications',bookswap:'bookSwap',meditation:'meditation',underwater:'boat',playlist:'publications',hoop:'stat',bret:'weapon',stunt:'race-challenge',bridge:'air',knife:'air',basejump:'air',fishing:'boat',hunting:'find',event:'secret',easteregg:'easter',skull:'easter',towatm:'robberySafe',weaponshop:'weaponshop',food:'shop',hotel:'find',transport:'map',civic:'find',leisure:'collectible',nature:'find',building:'find',kittylab:'secret',bottle:'collectible',mural:'waink',streetart:'waink',other:'find',mission:'map'};
function iconType(k,row){const o=row?.raw||row||{},label=[row?.type,row?.kindName,o.catalogGroup,o.cat,o.type,o.nameEn,row?.en].filter(Boolean).join(' ');if(k==='gang'&&o.group)return B.gangIcon(o.group);if(k==='vehicle'){if(o.wymanStage||/Уайман|Wyman/i.test(label))return'wyman';if(o.randyStage||o.randyMissionId||/Рэнди|Randy/i.test(label))return'randy';if(/вертол[её]т|helicopter|Maverick|Volatus|Sea Sparrow|Supervolito|Buzzard/i.test(label))return'helipad';if(/Воздушный транспорт|самол[её]т|plane|aircraft/i.test(label))return'air';if(/Водный транспорт|лодк|катер|boat|yacht/i.test(label))return'boat';if(/Мотоцикл|motorcycle/i.test(label))return'motorcycle';if(/Велосипед|bicycle|BMX/i.test(label))return'bike'}if(k==='weapon'&&o.weaponShop||k==='shop'&&/Ammu-Nation|оружейный/i.test(label))return'weaponshop';if(k==='shop'){if(/Тату|tattoo/i.test(label))return'tattoo';if(/Парикмахер|Салон красоты|haircut|barber/i.test(label))return'hair'}if(k==='race'&&/испытани|challenge/i.test(label))return'race-challenge';if(k==='other'&&/Wyman/i.test(label))return'wyman';return categories[k]||(B.iconSource(k)?k:'find')}
const cleanMarkup=s=>String(s||'').replace(/class="[^"]*"/g,'');
function icon(k,row){if(k==='found')return cleanMarkup(B.controlIcon('found'));if(k==='mission')return cleanMarkup(B.navIcon('missions'));const type=iconType(k,row),src=B.iconSource(type);if(src)return '<img class="vn-original-icon" src="'+src+'" alt="" aria-hidden="true" draggable="false">';return cleanMarkup(B.atlasIcon(type))}
// Only the approximate location symbols are replaced. The old icon() remains
// the source for every category heading, navigation symbol and supplied icon.
const markerKinds={shop:'shop',food:'food',transport:'public-transport',civic:'civic',building:'building',hotel:'hotel',nature:'nature',leisure:'leisure',arcade:'arcade',hoop:'basketball',drone:'drone-race',stunt:'stunt-jump',bridge:'under-the-bridge',knife:'knife-flight',basejump:'base-jump',hunting:'hunting',fishing:'fishing',event:'random-event',loot:'yellow-loot-box',scoop:'scoop-container',package:'hidden-package',treasure:'treasure',doubloon:'doubloon',meteorite:'meteorite',flamingo:'flamingo',underwater:'underwater',playlist:'playlist',bret:'target-deck',bottle:'message-bottle',mural:'mural',streetart:'ahol-street-art',kittylab:'kitty-litter-lab',store:'store',fence:'fence',towatm:'towable-atm',safehouse:'safehouse',range:'shooting-range',magazine:'magazine',other:'other'};
const subtypePins={
 shop:{atm:'atm','ev-charger':'ev-charger','gas-station':'gas-station',electronics:'electronics','phone-store':'electronics',footwear:'footwear','vehicle-mod-shop':'mod-shop','vehicle-rental':'vehicle-rental','car-wash':'car-wash'},
 food:{'street-food':'street-food',bar:'bar','cafe-takeout':'food','food-and-drink':'food',nightclub:'nightclub'},
 transport:{'bus-stop':'bus-stop','public-transport':'public-transport','parking-garage':'parking',marina:'marina'},
 civic:{'police-station':'police-station','fire-station':'fire-station',hospital:'hospital'},
 leisure:{gym:'gym',golf:'golf',cinema:'cinema'},
 arcade:{arcade:'arcade',pool:'pool','mini-golf':'mini-golf'},
 building:{landmark:'landmark','city-town':'building',safehouse:'safehouse','waink-curiosity':'landmark'},
 store:{'convenience-store':'rob-store','liquor-store':'rob-liquor'},
 fence:{fence:'fence','pay-n-spray':'pay-n-spray'},
 safehouse:{garage:'garage',safehouse:'safehouse'},
 other:{'vice-city-portal':'portal','side-mission':'side-mission','animal-spawn':'hunting','car-dealership':'dealership','car-meet':'car-meet',shipwreck:'underwater','armor-spawn':'armor',strangers:'random-event'}
};
function markerSource(k,row,layer){
 const kind=String(k||''),type=iconType(kind,row),raw=row?.raw||{},label=[row?.type,row?.kindName,raw.catalogGroup,raw.cat,raw.type,row?.name].filter(Boolean).join(' '),source=row?.associated?.id||(row?.origin==='open'?row.id:'')||'',prefix=source.replace(/-\d+$/,'');
 // The user's actual vehicle art is retained; only generic spawns/requests get
 // their own distinct source symbols, not named vehicles, aircraft or bikes.
 if(kind==='vehicle'){
  if(layer==='requests')return 'assets/reference-icons/vehicle-request.webp';
  if(layer==='spawns')return 'assets/reference-icons/vehicle-spawn.webp';
  if(type!=='car')return null;
  if(prefix==='vehicle-request'||prefix==='vehicle-spawn')return 'assets/reference-icons/'+prefix+'.webp';
  return null;
 }
 if(kind==='shop'){
  if(['weaponshop','tattoo','hair'].includes(type)||['clothing','ammu-nation','haircut','tattoo'].includes(prefix)||row&&/магазин одежды|clothing/i.test(label))return null;
 }
 if(kind==='transport'&&(prefix==='helipad'||row&&/вертол[её]тная площадка/i.test(label)))return B.iconSource('helipad'); // original helipad art, not a new symbol
 if(kind==='other'){if(type==='wyman'||prefix==='wyman-car')return B.iconSource('wyman');if(prefix==='waink-noflusher')return B.iconSource('waink');if(['clothing-souvenir','clothing-sportswear'].includes(prefix))return B.iconSource('unique-clothing')}
 if(kind==='magazine'&&(prefix==='book-swap'||['bookswap','reading'].includes(raw.explorationSub)||row&&/^Книга[: ]/i.test(row.name||'')))return null;
 if(kind==='leisure'&&prefix==='golf'&&/мини-гольф|mini.golf/i.test(label))return 'assets/reference-icons/mini-golf.webp';
 if(kind==='mission'&&row)return 'assets/reference-icons/side-mission.webp';
 const variant=subtypePins[kind]?.[prefix]||markerKinds[kind];
 return variant?'assets/reference-icons/'+variant+'.webp':null;
}
const markerAtlas={url:'assets/reference-icons/sprite.webp',names:["ahol-street-art","arcade","armor","atm","bar","base-jump","basketball","building","bus-stop","car-meet","car-wash","cinema","civic","convenience-store","dealership","doubloon","drone-race","electronics","ev-charger","fence","fire-station","fishing","flamingo","food","footwear","garage","gas-station","golf","gym","hidden-package","hospital","hotel","hunting","kitty-litter-lab","knife-flight","landmark","leisure","liquor-store","magazine","marina","message-bottle","meteorite","mini-golf","mod-shop","mural","nature","nightclub","other","parking","pay-n-spray","playlist","police-station","pool","portal","public-transport","random-event","rob-liquor","rob-store","safehouse","scoop-container","shooting-range","shop","side-mission","store","street-food","stunt-jump","target-deck","towable-atm","treasure","under-the-bridge","underwater","vehicle-rental","vehicle-request","vehicle-spawn","yellow-loot-box"],columns:8,size:64};
function markerIcon(k,row,layer){const src=markerSource(k,row,layer);return src?'<img class="vn-original-icon vn-reference-marker-art" src="'+src+'" alt="" aria-hidden="true" draggable="false">':icon(k,row)}

// Reference uses the real classic map renderer and its native symbols. There is
// no separate raster canvas to keep in sync with camera movement.
function create(host,callbacks,prefs={}){
 const div=host.querySelector('.vn-leaflet');host.querySelector('canvas')?.remove();
 div.classList.remove('vn-leaflet');div.classList.add('atlas-viewport','vn-native-map');div.innerHTML='<div class="atlas-plane" hidden></div><div class="atlas-markers" hidden></div>';
 const world=r=>({x:(r.x+16384)/8,y:(16384-r.y)/8}),fromWorld=c=>({x:c.x*8-16384,y:16384-c.y*8});
 const tileKeys=new Set(root.VICE_ATLAS_DATA.tiles),hdKeys=new Set(root.VICE_ATLAS_DATA.hdTiles);
 const size=()=>({w:div.clientWidth,h:div.clientHeight});
 let camera=Array.isArray(prefs.center)&&prefs.center.length===2&&Number.isFinite(prefs.zoom)?{x:prefs.center[1],y:-prefs.center[0],scale:2**prefs.zoom}:root.ViceAtlas.homeCamera(div.clientWidth,div.clientHeight);
 let controller,rows=[],route=[],selected=null,mode=prefs.mode==='aerial'?'aerial':'day',groups=[],pins=[],byKey=new Map(),scale=0,dirty=true,frame=0,dead=false,paused=false,visible=0,lastSignature='';
 const nativeTiles=new Set(),satelliteTiles=new Set();host.dataset.mapMode=mode;
 const marker=(p,number,found=callbacks.done(p))=>{const b=document.createElement('button');const src=markerSource(p.kind,p),t=src?.startsWith('assets/map-icons/')?src.split('/').pop().replace(/\.webp$/,''):iconType(p.kind,p);b.className='atlas-pin '+t+(found?' is-found':'');b.setAttribute('aria-label',p.name);b.innerHTML='<span class="atlas-pin-icon">'+markerIcon(p.kind,p).replace('vn-original-icon','atlas-pin-image')+'</span>'+(number?'<span class="route-pin-number">'+number+'</span>':'');return b};
 const clusterMarker=(n,found=false)=>{const b=document.createElement('button');b.className='atlas-pin vn-native-cluster'+(found?' is-found':'');b.setAttribute('aria-label',n+' мест');b.innerHTML='<span class="vn-native-cluster-count">'+n+'</span>';return b};
 function photoFor(p){return [p.mapPhoto,...(p.photos||[])].filter(Boolean).find(x=>x.url&&x.scope!=='example')?.url}
 function previewPhoto(p){return (p.photos||[]).find(x=>x.url?.startsWith('assets/')&&x.scope!=='example'&&x.scope!=='model')?.url||photoFor(p)}
 function previewElement(pin,ready){const p=pin.row,url=pin.refPhoto;if(!p||!url)return null;const el=document.createElement('span');el.className='vn-native-preview'+(pin.refFound?' is-found':'');el.setAttribute('aria-label',p.name);const img=document.createElement('img');img.className='vn-native-preview-photo';img.alt='';img.decoding='async';const badge=document.createElement('span');badge.className='vn-native-preview-badge';badge.innerHTML=markerIcon(p.kind,p);el.append(img,badge);img.onload=()=>{el.classList.add('is-ready');ready?.(true)};img.onerror=()=>{el.classList.remove('is-ready');ready?.(false)};img.src=url;return el}
 function selectedElement(pin){const p=pin.row;if(!p)return null;const el=document.createElement('div');el.className='vn-native-selected'+(pin.refFound?' is-found':'');const url=photoFor(p);if(url){const img=document.createElement('img');img.alt='';img.src=url;img.onerror=()=>{img.remove();el.classList.add('vn-native-no-photo')};el.append(img)}else el.classList.add('vn-native-no-photo');const label=document.createElement('span');label.textContent=p.name;el.append(label);el.setAttribute('role','button');el.setAttribute('aria-label',p.name);el.addEventListener('click',e=>{e.stopPropagation();callbacks.onOpen(p)});return el}
 function clusterKey(points){let hash=2166136261;for(const k of points.map(p=>p.key).sort().join('|')){hash^=k.charCodeAt(0);hash=Math.imul(hash,16777619)}return 'cluster:'+points.length+':'+(hash>>>0).toString(36)}
 function mergeOverlaps(gs){const cell=44,grid=new Map(),fixed=[],kept=new Set(),key=g=>Math.floor(g.sx/cell)+'|'+Math.floor(g.sy/cell),radius=g=>g.points.length>1?17:12;function add(g){const k=key(g);if(!grid.has(k))grid.set(k,new Set());grid.get(k).add(g);kept.add(g)}function remove(g){grid.get(key(g))?.delete(g);kept.delete(g)}
 for(let g of gs.sort((a,b)=>a.sx-b.sx||a.sy-b.sy)){if(g.points.some(p=>p.key===selected||p.routeNumber)){fixed.push(g);continue}let near;do{near=null;const x=Math.floor(g.sx/cell),y=Math.floor(g.sy/cell);for(let dx=-1;dx<=1&&!near;dx++)for(let dy=-1;dy<=1&&!near;dy++)for(const p of grid.get((x+dx)+'|'+(y+dy))||[]){if(Math.hypot(g.sx-p.sx,g.sy-p.sy)<radius(g)+radius(p)+3){near=p;break}}if(near){remove(near);const n=g.points.length,m=near.points.length;g={sx:(g.sx*n+near.sx*m)/(n+m),sy:(g.sy*n+near.sy*m)/(n+m),points:g.points.concat(near.points)}}}while(near);add(g)}return [...kept,...fixed]}
 function makeGroups(){
  const routeKeys=new Map(route.map((r,i)=>[r.key,i+1])),z=Math.log2(Math.max(.15,camera.scale));
  const points=rows.filter(r=>Number.isFinite(r.x)&&Number.isFinite(r.y)).map(r=>{const p=world(r);return {...r,sx:p.x*camera.scale,sy:p.y*camera.scale,routeNumber:routeKeys.get(r.key)}});
  groups=mergeOverlaps(A().cluster(points,z<-2?68:z<.4?44:z<1.6?34:28,selected));scale=camera.scale;byKey=new Map();pins=groups.map(g=>{const r=g.points[0],n=g.points.length,number=r.routeNumber,key=n===1?r.key:clusterKey(g.points),found=g.points.every(callbacks.done);const p={key,x:g.sx/scale,y:g.sy/scale,name:n===1?r.name:n+' мест',el:n===1?marker(r,number,found):clusterMarker(n,found),refFound:found,routeNumber:n===1?number:0,row:n===1?r:null,refArtKey:n===1?((src=>src?.startsWith('assets/reference-icons/')?'ref-art-'+src.split('/').pop().replace(/\.webp$/,''):null)(markerSource(r.kind,r))):null,refClusterCount:n>1?n:0};byKey.set(key,g.points);return p});
 }
 function projection(p,c=camera){const {w,h}=size();return{x:(p.x-c.x)*c.scale+w/2,y:(p.y-c.y)*c.scale+h/2}}
 function visibleHits(){const {w,h}=size();return pins.map(p=>{const pos=projection(p);return{x:pos.x,y:pos.y,keys:(byKey.get(p.key)||[]).map(r=>r.key)}}).filter(hh=>hh.x>=-45&&hh.y>=-45&&hh.x<=w+45&&hh.y<=h+45)}
 // Only individual, sufficiently spaced points receive photos. Dense areas retain
 // their existing symbols/clusters. Native map markers preserve the true anchor.
 let photoSignature='';
 function choosePhotos(){const {w,h}=size(),positions=pins.map(p=>({p,...projection(p)})).filter(a=>a.x>=-65&&a.x<=w+65&&a.y>=-20&&a.y<=h+65),chosen=[];
  for(const a of positions){const p=a.p;if(!p.row||p.key===selected||p.routeNumber||!previewPhoto(p.row))continue;
   if(positions.some(b=>b!==a&&Math.abs(a.x-b.x)<32&&b.y<a.y+9&&b.y>a.y-53))continue;
   if(chosen.some(b=>Math.abs(a.x-b.x)<62&&Math.abs(a.y-b.y)<53))continue;
   chosen.push(a);if(chosen.length>=24)break}
  const keys=new Set(chosen.map(a=>a.p.key));let signature=chosen.map(a=>a.p.key).sort().join('|');for(const p of pins)p.refPhoto=keys.has(p.key)?previewPhoto(p.row):null;const changed=signature!==photoSignature;photoSignature=signature;return changed}
 function refreshVisible(){const n=visibleHits().reduce((s,h)=>s+h.keys.length,0);if(n!==visible){visible=n;callbacks.onVisible?.(n)}}
 function flush(){frame=0;if(dead||!controller||paused||!dirty)return;dirty=false;makeGroups();choosePhotos();controller.setPins(pins,selected);refreshVisible()}
 function request(){dirty=true;if(!frame&&!paused)frame=requestAnimationFrame(flush)}
 function cameraDone(c){if(dead||!c)return;camera=c;if(Math.abs(Math.log2(c.scale/(scale||c.scale)))>.018)request();else{if(!paused&&choosePhotos())controller?.setPins(pins,selected);refreshVisible()}callbacks.onCamera?.([-c.y,c.x],Math.log2(c.scale))}
 const clickKeys=keys=>{const rs=[...new Map(keys.flatMap(k=>byKey.get(k)||[]).map(r=>[r.key,r])).values()];if(rs.length>1)callbacks.onCluster(rs);else if(rs.length===1)callbacks.onOpen(rs[0]);else callbacks.onBlank?.()};
 controller=root.ViceAtlas.create({viewport:div,plane:div.querySelector('.atlas-plane'),camera,mapStyle:mode==='aerial'?'aerial':'normal',dark:false,pins:[],selected:null,
  icon:k=>B.atlasIcon(k),tile:key=>tileKeys.has(key)?'assets/map/'+key.replaceAll('/','-')+'.webp':null,hdTile:key=>hdKeys.has(key)?'assets/map-hd/'+key.replaceAll('/','-')+'.webp':null,
  referenceSelectedElement:selectedElement,referencePhotoElement:previewElement,referenceMarkerAtlas:markerAtlas,onCamera:cameraDone,onCameraFrame:c=>{camera=c},onOpen:key=>clickKeys([key]),onCluster:clickKeys,onBlank:()=>callbacks.onBlank?.(),
  onNativeTile:(z,x,y)=>{if(z>=6)nativeTiles.add(z+'/'+x+'/'+y)},onSatelliteTile:path=>satelliteTiles.add(path)});
 const ro=new ResizeObserver(()=>{controller?.refresh();refreshVisible()});ro.observe(div);
 function focus(r,{mapOnly=false}={}){if(!Number.isFinite(r?.x)||!Number.isFinite(r?.y))return;const {w,h}=size(),p=world(r),mobile=matchMedia('(max-width:760px)').matches,panel=host.parentElement.querySelector('.vn-sheet:not([hidden])');let x=w/2,y=h*.46;if(!mapOnly&&panel){if(mobile)y=Math.max(110,(h-Math.min(h*.52,520))*.47);else{x=Math.max(w/2,(panel.getBoundingClientRect().right-host.getBoundingClientRect().left+w)/2);y=h/2}}const targetScale=mapOnly?5.46:Math.max(camera.scale,5.46);controller.fly({x:p.x-(x-w/2)/targetScale,y:p.y-(y-h/2)/targetScale,scale:targetScale},true)}
 return{setPaused(v){const next=!!v;if(next===paused)return;paused=next;if(!paused&&dirty)request()},setRows(v){const signature=v.map(r=>callbacks.done(r)?'1':'0').join('');if(signature===lastSignature&&v.length===rows.length&&v.every((r,i)=>r===rows[i]))return;lastSignature=signature;rows=v;request()},select(key){if(selected===key)return;selected=key;request()},route(v){route=v;request()},current:()=>fromWorld(camera),focus,fit(){controller.home()},zoom(delta){controller.zoom(2**delta)},setMode(value){if(value===mode)return;mode=value;controller.setMapStyle(mode==='aerial'?'aerial':'normal');host.dataset.mapMode=value},destroy(){dead=true;ro.disconnect();if(frame)cancelAnimationFrame(frame);controller.destroy()},inspect(){const state=controller.inspect?.()||{};return {...state,paused,visible:visibleHits().length,zoom:Math.log2(camera.scale),clusterZoom:Math.log2(scale||camera.scale),drawZoom:Math.log2(camera.scale),center:fromWorld(camera),hits:visibleHits(),hdTilesActive:state.hdTilesActive??nativeTiles.size,satelliteTilesActive:state.satelliteTilesActive??satelliteTiles.size,selected,renderer:div.dataset.renderer||state.renderer}}}
}
root.VRAtlasNextMap={create,icon,iconType,markerIcon,markerSource};
})(window);
