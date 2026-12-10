/* Unreal Nova 2000 · Taevatee. Cumulus field built from photographed clouds.
   Every cloud is one of the fitted photo models: near ones as a cluster of pieces of the photo placed in space,
   distant ones as the whole photo. Pieces turn so that their outer edge keeps pointing away from the cloud centre. */
(() => {
'use strict';
const CELL=1900,RADIUS=250000,BASE=1500,NEAR=14000,MID=40000,FAR=90000;
function hash2(i,j,s){let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263)^Math.imul(s|0,2246822519);h=Math.imul(h^h>>>13,1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
const sm=t=>t*t*(3-2*t);
function vnoise(x,y,s){const i=Math.floor(x),j=Math.floor(y),u=sm(x-i),v=sm(y-j);return(hash2(i,j,s)*(1-u)+hash2(i+1,j,s)*u)*(1-v)+(hash2(i,j+1,s)*(1-u)+hash2(i+1,j+1,s)*u)*v;}

const VERT=`
attribute vec4 iPos;attribute vec4 iUv;attribute vec4 iDir;attribute vec4 iShade;
uniform sampler2D tLut;uniform float uH;uniform vec2 uSunXZ;uniform vec3 uLut;
varying vec2 vUv;varying vec2 vCorner;varying vec4 vInfo;varying vec3 vHaze;varying float vFog;varying float vNear;varying float vUnder;
const float R=6371.0;const float PI=3.14159265;
vec3 lut(float blk,float pu,float v){vec3 e=texture2D(tLut,vec2((.5+pu*(uLut.x-1.0))/uLut.x,(blk+(.5+clamp(v,0.0,1.0)*(uLut.y-1.0))/uLut.y)/3.0)).rgb;return uLut.z>.5?e*e*4.0:e;}
void main(){
 float code=iDir.w,flip=code>=32.0?-1.0:1.0;code=mod(code,32.0);float single=code>=16.0?1.0:0.0,m=mod(code,16.0);
 vec4 mv=viewMatrix*vec4(iPos.xyz,1.0);
 vec2 ov=(viewMatrix*vec4(iDir.xyz,0.0)).xy,op=iShade.zw;float lv=length(ov),lp=length(op);
 vec2 rot=vec2(1.0,0.0);
 if(lv>1e-4&&lp>1e-4){vec2 a=ov/lv,b=op/lp;rot=vec2(a.x*b.x+a.y*b.y,a.y*b.x-a.x*b.y);rot=normalize(mix(vec2(1.0,0.0),rot,smoothstep(.03,.3,lv/length(iDir.xyz)))+vec2(1e-5,0.0));}
 vec2 c=position.xy,q=c*iUv.zw*iPos.w;
 mv.xy+=vec2(q.x*rot.x-q.y*rot.y,q.x*rot.y+q.y*rot.x);
 gl_Position=projectionMatrix*mv;
 vec2 t=iUv.xy+vec2(c.x*flip,c.y)*iUv.zw;
 vUv=t;vCorner=c;vInfo=vec4(iShade.x,iShade.y,single,m);
 // air between camera and cloud, from the same table as the sky
 vec3 d=iPos.xyz-cameraPosition;float dist=length(d);d/=max(dist,1.0);float tk=dist/1000.0;
 float r0=R+uH,cc=uH*(2.0*R+uH),mu=d.y,muH=-sqrt(cc)/r0,hl=length(d.xz);
 float pu=sqrt(acos(clamp(dot(hl>1e-5?d.xz/hl:vec2(1.0,0.0),uSunXZ),-1.0,1.0))/PI);
 if(mu<muH){vec3 I=lut(1.0,pu,sqrt(clamp((muH-mu)/(muH+1.0),0.0,1.0))),T=lut(2.0,pu,sqrt(clamp((muH-mu)/(muH+1.0),0.0,1.0)));vHaze=I/max(1.0-dot(T,vec3(.2126,.7152,.0722)),.03);}
 else vHaze=lut(0.0,pu,sqrt(clamp((mu-muH)/(1.0-muH),0.0,1.0)));
 float a=max(iPos.y/1000.0,0.0),lo=min(a,uH),hi=max(a,uH),span=max(hi-lo,.02);
 float sig=.0121*8.0*(exp(-lo/8.0)-exp(-hi/8.0))/span+.0044*1.2*(exp(-lo/1.2)-exp(-hi/1.2))/span;
 vFog=1.0-exp(-sig*tk);
 vNear=smoothstep(.12,.7,dist/max(iUv.z*iPos.w,1.0));
 vUnder=smoothstep(.06,.55,d.y);
}`;
const FRAG=`
uniform sampler2D tAtlas;uniform vec3 uSunCol;uniform vec3 uAmb;uniform float uOpacity;
varying vec2 vUv;varying vec2 vCorner;varying vec4 vInfo;varying vec3 vHaze;varying float vFog;varying float vNear;varying float vUnder;
void main(){
 vec2 t=vUv;float m=vInfo.w,single=vInfo.z;
 float inside=step(.004,t.x)*step(t.x,.996)*step(.004,t.y)*step(t.y,.996);
 vec4 tex=texture2D(tAtlas,vec2((mod(m,4.0)+clamp(t.x,0.0,1.0))/4.0,(1.0-floor(m/4.0)+clamp(t.y,0.0,1.0))/2.0));
 float disc=single>.5?1.0:smoothstep(1.0,.5,length(vCorner));
 float a=tex.a*disc*inside*uOpacity*(single>.5?1.0:vNear);
 if(a<.006)discard;
 float photo=pow(smoothstep(.56,1.0,tex.r),1.3);
 float shade=single>.5?photo:mix(vInfo.x*mix(.5,1.0,smoothstep(0.0,.55,vInfo.y)),photo,.45);
 shade*=.8+.4*tex.g;
 shade=pow(clamp(shade,0.0,1.0),1.35)*(1.0-.62*vUnder*(single>.5?.6:1.0-.5*vInfo.y));
 vec3 col=uSunCol*(.05+.58*shade)+uAmb*(1.0-.35*vUnder);
 col=mix(col,vHaze,vFog);
 gl_FragColor=vec4(col,a);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}`;

function create({THREE,renderer,textures,models,atmo,landImage}){
 const atlas=textures.cumulus;atlas.encoding=THREE.LinearEncoding;atlas.wrapS=atlas.wrapT=THREE.ClampToEdgeWrapping;atlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());atlas.needsUpdate=true;
 // land mask at 4 km per pixel: cumulus form over land, the sea stays mostly clear
 let land=null;{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.drawImage(landImage,0,0,512,512);try{land=g.getImageData(0,0,512,512).data;}catch(e){}}
 const isLand=(x,z)=>{if(!land)return 1;const u=Math.floor((.5+x/2048000)*512),v=Math.floor((.5+z/2048000)*512);if(u<0||v<0||u>511||v>511)return 1;return land[(v*512+u)*4+3]>127?1:0;};
 for(const m of models){m.cen=[0,0];for(const p of m.puffs){m.cen[0]+=p[0]/m.puffs.length;m.cen[1]+=p[1]/m.puffs.length;}}

 const MAX=64000,quad=new THREE.PlaneGeometry(2,2),geo=new THREE.InstancedBufferGeometry();
 geo.index=quad.index;geo.setAttribute('position',quad.getAttribute('position'));
 const A={};for(const n of['iPos','iUv','iDir','iShade']){A[n]=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4);A[n].setUsage(THREE.DynamicDrawUsage);geo.setAttribute(n,A[n]);}
 const U={tAtlas:{value:atlas},tLut:{value:atmo.uniforms.tLut.value},uLut:{value:new THREE.Vector3(256,128,atmo.float?0:1)},uH:{value:13},uSunXZ:{value:new THREE.Vector2(1,0)},uSunCol:{value:new THREE.Vector3(1,1,1)},uAmb:{value:new THREE.Vector3(.1,.12,.16)},uOpacity:{value:.94}};
 const material=new THREE.ShaderMaterial({uniforms:U,vertexShader:VERT,fragmentShader:FRAG,transparent:true,depthWrite:false,depthTest:true});
 const mesh=new THREE.Mesh(geo,material);mesh.frustumCulled=false;mesh.renderOrder=5;mesh.name='Cumulus';

 // ground shadows: footprints of the clouds around the field centre
 const SH=120000,SP=2048,sc=document.createElement('canvas'),sb=document.createElement('canvas');sc.width=sc.height=sb.width=sb.height=SP;
 const shadowTexture=new THREE.CanvasTexture(sb);shadowTexture.encoding=THREE.LinearEncoding;shadowTexture.wrapS=shadowTexture.wrapT=THREE.ClampToEdgeWrapping;
 atmo.uniforms.tShadow.value=shadowTexture;

 let coverage=.4,clouds=[],fieldX=1e12,fieldZ=1e12,dirty=true,lastX=1e12,lastY=0,lastZ=0,lastT=-1,count=0;
 function buildField(cx,cz){
  clouds=[];fieldX=cx;fieldZ=cz;const n=Math.ceil(RADIUS/CELL),ci=Math.round(cx/CELL),cj=Math.round(cz/CELL);
  for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
   if(i*i+j*j>n*n)continue;const gi=ci+i,gj=cj+j,x=(gi+(hash2(gi,gj,1)-.5)*1.7)*CELL,z=(gj+(hash2(gi,gj,2)-.5)*1.7)*CELL;
   const w=vnoise(x/61000,z/61000,7)*.65+vnoise(x/19000,z/19000,8)*.35,ws=sm(Math.min(1,Math.max(0,(w-.3)/.4)));
   if(hash2(gi,gj,3)>coverage*2.3*ws*(isLand(x,z)?1:.16))continue;
   const u=hash2(gi,gj,4),W=430+2300*u*u*u*(.5+ws),mi=Math.floor(hash2(gi,gj,5)*models.length)%models.length,m=models[mi],yaw=hash2(gi,gj,6)*6.2832;
   clouds.push({x,z,W,H:W*m.aspect,mi,cos:Math.cos(yaw),sin:Math.sin(yaw),base:BASE+(hash2(gi,gj,9)-.5)*90,d:0});
  }
  // shadow map
  const g=sc.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,SP,SP);g.fillStyle='#fff';g.beginPath();
  for(const c of clouds){
   if(Math.abs(c.x-cx)>SH/2||Math.abs(c.z-cz)>SH/2)continue;const m=models[c.mi];
   for(let k=0;k<Math.min(12,m.puffs.length);k++){const p=m.puffs[k],lx=p[0]*c.W,lz=p[2]*c.W,px=((c.x+lx*c.cos+lz*c.sin-cx)/SH+.5)*SP,py=((c.z-lx*c.sin+lz*c.cos-cz)/SH+.5)*SP,r=Math.max(1,p[3]*c.W*1.3/SH*SP);g.moveTo(px+r,py);g.arc(px,py,r,0,6.2832);}
  }
  g.fill();const b=sb.getContext('2d');b.filter='blur(2px)';b.drawImage(sc,0,0);b.filter='none';shadowTexture.needsUpdate=true;
  atmo.uniforms.uShadow.value.set(cx/1000,cz/1000,SH/1000,1);
 }
 const order=[];
 function fill(cam,sun){
  const px=cam.x,py=cam.y,pz=cam.z,P=A.iPos.array,UV=A.iUv.array,D=A.iDir.array,S=A.iShade.array;
  for(const c of clouds){const dx=c.x-px,dy=c.base+c.H*.5-py,dz=c.z-pz;c.d=Math.sqrt(dx*dx+dy*dy+dz*dz);}
  clouds.sort((a,b)=>b.d-a.d);
  let n=0;const sxz=Math.hypot(sun.x,sun.z)||1;
  for(const c of clouds){
   const m=models[c.mi],W=c.W,scale=W/m.wuv;
   if(c.d>FAR){
    if(n>=MAX)break;const o=n*4,dx=c.x-px,dz=c.z-pz,side=(-dz*sun.x+dx*sun.z)/sxz;
    P[o]=c.x;P[o+1]=c.base+c.H*.5;P[o+2]=c.z;P[o+3]=scale;
    UV[o]=m.cuv[0];UV[o+1]=m.cuv[1]+m.aspect*m.wuv*.5;UV[o+2]=m.wuv*.56;UV[o+3]=m.aspect*m.wuv*.56;
    D[o]=0;D[o+1]=1;D[o+2]=0;D[o+3]=c.mi+16+(side*m.bright<0?32:0);
    S[o]=1;S[o+1]=1;S[o+2]=0;S[o+3]=1;n++;continue;
   }
   const k=c.d<NEAR?m.puffs.length:c.d<MID?Math.min(14,m.puffs.length):Math.min(5,m.puffs.length),f=c.d<NEAR?1.35:c.d<MID?1.6:2.3;
   let list=m.puffs;
   if(c.d<NEAR){
    // back to front inside the cloud
    const vx=c.x-px,vy=c.base+c.H*.5-py,vz=c.z-pz;order.length=0;
    for(let i=0;i<k;i++){const p=m.puffs[i],lx=p[0]*W,lz=p[2]*W;order.push([(lx*c.cos+lz*c.sin)*vx+p[1]*W*vy+(-lx*c.sin+lz*c.cos)*vz,p]);}
    order.sort((a,b)=>b[0]-a[0]);list=order.map(e=>e[1]);
   }
   for(let i=0;i<k&&n<MAX;i++){
    const p=list[i],o=n*4,lx=p[0]*W,ly=p[1]*W,lz=p[2]*W,wx=lx*c.cos+lz*c.sin,wz=-lx*c.sin+lz*c.cos;
    const ox=(p[0]-m.cen[0])*W,oy=(p[1]-m.cen[1])*W,rx=ox*c.cos+lz*c.sin,rz=-ox*c.sin+lz*c.cos;
    P[o]=c.x+wx;P[o+1]=c.base+ly;P[o+2]=c.z+wz;P[o+3]=scale;
    UV[o]=p[4];UV[o+1]=p[5];UV[o+2]=UV[o+3]=p[6]*f;
    D[o]=rx;D[o+1]=oy;D[o+2]=rz;D[o+3]=c.mi;
    const ny=oy+c.H*.3,l=Math.hypot(rx,ny,rz)||1,s=.5+.5*(rx*sun.x+ny*sun.y+rz*sun.z)/l;
    S[o]=.22+.78*Math.pow(s,1.15);S[o+1]=ly/Math.max(c.H,1);S[o+2]=p[0]-m.cen[0];S[o+3]=p[1]-m.cen[1];n++;
   }
  }
  count=n;geo.instanceCount=n;for(const k in A){A[k].updateRange.count=n*4;A[k].needsUpdate=true;}
 }
 // how deep the camera sits inside a cloud, 0 outside
 function immersion(cam){
  let best=0;
  for(let i=clouds.length-1;i>=0&&i>clouds.length-40;i--){
   const c=clouds[i];if(c.d>c.W*1.2+600)continue;const m=models[c.mi];
   for(const p of m.puffs){const lx=p[0]*c.W,lz=p[2]*c.W,dx=c.x+lx*c.cos+lz*c.sin-cam.x,dy=c.base+p[1]*c.W-cam.y,dz=c.z-lx*c.sin+lz*c.cos-cam.z,r=p[3]*c.W*1.2,q=1-Math.sqrt(dx*dx+dy*dy+dz*dz)/r;if(q>best)best=q;}
  }
  return Math.min(1,best*1.8);
 }
 function update(camera,time,falling){
  const cam=camera.position,sun=atmo.sun;
  if(dirty||Math.hypot(cam.x-fieldX,cam.z-fieldZ)>9000){buildField(cam.x,cam.z);dirty=false;lastT=-1;}
  const moved=Math.hypot(cam.x-lastX,cam.y-lastY,cam.z-lastZ);
  if(lastT<0||moved>(cam.y<4500?40:160)||time-lastT>(falling?.25:2)){fill(cam,sun.dir);lastX=cam.x;lastY=cam.y;lastZ=cam.z;lastT=time;}
  const day=Math.max(0,Math.min(1,(sun.dir.y+.05)/.3)),tc=atmo.uniforms.uTsunCloud.value,amb=atmo.uniforms.uSkyAmb.value;
  U.uSunCol.value.set(tc.x,tc.y,tc.z).multiplyScalar(.12+.88*Math.max(0,Math.min(1,sun.dir.y*3.2))*day);
  U.uAmb.value.set(amb.x*1.5+.035,amb.y*1.5+.045,amb.z*1.5+.06).multiplyScalar(.3+.7*day);
  U.uH.value=atmo.uniforms.uH.value;U.uSunXZ.value.copy(atmo.uniforms.uSunXZ.value);
 }
 return{mesh,update,immersion,setCoverage(v){if(Math.abs(v-coverage)>.004){coverage=v;dirty=true;}},invalidate(){lastT=-1;},get count(){return count;},get clouds(){return clouds.length;}};
}
window.NovaHoeheWolken={create};
})();
