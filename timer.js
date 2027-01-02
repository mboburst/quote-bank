'use strict';
// Pomodoro: a time to read, a short break, and again. It goes on when it is hidden, in every section, and rings at the end
// ---- the sounds are made here, so there is nothing to download. Each one: (context, output, start)
const tone=(c,o,t,f,len,vol=.5,type='sine',up=.005)=>{const g=c.createGain(),s=c.createOscillator();s.type=type;s.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+up);g.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(g);g.connect(o);s.start(t);s.stop(t+len+.05)};
const RINGS={bell:['Bell',(c,o,t)=>{for(let i=0;i<2;i++)for(const[k,v,l]of[[1,.5,3],[2.01,.25,2],[2.76,.18,1.4],[5.4,.08,.7]])tone(c,o,t+i*1.4,523*k,l,v)}],
  bowl:['Singing bowl',(c,o,t)=>{for(const[f,v,l]of[[196,.5,6],[197.3,.35,6],[531,.2,4],[1012,.08,2.5]])tone(c,o,t,f,l,v,'sine',.03)}],
  chime:['Chime',(c,o,t)=>[659,784,988,1319].forEach((f,i)=>{tone(c,o,t+i*.28,f,1.8,.4);tone(c,o,t+i*.28,f*2,.9,.1)})],
  wood:['Wood block',(c,o,t)=>[0,.22,.44,1.1,1.32,1.54].forEach(d=>{tone(c,o,t+d,880,.11,.7,'triangle',.002);tone(c,o,t+d,1320,.06,.3,'sine',.002)})],
  bird:['Bird',(c,o,t)=>[0,.32,.5,1.2,1.52,1.7].forEach((d,i)=>{const g=c.createGain(),s=c.createOscillator(),a=t+d;s.frequency.setValueAtTime(2300+i%3*250,a);s.frequency.exponentialRampToValueAtTime(3500,a+.06);s.frequency.exponentialRampToValueAtTime(2500,a+.15);g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.35,a+.02);g.gain.linearRampToValueAtTime(0,a+.16);s.connect(g);g.connect(o);s.start(a);s.stop(a+.2)})],
  clock:['Alarm clock',(c,o,t)=>{for(let i=0;i<3;i++)for(let k=0;k<4;k++)tone(c,o,t+i*.9+k*.13,1760,.1,.35,'square',.004)}]};
// ---- settings of this device, and the timer itself. The end is kept as a clock time, so nothing is lost when the page sleeps or opens again
const PO=(()=>{const d={focus:25,rest:5,rounds:4,ring:'bell',vol:.7,hide:false};try{const o=JSON.parse(localStorage.getItem('qb-timer'))||{};for(const[k,a,b]of[['focus',1,180],['rest',1,60],['rounds',1,12],['vol',.05,1]])if(o[k]>=a&&o[k]<=b)d[k]=+o[k];if(RINGS[o.ring])d.ring=o.ring;d.hide=!!o.hide;if(typeof o.dark==='boolean')d.dark=o.dark;if(o.run?.at&&Array.isArray(o.run.ends)&&o.run.ends.length)d.run=o.run}catch{}return d})();
const keepPo=()=>{try{localStorage.setItem('qb-timer',JSON.stringify(PO))}catch{}};
let AC=null,booked=[],poT=0,poPart=-1;
const sound=()=>{AC||(AC=new(window.AudioContext||window.webkitAudioContext)());if(AC.state==='suspended')AC.resume().catch(()=>{});return AC};
// rings are booked in the sound clock of the browser: it goes on also when the page itself is slowed down in the background
function book(at,key=PO.ring){const c=sound(),g=c.createGain();g.gain.value=PO.vol;g.connect(c.destination);RINGS[key][1](c,g,c.currentTime+Math.max(.03,at));booked.push(g);return g}
function unbook(){for(const g of booked)try{g.disconnect()}catch{}booked=[]}
function bookAll(){unbook();const r=PO.run;if(!r||r.left!=null)return;for(const e of r.ends){const d=(e-Date.now())/1000;if(d>0)book(d)}}
function tryRing(key){unbook();book(0,key);setTimeout(()=>{if(PO.run)bookAll()},6500)}
// with the screen off a tablet puts a silent page to sleep, and then nothing rings. So a tone far too low and soft to hear plays while the timer runs, as a music player would. It may pause music of another app, so it can be switched off
const dark=()=>PO.dark??matchMedia('(pointer:coarse)').matches;let HUM=null,humWant=false,humLost=false;
function humFile(){const r=8000,n=r*10,b=new DataView(new ArrayBuffer(44+n*2)),w=(p,t)=>[...t].forEach((c,i)=>b.setUint8(p+i,c.charCodeAt(0)));w(0,'RIFF');b.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,r,true);b.setUint32(28,r*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,n*2,true);for(let i=0;i<n;i++)b.setInt16(44+i*2,Math.round(40*Math.sin(2*Math.PI*40*i/r)),true);return new Blob([b],{type:'audio/wav'})}
function hum(m){const on=!!m&&!m.off&&dark(),ms=navigator.mediaSession;
  if(on&&!humLost&&(!HUM||HUM.paused&&!humWant)){if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;if(!HUM){HUM=new Audio(URL.createObjectURL(humFile()));HUM.loop=true;
      // stopped by a call or by music of another app: leave it, and try again when the page is looked at
      HUM.addEventListener('pause',()=>{if(humWant){humWant=false;humLost=true}})}
    humWant=true;HUM.play().catch(()=>{humWant=false;humLost=true})}
  else if(!on&&HUM&&!HUM.paused){humWant=false;HUM.pause()}
  if(!m)humLost=false;if(!ms||!HUM)return;
  if(!m||!dark()){if(ms.metadata?.album==='Quote bank timer'){ms.metadata=null;ms.playbackState='none';for(const k of['play','pause'])ms.setActionHandler(k,null)}return}
  const title=(m.focus?'Reading time':'Break')+(m.off?', paused':' until '+new Date(PO.run.ends[m.i]).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));if(ms.metadata?.title!==title&&window.MediaMetadata){ms.metadata=new MediaMetadata({title,artist:'Quote bank',album:'Quote bank timer',artwork:[{src:new URL('icon.svg',document.baseURI).href,type:'image/svg+xml'}]});for(const k of['play','pause'])ms.setActionHandler(k,()=>{const n=poNow();if(n&&n.off===(k==='play')){humLost=false;pauseTimer()}})}
  ms.playbackState=m.off?'paused':'playing'}
