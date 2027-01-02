'use strict';
// Navigation, live data and start-up
const DRAW={passages:()=>drawPassages(),reader:()=>{drawReaderBar();drawHL();drawShelf()},search:()=>drawFind(),writing:()=>QB.desk?.draw(),categories:()=>drawSched(),words:()=>drawWords(),library:()=>drawLibrary(),stats:()=>drawStats(),backup:()=>drawBackup()};
let paintT;
function paint(){cancelAnimationFrame(paintT);paintT=requestAnimationFrame(()=>{DRAW[S.view]();if(S.split)DRAW[S.split]();drawCats();if(!$('#cap-refq',cap))drawRef()})}

// ---- one or two sections on screen. The part you touched last is the one the menu changes
const vis=v=>S.view===v||S.split===v,main=$('main');
let active='a';
for(const x of['pointerdown','focusin'])main.addEventListener(x,e=>{const b=e.target.closest('.pbar')?.dataset.p,v=e.target.closest('.view')?.id.slice(2);if(b||v)active=b||(v===S.split?'b':'a')},true);
function layoutViews(){const two=!!S.split;main.classList.toggle('split',two);document.body.classList.toggle('two-up',two);
  for(const k in DRAW){const e=$('#v-'+k);e.hidden=!vis(k);e.classList.toggle('pa',two&&S.view===k);e.classList.toggle('pb',two&&S.split===k)}
  for(const p of['a','b']){const bar=$('#pbar-'+p),cur=p==='a'?S.view:S.split;bar.hidden=!two;if(two)fill(bar,h('select',{'aria-label':p==='a'?'First part':'Second part',onchange(e){active=p;nav(e.target.value)}},VIEWS.map(([v,t])=>h('option',{value:v,selected:v===cur},t))),h('button',{class:'quiet','aria-label':'Close this part',onclick(){S.view=p==='a'?S.split:S.view;S.split='';active='a';keepSplit();showView(S.view)}},'Close'))}
  $('#pdiv').hidden=!two;$('#splitbtn').setAttribute('aria-pressed',two);
  $$('#nav a').forEach(a=>vis(a.hash.slice(1))?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(vis('passages'))$('#cap-home').append(cap);else $('#cap-reader').append(cap);if(!vis('reader'))hideSel()}
function showView(v){
  if(S.split&&vis(v)){active=v===S.split?'b':'a'}else if(S.split&&active==='b')S.split=v;else S.view=v;
  layoutViews();keepSplit();{const a=$('#nav [aria-current]'),n=$('#nav');if(a&&(a.offsetLeft<n.scrollLeft||a.offsetLeft+a.offsetWidth>n.scrollLeft+n.clientWidth))n.scrollLeft=a.offsetLeft-20}paint()}
// the menu: change this part. Choosing what the other part shows swaps the two
function nav(v){if(S.split&&vis(v)){if((active==='a'?S.view:S.split)!==v)[S.view,S.split]=[S.split,S.view];layoutViews();keepSplit();paint()}else showView(v);if(location.hash!=='#'+v)history.replaceState(null,'','#'+v);hot()}
// a link from one section to another opens beside it when the screen is split
function go(v){if(location.hash!=='#'+v)history.replaceState(null,'','#'+v);if(!vis(v)){if(S.split)active=active==='a'?'b':'a';showView(v)}else paint();hot()}
const keepSplit=()=>{try{localStorage.setItem('qb-split',JSON.stringify({on:!!S.split,b:S.split||undefined}))}catch{}};
function toggleSplit(){if(S.split){S.split='';active='a'}else{S.split=S.view==='reader'?'writing':'reader';active='a'}layoutViews();keepSplit();paint();hot()}
$('#splitbtn').onclick=toggleSplit;
$('#nav').addEventListener('click',e=>{const a=e.target.closest('a');if(a){e.preventDefault();nav(a.hash.slice(1))}});
const route=()=>{const v=location.hash.slice(1);showView(DRAW[v]?v:'passages');hot()};
addEventListener('hashchange',route);
{const d=$('#pdiv'),set=x=>{main.style.setProperty('--cut',x+'%');d.setAttribute('aria-valuenow',Math.round(x))},keep=()=>{try{localStorage.setItem('qb-cut',d.getAttribute('aria-valuenow'))}catch{}};try{set(Math.min(75,Math.max(25,+localStorage.getItem('qb-cut')||50)))}catch{set(50)}
  d.onpointerdown=e=>{d.setPointerCapture(e.pointerId);d.onpointermove=m=>{const b=main.getBoundingClientRect(),tall=main.classList.contains('tall');set(Math.min(75,Math.max(25,tall?(m.clientY-b.top)/b.height*100:(m.clientX-b.left)/b.width*100)))}};d.onpointerup=d.onpointercancel=()=>{d.onpointermove=null;keep()};
  d.onkeydown=e=>{const k={ArrowLeft:-5,ArrowUp:-5,ArrowRight:5,ArrowDown:5}[e.key];if(k){e.preventDefault();set(Math.min(75,Math.max(25,+d.getAttribute('aria-valuenow')+k)));keep()}}}
// each section adapts to its own width, so half a screen looks like a small screen
const sizes=new ResizeObserver(es=>{for(const x of es){const w=x.contentRect.width;if(!w)continue;if(x.target===main){main.classList.toggle('tall',w<x.contentRect.height||w<760);continue}for(const n of[1080,900,640])x.target.classList.toggle('w'+n,w<=n)}});
sizes.observe(main);$$('.view').forEach(v=>sizes.observe(v));

// ---- cream colour for the whole page, on or off
const cream=on=>{document.documentElement.classList.toggle('cream',on);$('#cream').setAttribute('aria-pressed',on)};
{let on=true;try{on=localStorage.getItem('qb-cream')!=='0'}catch{}cream(on)}
$('#cream').onclick=()=>{const on=$('#cream').getAttribute('aria-pressed')!=='true';cream(on);if($('#rmode').value!=='night'||on){$('#rmode').value=on?'sepia':'paper';$('#rmode').onchange({target:$('#rmode')})}try{localStorage.setItem('qb-cream',on?'1':'0')}catch{}};
QB.vis=vis;QB.go=go;
// unsaved work comes back after the page updates itself
function hot(){window.claude?.hot?.snapshot?.(()=>({D:{...D},view:S.view,split:S.split,filter:S.filter}))}
function boot(d){
  if(d?.D)D={...blank(),...d.D};
  if(d?.filter)S.filter=d.filter;
  try{const x=JSON.parse(localStorage.getItem('qb-split')||'{}');S.split=d?d.split||'':x.on&&DRAW[x.b]?x.b:''}catch{}
  if(d?.view&&!location.hash)history.replaceState(null,'','#'+d.view);
  {const v=location.hash.slice(1);S.view=DRAW[v]?v:'passages';if(S.split===S.view)S.split=S.view==='reader'?'writing':'reader'}layoutViews();paint();hot();showDraft();
}

let qT;
$('#q').oninput=()=>{clearTimeout(qT);qT=setTimeout(()=>{shown=60;drawPassages()},150)};
$('#fref').onchange=$('#fst').onchange=$('#fused').onchange=$('#fkind').onchange=$('#fsort').onchange=()=>{shown=60;drawPassages()};
$('#fcat').onchange=e=>{S.filter=e.target.value;shown=60;paint();hot()};
$('#xlsx').onclick=askXlsx;
$('#copyall').onclick=()=>copy(found().map(([,p])=>quoteLine(p)).join('\n\n'),'Passages');
$('#gaps').onclick=()=>{gapsOnly=!gapsOnly;drawSched()};
$('#addtop').onclick=()=>newCat('');
$('#sq').oninput=e=>{schedQ=e.target.value;drawSched()};
$('#wform').onsubmit=e=>{e.preventDefault();const w=$('#wq').value;if(!w.trim())return;$('#wq').value='';lookup($('#wcard'),w,'',{})};
$('#wsrc').onchange=e=>{wsrc=e.target.value;drawWords()};
$('#lq').oninput=()=>{clearTimeout(qT);qT=setTimeout(()=>{lshown=60;drawLibrary()},150)};
// on the website the saved key does the import; inside Claude only a file can
$('#zget').onclick=async e=>{const b=e.currentTarget;if(!KEYS.all.zotero)return toast('Connect Zotero first, then come back.','Connect',()=>{go('backup');$('#conn').scrollIntoView()});if(!S.ready.library||!S.ready.meta)return toast('Still loading your library. Try again in a moment.');b.disabled=true;b.textContent='Reading Zotero...';try{await zotPull()}finally{b.disabled=false;b.textContent='Import from Zotero'}};
if(NET)$('#zfile').classList.add('quiet');else{$('#zget').hidden=true;$('#zfile').classList.add('main');$('#zfile span').textContent='Import from Zotero'}
$('#zot').onchange=e=>{importFile(e.target.files[0]);e.target.value=''};
$('#addref').onclick=()=>editRef();
$('#bk').onclick=backup;
$('#rs').onchange=e=>{restore(e.target.files[0]);e.target.value=''};
$('#remind').onchange=e=>{setting({remind:+e.target.value});remindBar()};
// a page that stays open for days also makes its backup, when you come back to it
if(NET)document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!driveBusy){autoTried=false;autoDrive()}});
$('#drivenow').onclick=()=>driveBackup();
$('#drive').onchange=e=>{setting({drive:+e.target.value});if(cloudOf()){drawDrive();return toast(+e.target.value?'Saved. The next copy follows this choice.':'Saved. No more copies go to Drive.')}if(+e.target.value){autoTried=true;driveBackup()}};
$('#me').onsubmit=e=>{e.preventDefault();setting({me:{name:$('#me-name').value.trim(),uni:$('#me-uni').value.trim(),topic:$('#me-topic').value.trim()}});toast('Details saved')};

