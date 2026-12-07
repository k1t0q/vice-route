/* VICE ROUTE viewport: local Leaflet layers, stable camera on selection. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function zoomAt(c,w,h,p,f){const scale=clamp(c.scale*f,.15,6);return {scale,x:c.x+(p.x-w/2)*(1/c.scale-1/scale),y:c.y+(p.y-h/2)*(1/c.scale-1/scale)}}
function clusters(points,scale,selected,cell=48){const groups=[],single=[];for(const p of points){if(p.key===selected){single.push([p]);continue}let best=null,distance=cell;for(const g of groups){const d=Math.hypot((p.x-g.x)*scale,(p.y-g.y)*scale);if(d<distance){distance=d;best=g}}if(best){best.points.push(p);best.x=best.points.reduce((n,p)=>n+p.x,0)/best.points.length;best.y=best.points.reduce((n,p)=>n+p.y,0)/best.points.length}else groups.push({points:[p],x:p.x,y:p.y})}let merged=true;while(merged){merged=false;outer:for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++)if(Math.hypot((groups[i].x-groups[j].x)*scale,(groups[i].y-groups[j].y)*scale)<cell){groups[i].points.push(...groups[j].points);groups[i].x=groups[i].points.reduce((n,p)=>n+p.x,0)/groups[i].points.length;groups[i].y=groups[i].points.reduce((n,p)=>n+p.y,0)/groups[i].points.length;groups.splice(j,1);merged=true;break outer}}return [...single,...groups.map(g=>g.points)]}
function labelLayout(points,w,h){const used=[],out=[];for(const p of points){const width=Math.min(220,p.width||160),height=28;for(const side of [1,-1]){const x=side===1?p.x+22:p.x-width-22,y=p.y-14;const box={x,y,w:width,h:height};if(x<8||y<8||x+width>w-70||y+height>h-65)continue;if(used.some(b=>x<b.x+b.w+10&&x+width+10>b.x&&y<b.y+b.h+6&&y+height+6>b.y))continue;used.push(box);out.push({key:p.key,side});break}if(out.length>=12)break}return out}
function tileAddress(coords){const z=5+clamp(coords.z,0,2);return{z,x:coords.x,y:coords.y,key:z+'/'+coords.x+'/'+coords.y}}
function create(opts){
 const L=root.L,el=opts.viewport,pins=opts.pins,abort=new AbortController(),signal=abort.signal;
 const camera=opts.camera||{x:1735,y:1923,scale:Math.max(el.clientWidth/2300,el.clientHeight/2800)};
 opts.plane.hidden=true;el.querySelector('.atlas-markers').hidden=true;
 const map=L.map(el,{crs:L.CRS.Simple,zoomControl:false,attributionControl:false,minZoom:-2.7,maxZoom:3,zoomSnap:0,zoomDelta:.5,inertia:true,inertiaDeceleration:2600,inertiaMaxSpeed:1500,easeLinearity:.25,zoomAnimation:true,fadeAnimation:false,markerZoomAnimation:true,bounceAtZoomLimits:false,tapTolerance:12,maxBounds:[[-4600,-500],[500,4600]],maxBoundsViscosity:.85});
 const transparent='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==';
 // HD mosaics are served locally; no external tile dependency at high zoom.
 const tileLayer=L.GridLayer.extend({createTile(coords,done){const img=document.createElement('img'),address=tileAddress(coords);img.alt='';img.decoding='async';img.dataset.detailLevel=String(this.options.hd?7:address.z);const local=this.options.hd?opts.hdTile?.(address.key):opts.tile(address.key);img.onload=()=>done(null,img);img.onerror=()=>{img.onerror=null;img.dataset.fallback='true';img.src=transparent};img.src=local||transparent;return img}});
 // The overview belongs below raster tiles, not in Leaflet's overlay pane above them.
 L.imageOverlay('assets/map/overview.webp',[[-4096,0],[0,4096]],{interactive:false,pane:'tilePane',zIndex:0}).addTo(map);
 new tileLayer({tileSize:128,zIndex:1,noWrap:true,minZoom:-2.7,maxZoom:3,minNativeZoom:0,maxNativeZoom:0,updateWhenIdle:false,updateInterval:120,keepBuffer:2,bounds:[[-4096,0],[0,4096]]}).addTo(map);
 new tileLayer({tileSize:128,zIndex:2,hd:true,noWrap:true,minZoom:.5,maxZoom:3,minNativeZoom:0,maxNativeZoom:0,updateWhenIdle:true,keepBuffer:0,bounds:[[-4096,0],[0,4096]]}).addTo(map);
 const markers=new Map(),areas=L.layerGroup().addTo(map),groupsByLevel=new Map();let selected=opts.selected,dead=false,level,groupTimer=0,updateFrame=0,zooming=false;
 const ll=p=>L.latLng(-p.y,p.x),membersByKey=new Map();
 const click=(e,fn)=>{L.DomEvent.stop(e);fn()};
 for(const p of pins){
  p.el.hidden=false;p.el.style.cssText='';const count=document.createElement('span');count.className='atlas-count';count.hidden=true;p.el.append(count);
  const marker=L.marker(ll(p),{icon:L.divIcon({className:'atlas-leaflet-pin',html:p.el,iconSize:[24,24],iconAnchor:[12,12]}),keyboard:false,autoPanOnFocus:false,bubblingMouseEvents:false});
  p.el.addEventListener('click',e=>click(e,()=>{const members=membersByKey.get(p.key)||[p];if(members.length>1&&opts.onCluster)opts.onCluster(members.map(q=>q.key));else opts.onOpen(p.key)}),{signal});
  markers.set(p.key,{marker,p,count,name:p.el.getAttribute('aria-label'),shown:true,x:p.x,y:p.y,size:1});marker.addTo(map);
  if(p.areaRadius)L.circle(ll(p),{radius:p.areaRadius,color:'#75d8c0',weight:2,dashArray:'6 5',fillOpacity:.08,interactive:false}).addTo(areas);
 }
 function current(){const center=map.getCenter();return{x:center.lng,y:-center.lat,scale:2**map.getZoom()}}
 // Cache whole-map groups at integer zoom levels. Panning never changes a group.
 function grouping(z){if(!groupsByLevel.has(z)){const buckets=new Map(),cell=48/(2**z);for(const p of pins){const key=Math.floor(p.x/cell)+':'+Math.floor(p.y/cell);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p)}groupsByLevel.set(z,[...buckets.values()])}return groupsByLevel.get(z)}
 function regroup(force=false){
  if(dead||zooming)return;const z=map.getZoom();let next=level;
  if(next===undefined)next=Math.round(z);else if(z>level+.7||z<level-.7)next=Math.round(z);
  if(!force&&next===level)return;level=next;membersByKey.clear();
  const groups=[];for(const members of grouping(level)){const rest=members.filter(p=>p.key!==selected);if(rest.length)groups.push(rest)}const chosen=pins.find(p=>p.key===selected);if(chosen)groups.push([chosen]);
  const shown=new Set();for(const members of groups){const p=members[0],entry=markers.get(p.key),n=members.length;shown.add(p.key);membersByKey.set(p.key,members);
   const x=members.reduce((v,q)=>v+q.x,0)/n,y=members.reduce((v,q)=>v+q.y,0)/n;
   if(entry.x!==x||entry.y!==y){entry.marker.setLatLng([-y,x]);entry.x=x;entry.y=y}
   if(entry.size!==n){entry.p.el.classList.toggle('is-count',n>1);entry.count.hidden=n===1;entry.count.textContent=n>1?String(n):'';entry.p.el.setAttribute('aria-label',n>1?n+' мест рядом — выбрать место':entry.name);entry.size=n}
   if(!entry.shown){entry.marker.getElement().style.display='';entry.shown=true}
   entry.marker.setZIndexOffset(p.key===selected?1000:0);
  }
  for(const [key,entry] of markers)if(entry.shown&&!shown.has(key)){entry.marker.getElement().style.display='none';entry.shown=false}
 }
 function update(){if(dead)return;el.classList.remove('is-moving');opts.onCamera?.(current())}
 function settle(){if(!updateFrame)updateFrame=requestAnimationFrame(()=>{updateFrame=0;update()});clearTimeout(groupTimer);groupTimer=setTimeout(()=>regroup(),120)}
 map.on('movestart',()=>{clearTimeout(groupTimer);el.classList.add('is-moving')});map.on('zoomstart',()=>{zooming=true;clearTimeout(groupTimer)});map.on('zoomend',()=>{zooming=false;settle()});map.on('moveend',settle);
 map.setView([-camera.y,camera.x],Math.log2(camera.scale),{animate:false});regroup(true);update();
 const resize=new ResizeObserver(()=>map.invalidateSize({pan:false,debounceMoveend:true}));resize.observe(el);
 return{select(key){selected=key;regroup(true);update()},zoom:f=>map.setZoom(clamp(map.getZoom()+Math.log2(f),-2.7,3),{animate:true}),home(){map.setView([-1923,1735],Math.log2(Math.max(el.clientWidth/2300,el.clientHeight/2800)),{animate:false})},fly(target){map.setView([-target.y,target.x],Math.log2(clamp(target.scale,.15,8)),{animate:false})},camera:current,refresh(){regroup();update()},destroy(){dead=true;cancelAnimationFrame(updateFrame);clearTimeout(groupTimer);resize.disconnect();abort.abort();map.off();map.remove()}};
}
root.ViceAtlas={create,zoomAt,clusters,labelLayout,tileAddress};
})(window);
