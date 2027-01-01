'use strict';
// Stats: how long you read and write, on which days and at which hours. The time runs only while you do something:
// two minutes without a touch, a scroll or a key and it stops. It stays in your own data, one small document per day and device.
const TT=(()=>{let dev='';try{dev=localStorage.getItem('qb-dev')||'';if(!/^[a-z0-9]{4,8}$/.test(dev))localStorage.setItem('qb-dev',dev=Math.random().toString(36).slice(2,8).padEnd(4,'0'))}catch{}return{dev:dev||'here',add:new Map,k:'',t:0,at:Date.now(),kept:Date.now()}})();
// r: a paper is open in the reader. w: a draft, or a note page
const kindAt=id=>id==='v-reader'?(R.note?'w':R.doc?'r':''):id==='v-writing'?'w':'';
for(const n of['pointerdown','pointermove','keydown','input','wheel','scroll'])document.addEventListener(n,e=>{const v=e.target.closest?.('.view')?.id;if(v)TT.k=kindAt(v);if(TT.k)TT.t=Date.now()},{capture:true,passive:true});
function countTime(now=Date.now()){const gap=now-TT.at;TT.at=now;const k=reading?'r':document.hidden||now-TT.t>12e4?'':TT.k==='r'?vis('reader')&&R.doc&&!R.note&&'r':TT.k==='w'&&(vis('writing')||vis('reader')&&R.note)&&'w';
  if(k&&gap>0){const d=new Date(now),key=today(d)+'|'+k+'|'+d.getHours();TT.add.set(key,(TT.add.get(key)||0)+Math.min(gap,reading?65e3:2e4)/1000)}if(now-TT.kept>18e4)keepTime(now)}
function keepTime(now=Date.now()){TT.kept=now;if(!S.ready.stats||!TT.add.size)return;const days=new Map;for(const[key,s]of TT.add){const[d,k,hour]=key.split('|'),id=d+'-'+TT.dev,x=days.get(id)||JSON.parse(JSON.stringify(S.stats.get(id)||{d,r:{},w:{}}));x[k]=x[k]||{};x[k][hour]=Math.round((+x[k][hour]||0)+s);days.set(id,x)}TT.add.clear();for(const[id,x]of days){S.stats.set(id,x);put('stats/'+id,x).catch(()=>{})}}
setInterval(countTime,15e3);
document.addEventListener('visibilitychange',()=>{countTime();if(document.hidden)keepTime()});addEventListener('pagehide',()=>{countTime();keepTime()});

// ---- what happened on each day. Days before the clock existed have the reading minutes of each paper; their hours are estimated from the times of highlights, words and handwriting
const inkTimes=new WeakMap;
function dayData(){const days=new Map,day=d=>{let x=days.get(d);if(!x)days.set(d,x={r:0,w:0,hr:Array(24).fill(0),hw:Array(24).fill(0),hl:0,ps:0,wd:0,nw:0,papers:new Map,drafts:new Map,br:new Set,bw:new Set});return x};
  let since=today();for(const x of S.stats.values())if(x?.d&&x.d<since)since=x.d;
  for(const x of S.stats.values())if(x?.d)for(const[k,hk]of[['r','hr'],['w','hw']])for(const[hour,s]of Object.entries(x[k]||{}))if(hour>=0&&hour<24){const o=day(x.d);o[hk][hour]+=s/60;o[k]+=s/60}
  for(const[key,s]of TT.add){const[d,k,hour]=key.split('|'),o=day(d);o['h'+k][hour]+=s/60;o[k]+=s/60}
  for(const[id,r]of S.reading)for(const[d,m]of Object.entries(r.days||{}))if(+m>0)day(d).papers.set(id,+m);
  const ev=(t,note,what)=>{if(!(t>0))return;const d=new Date(t),key=today(d),x=day(key);if(what)x[what]++;if(key<=since)(note?x.bw:x.br).add(d.getHours()*12+Math.floor(d.getMinutes()/5))},noted=r=>String(r||'').startsWith('note-');
  for(const m of S.marks.values())ev(Date.parse(m.at),noted(m.ref),m.ty?'':'hl');for(const p of S.passages.values())ev(Date.parse(p.at),false,'ps');for(const w of S.words.values())ev(Date.parse(w.at),false,'wd');
  for(const k of S.ink.values()){if(noted(k.ref)){let l=inkTimes.get(k);if(!l)inkTimes.set(k,l=[...new Set(unpack(k).map(s=>Math.floor(s.t/3e5)*3e5))]);for(const t of l)ev(t,true,'')}else ev(Date.parse(k.at),false,'')}
  for(const[d,l]of S.wlog)for(const[id,x]of Object.entries(l.docs||{})){const n=(+x.e||0)-(+x.s||0);if(n>0){const o=day(d);o.nw+=n;o.drafts.set(id,n)}}
  for(const[d,x]of days){const sum=[...x.papers.values()].reduce((a,b)=>a+b,0);x.r=Math.max(x.r,sum);if(d>since)continue;for(const[k,hk,b]of[['r','hr',x.br],['w','hw',x.bw]]){if(d<since)x[k]=Math.max(x[k],b.size*5);const miss=x[k]-x[hk].reduce((a,c)=>a+c,0);if(miss>1&&b.size){x.est=true;for(const q of b)x[hk][Math.floor(q/12)]+=miss/b.size}}}
  return{days,since}}

