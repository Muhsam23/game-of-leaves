/* Abspann Test v6. Gleiche Welt, Figur, Musik und Länge (58 s) wie Abspann Test v5 (escape-ending.js).
   Neu: Auto und Laterne aus Blender (ending-car-v6.js), der Vermesser weit hinten im Nebel, Anlassen im Wagen,
   Scheinwerferkegel, Nachthimmel. Ab dem Einsteigen bleibt die Kamera im Wagen: Karin fährt eine endlose
   Waldstraße entlang, dann ist ohne Ausblende Schluss. Keine Titel.
   Alles ist eine reine Funktion der Zeit, damit die Teststation frei auf der Zeitleiste springen kann. */
window.NovaEscapeEndingV6={create({THREE:T,renderer,texture,upgradeKarin,sound,resources={},options={},onComplete,onAudioFailure}){
const DURATION=58,TAU=Math.PI*2;
const opt=Object.assign({vermesser:true,letterbox:true},options);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,phase=(t,a,b)=>clamp((t-a)/(b-a));
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const noise=x=>{const i=Math.floor(x),f=x-i;return mix(hash(i),hash(i+1),f*f*(3-2*f))};
const v=(x,y,z)=>new T.Vector3(x,y,z);
// Schnittfolge. Zeiten in Sekunden.
const CUT={look:6.6,walk:10.6,door:15.0,inside:22.6,road:31.5,ahead:45.0};
const VIEW={back:[.14,1.30,.72,-.28,1.13,-3,56],ahead:[-.12,1.27,-.16,-.05,1.17,-6,62]};
const SHIFT=1.0;            // Tür und Einsteigen laufen wie in v5, eine Sekunde später
const FAR={x:-2.3,z:44.5},KEY=23.0,CRANK1=[23.35,24.05],CRANK2=[24.5,25.35],RUN=25.2,LIGHTS=25.75,WIPE=[26.2,27.7],GO=27.0;
const scene=new T.Scene();scene.background=new T.Color(0x020406);scene.fog=new T.FogExp2(0x020406,.034);
const camera=new T.PerspectiveCamera(48,1,.06,450),windTime=resources.windTime||{value:0};
let time=0,playing=false,active=false,started=false,mode='film',speed=1,brightness=1,complete=false;
// Die Pflanzenmodelle teilt sich die endlose Straße mit der Welt des Abspanns.
const shared={...resources};
if(!shared.floraModels&&window.NovaFlora){const tx={bark:texture('bark.jpg'),sand:texture('sand.jpg'),floor:texture('floor.jpg'),moss:texture('moss.webp'),wood:texture('wood.webp'),rust:texture('rust.webp'),pine:texture('pine-bough.png',true),birch:texture('birch-bough.png',true)};shared.floraModels=NovaFlora.createModels(T,id=>texture('flora/'+id+'.webp',true),tx,windTime);}
if(!shared.population&&window.NovaFlora)shared.population=NovaFlora.createPopulation();
const world=NovaEndingWorld(T,scene,camera,texture,windTime,shared),textures=world.textures;
const stage=new T.Group();stage.position.set(world.originX,0,world.originZ);stage.rotation.y=-Math.PI/2;scene.add(stage);
const parkingY=world.roadY(0,-12),groundAt=world.groundAt,roadY=world.roadY,deckY=world.deckY;
function tiled(tx,x,y){tx=tx.clone();tx.needsUpdate=true;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(x,y);return tx}
function mat(color,extra={}){return new T.MeshLambertMaterial({color,...extra})}
const mats={wood:mat(0x7c7760,{map:tiled(textures.wood,2,1)}),dark:mat(0x111915),post:mat(0x74766d)};
const boxG=new T.BoxGeometry(1,1,1);function box(parent,w,h,d,x,y,z,m){const o=new T.Mesh(boxG,m);o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o);return o}
function canvasTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const tx=new T.CanvasTexture(c);tx.encoding=T.sRGBEncoding;return tx}

// ---- Nachthimmel: Horizont in Nebelfarbe, darüber dunkles Blau, Sterne, ein Rest Helligkeit im Norden.
const north=world.worldPoint(v(-1,0,0)).sub(world.worldPoint(v(0,0,0))).normalize();
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,fog:false,uniforms:{fogColor:{value:scene.fog.color},north:{value:north},t:{value:0},lift:{value:0}},
 vertexShader:'varying vec3 dir;void main(){dir=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;}',
 fragmentShader:`uniform vec3 fogColor,north;uniform float t,lift;varying vec3 dir;
 float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
 void main(){vec3 d=normalize(dir);float h=d.y;
  vec3 c=mix(fogColor,vec3(.0075,.0125,.024),smoothstep(.02,.5,h));
  float az=max(dot(normalize(d.xz+vec2(1e-5)),north.xz),0.);
  c+=vec3(.010,.019,.017)*pow(az,2.5)*exp(-pow(max(h,0.)/.20,2.))*smoothstep(.0,.07,h)*(.75+lift*.9);
  vec3 g=d*70.,cell=floor(g),f=fract(g)-.5;float r=h3(cell);
  float star=step(.986,r)*smoothstep(.20,.03,length(f))*(.55+.45*sin(t*(1.5+r*5.)+r*90.));
  c+=vec3(.50,.56,.62)*star*(.25+.75*h3(cell+7.))*smoothstep(.03,.16,h);
  gl_FragColor=vec4(c,1.);}`});
const sky=new T.Mesh(new T.SphereGeometry(380,24,14),skyMat);sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);

