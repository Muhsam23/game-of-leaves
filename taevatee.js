// v122: Taevatee, from the author's "Unreal_Nova_2000_Taevatee_Teststation_4": a straight way of free-hanging
// concrete slabs, 1 m wide, 13 000 m above the coast at Nõva, endless in both directions. It is reached through a
// passage in a wall of the biosphere backroom (biosphere.js, game.js), through which one already sees it.
// Walking, the fall with air drag by the standard atmosphere (about three minutes), the forest around the
// landing point and the impact follow the station's hoehe.js; the impact ends the game. The station's own
// modules (sky with the earth's curvature, the way, the clouds from photographs, the coastal forest, the
// synthesised sound) are loaded from assets/taevatee the first time a passage is built and run in the game's
// renderer; around each of its draws the station's tone mapping, exposure and shadow type are set and then put
// back. Left out are only the station's test aids (its menu, flying, time lapse, readouts, R and J), and as in
// the station nothing is written on the screen.
(() => {
'use strict';
const FILES=['pack-hoehe-0.js','pack-hoehe-1.js','hoehe-atmo.js','hoehe-weg.js','hoehe-wolken-daten.js','hoehe-wolken.js','hoehe-wald.js','hoehe-ton.js'].map(f=>'assets/taevatee/'+f);
const ALT=13000,START={x:-1156,z:-1469,th:.87},WIND=[Math.sin(70*Math.PI/180),-Math.cos(70*Math.PI/180)],EYE=1.68,G=9.80665,VT0=55,RHO0=1.225;
// The station's test menu at its defaults.
const SET={wind:28,sunEl:26,sunAz:282,expo:2,sat:1.22,cloud:.4,haze:1};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// International standard atmosphere up to 20 km (hoehe.js).
function air(h){h=clamp(h,0,20000);const T=h<11000?288.15-.0065*h:216.65,p=h<11000?101325*Math.pow(T/288.15,5.25588):22632.1*Math.exp(-(h-11000)/6341.62);return{T,p,rho:p/(287.053*T)};}
function loadScript(path){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=window.NOVA_ASSET_DATA?.[path]||path;s.onload=()=>{s.remove();resolve();};s.onerror=()=>reject(new Error('Taevatee: '+path+' nicht geladen'));document.head.appendChild(s);});}

