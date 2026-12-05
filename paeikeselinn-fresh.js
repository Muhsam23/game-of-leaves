/* Päikeselinn Teststation 1: renders the seeded layout with the newer photo textures
   (Keller, Maschinenhalle, Wohnblock, Wohnblock-Boden). */
(function(root){
'use strict';
const A='assets/';
const FRESH={
 terrazzo:[A+'wohnblock-boden/terrazzo.jpg',2.6],dielenF:[A+'wohnblock-boden/dielen-fleckig.jpg',3],dielenH:[A+'wohnblock-boden/dielen-hell.jpg',3],
 putz:[A+'wohnblock-boden/putzschuppen.png',3,'alpha'],flechten:[A+'wohnblock-boden/flechtenfeld.png',4,'alpha'],
 fassade:[A+'wohnblock/fassade.jpg',[32,9]],platten:[A+'wohnblock/platten.jpg',4],ziegel:[A+'wohnblock/ziegel.jpg',[1.6,3.2]],
 innen01:[A+'wohnblock/innen01.jpg',3.5],innen03:[A+'wohnblock/innen03.jpg',3.5],innen10:[A+'wohnblock/innen10.jpg',3.5],innen13:[A+'wohnblock/innen13.jpg',3.5],innen15:[A+'wohnblock/innen15.jpg',3.5],innen16:[A+'wohnblock/innen16.jpg',3.5],innen19:[A+'wohnblock/innen19.jpg',3.5],
 concreteFacade:[A+'keller/concrete-facade.jpg',5],concreteSpalled:[A+'keller/concrete-spalled.jpg',3.5],fFloor:[A+'keller/f-floor.jpg',3],fWall:[A+'keller/f-wall.jpg',3.5],fSlab:[A+'keller/f-slab.jpg',4],fGreen:[A+'keller/f-green.jpg',3.5],
 es1052:[A+'keller/es1052-panel.jpg',[2,2.2]],besm6:[A+'keller/besm6-panel.jpg',[4,1]],e100:[A+'keller/e100-panel.jpg',[4.6,2]],besm6rack:[A+'keller/besm6-rack.jpg',[2.8,2]],
 brick:[A+'mh/brickWhite.jpg',2.2],chipboard:[A+'mh/chipboard.jpg',2],concrete:[A+'mh/concrete.jpg',3],granite:[A+'mh/granite.jpg',2.2],slate:[A+'mh/slate.jpg',2.4],
 paintBlueW:[A+'mh/paintBlue_worn.jpg',2.5],paintCreamW:[A+'mh/paintCream_worn.jpg',2.5],paintGreenW:[A+'mh/paintGreen_worn.jpg',2.5],paintGreyW:[A+'mh/paintGrey_worn.jpg',2.5],paintTealW:[A+'mh/paintTeal_worn.jpg',2.5],
 panels:[A+'mh/panels.jpg',[3,3]],planks:[A+'mh/planks.jpg',2],rust:[A+'mh/rust.jpg',2],steelW:[A+'mh/steel_worn.jpg',2],woodRot:[A+'mh/woodRot.jpg',2],
 crate:[A+'mh/crate_parts.jpg',1],cardrack:[A+'mh/cardrack.jpg',[2,1]],juku:[A+'mh/juku_monitor.jpg',[1.3,1]],iskra:[A+'mh/iskra_disp.jpg',[4,.5]],
 lichen:[A+'mh/lichen_atlas.png',3,'alpha'],ivy:[A+'mh/ivy_leaves.png',3,'alpha'],
};
const ASSETS={};for(const k in FRESH)ASSETS['fresh/'+k]=FRESH[k][0];
// The older Sunnytown photos are replaced at load time by these newer ones.
const OVERRIDES={'floor.jpg':'fresh/fFloor','sand.jpg':'fresh/terrazzo','ruin.jpg':'fresh/concreteFacade','rust.webp':'fresh/rust','wood.webp':'fresh/dielenF'};
const GANG=['brick','paintGreenW','paintCreamW','concreteSpalled','fassade','ziegel','fWall','platten','paintTealW','innen13','text','fSlab'];

function create({THREE,IMG,layout,M,makeText,statues}){
 const mats={},texCache={};
 function tex(key){if(texCache[key])return texCache[key];const im=IMG['fresh/'+key];const t=new THREE.Texture(im);t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.needsUpdate=!!im;texCache[key]=t;return t;}
 function mat(key){
  if(mats[key])return mats[key];
  let m;
  if(key==='void'){m=M.under;}
  else if(key==='missing'){m=M.missing;}
  else{const f=FRESH[key]||FRESH.concrete,alpha=f[2]==='alpha';m=new THREE.MeshLambertMaterial({map:tex(FRESH[key]?key:'concrete'),vertexColors:true,color:alpha?0xc9cfc2:0xd9ddd2,side:alpha?THREE.DoubleSide:THREE.FrontSide,alphaTest:alpha?.42:0,polygonOffset:alpha,polygonOffsetFactor:-2,polygonOffsetUnits:-2});}
  mats[key]=m;return m;
 }
 const tileOf=key=>{const t=(FRESH[key]||FRESH.concrete)[1];return Array.isArray(t)?t:[t,t];};
 // World-space UVs; a few boxes get the old Sunnytown UV corruption.
 function glitchUV(u,v,g,face){
  switch(g){case 0:return[u/7,v/7];case 1:return[u*.05+.37,v*.05+.61];case 2:return[u+.5,v];case 3:return[-u,v];case 4:return[u,v/5];case 5:return[face[0],face[1]];case 6:return[u+.5,v+.5];case 7:return[u*2.5+.31,v*2.5+.77];default:return[u,v];}
 }
 class Builder{
  constructor(){this.by=new Map();}
  arr(key){let a=this.by.get(key);if(!a){a={p:[],n:[],u:[],c:[]};this.by.set(key,a);}return a;}
  box(b,key=b.m){
   const a=this.arr(key),bt=tileOf(key);let TU=bt[0],TV=bt[1];
   if(b.tile){TV=b.tile*bt[1]/bt[0];TU=b.tile;}if(key==='fassade'){TU=32;TV=9;}
   const s=(b.shade??1)*(.94+((b.x0*13.1+b.z0*7.7)%1+1)%1*.12),c=[s,s,s];
   const {x0,x1,y0,y1,z0,z1}=b,g=b.u??-1;
   const faces=[
    [[1,0,0],[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],(p)=>[-p[2],p[1]]],
    [[-1,0,0],[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],(p)=>[p[2],p[1]]],
    [[0,1,0],[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],(p)=>[p[0],-p[2]]],
    [[0,-1,0],[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],(p)=>[p[0],p[2]]],
    [[0,0,1],[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],(p)=>[p[0],p[1]]],
    [[0,0,-1],[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],(p)=>[-p[0],p[1]]],
   ];
   const corner=[[0,0],[1,0],[1,1],[0,1]];
   for(const[n,q,uvf]of faces){
    if(n[1]===-1&&y0<=.02)continue; // never-seen undersides on the ground
    const uv=q.map((p,i)=>{const w=uvf(p);return glitchUV(w[0]/TU,w[1]/TV,g,corner[i]);});
    for(const i of[0,1,2,0,2,3]){a.p.push(...q[i]);a.n.push(...n);a.u.push(...uv[i]);a.c.push(...c);}
   }
  }
  quad(x0,z0,x1,z1,y,key,g=-1,shade=1){
   const a=this.arr(key),[tu,tv]=tileOf(key),q=[[x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0]],corner=[[0,0],[1,0],[1,1],[0,1]];
   const uv=q.map((p,i)=>glitchUV(p[0]/tu,-p[2]/tv,g,corner[i]));
   for(const i of[0,1,2,0,2,3]){a.p.push(...q[i]);a.n.push(0,1,0);a.u.push(...uv[i]);a.c.push(shade,shade,shade);}
  }
  flush(group,name){
   for(const[key,a]of this.by){if(!a.p.length)continue;const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(a.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(a.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(a.c,3));g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mat(key));m.name=(name||'fresh')+' · '+key;m.userData.novaPatternKind=key==='void'?'ground':'surface';group.add(m);}
   this.by.clear();
  }
 }
 function emit(list,bld,text,seedKey){
  for(const b of list){
   let key=b.m;
   if(key==='@gang'){key=GANG[(b.seed>>>0)%GANG.length];}
   if(key==='text'){text.box((b.x0+b.x1)/2,(b.y0+b.y1)/2,(b.z0+b.z1)/2,b.x1-b.x0,b.y1-b.y0,b.z1-b.z0,[((b.seed||0)%2)/2,.5*((b.seed>>1)&1),.5,.5],Math.max(1,(Math.max(b.x1-b.x0,b.z1-b.z0))/3),Math.max(1,(b.y1-b.y0)/3));continue;}
   bld.box(b,key);
   // Flaking plaster and lichen on some tall faces.
   if(b.k==='gangwall'&&((b.seed>>>3)%4===0)){const d=(b.seed>>>5)%2?'putz':'flechten',hh=Math.min(b.y1,3+((b.seed>>>7)%5));const pad=.03;if(b.x1-b.x0<b.z1-b.z0){bld.box({x0:b.x0-pad,x1:b.x1+pad,y0:.2,y1:hh,z0:b.z0+.5,z1:b.z1-.5,shade:1,u:-1},d);}else{bld.box({x0:b.x0+.5,x1:b.x1-.5,y0:.2,y1:hh,z0:b.z0-pad,z1:b.z1+pad,shade:1,u:-1},d);}}
  }
 }
 // ---- per-chunk: road floors, corridor walls, posts ----
 let floor=null;
 function beginFloor(){floor=new Builder();}
 function roadKey(pv,x,z){
  const l=pv.line;
  if(pv.kind==='gang')return'concreteSpalled';
  if(pv.kind==='street')return((Math.floor((l.axis?x:z)/32)+l.i)&3)===0?'terrazzo':'concrete';
  const seg=Math.floor((l.axis?x:z)/32),hh=layout.seed^(seg*2654435761)^(l.i*40503);return['granite','concrete','fFloor','granite'][(hh>>>3)&3];
 }
 function floorTile(pv,x,z,ts,y){if(!floor)return;const key=roadKey(pv,x+ts/2,z+ts/2),h=(Math.imul(Math.floor(x),73856093)^Math.imul(Math.floor(z),19349663)^layout.seed)>>>0;floor.quad(x,z,x+ts,z+ts,y+.008,key,h%61===0?h%8:-1,.92+(h%7)*.012);}
 function endFloor(group){if(floor)floor.flush(group,'Road');floor=null;}
 function buildChunk(cx,cz,group){
  const p=layout.chunkPlan(cx,cz),b=new Builder(),text=makeText();
  emit(p.boxes,b,text);b.flush(group,'Gänge und Masten');text.flush(group);
 }
 // ---- streamed halls and plazas ----
 const live=new Map(),jitter=[];let root3=null;
 function setRoot(g){root3=g;}
 function buildHall(h){
  const g=new THREE.Group();g.name='Glitch-Halle '+h.id+(h.giant?' (Riese)':'');const b=new Builder(),text=makeText();
  emit(h.boxes,b,text);
  for(const d of h.decals)b.quad(d.x0,d.z0,d.x1,d.z1,d.y,d.m,-1,.66);
  b.flush(g,'Halle');
  if(h.statue&&statues){const solids=[];const st=statues.populate(h.statue,g,text,solids);if(st)layout.addExtra(solids.map(s=>({x0:s.x0,x1:s.x1,z0:s.z0,z1:s.z1,y0:0,y1:1.8,solid:true})));}
  text.flush(g);return g;
 }
 function buildPlaza(p){
  const g=new THREE.Group();g.name='Glitch-Platz '+p.id;const b=new Builder(),text=makeText();
  const solid=p.boxes.filter(x=>!p.jitter.includes(x));emit(solid,b,text);
  for(const d of p.decals)b.quad(d.x0,d.z0,d.x1,d.z1,d.y,d.m,d.u??-1,d.kind==='patch'?.95:.88);
  b.flush(g,'Platz');text.flush(g);
  const geo=new THREE.BoxGeometry(1,1,1);
  for(const j of p.jitter){const m=new THREE.Mesh(geo,mat(j.m));m.scale.set(j.x1-j.x0,j.y1-j.y0,j.z1-j.z0);m.position.set((j.x0+j.x1)/2,(j.y0+j.y1)/2,(j.z0+j.z1)/2);m.userData.home=m.position.clone();m.userData.t=Math.random()*9;m.name='Zitternde Kiste';g.add(m);jitter.push(m);}
  return g;
 }
 function update(x,z,dt){
  if(!root3)return;
  const want=new Map();for(const h of layout.hallsNear(x,z,230))want.set(h.id,()=>buildHall(h));for(const p of layout.plazasNear(x,z,200))want.set(p.id,()=>buildPlaza(p));
  let built=0;
  for(const[id,make]of want)if(!live.has(id)&&built<1){const g=make();root3.add(g);live.set(id,g);built++;}
  for(const[id,g]of live)if(!want.has(id)){root3.remove(g);g.traverse(o=>{if(o.geometry&&o.geometry.type!=='BoxGeometry')o.geometry.dispose();const i=jitter.indexOf(o);if(i>=0)jitter.splice(i,1);});live.delete(id);}
  // Physics-explosion props: they shake in place and sometimes hop.
  for(const m of jitter){m.userData.t-=dt;const h=m.userData.home;m.position.set(h.x+(Math.random()-.5)*.07,h.y+Math.random()*.03,h.z+(Math.random()-.5)*.07);m.rotation.set((Math.random()-.5)*.05,(Math.random()-.5)*.08,(Math.random()-.5)*.05);
   if(m.userData.t<0){m.userData.t=4+Math.random()*9;m.userData.hop=.35;}if(m.userData.hop>0){m.userData.hop-=dt;m.position.y+=Math.sin((1-m.userData.hop/.35)*Math.PI)*1.6;}}
 }
 function prewarm(x,z){for(let i=0;i<12;i++)update(x,z,0);}
 return{mats,mat,beginFloor,floorTile,endFloor,buildChunk,update,setRoot,prewarm,live};
}
root.NovaSunnyFresh={create,ASSETS,OVERRIDES,FRESH};
})(window);
