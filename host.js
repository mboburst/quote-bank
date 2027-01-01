'use strict';
// Used only when the tool runs as a plain website (GitHub Pages) and not inside Claude.
// It offers the same storage, files and Claude calls that the page gets on claude.ai.
const NET=/(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname);
const KEYS={get all(){try{return JSON.parse(localStorage.getItem('qb-keys'))||{}}catch{return{}}},set(p){const o={...KEYS.all,...p};for(const k in o)if(!o[k])delete o[k];localStorage.setItem('qb-keys',JSON.stringify(o));KEYS.changed?.(p)}};
let HOST=null;
if(NET)HOST=(()=>{
  const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),listeners=new Set,mem=new Map;let idb,chan;
  const opened=(async()=>{const o=indexedDB.open('quotebank-store',1);o.onupgradeneeded=()=>{o.result.createObjectStore('docs');o.result.createObjectStore('files')};idb=await req(o);
    const t=idb.transaction('docs').objectStore('docs'),[k,v]=await Promise.all([req(t.getAllKeys()),req(t.getAll())]);k.forEach((x,i)=>mem.set(x,v[i]));navigator.storage?.persist?.();
    chan=new BroadcastChannel('quotebank');chan.onmessage=e=>{for(const[p,r]of e.data)mem.set(p,r);fire(e.data.map(x=>x[0]))}})();
  const cp=x=>JSON.parse(JSON.stringify(x)),live=p=>{const r=mem.get(p);return r&&!r.del?r:null},meta={fromCache:false};
  const copies=new WeakMap,once=r=>{let c=copies.get(r);if(!c)copies.set(r,c=cp(r.v));return c}; // unchanged records are copied once, not at every change
  const docSnap=p=>({id:p.split('/').pop(),exists:!!live(p),data:()=>live(p)?once(live(p)):undefined,metadata:meta});
  const colSnap=c=>{const docs=[...mem.keys()].filter(p=>p.startsWith(c+'/')&&live(p)).sort().map(docSnap);return{docs,size:docs.length,empty:!docs.length,metadata:meta}};
  const fire=ps=>{for(const l of listeners)if(ps.some(p=>l.doc?p===l.path:p.startsWith(l.path+'/')))l.go()};
  const listen=(path,doc,f)=>{const l={path,doc,go:()=>{clearTimeout(l.t);l.t=setTimeout(()=>f(doc?docSnap(path):colSnap(path)),5)}};listeners.add(l);opened.then(l.go);return()=>listeners.delete(l)};
  async function save(recs,quiet){await opened;const t=idb.transaction('docs','readwrite'),s=t.objectStore('docs');for(const[p,r]of recs){mem.set(p,r);s.put(r,p)}await new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=()=>no({code:'quota_exceeded'})});chan.postMessage(recs);fire(recs.map(x=>x[0]));if(!quiet)sync.touch()}
  const merge=(a,b)=>{for(const k in b)a[k]&&b[k]&&typeof a[k]==='object'&&typeof b[k]==='object'&&!Array.isArray(a[k])&&!Array.isArray(b[k])?merge(a[k],b[k]):a[k]=b[k];return a};
  const db={doc:p=>({get:async()=>{await opened;return docSnap(p)},set:v=>save([[p,{v:cp(v),u:Date.now()}]]),update:async v=>{await opened;if(!live(p))throw{code:'invalid_argument'};return save([[p,{v:merge(cp(live(p).v),cp(v)),u:Date.now()}]])},mix:async v=>{await opened;const o={...live(p)?.v,...cp(v)};for(const k in o)if(o[k]===null)delete o[k];return save([[p,{v:o,u:Date.now()}]])},delete:()=>save([[p,{del:1,u:Date.now()}]]),onSnapshot:f=>listen(p,true,f)}),collection:c=>({onSnapshot:f=>listen(c,false,f)})};
  // ---- PDFs
  const fput=async(id,b)=>{await opened;await req(idb.transaction('files','readwrite').objectStore('files').put(b,id))},fget=async id=>{await opened;return req(idb.transaction('files').objectStore('files').get(id))};
  const files={upload:async b=>{const id=newId();await fput(id,b);sync.touch();return{id}},delete:async id=>{await opened;idb.transaction('files','readwrite').objectStore('files').delete(id)}};
  // ---- Claude with the person's own key, or free dictionaries without one
  const b64=b=>new Promise((ok,no)=>{const f=new FileReader;f.onload=()=>ok(f.result.split(',')[1]);f.onerror=no;f.readAsDataURL(b)});
  async function claude(prompt,o={}){const k=KEYS.all;if(!k.claude)throw{code:'nokey'};const content=[...(o.images?[{type:'image',source:{type:'base64',media_type:o.images.type||'image/png',data:await b64(o.images)}}]:[]),{type:'text',text:prompt}];
    let r;try{r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':k.claude,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:k.model,max_tokens:8000,messages:[{role:'user',content}]})})}catch{throw{code:'offline'}}
    if(!r.ok)throw{code:r.status===401?'badkey':r.status===429||r.status===529?'rate_limited':'failed'};const j=await r.json();if(j.stop_reason==='refusal')throw{code:'refused'};return{text:j.content.filter(x=>x.type==='text').map(x=>x.text).join('')}}
  const models=async key=>{let r;try{r=await fetch('https://api.anthropic.com/v1/models?limit=50',{headers:{'x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'}})}catch{throw{code:'offline'}}if(!r.ok)throw{code:r.status===401?'badkey':'failed'};const l=(await r.json()).data.map(m=>({id:m.id,name:m.display_name||m.id}));if(!l.length)throw{code:'failed'};return l};
  const ask=(p,o)=>claude(p,o);ask.json=async(p,o)=>{const t=(await claude(p,o)).text,a=t.search(/[[{]/),z=Math.max(t.lastIndexOf('}'),t.lastIndexOf(']'));try{return JSON.parse(t.slice(a,z+1))}catch{throw{code:'invalid_json'}}};
  Object.defineProperty(ask,'free',{get:()=>!KEYS.all.claude});
  ask.define=async(word,sentence)=>{const get=async u=>{try{const r=await fetch(u);return r.ok?await r.json():null}catch{return null}},w=word.toLowerCase().trim();
    let[d,t]=await Promise.all([get('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(w)),get('https://api.mymemory.translated.net/get?langpair=en|uz&q='+encodeURIComponent(w))]);
    const m=d?.[0]?.meanings||[],x=m.flatMap(q=>(q.definitions||[]).map(z=>({k:q.partOfSpeech,...z}))),one=x.find(z=>z.example)||x[0],uz=String(t?.responseData?.translatedText||'').slice(0,120);
    if(!one&&!uz)throw{code:'noword'};return{word:d?.[0]?.word||word,kind:one?.k||'',def:(one?.definition||'').slice(0,500),ex:(one?.example||'').slice(0,300),uz:norm(uz)===norm(w)?'':uz,from:(sentence||'').slice(0,600)}};
  // ---- sync through the person's own PRIVATE GitHub repository
  const sync=(()=>{const M={get v(){try{return JSON.parse(localStorage.getItem('qb-sync'))||{}}catch{return{}}},set(p){localStorage.setItem('qb-sync',JSON.stringify({...M.v,...p}));HOST?.onsync?.()}};let t,busy=null,n=0,first=0,size=0,seenRepo=0,rest=0;
    const gh=async(path,o={})=>{const k=KEYS.all;let r;try{r=await fetch('https://api.github.com/repos/'+k.repo+path,{cache:'no-store',...o,headers:{Authorization:'Bearer '+k.github,'X-GitHub-Api-Version':'2022-11-28',Accept:'application/vnd.github+json',...o.headers}})}catch{throw Error('GitHub could not be reached.')}if(r.status===401)throw Error('GitHub did not accept the token. It may have expired.');if(r.status===429||r.status===403&&(r.headers.get('retry-after')||r.headers.get('x-ratelimit-remaining')==='0')){rest=Date.now()+Math.max(60,+r.headers.get('retry-after')||600)*1000;throw Error('GitHub asks for a short break. Sync goes on by itself.')}if(r.status===403)throw Error('The token needs "Contents: read and write" for this repository.');return r};
    const text=s=>{const b=new TextEncoder().encode(s);let o='';for(let i=0;i<b.length;i+=32768)o+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(o)};
    const list=async d=>{const r=await gh('/contents'+(d?'/'+d:''));if(r.status===404)return{};if(!r.ok)throw Error('GitHub answered with error '+r.status+'.');return Object.fromEntries((await r.json()).map(f=>[f.name,f.sha]))};
    const raw=async p=>{const r=await gh('/contents/'+p,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error('GitHub answered with error '+r.status+'.');return r.json()};
    const send=(p,o,sha)=>gh('/contents/'+p,{method:'PUT',body:JSON.stringify({message:'Sync',content:text(JSON.stringify(o)),...(sha&&{sha})})});
    async function test(){const r=await gh('');if(r.status===404)throw Error('Repository not found. Check the name, and that the token may use it.');const j=await r.json();if(!j.private)throw Error('This repository is public, so everyone could read your notes. Please use a private one.')}
    async function run(){await opened;if(Date.now()-seenRepo>36e5){await test();seenRepo=Date.now()}
      let names0={};for(let i=0;;i++){const names=names0=await list(''),sha=names['quote-bank.json'];if(names['drive.json']&&names['drive.json']!==M.v.dsha){const c=await raw('drive.json').catch(()=>null);if(c)M.set({dsha:names['drive.json'],cloud:{at:c.at,folder:/^https:\/\/drive\.google\.com\//.test(c.folder)?c.folder:'',acct:c.acct||'',problem:String(c.problem||'').slice(0,160)}})}if(sha&&sha!==M.v.sha){const j=await raw('quote-bank.json'),take=Object.entries(j.docs||{}).filter(([p,r])=>/^[a-z]+\/[\w-]+$/.test(p)&&r&&(r.u||0)>(mem.get(p)?.u||0));
        // the first time this device meets the data, settings and categories of both sides are joined, so a new device never replaces them with its own few
        if(!M.v.sha)for(const[p,r]of Object.entries(j.docs||{}))if(p.startsWith('meta/')&&r?.v&&live(p)&&mem.get(p).u>=(r.u||0)){take.push([p,{v:merge(cp(mem.get(p).v),cp(r.v)),u:Date.now()}]);M.set({dirty:true})}
        if(take.length)await save(take,true);M.set({sha})}
        if(sha&&!M.v.dirty)break;const seen=n,all={app:'quote-bank-sync',docs:Object.fromEntries([...mem].filter(([p,r])=>!(r.v?.auto&&/^(ranks|points)\//.test(p))))};size=JSON.stringify(all).length;const r=await send('quote-bank.json',all,sha);if((r.status===409||r.status===422)&&i<3)continue;if(!r.ok)throw Error('GitHub could not save (error '+r.status+').');M.set({sha:(await r.json()).content.sha,dirty:n!==seen});break}
      const have=await list('quote-bank-pdfs');for(const p of mem.keys()){const id=p.startsWith('reading/')&&live(p)?.v.asset;if(!id||have[id+'.json'])continue;const b=await fget(id);if(b&&b.size<25e6)await send('quote-bank-pdfs/'+id+'.json',{b64:await b64(b)})}
      if(names0['lists.json'])M.set({lnew:names0['lists.json']});M.set({at:Date.now(),error:null});if(names0['lists.json']&&names0['lists.json']!==M.v.lsha)HOST.onlists?.()}
    const now=fresh=>{if(fresh)seenRepo=0;return busy||(busy=run().finally(()=>busy=null))},on=()=>!!(KEYS.all.github&&KEYS.all.repo),auto=()=>{clearTimeout(t);t=first=0;if(on()&&navigator.onLine&&Date.now()>rest)now().catch(e=>M.set({error:e.message}))};
    // while the page is on the screen it asks every ten seconds whether the other device has saved something. One small request
    const look=async()=>{if(document.hidden||busy||!on()||!navigator.onLine||Date.now()<rest)return;if(M.v.dirty&&!t)return auto();try{const names=await list(''),sha=names['quote-bank.json'];if((sha&&sha!==M.v.sha||names['drive.json']&&names['drive.json']!==M.v.dsha||names['lists.json']&&names['lists.json']!==M.v.lnew)&&!busy)auto()}catch{}};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)look();else if(M.v.dirty)auto()});addEventListener('online',look);setInterval(look,1e4);opened.then(auto);
    // sends four seconds after the last change, and at least every half minute. Large collections send less often
    return{touch(){n++;M.set({dirty:true});first=first||Date.now();const big=size>3e6;clearTimeout(t);t=setTimeout(auto,Math.max(0,Math.min(big?15e3:4e3,first+(big?9e4:3e4)-Date.now())))},now,on,get state(){return M.v},lists:()=>raw('lists.json'),listOf:n=>raw('lists/'+n+'.json'),listsDone:()=>M.set({lsha:M.v.lnew}),file:async id=>{const j=await raw('quote-bank-pdfs/'+id+'.json');return new Blob([Uint8Array.from(atob(j.b64),c=>c.charCodeAt(0))],{type:'application/pdf'})}}})();
  const file=async id=>{let b=await fget(id);if(!b&&sync.on()){b=await sync.file(id);await fput(id,b)}if(!b)throw Error('missing');return b};
  const downloads={save:async({filename,data})=>{const a=h('a',{href:URL.createObjectURL(data instanceof Blob?data:new Blob([data])),download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3e4)}};
  const caps={db,sample:ask,assets:files,downloads};
  // a new browser starts with the ready-made category tree
  opened.then(async()=>{if(mem.has('meta/categories'))return;try{const v=await(await fetch('categories.json')).json();if(!mem.has('meta/categories'))await save([['meta/categories',{v,u:1}]],true)}catch(e){console.error(e)}});
  return{use:async n=>caps[n]||null,sync,file,models,wipe:async()=>{await opened;const t=idb.transaction(['docs','files'],'readwrite');t.objectStore('docs').clear();t.objectStore('files').clear();await new Promise(r=>t.oncomplete=r);for(const k of['qb-keys','qb-sync','qb-draft','qb-od','qb-g','qb-gs'])localStorage.removeItem(k);sessionStorage.removeItem('qb-gt');indexedDB.deleteDatabase('quote-bank');location.reload()}}
})();
