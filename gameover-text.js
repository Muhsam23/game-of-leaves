// v117: the text on the game-over screen. Every game over writes a new one (v120: 100 to 150 words;
// the end screen after the credits gets one of about 50 words the same way),
// with a word Markov chain over the game's own texts: Karin's corpus, Ina's corpus, the wall's
// novels, See the Below and the Bliss Attractor (the cellar terminal), the plant and mushroom
// cards and the documents. Nothing is written here; the chain only recombines what is in the game.
//
// How: each run draws a fresh random sample of sentences from every source (so over many game
// overs the whole corpus takes part, and each source gets a similar share however large it is),
// builds an order-2 chain over it and walks it. Where the order-2 state allows only one next word,
// the walk now and then falls back to order 1, which is where the voices cross over. A sentence
// that comes out word for word as in a source is thrown away.
(() => {
'use strict';
const END=/[.!?…]["“”»«'’)]*$/,WORD=/[0-9A-Za-zÀ-ÖØ-öø-ÿ]/;
let pools=null;

// Text into sentences: line breaks and sentence ends split; very short scraps are dropped.
function sentences(text,out){
 for(const line of String(text||'').replace(/\r/g,'').split(/\n+/)){
  const parts=line.replace(/\s+/g,' ').trim().match(/[^.!?…]+(?:[.!?…]+["“”»«'’)]*|$)/g)||[];
  for(let s of parts){
   s=s.trim().replace(/^[-–—•*\s]+/,'');if(!s)continue;
   const n=s.split(' ').filter(w=>WORD.test(w)).length;if(n<4||n>48)continue;
   if(!END.test(s))s+='.';out.add(s);
  }
 }
 return out;
}
function collect(){
 const w=window,P={};
 const add=(name,texts)=>{const set=new Set();for(const t of texts)sentences(t,set);if(set.size)P[name]=[...set];};
 const K=w.NovaKarinCorpus;if(K)add('karin',[...(K.text||[]),...Object.values(K.groups||{}).flat()]);
 const I=w.NovaInaCorpus;if(I)add('ina',Object.values(I.groups||{}).flat());
 const W=w.NovaWallCorpus;if(W)add('wall',(W.documents||[]).map(d=>d.text));
 const B=w.KELLER_KORPUS||w.BLISS_KORPUS;
 if(B?.files)for(const f of B.files)add(/below/i.test(f.name)?'below':'bliss',[f.text]);else if(B)add('below',[B.text]);
 if(Array.isArray(w.NOVA_TAXA))add('plants',w.NOVA_TAXA.flatMap(t=>[t.ecology,t.constituents,...(t.traits||[]).map(s=>/[.!?]$/.test(s)?s:s+'.')]));
 const M=w.NovaMushroomGuide;if(M)add('mushrooms',Object.values(M).flatMap(m=>[m.use,m.smell,m.appearance,m.ecology,m.constituents,m.toxicity,m.taste]));
 try{const D=w.NovaDocuments;if(D)add('documents',(D.list()||[]).map(d=>d.body));}catch(e){}
 return P;
}
// Sentences drawn per source and run; small sources give all they have.
const SHARE={karin:320,ina:320,wall:320,below:260,bliss:200,plants:240,mushrooms:120,documents:240};

function pick(list,random){return list[Math.floor(random()*list.length)];}
function sample(list,n,random){
 if(list.length<=n)return list.slice();const out=[],seen=new Set();
 while(out.length<n){const i=Math.floor(random()*list.length);if(seen.has(i))continue;seen.add(i);out.push(list[i]);}
 return out;
}
function build(random){
 pools=pools||collect();
 const chain2=new Map(),chain1=new Map(),starts=[],source=new Set();
 const push=(m,k,v)=>{let a=m.get(k);if(!a)m.set(k,a=[]);a.push(v);};
 for(const [name,list]of Object.entries(pools))for(const s of sample(list,SHARE[name]||200,random)){
  source.add(s);const t=s.split(' ');if(t.length<4)continue;starts.push([t[0],t[1]]);
  for(let i=0;i<t.length;i++){const next=i+1<t.length?t[i+1]:null;
   if(i>0)push(chain2,t[i-1]+' '+t[i],next);push(chain1,t[i],next);}
 }
 return{chain2,chain1,starts,source};
}
// Tidy a recombined sentence: capital first letter, no space before punctuation, no stray
// quote marks or brackets (a quotation may begin in one source and never end).
function tidy(text){
 text=text.replace(/\s+([.,;:!?…])/g,'$1').replace(/[,;:]+([.!?…])/g,'$1').replace(/\s{2,}/g,' ');
 // Quotation marks stay only as whole German pairs („…“ or »…«); brackets only when they close.
 if(!/^[^„“”»«"]*(?:(?:„[^„“”»«"]*“|»[^„“”»«"]*«)[^„“”»«"]*)*$/.test(text))text=text.replace(/[„“”»«"]/g,'');
 if(!/^[^()]*(?:\([^()]*\)[^()]*)*$/.test(text))text=text.replace(/[()]/g,'');
 text=text.replace(/\s+([.,;:!?…])/g,'$1').trim();
 return text.replace(/^[^0-9A-Za-zÀ-ÖØ-öø-ÿ\[]+/,'').replace(/^./,ch=>ch.toUpperCase());
}
function sentence(c,random){
 const [a,b]=pick(c.starts,random),out=[a,b];
 if(END.test(b))return null;
 while(out.length<44){
  const x=out[out.length-2],y=out[out.length-1];let options=c.chain2.get(x+' '+y);
  // One way on: half the time take any word that ever followed the last one instead.
  if(!options||new Set(options).size===1&&random()<.5){const wide=c.chain1.get(y);if(wide&&new Set(wide).size>1)options=wide;}
  if(!options)return null;const next=pick(options,random);
  if(next===null)break;out.push(next);if(END.test(next))break;
 }
 if(!END.test(out[out.length-1]))return null;
 const words=out.filter(w=>WORD.test(w)).length,raw=out.join(' ');
 if(words<5||words>40||c.source.has(raw))return null;const text=tidy(raw);if(!END.test(text))return null;
 return{text,words};
}
// v120: 100 to 150 words in two paragraphs (game over); the end screen asks for 40 to 60 in one.
function generate(random=Math.random,{min=100,max=150}={}){
 const c=build(random),list=[];let words=0,tries=0;
 while(words<min&&tries<4000){tries++;const s=sentence(c,random);if(!s||words+s.words>max)continue;list.push(s);words+=s.words;}
 const n=Math.max(1,Math.min(words>90?2:1,list.length)),paragraphs=[];let at=0;
 for(let p=0;p<n;p++){const end=p===n-1?list.length:Math.round(list.length*(p+1)/n);const part=list.slice(at,end).map(s=>s.text).join(' ');if(part)paragraphs.push(part);at=end;}
 return{paragraphs,words,sentences:list.length};
}
// The corpora are large; their sentences are split once, at a quiet moment after loading.
function warm(){if(pools)return;try{pools=collect();}catch(e){pools=null;}}
window.NovaGameOverText={generate,warm,get sources(){pools=pools||collect();return Object.fromEntries(Object.entries(pools).map(([k,v])=>[k,v.length]));}};
})();
