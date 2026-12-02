// v113: lichens and moss that grow INTO the surfaces they sit on (sawmill, pig farm, apartment backrooms,
// biosphere). Not decals: the material's own fragment shader decides, from the world position, where a
// colony grows and blends it with the substrate texel it replaces. The lichen photographs are the atlas
// of the machine hall (assets/mh/lichen_atlas.png, MASCHINENHALLE_CREDITS.txt): 0/1 Xanthoria parietina,
// 2/3 Parmelia (Blossfeldt), 4/6 grey crusts, 5 yellow-green crust, 7 orange crust (Caloplaca-like).
//  - Colonies sit at random spots of a 1.7 m grid (a few large ones, fewer small ones); the photo's
//    outline is torn by noise and spreads first into the darker pores and joints of the substrate, so
//    the edge follows the texture underneath. Around it the substrate is stained, and single soredia
//    specks lie in the fringe: a transition, no cut-out shape.
//  - Floor moss (sawmill): large noise fields, fringed at three scales, creeping into the joints first,
//    with a damp dark rim. Replaces the rectangular moss boxes of earlier versions.
// NovaLichens.init(THREE,{atlas,moss}); NovaLichens.inject(material,options) (before the game's own
// runtime hooks, which chain onto it). Options: bounds [x0,z0,x1,z1] (world; default everywhere),
// kinds [largeA,largeB,smallA,smallB] (atlas tiles), chance (per cell), large (share of large colonies),
// surfaces [floor,wall,ceiling] (weights), moss (0..1), floor [ymin,ymax] for the moss, seed.
(() => {
'use strict';
let THREE=null,shared=null;
function noiseTexture(T){
 const N=256,d=new Uint8Array(N*N*4);let s=7741;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 for(let i=0;i<N*N;i++){const v=Math.floor(rnd()*256);d[i*4]=v;d[i*4+1]=Math.floor(rnd()*256);d[i*4+2]=0;d[i*4+3]=255;}
 const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
function init(T,{atlas,moss}){
 THREE=T;if(atlas)atlas.flipY=false;
 shared={tLichenAtlas:{value:atlas||null},tLichenMoss:{value:moss||null},tLichenNoise:{value:noiseTexture(T)}};
 return api;
}
const HEAD=`
uniform sampler2D tLichenAtlas,tLichenMoss,tLichenNoise;
uniform vec4 uLichenBounds,uLichenKinds,uLichenAmount;uniform vec3 uLichenSurf;uniform vec2 uLichenFloor;uniform float uLichenSeed;
varying vec3 vLichenP;varying vec3 vLichenN;
float lnz(vec2 p){return texture2D(tLichenNoise,p*.00390625).r;}
float lh(vec2 c){return fract(sin(dot(c,vec2(127.1,311.7))+uLichenSeed)*43758.5453);}
vec3 lLin(vec3 c){return c*c*(c*.305+.683);}
void lichenGrow(inout vec3 col){
 vec3 P=vLichenP;
 if(P.x<uLichenBounds.x||P.x>uLichenBounds.z||P.z<uLichenBounds.y||P.z>uLichenBounds.w)return;
 vec3 n=normalize(vLichenN),an=abs(n);
 vec2 q=an.y>.6?P.xz:(an.x>an.z?vec2(P.z,P.y):P.xy);
 float lum=dot(col,vec3(.299,.587,.114)),rel=clamp(lum/max(.05,lum+.12)*1.4-.55,-.5,.5);
 // floor moss
 if(uLichenAmount.z>0.&&n.y>.75&&P.y>uLichenFloor.x&&P.y<uLichenFloor.y){
  float f=lnz(q*.21)*.55+lnz(q*.47+31.)*.3+lnz(q*1.9+7.)*.15;
  float fringe=(lnz(q*6.3+3.)-.5)*.16+(lnz(q*17.+9.)-.5)*.08;
  float cover=f-1.02+uLichenAmount.z+fringe-rel*.2;
  float m=smoothstep(0.,.09,cover),rim=smoothstep(-.16,0.,cover)*(1.-m);
  vec3 mc=lLin(texture2D(tLichenMoss,q*.75).rgb)*(.82+.5*lum);
  col=mix(col,col*vec3(.66,.7,.6),rim*.75);
  col=mix(col,mc,m*.96);
 }
 // lichen colonies: a large one is a cluster of many thalli (rosettes / crust areoles), dense in the middle,
 // fewer and smaller towards a lobed rim; a small one is a single thallus. Thalli are never clipped: the cluster
 // only decides where one grows and how big. Substrate relief shows through, the joints are taken first, the
 // stone around is stained and dusted with soredia.
 float surf=n.y>.6?uLichenSurf.x:n.y<-.6?uLichenSurf.z:uLichenSurf.y;
 if(surf<=0.||uLichenAmount.x<=0.)return;
 const float G=1.7;vec2 c0=floor(q/G);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 cc=c0+vec2(float(i),float(j));
  if(lh(cc)>uLichenAmount.x*surf)continue;
  float big=step(lh(cc+5.3),uLichenAmount.y);
  float R=big>.5?mix(.2,.45,lh(cc+1.9)):mix(.05,.1,lh(cc+2.7));
  vec2 ctr=(cc+.25+.5*vec2(lh(cc+3.7),lh(cc+8.1)))*G;
  vec2 d=(q-ctr)/R;float r0=length(d);if(r0>1.7)continue;
  float pick=lh(cc+9.1),idx=big>.5?(pick<.6?uLichenKinds.x:uLichenKinds.y):(pick<.6?uLichenKinds.z:uLichenKinds.w);
  vec2 tile=vec2(mod(idx,4.),floor(idx/4.));
  // crusts (tiles 4-7) show their areoles in fewer, larger patches; foliose thalli are smaller and many
  float S=big>.5?(idx>3.5?mix(.18,.28,lh(cc+6.6)):mix(.1,.16,lh(cc+6.6))):R*2.2;vec2 g=(q-ctr)/S;vec2 gc=floor(g);
  float a=0.,soft=0.,tint=1.;vec3 lc=vec3(0.);
  for(int jj=-1;jj<=1;jj++)for(int ii=-1;ii<=1;ii++){
   if(big<.5&&(ii!=0||jj!=0))continue;
   vec2 sc=big>.5?gc+vec2(float(ii),float(jj)):vec2(-.5);
   vec2 sctr=big>.5?sc+.5+(vec2(lh(sc+cc+1.3),lh(sc+cc+2.9))-.5)*.4:vec2(0.);
   float rr=.45;
   if(big>.5){
    // cluster density at this thallus: lobed rim from noise in cluster space
    vec2 cp=sctr*S/R;float lob=lnz(sctr*S*3.1+cc*7.)-.5;float cm=1.-smoothstep(.3,1.05,length(cp)+lob*.7);
    if(lh(sc+cc*1.7+idx)>cm*1.35)continue;
    rr=mix(.38,.72,lh(sc+cc+4.7))*mix(.5,1.,cm);
   }
   vec2 dd=(g-sctr)/rr;if(dot(dd,dd)>2.)continue;
   float an=lh(sc+cc+4.4)*6.2831,ca=cos(an),sa=sin(an);dd=vec2(ca*dd.x-sa*dd.y,sa*dd.x+ca*dd.y);
   vec2 u=dd*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
   vec2 auv=(tile+u*.96+.02)*vec2(.25,.5);
   vec4 t=texture2D(tLichenAtlas,auv);float ts=texture2D(tLichenAtlas,auv,2.5).a;
   if(t.a>a){a=t.a;lc=t.rgb;tint=.72+.42*lh(sc+cc+7.7);}soft=max(soft,ts);
  }
  if(soft<=.001)continue;
  float rough=(lnz(q*41.+idx*13.)-.5)*.42+(lnz(q*107.)-.5)*.22;
  float al=smoothstep(.3,.78,a+rough-rel*.9);
  float specks=step(.82,lnz(q*150.+idx*7.))*smoothstep(.05,.4,soft)*(1.-al);
  float stain=smoothstep(.0,.35,soft)*(1.-al);
  // the thallus takes the relief and the joints of what it grows on, and a little of its colour
  vec3 lcol=lLin(lc)*tint*mix(1.,.2+lum*3.2,.65);
  lcol=mix(lcol,col*vec3(1.04,1.,.9),.16+.22*(1.-smoothstep(.45,.95,a)));
  col=mix(col,col*vec3(.74,.77,.68),stain*.5);
  col=mix(col,lcol,max(al,specks*.75)*.86);
 }
}
`;
function inject(material,o={}){
 if(!material||!shared||material.userData.novaLichen)return material;
 material.userData.novaLichen=true;
 const b=o.bounds||[-1e6,-1e6,1e6,1e6],k=o.kinds||[2,3,4,6],sf=o.surfaces||[1,1,1];
 const own={uLichenBounds:{value:new THREE.Vector4(b[0],b[1],b[2],b[3])},uLichenKinds:{value:new THREE.Vector4(...k)},
  uLichenAmount:{value:new THREE.Vector4(o.chance??.05,o.large??.7,o.moss??0,0)},uLichenSurf:{value:new THREE.Vector3(...sf)},
  uLichenFloor:{value:new THREE.Vector2(...(o.floor||[-1e6,-1e6]))},uLichenSeed:{value:o.seed??0}};
 material.userData.lichenUniforms=own;
 const before=material.onBeforeCompile,key=material.customProgramCacheKey?.bind(material),prior=key?.()||'';
 material.onBeforeCompile=function(shader,renderer){
  before?.call(this,shader,renderer);
  Object.assign(shader.uniforms,shared,own);
  shader.vertexShader='varying vec3 vLichenP;varying vec3 vLichenN;\n'+shader.vertexShader.replace('#include <fog_vertex>',`{vec4 lw=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 lw=instanceMatrix*lw;
 #endif
 lw=modelMatrix*lw;vLichenP=lw.xyz;vLichenN=normalize(mat3(modelMatrix)*normal);}
#include <fog_vertex>`);
  shader.fragmentShader=HEAD+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nlichenGrow(diffuseColor.rgb);');
 };
 material.customProgramCacheKey=()=>prior+'|lichen-v113';material.needsUpdate=true;
 return material;
}
const api={init,inject,get ready(){return !!shared;}};
window.NovaLichens=api;
})();
