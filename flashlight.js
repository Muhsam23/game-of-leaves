// A run-local, physical torch. Its pickup and beam share the active world.
(() => {
'use strict';
function create(THREE,scene,factory,blocked=()=>false,texture=null){
 const candidates=factory.plants.filter(p=>p.support==='factory-floor'&&p.x<-154&&p.z<198).map(p=>({x:p.x+.7,z:p.z+.65}));
 candidates.push({x:-169,z:185});candidates.sort((a,b)=>Math.hypot(a.x+169,a.z-185)-Math.hypot(b.x+169,b.z-185));
 const place=candidates.find(p=>!blocked(p.x,p.z,factory.floor));if(!place)throw Error('No clear floor by the factory plants for the torch.');
 // v117: a second torch lies just inside the factory entrance (the gap in the north facade,
 // x -151 … -139 at z 224). Either one is the same torch: taking one clears both.
 const entrance=[[-148.2,221.3],[-148.9,220.4],[-141.6,221.3],[-147,219.6],[-142.6,219.9]].map(([x,z])=>({x,z})).find(p=>!blocked(p.x,p.z,factory.floor));
 // v120: the torch is a Soviet two-cell metal torch built from photographs (Wikimedia Commons, Dmitry G.,
 // CC BY-SA 3.0, see TASCHENLAMPE_CREDITS.txt): a ribbed chrome tube with slide switch and wire loop, a
 // mauve plastic head flaring to a red bezel, the chrome reflector behind it, the stamped tail cap. One photo
 // atlas (assets/taschenlampe-ussr-atlas.webp): the tube unrolled from a side view, the round parts face on.
 // About 20 cm long in life; drawn at 1.35 so it can still be found on the factory floor.
 const pickups=[],SCALE=1.35,atlas=texture?texture('taschenlampe-ussr-atlas.webp',true):null;
 const photo=new THREE.MeshLambertMaterial({map:atlas,color:atlas?0xffffff:0x8f9188}),wire=new THREE.MeshLambertMaterial({color:0x8d8e86});
 // UV helpers into the atlas (1024 x 512): tube band on top, round parts below.
 const A={tube:(t,a)=>[.004+t*.992,1-.5*a],cap:[128,384,124],refl:[384,384,124],ring:[640,384,124],mauve:[768,256,1024,384],knob:[768,384,1024,512]};
 const disc=([cx,cy,r],x,y)=>[(cx+x*r)/1024,1-(cy-y*r)/512];
 // a ring strip of the surface between (z0,r0) and (z1,r1); uv(angle 0..1, t 0..1)
 function band(prof,uv,seg=28){
  const pos=[],uvs=[],idx=[];
  for(let j=0;j<prof.length;j++)for(let i=0;i<=seg;i++){const a=i/seg,th=a*Math.PI*2,[z,r]=prof[j];pos.push(r*Math.sin(th),r*Math.cos(th),z);uvs.push(...uv(a,j/(prof.length-1),r,th));}
  for(let j=0;j<prof.length-1;j++)for(let i=0;i<seg;i++){const p=j*(seg+1)+i,q=p+seg+1;idx.push(p,q,p+1,p+1,q,q+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 // a flat round face at z, facing +z (front) or -z (back), textured from a round part of the atlas
 function face(z,r,part,front,inner=0,seg=28){
  const pos=[],uvs=[],idx=[];const rings=inner>0?[inner,r]:[0,r];
  for(const rr of rings)for(let i=0;i<=seg;i++){const th=i/seg*Math.PI*2,x=Math.sin(th),y=Math.cos(th);pos.push(rr*x,rr*y,z);const k=rr/r;uvs.push(...disc(part,(front?x:-x)*k,y*k));}
  for(let i=0;i<seg;i++){const p=i,q=i+seg+1;if(front)idx.push(p,p+1,q,p+1,q+1,q);else idx.push(p,q,p+1,p+1,q,q+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 const patch=([x0,y0,x1,y1],u,v)=>[(x0+u*(x1-x0))/1024,1-(y0+v*(y1-y0))/512];
 const Z0=-.075,Z1=.066;   // the metal tube, tail to head
 const parts=[
  band([[Z0-.003,.0186],[Z0,.0193]],(a,t)=>A.tube(0,a)),
  band([[Z0,.0193],[Z1,.0193]],(a,t)=>A.tube(t,a)),
  face(Z0-.003,.0186,A.cap,false),
  // the plastic head: a short collar, then the flare to the bezel
  band([[Z1-.004,.0205],[.080,.0222],[.097,.0236],[.106,.0262],[.114,.0298],[.120,.0325],[.124,.0336]],(a,t)=>patch(A.mauve,Math.abs(a*2-1),t)),
  // the red bezel: its rim and its face (a ring), the reflector a little behind it
  band([[.124,.0338],[.1315,.0338]],(a,t,r,th)=>disc(A.ring,Math.sin(th)*.925,Math.cos(th)*.925)),
  face(.1315,.0338,A.ring,true,.0287),
  band([[.1315,.0287],[.128,.0287]],(a,t,r,th)=>disc(A.ring,Math.sin(th)*.86,Math.cos(th)*.86)),
  face(.128,.0287,A.refl,true)
 ];
 function torch(at,id,name,yaw){
  const root=new THREE.Group();root.name=name;root.position.set(at.x,factory.floor,at.z);root.rotation.y=yaw;scene.add(root);
  // it lies on the bezel and the tail cap, so the head stands a little higher
  const tilt=new THREE.Group();tilt.scale.setScalar(SCALE);tilt.position.y=.0262*SCALE;tilt.rotation.x=-Math.atan2(.0338-.0186,.2065);root.add(tilt);
  for(const g of parts){const m=new THREE.Mesh(g,photo);m.castShadow=true;m.receiveShadow=true;tilt.add(m);}
  // the slide switch on top of the tube
  const knobGeo=new THREE.BoxGeometry(.011,.0045,.036),uv=knobGeo.attributes.uv;for(let i=0;i<uv.count;i++){const [u,v]=patch(A.knob,uv.getX(i),1-uv.getY(i));uv.setXY(i,u,v);}
  const knob=new THREE.Mesh(knobGeo,photo);knob.position.set(0,.0205,.005);knob.castShadow=true;tilt.add(knob);
  // the wire loop at the tail
  const loop=new THREE.Mesh(new THREE.TorusGeometry(.0085,.0009,5,12,Math.PI),wire);loop.rotation.set(-Math.PI/2,0,0);loop.position.set(0,.004,Z0-.003);loop.castShadow=true;tilt.add(loop);
  const p={kind:'flashlight',id,...at,y:factory.floor};Object.defineProperty(p,'root',{value:root});pickups.push(p);return p;
 }
 const pickup=torch(place,'flashlight','Taschenlampe · Fabrik hinten links',.64),root=pickup.root;
 if(entrance)torch(entrance,'flashlight-entrance','Taschenlampe · Fabrikeingang',-1.9);
 const light=new THREE.SpotLight(0xffe5ae,0,48,Math.PI/7,.55,1.35);light.name='Taschenlampenstrahl';light.castShadow=true;light.shadow.mapSize.set(512,512);light.shadow.camera.near=.15;light.shadow.camera.far=48;light.shadow.bias=-.00025;light.shadow.normalBias=.015;
 const direction=new THREE.Vector3(),right=new THREE.Vector3();let owned=false,on=false;
 function target(eye,look,player){if(owned)return null;for(const p of pickups){const v=new THREE.Vector3(p.x-eye.x,p.y+.045-eye.y,p.z-eye.z),d=v.length();if(d<3&&Math.abs(player.walkY-p.y)<1&&v.dot(look)/Math.max(.001,d)>.94)return p;}return null;}
 const show=on=>{for(const p of pickups)p.root.visible=on;};
 function collect(){if(owned)return false;owned=true;on=false;show(false);return true;}
 function toggle(){if(!owned)return false;on=!on;return on;}
 function update(world,eye,active){
  light.intensity=owned&&on&&active?3.4:0;light.visible=light.intensity>0;if(!light.visible)return;
  if(light.parent!==world){world.add(light);world.add(light.target);}
  eye.getWorldDirection(direction);right.set(1,0,0).applyQuaternion(eye.quaternion);light.position.copy(eye.position).addScaledVector(right,.14);light.position.y-=.10;light.target.position.copy(eye.position).addScaledVector(direction,32);light.target.updateMatrixWorld(true);light.updateMatrixWorld(true);
 }
 function reset(){owned=on=false;show(true);light.intensity=0;light.visible=false;}
 // v108: restore a saved game.
 function restore(s){reset();if(s?.owned){owned=true;show(false);on=!!s.on;}}
 reset();return{pickup,pickups,root,light,target,collect,toggle,update,reset,restore,get state(){return{owned,on,position:{x:pickup.x,y:pickup.y,z:pickup.z}};}};
}
window.NovaFlashlight={create};
})();
