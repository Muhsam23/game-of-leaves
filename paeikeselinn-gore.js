/* Päikeselinn Teststation 1: software gore after the scene render.
   Local VHS pockets (paused tape), the Zitterer scream made visible, NaN blocks, hall of mirrors. */
(function(root){
'use strict';
const VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const COMMON=`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
`;
const COMPOSITE=`precision highp float;
uniform sampler2D tScene,tMask,tPrev,tHold,tDepth,tWave;
uniform vec2 res;uniform float time,frame;
uniform float vhsFull,paused,rew,zoneAmt,hiccup;
uniform float sOn,sAmp,sAir,sFlat,sComb,sSide,sLow,sDrop,sStut,sBurst,waveT,waveN,waveRows;
uniform float nan,nanSeed;uniform vec2 nanC;uniform float hom,useDepth;
uniform float trap,dis,mb,melt,roll,collapse,off,aud,blend;
varying vec2 vUv;
${COMMON}
float waveAt(float i){i=clamp(i,0.,waveN-1.);vec2 c=vec2(mod(i,256.)+.5,floor(i/256.)+.5)/vec2(256.,waveRows);return texture2D(tWave,c).r*2.-1.;}
vec3 tape(sampler2D src,vec2 uv,float a){
 float row=floor(uv.y*res.y/2.);
 float jit=(h21(vec2(row,floor(time*24.)))-.5)*.006*a+sin(uv.y*38.+time*4.)*.0016*a;
 float bandY=fract(time*.11+.3);float band=1.-smoothstep(0.,.035,abs(uv.y-bandY));
 jit+=band*(h21(vec2(row,floor(time*40.)))-.5)*.06*a;
 float head=smoothstep(.05,0.,uv.y);jit+=head*(.025+h11(row+floor(time*30.))*.03)*a;
 vec2 u=uv+vec2(jit,0.);
 vec3 c=texture2D(src,u).rgb,s1=texture2D(src,u+vec2(.0045*a,0.)).rgb,s2=texture2D(src,u+vec2(.0095*a,.001*a)).rgb;
 float Y=dot(c,vec3(.299,.587,.114));vec3 ch=(s1+s2)*.5;float I=dot(ch,vec3(.596,-.274,-.322)),Q=dot(ch,vec3(.211,-.523,.312));
 vec3 v=vec3(Y+.956*I+.621*Q,Y-.272*I-.647*Q,Y-1.106*I+1.703*Q);
 v=mix(v,vec3(Y),.22);v=v*.86+.05*vec3(.85,.95,1.1);
 float n=h21(gl_FragCoord.xy+fract(time)*613.);
 v+=(n-.5)*.09+band*step(.84,n)*.7;
 v*=1.-.07*mod(floor(gl_FragCoord.y),2.);
 return mix(texture2D(src,uv).rgb,clamp(v,0.,1.),clamp(a,0.,1.));
}
void main(){
 vec2 uv=vUv;float A=sAmp*sOn;
 if(sOn>0.){
  vec2 sh=(vec2(h11(frame),h11(frame+7.))-.5)*sLow*A*.022;
  uv=(uv-.5)*(1.-sLow*A*.04)+.5+sh;
  float row=floor(gl_FragCoord.y/3.),rows=res.y/3.;
  uv.x+=waveAt(waveT*2048.+(row-rows*.5)*5.)*A*.075*(.35+sAir+sFlat*.5);
  float N=3.+floor(sComb*14.),cy=(floor(uv.y*N)+fract(uv.y*N)*(1.-.75*sComb))/N;
  uv.y=mix(uv.y,cy,step(.3,sComb*A));
  float bs=1.+floor(sFlat*sFlat*A*24.);uv=(floor(uv*res/bs)+.5)*bs/res;
 }
 float zone=max(texture2D(tMask,vUv).r*zoneAmt,vhsFull);
 vec3 col;
 if(paused>.5){
  vec2 t=uv;t.y+=(mod(floor(time*15.),2.)-.5)*2./res.y;
  col=tape(tHold,t,1.);
  float b1=1.-smoothstep(0.,.01,abs(uv.y-.81-.004*sin(time*3.))),b2=1.-smoothstep(0.,.018,abs(uv.y-.13));
  col=mix(col,vec3(h21(gl_FragCoord.xy*vec2(.2,1.)+floor(time*30.))),clamp(b1+b2,0.,1.)*.9);
 }else{
  vec3 live=texture2D(tScene,uv).rgb;
  if(zone>.001){
   vec3 held;
   if(vhsFull>0.)held=tape(tScene,uv,max(zone,.75));
   else{
    // Seen from outside the field is an older, worn recording of the same place.
    float r=floor(uv.y*res.y/3.);vec2 w=uv+vec2((h21(vec2(r,floor(time*12.)))-.5)*.035+sin(uv.y*24.+time*7.)*.01,0.);
    held=tape(tHold,w,1.4);held=mix(held,held.gbr*vec3(.9,1.05,1.),.35);
    float roll=fract(uv.y*1.5-time*.6);held+=smoothstep(.96,1.,roll)*.35;held*=.82+.18*step(.5,fract(gl_FragCoord.y*.5));
   }
   col=mix(live,held,clamp(zone*1.3,0.,1.));
  }else col=live;
  if(rew>0.){
   vec2 r=uv+vec2(sin(uv.y*70.+time*55.)*.012,0.);col=tape(tScene,r,1.);
   float bars=step(.92,fract(uv.y*4.-time*3.1));col=mix(col,vec3(h21(gl_FragCoord.xy+time)),bars*.85);
   col=mix(col,col*vec3(.8,.9,1.15),.5);
  }
  if(hiccup>0.){float s=floor(gl_FragCoord.y/12.);if(h21(vec2(s,floor(time*40.)))<hiccup)col=tape(tHold,uv+vec2(.03*(h11(s)-.5),0.),1.);}
 }
 if(sOn>0.){
  float sl=floor(gl_FragCoord.y/(8.+36.*h11(floor(time*18.))));
  if(h21(vec2(sl,floor(time*30.)))<sStut*.6*A)col=texture2D(tHold,uv+vec2(.025*(h11(sl)-.5),0.)).rgb;
  float sp=sSide*.04*A;
  if(sp>.002){col.r=texture2D(tScene,uv+vec2(sp,0.)).r;col.b=texture2D(tScene,uv-vec2(sp,0.)).b;}
  float lv=mix(40.,3.,clamp(sFlat*A*1.2,0.,1.));col=floor(col*lv+.5)/lv;
  col=clamp((col-.5)*(1.+A*.95)+.5+A*.07,0.,1.);
  col+=step(1.-sAir*A*.13,h21(vec2(floor(gl_FragCoord.y),frame)))*.85;
  float b=sBurst*A;col=mix(col,1.-col,step(.6,b)*step(.45,h11(frame*1.7)));col+=b*.3;
  col*=clamp(1.-sDrop*2.6,0.,1.);col+=sDrop*step(.92,h21(gl_FragCoord.xy*.5+frame))*.75;
 }
 if(trap>0.){
  // Decomposition inside a VHS field: the picture is taken apart block by block.
  vec2 u=vUv;u.y=fract(u.y+roll);
  float lt=floor(gl_FragCoord.y/2.);u.x+=(h21(vec2(lt,floor(time*60.)))-.5)*aud*.09*(.25+dis);
  float bs=floor(mix(8.,56.,dis*dis));vec2 blk=floor(gl_FragCoord.xy/bs);
  float hb=h21(blk+floor(time*mix(2.,16.,aud))),moved=step(1.-mb,hb),colh=h11(blk.x*3.17+11.);
  vec2 mv=(vec2(h21(blk+1.3),h21(blk+7.1))-.5)*.22*mb;
  u.y+=melt*colh*.35*smoothstep(0.,1.,u.y)+collapse*collapse*(.15+1.6*colh);
  vec2 u2=u+mv*moved;
  vec3 c=texture2D(tScene,clamp(u2,0.,1.)).rgb,p=texture2D(tPrev,fract(u2+mv*.5)).rgb;
  c=mix(c,p,clamp(moved*.85+dis*.35,0.,.92));
  if(hb>1.-mb*.3)c=c.brg;
  if(hb<mb*.06)c=vec3(0.);
  float lv=mix(48.,4.,dis);c=floor(c*lv+.5)/lv;
  c=clamp((c-.5)*(1.+aud*.8)+.5,0.,1.);
  c+=step(.985-aud*.03*dis,h21(vec2(lt,frame)))*.7;
  if(u2.y>1.||u2.y<0.)c=texture2D(tPrev,fract(u2)).rgb*.55;
  if(off>0.){vec2 q=vUv-.5;float sy=mix(1.,.004,smoothstep(0.,.45,off)),sx=mix(1.,.002,smoothstep(.45,.85,off));
   if(abs(q.y)>.5*sy||abs(q.x)>.5*sx)c=vec3(0.);else c=mix(c,vec3(1.),smoothstep(0.,.5,off));if(off>.93)c=vec3(0.);}
  col=mix(col,c,blend);
 }
 if(nan>0.){vec2 cell=floor(gl_FragCoord.xy/16.),cc=(cell*16.+8.)/res;float d=length((cc-nanC)*vec2(res.x/res.y,1.)),hh=h21(cell+nanSeed);
  if(d<nan*(.2+.95*hh)&&hh>.16)col=vec3(0.);
  vec2 c2=nanC+vec2(.31,-.22);float d2=length((cc-c2)*vec2(res.x/res.y,1.));if(d2<nan*.45*hh&&hh>.4)col=vec3(0.);}
 if(hom>0.&&useDepth>.5){float dd=texture2D(tDepth,vUv).r;if(dd>.99999)col=mix(col,texture2D(tPrev,vUv).rgb,hom);}
 gl_FragColor=vec4(col,1.);
}`;
const MASK_V=`varying vec3 vLocal;void main(){vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const MASK_F=`precision highp float;uniform sampler2D tDepth;uniform vec2 res;uniform float useDepth,time,seed;varying vec3 vLocal;
${COMMON}
void main(){
 if(useDepth>.5){float d=texture2D(tDepth,gl_FragCoord.xy/res).r;if(gl_FragCoord.z>d+.00002)discard;}
 vec2 blk=floor(gl_FragCoord.xy/8.);float edge=min(min(.5-abs(vLocal.x),.5-abs(vLocal.y)),.5-abs(vLocal.z));
 float rag=h21(blk+floor(time*12.)+seed);
 if(edge<.06&&rag<.5)discard;
 gl_FragColor=vec4(.9,0.,0.,1.);
}`;
const COPY_F=`precision highp float;uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}`;
const OUT_F=`precision highp float;uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=linearToOutputTexel(texture2D(t,vUv));}`;

function decode(b64){const s=atob(b64),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a;}

function create({THREE,renderer,features}){
 const quadGeo=new THREE.PlaneGeometry(2,2),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),qs=new THREE.Scene(),quad=new THREE.Mesh(quadGeo);quad.frustumCulled=false;qs.add(quad);
 const size=new THREE.Vector2();renderer.getDrawingBufferSize(size);
 const mk=(w,h,depth)=>{const t=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:!!depth});if(depth){t.depthTexture=new THREE.DepthTexture(w,h);t.depthTexture.type=THREE.UnsignedIntType;}return t;};
 let W=size.x,H=size.y;
 const rt={scene:mk(W,H,true),mask:mk(W>>1,H>>1,false),hold:mk(W,H,false),a:mk(W,H,false),b:mk(W,H,false)};
 // Scream features.
 const F=features,feat={};let wave=null,waveRows=1;
 if(F){for(const k of['amp','air','flat','comb','side','low','drop','stut','burst'])feat[k]=decode(F[k]);const w=decode(F.wave);waveRows=Math.ceil(w.length/256);const data=new Uint8Array(256*waveRows*4);for(let i=0;i<w.length;i++){data[i*4]=data[i*4+1]=data[i*4+2]=w[i];data[i*4+3]=255;}
  wave=new THREE.DataTexture(data,256,waveRows,THREE.RGBAFormat);wave.needsUpdate=true;feat.n=w.length;}
 const U={tScene:{value:rt.scene.texture},tMask:{value:rt.mask.texture},tPrev:{value:rt.a.texture},tHold:{value:rt.hold.texture},tDepth:{value:rt.scene.depthTexture},tWave:{value:wave},
  res:{value:new THREE.Vector2(W,H)},time:{value:0},frame:{value:0},vhsFull:{value:0},paused:{value:0},rew:{value:0},zoneAmt:{value:1},hiccup:{value:0},
  sOn:{value:0},sAmp:{value:0},sAir:{value:0},sFlat:{value:0},sComb:{value:0},sSide:{value:0},sLow:{value:0},sDrop:{value:0},sStut:{value:0},sBurst:{value:0},waveT:{value:0},waveN:{value:feat.n||1},waveRows:{value:waveRows},
  nan:{value:0},nanSeed:{value:0},nanC:{value:new THREE.Vector2(.5,.5)},hom:{value:0},useDepth:{value:1},
  trap:{value:0},dis:{value:0},mb:{value:0},melt:{value:0},roll:{value:0},collapse:{value:0},off:{value:0},aud:{value:0},blend:{value:1}};
 const composite=new THREE.ShaderMaterial({uniforms:U,vertexShader:VERT,fragmentShader:COMPOSITE,depthTest:false,depthWrite:false});
 const copy=new THREE.ShaderMaterial({uniforms:{t:{value:null}},vertexShader:VERT,fragmentShader:COPY_F,depthTest:false,depthWrite:false});
 const out=new THREE.ShaderMaterial({uniforms:{t:{value:null}},vertexShader:VERT,fragmentShader:OUT_F,depthTest:false,depthWrite:false});
 // Zone mask: boxes tested against the scene depth.
 const maskScene=new THREE.Scene(),MU={tDepth:{value:rt.scene.depthTexture},res:{value:new THREE.Vector2(W>>1,H>>1)},useDepth:{value:1},time:{value:0},seed:{value:0}};
 const boxGeo=new THREE.BoxGeometry(1,1,1),pool=[];
 for(let i=0;i<24;i++){const m=new THREE.Mesh(boxGeo,new THREE.ShaderMaterial({uniforms:{...MU,seed:{value:i*17.3}},vertexShader:MASK_V,fragmentShader:MASK_F,side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:false}));m.visible=false;m.frustumCulled=false;maskScene.add(m);pool.push(m);}
 const S={frame:0,time:0,holdEvery:8,scream:null,nan:null,hom:0,homTarget:0,trap:null};
 function resize(){renderer.getDrawingBufferSize(size);if(size.x===W&&size.y===H)return;W=size.x;H=size.y;rt.scene.setSize(W,H);rt.scene.depthTexture.image.width=W;rt.scene.depthTexture.image.height=H;rt.mask.setSize(W>>1,H>>1);rt.hold.setSize(W,H);rt.a.setSize(W,H);rt.b.setSize(W,H);U.res.value.set(W,H);for(const m of pool)m.material.uniforms.res.value.set(W>>1,H>>1);}
 function blit(src,dst,mat=copy){mat.uniforms.t.value=src.texture;quad.material=mat;renderer.setRenderTarget(dst);renderer.render(qs,cam);}
 function sceneTarget(){resize();return rt.scene;}
 function triggerScream(){S.scream={t:0};}
 function setTrap(v){S.trap=v;}
 function triggerNaN(){S.nan={t:0,dur:1.6+Math.random()*1.8,c:[.2+Math.random()*.6,.2+Math.random()*.6],seed:Math.random()*100};}
 function screamValues(t){const fps=F.fps,i=Math.min(F.frames-1,Math.max(0,Math.floor(t*fps))),g=k=>feat[k][i]/255;return{amp:g('amp'),air:g('air'),flat:g('flat'),comb:g('comb'),side:g('side'),low:g('low'),drop:g('drop'),stut:g('stut'),burst:g('burst')};}
 // state: {camera, zones:[boxes], useDepth, paused, rew, inside, hiccup, screamTime}
 function render(dt,st){
  S.frame++;S.time+=dt;U.time.value=S.time;U.frame.value=S.frame;
  // Zone mask.
  let n=0;
  if(st.zones&&st.camera){for(const z of st.zones){if(n>=pool.length)break;const m=pool[n++];m.visible=true;m.position.set((z.x0+z.x1)/2,(z.y0+z.y1)/2,(z.z0+z.z1)/2);m.scale.set(z.x1-z.x0,z.y1-z.y0,z.z1-z.z0);m.material.uniforms.useDepth.value=st.useDepth?1:0;m.material.uniforms.time.value=S.time;}}
  for(let i=n;i<pool.length;i++)pool[i].visible=false;
  renderer.setRenderTarget(rt.mask);renderer.setClearColor(0x000000,1);renderer.clear(true,true,true);if(n)renderer.render(maskScene,st.camera);
  // Held frame: a stuttering copy of the scene, frozen while paused.
  const scr=S.scream&&S.scream.t<F.dur;
  if(st.grabHold||(!st.paused&&S.frame%(scr?3:S.holdEvery)===0)){blit(rt.scene,rt.hold);S.holdEvery=5+Math.floor(Math.random()*11);}
  // Scream.
  if(S.scream){S.scream.t=st.screamTime!=null?st.screamTime:S.scream.t+dt;if(S.scream.t>=F.dur)S.scream=null;}
  if(S.scream){const v=screamValues(S.scream.t);U.sOn.value=1;U.sAmp.value=v.amp;U.sAir.value=v.air;U.sFlat.value=v.flat;U.sComb.value=v.comb;U.sSide.value=v.side;U.sLow.value=v.low;U.sDrop.value=v.drop;U.sStut.value=v.stut;U.sBurst.value=v.burst;U.waveT.value=S.scream.t;}else U.sOn.value=0;
  // NaN.
  if(S.nan){S.nan.t+=dt;const k=S.nan.t/S.nan.dur;U.nan.value=k<1?Math.min(1,k*3)*(k<.7?1:1-(k-.7)/.3)*1.1:0;U.nanC.value.set(S.nan.c[0],S.nan.c[1]);U.nanSeed.value=S.nan.seed;if(k>=1)S.nan=null;}else U.nan.value=0;
  S.hom+=(st.hom-S.hom)*Math.min(1,dt*1.5);U.hom.value=S.hom>.01?S.hom*.965:0;
  const tr=S.trap;U.trap.value=tr?tr.trap:0;U.blend.value=1;if(tr){U.dis.value=tr.dis;U.mb.value=tr.mb;U.melt.value=tr.melt;U.roll.value=tr.roll;U.collapse.value=tr.collapse;U.off.value=tr.off;U.aud.value=tr.aud;}
  // v122: the creep (st.creep 0..1, game.js: from five to ten minutes in the town): the same decomposition as in a
  // field, laid over the live picture more and more, with the old tape under it, until nothing is left to see.
  const cr=!tr&&st.creep>0?Math.min(1,st.creep):0;
  if(cr){S.creepRoll=((S.creepRoll||0)+dt*cr*cr*cr*.35)%1;U.trap.value=1;U.blend.value=Math.min(1,cr*1.1);U.dis.value=Math.pow(cr,1.6)*.95;U.mb.value=Math.min(.95,.04+cr*cr*.85);U.melt.value=Math.max(0,(cr-.45)/.55)*.8;U.roll.value=S.creepRoll;U.collapse.value=Math.max(0,(cr-.82)/.18)*.7;U.off.value=0;U.aud.value=.15+cr*.85;}
  U.useDepth.value=st.useDepth?1:0;U.vhsFull.value=st.inside||(tr&&tr.trap)?.85:cr?.85*Math.min(1,cr*1.3):0;U.paused.value=st.paused||(tr&&tr.paused)?1:0;U.rew.value=st.rew?1:0;U.hiccup.value=st.hiccup||0;
  const prev=rt.a,next=rt.b;U.tPrev.value=prev.texture;
  quad.material=composite;renderer.setRenderTarget(next);renderer.render(qs,cam);
  blit(next,null,out);rt.a=next;rt.b=prev;
 }
 return{sceneTarget,render,triggerScream,triggerNaN,setTrap,get screaming(){return !!S.scream;},get state(){return S;},rt};
}
root.NovaSunnyGore={create};
})(window);
