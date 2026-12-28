'use strict';
// Backup to the person's own Google Drive from the website. A small script in their own Google account receives the files,
// so there is no sign-in that runs out and no other service in between. The page and the script share a random key.
const GSCRIPT=`// Quote bank backup. It works only in your own Google Drive.
const KEY = '%KEY%';

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const m = JSON.parse(e.postData.contents);
    if (m.key !== KEY) return out({ error: 'key' });
    lock.waitLock(25000);
    const f = folder(DriveApp.getRootFolder(), 'Quote bank backups');
    if (m.do === 'hello') return out({ ok: true });
    if (m.do === 'save') {
      const old = files(f).filter(x => x.getName() === m.name);
      f.createFile(Utilities.newBlob(m.text, 'application/json', m.name));
      old.forEach(x => x.setTrashed(true));
      // the newest twelve copies stay
      files(f).filter(x => /^quote-bank-backup-/.test(x.getName())).sort((a, b) => a.getName() < b.getName() ? 1 : -1).slice(12).forEach(x => x.setTrashed(true));
      return out({ ok: true });
    }
    if (m.do === 'list') return out({ ok: true, list: files(f).filter(x => /^quote-bank-backup-/.test(x.getName())).map(x => ({ id: x.getId(), name: x.getName(), size: x.getSize() })) });
    if (m.do === 'read') return out({ ok: true, text: files(f).find(x => x.getId() === m.id).getBlob().getDataAsString('UTF-8') });
    const p = folder(f, m.noted ? 'PDFs with my notes' : 'PDFs');
    if (m.do === 'pdfs') return out({ ok: true, list: files(p).map(x => x.getName()) });
    if (m.do === 'pdf') {
      // a newer copy with notes replaces the one before it
      const ref = m.name.slice(m.name.lastIndexOf('[')), old = m.noted ? files(p).filter(x => x.getName().endsWith(ref)) : [];
      p.createFile(Utilities.newBlob(Utilities.base64Decode(m.data), 'application/pdf', m.name));
      old.forEach(x => x.setTrashed(true));
      return out({ ok: true });
    }
    return out({ error: 'unknown' });
  } catch (x) { return out({ error: String(x && x.message || x) }); } finally { lock.releaseLock(); }
}
function doGet() { return ContentService.createTextOutput('Quote bank backup is ready.'); }
function folder(parent, name) { const l = parent.getFoldersByName(name); while (l.hasNext()) { const x = l.next(); if (!x.isTrashed()) return x; } return parent.createFolder(name); }
function files(f) { const l = f.getFiles(), o = []; while (l.hasNext()) { const x = l.next(); if (!x.isTrashed()) o.push(x); } return o; }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
`;
const GURL=/^https:\/\/script\.google\.com\/(a\/)?macros\/[\w./-]*s\/[\w-]+\/exec$/,gOn=()=>GG.on||NET&&!!(KEYS.all.gurl&&KEYS.all.gkey);
const gKey=()=>KEYS.all.gnew||KEYS.all.gkey||(k=>{KEYS.set({gnew:k});return k})([...crypto.getRandomValues(new Uint8Array(20))].map(x=>x.toString(16).padStart(2,'0')).join(''));
const gCall=m=>GG.on?gDo(m):gScript(m);
async function gScript({blob,...m},c=KEYS.all){let r,j;if(blob)m.data=await b64(blob);try{r=await fetch(c.gurl,{method:'POST',body:JSON.stringify({...m,key:c.gkey}),referrerPolicy:'no-referrer'})}catch{throw Error(navigator.onLine===false?'There is no internet connection.':'Google did not answer. Check that “Who has access” is set to “Anyone” in the deployment.')}
  try{j=JSON.parse(await r.text())}catch{throw Error('Google answered with a page and not with the script. Check that “Who has access” is set to “Anyone”, and that you allowed the script to use your Drive.')}
  if(j.error==='key')throw Error('The code in Google is not the one from this page. Copy the code again, paste it over the old one, and deploy a new version.');if(j.error)throw Error('Google Drive: '+String(j.error).slice(0,200));return j}
