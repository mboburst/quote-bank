'use strict';
// Filters of the paper search. OpenAlex filters by year, type, field, language, country and citations.
// Q level, Ministry points and "not in my library" are checked here, with the person's own journal lists.
const FT={type:[['','Any type'],['article|review','Journal articles'],['review','Reviews of the literature'],['book|book-chapter','Books and chapters'],['preprint','Working papers'],['dissertation','Theses'],['report','Reports']],
  field:[['','Any field'],['20|14|33','Economics, business, social sciences'],['20','Economics'],['11','Agriculture'],['23','Environment'],['33','Social sciences'],['14','Business and management'],['18','Decision sciences']],
  lang:[['','Any language'],['en','English'],['ru','Russian'],['pl','Polish'],['uz','Uzbek'],['kk','Kazakh'],['de','German'],['fr','French']],
  land:[['','Any country'],['UZ|KZ|KG|TJ|TM','Central Asia'],['UZ','Uzbekistan'],['KZ','Kazakhstan'],['PL','Poland'],['AT|BE|BG|HR|CY|CZ|DK|EE|FI|FR|DE|GR|HU|IE|IT|LV|LT|LU|MT|NL|PL|PT|RO|SK|SI|ES|SE','European Union'],['GB','United Kingdom'],['US','United States'],['CN','China'],['RU','Russia']],
  cites:[['','Any number'],['10','10 or more'],['50','50 or more'],['100','100 or more'],['500','500 or more']],pts:[['','Any'],['40','40 or more'],['70','70 or more'],['100','100 or more'],['140','140 or more'],['200','200']]};
const FNET=['type','field','lang','land','cites'],FLAB={type:'Type of paper',field:'Field',lang:'Language',land:'Country of the authors',cites:'Cited by others',pts:'Ministry points'};
const SX=SF.f&&typeof SF.f==='object'&&!Array.isArray(SF.f)?SF.f:SF.f={};SX.q=Array.isArray(SX.q)?SX.q:[];
const serverFilters=()=>[SF.from&&'from_publication_date:'+SF.from+'-01-01',SX.to&&'to_publication_date:'+SX.to+'-12-31',SF.oa&&'open_access.is_oa:true',SX.type&&'type:'+SX.type,SX.field&&'primary_topic.field.id:'+SX.field,SX.lang&&'language:'+SX.lang,SX.land&&'authorships.countries:'+SX.land,SX.cites&&'cited_by_count:>'+(SX.cites-1)].filter(Boolean);
const localFilters=()=>SX.q.length>0||!!SX.pts||!!SX.fresh;
async function addRanks(l){for(const p of l)if(!p.rank)p.rank=await rankOf(p.issn,p.ref.venue||'').catch(()=>null);return l}
const passes=p=>(!SX.q.length||SX.q.includes(p.rank?.q))&&(!SX.pts||(p.rank?.points??-1)>=+SX.pts)&&(!SX.fresh||!findRef(p.ref))&&(NET&&p.wid||((!SX.to||+p.ref.year<=+SX.to)&&(!SF.from||+p.ref.year>=+SF.from)));
const rankLine=p=>{const r=p.rank;return r&&(r.q||r.points!=null||r.known)?h('p',{class:'rank'},r.q&&h('b',{title:'Best quartile of the journal in SCImago'},r.q),r.points!=null&&h('span',{title:'Points of the Polish Ministry'},r.points+' points'),r.h!=null&&h('span',{},'H-index '+r.h)):null};
// what is on now, each with a way to take it off
function activeFilters(){const o=[],t=(k,v)=>FT[k].find(x=>x[0]===v)?.[1]||v;if(SX.q.length)o.push([[...SX.q].sort().join(', '),()=>SX.q=[]]);if(SX.pts)o.push([t('pts',SX.pts)+' Ministry points',()=>SX.pts='']);if(SF.from)o.push(['From '+SF.from,()=>SF.from='']);if(SX.to)o.push(['Until '+SX.to,()=>SX.to='']);if(NET){for(const k of['type','field','lang','land'])if(SX[k])o.push([t(k,SX[k]),()=>SX[k]='']);if(SX.cites)o.push(['Cited '+SX.cites+' times or more',()=>SX.cites='']);if(SF.oa)o.push(['Free full text',()=>SF.oa=false])}if(SX.fresh)o.push(['Not in my library',()=>SX.fresh=false]);return o}
const again=()=>{keepFilters();if(SF.state)findPapers();else drawFind()};
const keepFilters=()=>{try{sessionStorage.setItem('qb-search',JSON.stringify({q:SF.q,sort:SF.sort,from:SF.from,oa:SF.oa,f:SX}))}catch{}};
let listsAt=null;
function drawFilters(){const box=$('#sfgrid'),on=activeFilters();$('#sfn').textContent=on.length?on.length+' on':'';
  fill($('#sfon'),on.map(([t,off])=>h('button',{class:'fchip',title:'Take this filter off',onclick(){off();again()}},t,h('span',{'aria-hidden':'true'},'×'))),on.length>1&&h('button',{class:'quiet',onclick(){for(const[,off]of on)off();again()}},'Clear all'));
  if(!listsAt&&S.ready.meta)listsAt=Promise.all([rankIndex().catch(()=>null),loadPoints()]).then(()=>drawFilters());
  if(box.contains(document.activeElement)&&document.activeElement.matches('input:not([type=checkbox])'))return;const focus=document.activeElement?.dataset?.f;
  const noQ=!JR.idx||JR.none,noP=!JR.pts?.size,sel=k=>h('label',{},FLAB[k],h('select',{'data-f':k,disabled:k==='pts'&&noP,onchange(e){SX[k]=e.target.value;again()}},FT[k].map(([v,t])=>h('option',{value:v,selected:(SX[k]||'')===v},t))));
  fill(box,h('fieldset',{class:'qs'},h('legend',{},'Q level of the journal'),['Q1','Q2','Q3','Q4'].map(q=>h('button',{type:'button','data-f':q,disabled:noQ,'aria-pressed':String(SX.q.includes(q)),onclick(){SX.q=SX.q.includes(q)?SX.q.filter(x=>x!==q):[...SX.q,q];again()}},q))),
    sel('pts'),h('label',{},'Until year',h('input',{'data-f':'to',inputmode:'numeric',maxlength:'4',placeholder:'2026',value:SX.to||'',onchange(e){SX.to=/^\d{4}$/.test(e.target.value)?e.target.value:'';again()}})),NET&&FNET.map(sel),
    h('label',{class:'chk'},h('input',{type:'checkbox','data-f':'fresh',checked:!!SX.fresh,onchange(e){SX.fresh=e.target.checked;again()}}),' Not in my library yet'),
    JR.idx&&(noQ||noP)&&h('p',{class:'hint wide'},(noQ&&noP?'Q levels and Ministry points need':noQ?'Q levels need':'Ministry points need')+' the official list, once. ',h('button',{type:'button',class:'quiet',onclick(){go('backup');$('#jlists').scrollIntoView()}},'Load it in Settings')));
  if(focus)box.querySelector('[data-f="'+focus+'"]')?.focus()}
