// Does the work of biber for one draft: reads the .bcf that biblatex writes and the .bib files, and returns the .bbl.
// The rules (field types, sorting, name limits, changes of entry types) all come from the .bcf, so any biblatex style works.
// Not covered: sets, related entries, extended name format. bblBuild(bcf, bib) → {bbl, notes:[text]}
(g=>{const S='\u{10FFFD}',unx=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const at=(s,n)=>{const m=new RegExp(`(?:^|\\s)${n}="([^"]*)"`).exec(s);return m?unx(m[1]):undefined};
const each=(s,t)=>[...s.matchAll(new RegExp(`<bcf:${t}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</bcf:${t}>)`,'g'))].map(m=>({a:m[1]||'',t:m[2]||''}));

/* ---- the .bib file */
const MON={jan:'1',feb:'2',mar:'3',apr:'4',may:'5',jun:'6',jul:'7',aug:'8',sep:'9',oct:'10',nov:'11',dec:'12'};
const ACC={'`':'\u0300',"'":'\u0301','^':'\u0302','~':'\u0303','=':'\u0304',u:'\u0306','.':'\u0307','"':'\u0308',r:'\u030a',H:'\u030b',v:'\u030c',c:'\u0327',k:'\u0328',d:'\u0323',b:'\u0331'},LET={l:'ł',L:'Ł',o:'ø',O:'Ø',ss:'ß',ae:'æ',AE:'Æ',oe:'œ',OE:'Œ',aa:'å',AA:'Å',i:'ı',j:'ȷ'};
const decode=s=>s.includes('\\')?s.replace(/\\([`'^~=."])\s*(?:\{\s*(\\[ij]|\p{L})\s*\}|(\\[ij](?![A-Za-z])|\p{L}))|\\([uvHrckdb])(?:\s*\{\s*(\\[ij]|\p{L})\s*\}|\s+(\p{L}))/gu,(m,a,x,y,b,z,w)=>{const c=(x||y||z||w).replace('\\','');return(c+ACC[a||b]).normalize('NFC')}).replace(/\{\\(l|L|o|O|ss|ae|AE|oe|OE|aa|AA|i|j)\s*\}|\\(l|L|o|O|ss|ae|AE|oe|OE|aa|AA)(?:\{\}|\s+|(?![A-Za-z]))/g,(m,a,b)=>LET[a||b]).replace(/\{(\p{L}\p{M}*)\}/gu,(m,a)=>/[^\x00-\x7f]/.test(a)?a:m):s.normalize('NFC');
function readBib(s,notes){const E=new Map,str={...MON};let i=0;const n=s.length,ws=()=>{while(i<n&&/\s/.test(s[i]))i++},line=()=>s.slice(0,i).split('\n').length;
  const word=()=>{const a=i;while(i<n&&!/[\s,{}()=#"%]/.test(s[i]))i++;return s.slice(a,i)};
  const value=()=>{let out='';for(;;){ws();if(s[i]==='{'||s[i]==='"'){const q=s[i++];let d=0;const a=i;for(;i<n;i++){const c=s[i];if(c==='\\'){i++;continue}if(q==='{'?c==='}'&&!d:c==='"'&&!d)break;if(c==='{')d++;else if(c==='}')d--}if(i>=n)throw Error('open');out+=s.slice(a,i++)}else{const w=word();if(!w)throw Error('value');out+=/^\d+$/.test(w)?w:str[w.toLowerCase()]??''}ws();if(s[i]!=='#')return out.replace(/\s+/g,' ').trim();i++}};
  while((i=s.indexOf('@',i))>=0){const ls=s.lastIndexOf('\n',i)+1;if(/^\s*%/.test(s.slice(ls,i))){i++;continue}i++;const t=word().toLowerCase(),L=line();ws();if(!t||!/[{(]/.test(s[i]||''))continue;if(t==='comment'){i++;continue}i++;let key='';
    try{ws();if(t==='preamble'){value();continue}if(t==='string'){const k=word().toLowerCase();ws();i++;str[k]=value();continue}
      const a=i;while(i<n&&!/[,}\s]/.test(s[i]))i++;key=s.slice(a,i);const f={};for(;;){ws();while(s[i]===','){i++;ws()}if(i>=n)throw Error('open');if(/[})]/.test(s[i])){i++;break}const k=word().toLowerCase();ws();if(!k||s[i]!=='=')throw Error('field');i++;const v=value();if(v!=='')f[k]=v}
      if(E.has(key))notes.push(`references.bib: “${key}” is there twice. The first one is used.`);else E.set(key,{key,type:t,f})}
    catch(e){notes.push(`references.bib, line ${L}: the entry “${key}” is not complete. Check its braces and commas.`)}}
  return E}

/* ---- names */
const cut=(s,re)=>{const out=[];let d=0,a=0;for(let i=0;i<s.length;i++){const c=s[i];if(c==='\\'){i++;continue}if(c==='{')d++;else if(c==='}')d--;else if(!d){re.lastIndex=i;const m=re.exec(s);if(m){out.push(s.slice(a,i));i+=m[0].length-1;a=i+1}}}out.push(s.slice(a));return out.map(x=>x.trim())};
const inits=w=>w.flatMap(x=>{if(!/^\{.+\}$/.test(x)&&/[^{]\p{Dash}[^}]/u.test(x))return[inits(x.split(/\p{Dash}/u)).join('-')];x=x.replace(/^\{+/,'');return[[...new Intl.Segmenter().segment(x)][0]?.segment||'']});
const noinit=(s,no)=>{for(const r of no)s=s.replace(r,'');return s.replace(/\\[A-Za-z]+\s*(\{([^}]*)?\})?/g,(m,a,b)=>b??'').replace(/^\{\}$/,'')};
const joinw=w=>w.reduce((s,x,i)=>i?s+(/\p{Lu}\p{M}*\.$/u.test(w[i-1])?'\\bibnamedelimi ':i===w.length-1||i===1&&[...w[0]].length<3?'\\bibnamedelima ':'\\bibnamedelimb ')+x:x,'');
const part=(w,no)=>w.length?{s:w.join(' '),d:joinw(w),i:inits(w.map(x=>noinit(x,no)).filter(Boolean))}:null;
const low=x=>{const y=x.replace(/\{.*?\}/g,m=>/^\{\\/.test(m)?m:'').replace(/\\[A-Za-z]+/g,'').replace(/[^\p{L}]/gu,'');return/^\p{Ll}/u.test(y)};
function names(v,no){const parts=cut(v,/\s+and\s+/iy),N=[];let more=false;for(const p of parts){if(!p)continue;if(/^others$/i.test(p)){more=true;continue}
    const c=cut(p,/,/y);let von=[],fam=[],giv=[],suf=[];const W=s=>cut(s,/[\s~]+/y).filter(Boolean);
    if(c.length===1){const w=W(p);if(w.length===1)fam=w;else{let a=w.findIndex((x,i)=>i<w.length-1&&low(x));if(a<0){giv=w.slice(0,-1);fam=w.slice(-1)}else{let z=a;for(let i=a;i<w.length-1;i++)if(low(w[i]))z=i;giv=w.slice(0,a);von=w.slice(a,z+1);fam=w.slice(z+1)}}}
    else{const w=W(c[0]);let z=-1;for(let i=0;i<w.length-1;i++)if(low(w[i]))z=i;else if(z<i-1||z<0)break;von=w.slice(0,z+1);fam=w.slice(z+1);if(c.length>2){suf=W(c[1]);giv=W(c[2])}else giv=W(c[1])}
    N.push({family:part(fam,no),given:part(giv,no),prefix:part(von,no),suffix:part(suf,no)})}
  N.more=more;return N}

/* ---- the whole */
const hash=s=>{let a=5381,b=52711;for(const c of s){const x=c.codePointAt(0);a=Math.imul(a,33)^x;b=Math.imul(b,31)+x|0}return(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')};
const plain=s=>s.replace(/\\[A-Za-z]+\s*/g,'').replace(/\\(.)/g,'$1').replace(/[{}]/g,'').replace(/~/g,' ').trim();
function bblBuild(bcf,bib){const notes=[],src=readBib(bib,notes);
  const O={},per={};for(const o of each(bcf,'options')){if(at(o.a,'component')!=='biblatex')continue;const ty=at(o.a,'type'),T=ty==='global'?O:per[ty]??={};for(const x of each(o.t,'option')){const k=/<bcf:key>(.*?)<\/bcf:key>/.exec(x.t)?.[1],v=each(x.t,'value');if(k)T[k]=at(x.a,'type')==='multivalued'?v.map(y=>({v:unx(y.t),str:at(y.a,'type')==='string'})):unx(v[0]?.t??'')}}
  const opt=(k,t)=>per[t]?.[k]??O[k],num=(k,t,d)=>+(opt(k,t)??d);
  const DM={};for(const f of each(/<bcf:fields>([\s\S]*?)<\/bcf:fields>/.exec(bcf)?.[1]||'','field'))DM[f.t]={list:at(f.a,'fieldtype')==='list',type:at(f.a,'datatype'),skip:at(f.a,'skip_output')==='true',xsv:at(f.a,'format')==='xsv'};
  const rx=(s,f='gu')=>{try{return new RegExp(s.replace(/\\A/g,'^').replace(/\\z/gi,'$').replace(/General_Category=/g,''),f)}catch{try{return new RegExp(s,f.replace('u',''))}catch{return/(?!)/g}}};
  const nos=t=>each(bcf,t).map(x=>({f:at(x.a,'field'),r:rx(at(x.a,'value')||'(?!)')})),nosort=nos('nosort'),noinits=nos('noinit').map(x=>x.r);
  const setn=new Set(Object.keys(DM).filter(k=>DM[k].type==='name'));
  const forsort=(s,f)=>{for(const x of nosort)if(x.f===f||x.f==='setnames'&&setn.has(f)||x.f==='settitles'&&/title$/.test(f))s=s.replace(x.r,'');return plain(s)};
  // changes of types and fields that the style asks for
  const maps=each(bcf,'maps').flatMap(M=>each(M.t,'map').map(m=>({ty:each(m.t,'per_type').map(x=>x.t.toLowerCase()),not:each(m.t,'per_nottype').map(x=>x.t.toLowerCase()),st:[...m.t.matchAll(/<bcf:map_step([^>]*?)\/?>/g)].map(x=>x[1])})));
  const change=e=>{for(const m of maps){if(m.ty.length&&!m.ty.includes(e.type)||m.not.includes(e.type))continue;let mem=[];const sub=s=>s.replace(/\$(\d)/g,(x,k)=>(mem[k]??'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),val=s=>s.replace(/\$(\d)/g,(x,k)=>mem[k]??'');
      for(const s of m.st){const A=k=>at(s,'map_'+k),fin=A('final')==='1';let ok=true;
        if(A('type_source')){ok=e.type===A('type_source').toLowerCase();if(ok&&A('type_target'))e.type=A('type_target').toLowerCase()}
        else if(A('notfield')){ok=!(A('notfield').toLowerCase()in e.f)}
        else if(A('field_source')){const k=A('field_source').toLowerCase(),v=k==='entrykey'?e.key:k==='entrytype'?e.type:e.f[k];ok=v!=null;const re=A('match')??A('matchi');if(ok&&re!=null){const r=rx(sub(re),A('matchi')!=null?'iu':'u'),q=r.exec(v);ok=!!q;if(q){mem=q;if(A('replace')!=null)e.f[k]=v.replace(rx(sub(re),'gu'),val(A('replace')))}}
          if(ok&&A('notmatch')!=null&&rx(A('notmatch'),'u').test(v))ok=false;
          if(ok&&A('field_target')){const t=A('field_target').toLowerCase();if(!(t in e.f)||A('overwrite')==='1'){e.f[t]=v;delete e.f[k]}}}
        else if(A('field_set')){const k=A('field_set').toLowerCase();if(A('null')==='1')delete e.f[k];else if(!(k in e.f)||A('overwrite')==='1')e.f[k]=val(A('field_value')??'');else if(A('append')==='1')e.f[k]+=val(A('field_value')??'')}
        if(!ok&&fin)break}}};
  const made=new Map;const entry=k=>{if(made.has(k))return made.get(k);const s=src.get(k);if(!s){made.set(k,null);return null}const e={key:k,type:s.type,f:{...s.f}};made.set(k,e);
    if(e.f.crossref&&src.has(e.f.crossref)&&e.f.crossref!==k){const p=src.get(e.f.crossref).f,inn=/^in|supp|bookin/.test(e.type);for(const[a,v]of Object.entries(p)){if(/^(crossref|xref|ids|options|label|shorthand|keywords|sortkey|entryset)$/.test(a))continue;const b=inn&&/^(sub)?title(addon)?$/.test(a)?'book'+a:a;if(!(b in e.f))e.f[b]=v}}
    change(e);
    e.N={};for(const f in e.f)if(DM[f]?.type==='name'){e.N[f]=names(decode(e.f[f]),noinits);if(!e.N[f].length)delete e.N[f]}else if(!/^(uri|verbatim)$/.test(DM[f]?.type))e.f[f]=decode(e.f[f]);
    // dates
    e.d={};if(!e.f.date&&e.f.year){if(/^\d{1,4}$/.test(e.f.year)){e.d.year=+e.f.year+'';const m=e.f.month&&(MON[e.f.month.slice(0,3).toLowerCase()]||/^\d{1,2}$/.test(e.f.month)&&+e.f.month+'');if(m)e.d.month=m;e.era=0}else e.d.year=e.f.year}
    for(const k of['date','origdate','eventdate','urldate']){const v=e.f[k],q=k.slice(0,-4);if(!v)continue;e.eras??=[];const[a,b]=v.replace(/[?~%]/g,'').split('/'),r=/^(-?\d{4})(?:-(\d\d))?(?:-(\d\d))?(?:T.*)?$/;const x=r.exec(a),y=b!=null&&r.exec(b);if(!x){notes.push(`references.bib: the ${k} of “${e.key}” (${v}) is not a date that LaTeX knows.`);continue}
      const put=(p,z)=>{e.d[p+'year']=+z[1]+'';if(z[2]){if(+z[2]>20)e.d[p+'yeardivision']={21:'spring',22:'summer',23:'autumn',24:'winter'}[+z[2]]||'';else e.d[p+'month']=+z[2]+''}if(z[3])e.d[p+'day']=+z[3]+''};put(q,x);if(y){put(q+'end',y);e.eras.push(q+'end')}else if(b==='')e.d[q+'endyear']='';e.eras.push(q)}
    const T=e.type,ln=(opt('labelnamespec',T)||[]).find(x=>e.N[x.v]&&opt('use'+x.v,T)!=='0'),lt=(opt('labeltitlespec',T)||[]).find(x=>e.f[x.v]);e.ln=ln?.v;e.lt=lt?.v;
    if(num('labeldateparts',T,0)||num('labeldate',T,0))for(const x of opt('labeldatespec',T)||[]){if(x.str){e.ls=x.v;break}if(/date$/.test(x.v)){const q=x.v.slice(0,-4);if(e.d[q+'year']!=null){e.ly=e.d[q+'year']+(e.d[q+'endyear']!=null?'/'+e.d[q+'endyear']:'');e.ls=q;break}}else if(x.v==='year'?e.d.year!=null:e.f[x.v]){e.ly=x.v==='year'?e.d.year:e.f[x.v];e.ls=x.v==='year'?'':x.v;break}}
    return e};

  let out=`% $ biblatex auxiliary file $\n% $ biblatex bbl format version ${bcf.match(/controlfile version="3\.10"/)?'3.2':'3.3'} $\n% Do not modify the above lines!\n%\n% Written by Quote bank in place of biber.\n%\n\\begingroup\n\\makeatletter\n\\@ifundefined{ver@biblatex.sty}\n  {\\@latex@error\n     {Missing 'biblatex' package}\n     {The bibliography requires the 'biblatex' package.}\n      \\aftergroup\\endinput}\n  {}\n\\endgroup\n\n`;
  const lists=[...bcf.matchAll(/<bcf:datalist\s([^>]*?)>([\s\S]*?)<\/bcf:datalist>/g)].map(m=>m[1]);
  const TP=Object.fromEntries(each(bcf,'sortingtemplate').map(t=>[at(t.a,'name'),each(t.t,'sort').map(s=>({fin:at(s.a,'final')==='1',desc:at(s.a,'sort_direction')==='descending',it:each(s.t,'sortitem').map(x=>({f:unx(x.t),lit:at(x.a,'literal')==='1',w:at(x.a,'substring_width'),side:at(x.a,'substring_side')}))}))]));
  const VIS=Object.fromEntries(each(bcf,'sortingnamekeytemplate').map(t=>[at(t.a,'name'),at(t.a,'visibility')]));
  const LOC={british:'en-GB',english:'en-GB',american:'en-US',USenglish:'en-US',polish:'pl',russian:'ru',ngerman:'de',german:'de',french:'fr',ukrainian:'uk',spanish:'es',italian:'it',turkish:'tr'};let col;try{col=new Intl.Collator(LOC[O.sortlocale]||'en-GB',{ignorePunctuation:false})}catch{col=new Intl.Collator('en-GB')}
  for(const sec of each(bcf,'section')){const no=at(sec.a,'number');let ks=[];const order={};for(const c of each(sec.t,'citekey')){const k=unx(c.t);if(k==='*')ks.push(...src.keys());else ks.push(k)}ks=[...new Set(ks)];const miss=ks.filter(k=>!entry(k)),E=ks.map(entry).filter(Boolean);ks.forEach((k,i)=>order[k]=i);for(const k of miss)notes.push(`The source “${k}” is cited, but it is not in references.bib.`);
    /* names that must be told apart */
    const st=new Map,str=n=>{if(st.has(n))return st.get(n);const b=(opt('useprefix')==='1'&&n.prefix?n.prefix.s:'')+(n.family?.s||''),un=O.uniquename||'false',r=[b],lv=[null];if(/init|full/.test(un))for(const p of['given','suffix'])if(n[p]){const l=r.at(-1);r.push(l+n[p].i.join(''));lv.push([p,1]);if(/full/.test(un)){r.push(l+n[p].s);lv.push([p,2])}}const x={b,r,lv,key:r.join(S)};st.set(n,x);return x};
    const UL=new Map,UN=new Map,UA=new Map,Lb=E.filter(e=>e.ln),L=e=>e.N[e.ln];
    const uq=O.uniquename||'false',uql=O.uniquelist||'false',maxc=e=>num('maxcitenames',e.type,3),minc=e=>num('mincitenames',e.type,1);
    const seen=(e,i,n)=>/^all/.test(uq)||UL.get(e)&&i+1<=UL.get(e)||n.more||n.length<=maxc(e)||i+1<=minc(e);
    if(uq!=='false'||uql!=='false')for(let pass=0;pass<12;pass++){let ch=false;const vis={},all={},min=e=>{const N=L(e),v=N.filter((n,i)=>seen(e,i,N));return v.map(n=>str(n).b).join(S)+(v.length<N.length||N.more?S+'et al':'')};
      const mk=e=>{const N=L(e),mm=/^min/.test(uq);return{sc:mm?min(e):'',k:mm?N.filter((n,i)=>seen(e,i,N)).map(n=>str(n).r.at(-1)).join(S):null}};
      for(const e of Lb){const N=L(e),{sc,k}=mk(e);N.forEach((n,i)=>{const x=str(n);for(const s of x.r){const q=sc+S+S+s;if(seen(e,i,N))(vis[q]??=new Set).add(k??x.key);(all[q]??=new Set).add(k??x.key)}})}
      for(const e of Lb){const N=L(e),{sc}=mk(e);N.forEach((n,i)=>{const x=str(n),pick=(T,M)=>{for(let j=0;j<x.r.length;j++)if(T[sc+S+S+x.r[j]]?.size===1)return j;return M.get(n)||0};const a=uq!=='false'&&seen(e,i,N)?pick(vis,UN):0,b=uq!=='false'?pick(all,UA):0;if((UN.get(n)||0)!==a)ch=true;UN.set(n,a);UA.set(n,b)})}
      if(pass&&!ch)break;ch=false;
      if(uql!=='false'){const key=e=>L(e).map(n=>{const x=str(n);return UA.get(n)?x.r[UA.get(n)]:x.b}),cnt={},fin={},my={};const K=new Map(Lb.map(e=>[e,key(e)]));for(const e of Lb){const k=K.get(e);for(let i=1;i<=k.length;i++){const q=k.slice(0,i).join(S);cnt[q]=(cnt[q]||0)+1}const f=k.join(S);fin[f]=(fin[f]||0)+1;if(uql==='minyear'&&k.length>maxc(e))((my[k.slice(0,minc(e)).join(S)]??={})[e.ly??'0']??=new Set).add(f)}
        for(const e of Lb){const k=K.get(e),max=maxc(e),mn=minc(e);let u=0;if(!(uql==='minyear'&&k.length>max&&(my[k.slice(0,mn).join(S)]?.[e.ly??'0']?.size||1)===1)){for(u=1;u<k.length;u++)if(cnt[k.slice(0,u).join(S)]===1)break;
            if(u<=1||k.length<=max||u<=mn&&mn!==k.length)u=0;else{const others=Lb.filter(o=>o!==e).map(o=>K.get(o)).filter(o=>o.join(S)!==k.join(S)),same=o=>{let i=0;while(i<k.length&&i<o.length&&o[i]===k[i])i++;return i};
              if(fin[k.join(S)]>1){const m=Math.max(0,...others.map(same).filter(i=>i>0));u=m?Math.min(k.length,m+1):0}
              else if(k.length>u&&!Lb.some(o=>{const q=K.get(o);return o!==e&&(uql!=='minyear'||(o.ly??'0')===(e.ly??'0'))&&q.length>=u&&q.slice(0,u-1).join(S)===k.slice(0,u-1).join(S)&&q[u-1]!==k[u-1]}))u--;
              if(u<=1)u=0}}
          if((UL.get(e)||0)!==u)ch=true;UL.set(e,u)}}
      if(!ch)break}
    const plur=num('pluralothers',null,0),shown=(e,f,kind)=>{const N=e.N[f],mx=num(`max${kind}names`,e.type,3),mi=Math.min(N.length,num(`min${kind}names`,e.type,1));let v=N.length>mx?(kind==='alpha'?mi:(f===e.ln&&UL.get(e))||mi):N.length;if(plur&&kind!=='alpha'&&N.length-v===1)v=N.length;return v};
    const lev=(n,p)=>{let m=0;const l=str(n).lv,u=UN.get(n)||0;for(let i=1;i<=u;i++)if(l[i][0]===p)m=l[i][1];return m};
    const hs=(N,v,un)=>hash(N.slice(0,v).map(n=>['family','given','prefix','suffix'].map(p=>un&&(p==='given'||p==='suffix')?(lev(n,p)?n[p]?.[lev(n,p)===1?'i':'s']:''):n[p]?.s||'').join('|')).join('&')+(v<N.length||N.more?'+':''));
    /* sorting */
    const sortval=(e,it,vt)=>{if(it.lit)return it.f;const f=it.f;if(f==='presort')return e.f.presort||each(bcf,'presort').find(x=>at(x.a,'type')===e.type)?.t||each(bcf,'presort').find(x=>!x.a)?.t||'mm';if(f==='citeorder')return order[e.key];if(f==='labelalpha')return e.la||'';if(f==='sortkey')return e.f.sortkey&&forsort(e.f.sortkey,f);if(f==='entrykey')return e.key;if(f==='labelyear')return e.ly;if(f==='labelname'?e.ln:e.N[f]){const k=f==='labelname'?e.ln:f;if(opt('use'+k,e.type)==='0')return;const N=e.N[k],v=shown(e,k,vt==='cite'?'cite':'sort');return N.slice(0,v).map(n=>[(opt('useprefix')==='1'&&n.prefix?n.prefix.s:'')+(n.family?.s||''),n.given?.s||'',n.suffix?.s||'',opt('useprefix')==='1'?'':n.prefix?.s||''].map(x=>forsort(x,'author'))).flat().concat(v<N.length?[S]:[])}if(setn.has(f))return;
      if(f==='labeltitle')return e.lt&&forsort(e.f[e.lt],'title');let v=e.d[f]??(f in e.d?'':undefined)??e.f[f];if(v==null)return;v=forsort(v,f);if(it.w)v=it.side==='right'?v.slice(-it.w):v.slice(0,it.w);return v};
    const cma=(a,b)=>{for(let i=0;i<a.length||i<b.length;i++){if(i>=a.length)return-1;if(i>=b.length)return 1;if(a[i]!==b[i]){if(a[i]===S)return 1;if(b[i]===S)return-1}const c=col.compare(a[i],b[i]);if(c)return c}return 0},isnum=x=>typeof x==='number'||typeof x==='string'&&/^-?\d+$/.test(x),cmp=(a,b)=>Array.isArray(a)||Array.isArray(b)?cma([].concat(a),[].concat(b)):isnum(a)&&isnum(b)?a-b:a===''&&isnum(b)?1:b===''&&isnum(a)?-1:col.compare(String(a),String(b));
    const sorted=(tn,vt)=>{const T=TP[tn]||[],rows=E.map(e=>{const r=[];let end=false;for(const s of T){if(end){r.push('');continue}let v;for(const it of s.it){v=sortval(e,it,vt);if(v!=null&&v!=='')break}r.push(v??'');if(s.fin&&v!=null&&v!=='')end=true}return{e,r}});return rows.sort((a,b)=>{for(let i=0;i<T.length;i++){const c=cmp(a.r[i],b.r[i]);if(c)return T[i].desc?-c:c}return order[a.e.key]-order[b.e.key]}).map(x=>({e:x.e,first:x.r.slice(2).concat(x.r[1]).find(v=>v!==''&&v!=null)}))};
    /* letters after the year, labels */
    const ctx=e=>{for(const c of opt('extradatecontext')||[{v:'labelname'}]){if(c.v==='labelname'&&e.ln)return e.nh;if(c.v==='labeltitle'&&e.lt)return e.f[e.lt]}return''};
    for(const e of E){if(e.ln){const N=L(e);e.nh=hs(N,shown(e,e.ln,'cite'),true);e.eh=hs(N,shown(e,e.ln,'cite'),false)}
      if(num('labelalpha',e.type,0)){const y=(e.ly||e.d.year||'').slice(-2);if(e.f.shorthand)e.la=e.f.shorthand;else if(e.f.label)e.la=e.f.label+y;else if(e.ln){const N=L(e),v=shown(e,e.ln,'alpha'),b=n=>plain((n.prefix&&opt('useprefix')==='1'?n.prefix.s:'')+(n.family?.s||'')).replace(/[^\p{L}\p{N}]/gu,'');e.la=(v===1?[...b(N[0])].slice(0,3).join(''):N.slice(0,v).map(n=>[...b(n)][0]||'').join(''))+(v<N.length||N.more?O.alphaothers??'+':'')+y}else e.la=y}}
    const many=(f)=>{const c={};for(const e of E){const k=f(e);if(k!=null)c[k]=(c[k]||0)+1}return c},Cx=many(e=>e.ls!=null&&num('labeldateparts',e.type,0)?ctx(e)+S+(e.ly??''):null),Cn=many(e=>e.nh),Ca=many(e=>e.la),prim={};for(const e of Lb){const n=L(e)[0];(prim[str(n).b]??=new Set).add(hs([n],1))}
    out+=`\n\\refsection{${no}}\n`;
    for(const l of lists){if(at(l,'section')!==no)continue;const ty=at(l,'type')||'entry';out+=`  \\datalist[${ty}]{${at(l,'name')}}\n`;const sn=at(l,'sortingnamekeytemplatename'),R=sorted(at(l,'sortingtemplatename'),VIS[sn]),nx={},nn={},na={};
      for(const{e,first}of R){const P=[],T=e.type,F=(k,v)=>P.push(`\\field{${k}}{${v}}`);
        for(const f of Object.keys(e.N)){if(DM[f].skip)continue;const N=e.N[f],lab=f===e.ln,ul=lab&&UL.get(e)||0;P.push(`\\name{${f}}{${N.length}}{${ul?'ul='+ul:''}}{%\n${N.map(n=>{const u=lab?UN.get(n)||0:0,q=['family','given','prefix','suffix'].filter(p=>n[p]).flatMap(p=>[`${p}={${n[p].d}}`,`${p}i={${n[p].i.map(x=>x.replace(/-/g,'\\bibinithyphendelim ')+'\\bibinitperiod').join('\\bibinitdelim ')}}`,...((p==='given'||p==='suffix'||p==='prefix'&&opt('useprefix')!=='1')&&lab&&uq!=='false'?[p+'un='+lev(n,p)]:[])]);return`        {{${lab&&uq!=='false'?`un=${u?str(n).lv[u][1]:0},uniquepart=${u?str(n).lv[u][0]:'base'},`:''}hash=${hs([n],1)}}{%\n           ${q.join(',\n           ')}}}%`}).join('\n')}\n      }`);if(N.more)P.push(`\\true{more${f}}`)}
        for(const f in e.f)if(DM[f]?.list&&DM[f].type!=='name'&&!DM[f].skip){const v=cut(e.f[f],/\s+and\s+/iy).filter(Boolean).map(x=>/^\{([^{}]|\{[^{}]*\})*\}$/.test(x)?x.slice(1,-1):x),mo=v.at(-1)?.toLowerCase()==='others';if(mo)v.pop();P.push(`\\list{${f}}{${v.length}}{%\n${v.map(x=>`        {${x}}%`).join('\n')}\n      }`);if(mo)P.push(`\\true{more${f}}`)}
        const H=(k,v)=>P.push(`\\strng{${k}}{${v}}`);if(e.ln){const N=L(e),c=hs(N,shown(e,e.ln,'cite')),b=hs(N,shown(e,e.ln,'bib')),a=hs(N,N.length);H('namehash',c);H('fullhash',a);H('bibnamehash',b)}for(const f of Object.keys(e.N))if(!DM[f].skip){const N=e.N[f];H(f+'bibnamehash',hs(N,shown(e,f,'bib')));H(f+'namehash',hs(N,shown(e,f,'cite')));H(f+'fullhash',hs(N,N.length))}
        if(e.la){F('labelalpha',e.la)}if(e.nh&&Cn[e.nh]>1)F('extraname',nn[e.nh]=(nn[e.nh]||0)+1);
        const si=[...plain(String([].concat(first??'')[0]))][0]||'';F('sortinit',/[\\{}%#&$]/.test(si)?'':si);F('sortinithash',hash(si.toLowerCase()));
        if(num('labeldateparts',T,0)&&e.ls!=null){const q=ctx(e)+S+(e.ly??'');if(Cx[q]>1)F('extradate',nx[q]=(nx[q]||0)+1);if(e.ly!=null)F('extradatescope','labelyear');F('labeldatesource',e.ls)}
        if(e.la&&Ca[e.la]>1)F('extraalpha',na[e.la]=(na[e.la]||0)+1);
        if(e.ln&&num('uniqueprimaryauthor',T,0)&&prim[str(L(e)[0]).b].size===1)P.push('\\true{uniqueprimaryauthor}');if(num('singletitle',T,0)&&e.ln&&Cn[e.nh]===1)P.push('\\true{singletitle}');
        if(e.ln&&L(e).more)P.push('\\true{morelabelname}');if(e.ln)F('labelnamesource',e.ln);if(e.lt)F('labeltitlesource',e.lt);
        const V=(k,v)=>P.push(`\\verb{${k}}\n      \\verb ${v}\n      \\endverb`);
        for(const f of Object.keys(e.f).sort()){const m=DM[f];if(!m||m.skip||m.list||/^date/.test(m.type))continue;const v=e.f[f];if(m.type==='verbatim')V(f,v);else if(m.type==='uri'){V('urlraw',v);V(f,v.replace(/[^\x21-\x7e]/g,c=>encodeURIComponent(c)))}else if(m.type==='range'){const r=v.split(/\s*[,;]\s*/).filter(Boolean).map(x=>x.split(/\s*[-\u2010-\u2015]+\s*/));if(r.some(x=>x.length>2)){F(f,v);continue}F(f,r.map(([a,b])=>a+(b!=null?'\\bibrangedash'+(b?' '+b:''):'')).join('\\bibrangessep '));if(r.every(x=>x.every(y=>/^\d+$/.test(y))))P.push(`\\range{${f}}{${r.reduce((s,[a,b])=>{if(b==null)return s+1;if(b.length<a.length)b=a.slice(0,a.length-b.length)+b;return s+Math.max(1,b-a+1)},0)}}`)}else if(f==='keywords')P.push(`\\keyw{${v.split(/\s*,\s*/).filter(Boolean).join(',')}}`);else if(m.type==='option'||m.type==='code'||m.type==='entrykey')continue;else F(f,v)}
        for(const k in e.d)if(e.d[k]!==''||/endyear$/.test(k))F(k,e.d[k]);for(const q of e.eras||[])F(q+'dateera','ce');
        out+=`    \\entry{${e.key}}{${ty==='list'?'':T}}{}\n${P.map(x=>'      '+x).join('\n')}\n    \\endentry\n`}
      out+='  \\enddatalist\n'}
    for(const k of miss)out+=`  \\missing{${k}}\n`;out+='\\endrefsection\n'}
  return{bbl:out+'\\endinput\n\n',notes}}
g.bblBuild=bblBuild;if(typeof module==='object')module.exports={bblBuild,readBib}})(globalThis);
