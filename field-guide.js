// Original Rannamets plant cards. Photographs load only when a card is opened.
// v110: cards also show constituents (Inhaltsstoffe) and a source list (Quellen); both sections hide when a record has none.
(() => {
'use strict';
const $=id=>document.getElementById(id);
function section(el,visible){const s=el?.closest?.('section');if(s)s.hidden=!visible;}
function refs(list,id){
 const box=$(id);if(!box)return;const items=Array.isArray(list)?list.filter(r=>r&&r.url&&r.label):[];
 if(box.replaceChildren&&document.createElement){box.replaceChildren(...items.map(r=>{const li=document.createElement('li'),a=document.createElement('a');a.href=r.url;a.target='_blank';a.rel='noreferrer';a.textContent=r.label;li.appendChild(a);return li;}));}
 else box.items=items;
 section(box,items.length>0);
}
function show(t,number){
 // v98: species without a common German name show their scientific name as the title.
 const named=t.de&&t.de!=='—';
 const values={speciesNumber:String(number).padStart(2,'0'),speciesName:named?t.de:t.lat,speciesLatin:named?t.lat:'ohne gebräuchlichen deutschen Namen',
  speciesFamily:t.family+' · '+t.group,speciesDescription:t.traits.map(s=>'– '+s).join('\n'),
  speciesConfusion:t.confusion,speciesHabitat:t.ecology,speciesConstituents:t.constituents||'',speciesToxicity:t.toxicity,
  speciesUse:t.use,speciesEvidence:t.evidenceLevel+' · '+t.evidence,speciesCredit:t.credit};
 for(const [id,value]of Object.entries(values)){const e=$(id);if(e)e.textContent=value;}
 section($('speciesConstituents'),!!t.constituents);refs(t.refs,'speciesRefs');
 $('speciesSource').href=t.source;
 const photo=$('speciesPhoto');photo.hidden=false;$('speciesPhotoError').hidden=true;
 photo.alt=t.photoAlt||'Referenzfoto: '+t.de+' ('+t.lat+')';
 photo.onerror=()=>{photo.hidden=true;$('speciesPhotoError').hidden=false;};
 photo.src=window.NOVA_ASSET_DATA?.[t.photo]||t.photo;
 $('observation').hidden=false;$('observation').scrollTop=0;{const f=$('observation').querySelector?.('.plant-facts');if(f)f.scrollTop=0;}window.NovaCardClock?.();$('closeObservation').focus();
}
window.NovaFieldGuide={show,refs,section};
})();
