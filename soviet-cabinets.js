// v113: Soviet cabinets from museum photographs (assets/cabinets/, CABINETS_CREDITS.txt) in place of the
// plain wooden blocks: a 1950s sideboard (under the radios and in the flats), a three-door wardrobe with a
// mirror door (apartment backrooms) and a 1960s two-part highboard on tapered legs. The fronts are the
// rectified photographs; sides and tops are veneer from the same pieces; plinths, feet, legs, knobs and
// bar handles are modelled. Every part is a plain geometry in cabinet space (floor centre at the origin,
// front towards +z) with a material key, so the settlements and the apartment backrooms can merge them
// into their own batches. NovaCabinets.parts(THREE,type,size) -> [{key,geometry}],
// NovaCabinets.materials(THREE,texture) -> {key: material}.
(() => {
'use strict';
const TYPES={
 sideboard:{w:1.35,h:.81,d:.46,plinth:.06,front:'sideboard-front.jpg',side:'sideboard-side.jpg',top:'sideboard-top.jpg'},
 wardrobe:{w:1.47,h:1.8,d:.44,plinth:.07,front:'wardrobe-front.jpg',side:'wardrobe-side.jpg',top:'wardrobe-top.jpg',
  knobs:[{u:.268,v:.493,r:.025,dark:false},{u:.734,v:.493,r:.02,dark:true}]},
 highboard:{w:1.4,h:1.39,d:.42,legs:.16,lower:{h:.453,d:.42,file:'highboard-front-lower.jpg'},upper:{w:1.344,h:.781,d:.32,setback:.105,dx:.017,file:'highboard-front-upper.jpg'},
  side:'highboard-side.jpg',top:'highboard-top.jpg',bars:[[.815,.214],[.813,.443],[.811,.675],[.807,.901]]}
};
const KEYS={
 sideboard:{front:'cabinet_sideboard_front',side:'cabinet_sideboard_side',top:'cabinet_sideboard_top'},
 wardrobe:{front:'cabinet_wardrobe_front',side:'cabinet_wardrobe_side',top:'cabinet_wardrobe_top'},
 highboard:{lower:'cabinet_highboard_lower',upper:'cabinet_highboard_upper',side:'cabinet_highboard_side',top:'cabinet_highboard_top'}
};
function materials(THREE,texture){
 const m={},photo=(file,clamped=true)=>{const t=texture('cabinets/'+file,clamped);return new THREE.MeshLambertMaterial({map:t});};
 for(const [type,keys]of Object.entries(KEYS)){const T=TYPES[type];
  for(const [part,key]of Object.entries(keys)){const file=part==='lower'?T.lower.file:part==='upper'?T.upper.file:T[part];m[key]=photo(file,part!=='side'&&part!=='top');}}
 // Back, bottom, plinths and legs: dark stained wood; knobs and bar handles: worn brass.
 m.cabinet_dark=new THREE.MeshLambertMaterial({color:0x2c1d14});
 m.cabinet_knob=new THREE.MeshLambertMaterial({color:0x6b3b22});
 m.cabinet_brass=new THREE.MeshLambertMaterial({color:0xb59a6a});
 return m;
}
// One face of a cabinet box with its own UVs: (u0,v0)-(u1,v1) is a region of the photo, v counted from the
// top of the image as in cabinets.json (texture v runs from the bottom).
function face(THREE,w,h,d,dir,u0=0,v0=0,u1=1,v1=1){
 const g=new THREE.PlaneGeometry(dir==='x'?d:w,dir==='y'?d:h),uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,u0+(u1-u0)*uv.getX(i),(1-v1)+(v1-v0)*uv.getY(i));
 return g;
}
function shell(THREE,out,keys,w,h,d,y0,z0=0,frontUV=null){
 // front (+z)
 const f=face(THREE,w,h,d,'z',...(frontUV||[0,0,1,1]));f.translate(0,y0+h/2,z0+d/2);out.push({key:keys.front,geometry:f});
 // sides: veneer, the grain upright
 for(const s of [-1,1]){const g=face(THREE,w,h,d,'x');g.rotateY(s*Math.PI/2);g.translate(s*w/2,y0+h/2,z0);out.push({key:keys.side,geometry:g});}
 // top: veneer turned so the grain runs along the width
 const t=face(THREE,w,h,d,'y');t.rotateX(-Math.PI/2);t.translate(0,y0+h,z0);out.push({key:keys.top,geometry:t});
 // back and bottom
 const b=face(THREE,w,h,d,'z');b.rotateY(Math.PI);b.translate(0,y0+h/2,z0-d/2);out.push({key:'cabinet_dark',geometry:b});
 const u=face(THREE,w,h,d,'y');u.rotateX(Math.PI/2);u.translate(0,y0,z0);out.push({key:'cabinet_dark',geometry:u});
}
function box(THREE,out,key,w,h,d,x,y,z){const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);out.push({key,geometry:g});}
const cache=new Map();
// size: optional {w,h,d} to fit an existing place (the radio stands); proportions of the photo kept in x/y.
function parts(THREE,type,size=null){
 const T=TYPES[type];if(!T)return[];
 const key=type+':'+(size?[size.w,size.h,size.d].map(v=>(+v||0).toFixed(3)).join(','):'');if(cache.has(key))return cache.get(key);
 const sx=size?.w?size.w/T.w:1,sy=size?.h?size.h/T.h:1,sz=size?.d?size.d/T.d:1,out=[];
 if(type==='sideboard'||type==='wardrobe'){
  const W=T.w*sx,H=T.h*sy,D=T.d*sz,P=T.plinth*sy,K=KEYS[type];
  shell(THREE,out,K,W,H-P,D,P);
  // recessed dark plinth with block feet at the corners
  box(THREE,out,'cabinet_dark',W-.06,P,D-.05,0,P/2,-.005);
  for(const x of [-1,1])for(const z of [-1,1])box(THREE,out,'cabinet_dark',.07,P,.07,x*(W/2-.05),P/2,z*(D/2-.05));
  if(type==='wardrobe'){
   // the cornice projects a little beyond the front and the sides
   const C=.054*(H-P),g=face(THREE,W+.05,C,.03,'z',0,0,1,.054);g.translate(0,H-C/2,D/2+.015);out.push({key:K.front,geometry:g});
   const top=face(THREE,W+.05,C,D+.03,'y');top.rotateX(-Math.PI/2);top.translate(0,H+.001,.015);out.push({key:K.top,geometry:top});
   for(const s of [-1,1]){const e=face(THREE,W+.05,C,D+.03,'x',0,0,.06,1);e.rotateY(s*Math.PI/2);e.translate(s*(W+.05)/2,H-C/2,.015);out.push({key:K.side,geometry:e});}
   for(const k of T.knobs){const r=k.r*sx,g=new THREE.SphereGeometry(r,10,8);g.scale(1,1,.7);g.translate((k.u-.5)*W,P+(1-k.v)*(H-P),D/2+r*.55);out.push({key:k.dark?'cabinet_dark':'cabinet_knob',geometry:g});}
  }
 }else{
  const L=T.lower,U=T.upper,W=T.w*sx,Ly=T.legs*sy,LH=L.h*sy,LD=L.d*sz,UW=U.w*sx,UH=U.h*sy,UD=U.d*sz,K=KEYS.highboard;
  shell(THREE,out,{front:K.lower,side:K.side,top:K.top},W,LH,LD,Ly);
  // the upper cabinet stands set back on the lower one, its back flush with the lower back
  const uz=-(LD-UD)/2;shell(THREE,out,{front:K.upper,side:K.side,top:K.top},UW,UH,UD,Ly+LH,uz);
  // four tapered, slightly splayed legs, inset about 5 cm
  for(const x of [-1,1])for(const z of [-1,1]){const g=new THREE.CylinderGeometry(.022,.012,Ly,8);g.translate(0,-Ly/2,0);g.rotateZ(x*.09);g.rotateX(-z*.09);g.translate(x*(W/2-.07),Ly,z*(LD/2-.06));out.push({key:'cabinet_dark',geometry:g});}
  for(const [u,v]of T.bars)box(THREE,out,'cabinet_brass',.095*sx,.012,.016,(u-.5)*W,Ly+(1-v)*LH,LD/2+.008);
 }
 for(const p of out){if(p.geometry.index){const n=p.geometry.toNonIndexed();p.geometry.dispose();p.geometry=n;}p.geometry.computeBoundingSphere();}
 cache.set(key,out);return out;
}
// Footprint for collision and placement checks (metres, before rotation).
function footprint(type,size=null){const T=TYPES[type];return{w:size?.w||T.w,h:size?.h||T.h,d:size?.d||T.d};}
window.NovaCabinets={TYPES,KEYS,materials,parts,footprint};
})();
