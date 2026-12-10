/* v119: the algae room (Algenraum), from the Algenraum test station v3 (turing.js), as a module
   the game hosts inside its own scene.
   A long concrete computer hall, its board-formed walls, ribbed ceiling and floor weathered by
   damp (tide line, salt, runs, spalling with rust), large fields of crustose lichens, a little
   algae slime at the wet wall foot and round the puddles. At the end of the hall, on a concrete
   plinth, a large tube screen: on it Paul Rendell's Turing machine in Conway's Game of Life
   computes, cell by cell, on the GPU (turing-life.js, tm-pattern.js); the tube always shows the
   whole machine. It doubles the 1s on its tape, stops, and after a while the tube is switched off
   and on again and the machine starts over. Along the walls Soviet mainframes: BESM-6 cabinets on
   one side, an ES-1052 processor, tape units, SM-2103 and Elektronika 100-25 on the other; an
   operator desk with BESM-6 console in front of the tube; one cabinet has fallen over.

   The hall is built in the station's own coordinates inside a group under `parent`:
   x from -RX to RX, z from Z0 (tube wall) to Z1 (entrance wall), floor at y 0, ceiling at H.
   The entrance wall keeps its doorway (centred on x 0, DOOR_W wide, DOOR_H high); the corridor
   behind it and any door are the host's.

   Lights: the hall's own lights (the tube, two neon tubes, the corridor lamp in front of the
   doorway, a weak hemisphere light) are not three.js lights. They are added in the shaders of
   the hall's materials, with three.js' own Blinn-Phong formulas, so the host scene's light count
   and its other materials do not change and nothing outside the hall pays for them. The host's
   own lights (sun, sky light, torch) still reach the hall materials: dim the sun and sky light
   while the player is inside, as with the fog. room.lightMaterial(m) gives a host material
   (MeshPhong or MeshStandard; Lambert lights per vertex and is left as it is) the hall lights too.

   API: NovaAlgenraum.create({THREE,renderer,parent,audio,volume}) -> room
     room.group, room.fog {color,density}, room.background, room.ready (Promise: photos loaded,
     painted textures done; await before warmup), room.update(dt,{camera,playing,near}),
     room.blocked(x,z,r), room.floorY(x,z), room.screen {look,view,fov} (world),
     room.nearScreen(eye,dir), room.toggleZoom(), room.zoomed, room.zoomBlend,
     room.applyZoom(camera,baseFov), room.tempo(±1), room.state, room.warmup(queue,camera,patch),
     room.places, room.dims, room.lightMaterial(m). */