function create({THREE,renderer,onDeath}){
 // The station's tone curve (1 - e^-x after the exposure) as three.js' custom tone mapping. No other part of
 // the game uses custom tone mapping, so no other shader changes.
 if(!THREE.ShaderChunk.tonemapping_pars_fragment.includes('vec3(1.0)-exp(-color)'))
  THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }','vec3 CustomToneMapping( vec3 color ) { color*=toneMappingExposure; return vec3(1.0)-exp(-color); }');
 let phase='idle',error=null,loading=null,scene=null,textures={},images={},atmo,weg,wolken,wald,ton,sunLight,hemi,land=null;
 let active=false,time=0,deadAt=0,deathSent=false,lastS=1.5,camY=ALT+EYE,soundOn=false,jumpWanted=false,running=false;
 const camera=new THREE.PerspectiveCamera(67,1,.08,400000);camera.rotation.order='YXZ';
 const P={x:0,y:ALT,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:-.06,grounded:true,mode:'walk',stride:0};
 const fall={t:0,vmax:0,fov:67,stage:0,vImpact:0};
 // The white inside a cloud and the black after the impact, as in the station; under the game's menus.
 const overlay=color=>{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2;opacity:0;display:none;background:'+color;document.body.appendChild(d);return d;};
 const white=overlay('#dfe3e8'),black=overlay('#000');
 function load(){
  if(loading)return loading;phase='loading';
  loading=(async()=>{
   for(const f of FILES)await loadScript(f);
   const tex=window.NOVA_HOEHE_TEX||{};
   await Promise.all(Object.keys(tex).map(k=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[k]=img;const t=new THREE.Texture(img);t.needsUpdate=true;textures[k]=t;resolve();};img.onerror=()=>reject(new Error('Taevatee: Textur '+k));img.src=tex[k];})));
   build();phase='ready';
  })().catch(e=>{error=e;phase='failed';console.warn(e);});
  return loading;
 }
 function build(){
  const target=renderer.getRenderTarget();
  scene=new THREE.Scene();scene.name='Taevatee';
  atmo=NovaHoeheAtmo.create({THREE,renderer,textures});scene.add(atmo.mesh);
  sunLight=new THREE.DirectionalLight(0xffffff,1);sunLight.castShadow=true;sunLight.shadow.mapSize.set(1024,1024);
  Object.assign(sunLight.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:220});sunLight.shadow.camera.updateProjectionMatrix();sunLight.shadow.bias=-.0009;sunLight.shadow.normalBias=.03;
  scene.add(sunLight,sunLight.target);
  hemi=new THREE.HemisphereLight(0x223355,0x8899aa,1);scene.add(hemi);
  ton=NovaHoeheTon.create();
  {const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.drawImage(images.sat16,0,0,512,512);try{land=g.getImageData(0,0,512,512).data;}catch(e){land=null;}}
  weg=NovaHoeheWeg.create({THREE,scene,textures,renderer,altitude:ALT,start:START});weg.update(0);
  atmo.setSun(SET.sunAz,SET.sunEl);atmo.uniforms.uSat.value=SET.sat;atmo.uniforms.uCirrus.value=Math.min(1,SET.cloud*2);atmo.lutUniforms.uHaze.value=SET.haze;atmo.invalidate();
  wolken=NovaHoeheWolken.create({THREE,renderer,textures,models:window.NOVA_HOEHE_CUMULUS,atmo,landImage:images.sat2048});scene.add(wolken.mesh);wolken.setCoverage(SET.cloud);
  wald=NovaHoeheWald.create({THREE,renderer,scene,textures,landAt,satAt});
  renderer.setRenderTarget(target);
 }
 function landAt(x,z){
  if(!land)return{water:false,kind:'forest'};
  const u=clamp(Math.floor((.5+x/16000)*512),0,511),v=clamp(Math.floor((.5+z/16000)*512),0,511),i=(v*512+u)*4,r=land[i],g=land[i+1],a=land[i+3];
  if(a<128)return{water:true,kind:'water'};
  if(r>105&&g>95)return{water:false,kind:'sand'};if(r>=g*.98)return{water:false,kind:'bog'};if(g>60)return{water:false,kind:'field'};return{water:false,kind:'forest'};
 }
 function satAt(x,z){if(!land)return null;const u=Math.floor((.5+x/16000)*512),v=Math.floor((.5+z/16000)*512);if(u<0||v<0||u>511||v>511)return null;const i=(v*512+u)*4;return land[i+3]<128?null:[land[i],land[i+1],land[i+2]];}

 // The station's renderer settings around one of its draws.
 const saved={};
 function begin(){saved.nu=renderer.shadowMap.needsUpdate;saved.tm=renderer.toneMapping;saved.ex=renderer.toneMappingExposure;saved.st=renderer.shadowMap.type;saved.en=renderer.shadowMap.enabled;
  renderer.toneMapping=THREE.CustomToneMapping;renderer.toneMappingExposure=SET.expo;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.needsUpdate=true;}
 function end(){renderer.shadowMap.needsUpdate=saved.nu;renderer.toneMapping=saved.tm;renderer.toneMappingExposure=saved.ex;renderer.shadowMap.type=saved.st;renderer.shadowMap.enabled=saved.en;}
 // Sky, clouds and sunlight for a camera at (x, y, z).
 function light(cam,x,y,z,falling){
  atmo.update(cam,cam.position.y,x,z,time);wolken.update(cam,time,falling);
  const s=atmo.sun;sunLight.color.copy(s.color);sunLight.intensity=s.dir.y>0?Math.min(1,s.dir.y*12):0;hemi.color.copy(s.sky);hemi.groundColor.copy(s.earth);
  sunLight.position.set(x+s.dir.x*120,y+s.dir.y*120,z+s.dir.z*120);sunLight.target.position.set(x,y,z);sunLight.target.updateMatrixWorld();
 }
 // The view through the passage (house-portals.js draws it): `to` is the start of the way, the view runs along it.
 const fx=Math.sin(START.th),fz=-Math.cos(START.th);
 const to={x:START.x,y:ALT,z:START.z,nx:-fx,nz:-fz};
 const born=performance.now();
 function beforeView(cam){if(phase!=='ready')return;if(!active)time=(performance.now()-born)/1000;cam.updateMatrixWorld(true);weg.update(weg.locate(cam.position.x,cam.position.z));light(cam,cam.position.x,ALT,cam.position.z,false);begin();}
 function afterView(){if(phase==='ready')end();}

 // ---- the level ----
 function enter(pose){
  if(phase!=='ready')return false;
  Object.assign(P,{x:pose.x,y:ALT,z:pose.z,vx:0,vy:0,vz:0,yaw:pose.yaw,pitch:pose.pitch??0,grounded:true,mode:'walk',stride:0});
  lastS=weg.along(P.x,P.z);camY=P.y+EYE;fall.fov=67;camera.fov=67;camera.updateProjectionMatrix();wald.hide();wolken.invalidate();
  active=true;deathSent=false;white.style.display=black.style.display='block';white.style.opacity=0;black.style.opacity=0;
  if(!ton.ready)ton.start();else ton.context?.resume?.();soundOn=true;
  return true;
 }
 function reset(){
  active=false;deathSent=false;white.style.display=black.style.display='none';white.style.opacity=black.style.opacity=0;
  if(ton?.ready)try{ton.context.suspend();}catch(e){}soundOn=false;if(wald)wald.hide();P.mode='walk';
 }
 function walk(dt,input){
  const fwd=input.forward,rgt=input.right,run=input.run;
  const sy=Math.sin(P.yaw),cy=Math.cos(P.yaw),l=Math.hypot(fwd,rgt)||1;
  const speed=(run?5.6:2.9)*(input.pace??1),tx=(-sy*fwd+cy*rgt)/l*speed,tz=(-cy*fwd-sy*rgt)/l*speed,k=1-Math.exp(-dt*(P.grounded?11:1.6));
  P.vx+=(tx-P.vx)*k;P.vz+=(tz-P.vz)*k;
  if(P.grounded&&jumpWanted){P.vy=4.3;P.grounded=false;}jumpWanted=false;
  if(!P.grounded)P.vy-=G*dt;
  const ox=P.x,oz=P.z;P.x+=P.vx*dt;P.z+=P.vz*dt;P.y+=P.vy*dt;
  const d=weg.deckAt(P.x,P.z);
  if(d){
   if(P.grounded){if(Math.abs(d.y-P.y)<.4)P.y=d.y;else if(d.y<P.y)P.grounded=false;}
   else if(P.vy<=0&&P.y<=d.y&&P.y>d.y-.5){P.y=d.y;if(P.vy<-3){const a=weg.along(P.x,P.z)/weg.L;ton.land(a-Math.floor(a),Math.floor(a));}P.vy=0;P.grounded=true;}
   if(P.grounded){lastS=weg.along(P.x,P.z);const moved=Math.hypot(P.x-ox,P.z-oz);P.stride+=moved;if(P.stride>(run?1.25:.78)){P.stride=0;const a=lastS/weg.L;ton.step(a-Math.floor(a),Math.floor(a),run);}}
  }else if(P.grounded){P.grounded=false;P.vy=0;}
  if(!P.grounded&&P.y<ALT-7){P.mode='fall';fall.t=0;fall.vmax=0;fall.stage=0;}
 }
 function falling(dt,input){
  const steps=Math.max(1,Math.ceil(dt/.02)),h=dt/steps,fwd=input.forward,rgt=input.right,sy=Math.sin(P.yaw),cy=Math.cos(P.yaw);
  for(let i=0;i<steps;i++){
   const a=air(P.y),k=G/(VT0*VT0)*a.rho/RHO0,v=Math.hypot(P.vx,P.vy,P.vz);
   P.vx+=(-k*v*P.vx+(-sy*fwd+cy*rgt)*5)*h;P.vz+=(-k*v*P.vz+(-cy*fwd-sy*rgt)*5)*h;P.vy+=(-G-k*v*P.vy)*h;
   P.x+=P.vx*h;P.y+=P.vy*h;P.z+=P.vz*h;fall.t+=h;fall.vmax=Math.max(fall.vmax,v);
   if(P.y<=0){fall.vImpact=v;P.y=0;impact();return;}
  }
  // the forest is set up around the expected landing point, and once more when that point is certain
  if(P.y<1600&&fall.stage===0){fall.stage=1;wald.build(P.x+P.vx*22,P.z+P.vz*22,false);}
  if(P.y<430&&fall.stage===1){fall.stage=2;wald.build(P.x+P.vx*6,P.z+P.vz*6);}
  if(fall.stage>0)wald.grow((1600-P.y)/350+.3);
 }
 function impact(){P.mode='dead';deadAt=performance.now();ton.impact(landAt(P.x,P.z).water);black.style.transition='none';black.style.opacity=1;white.style.opacity=0;}
 // One step of play: input {forward,right,run,jump}; look comes from the game (player.yaw/pitch).
 function move(dt,input,look){
  if(!active||phase!=='ready')return;
  if(P.mode!=='dead'){P.yaw=look.yaw;P.pitch=clamp(look.pitch,-1.5,1.5);}
  time+=dt;running=!!input.run;
  if(P.mode==='walk')walk(dt,input);else if(P.mode==='fall')falling(dt,input);
  if(P.y>ALT-600)weg.update(weg.locate(P.x,P.z));
  if(P.mode==='dead'&&!deathSent&&performance.now()-deadAt>1100){deathSent=true;onDeath?.('Du bist aus 13 000 m Höhe gestürzt.');}
 }
 function jump(){if(active&&P.mode==='walk'&&P.grounded){jumpWanted=true;return true;}return false;}
 // Draws the level to the canvas; dt is 0 while paused (the picture stands, the sound is held).
 // v131: masked(scene, camera, begin, end), if given, may draw it in its place (the gas mask); true: it did.
 function render(dt,playing,soundEnabled,masked=null){
  if(!active||phase!=='ready')return;
  const size=renderer.getDrawingBufferSize(new THREE.Vector2());if(size.y>0&&Math.abs(camera.aspect-size.x/size.y)>1e-4){camera.aspect=size.x/size.y;camera.updateProjectionMatrix();}
  const eye=P.y+EYE;camY=P.mode==='walk'&&P.grounded&&Math.abs(eye-camY)<1?camY+(eye-camY)*(1-Math.exp(-dt*14)):eye;
  let roll=0,pitch=P.pitch,shx=0,shy=0;
  if(P.mode==='fall'){
   const a=air(P.y),v=Math.hypot(P.vx,P.vy,P.vz),q=clamp(a.rho*v*v/(RHO0*VT0*VT0),0,1.3),A=Math.exp(-fall.t/5);
   roll=Math.sin(fall.t*2.1)*.5*A+Math.sin(time*31)*.006*q+Math.sin(time*.9)*.05;pitch=clamp(P.pitch+Math.sin(fall.t*1.6+1)*.35*A,-1.55,1.55);
   if(dt>0){shx=(Math.random()-.5)*.02*q;shy=(Math.random()-.5)*.02*q;}
   const fov=67+13*clamp(v/110,0,1);if(Math.abs(fov-fall.fov)>.05){fall.fov+=(fov-fall.fov)*(1-Math.exp(-dt*2));camera.fov=fall.fov;camera.updateProjectionMatrix();}
  }
  camera.position.set(P.x+shx,camY+shy,P.z);camera.rotation.set(pitch,P.yaw,roll);camera.updateMatrixWorld();
  light(camera,P.x,P.y,P.z,P.mode==='fall');
  white.style.opacity=P.mode!=='dead'&&camera.position.y<4800?wolken.immersion(camera.position).toFixed(3):0;
  // sound: the air moving past the head, from the west southwest at jet stream level, plus one's own motion
  const want=playing&&soundEnabled&&P.mode!=='dead';
  if(ton.ready){
   if(want!==soundOn){soundOn=want;try{want?ton.context.resume():ton.context.suspend();}catch(e){}}
   if(want){const w=SET.wind*(1+.12*Math.sin(time/37)+.06*Math.sin(time/11+1)),e=camera.matrixWorld.elements,moving=P.mode==='fall'||P.mode==='walk';
    const rel=[WIND[0]*w-(moving?P.vx:0),-(P.mode==='fall'?P.vy:0),WIND[1]*w-(moving?P.vz:0)];
    ton.update(dt,{right:[e[0],e[1],e[2]],rel,rho:air(P.y).rho,mode:P.mode,pathDist:Math.hypot(weg.lateral(P.x,P.z),ALT-P.y),yawRel:P.yaw+weg.th,running:P.mode==='walk'&&P.grounded&&running&&Math.hypot(P.vx,P.vz)>4,breath:true,on:true});}
  }
  if(P.mode==='dead')return;
  renderer.setRenderTarget(null);if(masked?.(scene,camera,begin,end))return;
  begin();renderer.render(scene,camera);end();
 }
 // Compiles the level's programs behind a loading bar: one draw of the way from its start.
 function warm(){if(phase!=='ready')return;const pose=weg.pose(0,.5),cam=camera;cam.position.set(pose.x,ALT+EYE,pose.z);cam.rotation.set(-.06,-START.th,0);cam.updateMatrixWorld();weg.update(0);light(cam,pose.x,ALT,pose.z,false);begin();const t=renderer.getRenderTarget();renderer.setRenderTarget(null);renderer.render(scene,cam);renderer.setRenderTarget(t);end();}
 // The first pose on the way, looking along it (for the debug jump).
 function startPose(){return{x:START.x+fx*1.5,z:START.z+fz*1.5,yaw:-START.th,pitch:-.06};}
 function volume(v){if(ton?.ready)ton.volume(v);}
 return{load,enter,reset,move,jump,render,warm,beforeView,afterView,startPose,volume,to,ALT,
  get phase(){return phase;},get ready(){return phase==='ready';},get error(){return error;},get active(){return active;},get scene(){return scene;},get camera(){return camera;},
  get state(){return{phase,active,mode:P.mode,x:P.x,y:P.y,z:P.z,grounded:P.grounded,fallTime:fall.t,v:Math.hypot(P.vx,P.vy,P.vz)};},
  // test hook: step off the edge (the station's J)
  stepOff(){if(!active||P.mode!=='walk')return;const s=weg.width/2+.6,d=weg.deckAt(P.x,P.z),side=d&&d.lat<0?-1:1;P.x+=Math.cos(weg.th)*s*side;P.z+=Math.sin(weg.th)*s*side;P.grounded=false;},
  // test hook: into the fall at height h, at the speed one has there
  fallFrom(h){if(!active||P.mode==='dead')return;const a=air(h),vt=VT0*Math.sqrt(RHO0/a.rho);Object.assign(P,{mode:'fall',y:h,vx:0,vz:0,vy:-vt,grounded:false});fall.t=60;fall.vmax=vt;fall.stage=0;},
  tick(dt,n){const input={forward:0,right:0,run:false};for(let i=0;i<n&&active;i++){if(P.mode==='walk')walk(dt,input);else if(P.mode==='fall')falling(dt,input);}}};
}
window.NovaTaevatee={create};
})();
