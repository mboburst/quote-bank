// Reads text aloud on this device. Nothing you read is sent anywhere.
// Voices: Piper "vctk medium" (Rhasspy, MIT) made from the VCTK recordings of 109 speakers (University of Edinburgh, CC BY 4.0),
// run by ONNX Runtime Web (Microsoft, MIT). Letters become sounds with phonemizer.js (eSpeak NG).
const CDN='https://cdn.jsdelivr.net/npm/',LIB=CDN+'onnxruntime-web@1.31.1/dist/',HF='https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/en/en_GB/vctk/medium/en_GB-vctk-medium.onnx',BOX='qb-talk-1';
let ort,phon,net,cfg,told=0;
async function grab(url){const box=await caches.open(BOX).catch(()=>null),hit=await box?.match(url);if(hit)return new Uint8Array(await hit.arrayBuffer());
  const r=await fetch(url);if(!r.ok)throw Error('voice '+r.status);const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;const t=Date.now();if(t-told>250){told=t;postMessage({mb:n/1e6})}}
  const b=new Blob(parts);await box?.put(url,new Response(b)).catch(()=>{});return new Uint8Array(await b.arrayBuffer())}
async function start(){[ort,{phonemize:phon}]=await Promise.all([import(LIB+'ort.wasm.min.mjs'),import(CDN+'phonemizer@1.2.1/dist/phonemizer.js')]);
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=LIB;ort.env.logLevel='error';
  cfg=JSON.parse(new TextDecoder().decode(await grab(HF+'.json')));net=await ort.InferenceSession.create(await grab(HF),{executionProviders:['wasm']})}
// how a paper is written, and how it is said
const plain=t=>t.replace(/\[[\d,;\s–-]+\]/g,'').replace(/\be\.\s?g\./gi,'for example').replace(/\bi\.\s?e\./gi,'that is').replace(/\bet al\.?/g,'et al').replace(/\bvs\./gi,'versus').replace(/\bcf\./gi,'compare').replace(/\bpp\.\s?(?=\d)/g,'pages ').replace(/\bp\.\s?(?=\d)/g,'page ').replace(/\b(Fig|Eq|Tab)s?\.\s?(?=\d)/gi,(m,a)=>({fig:'figure',eq:'equation',tab:'table'})[a.toLowerCase()]+' ')
  .replace(/([$€£])\s?(\d[\d.,]*)(\s?(?:million|billion|trillion|bn|m)\b)?/g,(m,c,n,k)=>n.replace(/[.,]$/,'')+(k?' '+({bn:'billion',m:'million'}[k.trim()]||k.trim()):'')+' '+{$:'dollars','€':'euros','£':'pounds'}[c]+(/[.,]$/.exec(n)?.[0]||''))
  .replace(/(\d)\s?[–-]\s?(\d)/g,'$1 to $2').replace(/≤/g,' at most ').replace(/≥/g,' at least ').replace(/≈/g,' about ').replace(/[(\[]/g,', ').replace(/[)\]]/g,', ').replace(/\s[–—]\s|—/g,', ').replace(/([\p{L}])\+/gu,'$1 plus').replace(/(\d)\+/g,'$1 plus').replace(/\s+/g,' ').replace(/(,\s*)+([,.;:!?])/g,'$2').replace(/^[\s,]+/,'').trim();
async function sounds(t,us){let out='';for(const p of plain(t).split(/(?<=[.,;:!?]["”’']?)\s+/)){const x=(await phon(p,us?'en-us':'en-gb-x-rp')).join(' ').trim();if(x)out+=(out?' ':'')+x+(/([.,;:!?])["”’']?$/.exec(p)?.[1]||'')}return/[.!?]$/.test(out)?out:out+'.'}
async function speak(t,sid,len,us){const ph=(await sounds(t,us)).normalize('NFD'),m=cfg.phoneme_id_map,ids=[1,0];for(const c of ph)if(m[c])ids.push(...m[c],0);ids.push(2);const big=a=>BigInt64Array.from(a.map(BigInt)),T=ort.Tensor;
  const r=await net.run({input:new T('int64',big(ids),[1,ids.length]),input_lengths:new T('int64',big([ids.length]),[1]),scales:new T('float32',Float32Array.of(cfg.inference.noise_scale,len,cfg.inference.noise_w),[3]),sid:new T('int64',big([sid]),[1])}),o=r[net.outputNames[0]],a=Float32Array.from(o.data);o.dispose?.();
  // the speakers were recorded at different loudness
  let peak=1e-4,sum=0,n=0;for(const v of a){const u=Math.abs(v);if(u>peak)peak=u;if(u>.02){sum+=v*v;n++}}const g=Math.min(.97/peak,.16/Math.sqrt(sum/Math.max(1,n)||1)),pcm=new Int16Array(a.length);for(let i=0;i<a.length;i++)pcm[i]=a[i]*g*32767;return pcm}
const ready=start();ready.then(()=>postMessage({ready:true}),e=>postMessage({fail:String(e?.message||e)}));
let jobs=[],busy=false;
async function work(){if(busy)return;busy=true;await ready.catch(()=>{});while(jobs.length){const j=jobs.shift(),t0=performance.now();try{const pcm=await speak(j.text,j.sid,j.len,j.us);postMessage({id:j.id,pcm:pcm.buffer,sr:cfg.audio.sample_rate,ms:performance.now()-t0},[pcm.buffer])}catch(e){postMessage({id:j.id,error:String(e?.message||e)})}}busy=false}
onmessage=({data:d})=>{if(d.drop){const k=new Set(d.keep||[]);for(const j of jobs)if(!k.has(j.id))postMessage({id:j.id,error:'dropped'});jobs=jobs.filter(j=>k.has(j.id));return}jobs.push(d);work()};
