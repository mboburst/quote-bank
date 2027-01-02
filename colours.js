'use strict';
// The colours of the pen and the highlighter, and the two small panels of the toolbar: hold a colour to replace it, tap the size to slide it.
// Pen: name, colour. Highlighter: name, on a white page, on a night page, as an underline. style.css holds the same colours; tests/colours.js compares them
const COLOURS={
  pen:{black:['Black','1a1a1a'],grey:['Grey','6b7078'],brown:['Brown','7a4a2b'],wine:['Wine red','7b1e2b'],red:['Red','b03a2e'],coral:['Coral','f0644a'],orange:['Orange','d9731a'],gold:['Gold','b8860b'],yellow:['Yellow','f2c200'],lime:['Lime','7cb518'],green:['Green','2f7d52'],forest:['Dark green','0f5132'],teal:['Teal','0f8b8d'],sky:['Light blue','2aa5e0'],blue:['Blue','3553a4'],navy:['Dark blue','1f2f66'],indigo:['Indigo','4338ca'],purple:['Purple','6d28d9'],magenta:['Magenta','c026a3'],pink:['Pink','ec5f99']},
  hl:{red:['Red','f4a097','7d2f27','d9402f'],orange:['Orange','ffc48a','7a4a17','e07b1a'],peach:['Peach','ffd9bf','6b4a35','d98a5a'],amber:['Gold','ffd75e','7a5a08','c98a00'],yellow:['Yellow','fbe983','75620e','d1a300'],lime:['Lime','e0f26f','5c6a10','8fa800'],green:['Green','bdf394','356b1c','3f9a3a'],mint:['Mint','b4f0d0','1f6345','2f9f70'],teal:['Teal','a0ebe6','175f5c','1a9490'],blue:['Blue','a9d6ff','1f4f7d','2f7fd1'],indigo:['Indigo','b9c4ff','343f86','5163d6'],purple:['Purple','dcbffa','58318a','8a4fd8'],pink:['Pink','ffb8dc','7a2a57','d6468f'],sand:['Sand','e6d8bd','5a4d36','9a7f4d'],grey:['Grey','d5d8dd','474b52','777d87']}};
const colourSet=(k,i,pre='')=>Object.fromEntries(Object.entries(COLOURS[k]).map(([c,v])=>[c,pre+v[i]]));
if(typeof module!=='undefined')module.exports={COLOURS,colourSet};

// ---- the five colours in the toolbar. They are kept with the other settings, so laptop and tablet have the same
const FIVE={pen:['black','red','blue','green','purple'],hl:['red','green','yellow','blue','purple']},fiveKey={pen:'inks',hl:'hls'};
const five=k=>{const l=S.settings[fiveKey[k]];return Array.isArray(l)&&l.length===5&&new Set(l).size===5&&l.every(c=>Object.hasOwn(COLOURS[k],c))?l:FIVE[k]};
const fiveAnd=(k,...more)=>[...new Set([...five(k),...more.filter(c=>Object.hasOwn(COLOURS[k],c))])];
function setFive(k,l,now){setting({[fiveKey[k]]:l});if(now)T[k==='pen'?'ink':'hl']=now;keepTool()}

// ---- a small panel under a button of the toolbar
let popOff=null,popWas={k:'',t:0};
function popUnder(b,k,label,node){popOff?.();if(popWas.k===k&&Date.now()-popWas.t<500)return popWas.k='';const p=h('div',{id:'pop2',role:'dialog','aria-label':label},node);document.body.append(p);
  const r=b.getBoundingClientRect(),w=p.offsetWidth,H=p.offsetHeight;p.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';p.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-H-8))+'px';
  const out=e=>{if(!p.contains(e.target)){popOff();popWas={k:'s'+e.target.closest?.('[data-size]')?.dataset.size===k?k:'',t:Date.now()}}},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();popOff()}},away=()=>popOff?.();
  popOff=()=>{p.remove();removeEventListener('pointerdown',out,true);removeEventListener('keydown',key,true);removeEventListener('hashchange',away);removeEventListener('resize',away);popOff=null};
  addEventListener('pointerdown',out,true);addEventListener('keydown',key,true);addEventListener('hashchange',away);addEventListener('resize',away)}
/** Every colour. The one that is pressed takes the place of the one that was held; a colour that is already in the toolbar changes places with it */
function openColours(b){const[k,i]=b.dataset.slot.split(' '),l=[...five(k)],old=l[+i];if(!old)return;
  popUnder(b,'c'+b.dataset.slot,'Choose a colour',[h('p',{class:'hint'},'Choose the new colour'),h('div',{class:'pgrid'},Object.entries(COLOURS[k]).map(([c,v])=>h('button',{type:'button',class:'sw','aria-label':v[0],title:v[0],'data-c':c,'aria-pressed':String(c===old),onclick(){const j=l.indexOf(c);if(j>=0)l[j]=old;l[+i]=c;popOff();setFive(k,l,c)}},h('i',{class:(k==='pen'?'inkc':'hlc')+' c-'+c})))),
    l.join()!==FIVE[k].join()&&h('button',{type:'button',class:'quiet',onclick(){popOff();setFive(k,FIVE[k],FIVE[k].includes(old)?old:FIVE[k][0])}},'Back to the first five')])}

