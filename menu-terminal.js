// v108: the menu as a quiet system terminal (from Unreal_Nova_2000_GUI_Entwurf, approved by the
// author): black, phosphor green, mono font, mouse-clickable, arrow keys and Enter. On the title
// and loading screen it fills the window and shows the foggy-field photo in its original colours;
// paused, it is a box over the dimmed game. Debug turns amber. The in-game HUD is unchanged.
// The terminal drives the existing menu controls (#start, #newGame, #quality, sliders …), which
// stay in the page hidden, so game.js and boot.js keep working with them as before.
// Key bindings: a remapping layer turns the chosen keys into the game's default key codes.
(() => {
'use strict';
const $=s=>document.querySelector(s),byId=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const menuEl=byId('menu');if(!menuEl)return;
const STORE='nova.terminal.v1',BIND_STORE='nova.keybinds.v1',SAVE_STORE='nova.saves.v1';
let storage=null;try{storage=window.localStorage;}catch(e){}
const readJSON=(k,d)=>{try{return JSON.parse(storage?.getItem(k)||'null')??d;}catch(e){return d;}};
const writeJSON=(k,v)=>{try{storage?.setItem(k,JSON.stringify(v));}catch(e){}};

/* ===================== Key bindings ===================== */
const ACTIONS=[
 {g:'BEWEGUNG'},
 {id:'fwd',n:'Vorwärts',k:['KeyW','ArrowUp']},
 {id:'back',n:'Rückwärts',k:['KeyS','ArrowDown']},
 {id:'left',n:'Links',k:['KeyA','ArrowLeft']},
 {id:'right',n:'Rechts',k:['KeyD','ArrowRight']},
 {id:'run',n:'Laufen (gedrückt halten)',k:['KeyQ','ShiftLeft']},
 {id:'jump',n:'Springen',k:['Space',null]},
 {g:'HANDELN'},
 {id:'use',n:'Lesen · untersuchen · sprechen',k:['KeyE',null]},
 {id:'take',n:'Einpacken (Zettel, Schriftstück, Fund)',k:['KeyG',null]},
 {id:'mask',n:'Gasmaske auf / ab',k:['KeyM',null]},
 {id:'light',n:'Taschenlampe ein / aus',k:['KeyF',null]},
 {id:'binoc',n:'Fernglas',k:['Digit1',null]},
 {id:'xhair',n:'Fadenkreuz ein / aus',k:['Digit0',null]},
 {g:'AUSRÜSTUNG'},
 {id:'inv',n:'Feldtasche',k:['KeyI',null]},
 {id:'map',n:'Karte und Kompass',k:['KeyK',null]},
 {id:'cam',n:'Kamera hervorholen / wegstecken',k:['KeyV',null]},
 {id:'photos',n:'Fotos',k:['KeyJ',null]},
 {id:'shutter',n:'Aufnahme',ctx:'cam',k:['Space',null]},
 {g:'BEOBACHTEN'},
 {id:'fly',n:'Freiflug ein / aus',k:['KeyP',null]},
 {id:'up',n:'Freiflug: hoch',ctx:'fly',k:['Space',null]},
 {id:'down',n:'Freiflug: herunter',ctx:'fly',k:['ControlLeft','KeyC']},
 {id:'animal',n:'Tierkamera / zurück',k:['KeyT',null]},
 {id:'npc',n:'Figurenkamera / zurück',k:['KeyN',null]},
 {id:'prev',n:'Vorheriges Ziel',ctx:'obs',k:['ArrowLeft',null]},
 {id:'next',n:'Nächstes Ziel',ctx:'obs',k:['ArrowRight',null]},
 {g:'SYSTEM'},
 {id:'pause',n:'Pause · Menü · schließen',k:['Escape',null],locked:true},
];
const ACT=ACTIONS.filter(a=>a.id);
const CTX={cam:'bei gezückter Kamera',fly:'im Freiflug',obs:'in Tier-/Figurenkamera'};
const defaultBinds=()=>Object.fromEntries(ACT.map(a=>[a.id,[...a.k]]));
const binds=Object.assign(defaultBinds(),readJSON(BIND_STORE,{}));
for(const a of ACT)if(!Array.isArray(binds[a.id])||binds[a.id].length!==2)binds[a.id]=[...a.k];
binds.pause=['Escape',null];
// physical code -> list of default codes it stands for; codes whose meaning was moved away are swallowed.
let remap=new Map(),swallow=new Set();
function rebuildRemap(){
 // For every pressed key: the default codes of all actions it is bound to. Keys whose only
 // meaning is their own stay untouched; default keys bound to nothing any more do nothing.
 const means=new Map();
 for(const a of ACT)binds[a.id].forEach((c,i)=>{if(!c)return;const d=a.k[i]||a.k.find(Boolean);if(!d)return;if(!means.has(c))means.set(c,new Set());means.get(c).add(d);});
 remap=new Map();swallow=new Set();
 for(const [c,set]of means)if(set.size>1||!set.has(c))remap.set(c,set);
 for(const a of ACT)for(const d of a.k)if(d&&!means.has(d))swallow.add(d);
}
rebuildRemap();
const SHORT={Escape:'ESC',Tab:'TAB',CapsLock:'FEST',ShiftLeft:'⇧',ShiftRight:'⇧',ControlLeft:'STRG',ControlRight:'STRG',AltLeft:'ALT',AltRight:'ALTGR',Space:'LEERTASTE',
 Enter:'⏎',Backspace:'⌫',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',IntlBackslash:'<',Comma:',',Period:'.',Slash:'-',BracketLeft:'Ü',BracketRight:'+',
 Semicolon:'Ö',Quote:'Ä',Minus:'ß',Equal:'´',Backquote:'^',Backslash:'#',KeyY:'Z',KeyZ:'Y',Mouse0:'L',Mouse1:'M',Mouse2:'R',Mouse3:'4',Mouse4:'5'};
const LONG={ShiftLeft:'UMSCHALT L',ShiftRight:'UMSCHALT R',ControlLeft:'STRG L',ControlRight:'STRG R',AltLeft:'ALT',AltRight:'ALT GR',CapsLock:'FESTSTELL',
 Space:'LEERTASTE',Enter:'EINGABE',Backspace:'RÜCKTASTE',Mouse0:'MAUS LINKS',Mouse1:'MAUS MITTE',Mouse2:'MAUS RECHTS',Mouse3:'MAUS 4',Mouse4:'MAUS 5',Tab:'TAB',Escape:'ESC'};
let layoutMap=null;
if(navigator.keyboard&&navigator.keyboard.getLayoutMap)navigator.keyboard.getLayoutMap().then(m=>{layoutMap=m;if(view==='controls')open('controls');}).catch(()=>{});
function keyShort(c){
 if(!c)return '';
 if(layoutMap&&/^(Key|Digit|Comma|Period|Slash|Semicolon|Quote|Bracket|Minus|Equal|Backquote|Backslash|IntlBackslash)/.test(c)&&layoutMap.get(c))return layoutMap.get(c).toUpperCase();
 if(SHORT[c])return SHORT[c];if(/^Key/.test(c))return c.slice(3);if(/^Digit/.test(c))return c.slice(5);if(/^Numpad/.test(c))return 'NUM '+c.slice(6);
 return c.toUpperCase();
}
const keyLong=c=>!c?'—':(LONG[c]||keyShort(c));
// The remapping layer. It runs before the game's own listeners (capture phase on window).
const typing=()=>{const t=document.activeElement?.tagName;return t==='INPUT'||t==='TEXTAREA'||t==='SELECT'||document.activeElement?.isContentEditable;};
const forwarding=new Set();
function emit(type,code,repeat){const ev=new KeyboardEvent(type,{code,key:code,repeat,bubbles:true,cancelable:true});forwarding.add(ev);window.dispatchEvent(ev);forwarding.delete(ev);}
function remapKey(e){
 if(forwarding.has(e)||!e.isTrusted||capture||typing()||!menuEl.hidden)return;
 const to=remap.get(e.code);
 if(to){e.stopImmediatePropagation();e.preventDefault();for(const d of to)emit(e.type,d,e.repeat);return;}
 if(swallow.has(e.code)){e.stopImmediatePropagation();e.preventDefault();}
}
addEventListener('keydown',remapKey,true);addEventListener('keyup',remapKey,true);
function remapMouse(e){
 if(capture||!menuEl.hidden)return;const to=remap.get('Mouse'+e.button);if(!to)return;
 for(const d of to)emit(e.type==='mousedown'?'keydown':'keyup',d,false);
}
addEventListener('mousedown',remapMouse,true);addEventListener('mouseup',remapMouse,true);

/* ===================== Settings of the terminal itself ===================== */
const sets=Object.assign({crt:true,clicks:true},readJSON(STORE,{}));
const persist=()=>writeJSON(STORE,sets);

/* ===================== Sound ===================== */
let ac=null;
function blip(f=880,d=.03,v=.035){
 if(!sets.clicks||byId('sound')?.getAttribute('aria-pressed')==='false')return;
 try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=f;g.gain.value=v;
  o.connect(g).connect(ac.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.stop(ac.currentTime+d+.01);}catch(e){}
}

/* ===================== DOM ===================== */
const ui=document.createElement('div');ui.id='novaTerm';ui.className='on';
ui.innerHTML=`<div id="ntTerm"><div id="ntMain"><nav id="ntMenu" aria-label="Hauptmenü"></nav>
<section id="ntPaneBox" aria-live="polite"><div class="nt-pic" id="ntPic"><img id="ntPicImg" alt="" decoding="sync"></div><div id="ntPane" hidden></div></section></div>
<div id="ntFoot"><span>↑↓ wählen · ⏎ öffnen · <button type="button" id="ntEsc">Esc zurück</button> · Maus: klicken</span><span id="ntMsg"></span><span id="ntClock">--:--</span></div></div>
<div id="ntBoot" hidden></div>`;
menuEl.prepend(ui);
document.body.classList.add('nova-terminal');
// v126: a picture set straight into the page (this menu photo, the plant and mushroom cards, game
// over, ENDE) is asked for again when its request fails, like the textures in load-retry.js. The web
// version fetches each of them over the network, and one dropped connection left a broken picture.
// It stands here because the menu photo is the first such picture, requested before load-retry.js is
// there. Error events do not bubble, so they are caught on the way down (capture); while attempts
// remain the picture's own error handler does not hear of it.
{const WAITS=[600,1500,3000,6000,10000,15000],state=new WeakMap(),plain=s=>s.replace(/[?&]retry=\d+-\d+$/,'');
 document.addEventListener('error',e=>{
  const img=e.target;if(!img||img.tagName!=='IMG')return;
  const src=img.getAttribute('src');if(!src||/^(data|blob):/.test(src))return;
  const base=plain(src);let s=state.get(img);if(!s||s.base!==base)state.set(img,s={base,tries:0});
  if(s.tries>=WAITS.length){state.delete(img);return;}   // every attempt failed: now it is an error
  e.stopImmediatePropagation();
  const n=++s.tries,next=n===1?base:base+(base.includes('?')?'&':'?')+'retry='+n+'-'+Date.now();
  setTimeout(()=>{if(img.getAttribute('src')===src)img.src=next;},WAITS[n-1]);   // unless the page moved on to another picture
 },true);
 document.addEventListener('load',e=>{if(e.target?.tagName==='IMG')state.delete(e.target);},true);}
{const path='assets/menu-background.webp',img=byId('ntPicImg');img.src=window.NOVA_ASSET_DATA?.[path]||path;}
const pane=byId('ntPane'),pic=byId('ntPic');

/* ===================== Game state from the existing controls ===================== */
const startBtn=byId('start');
const running=()=>startBtn.textContent.trim()==='Resume';
const ready=()=>!startBtn.disabled&&!!window.nova;
const api=()=>window.nova;
function clickWithoutConfirm(el){const c=window.confirm;window.confirm=()=>true;try{el.click();}finally{window.confirm=c;}}

/* ===================== Loading status (title and loading screen) ===================== */
let loadText='',loadPct=null,loadError=false;
function translateStatus(t){
 t=String(t||'').trim();let m;loadError=false;loadPct=null;
 if((m=t.match(/Loading world · (\d+) \/ (\d+)/))){loadPct=+m[1]/Math.max(1,+m[2])*.7;return 'WELT WIRD GELADEN';}
 if((m=t.match(/Preparing world · (\d+)%/))){loadPct=.7+.3*(+m[1]/100);return 'WELT WIRD VORBEREITET';}
 if(/Preparing world/.test(t)){loadPct=.7;return 'WELT WIRD VORBEREITET';}
 if(/Building the coast/.test(t)){loadPct=.02;return 'KÜSTE WIRD GEBAUT';}
 if(/Loading title theme/.test(t)){loadPct=0;return 'TITELMUSIK WIRD GELADEN';}
 if((m=t.match(/(\d+) species · ready/))){return 'BEREIT · '+m[1]+' ARTEN';}
 if(/textures failed/.test(t)){loadError=true;return 'EINIGE TEXTUREN FEHLEN · NEU LADEN';}
 if(/preparation failed/.test(t)){loadError=true;return 'VORBEREITUNG FEHLGESCHLAGEN · NEU LADEN';}
 if(/could not load/.test(t)){loadError=true;return 'DIE WELT KONNTE NICHT GELADEN WERDEN · NEU LADEN';}
 if(/3D graphics are unavailable/.test(t)){loadError=true;return '3D-GRAFIK NICHT VERFÜGBAR · HARDWAREBESCHLEUNIGUNG EINSCHALTEN';}
 return t.toUpperCase();
}
const bar=(p,n=20)=>{const k=Math.round(clamp(p,0,1)*n);return '█'.repeat(k)+'░'.repeat(n-k);};
function updateLoad(){
 loadText=translateStatus(byId('loadStatus')?.textContent);
 const m=byId('ntMsg');
 if(!ready()&&!loadError&&loadPct!==null){m.textContent=`${loadText} ${bar(loadPct)} ${Math.round(loadPct*100)} %`;m.classList.add('load');}
 else if(!ready()||loadError){m.textContent=loadText;m.classList.toggle('load',!loadError);}
 else if(m.classList.contains('load')){m.classList.remove('load');msg(loadText);}
 renderMenu();
}
new MutationObserver(updateLoad).observe(byId('loadStatus'),{childList:true,characterData:true,subtree:true});
new MutationObserver(()=>{renderMenu();if(view==='debug')refreshDebug();}).observe(startBtn,{attributes:true,childList:true,subtree:true,characterData:true});

/* ===================== Menu ===================== */
const MENU=[
 {id:'play',de:()=>running()?'FORTSETZEN':'SPIELEN',off:()=>!ready()},
 {id:'new',de:()=>'NEUES SPIEL',off:()=>!ready()},
 '-',
 {id:'items',de:()=>'GEGENSTÄNDE'},
 '-',
 {id:'save',de:()=>'SPEICHERN',off:()=>!running()},
 {id:'load',de:()=>'LADEN'},
 '-',
 {id:'controls',de:()=>'STEUERUNG'},
 {id:'settings',de:()=>'EINSTELLUNGEN'},
 '-',
 {id:'quit',de:()=>'BEENDEN'},
 {id:'debug',de:()=>'DEBUG',debug:true},
];
const ITEMS=MENU.filter(m=>m!=='-');
let view='home',sel=0,capture=null,busy=false,ctlTab='keys';
function renderMenu(){
 const L=byId('ntMenu');L.innerHTML='';
 MENU.forEach(m=>{
  if(m==='-'){L.insertAdjacentHTML('beforeend','<div class="nt-sep"></div>');return;}
  const i=ITEMS.indexOf(m),b=document.createElement('button');b.type='button';
  b.className='nt-mi'+(m.debug?' nt-debug-entry':'')+(i===sel?' sel':'')+(view===m.id?' open':'')+(m.off&&m.off()?' off':'');
  b.innerHTML=`<span class="cur"></span><span>${m.de()}</span>`;
  b.onmouseenter=()=>{if(sel!==i){sel=i;markSel();}};
  b.onclick=()=>{sel=i;activate(m.id);};
  L.appendChild(b);
 });
}
function markSel(){document.querySelectorAll('#ntMenu .nt-mi').forEach((b,i)=>b.classList.toggle('sel',i===sel));blip(1400,.01,.015);}
function activate(id){
 if(busy)return;blip(660,.035);
 // On the title screen SPIELEN continues the AUTO save if there is one (as in the draft);
 // NEUES SPIEL starts fresh.
 if(id==='play'){if(!ready()){msg('Die Welt wird noch geladen …');return;}closeTerminalPane();
  if(!running()&&slotMeta()[0]){diskRun('ЗАГРУЗКА',()=>null,()=>{if(!api().save.read(0))startBtn.click();});return;}
  startBtn.click();return;}
 open(id);
}
function open(id){
 capture=null;view=id;
 document.body.classList.toggle('nt-debug',id==='debug');
 pane.innerHTML='';pane.scrollTop=0;pane.hidden=id==='home';pic.hidden=id!=='home';
 ({home:()=>{},new:paneNew,items:paneItems,save:()=>paneSlots('save'),load:()=>paneSlots('load'),controls:paneControls,settings:paneSettings,quit:paneQuit,debug:paneDebug})[id](pane);
 renderMenu();
}
function closeTerminalPane(){if(view!=='home')open('home');}
function msg(t){const m=byId('ntMsg');if(m.classList.contains('load')&&!ready())return;m.textContent=t;clearTimeout(msg.t);msg.t=setTimeout(()=>{if(!m.classList.contains('load'))m.textContent='';},4000);}
const head=(t,r='')=>`<div class="nt-phead"><span class="t">${t}</span><span class="dim">${r}</span></div>`;

/* ===================== New game ===================== */
function paneNew(p){
 p.innerHTML=head('NEUES SPIEL')+
 (running()?'<p>Das laufende Spiel wird beendet. <span class="hi">Alles seit der letzten Sicherung geht verloren.</span> Eingepackte Schriftstücke bleiben erhalten.</p>':'<p>Ein neues Spiel beginnt an der Brücke.</p>')+
 `<div class="nt-actions"><button type="button" class="tb pri" id="ntNewYes">NEU BEGINNEN</button>${running()?'<button type="button" class="tb" id="ntNewSave">ERST SPEICHERN</button>':''}<button type="button" class="tb" id="ntNewNo">ABBRECHEN</button></div>`;
 byId('ntNewYes').onclick=()=>{if(!ready()){msg('Die Welt wird noch geladen …');return;}open('home');if(running())clickWithoutConfirm(byId('newGame'));else startBtn.click();};
 byId('ntNewNo').onclick=()=>open('home');
 if(byId('ntNewSave'))byId('ntNewSave').onclick=()=>open('save');
}

/* ===================== Items (v117) ===================== */
// Everything the player has gathered: notes (Zettel) and documents packed with G, the camera's
// photos, and the plant and mushroom cards of this game (window.nova.items() in game.js).
const ITEM_TABS=[['notes','ZETTEL'],['documents','SCHRIFTSTÜCKE'],['photos','FOTOS'],['plants','PFLANZEN'],['mushrooms','PILZE']];
const EMPTY={notes:'Noch keine Zettel eingepackt.',documents:'Noch keine Schriftstücke eingepackt.',photos:'Noch keine Aufnahmen.',plants:'In diesem Spiel noch keine Pflanze bestimmt.',mushrooms:'In diesem Spiel noch keine Pilze gefunden.'};
let itemTab='notes',itemDetail=null;
const nn=n=>String(n).padStart(2,'0');
const dateOf=ts=>ts?fmtDate(ts):'';
const docDate=d=>(d||'').split('-').reverse().join('.');
function paneItems(p=pane){
 const data=api()?.items?.();
 if(!data){p.innerHTML=head('GEGENSTÄNDE')+'<p>Die Welt wird noch geladen …</p>';return;}
 const list=data[itemTab]||[];if(itemDetail!==null&&!list[itemDetail])itemDetail=null;
 p.innerHTML=head('GEGENSTÄNDE',itemDetail===null?'':`${nn(itemDetail+1)} / ${nn(list.length)}`)+
  '<div class="nt-tabs">'+ITEM_TABS.map(([k,n])=>`<button type="button" class="tab${k===itemTab?' on':''}" data-tab="${k}">${n} <span class="cnt">${data[k].length}</span></button>`).join('')+'</div><div id="ntItems" class="nt-items"></div>';
 p.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{itemTab=b.dataset.tab;itemDetail=null;blip(1200,.02);paneItems(p);p.scrollTop=0;});
 const box=byId('ntItems');
 if(!list.length){box.innerHTML=`<p class="dim">${EMPTY[itemTab]}</p>`;return;}
 if(itemDetail===null)itemList(box,list,p);else itemView(box,list[itemDetail],p);
}
function itemList(box,list,p){
 if(itemTab==='photos'){
  box.innerHTML='<div class="nt-thumbs">'+list.map((f,i)=>`<button type="button" class="thumb" data-i="${i}"><img alt="" src="${esc(f.url)}"><span>${nn(list.length-i)} · ${esc(f.place||'')}</span></button>`).join('')+'</div>';
 }else{
  const row=(i,a,b,c)=>`<tr class="s" data-i="${i}"><td>${a}</td><td>${b}</td><td class="dim">${c}</td></tr>`;
  const rows=list.map((x,i)=>itemTab==='notes'?row(i,nn(list.length-i),'Zettel'+(x.place?' · '+esc(x.place):''),esc(dateOf(x.at)))
   :itemTab==='documents'?row(i,nn(i+1),esc(x.title),esc(docDate(x.date)))
   :row(i,nn(x.number),esc(x.name),esc(x.latin)+(itemTab==='mushrooms'&&x.count?' · '+x.count+' eingepackt':''))).join('');
  box.innerHTML=`<table class="nt-slots nt-itemlist"><tbody>${rows}</tbody></table>`;
 }
 box.querySelectorAll('[data-i]').forEach(el=>el.onclick=()=>{itemDetail=+el.dataset.i;blip(880,.03);paneItems(p);p.scrollTop=0;});
}
function itemNav(){return '<div class="nt-actions nt-itemnav"><button type="button" class="tb" data-nav="back">ZURÜCK</button><button type="button" class="tb" data-nav="-1">◄</button><button type="button" class="tb" data-nav="1">►</button></div>';}
function itemsStep(d){const n=(api()?.items?.()[itemTab]||[]).length;if(!n)return;itemDetail=((itemDetail??0)+d+n)%n;blip(1200,.02);paneItems();pane.scrollTop=0;}
function itemsBack(){itemDetail=null;blip(520,.03);paneItems();}
function facts(rows){return rows.filter(([,v])=>v&&(!Array.isArray(v)||v.length)).map(([k,v])=>`<h3>${k}</h3>`+(Array.isArray(v)?'<ul>'+v.map(x=>`<li>${esc(x)}</li>`).join('')+'</ul>':`<p>${esc(v)}</p>`)).join('');}
function itemView(box,x,p){
 let html=itemNav();
 if(itemTab==='notes')html+=`<div class="nt-note"><canvas id="ntNoteCanvas" width="576" height="768"></canvas><p class="note">${esc(x.place||'Zettel')}${x.at?' · '+esc(dateOf(x.at)):''}</p></div>`;
 else if(itemTab==='documents')html+=`<div class="nt-doc"><p class="hi">${esc(x.title)}</p><p class="note">${esc(docDate(x.date))}${x.medium==='printout'?' · Ausdruck':''}</p><div class="body">${esc(x.body)}</div></div>`;
 else if(itemTab==='photos')html+=`<div class="nt-photo"><img alt="" src="${esc(x.url)}"><p class="note">${esc(x.place||'')} · ${x.bearing}° · ${esc(dateOf(x.created))}</p></div>`;
 else if(itemTab==='plants')html+=`<div class="nt-card"><div class="txt"><p class="hi">${nn(x.number)} · ${esc(x.name)}</p><p class="dim">${esc(x.latin)}${x.family?' · '+esc(x.family):''}</p>`+facts([['MERKMALE',x.traits],['STANDORT',x.ecology],['INHALTSSTOFFE',x.constituents],['GIFTIGKEIT',x.toxicity],['NUTZUNG',x.use],['VERWECHSLUNG',x.confusion]])+`</div>${x.photo?`<img alt="" src="${esc(x.photo)}">`:''}</div>`;
 else html+=`<div class="nt-card"><div class="txt"><p class="hi">${nn(x.number)} · ${esc(x.name)}</p><p class="dim">${esc(x.latin)}${x.count?' · '+x.count+' eingepackt':''}</p>`+facts([['AUSSEHEN',x.appearance],['GERUCH',x.smell],['STANDORT',x.ecology],['INHALTSSTOFFE',x.constituents],['GIFTIGKEIT',x.toxicity],['VERWENDUNG',x.use]])+`</div>${x.photo?`<img alt="" src="${esc(x.photo)}">`:''}</div>`;
 box.innerHTML=html;
 box.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>b.dataset.nav==='back'?itemsBack():itemsStep(+b.dataset.nav));
 if(itemTab==='notes'){const c=byId('ntNoteCanvas');try{api().drawNote(c,x.seed);}catch(e){c.replaceWith(Object.assign(document.createElement('p'),{textContent:'Der Zettel lässt sich nicht anzeigen.'}));}}
}

