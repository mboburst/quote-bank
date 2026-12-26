// Turns speech into text on this device. Nothing you say is sent anywhere.
// Model: Moonshine base (Useful Sensors, MIT), run by ONNX Runtime Web (Microsoft, MIT).
const LIB='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',HF='https://huggingface.co/onnx-community/moonshine-base-ONNX/resolve/b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad/',BOX='qb-hear-1';
let ort,enc,dec,V=[],told=0;const sofar={};
async function grab(f){const url=HF+f,box=await caches.open(BOX).catch(()=>null),hit=await box?.match(url);if(hit)return new Uint8Array(await hit.arrayBuffer());
  const r=await fetch(url);if(!r.ok)throw Error('speech '+r.status);const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;sofar[f]=n;const t=Date.now();if(t-told>250){told=t;postMessage({mb:Object.values(sofar).reduce((a,b)=>a+b,0)/1e6})}}
  const b=new Blob(parts);await box?.put(url,new Response(b)).catch(()=>{});return new Uint8Array(await b.arrayBuffer())}
async function start(){ort=await import(LIB+'ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=LIB;ort.env.logLevel='error';
  const[e,d,t]=await Promise.all(['onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx','tokenizer.json'].map(grab)),tok=JSON.parse(new TextDecoder().decode(t)),o={executionProviders:['wasm']};
  for(const[k,v]of Object.entries(tok.model.vocab))V[v]=k;for(const a of tok.added_tokens)V[a.id]='';enc=await ort.InferenceSession.create(e,o);dec=await ort.InferenceSession.create(d,o)}
const text=ids=>{const b=[],en=new TextEncoder;for(const i of ids){const s=V[i]||'',m=/^<0x([0-9A-F]{2})>$/.exec(s);m?b.push(parseInt(m[1],16)):b.push(...en.encode(s.replace(/▁/g,' ')))}return new TextDecoder().decode(new Uint8Array(b)).trim()};
async function read(x){const T=ort.Tensor,h=(await enc.run({input_values:new T('float32',x,[1,x.length])})).last_hidden_state,past={};for(const n of dec.inputNames)if(n.startsWith('past'))past[n]=new T('float32',new Float32Array(0),[0,8,1,52]);
  const ids=[],max=Math.min(190,Math.ceil(x.length/16000*7)+4);let last=1,on=false;
  while(ids.length<max){const r=await dec.run({input_ids:new T('int64',BigInt64Array.of(BigInt(last)),[1,1]),encoder_hidden_states:h,use_cache_branch:new T('bool',Uint8Array.of(on?1:0),[1]),...past}),l=r.logits.data;let b=0;for(let k=1;k<l.length;k++)if(l[k]>l[b])b=k;if(b===2)break;ids.push(last=b);
    for(const n of dec.outputNames)if(n.startsWith('present')){const p=n.replace('present','past_key_values');if(!on||p.includes('decoder'))past[p]=r[n]}on=true;
    // the same few words again and again means that there was only noise
    if(ids.length>24){const z=ids.slice(-8).join();if(ids.slice(-16,-8).join()===z&&ids.slice(-24,-16).join()===z)return''}}
  return text(ids)}
const ready=start();ready.then(()=>postMessage({ready:true}),e=>postMessage({fail:String(e?.message||e)}));let line=ready.catch(()=>{});
onmessage=({data:{id,pcm}})=>{line=line.then(async()=>{try{await ready;postMessage({id,text:await read(new Float32Array(pcm))})}catch(e){postMessage({id,error:String(e?.message||e)})}})};
