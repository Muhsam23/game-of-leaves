// v114: Soviet beds for the flats of the housing block, from photographs (assets/beds/, BEDS_CREDITS.txt):
// a blue-painted iron bed with brass ring and collars (memorial house in Yelabuga, furnished as in 1941):
// footboard and headboard are the rectified photo as an alpha-tested cut-out, rails and spring frame the
// painted tube. 'bare': a mattress in striped linen ticking (Hiiumaa museum). 'made': the bed of the same
// photo, a pink-white piqué bedspread with a lace border hanging over the sides and the foot, two square
// pillows stacked flat with their lace panel towards the foot and a third stood up on its corner.
// Cabinet-like interface (soviet-cabinets.js): parts in bed space (floor centre at the origin, length along
// z, head at -z), each with a material key; NovaBeds.materials(THREE,texture) gives the materials.
(() => {
'use strict';
const D={W:.92,L:2.0,mattressW:.8,mattressL:1.9,mattressH:.12,mesh:.42,foot:1.16,head:1.25};
function materials(THREE,texture){
 const tex=(f,wrap)=>{const t=texture('beds/'+f,!wrap);if(wrap){t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;}return t;};
 const lam=(map,o={})=>new THREE.MeshLambertMaterial({map,...o});
 return{
  bed_board:lam(tex('frame-footboard.png'),{alphaTest:.5,side:THREE.DoubleSide}),
  bed_rail:lam(tex('frame-rail.jpg')),
  bed_mesh:new THREE.MeshLambertMaterial({color:0x3a3d3c}),
  bed_tick_top:lam(tex('mattress-bare-top.jpg',true)),bed_tick_side:lam(tex('mattress-bare-side.jpg',true)),bed_tick_end:lam(tex('mattress-bare-end.jpg',true)),
  bed_spread:lam(tex('made-blanket-top.jpg',true)),
  bed_spread_side:lam(tex('made-blanket-side.png',true),{alphaTest:.45,side:THREE.DoubleSide}),
  bed_pillow:lam(tex('made-pillow-front.jpg'),{side:THREE.DoubleSide}),bed_pillow_plain:lam(tex('made-pillow-plain.jpg',true),{color:new THREE.Color(1.18,1.16,1.14)}),
  bed_pillow_up:lam(tex('made-pillow-upright.png'),{alphaTest:.5,side:THREE.DoubleSide})
 };
}
// A segmented quad in the xz plane (normal +y), u along x, v along z; optional bulge(x,z) raises it.
function sheet(THREE,w,l,sw,sl,bulge=null,ur=1,vr=1){
 const g=new THREE.PlaneGeometry(w,l,sw,sl);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){if(bulge)p.setY(i,bulge(p.getX(i),p.getZ(i)));uv.setXY(i,uv.getX(i)*ur,uv.getY(i)*vr);}
 g.computeVertexNormals();return g;
}
// A soft box (mattress, pillow): top gently domed, edges rounded down; per face its own material.
function cushion(THREE,out,keys,w,h,l,y0,dome,z0=0){
 const top=sheet(THREE,w,l,8,16,(x,z)=>h/2+dome*(1-Math.pow(Math.abs(2*x/w),3))*(1-Math.pow(Math.abs(2*z/l),3)));
 // stripes and pattern run along the length: turn the top's uv a quarter
 const uv=top.attributes.uv;for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,v,u);}
 top.translate(0,y0+h/2,z0);out.push({key:keys.top,geometry:top});
 for(const s of [-1,1]){const g=new THREE.PlaneGeometry(l,h);g.rotateY(s*Math.PI/2);g.translate(s*w/2,y0+h/2,z0);out.push({key:keys.side,geometry:g});}
 for(const s of [-1,1]){const g=new THREE.PlaneGeometry(w,h);if(s<0)g.rotateY(Math.PI);g.translate(0,y0+h/2,z0+s*l/2);out.push({key:s>0?keys.front||keys.end:keys.end,geometry:g});}
 const b=new THREE.PlaneGeometry(w,l);b.rotateX(Math.PI/2);b.translate(0,y0,z0);out.push({key:'bed_mesh',geometry:b});
}
// A puffy pillow: two domed sheets meeting at a thin edge, the lace border of the photo as a frill on
// the end towards the foot.
function pillow(THREE,out,w,h,l,y0,z0){
 const puff=(x,z)=>h/2*Math.pow(Math.max(0,(1-Math.pow(Math.abs(2*x/w),4))*(1-Math.pow(Math.abs(2*z/l),4))),.45);
 const top=sheet(THREE,w,l,10,10,puff);top.translate(0,y0+h/2,z0);out.push({key:'bed_pillow_plain',geometry:top});
 const bot=sheet(THREE,w,l,10,10,(x,z)=>puff(x,z)*.6);bot.rotateZ(Math.PI);bot.translate(0,y0+h/2,z0);out.push({key:'bed_pillow_plain',geometry:bot});
 const f=new THREE.PlaneGeometry(w*.96,h*.75);f.rotateX(-.5);f.translate(0,y0+h*.42,z0+l/2+.01);out.push({key:'bed_pillow',geometry:f});
}
function tube(THREE,out,len,x,y,z,alongZ=true,r=.014){const g=new THREE.CylinderGeometry(r,r,len,8,1,true);if(alongZ)g.rotateX(Math.PI/2);else g.rotateZ(Math.PI/2);g.translate(x,y,z);out.push({key:'bed_rail',geometry:g});}
const cache=new Map();
function parts(THREE,type='bare'){
 if(cache.has(type))return cache.get(type);const out=[],{W,L}=D;
 // head- and footboard: the photo cut-out, a little apart front and back so the bars have depth
 for(const [z,h]of [[-L/2,D.head],[L/2,D.foot]])for(const dz of [-.012,.012]){const g=new THREE.PlaneGeometry(W,h);g.translate(0,h/2,z+dz);out.push({key:'bed_board',geometry:g});}
 // side rails and the spring frame, painted tube; the spring mesh dark under the mattress
 for(const s of [-1,1])tube(THREE,out,L,s*(W/2-.03),D.mesh-.03,0);
 for(const z of [-L/2+.03,L/2-.03])tube(THREE,out,W-.06,0,D.mesh-.03,z,false);
 {const g=new THREE.PlaneGeometry(W-.07,L-.06);g.rotateX(-Math.PI/2);g.translate(0,D.mesh-.02,0);out.push({key:'bed_mesh',geometry:g});}
 const mY=D.mesh-.015;
 if(type==='bare'){
  cushion(THREE,out,{top:'bed_tick_top',side:'bed_tick_side',end:'bed_tick_end'},D.mattressW,D.mattressH,D.mattressL,mY,.02);
 }else{
  // mattress under the bedding (its ends show only a little)
  cushion(THREE,out,{top:'bed_tick_top',side:'bed_tick_side',end:'bed_tick_end'},D.mattressW,D.mattressH+.03,D.mattressL,mY,.025);
  const top=mY+D.mattressH+.03,spreadL=D.mattressL-.12,sz=.06;
  // the bedspread: over the top from below the pillows to the foot, softly draped
  const sp=sheet(THREE,D.mattressW+.08,spreadL,10,22,(x,z)=>.012+.035*(1-Math.pow(Math.abs(2*x/(D.mattressW+.08)),2.4))*(1-Math.pow(Math.abs(2*z/spreadL),6))+.006*Math.sin(z*7+x*3));
  // the photo covers about 1.1 m along the bed (u) and 0.7 m across (v)
  {const uv=sp.attributes.uv;for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,v*spreadL/1.1,u*(D.mattressW+.08)/.7);}}
  sp.translate(0,top,sz);out.push({key:'bed_spread',geometry:sp});
  // its border with the lace hanging down the long sides and over the foot (the hem at v .57)
  const drop=.34,y1=top+.012;
  for(const s of [-1,1]){const g=new THREE.PlaneGeometry(spreadL,drop,10,1),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*spreadL/.9);
   const p=g.attributes.position;for(let i=0;i<p.count;i++){const yy=p.getY(i);p.setZ(i,(yy<0?.03:0)*(-yy/drop));}
   g.rotateY(s*Math.PI/2);g.translate(s*((D.mattressW+.08)/2),y1-drop/2,sz);out.push({key:'bed_spread_side',geometry:g});}
  {const w=D.mattressW+.08,g=new THREE.PlaneGeometry(w,drop),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*w/.9);g.translate(0,y1-drop/2,sz+spreadL/2);out.push({key:'bed_spread_side',geometry:g});}
  // two square pillows stacked flat at the head, lace panel to the foot; the third stood on its corner
  const pw=.7,pl=.62,ph=.17,pz=-D.mattressL/2+pl/2+.04;
  for(let k=0;k<2;k++)pillow(THREE,out,pw-k*.05,ph+.02,pl-k*.05,top+k*(ph-.05),pz);
  {const g=new THREE.PlaneGeometry(.52,.54);g.rotateX(-.22);g.translate(0,top+2*(ph-.05)+.25,pz+.02);out.push({key:'bed_pillow_up',geometry:g});}
 }
 for(const p of out){if(p.geometry.index){const n=p.geometry.toNonIndexed();p.geometry.dispose();p.geometry=n;}p.geometry.computeBoundingSphere();}
 cache.set(type,out);return out;
}
window.NovaBeds={D,materials,parts};
})();
