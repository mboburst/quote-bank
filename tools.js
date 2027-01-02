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

// ---- a question about a part of the page, for Claude, Gemini or another app. No page can attach a picture there by itself, so the question stands on the picture: one paste brings both
// short questions to choose from. Each one names a length and forbids the rest, because otherwise the answer is a lecture
const ASKEND=' Keep the economics terms correct and consistent. Only about this part: no introduction, no headings, no background, no follow-up question.';
const ASKS=[['Explain','Explain this in simple, plain English. Start with the main point in one sentence, then explain only what is needed to understand it. Say in a few words what a difficult term means. Use one short example at most, from the same topic, and link it back to the main point. At most 120 words.'+ASKEND],
  ['Main point','Give me only the main point of this, in 2 or 3 short, simple sentences.'+ASKEND],
  ['Example','Start with the main point of this in one sentence. Then give only one short example, from the same topic, with simple made-up numbers, and end with what it shows about the main point. At most 100 words.'+ASKEND],
  ['Terms','List only the difficult economics terms in this, at most 6. One line for each: the term, then what it means here in simple English. Nothing else.'],
  ['Table or formula','Help me read this table, figure or formula: what it measures and in which units, what the symbols or columns mean, and the one main result. Short points, at most 120 words.'+ASKEND]],ASKQ=ASKS[0][1];
function askPicture(cv,q,src){const w=Math.max(cv.width,1000),f=Math.round(w/34),pad=Math.round(f*.8),c=h('canvas'),g=c.getContext('2d'),font='600 '+f+'px system-ui,sans-serif',small=Math.round(f*.7),sf=small+'px system-ui,sans-serif';
  const wrap=(s,fo)=>{const o=[];g.font=fo;for(const part of s.split('\n')){let l='';for(const x of part.split(/\s+/)){const t=l?l+' '+x:x;if(l&&g.measureText(t).width>w-2*pad){o.push(l);l=x}else l=t}o.push(l)}return o},lines=wrap(q,font),foot=wrap(src,sf);
  const top=pad*2+lines.length*Math.round(f*1.35);c.width=w;c.height=top+cv.height+foot.length*Math.round(small*1.35)+pad*2;g.fillStyle='#fff';g.fillRect(0,0,w,c.height);g.fillStyle='#e6f2ea';g.fillRect(0,0,w,top-Math.round(pad/2));g.fillStyle='#111';g.textBaseline='top';g.font=font;lines.forEach((l,i)=>g.fillText(l,pad,pad*.8+i*Math.round(f*1.35)));
  g.drawImage(cv,Math.round((w-cv.width)/2),top);g.fillStyle='#555';g.font=sf;foot.forEach((l,i)=>g.fillText(l,pad,top+cv.height+pad+i*Math.round(small*1.35)));return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('picture')),'image/png'))}
