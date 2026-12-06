/* Audited duplicate records: keep every legacy ID, hide only repeated places. */
(function(g,c){
 const duplicates={
  'standout-bravadothirdeyeyouga-33':'standout-bravadothirdeyeyouga-32',
  'standout-declassecalientepicador-70':'scoop-caliente',
  'catalog-vehicle-spawn-127':'scoop-royal',
  'catalog-vehicle-spawn-143':'scoop-lagoon',
  'catalog-standout-vehicle-284':'catalog-standout-vehicle-103',
  'catalog-standout-vehicle-184':'catalog-standout-vehicle-148'
 };
 c.duplicates=duplicates;
 for(const [from,to] of Object.entries(duplicates)){
  const old=g.finds.find(f=>f.id===from),canonical=g.finds.find(f=>f.id===to);
  if(!old||!canonical)throw Error('Missing duplicate catalogue record: '+from);
  old.catalogActive=false;old.catalogDuplicateOf=to;c.aliases[from]=to;
  const row=c.rows.find(r=>r.id===from);if(row)row.duplicateOf=to;
 }
})(window.GUIDE,window.VICE_CATALOG);
