// v108: the Bliss Attractor room in the factory backrooms (from the Bliss Attractor test station,
// bliss.js, 28.11.2026). A regular hexagonal concrete room, 13 m per wall and 9 m high; everything
// stands on one axis: face A, walkway, console A, pillar, console B, walkway, face B. The two faces
// are the game's wall intelligence (wall-model.js) on opposite walls, smooth, growing out of the
// concrete. Two BESM-6 consoles punch the UTF-8 bytes of an endless Markov dialogue (bliss-markov.js,
// the user's Bliss Attractor corpus in bliss-korpus.js) into a punched tape that loops round the
// pillar; a weathered Iskra 226 screen shows the text. The player only watches; E zooms onto the
// screen and back.
//
// Spawning: while the player has not yet discovered such a room, every newly generated room of the
// factory backrooms (depth >= MIN_DEPTH, no stairs, no eye/children room) rolls once per game with
// CHANCE, by true chance (crypto, not the room seed), to become a Bliss room. The answer is kept
// per room key, so a room keeps what it is when the player returns. Discovered = the player has
// stepped through its doorway into the hexagon. After that no new Bliss rooms are made.
// v113 (user): exactly one Bliss room per game, at a random place during the FIRST visit of the
// computer backrooms, never one of the first rooms: of the eligible rooms generated in that visit
// (depth >= MIN_DEPTH, three rooms from the entrance at least) the PICK-th becomes the Bliss room,
// PICK drawn once per game by true chance from PICK_RANGE. After the first visit no Bliss room is made.
// backrooms.js asks hook() for every new spec and builds the passage; this module builds the room
// once while the game loads (one shared instance: two Bliss rooms are never resident together,
// KEEP_APART) and moves it to whichever Bliss room is resident.
(() => {
'use strict';
const CHANCE=.30;          // v108 rule (kept for the debug info); v113 picks exactly one room, see PICK_RANGE
const MIN_DEPTH=3;         // v113: never one of the first rooms (v108: 2)
const PICK_RANGE=[2,5];    // v114: after this many rooms walked in the first visit (2 to 5) the Bliss room is placed ahead
const KEEP_APART=5;        // rooms between two Bliss rooms (graph distance), so one instance suffices
const KEEP_ROLLS=400;      // decided room keys kept in a save
// v127 (user: "der Bliss-Attractor-Raum sollte auf jeden Fall kommen, wenn man im Fabrik-Backroom einfach geradeaus
// läuft, nicht sofort, aber in einem der ersten Räume"): the way straight on from the factory passage is east,
// port 1 of the entrance room and of every room after it. Its rooms always keep that door open (hook below),
// and the Bliss room is the STRAIGHT_RANGE-th room on it (3rd or 4th after the entrance room, drawn once per game).
const STRAIGHT=1,STRAIGHT_RANGE=[3,4];
// ---------- Dimensions (metres), as in the test station ----------
const R=13,A=R*Math.cos(Math.PI/6),H=9,PR=1.75;           // corner radius (= wall length), wall distance, height, pillar corner radius
const DOOR_W=4;                                            // the backroom passage: 4 m wide, its height is NovaFactory.passage.height (6 m)
const PASSAGE=7;                                           // passage length from the hexagon to the room boundary
const deg=Math.PI/180,WALLS=[0,1,2,3,4,5].map(k=>{const t=60*k*deg;return{t,nx:Math.cos(t),nz:Math.sin(t)};});
// Wall 0 (+x) and wall 3 (-x): the two faces, opposite each other. Wall 1: entrance. Wall 4: screen.
const FACE_WALLS=[3,0],ENTRANCE=1,SCREEN_WALL=4,FACE_SCALE=.42;
const CONSOLE_X=4.7,TAPE_Y=1.0,POST_X=3.1,POST_Z=2.55;
const ENT=WALLS[ENTRANCE];
const DIRS=[[0,-1],[1,0],[0,1],[-1,0]];
const doorH=()=>window.NovaFactory?.passage?.height||6;
function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
function trueRandom(){
 if(window.NovaBackroomDoors?.trueRandom)return window.NovaBackroomDoors.trueRandom();
 const c=globalThis.crypto;if(c?.getRandomValues){const a=new Uint32Array(1);c.getRandomValues(a);return a[0]/4294967296;}
 return Math.random();
}
// Rotation that turns the hexagon's entrance wall towards the parent room (port direction).
const yawFor=port=>Math.atan2(ENT.nz,ENT.nx)-Math.atan2(DIRS[port][1],DIRS[port][0]);
// Room-local, world-aligned (lx,lz) -> hexagon frame (station coordinates).
function toHex(port,lx,lz){const t=yawFor(port),c=Math.cos(t),s=Math.sin(t);return{x:c*lx-s*lz,z:s*lx+c*lz};}
function fromHex(port,x,z){const t=yawFor(port),c=Math.cos(t),s=Math.sin(t);return{x:c*x+s*z,z:-s*x+c*z};}

// ---------- Collision in the hexagon frame (pure maths, also before the room is built) ----------
// Console groups: on the axis in front of each face, local +z towards the other console.
const CONSOLES=FACE_WALLS.map(k=>{const {nx,nz}=WALLS[k],yaw=Math.atan2(-nx,-nz);return{x:nx*CONSOLE_X,z:nz*CONSOLE_X,yaw};});
const fromConsole=(c,lx,lz)=>{const co=Math.cos(c.yaw),si=Math.sin(c.yaw);return{x:c.x+co*lx+si*lz,z:c.z-si*lx+co*lz};};
const toConsole=(c,x,z)=>{const dx=x-c.x,dz=z-c.z,co=Math.cos(c.yaw),si=Math.sin(c.yaw);return{x:co*dx-si*dz,z:si*dx+co*dz};};
// Tape unit on the right half of each desk: its two exit rollers.
const BX=.52,BD=.46,FZ=-.3+BD/2,RZ=FZ+.035,RX=.12;
const EXITS=CONSOLES.map(c=>({l:fromConsole(c,BX-RX,RZ),r:fromConsole(c,BX+RX,RZ)}));
// The loop corners: from A along +z of the pillar to B, through B's unit, back along -z to A.
const TAPE_CORNERS=(()=>{const [a,b]=EXITS,aOut=a.l.z>a.r.z?a.l:a.r,aIn=aOut===a.l?a.r:a.l,bIn=b.l.z>b.r.z?b.l:b.r,bOut=bIn===b.l?b.r:b.l;
 return[{c:aOut,r:.033},{c:{x:-POST_X,z:POST_Z},r:.053},{c:{x:POST_X,z:POST_Z},r:.053},{c:bIn,r:.033},{c:bOut,r:.033},{c:{x:POST_X,z:-POST_Z},r:.053},{c:{x:-POST_X,z:-POST_Z},r:.053},{c:aIn,r:.033}];})();
const LOOP=TAPE_CORNERS.map(k=>k.c);
function segDist(px,pz,a,b){const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((px-a.x)*dx+(pz-a.z)*dz)/l)):0;return Math.hypot(px-a.x-dx*t,pz-a.z-dz*t);}
function inPoly(x,z,pts){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)c=!c;}return c;}
function hexBlocked(x,z,r,half){
 const al=x*ENT.nx+z*ENT.nz,lat=-x*ENT.nz+z*ENT.nx;
 // Doorway and passage back into the backroom.
 if(Math.abs(lat)<DOOR_W/2-r&&al>A-.7)return al>half+.5;
 for(let k=0;k<6;k++){const w=WALLS[k],lim=FACE_WALLS.includes(k)?A-(.28+1.75*FACE_SCALE)-r:A-r;if(x*w.nx+z*w.nz>lim)return true;
  const f=(30+60*k)*deg;if(Math.hypot(x-Math.cos(f)*(R-.35),z-Math.sin(f)*(R-.35))<.64+r)return true;}   // corner pilasters
 // The tape loop closes off the pillar: nobody steps over or through it.
 if(inPoly(x,z,LOOP))return true;for(let i=0;i<LOOP.length;i++)if(segDist(x,z,LOOP[i],LOOP[(i+1)%LOOP.length])<r+.05)return true;
 for(const c of CONSOLES){const p=toConsole(c,x,z);if(p.x>-1.0-r&&p.x<1.0+r&&p.z>-.7-r&&p.z<r)return true;}
 return false;
}
// Called by backrooms.js with room-local, world-aligned coordinates.
function blocked(s,lx,lz,r=.29){const p=toHex(s.bliss.port,lx,lz);return hexBlocked(p.x,p.z,r,s.half);}
// Along the entrance normal: > A is the doorway and the passage.
function along(s,lx,lz){const p=toHex(s.bliss.port,lx,lz);return p.x*ENT.nx+p.z*ENT.nz;}

