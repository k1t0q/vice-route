"""Generate reference-only adapters from the existing classic raster/GPU map.
The original files and classic entry remain untouched. Small hooks add count
symbols and a selected photo; the tile source, renderer, camera and cache are
the same as classic, with the original online color layer enabled in Reference.
"""
from pathlib import Path
def edit(s,a,b):
    assert s.count(a)==1,a[:140]
    return s.replace(a,b,1)
s=Path('assets/atlas-engine.js').read_text()
# Reference fallback uses exactly the old local HD scheme; color requests the
# same original GTAMap source as the GPU engine and falls back to local aerial.
a=s.index('aerialTiles=L.GridLayer.extend(');b=s.index(';const aerialLayer=',a)
s=s[:a]+'''aerialTiles=L.GridLayer.extend({createTile(coords,done){
 const img=document.createElement('img'),z=coords.z+4;img.alt='';img.decoding='async';img.onload=()=>done(null,img);
 img.onerror=()=>{img.onerror=()=>{img.onerror=null;img.src=transparent};if(z<=7&&root.ViceMapCache?.aerialTile){root.ViceMapCache.aerialTile(z,coords.x,coords.y).then(blob=>{const url=URL.createObjectURL(blob);img.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});img.addEventListener('error',()=>URL.revokeObjectURL(url),{once:true});img.src=url}).catch(()=>{img.src=transparent})}else img.src=transparent};
 img.dataset.satellite='original';img.src='https://tiles.gtamap.io/gta6/satellite-r2/'+z+'/'+coords.x+'/'+coords.y+'.webp';return img
}})'''+s[b:]
s=edit(s,'minNativeZoom:-4,maxNativeZoom:3,noWrap:true,minZoom:-4','minNativeZoom:-3,maxNativeZoom:5,noWrap:true,minZoom:-3')
s=edit(s,"const marker=document.createElement('span');marker.className='vr-selected-marker';marker.setAttribute('aria-hidden','true');marker.append(glyph.cloneNode(true));button.append(marker)","const marker=opts.referenceSelectedElement?.(entry.p)||document.createElement('span');marker.classList.add('vr-selected-marker');marker.setAttribute('aria-hidden','true');if(!marker.hasChildNodes())marker.append(glyph.cloneNode(true));button.append(marker)")
# identify all classic native HD tiles, not merely requested URLs
s=edit(s,'camera:current,refresh:update,destroy()','camera:current,refresh:update,inspect(){return {renderer:"leaflet",hdTilesActive:[...el.querySelectorAll("img[data-detail-level=\\\"7\\\"]")].filter(t=>t.complete&&t.naturalWidth===2048).length,satelliteTilesActive:[...el.querySelectorAll("img[data-satellite]")].filter(t=>t.complete&&t.naturalWidth>=512&&t.src.startsWith("https://tiles.gtamap.io/")).length}},destroy()')
# The fallback uses the same native anchors and exact photos. Keep the existing
# compact symbol visible until the thumbnail actually loads.
s=edit(s,"});if(initialized){applyFocus();update();}","""});for(const nextPin of next){const entry=markers.get(nextPin.key),button=entry?.p.el;if(!button)continue;const url=nextPin.key===selected?null:nextPin.refPhoto;const old=button.querySelector(':scope>.vn-native-preview');if(old&&old.dataset.url===url)continue;old?.remove();if(url){const preview=opts.referencePhotoElement?.(nextPin);if(preview){preview.dataset.url=url;button.append(preview)}}}if(initialized){applyFocus();update();}""")
Path('assets/atlas-reference-leaflet.js').write_text(s)
s=Path('assets/atlas-webgl.js').read_text()
a="const satellitePreview=satelliteHost&&(satelliteParam==='1'||(satelliteParam!=='0'&&(satelliteRemembered==='1'||(standalone&&satelliteRemembered!=='0'))));"
s=edit(s,a,"const satellitePreview=satelliteHost;")
# avoid changing the classic stored selection even in a reference PWA
s=edit(s,"if(satellitePreview&&standalone&&satelliteRemembered===null)try{root.localStorage.setItem('vice-route-satellite-preview','1')}catch{}","// Reference never writes the classic map preference.")
s=edit(s,"if(satelliteHost)try{if(satelliteParam==='1'||satelliteParam==='0')root.localStorage.setItem('vice-route-satellite-preview',satelliteParam);satelliteRemembered=root.localStorage.getItem('vice-route-satellite-preview')}catch{}","if(satelliteHost)try{satelliteRemembered=root.localStorage.getItem('vice-route-satellite-preview')}catch{}")
s=edit(s,"const iconKey=p=>p.routeNumber?","const iconKey=p=>p.refClusterCount?'ref-cluster-'+p.refClusterCount:p.routeNumber?")
# raw count images are registered once per count; the original GPU symbol layer
# handles all movement and camera updates without a second moving canvas.
a=" function refresh(pinsChanged=true){hint.clear();if(ready){"
b=""" function registerClusterImages(){for(const p of pins){if(!p.refClusterCount)continue;const key=iconKey(p);if(map.hasImage(key))continue;const c=document.createElement('canvas');c.width=c.height=72;const ctx=c.getContext('2d');ctx.beginPath();ctx.arc(36,36,31,0,Math.PI*2);ctx.fillStyle='#19202c';ctx.fill();ctx.strokeStyle='#ffcf4f';ctx.lineWidth=3.5;ctx.stroke();ctx.fillStyle='#fff';ctx.font='700 '+(p.refClusterCount>999?19:23)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.refClusterCount),36,36);map.addImage(key,ctx.getImageData(0,0,72,72),{pixelRatio:2})}}
 function refresh(pinsChanged=true){hint.clear();if(ready){registerClusterImages();"""
