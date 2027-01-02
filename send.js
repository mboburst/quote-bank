'use strict';
// Send a paper or a note as a PDF. The device shows its own list of apps (Web Share); where a browser has none, the file is saved.
// Two kinds: editable, where highlights, handwriting and comments are real PDF comments, and not editable, where they are part of the page and the file is locked.
const sealPdf=(()=>{
  const K=Array.from({length:64},(_,i)=>Math.floor(Math.abs(Math.sin(i+1))*2**32)>>>0),R=[[7,12,17,22],[5,9,14,20],[4,11,16,23],[6,10,15,21]];
  function md5(b){const n=b.length,L=(n+72>>6)<<6,m=new Uint8Array(L);m.set(b);m[n]=128;const v=new DataView(m.buffer);v.setUint32(L-8,n*8>>>0,true);v.setUint32(L-4,n/2**29|0,true);let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
    for(let o=0;o<L;o+=64){let A=a0,B=b0,C=c0,D=d0;for(let i=0;i<64;i++){const r=i>>4;let f,g;if(r===0){f=B&C|~B&D;g=i}else if(r===1){f=D&B|~D&C;g=(5*i+1)%16}else if(r===2){f=B^C^D;g=(3*i+5)%16}else{f=C^(B|~D);g=7*i%16}
      f=(f+A+K[i]+v.getUint32(o+g*4,true))>>>0;A=D;D=C;C=B;const s=R[r][i%4];B=(B+(f<<s|f>>>32-s))>>>0}a0=(a0+A)>>>0;b0=(b0+B)>>>0;c0=(c0+C)>>>0;d0=(d0+D)>>>0}
    const o=new Uint8Array(16),w=new DataView(o.buffer);[a0,b0,c0,d0].forEach((x,i)=>w.setUint32(i*4,x,true));return o}
  function rc4(k,d){const s=new Uint8Array(256),o=new Uint8Array(d.length);for(let i=0;i<256;i++)s[i]=i;for(let i=0,j=0;i<256;i++){j=j+s[i]+k[i%k.length]&255;const t=s[i];s[i]=s[j];s[j]=t}for(let n=0,i=0,j=0;n<d.length;n++){i=i+1&255;j=j+s[i]&255;const t=s[i];s[i]=s[j];s[j]=t;o[n]=d[n]^s[s[i]+s[j]&255]}return o}
  const PAD=Uint8Array.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a'.match(/../g),x=>parseInt(x,16)),cat=(...l)=>{const o=new Uint8Array(l.reduce((n,x)=>n+x.length,0));let i=0;for(const x of l){o.set(x,i);i+=x.length}return o},hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
  const twenty=(key,d)=>{for(let i=0;i<20;i++)d=rc4(key.map(x=>x^i),d);return d},rand=n=>crypto.getRandomValues(new Uint8Array(n));
  /** Opens without a password. Printing and copying are allowed; changing, commenting, filling in and moving pages are not. The password that could lift this is random and thrown away */
  return async(L,bytes)=>{stampPdf.names(L);const doc=await L.PDFDocument.load(bytes,{updateMetadata:false}),c=doc.context,P=-1324,id=rand(16),p=new Uint8Array(new Int32Array([P]).buffer);
    let ok=md5(rand(32));for(let i=0;i<50;i++)ok=md5(ok);const O=twenty(ok,PAD);let key=md5(cat(PAD,O,p,id));for(let i=0;i<50;i++)key=md5(key);const U=cat(twenty(key,md5(cat(PAD,id))),new Uint8Array(16));
    for(const[ref,obj]of c.enumerateIndirectObjects()){const n=ref.objectNumber,g=ref.generationNumber,k=md5(cat(key,Uint8Array.of(n&255,n>>8&255,n>>16&255,g&255,g>>8&255)));
      const walk=x=>{if(x instanceof L.PDFString||x instanceof L.PDFHexString)return L.PDFHexString.of(hex(rc4(k,x.asBytes())));if(x instanceof L.PDFDict){for(const[a,v]of x.entries()){const w=walk(v);if(w!==v)x.set(a,w)}}else if(x instanceof L.PDFArray)for(let i=0;i<x.size();i++){const v=x.get(i),w=walk(v);if(w!==v)x.set(i,w)}return x};
      if(obj instanceof L.PDFStream){walk(obj.dict);c.assign(ref,L.PDFRawStream.of(obj.dict,rc4(k,obj.getContents())))}else{const w=walk(obj);if(w!==obj)c.assign(ref,w)}}
    const H=b=>L.PDFHexString.of(hex(b));c.trailerInfo.Encrypt=c.register(c.obj({Filter:'Standard',V:2,R:3,Length:128,P,O:H(O),U:H(U)}));c.trailerInfo.ID=c.obj([H(id),H(id)]);
    return doc.save({useObjectStreams:false,addDefaultPage:false,updateFieldAppearances:false})}})();

