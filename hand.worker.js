// Turns pictures of handwritten pieces into text, on this device. Nothing you write is sent anywhere.
// Model: PP-OCRv6 small recognition (PaddlePaddle, Apache 2.0), run by ONNX Runtime Web (Microsoft, MIT).
// The model only names letters. A word list (dict/common.txt) and the words of your own papers and drafts then lead it to real words.
const LIB='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',HF='https://huggingface.co/PaddlePaddle/PP-OCRv6_small_rec_onnx/resolve/b8f84f0b80c529de40b4fbb3544b84fa7233a513/',BOX='qb-hand-2';
const A="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,;:!?'\"()-/&%+=#*$€ ";let ort=null,net=null,col=null;

/* ---------- the word list: a tree of letters, each branch knows its most common word ---------- */
const lex={k:{},m:-99},known=w=>{let o=lex;for(const c of w){o=o.k[c];if(!o)return}return o.w};
function learn(w,lp){let o=lex;o.m=Math.max(o.m,lp);for(const c of w){o=o.k[c]||(o.k[c]={k:{},m:-99});o.m=Math.max(o.m,lp)}if(o.w===undefined||o.w<lp)o.w=lp}

/* ---------- from letters to words. f[0] is "no letter", f[i+1] is the chance of A[i] ---------- */
// how much a common word, an unknown word, a number and a mark weigh. Set on 160 lines of real handwriting, checked on other people's
const O={a:.5,oov:-8,oovc:-.7,dig:-4.5,mix:-5,pun:-.5,skip:-5,beam:24,wide:14,cut:.002},NO=-Infinity,LET=/[a-z']/i,DIG=/[0-9]/;
const add=(a,b)=>a===NO?b:b===NO?a:a>b?a+Math.log1p(Math.exp(b-a)):b+Math.log1p(Math.exp(a-b));
function decode(p){const start={s:'',c:'',n:lex,kind:0,lm:0,g:0,len:0,b:0,nb:NO};let beam=[start];
  const end=x=>x.kind===0?0:x.kind===2?O.dig:x.n&&x.n.w!==undefined?O.a*x.n.w:O.oov+O.oovc*x.len;
  const next=(x,c)=>{const out=[],lo=c.toLowerCase(),mk=(s,n,kind,lm,len)=>out.push({s,c,n,kind,lm,len,g:kind===1?(n?O.a*n.m:O.oov+O.oovc*len):kind===2?O.dig:0});
    if(LET.test(c)){if(x.kind===1){mk(x.s+c,x.n&&x.n.k[lo],1,x.lm,x.len+1);if(x.n&&x.n.w!==undefined&&c!=="'")mk(x.s+' '+c,lex.k[lo],1,x.lm+end(x)+O.skip,1)}else mk(x.s+c,lex.k[lo],1,x.lm+end(x)+(x.kind===2?O.mix:0),1)}
    else if(DIG.test(c)){if(x.kind===2)mk(x.s+c,null,2,x.lm,x.len+1);else mk(x.s+c,null,2,x.lm+end(x)+(x.kind===1?O.mix:0),1)}
    else if(c===' '){if(x.s&&!x.s.endsWith(' '))mk(x.s+' ',lex,0,x.lm+end(x),0)}
    else mk(x.s+c,lex,0,x.lm+end(x)+O.pun,0);return out};
  for(const f of p){const all=new Map,put=(k,st,b,nb)=>{let e=all.get(k);if(!e){e={...st,b:NO,nb:NO};all.set(k,e)}e.b=add(e.b,b);e.nb=add(e.nb,nb)};
    let sum=0;for(const v of f)sum+=v;const lb=Math.log(f[0]+Math.max(0,1-sum)*.5+1e-6),can=[];for(let i=1;i<f.length;i++)if(f[i]>O.cut)can.push(i);
    for(const x of beam){const tot=add(x.b,x.nb),ci=x.c?A.indexOf(x.c)+1:0;put(x.s,x,tot+lb,ci?x.nb+Math.log(f[ci]+1e-6):NO);
      for(const i of can){const c=A[i-1],l=Math.log(f[i]+1e-6);for(const e of next(x,c))put(e.s,e,NO,(c===x.c&&e.s.length===x.s.length+1?x.b:tot)+l)}}
    const l=[...all.values()];for(const e of l)e.v=add(e.b,e.nb)+e.lm+e.g;l.sort((a,b)=>b.v-a.v);beam=l.slice(0,O.beam);const top=beam[0].v;beam=beam.filter(e=>e.v>top-O.wide)}
  // the best reading, and up to three others that differ in more than a capital or a mark
  const seen=new Set,out=[];for(const x of beam.map(x=>({s:x.s.trim(),v:add(x.b,x.nb)+x.lm+end(x)})).filter(x=>x.s).sort((a,b)=>b.v-a.v)){const k=x.s.toLowerCase().replace(/[^\p{L}\d]/gu,'');if(!seen.has(k)){seen.add(k);out.push(tidy(x.s))}}return out.slice(0,4)}
// capitals inside a word are almost always a small letter that looks the same: "poliCy"
const tidy=s=>s.replace(/[A-Za-z]{3,}/g,w=>{const r=w.slice(1);if(!/[A-Z]/.test(r)||!/[a-z]/.test(w)||known(w.toLowerCase())===undefined)return w;const up=(w.match(/[A-Z]/g)||[]).length;return up>w.length*.7?w.toUpperCase():w[0]+r.toLowerCase()});

/* ---------- loading, once ---------- */
let sofar={},told=0;
async function grab(url,name){const box=await caches.open(BOX).catch(()=>null),hit=await box?.match(url);if(hit)return new Uint8Array(await hit.arrayBuffer());
  const r=await fetch(url);if(!r.ok)throw Error(name+' '+r.status);const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;sofar[name]=n;const t=Date.now();if(t-told>250){told=t;postMessage({mb:Object.values(sofar).reduce((a,b)=>a+b,0)/1e6})}}
  const b=new Blob(parts);await box?.put(url,new Response(b)).catch(()=>{});return new Uint8Array(await b.arrayBuffer())}
