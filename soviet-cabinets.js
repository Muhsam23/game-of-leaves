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
  side:'highboard-side.jpg',top:'highboard-top.jpg',bars:[[.815,.214],[.813,.443],[.811,.675],[.807,.901]]},
 // v115: the green three-seater of the same Moscow film-set room as the highboard (assets/sofas/,
 // SOFAS_CREDITS.txt): three button-tufted back cushions, three seat cushions, rolled arms, a dark
 // recessed base and short tapered wooden legs. Built from the photo's part crops (the front itself is
 // partly hidden in the photo).
 sofa:{w:2.0,h:.84,d:.85,legs:.15,seat:.41,seatD:.55,backH:.42,backT:.2,armW:.24,armH:.6}
};
const KEYS={
 sideboard:{front:'cabinet_sideboard_front',side:'cabinet_sideboard_side',top:'cabinet_sideboard_top'},
 wardrobe:{front:'cabinet_wardrobe_front',side:'cabinet_wardrobe_side',top:'cabinet_wardrobe_top'},
 highboard:{lower:'cabinet_highboard_lower',upper:'cabinet_highboard_upper',side:'cabinet_highboard_side',top:'cabinet_highboard_top'}
};
function materials(THREE,texture){
 const m={},photo=(file,clamped=true)=>{const t=texture('cabinets/'+file,clamped);return new THREE.MeshLambertMaterial({map:t});};
 // v115: sofa cloth from the photo, mirrored where it repeats (the crops are not seamless)
 const cloth=(file,o={})=>{const t=texture('sofas/'+file,false);t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;return new THREE.MeshLambertMaterial({map:t,...o});};
 m.sofa_back=cloth('sofa-backrest.jpg');m.sofa_seatfront=cloth('sofa-seat-front.jpg');m.sofa_arm=cloth('sofa-armrest-front.jpg');
 m.sofa_fabric=cloth('sofa-fabric.jpg');m.sofa_base=cloth('sofa-fabric.jpg',{color:0x5a5a5a});m.sofa_leg=cloth('sofa-leg-wood.jpg',{color:0x8a6a58});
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
 // back: veneer as well (v115: free-standing pieces showed a flat dark back); bottom dark
 const b=face(THREE,w,h,d,'z');b.rotateY(Math.PI);b.translate(0,y0+h/2,z0-d/2);out.push({key:keys.side,geometry:b});
 const u=face(THREE,w,h,d,'y');u.rotateX(Math.PI/2);u.translate(0,y0,z0);out.push({key:'cabinet_dark',geometry:u});
}
function box(THREE,out,key,w,h,d,x,y,z){const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);out.push({key,geometry:g});}
// v115: a soft upholstered block: domed top, front with its own uv rectangle, sides and back of cloth.
function soft(THREE,out,keys,w,h,d,x,y0,z,dome,frontUV=[0,0,1,1],repeat=[1,1]){
 const top=new THREE.PlaneGeometry(w,d,8,8);top.rotateX(-Math.PI/2);
 {const p=top.attributes.position,uv=top.attributes.uv;for(let i=0;i<p.count;i++){p.setY(i,dome*(1-Math.pow(Math.abs(2*p.getX(i)/w),3))*(1-Math.pow(Math.abs(2*p.getZ(i)/d),3)));uv.setXY(i,uv.getX(i)*w/.45,uv.getY(i)*d/.45);}top.computeVertexNormals();}
 top.translate(x,y0+h,z);out.push({key:keys.top,geometry:top});
 const f=face(THREE,w,h,d,'z',...frontUV);{const uv=f.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*repeat[0],uv.getY(i));}
 f.translate(x,y0+h/2,z+d/2);out.push({key:keys.front,geometry:f});
 for(const s of [-1,1]){const g=face(THREE,w,h,d,'x');{const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*d/.45,uv.getY(i)*h/.3);}g.rotateY(s*Math.PI/2);g.translate(x+s*w/2,y0+h/2,z);out.push({key:keys.side,geometry:g});}
 const b=face(THREE,w,h,d,'z');{const uv=b.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/.45,uv.getY(i)*h/.3);}b.rotateY(Math.PI);b.translate(x,y0+h/2,z-d/2);out.push({key:keys.side,geometry:b});
}
function sofa(THREE,out,T,sx){
 const W=T.w*sx,D=T.d,L=T.legs,A=T.armW,inner=W-2*A,n=3,cw=inner/n,seatTop=T.seat,baseTop=.26,front=D/2;
 // base frame, dark and set back a little, on four tapered, slightly splayed wooden legs
 soft(THREE,out,{top:'sofa_base',front:'sofa_base',side:'sofa_base'},W-.06,baseTop-L,D-.08,0,L,-.02,0);
 for(const x of [-1,1])for(const z of [-1,1]){const g=new THREE.CylinderGeometry(.024,.014,L,8);g.translate(0,-L/2,0);g.rotateZ(x*.12);g.rotateX(-z*.1);g.translate(x*(W/2-.08),L,z*(D/2-.1));out.push({key:'sofa_leg',geometry:g});}
 // three seat cushions: the photographed rounded front edge (v 0-.55 of the seat-front crop)
 const sd=T.seatD,sz=front-sd/2-.01;
 for(let i=0;i<n;i++)soft(THREE,out,{top:'sofa_fabric',front:'sofa_seatfront',side:'sofa_fabric'},cw-.012,seatTop-baseTop,sd,-inner/2+cw*(i+.5),baseTop,sz,.025,[0,0,1,.55],[cw/.34,1]);
 // the back: a frame behind the seat, three button-tufted cushions leaning back a little on it
 const bz=front-sd-T.backT/2;
 soft(THREE,out,{top:'sofa_fabric',front:'sofa_fabric',side:'sofa_fabric'},inner,seatTop-baseTop+.05,T.backT,0,baseTop,bz,0);
 for(let i=0;i<n;i++){const start=out.length;soft(THREE,out,{top:'sofa_fabric',front:'sofa_back',side:'sofa_fabric'},cw-.01,T.backH,T.backT*.8,0,0,0,.03,[0,0,1,1],[cw/.45,1]);
  for(const p of out.slice(start)){p.geometry.translate(0,0,-T.backT*.4);p.geometry.rotateX(-.13);p.geometry.translate(-inner/2+cw*(i+.5),seatTop-.02,bz+T.backT*.45);}}
 // rolled arms: body, an outward roll on top, the photographed scrolled front
 for(const s of [-1,1]){const ax=s*(W/2-A/2),armTop=T.armH;
  soft(THREE,out,{top:'sofa_fabric',front:'sofa_fabric',side:'sofa_fabric'},A,armTop-.09-baseTop+.02,D-.06,ax,baseTop-.02,-.01,0);
  const r=.09,roll=new THREE.CylinderGeometry(r,r,D-.04,14,1,false);roll.rotateX(Math.PI/2);
  {const uv=roll.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1.2,uv.getY(i)*(D/.45));}
  roll.translate(ax+s*.02,armTop-r,0);out.push({key:'sofa_fabric',geometry:roll});
  // the scrolled arm front of the photo without its wallpaper corner (u .14-.96, v .12-1 from the top)
  const f=new THREE.PlaneGeometry(A+.06,.26);{const uv=f.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(s>0?.96-.82*uv.getX(i):.14+.82*uv.getX(i)),uv.getY(i)*.88);}
  f.translate(ax+s*.02,armTop-.13,D/2-.015);out.push({key:'sofa_arm',geometry:f});}
}
const cache=new Map();
// size: optional {w,h,d} to fit an existing place (the radio stands); proportions of the photo kept in x/y.
function parts(THREE,type,size=null){
 const T=TYPES[type];if(!T)return[];
 const key=type+':'+(size?[size.w,size.h,size.d].map(v=>(+v||0).toFixed(3)).join(','):'');if(cache.has(key))return cache.get(key);
 const sx=size?.w?size.w/T.w:1,sy=size?.h?size.h/T.h:1,sz=size?.d?size.d/T.d:1,out=[];
 if(type==='sofa'){sofa(THREE,out,T,sx);}
 else if(type==='sideboard'||type==='wardrobe'){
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
