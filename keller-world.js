/* v108: the cellar under the computer factory (from the Keller test station, keller.js).
   In the rack room a stair opening leads 133 steps down a concrete tunnel and out over a
   free-standing stair into a very large hall with pillars and hanging lamps. In its middle, in
   front of an arc of BESM-6 cabinets, stands a lonely Soviet workplace (Iskra 226 terminal,
   SM-2103 processor panel, Elektronika-60 drives). Its screen shows "Sie das hier unten ________";
   Enter answers with one of the See-the-Below texts (keller-terminal.js).

   The cellar is a sub-world with its own scene (like the biosphere or the night house). Its
   geometry is built in station coordinates inside a group placed at the factory: game x =
   station x - 124, game z = station z + 190, game y = station y + C.floor (factory floor).
   The player keeps game coordinates (x, z, walkY) throughout.

   Seamless stairs: each scene draws the other one through the opening. A tiny trigger object,
   drawn last among the opaque objects, renders the other scene into the same framebuffer
   without clearing it, depth-tested against what is already there and limited by a scissor
   to the opening's screen rectangle. The factory floor has a real hole and the terrain is cut
   out under it, so from the factory the depth buffer is empty exactly where the cellar shows;
   from below, a plug in the opening paints the world's fog colour (its sky) and the world is
   drawn over it. Whichever side the camera is on is the main scene.
   API: NovaKeller.create({THREE,renderer,world,look,factory,canvas,volume}) -> cellar. */
(function(root){
'use strict';
const RISE=.18,RUN=.28,FLIGHT=20,LANDING=1.4,STEPS=133;
const TOP_Z=5,FLOOR=-STEPS*RISE,CEIL=-3,NORTH=-6,WALK=1.0,BODY=1.3,R=.3,EYE=1.68;
const CENTER={x:0,z:-171},PLINTH=4.2,PLINTH_H=.25;
const SEGS=[];{let z=TOP_Z;for(let i=1;i<=STEPS;i++){SEGS.push({z0:z,z1:z-RUN,y:-i*RISE});z-=RUN;if(i%FLIGHT===0&&i<STEPS){SEGS.push({z0:z,z1:z-LANDING,y:-i*RISE,landing:true});z-=LANDING;}}}
const FOOT_Z=SEGS.at(-1).z0;
function stairY(z){if(z>=TOP_Z)return 0;if(z<=FOOT_Z)return FLOOR;for(const s of SEGS)if(z<=s.z0&&z>=s.z1)return s.y;return FLOOR;}
const tunnelTop=y=>Math.min(-.25,y+2.6);

function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);};
function vnoise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
 return (hash(ix,iz)*(1-u)+hash(ix+1,iz)*u)*(1-v)+(hash(ix,iz+1)*(1-u)+hash(ix+1,iz+1)*u)*v;}
const fbm=(x,z)=>.55*vnoise(x,z)+.3*vnoise(x*2.03+7.1,z*2.03+3.4)+.15*vnoise(x*4.1+1.3,z*4.1+9.2);