/* ===================== Save / load ===================== */
const pad=n=>String(n).padStart(2,'0');
const fmtTime=s=>{s=Math.max(0,Math.floor(s||0));return [s/3600|0,(s/60|0)%60,s%60].map(pad).join(':');};
function fmtDate(ts){const d=new Date(ts);return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${String(d.getFullYear()).slice(2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;}
function slotMeta(){return api()?.save?.list?.()||readJSON(SAVE_STORE,{slots:{}}).slots||{};}
function paneSlots(mode,p=pane){
 const isSave=mode==='save';
 if(isSave&&!running()){
  p.innerHTML=head('SPEICHERN')+'<p>Kein laufendes Spiel.</p><div class="nt-actions"><button type="button" class="tb" id="ntToLoad">LADEN</button></div>';
  byId('ntToLoad').onclick=()=>open('load');return;
 }
 const why=isSave?api()?.save?.blocked?.():null;
 p.innerHTML=head(isSave?'SPEICHERN':'LADEN','A:\\SAVE')+(why?`<p class="hi">${esc(why)}</p>`:'')+
 '<table class="nt-slots"><thead><tr><th>NR</th><th>ORT</th><th>NOTIZEN</th><th>SPIELZEIT</th><th>GESICHERT</th><th></th></tr></thead><tbody id="ntSlotBody"></tbody></table><div class="nt-prog" id="ntProg"></div>'+
 (isSave?'<p class="note">Platz AUTO sichert von selbst: beim Öffnen des Menüs und alle fünf Minuten.</p>':'<p class="note">Spielstände bleiben in diesem Browser gespeichert.</p>');
 const tb=byId('ntSlotBody'),saves=slotMeta();
 for(let n=0;n<=8;n++){
  const s=saves[n],tr=document.createElement('tr');
  const ro=(isSave&&(n===0||!!why))||(!isSave&&!s);
  tr.className=ro?'ro':'s';
  tr.innerHTML=`<td>${n===0?'AUTO':pad(n)}</td>`+(s
   ?`<td>${esc(s.ort)}</td><td>${s.notes} / ${s.total}</td><td>${fmtTime(s.secs)}</td><td>${fmtDate(s.ts)}</td><td>${n>0?'<button type="button" class="x" title="Löschen">×</button>':''}</td>`
   :`<td colspan="4" class="dim">${n===0&&isSave?'automatisch':'—'}</td><td></td>`);
  if(!ro)tr.onclick=e=>{
   if(e.target.closest('.x')){askRow(tr,`Platz ${pad(n)} löschen?`,'LÖSCHEN',()=>{api()?.save?.remove(n);paneSlots(mode);msg('Platz '+pad(n)+' gelöscht');});return;}
   if(isSave){if(s)askRow(tr,`Platz ${pad(n)} überschreiben?`,'ÜBERSCHREIBEN',()=>doSave(n,mode));else doSave(n,mode);}
   else{if(!ready()){msg('Die Welt wird noch geladen …');return;}if(running())askRow(tr,'Nicht gesicherter Fortschritt geht verloren.','LADEN',()=>doLoad(n));else doLoad(n);}
  };
  tb.appendChild(tr);
 }
}
function askRow(tr,text,yes,fn){
 document.querySelectorAll('#ntPane tr.ask').forEach(r=>r.remove());document.querySelectorAll('#ntPane tr.s.sel').forEach(r=>r.classList.remove('sel'));
 tr.classList.add('sel');const a=document.createElement('tr');a.className='ask';
 a.innerHTML=`<td></td><td colspan="5">${text}<br><button type="button" class="tb pri">${yes}</button><button type="button" class="tb">ABBRECHEN</button></td>`;
 tr.after(a);blip(220,.08,.04);const [y,n]=a.querySelectorAll('button');
 y.onclick=e=>{e.stopPropagation();a.remove();fn();};n.onclick=e=>{e.stopPropagation();a.remove();tr.classList.remove('sel');};
}
function diskRun(label,work,done){
 busy=true;const P=byId('ntProg');let k=0,result=null,error=null;const N=24;
 try{result=work();}catch(e){error=e;}
 const t=setInterval(()=>{
  k++;if(P)P.textContent=`${label} ${'█'.repeat(k)}${'░'.repeat(N-k)} ${Math.round(k/N*100)}%`;
  if(k%3===0)blip(180+Math.random()*90,.02,.025);
  if(k>=N){clearInterval(t);busy=false;done(result,error);}
 },35);
}
function doSave(n,mode){
 diskRun('ЗАПИСЬ',()=>api().save.write(n),(r,e)=>{
  paneSlots(mode);const P=byId('ntProg');
  if(e||!r){P.textContent='Speichern fehlgeschlagen: '+(e?.message||'unbekannt');blip(160,.2,.04);return;}
  P.textContent='Gespeichert · Platz '+pad(n);blip(990,.05);
 });
}
function doLoad(n){
 diskRun('ЗАГРУЗКА',()=>null,()=>{
  const P=byId('ntProg');let ok=false,err=null;
  try{ok=api().save.read(n);}catch(e){err=e;}
  if(!ok){if(P)P.textContent='Laden fehlgeschlagen'+(err?': '+err.message:'');blip(160,.2,.04);return;}
  blip(990,.05);open('home');
 });
}

/* ===================== Controls ===================== */
// v129: the mouse settings stand at the top of the page (they were behind a tab that
// was easy to miss); the keys follow below.
function paneControls(p){
 p.innerHTML=head('STEUERUNG')+'<h3>MAUS</h3><div id="ntMouse"></div><h3>TASTATUR</h3><p class="note">Feld anklicken, dann Taste drücken</p><div id="ntCtl"></div>';
 ctlMouse(byId('ntMouse'));ctlKeys(byId('ntCtl'));
}
const KB=[
 ['Escape','·','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0'],
 ['Tab','KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP','BracketLeft'],
 ['CapsLock','KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL','Semicolon','Quote'],
 ['ShiftLeft','IntlBackslash','KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period','Slash','ShiftRight'],
 ['ControlLeft','AltLeft','Space','AltRight','ControlRight'],
];
const KW={Tab:42,CapsLock:50,ShiftLeft:38,ShiftRight:58,ControlLeft:42,ControlRight:42,AltLeft:34,AltRight:42,Space:180};
const usersOf=code=>ACT.filter(a=>binds[a.id].includes(code));
function keyCap(code){
 if(code==='·')return '<span class="kc gap"></span>';
 const u=usersOf(code);
 return `<span class="kc${u.length?' b':''}" data-code="${code}" style="${KW[code]?'min-width:'+KW[code]+'px':''}">${esc(keyShort(code))}</span>`;
}
function ctlKeys(c){
 c.innerHTML=`<div class="kbwrap"><div class="kb">${KB.map(r=>`<div class="r">${r.map(keyCap).join('')}</div>`).join('')}</div>
 <div class="arrows">${['·','ArrowUp','·','ArrowLeft','ArrowDown','ArrowRight'].map(keyCap).join('')}</div>
 <div class="mouse">${['Mouse0','Mouse1','Mouse2'].map(keyCap).join('')}</div></div>
 <div id="ntKbInfo" class="note"></div><div id="ntConflict" hidden></div><div id="ntKrows"></div>
 <div class="nt-actions"><button type="button" class="tb" id="ntKReset">STANDARD</button><span class="note" id="ntKSaved"></span></div>
 <p class="note">Rücktaste löscht ein Feld · Esc bricht ab und bleibt fest für Pause / Zurück. Die Hinweise im Spiel nennen weiter die Standardtasten.</p>`;
 const R=byId('ntKrows');let html='';
 ACTIONS.forEach(a=>{
  if(a.g){html+=`<h3>${a.g}</h3>`;return;}
  html+=`<div class="krow" data-act="${a.id}"><span>${esc(a.n)}</span><span class="ctx">${a.ctx?CTX[a.ctx]:''}</span>`+
   [0,1].map(i=>{const k=binds[a.id][i];
    if(a.locked)return i===0?`<span class="kcell locked" title="Fest belegt">${keyLong(k)}</span>`:'<span></span>';
    const on=capture&&capture.act===a.id&&capture.slot===i;
    return `<button type="button" class="kcell${k?'':' empty'}${on?' cap-on':''}" data-slot="${i}">${on?'TASTE?':k?esc(keyLong(k)):'—'}</button>`;}).join('')+'</div>';
 });
 R.innerHTML=html;
 R.querySelectorAll('.krow').forEach(row=>{
  const id=row.dataset.act;row.onmouseenter=()=>hl(binds[id]);row.onmouseleave=()=>hl([]);
  row.querySelectorAll('button.kcell').forEach(b=>b.onclick=e=>{e.stopPropagation();if(capture&&capture.act===id&&capture.slot===+b.dataset.slot)return;capture={act:id,slot:+b.dataset.slot};blip(1200,.025);ctlKeys(c);});
 });
 c.querySelectorAll('.kc.b').forEach(k=>{
  k.onmouseenter=()=>{const u=usersOf(k.dataset.code);byId('ntKbInfo').innerHTML=`<span class="hi">${esc(keyLong(k.dataset.code))}</span> · ${u.map(a=>esc(a.n)+(a.ctx?` (${CTX[a.ctx]})`:'')).join(' · ')}`;hl([k.dataset.code]);};
  k.onmouseleave=()=>{byId('ntKbInfo').textContent='';hl([]);};
 });
 byId('ntKReset').onclick=()=>{
  const b=byId('ntKReset');if(b.dataset.ask){Object.assign(binds,defaultBinds());saveBinds();capture=null;ctlKeys(c);msg('Standardbelegung');return;}
  b.dataset.ask=1;b.textContent='ALLE ZURÜCKSETZEN? NOCHMAL KLICKEN';setTimeout(()=>{if(b.isConnected){delete b.dataset.ask;b.textContent='STANDARD';}},3500);
 };
}
function saveBinds(){const out={};for(const a of ACT)out[a.id]=binds[a.id];writeJSON(BIND_STORE,out);rebuildRemap();}
function hl(codes){document.querySelectorAll('#ntPane .kc[data-code]').forEach(k=>k.classList.toggle('hl',codes.includes(k.dataset.code)));}
function clashes(actId,code){const a=ACT.find(x=>x.id===actId);return ACT.filter(o=>o.id!==actId&&(o.ctx||'')===(a.ctx||'')&&binds[o.id].includes(code));}
function assign(code){
 const {act,slot}=capture,c=byId('ntCtl');
 if(code==='Escape'){capture=null;ctlKeys(c);return;}
 const mine=binds[act],other=mine.indexOf(code);
 if(other===slot){capture=null;ctlKeys(c);return;}
 const cl=clashes(act,code);
 if(cl.length){
  const o=cl[0],old=mine[slot];capture=null;ctlKeys(c);
  const box=byId('ntConflict');box.hidden=false;
  const row=c.querySelector(`.krow[data-act="${act}"]`);if(row){row.after(box);box.scrollIntoView({block:'nearest'});}
  box.innerHTML=`<span class="hi">${esc(keyLong(code))}</span> ist schon belegt: ${esc(o.n)}<br><button type="button" class="tb pri" id="ntCfSwap">TAUSCHEN</button><button type="button" class="tb" id="ntCfTake">ÜBERNEHMEN</button><button type="button" class="tb" id="ntCfNo">ABBRECHEN</button>`;
  blip(200,.1,.04);
  const apply=swap=>{const oi=binds[o.id].indexOf(code);binds[o.id][oi]=swap?(old||null):null;setKey(act,slot,code);};
  byId('ntCfSwap').onclick=()=>apply(true);byId('ntCfTake').onclick=()=>apply(false);byId('ntCfNo').onclick=()=>{box.hidden=true;};
  return;
 }
 if(other>=0)mine[other]=null;
 setKey(act,slot,code);
}
function setKey(act,slot,code){
 binds[act][slot]=code;capture=null;saveBinds();blip(990,.04);
 const c=byId('ntCtl');ctlKeys(c);const row=c.querySelector(`.krow[data-act="${act}"]`);if(row)row.classList.add('flash');
 byId('ntKSaved').textContent='gespeichert';
}
// Sliders and switches act on the game's own (hidden) controls.
function setInput(id,v){const el=byId(id);if(!el)return;el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
const num=id=>Number(byId(id)?.value)||0;
const checked=id=>!!byId(id)?.checked;
function setCheck(id,v){const el=byId(id);if(!el)return;el.checked=!!v;el.dispatchEvent(new Event('change',{bubbles:true}));}
const mouseStyle=()=>byId('mouseStyle')?.value==='soft'?'soft':'halo';
function ctlMouse(c){
 c.innerHTML='<div class="nt-set" id="ntMSet"></div><div class="nt-testfeld" id="ntTf"><span class="lbl">Testfeld</span><span class="xh" id="ntTfx">+</span></div>'+
  '<p class="note">HALO: Jede Bewegung wird gleichmäßig über einen kurzen Nachlauf verteilt und hört mit der Hand auf (50 % = 80 ms). WEICH: die Glättung bis Version 128, die nachgleitet. 0 %: direkt.<br>Ohne Windows-Beschleunigung dreht sich der Blick immer gleich weit pro Zentimeter Maus, egal wie schnell die Hand ist.<br>Maustasten lassen sich unter TASTATUR jeder Aktion zuweisen.</p>';
 const S=byId('ntMSet'),ms=()=>num('mouseSmoothing');
 addRow(S,'EMPFINDLICHKEIT',slider({min:25,max:200,step:5,get:()=>num('mouseSensitivity'),set:v=>setInput('mouseSensitivity',v),fmt:v=>v+' %'}));
 addRow(S,'MAUSFÜHRUNG',choice([['halo','HALO'],['soft','WEICH']],mouseStyle,v=>{setInput('mouseStyle',v);lag.redraw();}));
 const lag=slider({min:0,max:100,step:5,get:ms,set:v=>setInput('mouseSmoothing',v),fmt:v=>v?v+' %'+(mouseStyle()==='halo'?' · '+Math.round(v*1.6)+' ms':''):'AUS'});
 addRow(S,'NACHLAUF',lag);
 addRow(S,'Y-ACHSE',choice([[false,'NORMAL'],[true,'UMGEKEHRT']],()=>checked('mouseInvert'),v=>setCheck('mouseInvert',v)));
 addRow(S,'WINDOWS-BESCHLEUNIGUNG',choice([[false,'AUS'],[true,'AN']],()=>checked('mouseOsAccel'),v=>setCheck('mouseOsAccel',v)));
 // the test field follows the hand the way the game will: same window, same glide
 const tf=byId('ntTf'),x=byId('ntTfx'),q=[];let tx=0,ty=0,px=0,py=0,last=performance.now();
 const lim=()=>[tf.clientWidth/2-10,55];
 tf.onmousemove=e=>{const s=num('mouseSensitivity')/75,dx=e.movementX*s,dy=e.movementY*s*(checked('mouseInvert')?-1:1);
  if(mouseStyle()==='halo'&&ms()>0){const now=performance.now(),l=q.at(-1);if(l&&now-l.t<4){l.x+=dx;l.y+=dy;}else q.push({t:now,x:dx,y:dy,done:0});}
  else{const [a,b]=lim();tx=clamp(tx+dx,-a,a);ty=clamp(ty+dy,-b,b);}};
 const loop=()=>{if(!tf.isConnected)return;const now=performance.now(),dt=Math.min(.25,(now-last)/1000);last=now;const [a,b]=lim();
  if(mouseStyle()==='halo'&&ms()>0){const w=160*ms()/100;for(const s of q){const f=Math.min(1,(now-s.t)/w),k=f-s.done;s.done=f;px=clamp(px+s.x*k,-a,a);py=clamp(py+s.y*k,-b,b);}while(q.length&&q[0].done>=1)q.shift();tx=px;ty=py;}
  else{for(const s of q){const k=1-s.done;px=clamp(px+s.x*k,-a,a);py=clamp(py+s.y*k,-b,b);}q.length=0;if(!q.length&&(tx!==px||ty!==py)){const k=ms()>0?1-Math.exp(-dt/(.12*ms()/100)):1;px+=(tx-px)*k;py+=(ty-py)*k;}}
  x.style.transform=`translate(calc(-50% + ${px}px),calc(-50% + ${py}px))`;requestAnimationFrame(loop);};loop();
}

/* ===================== Sliders / choices ===================== */
function addRow(parent,label,el){const l=document.createElement('span');l.className='l';l.textContent=label;parent.append(l,el);}
function slider({min,max,step,get,set,fmt}){
 const el=document.createElement('div');el.className='sl';const N=20;
 el.innerHTML='<button type="button" class="sl-a" aria-label="weniger">◄</button><span class="sl-bar" tabindex="0"></span><button type="button" class="sl-a" aria-label="mehr">►</button><span class="sl-v"></span>';
 const barEl=el.querySelector('.sl-bar'),[dn,up]=el.querySelectorAll('.sl-a');
 const draw=()=>{const v=get(),n=Math.round((v-min)/(max-min)*N);barEl.textContent='█'.repeat(clamp(n,0,N))+'░'.repeat(N-clamp(n,0,N));el.querySelector('.sl-v').textContent=fmt(v);};
 const put=v=>{v=clamp(Math.round(v/step)*step,min,max);if(v!==get()){set(v);blip(500+v/max*700,.01,.015);}draw();};
 const fromX=x=>{const r=barEl.getBoundingClientRect();put(min+clamp((x-r.left)/r.width,0,1)*(max-min));};
 barEl.addEventListener('pointerdown',e=>{barEl.setPointerCapture(e.pointerId);fromX(e.clientX);});
 barEl.addEventListener('pointermove',e=>{if(barEl.hasPointerCapture(e.pointerId))fromX(e.clientX);});
 barEl.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();put(get()+(e.key==='ArrowRight'?step:-step));}});
 dn.onclick=()=>put(get()-step);up.onclick=()=>put(get()+step);
 draw();el.redraw=draw;return el;
}
function choice(opts,get,set){
 const el=document.createElement('div');
 const draw=()=>{el.innerHTML='';opts.forEach(([v,t])=>{const b=document.createElement('button');b.type='button';b.className='opt'+(get()===v?' on':'');b.innerHTML=`<span class="r"></span>${t}`;b.onclick=()=>{set(v);blip(800,.025);setTimeout(draw);};el.appendChild(b);});};
 draw();return el;
}