// ---------- Which rooms become Bliss rooms ----------
const state={discovered:false,rooms:new Map(),made:0,rolled:0,forced:0,discoveredAt:null,visits:0,pick:0,inside:false,entered:0,target:null,locked:false,lastPath:null,straight:0};
let travel=null,roll=trueRandom;
function eligible(s){return s&&s.depth>=MIN_DEPTH&&s.kind<9&&!s.eyeRoom&&!(s.stairs&&s.stairs.length);}
function toSpec(s){
 return{...s,kind:12,name:'bliss',bliss:{port:s.parent},ports:[s.parent],rx:A,rz:A,height:H,half:A+PASSAGE,giant:false,props:[],pool:null,platform:null,
  windowPort:-1,windows:[],stairs:[],stair:null,upEligible:false,wallAI:false,eyeRoom:null,headling:false,snow:0,fog:.028,mossLevel:.3};
}
// key = level:upperSeed:levelRise:path (backrooms.js roomKey).
const parsedKeys=new Map();
function parseKey(key){let hit=parsedKeys.get(key);if(hit)return hit;if(parsedKeys.size>2000)parsedKeys.clear();const parts=String(key).split(':');hit={base:parts.slice(0,3).join(':'),path:parts[3]?parts[3].split('/').map(Number):[]};parsedKeys.set(key,hit);return hit;}
function graphDistance(a,b){if(a.base!==b.base)return Infinity;let c=0;while(c<a.path.length&&c<b.path.length&&a.path[c]===b.path[c])c++;return a.path.length+b.path.length-2*c;}
function currentKey(){if(!travel?.active)return null;const q=travel.snapshot();return q.level+':'+q.upperSeed+':'+q.levelRise+':'+q.path.join('/');}
// v114: the hook only answers for rooms already decided (by steer() below, a save or the debug tools).
// v113 decided while rooms were generated; with two rings of rooms built ahead, the one Bliss room was
// mostly made somewhere the player never went (user: it appeared only through the debug menu).
function hook(key,s){
 if(state.rooms.has(key)&&state.rooms.get(key))return toSpec(s);
 return opened(key,s);
}
// v127: the straight way. LINE_BASE: level 0 (upperSeed and levelRise are 0 there, backrooms.js).
const LINE_BASE='0:0:0';
function straightPath(){return state.straight>0?Array(state.straight).fill(STRAIGHT):null;}
function onLine(path){return state.straight>0&&path.length<state.straight&&path.every(p=>p===STRAIGHT);}
// A room on the way before the Bliss room keeps its door straight on; a window on that wall gives way.
function opened(key,s){
 const k=parseKey(key);if(k.base!==LINE_BASE||!k.path.length||!onLine(k.path)||s.ports.includes(STRAIGHT))return null;
 const w=s.windowPort===STRAIGHT;return{...s,ports:[...s.ports,STRAIGHT].sort(),windowPort:w?-1:s.windowPort,windows:w?[]:s.windows};
}
function aim(path,key){state.rooms.set(key,true);state.target={path:path.slice(),key};state.made=1;state.rolled++;const B=window.NovaBackrooms;B?.forget?.(path);B?.visuals?.forgetRoom?.(path);}
function drop(target){if(!target)return;state.rooms.set(target.key,false);const B=window.NovaBackrooms;B?.forget?.(target.path);B?.visuals?.forgetRoom?.(target.path);if(state.target===target)state.target=null;}
// Drawn once per game (new game, or a save from before v127 that never entered the backrooms).
function planStraight(){
 state.straight=STRAIGHT_RANGE[0]+Math.floor(roll()*(STRAIGHT_RANGE[1]-STRAIGHT_RANGE[0]+1));
 if(!state.discovered&&!state.target){const p=straightPath();aim(p,LINE_BASE+':'+p.join('/'));state.rolled--;}
}
// v114: exactly one Bliss room, in the first visit, never one of the first rooms, and always where the
// player is heading: after PICK rooms walked, a grandchild of the current room (two doorways ahead, not
// built into view yet) becomes the Bliss room. If the player turns into another room before its parent,
// the room returns to normal and a grandchild of the new room is chosen. Once it has been in view (placed
// as a neighbour) it stays.
function steer(t){
 if(!t?.active||state.visits!==1||state.discovered||t.level!==0)return;
 const q=t.snapshot(),here=q.path.join('/');if(here===state.lastPath)return;state.lastPath=here;
 state.entered++;if(!state.pick)state.pick=PICK_RANGE[0]+Math.floor(roll()*(PICK_RANGE[1]-PICK_RANGE[0]+1));
 const B=window.NovaBackrooms;if(!B)return;
 // v127: standing in the Bliss room itself never moves it (it is placed and locked by then; this is the guard)
 if(state.target&&here===state.target.path.join('/'))return;
 const base=q.level+':'+q.upperSeed+':'+q.levelRise+':';
 // v127: whoever is on the straight way gets the Bliss room at its end, also after wandering elsewhere first,
 // as long as neither that room nor the one it would replace is in view (then nothing visible changes).
 const line=straightPath();
 if(line&&onLine(q.path)){const key=base+line.join('/');
  if(state.target?.key===key||B.visuals?.isPlaced?.(line))return;
  if(state.target){if(B.visuals?.isPlaced?.(state.target.path))return;drop(state.target);}
  aim(line,key);state.locked=false;return;}
 if(state.locked)return;
 if(state.entered<state.pick||q.path.length<1)return;
 const target=state.target;
 if(target){const parent=target.path.slice(0,-1);if(q.path.length<=parent.length&&q.path.every((p,i)=>p===parent[i]))return;   // still on the way
  drop(target);}
 const options=[],cur=B.spec(q.path);
 for(const p of cur.ports){if(p===cur.parent)continue;const c=B.neighbour(q.path,p);if(!c)continue;const cs=B.spec(c);if(cs.bliss||cs.eyeRoom||cs.stairs?.length)continue;
  for(const p2 of cs.ports){if(p2===cs.parent)continue;const g=B.neighbour(c,p2);if(!g||g.length<MIN_DEPTH||onLine(g))continue;const gs=B.spec(g);if(!eligible(gs)||B.visuals?.isPlaced?.(g))continue;options.push(g);}}
 if(!options.length)return;
 const g=options[Math.floor(roll()*options.length)];aim(g,base+g.join('/'));
}
function invalidate(){window.NovaBackrooms?.invalidate?.();}

// ---------- Textures and materials (loaded with the world, built while the game prepares) ----------
let THREE=null,photos=null,shared=null,inst=null,mazeScene=null;
const IMAGES={facade:['bliss/concrete-facade.jpg',true],spalled:['bliss/concrete-spalled.jpg',true],fwall:['bliss/f-wall.jpg',true],flake:['bliss/f-green.jpg',true],
 monitor:['bliss/iskra-monitor.jpg',false],sm2103:['bliss/sm2103-panel.jpg',false],e100:['bliss/e100-panel.jpg',false],panel:['bliss/besm6-panel.jpg',false],
 side:['bliss/besm6-side.jpg',false],console:['bliss/besm6-console.jpg',false],lamps:['bliss/besm6-lamps.jpg',false],wood:['bliss/besm6-wood.jpg',false]};
function init(T,{texture,textures={},travel:t,random}={}){
 THREE=T;travel=t||null;roll=typeof random==='function'?random:trueRandom;
 if(!state.straight)planStraight();
 // The station's rust.jpg is the game's rust.webp, the moss photograph is the game's moss.webp
 // and the portrait the wall intelligence's own photograph.
 const tex={};for(const [k,[path,repeat]]of Object.entries(IMAGES))tex[k]=texture(path,!repeat);
 tex.rust=textures.rust||texture('rust.webp');tex.moss=textures.moss||texture('moss.webp');tex.portrait=textures.wallPortrait||texture('wall-ai/portrait.png',true);
 photos=tex;
 window.NovaBackrooms?.setRoomHook?.(hook);
 return api;
}
const imageOf=t=>t&&t.image&&t.image.width?t.image:null;
// Draw a photograph only once it has really loaded (the test harness has no pixels).
function draw(g,img,...a){if(img)try{g.drawImage(img,...a);}catch(e){}}

// Mould: patches of the moss photograph and of flaking green paint, with damp dark rims and thin
// organic threads, placed by noise in room space (mouldOrigin = the room centre on the floor).
const NOISE=`
float mh(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float mn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float mfbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*mn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
vec3 triTex(sampler2D t,vec3 p,vec3 n,float s){vec3 w=abs(n);vec2 uv=w.y>.6?p.xz:(w.x>w.z?p.zy:p.xy);return texture2D(t,uv*s).rgb;}`;
function mouldy(mat,{amount=1,glow=false,ceiling=H}={}){
 mat.onBeforeCompile=sh=>{
  sh.uniforms.mouldMoss={value:shared.moss};sh.uniforms.mouldFlake={value:shared.flake};sh.uniforms.mouldOrigin=shared.origin;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 mouldOrigin;varying vec3 vMW;varying vec3 vMN;')
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvMW=(modelMatrix*vec4(transformed,1.0)).xyz-mouldOrigin;vMN=normalize(mat3(modelMatrix)*objectNormal);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vMW;varying vec3 vMN;uniform sampler2D mouldMoss;uniform sampler2D mouldFlake;float mouldPatch;'+NOISE)
   .replace('#include <map_fragment>',`#include <map_fragment>
 {vec3 p=vMW;float r=length(p.xz);
  float vert=1.-smoothstep(.4,.7,abs(vMN.y));
  float bias=(.10*vert*(1.-smoothstep(0.,1.3,p.y))+.07*smoothstep(${(R*.7).toFixed(2)},${R.toFixed(2)},r)+.05*smoothstep(${(ceiling-.8).toFixed(2)},${ceiling.toFixed(2)},p.y))*${amount.toFixed(2)};
  float m=.8*mfbm(p*vec3(.38,.28,.38))+.25*mfbm(p*1.9+3.3)+bias;
  float pat=smoothstep(.62,.68,m),rim=smoothstep(.54,.62,m)*(1.-pat),flake=smoothstep(.57,.6,m)*(1.-pat)*step(.5,mn(p*.7+9.))*vert;
  float thread=(1.-smoothstep(.0,.014,abs(mfbm(p*1.6+7.1)-.5)))*smoothstep(.5,.6,m)*(1.-pat);
  float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
  vec3 moss=triTex(mouldMoss,p,vMN,.55)*vec3(.40,.47,.33)*(.6+.8*lum);
  vec3 paint=triTex(mouldFlake,p,vMN,.33)*(.5+.6*lum);
  diffuseColor.rgb*=1.-.5*rim;
  diffuseColor.rgb=mix(diffuseColor.rgb,paint,flake*.45);
  diffuseColor.rgb=mix(diffuseColor.rgb,moss*(.6+.5*mn(p*6.)),pat*.85);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.10,.06),thread*.7);
  mouldPatch=max(pat,thread*.7);}`);
  if(glow)sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-.85*mouldPatch;');
 };
 mat.customProgramCacheKey=()=>'bliss-mould-v2-'+amount+'-'+glow+'-'+ceiling;
 return mat;
}
// World-space UVs (room space): vertical faces use their horizontal tangent, horizontal faces x/z.
function worldUV(geo,T){
 const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
  let u,v;if(Math.abs(ny)>.7){u=x;v=z;}else{const l=Math.hypot(nx,nz)||1;u=(-x*nz+z*nx)/l;v=y;}uv[i*2]=u/T;uv[i*2+1]=v/T;}
 g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
}

