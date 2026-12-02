/* Maschinenhalle und Dachboden (Teststation, für three.js r128 wie im Spiel).
   The south-west courtyard of the computer factory becomes the hall where the computer parts
   were made: roofed again, with seven broken machines from Blender, an overhead crane and a
   steel stair up to a new attic under a timber roof with corrugated sheets. Ivy (Hedera helix
   from a herbarium sheet), rust, lichen and the mould of the Bliss room are drawn by one
   weathering shader; the factory's own concrete gets isolated mould spots as well.
   Models: assets/mh/*.nmsh (compact meshes), ivy: assets/mh/*_ivy.bin, layout: mh-layout.js.
   API: NovaMaschinenhalle.prepare(THREE,{texture,binary,textures,look,scene,...}) -> hall
   v111 (in the game): the layout is lifted to the factory's base height (NovaTerrain.ruins[0].y;
   the test station stands at 0). NovaMaschinenhalle.data is ready at load, before factory.js,
   with the hall's ceiling slabs, plants, collision and walk surfaces. The floating dust of the
   test station is left out (user decision, it did not fit and cost too much). */
(function(root){
'use strict';
const L0=root.NOVA_MH_LAYOUT;
// Lift the whole layout to the factory's base (the game's terrain under the ruin pad).
const BASE=+(root.NovaTerrain?.ruins?.[0]?.y)||0;
const L=JSON.parse(JSON.stringify(L0));
L.origin[1]+=BASE;L.floor+=BASE;L.attic+=BASE;L.roof.ridge+=BASE;
for(const p of L.slab)p.y+=BASE;for(const s of L.solids){s.y0+=BASE;s.y1+=BASE;}
for(const h of L.holes)h[1]+=BASE;for(const m of Object.values(L.machines))m.y+=BASE;
// ---------- data the game reads at load (factory.js, game.js) ----------
const machineBoxes=[];
for(const [name,m]of Object.entries(L.machines)){
 const [x0,y0,z0,x1,y1,z1]=m.bbox,c=Math.cos(m.yaw),s=Math.sin(m.yaw),xs=[],zs=[];
 for(const x of [x0,x1])for(const z of [z0,z1]){xs.push(m.x+x*c+z*s);zs.push(m.z-x*s+z*c);}
 // the footprint shrinks a little: cables and fallen parts on the floor stay walkable
 const sh=.25;machineBoxes.push({x0:Math.min(...xs)+sh,x1:Math.max(...xs)-sh,y0:m.y+.05,y1:m.y+Math.min(y1,2.4),z0:Math.min(...zs)+sh,z1:Math.max(...zs)-sh,name});
}
// closed space under the lowest flight: nobody walks in where the treads come down to head height
L.solids.push({x0:-152.05,x1:-150.81,y0:L.floor,y1:L.floor+.48,z0:181.3,z1:184.86});
// v111: the gable ends of the attic (x -175 and -150) have no collision in the test station; in the
// game the factory walls end at the attic floor, so without these one could walk off the attic.
L.solids.push({x0:-175.35,x1:-175.0,y0:L.attic-.1,y1:L.attic+4.6,z0:177.4,z1:200.6},{x0:-150.0,x1:-149.65,y0:L.attic-.1,y1:L.attic+4.6,z0:177.4,z1:200.6});
// The hole the birch grows through has no railing; walking into it would drop the player 8.6 m at
// once (the game has no falling while walking), so its rim gets an invisible kerb.
{const [x0,x1,z0,z1]=L.birchHole,y0=L.attic-.1,y1=L.attic+.9,t=.12;
 L.solids.push({x0:x0-t,x1:x1+t,y0,y1,z0:z0-t,z1:z0},{x0:x0-t,x1:x1+t,y0,y1,z0:z1,z1:z1+t},{x0:x0-t,x1:x0,y0,y1,z0,z1},{x0:x1,x1:x1+t,y0,y1,z0,z1});}
const slabPieces=L.slab.map(p=>Object.assign({},p,{factory:true,mh:true}));
const solidList=L.solids.map(s=>({x0:s.x0,x1:s.x1,y0:s.y0,y1:s.y1,z0:s.z0,z1:s.z1})).concat(machineBoxes,
 slabPieces.map(p=>({x0:p.x-p.sx/2,x1:p.x+p.sx/2,y0:p.y-p.sy/2,y1:p.y+p.sy/2,z0:p.z-p.sz/2,z1:p.z+p.sz/2})));
const SG=4,grid=new Map();
for(const b of solidList)for(let ix=Math.floor(b.x0/SG);ix<=Math.floor(b.x1/SG);ix++)for(let iz=Math.floor(b.z0/SG);iz<=Math.floor(b.z1/SG);iz++){const k=ix+','+iz;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);}
function near(x,z,r){const out=new Set();for(let ix=Math.floor((x-r)/SG);ix<=Math.floor((x+r)/SG);ix++)for(let iz=Math.floor((z-r)/SG);iz<=Math.floor((z+r)/SG);iz++)for(const b of grid.get(ix+','+iz)||[])out.add(b);return out;}
let factoryAdded=false;
function addFactorySolids(){if(factoryAdded||!root.NovaFactory)return;factoryAdded=true;
 for(const p of root.NovaFactory.pieces){if(!p.solid||p.mh||p.x<-178||p.x>-147||p.z<175||p.z>203)continue;
  const b={x0:p.x-p.sx/2,x1:p.x+p.sx/2,y0:p.y-p.sy/2,y1:p.y+p.sy/2,z0:p.z-p.sz/2,z1:p.z+p.sz/2,factory:true};
  for(let ix=Math.floor(b.x0/SG);ix<=Math.floor(b.x1/SG);ix++)for(let iz=Math.floor(b.z0/SG);iz<=Math.floor(b.z1/SG);iz++){const k=ix+','+iz;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);}}}
