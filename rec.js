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
async function startRec(){if(REC.now)return;if(!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia)return toast('This browser cannot record sound.');if(hearing)stopHearing();stopSaying();
  let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true}})}catch(e){return toast(e?.name==='NotFoundError'?'No microphone was found.':'Allow the microphone for this page in Chrome, then try again.')}if(REC.now)return st.getTracks().forEach(t=>t.stop());
  const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus',''].find(t=>!t||MediaRecorder.isTypeSupported(t)),id=newId(),at=new Date,key=recKey(),m=new MediaRecorder(st,{...(type&&{mimeType:type}),audioBitsPerSecond:48000}),r=REC.now={id,m,st,sum:0,from:Date.now(),n:0,line:Promise.resolve()};
  REC.l=[{id,key,name:at.toLocaleDateString(undefined,{day:'numeric',month:'long'})+', '+at.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}),at:at.toISOString(),sec:0,n:0,type:m.mimeType||type,live:true},...REC.l];
  m.ondataavailable=e=>{if(!e.data.size)return;const i=r.n++;r.line=r.line.then(async()=>{if(await local('put','rec-'+id+'.'+i,e.data)===null){if(!r.full){r.full=true;toast('The device could not store a part of the recording. Check the free space.')}}recSet(id,{n:i+1,sec:recSec(r)})})};
  m.onstop=async()=>{st.getTracks().forEach(t=>t.stop());await r.line;recSet(id,{live:false,sec:recSec(r)});r.lock?.release().catch(()=>{});REC.now=null;clearInterval(r.t);drawRec();toast(r.lost?'The microphone was taken away. The recording up to now is saved.':'Recording saved on this device');listRecs(true)};
  st.getAudioTracks()[0].onended=()=>{r.lost=true;stopRec()};
  m.start(4000);r.t=setInterval(drawRec,500);navigator.storage?.persist?.();wakeRec();drawRec();listRecs(true)}
// the screen stays on while it records, because a sleeping tablet may stop the page
const wakeRec=()=>{const r=REC.now;if(r)navigator.wakeLock?.request('screen').then(l=>{r.lock=l}).catch(()=>{})};document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeRec()});
function pauseRec(){const r=REC.now;if(!r)return;if(r.from){r.sum+=Date.now()-r.from;r.from=0;r.m.pause()}else{r.from=Date.now();r.m.resume()}drawRec();listRecs(true)}
function stopRec(){const r=REC.now;if(!r||r.done)return;r.done=true;if(r.from){r.sum+=Date.now()-r.from;r.from=0}r.m.stop()}
function drawRec(){const r=REC.now,b=$('#recbtn');b.setAttribute('aria-pressed',String(!!r));b.classList.toggle('on',!!r);if(!r)return pill('rec');const t=(r.from||r.done?'Recording ':'Paused ')+mmss(recSec(r)),p=$('#pills [data-n=rec]');if(p?.dataset.s===String(!!r.from))$('span',p).textContent=t;else{pill('rec',h('i',{class:'red'}),h('span',{},t),h('button',{onclick:pauseRec},r.from?'Pause':'Go on'),h('button',{class:'main',onclick:stopRec},'Stop'));$('#pills [data-n=rec]').dataset.s=String(!!r.from);$('#pills [data-n=rec]').removeAttribute('role')}}
let recAll=false,playing=null;
function listRecs(only){if(only&&!($('#side').classList.contains('open')&&$('#marklist .recs')))return;const key=recKey(),all=REC.l,l=all.filter(x=>recAll||x.key===key);playing&&URL.revokeObjectURL(playing);playing=null;
  openSide([h('h3',{class:'recs'},'Voice recordings'),h('div',{class:'row'},REC.now?h('button',{class:'main',onclick:stopRec},'Stop and save'):h('button',{class:'main',onclick:startRec},'Record')),h('p',{class:'hint'},'Recordings stay on this device. They are not in the backup or the sync, so save the important ones as a file.'),
    all.some(x=>x.key!==key)&&h('div',{class:'swrow'},[[false,key?'Only here':'Without a paper'],[true,'All recordings']].map(([v,t])=>h('button',{class:'opt','aria-pressed':String(recAll===v),onclick(){recAll=v;listRecs()}},t))),
    l.map(x=>{const pl=h('div'),live=x.live&&REC.now?.id===x.id;return h('div',{class:'mkrow rec'},h('b',{},x.name),h('p',{class:'hint'},live?'Recording now':mmss(x.sec||0)+(recAll?', '+recPlace(x.key):'')),!live&&pl,!live&&h('div',{class:'acts'},h('button',{class:'quiet',async onclick(){const b=await recBlob(x);if(!b)return toast('The sound of this recording is no longer on this device.');if(playing)URL.revokeObjectURL(playing);playing=URL.createObjectURL(b);$$('#marklist audio').forEach(a=>a.remove());const a=h('audio',{controls:true,src:playing});
          // the length is missing in what a browser records. Looking for the end finds it
          a.onloadedmetadata=()=>{if(a.duration===Infinity){a.ontimeupdate=()=>{a.ontimeupdate=null;a.currentTime=0;a.play().catch(()=>{})};a.currentTime=1e7}else a.play().catch(()=>{})};fill(pl,a)}},'Play'),
        h('button',{class:'quiet',async onclick(){const v=await dialog({title:'Name of the recording',fields:[{id:'t',label:'Name',value:x.name}]});if(v?.t){recSet(x.id,{name:v.t.slice(0,120)});listRecs(true)}}},'Rename'),h('button',{class:'quiet',async onclick(){const b=await recBlob(x);if(!b)return toast('The sound of this recording is no longer on this device.');save((x.name+' '+recPlace(x.key)).replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,80)+(/mp4/.test(x.type)?'.m4a':/ogg/.test(x.type)?'.ogg':'.webm'),b)}},'Save as a file'),
        h('button',{class:'quiet bad',async onclick(){if(await dialog({title:'Delete this recording?',text:x.name+', '+mmss(x.sec||0)+'. It cannot come back.',ok:'Delete',bad:true})){await recDrop(x);listRecs(true)}}},'Delete')))}),
    !l.length&&h('p',{},'Nothing recorded '+(key?'here':'')+' yet.')])}
$('#recbtn').hidden=!HOST;$('#recbtn').onclick=()=>$('#side').classList.contains('open')&&$('#marklist .recs')?closeSide():listRecs();
// a recording that was cut off by a closed page is kept up to its last piece
for(const x of REC.l)if(x.live)recSet(x.id,{live:false});
addEventListener('beforeunload',e=>{if(REC.now)e.preventDefault()});
