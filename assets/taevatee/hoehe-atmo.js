/* Unreal Nova 2000 · Taevatee. Sky, curved earth, haze and cloud layers as seen from the stratosphere.
   Single scattering through a spherical atmosphere is baked into a small table per frame of altitude change,
   the full screen pass adds the satellite ground with cloud shadows, the sea, a cirrus veil and the sun. Units: kilometres. */
(() => {
'use strict';
const LW=256,LH=128;
const COMMON=`
const float R=6371.0;
const float PI=3.14159265;
const vec3 bR=vec3(5.802e-3,13.558e-3,33.1e-3);
const float bMs=3.996e-3;
const float bMe=4.44e-3;
const vec3 bO=vec3(0.650e-3,1.881e-3,0.085e-3);
`;
const LUT_FRAG=`
precision highp float;
varying vec2 vUv;
uniform float uH;uniform vec2 uSun;uniform float uMs;uniform float uHaze;uniform float uEarth;uniform float uGray;
${COMMON}
const float TOPC=1025760.0;
vec3 dens(float alt){alt=max(alt,0.0);return vec3(exp(-alt/8.0),exp(-alt/1.2)*uHaze,max(0.0,1.0-abs(alt-25.0)/15.0));}
float altT(float a,float mu,float t){float x=a*(2.0*R+a)+t*t+2.0*(R+a)*mu*t;return x/(sqrt(R*R+x)+R);}
float distTop(float a,float mu){float b=(R+a)*mu;float cc=a*(2.0*R+a)-TOPC;float sq=sqrt(max(b*b-cc,0.0));return b>0.0?-cc/(b+sq):-b+sq;}
vec3 tauSun(float a,float muS){
 float b=(R+a)*muS,c=a*(2.0*R+a);
 if(muS<0.0&&b*b-c>0.0)return vec3(60.0);
 float L=distTop(a,muS);vec3 tau=vec3(0.0);
 for(int i=0;i<8;i++){float f0=float(i)/8.0,f1=float(i+1)/8.0,fm=.5*(f0+f1);vec3 d=dens(altT(a,muS,L*fm*fm));tau+=(bR*d.x+vec3(bMe*d.y)+bO*d.z)*(L*(f1*f1-f0*f0));}
 return tau;
}
void main(){
 float u=clamp((vUv.x*${LW}.0-.5)/${LW-1}.0,0.0,1.0),phi=u*u*PI;
 float y=vUv.y*3.0,blk=floor(y),v=clamp((fract(y)*${LH}.0-.5)/${LH-1}.0,0.0,1.0);
 float r0=R+uH,c=uH*(2.0*R+uH),muH=-sqrt(c)/r0;
 bool ground=blk>.5;
 float mu=ground?muH-(muH+1.0)*v*v-2e-5:muH+(1.0-muH)*v*v+2e-5;
 float st=sqrt(max(1.0-mu*mu,0.0));
 vec3 dir=vec3(st*cos(phi),mu,st*sin(phi)),sun=vec3(uSun.x,uSun.y,0.0);
 float cosT=dot(dir,sun),b=r0*mu;
 float L=ground?c/(-b+sqrt(max(b*b-c,0.0))):distTop(uH,mu);
 float phR=3.0/(16.0*PI)*(1.0+cosT*cosT);
 const float g=.76;
 float phM=3.0/(8.0*PI)*((1.0-g*g)*(1.0+cosT*cosT))/((2.0+g*g)*pow(1.0+g*g-2.0*g*cosT,1.5));
 vec3 T=vec3(1.0),S=vec3(0.0);
 for(int i=0;i<32;i++){
  float f0=float(i)/32.0,f1=float(i+1)/32.0,fm=.5*(f0+f1),t=L*fm*fm,dt=L*(f1*f1-f0*f0);
  float a=altT(uH,mu,t);vec3 d=dens(a);
  vec3 ext=bR*d.x+vec3(bMe*d.y)+bO*d.z;
  float muS=clamp((r0*uSun.y+t*cosT)/(R+a),-1.0,1.0);
  vec3 ts=tauSun(a,muS),Ts=exp(-ts);
  vec3 sc=bR*d.x+vec3(bMs*d.y);
  vec3 src=(bR*d.x*phR+vec3(bMs*d.y*phM))*Ts+sc*(1.0/(4.0*PI))*(uMs*(vec3(1.0)-Ts)+uEarth*max(uSun.y,0.0)*vec3(.72,.86,1.0));
  vec3 stepT=exp(-ext*dt);
  S+=mix(T,vec3(dot(T,vec3(.3333))),uGray)*src*(1.0-stepT)/max(ext,vec3(1e-9));
  T*=stepT;
 }
 gl_FragColor=vec4(blk>1.5?T:S*PI,1.0);
}`;
const SKY_VERT=`varying vec2 vNdc;void main(){vNdc=position.xy;gl_Position=vec4(position.xy,1.0,1.0);}`;
const SKY_FRAG=`
precision highp float;
varying vec2 vNdc;
uniform mat4 uInvProj;uniform mat4 uCamWorld;
uniform sampler2D tLut;uniform sampler2D tSat0;uniform sampler2D tSat1;uniform sampler2D tSat2;uniform sampler2D tSat3;uniform sampler2D tNoise;uniform sampler2D tDetail;
uniform float uH;uniform vec2 uGround;uniform vec3 uSunDir;uniform vec2 uSunXZ;
uniform vec3 uTsunCam;uniform vec3 uTsunGround;uniform vec3 uTsunCloud;uniform vec3 uSkyAmb;
uniform float uSat;uniform float uTime;uniform float uCirrus;uniform float uAlbGain;uniform sampler2D tShadow;uniform vec4 uShadow;uniform sampler2D tCanopy;uniform vec2 uForest;
${COMMON}
vec3 lut(float blk,float pu,float v){return texture2D(tLut,vec2((.5+pu*${LW-1}.0)/${LW}.0,(blk+(.5+clamp(v,0.0,1.0)*${LH-1}.0)/${LH}.0)/3.0)).rgb;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float box(vec2 u){vec2 a=abs(u-.5);return 1.0-smoothstep(.41,.49,max(a.x,a.y));}
vec4 satAt(vec2 gp){
 vec2 q=vec2(gp.x,-gp.y);
 vec2 u0=q/16.0+.5,u1=q/64.0+.5,u2=q/256.0+.5,u3=q/2048.0+.5;
 vec4 c=texture2D(tSat3,clamp(u3,.001,.999));
 c=mix(c,texture2D(tSat2,clamp(u2,.001,.999)),box(u2));
 c=mix(c,texture2D(tSat1,clamp(u1,.001,.999)),box(u1));
 c=mix(c,texture2D(tSat0,clamp(u0,.001,.999)),box(u0));
 c.a=1.0-c.a;
 return c;
}
void main(){
 vec4 pv=uInvProj*vec4(vNdc,1.0,1.0);
 vec3 d=normalize(mat3(uCamWorld)*normalize(pv.xyz/pv.w));
 float r0=R+uH,c=uH*(2.0*R+uH),mu=d.y,b=r0*mu,muH=-sqrt(c)/r0;
 float hl=length(d.xz);vec2 hd=hl>1e-5?d.xz/hl:vec2(1.0,0.0);
 float pu=sqrt(acos(clamp(dot(hd,uSunXZ),-1.0,1.0))/PI);
 float disc=b*b-c;float hit=(mu<0.0&&disc>0.0)?1.0:0.0;
 float sunS=max(uSunDir.y,0.0);

 // ---- ground ----
 float tg=c/max(-b+sqrt(max(disc,0.0)),1e-6);
 float al=atan(tg*hl,r0+tg*mu);
 vec2 gp=uGround+hd*(R*al);
 vec4 sat=satAt(gp);
 vec3 alb=pow(sat.rgb,vec3(2.2))*uAlbGain*vec3(1.12,1.0,.8);
 float det=lum(texture2D(tDetail,gp*(1000.0/46.0)).rgb)*lum(texture2D(tDetail,gp*(1000.0/5.5)+.37).rgb)/.0671;
 // forest: seen from above its ground is crowns, from below the crowns it is a dark needle floor. Close up the haze blue of the satellite image gives way to green.
 float fr=(1.0-sat.a)*smoothstep(.98,1.1,sat.g/max(sat.r,.01))*(1.0-smoothstep(.235,.28,sat.g));
 float can=texture2D(tCanopy,gp*(1000.0/64.0)).r*2.0;
 float flo=lum(texture2D(tDetail,gp*(1000.0/2.7)+.11).rgb)/.259;
 alb*=mix(1.0,clamp(det,0.0,3.5),(1.0-sat.a)*.85*(1.0-fr));
 alb=mix(alb,lum(alb)*vec3(.88,1.0,.5)*1.3,fr*uForest.y);
 alb*=mix(1.0,mix(can,flo*.72,uForest.x),fr);
 vec2 sh=gp+uSunXZ*(2.0*sqrt(max(1.0-sunS*sunS,0.0))/max(sunS,.08));
 vec2 su=vec2((sh.x-uShadow.x)/uShadow.z+.5,.5-(sh.y-uShadow.y)/uShadow.z);
 float shadow=1.0-.72*texture2D(tShadow,clamp(su,.001,.999)).r*box(su)*uShadow.w;
 float cosV=clamp(-(hl*sin(al)+mu*cos(al)),0.0,1.0);
 vec3 upg=vec3(hd.x*sin(al),cos(al),hd.y*sin(al));
 vec3 rs=reflect(-uSunDir,upg);
 float rip=texture2D(tNoise,gp*3.1+vec2(uTime*.004,0.0)).g*texture2D(tNoise,gp*.47-vec2(0.0,uTime*.0015)).r;
 float sd=max(dot(rs,-d),0.0);
 float glint=(pow(sd,700.0)*10.0+pow(sd,140.0)*.5)*(.2+3.2*rip);
 float fres=.02+.5*pow(1.0-cosV,5.0);
 vec3 Lland=alb*(uTsunGround*sunS*shadow+uSkyAmb);
 vec3 Lwater=alb*(uTsunGround*sunS*shadow+uSkyAmb)*(1.0-fres)*(.7+.6*rip)+mix(vec3(.1,.17,.32),vec3(.4,.52,.7),pow(1.0-cosV,4.0))*(uSkyAmb.b/.135)*fres+uTsunGround*glint*shadow;
 vec3 Lg=mix(Lland,Lwater,sat.a);
 float vg=sqrt(clamp((muH-mu)/(muH+1.0),0.0,1.0));
 vec3 Ig=lut(1.0,pu,vg),Tg=lut(2.0,pu,vg);
 vec3 colG=Lg*Tg+Ig;
 vec3 hazeG=Ig/max(1.0-lum(Tg),.03);

 // ---- sky ----
 float vs=sqrt(clamp((mu-muH)/(1.0-muH),0.0,1.0));
 vec3 colS=lut(0.0,pu,vs);
 float ang=acos(clamp(dot(d,uSunDir),-1.0,1.0));
 vec3 sunCol=uTsunCam*(smoothstep(.0056,.0044,ang)*60.0+.00045/(ang*ang+.00022)+.012*exp(-ang*9.0));
 vec3 col=mix(colS+sunCol,colG,hit);
 vec3 haze=mix(colS,hazeG,hit);

 // ---- cirrus veil, the only cloud left in this pass: cumulus are photo models in the scene ----
 float nz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 {
  float a=10.6,dl=(uH-a)*(2.0*R+uH+a),dd=b*b-dl,sq=sqrt(max(dd,0.0));
  float isAbove=a>uH?1.0:0.0;
  float t=isAbove>.5?(b>0.0?-dl/(b+sq):-b+sq):dl/max(-b+sq,1e-6);
  float ok=isAbove>.5?1.0-hit:((mu<0.0&&dd>0.0)?1.0:0.0);
  float aa=atan(t*hl,r0+t*mu);
  vec2 p=uGround+hd*(R*aa);
  float cosI=max(abs(hl*sin(aa)+mu*cos(aa)),.1);
  vec2 q1=vec2(p.x*.82+p.y*.57,-p.x*.57+p.y*.82),q2=vec2(p.x*.26+p.y*.97,-p.x*.97+p.y*.26);
  float ci=texture2D(tNoise,q1/vec2(46.0,27.0)).b*.5+texture2D(tNoise,q2/vec2(31.0,17.0)+.3).b*.3+texture2D(tNoise,p/9.0).r*.2;
  float cov=texture2D(tNoise,p/300.0+vec2(.6,.1)).a;
  float dn=smoothstep(.5,.8,ci)*smoothstep(.56,.8,cov)*uCirrus;
  vec3 cc=uTsunCloud*(.15+.85*sunS)*.9+uSkyAmb*1.2;
  float alpha=dn*(1.0-exp(-.085/cosI))*ok;
  float lo=min(a,uH),hi=max(a,uH),span=max(hi-lo,.02);
  float sig=.0121*8.0*(exp(-lo/8.0)-exp(-hi/8.0))/span+.0044*1.2*(exp(-lo/1.2)-exp(-hi/1.2))/span;
  col=mix(col,mix(cc,haze,1.0-exp(-sig*max(t,0.0))),alpha);
 }


 col=max(mix(vec3(lum(col)),col,uSat),0.0);
 gl_FragColor=vec4(col,1.0);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
 gl_FragColor.rgb+=(nz-.5)/255.0;
}`;

// CPU copy of the density model, for the light colours that reach camera, clouds and ground.
function sunTransmittance(altKm,sinEl,haze=1){
 const R=6371,a=altKm,b=(R+a)*sinEl,c=a*(2*R+a);
 if(sinEl<0&&b*b-c>0)return[0,0,0];
 const L=-b+Math.sqrt(Math.max(b*b-(c-1025760),0)),N=48,tau=[0,0,0];
 for(let i=0;i<N;i++){const f0=i/N,f1=(i+1)/N,fm=.5*(f0+f1),t=L*fm*fm,dt=L*(f1*f1-f0*f0),x=c+t*t+2*(R+a)*sinEl*t,alt=Math.max(0,x/(Math.sqrt(R*R+x)+R));
  const dr=Math.exp(-alt/8),dm=Math.exp(-alt/1.2)*haze,dz=Math.max(0,1-Math.abs(alt-25)/15);
  tau[0]+=(5.802e-3*dr+4.44e-3*dm+.650e-3*dz)*dt;tau[1]+=(13.558e-3*dr+4.44e-3*dm+1.881e-3*dz)*dt;tau[2]+=(33.1e-3*dr+4.44e-3*dm+.085e-3*dz)*dt;}
 return tau.map(v=>Math.exp(-v));
}

function create({THREE,renderer,textures}){
 const gl=renderer.getContext(),float=renderer.capabilities.isWebGL2&&!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
 const target=new THREE.WebGLRenderTarget(LW,LH*3,{type:float?THREE.HalfFloatType:THREE.UnsignedByteType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
 target.texture.wrapS=target.texture.wrapT=THREE.ClampToEdgeWrapping;
 const quad=new THREE.PlaneGeometry(2,2);
 const lutUniforms={uH:{value:13},uSun:{value:new THREE.Vector2(.9,.44)},uMs:{value:1},uHaze:{value:1},uEarth:{value:.35},uGray:{value:.6}};
 const lutMaterial=new THREE.ShaderMaterial({uniforms:lutUniforms,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',fragmentShader:float?LUT_FRAG:LUT_FRAG.replace('gl_FragColor=vec4(blk>1.5?T:S*PI,1.0);','gl_FragColor=vec4(sqrt(clamp((blk>1.5?T:S*PI)/4.0,0.0,1.0)),1.0);'),depthTest:false,depthWrite:false,toneMapped:false});
 const lutScene=new THREE.Scene(),lutCamera=new THREE.Camera();lutScene.add(new THREE.Mesh(quad,lutMaterial));
 for(const k of['sat16','sat64','sat256','sat2048']){const t=textures[k];t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();t.encoding=THREE.LinearEncoding;t.needsUpdate=true;}
 for(const k of['noise','moss','canopy']){const t=textures[k];t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.LinearEncoding;t.needsUpdate=true;}
 const U={uInvProj:{value:new THREE.Matrix4()},uCamWorld:{value:new THREE.Matrix4()},tLut:{value:target.texture},tSat0:{value:textures.sat16},tSat1:{value:textures.sat64},tSat2:{value:textures.sat256},tSat3:{value:textures.sat2048},tNoise:{value:textures.noise},tDetail:{value:textures.moss},
  uH:{value:13},uGround:{value:new THREE.Vector2()},uSunDir:{value:new THREE.Vector3()},uSunXZ:{value:new THREE.Vector2(1,0)},uTsunCam:{value:new THREE.Vector3(1,1,1)},uTsunGround:{value:new THREE.Vector3(1,1,1)},uTsunCloud:{value:new THREE.Vector3(1,1,1)},uSkyAmb:{value:new THREE.Vector3(.05,.08,.14)},uTime:{value:0},uSat:{value:1.22},tCanopy:{value:textures.canopy},uForest:{value:new THREE.Vector2(0,0)},tShadow:{value:null},uShadow:{value:new THREE.Vector4(0,0,180,0)},uCirrus:{value:1},uAlbGain:{value:2.6}};
 let frag=SKY_FRAG;if(!float)frag=frag.replace('return texture2D(tLut,','vec3 e=texture2D(tLut,').replace(')/3.0)).rgb;}',')/3.0)).rgb;return e*e*4.0;}');
 const material=new THREE.ShaderMaterial({uniforms:U,vertexShader:SKY_VERT,fragmentShader:frag,depthTest:false,depthWrite:false});
 const mesh=new THREE.Mesh(quad,material);mesh.frustumCulled=false;mesh.renderOrder=-1000;mesh.name='Stratosphere';
 const sun={azimuth:0,elevation:0,dir:new THREE.Vector3(),color:new THREE.Color(),sky:new THREE.Color(),earth:new THREE.Color()};
 let bakedH=-1,bakedEl=-99,dirty=true;
 function setSun(azimuthDeg,elevationDeg){
  sun.azimuth=azimuthDeg;sun.elevation=elevationDeg;const az=azimuthDeg*Math.PI/180,el=elevationDeg*Math.PI/180;
  sun.dir.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
  U.uSunDir.value.copy(sun.dir);U.uSunXZ.value.set(Math.sin(az),-Math.cos(az));lutUniforms.uSun.value.set(Math.cos(el),Math.sin(el));dirty=true;
 }
 function update(camera,altitudeM,xM,zM,time){
  const h=Math.max(.0018,altitudeM/1000),se=Math.sin(sun.elevation*Math.PI/180);
  if(dirty||Math.abs(h-bakedH)>Math.max(.004,h*.004)){
   lutUniforms.uH.value=h;const prev=renderer.getRenderTarget();renderer.setRenderTarget(target);renderer.render(lutScene,lutCamera);renderer.setRenderTarget(prev);bakedH=h;dirty=false;
   const tc=sunTransmittance(h,se),tg=sunTransmittance(0,se),tl=sunTransmittance(Math.min(h,2.4),se);
   U.uTsunCam.value.fromArray(tc);U.uTsunGround.value.fromArray(tg);U.uTsunCloud.value.fromArray(tl);
   const day=Math.max(0,Math.min(1,(se+.05)/.3));U.uSkyAmb.value.set(.045,.075,.135).multiplyScalar(.35+.65*day);
   sun.color.setRGB(tc[0],tc[1],tc[2]);
   // Light from above thins out with altitude, light from the earth below does not.
   const air=Math.exp(-h/8);sun.sky.setRGB(.02+.1*air,.035+.17*air,.075+.3*air).multiplyScalar(.4+.6*day);sun.earth.setRGB(.2,.235,.28).multiplyScalar((.25+.75*se)*day*(1-.55*air));
  }
  U.uH.value=bakedH;U.uGround.value.set(xM/1000,zM/1000);U.uTime.value=time;
  const sst=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};U.uForest.value.set(1-sst(260,700,altitudeM),1-sst(700,3200,altitudeM));
  U.uInvProj.value.copy(camera.projectionMatrixInverse);U.uCamWorld.value.copy(camera.matrixWorld);
 }
 return{mesh,update,setSun,sun,uniforms:U,lutUniforms,float,invalidate(){dirty=true;}};
}
window.NovaHoeheAtmo={create,sunTransmittance};
})();