// ---- the file
const sendName=k=>{const t=k.startsWith('note-')?S.notes.get(k.slice(5)).title:!S.refs.has(k)?(S.reading.get(k)?.name||'Paper').replace(/\.pdf$/i,''):cite(S.refs.get(k))+' '+(S.refs.get(k).title||'').slice(0,90);return(t.replace(/[\\/:*?"<>|[\]\n\r\t]+/g,' ').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'').slice(0,120)||'Paper')+'.pdf'};
const paperBlob=async id=>{const r=S.reading.get(id)||{};let b=await pdfBlob(id,r);if(!b&&r.asset&&!HOST){const f=await fetch('/_blob/'+r.asset).catch(()=>null);b=f?.ok?await f.blob():null}if(!b)throw{say:'This paper is not on this device. Open it once, then send it.'};return b};
/** opt: notes (with what the person wrote), edit (others may change that) */
async function sendFile(k,{notes,edit}){const pdf=b=>new Blob([b],{type:'application/pdf'}),note=k.startsWith('note-')&&k.slice(5);
  if(note){if(!edit){const b=await noteBlob(note);return pdf(await sealPdf(PDFLib,await b.arrayBuffer()))}const font=await stampReady(),d=marksOf(k,c=>[...S[c]]);return pdf(await stampPdf.live(PDFLib,window.fontkit,await noteBase(note),d,font,()=>''))}
  const b=await paperBlob(k),d=marksOf(k,c=>[...S[c]]);if(notes&&!marksSig(d))notes=false;if(!notes&&edit)return b;const raw=await b.arrayBuffer();
  try{const font=await stampReady();if(edit)return pdf(await stampPdf.live(PDFLib,window.fontkit,raw,d,font,catName));return pdf(await sealPdf(PDFLib,notes?await stampPdf(PDFLib,window.fontkit,raw,d,font,catName)||raw:raw))}
  catch(e){if(!/encrypted/i.test(e?.message||''))throw e;if(!notes)return b;throw{say:'The publisher locked this PDF, so your notes cannot be added to it. You can send it without notes.'}}}

// ---- the window. The file is made first, because the device opens its list of apps only straight after a press
const plainName=n=>(n.replace(/\.pdf$/i,'').normalize('NFKD').replace(/[^A-Za-z0-9 -]+/g,'').replace(/\s+/g,' ').trim().slice(0,60)||'Paper')+'.pdf';
const canSend=f=>{try{return!!navigator.canShare?.({files:[f]})}catch{return false}};
function sendPdf(k){if(!k||!(k.startsWith('note-')?S.notes.has(k.slice(5)):S.refs.has(k)||S.reading.has(k)))return toast('Open a paper or a note first.');const note=k.startsWith('note-'),has=note||!!marksSig(marksOf(k,c=>[...S[c]]));let o={notes:true,edit:false};try{o={...o,...JSON.parse(localStorage.getItem('qb-send'))}}catch{}if(!has)o.notes=false;
  const name=sendName(k),done={},say=h('p',{class:'hint',role:'status'}),go1=h('button',{type:'button',class:'main'},icon(ICO.send),' Send'),keep=h('button',{type:'button'},'Save on this device'),sets=h('div',{});let now=0,file=null,tries=0;
  const pick=(label,key,l)=>h('div',{class:'pick2',role:'group','aria-label':label},l.map(([v,t,s])=>h('button',{type:'button','aria-pressed':String(o[key]===v),'data-v':key+'-'+v,onclick(){if(o[key]===v)return;o[key]=v;try{localStorage.setItem('qb-send',JSON.stringify(has?o:{...o,notes:true}))}catch{}draw();make()}},h('b',{},t),h('small',{},s))));
  const draw=()=>fill(sets,!note&&has&&pick('What to send','notes',[[true,'With my notes','Highlights, handwriting and comments'],[false,'Without notes','The paper as it was']]),
    pick('Kind of PDF','edit',[[true,'Editable',o.notes||note?'Others can change or delete what you wrote':'Others can write on it'],[false,'Not editable','Locked. Others can only read, copy and print']]));
  const make=async()=>{const me=++now,key=o.notes+' '+o.edit;file=null;go1.disabled=keep.disabled=true;say.textContent='Making the PDF…';try{const b=done[key]||(done[key]=await sendFile(k,{...o}));if(me!==now)return;file=new File([b],name,{type:'application/pdf'});const mb=file.size/1048576,can=canSend(file),big=mb>49;
      go1.hidden=!can||big;go1.disabled=keep.disabled=false;keep.classList.toggle('main',go1.hidden);say.textContent='Ready, '+(mb<.1?'less than 0.1':mb.toFixed(1))+' MB.'+(big?' It is too large to send from here. Save it, then attach it.':can?'':' This browser cannot open the list of apps. Save it, then attach it.')}
    catch(e){if(me!==now)return;console.warn(e);say.textContent=e?.say||'The PDF could not be made. Check the connection and try again.'}};
  // Some tablets never open the list and say nothing, or call it "closed by the person" at once. So the window watches whether the page really went to the back
  go1.onclick=async()=>{if(!file)return;const t0=Date.now(),me=now,f=tries%2?new File([file],plainName(name),{type:'application/pdf'}):file;let away=false,done=false;const left=()=>away=true;addEventListener('blur',left);document.addEventListener('visibilitychange',left);
    const fail=why=>{if(done||me!==now)return;console.warn('share',why);tries++;keep.classList.add('main');say.textContent=why==='InvalidStateError'?'The browser is still busy with the last try. Save the PDF and attach it in your mail or chat app, or reload the page and press Send again.':'The list of apps did not open on this device ('+why+'). Press “Save on this device”, then attach the PDF in your mail or chat app. Or press Send once more: it then tries another way.'},
      t=setTimeout(()=>{if(!away)fail('no answer')},3000);say.textContent='Opening the list of apps…';
    try{await navigator.share({files:[f]});done=true;if(me===now)$('#dlg').close()}
    catch(e){if(e.name==='AbortError'&&(away||Date.now()-t0>1500)){done=true;if(me===now)say.textContent='Ready.'}else fail(e.name)}
    finally{clearTimeout(t);removeEventListener('blur',left);document.removeEventListener('visibilitychange',left)}};
  keep.onclick=async()=>{if(file&&await save(name,file)){$('#dlg').close();toast('PDF saved')}};
  draw();dialog({title:'Send as PDF',text:name.replace(/\.pdf$/,''),ok:'',node:h('div',{class:'sendbox'},sets,say,h('div',{class:'bar left'},go1,keep))}).then(()=>{now++;file=null});make()}
$('#sendbtn').onclick=()=>sendPdf(openKey());
