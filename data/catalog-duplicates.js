/* Audited duplicate records: keep every legacy ID, hide only repeated places. */
(function(g,c){
 const duplicates={
  'moses-sultan':'catalog-standout-vehicle-200',
  'smuggler':'catalog-standout-vehicle-025',
  'firebug':'catalog-standout-vehicle-029',
  'toros':'catalog-standout-vehicle-041',
  'schafter':'catalog-standout-vehicle-050',
  'cheetah':'catalog-vehicle-spawn-030',
  'growler':'catalog-standout-vehicle-112',
  'russo':'catalog-unique-weapon-040',
  'standout-nagasakihungcarbosrs-6':'catalog-standout-vehicle-031',
  'standout-twinstripevigero-30':'catalog-standout-vehicle-088',
  'standout-bravadobison1800-45':'catalog-standout-vehicle-004',
  'standout-bravadoelvenqueenyouga-34':'catalog-standout-vehicle-239',
  'catalog-vehicle-spawn-167':'scoop-donk',
  'standout-bravadothirdeyeyouga-33':'standout-bravadothirdeyeyouga-32',
  'standout-declassecalientepicador-70':'scoop-caliente',
  'catalog-vehicle-spawn-127':'scoop-royal',
  'catalog-vehicle-spawn-143':'scoop-lagoon',
  'catalog-standout-vehicle-284':'catalog-standout-vehicle-103',
  'catalog-standout-vehicle-184':'catalog-standout-vehicle-148',
  'catalog-scoop-container-324':'scoop-lagoon'
 };
 c.duplicates=duplicates;
 for(const [from,to] of Object.entries(duplicates)){
  const old=g.finds.find(f=>f.id===from),canonical=g.finds.find(f=>f.id===to);
  if(!old||!canonical)throw Error('Missing duplicate catalogue record: '+from);
  canonical.catalogNames=[...new Set([...(canonical.catalogNames||[]),old.name])];
  old.catalogActive=false;old.catalogDuplicateOf=to;c.aliases[from]=to;
  const row=c.rows.find(r=>r.id===from);if(row)row.duplicateOf=to;
 }
 // Ordinary street models with approximate shop coordinates are not unique rewards.
 c.excluded={sultan:'Обычный Sultan, не подарочный Sultan Мозеса',bison:'Обычный Bison с приблизительной меткой мастерской'};
 for(const [id,reason] of Object.entries(c.excluded)){const f=g.finds.find(f=>f.id===id);if(f){f.catalogActive=false;f.catalogExcluded=reason}const row=c.rows.find(r=>r.id===id);if(row)row.excluded=reason}
})(window.GUIDE,window.VICE_CATALOG);
