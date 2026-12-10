/* Unreal Nova 2000 · Taevatee. What standing at 13 000 m sounds like, synthesised.
   Air at a fifth of sea level density: everything a solid radiates arrives about 7 dB weaker, nothing reflects, nothing answers.
   The wind is smooth and makes noise only where it meets something: the listener's ears and the joints between the slabs.
   Each slab hangs free and rings at its bending modes when stepped on. In the fall the airflow at the ears is everything. */
(() => {
'use strict';
const THIN=.44,C_SOUND=295,SLOT_HZ=736,SLAB_HZ=[72.7,200.4,392.9];
function hash(n){let h=Math.imul(n|0,374761393)^0x9e3779b9;h=Math.imul(h^h>>>13,1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
const sm=t=>t*t*(3-2*t),vn=(x,s)=>{const i=Math.floor(x),f=sm(x-i);return hash(i*7919+s)*(1-f)+hash((i+1)*7919+s)*f;};
function create(){
 let ctx=null,master,white,ears=[],slots=[],slotBus,breathGain,breathFilter,flutter,time=0,breath={phase:0,t:0,next:1.2,effort:0};
 const now=()=>ctx.currentTime;
 function noise(seconds,kind){
  const n=Math.floor(ctx.sampleRate*seconds),b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);let b0=0,b1=0,b2=0,last=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;
   if(kind==='brown'){last=(last+.02*w)/1.02;d[i]=last*3.2;}
   else if(kind==='pink'){b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;d[i]=(b0+b1+b2+w*.1848)*.22;}
   else d[i]=w;}
  return b;
 }
 const loop=buffer=>{const s=ctx.createBufferSource();s.buffer=buffer;s.loop=true;s.start(0,Math.random()*buffer.duration*.9);return s;};
 const filter=(type,freq,q)=>{const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;return f;};
 const gain=v=>{const g=ctx.createGain();g.gain.value=v;return g;};
 function start(context){
  if(ctx){if(ctx.state==='suspended'&&ctx.resume)ctx.resume();return;}
  const AC=window.AudioContext||window.webkitAudioContext;if(!context&&!AC)return;ctx=context||new AC();
  const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-9;limiter.knee.value=8;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.2;
  master=gain(.9);master.connect(limiter).connect(ctx.destination);
  white=noise(3,'white');
  // airflow at each ear: its own turbulence, so the two sides never agree
  flutter=ctx.createOscillator();flutter.type='triangle';flutter.frequency.value=17;flutter.start();
  for(let i=0;i<2;i++){
   const pan=ctx.createStereoPanner();pan.pan.value=i?.86:-.86;pan.connect(master);
   const low=loop(noise(7,'brown')),hp=filter('highpass',26,.6),lp=filter('lowpass',300,.5),gLow=gain(0);low.connect(hp).connect(lp).connect(gLow).connect(pan);
   const mid=loop(noise(5,'pink')),bp=filter('bandpass',1700,.45),gHiss=gain(0);mid.connect(bp).connect(gHiss).connect(pan);
   const fb=filter('bandpass',1100,.7),fm=gain(.5),gFlut=gain(0),depth=gain(.5);mid.connect(fb).connect(fm).connect(gFlut).connect(pan);flutter.connect(depth).connect(fm.gain);
   ears.push({pan,lp,bp,gLow,gHiss,gFlut});
  }
  // joints between the slabs: wind across a 12 mm slot, 18 cm deep, open at both ends
  slotBus=gain(1);slotBus.connect(master);
  for(let j=0;j<3;j++){
   const src=loop(white),bp=filter('bandpass',SLOT_HZ,85),g=gain(0),pan=ctx.createStereoPanner(),osc=ctx.createOscillator(),og=gain(.012);
   osc.type='sine';osc.frequency.value=SLOT_HZ;osc.start();src.connect(bp).connect(g);osc.connect(og).connect(g);g.connect(pan).connect(slotBus);
   slots.push({bp,g,pan,osc,detune:[-.021,0,.017][j]});
  }
  breathFilter=filter('bandpass',1200,.7);breathGain=gain(0);loop(noise(4,'pink')).connect(breathFilter).connect(breathGain).connect(master);
 }
 const set=(param,v,t=.1)=>param.setTargetAtTime(v,now(),t);
 /* s: right (head right vector, world), rel (air velocity relative to the head, m/s), rho (kg/m3), mode, pathDist (m), yawRel (head yaw against the path),
    running, breath (bool), on (bool) */
 function update(dt,s){
  if(!ctx)return;time+=dt;
  const on=s.on?1:0,v=Math.hypot(s.rel[0],s.rel[1],s.rel[2]),q=.5*s.rho*v*v,falling=s.mode==='fall';
  const ux=v>.01?-s.rel[0]/v:0,uy=v>.01?-s.rel[1]/v:0,uz=v>.01?-s.rel[2]/v:0,side=s.right[0]*ux+s.right[1]*uy+s.right[2]*uz;
  const level=Math.pow(q/104,.55)*(falling?1:1.9),cut=120+6.2*v;
  for(let i=0;i<2;i++){
   const e=ears[i],ex=i?side:-side,face=ex>0?.45+.55*Math.pow(ex,.6):.45*(1+.35*ex),wob=.82+.36*vn(time*.31,11+i*5)*vn(time*1.7,23+i*5)*2;
   const a=on*level*face*wob;
   set(e.gLow.gain,.2*a,.18);set(e.lp.frequency,cut*(ex>0?1:.72),.3);
   set(e.gHiss.gain,.022*a*Math.min(2.5,v/28)*(1.25-.5*Math.min(1,s.rho/1.225)),.18);set(e.bp.frequency,900+34*v,.3);
   set(e.gFlut.gain,falling?on*.05*level*(.7+.6*vn(time*.9,41+i)):0,.25);
  }
  set(flutter.frequency,falling?13+v*.07+4*vn(time*.6,3):17,.3);
  // slot tones lock in when the shear layer over the joint matches the pipe, and wander with the wind
  const st=.45*v/.012,lock=Math.exp(-Math.pow((st-SLOT_HZ)/520,2)),near=Math.exp(-Math.max(0,s.pathDist)/14)*(falling?0:1),blow=Math.min(1,v/9);
  for(let j=0;j<3;j++){
   const sl=slots[j],f=SLOT_HZ*(1+sl.detune)*(1+.02*Math.max(-1,Math.min(1,(st-SLOT_HZ)/700))),env=Math.pow(vn(time*.11+j*3.3,60+j),2.2)*(.35+.65*vn(time*.53,70+j));
   set(sl.bp.frequency,f,.4);set(sl.osc.frequency,f,.4);set(sl.g.gain,on*near*blow*(.2+.8*lock)*env*3.0*THIN,.5);
   set(sl.pan.pan,Math.max(-1,Math.min(1,Math.sin(s.yawRel)*[.75,0,-.75][j])),.3);
  }
  // own breath: the nearest sound there is
  breath.effort+=((s.running?1:0)-breath.effort)*(1-Math.exp(-dt*(s.running?.25:.12)));
  breath.t+=dt;
  if(breath.t>=breath.next){
   breath.t=0;const inh=breath.phase===0,e=breath.effort,dur=(inh?1.25:1.6)*(1-.4*e),peak=on&&s.breath&&!falling?(inh?.055:.044)*(1+1.6*e):0,t=now();
   breathFilter.frequency.setTargetAtTime(inh?1500:720,t,.05);
   breathGain.gain.cancelScheduledValues(t);breathGain.gain.setValueAtTime(0,t);breathGain.gain.linearRampToValueAtTime(peak,t+dur*.38);breathGain.gain.linearRampToValueAtTime(0,t+dur);
   breath.next=dur+(inh?.12:.55*(1-.6*e));breath.phase=inh?1:0;
  }
 }
 function burst(dur,freq,q,g,type='bandpass',delay=0,pan=0){
  const t=now()+delay,s=ctx.createBufferSource();s.buffer=white;s.loop=true;const f=filter(type,freq,q),a=gain(0),p=ctx.createStereoPanner();p.pan.value=pan;
  a.gain.setValueAtTime(g,t);a.gain.exponentialRampToValueAtTime(.0006,t+dur);s.connect(f).connect(a).connect(p).connect(master);s.start(t,Math.random()*2.5);s.stop(t+dur+.02);
 }
 function tone(freq,dur,g,bend=1,pan=0){
  const t=now(),o=ctx.createOscillator(),a=gain(0),p=ctx.createStereoPanner();p.pan.value=pan;o.frequency.setValueAtTime(freq,t);if(bend!==1)o.frequency.exponentialRampToValueAtTime(freq*bend,t+dur);
  a.gain.setValueAtTime(g,t);a.gain.exponentialRampToValueAtTime(.0005,t+dur);o.connect(a).connect(p).connect(master);o.start(t);o.stop(t+dur+.02);
 }
 /* along: position on the slab from 0 to 1, slab: its number. Dry: there is no surface anywhere to send the step back. */
 function step(along,slab,run,weight=1){
  if(!ctx)return;const v=(run?1.3:1)*weight*1.8,j=.92+Math.random()*.16,pan=(Math.random()-.5)*.24,x=along-.5;
  burst(.02,2500*j,1.3,.2*v*THIN,'bandpass',0,pan);burst(.055,820*j,.9,.11*v*THIN,'bandpass',0,pan);
  for(let i=0;i<3;i++)burst(.007,4200+Math.random()*3200,2.5,.05*v*THIN,'bandpass',.012+Math.random()*.06,pan);
  tone(62*j,.075,.15*v,.72,pan);
  const d=1+.012*(hash(slab)-.5),m1=Math.abs(Math.cos(2*Math.PI*x*.905)),m2=Math.abs(Math.sin(2*Math.PI*x*1.36)),m3=Math.abs(Math.cos(2*Math.PI*x*1.86));
  tone(SLAB_HZ[0]*d,.95,.085*v*m1*THIN,1,pan);tone(SLAB_HZ[1]*d,.5,.05*v*m2*THIN,1,pan);tone(SLAB_HZ[2]*d,.26,.022*v*m3*THIN,1,pan);
 }
 function land(along,slab){step(along,slab,true,1.9);}
 function impact(water){
  if(!ctx)return;for(const e of ears){set(e.gLow.gain,0,.008);set(e.gHiss.gain,0,.008);set(e.gFlut.gain,0,.008);}
  for(const sl of slots)set(sl.g.gain,0,.01);breathGain.gain.cancelScheduledValues(now());breathGain.gain.setValueAtTime(0,now());
  if(water){burst(1.4,700,.5,1.1,'lowpass');burst(.9,3000,.6,.5,'highpass');tone(55,.5,.8,.5);}
  else{tone(48,.5,1.2,.45);burst(.35,220,.6,1.3,'lowpass');burst(.12,1800,.7,.6);}
 }
 // Unreal Nova 2000 v122: the game's WORLD volume.
 function volume(v){if(master)master.gain.setTargetAtTime(.9*Math.max(0,v),ctx.currentTime,.1);}
 return{start,update,step,land,impact,volume,get ready(){return!!ctx;},get context(){return ctx;}};
}
window.NovaHoeheTon={create,SLOT_HZ,SLAB_HZ};
})();
