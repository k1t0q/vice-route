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
 const sourceVersion=opts.tileVersion||'day-bb19216b1685';
 const tileLayer=L.GridLayer.extend({createTile(coords,done){const img=document.createElement('img'),address=tileAddress(coords);img.alt='';img.decoding='async';img.dataset.detailLevel=String(address.z);const local=opts.tile(address.key);img.onload=()=>done(null,img);img.onerror=()=>{img.onerror=null;img.dataset.fallback='true';img.src=transparent};img.src=local||(address.z===5?transparent:`https://assets.gta6gps.com/tiles/${sourceVersion}/${address.key}.webp`);return img}});
 // The overview belongs below raster tiles, not in Leaflet's overlay pane above them.
 L.imageOverlay('assets/map/overview.webp',[[-4096,0],[0,4096]],{interactive:false,pane:'tilePane',zIndex:0}).addTo(map);
 new tileLayer({tileSize:128,zIndex:1,noWrap:true,minZoom:-2.7,maxZoom:3,minNativeZoom:0,maxNativeZoom:0,updateWhenIdle:true,keepBuffer:2,bounds:[[-4096,0],[0,4096]]}).addTo(map);
 new tileLayer({tileSize:128,zIndex:2,noWrap:true,minZoom:.5,maxZoom:3,minNativeZoom:1,maxNativeZoom:2,updateWhenIdle:true,keepBuffer:2,bounds:[[-4096,0],[0,4096]]}).addTo(map);
 const markers=new Map(),clusterMarkers=new Map(),areas=L.layerGroup().addTo(map);let selected=opts.selected,dead=false;
 const ll=p=>L.latLng(-p.y,p.x);
 const click=(e,fn)=>{L.DomEvent.stop(e);fn()};
 for(const p of pins){p.el.hidden=false;p.el.style.cssText='';const icon=L.divIcon({className:'atlas-leaflet-pin',html:p.el,iconSize:[40,40],iconAnchor:[20,20]});const marker=L.marker(ll(p),{icon,keyboard:false,autoPanOnFocus:false,bubblingMouseEvents:false});p.el.addEventListener('click',e=>click(e,()=>opts.onOpen(p.key)),{signal});markers.set(p.key,marker);if(p.areaRadius)L.circle(ll(p),{radius:p.areaRadius,color:'#75d8c0',weight:2,dashArray:'6 5',fillOpacity:.08,interactive:false}).addTo(areas)}
 function current(){const center=map.getCenter();return{x:center.lng,y:-center.lat,scale:2**map.getZoom()}}
 function update(){if(dead)return;const camera=current(),visible=map.getBounds().pad(.3),candidates=pins.filter(p=>visible.contains(ll(p)));
  // Anchor buckets to the map, so a pan never reshuffles the same nearby places.
  const buckets=new Map(),singles=[],cell=camera.scale<1.6?48:38;
  for(const p of candidates){if(p.key===selected){singles.push([p]);continue}const key=Math.floor(p.x*camera.scale/cell)+':'+Math.floor(p.y*camera.scale/cell);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p)}
  const labels=[],nextMarkers=new Set(),nextClusters=new Set();
  // Reuse live layers. Add replacements before removing only obsolete layers.
  for(const members of [...singles,...buckets.values()]){if(members.length===1){const p=members[0],marker=markers.get(p.key);nextMarkers.add(p.key);marker.setZIndexOffset(p.key===selected?1000:0);if(!map.hasLayer(marker))marker.addTo(map);if(camera.scale>=1.8||p.key===selected){const point=map.latLngToContainerPoint(ll(p));labels.push({key:p.key,x:point.x,y:point.y,width:p.width})}}else{
   const key=members.map(p=>p.key).sort().join('|');nextClusters.add(key);
   if(!clusterMarkers.has(key)){const point={x:members.reduce((n,p)=>n+p.x,0)/members.length,y:members.reduce((n,p)=>n+p.y,0)/members.length},button=document.createElement('button');button.type='button';button.className='atlas-cluster';button.textContent=String(members.length);button.setAttribute('aria-label',members.length+' мест рядом — выбрать место');button.addEventListener('click',e=>click(e,()=>opts.onCluster?.(members.map(p=>p.key))));const marker=L.marker(ll(point),{icon:L.divIcon({className:'atlas-leaflet-cluster',html:button,iconSize:[44,44],iconAnchor:[22,22]}),keyboard:false,autoPanOnFocus:false,bubblingMouseEvents:false});clusterMarkers.set(key,marker);marker.addTo(map)}
  }}
  for(const [key,marker] of markers)if(!nextMarkers.has(key)&&map.hasLayer(marker))map.removeLayer(marker);
  for(const [key,marker] of clusterMarkers)if(!nextClusters.has(key)){map.removeLayer(marker);clusterMarkers.delete(key)}
  labels.sort((a,b)=>(b.key===selected)-(a.key===selected));const layout=new Map(labelLayout(labels,el.clientWidth,el.clientHeight).map(l=>[l.key,l]));for(const p of pins){const l=layout.get(p.key);p.el.classList.toggle('label-visible',!!l);p.el.classList.toggle('label-left',l?.side===-1)}el.classList.remove('is-moving');opts.onCamera?.(camera);
 }
 map.on('movestart zoomstart',()=>el.classList.add('is-moving'));map.on('moveend zoomend',update);map.setView([-camera.y,camera.x],Math.log2(camera.scale),{animate:false});update();
 const resize=new ResizeObserver(()=>map.invalidateSize({pan:false,debounceMoveend:true}));resize.observe(el);
 return{select(key){selected=key;update()},zoom:f=>map.setZoom(clamp(map.getZoom()+Math.log2(f),-2.7,3),{animate:true}),home(){map.setView([-1923,1735],Math.log2(Math.max(el.clientWidth/2300,el.clientHeight/2800)),{animate:false})},fly(target){map.setView([-target.y,target.x],Math.log2(clamp(target.scale,.15,8)),{animate:false})},camera:current,refresh:update,destroy(){dead=true;resize.disconnect();abort.abort();map.off();map.remove()}};
}
root.ViceAtlas={create,zoomAt,clusters,labelLayout,tileAddress};
})(window);
