// v116: decay of the sofa and the table (soviet-cabinets.js) after decades in an abandoned flat. Like
// lichens.js it lives in the material's own fragment shader and works from the world position, so every
// sofa and table is decayed differently and nothing sits on top as a decal.
//  - Cloth: bleached by the light from above and in patches, grey dust on everything that faces up, dirt
//    in the seams (the darker texels), water stains with a brown tide line, mould speckles in clusters.
//  - Wood: weathered to grey on top, water rings, dark rot towards the floor.
//  - In the housing block only (bounds): fallen plaster on the upper faces (assets/wohnblock-boden/
//    putzschuppen.png, photo from a Pripyat bedroom), moss cushions (moss.webp) and colonies of the wall
//    lichen Lecanora muralis as on the floors of the block (flechtenfeld.png, flechtenrosetten.png, photos;
//    WOHNBLOCK_BODEN_CREDITS.txt): a crust of small rosettes, closed in the middle, loose and lobed towards
//    the rim, a few large rosettes in it and a damp grey halo around it.
// NovaMoebelVerfall.init(THREE,{rosettes,crust,flakes,moss}); .decorate(materials,{bounds,floor,level})
// decays the sofa_* and table_* materials of a NovaCabinets.materials() set (or of clones of it); without
// bounds there are no lichens, moss or plaster (the apartment backrooms). Hashes without sin() (D3D11).
(() => {
'use strict';
let THREE=null,shared=null;
const done=new WeakSet();
function noiseTexture(T){
 const N=256,d=new Uint8Array(N*N*4);let s=51713;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 for(let i=0;i<N*N;i++){d[i*4]=Math.floor(rnd()*256);d[i*4+1]=Math.floor(rnd()*256);d[i*4+2]=0;d[i*4+3]=255;}
 const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
function init(T,{rosettes,crust,flakes,moss}){
 THREE=T;
 for(const t of [crust,flakes])if(t){t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.needsUpdate=true;}
 shared={tVNoise:{value:noiseTexture(T)},tVRos:{value:rosettes||null},tVField:{value:crust||null},tVFlake:{value:flakes||null},tVMoss:{value:moss||null}};
 return api;
}
const HEAD=`
uniform sampler2D tVNoise,tVRos,tVField,tVFlake,tVMoss;
uniform vec4 uVBounds,uVAmt;uniform vec3 uVFloor;uniform float uVKind,uVSeed;
varying vec3 vVerfP;varying vec3 vVerfN;
float vn(vec2 p){return texture2D(tVNoise,p*.00390625).r;}
float vfbm(vec2 p){return vn(p)*.5+vn(p*2.03+17.3)*.3+vn(p*4.11+41.7)*.2;}
float vh(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec3 vlin(vec3 c){return sRGBToLinear(vec4(c,1.)).rgb;}
float vlum(vec3 c){return dot(c,vec3(.299,.587,.114));}
void verfall(inout vec3 col){
 vec3 P=vVerfP,n=normalize(vVerfN),an=abs(n);
 vec2 q=(an.y>.6?P.xz:(an.x>an.z?vec2(P.z,P.y):P.xy))+uVSeed;
 float up=clamp(n.y,0.,1.),lum=vlum(col),rel=clamp(lum/max(.02,lum+.05)*1.4-.6,-.5,.5);
 // height above the floor of the storey (uVFloor: base, storey height, on/off)
 float hf=uVFloor.z>.5?mod(P.y-uVFloor.x+.05,uVFloor.y)-.05:1.;
 float low=1.-smoothstep(.0,.3,hf);
 bool cloth=uVKind<.5,wood=uVKind>.5&&uVKind<1.5;
 // bleaching: from above and in broad patches; cloth goes grey-green, wood silver-grey
 float fade=clamp(.18+.5*up+(vfbm(q*1.6+3.)-.5)*.9,0.,1.);
 if(cloth)col=mix(col,mix(col,vec3(lum),.65)*vec3(1.55,1.5,1.32),fade*.75);
 else if(wood)col=mix(col,(col*.6+vec3(lum*1.3+.015))*vec3(.96,.96,.97),fade*.5);
 // grime: uneven, deepest in the seams and towards the floor
 float g=vfbm(q*3.1+11.);col*=mix(cloth?.55:.78,1.,g)*(1.-.35*clamp(-rel*1.6,0.,1.))*(1.-.4*low);
 col=mix(col,col*vec3(.8,.66,.5),low*.5);
 // water stains with a brown tide line
 float s=vfbm(q*2.7+27.)+(vn(q*29.)-.5)*.07,th=.6;
 float wet=smoothstep(th-.006,th+.006,s),tide=exp(-pow((s-th)/.011,2.));
 float sw=cloth?1.:.45;col=mix(col,col*vec3(.74,.66,.52),wet*.55*uVAmt.w*sw);col=mix(col,col*vec3(.42,.34,.24),tide*.7*uVAmt.w*(cloth?1.:.7));
 // water rings on wood tops (things that stood there)
 if(wood&&up>.8){vec2 rc=floor(q/.3);vec2 ctr=(rc+.2+.6*vec2(vh(rc+1.3),vh(rc+7.1)))*.3;float rr=mix(.032,.05,vh(rc+3.3)),dd=length(q-ctr);
  if(vh(rc+9.9)<.55)col*=1.-.55*exp(-pow((dd-rr)/.0035,2.))-.12*(1.-smoothstep(rr-.004,rr,dd));}
 // mould speckles in clusters (cloth), more low down and where it was wet
 if(cloth){float mz=smoothstep(.5,.72,vfbm(q*3.6+51.)+wet*.12+low*.2);float sp=smoothstep(.6,.8,vn(q*190.+7.))+smoothstep(.75,.9,vn(q*70.+3.));
  col*=1.-mz*.3;col=mix(col,vec3(.008,.011,.007),clamp(mz*sp,0.,1.)*.85);}
 // dust on everything that faces up
 float dust=smoothstep(.55,.95,up)*(.45+.55*vfbm(q*4.3+61.));col=mix(col,vec3(.15,.142,.126)*(.8+.4*vn(q*60.)),dust*(cloth?.55:.2));
 // --- inside the housing block only: plaster, moss, lichens ---
 if(P.x<uVBounds.x||P.x>uVBounds.z||P.z<uVBounds.y||P.z>uVBounds.w)return;
 lum=vlum(col);
 if(up>.7){
  float fl=smoothstep(.42,.7,vfbm(q*1.9+5.))*uVAmt.z;vec4 f=texture2D(tVFlake,q*.5);col=mix(col,vlin(f.rgb)*.9,f.a*fl);
  // moss cushions where water collects
  float mf=vfbm(q*4.7+71.)*.75+vn(q*21.+3.)*.25+wet*.1,mm=smoothstep(.61,.67,mf+(uVAmt.y-1.)*.25)*uVAmt.y;
  col*=1.-.3*smoothstep(.53,.61,mf)*(1.-mm);
  if(mm>.001){vec3 ms=texture2D(tVMoss,q*1.6).rgb;col=mix(col,vlin(ms)*vec3(.8,.86,.62),mm*.9*smoothstep(.1,.28,vlum(ms)));}
 }
 if(uVAmt.x<=0.)return;
 // lichen colonies: whole rosettes of Lecanora muralis from the photographs, crowded and merging in the middle,
 // fewer and smaller towards a lobed rim; around them a damp grey halo dusted with soredia specks
 float surfW=up>.6?1.:.6;
 const float G=.7;vec2 c0=floor(q/G);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 cc=c0+vec2(float(i),float(j));if(vh(cc+.7)>uVAmt.x*surfW)continue;
  float R=mix(.12,.26,vh(cc+1.9)),sd=vh(cc+4.1)*50.;
  vec2 ctr=(cc+.25+.5*vec2(vh(cc+3.7),vh(cc+8.1)))*G,d=q-ctr;
  float r=length(d)/R;if(r>1.9)continue;
  float lob=(vfbm(q*6.+sd*7.)-.5)*.7,rr=r+lob,dens=1.-smoothstep(.2,1.,rr);
  col=mix(col,col*vec3(.8,.84,.78),(1.-smoothstep(.6,1.7,rr))*.35);
  float fringe=(1.-smoothstep(.7,1.5,rr))*smoothstep(.2,.8,rr);
  col=mix(col,vec3(.2,.23,.19)*(.7+.6*lum*4.),smoothstep(.78,.9,vn(q*160.+sd))*fringe*.55);
  // in the middle the rosettes have grown together into a crust (the pavement photograph)
  vec4 f=texture2D(tVField,d/vec2(.8,.342)+vh(cc+6.6));
  col=mix(col,vlin(f.rgb)*vec3(.88,.95,.84)*.72,smoothstep(.25,.85,f.a)*smoothstep(.35,.85,dens)*.75);
  const float S=.05;vec2 g0=floor(d/S);float best=0.;vec3 lc=vec3(0.);
  for(int b=-1;b<=1;b++)for(int k=-1;k<=1;k++){
   vec2 sc=g0+vec2(float(k),float(b));vec2 sp=(sc+.25+.5*vec2(vh(sc+cc+1.7),vh(sc+cc+4.3)))*S;
   float want=1.-smoothstep(.15,1.05,length(sp)/R+lob*.8);if(want<=0.||vh(sc+cc*1.3+9.)>want*1.2)continue;
   float Rr=mix(.012,.044,pow(vh(sc+cc+9.9),1.5))*mix(.6,1.,want);vec2 u=(d-sp)/Rr;if(dot(u,u)>2.)continue;
   float ra=vh(sc+cc+2.2)*6.2831,cs=cos(ra),sn=sin(ra);u=vec2(cs*u.x-sn*u.y,sn*u.x+cs*u.y)*.5+.5;
   if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
   float tile=floor(vh(sc+cc+6.6)*3.999);vec4 t=texture2D(tVRos,(vec2(mod(tile,2.),floor(tile/2.))+u*.96+.02)*.5);
   float a=smoothstep(.4,.85,t.a);if(a>best){best=a;lc=t.rgb;}
  }
  if(best>0.){vec3 l=vlin(lc)*vec3(.9,.97,.86)*.76;l=mix(l,col*1.4,.15);col=mix(col,l,best*.9);}
 }
}
`;
// kind 0 cloth, 1 wood, 2 chipboard (no bleaching)
function inject(material,o={}){
 if(!material||!shared||done.has(material))return material;done.add(material);
 const b=o.bounds||[1,1,-1,-1];
 const own={uVBounds:{value:new THREE.Vector4(...b)},uVAmt:{value:new THREE.Vector4(o.lichens??.65,o.moss??.7,o.flakes??.85,o.stains??1)},
  uVFloor:{value:new THREE.Vector3(o.floor??0,o.level||3.2,o.level?1:0)},uVKind:{value:o.kind||0},uVSeed:{value:o.seed??0}};
 material.userData.verfallUniforms=own;
 const before=material.onBeforeCompile,key=material.customProgramCacheKey?.bind(material),prior=key?.()||'';
 material.onBeforeCompile=function(shader,renderer){
  before?.call(this,shader,renderer);
  Object.assign(shader.uniforms,shared,own);
  shader.vertexShader='varying vec3 vVerfP;varying vec3 vVerfN;\n'+shader.vertexShader.replace('#include <fog_vertex>',`{vec4 vw=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 vw=instanceMatrix*vw;
 #endif
 vw=modelMatrix*vw;vVerfP=vw.xyz;vVerfN=normalize(mat3(modelMatrix)*objectNormal);}
#include <fog_vertex>`);
  shader.fragmentShader=HEAD+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nverfall(diffuseColor.rgb);');
 };
 material.customProgramCacheKey=()=>prior+'|verfall-v116';material.needsUpdate=true;
 return material;
}
const KIND={sofa_back:0,sofa_seatfront:0,sofa_arm:0,sofa_fabric:0,sofa_base:0,sofa_leg:1,table_top:1,table_flap:1,table_edge:1,table_leg:1,table_chip:2};
function decorate(mats,o={}){
 if(!shared)return mats;
 for(const [key,m]of Object.entries(mats||{})){const base=key.replace(/_shade$/,'');if(!(base in KIND)||!m?.isMaterial)continue;
  inject(m,{...o,kind:KIND[base],seed:o.seed??0,lichens:base.startsWith('table')?Math.min(1,(o.lichens??.65)*1.25):o.lichens,moss:base.startsWith('table')?(o.moss??.7)*.5:o.moss});}
 return mats;
}
const api={init,inject,decorate,get ready(){return !!shared;}};
window.NovaMoebelVerfall=api;
})();
