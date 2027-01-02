'use strict';
// Pen tools for the reader: coloured highlighters, words, passages, handwriting, eraser, undo.
const SVG='http://www.w3.org/2000/svg';
const INKS=colourSet('pen',1,'#'),HLS=colourSet('hl',0);
// pmm, hmm: size of the pen and the highlighter in millimetres. hp: the size of the highlighter in each paper
const T={tool:'hl',hl:'yellow',ink:'red',pmm:.55,hmm:3.8,hp:{},es:1,precise:false,u:false,tip:'r'};
try{const o=JSON.parse(localStorage.getItem('qb-tool')||'{}'),mm=(v,k)=>v>=SIZES[k].min&&v<=SIZES[k].max;if(['sel','hl','word','save','pen','erase'].includes(o.tool))T.tool=o.tool;if(HLS[o.hl])T.hl=o.hl;if(INKS[o.ink])T.ink=o.ink;
  T.pmm=mm(o.pmm,'pen')?o.pmm:[.35,.55,.9][o.w]||.55;T.hmm=mm(o.hmm,'hl')?o.hmm:[2.1,3.8,6.7][o.hw]||3.8;for(const[r,v]of Object.entries(o.hp||{}))if(mm(v,'hl'))T.hp[r]=v; // w and hw: the three sizes of earlier versions
  if(o.es>=0&&o.es<3)T.es=o.es;T.precise=!!o.precise;T.u=!!o.u;if(o.tip==='s')T.tip='s'}catch{}
const hlName=c=>HLS[c]||'';
const ERASER=[7,16,32]; // radius in thousandths of the page width
const refNow=()=>R.ref||typeof noteKey==='function'&&noteKey()||'_tmp'; // notes.js comes later, and the toolbar is drawn before it

// ---- documents that change with the pen: shown at once, stored after a short pause
const dirty={ink:new Map,marks:new Map,passages:new Map,words:new Map};
let flushT;
function setDoc(col,id,doc){doc?S[col].set(id,doc):S[col].delete(id);dirty[col].set(id,doc);clearTimeout(flushT);flushT=setTimeout(flush,800)}
function overlay(col){for(const[id,d]of dirty[col]||[])d?S[col].set(id,d):S[col].delete(id)}
function flush(){clearTimeout(flushT);for(const col in dirty)for(const[id,d]of dirty[col]){if(d?.ref==='_tmp'||d?.sent)continue;const done=()=>{if(dirty[col].get(id)===d)dirty[col].delete(id)};(d?put(col+'/'+id,d):drop(col+'/'+id)).then(done,()=>{})}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});

// ---- undo and redo. A step is a list of [collection, id, before, after]
let past=[],future=[];
function commit(ch){if(!ch.length)return;for(const[c,id,,a]of ch)setDoc(c,id,a);past.push(ch);if(past.length>100)past.shift();future=[];drawHL();drawTools()}
function step(from,to,k){const ch=from.pop();if(!ch)return false;endInk();for(const x of ch)setDoc(x[0],x[1],x[k]||null);to.push(ch);M=M.filter(id=>S.marks.has(id));drawMarkBar();drawHL();drawTools();return true}
const undo=()=>step(past,future,2),redo=()=>step(future,past,3);

// ---- toolbar
const icon=d=>{const s=document.createElementNS(SVG,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');for(const x of d.split('|')){const p=document.createElementNS(SVG,'path');p.setAttribute('d',x);s.append(p)}return s};
const TOOLS=[['sel','Select','M6 3l12 9-5.500 1L16 19l-2.500 1.500-3-6L6 18z'],['hl','Highlight','M9 14l-3 3v3h5l1.500-2|M9 14l8-10 4 3.500-8.500 10z|M3 21h18'],['pen','Pen','M4 20l1.500-5L16 4.500l3.500 3.500L9 18.500z|M14 6.500l3.500 3.500'],['word','Word','M4 19L9.500 5h1L16 19|M6 14h8|M17 11h4M19 9v4'],['save','Passage','M7 4h10v16l-5-4-5 4z'],['erase','Eraser','M8 19l-4.500-4.500L13 5l6.500 6.500L12 19z|M8.500 9.500l6.500 6.500|M8 19h12']];
TOOLS.push(['text','Type','M5 6.500V5h14v1.500|M12 5v14|M9 19h6']);
const toolFits=k=>R.note?!['sel','word','save'].includes(k):k!=='text';
let toolSig='';
function drawTools(){if(S.ready.meta){if(!five('pen').includes(T.ink))T.ink=five('pen')[0];if(!five('hl').includes(T.hl))T.hl=five('hl')[0]}const sig=JSON.stringify([T,five('pen'),five('hl'),sizeMm('hl'),!!past.length,!!future.length,!!R.note]);if(sig===toolSig)return;toolSig=sig;
  const btn=(props,...k)=>h('button',{type:'button',...props},...k);
  const sw=(k,cur,pick,cls)=>five(k).map((c,i)=>btn({class:'sw '+cls,'data-slot':k+' '+i,'aria-pressed':String(c===cur),'aria-label':k==='hl'?hlName(c):c,title:COLOURS[k][c][0]+'. Hold to choose another colour',onclick(){pick(c)}},h('i',{class:cls+' c-'+c})));
  fill($('#tools'),
    btn({class:'ico','aria-label':'Undo',title:'Undo',disabled:!past.length,onclick:undo},icon('M9 6L4 11l5 5|M4 11h10a5 5 0 010 10h-2')),
    btn({class:'ico','aria-label':'Redo',title:'Redo',disabled:!future.length,onclick:redo},icon('M15 6l5 5-5 5|M20 11H10a5 5 0 000 10h2')),
    h('span',{class:'sep'}),
    TOOLS.filter(x=>toolFits(x[0])).map(([k,n,d])=>btn({class:'tl','data-t':k,'aria-label':n,title:n,'aria-pressed':String(T.tool===k),onclick(){if(picked&&['hl','word','save'].includes(k)&&(k!=='word'||picked.range.toString().trim().split(/\s+/).length<=6))return act(k);setTool(k)}},icon(d),h('span',{},n))),
    !['sel','word','save'].includes(T.tool)&&h('span',{class:'sep'}),
    T.tool==='hl'&&[sw('hl',T.hl,c=>{T.hl=c;keepTool()},'hlc'),btn({class:'tl','aria-pressed':String(T.u),'aria-label':'Underline',title:'Underline: draw a line under the text instead of colouring it',onclick(){T.u=!T.u;keepTool()}},icon('M7 4v7a5 5 0 0010 0V4|M5 20h14')),
      !T.u&&btn({class:'tl tip','aria-label':T.tip==='r'?'Round ends. Tap for square':'Square ends. Tap for round',title:T.tip==='r'?'Round ends':'Square ends',onclick(){T.tip=T.tip==='r'?'s':'r';keepTool()}},icon(T.tip==='r'?'M8 8.500h8a3.500 3.500 0 010 7H8a3.500 3.500 0 010-7z':'M4.500 8.500h15v7h-15z')),
      !T.u&&sizeButton('hl')],
    T.tool==='erase'&&[ERASER.map((w,i)=>btn({class:'sw','aria-pressed':String(T.es===i),'aria-label':['Small','Medium','Large'][i]+' eraser',onclick(){T.es=i;keepTool()}},h('i',{class:'ring',style:`width:${10+i*8}px;height:${10+i*8}px`}))),
      btn({class:'opt','aria-pressed':String(T.precise),title:'Rub out only the part you touch',onclick(){T.precise=!T.precise;keepTool()}},T.precise?'Part of a line':'Whole line')],
    T.tool==='text'&&sw('pen',T.ink,c=>{T.ink=c;keepTool()},'inkc'),
    T.tool==='pen'&&[sw('pen',T.ink,c=>{T.ink=c;keepTool()},'inkc'),h('span',{class:'sep'}),sizeButton('pen')]);
  box.dataset.tool=T.tool;box.dataset.hl=T.hl}
function keepTool(){try{localStorage.setItem('qb-tool',JSON.stringify(T))}catch{}drawTools()}
function setTool(t){T.tool=t;$('#ering')?.remove();hideSel();hideBubble();closeMarks();endInk();keepTool()}

// ---- finding things under the pen
const at=(x,y)=>{for(let i=0;i<R.pages.length;i++){const p=R.pages[i];if(!p.near)continue;const b=p.e.getBoundingClientRect();if(x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)return{n:i+1,p,x:(x-b.left)/b.width,y:(y-b.top)/b.height,w:b.width}}return null};
const inHL=(hl,q)=>(hl||[]).some(z=>z.p===q.n&&z.r.some(r=>q.x>=r[0]-.004&&q.x<=r[0]+r[2]+.004&&q.y>=r[1]-.002&&q.y<=r[1]+r[3]+.002));
function hitWord(q){for(const[id,w]of S.words)for(const s of w.spots||[])if(R.ref&&s.ref===R.ref&&inHL(s.hl,q))return{id,hl:s.hl};return(q.p.same?.l||[]).find(x=>S.words.has(x.id)&&inHL(x.hl,q))||null}
// a drawn highlight has s: x, y, x, y, width, in thousandths of the page width. Its hl holds the words under it, or the area when there are none
const toSeg=([a,b,c,d],x,y)=>{const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)));return Math.hypot(x-a-t*u,y-b-t*v)};
const onLine=(m,q,more=2)=>m.hl[0]?.p===q.n&&toSeg(m.s,q.x*1000,q.y*1000*q.p.h/q.p.w)<=m.s[4]/2+more;
const hitMark=q=>[...S.marks].reverse().find(([,m])=>m.ref===refNow()&&(m.s?onLine(m,q):inHL(m.hl,q)))?.[0];
const hasMarks=p=>(p.marks||[]).some(m=>S.marks.has(m));
const hitPassage=q=>R.ref&&[...S.passages].find(([,p])=>p.ref===R.ref&&inHL(p.hl,q))?.[0];
const nearStroke=(s,x,y,d)=>{for(let i=0;i<s.length;i+=2)if(Math.hypot(s[i]-x,s[i+1]-y)<d)return true;return false};
const inkBox=k=>boxes(k),boxOf=k=>{const a=unpack(k).flatMap(s=>s.a),x=a.filter((_,i)=>!(i%2)),y=a.filter((_,i)=>i%2);return[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]},inBox=([a,b,c,d],x,y,m)=>x>a-m&&x<c+m&&y>b-m&&y<d+m;
// on the line itself first, then anywhere on a written word (arrows and circles count only on the line)
function hitInk(q,on){const x=q.x*1000,y=q.y*1000*q.p.h/q.p.w,all=inkOf(q.n);return(all.find(([,k])=>!glows(k)&&unpack(k).some(s=>nearStroke(dense(s.a),x,y,on?7:14)))||!on&&all.find(([,k])=>glows(k)&&unpack(k).some(s=>nearStroke(dense(s.a),x,y,s.w/2+2)))||!on&&all.find(([,k])=>!glows(k)&&k.strokes.length>2&&inBox(inkBox(k),x,y,6)))?.[0]}
// one place for taps: returns true when something was opened
function openAt(cx,cy){const q=at(cx,cy);if(!q)return false;if(window.replayTap&&replayTap(q))return true;const ink=k=>{closeMarks();hideBubble();askInk(k,q.n);return true},k=hitInk(q,true);if(k)return ink(k);endInk();const w=hitWord(q);if(w){closeMarks();bubble(w.hl,S.words.get(w.id),w.id);return true}
  const m=hitMark(q);if(m){pickMark(m);return true}const p=hitPassage(q);if(p){closeMarks();editPassage(p);return true}
  const l=hitInk(q);return l?ink(l):T.tool!=='word'&&citeAt(cx,cy)}

