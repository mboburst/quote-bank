'use strict';
// Voices that the page brings with it, with many accents. Only on the website: they are made on this device by talk.worker.js
// ---- small notes in the corner for things that go on in the background. Each has a name, and an empty one goes away
function pill(name,...kids){let b=$('#pills');if(!b){b=h('div',{id:'pills'});document.body.append(b)}let p=[...b.children].find(x=>x.dataset.n===name);if(!kids.length)return void p?.remove();if(!p){p=h('div',{class:'pill','data-n':name,role:'status'});b.append(p)}fill(p,...kids)}
const mbOf=(n,all)=>Math.min(all,Math.round(n))+' of '+all+' MB';

// number of the speaker, accent, who. Chosen from 109 speakers: a speech recogniser understood these best
const OWNV=[[0,'English','English woman, south-west England'],[90,'English','English woman, south of England'],[82,'English','English man, Cumbria'],[57,'English','English man, south of England'],[74,'English','English woman, Teesside'],[39,'American','American woman, San Francisco'],[101,'American','American woman, New York'],[24,'American','American man, New Jersey'],[75,'American','American man, Florida'],[103,'Scottish','Scottish woman, Aberdeen'],[5,'Scottish','Scottish man, Argyll'],[93,'Scottish','Scottish man, Selkirk'],[58,'Irish','Irish woman, Dublin'],[97,'Irish','Irish man, Dublin'],[6,'Irish','Irish woman, Belfast'],[28,'Irish','Irish man, Belfast'],[88,'Welsh','Welsh woman, Cardiff'],[83,'Canadian','Canadian woman, Alberta'],[47,'Canadian','Canadian man, Alberta'],[25,'Australian','Australian man'],[35,'South African','South African woman, Cape Town'],[31,'South African','South African woman, Pretoria'],[87,'Indian','Indian woman'],[26,'Indian','Indian man']];
const OV={w:null,ok:null,n:0,wait:new Map,clips:new Map,au:null,cur:null,bad:0};
const ownSid=()=>{const n=HOST&&/^own:(\d+)$/.exec(VO.v)?.[1];return n?+n:null};
const ownList=()=>{if(!HOST)return[];const by=new Map;for(const[n,a,w]of OWNV){if(!by.has(a))by.set(a,[]);by.get(a).push(['own:'+n,w])}return[...by]};
function ownStart(){if(OV.ok)return OV.ok;return OV.ok=new Promise((ok,no)=>{const bad=m=>{console.warn(m);pill('talk');OV.w?.terminate();OV.w=OV.ok=null;for(const x of OV.wait.values())x[1](Error('voice'));OV.wait.clear();OV.clips.clear();no(Error('voice'))};
    try{OV.w=new Worker('talk.worker.js',{type:'module'})}catch(e){return bad(e)}OV.w.onerror=e=>bad(e.message||'worker');
    OV.w.onmessage=({data:d})=>{if(d.mb!=null)return pill('talk','Getting the voices, once: '+mbOf(d.mb,77));if(d.ready){pill('talk');return ok()}if(d.fail)return bad(d.fail);const x=OV.wait.get(d.id);OV.wait.delete(d.id);if(x)d.error?x[1](Error(d.error)):x[0](d)}})}
// one piece of text as a sound. The tone changes with the speed of the samples, the speed with the length of the sounds
function wav(pcm,rate){const b=new DataView(new ArrayBuffer(44)),s=(o,t)=>[...t].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));s(0,'RIFF');b.setUint32(4,36+pcm.byteLength,true);s(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,rate,true);b.setUint32(28,rate*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);s(36,'data');b.setUint32(40,pcm.byteLength,true);return new Blob([b,pcm],{type:'audio/wav'})}
function clip(t,rate,word){const sid=word?.sid??ownSid(),pitch=VO.pitch,key=sid+'|'+!!word+'|'+pitch+'|'+t,had=OV.clips.get(key);if(had)return had.p;const id=++OV.n,c={id,rate};
  c.p=ownStart().then(()=>new Promise((ok,no)=>{OV.wait.set(id,[ok,no]);OV.w.postMessage({id,text:t,sid,len:pitch/rate,us:!!word?.us})})).then(d=>{c.url=URL.createObjectURL(wav(d.pcm,Math.round(d.sr*pitch)));return c});c.p.catch(()=>{if(OV.clips.get(key)===c)OV.clips.delete(key)});OV.clips.set(key,c);
  for(const[k,x]of OV.clips){if(OV.clips.size<9)break;if(x.url&&x!==OV.cur?.c){URL.revokeObjectURL(x.url);OV.clips.delete(k)}else if(!x.url)break}return c.p}
// the next two pieces are made while this one is heard
function ownAhead(all,k){if(ownSid()==null)return;for(const t of all.slice(k,k+3))clip(t.trim(),VO.rate).catch(()=>{})}
function sayOwn(t,rate,us,sid){const me={};OV.cur=me;return new Promise(ok=>{me.end=r=>{if(!me.done){me.done=true;ok(r)}};const slow=setTimeout(()=>{if(!me.done&&OV.w)pill('talk','Making the voice ready…')},1500);
    clip(t.trim(),rate,sid!=null&&{sid,us}).then(c=>{clearTimeout(slow);pill('talk');if(me.done)return;me.c=c;const a=OV.au||(OV.au=new Audio);a.onended=()=>me.end(true);a.onerror=()=>me.end(false);a.src=c.url;a.preservesPitch=true;a.playbackRate=rate/c.rate;me.a=a;a.play().catch(()=>me.end(false))},
      e=>{clearTimeout(slow);pill('talk');if(me.done)return;if(e.message==='dropped')return me.end(null);if(!OV.bad++)toast('The new voice could not be loaded, so the voice of the device reads. Check the internet and try again.');me.dev=true;devSay(t,rate,us).then(me.end)})})}
// a new speed is heard at once, in the middle of a sentence
function ownRate(){const m=OV.cur;if(!m||m.done||ownSid()==null||m.dev)return false;if(m.a)m.a.playbackRate=VO.rate/m.c.rate;return true}
function ownHush(){const m=OV.cur;OV.cur=null;OV.au?.pause();m?.end?.(null);if(OV.w)OV.w.postMessage({drop:true})}
