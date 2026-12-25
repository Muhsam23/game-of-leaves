// Night-only residents, using the approved entity studies and shared navigation.
// v118: besides the nest between the trees by the eastern pond there are now irregular nets of the same
// kind hung low between trees across the straight way from the factory to the lantern at the bridge
// (route.from -> route.to), in three bands with gaps, so that whoever walks towards the light is likely to
// walk into one.
// v120: instead of the three bands, four nets hang right on the straight way from the factory to the lantern
// (at 30, 46, 62 and 78 % of it), each between two trees on either side of the line, and they hang low: the
// lowest heads a hand above the grass, the highest about 3.4 m up, so there is no walking under them. Who comes
// within NEAR metres of one is hunted by it (unfold, drop, hunt as before).
// Nets further than VIEW metres from the camera are not drawn or posed.
(() => {
'use strict';
const VIEW=62,NETS_AT=[.30,.46,.62,.78],NEAR=6.5,HANG=2.5;
function create({THREE,scene,population,ground,blocked,textures,settlements,landmarks,route=null}){
 const T=window.NovaTerrain,V=THREE.Vector3,pond=T.ponds[1];
 const safe=(x,z)=>!blocked(x,z)&&[[.48,0],[-.48,0],[0,.48],[0,-.48]].every(([dx,dz])=>!blocked(x+dx,z+dz));
 const trees=population.trees.filter(t=>t.h>10&&t.x>pond.x+pond.rx+16&&t.x<T.riverB(t.z)-23&&Math.abs(t.z-pond.z)<65);
 let pair=null,best=Infinity;
 for(let i=0;i<trees.length;i++)for(let j=i+1;j<trees.length;j++){
  const a=trees[i],b=trees[j],span=Math.hypot(a.x-b.x,a.z-b.z),x=(a.x+b.x)/2,z=(a.z+b.z)/2;
  if(span<7.4||span>10||!safe(x,z)||Math.abs(a.y-b.y)>1.8)continue;
  const score=Math.abs(span-8.2)*8+Math.hypot(x-(pond.x+T.riverB(pond.z))/2,z-pond.z);
  if(score<best){best=score;pair={a,b,x,z,span};}
 }
 if(!pair)throw Error('No suitable pair of existing trees between the eastern pond and river.');
 const home=new V(pair.x,Math.max(pair.a.y,pair.b.y)+5.8,pair.z),yaw=Math.atan2(-(pair.b.z-pair.a.z),pair.b.x-pair.a.x);
 const axis=new V(pair.b.x-pair.a.x,0,pair.b.z-pair.a.z).normalize();
 const anchors=window.NovaNetwork.ANCHORS.map((a,i)=>{
  const tree=i<3?pair.a:pair.b,side=i<3?1:-1;
  // v130: the stems are bent, so each knot sits on the bark at its own height.
  const y=home.y+a.p[1],s=window.NovaTreeGrowth.stemAt(tree,y,axis.x*side,axis.z*side);return new V(s.x,y,s.z).addScaledVector(axis,side*s.r*.95);
 });
 const navigator=window.NovaVermesser.createController(null,0x4e455457);
 function sight(a,b){
  const length=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(length/.45));
  for(let i=1;i<n;i++){const f=i/n,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,y=a.y+(b.y-a.y)*f;
   if(blocked(x,z,y-.85)||ground(x,z)>y-.12)return false;
  }
  return true;
 }
 // Each net keeps its own route (v118: there are several now).
 function networkStep(pos,step,entity){
  const target=entity.state==='return'?entity.home:entity.lastSeen;if(!target)return;
  entity.routeTime=(entity.routeTime||0)-.05;entity.route=entity.route||[];let aim=target;
  const clear=sight(new V(pos.x,ground(pos.x,pos.z)+1,pos.z),new V(target.x,ground(target.x,target.z)+1,target.z));
  if(!clear){if(entity.routeTime<=0){entity.route=navigator.findRoute(pos,target,(x,z)=>!safe(x,z));entity.routeTime=.7;}
   while(entity.route.length&&Math.hypot(entity.route[0].x-pos.x,entity.route[0].z-pos.z)<.35)entity.route.shift();aim=entity.route[0];
  }else entity.route=[];
  if(!aim)return;
  const dx=aim.x-pos.x,dz=aim.z-pos.z,len=Math.hypot(dx,dz),distance=Math.min(len,Math.hypot(step.x,step.z)),n=Math.max(1,Math.ceil(distance/.09));
  for(let i=0;i<n;i++){const x=pos.x+dx/Math.max(len,.001)*distance/n,z=pos.z+dz/Math.max(len,.001)*distance/n;if(safe(x,z)){pos.x=x;pos.z=z;}else{entity.routeTime=0;break;}}
 }
 const network=new window.NovaNetwork.NetworkEntity({scene,faceTexture:textures.networkFace,tendonTexture:textures.networkSinew,home,homeYaw:yaw,anchorPoints:anchors,span:pair.span,groundHeight:ground,canSee:sight,moveOnGround:networkStep});
 network.id='network';network.label='Netzwerk · Nest am Teich';
 const nets=[];
 // v120: the barrier nets, four on the line itself. For each spot a pair of trees, one on each side of the
 // line (1 to 9 m off it), 4.5 to 11 m apart, close to the spot along the way; trees are used once.
 if(route){
  const dx=route.to.x-route.from.x,dz=route.to.z-route.from.z,length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length,nx=-uz,nz=ux;
  const local=t=>({t,a:(t.x-route.from.x)*ux+(t.z-route.from.z)*uz,s:(t.x-route.from.x)*nx+(t.z-route.from.z)*nz});
  const all=population.trees.filter(t=>t.h>6.5).map(local).filter(c=>c.a>-12&&c.a<length+12&&Math.abs(c.s)<10),used=new Set();
  function pairAt(at,reach){
   let best=null,score=Infinity;const near=all.filter(c=>!used.has(c.t)&&Math.abs(c.a-at)<reach);
   for(const A of near){if(A.s>-1||A.s<-9)continue;
    for(const B of near){if(B.s<1||B.s>9)continue;const span=Math.hypot(B.t.x-A.t.x,B.t.z-A.t.z);if(span<4.5||span>11||Math.abs(B.t.y-A.t.y)>2.2)continue;
     const ma=(A.a+B.a)/2,ms=(A.s+B.s)/2,mx=(A.t.x+B.t.x)/2,mz=(A.t.z+B.t.z)/2,sc=Math.abs(ms)*1.6+Math.abs(ma-at)+Math.abs(span-7.5)*.5+Math.abs(A.a-B.a)*.8;
     if(sc<score&&safe(mx,mz)){score=sc;best={A,B,span};}}}
   return best;
  }
  for(const [k,f]of NETS_AT.entries()){
   const pick=pairAt(f*length,7)||pairAt(f*length,14)||pairAt(f*length,22);if(!pick)continue;
   const a=pick.A.t,b=pick.B.t,mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,span=pick.span;used.add(a);used.add(b);
   const graph=window.NovaNetwork.irregularNet(0x4e4554+k*131,{width:span,top:1.0,bottom:-2.3});
   const g0=Math.max(ground(mx,mz),ground(a.x,a.z),ground(b.x,b.z)),netHome=new V(mx,g0+HANG,mz),netYaw=Math.atan2(-(b.z-a.z),b.x-a.x),ax=new V(b.x-a.x,0,b.z-a.z).normalize();
   const tops=graph.anchors.map(q=>{const tree=q.side<0?a:b,y=netHome.y+q.p[1],s=window.NovaTreeGrowth.stemAt(tree,y,-ax.x*q.side,-ax.z*q.side);return new V(s.x,y,s.z).addScaledVector(ax,-q.side*s.r*.95);});
   // Coming near: within NEAR metres of the line between the two trunks (on the ground, not from a roof).
   const trigger=p=>{const vx=b.x-a.x,vz=b.z-a.z,l2=vx*vx+vz*vz,t=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.z-a.z)*vz)/l2)),d=Math.hypot(p.x-(a.x+vx*t),p.z-(a.z+vz*t));return d<NEAR&&p.y-ground(p.x,p.z)<2.6;};
   const net=new window.NovaNetwork.NetworkEntity({scene,faceTexture:textures.networkFace,tendonTexture:textures.networkSinew,home:netHome,homeYaw:netYaw,anchorPoints:tops,span,graph,trigger,groundHeight:ground,canSee:sight,moveOnGround:networkStep,name:'NovaNetworkNet'});
   net.id='network-net-'+(nets.length+1);net.label='Netz '+(nets.length+1)+' · Weg zur Laterne ('+Math.round(f*100)+' %)';net.band=k;net.trees=[{x:a.x,z:a.z},{x:b.x,z:b.z}];net.crosses=true;
   nets.push(net);
  }
 }
 const networks=[network,...nets];
 function openPoint(x,z){for(let r=0;r<28;r+=1)for(let i=0;i<24;i++){const a=i*Math.PI/12,px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;if(safe(px,pz))return{x:px,z:pz};}throw Error('No safe night entity starting point.');}
 const wispHome=openPoint(settlements.mill.x-25,settlements.mill.z+30);
 const wisp=new window.NovaWisp({scene,faceTexture:textures.wispFace,position:new V(wispHome.x,ground(wispHome.x,wispHome.z)+1.6,wispHome.z)});
 const brain=window.NovaFlyBrain.create(0x4952524c),controller=window.NovaVermesser.createController(brain,0x4952524c);
 const actor={...wispHome,yaw:0,speed:0,angularVelocity:0,walk:0},direction=new V(),eye=new V();let encounter={phase:'roam',fx:0},started=false,active=false,threatDistance=Infinity;
 const headling=window.NovaKopffuessler.create(THREE,scene,scene,textures.kopffuesslerFace);
 function wispBlocked(x,z){return !safe(x,z)||(encounter.phase==='roam'&&Math.hypot(x-wispHome.x,z-wispHome.z)>36);}
 function sense(angle){let v=0;for(const [d,w]of [[1.2,.45],[3.1,1]])if(wispBlocked(actor.x-Math.sin(actor.yaw+angle)*d,actor.z-Math.cos(actor.yaw+angle)*d))v=Math.max(v,w);return v;}
 function showNet(n,on){n.render=on;n.group.visible=on;if(on)n.pose(0);else for(const a of n.anchors)a.mesh.visible=false;}
 function visible(on){wisp.shown(on);for(const n of networks)showNet(n,on&&(n===network||n.render));headling.root.visible=on&&headling.state.active;}
 function reset(){started=active=false;for(const n of networks){n.route=[];n.routeTime=0;n.reset();}controller.reset();brain.reset();Object.assign(actor,wispHome,{yaw:0,speed:0,angularVelocity:0,walk:0});encounter={phase:'roam',fx:0};wisp.reset();headling.reset();visible(false);}
 function update(dt,{night,playing,mazeActive,spectator,player,camera,flashlight,onCatch,wildlife}){
  active=night&&!mazeActive;
  if(night&&!started){started=true;headling.patrol(landmarks.tower,ground,(x,z)=>!safe(x,z));}
  if(!active){visible(false);return;}
  wisp.shown(true);headling.root.visible=headling.state.active;
  const moving=playing;let nearest=Infinity;
  eye.set(player.x,player.walkY+1.68,player.z);camera.getWorldDirection(direction);
  const lamp={on:!spectator&&flashlight.owned&&flashlight.on,position:camera.position,direction},target=spectator?new V(1e6,1e6,1e6):eye;
  for(const n of networks){
   const p=n.group.position,d=Math.hypot(p.x-camera.position.x,p.z-camera.position.z),near=d<VIEW||n.state!=='nest'&&d<VIEW*1.6;
   if(near!==n.render||!n.group.visible&&near)showNet(n,near);
   if(moving)n.update(dt,{player:target,flashlight:lamp,canCatch:!spectator});
   if(!spectator&&n.state==='caught'){onCatch('Das Netzwerk hat dich erreicht.');}
   nearest=Math.min(nearest,n.group.position.distanceTo(camera.position));
  }
  if(moving){
   const dx=player.x-actor.x,dz=player.z-actor.z,rel=Math.atan2(Math.sin(Math.atan2(-dx,-dz)-actor.yaw),Math.cos(Math.atan2(-dx,-dz)-actor.yaw));
   encounter=controller.update(actor,dt,{player,ignorePlayer:true,blocked:wispBlocked,ground:ground(actor.x,actor.z),lineOfSight:()=>sight(new V(actor.x,ground(actor.x,actor.z)+1.6,actor.z),eye),brainInput:{ignorePlayer:true,x:actor.x,z:actor.z,yaw:actor.yaw,angularVelocity:actor.angularVelocity,playerX:player.x,playerZ:player.z,playerSideLeft:rel<0?Math.min(1,Math.abs(Math.sin(rel))+.25):0,playerSideRight:rel>=0?Math.min(1,Math.abs(Math.sin(rel))+.25):0,obstacleFront:sense(0),obstacleLeft:sense(-.55),obstacleRight:sense(.55)}});
   headling.update(dt,player,{playing:true,mazeActive:false,travel:{level:0,rise:0},worldBlocked:(x,z)=>!safe(x,z),worldGround:ground,onCatch,wildlife,ignorePlayer:spectator});
  }
  wisp.home.set(actor.x,ground(actor.x,actor.z)+1.6,actor.z);wisp.update(moving?dt:0,camera);threatDistance=nearest;
 }
 const byId=id=>networks.find(n=>n.id===id);
 function cameraPose(id){if(!started)return null;
  if(id==='wisp'||id==='headling'){const obj=id==='wisp'?wisp.group:headling.root,p=obj.position;return{x:p.x,z:p.z,y:p.y,yaw:obj.rotation.y,height:id==='wisp'?0:1.6,distance:id==='wisp'?3:5,zone:'world'};}
  const n=byId(id);if(!n)return null;const p=n.group.position,hanging=n.state==='nest'||n.state==='alert';
  return{x:p.x,z:p.z,y:hanging?ground(p.x,p.z):p.y,yaw:n.group.rotation.y+(n.id==='network'?0:Math.PI/2),height:hanging&&n.id!=='network'?1.6:0,distance:n.id==='network'?10:hanging?9:8,zone:'world'};
 }
 reset();
 return{update,reset,cameraPose,network,nets,networks,wisp,headling,actor,
  cameras:()=>[...networks.map(n=>({id:n.id,name:n.label})),{id:'wisp',name:'Irrlicht'},{id:'headling',name:'Kopffüßler · Funkstation'}],
  get distance(){return active?threatDistance:Infinity;},
  get fx(){return active?Math.max(encounter.fx||0,networks.some(n=>n.state==='hunt')?.3:0):0;},
  get state(){return{active,started,network:network.snapshot(),nets:nets.map(n=>({...n.snapshot(),id:n.id,band:n.band,trees:n.trees,crosses:n.crosses,render:n.render})),nest:{x:home.x,y:home.y,z:home.z,trees:[{x:pair.a.x,z:pair.a.z},{x:pair.b.x,z:pair.b.z}]},wisp:{...wisp.getState(),encounter:{...encounter}},headling:headling.state};}};
}
window.NovaNightEntities={create};
})();