// ---- sizes in millimetres on the paper. The highlighter remembers its size for each paper, because every journal prints in another size
const SIZES={pen:{min:.1,max:2,step:.05,dig:2,cap:12,name:'Pen'},hl:{min:1,max:12,step:.1,dig:1,cap:60,name:'Highlighter'}};
const pageMm=p=>Math.max(90,Math.min(360,(p?.w||595)*25.4/72)),pageNow=()=>R.pages?.[(R.cur||1)-1];
const sizeMm=k=>k==='pen'?T.pmm:T.hp[refNow()]||T.hmm,sizeW=(k,p)=>+Math.min(SIZES[k].cap,sizeMm(k)/pageMm(p)*1000).toFixed(2);
function setSize(k,v){const z=SIZES[k];v=+Math.max(z.min,Math.min(z.max,v)).toFixed(2);if(k==='pen')T.pmm=v;else{T.hmm=v;const r=refNow();if(r!=='_tmp'){delete T.hp[r];T.hp=Object.fromEntries([...Object.entries(T.hp),[r,v]].slice(-80))}}keepTool()}
/** the size that covers one line of this paper: the usual height of its letters and a little more */
function lineMm(){const p=pageNow(),W=p?.e.getBoundingClientRect().width,l=[];if(!W||!p.tl)return 0;for(const s of p.tl.querySelectorAll('span')){const n=s.textContent.trim().length;if(n>3)l.push([s.getBoundingClientRect().height,n])}l.sort((a,b)=>a[0]-b[0]);let half=l.reduce((a,x)=>a+x[1],0)/2;for(const[H,n]of l)if((half-=n)<=0)return+(H*1.15/W*pageMm(p)).toFixed(1);return 0}
function openSize(b,k){const z=SIZES[k],show=h('div',{class:'psee'}),num=h('output',{}),r=h('input',{type:'range',min:z.min,max:z.max,step:z.step,'aria-label':z.name+' size in millimetres',oninput(){setSize(k,+r.value);draw()}}),fit=k==='hl'&&lineMm();
  const draw=()=>{const v=sizeMm(k),p=pageNow(),W=p?.e.getBoundingClientRect().width||700,px=sizeW(k,p)/1000*W;r.value=v;num.textContent=v.toFixed(z.dig)+' mm';r.setAttribute('aria-valuetext',num.textContent);
    show.replaceChildren(...k==='hl'?[h('i',{class:'c-'+T.hl,style:`height:${px}px;border-radius:${T.tip==='r'?px/2:0}px`})]:[strokeView(px)])};
  const one=(t,d,name)=>h('button',{type:'button','aria-label':name,onclick(){setSize(k,sizeMm(k)+d*z.step);draw()}},t);
  popUnder(b,'s'+k,z.name+' size',[h('div',{class:'phead'},h('span',{},z.name),num),show,h('div',{class:'pslide'},one('−',-1,'Smaller'),r,one('+',1,'Bigger')),fit>0&&h('button',{type:'button',class:'quiet',onclick(){setSize(k,fit);draw()}},'Fit the lines of this paper')]);draw()}
function strokeView(px){const s=document.createElementNS(SVG,'svg'),e=document.createElementNS(SVG,'path');s.setAttribute('viewBox','0 0 220 50');s.setAttribute('width',220);s.setAttribute('height',50);s.setAttribute('aria-hidden','true');for(const[a,v]of Object.entries({d:'M20 32Q45 2 65 27T110 25T155 25T200 20',fill:'none',stroke:INKS[T.ink],'stroke-width':px,'stroke-linecap':'round','stroke-linejoin':'round'}))e.setAttribute(a,v);s.append(e);return s}
const sizeButton=k=>{const mm=sizeMm(k),z=SIZES[k],t=mm.toFixed(z.dig);return h('button',{type:'button',class:'tl szb','data-size':k,'aria-label':z.name+' size '+t+' mm. Tap to change',title:z.name+' size. Tap to change',onclick(e){openSize(e.currentTarget,k)}},k==='hl'?h('i',{class:'hbar',style:`height:${Math.max(3,Math.min(18,mm*2.2))}px`}):h('i',{class:'dot',style:`width:${3+mm*6}px;height:${3+mm*6}px`}),h('small',{},t))};