/* ===================== Settings ===================== */
const SHADOW=['AUS','EINFACH','STANDARD'];
const pressed=id=>byId(id)?.getAttribute('aria-pressed')==='true';
function paneSettings(p){
 p.innerHTML=head('EINSTELLUNGEN')+
 '<h3>BILD</h3><div class="nt-set" id="ntSB"></div><h3>TON</h3><div class="nt-set" id="ntST"></div><h3>LEISTUNG</h3><div class="nt-set" id="ntSL"></div>'+
 '<div class="nt-actions"><button type="button" class="tb" id="ntPLow">WENIGER LAST</button><button type="button" class="tb" id="ntPStd">STANDARD</button></div><p class="note" id="ntPerfStats"></p>';
 const B=byId('ntSB'),T=byId('ntST'),L=byId('ntSL');
 addRow(B,'DARSTELLUNG',choice([['classic','KLASSISCH'],['clear','KLAR']],()=>/CLEAR/.test(byId('quality').textContent)?'clear':'classic',v=>{if((v==='clear')!==/CLEAR/.test(byId('quality').textContent))byId('quality').click();}));
 addRow(B,'FADENKREUZ',choice([[true,'AN'],[false,'AUS']],()=>pressed('crosshairToggle'),v=>{if(v!==pressed('crosshairToggle'))byId('crosshairToggle').click();}));
 addRow(B,'ZEILENRASTER IM MENÜ',choice([[true,'AN'],[false,'AUS']],()=>sets.crt,v=>{sets.crt=v;persist();applySets();}));
 addRow(T,'TON',choice([[true,'AN'],[false,'AUS']],()=>pressed('sound'),v=>{if(v!==pressed('sound'))byId('sound').click();}));
 addRow(T,'WIND / WELT',slider({min:0,max:100,step:5,get:()=>num('worldVolume'),set:v=>setInput('worldVolume',v),fmt:v=>v+' %'}));
 addRow(T,'MUSIK',slider({min:0,max:100,step:5,get:()=>num('musicVolume'),set:v=>setInput('musicVolume',v),fmt:v=>v+' %'}));
 addRow(T,'MENÜTÖNE',choice([[true,'AN'],[false,'AUS']],()=>sets.clicks,v=>{sets.clicks=v;persist();}));
 {const b=document.createElement('button');b.type='button';b.className='tb';b.textContent='TITELMUSIK SPIELEN';b.onclick=()=>{byId('titleMusic').click();blip(800,.025);};addRow(T,'TITELMUSIK',b);}
 const perf=[['RENDERAUFLÖSUNG','perfResolution',50,100,5,v=>v+' %'],['SICHTWEITE','perfDistance',40,100,5,v=>v+' %'],['PFLANZENDICHTE','perfDensity',25,100,5,v=>v+' %'],['SCHATTEN','perfShadows',0,2,1,v=>SHADOW[v]]];
 const sliders=perf.map(([l,id,a,b,s,f])=>{const el=slider({min:a,max:b,step:s,get:()=>num(id),set:v=>setInput(id,v),fmt:f});addRow(L,l,el);return el;});
 byId('ntPLow').onclick=()=>{byId('perfLow').click();sliders.forEach(s=>s.redraw());blip(800,.025);};
 byId('ntPStd').onclick=()=>{byId('perfReset').click();sliders.forEach(s=>s.redraw());blip(800,.025);};
 const st=()=>{const el=byId('ntPerfStats');if(!el)return;el.textContent=byId('perfStats')?.textContent||'';setTimeout(st,800);};st();
}
function applySets(){document.body.classList.toggle('nt-nocrt',!sets.crt);}

