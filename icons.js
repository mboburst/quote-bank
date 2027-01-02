// ---- icons for the bar above the paper and the menu. Each keeps its name for the mouse, for a long press and for a screen reader
const ICO={
  jump:'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13z|M15.300 15.300L20 20',
  split:'M4 5h16v14H4z|M12 5v14',
  cream:'M12 3.500s6 6.200 6 10.500a6 6 0 01-12 0c0-4.300 6-10.500 6-10.500z',
  less:'M6 12h12',more:'M6 12h12|M12 6v12',
  colour:'M12 4a8 8 0 100 16 8 8 0 000-16z|M12 4v16|M12 8h6.900|M12 12h8|M12 16h6.900',
  marks:'M4 4.500h16|M4 9h16v6H4z|M4 19.500h10',
  parts:'M4.500 6h.01|M4.500 12h.01|M4.500 18h.01|M9 6h11|M9 12h11|M9 18h7',
  find:'M18 9V7l-4-4H5v18h6|M15 12.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7z|M17.600 18.600L20.500 21.500',
  snip:'M3.500 7.500v-4h4|M16.500 3.500h4v4|M3.500 16.500v4h4|M16.500 20.500h4v-4|M7 9.300h2.200l1.200-1.800h3.200l1.200 1.800H17v7.200H7z|M13.700 12.700a1.700 1.700 0 1 1-3.400 0 1.700 1.700 0 0 1 3.400 0z',
  listen:'M4 9.500v5h3.500l4.500 4v-13l-4.500 4z|M15.500 9.300a4 4 0 010 5.400|M18 6.800a7.500 7.500 0 010 10.400',
  stop:'M7 7h10v10H7z',play:'M8 5.500l10.500 6.500L8 18.500z',pause:'M8.500 5.500v13|M15.500 5.500v13',back:'M5 12a7 7 0 107-7H7|M10 2L7 5l3 3',
  send:'M12 14.500V3.500|M8 7l4-4 4 4|M7.500 10.500H5.500v10h13v-10h-2',
  related:'M9 3h7l4 4v10H9z|M5 7v14h11',
  finger:'M9 14V5.300a1.600 1.600 0 013.200 0V11|M12.200 11V9.800a1.600 1.600 0 013.200 0V12|M15.400 12v-.8a1.600 1.600 0 013.200 0V15a6 6 0 01-6 6H12a5.500 5.500 0 01-4.500-2.300l-2.700-3.800a1.500 1.500 0 012.300-1.900L9 15',
  menuoff:'M4 4.500h16v15H4z|M4 9h16|M9.500 15.500L12 13l2.500 2.500',
  menuon:'M4 4.500h16v15H4z|M4 9h16|M9.500 13l2.500 2.500 2.500-2.500',
  lock:'M6 11h12v9H6z|M8.500 11V8a3.500 3.500 0 017 0v3|M12 14.500v2',unlock:'M6 11h12v9H6z|M8.500 11V7.500a3.500 3.500 0 016.700-1.400|M12 14.500v2',
  shelf:'M4.500 5v14|M8.500 5v14|M12.500 5.500l4.500 13|M3 19.500h18',plus:'M12 5v14|M5 12h14',note:'M6 3.500h12v17H6z|M9 8h6|M9 12h6|M9 16h3.500',pdf:'M7 3.500h7l4 4v13H7z|M13.500 3.500V8H18|M9.500 16.500l2.500-2.500 2.500 2.500|M12 14v4.500',folder:'M3.500 6.500h6l2 2.500h9v10h-17z',
  timer:'M12 6a7.500 7.500 0 100 15 7.500 7.500 0 000-15z|M12 9.500v4l2.500 2|M9.500 3h5',mic:'M12 3.500a2.700 2.700 0 012.700 2.700v5a2.700 2.700 0 01-5.400 0v-5A2.700 2.700 0 0112 3.500z|M6.500 11a5.500 5.500 0 0011 0|M12 16.500v4|M9 20.500h6',
  punct:'M4 6h16|M4 11h9|M7 17.500a.8.8 0 100-.01z|M16.500 16a1.300 1.300 0 101.300 1.300c0 2-.8 3.200-2.300 4',
  undo:'M9 6L4 11l5 5|M4 11h10a5 5 0 010 10h-2',word:'M9 6h11v12H9l-5.500-6z|M12.500 10l4 4|M16.500 10l-4 4',para:'M20 5v7a2 2 0 01-2 2H5|M9 10l-4 4 4 4',
  max:'M9.500 4H4v5.500|M14.500 4H20v5.500|M20 14.500V20h-5.500|M4 14.500V20h5.500',
  min:'M4 9.500h5.500V4|M20 9.500h-5.500V4|M14.500 20v-5.500H20|M9.500 20v-5.500H4'};
