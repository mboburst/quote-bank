'use strict';
// Small helpers for reading: find in the paper, a picture of a table or figure, read aloud, go to a page
// ---- find
const HITS={of:null,l:[]};
async function findIn(q,doc){const w=norm(q);if(w.length<2)return[];const out=[];for(let n=1;n<=doc.numPages;n++){const l=await pageLines(n,doc);if(doc!==R.doc)return[];
    l.forEach((x,i)=>{const a=normK(x.t),b=l[i+1]?normK(l[i+1].t):'',one=a.replace(/-$/,'');let k=(one+' '+b).indexOf(w);if(k<0||k>=one.length)return;out.push({p:n,y:x.y,h:x.z,t:x.t+(k+w.length>one.length&&l[i+1]?' '+l[i+1].t:'')})});if(n%8===0)await wait(0)}return out}
function flashLine(x){const e=R.pages[x.p-1]?.e;$('#hit')?.remove();if(!e)return;const px=e.offsetHeight/(R.pages[x.p-1].h||800);box.append(h('i',{id:'hit',style:`left:${e.offsetLeft+4}px;width:${e.offsetWidth-8}px;top:${e.offsetTop+x.y*e.offsetHeight-4}px;height:${x.h*px*1.25+8}px`}));setTimeout(()=>$('#hit')?.remove(),2600)}
function openFind(){if(!R.doc)return toast('Open a paper first.');let cur=-1,list=[],run=0,t;const out=h('div',{'aria-live':'polite'}),line=h('p',{class:'hint'});
  const to=i=>{if(!list.length)return;cur=(i+list.length)%list.length;const x=list[cur];if($('#side').offsetWidth>box.clientWidth*.9&&innerWidth<900)box.focus({preventScroll:true});toPage(x.p,x.y);flashLine(x);line.textContent=(cur+1)+' of '+list.length;[...out.children].forEach((b,k)=>b.classList.toggle('on',k===cur))};
  const go=async()=>{const n=++run,doc=R.doc,v=q.value;cur=-1;if(norm(v).length<2){list=[];line.textContent='';return fill(out)}line.textContent='Searching...';const l=await findIn(v,doc).catch(()=>[]);if(n!==run)return;list=l;line.textContent=l.length?l.length+(l.length===1?' place':' places'):'Not found. A scanned PDF has no text to search.';
    const mark=s=>{const i=s.toLowerCase().indexOf(v.trim().toLowerCase());return i<0?s:[s.slice(Math.max(0,i-50),i),h('b',{},s.slice(i,i+v.trim().length)),s.slice(i+v.trim().length,i+110)]};fill(out,l.slice(0,200).map((x,i)=>h('button',{class:'mk',onclick(){to(i)}},h('span',{},mark(x.t),h('small',{},'p. '+printed(x.p))))))};
  const q=h('input',{id:'findq',type:'search',autocomplete:'off',placeholder:'Word or phrase','aria-label':'Find in this paper',oninput(){clearTimeout(t);t=setTimeout(go,250)},onkeydown(e){if(e.key==='Enter'){e.preventDefault();to(cur+(e.shiftKey?-1:1))}}});
  openSide([h('h3',{},'Find in this paper'),q,h('div',{class:'row'},h('button',{class:'quiet',onclick(){to(cur-1)}},'Previous'),h('button',{class:'quiet',onclick(){to(cur+1)}},'Next'),line),out]);q.focus()}
$('#findbtn').onclick=()=>$('#side').classList.contains('open')&&$('#side h3')?.textContent==='Find in this paper'?closeSide():openFind();

// ---- a picture of a table or figure
let snip=null;
function endSnip(){snip?.remove();snip=null;$('#snip').setAttribute('aria-pressed','false')}
function startSnip(){if(!R.doc)return toast('Open a paper first.');if(snip)return endSnip();hideSel();hideBubble();closeMarks();endInk();closeSide();$('#snip').setAttribute('aria-pressed','true');const r=h('i');let a=null;
  snip=h('div',{id:'snipper',onpointerdown(e){if(!e.isPrimary)return;a=[e.clientX,e.clientY];snip.setPointerCapture?.(e.pointerId);put4(e)},onpointermove(e){if(a)put4(e)},onpointercancel(){a=null;r.hidden=true},onpointerup(e){if(!a)return;const x0=Math.min(a[0],e.clientX),x1=Math.max(a[0],e.clientX),y0=Math.min(a[1],e.clientY),y1=Math.max(a[1],e.clientY);a=null;endSnip();if(x1-x0<16||y1-y0<16)return;cutOut(x0,y0,x1,y1)}},r);
  const put4=e=>{const b=snip.getBoundingClientRect(),x=Math.min(a[0],e.clientX),y=Math.min(a[1],e.clientY);r.hidden=false;r.style.cssText=`left:${x-b.left}px;top:${y-b.top}px;width:${Math.abs(e.clientX-a[0])}px;height:${Math.abs(e.clientY-a[1])}px`};$('#rwrap').append(snip);toast('Draw a box around the table or figure.')}