/* ===================== Quit ===================== */
function paneQuit(p){
 p.innerHTML=head('BEENDEN')+`<p>Spiel beenden?${running()?' <span class="hi">Alles seit der letzten Sicherung geht verloren.</span>':''}</p>`+
 `<div class="nt-actions"><button type="button" class="tb pri" id="ntQYes">BEENDEN</button>${running()?'<button type="button" class="tb" id="ntQSave">ERST SPEICHERN</button>':''}<button type="button" class="tb" id="ntQNo">ZURÜCK</button></div>`;
 byId('ntQYes').onclick=()=>{ui.classList.remove('on');ui.classList.add('off');setTimeout(()=>{ui.classList.remove('off');ui.classList.add('on');open('home');clickWithoutConfirm(byId('quitGame'));},420);};
 byId('ntQNo').onclick=()=>open('home');
 if(byId('ntQSave'))byId('ntQSave').onclick=()=>open('save');
}

/* ===================== Debug: every control of #debugMenu ===================== */
function paneDebug(p){
 p.innerHTML=head('DEBUG','nur für Entwicklung')+'<h3>SPRINGEN ZU</h3><div class="nt-grid" id="ntDPl"></div><h3>ORTE UND WELT</h3><div class="nt-grid" id="ntDW"></div><h3>BEOBACHTEN</h3><div class="nt-grid" id="ntDO"></div><h3>NACHTFIGUREN</h3><div class="nt-grid" id="ntDN"></div><h3>KAMERAS</h3><div class="nt-set" id="ntDC"></div><h3>MESSWERTE</h3><div id="ntDStat" class="dim"></div><div class="nt-log" id="ntDLog"></div>';
 const dm=byId('debugMenu');
 const mirror=(orig,parent,label,after=null)=>{const b=document.createElement('button');b.type='button';b.className='tb';b.dataset.src=orig.id||'';b.textContent=label||orig.textContent.trim();
  b.onclick=()=>{if(orig.disabled||(after&&!ready())){msg(ready()?'Gerade nicht verfügbar.':'Die Welt wird noch geladen …');return;}dlog(b.textContent.toLowerCase());orig.click();after?.();};b._orig=orig;parent.appendChild(b);return b;};
 const PLACE={forest:'WALD',ruin:'FABRIK',farm:'SCHWEINEFARM',tower:'FUNKTURM',shore:'UFER',lighthouse:'LEUCHTTURM',bridge:'BRÜCKE',sawmill:'SÄGEWERK',housing:'WOHNBLOCK',roof:'DACH',bog:'HOCHMOOR',fen:'NIEDERMOOR'};
 const NAME={flySpectateStart:'VERMESSER BEOBACHTEN',flyStart:'ZUSCHAUERMODUS'};
 for(const b of dm.querySelectorAll('[data-view]'))mirror(b,byId('ntDPl'),PLACE[b.dataset.view]||b.textContent.trim().toUpperCase(),()=>{if(!menuEl.hidden)startBtn.click();});
 for(const b of dm.querySelectorAll('button.minor'))mirror(b,byId('ntDW'));
 for(const b of dm.querySelectorAll('button.secondary'))if(!b.closest('.animal-options')&&!b.classList.contains('night-npc')&&!b.classList.contains('extra-debug')&&b.id!=='debugMenuBack')mirror(b,byId('ntDO'),NAME[b.id]);
 // v118: each night entity directly (game.js NIGHT_NPCS); by day the night is switched on first.
 for(const b of dm.querySelectorAll('button.night-npc'))mirror(b,byId('ntDN'));
 // v119: Sunnytown, credits and bunker each under their own heading, after the night figures.
 {let at=byId('ntDN');const groups=new Map();
  for(const b of dm.querySelectorAll('button.extra-debug')){const g=b.dataset.group||'MEHR';
   if(!groups.has(g)){const h=document.createElement('h3');h.textContent=g;const d=document.createElement('div');d.className='nt-grid';at.after(h,d);at=d;groups.set(g,d);}
   mirror(b,groups.get(g));}}
 for(const box of dm.querySelectorAll('.animal-options')){
  const label=box.querySelector('label')?.textContent||'',sel=box.querySelector('select'),btn=box.querySelector('button');if(!sel)continue;
  const span=document.createElement('span'),copy=document.createElement('select');
  const fill=()=>{copy.innerHTML=sel.innerHTML;copy.value=sel.value;};fill();copy.onfocus=fill;
  copy.onchange=()=>{sel.value=copy.value;sel.dispatchEvent(new Event('change',{bubbles:true}));};span.appendChild(copy);
  if(btn){span.append(' ');mirror(btn,span,'BEOBACHTEN');}
  addRow(byId('ntDC'),label.trim()==='ANIMAL CAMERA'?'TIER':label.trim()==='FIGURENKAMERA'?'FIGUR':label.trim(),span);
 }
 refreshDebug();
 const st=()=>{const el=byId('ntDStat');if(!el)return;const s=api()?.getState?.();el.textContent=s?`FPS ${Math.round(s.performance?.fps||0)||'–'} · DRAWCALLS ${s.drawCalls} · DREIECKE ${s.triangles} · ORT ${s.area||''}`:(byId('perfStats')?.textContent||'');setTimeout(st,800);};st();
}
function refreshDebug(){document.querySelectorAll('#ntPane .tb[data-src]').forEach(b=>{if(b._orig){b.classList.toggle('off',!!b._orig.disabled||!!b._orig.hidden);b.hidden=!!b._orig.hidden&&b._orig.id==='flySpectateStart';}});}
new MutationObserver(()=>{if(view==='debug')refreshDebug();}).observe(byId('debugMenu'),{attributes:true,subtree:true,attributeFilter:['disabled','hidden']});
function dlog(t){const l=byId('ntDLog');if(!l)return;l.textContent+='> '+t+'\n';blip(330,.03);}