// ---- Licht: Mondlicht wie in v5, dazu die Laterne.
scene.add(new T.HemisphereLight(0x8aadb8,0x17231c,.16));
const moon=new T.DirectionalLight(0x9bb7c7,.19);moon.position.copy(world.worldPoint(v(-30,42,12)));scene.add(moon,moon.target);moon.target.position.copy(world.worldPoint(v(0,parkingY,-12)));moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);Object.assign(moon.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:130});moon.shadow.bias=-.0003;moon.shadow.normalBias=.04;
const glowTex=canvasTex(64,64,(c,w,h)=>{const g=c.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'rgba(255,242,199,.9)');g.addColorStop(.18,'rgba(240,227,177,.18)');g.addColorStop(1,'rgba(240,227,177,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
function glow(parent,x,y,z,size,color,fog=true){const s=new T.Sprite(new T.SpriteMaterial({map:glowTex,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog}));s.position.set(x,y,z);s.scale.set(size,size,1);parent.add(s);return s}

// ---- Weg, Steg und Leitpfosten wie in v5.
const roadMat=mat(0x5b6056,{map:tiled(textures.sand,1,1)});
{const rp=[],ru=[],ri=[];for(let i=0;i<=125;i++){const z=6-i;for(const x of [-2.5,2.5]){rp.push(x,roadY(x,z)+.014,z);ru.push((x+2.5)/5,i*.24);}if(i<125){const a=i*2;ri.push(a,a+1,a+2,a+1,a+3,a+2);}}
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rp,3));rg.setAttribute('uv',new T.Float32BufferAttribute(ru,2));rg.setIndex(ri);rg.computeVertexNormals();stage.add(new T.Mesh(rg,roadMat));}
for(let z=6;z<=42;z+=.4)box(stage,3,.17,.375,0,deckY-.085,z,mats.wood);
for(const x of [-1.35,1.35]){box(stage,.25,.32,36.5,x,deckY-.33,24,mats.wood);for(let z=6;z<=42;z+=3){box(stage,.14,1.2,.14,x,deckY+.6,z,mats.wood);const bottom=groundAt(x,z)-.3;box(stage,.22,deckY-bottom,.22,x,(deckY+bottom)/2,z,mats.wood);}box(stage,.13,.14,36.5,x,deckY+1.18,24,mats.wood);box(stage,.09,.10,36.5,x,deckY+.64,24,mats.wood);}
const reflectors=[];
for(let z=-30;z>-116;z-=18)for(const x of [-3.1,3.1]){const y=groundAt(x,z);box(stage,.10,.78,.10,x,y+.39,z,mats.post);box(stage,.115,.17,.115,x,y+.62,z,mats.dark);const m=new T.MeshBasicMaterial({color:0x515449});box(stage,.075,.065,.015,x,y+.63,z+.06,m);reflectors.push({m,z});}

// ---- Endlose Waldstraße. Zwei gleiche Stücke von 160 m laufen unter dem stehenden Wagen durch und wechseln sich ab.
// Bäume und Unterwuchs sind die Modelle des Spiels, Größen und Arten aus dem Bestand rund um den Abspannort gezogen.
// Jedes Stück besteht aus vier Abschnitten von 40 m. Gezeichnet werden nur die Abschnitte, die im Nebel noch zu sehen sind.
const DRIVE_Z=-4000,TILE=160,PART=40,HALF=36,AHEAD=72,BEHIND=14,driveY=parkingY,drive=new T.Group();drive.position.set(0,driveY,DRIVE_Z);drive.visible=false;stage.add(drive);
const tiles=[new T.Group(),new T.Group()],sections=[];drive.add(...tiles);
{let seed=90517;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const ground=new T.Mesh(new T.PlaneGeometry(HALF*2+30,TILE),mat(0x66735a,{map:tiled(textures.moss,(HALF*2+30)*.27,TILE*.27)}));ground.rotation.x=-Math.PI/2;ground.position.set(0,0,-TILE/2);
 const lane=new T.Mesh(new T.PlaneGeometry(5,TILE),mat(0x5b6056,{map:tiled(textures.sand,1,TILE*.24)}));lane.rotation.x=-Math.PI/2;lane.position.set(0,.014,-TILE/2);
 const dummy=new T.Object3D(),lists=new Map(),put=(id,x,z,r)=>{dummy.position.set(x,0,z);dummy.rotation.set(r.rx||0,rand()*TAU,r.rz||0,'YXZ');dummy.scale.set(r.sx??r.scale,r.scale,r.sz??r.scale);dummy.updateMatrix();const all=models.get(id),form=all.forms?Math.floor((r.form||0)*Math.min(3,all.forms.length)):0,m=all.forms?.[form]||all,lod=m.midParts===m.parts?'parts':Math.abs(x)<10?'midParts':'farParts',key=Math.min(TILE/PART-1,Math.floor(-z/PART))+'|'+id+'|'+lod+'|'+form;if(!lists.has(key))lists.set(key,[]);lists.get(key).push(dummy.matrix.clone());};
 const models=shared.floraModels?.models,near=shared.population?shared.population.nearby(world.originX-40,world.originZ,80).filter(r=>r.support==='ground'&&models?.has(r.id)):[];
 const trees=near.filter(r=>r.type.startsWith('tree_')),count={};for(const r of near)if(!r.type.startsWith('tree_'))count[r.id]=(count[r.id]||0)+1;
 const common=new Set(Object.entries(count).sort((a,b)=>b[1]-a[1]).slice(0,9).map(e=>e[0])),low=near.filter(r=>common.has(r.id));
 if(trees.length)for(let i=0;i<165;i++){const r=trees[Math.floor(rand()*trees.length)],side=rand()<.5?-1:1;put(r.id,side*(5.2+Math.pow(rand(),1.25)*(HALF-5.2)),-rand()*TILE,r);}
 if(low.length)for(let i=0;i<760;i++){const r=low[Math.floor(rand()*low.length)],side=rand()<.5?-1:1;put(r.id,side*(2.9+Math.pow(rand(),1.6)*24),-rand()*TILE,r);}
 const postGeo=new T.BoxGeometry(.10,.78,.10),capGeo=new T.BoxGeometry(.115,.17,.115),refGeo=new T.BoxGeometry(.075,.065,.015),refMat=new T.MeshBasicMaterial({color:new T.Color(1.9,1.6,.85)}),posts=[];
 for(let z=-10;z>-TILE;z-=20)for(const x of [-3.1,3.1])posts.push([x,z]);
 const depth=new Map(),depthFor=m=>{if(!depth.has(m))depth.set(m,new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:m.map,alphaTest:m.alphaTest,side:T.DoubleSide}));return depth.get(m);};
 for(const tile of tiles){tile.add(ground.clone(),lane.clone());tile.children.forEach(o=>o.receiveShadow=true);
  const parts=[];for(let k=0;k<TILE/PART;k++){const g=new T.Group();tile.add(g);parts.push(g);sections.push({group:g,tile,near:-k*PART,far:-(k+1)*PART});}
  // Die Eberesche hat in der nahen Stufe 37 000 Dreiecke. Hier steht sie nah am Weg in der mittleren, sonst in der fernen Stufe.
  for(const [key,ms]of lists){const [k,id,lod,form]=key.split('|'),model=models.get(id),tree=model.type.startsWith('tree_');
   for(const part of (model.forms?.[+form]||model)[lod]){const mesh=new T.InstancedMesh(part.geometry,part.material,ms.length);ms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.frustumCulled=false;mesh.castShadow=tree;mesh.receiveShadow=true;mesh.name='Straße: '+id;
    if(part.material.alphaTest)mesh.customDepthMaterial=depthFor(part.material);parts[+k].add(mesh);}}
  for(const [geo,m,dy,dz]of [[postGeo,mats.post,.39,0],[capGeo,mats.dark,.62,0],[refGeo,refMat,.63,.06]]){const mesh=new T.InstancedMesh(geo,m,posts.length);posts.forEach(([x,z],i)=>{dummy.position.set(x,dy,z+dz);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.frustumCulled=false;tile.add(mesh);}}
}
const moonOffset=moon.position.clone().sub(moon.target.position),moonHome=moon.target.position.clone();
// ---- Auto und Laterne aus Blender.
const C=NovaEndingCarV6(T,texture('ending/car-atlas.webp',true)),car=C.car,door=C.door,wheels=C.wheels;
stage.add(car);car.position.set(0,parkingY,-12);
const lampPost=C.lamp();lampPost.group.position.set(3.6,parkingY,-9);stage.add(lampPost.group);
const lampAt=v(3.6,parkingY,-9).add(lampPost.lensAt);
const lamp=new T.PointLight(0xffd69b,.65,18,2);lamp.position.copy(lampAt).add(v(0,-.25,0));stage.add(lamp);
const lampGlow=glow(stage,lampAt.x,lampAt.y-.04,lampAt.z,1.25,0xffdda0);
const MOTHS=16,mothGeo=new T.BufferGeometry();mothGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(MOTHS*3),3));
const mothMat=new T.PointsMaterial({color:0xffe9b8,size:.045,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false});
const moths=new T.Points(mothGeo,mothMat);moths.frustumCulled=false;stage.add(moths);
const tailGlows=[],headGlows=[],headlights=[];
for(const x of [-.56,.56]){tailGlows.push(glow(car,x,.79,2.12,1.05,0xff2814,false));headGlows.push(glow(car,x*1.05,.80,-2.12,1.3,0xffedb3));
 const light=new T.SpotLight(0xffe9b5,0,80,.40,.8,1.1);light.position.set(x,.80,-2.10);light.target.position.set(x*.4,-.9,-30);car.add(light,light.target);headlights.push(light);}
