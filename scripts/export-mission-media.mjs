import vm from 'node:vm';import{readFileSync,writeFileSync}from'node:fs';
const html=readFileSync('index.html','utf8'),ctx=vm.createContext({window:{}});
for(const [,attrs,body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){const src=attrs.match(/\bsrc="([^"]+)"/);vm.runInContext(src?readFileSync(src[1].split('?')[0],'utf8'):body,ctx);if(ctx.window.GuideCore)break;}
const g=ctx.window.GUIDE;writeFileSync('/tmp/vice-mission-media-input.json',JSON.stringify({missions:g.missions.map(m=>({id:m.id,en:m.en,title:m.title,ch:m.ch,image:m.trackerImage||'',kind:m.trackerImageKind||'',source:g.sources[m.src]||''})),existing:ctx.window.VICE_MISSION_MEDIA||{}}));
