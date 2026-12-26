// Turns a picture of one handwritten line into text, on this device. Model: TrOCR small, handwritten (Microsoft, MIT licence), ONNX copy by Xenova.
// It runs beside the page, so the pen never waits for it. Nothing you write is sent anywhere.
const LIB='https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js',MODEL='Xenova/trocr-small-handwritten',REV='02bea33ca09a70e2e2d91140a7e6e1a729606a5b';
let pipe=null,T=null;
async function start(){T=await import(LIB);T.env.allowLocalModels=false;const seen={};let last=0;
  pipe=await T.pipeline('image-to-text',MODEL,{revision:REV,dtype:'q8',device:'wasm',progress_callback(p){if(p.status!=='progress'||!p.file||!p.total)return;seen[p.file]=p.loaded;const now=Date.now();if(now-last>300){last=now;postMessage({mb:Object.values(seen).reduce((a,b)=>a+b,0)/1e6})}}})}
const ready=start();ready.then(()=>postMessage({ready:true}),e=>postMessage({fail:String(e?.message||e)}));
onmessage=async({data:{id,px,w,h}})=>{try{await ready;const r=await pipe(new T.RawImage(new Uint8ClampedArray(px),w,h,4),{max_new_tokens:70});postMessage({id,text:r[0].generated_text})}catch(e){postMessage({id,error:String(e?.message||e)})}};
