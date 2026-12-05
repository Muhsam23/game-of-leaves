/* Päikeselinn Teststation 2: whoever steps into a VHS field never leaves it.
   The tape stops, the player is taken apart in first person, the sound breaks, then GAME OVER. */
(function(root){
'use strict';
const DUR=10.45,SR=44100;
const ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

// ---------- Sound: rendered once per death, so picture and sound share one envelope ----------
function synth(theme,scream,musicTime,rnd=Math.random){
 const N=Math.ceil(DUR*SR),L=new Float32Array(N),R=new Float32Array(N);
 const src=(b,ch)=>b?b.getChannelData(Math.min(ch,b.numberOfChannels-1)):null;
 const tL=src(theme,0)||noise(SR*4,rnd),tR=src(theme,1)||tL,sL=src(scream,0)||noise(SR*4,rnd),sR=src(scream,1)||sL;
 const tSR=theme?theme.sampleRate:SR,sSR=scream?scream.sampleRate:SR;
 const at=(a,p)=>{const i=Math.floor(p),f=p-i,n=a.length;return(a[((i%n)+n)%n]*(1-f)+a[(((i+1)%n)+n)%n]*f);};
 // A: the tape stops (theme from where it was playing, pitch dives, motor whine).
 let pos=(musicTime||0)*tSR,ph=0;
 for(let i=0;i<Math.floor(.95*SR);i++){const t=i/SR,r=Math.pow(Math.max(0,1-t/.95),1.6);pos+=r*tSR/SR;const g=3.2*(1-t/.95*.25);L[i]+=at(tL,pos)*g;R[i]+=at(tR,pos)*g;ph+=2*Math.PI*(40+90*r)/SR;const w=Math.sin(ph)*.06*(1-r)+(rnd()-.5)*.02;L[i]+=w;R[i]+=w;}
 // B: tracking lost, the stopped tape stutters in short grains.
 let i=Math.floor(.9*SR);const bEnd=Math.floor(2.65*SR);
 while(i<bEnd){const gl=Math.floor((.012+rnd()*.08)*SR),rep=1+Math.floor(rnd()*7),rate=[.5,1,1,2,.25][Math.floor(rnd()*5)],start=(musicTime||0)*tSR+rnd()*tSR*.6,lev=Math.floor(4+rnd()*20);
  if(rnd()<.18){i+=Math.floor((.02+rnd()*.1)*SR);continue;}
  for(let k=0;k<rep&&i<bEnd;k++)for(let j=0;j<gl&&i<bEnd;j++,i++){const p=start+j*rate*tSR/SR;L[i]+=Math.round(at(tL,p)*2.6*lev)/lev;R[i]+=Math.round(at(tR,p)*2.6*lev)/lev;}
  if(rnd()<.3&&i<N){L[i]+=rnd()<.5?.9:-.9;R[i]+=rnd()<.5?.9:-.9;}}
 // C: decomposition. Scream grains, buffer underruns, decimation, screech, buzz, dead air.
 i=Math.floor(2.6*SR);const cEnd=Math.floor(8.6*SR);let sq=0,sqf=900,hold=0,holdL=0,holdR=0;
 while(i<cEnd){
  const t=i/SR,e=ss(2.6,8.2,t),gl=Math.floor((.02+rnd()*.18*(1-e*.6))*SR),rep=1+Math.floor(rnd()*(3+e*10)),rate=[.25,.5,1,1,1.5,2,4][Math.floor(rnd()*7)],start=rnd()*sSR*13.4,dec=1+Math.floor(e*e*38*rnd()),lev=Math.max(2,Math.floor(64*(1-e)+2)),swap=rnd()<.25,inv=rnd()<.2;
  if(rnd()<.08+e*.14){i+=Math.floor((.005+rnd()*.06)*SR);continue;}
  for(let k=0;k<rep&&i<cEnd;k++)for(let j=0;j<gl&&i<cEnd;j++,i++){
   if(hold--<=0){const p=start+j*rate*sSR/SR;holdL=at(sL,p);holdR=at(sR,p);hold=dec;}
   let a=Math.round(holdL*lev)/lev,b=Math.round(holdR*lev)/lev;if(swap){const x=a;a=b;b=x;}if(inv)b=-b;
   if((i&1023)===0&&rnd()<.4)sqf=200+rnd()*rnd()*7000;sq+=sqf/SR;const sqw=(sq%1<.5?1:-1)*.12*e,buzz=((i/SR*50)%1<.5?1:-1)*.1*e;
   L[i]+=a*(.7+.3*e)+sqw+buzz;R[i]+=b*(.7+.3*e)+sqw*.7+buzz;
  }
  if(rnd()<.06*e){const n=Math.floor(.02*SR);for(let j=0;j<n&&i<N;j++,i++){const v=(rnd()*2-1);L[i]+=v;R[i]+=v*(rnd()<.5?1:-1);}}
 }
 // Comb ringing over the decomposition.
 for(let ch of[L,R]){const d=Math.floor(SR*(.0013+rnd()*.003));for(let k=Math.floor(4.5*SR);k<cEnd;k++)ch[k]+=ch[k-d]*.62*ss(4.5,8,k/SR);}
 // D: the buffer hangs. The last few milliseconds loop, shorter and shorter, louder.
 const d0=Math.floor(8.6*SR),d1=Math.floor(9.9*SR),grab=Math.floor(.04*SR),sLp=L.slice(d0-grab,d0),sRp=R.slice(d0-grab,d0);
 for(let k=d0;k<d1;k++){const t=(k-d0)/(d1-d0),len=Math.max(64,Math.floor(grab*(1-t*.82))),q=(k-d0)%len,g=1+t*1.6;L[k]=Math.tanh(sLp[q]*g*1.6)+(rnd()-.5)*.08*t;R[k]=Math.tanh(sRp[q]*g*1.6)+(rnd()-.5)*.08*t;}
 // E: picture tube off: tick, high whine, silence.
 const e0=d1,e1=Math.floor(10.3*SR);
 for(let k=e0;k<e1;k++){const t=(k-e0)/SR,v=(k===e0?1:0)+Math.sin(2*Math.PI*15200*t)*.09*Math.exp(-t*9);L[k]=v;R[k]=v;}
 let peak=0;for(let k=0;k<N;k++)peak=Math.max(peak,Math.abs(L[k]),Math.abs(R[k]));const g=.97/Math.max(.2,peak);
 for(let k=0;k<N;k++){L[k]=Math.tanh(L[k]*g*1.35);R[k]=Math.tanh(R[k]*g*1.35);}
 const frames=Math.ceil(DUR*60),env=new Float32Array(frames),hop=SR/60;
 for(let f=0;f<frames;f++){let s=0,n=0;for(let k=Math.floor(f*hop);k<Math.min(N,Math.floor((f+1)*hop));k++){s+=L[k]*L[k]+R[k]*R[k];n+=2;}env[f]=Math.min(1,Math.sqrt(s/Math.max(1,n))*1.7);}
 return{L,R,env};
}
function noise(n,rnd){const a=new Float32Array(n);let v=0;for(let i=0;i<n;i++){v=v*.97+(rnd()*2-1)*.3;a[i]=v;}return a;}

// ---------- The player's own arms, seen in first person ----------
function makeArms(THREE){
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(67,1,.01,200);
 scene.add(new THREE.HemisphereLight(0xd9e2d0,0x2b3328,1.3));const sun=new THREE.DirectionalLight(0xfff2d4,.8);sun.position.set(-.4,1,.3);scene.add(sun);
 const U={uDis:{value:0},uTime:{value:0},uSpike:{value:0},uTear:{value:0}};
 const skin=document.createElement('canvas');skin.width=skin.height=64;{const g=skin.getContext('2d');g.fillStyle='#b99786';g.fillRect(0,0,64,64);for(let i=0;i<260;i++){g.fillStyle=`rgba(${90+Math.random()*60|0},${60+Math.random()*40|0},${50+Math.random()*30|0},.18)`;g.fillRect(Math.random()*64,Math.random()*64,1+Math.random()*3,1+Math.random()*2);}}
 const tex=new THREE.CanvasTexture(skin);tex.encoding=THREE.sRGBEncoding;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.NearestFilter;
 const mat=new THREE.MeshPhongMaterial({map:tex,flatShading:true,shininess:4,specular:0x111111,side:THREE.DoubleSide});
 mat.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
  s.vertexShader='uniform float uDis,uTime,uSpike,uTear;attribute vec3 aRand;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 r=aRand;float d=uDis;
   transformed+=r*.006*sin(uTime*47.+r.x*31.);
   transformed+=r*d*d*.22+vec3(0.,-d*d*d*.25*fract(r.z*7.),0.);
   float tear=step(1.-uTear*.5,fract(r.y*17.31));transformed+=vec3(r.x,0.,r.z)*tear*uTear*.8;
   float sp=step(.935,fract(r.x*13.7+r.y*5.1));transformed+=normalize(r+vec3(.001))*sp*uSpike*(4.+30.*fract(r.z*9.3));`);
};
 function limb(parts){
  const geos=[];
  for(const[w,h,d,x,y,z,rx,ry,rz]of parts){const g=new THREE.BoxGeometry(w,h,d,3,6,3).toNonIndexed();g.rotateX(rx||0);g.rotateY(ry||0);g.rotateZ(rz||0);g.translate(x,y,z);geos.push(g);}
  let n=0;for(const g of geos)n+=g.attributes.position.count;
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),rnd=new Float32Array(n*3);let o=0;
  for(const g of geos){pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);uv.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;}
  // One random vector per triangle: faces come apart as whole shards.
  for(let t=0;t<n;t+=3){const a=Math.random()*2-1,b=Math.random()*2-1,c=Math.random()*2-1;for(let k=0;k<3;k++){rnd[(t+k)*3]=a;rnd[(t+k)*3+1]=b;rnd[(t+k)*3+2]=c;}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setAttribute('aRand',new THREE.BufferAttribute(rnd,3));
  const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;return m;
 }
 // Forearm along -z, palm at its end, four fingers and a thumb (metres, camera space).
 const hand=s=>limb([[.085,.075,.42,0,0,-.21],[.1,.03,.11,0,0,-.47],...[-.034,-.011,.012,.034].map((x,i)=>[.019,.019,.075+(i===1||i===2?.012:0),x,0,-.56,0,0,0]),[.02,.02,.06,s*.06,0,-.44,0,s*.7,0]]);
 const left=hand(1),right=hand(-1),g=new THREE.Group();g.add(left,right);scene.add(g);g.visible=false;
 function pose(t,dis){
  const up=ss(2.6,3.4,t);g.visible=t>2.55;
  for(const[m,s]of[[left,-1],[right,1]]){m.position.set(s*(.25-.06*up),-.62+.42*up,-.05);m.rotation.set(-.35+.55*up+Math.sin(t*31+s)*.02*(1+dis*4),s*.25,s*(.5-.3*up)+Math.sin(t*23)*.015);}
 }
 return{scene,cam,U,pose,group:g};
}

function create({THREE,renderer,gore}){
 const arms=makeArms(THREE);
 const S={active:false,t:0,env:null,done:false,src:null,roll:0,sink:0,glyph:0};
 function start({actx,theme,scream,musicTime,muted,volume=1}){
  S.active=true;S.t=0;S.done=false;S.roll=0;S.sink=0;S.vroll=0;
  const sy=synth(theme,scream,musicTime);S.env=sy.env;
  if(actx&&!muted){try{const b=actx.createBuffer(2,sy.L.length,SR);b.copyToChannel(sy.L,0);b.copyToChannel(sy.R,1);const s=actx.createBufferSource(),g=actx.createGain();g.gain.value=.9*volume;s.buffer=b;s.connect(g).connect(actx.destination);s.start();S.src=s;S.t0=actx.currentTime;S.actx=actx;}catch(e){S.src=null;}}
 }
 function stop(){try{S.src?.stop();}catch(e){}S.src=null;S.active=false;arms.group.visible=false;gore.setTrap(null);}
 // Returns what the camera and the overlays need this frame.
 function update(dt){
  if(!S.active)return null;
  S.t=S.src&&S.actx?S.actx.currentTime-S.t0:S.t+dt;const t=S.t;
  const a=S.env[Math.min(S.env.length-1,Math.floor(t*60))]||0;
  const dis=ss(2.6,8.6,t),collapse=ss(8.6,9.9,t),off=ss(9.9,10.35,t);
  arms.U.uTime.value=t;arms.U.uDis.value=ss(4.0,8.3,t);arms.U.uSpike.value=ss(5.4,8.4,t)*(.6+.4*a);arms.U.uTear.value=ss(6.2,8.6,t);arms.pose(t,dis);
  S.roll+=dt*(dis*dis*2.4+collapse*3)*(Math.sin(t*.9)>-.3?1:-1);S.sink=dis*dis*1.6+collapse*2.4;
  gore.setTrap({paused:t<.9,trap:t>=.9?1:0,dis,mb:Math.min(.95,ss(.9,2.6,t)*.1+dis*dis*.8+collapse*.2),melt:ss(5,9,t),roll:S.vroll=(S.vroll+dt*ss(5.8,9,t)*(.2+a*1.2))%1,collapse,off,aud:a,arms:arms.U.uDis.value});
  if(t>=DUR+.15&&!S.done){S.done=true;}
  return{t,dis,collapse,off,aud:a,roll:S.roll+(Math.random()-.5)*a*.06*(.2+dis),sink:S.sink,shake:a*(.004+dis*.02),fov:1+dis*.35*Math.sin(t*1.7)+collapse*.6,done:S.done};
 }
 function renderArms(target,camera){
  if(!S.active||!arms.group.visible)return;
  arms.cam.fov=camera.fov;arms.cam.aspect=camera.aspect;arms.cam.updateProjectionMatrix();
  renderer.setRenderTarget(target);const ac=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(arms.scene,arms.cam);renderer.autoClear=ac;
 }
 function seek(t){S.t=t;if(S.src&&S.actx)S.t0=S.actx.currentTime-t;}
 return{start,stop,update,renderArms,seek,get active(){return S.active;},get t(){return S.t;},DUR};
}
root.NovaSunnyTrap={create,synth,DUR};
})(window);
