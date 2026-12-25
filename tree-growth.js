/* v130: grown trees. Until v129 every species was one model with a dead straight stem, turned and
   scaled. Now each species has several forms, each grown from its own seed:
    - the stem bends in long and short waves, sweeps up from the ground, turns off where a leader was
      lost, and forks (or stands in two or three stems from one root collar);
    - uneven root spurs, an uneven cross-section, burls;
    - curved, tapering limbs that carry the bough pictures along their length (old: every bough stuck
      in the axis of the stem on a straight stick);
    - bare, broken snags under the crown of the conifers.
   grow(id,form) returns the skeleton in plain numbers (height of the tree = 1, foot at 0,0,0), mesh()
   turns it into the bark and bough geometry for the near and the far stage. Both stages come from the
   same skeleton, so a tree keeps its shape when the stage changes.
   The foot stays where the population put it: up to eye height the stem never leaves the circle that
   the collision keeps free (REACH), so nobody walks through a bent trunk. */
(() => {
'use strict';
const TAU=Math.PI*2,EYE=.095,REACH=.021;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];},distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const heading=(az,el)=>[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const hash=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};

/* The habit of each species. wave: strength of the long, middle and short bends (share of the height).
   Forms: bend = factor on the waves, sweep = foot swings out and rises again, kinks = [height, slope],
   fork = [height, spread, reach] of a second stem, low = start of the crown, girth = factor on the
   radius, big = one heavy side limb below the crown at that height. */
const habits={
 'pinus-sylvestris':{radius:.023,wave:[.044,.021,.0045],limbs:12,cards:4,snags:7,burls:1,
  width:f=>.43*(1-.52*f),rise:f=>mix(.02,.85,f),sag:.30,lift:.62,roll:1.05,reach:.44,card:.60,droop:.05,limb:.0068,tint:[.70,.55,.44],
  forms:[
   {bend:1.05,low:.53,girth:.92},
   {bend:.75,kinks:[[.27,.24],[.55,-.16]],low:.56,girth:1},
   {bend:.85,fork:[.36,.15,.95],low:.55,girth:1.02},
   {bend:.8,sweep:.034,kinks:[[.44,.13]],low:.58,girth:.86},
   {bend:.42,low:.60,girth:.74},
   {bend:1.45,kinks:[[.19,-.20],[.38,.25]],big:.34,low:.50,girth:.96}]},
 'picea-abies':{radius:.021,wave:[.014,.007,.0022],limbs:25,cards:2,snags:7,burls:0,
  width:f=>.40*(1-.86*f)+.015,rise:f=>mix(-.12,.55,f),sag:.34,lift:.62,roll:.62,reach:.42,card:.80,droop:.11,limb:.0042,tint:[.66,.60,.54],
  forms:[
   {bend:1,sweep:.012,low:.12,girth:.95},
   {bend:1.7,low:.17,girth:.82},
   {bend:1.2,fork:[.52,.055,.86],low:.13,girth:1}]},
 'betula-pendula':{radius:.015,wave:[.050,.017,.004],limbs:13,cards:3,snags:2,burls:1,
  width:f=>.42*(.44+Math.sin(f*Math.PI)*.60),rise:f=>mix(.62,1.12,f),sag:-.10,lift:-1.25,roll:.55,reach:.50,card:.62,droop:.15,limb:.0046,tint:[.40,.33,.29],
  forms:[
   {bend:1.25,low:.36,girth:.95},
   {bend:.8,fork:[.035,.135,.93],low:.35,girth:1},
   {bend:.8,kinks:[[.24,.22],[.47,-.15]],low:.37,girth:.9},
   {bend:.9,sweep:.034,low:.34,girth:.86},
   {bend:1,fork:[.31,.11,.95],low:.40,girth:.9}]},
 'betula-pubescens':{radius:.015,wave:[.043,.022,.005],limbs:12,cards:3,snags:3,burls:1,
  width:f=>.38*(.46+Math.sin(f*Math.PI)*.58),rise:f=>mix(.55,1.10,f),sag:-.04,lift:-.62,roll:.70,reach:.50,card:.64,droop:.09,limb:.0044,tint:[.42,.35,.31],
  forms:[
   {bend:1.35,low:.34,girth:.9},
   {bend:.8,fork:[.03,.12,.90],fork2:[.045,.15,.80],low:.34,girth:1},
   {bend:1,kinks:[[.17,.24],[.36,-.21]],low:.36,girth:.88},
   {bend:.9,sweep:.032,fork:[.42,.10,.94],low:.36,girth:.92}]},
 'populus-tremula':{radius:.015,wave:[.036,.015,.0035],limbs:12,cards:3,snags:3,burls:1,
  width:f=>.35*(.44+Math.sin(f*Math.PI)*.62),rise:f=>mix(.42,1.05,f),sag:.08,lift:.20,roll:.80,reach:.50,card:.62,droop:.05,limb:.0048,tint:[.62,.60,.54],
  forms:[
   {bend:1.2,low:.42,girth:1},
   {bend:.9,kinks:[[.31,.19]],fork:[.50,.10,.96],low:.45,girth:1.05},
   {bend:1.05,sweep:.030,low:.40,girth:.9}]},
 'salix-caprea':{radius:.015,wave:[.060,.028,.006],limbs:12,cards:3,snags:3,burls:2,
  width:f=>.42*(.46+Math.sin(f*Math.PI)*.58),rise:f=>mix(.35,1.0,f),sag:.05,lift:.25,roll:.85,reach:.50,card:.62,droop:.06,limb:.0054,tint:[.66,.62,.54],
  forms:[
   {bend:1.1,fork:[.05,.19,.92],low:.28,girth:1.05},
   {bend:1.2,kinks:[[.16,-.17],[.38,.22]],fork:[.33,.15,.9],low:.30,girth:1},
   {bend:.75,fork:[.03,.15,.95],fork2:[.05,.17,.84],low:.27,girth:1.05}]},
 'sorbus-aucuparia':{radius:.015,wave:[.050,.023,.005],limbs:12,cards:3,snags:2,burls:1,
  width:f=>.41*(.46+Math.sin(f*Math.PI)*.58),rise:f=>mix(.50,1.08,f),sag:.04,lift:-.35,roll:.72,reach:.50,card:.62,droop:.08,limb:.0044,tint:[.62,.58,.52],
  forms:[
   {bend:1.2,low:.34,girth:.95},
   {bend:.9,fork:[.035,.15,.93],low:.36,girth:1},
   {bend:.9,kinks:[[.21,.25],[.42,-.18]],low:.35,girth:.92}]}
};
const formCount=id=>habits[id]?.forms.length||0;

