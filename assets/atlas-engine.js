/* VICE ROUTE viewport: local Leaflet layers, stable camera on selection. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),maxScale=64;
// Padded island bounds, rather than the off-centre square of ocean around it.
const atlasBounds={left:650,top:650,right:2550,bottom:3254};
function homeCamera(w,h){return{x:(atlasBounds.left+atlasBounds.right)/2,y:(atlasBounds.top+atlasBounds.bottom)/2,scale:clamp(Math.min(w/(atlasBounds.right-atlasBounds.left),h/(atlasBounds.bottom-atlasBounds.top)),.15,maxScale)}}
function constrainCamera(c,w,h){const fit=homeCamera(w,h);c={...c,scale:clamp(c.scale,fit.scale,maxScale)};const hx=w/(2*c.scale),hy=h/(2*c.scale);return{...c,x:2*hx>=atlasBounds.right-atlasBounds.left?fit.x:clamp(c.x,atlasBounds.left+hx,atlasBounds.right-hx),y:2*hy>=atlasBounds.bottom-atlasBounds.top?fit.y:clamp(c.y,atlasBounds.top+hy,atlasBounds.bottom-hy)}}
function zoomAt(c,w,h,p,f){const scale=clamp(c.scale*f,.15,maxScale);return {scale,x:c.x+(p.x-w/2)*(1/c.scale-1/scale),y:c.y+(p.y-h/2)*(1/c.scale-1/scale)}}
function clusters(points,scale,selected,cell=48){const groups=[],single=[];for(const p of points){if(p.key===selected){single.push([p]);continue}let best=null,distance=cell;for(const g of groups){const d=Math.hypot((p.x-g.x)*scale,(p.y-g.y)*scale);if(d<distance){distance=d;best=g}}if(best){best.points.push(p);best.x=best.points.reduce((n,p)=>n+p.x,0)/best.points.length;best.y=best.points.reduce((n,p)=>n+p.y,0)/best.points.length}else groups.push({points:[p],x:p.x,y:p.y})}let merged=true;while(merged){merged=false;outer:for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++)if(Math.hypot((groups[i].x-groups[j].x)*scale,(groups[i].y-groups[j].y)*scale)<cell){groups[i].points.push(...groups[j].points);groups[i].x=groups[i].points.reduce((n,p)=>n+p.x,0)/groups[i].points.length;groups[i].y=groups[i].points.reduce((n,p)=>n+p.y,0)/groups[i].points.length;groups.splice(j,1);merged=true;break outer}}return [...single,...groups.map(g=>g.points)]}
function labelLayout(points,w,h){const used=[],out=[];for(const p of points){const width=Math.min(220,p.width||160),height=28;for(const side of [1,-1]){const x=side===1?p.x+22:p.x-width-22,y=p.y-14;const box={x,y,w:width,h:height};if(x<8||y<8||x+width>w-70||y+height>h-65)continue;if(used.some(b=>x<b.x+b.w+10&&x+width+10>b.x&&y<b.y+b.h+6&&y+height+6>b.y))continue;used.push(box);out.push({key:p.key,side});break}if(out.length>=12)break}return out}
function tileAddress(coords){const z=5+clamp(coords.z,0,2);return{z,x:coords.x,y:coords.y,key:z+'/'+coords.x+'/'+coords.y}}
function create(opts){
 const L=root.L,el=opts.viewport;
 let pins=opts.pins,initialized=false;
 const camera=opts.camera||homeCamera(el.clientWidth,el.clientHeight);
 opts.plane.hidden=true;el.querySelector('.atlas-markers').hidden=true;
 const map=L.map(el,{crs:L.CRS.Simple,zoomControl:false,attributionControl:false,minZoom:Math.log2(homeCamera(el.clientWidth,el.clientHeight).scale),maxZoom:Math.log2(maxScale),zoomSnap:0,zoomDelta:.5,inertia:true,inertiaDeceleration:2600,inertiaMaxSpeed:1500,easeLinearity:.25,zoomAnimation:true,fadeAnimation:false,markerZoomAnimation:true,bounceAtZoomLimits:false,tapTolerance:12,maxBounds:[[-atlasBounds.bottom,atlasBounds.left],[-atlasBounds.top,atlasBounds.right]],maxBoundsViscosity:.85});
 const transparent='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==';
 // HD mosaics are served locally; no external tile dependency at high zoom.
 const tileLayer=L.GridLayer.extend({createTile(coords,done){const img=document.createElement('img'),address=tileAddress(coords);img.alt='';img.decoding='async';img.dataset.detailLevel=String(this.options.hd?7:address.z);const local=this.options.hd?opts.hdTile?.(address.key):opts.tile(address.key);img.onload=()=>done(null,img);img.onerror=()=>{img.onerror=null;img.dataset.fallback='true';img.src=transparent};img.src=local||transparent;return img}});
 // The overview belongs below raster tiles, not in Leaflet's overlay pane above them.
 L.imageOverlay('assets/map/overview.webp',[[-4096,0],[0,4096]],{interactive:false,pane:'tilePane',zIndex:0}).addTo(map);
 new tileLayer({tileSize:128,zIndex:1,noWrap:true,minZoom:-2.7,maxZoom:Math.log2(maxScale),minNativeZoom:0,maxNativeZoom:0,updateWhenIdle:false,updateInterval:120,keepBuffer:2,bounds:[[-4096,0],[0,4096]]}).addTo(map);
 new tileLayer({tileSize:128,zIndex:2,hd:true,noWrap:true,minZoom:.5,maxZoom:Math.log2(maxScale),minNativeZoom:0,maxNativeZoom:0,updateWhenIdle:true,keepBuffer:0,bounds:[[-4096,0],[0,4096]]}).addTo(map);
 const markers=new Map(),areas=L.layerGroup().addTo(map),routeLayer=L.layerGroup().addTo(map);let selected=opts.selected,dead=false;
 const ll=p=>L.latLng(-p.y,p.x);
 const click=(e,fn)=>{L.DomEvent.stop(e);fn()};
 function setPins(next,key=null){
  selected=key;routeLayer.clearLayers();const route=next.filter(p=>p.routeNumber).sort((a,b)=>a.routeNumber-b.routeNumber);if(route.length>1){const points=route.map(ll);L.polyline(points,{color:'#17151c',weight:6,opacity:.8,interactive:false}).addTo(routeLayer);L.polyline(points,{color:'#f3d28b',weight:3,opacity:.95,dashArray:'8 5',interactive:false}).addTo(routeLayer)}const wanted=new Set(next.map(p=>p.key));
  for(const [id,entry] of markers)if(!wanted.has(id)){entry.p.el.removeEventListener('click',entry.onClick);map.removeLayer(entry.marker);if(entry.area)areas.removeLayer(entry.area);markers.delete(id)}
  pins=next.map(p=>{
   if(markers.has(p.key)){const entry=markers.get(p.key);entry.p.el.className=p.el.className;entry.p.routeNumber=p.routeNumber;entry.p.el.innerHTML=p.el.innerHTML;entry.p.el.setAttribute('aria-label',p.el.getAttribute('aria-label'));if(entry.p.el!==p.el)p.el.remove();return entry.p}
   p.el.hidden=false;p.el.style.cssText='';const icon=L.divIcon({className:'atlas-leaflet-pin',html:p.el,iconSize:[24,24],iconAnchor:[12,12]}),marker=L.marker(ll(p),{icon,keyboard:false,autoPanOnFocus:false,bubblingMouseEvents:false});
   const onClick=e=>click(e,()=>{const scale=current().scale,nearby=pins.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)*scale<=12);if(nearby.length>1&&opts.onCluster)opts.onCluster([p.key,...nearby.filter(q=>q.key!==p.key).map(q=>q.key)]);else opts.onOpen(p.key)});
   p.el.addEventListener('click',onClick);const area=p.areaRadius?L.circle(ll(p),{radius:p.areaRadius,color:'#75d8c0',weight:2,dashArray:'6 5',fillOpacity:.08,interactive:false}).addTo(areas):null;markers.set(p.key,{marker,p,onClick,area});marker.addTo(map);return p;
  });if(initialized){applyFocus();update();}
 }
 setPins(pins,selected);
 function current(){const center=map.getCenter();return{x:center.lng,y:-center.lat,scale:2**map.getZoom()}}
 // Keep every filtered place mounted. Panning and zooming only move the same
 // Leaflet nodes; no count bubbles or viewport-dependent regrouping.
 let highlighted;
 function applyFocus(){const p=markers.get(selected)?.p;el.classList.toggle('vr-style-focus',!!p&&['tattoo','hair','shop'].some(c=>p.el.classList.contains(c)));for(const [key,entry] of markers){const active=key===selected,button=entry.p.el;button.classList.toggle('is-selected',active);const existing=button.querySelector(':scope>.vr-selected-marker');if(!active)existing?.remove();else if(!existing){const glyph=button.querySelector('.atlas-pin-icon')||button.querySelector('svg');if(glyph){const marker=document.createElement('span');marker.className='vr-selected-marker';marker.setAttribute('aria-hidden','true');marker.append(glyph.cloneNode(true));button.append(marker)}}entry.marker.setZIndexOffset(active?1000:0)}}
 function update(){if(dead)return;if(highlighted!==selected){applyFocus();highlighted=selected}el.classList.remove('is-moving');opts.onCamera?.(current())}
 map.on('movestart zoomstart',()=>el.classList.add('is-moving'));let updateFrame=0;function scheduleUpdate(){if(!updateFrame)updateFrame=requestAnimationFrame(()=>{updateFrame=0;update()})}map.on('moveend zoomend',scheduleUpdate);map.on('move',()=>opts.onCameraFrame?.(current()));map.setView([-camera.y,camera.x],Math.log2(camera.scale),{animate:false});initialized=true;applyFocus();update();
 const resize=new ResizeObserver(()=>{map.invalidateSize({pan:false,debounceMoveend:true});map.setMinZoom(Math.log2(homeCamera(el.clientWidth,el.clientHeight).scale))});resize.observe(el);
 return{setPins,select(key){selected=key;update()},zoom:f=>map.setZoom(clamp(map.getZoom()+Math.log2(f),map.getMinZoom(),map.getMaxZoom()),{animate:true}),home(){const c=homeCamera(el.clientWidth,el.clientHeight);map.setView([-c.y,c.x],Math.log2(c.scale),{animate:false})},fly(target){const c=constrainCamera(target,el.clientWidth,el.clientHeight);map.setView([-c.y,c.x],Math.log2(c.scale),{animate:false})},panSheet(delta){if(delta)map.panBy([0,delta],{animate:false})},camera:current,refresh:update,destroy(){dead=true;el.classList.remove('vr-style-focus');cancelAnimationFrame(updateFrame);resize.disconnect();for(const entry of markers.values())entry.p.el.removeEventListener('click',entry.onClick);map.off();map.remove()}};
}
root.ViceAtlas={create,zoomAt,clusters,labelLayout,tileAddress,homeCamera,constrainCamera,maxScale};
})(window);
