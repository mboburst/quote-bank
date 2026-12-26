// Spelling and grammar on this device. Two small models work together:
// bert (DistilBERT) says how well a word fits in its sentence. With the other readings of the ink it finds words that were read or spelled wrongly.
// enc and dec (T5) write the sentence once more without mistakes. The rules below take from it only small changes that are clearly better.
const low=s=>s.toLowerCase().replace(/[’‘]/g,"'"),flatA=s=>s.normalize('NFD').replace(/\p{M}/gu,''),bare=s=>low(s).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'');
export function lev(a,b,max=9){if(Math.abs(a.length-b.length)>max)return max+1;let p=Array.from({length:b.length+1},(_,j)=>j),pp;for(let i=1;i<=a.length;i++){const q=[i];let m=i;for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]?1:0));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,pp[j-2]+1);q.push(v);if(v<m)m=v}if(m>max)return max+1;pp=p;p=q}return p[b.length]}

/* ---------- word pieces ---------- */
export function bertCut(txt){const id=new Map(txt.split('\n').map((t,i)=>[t,i])),seen=new Map;
  const one=w=>{const out=[];for(let i=0;i<w.length;){let j=w.length,t;for(;j>i;j--){t=id.get((i?'##':'')+w.slice(i,j));if(t!==undefined)break}if(j<=i)return[1];out.push(t);i=j}return out};
  return s=>{let r=seen.get(s);if(r)return r;r=(flatA(low(s)).match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)||[]).flatMap(one);if(seen.size>9000)seen.clear();seen.set(s,r);return r}}
export function t5Cut(txt){const T=[],id=new Map,sc=[];txt.split('\n').forEach((l,i)=>{const k=l.lastIndexOf(' ');T.push(l.slice(0,k));sc.push(+l.slice(k+1));if(i>2)id.set(l.slice(0,k),i)});const len=Math.max(...T.map(t=>t.length)),BAD=Math.min(...sc)-10;
  return{cut(s){const c=[...'▁'+s.normalize('NFKC').replace(/[’‘]/g,"'").trim().replace(/\s+/g,'▁')],n=c.length,b=new Float64Array(n+1).fill(-1e9),from=new Int32Array(n+1),k=new Int32Array(n+1);b[0]=0;
      for(let i=0;i<n;i++){let t='';for(let j=i;j<Math.min(n,i+len);j++){t+=c[j];const x=id.get(t),v=x!==undefined?b[i]+sc[x]:j===i?b[i]+BAD:-1e9;if(v>b[j+1]){b[j+1]=v;from[j+1]=i;k[j+1]=x??2}}}
      const o=[];for(let i=n;i>0;i=from[i])if(!(k[i]===2&&o.at(-1)===2))o.push(k[i]);return[...o.reverse(),1]},
    text:l=>l.filter(i=>i>1).map(i=>i===2?'\u0001':T[i]).join('').replace(/▁/g,' ').trim(),has:s=>id.has(s)}}

/* ---------- the list of words ---------- */
export function wordList(){const has=new Map,by=new Map;const add=(w,v=-10)=>{if(!has.has(w)){const l=by.get(w.length)||[];l.push(w);by.set(w.length,l)}if(!(has.get(w)>v))has.set(w,v)};
  return{add,has:w=>has.has(w),rare:w=>has.get(w)<-17,load(txt){for(const l of txt.split('\n')){const w=l.split(' '),v=+w[0];for(let i=1;i<w.length;i++)add(w[i],v)}},
    // words that look like w, with a cost for each letter that differs
    near(w){const max=w.length<5?1:2,out=[];for(let n=w.length-max;n<=w.length+max;n++)for(const x of by.get(n)||[]){const d=lev(w,x,max);if(d<=max)out.push([x,-4.5*d-(x[0]!==w[0]?3:0)+.35*has.get(x)])}return out.sort((a,b)=>b[1]-a[1]).slice(0,14)}}}
// a word that is written differently in Britain and America is not a mistake
const spell=w=>w.replace(/our/g,'or').replace(/is(e|ed|es|ing|er|ers|ations?)$/,'iz$1').replace(/ys(e|ed|es|ing)$/,'yz$1').replace(/ll/g,'l').replace(/re(s?)$/,'er$1').replace(/ae|oe/g,'e').replace(/mme(s?)$/,'m$1').replace(/ogue(s?)$/,'og$1').replace(/enc(e|es)$/,'ens$1').replace(/t(ed|ing)$/,'$1').replace(/wards$/,'ward');

