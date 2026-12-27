'use strict';
// To-read list, "used" marks on passages, and searches in EBSCO through the person's own university
const PRIO={1:'This week',2:'Soon',3:'Later'};
const setTodo=(id,todo)=>{const r={...S.reading.get(id),todo};S.reading.set(id,r);put('reading/'+id,r).catch(()=>{});paint()};
function addTodo(id){if(!id||!S.refs.has(id))return;const old=S.reading.get(id)?.todo;setTodo(id,old||{p:2,at:new Date().toISOString()});toast(old?'It is already on your to-read list.':'On your to-read list','Open the list',()=>{go('library');$('#toread').scrollIntoView()})}
const todos=()=>[...S.reading].filter(([id,r])=>r.todo&&S.refs.has(id)).sort(([,a],[,b])=>a.todo.p-b.todo.p||(a.todo.at<b.todo.at?-1:1));
let todoAll=false;
function drawTodo(){const l=todos(),box=$('#tlist');$('#toread').hidden=!S.ready.library||!S.ready.reading;if(box.contains(document.activeElement)&&document.activeElement.tagName==='SELECT')document.activeElement.blur();$('#tline').textContent=l.length?l.length+(l.length===1?' paper':' papers')+(l.some(([,r])=>r.todo.p===1)?', '+l.filter(([,r])=>r.todo.p===1).length+' for this week':'')+'.':'Papers you want to read, in your order.';
  fill(box,(todoAll?l:l.slice(0,8)).map(([id,rd])=>{const r=S.refs.get(id);return h('article',{class:'r todo p'+rd.todo.p},h('div',{},h('b',{},cite(r)),h('p',{},r.title)),h('select',{'aria-label':'When to read '+cite(r),onchange(e){setTodo(id,{...rd.todo,p:+e.target.value})}},Object.entries(PRIO).map(([k,t])=>h('option',{value:k,selected:+k===rd.todo.p},t))),
    h('div',{class:'acts'},rd.name?h('button',{class:'quiet',onclick(){openRef(id)}},'Read PDF'):[h('button',{class:'quiet',onclick(){findCopy(id)}},'Find a copy'),ebLink(r.title),h('button',{class:'quiet',onclick(){pickPdf(id)}},'Attach PDF')],h('button',{class:'quiet',onclick(){setTodo(id,null);toast('Taken off the list. The paper stays in your library.','Undo',()=>setTodo(id,rd.todo))}},'Done')))}),l.length>8&&h('button',{class:'quiet',onclick(){todoAll=!todoAll;drawTodo()}},todoAll?'Show fewer':'Show all '+l.length))}
