// v118: a single lantern that burns at night: the one from the end credits (escape-ending.js: a wooden pole,
// an iron arm, a dark housing with warm glass, a point light of .65 over 18 m and a soft glow), standing where
// it stands there: beside the parked car past the east end of the bridge (game.js LANTERN). In the day it is off.
// The night fog hides everything beyond some 40 m, so from far away (the factory is about 650 m off) the
// lantern would be gone, and the forest between would hide even a real light. Seen from afar it shows as
// the faint warm glow a lamp makes in mist, some 36 m wide around a point 6 m above it, dimmer the further
// away: drawn in its direction (until v120 12 m in front of the eye, so only what was that near covered it and
// it shone through every tree further off; since v121 46 m away, behind all the night fog still shows, so
// trees cover it); hills cover it when the ground rises above the line to it (checked a few times a second,
// from 8 m past the eye on, so the grass at your feet does not count),
// and inside the factory (indoors) it is not there.
// v120: all of it smaller and dimmer, the user found it too big: the far glow is now a small warm point
// (its own tight texture, 9 m wide at 90 m shrinking to 5 m at the factory, i.e. a few pixels there, at about
// a third of the strength), the glow at the lamp and the light it throws a little smaller.
(() => {
'use strict';
function create(THREE,scene,{x,z,ground,yaw=0,height=null,lamp=null}){
 const group=new THREE.Group();group.name='NachtLaterne';group.position.set(x,ground,z);group.rotation.y=yaw;scene.add(group);
 const lambert=color=>new THREE.MeshLambertMaterial({color}),box=(w,h,d,px,py,pz,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(px,py,pz);o.castShadow=true;group.add(o);return o;};
 // v119: the lantern of the new credits (ending-car-v6.js: wooden pole on a concrete foot, arm and
 // lamp head from Blender, photo atlas); the box lantern of v118 only as a fallback.
 const L6=lamp?lamp():null,lens=L6?L6.lensAt.clone():new THREE.Vector3(-.5,5.10,0);let glass,glassOff,glassOn;
 if(L6){group.add(L6.group);L6.group.traverse(o=>{if(o.isMesh)o.castShadow=true;});glass=L6.lens;glassOff=glass.color.clone();glassOn=new THREE.Color(1.8,1.64,1.14);}
 else{const wood=lambert(0x6f6a56),iron=lambert(0x485450),dark=lambert(0x111915);glass=new THREE.MeshBasicMaterial({color:0x3b3e32});glassOff=new THREE.Color(0x3b3e32);glassOn=new THREE.Color(0xf9dea1);
  box(.17,5.6,.17,0,2.8,0,wood);box(.8,.1,.12,-.3,5.3,0,iron);box(.46,.13,.30,-.5,5.18,0,dark);
  const pane=box(.32,.03,.20,-.5,5.10,0,glass);pane.castShadow=false;}
 const tex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,'rgba(255,242,199,.9)');r.addColorStop(.18,'rgba(240,227,177,.18)');r.addColorStop(1,'rgba(240,227,177,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;})();
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:0xffdda0,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));glow.position.set(lens.x,lens.y-.04,lens.z);glow.scale.set(L6?.85:.8,L6?.85:.8,1);group.add(glow);
 // the far glow: no fog, in the scene itself, moved in front of the eye each frame
 const pointTex=(()=>{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d'),r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'rgba(255,240,205,1)');r.addColorStop(.22,'rgba(255,228,180,.55)');r.addColorStop(.55,'rgba(240,215,170,.1)');r.addColorStop(1,'rgba(240,215,170,0)');g.fillStyle=r;g.fillRect(0,0,32,32);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;})();
 const beacon=new THREE.Sprite(new THREE.SpriteMaterial({map:pointTex,color:0xffd69b,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,opacity:0}));beacon.name='LaternenSchein';beacon.renderOrder=2;beacon.visible=false;scene.add(beacon);
 // v120: the light is always there (dark by day) and hangs in the scene itself, not in the lantern group
 // (which is hidden at night while one is in a side world). three.js builds every material's program for
 // the number of lights in view: a light that came and went (day/night, the group hidden) made the
 // whole forest compile again, at the start (~45 programs right after loading) and at nightfall (~100).
 const light=new THREE.PointLight(0xffd69b,0,14,2);light.name='Laternenlicht';light.position.set(lens.x,lens.y-.25,lens.z);group.add(light);group.updateMatrixWorld(true);scene.attach(light);
 const at=new THREE.Vector3(),dome=new THREE.Vector3(),dir=new THREE.Vector3(),smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
 let on=false,clear=1,clearT=0;const FAR=46;
 // the ground between the eye and the glow (height(x,z) of the terrain), sampled along the line
 function terrainClear(from,to,d){if(!height)return 1;let worst=-1e9;const f0=Math.min(.5,8/d);for(let i=1;i<48;i++){const f=f0+(1-f0)*i/48,px=from.x+(to.x-from.x)*f,pz=from.z+(to.z-from.z)*f,py=from.y+(to.y-from.y)*f;worst=Math.max(worst,height(px,pz)-py);}return 1-smooth(-.3,.7,worst);}
 function update(camera,night,active=true,dt=.016,indoors=false){
  const lit=night&&active;if(lit!==on){on=lit;glass.color.copy(on?glassOn:glassOff);}
  light.intensity=on?.5:0;glow.visible=on;group.visible=active||!night;
  if(!on||indoors){beacon.visible=false;if(!on)return;}
  glow.getWorldPosition(at);dome.copy(at);dome.y+=1.5;dir.subVectors(dome,camera.position);const d=dir.length();
  clearT-=dt;if(clearT<=0){clearT=.35;clear=d>60?terrainClear(camera.position,dome,d):1;}
  // near: the real glow in the fog; from about 35 m on the far glow takes over, fading with distance
  const fade=indoors?0:smooth(32,90,d)*clear*(.42-.12*smooth(90,650,d));beacon.visible=fade>.005;if(!beacon.visible)return;
  // v121: the far glow stood 12 m before the eye, so it lay over every trunk further away than that and
  // seemed to shine through the trees. It now stands FAR m away (or at the lamp when that is nearer), behind
  // everything the night fog still shows (at 46 m the fog has swallowed all of it), so each tree, bough and
  // rise of the ground on the line to the lamp covers it, pixel by pixel; its size on screen stays the same.
  const placed=Math.min(d,FAR);beacon.position.copy(camera.position).addScaledVector(dir,placed/d);
  beacon.scale.setScalar((9-4*smooth(90,650,d))*placed/d);beacon.material.opacity=fade;
 }
 return{group,light,update,position:{x,z,y:ground+lens.y-.04},get on(){return on;},get glowState(){return{visible:beacon.visible,opacity:+beacon.material.opacity.toFixed(3),clear:+clear.toFixed(2)};}};
}
window.NovaNightLantern={create};
})();
