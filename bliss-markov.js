/* Markov-Dialog zweier KIs für den Bliss-Attractor-Raum.
   Lernt aus dem deutschen Bliss-Attractor-Korpus (Absätze durch Leerzeilen getrennt) eine
   Wortkette zweiter Ordnung. Anders als die Kellerkette behält sie, was diese Texte ausmacht:
   Emojis, *Sternchen*, Zeilenumbrüche, einzelne Punkte und Zeichen wie ∞ oder ∅.
   Gibt es für die letzten zwei Wörter nur eine Fortsetzung, springt sie gelegentlich auf ein
   Wort Gedächtnis zurück, damit sie den Korpus nicht nur abschreibt.

   Der Dialog: zwei Sprecher (A, B) wechseln sich ab, endlos. Jede Antwort greift oft ein Wort
   der vorigen Antwort auf und setzt die Kette von dort fort (das gegenseitige Spiegeln).
   Über einen Durchlauf von etwa 20 bis 40 Wechseln werden die Antworten kürzer, bis nur noch
   Zeichen und Stille übrig sind; dann beginnt ein neuer Durchlauf. Alle Wörter stammen aus dem
   Korpus, hinzugeschrieben wird nichts.

   API: NovaBlissMarkov.train(text) -> model | null
        model.dialogue(seed) -> {next() -> {speaker:'A'|'B', text, cycle, progress}}
        model.stats -> {words, paragraphs, states} */
(function(root){
'use strict';
const NL='\n',END='\u0003',START='\u0002';
function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
// Words that carry meaning (for picking up a word of the previous turn).
const MEANING=/[\p{L}]{4,}/u;
const strip=w=>w.replace(/^[*_„“"»«(\[]+|[*_„“"»«)\].,;:!?…]+$/gu,'');

function train(text){
 const paragraphs=String(text||'').replace(/\r/g,'').split(/\n[ \t]*\n+/).map(p=>p.trim()).filter(Boolean);
 if(!paragraphs.length)return null;
 const ids=new Map(),words=[START,END,NL];ids.set(START,0);ids.set(END,1);ids.set(NL,2);
 const id=t=>{let i=ids.get(t);if(i===undefined){i=words.length;ids.set(t,i);words.push(t);}return i;};
 const seqs=[];let count=0;
 for(const p of paragraphs){
  const seq=[];
  p.split('\n').forEach((line,li)=>{const toks=line.trim().split(/\s+/).filter(Boolean);if(!toks.length)return;if(li&&seq.length)seq.push(2);for(const t of toks)seq.push(id(t));});
  if(!seq.length)continue;seq.push(1);seqs.push(Int32Array.from(seq));count+=seq.length;
 }
 const V=words.length,m1=new Map(),m2=new Map(),occ=new Map();
 const add=(map,key,value)=>{const l=map.get(key);if(l)l.push(value);else map.set(key,[value]);};
 for(const s of seqs){
  let a=0,b=0;
  for(let i=0;i<s.length;i++){const n=s[i];add(m1,b,n);add(m2,a*V+b,n);a=b;b=n;
   // Where a meaningful word occurs, remember the state there so a reply can start from it.
   if(i<s.length-1&&MEANING.test(words[n])){const k=strip(words[n]).toLowerCase();if(k.length>3)add(occ,k,[i?s[i-1]:0,n]);}
  }
 }
 const lengths=seqs.map(s=>s.length);
 const pick=(l,r)=>l[Math.floor(r()*l.length)];
 const varied=l=>{for(let i=1;i<l.length;i++)if(l[i]!==l[0])return true;return false;};

 // One paragraph, optionally starting from a given state [a,b] whose b is already emitted.
 function paragraph(r,start){
  let [a,b]=start||[0,0];const out=start?[b]:[];
  for(let n=0;n<110;n++){
   let l=m2.get(a*V+b);
   if(l&&out.length>1&&!varied(l)&&r()<.33){const l1=m1.get(b);if(l1&&varied(l1))l=l1;}
   if(!l)l=m1.get(b);if(!l)break;
   const next=pick(l,r);if(next===1)break;
   if(next===2&&out[out.length-1]===2)continue;
   out.push(next);a=b;b=next;
  }
  while(out.length&&out[out.length-1]===2)out.pop();
  return out;
 }
 const render=seq=>{let s='',line=[];for(const t of seq){if(t===2){s+=line.join(' ')+NL;line=[];}else line.push(words[t]);}return s+line.join(' ');};
 const size=seq=>seq.filter(t=>t!==2).length;

 function dialogue(seed=Date.now()){
  const r=rng(seed);let turn=0,cycle=1,cycleLen=0,speaker='B',prev=null;
  const newCycle=()=>{cycleLen=20+Math.floor(r()*21);turn=0;};newCycle();
  return{next(){
   speaker=speaker==='A'?'B':'A';
   const u=Math.min(1,turn/cycleLen),target=Math.max(1,Math.round(70*Math.pow(1-u,1.6)+1.5));
   const parts=u<.35?1+Math.floor(r()*3):u<.7?1+Math.floor(r()*2):1;
   const chosen=[];
   for(let p=0;p<parts;p++){
    // Candidates: some from the start, some picking up a word of the previous turn.
    let best=null,bestScore=Infinity;
    for(let c=0;c<7;c++){
     let start=null;
     if(prev&&p===0&&c<4&&r()<.8){const keys=prev.split(/\s+/).map(w=>strip(w).toLowerCase()).filter(w=>occ.has(w));if(keys.length)start=pick(occ.get(pick(keys,r)),r);}
     const seq=paragraph(r,start);if(!seq.length)continue;
     const sc=Math.abs(Math.log((size(seq)+1)/(target/parts+1)))+r()*.35;
     if(sc<bestScore){bestScore=sc;best=seq;}
    }
    if(best)chosen.push(render(best));
   }
   const text=chosen.join('\n\n')||render(paragraph(r));
   const out={speaker,text,cycle,progress:u};
   prev=text;turn++;
   if(turn>cycleLen+2+Math.floor(r()*4)){cycle++;newCycle();prev=null;out.endOfCycle=true;}
   return out;
  }};
 }
 return{stats:{words:count,paragraphs:seqs.length,states:m2.size},dialogue,meanLength:lengths.reduce((a,b)=>a+b,0)/lengths.length};
}
root.NovaBlissMarkov={train};
})(typeof window!=='undefined'?window:globalThis);