// ---- coloured highlights
let M=[];
function addMark(hl,text){hl=hl.filter(z=>z.r.length);if(!hl.length)return;commit([['marks',newId(),null,{ref:refNow(),hl,color:T.hl,...(T.u?{u:1}:{e:T.tip==='s'?'s':'r'}),text:text.slice(0,6000),at:new Date().toISOString()}]])}
function pickMark(id){if(S.marks.get(id)?.ty||M.some(x=>S.marks.get(x)?.ty))M=M.filter(x=>x===id);M=M.includes(id)?M.filter(x=>x!==id):[...M,id];drawMarkBar();drawHL()}
function closeMarks(){if(!M.length)return;M=[];drawMarkBar();drawHL()}
const inOrder=ids=>ids.map(id=>[id,S.marks.get(id)]).filter(x=>x[1]).sort(([,a],[,b])=>a.hl[0].p-b.hl[0].p||(Math.abs(a.hl[0].r[0][1]-b.hl[0].r[0][1])>.006?a.hl[0].r[0][1]-b.hl[0].r[0][1]:a.hl[0].r[0][0]-b.hl[0].r[0][0]));
// highlights that follow each other directly in the paper, like the lines of one sentence, are joined without [...]
function joinText(ms){let out='',was=null;const page=new Map,all=n=>{if(!page.has(n))page.set(n,squash(R.pages[n-1]?.tl?.textContent||''));return page.get(n)};for(const m of ms){if(!m.text)continue;const p=m.hl[0].p,next=was&&was.hl.at(-1).p===p&&all(p).includes(squash(was.text)+squash(m.text));out=!out?m.text:next?tidy(out+'\n'+m.text):out+' [...] '+m.text;was=m}return out}
function drawMarkBar(){const b=$('#markbar');b.hidden=!M.length;if(!M.length)return;if(M.length===1&&S.marks.get(M[0])?.ty){const id=M[0],m=S.marks.get(id);return fill(b,h('span',{class:'swrow'},fiveAnd('pen',m.color).map(c=>h('button',{class:'sw','aria-label':'Make it '+c,'aria-pressed':String(m.color===c),onclick(){commit([['marks',id,m,{...m,color:c}]]);drawMarkBar()}},h('i',{class:'inkc c-'+c})))),
    h('button',{class:'main',onclick(){typeAt(0,0,id)}},'Edit'),h('button',{onclick(){saveMarks([[id,m]],m.text)}},'Add to passages'),h('button',{onclick(){copy(m.text,'Text')}},'Copy'),h('button',{class:'bad',onclick(){M=[];commit([['marks',id,m,null]]);drawMarkBar()}},'Delete'),h('button',{class:'quiet',onclick:closeMarks},'Close'))}const list=inOrder(M),saved=M.length===1&&[...S.passages].find(([,p])=>(p.marks||[]).includes(M[0]))?.[0],text=joinText(list.map(x=>x[1])),o=!saved&&text&&overlapOf({text,ref:R.ref}),wide=o&&/grows|part/.test(o.how);
  fill(b,h('span',{class:'swrow'},fiveAnd('hl',...list.map(x=>x[1].color)).map(c=>h('button',{class:'sw','aria-label':'Make it '+hlName(c),'aria-pressed':String(list.every(x=>x[1].color===c)),onclick(){commit(list.map(([id,m])=>['marks',id,m,{...m,color:c}]));drawMarkBar()}},h('i',{class:'hlc c-'+c})))),
    saved?h('button',{class:'main',onclick(){M=[];drawMarkBar();editPassage(saved)}},'Open passage'):o&&!wide?h('button',{class:'main',onclick(){M=[];drawMarkBar();drawHL();editPassage(o.id)}},'Open saved passage'):[wide&&h('button',{class:'main',onclick(){const d=markDraft(list,text);M=[];drawMarkBar();widen(o,d)}},'Update saved passage'),text&&h('button',{class:wide?'':'main',onclick(){saveMarks(list,text)}},wide?'Save as a new one':M.length>1?'Save '+M.length+' as one passage':'Save as passage')],
    text&&h('button',{onclick(){copy(text,'Text')}},'Copy'),
    h('button',{class:'bad',onclick(){const l=list;M=[];commit(l.map(([id,m])=>['marks',id,m,null]));drawMarkBar()}},'Delete'),h('button',{class:'quiet',onclick:closeMarks},'Close'),
    M.length===1&&!saved&&h('span',{class:'hint tip'},'Tap more highlights to join them.'))}