// the other side should know the paper: who, when, its title and where it came out
function fullSource(ref,n){const r=ref&&S.refs.get(ref);return r?.title?'Source: '+cite(r)+'. “'+r.title.slice(0,220)+'”'+(r.venue?', '+r.venue.slice(0,90):'')+', p. '+printed(n):''}
/** the words inside the box: Claude takes them from the link, so there the question is complete without the picture too */
async function partText(doc,n,[L,T0,W,H]){try{const v=(await doc.getPage(n)).getViewport({scale:1}),x0=L*v.width,x1=(L+W)*v.width;return(await pageLines(n,doc)).filter(l=>{const y=l.y+l.z/2/v.height;return y>T0&&y<T0+H&&Math.min(x1,l.x+l.w)-Math.max(x0,l.x)>Math.min(l.w,x1-x0)*.4}).map(l=>l.t).join('\n').slice(0,1800)}catch{return''}}
function askPart(cv,src,words){const q=h('textarea',{id:'askq',rows:4,'aria-label':'Your question',oninput(){mark()}}),picks=ASKS.map(([n,t])=>h('button',{type:'button',onclick(){q.value=t;mark();text()}},n)),mark=()=>picks.forEach((b,i)=>b.setAttribute('aria-pressed',String(q.value.trim()===ASKS[i][1])));q.value=S.settings.askq||ASKQ;mark();const say=h('p',{class:'hint',role:'status'},'Choose a question or write your own. “Copy for AI” copies it with the picture and the source, and closes this box: tap the small Gemini, paste and send.');
  const text=()=>{const t=q.value.trim().slice(0,600)||ASKQ;if(t!==(S.settings.askq||ASKQ))setting({askq:t===ASKQ?null:t});return t},whole=t=>t+'\n\n'+src+(words?'\n\nText of this part:\n'+words:'');
  // Gemini: kept as it was first made, because only this way did it open in the small window of the tablet. A plain link, and a link that names the app, both opened a large page. The picture carries the question and the source
  const open=(who,url)=>h('button',{type:'button','data-ask':who,async onclick(e){const b=e.currentTarget;b.disabled=true;let ok=false;const t=text();try{const pic=await askPicture(cv,t,src);await Promise.race([navigator.clipboard.write([new ClipboardItem({'image/png':pic})]),new Promise((_,no)=>setTimeout(()=>no(Error('slow')),2500))]);ok=true}catch(err){console.warn('ask',err)}
    b.disabled=false;if(!ok){say.textContent='The picture could not be copied here. Press “Save as a file” and attach it in '+who+'.';return}toast('Copied. Paste it in '+who+'.');const a=ext(url(t),who);a.hidden=true;document.body.append(a);a.click();a.remove()}},'Open '+who);
  const gem=open('Gemini',()=>'https://gemini.google.com/app');
  const only=h('button',{type:'button','data-ask':'text',async onclick(){try{await navigator.clipboard.writeText(whole(text()));toast('Text copied. Tap the small Gemini and paste.')}catch(err){console.warn('ask',err);toast('The text could not be copied here.')}}},'Copy text');
  // the same picture as for Gemini, and nothing opens: for a small window that is open already
  const ready=h('button',{type:'button','data-ask':'ready',async onclick(){ready.disabled=true;try{const pic=await askPicture(cv,text(),src);await navigator.clipboard.write([new ClipboardItem({'image/png':pic})]);$('#dlg').close();toast('Ready. Tap the small Gemini and paste.')}catch(err){console.warn('ask',err);toast('The picture could not be copied here.')}ready.disabled=false}},'Copy for AI');
  // Claude reads the text from the link and gets the picture by the clipboard: first the copy, then the page, because a page in the background may not copy
  const cla=h('button',{type:'button','data-ask':'Claude',async onclick(){cla.disabled=true;let ok=false;const t=text();try{await Promise.race([askPicture(cv,t,src).then(p=>navigator.clipboard.write([new ClipboardItem({'image/png':p})])),new Promise((_,no)=>setTimeout(()=>no(Error('slow')),2500))]);ok=true}catch(err){console.warn('ask',err)}
    cla.disabled=false;toast(ok?'Picture copied. Paste it in Claude.':'The picture could not be copied here. Claude opens with the text.');const a=ext('https://claude.ai/new?q='+encodeURIComponent(whole(t)),'Claude');a.hidden=true;document.body.append(a);a.click();a.remove()}},'Open Claude');
  return h('div',{class:'askbox'},h('h4',{},'Ask about it'),h('div',{class:'row asks',role:'group','aria-label':'Ready questions'},picks),q,h('div',{class:'row',style:'justify-content:flex-start'},gem,cla,only,ready),say)}

// ---- a picture of a table or figure
let snip=null;
function endSnip(){snip?.remove();snip=null;$('#snip').setAttribute('aria-pressed','false')}
function startSnip(){if(!R.doc)return toast('Open a paper first.');if(snip)return endSnip();hideSel();hideBubble();closeMarks();endInk();closeSide();$('#snip').setAttribute('aria-pressed','true');const r=h('i');let a=null;
  snip=h('div',{id:'snipper',onpointerdown(e){if(!e.isPrimary)return;a=[e.clientX,e.clientY];snip.setPointerCapture?.(e.pointerId);put4(e)},onpointermove(e){if(a)put4(e)},onpointercancel(){a=null;r.hidden=true},onpointerup(e){if(!a)return;const x0=Math.min(a[0],e.clientX),x1=Math.max(a[0],e.clientX),y0=Math.min(a[1],e.clientY),y1=Math.max(a[1],e.clientY);a=null;endSnip();if(x1-x0<16||y1-y0<16)return;cutOut(x0,y0,x1,y1)}},r);
  const put4=e=>{const b=snip.getBoundingClientRect(),x=Math.min(a[0],e.clientX),y=Math.min(a[1],e.clientY);r.hidden=false;r.style.cssText=`left:${x-b.left}px;top:${y-b.top}px;width:${Math.abs(e.clientX-a[0])}px;height:${Math.abs(e.clientY-a[1])}px`};$('#rwrap').append(snip);toast('Draw a box around a table, a figure or some text.')}