s=edit(s,a,b)
s=edit(s,"const element=document.createElement('div');element.className='vr-selected-marker';element.setAttribute('aria-hidden','true');const glyph=p.el.querySelector('.atlas-pin-icon')||p.el.querySelector('svg');if(glyph)element.append(glyph.cloneNode(true));","const element=opts.referenceSelectedElement?.(p)||document.createElement('div');element.classList.add('vr-selected-marker');element.setAttribute('aria-hidden','true');const glyph=p.el.querySelector('.atlas-pin-icon')||p.el.querySelector('svg');if(glyph&&!element.hasChildNodes())element.append(glyph.cloneNode(true));")
s=edit(s,"let p=pins.find(p=>pinKind(p)===kind);","let p=pins.find(p=>!p.refClusterCount&&pinKind(p)===kind);")
s=edit(s,"new M.Marker({element,anchor:'center',offset:[0,0]})","new M.Marker({element,anchor:opts.referenceSelectedElement?'bottom':'center',offset:[0,opts.referenceSelectedElement?-5:0]})")
s=edit(s,"function chosen(){const p=pins.find(p=>p.key===selected);","function chosen(){const p=opts.referenceSelectedElement?null:pins.find(p=>p.key===selected);")
s=edit(s,"overview:{type:'image',url:asset('map/overview-low.webp')","overview:{type:'image',url:asset('map/overview.webp')")
s=edit(s,"el.style.backgroundImage=satellitePreview&&aerial?'none':(dark?","el.style.backgroundImage=(dark?")
s=edit(s,"syncRouteDisplay(true);map.addSource('route-leaders'","registerClusterImages();syncRouteDisplay(true);map.addSource('route-leaders'")
# Actual renderer telemetry, useful for regression tests. Does not fabricate tile count.
s=edit(s,"if(!cached)root.ViceMapCache?.saveTile(z,x,y,data);return {data}","if(!cached)root.ViceMapCache?.saveTile(z,x,y,data);opts.onNativeTile?.(z,x,y);return {data}")
s=edit(s,"if(generation===satelliteGeneration){satelliteErrors.delete(path);satelliteDone++}","if(generation===satelliteGeneration){satelliteErrors.delete(path);satelliteDone++;opts.onSatelliteTile?.(path)}")
s=edit(s,"camera(){return fallback?fallback.camera():snapshot()},refresh()","camera(){return fallback?fallback.camera():snapshot()},inspect(){return fallback?.inspect?.()||{renderer:el.dataset.renderer,ready,renderedMarkers:ready&&map?.getLayer('places')?map.queryRenderedFeatures({layers:['places']}).length:0,satelliteReady,satellitePending:satellitePending.size,satelliteErrors:satelliteErrors.size}},refresh()")
# Keep the already visible classic scheme until the original color map is ready.
# Crossfade the three original raster layers once, rather than flashing ocean.
s=edit(s,"let satelliteAttribution=null,satelliteStatus=null,satelliteTimer=0,satelliteGeneration=0;","let satelliteAttribution=null,satelliteStatus=null,satelliteTimer=0,satelliteGeneration=0,referenceSatelliteShown=false,referenceFadeTimer=0;")
s=edit(s,"if(map.isSourceLoaded('gtamap-research')){satelliteReady=true;reportSatellite('Satellite · 100%');scheduleMedium()}","if(map.isSourceLoaded('gtamap-research')){satelliteReady=true;if(!referenceSatelliteShown){referenceSatelliteShown=true;for(const id of ['gtamap-overview','gtamap-medium','gtamap-research'])if(map.getLayer(id)){map.setPaintProperty(id,'raster-opacity-transition',{duration:160,delay:0});map.setPaintProperty(id,'raster-opacity',1)}clearTimeout(referenceFadeTimer);referenceFadeTimer=setTimeout(()=>{if(aerial&&referenceSatelliteShown&&map?.getLayer('basemap'))map.setLayoutProperty('basemap','visibility','none')},180)}reportSatellite('Satellite · 100%');scheduleMedium()}")
for layer in ['gtamap-overview','gtamap-medium','gtamap-research']:
    # only replace the corresponding addLayer paint declaration
    start=s.index("map.addLayer({id:'"+layer+"'")
    end=s.index("},'secret-route-outline')",start)
    piece=s[start:end]
    assert "'raster-fade-duration':0" in piece
    s=s[:start]+piece.replace("'raster-fade-duration':0","'raster-fade-duration':0,'raster-opacity':0",1)+s[end:]
