/* VICE ROUTE visual refresh. One independent preference per section.
   The original renderer, styles and all progress keys are deliberately untouched. */
(function(root){
 'use strict';
 if(!root.document)return;
 const doc=root.document,key='vice-route-design-v1';
 const sections=new Set(['home','atlas','missions','tattoos','secrets','achievements','underworld','news','finds','collections','saved','garage','audit','cars','route','ending']);
 let classic={};try{const saved=JSON.parse(root.localStorage.getItem(key)||'{}');if(saved&&typeof saved==='object')for(const section of sections)if(saved[section]===true)classic[section]=true}catch{}
 let current='',timer;
 const switches=[];
 function button(parent,variant){
  if(!parent)return;
  const b=doc.createElement('button');b.type='button';b.className='vr-design-switch vr-design-switch-'+variant;
  b.addEventListener('click',()=>{
   if(!sections.has(current))return;
   if(classic[current])delete classic[current];else classic[current]=true;
   try{root.localStorage.setItem(key,JSON.stringify(classic))}catch{}
   apply(current);root.dispatchEvent(new Event('vr-design-changed'));
  });
  parent.append(b);switches.push(b);
 }
 function apply(view){
  const section=view==='gangs'?'secrets':view;
  const supported=sections.has(section),enabled=supported&&!classic[section];
  if(!switches.length){button(doc.querySelector('.side-bottom'),'desktop');button(doc.querySelector('#main-nav'),'mobile')}
  const changed=current!==section;current=section;
  if(enabled)doc.body.dataset.vrDesign=section;else delete doc.body.dataset.vrDesign;
  for(const b of switches){
   b.hidden=!supported;b.setAttribute('aria-pressed',String(enabled));
   b.textContent=enabled?'Вернуть прежний вид ↔':'Включить новый вид ↔';
   b.title=enabled?'Вернуть прежний вид этого раздела':'Включить новый вид этого раздела';
   b.setAttribute('aria-label',b.title);
  }
  if(changed&&enabled){
   doc.body.classList.add('vr-design-enter');
   root.clearTimeout(timer);timer=root.setTimeout(()=>doc.body.classList.remove('vr-design-enter'),320);
  }
 }
 root.VRDesignRefresh={apply};
})(window);