async function cutOut(x0,y0,x1,y1){const q=at((x0+x1)/2,(y0+y1)/2);if(!q)return toast('Draw the box on a page.');const b=q.p.e.getBoundingClientRect(),c=v=>Math.max(0,Math.min(1,v)),L=c((x0-b.left)/b.width),T0=c((y0-b.top)/b.height),W=c((x1-b.left)/b.width)-L,H=c((y1-b.top)/b.height)-T0,doc=R.doc,ref=R.ref;
  try{const pg=await doc.getPage(q.n),v1=pg.getViewport({scale:1}),sc=Math.min(4,2400/Math.max(W*v1.width,H*v1.height)),v=pg.getViewport({scale:sc}),cv=h('canvas');cv.width=Math.max(1,Math.round(W*v.width));cv.height=Math.max(1,Math.round(H*v.height));const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);
    await pg.render({canvasContext:g,viewport:v,transform:[1,0,0,1,-L*v.width,-T0*v.height]}).promise;const blob=await new Promise(r=>cv.toBlob(r,'image/png')),src='Source: '+(ref?cite(S.refs.get(ref)):R.name)+', p. '+printed(q.n);cv.className='cutout';cv.setAttribute('role','img');cv.setAttribute('aria-label',src);
    const words=await partText(doc,q.n,[L,T0,W,H]),name=(ref?cite(S.refs.get(ref)):'figure').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase()+'-p'+printed(q.n)+'.png';
    dialog({title:'Picture from the paper',node:h('div',{},cv,h('p',{class:'hint'},src),h('div',{class:'row',style:'justify-content:flex-start'},h('button',{type:'button',class:'main',async onclick(){try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);toast('Picture copied. Paste it where you need it.')}catch{toast('Copying is blocked here. Save the picture instead.')}}},'Copy picture'),h('button',{type:'button',async onclick(){if(await save(name,blob))toast('Picture saved')}},'Save as a file'),h('button',{type:'button',onclick(){copy(src,'Source')}},'Copy source')),askPart(cv,fullSource(ref,q.n)||src,words)),ok:''})}
  catch(e){console.error(e);toast('The picture could not be made. Try again.')}}
$('#snip').onclick=startSnip;