async function cutOut(x0,y0,x1,y1){const q=at((x0+x1)/2,(y0+y1)/2);if(!q)return toast('Draw the box on a page.');const b=q.p.e.getBoundingClientRect(),c=v=>Math.max(0,Math.min(1,v)),L=c((x0-b.left)/b.width),T0=c((y0-b.top)/b.height),W=c((x1-b.left)/b.width)-L,H=c((y1-b.top)/b.height)-T0,doc=R.doc,ref=R.ref;
  try{const pg=await doc.getPage(q.n),v1=pg.getViewport({scale:1}),sc=Math.min(4,2400/Math.max(W*v1.width,H*v1.height)),v=pg.getViewport({scale:sc}),cv=h('canvas');cv.width=Math.max(1,Math.round(W*v.width));cv.height=Math.max(1,Math.round(H*v.height));const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);
    await pg.render({canvasContext:g,viewport:v,transform:[1,0,0,1,-L*v.width,-T0*v.height]}).promise;const blob=await new Promise(r=>cv.toBlob(r,'image/png')),src='Source: '+(ref?cite(S.refs.get(ref)):R.name)+', p. '+printed(q.n);cv.className='cutout';cv.setAttribute('role','img');cv.setAttribute('aria-label',src);
    const name=(ref?cite(S.refs.get(ref)):'figure').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase()+'-p'+printed(q.n)+'.png';
    dialog({title:'Picture from the paper',node:h('div',{},cv,h('p',{class:'hint'},src),h('div',{class:'row',style:'justify-content:flex-start'},h('button',{type:'button',class:'main',async onclick(){try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);toast('Picture copied. Paste it into Word.')}catch{toast('Copying is blocked here. Save the picture instead.')}}},'Copy picture'),h('button',{type:'button',async onclick(){if(await save(name,blob))toast('Picture saved')}},'Save as a file'),h('button',{type:'button',onclick(){copy(src,'Source')}},'Copy source'))),ok:''})}
  catch(e){console.error(e);toast('The picture could not be made. Try again.')}}
$('#snip').onclick=startSnip;

// ---- read aloud with the voice of the device
const canSay=!!(window.speechSynthesis&&window.SpeechSynthesisUtterance);let saying=0;
const voice=()=>{const v=speechSynthesis.getVoices().filter(x=>/^en/i.test(x.lang));return v.find(x=>/en[-_]GB/i.test(x.lang)&&x.localService)||v.find(x=>x.localService)||v[0]||null};
const say=(t,rate=.95,us)=>new Promise(ok=>{const u=new SpeechSynthesisUtterance(t),v=us&&speechSynthesis.getVoices().find(x=>/en[-_]US/i.test(x.lang))||voice();u.lang=v?.lang||'en-GB';if(v)u.voice=v;u.rate=rate;u.onend=()=>ok(true);u.onerror=e=>ok(e.error==='canceled'||e.error==='interrupted'?null:false);speechSynthesis.speak(u)});
// how a word sounds: American English, from the CMU dictionary
let PR=null;
async function soundOf(word){if(!PR){PR=lib('dict/pron.js').then(()=>{const m=new Map;for(const l of window.PRON.split('\n')){const i=l.indexOf(' ');m.set(l.slice(0,i),l.slice(i+1))}window.PRON=null;return m}).catch(()=>{PR=null;return new Map})}const m=await PR,l=word.toLowerCase().replace(/[’]/g,"'").split(/[\s-]+/).filter(Boolean),o=l.map(w=>m.get(w));return l.length&&l.length<6&&o.every(Boolean)?'/'+o.join(' ')+'/':''}
function sayBits(word){if(!word)return null;const s=h('span',{class:'ipa'});soundOf(word).then(t=>s.textContent=t);return h('span',{class:'snd'},s,canSay&&h('button',{type:'button',class:'quiet say','aria-label':'Listen to '+word,onclick(e){e.stopPropagation();sayWord(word)}},'Listen'))}
function sayWord(w){if(!canSay)return;stopSaying();speechSynthesis.cancel();say(w,.85,true).then(r=>{if(r===false)toast('This device has no English voice.')})}
function stopSaying(){saying++;if(canSay)speechSynthesis.cancel();const b=$('#listen');b.textContent='Listen';b.setAttribute('aria-pressed','false')}
// short pieces, because browsers stop after about 15 seconds of one text
const pieces=t=>(t.match(/[^.!?;]+[.!?;]*\s*/g)||[t]).flatMap(s=>s.length<220?[s]:s.match(/.{1,200}(?:\s|$)/g)||[s]).filter(s=>/\p{L}/u.test(s));
async function readAloud(){if(saying%2){return stopSaying()}if(!R.doc)return toast('Open a paper first.');const text=picked?tidy(picked.range.toString()):'';stopSaying();const n=saying=saying%2?saying:saying+1,doc=R.doc,b=$('#listen');b.textContent='Stop reading';b.setAttribute('aria-pressed','true');const on=()=>saying===n&&R.doc===doc;
  const read=async t=>{for(const s of pieces(t)){if(!on())return false;const r=await say(s);if(r===false){toast('This device has no English voice.');return false}if(r===null)return false}return on()};
  if(text){await read(text)}else{const c0=R.cur,e=R.pages[c0-1].e,from=Math.max(0,(box.scrollTop-e.offsetTop)/e.offsetHeight);let tail='';
    for(let p=c0;p<=doc.numPages&&on();p++){const l=(await pageLines(p,doc).catch(()=>[])).filter(x=>(p!==c0||x.y>=from-.01)&&x.y>.045&&x.y<.95&&!/^\d+$/.test(x.t)),end=l.findIndex(x=>REFHEAD.test(x.t)),t=paste([tail,...(end<0?l:l.slice(0,end)).map(x=>x.t)].filter(Boolean)),cut=end<0&&p<doc.numPages?Math.max(t.lastIndexOf('. '),t.lastIndexOf('? '))+1:t.length;tail=t.slice(cut||t.length).trim();
      if(p!==c0&&on())toPage(p);if(t&&!await read(t.slice(0,cut||t.length)))break;if(end>=0)break}}
  if(saying===n)stopSaying()}