// Lichtkegel im Nebel: offene Kegel, additiv, zur Ferne und zum Rand hin auslaufend.
const coneGeo=new T.CylinderGeometry(.10,1.9,13,14,1,true);coneGeo.rotateX(Math.PI/2);coneGeo.translate(0,0,-6.5);
const coneMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,uniforms:{power:{value:0}},
 vertexShader:'varying float far;varying vec3 n,e;void main(){far=-position.z/13.;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
 fragmentShader:'uniform float power;varying float far;varying vec3 n,e;void main(){float rim=pow(abs(dot(normalize(n),normalize(e))),1.6);float a=pow(1.-far,1.7)*smoothstep(0.,.05,far)*rim*power;gl_FragColor=vec4(vec3(1.,.90,.66)*a,1.);}'});
const cones=[];for(const x of [-.56,.56]){const c=new T.Mesh(coneGeo,coneMat);c.position.set(x,.80,-2.12);c.rotation.x=-.035;c.renderOrder=4;car.add(c);cones.push(c);}
const cabinLight=new T.PointLight(0xfbdd99,0,3.2,2);cabinLight.position.set(0,1.38,.10);car.add(cabinLight);
const dialLight=new T.PointLight(0x9fd6a4,0,1.7,2);dialLight.position.set(-.40,1.04,-.56);car.add(dialLight);
const bounce=new T.PointLight(0xffe2ad,0,7,2);bounce.position.set(0,1.45,-3.6);car.add(bounce);
// Abgas: wenige weiche Wolken, vom Rücklicht rot angeleuchtet.
const puffTex=canvasTex(64,64,(c,w,h)=>{const g=c.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.5,'rgba(255,255,255,.2)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
const PUFFS=14,puffs=[];for(let i=0;i<PUFFS;i++){const s=new T.Sprite(new T.SpriteMaterial({map:puffTex,color:0x8f8a86,transparent:true,opacity:0,depthWrite:false}));s.visible=false;stage.add(s);puffs.push(s);}

// ---- Figur: dieselbe Karin wie in v5.
const KarinModel=window.NovaKarinModelClassic||NovaKarinModel,traveller=KarinModel.create(texture('karin-study-atlas-classic.png',true)),person=traveller.group;stage.add(person);upgradeKarin?.(traveller);
const bones=traveller.bones;
// ---- Der Vermesser steht hinter der Brücke am anderen Ufer, etwas seitlich, eine Nebenfigur im Nebel. Keine Einstellung gilt ihm, Karin sieht ihn nicht.
let surveyor=null;const surveyorFog={value:.81};
if(window.NovaVermesser){surveyor=NovaVermesser.createModel(T,texture('vermesser-skin-v19.png',true));stage.add(surveyor.group);
 // Hinter der Brücke würde der Nebel ihn ganz schlucken. Für ihn rechnet der Nebel etwas kürzer: im Bild bleibt er ein Schemen.
 const done=new Set();surveyor.group.traverse(o=>{const m=o.material;if(!o.isMesh||!m||done.has(m))return;done.add(m);
  m.onBeforeCompile=sh=>{sh.uniforms.surveyorFog=surveyorFog;sh.fragmentShader='uniform float surveyorFog;\n'+sh.fragmentShader.replace('#include <fog_fragment>','#ifdef USE_FOG\n float fogFactor=1.0-exp(-fogDensity*fogDensity*fogDepth*fogDepth*surveyorFog*surveyorFog);\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);\n#endif');};
  m.customProgramCacheKey=()=>'vermesser-fern';m.needsUpdate=true;});}
stage.traverse(o=>{if(o.isMesh&&!o.material.transparent&&o.material!==coneMat){o.castShadow=true;o.receiveShadow=true;}});

// ---- Filmbild wie in v5, dazu wahlweise Balken im Format 2,1:1.
// Das Zwischenbild hält lineare Farben. Mit 8 Bit je Kanal zerfallen die dunklen Nebeltöne in blaue Flecken, daher Halbfloat.
const target=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,type:renderer.capabilities.isWebGL2?T.HalfFloatType:T.UnsignedByteType});
const postScene=new T.Scene(),postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1),postMat=new T.ShaderMaterial({uniforms:{frame:{value:target.texture},t:{value:0},gain:{value:1},fade:{value:1},bars:{value:0},resolution:{value:new T.Vector2(1,1)}},vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D frame;uniform float t,gain,fade,bars;uniform vec2 resolution;varying vec2 uv0;float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+floor(t*24.)*37.2)*43758.5453);}void main(){vec2 p=uv0;vec3 c=pow(max(texture2D(frame,p).rgb,vec3(0.)),vec3(1./2.2));float vig=1.-.34*pow(length((p-.5)*vec2(1.,.75))*1.6,2.);c*=vig*gain;c+=(noise(floor(p*resolution))-.5)*.009;c=floor(c*150.)/150.;float open=min(1.,resolution.x/resolution.y/2.1)*.5;c*=mix(1.,step(abs(p.y-.5),open),bars);gl_FragColor=vec4(max(c,vec3(0.))*fade,1.);}`});postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),postMat));

// ---- Ton: Musik wie in v5. Geräusche synthetisch, aber ausführlicher (Anlasser, Leerlauf, Tür, Schritte auf Holz und Kies).
const music=new Audio(window.NOVA_ASSET_DATA?.['assets/audio/ending-interlude.mp3']||'assets/audio/ending-interlude.mp3');music.preload='auto';music.volume=.85;music.loop=false;
let musicPlayPending=false,musicFailed=false,audio=null;const musicLevel=.85;
function initAudio(){if(audio)return;const graph=sound?.endingAudio();if(!graph)return;const ctx=graph.context,master=ctx.createGain();master.gain.value=.7;master.connect(graph.effects);
 const media=ctx.createMediaElementSource(music);media.connect(graph.music);
 const buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const loop=(freq,type='lowpass',q=.7)=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;const g=ctx.createGain();g.gain.value=0;s.connect(f);f.connect(g);g.connect(master);s.start();return{s,f,g};};
 const wind=loop(470);wind.g.gain.value=.012;
 // Motor: zwei Sägezähne (Grundton und Oktave), tiefpassgefiltert, im Takt der Zündungen angehoben.
 const o1=ctx.createOscillator(),o2=ctx.createOscillator(),ef=ctx.createBiquadFilter(),motor=ctx.createGain(),trem=ctx.createGain(),lfo=ctx.createOscillator(),lfoGain=ctx.createGain();
 o1.type='sawtooth';o2.type='square';o1.frequency.value=31;o2.frequency.value=62.4;ef.type='lowpass';ef.frequency.value=210;ef.Q.value=1.4;motor.gain.value=0;trem.gain.value=.8;lfo.frequency.value=15.5;lfoGain.gain.value=.35;
 const o2g=ctx.createGain();o2g.gain.value=.35;o1.connect(ef);o2.connect(o2g);o2g.connect(ef);ef.connect(trem);trem.connect(motor);motor.connect(master);lfo.connect(lfoGain);lfoGain.connect(trem.gain);o1.start();o2.start();lfo.start();
 const rumble=loop(95,'lowpass',1.2),starter=loop(520,'bandpass',3),hum=loop(100,'bandpass',18);
 audio={ctx,master,buf,media,wind,o1,o2,lfo,ef,motor,rumble,starter,hum};}
function burst({freq=800,type='lowpass',q=.7,gain=.2,decay=.12,delay=0}){if(!audio)return;const {ctx,master,buf}=audio,now=ctx.currentTime+delay,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=buf;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(gain,now);g.gain.exponentialRampToValueAtTime(.001,now+decay);src.connect(f);f.connect(g);g.connect(master);src.start(now,Math.random()*2);src.stop(now+decay+.05);src.onended=()=>{src.disconnect();f.disconnect();g.disconnect()};}
function effect(type){
 if(type==='step-wood'){burst({freq:210,gain:.16,decay:.09});burst({freq:900,type:'bandpass',q:2,gain:.03,decay:.05});}
 else if(type==='step-gravel'){burst({freq:2600,type:'bandpass',q:.8,gain:.06,decay:.11});burst({freq:380,gain:.05,decay:.06});}
 else if(type==='latch')burst({freq:1900,type:'bandpass',q:4,gain:.09,decay:.05});
 else if(type==='door'){burst({freq:170,gain:.42,decay:.24});burst({freq:1200,type:'bandpass',q:2,gain:.08,decay:.09,delay:.02});}
 else if(type==='click')burst({freq:3200,type:'bandpass',q:5,gain:.07,decay:.03});
}
function syncAudio(seek=false){
 if(!started)return;const mt=clamp(time,0,DURATION),live=playing&&time<DURATION;
 if(seek){musicFailed=false;try{music.currentTime=mt}catch(e){}}
 music.playbackRate=speed;music.muted=!sound?.getState().enabled||!!sound?.getState().hidden;music.volume=clamp(musicLevel*(audio?1:(sound?.getState().musicVolume??0))*(1-smooth(phase(time,DURATION-.5,DURATION))));
 if(live){if(music.paused&&!musicPlayPending&&!musicFailed){musicPlayPending=true;music.play().then(()=>{musicPlayPending=false;musicFailed=false;onAudioFailure?.(false);},()=>{musicPlayPending=false;if(playing){musicFailed=true;onAudioFailure?.(true);}});}}
 else if(!music.paused||musicPlayPending)music.pause();
 if(!audio)return;const now=audio.ctx.currentTime,on=playing?1:0,endFade=1-smooth(phase(time,DURATION-.4,DURATION)),e=engine(time),set=(p,x,k=.05)=>p.setTargetAtTime(x,now,k);
 set(audio.master.gain,.7*on*endFade,.08);audio.wind.g.gain.value=time<CUT.walk?.014:.009;
 set(audio.o1.frequency,e.hz,.04);set(audio.o2.frequency,e.hz*2.012,.04);set(audio.lfo.frequency,e.hz*.5,.04);set(audio.ef.frequency,170+e.rev*260,.08);
 set(audio.motor.gain,e.run*(.085+.05*e.rev),.06);set(audio.rumble.g.gain,e.run*(.03+.07*e.drive),.08);audio.rumble.f.frequency.value=85+60*e.drive;
 set(audio.starter.g.gain,e.crank*.11,.015);audio.starter.f.frequency.value=430+140*Math.sin(time*46);
 set(audio.hum.g.gain,(time>=CUT.walk&&time<CUT.inside?.012:.0)*lampLevel(time),.03);}

// ---- Verlauf
function engine(t){const c1=t>=CRANK1[0]&&t<CRANK1[1],c2=t>=CRANK2[0]&&t<CRANK2[1],run=t>=RUN?smooth(phase(t,RUN,RUN+.5)):0,drive=phase(t,GO,GO+13);
 const blip=Math.exp(-Math.pow((t-RUN-.45)/.28,2))*.55,rev=clamp(blip+drive*.9+.10*Math.sin(t*1.7)*run*(1-drive));
 return{crank:c1||c2?1:0,run,rev,hz:28+rev*46+Math.sin(t*19)*1.1,drive};}
function departure(t){const s=Math.max(0,t-GO);return s<14?.42*s*s:82.32+(s-14)*11.76;}
const onRoad=t=>mode==='film'&&t>=CUT.road;
function carPose(t){const d=departure(t),far=onRoad(t),z=far?DRIVE_Z:-12-d,x=Math.sin(d*.015)*.16+(far?Math.sin(d*.0043+1)*.22:0),e=engine(t);
 const shake=(e.crank?Math.sin(t*44)*.006:0)+e.run*(1-e.drive*.7)*Math.sin(t*31)*.0022,bump=d>0?(noise(d*.55)-.5)*.022*clamp(d/6):0;
 const accel=t>=GO&&t<GO+14?1:0,squat=accel*.016*smooth(phase(t,GO,GO+.9))+(e.crank?.004*Math.sin(t*44):0);
 if(far)return{d,x,z,y:driveY+shake+bump,pitch:squat+(noise(d*.07+3)-.5)*.012,roll:(noise(d*.31+9)-.5)*.016};
 return{d,x,z,y:roadY(x,z)+shake+bump,pitch:-Math.atan2(roadY(x,z+1.25)-roadY(x,z-1.25),2.5)+squat,roll:d>0?(noise(d*.31+9)-.5)*.014:0};}
function lampLevel(t){let l=.93+.07*noise(t*23);
 const stutter=(a,b,deep,rate)=>{if(t>=a&&t<b&&hash(Math.floor(t*rate)+a)<deep)l*=.12;};
 stutter(12.6,13.4,.45,17);stutter(19.4,19.8,.4,15);return l;}
// Wo Karin steht und wohin sie schaut. yaw 0 heißt Blick nach +z (zurück zum Steg), PI nach vorn zur Straße.
// Ein durchgehender Weg vom Steg bis zur Fahrertür, gleichmäßiges Tempo, in den letzten 0,6 s bremst sie ab.
const WALK_V=32.1/(CUT.door-.3);
function karinWalk(t){t=clamp(t,0,CUT.door);const stop=CUT.door-.6,d=t<stop?WALK_V*t:WALK_V*stop+WALK_V*(t-stop)*(1-.5*(t-stop)/.6);
 const z=20-d,x=-1.77*smooth((2-z)/14.1);return{x,z,yaw:null,walk:t<CUT.door-.15?1:0,headYaw:0};}
const exhaust=v(-.46,.30,2.24),tmpV=v(0,0,0),tmpE=new T.Euler();
// Kamera der ersten 22,6 s: eine einzige Fahrt. Bis 6,6 s die Eröffnung wie bisher, dann gleitet sie in einem Bogen
// an Karin vorbei hinter sie und kommt an der Fahrertür zur Ruhe, wo die Einstellung beim Einsteigen beginnt.
const openPos=t=>{const q=phase(t,0,CUT.look);return v(mix(8,7.0,q),deckY+mix(3.4,3.0,q),mix(1,2.2,q));};
const DOOR_P=v(-4.0,parkingY+1.72,-8.7),DOOR_L=v(-.7,parkingY+1.03,-11.65);
const OPEN_V=openPos(CUT.look).sub(openPos(CUT.look-.05)).multiplyScalar(20);
// Nach der Eröffnung hängt sich die Kamera an Karin: gleicher Abstand, sie wandert langsam von ihrer rechten Seite
// hinter sie nach links. Wenn Karin an der Tür stehen bleibt, kommt die Kamera mit ihr zur Ruhe.
function glideAt(t){const crane=openPos(CUT.look).addScaledVector(OPEN_V,Math.min(t-CUT.look,2.5)*(1-.2*Math.min(t-CUT.look,2.5)));
 const k=karinWalk(t),th=2.15*smooth(phase(t,8.6,14.6)),R=mix(5.2,4.07,smooth(phase(t,8.6,CUT.door))),h=mix(3.0,1.77,smooth(phase(t,CUT.look,14)));
 const follow=v(k.x+R*Math.cos(th),roadY(k.x,k.z)+h,k.z+R*Math.sin(th));
 const e=karinWalk(CUT.door),end=v(e.x+4.07*Math.cos(2.15),roadY(e.x,e.z)+1.77,e.z+4.07*Math.sin(2.15));follow.add(DOOR_P.clone().sub(end).multiplyScalar(smooth(phase(t,12.5,CUT.door))));
 return crane.lerp(follow,smooth(phase(t,CUT.look,10)));}
function animateScene(t){
 // Auto
 const cp=carPose(t),e=engine(t);car.position.set(cp.x,cp.y,cp.z);car.rotation.set(cp.pitch,0,cp.roll);
 wheels.forEach(w=>w.rotation.x=-cp.d/.335);C.steer.quaternion.setFromAxisAngle(C.steerAxis,cp.d>0?Math.sin(cp.d*.11)*.10:0);
 const tv=t-SHIFT;let open=0;if(tv>=14&&tv<16.8)open=smooth(phase(tv,14.2,16.3));else if(tv>=16.8&&tv<20.4)open=1;else if(tv>=20.4&&tv<21.5)open=1-smooth(phase(tv,20.4,21.5));door.rotation.y=-1.12*open;
 const cranking=e.crank,ign=t>=KEY?1:0,dip=cranking?.45+.2*Math.sin(t*44):1;
 cabinLight.intensity=1.35*open*dip;C.dialMat.color.setRGB(.07+ign*.95*dip,.07+ign*1.05*dip,.065+ign*.80*dip);dialLight.intensity=ign*.55*dip;C.warnMat.color.setRGB(.02+(ign&&t<RUN+.25?1.6*dip:0),.004,.004);
 const beams=t>=LIGHTS?smooth(phase(t,LIGHTS,LIGHTS+.12)):0,inside=mode==='film'?t>=CUT.inside:mode==='interior',far=onRoad(t);
 C.headLens.color.setRGB(.42+beams*1.3,.44+beams*1.2,.40+beams*.75);headGlows.forEach(g=>{g.visible=beams>0&&!inside;g.material.opacity=beams});headlights.forEach(l=>l.intensity=beams*8.5);bounce.intensity=beams*.55;
 coneMat.uniforms.power.value=beams*(inside?.05:.34);
 const brake=t>=KEY+.3&&t<GO+.25?1:0,tails=Math.max(brake,beams*.55);C.tailLens.color.setRGB(.34+tails*1.5,.34+tails*.22,.34+tails*.16);
 const tailFog=1-smooth(phase(cp.d,35,100));tailGlows.forEach(g=>{g.visible=tails>0;g.material.opacity=(brake?.95:.5)*tails*(.25+.75*tailFog)*tailFog;const s=1.05+(brake?.35:0);g.scale.set(s,s,1);});
 const w=phase(t,WIPE[0],WIPE[1]),sweep=w>0&&w<1?Math.sin(w*Math.PI):0;C.wipers.forEach((wp,i)=>wp.quaternion.setFromAxisAngle(C.wiperAxis,-1.28*sweep*(i?.96:1)));
 for(const r of reflectors){const ahead=cp.z-r.z,k=beams*(ahead>1?smooth(1-ahead/70)*smooth(ahead/5):0);r.m.color.setRGB(.10+k*1.8,.105+k*1.55,.08+k*.9);}
 // Abgas
 for(let i=0;i<PUFFS;i++){const s=puffs[i],life=1.9,age=((t-i*life/PUFFS)%life+life)%life,born=t-age;
  if(born<RUN-.25||far){s.visible=false;continue;}
  const bp=carPose(born),strong=born<RUN+1.2?1.7:1,origin=tmpV.copy(exhaust).applyEuler(tmpE.set(bp.pitch,0,bp.roll));origin.x+=bp.x;origin.y+=bp.y;origin.z+=bp.z;const k=age/life;
  s.visible=true;s.position.set(origin.x-.10*k+(hash(i*7.1)-.5)*.4*k,origin.y+.06+.55*k*k+.2*k,origin.z+.6*k);const size=(.16+.95*k)*strong;s.scale.set(size,size,1);
  s.material.opacity=.20*strong*smooth(k*9)*(1-k)*(1-k);const red=tails*.5*(1-k);s.material.color.setRGB(.42+red*.6,.40+red*.08,.39+red*.05);}
 // Laterne und Falter
 const lv=lampLevel(t);lamp.intensity=.68*lv;lampGlow.material.opacity=lv;
 lampPost.lens.color.setRGB(.30+lv*1.5,.29+lv*1.35,.24+lv*.9);
 const mp=mothGeo.attributes.position;for(let i=0;i<MOTHS;i++){const a=hash(i+1)*TAU+t*(2.2+hash(i+9)*3.1)*(i%2?1:-1),r=.16+.5*hash(i+17)+.10*Math.sin(t*3.3+i),drift=0;
  mp.setXYZ(i,lampAt.x+Math.cos(a)*(r+drift),lampAt.y-.16+.22*Math.sin(t*4.1+i*2.3)+.10*Math.sin(a*2)-drift*.35,lampAt.z+Math.sin(a)*(r+drift));}
 mp.needsUpdate=true;mothMat.opacity=.85*(.35+.65*lv);
 // Karin
 const walking=t<CUT.door;KarinModel.animate(traveller,walking?t*1.12:t,'idle');bones.bag.visible=tv<18;person.rotation.set(0,Math.PI,0);
 if(walking){const k=karinWalk(t);KarinModel.animate(traveller,t*1.15,k.walk?'walk':'idle');person.position.set(k.x,roadY(k.x,k.z),k.z);
  if(k.yaw===null){const a=karinWalk(Math.min(CUT.door-.7,t)),n=karinWalk(Math.min(CUT.door-.7,t)+.05);person.rotation.y=Math.atan2(n.x-a.x,n.z-a.z);}else person.rotation.y=k.yaw;
  bones.head.rotation.y+=k.headYaw;}
 else if(tv<17){person.position.set(-1.77,roadY(-1.77,-12.1),-12.1);person.rotation.y=mix(Math.PI,Math.PI/2,smooth(phase(tv,14,14.8)));bones['arm_1'].rotation.x=-1.15*Math.sin(phase(tv,14,17)*Math.PI);bones['elbow_1'].rotation.x=-.35;bones.head.rotation.x=.12;}
 else{
  // Einsteigen wie in v5: Beine anheben, über den Schweller, auf den Sitz.
  const keys=[[17.00,-1.77,-.10,Math.PI/2,.91,.08,0,0],[17.65,-1.52,-.07,1.78,.87,.67,-1.35,1.98],[18.35,-1.17,.04,2.14,.81,.82,-1.93,2.43],[19.12,-.70,.12,2.81,.78,.67,-1.96,2.43],[20.10,-.40,.12,Math.PI,.76,.28,-1.64,2.10]];
  let a=keys[0],b=keys[keys.length-1];for(let i=1;i<keys.length;i++)if(tv<=keys[i][0]){a=keys[i-1];b=keys[i];break;}
  const q=smooth(phase(tv,a[0],b[0])),k=a.map((n,i)=>mix(n,b[i],q));if(tv>=20.1)for(let i=1;i<k.length;i++)k[i]=keys[keys.length-1][i];
  person.position.copy(v(k[1],0,k[2]).applyQuaternion(car.quaternion).add(car.position));person.quaternion.copy(car.quaternion).multiply(new T.Quaternion().setFromAxisAngle(v(0,1,0),k[3]));
  traveller.rig.position.set(0,0,0);bones.hips.position.y=k[4];bones.hips.rotation.set(0,0,0);
  const seated=smooth(phase(tv,20.1,21.2)),hands=smooth(phase(t,KEY-.9,KEY-.2)),key=Math.exp(-Math.pow((t-KEY-.1)/.5,2));
  bones.spine.rotation.set(mix(k[5],.16,seated),0,0);
  const mirror=Math.exp(-Math.pow((t-26.6)/.42,2));bones.head.rotation.set(-.08*smooth(phase(tv,17,19))-.10*seated+.05*mirror,-.42*mirror,0);
  for(const side of [-1,1]){const step=side<0?smooth(phase(tv,17.4,18.05)):1,thigh=k[6]*step,knee=k[7]*step;
   bones['leg_'+side].rotation.set(thigh,0,0);bones['knee_'+side].rotation.set(knee,0,0);bones['foot_'+side].rotation.set(-thigh-knee,0,0);
   // Hände ans Lenkrad. Die rechte Hand dreht beim Anlassen den Schlüssel.
   const reach=mix(mix(-.15,-1.34,smooth(phase(tv,17,20.1))),-1.02,hands)+(side>0?.26*key:0);
   bones['arm_'+side].rotation.set(reach,0,side*mix(.06,-.10,hands));bones['elbow_'+side].rotation.x=mix(-.62,-.74,hands)-(side>0?.2*key:0);}
 }
 // Vermesser
 // Er steht von Anfang an reglos hinter dem fernen Ende der Brücke. Die Kamera bleibt bei Karin, er gerät nur an den Bildrand.
 if(surveyor){surveyor.group.visible=opt.vermesser&&t<CUT.inside&&!far;const F=opt.far||FAR;surveyorFog.value=opt.fogScale??.81;surveyor.group.position.set(F.x,groundAt(F.x,F.z),F.z);surveyor.group.rotation.y=Math.PI;surveyor.pose(0,0,'roam',t);}
 // Himmel, Nebel, Funkfeuer
 // Die Straße läuft unter dem Wagen durch; das Mondlicht wandert mit, damit die Stämme weiter Schatten werfen.
 drive.visible=far;if(far){const o=cp.d%TILE;tiles[0].position.z=o;tiles[1].position.z=o-TILE;for(const s of sections){const z=s.tile.position.z;s.group.visible=z+s.far<BEHIND&&z+s.near>-AHEAD;}}
 moon.target.position.copy(far?world.worldPoint(v(0,driveY,DRIVE_Z-10)):moonHome);moon.position.copy(moon.target.position).add(moonOffset);moon.target.updateMatrixWorld();
 skyMat.uniforms.t.value=t;
}
function shot(t){let p,look,fov=48;const car0=car.position;
 const inCar=(a,b)=>v(a,b[0],b[1]).applyQuaternion(car.quaternion).add(car0);
 if(t<CUT.look){const q=phase(t,0,CUT.look);p=openPos(t);look=v(0,deckY+1,mix(20,8,q));fov=53;}
 else if(t<CUT.door){p=glideAt(t);const g=p.y-groundAt(p.x,p.z);if(g<1.45)p.y+=1.45-g;
  // Blickziel: knapp hinter Karin her (leicht verzögert), am Ende das Bild beim Einsteigen
  const k=karinWalk(t-.25),kn=karinWalk(t),head=v(k.x,roadY(k.x,k.z)+1.15,k.z).add(v(kn.x-k.x,0,kn.z-k.z).multiplyScalar(2.4));
  look=v(0,deckY+1,8).lerp(head,smooth(phase(t,CUT.look,CUT.look+2.0))).lerp(DOOR_L,smooth(phase(t,CUT.door-1.8,CUT.door)));fov=mix(53,47,smooth(phase(t,CUT.look,CUT.door)));}
 else if(t<CUT.inside){const q=phase(t,CUT.door,CUT.inside);p=DOOR_P.clone().add(v(q*.3,0,-q*.1));look=DOOR_L;fov=47;}
 else{const e=engine(t),d=departure(t),j=e.crank?.004:0,jx=Math.sin(t*39)*j+(noise(d*.8)-.5)*.004*e.drive,jy=Math.sin(t*51)*j+(noise(d*.63+5)-.5)*.007*e.drive;
  if(t<CUT.road){const q=phase(t,CUT.inside,CUT.road);p=inCar(.34+jx,[1.27+jy,.40-q*.03]);look=inCar(-.95+q*.25,[1.13,-1.75]);fov=64;}   // vom Beifahrersitz
  else if(t<CUT.ahead){p=inCar(VIEW.back[0]+jx,[VIEW.back[1]+jy,VIEW.back[2]]);look=inCar(VIEW.back[3],[VIEW.back[4],VIEW.back[5]]);fov=VIEW.back[6];}   // von hinten über die Sitze
  else{p=inCar(VIEW.ahead[0]+jx,[VIEW.ahead[1]+jy,VIEW.ahead[2]]);look=inCar(VIEW.ahead[3],[VIEW.ahead[4],VIEW.ahead[5]]);fov=VIEW.ahead[6];}}   // über das Armaturenbrett auf die Straße
 if(mode==='wide'){p=v(-10,parkingY+5.3,-20);look=v(0,parkingY+1,-6);fov=53;}
 if(mode==='door'){p=car0.clone().add(v(-4.2,1.78,3.3));look=car0.clone().add(v(-.7,1.12,.35));fov=47;}
 if(mode==='follow'){p=car0.clone().add(v(-4.3,2.5,7));look=car0.clone().add(v(0,1,-1));fov=51;}
 if(mode==='front'){p=car0.clone().add(v(-3.2,1.2,-5.2));look=car0.clone().add(v(0,.8,0));fov=45;}
 if(mode==='interior'){p=inCar(.34,[1.27,.40]);look=inCar(-.95,[1.13,-1.75]);fov=64;}
 camera.position.copy(world.worldPoint(p));camera.lookAt(world.worldPoint(look));camera.fov=innerWidth<innerHeight?fov+15:fov;camera.updateProjectionMatrix();
 sky.position.copy(camera.position);
}
let renderW=0,renderH=0;const size=new T.Vector2();
const warmTarget=new T.WebGLRenderTarget(8,8);warmTarget.texture.encoding=renderer.outputEncoding;let warmed=false;
function render(toScreen=true){
 renderer.getDrawingBufferSize(size);const w=size.x,h=size.y;
 if(w!==renderW||h!==renderH){renderW=w;renderH=h;camera.aspect=w/h;target.setSize(w,h);postMat.uniforms.resolution.value.set(w,h);}
 animateScene(time);shot(time);world.update(time);   // die Pflanzen richten sich nach der Kamera dieses Bilds, nicht des vorigen
 postMat.uniforms.fade.value=(started?smooth(phase(time,0,1.2)):1)*(time>=DURATION-.02?0:1);   // kein Ausblenden: das Bild ist am Ende einfach weg
 postMat.uniforms.t.value=time;postMat.uniforms.gain.value=brightness;postMat.uniforms.bars.value=opt.letterbox?1:0;
 renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(toScreen?null:warmTarget);renderer.render(postScene,postCamera);if(!toScreen)renderer.setRenderTarget(null);
}
// Zeichnet jede Einstellung einmal unsichtbar vor: Programme übersetzt, Texturen auf der Grafikkarte, Pflanzen angelegt.
// Ohne das stockt das Bild am ersten Schnitt jeder Einstellung. Aufrufen, wenn die Texturen geladen sind.
const WARM=[.5,5,7,9.5,11,14.5,16,19.5,22.8,24,26.5,30,31.6,40,45.1,55];
function warm(){for(let i=0;i<WARM.length;i++)warmStep(i);}
// v120: the same, one shot per call, so the game's loading screen can spread it over frames.
function warmStep(i){const keep=time,keepMode=mode;mode='film';time=WARM[i];render(false);time=keep;mode=keepMode;if(i>=WARM.length-1)warmed=true;}
// v120: the compile passes of every shot (scene into its float target, then the picture pass), for the
// loading screen to link all of the ending's programs at once (NovaRenderWarmup.prelink).
function linkPasses(){
 const pass=(t,s,c)=>{const prev=renderer.getRenderTarget();renderer.setRenderTarget(t);try{renderer.compile(s,c);}finally{renderer.setRenderTarget(prev);}};
 return WARM.map(t0=>()=>{const keep=time,keepMode=mode;mode='film';time=t0;try{animateScene(time);shot(time);world.update(time);pass(target,scene,camera);}finally{time=keep;mode=keepMode;}})
  .concat([()=>pass(warmTarget,postScene,postCamera)]);
}
// v120: textures of the ending that have not arrived yet (the loading screen waits for them).
function pendingTextures(){const out=new Set(),seen=new Set(),check=t=>{if(t?.isTexture&&!t.isRenderTargetTexture&&!t.image)out.add(t);};
 scene.traverse(o=>{for(const m of [].concat(o.material||[])){if(!m||seen.has(m))continue;seen.add(m);for(const v of Object.values(m))check(v);for(const u of Object.values(m.uniforms||{}))check(u?.value);}});
 return out.size;}
function play(){if(!warmed)warm();active=true;started=true;playing=true;complete=false;sound?.setMode('ending');initAudio();audio?.ctx.resume().catch(()=>{});syncAudio(true);}
function start(){time=0;musicFailed=false;play();}
function pause(){playing=false;syncAudio();}
function resume(){if(time>=DURATION)return;play();}
function seek(t){time=clamp(t,0,DURATION);complete=time>=DURATION;active=true;started=true;syncAudio(true);}
function reset(){pause();active=false;started=false;complete=false;time=0;music.currentTime=0;onAudioFailure?.(false);if(audio){audio.master.gain.cancelScheduledValues(audio.ctx.currentTime);audio.master.gain.setValueAtTime(0,audio.ctx.currentTime);}}
const crossed=(prev,now,at)=>prev<at&&now>=at;
function update(dt){
 if(!active)return;
 if(playing){const prev=time;time=Math.min(DURATION,time+Math.max(0,dt)*speed);
  // Das Bild läuft nach der Bilduhr, gleichmäßig von Bild zu Bild. Die Uhr der Musik tickt nur in groben Schritten und
  // würde jede Bewegung ruckeln lassen. Sie zieht den Film nur nach: unmerklich bei kleinem Abstand, mit einem Sprung nach einem Hänger.
  if(!music.paused&&!musicFailed&&!music.seeking&&music.readyState>2&&time<DURATION){const off=Math.min(DURATION,music.currentTime)-time;
   if(Math.abs(off)>.35&&Math.abs(off)<4)time=Math.max(prev,time+off);else if(Math.abs(off)>.06)time=Math.max(prev,time+off*.04);}
  if(time<CUT.door){const k=karinWalk(time);if(k.walk&&Math.floor(prev*2.9)<Math.floor(time*2.9))effect(k.z>6?'step-wood':'step-gravel');}
  if(crossed(prev,time,14.2+SHIFT))effect('latch');if(crossed(prev,time,21.2+SHIFT))effect('door');if(crossed(prev,time,KEY))effect('click');
  if(crossed(prev,time,LIGHTS))effect('click');
  if(time>=DURATION){playing=false;complete=true;onComplete?.();}syncAudio();
 }render();
}
return{start,pause,resume,reset,update,seek,warm,warmStep,warmSteps:WARM.length,pendingTextures,linkPasses,linkRoots:[scene,postScene],get musicReady(){return music.readyState>=3||musicFailed;},get karinHead(){return !!traveller.novaHead;},get info(){return{triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};},retryAudio(){musicFailed=false;syncAudio(true);},
 setOption(name,value){opt[name]=value;},setMode(m){mode=m;},setSpeed(s){speed=s;},setView(name,values){VIEW[name]=values;},cuts:CUT,
 get active(){return active;},
 get state(){return{active,playing,complete,time,duration:DURATION,carZ:car.position.z,doorAngle:door.rotation.y,person:person.position.toArray(),lamp:lampLevel(time),source:'Abspann Test v6',options:{...opt},music:{track:'05_Interlude.mp3',time:music.currentTime,paused:music.paused,failed:musicFailed}};}};
}};