function face(b,i,name,n){const k=i+'|'+name+'|'+(n||'');if(b.dataset.face===k)return;b.dataset.face=k;b.classList.add('ib');b.title=name;b.setAttribute('aria-label',name);b.querySelector(':scope>svg')?.replaceWith();b.querySelector('.bdg')?.replaceWith();b.prepend(icon(ICO[i]));if(n)b.append(h('i',{class:'bdg','aria-hidden':'true'},n>99?'99+':n))}
for(const[id,i,name]of[['barbtn','jump','Jump to anything (Ctrl K)'],['splitbtn','split','Split screen'],['cream','cream','Cream page'],['zout','less','Zoom out'],['zin','more','Zoom in'],['zlock','unlock','Lock the size'],['shelf','shelf','Papers and notes'],['newbtn','plus','Open or add'],['notebtn','note','This note: pages, paper, folder'],['potime','timer','Timer for reading and breaks'],['recbtn','mic','Voice recorder'],['modebtn','colour','Page colour'],['marks','marks','Highlights'],['parts','parts','Contents'],['findbtn','find','Find in this paper'],['snip','snip','Screenshot of a part of the page'],['listen','listen','Listen'],['sendbtn','send','Send as PDF'],['relbtn','related','Related papers'],['finger','finger','Draw with a finger'],['full','menuoff','Hide the menu'],['maxi','max','Maximize'],['unmax','min','Back to normal size']])face($('#'+id),i,name);
// a finger or pen held on an icon shows its name, and then the icon does nothing. A colour that is held opens all colours
{const SEL='.ib,.tl,#tools .ico,#tools .sw,#tools .opt';let t=0,tip=null,from=null,ate=false;
  const off=()=>{clearTimeout(t);tip?.replaceWith();tip=null};
  addEventListener('pointerdown',e=>{off();ate=false;const b=e.target.closest?.(e.pointerType==='mouse'?'[data-slot]':SEL);if(!b||e.button>0)return;from=[e.clientX,e.clientY];
    t=setTimeout(()=>{if(b.dataset.slot){ate=true;navigator.vibrate?.(12);return openColours(b)}const name=b.getAttribute('aria-label')||b.title||b.textContent.trim();if(!name)return;ate=true;tip=h('div',{id:'tip',role:'status'},name);document.body.append(tip);const r=b.getBoundingClientRect(),w=tip.offsetWidth;tip.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';tip.style.top=(r.bottom+tip.offsetHeight+8>innerHeight?r.top-tip.offsetHeight-6:r.bottom+6)+'px'},420)},true);
  addEventListener('pointermove',e=>{if(from&&t&&Math.hypot(e.clientX-from[0],e.clientY-from[1])>12)off()},true);
  for(const n of['pointerup','pointercancel'])addEventListener(n,()=>{clearTimeout(t);from=null;if(tip)t=setTimeout(off,900)},true);
  addEventListener('click',e=>{if(!ate)return;ate=false;if(e.target.closest?.(SEL)){e.preventDefault();e.stopPropagation()}},true);
  addEventListener('contextmenu',e=>{if(!e.target.closest?.(SEL))return;e.preventDefault();const b=e.target.closest('[data-slot]');if(b&&!$('#pop2'))openColours(b)})}
drawZL();