/* The way of a stem: sideways offset over the height, both in shares of the height of the tree. */
function wayOf(random,habit,form,strength=1){
 const parts=[],spin=(random()-.5)*2.2,bands=[[.42,.72],[1.15,1.85],[2.6,3.6]];
 for(const [i,[f0,f1]]of bands.entries()){
  // Two crossing swings per band: the stem winds in space and never lies in one plane.
  const turn=random()*TAU;
  for(const [side,share]of [[0,1],[Math.PI/2,.55]])parts.push({a:habit.wave[i]*form.bend*strength*share*(.8+random()*.4),f:mix(f0,f1,random()),p:random()*TAU,turn:turn+side});
 }
 const kinks=(form.kinks||[]).map(([y,slope])=>({y,slope:slope*strength,turn:random()*.7-.35,length:.13+random()*.05}));
 const lead=random()*TAU,sweep=(form.sweep||0)*strength;
 const soft=(y,k)=>{const w=.011,t=(y-k)/w;return t>30?y-k:w*Math.log(1+Math.exp(t));};
 const raw=y=>{let x=0,z=0;
  for(const w of parts){const s=w.a*(Math.sin(TAU*w.f*y+w.p)-Math.sin(w.p)),t=w.turn+spin*y;x+=Math.sin(t)*s;z+=Math.cos(t)*s;}
  for(const k of kinks){const u=soft(y,k.y),s=k.slope*k.length*(1-Math.exp(-u/k.length));x+=Math.sin(lead+k.turn)*s;z+=Math.cos(lead+k.turn)*s;}
  if(sweep){const s=sweep*(1-Math.exp(-Math.max(-.02,y)/.085));x+=Math.sin(lead+2.4)*s;z+=Math.cos(lead+2.4)*s;}
  return[x,z];};
 // Up to eye height the stem stays inside the circle the collision keeps free.
 let far=0;for(let y=.01;y<=EYE;y+=.0085){const o=raw(y);far=Math.max(far,Math.hypot(o[0],o[1]));}
 const hold=far>REACH?REACH/far:1;
 return y=>{const o=raw(y),k=hold===1?1:mix(hold,1,smooth(EYE*.8,.30,y));return[o[0]*k,o[1]*k];};
}
function grow(id,index=0){
 const habit=habits[id];if(!habit)return null;
 const at=((index%habit.forms.length)+habit.forms.length)%habit.forms.length,form=habit.forms[at],random=rng(hash(id)+at*7919+130);
 const base=habit.radius*form.girth,taper=y=>{const f=Math.max(0,y);return f<=.76?mix(base,base*.36,Math.pow(f/.76,.92)):mix(base*.36,.0011,(f-.76)/.24);};
 const stems=[],limbs=[],boughs=[],snags=[];
 const way=wayOf(random,habit,form),noise=[random()*TAU,random()*TAU];
 const forks=[form.fork,form.fork2].filter(Boolean),split=forks.length?forks[0][0]:2;
 // After a fork both stems share the wood of the old one.
 const share=y=>forks.reduce((r,[k])=>r*mix(1,.80,smooth(k-.02,k+.10,y)),1);
 const main={y0:0,y1:1,at:y=>{const o=way(y);return[o[0],y,o[1]];},radius:y=>taper(y)*share(y)*(1+.045*Math.sin(y*19+noise[0])+.03*Math.sin(y*43+noise[1]))};
 // Where the second stem leaves to one side, the first one gives way a little to the other.
 // A fork near the ground opens slowly, so both stems keep inside the free circle.
 const open=(k,y)=>k<.1?mix(.62,1,smooth(EYE*.8,.30,y)):1,leave=random()*TAU,away=forks.length?forks[0][1]*.42:0;
 if(away){const own=main.at;main.at=y=>{const p=own(y),t=clamp((y-split)/(1-split),0,1),g=away*(1-Math.pow(1-t,2.4))*open(split,y);return[p[0]-Math.sin(leave)*g,y,p[2]-Math.cos(leave)*g];};}
 stems.push(main);
 for(const [n,[k,spread,top]]of forks.entries()){
  const turn=leave+(n?2.0+random()*.6:0),own=wayOf(random,habit,{bend:form.bend*.8},.75),from=main.at(k),o0=own(k),part=n?.62:.80;
  stems.push({y0:k,y1:top,fork:true,
   at:y=>{const t=clamp((y-k)/(top-k),0,1),g=spread*(1-Math.pow(1-t,2.4))*open(k,y),o=own(y),w=smooth(k,k+.14,y);return[from[0]+Math.sin(turn)*g+(o[0]-o0[0])*w,y,from[2]+Math.cos(turn)*g+(o[1]-o0[1])*w];},
   radius:y=>{const t=(y-k)/(top-k);return Math.max(.0011,main.radius(k)*part*Math.pow(clamp(1-t,0,1),.78)*(1+.04*Math.sin(y*23+noise[1])));}});
 }
 // Root spurs in uneven directions and strengths, burls on some stems.
 const spurs=[],count=4+Math.floor(random()*2),first=random()*TAU;
 for(let i=0;i<count;i++)spurs.push({a:first+i*TAU/count+(random()-.5)*.7,s:.35+random()*.95,w:.30+random()*.20});
 main.section={spurs,lobes:[random()*TAU,random()*TAU,random()*TAU,(random()-.5)*7],burls:[]};
 for(let i=0;i<habit.burls;i++)if(random()<.75)main.section.burls.push({y:.10+random()*.30,a:random()*TAU,h:.011+random()*.008,w:.45+random()*.25,s:.22+random()*.28});

 function limb(stem,y,az,el,length,radius,o={}){
  const n=o.steps||4,points=[],from=stem.at(y);let p=[...from],a=az;const drift=(random()-.5)*(o.wild??.9),sway=random()*TAU;
  points.push([...p]);
  for(let i=1;i<=n;i++){const t=(i-.5)/n;a=az+drift*t+Math.sin(sway+t*5)*(o.sway??.16);const e=el-(o.sag||0)*Math.sin(Math.PI*Math.min(1,t*1.15))+(o.lift||0)*t*t;p=add(p,heading(a,clamp(e,-1.25,1.45)),length/n*(1+(random()-.5)*.24));points.push([...p]);}
  const lines=points.map((_,i)=>{const t=i/n;return radius*(i===0?1.45:1)*Math.pow(1-t*(1-(o.blunt||.22)),.85);});
  const l={points,radii:lines,length};
  l.on=t=>{const s=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(s)),f=s-i;return[mix(points[i][0],points[i+1][0],f),mix(points[i][1],points[i+1][1],f),mix(points[i][2],points[i+1][2],f)];};
  l.way=t=>{const i=Math.min(n-1,Math.floor(clamp(t,0,.999)*n)),d=unit(add(points[i+1],points[i],-1));return{az:Math.atan2(d[0],d[2]),el:Math.asin(clamp(d[1],-1,1))};};
  return l;
 }
 // The painted stem of a bough picture runs about a quarter radian below its horizontal.
 function bough(root,az,el,size,depth,order){boughs.push({root,az,el:el+.24,roll:(random()<.5?-1:1)*(.15+random()*.85)*habit.roll,w:size,h:size*(habit===habits['picea-abies']?.52:.705),droop:habit.droop*(.6+random()*.8),light:mix(.84,1.08,depth)*(.95+random()*.10),order});}
 function dress(l,width,f){
  const n=habit.cards;
  for(let i=0;i<n;i++){
   const end=i===0,t=end?1:mix(.86,.16,(i-.5)/(n-1)+(random()-.5)*.12),way=l.way(t),side=(i%2?1:-1)*(.55+random()*.55),size=width*habit.card*(end?1:.94-.10*(1-t))*(.88+random()*.24);
   bough(l.on(t),way.az+(end?(random()-.5)*.35:side),mix(way.el,end?way.el:way.el*.5,.6)+(random()-.5)*.22,size,end?1:t*.8,i);
  }
 }
 let azimuth=random()*TAU;const crowns=stems.length,all=stems.map((s,i)=>i?.62:1),sum=all.reduce((a,b)=>a+b,0);
 for(const [s,stem]of stems.entries()){
  const low=Math.max(form.low,stem.y0+.14),high=stem.y1-.045,n=Math.max(4,Math.round(habit.limbs*(crowns>1?1.18:1)*all[s]/sum));
  for(let i=0;i<n;i++){
   const f=n>1?i/(n-1):0,y=clamp(mix(low,high,Math.pow(f,.92))+(i&&i<n-1?(random()-.5)*.045:0),low-.02,high);
   azimuth+=2.39996+(random()-.5)*.75;
   const g=clamp((y-form.low)/(.955-form.low),0,1),width=habit.width(g)*(crowns>1?.86:1)*(.80+random()*.40),r=stem.radius(y);
   const l=limb(stem,y,azimuth,habit.rise(g)+(random()-.5)*.30,width*habit.reach,Math.min(habit.limb*(.75+random()*.5),r*.62),{sag:habit.sag,lift:habit.lift});
   limbs.push(l);dress(l,width,g);
  }
  // The leader ends in a tuft of its own.
  const top=stem.at(stem.y1-.03),tuft=habit===habits['picea-abies']?2:3;
  for(let i=0;i<tuft;i++)bough(top,azimuth+i*TAU/tuft+random()*.6,.55+random()*.45,habit.width(1)*(habit===habits['picea-abies']?1.7:.95)*(.85+random()*.3),1,i?2:0);
 }
 if(form.big){ // one old heavy limb under the crown
  const l=limb(main,form.big,azimuth+1.7,.55,.17,main.radius(form.big)*.52,{steps:5,sag:.42,lift:.95,wild:1.5});limbs.push(l);dress(l,.33,.2);
 }
 for(let i=0;i<habit.snags;i++){
  const top=form.low-.02,y=clamp(mix(.15,top,(i+.2+random()*.7)/habit.snags),.13,.7),long=Math.pow(random(),1.6);azimuth+=2.1+random()*1.4;
  if(y>split&&random()<.5)continue;
  // Mostly short stubs, now and then a long dead branch with a side twig; no two broken off alike.
  const l=limb(main,y,azimuth,(random()-.42)*1.15,main.radius(y)+mix(.008,.105,long),mix(.0019,.0042,long)*(habit.radius>.02?1.12:.8)*(.8+random()*.4),{steps:long>.25?4:2,sag:random()*.35,lift:(random()-.35)*.8,wild:.9,sway:.07,blunt:.12+random()*.35});l.snag=true;snags.push(l);
  if(long>.34){const t=.42+random()*.3,from=l.on(t),way=l.way(t),side=limb({at:()=>from},y,way.az+(random()<.5?-1:1)*(.5+random()*.5),way.el+(random()-.5)*.6,.018+random()*.030,l.radii[2]*.55,{steps:2,wild:.8,sway:.07,blunt:.2});side.snag=true;snags.push(side);}
 }
 return{id,form:at,habit,stems,limbs,snags,boughs,wood:main.section};
}

