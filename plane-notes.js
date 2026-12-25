// v128: die zehn Plane-Zettel (Markow-Kette über den Text des Funkturm-Senders, Grammatik angepasst).
// Sie liegen als lose Blätter in der Welt wie die Blätter der Rechenstelle (lore.js) und werden im
// selben Leser gezeigt, aber gesetzt wie im freigegebenen Entwurf (Plane_Zettel_Entwurf_v2):
//  - Papier: backroom-notes.js, nur das Blatt ohne Druck (glattes Blatt, Schreibmaschine).
//  - Störung im Text und Zeichenblöcke: die Funktionen aus document-glyphs.js mit denselben Raten je
//    Stufe wie bei den Blättern der Rechenstelle. Keine Fußnoten, kein Treppen- oder Spiegeltext.
//  - Je höher die Nummer, desto mehr schiebt sich der Druck eines Backroom-Zettels (Einstellungen aus
//    paper-notes.js) in Streifen in das Blatt, bis vom Text nur Reste bleiben.
// Nichts ist blau: Druck immer Schreibmaschine, Blätter mit blauer Tinte werden übersprungen.
// Die Texte selbst stehen in nova-documents.js (PLN_01 bis PLN_10, kind 'plane').
(() => {
'use strict';
const W=600;// Breite des Entwurfsblatts; alle Maße im Blatt hängen an der Schriftgröße (16 px bei 600 px).
// Nummer des Kettentexts im Entwurf (Startwert der Störung) und der Druckbogen, der im Entwurf
// nach der Blauprüfung stehen blieb (0: das Blatt hat keinen Streifen).
const SRC=['1.28','1.12','1.31','1.24','1.34','1.32','1.10','1.3','1.15','1.9'];
const PRINT=[0,0,0,0,1924798287,4133424081,479077960,2543710745,979855414,218392281];
// Aufbau je Blatt: t = Textstück, x = x-Reihe, p = Lochstreifen, g = Zeichenreihen, n = Neuralese,
// c = Gang, B = Streifen Backroom-Druck (Zahl = Höhe in px bei 600 px Blattbreite; ohne Zahl füllt er den Rest).
const PLAN=['t','t x t','t p t','t x t g t','t n t B110 t','t B150 t c t x','t B170 t n t B150','B90 t B t x B t','B t B t B t','B t B t B t B40'];
const NB=()=>window.NovaBackroomNotes,DG=()=>window.NovaDocumentGlyphs?.tools;
const is=d=>!!d&&d.kind==='plane';
const back=()=>({weights:{glyph:3,neural:3,stat:3,chem:0,xrow:3,glitch:3,error:3,ascii:3},glitch:2.5,age:0,paper:'plain',medium:'typewriter',strike:false});
const blank=()=>({weights:Object.fromEntries(NB().KINDS.map(k=>[k,0])),glitch:0,age:0,paper:'plain',medium:'typewriter'});
// Text in n Stücke teilen, möglichst an Satzzeichen.
function chunks(text,n){
 const words=text.split(' '),out=[];let start=0;
 for(let k=1;k<n;k++){
  const target=Math.round(words.length*k/n);let best=-1,bd=1e9;
  for(let i=start+2;i<words.length-1;i++)if(/[.,!?:“]$/.test(words[i-1])){const d=Math.abs(i-target);if(d<bd){bd=d;best=i;}}
  if(best<0||bd>6)best=Math.max(start+1,target);
  out.push(words.slice(start,best).join(' '));start=best;
 }
 out.push(words.slice(start).join(' '));return out;
}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function isBlue(canvas){
 const d=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,canvas.width,canvas.height).data;let n=0;
 for(let i=0;i<d.length;i+=16)if(d[i+2]>d[i]+22&&d[i+2]>d[i+1]+8)n++;
 return n>6*(canvas.width*canvas.height)/(1200*1600);
}
// Der Druckbogen eines Blatts: derselbe wie im Entwurf (dort an 1200 × 1600 Punkten geprüft).
const prints=new Map();
function printSeed(i){
 if(prints.has(i))return prints.get(i);
 let seed=PRINT[i]||NB().hash(0x504c414e,i+1);
 if(!PRINT[i]){const c=el('canvas');c.width=1200;c.height=1600;
  for(let tries=0;tries<60;tries++){const meta=NB().render(c,seed,back());if(['stack','mono','columns'].includes(meta.layout)&&meta.kinds.length>=2&&!isBlue(c))break;seed=NB().hash(seed,tries+1);}}
 prints.set(i,seed);return seed;
}
let shown=null,frame=0;
function fill(body,d){
 const T=DG(),i=d.sheet-1,L=i/(PLAN.length-1),r=T.rng(T.hash('plane-zettel-v2:'+SRC[i]));
 // Raten wie in document-glyphs.js build()
 const g=Math.max(0,L-.45)*.55,wordRate=.32*Math.pow(Math.max(0,(L-.4)/.6),1.4),strikeRate=L>.3?.035*L:0;
 const nouns=d.body.match(/\p{Lu}\p{Ll}{4,}/gu)||['Plane'],plan=PLAN[i].split(' '),texts=chunks(d.body,plan.filter(p=>p==='t').length),bands=[];
 body.textContent='';
 for(const part of plan){
  if(part==='t'){
   const p=el('p','dg-p');
   for(const w of texts.shift().split(/(\s+)/)){
    if(!w)continue;
    if(/^\s+$/.test(w))p.append(w);
    // v131: kein Wort wird mehr durchgestrichen; der Zufallswert wird noch gezogen, damit die Blätter sonst gleich bleiben.
    else if(r()<strikeRate&&w.length>3)p.append(w);
    else p.append(r()<wordRate?T.corruptText(r,w,.35+r()*.5):w);
   }
   body.append(p);
  }else if(part[0]==='B'){
   const b=el('div','pz-band'),px=parseInt(part.slice(1),10);b.style.flex=px?'0 0 '+px/16+'em':'1 1 0';
   body.append(b);bands.push(b);
  }else{
   const kind={x:'xrow',p:'tape',g:'glyph',n:'neural',c:'corridor'}[part];
   let text=kind==='xrow'?T.xrow(r,g):kind==='tape'?T.tape(r,T.pick(r,nouns).toUpperCase().slice(0,10)):kind==='glyph'?T.glyphRows(r,g):kind==='neural'?T.neural(r,nouns,g):T.corridor(r,g);
   if(g>.1)text=text.split('\n').map(line=>T.corruptText(r,line,g*.15,kind==='tape'||kind==='corridor')).join('\n');
   const pre=el('pre','dg-block dg-'+kind,text);pre.setAttribute('aria-hidden','true');body.append(pre);
  }
 }
 return bands;
}
// Papier, darauf die Streifen des Backroom-Zettels (gleiches Papier, gleicher Bogen wie im Entwurf).
function paper(sheet,body,canvas,bands,i){
 const rect=sheet.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const dpr=Math.min(2,window.devicePixelRatio||1),w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr),k=h/rect.height;
 canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!bands.length){NB().render(canvas,NB().hash(0x504c414e,i+1),blank());return;}
 const seed=printSeed(i),print=el('canvas');print.width=w;print.height=h;NB().render(print,seed,back());
 NB().render(canvas,seed,blank());
 // render() lässt den Kontext skaliert zurück.
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 const tmp=el('canvas');
 for(const band of bands){
  const b=band.getBoundingClientRect();let y0=(b.top-rect.top)*k,y1=(b.bottom-rect.top)*k;
  // Streifen am Blattrand laufen bis zur Kante durch.
  const first=band===body.firstElementChild,last=band===body.lastElementChild;
  if(first)y0=0;if(last)y1=h;
  y0=Math.round(y0);y1=Math.round(y1);const bh=y1-y0;if(bh<4)continue;
  tmp.width=w;tmp.height=bh;const t=tmp.getContext('2d');
  t.globalCompositeOperation='source-over';t.drawImage(print,0,y0,w,bh,0,0,w,bh);
  // Der Druck läuft an den Kanten des Streifens aus.
  const f=Math.min(22*w/W,bh/3),grad=t.createLinearGradient(0,0,0,bh);
  grad.addColorStop(0,first?'#000':'rgba(0,0,0,0)');grad.addColorStop(f/bh,'#000');
  grad.addColorStop(1-f/bh,'#000');grad.addColorStop(1,last?'#000':'rgba(0,0,0,0)');
  t.globalCompositeOperation='destination-in';t.fillStyle=grad;t.fillRect(0,0,w,bh);
  ctx.drawImage(tmp,0,y0);
 }
}
function layout(){
 if(!shown)return;const {sheet,body,canvas,d}=shown;
 body.style.fontSize=(sheet.getBoundingClientRect().width*16/W)+'px';
 const bands=fill(body,d);
 cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(shown&&shown.d===d)try{paper(sheet,body,canvas,bands,d.sheet-1);}catch(e){}});
}
// Den Leser (lore.js) auf ein Plane-Blatt umstellen: festes Blatt 3:4, Text und Streifen wie im Entwurf.
function render(sheet,body,d){
 if(!NB()||!DG()){clear(sheet,body);body.textContent=d.body;return false;}
 sheet.classList.remove('real-paper');sheet.style.backgroundImage='';sheet.classList.add('plane-note');body.classList.add('dg-sheet');
 let canvas=sheet.querySelector('canvas.plane-paper');if(!canvas){canvas=el('canvas','plane-paper');canvas.setAttribute('aria-hidden','true');sheet.prepend(canvas);}
 shown={sheet,body,canvas,d};layout();return true;
}
function clear(sheet,body){
 if(shown){cancelAnimationFrame(frame);shown=null;}
 sheet?.classList.remove('plane-note');sheet?.querySelector('canvas.plane-paper')?.remove();if(body)body.style.fontSize='';
}
window.addEventListener?.('resize',()=>{if(shown&&shown.sheet.isConnected&&shown.sheet.offsetWidth)layout();});
// Das Blatt, wie es am Boden liegt: die Zeilen des Texts, bei den späten Blättern dazwischen Druckreihen.
function floor(ctx,w,h,d){
 const T=DG(),i=d.sheet-1,r=T?T.rng(T.hash('plane-boden:'+d.id)):Math.random,share=Math.max(0,(i-3)/7);
 ctx.fillStyle='#cdc5ab';ctx.fillRect(0,0,w,h);ctx.fillStyle='#30382f';ctx.font='15px "Courier New",monospace';
 const words=d.body.split(' ');let line='',y=44;const rows=[];
 for(const word of words){if((line+word).length>34){rows.push(line);line='';}line+=word+' ';}rows.push(line);
 for(const row of rows){if(y>h-30)break;
  if(T&&r()<share){ctx.globalAlpha=.8;ctx.fillText(T.glyphWord(r,20+Math.floor(r()*12),true),28,y);}else{ctx.globalAlpha=.62;ctx.fillText(row.trimEnd(),28,y);}
  y+=21;}
 ctx.globalAlpha=1;
}
window.NovaPlaneNotes={is,render,clear,floor,printSeed,PLAN,SRC};
})();
