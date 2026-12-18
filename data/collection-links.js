/* Collection locations associated with existing map places. */
const VR_COLLECTION_SCAN_LINKS={
  "find:thrax-tag-7": [
    "exp-waink-no-flusher-7"
  ],
  "find:thrax-tag-10": [
    "exp-waink-no-flusher-10"
  ],
  "find:thrax-tag-9": [
    "exp-waink-no-flusher-9"
  ],
  "find:thrax-tag-15": [
    "exp-waink-no-flusher-15"
  ],
  "find:thrax-tag-4": [
    "exp-waink-no-flusher-4"
  ],
  "find:thrax-tag-11": [
    "exp-waink-no-flusher-11"
  ],
  "find:thrax-tag-3": [
    "exp-waink-no-flusher-3"
  ],
  "find:thrax-tag-2": [
    "exp-waink-no-flusher-2"
  ],
  "find:thrax-tag-12": [
    "exp-waink-no-flusher-12"
  ],
  "find:thrax-tag-5": [
    "exp-waink-no-flusher-5"
  ],
  "find:thrax-tag-13": [
    "exp-waink-no-flusher-13"
  ],
  "find:thrax-tag-8": [
    "exp-waink-no-flusher-8"
  ],
  "find:thrax-tag-1": [
    "exp-waink-no-flusher-1"
  ],
  "find:thrax-tag-14": [
    "exp-waink-no-flusher-14"
  ],
  "find:thrax-tag-6": [
    "exp-waink-no-flusher-6"
  ],
  "find:bunker-jose-memorial": [
    "exp-waink-locations-ca2f459579ba"
  ],
  "find:secret-route-gps-61": [
    "exp-waink-locations-1d6299480c6c"
  ],
  "find:secret-old-goliath-tree": [
    "exp-waink-locations-8d756cedb7ca"
  ],
  "find:secret-dino-golf-course": [
    "exp-waink-curiosities-4f2740246c74"
  ]
};
const VR_COLLECTION_RELATED=[
  {
    "owner": "find:robbery-bank-018",
    "id": "exp-card-vice-city-manatees-841ee8858cb4",
    "index": -1,
    "type": "near"
  },
  {
    "owner": "find:robbery-smash-n-grab-015",
    "id": "exp-card-liberty-city-swingers-cb464dc11e5c",
    "index": -1,
    "type": "near"
  },
  {
    "owner": "find:robbery-smash-n-grab-033",
    "id": "exp-card-liberty-city-penetrators-e8308c8b9b1e",
    "index": -1,
    "type": "near"
  },
  {
    "owner": "find:robbery-bank-020",
    "id": "exp-card-liberty-city-penetrators-9a86cee98db1",
    "index": -1,
    "type": "near"
  },
  {
    "owner": "find:robbery-payday-loan-004",
    "id": "exp-card-los-santos-panic-12ede8d4074e",
    "index": -1,
    "type": "near"
  },
  {
    "owner": "find:robbery-bank-010",
    "id": "exp-card-nine1nine-dancers-7039555a6d5c",
    "index": -1,
    "type": "near"
  },
  {
    "owner": "find:robbery-smash-n-grab-020",
    "id": "exp-card-nine1nine-dancers-c74536ea81c8",
    "index": -1,
    "type": "loot"
  },
  {
    "owner": "find:robbery-payday-loan-003",
    "id": "exp-magazines-42ea92dfaef6",
    "index": 3,
    "type": "loot"
  },
  {
    "owner": "find:robbery-smash-n-grab-019",
    "id": "exp-magazines-6e150e6b5e69",
    "index": 3,
    "type": "near"
  }
];
(function(w){
 const finds=new Map(w.GUIDE.finds.map(f=>[f.id,f]));
 const links={},owners={};
 function add(owner,id,type,index=-1){const f=finds.get(id);if(!f)return;(links[owner]??=[]).push({id,type,index});(owners[id]??=[]).push(owner);if(type==='scan')f.catalogActive=false;}
 for(const [owner,ids] of Object.entries(VR_COLLECTION_SCAN_LINKS))for(const id of ids)add(owner,id,'scan');
 for(const x of VR_COLLECTION_RELATED)add(x.owner,x.id,x.type,x.index);
 w.VICE_COLLECTION_LINKS=links;w.VICE_COLLECTION_OWNERS=owners;
})(window);
function vrCollectionRelated(kind,id){
 const rows=window.VICE_COLLECTION_LINKS?.[kind+':'+id]||[];
 if(!rows.length)return '';
 const groups=[['loot','Добыча'],['near','Рядом с меткой'],['scan','Связанные сканы WAiNK']];
 return groups.map(([type,title])=>{const list=rows.filter(x=>x.type===type);if(!list.length)return '';
 const done=list.filter(x=>state.items[x.id]==='done').length;
 return '<section class="vr-loot-section"><div class="vr-loot-heading"><h4>'+title+'</h4><span class="vr-loot-count">'+done+' / '+list.length+'</span></div><div class="loot-list vr-loot-list">'+list.map(x=>{const f=G.finds.find(f=>f.id===x.id);if(!f)return '';const checked=state.items[x.id]==='done';const icon=type==='scan'?'box':f.catalogGroup==='Часы'?'watch':'box';return '<div class="hideout-loot-row vr-loot-row has-loot-action'+(checked?' is-collected':'')+'"><span class="vr-loot-icon">'+vrLootGlyph(icon)+'</span><span class="vr-loot-name">'+esc(f.name)+'</span>'+(type==='scan'?'':'<button type="button" class="open map-locate-button vr-loot-open hideout-loot-link" '+(x.index>=0?'data-exploration-location="'+esc(f.id)+':'+x.index+'"':'data-find="'+esc(f.id)+'"')+' title="Открыть описание" aria-label="'+esc('Открыть: '+f.name)+'">'+vrLootGlyph('pin')+'</button>')+'<label class="check vr-loot-check"><input type="checkbox" data-item="'+esc(f.id)+'" aria-label="'+esc(f.name)+'" '+(checked?'checked':'')+'><span class="vr-loot-check-mark" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 10 3 3 7-7"/></svg></span></label></div>'}).join('')+'</div></section>';
 }).join('');
}
function vrCollectionBacklinks(id){
 return (window.VICE_COLLECTION_OWNERS?.[id]||[]).map(key=>{const [kind,ownerId]=key.split(':'),o=kind==='gang'?G.gangs.find(x=>x.id===ownerId):G.finds.find(x=>x.id===ownerId);return o?'<button class="open hideout-backlink" data-map="'+esc(key)+'">'+vrLootGlyph('pin')+' '+esc(o.nameRu||o.name)+'</button>':''}).join('');
}