// ends[0] is the end of the first reading time, ends[1] of the first break, and so on
function startTimer(){const ends=[];let t=Date.now();for(let i=0;i<PO.rounds;i++){ends.push(t+=PO.focus*6e4);if(i<PO.rounds-1)ends.push(t+=PO.rest*6e4)}PO.run={at:Date.now(),ends};PO.hide=false;poPart=0;humLost=false;keepPo();bookAll();tick()}
function stopTimer(){PO.run=null;poPart=-1;unbook();keepPo();tick()}
function pauseTimer(){const r=PO.run;if(!r)return;if(r.left==null){r.left=Date.now();unbook()}else{const d=Date.now()-r.left;r.ends=r.ends.map(e=>e>r.left?e+d:e);delete r.left;bookAll()}keepPo();tick()}
function skipPart(){const r=PO.run;if(!r)return;if(r.left!=null)pauseTimer();const i=r.ends.findIndex(e=>e>Date.now()),d=r.ends[i]-Date.now();if(i<0)return;r.ends=r.ends.map((e,k)=>k<i?e:e-d);poPart=i+1;if(i===r.ends.length-1)return stopTimer();keepPo();bookAll();tick()}
const poNow=()=>{const r=PO.run;if(!r)return null;const t=r.left??Date.now(),i=r.ends.findIndex(e=>e>t);return i<0?{i:r.ends.length,over:true}:{i,s:Math.ceil((r.ends[i]-t)/1000),focus:i%2===0,round:(i>>1)+1,off:r.left!=null}};
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function tick(){clearTimeout(poT);const n=poNow();if(n?.over){const late=Date.now()-PO.run.ends.at(-1);PO.run=null;poPart=-1;keepPo();if(late<6e5){navigator.vibrate?.([200,100,200]);toast('Well done. All reading times are over.')}}
  else if(n&&poPart>=0&&n.i>poPart){navigator.vibrate?.([200,100,200]);toast(n.focus?'The break is over. Reading time '+n.round+' of '+PO.run.ends.filter((_,i)=>i%2===0).length+'.':'Time for a break of '+PO.rest+(PO.rest===1?' minute.':' minutes.'))}
  const m=poNow();if(m)poPart=m.i;drawTimer(m);hum(m);if(m&&!m.off)poT=setTimeout(tick,Math.max(200,PO.run.ends[m.i]-Date.now()-(m.s-1)*1000+15))}
// ---- the button in the reader, and the small window under it
function drawTimer(m=poNow()){const b=$('#potime');face(b,'timer',m?(m.focus?'Reading time':'Break')+', '+mmss(m.s)+' left':'Timer for reading and breaks');b.setAttribute('aria-pressed',String(!!m));b.classList.toggle('go',!!m);let t=$('.left',b);const show=m&&!PO.hide?mmss(m.s):'';if(show){t||b.append(t=h('span',{class:'left'}));t.textContent=show;t.classList.toggle('rest',!m.focus)}else t?.remove();
  const d=$('#pobox');if(d){const big=$('.big',d);if(!!big!==!!m||m&&d.dataset.s!==String([m.off,m.focus,m.round]))fillTimer(d,m);else if(big)big.textContent=mmss(m.s)}}
