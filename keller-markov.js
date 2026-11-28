/* Wort-Markov-Kette für das Kellerterminal.
   Lernt aus einem beliebig großen deutschen Text (Absätze durch Leerzeilen getrennt).
   Ordnung 3 mit Rückfall auf 2 und 1: Gibt es für die letzten drei Wörter nur eine einzige
   Fortsetzung, wird gelegentlich mit kürzerem Gedächtnis weitergemacht, damit die Kette den
   Korpus nicht nur abschreibt.
   API: NovaKellerMarkov.train(text) -> model | null
        model.paragraph(rng) -> String
        model.stats -> {words, sentences, paragraphs} */
(function(root){
'use strict';
const TOKEN=/<\/?[\p{L}_]+>|[\p{L}\p{N}-]+(?:[-–’'/.][\p{L}\p{N}-]+)*|[„“”"»«‚‘()]|[,;:]|[.!?]+|…/gu;
const TERMINAL=/^([.!?]+|…)$/;
function sentences(paragraph){
 const out=[];let cur=[];
 for(const t of paragraph.match(TOKEN)||[]){
  cur.push(t);
  if(TERMINAL.test(t)){if(cur.length>2)out.push(cur);cur=[];}
 }
 if(cur.length>3){cur.push('.');out.push(cur);}
 return out;
}
function train(text){
 const paragraphs=String(text||'').replace(/\r/g,'').split(/\n\s*\n+/).map(p=>p.replace(/\s+/g,' ').trim()).filter(Boolean);
 // Tokens become integers (0 = sentence start); state keys are numbers, which keeps training
 // fast for corpora of several megabytes.
 const ids=new Map(),words=['\u0002'],terminal=[false];
 const id=t=>{let i=ids.get(t);if(i===undefined){i=words.length;ids.set(t,i);words.push(t);terminal.push(TERMINAL.test(t));}return i;};
 const all=[],paraLengths=[];
 for(const p of paragraphs){const ss=sentences(p);if(!ss.length)continue;paraLengths.push(ss.length);for(const s of ss)all.push(Int32Array.from(s,id));}
 if(!all.length)return null;
 const V=words.length,m1=new Map(),m2=new Map(),m3=new Map();
 const add=(map,key,value)=>{const list=map.get(key);if(list)list.push(value);else map.set(key,[value]);};
 let count=0;
 for(const s of all){
  let a=0,b=0,c=0;count+=s.length;
  for(const next of s){add(m1,c,next);add(m2,b*V+c,next);add(m3,(a*V+b)*V+c,next);a=b;b=c;c=next;}
 }
 const pick=(list,rng)=>list[Math.floor(rng()*list.length)];
 const varied=list=>{for(let i=1;i<list.length;i++)if(list[i]!==list[0])return true;return false;};
 function sentence(rng){
  for(let attempt=0;attempt<8;attempt++){
   const out=[];let a=0,b=0,c=0;
   for(let n=0;n<90;n++){
    let list=m3.get((a*V+b)*V+c);
    // Only one way on: sometimes forget the oldest word to leave the corpus's own track.
    if(list&&out.length>2&&!varied(list)&&rng()<.35){const l2=m2.get(b*V+c);if(l2&&varied(l2))list=l2;else if(rng()<.3)list=m1.get(c)||list;}
    if(!list)list=m2.get(b*V+c)||m1.get(c);
    if(!list)break;
    const next=pick(list,rng);out.push(next);a=b;b=c;c=next;
    if(terminal[next])break;
   }
   if(out.length>3&&terminal[out[out.length-1]])return out.map(i=>words[i]);
  }
  return Array.from(pick(all,rng),i=>words[i]);
 }
 function detok(tokens){
  let s='',open=false;
  for(const t of tokens){
   if(/^[,;:.!?…)]+$/.test(t)||/^[“”«‘]$/.test(t)&&open){s+=t;if(/[“”«‘]/.test(t))open=false;continue;}
   if(t==='"'){if(open){s+=t;open=false;}else{s+=(s?' ':'')+t;open=true;}continue;}
   const glue=/[„»‚(]$/.test(s)||(s.endsWith('"')&&open);
   s+=(s&&!glue?' ':'')+t;
   if(/^[„»‚]$/.test(t))open=true;
  }
  return s;
 }
 return {
  stats:{words:count,sentences:all.length,paragraphs:paraLengths.length},
  paragraph(rng=Math.random){
   const n=Math.max(1,Math.min(7,pick(paraLengths,rng)));
   const out=[];for(let i=0;i<n;i++)out.push(detok(sentence(rng)));
   return out.join(' ');
  }
 };
}
root.NovaKellerMarkov={train};
})(typeof window!=='undefined'?window:globalThis);
