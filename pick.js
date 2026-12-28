'use strict';
// The three buttons beside a selection: save, highlight, look up. A long press offers colours, or the last categories
const LOOK='M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13z|M15.300 15.300L20 20';
// the categories used last. They are remembered on their own, because a passage can be deleted later
const usedCats=l=>{const had=S.settings.lastCats||[],now=[...new Set([...l,...had])].slice(0,6);if(l.length&&now.join()!==had.join())setting({lastCats:now})};
const lastCats=()=>{const out=(S.settings.lastCats||[]).filter(c=>S.cats.has(c)).slice(0,3);if(out.length<3)for(const p of[...S.passages.values()].filter(p=>p.cats?.length).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))))for(const c of p.cats)if(S.cats.has(c)&&!out.includes(c)&&out.push(c)===3)return out;return out};
// always three to choose from: the last ones, then what fits the text, then the main categories
function threeCats(text){const out=lastCats(),add=l=>{for(const c of l)if(out.length<3&&S.cats.has(c)&&!out.includes(c))out.push(c)};if(out.length<3&&text)try{add(ownSuggest(text,R.ref).fits.map(f=>f.code))}catch{}if(out.length<3)add(catList().filter(c=>c.length===2));return out}

// saves at once and never opens the form. What is already there is not saved twice, and what overlaps is joined
async function quickSave(range,cat){const g=grab(range),page=String(printed(g.hl[0]?.p)),ref=R.ref||null;getSelection().removeAllRanges();if(!g.text.trim())return;
  if(!S.ready.passages)return toast('Still loading your data. Try again in a moment.');
  usedCats([cat]);const o=overlapOf({text:g.text,ref:ref||undefined});if(o&&/same|inside/.test(o.how))return toast('You already saved this passage.','Open',()=>editPassage(o.id));
  if(o)return widen(o,{text:g.text,hl:g.hl,page,ref:ref||undefined,cats:[cat]});
  const id=newId(),p={text:g.text.trim().slice(0,20000),cats:[cat],ref,page,note:'',stance:'',hl:g.hl,kind:'',ink:null,marks:null,at:new Date().toISOString()};
  try{await put('passages/'+id,p)}catch{return}S.passages.set(id,p);useRef(ref);paint();drawHL();toast('Saved under '+catPath(cat).join(' › '),'Undo',()=>{S.passages.delete(id);drop('passages/'+id).catch(()=>{});paint();drawHL()})}
{const bar=$('#selbar');let t=0,held=false,by=null;
  const b=(props,...k)=>h('button',{type:'button',...props},...k);
  window.drawPick=(words,sub)=>{bar.dataset.sub=sub||'';const box=document.getElementById('pages');bar.classList.toggle('dark',!!box?.classList.contains('night'));
    if(sub==='hl')fill(bar,Object.keys(HLS).map(c=>b({class:'sw','data-c':c,'aria-label':'Highlight in '+HLS[c].toLowerCase(),title:HLS[c],'aria-pressed':String(c===T.hl)},h('i',{class:'hlc c-'+c}))));
    else if(sub==='save')fill(bar,threeCats(picked?.range.toString()||'').map(c=>b({class:'pc','data-cat':c,title:catPath(c).join(' › ')},h('small',{},'Save in'),catName(c))),b({class:'pc other','data-a':'save'},'Other category'));
    else fill(bar,b({'data-a':'save',class:'more','aria-label':'Save passage. Hold for your last categories',title:'Save passage. Hold for your last categories'},icon(TOOLS.find(x=>x[0]==='save')[2])),
      b({'data-a':'hl',class:'more','aria-label':'Highlight. Hold for other colours',title:'Highlight. Hold for other colours'},icon(TOOLS.find(x=>x[0]==='hl')[2]),h('i',{class:'hlc c-'+T.hl})),
      b({'data-a':'word',hidden:words>6,'aria-label':'Look up',title:'Look up'},icon(LOOK)))};
  bar.onmousedown=e=>e.preventDefault();bar.oncontextmenu=e=>e.preventDefault();
  bar.onpointerdown=e=>{pressed=Infinity;if(e.pointerType==='pen')lastPen=Date.now();held=false;clearTimeout(t);const a=e.target.closest('button')?.dataset.a;if(bar.dataset.sub||a!=='hl'&&!(a==='save'&&S.cats.size))return;by=e.pointerId;t=setTimeout(()=>{if(!picked)return;held=true;navigator.vibrate?.(12);drawPick(9,a);placeSel()},420)};
  // only the pen or finger that began the press ends it, not a hand that rests on the screen
  for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(by!==null&&e.pointerId!==by)return;by=null;clearTimeout(t);if(pressed===Infinity)pressed=Date.now()},true);
  // the click that ends the long press must not choose anything
  bar.onclick=e=>{if(held){held=false;return}const d=e.target.closest('button')?.dataset;if(!d)return;if(d.a)return act(d.a);if(d.c){T.hl=d.c;keepTool();return act('hl')}if(d.cat&&picked){const r=picked.range;hideSel();quickSave(r,d.cat)}};
  // keyboard: arrow right opens the choices
  bar.onkeydown=e=>{const a=e.target.dataset?.a;if(e.key==='ArrowRight'&&!bar.dataset.sub&&(a==='hl'||a==='save'&&S.cats.size)){e.preventDefault();drawPick(9,a);placeSel();bar.querySelector('button').focus()}};
  $('#tools').addEventListener('pointerdown',()=>{if(picked)pressed=Date.now()},true)}