const markDraft=(list,text)=>{if(R.note)return{text,kind:'note',hl:null,marks:null,page:'',ref:theNote()?.ref||undefined};const hl=mergeHl(list.flatMap(x=>x[1].hl));return{text,hl,marks:R.ref?list.map(x=>x[0]):null,page:String(printed(hl[0].p)),ref:R.ref||undefined}};
function saveMarks(list,text){setDraft(markDraft(list,text),true);M=[];drawMarkBar();drawHL();hot();openSide();runAI()}
function openSide(list){closeShelf();if(!list&&vis('passages')){closeSide();$('#v-passages .col').scrollTo({top:0});return}fill($('#marklist'),list||[]);$('#cap-reader').hidden=!!list;$('#side').classList.add('open');$('#side').scrollTop=0}
function loose(ref){const ps=[...S.passages.values()].filter(p=>p.ref===ref),inP=new Set(ps.flatMap(p=>p.marks||[])),txt=ps.map(p=>squash(p.text)).join('\n');return[...S.marks].filter(([id,m])=>m.ref===ref&&!m.skip&&!m.ty&&!inP.has(id)&&(m.text||'').split(/\s+/).length>3&&!txt.includes(squash(m.text))).map(x=>x[0])}
let looseT;
function countLoose(){clearTimeout(looseT);looseT=setTimeout(countNow,250)}
function countNow(){const n=R.doc?loose(refNow()).length:0;face($('#marks'),'marks','Highlights'+(n?' ('+n+' not saved)':''),n)}
const nudged=new Set;
function nudge(){const n=R.ref&&loose(R.ref).length;if(!n||nudged.has(R.ref))return;nudged.add(R.ref);toast(n===1?'One highlight in this paper is not saved as a passage.':n+' highlights in this paper are not saved as passages.','Review',listMarks)}
function listMarks(){const open=loose(refNow());const all=inOrder([...S.marks].filter(([,m])=>m.ref===refNow()).map(x=>x[0])),used=Object.keys(HLS).filter(c=>all.some(x=>x[1].color===c));let only='';const out=h('div');
  const draw=()=>{const l=all.filter(x=>!only||x[1].color===only);fill(out,h('div',{class:'swrow'},used.length>1&&used.map(c=>h('button',{class:'sw','aria-pressed':String(only===c),'aria-label':'Only '+hlName(c),onclick(){only=only===c?'':c;draw()}},h('i',{class:'hlc c-'+c}))),l.some(x=>x[1].text)&&h('button',{class:'quiet',onclick(){copy(l.filter(x=>x[1].text).map(([,m])=>m.text+' (p. '+printed(m.hl[0].p)+')').join('\n'),'Highlights')}},'Copy all')),
    l.map(([id,m])=>h('div',{class:'mkrow'},h('button',{class:'mk',onclick(){closeSide();toPage(m.hl[0].p,m.hl[0].r[0][1]);M=[id];drawMarkBar();drawHL()}},h('i',{class:'hlc c-'+m.color}),h('span',{},m.text||'Highlighted area',h('small',{},'p. '+printed(m.hl[0].p)))),open.includes(id)&&h('div',{class:'row2'},h('button',{class:'quiet',onclick(){saveMarks([[id,m]],m.text)}},'Save as passage'),h('button',{class:'quiet',onclick(){commit([['marks',id,m,{...m,skip:true}]]);listMarks()}},'Not needed')))))};draw();
  openSide([h('h3',{},all.length?'Highlights in this paper':'No highlights in this paper yet'),open.length>0&&h('p',{class:'hint'},open.length===1?'One is not saved as a passage yet. Did you forget it?':open.length+' are not saved as passages yet. Did you forget any?'),out])}

