'use strict';
// Suggestions made by the page itself: no account, no limit, and they work offline.
// Claude is an extra that runs only when the person presses a button that names it.
const ai=()=>ask&&!ask.free&&!S.settings.noai?ask:null;
const STOP=new Set(('a about above after again all also although among an and any are as at be because been before being below between both but by can could did do does during each et al either few for from further had has have he her here his how however i if in into is it its itself just may might more most much must no nor not now of off on once one only or other our out over own paper per same shall she should so some such study than that the their them then there these they this those though through thus to too two under until up use used using very via was we were what when where whether which while who whom whose why will with within without would you your three first second table figure section').split(' '));
const stem=w=>w.length<4?w:w.replace(/(isation|ization)$/,'iz').replace(/(ising|izing|ised|ized|ises|izes|ise|ize)$/,'iz').replace(/ies$/,'y').replace(/(sses|xes|ches|shes)$/,m=>m.slice(0,-2)).replace(/([^s])s$/,'$1').replace(/(ing|ed|ly|ment|ness)$/,m=>w.length-m.length>3?'':m).replace(/e$/,'');
const bagKept=new Map;
function bag(s){let v=bagKept.get(s);if(!v){v=new Map;for(const w of norm(s).split(' '))if(w.length>2&&!STOP.has(w)&&!/^\d+$/.test(w)){const k=stem(w);v.set(k,(v.get(k)||0)+1)}if(bagKept.size>20000)bagKept.clear();bagKept.set(s,v)}return v}
// how alike two texts are; rare words count more
function like(a,b,idf){let x=0,na=0,nb=0;for(const[k,n]of a){const w=(1+Math.log(n))*idf(k);na+=w*w;const m=b.get(k);if(m)x+=w*(1+Math.log(m))*idf(k)}for(const[k,n]of b){const w=(1+Math.log(n))*idf(k);nb+=w*w}return x?x/Math.sqrt(na*nb):0}
const rarity=(bags)=>{const df=new Map;let n=0;for(const b of bags){n++;for(const k of b.keys())df.set(k,(df.get(k)||0)+1)}return k=>Math.log(1+(n+1)/(1+(df.get(k)||0)))};

// ---- categories: words of the heading, a list of trade terms for each heading, and what you filed before
const LAND={kazakhstan:/\bkazak/,uzbekistan:/\buzbek/,kyrgyzstan:/\bkyrgyz/,tajikistan:/\btajik/,turkmenistan:/\bturkmen/,pakistan:/\bpakistan/,'sri lanka':/\bsri lank/,armenia:/\barmenia/};
const LANDW=new Set(Object.keys(LAND).concat('europe','eu','central','asia').map(stem));let TRM=null;
function catTerms(){const key=[...S.cats].length+':'+[...S.cats.values()].map(c=>c.name).join('|');if(TRM?.key===key)return TRM;const own=new Map;for(const l of(window.TERMS||'').split('\n')){const i=l.indexOf(': ');if(i>0)own.set(norm(l.slice(0,i)),l.slice(i+2).split(', ').map(t=>t.trim()))}
  const wide=new Set;for(const f of fieldTree()){const k=norm(f.name);if(!own.has(k)){own.set(k,f.terms.split(', '));wide.add(k)}}
  const df=new Map,list=[];for(const c of S.cats.keys()){const name=norm(catName(c)),path=norm(catPath(c).join(' ')),words=[...new Set(name.split(' ').filter(w=>w.length>2&&!STOP.has(w)&&!/^(effects?|trade|other|general|main|role|data)$/.test(w)).map(stem))],terms=(own.get(name)||[]).map(t=>{const open=t.endsWith('*'),n=t.split('*').map(norm).join('* ').trim();return{t:t.replace(/\*/g,''),n:norm(t).split(' ').length,rx:new RegExp(' '+t.split('*').map(p=>norm(p)).filter(Boolean).join('[a-z]* ?').replace(/ +/g,' +')+(open?'[a-z]*':'')+'(?= )')}});
    for(const w of words)df.set(w,(df.get(w)||0)+1);for(const t of terms)df.set('t:'+t.t,(df.get('t:'+t.t)||0)+1);list.push({c,words,terms,wide:wide.has(name),land:Object.keys(LAND).filter(l=>path.includes(l))})}
  return TRM={key,df,list}}
