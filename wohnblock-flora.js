// v116 (aus der Wohnblock-Teststation übernommen): Bewuchs in den Wohnungen des Wohnblocks.
//  - Efeu (Hedera helix, Blattfotos aus dem Atlas der Maschinenhalle, assets/mh/ivy_leaves.png): kommt durch ein
//    Fenster über die Fensterbank herein, hängt die Brüstung hinunter, kriecht über den Boden ins Zimmer und
//    klettert an den Fensterpfeilern hoch. Wechselständige Blätter an verholzten Trieben, zum Licht gedreht.
//  - Schlingpflanzen wie in der Fabrik (keller-look.js v112): Kletterpflanzen an einer Wand (gabelnde Triebe mit dem
//    Birkenzweig-Foto) und Bodenranken von ihrem Fuss aus; alle Fuesse einer Wohnung werden als Spannbaum verbunden,
//    so dass die Ranken eine zusammenhaengende Pflanze bilden.
// NovaWohnblockFlora.create(THREE,{texture,S,plan}) -> {group,stats,runnerPaths,update(dt)}
(() => {
'use strict';
const V=(x,y,z)=>new THREE_.Vector3(x,y,z);let THREE_=null;
function create(THREE,{texture,S,plan}){
 THREE_=THREE;
 const T=window.NovaTerrain,H=S.housing;
 const group=new THREE.Group();group.name='Wohnblock: Bewuchs';
 const UP=V(0,1,0);
 function flatInfo(a){const c=S.cores[a.core],side=Math.sign(a.x-c.x),end=Math.sign(a.z-H.z);
  const xa=c.x+side*3.12,xb=c.x+side*13.86;
  return{a,number:a.number,level:a.level,side,end,cx:c.x,floor:a.y,x0:Math.min(xa,xb),x1:Math.max(xa,xb),
   z0:end>0?H.z+.13:H.z-9.84,z1:end>0?H.z+9.84:H.z-.13,zf:H.z+end*9.86,bays:[0,1].map(i=>c.x+side*(3+2.75+i*5.5))};}
 const free=(f,x,z,r=.05)=>x>f.x0+.06&&x<f.x1-.06&&z>f.z0+.06&&z<f.z1-.06&&!S.blocked(x,z,f.floor,r);
 const stats={ivyLeaves:0,ivyStems:0,vineTwigs:0,groundSprigs:0,groundStems:0,flatsIvy:[],flatsVines:[]};

 // ---------- Efeu ----------
 const leaves=[],stemsIvy=[];
 function efeu(f,rnd){
  const end=f.end,light=V(0,.35,end).normalize();
  const bx=f.bays[rnd()<.5?0:1];
  const wallN=V(0,0,-end),zw=f.zf-end*.012,sillY=f.floor+1.034;
  const inWindow=(x,y)=>y>f.floor+.985&&y<f.floor+2.46&&Math.abs(x-bx)<1.8;
  function leavesAlong(pts,n,dens,size){
   for(let i=1;i<pts.length;i++){const p=pts[i],t=p.clone().sub(pts[i-1]).normalize(),k=i/pts.length;
    for(const side of [-1,1]){if(rnd()>dens*(1-.45*k))continue;leaf(p,n,t,side,size*(1-.35*k)*(.75+rnd()*.5),light,rnd);}}
  }
  // ein Trieb auf einer Wand (Ebene z = zw), Winkel in der Wand: 0 = +x, pi/2 = nach oben
  // bias: Richtung, zu der der Trieb zurückkehrt (hängend nach unten, kletternd nach oben)
  function wallPath(x,y,a,len,keep,bias=null){const pts=[V(x,y,zw)];let turn=0;
   for(let s=0;s<len;s+=.045){turn=turn*.8+(rnd()-.5)*.22;a+=turn;if(bias!==null){turn*=.9;a+=(bias-a)*.07;}const nx=x+Math.cos(a)*.045,ny=y+Math.sin(a)*.045;
    if(ny<f.floor+.015||ny>f.floor+2.96||nx<f.x0+.04||nx>f.x1-.04||inWindow(nx,ny)||(keep&&!keep(nx,ny)))break;x=nx;y=ny;pts.push(V(x,y,zw));}
   return pts;}
  function floorPath(x,z,h,len,depth,w){const pts=[];let turn=0;const y=f.floor+.006;
   for(let s=0;s<len;s+=.045){if(!free(f,x,z,.03))break;pts.push(V(x,y,z));
    if(depth<2&&s>.3&&rnd()<.03)floorPath(x,z,h+(rnd()<.5?1:-1)*(.55+rnd()*.7),(len-s)*(.35+rnd()*.45),depth+1,w*.7);
    turn=turn*.85+(rnd()-.5)*.18;h+=turn;x+=Math.cos(h)*.045;z+=Math.sin(h)*.045;}
   if(pts.length>1){stemsIvy.push({pts,n:UP,w});leavesAlong(pts,UP,.78,.085);}}
  const n=5+Math.floor(rnd()*4);
  for(let k=0;k<n;k++){
   const xs=bx+(k/(n-1)-.5)*2.3+(rnd()-.5)*.3;
   // über die Fensterbank herein (von aussen, oben auf der Bank)
   const sill=[V(xs+(rnd()-.5)*.1,sillY,H.z+end*10.18),V(xs,sillY+.006,H.z+end*9.98),V(xs,sillY,H.z+end*9.8),V(xs,f.floor+.975,zw)];
   stemsIvy.push({pts:sill.slice(0,3),n:UP,w:.011});leavesAlong(sill.slice(0,3),UP,1,.095);
   // die Brüstung hinunter
   const down=wallPath(xs,f.floor+.97,-Math.PI/2+(rnd()-.5)*.5,1.9,null,-Math.PI/2+(rnd()-.5)*.35);
   stemsIvy.push({pts:[sill[2],...down],n:wallN,w:.011});leavesAlong(down,wallN,.95,.09);
   const foot=down[down.length-1];
   // seitlich an der Brüstung entlang
   if(rnd()<.6){const p=down[Math.floor(down.length*(.3+rnd()*.4))];const side=wallPath(p.x,p.y,(rnd()<.5?0:Math.PI)+(rnd()-.5)*.3,.6+rnd()*1.2,(x,y)=>y<f.floor+.93);
    stemsIvy.push({pts:side,n:wallN,w:.007});leavesAlong(side,wallN,.9,.08);}
   // über den Boden ins Zimmer
   if(foot.y<f.floor+.12)floorPath(foot.x,foot.z-end*.12,-end*Math.PI/2+(rnd()-.5)*1.4,1.4+rnd()*2.8,0,.01);
  }
  // an den Fensterpfeilern hoch
  for(const sgn of [-1,1]){if(rnd()<.35)continue;const xp=bx+sgn*(2.05+rnd()*.5);
   const up=wallPath(xp,f.floor+.02,Math.PI/2+(rnd()-.5)*.3,1.6+rnd()*1.3,(x,y)=>Math.abs(x-bx)>1.84&&Math.abs(x-bx)<2.72||y<f.floor+.97,Math.PI/2);
   stemsIvy.push({pts:up,n:wallN,w:.012});leavesAlong(up,wallN,.95,.09);
   floorPath(xp,f.zf-end*.12,-end*Math.PI/2+(rnd()-.5)*1.2,.8+rnd()*1.6,1,.008);}
  stats.flatsIvy.push({n:f.number,x:bx});
 }
 function leaf(p,n,t,side,size,light,rnd){
  const s=V(0,0,0).crossVectors(n,t).normalize().multiplyScalar(side);
  const pet=.02+rnd()*.04;
  const nl=n.clone().addScaledVector(light,.45).add(V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.8)).normalize();
  const up=s.clone().multiplyScalar(.85).addScaledVector(t,.45).add(V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.6));
  up.addScaledVector(nl,-up.dot(nl)).normalize();
  const x=V(0,0,0).crossVectors(up,nl).normalize();
  const pos=p.clone().addScaledVector(s,pet).addScaledVector(n,.01+rnd()*.035).addScaledVector(up,size*.42);
  const m=new THREE.Matrix4().makeBasis(x.multiplyScalar(size),up.clone().multiplyScalar(size),nl);m.setPosition(pos);
  leaves.push({m,tile:rnd()<.05?7:Math.floor(rnd()*7)});
 }

 // ---------- Schlingpflanzen wie in der Fabrik ----------
 const twigs=[],wallStem={P:[],N:[],U:[],C:[],I:[]},sprigs=[],groundPaths=[],runnerPaths=[];
 const leafPose=new THREE.Object3D(),leafStem=new THREE.Vector3();let leafFlip=false;
 function vines(f,rnd){
  const rc=rnd,rg=rnd,feet=[];
  // Wände der Wohnung: Trennwand zur Nachbarwohnung (z = Blockmitte) und Giebel-/Querwand (x = ±13,87 vom Treppenhaus)
  const walls=[{x:null,z:H.z+f.end*.12,yaw:f.end>0?0:Math.PI,u0:f.x0+.4,u1:f.x1-.4},{x:f.cx+f.side*13.86,z:null,yaw:f.side>0?-Math.PI/2:Math.PI/2,u0:Math.min(f.z0,f.z1)+.5,u1:Math.max(f.z0,f.z1)-.5}];
  const want=2+Math.floor(rnd()*2);
  for(let tries=0;tries<40&&feet.length<want;tries++){
   const w=walls[tries%2],u=w.u0+rnd()*(w.u1-w.u0),x=w.x??u,z=w.z??u,nx=Math.sin(w.yaw),nz=Math.cos(w.yaw);
   if(!free(f,x+nx*.25,z+nz*.25,.15)||feet.some(p=>Math.hypot(p.x-x,p.z-z)<1.6))continue;
   feet.push({x,z,yaw:w.yaw});climb(f,x,z,w.yaw,1.5+rnd()*1.4,rc);
  }
  // Bodenranken von den Füssen aus, Verbindung als Spannbaum (keller-look.js v112)
  const seeds=[],paths=[];
  const ok=(x,z)=>free(f,x,z,.05);
  // v127: like the factory's (keller-look.js): the bough photo's own stem sits on the runner, the sprig
  // points forward or out to the side and its leaves hang forward (until v126 the side sprigs pointed back
  // across the runner). A sprig pointing right is the photo turned over.
  function leaf(x,z,phi,s,mirror,lift){
   const yaw=phi+(mirror?-.45:.45),rx=(mirror?Math.PI/2:-Math.PI/2)+(rg()-.5)*.14,roll=(rg()-.5)*.14;
   leafPose.position.set(0,0,0);leafPose.rotation.set(rx,yaw,roll,'YXZ');leafPose.scale.set(s,s*.62,1);leafPose.updateMatrix();
   leafStem.set(-.455,.41,0).applyMatrix4(leafPose.matrix);
   sprigs.push({x:x-leafStem.x,z:z-leafStem.z,y:f.floor+lift-leafStem.y,rx,yaw,roll,s});
  }
  function sprig(x,z,h,w,side=.7){const dx=Math.cos(h),dz=-Math.sin(h);leafFlip=!leafFlip;
   leaf(x,z,h+(rg()-.5)*.35,w,leafFlip,.02+rg()*.03);
   for(const sd of [1,-1])if(rg()<side*(sd>0?1:.6)){const a=.7+rg()*.6,o=w*(.08+rg()*.12);leaf(x+dx*o,z+dz*o,h-sd*a,w*.8,sd>0,.025+rg()*.03);}}
  function runner(x,z,h,len,depth,path=null){
   let turn=0;if(depth<=1)seeds.push({x,z});const own=[];if(path)own.push(path);paths.push(own);
   for(let i=0;i<len;i++){const w=.5+rg()*.28,dx=Math.cos(h),dz=-Math.sin(h);if(!ok(x,z))return;
    own.push([x,z]);sprig(x,z,h,w,.75);
    if(depth<3&&rg()<.09)runner(x,z,h+(rg()<.5?1:-1)*(.6+rg()*.7),Math.floor(len*(.3+rg()*.4)),depth+1,[x,z]);
    turn=turn*.7+(rg()-.5)*.5;h+=turn;x+=dx*w*.42;z+=dz*w*.42;}}
  function link(a,b){let x=a.x,z=a.z,turn=0,h=Math.atan2(-(b.z-z),b.x-x);if(!ok(x,z))return false;const own=[[x,z]];paths.push(own);
   for(let i=0,steps=Math.ceil(Math.hypot(b.x-x,b.z-z)/.2)+40;i<steps;i++){const d=Math.hypot(b.x-x,b.z-z);if(d<.5){own.push([b.x,b.z]);return true;}
    const want=Math.atan2(-(b.z-z),b.x-x);let diff=want-h;diff=Math.atan2(Math.sin(diff),Math.cos(diff));turn=turn*.6+(rg()-.5)*.45;h+=diff*.35+turn;
    const w=.5+rg()*.25,st=w*.42;let good=false;
    for(const o of [0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6]){const hh=h+o;if(ok(x+Math.cos(hh)*st,z-Math.sin(hh)*st)){h=hh;good=true;break;}}
    if(!good)return false;if(i%2===0)sprig(x,z,h,w*.85,.15);x+=Math.cos(h)*st;z-=Math.sin(h)*st;own.push([x,z]);}
   return false;}
  for(const p of feet){const out=p.yaw-Math.PI/2;// Kopf der Ranke: weg von der Wand (Normale (sin yaw, cos yaw) -> h mit dx=cos h, dz=-sin h)
   const h0=Math.atan2(-Math.cos(p.yaw),Math.sin(p.yaw));
   for(let k=0,n=2+Math.floor(rg()*3);k<n;k++)runner(p.x+Math.sin(p.yaw)*.15,p.z+Math.cos(p.yaw)*.15,h0+(rg()-.5)*2.2,8+Math.floor(rg()*22),0);}
  {const pts=[];for(const p of seeds)if(!pts.some(q=>Math.abs(q.x-p.x)<1.2&&Math.abs(q.z-p.z)<1.2))pts.push(p);
   const edges=[];pts.forEach((p,i)=>pts.forEach((q,j)=>{if(j>i){const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<14)edges.push([d,i,j]);}}));edges.sort((a,b)=>a[0]-b[0]);
   const up=pts.map((_,i)=>i),root=i=>{while(up[i]!==i){up[i]=up[up[i]];i=up[i];}return i;};
   {const R=.2,cells=new Map(),ck=(x,z)=>Math.floor(x/R)+','+Math.floor(z/R);
    paths.forEach(pp=>{for(let i=0;i<pp.length;i++){const a=pp[i],b=pp[Math.min(pp.length-1,i+1)],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(R*.5)));
     for(let t=0;t<=n;t++){const k=ck(a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n);if(!cells.has(k))cells.set(k,-1);}}});
    let comp=0;for(const [k,v]of cells){if(v>=0)continue;const st=[k];cells.set(k,comp);
     while(st.length){const [i,j]=st.pop().split(',').map(Number);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const q=(i+a)+','+(j+b);if(cells.get(q)===-1){cells.set(q,comp);st.push(q);}}}comp++;}
    const first=new Map();pts.forEach((p,i)=>{const c=cells.get(ck(p.x,p.z));if(c===undefined)return;if(first.has(c))up[root(i)]=root(first.get(c));else first.set(c,i);});}
   const tried=new Map();
   for(const [d,i,j]of edges){const a=root(i),b=root(j);if(a===b)continue;if(d<=1.2){up[a]=b;continue;}
    const tk=a<b?a+':'+b:b+':'+a,n=tried.get(tk)||0;if(n>=6)continue;if(link(pts[i],pts[j]))up[a]=b;else tried.set(tk,n+1);}}
  for(const p of paths)if(p.length>1){groundPaths.push({pts:p,y:f.floor});runnerPaths.push({flat:f.number,y:f.floor,pts:p});}
  stats.flatsVines.push({n:f.number,feet:feet.map(p=>({x:p.x,z:p.z}))});
 }
 // Kletterpflanze an der Wand (keller-look.js: Triebe fächern vom Fuss aus nach oben, gabeln sich, tragen die Zweigfotos)
 function climb(f,x,z,yaw,H,rc){
  const nx=Math.sin(yaw),nz=Math.cos(yaw),tx=Math.cos(yaw),tz=-Math.sin(yaw),base=f.floor,spread=(.85+rc()*.7)*.55;
  const cu=v=>Math.sin(v*1.9+x)*.18;
  const P=(u,v,o)=>[x+tx*u+nx*o,base+v,z+tz*u+nz*o];
  const stems=[],tw=[];
  const grow=(u,v,a,len,w,depth)=>{const pts=[[u,v]];let s=0,next=.5+rc()*.5,leaf=.12+rc()*.1,side=rc()<.5?1:-1;
   while(s<len){const lim=spread*(.35+.65*Math.min(1,v/Math.max(1,H*.6)))+.15,du=u-cu(v);
    a+=(rc()-.5)*.35+(Math.PI/2-a)*.04-(du>lim?.12:du<-lim?-.12:0);
    u+=Math.cos(a)*.1;v+=Math.sin(a)*.1;s+=.1;if(v>H||v<.02)break;pts.push([u,v]);
    if(s>=leaf){leaf+=.3+rc()*.2;side=-side;tw.push({u,v,a,side,w:(.5+rc()*.3)*(1-.25*Math.min(1,v/H))*(depth>1?.85:1)});}
    if(depth<3&&s>=next&&len-s>.6){next+=.8+rc()*.8;const d=(rc()<.5?1:-1)*(.35+rc()*.55);grow(u,v,a+d,(len-s)*(.3+rc()*.35),w*.62,depth+1);}}
   tw.push({u,v,a,w:.4+rc()*.2,tip:true});stems.push({pts,w});};
  for(let k=0,n=rc()<.35?3:2;k<n;k++)grow(0,.01,Math.PI/2+(k-(n-1)/2)*.45+(rc()-.5)*.3,H*(.7+rc()*.35),.016+.004,0);
  for(const t of tw){t.yaw=yaw;const phi=t.tip?t.a:t.a+t.side*(.55+rc()*.5)-.12,right=Math.cos(phi)>=0,o=.03+rc()*.04;[t.x,t.y,t.z]=P(t.u,t.v,o);
   t.roll=right?phi+.5:phi-Math.PI-.5;t.sx=(right?1:-1)*t.w;t.sy=t.w*.68;twigs.push(t);}
  const W=wallStem;
  for(const {pts,w} of stems){const b0=W.P.length/3;
   for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(pts.length-1,i+1)],du=c[0]-a[0],dv=c[1]-a[1],l=Math.hypot(du,dv)||1,ww=w*(1-.7*i/pts.length)*.5,
     pu=-dv/l*ww,pv=du/l*ww,A=P(pts[i][0]+pu,pts[i][1]+pv,.014),B=P(pts[i][0]-pu,pts[i][1]-pv,.014),cc=.3+rc()*.06;
    W.P.push(...A,...B);W.N.push(nx,0,nz,nx,0,nz);W.U.push(0,pts[i][1]*1.5,1,pts[i][1]*1.5);W.C.push(cc,cc*.93,cc*.84,cc,cc*.93,cc*.84);
    if(i<pts.length-1){const q=b0+i*2;W.I.push(q,q+2,q+1,q+1,q+2,q+3);}}}
 }

 // ---------- Pläne ausführen ----------
 const byNumber=new Map(S.apartments.map(a=>[a.number,flatInfo(a)]));
 for(const n of plan.ivy){const f=byNumber.get(n);if(f)efeu(f,T.rng(0x1E00+n*97));}
 for(const n of plan.vines){const f=byNumber.get(n);if(f)vines(f,T.rng(0x5C00+n*131));}

 // ---------- Geometrie ----------
 const ivyTex=texture('mh/ivy_leaves.png',true),bark=texture('bark.jpg'),birch=texture('birch-bough.png',true);
 const leafMat=new THREE.MeshLambertMaterial({map:ivyTex,color:0xc4cbb4,emissiveMap:ivyTex,emissive:new THREE.Color(.08,.09,.06),side:THREE.DoubleSide,alphaTest:.5,alphaToCoverage:true});
 const dummy=new THREE.Object3D();
 for(let tile=0;tile<8;tile++){const list=leaves.filter(l=>l.tile===tile);if(!list.length)continue;
  const g=new THREE.PlaneGeometry(1,1),uv=g.attributes.uv,tx=tile%4,ty=Math.floor(tile/4);
  for(let i=0;i<uv.count;i++)uv.setXY(i,(tx+.02+uv.getX(i)*.96)/4,1-(ty+.02+(1-uv.getY(i))*.96)/2);
  const im=new THREE.InstancedMesh(g,leafMat,list.length);list.forEach((l,i)=>im.setMatrixAt(i,l.m));
  im.frustumCulled=false;im.receiveShadow=true;im.name='Efeu, Blatt '+tile;group.add(im);}
 stats.ivyLeaves=leaves.length;
 {// Efeutriebe: flache Rindenbänder auf der Fläche, zur Spitze dünner
  const P=[],N=[],U=[],I=[];
  for(const st of stemsIvy){const pts=st.pts;if(pts.length<2)continue;const b0=P.length/3,n=pts.length;
   for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(n-1,i+1)],t=c.clone().sub(a).normalize(),nn=st.n,s=V(0,0,0).crossVectors(nn,t).normalize().multiplyScalar(st.w*(1-.6*i/n)*.5+.0015),p=pts[i].clone().addScaledVector(nn,.004);
    P.push(p.x+s.x,p.y+s.y,p.z+s.z,p.x-s.x,p.y-s.y,p.z-s.z);N.push(nn.x,nn.y,nn.z,nn.x,nn.y,nn.z);U.push(0,i*.2,1,i*.2);
    if(i<n-1){const q=b0+i*2;I.push(q,q+1,q+2,q+1,q+3,q+2);}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:bark,color:0x5e5446,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));m.name='Efeu, Triebe';m.receiveShadow=true;group.add(m);
  stats.ivyStems=stemsIvy.length;}
 const glow=new THREE.Color(.42,.48,.36).multiplyScalar(.38);
 const vineMat=new THREE.MeshLambertMaterial({map:birch,emissiveMap:birch,emissive:glow,color:0x73865c,side:THREE.DoubleSide,alphaTest:.4,alphaToCoverage:true});
 if(twigs.length){const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),vineMat,twigs.length),OR=new THREE.Vector3();
  twigs.forEach((g,i)=>{dummy.position.set(0,0,0);dummy.rotation.set(0,g.yaw,g.roll,'XYZ');dummy.scale.set(g.sx,g.sy,1);dummy.updateMatrix();
   OR.set(-.46,.41,0).applyMatrix4(dummy.matrix);dummy.position.set(g.x-OR.x,g.y-OR.y,g.z-OR.z);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);});
  im.frustumCulled=false;im.receiveShadow=true;im.name='Schlingpflanzen, Zweige';group.add(im);stats.vineTwigs=twigs.length;}
 if(wallStem.I.length){const g=new THREE.BufferGeometry(),W=wallStem;g.setAttribute('position',new THREE.Float32BufferAttribute(W.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(W.N,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(W.U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(W.C,3));g.setIndex(W.I);
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:bark,emissiveMap:bark,emissive:new THREE.Color(.2,.19,.17).multiplyScalar(.5),color:0x8a8276,vertexColors:true,side:THREE.DoubleSide}));m.name='Schlingpflanzen, Triebe';group.add(m);}
 if(groundPaths.length){const P=[],N=[],U=[],I=[];
  for(const {pts,y:fy}of groundPaths){const b0=P.length/3,n=pts.length;
   for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(n-1,i+1)],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz)||1,w=.026*(1-.55*i/n)+.006,px=-dz/l*w,pz=dx/l*w,[x,z]=pts[i],y=fy+.012;
    P.push(x+px,y,z+pz,x-px,y,z-pz);N.push(0,1,0,0,1,0);U.push(0,i*.35,1,i*.35);if(i<n-1){const q=b0+i*2;I.push(q,q+1,q+2,q+1,q+3,q+2);}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:bark,emissiveMap:bark,emissive:new THREE.Color(.17,.16,.14).multiplyScalar(.5),color:0x6f6a5c,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  m.name='Schlingpflanzen, Bodentriebe';m.receiveShadow=true;group.add(m);stats.groundStems=groundPaths.length;}
 if(sprigs.length){const gm=vineMat.clone();Object.assign(gm,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),gm,sprigs.length);
  sprigs.forEach((m,i)=>{dummy.position.set(m.x,m.y,m.z);dummy.rotation.set(m.rx,m.yaw,m.roll,'YXZ');dummy.scale.set(m.s,m.s*.62,1);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);});
  im.frustumCulled=false;im.receiveShadow=true;im.name='Schlingpflanzen, Bodenranken';group.add(im);stats.groundSprigs=sprigs.length;}
 return{group,stats,runnerPaths,flatInfo:n=>byNumber.get(n)};
}
window.NovaWohnblockFlora={create};
})();