// ---- read aloud with the voice of the device
const canSay=!!(window.speechSynthesis&&window.SpeechSynthesisUtterance),canTalk=canSay||!!HOST;let saying=0,reading=false;const devHush=()=>{if(canSay)speechSynthesis.cancel()},hushNow=()=>{devHush();ownHush();wordAu?.pause()};
// the voice, speed and tone are kept on this device, because every device has its own voices
const VO=(()=>{const d={v:'',rate:1,pitch:1,w:'us'};try{const o=JSON.parse(localStorage.getItem('qb-voice'))||{};if(typeof o.v==='string')d.v=o.v;if(['us','gb','same'].includes(o.w))d.w=o.w;for(const k of['rate','pitch'])if(o[k]>=.5&&o[k]<=2)d[k]=+o[k]}catch{}return d})();
let redo1=false;
const voKey=v=>v.voiceURI+'|'+v.lang,voices=()=>canSay?[...new Map(speechSynthesis.getVoices().filter(x=>/^en/i.test(x.lang)).map(v=>[voKey(v),v])).values()]:[];
const setVo=(o,again=true)=>{Object.assign(VO,o);try{localStorage.setItem('qb-voice',JSON.stringify(VO))}catch{}drawRate();if(!again||!reading)return;if('rate'in o&&ownRate())return;redo1=true;hushNow()};
const voice=us=>{const v=voices(),mine=v.find(x=>voKey(x)===VO.v);return mine||us&&v.find(x=>/en[-_]US/i.test(x.lang))||v.find(x=>/en[-_]GB/i.test(x.lang)&&x.localService)||v.find(x=>x.localService)||v[0]||null};
const say=(t,rate=VO.rate,us)=>ownSid()!=null?sayOwn(t,rate,us):devSay(t,rate,us);
const devSay=(t,rate=VO.rate,us)=>!canSay?Promise.resolve(false):new Promise(ok=>{const u=new SpeechSynthesisUtterance(t),v=typeof us==='string'?null:us?.lang?us:voice(us);u.lang=(v?.lang||(typeof us==='string'?us:'en-GB')).replace('_','-');if(v)u.voice=v;u.rate=rate;u.pitch=VO.pitch;u.onend=()=>ok(true);u.onerror=e=>ok(e.error==='canceled'||e.error==='interrupted'?null:false);speechSynthesis.speak(u)});
const SPEEDS=[.7,.85,1,1.2,1.5,1.8,2],speedName=r=>(+r.toFixed(2))+'×';
function drawRate(){const b=$('#rate');b.hidden=!reading;b.textContent=speedName(VO.rate);b.setAttribute('aria-label','Reading speed '+speedName(VO.rate)+'. Tap for the next one')}
const voLabel=v=>{let r='';try{r=new Intl.DisplayNames('en',{type:'region'}).of((v.lang.split(/[-_]/)[1]||'').toUpperCase())}catch{}const n=v.name.replace(/^Microsoft /,'').replace(/ Online \(Natural\)/,'').replace(/ - English.*$/,'').trim();return[r||v.lang,n+(v.localService?'':', needs internet')]};
function drawVoice(){const box=$('#voicebox');if(!canTalk)return fill(box);if(box.contains(document.activeElement)&&box.querySelector('select')?.options.length>1)return;
  const l=voices(),by=new Map;for(const v of l){const[r,n]=voLabel(v);if(!by.has(r))by.set(r,[]);const g=by.get(r),same=g.filter(x=>x[2]===n).length;g.push([voKey(v),n+(same?' '+(same+1):''),n])}
  const try1=()=>{stopSaying();say('Trade costs remain high in landlocked countries. This is how your papers will sound.').then(r=>{if(r===false)toast('This voice does not work on this device. Choose another one.')})};
  const range=(id,label,k,min,max,show)=>{const o=h('output',{},show(VO[k]));return h('label',{class:'field vo'},h('span',{},label,' ',o),h('input',{id,type:'range',min,max,step:.05,value:VO[k],oninput(e){o.textContent=show(+e.target.value)},onchange(e){setVo({[k]:+e.target.value});if(!reading)try1()}}))};
  const opt=([k,n])=>h('option',{value:k,selected:k===VO.v},n),own=ownList();
  fill(box,h('h2',{},'Reading aloud'),h('p',{class:'hint'},'For the Listen buttons. Kept on this device.'),
    l.length||own.length?h('label',{class:'field'},'Voice',h('select',{id:'vo-v',onchange(e){setVo({v:e.target.value});if(!reading)try1()}},h('option',{value:''},'Automatic'),own.map(([g,o])=>h('optgroup',{label:g},o.map(opt))),[...by].sort((a,b)=>a[0].localeCompare(b[0])).map(([r,g])=>h('optgroup',{label:own.length?'This device: '+r:r},g.map(opt))))):h('p',{},'This device shows no English voice to the page. Add one in the text-to-speech settings of the device, then open this page again.'),
    own.length>0&&h('p',{class:'hint'},'The voices with an accent are made on this device. They need one download of about 90 MB, then they work without internet. With them the speed always changes. Some voices of a device ignore it.'),
    h('label',{class:'field'},'Accent for single words',h('select',{id:'vo-w',onchange(e){setVo({w:e.target.value},false);sayWord('schedule')}},[['us','American'],['gb','British'],['same','The voice above']].map(([k,t])=>h('option',{value:k,selected:k===VO.w},t)))),NET&&h('p',{class:'hint'},'A word is played from a recording in the free dictionary dictionaryapi.dev when there is one. Only that word is sent.'),
    range('vo-r','Speed','rate',.5,2,speedName),range('vo-p','Tone','pitch',.5,1.5,p=>p<.9?'lower':p>1.1?'higher':'normal'),
    h('div',{class:'bar left'},h('button',{class:'main',onclick:try1},'Try it'),h('button',{class:'quiet',onclick(){setVo({v:'',rate:1,pitch:1,w:'us'});document.activeElement?.blur();drawVoice()}},'Back to normal')),
    l.some(v=>!v.localService)&&h('p',{class:'hint'},'A voice that needs internet sends the text to the company that makes it.'),hearBox())}
