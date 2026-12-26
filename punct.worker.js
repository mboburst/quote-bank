// Finds missing and wrong punctuation on this device. Nothing you write is sent anywhere.
// It reads the words as they are and once more without capitals, because a lost full stop often takes the capital with it.
// Model: punctuation-restoration-small (Horizon Labs, Apache 2.0), the English part of it, run by ONNX Runtime Web (Microsoft, MIT).
import{pieces,chances}from'./punct/bpe.js';
const LIB='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',BOX='qb-punct-1';let ort,net,cut,told=0;const sofar={};
async function grab(f){const url=new URL('punct/'+f,location.href).href,box=await caches.open(BOX).catch(()=>null),hit=await box?.match(url);if(hit)return new Uint8Array(await hit.arrayBuffer());
  const r=await fetch(url);if(!r.ok)throw Error('punctuation '+r.status);const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;sofar[f]=n;const t=Date.now();if(t-told>250){told=t;postMessage({mb:Object.values(sofar).reduce((a,b)=>a+b,0)/1e6})}}
  const b=new Blob(parts);await box?.put(url,new Response(b)).catch(()=>{});return new Uint8Array(await b.arrayBuffer())}
const run=async ids=>{const n=ids.length,T=ort.Tensor,r=await net.run({input_ids:new T('int64',BigInt64Array.from(ids,BigInt),[1,n]),attention_mask:new T('int64',new BigInt64Array(n).fill(1n),[1,n])});return r.logits.data};
async function start(){ort=await import(LIB+'ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=LIB;ort.env.logLevel='error';const[m,w]=await Promise.all(['model.onnx','words.txt'].map(grab));cut=pieces(new TextDecoder().decode(w));net=await ort.InferenceSession.create(m,{executionProviders:['wasm']});await chances(['ready'],cut,run)}
const ready=start();ready.then(()=>postMessage({ready:true}),e=>postMessage({fail:String(e?.message||e)}));let line=ready.catch(()=>{});
onmessage=({data:{id,words}})=>{line=line.then(async()=>{try{await ready;const a=await chances(words,cut,run),p=await chances(words.map(w=>w.toLowerCase()),cut,run);for(let i=0;i<p.length;i++)p[i]=(p[i]+a[i])/2;postMessage({id,p},[p.buffer])}catch(e){postMessage({id,error:String(e?.message||e)})}})};
