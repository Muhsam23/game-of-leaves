// A grounded electronics works. Only the inner test corridor breaks its rules.
(() => {
'use strict';
const T=window.NovaTerrain,base=T.ruins[0].y,floor=base+.12;
const passage={doorX:-101,thresholdX:-91,switchX:-91.18,z:210,width:4,height:6};
const bounds={x0:-175,x1:-81,z0:178,z1:224},pieces=[],plants=[],vines=[];
// v108: the cellar stair (keller-world.js) starts at the rack room floor. Its walls stand at
// x -125..-123; the stair descends from z 195 towards -z (station coordinates: game x+124, z-190).
const stair={x:-124,z0:190,z1:195,walk:1,body:1.3};
const stairHole={x0:-124.97,x1:-123.03,z0:190.03,z1:194.97};
// v111: the machine hall (maschinenhalle.js, from Unreal_Nova_2000_Maschinenhalle_Teststation v3)
// roofs the old south-west courtyard again. Its data is ready before this file runs.
const MH=window.NovaMaschinenhalle?.data||null;
const random=T.rng(20001986),range=(a,b)=>a+(b-a)*random();
function box(out,x,y,z,sx,sy,sz,cell=0,color=null,solid=true,extra=null){
 const p={x,y:base+y,z,sx,sy,sz,cell,geo:'box',t:1,solid,factory:true};
 if(color!==null){p.surface='plain';p.color=color;}
 if(extra)Object.assign(p,extra);
 out.push(p);return p;
}
const b=(...a)=>box(pieces,...a);
function rail(x0,z0,x1,z1,y,h,th=.38,cell=0){
 const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/3),dx=(x1-x0)/n,dz=(z1-z0)/n;
 for(let i=0;i<n;i++)b(x0+(i+.5)*dx,y+h/2,z0+(i+.5)*dz,Math.abs(dx)||th,h,Math.abs(dz)||th,cell);
}
function facade(x0,z0,x1,z1,door=false){
 const len=Math.hypot(x1-x0,z1-z0),n=Math.ceil(len/4.8),dx=(x1-x0)/n,dz=(z1-z0)/n;
 for(let i=0;i<n;i++){
  const x=x0+(i+.5)*dx,z=z0+(i+.5)*dz;
  // Reserve the entrance all the way down to its floor.
  if(!(door&&x>-151&&x<-139))rail(x0+i*dx,z0+i*dz,x0+(i+1)*dx,z0+(i+1)*dz,0,1.55);
  for(const [y,h]of [[3.05,1.55],[6.1,.55],[8.25,.5]])rail(x0+i*dx,z0+i*dz,x0+(i+1)*dx,z0+(i+1)*dz,y,h);
 }
 for(let i=0;i<=n;i++){
  const x=x0+i*dx,z=z0+i*dz;
  if(door&&x>-148&&x<-142)continue;
  b(x,4.375,z,.5,8.75,.5);
  // Rusted metal window mullions are attached to the masonry bands.
  if(i<n)for(const y of [2.3,5.35,7.45]){
   if(door&&y<3&&x+dx*.5>-151&&x+dx*.5<-139)continue;
   b(x+dx*.5,y,z+dz*.5,.06,y>7?1.6:1.5,.06,2,null,false);
  }
 }
}
// Slabs, columns and beams meet exactly, with several open roof courtyards.
// v108: the slab (walkable top at +.12) has the opening of the cellar stair in the rack room
// (keller-world.js). The four pieces overhang the stair walls by 3 cm so no two faces of the
// factory and the cellar ever lie in one plane.
{const X0=-175,X1=-81,Z0=178,Z1=224,h=stairHole,slab=(x0,x1,z0,z1)=>b((x0+x1)/2,-.12,(z0+z1)/2,x1-x0,.48,z1-z0,0);
 slab(X0,h.x0,Z0,Z1);slab(h.x1,X1,Z0,Z1);slab(h.x0,h.x1,Z0,h.z0);slab(h.x0,h.x1,h.z1,Z1);}
facade(-175,224,-81,224,true);facade(-175,178,-81,178);
facade(-175,178,-175,224);facade(-81,178,-81,224);
// The six metre entry sits within a larger damaged opening.
b(-149.1,1.58,224,.7,3.16,.7);b(-140.9,1.58,224,.7,3.16,.7);
b(-145,3.15,224,8.9,.42,.7);
for(const x of [-150,-128,-105])for(const z of [178,200,224])b(x,4.2,z,.6,8.4,.6);
for(const z of [178,200,224])rail(-175,z,-81,z,8.1,.55,.6);
for(const x of [-175,-150,-128,-105,-81])rail(x,178,x,224,8.1,.55,.6);
for(const [x,z,w,d]of [[-162.5,211.5,25,25],[-145,189,10,22],[-122.5,201,35,46],[-93,211.5,24,25],[-93,180,24,4]])b(x,8.6,z,w,.3,d);
// A low test corridor runs under the tall factory hall.
b(-149,2.1,191.5,.4,4.2,27);b(-141,2.1,191.5,.4,4.2,27);
b(-145,4.2,191.5,8.4,.25,27);
// The old straight test corridor now remains an ordinary part of the factory.
// Two connected assembly rooms, yellowed partitions and a clear cross aisle.
// Computer-room partitions meet the six-metre passage at the same top elevation.
function computerWall(x,z,w,d){return b(x,.12+passage.height/2,z,w,passage.height,d,0,0xa3a68d);}
for(const [x,z,w]of [[-160,207,18],[-119,202,36],[-119,215,36]]){
 if(x===-119)computerWall(x,z,w,.24);else b(x,1.85,z,w,3.7,.24,0,0xa3a68d);
 b(x,.58,z+.14,w,1.1,.04,0,0x536958,false);
}
// A break in each transverse partition leaves a broad walkable doorway.
for(const x of [-137,-101]){
 computerWall(x,205,.24,6);
 computerWall(x,213.5,.24,3);
}
// A ten-metre enclosed passage leaves the computer room through its right wall.
// These pieces supply collision; their identical unlit meshes are shared across the seam.
const vestibulePieces=[];
function vestibule(x,y,z,w,h,d,color=null){const p=b(x,y+.12,z,w,h,d,0,color);p.vestibule=true;vestibulePieces.push(p);}
const mid=(passage.doorX+passage.thresholdX)/2,length=passage.thresholdX-passage.doorX;
vestibule(mid,-.13,passage.z,length,.26,4.4);
vestibule(mid,passage.height+.12,passage.z,length,.24,4.4);
for(const side of [-1,1]){
 vestibule(mid,passage.height/2,passage.z+side*2.2,length,passage.height,.25);
 vestibule(mid,.7,passage.z+side*2.055,length,1.3,.035,0x394333);
}
for(const x of [-100.8,-97,-93.2]){
 for(const side of [-1,1])vestibule(x,(passage.height-.2)/2,passage.z+side*1.93,.14,passage.height-.2,.12,0x424738);
 vestibule(x,passage.height-.2,passage.z,.14,.14,3.98,0x424738);
 vestibule(x+.6,passage.height-.08,passage.z,1.25,.035,.28,0x677b64);
}
// Weathered exterior service stack on an actual plinth.
b(-86,1,184,4.2,2,4.2,1);
for(let i=0;i<7;i++)b(-86,3+i*1.7,184,2.7-i*.12,2,2.7-i*.12,1);
// The former document desk has been removed; the delivery canopy remains.
for(const x of [-151,-139]){b(x,1.65,229,.25,3.3,.25,2);rail(x,224,x,229,3.25,.2,.25,2);}
b(-145,3.5,226.5,12.6,.3,5.6);

// Shared equipment recipe makes the deliberate repeated rooms exactly alike.
// v108: part tags let the factory look (keller-look.js) put the Iskra 226 photographs on them.
function workstation(out,x,z,variant=0){
 const put=(...args)=>box(out,...args),cream=0xa4a18a,dark=0x262f2c;
 put(x,.94,z,1.9,.12,.92,0,0x888b74,true,{part:'desk'});
 for(const dx of [-.8,.8])for(const dz of [-.33,.33])put(x+dx,.48,z+dz,.09,.86,.09,2);
 put(x,1.10,z-.1,.72,.18,.55,0,cream,true,{part:'stand'});
 put(x,1.47,z-.19,.84,.64,.6,0,cream,true,{part:'monitor'});
 put(x,1.49,z+.118,.64,.43,.022,0,dark,false,{part:'bezel'});
 put(x,1.46,z+.133,.54,.31,.012,0,variant?0x5f8064:0x76938b,false,{part:'screen'});
 put(x,1.016,z+.30,.68,.035,.22,0,0xbbb79d,false,{part:'keyboard'});
 for(let i=0;i<5;i++)put(x-.24+i*.12,1.04,z+.30,.035,.012,.12,0,0x505749,false,{part:'keys'});
 put(x+.63,1.01,z,.32,.025,.49,0,0x3a6243,false,{part:'pad'});
 for(let i=0;i<3;i++)put(x+.63,1.04,z-.15+i*.15,.17,.03,.075,0,0x232a27,false,{part:'pad'});
}
for(const x of [-168,-164,-160,-156])for(const z of [212,216]){
 if((x===-168&&z===216)||(x===-160&&z===212))continue;
 workstation(pieces,x,z);
}
for(const x of [-132,-127,-122,-117,-112,-107])for(const z of [204,213])workstation(pieces,x,z,1);
// Equipment racks: boards and chips, not anonymous concrete blocks.
for(const x of [-171,-167,-163,-132,-126,-120,-114]){
 const z=x<-150?183:182;
 b(x,1.32,z,1.65,2.4,.65,0,0x636c61,true,{part:'rack',older:x<-150});
 for(let i=0;i<5;i++){
  b(x,.44+i*.4,z+.342,1.35,.26,.028,0,0x3d6149,false,{part:'board'});
  for(let j=0;j<4;j++)b(x-.48+j*.32,.44+i*.4,z+.37,.18,.16,.03,0,0x272f2a,false,{part:'chip'});
 }
}
function corridorModule(out,z){
 for(const x of [-148.5,-141.5])box(out,x,1.85,z,.26,3.46,.32,2);
 box(out,-145,3.57,z,7.26,.18,.32,2);
 workstation(out,-147.25,z-3,1);
 // The same rust patch and green lower wall panel recur in every module.
 box(out,-141.216,1.18,z-3,.02,2.05,3.3,0,0x536758,false);
 box(out,-148.784,1.38,z-6,.02,1.1,1.7,2,null,false);
 box(out,-145,4.048,z-3,1.5,.045,.24,0,0xb9c5a2,false);
}
for(const z of [201,191,181])corridorModule(pieces,z);
// v108: railing round the cellar stair opening (solid: it also keeps walkers out of the hole).
for(const s of [-1,1]){
 for(let z=190.2;z<=195.01;z+=1.2)b(-124+s*1.3,.64,z,.06,1.05,.06,2);
 b(-124+s*1.3,1.17,192.5,.08,.06,5,2);b(-124+s*1.3,.64,192.5,.04,.04,5,2,null,false);
}
b(-124,1.17,190,2.68,.06,.08,2);b(-124,.64,190,2.6,.04,.04,2,null,false);for(const x of [-124.6,-123.4])b(x,.64,190,.06,1.05,.06,2);
// Rooted saplings in roof openings, shrubs on supported roof slabs, ferns in cracks.
for(const [id,x,z,h,support]of [
 ['betula-pendula',-163,191,6.1,'courtyard'],['sorbus-aucuparia',-156,185,4.4,'courtyard'],
 ['betula-pendula',-94,191,6.8,'courtyard'],['salix-caprea',-100,185,4.5,'courtyard'],
 ['sorbus-aucuparia',-132,218,3.4,'roof'],['betula-pendula',-166,213,3.6,'roof'],
 ['dryopteris-carthusiana',-142.3,197,.9,'floor'],['dryopteris-carthusiana',-142.3,187,.9,'floor'],
 ['dryopteris-carthusiana',-150.7,219,1.1,'floor'],['dryopteris-carthusiana',-139,218,1.3,'floor']])
 plants.push({id,x,z,scale:h,y:base+(support==='roof'?8.75:.12),support:'factory-'+support});
for(let i=0;i<100;i++){
 const x=range(-174,-82),z=range(179,223),roof=i<35;
 if(roof&&((x<-150&&z<199)||(x>-105&&z<199)||(Math.abs(x+145)<5)))continue;
 if(!roof&&!plantArea(x,z))continue;
 plants.push({id:i%3?'dryopteris-carthusiana':'calamagrostis-epigejos',x,z,scale:range(.9,1.65),y:base+(roof?8.75:.12),support:roof?'factory-roof':'factory-floor'});
}
// Continuous climbing foliage follows facades, never hangs unsupported in air.
function climb(x,z,yaw,maxH){
 const width=range(.85,1.55),height=range(2.5,maxH),lean=range(-.4,.4);
 for(let y=.45;y<height;y+=.67){
  const along=Math.sin(y*1.9+x)*.27+lean*y*.11;
  vines.push({x:x+Math.cos(yaw)*along,y:base+y,z:z-Math.sin(yaw)*along,yaw,width:width*range(.8,1.2),height:1.6});
 }
}
for(let x=-174;x<-82;x+=1.45){
 if(Math.abs(x+145)>4.8)climb(x,224.29,0,9.9);
 if(random()>.22)climb(x,177.7,Math.PI,9.3);
}
for(let z=179;z<224;z+=1.5){climb(-175.29,z,-Math.PI/2,9.7);if(random()>.2)climb(-80.71,z,Math.PI/2,9.4);}
for(const x of [-150,-128,-105])for(const z of [200,224])climb(x,z+.34,0,8.6);
function contains(x,z){return x>bounds.x0&&x<bounds.x1&&z>bounds.z0&&z<bounds.z1;}
// v111: ceiling slabs of the hall (attic floor) and the plants that stay under the new roof.
if(MH){pieces.push(...MH.slabPieces);const kept=MH.plants(plants);plants.length=0;plants.push(...kept);}
function aisle(x,z){return (Math.abs(x+145)<3.4&&z>178&&z<240)||(x>-173&&x<-83&&Math.abs(z-209.5)<1.4);}
function plantArea(x,z){
 if(aisle(x,z)||MH?.excludes(x,z))return false;
 if(!contains(x,z))return true;
 return (x<-151&&z<198)||(x>-104&&z<198)||(z>220&&Math.abs(x+145)>6);
}
function createTraversal(){return window.NovaBackrooms.createTraversal();}

function pieceGeometry(THREE,p){
 const counts=[p.sx,p.sy,p.sz].map(v=>Math.max(1,Math.ceil(v/2.5)));
 const g=new THREE.BoxGeometry(p.sx,p.sy,p.sz,...(p.surface?[1,1,1]:counts)).toNonIndexed();
 if(p.surface)return g;
 const uv=g.attributes.uv;
 // Repeat the atlas cell per panel, rather than stretching a single photograph
 // over a ninety-metre floor or corridor. Separate triangle UVs avoid atlas bleed.
 for(const group of g.groups){
  const axis=Math.floor(group.materialIndex/2),nu=counts[axis===0?2:0],nv=counts[axis===1?2:1];
  for(let i=group.start;i<group.start+group.count;i+=3){
   const u0=Math.floor((uv.getX(i)+uv.getX(i+1)+uv.getX(i+2))*nu/3+1e-5),v0=Math.floor((uv.getY(i)+uv.getY(i+1)+uv.getY(i+2))*nv/3+1e-5);
   for(let j=i;j<i+3;j++)uv.setXY(j,((p.cell%2)+.03+(uv.getX(j)*nu-u0)*.94)/2,((1-Math.floor(p.cell/2))+.03+(uv.getY(j)*nv-v0)*.94)/2);
  }
 }
 return g;
}

// v108: plants inside the ruin pad that the factory look (keller-look.js) draws itself; the
// game's flora renderer leaves them out (trees keep their trunk collision in the population).
const pad=T.ruins[0];
function drawsFlora(p){return p.x>pad.x0&&p.x<pad.x1&&p.z>pad.z0&&p.z<pad.z1&&((!p.support&&!String(p.type||'').startsWith('tree_'))||p.support==='ruin-ground'||p.support==='masonry'||String(p.support||'').startsWith('factory'));}
const nearStair=(x,z)=>(Math.abs(x-stair.x)<2.8&&z>stair.z0-1.6&&z<stair.z1+1.6)||!!MH?.nearStair(x,z);
// Collision of the factory solids at a given floor height (vegetation placement only).
const solidGrid=new Map(),SG=4;
for(const p of pieces){if(!p.solid)continue;const s={x0:p.x-p.sx/2,x1:p.x+p.sx/2,y0:p.y-p.sy/2,y1:p.y+p.sy/2,z0:p.z-p.sz/2,z1:p.z+p.sz/2};
 for(let ix=Math.floor(s.x0/SG);ix<=Math.floor(s.x1/SG);ix++)for(let iz=Math.floor(s.z0/SG);iz<=Math.floor(s.z1/SG);iz++){const k=ix+','+iz;if(!solidGrid.has(k))solidGrid.set(k,[]);solidGrid.get(k).push(s);}}
function solidAt(x,z,y,r){
 for(let ix=Math.floor((x-r)/SG);ix<=Math.floor((x+r)/SG);ix++)for(let iz=Math.floor((z-r)/SG);iz<=Math.floor((z+r)/SG);iz++){
  const l=solidGrid.get(ix+','+iz);if(!l)continue;for(const s of l)if(s.y1>y+.3&&s.y0<y+1.75&&x>s.x0-r&&x<s.x1+r&&z>s.z0-r&&z<s.z1+r)return true;}
 return false;
}
function createVisuals(THREE,scene,textures,floraModels,travel,options={}){
 // v108: the factory look of the Keller test station replaces the old atlas boxes and ivy:
 // photo concrete in world space, Iskra 226 workstations, rack panels, denser vegetation.
 const group=new THREE.Group();group.name='Computerfabrik · Fotobeton und Bewuchs';scene.add(group);
 const look=window.NovaKellerLook.create(THREE,{texture:options.texture,textures});
 // v111: machine hall and attic (models, ivy, weathering). The game's loading screen waits for it.
 const hall=MH&&options.binary?window.NovaMaschinenhalle.prepare(THREE,{texture:options.texture,binary:options.binary,textures,look,scene,renderer:options.renderer,camera:options.camera,loading:options.loading}):null;
 look.buildFactory(group,pieces,{floorY:floor});
 if(hall)hall.patchFactoryMaterials(look.materials);
 const growth={plants:plants.filter(p=>!(Math.abs(p.x-stair.x)<2.4&&p.z>stair.z0-1.4&&p.z<stair.z1+1.4)),vines,ruinPad:{x0:pad.x0,x1:pad.x1,z0:pad.z0,z1:pad.z1},
  plantArea:(x,z)=>plantArea(x,z)&&!nearStair(x,z),aisle,inside:contains,nearStair,pieces,bounds,
  floorY:(x,z)=>contains(x,z)?floor:T.height(x,z),blocked:solidAt,runnerSeeds:MH?MH.runnerSeeds:[]};
 const flora=look.buildFlora(group,growth,{windTime:options.windTime,floorY:floor});
 // Trunks of the extra young trees (the game's own factory trees collide through the population).
 const trunks=flora.trunks.filter(t=>!t.game);
 if(window.NovaLandmarks){const L=window.NovaLandmarks,before=L.blocked;
  L.blocked=(x,z,r=.3)=>{if(x>pad.x0-1&&x<pad.x1+1&&z>pad.z0-1&&z<pad.z1+1)for(const t of trunks)if(Math.hypot(x-t.x,z-t.z)<t.r+r)return true;return before(x,z,r);};}
 look.patchGround(scene.getObjectByName('Moss terrain')?.material,{bounds,hole:{x0:stair.x-stair.walk,x1:stair.x+stair.walk,z0:stair.z0,z1:stair.z1}});
 const ambient=scene.children.find(o=>o.isHemisphereLight);
 // Local geometry corruption, kept separate from the actual wall collision.
 const faults=new THREE.Group();faults.name='Factory local geometry faults';scene.add(faults);
 const ghostMat=new THREE.MeshLambertMaterial({color:0x7f9280}),lampMat=new THREE.MeshBasicMaterial({color:0xa7b99a}),wrongMats=[
  new THREE.MeshLambertMaterial({map:textures.bark,color:0x929b7c}),
  new THREE.MeshLambertMaterial({map:textures.rust,color:0x787e68}),
  new THREE.MeshLambertMaterial({map:textures.floor,color:0xa9b695})
 ];
 function mesh(parent,x,y,z,w,h,d,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,base+y,z);parent.add(m);return m;}
 const ghosts=[],patches=[],lights=[];
 for(const z of [219,211,201,191,181]){
  const g=new THREE.Group();faults.add(g);
  for(const x of [-148.5,-141.5])mesh(g,x,1.85,z,.20,3.46,.22,ghostMat);
  mesh(g,-145,3.57,z,7.2,.14,.22,ghostMat);ghosts.push(g);
  const lamp=mesh(faults,-145,z>205?3.24:4.015,z,1.35,.035,.21,lampMat);lights.push(lamp);
 }
 for(const z of [198,194,188,184]){
  const m=mesh(faults,-141.205,1.8,z,.028,1.9,1.7,wrongMats[0]);patches.push(m);
 }
 const terminalMat=new THREE.MeshBasicMaterial({color:0x9bc9a0});
 for(const z of [198,188,178])mesh(faults,-147.25,1.48,z+.15,.43,.025,.012,terminalMat);
 // v113: the loading screen of the backrooms also draws the outside view of the window rooms once in
 // four directions (same world spot, same light state, same target): those world programs used to be
 // compiled the first time a window room came into view (about a second).
 let mazeRef=null;const warmEye=new THREE.PerspectiveCamera(70,1.6,.1,900);
 function warmOutside(renderer){if(!mazeRef||!renderer)return;const a={x:-65,z:270,y:T.height(-65,270)+1.93},previous=renderer.getRenderTarget();
  try{renderer.setRenderTarget(mazeRef.outsideTarget);for(let k=0;k<4;k++){warmEye.position.set(a.x,a.y,a.z);warmEye.rotation.set(0,k*Math.PI/2,0,'YXZ');warmEye.updateMatrixWorld(true);renderer.render(scene,warmEye);}}
  catch(e){console.warn('outside warm-up',e);}finally{renderer.setRenderTarget(previous);}}
 const maze=window.NovaBackrooms.createVisuals(THREE,textures,travel,floraModels,{prepareMaterials:options.prepareMaterials,warmOutside}),beyond=maze.scene;mazeRef=maze;
 const target=new THREE.WebGLRenderTarget(512,320,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true});target.texture.encoding=THREE.sRGBEncoding;
 scene.add(maze.vestibule.clone(true));
 const portal=new THREE.Mesh(new THREE.PlaneGeometry(passage.width,passage.height),maze.portalMaterial(target.texture));portal.position.set(passage.thresholdX-.002,floor+passage.height/2,passage.z);portal.rotation.y=-Math.PI/2;portal.visible=false;scene.add(portal);
 const outsideCamera=new THREE.PerspectiveCamera();
 let time=0,lastWidth=512,lastHeight=320;
 const drawSize=new THREE.Vector2();
 function update(renderer,camera,state,dt,playing){
  if(playing)time+=dt;
  // Daylight level from the game's sky light (day .82, night about .016): the added daylight
  // term and the plant glow go dark at night.
  if(ambient)look.setDay((ambient.intensity-.016)/(.82-.016));flora.update(playing?dt:0);hall?.update(dt,camera);
  const strength=state.strength,active=state.inside;
  maze.update(camera,dt,playing,renderer);faults.visible=active&&!travel.active;portal.visible=active&&!travel.active&&camera.position.x<passage.thresholdX+.05;
  // Brief, asynchronous faults on individual objects; no full-screen flash.
  const pulse=(i)=>{const t=time+i*1.37,cycle=4.9+i*.43;return t%cycle<.12+strength*.09;};
  for(let i=0;i<ghosts.length;i++){
   const g=ghosts[i],local=strength*(.3+i*.22);
   g.visible=active&&local>.08&&(i<2||local>.45||pulse(i));
   g.position.set(.05+local*(pulse(i)?.38:.12),pulse(i)?.07:0,-.08-local*.28);
  }
  for(let i=0;i<patches.length;i++){
   const p=patches[i];p.visible=state.core&&strength>.38&&(strength>.8||pulse(i+2));
   p.material=wrongMats[(Math.floor(time*.7)+i)%wrongMats.length];
   p.scale.z=pulse(i)?1.38:1;
  }
  for(let i=0;i<lights.length;i++)lights[i].visible=!(strength>.2&&pulse(i+6));
  terminalMat.color.setHex(strength>.6&&pulse(3)?0x263929:0x9bc9a0);
  const size=renderer.getDrawingBufferSize(drawSize),near=Math.abs(camera.position.x-passage.thresholdX)<12&&Math.abs(camera.position.z-passage.z)<7;
  const w=near?size.x:Math.min(768,size.x),h=Math.max(128,Math.round(w*size.y/size.x));
  if(w!==lastWidth||h!==lastHeight){target.setSize(w,h);maze.returnTarget.setSize(w,h);lastWidth=w;lastHeight=h;}
  const previous=renderer.getRenderTarget(),returnVisible=maze.returnPortal.visible;
  if(travel.active&&maze.currentWindow){
   const w=maze.currentWindow;outsideCamera.copy(camera);outsideCamera.position.add(new THREE.Vector3(w.anchor.x-w.position.x,w.anchor.y-w.position.y-travel.rise,w.anchor.z-w.position.z));outsideCamera.updateMatrixWorld(true);
   maze.outsideTarget.setSize(Math.min(768,size.x),Math.max(128,Math.round(Math.min(768,size.x)*size.y/size.x)));
   portal.visible=false;renderer.setRenderTarget(maze.outsideTarget);renderer.render(scene,outsideCamera);
  }
  // The return view is needed only inside the root, and refreshes before its first frame.
  if(travel.active&&travel.level===0&&travel.current.depth===0){portal.visible=false;renderer.setRenderTarget(maze.returnTarget);renderer.render(scene,camera);portal.visible=active&&!travel.active&&camera.position.x<passage.thresholdX+.05;}
  if(portal.visible){maze.returnPortal.visible=true;renderer.setRenderTarget(target);renderer.render(beyond,camera);maze.returnPortal.visible=returnVisible;}
  renderer.setRenderTarget(previous);
 }
 return{update,group,faults,portal,beyond,target,maze,look,flora,hall,get time(){return time;}};
}
window.NovaFactory={passage,vestibulePieces,bounds,base,floor,pieces,plants,vines,contains,aisle,plantArea,createTraversal,pieceGeometry,createVisuals,stair,stairHole,drawsFlora,hall:MH,
 hallGround:(x,z,y)=>MH?MH.groundAt(x,z,y):null,hallBlocked:(x,z,y,r)=>MH?MH.blocked(x,z,y,r):false,hallUpper:(x,z,y)=>!!MH?.upper(x,z,y)};
})();