// ---------- Building the one shared instance ----------
function prepare(scene){
 if(inst||!THREE||!photos)return inst;
 mazeScene=scene;const started=typeof performance!=='undefined'?performance.now():0;
 const img={};for(const k of Object.keys(photos))img[k]=imageOf(photos[k]);
 const photo=(t,repeat)=>{t.anisotropy=Math.max(t.anisotropy||1,4);if(!repeat){t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;}return t;};
 shared={moss:photos.moss,flake:photo(photos.flake,true),origin:{value:new THREE.Vector3()}};
 const group=new THREE.Group();group.name='Bliss-Attractor-Raum';group.visible=false;
 const facade=photo(photos.facade,true),spalled=photo(photos.spalled,true),rustT=photos.rust;
 const phong=(map,color,T,mould)=>{const m=new THREE.MeshPhongMaterial({map,color,specular:0x0c0c0c,shininess:8});m.userData.T=T;return mould?mouldy(m,mould):m;};
 const M={wall:phong(facade,0x9a9a92,3.4,{amount:1}),floor:phong(spalled,0x75736d,2.6,{amount:1.2}),ceil:phong(facade,0x66665f,3.2,{amount:.9}),conc:phong(spalled,0x8d8c86,2.2,{amount:1}),rust:phong(rustT,0x8b8579,1.6)};
 const D={};for(const k of ['monitor','sm2103','e100','panel','side','console','lamps','wood'])D[k]=photo(photos[k],false);
 const ctx={group,M,D,img,dynamic:new Set()};
 buildRoom(ctx);
 buildPillar(ctx);
 buildFaces(ctx,photos.portrait,facade);
 buildConsoles(ctx);
 buildScreen(ctx);
 mergeStatic(ctx);
 // Two lights stay in the maze scene for good (a changing light count would recompile every
 // backroom shader); they are dark while no Bliss room is resident.
 const red=new THREE.PointLight(0x9a1a0a,0,17,1.6),tube=new THREE.PointLight(0xd6dccd,0,17,1.5);red.name='Bliss: Säulenlicht';tube.name='Bliss: Röhrenlicht';
 scene.add(red,tube);scene.add(group);
 inst={group,red,tube,faces:ctx.faces,consoles:ctx.consoles};
 // The dialogue has always been running: by the time the player arrives, the screen and the
 // tape are already full.
 const K=window.BLISS_KORPUS;
 if(K&&K.text&&window.NovaBlissMarkov){dlg.model=window.NovaBlissMarkov.train(K.text);if(dlg.model)dlg.run=dlg.model.dialogue((trueRandom()*2**31)>>>0);}
 dlg.started=true;dlg.state='pause';dlg.pause=.2;fastForward(70);screenDraw(0,true);
 state.prepareMs=typeof performance!=='undefined'?Math.round(performance.now()-started):0;
 return inst;
}
function addMesh(ctx,geo,mat,parent=ctx.group){const m=new THREE.Mesh(mat.userData.T?worldUV(geo,mat.userData.T):geo,mat);parent.add(m);return m;}
function box(ctx,x,y,z,w,h,d,mat,yaw=0){const g=new THREE.BoxGeometry(w,h,d);if(yaw)g.rotateY(yaw);g.translate(x,y,z);return addMesh(ctx,g,mat);}

const ceilingTubes=[];
function buildRoom(ctx){
 const {M}=ctx,DH=doorH();
 const floor=new THREE.CircleGeometry(R,6,Math.PI/6);floor.rotateX(-Math.PI/2);addMesh(ctx,floor,M.floor);
 const ceil=new THREE.CircleGeometry(R,6,Math.PI/6);ceil.rotateX(Math.PI/2);ceil.translate(0,H,0);addMesh(ctx,ceil,M.ceil);
 for(let k=0;k<6;k++){
  const {t,nx,nz}=WALLS[k],yaw=-t-Math.PI/2,ax=-nz,az=nx,cx=nx*(A+.2),cz=nz*(A+.2);
  const piece=(u0,u1,y0,y1)=>box(ctx,cx+ax*(u0+u1)/2,(y0+y1)/2,cz+az*(u0+u1)/2,u1-u0,y1-y0,.4,M.wall,yaw);
  const skirt=(u0,u1)=>box(ctx,nx*(A-.04)+ax*(u0+u1)/2,.12,nz*(A-.04)+az*(u0+u1)/2,u1-u0,.24,.08,M.conc,yaw);
  // The entrance: an opening exactly as wide and high as the backroom passage behind it.
  if(k===ENTRANCE){piece(-R/2-.3,-DOOR_W/2,0,H);piece(DOOR_W/2,R/2+.3,0,H);piece(-DOOR_W/2,DOOR_W/2,DH,H);skirt(-R/2+.45,-DOOR_W/2);skirt(DOOR_W/2,R/2-.45);}
  else{piece(-R/2-.3,R/2+.3,0,H);skirt(-R/2+.45,R/2-.45);}
 }
 // Corner pilasters and ceiling beams from the pillar to the corners.
 for(let k=0;k<6;k++){
  const f=(30+60*k)*deg,c=Math.cos(f),s=Math.sin(f);
  box(ctx,c*(R-.35),H/2,s*(R-.35),.9,H,.9,M.conc,-f);
  const r0=PR+.1,r1=R-.5,mid=(r0+r1)/2;box(ctx,c*mid,H-.3,s*mid,r1-r0,.6,.5,M.conc,-f);
 }
 // Fluorescent tubes on the ceiling, one over each wall; two are dead.
 const tubeOn=new THREE.MeshBasicMaterial({color:0xbfc6b6}),tubeOff=new THREE.MeshBasicMaterial({color:0x262824});
 for(let k=0;k<6;k++){
  const {t,nx,nz}=WALLS[k],dead=k===2||k===5;
  box(ctx,nx*(A-2.2),H-.08,nz*(A-2.2),1.5,.07,.16,dead?tubeOff:tubeOn,-t-Math.PI/2);box(ctx,nx*(A-2.2),H-.03,nz*(A-2.2),1.6,.05,.24,M.rust,-t-Math.PI/2);
 }
}

// ---------- Pillar: dark red glyphs set into the concrete ----------
const pillar={mat:null,halo:null,pulse:0};
const CYR='АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',CYR_OLD='ѢѪѦѮѰѲѴІЄЅ';
function glyphPath(g,gl,x,y,w,h,dotR){
 const X=u=>x+u*w,Y=v=>y+v*h;g.beginPath();
 for(const p of gl){
  if(p.k==='l'){g.moveTo(X(p.a),Y(p.b));g.lineTo(X(p.c),Y(p.d));}
  else if(p.k==='q'){g.moveTo(X(p.a),Y(p.b));g.quadraticCurveTo(X(p.e),Y(p.f),X(p.c),Y(p.d));}
  else if(p.k==='o'){const r=p.r*Math.min(w,h*.75);g.moveTo(X(p.a)+r,Y(p.b));g.arc(X(p.a),Y(p.b),r,0,6.3);}
  else if(p.k==='d'){const r=Math.max(dotR,p.r*Math.min(w,h*.75));g.moveTo(X(p.a)+r,Y(p.b));g.arc(X(p.a),Y(p.b),r,0,6.3);}
 }
}
// One sign: a glyph of the backroom scripts (strokes) or a Cyrillic letter, sometimes mirrored.
function drawSign(g,item,x,y,w,h,width,pass){
 if(item.letter){
  g.save();g.translate(x+w/2,y+h/2);if(item.mirror)g.scale(-1,1);if(item.flip)g.scale(1,-1);
  g.font=`${Math.round(h*1.05)}px "Arial Narrow","Arial",sans-serif`;g.textAlign='center';g.textBaseline='middle';
  if(pass==='rim'){g.lineWidth=width;g.strokeText(item.letter,0,h*.04);}
  g.fillText(item.letter,0,h*.04);
  if(pass==='core'){g.lineWidth=width;g.strokeText(item.letter,0,h*.04);}
  g.restore();
 }else{g.lineWidth=width;glyphPath(g,item.gl,x,y,w,h,width/2);g.stroke();if(pass==='rim')g.fill();}
}
function vnoise(){const h=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s);};
 const n=(x,y,z)=>{const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf),L=(a,b,t)=>a+(b-a)*t;
  return L(L(L(h(xi,yi,zi),h(xi+1,yi,zi),u),L(h(xi,yi+1,zi),h(xi+1,yi+1,zi),u),v),L(L(h(xi,yi,zi+1),h(xi+1,yi,zi+1),u),L(h(xi,yi+1,zi+1),h(xi+1,yi+1,zi+1),u),v),w);};
 return(x,y,z,o=4)=>{let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*n(x*f,y*f,z*f);f*=2.03;a*=.5;}return s;};}