function ownSuggest(text,ref){const T=catTerms(),full=' '+norm(text)+' ',near=full+norm(S.refs.get(ref)?.title)+' ',words=new Set(full.trim().split(' ').map(stem)),got=new Map,why=new Map;
  for(const x of T.list){if(x.land.length&&!x.land.some(l=>LAND[l].test(near)))continue;let s=0;const w=[];for(const t of x.terms)if(t.rx.test(full)){s+=(.75+.45*Math.min(3,t.n-1))/Math.pow(T.df.get('t:'+t.t)||1,.45);w.push(t.t)}
    const hit=x.words.filter(k=>words.has(k));if(hit.some(k=>!LANDW.has(k))&&(hit.length===x.words.length||hit.length>1))s+=(x.land.length&&x.land.some(l=>hit.includes(stem(l)))?.55:0)+1.1*hit.length/x.words.length*hit.reduce((a,k)=>a+1/Math.sqrt(T.df.get(k)),0)/Math.sqrt(hit.length);if(x.wide)s*=.9;if(s&&x.land.length&&x.c.length>4)s*=x.land.some(l=>LAND[l].test(full))?1.35:.9;if(s){got.set(x.c,s);why.set(x.c,w)}}
  // a heading gains from its parent, so a detail under a fitting branch wins
  const sum=new Map;for(const[c,s]of got)sum.set(c,s+(c.length>2?.3*Math.min(2,got.get(c.slice(0,-2))||0):0)+(c.length===6?.12:0));
  // learning: passages that are like this one vote for their categories
  const mine=bag(text),bags=[],items=[];for(const p of S.passages.values())if(p.cats?.length&&p.text&&norm(p.text)!==norm(text)){const b=bag(p.text+' '+(p.note||''));bags.push(b);items.push([p,b])}
  if(items.length){const idf=rarity(bags);const top=items.map(([p,b])=>[p,like(mine,b,idf)]).filter(x=>x[1]>.16).sort((a,b)=>b[1]-a[1]).slice(0,8);for(const[p,s]of top)for(const c of p.cats)if(S.cats.has(c)){sum.set(c,(sum.get(c)||0)+2.4*s);if(!why.get(c)?.length)why.set(c,['like “'+p.text.slice(0,46).trim()+'...”, which you filed here'])}}
  const all=[...sum].filter(x=>x[1]>.62).sort((a,b)=>b[1]-a[1]),out=[];for(const[c,s]of all){if(s<all[0][1]*.42||out.length===4)break;if(out.some(o=>o.code.startsWith(c)||(c.startsWith(o.code)&&o.code.length>2)))continue;const w=(why.get(c)||[]).slice(0,3).join(', ');out.push({code:c,why:/^like /.test(w)?w[0].toUpperCase()+w.slice(1):w?'Words: '+w:'Words of the heading'})}
  return{fits:out,nw:null}}

// read the saved passages in small pieces while nothing else happens, so that the first suggestion is quick too
function warmOwn(){const l=[...S.passages.values()].filter(p=>p.cats?.length&&p.text);let i=0;const idle=window.requestIdleCallback||(f=>setTimeout(f,60));catTerms();const go=()=>{for(const z=i+60;i<z&&i<l.length;i++)bag(l[i].text+' '+(l[i].note||''));if(i<l.length)idle(go)};idle(go)}