function fillTimer(d,m){d.dataset.s=m?String([m.off,m.focus,m.round]):'';const num=(k,label,max)=>h('label',{for:'po-'+k},label,h('span',{class:'step'},h('button',{type:'button','aria-label':'Less',onclick(){set(k,max,-1)}},'−'),h('input',{id:'po-'+k,inputmode:'numeric',autocomplete:'off',maxlength:3,value:PO[k],onfocus(e){e.target.select()},oninput(e){const v=parseInt(e.target.value,10);if(v>=1&&v<=max){PO[k]=v;keepPo()}},onchange(e){const v=parseInt(e.target.value,10);if(v>=1)PO[k]=Math.min(max,v);e.target.value=PO[k];keepPo()},onkeydown(e){if(e.key==='Enter'){e.preventDefault();e.target.blur()}}}),h('button',{type:'button','aria-label':'More',onclick(){set(k,max,1)}},'+'))),
    set=(k,max,by)=>{const s=k==='focus'?5:1;PO[k]=Math.max(1,Math.min(max,PO[k]+by*s));keepPo();fillTimer(d,null)},rounds=m&&PO.run.ends.filter((_,i)=>i%2===0).length;
  m?fill(d,h('p',{class:'hint'},(m.focus?'Reading time '+m.round+' of '+rounds:'Break')+(m.off?', paused':'')),h('p',{class:'big'},mmss(m.s)),h('div',{class:'row'},h('button',{class:'main',onclick(){PO.hide=true;keepPo();closeTimer();drawTimer()}},'Hide'),h('button',{onclick:pauseTimer},m.off?'Go on':'Pause'),h('button',{onclick:skipPart},m.focus?'To the break':'Back to reading'),h('button',{class:'quiet bad',onclick:stopTimer},'Stop')),h('p',{class:'hint'},'Hidden or not, it rings when the time is up.'))
   :fill(d,num('focus','Reading, minutes',180),num('rest','Break, minutes',60),num('rounds','How many times',12),h('div',{class:'row'},h('button',{class:'main',onclick:startTimer},'Start'),h('button',{class:'quiet',onclick(){tryRing(PO.ring)}},'Hear the sound')),h('p',{class:'hint'},'Tap a number to type your own, for example 37. You can change the sound in Settings.'))}
const outTimer=e=>{if(!e.target.closest('#pobox,#potime'))closeTimer()},closeTimer=()=>{$('#pobox')?.remove();removeEventListener('pointerdown',outTimer,true);$('#potime').setAttribute('aria-expanded','false')};
function openTimer(){if($('#pobox'))return closeTimer();const b=$('#potime'),d=h('div',{id:'pobox',role:'dialog','aria-label':'Timer',onkeydown(e){if(e.key==='Escape'){e.stopPropagation();closeTimer();b.focus()}}});$('#v-reader').append(d);fillTimer(d,poNow());const r=b.getBoundingClientRect(),v=$('#v-reader').getBoundingClientRect();d.style.top=r.bottom-v.top+4+'px';d.style.right=Math.max(8,v.right-r.right)+'px';b.setAttribute('aria-expanded','true');addEventListener('pointerdown',outTimer,true)}
$('#potime').onclick=openTimer;
// a page that was opened again needs one touch before it may make a sound
if(PO.run){poPart=poNow()?.i??-1;addEventListener('pointerdown',()=>{if(PO.run){bookAll();tick()}},{once:true,capture:true})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&PO.run){humLost=false;if(AC&&AC.state!=='running')bookAll();tick()}});
function drawRing(){const b=$('#ringbox');if(b.contains(document.activeElement))return;const vol=h('input',{id:'ring-v',type:'range',min:.05,max:1,step:.05,value:PO.vol,oninput(e){PO.vol=+e.target.value},onchange(){keepPo();tryRing(PO.ring)}});
  fill(b,h('h2',{},'Timer'),h('p',{class:'hint'},'The clock button in the Reader. Reading time, break, and again. It rings also when it is hidden.'),h('label',{class:'field'},'Sound when the time is up',h('select',{id:'ring-k',onchange(e){PO.ring=e.target.value;keepPo();tryRing(PO.ring)}},Object.entries(RINGS).map(([k,[n]])=>h('option',{value:k,selected:k===PO.ring},n)))),h('label',{class:'field vo'},h('span',{},'Loudness'),vol),h('label',{class:'chk'},h('input',{type:'checkbox',id:'ring-d',checked:dark(),onchange(e){PO.dark=e.target.checked;keepPo();humLost=false;tick()}}),' Ring also when the screen is off'),h('p',{class:'hint'},'The tablet then shows the timer like music that is playing. Music of another app may stop.'),h('div',{class:'bar left'},h('button',{onclick(){tryRing(PO.ring)}},'Hear it')))}
tick();