if(canSay)speechSynthesis.addEventListener?.('voiceschanged',()=>{if(!$('#v-backup').hidden)drawVoice()});
$('#rate').onclick=()=>{const n=SPEEDS.find(x=>x>VO.rate+.01)||SPEEDS[0];setVo({rate:n});if(vis('backup'))drawVoice();if(HOST&&ownSid()==null&&slowTold++<2)toast('Does the speed stay the same? Then this voice ignores it. The new voices do not.','Choose a voice',()=>{stopSaying();go('backup')})};let slowTold=0;

// how a word sounds: American English, from the CMU dictionary
let PR=null;
async function soundOf(word){if(!PR){PR=lib('dict/pron.js').then(()=>{const m=new Map;for(const l of window.PRON.split('\n')){const i=l.indexOf(' ');m.set(l.slice(0,i),l.slice(i+1))}window.PRON=null;return m}).catch(()=>{PR=null;return new Map})}const m=await PR,l=word.toLowerCase().replace(/[’]/g,"'").split(/[\s-]+/).filter(Boolean),o=l.map(w=>m.get(w));return l.length&&l.length<6&&o.every(Boolean)?'/'+o.join(' ')+'/':''}
function sayBits(word){if(!word)return null;const s=h('span',{class:'ipa'});soundOf(word).then(t=>s.textContent=t);return h('span',{class:'snd'},s,canTalk&&h('button',{type:'button',class:'quiet say','aria-label':'Listen to '+word,onclick(e){e.stopPropagation();sayWord(word)}},'Listen'))}
// One word alone. The page's own voices are made for sentences: a speech recogniser understood only 6 of 10 single words.
// So a word is first a recording of a person (dictionaryapi.dev, on the website), then a voice of the device with that accent, and the page's own voice last
const WACC={us:['American',/^en[-_]US/i,'-us',24],gb:['British',/^en[-_]GB/i,'-uk',57]},wordClips=new Map;let wordAu=null;
const recOf=(w,acc)=>{const k=w.toLowerCase().trim();if(!NET||!/^[a-z'’-]+$/.test(k)||!navigator.onLine)return null;if(!wordClips.has(k))wordClips.set(k,fetch('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(k),{signal:AbortSignal.timeout(2500)}).then(r=>r.ok?r.json():r.status===404?[]:Promise.reject(Error('busy'))).then(l=>l.flatMap(x=>x.phonetics||[]).map(x=>String(x.audio||'').replace(/^\/\//,'https://')).filter(u=>/^https:\/\//.test(u))).catch(()=>{wordClips.delete(k);return[]}));return wordClips.get(k).then(l=>l.find(u=>u.toLowerCase().includes(WACC[acc][2]+'.'))||null)};
const playRec=u=>new Promise(ok=>{const a=wordAu||(wordAu=new Audio);a.onended=()=>ok(true);a.onerror=()=>ok(false);a.src=u;a.playbackRate=Math.min(1,VO.rate);a.play().catch(()=>ok(false))});
const wordVoice=acc=>{const l=voices().filter(v=>WACC[acc][1].test(v.lang)),mark=v=>(voKey(v)===VO.v?8:0)+(/natural|neural|premium|enhanced|siri/i.test(v.name)?4:0)+(/google/i.test(v.name)?2:0)+(v.localService?1:0);return l.sort((a,b)=>mark(b)-mark(a))[0]||null};
async function sayWord(w){if(!canTalk)return;stopSaying();const n=saying,acc=WACC[VO.w]?VO.w:'',rate=Math.min(1,VO.rate)*.9,none=r=>{if(r===false)toast('This device has no English voice. '+(HOST?'Choose one of the new voices in Settings.':''))};if(!acc)return say(w,rate).then(none);
  const url=NET?await recOf(w,acc):null;if(saying!==n)return;if(url&&await playRec(url)||saying!==n)return;
  const r=await devSay(w,rate,wordVoice(acc)||WACC[acc][1].source.slice(1,3)+'-'+acc.toUpperCase());if(r!==false||saying!==n)return;
  if(ownSid()!=null)return sayOwn(w,rate,acc==='us',WACC[acc][3]).then(none);none(false)}
function stopSaying(){saying++;reading=false;noNow();hushNow();const b=$('#listen');face(b,'listen','Listen');b.setAttribute('aria-pressed','false');drawRate()}
// short pieces, because browsers stop after about 15 seconds of one text
// a full stop ends a piece only before a space, and not after "et al.", "e.g." or an initial
const pieces=t=>{const out=[];let a=0;for(const m of t.matchAll(/[.!?;]+["”’')\]]*(?=\s|$)\s*/g)){const z=m.index+m[0].length;if(m[0][0]==='.'&&z<t.length&&/(?:\b(?:al|e\.g|i\.e|vs|cf|pp?|vol|no|fig|figs|eq|dr|prof|mr|mrs|st|approx|resp)|(?:^|[\s.(])\p{Lu})$/iu.test(t.slice(a,m.index))&&!/^\p{Lu}[\p{Ll}]+ (?:is|are|was|we|the|in|of)\b/u.test(t.slice(z))&&!(/\bal$/.test(t.slice(a,m.index))&&/^\p{Lu}/u.test(t.slice(z))))continue;out.push(t.slice(a,z));a=z}if(a<t.length)out.push(t.slice(a));
  return out.flatMap(s=>s.length<220?[s]:s.match(/.{1,200}(?:\s|$)/g)||[s]).filter(s=>/\p{L}/u.test(s))};
// where a word on the page stands in the text: page, line and letter
const onWord=(r,x,y)=>!!r.toString().trim()&&[...r.getClientRects()].some(b=>x>b.left-6&&x<b.right+6&&y>b.top-5&&y<b.bottom+5);
async function spotAt(cx,cy){const q=at(cx,cy),c=q&&caret(cx,cy);if(!c)return null;const r=snap(c,c),w=r.toString().trim();if(!onWord(r,cx,cy))return null;
  const l=await pageLines(q.n),after=r.startContainer.data.slice(r.startOffset).replace(/\s+/g,' ').trim().slice(0,24),pw=q.p.w,ph=q.p.h;let best=null,d=1e9;
  l.forEach((x,i)=>{const px=q.x*pw;if(px<x.x-6||px>x.x+x.w+6)return;const e=Math.abs((q.y-x.y)*ph-x.z*.6);if(e<d&&x.t.includes(w)){d=e;best=i}});if(best===null||d>l[best].z*1.6)return null;
  const x=l[best],guess=(q.x*pw-x.x)/Math.max(1,x.w)*x.t.length;let k=-1,g=1e9;for(const key of[after,w]){for(let z=x.t.indexOf(key);z>=0;z=x.t.indexOf(key,z+1))if(Math.abs(z-guess)<g){g=Math.abs(z-guess);k=z}if(k>=0)break}return{p:q.n,i:best,k:Math.max(0,k)}}
const noNow=()=>$$('.now').forEach(e=>e.replaceWith());
// a light mark on the lines being read. The page follows only while you are looking at that place
function markNow(ls){const seen=$('.now'),b=box.getBoundingClientRect(),s=seen?.getBoundingClientRect(),was=!s||(s.bottom>b.top&&s.top<b.bottom);noNow();if(!ls.length)return;
  for(const x of ls){const p=R.pages[x.p-1];p?.e.append(h('i',{class:'now',style:`left:${(x.x-3)/p.w*100}%;top:${x.y*100-.1}%;width:${(x.w+6)/p.w*100}%;height:${x.z*1.3/p.h*100}%`}))}
  const p=R.pages[ls[0].p-1]?.e;if(p&&was){const y=p.offsetTop+ls[0].y*p.offsetHeight-box.scrollTop;if(y<0||y>box.clientHeight-60)toPage(ls[0].p,ls[0].y)}}
async function readFrom(spot,only){stopSaying();const n=++saying,doc=R.doc,b=$('#listen');reading=true;face(b,'stop','Stop reading');b.setAttribute('aria-pressed','true');drawRate();const on=()=>saying===n&&R.doc===doc;
  const read=async(t,m=[])=>{let pos=0;const all=pieces(t);for(const[k,s]of all.entries()){if(!on())return false;ownAhead(all,k);const a=Math.max(pos,t.indexOf(s,pos)),z=a+s.trimEnd().length;pos=a+s.length;if(m.length)markNow(m.filter(([o],i)=>o<z&&(m[i+1]?.[0]??1e9)>a).map(q=>q[1]));let r;do{redo1=false;r=await say(s)}while(r===null&&redo1&&on());if(r===false){toast('This device has no English voice. '+(HOST?'Choose one of the new voices in Settings.':''));return false}if(r===null)return false}return on()};
  if(only)await read(only);else{const c0=spot?spot.p:R.cur,e=R.pages[c0-1].e,from=Math.max(0,(box.scrollTop-e.offsetTop)/e.offsetHeight);let tail='';
    for(let p=c0;p<=doc.numPages&&on();p++){let l=(await pageLines(p,doc).catch(()=>[])).map((x,i)=>({...x,i}));if(!on())break;const first=x=>spot&&p===c0&&x.i===spot.i;
      if(spot&&p===c0){l=l.filter(x=>x.i>=spot.i);if(l[0])l[0].t=l[0].t.slice(spot.k)}else l=l.filter(x=>p!==c0||x.y>=from-.01);
      l=l.filter(x=>first(x)||x.y>.045&&x.y<.95&&!/^\d+$/.test(x.t));
      const end=l.findIndex(x=>REFHEAD.test(x.t)),m=[];let t=tail;for(const x of end<0?l:l.slice(0,end)){if(/\p{L}[-\u00ad]$/u.test(t)&&/^\p{Ll}/u.test(x.t))t=t.slice(0,-1);else if(t)t+=' ';m.push([t.length,x]);t+=x.t}
      const cut=end<0&&p<doc.numPages?Math.max(t.lastIndexOf('. '),t.lastIndexOf('? '))+1:t.length;tail=t.slice(cut||t.length).trim();if(t&&!await read(t.slice(0,cut||t.length),m))break;if(end>=0)break}}
  if(saying===n)stopSaying()}
// a draft: at(from, to) says which letters are being read
async function readText(t,at){stopSaying();const n=++saying;let pos=0;const all=t.split('\n').flatMap(l=>l.trim()?pieces(l):[]);for(const[k,s]of all.entries()){if(saying!==n)return;ownAhead(all,k);const a=Math.max(pos,t.indexOf(s,pos)),z=a+s.trimEnd().length;pos=a+s.length;at?.(a,z);const r=await say(s);if(r===false)return void toast('This device has no English voice. '+(HOST?'Choose one of the new voices in Settings.':''));if(r===null)return}}
function canRead(){return canTalk}
let toldTap=false;
async function readAloud(){if(reading)return stopSaying();if(!R.doc)return toast('Open a paper first.');const t=picked?tidy(picked.range.toString()):'';if(t.split(' ').length>3)return readFrom(null,t);
  let spot=null;if(t){const r=picked.range.getClientRects()[0];spot=r&&await spotAt(r.left+2,r.top+r.height/2);getSelection().empty();hideSel()}if(!toldTap){toldTap=true;toast('Tap any word to listen from there.')}readFrom(spot)}
// while it reads, a tap on a word goes on from that word
function tapRead(x,y){if(!reading)return false;const c=caret(x,y);if(!c||!onWord(snap(c,c),x,y))return false;spotAt(x,y).then(s=>{if(s&&reading)readFrom(s)});return true}
$('#listen').hidden=!canTalk;$('#listen').onpointerdown=e=>e.preventDefault();$('#listen').onclick=readAloud;addEventListener('pagehide',devHush);

// ---- go to a page
$('#rpage').onclick=async()=>{if(!R.doc)return;const v=await dialog({title:'Go to page',fields:[{id:'p',label:'1 to '+R.pages.length,value:'',inputmode:'numeric'}],ok:'Go'}),n=parseInt(v?.p,10);if(n>=1)toPage(Math.min(n,R.pages.length))};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='f'&&vis('reader')&&R.doc&&!document.querySelector('dialog[open]')&&!$('#lock')){e.preventDefault();openFind()}else if(e.key==='Escape'&&snip)endSnip()});