// ---- the section
let sDay='',sKind='';
const KINDS=[['','All'],['r','Reading'],['w','Writing']],minOf=x=>x?sKind==='r'?x.r:sKind==='w'?x.w:x.r+x.w:0,didAny=x=>!!x&&(sKind==='w'?x.nw>0:sKind==='r'?x.hl+x.ps+x.wd>0:x.hl+x.ps+x.wd+x.nw>0);
const levelOf=x=>{const m=minOf(x);return m>=120?4:m>=60?3:m>=20?2:m>=1||didAny(x)?1:0};
const dayOf=s=>new Date(s+'T12:00:00'),moveDay=(s,n)=>{const d=dayOf(s);d.setDate(d.getDate()+n);return today(d)},longDay=s=>dayOf(s).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:s.slice(0,4)===today().slice(0,4)?undefined:'numeric'});
const hh=n=>String(n%24).padStart(2,'0')+':00',many=(n,a)=>n+' '+a+(n===1?'':'s'),weekday=s=>(dayOf(s).getDay()+6)%7;
// the two hours in a row with the most activity
function bestHours(hr){const sum=hr.reduce((a,b)=>a+b,0);if(sum<30)return null;let b=0,v=-1;for(let i=0;i<24;i++){const x=hr[i]+hr[(i+1)%24];if(x>v+.01){v=x;b=i}}return hh(b)+' to '+hh(b+2)}
function drawStats(){const box=$('#stats');if(!box.clientWidth)return;const now=today(),ok=['reading','stats','marks','ink','wlog'].every(k=>S.ready[k]);if(!ok)return fill(box,h('p',{class:'hint'},'Loading your days...'));
  const{days,since}=dayData();if(!sDay||sDay>now)sDay=now;const W=box.clientWidth,keep=document.activeElement?.id==='sgrid',
    sum=(from,to)=>{let n=0;for(let d=from;d<=to;d=moveDay(d,1))n+=minOf(days.get(d));return n},mon=moveDay(now,-weekday(now)),week=sum(mon,now),was=sum(moveDay(mon,-7),moveDay(now,-7)),T0=days.get(now),on=d=>levelOf(days.get(d))>0;
  let run=0;for(let d=on(now)?now:moveDay(now,-1);on(d);d=moveDay(d,-1))run++;let top=0,c=0,prev='';for(const d of[...days.keys()].filter(on).sort()){c=prev&&moveDay(prev,1)===d?c+1:1;top=Math.max(top,c);prev=d}
  const hr=Array(24).fill(0),hw=Array(24).fill(0);let est=false;for(let i=0;i<30;i++){const x=days.get(moveDay(now,-i));if(!x)continue;for(let k=0;k<24;k++){if(sKind!=='w')hr[k]+=x.hr[k];if(sKind!=='r')hw[k]+=x.hw[k]}est=est||!!x.est}const both=hr.map((x,i)=>x+hw[i]),best=bestHours(both);
  const card=(t,v,s)=>h('div',{class:'scard'},h('p',{class:'hint'},t),h('b',{},v),h('p',{class:'hint'},s));
  fill(box,h('div',{class:'shead'},h('h2',{},'Stats'),h('div',{class:'seg',role:'group','aria-label':'What to show'},KINDS.map(([k,t])=>h('button',{'aria-pressed':String(k===sKind),onclick(){sKind=k;drawStats()}},t)))),
    h('div',{class:'scards'},card('Today',hm(minOf(T0)),sKind?T0?.[sKind==='w'?'nw':'hl']?sKind==='w'?many(T0.nw,'new word'):many(T0.hl,'highlight'):'Nothing else yet':'Read '+hm(T0?.r||0)+', wrote '+hm(T0?.w||0)),
      card('This week',hm(week),'By this day last week: '+hm(was)),card('Days in a row',String(run),run>0&&run>=top?top>1?'Your longest so far':'A good start':'Your longest: '+many(top,'day')),
      card('Your best hours',best||'Not yet',best?'Last 30 days':'They show after half an hour of activity')),
    calendar(days,now,W),h('div',{class:'srow'},hoursBox(hr,hw,best,est,since),dayBox(days.get(sDay),sDay)));
  if(keep)$('#sgrid').focus({preventScroll:true})}
