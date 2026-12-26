'use strict';
// Speak and the page writes. First the speech service of the browser. Where a device has none, or it stays silent,
// the website can do it by itself with hear.worker.js
const Hear=window.SpeechRecognition||window.webkitSpeechRecognition;let hearing=null;
const hearWay=v=>{try{if(v!=null)localStorage.setItem('qb-hear',v);return localStorage.getItem('qb-hear')||''}catch{return''}};
const OH={w:null,ok:null,n:0,wait:new Map};
const spoken=(t,first)=>t.replace(/\s*\bfull stop\b/gi,'.').replace(/\s*\bquestion mark\b/gi,'?').replace(/\s*,?\s*\bcomma\b/gi,',').replace(/\s+/g,' ').replace(first?/(^|[.?!]\s+)(\p{Ll})/gu:/([.?!]\s+)(\p{Ll})/gu,(m,a,b)=>a+b.toUpperCase()).trim();
function stopHearing(drop,keep){const s=hearing;hearing=null;if(!s)return;s.dead=!!drop;if(!keep){s.b.textContent='Speak';s.b.setAttribute('aria-pressed','false')}clearTimeout(s.watch);pill('hear');s.stop()}
function dictate(field,b){if(hearing){const same=hearing.field===field;stopHearing();if(same)return}
  stopSaying();const way=hearWay();if(HOST&&(way==='own'||!Hear&&way!=='dev'))return hearOwn(field,b);
  if(!Hear)return void(field.focus(),toast('This browser cannot turn speech into text. Use the microphone key of your keyboard.'));hearDev(field,b)}
const hearOn=(field,b)=>{b.textContent='Stop';b.setAttribute('aria-pressed','true');return hearing={b,field,base:field.value.trim(),stop(){}}};
function hearPut(field,t){field.value=t;field.dispatchEvent(new Event('input',{bubbles:true}));field.scrollTop=field.scrollHeight;if('selectionStart'in field)field.scrollLeft=field.scrollWidth}

// ---- the speech service of the browser
function hearDev(field,b){const phone=/Android/i.test(navigator.userAgent),r=new Hear(),s=hearOn(field,b);s.stop=()=>{try{r.stop()}catch{}};r.lang='en-US';r.continuous=!phone;r.interimResults=true;
  const offer=t=>{if(hearing!==s||s.got)return;s.told=true;pill('hear',h('span',{},t),HOST&&h('button',{class:'main',onpointerdown(e){e.preventDefault()},onclick(){hearWay('own');stopHearing(true,true);hearOwn(field,b)}},'Let the page do it'))};
  const none=HOST?'This device has not written anything. The page can do it by itself, after one download of 67 MB.':'Nothing was heard yet. If nothing appears, use the microphone key of your keyboard.';
  r.onresult=e=>{if(s.dead||!field.isConnected)return;if(!s.got){s.got=true;clearTimeout(s.watch);pill('hear','Listening…')}let t='';for(const x of e.results)t+=(t&&!/^\s/.test(x[0].transcript)?' ':'')+x[0].transcript;t=spoken(t,!s.base||/[.?!]$/.test(s.base));hearPut(field,s.base+(s.base&&t?' ':'')+t)};
  r.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;if(HOST&&!s.got&&/service|network|language/.test(e.error)){s.off=true;return offer('This device cannot write down speech. The page can do it by itself, after one download of 67 MB.')}
    if(hearing===s)stopHearing();toast(e.error==='not-allowed'?(HOST?'Allow the microphone for this page in Chrome, then press Speak again.':'The microphone is blocked inside Claude. It works on the website version, or use the microphone key of your keyboard.'):e.error==='audio-capture'?'No microphone was found.':'Speech to text did not work on this device. Use the microphone key of your keyboard.')};
  // the browser stops after a pause; go on until the person presses Stop
  r.onend=()=>{if(s.dead)return;s.base=field.value.trim();if(hearing!==s||s.off)return;s.again=(s.again||0)+1;if(!s.got&&!s.told&&s.again>2)offer(none);if(document.hidden||!field.isConnected||s.again>40)return stopHearing();setTimeout(()=>{if(hearing===s&&!s.off)try{r.start()}catch{stopHearing()}},150)};
  try{r.start();pill('hear','Listening…');s.watch=setTimeout(()=>offer(none),8000)}catch{stopHearing();toast('Speech to text did not start. Try again.')}}

