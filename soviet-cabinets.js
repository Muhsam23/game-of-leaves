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
 sofa:{w:2.0,h:.84,d:.85,legs:.15,seat:.41,seatD:.55,backH:.42,backT:.2,armW:.24,armH:.6},
 // v116: a veneered table in place of the plain board on four rust posts: 3 cm top on an apron, four
 // tapered, splayed legs. Left for decades in the flats: the top has warped, one corner has swollen and its
 // veneer has peeled up and curled over, showing the chipboard core (assets/mh/chipboard.jpg).
 table:{w:1.3,h:.76,d:.85,top:.03,apron:.08,inset:.06}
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
 // v116: rusted serpentine springs where a seat cushion is gone; the table's veneer, its chipboard core
 {const t=texture('rust.webp',false);m.sofa_spring=new THREE.MeshLambertMaterial({map:t,color:0x8c7a68});}
 const veneer=(file,o={})=>{const t=texture('cabinets/'+file,false);t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;return new THREE.MeshLambertMaterial({map:t,...o});};
 m.table_top=veneer('sideboard-side.jpg',{color:0xe0d6ca});m.table_flap=veneer('sideboard-side.jpg',{color:0xe0d6ca,side:THREE.DoubleSide});
 m.table_edge=veneer('sideboard-side.jpg',{color:0xb8aa9a});m.table_leg=veneer('sideboard-side.jpg',{color:0x6a5444});
 {const t=texture('mh/chipboard.jpg',false);m.table_chip=new THREE.MeshLambertMaterial({map:t,color:0x7a6c5a,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});}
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
// v116: the sofa after decades in an abandoned flat, in three states (size.variant). The seat cushions sag in
// the middle everywhere. 0: the left back cushion has slumped forward. 1: the middle seat cushion is gone, the
// rusted serpentine springs of the frame show, and the cushion lies askew across the right seat. 2: the right
// back cushion has fallen onto its seat and lies there face up; the left seat cushion has slid forward.
// Stains, dust, mould and (in the housing block) lichens and moss come from moebel-verfall.js.
// v118: intact (size.intact) is the sofa as it was made, as in v115: no cushion slumped, fallen or missing, the
// seats only a little soft; the apartment backroom has rooms with it (night-house.js).
function sofa(THREE,out,T,sx,variant=0,intact=false){
 if(intact)variant=-1;
 const W=T.w*sx,D=T.d,L=T.legs,A=T.armW,inner=W-2*A,n=3,cw=inner/n,seatTop=T.seat,baseTop=.26,front=D/2;
 const place=(start,fn)=>{for(const p of out.slice(start))fn(p.geometry);};
 // base frame, dark and set back a little, on four tapered, slightly splayed wooden legs
 soft(THREE,out,{top:'sofa_base',front:'sofa_base',side:'sofa_base'},W-.06,baseTop-L,D-.08,0,L,-.02,0);
 for(const x of [-1,1])for(const z of [-1,1]){const g=new THREE.CylinderGeometry(.024,.014,L,8);g.translate(0,-L/2,0);g.rotateZ(x*.12);g.rotateX(-z*.1);g.translate(x*(W/2-.08),L,z*(D/2-.1));out.push({key:'sofa_leg',geometry:g});}
 // three seat cushions: the photographed rounded front edge (v 0-.55 of the seat-front crop), sagging
 const sd=T.seatD,sz=front-sd/2-.01,sag=intact?[-.008,-.01,-.008]:[-.034,-.046,-.028];
 const seat=(i,x,y,z,yaw=0,tilt=0)=>{const start=out.length;soft(THREE,out,{top:'sofa_fabric',front:'sofa_seatfront',side:'sofa_fabric'},cw-.012,seatTop-baseTop-(i===1?.012:0),sd,0,0,0,sag[i],[0,0,1,.55],[cw/.34,1]);
  place(start,g=>{g.rotateZ(tilt);g.rotateY(yaw);g.translate(x,y,z);});};
 const sx0=i=>-inner/2+cw*(i+.5);
 for(let i=0;i<n;i++){
  if(variant===1&&i===1)continue;
  if(variant===2&&i===0){seat(i,sx0(i)+.01,baseTop,sz+.075,-.07);continue;}
  seat(i,sx0(i),baseTop,sz);
 }
 if(variant===1){
  // the missing cushion, thrown across the right seat
  seat(1,sx0(2)-.07,seatTop-.022,sz+.03,.36,.09);
  // serpentine springs over the empty bay, front to back, sagging in the middle
  const z0=front-.05,z1=front-sd-.02,ys=baseTop+.03;
  for(let k=0;k<4;k++){const xc=sx0(1)+(k-1.5)*cw/4.2,pts=[];
   for(let j=0,m=22;j<=m;j++){const t=j/m,z=z0+(z1-z0)*t;pts.push([xc+(j%2?1:-1)*.028,ys-.035*Math.sin(Math.PI*t),z]);}
   for(let j=0;j<pts.length-1;j++){const a=pts[j],b=pts[j+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
    const g=new THREE.CylinderGeometry(.0035,.0035,len,5,1,true);g.rotateX(Math.PI/2);g.rotateY(Math.atan2(dx,dz));g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);out.push({key:'sofa_spring',geometry:g});}}
  for(const zz of [z0,z1]){const g=new THREE.CylinderGeometry(.005,.005,cw-.04,5,1,true);g.rotateZ(Math.PI/2);g.translate(sx0(1),ys,zz);out.push({key:'sofa_spring',geometry:g});}
 }
 // the back: a frame behind the seat, three button-tufted cushions leaning back a little on it
 const bz=front-sd-T.backT/2;
 soft(THREE,out,{top:'sofa_fabric',front:'sofa_fabric',side:'sofa_fabric'},inner,seatTop-baseTop+.05,T.backT,0,baseTop,bz,0);
 for(let i=0;i<n;i++){const start=out.length;soft(THREE,out,{top:'sofa_fabric',front:'sofa_back',side:'sofa_fabric'},cw-.01,T.backH,T.backT*.8,0,0,0,.03,[0,0,1,1],[cw/.45,1]);
  if(variant===2&&i===2){// fallen onto the seat, face up, turned a little
   place(start,g=>{g.translate(0,-T.backH/2,0);g.rotateX(-Math.PI/2);g.rotateZ(.05);g.rotateY(-.24);g.translate(sx0(i)-.02,seatTop-.02+T.backT*.4,sz+.02);});continue;}
  const slump=variant===0&&i===0?.42:variant===1&&i===1?.16:0;
  place(start,g=>{g.translate(0,0,-T.backT*.4);g.rotateX(-.13+slump);g.rotateZ(variant===0&&i===2?-.04:0);g.translate(sx0(i),seatTop-.02-slump*.1,bz+T.backT*.45+slump*.12);});}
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
// v116: the table (TYPES.table). The top bows a few millimetres and has swollen at the corner +x,+z; there the
// veneer has come off in a torn triangle that is still hinged to the top and has curled up over the corner,
// and the chipboard underneath shows. Veneer grain along the length.
// v118: intact: a flat top with its veneer whole (no warp, no swollen corner, no torn veneer).
function table(THREE,out,T,sx,sy,sz,intact=false){
 const W=T.w*sx,H=T.h*sy,D=T.d*sz,th=T.top,ap=T.apron,ins=T.inset,y1=H,y0=H-th;
 const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const warp=intact?()=>0:(x,z)=>{const u=2*x/W,v=2*z/D;return .004*(u*u+v*v)+.014*sm((u-.45)/.55)*sm((v-.3)/.7);};
 const vuv=(x,z)=>[z/.46+.5,x/.75+.5];   // the side veneer of the sideboard photo: grain along v
 // top: a fine grid following the warp
 {const g=new THREE.PlaneGeometry(W,D,26,16);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,y1+warp(x,z));uv.setXY(i,...vuv(x,z));}g.computeVertexNormals();out.push({key:'table_top',geometry:g});}
 {const g=new THREE.PlaneGeometry(W,D);g.rotateX(Math.PI/2);g.translate(0,y0,0);out.push({key:'cabinet_dark',geometry:g});}
 // edges: veneer banding, their upper rim following the warp
 for(const [along,s]of [['x',1],['x',-1],['z',1],['z',-1]]){const len=along==='x'?W:D,g=new THREE.PlaneGeometry(len,th,along==='x'?26:16,1),p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){const a=p.getX(i),top=p.getY(i)>0,x=along==='x'?a*s:s*W/2,z=along==='x'?s*D/2:-a*s;p.setY(i,top?y1+warp(x,z):y0);uv.setXY(i,top?.53:.47,a/.75+.5);}
  if(along==='x'){if(s<0)g.rotateY(Math.PI);g.translate(0,0,s*D/2);}else{g.rotateY(s*Math.PI/2);g.translate(s*W/2,0,0);}
  g.computeVertexNormals();out.push({key:'table_edge',geometry:g});}
 // the torn-off corner: chipboard where the veneer was (a jagged triangle), the veneer curled up over it
 if(!intact){const P1=[W/2-.31,D/2],P2=[W/2,D/2-.27],C=[W/2,D/2],hinge=[];
 for(let k=0;k<=9;k++){const t=k/9,j=k&&k<9?(((k*37)%11)/11-.5)*.035:0;hinge.push([P1[0]+(P2[0]-P1[0])*t-j*.55,P1[1]+(P2[1]-P1[1])*t-j*.65]);}
 {const shape=new THREE.Shape();shape.moveTo(C[0],-C[1]);for(const [x,z]of hinge)shape.lineTo(x,-z);shape.closePath();
  const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,y1+warp(x,z)+.0008);uv.setXY(i,x/.5,z/.5);}g.computeVertexNormals();out.push({key:'table_chip',geometry:g});}
 {const tx=P2[0]-P1[0],tz=P2[1]-P1[1],tl=Math.hypot(tx,tz),ox=-tz/tl,oz=tx/tl,L=.19,R=.055,su=14,sv=8;
  // ox,oz: from the hinge towards the corner
  const g=new THREE.PlaneGeometry(1,1,sv,su),p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){const s=p.getX(i)+.5,r=(p.getY(i)+.5)*L,a=r/R,w=1-.92*r/L,ss=.5+(s-.5)*w;
   const hx=P1[0]+tx*ss,hz=P1[1]+tz*ss,flatX=hx+ox*r,flatZ=hz+oz*r,lift=R*(1-Math.cos(a)),fw=R*Math.sin(a),y=y1+warp(hx,hz)+.0015+lift;
   p.setXYZ(i,hx+ox*fw,y,hz+oz*fw);uv.setXY(i,...vuv(flatX,flatZ));}
  g.computeVertexNormals();out.push({key:'table_flap',geometry:g});}}
 // apron and four tapered, slightly splayed legs
 box(THREE,out,'table_edge',W-2*ins,ap,.022,0,y0-ap/2,D/2-ins);box(THREE,out,'table_edge',W-2*ins,ap,.022,0,y0-ap/2,-(D/2-ins));
 box(THREE,out,'table_edge',.022,ap,D-2*ins-.044,W/2-ins,y0-ap/2,0);box(THREE,out,'table_edge',.022,ap,D-2*ins-.044,-(W/2-ins),y0-ap/2,0);
 for(const x of [-1,1])for(const z of [-1,1]){const g=new THREE.CylinderGeometry(.03,.018,y0,10);g.translate(0,-y0/2,0);g.rotateZ(x*.07);g.rotateX(-z*.07);g.translate(x*(W/2-ins-.025),y0,z*(D/2-ins-.025));out.push({key:'table_leg',geometry:g});}
}
const cache=new Map();
// size: optional {w,h,d} to fit an existing place (the radio stands); proportions of the photo kept in x/y.
// v116: size.variant picks one of the sofa's decayed states.
function parts(THREE,type,size=null){
 const T=TYPES[type];if(!T)return[];
 const key=type+':'+(size?[size.w,size.h,size.d].map(v=>(+v||0).toFixed(3)).join(','):'')+':'+(size?.variant||0)+(size?.intact?':intact':'');if(cache.has(key))return cache.get(key);
 const sx=size?.w?size.w/T.w:1,sy=size?.h?size.h/T.h:1,sz=size?.d?size.d/T.d:1,out=[];
 if(type==='sofa'){sofa(THREE,out,T,sx,size?.variant||0,!!size?.intact);}
 else if(type==='table'){table(THREE,out,T,sx,sy,sz,!!size?.intact);}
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