const inHall=(x,z)=>x>-174.9&&x<-150.2&&z>178.3&&z<199.7;
const inBox=(x,z)=>x>-176&&x<-149&&z>177&&z<201;
const nearBirch=(x,z)=>Math.hypot(x+163,z-191)<2.4;
const SH=L.stairHole;
const data={base:BASE,layout:L,slabPieces,machineBoxes,solids:solidList,runnerSeeds:(L.ivyRoots||[]).map(([x,z])=>({x,z})),
 inHall,excludes:(x,z)=>inHall(x,z)&&!nearBirch(x,z),nearStair:(x,z)=>x>SH[0]-.4&&x<SH[1]+.3&&z>178.8&&z<186.3,
 // Plants of the factory list that stay: the rowan of the old courtyard goes, nothing grows in
 // the machines or on the stair, the birch grows up through the hole in the slab; under the hole
 // the floor greens with ferns, grass and fireweed.
 plants(list){
  const out=list.filter(p=>!(p.id==='sorbus-aucuparia'&&Math.abs(p.x+156)<.1)&&!machineBoxes.some(b=>p.x>b.x0-.4&&p.x<b.x1+.4&&p.z>b.z0-.4&&p.z<b.z1+.4)&&!data.nearStair(p.x,p.z)).map(p=>p.id==='betula-pendula'&&Math.abs(p.x+163)<.1&&Math.abs(p.z-191)<.1?Object.assign({},p,{scale:7.4}):p);
  const ids=['dryopteris-carthusiana','calamagrostis-epigejos','chamaenerion-angustifolium'];
  for(let i=0;i<16;i++){const a=i*2.4,r=.7+(i%5)*.35;out.push({id:ids[i%3],x:-163+Math.cos(a)*r,z:191+Math.sin(a)*r*.9,scale:.8+(i%4)*.25,y:L.floor,support:'factory-floor'});}
  return out;
 },
 // Highest hall surface (stair treads, landings, attic floor) at or below one step above y; null outside.
 // The feet cover a small area (r), so tread edges and joints never drop the player to the floor.
 groundAt(x,z,y,r=.14){if(!inBox(x,z))return null;let h=null;for(const b of near(x,z,r))if(!b.factory&&x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r&&b.y1<=y+.45&&(h===null||b.y1>h))h=b.y1;return h;},
 // Collision at the true height y: hall solids and (added on first use) the factory's own solids
 // in the hall area, so walls are checked where the player really is (stairs, attic).
 blocked(x,z,y,r=.28){if(!inBox(x,z))return false;addFactorySolids();for(const b of near(x,z,r))if(b.y1>y+.42&&b.y0<y+1.75&&x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r)return true;return false;},
 // Above the hall floor (stairs and attic) the game uses only this check.
 upper:(x,z,y)=>inBox(x,z)&&y>L.floor+1.2,
 area:(x,y,z)=>inHall(x,z)?(y>L.attic-.25?'Dachboden':'Maschinenhalle'):''};