const fbm3=vnoise();
// Hexagonal pillar with rounded, weathered edges (spalling, chipped edges, washed-out foot).
function hexOutline(Rc,rr){
 const pts=[],cR=Rc-rr/Math.sin(Math.PI/3);
 for(let k=0;k<6;k++){
  const f=(30+60*k)*deg,cx=Math.cos(f)*cR,cz=Math.sin(f)*cR;
  for(let i=0;i<=8;i++){const a=f+(-30+60*i/8)*deg;pts.push({x:cx+Math.cos(a)*rr,z:cz+Math.sin(a)*rr,nx:Math.cos(a),nz:Math.sin(a),corner:1});}
  const a0=f+30*deg,f1=(30+60*(k+1))*deg,a1=f1-30*deg,p0={x:cx+Math.cos(a0)*rr,z:cz+Math.sin(a0)*rr},p1={x:Math.cos(f1)*cR+Math.cos(a1)*rr,z:Math.sin(f1)*cR+Math.sin(a1)*rr};
  for(let i=1;i<8;i++){const t=i/8;pts.push({x:p0.x+(p1.x-p0.x)*t,z:p0.z+(p1.z-p0.z)*t,nx:Math.cos(a0),nz:Math.sin(a0),corner:Math.max(0,1-Math.min(t,1-t)*5)});}
 }
 let len=0;pts.forEach((p,i)=>{if(i)len+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);p.s=len;});
 const total=len+Math.hypot(pts[0].x-pts[pts.length-1].x,pts[0].z-pts[pts.length-1].z);return{pts,total};
}
// The weathering depth is the expensive part; the halo shell reuses the column's (same outline).
const weatherCache=new Map();
function pillarGeometry(Rc,rr,y0,h,rows,weather,push=0){
 const {pts,total}=hexOutline(Rc,rr),cols=pts.length,pos=[],uv=[],idx=[],key=[Rc,rr,y0,h,rows].join();
 let depthMap=weatherCache.get(key);const fresh=!depthMap;if(fresh){depthMap=new Float32Array((rows+1)*(cols+1));weatherCache.set(key,depthMap);}
 for(let j=0;j<=rows;j++){const y=y0+h*j/rows;
  for(let i=0;i<=cols;i++){const p=pts[i%cols],s=i===cols?total:p.s,at=j*(cols+1)+i;
   if(fresh){const shallow=.022*fbm3(p.x*1.4,y*1.4,p.z*1.4),spall=Math.max(0,fbm3(p.x*.8+5,y*.8,p.z*.8+2)-.52)*(.3+p.corner*.75);
    const chip=p.corner*Math.max(0,fbm3(p.x*3.1,y*2.2,p.z*3.1)-.6)*.5,foot=.05*(1-Math.min(1,(y-y0)/.7))*fbm3(p.x*3,y,p.z*3)*2;
    depthMap[at]=shallow+spall+chip+foot;}
   const d=depthMap[at]*weather-push;
   pos.push(p.x-p.nx*d,y,p.z-p.nz*d);uv.push(s/total,(y-y0)/h);}}
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;idx.push(a,c,b,b,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 g.userData.perimeter=total;return g;
}
// Rust running down from a few points, cut out of the rust photograph with a soft mask.
function rustStreaks(g,rustImg,W,Hc,r,n){
 const t=document.createElement('canvas'),c=t.getContext('2d');
 for(let i=0;i<n;i++){
  const w=14+r()*46,h=200+r()*900,x=r()*(W-w),y=r()*Hc*.7;t.width=Math.ceil(w);t.height=Math.ceil(h);
  c.globalCompositeOperation='source-over';draw(c,rustImg,r()*600,r()*600,w*1.5,h*.5,0,0,w,h);
  c.globalCompositeOperation='destination-in';const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(0,0,0,.9)');gr.addColorStop(.3,'rgba(0,0,0,.5)');gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.fillRect(0,0,w,h);
  const gx=c.createLinearGradient(0,0,w,0);gx.addColorStop(0,'rgba(0,0,0,0)');gx.addColorStop(.5,'rgba(0,0,0,1)');gx.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gx;c.fillRect(0,0,w,h);
  g.globalAlpha=.32+r()*.3;g.globalCompositeOperation='multiply';draw(g,t,x,y);g.globalCompositeOperation='source-over';g.globalAlpha=1;
 }
}
function buildPillar(ctx){
 const {img,group}=ctx,NOTES=window.NovaBackroomNotes,CW=2048,CH=2048,geo=pillarGeometry(PR,.32,0,H,90,1),P=geo.userData.perimeter,pxX=CW/P,pxY=CH/H;
 const base=document.createElement('canvas');base.width=CW;base.height=CH;const b=base.getContext('2d');
 const glow=document.createElement('canvas');glow.width=CW;glow.height=CH;const e=glow.getContext('2d');
 // Weathered concrete photograph (concrete_wall_007), squares of 3 m, with the spalled concrete
 // photograph multiplied over it at another scale, rust runs and a damp, darker foot.
 b.fillStyle='#77756e';b.fillRect(0,0,CW,CH);
 const tw=3*pxX,th=3*pxY;for(let y=0;y<CH;y+=th)for(let x=0;x<CW+tw;x+=tw)draw(b,img.fwall,x,CH-y-th,tw,th);
 b.globalCompositeOperation='multiply';b.globalAlpha=.5;const t2=2.2*pxX,h2=2.2*pxY;for(let y=-h2*.4;y<CH;y+=h2)for(let x=-t2*.3;x<CW;x+=t2)draw(b,img.spalled,x,y,t2,h2);
 b.globalAlpha=1;b.globalCompositeOperation='source-over';
 const r=rng(0xb1155);rustStreaks(b,img.rust,CW,CH,r,16);
 const foot=b.createLinearGradient(0,CH-1.2*pxY,0,CH);foot.addColorStop(0,'rgba(18,20,14,0)');foot.addColorStop(1,'rgba(18,20,14,.55)');b.fillStyle=foot;b.fillRect(0,CH-1.2*pxY,CW,1.2*pxY);
 b.fillStyle='rgba(14,12,10,.2)';b.fillRect(0,0,CW,CH);
 e.fillStyle='#000';e.fillRect(0,0,CW,CH);b.lineCap=e.lineCap='round';b.lineJoin=e.lineJoin='round';
 // Few, small groups of signs: short rows or columns, scattered over the pillar.
 const used=[];const free=(x0,y0,x1,y1)=>used.every(u=>x1<u[0]||x0>u[2]||y1<u[1]||y0>u[3]);
 for(let gi=0,tries=0;NOTES&&gi<17&&tries<400;tries++){
  const hgt=.15+r()*.1,vertical=r()<.3,n=vertical?2+Math.floor(r()*4):3+Math.floor(r()*6),gh=hgt*pxY,gw=hgt*.74*pxX,gap=hgt*.32*pxX;
  const W=vertical?gw:n*gw+(n-1)*gap,Hh=vertical?n*gh*1.25:gh,x=r()*(CW-W),y=CH-(1+r()*(H-2.2))*pxY-Hh;
  if(!free(x-gw,y-gh,x+W+gw,y+Hh+gh))continue;used.push([x,y,x+W,y+Hh]);gi++;
  const script=NOTES.alphabet(Math.floor(r()*10)),lw=Math.max(3,gh*script.weight*1.4);
  for(let i=0;i<n;i++){
   const sx=vertical?x:x+i*(gw+gap),sy=vertical?y+i*gh*1.25:y;
   const item=r()<.16?{letter:(r()<.2?CYR_OLD:CYR)[Math.floor(r()*(r()<.2?CYR_OLD.length:CYR.length))]||'Ж',mirror:r()<.14,flip:r()<.04}:{gl:script.gl[Math.floor(script.gl.length*Math.pow(r(),2.1))]};
   const dead=r()<.18,level=dead?0:.65+r()*.35;
   b.strokeStyle=b.fillStyle='rgba(8,4,3,.85)';drawSign(b,item,sx,sy,gw,gh,lw+6,'rim');
   b.strokeStyle=b.fillStyle=dead?'#1e0d0a':'#2a0503';drawSign(b,item,sx,sy,gw,gh,lw+1.2,'inlay');
   if(level){const L=Math.round(255*level);e.strokeStyle=e.fillStyle=`rgb(${L},${L},${L})`;drawSign(e,item,sx,sy,gw,gh,lw,'glow');}
  }
 }
 const haloC=document.createElement('canvas');haloC.width=1024;haloC.height=1024;const hc=haloC.getContext('2d');hc.filter='blur(10px)';draw(hc,glow,0,0,1024,1024);hc.filter='blur(4px)';hc.globalCompositeOperation='lighter';draw(hc,glow,0,0,1024,1024);
 const tex=c=>{const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;t.wrapS=THREE.RepeatWrapping;return t;};
 // Deep red that still glows: a saturated dark red, with a soft halo in the same red.
 pillar.mat=mouldy(new THREE.MeshPhongMaterial({map:tex(base),emissiveMap:tex(glow),emissive:0x520000,emissiveIntensity:1.6,specular:0x000000,shininess:2}),{amount:1.1,glow:true});
 const column=new THREE.Mesh(geo,pillar.mat);column.name='Bliss: Säule';group.add(column);ctx.dynamic.add(column);
 pillar.halo=new THREE.MeshBasicMaterial({map:tex(haloC),color:0x400000,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
 const halo=new THREE.Mesh(pillarGeometry(PR,.32,0,H,90,1,.04),pillar.halo);group.add(halo);ctx.dynamic.add(halo);
 // Plinth and capital, same rounded hexagon, broader.
 const conc=mouldy(new THREE.MeshPhongMaterial({map:pillar.mat.map,color:0xb5b1a8,specular:0x000000,shininess:2}),{amount:1.3});
 group.add(new THREE.Mesh(pillarGeometry(PR+.22,.4,0,.28,4,1.4),conc),new THREE.Mesh(pillarGeometry(PR+.32,.45,H-.5,.5,6,1.4),conc));
}

// ---------- The two faces: the game's wall intelligence, on opposite walls ----------
// Shown smooth (no pixelation): linear filtering, smooth normals and shading. Towards a ragged
// outline the relief sinks back into the wall and turns into the wall's own concrete photograph,
// with damp dark seams, moss and fine organic threads. Only dark cables remain; the crawling
// lights are switched off. The mouths stay still.
const FACE_EDGE=`
float faceEdge(vec2 r){float yy=r.y-3.65;
 float ex=2.15+.30*sin(yy*3.1)+.18*sin(yy*7.3+1.)+.08*sin(yy*17.+2.),ey=3.0+.25*sin(r.x*4.3)+.12*sin(r.x*11.);
 return pow(abs(r.x)/ex,2.)+pow((yy-.3)/ey,2.);}`;
function smoothFace(group,wallTex){
 const seen=new Set(),cableDark=new THREE.MeshLambertMaterial({color:0x1a201d});
 group.traverse(o=>{
  if(o.isMesh&&o.material.isMeshBasicMaterial){const hx=o.material.color.getHex();if(hx===0xadc67b)o.visible=false;else if(hx===0x576b43)o.material=cableDark;}
  if(o.isMesh&&o.geometry.attributes.color&&o.material.userData?.portrait){
   const g=o.geometry,p=g.attributes.position,c=g.attributes.color,acc=new Map(),key=i=>p.getX(i).toFixed(3)+','+p.getY(i).toFixed(3);
   for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i)-3.65,f=Math.exp(-((x/1.6)**4)-(y/2.3)**6);c.setXYZ(i,.30+f*.64,.31+f*.62,.30+f*.58);}
   c.needsUpdate=true;g.computeVertexNormals();const n=g.attributes.normal;
   for(let i=0;i<p.count;i++){const k=key(i);let a=acc.get(k);if(!a)acc.set(k,a=new THREE.Vector3());a.x+=n.getX(i);a.y+=n.getY(i);a.z+=n.getZ(i);}
   for(let i=0;i<p.count;i++){const a=acc.get(key(i)).clone().normalize();n.setXYZ(i,a.x,a.y,a.z);}
   n.needsUpdate=true;
  }
  for(const m of [].concat(o.material||[])){if(seen.has(m))continue;seen.add(m);
  if(m.map&&m.map.magFilter===THREE.NearestFilter){m.map.magFilter=THREE.LinearFilter;m.map.minFilter=THREE.LinearMipmapLinearFilter;m.map.anisotropy=4;m.map.needsUpdate=true;}
  if(m.userData.portrait){
   m.onBeforeCompile=sh=>{
    sh.uniforms.faceWall={value:wallTex};sh.uniforms.faceMoss={value:shared.moss};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vRel;'+FACE_EDGE)
     .replace('#include <begin_vertex>','#include <begin_vertex>\nvRel=position.xy;transformed.z*=1.-.94*smoothstep(.45,1.,faceEdge(position.xy));');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRel;uniform sampler2D faceWall;uniform sampler2D faceMoss;float faceBlend;'+FACE_EDGE+NOISE)
     // Crumbling outline: holes and broken bits towards the edge.
     .replace('void main() {','void main() {\n {float fe0=faceEdge(vRel);if(fe0>.8+.2*mfbm(vec3(vRel*3.1,7.))+.05*mn(vec3(vRel*14.,2.)))discard;}')
     .replace('#include <color_fragment>',`#include <color_fragment>
 {float fe=faceEdge(vRel);faceBlend=smoothstep(.5,.93,fe);
  vec3 wall=texture2D(faceWall,vRel*${FACE_SCALE.toFixed(3)}/3.4).rgb*vec3(.36,.35,.33);
  float nn=mfbm(vec3(vRel*1.7,1.3));
  float ring=smoothstep(.42,.75,fe)*(1.-smoothstep(.92,1.,fe));
  float th=(1.-smoothstep(0.,.03,abs(mfbm(vec3(vRel*2.2,4.))-.5)))*smoothstep(.3,.85,fe);
  diffuseColor.rgb=mix(diffuseColor.rgb,wall,faceBlend);
  diffuseColor.rgb*=1.-.6*ring*(.4+nn);
  vec3 moss=texture2D(faceMoss,vRel*.4).rgb*vec3(.40,.47,.33);
  diffuseColor.rgb=mix(diffuseColor.rgb,moss,step(.52,nn+.12*ring)*ring*.85);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.08,.05),th*.75);}`)
     .replace('#include <emissivemap_fragment>',THREE.ShaderChunk.emissivemap_fragment+`
#ifdef USE_MAP
float portraitRed = max(0.0, texelColor.r - max(texelColor.g, texelColor.b) * 1.5)*(1.-faceBlend);
totalEmissiveRadiance += vec3(portraitRed * 0.8, portraitRed * 0.018, portraitRed * 0.008);
#endif
`);};
   m.customProgramCacheKey=()=>'portrait-wall-grown-v3';m.needsUpdate=true;}
 }});
}
function buildFaces(ctx,portrait,wallTex){
 ctx.faces=[];if(!window.NovaWallModel)return;
 for(const k of FACE_WALLS){
  const {nx,nz}=WALLS[k],model=window.NovaWallModel.create(THREE,portrait),g=model.group;
  // Flush with the wall surface; eyes at about 2.4 m.
  g.scale.setScalar(FACE_SCALE);g.rotation.y=Math.atan2(-nx,-nz);g.position.set(nx*(A-.03),.75,nz*(A-.03));g.name='Bliss: KI-Gesicht';
  smoothFace(g,wallTex);
  ctx.group.add(g);ctx.dynamic.add(g);ctx.faces.push(model);
 }
}

// ---------- Two BESM-6 consoles facing each other, an endless punched tape between them ----------
const tape={canvas:null,ctx:null,tex:null,N:2048,COL:4,offset:0,punchA:0,punchB:0,dirty:false};
function buildConsoles(ctx){
 const {D,M,group}=ctx;
 const ph=(map,extra={})=>new THREE.MeshPhongMaterial({map,specular:0x1c1c1c,shininess:16,...extra});
 const side=ph(D.side),panel=ph(D.panel),consoleFront=ph(D.console),wood=ph(D.wood,{shininess:36}),lampsMat=ph(D.lamps);
 const enamel=mouldy(new THREE.MeshPhongMaterial({color:0x2b2d2a,specular:0x333333,shininess:24}),{amount:.4}),dark=new THREE.MeshPhongMaterial({color:0x151615,specular:0x333333,shininess:30});
 const lampOn=new THREE.MeshBasicMaterial({color:0xffc870}),lampRed=new THREE.MeshBasicMaterial({color:0xff4a2a}),lampOff=new THREE.MeshBasicMaterial({color:0x2b2620});
 const fronts=[{map:D.sm2103,aspect:812/1400},{map:D.e100,aspect:520/1200}];
 ctx.consoles=[];
 FACE_WALLS.forEach((k,i)=>{
  const c=CONSOLES[i],g=new THREE.Group();g.position.set(c.x,0,c.z);g.rotation.y=c.yaw;group.add(g);   // local +z faces the other console
  const put=(geo,mat,x,y,z,rx=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m;};
  const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  // Desk, 2 m wide: switch row on the front.
  put(B(2,.78,.62),[side,side,side,side,dark,side],0,.39,-.31);
  put(new THREE.PlaneGeometry(1.25,1.25*308/1024),consoleFront,-.35,.56,.002);
  put(new THREE.PlaneGeometry(.7,.7*308/1024),consoleFront,.62,.56,.002);
  put(B(2.04,.045,.68),wood,0,.8,-.31);
  // Operator console on the left half: the sloping operator panel and the lamp row.
  {const prof=[[-.16,.822],[-.62,.822],[-.62,1.36],[-.50,1.36],[-.50,1.18],[-.16,.87]],WD=1.05,CX=-.45;
   const shape=new THREE.Shape(prof.map(([u,v])=>new THREE.Vector2(u,v)));
   const eg=new THREE.ExtrudeGeometry(shape,{depth:WD,bevelEnabled:false}),ep=eg.attributes.position;
   for(let j=0;j<ep.count;j++){const u=ep.getX(j),v=ep.getY(j),w=ep.getZ(j);ep.setXYZ(j,CX-(w-WD/2),v,u);}   // a rotation: winding stays
   eg.computeVertexNormals();put(eg,side,0,0,0);
   const dz=-.34,dy=.31,L=Math.hypot(dz,dy),nz=dy/L,ny=-dz/L,ang=-Math.atan2(ny,nz);
   put(new THREE.PlaneGeometry(1.0,1.0*252/1024),panel,CX,(.87+1.18)/2+ny*.003,(-.16-.50)/2+nz*.003,ang);
   put(new THREE.PlaneGeometry(1.0,1.0*182/1024),lampsMat,CX,1.27,-.497);}
  // Paper-tape unit on the right half: photographed front panel, tape slot, two rollers.
  const BW=.74,BH=.62,by=.82+BH/2,f=fronts[i];
  put(B(BW,BH,BD),enamel,BX,by,-.3);
  const fh=Math.min(BH-.16,BW*f.aspect),fw=fh/f.aspect>BW-.02?BW-.02:fh/f.aspect;
  put(new THREE.PlaneGeometry(fw,fw*f.aspect),ph(f.map),BX,.82+BH-.02-fw*f.aspect/2,FZ+.002);
  put(B(BW-.1,.05,.02),dark,BX,TAPE_Y,FZ+.006);
  for(const s of [-1,1])roller(put,dark,BX+s*RX,TAPE_Y,RZ,.03);
  const lamps=[];for(let j=0;j<6;j++){const l=put(B(.03,.02,.01),lampOff,BX-.1+j*.04,TAPE_Y+.07,FZ+.007);ctx.dynamic.add(l);lamps.push(l);}
  ctx.consoles.push({group:g,lamps,lampOn,lampRed,lampOff});
 });
 // Guide posts round the pillar: a rusty stand with a vertical roller and two flanges.
 const sceneAdd=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);group.add(m);return m;};
 for(const sx of [-1,1])for(const sz of [-1,1]){
  box(ctx,sx*POST_X,(TAPE_Y+.03)/2,sz*POST_Z,.035,TAPE_Y+.03,.035,M.rust);
  roller(sceneAdd,dark,sx*POST_X,TAPE_Y,sz*POST_Z,.05);
  sceneAdd(new THREE.CylinderGeometry(.16,.2,.05,16),dark,sx*POST_X,.025,sz*POST_Z);
 }
 // The loop wraps round every roller on the outside instead of running through its axis.
 const corners=TAPE_CORNERS,V3=(x,z)=>new THREE.Vector3(x,TAPE_Y,z);
 let area=0;corners.forEach((k,i)=>{const q=corners[(i+1)%corners.length].c;area+=k.c.x*q.z-q.x*k.c.z;});
 const outward=(p,q)=>{const dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz);return area>0?[dz/l,-dx/l]:[-dz/l,dx/l];};
 const path=[],arcs=[];
 corners.forEach((k,i)=>{
  const prev=corners[(i+corners.length-1)%corners.length].c,next=corners[(i+1)%corners.length].c;
  const n0=outward(prev,k.c),n1=outward(k.c,next);let a0=Math.atan2(n0[1],n0[0]),d=Math.atan2(n1[1],n1[0])-a0;
  while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
  const steps=Math.max(2,Math.ceil(Math.abs(d)/(Math.PI/14)));arcs.push({first:path.length,last:path.length+steps});
  for(let s=0;s<=steps;s++){const t=a0+d*s/steps;path.push(V3(k.c.x+Math.cos(t)*k.r,k.c.z+Math.sin(t)*k.r));}
 });
 const cum=[0];for(let i=1;i<=path.length;i++)cum.push(cum[i-1]+path[i-1].distanceTo(path[i%path.length]));
 const total=cum[path.length];
 tape.punchA=Math.round(tape.N*cum[arcs[0].last]/total)+1;            // just after A's exit roller
 tape.punchB=Math.round(tape.N*cum[arcs[3].first]/total)-1;           // just before B's roller (B punches against the direction)
 const c=document.createElement('canvas');c.width=tape.N*tape.COL;c.height=40;tape.canvas=c;tape.ctx=c.getContext('2d');
 tape.ctx.fillStyle='#cfc29a';tape.ctx.fillRect(0,0,c.width,c.height);for(let i=0;i<tape.N;i++)punchColumn(i,0,true);
 tape.tex=new THREE.CanvasTexture(c);tape.tex.wrapS=THREE.RepeatWrapping;tape.tex.encoding=THREE.sRGBEncoding;tape.tex.anisotropy=4;
 const mat=new THREE.MeshLambertMaterial({map:tape.tex,alphaTest:.5,side:THREE.DoubleSide});
 // Ribbon standing upright (the rollers have vertical axes), 2.54 cm wide, one closed strip.
 const W=.0254,pos=[],uv=[],idx=[];
 for(let i=0;i<=path.length;i++){const p=path[i%path.length],u=cum[i]/total;for(const k of [-1,1]){pos.push(p.x,p.y+k*W/2,p.z);uv.push(u,k<0?0:1);}}
 for(let i=0;i<path.length;i++){const n=i*2;idx.push(n,n+1,n+2,n+1,n+3,n+2);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
 const ribbon=new THREE.Mesh(geo,mat);ribbon.name='Bliss: Lochstreifen';group.add(ribbon);ctx.dynamic.add(ribbon);
}
function roller(put,mat,x,y,z,r){
 put(new THREE.CylinderGeometry(r,r,.034,20),mat,x,y,z);
 for(const s of [-1,1])put(new THREE.CylinderGeometry(r*1.5,r*1.5,.005,20),mat,x,y+s*.0195,z);
 put(new THREE.CylinderGeometry(.006,.006,.06,8),mat,x,y,z);
}
// One tape column: 8 data holes and the small feed hole between channels 3 and 4.
function punchColumn(i,byte,blank){
 const g=tape.ctx,x=i*tape.COL,h=tape.canvas.height;
 g.globalCompositeOperation='source-over';g.fillStyle='#cfc29a';g.fillRect(x,0,tape.COL,h);
 g.globalCompositeOperation='destination-out';g.fillStyle='#000';
 const row=k=>4+k*(h-8)/8.6;
 for(let k=0;k<9;k++){const feed=k===3;const bit=k<3?k:k-1;if(!feed&&(blank||!(byte>>bit&1)))continue;
  g.beginPath();g.arc(x+tape.COL/2,row(k)+(feed?.6:0),feed?.9:1.6,0,6.3);g.fill();}
 g.globalCompositeOperation='source-over';
}
// A character of the dialogue: its UTF-8 bytes are punched at the speaking console, and the tape
// moves one column per byte towards the other console (A: forwards, B: backwards round the loop).
const utf8=typeof TextEncoder!=='undefined'?new TextEncoder():null;
function punch(text,speaker){
 if(!tape.tex)return;
 const bytes=utf8?utf8.encode(text):[text.charCodeAt(0)&255],dir=speaker==='A'?1:-1;
 for(const b of bytes){
  tape.offset-=dir;
  const at=dir>0?tape.punchA:tape.punchB,idx=((at+tape.offset)%tape.N+tape.N)%tape.N;
  punchColumn(idx,b,false);
 }
 tape.tex.offset.x=tape.offset/tape.N;tape.dirty=true;
}

