'use strict';
// PDF reader. Pen highlights at once, fingers scroll, mouse and long-press use normal selection.
const PDFJS='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/';
const R={doc:null,ref:null,note:null,pages:[],zoom:1,name:'',token:0,obs:null,cur:1};
const box=$('#pages'),isMax=()=>document.body.classList.contains('max');

// a copy of each PDF in this browser, so a paper opens at once and works if the stored copy cannot be fetched
const idb=()=>new Promise((ok,no)=>{const q=indexedDB.open('quote-bank',1);q.onupgradeneeded=()=>q.result.createObjectStore('pdf');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
async function local(op,key,val){try{const d=await idb();return await new Promise((ok,no)=>{const q=d.transaction('pdf',op==='get'?'readonly':'readwrite').objectStore('pdf')[op](...(op==='put'?[val,key]:[key]));q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}catch{return null}}

function readerEmpty(msg){fill($('#rempty'),h('div',{class:'empty',style:'background:var(--bg)'},h('h3',{},msg||'Open a paper to read here'),h('p',{},'Highlight in colour and write in the margin with your pen. Everything stays on the page. Tap a highlight to save it as a passage, or tap several to join them. Tap your handwriting to add it to your notes. The Word tool shows a meaning in a bubble. Fingers scroll, and two fingers zoom.'),h('p',{},'The paper stays in your library, and reopens on the page where you stopped.')));$('#rempty').hidden=false}
async function loadPdf(buf){await lib(PDFJS+'pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js';return pdfjsLib.getDocument({data:buf,isEvalSupported:false}).promise}

function pickPdf(id){const i=h('input',{type:'file',accept:'application/pdf,.pdf'});i.onchange=()=>openFile(i.files[0],id);i.click()}
async function openFile(f,ref){if(!f)return;go('reader');closeShelf();const into=intoFolder;intoFolder='';const buf=await f.arrayBuffer();readerEmpty('Opening '+f.name+'...');
  let doc;try{doc=await loadPdf(buf.slice(0))}catch(e){console.error(e);return readerEmpty(e?.name==='PasswordException'?'This PDF is locked with a password':'This file could not be opened as a PDF')}
  await show(doc,null,f.name);
  if(!ref)for(let i=0;!(S.ready.library&&S.ready.reading)&&i<40;i++)await wait(250);
  if(!ref)ref=[...S.reading].find(([id,r])=>S.refs.has(id)&&r.name===f.name&&r.pages===doc.numPages)?.[0];
  if(!ref){for(let i=0;!S.ready.library&&i<40;i++)await wait(250);ref=await matchRef(doc,f)||await byName(doc,f);paint()}
  if(!ref||!S.refs.has(ref)){toast('This paper could not be added to your library, so its marks are not kept. Check the connection and open it again.');return}
  if(R.doc!==doc)return;R.ref=ref;adopt(doc,ref);useRef(ref);addTab(ref);D.ref=ref;drawRef();drawHL();
  const blob=new Blob([buf],{type:'application/pdf'});await local('put',ref,blob);
  const old=S.reading.get(ref)||{};let asset=null;
  if(files){toast('Keeping a copy for your other devices...');try{asset=(await files.upload(blob,{type:'application/pdf'})).id;toast('Paper kept in your library')}catch(e){toast(e.code==='too_large'?'This PDF is over 32 MB, so it opens only on this device.':e.code==='quota_or_state'?'PDF storage is full, so this paper opens only on this device.':'The copy was not stored, so this paper opens only on this device.')}}
  const rec={...old,...(into&&!old.folder&&{folder:into}),name:f.name,pages:doc.numPages,last:old.last||R.cur,...(!old.pages?{seen:''}:old.pages!==doc.numPages&&readPart(old).pct===100&&{seen:'1-'+doc.numPages})};if(asset){rec.asset=asset}
  S.reading.set(ref,rec);await put('reading/'+ref,rec).catch(()=>{});
  if(asset&&old.asset&&old.asset!==asset)files.delete(old.asset).catch(()=>{});
  drawReaderBar()}
// marks made before the reference was known, and passages saved from this PDF without one, get it now
async function adopt(doc,ref){for(const c of['ink','marks'])for(const[id,d]of[...S[c]])if(d.ref==='_tmp')setDoc(c,id,{...d,ref});for(const st of[...past,...future])for(const x of st)for(const k of[2,3])if(x[k]?.ref==='_tmp')x[k]={...x[k],ref};
  const flat=t=>norm(t.replace(/(\p{L})[-\u00ad]\s*\n\s*(\p{Ll})/gu,'$1$2')).replace(/ /g,'');
  for(const[id,p]of[...S.passages]){if(p.ref||!p.hl?.length||p.hl.some(z=>z.p>doc.numPages))continue;try{let t='';for(const z of p.hl){const c=await(await doc.getPage(z.p)).getTextContent();t+=c.items.map(x=>x.str+(x.hasEOL?'\n':'')).join('')}
    const want=flat(p.text);if(want.length>25&&flat(t).includes(want)){const x={...S.passages.get(id),ref};S.passages.set(id,x);await put('passages/'+id,x)}}catch(e){console.error(e)}}
  if(R.ref===ref)drawHL()}
const byName=async(doc,f)=>{const m=(await doc.getMetadata().catch(()=>null))?.info?.Title?.trim();try{return(await saveRefs([tidyRef({title:m&&m.length>8&&!/^(microsoft word|untitled|document)/i.test(m)?m:f.name.replace(/\.pdf$/i,'').replace(/[_]+/g,' ')})])).ids[0]}catch{return null}};
async function matchRef(doc,f){const meta=await doc.getMetadata().catch(()=>null),t=norm(meta?.info?.Title),pg=await doc.getPage(1),tc=await pg.getTextContent(),first=tc.items.map(x=>x.str+(x.hasEOL?'\n':'')).join('');const n1=norm(first),doi=cleanDoi(first.match(/10\.\d{4,9}\/[^\s"<>]+/)?.[0]).replace(/[.,;)]+$/,'');
  let hit=null;for(const[id,r]of S.refs){const x=norm(r.title);if((doi&&r.doi===doi)||(x.length>14&&(n1.includes(x)||t===x))){hit=id;break}}
  if(hit)return hit;
  if(HOST&&doi){try{const w=(await openAlex({filter:'doi:'+doi})).results?.[0];if(w)return(await saveRefs([fromWork(w).ref])).ids[0]}catch(e){console.error(e)}}
  return new Promise(res=>{let done=false;const d=$('#dlg'),end=v=>{done=true;d.close();res(v)},out=h('div',{class:'opts'}),q=h('input',{placeholder:'Search your library','aria-label':'Search your library',oninput(){list()}});
    const list=()=>fill(out,(q.value.trim()?refSearch(q.value):[]).slice(0,6).map(([id,r])=>h('button',{type:'button',onclick(){end(id)}},cite(r)+': '+(r.title||'').slice(0,70))));
    const manual=async pre=>{done=true;d.close();await wait(30);res(await editRef(null,pre))};
    fill(d,h('div',{},h('h3',{},'Which reference is this paper?'),h('p',{},f.name+' did not match anything in your library. Any choice keeps the paper and your marks. You can correct the reference later.'),q,out,h('div',{class:'row',style:'margin-top:14px'},
      h('button',{type:'button',onclick(){end(null)}},'Use the file name'),h('button',{type:'button',onclick(){manual({title:meta?.info?.Title||''})}},'Type it in'),
      h('button',{type:'button',class:'main',async onclick(){const r=await frontOf(doc).catch(()=>({}));if(!done)manual(r)}},'Fill in from page one'))));
    d.onclose=()=>{if(!done)res(null)};d.showModal()})}
async function openRef(id,page){if(String(id).startsWith('note-'))return openNote(id.slice(5),page);closeShelf();go('reader');if(R.ref===id&&R.doc){if(page)toPage(page);return}
  let rd=S.reading.get(id);if(!rd)return;if(rd.seen==null&&rd.pages)S.reading.set(id,rd={...rd,seen:seenText(rd)});readerEmpty('Opening '+cite(S.refs.get(id))+'...');
  let blob=await local('get',id);
  if(!blob&&rd.asset){try{if(HOST)blob=await HOST.file(rd.asset);else{const r=await fetch('/_blob/'+rd.asset);if(!r.ok)throw 0;blob=await r.blob()};local('put',id,blob)}catch{blob=null}}
  if(!blob){readerEmpty('This paper is not on this device');$('#rempty .empty').append(h('button',{class:'main',onclick(){pickPdf(id)}},'Choose the PDF again'));return}
  try{const doc=await loadPdf(await blob.arrayBuffer());await show(doc,id,rd.name);adopt(doc,id);useRef(id);addTab(id);if(!D.id){D.ref=undefined;drawRef()}toPage(page||rd.last||1)}catch(e){console.error(e);readerEmpty('This PDF could not be opened')}}

async function show(doc,ref,name){R.token++;hideBubble();endInk();closeMarks();flush();past=[];future=[];for(const c in dirty)for(const[id,d]of dirty[c])if(d?.ref==='_tmp'){dirty[c].delete(id);S[c].delete(id)}R.obs?.disconnect();if(R.doc&&R.doc!==doc)R.doc.destroy();$$('.page,.morep',box).forEach(p=>p.remove());if(R.doc&&R.doc!==doc&&($('#side h3')?.textContent==='Contents'||$('#marklist .thisnote')))closeSide();Object.assign(R,{doc,ref,name,note:doc.note||null,pages:[],cur:1});$('#rempty').hidden=true;if(R.note&&['sel','word','save'].includes(T.tool)||!R.note&&T.tool==='text'){T.tool=R.note?'pen':'hl';keepTool()}
  const p1=await doc.getPage(1),v=p1.getViewport({scale:1});
  for(let i=1;i<=doc.numPages;i++){const e=h('div',{class:'page','data-p':i});R.pages.push({e,w:v.width,h:v.height});box.append(e)}if(R.note)box.append(h('div',{class:'morep'},h('button',{onclick(){addPageEnd()}},'Add a page')));
  layout();R.obs=new IntersectionObserver(es=>es.forEach(x=>{const p=R.pages[x.target.dataset.p-1];if(!p)return;p.near=x.isIntersecting;p.near?paintPage(+x.target.dataset.p):clearPage(p)}),{root:box,rootMargin:'900px 0px'});R.pages.forEach(p=>R.obs.observe(p.e));drawReaderBar()}
function pushPage(){const e=h('div',{class:'page','data-p':R.pages.length+1}),p={e,w:NW,h:NH};R.pages.push(p);$('.morep',box).before(e);size(p);R.obs.observe(e);$('#rpage').textContent=R.cur+' / '+R.pages.length}
const fit=()=>Math.max(.2,(box.clientWidth-(box.clientWidth<900||isMax()?0:28))/(R.pages[0]?.w||600));
function layout(){const s=Math.min(fit(),isMax()?2.8:1.7)*R.zoom;R.scale=s;for(const p of R.pages)size(p)}
function size(p){p.e.style.width=p.w*R.scale+'px';p.e.style.height=p.h*R.scale+'px';p.e.style.setProperty('--scale-factor',R.scale)}
function clearPage(p){p.task?.cancel();p.task=null;p.done=0;if(p.cv){p.cv.width=p.cv.height=0}p.e.replaceChildren();p.cv=p.tl=p.same=p.hl=p.glow=p.gm=p.ink=p.hsig=p.isig=null;p.lines=[]}
async function paintPage(n){const p=R.pages[n-1],tok=R.token,sc=R.scale;if(!p||p.done===sc||p.busy)return;p.busy=true;
  try{const pg=await R.doc.getPage(n);if(tok!==R.token)return;const v1=pg.getViewport({scale:1});if(Math.abs(v1.width-p.w)>1||Math.abs(v1.height-p.h)>1){p.w=v1.width;p.h=v1.height;size(p)}
    const v=pg.getViewport({scale:sc}),dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(16e6/(v.width*v.height))),cv=h('canvas');cv.width=v.width*dpr;cv.height=v.height*dpr;
    p.task=pg.render({canvasContext:cv.getContext('2d'),viewport:v,transform:[dpr,0,0,dpr,0,0]});await p.task.promise;if(tok!==R.token||!p.near)return;
    if(!p.tl){const tl=h('div',{class:'textLayer'});p.hl=h('div',{class:'hls'});p.ink=document.createElementNS(SVG,'svg');p.ink.setAttribute('class','ink');p.glow=document.createElementNS(SVG,'svg');p.glow.setAttribute('class','ink glow');p.e.replaceChildren(cv,p.hl,p.glow,p.ink,tl);p.tl=tl;if(!R.note)await pdfjsLib.renderTextLayer({textContentSource:await pg.getTextContent(),container:tl,viewport:v,textDivs:[]}).promise}else p.cv.replaceWith(cv);
    p.cv=cv;p.done=sc;drawHL(n)}
  catch(e){if(e?.name!=='RenderingCancelledException')console.error(e)}finally{p.busy=false;if(tok===R.token&&p.near&&p.done!==R.scale)paintPage(n);else if(tok===R.token&&!p.near)clearPage(p)}}
// zooms around a point, so what is under the fingers stays there. While pinching only sizes change
function setZoom(z,cx,cy,live){if(!R.doc)return;if(ZL.on)z=R.zoom;hideBubble();const b=box.getBoundingClientRect();cx=cx??b.left+box.clientWidth/2;cy=cy??b.top+box.clientHeight/3;const p=(at(cx,cy)||{p:R.pages[R.cur-1]}).p,o=p.e.getBoundingClientRect(),fx=(cx-o.left)/o.width,fy=(cy-o.top)/o.height;
  R.zoom=Math.min(5,Math.max(.4,z));layout();const n=p.e.getBoundingClientRect();box.scrollLeft+=n.left+fx*n.width-cx;box.scrollTop+=n.top+fy*n.height-cy;if(!live)R.pages.forEach((x,i)=>x.near&&paintPage(i+1))}
function toPage(n,y=0){const p=R.pages[Math.min(n,R.pages.length)-1];if(p)box.scrollTop=p.e.offsetTop-10+Math.max(0,y*p.e.offsetHeight-box.clientHeight/3)}
// open papers sit in tabs, like in a notes app, and come back on every device
function addTab(id){const t=S.settings.tabs||[];if(!t.includes(id)||S.settings.open!==id)setting({tabs:t.includes(id)?t:[...t,id].slice(-14),open:id});drawReaderBar()}
function closeTab(id){const here=openKey()===id;if(here)nudge();const t=(S.settings.tabs||[]).filter(x=>x!==id);setting({tabs:t,open:S.settings.open===id?t[t.length-1]||null:S.settings.open});if(here){if(t.length)openRef(t[t.length-1]);else{show0();readerEmpty()}}drawReaderBar()}
function show0(){R.token++;R.obs?.disconnect();R.doc?.destroy();$$('.page,.morep',box).forEach(p=>p.remove());Object.assign(R,{doc:null,ref:null,note:null,name:'',pages:[],cur:1});endInk();closeMarks();hideBubble()}
const tabName=id=>id.startsWith('note-')?S.notes.get(id.slice(5)).title:cite(S.refs.get(id));
function drawReaderBar(){const ok=id=>typeof id==='string'&&(id.startsWith('note-')?S.notes.has(id.slice(5)):S.refs.has(id)&&S.reading.get(id)?.name),tabs=(S.settings.tabs||[]).filter(ok),me=openKey();
  fill($('#tabs'),tabs.map(id=>h('span',{class:'tab'+(id===me?' on':'')+(id.startsWith('note-')?' nt':'')},h('button',{title:id.startsWith('note-')?'Note':S.refs.get(id).title,'aria-pressed':String(id===me),onclick(){openRef(id)}},id.startsWith('note-')&&icon(ICO.note),h('span',{},tabName(id))),h('button',{class:'x','aria-label':'Close '+tabName(id),onclick(){closeTab(id)}},'×'))),R.doc&&!me&&h('span',{class:'tab on'},h('button',{},h('span',{},R.name))));
  if(R.tabOf!==me){R.tabOf=me;$('.tab.on')?.scrollIntoView?.({block:'nearest',inline:'nearest'})}for(const k of['marks','parts','findbtn'])$('#'+k).hidden=!!R.note;$('#listen').hidden=!canTalk||!!R.note;$('#notebtn').hidden=!R.note;$('#sendbtn').hidden=!R.doc||!me;
  $('#rpage').textContent=R.doc?R.cur+' / '+R.pages.length:'';drawTools();if(R.relOf!==R.ref){R.relOf=R.ref;relSoon()}else relCount();
  if(!R.doc&&!R.tried&&allReady()){R.tried=true;if(ok(S.settings.open))openRef(S.settings.open)}if(!R.doc&&!$('#rempty').firstChild)readerEmpty()}

// ---- highlights: stored as fractions of the page, so any zoom or screen fits
function drawHL(only){const ref=refNow(),mine=[...S.passages].filter(([id,x])=>R.ref&&x.ref===R.ref&&id!==D.id),saved=new Set(mine.flatMap(([,x])=>x.marks||[])),ps=mine.filter(([,x])=>x.hl),my=[...S.marks].filter(([,m])=>m.ref===ref),ms=my.filter(([,m])=>!m.ty),ty=my.filter(([,m])=>m.ty),ws=[...S.words.values()].flatMap(w=>(w.spots||[]).filter(x=>R.ref&&x.ref===R.ref));
  for(let i=0;i<R.pages.length;i++){const p=R.pages[i];if(!p.hl||(only&&only!==i+1))continue;const add=(hl,cls,t=0)=>(hl||[]).filter(x=>x.p===i+1).flatMap(x=>x.r).map(r=>[...r,cls,t]);
    const now=[ps.map(([,x])=>add(x.hl,hasMarks(x)?'ps un':'ps')),ms.map(([id,m])=>!m.s&&add(m.hl,'c-'+(HLS[m.color]?m.color:'yellow')+(m.u?' ul':m.e==='r'?' rd':m.e==='s'?' sq':'')+(saved.has(id)?' sv':'')+(M.includes(id)?' sel':''),Date.parse(m.at)||0)),ws.map(x=>add(x.hl,'wd')),ws.length>0&&sameWords(p).map(x=>add(x.hl,'wd').filter(([x0,y0,w0,h0])=>!ws.some(s=>s.hl.some(z=>z.p===i+1&&z.r.some(r=>Math.min(x0+w0,r[0]+r[2])-Math.max(x0,r[0])>w0*.5&&Math.min(y0+h0,r[1]+r[3])-Math.max(y0,r[1])>h0*.5))))),!hasMarks(D)&&(curRef()===R.ref||!R.ref)&&add(D.hl,'new')].flat(3).filter(x=>x!==false),flat=[];for(let j=0;j<now.length;j+=6)flat.push(now.slice(j,j+6));
    const words=ty.filter(([,m])=>m.hl[0]?.p===i+1),sig=now.join()+words.map(([id,m])=>id+m.color+m.hl[0].r[0]+m.text+M.includes(id)).join();if(sig!==p.hsig){p.hsig=sig;fill(p.hl,flat.map(([x,y,w,t,cls,at])=>h('i',{class:cls,'data-at':at||null,style:`left:${x*100}%;top:${y*100}%;width:${w*100}%;height:${t*100}%`})),words.map(([id,m])=>{const[x,y,w]=m.hl[0].r[0];return h('div',{class:'typed'+(M.includes(id)?' sel':''),'data-id':id,'data-at':Date.parse(m.at)||null,style:`left:${x*100}%;top:${y*100}%;width:${w*100}%;color:${INKS[m.color]||INKS.black}`},m.text)}))}drawGlow(p,i+1,ms,saved);drawInk(i+1)}countLoose()}
function walk(range,fn){const root=range.commonAncestorContainer.nodeType===3?range.commonAncestorContainer.parentNode:range.commonAncestorContainer;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n=w.currentNode,pg=null;
  for(;n;n=w.nextNode()){if(n.nodeType===1){if(n.tagName==='BR'&&range.intersectsNode(n))fn(null);continue}const tl=n.parentElement.closest('.textLayer');if(!tl||!range.intersectsNode(n))continue;if(pg&&pg!==tl)fn(null);pg=tl;const a=n===range.startContainer?range.startOffset:0,b=n===range.endContainer?range.endOffset:n.length;if(b>a)fn(n,a,b,tl.parentElement)}}
const tidy=t=>t.replace(/(\p{L})[-\u00ad]\s*\n\s*(\p{Ll})/gu,'$1$2').replace(/\s+/g,' ').trim();
function grab(range){let text='';const by=new Map;walk(range,(n,a,b,pg)=>{if(!n){text+='\n';return}text+=n.data.slice(a,b);if(!n.data.slice(a,b).trim())return;const r=document.createRange();r.setStart(n,a);r.setEnd(n,b);const P=pg.getBoundingClientRect(),k=+pg.dataset.p;if(!by.has(k))by.set(k,[]);const L=by.get(k);
    for(const c of r.getClientRects()){if(c.width<1)continue;const q=[(c.left-P.left)/P.width,(c.top-P.top)/P.height,c.width/P.width,c.height/P.height],m=L[L.length-1];if(m&&Math.abs(m[1]-q[1])<q[3]*.5&&q[0]-(m[0]+m[2])<.05&&q[0]>=m[0]){const right=Math.max(m[0]+m[2],q[0]+q[2]),bot=Math.max(m[1]+m[3],q[1]+q[3]);m[1]=Math.min(m[1],q[1]);m[2]=right-m[0];m[3]=bot-m[1]}else L.push(q)}});
  return{text:tidy(text),hl:[...by].filter(([,r])=>r.length).map(([p,r])=>({p,r:r.slice(0,150).map(x=>x.map(v=>+v.toFixed(4)))}))}}
function sentenceOf(range){const tl=(range.startContainer.nodeType===3?range.startContainer.parentElement:range.startContainer).closest?.('.textLayer');if(!tl)return'';const pre=document.createRange();pre.setStart(tl,0);pre.setEnd(range.startContainer,range.startOffset);const post=document.createRange();post.setStart(range.endContainer,range.endOffset);post.setEnd(tl,tl.childNodes.length);
  const raw=r=>{let t='';walk(r,(n,a,b)=>{t+=n?n.data.slice(a,b):'\n'});return t};const flat=t=>t.replace(/(\p{L})[-\u00ad]\s*\n\s*(\p{Ll})/gu,'$1$2').replace(/\s+/g,' ');const A=flat(raw(pre)).slice(-400),B=flat(raw(post)).slice(0,400);const s=A.match(/(?:^|[.!?]\s)([^.!?]*(?:\.(?!\s)[^.!?]*)*)$/)?.[1]??A,e=B.match(/^.*?[.!?](?=\s|$)/)?.[0]??B;return(s+range.toString()+e).trim().slice(0,600)}

// ---- place and reading time
// pages that were read, as 1-15,20: a page counts after 15 seconds on it. Files from before this was counted begin with the page where the person stopped
const pageSet=s=>{const o=new Set;for(const x of String(s||'').split(',')){const[a,b]=x.split('-').map(Number);for(let i=a;i>0&&i<=(b||a)&&i<1e4;i++)o.add(i)}return o};
const pageRuns=o=>{const l=[...o].sort((a,b)=>a-b),out=[];for(const n of l){const z=out.at(-1);if(z&&z[1]===n-1)z[1]=n;else out.push([n,n])}return out.map(([a,b])=>a===b?a:a+'-'+b).join(',')};
const seenText=r=>r.seen??(r.pages>1&&r.last>1?'1-'+(r.last>=r.pages?r.pages:r.last-1):'');
const readPart=r=>{const n=[...pageSet(seenText(r))].filter(i=>i<=(r.pages||0)).length;return{n,pct:n?Math.max(1,Math.floor(n/r.pages*100)):0}};
let onPage=['',0];setInterval(()=>{const r=S.reading.get(R.ref);if(!r||!R.doc||!vis('reader')||document.hidden||$('#shelfbox')||Date.now()-lastAct>12e4&&!reading)return;const key=R.ref+'|'+R.cur;if(onPage[0]!==key)onPage=[key,0];if(++onPage[1]!==3)return;const o=pageSet(seenText(r));if(o.has(R.cur)&&r.seen!=null)return;o.add(R.cur);S.reading.set(R.ref,{...r,seen:pageRuns(o)});unsaved||=1},5e3);
let scT,lastAct=0;
const saveReading=()=>{if(R.ref&&S.reading.has(R.ref)&&S.ready.reading)put('reading/'+R.ref,S.reading.get(R.ref)).catch(()=>{})};
box.addEventListener('scroll',()=>{lastAct=Date.now();if(!R.doc||!box.clientHeight)return;const mid=box.scrollTop+box.clientHeight*.4;let lo=0,hi=R.pages.length-1;while(lo<hi){const m=(lo+hi+1)>>1;R.pages[m].e.offsetTop<=mid?lo=m:hi=m-1}R.cur=lo+1;$('#rpage').textContent=R.cur+' / '+R.pages.length;if(R.cur===R.pages.length&&R.pages.length>1)nudge();
  clearTimeout(scT);scT=setTimeout(()=>{const r=S.reading.get(R.ref);if(R.note)return void lastPage(R.note,R.cur);if(r&&r.last!==R.cur){S.reading.set(R.ref,{...r,last:R.cur});saveReading()}},2500)});
for(const x of['pointerdown','keydown'])$('#v-reader').addEventListener(x,()=>lastAct=Date.now());
let unsaved=0;setInterval(()=>{const r=S.reading.get(R.ref);if(!r||!vis('reader')||document.hidden||Date.now()-lastAct>12e4)return;const d=today(),days={...r.days,[d]:(+r.days?.[d]||0)+1};S.reading.set(R.ref,{...r,days});if(++unsaved>=3){unsaved=0;saveReading()}},6e4);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&unsaved){unsaved=0;saveReading()}});
$('#pdf').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
// the size can be locked: two fingers then move the page and never change its size, and it does not slide sideways
const ZL=(()=>{try{const o=JSON.parse(localStorage.getItem('qb-zoom'))||{};if(o.on&&o.z>=.4&&o.z<=5)return{on:true,z:o.z,x:+o.x||0}}catch{}return{on:false}})();if(ZL.on)R.zoom=ZL.z;
function drawZL(){const b=$('#zlock');face(b,ZL.on?'lock':'unlock',ZL.on?'Size is locked. Tap to unlock':'Lock the size');b.setAttribute('aria-pressed',String(ZL.on));box.classList.toggle('held',ZL.on);$('#zin').disabled=$('#zout').disabled=ZL.on}
$('#zlock').onclick=()=>{ZL.on=!ZL.on;try{localStorage.setItem('qb-zoom',JSON.stringify(ZL.on?{on:true,z:R.zoom}:{}))}catch{}drawZL();toast(ZL.on?'The size is locked. Just scroll.':'The size is free again.')};
$('#zin').onclick=()=>setZoom(R.zoom*1.2);$('#zout').onclick=()=>setZoom(R.zoom/1.2);
function mode(m){for(const x of['paper','sepia','night'])box.classList.toggle(x,x===m);$('#rmode').value=m}
$('#rmode').onchange=e=>{mode(e.target.value);try{localStorage.setItem('qb-mode',e.target.value)}catch{}};
try{mode(localStorage.getItem('qb-mode')||'sepia')}catch{mode('sepia')}
box.addEventListener('dragover',e=>e.preventDefault());box.addEventListener('drop',e=>{e.preventDefault();openFile([...e.dataTransfer.files].find(f=>/pdf/i.test(f.type+f.name)))});
let rzT,rzW=0;const rz=new ResizeObserver(()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(R.doc&&box.clientWidth&&Math.abs(box.clientWidth-rzW)>20){rzW=box.clientWidth;setZoom(R.zoom)}},200)});rz.observe(box);

