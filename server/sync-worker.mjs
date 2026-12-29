import '../assets/sync-core.js';
const Core=globalThis.ViceSyncCore;
const ORIGIN='https://k1t0q.github.io';
const enc=new TextEncoder();
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const token=()=>hex(random(32));
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','Access-Control-Allow-Origin':ORIGIN,'Vary':'Origin','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
async function boundedJSON(request){const reader=request.body?.getReader();if(!reader)return {};let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>250000){await reader.cancel();throw Object.assign(Error('Payload too large'),{status:413})}chunks.push(value)}const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length}try{return JSON.parse(new TextDecoder().decode(all))}catch{throw Object.assign(Error('Invalid JSON'),{status:400})}}
async function keyFor(code){return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',enc.encode(code)),{name:'AES-GCM'},false,['encrypt','decrypt'])}
async function seal(value,code){const iv=random(12),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(code),enc.encode(value));return JSON.stringify({iv:Array.from(iv),data:Array.from(new Uint8Array(cipher))})}
async function unseal(value,code){const v=JSON.parse(value);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(v.iv)},await keyFor(code),new Uint8Array(v.data)))}
async function room(request,env){const credential=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!credential)throw Object.assign(Error('Unauthorized'),{status:401});const id=await hash(credential),row=await env.DB.prepare('SELECT data, revision FROM progress_rooms WHERE id=?').bind(id).first();if(!row)throw Object.assign(Error('Unauthorized'),{status:401});return {id,credential,row}}
export default {
 async fetch(request,env){
  try{
   const path=new URL(request.url).pathname,origin=request.headers.get('Origin');
   if(origin&&origin!==ORIGIN)return json({error:'Origin not allowed'},403);
   if(request.method==='OPTIONS')return json({ok:true});
   if(path==='/health'&&request.method==='GET')return json({ok:true,version:2});
   const ip=request.headers.get('CF-Connecting-IP')||'unknown';
   if(!(await env.REQUEST_LIMIT.limit({key:ip})).success)return json({error:'Too many requests'},429);
   if(path==='/v1/create'&&request.method==='POST'){
    if(!(await env.PAIR_LIMIT.limit({key:'create:'+ip})).success)return json({error:'Try later'},429);
    const credential=token(),id=await hash(credential);
    await env.DB.prepare('INSERT INTO progress_rooms(id,updated) VALUES(?,?)').bind(id,Date.now()).run();
    return json({token:credential});
   }
   if(path==='/v1/join'&&request.method==='POST'){
    if(!(await env.PAIR_LIMIT.limit({key:'join:'+ip})).success)return json({error:'Try later'},429);
    const input=await boundedJSON(request),code=String(input.code||'').replace(/[\s-]/g,'').toUpperCase();
    if(!/^[A-HJ-NP-Z2-9]{16}$/.test(code))return json({error:'Invalid code'},400);
    // DELETE RETURNING consumes the code atomically. Two devices cannot redeem it twice.
    const row=await env.DB.prepare('DELETE FROM device_pairs WHERE code_hash=? AND expires>? RETURNING sealed').bind(await hash(code),Date.now()).first();
    if(!row)return json({error:'Code expired or already used'},404);
    return json({token:await unseal(row.sealed,code)});
   }
   if(path==='/v1/pair'&&request.method==='POST'){
    const {id,credential}=await room(request,env);
    if(!(await env.PAIR_LIMIT.limit({key:'pair:'+id})).success)return json({error:'Try later'},429);
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',code=Array.from(random(16),b=>alphabet[b%32]).join(''),expires=Date.now()+600000;
    await env.DB.batch([
     env.DB.prepare('DELETE FROM device_pairs WHERE room_id=? OR expires<?').bind(id,Date.now()),
     env.DB.prepare('INSERT INTO device_pairs(code_hash,room_id,sealed,expires) VALUES(?,?,?,?)').bind(await hash(code),id,await seal(credential,code),expires)
    ]);
    return json({code:code.match(/.{4}/g).join('-'),expires});
   }
   if(['/v1/sync','/v2/sync'].includes(path)&&['GET','POST'].includes(request.method)){
    const v2=path==='/v2/sync';
    const visible=records=>v2?records:Object.fromEntries(Object.entries(records).filter(([key])=>key!==Core.UNDERWORLD));
    const auth=await room(request,env);
    if(request.method==='GET')return json({records:visible(JSON.parse(auth.row.data)),revision:auth.row.revision});
    const input=await boundedJSON(request),ops=input.ops;
    if(!Array.isArray(ops)||ops.length>500||!ops.every(op=>Core.validOp(op)&&(v2||op.key!==Core.UNDERWORLD)))return json({error:'Invalid operations'},400);
    let row=auth.row;
    for(let attempt=0;attempt<5;attempt++){
     const records=Core.merge(JSON.parse(row.data),ops),data=JSON.stringify(records);
     if(data===row.data)return json({records:visible(records),revision:row.revision});
     // Compare-and-swap prevents one simultaneous device write from replacing another.
     const updated=await env.DB.prepare('UPDATE progress_rooms SET data=?,revision=revision+1,updated=? WHERE id=? AND revision=? RETURNING revision').bind(data,Date.now(),auth.id,row.revision).first();
     if(updated)return json({records:visible(records),revision:updated.revision});
     row=await env.DB.prepare('SELECT data,revision FROM progress_rooms WHERE id=?').bind(auth.id).first();
    }
    return json({error:'Please retry'},409);
   }
   return json({error:'Not found'},404);
  }catch(error){const status=error.status||500;if(status===500)console.error(JSON.stringify({event:'sync_error',path:new URL(request.url).pathname}));return json({error:status===500?'Sync temporarily unavailable':error.message},status)}
 }
};
