// v122: Xen, the author's "Xen_Testumgebung" (assets/xen/xen.html with its own three.js, textures and the
// Saturn track from assets/audio), run in a frame of its own over the game's canvas. It is reached through
// doors that stand free in the landscape of Päikeselinn (doors() below, game.js); each door leads to a Xen of
// its own seed. The game keeps the keys, the mouse and the menu: each frame it hands the frame the look and
// the held keys, and its menu stops the frame and its music. The level's own menu, readouts and test keys
// stay unused. Behind the start in Xen stands a door like the one one came through; E there leads back.
(() => {
'use strict';
const HTML='assets/xen/xen.html',MUSIC='assets/audio/saturn.mp3',DOOR='assets/regenbogenhaus-tuer.jpg';
const asset=p=>window.NOVA_ASSET_DATA?.[p]||p;
const MOVE=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];

function level(){
 let frame=null,api=null,active=false,html=null,htmlLoading=null,failed=null,exit=null,running=false,volumes='';
 function source(){
  if(html)return Promise.resolve(html);
  if(!htmlLoading)htmlLoading=(window.NovaLoadRetry?.fetch||fetch)(asset(HTML)).then(r=>{if(!r.ok)throw new Error('Xen: '+r.status);return r.text();}).then(t=>html=t);
  return htmlLoading;
 }
 // Opens the frame (hidden until show()); its world loads in the background.
 function open(seed){
  close();active=true;failed=null;
  window.NovaXenSeed=seed;window.NovaXenMusic=asset(MUSIC);
  source().then(text=>{
   if(!active||frame)return;
   const head='<script>window.XEN_EMBEDDED=1;try{window.XEN_SEED=parent.NovaXenSeed;window.XEN_MUSIC=parent.NovaXenMusic;}catch(e){}</'+'script>'
    +'<style>#menu,#menuButton,#loading,#hud,#hint,#toast,#mobile,#shade,#reticle{display:none!important}html,body{cursor:none}</style>';
   frame=document.createElement('iframe');frame.id='xenFrame';frame.title='Xen';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.setAttribute('allow','autoplay');
   frame.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;border:0;margin:0;padding:0;z-index:1;pointer-events:none;opacity:0;background:#000';
   frame.srcdoc=text.replace('<head>','<head>'+head);document.body.appendChild(frame);
  }).catch(e=>{failed=e;console.warn(e);});
 }
 function game(){try{return frame?.contentWindow?.XenGame||null;}catch(e){return null;}}
 function progress(){const g=game();if(!g)return 0;const p=g.progress();return p.ready?1:p.total?Math.min(.95,p.done/p.total):.03;}
 function ready(){const g=game();return !!g&&g.progress().ready;}
 // After loading: the door back, then the frame is shown.
 function show(){api=game();if(!api)return false;if(!exit)exit=api.placeExitDoor(asset(DOOR));frame.style.opacity=1;return true;}
 function close(){
  active=false;running=false;api=null;exit=null;volumes='';
  if(frame){try{const g=frame.contentWindow?.XenGame;if(g){g.afterRender=null;g.stop();}}catch(e){}frame.remove();frame=null;}
 }
 // One frame of the game: look, held keys, run, volumes, and whether the level runs at all.
 function update({yaw,pitch,keys,run,live,volume,music}){
  if(!api)return;
  // The level also stops itself (its own blur and pointer-lock handlers): it is started again while the game runs.
  if(live){if(!api.running)api.start();}else if(running||api.running)api.stop();running=live;
  api.view(yaw,pitch);for(const code of MOVE)api.keys[code]=live&&keys.has(code);api.keys.ShiftLeft=live&&run;
  const v=volume.toFixed(2)+'/'+music.toFixed(2);if(v!==volumes){volumes=v;api.volumes(volume,music);}
 }
 // Walking into the door back (its leaf stands across z at exit.z) is the same as opening it.
 function touchExit(){const f=api?.feet;return !!(f&&exit&&Math.abs(f.z-exit.z)<.32&&Math.abs(f.x-exit.x)<.5&&Math.abs(f.y-exit.y)<2.5);}
 function nearExit(){const f=api?.feet;return !!(f&&exit&&Math.hypot(f.x-exit.x,f.z-exit.z)<1.9&&Math.abs(f.y-exit.y)<2.5);}
 return{open,close,show,update,progress,ready,nearExit,touchExit,
  use(){api?.use();},jump(){api?.jump();},lamp(){api?.lamp();},
  // v127: fn(canvas) is called right after each Xen picture (game.js runs the mushroom effects over it); null stops it.
  capture(fn){if(api&&api.afterRender!==(fn||null))api.afterRender=fn||null;},
  get feet(){return api?.feet||null;},
  get interaction(){return !!api?.interaction;},get active(){return active;},get shown(){return !!api;},get failed(){return failed;},
  get state(){const g=game();return{active,shown:!!api,running,ready:!!g&&g.progress().ready,progress:g?g.progress():null,feet:g?.feet||null,exit,near:nearExit()};}};
}

// Doors standing free in the landscape of Päikeselinn: in a little under half of the town's 48 m squares, on
// even ground with room around, drawn anew (true chance) on every visit. The leaf is the photographed door of
// the rainbow house, in a white frame.
function doors(THREE){
 const CH=48,R=2,CHANCE=.45;
 const tex=new THREE.TextureLoader().load(asset(DOOR));tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
 const leafMat=new THREE.MeshLambertMaterial({map:tex}),trimMat=new THREE.MeshLambertMaterial({color:0xf3f3ef});
 const leafGeo=new THREE.BoxGeometry(1,2.1,.05),frameGeo=[[-.56,1.07,.1,2.15],[.56,1.07,.1,2.15],[0,2.16,1.22,.1]].map(([x,y,w,h])=>new THREE.BoxGeometry(w,h,.09).translate(x,y,0));
 let plan=new Map(),shown=new Map(),scene=null,forced=null;
 const random=()=>(window.NovaBackroomDoors?.trueRandom||Math.random)();
 function fits(world,x,z){
  const edge=world.P?.edge;if(edge&&(x<2||z<2||x>edge-2||z>edge-2))return null;
  const y=world.surfaceAt(x,z);if(!Number.isFinite(y)||y<-.5||y>30)return null;
  for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[.8,.8],[-.8,-.8],[.8,-.8],[-.8,.8]]){const h=world.surfaceAt(x+dx,z+dz);if(!Number.isFinite(h)||Math.abs(h-y)>.2||world.blocked(x+dx,z+dz,y))return null;}
  return y;
 }
 function decide(world,cx,cz){
  const key=cx+','+cz;if(plan.has(key))return plan.get(key);
  let spec=null;
  if(random()<CHANCE)for(let i=0;i<16&&!spec;i++){const x=cx*CH+5+random()*(CH-10),z=cz*CH+5+random()*(CH-10),y=fits(world,x,z);if(y!==null)spec={x,y,z,yaw:random()*Math.PI*2,seed:'XEN-'+Math.floor(random()*2176782336).toString(36).toUpperCase()};}
  plan.set(key,spec);return spec;
 }
 function build(spec){const g=new THREE.Group();g.name='Xen-Tür';const leaf=new THREE.Mesh(leafGeo,leafMat);leaf.position.y=1.05;g.add(leaf);for(const f of frameGeo)g.add(new THREE.Mesh(f,trimMat));g.position.set(spec.x,spec.y,spec.z);g.rotation.y=spec.yaw;g.updateMatrixWorld(true);return g;}
 function add(key,spec){const v=spec?{spec,group:build(spec)}:null;if(v)scene.add(v.group);shown.set(key,v);}
 // Only squares the town has built are decided (their solids are known then).
 function update(world,px,pz){
  if(scene!==world.scene){reset();scene=world.scene;}
  const pcx=Math.floor(px/CH),pcz=Math.floor(pz/CH);
  for(let dz=-R;dz<=R;dz++)for(let dx=-R;dx<=R;dx++){const cx=pcx+dx,cz=pcz+dz,key=cx+','+cz;if(shown.has(key)||!world.chunks.has(key))continue;add(key,decide(world,cx,cz));}
  for(const [key,v] of shown){if(key.startsWith('f'))continue;const [cx,cz]=key.split(',').map(Number);if(Math.abs(cx-pcx)>R+1||Math.abs(cz-pcz)>R+1){if(v)scene.remove(v.group);shown.delete(key);}}
 }
 // The door in reach and in front of the eye.
 function target(px,pz,dx,dz){let best=null,bd=1.9;for(const v of shown.values()){if(!v)continue;const s=v.spec,ex=s.x-px,ez=s.z-pz,d=Math.hypot(ex,ez);if(d<bd&&(d<.5||(ex*dx+ez*dz)/d>.3)){bd=d;best=s;}}return best;}
 // Walking into a leaf (either side) opens it like E.
 function touch(px,pz){for(const v of shown.values()){if(!v)continue;const s=v.spec,ex=px-s.x,ez=pz-s.z,sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);if(Math.abs(ex*sn+ez*cs)<.32&&Math.abs(ex*cs-ez*sn)<.5)return s;}return null;}
 // Debug: a door a few metres ahead.
 function force(world,px,pz,yaw){
  if(scene!==world.scene){reset();scene=world.scene;}
  let at=null;for(let d=1.5;d<8&&!at;d+=.3){const x=px-Math.sin(yaw)*d,z=pz-Math.cos(yaw)*d,y=fits(world,x,z);if(y!==null)at={x,y,z};}
  if(!at){const x=px-Math.sin(yaw)*1.5,z=pz-Math.cos(yaw)*1.5;at={x,z,y:world.surfaceAt(x,z)};}
  const spec={...at,yaw,seed:'XEN-1998'};add('f'+(forced=(forced||0)+1),spec);return spec;
 }
 function reset(){for(const v of shown.values())if(v)v.group.parent?.remove(v.group);shown.clear();plan.clear();scene=null;}
 return{update,target,touch,force,reset,get count(){let n=0;for(const v of shown.values())if(v)n++;return n;},get list(){return[...shown.values()].filter(Boolean).map(v=>v.spec);}};
}
window.NovaXen={level,doors};
})();
