'use strict';
// Writes highlights, underlines, handwriting, saved passages, looked-up words and comments into a copy of the PDF.
// The page uses it for OneDrive, and tools/stamp.js for the daily copy to Google Drive. The original PDF is never changed.
const stampPdf=(()=>{
  const HL={red:'f4a097',green:'bdf394',yellow:'fbe983',blue:'a9d6ff',purple:'dcbffa'},UL={red:'d9402f',green:'3f9a3a',yellow:'d1a300',blue:'2f7fd1',purple:'8a4fd8'},INK={black:'1a1a1a',red:'b03a2e',blue:'3553a4',green:'2f7d52',purple:'6d28d9'};
  const n=x=>+(+x).toFixed(3),rgb=c=>[0,2,4].map(i=>n(parseInt(c.slice(i,i+2),16)/255)).join(' ');
  // everything is drawn as the screen shows it: thousandths of the page width, from the top left. This turns it to the page, also when the page is rotated
  const frame=p=>{const b=p.getCropBox(),r=((p.getRotation().angle%360)+360)%360,side=r%180!==0,s=(side?b.height:b.width)/1000,H=(side?b.width:b.height)/s,{x,y,width:w,height:h}=b;
    return{s,H,m:({0:[s,0,0,-s,x,y+h],90:[0,s,s,0,x,y],180:[-s,0,0,s,x+w,y],270:[0,-s,-s,0,x+w,y+h]})[r]||[s,0,0,-s,x,y+h]}};
  const rect=(x,y,w,h,r)=>{r=Math.min(r,w/2,h/2);if(r<.5)return`${n(x)} ${n(y)} ${n(w)} ${n(h)} re f`;const k=r*.448,p=(...a)=>a.map(n).join(' ');return`${p(x+r,y)} m ${p(x+w-r,y)} l ${p(x+w-k,y,x+w,y+k,x+w,y+r)} c ${p(x+w,y+h-r)} l ${p(x+w,y+h-k,x+w-k,y+h,x+w-r,y+h)} c ${p(x+r,y+h)} l ${p(x+k,y+h,x,y+h-k,x,y+h-r)} c ${p(x,y+r)} l ${p(x,y+k,x+k,y,x+r,y)} c f`};
  const stroke=raw=>{const s=String(raw),i=s.indexOf('|'),[c,w]=i<0?['blue',2.4]:s.slice(0,i).split(','),a=s.slice(i+1).split(' ').map(Number);if(a.length<2||a.some(x=>!isFinite(x)))return'';
    let d=`${rgb(INK[c]||INK.blue)} RG ${Math.min(12,+w||2.4)} w ${n(a[0])} ${n(a[1])} m `;if(a.length<4)return d+`${n(a[0]+.1)} ${n(a[1])} l S`;let X=a[0],Y=a[1];
    for(let j=2;j<a.length-2;j+=2){const q=a[j],v=a[j+1],x=(q+a[j+2])/2,y=(v+a[j+3])/2;d+=[X+2*(q-X)/3,Y+2*(v-Y)/3,x+2*(q-x)/3,y+2*(v-y)/3,x,y].map(n).join(' ')+' c ';X=x;Y=y}return d+`${n(a[a.length-2])} ${n(a[a.length-1])} l S`};
  // the same repair as in desk/pdfout.js: without it, letters go missing
  const even=F=>{const sub=F.embedder?.subset,add1=sub?._addGlyph;if(!add1)throw Error('font subset');sub._addGlyph=function(g){const k=add1.call(this,g),b=this.glyf[k],l=b.length,pad=(4-l%4)%4;if(pad){const c=b.constructor.alloc?b.constructor.alloc(l+pad):new Uint8Array(l+pad);c.set(b);this.glyf[k]=c;this.offset+=pad}return k};return F};
  // pdf-lib 1.17.1 reads codes in names only with capital letters: /T1#5f0 lost its font, and with it the text of the page
  const names=L=>{const N=L.PDFName;if(N.qbOf)return;const of=N.qbOf=N.of;N.of=s=>of.call(N,s.replace(/#([\da-f]{2})/gi,(_,x)=>'#'+x.toUpperCase()))};
  /** d: {marks, ink, passages, words} as lists for this paper only, name: code => category name. Returns the new file, or null when there is nothing to add. */
  return async(L,kit,bytes,d,font,name=()=>'')=>{const{marks=[],ink=[],passages=[],words=[]}=d;if(!marks.length&&!ink.length&&!passages.length&&!words.length)return null;names(L);
    const doc=await L.PDFDocument.load(bytes,{updateMetadata:false});doc.registerFontkit(kit);const F=even(await doc.embedFont(font,{subset:true,features:{liga:false,clig:false,dlig:false,calt:false}})),pages=doc.getPages(),on=new Map,add=(p,s)=>{if(!pages[p-1])return;if(!on.has(p))on.set(p,{under:[],over:[]});return on.get(p)},has=new Set(F.getCharacterSet());
    const ok=t=>[...String(t||'').normalize('NFC')].map(c=>has.has(c.codePointAt(0))?c:c==='\n'?'\n':/\s/.test(c)?' ':'?').join('');
    const each=(hl,f)=>{for(const z of hl||[]){const o=add(z.p);if(!o)continue;const H=frame(pages[z.p-1]).H;for(const[x,y,w,h]of z.r||[])f(o,x*1000,y*H,w*1000,h*H)}};
    const lit=new Set(marks.map(m=>m.id));
    for(const p of passages)if(!(p.marks||[]).some(m=>lit.has(m)))each(p.hl,(o,x,y,w,h)=>o.under.push(`${rgb('e3e8f6')} rg `+rect(x-1,y-.5,w+2,h+1,2),`${rgb('9fb0dc')} rg `+rect(x-1,y+h-.5,w+2,1.5,0)));
    for(const w of words)for(const s of w.spots||[])each(s.hl,(o,x,y,w,h)=>o.under.push(`${rgb('92efc6')} rg `+rect(x-1,y-.5,w+2,h+1,3)));
    for(const m of marks)if(!m.ty)each(m.hl,(o,x,y,w,h)=>o.under.push(m.u?`${rgb(UL[m.color]||UL.yellow)} rg `+rect(x,y+h,w,2.2,0):`${rgb(HL[m.color]||HL.yellow)} rg `+rect(x-2,y-1,w+4,h+2,m.e==='s'?0:m.e==='r'?8:3)));
    for(const k of ink)add(k.p)?.over.push(...(k.strokes||[]).map(stroke));
    // comments: a number beside the passage opens the comment, and all comments stand on pages at the end
    const place=p=>[p.hl?.[0]?.p||1e6,p.hl?.[0]?.r?.[0]?.[1]||0,+p.page||0],notes=passages.filter(p=>p.note?.trim()||p.kind==='note').sort((a,b)=>{const x=place(a),y=place(b);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]}),empty=doc.context.register(doc.context.formXObject([],{BBox:[0,0,1,1]}));
    notes.forEach((p,i)=>{const z=p.hl?.[0],pg=pages[z?.p-1],r=z?.r?.at(-1);if(!pg||!r)return;const f=frame(pg),cx=Math.min(986,(r[0]+r[2])*1000+15),cy=(r[1]+r[3]/2)*f.H,R=11,t=String(i+1),size=14,w=F.widthOfTextAtSize(t,size),o=add(z.p);
      o.over.push(`${rgb('1d46b8')} rg `+rect(cx-R,cy-R,R*2,R*2,R));(o.text=o.text||[]).push([t,cx-w/2,cy+5,size]);const[a,b,c,e,x,y]=f.m,q=[[cx-R,cy-R],[cx+R,cy+R]].map(([u,v])=>[a*u+c*v+x,b*u+e*v+y]);
      const an=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Text',Rect:[Math.min(q[0][0],q[1][0]),Math.min(q[0][1],q[1][1]),Math.max(q[0][0],q[1][0]),Math.max(q[0][1],q[1][1])].map(n),Contents:L.PDFHexString.fromText(p.note||''),Name:'Comment',F:4,AP:{N:empty}}));pg.node.addAnnot(an)});
    for(const[p,o]of on){const pg=pages[p-1],f=frame(pg),op=s=>L.PDFOperator.of(s),cm=f.m.map(x=>+x.toFixed(6)).join(' ')+' cm';
      const mul=pg.node.newExtGState('QbMul',doc.context.obj({Type:'ExtGState',BM:'Multiply'}));pg.pushOperators(op('q'),op(cm),op(`${mul} gs`),...o.under.map(op),op('Q'),op('q'),op(cm),op('1 J 1 j'),...o.over.filter(Boolean).map(op));
      if(o.text){const k=pg.node.newFontDictionary('QbF',F.ref);for(const[t,x,y,z]of o.text)pg.pushOperators(op(`1 1 1 rg BT ${k} ${z} Tf 1 0 0 -1 ${n(x)} ${n(y)} Tm ${F.encodeText(t)} Tj ET`))}pg.pushOperators(op('Q'))}
    // the pages at the end
    let pg=null,y=0;const W=595,Hh=842,M=56,col=c=>L.rgb(...c),ink1=[.1,.13,.2],soft=[.36,.4,.48];const line=(t,z,c,x)=>{if(!pg||y<M+z*1.5){pg=doc.addPage([W,Hh]);y=Hh-M}y-=z*1.45;pg.drawText(t,{x,y,size:z,font:F,color:col(c)})};
    const para=(t,z=11,c=ink1,x=M)=>{for(const l of ok(t).split('\n')){let cur='';for(let w of l.split(/ +/)){while(F.widthOfTextAtSize(w,z)>W-M-x){let k=w.length;while(k>1&&F.widthOfTextAtSize(w.slice(0,k),z)>W-M-x)k--;if(cur){line(cur,z,c,x);cur=''}line(w.slice(0,k),z,c,x);w=w.slice(k)}const s=cur?cur+' '+w:w;if(cur&&F.widthOfTextAtSize(s,z)>W-M-x){line(cur,z,c,x);cur=w}else cur=s}if(cur)line(cur,z,c,x)}};
    if(notes.length){pg=null;para('My comments',20);y-=8;notes.forEach((p,i)=>{if(y<M+70)pg=null;const at=p.hl?.[0]?.p,c=(p.cats||[]).map(name).filter(Boolean).join('; ');para(`${i+1}. `+(p.page||at?'Page '+(p.page||at):p.kind==='note'?'Note':'')+(c?', '+c:''),10,soft);if(p.kind==='note')para(p.text,11.5,ink1,M+14);else{para('“'+p.text.replace(/\s+/g,' ').slice(0,400)+(p.text.length>400?'...':'')+'”',10,soft,M+14)}if(p.note)para(p.note,11.5,ink1,M+14);y-=9})}
    if(words.length){pg=null;para('My words',20);y-=8;for(const w of[...words].sort((a,b)=>String(a.word).localeCompare(String(b.word)))){para(w.word+(w.kind?' ('+w.kind+')':''),11.5);const t=[w.mine||w.def,w.uz].filter(Boolean).join(' / ');if(t)para(t,10,soft,M+14);y-=4}}
    return doc.save()}})();
// what belongs to one paper, from a function that lists a collection as [id, document]
const marksOf=(ref,list)=>{const pick=(c,f)=>list(c).filter(([,x])=>f(x)).map(([id,x])=>({id,...x}));return{marks:pick('marks',m=>m.ref===ref),ink:pick('ink',k=>k.ref===ref&&k.p),passages:pick('passages',p=>p.ref===ref&&(p.hl||p.note||p.kind==='note')),words:pick('words',w=>(w.spots||[]).some(s=>s.ref===ref)).map(w=>({...w,spots:w.spots.filter(s=>s.ref===ref)}))}};
// changes only when something that is drawn changes
const marksSig=d=>{const s=JSON.stringify([1,d.marks.map(m=>[m.id,m.hl,m.color,m.u,m.e]),d.ink.map(k=>[k.id,k.p,k.strokes]),d.passages.map(p=>[p.id,p.hl,p.text,p.note,p.page,p.cats,p.marks]),d.words.map(w=>[w.id,w.word,w.kind,w.mine||w.def,w.uz,w.spots])]);let a=0x811c9dc5,b=5381;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619)>>>0;b=(Math.imul(b,33)+c)>>>0}return s==='[1,[],[],[],[]]'?'':a.toString(36)+b.toString(36)+s.length.toString(36)};
if(typeof module!=='undefined')module.exports={stampPdf,marksOf,marksSig};