s=edit(s,"map.setLayoutProperty(id,'visibility',aerial?'none':'visible');","map.setLayoutProperty(id,'visibility',!aerial||!referenceSatelliteShown||id==='overview'?'visible':'none');")
s=edit(s,"cancelSatelliteWarm();cancelMedium();satelliteGeneration++;satellitePending.clear();","referenceSatelliteShown=false;clearTimeout(referenceFadeTimer);cancelSatelliteWarm();cancelMedium();satelliteGeneration++;satellitePending.clear();")
s=edit(s,"function clean(){satelliteAttribution?.remove();","function clean(){clearTimeout(referenceFadeTimer);satelliteAttribution?.remove();")
s=edit(s,"const host=el.closest('.atlas-shell')?.querySelector('.atlas-caption');\n  if(!host)return;","const host=el.closest('.atlas-shell')?.querySelector('.atlas-caption')||el;\n  if(!host)return;")
s=edit(s,"satelliteStatus.textContent=label;","satelliteStatus.textContent=label.includes('недоступна')?'Цветная карта недоступна · схема':referenceSatelliteShown?'':'Загрузка цветной карты…';satelliteStatus.hidden=!satelliteStatus.textContent;")
s=edit(s,"renderer:el.dataset.renderer,ready,renderedMarkers:","renderer:el.dataset.renderer,ready,referenceSatelliteShown,baseVisible:map?.getLayer('basemap')?map.getLayoutProperty('basemap','visibility')!=='none':false,renderedMarkers:")
# Native photo overlays are reconciled only on settled camera/point changes.
# The original symbol remains until the actual photo is ready, and returns if
# a thumbnail is unavailable. No per-frame JS positioning.
s=edit(s,"let focusKey=null,focusIcon=null,focusPosition=null,routeSignature=null;","""let focusKey=null,focusIcon=null,focusPosition=null,routeSignature=null;
 const photoMarkers=new Map();let photoFilterSignature='';
 function refreshPlaceFilter(){if(!ready||!map)return;const keys=[...(focusKey?[focusKey]:[]),...[...photoMarkers].filter(([,v])=>v.ready).map(([k])=>k)].sort(),sig=keys.join('|');if(sig===photoFilterSignature)return;photoFilterSignature=sig;map.setFilter('places',keys.length?['!', ['in',['get','key'],['literal',keys]]]:null)}
 function syncPhotoMarkers(){if(!ready||!map)return;const wanted=new Map(pins.filter(p=>p.refPhoto&&p.key!==selected).map(p=>[p.key,p]));for(const [key,entry] of photoMarkers){const p=wanted.get(key);if(!p||p.refPhoto!==entry.url){entry.marker.remove();photoMarkers.delete(key)}}for(const [key,p] of wanted){const pos=toLngLat(displayPoint(p));let entry=photoMarkers.get(key);if(entry){entry.marker.setLngLat(pos);continue}entry={url:p.refPhoto,ready:false};const element=opts.referencePhotoElement?.(p,ok=>{if(photoMarkers.get(key)!==entry)return;entry.ready=ok;refreshPlaceFilter()});if(!element)continue;element.addEventListener('click',e=>{e.stopPropagation();opts.onOpen(key)});entry.marker=new M.Marker({element,anchor:'bottom',offset:[0,0]}).setLngLat(pos).addTo(map);if(mobile)entry.marker.setSubpixelPositioning?.(true);photoMarkers.set(key,entry)}refreshPlaceFilter()}
""")
s=edit(s,"if(focusKey!==key)map.setFilter('places',p?['!=',['get','key'],key]:null);focusKey=key;","focusKey=key;refreshPlaceFilter();")
s=edit(s,"map.getSource('chosen').setData(chosen());refreshFocus()}}","map.getSource('chosen').setData(chosen());refreshFocus();syncPhotoMarkers()}}")
s=edit(s,"ready=true;refreshFocus();setMapStyle","ready=true;refreshFocus();syncPhotoMarkers();setMapStyle")
s=edit(s,"focusMarker?.remove();focusMarker=null;if(map){map.remove();map=null}","focusMarker?.remove();focusMarker=null;for(const entry of photoMarkers.values())entry.marker.remove();photoMarkers.clear();photoFilterSignature='';if(map){map.remove();map=null}")
# Reference-only artwork keys are distinct by actual pictogram, never by a generic
# classic marker class. A single local sprite supplies the native GPU textures.
s=edit(s,"const pinKind=p=>[","const pinKind=p=>p.refArtKey||[")
s=edit(s,"let image=direct?await loadMarkerImage(direct):null;","let image=p.refSprite?.image||(direct?await loadMarkerImage(direct):null);")
s=edit(s,"ctx.drawImage(image,2+dx,1,44,44);","if(p.refSprite){const {x,y,size}=p.refSprite;ctx.drawImage(image,x,y,size,size,2+dx,1,44,44)}else ctx.drawImage(image,2+dx,1,44,44);")
s=edit(s,"    const routeButton=document.createElement('button');","""    const atlas=opts.referenceMarkerAtlas;if(atlas){const sprite=await loadMarkerImage(atlas.url);for(const [i,name] of atlas.names.entries()){const button=document.createElement('button');const img=document.createElement('img');img.className='atlas-pin-image';img.src='assets/reference-icons/'+name+'.webp';button.append(img);const p={el:button,refSprite:sprite?{image:sprite,x:(i%atlas.columns)*atlas.size,y:Math.floor(i/atlas.columns)*atlas.size,size:atlas.size}:null};iconJobs.push(['ref-art-'+name,iconImage(p)],['ref-art-'+name+'-found',iconImage(p,true)])}}
    const routeButton=document.createElement('button');""")
