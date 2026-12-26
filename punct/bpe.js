// cuts a word into the pieces that the model knows. words.txt: the single letters, then every join, the most common first
export function pieces(txt){const[c,...l]=txt.split('\n'),id=new Map(['<unk>','<bos>','<eos>',...c.split(' ')].map((t,i)=>[t,i])),rank=new Map,seen=new Map;
  l.forEach((p,i)=>{rank.set(p,i);const t=p.replace(' ','');if(!id.has(t))id.set(t,id.size)});
  return w=>{let r=seen.get(w);if(r)return r;const s=[...'▁'+w];for(;;){let b=1e9,k=-1;for(let i=0;i<s.length-1;i++){const v=rank.get(s[i]+' '+s[i+1]);if(v<b){b=v;k=i}}if(k<0)break;s.splice(k,2,s[k]+s[k+1])}r=s.map(x=>id.get(x)??0);seen.set(w,r);return r}}
// the chance of each mark after each word, as [none . , ? - :]. run(ids) gives the raw numbers of the model
export async function chances(words,cut,run){const n=words.length,P=new Float32Array(n*6);let from=0;for(;;){const ids=[1],end=[];let i=from;for(;i<n;i++){const p=cut(words[i]);if(ids.length+p.length>380&&i>from)break;ids.push(...p);end.push(ids.length-1)}ids.push(2);const L=await run(ids);
    for(let k=from?20:0;k<end.length;k++){const o=end[k]*6;let m=-1e9,s=0;for(let j=0;j<6;j++)m=Math.max(m,L[o+j]);for(let j=0;j<6;j++)s+=Math.exp(L[o+j]-m);for(let j=0;j<6;j++)P[(from+k)*6+j]=Math.exp(L[o+j]-m)/s}
    if(i>=n)return P;from=Math.max(from+1,i-40)}}
