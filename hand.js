'use strict';
// Handwriting to text. On the website a small model on this device reads it. Inside Claude, Claude reads it
const HR={w:null,ok:null,n:0,wait:new Map,tell:null};
const handSaved=()=>{try{return localStorage.getItem('qb-hand2')==='1'}catch{return false}};
function canHand(){return!!ai()||!!HOST}
function handStart(tell){HR.tell=tell||HR.tell;if(HR.ok)return HR.ok;return HR.ok=new Promise((ok,no)=>{const bad=m=>{console.error(m);HR.w?.terminate();HR.w=HR.ok=null;for(const x of HR.wait.values())x[1]({code:'hand'});HR.wait.clear();no({code:'hand'})};
    try{HR.w=new Worker('hand.worker.js',{type:'module'})}catch(e){return bad(e)}HR.w.onerror=e=>bad(e.message||'worker');
    HR.w.onmessage=({data:d})=>{if(d.mb!=null)return HR.tell?.(d.mb);if(d.ready){teachHand();try{localStorage.setItem('qb-hand2','1')}catch{}return ok()}if(d.fail)return bad(d.fail);const x=HR.wait.get(d.id);HR.wait.delete(d.id);if(x)d.error?x[1]({code:'hand'}):x[0](d.text)}})}
// the words of this person's own field: drafts, saved passages, notes, new words, papers and the glossary. The reader prefers them
function handWords(){const n=new Map,take=(t,k)=>{for(const w of String(t||'').replace(/<[^>]*>/g,' ').replace(/[’‘]/g,"'").toLowerCase().match(/[a-z][a-z']{2,}/g)||[])n.set(w,(n.get(w)||0)+k)};
  for(const d of S.drafts.values()){take(d.title,2);take(d.html,2)}for(const p of S.passages.values()){take(p.text,1);take(p.note,2)}for(const w of S.words.values())take(w.word,2);for(const c of S.cats.values())take(c.name,2);
  for(const l of(window.GLOSSARY||'').split('\n')){const[a,d]=l.split('|');take(a,2);take(d,.5)}take(window.TERMS,1);let i=0;for(const r of S.refs.values()){if(++i>4000)break;take(r.title,.5)}
  return[...n].sort((a,b)=>b[1]-a[1]).slice(0,9000).map(([w,k])=>[w.replace(/'+$/,''),Math.min(-6.5,Math.log(k)-12)])}
function teachHand(){if(HR.w)try{HR.w.postMessage({words:handWords()})}catch(e){console.error(e)}}
const spanOf=a=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<a.length;i+=2){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1])}return{x0,y0,x1,y1,h:y1-y0,w:x1-x0,cy:(y0+y1)/2}};
// strokes (lists of x,y in the order they were written) grouped into lines
function handLines(strokes,LH){const S1=strokes.map(a=>({a,...spanOf(a)}));if(!LH){const hs=S1.map(s=>s.h).filter(h=>h>2).sort((a,b)=>a-b);LH=Math.max(12,(hs[hs.length*.7|0]||20)*1.7)}
  const big=S1.filter(s=>s.h>LH*.16),lines=[];for(const s of big.length?big:S1){let L=null,d=LH*.62;for(const l of lines){const near=l.s.reduce((a,b)=>Math.abs((b.x0+b.x1-s.x0-s.x1)/2)<Math.abs((a.x0+a.x1-s.x0-s.x1)/2)?b:a),k=Math.min(Math.abs(near.cy-s.cy),Math.abs(l.cy-s.cy));if(k<d){d=k;L=l}}if(!L)lines.push(L={s:[],cy:s.cy});L.s.push(s);L.cy=L.s.reduce((t,x)=>t+x.cy,0)/L.s.length}
  // dots and dashes belong to the line they are closest to
  if(big.length)for(const s of S1)if(!big.includes(s)){let L=lines[0],d=1e9;for(const l of lines)for(const b of l.s){const k=Math.hypot(Math.max(0,b.x0-s.x1,s.x0-b.x1),Math.max(0,b.y0-s.y1,s.y0-b.y1)*1.3);if(k<d){d=k;L=l}}L.s.push(s)}
  return lines.sort((a,b)=>a.cy-b.cy).flatMap(l=>cutLong(l.s,LH))}
function cutLong(s,LH){s.sort((a,b)=>a.x0-b.x0);const x0=s[0].x0,x1=Math.max(...s.map(z=>z.x1));if(x1-x0<LH*13)return[s];let best=0,at=-1,r=s[0].x1;for(let i=1;i<s.length;i++){const g=s[i].x0-r;if(r>x0+(x1-x0)*.25&&s[i].x0<x0+(x1-x0)*.75&&g>best){best=g;at=i}r=Math.max(r,s[i].x1)}return at<0?[s]:[...cutLong(s.slice(0,at),LH),...cutLong(s.slice(at),LH)]}
// one piece as the model likes it: 48 high, black on white, a little stretched
function linePic(s,LH){const x0=Math.min(...s.map(z=>z.x0)),x1=Math.max(...s.map(z=>z.x1)),y0=Math.min(...s.map(z=>z.y0)),y1=Math.max(...s.map(z=>z.y1)),H=48,k=38/Math.max(y1-y0,(LH||0)*.4,4),X=1.25,P=8,W=Math.max(64,Math.min(3200,Math.ceil((x1-x0)*k*X+P*2))),c=h('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,W,H);g.lineWidth=2.6;g.lineCap=g.lineJoin='round';g.strokeStyle='#000';g.translate((W-(x1-x0)*k*X)/2,(H-(y1-y0)*k)/2-y0*k);g.scale(X,1);g.translate(-x0*k,0);
  for(const z of s)g.stroke(new Path2D(pathOf(z.a.map(v=>v*k))));return g.getImageData(0,0,W,H)}
// small repairs: spaces before marks, "2. 4", and a full stop that nobody wrote
function handTidy(t,s,LH){t=t.replace(/\s+/g,' ').replace(/ ([.,;:!?%)])/g,'$1').replace(/(\d)([.,]) (\d)/g,'$1$2$3').replace(/\bGSP ?\+/g,'GSP+').replace(/\( /g,'(').replace(/ ?['’] ?(s|t|re|ve|ll)\b/g,'’$1').trim();if(s.length===1&&/^[1lJ|\/!\\]$/.test(t))return'I';const z=s.at(-1),top=Math.min(...s.map(q=>q.y0)),bot=Math.max(...s.map(q=>q.y1)),dot=s.some(q=>q.w<LH*.16&&q.h<LH*.16&&q.cy>top+(bot-top)*.5&&q.x0>=z.x0-LH*.1);if(/\p{L}\s?\.{2,}$|\d\s?\.{2,}$/u.test(t))t=t.replace(/\s?\.+$/,'.');if(/[a-z0-9]\.$/i.test(t)&&!dot)t=t.slice(0,-1);return t}
const handJoin=l=>l.filter(Boolean).reduce((t,x)=>!t?x:/\p{L}-$/u.test(t)&&/^\p{Ll}/u.test(x)?t.slice(0,-1)+x:t+' '+x,'');
// {text, alts}: the reading, and other readings of the last piece as [whole text, short name]
async function handBest(strokes,LH){strokes=strokes.filter(a=>a.length>1);if(!strokes.length)return{text:'',alts:[]};if(ai())return{text:await readInk(await inkImage(strokes.map(a=>({a}))),true),alts:[]};await handStart();const all=handLines(strokes,LH);LH=LH||Math.max(12,...all.map(s=>Math.max(...s.map(z=>z.h))*1.3));
  const got=await Promise.all(all.map(async s=>{const p=linePic(s,LH),id=++HR.n,l=await new Promise((ok,no)=>{HR.wait.set(id,[ok,no]);HR.w.postMessage({id,px:p.data.buffer,w:p.width},[p.data.buffer])});return l.map(t=>handTidy(t,s,LH))}));
  const text=handJoin(got.map(l=>l[0]||'')),last=got.at(-1)||[],head=got.slice(0,-1).map(l=>l[0]||'');return{text,alts:last.slice(1).map(t=>[handJoin([...head,t]),handDiff(last[0],t)]).filter(([,n])=>n)}}
const handRead=async(strokes,LH)=>(await handBest(strokes,LH)).text;
// only the words that differ: "raise the price" and "raise the prize" give "prize"
function handDiff(a,b){a=a.split(' ');b=b.split(' ');let i=0,j=0;while(i<Math.min(a.length,b.length)&&a[i]===b[i])i++;while(j<Math.min(a.length,b.length)-i&&a[a.length-1-j]===b[b.length-1-j])j++;const t=b.slice(i,b.length-j).join(' ');return t.length>28?t.slice(0,27)+'…':t}

// ---- writing on the page. The ink lies over the whole draft. put(text) places the words at the cursor, act(name) does the rest,
// view tells where the cursor is and moves it: {page, caret(), place(x,y)}
function handPad(put,act,view){const page=view.page;let strokes=[],line=null,sent=[],t=0,tapT=0,lastPen=0,busy=0,dead=false,chain=Promise.resolve(),W=0,H=0,sizes=[],raf=0;
  let finger=(()=>{try{const v=localStorage.getItem('qb-hand-finger');return v?v==='1':innerWidth<=600}catch{return false}})();
  const cv=h('canvas',{'aria-label':'Write anywhere on the page with your pen'}),say=h('span',{class:'hint','aria-live':'polite'}),load=h('div',{class:'padload'}),b=(i,name,f)=>{const x=h('button',{type:'button',class:'quiet',onpointerdown(e){if(e.pointerType==='mouse')e.preventDefault()},onmousedown(e){e.preventDefault()},onclick:f});face(x,i,name);return x};
  const fb=b('finger','Write with a finger',()=>{setFinger(!finger);try{localStorage.setItem('qb-hand-finger',finger?'1':'0')}catch{}});
  const alts=h('span',{class:'alts'});const el=h('div',{class:'handbar'},say,alts,b('undo','Undo',()=>{if(strokes.length){strokes.pop();draw();wait()}else act('undo')}),b('word','Delete the last word',()=>act('word')),b('para','New paragraph',()=>flush().then(()=>act('para'))),fb,h('button',{type:'button',class:'main',onmousedown(e){e.preventDefault()},onclick(){flush().then(()=>act('close'))}},'Done'));
  const layer=h('div',{class:'inklayer'},cv,load);
  // other readings of what was written last. One tap puts one in its place
  function offer(x){let now=x.text;fill(alts,x.alts.slice(0,3).map(([t,n])=>h('button',{type:'button',class:'quiet',title:'Use “'+n+'” instead',onpointerdown(e){if(e.pointerType==='mouse')e.preventDefault()},onmousedown(e){e.preventDefault()},onclick(){if(act('swap',now,t)!==false)now=t;fill(alts);draw()}},n)));el.classList.toggle('offers',!!alts.firstChild)}
  function setFinger(on){finger=on;fb.setAttribute('aria-pressed',on);cv.style.touchAction=on?'none':'pan-y';hint()}
  const hint=()=>{say.textContent=busy?'Reading...':finger?'Write anywhere on the page with your finger. Tap to move the cursor.':'Write anywhere on the page. Tap to move the cursor.'};
  const g=cv.getContext('2d'),css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  // the ink is kept in the measure of the page, so that it moves with the text
  function draw(){const d=Math.min(2.5,devicePixelRatio||1),top=page.scrollTop,ink=css('--turq')||'#2447a8';g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);const c=view.caret();
    if(c){const r=cv.getBoundingClientRect();g.fillStyle=ink;g.beginPath();g.rect(c.left-r.left-1,c.top-r.top-1,2.5,c.height+2);g.arc(c.left-r.left+.2,c.top-r.top+c.height+4,4.5,0,7);g.fill()}
    g.translate(0,-top);g.lineCap=g.lineJoin='round';g.lineWidth=2.6;g.strokeStyle=ink;g.globalAlpha=.3;for(const a of sent.flat())g.stroke(new Path2D(pathOf(a)));g.globalAlpha=1;for(const a of strokes)g.stroke(new Path2D(pathOf(a)));if(line)g.stroke(new Path2D(pathOf(line)))}
  const soon=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(!dead)draw()})};
  const size=()=>{if(dead||!page.clientWidth)return;const s=getComputedStyle(page),w=page.clientWidth,k=page.clientHeight,d=Math.min(2.5,devicePixelRatio||1),pt=parseFloat(s.paddingTop);layer.style.cssText=`width:${w}px;margin:${-pt}px 0 ${pt-1}px ${-parseFloat(s.paddingLeft)}px`;page.style.paddingBottom=Math.round(k*.8)+'px';if(w!==W||k!==H){W=w;H=k;cv.width=W*d;cv.height=H*d;cv.style.width=load.style.width=W+'px';cv.style.height=H+'px'}draw()};
  const ro=new ResizeObserver(size);ro.observe(page);page.addEventListener('scroll',soon,{passive:true});document.addEventListener('selectionchange',soon);
  // how tall the lines of this hand are, learnt from the last strokes
  const tall=()=>{const l=sizes.slice(-60).sort((a,b)=>a-b);return l.length<4?60:Math.min(150,Math.max(30,l[l.length*.7|0]*1.7))};
  // clean paper under the cursor when nothing is being written
  const room=()=>{const c=!line&&!strokes.length&&view.caret();if(!c)return;const p=page.getBoundingClientRect(),y=c.top-p.top;if(y+c.height>H*.5||y<0)page.scrollBy({top:y-H*.22,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
  function send(l){if(!l.length)return chain;sent.push(l);busy++;hint();draw();const job=handBest(l,tall());job.catch(()=>{});return chain=chain.then(async()=>{try{const x=await job;if(!dead&&x.text){put(x.text);offer(x)}else if(!x.text)toast('That was not readable. Write it once more.')}catch(e){if(!dead){strokes=[...l,...strokes];toast(e?.code==='unreadable'?'That was not readable. Write it once more.':e?.code==='hand'?'The handwriting reader stopped. Your writing is still here.':aiMsg(e))}}
    sent=sent.filter(z=>z!==l);busy--;if(!dead){hint();draw();if(!busy)room()}})}
  const flush=()=>{clearTimeout(t);clearTimeout(tapT);const l=strokes;strokes=[];return send(l)};
  const wait=()=>{clearTimeout(t);if(strokes.length)t=setTimeout(()=>{if(!line&&load.hidden)flush()},1100)};
  const at=e=>{const r=cv.getBoundingClientRect();return[Math.round((e.clientX-r.left)*10)/10,Math.round((e.clientY-r.top+page.scrollTop)*10)/10]};
  const place=(x,y)=>{cv.style.pointerEvents='none';try{view.place(x,y)}finally{cv.style.pointerEvents=''}draw()};
  cv.onpointerdown=e=>{const touch=e.pointerType==='touch';if(e.pointerType==='pen'){lastPen=Date.now();if(finger)setFinger(false);if(line?.touch)line=null}if(touch&&(!finger||!e.isPrimary)||e.button>0||line)return;e.preventDefault();clearTimeout(t);clearTimeout(tapT);try{cv.setPointerCapture(e.pointerId)}catch{}if(alts.firstChild&&(!touch||finger))offer({alts:[]});line=at(e);line.id=e.pointerId;line.touch=touch;line.xy=[e.clientX,e.clientY];line.t=e.timeStamp;draw()};
  cv.onpointermove=e=>{if(e.pointerType==='pen')lastPen=Date.now();if(!line||e.pointerId!==line.id)return;const c=e.getCoalescedEvents?.(),n=line.length;for(const v of c?.length?c:[e]){const[x,y]=at(v);if(Math.hypot(x-line.at(-2),y-line.at(-1))>.7)line.push(x,y)}if(line.length>n){const s=line.slice(Math.max(0,n-4));g.stroke(new Path2D('M'+s[0]+' '+s[1]+s.slice(2).map((v,i)=>i%2?' '+v:'L'+v).join('')))}};
  const up=e=>{if(!line||e.pointerId!==line.id)return;if(e.pointerType==='pen')lastPen=Date.now();const l=line,q=spanOf(l);line=null;
    // one short touch with nothing else written moves the cursor. If more follows at once, it was the dot of a letter
    if(!strokes.length&&Math.max(q.w,q.h)<5&&e.timeStamp-l.t<350){strokes.push([...l]);draw();tapT=setTimeout(()=>{if(strokes.length===1&&!line){strokes=[];place(...l.xy)}},320);return}
    strokes.push([...l]);if(q.h>5)sizes.push(q.h);draw();
    // finished lines are read while you go on with the next one
    if(load.hidden&&!ai()){const l=handLines(strokes,tall());if(l.length>2){const last=new Set([...l.at(-1),...l.at(-2)].map(s=>s.a)),done=strokes.filter(a=>!last.has(a));if(done.length){strokes=strokes.filter(a=>last.has(a));send(done)}}}wait()};
  cv.onpointerup=up;cv.onpointercancel=up;cv.oncontextmenu=e=>e.preventDefault();cv.onclick=e=>{if(e.pointerType==='touch'&&!finger&&Date.now()-lastPen>600)place(e.clientX,e.clientY)};
  // the browser must not scroll the page with the pen or with the hand that rests on the glass
  cv.addEventListener('touchstart',e=>{if(line||finger||Date.now()-lastPen<600)e.preventDefault()},{passive:false});
  const go=()=>{fill(load,h('p',{},'Getting the handwriting reader ready...'));handStart(mb=>{if(!dead&&!load.hidden)load.firstChild.textContent='Getting the handwriting reader ready... '+Math.round(mb)+' MB'}).then(()=>{load.hidden=true;hint();wait()},()=>fill(load,h('p',{},'The handwriting reader did not load. Check the connection.'),h('button',{type:'button',class:'main',onclick:go},'Try again')))};
  if(ai())load.hidden=true;else if(handSaved())go();else fill(load,h('p',{},'The first time, the page loads a handwriting reader of about 25 MB. Use Wi-Fi. After that it stays on this device, works offline, and your writing is not sent anywhere.'),h('button',{type:'button',class:'main',onclick:go},'Load it'));
  setFinger(finger);return{el,layer,flush,start(){size();room()},close(){dead=true;clearTimeout(t);clearTimeout(tapT);ro.disconnect();page.removeEventListener('scroll',soon);document.removeEventListener('selectionchange',soon);page.style.paddingBottom='';layer.replaceWith();el.replaceWith()}}}