s=edit(s,"renderer:el.dataset.renderer,ready,referenceSatelliteShown,","renderer:el.dataset.renderer,ready,renderedIconKeys:ready&&map?.getLayer('places')?[...new Set(map.queryRenderedFeatures({layers:['places']}).map(f=>f.properties.icon))]:[],referenceSatelliteShown,")
# Keep the texture fully rendered, and fade the entire marker (including the check
# or cluster) in the GPU paint layer. Photo overlays use the same opacity and
# update their class when progress changes without recreating the image.
s=edit(s,"ctx.save();if(found){ctx.filter='grayscale(85%)';ctx.globalAlpha=.72}","ctx.save();")
s=edit(s,"properties:{key:p.key,icon:iconKey(p),groupFrame:","properties:{key:p.key,icon:iconKey(p),found:!!p.refFound,groupFrame:")
s=edit(s,"if(entry){entry.marker.setLngLat(pos);continue}","if(entry){entry.marker.setLngLat(pos);entry.marker.getElement().classList.toggle('is-found',!!p.refFound);continue}")
s=edit(s,"map.addLayer({id:'places',type:'symbol',source:'places',layout:","map.addLayer({id:'places',type:'symbol',source:'places',paint:{'icon-opacity':['case',['boolean',['get','found'],false],.42,1]},layout:")
s=edit(s,"renderedIconKeys:ready&&map?.getLayer('places')?[...new Set(map.queryRenderedFeatures({layers:['places']}).map(f=>f.properties.icon))]:[],","renderedIconKeys:ready&&map?.getLayer('places')?[...new Set(map.queryRenderedFeatures({layers:['places']}).map(f=>f.properties.icon))]:[],renderedFoundKeys:ready&&map?.getLayer('places')?map.queryRenderedFeatures({layers:['places']}).filter(f=>f.properties.found).map(f=>f.properties.key):[],foundOpacity:ready&&map?.getLayer('places')?map.getPaintProperty('places','icon-opacity'):null,")
Path('assets/atlas-reference-basemap.js').write_text(s)