const F=new Set('a an the of in on at to for from by with is are was were be been being has have had do does did it its this these that those and or as than there their they which who not can will would could should may might much many more most'.split(' '));
// changes that would turn the meaning around: can't and can, increase and decrease, import and export, stable and unstable
const NOT=/^(not|no|nor|none|never|neither|without|cannot|less|least|fewer|few)$|n['’]?t$/,PRE=/^(in|de|un|im|ex|dis|mis|non|over|under|ir|il|anti|pre|post|sub|super|pro|re|up|down|out|en|inter|intra)(?=\p{L}{3})/u,no=l=>l.filter(w=>NOT.test(w)&&!/^(went|want|sent|meant|spent|lent|bent|rent|cent|tent|vent|dent|dont|plant|grant|point|joint|print|paint|hunt|front|count|amount|account|mount|unit|.{2,}(ant|ent|int|unt|ont))$/.test(w));
export const flips=(a,b)=>{const x=a.map(low),y=b.map(low),z=l=>no(l).map(w=>w.replace(/['’]/,'')).sort().join(' ');if(z(x)!==z(y)&&x.join('').replace(/'/g,'')!==y.join('').replace(/'/g,''))return true;return x.length===1&&y.length===1&&x[0]!==y[0]&&[x[0],y[0]].some(w=>PRE.test(w))&&(x[0].replace(PRE,'')===y[0].replace(PRE,'')||x[0].replace(PRE,'')===y[0]||y[0].replace(PRE,'')===x[0])};
const BIG=/\p{Lu}/u,ODD=/[^\p{L}'’]/u,END=/[.?!]/;
const stem=w=>w.replace(/(ies|es|s|ed|ing|d|y|e)$/,'');
// Set on 480 sentences of learners of English and 300 of published abstracts: of the changes that pass, 9 in 10 hit a real mistake.
// how much better a change must be before it is made. 99 is never. a, b: lists of words; first: at the start of a sentence
export function need(a,b,first,list){const j=[...a,...b].join('');if(ODD.test(j)||!a.length&&!b.length)return 99;if(a.some((w,i)=>BIG.test(w)&&!(first&&i===0&&/^\p{Lu}\p{Ll}*$/u.test(w))))return 99;if(!first&&b.some(w=>BIG.test(w)))return 99;if([...a,...b].some(w=>/['’]s?$/.test(w))||flips(a,b))return 99;
  const x=a.map(low),y=b.map(low);if(x.join(' ')===y.join(' '))return 99;if(first&&(!a.length||b.length!==a.length))return 99;
  if(!a.length)return b.length>1||!F.has(y[0])?99:/^(the|an?)$/.test(y[0])?4:2.5;if(!b.length)return x.length===1&&F.has(x[0])?3:99;if(a.length>2||b.length>2)return 99;
  const like=(p,q)=>1-lev(p,q)/Math.max(p.length,q.length);
  if(x.length===1&&y.length===1){const[p,q]=[x[0],y[0]];if(list?.(p)&&spell(p)===spell(q))return 99;if(F.has(p)&&F.has(q))return 2.5;const s=like(p,q),un=list&&!list(p);if(list&&!list(q))return 99;if(un)return s>=.65?0:99;if(p.length>2&&stem(p)===stem(q))return .3;return s>=.6||p.slice(0,4)===q.slice(0,4)&&Math.abs(p.length-q.length)<5?2.5:99}
  const c=x.filter(w=>!y.includes(w)),e=y.filter(w=>!x.includes(w));if([...c,...e].every(w=>F.has(w)))return 3.5;if(x.join('')===y.join(''))return 3;return c.length===1&&e.some(w=>like(c[0],w)>=.6)&&e.every(w=>F.has(w)||like(c[0],w)>=.6)?3.5:99}
// the places where two lists differ, as [from, to, new words]
export function differ(a,b){const n=a.length,m=b.length,t=Array.from({length:n+1},()=>new Uint16Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)t[i][j]=a[i]===b[j]?t[i+1][j+1]+1:Math.max(t[i+1][j],t[i][j+1]);const o=[];let i=0,j=0;while(i<n||j<m){if(i<n&&j<m&&a[i]===b[j]){i++;j++;continue}const i0=i,j0=j;while((i<n||j<m)&&!(i<n&&j<m&&a[i]===b[j]))if(j>=m||i<n&&t[i+1][j]>=t[i][j+1])i++;else j++;o.push([i0,i,b.slice(j0,j)])}return o}

/* ---------- the two readers. net.bert(ids[][], places[][2]), net.enc(ids), net.dec(ids[][], hidden, count, places) give raw numbers ---------- */
const soft=(d,o,n)=>{let m=-1e9,s=0;for(let i=0;i<n;i++)if(d[o+i]>m)m=d[o+i];for(let i=0;i<n;i++)s+=Math.exp(d[o+i]-m);return m+Math.log(s)};
export function fixer(net,cb,ct,list){const[CLS,SEP,MASK]=[2,3,4],known=w=>{const b=bare(w).replace(/'s?$/,'');return list.has(b)||list.has(bare(w))||[[/s$/,''],[/es$/,''],[/ies$/,'y'],[/ed$/,''],[/ed$/,'e'],[/ied$/,'y'],[/ing$/,''],[/ing$/,'e'],[/ly$/,''],[/^(?:non|re|pre|un|inter|intra|sub|multi|over|under|co)-?/,'']].some(([x,y])=>{const t=b.replace(x,y);return t!==b&&t.length>3&&list.has(t)&&!list.rare(t)})};
  // text in another language is left alone
  const alien=U=>{const l=U.filter(u=>!u.lock&&/^\p{Ll}{3,}/u.test(u.w));return l.length>4&&l.filter(u=>!known(u.w)).length/l.length>(l.some(u=>u.alts?.length)?.5:.34)};
  // U: [{w, m, lock, alts:[[word,score]]}]. places: the words to judge. Gives [place, new word]
  async function words(U,places){if(alien(U))return[];const out=[],cur=U.map(u=>u.w),jobs=[];for(const i of places){const u=U[i];if(u.lock||/\d/.test(u.w)||u.w.length>1&&!/\p{Ll}/u.test(u.w))continue;const o=low(u.w),k=known(u.w),name=BIG.test(u.w)&&i>0&&!END.test(U[i-1].m)&&!k;let c;
      if(u.alts?.length>1){const top=u.alts[0][1];c=u.alts.filter(a=>a[1]>top-9&&(list.has(bare(a[0]))||low(a[0])===o)).map(a=>[a[0],a[1]-top]);if(!c.some(a=>low(a[0])===o))c.unshift([u.w,0]);if(name&&!u.alts.some(a=>a[1]>top-4&&low(a[0])!==o))continue}
      else c=[[u.w,0]];
      const rare=k&&list.rare(bare(u.w));if((!k||rare)&&!name&&/^[\p{L}'’]{3,}$/u.test(bare(u.w))){const seen=new Set(c.map(a=>low(a[0])));for(const[w,v]of list.near(bare(u.w)))if(!seen.has(w))c.push([w,v+(u.alts?-3:rare?1:4)])}if(c.length<2)continue;c=c.slice(0,14);const by=new Map;for(const a of c){const q=cb(a[0]);if(q.length<6)(by.get(q.length)||by.set(q.length,[]).get(q.length)).push([a,q])}jobs.push({i,o,c,by,name})}
    const A=[],P=[];const flush=async()=>{if(!A.length)return;const pos=[];A.forEach((x,b)=>{for(let k=0;k<x.n;k++)pos.push([b,x.at+k])});const{data,V}=await net.bert(A.map(x=>x.ids),pos);let r=0;for(const x of A){const z=Array.from({length:x.n},(_,k)=>soft(data,(r+k)*V,V));for(const[a,q]of x.l)a[2]=q.reduce((s,t,k)=>s+data[(r+k)*V+t]-z[k],0);r+=x.n}A.length=0};
    for(const j of jobs){let a=Math.max(0,j.i-34),b=Math.min(U.length,j.i+20);const piece=k=>cb(cur[k]+(U[k].m||'')),L=[],R=cb(U[j.i].m||'').slice();for(let k=a;k<j.i;k++)L.push(...piece(k));for(let k=j.i+1;k<b;k++)R.push(...piece(k));if(b===U.length&&!END.test(U.at(-1).m||''))R.push(...cb('.'));for(const[n,l]of j.by){A.push({n,l,at:L.length+1,ids:[CLS,...L,...Array(n).fill(MASK),...R,SEP]});if(A.length>=8)await flush()}}await flush();
    for(const j of jobs){const me=j.c.find(a=>low(a[0])===j.o)||j.c[0],v=a=>a[1]+.5*(a[2]??-30);let best=me;for(const a of j.c)if(v(a)>v(best))best=a;if(best!==me&&flips([me[0]],[best[0]])&&best[1]-me[1]<-2)best=me;if(best!==me&&v(best)-v(me)>(known(me[0])?2:U[j.i].alts?.length?.5:1.2)){const w=U[j.i].w,to=/^\p{Lu}/u.test(w)?best[0][0].toUpperCase()+best[0].slice(1):j.i&&!END.test(U[j.i-1].m||'')?low(best[0]):best[0];if(spell(bare(to))!==spell(bare(w))||!known(w))out.push([j.i,to])}}return out}
  // one sentence. Gives [from, to, new words] in the numbers of its words
  async function sentence(S){const T=S.map(u=>u.w.replace(/[’‘]/g,"'")),text=(t,m=S)=>t.map((w,i)=>w+(m[i].m||'')).join(' ');if(S.length<4||S.length>70||alien(S))return[];const src=ct.cut(text(T)),h=await net.enc(src);
    const y=[0],mx=Math.min(110,src.length+10);for(;;){const{data,V}=await net.dec([y],h,src.length,[y.length-1]);let k=0;for(let i=1;i<V;i++)if(data[i]>data[k])k=i;if(k===1||y.length>mx)break;y.push(k)}if(y.length>mx)return[];
    const B=ct.text(y).split(' ').map(w=>w.replace(/^[(\["“]+|[)\]"”.,;:?!]+$/g,'')).filter(Boolean),E=differ(T,B).flatMap(e=>{const[a,b,l]=e;return b-a===l.length&&l.length>1?l.map((w,k)=>[a+k,a+k+1,[w]]):[e]});
    const C=[];for(const[a,b,l]of E){if(S.slice(a,b).some(u=>u.lock)||S.slice(a,b-1).some(u=>u.m)||l.join('').includes('\u0001'))continue;if(!l.length&&(b<S.length&&S[b-1].m||a===0))continue;if(a===b&&a>0&&(S[a-1].cited||!S[a]||/[,;:.]/.test(S[a-1].m||'')&&S[a-1].lock))continue;if(/^(data|media)$/i.test(T[a-1]||'')&&/^(is|was|has|does|\p{Ll}+s)$/u.test(l[0]||''))continue;const n=need(T.slice(a,b),l,a===0,known);if(n<99)C.push({a,b,l,n})}if(!C.length)return[];
    // each change alone must make the sentence clearly more likely
    const whole=c=>{const t=[],m=[];S.forEach((u,i)=>{if(c&&i===c.a){c.l.forEach((w,k)=>{t.push(w);m.push({m:k===c.l.length-1&&c.b>c.a?S[c.b-1].m:''})})}if(!c||i<c.a||i>=c.b){t.push(T[i]);m.push(u)}});return ct.cut(text(t,m))};
    const Y=[null,...C].map(whole),n=Math.max(...Y.map(l=>l.length)),sc=[];for(let i=0;i<Y.length;i+=6){const q=Y.slice(i,i+6),{data,V}=await net.dec(q.map(l=>[0,...l.slice(0,-1),...Array(n-l.length).fill(0)]),h,src.length,Array.from({length:n},(_,k)=>k));q.forEach((l,r)=>sc.push(l.reduce((s,t,k)=>{const o=(r*n+k)*V;return s+data[o+t]-soft(data,o,V)},0)))}
    C.forEach((c,i)=>{c.d=sc[i+1]-sc[0]});return C.filter(c=>c.d>c.n).map(c=>[c.a,c.b,c.l])}
  return{words,sentence,known}}
