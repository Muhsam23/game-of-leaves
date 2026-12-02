// v110: Schriftstücke der Rechenstelle als zerfallende Akten.
// Je höher die Nummer eines Blattes (Anweisung Nr. 1 ... Nr. 1 979, danach die Fortschreibungen),
// desto größer der Anteil an Glyphen- und ASCII-Systemen (Lochstreifen, Regelkreise, Matrizen,
// Formeln, Treppentext, Spiegelschrift, verschachtelte Kästen, Neuralese) und desto mehr Fußnoten.
// Die Fußnoten mischen erfundene Arbeiten zu Verwaltung und Kybernetik mit echten Arbeiten aus den
// 1970er und 1980er Jahren, überwiegend aus dem Ostblock (bibliografisch geprüft, siehe
// DOKUMENTE_QUELLEN.md). Echte Werke werden nur allgemein zitiert, ohne Seitenangaben zu Inhalten.
// Alles ist deterministisch: dasselbe Blatt sieht bei jedem Öffnen gleich aus.
(() => {
'use strict';
// ---------------------------------------------------------------- Quellen
// Echte Arbeiten: [Kurzform, Erscheinungsjahr, Vollzitat]
const REAL=[
 ['Gluškov 1972',1972,'V. M. Gluškov: Vvedenie v ASU [Einführung in die automatisierten Leitungssysteme]. Kiev: Technika 1972.'],
 ['Gluškov 1982',1982,'V. M. Gluškov: Osnovy bezbumažnoj informatiki [Grundlagen der papierlosen Informatik]. Moskva: Nauka 1982.'],
 ['Gluškov/Dobrov/Tereščenko 1974',1974,'V. M. Gluškov, G. M. Dobrov, V. I. Tereščenko: Besedy ob upravlenii [Gespräche über Leitung]. Moskva: Nauka 1974.'],
 ['Afanas’ev 1975',1975,'V. G. Afanas’ev: Social’naja informacija i upravlenie obščestvom [Soziale Information und Leitung der Gesellschaft]. Moskva: Politizdat 1975.'],
 ['Pospelov 1986',1986,'D. A. Pospelov: Situacionnoe upravlenie. Teorija i praktika [Situative Steuerung. Theorie und Praxis]. Moskva: Nauka 1986.'],
 ['Pospelov/Irikov 1976',1976,'G. S. Pospelov, V. A. Irikov: Programmno-celevoe planirovanie i upravlenie [Programm- und zielorientierte Planung und Leitung]. Moskva: Sovetskoe radio 1976.'],
 ['Tyugu 1984',1984,'Ė. Ch. Tyugu [E. Tõugu]: Konceptual’noe programmirovanie [Konzeptuelle Programmierung]. Moskva: Nauka 1984 (Problemy iskusstvennogo intellekta 5).'],
 ['Klaus/Liebscher 1976',1976,'G. Klaus, H. Liebscher (Hrsg.): Wörterbuch der Kybernetik. 4., völlig überarb. Aufl. Berlin: Dietz 1976.'],
 ['Klaus/Liebscher 1974',1974,'G. Klaus, H. Liebscher: Systeme, Informationen, Strategien. Berlin: VEB Verlag Technik 1974.'],
 ['Fuchs-Kittowski u. a. 1976',1976,'K. Fuchs-Kittowski, H. Kaiser, R. Tschirschwitz, B. Wenzlaff: Informatik und Automatisierung. Theorie und Praxis der Struktur und Organisation der Informationsverarbeitung. Berlin: Akademie-Verlag 1976.'],
 ['Kossecki 1975',1975,'J. Kossecki: Cybernetyka społeczna [Soziale Kybernetik]. Warszawa: PWN 1975.'],
 ['Mazur 1976',1976,'M. Mazur: Cybernetyka i charakter [Kybernetik und Charakter]. Warszawa: PIW 1976.'],
 ['Kornai 1980',1980,'J. Kornai: A hiány [Der Mangel]. Budapest: Közgazdasági és Jogi Könyvkiadó 1980.'],
 ['Kornai 1971',1971,'J. Kornai: Anti-Equilibrium. On Economic Systems Theory and the Tasks of Research. Amsterdam: North-Holland 1971.'],
 ['Gluškov 1986',1986,'V. M. Gluškov: Kibernetika. Voprosy teorii i praktiki [Kybernetik. Fragen der Theorie und Praxis]. Moskva: Nauka 1986.'],
 ['Gluškov 1975',1975,'V. M. Gluškov: Makroėkonomičeskie modeli i principy postroenija OGAS [Makroökonomische Modelle und Prinzipien des Aufbaus des OGAS]. Moskva: Statistika 1975.'],
 ['Gluškov u. a. 1977',1977,'V. M. Gluškov u. a.: Avtomatizirovannaja sistema upravlenija rajonom. Puskovoj kompleks [Automatisiertes Leitungssystem eines Rayons. Startkomplex]. In: Upravljajuščie sistemy i mašiny 1977, Nr. 4, S. 104–112.'],
 ['Liivak 1977',1977,'Ju. Liivak: Organizacija seti vyčislitel’nych centrov v ĖSSR [Die Organisation des Netzes der Rechenzentren in der ESSR]. In: Izvestija AN ĖSSR. Fizika. Matematika 26 (1977), Nr. 2, S. 225–228.'],
 ['Tamm u. a. 1978',1978,'B. Tamm, H. Tani, R. Tavast, E. Tõugu: Naučno-techničeskaja programma Akademii nauk ĖSSR po vyčislitel’noj technike [Das wissenschaftlich-technische Programm der Akademie der Wissenschaften der ESSR für Rechentechnik]. In: Izvestija AN ĖSSR. Fizika. Matematika 27 (1978), Nr. 4, S. 388–397.'],
 ['Võhandu 1971',1971,'L. K. Vychandu [L. Võhandu]: Ob integrirovannych sistemach obrabotki diskretnoj informacii [Über integrierte Systeme der Verarbeitung diskreter Information]. In: Trudy Tallinskogo politechničeskogo instituta, Serija A, Nr. 313. Tallinn 1971, S. 3–14.'],
 ['Mereste 1973',1973,'U. Mereste: Ettevõtete töö majanduslik analüüs [Die ökonomische Analyse der Betriebstätigkeit]. In: Sotsialistliku tootmise arendamise ja juhtimise ülesandeid. Tallinn: Eesti Raamat 1973, S. 284–305.'],
 ['Gvišiani 1970',1970,'D. M. Gvišiani: Organizacija i upravlenie [Organisation und Leitung]. Moskva: Nauka 1970.'],
 ['Wörterbuch zum sozialistischen Staat 1974',1974,'Wörterbuch zum sozialistischen Staat. Berlin: Dietz 1974.'],
 ['Verwaltungsrecht 1979',1979,'Verwaltungsrecht. Lehrbuch. Berlin: Staatsverlag der DDR 1979.'],
 ['EGSD 1974',1974,'Edinaja gosudarstvennaja sistema deloproizvodstva. Osnovnye položenija [Einheitliches staatliches System der Schriftgutverwaltung. Grundbestimmungen]. Moskva: Glavarchiv SSSR 1974.'],
 ['Chlumský u. a. 1976',1976,'V. Chlumský, J. Havlík, Z. Neštráková: Informační systém o lidském činiteli v podniku [Ein Informationssystem über den menschlichen Faktor im Betrieb]. In: Sociologický časopis 12 (1976), Nr. 3, S. 264–281.'],
 ['Beer 1973',1973,'S. Beer: Kybernetische Führungslehre. Frankfurt am Main, New York: Herder & Herder 1973 (engl. Brain of the Firm, London 1972).']
];
// Erfundene Arbeiten. Verfasser, Reihen und Titel gibt es nicht.
const FAKE=[
 ['Kask 1974',1974,'A. Kask: Die Meldedisziplin als Regelgröße. In: Mitteilungen der Rechenstelle 3 (1974), S. 11–29.'],
 ['Rebane/Pärn 1975',1975,'M. Rebane, L. Pärn: Der Bedarf als errechnete Größe. Zur Rückkopplung von Verteilung und Meldung. Schriftenreihe Leitung und Information 7. Tallinn 1975.'],
 ['Vetrov 1976',1976,'I. S. Vetrov: Perfolenta kak nositel’ administrativnogo rešenija [Der Lochstreifen als Träger der Verwaltungsentscheidung]. In: Sbornik trudov Kustovogo vyčislitel’nogo centra 12 (1976), S. 3–41.'],
 ['Kranich 1977',1977,'W. Kranich: Kybernetische Grundlagen der Wohnraumlenkung. Leipzig 1977 (Manuskriptdruck, nur für den Dienstgebrauch).'],
 ['Sepp 1975',1975,'T. Sepp: Ein Verfahren zur Errechnung des zustehenden Schlafes. In: Mitteilungen der Rechenstelle 9 (1975), S. 2–8.'],
 ['Õunap 1976',1976,'J. Õunap: Arvutuse soojus. Jääksoojus kui jaotatav hüve [Die Wärme der Rechnung. Abwärme als Verteilungsgut]. Tallinn 1976.'],
 ['Lepikson 1978',1978,'V. Lepikson: Zur Frage der Stelle, die nicht meldet. In: Arbeitsblätter zur Meldedisziplin 4 (1978), S. [unleserlich].'],
 ['Riisalu 1979',1979,'K. Riisalu: Der Vermesser als Messglied. Rückmeldung aus nicht kartierten Räumen. Schriftenreihe Leitung und Information 19. Tallinn 1979.'],
 ['Mäeots 1976',1976,'R. Mäeots: Ferkelzahl und Zitzenzahl. Planung bei unvollständiger Meldung. Tartu 1976.'],
 ['Valgma 1979',1979,'E. Valgma: Über die Berichtigung von Anweisungen durch spätere Anweisungen gleicher Nummer. In: Mitteilungen der Rechenstelle 31 (1979), S. 1–1.'],
 ['N. N. o. J.',1979,'N. N.: Bestand des Inneren. Unveröffentlichtes Manuskript, Archiv der Rechenstelle, Bl. 1–∞.'],
 ['Suchov 1978',1978,'A. P. Suchov: O rekursivnych instrukcijach [Über rekursive Anweisungen]. Moskva 1978.'],
 ['Kuusik 1975',1975,'L. Kuusik: Rauschen im Kanal. Die Sendeordnung als erzwungene Redundanz. Tallinn 1975.'],
 ['Röbel 1977',1977,'H.-J. Röbel: Die Türen der Lagerverwaltung. Ein Beitrag zur Topologie zweier Bestände. Beiträge zur Organisationswissenschaft 22 (1977).'],
 ['Pukk 1978',1978,'M. Pukk: Das Feuer als Signal ohne Empfänger. In: Mitteilungen der Rechenstelle 17 (1978), S. 40–44.'],
 ['Kolosova 1977',1977,'N. G. Kolosova: Blagodarnost’ kak nepredusmotrennaja obratnaja svjaz’ [Dank als nicht vorgesehene Rückkopplung]. In: Sbornik trudov Kustovogo vyčislitel’nogo centra 15 (1977), S. 66–70.'],
 ['Hennig 1976',1976,'G. Hennig: Die Rückseite des Formulars. Zur Ökonomie des beschriebenen Papiers. Leipzig 1976.'],
 ['Jõesaar 1977',1977,'S. Jõesaar: Abschrift und Original in der rechnergestützten Verwaltung. Tallinn 1977.'],
 ['Ammer 1979',1979,'P. Ammer: Der Gesichtsbefund als Datensatz. In: Beiträge zur Organisationswissenschaft 30 (1979), S. 9–9.'],
 ['Laidvee 1981',1981,'O. Laidvee: Fortschreibung ohne Ende. Zur Konvergenz administrativer Reihen. Tallinn 1979 [erschienen 1981].'],
 ['Kollektiv 1978',1978,'Kollektiv der Rechenstelle: Verzeichnis der Stellen, die melden. 4. Aufl. Bezirk 1978 (nur für den Dienstgebrauch).'],
 ['Brettschneider 1980',1980,'U. Brettschneider: Die Nachfolgestelle. Übergabeprotokolle in selbstbezüglichen Systemen. Berlin 1980.'],
 ['Vetrov 1977',1977,'I. S. Vetrov: Perfolenta i son [Lochstreifen und Schlaf]. In: Sbornik trudov Kustovogo vyčislitel’nogo centra 14 (1977), S. 88–91.'],
 ['Kask o. J.',1979,'A. Kask: Nachtrag zu „Die Meldedisziplin als Regelgröße“. In: Mitteilungen der Rechenstelle 3a (o. J.), S. 30–∞.'],
 ['Rebane 1976',1976,'M. Rebane: Die Zählung der Münder. Bevölkerungsstatistik als Verteilungsgrundlage. Schriftenreihe Leitung und Information 11. Tallinn 1976.'],
 ['Valgma 1978',1978,'E. Valgma: Die zweite Anlage. Redundanz und doppelte Buchführung im Rechenbetrieb. Tallinn 1978.'],
 ['Lepikson 1979',1979,'V. Lepikson: Licht als Meldung. Das Leuchtfeuer im Informationssystem der Küste. In: Arbeitsblätter zur Meldedisziplin 7 (1979).'],
 ['o. V. 19__',1979,'Ohne Verfasser: Was die Rechenstelle weiß. Tallinn 19[unleserlich].']
];
// v112: meist "Siehe dazu", nur selten "Dazu grundlegend" (vorher jede achte Anmerkung).
// Gewichte in Promille.
const LEAD=[['Siehe dazu ',460],['Vgl. ',140],['',160],['Zum Begriff ',60],['Ausführlich ',60],['Anders ',50],['Siehe ',40],['Dazu grundlegend ',30]];
function lead(r){let x=r()*1000;for(const [t,w]of LEAD){if((x-=w)<0)return t;}return '';}
// Kommentare im Ton eines Herausgebers, der dem Bestand nicht mehr traut. {c}: Kurzform einer Quelle, {n}/{m}: Anmerkungsnummern.
const REMARKS=[
 'Der Begriff wird hier im Sinne von {c} gebraucht, nicht im Sinne der Rechenstelle.',
 'Der Verfasser ist in den Unterlagen der Rechenstelle nicht verzeichnet. Die Arbeit ist es.',
 'Zitiert nach einer Abschrift. Das Original wurde dem Bestand des Inneren zugeschlagen.',
 'Die Seitenangabe bezieht sich auf eine Ausgabe, die erst nach diesem Blatt erschienen ist.',
 'Ein Exemplar liegt in der Rechenstelle aus. Es ist ausgeliehen.',
 'Siehe Anm. {m}.',
 'Die Anmerkung wurde nachträglich eingefügt. Die Schreibmaschine ist dieselbe.',
 'Hier bricht die Zählung der Anmerkungen in der Vorlage ab und beginnt an anderer Stelle neu.',
 'So auch {c}, allerdings ohne die Rechenstelle zu nennen, die es damals noch nicht gab.',
 'Vgl. Anm. {n}.',
 'Diese Anmerkung ist leer.',
 'Die Rechenstelle bestreitet, diese Arbeit je gemeldet zu haben.'
];
// ---------------------------------------------------------------- Zufall und Rangfolge
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
const pick=(r,list)=>list[Math.floor(r()*list.length)];
function shuffled(r,list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
// Ordnungszahl eines Blattes: Anweisung Nr. n, danach Fortschreibung k.
function orderKey(d){
 const first=String(d.body||'').split('\n')[0];
 for(const s of [first,String(d.title||'')]){
  let m=s.match(/Fortschreibung\s+([\d ]+)/);if(m)return 100000+parseInt(m[1].replace(/\s/g,''),10);
  m=s.match(/Anweisung Nr\.\s*([\d ]+)/);if(m)return parseInt(m[1].replace(/\s/g,''),10);
 }
 return 50000;
}
let levels=null;
function levelOf(id){
 if(!levels){levels=new Map();const docs=window.NovaDocuments?.list?.()||[];const sorted=[...docs].sort((a,b)=>orderKey(a)-orderKey(b)||String(a.id).localeCompare(String(b.id)));
  sorted.forEach((d,i)=>levels.set(d.id,sorted.length>1?i/(sorted.length-1):0));}
 return levels.get(id)??0;
}
// ---------------------------------------------------------------- Glyphen
const GLYPH='⊓⊔⊏⊐⊑⊒⋔⋈⊢⊣⊤⊥⊨⊩⋀⋁⌐⌊⌋⌈⌉∴∵∷≡≢∤⊕⊗⊘⊙⊚⊛ϟϞЖЩЮЯΞΨΩ§¶†‡';
const LOOK={a:'∂',A:'Λ',e:'ε',E:'Ξ',o:'⊙',O:'⊕',i:'ı',I:'⊥',n:'η',N:'И',r:'г',R:'Я',s:'§',S:'§',t:'τ',T:'⊤',u:'⊔',U:'⊔',d:'∂',D:'⊐',m:'⋔',M:'⋈',h:'ħ',H:'Ħ',l:'⌊',L:'⌊',c:'⊂',C:'⊏',g:'ϟ',G:'Ϟ',b:'ß',B:'ß',w:'ω',W:'Ш',z:'ʒ',Z:'Ʒ',ä:'∂̈',ö:'ö',ü:'ü'};
// Inside boxes and tables only characters of the monospace font (Greek, Cyrillic, Latin-1) keep the columns straight.
const GLYPH_MONO='ЖЩЮЯΞΨΩΛΣΔΦЂЋЊЉЏ§¶†‡¤×ßðþøæŁŊ';
const LOOK_MONO={a:'α',A:'Λ',e:'ε',E:'Ξ',o:'ø',O:'Ø',i:'ı',I:'Ι',n:'η',N:'И',r:'г',R:'Я',s:'§',S:'§',t:'τ',T:'Т',u:'υ',U:'Ц',d:'δ',D:'Ð',m:'м',M:'Μ',h:'ђ',H:'Н',l:'ł',L:'Ł',c:'ç',C:'Ç',g:'ğ',G:'Ğ',b:'ь',B:'Β',w:'ш',W:'Ш',z:'ž',Z:'Ž',Ä:'Δ',Ö:'Ø',Ü:'Ц'};
function corruptText(r,text,amount,mono=false){if(amount<=0)return text;const look=mono?LOOK_MONO:LOOK,set=mono?GLYPH_MONO:GLYPH;let out='';for(const ch of text){out+=/[\p{L}]/u.test(ch)&&r()<amount?(r()<.7&&look[ch]?look[ch]:pick(r,set)):ch;}return out;}
function glyphWord(r,n,mono=false){let s='';for(let i=0;i<n;i++)s+=pick(r,mono?GLYPH_MONO:GLYPH);return s;}
const ERR=['АВОСТ','СБОЙ','ОТКАЗ','VIGA','TÕRGE','FEHLER','ERR','STOP','HALT','ABEND'];
const LABELS={
 factory:['PLAN','RECHENSTELLE','BEZIRK','MELDUNG'],sawmill:['ZUSCHNITT','LAGER A','LAGER B','BESTAND'],
 lighthouse:['FEUER','WÄRTER','KÜSTE','SICHTMELDUNG'],pigfarm:['FERKEL','ZITZEN','BEDARF','LEBENDGEWICHT'],
 radio_tower:['SENDER','ZIFFERN','EMPFÄNGER','ABSCHRIFT'],apartments:['GERÄT','ZIFFERN','SCHLAF','KARTE'],
 backrooms:['RAUM 17','VERMESSER','INNERES','BESTAND'],ruins:['TÜR','RAHMEN','RAUM','TÜR']
};
const WORDS={factory:'MELDUNG',sawmill:'BESTAND',lighthouse:'FEUER',pigfarm:'BEDARF',radio_tower:'ZIFFERN',apartments:'SCHLAF',backrooms:'INNERES',ruins:'TÜR'};
const pad=(s,n)=>s.length>=n?s.slice(0,n):s+' '.repeat(n-s.length);
const center=(s,n)=>{const l=Math.max(0,Math.floor((n-s.length)/2));return pad(' '.repeat(l)+s,n);};
// Lochstreifen: jedes Zeichen als 8-Spur-Lochung (Bit 3 und 4 trennt die Transportspur).
function tape(r,word){
 const rows=['╓'+'─'.repeat(11)+'╖'];
 for(const ch of word){const code=ch.charCodeAt(0)&255;let row='';for(let b=7;b>=0;b--){row+=(code>>b)&1?'●':' ';if(b===3)row+='·';}rows.push('║ '+row+' ║'+(r()<.3?'   '+ch:''));}
 rows.push('╙'+'─'.repeat(11)+'╜');
 return rows.join('\n');
}
function loop(r,labels,g){
 const [a,b,c,m]=labels.map(s=>corruptText(r,s,g,true));const w=Math.max(a.length,b.length,c.length)+2;
 const box=s=>['┌'+'─'.repeat(w)+'┐','│'+center(s,w)+'│','└'+'─'.repeat(w)+'┘'];
 const A=box(a),B=box(b),C=box(c),gap='───►',sp='    ';
 const top=' '+A[0]+sp+B[0]+sp+C[0];
 const mid='─'+A[1].replace(/^│/,'┤').replace(/│$/,'├')+gap+B[1].replace(/│$/,'├')+gap+C[1].replace(/│$/,'├')+'──┐';
 const bot=' '+A[2]+sp+B[2]+sp+C[2]+'  │';
 const inner=top.length-2;const back='     └'+center(' '+m+' ◄',inner-6).replace(/ /g,'─')+'┘';
 const up='     ▲'+' '.repeat(Math.max(0,bot.length-7))+'│';
 const lines=[top,mid,bot,up,back.slice(0,bot.length)];
 if(g>.12)lines.push(' '.repeat(6)+'└─► '+corruptText(r,'SELBST',g*1.5,true)+' ◄─┘');
 return lines.join('\n');
}
function matrix(r,g){
 const cols=['HOLZ fm','VIEH kg','MÜNDER'],rows=['I','II','III','IV','V'].slice(0,3+Math.floor(r()*3));
 const out=['      '+cols.map(c=>pad(c,10)).join('')];
 for(const row of rows)out.push(pad(row,6)+cols.map(()=>pad(r()<g*1.4?glyphWord(r,3,true):(r()*900+10).toFixed(1).replace('.',','),10)).join(''));
 out.push('      '+'─'.repeat(30));
 out.push(pad('Σ',6)+cols.map(()=>pad(g>.25&&r()<.6?pick(r,['∞','∅','—','?']):(r()*4000+900).toFixed(0),10)).join(''));
 return out.join('\n');
}
const FORMULAS=['H(M) = − Σ p(m) · log₂ p(m)','B(t+1) = B(t) + k · ( M(t) − V(t) )','Σ Bedarf − Σ Zuteilung = 0','P( Meldung | Stelle ) = 1','x̄ = (1/n) · Σ xᵢ','σ² = Σ (xᵢ − x̄)² / (n − 1)','Δ Schlaf = f( Ziffern )','lim n→∞ Fortschreibung(n) = Anweisung Nr. 1','W = Σ Wärme · 4 Stränge','Δt = 0','R = M · V⁻¹ · M','dB/dt = − dM/dt'];
function formula(r,g){const n=1+Math.floor(r()*2.2+g*2);const out=[];for(let i=0;i<n;i++)out.push('   '+corruptText(r,pick(r,FORMULAS),g*.5)+(r()<.5?'    ('+(Math.floor(r()*40)+1)+')':''));return out.join('\n\n');}
function xrow(r,g){const out=[];const n=1+Math.floor(g*4);for(let i=0;i<n;i++){let s='';const len=14+Math.floor(r()*12);for(let k=0;k<len;k++)s+=r()<.9?'x ':pick(r,GLYPH)+' ';out.push(s.trimEnd()+(r()<.6?'   '+pick(r,ERR)+' '+String(Math.floor(r()*9999)).padStart(4,'0'):''));}return out.join('\n');}
function glyphRows(r,g){const out=[];const n=2+Math.floor(g*5);for(let i=0;i<n;i++){const words=[];let len=0;while(len<44){const w=glyphWord(r,2+Math.floor(r()*6));words.push(w);len+=w.length+1;}out.push(words.join(' '));}return out.join('\n');}
function stair(r,sentence){const words=sentence.split(/\s+/).filter(Boolean).slice(0,9);let x=0;return words.map(w=>{const line=' '.repeat(x)+w;x+=Math.min(w.length,12)+1;return line;}).join('\n');}
function nested(r,word,g){const depth=3+Math.floor(g*3),w=word.length+4+depth*4;const lines=[];for(let i=0;i<depth;i++)lines.push('│ '.repeat(i)+'┌'+'─'.repeat(w-i*4-2)+'┐'+' │'.repeat(i));lines.push('│ '.repeat(depth)+center(corruptText(r,word,g*.6,true),w-depth*4)+' │'.repeat(depth));for(let i=depth-1;i>=0;i--)lines.push('│ '.repeat(i)+'└'+'─'.repeat(w-i*4-2)+'┘'+' │'.repeat(i));return lines.join('\n');}
function neural(r,words,g){const out=[];const n=2+Math.floor(g*4);for(let i=0;i<n;i++){const t=[];for(let k=0;k<6+Math.floor(r()*5);k++){const roll=r();t.push(roll<.45?'⟨'+pick(r,words).toLowerCase().slice(0,3+Math.floor(r()*4))+'⟩':roll<.6?'⟨'+pick(r,words).toLowerCase().slice(0,4)+':'+r().toFixed(2)+'⟩':roll<.75?'░'.repeat(1+Math.floor(r()*3)):roll<.88?'0x'+Math.floor(r()*255).toString(16).toUpperCase().padStart(2,'0'):'⟨∅⟩');}out.push(t.join(''));}return out.join('\n');}
function corridor(r,g){const h=6+Math.floor(g*4),w=10+Math.floor(r()*6);const out=[];for(let i=0;i<h;i++)out.push('█▓▒░ '+(i===0?'┌'+'─'.repeat(w)+'┐':i===h-1?'└'+'─'.repeat(w)+'┘':'│'+(i===Math.floor(h/2)&&g>.1?center(glyphWord(r,3,true),w):' '.repeat(w))+'│')+' ░▒▓█');return out.join('\n');}
// ---------------------------------------------------------------- Aufbau eines Blattes
// Sentences end at . ! ? : followed by space and a capital or quote; not after numbers ("11. Oktober",
// "Nr. 1") or short abbreviations.
function sentencesOf(p){
 const out=[];let start=0;const re=/[.!?:]["“”]?\s+/g;let m;
 while((m=re.exec(p))){const end=m.index+m[0].length,next=p[end]||'',before=p.slice(start,m.index),last=(before.match(/(\S+)$/)||['',''])[1];
  if(!/[\p{Lu}„"“]/u.test(next))continue;if(p[m.index]==='.'&&(/^\d+$/.test(last)||/^(Nr|z|B|bzw|usw|ca|Abt|Bl|Anm|S|vgl|Vgl|o|J)$/.test(last)))continue;
  out.push(p.slice(start,end));start=end;}
 if(start<p.length)out.push(p.slice(start));return out.length?out:[p];
}
function build(d){
 const L=levelOf(d.id),r=rng(hash('nova-doc-v110:'+d.id)),year=parseInt(String(d.date||'1979').slice(0,4),10)||1979;
 const words=String(d.body).match(/\p{Lu}\p{Ll}{4,}/gu)||['Meldung','Bestand'];
 const g=Math.max(0,L-.45)*.55;// glyph corruption inside blocks
 const wordRate=.32*Math.pow(Math.max(0,(L-.4)/.6),1.4),strikeRate=L>.3?.035*L:0;
 // Paragraphs; at high levels long paragraphs are split at a sentence so blocks can cut into the text.
 let paras=String(d.body).split(/\n\s*\n/).map(p=>p.replace(/\s+$/,''));
 if(L>.7)paras=paras.flatMap(p=>{const s=sentencesOf(p);if(s.length<3||r()>.6)return[p];const k=1+Math.floor(r()*(s.length-1));return[s.slice(0,k).join('').trim(),s.slice(k).join('').trim()];});
 // Footnotes
 const noteCount=Math.round(L*9),notes=[];
 const pool=shuffled(r,[...REAL.map(c=>({c,real:true})),...FAKE.map(c=>({c,real:false}))]).filter(x=>L>=.7||x.c[1]<=year);
 const realShare=.4;let realPool=pool.filter(x=>x.real),fakePool=pool.filter(x=>!x.real),remarks=shuffled(r,REMARKS);
 const plainRemark=()=>{const i=remarks.findIndex(s=>!s.includes('{'));return i<0?'':remarks.splice(i,1)[0];};
 for(let i=0;i<noteCount;i++){
  const n=i+1;let text;
  if(i>0&&remarks.length&&r()<.12+L*.18){text=remarks.shift().replace('{n}',String(n)).replace('{m}',String(n+2+Math.floor(r()*9)));const src=(r()<.5?realPool:fakePool)[0]||pool[0];text=text.replace('{c}',src?src.c[0]:'Kask 1974');}
  else{const from=r()<realShare&&realPool.length?realPool:fakePool.length?fakePool:realPool;const x=from.shift();if(!x)break;text=lead(r)+x.c[2];
   if(!x.real&&r()<.25){const extra=plainRemark();if(extra)text+=' '+extra;}}
  if(L>.75)text=corruptText(r,text,(L-.75)*.5);
  notes.push({n:String(n),text});
 }
 if(L>=.9&&notes.length>3){notes.splice(3,0,{n:notes[2].n,text:corruptText(r,'Diese Anmerkung trägt dieselbe Nummer wie die vorige. Beide sind richtig.',.08)});notes.push({n:'∞',text:'Vgl. Anm. 0.'});}
 // Sentence slots for footnote markers, spread across the whole text.
 // The first paragraph is the sheet's number line when it starts with "Anweisung" or "Fortschreibung".
 const skipFirst=/^(Anweisung Nr\.|Fortschreibung)\s*[\d ]+$/.test(paras[0]||'');
 const slots=[];paras.forEach((p,pi)=>{if(pi===0&&skipFirst)return;sentencesOf(p).forEach((s,si)=>slots.push([pi,si]));});
 const marks=new Map();notes.forEach((note,i)=>{const slot=slots[Math.min(slots.length-1,Math.floor((i+.5+r()*.4)*slots.length/Math.max(1,notes.length)))];if(!slot)return;const key=slot.join(':');if(!marks.has(key))marks.set(key,[]);marks.get(key).push(note.n);});
 const blocks=[];
 paras.forEach((p,pi)=>{
  const segs=[],clean=pi===0&&skipFirst;sentencesOf(p).forEach((s,si)=>{
   const parts=s.split(/(\s+)/);for(const w of parts){if(!w)continue;if(/^\s+$/.test(w)||clean){segs.push({t:w});continue;}
    if(r()<strikeRate&&w.length>3)segs.push({t:w,strike:true});else segs.push({t:r()<wordRate?corruptText(r,w,.35+r()*.5):w});}
   const m=marks.get(pi+':'+si);if(m){// marker after the sentence's last word, before trailing space
    let k=segs.length-1;while(k>=0&&/^\s+$/.test(segs[k].t))k--;segs.splice(k+1,0,...m.map(n=>({ref:n})));}
  });
  blocks.push({type:'p',segs});
 });
 // Glyph and ASCII systems: more and larger the later the sheet.
 const count=Math.floor(L*L*8+.3)+(L>=.12&&L<.35?1:0);
 const kinds=L<.35?['tape','formula','xrow']:L<.6?['tape','formula','xrow','loop','matrix','glyph','stair']:['tape','formula','xrow','loop','matrix','glyph','stair','mirror','nested','neural','corridor'];
 const labels=LABELS[d.landmark]||LABELS.factory,word=WORDS[d.landmark]||'BESTAND';
 const sentences=paras.flatMap(sentencesOf).map(s=>s.trim()).filter(s=>s.length>20);
 const made=[];let order=shuffled(r,kinds);
 for(let i=0;i<count;i++){
  if(!order.length)order=shuffled(r,kinds);const kind=order.shift();let text,cls='';
  if(kind==='tape')text=tape(r,(r()<.5?word:pick(r,words).toUpperCase()).slice(0,10));
  else if(kind==='loop')text=loop(r,labels,g);
  else if(kind==='matrix')text=matrix(r,g);
  else if(kind==='formula')text=formula(r,g);
  else if(kind==='xrow')text=xrow(r,g);
  else if(kind==='glyph'){text=glyphRows(r,g);cls='blue';}
  else if(kind==='stair')text=stair(r,pick(r,sentences)||'Es wird niemandem etwas fehlen, der meldet.');
  else if(kind==='mirror'){text=pick(r,sentences)||'Ein Dank ist nicht erforderlich.';cls='mirror';}
  else if(kind==='nested'){text=nested(r,word,g);cls='blue';}
  else if(kind==='neural'){text=neural(r,words,g);cls='blue';}
  else text=corridor(r,g);
  if(kind!=='mirror'&&kind!=='stair'&&g>.1)text=text.split('\n').map(line=>corruptText(r,line,g*.15,['loop','matrix','nested','corridor','tape'].includes(kind))).join('\n');
  made.push({type:'block',kind,text,cls});
 }
 // Insert blocks between paragraphs (never before the first line, which carries the number).
 for(const b of made){const at=1+Math.floor(r()*Math.max(1,blocks.length));blocks.splice(Math.min(at,blocks.length),0,b);}
 return{level:L,blocks,notes};
}
function plain(model){return model.blocks.map(b=>b.type==='p'?b.segs.map(s=>s.ref?'['+s.ref+']':s.t).join(''):b.text).join('\n\n')+(model.notes.length?'\n\n'+model.notes.map(n=>n.n+' '+n.text).join('\n'):'');}
function render(el,d){
 const model=build(d);
 if(!el||typeof document==='undefined'||!document.createElement||!el.appendChild){if(el)el.textContent=plain(model);return model;}
 el.textContent='';el.classList?.add('dg-sheet');
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 for(const b of model.blocks){
  if(b.type==='p'){const p=make('p','dg-p');for(const s of b.segs){if(s.ref)p.appendChild(make('sup','dg-ref',s.ref));else if(s.strike)p.appendChild(make('s','dg-strike',s.t));else p.appendChild(document.createTextNode(s.t));}el.appendChild(p);}
  else{const pre=make('pre','dg-block dg-'+b.kind+(b.cls?' dg-'+b.cls:''),b.text);pre.setAttribute?.('aria-hidden','true');el.appendChild(pre);}
 }
 if(model.notes.length){const box=make('div','dg-notes');for(const n of model.notes){const p=make('p','dg-note');p.appendChild(make('sup',null,n.n));p.appendChild(document.createTextNode(' '+n.text));box.appendChild(p);}el.appendChild(box);}
 return model;
}
// Rows for the sheet lying on the floor: null draws a plain text bar, a string draws glyphs.
function textureRows(id,count=12){const L=levelOf(id),r=rng(hash('nova-doc-tex:'+id)),n=Math.round(count*L*.8);const rows=Array(count).fill(null);for(const i of shuffled(r,[...Array(count).keys()]).slice(0,n))rows[i]=glyphWord(r,8+Math.floor(r()*10));return rows;}
window.NovaDocumentGlyphs={levelOf,orderKey,build,render,plain,textureRows,REAL,FAKE};
})();
