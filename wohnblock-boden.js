// v116 (from the housing-block test station, Unreal_Nova_2000_Wohnblock_Teststation): the floors of the housing
// block from photographs of abandoned Soviet buildings (assets/wohnblock-boden, WOHNBLOCK_BODEN_CREDITS.txt) and
// lichen fields that grow into them.
//
// No checkerboard: every photo is laid over a triangle grid (hex tiling after Mikkelsen, 2022). Each grid point
// takes its own piece of the photo (random offset, for rubble and lichens also random rotation), every pixel
// blends the three pieces of its triangle, sharper where one piece is lighter or darker. A piece always lies
// inside the photo, so there is no tile edge. On top: damp and dirt along the walls, plaster flakes in patches,
// and in a few flats a lichen field (Lecanora muralis) with moss at its rim.
//   - Flats: floorboards (light and worn, or with rust and moss stains), one kind and direction per flat.
//   - Landings and access galleries: cracked terrazzo.
// In the game the hook chains onto earlier hooks of the material (lichens.js on the shared floor material of the
// sawmill) and only acts inside the block (uHouse bounds); the roof keeps its old floor.
// NovaWohnblockBoden.create(THREE,{texture,housing,renderer}) -> {inject(material,kind,bright),fields,setFields(list)}
(() => {
'use strict';
const NF=16;
function noiseTexture(T){
 const N=256,d=new Uint8Array(N*N*4);let s=90217;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 for(let i=0;i<N*N;i++){d[i*4]=Math.floor(rnd()*256);d[i*4+1]=Math.floor(rnd()*256);d[i*4+2]=0;d[i*4+3]=255;}
 const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
const HEAD=`
uniform sampler2D tBoardA,tBoardB,tTerr,tFlake,tField,tRos,tMoss,tBNoise;
uniform vec4 uHouse;uniform float uKind,uBright;uniform vec4 uFA[${NF}];uniform vec4 uFB[${NF}];
varying vec3 vBodenP;varying vec3 vBodenN;
// Ableitungen der Weltlage, einmal ausserhalb aller Verzweigungen bestimmt (gleichmaessiger Kontrollfluss)
vec2 bGX,bGY;
float bn(vec2 p){return texture2D(tBNoise,p*.00390625).r;}
float bfbm(vec2 p){return bn(p)*.5+bn(p*2.03+17.3)*.3+bn(p*4.11+41.7)*.2;}
// Hash ohne Sinus (Hoskins): sin() grosser Weltkoordinaten ist auf manchen Grafikkarten (D3D11) ungenau.
float bh(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float blum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 blin(vec3 c){return sRGBToLinear(vec4(c,1.)).rgb;}
// Dreiecksgitter: Gewichte und die drei Gitterpunkte (schiefe Koordinaten) des Dreiecks, in dem st liegt.
void triGrid(vec2 st,out vec3 w,out vec2 v1,out vec2 v2,out vec2 v3){
 vec2 s=mat2(1.,0.,-.57735027,1.15470054)*st;vec2 b=floor(s);vec3 t=vec3(fract(s),0.);t.z=1.-t.x-t.y;
 if(t.z>0.){w=vec3(t.z,t.y,t.x);v1=b;v2=b+vec2(0.,1.);v3=b+vec2(1.,0.);}
 else{w=vec3(-t.z,1.-t.y,1.-t.x);v1=b+vec2(1.);v2=b+vec2(1.,0.);v3=b+vec2(0.,1.);}
}
// Ein Stück des Fotos um den Gitterpunkt v: liegt ganz im Foto (Rand mg), Ableitungen aus den stetigen Weltkoordinaten.
// rot: 0 = keine Drehung, 1 = beliebig, -1 = nur 0 oder 180 Grad (Dielen, Platten behalten die Richtung).
vec4 hexTap(sampler2D t,vec2 st,vec2 v,float cell,vec2 tsz,float rot,float seed,vec2 dx,vec2 dy){
 vec2 c=vec2(v.x+.5*v.y,.8660254*v.y);
 float h1=bh(v+seed),h2=bh(v+seed+3.71),h3=bh(v+seed+8.13);
 float a=rot<0.?step(.5,h3)*3.14159265:h3*6.2831853*rot;float ca=cos(a),sa=sin(a);mat2 R=mat2(ca,sa,-sa,ca);
 vec2 k=cell/tsz,mg=min(k,vec2(.45));vec2 off=mg+vec2(h1,h2)*(1.-2.*mg);
 vec2 uv=(R*(st-c))*k+off;
 return BODEN_GRAD(t,uv,(R*dx)*k,(R*dy)*k);
}
vec4 hex3(sampler2D t,vec2 P,bool sw,float cell,vec2 tsz,float rot,float seed,float sharp){
 vec2 st=P/cell;vec3 w;vec2 v1,v2,v3;triGrid(st,w,v1,v2,v3);vec2 dx=(sw?bGX.yx:bGX)/cell,dy=(sw?bGY.yx:bGY)/cell;
 vec4 c1=hexTap(t,st,v1,cell,tsz,rot,seed,dx,dy),c2=hexTap(t,st,v2,cell,tsz,rot,seed,dx,dy),c3=hexTap(t,st,v3,cell,tsz,rot,seed,dx,dy);
 // schärfere Übergänge, das kontrastreichere Stück setzt sich durch (keine verwaschenen Doppelbilder)
 vec3 L=vec3(blum(c1.rgb),blum(c2.rgb),blum(c3.rgb));vec3 ww=pow(max(w,vec3(0.)),vec3(sharp))*(.35+abs(L-dot(L,vec3(1./3.)))*4.);
 ww/=max(ww.x+ww.y+ww.z,1e-4);
 return c1*ww.x+c2*ww.y+c3*ww.z;
}
float wallDist(vec3 P){
 float lx=P.x-uHouse.x,lz=P.z-uHouse.z;
 float core=clamp(floor((lx+56.)/28.),0.,3.),loc=lx-(-42.+28.*core),al=abs(loc);
 float d=min(abs(9.86-abs(lz)),abs(abs(lz)-.11));
 if(al>2.9)d=min(d,min(abs(al-3.1),abs(13.87-al)));
 return d;
}
vec3 bodenColor(vec3 P,out float baseLum){
 vec2 q=P.xz;vec3 col;
 float lx=P.x-uHouse.x,lz=P.z-uHouse.z,core=clamp(floor((lx+56.)/28.),0.,3.),loc=lx-(-42.+28.*core);
 float level=floor((P.y-uHouse.y+.3)/3.2);
 bool landing=uKind>.5||abs(loc)<3.;
 if(landing){
  col=blin(hex3(tTerr,q,false,.42,vec2(.96,1.11),1.,11.,4.).rgb)*vec3(.94,.95,.93);
 }else{
  vec2 id=vec2(core*2.+step(0.,loc),level*2.+step(0.,lz));
  float hA=bh(id+.37),hD=bh(id+5.1);
  bool sw=hD<.3;vec2 bq=sw?q.yx:q;               // Dielen meist quer zur Fassade, in manchen Wohnungen längs
  if(hA<.55)col=blin(hex3(tBoardA,bq,sw,.78,vec2(2.1,2.1),-1.,id.x*3.1+id.y,6.).rgb)*vec3(.9,.86,.8);
  else col=blin(hex3(tBoardB,bq,sw,.62,vec2(2.5,1.73),-1.,id.x*3.1+id.y,6.).rgb)*vec3(.95,.9,.84);
 }
 // grosse Flecken: Wasser, Staub, ausgeblichene Stellen
 float m=bfbm(q*.31+3.);col*=mix(.8,1.1,m);
 float wd=wallDist(P),edge=1.-smoothstep(.05,.9,wd);
 float damp=edge*(.45+.55*bfbm(q*.9+11.));col=mix(col,col*vec3(.62,.62,.56),damp*.55);
 // Putzschuppen: dort, wo der Putz von Decke und Wand gefallen ist, und an den Wänden entlang
 float fl=smoothstep(.5,.72,bfbm(q*.42+27.)+edge*.28);
 if(fl>.001){vec4 f=hex3(tFlake,q,false,.5,vec2(2.,2.),1.,4.,3.);col=mix(col,blin(f.rgb)*.95,f.a*fl);}
 baseLum=blum(col);
 return col;
}
// Flechtenfelder (Lecanora muralis): viele 2-6 cm grosse Rosetten, die in der Mitte zu einer Kruste zusammenwachsen und
// zum gelappten Rand lockerer und kleiner werden; zuerst in Fugen und Rissen. Ringsum ein feuchter, vergrauter Hof;
// in manchen Feldern einzelne Moospolster am Rand.
vec3 flechten(vec3 col,vec3 P,float baseLum){
 vec2 q=P.xz;
 for(int i=0;i<${NF};i++){
  vec4 A=uFA[i],B=uFB[i];if(A.w<.5)continue;if(abs(P.y-B.w)>.6)continue;float sd=fract(A.x*.137+A.y*.311)*50.;
  vec2 d=q-A.xy;float ca=cos(B.y),sa=sin(B.y);d=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y);d.x/=B.x;
  float r=length(d)/A.z;if(r>1.8)continue;
  float lob=(bfbm(q*1.15+sd*7.)-.5)*.75+(bn(q*3.9+sd*3.)-.5)*.3;
  float rr=r+lob,dens=1.-smoothstep(.25,1.05,rr),halo=1.-smoothstep(.75,1.6,rr);
  col=mix(col,col*vec3(.84,.87,.82),halo*.22);
  float joint=clamp((.12-baseLum)*8.,0.,1.); // nur wirklich dunkle Fugen und Risse (baseLum ist linear)
  // einzelne Moospolster am Rand und in Fugen (Moosfoto des Spiels)
  if(B.z>0.){float ring=smoothstep(.6,.9,rr)*(1.-smoothstep(1.05,1.4,rr))*B.z;
   float mm=smoothstep(.7,.86,bfbm(q*4.6+sd*5.)+ring*.12+joint*.06-(bn(q*31.)-.5)*.08);
   if(mm>.001){vec3 ms=BODEN_GRAD(tMoss,q*1.4,bGX*1.4,bGY*1.4).rgb;mm*=smoothstep(.12,.3,blum(ms));col=mix(col,blin(ms)*vec3(.8,.85,.62),mm*.8*min(1.,ring*3.));}}
  // die Kruste aus vielen kleinen Rosetten (Foto: Flechten auf einem Gehweg)
  vec4 f=hex3(tField,q,false,.12,vec2(.8,.342),1.,sd*13.,3.);
  float thr=mix(1.05,.04,dens)-joint*.25*halo;
  float a=smoothstep(thr,thr+.15,f.a)*(1.-smoothstep(1.,1.35,rr));
  // in der Mitte zusammengewachsen: eine geschlossene Kruste (die Flechtenfarbe unter dem Alpha des Fotos)
  col=mix(col,blin(f.rgb)*vec3(.95,1.,.8),smoothstep(.45,.85,dens)*.5);
  col=mix(col,blin(f.rgb)*vec3(1.02,1.07,.86),a*.94);
  // dazwischen einzelne grosse Rosetten aus den Makrofotos, mehr in der Mitte, vereinzelt zum Rand
  const float G=.16;vec2 ql=q-A.xy;vec2 c0=floor(ql/G);   // Gitter in Feldkoordinaten: kleine Zahlen
  for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
   vec2 cc=c0+vec2(float(k),float(j));
   vec2 ctr=(cc+.15+.7*vec2(bh(cc+1.7+sd),bh(cc+4.3+sd)))*G;
   vec2 dc=ctr;dc=vec2(ca*dc.x+sa*dc.y,-sa*dc.x+ca*dc.y);dc.x/=B.x;float rc=length(dc)/A.z+lob;
   float want=1.-smoothstep(.05,.55,rc);if(want<=0.||bh(cc+sd*17.)>want*.35)continue;
   float R=mix(.05,.1,bh(cc+9.9))*(.7+.3*(1.-smoothstep(.3,1.,rc)));
   vec2 u=(ql-ctr)/R;if(dot(u,u)>2.)continue;
   float an=bh(cc+2.2)*6.2831,cs=cos(an),sn=sin(an);u=vec2(cs*u.x-sn*u.y,sn*u.x+cs*u.y)*.5+.5;
   if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;
   float tile=floor(bh(cc+6.6)*3.999);vec2 auv=(vec2(mod(tile,2.),floor(tile/2.))+u*.98+.01)*.5;
   vec4 t=BODEN_GRAD(tRos,auv,bGX*.25/R,bGY*.25/R);float ra=smoothstep(.45,.8,t.a);
   col=mix(col,blin(t.rgb)*vec3(1.,1.05,.85)*(.95+.2*bh(cc+3.3)),ra*.8);
  }
 }
 return col;
}
`;
function create(THREE,{texture,housing,renderer}){
 const T=n=>{const t=texture('wohnblock-boden/'+n);t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;t.anisotropy=8;t.needsUpdate=true;return t;};
 const tex={tBoardA:T('dielen-hell.jpg'),tBoardB:T('dielen-fleckig.jpg'),tTerr:T('terrazzo.jpg'),tFlake:T('putzschuppen.png'),tField:T('flechtenfeld.png'),tRos:texture('wohnblock-boden/flechtenrosetten.png',true),tMoss:texture('moss.webp')};
 const shared={tBNoise:{value:noiseTexture(THREE)},uHouse:{value:new THREE.Vector4(housing.x,housing.y,housing.z,0)},
  uFA:{value:Array.from({length:NF},()=>new THREE.Vector4())},uFB:{value:Array.from({length:NF},()=>new THREE.Vector4())}};
 for(const [k,t]of Object.entries(tex))shared[k]={value:t};
 const grad=renderer.capabilities.isWebGL2?'textureGrad':'BODEN_NOGRAD';
 const fields=[];
 function setFields(list){fields.length=0;list.slice(0,NF).forEach((f,i)=>{fields.push(f);shared.uFA.value[i].set(f.x,f.z,f.r,1);shared.uFB.value[i].set(f.stretch,f.angle,f.moss,f.y);});
  for(let i=list.length;i<NF;i++){shared.uFA.value[i].set(0,0,1,0);shared.uFB.value[i].set(1,0,0,0);}}
 // kind 0: Wohnungsboden (Dielen, Podeste über die Lage erkannt), 1: Podeste/Laubengänge (Terrazzo).
 function inject(material,kind,bright=1){
  if(!material||material.userData.boden)return material;material.userData.boden=true;
  const own={uKind:{value:kind},uBright:{value:bright}};material.userData.bodenUniforms=own;
  const roofY=housing.y+9.3,before=material.onBeforeCompile,prior=material.customProgramCacheKey?.call(material)||'';
  material.onBeforeCompile=function(sh,renderer){
   before?.call(this,sh,renderer);
   Object.assign(sh.uniforms,shared,own);
   sh.vertexShader='varying vec3 vBodenP;varying vec3 vBodenN;\n'+sh.vertexShader.replace('#include <fog_vertex>',`{vec4 bw=modelMatrix*vec4(transformed,1.);vBodenP=bw.xyz;vBodenN=normalize(mat3(modelMatrix)*objectNormal);}
#include <fog_vertex>`);
   sh.fragmentShader=(grad==='textureGrad'?'#define BODEN_GRAD textureGrad\n':'#define BODEN_GRAD(t,uv,a,b) texture2D(t,uv)\n')+HEAD+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 bGX=dFdx(vBodenP.xz);bGY=dFdy(vBodenP.xz);
 if(vBodenN.y>.6&&vBodenP.y<${roofY.toFixed(3)}&&abs(vBodenP.x-uHouse.x)<58.&&abs(vBodenP.z-uHouse.z)<12.){float bl;vec3 bc=bodenColor(vBodenP,bl);bc=flechten(bc,vBodenP,bl);diffuseColor.rgb=bc*uBright;}`);
  };
  material.customProgramCacheKey=()=>prior+'|wohnblock-boden-v12-'+kind;material.needsUpdate=true;
  return material;
 }
 return{inject,setFields,fields,textures:tex,uniforms:shared};
}
window.NovaWohnblockBoden={create};
})();