// ---- the page's own way: the sound is cut at pauses, and each part is read by a small model on this device
function hearStart(){if(OH.ok)return OH.ok;return OH.ok=new Promise((ok,no)=>{const bad=m=>{console.warn(m);OH.w?.terminate();OH.w=OH.ok=null;for(const x of OH.wait.values())x('');OH.wait.clear();no(Error('speech'))};
    try{OH.w=new Worker('hear.worker.js',{type:'module'})}catch(e){return bad(e)}OH.w.onerror=e=>bad(e.message||'worker');
    OH.w.onmessage=({data:d})=>{if(d.mb!=null){if(hearing?.own)pill('hear','Getting ready, once: '+mbOf(d.mb,67));return}if(d.ready)return ok();if(d.fail)return bad(d.fail);const x=OH.wait.get(d.id);OH.wait.delete(d.id);x?.(d.text||'')}})}
const hearPart=pcm=>new Promise(ok=>{const id=++OH.n;OH.wait.set(id,ok);OH.w.postMessage({id,pcm:pcm.buffer},[pcm.buffer])});
const TAP=`registerProcessor('tap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(512);this.n=0}process([i]){const x=i[0];if(x)for(const v of x){this.b[this.n++]=v;if(this.n===512){this.port.postMessage(this.b.slice());this.n=0}}return true}})`;
// cuts a stream of 32 ms frames into parts of speech. send(parts) gets the frames of one part
function cutter(send){let floor=.004,part=null,quiet=0,loud=0;const pre=[],end=()=>{const p=part;part=null;if(p&&loud>=5)send(p);loud=quiet=0};
  return{push(f){let e=0;for(const v of f)e+=v*v;e=Math.sqrt(e/f.length);const on=e>Math.max(.006,Math.min(.05,floor*3));floor=e<floor?floor*.8+e*.2:Math.min(.03,floor*1.004);
      if(on){if(!part){part=[...pre];loud=0}loud++;quiet=0}else quiet++;if(part){part.push(f);if(quiet>20||part.length>375&&quiet>3||part.length>470)end()}else{pre.push(f);if(pre.length>9)pre.shift()}return on},end}}
const joinPcm=l=>{const x=new Float32Array(l.length*512+3200);let m=0;l.forEach((f,i)=>{x.set(f,1600+i*512);for(const v of f)m=Math.max(m,Math.abs(v))});if(m>.001&&m<.5){const g=.5/m;for(let i=0;i<x.length;i++)x[i]*=g}return x};
async function hearOwn(field,b){const s=hearOn(field,b);s.own=true;let left=0,stream,ctx;const mine=()=>hearing===s,show=()=>{if(mine())pill('hear',left?'Writing… You can go on speaking.':'Listening…');else if(!hearing)left?pill('hear','Writing the last words…'):pill('hear')};
  const cut=cutter(async l=>{if(s.dead)return;left++;show();const t=await hearPart(joinPcm(l));left--;if(t&&!s.dead&&field.isConnected){const was=field.value.trimEnd();hearPut(field,was+(was?' ':'')+t)}show()});
  s.stop=()=>{if(!s.dead)cut.end();stream?.getTracks().forEach(t=>t.stop());ctx?.close().catch(()=>{});show()};pill('hear','Getting ready…');
  try{await hearStart()}catch{if(mine())stopHearing(true);return toast('The speech reader could not be loaded. Check the internet and try again.')}if(!mine())return;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch(e){if(mine())stopHearing(true);return toast(e?.name==='NotFoundError'?'No microphone was found.':'Allow the microphone for this page in Chrome, then press Speak again.')}
  if(!mine())return stream.getTracks().forEach(t=>t.stop());
  try{ctx=new AudioContext({sampleRate:16000});await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP],{type:'text/javascript'})));const n=new AudioWorkletNode(ctx,'tap');n.port.onmessage=e=>{if(mine())cut.push(e.data)};ctx.createMediaStreamSource(stream).connect(n);await ctx.resume()}catch(e){console.error(e);if(mine())stopHearing(true);return toast('The microphone could not be used. Try again.')}
  show()}
function hearBox(){if(!HOST)return null;return h('label',{class:'field'},'Speak: who writes it down',h('select',{id:'hear-w',onchange(e){hearWay(e.target.value)}},[['','Automatic'],['own','The page itself, on this device (67 MB, once)'],['dev','The browser']].map(([v,t])=>h('option',{value:v,selected:v===hearWay()},t))))}