$('#listen').hidden=!canSay;$('#listen').onpointerdown=e=>e.preventDefault();$('#listen').onclick=readAloud;if(canSay)addEventListener('pagehide',()=>speechSynthesis.cancel());

// ---- go to a page
$('#rpage').onclick=async()=>{if(!R.doc)return;const v=await dialog({title:'Go to page',fields:[{id:'p',label:'1 to '+R.pages.length,value:'',inputmode:'numeric'}],ok:'Go'}),n=parseInt(v?.p,10);if(n>=1)toPage(Math.min(n,R.pages.length))};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='f'&&vis('reader')&&R.doc&&!document.querySelector('dialog[open]')&&!$('#lock')){e.preventDefault();openFind()}else if(e.key==='Escape'&&snip)endSnip()});

// ---- speak a comment: the browser's own speech recognition writes it down
const Hear=window.SpeechRecognition||window.webkitSpeechRecognition;let hearing=null;
const spoken=(t,first)=>t.replace(/\s*\bfull stop\b/gi,'.').replace(/\s*\bquestion mark\b/gi,'?').replace(/\s*,?\s*\bcomma\b/gi,',').replace(/\s+/g,' ').replace(first?/(^|[.?!]\s+)(\p{Ll})/gu:/([.?!]\s+)(\p{Ll})/gu,(m,a,b)=>a+b.toUpperCase()).trim();
function stopHearing(drop){const s=hearing;hearing=null;if(!s)return;s.dead=!!drop;s.b.textContent='Speak';s.b.setAttribute('aria-pressed','false');try{s.r.stop()}catch{}}
function dictate(field,b){if(hearing){const same=hearing.field===field;stopHearing();if(same)return}
  if(!Hear)return void(field.focus(),toast('This browser cannot turn speech into text. Use the microphone key of your keyboard.'));
  stopSaying();const phone=/Android/i.test(navigator.userAgent),r=new Hear(),s=hearing={r,b,field,base:field.value.trim()};r.lang='en-US';r.continuous=!phone;r.interimResults=true;b.textContent='Stop';b.setAttribute('aria-pressed','true');
  const write=t=>{field.value=s.base+(s.base&&t?' ':'')+t;field.dispatchEvent(new Event('input',{bubbles:true}));field.scrollTop=field.scrollHeight;if('selectionStart'in field)field.scrollLeft=field.scrollWidth};
  r.onresult=e=>{if(s.dead||!field.isConnected)return;let t='';for(const x of e.results)t+=(t&&!/^\s/.test(x[0].transcript)?' ':'')+x[0].transcript;write(spoken(t,!s.base||/[.?!]$/.test(s.base)))};
  r.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;if(hearing===s)stopHearing();toast(e.error==='not-allowed'?(HOST?'Allow the microphone for this page in Chrome, then press Speak again.':'The microphone is blocked inside Claude. It works on the website version, or use the microphone key of your keyboard.'):e.error==='audio-capture'?'No microphone was found.':'Speech to text did not work on this device. Use the microphone key of your keyboard.')};
  // the browser stops after a pause; go on until the person presses Stop
  r.onend=()=>{if(s.dead)return;s.base=field.value.trim();if(hearing!==s)return;if(document.hidden||!field.isConnected||(s.again=(s.again||0)+1)>40)return stopHearing();setTimeout(()=>{if(hearing===s)try{r.start()}catch{stopHearing()}},150)};
  try{r.start()}catch{stopHearing();toast('Speech to text did not start. Try again.')}}
