/* v119: the bunker under the radio tower's building (landmarks.js towerRoom), at the user's request:
   "im Funkturm gebäude eine lange verwitterte treppe in einen keller/bunker wo du den game of life
   raum anschließt". In the west half of the small concrete building a stair opening leads 105 steps
   (seven flights, 18.9 m) down a weathered concrete tunnel: chipped treads, a rusted handrail that has
   come off in places, dead wall lamps and two dim ones, rubble and a puddle at the foot. A short
   corridor ends at a Soviet steel door (photo textures, assets/bunker/), and behind it lies the algae
   room with Rendell's Turing machine computing in Conway's Game of Life (algenraum.js, from the
   Algenraum test station v3).
   The door is locked. Its key lies on top of the lighthouse (game.js, coast.js platform). With the key
   E opens the door; without it E shows a faint "verschlossen" (game.js).

   Like the cellar under the factory (keller-world.js) the bunker is a sub-world with its own scene,
   and the stair is seamless: each scene draws the other one through the opening (same composite
   technique, see there). The building's floor slab has a real hole (landmarks.js) and the terrain is
   cut out under it (patchTerrain). The player keeps game coordinates (x, z, walkY) throughout.
   Local frame: origin at the north edge of the opening on the building floor, x east, z south; the
   stair descends towards -z (north, under the back wall and away from the building).
   API: NovaFunkBunker.create({THREE,renderer,world,texture,textures,room,ground,audio,volume}) -> bunker. */