/* ===================== Input ===================== */
const menuOpen=()=>!menuEl.hidden&&getComputedStyle(menuEl).display!=='none';
addEventListener('keydown',e=>{
 if(capture){
  e.preventDefault();e.stopImmediatePropagation();
  if(e.code==='Escape'){capture=null;ctlKeys(byId('ntCtl'));return;}
  if(e.code==='Backspace'||e.code==='Delete'){binds[capture.act][capture.slot]=null;capture=null;saveBinds();ctlKeys(byId('ntCtl'));return;}
  assign(e.code);return;
 }
 if(!menuOpen()||byId('audioGate'))return;
 if(!byId('ntBoot').hidden){finishBoot();e.preventDefault();return;}
 if(busy)return;
 if(e.target.closest&&e.target.closest('.sl-bar,select,input,textarea'))return;
 if(view==='items'&&itemDetail!==null&&['ArrowLeft','ArrowRight','Escape'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape')itemsBack();else itemsStep(e.code==='ArrowRight'?1:-1);return;}
 if(e.code==='ArrowDown'||e.code==='ArrowUp'){e.preventDefault();e.stopImmediatePropagation();sel=(sel+(e.code==='ArrowDown'?1:-1)+ITEMS.length)%ITEMS.length;markSel();document.querySelectorAll('#ntMenu .nt-mi')[sel]?.focus({preventScroll:true});}
 else if(e.code==='Enter'||e.code==='NumpadEnter'){const a=document.activeElement;if(a&&a!==document.body&&ui.contains(a)&&!a.classList.contains('nt-mi'))return;e.preventDefault();e.stopImmediatePropagation();activate(ITEMS[sel].id);}
 else if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();backOrResume();}
},true);
function backOrResume(){if(view!=='home')open('home');else if(running()&&ready()){blip(520,.04);startBtn.click();}}
byId('ntEsc').onclick=backOrResume;
addEventListener('mousedown',e=>{
 if(!capture)return;
 if(e.target.closest('.kcell.cap-on')){e.preventDefault();e.stopImmediatePropagation();assign('Mouse'+e.button);}
 else{capture=null;ctlKeys(byId('ntCtl'));}
},true);
addEventListener('contextmenu',e=>{if(capture||e.target.closest?.('.kcell'))e.preventDefault();});
// Whenever the game opens the menu again (pause), start at the main page.
let wasHidden=menuEl.hidden;
new MutationObserver(()=>{const h=menuEl.hidden;if(wasHidden&&!h){sel=0;open('home');}wasHidden=h;}).observe(menuEl,{attributes:true,attributeFilter:['hidden']});
setInterval(()=>{const d=new Date();byId('ntClock').textContent=pad(d.getHours())+':'+pad(d.getMinutes());},1000);

/* ===================== Switching on ===================== */
const BOOT=['ПЗУ В1.08','ТЕСТ ОЗУ  640 К  ОК','ДИСКОВОД А:  ГОТОВ',''];
let bootT=null;
const picReady=(()=>{const im=byId('ntPicImg');return (im.decode?im.decode():Promise.resolve()).catch(()=>{});})();
function boot(){
 const b=byId('ntBoot');b.hidden=false;b.textContent='';let i=0;
 bootT=setInterval(()=>{if(i>=BOOT.length){clearInterval(bootT);picReady.then(finishBoot);return;}b.textContent+=BOOT[i++]+'\n';},170);
 b.onclick=finishBoot;
}
function finishBoot(){clearInterval(bootT);byId('ntBoot').hidden=true;}
applySets();open('home');updateLoad();boot();
window.NovaTerminal={open,msg,get binds(){return JSON.parse(JSON.stringify(binds));},remap:()=>[...remap].map(([k,v])=>[k,[...v]])};
})();
