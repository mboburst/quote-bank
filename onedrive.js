'use strict';
// Backup into a folder that the person chose, on the laptop. When it lies in their OneDrive, the OneDrive app uploads it.
// No sign-in and no Microsoft service is needed here, so a university account works as well. The choice belongs to this device.
const OD={get v(){try{return JSON.parse(localStorage.getItem('qb-od'))||{}}catch{return{}}},set(p){localStorage.setItem('qb-od',JSON.stringify({...OD.v,...p}))}};
const odCan=()=>NET&&!!window.showDirectoryPicker;
let odBusy=false,odAsked=false,odSay='';
async function odPick(){let d;try{d=await showDirectoryPicker({id:'quotebank',mode:'readwrite'})}catch(e){if(e.name!=='AbortError')toast('This folder cannot be used. Make a new folder inside OneDrive and choose that one.');return}await local('put','_od',d);if(!await local('get','_od'))return toast('This browser did not keep the folder. Try again.');OD.set({name:d.name,every:OD.v.every||1,sigs:{},at:''});drawOd();odRun(true)}
const odWrite=async(dir,name,data)=>{const w=await(await dir.getFileHandle(name,{create:true})).createWritable();try{await w.write(data);await w.close()}catch(e){await w.abort?.().catch(()=>{});throw e}};
const odFiles=async dir=>{const l=[];for await(const[n,e]of dir.entries())if(e.kind==='file')l.push(n);return l},refIn=n=>/\[([^\]]+)\]\.pdf$/.exec(n)?.[1];
let stampLibs;const stampReady=()=>stampLibs||(stampLibs=(async()=>{await Promise.all([lib('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'),lib('https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js')]);const r=await fetch('fonts/text.ttf');if(!r.ok)throw Error('font');return r.arrayBuffer()})().catch(e=>{stampLibs=null;throw e}));
const markedPdf=async(d,blob)=>{const font=await stampReady();return stampPdf(PDFLib,window.fontkit,await blob.arrayBuffer(),d,font,catName)};
async function odRun(byHand){if(odBusy)return;if(!allReady())return byHand&&toast('Still loading your data. Try again in a moment.');const dir=await local('get','_od');if(!dir)return;
  const say=t=>{odSay=t;const l=document.getElementById('odline');if(l)l.textContent=t};odBusy=true;
  try{if(await dir.queryPermission({mode:'readwrite'})!=='granted'){if(!byHand){if(!odAsked){odAsked=true;toast('The backup to '+OD.v.name+' needs your permission.','Allow',()=>odRun(true))}return}if(await dir.requestPermission({mode:'readwrite'})!=='granted')return toast('Without permission this page cannot save into the folder.')}
    say('Saving...');await citedAll();await odWrite(dir,'quote-bank-backup-'+today()+'.json',backupText());
    // the newest twelve copies stay. Nothing else in the folder is touched
    for(const n of(await odFiles(dir)).filter(n=>/^quote-bank-backup-\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse().slice(12))await dir.removeEntry(n);
    let n=0,bad=0;if(OD.v.pdf!==false){const all=[...S.reading].filter(([id,r])=>r.name&&S.refs.has(id)),clean=await dir.getDirectoryHandle('PDFs',{create:true}),noted=await dir.getDirectoryHandle('PDFs with my notes',{create:true}),have=new Set((await odFiles(clean)).map(refIn)),old=await odFiles(noted),sigs={...OD.v.sigs};let i=0;
      for(const[id,r]of all){i++;const d=marksOf(id,c=>[...S[c]]),sig=marksSig(d),need=sig&&(sigs[id]!==sig||!old.some(x=>refIn(x)===id));if(have.has(id)&&!need)continue;say('Copying PDFs, '+i+' of '+all.length+'...');const f=await pdfBlob(id,r);if(!f){bad++;continue}
        if(!have.has(id)){await odWrite(clean,pdfName(id),f);n++}
        if(need)try{const b=await markedPdf(d,f);if(b){await odWrite(noted,pdfName(id),new Blob([b],{type:'application/pdf'}));for(const x of old)if(refIn(x)===id&&x!==pdfName(id))await noted.removeEntry(x);sigs[id]=sig;OD.set({sigs});n++}}catch(e){if(e.name==='NotAllowedError'||e.name==='QuotaExceededError')throw e;console.warn(e);bad++}}}
    const t=new Date().toISOString();OD.set({at:t});setting({backup:t});say('');toast('Saved to '+OD.v.name+(n?', with '+n+(n===1?' PDF':' PDFs'):'')+(bad?'. '+bad+(bad===1?' PDF':' PDFs')+' could not be copied completely':''))}
  catch(e){console.warn(e);say('');toast(e.name==='NotFoundError'?'The backup folder is gone. Choose it again in Settings.':e.name==='QuotaExceededError'?'There is no room left on this device.':'The backup to '+OD.v.name+' did not work. Try again later.')}
  finally{odBusy=false;odSay='';drawOd();remindBar()}}
function autoOd(){const o=OD.v;if(!odCan()||!o.name||!o.every||odBusy||!allReady()||!S.passages.size&&!S.reading.size||o.at&&Date.now()-new Date(o.at)<o.every*864e5-36e5)return;odRun(false)}
function drawOd(){const box=document.getElementById('odbox');if(!box||!NET)return;const o=OD.v;
  if(!odCan())return fill(box,h('h3',{},'OneDrive'),h('p',{},'Set this up in Chrome or Edge on your laptop. This browser cannot save into a folder by itself. With sync on, the laptop also saves what you did on the tablet.'));
  if(!o.name)return fill(box,h('h3',{},'OneDrive'),h('p',{},'Choose a folder in your OneDrive once. This page then saves your backup there by itself, and OneDrive uploads it. It happens while this page is open on this laptop. With sync on, it holds your work from the tablet too.'),h('ol',{class:'steps'},h('li',{},'In File Explorer, open OneDrive and make a new folder, for example “Quote bank”.'),h('li',{},h('button',{class:'main',onclick:odPick},'Choose the folder')),h('li',{},'Chrome asks if this page may edit the files in it. Allow it, and choose “Allow on every visit” if Chrome offers it.')));
  const line=odSay||(o.at?'Last copy: '+new Date(o.at).toLocaleString(undefined,{dateStyle:'long',timeStyle:'short'})+'.':'No copy yet.');
  fill(box,h('h3',{},'OneDrive'),h('p',{},'Your backup goes into the folder “'+o.name+'” while this page is open on this laptop. The newest twelve copies stay. If the folder is in OneDrive, OneDrive uploads it.'),
    h('div',{class:'bar left'},h('label',{class:'field',style:'margin:0'},'Back up to this folder',h('select',{id:'odevery',onchange(e){OD.set({every:+e.target.value});autoOd()}},[['0','Off'],['1','Every day'],['7','Every week']].map(([v,t])=>h('option',{value:v,selected:v===String(o.every||0)},t)))),h('button',{onclick(){odRun(true)}},'Back up now'),h('button',{class:'quiet',onclick:odPick},'Choose another folder')),
    h('p',{id:'odline',role:'status'},line),h('label',{class:'chk'},h('input',{type:'checkbox',checked:o.pdf!==false,onchange(e){OD.set({pdf:e.target.checked})}}),' Copy my PDFs too. A second copy shows my highlights, comments and handwriting'))}
if(NET)setInterval(()=>{if(!document.hidden)autoOd()},18e5);