// which stored data each section shows, so writing with the pen does not redraw the rest
const TREE=['categories','base'],USES={passages:['passages','library','marks','ink','reading','meta','drafts',...TREE],reader:['passages','library','marks','ink','reading','words','notes','meta',...TREE],search:['library','meta','reading'],categories:['passages',...TREE],words:['words','meta'],library:['library','passages','reading','meta'],stats:['stats','reading','library','passages','words','marks','ink','wlog','drafts']};
let loaded=false;
// the PDF engine loads in a quiet moment, so the first paper opens at once
const warm=()=>{if(S.reading.size)(window.requestIdleCallback||(f=>setTimeout(f,1500)))(()=>lib(PDFJS+'pdf.min.js').catch(()=>{}))};
function problem(t){const b=$('#banner');b.dataset.k=t?'err':'';if(t)fill(b,t);b.hidden=!t;if(!t)remindBar()}
let slow;
function listen(){
  slow=setTimeout(()=>problem('Your data cannot be reached yet. It will appear when the connection is back.'),12000);
  const ok=(k,snap)=>{if(!snap.metadata.fromCache)S.ready[k]=true;if(allReady()&&slow){clearTimeout(slow);slow=null;problem('')}autoDrive();if(!loaded||[S.view,S.split].some(v=>(USES[v]||[k]).includes(k)))paint();if(!loaded&&allReady()){loaded=true;warm();gStart();remindBar();setTimeout(warmOwn,1500)}};
  const err=e=>{clearTimeout(slow);console.error(e);problem('The connection to your data was lost. Reload the page to continue.')};
  // the ready-made tree is one document; your own changes are small documents that win over it
  let baseV=0;const own=()=>{S.cats=new Map([...S.base,...S.catDocs].filter(([,c])=>c.name&&!c.gone))};
  db.doc('meta/categories').onSnapshot(s=>{S.base=new Map(Object.entries(s.data()?.items||{}).map(([k,name])=>[k,{name}]));S.wide=new Set(s.data()?.w||[]);own();ok('base',s);baseV=s.data()?.v||1;addFields(baseV)},err);
  db.collection('categories').onSnapshot(s=>{S.catDocs=new Map(s.docs.map(d=>[d.id,d.data()]));own();ok('categories',s);if(baseV)addFields(baseV)},err);
  const cols={passages:'passages',words:'words',reading:'reading',ink:'ink',marks:'marks',drafts:'drafts',fixes:'fixes',wlog:'wlog',stats:'stats',notes:'notes'};
  for(const[c,k]of Object.entries(cols))db.collection(c).onSnapshot(s=>{S[k]=new Map(s.docs.map(d=>[d.id,d.data()]));if(dirty[k])overlay(k);ok(c,s)},err);
  db.collection('library').onSnapshot(s=>{
    S.refs=new Map;S.chunks=new Map;S.chunkOf=new Map;
    for(const d of s.docs){const it=d.data().items||{};S.chunks.set(d.id,Object.keys(it).length);for(const[k,r]of Object.entries(it)){S.refs.set(k,r);S.chunkOf.set(k,d.id)}}
    ok('library',s);zotAuto()},err);
  db.doc('meta/settings').onSnapshot(s=>{S.settings={...(s.data()||{})};ok('meta',s);drawTools();zotAuto()},err);
}

(async()=>{
  if('serviceWorker'in navigator&&HOST)navigator.serviceWorker.register('sw.js').catch(()=>{});
  const hotApi=window.claude?.hot;
  if(hotApi?.ready)hotApi.ready(boot);else boot(hotApi?.data);
  const use=n=>HOST?HOST.use(n):window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
  use('sample').then(x=>{ask=x;drawAI()});
  use('downloads').then(x=>saver=x);
  use('assets').then(x=>files=x);
  use('mcp').then(x=>{mcp=x;autoDrive()});
  db=await use('db');
  if(!db){document.body.classList.remove('locked');return problem('Your saved data is not available in this view. Open the page on claude.ai while signed in.')}
  await gate();
  listen();
})();