function calendar(days,now,W){const phone=W<520,left=phone?0:38,cols=Math.min(53,Math.floor((W-left)/(phone?21:17))),step=Math.min(24,(W-left)/cols),first=moveDay(now,-weekday(now)-7*(cols-1)),cells=[],months=[];let m0=-1,lastM=-9;
  for(let c=0;c<cols;c++){const mon=moveDay(first,c*7),m=dayOf(mon).getMonth();if(m!==m0){if(c-lastM>2&&(c>0||dayOf(mon).getDate()<15)&&c<cols-1){months.push(h('span',{style:`left:${left+c*step}px`},dayOf(mon).toLocaleDateString('en-GB',{month:'short'})));lastM=c}m0=m}
    for(let r=0;r<7;r++){const d=moveDay(mon,r);if(d>now)break;cells.push(h('i',{class:'l'+levelOf(days.get(d))+(d===sDay?' on':''),'data-d':d,style:`left:${left+c*step}px;top:${r*step}px`}))}}
  const say=d=>{const x=days.get(d);return longDay(d)+': '+(x?[x.r>=1&&'reading '+hm(x.r),x.w>=1&&'writing '+hm(x.w),x.hl&&many(x.hl,'highlight'),x.nw&&many(x.nw,'new word')].filter(Boolean).join(', ')||'a little activity':'nothing')};
  const at=e=>{const b=g.getBoundingClientRect(),c=Math.floor((e.clientX-b.left-left)/step),r=Math.floor((e.clientY-b.top)/step);if(c<0||c>=cols||r<0||r>6)return'';const d=moveDay(first,c*7+r);return d>now?'':d},pick=d=>{if(d&&d>=first&&d<=now){sDay=d;tipOff();drawStats()}};
  const g=h('div',{id:'sgrid',tabindex:0,role:'group','aria-label':'Calendar of your days. '+say(sDay)+'. The arrow keys move through the days.',style:`height:${7*step}px;--cell:${step-3}px`,onclick(e){pick(at(e))},onpointermove(e){if(e.pointerType==='touch')return;const d=at(e);d?tip(say(d),e):tipOff()},onpointerleave:tipOff,onkeydown(e){const n={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1}[e.key];if(n){e.preventDefault();pick(moveDay(sDay,n))}}},!phone&&['Mon','Wed','Fri'].map((t,i)=>h('span',{style:`top:${(i*2+.5)*step}px`},t)),cells);
  return h('div',{class:'scal'},h('div',{class:'smon','aria-hidden':'true'},months),g,h('p',{class:'sleg hint',style:`padding-left:${left}px`},[['l0','Nothing'],['l1','Under 20 min'],['l2','From 20 min'],['l3','From 1 hour'],['l4','2 hours or more']].map(([c,t])=>h('span',{},h('i',{class:c}),t))))}
