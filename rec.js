'use strict';
// Voice recorder for reading and for notes. A recording stays on this device: it is never sent or synced.
// It is stored piece by piece while it runs, so a closed page loses only the last seconds.
const REC={now:null,get l(){try{const l=JSON.parse(localStorage.getItem('qb-recs'));return Array.isArray(l)?l:[]}catch{return[]}},set l(v){try{localStorage.setItem('qb-recs',JSON.stringify(v))}catch{}}};
const recKey=()=>refNow()==='_tmp'?'':refNow();
const recSet=(id,p)=>{REC.l=REC.l.map(x=>x.id===id?{...x,...p}:x)};
const recPlace=k=>!k?'No paper or note':k.startsWith('note-')?S.notes.get(k.slice(5))?.title||'A note that was deleted':S.refs.has(k)?cite(S.refs.get(k)):'A paper that was removed';
async function recBlob(x){const l=[];for(let i=0;i<x.n;i++){const b=await local('get','rec-'+x.id+'.'+i);if(b)l.push(b)}return l.length?new Blob(l,{type:x.type||'audio/webm'}):null}
async function recDrop(x){for(let i=0;i<=x.n;i++)await local('delete','rec-'+x.id+'.'+i);REC.l=REC.l.filter(y=>y.id!==x.id)}
const recSec=r=>Math.round((r.sum+(r.from?Date.now()-r.from:0))/1000);
async function startRec(){if(REC.now)return;endReplay();if(!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia)return toast('This browser cannot record sound.');if(hearing)stopHearing();stopSaying();
  let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true}})}catch(e){return toast(e?.name==='NotFoundError'?'No microphone was found.':'Allow the microphone for this page in Chrome, then try again.')}if(REC.now)return st.getTracks().forEach(t=>t.stop());
  const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus',''].find(t=>!t||MediaRecorder.isTypeSupported(t)),id=newId(),at=new Date,key=recKey(),m=new MediaRecorder(st,{...(type&&{mimeType:type}),audioBitsPerSecond:48000}),r=REC.now={id,m,st,sum:0,from:Date.now(),n:0,line:Promise.resolve()};
  REC.l=[{id,key,name:at.toLocaleDateString(undefined,{day:'numeric',month:'long'})+', '+at.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}),at:at.toISOString(),sec:0,n:0,type:m.mimeType||type,live:true},...REC.l];
  m.ondataavailable=e=>{if(!e.data.size)return;const i=r.n++;r.line=r.line.then(async()=>{if(await local('put','rec-'+id+'.'+i,e.data)===null){if(!r.full){r.full=true;toast('The device could not store a part of the recording. Check the free space.')}}recSet(id,{n:i+1,sec:recSec(r)})})};
  m.onstop=async()=>{st.getTracks().forEach(t=>t.stop());await r.line;recSet(id,{live:false,sec:recSec(r)});r.lock?.release().catch(()=>{});REC.now=null;clearInterval(r.t);drawRec();toast(r.lost?'The microphone was taken away. The recording up to now is saved.':'Recording saved on this device');listRecs(true)};
  st.getAudioTracks()[0].onended=()=>{r.lost=true;stopRec()};
  // where each part of the sound began on the clock: a pause makes a new part
  const segs=[[r.from,0]];r.part=()=>{segs.push([r.from,r.sum]);recSet(id,{segs})};m.onstart=()=>{if(!r.sum&&r.from){segs[0][0]=r.from=Date.now()}recSet(id,{segs})};
  m.start(4000);r.t=setInterval(drawRec,500);navigator.storage?.persist?.();wakeRec();drawRec();listRecs(true)}