// ---- a word that was looked up in this paper is marked everywhere in it, also as tariffs, organised or cut at the end of a line
const wordForm=(t,last)=>{let r=rx(t).replace(/['’]/g,"['’]").replace(/i[sz](?=e|ation|ing)/gi,'i[sz]');if(!last||t.length<3||!/\p{L}$/u.test(t))return r;if(/[^aeiou]y$/i.test(t))return r.slice(0,-1)+"(?:y|ies|ied|ying|y['’]s)";if(/e$/i.test(t))return r.slice(0,-1)+"(?:e|es|ed|ing|e['’]s)";return r+"(?:s|es|ed|ing|['’]s|s['’])?"};
const wordRx=w=>{const l=[...new Set([w.raw,w.word].map(t=>String(t||'').toLowerCase().trim()).filter(Boolean))].map(t=>t.split(/[^\p{L}\p{N}'’]+/u).filter(Boolean)).filter(t=>t.length&&t.length<8&&t.join('').length>1);return l.sort((a,b)=>b.join('').length-a.join('').length).map(t=>t.map((x,i)=>wordForm(x,i===t.length-1)).join('[\\s\\u002d\\u2010-\\u2014]*')).join('|')};
let sameWas={};
function sameRx(){const l=R.ref?[...S.words].filter(([,w])=>(w.spots||[]).some(s=>s.ref===R.ref)):[],key=R.ref+'|'+l.map(([id,w])=>id+w.word+'/'+w.raw).join('|');if(sameWas.key===key)return sameWas;const all=l.map(([id,w])=>[id,wordRx(w),String(w.word).length]).filter(x=>x[1]).sort((a,b)=>b[2]-a[2]);
  return sameWas={key,ids:all.map(x=>x[0]),rx:all.length?new RegExp('(?<![\\p{L}\\p{N}])(?:'+all.map(x=>'('+x[1]+')').join('|')+')(?![\\p{L}\\p{N}])','giu'):null}}
/** the places of these words on one page, kept with the page until the words change */
function sameWords(p){const{key,ids,rx:r}=sameRx();if(!p.tl||R.note||!r)return[];if(p.same?.key===key)return p.same.l;if(!p.e.offsetWidth)return[];let t='';const at=[],w=document.createTreeWalker(p.tl,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  for(let n=w.nextNode();n;n=w.nextNode()){if(n.nodeType===1){if(n.tagName==='BR'){t+='\n';at.push(null)}continue}for(let i=0;i<n.length;i++)at.push([n,i]);t+=n.data}
  // a word cut at the end of a line is one word again; from: where each letter stood before
  let flat='';const from=[];for(let i=0;i<t.length;i++){const c=t[i];if((c==='-'||c==='\u00ad')&&/\p{L}/u.test(t[i-1]||'')){const m=/^[^\S\n]*\n\s*(?=\p{Ll})/u.exec(t.slice(i+1,i+20));if(m){i+=m[0].length;continue}}flat+=c;from.push(i)}
  const l=[];for(const m of flat.matchAll(r)){const k=m.slice(1).findIndex(x=>x!=null),a=at[from[m.index]],z=at[from[m.index+m[0].length-1]];if(k<0||!a||!z)continue;const g=document.createRange();g.setStart(a[0],a[1]);g.setEnd(z[0],z[1]+1);const hl=grab(g).hl;if(hl.length)l.push({id:ids[k],hl})}
  p.same={key,l};return l}

// ---- words: the bubble shows the definition, your own meaning, then Uzbek
let bub=0;
function hideBubble(){bub++;$('#bubble')?.remove()}
function bubble(hl,w,id,msg,retry){hideBubble();const z=hl[0],p=R.pages[z?.p-1];if(!p)return;const r=z.r[0],W=Math.min(330,box.clientWidth-24),x=p.e.offsetLeft+(r[0]+r[2]/2)*p.e.offsetWidth,b=h('div',{id:'bubble',role:'dialog','aria-label':'Word meaning'}),place=()=>{const top=p.e.offsetTop+r[1]*p.e.offsetHeight,bot=top+r[3]*p.e.offsetHeight+8;b.style.top=(bot+b.offsetHeight>box.scrollTop+box.clientHeight&&top-b.offsetHeight-8>box.scrollTop?top-b.offsetHeight-8:bot)+'px'},go=(t,s)=>innerWord(b,t,s,{word:w.word,show:first},{ref:R.ref,close:hideBubble,moved:place}),first=()=>{fill(b,
    h('b',{},w.word),w.kind&&h('span',{class:'hint'},' '+w.kind),sayBits(w.word),w.def&&h('p',{},pressable(w.def,go)),w.ex&&h('p',{class:'ex'},pressable(w.ex,go)),w.mine&&h('p',{class:'uz'},h('span',{class:'hint'},'You wrote: '),w.mine),w.uz&&h('p',{class:'uz'},w.uz),msg&&h('p',{},msg),w.def&&h('p',{class:'hint'},'Press a word in the meaning to look it up too.'),
    h('div',{class:'row acts'},retry&&h('button',{class:'main',onclick:retry},'Try again'),id&&h('button',{class:'quiet',async onclick(){hideBubble();const v=await dialog({title:'Your meaning of '+w.word,fields:[{id:'t',label:'In your own words',value:w.mine||'',area:3}]});if(v)setMine(id,v.t)}},w.mine?'Edit mine':'Add mine'),id&&w.alts?.length>0&&h('button',{class:'quiet',onclick(){const x=turnMeaning(S.words.get(id));S.words.set(id,x);put('words/'+id,x).catch(()=>{});bubble(hl,x,id)}},'Other meaning'),id&&ai()&&w.src!=='claude'&&h('button',{class:'quiet',onclick(){askWord(id,hl)}},'Ask Claude'),id&&h('button',{class:'quiet',onclick(){hideBubble();unmark(id)}},'Remove'),gTranslate(w.word),h('button',{class:'quiet',onclick:hideBubble},'Close')));place()};
  b.style.width=W+'px';b.style.left=Math.max(box.scrollLeft+12,Math.min(x-W/2,box.scrollLeft+box.clientWidth-W-12))+'px';box.append(b);first()}
function setMine(id,t){const w=S.words.get(id);if(!w)return;const x={...w,mine:t.slice(0,600)};S.words.set(id,x);put('words/'+id,x).then(()=>toast('Saved with '+w.word)).catch(()=>{});paint()}
async function markWord(word,sentence,hl){if(!word)return;const spot=R.ref?{ref:R.ref,hl}:null,same=w=>norm(w.word)===norm(word)||norm(w.raw)===norm(word),key=JSON.stringify(hl);
  const known=[...S.words].find(([,w])=>same(w));
  if(known){const[id,w]=known,has=(w.spots||[]).some(s=>s.ref===R.ref&&JSON.stringify(s.hl)===key),x=spot&&!has?{...w,spots:[...(w.spots||[]),spot]}:w;S.words.set(id,x);drawHL();bubble(hl,x,spot&&id);if(x!==w)put('words/'+id,x).catch(()=>{});return}
  bubble(hl,{word},null,'Looking it up...');const n=bub;
  try{const w=await meaning(word,sentence).catch(e=>{if(e?.code!=='noword')throw e;return{word,kind:'',def:'',ex:'',uz:'',from:(sentence||'').slice(0,600),src:'none'}}),id=newId(),x={...w,raw:word,box:0,due:today(),at:new Date().toISOString(),ref:R.ref||null,spots:spot?[spot]:[]};S.words.set(id,x);drawHL();if(n===bub)bubble(hl,x,spot&&id,x.src==='none'?'Not in the dictionary. Add your own meaning'+(ai()?', or ask Claude.':'.'):'');await put('words/'+id,x)}
  catch(e){if(n===bub)bubble(hl,{word},null,aiMsg(e),()=>markWord(word,sentence,hl))}}
async function askWord(id,hl){const w=S.words.get(id);bubble(hl,{word:w.word},null,'Claude is looking...');const n=bub;try{const r=await define(w.word,w.from),x={...S.words.get(id),kind:r.kind,def:r.def,ex:r.ex,uz:r.uz,src:'claude',alts:[]};S.words.set(id,x);if(n===bub)bubble(hl,x,id);await put('words/'+id,x)}catch(e){if(n===bub)bubble(hl,S.words.get(id),id,aiMsg(e))}}
function unmark(id){const w=S.words.get(id);if(!w)return;const keep=x=>{S.words.set(id,x);drawHL();put('words/'+id,x).catch(()=>{})};keep({...w,spots:(w.spots||[]).filter(s=>s.ref!==R.ref)});toast('No longer marked in this paper. The word stays in your word bank.','Undo',()=>keep({...S.words.get(id),spots:w.spots}))}

// ---- handwriting. A stroke is stored as "colour,width|x y x y", in thousandths of the page width.
// Strokes from the first version have no colour part and stay blue. A third part is the time it was begun, in tenths of a second,
// so that a recording can show what was written when. Strokes without it use the time of their group.
let I=null,inkT,line=null,lineT=0;
const pathOf=a=>{if(a.length<4)return`M${a[0]} ${a[1]}l.1 0`;let d=`M${a[0]} ${a[1]}`;for(let i=2;i<a.length-2;i+=2)d+=`Q${a[i]} ${a[i+1]} ${(a[i]+a[i+2])/2} ${(a[i+1]+a[i+3])/2}`;return d+`L${a[a.length-2]} ${a[a.length-1]}`};
// strokes of the highlighter carry their colour as h-yellow (round ends) or q-yellow (square ends) and lie under the handwriting
const glows=k=>/^[hq]-/.test(k?.strokes?.[0]||'');
const readStroke=s=>{s=String(s);const i=s.indexOf('|'),[c,w,t]=i<0?['blue',2.4]:s.slice(0,i).split(',');const g=/^([hq])-(\w+)$/.exec(c);return{g:g?.[1],c:g?(HLS[g[2]]?g[2]:'yellow'):INKS[c]?c:'blue',w:Math.min(g?60:12,+w||2.4),t:t?parseInt(t,36)*100:0,head:i<0?'blue,2.4':s.slice(0,i),a:s.slice(i+1).split(' ').map(Number),raw:s}};
const kept=f=>{const m=new WeakMap;return k=>{if(!k)return f(k);let v=m.get(k);if(!v)m.set(k,v=f(k));return v}};
const unpack=kept(k=>(k?.strokes||[]).map(r=>{const s=readStroke(r);s.t=s.t||Date.parse(k.at)||0;return s}));
const boxes=kept(boxOf);
const inkOf=n=>[...S.ink].filter(([,k])=>k.ref===refNow()&&k.p===n);
const strokeEl=s=>{const e=document.createElementNS(SVG,'path');e.setAttribute('d',pathOf(s.a));if(s.g){e.setAttribute('class','g-'+s.c);if(s.g==='q')e.setAttribute('stroke-linecap','butt')}else e.setAttribute('stroke',INKS[s.c]);e.setAttribute('stroke-width',s.w);return e};
// drawn highlights: the line, a thin edge when it is saved as a passage, and a dashed frame when it is picked
function drawGlow(p,n,list,saved){const ms=list.filter(([,m])=>m.s&&m.hl[0]?.p===n),sig=ms.map(([id,m])=>[id,m.color,m.e,m.s,saved.has(id),M.includes(id)].join()).join('|');if(p.gm&&sig===p.gsig)return;p.gsig=sig;if(!p.gm){p.gm=document.createElementNS(SVG,'g');p.glow.prepend(p.gm)}
  const el=(d,cls,a={})=>{const e=document.createElementNS(SVG,'path');e.setAttribute('d',d);e.setAttribute('class',cls);for(const k in a)e.setAttribute(k,a[k]);return e};
  p.gm.replaceChildren(...ms.flatMap(([id,m])=>{let[x,y,X,Y,w]=m.s;if(X<x)[x,y,X,Y]=[X,Y,x,y];const L=Math.hypot(X-x,Y-y)||1,u=(X-x)/L*w/2,v=(Y-y)/L*w/2,e=m.e==='s'?0:1,at={'data-at':Date.parse(m.at)||0},o=[el(`M${x} ${y}L${X} ${Y}`,'g-'+(HLS[m.color]?m.color:'yellow'),{...at,'stroke-width':w,'stroke-linecap':e?'round':'butt'})];
    if(saved.has(id))o.push(el(`M${x-v} ${y+u}L${X-v} ${Y+u}`,'gv',at));if(M.includes(id)){const a=u*e+u/w*4,b=v*e+v/w*4,c=u+u/w*4,d=v+v/w*4;o.push(el(`M${x-a+d} ${y-b-c}L${X+a+d} ${Y+b-c}L${X+a-d} ${Y+b+c}L${x-a-d} ${y-b+c}Z`,'gs',at))}return o}))}
function drawInk(n){const p=R.pages[n-1];if(!p?.ink)return;for(const v of[p.ink,p.glow])v.setAttribute('viewBox',`0 0 1000 ${1000*p.h/p.w}`);const want=inkOf(n).flatMap(([,k])=>unpack(k)),had=p.lines||(p.lines=[]);let i=0;while(i<had.length&&i<want.length&&had[i].raw===want[i].raw)i++;for(const x of had.splice(i))x.el.remove();const fresh=want.slice(i).map(s=>({raw:s.raw,t:s.t,g:s.g,el:strokeEl(s)}));had.push(...fresh);$('.insel',p.ink)?.remove();for(const x of fresh)(x.g?p.glow:p.ink).append(x.el);if(line?.p===n)(line.g?p.glow:p.ink).append(line.el);const k=I?.sel&&I.p===n&&S.ink.get(I.id);if(k){const[a,b,c,d]=inkBox(k),r=document.createElementNS(SVG,'rect');for(const[x,v]of Object.entries({x:a-8,y:b-8,width:c-a+16,height:d-b+16,rx:6,class:'insel'}))r.setAttribute(x,v);p.ink.append(r)}if(window.replayPaint)replayPaint(n)}
const pt=(e,n,b=R.pages[n-1].e.getBoundingClientRect())=>{const k=1000/b.width;return[Math.round((e.clientX-b.left)*k*10)/10,Math.round((e.clientY-b.top)*k*10)/10]};
function inkDown(e,g){clearTimeout(inkT);if(I?.sel)endInk();const q=at(e.clientX,e.clientY);if(!q?.p.ink)return;if(I&&(I.p!==q.n||I.done||JSON.stringify(S.ink.get(I.id)?.strokes||[]).length>90000))I=null;
  const s={g:g&&(T.tip==='s'?'q':'h'),c:g?T.hl:T.ink,w:sizeW(g?'hl':'pen',q.p),a:pt(e,q.n)};line={...s,t:Math.floor(Date.now()/100).toString(36),p:q.n,el:strokeEl(s)};(g?q.p.glow:q.p.ink).append(line.el)}
// the highlighter is always one straight line, in any direction. Less than 2 degrees off level or upright becomes exact, so a line of text is covered evenly
function straight([x0,y0],[x,y]){const X=Math.abs(x-x0),Y=Math.abs(y-y0);return Y<X*.035?[x0,y0,x,y0]:X<Y*.035?[x0,y0,x0,y]:[x0,y0,x,y]}
function inkMove(e){if(!line)return;if(line.g){line.a=straight(line.a,pt(e,line.p));line.el.setAttribute('d',pathOf(line.a));return}const c=e.getCoalescedEvents?.(),b=R.pages[line.p-1].e.getBoundingClientRect();for(const v of c?.length?c:[e]){const[x,y]=pt(v,line.p,b),a=line.a;if(Math.hypot(x-a[a.length-2],y-a[a.length-1])>.8)a.push(x,y)}if(!lineT)lineT=requestAnimationFrame(()=>{lineT=0;line?.el.setAttribute('d',pathOf(line.a))})}
// the words under a drawn line, in reading order. A word counts when the line covers a good part of it; when it covers none, the nearest line of text counts
function under(n,s){const tl=R.pages[n-1]?.tl,out={text:'',hl:[]};if(!tl||R.note)return out;const P=R.pages[n-1].e.getBoundingClientRect(),k=1000/P.width,H=P.height*k,W=s[4]/2,box4=r=>[(r.left-P.left)*k,(r.top-P.top)*k,(r.right-P.left)*k,(r.bottom-P.top)*k],lo=Math.min(s[1],s[3])-W-30,hi=Math.max(s[1],s[3])+W+30,le=Math.min(s[0],s[2])-W-40,ri=Math.max(s[0],s[2])+W+40;
  const words=[];let cur=null,sep='',last=null;const end=()=>{if(cur){words.push(cur);cur=null}},w=document.createTreeWalker(tl,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT),r=document.createRange();
  for(let t=w.nextNode();t;t=w.nextNode()){if(t.nodeType===1){if(t.tagName==='BR'){end();sep+='\n'}continue}const b=box4(t.parentElement.getBoundingClientRect());if(b[3]<lo||b[1]>hi||b[2]<le||b[0]>ri){end();sep+='\n';last=null;continue}
    if(last&&(Math.abs(b[1]+b[3]-last[1]-last[3])>b[3]-b[1]||b[0]-last[2]>(b[3]-b[1])*.25)){end();sep=sep||' '}last=b;
    for(const m of t.data.matchAll(/\s+|\S+/g)){if(!m[0].trim()){end();sep+=m[0];continue}r.setStart(t,m.index);r.setEnd(t,m.index+m[0].length);const q=box4(r.getBoundingClientRect());if(cur){cur.t+=m[0];cur.b=[Math.min(cur.b[0],q[0]),Math.min(cur.b[1],q[1]),Math.max(cur.b[2],q[2]),Math.max(cur.b[3],q[3])]}else{cur={t:m[0],b:q,sep};sep=''}}}
  end();const L=Math.hypot(s[2]-s[0],s[3]-s[1])||1,ux=(s[2]-s[0])/L,uy=(s[3]-s[1])/L,far=(o,most)=>{const y=(o.b[1]+o.b[3])/2;let c=0;for(let i=0;i<5;i++){const x=o.b[0]+(o.b[2]-o.b[0])*(i+.5)/5,a=(x-s[0])*ux+(y-s[1])*uy;if(a>=-W/3&&a<=L+W/3&&toSeg(s,x,y)<=most)c++}return c>1};
  let on=words.map(o=>far(o,W));if(!on.includes(true)){const mid=o=>toSeg(s,(o.b[0]+o.b[2])/2,(o.b[1]+o.b[3])/2),near=words.filter(o=>far(o,W+(o.b[3]-o.b[1])/2)),d=Math.min(...near.map(mid));on=words.map(o=>near.includes(o)&&mid(o)<=d+3)}
  words.forEach((o,i)=>{if(!on[i])return;out.text+=(out.text?(on[i-1]?o.sep||' ':' '):'')+o.t;const q=[o.b[0]/1000,o.b[1]/H,(o.b[2]-o.b[0])/1000,(o.b[3]-o.b[1])/H],m=out.hl.at(-1);if(m&&on[i-1]&&Math.abs(m[1]-q[1])<q[3]*.5&&q[0]>=m[0]&&q[0]-m[0]-m[2]<.05){const b=Math.max(m[1]+m[3],q[1]+q[3]);m[2]=Math.max(m[0]+m[2],q[0]+q[2])-m[0];m[1]=Math.min(m[1],q[1]);m[3]=b-m[1]}else out.hl.push(q)});
  out.text=tidy(out.text);out.hl=out.hl.slice(0,150);return out}
function inkUp(){if(!line)return;const l=line;line=null;l.el.remove();if(l.g){I=null;if(l.a.length<4)return;const P=R.pages[l.p-1],H=1000*P.h/P.w,s=[...l.a,l.w],g=under(l.p,s),[x,y,X,Y]=l.a,w=l.w/2;if(!g.hl.length)g.hl=[[Math.min(x,X)/1000,(Math.min(y,Y)-w)/H,Math.max(1,Math.abs(X-x))/1000,(Math.abs(Y-y)+2*w)/H]];return commit([['marks',newId(),null,{ref:refNow(),hl:[{p:l.p,r:g.hl.map(r=>r.map(v=>+v.toFixed(4)))}],color:l.c,e:l.g==='q'?'s':'r',s,text:g.text.slice(0,6000),at:new Date().toISOString()}]])}if(!I)I={id:inkOf(l.p).find(([,k])=>!glows(k)&&JSON.stringify(k.strokes).length<90000&&inBox(inkBox(k),l.a[0],l.a[1],18))?.[0]||newId(),p:l.p};const old=S.ink.get(I.id)||null,doc={ref:refNow(),p:l.p,at:old?.at||new Date().toISOString(),strokes:[...(old?.strokes||[]),l.c+','+l.w+','+l.t+'|'+l.a.join(' ')]};commit([['ink',I.id,old,doc]]);clearTimeout(inkT);inkT=setTimeout(endInk,4000)}
const yRange=k=>{const p=R.pages[k.p-1],f=p.w/p.h/1000,ys=unpack(k).flatMap(s=>s.a.filter((_,i)=>i%2));return[Math.min(...ys)*f,Math.max(...ys)*f]};
const gapTo=(k,hl)=>{const[a,b]=yRange(k);let g=9;for(const z of hl||[])if(z.p===k.p)for(const r of z.r)g=Math.min(g,Math.max(0,r[1]-b,a-r[1]-r[3]));return g};
function nearest(k,list,max){let best=null,d=max;const[a,b]=yRange(k),mid=(a+b)/2;for(const[id,hl]of list){const g=gapTo(k,hl);if(g>max)continue;const z=hl.find(z=>z.p===k.p),m=g+Math.abs(z.r[0][1]-mid)/20;if(m<d){d=m;best=id}}return best}
const nearWord=k=>nearest(k,[...S.words].flatMap(([id,w])=>(w.spots||[]).filter(s=>R.ref&&s.ref===R.ref).map(s=>[id,s.hl])),.05);
const nearPassage=k=>nearest(k,[...S.passages].filter(([,p])=>R.ref&&p.ref===R.ref&&p.hl).map(([id,p])=>[id,p.hl]),.06);
// handwriting simply stays on the page. Tapping it with a finger or the mouse shows what can be done with it
function askInk(id,n){clearTimeout(inkT);const k=S.ink.get(id);if(!k)return;const was=I?.sel&&I.p;I={id,p:n,sel:true};if(was&&was!==n)drawInk(was);drawInk(n);
  if(glows(k)){const now=readStroke(k.strokes[0]).c;fill($('#inkbar'),fiveAnd('hl',now).map(c=>h('button',{type:'button',class:'sw hlc','aria-label':HLS[c],title:HLS[c],'aria-pressed':String(c===now),onclick(){const o=S.ink.get(id);if(!o)return endInk();commit([['ink',id,o,{...o,strokes:o.strokes.map(s=>s.replace(/^([hq])-\w+/,'$1-'+c))}]]);askInk(id,n)}},h('i',{class:'hlc c-'+c}))),h('button',{class:'bad',onclick(){endInk();commit([['ink',id,S.ink.get(id),null]])}},'Delete'),h('button',{class:'quiet',onclick:endInk},'Close'));$('#inkbar').hidden=false;return}
  const wid=nearWord(k),w=S.words.get(wid),note=[...S.passages].find(([,p])=>p.ink===id)?.[0];I.word=wid;
  fill($('#inkbar'),note?h('button',{class:'main',onclick(){endInk();editPassage(note)}},'Open the note'):[w&&h('button',{class:'main',onclick(){useInk('word')}},'Add to the word “'+w.word+'”'),h('button',{class:w?'':'main',onclick(){useInk('note')}},R.note?'Add to passages':'Add to notes')],h('button',{class:'bad',onclick(){endInk();commit([['ink',id,S.ink.get(id),null]])}},'Delete'),h('button',{class:'quiet',onclick:endInk},'Close'));$('#inkbar').hidden=false}
function endInk(){clearTimeout(inkT);const n=I?.sel&&I.p;I=null;$('#inkbar').hidden=true;if(n)drawInk(n)}
function inkImage(strokes){const all=strokes.flatMap(s=>s.a),xs=all.filter((_,i)=>!(i%2)),ys=all.filter((_,i)=>i%2),x0=Math.min(...xs)-20,y0=Math.min(...ys)-20,w=Math.max(...xs)-x0+20,H=Math.max(...ys)-y0+20,k=Math.min(4,1500/Math.max(w,H)),c=h('canvas');c.width=w*k;c.height=H*k;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.scale(k,k);g.translate(-x0,-y0);g.lineWidth=2.4;g.lineCap=g.lineJoin='round';g.strokeStyle='#000';for(const s of strokes)g.stroke(new Path2D(pathOf(s.a)));return new Promise(r=>c.toBlob(r,'image/png'))}
async function useInk(how,typed){const J=I,bar=$('#inkbar'),k=S.ink.get(J?.id);if(!k)return endInk();J.done=true;const free=typed||!(ai()||HOST&&handSaved()),hint=free?'Type what you wrote.':(ai()?'Claude':'The page')+' read this. Correct it if needed.';let text='';if(!free)fill(bar,h('span',{},(ai()?'Claude is':'The page is')+' reading your handwriting...'));
  if(!free)try{text=ai()?await readInk(await inkImage(unpack(k))):await handRead(unpack(k).map(s=>s.a))}catch(x){if(I===J){fill(bar,h('span',{},x?.code==='hand'?'Your handwriting could not be read.':aiMsg(x)),h('button',{class:'main',onclick(){useInk(how,true)}},'Type it myself'),h('button',{onclick(){useInk(how)}},'Try again'),h('button',{onclick:endInk},'Close'))}return}
  if(I===J)endInk();
  if(how==='word'){const w=S.words.get(J.word);if(!w)return;const r=await dialog({title:'Your meaning of '+w.word,fields:[{id:'t',label:hint,value:text.replace(/\s*\n\s*/g,' '),area:3}]});if(r?.t)setMine(J.word,r.t);return}
  const near=nearPassage(k),q=S.passages.get(near);
  if(q){const r=await dialog({title:'Save your note',fields:[{id:'t',label:hint,value:text,area:4},{id:'as',label:'Save it as',options:[['c','A comment on “'+q.text.slice(0,50)+'...”'],['n','A separate note']],value:'c'}],ok:'Continue'});if(!r?.t)return;text=r.t;
    if(r.as==='c'){const x={...S.passages.get(near)};x.note=[x.note,text].filter(Boolean).join('\n');S.passages.set(near,x);await put('passages/'+near,x).then(()=>toast('Added to the passage as your comment')).catch(()=>{});return}}
  setDraft({text,kind:'note',ink:R.ref?J.id:null,page:R.note?'':String(printed(k.p)),ref:R.ref||theNote()?.ref||undefined},true);hot();openSide();runAI()}

// ---- eraser: handwriting by the stroke, highlights whole. One sweep is one undo step
let swept=null;
// a highlight goes when the middle of the ring comes over it, so its neighbours stay. Of a saved passage or word only the colour on the page goes:
// the passage stays under Passages, and the word in the word bank
function erase(e){const q=at(e.clientX,e.clientY);ring(e);if(!q)return;const x=q.x*1000,y=q.y*1000*q.p.h/q.p.w,rad=ERASER[T.es];swept=swept||new Map;let hit=false;
  const cut=(col,id,doc,next)=>{const key=col+id;if(!swept.has(key))swept.set(key,[col,id,doc,next]);else swept.get(key)[3]=next;next?S[col].set(id,next):S[col].delete(id);dirty[col].set(id,next);hit=true};
  {const m=rad/2000,my=m*q.p.w/q.p.h,ref=refNow(),on=hl=>(hl||[]).some(z=>z.p===q.n&&z.r.some(r=>q.x>=r[0]-m&&q.x<=r[0]+r[2]+m&&q.y>=r[1]-my&&q.y<=r[1]+r[3]+my));
    for(const[id,k]of[...S.marks])if(k.ref===ref&&!k.ty&&(k.s?onLine(k,q,rad/2):on(k.hl)))cut('marks',id,k,null);
    if(R.ref){for(const[id,p]of[...S.passages])if(p.ref===R.ref&&on(p.hl))cut('passages',id,p,{...p,hl:null,marks:null});
      for(const[id,w]of[...S.words])if((w.spots||[]).some(s=>s.ref===R.ref&&on(s.hl)))cut('words',id,w,{...w,spots:w.spots.filter(s=>!(s.ref===R.ref&&on(s.hl)))})}}
  for(const[id,k]of inkOf(q.n)){let ch=false;const left=unpack(k).flatMap(s=>{const d=dense(s.a),m=s.g?s.w/2+(T.precise?rad:rad/2):rad;if(!nearStroke(d,x,y,m))return[s.raw];ch=true;return T.precise?split(d,x,y,m).map(a=>s.head+'|'+a.join(' ')):[]});if(ch)cut('ink',id,k,left.length?{...k,strokes:left}:null)}
  if(hit)drawHL(q.n)}
// points at most 3 apart, so a small eraser cannot slip between them
function dense(a){const o=[a[0],a[1]];for(let i=2;i<a.length;i+=2){const x0=a[i-2],y0=a[i-1],n=Math.ceil(Math.hypot(a[i]-x0,a[i+1]-y0)/3);for(let j=1;j<=n;j++)o.push(Math.round((x0+(a[i]-x0)*j/n)*10)/10,Math.round((y0+(a[i+1]-y0)*j/n)*10)/10)}return o}
function split(a,x,y,r){const out=[];let cur=[];for(let i=0;i<a.length;i+=2){if(Math.hypot(a[i]-x,a[i+1]-y)<r){if(cur.length>2)out.push(cur);cur=[]}else cur.push(a[i],a[i+1])}if(cur.length>2)out.push(cur);return out}
function ring(e){let r=$('#ering');if(T.tool!=='erase'&&drag?.do!=='erase'||!R.doc)return r?.remove();if(!r){r=h('i',{id:'ering'});$('#rwrap').append(r)}const b=$('#rwrap').getBoundingClientRect(),d=ERASER[T.es]*2*(R.pages[0]?.e.offsetWidth||800)/1000;r.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-b.left-d/2}px;top:${e.clientY-b.top-d/2}px`}
box.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'||drag)ring(e)});box.addEventListener('pointerleave',()=>$('#ering')?.remove());
function eraseUp(){$('#ering')?.remove();if(swept?.size){if(I&&!S.ink.has(I.id))endInk();commit([...swept.values()])}swept=null}

// ---- selecting text
let live=null,pressed=0,lastInk=0,tapped=null,tch=null,t1=0;
let picked=null,drag=null,lastType='mouse',lastPen=0,selT,pinch=null;
const caret=(x,y)=>{let n,o;if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(x,y);n=r?.startContainer;o=r?.startOffset}else{const c=document.caretPositionFromPoint?.(x,y);n=c?.offsetNode;o=c?.offset}return n?.nodeType===3&&n.parentElement.closest('.textLayer')?{n,o}:null};
const isW=c=>/[\p{L}\p{N}'’-]/u.test(c||'');
function snap(a,b){const r=document.createRange();if(a.n===b.n&&a.o===b.o){const d=a.n.data;let i=isW(d[a.o])?a.o:isW(d[a.o-1])?a.o-1:-1;if(i>=0){let j=i+1;while(i>0&&isW(d[i-1]))i--;while(j<d.length&&isW(d[j]))j++;r.setStart(a.n,i);r.setEnd(a.n,j);return r}}const back=a.n===b.n?b.o<a.o:!!(a.n.compareDocumentPosition(b.n)&Node.DOCUMENT_POSITION_PRECEDING);let[s,e]=back?[b,a]:[a,b],so=s.o,eo=e.o;while(so>0&&isW(s.n.data[so-1])&&isW(s.n.data[so]))so--;while(eo<e.n.length&&isW(e.n.data[eo])&&(eo===0||isW(e.n.data[eo-1])))eo++;r.setStart(s.n,so);r.setEnd(e.n,eo);return r}
const setSel=r=>{const s=getSelection();s.removeAllRanges();s.addRange(r)};
function offer(range,auto){const t=range.toString().trim();if(!t||!box.contains(range.commonAncestorContainer))return hideSel();picked={range:range.cloneRange()};const words=t.split(/\s+/).length;
  if(auto&&T.tool==='hl')return act('hl');if(auto&&T.tool==='word'&&words<=6)return act('word');if(auto&&T.tool!=='sel'&&words>3)return act('save');
  drawPick(words);$('#selbar').hidden=false;placeSel()}
// right beside the selection. With a finger it keeps clear of Chrome's own menu above the text and its search bar at the bottom
function placeSel(){if(!picked)return;const bar=$('#selbar'),v=$('#v-reader').getBoundingClientRect(),b=box.getBoundingClientRect(),s=picked.range.getBoundingClientRect(),sd=$('#side').classList.contains('open')&&$('#side').getBoundingClientRect(),H=bar.offsetHeight,sheet=sd&&sd.left<b.left+100;
  const top=b.top+8,end=Math.min(b.bottom,innerHeight-(lastType==='mouse'?0:120),sheet?sd.top:1e5)-H-8,above=s.top-76-H;const y=lastType!=='touch'?(Math.max(s.top,b.top)+Math.min(s.bottom,b.bottom)-H)/2:above>=top?above:s.bottom+44;bar.style.top=Math.max(top,Math.min(end,y))-v.top+'px';bar.style.left=Math.max(b.left+6,Math.min(s.right+10,(sd&&!sheet?sd.left:b.left+box.clientWidth)-bar.offsetWidth-6))-v.left+'px'}
box.addEventListener('scroll',()=>{if(picked&&!$('#selbar').hidden)placeSel()},{passive:true});
// with the highlighter on, a selection made with a finger is coloured at once, and the colour follows when the selection is made longer
function liveMark(range){const g=grab(range),hl=g.hl.filter(z=>z.r.length);hideSel();if(!hl.length||!g.text)return;let m=live&&S.marks.get(live.id);if(m)try{const a=live.range;if(range.compareBoundaryPoints(Range.END_TO_START,a)>0||range.compareBoundaryPoints(Range.START_TO_END,a)<0)m=null}catch{m=null}
  if(m&&past.at(-1)===live.ch){if(m.text===g.text.slice(0,6000))return;const d={...m,hl,text:g.text.slice(0,6000)};live.ch[0][3]=d;live.range=range.cloneRange();setDoc('marks',live.id,d);drawHL()}
  else{addMark(hl,g.text);const ch=past.at(-1);live={id:ch[0][1],ch,range:range.cloneRange()}}
  if(lastType!=='touch'){live=null;getSelection().removeAllRanges()}}
// two quick taps on the same spot change between pen and highlighter
function twice(x,y,t,tool){if(!['sel','pen','hl'].includes(tool)){tapped=null;return false}const p=tapped;if(p&&p.tool===tool&&t-p.t<520&&Math.hypot(x-p.x,y-p.y)<26){tapped=null;line?.el.remove();line=null;if(p.ch&&past.at(-1)===p.ch){undo();future.pop()}const n=tool==='pen'?'hl':'pen';setTool(n);toast(n==='pen'?'Pen':'Highlighter');return true}tapped={x,y,t,tool};return false}
function hideSel(){$('#selbar').hidden=true;$('#selbar').dataset.sub='';picked=null}
function act(a){const p=picked;hideSel();if(!p)return;const range=p.range,g=grab(range),s=a==='word'?sentenceOf(range):'';getSelection().removeAllRanges();if(a==='no'||!g.text)return;
  if(a==='hl')addMark(g.hl,g.text);
  else if(a==='save'){setDraft({text:g.text,hl:g.hl,page:String(printed(g.hl[0]?.p)),ref:R.ref||undefined},true);hot();openSide();runAI()}
  else if(g.hl.length)markWord(g.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,''),s,g.hl)}
// journal pages rarely start at 1: use the page range in the reference when it covers the PDF
function printed(p){const m=String(S.refs.get(R.ref)?.pages||'').match(/^(\d+)\s*[-–]+\s*(\d+)$/);if(m&&+m[2]-+m[1]+1===R.pages.length)return+m[1]+p-1;return p||''}
$('#sideclose').onclick=closeSide;

// typing on a note: a tap on typed words picks them, a tap beside them starts new words
function tapText(x,y){const q=at(x,y),m=q&&hitMark(q);if(q&&window.replayTap&&replayTap(q))return;if(m&&S.marks.get(m)?.ty){if(M.includes(m))typeAt(x,y,m);else pickMark(m);return}if(M.length)return closeMarks();typeAt(x,y)}

// ---- pen, finger and mouse
box.addEventListener('pointerdown',e=>{lastType=e.pointerType;if(!R.doc||!e.isPrimary||e.target.closest('#bubble')||pinch)return;const pen=e.pointerType==='pen',flip=pen&&(e.button===5||e.button===2);
  if(!pen&&e.pointerType!=='mouse'&&!box.classList.contains('finger'))return;if(e.button>0&&!flip)return;if(e.pointerType==='mouse'&&(e.offsetX>e.target.clientWidth&&e.target===box))return;
  if(pen)lastPen=Date.now();if(picked)getSelection().removeAllRanges();hideSel();hideBubble();drag={x:e.clientX,y:e.clientY,t:e.timeStamp,pt:e.pointerType,moved:false,do:flip?'erase':T.tool};
  // the highlighter draws like the pen, anywhere. With Underline on it follows the text
  if(drag.do==='hl'&&!T.u){drag.do='pen';drag.g=true}if(e.target.closest('.morep'))return void(drag=null);try{box.setPointerCapture(e.pointerId)}catch{}
  if(drag.do==='pen'){if(!drag.g)closeMarks();inkDown(e,drag.g)}else if(drag.do==='erase'){closeMarks();erase(e)}else drag.a=caret(e.clientX,e.clientY);if(pen&&(drag.do==='pen'||drag.do==='hl')){const d=drag;d.hold=setTimeout(()=>holdPen(d),d.do==='pen'&&!d.g?480:750)}});
// writing writes. Holding the pen still on a word selects it, and moving on makes the selection longer. The tool stays the same
function holdPen(d){if(drag!==d||d.up||d.far)return;const c=caret(d.x,d.y);if(!c)return;const r=snap(c,c);if(!r.toString().trim()||![...r.getClientRects()].some(q=>d.x>q.left-5&&d.x<q.right+5&&d.y>q.top-4&&d.y<q.bottom+4))return;line?.el.remove();line=null;d.do='sel';d.held=true;d.a=c;d.b=null;tapped=null;setSel(r);navigator.vibrate?.(12)}
box.addEventListener('pointermove',e=>{if(!drag)return;if(e.pointerType==='pen')lastPen=Date.now();if(!drag.far&&!drag.held&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7){drag.far=true;clearTimeout(drag.hold)}if(drag.do==='pen')return inkMove(e);if(drag.do==='erase')return erase(e);if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;const c=caret(e.clientX,e.clientY);if(!c)return;if(!drag.a){drag.a=c;return}drag.b=c;if(drag.moved)setSel(snap(drag.a,c))});
box.addEventListener('pointerup',e=>{if(!drag)return;const d=drag;setTimeout(()=>{if(drag===d)drag=null},60);d.up=true;clearTimeout(d.hold);if(d.held){const r=d.b&&d.moved?snap(d.a,d.b):snap(d.a,d.a);setSel(r);closeMarks();return offer(r)}const quick=d.pt!=='mouse'&&!d.far&&e.timeStamp-d.t<320&&(d.do!=='pen'||d.g||d.t-lastInk>900||tapped);if(d.pt!=='touch'&&!d.far&&!d.moved&&d.do!=='erase'&&e.timeStamp-d.t<400&&(d.do!=='pen'||d.g||d.t-lastInk>900)&&tapRead(e.clientX,e.clientY)){line?.el.replaceWith();line=null;tapped=null;return}if(!quick)tapped=null;else if(twice(e.clientX,e.clientY,e.timeStamp,d.g?'hl':d.do))return;if(d.g&&!d.far){line?.el.remove();line=null;if(!openAt(e.clientX,e.clientY))closeMarks();return}if(d.g)closeMarks();if(d.do==='pen'){if(e.pointerType!=='pen'&&(!I||I.by!==e.pointerType)&&line?.a.length<=4){const el=line.el,l=line;line=null;if(openAt(e.clientX,e.clientY)){el.remove();return}line=l}inkUp();if(I)I.by=e.pointerType;if(quick&&tapped)tapped.ch=past.at(-1);else lastInk=e.timeStamp;return}if(d.do==='erase')return eraseUp();if(d.do==='text'){if(!d.moved)setTimeout(()=>tapText(e.clientX,e.clientY));return}
  if(!d.moved){if(openAt(e.clientX,e.clientY))return;closeMarks();if(d.do!=='hl'&&d.a&&!(d.do==='sel'&&d.pt==='mouse')){const r=snap(d.a,d.a);if(r.toString().trim()){setSel(r);offer(r,d.do==='word')}}return}
  closeMarks();if(d.a&&d.b){const r=snap(d.a,d.b),n=r.endContainer;let o=r.endOffset;if(d.do==='save')while(o<n.length&&/[.,;:!?)”"]/.test(n.data[o]))o++;r.setEnd(n,o);setSel(r);offer(r,true)}
  else if(d.do==='hl'){ // figures and scanned pages have no text: mark the area itself
    const q=at(d.x,d.y),z=at(e.clientX,e.clientY);if(q&&z&&q.n===z.n){const x=Math.min(q.x,z.x),w=Math.abs(q.x-z.x),y=Math.min(q.y,z.y),t=Math.abs(q.y-z.y),H=.016;if(w>.01)addMark([{p:q.n,r:[[x,t<H?(q.y+z.y)/2-H/2:y,w,Math.max(H,t)].map(v=>+v.toFixed(4))]}],'')}}});
box.addEventListener('pointercancel',()=>{if(!drag)return;clearTimeout(drag.hold);if(drag.do==='pen')inkUp();if(drag.do==='erase')eraseUp();drag=null});
box.addEventListener('mousedown',e=>{if(drag)e.preventDefault()});
box.addEventListener('dblclick',e=>{if(lastType!=='mouse'||!R.doc||T.tool==='pen'||T.tool==='erase'||e.target.closest('#bubble'))return;const c=caret(e.clientX,e.clientY),r=c&&snap(c,c);if(r?.toString().trim()){setSel(r);offer(r,T.tool==='hl')}});
box.addEventListener('contextmenu',e=>{if(drag||Date.now()-lastPen<1500)e.preventDefault()});
// the pen never scrolls, and a resting palm does not move the page while writing. Two fingers zoom
const span2=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
// a short tap with two fingers undoes the last change, with three fingers it comes back
function endTouch(){if(drag&&!drag.up){clearTimeout(drag.hold);if(drag.do==='erase')eraseUp();line?.el.remove();line=null;drag=null}}
box.addEventListener('touchstart',e=>{if(e.target.closest('#bubble'))return;if((drag&&!drag.up&&drag.pt!=='touch')||Date.now()-lastPen<600){if(e.cancelable)e.preventDefault();tch=null;return}const n=e.touches.length;if(n===1){t1=e.timeStamp;tch=null;return}if(!R.doc)return;if(e.cancelable)e.preventDefault();
  if(!tch){endTouch();tapped=null;hideBubble();tch={t:t1,n,at:new Map,off:false};pinch={d:span2(e.touches),z:R.zoom,on:false}}tch.n=Math.max(tch.n,n);tch.last=e.timeStamp;for(const t of e.touches)if(!tch.at.has(t.identifier))tch.at.set(t.identifier,[t.clientX,t.clientY])},{passive:false});
box.addEventListener('touchmove',e=>{if(tch)for(const t of e.touches){const a=tch.at.get(t.identifier);if(a&&Math.hypot(t.clientX-a[0],t.clientY-a[1])>14)tch.off=true}if(!pinch||e.touches.length!==2)return;if(e.cancelable)e.preventDefault();const t=e.touches,d=span2(t);if(ZL.on){const y=(t[0].clientY+t[1].clientY)/2;if(tch?.off&&pinch.y!=null)box.scrollTop+=pinch.y-y;pinch.y=y;return}if(!pinch.on){if(Math.abs(d-pinch.d)<12)return;pinch.on=true;pinch.d=d;if(tch)tch.off=true}if(ZL.on)return;setZoom(pinch.z*d/pinch.d,(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2,true)},{passive:false});
box.addEventListener('touchend',e=>{if(pinch&&e.touches.length<2){const on=pinch.on;setTimeout(()=>pinch=null,80);if(on&&!ZL.on){pinch.on=false;setZoom(R.zoom)}}
  if(tch&&!e.touches.length){const g=tch;tch=null;if(!g.off&&e.timeStamp-g.t<450&&g.last-g.t<250&&g.n<4){if(e.cancelable)e.preventDefault();g.n===2?undo():redo()}}});
box.addEventListener('touchcancel',()=>{tch=null;pinch=null});
document.addEventListener('selectionchange',()=>{clearTimeout(selT);if(drag||!vis('reader'))return;selT=setTimeout(()=>{if(drag)return;const s=getSelection();if(!s.rangeCount||s.isCollapsed){live=null;if(Date.now()-pressed>700&&!$('#selbar').dataset.sub)hideSel();return}if(box.contains(s.anchorNode)&&box.contains(s.focusNode)){const r=s.getRangeAt(0);if(picked&&!$('#selbar').hidden&&r.toString()===picked.range.toString())return;if(T.tool==='hl')liveMark(r);else offer(r)}},350)});
box.addEventListener('click',e=>{if(drag||pinch||lastType!=='touch'||!getSelection().isCollapsed||e.composedPath().some(x=>x.id==='bubble'))return;if(e.target.closest('.morep,.typing'))return;if(T.tool==='text')return tapText(e.clientX,e.clientY);if(tapRead(e.clientX,e.clientY))return;if(twice(e.clientX,e.clientY,e.timeStamp,T.tool))return;hideBubble();if(!openAt(e.clientX,e.clientY)){closeMarks();if(!picked)hideSel()}});
addEventListener('keydown',e=>{if(!vis('reader')||e.target.closest?.('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]'))return;const z=(e.ctrlKey||e.metaKey)&&e.key.toLowerCase();if(z==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if(z==='y'){e.preventDefault();redo()}else if(e.key==='Escape'){hideBubble();closeMarks();endInk();hideSel()}});
// Escape always leads back to the normal page, also while a field has the focus. In full screen the browser keeps the key and only says that full screen has ended
addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&vis('reader')&&!document.querySelector('dialog[open]'))toNormal()});

$('#finger').onclick=e=>{const on=box.classList.toggle('finger');e.currentTarget.setAttribute('aria-pressed',on)};
$('#marks').onclick=()=>$('#side').classList.contains('open')&&$('#marklist').firstChild?closeSide():listMarks();
function setFull(on){const b=$('#full');document.body.classList.toggle('full',on);b.setAttribute('aria-pressed',on);face(b,on?'menuon':'menuoff',on?'Show the menu (Esc)':'Hide the menu')}
const toNormal=()=>{setMax(false);if(document.body.classList.contains('full'))setFull(false)};
$('#full').onclick=()=>setFull(!document.body.classList.contains('full'));
// only the paper: no tools, no menu, and the bars of the browser go too where the device allows it
let maxT=0,maxTold=false;const peek=()=>{if(!isMax())return;$('#unmax').classList.add('on');clearTimeout(maxT);maxT=setTimeout(()=>$('#unmax').classList.remove('on'),3000)};
function setMax(on){if(on===isMax())return;const n=R.cur,p=R.pages[n-1]?.e,y=p?(box.scrollTop-p.offsetTop)/p.offsetHeight:0;closeSide();hideSel();closeMarks();document.body.classList.toggle('max',on);if(R.doc){layout();for(const q of R.pages)if(q.near)paintPage(+q.e.dataset.p);if(p)box.scrollTop=p.offsetTop+y*p.offsetHeight}
  if(on){peek();maxTold||(maxTold=true,toast(matchMedia('(pointer:fine)').matches?'Press Esc to go back. The small button comes when you move the mouse.':'Tap the page with a finger to bring the small button back.'));document.documentElement.requestFullscreen?.({navigationUI:'hide'}).catch(()=>{})}else{clearTimeout(maxT);$('#unmax').classList.remove('on');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}}
$('#maxi').onclick=()=>R.doc?setMax(true):toast('Open a paper first.');$('#unmax').onclick=()=>setMax(false);
// a link to another tab or app makes the browser leave the full screen. The page then keeps its big form, and the first press after coming back fills the screen again
let away=false,awayT=0,againOff=null;
addEventListener('click',e=>{if(e.target.closest?.('a[target=_blank]')){away=true;clearTimeout(awayT);awayT=setTimeout(()=>{if(!document.hidden)away=false},6e3)}},true);
document.addEventListener('visibilitychange',()=>{clearTimeout(awayT);if(!document.hidden)awayT=setTimeout(()=>away=false,1500)});
window.stillFull=big=>{if(!away&&!document.hidden)return false;againOff?.();const ON=['pointerup','mousedown','keydown'],off=()=>{for(const t of ON)removeEventListener(t,again,true);againOff=null};
  function again(e){if(document.fullscreenElement||!big())return off();if(e.key==='Escape'||e.target.closest?.('#unmax,a[target=_blank]'))return;document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(()=>{off();if(!big())document.exitFullscreen().catch(()=>{})},()=>{})}
  for(const t of ON)addEventListener(t,again,true);againOff=off;return true};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&isMax()&&!stillFull(isMax))toNormal()});addEventListener('hashchange',()=>{if(!vis('reader'))setMax(false)});
box.addEventListener('click',()=>{if(lastType!=='pen')peek()});box.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!e.buttons)peek()});
drawTools();