function hoursBox(hr,hw,best,est,since){const max=Math.max(1,...hr.map((x,i)=>x+hw[i])),two=!sKind,any=max>1;
  return h('section',{class:'sbox'},h('div',{class:'shead'},h('h3',{},'Your hours'),two&&h('p',{class:'sleg hint'},h('span',{},h('i',{class:'kr'}),'Reading'),h('span',{},h('i',{class:'kw'}),'Writing'))),
    any?h('div',{class:'sbars'},hr.map((r,i)=>{const w=hw[i],t=hh(i)+' to '+hh(i+1)+': '+([r>=.5&&'reading '+hm(r),w>=.5&&'writing '+hm(w)].filter(Boolean).join(', ')||'nothing');return h('div',{role:'img','aria-label':t,onpointermove(e){if(e.pointerType!=='touch')tip(t,e)},onpointerdown(e){tip(t,e);if(e.pointerType==='touch')tipT=setTimeout(tipOff,2500)},onpointerleave(e){if(e.pointerType!=='touch')tipOff()}},h('span',{},r+w>=max&&h('em',{},hm(max)),w>0&&h('i',{class:'kw',style:`height:${w/max*100}%`}),r>0&&h('i',{class:'kr',style:`height:${r/max*100}%`})),h('small',{},i%3?'':String(i).padStart(2,'0')))})):h('p',{class:'hint'},'The hours when you read and write appear here.'),
    h('p',{class:'hint'},any?'Total of the last 30 days.'+(best?' You do most from '+best+'.':''):'',est?' Hours before '+dayOf(since).toLocaleDateString('en-GB',{day:'numeric',month:'long'})+' are an estimate from your highlights and handwriting.':''))}
function dayBox(x,d){const spans=[];if(x){const a=x.hr.map((r,i)=>r+x.hw[i]>=2);for(let i=0;i<24;i++)if(a[i]){let j=i;while(j<23&&a[j+1])j++;spans.push(hh(i)+' to '+hh(j+1));i=j}}
  const row=(n,t)=>!!n&&h('li',{},h('b',{},n),' ',t),ps=x?[...x.papers].filter(([id])=>S.refs.has(id)).sort((a,b)=>b[1]-a[1]):[],ds=x?[...x.drafts].filter(([id])=>S.drafts.has(id)):[],l=[...ps.map(([id,m])=>h('li',{},h('button',{class:'quiet',onclick(){openRef(id);go('reader')}},cite(S.refs.get(id))),h('span',{},hm(m)))),...ds.map(([id,n])=>h('li',{},h('button',{class:'quiet',onclick(){go('writing')}},S.drafts.get(id).title||'Draft'),h('span',{},many(n,'new word'))))];
  return h('section',{class:'sbox','aria-live':'polite'},h('div',{class:'shead'},h('h3',{},d===today()?'Today':longDay(d)),d!==today()&&h('button',{class:'quiet',onclick(){sDay='';drawStats()}},'Back to today')),
    x&&(x.r+x.w>=1||x.hl+x.ps+x.wd+x.nw)?[h('ul',{class:'snum'},row(x.r>=1&&hm(x.r),'reading'),row(x.w>=1&&hm(x.w),'writing'),row(x.hl,x.hl===1?'highlight':'highlights'),row(x.ps,x.ps===1?'passage':'passages'),row(x.wd,x.wd===1?'word looked up':'words looked up'),row(x.nw,x.nw===1?'new word written':'new words written')),spans.length>0&&h('p',{class:'hint'},(x.est?'Active around ':'Active ')+spans.join(', ')),h('ul',{class:'slist'},l.slice(0,5)),l.length>5&&h('p',{class:'hint'},'and '+(l.length-5)+' more')]:h('p',{class:'hint'},d===today()?'Open a paper or a draft. The time starts by itself.':'Nothing on this day.'))}
let tipT;function tip(t,e){clearTimeout(tipT);let b=$('#stip');if(!b)document.body.append(b=h('div',{id:'stip'}));b.textContent=t;const w=b.offsetWidth;b.style.left=Math.max(6,Math.min(innerWidth-w-6,e.clientX-w/2))+'px';b.style.top=(e.clientY>60?e.clientY-b.offsetHeight-14:e.clientY+20)+'px'}
const tipOff=()=>$('#stip')?.remove();addEventListener('hashchange',tipOff);
{let w=0;new ResizeObserver(([x])=>{const n=Math.round(x.contentRect.width);if(n&&n!==w){w=n;requestAnimationFrame(()=>{if(vis('stats'))drawStats()})}}).observe($('#v-stats'))}