/* ---- geometry ---- */
class Sheet{
 constructor(){this.p=[];this.n=[];this.t=[];this.c=[];this.i=[];}
 get size(){return this.p.length/3;}
 finish(THREE){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(this.n),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(this.t),2));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(this.c),3));g.setIndex(this.size>65535?new THREE.BufferAttribute(new Uint32Array(this.i),1):new THREE.BufferAttribute(new Uint16Array(this.i),1));g.computeBoundingSphere();return g;}
}
// A tube along points. Frames are carried along (no twist), the bark runs on over all rings, the light
// is welded over the seam. section(j,angle) shapes the ring, tint(j) colours it.
function tube(sheet,spec,points,radii,sides,{section=null,tint=null,start=0}={}){
 const rings=points.length,base=sheet.size,ring=[],normal=[];let N=null,length=start;
 for(let j=0;j<rings;j++){
  const T=unit(add(points[Math.min(rings-1,j+1)],points[Math.max(0,j-1)],-1));
  if(!N)N=Math.abs(T[2])>.94?[1,0,0]:[0,0,1];
  N=unit(add(N,T,-dot(N,T)));const B=cross(T,N);if(j)length+=distance(points[j],points[j-1]);
  const col=tint?tint(j):[1,1,1];
  for(let k=0;k<=sides;k++){const a=(k%sides)/sides*TAU,r=radii[j]*(section?section(j,a):1),s=Math.sin(a)*r,c=Math.cos(a)*r;
   ring.push([points[j][0]+B[0]*s+N[0]*c,points[j][1]+B[1]*s+N[1]*c,points[j][2]+B[2]*s+N[2]*c]);normal.push([0,0,0]);
   sheet.t.push(k/sides*spec.wrap,length*18/spec.height);sheet.c.push(col[0],col[1],col[2]);}
 }
 const w=sides+1,face=(a,b,c)=>{const n=cross(add(ring[b],ring[a],-1),add(ring[c],ring[a],-1));for(const v of [a,b,c]){normal[v][0]+=n[0];normal[v][1]+=n[1];normal[v][2]+=n[2];}sheet.i.push(base+a,base+b,base+c);};
 for(let j=0;j<rings-1;j++)for(let k=0;k<sides;k++){const i=j*w+k,n=i+w;face(i,i+1,n);face(i+1,n+1,n);}
 for(let j=0;j<rings;j++){const a=normal[j*w],b=normal[j*w+sides],s=[a[0]+b[0],a[1]+b[1],a[2]+b[2]];normal[j*w]=s;normal[j*w+sides]=s;}
 for(let i=0;i<ring.length;i++){const n=unit(normal[i]);sheet.p.push(...ring[i]);sheet.n.push(...n);}
}
const between=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
function stemInto(sheet,spec,tree,stem,far){
 const levels=[],sides=stem.fork?(far?6:10):far?7:14;
 if(stem.fork){const from=stem.y0-.012,n=far?6:14;for(let i=0;i<=n;i++)levels.push(mix(from,stem.y1,Math.pow(i/n,.9)));}
 else{levels.push(...(far?[-.022,.002,.03,.09]:[-.022,-.004,.005,.014,.027,.045,.07,.10]));const n=far?8:17;for(let i=1;i<=n;i++)levels.push(mix(levels[far?3:7],1,i/n));
  if(!far)for(const b of tree.wood.burls)for(const d of [-1.1,0,1.1])levels.push(b.y+b.h*d);}
 levels.sort((a,b)=>a-b);for(let i=levels.length-1;i>0;i--)if(levels[i]-levels[i-1]<.0035)levels.splice(i,1);
 if(levels[levels.length-1]<stem.y1)levels.push(stem.y1);
 const points=levels.map(y=>{const p=stem.at(Math.max(stem.fork?stem.y0:0,y));p[1]=y;return p;}),radii=levels.map(y=>stem.radius(Math.max(stem.y0,y)));
 const flare=Math.max(.2,spec.flare-1),{spurs,lobes,burls}=tree.wood;
 const section=(j,a)=>{const y=levels[j],f=Math.max(0,y),t=lobes[3]*f;
  let s=1+.050*Math.sin(2*a+lobes[0]+t)+.036*Math.sin(3*a+lobes[1]-t*.7)+(far?0:.026*Math.sin(5*a+lobes[2]+t*.4));
  if(!stem.fork&&f<.2){let spur=0;for(const q of spurs){const d=between(a,q.a)/q.w;spur+=q.s*Math.exp(-d*d);}s*=1+flare*(Math.exp(-f*52)*.55+Math.exp(-f*34)*spur*1.15);}
  if(!stem.fork&&!far)for(const b of burls){const d=between(a,b.a)/b.w,e=(y-b.y)/b.h;s*=1+b.s*Math.exp(-d*d-e*e);}
  return s;};
 const shade=j=>{const s=.85+.15*Math.min(1,Math.max(0,levels[j])/.10),thin=smooth(tree.habit.radius*.42,tree.habit.radius*.12,radii[j])*.8,c=tree.habit.tint;return[s*mix(1,c[0]*1.15,thin),s*mix(1,c[1]*1.15,thin),s*mix(1,c[2]*1.15,thin)];};
 tube(sheet,spec,points,radii,sides,{section,tint:shade,start:levels[0]});
}
function limbInto(sheet,spec,tree,l,far){
 let points=l.points,radii=l.radii;if(far){const m=Math.floor(points.length/2);points=[points[0],points[m],points[points.length-1]];radii=[radii[0],radii[m],radii[radii.length-1]];}
 const c=tree.habit.tint,tint=l.snag?[mix(c[0],.62,.6),mix(c[1],.59,.6),mix(c[2],.55,.6)]:c,reach=points.length-1;
 // The limb takes the colour of the stem where it leaves it and darkens outwards.
 tube(sheet,spec,points,radii,far?3:l.snag?4:5,{tint:j=>{const t=smooth(0,.45,j/reach);return[mix(.96,tint[0],t),mix(.96,tint[1],t),mix(.96,tint[2],t)];},start:l.points[0][1]});
}
const STEM={pine:[.02,.73],birch:[.047,.91]};
// A bough picture grows from the thick end of its painted stem; it hangs towards its tip and is cupped.
function boughPoint(b,anchor,u,v){
 const U=heading(b.az,b.el),V0=[-Math.sin(b.az)*Math.sin(b.el),Math.cos(b.el),-Math.cos(b.az)*Math.sin(b.el)],S=cross(U,V0),V=add(V0.map(k=>k*Math.cos(b.roll)),S,Math.sin(b.roll)),N=cross(U,V);
 const du=u-anchor[0],p=add(add(add(b.root,U,du*b.w),V,(v-anchor[1])*b.h),N,(Math.sin(v*Math.PI)-Math.sin(anchor[1]*Math.PI))*b.w*.09);
 p[1]-=du*du*b.droop*b.w;return p;
}
function boughInto(sheet,b,anchor,color,nu,nv,grow=1){
 const base=sheet.size,grid=[],normal=[],c=grow===1?b:{...b,w:b.w*grow,h:b.h*grow};
 for(let i=0;i<=nv;i++)for(let k=0;k<=nu;k++){const u=k/nu,v=1-i/nv;grid.push(boughPoint(c,anchor,u,v));normal.push([0,0,0]);sheet.t.push(u,v);const s=b.light*mix(.90,1.05,u);sheet.c.push(Math.min(1.2,color[0]*s),Math.min(1.2,color[1]*s),Math.min(1.2,color[2]*s));}
 const w=nu+1,face=(a,q,r)=>{const n=cross(add(grid[q],grid[a],-1),add(grid[r],grid[a],-1));for(const x of [a,q,r]){normal[x][0]+=n[0];normal[x][1]+=n[1];normal[x][2]+=n[2];}sheet.i.push(base+a,base+q,base+r);};
 for(let i=0;i<nv;i++)for(let k=0;k<nu;k++){const a=i*w+k,q=a+w;face(a,q,a+1);face(q,q+1,a+1);}
 for(let i=0;i<grid.length;i++){sheet.p.push(...grid[i]);sheet.n.push(...unit(normal[i]));}
}
/* Returns {wood,leaves} geometries. color: tint of the bough pictures (linear rgb triple). */
function mesh(THREE,tree,{spec,conifer,color,far=false,twigs=[]}){
 const wood=new Sheet(),leaves=new Sheet(),anchor=conifer?STEM.pine:STEM.birch;
 for(const s of tree.stems)stemInto(wood,spec,tree,s,far);
 for(const l of tree.limbs)limbInto(wood,spec,tree,l,far);
 if(!far)for(const l of tree.snags)limbInto(wood,spec,tree,l,false);
 for(const b of tree.boughs){
  // Far away the innermost pictures go and the others close the gap.
  if(far){if(b.order>=3||b.order===2&&tree.habit.cards<4&&tree.boughs.length>40&&b.light<.95)continue;boughInto(leaves,b,anchor,color,1,2,1.10);continue;}
  boughInto(leaves,b,anchor,color,2,2);
  // Real wood under the painted stem, so the bough does not vanish when seen edge on.
  // The outermost one follows the curve of the painted stem, the others are a single straight piece.
  const r=b.w*.0105,steps=b.order?[0,.40]:[0,.24,.50],drop=conifer?.46:.60,pts=steps.map(t=>boughPoint(b,anchor,anchor[0]+t,anchor[1]-t*drop));
  tube(wood,spec,pts,b.order?[r,r*.35]:[r,r*.62,r*.22],3,{tint:()=>tree.habit.tint,start:b.root[1]});
 }
 for(const w of twigs)tube(wood,spec,w,[.0011,.0008,.0004],3,{tint:()=>tree.habit.tint,start:w[0][1]});
 return{wood:wood.finish(THREE),leaves:leaves.finish(THREE)};
}
/* The stand: which form a tree of the population takes and how far it leans, from its place alone (the
   random numbers of the population stay untouched, so every tree and plant stands where it stood). */
