'use strict';
// LaTeX on this device: pdfTeX and BibTeX as WebAssembly, with the files of TeX Live in small packs. Nothing you write is sent anywhere.
// Message in: {id, files:[[name, text or bytes]]}. Messages out: {say}, {mb, of}, {id, ok, pdf, sync, out, notes, missing, ms}
importScripts('tex/engine.js','tex/bbl.js','tex/pdftex.js','tex/bibtex.js');
const BOX='qb-tex-1',at=f=>new URL('tex/'+f,location.href).href,dec=new TextDecoder,L=new Map,home=new Map;let packs,tex,bib,cnf,db,box,told=0,got=0,want=0,line=Promise.resolve();
const say=s=>postMessage({say:s}),count=n=>{got+=n;const t=Date.now();if(t-told>200){told=t;postMessage({mb:got/1e6,of:want/1e6})}};
async function take(url,keep){const hit=keep&&await box?.match(url);if(hit)return hit.arrayBuffer();const r=await fetch(url);if(!r.ok)throw Error('load');if(!keep)return r.arrayBuffer();
  const rd=r.body.getReader(),parts=[];for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);count(value.length)}const b=new Blob(parts);await box?.put(url,new Response(b)).catch(()=>{});return b.arrayBuffer()}
const unzip=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
async function pack(i){const p=packs[i];if(!p||p.in)return p?.in;return p.in=(async()=>{const raw=new Uint8Array(await unzip(await take(at('p/'+p.h+'.bin'),true)));let o=0;for(const[d,names,sizes]of p.d)names.split('/').forEach((n,j)=>{L.get('/t/'+d+'/'+n).data=raw.subarray(o,o+=sizes[j])})})().catch(e=>{p.in=null;throw e})}
// a pack with everything its styles load themselves
const withDeps=i=>{const out=new Set,go=i=>{if(out.has(i)||i===0||out.size>150)return;out.add(i);packs[i].n.forEach(go)};go(i);return[...out]};
let ready;const start=()=>ready??=(async()=>{box=await caches.open(BOX).catch(()=>null);const ix=JSON.parse(dec.decode(await take(at('index.json'))));packs=ix.packs;want=packs[0].z;
  const dirs=new Map([['.',new Set]]),add=(a,b)=>{if(!dirs.has(a)){dirs.set(a,new Set);const i=a.lastIndexOf('/');if(i>=0)add(a.slice(0,i),a.slice(i+1))}dirs.get(a).add(b)};
  packs.forEach((p,i)=>{for(const[d,names,sizes]of p.d)names.split('/').forEach((n,j)=>{const f='/t/'+d+'/'+n;L.set(f,{size:sizes[j]});home.set(f,i);add('./'+d,n);if(/\.(sty|cls|bbx|cbx)$/.test(n)&&!home.has(n))home.set(n,i)})});
  db='% ls-R -- filename database for kpathsea; do not change this line.\n'+[...dirs].map(([k,v])=>k+':\n'+[...v].join('\n')+'\n').join('\n');
  [tex,bib,cnf]=await Promise.all([take(at('pdftex.wasm')).then(b=>WebAssembly.compile(b)),take(at('bibtex.wasm')).then(b=>WebAssembly.compile(b)),take(at('texmf.cnf')).then(b=>new Uint8Array(b)),pack(0)]);
  // packs of an older version are not needed any more
  if(box){const live=new Set(packs.map(p=>at('p/'+p.h+'.bin')));for(const q of await box.keys())if(!live.has(q.url))box.delete(q)}postMessage({ready:true})})().catch(e=>{ready=null;throw e});
// one run; files that are not here yet are loaded, and the run starts again
async function run(make,wasm,files,args,prog){for(let n=0;n<80;n++){const r=await runTex(make,wasm,cnf,L,db,files,args,prog);if(!r.miss)return r;const i=home.get(r.miss),need=withDeps(i);say('Loading a LaTeX package...');want=got+need.reduce((s,i)=>s+(packs[i].in?0:packs[i].z),0);await Promise.all(need.map(pack));say('Compiling...')}throw Error('load')}
let keep={};
async function job(files,id){const t=Date.now();say('Getting LaTeX ready...');await start();const notes=[],text=f=>{const x=files.find(y=>y[0]===f)?.[1];return x==null?null:typeof x==='string'?x:dec.decode(x)},src=text('main.tex')||'';
  const names=[...src.replace(/(^|[^\\])%.*/g,'$1').matchAll(/\\(documentclass|usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g)].flatMap(m=>m[2].split(',').map(n=>n.trim()+(m[1]==='documentclass'?'.cls':'.sty'))),need=new Set(names.map(n=>home.get(n)).filter(i=>i).flatMap(withDeps));
  if([...need].some(i=>!packs[i].in)){want=got+[...need].reduce((s,i)=>s+(packs[i].in?0:packs[i].z),0);await Promise.all([...need].map(pack))}
  const missing=names.filter(n=>!home.has(n)&&text(n)==null),bibs=files.filter(f=>/\.bib$/.test(f[0])).map(f=>text(f[0])).join('\n\n'),pre=src.split('\\begin{document}')[0];
  // the helper files of the last good run make the next one faster
  let help=keep.pre===pre?keep.help:new Map,r,before='';
  for(let n=1;n<=5;n++){say(n===1?'Compiling...':`Compiling, round ${n}...`);r=await run(PDFTEX,tex,[...files,...help],['-interaction=nonstopmode','-synctex=1','main.tex']);const h=new Map;for(const e of['aux','out','toc','lof','lot','bcf','bbl','nav','snm','ind']){const f=r.file('main.'+e)||help.get('main.'+e);if(f&&f.length)h.set('main.'+e,f)}
    if(r.file('main.bcf')){const b=bblBuild(dec.decode(r.file('main.bcf')),bibs);notes.splice(0,notes.length,...b.notes);h.set('main.bbl',b.bbl)}
    else if(/\\bibdata\{/.test(dec.decode(r.file('main.aux')||new Uint8Array))){say('Making the reference list...');const b=await run(BIBTEX,bib,[...files,...h],['main'],'bibtex'),o=b.file('main.bbl');if(o)h.set('main.bbl',o);notes.splice(0,notes.length,...b.out.filter(x=>/^Warning--|^I (found|couldn't)|---line/.test(x)))}
    const sum=[...h].filter(([k])=>k!=='main.bcf').map(([k,v])=>k+(typeof v==='string'?v:dec.decode(v))).join('\n');help=h;if(!r.file('main.pdf')||r.code===-1||sum===before)break;before=sum}
  const pdf=r.file('main.pdf'),bad=r.out.some(l=>/^(! |\S+:\d+: )/.test(l));keep=pdf&&!bad?{pre,help}:{};const z=r.file('main.synctex.gz'),sync=z?dec.decode(await unzip(z)):'';postMessage({id,ok:!!pdf,pdf,sync,out:r.out,notes,missing,ms:Date.now()-t},pdf?[pdf.buffer]:[])}
onmessage=({data:{id,files}})=>{line=line.then(()=>job(files,id)).catch(e=>{console.error(e);postMessage({id,fail:e?.message==='load'||e instanceof TypeError?'load':'run'})})};
