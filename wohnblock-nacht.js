// v127: the housing block lit at night (user: "das Wohnhaus sollte in der Nacht stärker beleuchtet sein und die
// Beleuchtung sollte relativ weit gut sichtbar sein"). Until v126 the block stood dark in the night fog; only its
// four entrance doors showed the lit night flats behind them (house-portals, drawn within 65 m).
//  - About two thirds of the 48 flats have their light on: both windows of a lit flat glow, mostly warm bulb light,
//    now and then a cold kitchen tube, some behind curtains or net curtains.
//    The panes lie just inside the wall, so the real frames, mullions and sills of settlements.js facade() stand
//    dark in front of them.
//  - The stairwell windows (back on every floor, front on the two upper ones) glow a dim greenish white; a bare
//    bulb burns under each of the four entrance porches and throws a pool of light onto the apron.
//  - Every light has a soft halo in the night mist: one fog-free Points cloud per facade, additive, growing with
//    distance (on screen about 40 px from 50 m on: seen from 300-500 m the block is a band of warm light through the trees). Trees, hills and the
//    block itself cover it (depth test); a facade's halos are shown only from its own side, because beyond 120-240 m
//    the block itself is not drawn (settlements.js update) and could not cover the far side's.
//  - Above the roof a faint warm glow in the night mist (five wide Points); with the larger halos the block
//    shows from the bog, the ruin, the radio tower and the farm (180-450 m) as a band of light between the trunks.
// No THREE lights: a light that comes and goes makes every lit material compile again (night-lantern.js v120).
// The few programs of this group (panes, halos, pools) are compiled behind the night's loading bar (game.js
// nightSteps shows the group for it).
(() => {
'use strict';
function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};

// ---------- Window pictures (canvas, grey-warm; the instance colour gives the light's colour) ----------
// kinds: 0 bare room under a ceiling lamp, 1 curtains half drawn, 2 net curtain, 3 lamp in a corner.
function windowPicture(kind){
 const W=256,Hh=104,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d'),r=rng(0x57494E00+kind*977);
 // the lit room: brightest under the lamp, darker towards the floor and the reveals
 const lx=kind===3?W*.2:W*(.42+r()*.16),ly=kind===3?Hh*.72:Hh*.18;
 let gr=g.createRadialGradient(lx,ly,4,lx,ly,W*.75);
 gr.addColorStop(0,'#fff6e2');gr.addColorStop(.35,kind===3?'#b08a5c':'#e8d2a8');gr.addColorStop(1,kind===3?'#4a3a28':'#9c8460');
 g.fillStyle=gr;g.fillRect(0,0,W,Hh);
 // the back wall, a cupboard, the door frame: faint darker shapes
 g.fillStyle='rgba(40,30,20,.18)';g.fillRect(W*(.08+r()*.5),Hh*.38,W*(.12+r()*.1),Hh*.62);
 g.fillStyle='rgba(40,30,20,.12)';g.fillRect(W*(.62+r()*.2),Hh*.2,W*.05,Hh*.8);
 if(kind===1){// two curtains, light shining through the folds
  for(const side of [0,1]){const w=W*(.2+r()*.12),x0=side?W-w:0;
   for(let x=0;x<w;x++){const f=.5+.5*Math.sin((x/w)*Math.PI*7+side*2+r()*.3),a=.55+.25*f;g.fillStyle=`rgba(${120+60*f|0},${70+30*f|0},${40+16*f|0},${a})`;g.fillRect(x0+x,0,1,Hh);}}
 }
 if(kind===2){// net curtain: a fine light lattice with a border of flowers
  g.fillStyle='rgba(255,250,235,.16)';g.fillRect(0,0,W,Hh);
  g.strokeStyle='rgba(255,248,230,.22)';g.lineWidth=1;
  for(let x=0;x<W;x+=5){g.beginPath();g.moveTo(x,0);g.lineTo(x,Hh);g.stroke();}
  for(let y=0;y<Hh;y+=5){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  for(let x=8;x<W;x+=22){g.fillStyle='rgba(255,250,240,.28)';g.beginPath();g.arc(x,Hh-10,5,0,6.283);g.fill();g.beginPath();g.arc(x+11,Hh-18,3,0,6.283);g.fill();}
 }
 // the reveal shades the edges of the opening
 const v=g.createLinearGradient(0,0,0,Hh);v.addColorStop(0,'rgba(0,0,0,.28)');v.addColorStop(.12,'rgba(0,0,0,0)');v.addColorStop(.9,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.22)');g.fillStyle=v;g.fillRect(0,0,W,Hh);
 const h=g.createLinearGradient(0,0,W,0);h.addColorStop(0,'rgba(0,0,0,.25)');h.addColorStop(.06,'rgba(0,0,0,0)');h.addColorStop(.94,'rgba(0,0,0,0)');h.addColorStop(1,'rgba(0,0,0,.25)');g.fillStyle=h;g.fillRect(0,0,W,Hh);
 return c;
}
function glowPicture(stops,size=64){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d'),h=size/2,r=g.createRadialGradient(h,h,0,h,h,h);for(const [o,col]of stops)r.addColorStop(o,col);g.fillStyle=r;g.fillRect(0,0,size,size);return c;}

function create(THREE,scene,{S,ground}){
 const H=S.housing,LEVEL=S.LEVEL||3.2,group=new THREE.Group();group.name='Wohnblock: Licht in der Nacht';group.visible=false;scene.add(group);
 const tex=img=>{const t=new THREE.CanvasTexture(img);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t;};
 // the game's night-fog hook (interference.js applyNightFog) is kept off these: they are lights, not lit surfaces
 const mark=m=>{m.userData.novaNightFog=true;m.userData.novaNoPattern=true;return m;};
 const r=rng(0x4C494348);
 // ---------- which windows burn ----------
 const panes=[],halos={front:[],back:[]},pools=[],bulbs=[];
 const WARM=[[1,.80,.52],[1,.74,.46],[1,.86,.62],[.98,.70,.42]],COLD=[.80,.94,.92],STAIR=[.70,.82,.70];
 S.cores.forEach((core,ci)=>{const cx=core.x-H.x;
  for(let level=0;level<3;level++){const y=H.y+level*LEVEL;
   for(const side of [-1,1])for(const end of [-1,1]){
    if(r()>.66)continue;   // this flat is dark
    const cold=r()<.12,col=cold?COLD:WARM[Math.floor(r()*WARM.length)],k=.78+r()*.3;
    for(let i=0;i<2;i++){const wx=cx+(side<0?-14:3)+(i+.5)*5.5;
     const kind=cold?0:[0,0,1,1,2,2,3][Math.floor(r()*7)];
     panes.push({x:H.x+wx,y:y+1.725,z:H.z+end*9.9,w:3.64,h:1.48,end,kind,color:col.map(v=>v*k)});
     (end<0?halos.front:halos.back).push({x:H.x+wx,y:y+1.75,z:H.z+end*10.9,color:col.map(v=>v*k*(kind===3?.7:1))});
     if(level===0)pools.push({x:H.x+wx,z:H.z+end*12.2,s:4.2,color:col.map(v=>v*k*.32)});}
   }
   // the stairwell: back windows on every floor, front ones above the porch
   for(const end of [-1,1]){if(end<0&&level===0)continue;
    panes.push({x:core.x,y:y+1.725,z:H.z+end*9.9,w:4.14,h:1.48,end,kind:0,color:STAIR.map(v=>v*(.55+r()*.15))});
    (end<0?halos.front:halos.back).push({x:core.x,y:y+1.75,z:H.z+end*10.9,color:STAIR.map(v=>v*.5)});}
  }
  // the bare bulb under the porch roof (settlements.js: roof at y 2.82, z -11.1) and its pool on the apron
  bulbs.push({x:core.x,y:H.y+2.52,z:H.z-11.25});
  halos.front.push({x:core.x,y:H.y+2.5,z:H.z-11.6,color:[1.25,1.02,.72]});
  pools.push({x:core.x,z:H.z-13.4,s:7.5,color:[.62,.5,.33]});
 });
 // ---------- panes: one instanced plane per picture kind, just inside the wall behind the frames ----------
 const pics=[0,1,2,3].map(k=>tex(windowPicture(k)));
 const paneMats=[],dummy=new THREE.Object3D(),plane=new THREE.PlaneGeometry(1,1);
 for(let kind=0;kind<4;kind++){const list=panes.filter(p=>p.kind===kind);if(!list.length)continue;
  const m=mark(new THREE.MeshBasicMaterial({map:pics[kind],fog:false,toneMapped:false}));paneMats.push(m);
  const im=new THREE.InstancedMesh(plane,m,list.length);im.name='Wohnblock: Fenster '+kind;
  list.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.end>0?0:Math.PI,0);dummy.scale.set(p.w,p.h,1);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);im.setColorAt(i,new THREE.Color(...p.color));});
  im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.frustumCulled=false;group.add(im);}
 // ---------- pools of light on the ground (additive, a little above it) ----------
 const poolTex=tex(glowPicture([[0,'rgba(255,236,200,.9)'],[.35,'rgba(255,226,180,.38)'],[.7,'rgba(255,220,170,.08)'],[1,'rgba(255,220,170,0)']]));
 const poolMat=mark(new THREE.MeshBasicMaterial({map:poolTex,fog:false,toneMapped:false,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));
 const poolMesh=new THREE.InstancedMesh(plane,poolMat,pools.length);poolMesh.name='Wohnblock: Lichtflecken';
 pools.forEach((p,i)=>{const gy=ground?ground(p.x,p.z):H.y;dummy.position.set(p.x,gy+.05,p.z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(p.s,p.s*.8,1);dummy.updateMatrix();poolMesh.setMatrixAt(i,dummy.matrix);poolMesh.setColorAt(i,new THREE.Color(...p.color));});
 poolMesh.instanceMatrix.needsUpdate=true;if(poolMesh.instanceColor)poolMesh.instanceColor.needsUpdate=true;poolMesh.frustumCulled=false;poolMesh.renderOrder=1;group.add(poolMesh);
 // ---------- halos and bulbs: Points, fog-free, additive ----------
 const haloTex=tex(glowPicture([[0,'rgba(255,240,210,1)'],[.2,'rgba(255,230,190,.68)'],[.5,'rgba(255,215,165,.16)'],[1,'rgba(255,210,160,0)']]));
 const bulbTex=tex(glowPicture([[0,'rgba(255,255,245,1)'],[.25,'rgba(255,244,214,.85)'],[.6,'rgba(255,230,190,.15)'],[1,'rgba(255,230,190,0)']],32));
 function cloud(list,map,size,name){const g=new THREE.BufferGeometry(),P=[],C=[];for(const h of list){P.push(h.x,h.y,h.z);C.push(...(h.color||[1,.9,.75]));}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  const m=mark(new THREE.PointsMaterial({map,size,sizeAttenuation:true,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));
  const p=new THREE.Points(g,m);p.name=name;p.frustumCulled=false;p.renderOrder=2;group.add(p);return p;}
 // PointsMaterial size with sizeAttenuation is world size times about 1.5 for this camera (67 degree view)
 const front=cloud(halos.front,haloTex,6,'Wohnblock: Lichtschein vorn'),back=cloud(halos.back,haloTex,6,'Wohnblock: Lichtschein hinten'),bulb=cloud(bulbs,bulbTex,.7,'Wohnblock: Glühbirnen');
 // the glow of the lit block in the night mist: five wide, faint clouds of light above the roof. From the
 // forest the windows themselves are mostly hidden by the canopy beyond 100 m (checked in the game: from
 // 150-300 m only single dots between the trunks); this glow rises above the tree tops and shows where the
 // block stands from far away. Hills still cover it (depth test).
 const hazeTex=tex(glowPicture([[0,'rgba(255,226,182,.6)'],[.3,'rgba(255,216,166,.28)'],[.65,'rgba(255,206,152,.07)'],[1,'rgba(255,200,150,0)']]));
 const haze=[];for(let i=0;i<5;i++)haze.push({x:H.x-H.width/2+H.width*(i+.5)/5,y:H.y+3*LEVEL+9,z:H.z,color:[.62,.47,.3]});
 const glow=cloud(haze,hazeTex,60,'Wohnblock: Lichtglocke');
 const state={on:false,panes:panes.length,halos:halos.front.length+halos.back.length,pools:pools.length,bulbs:bulbs.length,distance:Infinity,haloSize:0,haloOpacity:0,glowSize:0,glowOpacity:0};
 // distance from the eye to the block's footprint (112 x 20 m)
 function footDistance(x,z){const dx=Math.max(0,Math.abs(x-H.x)-H.width/2),dz=Math.max(0,Math.abs(z-H.z)-H.depth/2);return Math.hypot(dx,dz);}
 function update(camera,night,show){
  const on=!!night&&!!show;state.on=on;group.visible=on;if(!on||!camera)return;
  const p=camera.position,d=footDistance(p.x,p.z);state.distance=d;
  // halos: about 4 m across up close; from 50 m on they grow with the distance, so on screen they keep about
  // 40 pixels (a 704 px high picture) and still show between the trunks and leaves from 300 m or more
  // (first try, 4 m growing by 1/150 per metre: some 20 px at 300 m, the block only a row of faint dots);
  // fainter right at the block so the facade is not washed out, a little fainter at the far end of the view
  const across=Math.max(4,.08*d),opacity=(.22+.63*smooth(8,70,d))*(1-.4*smooth(700,1250,d));
  for(const c of [front,back]){c.material.size=across*1.5;c.material.opacity=opacity;}
  bulb.material.size=Math.max(.7,.02*d)*1.5;bulb.material.opacity=1-.5*smooth(600,1250,d);
  // the glow above the roof: some 100 px wide on screen from far, faded out near the block
  glow.material.size=(36+.07*d)*1.5;glow.material.opacity=.55*smooth(40,170,d)*(1-.45*smooth(800,1300,d));glow.visible=glow.material.opacity>.004;
  state.haloSize=across;state.haloOpacity=opacity;state.glowSize=glow.material.size/1.5;state.glowOpacity=glow.material.opacity;
  // a facade's halos only from its own side (a little past the gable ends both are seen)
  const pastEnd=Math.abs(p.x-H.x)>H.width/2+4;
  front.visible=pastEnd||p.z<H.z-H.depth/2+.5;back.visible=pastEnd||p.z>H.z+H.depth/2-.5;
  const far=1-.18*smooth(150,900,d);for(const m of paneMats)m.color.setScalar(far);
 }
 // for the night's loading bar: everything shown once so its programs compile
 function showAll(){group.visible=true;front.visible=back.visible=glow.visible=true;}
 return{group,update,showAll,get state(){return{...state};}};
}
window.NovaWohnblockNacht={create};
})();