function stand(x,z){
 const h=k=>{const s=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return s-Math.floor(s);};
 const lean=.012+Math.pow(h(2),2.2)*.075,turn=h(3)*TAU;
 return{form:h(1),rx:Math.sin(turn)*lean,rz:Math.cos(turn)*lean};
}
/* Where the stem of a standing tree is at a world height: for things tied to it (the nets). With a
   fork it is the stem that reaches furthest towards (dx,dz). Same turn as the renderer: 'YXZ'. */
const grown=new Map();
function stemAt(p,height,dx=0,dz=0){
 const n=formCount(p.id);if(!n)return{x:p.x,z:p.z,r:p.r||.2};
 const form=Math.min(n-1,Math.floor((p.form||0)*n)),key=p.id+form;if(!grown.has(key))grown.set(key,grow(p.id,form));
 const y=clamp((height-p.y)/p.scale,0,1),cx=Math.cos(p.rx||0),sx=Math.sin(p.rx||0),cz=Math.cos(p.rz||0),sz=Math.sin(p.rz||0),cy=Math.cos(p.yaw||0),sy=Math.sin(p.yaw||0);let best=null,most=-Infinity;
 for(const s of grown.get(key).stems){if(y<s.y0||y>s.y1)continue;
  const v=s.at(y),x=v[0]*cz-v[1]*sz,u=v[0]*sz+v[1]*cz,z=u*sx+v[2]*cx,r=s.radius(y)*p.scale,o={x:p.x+(x*cy+z*sy)*p.scale,z:p.z+(z*cy-x*sy)*p.scale,r},d=(o.x-p.x)*dx+(o.z-p.z)*dz;
  if(d>most){most=d;best=o;}}
 return best;
}
window.NovaTreeGrowth={habits,formCount,grow,mesh,boughPoint,stand,stemAt,STEM,EYE,REACH};
})();