// ---------- Screen: an Iskra 226 monitor (photograph), enlarged, on the screen wall ----------
const SCW=1120,SCH=768;
const screen={canvas:null,ctx:null,tex:null,dirty:true,look:null,view:null};
function blob(g,image,x,y,r,alpha,op,sx=0,sy=0){
 if(!image)return;const t=document.createElement('canvas');t.width=t.height=Math.ceil(r*2);const c=t.getContext('2d');
 draw(c,image,sx,sy,r*2,r*2,0,0,r*2,r*2);c.globalCompositeOperation='destination-in';
 const gr=c.createRadialGradient(r,r,0,r,r,r);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(.6,'rgba(0,0,0,.6)');gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.fillRect(0,0,r*2,r*2);
 g.save();g.globalAlpha=alpha;g.globalCompositeOperation=op;draw(g,t,x-r,y-r);g.restore();
}
const GRIME={};
function buildScreen(ctx){
 const {D,M,img,group}=ctx;
 Object.assign(GRIME,{fwall:img.fwall,spalled:img.spalled,rust:img.rust,moss:img.moss});
 const {nx,nz}=WALLS[SCREEN_WALL],g=new THREE.Group();g.position.set(nx*A,0,nz*A);g.rotation.y=Math.atan2(-nx,-nz);group.add(g);
 const PW=2.2,PH=PW*758/1024,Y=2.0,DEPTH=.75;
 const housing=mouldy(new THREE.MeshPhongMaterial({color:0x1d1e1c,specular:0x2a2a2a,shininess:20}),{amount:2.5});
 const put=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;};
 put(new THREE.BoxGeometry(PW,PH,DEPTH),housing,0,Y,DEPTH/2);
 put(new THREE.BoxGeometry(PW*.8,PH*.75,.4),housing,0,Y,.2);
 // The photographed front, weathered: grime, rust blooms, moss at the lower corners, damp lower edge, dust.
 const fc=document.createElement('canvas');fc.width=1024;fc.height=758;const f=fc.getContext('2d'),r=rng(0x15c7a);
 f.fillStyle='#2a2b28';f.fillRect(0,0,1024,758);draw(f,img.monitor,0,0,1024,758);
 f.globalCompositeOperation='multiply';f.globalAlpha=.85;draw(f,img.fwall,0,0,1024,1024);f.globalAlpha=.5;draw(f,img.spalled,-200,-100,1300,1300);f.globalAlpha=1;f.globalCompositeOperation='source-over';
 for(let i=0;i<12;i++)blob(f,img.rust,r()*1024,r()<.5?r()*90:668+r()*90,50+r()*90,.75+r()*.25,'multiply',r()*600,r()*600);
 for(let i=0;i<7;i++)blob(f,img.rust,r()<.5?r()*70:954+r()*70,r()*758,40+r()*70,.7,'multiply',r()*600,r()*600);
 for(const [x,y,rad] of [[40,740,240],[1000,735,190],[300,770,120],[700,775,140],[0,420,110],[1024,160,90]])blob(f,img.moss,x,y,rad,.85,'source-over',r()*500,r()*500);
 const low=f.createLinearGradient(0,600,0,758);low.addColorStop(0,'rgba(10,12,8,0)');low.addColorStop(1,'rgba(10,12,8,.55)');f.fillStyle=low;f.fillRect(0,600,1024,158);
 f.globalCompositeOperation='screen';f.globalAlpha=.09;draw(f,img.spalled,0,0,1024,1024);f.globalAlpha=1;f.globalCompositeOperation='source-over';
 const ft=new THREE.CanvasTexture(fc);ft.encoding=THREE.sRGBEncoding;ft.anisotropy=4;
 put(new THREE.PlaneGeometry(PW,PH),new THREE.MeshPhongMaterial({map:ft,specular:0x1a1a1a,shininess:20}),0,Y,DEPTH+.002);
 // The tube in the photograph: u .078-.942, v .095-.892 from the top.
 const c=document.createElement('canvas');c.width=SCW;c.height=SCH;screen.canvas=c;screen.ctx=c.getContext('2d');
 screen.tex=new THREE.CanvasTexture(c);screen.tex.encoding=THREE.sRGBEncoding;screen.tex.anisotropy=4;
 const TW=PW*.864,TH=PH*.797,sg=new THREE.PlaneGeometry(TW,TH,16,12),sp=sg.attributes.position;
 for(let i=0;i<sp.count;i++){const u=sp.getX(i)/(TW/2),v=sp.getY(i)/(TH/2);sp.setZ(i,.02*(1-u*u*.6)*(1-v*v*.6));}
 sg.computeVertexNormals();
 const tube=put(sg,new THREE.MeshBasicMaterial({map:screen.tex,toneMapped:false}),PW*(.51-.5),Y+PH*(.5-.4935),DEPTH+.006);tube.name='Bliss: Bildschirm';ctx.dynamic.add(tube);
 // Wall bracket and cable duct.
 put(new THREE.BoxGeometry(PW*.9,.08,DEPTH+.1),M.rust,0,Y-PH/2-.04,(DEPTH+.1)/2);
 put(new THREE.BoxGeometry(.4,Y-PH/2-.08,.18),M.rust,0,(Y-PH/2-.08)/2,.09);
 g.updateMatrixWorld(true);
 // In room (group) space: where E looks from and at.
 const toGroup=v=>{const m=new THREE.Matrix4().compose(g.position,g.quaternion,g.scale);return v.applyMatrix4(m);};
 screen.look=toGroup(new THREE.Vector3(0,Y,DEPTH));screen.view=toGroup(new THREE.Vector3(0,1.8,DEPTH+2.25));
}

