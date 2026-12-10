/* Unreal Nova 2000 · Taevatee. A plain straight concrete walkway: slabs in a row, nothing holding them up. */
(() => {
'use strict';
const L=3,CHUNK=16,WIDTH=1.0,THICK=.18,JOINT=.012;
function create({THREE,scene,textures,renderer,altitude=13000,start={x:0,z:0,th:0}}){
 const map=textures.concrete;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.encoding=THREE.sRGBEncoding;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());map.needsUpdate=true;
 const material=new THREE.MeshLambertMaterial({map});
 const fx=Math.sin(start.th),fz=-Math.cos(start.th),rx=Math.cos(start.th),rz=Math.sin(start.th);
 // one chunk of slabs, reused for every stretch of the way
 const P=[],N=[],UV=[],I=[];
 function quad(a,b,c,d,n,ua,ub,uc,ud){const o=P.length/3;P.push(...a,...b,...c,...d);for(let i=0;i<4;i++)N.push(...n);UV.push(...ua,...ub,...uc,...ud);I.push(o,o+1,o+2,o,o+2,o+3);}
 for(let i=0;i<CHUNK;i++){
  const z0=-(i*L+JOINT),z1=-((i+1)*L-JOINT),w=WIDTH/2,t=-THICK,u0=(i*.37)%1,v0=i*L/2.4,v1=(i+1)*L/2.4,uw=WIDTH/2.4;
  quad([-w,0,z0],[w,0,z0],[w,0,z1],[-w,0,z1],[0,1,0],[u0,v0],[u0+uw,v0],[u0+uw,v1],[u0,v1]);
  quad([-w,t,z1],[w,t,z1],[w,t,z0],[-w,t,z0],[0,-1,0],[u0,v1],[u0+uw,v1],[u0+uw,v0],[u0,v0]);
  quad([-w,0,z0],[-w,0,z1],[-w,t,z1],[-w,t,z0],[-1,0,0],[v0,.08],[v1,.08],[v1,0],[v0,0]);
  quad([w,0,z1],[w,0,z0],[w,t,z0],[w,t,z1],[1,0,0],[v1,.08],[v0,.08],[v0,0],[v1,0]);
  quad([w,0,z0],[-w,0,z0],[-w,t,z0],[w,t,z0],[0,0,1],[uw,.08],[0,.08],[0,0],[uw,0]);
  quad([-w,0,z1],[w,0,z1],[w,t,z1],[-w,t,z1],[0,0,-1],[0,.08],[uw,.08],[uw,0],[0,0]);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));geometry.setIndex(I);geometry.computeBoundingSphere();
 const group=new THREE.Group();group.name='Taevatee';scene.add(group);
 const chunks=new Map();
 function update(k,radius=34){
  const c0=Math.floor(k/CHUNK);
  for(let ci=c0-radius;ci<=c0+radius;ci++)if(!chunks.has(ci)){
   const m=new THREE.Mesh(geometry,material),s=ci*CHUNK*L;m.position.set(start.x+fx*s,altitude,start.z+fz*s);m.rotation.y=-start.th;m.castShadow=m.receiveShadow=true;group.add(m);chunks.set(ci,m);
  }
  for(const[ci,m]of chunks)if(Math.abs(ci-c0)>radius+2){group.remove(m);chunks.delete(ci);}
 }
 // feet position to slab: along is metres from the start, lat metres to the right of the centre line
 function along(x,z){return(x-start.x)*fx+(z-start.z)*fz;}
 function deckAt(x,z){
  const s=along(x,z),lat=(x-start.x)*rx+(z-start.z)*rz;
  if(Math.abs(lat)>WIDTH/2+.05)return null;
  return{y:altitude,k:Math.floor(s/L),lat,type:'concrete',w:WIDTH};
 }
 function lateral(x,z){return(x-start.x)*rx+(z-start.z)*rz;}
 function locate(x,z){return Math.floor(along(x,z)/L);}
 function pose(k,t=.5){const s=(k+t)*L;return{x:start.x+fx*s,y:altitude,z:start.z+fz*s,th:start.th};}
 function dispose(){scene.remove(group);geometry.dispose();material.dispose();chunks.clear();}
 return{update,deckAt,locate,pose,along,lateral,dispose,group,chunks,L,width:WIDTH,th:start.th};
}
window.NovaHoeheWeg={create};
})();