// the screen stays on while it records, because a sleeping tablet may stop the page
const wakeRec=()=>{const r=REC.now;if(r)navigator.wakeLock?.request('screen').then(l=>{r.lock=l}).catch(()=>{})};document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeRec()});
function pauseRec(){const r=REC.now;if(!r)return;if(r.from){r.sum+=Date.now()-r.from;r.from=0;r.m.pause()}else{r.from=Date.now();r.m.resume();r.part()}drawRec();listRecs(true)}
function stopRec(){const r=REC.now;if(!r||r.done)return;r.done=true;if(r.from){r.sum+=Date.now()-r.from;r.from=0}r.m.stop()}
function drawRec(){const r=REC.now,b=$('#recbtn');b.setAttribute('aria-pressed',String(!!r));b.classList.toggle('on',!!r);if(!r)return pill('rec');const t=(r.from||r.done?'Recording ':'Paused ')+mmss(recSec(r)),p=$('#pills [data-n=rec]');if(p?.dataset.s===String(!!r.from))$('span',p).textContent=t;else{pill('rec',h('i',{class:'red'}),h('span',{},t),h('button',{onclick:pauseRec},r.from?'Pause':'Go on'),h('button',{class:'main',onclick:stopRec},'Stop'));$('#pills [data-n=rec]').dataset.s=String(!!r.from);$('#pills [data-n=rec]').removeAttribute('role')}}
let recAll=false;
function listRecs(only){if(only&&!($('#side').classList.contains('open')&&$('#marklist .recs')))return;const key=recKey(),all=REC.l,l=all.filter(x=>recAll||x.key===key||key&&wroteIn(x,key));
  openSide([h('h3',{class:'recs'},'Voice recordings'),h('div',{class:'row'},REC.now?h('button',{class:'main',onclick:stopRec},'Stop and save'):h('button',{class:'main',onclick:startRec},'Record')),h('p',{class:'hint'},'Recordings stay on this device. They are not in the backup or the sync, so save the important ones as a file.'),
    all.some(x=>x.key!==key)&&h('div',{class:'swrow'},[[false,key?'Only here':'Without a paper'],[true,'All recordings']].map(([v,t])=>h('button',{class:'opt','aria-pressed':String(recAll===v),onclick(){recAll=v;listRecs()}},t))),
    l.map(x=>{const live=x.live&&REC.now?.id===x.id;return h('div',{class:'mkrow rec'},h('b',{},x.name),h('p',{class:'hint'},live?'Recording now':mmss(x.sec||0)+(recAll||x.key!==key?', '+recPlace(x.key):'')),!live&&h('div',{class:'acts'},h('button',{class:'quiet',onclick(){replay(x)}},'Play'),
        h('button',{class:'quiet',async onclick(){const v=await dialog({title:'Name of the recording',fields:[{id:'t',label:'Name',value:x.name}]});if(v?.t){recSet(x.id,{name:v.t.slice(0,120)});listRecs(true)}}},'Rename'),h('button',{class:'quiet',async onclick(){const b=await recBlob(x);if(!b)return toast('The sound of this recording is no longer on this device.');save((x.name+' '+recPlace(x.key)).replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,80)+(/mp4/.test(x.type)?'.m4a':/ogg/.test(x.type)?'.ogg':'.webm'),b)}},'Save as a file'),
        h('button',{class:'quiet bad',async onclick(){if(await dialog({title:'Delete this recording?',text:x.name+', '+mmss(x.sec||0)+'. It cannot come back.',ok:'Delete',bad:true})){if(RP?.x.id===x.id)endReplay();await recDrop(x);listRecs(true)}}},'Delete')))}),
    !l.length&&h('p',{},'Nothing recorded '+(key?'here':'')+' yet.')])}

// ---- listening again: what was written during the recording is faint, and gets its colour back at the moment it was written
let RP=null;
// a moment on the clock as a place in the sound, or null when it was not during this recording. What was written in a pause belongs to its end
function recPos(x,t){if(!t)return null;const g=x.segs?.length?x.segs:[[Date.parse(x.at),0]];if(t<g[0][0]-300)return null;let i=g.length-1;while(i>0&&t<g[i][0])i--;const o=(g[i][1]+Math.max(0,t-g[i][0]))/1000;if(i<g.length-1)return Math.min(o,g[i+1][1]/1000);return o>(x.sec||0)+1?null:Math.min(o,x.sec||0)}
const timesOf=key=>[...[...S.ink.values()].filter(k=>k.ref===key).flatMap(k=>unpack(k).map(s=>({t:s.t,p:k.p,y:s.a[1]/1000}))),...[...S.marks.values()].filter(m=>m.ref===key&&m.at).map(m=>({t:Date.parse(m.at),p:m.hl[0]?.p,y:m.hl[0]?.r[0]?.[1]||0,part:true}))];
const wroteIn=(x,key)=>timesOf(key).some(z=>recPos(x,z.t)!=null);
function replayPaint(only){if(!RP)return;const now=RP.now()+.1,one=(el,t)=>{let o=RP.pos.get(t);if(o===undefined)RP.pos.set(t,o=recPos(RP.x,t));const v=o==null?'':o>now?'dim':'lit';if((el._rp||'')===v)return;el.classList.remove('dim','lit');if(v)el.classList.add(v);el._rp=v};
  R.pages.forEach((p,i)=>{if(!p.ink||only&&only!==i+1)return;for(const l of p.lines||[])one(l.el,l.t);for(const e of[...p.hl?.children||[],...p.gm?.children||[]])if(e.dataset.at)one(e,+e.dataset.at)})}