// Static meshes merged by material: one draw call per material instead of one per box.
function mergeStatic(ctx){
 const {group,dynamic}=ctx,lists=new Map(),remove=[];
 group.updateMatrixWorld(true);
 const keep=o=>{for(let p=o;p&&p!==group;p=p.parent)if(dynamic.has(p))return true;return false;};
 group.traverse(o=>{
  if(!o.isMesh||Array.isArray(o.material)||keep(o))return;
  const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld);
  if(!g.attributes.normal)g.computeVertexNormals();
  if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  if(!lists.has(o.material))lists.set(o.material,[]);lists.get(o.material).push(g);remove.push(o);
 });
 for(const o of remove){o.parent.remove(o);o.geometry.dispose();}
 for(const [mat,list]of lists){
  const g=new THREE.BufferGeometry();
  for(const name of ['position','normal','uv']){const size=name==='uv'?2:3,data=new Float32Array(list.reduce((n,q)=>n+q.attributes[name].count*size,0));let at=0;
   for(const q of list){const a=q.attributes[name];for(let i=0;i<a.count;i++){data[at++]=a.getX(i);data[at++]=a.getY(i);if(size===3)data[at++]=a.getZ(i);}}
   g.setAttribute(name,new THREE.BufferAttribute(data,size));}
  g.computeBoundingSphere();list.forEach(q=>q.dispose());
  const m=new THREE.Mesh(g,mat);m.name='Bliss: Raum';group.add(m);
 }
}