const b64=b=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(r.error);r.readAsDataURL(b)});
const pdfName=id=>{const c=S.refs.get(id);return(cite(c)+' '+(c.title||'').slice(0,90)).replace(/[\\/:*?"<>|[\]\n]+/g,' ').replace(/\s+/g,' ').trim()+' ['+id+'].pdf'},pdfBlob=async(id,r)=>await local('get',id)||(r.asset&&HOST?await HOST.file(r.asset).catch(()=>null):null);
/** The backup file every time, and each PDF once. */
async function gBackup(auto){const say=t=>{$('#driveline').textContent=t};say('Saving to Google Drive...');await citedAll();await gCall({do:'save',name:'quote-bank-backup-'+today()+'.json',text:backupText()});const t=new Date().toISOString();setting({driveAt:t,backup:t});gNext();let n=0,big=0;const most=GG.on?4e8:34e6;
  if(S.settings.drivepdf!==false){const all=[...S.reading].filter(([id,r])=>r.name&&S.refs.has(id));if(all.length){const have=new Set((await gCall({do:'pdfs'})).list.map(x=>/\[([^\]]+)\]\.pdf$/.exec(x)?.[1])),l=all.filter(([id])=>!have.has(id)).slice(0,auto?15:1e4);
    for(const[id,r]of l){say('Copying PDFs to Google Drive, '+(n+big+1)+' of '+l.length+'...');const f=await pdfBlob(id,r);if(!f)continue;if(f.size>most){big++;continue}
      await gCall({do:'pdf',name:pdfName(id),blob:f});n++}
    // the copies that show highlights, comments and handwriting: only where something changed
    const sigs={...S.settings.gsigs};let done=0;for(const[id,r]of all){const d=marksOf(id,c=>[...S[c]]),sig=marksSig(d);if(!sig||sigs[id]===sig)continue;if(auto&&done>=5)break;say('Copying PDFs with your notes to Google Drive...');const f=await pdfBlob(id,r);if(!f)continue;
      let m=null;try{m=await markedPdf(d,f)}catch(e){console.warn(e)}if(!m)continue;const o=new Blob([m],{type:'application/pdf'});if(o.size>most){big++;continue}await gCall({do:'pdf',noted:true,name:pdfName(id),blob:o});sigs[id]=sig;setting({gsigs:{...sigs}});done++;n++}}}
  return'Backed up to Google Drive'+(n?', with '+n+(n===1?' new PDF':' new PDFs'):'')+(big?'. '+big+(big===1?' PDF is':' PDFs are')+' too large for this way':'')}
async function gConnect(v){const[u,k]=v.trim().split('#');if(!GURL.test(u))throw Error('Paste the web app address. It starts with https://script.google.com/macros/ and ends with /exec.');const c={gurl:u,gkey:k||gKey()};await gScript({do:'hello'},c);KEYS.set({...c,gnew:''});ownWay=false;setting({drive:+S.settings.drive||1,driveown:new Date().toISOString()});drawDrive();driveBackup()}
async function gRestore(){const l=(await gCall({do:'list'})).list.sort((a,b)=>a.name<b.name?1:-1);if(!l.length)throw Error('There is no backup in your Drive yet.');const v=await dialog({title:'Restore from Google Drive',text:'It adds back what is missing here. Nothing you have now is changed.',fields:[{id:'f',label:'Backup of',options:l.map(x=>[x.id,x.name.replace(/^quote-bank-backup-|\.json$/g,'')+' ('+Math.max(.1,x.size/1e6).toFixed(1)+' MB)'])}],ok:'Open'});if(!v?.f)return;toast('Reading the backup...');const j=await gCall({do:'read',id:v.f});await restore(new File([j.text],'backup.json'))}
// The other way: a daily job outside the page copies the synced data to the person's Drive. It leaves a note, drive.json, in the data repository and follows the choice made here
// It stops as soon as the page does the copy itself (driveown)
let ownWay=false;
const cloudOf=()=>NET&&HOST.sync.on()&&!gOn()&&!S.settings.driveown&&!ownWay&&HOST.sync.state.cloud||null;
function drawCloud(c){const s=S.settings,d=s.drive??1;$('#drivectl').hidden=false;$('#drivenow').hidden=true;$('#drive').value=String(d);$('#drivetext').textContent='Claude copies your synced data to your own Google Drive in the evening. The page does not have to be open. The newest twelve copies stay.';const moving=s.driveacct&&s.driveacct!==c.acct;
  $('#driveline').textContent=c.at?'Last copy in Drive: '+new Date(c.at).toLocaleString(undefined,{dateStyle:'long',timeStyle:'short'})+'. If nothing changed, no new copy is made.':'';if(moving)$('#driveline').textContent+=' The next copy starts in the new Google account.';if(c.problem)$('#driveline').textContent+=' Last problem: '+c.problem;
  fill($('#gbox'),h('label',{class:'chk'},h('input',{type:'checkbox',disabled:!d,checked:s.drivepdf!==false,onchange(e){setting({drivepdf:e.target.checked})}}),' Copy my PDFs too. A second copy shows my highlights, comments and handwriting'),h('div',{class:'bar left'},c.folder&&ext(c.folder,'Open the folder in Drive'),h('button',{class:'quiet',onclick:otherGoogle},'Use another Google account'),h('button',{class:'quiet',onclick(){if(GG.can)return gGo();ownWay=true;drawDrive();$('#gbox details').open=true}},'Do it without Claude')))}
async function otherGoogle(){const r=await dialog({title:'Use another Google account',node:h('ol',{class:'steps'},h('li',{},'Open ',ext('https://claude.ai/customize/connectors','your Claude connectors'),' and choose Google Drive.'),h('li',{},'Disconnect it, then connect it again. Google asks which account: choose the new one.'),h('li',{},'Come back and press the button below.'),h('li',{},'The next evening copy makes new folders in the new account and puts everything there, with all PDFs. The old copies stay in the old account.')),text:'Claude then uses the new account for everything you do with Google Drive, not only for this backup.',ok:'I changed the account'});if(r){setting({driveacct:new Date().toISOString()});drawDrive();toast('Saved. The next copy goes to the new account.')}}
function drawDrive(){if(!NET)return;drawOd();const cloud=cloudOf();if(cloud)return drawCloud(cloud);$('#drivenow').hidden=false;const on=gOn(),box=$('#gbox');$('#drivectl').hidden=!on;$('#drivetext').textContent=on?'A dated copy goes to the folder “Quote bank backups” in your own Google Drive when you open the page and the chosen time has passed. The newest twelve copies stay.':'Your backup can go to your own Google Drive by itself. You set it up once, in about five minutes, best on the laptop. A small script in your own Google account receives the file; nobody else is in between, not even Claude.';
  if(box.contains(document.activeElement)&&document.activeElement.matches('input:not([type=checkbox])'))return;
  const run=async(b,f)=>{b.disabled=true;try{await f()}catch(e){toast(e.message||'Google Drive did not answer.')}b.disabled=false};
  if(GG.on){$('#drivetext').textContent='A dated copy goes to the folder “Quote bank” in your own Google Drive when you open the page and the chosen time has passed. The newest twelve copies stay.';
    return fill(box,h('label',{class:'chk'},h('input',{type:'checkbox',checked:S.settings.drivepdf!==false,onchange(e){setting({drivepdf:e.target.checked})}}),' Copy my PDFs too. A second copy shows my highlights, comments and handwriting'),h('div',{class:'bar left'},h('button',{onclick(e){if(!GG.token)return gGo(true,'restore');run(e.currentTarget,gRestore)}},'Restore from Drive'),GG.v.folder&&ext('https://drive.google.com/drive/folders/'+GG.v.folder,'Open the folder in Drive')))}
  if(GG.can&&!on){$('#drivetext').textContent='Your backup can go to your own Google Drive by itself. Sign in with Google at the top of this page.';return fill(box)}
  if(on)return fill(box,h('label',{class:'chk'},h('input',{type:'checkbox',checked:S.settings.drivepdf!==false,onchange(e){setting({drivepdf:e.target.checked})}}),' Copy my PDFs too. A second copy shows my highlights, comments and handwriting'),h('div',{class:'bar left'},h('button',{onclick(e){run(e.currentTarget,gRestore)}},'Restore from Drive'),h('button',{class:'quiet',onclick(){copy(KEYS.all.gurl+'#'+KEYS.all.gkey,'Connection')}},'Copy for another device'),h('button',{class:'quiet bad',onclick(){KEYS.set({gurl:'',gkey:''});setting({driveown:''});drawDrive()}},'Disconnect')));
  const inp=h('input',{id:'gurl',type:'text',autocomplete:'off',placeholder:'https://script.google.com/macros/s/.../exec'});
  fill(box,h('details',{class:'mini'},h('summary',{},'Set up Google Drive'),h('ol',{class:'steps'},h('li',{},'Open ',ext('https://script.google.com/home/projects/create','a new Google script'),' and sign in with your own Google account. A university account may not allow this.'),
      h('li',{},'Delete what stands there, and paste this code: ',h('button',{onclick(){copy(GSCRIPT.replace('%KEY%',gKey()),'Code')}},'Copy the code')),
      h('li',{},'Press Deploy, then New deployment. Press the wheel next to “Select type” and choose Web app.'),h('li',{},'“Execute as”: Me. “Who has access”: Anyone. Press Deploy. “Anyone” only means that this page may knock; without the secret key in your code the script does nothing.'),
      h('li',{},'Google asks you to authorise access. It warns that the app is not verified, because you made it yourself. Press Advanced, then Go to project, then Allow.'),h('li',{},'Copy the Web app address and paste it here:',h('form',{class:'tools',onsubmit(e){e.preventDefault();run(e.target.querySelector('button'),()=>gConnect(inp.value))}},h('label',{class:'grow'},'Web app address',inp),h('button',{class:'main'},'Connect')))),
    h('p',{class:'hint'},'On your second device you need only the last step: press “Copy for another device” on the first one, and paste that here.'),ownWay&&h('button',{class:'quiet',onclick(){ownWay=false;drawDrive()}},'Back: Claude does the copy')))}