// a DOI, a link or a title from anywhere becomes a reference
async function lookUpPaper(t,claude){await citedAll();const doi=cleanDoi(decodeURIComponent(t).match(/10\.\d{4,9}\/[^\s"<>?#]+/)?.[0]).replace(/[.,;)]+$/,'').replace(/\/(full|pdf|abstract|epdf)$/,''),link=/^https?:/i.test(t);
  if(NET){if(doi){const w=(await openAlex({filter:'doi:'+doi,'per-page':'1'})).results?.[0];if(w)return[fromWork(w)]}if(link&&!doi)throw Error('This link has no DOI in it. Paste the title of the paper instead.');if(doi)throw Error('This DOI was not found. Paste the title of the paper instead.');return(await openAlex({search:t.slice(0,300),'per-page':'5'})).results.map(fromWork)}
  if(!claude){const l=/^https?:/i.test(t)&&!doi?[]:doi?[...citedSum().values()].filter(e=>e.x.d===doi).map(e=>({ref:big(e.x)})):(await ownFind(t)).slice(0,5);if(l.length)return l;const p=parseRef(t);if(p.year&&p.authors?.length&&p.title.length>12)return[{ref:p}];throw Error(doi?'This DOI is not in the reference lists of your papers.':'This was not found in your own papers.')}
  const r=await ask.json(`Find this academic publication on the web and give its reference: ${JSON.stringify(t.slice(0,500))}
Use only what you see in the search results. Use an empty string for anything you did not see. If you are not sure which publication is meant, list up to 4.
Reply with only JSON: {"papers":[{"title":"","authors":["Given Family"],"year":"","venue":"","doi":"","url":""}]}`,{webSearch:true});return(Array.isArray(r?.papers)?r.papers:[]).filter(p=>p?.title).slice(0,4).map(p=>({ref:tidyRef({title:p.title,authors:(Array.isArray(p.authors)?p.authors:[]).map(a=>nameOf(String(a))),year:String(p.year||'').match(/\d{4}/)?.[0],venue:p.venue,doi:/^10\.\d{4,9}\//.test(cleanDoi(p.doi))?p.doi:doi,url:safe(p.url)||(link?t:''),type:'article-journal'})}))}
$('#tform').onsubmit=e=>{e.preventDefault();addAny()};
async function addAny(claude){const q=$('#tq'),t=q.value.trim(),b=$('#tform button');if(!t)return;b.disabled=true;b.textContent='Looking...';const keep=async p=>{const id=await addRef(p.ref);if(!id)return;q.value='';fill($('#tpick'));addTodo(id)};
  try{const l=await lookUpPaper(t,claude);if(!l.length)throw Error('Nothing was found. Check the spelling, or add it by hand.');if(l.length===1||norm(l[0].ref.title)===norm(t))await keep(l[0]);else fill($('#tpick'),h('p',{class:'hint'},'Which one?'),l.map(p=>h('button',{onclick(){keep(p)}},cite(p.ref)+': '+(p.ref.title||'').slice(0,110))),h('button',{class:'quiet',onclick(){fill($('#tpick'))}},'None of these'))}
  catch(x){fill($('#tpick'),h('p',{class:'bad'},x.message||aiMsg(x)),h('button',{class:'quiet',async onclick(){const id=await editRef(null,{title:/^https?:|^10\./.test(t)?'':t,doi:cleanDoi(t.match(/10\.\d{4,9}\/\S+/)?.[0])});if(id){q.value='';fill($('#tpick'));addTodo(id)}}},'Add it by hand'),!NET&&!claude&&ai()&&h('button',{class:'quiet',onclick(){addAny(true)}},'Ask Claude to find it'))}b.disabled=false;b.textContent='Add'}

// ---- which passages are already in a draft
const draftText=new WeakMap,draftOf=d=>{let x=draftText.get(d);if(!x){const html=d.html||'';draftText.set(d,x={refs:new Set([...html.matchAll(/data-refs="([^"]*)"/g)].flatMap(m=>m[1].split(' '))),t:norm(html.replace(/<[^>]+>/g,' ').replace(/&[a-z]+;/g,' ')).replace(/ /g,'')})}return x};
function usedIn(p){if(p.used===false)return'';for(const d of S.drafts.values()){const x=draftOf(d);if(p.ref&&x.refs.has(p.ref)&&squash(p.text).length>20&&x.t.includes(squash(p.text).slice(0,120)))return d.title||'a draft'}return p.used?'a draft':''}
function setUsed(id,on){const p=S.passages.get(id);if(!p||p.used===on)return;const x={...p,used:on};S.passages.set(id,x);put('passages/'+id,x).catch(()=>{});paint()}
QB.markUsed=id=>setUsed(id,true);

// ---- EBSCO opens in a new tab with the search filled in. The person signs in there; nothing is typed or kept here
function ebscoUrl(q){const own=(S.settings.ebsco||'').trim(),e=encodeURIComponent(q);let u;if(!own)return'https://search.ebscohost.com/login.aspx?direct=true&site=ehost-live&scope=site&type=0&bquery='+e;if(own.includes('{q}'))return own.replace('{q}',e);
  try{u=new URL(own)}catch{return ebscoUrl.call(null,q)}const inner=u.searchParams.get('url')||u.searchParams.get('qurl');if(inner&&/ebsco/i.test(inner)){const pre=own.slice(0,own.search(/[?&]q?url=/)+own.match(/[?&]q?url=/)[0].length),enc=/%3A/i.test(own.slice(pre.length,pre.length+12)),x=fillEbsco(inner,q);return pre+(enc||/qurl=$/.test(pre)?encodeURIComponent(x):x)}return fillEbsco(own,q)}
function fillEbsco(link,q){const u=new URL(link);if(/^search[.-]ebscohost[.-]/.test(u.hostname)||/login\.aspx$/i.test(u.pathname)){u.searchParams.set('direct','true');u.searchParams.set('bquery',q);if(!u.searchParams.has('site'))u.searchParams.set('site','ehost-live')}else{const c=/^\/c\/[^/]+/.exec(u.pathname)?.[0];if(/research[.-]ebsco[.-]/.test(u.hostname)&&c){u.pathname=c+'/search/results';u.search='';u.searchParams.set('q',q)}}return u.href}
const ebWords=q=>String(q||'').replace(/\s+/g,' ').trim();
function ebSaid(q){navigator.clipboard?.writeText(q).catch(()=>{});toast('EBSCO opens in a new tab. If the search box is empty there, paste: your words are copied.')}
// a real link, because a page inside Claude may not open a tab from code
const ebLink=(q,text='EBSCO',cls='btn quiet')=>{q=ebWords(q);return h('a',{class:cls,href:ebscoUrl(q),target:'_blank',rel:'noopener',onclick(e){e.currentTarget.href=ebscoUrl(q);ebSaid(q)}},text)};
function searchFor(q){SF.q=q;SF.mode=SF.back=null;SF.sort='';go('search');findPapers()}
const ebNow=()=>ebWords($('#sfq').value||SF.q),ebSet=()=>{$('#ebsearch').href=ebscoUrl(ebNow())};
for(const x of['pointerdown','focus'])$('#ebsearch').addEventListener(x,ebSet);
$('#ebsearch').onclick=e=>{const q=ebNow();if(!q){e.preventDefault();$('#sfq').focus();return toast('Type what you are looking for first.')}ebSet();ebSaid(q)};
$('#eblink').onchange=e=>{const v=e.target.value.trim();if(v&&!/^https:\/\/\S+$/.test(v))return toast('Paste the whole link. It starts with https://');setting({ebsco:v});toast(v?'EBSCO link saved':'The general EBSCO page is used')};
const drawEbsco=()=>{const i=$('#eblink');if(document.activeElement!==i)i.value=S.settings.ebsco||''};
