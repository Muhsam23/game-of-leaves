// v118: the road and the car on the far (east) side of the bridge, as in the end credits (escape-ending.js,
// ending-car.js; since v119 escape-ending-v6.js, ending-car-v6.js). The game begins just after the player has left the car and crossed the bridge; whoever
// turns back finds the sedan parked on the sandy road, 18 m past the east end of the bridge and facing away
// from it, the road running on to the edge of the world. E at the car opens the driver's door and drives to
// Päikeselinn (game.js carTravel). The vegetation keeps clear of it (landmarks.js bridgeReserved).
(() => {
'use strict';
function create(THREE,scene,{bridge,walkHeight,sand,xmax,atlas=null}){
 const group=new THREE.Group();group.name='StrasseUndAuto';scene.add(group);
 const z=bridge.z,start=bridge.x1+.15,end=xmax-3,W=2.5,n=Math.ceil(end-start);
 // the road: a sandy ribbon five metres wide following the ground, as in the credits
 {const p=[],uv=[],ix=[];
  for(let i=0;i<=n;i++){const x=start+(end-start)*i/n;for(const s of [-W,W]){p.push(x,walkHeight(x,z+s)+.035,z+s);uv.push((s+W)/(2*W),i*(end-start)/n*.24);}
   if(i<n){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  if(sand){sand.wrapS=sand.wrapT=THREE.RepeatWrapping;}
  const road=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x5b6056,map:sand||null,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));road.name='Sandstrasse';road.receiveShadow=true;group.add(road);}
 // white-capped posts along both sides every 18 m, from 30 m past the bridge
 {const post=new THREE.MeshLambertMaterial({color:0x74766d}),cap=new THREE.MeshLambertMaterial({color:0x111915}),eye=new THREE.MeshBasicMaterial({color:0x515449}),unit=new THREE.BoxGeometry(1,1,1);
  const box=(w,h,d,x,y,zz,m)=>{const o=new THREE.Mesh(unit,m);o.scale.set(w,h,d);o.position.set(x,y,zz);o.castShadow=true;group.add(o);};
  for(let x=bridge.x1+30;x<end-2;x+=18)for(const s of [-3.1,3.1]){const y=walkHeight(x,z+s);box(.10,.78,.10,x,y+.39,z+s,post);box(.115,.17,.115,x,y+.62,z+s,cap);box(.015,.065,.075,x-.06,y+.63,z+s,eye);}}
 // the sedan, front to the east. v119: the Blender sedan of the new credits (ending-car-v6.js, photo
 // atlas), the box car of v118 only as a fallback.
 const C6=window.NovaEndingCarV6&&atlas?window.NovaEndingCarV6(THREE,atlas):null,{car,door}=C6||window.NovaEndingCar(THREE),cx=bridge.x1+18;
 const hb=walkHeight(cx-2,z),hf=walkHeight(cx+2,z);
 car.position.set(cx,(hb+hf)/2+.035,z);car.rotation.order='YXZ';car.rotation.set(Math.atan2(hf-hb,4.15),-Math.PI/2,0);
 car.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});group.add(car);
 const centre=new THREE.Vector3(cx,car.position.y+.85,z),to=new THREE.Vector3();
 let opening=0,openT=0;
 // looking at the car from within 3.4 m (the faint "e" appears)
 function target(eye,look){to.subVectors(centre,eye);const d=to.length();if(d>3.4)return null;to.multiplyScalar(1/Math.max(d,.001));return to.dot(look)>(d<2.2?.45:.72)?{kind:'car',name:'Auto',x:cx,z}:null;}
 // the body as an obstacle: 4.3 x 1.8 m around its middle
 function blocked(x,zz,r=.3){return Math.abs(x-cx)<2.15+r&&Math.abs(zz-z)<.9+r;}
 function open(){opening=1;openT=0;}
 function update(dt){if(!opening&&door.rotation.y===0)return;openT+=dt;const t=opening?Math.min(1,openT/.55):Math.max(0,1-openT/.4);door.rotation.y=-1.12*t*t*(3-2*t);}
 function close(){opening=0;openT=0;door.rotation.y=0;}
 return{group,car,target,blocked,open,close,update,position:{x:cx,z},road:{x0:start,x1:end,z,halfWidth:W},lamp:C6?C6.lamp:null};
}
window.NovaBridgeCar={create};
})();