// ---------- shared GLSL ----------
const NOISE=`
float wH(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wH2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
#ifdef MH_TEXNOISE
// v111: value noise from a 256x256 noise texture (G holds R shifted by 37,17, the next z layer):
// one bilinear fetch instead of eight hashes. Same kind of noise, different random field.
uniform sampler2D tNoiseW;
float wN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 uv=i.xy+vec2(37.,17.)*i.z+f.xy;vec2 s=texture2D(tNoiseW,(uv+.5)/256.).rg;return mix(s.x,s.y,f.z);}
#else
float wN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(wH(i),wH(i+vec3(1,0,0)),f.x),mix(wH(i+vec3(0,1,0)),wH(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(wH(i+vec3(0,0,1)),wH(i+vec3(1,0,1)),f.x),mix(wH(i+vec3(0,1,1)),wH(i+vec3(1,1,1)),f.x),f.y),f.z);}
#endif
float wF(vec3 p){return .57*wN(p)+.29*wN(p*2.03+vec3(1.7,9.2,3.1))+.14*wN(p*4.1+vec3(5.2,1.3,7.7));}
vec3 wLin(vec3 c){return c*c*(c*.2+.8);}
float wLum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// One plane per pixel (the dominant one) and one anti-tiling choice per pixel, shared by all
// world-space textures: two fetches per texture instead of six.
vec2 gPU,gDX,gDY,gOA,gOB;float gKB;
void wSetup(vec3 p,vec3 n){vec3 a=abs(n);gPU=a.y>a.x&&a.y>a.z?p.xz:(a.x>a.z?p.zy:p.xy);gDX=dFdx(gPU);gDY=dFdy(gPU);
 float k=wN(p*.23+vec3(3.7))*7.,ki=floor(k);gOA=sin(vec2(3.,7.)*ki);gOB=sin(vec2(3.,7.)*(ki+1.));gKB=smoothstep(.25,.75,fract(k));}
vec3 wT(sampler2D t,float s){vec3 a=textureGrad(t,gPU*s+gOA,gDX*s,gDY*s).rgb;if(gKB<.02)return wLin(a);
 vec3 b=textureGrad(t,gPU*s+gOB,gDX*s,gDY*s).rgb;return wLin(gKB>.98?b:mix(a,b,gKB));}
vec3 wTriQ(sampler2D t,vec3 p,vec3 n,float s){vec3 w=abs(n);vec2 uv=w.y>.6?p.xz:(w.x>w.z?p.zy:p.xy);return wLin(texture2D(t,uv*s).rgb);}
`;
// The mould of the Bliss room (bliss-room.js): moss photo patches, flaking green paint, damp
// dark rims and thin organic threads. Here sparse (isolated spots), with an early exit so the
// pixels without mould cost one noise lookup.
const MOULD=`
vec3 blissMould(vec3 col,vec3 p,vec3 n,float bias,float amount,sampler2D tMoss,sampler2D tFlake){
 float spots=smoothstep(.50,.62,wN(p*.07+vec3(13.,2.,5.)))*amount;
 if(spots<.03)return col;
 float m=.8*wF(p*vec3(.38,.28,.38))+.25*wN(p*1.9+3.3)+bias+(spots-1.)*.55;
 if(m<.5)return col;
 float vert=1.-smoothstep(.4,.7,abs(n.y));
 float pat=smoothstep(.62,.68,m),rim=smoothstep(.54,.62,m)*(1.-pat),flake=smoothstep(.57,.6,m)*(1.-pat)*step(.5,wN(p*.7+9.))*vert;
 float thread=(1.-smoothstep(0.,.02,abs(wF(p*1.6+7.1)-.5)))*smoothstep(.5,.6,m)*(1.-pat);
 float lum=wLum(col);
 col*=1.-.5*rim;
 if(flake>.01)col=mix(col,wTriQ(tFlake,p,n,.33)*(.5+.6*lum),flake*.45);
 if(pat>.01)col=mix(col,wTriQ(tMoss,p,n,.55)*vec3(.40,.47,.33)*(.6+.8*lum)*(.6+.5*wN(p*6.)),pat*.85);
 col=mix(col,vec3(.07,.10,.06)*(.5+lum),thread*.7);
 return col;}
`;
// Lichens: sparse, in fields of one kind. A large noise field decides where lichens grow and a
// second one which kind grows there; inside a field rosettes sit at random spots of a rotated
// grid (no visible raster), few and small.
const LICHEN=`
vec4 wLichen(sampler2D atlas,vec3 P,float density,float amount){
 vec2 q=mat2(.83,-.56,.56,.83)*gPU*density;vec2 c=floor(q);vec4 acc=vec4(0.);
 float kind=wN(P*.11+vec3(77.,3.,19.));
 float g=kind<.34?4.:kind<.58?6.:kind<.80?5.:kind<.93?2.:0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 cc=c+vec2(float(i),float(j));
  if(wH2(cc+13.1)>amount)continue;
  vec2 ctr=cc+.15+.7*vec2(wH2(cc+3.7),wH2(cc+8.1));
  float ang=wH2(cc+5.3)*6.2831,sc=mix(.30,.85,wH2(cc+1.9)*wH2(cc+2.3));
  vec2 d=(q-ctr)/sc;d=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*d;d=d*.5+.5;
  if(d.x<0.||d.y<0.||d.x>1.||d.y>1.)continue;
  float idx=g;if(g==4.&&wH2(cc+11.3)<.3)idx=2.;if(g==5.&&wH2(cc+11.3)<.3)idx=3.;if(g==0.&&wH2(cc+11.3)<.4)idx=1.;
  vec2 uv=(vec2(mod(idx,4.),floor(idx/4.))+d*.98+.01)*vec2(.25,.5);
  vec4 s=texture2D(atlas,uv);s.rgb=wLin(s.rgb);
  acc.rgb=mix(acc.rgb,s.rgb,s.a);acc.a=max(acc.a,s.a);}
 return acc;}
`;
// Daylight under the roofs: the hall and the attic receive less sky light.
const INDOOR=`
uniform vec4 mhHall;uniform float mhBaseY;
float mhIndoor(vec3 p){p.y-=mhBaseY;
 float inX=step(mhHall.x,p.x)*step(p.x,mhHall.y)*step(mhHall.z,p.z)*step(p.z,mhHall.w);
 return 1.-.28*inX*step(p.y,8.5)-.5*inX*step(8.55,p.y)*step(p.y,13.3);}
`;