async function start(){const words=fetch('dict/common.txt').then(r=>{if(!r.ok)throw Error('words '+r.status);return r.text()});
  ort=await import(LIB+'ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=LIB;ort.env.logLevel='error';
  const[model,yml]=await Promise.all([grab(HF+'inference.onnx','model'),grab(HF+'inference.yml','letters')]);
  const list=['',...lettersOf(new TextDecoder().decode(yml)),' '];col=[0,...[...A].map(c=>list.indexOf(c))];if(col.includes(-1))throw Error('letters');
  for(const l of(await words).split('\n')){const w=l.split(' '),lp=+w[0];for(let i=1;i<w.length;i++)learn(w[i],lp)}
  net=await ort.InferenceSession.create(model,{executionProviders:['wasm']});await read(new Uint8ClampedArray(48*64*4).fill(255),64);
  caches.delete('transformers-cache').catch(()=>{})} // the first reader of this page, 95 MB, is no longer used
// the letters stand in the file as a list, one a line, some in quotes
function lettersOf(y){const L=y.split('\n'),i=L.findIndex(l=>/^\s*character_dict:/.test(l)),out=[];for(const l of L.slice(i+1)){const m=l.match(/^\s*- (.*)$/);if(!m)break;let c=m[1];if(/^'.*'$/.test(c))c=c.slice(1,-1).replace(/''/g,"'");else if(/^".*"$/.test(c))try{c=JSON.parse(c)}catch{}out.push(c)}return out}
async function read(px,w){const x=new Float32Array(3*48*w),n=48*w;for(let i=0;i<n;i++)x[i]=x[n+i]=x[2*n+i]=px[i*4]/127.5-1;
  const r=await net.run({[net.inputNames[0]]:new ort.Tensor('float32',x,[1,3,48,w])}),o=r[net.outputNames[0]],[,T,V]=o.dims,p=[];for(let t=0;t<T;t++)p.push(col.map(c=>o.data[t*V+c]));o.dispose?.();return decode(p)}
const ready=start();ready.then(()=>postMessage({ready:true}),e=>postMessage({fail:String(e?.message||e)}));
let line=ready.catch(()=>{});
onmessage=({data:{id,px,w,words}})=>{line=line.then(async()=>{if(words){for(const[k,v]of words)learn(k,v);return}try{await ready;postMessage({id,text:await read(new Uint8ClampedArray(px),w)})}catch(e){postMessage({id,error:String(e?.message||e)})}})};