// goes to the page where something was just written, unless the person is looking around
function replayFollow(){const key=openKey(),now=RP.now();if(!key||Date.now()-RP.moved<6000)return;let best=null,bo=RP.at;for(const z of timesOf(key)){const o=recPos(RP.x,z.t);if(o!=null&&o<=now&&o>bo){bo=o;best=z}}RP.at=now;if(!best?.p)return;const p=R.pages[best.p-1];if(!p)return;const f=best.part?best.y:best.y*p.w/p.h,y=p.e.offsetTop+f*p.e.offsetHeight;if(y<box.scrollTop+10||y>box.scrollTop+box.clientHeight-90)toPage(best.p,f)}
function replayTap(q){if(!RP)return false;const x=q.x*1000,y=q.y*1000*q.p.h/q.p.w,k=S.ink.get(hitInk(q)),m=S.marks.get(hitMark(q));let t=m?Date.parse(m.at):0;if(k){const l=unpack(k);t=(l.find(s=>nearStroke(dense(s.a),x,y,14))||l[0]).t}const o=recPos(RP.x,t);if(o==null)return false;RP.seek(Math.max(0,o-4));RP.a.play().catch(()=>{});return true}
function endReplay(){const r=RP;if(!r)return;RP=null;clearInterval(r.t);r.a.pause();r.a.removeAttribute('src');URL.revokeObjectURL(r.url);pill('play');for(const p of R.pages)for(const e of[...(p.lines||[]).map(l=>l.el),...(p.hl?.children||[]),...(p.gm?.children||[])]){e.classList.remove('dim','lit');e._rp=''}}
async function replay(x){if(REC.now)return toast('Stop the recording first.');const b=await recBlob(x);if(!b)return toast('The sound of this recording is no longer on this device.');endReplay();stopSaying();if(hearing)stopHearing();
  const here=openKey();if(x.key&&x.key!==here&&!(here&&wroteIn(x,here))&&(x.key.startsWith('note-')?S.notes.has(x.key.slice(5)):S.refs.has(x.key)&&S.reading.get(x.key)?.name))await openRef(x.key);closeSide();
  const a=new Audio(),url=URL.createObjectURL(b),len=()=>Number.isFinite(a.duration)&&a.duration||x.sec||1,r={x,a,url,pos:new Map,at:-1,moved:0,ready:false,hold:false,now:()=>r.ready?a.currentTime:0,seek(v){if(!r.ready)return;a.currentTime=Math.min(v,len());r.at=v-.01;r.moved=0;show()}};RP=r;
  const go=h('button',{class:'main ib',onclick(){a.paused?a.play().catch(()=>{}):a.pause()}}),bar=h('input',{type:'range',min:0,max:len(),step:.1,value:0,'aria-label':'Place in the recording',oninput(){r.seek(+bar.value)}}),time=h('span',{class:'hint'}),sp=h('button',{class:'quiet','aria-label':'Speed',title:'Speed',onclick(){a.playbackRate=a.playbackRate>=2?1:a.playbackRate+.25*(a.playbackRate>=1.5?2:1);sp.textContent=a.playbackRate+'×'}},'1×');
  const show=()=>{if(RP!==r)return;const n=a.paused?'Play':'Pause';if(go.title!==n)face(go,a.paused?'play':'pause',n);bar.max=len();if(document.activeElement!==bar||!a.paused)bar.value=r.now();time.textContent=mmss(Math.floor(r.now()))+' / '+mmss(Math.round(len()));replayPaint()},back=h('button',{class:'quiet ib',onclick(){r.seek(Math.max(0,a.currentTime-10))}});face(back,'back','Back 10 seconds');
  pill('play',go,back,bar,time,sp,h('button',{class:'quiet','aria-label':'Close the player',title:'Close',onclick:endReplay},'×'));$('#pills [data-n=play]').removeAttribute('role');
  a.onplay=a.onpause=a.onseeked=a.onended=show;a.onerror=()=>{if(RP===r){endReplay();toast('This recording could not be played.')}};r.t=setInterval(()=>{if(!r.ready||a.paused)return;show();replayFollow()},120);
  // the length is missing in what a browser records. Looking for the end finds it
  const begin=()=>{if(RP!==r)return;r.ready=true;show();a.play().catch(show);if(!localStorage.getItem('qb-replay')&&openKey()&&wroteIn(x,openKey())){try{localStorage.setItem('qb-replay','1')}catch{}toast('Tap something you wrote to hear that moment.')}};
  a.onloadedmetadata=()=>{if(a.duration!==Infinity)return begin();a.ontimeupdate=()=>{a.ontimeupdate=null;a.addEventListener('seeked',begin,{once:true});a.currentTime=0};a.currentTime=1e7};show();a.src=url}
for(const n of['wheel','touchmove'])box.addEventListener(n,()=>{if(RP)RP.moved=Date.now()},{passive:true});
$('#recbtn').hidden=!HOST;$('#recbtn').onclick=()=>$('#side').classList.contains('open')&&$('#marklist .recs')?closeSide():listRecs();
// a recording that was cut off by a closed page is kept up to its last piece
for(const x of REC.l)if(x.live)recSet(x.id,{live:false});
addEventListener('beforeunload',e=>{if(REC.now)e.preventDefault()});
