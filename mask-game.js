// v23 mask model/effects, mounted in the existing furnished game apartment.
// One renderer and one game loop; prepare first-visit resources before Play.
// v131: the natural optics of the Gasmaskenoptik test station (mask-optik.js) in every place of the game: the GP-5 itself is
// put on (no picture laid over the screen any more), the tunnel is longer, the Turing machine (mask-turing.js) follows it.
// render() takes what the place needs: depth and fold (how far things are away there), rig (size of the machine), begin/end
// (its renderer settings), linear (its picture target), plain (without the mushroom optics).
window.NovaMaskGame={create({THREE,scene,waterMaterial,settlements:S,textures,texture,wallpaper,interference,visual=()=>({})}){
 const controller=NovaMaskState.create(1),audio=NovaMaskAudio.create();
 let spaces=null,effect=null,inside=false,owned=false,inBag=false,returnPose=null,wasActive=false,suspended=null,tableLift=false,rigWorld=null;
 const machineRig=new THREE.Group();machineRig.name='Maskenmaschine draußen';
 const entry={x:S.cores[0].x+2.86,y:S.housing.y,z:S.housing.z-4.2};
 const exit={x:3.55,y:0,z:2.25},probe=new THREE.Vector3(),size=new THREE.Vector2();
 function door(parent,p,yaw){
  const g=new THREE.Group();g.name='Maskenraum · Tür';g.position.set(p.x,p.y,p.z);g.rotation.y=yaw;parent.add(g);
  const wood=new THREE.MeshLambertMaterial({map:textures.wood,color:0x48483b}),rim=new THREE.MeshLambertMaterial({map:textures.rust,color:0x55594b});
  const add=(w,h,d,x,y,z,m)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);g.add(mesh);};
  add(1.38,2.28,.07,0,1.14,0,wood);for(const x of [-.73,.73])add(.075,2.38,.13,x,1.19,.025,rim);add(1.54,.09,.13,0,2.38,.025,rim);
  add(.14,.025,.09,.48,1.03,.085,rim);add(.035,.15,.02,.48,1.01,.075,rim);
  g.updateMatrixWorld(true);g.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false;});return g;
 }
 const entryDoor=door(scene,entry,-Math.PI/2);
 // Join the initial asset barrier. Loading these on E used to restart loading
 // callbacks and force texture uploads during the first room visit.
 const maskTextures={...textures,wallpaper,vermesser:texture('vermesser-skin-v19.png',true),maskAtlas:texture('gasmask-gp5-atlas.jpg',true),maskInner:texture('gasmask-interior-clean.jpg',true),maskInterior:texture('gasmask-interior.jpg',true),memory:texture('erinnerung.jpg',true),
  // v106: the WOHNBLOCK episode from the Salviamaske test station (photos of Skrunda-1, the flats' walls, bark),
  // and the masked figure from the closing credits (classic Karin model).
  // v131: photographed wood (floor boards, planks, veneer) and the photos of the Turing machine's hall.
  riemen:texture('holz/riemenboden.jpg'),bretter:texture('holz/bretter.jpg'),furnier:texture('holz/furnier.jpg'),
  rechner:Object.fromEntries(['f-green','f-wall','f-floor','besm6-rack','besm6-side','besm6-console','e100-panel'].map(n=>[n,texture('rechner/'+n+'.jpg',!/^f-/.test(n))])),
  karin:textures.karinAtlasClassic||texture('karin-study-atlas-classic.png',true),birkenrinde:texture('bark/betula-pendula-r2.jpg'),kiefernrinde:texture('bark/pinus-sylvestris-r2.jpg'),
  block:{fassade:texture('wohnblock/fassade.jpg',true),ziegel:texture('wohnblock/ziegel.jpg'),himmel:texture('wohnblock/himmel.jpg',true),gras:texture('wohnblock/gras.jpg'),platten:texture('wohnblock/platten.jpg'),innen:['01','03','10','13','15','16','19'].map(n=>texture('wohnblock/innen'+n+'.jpg'))}};
 maskTextures.furnier.wrapS=maskTextures.furnier.wrapT=THREE.MirroredRepeatWrapping;
 let prepared=false;
 function optics(){
  if(effect)return effect;effect=NovaMaskOptik.create(THREE,NovaMaskEffect.create(THREE));
  if(interference)interference.psilo.also=(o,m)=>{if(!o.userData.novaNoWarp)effect.hook(m);};
  return effect;
 }
 // (the Turing machine's hall has shaders of its own and never bends: it gets neither hook)
 const worlds=(all=false)=>[spaces.apartment,spaces.replacement,spaces.memory?.scene,spaces.bau?.scene,all&&spaces.tur?.scene].filter(Boolean);
 function ensure(){
  if(spaces)return spaces;
  spaces=NovaMaskWorld.create(THREE,maskTextures);optics();door(spaces.apartment,exit,-Math.PI/2);
  if(waterMaterial)effect.hookShader(waterMaterial,'vec4 mv=modelViewMatrix*vec4(p,1.0);','vec4 mv=viewMatrix*vec4(novaMaskWarp((modelMatrix*vec4(p,1.0)).xyz),1.0);');
  // Patterns also inhabit the mask's replacement rooms and memory meadow.
  if(interference)for(const world of worlds())if(world!==spaces.apartment)interference.psilo.prepare(world,true);
  // The floor's texture is a copy: made before its picture had loaded it would stay empty.
  {const map=spaces.shared.floor.map;if(map&&!map.image&&maskTextures.riemen.image){map.image=maskTextures.riemen.image;map.needsUpdate=true;}}
  return spaces;
 }
 function prepare(){
  ensure();if(prepared)return spaces;
  // Install both shader hooks before warming. In particular, returning to the
  // coast must not invalidate every outdoor material after first using M/E.
  for(const world of [scene,...worlds()]){interference?.psilo.prepare(world,true);effect.prepare(world);}
  prepared=true;return spaces;
 }
 function warmup(queue,renderer,camera){
  prepare();const eye=camera.clone();eye.position.set(2.95,1.68,2.25);eye.rotation.set(-.08,Math.PI/2,0,'YXZ');eye.updateMatrixWorld(true);
  spaces.update(controller.state,eye,true);
  // v131: the optics' own passes and the mask at the face first: the driver links them beside everything else.
  queue.link(()=>effect.compile(renderer,spaces),[{traverse:f=>{for(const c of effect.carriers)c.traverse(f);effect.model?.traverse(f);}}]);
  for(const world of worlds(true))queue.visit(world,eye);
  // A separate state goes through all passes without acquiring the mask, advancing the real timeline, playing
  // sounds or moving the player: putting on, tunnel, picture, meadow, flight, bubbles, WOHNBLOCK, Turing machine.
  // One picture per step; each leaves the optics as it found them.
  const M=NovaMaskState,PLi=M.PLAN.inside,rehearsal=M.create(1);rehearsal.setIndoor(true);
  const rehearse=(seek,change)=>queue.draw(()=>{
   try{seek();const s={...rehearsal.state,...change};effect.render(renderer,spaces.apartment,eye,s,spaces,0,{indoor:true});}
   finally{spaces.tur?.drainEvents();effect.reset();spaces.update(controller.state,eye,true);}
  });
  rehearse(()=>rehearsal.seekPlan(100),{wear:.9,rimFade:1,drum:0});
  for(const t of [12,45,70,95,PLi.flight+7,PLi.flight+14,PLi.bau+10,PLi.bau+20,PLi.bau+40,PLi.bau+66])rehearse(()=>rehearsal.seekPlan(t));
  rehearse(()=>rehearsal.seekPlan(PLi.fractal[1]+18),{memWorld:false,gapB:.2,memMix:1,fractal:1});
  if(spaces.tur){const t0=M.toWorn(M.TUR.at);queue.draw(()=>spaces.tur.prepare(renderer));for(const t of [3,12,24,40,50])rehearse(()=>rehearsal.seek(t0+t));}
 }
 // v131: the machine grows around the eye minutes after the mask was put on, in whatever world one stands then. Its
 // shaders for that world's lights go to the driver as soon as the mask sits, not the moment it appears.
 const machineReady=new WeakMap();let machineTick=0;
 function prepareMachine(renderer,world,camera,o){
  if(machineTick++%60||!window.NovaRenderWarmup?.prelink)return;
  const lights=[];world.traverseVisible(l=>{if(l.isLight)lights.push(l.type+(l.castShadow?'s':''));});
  const kind=lights.sort().join()+renderer.shadowMap.enabled,known=machineReady.get(world)||new Set();if(known.has(kind))return;
  known.add(kind);machineReady.set(world,known);const g=spaces.apparatus.group;
  try{window.NovaRenderWarmup.prelink(renderer,[()=>effect.compileIn(renderer,world,g,camera,o)],[g],()=>{});}catch(error){console.warn('Maschine',error);}
 }
 function enter(player){ensure();returnPose={...player};inside=true;controller.setIndoor(true);Object.assign(player,{x:2.95,z:2.25,walkY:0,yaw:Math.PI/2,pitch:-.08,vx:0,vy:0,vz:0});return true;}
 function leave(player){if(!inside)return false;inside=false;controller.setIndoor(false);Object.assign(player,returnPose||{x:entry.x-1.1,z:entry.z,walkY:entry.y,yaw:Math.PI/2,pitch:0});returnPose=null;return true;}
 function suspend(player){if(inside){suspended={pose:{...player},returnPose};inside=false;if(returnPose)Object.assign(player,returnPose);}}
 function resume(player){if(suspended){Object.assign(player,suspended.pose);returnPose=suspended.returnPose;inside=true;suspended=null;controller.setIndoor(true);}}
 function abandon(player){if(inside)leave(player);suspended=null;controller.setIndoor(false);}
 function aim(eye,look,p,max=2.6,height=1.5){probe.set(p.x-eye.x,p.y+height-eye.y,p.z-eye.z);const d=probe.length();return d>0&&d<max&&probe.dot(look)/d>.88;}
 function target(eye,look,player,allowed=true){
  if(!allowed)return null;
  if(inside){
   if(aim(eye,look,exit))return{id:'mask-room-exit',kind:'maskDoor',label:'Tür'};
   if(!owned&&aim(eye,look,spaces.maskPosition,3.0,0))return{id:'gasmask',kind:'gasmask',label:'Gasmaske'};
  }else if(Math.abs(player.walkY-entry.y)<.4&&eye.x<entry.x&&aim(eye,look,entry))return{id:'mask-room-entry',kind:'maskDoor',label:'Tür'};
  return null;
 }
 function take(){if(owned||!inside)return false;owned=true;tableLift=true;return toggle();}
 function toggle(){
  if(!owned)return false;ensure();audio.activate();
  if(controller.state.maskOn){controller.release();inBag=true;tableLift=false;}
  else controller.start();
  return true;
 }
 function move(dt,player,input){
  const s=controller.state,n=Math.max(1,Math.hypot(input.forward,input.right)),speed=(input.run?4.1:2.8)*s.control;
  const dx=(-Math.sin(player.yaw)*input.forward+Math.cos(player.yaw)*input.right)*speed*dt/n,dz=(-Math.cos(player.yaw)*input.forward-Math.sin(player.yaw)*input.right)*speed*dt/n;
  const beforeX=player.x,beforeZ=player.z,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.08));
  for(let i=0;i<steps;i++){if(!spaces.blocked(player.x+dx/steps,player.z))player.x+=dx/steps;if(!spaces.blocked(player.x,player.z+dz/steps))player.z+=dz/steps;}
  const d=Math.hypot(player.x-beforeX,player.z-beforeZ);player.walkY=0;player.bob+=d*2.1;return d;
 }
 // v131: where a place has next to no light from all sides (bunker, night), the machine would stand there as a
 // black shape. Its colours are then lifted as far as that light is missing; less while a torch shines on it.
 const glow={k:1,mats:null,lamps:[]};
 function lift(to){
  if(!glow.mats){glow.mats=new Map();spaces.apparatus.group.traverse(o=>{for(const m of [].concat(o.material||[]))if(m.isMeshLambertMaterial&&!glow.mats.has(m))glow.mats.set(m,m.color.clone());});}
  if(Math.abs(to-glow.k)<.001)return;glow.k=to;glow.mats.forEach((c,m)=>m.color.copy(c).multiplyScalar(to));
 }
 const lum=c=>.3*c.r+.59*c.g+.11*c.b;
 function brighten(world,fresh,dt){
  if(fresh){glow.lamps=[];world.traverse(o=>{if(o.isAmbientLight||o.isHemisphereLight||o.isSpotLight)glow.lamps.push(o);});}
  let around=0,torch=false;for(const l of glow.lamps){if(!l.visible)continue;if(l.isSpotLight)torch=torch||l.intensity>.5;else around+=l.intensity*(l.isHemisphereLight?(lum(l.color)+lum(l.groundColor))/2:lum(l.color));}
  const want=Math.max(1,Math.min(torch?3:9,.2/Math.max(.001,around)));lift(fresh?want:glow.k+(want-glow.k)*(1-Math.exp(-dt*3)));
 }
 // Place v23's outdoor machine once around the current eye, and re-anchor it
 // when changing worlds. It never becomes part of the room's static geometry.
 function placeMachine(world,camera,s,k,dt){
  const g=spaces.apparatus.group;
  if(inside){lift(1);if(g.parent!==spaces.apartment)spaces.apartment.add(g);machineRig.parent?.remove(machineRig);rigWorld=null;return;}
  if(!s.active||!(s.machine>0)){machineRig.parent?.remove(machineRig);rigWorld=null;return;}
  brighten(world,rigWorld!==world,dt);if(rigWorld===world)return;
  rigWorld=world;const yaw=camera.rotation.y;machineRig.scale.setScalar(k);
  machineRig.position.set(camera.position.x-1.7*k*Math.sin(yaw),camera.position.y-1.68,camera.position.z-1.7*k*Math.cos(yaw));
  machineRig.rotation.set(0,yaw,0);world.add(machineRig);machineRig.add(g);machineRig.updateMatrixWorld(true);
 }
 function tick(dt,{playing,enabled,volume=1,hidden=false,spectator=false}){
  if(!spaces)return;
  controller.setIndoor(inside);controller.tick(playing&&!hidden&&!spectator?dt:0);const s=controller.state;
  audio.setVolume(volume);audio.setEnabled(enabled);const paused=!playing||hidden||spectator;
  for(const ev of controller.drainEvents())if(!paused)audio.event(ev,s);audio.update(s,paused,dt);
  if(wasActive&&!s.active){effect.reset();machineRig.parent?.remove(machineRig);rigWorld=null;}wasActive=s.active;
 }
 // How large the place is (see game.js maskPlace). It changes gently while the mask is worn, at once in another world.
 const place={world:null,depth:4,fold:1};
 function settle(world,o,s,dt){
  const depth=o.depth||4,fold=o.fold||1;if(place.world!==world||s.wear<.5){place.world=world;place.depth=depth;place.fold=fold;return;}
  const k=1-Math.exp(-dt*.7);place.depth+=(depth-place.depth)*k;if(!(s.curl>.001))place.fold+=(fold-place.fold)*k;
 }
 function render(renderer,world,camera,dt,playing,spectator=false,o={}){
  if(!spaces||spectator||(!inside&&!controller.state.active))return false;
  const s=controller.state,source=inside?spaces.apartment:world;settle(source,o,s,dt);placeMachine(source,camera,s,o.rig||1.5,dt);if(!inside&&s.maskOn&&s.wear>.999)prepareMachine(renderer,source,camera,o);spaces.update(s,camera,inside);spaces.mask.visible=spaces.mask.visible&&(!owned||(tableLift&&inside&&s.maskOn));
  const draw=()=>{
   const fog=source.fog,density=fog?.density,waterFog=source===scene?waterMaterial?.uniforms.fogDensity:null,waterDensity=waterFog?.value;
   try{
    if(!inside&&density!==undefined){fog.density=density*(1-.42*(s.curl||0));if(waterFog)waterFog.value=fog.density;}
    if(s.active){const w=renderer.getDrawingBufferSize(size).x;effect.render(renderer,source,camera,s,spaces,playing?dt:0,{indoor:inside,table:inside&&tableLift,depth:place.depth,fold:place.fold,begin:o.begin,end:o.end,linear:o.linear,sharpen:Math.min(.85,.3+.32*(Math.max(1,innerWidth/w)-1))});}
    else try{o.begin?.();renderer.render(source,camera);}finally{o.end?.();}
   }finally{if(density!==undefined)fog.density=density;if(waterFog)waterFog.value=waterDensity;}
  };
  if(interference&&!o.plain)interference.render(renderer,source,camera,0,dt,playing,visual(),draw);else draw();
  for(const ev of spaces.apparatus.drainEvents())if(playing)audio.event(ev,s);if(spaces.bau)for(const ev of spaces.bau.drainEvents())if(playing)audio.event(ev,s);if(spaces.tur)for(const ev of spaces.tur.drainEvents())if(playing)audio.event(ev,s);return true;
 }
 // v108: a loaded game: the mask was taken (and is in the bag, or still on the table if never taken off).
 function restoreOwnership(s){if(s?.owned){owned=true;inBag=!!s.inBag;tableLift=false;}}
 function reset(){inside=owned=inBag=tableLift=false;returnPose=suspended=null;machineRig.parent?.remove(machineRig);rigWorld=null;if(spaces){spaces.apartment.add(spaces.apparatus.group);spaces.apparatus.group.visible=false;}controller.reset();effect?.reset();audio.update(controller.state,true,0);wasActive=false;}
 // v113: the same two hooks for a scene built later (computer backrooms while loading).
 function hookMaterials(root){if(!root)return;optics();interference?.psilo.prepare(root,true);effect.prepare(root);}
 // v131: only the bending, for a world without the mushroom optics (Taevatee) and for shaders of a world's own (eye rooms).
 function hookWarp(root,line=null,to=null){
  if(!root)return;optics().prepare(root);
  if(line)root.traverse(o=>{if(!o.userData.novaNoWarp)for(const m of [].concat(o.material||[]))if(m.isShaderMaterial)effect.hookShader(m,line,to);});
 }
 // v121: both shader hooks on a world for a moment only. The game hands the forest's shaders to the driver
 // the moment the forest stands; for that they must be as prepare() will make them. But many materials are
 // only finished later (when their pictures have loaded, or copied from others: a copy would inherit the
 // mark "already has the pattern" without the pattern). So the returned function takes everything off again,
 // and prepare() later sets the hooks on the finished materials, in the same order as always.
 function trialHooks(root){
  optics();
  const saved=new Map(),own=(m,k)=>Object.prototype.hasOwnProperty.call(m,k);
  root.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m&&!saved.has(m))
   saved.set(m,{hook:own(m,'onBeforeCompile'),before:m.onBeforeCompile,key:own(m,'customProgramCacheKey'),keyFn:m.customProgramCacheKey,ext:own(m,'extensions'),extensions:m.extensions,had:'novaPattern' in m.userData,pattern:m.userData.novaPattern});});
  interference?.psilo.prepare(root,true);effect.prepare(root);
  return()=>{for(const [m,s]of saved){
   if(s.hook)m.onBeforeCompile=s.before;else delete m.onBeforeCompile;
   if(s.key)m.customProgramCacheKey=s.keyFn;else delete m.customProgramCacheKey;
   if(s.ext)m.extensions=s.extensions;else delete m.extensions;
   if(s.had)m.userData.novaPattern=s.pattern;else delete m.userData.novaPattern;
   effect.unhook(m);
  }};
 }
 return{entry,entryDoor,prepare,hookMaterials,hookWarp,trialHooks,warmup,enter,leave,suspend,resume,abandon,target,take,toggle,move,tick,render,reset,controller,activateAudio(){audio.setEnabled(true);if(controller.state.active)audio.activate();},mute(){audio.update(controller.state,true,0);},restoreOwnership,get inside(){return inside;},get owned(){return owned;},get inBag(){return inBag;},get active(){return controller.state.active;},get on(){return controller.state.maskOn;},get control(){return controller.state.active?controller.state.control:1;},get spaces(){return spaces;},get effect(){return effect;},get state(){return{inside,owned,inBag,initialized:!!spaces,...controller.state};}};
}};