// ---------- Dialogue on the screen ----------
const SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('de',{granularity:'grapheme'}):null;
const graphemes=s=>SEG?Array.from(SEG.segment(s),x=>x.segment):Array.from(s);
const FONT='26px Consolas,"Courier New",monospace',LH=33,MX=46,MY=40,ROWS=Math.floor((SCH-2*MY)/LH),MAXW=SCW-2*MX;
const dlg={model:null,run:null,started:false,state:'idle',out:[],cur:'',queue:[],budget:0,pause:0,speaker:null,turn:null,cursor:0,turns:0};
function wrap(text,ctx){
 const lines=[];
 for(const para of text.split('\n')){
  if(!para.trim()){lines.push('');continue;}
  let line='';
  for(const word of para.split(/\s+/).filter(Boolean)){
   const test=line?line+' '+word:word;
   if(ctx.measureText('   '+test).width<=MAXW){line=test;continue;}
   if(line)lines.push(line);
   if(ctx.measureText('   '+word).width>MAXW){let piece='';for(const g of graphemes(word)){if(ctx.measureText('   '+piece+g).width>MAXW){lines.push(piece);piece='';}piece+=g;}line=piece;}else line=word;
  }
  if(line)lines.push(line);
 }
 return lines;
}
function nextTurn(){
 const t=dlg.run.next();dlg.turn=t;dlg.speaker=t.speaker;dlg.turns++;
 const ctx=screen.ctx;ctx.font=FONT;const lines=wrap(t.text,ctx);
 if(dlg.out.length||dlg.cur)dlg.queue.push('\n','\n');
 lines.forEach((l,i)=>{if(i)dlg.queue.push('\n');dlg.queue.push(...graphemes((i?'   ':t.speaker+'> ')+l));});
 dlg.state='typing';
}
function dialogueTick(dt){
 if(!dlg.started||!dlg.run||!screen.ctx)return;
 if(dlg.state==='pause'){dlg.pause-=dt;if(dlg.pause<=0)nextTurn();return;}
 if(dlg.state!=='typing')return;
 dlg.budget+=dt*(30+Math.random()*16);
 while(dlg.budget>=1&&dlg.queue.length){
  const g=dlg.queue.shift();dlg.budget-=1;screen.dirty=true;
  if(g==='\n'){dlg.out.push(dlg.cur);dlg.cur='';dlg.budget-=2.5;if(dlg.out.length>600)dlg.out.splice(0,200);punch('\n',dlg.speaker);}
  else{dlg.cur+=g;punch(g,dlg.speaker);if(g.trim())pillar.pulse=Math.min(1,pillar.pulse+.02);}
 }
 if(!dlg.queue.length){
  const u=dlg.turn.progress;dlg.state='pause';
  dlg.pause=1.2+Math.random()*1.8+u*u*3.5+(dlg.turn.endOfCycle?6:0);dlg.speaker=null;
 }
}
function fastForward(s){for(let t=0;t<s;t+=.05)dialogueTick(.05);screen.dirty=true;}
const PICTO=/\p{Extended_Pictographic}/u;let overlay=null,lastDraw=-1;
function screenDraw(t,force=false){
 if(!screen.ctx)return;
 const blink=Math.floor(t*2)%2;if(blink!==dlg.cursor){dlg.cursor=blink;screen.dirty=true;}
 if(!force&&(!screen.dirty||t-lastDraw<1/15))return;screen.dirty=false;lastDraw=t;
 const c=screen.ctx,W=SCW,Hh=SCH;
 if(!overlay){
  // Worn tube and dirty glass: unevenly burnt phosphor and smudges (multiplied), dust (screened),
  // scanlines and vignette. The grime comes from the concrete photographs.
  overlay={dark:document.createElement('canvas'),dust:document.createElement('canvas'),lines:document.createElement('canvas')};
  for(const k in overlay){overlay[k].width=W;overlay[k].height=Hh;}
  const d=overlay.dark.getContext('2d');d.fillStyle='#fff';d.fillRect(0,0,W,Hh);
  if(GRIME.fwall){d.globalAlpha=.95;draw(d,GRIME.fwall,-80,-200,W+300,W+300);d.globalAlpha=.6;draw(d,GRIME.spalled,-300,-50,W+500,W+500);d.globalAlpha=1;
   for(const [x,y,rad] of [[0,0,260],[W,0,200],[0,Hh,300],[W,Hh,260],[W*.62,Hh,180]])blob(d,GRIME.fwall,x,y,rad,.9,'multiply',x%400,y%400);}
  const burn=d.createRadialGradient(W*.42,Hh*.46,Hh*.1,W*.5,Hh*.5,W*.62);burn.addColorStop(0,'rgba(255,255,255,0)');burn.addColorStop(1,'rgba(40,40,40,.7)');d.fillStyle=burn;d.fillRect(0,0,W,Hh);
  const u=overlay.dust.getContext('2d');u.fillStyle='#000';u.fillRect(0,0,W,Hh);if(GRIME.spalled){u.globalAlpha=.26;draw(u,GRIME.spalled,0,0,W,W);u.globalAlpha=1;}
  const o=overlay.lines.getContext('2d');o.fillStyle='rgba(0,0,0,.22)';for(let y=0;y<Hh;y+=3)o.fillRect(0,y,W,1);
  const v=o.createRadialGradient(W/2,Hh/2,Hh*.3,W/2,Hh/2,W*.68);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.6)');o.fillStyle=v;o.fillRect(0,0,W,Hh);}
 c.globalCompositeOperation='source-over';c.fillStyle='#040706';c.fillRect(0,0,W,Hh);
 c.font=FONT;c.textBaseline='top';c.fillStyle='#9ee0c0';
 const lines=dlg.out.concat([dlg.cur]),view=lines.slice(-ROWS);
 view.forEach((l,i)=>c.fillText(l,MX,MY+i*LH));
 if(dlg.cursor){const last=view.length-1,x=MX+c.measureText(view[last]).width+2;c.fillRect(x,MY+last*LH+3,14,LH-8);}
 if(view.some(l=>PICTO.test(l))){c.globalCompositeOperation='color';c.fillStyle='#76a997';c.fillRect(0,0,W,Hh);c.globalCompositeOperation='source-over';}
 c.globalCompositeOperation='multiply';draw(c,overlay.dark,0,0);
 c.globalCompositeOperation='screen';draw(c,overlay.dust,0,0);
 c.globalCompositeOperation='source-over';draw(c,overlay.lines,0,0);
 screen.tex.needsUpdate=true;
}

