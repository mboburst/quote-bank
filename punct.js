'use strict';
// ---- punctuation that corrects itself. A small model on this device gives the chance of each mark after each word;
// the rules here decide what to change. Quotations, citations, formulas and abbreviations stay as they are
const PM=['','.',',','?','',':'],ABBR=/^(\p{L}|e\.?g|i\.?e|al|etc|vs|cf|ca|pp?|no|nos|vol|ed|eds|fig|figs|eq|eqs|sec|ch|dr|mr|mrs|ms|prof|st|inc|ltd|u\.s|u\.k|approx|resp|\p{L}(\.\p{L})+)$/iu;
// the words of one paragraph: w the word, m the mark after it, at where the mark stands in the text, lock what must stay
// skip: pieces [from,to,as] that are citations or formulas. as is the word they stand for, if any. A mark can stand after the citation that follows a word
function punctWords(text,skip=[]){const out=[];let q=0,br=0;const re=/\S+/g,flat=skip.filter(s=>s[1]>s[0]),named=new Map;let t=text;for(const[a,b,as]of flat){if(as)named.set(a,as);t=t.slice(0,a)+(as?'\u0003':'\u0001').repeat(b-a)+t.slice(b)}t=t.replace(/[\u200b\ufeff]/g,'\u0002');
  for(let x;x=re.exec(t);){let s=x[0],i=x.index;const f=s.indexOf('\u0003'),c=s.indexOf('\u0001');
    if(f>=0){const z=s.lastIndexOf('\u0003')+1,e=/^[\u0002]*([.,;:?!]*)/.exec(s.slice(z));out.push({w:named.get(i+f)||'x',from:i,to:i+z,m:e[1],at:i+z+e[0].length-e[1].length,lock:true});continue}
    // a citation right after a word: the mark of the word is the one behind the citation
    if(c>=0){const e=/^[^\u0001]*[\u0001\u0002]+([^\u0001]*)$/.exec(s),prev=out.at(-1);if(!prev||!e||!/^[\u0002]*[.,;:?!]?[\u0002]*$/.test(e[1])||/[^\u0001\u0002]/.test(s.slice(0,c))){if(prev)prev.lock=true;continue}const k=e[1].replace(/\u0002/g,'');if(prev.m&&k)prev.lock=true;else if(!prev.m){prev.m=k;prev.at=i+s.length-e[1].length+Math.max(0,e[1].indexOf(k));prev.cited=true}continue}
    if(/^[\u0002]*[(\[]/.test(s)&&out.length&&!out.at(-1).m)out.at(-1).lock=true;const open=(s.match(/[“„«]/g)||[]).length,shut=(s.match(/[”»]/g)||[]).length,plain=(s.match(/"/g)||[]).length,was=q||br;q+=open-shut;if(plain%2)q=q?0:1;q=Math.max(0,q);br=Math.max(0,br+(s.match(/[(\[]/g)||[]).length-(s.match(/[)\]]/g)||[]).length);
    const m=/^([\u0002]*)(.*?)([\u0002]*)([.,;:?!]*)([\u0002]*)$/.exec(s),w=m[2].replace(/\u0002/g,'');if(!/[\p{L}\p{N}]/u.test(w)){const p=out.at(-1);if(p)p.lock=true;continue}
    out.push({w:w.replace(/^[(\["“„]+|[)\]"”]+$/g,''),from:i+m[1].length,to:i+m[1].length+m[2].length,m:m[4],at:i+m[1].length+m[2].length+m[3].length,
      lock:!!(was||q||br||plain||open||shut||/[)\]”]$/.test(w)||m[4].length>1||/[;:!]/.test(m[4])||/\u0002./.test(m[2])||m[4]==='.'&&ABBR.test(w)||/^(https?:|www\.|\d+[.)]$)/.test(w))})}
  out.forEach((x,i)=>{x.sig=out.slice(Math.max(0,i-3),i+1).map(y=>y.w.toLowerCase()).join(' ')});return out}
// PT was set on 26 abstracts about food trade with the mistakes of handwriting, and checked on 26 others: 94 of 100 changes were right.
// what to change: [number of the word, new mark]. mine: the page put the present mark there, so it weighs nothing
// ahead: words that must follow before a place is judged. end: the text is finished, so the last word counts too
const PT={dot:.45,comma:.72,any:.8,quest:.6,toDot:.65,toComma:.7,toQuest:.75,offC:.98,offD:.95,keep:.35};
function punctPlan(U,P,{ahead=0,end=false}={}){const out=[],n=U.length;for(let i=0;i<n;i++){const u=U[i],last=i===n-1;if(u.lock||(last?!end:n-1-i<ahead))continue;const p=k=>P[i*6+k],none=p(0)+p(4),c=u.m;let to=c;
    if(last){if(!c&&n>3)to=p(3)>.6?'?':'.'}
    else if(!c||u.mine){to=p(1)>PT.dot?'.':p(3)>PT.quest?'?':p(2)>PT.comma?',':p(1)+p(2)+p(3)>PT.any&&p(5)<.1?(p(1)>p(2)?'.':','):'';if(c&&to!==c&&P[i*6+PM.indexOf(c)]>PT.keep)to=c}
    else if(c===',')to=p(1)>PT.toDot?'.':none>PT.offC?'':c;
    else if(c==='.')to=p(3)>PT.toQuest?'?':p(2)>PT.toComma?',':none>PT.offD?'':c;
    if(to!==c)out.push([i,to])}return out}

// a capital after a full stop, and none after a comma. Only words that are surely not names lose their capital
const PLOW=new Set('a an the this that these those it its he she they we you his her their our there here in on at by for from to of with without as if when while where because since although though however therefore thus hence moreover furthermore finally first second third then also but and or so yet both each many most some several such all any no not only even after before during under over between among through within which who what how why recent previous other another one two three is are was were has have had can could may might will would should does do did'.split(' '));
function punctCase(w,big,has){return big?/^\p{Ll}/u.test(w)&&!/^\p{Ll}\p{Lu}/u.test(w)?w[0].toUpperCase():'':/^\p{Lu}(\p{Ll}*)$/u.test(w)&&w!=='I'&&(PLOW.has(w.toLowerCase())||has?.(w.toLowerCase()))?w[0].toLowerCase():''}

// ---- the model works beside the page
const PN={w:null,ok:null,n:0,wait:new Map,tell:null},pstore=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch{return null}};
function canPunct(){return!!HOST}
const punctSaved=()=>pstore('qb-punct-in')==='1';
function punctOn(){return canPunct()&&punctSaved()&&pstore('qb-punct')!=='0'}
function punctStart(tell){PN.tell=tell||PN.tell;if(PN.ok)return PN.ok;return PN.ok=new Promise((ok,no)=>{const bad=m=>{console.error(m);PN.w?.terminate();PN.w=PN.ok=null;for(const x of PN.wait.values())x[1](Error('punct'));PN.wait.clear();no(Error('punct'))};
    try{PN.w=new Worker('punct.worker.js',{type:'module'})}catch(e){return bad(e)}PN.w.onerror=e=>bad(e.message||'worker');
    PN.w.onmessage=({data:d})=>{if(d.mb!=null)return PN.tell?.(d.mb);if(d.ready){pstore('qb-punct-in','1');return ok()}if(d.fail)return bad(d.fail);const x=PN.wait.get(d.id);PN.wait.delete(d.id);if(x)d.error?x[1](Error(d.error)):x[0](d.p)}})}
async function punctAsk(words){await punctStart();const id=++PN.n;return new Promise((ok,no)=>{PN.wait.set(id,[ok,no]);PN.w.postMessage({id,words})})}
// ---- spelling and grammar: a second worker of the same kind (fix.worker.js)
const FN={w:null,ok:null,n:0,wait:new Map};
function fixSaved(){return pstore('qb-fix-in')==='1'}
function fixOn(){return punctOn()&&fixSaved()}
function fixStart(tell){FN.tell=tell||FN.tell;if(FN.ok)return FN.ok;return FN.ok=new Promise((ok,no)=>{const bad=m=>{console.error(m);FN.w?.terminate();FN.w=FN.ok=null;for(const x of FN.wait.values())x[1](Error('fix'));FN.wait.clear();no(Error('fix'))};
    try{FN.w=new Worker('fix.worker.js',{type:'module'})}catch(e){return bad(e)}FN.w.onerror=e=>bad(e.message||'worker');
    FN.w.onmessage=({data:d})=>{if(d.mb!=null)return FN.tell?.(d.mb);if(d.ready){fixTeach();pstore('qb-fix-in','1');return ok()}if(d.fail)return bad(d.fail);const x=FN.wait.get(d.id);FN.wait.delete(d.id);if(x)d.error?x[1](Error(d.error)):x[0](d.p)}})}
// the words of this person's saved passages, papers and word bank are never spelling mistakes. A draft can hold mistakes, so it does not count
function fixTeach(){if(FN.w)try{FN.w.postMessage({own:handWords(false)})}catch(e){console.error(e)}}
async function fixAsk(job){await fixStart();const id=++FN.n;return new Promise((ok,no)=>{FN.wait.set(id,[ok,no]);FN.w.postMessage({id,...job})})}
// asks once before the large download. true when the readers are ready
async function punctGet(){const need=(punctSaved()?0:60)+(fixSaved()?0:65);if(need&&!await dialog({title:'Correct my writing',text:'The page corrects spelling, grammar and punctuation. The first time, it loads small language readers of about '+need+' MB. Use Wi-Fi. After that they stay on this device, work offline, and your text is not sent anywhere.',ok:'Load them'}))return false;
  const mb=[0,0],say=()=>{if(PN.wait.size+FN.wait.size===0&&mb[0]+mb[1]>1)toast('Getting ready to correct... '+Math.round(mb[0]+mb[1])+' MB')},slow=setTimeout(()=>toast('Getting ready to correct...'),400);
  try{await Promise.all([punctStart(n=>{mb[0]=n;say()}),fixStart(n=>{mb[1]=n;say()})]);clearTimeout(slow);if(!$('#toast').hidden&&/^Getting ready to/.test($('#toast').textContent))$('#toast').hidden=true;return true}catch{clearTimeout(slow);toast('The readers did not load. Check the connection.');return false}}
