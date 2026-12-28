'use strict';
// Sign in with Google, on the website only. Two things follow from it:
// 1. the connection keys (GitHub, Zotero and so on) wait in a hidden app folder of the person's own Drive, so a new device needs only the sign-in;
// 2. the page itself makes the daily copy in their Drive. It can see only files that it made.
// There is no server. Google hands the page a pass for one hour; it stays in this tab and is never saved for longer.
const GID=''; // the public client id from Google Cloud. Empty: everything here stays hidden
const GSCOPES=['https://www.googleapis.com/auth/drive.appdata','https://www.googleapis.com/auth/drive.file'],CKEYS=['github','repo','zotero','openalex','claude','model','models'];
const GG={get v(){try{return JSON.parse(localStorage.getItem('qb-g'))||{}}catch{return{}}},set(p){localStorage.setItem('qb-g',JSON.stringify({...GG.v,...p}))},
  get token(){try{const t=JSON.parse(sessionStorage.getItem('qb-gt'));return t.exp>Date.now()+6e4?t.t:''}catch{return''}},get can(){return NET&&!!GID},get on(){return GG.can&&!!GG.v.mail}};
const gHome=()=>location.origin+location.pathname.replace(/index\.html$/,'');
/** To Google and back. quiet: without any screen, when the person signed in before. want: what to do after coming back */
function gGo(quiet,want){const s=crypto.randomUUID(),v=GG.v;localStorage.setItem('qb-gs',JSON.stringify({s,quiet:!!quiet,want:want||'',back:location.hash,at:Date.now()}));if(quiet)GG.set({tried:Date.now()});
  location[quiet?'replace':'assign']('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:GID,redirect_uri:gHome(),response_type:'token',scope:GSCOPES.join(' '),state:s,...(quiet?{prompt:'none'}:v.mail?{}:{prompt:'select_account'}),...(v.mail&&{login_hint:v.mail})}))}
// coming back: the answer stands behind the # and leaves the address at once
let gBack=null;
if(NET&&/[#&]state=/.test(location.hash)){const p=new URLSearchParams(location.hash.slice(1));let w=null;try{w=JSON.parse(localStorage.getItem('qb-gs'))}catch{}localStorage.removeItem('qb-gs');history.replaceState(null,'',location.pathname+(w?.back||'#backup'));
  if(w&&p.get('state')===w.s&&Date.now()-w.at<18e5){if(p.get('access_token')){sessionStorage.setItem('qb-gt',JSON.stringify({t:p.get('access_token'),exp:Date.now()+(+p.get('expires_in')||3600)*1000}));gBack={...w,scope:p.get('scope')||''}}else gBack={...w,error:p.get('error')||'unknown'}}}

// ---- Google Drive
async function gApi(path,o={}){const t=GG.token;if(!t)throw Error('Google asks you to sign in again.');let r;try{r=await fetch(/^https:/.test(path)?path:'https://www.googleapis.com/'+path,{...o,headers:{Authorization:'Bearer '+t,...o.headers}})}catch{throw Error(navigator.onLine===false?'There is no internet connection.':'Google did not answer. Try again later.')}
  if(r.ok)return r;if(r.status===401){sessionStorage.removeItem('qb-gt');throw Error('Google asks you to sign in again.')}const why=(await r.json().catch(()=>null))?.error?.errors?.[0]?.reason;
  throw Error(why==='storageQuotaExceeded'?'Your Google Drive is full.':why==='accessNotConfigured'?'The Google Drive API is not switched on in your Google project.':'Google Drive answered with error '+r.status+'.')}
const gList=async(q,space='drive')=>{const l=[];let page='';do{const j=await(await gApi('drive/v3/files?'+new URLSearchParams({q:q+' and trashed=false',spaces:space,pageSize:'1000',orderBy:'createdTime',fields:'nextPageToken,files(id,name,size)',...(page&&{pageToken:page})}))).json();l.push(...j.files||[]);page=j.nextPageToken}while(page);return l};
/** Uploads a new file, or new content for the file with this id. Large files go in Google's two-step way */
async function gUp(meta,blob,id){const path='upload/drive/v3/files'+(id?'/'+id:''),method=id?'PATCH':'POST',type=blob.type||'application/octet-stream';
  if(blob.size>4e6){const r=await gApi(path+'?uploadType=resumable',{method,headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':type},body:JSON.stringify(meta)}),to=r.headers.get('location');if(!to||!/^https:\/\/www\.googleapis\.com\//.test(to))throw Error('Google Drive did not accept the file.');return(await gApi(to,{method:'PUT',body:blob})).json()}
  const cut='qb'+crypto.randomUUID();return(await gApi(path+'?uploadType=multipart',{method,headers:{'Content-Type':'multipart/related; boundary='+cut},body:new Blob(['--'+cut+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+cut+'\r\nContent-Type: '+type+'\r\n\r\n',blob,'\r\n--'+cut+'--'])})).json()}
const FOLDER='application/vnd.google-apps.folder',gBin=id=>gApi('drive/v3/files/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"trashed":true}'});
async function gDir(name,parent){const q="name='"+name+"' and mimeType='"+FOLDER+"'"+(parent?" and '"+parent+"' in parents":''),f=(await gList(q))[0];return f?f.id:(await(await gApi('drive/v3/files',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,mimeType:FOLDER,...(parent&&{parents:[parent]})})})).json()).id}
const inDir=id=>gList("'"+id+"' in parents and mimeType!='"+FOLDER+"'"),isCopy=x=>/^quote-bank-backup-/.test(x.name);
/** The same requests as the script in drive.js answers, done directly */
async function gDo(m){const main=await gDir('Quote bank');if(GG.v.folder!==main)GG.set({folder:main});
  if(m.do==='save'){const old=(await inDir(main)).filter(x=>x.name===m.name);await gUp({name:m.name,parents:[main]},new Blob([m.text],{type:'application/json'}));for(const x of old)await gBin(x.id);
    for(const x of(await inDir(main)).filter(isCopy).sort((a,b)=>a.name<b.name?1:-1).slice(12))await gBin(x.id);return{ok:true}} // the newest twelve copies stay
  if(m.do==='list')return{list:(await inDir(main)).filter(isCopy)};
  if(m.do==='read')return{text:await(await gApi('drive/v3/files/'+encodeURIComponent(m.id)+'?alt=media')).text()};
  const dir=await gDir(m.noted?'PDFs with my notes':'PDFs',main);if(m.do==='pdfs')return{list:(await inDir(dir)).map(x=>x.name)};
  const ref=m.name.slice(m.name.lastIndexOf('[')),old=m.noted?(await inDir(dir)).filter(x=>x.name.endsWith(ref)):[];await gUp({name:m.name,parents:[dir]},new Blob([m.blob],{type:'application/pdf'}));for(const x of old)await gBin(x.id);return{ok:true}}

// ---- the connections of the page, the same on every device
const ckeys=o=>Object.fromEntries(CKEYS.filter(k=>o?.[k]).map(k=>[k,o[k]])),sameKeys=(a,b)=>CKEYS.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
let gTaking=false,gkT;
KEYS.changed=p=>{if(gTaking||!GG.can||!Object.keys(p).some(k=>CKEYS.includes(k)))return;GG.set({kat:Date.now(),kdirty:true});clearTimeout(gkT);if(GG.on&&GG.token)gkT=setTimeout(()=>gKeys().catch(console.warn),1500)};
/** The first time both sides are joined. After that the side that changed last wins. True when something new arrived here */
async function gKeys(){const f=(await gList("name='connection.json'",'appDataFolder'))[0],r=f?await(await gApi('drive/v3/files/'+f.id+'?alt=media')).json().catch(()=>null):null,mine=ckeys(KEYS.all),theirs=ckeys(r?.keys),at=GG.v.kat||0,newer=at>(r?.at||0);
  const next=!r?mine:GG.v.joined?newer?mine:theirs:newer?{...theirs,...mine}:{...mine,...theirs},got=!sameKeys(next,mine);let when=r?.at||0;
  if(got){gTaking=true;KEYS.set(Object.fromEntries(CKEYS.map(k=>[k,next[k]||''])));gTaking=false}
  if(!r||!sameKeys(next,theirs)){when=Date.now();await gUp(f?{}:{name:'connection.json',parents:['appDataFolder']},new Blob([JSON.stringify({at:when,keys:next})],{type:'application/json'}),f?.id)}
  GG.set({joined:true,kdirty:false,kat:when});return got}

/** Runs once, when the page has read its data */
async function gStart(){if(!GG.can)return;const b=gBack;gBack=null;if(!b){if(GG.on&&GG.token&&GG.v.kdirty)gKeys().catch(console.warn);return}
  if(b.error){if(b.quiet){GG.set({need:true});drawGoogle();return toast('Google asks you to sign in again. Then the daily copy goes on by itself.','Sign in',()=>gGo(false,b.want))}return toast(b.error==='access_denied'?'You did not allow it, so nothing was connected.':'The Google sign-in did not work ('+b.error+').')}
  if(!GSCOPES.every(x=>b.scope.split(' ').includes(x))){sessionStorage.removeItem('qb-gt');return toast('Please leave both boxes ticked on the Google page. Without them the page cannot use your Drive.','Try again',()=>gGo(false,b.want))}
  try{const mail=(await(await gApi('drive/v3/about?fields=user(emailAddress)')).json()).user.emailAddress,was=GG.v.mail;GG.set({mail,need:false,...(was!==mail&&{joined:false,folder:''})});drawGoogle();if(!b.quiet)toast('Signed in. Looking for your papers and passages...');
    const got=await gKeys();
    // the synced settings must be here before this device writes its own, or it would replace them with empty ones
    if(HOST.sync.on()&&(got||was!==mail)){await HOST.sync.now(true);await wait(400)}
    if(!S.settings.driveown)setting({driveown:new Date().toISOString(),drive:S.settings.drive??1});if(got)drawAI();if(vis('backup'))drawBackup();remindBar();
    if(!b.quiet)toast(got&&HOST.sync.on()?'Signed in. Your papers and passages are here.':'Signed in as '+mail+'.');
    if(b.want==='restore')return gRestore();if(b.want==='save')return driveBackup();autoTried=false;autoDrive()}
  catch(e){console.warn(e);drawGoogle();toast(e.message||'The Google sign-in did not work. Try again.')}}
// Google's pass lasts an hour. When a copy is due and the page has just been opened, it fetches a new one without a screen, which takes about a second
let gTouched=false;
{const seen=()=>gTouched=true;for(const x of['pointerdown','keydown'])addEventListener(x,seen,{capture:true,once:true});const v=GG.v;
  if(GG.on&&!gBack&&!GG.token&&!v.need&&navigator.onLine&&(v.next&&Date.now()>v.next||v.kdirty)&&Date.now()-(v.tried||0)>36e5)fetch('https://www.googleapis.com/generate_204',{mode:'no-cors',cache:'no-store',signal:AbortSignal.timeout(2500)}).then(()=>{if(!gTouched&&!document.hidden)gGo(true)}).catch(()=>{})}
/** A page that has been open for long, or in use at once: one line with a button, at most twice a day */
function gDue(){if(GG.v.need||Date.now()-(GG.v.asked||0)<432e5)return;GG.set({asked:Date.now()});toast('Today\u2019s copy to Google Drive is waiting.','Copy now',()=>gGo(true,'save'))}
const gNext=()=>{if(GG.on&&allReady()){const s=S.settings,d=+s.drive||0;GG.set({next:d?s.driveAt?new Date(s.driveAt).getTime()+d*864e5:1:0});if(!s.driveown&&HOST.sync.state.at)setting({driveown:new Date().toISOString()})}};

// ---- on the page
async function gOut(){const r=await dialog({title:'Sign out of Google',text:'Your papers, passages and connections stay in this browser. Only the daily copy from this device stops.',ok:'Sign out'});if(!r)return;localStorage.removeItem('qb-g');sessionStorage.removeItem('qb-gt');setting({driveown:''});drawBackup()}
function drawGoogle(){const box=document.getElementById('gacct');if(!box||!GG.can)return;const v=GG.v,go1=t=>h('button',{class:'main',onclick(){gGo()}},t);
  if(!GG.on)return fill(box,h('h2',{},'Your account'),h('p',{},'Sign in with the same Google account on each device. Your papers, passages and connections then come by themselves, and a copy goes to your own Google Drive.'),h('div',{class:'bar left'},go1('Sign in with Google')));
  fill(box,h('h2',{},'Your account'),h('p',{},'Signed in as '+v.mail+'. '+(v.need?'Google asks you to sign in again.':!HOST.sync.on()?'One step is left: connect your GitHub repository under “Sync” below. After that a new device needs only this sign-in.':'On a new laptop or tablet, open this page and sign in. Everything comes by itself.')),
    h('div',{class:'bar left'},v.need&&go1('Sign in again'),h('button',{class:'quiet',onclick:gOut},'Sign out')),h('p',{class:'hint'},'Your connection keys are kept in a hidden part of your own Google Drive that only this page can open.'))}
/** An empty browser: the first thing it offers is the sign-in */
function gWelcome(b){if(!GG.can||GG.on||HOST.sync.on()||!allReady()||S.passages.size||S.refs.size||S.reading.size||S.words.size)return false;fill(b,h('span',{},'New on this device? Sign in, and your papers and passages come by themselves.'),h('button',{class:'main',onclick(){gGo()}},'Sign in with Google'));b.hidden=false;return true}