function prepare(THREE,ctx){
 const {texture,binary,textures,look}=ctx;
 const mh=n=>texture('mh/'+n,false);
 const uvTex=n=>{const t=texture('mh/'+n,true);t.flipY=false;return t;};
 const kTex=look.tex;
 // v111: noise texture for the weathering shader (see MH_TEXNOISE).
 const noiseTex=(()=>{const N=256,d=new Uint8Array(N*N*4);let sd=90121;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};const R=new Uint8Array(N*N);for(let i=0;i<N*N;i++)R[i]=Math.floor(rnd()*256);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4;d[i]=R[y*N+x];d[i+1]=R[((y+17)%N)*N+(x+37)%N];d[i+2]=0;d[i+3]=255;}
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;})();
 const shared={
  tNoiseW:{value:noiseTex},
  tRust:{value:mh('rust.jpg')},tLichen:{value:uvTex('lichen_atlas.png')},tMoss:{value:textures.moss},tFlake:{value:kTex['f-green']},
  mhHall:{value:new THREE.Vector4(-175.2,-149.8,177.8,200.2)},mhBaseY:{value:BASE},mhAttic:{value:new THREE.Vector4(0,0,0,0)},
  uRust:{value:1},uMould:{value:1},uLichen:{value:1},uMoss:{value:1}};
 const mats=[];
 // ---------- weathering material for the Blender models ----------
 function weather(o){
  const useUV=!!o.map;
  const m=new THREE.MeshLambertMaterial({color:0xffffff,side:o.side||THREE.FrontSide,vertexColors:true});
  const U=Object.assign({},shared,{
   tBase:{value:useUV?uvTex(o.map):mh(o.base)},tWorn:{value:mh(o.worn||o.base||'rust.jpg')},
   uScale:{value:o.scale??.8},uRustK:{value:o.rust??.6},uMouldK:{value:o.mould??.5},uLichK:{value:o.lichen??.4},uMossK:{value:o.moss??.25},
   uPlastic:{value:o.plastic?1:0},uHasWorn:{value:o.worn?1:0},uTint:{value:new THREE.Color(o.tint??0xffffff)}});
  m.userData.U=U;
  m.onBeforeCompile=sh=>{
   Object.assign(sh.uniforms,U);
   sh.vertexShader='varying vec3 vWP;varying vec3 vWN;varying vec4 vWt;varying vec2 vUv0;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);vWt=vec4(color.rgb,1.);vUv0=${useUV?'uv':'vec2(0.)'};`);
   sh.fragmentShader=`varying vec3 vWP;varying vec3 vWN;varying vec4 vWt;varying vec2 vUv0;
uniform sampler2D tBase,tWorn,tRust,tLichen,tMoss,tFlake;uniform float uScale,uRustK,uMouldK,uLichK,uMossK,uPlastic,uHasWorn,uRust,uMould,uLichen,uMoss;uniform vec3 uTint;
#define MH_TEXNOISE
`+NOISE+MOULD+LICHEN+INDOOR+sh.fragmentShader.replace('#include <color_fragment>',`
 vec3 P=vWP;vec3 N=normalize(vWN);vec4 W=vWt;
 wSetup(P,N);
 vec3 base=${useUV?'wLin(texture2D(tBase,vUv0).rgb)':'wT(tBase,uScale)'}*uTint;
 float h=wLum(base);
 float n1=wF(P*1.1),n2=wN(P*3.7+11.),L=wF(P*.4+vec3(23.,5.,1.));
 vec3 col=base*mix(.86,1.1,L);
 if(uPlastic>.5)col=mix(col,col*vec3(1.,.88,.62),clamp(.35+.5*(n1-.5)+.3*W.g,0.,.8));
 float rw=W.r*uRustK*uRust*1.15+(n1-.5)*.8+(1.-W.b)*.18;
 if(uHasWorn>.5&&rw>.2){float wm=smoothstep(.30,.50,rw+(n2-.5)*.35);if(wm>.01)col=mix(col,${useUV?'col':'wT(tWorn,uScale)*uTint'},wm);}
 if(rw>.45){float rm=smoothstep(.66,.86,rw+(n2-.5)*.3+(.45-h)*.25)*min(1.,uRustK*1.5);if(rm>.01)col=mix(col,wT(tRust,.9),rm);
  float side=1.-abs(N.y),stk=wN(vec3(P.x*7.+P.z*7.,P.y*.35,0.));col=mix(col,col*vec3(.62,.42,.28),side*smoothstep(.62,.9,stk)*clamp(W.r*uRustK*1.5,0.,1.)*.55);}
 col*=mix(.45,1.,W.b);
 float up=clamp(N.y,0.,1.);
 if(uMossK>.01){float mossM=smoothstep(.66,.80,L*.85+up*.18+(W.g-.4)*.35*uMossK*uMoss+(uMossK-.35)*.5+(n2-.5)*.25-(h-.4)*.35)*clamp(up*1.4+.25*(1.-W.b),0.,1.);
  if(mossM>.01){vec3 mc=wT(tMoss,1.6);mc=mix(vec3(wLum(mc)),mc,.6)*vec3(.72,.86,.62);col=mix(col,mc,mossM);}}
 col=blissMould(col,P,N,(W.g-.5)*.12+(1.-W.b)*.10,uMouldK*uMould,tMoss,tFlake);
 float la=0.;if(uLichK>.01&&uLichen>.01)la=smoothstep(.71,.79,wF(P*.35+41.)+(W.g-.4)*.3+up*.04+(uLichK-.4)*.12)*uLichen;
 if(la>.01){vec4 lc=wLichen(tLichen,P,7.,la*.9);if(lc.a>.01){lc.rgb=mix(vec3(wLum(lc.rgb)),lc.rgb,.7)*.85;col=mix(col,lc.rgb,lc.a*.8*smoothstep(0.,.6,la));}}
 diffuseColor.rgb*=col;`).replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mhIndoor(vWP);');
  };
  m.customProgramCacheKey=()=>'mh-weather-v3-'+useUV+'-'+(o.worn?1:0);
  mats.push(m);return m;
 }
 const P=(b,x={})=>Object.assign({base:b+'.jpg',worn:b+'_worn.jpg',scale:.8,rust:.75,mould:.45,lichen:.45,moss:.25},x);
 const DEF={
  paintTeal:P('paintTeal'),paintGreen:P('paintGreen'),paintBlue:P('paintBlue'),paintCream:P('paintCream',{rust:.55}),paintGrey:P('paintGrey'),
  steel:{base:'steel.jpg',worn:'steel_worn.jpg',scale:1,rust:1,mould:.3,lichen:.35},
  darkSteel:{base:'steel_worn.jpg',scale:1,rust:1.1,tint:0x8a8a8a,lichen:.3},
  rust:{base:'rust.jpg',scale:.9,rust:0,lichen:.5},rubber:{base:'rubber.jpg',rust:0,mould:.3,lichen:.15},
  granite:{base:'granite.jpg',rust:0,lichen:.5,moss:.3,mould:.3},solder:{base:'steel.jpg',tint:0xd8dcd8,rust:0,lichen:.2},
  concrete:{base:'concrete.jpg',scale:.25,rust:0,mould:.7,lichen:.3,moss:.5},
  brickWhite:{base:'brickWhite.jpg',scale:.33,rust:0,mould:.9,lichen:.45,moss:.4},
  planks:{base:'planks.jpg',scale:.35,rust:0,mould:.7,lichen:.3,moss:.3},woodRot:{base:'woodRot.jpg',scale:.45,rust:0,mould:.7,lichen:.4,moss:.5},
  crateWood:{base:'crateWood.jpg',scale:.5,rust:0,mould:.6,lichen:.45,moss:.25},chipboard:{base:'chipboard.jpg',scale:.6,rust:0,mould:.8,lichen:.3},
  slate:{base:'slate.jpg',scale:1,rust:0,mould:.6,lichen:.5,moss:.6},straw:{base:'straw.jpg',scale:1.5,rust:0,mould:.8,lichen:.2},
  plasticGrey:{base:'plasticGrey.jpg',plastic:true,rust:0,mould:.5,lichen:.45,moss:.05},plasticCream:{base:'plasticCream.jpg',plastic:true,rust:0,mould:.5,lichen:.45,moss:.05},
  plasticDark:{base:'plasticDark.jpg',rust:0,mould:.4,lichen:.4},pcbTri:{base:'pcb.jpg',scale:2,rust:0,mould:.5,lichen:.2},
  wire:{base:'steel.jpg',tint:0xb87a48,rust:.4,lichen:0}};
 const cacheM=new Map();
 function material(name){
  if(cacheM.has(name))return cacheM.get(name);let m;
  if(name==='glass'||name==='glassDirty')m=new THREE.MeshLambertMaterial({color:name==='glass'?0x9fb4a8:0x7d8d74,transparent:true,opacity:name==='glass'?.28:.5,depthWrite:false,side:THREE.DoubleSide});
  else if(name==='oil')m=new THREE.MeshPhongMaterial({color:0x0b0a08,shininess:90,specular:0x444444,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  else if(name==='lampTube')m=new THREE.MeshLambertMaterial({color:0x9aa39a});
  else if(name==='restape'||name==='ptape'){m=new THREE.MeshLambertMaterial({map:uvTex(name==='restape'?'restape.png':'ptape.jpg'),alphaTest:.4,side:THREE.DoubleSide});m.map.wrapS=THREE.RepeatWrapping;}
  else if(name.startsWith('photo_'))m=weather({map:name.slice(6)+'.jpg',plastic:true,rust:0,mould:.4,lichen:.45,moss:.05});
  else if(name==='panel'||name==='pcb'||name.startsWith('crate_')){
   const file=name==='panel'?'panels.jpg':name+'.jpg';
   m=name.startsWith('crate_')?weather({map:file,rust:0,mould:.6,lichen:.5,moss:.2}):weather({map:file,rust:.5,mould:.4,lichen:.35,moss:.1});}
  else m=weather(DEF[name]||DEF.paintGrey);
  cacheM.set(name,m);return m;
 }
 // ---------- loaders ----------
 function parseMesh(buf){
  const dv=new DataView(buf);if(String.fromCharCode(...new Uint8Array(buf,0,4))!=='NMS1')throw new Error('Kein NMS1');
  const nV=dv.getUint32(4,true),nI=dv.getUint32(8,true),nG=dv.getUint32(12,true),big=dv.getUint8(16);let o=17;const groups=[];
  for(let i=0;i<nG;i++){const l=dv.getUint8(o);o++;const name=new TextDecoder().decode(new Uint8Array(buf,o,l));o+=l;groups.push({name,start:dv.getUint32(o,true),count:dv.getUint32(o+4,true)});o+=8;}
  while(o%4)o++;
  const pos=new Float32Array(buf,o,nV*3);o+=nV*12;const uv=new Float32Array(buf,o,nV*2);o+=nV*8;
  const nor=new Int8Array(buf,o,nV*4);o+=nV*4;const col=new Uint8Array(buf,o,nV*4);o+=nV*4;
  const idx=big?new Uint32Array(buf,o,nI):new Uint16Array(buf,o,nI);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  g.setAttribute('normal',new THREE.Int8BufferAttribute(Int8Array.from({length:nV*3},(_, i)=>nor[Math.floor(i/3)*4+i%3]),3,true));
  g.setAttribute('color',new THREE.Uint8BufferAttribute(col,4,true));g.setIndex(new THREE.BufferAttribute(idx,1));
  for(let i=0;i<groups.length;i++)g.addGroup(groups[i].start,groups[i].count,i);
  g.computeBoundingSphere();return{geometry:g,groups};
 }
 function leafUV(i){const c=i%4,r=Math.floor(i/4),u0=c/4,u1=(c+1)/4,vT=r/2,vB=(r+1)/2;return[[u0,vB],[u1,vB],[u1,vT],[u0,vT]];}
 let leafMat=null,vineMat=null;
 function parseIvy(buf){
  const dv=new DataView(buf),nL=dv.getUint32(4,true),nVn=dv.getUint32(8,true);let o=12;
  const pos=new Float32Array(nL*12),uv=new Float32Array(nL*8),col=new Float32Array(nL*12),idx=new Uint32Array(nL*6);let seed=nL*7+1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<nL;i++){
   for(let k=0;k<4;k++){pos[i*12+k*3]=dv.getInt16(o,true)/1000;pos[i*12+k*3+1]=dv.getInt16(o+2,true)/1000;pos[i*12+k*3+2]=dv.getInt16(o+4,true)/1000;o+=6;}
   const u=leafUV(dv.getUint8(o));o+=2;const s=.62+rnd()*.3,y=0;
   for(let k=0;k<4;k++){uv[i*8+k*2]=u[k][0];uv[i*8+k*2+1]=u[k][1];col[i*12+k*3]=s*.9;col[i*12+k*3+1]=s;col[i*12+k*3+2]=s*.86;}
   idx.set([i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3],i*6);
  }
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(pos,3));lg.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  lg.setAttribute('color',new THREE.BufferAttribute(col,3));lg.setIndex(new THREE.BufferAttribute(idx,1));lg.computeVertexNormals();
  const vp=[],vi=[],vc=[];let base=0;const t=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
  for(let v=0;v<nVn;v++){
   const n=dv.getUint16(o,true),r0=dv.getUint16(o+2,true)/10000;o+=4;const pts=[];
   for(let k=0;k<n;k++){pts.push(new THREE.Vector3(dv.getInt16(o,true)/1000,dv.getInt16(o+2,true)/1000,dv.getInt16(o+4,true)/1000));o+=6;}
   for(let k=0;k<n;k++){t.subVectors(pts[Math.min(k+1,n-1)],pts[Math.max(k-1,0)]).normalize();a.set(0,1,0);if(Math.abs(t.y)>.9)a.set(1,0,0);a.cross(t).normalize();b.crossVectors(t,a);
    const r=r0*(1-.65*k/Math.max(1,n-1));
    for(let s=0;s<4;s++){const an=s*Math.PI/2,c=Math.cos(an),si=Math.sin(an);vp.push(pts[k].x+(a.x*c+b.x*si)*r,pts[k].y+(a.y*c+b.y*si)*r,pts[k].z+(a.z*c+b.z*si)*r);vc.push(0,.6,.8,1);}
    if(k<n-1)for(let s=0;s<4;s++){const i0=base+k*4+s,i1=base+k*4+(s+1)%4;vi.push(i0,i1,i1+4,i0,i1+4,i0+4);}}
   base+=n*4;
  }
  const vg=new THREE.BufferGeometry();vg.setAttribute('position',new THREE.Float32BufferAttribute(vp,3));vg.setAttribute('color',new THREE.Float32BufferAttribute(vc,4));vg.setIndex(vi);vg.computeVertexNormals();
  if(!leafMat){leafMat=new THREE.MeshLambertMaterial({map:uvTex('ivy_leaves.png'),alphaTest:.45,side:THREE.DoubleSide,vertexColors:true});
   leafMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,shared);sh.vertexShader='varying vec3 vWP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader='varying vec3 vWP;\n'+INDOOR+sh.fragmentShader.replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mhIndoor(vWP);');};
   leafMat.customProgramCacheKey=()=>'mh-leaf-v1';
   vineMat=weather({base:'woodRot.jpg',scale:2,tint:0x9a8a78,rust:0,mould:0,lichen:.2,moss:0});}
  const grp=new THREE.Group();const lm=new THREE.Mesh(lg,leafMat),vm=new THREE.Mesh(vg,vineMat);
  // v111: in the game the leaves do not cast shadows (an alpha tested depth pass for every leaf at
  // each sun-shadow refresh); stems and the hall still do.
  lm.castShadow=false;vm.castShadow=true;lm.receiveShadow=vm.receiveShadow=true;
  grp.add(lm,vm);grp.userData.leaves=nL;return grp;
 }
 // ---------- placement ----------
 const O=new THREE.Vector3(...L.origin);
 const group=new THREE.Group();group.name='Maschinenhalle und Dachboden';ctx.scene.add(group);
 const hall={ready:false,stats:{}};
 function addMesh(buf,pos,yaw=0,name=''){
  const {geometry,groups}=parseMesh(buf);const mesh=new THREE.Mesh(geometry,groups.map(g=>material(g.name)));
  mesh.position.copy(pos);mesh.rotation.y=yaw;mesh.castShadow=mesh.receiveShadow=true;mesh.name=name;group.add(mesh);return mesh;
 }
 function addIvy(buf,pos,yaw=0){const g=parseIvy(buf);g.position.copy(pos);g.rotation.y=yaw;group.add(g);return g;}
 const jobs=[];
 for(const n of ['mh_struct','mh_attic','mh_props'])jobs.push(binary('mh/'+n+'.nmsh').then(b=>addMesh(b,O,0,n)));
 jobs.push(binary('mh/mh_struct_ivy.bin').then(b=>{hall.stats.hallLeaves=addIvy(b,O).userData.leaves;}));
 for(const [name,m]of Object.entries(L.machines)){
  const p=new THREE.Vector3(m.x,m.y,m.z);
  jobs.push(binary('mh/'+name+'.nmsh').then(b=>addMesh(b,p,m.yaw,name)));
  jobs.push(binary('mh/'+name+'_ivy.bin').then(b=>addIvy(b,p,m.yaw)));
 }
 ctx.loading?.start?.();
 hall.loaded=Promise.all(jobs).then(()=>{hall.ready=true;if(ctx.renderer)ctx.renderer.shadowMap.needsUpdate=true;}).catch(e=>{console.error(e);hall.error=e;}).finally(()=>ctx.loading?.end?.());

 // ---------- factory integration (data is shared with factory.js and game.js) ----------
 hall.pieces=list=>list.concat(slabPieces);
 hall.solids=()=>solidList;
 hall.excludes=data.excludes;hall.nearStair=data.nearStair;hall.plants=data.plants;
 hall.vines=list=>list;hall.runnerSeeds=data.runnerSeeds;hall.groundAt=data.groundAt;
 hall.places=()=>[
  {name:'Maschinenhalle (Eingang vom Computerraum)',x:-160,y:L.floor,z:201.5,yaw:0},
  {name:'Wellenlötanlage',x:-157.6,y:L.floor,z:193.6,yaw:0},
  {name:'Bohrautomat mit Lochstreifenleser',x:-166.5,y:L.floor,z:191.8,yaw:Math.PI/2+.5},
  {name:'Spritzgussmaschine',x:-166,y:L.floor,z:193.6,yaw:0},
  {name:'Montageband',x:-165,y:L.floor,z:184.3,yaw:Math.PI+.2},
  {name:'Exzenterpresse und Bestückungsautomat',x:-160.5,y:L.floor,z:188.4,yaw:-Math.PI/2-.3},
  {name:'Birke unter dem Deckenloch',x:-166.5,y:L.floor,z:194.5,yaw:-2.4,pitch:.35},
  {name:'Treppe zum Dachboden',x:-154.6,y:L.floor,z:181.2,yaw:-1.2},
  {name:'Dachboden (oben an der Treppe)',x:-151.4,y:L.attic,z:186,yaw:Math.PI/2},
  {name:'Dachboden: Kisten',x:-160,y:L.attic,z:189,yaw:-Math.PI/2+.3},
  {name:'Dachboden: Regale mit Computern',x:-169.5,y:L.attic,z:186.2,yaw:Math.PI+.3},
  {name:'Dachboden: Birke durchs Dach',x:-167.5,y:L.attic,z:192.5,yaw:-Math.PI/2-.6,pitch:.15}];
 hall.area=data.area;
 // ---------- mould spots on the factory's own concrete ----------
 hall.patchFactoryMaterials=list=>{
  for(const m of list){
   const before=m.onBeforeCompile,key=m.customProgramCacheKey;
   m.onBeforeCompile=function(sh,r){before.call(this,sh,r);Object.assign(sh.uniforms,shared);
    const hook='diffuseColor.rgb*=mix(col,vec3(.5)+col*.9,plainAmt);';
    if(!sh.fragmentShader.includes(hook))return;
    sh.fragmentShader=`uniform sampler2D tMoss,tFlake;\n`+INDOOR+NOISE+MOULD+sh.fragmentShader.replace(hook,hook+`
 {vec3 dp=diffuseColor.rgb;float yy=vKW.y-floorY;
  float bias=.10*(1.-smoothstep(0.,1.3,yy))*(1.-smoothstep(.4,.7,abs(vKN.y)))+.06*smoothstep(7.4,8.4,yy);
  diffuseColor.rgb=blissMould(dp,vKW,vKN,bias,.9,tMoss,tFlake);}`)
     .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );','outgoingLight*=mhIndoor(vKW+vKN*.02);\n gl_FragColor = vec4( outgoingLight, diffuseColor.a );');
   };
   m.customProgramCacheKey=()=>key()+'-mh2';m.needsUpdate=true;
  }
 };
 // ---------- per frame ----------
 // v111: no floating dust (see header). The hall stays visible at any distance: switching it on
 // when one comes near caused a one-off hitch (about 80 ms on an Intel UHD), while drawing it far
 // away costs about 1 ms; off-screen it is culled anyway.
 hall.update=()=>{};
 hall.materials=mats;hall.group=group;hall.layout=L;hall.uniforms=shared;
 return hall;
}
root.NovaMaschinenhalle={prepare,data};
})(window);
