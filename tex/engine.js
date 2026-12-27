// Runs one TeX program once, in a worker or in Node. Files that are not here yet stop the run: it then says which one is missing.
(g=>{class Miss extends Error{constructor(path){super('miss');this.path=path}}
/** make: the program. lib: Map of path → {size,data}. files: [[name,bytes or text]] of the project. Returns {code,out,ms,read,file(name),miss}. */
async function runTex(make,wasm,cnf,lib,db,files,args,prog='pdflatex'){const out=[],read=new Set;let bad;
  const m=await make({noInitialRun:true,...(wasm instanceof WebAssembly.Module?{instantiateWasm(i,ok){WebAssembly.instantiate(wasm,i).then(x=>ok(x,wasm));return{}}}:{wasmBinary:wasm}),print:s=>out.push(s),printErr:s=>out.push(s),preRun:[m=>Object.assign(m.ENV,{TEXMFCNF:'/c',HOME:'/w',PATH:'/bin'})]}),FS=m.FS;
  for(const d of['/c','/w','/v','/bin'])FS.mkdir(d);FS.writeFile('/c/texmf.cnf',cnf);FS.writeFile('/bin/'+prog,'',{mode:0o755});
  const made=new Map([['',null]]),dir=p=>{let d=made.get(p);if(d)return d;const i=p.lastIndexOf('/'),up=i>0?dir(p.slice(0,i)):FS.root;d=FS.mkdir(p)&&0||FS.lookupPath(p).node;made.set(p,d);return d};
  const now=Date.now();for(const[p,f]of lib){const i=p.lastIndexOf('/'),n=FS.createNode(dir(p.slice(0,i)),p.slice(i+1),0o100444,0),k=FS.lookupPath('/c/texmf.cnf').node;n.node_ops=k.node_ops;n.stream_ops=k.stream_ops;n.contents=f.data||new Uint8Array(0);n.usedBytes=f.size;n.timestamp=now;n.lib=f;n.path=p;n.parent.contents[n.name]=n}
  FS.writeFile('/t/ls-R',db);
  const open=FS.open;FS.open=function(p,fl,...r){let n;try{n=typeof p==='object'?p:FS.lookupPath(p,{follow:true}).node}catch{}if(n?.lib){if(!n.lib.data){bad=n.path;throw new Miss(n.path)}n.contents=n.lib.data;read.add(n.path)}return open.call(FS,p,fl,...r)};
  for(const[k,v]of files){const i=k.lastIndexOf('/');if(i>0)FS.mkdirTree('/w/'+k.slice(0,i));FS.writeFile('/w/'+k,v)}FS.chdir('/w');const t=Date.now();let code;
  try{code=m.ccall('tex_run','number',['string'],[[prog,...args].join('\n')])}catch(e){if(e.name==='ExitStatus')code=e.status;else if(!bad){code=-1;out.push(String(e.message||e))}}
  return{code,out,ms:Date.now()-t,read,miss:bad,FS,file:n=>{try{return FS.readFile('/w/'+n)}catch{return null}}}}
g.runTex=runTex;if(typeof module==='object')module.exports=runTex})(globalThis);