// ---- meanings: a glossary of trade terms, then a dictionary that comes with the page
let GL=null;
function gloss(w){if(!GL){GL=new Map;for(const l of(window.GLOSSARY||'').split('\n')){const[a,d,u]=l.split('|'),names=a.split(',');for(const n of names)GL.set(norm(n),{word:names[0],kind:'term',def:d,ex:'',uz:u})}}const n=norm(w);return GL.get(n)||GL.get(n.replace(/s$/,''))||GL.get(n.replace(/ies$/,'y'))||null}
const KIND={n:'noun',v:'verb',a:'adjective',r:'adverb'},DI={};
async function letter(c){if(!DI[c]){await lib('dict/'+c+'.js');const m=new Map;for(const l of(window.DICT?.[c]||'').split('\n')){const i=l.search(/[|=]/);if(i>0)m.set(l.slice(0,i),l.slice(i))}window.DICT[c]=null;DI[c]=m}return DI[c]}
async function entry(w){const c=w[0];if(!/[a-z]/.test(c))return null;const m=await letter(c),tries=[w,w.replace(/'s$/,''),w.replace(/s$/,''),w.replace(/es$/,''),w.replace(/ies$/,'y'),w.replace(/(ing|ed)$/,''),w.replace(/(ing|ed)$/,'e'),w.replace(/ied$/,'y'),w.replace(/(.)\1(ing|ed)$/,'$1'),w.replace(/(er|est)$/,''),w.replace(/(er|est)$/,'e'),w.replace(/ise/,'ize').replace(/isation/,'ization').replace(/ising/,'izing'),w.replace(/our/,'or'),w.replace(/ly$/,''),w.replace(/^(non|re|pre)-?/,'')];
  for(let t of tries){if(t.length<2)continue;let l=t[0]===c?m.get(t):null;if(l?.[0]==='='){t=l.slice(1);l=(t[0]===c?m:await letter(t[0])).get(t)}if(l?.[0]==='|')return{word:t,senses:l.slice(1).split('|').map(s=>{const[k,def,ex,uz]=s.split('\t');return{kind:KIND[k],def,ex:ex||'',uz:uz||''}})}}return null}
async function ownDefine(word,sentence){const w=norm(word),from=(sentence||'').slice(0,600),g=gloss(word),raw=word.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z' -]/g,' ').replace(/\s+/g,' ').trim();let e=null;if(raw)e=await entry(raw)||await entry(raw.replace(/-/g,' '));
  if(!g&&!e)return null;let l=e?.senses||[];
  if(l.length>1){const ctx=new Set([...bag(sentence||'').keys()].filter(k=>k!==stem(w))),b=norm(sentence).split(w)[0].trim().split(' ').pop(),kind=/^(is|are|was|were|be|been|very|more|most|too|as|become|remains?)$/.test(b)?'adjective':/^(to|can|will|would|could|may|might|must|should|not|we|they)$/.test(b)?'verb':/^(the|a|an|of|this|these|its|their|in|high|low)$/.test(b)?'noun':'';
    l=l.map((s,i)=>({s,p:[...bag(s.def+' '+s.ex).keys()].filter(k=>ctx.has(k)).length*.8-i*.45+(kind&&s.kind===kind?.9:0)+(/\b(trade|econom|goods|price|tax|commerc|money|market|produc)/.test(s.def)?.7:0)})).sort((x,y)=>y.p-x.p).map(x=>x.s)}
  const[first,...alts]=[...(g?[{kind:g.kind,def:g.def,ex:'',uz:g.uz}]:[]),...l];return{word:g?word.trim():e.word,...first,from,alts:alts.slice(0,4),src:'own'}}
// the page's own meaning first. The website also asks two free services for words that are missing
async function meaning(word,sentence){const w=await ownDefine(word,sentence).catch(e=>{console.error(e);return null});if(w)return w;if(HOST&&ask?.define)try{return await ask.define(word,sentence)}catch{}throw{code:'noword'}}
const turnMeaning=w=>{const{kind,def,ex,uz}=w,[n,...rest]=w.alts;return{...w,...n,alts:[...rest,{kind,def,ex,uz}]}};

// ---- a printed reference, cut into its fields by its punctuation
const VAN='(?:(?:van|von|der|den|de|del|della|di|da|dos|la|le|ten|ter|al|el)\\s+)*';
function peopleOf(s){s=s.replace(/\bet al\.?/i,'').replace(/\((eds?|editors?)\.?\)/ig,'').replace(/[.,\s]+$/,'').replace(/\s*(,?\s*&|,?\s+and\s|;)\s*/g,' ; ').trim();const out=[],I='(?:\\p{Lu}\\.?[- ]?)+';
  for(const part of s.split(' ; ')){let p=part.trim(),m;if(!p)continue;const inv=new RegExp('^('+VAN+'\\p{Lu}[\\p{L}\'’\\- ]*?),\\s*('+I+'|\\p{Lu}[\\p{L}\\-]+(?:\\s+'+I+')?)(?:,\\s*|$)','u'),dir=new RegExp('^((?:\\p{Lu}\\.[- ]?)+)\\s*('+VAN+'\\p{Lu}[\\p{L}\'’\\-]+(?:\\s\\p{Lu}[\\p{L}\\-]+)?)(?:,\\s*|$)','u'),bare=new RegExp('^('+VAN+'\\p{Lu}[\\p{L}\'’\\-]+)\\s+(\\p{Lu}{1,3})(?:,\\s*|$)','u'),full=new RegExp('^(\\p{Lu}[\\p{L}\\-]+(?:\\s\\p{Lu}\\.)?)\\s+('+VAN+'\\p{Lu}[\\p{L}\'’\\-]+)(?:,\\s*|$)','u');let n=0;
    while(p&&n++<30){if(m=inv.exec(p))out.push({family:m[1].trim(),given:m[2].trim()});else if(m=dir.exec(p))out.push({family:m[2],given:m[1].trim()});else if(m=bare.exec(p))out.push({family:m[1],given:m[2]});else if(out.length&&(m=full.exec(p)))out.push({family:m[2],given:m[1]});else{out.push({literal:p.slice(0,120)});break}p=p.slice(m[0].length).trim()}}
  for(const a of out)if(a.given)a.given=a.given.replace(/(^|[\s.-])(\p{Lu})$/u,'$1$2.');return out.slice(0,30)}
function parseRef(raw){const t=raw.replace(/\s+/g,' ').replace(/^\[?\d{1,3}[\].)]\s+/,'').trim(),doi=cleanDoi(t.match(/10\.\d{4,9}\/[^\s"<>]+/)?.[0]).replace(/[.,;)]+$/,''),url=t.match(/https?:\/\/[^\s]+/)?.[0]?.replace(/[.,;)]+$/,'')||'';let s=t.replace(/(doi:?\s*)?(https?:\/\/(dx\.)?doi\.org\/)?10\.\d{4,9}\/\S+/ig,'').replace(/https?:\/\/\S+/g,'').replace(/\b(Available (at|from|online)|Retrieved from|Accessed( on)?|\[Online\]).*$/i,'').trim();
  const y=/\(?\b((?:19|20)\d\d)([a-z])?\b(?:,\s*[A-Z][a-z]+[^)]{0,12})?\)?/.exec(s),q=/[“"]([^”"]{8,300}?)[,.]?\s*[”"]/.exec(s);let au='',title='',rest='';
  if(q&&(!y||q.index<y.index||y.index<q.index)){au=s.slice(0,y&&y.index<q.index?y.index:q.index);title=q[1];rest=s.slice(q.index+q[0].length)}
  else if(y&&y.index<Math.max(60,s.length*.6)){au=s.slice(0,y.index);const r=s.slice(y.index+y[0].length).replace(/^[).,:;\s]+/,''),m=/^(.+?[^.\s][.?!])\s+(?=[\p{Lu}(])/u.exec(r.replace(/\b(vs|U\.S|St|No|Vol)\./g,'$1\u2024'));title=(m?m[1]:r).replace(/\u2024/g,'.');rest=m?r.slice(m[0].length):''}
  else{const p=s.split(/\.\s+(?=\p{Lu}[\p{Ll}\d])/u);au=p[0];title=p[1]||p[0];rest=p.slice(2).join('. ')}
  rest=rest.replace(/^[\s,.]*(in\s*:?\s+)?/i,'');const vol=/^(.*?)[,.]?\s*(?:vol\.?\s*)?(\d{1,4})\s*(?:[,.]?\s*(?:no\.?\s*|\()\s*([\w\-–]+)\)?)?\s*(?:[,:.]\s*(?:pp?\.?\s*)?(\d+\s*[-–]\s*\d+|e?\d+))?/i.exec(rest),journal=vol&&vol[1].length>2;
  return tidyRef({title:title.replace(/[.,\s]+$/,''),authors:peopleOf(au.replace(/[\s.,(]+$/,m=>m.includes('.')?'.':'')),year:y?.[1],venue:(journal?vol[1]:rest.split(/[.,](\s|$)/)[0]).replace(/[.,\s]+$/,'').slice(0,160),volume:journal?vol[2]:'',issue:journal?vol[3]:'',pages:journal?(vol[4]||'').replace(/\s/g,''):'',doi,url:doi?'':url,type:journal?'article-journal':'book'})}

// ---- the first page of a PDF: the largest lines are the title
async function frontOf(doc){const l=(await pageLines(1,doc)).filter(x=>x.y<.7&&/\p{L}{3}/u.test(x.t)),all=l.map(x=>x.t).join(' ');if(!l.length)return{};const real=l.filter(x=>!/^(www|http|issn|volume|vol\.|journal|contents|elsevier|available online|article info)/i.test(x.t)&&x.t.length>6),z=Math.max(...real.map(x=>x.z)),i=real.findIndex(x=>x.z>z*.93);let j=i;while(real[j+1]&&real[j+1].z>z*.93&&j-i<5)j++;const title=paste(real.slice(i,j+1).map(x=>x.t)).replace(/[*†‡∗]+$/,'').trim();
  const names=(real[j+1]?.t||'').replace(/[\d*†‡∗,]+(?=\s|$)/g,',').replace(/\b(by)\b/i,'').replace(/,+/g,',').split(/\s*(?:,|&|\band\b|;)\s*/).map(x=>x.trim()).filter(x=>new RegExp('^\\p{Lu}[\\p{L}.\'’\\-]*(\\s+(\\p{Lu}[\\p{L}.\'’\\-]*|van|von|de|der|den|di|da|la)){1,4}$','u').test(x)),year=(all.match(/(?:©|\(c\)|published|received|accepted|copyright|volume|vol\.)[^.]{0,60}?\b((?:19|20)\d\d)\b/i)||all.match(/\b((?:19|20)\d\d)\b/))?.[1],doi=cleanDoi(all.match(/10\.\d{4,9}\/[^\s"<>]+/)?.[0]).replace(/[.,;)]+$/,'');return{title:title.slice(0,300),authors:names.slice(0,12).map(nameOf),year,doi}}

// ---- papers: what the reference lists of your own PDFs have in common
const CI={p:null,m:new Map};
const citedAll=()=>CI.p||(CI.p=new Promise(ok=>{if(!db)return ok(CI.m);const t=setTimeout(()=>ok(CI.m),8000);db.collection('cited').onSnapshot(s=>{CI.m=new Map(s.docs.map(d=>[d.id,d.data()]));CI.agg=null;clearTimeout(t);ok(CI.m)},()=>ok(CI.m))}));
const small=r=>({t:r.title.slice(0,220),a:(r.authors||[]).slice(0,4).map(a=>a.family?a.family+(a.given?', '+a.given:''):a.literal),y:r.year||'',v:r.venue||'',n:r.volume||'',i:r.issue||'',p:r.pages||'',d:r.doi||''});
const big=x=>tidyRef({title:x.t,authors:(x.a||[]).map(a=>a.includes(', ')?{family:a.split(', ')[0],given:a.split(', ')[1]}:{literal:a}),year:x.y,venue:x.v,volume:x.n,issue:x.i,pages:x.p,doi:x.d,type:'article-journal'});
async function learnRefs(id,doc){await citedAll();if(CI.m.get(id)?.list?.length)return 0;const l=(await bibOf(doc)).map(e=>parseRef(e.t)).filter(r=>r.title?.length>12&&r.title.length<300&&/\p{L}{3}/u.test(r.title)).slice(0,250).map(small);if(!l.length)return 0;const x={at:new Date().toISOString(),list:l};CI.m.set(id,x);CI.agg=null;await put('cited/'+id,x).catch(()=>{});return l.length}
let learnT;
function learnSoon(){clearTimeout(learnT);const id=R.ref,doc=R.doc;if(id&&doc)learnT=setTimeout(()=>{if(R.doc===doc)learnRefs(id,doc).then(n=>{if(n&&R.ref===id)relCount()}).catch(()=>{})},4000)}
const paperKey=r=>normK(r.title).replace(/ /g,'').slice(0,90);
function citedSum(){if(CI.agg)return CI.agg;const m=new Map;for(const[id,c]of CI.m)if(S.refs.has(id))for(const x of c.list){const k=normK(x.t).replace(/ /g,'').slice(0,90),e=m.get(k)||{x,by:new Set};if(x.d&&!e.x.d||x.v&&!e.x.v)e.x={...e.x,...Object.fromEntries(Object.entries(x).filter(([,v])=>v&&v.length))};e.by.add(id);m.set(k,e)}return CI.agg=m}
function taste(){const l=[];for(const p of S.passages.values())l.push(p.text+' '+(p.note||''));for(const id of(S.settings.recent||[]))if(S.refs.has(id))l.push(S.refs.get(id).title);return bag(l.slice(-150).join(' ').slice(0,60000))}
// for one paper, or for everything you read
async function ownRelated(id){await citedAll();const all=citedSum(),seedList=id&&CI.m.get(id),keys=new Set((seedList?.list||[]).map(x=>normK(x.t).replace(/ /g,'').slice(0,90))),seed=id?bag(S.refs.get(id).title+' '+(S.refs.get(id).title||'')):taste(),bags=[...all.values()].map(e=>bag(e.x.t)),idf=rarity(bags.length?bags:[seed]);
  const twin=new Map;if(id)for(const[k,c]of CI.m)if(k!==id&&c.list?.length){let n=0;for(const x of c.list)if(keys.has(normK(x.t).replace(/ /g,'').slice(0,90)))n++;twin.set(k,n/Math.sqrt(c.list.length*(keys.size||1)))}
  const out=[],me=id&&paperKey(S.refs.get(id));for(const[k,e]of all){if(k===me)continue;const near=like(seed,bag(e.x.t),idf),here=keys.has(k),by=[...e.by],tw=id?by.reduce((a,b)=>a+(twin.get(b)||0),0):0;if(id&&!here&&!tw&&near<.12)continue;const score=(id?(here?.35:0)+tw*2+near*1.6:near*1.4)+Math.log2(1+by.length)*(id?.45:.6)+(+e.x.y>=new Date().getFullYear()-6?.08:0);
    out.push({ref:big(e.x),cites:null,abstract:'',free:'',score,n:by.length,why:[by.length>1?'Cited by '+by.length+' of your papers: '+by.slice(0,3).map(b=>cite(S.refs.get(b))).join('; ')+(by.length>3?' and more':''):'Cited by '+cite(S.refs.get(by[0])),near>.2&&'Close to '+(id?'this paper':'your passages')].filter(Boolean).join('. ')})}
  return out.sort((a,b)=>b.score-a.score).slice(0,40)}
// papers whose lists were never read, because they were added before
const unread=()=>[...S.reading].filter(([id,r])=>r.name&&S.refs.has(id)&&!CI.m.get(id));
async function learnAll(say){let n=0,k=0;const l=unread();for(const[id]of l){say?.(++k,l.length);const blob=await local('get',id);if(!blob)continue;let doc;try{doc=await loadPdf(await blob.arrayBuffer());if(await learnRefs(id,doc))n++}catch(e){console.error(e)}finally{doc?.destroy?.()}await wait(30)}return n}
async function ownFind(q){await citedAll();const w=norm(q).split(' ').filter(x=>x&&!STOP.has(x)).map(stem);if(!w.length)return[];const out=[];const rate=t=>{const b=new Set(norm(t).split(' ').map(stem)),n=w.filter(x=>b.has(x)||[...b].some(y=>x.length>4&&y.startsWith(x))).length;return n/w.length};
  for(const[id,r]of S.refs){const s=rate([r.title,r.venue,r.year,...(r.authors||[]).map(a=>a.family||a.literal)].join(' '));if(s>=.6)out.push({ref:r,cites:null,abstract:'',free:'',why:'In your library',score:s+.3})}
  for(const e of citedSum().values()){const r=big(e.x);if(findRef(r))continue;const s=rate([e.x.t,e.x.v,e.x.y,...e.x.a].join(' '));if(s>=.6)out.push({ref:r,cites:null,abstract:'',free:'',why:'Cited by '+[...e.by].slice(0,3).map(b=>cite(S.refs.get(b))).join('; '),score:s+Math.min(.25,e.by.size*.06)})}
  const from=+SF.from||0,l=out.filter(p=>!from||+p.ref.year>=from);return l.sort((a,b)=>SF.sort.includes('date')?(+b.ref.year||0)-(+a.ref.year||0):b.score-a.score).slice(0,60)}
// the same search in free indexes, each in a new tab
const webFind=q=>{const e=encodeURIComponent(q);return h('div',{class:'acts web'},ext('https://scholar.google.com/scholar?q='+e,'Google Scholar'),ext('https://openalex.org/works?search='+e,'OpenAlex'),ext('https://core.ac.uk/search?q='+e,'CORE'),ext('https://ageconsearch.umn.edu/search?p='+e,'AgEcon Search'),ebLink(q,'EBSCO',''))};

// ---- journals: the venues you cite, those in your papers, and a list for this field
const FIELD=`World Economy|trade policy tariff agreement preference gravity simulation
Food Policy|food policy agricultural trade standards development security
European Review of Agricultural Economics|agricultural economics trade policy eu cap gravity
Journal of Agricultural Economics|agricultural economics trade policy farm
American Journal of Agricultural Economics|agricultural economics trade demand econometrics
Agricultural Economics (United Kingdom)|agricultural economics trade development gravity
Applied Economic Perspectives and Policy|agricultural policy trade perspective
Australian Journal of Agricultural and Resource Economics|agricultural resource economics trade water
Canadian Journal of Agricultural Economics|agricultural economics trade
Journal of Agricultural and Resource Economics|agricultural economics trade market
Agribusiness|agribusiness export competitiveness food value chain market
British Food Journal|food market consumer chain export
International Food and Agribusiness Management Review|agribusiness food chain management export
Journal of Agribusiness in Developing and Emerging Economies|agribusiness developing emerging value chain smallholder export
Bio-based and Applied Economics|agricultural economics policy trade eu
Agricultural Economics (Czech Republic)|agricultural economics trade competitiveness agri-food
Studies in Agricultural Economics|agricultural economics trade agri-food competitiveness central europe
German Journal of Agricultural Economics|agricultural economics trade transition
Review of International Economics|international trade theory agreement gravity
Review of World Economics|international trade gravity agreement empirical
Journal of International Economics|international trade theory gravity
Journal of International Trade and Economic Development|trade development agreement gravity preference
International Economics|international trade gravity empirical
International Economics and Economic Policy|trade policy agreement eu
Journal of Economic Integration|integration agreement customs union regional trade
World Trade Review|wto trade law agreement preference rules
Journal of World Trade|wto trade law agreement preference rules
Foreign Trade Review|export trade developing gravity potential
International Trade Journal|trade export gravity policy
Economic Modelling|cge model simulation macroeconomic
Journal of Policy Modeling|cge simulation policy model trade
Journal of Global Economic Analysis|cge gtap model database social accounting matrix simulation
Economic Systems Research|input-output social accounting matrix supply use table balancing
Economic Systems|transition economies reform institution
Economics of Transition and Institutional Change|transition economies reform institution
Post-Communist Economies|transition central asia uzbekistan kazakhstan russia reform trade
Eurasian Geography and Economics|central asia eurasia kazakhstan uzbekistan russia china corridor
Central Asian Survey|central asia uzbekistan kazakhstan policy history
Europe - Asia Studies|central asia russia eu policy post-soviet
Emerging Markets Finance and Trade|emerging market trade export
Comparative Economic Studies|transition comparative economies reform
Eastern European Economics|transition eastern europe trade
Journal of Asian Economics|asia trade economic development
Asian Development Review|asia trade development infrastructure
Economies|trade economic export gravity
Cogent Economics and Finance|trade economic export gravity
Sustainability|sustainable agriculture trade food
Journal of Common Market Studies|eu policy agreement external trade
World Development|development trade poverty preference smallholder
Development Policy Review|development policy trade preference
Journal of Development Studies|development trade poverty
Maritime Economics and Logistics|logistics transport port trade cost
Transport Policy|transport logistics corridor infrastructure policy
Journal of Transport Geography|transport corridor logistics geography
Research in Transportation Economics|transport cost logistics freight
International Journal of Logistics Management|logistics cold chain supply
Equilibrium. Quarterly Journal of Economics and Economic Policy|trade competitiveness european economy
Problems of Agricultural Economics|agricultural economics agri-food trade poland
Agris On-line Papers in Economics and Informatics|agricultural economics agri-food trade competitiveness
Entrepreneurial Business and Economics Review|international business trade export
Outlook on Agriculture|agriculture policy trade
Water Economics and Policy|water irrigation economics policy`;
async function ownJournals({title,text,refs}){const ix=await rankIndex();await citedAll().catch(()=>{});const t=/^untitled/i.test(title)?'':title,mine=bag((t+' ').repeat(3)+text.slice(0,20000));if(mine.size<4&&!refs.length)throw Error('Write a title and a few sentences, or cite some sources first.');
  const got=new Map,add=(name,k,v)=>{const n=norm(name).replace(/^the /,'');if(!n)return;const e=got.get(n)||{name,own:0,lib:0,read:0,topic:0,tw:[]};e[k]+=v;got.set(n,e);return e};
  for(const r of refs)add(r.venue,'own',1);for(const r of S.refs.values())if(r.venue)add(r.venue,'lib',1);for(const c of CI.m.values())for(const x of c.list)if(x.v)add(x.v,'read',1);
  for(const l of FIELD.split('\n')){const[n,w]=l.split('|'),k=[...bag(w).keys()],hit=k.filter(x=>mine.has(x));if(hit.length){const e=add(n,'topic',hit.reduce((a,x)=>a+Math.min(3,1+Math.log(mine.get(x))),0)/Math.sqrt(k.length));e.tw=w.split(' ').filter(x=>mine.has(stem(norm(x).split(' ')[0]))).slice(0,4)}}
  const out=[];for(const e of got.values()){const s=e.own*.9/(1+.25*e.own)+Math.log1p(e.lib)*.35+Math.log1p(e.read)*.35+e.topic*.42;if(s<.5)continue;const k=await rankOf([],e.name);if(!k.known&&!e.topic)continue;out.push({name:k.title&&norm(k.title)!==norm(e.name)?k.title:e.name,publisher:'',...k,fee:null,url:'',own:e.own,fit:s+(k.known?.1:-.4),why:[e.tw.length&&'Publishes on '+[...new Set(e.tw)].join(', '),e.lib>0&&(e.lib===1?'1 paper':e.lib+' papers')+' in your library',e.read>1&&'cited '+e.read+' times in your PDFs'].filter(Boolean).join('. ')})}
  if(!out.length)throw Error('No fitting journals were found yet. Cite more sources, or make the title more exact.');return out.sort((a,b)=>b.fit-a.fit).slice(0,25)}