(function(root){
'use strict';
const RISE=.18,RUN=.29,FLIGHT=15,LANDING=1.3,STEPS=105;
const R=.3,EYE=1.68,FLOOR=-STEPS*RISE;
const CW=1.25,CORR=7,CORR_H=2.75;                       // corridor half-width, length, height
// The opening (landmarks.js towerRoom.stairHole): 1.8 m wide, 3.9 m long.
const TOP_Z=3.9,WALK=.9,BODY=1.2;
const SEGS=[];{let z=TOP_Z;for(let i=1;i<=STEPS;i++){SEGS.push({z0:z,z1:z-RUN,y:-i*RISE,i});z-=RUN;if(i%FLIGHT===0&&i<STEPS){SEGS.push({z0:z,z1:z-LANDING,y:-i*RISE,landing:true,i});z-=LANDING;}}}
const FOOT_Z=SEGS.at(-1).z1,DOOR_Z=FOOT_Z-CORR;
function stairY(z){if(z>=TOP_Z)return 0;if(z<=FOOT_Z)return FLOOR;for(const s of SEGS)if(z<=s.z0&&z>=s.z1)return s.y;return FLOOR;}
const tunnelTop=y=>Math.min(-.25,y+2.6);
function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}

function create({THREE,renderer,world,texture,textures,room,ground,audio=()=>null,volume=()=>0}){
 const H0=room.stairHole||{x0:room.x-3.3,x1:room.x-1.5,z0:room.z-2.25},OX=(H0.x0+H0.x1)/2,OZ=H0.z0,OY=room.floorY;
 const toLocal=(x,z)=>({x:x-OX,z:z-OZ});
 const rand=rng(19620815),range=(a,b)=>a+(b-a)*rand();
 const look=root.NovaKellerLook.create(THREE,{texture,textures}),mat4=look.mat4;
 const scene=new THREE.Scene();scene.name='Funkturm · Bunker';
 const FOG_DOWN=new THREE.Color(0x0b0c0b),fogColor=new THREE.Color(0x0b0c0b);
 scene.fog=new THREE.FogExp2(0x0b0c0b,.03);scene.background=fogColor;
 const hemi=new THREE.HemisphereLight(0x8e958c,0x2a2620,.22);scene.add(hemi);
 const rootGroup=new THREE.Group();rootGroup.position.set(OX,OY,OZ);scene.add(rootGroup);
 const stairGroup=new THREE.Group(),hallGroup=new THREE.Group();stairGroup.name='Bunker · Treppe';hallGroup.name='Bunker · Gang und Algenraum';rootGroup.add(stairGroup,hallGroup);
 const parts=new look.Parts(),corrParts=new look.Parts(),corrEnd=new look.Parts();

 // ---------- Stair and tunnel ----------
 // Treads: some nosings are broken off (a lower, set-back chunk over part of the width).
 {const S=parts;let prevTop=null;
  for(const s of SEGS){
   const top=s.z1>=0?0:tunnelTop(s.y);
   if(!s.landing&&rand()<.38){const cut=range(-WALK+.1,WALK-.35),w=range(.18,.55),drop=range(.03,.09),back=range(.05,.13);
    S.box('stair',-WALK,s.y-.6,s.z1,WALK,s.y-drop,s.z0);
    S.box('stair',-WALK,s.y-drop,s.z1+back,cut,s.y,s.z0);S.box('stair',Math.min(WALK,cut+w),s.y-drop,s.z1+back,WALK,s.y,s.z0);
    if(cut>-WALK)S.box('stair',-WALK,s.y-drop,s.z1,cut,s.y,s.z1+back);if(cut+w<WALK)S.box('stair',cut+w,s.y-drop,s.z1,WALK,s.y,s.z1+back);}
   else S.box('stair',-WALK,s.y-.6,s.z1,WALK,s.y,s.z0);
   for(const k of [-1,1])S.quad('wall',[k*WALK,s.y-.6,s.z0],[k*WALK,s.y-.6,s.z1],[k*WALK,top,s.z1],[k*WALK,top,s.z0]);
   if(s.z1<0)S.quad('wall',[-WALK,top,s.z0],[WALK,top,s.z0],[WALK,top,s.z1],[-WALK,top,s.z1]);
   if(prevTop!==null&&prevTop!==top)S.quad('wall',[-WALK,prevTop,s.z0],[WALK,prevTop,s.z0],[WALK,top,s.z0],[-WALK,top,s.z0]);
   prevTop=top;
  }
  // Under the building floor, round the opening: the slab edge seen from below (no shared planes).
  S.box('wall',-BODY,-.25,TOP_Z-.02,BODY,-.03,TOP_Z+.3);
  // The foot: the tunnel opens into the corridor (its end wall above the tunnel mouth).
  const yF=FLOOR,mouth=tunnelTop(yF);
  S.box('wall',-CW,mouth,FOOT_Z-.3,CW,yF+CORR_H+.3,FOOT_Z);
  // Loose rubble and chips on the treads, more towards the foot.
  for(let i=0;i<150;i++){const s=SEGS[Math.floor(Math.pow(rand(),.7)*SEGS.length)],x=range(-WALK+.08,WALK-.08),z=range(s.z1+.03,s.z0-.03),k=range(.04,.16);
   S.boxRot('rubble',x,s.y+k*.25,z,k*range(.8,1.7),k*range(.35,.7),k,range(0,6.3),range(-.3,.3),range(-.3,.3));}}

 // ---------- Corridor to the door ----------
 {const P=corrParts,y0=FLOOR,y1=FLOOR+CORR_H;
  P.quad('floor',[-CW,y0,FOOT_Z],[CW,y0,FOOT_Z],[CW,y0,DOOR_Z],[-CW,y0,DOOR_Z]);
  P.quad('wall',[-CW,y1,DOOR_Z],[CW,y1,DOOR_Z],[CW,y1,FOOT_Z],[-CW,y1,FOOT_Z]);
  for(const k of [-1,1])P.quad('wall',[k*CW,y0,FOOT_Z],[k*CW,y0,DOOR_Z],[k*CW,y1,DOOR_Z],[k*CW,y1,FOOT_Z]);
  // The tunnel walls step out to the corridor's width at the foot.
  for(const k of [-1,1])P.quad('wall',[k*WALK,y0,FOOT_Z],[k*CW,y0,FOOT_Z],[k*CW,y1,FOOT_Z],[k*WALK,y1,FOOT_Z]);
  P.quad('wall',[-WALK,tunnelTop(y0),FOOT_Z],[WALK,tunnelTop(y0),FOOT_Z],[WALK,y1,FOOT_Z],[-WALK,y1,FOOT_Z]);
  for(let i=0;i<40;i++){const x=range(-CW+.1,CW-.1),z=range(DOOR_Z+.6,FOOT_Z-.1),k=range(.05,.22);P.boxRot('rubble',x,y0+k*.2,z,k*range(.8,1.6),k*range(.3,.6),k,range(0,6.3),range(-.25,.25),range(-.25,.25));}}

 // ---------- Materials (photo concrete of the cellar, own lamps) ----------
 const base={c:'f-wall',cAmt:.45,sC:2.3,f:'f-floor',f2:'spalled',fS:4.6,sat:.72,lamps:true,floorY:OY+FLOOR,damp:1.2,rust:.55};
 const mats={stair:look.concrete({...base,bias:.06,tint:0xd9d6cc}),wall:look.concrete({...base,tint:0xcfcfc6}),floor:look.concrete({...base,bias:.04,tint:0xc9c6bb}),rubble:look.concrete({...base,tint:0xbfbcb2})};
 parts.finish(stairGroup,mats,()=>null);corrParts.finish(hallGroup,mats,()=>null);

 // ---------- Handrail (rusted pipe on brackets; one length has come off and lies on the treads) ----------
 const rustMat=new THREE.MeshLambertMaterial({map:textures.rust,color:0x9a8f82});
 {const rx=-WALK+.07,h=.9,pipe=new THREE.CylinderGeometry(.024,.024,1,7);pipe.rotateX(Math.PI/2);
  const flights=[];let cur=[];for(const s of SEGS){if(s.landing){if(cur.length)flights.push(cur);cur=[];}else cur.push(s);}if(cur.length)flights.push(cur);
  flights.forEach((f,i)=>{const a=f[0],b=f.at(-1),za=a.z0-.1,zb=b.z1+.1,ya=a.y+h,yb=b.y+h,len=Math.hypot(za-zb,ya-yb);
   const g=new THREE.Mesh(pipe,rustMat);
   if(i===3){g.scale.set(1,1,len*.55);g.position.set(rx+.32,b.y+.3,zb+len*.2);g.rotation.set(-.28,.42,0);} // fallen piece
   else{g.scale.set(1,1,len);g.position.set(rx,(ya+yb)/2,(za+zb)/2);g.rotation.x=Math.atan2(ya-yb,za-zb);}
   stairGroup.add(g);
   for(let k=0;k<=3;k++){const s=f[Math.round(k/3*(f.length-1))];if(i===3&&k>0)continue;const br=new THREE.Mesh(new THREE.BoxGeometry(.06,.03,.03),rustMat);br.position.set(rx-.04,s.y+h-.02,(s.z0+s.z1)/2);stairGroup.add(br);}});}

 // ---------- Wall lamps: caged bulbs, all dead but two, and one over the door ----------
 const LAMP_U=look.LAMP_U,LAMPS=[],deadGlass=new THREE.MeshLambertMaterial({color:0x2b2c26}),bulbMat=new THREE.MeshBasicMaterial({color:0xffe0a6,fog:false}),cageMat=new THREE.MeshLambertMaterial({map:textures.rust,color:0x6f6a60});
 function wallLamp(x,y,z,lit,side=1){
  const g=new THREE.Group();g.position.set(x,y,z);
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.03,.16,.16),cageMat);plate.position.x=-side*.015;g.add(plate);
  const glass=new THREE.Mesh(new THREE.SphereGeometry(.06,10,8),lit?bulbMat:deadGlass);glass.position.x=-side*.1;g.add(glass);
  for(let i=0;i<4;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(.085,.006,4,10,Math.PI),cageMat);r.rotation.set(0,i*Math.PI/4+Math.PI/2,0);r.position.x=-side*.04;g.add(r);}
  hallGroup.add(g);if(lit)LAMPS.push({x:x-side*.1,y,z,intensity:lit,dist:8});return g;
 }
 // The first light is the daylight falling in through the opening (darker at night).
 LAMPS.push({x:0,y:-1.2,z:TOP_Z*.6,intensity:.7,dist:10,day:true});
 {const landings=SEGS.filter(s=>s.landing);
  landings.forEach((s,i)=>wallLamp(WALK-.01,s.y+1.9,(s.z0+s.z1)/2,i===1||i===4?.55:0,1));}
 wallLamp(CW-.01,FLOOR+2.2,DOOR_Z+1.2,.9,1);
 function syncLamps(){LAMPS.slice(0,8).forEach((L,i)=>{LAMP_U.lampP.value[i].set(L.x+OX,L.y+OY,L.z+OZ,L.intensity*(L.day?.25+.75*look.DAY.value:1));LAMP_U.lampR.value[i]=L.dist;});}
 syncLamps();

 // ---------- The puddle at the foot ----------
 {const m=new THREE.MeshPhongMaterial({color:0x14170f,specular:0x5a5c50,shininess:70,transparent:true,opacity:.82,depthWrite:false});
  const p=new THREE.Mesh(new THREE.CircleGeometry(1,24),m);p.rotation.x=-Math.PI/2;p.scale.set(1.05,.62,1);p.position.set(.25,FLOOR+.006,FOOT_Z-1.6);hallGroup.add(p);}

 // ---------- The door ----------
 // The right leaf of a Soviet blast door at Adomynė, Lithuania (photo Darius Smalskys, CC BY-SA 3.0,
 // rectified, assets/bunker/door-leaf.jpg, BUNKER_CREDITS.txt): flaking blue-grey paint, rust, yellow
 // growth, the chain and padlock at its edge. Hinged on the east side as in the photograph, it opens
 // into the corridor. It sits in an angle-steel frame in a concrete end wall that narrows the algae
 // room's 1.8 m doorway to the leaf. Beside it an enamel plate from Patarei, Tallinn (photo Ivo
 // Kruusamägi, CC BY-SA 4.0).
 const DOOR={w:1.3,h:2.6,t:.08},FACE=DOOR_Z+.12;
 const door={pivot:new THREE.Group(),open:0,target:0,opened:false};
 {const front=texture('bunker/door-leaf.jpg',true),edge=new THREE.MeshLambertMaterial({map:textures.rust,color:0x55534c});
  const leafFront=new THREE.MeshLambertMaterial({map:front}),leafBack=new THREE.MeshLambertMaterial({map:front,color:0x9c988e});
  const leaf=new THREE.Mesh(new THREE.BoxGeometry(DOOR.w-.04,DOOR.h-.03,DOOR.t),[edge,edge,edge,edge,leafFront,leafBack]);
  leaf.position.set(-(DOOR.w-.04)/2,DOOR.h/2-.01,0);door.pivot.add(leaf);
  // Keyhole plate on the lock side, by the chain of the photograph.
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.06,.13,.012),edge);plate.position.set(-(DOOR.w-.16),1.02,DOOR.t/2+.006);door.pivot.add(plate);
  door.pivot.position.set(DOOR.w/2-.02,FLOOR,FACE+DOOR.t/2+.01);hallGroup.add(door.pivot);
  // Frame: an angle-steel surround set into the end wall.
  const frame=(x0,y0,x1,y1)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,y1-y0,.05),edge);m.position.set((x0+x1)/2,FLOOR+(y0+y1)/2,FACE+.025);hallGroup.add(m);};
  frame(-DOOR.w/2-.07,0,-DOOR.w/2,DOOR.h+.07);frame(DOOR.w/2,0,DOOR.w/2+.07,DOOR.h+.07);frame(-DOOR.w/2-.07,DOOR.h,DOOR.w/2+.07,DOOR.h+.07);
  // The enamel plate "КУРЕНИЕ ЗАПРЕЩЕНО! / SUITSETAMINE KEELATUD!" left of the door.
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(.36,.24),new THREE.MeshLambertMaterial({map:texture('bunker/sign-kurenie.jpg',true)}));sign.position.set(-DOOR.w/2-.36,FLOOR+1.58,FACE+.006);hallGroup.add(sign);}
 // The end wall (the algae room's entrance wall lies behind it, its doorway narrowed to the leaf).
 {const P=corrEnd,y0=FLOOR,dw=DOOR.w/2,DW=(root.NovaAlgenraum?.dims?.DOOR_W??1.8)/2+.06,WT=(root.NovaAlgenraum?.dims?.WALL??.4)+.02;
  P.box('wall',-CW,y0,DOOR_Z,-dw,y0+CORR_H,FACE);P.box('wall',dw,y0,DOOR_Z,CW,y0+CORR_H,FACE);P.box('wall',-dw,y0+DOOR.h,DOOR_Z,dw,y0+CORR_H,FACE);
  P.box('wall',-DW,y0,DOOR_Z-WT,-dw,y0+DOOR.h+.06,DOOR_Z);P.box('wall',dw,y0,DOOR_Z-WT,DW,y0+DOOR.h+.06,DOOR_Z);
  P.finish(hallGroup,mats,()=>null);}
 const doorCentre=new THREE.Vector3(0,FLOOR+1.3,FACE+.1);

 // ---------- The algae room (algenraum.js) behind the door ----------
 const AD=root.NovaAlgenraum?.dims||{Z1:11,WALL:.4,EYE:1.62},HALL_Z1=AD.Z1+AD.WALL; // the entrance wall's outer face lies at DOOR_Z
 const hallRoot=new THREE.Group();hallRoot.name='Algenraum';hallRoot.position.set(0,FLOOR,DOOR_Z-HALL_Z1);hallGroup.add(hallRoot);
 let algae=null;
 try{if(root.NovaAlgenraum)algae=root.NovaAlgenraum.create({THREE,renderer,parent:hallRoot,audio,volume});}catch(e){console.warn('Algenraum nicht gebaut',e);algae=null;}
 let isReady=!algae;const ready=(algae?.ready||Promise.resolve()).catch(e=>console.warn('Algenraum: Bilder',e)).then(()=>{isReady=true;});
 const toHall=(x,z)=>({x,z:z-(DOOR_Z-HALL_Z1)});
 const HALL_FOG=algae?.fog||{color:0x050605,density:.034};

 // ---------- Composite of the two worlds through the opening (as keller-world.js) ----------
 const HOLE=[[-WALK,0],[WALK,0],[WALK,TOP_Z],[-WALK,TOP_Z]];
 const plugMat=new THREE.MeshBasicMaterial({color:0x9ca9a5,fog:false,depthWrite:false,side:THREE.DoubleSide});plugMat.userData.novaNoPattern=true;
 const plug=new THREE.Mesh(new THREE.PlaneGeometry(WALK*2,TOP_Z),plugMat);plug.rotation.x=-Math.PI/2;plug.position.set(0,0,TOP_Z/2);plug.renderOrder=-2;stairGroup.add(plug);
 const corner=new THREE.Vector3(),fbSize=new THREE.Vector2(),scissor=new THREE.Vector4();
 function openingRect(cam,w,h){
  let x0=1,y0=1,x1=-1,y1=-1,behind=0;
  for(const [x,z]of HOLE){corner.set(x+OX,OY,z+OZ).applyMatrix4(cam.matrixWorldInverse);if(corner.z>-cam.near){behind++;continue;}
   corner.applyMatrix4(cam.projectionMatrix);x0=Math.min(x0,corner.x);x1=Math.max(x1,corner.x);y0=Math.min(y0,corner.y);y1=Math.max(y1,corner.y);}
  if(behind===HOLE.length)return null;if(behind)return [0,0,w,h];
  x0=Math.max(-1,x0);y0=Math.max(-1,y0);x1=Math.min(1,x1);y1=Math.min(1,y1);if(x1<=x0||y1<=y0)return null;
  const px0=Math.max(0,Math.floor((x0*.5+.5)*w)-2),py0=Math.max(0,Math.floor((y0*.5+.5)*h)-2);
  return [px0,py0,Math.min(w,Math.ceil((x1*.5+.5)*w)+2)-px0,Math.min(h,Math.ceil((y1*.5+.5)*h)+2)-py0];
 }
 let nesting=false,composites=0;
 function composite(r,other,cam){
  const target=r.getRenderTarget(),w=target?target.width:r.getDrawingBufferSize(fbSize).x,h=target?target.height:fbSize.y;
  const rect=openingRect(cam,w,h);if(!rect)return;
  nesting=true;const bg=other.background,autoClear=r.autoClear,autoReset=r.info.autoReset;
  other.background=null;r.autoClear=false;r.info.autoReset=false;
  try{if(r.state?.scissor){r.state.scissor(scissor.set(...rect));r.state.setScissorTest(true);}r.render(other,cam);composites++;}
  finally{other.background=bg;r.autoClear=autoClear;r.info.autoReset=autoReset;r.setRenderTarget(target);nesting=false;}
 }
 function trigger(draw){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
  const m=new THREE.ShaderMaterial({vertexShader:'void main(){gl_Position=vec4(2.,2.,2.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}',depthTest:false,depthWrite:false,colorWrite:false});
  const t=new THREE.Mesh(g,m);t.frustumCulled=false;t.renderOrder=1e6;t.name='Bunker · Durchblick';t.onBeforeRender=draw;return t;
 }
 // From the building: the stair through the hole (only near it, camera above the floor).
 const worldTrigger=trigger((r,s,cam)=>{
  if(nesting||s!==world)return;const l=toLocal(cam.position.x,cam.position.z),ly=cam.position.y-OY,d=Math.hypot(l.x,l.z-TOP_Z/2);
  if(ly<=0||d>30)return;
  // The whole tunnel down to the door is drawn (without the corridor the world's sky showed at its foot).
  syncFog(cam);plug.visible=false;
  try{composite(r,scene,cam);}finally{plug.visible=true;}
 });
 world.add(worldTrigger);
 // From below: the building through the opening.
 const bunkerTrigger=trigger((r,s,cam)=>{
  if(nesting||s!==scene)return;const l=toLocal(cam.position.x,cam.position.z);
  if(cam.position.y-OY>0||Math.abs(l.x)>5||Math.hypot(l.x,l.z-TOP_Z/2,cam.position.y-OY)>18)return;
  composite(r,world,cam);
 });
 scene.add(bunkerTrigger);

 // ---------- The terrain under the opening is cut out (the building slab has its hole, landmarks.js) ----------
 function patchTerrain(material){
  if(!material||material.userData.bunkerHole)return false;material.userData.bunkerHole=true;
  const before=material.onBeforeCompile,U={bHole:{value:new THREE.Vector4(OX-WALK,OX+WALK,OZ,OZ+TOP_Z)}};
  material.onBeforeCompile=function(s,r){before?.call(this,s,r);Object.assign(s.uniforms,U);
   const hook='vec3 ground=mix(sand,forestColor,habitat.r);';
   if(!s.fragmentShader.includes(hook)){console.warn('Bunker: ground shader hook not found');return;}
   s.fragmentShader='uniform vec4 bHole;\n'+s.fragmentShader.replace(hook,hook+'\n if(novaWorld.x>bHole.x&&novaWorld.x<bHole.y&&novaWorld.z>bHole.z&&novaWorld.z<bHole.w)discard;');};
  const key=material.customProgramCacheKey?.bind(material);material.customProgramCacheKey=()=>(key?key():'')+'|bunkerHole';
  material.needsUpdate=true;return true;
 }
 patchTerrain(ground);

 // ---------- Collision and walking (game speeds: 3.7, running 7.5) ----------
 let active=false,camY=null,nearDoor=false,nearScreen=false,savedLook=null;
 const state={hasKey:false,doorOpen:false};
 const HALL_GATE=DOOR_Z+.57; // closer to the door than this needs it open (the end wall is .12 thick)
 function floorAt(x,z,y){
  const ax=Math.abs(x);
  if(y>-1.5){if(ax<WALK-R&&z>=0&&z<=TOP_Z)return stairY(z);if(ax<WALK-R&&z>TOP_Z)return 'exit';return null;}
  if(ax<WALK-R&&z<=TOP_Z&&z>=FOOT_Z)return stairY(z);
  if(z<FOOT_Z&&z>=HALL_GATE){if(ax>=CW-R)return null;if(door.open>.02&&z<FACE+DOOR.w+R&&x>DOOR.w/2-.35&&x<DOOR.w/2+.45)return null;return FLOOR;}
  if(!state.doorOpen||!algae)return null;
  if(z>=DOOR_Z-HALL_Z1+AD.Z1-.05)return ax<DOOR.w/2-R+.05?FLOOR:null;
  const h=toHall(x,z);return algae.blocked(h.x,h.z,R)?null:FLOOR+(algae.floorY?.(h.x,h.z)||0);
 }
 let exited=false;
 function tryMove(p,nx,nz){const l=toLocal(nx,nz),y=p.walkY-OY,h=floorAt(l.x,l.z,y);
  if(h==='exit'){p.x=nx;p.z=nz;p.walkY=OY;exited=true;return true;}
  if(h===null||Math.abs(h-y)>.55)return false;p.x=nx;p.z=nz;p.walkY=h+OY;return true;}
 function move(p,dt,{forward=0,right=0,run=false,factor=1}={}){
  if(!active||algae?.zoomed)return 0;
  const n=Math.max(1,Math.hypot(forward,right));if(!forward&&!right)return 0;
  const speed=(run?7.5:3.7)*factor*dt,dx=(-Math.sin(p.yaw)*forward+Math.cos(p.yaw)*right)*speed/n,dz=(-Math.cos(p.yaw)*forward-Math.sin(p.yaw)*right)*speed/n;
  const bx=p.x,bz=p.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1));exited=false;
  for(let i=0;i<steps&&!exited;i++){tryMove(p,p.x+dx/steps,p.z);if(!exited)tryMove(p,p.x,p.z+dz/steps);}
  if(exited){active=false;nearDoor=nearScreen=false;sleepHall();}
  return Math.hypot(p.x-bx,p.z-bz);
 }
 // Wrap the landmark height/collision so the world walker steps onto the first treads, and nobody
 // (player, animals, figures) walks into the opening beside the stair lane.
 const L=root.NovaLandmarks;
 if(L){const height=L.walkHeight,blocked=L.blocked;
  L.walkHeight=(x,z)=>{const l=toLocal(x,z);if(Math.abs(l.x)<WALK&&l.z>=0&&l.z<=TOP_Z)return OY+stairY(l.z);return height(x,z);};
  L.blocked=(x,z,r=.3)=>{const l=toLocal(x,z);if(Math.abs(l.x)<BODY+r&&l.z>-.3&&l.z<TOP_Z&&Math.abs(l.x)>=WALK-R)return true;return blocked(x,z,r);};}
 function enterFromWorld(p){
  if(active)return false;const l=toLocal(p.x,p.z);
  if(!(Math.abs(l.x)<WALK-R&&l.z>0&&l.z<TOP_Z-.01&&Math.abs(p.walkY-OY)<.7))return false;
  active=true;p.walkY=OY+stairY(l.z);return true;
 }
 function place(p,x,z,y,yaw=p.yaw,pitch=0){Object.assign(p,{x,z,walkY:y,yaw,pitch});active=true;camY=y+EYE;if(algae?.zoomed)algae.toggleZoom();savedLook=null;}
 const PLACES={
  door:{x:0,z:DOOR_Z+2.4,yaw:0,label:'Vor der Tür'},
  foot:{x:0,z:FOOT_Z+.4,yaw:0,label:'Treppenfuß'},
  hall:{x:0,z:DOOR_Z-HALL_Z1+AD.Z1-1,yaw:0,label:'Algenraum'},
  screen:{x:0,z:DOOR_Z-HALL_Z1+(algae?.places?.['Vor dem Bildschirm']?.[1]??-7.7),yaw:0,label:'Algenraum · vor der Röhre'},
  stair:{x:0,z:TOP_Z-.6,yaw:0,label:'Treppe oben'}};
 function enterAt(p,name='door'){
  const q=PLACES[name]||PLACES.door;if((name==='hall'||name==='screen')&&!state.doorOpen){state.doorOpen=true;door.open=door.target=1;door.opened=true;applyDoor();}
  let y=q.z>FOOT_Z?stairY(q.z):FLOOR;place(p,q.x+OX,q.z+OZ,y+OY,q.yaw,-.04);
  if(floorAt(q.x,q.z,y)===null){for(let dz=0;dz<6;dz+=.5){if(floorAt(q.x,q.z+dz,y)!==null){p.z=q.z+dz+OZ;break;}}}
 }
 // Standing place in the building beside the stair top (save list, debug jump).
 const TOP={x:OX,z:OZ+TOP_Z+.75,walkY:OY,yaw:0,pitch:-.42};

 // ---------- Door ----------
 function applyDoor(){door.pivot.rotation.y=1.66*(door.open*door.open*(3-2*door.open));}
 // E at the door: returns 'open', 'locked' or null.
 function useDoor(){
  if(!active||!nearDoor||state.doorOpen&&door.target===1)return null;
  if(!state.hasKey){sound('locked');return 'locked';}
  state.doorOpen=true;door.target=1;door.opened=true;sound('open');return 'open';
 }

 // Debug: shut the door again (only from outside the room; the player is put in front of it after).
 function closeDoor(){state.doorOpen=false;door.open=door.target=0;door.opened=false;applyDoor();}

 // ---------- Sound: the door (from the game's shared context) ----------
 function sound(kind){
  const a=audio();const v=volume();if(!a||!v)return;const ac=a.context,t=ac.currentTime;
  const len=kind==='open'?2.2:.35,buf=ac.createBuffer(1,Math.ceil(ac.sampleRate*len),ac.sampleRate),d=buf.getChannelData(0);
  if(kind==='open'){for(let i=0;i<d.length;i++){const s=i/ac.sampleRate,env=Math.min(1,s*6)*Math.exp(-s*1.1),creak=Math.sin(s*2*Math.PI*(62+18*Math.sin(s*7.3))+Math.sin(s*413)*.8);d[i]=(creak*.55+(Math.random()*2-1)*.25)*env;}}
  else{for(let i=0;i<d.length;i++){const s=i/ac.sampleRate;d[i]=((Math.random()*2-1)*Math.exp(-s*38)+Math.sin(s*2*Math.PI*180)*Math.exp(-s*22)*.4+(s>.11?(Math.random()*2-1)*Math.exp(-(s-.11)*45)*.6:0));}}
  const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=buf;f.type='lowpass';f.frequency.value=kind==='open'?900:1800;g.gain.value=(kind==='open'?.5:.42)*v;
  src.connect(f).connect(g).connect(a.out||ac.destination);src.start(t);
 }

 // ---------- Frame ----------
 const walkPos=new THREE.Vector3(),walkQuat=new THREE.Quaternion(),euler=new THREE.Euler(0,0,0,'YXZ'),dir=new THREE.Vector3(),to=new THREE.Vector3();
 // v124: lift = jump height, plus the forest's 2.4 cm step bob on level floor (as in the cellar).
 let bobGain=0;
 function positionCamera(cam,p,dt,fov,{lift=0,stride=0}={}){
  const eye=p.walkY+EYE;if(camY===null||!(dt>0)||Math.abs(eye-camY)>1.5)camY=eye;else camY+=(eye-camY)*Math.min(1,dt*12);
  const stepping=stride>.0005&&Math.abs(eye-camY)<.02;bobGain=dt>0?bobGain+((stepping?1:0)-bobGain)*(1-Math.exp(-dt*12)):stepping?1:0;
  cam.position.set(p.x,camY+lift+Math.sin(p.bob||0)*.024*bobGain,p.z);cam.quaternion.setFromEuler(euler.set(p.pitch,p.yaw,0,'YXZ'));
  // The algae room's own zoom onto the tube (as in the station: lerp, slerp, field of view to 58°).
  if(algae&&algae.zoomBlend>.001)algae.applyZoom(cam,fov);
  else if(Math.abs(cam.fov-fov)>.001){cam.fov=fov;cam.updateProjectionMatrix();}
  cam.updateMatrixWorld();
 }
 const worldFog=world.fog,hallFog=new THREE.Color(HALL_FOG.color);
 // Fog: the world's near the opening, dark in the tunnel, the algae room's own beyond the door.
 function syncFog(cam){
  // Always the tunnel's own dark fog (also seen from the building: with the world's light fog the
  // far end of the tunnel glowed); the algae room's beyond the door.
  const l=toLocal(cam.position.x,cam.position.z),inHall=Math.max(0,Math.min(1,(DOOR_Z-l.z+1)/3));
  fogColor.copy(FOG_DOWN).lerp(hallFog,inHall);scene.fog.color.copy(fogColor);
  scene.fog.density=.03+(HALL_FOG.density-.03)*inHall;
  hemi.intensity=.22*(1-inHall);plugMat.color.copy(worldFog.color);syncLamps();
 }
 function update(dt,{player:p,camera:cam,playing=true,day=1}){
  look.setDay(day);syncFog(cam);
  if(door.open!==door.target){door.open=door.target>door.open?Math.min(door.target,door.open+dt/1.6):Math.max(door.target,door.open-dt/1.6);applyDoor();}
  if(active){
   const l=toLocal(p.x,p.z);cam.getWorldDirection(dir);
   to.copy(doorCentre).add(rootGroup.position).sub(cam.position);const dd=to.length();
   const zoomed=!!algae?.zoomed;
   nearDoor=!zoomed&&p.walkY-OY<FLOOR+1&&l.z>DOOR_Z&&dd<2.8&&to.normalize().dot(dir)>.62&&!(state.doorOpen&&door.target===1);
   nearScreen=!zoomed&&!!algae&&state.doorOpen&&l.z<DOOR_Z-1&&!!algae.nearScreen(cam.position,dir);
   // The hall is only drawn, computed and heard with the door open and the player at the corridor.
   algae?.update(dt,{camera:cam,playing,near:door.open>.001&&l.z<FOOT_Z+1});
  }else{nearDoor=nearScreen=false;sleepHall();}
 }
 function toggleZoom(p){
  if(!active||!algae)return false;
  if(algae.zoomed){algae.toggleZoom();if(savedLook){p.yaw=savedLook.yaw;p.pitch=savedLook.pitch;}savedLook=null;return true;}
  if(!nearScreen)return false;savedLook={yaw:p.yaw,pitch:p.pitch};if(!algae.toggleZoom()){savedLook=null;return false;}return true;
 }
 function sleepHall(){if(algae)algae.update(0,{near:false});}
 function area(p){
  const l=toLocal(p.x,p.z),y=p.walkY-OY;
  if(l.z<DOOR_Z)return 'ALGENRAUM';if(l.z<FOOT_Z)return 'BUNKER · '+y.toFixed(1)+' m';return 'TREPPE · '+y.toFixed(1)+' m';
 }
 // Main scene for the current camera: the bunker once the eye is below the building floor.
 const mainScene=cam=>active&&cam.position.y<OY?scene:world;
 function abandon(p){if(algae?.zoomed){algae.toggleZoom();if(p&&savedLook){p.yaw=savedLook.yaw;p.pitch=savedLook.pitch;}}active=false;savedLook=null;nearDoor=nearScreen=false;sleepHall();}
 function reset(p){abandon(p);state.hasKey=false;state.doorOpen=false;door.open=door.target=0;door.opened=false;applyDoor();}

 // ---------- Save part ----------
 function save(p){return{version:1,hasKey:state.hasKey,doorOpen:state.doorOpen,inside:active,x:+p.x.toFixed(3),z:+p.z.toFixed(3),y:+p.walkY.toFixed(3),yaw:+p.yaw.toFixed(4),pitch:+p.pitch.toFixed(4)};}
 function load(data,p){
  abandon(p);state.hasKey=!!data?.hasKey;state.doorOpen=!!data?.doorOpen;door.open=door.target=state.doorOpen?1:0;applyDoor();
  if(data?.inside&&[data.x,data.z,data.y].every(Number.isFinite)){
   const l=toLocal(data.x,data.z),y=data.y-OY,h=floorAt(l.x,l.z,y);
   if(h!==null&&h!=='exit'&&Math.abs(h-y)<.6)place(p,data.x,data.z,h+OY,Number.isFinite(data.yaw)?data.yaw:0,Number.isFinite(data.pitch)?data.pitch:0);
   else enterAt(p,'door');
  }
  return active;
 }
 const location=()=>active?{...TOP,label:'BUNKER'}:null;

 // ---------- Shader warm-up: compile the bunker programs during loading ----------
 function warmup(queue,cam,patch){
  patch?.(scene);
  const eye=cam.clone();eye.position.set(OX,OY+FLOOR+1.6,OZ+DOOR_Z+3);eye.rotation.set(-.05,0,0,'YXZ');eye.updateMatrixWorld(true);
  queue.visit(scene,eye);
  if(algae){const v=hallGroup.visible;algae.warmup(queue,cam,patch);hallGroup.visible=v;}
 }
 return{scene,rootGroup,stairGroup,hallGroup,door,algae,look,floorAt,stairY,move,enterFromWorld,enterAt,place,positionCamera,update,area,mainScene,useDoor,closeDoor,toggleZoom,abandon,reset,save,load,location,warmup,syncFog,
  PLACES,TOP,SEGS,FOOT_Z,DOOR_Z,FLOOR,TOP_Z,WALK,toLocal,origin:{x:OX,y:OY,z:OZ},hole:{x0:OX-WALK,x1:OX+WALK,z0:OZ,z1:OZ+TOP_Z},
  get active(){return active;},get nearDoor(){return nearDoor;},get nearScreen(){return nearScreen;},get zoomed(){return !!algae?.zoomed;},get isReady(){return isReady;},ready,
  get hasKey(){return state.hasKey;},set hasKey(v){state.hasKey=!!v;},get doorOpen(){return state.doorOpen;},
  get state(){return{active,hasKey:state.hasKey,doorOpen:state.doorOpen,door:+door.open.toFixed(2),nearDoor,nearScreen,zoomed:!!algae?.zoomed,composites,algae:algae?.state||null};}};
}
// The key of the bunker door: a long iron bit key and a small wooden tag on a wire ring, lying on
// the platform at the top of the lighthouse (game.js). Taken like the torch (G, or E).
function createKey(THREE,scene,{x,y,z,yaw=0,rust,wood}){
 const g=new THREE.Group();g.name='Bunkerschlüssel';g.position.set(x,y,z);g.rotation.y=yaw;scene.add(g);
 const iron=new THREE.MeshPhongMaterial({map:rust||null,color:0x8d877b,specular:0x2c2a24,shininess:24}),tagMat=new THREE.MeshLambertMaterial({map:wood||null,color:0xb9a483});
 const part=(geo,px,py,pz,rx=0,ry=0,rz=0,m=iron)=>{const o=new THREE.Mesh(geo,m);o.position.set(px,py,pz);o.rotation.set(rx,ry,rz);o.castShadow=true;g.add(o);return o;};
 part(new THREE.CylinderGeometry(.0055,.0055,.1,8),0,.006,0,0,0,Math.PI/2);                 // shank
 part(new THREE.TorusGeometry(.017,.0045,6,16),-.066,.005,0,Math.PI/2);                     // bow
 part(new THREE.BoxGeometry(.012,.006,.022),.044,.006,.012);                                // bit
 part(new THREE.BoxGeometry(.006,.006,.012),.034,.006,.02);
 part(new THREE.TorusGeometry(.024,.0016,4,18),-.098,.003,.006,Math.PI/2);                 // wire ring
 part(new THREE.BoxGeometry(.075,.007,.032),-.15,.004,.018,0,.35,0,tagMat);               // wooden tag
 const at=new THREE.Vector3(x,y+.01,z),to=new THREE.Vector3();let taken=false;
 function target(eye,look){if(taken)return null;to.subVectors(at,eye);const d=to.length();if(d>2.4)return null;to.multiplyScalar(1/Math.max(d,.001));return to.dot(look)>(d<1.4?.8:.9)?{kind:'bunkerKey',name:'Schlüssel',x,z}:null;}
 function setTaken(v){taken=!!v;g.visible=!taken;}
 return{group:g,target,setTaken,get taken(){return taken;},position:{x,y,z}};
}
root.NovaFunkBunker={create,createKey};
})(window);