(function(root){
'use strict';

// ---------- Dimensions (metres, hall coordinates) ----------
const RX=7,Z0=-13,Z1=11,H=5.4;                    // hall: x ±7, z from the tube wall to the entrance wall, height
const DOOR_W=1.8,DOOR_H=2.6,WALL=.4;               // doorway in the entrance wall; wall thickness
const EYE=1.62;
const PLINTH={w:5.0,h:.95,d:3.4};                 // concrete plinth of the tube, against the end wall
const TUBE={w:3.6,h:2.7,bw:4.45,bh:3.55,bd:.42,y:PLINTH.h+.24+3.55/2};   // glass, bezel, bezel depth, centre height
TUBE.z=Z0+PLINTH.d+.12;                            // front face of the bezel
const DESK_Z=Z0+7.8;                               // operator desk in front of the tube
const DRIPS=[[1.6,DESK_Z+2.1],[-4.0,2.0],[4.8,3.0]];   // places that always hold a puddle
const FOG={color:0x050605,density:.034};
const FOV_WALK=70,FOV_SCREEN=58;                   // the station's E zoom: 70° → 58°
const TEMPI=[30,60,120,240,480,960,1920,3840];
const HOLD=50,OFF=3.0,DARK=2.2,ON=2.4;
const SIGHT={cx:868,cy:838,w:2380};                // the whole machine, always: 1736 × 1676 cells across the 4:3 picture
// [x, z, yaw, pitch] in hall coordinates (yaw 0 looks towards −z, the tube).
const PLACES={'Eingang':[0,Z1-1,0,.06],'Vor dem Bildschirm':[0,Z0+PLINTH.d+1.9,0,.3],'Am Pult':[0,DESK_Z+.95,0,.1],
 'Zwischen den BESM-6-Schränken':[-RX+2.4,Z0+9.5,Math.PI/2-.35,.05],'Bei den Bandgeräten':[RX-2.4,Z0+8.4,-Math.PI/2+.4,.05],
 'Bei der Pfütze':[5.2,4.6,.245,-.5],'Unter dem Bildschirm':[1.2,Z0+PLINTH.d+.9,.25,.62]};
// Photographs. Identical files the game already has are loaded from there.
const ASSET={
 board:'assets/algenraum/board-concrete.jpg',floor:'assets/algenraum/floor.jpg',algae:'assets/algenraum/algae.jpg',
 facade:'assets/keller/concrete-facade.jpg',spalled:'assets/keller/concrete-spalled.jpg',slab:'assets/keller/f-slab.jpg',rust:'assets/rust.webp',
 rack:'assets/keller/besm6-rack.jpg',panel:'assets/keller/besm6-panel.jpg',side:'assets/keller/besm6-side.jpg',wood:'assets/keller/besm6-wood.jpg',
 console:'assets/bliss/besm6-console.jpg',lamps:'assets/bliss/besm6-lamps.jpg',
 es1052:'assets/keller/es1052-panel.jpg',e60:'assets/keller/e60-drives.jpg',sm2103:'assets/keller/sm2103-panel.jpg',e100:'assets/keller/e100-panel.jpg',
 lfield:'assets/wohnblock-boden/flechtenfeld.png',rosettes:'assets/wohnblock-boden/flechtenrosetten.png',latlas:'assets/mh/lichen_atlas.png'};

function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}

// ---------- Shader noise ----------
// Integer-free value noise (no sin()); the cell hash of the algae web is Dave Hoskins' sine-free
// hash (the station used fract(sin(..)), which gives artefacts on D3D11).
// v121: the weathering calls algF() (five octaves of algN) seven to twelve times. With a fixed count the
// driver's compiler writes the loop out five times at every one of those places and then took 8–14 s per
// material to digest it (nine such materials: most of the bunker's loading time). The count is the same,
// but written so that the compiler cannot know it (viewMatrix[3][3] is always 1): it keeps the loop a loop,
// the sum is the same, and a material links in a third of the time. WebGL 1 allows only fixed counts.
const NOISE=`
#ifndef NOVA_LOOP
#if __VERSION__ >= 300
#define NOVA_LOOP (int(viewMatrix[3][3])-1)
#else
#define NOVA_LOOP 0
#endif
#endif
float algH(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float algN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(algH(i),algH(i+vec3(1,0,0)),f.x),mix(algH(i+vec3(0,1,0)),algH(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(algH(i+vec3(0,0,1)),algH(i+vec3(1,0,1)),f.x),mix(algH(i+vec3(0,1,1)),algH(i+vec3(1,1,1)),f.x),f.y),f.z);}
float algF(vec3 p){float s=0.,a=.5;for(int i=0;i<5+NOVA_LOOP;i++){s+=a*algN(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
vec2 algPl(vec3 p,vec3 n){vec3 w=abs(n);return w.y>.6?p.xz:(w.x>w.z?p.zy:p.xy);}
vec2 algH2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float algWeb(vec2 x){vec2 i=floor(x),f=fract(x);float d1=8.,d2=8.;
 for(int j=-1;j<=1+NOVA_LOOP;j++)for(int k=-1;k<=1+NOVA_LOOP;k++){vec2 g=vec2(float(k),float(j));vec2 o=algH2(i+g);vec2 r=g+o-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}
 return sqrt(d2)-sqrt(d1);}`;
// The hall lights, evaluated like three.js' own point and hemisphere lights (r128: Phong and
// Standard define RE_Direct, `geometry`, `material` and `irradiance` at this point).
const LIGHT_N=4;
const LIGHT_PARS=`uniform vec3 algLP[${LIGHT_N}];uniform vec3 algLC[${LIGHT_N}];uniform vec2 algLD[${LIGHT_N}];uniform vec3 algSky;uniform vec3 algGround;uniform vec3 algUp;`;
// The loop is unrolled by three.js (its #pragma); the distance falloff is three's own
// (non-physical mode: every hall light has a cutoff distance and a decay).
const LIGHT_CODE=`
{vec3 hallLv;float hallLd;IncidentLight hallLight;hallLight.visible=true;
 #pragma unroll_loop_start
 for ( int i = 0; i < ${LIGHT_N}; i ++ ) {
  hallLv=(viewMatrix*vec4(algLP[ i ],1.)).xyz-geometry.position;hallLd=length(hallLv);hallLight.direction=hallLv/max(hallLd,1e-4);
  #if defined( PHYSICALLY_CORRECT_LIGHTS )
  hallLight.color=algLC[ i ]*punctualLightIntensityToIrradianceFactor(hallLd,algLD[ i ].x,algLD[ i ].y);
  #else
  hallLight.color=algLC[ i ]*pow(clamp(1.-hallLd/algLD[ i ].x,0.,1.),algLD[ i ].y);
  #endif
  RE_Direct(hallLight,geometry,material,reflectedLight);
 }
 #pragma unroll_loop_end
 #if defined( RE_IndirectDiffuse )
 vec3 hallHemi=mix(algGround,algSky,.5*dot(geometry.normal,(viewMatrix*vec4(algUp,0.)).xyz)+.5);
 #ifndef PHYSICALLY_CORRECT_LIGHTS
 hallHemi*=PI;
 #endif
 irradiance+=hallHemi;
 #endif
}
`;

function create({THREE,renderer,parent,audio:getAudio=()=>null,volume=()=>1,gen=null,tempo=null,hideWhenFar=true}={}){
 const data=root.NOVA_TM;if(!data)throw new Error('tm-pattern.js fehlt');
 if(!root.NovaTuringLife)throw new Error('turing-life.js fehlt');
 if(!parent)throw new Error('Algenraum: parent fehlt');
 const V3=THREE.Vector3;
 const group=new THREE.Group();group.name='Algenraum';parent.add(group);
 // Everything rendered into targets by the machine goes through gpu(): the host's render target,
 // cube face, mip level and pending shadow update are restored afterwards.
 function gpu(fn){
  const rt=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0,shadow=renderer.shadowMap.needsUpdate;
  try{return fn();}finally{renderer.setRenderTarget(rt,face,mip);renderer.shadowMap.needsUpdate=shadow;}
 }

 // ---------- Photographs ----------
 const url=p=>root.NOVA_ASSET_DATA?.[p]||p;
 const imgLoader=new THREE.ImageLoader(),images={},loading=[],paints=[],texCache=new Map();
 function image(key){
  if(!images[key]){const p=ASSET[key];
   images[key]=new Promise(ok=>imgLoader.load(url(p),ok,undefined,()=>{console.error('Algenraum: Bild fehlt: '+p);ok(null);}));
   loading.push(images[key]);}
  return images[key];
 }
 // One texture per photograph and wrap mode (the station made a texture per use of the same photo).
 function photo(key,repeat=true){
  const id=key+(repeat?':r':':c');if(texCache.has(id))return texCache.get(id);
  const t=new THREE.Texture();t.wrapS=t.wrapT=repeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
  image(key).then(img=>{if(img){t.image=img;t.needsUpdate=true;}});
  texCache.set(id,t);return t;
 }
 // Painted textures need the photographs first: they are painted as soon as those are in.
 const paint=(keys,fn)=>paints.push(Promise.all(keys.map(image)).then(imgs=>{if(imgs.every(Boolean))fn(...imgs);}));
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};

 function worldUV(geo,T){
  const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
   let u,v;if(Math.abs(ny)>.7){u=x;v=z;}else{const l=Math.hypot(nx,nz)||1;u=(-x*nz+z*nx)/l;v=y;}uv[i*2]=u/T;uv[i*2+1]=v/T;}
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
 }
 const solids=[];                                   // walking obstacles: axis-aligned rectangles in x/z
 function solid(x0,z0,x1,z1){solids.push({x0:Math.min(x0,x1),z0:Math.min(z0,z1),x1:Math.max(x0,x1),z1:Math.max(z0,z1)});}
 function add(geo,mat,par=group){const m=new THREE.Mesh(mat.userData.T?worldUV(geo,mat.userData.T):geo,mat);par.add(m);return m;}
 function box(x,y,z,w,h,d,mat,yaw=0,par=group){const g=new THREE.BoxGeometry(w,h,d);if(yaw)g.rotateY(yaw);g.translate(x,y,z);return add(g,mat,par);}

 // ---------- Hall lights (in the shaders) and the hall frame ----------
 const tubeColor=new THREE.Color(0x9cf2b2),neonColor=new THREE.Color(0xd8dece);
 const LIGHTS=[                                     // tube, two neon tubes, corridor lamp in front of the doorway
  {pos:new V3(0,TUBE.y-.2,TUBE.z+2.2),color:tubeColor,intensity:1.0,distance:19,decay:1.45},
  {pos:new V3(-3.2,H-1.1,Z0+10.5),color:neonColor,intensity:.55,distance:15,decay:1.5},
  {pos:new V3(3.2,H-1.1,Z0+16.5),color:neonColor,intensity:.55,distance:15,decay:1.5},
  {pos:new V3(0,DOOR_H-.3,Z1+4),color:neonColor,intensity:.3,distance:6,decay:1.5}];
 const U={inv:{value:new THREE.Matrix4()},
  lp:{value:LIGHTS.map(()=>new V3())},lc:{value:LIGHTS.map(l=>l.color.clone().multiplyScalar(l.intensity))},
  ld:{value:LIGHTS.map(l=>new THREE.Vector2(l.distance,l.decay))},
  sky:{value:new THREE.Color(0x8e9496).multiplyScalar(.2)},ground:{value:new THREE.Color(0x1c1e18).multiplyScalar(.2)},up:{value:new V3(0,1,0)}};
 function syncFrame(){
  group.updateWorldMatrix(true,false);
  U.inv.value.copy(group.matrixWorld).invert();
  LIGHTS.forEach((l,i)=>U.lp.value[i].copy(l.pos).applyMatrix4(group.matrixWorld));
  U.up.value.set(0,1,0).transformDirection(group.matrixWorld);
 }
 function lightShader(sh){
  Object.assign(sh.uniforms,{algLP:U.lp,algLC:U.lc,algLD:U.ld,algSky:U.sky,algGround:U.ground,algUp:U.up});
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+LIGHT_PARS)
   .replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n'+LIGHT_CODE);
 }

 // ---------- Weathering: damp concrete, lichen fields, a little algae ----------
 // All concrete, and less of it on the machines, gets this shader. It works in hall space, from
 // photographs mixed by noise:
 // - damp: a dark band of rising damp at the foot of the walls with an irregular tide line, white
 //   salt (efflorescence) along that line; damp, darker zones under the ceiling joints;
 // - runs below the ceiling: dark water runs and pale calcite runs, shaped by the runs in the
 //   concrete facade photograph;
 // - spalling: patches where the surface has come off (the spalled-concrete photograph, darker,
 //   rough), with rust bleeding out of the exposed reinforcement below;
 // - lichen fields: large, coherent fields of crustose lichens (Lecanora muralis rosettes, a few
 //   Xanthoria and Parmelia), dense and closed in the middle, breaking up into single rosettes at
 //   the edge. They are largest on surfaces facing the tube and near it: they grow towards its light;
 // - algae only as thin dark-green slime at the wet wall foot and round the puddles.
 // - floor: puddles (dark, glossy), pale salt rings of dried puddles.
 const WEA={algae:null,streak:null,lichen:null,spall:null,rust:null,tube:new V3(0,TUBE.y,TUBE.z+.3)};
 function weatherShader(sh,{amount=1,runs=1,puddles=0,ceiling=H,concrete=1,lichen=1,machine=0,net=0}){
  const drips=DRIPS.map(([x,z])=>`smoothstep(1.25,.2,length(p.xz-vec2(${x.toFixed(2)},${z.toFixed(2)})))`).join('+');
  const f=v=>v.toFixed(3);
  for(const k of ['algae','streak','lichen','spall','rust'])sh.uniforms['alg_'+k]={value:WEA[k]};sh.uniforms.algTube={value:WEA.tube};sh.uniforms.algInv=U.inv;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAlgW;varying vec3 vAlgN;uniform mat4 algInv;')
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvAlgW=(algInv*modelMatrix*vec4(transformed,1.0)).xyz;vAlgN=normalize(mat3(algInv)*mat3(modelMatrix)*objectNormal);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAlgW;varying vec3 vAlgN;uniform sampler2D alg_algae,alg_streak,alg_lichen,alg_spall,alg_rust;uniform vec3 algTube;float algWet;'+NOISE)
   .replace('#include <map_fragment>',`#include <map_fragment>
 {vec3 p=vAlgW,n=normalize(vAlgN);algWet=0.;
  float vert=1.-smoothstep(.45,.75,abs(n.y)),up=smoothstep(.6,.9,n.y),down=smoothstep(.6,.9,-n.y);
  float u=abs(n.x)>abs(n.z)?p.z:p.x;vec2 pl=algPl(p,n);
  float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
  float pud=0.;
  ${puddles?`{float q=algF(vec3(p.xz*.23,4.1))+.32*(${drips});pud=smoothstep(.635,.66,q)*up;
   float ring=exp(-pow((q-.60)/.008,2.));          // salt rings where puddles dried
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.71,.66),ring*.18*(1.-pud));
   float stain=smoothstep(.45,.6,algF(vec3(p.xz*.11,8.)))*(1.-pud);diffuseColor.rgb*=1.-.3*stain;}`:''}
  ${concrete?`
  // rising damp with an irregular tide line and salt along it
  float tide=.55+1.5*algF(vec3(u*.22,0.,2.));
  float damp=vert*(1.-smoothstep(tide-.35,tide,p.y));
  diffuseColor.rgb*=1.-.38*damp*(.7+.3*algN(p*2.3));
  float salt=vert*exp(-pow((p.y-tide+.02)/.07,2.))*smoothstep(.35,.6,algN(vec3(u*1.7,p.y*3.,5.)));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.80),salt*.55);
  algWet=max(algWet,damp*.35);
  // damp under the ceiling joints
  float top=smoothstep(${f(ceiling-1.6)},${f(ceiling-.2)},p.y+.8*algN(vec3(u*.8,0.,9.)))*(vert+down*.6);
  diffuseColor.rgb*=1.-.3*top*smoothstep(.4,.65,algF(p*.5+2.));
  // spalling with rust bleeding from the exposed reinforcement
  {float sm=algF(p*vec3(.55,.45,.55)+20.);float sp=smoothstep(.69,.71,sm);
   vec3 rough=texture2D(alg_spall,pl*.55).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb,rough*vec3(.62,.60,.56)*(.5+.6*lum),sp);
   diffuseColor.rgb*=1.-.45*smoothstep(.66,.69,sm)*(1.-sp);
   float bleed=vert*smoothstep(.72,.82,algN(vec3(u*5.,0.,1.)))*smoothstep(.60,.69,algF(p*vec3(.55,.16,.55)+20.));
   diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(alg_rust,vec2(u*.4,p.y*.25)).rgb*.8,bleed*.5);}
  `:''}
  ${runs?`{float col=smoothstep(.55,.68,algN(vec3(u*1.3,0.,7.)))*vert;
   float s=1.-dot(texture2D(alg_streak,vec2(u*.31,p.y*.18)).rgb,vec3(.33));
   float len=smoothstep(${f(ceiling-3.6)},${f(ceiling-.3)},p.y+1.6*algN(vec3(u*2.1,0.,3.)));
   float run=smoothstep(.45,.75,s)*col*len*${f(runs)};
   float calc=step(.5,algN(vec3(u*.9,0.,13.)));                                // pale calcite runs or dark water runs
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.05,.055,.05),vec3(.80,.80,.76),calc),run*mix(.75,.5,calc));
   algWet=max(algWet,run*(1.-calc));}`:''}
  // thin algae slime: wet wall foot, puddle rims
  {float slime=vert*(1.-smoothstep(.0,.35+.3*algN(vec3(u*.7,0.,4.)),p.y))*smoothstep(.45,.6,algF(p*.6+6.))*${f(amount)}*${concrete?1:0}.;
   ${puddles?`slime=max(slime,smoothstep(.5,.6,algF(vec3(p.xz*.23,4.1))+.32*(${drips}))*(1.-pud)*smoothstep(.4,.55,algN(p*1.7)));`:''}
   vec3 alg=texture2D(alg_algae,pl*.42).rgb*vec3(.55,.62,.45);
   diffuseColor.rgb=mix(diffuseColor.rgb,alg*.55,slime*.7);algWet=max(algWet,slime*.8);}
  ${machine?`// worn enamel: chipped down to rust, scratches, dirt runs, grime at the foot
  {float ch=algF(p*vec3(2.2,1.9,2.2)+5.)+.18*algF(p*9.);
   float chip=smoothstep(.55,.58,ch),rim=smoothstep(.51,.55,ch)*(1.-chip);
   vec3 rust=texture2D(alg_rust,pl*.6).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb,rust*.85,chip);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.45+.03,rim*.6);
   float bloom=smoothstep(.5,.72,algF(p*.9+12.));diffuseColor.rgb=mix(diffuseColor.rgb,rust*.55,bloom*.7);
   float sc=1.-smoothstep(.0,.03,abs(fract(dot(pl,vec2(7.3,2.1))+.4*algN(p*3.))-.5)-.47);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.6,sc*.25*step(.5,algN(p*1.4)));
   float dr=1.-dot(texture2D(alg_streak,vec2(pl.x*.5,p.y*.3)).rgb,vec3(.33));
   diffuseColor.rgb*=1.-.45*smoothstep(.4,.8,dr)*vert;
   diffuseColor.rgb*=1.-.4*(1.-smoothstep(${f(PLINTH.h+.1)},${f(PLINTH.h+1.4)},p.y));
   algWet=max(algWet,.15*chip);}`:''}
  ${lichen?`// lichen fields
  {vec3 tv=algTube-p;float td=length(tv);float light=max(0.,dot(n,tv/td))*exp(-td/6.)+.25*exp(-td/3.);
   float field=algF(vec3(pl*.17,${f(31+amount)}))+.55*algF(vec3(pl*.06,3.))-.40+.22*light+.03*up;
   float cov=smoothstep(.50,.70,field)*${f(amount)}*(1.-pud)*(1.-.6*algWet);
   vec4 cr=texture2D(alg_lichen,pl*1.05);vec4 cr2=texture2D(alg_lichen,pl*.62+.37);
   float fill=smoothstep(.75,1.,cov);
   vec3 crust=mix(vec3(.47,.49,.41),vec3(.56,.55,.44),algN(p*1.3))*(.75+.4*algN(p*9.));
   diffuseColor.rgb=mix(diffuseColor.rgb,crust,fill*.7);
   float a1=cr.a*smoothstep(.12,.32,cov),a2=cr2.a*smoothstep(.25,.5,cov);
   diffuseColor.rgb=mix(diffuseColor.rgb,cr2.rgb*vec3(1.,1.03,.86),a2*.9);
   diffuseColor.rgb=mix(diffuseColor.rgb,cr.rgb*vec3(1.04,1.07,.88),a1*.95);
   diffuseColor.rgb*=1.-.25*(smoothstep(.06,.14,cov)-smoothstep(.14,.30,cov));}`:''}
  ${net?`// a web of filamentous algae: threads along cell edges at two scales, warped, densest low down
  // and along the bezel, with green slime filling the meshes where it is thickest
  {vec2 w=(pl+.75*vec2(algF(p*1.1),algF(p*1.1+7.))-.25)*vec2(1.,.55);   // stretched downwards: the threads hang
   float br=smoothstep(.38,.62,algN(vec3(w*2.3,1.)));                        // threads break off and start again
   float t1=(1.-smoothstep(.008,.032,algWeb(w*3.4)))*br,t2=(1.-smoothstep(.006,.022,algWeb(w*8.9+3.)))*smoothstep(.3,.6,algN(vec3(w*4.1,5.)));
   float dens=smoothstep(.55,.92,algF(p*.7+40.)+.7*(1.-smoothstep(${f(PLINTH.h)},${f(PLINTH.h+2.4)},p.y))+.15*algN(p*2.))*${f(net)};
   float th=max(t1*smoothstep(.1,.45,dens),t2*smoothstep(.4,.85,dens));
   float mesh=smoothstep(.75,.95,dens)*smoothstep(.2,.6,algN(vec3(w*5.,3.)));
   vec3 alg=texture2D(alg_algae,pl*.9).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb,alg*vec3(.45,.6,.35)*.7,mesh*.55);
   diffuseColor.rgb*=1.-.45*smoothstep(.05,.6,dens)*(1.-smoothstep(.0,.09,min(algWeb(w*3.4),algWeb(w*8.9+3.)+.03)))*(1.-th);
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.05,.09,.035),vec3(.20,.31,.09),algN(p*13.))*(.8+.5*alg.g),th*.95);
   algWet=max(algWet,th*.6+mesh*.4);}`:''}
  ${puddles?`diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.3+vec3(.01,.016,.014),pud);algWet=max(algWet,pud);`:''}
  }`)
   .replace('#include <specularmap_fragment>','#include <specularmap_fragment>\nspecularStrength*=.1+2.*algWet;');
 }
 // Every lit material of the hall: the hall lights, and the weathering where asked for.
 function prepare(mat,wea=null){
  const key='algenraum-v2-'+(wea?'w-'+[wea.key,wea.amount,wea.runs,wea.puddles,wea.ceiling,wea.concrete,wea.lichen,wea.machine,wea.net].join(','):'lit');
  mat.onBeforeCompile=sh=>{if(wea)weatherShader(sh,wea);lightShader(sh);};
  mat.customProgramCacheKey=()=>key;
  return mat;
 }
 const weather=(mat,o)=>prepare(mat,{amount:1,runs:1,puddles:0,ceiling:H,concrete:1,lichen:1,machine:0,net:0,key:'a',...o});
 const phongLit=o=>prepare(new THREE.MeshPhongMaterial(o));
 // The lichen crust, painted once at load: the four Lecanora muralis rosettes, the small rosettes
 // of the lichen field photograph and, sparsely, Xanthoria and Parmelia from the factory atlas,
 // scattered at random sizes and turns over a tile that repeats without seams (alpha = lichen).
 function lichenCrust(){
  const S=1024,c=canvas(S,S),t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
  paint(['lfield','rosettes','latlas'],(lfield,rosettes,latlas)=>{
   const g=c.getContext('2d'),r=rng(0x11c4e);
   const stamp=(src,sx,sy,sw,sh,size,alpha=1)=>{const x=r()*S,y=r()*S,rot=r()*6.283,k=size/Math.max(sw,sh);
    for(const ox of [-S,0,S])for(const oy of [-S,0,S]){if(x+ox<-size||x+ox>S+size||y+oy<-size||y+oy>S+size)continue;
     g.save();g.globalAlpha=alpha;g.translate(x+ox,y+oy);g.rotate(rot);g.drawImage(src,sx,sy,sw,sh,-sw*k/2,-sh*k/2,sw*k,sh*k);g.restore();}};
   for(let i=0;i<70;i++)stamp(lfield,r()*824,r()*238,200,200,120+r()*160,.9);
   for(let i=0;i<46;i++){const q=Math.floor(r()*4);stamp(rosettes,(q%2)*512,Math.floor(q/2)*512,512,512,90+r()*170);}
   for(let i=0;i<7;i++){const q=[0,1,4,5,6,7][Math.floor(r()*6)];stamp(latlas,(q%4)*256,Math.floor(q/4)*256,256,256,50+r()*70,.95);}
   t.needsUpdate=true;
  });
  return t;
 }

 // ---------- Materials ----------
 WEA.algae=photo('algae');WEA.streak=photo('facade');WEA.spall=photo('spalled');WEA.rust=photo('rust');WEA.lichen=lichenCrust();
 const phong=(map,color,T,alg,shin=14)=>{const m=new THREE.MeshPhongMaterial({map,color,specular:0x2a2e2a,shininess:shin});m.userData.T=T;return alg?weather(m,alg):prepare(m);};
 const M={wall:phong(photo('board'),0xa2a39c,3.6,{amount:1,runs:1,key:'w'},18),floor:phong(photo('floor'),0x8d8a80,3.2,{amount:.75,runs:0,puddles:1,key:'f'},40),
  ceil:phong(photo('slab'),0x77786f,3.0,{amount:.35,runs:0,key:'c'},10),beam:phong(photo('spalled'),0x8e8d86,2.2,{amount:1,runs:.6,key:'b'},14),
  plinth:phong(photo('spalled'),0x8f8e86,2.0,{amount:.9,runs:.4,key:'p'},16),rust:phong(photo('rust'),0x8b8579,1.6)};
 const D={};for(const k of ['rack','panel','side','console','lamps','wood','es1052','e60','sm2103','e100'])D[k]=photo(k,false);

 // ---------- Hall ----------
 {const L=Z1-Z0,ZC=(Z0+Z1)/2;
  box(0,-.1,ZC,RX*2+.8,.2,L+.8,M.floor);
  box(0,H+.15,ZC,RX*2+.8,.3,L+.8,M.ceil);
  box(-RX-.2,H/2,ZC,.4,H,L+.8,M.wall);box(RX+.2,H/2,ZC,.4,H,L+.8,M.wall);
  box(0,H/2,Z0-.2,RX*2+.8,H,.4,M.wall);
  // Entrance wall with the doorway (the corridor behind it is the host's).
  const seg=(x0,x1,y0,y1)=>box((x0+x1)/2,(y0+y1)/2,Z1+.2,x1-x0,y1-y0,.4,M.wall);
  seg(-RX-.4,-DOOR_W/2,0,H);seg(DOOR_W/2,RX+.4,0,H);seg(-DOOR_W/2,DOOR_W/2,DOOR_H,H);
  // Ribbed ceiling: precast beams across the hall every 3 m, on pilasters along the walls.
  for(let z=Z0+1.5;z<Z1-.5;z+=3){
   box(0,H-.28,z,RX*2,.56,.42,M.beam);
   for(const s of [-1,1])box(s*(RX-.22),H/2,z,.44,H,.5,M.beam);
  }
  // A low concrete kerb along the walls (the floor was once screeded up to it).
  for(const s of [-1,1])box(s*(RX-.06),.07,ZC,.12,.14,L,M.beam);
  // Fluorescent fittings hanging from the beams; most are dead, two burn steadily (their light: LIGHTS).
  const off=new THREE.MeshBasicMaterial({color:0x22241f});
  const spots=[[-3.2,Z0+4.5,'dead'],[3.2,Z0+4.5,'dead'],[-3.2,Z0+10.5,'on'],[3.2,Z0+10.5,'dead'],[-3.2,Z0+16.5,'dead'],[3.2,Z0+16.5,'on'],[0,Z0+22.5,'dead']];
  for(const [x,z,state] of spots){
   const tm=state==='dead'?off:new THREE.MeshBasicMaterial({color:0xc4cbbd});
   box(x,H-.86,z,.24,.06,1.6,M.rust);box(x,H-.9,z,.08,.04,1.5,tm);
   for(const dz of [-.6,.6])box(x,H-.72,z+dz,.012,.3,.012,M.rust);
  }
 }

 // ---------- The tube ----------
 const tube={mat:null,view:new V3(),look:new V3(),hudCtx:null,hudTex:null,pilot:null};
 function roundRect(w,h,r){const s=new THREE.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);return s;}
 // Weathering from photographs: an image painted through a soft round mask.
 function blob(g,src,x,y,r,alpha,op,sx=0,sy=0){
  const t=canvas(Math.ceil(r*2),Math.ceil(r*2)),c=t.getContext('2d');
  c.drawImage(src,sx,sy,r*2,r*2,0,0,r*2,r*2);c.globalCompositeOperation='destination-in';
  const gr=c.createRadialGradient(r,r,0,r,r,r);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(.6,'rgba(0,0,0,.6)');gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.fillRect(0,0,r*2,r*2);
  g.save();g.globalAlpha=alpha;g.globalCompositeOperation=op;g.drawImage(t,x-r,y-r);g.restore();
 }
 // Grime of the glass: red = how much light gets through (smudges, algae at the lower edge),
 // green = dust that scatters the light. Clear glass until the photographs are in.
 function grimeTexture(){
  const W=1024,Hh=768,c=canvas(W,Hh),g=c.getContext('2d');g.fillStyle='#f00';g.fillRect(0,0,W,Hh);
  const t=new THREE.CanvasTexture(c);t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;
  paint(['facade','spalled'],(facade,spalled)=>{
   const lumCanvas=(src,sx,sy,sw,sh,alpha)=>{g.globalAlpha=alpha;g.drawImage(src,sx,sy,sw,sh,0,0,W,Hh);g.globalAlpha=1;};
   g.fillStyle='#fff';g.fillRect(0,0,W,Hh);g.globalCompositeOperation='multiply';
   lumCanvas(facade,0,100,1024,768,.55);
   for(const [x,y,r] of [[0,Hh,330],[W,Hh,280],[W*.3,Hh,170],[W*.72,Hh+40,210]])blob(g,facade,x,y,r,.9,'multiply',x%500,200);
   const low=g.createLinearGradient(0,Hh*.78,0,Hh);low.addColorStop(0,'rgba(255,255,255,1)');low.addColorStop(1,'rgba(70,72,66,1)');g.fillStyle=low;g.fillRect(0,Hh*.78,W,Hh*.22);
   g.globalCompositeOperation='source-over';
   // dust into green: a second canvas, combined channel by channel
   const d=canvas(W,Hh),dg=d.getContext('2d');dg.fillStyle='#000';dg.fillRect(0,0,W,Hh);dg.globalAlpha=.6;dg.drawImage(spalled,0,0,W,W);
   const a=g.getImageData(0,0,W,Hh),b=dg.getImageData(0,0,W,Hh);
   for(let i=0;i<a.data.length;i+=4){const l=(a.data[i]+a.data[i+1]+a.data[i+2])/3;a.data[i]=l;a.data[i+1]=b.data[i]*.8;a.data[i+2]=0;}
   g.putImageData(a,0,0);t.needsUpdate=true;
  });
  return t;
 }
 {// Plinth of poured concrete, the tube on a welded steel frame on top.
  box(0,PLINTH.h/2,Z0+PLINTH.d/2,PLINTH.w,PLINTH.h,PLINTH.d,M.plinth);solid(-PLINTH.w/2,Z0,PLINTH.w/2,Z0+PLINTH.d+.25);
  const enamel=weather(new THREE.MeshPhongMaterial({color:0x2f352f,specular:0x2a2c2a,shininess:18}),{amount:.28,runs:.3,concrete:0,machine:1,net:1,key:'t'});
  const steel=weather(new THREE.MeshPhongMaterial({color:0x2a2d2a,specular:0x333333,shininess:30}),{amount:.5,runs:0,concrete:0,machine:1,net:1,key:'s'});
  box(0,PLINTH.h+.12,TUBE.z-1.5,4.1,.24,2.8,steel);
  // Bezel: a thick frame with a rounded opening.
  const outer=roundRect(TUBE.bw,TUBE.bh,.28),hole=roundRect(TUBE.w+.06,TUBE.h+.06,.22);outer.holes.push(hole);
  const bg=new THREE.ExtrudeGeometry(outer,{depth:TUBE.bd,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:2,curveSegments:8});
  bg.translate(0,TUBE.y,TUBE.z-TUBE.bd);add(bg,enamel);
  // Body and funnel behind the bezel, tapering to the neck at the wall.
  box(0,TUBE.y,TUBE.z-TUBE.bd-.45,TUBE.bw-.1,TUBE.bh-.1,.9,enamel);
  const fun=new THREE.CylinderGeometry(1.05,2.7,1.75,4,1,false);fun.rotateY(Math.PI/4);fun.rotateX(-Math.PI/2);fun.scale(1,.8,1);fun.translate(0,TUBE.y,TUBE.z-TUBE.bd-.9-.85);fun.computeVertexNormals();add(fun,enamel);
  const neck=new THREE.CylinderGeometry(.22,.3,.6,16);neck.rotateX(Math.PI/2);neck.translate(0,TUBE.y,Z0+.3);add(neck,steel);
  // Glass: a shallow bulge; the picture is drawn by the screen shader.
  const gw=TUBE.w,gh=TUBE.h,sg=new THREE.PlaneGeometry(gw,gh,32,24),sp=sg.attributes.position;
  for(let i=0;i<sp.count;i++){const u=sp.getX(i)/(gw/2),v=sp.getY(i)/(gh/2);sp.setZ(i,.11*(1-u*u*.55)*(1-v*v*.55));}
  sg.computeVertexNormals();sg.translate(0,TUBE.y,TUBE.z-.12);
  tube.mat=new THREE.ShaderMaterial({fog:false,toneMapped:false,
   uniforms:{phos:{value:null},glow:{value:null},grime:{value:grimeTexture()},time:{value:0},power:{value:1},flash:{value:0},line:{value:0}},
   vertexShader:'varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:`precision highp float;varying vec2 vUv;varying vec3 vN;varying vec3 vV;
uniform sampler2D phos,glow,grime;uniform float time,power,flash,line;
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 wh(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float webF(vec2 x){vec2 i=floor(x),f=fract(x);float d1=8.,d2=8.;
 for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){vec2 g=vec2(float(k),float(j));vec2 r=g+wh(i+g)-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}
 return sqrt(d2)-sqrt(d1);}
void main(){
 vec2 c=vUv-.5;float r2=dot(c,c);
 vec2 uv=.5+c*(1.-.045+.10*r2);                                     // barrel of the tube
 // Switching off: the picture collapses to a line, then a point.
 uv.y=.5+(uv.y-.5)/max(.004,1.-line*.995);uv.x=.5+(uv.x-.5)/max(.004,1.-max(0.,line-.75)*3.9);
 float inside=1.-smoothstep(-.004,.004,box(vUv-.5,vec2(.497,.495),.06));
 float p=0.,g=0.;
 if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){p=texture2D(phos,uv).r;g=texture2D(glow,uv).r;}
 float scan=.80+.20*sin(uv.y*768.*3.14159);
 float mask=.90+.10*sin(gl_FragCoord.x*2.1);
 float hum=1.;
 vec3 green=vec3(.30,1.,.42);
 vec3 col=green*(p*1.25*scan*mask+g*.85)*hum;
 col+=vec3(.018,.032,.026)*power;                                     // the lit, empty tube
 col+=green*line*smoothstep(.06,.0,abs(vUv.y-.5))*smoothstep(.5,.0,abs(vUv.x-.5))*.8*step(.01,line);
 col+=vec3(.9,1.,.92)*flash;
 // Dirty glass: smudges and dust from the photographs, darker towards the frame.
 vec3 gr=texture2D(grime,vUv).rgb;col*=gr.r;col+=vec3(.05,.055,.05)*gr.g*(.25+p*.4+g*.6);
 {vec2 q=vUv*vec2(4./3.,1.)*9.;q+=.6*vec2(sin(q.y*.7+1.3)+sin(q.x*.31),cos(q.x*.6)+sin(q.y*.43+2.));
  float web=webF(q),web2=webF(q*2.3+5.);
  float ed=min(min(vUv.x,1.-vUv.x),min(vUv.y*.75,1.-vUv.y));
  float dens=smoothstep(.16,.0,ed+.05*sin(vUv.x*23.)+.04*sin(vUv.y*31.))+smoothstep(.30,.0,vUv.y)*.7*smoothstep(.0,.25,abs(vUv.x-.5)+.1);
  float th=max(1.-smoothstep(.02,.06,web),(1.-smoothstep(.015,.04,web2))*step(.5,dens))*smoothstep(.1,.45,dens);
  col*=1.-.85*th;col+=vec3(.05,.11,.035)*th*(.4+1.6*g+p);}
 col*=1.-.55*smoothstep(.18,.5,r2*1.25);
 // The glass reflects the dim hall: a soft sheen towards the top and at grazing angles.
 vec3 n=normalize(vN),v=normalize(vV);float fr=pow(1.-max(0.,dot(n,v)),3.);
 col+=vec3(.05,.06,.055)*(.35*smoothstep(.2,.9,vUv.y)*(1.-smoothstep(.0,.5,abs(vUv.x-.42)))+fr);
 gl_FragColor=vec4(col*inside+vec3(.012,.014,.013)*(1.-inside),1.);
}`});
  group.add(new THREE.Mesh(sg,tube.mat));
  // Nameplate under the screen, knobs and the pilot lamp.
  const pc=canvas(1024,128),pt=new THREE.CanvasTexture(pc);pt.encoding=THREE.sRGBEncoding;pt.anisotropy=8;
  {const g=pc.getContext('2d');g.fillStyle='#8c8f86';g.fillRect(0,0,1024,128);}
  paint(['spalled','rust'],(spalled,rustImg)=>{
   const g=pc.getContext('2d');
   g.fillStyle='#8c8f86';g.fillRect(0,0,1024,128);g.drawImage(spalled,0,0,1024,1024,0,0,1024,128);g.globalCompositeOperation='multiply';g.fillStyle='#b9bab2';g.fillRect(0,0,1024,128);g.globalCompositeOperation='source-over';
   g.strokeStyle='#3c3d38';g.lineWidth=5;g.strokeRect(8,8,1008,112);g.fillStyle='#24251f';g.font='bold 36px "Arial Narrow",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
   g.fillText('ЭКРАН КОЛЛЕКТИВНОГО ПОЛЬЗОВАНИЯ  ЭКП-3',512,50);g.font='28px "Arial Narrow",Arial,sans-serif';g.fillText('№ 0417 · 1979 · 220 В 50 Гц',512,96);
   for(let i=0;i<5;i++){g.fillStyle='#2b2c27';g.beginPath();g.arc(30+i*240,64,7,0,7);g.fill();}
   const r=rng(0x7ec7);for(let i=0;i<9;i++)blob(g,rustImg,r()*1024,r()*128,20+r()*40,.6,'multiply',r()*400,r()*400);
   pt.needsUpdate=true;
  });
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.2),phongLit({map:pt,specular:0x444444,shininess:40}));plate.position.set(-.7,TUBE.y-TUBE.bh/2+.22,TUBE.z+.045);group.add(plate);
  const knob=phongLit({color:0x111210,specular:0x555555,shininess:50});
  for(let i=0;i<4;i++){const k=new THREE.Mesh(new THREE.CylinderGeometry(.055,.06,.07,20),knob);k.rotation.x=Math.PI/2;k.position.set(.95+i*.26,TUBE.y-TUBE.bh/2+.22,TUBE.z+.075);group.add(k);}
  tube.pilot=new THREE.Mesh(new THREE.SphereGeometry(.035,12,8),new THREE.MeshBasicMaterial({color:0xff5a2a}));tube.pilot.position.set(1.95,TUBE.y-TUBE.bh/2+.22,TUBE.z+.05);group.add(tube.pilot);
  tube.look.set(0,TUBE.y,TUBE.z);tube.view.set(0,TUBE.y-.05,TUBE.z+3.95);
  // Text layer of the tube (status, labels), drawn through the phosphor like the cells.
  const hc=canvas(1024,768);tube.hudCtx=hc.getContext('2d');
  tube.hudTex=new THREE.CanvasTexture(hc);tube.hudTex.minFilter=THREE.LinearFilter;tube.hudTex.generateMipmaps=false;
 }

 // ---------- Mainframes ----------
 // Left wall: a row of BESM-6 cabinets. Right wall: ES-1052 processor, four tape units, SM-2103
 // and Elektronika 100-25. All photographs from the game's cellar; the tape units are built.
 const lampsets=[],reels=[];
 let reelMat=null,tapeGlass=null,tapeBack=null;    // shared by the four tape units
 {const ph=(map,extra={})=>phongLit({map,specular:0x1c1c1c,shininess:16,...extra});
  const side=weather(new THREE.MeshPhongMaterial({map:D.side,specular:0x1c1c1c,shininess:16}),{amount:.4,runs:0,concrete:0,key:'ms'});
  const rack=weather(new THREE.MeshPhongMaterial({map:D.rack,specular:0x1c1c1c,shininess:16}),{amount:.22,runs:0,concrete:0,key:'mr'}),panel=ph(D.panel);
  const grey=weather(new THREE.MeshPhongMaterial({color:0x9a9c92,specular:0x2a2a2a,shininess:20}),{amount:.45,runs:.35,concrete:0,key:'mg'});
  const dark=phongLit({color:0x141514,specular:0x333333,shininess:30});
  const lampOn=new THREE.MeshBasicMaterial({color:0xffc870}),lampRed=new THREE.MeshBasicMaterial({color:0xff4a2a}),lampOff=new THREE.MeshBasicMaterial({color:0x2a2620}),lampGreen=new THREE.MeshBasicMaterial({color:0x7cff9a});
  const LS={on:lampOn,red:lampRed,off:lampOff,green:lampGreen};
  const sub=(x,z,yaw)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=yaw;group.add(g);return g;};
  const put=(g,geo,mat,x,y,z,rx=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m;};
  const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  // BESM-6 cabinets along the left wall, fronts towards the hall (+x).
  for(let i=0;i<8;i++){
   const z=Z0+3.4+i*1.3,x=-RX+.5;if(z>Z1-2)break;
   const g=sub(x,z,Math.PI/2);                                   // local +z = +x of the hall
   put(g,B(1.25,2.05,.72),[side,side,side,side,rack,side],0,1.025+.36,0);
   put(g,new THREE.PlaneGeometry(1.25,.33),panel,0,.2,.43,-.5);
   put(g,B(1.25,.36,.86),side,0,.18,0);
   const lamps=[];for(let j=0;j<10;j++)lamps.push(put(g,B(.03,.025,.01),lampOff,-.45+j*.1,2.2,.37));
   lampsets.push({lamps,LS,busy:.35+.4*Math.random()});
   solid(-RX,z-.65,x+.48,z+.65);
  }
  // Right wall, fronts towards −x.
  const R=Math.PI*-.5,xr=RX-.5;
  {const z=Z0+3.6,g=sub(xr,z,R);                                   // ES-1052 processor with its panel
   put(g,B(1.7,2.1,.85),grey,0,1.05,0);
   put(g,new THREE.PlaneGeometry(1.15,1.15*1024/923),ph(D.es1052),0,1.32,.428);
   put(g,B(1.7,.05,.9),dark,0,2.12,0);
   const lamps=[];for(let j=0;j<12;j++)lamps.push(put(g,B(.035,.025,.01),lampOff,-.6+j*.11,.38,.43));lampsets.push({lamps,LS,busy:.6});
   solid(xr-.45,z-.9,RX,z+.9);}
  for(let i=0;i<4;i++){const z=Z0+5.0+i*.95,g=sub(xr,z,R);tapeUnit(g,put,B,grey,dark,LS);solid(xr-.4,z-.45,RX,z+.45);}
  {const z=Z0+9.4,g=sub(xr,z,R);                                   // SM-2103 processor
   put(g,B(1.0,1.5,.8),grey,0,.75,0);put(g,new THREE.PlaneGeometry(.92,.92*812/1400),ph(D.sm2103),0,1.15,.402);
   put(g,new THREE.PlaneGeometry(.5,.5),ph(D.e60),0,.5,.402);solid(xr-.42,z-.55,RX,z+.55);}
  {const z=Z0+10.7,g=sub(xr,z,R);                                  // Elektronika 100-25
   put(g,B(1.2,1.25,.75),grey,0,.625,0);put(g,new THREE.PlaneGeometry(1.1,1.1*520/1200),ph(D.e100),0,.95,.377);solid(xr-.4,z-.65,RX,z+.65);}
  // One cabinet has fallen on its back near the entrance; algae grow over it.
  {const g=sub(-3.6,Z1-3.4,-.3);put(g,B(1.25,.72,2.05),[side,side,rack,side,side,side],0,.36,0);
   solid(-4.5,Z1-4.6,-2.7,Z1-2.2);}
 }
 // A tape unit in the style of the ES series: two reels behind dark glass, vacuum columns below.
 function tapeUnit(g,put,B,grey,dark,LS){
  put(g,B(.86,1.9,.72),grey,0,.95,0);
  if(!reelMat){
   tapeGlass=phongLit({color:0x0b0e0d,specular:0x666666,shininess:80,transparent:true,opacity:.55,depthWrite:false});
   tapeBack=phongLit({color:0x2c2f2b});
   const c=canvas(256,256),x=c.getContext('2d');
   x.fillStyle='#4b3424';x.beginPath();x.arc(128,128,118,0,7);x.fill();               // tape pack
   x.strokeStyle='rgba(20,12,8,.5)';for(let r=40;r<118;r+=3){x.lineWidth=1;x.beginPath();x.arc(128,128,r,0,7);x.stroke();}
   x.fillStyle='#a9aca4';x.beginPath();x.arc(128,128,44,0,7);x.fill();
   x.fillStyle='#2c2f2b';for(let k=0;k<3;k++){const a=k*2.094;x.beginPath();x.arc(128+Math.cos(a)*26,128+Math.sin(a)*26,11,0,7);x.fill();}
   x.fillStyle='#111';x.beginPath();x.arc(128,128,7,0,7);x.fill();
   const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;
   reelMat=phongLit({map:t,specular:0x222222,shininess:20});
  }
  put(g,B(.72,.62,.01),tapeBack,0,1.43,.365);
  for(const s of [-1,1]){const r=put(g,new THREE.CircleGeometry(.15,32),reelMat,s*.18,1.45,.376);r.userData.algMoving=true;reels.push({mesh:r,dir:s,speed:0,target:0});}
  put(g,B(.72,.62,.01),tapeGlass,0,1.43,.392);
  for(const s of [-1,1])put(g,B(.12,.5,.02),dark,s*.16,.8,.37);
  const lamps=[];for(let j=0;j<5;j++)lamps.push(put(g,B(.05,.03,.01),LS.off,-.2+j*.1,1.05,.366));lampsets.push({lamps,LS,busy:.25});
 }

 // ---------- Operator desk with a BESM-6 console, facing the tube ----------
 const desk={lamps:[],stop:null,mats:null};
 {const g=new THREE.Group();g.position.set(0,0,DESK_Z);group.add(g);   // local +z faces the operator (towards the entrance), the tube is behind
  const ph=(map,extra={})=>phongLit({map,specular:0x1c1c1c,shininess:16,...extra});
  const side=weather(new THREE.MeshPhongMaterial({map:D.side,specular:0x1c1c1c,shininess:16}),{amount:.5,runs:0,concrete:0,key:'ds'}),panel=ph(D.panel),front=ph(D.console),wood=ph(D.wood,{shininess:36});
  const put=(geo,mat,x,y,z,rx=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m;};
  const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  const dark=phongLit({color:0x151615,specular:0x333333,shininess:30});
  put(B(3.2,.78,.7),[side,side,side,side,dark,side],0,.39,0);
  put(new THREE.PlaneGeometry(1.6,1.6*308/1024),front,-.6,.56,.352);put(new THREE.PlaneGeometry(1.2,1.2*308/1024),front,.95,.56,.352);
  put(B(3.24,.045,.76),wood,0,.8,0);
  // Sloping console on the desk with the lamp strip behind it.
  const prof=[[.34,.822],[-.2,.822],[-.2,1.36],[-.08,1.36],[-.08,1.18],[.3,.87]];
  const shape=new THREE.Shape(prof.map(([u,v])=>new THREE.Vector2(u,v))),WD=2.2;
  const eg=new THREE.ExtrudeGeometry(shape,{depth:WD,bevelEnabled:false}),ep=eg.attributes.position;
  for(let i=0;i<ep.count;i++){const u=ep.getX(i),v=ep.getY(i),w=ep.getZ(i);ep.setXYZ(i,WD/2-w,v,u);}   // a rotation: winding stays
  eg.computeVertexNormals();put(eg,[side,side],0,0,0);
  const ang=-Math.atan2(.38,.31);
  put(new THREE.PlaneGeometry(2.1,2.1*252/1024),panel,0,(.87+1.18)/2+.003,(.3-.08)/2+.004,ang);
  for(const s of [-1,1])put(new THREE.PlaneGeometry(1.0,1.0*182/1024),ph(D.lamps),s*.5,1.27,-.078);
  const lampOn=new THREE.MeshBasicMaterial({color:0xffc870}),lampOff=new THREE.MeshBasicMaterial({color:0x2a2620}),lampRed=new THREE.MeshBasicMaterial({color:0xff3a1a});
  for(let j=0;j<16;j++)desk.lamps.push(put(B(.035,.022,.01),lampOff,-1.35+j*.18,.73,.356));
  desk.stop=put(B(.07,.045,.012),lampOff,.95,1.06,.2);desk.mats={lampOn,lampOff,lampRed};
  solid(-1.75,DESK_Z-.55,1.75,DESK_Z+.45);
 }

 // ---------- Cables over the floor ----------
 {const rubber=weather(new THREE.MeshPhongMaterial({color:0x151614,specular:0x303030,shininess:30}),{amount:.5,runs:0,concrete:0,key:'cb'});
  const r=rng(0xcab1e);
  const run=(pts,rad)=>{const c=new THREE.CatmullRomCurve3(pts.map(([x,y,z])=>new V3(x,y,z)));group.add(new THREE.Mesh(new THREE.TubeGeometry(c,64,rad,8,false),rubber));};
  for(let i=0;i<5;i++){const o=(i-2)*.12;run([[o,.04,DESK_Z-.45],[o*1.5+.1*r(),.05,DESK_Z-2],[o*2,.06,Z0+PLINTH.d+.4],[o*2,.4,Z0+PLINTH.d+.02]],.035+.015*r());}
  for(let i=0;i<4;i++){const z=Z0+3.6+i*1.3;run([[-RX+1.15,.05,z],[-RX+1.6+.3*i,.04,z-.6],[-2.2+.2*i,.04,Z0+PLINTH.d+.9],[-1.6+.15*i,.3,Z0+PLINTH.d+.02]],.03);}
  for(let i=0;i<3;i++){const z=Z0+3.6+i*.95;run([[RX-1.0,.04,z],[RX-1.8,.04,z-.3],[2.0-.2*i,.04,Z0+PLINTH.d+.9],[1.5-.15*i,.3,Z0+PLINTH.d+.02]],.03);}
 }

 // Nothing in the hall moves but the reels: no per-frame matrix work for the rest.
 group.traverse(o=>{if(o!==group&&!o.userData.algMoving){o.updateMatrix();o.matrixAutoUpdate=false;}});
 syncFrame();

 // ---------- The machine on the tube ----------
 // The Turing machine runs continuously at TEMPI[tempo] generations per second; the tube always
 // shows the whole machine. It halts after data.halt generations; the tube then shows the halted
 // machine for HOLD seconds, is switched off (the picture collapses to a line and a point), stays
 // dark, is switched on again and the machine starts from generation 0.
 // It has been running before anybody came in: a random generation, loaded here (the stored
 // phase before it; the rest is caught up in warmup() or over the first frames in the hall).
 const M_={life:null,tempo:3,acc:0,state:'run',stateT:0,hudKey:'',hudT:0,lampsDirty:true,reelStop:0};
 if(tempo!=null)M_.tempo=Math.max(0,Math.min(TEMPI.length-1,Math.round(+tempo)||0));
 const L=M_.life=gpu(()=>{const l=root.NovaTuringLife.create(THREE,renderer,data);l.load(gen!=null?Math.max(0,Math.min(data.halt-1,Math.floor(+gen)||0)):Math.floor(Math.random()*data.halt));return l;});
 L.view(SIGHT.cx,SIGHT.cy,SIGHT.w);
 let clock=0,lampT=0;
 const CATCH_UP=64;                                 // generations per frame while catching up (the station's per-frame maximum)
 function machineTick(dt){
  M_.stateT+=dt;
  if(L.pending>0){L.catchUp(CATCH_UP);}
  else if(M_.state==='run'||M_.state==='halt'){
   M_.acc+=dt*TEMPI[M_.tempo];const n=Math.min(Math.floor(M_.acc),64);M_.acc=Math.min(M_.acc-n,8);
   if(n>0){const before=L.gen;L.step(n);
    if(Math.floor(before/240)!==Math.floor(L.gen/240))tick(L.gen%data.cycle<240);
    if(Math.floor(before/data.cycle)!==Math.floor(L.gen/data.cycle))cycleEvent();}
   if(M_.state==='run'&&L.gen>=data.halt){M_.state='halt';M_.stateT=0;haltEvent();}
   if(M_.state==='halt'&&M_.stateT>HOLD){M_.state='off';M_.stateT=0;powerSound(false);M_.lampsDirty=true;}
  }else if(M_.state==='off'&&M_.stateT>OFF){M_.state='dark';M_.stateT=0;}
  else if(M_.state==='dark'&&M_.stateT>DARK){M_.state='on';M_.stateT=0;L.load(0);powerSound(true);}
  else if(M_.state==='on'&&M_.stateT>ON){M_.state='run';M_.stateT=0;M_.lampsDirty=true;}
  // Power of the tube: line collapse when switched off, slow warm-up when switched on.
  let power=1,line=0,flash=0;
  if(M_.state==='off'){const t=M_.stateT/OFF;line=Math.min(1,t*1.35);power=1-Math.min(1,t*1.1);}
  else if(M_.state==='dark'){power=0;line=0;}
  else if(M_.state==='on'){const t=M_.stateT/ON;flash=0;power=Math.min(1,.15+t*1.1);}
  const U_=tube.mat.uniforms;U_.power.value=power;U_.line.value=line;U_.flash.value=flash;
  L.power(M_.state==='dark'?0:M_.state==='off'?Math.max(0,1-M_.stateT/OFF*1.2):M_.state==='on'?Math.min(1,M_.stateT/ON*1.4):1);
  L.view(SIGHT.cx,SIGHT.cy,SIGHT.w);
  drawHud(dt);
  L.render(dt,tube.hudTex,1,.09);
  U_.phos.value=L.phosphor;U_.glow.value=L.glow;
  const tubeLight=1.0*(M_.state==='dark'?0:M_.state==='off'?Math.max(0,1-M_.stateT/OFF):M_.state==='on'?Math.min(1,.2+M_.stateT/ON):1);
  U.lc.value[0].copy(tubeColor).multiplyScalar(tubeLight);
  tube.pilot.material.color.setHex(M_.state==='dark'||M_.state==='off'?0x2a1410:0xff5a2a);
 }
 function drawHud(dt,force=false){
  const g=L.gen,cyc=Math.floor(g/data.cycle)+1,cycles=Math.ceil(data.halt/data.cycle);
  const sight='ОБЗОР';
  const stateTxt=L.pending>0?'ДОГОНЯЕТ':M_.state==='halt'?'ОСТАНОВ · ЛЕНТА: 1111':M_.state==='on'?'ЗАГРУЗКА · ЛЕНТА: 11':'РАБОТА';
  const blinkOn=Math.floor(clock*2)%2===0;
  const key=[Math.floor(g/24),sight,stateTxt,M_.tempo,blinkOn,M_.state].join('|');
  M_.hudT-=dt;if(!force&&key===M_.hudKey&&M_.hudT>0)return;M_.hudKey=key;M_.hudT=.25;
  const c=tube.hudCtx,W=1024,Hh=768;c.clearRect(0,0,W,Hh);if(M_.state==='dark'||M_.state==='off')return(tube.hudTex.needsUpdate=true);
  c.font='bold 23px Consolas,"Courier New",monospace';c.textBaseline='top';
  const txt=(s,x,y,al='left')=>{c.textAlign=al;const w=c.measureText(s).width;c.fillStyle='rgba(0,0,0,.55)';c.fillRect(al==='right'?x-w-8:x-8,y-5,w+16,33);c.fillStyle='#a6a6a6';c.fillText(s,x,y);};
  txt('МАШИНА ТЬЮРИНГА · 3 СОСТ. · 3 СИМВ.',84,54);
  txt('ПОКОЛЕНИЕ '+String(g).padStart(7,'0'),W-84,54,'right');
  txt('ЦИКЛ '+String(Math.min(cyc,cycles)).padStart(2,'0')+' / '+cycles+'  ·  '+TEMPI[M_.tempo]+' ПОК/С',W-84,86,'right');
  txt(stateTxt+(M_.state==='run'&&blinkOn?' █':''),W-84,Hh-84,'right');
  tube.hudTex.needsUpdate=true;
 }

 // ---------- Sound ----------
 // Built the first time audio() gives a context, into a bus on the host's `out`: mains hum and a
 // low room noise, line whistle (15625 Hz) and high-voltage hiss near the tube, tape motors,
 // relay clicks every 240 generations, a heavy thump per cycle, the degaussing hum on power-up.
 // The continuous sources only run while the player is in the hall.
 let snd=null,lastTick=0;
 const camLocal=new V3(0,EYE,Z1-1);
 const prox=(x,z,r=6)=>Math.max(0,1-Math.hypot(camLocal.x-x,camLocal.z-z)/r);
 function ensureSound(){
  if(snd)return snd;
  let a=null;try{a=getAudio?.();}catch(e){a=null;}
  if(!a||!a.context||!a.out)return null;
  try{
   const ac=a.context,bus=ac.createGain();bus.gain.value=0;bus.connect(a.out);
   const hum=ac.createGain();hum.gain.value=.03;hum.connect(bus);
   const room=ac.createGain();room.gain.value=.05;room.connect(bus);
   const tg=ac.createGain();tg.gain.value=0;tg.connect(bus);
   const tp=ac.createGain();tp.gain.value=0;tp.connect(bus);
   const len=ac.sampleRate*2,buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
   const cb=ac.createBuffer(1,Math.floor(ac.sampleRate*.02),ac.sampleRate),cd=cb.getChannelData(0);for(let i=0;i<cd.length;i++)cd[i]=(Math.random()*2-1)*Math.pow(1-i/cd.length,4);
   snd={ac,bus,hum,room,tg,tp,buf,cb,loops:null,level:0};
  }catch(e){snd=null;}
  return snd;
 }
 function startLoops(){
  if(!snd||snd.loops)return;const {ac}=snd,src=[];
  try{
   const osc=(type,f,g,...chain)=>{const o=ac.createOscillator();o.type=type;o.frequency.value=f;const gg=ac.createGain();gg.gain.value=g;let n=o;for(const c of chain)n=n.connect(c);n.connect(gg);src.push([o,gg]);o.start();return gg;};
   const noise=(...chain)=>{const s=ac.createBufferSource();s.buffer=snd.buf;s.loop=true;let n=s;for(const c of chain)n=n.connect(c);src.push([s,n]);s.start(0,Math.random()*1.9);};
   const filt=(type,f,q)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=f;if(q!=null)b.Q.value=q;return b;};
   for(const [f,g] of [[50,1],[100,.6],[150,.2]])osc('sine',f,g).connect(snd.hum);
   noise(filt('lowpass',260),snd.room);
   // The tube: line whistle and a soft high-voltage hiss, louder close to it.
   osc('sine',15625,.05).connect(snd.tg);
   {const hg=ac.createGain();hg.gain.value=.05;hg.connect(snd.tg);noise(filt('highpass',5000),hg);}
   // Tape units: filtered noise and a motor tone.
   noise(filt('bandpass',900,.8),snd.tp);
   osc('sawtooth',92,.12,filt('lowpass',400)).connect(snd.tp);
  }catch(e){}
  snd.loops=src;
 }
 function stopLoops(){
  if(!snd||!snd.loops)return;const t=snd.ac.currentTime;
  snd.bus.gain.cancelScheduledValues(t);snd.bus.gain.setValueAtTime(snd.level,t);snd.bus.gain.linearRampToValueAtTime(0,t+.25);snd.level=0;
  for(const [s] of snd.loops){try{s.stop(t+.3);}catch(e){}}
  snd.loops=null;
 }
 // A relay tick every 240 generations (one turn of the memory cells), a heavier one per cycle.
 function tick(heavy){
  if(!snd||!snd.loops)return;const ac=snd.ac,now=ac.currentTime;if(!heavy&&now-lastTick<.12)return;lastTick=now;
  const s=ac.createBufferSource();s.buffer=snd.cb;s.playbackRate.value=heavy?.45:1.1+Math.random()*.3;
  const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=heavy?900:2400;const g=ac.createGain();
  g.gain.value=(heavy?.5:.12)*(.25+.75*Math.max(prox(0,DESK_Z,9),prox(-RX+1,Z0+6,8)*.7));s.connect(f).connect(g).connect(snd.bus);s.start();
 }
 function cycleEvent(){tick(true);M_.lampsDirty=true;for(const r of reels)r.target=(1.5+Math.random()*5)*(Math.random()<.5?-1:1);M_.reelStop=2.5+Math.random()*2.5;}
 function haltEvent(){tick(true);M_.lampsDirty=true;for(const r of reels)r.target=0;M_.reelStop=0;}
 function powerSound(on){
  if(!snd||!snd.loops)return;const ac=snd.ac,t=ac.currentTime,g=ac.createGain();g.connect(snd.bus);
  if(on){// switching on: the degaussing hum swells and dies away
   const o=ac.createOscillator();o.type='square';o.frequency.value=50;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=300;o.connect(lp).connect(g);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.35,t+.06);g.gain.exponentialRampToValueAtTime(.0001,t+1.6);o.start(t);o.stop(t+1.7);
  }else{const s=ac.createBufferSource();s.buffer=snd.cb;s.playbackRate.value=.3;g.gain.value=.4;s.connect(g);s.start(t);}
 }

 // ---------- Zoom onto the screen (the station's E) ----------
 let zoomed=false,blend=0,inside=false;
 const tmpCam=new THREE.PerspectiveCamera(),viewQuat=new THREE.Quaternion(),screenLook=new V3(),screenView=new V3(),tmpV=new V3(),tmpD=new V3();
 function screenWorld(){group.updateWorldMatrix(true,false);screenLook.copy(tube.look);group.localToWorld(screenLook);screenView.copy(tube.view);group.localToWorld(screenView);}
 function nearScreen(eye,dir){
  if(!eye||!dir)return false;
  syncFrame();
  tmpV.copy(eye).applyMatrix4(U.inv.value);tmpD.copy(dir).transformDirection(U.inv.value);
  const dx=tube.look.x-tmpV.x,dz=tube.look.z-tmpV.z,dist=Math.hypot(dx,dz),hl=Math.hypot(tmpD.x,tmpD.z);
  if(hl<1e-6)return false;
  const facing=(tmpD.x*dx+tmpD.z*dz)/hl/(dist||1);
  return dist<11&&facing>.75;
 }
 // Blends a camera that the host has just put at the walking pose towards the screen view, as
 // the station does: position lerp, rotation slerp, field of view baseFov → 58°.
 function applyZoom(camera,baseFov=FOV_WALK){
  const fov=baseFov+(FOV_SCREEN-baseFov)*blend;
  if(blend>.001){screenWorld();tmpCam.position.copy(screenView);tmpCam.lookAt(screenLook);viewQuat.copy(tmpCam.quaternion);
   camera.position.lerp(screenView,blend);camera.quaternion.slerp(viewQuat,blend);}
  if(camera.isPerspectiveCamera&&Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}
  return blend;
 }

 // ---------- Collision ----------
 // Hall coordinates. Walls (with their thickness), plinth, desk, cabinets, the fallen cabinet and
 // the tape units block; the doorway and everything beyond it, and all outside the walls, is the
 // host's (not blocked here).
 function blocked(x,z,r=.3){
  if(Math.abs(x)<DOOR_W/2-r&&z>Z1-.6)return false;
  if(x<-RX-WALL-r||x>RX+WALL+r||z<Z0-WALL-r||z>Z1+WALL+r)return false;
  if(x<-RX+r||x>RX-r||z<Z0+r||z>Z1-r)return true;
  for(const s of solids)if(x>s.x0-r&&x<s.x1+r&&z>s.z0-r&&z<s.z1+r)return true;
  return false;
 }

 // ---------- Per frame ----------
 function enter(){
  inside=true;if(hideWhenFar)group.visible=true;
  if(ensureSound()){snd.bus.gain.cancelScheduledValues(snd.ac.currentTime);snd.bus.gain.value=0;snd.level=0;startLoops();}
 }
 function leave(){
  inside=false;if(hideWhenFar)group.visible=false;
  zoomed=false;blend=0;stopLoops();
 }
 function update(dt,{camera=null,playing=true,near=true}={}){
  dt=Math.min(.05,Math.max(0,+dt||0));
  if(!near){if(inside)leave();return;}
  if(!inside)enter();
  syncFrame();
  if(camera){camera.getWorldPosition(camLocal);camLocal.applyMatrix4(U.inv.value);}
  if(!snd&&ensureSound())startLoops();
  const want=playing?.9*Math.max(0,Math.min(1,+volume()||0)):0;
  if(snd){snd.level+=(want-snd.level)*Math.min(1,dt*8);if(!playing)snd.level=0;snd.bus.gain.value=snd.level;}
  if(!playing)return;
  clock+=dt;
  blend+=((zoomed?1:0)-blend)*Math.min(1,dt*4);
  gpu(()=>machineTick(dt));
  lampT-=dt;if(lampT<=0||M_.lampsDirty){M_.lampsDirty=false;lampT=1e9;const run=M_.state==='run';
   for(const s of lampsets)s.lamps.forEach((l,j)=>l.material=run&&Math.random()<s.busy?(Math.random()<.15?s.LS.red:s.LS.on):(M_.state==='halt'&&j===0?s.LS.red:s.LS.off));
   desk.lamps.forEach(l=>l.material=run&&Math.random()<.5?desk.mats.lampOn:desk.mats.lampOff);desk.stop.material=M_.state==='halt'?desk.mats.lampRed:desk.mats.lampOff;}
  if(M_.reelStop>0){M_.reelStop-=dt;if(M_.reelStop<=0)for(const r of reels)r.target=0;}
  let spin=0;for(const r of reels){r.speed+=(r.target-r.speed)*Math.min(1,dt*2.5);r.mesh.rotation.z+=r.speed*r.dir*dt;spin=Math.max(spin,Math.abs(r.speed));}
  if(snd&&snd.loops){snd.tg.gain.value=.35*prox(0,TUBE.z,7)*(M_.state==='dark'?0:1);snd.tp.gain.value=Math.min(.25,spin*.05)*(.2+.8*prox(RX-1,Z0+6.4,9));}
 }
 if(hideWhenFar)group.visible=false;

 // ---------- Warm-up: programs, textures and the machine's catch-up during loading ----------
 // queue: the game's NovaRenderWarmup queue (visit/draw); without one, everything is done at
 // once and the hall is rendered into a 4×4 target. Await room.ready first, so the photographs
 // are uploaded too. patch(root) is applied to the hall before compiling (the mushroom effect).
 function warmup(queue,camera,patch){
  patch?.(group);
  syncFrame();
  let scene=group;while(scene.parent)scene=scene.parent;
  const eye=(camera&&camera.isCamera?camera:new THREE.PerspectiveCamera(FOV_WALK,16/9,.03,120)).clone();
  eye.position.set(0,EYE,Z1-1);group.localToWorld(eye.position);eye.up.set(0,1,0);eye.lookAt(group.localToWorld(new V3(0,TUBE.y,TUBE.z)));eye.updateMatrixWorld(true);
  const screenPass=()=>gpu(()=>{L.view(SIGHT.cx,SIGHT.cy,SIGHT.w);drawHud(0,true);L.render(0,tube.hudTex,1,.09);tube.mat.uniforms.phos.value=L.phosphor;tube.mat.uniforms.glow.value=L.glow;});
  if(queue&&queue.visit&&queue.draw){
   queue.visit(scene,eye,[group]);
   for(let n=Math.ceil(L.pending/120);n>0;n--)queue.draw(()=>gpu(()=>L.catchUp(120)));
   queue.draw(screenPass);
   return;
  }
  const visible=group.visible;group.visible=true;
  const culled=[];group.traverse(o=>{if(o.isMesh){culled.push([o,o.frustumCulled]);o.frustumCulled=false;}});
  try{
   gpu(()=>{while(L.pending>0)L.catchUp(240);});
   screenPass();
   gpu(()=>{
    const rt=new THREE.WebGLRenderTarget(4,4);rt.texture.encoding=renderer.outputEncoding;
    renderer.setRenderTarget(null);renderer.compile(scene,eye);
    renderer.setRenderTarget(rt);renderer.render(scene,eye);rt.dispose();
   });
  }finally{for(const [o,c] of culled)o.frustumCulled=c;group.visible=visible;}
 }

 // A host material in or by the hall (a door, a corridor) can receive the hall lights too.
 function lightMaterial(mat){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile=function(sh,r){before?.call(this,sh,r);lightShader(sh);};
  mat.customProgramCacheKey=()=>(key?key():'')+'|algenraum-lights';
  mat.needsUpdate=true;return mat;
 }

 const ready=Promise.all(loading).then(()=>Promise.all(paints));
 const room={
  group,fog:{...FOG},background:FOG.color,ready,
  dims:{RX,Z0,Z1,H,DOOR_W,DOOR_H,WALL,EYE},places:PLACES,
  update,blocked,floorY:()=>0,nearScreen,applyZoom,warmup,lightMaterial,
  get screen(){screenWorld();return{look:screenLook.clone(),view:screenView.clone(),fov:FOV_SCREEN};},
  toggleZoom(){zoomed=inside&&!zoomed;return zoomed;},
  get zoomed(){return zoomed;},
  get zoomBlend(){return blend;},
  tempo(d){M_.tempo=Math.max(0,Math.min(TEMPI.length-1,M_.tempo+(d>0?1:d<0?-1:0)));return TEMPI[M_.tempo];},
  get state(){return{generation:L.gen,cycle:Math.min(Math.floor(L.gen/data.cycle)+1,Math.ceil(data.halt/data.cycle)),cycles:Math.ceil(data.halt/data.cycle),
   tempo:TEMPI[M_.tempo],tempoStep:M_.tempo,halted:M_.state==='halt',phase:M_.state,pending:L.pending};},
  debug:{life:L,machine:M_,tube,sound:()=>snd}
 };
 return room;
}
root.NovaAlgenraum={create,dims:{RX,Z0,Z1,H,DOOR_W,DOOR_H,WALL,EYE}};
})(window);
