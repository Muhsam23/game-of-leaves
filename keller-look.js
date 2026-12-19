/* v108: the look of the computer factory and the cellar (from the Keller test station,
   Unreal_Nova_2000_Keller_Teststation/Quellcode/keller.js and fabrik-flora.js).
   Photo concrete mapped in world space (no tile repeat, peeling green paint, rust), Iskra 226
   workstations, ES-1052 / Elektronika 100-25 rack panels, the station's vegetation, and the
   grey patches in the moss ground around the building. Everything is in game coordinates.
   API: NovaKellerLook.create(THREE,{texture,textures}) -> look (see the end of create). */
(function(root){
'use strict';
const PHOTOS=['concrete-facade','concrete-spalled','f-wall','f-slab','f-green','f-floor','besm6-rack','besm6-panel','besm6-side','besm6-wood',
 'iskra-front','iskra-keys','sm2103-panel','es1052-panel','e100-panel','e60-drives'];
const REPEAT=/^(concrete|f-)/;

// Cheap hash and value noise (no sin), shared by the concrete shader and the ground patch.
const NOISE=`
float kh(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float kn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float kf(vec3 p){return .65*kn(p)+.35*kn(p*2.03+7.1);}
`;

function create(THREE,{texture,textures}){
 // ---------- Textures (through the game's loading manager) ----------
 const tex={};
 for(const n of PHOTOS){const t=texture('keller/'+n+'.jpg',!REPEAT.test(n));if(REPEAT.test(n))t.anisotropy=4;tex[n]=t;}
 Object.assign(tex,{facade:tex['concrete-facade'],spalled:tex['concrete-spalled'],rust:textures.rust,rack:tex['besm6-rack'],panel:tex['besm6-panel'],side:tex['besm6-side'],wood:tex['besm6-wood']});

 // ---------- Shared uniforms ----------
 // Eight cellar lamps (always lit), evaluated as cheap diffuse lights in the cellar shaders.
 const LAMP_U={lampP:{value:Array.from({length:8},()=>new THREE.Vector4(0,-1e4,0,0))},lampR:{value:new Array(8).fill(1)}};
 // Daylight level (1 by day, near 0 at night): scales the added "day" term and the plant glow.
 const DAY={value:1};
 const LAMP_GLSL=`uniform vec4 lampP[8];uniform float lampR[8];
vec3 lampLight(vec3 p,vec3 n){vec3 s=vec3(0.);for(int i=0;i<8;i++){vec3 d=lampP[i].xyz-p;float l=max(length(d),.01);
 s+=lampP[i].w*pow(clamp(1.-l/lampR[i],0.,1.),1.4)*max(dot(n,d/l),0.);}return s*vec3(1.,.875,.69);}
`;
 const materials=[];
 // Photo textures sampled in world coordinates (three planar projections blended by the
 // normal), two photographs mixed by large noise patches, rust stains, damp near the hall floor.
 // The shader text depends only on the feature flags below; everything else is a uniform, so
 // materials with the same flags share one program (customProgramCacheKey names the flags).
 // plain: painted surface (colour from tint or vertex colours), only dirtied by the photos.
 // day: unshadowed daylight added on top (factory); lamps: the cellar lamps.
 // f/f2: floor photos for surfaces walked on; c: a third photo in large patches; peel: the
 // green paint frays towards its upper edge (coarse noise only, so the cut-out edge does not
 // shimmer) and needs FrontSide.
 function concrete({tint=0xffffff,a='facade',b='spalled',sA=3.4,sB=2.6,rust=.45,bias=0,damp=1,plain=0,day=0,lamps=false,vertexColors=false,shininess=6,f=null,f2=null,fS=4.5,c=null,sC=2.4,cAmt=.4,sat=1,peel=0,floorY=0,side=THREE.DoubleSide}={}){
  const flags=(lamps?'L':'')+(day>0?'D':'')+(f?'F':'')+(c?'C':'')+(peel>0?'P':'')+(rust>0?'R':'')+(damp>0?'W':'');
  const m=new THREE.MeshPhongMaterial({color:tint,specular:plain?0x1c1c1a:0x0b0b0b,shininess,side,vertexColors});
  const U={tA:{value:tex[a]},tB:{value:tex[b]},tR:{value:tex.rust},sA:{value:sA},sB:{value:sB},rustAmt:{value:rust},bias:{value:bias},damp:{value:damp},floorY:{value:floorY},plainAmt:{value:plain},dayAmt:{value:day},kDay:DAY,
   tF:{value:tex[f||a]},tF2:{value:tex[f2||f||a]},fS:{value:fS},tC:{value:tex[c||a]},sC:{value:sC},cAmt:{value:cAmt},sat:{value:sat}};
  m.userData.kellerUniforms=U;
  m.onBeforeCompile=sh=>{
   Object.assign(sh.uniforms,U,lamps?LAMP_U:{});
   sh.vertexShader='varying vec3 vKW;\nvarying vec3 vKN;\n'+(peel>0?'#ifndef USE_COLOR\nattribute vec3 color;\n#endif\nvarying vec3 vKP;\n':'')+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvKW=(modelMatrix*vec4(transformed,1.0)).xyz;\nvKN=normalize(mat3(modelMatrix)*objectNormal);'+(peel>0?'vKP=color;':''));
   sh.fragmentShader=`uniform sampler2D tA,tB,tR,tF,tF2,tC;uniform float sA,sB,rustAmt,bias,damp,floorY,plainAmt,dayAmt,kDay,fS,sC,cAmt,sat;varying vec3 vKW;varying vec3 vKN;
`+(peel>0?'varying vec3 vKP;\n':'')+(lamps?LAMP_GLSL:'')+NOISE+`
// No visible tile repeat: a world-space noise field picks, area by area, one of eight differently
// shifted copies of each photograph and blends neighbouring copies at the borders (after
// I. Quilez, "texture repetition"). Only the projections and photographs a pixel shows are read.
vec2 OA,OB;float LB;
vec3 dt(sampler2D t,vec2 uv){if(LB<.02)return texture2D(t,uv+OA).rgb;if(LB>.98)return texture2D(t,uv+OB).rgb;
 return mix(texture2D(t,uv+OA).rgb,texture2D(t,uv+OB).rgb,LB);}
// On floors and ceilings a second, rotated and larger sample is blended in by noise patches,
// so the vertical drips of the photos do not read as stripes.
vec3 tri(sampler2D t,vec3 p,vec3 w,float m){vec3 c=vec3(0.);
 if(w.x>.03)c+=dt(t,vec2(p.z,p.y))*w.x;
 if(w.z>.03)c+=dt(t,vec2(p.x,p.y)+.71)*w.z;
 if(w.y>.03){vec3 y=dt(t,vec2(p.x,p.z)+.37);if(m>.03)y=mix(y,dt(t,mat2(.62,-.78,.78,.62)*vec2(p.x,p.z)*.57+.13),m);c+=y*w.y;}
 return pow(c,vec3(2.2));}
`+sh.fragmentShader.replace('#include <map_fragment>',(peel>0?`
 // vKP: metres along the painted strip, its length, height within it (0 bottom, 1 top). The paint
 // edge is fractal noise, lower and frayed towards both ends, with flakes above and holes below;
 // kPaint fades the paint into the wall colour over the last centimetres before it is gone.
 float kPaint;{float H=vKP.z,dE=min(vKP.x,vKP.y-vKP.x);
  float e=.5*kn(vKW*vec3(2.1,.8,2.1))+.3*kn(vKW*vec3(5.3,2.9,5.3)+5.)+.2*kn(vKW*vec3(13.,10.,13.)+9.);
  float lvl=.66+(e-.5)*.75-.5*(1.-smoothstep(0.,1.3,dE))*(.45+kn(vKW*1.6+13.));
  float cov=lvl-H+(kn(vKW*vec3(19.,16.,19.)+21.)-.5)*.18;
  if(cov<0.)discard;
  kPaint=smoothstep(0.,.2,cov);}`:'')+`
 float L=kn(vKW*.21+vec3(3.7))*8.,Li=floor(L);OA=sin(vec2(3.,7.)*Li);OB=sin(vec2(3.,7.)*(Li+1.));LB=smoothstep(.25,.75,fract(L));
 vec3 kw=pow(abs(vKN),vec3(4.));kw/=kw.x+kw.y+kw.z;
 float n=kf(vKW*.032+vec3(3.1,1.7,5.3)),n2=kn(vKW*.13);
 float up=smoothstep(.5,.8,vKN.y),hm=up>.5?.5:smoothstep(.3,.7,kn(vKW*.09+vec3(21.)));
 float walls=1.-kw.y;
 float mA=smoothstep(.36,.64,n+.16*walls-.12*(1.-walls)+(n2-.5)*.3+bias)*(1.-.8*up);
 vec3 col;
 if(mA>.98)col=tri(tA,vKW/sA,kw,hm);
 else if(mA<.02)col=tri(tB,vKW/(sB*(1.+1.3*up)),kw,1.-hm);
 else col=mix(tri(tB,vKW/(sB*(1.+1.3*up)),kw,1.-hm),tri(tA,vKW/sA,kw,hm),mA);
`+(c?` {float mC=smoothstep(.5,.7,kf(vKW*.017+vec3(17.))+(n2-.5)*.25)*cAmt;if(mC>.02)col=mix(col,tri(tC,vKW/sC,kw,.5),mC);}
`:'')+(f?` if(up>.02){
  float fm=smoothstep(.4,.62,n+(n2-.5)*.25);vec3 F;
  if(fm<.02)F=dt(tF,vKW.xz/fS);else if(fm>.98)F=dt(tF2,mat2(.62,-.78,.78,.62)*vKW.xz/(fS*1.13)+.4);
  else F=mix(dt(tF,vKW.xz/fS),dt(tF2,mat2(.62,-.78,.78,.62)*vKW.xz/(fS*1.13)+.4),fm);
  col=mix(col,pow(F,vec3(2.2)),up);
 }
`:'')+(rust>0?` {float r=smoothstep(.6,.82,kn(vKW*.06+11.)+(n2-.5)*.35)*rustAmt;if(r>.02)col=mix(col,col*tri(tR,vKW/1.8,kw,0.)*2.6,r);}
`:'')+(damp>0?` col*=mix(1.,.5,(1.-smoothstep(0.,2.4,vKW.y-floorY))*damp*(.55+.45*n2));
`:'')+`
`+(peel>0?` {vec3 w=tri(tC,vKW/sC,kw,.5);w=vec3(.64,.65,.553)*(.5+.9*w)/vec3(.847,.886,.839);col=mix(w,col*mix(vec3(1.18,1.1,1.08),vec3(1.),kPaint),kPaint);}
`:'')+`
 // Large patches of lighter and darker, warmer and cooler concrete.
 col*=(.72+.56*kn(vKW*.021+vec3(9.)))*mix(vec3(1.07,1.,.9),vec3(.9,.98,1.06),kn(vKW*.011+vec3(41.)));
 col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,sat);
 diffuseColor.rgb*=mix(col,vec3(.5)+col*.9,plainAmt);`).replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
 `{vec3 kN=gl_FrontFacing?normalize(vKN):-normalize(vKN);`+(day>0?`outgoingLight+=diffuseColor.rgb*dayAmt*kDay*(.5+.42*max(dot(kN,normalize(vec3(.35,.8,.45))),0.));`:'')+(lamps?`outgoingLight+=diffuseColor.rgb*lampLight(vKW,kN);`:'')+`}
 gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  m.customProgramCacheKey=()=>'keller-concrete-v2-'+flags;
  materials.push(m);return m;
 }
 // A photograph on a flat face, lit by the cellar lamps (lamps) or the daylight term (day).
 function photo(map,{day=0,lamps=false,color=0xffffff,shininess=20}={}){
  const m=new THREE.MeshPhongMaterial({map,color,specular:0x1a1a1a,shininess});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,lamps?LAMP_U:{},{dayAmt:{value:day},kDay:DAY});
   sh.vertexShader='varying vec3 vPN;varying vec3 vPW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPN=normalize(mat3(modelMatrix)*objectNormal);vPW=(modelMatrix*vec4(transformed,1.)).xyz;');
   sh.fragmentShader='uniform float dayAmt;uniform float kDay;varying vec3 vPN;varying vec3 vPW;\n'+(lamps?LAMP_GLSL:'')+sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
    '{vec3 kN=gl_FrontFacing?normalize(vPN):-normalize(vPN);outgoingLight+=diffuseColor.rgb*dayAmt*kDay*(.5+.42*max(dot(kN,normalize(vec3(.35,.8,.45))),0.));'+(lamps?'outgoingLight+=diffuseColor.rgb*lampLight(vPW,kN);':'')+'}\n gl_FragColor = vec4( outgoingLight, diffuseColor.a );');};
  m.customProgramCacheKey=()=>'keller-photo-v1-'+(lamps?'L':'');
  materials.push(m);return m;
 }
 // Depth pre-pass: opaque concrete and photo meshes first write only depth (renderOrder -1),
 // so the expensive concrete shader runs once per pixel instead of once per overlapping part.
 const PREPASS=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide,fog:false});PREPASS.userData.novaNoPattern=true;

 // ---------- Geometry collection, merged per material ----------
 const M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),S=new THREE.Vector3(),tmpColor=new THREE.Color();
 const mat4=(x,y,z,ry=0,rx=0,rz=0,sx=1,sy=1,sz=1)=>new THREE.Matrix4().compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),S.set(sx,sy,sz));
 class Parts{
  constructor(){this.parts=new Map();this.photos=new Map();}
  put(key,geo,matrix,color=null){
   if(geo.index)geo=geo.toNonIndexed();if(geo.attributes.uv)geo.deleteAttribute('uv');if(matrix)geo.applyMatrix4(matrix);
   if(color!==null){tmpColor.setHex(color);const c=new Float32Array(geo.attributes.position.count*3);for(let i=0;i<c.length;i+=3){c[i]=tmpColor.r;c[i+1]=tmpColor.g;c[i+2]=tmpColor.b;}geo.setAttribute('color',new THREE.BufferAttribute(c,3));}
   if(!this.parts.has(key))this.parts.set(key,[]);this.parts.get(key).push(geo);return geo;
  }
  box(key,x0,y0,z0,x1,y1,z1){return this.put(key,new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),mat4((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));}
  boxRot(key,cx,cy,cz,sx,sy,sz,ry=0,rx=0,rz=0){return this.put(key,new THREE.BoxGeometry(sx,sy,sz),mat4(cx,cy,cz,ry,rx,rz));}
  quad(key,a,b,c,d){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));g.computeVertexNormals();return this.put(key,g);}
  photo(key,w,h,matrix){const g=new THREE.PlaneGeometry(w,h).toNonIndexed();g.applyMatrix4(matrix);if(!this.photos.has(key))this.photos.set(key,[]);this.photos.get(key).push(g);}
  // Adds one mesh per material key (and per photo) to parent; prepass twins unless excluded.
  finish(parent,mats,photoMat,{prepass=true,noPrepass=[],shadows=false}={}){
   const out=[];
   const add=(geometry,material,twin)=>{const m=new THREE.Mesh(geometry,material);m.frustumCulled=false;if(shadows){m.castShadow=m.receiveShadow=true;}parent.add(m);out.push(m);
    if(twin&&prepass){const p=new THREE.Mesh(geometry,PREPASS);p.frustumCulled=false;p.renderOrder=-1;p.userData.kellerPrepass=true;parent.add(p);}return m;};
   for(const [key,list]of this.parts)add(merge(list,false),mats[key],!noPrepass.includes(key));
   for(const [key,list]of this.photos)add(merge(list,true),photoMat(key),true);
   this.parts.clear();this.photos.clear();return out;
  }
 }
 function merge(list,uv){
  let n=0;for(const g of list)n+=g.attributes.position.count;
  const col=!uv&&!!list[0].attributes.color,pos=new Float32Array(n*3),nor=new Float32Array(n*3),cc=col?new Float32Array(n*3):null,uvs=uv?new Float32Array(n*2):null;let o=0;
  for(const g of list){pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);if(col)cc.set(g.attributes.color.array,o*3);if(uv)uvs.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  if(col)g.setAttribute('color',new THREE.BufferAttribute(cc,3));if(uv)g.setAttribute('uv',new THREE.BufferAttribute(uvs,2));g.computeBoundingSphere();return g;
 }

 // ---------- The factory (pieces of factory.js) ----------
 // The game's grey-green tone: desaturated photos with cool tints, daylight term kept low
 // because the game's own sun and sky light already reach the surfaces.
 const FAC_DAY=.3;
 function factoryMaterials(floorY){
  // Floors: the two lighter grey photos (the dark brown floor photo stays in the cellar).
  const fac={damp:0,day:FAC_DAY,f:'f-slab',f2:'f-wall',fS:4.5,sat:.5,floorY};
  return{
   fcon:concrete({...fac,a:'f-wall',b:'facade',sA:2.2,sB:3.4,bias:.3,rust:.3,tint:0xbcc3b8}),
   fcon2:concrete({...fac,a:'f-slab',b:'f-wall',sA:3,sB:2.2,bias:.2,rust:.5,tint:0xb3b9ae}),
   fgreen:concrete({...fac,f:null,f2:null,a:'f-green',b:'f-green',sA:2.6,sB:3.3,rust:.1,sat:.8,tint:0xd8e2d6,c:'f-wall',cAmt:.5,sC:2.2,peel:1,side:THREE.FrontSide}),
   frust:concrete({a:'rust',b:'rust',sA:1.1,sB:1.4,rust:0,damp:0,tint:0xa9a99c,day:FAC_DAY,sat:.7}),
   fplain:concrete({a:'f-wall',b:'facade',sA:2.2,plain:1,rust:.15,damp:0,day:FAC_DAY,vertexColors:true,shininess:12,sat:.75})};
 }
 const isGreen=hex=>{const r=hex>>16&255,g=hex>>8&255,b=hex&255;return g>r&&g>=b&&g<0x80;};
 // A thin painted piece (green dado strips) becomes a 5 mm coat on the face of the wall it leans on,
 // so worn edges show the wall behind instead of a 4 cm step. Every vertex carries its position
 // along the strip, the strip length and its height in the strip (read by the peel shader).
 let coatPieces=[];
 function paintCoat(p,g){
  const thinX=p.sx<=.05&&p.sx<p.sz,thinZ=p.sz<=.05&&p.sz<p.sx;
  if(thinX||thinZ){const ax=thinX?'x':'z',sk=thinX?'sx':'sz',lk=thinX?'z':'x',lsk=thinX?'sz':'sx';
   const q=coatPieces.find(q=>q!==p&&q[sk]>.1&&q.sy>p.sy*.5&&Math.abs(Math.abs(q[ax]-p[ax])-(q[sk]+p[sk])/2)<.03&&Math.abs(q[lk]-p[lk])<(q[lsk]+p[lsk])/2&&Math.abs(q.y-p.y)<(q.sy+p.sy)/2);
   if(q){const side=Math.sign(p[ax]-q[ax]),face=q[ax]+side*q[sk]/2,t=.005,shift=face+side*t/2-p[ax];g.dispose();
    g=new THREE.BoxGeometry(thinX?t:p.sx,p.sy,thinZ?t:p.sz);g.translate(thinX?shift:0,0,thinZ?shift:0);}}
  const pos=g.attributes.position,c=new Float32Array(pos.count*3),alongX=p.sx>=p.sz,L=alongX?p.sx:p.sz;
  for(let i=0;i<pos.count;i++){c[i*3]=(alongX?pos.getX(i):pos.getZ(i))+L/2;c[i*3+1]=L;c[i*3+2]=pos.getY(i)/p.sy+.5;}
  g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;
 }
 function buildFactory(parent,pieces,{floorY}){
  const P=new Parts(),put=P.put.bind(P);coatPieces=pieces;
  for(const p of pieces){
   if(p.vestibule)continue; // the passage keeps the maze's own unlit pieces (shared across the seam)
   const g=new THREE.BoxGeometry(p.sx,p.sy,p.sz),m=mat4(p.x,p.y,p.z),front=p.z+p.sz/2;
   // Computer equipment carries the photographs (all of it faces +z).
   if(p.part==='bezel'||p.part==='board'||p.part==='chip'||p.part==='keys'||p.part==='screen'||p.part==='pad'){g.dispose();continue;}
   // Workstations: the Iskra 226 from the Tartu photographs on a desk with the wooden top.
   if(p.part==='monitor'){const W=.84,H=W*640/1400,D=.46,bottom=p.y-p.sy/2+.02,cz=p.z+.02;g.dispose();
    put('fplain',new THREE.BoxGeometry(W,H,D),mat4(p.x,bottom+H/2,cz),0x1f201e);
    put('fplain',new THREE.BoxGeometry(W*.86,H*.8,.16),mat4(p.x,bottom+H*.45,cz-D/2-.07),0x1f201e);
    P.photo('iskra-front',W,H,mat4(p.x,bottom+H/2,cz+D/2+.002));continue;}
   if(p.part==='stand'){g.dispose();put('fplain',new THREE.BoxGeometry(.56,p.sy-.04,.36),mat4(p.x,p.y-.02,p.z),0x1f201e);continue;}
   if(p.part==='desk'){put('fplain',g,m,0x55584f);P.photo('besm6-wood',p.sx,p.sz,mat4(p.x,p.y+p.sy/2+.002,p.z,0,-Math.PI/2));continue;}
   if(p.part==='keyboard'){g.dispose();put('fplain',new THREE.BoxGeometry(.7,.05,.26),mat4(p.x,p.y+.005,p.z),0x1f201e);P.photo('iskra-keys',.7,.24,mat4(p.x,p.y+.032,p.z,0,-Math.PI/2+.06));continue;}
   if(p.part==='rack'){put('fplain',g,m,0x8b8e86);
    if(p.older)P.photo('e100-panel',1.5,.65,mat4(p.x,p.y+.35,front+.004));else P.photo('es1052-panel',1.5,1.62,mat4(p.x,p.y+.39,front+.004));continue;}
   if(p.color!=null){if(isGreen(p.color)){put('fgreen',paintCoat(p,g),m);}else put('fplain',g,m,p.color);}
   else put(p.cell===2?'frust':p.cell===1?'fcon2':'fcon',g,m);
  }
  const photoMats=new Map();
  return P.finish(parent,factoryMaterials(floorY),key=>{if(!photoMats.has(key))photoMats.set(key,photo(tex[key],{day:FAC_DAY}));return photoMats.get(key);},{noPrepass:['fgreen'],shadows:true});
 }

 // ---------- Grey patches in the moss ground around the building (and the stair hole) ----------
 // Wraps the game's terrain shader: near the factory footprint the concrete floor photo takes
 // over, frayed by coarse noise, as in the station. hole: {x0,x1,z0,z1} is cut out (discard).
 let groundU=null;
 function patchGround(material,{bounds,hole}){
  if(!material||material.userData.kellerGround)return false;material.userData.kellerGround=true;
  const before=material.onBeforeCompile,U={kFloor:{value:tex['f-wall']},kTint:{value:new THREE.Vector3(.8,.88,.82)},kSat:{value:.5},kEdge:{value:new THREE.Vector4((bounds.x0+bounds.x1)/2,(bounds.z0+bounds.z1)/2,(bounds.x1-bounds.x0)/2,(bounds.z1-bounds.z0)/2)},kHole:{value:new THREE.Vector4(hole.x0,hole.x1,hole.z0,hole.z1)}};
  material.onBeforeCompile=function(s,r){before.call(this,s,r);Object.assign(s.uniforms,U);
   const hook='vec3 ground=mix(sand,forestColor,habitat.r);';
   if(!s.fragmentShader.includes(hook)){console.warn('Keller: ground shader hook not found');return;}
   s.fragmentShader='uniform sampler2D kFloor;uniform vec4 kEdge;uniform vec4 kHole;uniform vec3 kTint;uniform float kSat;\n'+NOISE+s.fragmentShader.replace(hook,hook+`
 if(novaWorld.x>kHole.x&&novaWorld.x<kHole.y&&novaWorld.z>kHole.z&&novaWorld.z<kHole.w)discard;
 {float kd=length(max(abs(novaWorld.xz-kEdge.xy)-kEdge.zw,0.));
  if(kd<18.){vec3 kp=vec3(novaWorld.x,0.,novaWorld.z);float n=kf(kp*.032+vec3(3.1,1.7,5.3)),n2=kn(kp*.13);
   float fm=max(1.-smoothstep(1.,9.,kd+(n2-.5)*7.+(n-.5)*6.),smoothstep(.45,.66,n+(n2-.5)*.25)*(1.-smoothstep(4.,16.,kd)));
   if(fm>.01){vec3 F=pow(texture2D(kFloor,mat2(.62,-.78,.78,.62)*novaWorld.xz/5.1+.4).rgb,vec3(2.2));F=mix(vec3(dot(F,vec3(.3,.59,.11))),F,kSat)*kTint;ground=mix(ground,F,fm);}}}`);};
  groundU=U;material.needsUpdate=true;return true;
 }

 // ---------- Vegetation (fabrik-flora.js), game coordinates ----------
 // G: {plants,vines,ruinPad,plantArea,aisle,inside,blocked(x,z,y,r),floorY(x,z),pieces,bounds,nearStair}
 const HEIGHT={'calamagrostis-epigejos':1.35,'chamaenerion-angustifolium':1.45,'dryopteris-carthusiana':.72};
 const TYPE={'calamagrostis-epigejos':'grass','chamaenerion-angustifolium':'herb','dryopteris-carthusiana':'fern','betula-pendula':'tree','sorbus-aucuparia':'tree','salix-caprea':'tree'};
 function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
 const glow=[];
 function buildFlora(parent,G,{windTime,floorY}){
  const wind={value:0};
  // Cut-out photo material; the photo itself glows a little by day (emissive, scaled with DAY).
  function mat(map,amount,opts={}){
   const m=new THREE.MeshLambertMaterial({map,emissiveMap:map,emissive:new THREE.Color(.62,.62,.62),vertexColors:true,side:THREE.DoubleSide,alphaTest:.37,alphaToCoverage:true,...opts});
   m.onBeforeCompile=s=>{s.uniforms.novaTime=wind;s.uniforms.novaWind={value:amount};
    s.vertexShader='uniform float novaTime;uniform float novaWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vec3 kO=vec3(0.);
#ifdef USE_INSTANCING
kO=instanceMatrix[3].xyz;
#endif
transformed.x+=sin(novaTime*1.2+kO.x*.7+kO.z*.3)*novaWind*max(position.y,0.)*6.;
transformed.z+=cos(novaTime*.9+kO.z*.6)*novaWind*max(position.y,0.)*4.;`);};
   m.customProgramCacheKey=()=>'keller-flora-v1';glow.push([m,m.emissive.clone()]);
   if(windTime)root.NovaInterference?.applyBreathing?.(m,windTime);
   return m;
  }
  const photoOf=id=>texture('flora/'+id+'.webp',true);
  const barkMat=new THREE.MeshLambertMaterial({map:textures.bark,emissiveMap:textures.bark,emissive:new THREE.Color(.55,.55,.55),vertexColors:true});glow.push([barkMat,barkMat.emissive.clone()]);
  const boughMat=mat(textures.birch,.004);
  class Builder{
   constructor(){this.parts=new Map();}
   add(g,material,col=0xffffff){if(g.index)g=g.toNonIndexed();if(!g.attributes.normal)g.computeVertexNormals();
    const c=new THREE.Color(col),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(a,3));
    if(!this.parts.has(material))this.parts.set(material,[]);this.parts.get(material).push(g);}
   finish(){const out=[];for(const [material,list]of this.parts){const g=new THREE.BufferGeometry();
    for(const [name,size]of [['position',3],['normal',3],['uv',2],['color',3]]){const len=list.reduce((n,a)=>n+a.attributes[name].array.length,0),data=new Float32Array(len);let o=0;for(const a of list){data.set(a.attributes[name].array,o);o+=a.attributes[name].array.length;}g.setAttribute(name,new THREE.BufferAttribute(data,size));}
    out.push({geometry:g,material});}return out;}
  }
  const pose=(g,x,y,z,yaw=0,rx=0,rz=0)=>g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,yaw,rz,'YXZ')),new THREE.Vector3(1,1,1)));
  function panel(b,m,x,y,z,w,h,yaw,tilt=0,color=0xa6b294){const g=new THREE.PlaneGeometry(w,h,1,3),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin((p.getY(i)/h+.5)*Math.PI)*w*.09);g.computeVertexNormals();b.add(pose(g,x,y,z,yaw,tilt),m,color);}
  function branch(b,a,c,r0,r1,col){const from=new THREE.Vector3(...a),to=new THREE.Vector3(...c),v=to.clone().sub(from),g=new THREE.CylinderGeometry(r1,r0,v.length(),5,1,true);
   g.translate(0,v.length()/2,0);g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize())));g.translate(...a);b.add(g,barkMat,col);}
  // The bough photo grows from its thick left-hand stem toward the right (flora.js treeBough).
  function treeBough(b,rootP,w,h,angle,tilt,color){
   const stem=[.047,.91],rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,angle-Math.PI/2,0,'YXZ'));
   const point=(u,v)=>new THREE.Vector3((u-stem[0])*w,(v-stem[1])*h,(Math.sin(v*Math.PI)-Math.sin(stem[1]*Math.PI))*w*.09).applyQuaternion(rotation).add(new THREE.Vector3(...rootP));
   const g=new THREE.PlaneGeometry(w,h,1,3),p=g.attributes.position,uv=g.attributes.uv;
   for(let i=0;i<p.count;i++){const v=point(uv.getX(i),uv.getY(i));p.setXYZ(i,v.x,v.y,v.z);}g.computeVertexNormals();b.add(g,boughMat,color);
   return point(.52,.58).toArray();
  }
  const models=new Map();
  function model(id){
   if(models.has(id))return models.get(id);
   const r=rng([...id].reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,7)),b=new Builder(),type=TYPE[id];
   if(type==='tree'){
    const isBirch=id.startsWith('betula'),low=id==='salix-caprea'?.27:.38,lean=(r()-.5)*.04,bark=isBirch?0xd4d5c8:0xa5a190;
    branch(b,[0,0,0],[lean,.76,0],.015,.008,bark);branch(b,[lean,.76,0],[lean*1.5,1,0],.008,.001,bark);
    for(let l=0;l<5;l++){const f=l/4,level=low+(.94-low)*f,radius=.29*(.42+Math.sin(f*Math.PI)*.66),rot=r()*6.28;
     for(let k=0;k<5;k++){const y=level+(r()-.5)*.14,a=rot+k*6.283/5,h=radius*1.15,baseY=Math.min(.97,y+.035+h*.41),rootP=[baseY<=.76?lean*baseY/.76:lean*(1+.5*(baseY-.76)/.24),baseY,0];
      const tip=treeBough(b,rootP,radius*1.63,h,a,-.2-r()*.45,isBirch?0xadb799:0x8b9c76);
      const tr=baseY<=.76?.015+(.008-.015)*baseY/.76:.008-.007*(baseY-.76)/.24,br=Math.min(.005,tr*.72);branch(b,rootP,tip,br,br*.2,0xaaa492);}}
   }else{
    const width=type==='fern'?1.3:type==='grass'?.8:.85,angle=r()*6.283,m=mat(photoOf(id),.025);
    for(let k=0;k<3;k++)panel(b,m,0,.45,0,width,.9,angle+k*Math.PI/3,0,type==='herb'?0xc6ccb0:0xb8c5a3);
   }
   const parts=b.finish();models.set(id,parts);return parts;
  }
  // ---------- Placement ----------
  const items=new Map(),trunks=[],add=(id,x,y,z,scale,yaw=0,rx=0)=>{if(!items.has(id))items.set(id,[]);items.get(id).push({x,y,z,scale,yaw,rx});};
  const r=rng(424242);
  for(const p of G.plants){if(!TYPE[p.id])continue;add(p.id,p.x,p.y,p.z,p.scale,p.support==='factory-floor'?0:r()*6.283);if(TYPE[p.id]==='tree'&&p.support!=='factory-roof')trunks.push({x:p.x,z:p.z,r:.25,game:true});}
  // No moss patches (the user found them absurd): only grasses, fireweed and ferns, denser than
  // in the game ("mehr bewuchert"): a 1 m grid in the plant areas and clumps creeping into the halls.
  const ruinIds=['calamagrostis-epigejos','chamaenerion-angustifolium','dryopteris-carthusiana'],pad=G.ruinPad;
  const clump=(x,z)=>Math.sin(x*.37+1.3)+Math.cos(z*.29-.4)+.6*Math.sin((x+z)*.81);
  for(let z=pad.z0;z<pad.z1;z+=1)for(let x=pad.x0;x<pad.x1;x+=1){
   const xx=x+(r()-.5),zz=z+(r()-.5),y=G.floorY(xx,zz);
   if(G.blocked(xx,zz,y,.22)||G.aisle(xx,zz)||G.nearStair(xx,zz))continue;
   if(G.plantArea(xx,zz)){if(r()<.12)continue;}else if(clump(xx,zz)<1.05||r()<.3)continue;
   const id=ruinIds[Math.floor(r()*ruinIds.length)];
   add(id,xx,y-.01,zz,HEIGHT[id]*(.85+r()*.65),r()*6.283);
  }
  // More young trees in the open courtyards, along the outer walls and on the roof slabs.
  const rt=rng(9071),trees=['betula-pendula','betula-pendula','sorbus-aucuparia','salix-caprea'];
  for(let i=0,made=0;i<600&&made<16;i++){
   const x=pad.x0+rt()*(pad.x1-pad.x0),z=pad.z0+rt()*(pad.z1-pad.z0),y=G.floorY(x,z);
   if(!G.plantArea(x,z)||G.aisle(x,z)||G.nearStair(x,z)||G.blocked(x,z,y,.9)||trunks.some(t=>Math.hypot(t.x-x,t.z-z)<4))continue;
   const id=trees[Math.floor(rt()*trees.length)];add(id,x,y,z,3+rt()*4,rt()*6.283);trunks.push({x,z,r:.25});made++;
  }
  const dummy=new THREE.Object3D(),group=new THREE.Group();group.name='Fabrik: Bewuchs';parent.add(group);
  for(const [id,list]of items){
   for(const part of model(id)){const im=new THREE.InstancedMesh(part.geometry,part.material,list.length);
    list.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx,p.yaw,0,'YXZ');dummy.scale.setScalar(p.scale);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);});
    im.frustumCulled=false;im.receiveShadow=true;group.add(im);}
  }
  // Ivy: leaf planes with the birch bough photo, climbing facades and columns (factory.js),
  // also inside on the hall columns and the inner side of the outer walls.
  const vines=[...G.vines],rv=rng(5501),B=G.bounds;
  function climb(x,z,yaw,maxH){const width=.85+rv()*.7,height=2.5+rv()*(maxH-2.5),lean=rv()*.8-.4;
   for(let y=.45;y<height;y+=.67){const along=Math.sin(y*1.9+x)*.27+lean*y*.11;vines.push({x:x+Math.cos(yaw)*along,y:floorY+y,z:z-Math.sin(yaw)*along,yaw,width:width*(.8+rv()*.4),height:1.6});}}
  for(const p of G.pieces){if(p.color!=null||p.cell>1||p.part||p.vestibule||p.sy<4||Math.max(p.sx,p.sz)>.75||!G.inside(p.x,p.z))continue;
   for(const [dx,dz,yaw]of [[0,1,0],[0,-1,Math.PI],[1,0,Math.PI/2],[-1,0,-Math.PI/2]])if(rv()<.45)climb(p.x+dx*(p.sx/2+.03),p.z+dz*(p.sz/2+.03),yaw,p.y-floorY+p.sy/2-.3);}
  for(let x=B.x0+1;x<B.x1-1;x+=1.45){if(rv()<.45)climb(x,B.z1-.29,Math.PI,8.5);if(rv()<.45)climb(x,B.z0+.29,0,8.5);}
  for(let z=B.z0+1;z<B.z1-1;z+=1.5){if(rv()<.45)climb(B.x0+.29,z,Math.PI/2,8.5);if(rv()<.45)climb(B.x1-.29,z,-Math.PI/2,8.5);}
  const ivyMat=new THREE.MeshLambertMaterial({map:textures.birch,emissiveMap:textures.birch,emissive:new THREE.Color(.42,.48,.36),color:0x73865c,side:THREE.DoubleSide,alphaTest:.4,alphaToCoverage:true});glow.push([ivyMat,ivyMat.emissive.clone()]);
  // Each climbing position (a stack of points in vines, from factory.js and above) becomes one plant
  // grown on the wall: from its foot several stems fan out upwards, fork again and again and carry
  // the bough photos, each set on a stem by the start of its own twig. Everything hangs together
  // from the foot (where the ground runners start) to the outermost leaves, without one trunk.
  const stacks=[];{let cur=null;for(const v of vines){const l=cur&&cur[cur.length-1];
   if(!l||v.y<=l.y+.01||v.yaw!==l.yaw||Math.hypot(v.x-l.x,v.z-l.z)>.9){cur=[];stacks.push(cur);}cur.push(v);}}
  const twigs=[],sP=[],sN=[],sU=[],sC=[],sI=[],rc=rng(7717),OR=new THREE.Vector3();
  for(const st of stacks){const v0=st[0],yaw=v0.yaw,nx=Math.sin(yaw),nz=Math.cos(yaw),tx=Math.cos(yaw),tz=-Math.sin(yaw),base=v0.y-.45;
   const H=st[st.length-1].y-base+.55,spread=v0.width*.55;
   // centre line of the plant (the stack's own sway), in metres along the wall at height v
   const cu=v=>{const i=Math.min(st.length-1,Math.max(0,Math.round((v-.45)/.67)));return (st[i].x-v0.x)*tx+(st[i].z-v0.z)*tz;};
   const P=(u,v,o)=>[v0.x+tx*u+nx*o,base+v,v0.z+tz*u+nz*o];
   const stems=[],tw=[];
   const grow=(u,v,a,len,w,depth)=>{const pts=[[u,v]];let s=0,next=.5+rc()*.5,leaf=.12+rc()*.1,side=rc()<.5?1:-1;
    while(s<len){const lim=spread*(.35+.65*Math.min(1,v/Math.max(1,H*.6)))+.15,du=u-cu(v);
     a+=(rc()-.5)*.35+(Math.PI/2-a)*.04-(du>lim?.12:du<-lim?-.12:0);
     u+=Math.cos(a)*.1;v+=Math.sin(a)*.1;s+=.1;if(v>H||v<.02)break;pts.push([u,v]);
     if(s>=leaf){leaf+=.3+rc()*.2;side=-side;tw.push({u,v,a,side,w:(.5+rc()*.3)*(1-.25*Math.min(1,v/H))*(depth>1?.85:1)});}
     if(depth<3&&s>=next&&len-s>.6){next+=.8+rc()*.8;const d=(rc()<.5?1:-1)*(.35+rc()*.55);grow(u,v,a+d,(len-s)*(.3+rc()*.35),w*.62,depth+1);}}
    tw.push({u,v,a,w:.4+rc()*.2,tip:true});stems.push({pts,w});};
   for(let k=0,n=rc()<.35?3:2;k<n;k++)grow(0,.01,Math.PI/2+(k-(n-1)/2)*.45+(rc()-.5)*.3,H*(.7+rc()*.35),.016+v0.width*.004,0);
   for(const t of tw){t.yaw=yaw;
    const phi=t.tip?t.a:t.a+t.side*(.55+rc()*.5)-.12,right=Math.cos(phi)>=0,o=.03+rc()*.04;[t.x,t.y,t.z]=P(t.u,t.v,o);
    t.roll=right?phi+.5:phi-Math.PI-.5;t.sx=(right?1:-1)*t.w;t.sy=t.w*.68;twigs.push(t);}
   for(const {pts,w} of stems){const b0=sP.length/3;
    for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(pts.length-1,i+1)],du=c[0]-a[0],dv=c[1]-a[1],l=Math.hypot(du,dv)||1,ww=w*(1-.7*i/pts.length)*.5,
      pu=-dv/l*ww,pv=du/l*ww,A=P(pts[i][0]+pu,pts[i][1]+pv,.014),B=P(pts[i][0]-pu,pts[i][1]-pv,.014),cc=.3+rc()*.06;
     sP.push(...A,...B);sN.push(nx,0,nz,nx,0,nz);sU.push(0,pts[i][1]*1.5,1,pts[i][1]*1.5);sC.push(cc,cc*.93,cc*.84,cc,cc*.93,cc*.84);
     if(i<pts.length-1){const q=b0+i*2;sI.push(q,q+2,q+1,q+1,q+2,q+3);}}}}
  const ivy=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),ivyMat,twigs.length);
  twigs.forEach((g,i)=>{dummy.position.set(0,0,0);dummy.rotation.set(0,g.yaw,g.roll,'XYZ');dummy.scale.set(g.sx,g.sy,1);dummy.updateMatrix();
   OR.set(-.46,.41,0).applyMatrix4(dummy.matrix);dummy.position.set(g.x-OR.x,g.y-OR.y,g.z-OR.z);dummy.updateMatrix();ivy.setMatrixAt(i,dummy.matrix);});
  ivy.frustumCulled=false;ivy.receiveShadow=true;group.add(ivy);
  {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(sP,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(sN,3));
   g.setAttribute('uv',new THREE.Float32BufferAttribute(sU,2));g.setAttribute('color',new THREE.Float32BufferAttribute(sC,3));g.setIndex(sI);
   const stemMat=new THREE.MeshLambertMaterial({map:textures.bark,emissiveMap:textures.bark,emissive:new THREE.Color(.2,.19,.17),color:0x8a8276,vertexColors:true,side:THREE.DoubleSide});glow.push([stemMat,stemMat.emissive.clone()]);
   const m=new THREE.Mesh(g,stemMat);m.receiveShadow=true;group.add(m);}
  // Ground ivy as connected runners from the foot of climbing stems, trees, partitions and
  // clumps; every sprig is the bough photo pointing along the runner, slightly tilted, so
  // neighbouring sprigs intersect instead of lying in one plane (no depth fighting).
  const rg=rng(3307),ivyMats=[],seeds=[];
  // v112: every runner also lays a woody stem on the floor (paths: lists of [x,z]); a branch starts
  // on its parent's stem, so the ground ivy reads as one plant instead of loose leaf patches.
  const paths=[];
  const free=(x,z)=>!G.nearStair(x,z)&&x>pad.x0-6&&x<pad.x1+6&&z>pad.z0-6&&z<pad.z1+6&&!G.blocked(x,z,G.floorY(x,z),.05);
  // One step of a runner: a sprig along the heading and often one or two to the side.
  // v127 (user: "die Verästelungen ... wachsen in die falsche Richtung"): every sprig grows out of the
  // runner. The bough photo's own stem (top left, u .045 v .91) sits on the runner's stem, the bough
  // points forward or out to the side and its leaves hang forward, away from where the runner came from.
  // Until v126 the photo's stem lay up to 0.4 m beside the runner, the side sprigs started outside it and
  // pointed back across it, and all sprigs drooped to the same side. A sprig pointing right is the photo
  // turned over (seen from its back, so the leaves hang to the other side; lit like the front, DoubleSide).
  // MASS: the photo's leaves lie some 0.45 rad below the line from its stem to its tip.
  const STEM=new THREE.Vector3(),MASS=.45;let flip=false;
  function leaf(x,z,phi,s,mirror,lift){
   const yaw=phi+(mirror?-MASS:MASS),rx=(mirror?Math.PI/2:-Math.PI/2)+(rg()-.5)*.14,roll=(rg()-.5)*.14;
   dummy.position.set(0,0,0);dummy.rotation.set(rx,yaw,roll,'YXZ');dummy.scale.set(s,s*.62,1);dummy.updateMatrix();
   STEM.set(-.455,.41,0).applyMatrix4(dummy.matrix);
   ivyMats.push({x:x-STEM.x,z:z-STEM.z,y:G.floorY(x,z)+lift-STEM.y,rx,yaw,roll,s});
  }
  function sprig(x,z,h,w,side=.7){const dx=Math.cos(h),dz=-Math.sin(h);flip=!flip;
   leaf(x,z,h+(rg()-.5)*.35,w,flip,.02+rg()*.03);
   // sd 1: to the right of the heading (h grows to the left), sd -1: to the left
   for(const sd of [1,-1])if(rg()<side*(sd>0?1:.6)){const a=.7+rg()*.6,f=w*(.08+rg()*.12);leaf(x+dx*f,z+dz*f,h-sd*a,w*.8,sd>0,.025+rg()*.03);}}
  // v109: runners no longer stop at random in the aisles (that left loose patches; the user:
  // "Efeu am Boden hängt noch nicht zusammen"). They only stop at walls, columns and the stair.
  function runner(x,z,h,len,depth,path=null){
   let turn=0;if(depth<=1)seeds.push({x,z});
   const own=[];if(path)own.push(path);paths.push(own);
   for(let i=0;i<len;i++){
    const w=.5+rg()*.28,dx=Math.cos(h),dz=-Math.sin(h);
    if(!free(x,z))return;
    own.push([x,z]);sprig(x,z,h,w,G.aisle(x,z)?.45:.75);
    if(depth<3&&rg()<.09)runner(x,z,h+(rg()<.5?1:-1)*(.6+rg()*.7),Math.floor(len*(.3+rg()*.4)),depth+1,[x,z]);
    turn=turn*.7+(rg()-.5)*.5;h+=turn;x+=dx*w*.42;z+=dz*w*.42;
   }
  }
  // v109: every patch sends a runner to its nearest neighbouring patch (up to 16 m), so the
  // patches join into one network. The runner wanders a little but keeps heading for it and
  // walks around obstacles by simply not growing where something stands.
  // v112: the link no longer crosses an obstacle invisibly (that left gaps): it bends around it,
  // trying wider and wider turns, and stops only where it cannot go on at all.
  function link(a,b){
   let x=a.x,z=a.z,turn=0,h=Math.atan2(-(b.z-z),b.x-x);if(!free(x,z))return;
   const own=[[x,z]];paths.push(own);
   for(let i=0,steps=Math.ceil(Math.hypot(b.x-x,b.z-z)/.2)+40;i<steps;i++){
    const d=Math.hypot(b.x-x,b.z-z);if(d<.5){own.push([b.x,b.z]);return true;}
    const want=Math.atan2(-(b.z-z),b.x-x);let diff=want-h;diff=Math.atan2(Math.sin(diff),Math.cos(diff));
    turn=turn*.6+(rg()-.5)*.45;h+=diff*.35+turn;
    const w=.5+rg()*.25,st=w*.42;let ok=false;
    for(const o of [0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6]){const hh=h+o;if(free(x+Math.cos(hh)*st,z-Math.sin(hh)*st)){h=hh;ok=true;break;}}
    if(!ok)return false;
    // a link is a thin tendril: a leaf on every other step, rarely one to the side
    if(i%2===0)sprig(x,z,h,w*.85,.15);if(rg()<.03)runner(x,z,h+(rg()<.5?1:-1)*(.8+rg()*.6),4+Math.floor(rg()*8),2,[x,z]);
    x+=Math.cos(h)*st;z-=Math.sin(h)*st;own.push([x,z]);
   }
   return false;
  }
  // v127: away from the wall. The wall's outward normal is (sin yaw, cos yaw), a heading h walks along
  // (cos h, -sin h), so "out" is yaw - pi/2; until v126 it was yaw + pi/2, into the wall, and these runners
  // died after a step or two with their sprigs pointing at the wall. Now one or two runners leave each foot.
  for(const v of vines.filter(v=>v.y-G.floorY(v.x,v.z)<.5)){const out=v.yaw-Math.PI/2;for(let k=0,n=1+Math.floor(rg()*2);k<n;k++)runner(v.x+Math.sin(v.yaw)*.15,v.z+Math.cos(v.yaw)*.15,out+(rg()-.5)*2.0,6+Math.floor(rg()*16),0);}
  for(const t of trunks)for(let k=0;k<5;k++)runner(t.x,t.z,rg()*6.283,10+Math.floor(rg()*20),0);
  for(const q of G.pieces){if(q.color!==0xa3a68d||q.sy<3)continue;const alongX=q.sx>q.sz,len=Math.max(q.sx,q.sz);
   for(let t=-len/2;t<len/2;t+=2.2)for(const side of [-1,1]){if(rg()<.4)continue;const off=(alongX?q.sz:q.sx)/2+.15,
    x=alongX?q.x+t:q.x+side*off,z=alongX?q.z+side*off:q.z+t,h=alongX?(rg()<.5?0:Math.PI)+(side>0?-.5:.5)*rg():(side>0?0:Math.PI)+(rg()-.5);
    runner(x,z,h,10+Math.floor(rg()*18),0);}}
  for(let i=0;i<420;i++){const x=pad.x0+rg()*(pad.x1-pad.x0),z=pad.z0+rg()*(pad.z1-pad.z0);if(clump(x*.9+11,z*.9-7)<.9)continue;
   for(let k=0;k<3;k++)runner(x,z,rg()*6.283,8+Math.floor(rg()*16),1);}
  // Feet of other climbers (G.runnerSeeds, e.g. ivy grown on walls and machines): runners leave
  // from there, so these plants join the ground network too.
  for(const r of G.runnerSeeds||[])for(let k=0;k<2;k++){const h=rg()*6.283;let x=r.x,z=r.z;
   for(let s=0;s<6&&!free(x,z);s++){x+=Math.cos(h)*.12;z-=Math.sin(h)*.12;}
   if(free(x,z))runner(x,z,h,8+Math.floor(rg()*14),1);}
  {// v112: join the patches as a spanning tree (Kruskal): the shortest links first, each only
   // between patches that are not yet joined, up to 26 m. A link that cannot get through (walls)
   // does not count; the next shorter way between those two groups is tried instead. So every
   // patch hangs on the network wherever a way along the floor exists (v109 only linked each
   // patch to its nearest neighbour, which left separate islands).
   const pts=[];for(const p of seeds)if(!pts.some(q=>Math.abs(q.x-p.x)<1.2&&Math.abs(q.z-p.z)<1.2))pts.push(p);
   const CELL=13,grid=new Map(),key=(i,j)=>i+','+j;
   pts.forEach((p,i)=>{const k=key(Math.floor(p.x/CELL),Math.floor(p.z/CELL));if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);});
   const edges=[];
   pts.forEach((p,i)=>{const ci=Math.floor(p.x/CELL),cj=Math.floor(p.z/CELL);
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const j of grid.get(key(ci+a,cj+b))||[]){if(j<=i)continue;const d=Math.hypot(pts[j].x-p.x,pts[j].z-p.z);if(d<26)edges.push([d,i,j]);}});
   edges.sort((a,b)=>a[0]-b[0]);
   const up=pts.map((_,i)=>i),root=i=>{while(up[i]!==i){up[i]=up[up[i]];i=up[i];}return i;};
   // Which patches already touch: the grown runners are laid into a 0.2 m floor grid (finer than any wall, so nothing joins through one); seeds on
   // the same connected stretch of ivy start out joined, so only real islands get new links.
   {const R=.2,cells=new Map(),ck=(x,z)=>Math.floor(x/R)+','+Math.floor(z/R);
    paths.forEach((pp,pi)=>{for(let i=0;i<pp.length;i++){const a=pp[i],b=pp[Math.min(pp.length-1,i+1)],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(R*.5)));
     for(let t=0;t<=n;t++){const k=ck(a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n);if(!cells.has(k))cells.set(k,-1);}}});
    let comp=0;for(const [k,v]of cells){if(v>=0)continue;const st=[k];cells.set(k,comp);
     while(st.length){const [i,j]=st.pop().split(',').map(Number);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const q=(i+a)+','+(j+b);if(cells.get(q)===-1){cells.set(q,comp);st.push(q);}}}comp++;}
    const first=new Map();pts.forEach((p,i)=>{const c=cells.get(ck(p.x,p.z));if(c===undefined)return;if(first.has(c))up[root(i)]=root(first.get(c));else first.set(c,i);});}
   const tried=new Map();
   for(const [d,i,j]of edges){const a=root(i),b=root(j);if(a===b)continue;
    if(d<=1.2){up[a]=b;continue;}
    // at most six failed tries between the same two groups (keeps the build time bounded)
    const tk=a<b?a+':'+b:b+':'+a,n=tried.get(tk)||0;if(n>=6)continue;
    if(link(pts[i],pts[j]))up[a]=b;else tried.set(tk,n+1);}
  }
  {// The stems: flat bark ribbons just above the floor, thinning towards each runner's tip.
   const P=[],N=[],U=[],I=[];
   for(const pts of paths){if(pts.length<2)continue;const b0=P.length/3,n=pts.length;
    for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(n-1,i+1)],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz)||1,
      w=.026*(1-.55*i/n)+.006,px=-dz/l*w,pz=dx/l*w,[x,z]=pts[i],y=G.floorY(x,z)+.012;
     P.push(x+px,y,z+pz,x-px,y,z-pz);N.push(0,1,0,0,1,0);U.push(0,i*.35,1,i*.35);
     if(i<n-1){const q=b0+i*2;I.push(q,q+1,q+2,q+1,q+3,q+2);}}}
   if(I.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);
    const m=new THREE.MeshLambertMaterial({map:textures.bark,emissiveMap:textures.bark,emissive:new THREE.Color(.17,.16,.14),color:0x6f6a5c,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});glow.push([m,m.emissive.clone()]);
    const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;mesh.frustumCulled=false;group.add(mesh);}}
  const groundMat=ivyMat.clone();Object.assign(groundMat,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});glow.push([groundMat,groundMat.emissive.clone()]);
  const groundIvy=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),groundMat,ivyMats.length);
  ivyMats.forEach((m,i)=>{dummy.position.set(m.x,m.y,m.z);dummy.rotation.set(m.rx,m.yaw,m.roll,'YXZ');dummy.scale.set(m.s,m.s*.62,1);dummy.updateMatrix();groundIvy.setMatrixAt(i,dummy.matrix);});
  groundIvy.frustumCulled=false;groundIvy.receiveShadow=true;group.add(groundIvy);
  let count=0;for(const l of items.values())count+=l.length;
  // v124: the plants drawn here can be looked at with E like the game's own (game.js findTarget):
  // id, foot point and height of every placed plant, in a 4 m grid.
  const targets=new Map(),cell=(x,z)=>Math.floor(x/4)+','+Math.floor(z/4);
  for(const [id,list]of items){const tall=TYPE[id]==='tree'?1:.9;for(const p of list){const k=cell(p.x,p.z);if(!targets.has(k))targets.set(k,[]);targets.get(k).push({id,x:p.x,y:p.y,z:p.z,h:p.scale*tall,factoryPlant:true});}}
  function nearbyTargets(x,z,r){const out=[];for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)for(let j=Math.floor((z-r)/4);j<=Math.floor((z+r)/4);j++)for(const t of targets.get(i+','+j)||[])if(Math.hypot(t.x-x,t.z-z)<=r)out.push(t);return out;}
  return{trunks,group,nearbyTargets,stats:{plants:count,vines:vines.length,climbers:stacks.length,twigs:twigs.length,groundIvy:ivyMats.length,groundStems:paths.length},update(dt){wind.value+=dt;}};
 }
 // Glow of the plant photos by day: the station's emissive daylight, weaker in the game (the
 // game's sun and sky light the plants as well) and dark at night.
 const PLANT_GLOW=.38;let lastDay=-1;
 function setDay(day){day=Math.max(0,Math.min(1,day));DAY.value=day;if(Math.abs(day-lastDay)<.002)return;lastDay=day;for(const [m,c]of glow)m.emissive.copy(c).multiplyScalar(PLANT_GLOW*day);}
 return{tex,LAMP_U,DAY,PREPASS,materials,concrete,photo,Parts,mat4,merge,buildFactory,buildFlora,patchGround,setDay,get groundUniforms(){return groundU;}};
}
root.NovaKellerLook={create};
})(window);