// ---------- Placement, frame update, zoom ----------
let placed=null,time=0,lampT=0,amb=0,zoomed=false,blend=0,tapeClock=0,faceClock=0;
const tmp={a:null,b:null,q:null,cam:null,look:null,view:null};
// p: {x,y,z (maze scene space, room centre on the floor), port (towards the parent), key, current}
function place(p){
 // v114: once the Bliss room has been in view (resident as a neighbour), it stays where it is.
 if(p&&state.target&&p.key===state.target.key)state.locked=true;
 if(!inst)return;
 if(!p){if(placed){inst.group.visible=false;inst.red.intensity=inst.tube.intensity=0;placed=null;zoomed=false;}return;}
 placed={...p};inst.group.visible=true;inst.group.position.set(p.x,p.y,p.z);inst.group.rotation.set(0,yawFor(p.port),0);inst.group.updateMatrixWorld(true);
 inst.red.position.set(p.x,p.y+4.2,p.z);inst.tube.position.set(p.x,p.y+H-.6,p.z);
}
function inRoom(local){return local.al<A-.3;}
// Returns how much the player is inside the Bliss room (0..1, for the ambience of the maze).
function update({camera,dt=0,playing=false,travel:t=travel}={}){
 // v113: count the visits of the computer backrooms (the Bliss room belongs to the first one).
 {const on=!!t?.active;if(on&&!state.inside){state.visits++;state.lastPath=null;}state.inside=on;}
 steer(t);
 if(!inst){return 0;}
 const step=playing?dt:0;time+=step;
 dialogueTick(step);
 const g=inst.group,active=!!(placed&&t?.active&&inst.group.visible);
 let here=false,near=false,local=null;
 if(active&&camera){
  g.updateWorldMatrix(true,false);g.getWorldPosition(shared.origin.value);
  const dx=camera.position.x-shared.origin.value.x,dz=camera.position.z-shared.origin.value.z,h=toHex(placed.port,dx,dz);
  local={x:h.x,z:h.z,al:h.x*ENT.nx+h.z*ENT.nz};near=Math.hypot(dx,dz)<A+PASSAGE+14;
  here=placed.current&&t.current?.bliss&&local.al<A+PASSAGE+.5;
  // Discovered: the player has stepped through the doorway into the hexagon.
  if(placed.current&&inRoom(local)&&!state.discovered&&playing){state.discovered=true;state.discoveredAt=placed.key;}
 }
 if(!here&&zoomed)zoomed=false;
 inst.red.intensity=inst.tube.intensity=0;
 if(active){
  // Pillar: slow breathing, no flicker; a faint swell while the AIs are writing.
  pillar.pulse*=Math.exp(-step*1.2);
  const glowLevel=.86+.1*Math.sin(time*.45)+pillar.pulse*.12;
  pillar.mat.emissiveIntensity=1.6*glowLevel;pillar.halo.opacity=.75*glowLevel;
  inst.red.intensity=1.1*glowLevel;inst.tube.intensity=.95;
  if(near){
   screenDraw(time);
   tapeClock-=dt;if(tape.dirty&&tapeClock<=0){tape.tex.needsUpdate=true;tape.dirty=false;tapeClock=1/15;}
   // The faces only breathe (slowly), the mouth stays still: 12 updates a second are enough.
   faceClock+=step;if(faceClock>=1/12){for(const f of inst.faces)f.update(faceClock,false);faceClock=0;}
   lampT-=step;if(lampT<=0){lampT=.15+Math.random()*.45;
    inst.consoles.forEach((c,i)=>{const on=dlg.state==='typing'&&dlg.speaker===(i?'B':'A');c.lamps.forEach((l,j)=>l.material=on?(Math.random()<.55?(j===0?c.lampRed:c.lampOn):c.lampOff):(j===5?c.lampRed:c.lampOff));});}
  }
 }
 amb+=((here?1:0)-amb)*Math.min(1,(dt||0)*3);if(!active)amb=0;
 // E: close look at the screen (camera glides there and back; no hint on screen).
 blend+=((zoomed?1:0)-blend)*Math.min(1,(dt||0)*5);if(!zoomed&&blend<.002)blend=0;
 if(blend>0&&camera&&active){
  if(!tmp.cam){tmp.cam=new THREE.PerspectiveCamera();tmp.look=new THREE.Vector3();tmp.view=new THREE.Vector3();tmp.q=new THREE.Quaternion();}
  tmp.view.copy(screen.view).applyMatrix4(g.matrixWorld);tmp.look.copy(screen.look).applyMatrix4(g.matrixWorld);
  tmp.cam.position.copy(tmp.view);tmp.cam.lookAt(tmp.look);
  camera.position.lerp(tmp.view,blend);camera.quaternion.slerp(tmp.cam.quaternion,blend);
  camera.fov*=1-.2*blend;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 }
 return amb;
}
// E near the screen and looking at it: zoom in; E again (or Esc): back. Returns true if handled.
function toggleZoom(camera){
 if(zoomed){zoomed=false;return true;}
 if(!inst||!placed?.current||!travel?.current?.bliss||!camera)return false;
 const g=inst.group,look=screen.look.clone().applyMatrix4(g.matrixWorld),dir=new THREE.Vector3();camera.getWorldDirection(dir);
 const dx=look.x-camera.position.x,dz=look.z-camera.position.z,dist=Math.hypot(dx,dz),facing=(dir.x*dx+dir.z*dz)/((dist||1)*(Math.hypot(dir.x,dir.z)||1));
 if(dist<4.8&&facing>.6){zoomed=true;return true;}
 return false;
}
function zoom(on){zoomed=!!on&&!!placed?.current;}

// ---------- New game, save, debug ----------
function reset(){state.discovered=false;state.rooms.clear();state.made=state.rolled=state.forced=0;state.discoveredAt=null;state.visits=0;state.pick=0;state.inside=!!travel?.active;state.entered=0;state.target=null;state.locked=false;state.lastPath=null;state.straight=0;planStraight();zoomed=false;blend=0;invalidate();}
function save(){
 const rooms=[],rolled=[];for(const [k,v]of state.rooms)(v?rooms:rolled).push(k);
 return{discovered:state.discovered,rooms,rolled:rolled.slice(-KEEP_ROLLS),discoveredAt:state.discoveredAt,visits:state.visits,pick:state.pick,count:state.rolled,entered:state.entered,target:state.target,locked:state.locked,straight:state.straight};
}
function load(data){
 state.rooms.clear();state.discovered=!!data?.discovered;state.discoveredAt=data?.discoveredAt||null;
 for(const k of data?.rolled||[])state.rooms.set(String(k),false);
 for(const k of data?.rooms||[])state.rooms.set(String(k),true);
 state.made=[...state.rooms.values()].filter(Boolean).length;state.visits=Math.max(0,+data?.visits||0);state.pick=+data?.pick||0;state.rolled=+data?.count||0;
 state.entered=+data?.entered||0;state.target=data?.target&&Array.isArray(data.target.path)?{path:data.target.path.map(Number),key:String(data.target.key)}:null;state.locked=!!data?.locked;state.lastPath=null;
 // Saves from before v113: a game that already went through the backrooms gets no new Bliss room.
 if(data&&data.visits===undefined&&(data.rolled?.length||data.rooms?.length))state.visits=2;
 // v127: the straight way. A save from before v127 that has been in the backrooms keeps the rooms it saw
 // (no way is forced open there); one that never went in gets its way now.
 state.straight=Math.max(0,Math.floor(+data?.straight||0));if(!state.straight&&!(state.visits>0))planStraight();
 state.inside=!!travel?.active;zoomed=false;blend=0;invalidate();
}
// Debug: make a neighbour of the current room (in the maze) a Bliss room now.
function force(){
 const B=window.NovaBackrooms;if(!travel?.active||!B)return null;
 const path=travel.preview(),s=travel.current,q=travel.snapshot(),base=q.level+':'+q.upperSeed+':'+q.levelRise+':';
 for(const port of s.ports){if(port===s.parent)continue;const next=[...path,port],n=B.spec(next);
  if(n.bliss)return{path:next,port,key:base+next.join('/')};
  if(n.kind<9&&!n.eyeRoom&&!n.stairs.length){const key=base+next.join('/');state.rooms.set(key,true);state.forced++;invalidate();return{path:next,port,key};}}
 return null;
}
// Debug: a Bliss room two rooms from the entrance (level 0) and where to stand in its passage.
function debugRoute(){
 const B=window.NovaBackrooms;if(!B)return null;
 for(const first of [1,0,2]){const s1=B.spec([first]);
  for(const port of s1.ports){if(port===s1.parent)continue;const path=[first,port],key='0:0:0:'+path.join('/'),n=B.spec(path);
   if(!n.bliss&&!(n.kind<9&&!n.eyeRoom&&!n.stairs.length))continue;
   if(!n.bliss&&onLine(path))continue;   // v127: never block the straight way
   if(!n.bliss){state.rooms.set(key,true);state.forced++;invalidate();}
   const p=(port+2)%4,[dx,dz]=DIRS[p],at=A+3.2;
   return{path,key,x:B.origin.x+dx*at,z:B.origin.z+dz*at,yaw:Math.atan2(dx,dz)};}}
 return null;
}
function info(){
 return{entered:state.entered,target:state.target?.key||null,locked:state.locked,straight:state.straight,straightPath:straightPath(),visits:state.visits,pick:state.pick,pickRange:PICK_RANGE,chance:CHANCE,minDepth:MIN_DEPTH,keepApart:KEEP_APART,discovered:state.discovered,discoveredAt:state.discoveredAt,rooms:[...state.rooms].filter(([,v])=>v).map(([k])=>k),
  decided:state.rooms.size,rolled:state.rolled,made:state.made,forced:state.forced,prepared:!!inst,prepareMs:state.prepareMs||0,placed:placed?{key:placed.key,current:!!placed.current}:null,zoomed,
  dialogue:{turns:dlg.turns,speaker:dlg.speaker,state:dlg.state,words:dlg.model?.stats?.words||0}};
}
const api={CHANCE,MIN_DEPTH,PICK_RANGE,KEEP_APART,STRAIGHT,STRAIGHT_RANGE,R,A,H,PASSAGE,DOOR_W,init,prepare,place,update,blocked,along,toSpec,eligible,hook,toHex,fromHex,yawFor,toggleZoom,zoom,reset,save,load,force,debugRoute,state:info,trueRandom,
 get zoomed(){return zoomed||blend>.02;},get prepared(){return!!inst;},get discovered(){return state.discovered;}};
window.NovaBlissRoom=api;
})();