function create({THREE,renderer,world,look,factory:C,canvas,volume=()=>0}){
 const OX=C.stair.x,OZ=C.stair.z0,OY=C.floor;
 const toLocal=(x,z)=>({x:x-OX,z:z-OZ});
 const rand=rng(19730331),range=(a,b)=>a+(b-a)*rand();
 const scene=new THREE.Scene();scene.name='Keller';
 const FOG_DOWN=new THREE.Color(0x121315),fogColor=new THREE.Color(0x121315);
 scene.fog=new THREE.FogExp2(0x121315,.0035);scene.background=fogColor;
 scene.add(new THREE.HemisphereLight(0x9aa0a8,0x2b2520,.5));
 const rootGroup=new THREE.Group();rootGroup.position.set(OX,OY,OZ);scene.add(rootGroup);
 const stairGroup=new THREE.Group(),hallGroup=new THREE.Group();stairGroup.name='Keller · Treppe';hallGroup.name='Keller · Halle';rootGroup.add(stairGroup,hallGroup);
 const tex=look.tex,mat4=look.mat4,stairParts=new look.Parts(),hallParts=new look.Parts();

 // ---------- Collision (hall) ----------
 const GRID=10,grid=new Map(),gkey=(ix,iz)=>ix+','+iz;
 function addObstacle(o,x0,z0,x1,z1){for(let ix=Math.floor(x0/GRID);ix<=Math.floor(x1/GRID);ix++)for(let iz=Math.floor(z0/GRID);iz<=Math.floor(z1/GRID);iz++){const k=gkey(ix,iz);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o);}}
 function addCircle(x,z,r){addObstacle({c:1,x,z,r},x-r-1,z-r-1,x+r+1,z+r+1);}
 function addSegment(ax,az,bx,bz,r){addObstacle({c:0,ax,az,bx,bz,r},Math.min(ax,bx)-r-1,Math.min(az,bz)-r-1,Math.max(ax,bx)+r+1,Math.max(az,bz)+r+1);}
 function segDist(px,pz,o){const dx=o.bx-o.ax,dz=o.bz-o.az,t=Math.max(0,Math.min(1,((px-o.ax)*dx+(pz-o.az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(px-o.ax-dx*t,pz-o.az-dz*t);}
 // v124: loose rubble is solid but low: it stops the walker and can be jumped onto (as the stones
 // and logs outside, game.js groundObstacles). Each piece: oriented footprint (ca/sa, hu/hv) and top.
 const rubble=[],rubbleCorner=new THREE.Vector3();
 function addRubble(geo,cx,cy,cz,sx,sy,sz,ry,rx,rz){
  const m=mat4(cx,cy,cz,ry,rx,rz);let top=-Infinity;
  for(const a of [-.5,.5])for(const b of [-.5,.5])for(const c of [-.5,.5]){rubbleCorner.set(sx*a,sy*b,sz*c).applyMatrix4(m);top=Math.max(top,rubbleCorner.y);}
  if(top<FLOOR+.06)return;const o={w:1,x:cx,z:cz,ca:Math.cos(ry),sa:Math.sin(ry),hu:sx/2,hv:sz/2,top};rubble.push(o);
  const r=Math.hypot(sx,sz)/2;addObstacle(o,cx-r-1,cz-r-1,cx+r+1,cz+r+1);
 }
 // Highest rubble top under a disc of radius r at a local point, or null.
 function rubbleTop(x,z,r=R*.8){const list=grid.get(gkey(Math.floor(x/GRID),Math.floor(z/GRID)));if(!list)return null;let top=null;
  for(const o of list){if(!o.w)continue;const dx=x-o.x,dz=z-o.z,u=dx*o.ca-dz*o.sa,v=dx*o.sa+dz*o.ca;
   if(Math.abs(u)<o.hu+r&&Math.abs(v)<o.hv+r&&(top===null||o.top>top))top=o.top;}return top;}
 function hitsObstacle(x,z){const list=grid.get(gkey(Math.floor(x/GRID),Math.floor(z/GRID)));if(!list)return false;
  for(const o of list)if(o.w?false:o.c?Math.hypot(x-o.x,z-o.z)<o.r+R:segDist(x,z,o)<o.r+R)return true;return false;}

 // ---------- Hall outline: an organic closed curve; its north side is the straight stair wall ----------
 const OUTLINE=[];
 function pointInPoly(x,z,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,zi]=poly[i],[xj,zj]=poly[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}return inside;}
 {const A=232,B=NORTH-CENTER.z,cx=CENTER.x,cz=CENTER.z,north=Math.PI/2,start=Math.atan2((NORTH-cz)/B,30/A),end=Math.PI-start,n=260;
  OUTLINE.push([-30,NORTH],[30,NORTH]);
  for(let i=1;i<n;i++){const th=start-(i/n)*(2*Math.PI-(end-start)),far=Math.min(1,Math.abs(Math.atan2(Math.sin(th-north),Math.cos(th-north)))/1.1);
   const f=1+far*(.17*Math.sin(3*th+1.2)+.1*Math.sin(5*th+.3)+.06*Math.sin(9*th+2.1)+.035*Math.sin(17*th+.7)+(fbm(th*3,4.2)-.5)*.16);
   OUTLINE.push([cx+Math.cos(th)*A*f,Math.min(NORTH,cz+Math.sin(th)*B*f)]);}}
 // Wall distance through the collision grid (the outline segments are in it once the hall is built).
 function nearWall(x,z,m){for(let ix=Math.floor((x-m)/GRID);ix<=Math.floor((x+m)/GRID);ix++)for(let iz=Math.floor((z-m)/GRID);iz<=Math.floor((z+m)/GRID);iz++)for(const o of grid.get(gkey(ix,iz))||[])if(!o.c&&segDist(x,z,o)<=m)return true;return false;}
 const inHall=(x,z,m=0)=>pointInPoly(x,z,OUTLINE)&&(m<=0||!nearWall(x,z,m));
 const clearZone=(x,z,m=0)=>Math.hypot(x-CENTER.x,z-CENTER.z)<16+m||(Math.abs(x)<5+m&&z>FOOT_Z-7-m)||Math.hypot(x,z-FOOT_Z)<9+m;

 // ---------- Stair and tunnel ----------
 // The factory slab (factory.js) overhangs the walls under the opening by 3 cm, so the
 // station's edge faces at floor level are left out here: no two faces share a plane.
 {const S=stairParts,pieces=[];for(const s of SEGS){if(s===SEGS.at(-1))break;let a=s.z0,b=s.z1;for(const cut of [0,NORTH])if(a>cut&&b<cut){pieces.push({...s,z0:a,z1:cut});a=cut;}pieces.push({...s,z0:a,z1:b});}
  let prevTop=null;
  for(const p of pieces){
   if(p.z1>=NORTH){
    S.box('stair',-WALK,p.y-.6,p.z1,WALK,p.y,p.z0);
    const top=p.z1>=0?0:tunnelTop(p.y);
    for(const s of [-1,1])S.quad('stair',[s*WALK,p.y-.6,p.z0],[s*WALK,p.y-.6,p.z1],[s*WALK,top,p.z1],[s*WALK,top,p.z0]);
    if(p.z1<0)S.quad('stair',[-WALK,top,p.z0],[WALK,top,p.z0],[WALK,top,p.z1],[-WALK,top,p.z1]);
    if(prevTop!==null&&prevTop!==top)S.quad('stair',[-WALK,prevTop,p.z0],[WALK,prevTop,p.z0],[WALK,top,p.z0],[-WALK,top,p.z0]);
    prevTop=top;
   }else{
    S.box('stair',-BODY,FLOOR,p.z1,BODY,p.y,p.z0);
    for(const s of [-1,1])S.box('stair',s>0?WALK:-BODY,p.y,p.z1,s>0?BODY:-WALK,p.y+1.0,p.z0);
   }
  }
  const yMouth=stairY(NORTH+.01),mouthTop=tunnelTop(yMouth),H=hallParts;
  H.box('hall',-30,FLOOR,NORTH,-WALK,CEIL,NORTH+1.2);H.box('hall',WALK,FLOOR,NORTH,30,CEIL,NORTH+1.2);
  H.box('hall',-WALK,FLOOR,NORTH,WALK,yMouth-.6,NORTH+1.2);H.box('hall',-WALK,mouthTop,NORTH,WALK,CEIL,NORTH+1.2);}

 // ---------- The hall ----------
 {const H=hallParts,put=H.put.bind(H);
  // The straight stair wall only counts for the wall distance (its collision is z > NORTH).
  addObstacle({c:0,w:1,ax:-30,az:NORTH,bx:30,bz:NORTH,r:0},-31,NORTH-1,31,NORTH+1);
  for(let i=1;i<OUTLINE.length;i++){const [ax,az]=OUTLINE[i],[bx,bz]=OUTLINE[(i+1)%OUTLINE.length];H.quad('hall',[ax,FLOOR,az],[bx,FLOOR,bz],[bx,CEIL,bz],[ax,CEIL,az]);addSegment(ax,az,bx,bz,.15);}
  let minX=0,maxX=0,minZ=0;for(const [x,z]of OUTLINE){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);}
  for(let x=minX-4;x<maxX+4;x+=24)for(let z=minZ-4;z<NORTH;z+=24){const x1=Math.min(x+24,maxX+4),z1=Math.min(z+24,NORTH);
   H.quad('hall',[x,FLOOR,z1],[x1,FLOOR,z1],[x1,FLOOR,z],[x,FLOOR,z]);H.quad('hall',[x,CEIL,z],[x1,CEIL,z],[x1,CEIL,z1],[x,CEIL,z1]);}
  const HH=CEIL-FLOOR,pillars=[];
  // Pillars: dart throwing with a spacing that changes over the hall, so they gather and thin out.
  for(let t=0;t<9000&&pillars.length<210;t++){const x=range(minX,maxX),z=range(minZ,NORTH),sp=11+28*Math.pow(fbm(x*.012+40,z*.012-8),1.6);
   if(!inHall(x,z,5)||clearZone(x,z))continue;if(pillars.some(p=>Math.hypot(p.x-x,p.z-z)<(p.sp+sp)*.5))continue;pillars.push({x,z,sp});}
  for(const p of pillars){
   const kind=rand(),r=range(.55,1.7)*(p.sp<14?.8:1.15),lean=rand()<.18?range(-.06,.06):0,ry=range(0,6.3),sides=Math.floor(range(7,14));
   if(kind<.42){put('hall',new THREE.CylinderGeometry(r,r*range(1,1.25),HH,sides),mat4(p.x,FLOOR+HH/2,p.z,ry,lean,lean*.5));addCircle(p.x,p.z,r*1.2);}
   else if(kind<.62){const cap=range(2.4,4.6),ch=range(2,3.4);
    put('hall',new THREE.CylinderGeometry(r*.8,r*.8,HH-ch,sides),mat4(p.x,FLOOR+(HH-ch)/2,p.z,ry));
    put('hall',new THREE.CylinderGeometry(cap,r*.8,ch,sides+4),mat4(p.x,CEIL-ch/2,p.z,ry));addCircle(p.x,p.z,r*.85);}
   else if(kind<.8){const n=rand()<.35?Math.floor(range(2,5)):1;
    for(let i=0;i<n;i++){const ox=n>1?range(-2.6,2.6):0,oz=n>1?range(-2.6,2.6):0,s=n>1?range(.35,.7):range(.8,2.2);
     H.boxRot('hall',p.x+ox,FLOOR+HH/2,p.z+oz,s,HH,s*range(.8,1.6),ry+range(-.3,.3),lean);addCircle(p.x+ox,p.z+oz,s*.85);}}
   else if(kind<.9){const stub=range(.8,6),hang=range(3,11);
    put('hall',new THREE.CylinderGeometry(r*range(.7,1),r,stub,sides),mat4(p.x,FLOOR+stub/2,p.z,ry,range(-.08,.08)));addCircle(p.x,p.z,r*1.1);
    put('hall',new THREE.CylinderGeometry(r,r*range(.5,.9),hang,sides),mat4(p.x+range(-.3,.3),CEIL-hang/2,p.z+range(-.3,.3),ry));
    for(let i=0;i<5;i++){const a=[p.x+range(-3,3),FLOOR+.15,p.z+range(-3,3),range(.3,1),range(.15,.4),range(.3,.9),range(0,6),range(-.3,.3),range(-.3,.3)];H.boxRot('hall',...a);addRubble(null,...a);}}
   else{const hang=range(2,9);put('hall',new THREE.CylinderGeometry(r*1.1,r*range(.2,.6),hang,sides),mat4(p.x,CEIL-hang/2,p.z,ry));}
  }
  // Downstand beams under the ceiling.
  for(let w=0;w<30;w++){let x=range(minX,maxX),z=range(minZ,NORTH-6);if(!inHall(x,z,6))continue;let a=range(0,6.3),turn=range(-.08,.08);const d=range(.8,2.2);
   for(let i=0;i<Math.floor(range(6,26));i++){turn+=range(-.03,.03);a+=turn;const nx=x+Math.cos(a)*4,nz=z+Math.sin(a)*4;if(!inHall(nx,nz,2)||(Math.abs(nx)<3&&nz>NORTH-8))break;
    H.boxRot('hall',(x+nx)/2,CEIL-d/2,(z+nz)/2,4.1,d,range(.6,1),-a);x=nx;z=nz;}}
  // Loose rubble.
  for(let i=0;i<420;i++){const x=range(minX,maxX),z=range(minZ,NORTH-2);if(!inHall(x,z,1)||clearZone(x,z,-3))continue;
   const s=range(.15,.9),a=[x,FLOOR+s*.2,z,s*range(.7,1.6),s*range(.3,.7),s,range(0,6.3),range(-.25,.25),range(-.25,.25)];H.boxRot('hall',...a);addRubble(null,...a);}
  put('hall',new THREE.CylinderGeometry(PLINTH,PLINTH+.06,PLINTH_H,40),mat4(CENTER.x,FLOOR+PLINTH_H/2,CENTER.z));}

 // ---------- Materials ----------
 const cel={c:'f-wall',cAmt:.4,sC:2.3,f:'f-floor',f2:'spalled',fS:5.2,sat:.8,lamps:true,floorY:OY+FLOOR};
 const mats={hall:look.concrete(cel),stair:look.concrete({...cel,bias:.12,tint:0xe8e4dc})};
 stairParts.finish(stairGroup,mats,()=>null);hallParts.finish(hallGroup,mats,()=>null);
 const rustShade=new THREE.MeshPhongMaterial({map:tex.rust,side:THREE.DoubleSide});

 // ---------- Hanging lamps: all always lit, as shader lights (no three.js lights) ----------
 const LAMP_U=look.LAMP_U,LAMPS=[],bulbMat=new THREE.MeshBasicMaterial({color:0xffe2a8,fog:false}),cableMat=new THREE.MeshBasicMaterial({color:0x111111});
 function lamp(x,y,z,intensity,dist,cableTop){
  const g=new THREE.Group();g.position.set(x,y,z);
  const cable=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,cableTop-y,4),cableMat);cable.position.y=(cableTop-y)/2;g.add(cable);
  const shade=new THREE.Mesh(new THREE.ConeGeometry(.32,.26,16,1,true),rustShade);shade.position.y=.13;g.add(shade);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),bulbMat));
  LAMPS.push({x,y:y-.15,z,intensity,dist});hallGroup.add(g);return g;
 }
 // The first light is the daylight falling in through the opening (darker at night).
 LAMPS.push({x:0,y:-1.2,z:2.5,intensity:.6,dist:10,day:true});
 {const landing=SEGS.find(s=>s.landing);const g=lamp(0,tunnelTop(landing.y)-.45,(landing.z0+landing.z1)/2,.8,9,tunnelTop(landing.y));hallGroup.remove(g);stairGroup.add(g);}
 lamp(0,CEIL-4,NORTH-16,1.1,34,CEIL);lamp(3.5,FLOOR+9,FOOT_Z-4,1.5,38,CEIL);
 lamp(CENTER.x+1.5,FLOOR+11,CENTER.z+3,2.3,42,CEIL);
 for(const [x,z]of [[-70,-95],[85,-240]]){let px=x,pz=z;for(let i=0;i<40&&(hitsObstacle(px,pz)||!inHall(px,pz,4));i++){px+=range(-6,6);pz+=range(-6,6);}lamp(px,FLOOR+range(8,12),pz,1.5,40,CEIL);}
 function syncLamps(){LAMPS.slice(0,8).forEach((L,i)=>{LAMP_U.lampP.value[i].set(L.x+OX,L.y+OY,L.z+OZ,L.intensity*(L.day?.25+.75*look.DAY.value:1));LAMP_U.lampR.value[i]=L.dist;});}
 syncLamps();

 // ---------- The computer: a 1970s Soviet workplace in front of the BESM-6 cabinets ----------
 const computer={group:null,screen:null,ctx:null,tex:null,view:new THREE.Vector3(),look:new THREE.Vector3()};
 {const g=new THREE.Group();g.position.set(CENTER.x,FLOOR+PLINTH_H,CENTER.z);hallGroup.add(g);
  const ph=(map,sh=18)=>look.photo(map,{lamps:true,shininess:sh});
  const side=ph(tex.side),rack=ph(tex.rack),panel=ph(tex.panel),wood=ph(tex.wood,40);
  const enamel=(hex,sh=14)=>look.concrete({tint:hex,plain:1,rust:.12,damp:0,shininess:sh,lamps:true});
  const grey=enamel(0x6f7468),steel=enamel(0x5f6b62),black=new THREE.MeshPhongMaterial({color:0x0c0d0c,shininess:40}),housing=enamel(0x1f201e,24);
  const add=(geo,mat,x,y,z,rx=0,ry=0,parent=g)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,0);parent.add(m);return m;};
  const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  for(const a of [-.9,-.45,0,.45,.9]){
   const r=2.7,x=Math.sin(a)*r,z=-Math.cos(a)*r-.2;
   const c=add(B(1.25,2.05,.72),[side,side,side,side,rack,side],x,1.025+.36,z,0,-a);
   const p=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.33),panel);p.position.set(0,-.83,.43);p.rotation.x=-.5;c.add(p);
   add(B(1.25,.36,.86),side,x,.18,z,0,-a);addCircle(CENTER.x+x,CENTER.z+z,.75);
  }
  const DY=.74;
  add(B(1.7,.04,.8),wood,0,DY-.02,0);
  add(B(.42,DY-.06,.74),steel,-.62,(DY-.06)/2+.02,0);add(B(.03,DY-.06,.74),steel,.82,(DY-.06)/2+.02,0);
  add(B(1.2,.08,.03),steel,.2,DY-.1,-.36);
  for(let i=0;i<3;i++){add(B(.4,.19,.02),grey,-.62,.12+i*.21,.37);add(B(.1,.018,.02),black,-.62,.17+i*.21,.385);}
  // Iskra 226 (photographs from the computer history museum in Tartu): the screen is laid over
  // the photographed tube; processor unit and drive cabinet are turned towards the terminal.
  const T=new THREE.Group();T.position.set(-.08,DY,.04);g.add(T);
  const IW=.66,BASE=.065,MW=.89,MH=MW*640/1400,LIFT=.13,MZ=-.16;
  add(B(IW,BASE,.66),housing,0,BASE/2,0,0,0,T);
  add(new THREE.PlaneGeometry(IW,IW*480/1400),ph(tex['iskra-keys']),0,BASE+.003,.2,-Math.PI/2+.06,0,T);
  add(B(MW*.62,LIFT,.34),housing,0,BASE+LIFT/2,MZ,0,0,T);
  add(B(MW,MH,.46),housing,0,BASE+LIFT+MH/2,MZ,0,0,T);
  add(B(MW*.86,MH*.8,.16),housing,0,BASE+LIFT+MH*.45,MZ-.3,0,0,T);
  add(new THREE.PlaneGeometry(MW,MH),ph(tex['iskra-front']),0,BASE+LIFT+MH/2,MZ+.2305,0,0,T);
  const cv=document.createElement('canvas');cv.width=1024;cv.height=768;
  const ctx=cv.getContext('2d'),t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter; // sharp: no mipmaps
  const SW=MW*.494,SH=MH*.73,sg=new THREE.PlaneGeometry(SW,SH,20,16),sp=sg.attributes.position;
  for(let i=0;i<sp.count;i++){const u=sp.getX(i)/(SW/2),v=sp.getY(i)/(SH/2);sp.setZ(i,.01*(1-u*u*.6)*(1-v*v*.6));}
  sg.computeVertexNormals();
  const screenMat=new THREE.MeshBasicMaterial({map:t,fog:false,toneMapped:false});screenMat.userData.novaNoPattern=true;
  const screen=add(sg,screenMat,(.315-.5)*MW,BASE+LIFT+MH/2,MZ+.232,0,0,T);
  const P=new THREE.Group();P.position.set(.6,DY,-.06);P.rotation.y=-.5;g.add(P);
  add(B(.48,.28,.5),housing,0,.14,0,0,0,P);
  add(new THREE.PlaneGeometry(.48,.48*812/1400),ph(tex['sm2103-panel']),0,.14,.2505,0,0,P);
  const D=new THREE.Group();D.position.set(1.25,0,.12);D.rotation.y=-.65;g.add(D);
  add(B(.6,.95,.62),housing,0,.475,0,0,0,D);
  add(new THREE.PlaneGeometry(.5,.5),ph(tex['e60-drives']),0,.66,.3105,0,0,D);
  addCircle(CENTER.x-.2,CENTER.z,1.0);addCircle(CENTER.x+.5,CENTER.z,.65);addCircle(CENTER.x+1.25,CENTER.z+.12,.5);addCircle(CENTER.x-.65,CENTER.z,.6);
  Object.assign(computer,{group:g,screen,canvas:cv,ctx,tex:t});
  scene.updateMatrixWorld(true);screen.getWorldPosition(computer.look);computer.view.copy(computer.look).add(new THREE.Vector3(0,.01,.32));}

 // ---------- Composite of the two worlds through the opening ----------
 // The opening at floor level (y 0), local coordinates; walls at |x| = 1, from z 0 to 5.
 const HOLE=[[-WALK,0],[WALK,0],[WALK,TOP_Z],[-WALK,TOP_Z]];
 const plugMat=new THREE.MeshBasicMaterial({color:0x9ca9a5,fog:false,depthWrite:false,side:THREE.DoubleSide});plugMat.userData.novaNoPattern=true;
 const plug=new THREE.Mesh(new THREE.PlaneGeometry(WALK*2,TOP_Z),plugMat);plug.rotation.x=-Math.PI/2;plug.position.set(0,0,TOP_Z/2);plug.renderOrder=-2;stairGroup.add(plug);
 const corner=new THREE.Vector3(),fbSize=new THREE.Vector2(),scissor=new THREE.Vector4();
 // Screen rectangle of the opening in framebuffer pixels, or null when it is out of view.
 function openingRect(cam,w,h){
  let x0=1,y0=1,x1=-1,y1=-1,behind=0;
  for(const [x,z]of HOLE){corner.set(x+OX,OY,z+OZ).applyMatrix4(cam.matrixWorldInverse);if(corner.z>-cam.near){behind++;continue;}
   corner.applyMatrix4(cam.projectionMatrix);x0=Math.min(x0,corner.x);x1=Math.max(x1,corner.x);y0=Math.min(y0,corner.y);y1=Math.max(y1,corner.y);}
  if(behind===HOLE.length)return null;if(behind)return [0,0,w,h]; // partly behind the eye: the whole screen
  x0=Math.max(-1,x0);y0=Math.max(-1,y0);x1=Math.min(1,x1);y1=Math.min(1,y1);if(x1<=x0||y1<=y0)return null;
  const px0=Math.max(0,Math.floor((x0*.5+.5)*w)-2),py0=Math.max(0,Math.floor((y0*.5+.5)*h)-2);
  return [px0,py0,Math.min(w,Math.ceil((x1*.5+.5)*w)+2)-px0,Math.min(h,Math.ceil((y1*.5+.5)*h)+2)-py0];
 }
 let nesting=false,composites=0;
 function composite(r,other,cam){
  const target=r.getRenderTarget(),w=target?target.width:r.getDrawingBufferSize(fbSize).x,h=target?target.height:fbSize.y;
  const rect=openingRect(cam,w,h);if(!rect)return;
  nesting=true;const bg=other.background,autoClear=r.autoClear,autoReset=r.info.autoReset;
  other.background=null;r.autoClear=false;r.info.autoReset=false;
  try{if(r.state?.scissor){r.state.scissor(scissor.set(...rect));r.state.setScissorTest(true);}r.render(other,cam);composites++;}
  finally{other.background=bg;r.autoClear=autoClear;r.info.autoReset=autoReset;r.setRenderTarget(target);nesting=false;}
 }
 function trigger(draw){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
  const m=new THREE.ShaderMaterial({vertexShader:'void main(){gl_Position=vec4(2.,2.,2.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}',depthTest:false,depthWrite:false,colorWrite:false});
  const t=new THREE.Mesh(g,m);t.frustumCulled=false;t.renderOrder=1e6;t.name='Keller · Durchblick';t.onBeforeRender=draw;return t;
 }
 // From the factory: the cellar through the hole (only near it, camera above the floor).
 const worldTrigger=trigger((r,s,cam)=>{
  if(nesting||s!==world)return;const l=toLocal(cam.position.x,cam.position.z),ly=cam.position.y-OY,d=Math.hypot(l.x,l.z-TOP_Z/2);
  if(ly<=0||d>45)return;
  syncFog(cam);hallGroup.visible=d<14&&Math.abs(l.x)<4;plug.visible=false;
  try{composite(r,scene,cam);}finally{hallGroup.visible=true;plug.visible=true;}
 });
 world.add(worldTrigger);
 // From below: the factory through the opening (tunnel and the hall near the stair).
 const cellarTrigger=trigger((r,s,cam)=>{
  if(nesting||s!==scene)return;const l=toLocal(cam.position.x,cam.position.z);
  // Farther away the opening is a small bright patch: the plug (the world's fog colour) is enough.
  if(cam.position.y-OY>0||Math.abs(l.x)>6||Math.hypot(l.x,l.z-TOP_Z/2,cam.position.y-OY)>24)return;
  composite(r,world,cam);
 });
 scene.add(cellarTrigger);

 // ---------- Terminal ----------
 const TERM=root.NovaKellerTerminal,DOT=root.NovaDotFont,PROMPT=TERM.PROMPT,SCR={W:1024,H:768,MX:44,MY:40};
 const K=root.KELLER_KORPUS,corpusTexts=K?.files?K.files.map(f=>f.text):K?.text?[K.text]:[];
 let model=null;
 const term={sys:null,lines:[],queue:[],cur:'',state:'prompt',scroll:0,wait:0,carry:0,elapsed:0,prev:null,dirty:true,
  cols:Math.floor((SCR.W-SCR.MX*2)/DOT.CELL_W),rows:Math.floor((SCR.H-SCR.MY*2)/DOT.CELL_H),blink:0,clickT:0};
 function newTerminal(shown=[]){
  const sys=corpusTexts.length?TERM.create(corpusTexts,{model,shown}):null;if(sys)model=sys.model;
  Object.assign(term,{sys,lines:[],queue:[],cur:'',state:'prompt',scroll:0,wait:0,carry:0,elapsed:0,prev:null,dirty:true});
 }
 newTerminal();
 function wrapLine(s,cols){const out=[];s=s.replace(/\t/g,'    ');
  while(s.length>cols){let k=s.lastIndexOf(' ',cols);if(k<cols*.4)k=cols;out.push(s.slice(0,k).replace(/\s+$/,''));s=s.slice(k).replace(/^ /,'');}
  out.push(s);return out;}
 function submit(){
  if(!term.sys||term.state!=='prompt')return false;
  term.scroll=0;term.lines.push({t:PROMPT,dim:false});
  const a=term.sys.next(term.cols);
  for(const l of a.lines)for(const w of wrapLine(l.t,term.cols))term.queue.push({t:w,dim:l.dim});
  term.queue.push({t:'',dim:false});
  Object.assign(term,{state:'typing',elapsed:0,cur:'',wait:.45,carry:0,prev:null,dirty:true});return true;
 }
 function finishText(){
  if(term.state!=='typing')return false;
  if(term.scroll)term.scroll+=term.queue.length;term.lines.push(...term.queue);term.queue=[];term.cur='';term.state='prompt';term.dirty=true;
  if(term.lines.length>700)term.lines.splice(0,term.lines.length-400);return true;
 }
 function termTick(dt){
  term.blink+=dt;if(Math.floor(term.blink*2.2)!==Math.floor((term.blink-dt)*2.2))term.dirty=true;
  if(term.state!=='typing')return;
  if(term.wait>0){term.wait-=dt;return;}
  // Long texts speed up the longer they run; lines that repeat the previous one fly past.
  term.elapsed+=dt;const accel=Math.min(500,1+Math.pow(term.elapsed/5,2));
  term.carry+=dt*(40+Math.random()*14)*accel;term.clickT-=dt;
  while(term.carry>=1&&term.queue.length){
   const L=term.queue[0],cost=L.t&&L.t===term.prev?.15:1;
   if(term.cur.length<L.t.length){const ch=L.t[term.cur.length];term.cur+=ch;term.carry-=cost;term.dirty=true;
    if(term.clickT<=0&&ch!==' '){typeClick();term.clickT=1/32;}
    if(accel<2.5&&cost===1){if(/[.!?]/.test(ch)){term.wait=.25+Math.random()*.35;term.carry=0;break;}if(ch===','){term.wait=.07;term.carry=0;break;}}}
   if(term.cur.length>=L.t.length){
    term.lines.push({t:term.cur,dim:L.dim});if(term.scroll)term.scroll++;term.prev=L.t;term.cur='';term.queue.shift();term.dirty=true;
    if(term.lines.length>700)term.lines.splice(0,term.lines.length-400);
    if(!term.queue.length){term.state='prompt';break;}
   }
  }
 }
 // The screen as a real tube: grey-green phosphor with grain, text as beam strokes that bloom,
 // a faint raster, darker corners and a soft reflection of the cellar lamp on the glass.
 const BRIGHT='#9cff86',DIM='#43a046';let phos=null,grain=null,glass=null,lastDraw=0;
 function screenLayers(W,H){
  phos=document.createElement('canvas');phos.width=W;phos.height=H;
  grain=document.createElement('canvas');grain.width=grain.height=256;const g=grain.getContext('2d'),d=g.createImageData(256,256);
  for(let i=0;i<d.data.length;i+=4){const v=12+Math.random()*10;d.data[i]=v*.85;d.data[i+1]=v*1.15;d.data[i+2]=v*.9;d.data[i+3]=255;}g.putImageData(d,0,0);
  glass=document.createElement('canvas');glass.width=W;glass.height=H;const q=glass.getContext('2d');
  let r=q.createRadialGradient(W*.24,H*.12,10,W*.24,H*.12,W*.42);r.addColorStop(0,'rgba(255,236,200,.10)');r.addColorStop(1,'rgba(255,236,200,0)');q.fillStyle=r;q.fillRect(0,0,W,H);
  r=q.createLinearGradient(0,0,W,H);r.addColorStop(0,'rgba(200,210,205,.05)');r.addColorStop(.45,'rgba(200,210,205,0)');q.fillStyle=r;q.fillRect(0,0,W,H);
  r=q.createRadialGradient(W/2,H/2,H*.55,W/2,H/2,H*.95);r.addColorStop(0,'rgba(0,0,0,0)');r.addColorStop(1,'rgba(0,0,0,.45)');q.fillStyle=r;q.fillRect(0,0,W,H);
 }
 function visibleLines(){
  const all=[...term.lines];
  if(term.state==='typing')all.push({t:term.cur,dim:term.queue[0]?.dim,cursor:true});else all.push({t:PROMPT,cursor:true});
  term.scroll=Math.max(0,Math.min(term.scroll,all.length-term.rows));
  const end=all.length-term.scroll;return all.slice(Math.max(0,end-term.rows),end);
 }
 function termDraw(force=false){
  const now=performance.now();if(!force&&(!term.dirty||now-lastDraw<30))return;term.dirty=false;lastDraw=now;
  const c=computer.ctx,{W,H,MX,MY}=SCR;if(!c)return;if(!phos)screenLayers(W,H);
  const p=phos.getContext('2d');p.clearRect(0,0,W,H);
  const cursor=Math.floor(term.blink*2.2)%2===0;
  const lines=term.sys?visibleLines():[{t:'KEIN KORPUS GELADEN.'}];
  lines.forEach((l,i)=>{const y=MY+i*DOT.CELL_H;DOT.draw(p,l.t,MX,y,l.dim?DIM:BRIGHT);
   if(l.cursor&&cursor&&!term.scroll){const col=Math.min(term.cols-1,[...l.t].length);DOT.draw(p,'█',MX+col*DOT.CELL_W,y,BRIGHT);}});
  if(term.scroll)DOT.draw(p,'↓ '+term.scroll,W-MX-DOT.CELL_W*(3+String(term.scroll).length),H-MY-DOT.CELL_H*.2,DIM);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;c.filter='none';
  c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,W,H);
  c.globalCompositeOperation='lighter';
  c.filter='blur(6px)';c.globalAlpha=.4;c.drawImage(phos,0,0);
  c.filter='blur(1.5px)';c.globalAlpha=.3;c.drawImage(phos,0,0);
  c.filter='none';c.globalAlpha=1;c.drawImage(phos,0,0);
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  c.fillStyle='rgba(0,0,0,.10)';for(let y=0;y<H;y+=3)c.fillRect(0,y,W,1);
  c.drawImage(glass,0,0);
  computer.tex.needsUpdate=true;
 }

 // ---------- Sound: typing ticks and the terminal's hum, quieter with distance ----------
 let audio=null;
 function startAudio(){if(audio)return;try{const ac=new (root.AudioContext||root.webkitAudioContext)(),out=ac.createGain();out.gain.value=0;out.connect(ac.destination);
  const hum=ac.createOscillator();hum.type='sawtooth';hum.frequency.value=50;const hf=ac.createBiquadFilter();hf.type='lowpass';hf.frequency.value=180;const hg=ac.createGain();hg.gain.value=.05;hum.connect(hf).connect(hg).connect(out);hum.start();
  const buf=ac.createBuffer(1,ac.sampleRate*.03,ac.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(ac.sampleRate*.004));
  audio={ac,out,buf};}catch(e){audio=null;}}
 function typeClick(){if(!audio||audio.out.gain.value<.01)return;const s=audio.ac.createBufferSource();s.buffer=audio.buf;s.playbackRate.value=.8+Math.random()*.5;const g=audio.ac.createGain();g.gain.value=.5;s.connect(g).connect(audio.out);s.start();}

 // ---------- Walking (game speeds: 3.7, running 7.5) ----------
 let active=false,seated=false,nearComputer=false,camY=null,blend=0,savedLook=null;
 // Walkable height at a local point (y: current local foot height), 'exit' at the top.
 function floorAt(x,z,y){
  const ax=Math.abs(x);
  if(y>-1.5){if(ax<WALK-R&&z>=0&&z<=TOP_Z)return stairY(z);if(ax<WALK-R&&z>TOP_Z)return 'exit';return null;}
  if(ax<WALK-R&&z<=TOP_Z&&z>=FOOT_Z)return stairY(z);
  if(z>NORTH-R)return null;
  if(ax<BODY+R&&z>FOOT_Z)return null;
  if(!pointInPoly(x,z,OUTLINE)||hitsObstacle(x,z))return null;
  return Math.hypot(x-CENTER.x,z-CENTER.z)<PLINTH?FLOOR+PLINTH_H:FLOOR;
 }
 let exited=false;
 // v124: feet = walkY plus the jump height. Rubble lower than 3 cm is floor; a piece the feet are
 // at most 20 cm under is stood on; a higher one blocks, unless the walker already stands in it.
 let feetNow=0,airborne=false,onRubble=false;
 function tryMove(p,nx,nz){const l=toLocal(nx,nz),y=p.walkY-OY;let h=floorAt(l.x,l.z,y);
  if(h==='exit'){p.x=nx;p.z=nz;p.walkY=OY;exited=true;return true;}
  if(h===null)return false;
  const floor=h;
  if(y<-1.5){const t=rubbleTop(l.x,l.z);if(t!==null&&t>h+.03){
   if(feetNow-OY>=t-.2)h=t;else{const c=toLocal(p.x,p.z),here=rubbleTop(c.x,c.z);if(!(here!==null&&here>y+.2))return false;}}}
  if(Math.abs(h-y)>(h!==floor||onRubble?.8:.55))return false;
  if(airborne&&camY!==null)camY+=h+OY-p.walkY;
  onRubble=h!==floor;p.x=nx;p.z=nz;p.walkY=h+OY;return true;}
 function move(p,dt,{forward=0,right=0,run=false,factor=1,feet=p.walkY,jumping=false}={}){
  if(!active||seated)return 0;feetNow=feet;airborne=jumping;
  const n=Math.max(1,Math.hypot(forward,right));if(!forward&&!right)return 0;
  const speed=(run?7.5:3.7)*factor*dt,dx=(-Math.sin(p.yaw)*forward+Math.cos(p.yaw)*right)*speed/n,dz=(-Math.cos(p.yaw)*forward-Math.sin(p.yaw)*right)*speed/n;
  const bx=p.x,bz=p.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1));exited=false;
  for(let i=0;i<steps&&!exited;i++){tryMove(p,p.x+dx/steps,p.z);if(!exited)tryMove(p,p.x,p.z+dz/steps);}
  if(exited){active=false;setHint('');}
  return Math.hypot(p.x-bx,p.z-bz);
 }
 // Wrap the landmark height/collision so the world walker steps onto the first treads, and
 // nobody (player, animals, figures) walks into the opening beside the stair lane.
 const L=root.NovaLandmarks;
 if(L){const height=L.walkHeight,blocked=L.blocked;
  L.walkHeight=(x,z)=>{const l=toLocal(x,z);if(Math.abs(l.x)<WALK&&l.z>=0&&l.z<=TOP_Z)return OY+stairY(l.z);return height(x,z);};
  L.blocked=(x,z,r=.3)=>{const l=toLocal(x,z);if(Math.abs(l.x)<BODY+r&&l.z>-.3&&l.z<TOP_Z&&Math.abs(l.x)>=WALK-R)return true;return blocked(x,z,r);};}
 function enterFromWorld(p){
  if(active)return false;const l=toLocal(p.x,p.z);
  if(!(Math.abs(l.x)<WALK-R&&l.z>0&&l.z<TOP_Z-.01&&Math.abs(p.walkY-OY)<.7))return false;
  active=true;seated=false;p.walkY=OY+stairY(l.z);return true;
 }
 function place(p,x,z,y,yaw=p.yaw,pitch=0){
  Object.assign(p,{x,z,walkY:y,yaw,pitch});active=true;onRubble=false;seated=false;blend=0;camY=y+EYE;nearComputer=false;setHint('');
 }
 const PLACES={
  computer:{x:CENTER.x,z:CENTER.z+2.4,yaw:0,label:'Vor dem Computer'},
  hall:{x:0,z:NORTH-3,yaw:0,label:'Treppe, Austritt in die Halle'},
  foot:{x:0,z:FOOT_Z-2,yaw:0,label:'Treppenfuß'},
  stair:{x:0,z:3.6,yaw:0,label:'Treppe oben'}};
 function enterAt(p,name='computer'){
  const q=PLACES[name]||PLACES.computer,y=q.z>FOOT_Z?stairY(q.z):Math.hypot(q.x-CENTER.x,q.z-CENTER.z)<PLINTH?FLOOR+PLINTH_H:FLOOR;
  place(p,q.x+OX,q.z+OZ,y+OY,q.yaw,-.05);
 }
 // Standing place in the factory beside the stair top (save list, debug jump).
 const TOP={x:OX,z:OZ+TOP_Z+1.6,walkY:OY,yaw:0,pitch:0};

 // ---------- At the computer ----------
 let hintEl=null,hintText='';
 const TERM_HINT='';// v109: no control hints in the game (controls live in the menu)
 function setHint(t){if(t===hintText)return;hintText=t;hintEl??=document.getElementById('documentHint');if(!hintEl)return;hintEl.textContent=t;hintEl.hidden=!t;}
 function sit(p){
  if(!active||seated)return false;seated=true;savedLook={yaw:p.yaw,pitch:p.pitch};startAudio();audio?.ac.resume?.();
  try{document.exitPointerLock?.();}catch(e){}setHint(TERM_HINT);term.dirty=true;return true;
 }
 function stand(p,relock=true){
  if(!seated)return false;seated=false;if(savedLook&&p){p.yaw=savedLook.yaw;p.pitch=savedLook.pitch;}savedLook=null;nearComputer=false;setHint('');
  if(relock)try{const r=canvas?.requestPointerLock?.();r?.catch?.(()=>{});}catch(e){}return true;
 }
 function scrollBy(n){term.scroll=Math.max(0,term.scroll+n);term.dirty=true;}
 // Keys while in the cellar; returns true when the key is used here (the game then ignores it).
 function key(e,p){
  if(!active)return false;const code=e.code;
  if(code==='KeyE'){e.preventDefault?.();if(!e.repeat){if(seated)stand(p);else if(nearComputer)sit(p);}return true;}
  if(code==='KeyG'||code==='KeyP'||code==='KeyN'||code==='KeyT')return true; // no world targets or spectator cameras down here
  if(!seated)return false;
  e.preventDefault?.();
  if(code==='Enter'||code==='NumpadEnter'){if(!e.repeat){if(term.state==='typing')finishText();else submit();}return true;}
  if(code==='Space'){finishText();return true;}
  const page=term.rows-2;
  if(code==='PageUp'){scrollBy(page);return true;}if(code==='PageDown'){scrollBy(-page);return true;}
  if(code==='ArrowUp'){scrollBy(1);return true;}if(code==='ArrowDown'){scrollBy(-1);return true;}
  if(code==='Home'){scrollBy(1e9);return true;}if(code==='End'){term.scroll=0;term.dirty=true;return true;}
  if(code==='Escape'){stand(p,false);return true;}
  return ['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','KeyQ','ShiftLeft','ShiftRight'].includes(code);
 }
 addEventListener('wheel',e=>{if(!active||!seated)return;scrollBy(e.deltaY<0?3:-3);},{passive:true});

 // ---------- Frame ----------
 const walkPos=new THREE.Vector3(),walkQuat=new THREE.Quaternion(),viewQuat=new THREE.Quaternion(),tmpCam=new THREE.PerspectiveCamera(),euler=new THREE.Euler(0,0,0,'YXZ');
 tmpCam.position.copy(computer.view);tmpCam.lookAt(computer.look);viewQuat.copy(tmpCam.quaternion);
 // v124: lift = jump height; the 2.4 cm step bob of the forest on level floor (stride = metres
 // walked this frame), fading in and out as in the night house.
 let bobGain=0;
 function positionCamera(cam,p,dt,fov,{lift=0,stride=0}={}){
  const eye=p.walkY+EYE;if(camY===null||!(dt>0)||Math.abs(eye-camY)>1.5)camY=eye;else camY+=(eye-camY)*Math.min(1,dt*12);
  const stepping=stride>.0005&&!seated&&Math.abs(eye-camY)<.02;bobGain=dt>0?bobGain+((stepping?1:0)-bobGain)*(1-Math.exp(-dt*12)):stepping?1:0;
  walkPos.set(p.x,camY+lift+Math.sin(p.bob||0)*.024*bobGain,p.z);walkQuat.setFromEuler(euler.set(p.pitch,p.yaw,0,'YXZ'));
  blend+=((seated?1:0)-blend)*Math.min(1,(dt||0)*5);if(!seated&&blend<.001)blend=0;
  if(blend>0){cam.position.lerpVectors(walkPos,computer.view,blend);cam.quaternion.copy(walkQuat).slerp(viewQuat,blend);}
  else{cam.position.copy(walkPos);cam.quaternion.copy(walkQuat);}
  // At the screen the narrower view of the station; otherwise the game's field of view.
  const f=fov*(1-blend)+Math.min(fov,70)*blend;if(Math.abs(cam.fov-f)>.001){cam.fov=f;cam.updateProjectionMatrix();}
  cam.updateMatrixWorld();
 }
 const worldFog=world.fog;
 // Fog: the world's own near the opening, the cellar's (almost clear, same by day and night) below.
 function syncFog(cam){
  const up=Math.max(0,Math.min(1,(cam.position.y-OY+5)/5));
  fogColor.copy(FOG_DOWN).lerp(worldFog.color,up);scene.fog.color.copy(fogColor);scene.fog.density=.0035+(worldFog.density-.0035)*up;
  plugMat.color.copy(worldFog.color);syncLamps();
 }
 function update(dt,{player:p,camera:cam,playing=true,day=1}){
  look.setDay(day);syncFog(cam);
  if(active&&!seated){const l=toLocal(p.x,p.z),dx=computer.look.x-p.x,dz=computer.look.z-p.z,dist=Math.hypot(dx,dz),facing=(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/(dist||1);
   const near=p.walkY-OY<-20&&dist<3.4&&facing>.55&&l.z<-100;if(near!==nearComputer){nearComputer=near;setHint('');}/* v125: no "Computer" label */}
  if(playing)termTick(dt);if(active||blend>0)termDraw();
  if(audio){const d=cam.position.distanceTo(computer.look),v=active&&playing?volume():0;audio.out.gain.value=v*Math.min(1,1.6/Math.max(1,d*d*.08));}
 }
 function area(p){
  const l=toLocal(p.x,p.z),y=p.walkY-OY;
  if(y>-1.5||l.z>NORTH)return 'TREPPE · '+y.toFixed(1)+' m';if(l.z>FOOT_Z)return 'KELLER · TREPPE · '+y.toFixed(1)+' m';return 'KELLER · '+y.toFixed(1)+' m';
 }
 // Main scene for the current camera: the cellar once the eye is below the factory floor.
 const mainScene=cam=>active&&cam.position.y<OY?scene:world;
 function abandon(p){if(seated)stand(p,false);active=false;nearComputer=false;blend=0;setHint('');}
 function reset(p){abandon(p);newTerminal();}

 // ---------- Save part ----------
 function save(p){return{version:1,inside:active,x:+p.x.toFixed(3),z:+p.z.toFixed(3),y:+p.walkY.toFixed(3),yaw:+p.yaw.toFixed(4),pitch:+p.pitch.toFixed(4),shown:term.sys?term.sys.shown:[]};}
 function load(data,p){
  abandon(p);newTerminal(Array.isArray(data?.shown)?data.shown:[]);
  if(data?.inside&&[data.x,data.z,data.y].every(Number.isFinite)){
   const l=toLocal(data.x,data.z),y=data.y-OY,h=floorAt(l.x,l.z,y);
   if(h!==null&&h!=='exit'&&Math.abs(h-y)<.6)place(p,data.x,data.z,h+OY,Number.isFinite(data.yaw)?data.yaw:0,Number.isFinite(data.pitch)?data.pitch:0);
   else enterAt(p,'computer');
  }
  return active;
 }
 const location=()=>active?{...TOP,label:'KELLER'}:null;

 // ---------- Shader warm-up: compile the cellar programs during loading ----------
 function warmup(queue,cam,patch){
  patch?.(scene);
  const eye=cam.clone();eye.position.set(computer.view.x,computer.view.y+.3,computer.view.z+3);eye.rotation.set(-.1,0,0,'YXZ');eye.updateMatrixWorld(true);
  queue.visit(scene,eye);
  queue.draw(()=>{termDraw(true);renderer.initTexture?.(computer.tex);});
 }
 return{look,world,scene,rootGroup,stairGroup,hallGroup,computer,term,floorAt,stairY,move,enterFromWorld,enterAt,place,positionCamera,update,area,mainScene,key,sit,stand,submit,finishText,abandon,reset,save,load,location,warmup,
  PLACES,TOP,OUTLINE,SEGS,FOOT_Z,FLOOR,toLocal,rubble,rubbleTop,origin:{x:OX,y:OY,z:OZ},
  // v124 (debug): free hall floor at a game point (its height) or null; place the walker there.
  standAt(x,z){const l=toLocal(x,z),h=floorAt(l.x,l.z,FLOOR);if(typeof h!=='number'||rubbleTop(l.x,l.z,R+.2)!==null)return null;return h+OY;},
  placeAt(p,x,z,y,yaw,pitch){place(p,x,z,y,yaw,pitch);},
  get active(){return active;},get seated(){return seated;},get nearComputer(){return nearComputer;},
  get state(){return{active,seated,nearComputer,composites,remaining:term.sys?.remaining??0,total:term.sys?.total??0,shown:term.sys?term.sys.shown.length:0,terminal:term.state,lines:term.lines.length};}};
}
root.NovaKeller={create};
})(window);
