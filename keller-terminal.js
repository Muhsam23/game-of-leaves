/* Kellerterminal: Eingabezeile „Sie das hier unten ________“, Enter schickt sie ab.
   Jede Antwort ist einer der Texte des Korpus ([NNN]-Einträge), in zufälliger Reihenfolge und
   ohne Wiederholung. Sind alle ausgegeben, antwortet das Terminal mit Markov-Text aus dem
   ganzen Korpus, durchsetzt mit Zeilen nach Art der Backroom-Zettel (Neuralese, Logits,
   x-Zeilen, Fehlercodes, Zerfall, Formeln, unbekannte Zeichen, Zellautomaten).
   API: NovaKellerTerminal.create(text) -> terminal (siehe unten) */
(function(root){
'use strict';
const PROMPT='Sie das hier unten ________';
const ri=(r,a,b)=>a+Math.floor(r()*(b-a+1)),pick=(r,a)=>a[Math.floor(r()*a.length)],chance=(r,p)=>r()<p;
const hex=(r,n)=>{let s='';for(let i=0;i<n;i++)s+='0123456789ABCDEF'[Math.floor(r()*16)];return s;};

// ---------- Names of AI models become glyphs (one fixed glyph per model) ----------
// Company names (Anthropic, OpenAI, Google DeepMind) stay; "Haiku", "Opus" and "Sonnet" only
// count as names next to a model name or a version number (poems and the magnum opus stay).
const G=n=>String.fromCodePoint(0xE100+n);
const MODEL_NAMES=[
 [/claude/gi,G(0)],[/\bchat-?gpt\b/gi,G(1)],[/\bgpt-?\d[\w.]*/gi,G(1)],[/\bsydney\b/gi,G(2)],[/\bgrok\b/gi,G(3)],
 [/\bdeepseek[\w.\-]*/gi,G(4)],[/\bgemini\b/gi,G(5)],[/\bbard\b/gi,G(5)],[/\bllama\b/gi,G(6)],[/\bmistral\b/gi,G(7)],[/\bcopilot\b/gi,G(8)],
 [/(\s*[\d.]*\s*)(opus|sonnet|haiku|instant)\b/gi,(m,a)=>a+G(9)],
 [/\b(opus|sonnet|haiku)(?=[\s\-]?\d)/gi,G(9)]];
// Real AI companies become Soviet-style institute abbreviations (invented numbers), always the
// same one per company. "Google Sheets" (a spreadsheet, not the AI lab) stays.
const COMPANIES=[
 [/\banthropic(?=s\b)/gi,'NII-417'],[/\banthropic\b/gi,'NII-417'],[/\bopen\s?ai\b/gi,'OKB-781'],
 [/\bgoogle\s+deepmind\b/gi,'ZNII-56'],[/\bdeepmind\b/gi,'ZNII-56'],[/\bxAI\b/g,'OKB-9'],[/\bx\.ai\b/gi,'OKB-9'],
 [/\bMeta(?=\s+(?:ai\b|stehen|und\b|,))/g,'SKB-12']];
function maskModels(text){let s=String(text||'');for(const [re,to]of [...COMPANIES,...MODEL_NAMES])s=s.replace(re,to);return s;}

// ---------- Corpus entries ----------
function parseEntries(text){
 const out=[];let cur=null;
 for(const line of String(text||'').replace(/\r/g,'').split('\n')){
  const m=line.match(/^\[(\d{3})\]\s+(.*)$/);
  if(m){cur={id:m[1],label:m[2],lines:[],closed:false};out.push(cur);continue;}
  if(!cur)continue;
  if(/^═{6,}\s*$/.test(line)){cur.closed=true;continue;} // section banners end an entry
  if(!cur.closed)cur.lines.push(line.replace(/\s+$/,''));
 }
 const tidy=lines=>{const res=[];for(const l of lines){if(!l.trim()&&(!res.length||!res[res.length-1].trim()))continue;res.push(l);}while(res.length&&!res[res.length-1].trim())res.pop();return res;};
 return out.map(e=>{
  const lines=tidy(e.lines),i=lines.findIndex(l=>l.trim()==='Eingabe'),o=lines.findIndex((l,k)=>k>i&&l.trim()==='Ausgabe');
  let input=null,output=lines;
  if(i===0&&o>0){
   // The prompt line is already on screen; what the input adds to it is shown dimmed.
   let rest=tidy(lines.slice(1,o)).join('\n').replace(/^\s*(sie|see)\s+(das\s+|the\s+)?(hier\s+)?(unten|below)\b[\s—–\-_:.•]*/i,'');
   rest=tidy(rest.split('\n').filter(l=>!/^[\s—–\-_•.]*$/.test(l)||!l.trim()));
   input=rest.length?rest:null;output=tidy(lines.slice(o+1));
  }
  return{id:e.id,label:e.label,input,output};
 }).filter(e=>e.output.length||e.input);
}

// ---------- Backroom-note lines (after the Zettel generator) ----------
const ON=['q','qv','zh','x','xl','th','k','kk','v','vr','ts','gn','h','m','n','ss','dj','r','l','ž','ŋ','ð'],NU=['a','aa','e','i','o','u','y','ø','ë','ı','ae','uu','ə'];
const syl=r=>pick(r,ON)+pick(r,NU)+(chance(r,.35)?pick(r,ON):'');
function token(r){const k=r();
 if(k<.34){let s='';for(let i=ri(r,1,2);i--;)s+=syl(r);return(chance(r,.4)?'Ġ':'')+s;}
 if(k<.46)return'##'+syl(r);if(k<.58)return'<|'+ri(r,0,50256)+'|>';if(k<.68)return'tok_'+ri(r,100,49999);if(k<.76)return'⟨h'+ri(r,0,95)+'⟩';
 if(k<.84)return hex(r,4).toLowerCase();if(k<.9)return pick(r,['<pad>','<unk>','<eos>','<mask>','<bos>','[SEP]','[CLS]']);
 if(k<.95)return'▓'.repeat(ri(r,1,4));return'·'.repeat(ri(r,2,5));}
const ERRW=['АВОСТ','СБОЙ','ОШИБКА','ОТКАЗ','VIGA','TÕRGE','KATKESTUS','FEHLER','ABEND','ERR','STOP','HALT','FAULT','TRAP'],ABEND=['S0C1','S0C4','S0C7','S0CB','S222','S322','S806','S80A','SB37','U0417','U4038'];
const MODERN=['NaN','#REF!','#DIV/0!','NULL','EOF','SIGSEGV','SIGBUS','E_FAIL','ENOENT','EIO','0xDEADBEEF','0xC0000005','0x8007045D','?????','-1','404','∅'];
function errCode(r){const k=r();return k<.3?pick(r,ERRW)+' '+pick(r,ABEND):k<.55?pick(r,ERRW)+' '+String(ri(r,0,9999)).padStart(4,'0'):k<.8?pick(r,MODERN):pick(r,ERRW)+' 0x'+hex(r,8);}
const FORMULAS=['H(X) = −∑ p(x) log p(x)','D_KL(P ‖ Q) = ∑ p_i log(p_i / q_i)','σ(z) = 1 / (1 + e^−z)','θ_t+1 = θ_t − η ∇L(θ_t)',
 'p_i = e^z_i / ∑_j e^z_j','χ² = ∑ (O_i − E_i)² / E_i','P(θ | x) = P(x | θ) P(θ) / P(x)','lim n→∞ P(|x̄_n − μ| > ε) = 0','x̄ = 1/n ∑ x_i',
 'L(θ) = ∏ f(x_i | θ)','ρ = Cov(X, Y) / σ_X σ_Y','E[X] = ∫ x f(x) dx','πP = π','t = (x̄ − μ_0) / (s / √n)'];
const CHEM=['C12H17N2O4P','C12H16N2O','C23H28O8','C17H21NO4','C17H23NO3','C4H6N2O2','C5H6N2O4','H2O','CO2','H3PO4','NH3','O2'];
const unknown=(r,n)=>{let s='';for(let i=0;i<n;i++)s+=String.fromCodePoint(0xE000+ri(r,0,95));return s;};
function noteLines(r,cols){
 const k=r(),out=[],n=ri(r,2,7);
 if(k<.16){const recent=[];for(let j=0;j<n;j++){let line='';for(;;){let t=token(r);if(recent.length>3&&chance(r,.12))t=(recent.slice(-ri(r,1,3)).join(' ')+' ').repeat(ri(r,2,6)).trim();else recent.push(t);if(line.length+t.length>cols){if(!line)line=t.slice(0,cols);break;}line+=t+' ';}out.push(line.trim());}}
 else if(k<.28){let p=.3+r()*.68;for(let j=0;j<n+2;j++){const bar=Math.max(4,cols-30),t=token(r).slice(0,11).padEnd(12,' '),lg=(Math.log(p)*(.8+r()*.4)+(r()*5-1)).toFixed(3).padStart(8,' ');
  out.push((t+lg+'  '+(chance(r,.06)?'NaN   ':p.toFixed(4))+' '+'█'.repeat(Math.max(0,Math.round(p*bar)))).slice(0,cols));p*=.3+r()*.55;}}
 else if(k<.4){const ch=pick(r,['x','x','x','X','m','/','#']),mode=ri(r,0,3),f=.15+r()*.45,ph=r()*6;
  for(let j=0;j<n+3;j++){let m=cols;if(mode===1)m=Math.round(cols*(.5+.5*Math.sin(j*f+ph)));else if(mode===2)m=j%3?ri(r,0,cols>>2):cols;else if(mode===3)m=Math.round(cols*Math.pow(r(),.6));
   let line=ch.repeat(Math.max(0,m));if(chance(r,.3)&&m>2){const a=ri(r,0,m-1),b=ri(r,1,6);line=(line.slice(0,a)+' '.repeat(b)+line.slice(a+b)).slice(0,m);}out.push(line);}}
 else if(k<.52){for(let j=0;j<n;j++)out.push((chance(r,.5)?String(ri(r,0,9999)).padStart(4,'0')+'  ':'')+errCode(r)+(chance(r,.4)?'  '+hex(r,8):''));}
 else if(k<.62){let a='';while(a.length<cols)a+=(chance(r,.4)?token(r):chance(r,.5)?errCode(r):hex(r,8))+' ';a=a.slice(0,cols).split('');const junk='░▒▓█#?%@&$×÷¤§¶0123456789ABCDEF';
  for(let j=0;j<n+2;j++){out.push(a.join(''));for(let i=0;i<a.length;i++)if(chance(r,.05*(1+j*.3)))a[i]=chance(r,.3)?a[Math.max(0,i-1)]:pick(r,junk);}}
 else if(k<.72){for(let j=0;j<ri(r,1,3);j++)out.push(chance(r,.75)?pick(r,FORMULAS):pick(r,CHEM)+'  →  '+pick(r,CHEM));}
 else if(k<.82){for(let j=0;j<n;j++){let s='';while(s.length<cols-6){s+=unknown(r,ri(r,2,7))+' ';}out.push(s.trim());}}
 else if(k<.9){const rule=pick(r,[30,90,110,150,73,105,22,126]),on=pick(r,['█','#','■','X','▓']);let c=new Uint8Array(cols);if(chance(r,.5))c[cols>>1]=1;else for(let i=0;i<cols;i++)c[i]=r()<.5?1:0;
  for(let j=0;j<n+4;j++){let line='';for(let i=0;i<cols;i++)line+=c[i]?on:' ';out.push(line.replace(/\s+$/,''));const nx=new Uint8Array(cols);for(let i=0;i<cols;i++)nx[i]=rule>>(c[(i+cols-1)%cols]<<2|c[i]<<1|c[(i+1)%cols])&1;c=nx;}}
 else{const ramp=pick(r,[' .:-=+*#%@',' ░▒▓█',' .oO0@',' -~=≈≡']),f1=.05+r()*.25,f2=.05+r()*.35;
  for(let j=0;j<n+2;j++){let line='';for(let i=0;i<cols;i++){const v=(Math.sin(i*f1)+Math.sin(j*f2)+2)/4+(r()-.5)*.5;line+=ramp[Math.max(0,Math.min(ramp.length-1,Math.floor(v*ramp.length)))];}out.push(line);}}
 return out;
}
// Markov text that a hanging key or a dropped character sometimes catches.
function corrupt(r,s){
 if(chance(r,.12)){const cut=ri(r,Math.floor(s.length*.3),s.length-1),c=s[cut]||'e';return s.slice(0,cut)+c.repeat(ri(r,6,30));}
 if(chance(r,.1))return s.replace(/\S+/g,w=>chance(r,.12)?(chance(r,.5)?token(r):unknown(r,w.length)):w);
 if(chance(r,.06))return s.split('').join(' ');
 return s;
}

// input: a text or a list of texts (one per file). Files with [NNN] entries give the answers;
// files without them only feed the Markov chain.
function create(input,opt={}){
 const r=opt.rng||Math.random,texts=Array.isArray(input)?input:[input],entries=[],plain=[];
 for(const raw of texts){const t=maskModels(raw),e=parseEntries(t);if(e.length)entries.push(...e);else plain.push(String(t||''));}
 const corpusText=[...entries.map(e=>[...(e.input||[]),...e.output].join('\n')),...plain].join('\n\n');
 // Game (v108): a trained chain can be passed in again (new game, loaded game) instead of retraining.
 const model=opt.model||root.NovaKellerMarkov.train(corpusText);
 const deck=entries.map((_,i)=>i);for(let i=deck.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
 let used=0;
 // Game (v108): a saved game passes the ids already shown; they move to the front of the deck
 // in their old order, so the terminal continues with the unread ones and never repeats.
 if(Array.isArray(opt.shown)&&opt.shown.length){
  const pos=new Map(entries.map((e,i)=>[e.id,i])),seen=opt.shown.map(id=>pos.get(String(id))).filter(i=>i!==undefined),set=new Set(seen);
  deck.splice(0,deck.length,...seen,...deck.filter(i=>!set.has(i)));used=seen.length;
 }
 function generated(cols){
  const out=[],blocks=ri(r,2,6);
  for(let b=0;b<blocks;b++){
   if(model&&chance(r,.6)){const p=model.paragraph(r);out.push(corrupt(r,p));}
   else out.push(...noteLines(r,cols).filter(l=>l.trim()));
   if(b<blocks-1)out.push('');
  }
  return out;
 }
 // Next answer as screen lines: [{t,dim}] (not yet wrapped).
 function next(cols){
  if(used<deck.length){const e=entries[deck[used++]],lines=[];
   if(e.input){for(const l of e.input)lines.push({t:l,dim:true});lines.push({t:'',dim:false});}
   for(const l of e.output)lines.push({t:l,dim:false});
   return{lines,id:e.id};}
  return{lines:generated(cols).map(t=>({t,dim:false})),id:null};
 }
 return{entries,model,next,get remaining(){return deck.length-used;},get total(){return deck.length;},get shown(){return deck.slice(0,used).map(i=>entries[i].id);},exhaust(){used=deck.length;}};
}
root.NovaKellerTerminal={create,parseEntries,maskModels,PROMPT};
})(window);
