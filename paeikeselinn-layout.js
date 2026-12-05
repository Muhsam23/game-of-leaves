/* Päikeselinn Teststation 1: seeded street system, corridors, plazas and walk-in glitch halls.
   Pure data. The same boxes render and collide (metres, y up). */
(function(root){
'use strict';
const SB=192,HALF=96,SEGM=32,CH=48,CELL=8,RISE=.2,TREAD=.42,LEVEL=8.4,STEPS=21;
function h32(a,b,c,d){let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263)^Math.imul(c|0,1274126177)^Math.imul(d|0,668265261);h=Math.imul(h^(h>>>13),1103515245);h^=h>>>16;return(h>>>0)/4294967296;}
function rng(seed){let s=seed|0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const overlaps=(b,x,z,r)=>x+r>b.x0&&x-r<b.x1&&z+r>b.z0&&z-r<b.z1;
const rectHit=(a,b,pad=0)=>a.x0-pad<b.x1&&a.x1+pad>b.x0&&a.z0-pad<b.z1&&a.z1+pad>b.z0;
const PALETTE={
 ext:['fassade','concreteFacade','brick','fSlab','ziegel','platten','fassade'],
 int:['innen01','innen03','innen10','innen13','innen15','innen16','innen19','fWall','paintGreyW','paintCreamW','concreteFacade','brick','fGreen','paintGreenW'],
 floor:['terrazzo','fFloor','dielenF','granite','dielenH','concrete'],
 slab:['concrete','fSlab','concreteSpalled','concreteFacade'],
 stair:['concreteSpalled','granite','planks','steelW','fSlab'],
 column:['concrete','concreteSpalled','fGreen','paintGreyW'],
 machine:['es1052','besm6','e100','panels','cardrack'],
 rail:['steelW','rust','paintBlueW'],
 roof:['concrete','slate','fSlab'],
 plaza:['terrazzo','granite','fFloor','concrete'],
 crate:['crate','chipboard','planks'],
};
const pick=(a,h)=>a[Math.floor(h*a.length)%a.length];
const NAMES={hall:['SERIAL HALL','DIE GROSSE ZÄHLHALLE','HALLE DER WIEDERHOLUNG','SPEICHERHALLE','ÜBERLAUFHALLE','HALLE 0x00','REGISTERHALLE'],plaza:['PLATZ DER LEEREN ADRESSE','INDEXPLATZ','PLATZ DER VERSCHOBENEN KACHELN','NULLPLATZ','STEMPELPLATZ','PUFFERPLATZ'],boulevard:['BOULEVARD DER ZEILEN','PROSPEKT 0x1F','SONNENSTRASSE','ALLEE DER WIEDERHOLUNG'],street:['NEBENSTRASSE','QUERSTRASSE'],gang:['GANG','DURCHLASS','SPALT']};

function create(seed){
 seed|=0;
 // Line families. axis 0: lines of constant x running along z. axis 1: constant z running along x.
 // lvl 0 boulevard, 1 street, 2 and 3 corridors (Gänge).
 const baseCache=new Map();
 function base(axis,i,lvl){const k=axis+','+i+','+lvl;let v=baseCache.get(k);if(v===undefined){const off=[0,HALF,HALF/2,HALF*1.5][lvl],jit=[18,10,4,4][lvl];v=i*SB+off+Math.round((h32(i,axis,lvl,seed)-.5)*2*jit);baseCache.set(k,v);if(baseCache.size>4000)baseCache.clear();}return v;}
 const width=(axis,i,lvl)=>lvl===0?(h32(i,axis,7,seed)<.3?30:21):lvl===1?9:3.4;
 // Misregistration: a boulevard or street jumps sideways at seeded 32 m boundaries.
 function shift(axis,i,lvl,s){if(lvl>1)return 0;const k=Math.floor(s/SEGM),h=h32(i*7+lvl,k,axis+11,seed),p=lvl?.2:.3;if(h>=p)return 0;const m=lvl?4:7,v=Math.round(((h/p)*2-1)*m);return v===0?(lvl?2:3):v;}
 function present(axis,i,lvl,s){if(lvl===0)return true;const k=Math.floor(s/CH);return h32(i*5+lvl,k,axis+31,seed)<(lvl===1?.86:.62);}

 // Superblocks: plazas at boulevard crossings, halls in quadrants.
 const sbCache=new Map();
 function superblock(I,J){
  const key=I+','+J;let p=sbCache.get(key);if(p)return p;
  const bx0=base(0,I,0),bx1=base(0,I+1,0),sx=base(0,I,1),bz0=base(1,J,0),bz1=base(1,J+1,0),sz=base(1,J,1);
  const plazas=[];
  if(h32(I,J,3,seed)<.62||(I===0&&J===0)){const hx=20+Math.floor(h32(I,J,4,seed)*26),hz=20+Math.floor(h32(I,J,5,seed)*26);plazas.push({id:'P'+key,kind:'crossing',cx:bx0,cz:bz0,x0:bx0-hx,x1:bx0+hx,z0:bz0-hz,z1:bz0+hz});}
  const quads=[];
  const xs=[[bx0+23,sx-12],[sx+12,bx1-23]],zs=[[bz0+23,sz-12],[sz+12,bz1-23]];
  for(let qa=0;qa<2;qa++)for(let qb=0;qb<2;qb++){const r=h32(I*2+qa,J*2+qb,9,seed);quads.push({qa,qb,hall:r<.44&&!(I===0&&J===0&&qa===0&&qb===0),x0:xs[qa][0],x1:xs[qa][1],z0:zs[qb][0],z1:zs[qb][1]});}
  const halls=[],used=new Set();
  const qi=(a,b)=>quads[a*2+b];
  // Giant halls swallow the street between two quadrants.
  for(let qb=0;qb<2;qb++)if(qi(0,qb).hall&&qi(1,qb).hall&&h32(I,J,20+qb,seed)<.38){halls.push({x0:qi(0,qb).x0,x1:qi(1,qb).x1,z0:qi(0,qb).z0,z1:qi(0,qb).z1,giant:'x'});used.add('0'+qb);used.add('1'+qb);}
  for(let qa=0;qa<2;qa++)if(!used.has(qa+'0')&&!used.has(qa+'1')&&qi(qa,0).hall&&qi(qa,1).hall&&h32(I,J,24+qa,seed)<.38){halls.push({x0:qi(qa,0).x0,x1:qi(qa,0).x1,z0:qi(qa,0).z0,z1:qi(qa,1).z1,giant:'z'});used.add(qa+'0');used.add(qa+'1');}
  for(const q of quads)if(q.hall&&!used.has(q.qa+''+q.qb))halls.push({x0:q.x0,x1:q.x1,z0:q.z0,z1:q.z1,giant:''});
  else if(!q.hall&&h32(I*2+q.qa,J*2+q.qb,41,seed)<.34){const w=q.x1-q.x0,d=q.z1-q.z0,hx=Math.min(w/2-2,14+h32(q.qa,q.qb,I+J,seed)*12),hz=Math.min(d/2-2,14+h32(q.qb,q.qa,I-J,seed)*12),cx=(q.x0+q.x1)/2,cz=(q.z0+q.z1)/2;if(hx>10&&hz>10)plazas.push({id:'Q'+key+q.qa+q.qb,kind:'block',cx,cz,x0:cx-hx,x1:cx+hx,z0:cz-hz,z1:cz+hz});}
  // Keep halls clear of the crossing plaza.
  const out=[];
  for(const h of halls){for(const pl of plazas){if(!rectHit(h,pl,4))continue;const cutX=h.x0<pl.x1+4&&pl.x1+4<h.x1?{x0:pl.x1+4}:{x1:pl.x0-4},cutZ=h.z0<pl.z1+4&&pl.z1+4<h.z1?{z0:pl.z1+4}:{z1:pl.z0-4};const a={...h,...cutX},b={...h,...cutZ};const area=r=>Math.max(0,r.x1-r.x0)*Math.max(0,r.z1-r.z0);Object.assign(h,area(a)>=area(b)?cutX:cutZ);}
   if(h.x1-h.x0>=34&&h.z1-h.z0>=34){const n=out.length;h.id='H'+key+':'+n;h.seed=Math.floor(h32(I*31+n,J*17,77,seed)*2147483647);out.push(h);}}
  p={I,J,plazas,halls:out};sbCache.set(key,p);if(sbCache.size>200)sbCache.delete(sbCache.keys().next().value);return p;
 }
 function sbOf(x,z){return [Math.floor(x/SB),Math.floor(z/SB)];}
 function nearSB(x,z,r,fn){const I0=Math.floor((x-r-60)/SB),I1=Math.floor((x+r+60)/SB),J0=Math.floor((z-r-60)/SB),J1=Math.floor((z+r+60)/SB);for(let I=I0;I<=I1;I++)for(let J=J0;J<=J1;J++)fn(superblock(I,J));}
 function hallAt(x,z,pad=0){let f=null;nearSB(x,z,pad,sb=>{for(const h of sb.halls)if(!f&&x>h.x0-pad&&x<h.x1+pad&&z>h.z0-pad&&z<h.z1+pad)f=h;});return f;}
 function plazaAt(x,z,pad=0){let f=null;nearSB(x,z,pad,sb=>{for(const p of sb.plazas)if(!f&&x>p.x0-pad&&x<p.x1+pad&&z>p.z0-pad&&z<p.z1+pad)f=p;});return f;}
 function lineAt(x,z,pad=0,maxLvl=3){
  let best=null;
  for(let axis=0;axis<2;axis++){const c=axis?z:x,s=axis?x:z,I=Math.floor(c/SB);
   for(let i=I-1;i<=I+1;i++)for(let lvl=0;lvl<=maxLvl;lvl++){const w=width(axis,i,lvl),cc=base(axis,i,lvl)+shift(axis,i,lvl,s),d=Math.abs(c-cc);if(d<w/2+pad&&present(axis,i,lvl,s)&&(!best||lvl<best.lvl))best={axis,i,lvl,d,w,c:cc};}}
  return best;
 }
 function crossing(x,z,axis){const c=axis?z:x,s=axis?x:z,I=Math.floor(c/SB);for(let i=I-1;i<=I+1;i++)for(let lvl=0;lvl<=3;lvl++){const w=width(axis,i,lvl),cc=base(axis,i,lvl)+shift(axis,i,lvl,s);if(Math.abs(c-cc)<w/2+.8&&present(axis,i,lvl,s))return true;}return false;}
 // Gänge stop at halls; streets inside a giant hall vanish into it.
 function roadAt(x,z,pad=0){if(hallAt(x,z,0))return null;const l=lineAt(x,z,pad);if(!l)return null;return l;}
 function paved(x,z){
  const h=hallAt(x,z,0);if(h)return{kind:'hall',hall:h};
  const p=plazaAt(x,z,0);if(p)return{kind:'plaza',plaza:p};
  const l=lineAt(x,z,0);if(l)return{kind:['boulevard','street','gang','gang'][l.lvl],line:l};
  return null;
 }
 function reserved(x,z,pad=0){return !!(hallAt(x,z,pad+6)||plazaAt(x,z,pad)||lineAt(x,z,pad));}
 function placeName(x,z){const h=hallAt(x,z,0);if(h)return pick(NAMES.hall,h32(h.seed,1,2,3))+(h.giant?' · RIESE':'');const p=plazaAt(x,z,0);if(p)return pick(NAMES.plaza,h32(p.cx,p.cz,seed,4));const l=lineAt(x,z,0);if(l)return pick(NAMES[['boulevard','street','gang','gang'][l.lvl]],h32(l.i,l.axis,l.lvl,seed))+' '+(Math.abs(l.i)%100);return '';}

 // ---------- Halls ----------
 const hallCache=new Map();
 function hallPlan(h){
  let p=hallCache.get(h.id);if(p)return p;
  const r=rng(h.seed),FW=h.x1-h.x0,FD=h.z1-h.z0;
  let rot=Math.floor(r()*4);const W=rot%2?FD:FW,D=rot%2?FW:FD;
  // If the tower does not fit along b, turn the hall a quarter.
  if(D<40&&W>=40){rot=(rot+1)%4;}
  const CW=rot%2?FD:FW,CD=rot%2?FW:FD;
  const H=h.giant?62+Math.floor(r()*44):30+Math.floor(r()*26);
  const pal={};for(const k in PALETTE)pal[k]=pick(PALETTE[k],r());pal.int2=pick(PALETTE.int,r());
  const boxes=[],zones=[],loops=[],decals=[];let statue=null;
  function toWorld(a0,a1,b0,b1){const P=[[a0,b0],[a1,b1]].map(([a,b])=>rot===0?[h.x0+a,h.z0+b]:rot===1?[h.x0+b,h.z1-a]:rot===2?[h.x1-a,h.z1-b]:[h.x1-b,h.z0+a]);return{x0:Math.min(P[0][0],P[1][0]),x1:Math.max(P[0][0],P[1][0]),z0:Math.min(P[0][1],P[1][1]),z1:Math.max(P[0][1],P[1][1])};}
  function vec(da,db){return rot===0?[da,db]:rot===1?[db,-da]:rot===2?[-da,-db]:[-db,da];}
  function B(a0,a1,b0,b1,y0,y1,m,o={}){if(a1-a0<.01||b1-b0<.01||y1-y0<.005)return;const w=toWorld(a0,a1,b0,b1);boxes.push({...w,y0,y1,m,solid:o.solid!==false,u:o.u??(r()<.07?Math.floor(r()*8):-1),shade:o.shade??1,k:o.k||'',tile:o.tile});}
  const T=1.2,G=7,nL=Math.max(2,Math.min(h.giant?8:5,Math.floor((H-9)/LEVEL)));
  const gal=[];for(let k=1;k<=nL;k++)gal.push({s:true,n:r()<.55,w:r()<.5,e:r()<.5});
  // Tower position.
  const RN=STEPS*TREAD,LL=2.6,ta=Math.max(T+G+5,Math.min(CW-T-G-5,CW/2+(r()-.5)*CW/3)),tb0=T+G+6;
  const towerRect={a0:ta-4,a1:ta+4,b0:T+G-1,b1:tb0+2*LL+RN+2};
  // Outer walls with doors.
  const sides=[{n:'s',len:CW,at:(s0,s1,t0,t1)=>[s0,s1,t0,t1]},{n:'n',len:CW,at:(s0,s1,t0,t1)=>[s0,s1,CD-t1,CD-t0]},{n:'w',len:CD,at:(s0,s1,t0,t1)=>[t0,t1,s0,s1]},{n:'e',len:CD,at:(s0,s1,t0,t1)=>[CW-t1,CW-t0,s0,s1]}];
  const doors=[];
  for(const sd of sides){
   const nd=1+(r()<.45?1:0),list=[];
   for(let k=0;k<nd;k++){const w=8+r()*5,c=10+w/2+r()*Math.max(1,sd.len-20-w),noGal=!gal[0][sd.n]&&!gal[1]?.[sd.n];const hd=noGal&&r()<.7?14+r()*6:7.4;if(!list.some(d=>Math.abs(d.c-c)<d.w/2+w/2+4))list.push({c,w,h:hd});}
   doors.push(...list.map(d=>({...d,side:sd.n})));
   const PW=6;
   for(let s=0;s<sd.len;s+=PW){const s1=Math.min(sd.len,s+PW);
    // Exterior skin, sometimes misregistered outward.
    const out=r()<.08?.3+r()*1.4:0,extM=r()<.018?'missing':r()<.06?pick(PALETTE.ext,r()):pal.ext;
    const cuts=list.filter(d=>d.c+d.w/2>s&&d.c-d.w/2<s1);
    const spans=[[s,s1]];for(const d of cuts){const a=Math.max(s,d.c-d.w/2),b=Math.min(s1,d.c+d.w/2);for(let i=spans.length-1;i>=0;i--){const[x0,x1]=spans[i];if(b<=x0||a>=x1)continue;spans.splice(i,1);if(a>x0)spans.push([x0,a]);if(b<x1)spans.push([b,x1]);}}
    const intM=r()<.16?pick(PALETTE.int,r()):pal.int,lowM=r()<.12?pal.machine:r()<.5?intM:pal.int2;
    for(const[x0,x1]of spans){const e=sd.at(x0,x1,-out,.6-out),i=sd.at(x0,x1,.6,T);B(e[0],e[1],e[2],e[3],0,H,extM,{tile:6});B(i[0],i[1],i[2],i[3],0,LEVEL,lowM,{shade:.5,tile:3.5});B(i[0],i[1],i[2],i[3],LEVEL,H,intM,{shade:.66,tile:4.5});}
    for(const d of cuts){const a=Math.max(s,d.c-d.w/2),b=Math.min(s1,d.c+d.w/2),e=sd.at(a,b,0,.6),i=sd.at(a,b,.6,T);B(e[0],e[1],e[2],e[3],d.h,H,extM,{tile:6});B(i[0],i[1],i[2],i[3],d.h,H,pal.int,{shade:.62,tile:4.5});}
   }
   // Markov banners high on the inner wall.
   for(let k=0,n=Math.floor(r()*3);k<n;k++){const s0=6+r()*(sd.len-20),w=6+r()*8,y=LEVEL*(1+Math.floor(r()*Math.max(1,nL-1)))+1.5,q=sd.at(s0,s0+w,T,T+.15);boxes.push({...toWorld(q[0],q[1],q[2],q[3]),y0:y,y1:y+2.5+r()*3,m:'text',solid:false,u:-1,shade:1,seed:Math.floor(r()*4)});}
   // Machine panels along the inner wall, interrupted at doors.
   if(r()<.7)for(let s=4;s<sd.len-4;s+=2.2){if(list.some(d=>Math.abs(d.c-s)<d.w/2+2)||r()<.25)continue;const q=sd.at(s,s+2,T,T+.8);B(q[0],q[1],q[2],q[3],0,2.2+r()*.6,pal.machine,{shade:.9,tile:2});}
  }
  // Galleries, railings and bridges, level by level.
  for(let k=1;k<=nL;k++){
   const y=k*LEVEL,g=gal[k-1],sl=(a0,a1,b0,b1)=>{if(r()<.1)return;B(a0,a1,b0,b1,y-.45+(r()<.08?(r()<.5?-.18:.18):0),y,pal.slab,{shade:.7,tile:4});};
   for(let a=T;a<CW-T;a+=10)sl(a,Math.min(CW-T,a+10),T,T+G); // south always
   if(g.n)for(let a=T;a<CW-T;a+=10)sl(a,Math.min(CW-T,a+10),CD-T-G,CD-T);
   if(g.w)for(let b=T+G;b<CD-T-G;b+=10)sl(T,T+G,b,Math.min(CD-T-G,b+10));
   if(g.e)for(let b=T+G;b<CD-T-G;b+=10)sl(CW-T-G,CW-T,b,Math.min(CD-T-G,b+10));
   for(let a=T+G;a<CW-T-G;a+=4){if(a+4>ta-2.2&&a<ta+2.2)continue;if(r()<.3)continue;B(a,Math.min(CW-T-G,a+4),T+G-.15,T+G,y,y+1.1,pal.rail,{tile:1.5});}
   // Bridge from the tower landing to the south gallery.
   B(ta-1.4,ta+1.4,T+G,tb0,y-.4,y,pal.slab,{shade:.9,tile:3});
   for(const sa of[-1,1])if(r()<.75)B(ta+sa*1.4-(sa>0?.12:0),ta+sa*1.4+(sa<0?.12:0),T+G+.6,tb0,y,y+1.05,pal.rail,{tile:1.5});
  }
  // Switchback tower: two flights per level, mid and full landings.
  for(let k=0;k<nL;k++){
   const y0=k*LEVEL,half=LEVEL/2;
   for(let i=0;i<STEPS;i++){const t=y0+(i+1)*RISE;B(ta-2.8,ta-.2,tb0+LL+i*TREAD,tb0+LL+(i+1)*TREAD,t-.25,t,pal.stair,{shade:.92,tile:1.2,k:'tread'});}
   B(ta-2.8,ta+2.8,tb0+LL+RN,tb0+2*LL+RN,y0+half-.3,y0+half,pal.slab,{shade:.9,tile:3});
   for(let i=0;i<STEPS;i++){const t=y0+half+(i+1)*RISE;B(ta+.2,ta+2.8,tb0+LL+RN-(i+1)*TREAD,tb0+LL+RN-i*TREAD,t-.25,t,pal.stair,{shade:.92,tile:1.2,k:'tread'});}
   B(ta-2.8,ta+2.8,tb0,tb0+LL,y0+LEVEL-.3,y0+LEVEL,pal.slab,{shade:.9,tile:3});
   // A misregistered double of the lowest flight: no collision, it only flickers against the real one.
   if(k===0&&r()<.6)for(let i=0;i<STEPS;i++){const t=y0+(i+1)*RISE+.17;B(ta-2.45,ta+.15,tb0+LL+i*TREAD+.21,tb0+LL+(i+1)*TREAD+.21,t-.25,t,pal.stair,{solid:false,shade:1.15,tile:1.2,u:3});}
  }
  const route=[];const wp=(a,b)=>{const w=toWorld(a,a,b,b);route.push([w.x0,w.z0]);};
  wp(ta-1.5,tb0+LL-1.6);for(let k=0;k<nL;k++){wp(ta-1.5,tb0+LL+RN+1.3);wp(ta+1.5,tb0+LL+RN+1.3);wp(ta+1.5,tb0+1.3);wp(ta-1.5,tb0+1.3);}wp(ta,T+G-2.5);
  for(const[ca,cb]of[[ta-3.2,tb0],[ta+3.0,tb0],[ta-3.2,tb0+2*LL+RN-.2],[ta+3.0,tb0+2*LL+RN-.2]])B(ca,ca+.25,cb,cb+.25,0,nL*LEVEL+1.2,pal.rail,{tile:2});
  const busy=[towerRect];
  // Endless stair shaft along the west side.
  if(r()<.55&&CD>40){
   const a0=T+G+2.2,n=14,dh=n*RISE,run=n*TREAD,L2=2.4,s0=T+G+4,loopLen=run+L2,copies=4;
   const shaft={a0:a0-.5,a1:a0+3.5,b0:s0-1,b1:s0+L2+copies*loopLen+1};
   if(shaft.b1<CD-T-3&&!busy.some(q=>q.a0<shaft.a1&&q.a1>shaft.a0&&q.b0<shaft.b1&&q.b1>shaft.b0)){
    busy.push(shaft);
    for(let c=0;c<copies;c++){const yb=c*dh,bb=s0+L2+c*loopLen,solid=c===0;
     for(let i=0;i<n;i++){const t=yb+(i+1)*RISE;B(a0,a0+3,bb+i*TREAD,bb+(i+1)*TREAD,0,t,pal.stair,{solid,shade:.9-c*.1,tile:1.2,k:'tread'});}
     B(a0,a0+3,bb+run,bb+run+L2,0,yb+dh,pal.slab,{solid,shade:.88-c*.1,tile:3});}
    const top=s0+L2+copies*loopLen+1,wallH=copies*dh+4.5;
    B(a0-.5,a0,s0-1,top,0,wallH,pal.int,{shade:.62,tile:3});B(a0+3,a0+3.5,s0-1,top,0,wallH,pal.int,{shade:.62,tile:3});
    B(a0-.5,a0+3.5,top-.5,top,0,wallH,pal.int,{shade:.4,tile:3});
    B(a0-.5,a0+3.5,s0+L2+loopLen*.5,top,wallH-.5,wallH,pal.slab,{shade:.5,tile:3});
    const trig=toWorld(a0,a0+3,s0+L2+run+.55,s0+L2+run+L2),dv=vec(0,-loopLen);
    loops.push({...trig,y0:dh-.5,y1:dh+.6,dx:dv[0],dy:-dh,dz:dv[1]});
   }
  }
  // Stairs to nowhere.
  if(r()<.7){const n=30+Math.floor(r()*26),bb=Math.min(CD-T-G-6,tb0+2*LL+RN+5+r()*6),aStart=ta+6;let nn=n;while(aStart+nn*TREAD+2.4>CW-T-G-1&&nn>12)nn--;
   const rect={a0:aStart-1,a1:aStart+nn*TREAD+3.4,b0:bb-1,b1:bb+3.6};
   if(nn>=12&&!busy.some(q=>q.a0<rect.a1&&q.a1>rect.a0&&q.b0<rect.b1&&q.b1>rect.b0)){busy.push(rect);
    for(let i=0;i<nn;i++){const t=(i+1)*RISE;B(aStart+i*TREAD,aStart+(i+1)*TREAD,bb,bb+2.6,t-.25,t,pal.stair,{shade:.95,tile:1.2,k:'tread'});}
    B(aStart+nn*TREAD,aStart+nn*TREAD+2.4,bb,bb+2.6,nn*RISE-.3,nn*RISE,pal.slab,{tile:3});}
  }
  // Columns.
  const S=12+Math.floor(r()*5);
  for(let a=T+G+S/2;a<CW-T-G-1;a+=S)for(let b=T+G+S/2;b<CD-T-G-1;b+=S){if(busy.some(q=>a>q.a0-1.6&&a<q.a1+1.6&&b>q.b0-1.6&&b<q.b1+1.6))continue;B(a-.7,a+.7,b-.7,b+.7,0,H,pal.column,{shade:.72,tile:3});busy.push({a0:a-.7,a1:a+.7,b0:b-.7,b1:b+.7});}
  // Roof tiles, some missing, some sagging into the hall.
  const roofless=r()<.22,miss=roofless?.55:.12;
  for(let a=0;a<CW;a+=8)for(let b=0;b<CD;b+=8){if(r()<miss)continue;const sag=r()<.05?2+r()*7:0;B(a,Math.min(CW,a+8),b,Math.min(CD,b+8),H-sag,H+1-sag,pal.roof,{shade:.7,tile:4});}
  // Monumental statue and a paused-tape zone.
  const freeSpot=(w)=>{for(let t=0;t<30;t++){const a=T+G+w+r()*(CW-2*(T+G+w)),b=T+G+w+r()*(CD-2*(T+G+w));if(!busy.some(q=>a>q.a0-w&&a<q.a1+w&&b>q.b0-w&&b<q.b1+w))return[a,b];}return null;};
  if(Math.min(CW,CD)>=44&&r()<.75){const s=freeSpot(6.5);if(s){busy.push({a0:s[0]-6,a1:s[0]+6,b0:s[1]-6,b1:s[1]+6});const w=toWorld(s[0],s[0],s[1],s[1]);statue={x:w.x0,z:w.z0,variant:Math.floor(r()*16),height:Math.min(H*.82,22+r()*30),yaw:r()*6.28,radius:6.1};}}
  if(r()<.6){const s=freeSpot(4);if(s){const w=toWorld(s[0]-3-r()*3,s[0]+3+r()*3,s[1]-3-r()*3,s[1]+3+r()*3);zones.push({...w,y0:0,y1:4+r()*4,id:h.id+':z0'});busy.push({a0:s[0]-6,a1:s[0]+6,b0:s[1]-6,b1:s[1]+6});}}
  else if(r()<.5){const a=T+3+r()*(CW-2*T-14),w=toWorld(a,a+8,T,T+G);zones.push({...w,y0:LEVEL,y1:LEVEL+5,id:h.id+':z1'});}
  // Floor, rendered only; the ground itself carries the player.
  const fl=toWorld(0,CW,0,CD);decals.push({...fl,y:.012,m:pal.floor,kind:'floor'});
  p={id:h.id,x0:h.x0,x1:h.x1,z0:h.z0,z1:h.z1,H,giant:h.giant,boxes,zones,loops,decals,statue,roofless,pal,doors:doors.length,route,levels:nL};
  hallCache.set(h.id,p);if(hallCache.size>40)hallCache.delete(hallCache.keys().next().value);return p;
 }

 // ---------- Plazas ----------
 const plazaCache=new Map();
 function plazaPlan(pl){
  let p=plazaCache.get(pl.id);if(p)return p;
  const r=rng(Math.floor(h32(pl.cx,pl.cz,seed,91)*2147483647)),boxes=[],decals=[],zones=[],jitter=[],w=pl.x1-pl.x0,d=pl.z1-pl.z0;
  const mat=pick(PALETTE.plaza,r());
  decals.push({x0:pl.x0,x1:pl.x1,z0:pl.z0,z1:pl.z1,y:.012,m:mat,kind:'floor'});
  // Slipped tiles: patches in a second material, some with sheared UVs.
  for(let i=0,n=3+Math.floor(r()*5);i<n;i++){const pw=4+Math.floor(r()*5)*2,pd=4+Math.floor(r()*5)*2,x=pl.x0+2+Math.floor(r()*(w-pw-4)/2)*2,z=pl.z0+2+Math.floor(r()*(d-pd-4)/2)*2;decals.push({x0:x,x1:x+pw,z0:z,z1:z+pd,y:.03,m:r()<.5?pick(PALETTE.plaza,r()):mat,kind:'patch',u:Math.floor(r()*8)});}
  // Missing tiles: holes into the black under-layer that still carry you.
  for(let i=0,n=Math.floor(r()*4);i<n;i++){const x=pl.x0+3+Math.floor(r()*(w-8)/2)*2,z=pl.z0+3+Math.floor(r()*(d-8)/2)*2,s=2*(1+Math.floor(r()*2));decals.push({x0:x,x1:x+s,z0:z,z1:z+s,y:.045,m:'void',kind:'hole'});}
  const free=(rad)=>{for(let t=0;t<30;t++){const x=pl.x0+rad+2+r()*(w-2*rad-4),z=pl.z0+rad+2+r()*(d-2*rad-4);if(!boxes.some(b=>overlaps(b,x,z,rad))&&!zones.some(b=>overlaps(b,x,z,rad)))return[x,z];}return null;};
  // Raised slabs, one step high.
  for(let i=0,n=1+Math.floor(r()*3);i<n;i++){const s=free(5);if(!s)continue;const hw=3+r()*4,hd=3+r()*4,hh=r()<.5?.3:.6;boxes.push({x0:s[0]-hw,x1:s[0]+hw,z0:s[1]-hd,z1:s[1]+hd,y0:0,y1:hh,m:pick(PALETTE.plaza,r()),solid:true,u:-1,shade:.95,tile:2});}
  // Stamp grid: one crate copied in a perfect raster, some shaking in place.
  if(r()<.75){const s=free(9);if(s){const nx=3+Math.floor(r()*4),nz=3+Math.floor(r()*4),sp=2.6+r()*1.4,cm=pick(PALETTE.crate,r()),sz=.9+r()*.6;
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=s[0]+(i-(nx-1)/2)*sp,z=s[1]+(j-(nz-1)/2)*sp;if(Math.abs(x-s[0])>8||Math.abs(z-s[1])>8)continue;const b={x0:x-sz/2,x1:x+sz/2,z0:z-sz/2,z1:z+sz/2,y0:0,y1:sz,m:cm,solid:true,u:-1,shade:1,tile:sz,k:'crate'};boxes.push(b);if(r()<.18)jitter.push(b);}}}
  // Markov monolith.
  if(r()<.7){const s=free(3);if(s){const ax=r()<.5;boxes.push({x0:s[0]-(ax?1.6:.5),x1:s[0]+(ax?1.6:.5),z0:s[1]-(ax?.5:1.6),z1:s[1]+(ax?.5:1.6),y0:0,y1:9+r()*12,m:'text',solid:true,u:-1,shade:1,tile:4});}}
  // A copy of the plaza floor hangs above it, without collision.
  if(r()<.4){const s=free(6);if(s){const hw=5+r()*7,hd=5+r()*7,y=7+r()*9;boxes.push({x0:s[0]-hw,x1:s[0]+hw,z0:s[1]-hd,z1:s[1]+hd,y0:y,y1:y+.35,m:mat,solid:false,u:Math.floor(r()*8),shade:.85,tile:2});}}
  // Lamp posts around the edge.
  for(let x=pl.x0+4;x<pl.x1-2;x+=12)for(const z of[pl.z0+1.5,pl.z1-1.5])if(r()<.8)boxes.push({x0:x-.15,x1:x+.15,z0:z-.15,z1:z+.15,y0:0,y1:7+(r()<.1?9:0),m:'steelW',solid:true,u:-1,shade:.9,tile:1,k:'post'});
  if(r()<.72){const s=free(5);if(s){const hw=2.5+r()*4,hd=2.5+r()*4;zones.push({x0:s[0]-hw,x1:s[0]+hw,z0:s[1]-hd,z1:s[1]+hd,y0:0,y1:3.5+r()*5,id:pl.id+':z'});}}
  p={id:pl.id,...pl,boxes,decals,zones,jitter,mat};plazaCache.set(pl.id,p);if(plazaCache.size>60)plazaCache.delete(plazaCache.keys().next().value);return p;
 }

 // ---------- Corridors, posts and stray zones per chunk ----------
 const chunkCache=new Map();
 function chunkPlan(cx,cz){
  const key=cx+','+cz;let p=chunkCache.get(key);if(p)return p;
  const boxes=[],zones=[],r=rng(Math.floor(h32(cx,cz,seed,57)*2147483647)),x0=cx*CH,z0=cz*CH;
  const blockedAt=(x,z,pad)=>!!(hallAt(x,z,pad)||plazaAt(x,z,pad));
  for(let axis=0;axis<2;axis++){
   const c0=axis?z0:x0,I=Math.floor(c0/SB);
   for(let i=I-1;i<=I+1;i++)for(let lvl=0;lvl<=3;lvl++){
    const c=base(axis,i,lvl);if(lvl>=2&&(c<c0-4||c>=c0+CH+4))continue;
    const w=width(axis,i,lvl);
    for(let s=(axis?x0:z0);s<(axis?x0:z0)+CH;s+=lvl>=2?8:16){
     if(!present(axis,i,lvl,s))continue;
     const cc=c+shift(axis,i,lvl,s),pt=(off,along)=>axis?[s+along,cc+off]:[cc+off,s+along];
     if(lvl>=2){
      // Corridor walls: tall, uneven, with side gaps and occasional bridges.
      const hs=[];for(const side of[-1,1]){const off=side*(w/2+.5),[px,pz]=pt(off,4);
       if(blockedAt(px,pz,2)||lineAt(px,pz,.6,1)||crossing(px,pz,1-axis)||r()<.17){hs.push(0);continue;}
       const hh=7+Math.floor(r()*19),a=pt(off-.5,0),b=pt(off+.5,8);hs.push(hh);
       boxes.push({x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),z0:Math.min(a[1],b[1]),z1:Math.max(a[1],b[1]),y0:0,y1:hh,m:'@gang',solid:true,u:r()<.08?Math.floor(r()*8):-1,shade:.82,tile:3,k:'gangwall',seed:Math.floor(r()*1e6)});}
      if(hs[0]>11&&hs[1]>11&&r()<.22){const y=9.4+r()*2,a=pt(-w/2-1,1),b=pt(w/2+1,7);boxes.push({x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),z0:Math.min(a[1],b[1]),z1:Math.max(a[1],b[1]),y0:y,y1:y+.7,m:'@gang',solid:true,u:-1,shade:.7,tile:3});}
      if(r()<.035){const[px,pz]=pt(0,4);if(!blockedAt(px,pz,3)&&!lineAt(px,pz,0,1))zones.push({x0:px-w/2,x1:px+w/2,z0:pz-3,z1:pz+3,y0:0,y1:4.5,id:'G'+key+axis+i+lvl+s});}
     }else{
      // Lamp posts at the kerb; a few carry a duplicated head.
      for(const side of[-1,1]){const[px,pz]=pt(side*(w/2-1.2),0);if(px<x0||px>=x0+CH||pz<z0||pz>=z0+CH)continue;if(blockedAt(px,pz,1)||lineAt(px,pz,0,1)?.lvl!==lvl)continue;const tall=r()<.06;boxes.push({x0:px-.15,x1:px+.15,z0:pz-.15,z1:pz+.15,y0:0,y1:tall?16:7.5,m:'steelW',solid:true,u:-1,shade:.9,tile:1,k:'post'});}
      if(lvl===0&&r()<.05){const[px,pz]=pt((r()-.5)*w*.6,8);if(!blockedAt(px,pz,6)&&px>=x0&&px<x0+CH&&pz>=z0&&pz<z0+CH)zones.push({x0:px-3-r()*3,x1:px+3+r()*3,z0:pz-3-r()*3,z1:pz+3+r()*3,y0:0,y1:4+r()*3,id:'B'+key+axis+i+s});}
     }
    }
   }
  }
  // Keep only boxes whose start lies in this chunk, so neighbours never double them.
  const own=b=>{const mx=(b.x0+b.x1)/2,mz=(b.z0+b.z1)/2;return mx>=x0&&mx<x0+CH&&mz>=z0&&mz<z0+CH;};
  p={cx,cz,boxes:boxes.filter(own),zones:zones.filter(own)};chunkCache.set(key,p);if(chunkCache.size>300)chunkCache.delete(chunkCache.keys().next().value);return p;
 }

 // ---------- Collision grid ----------
 const grid=new Map(),seen=new Set(),chunkDone=new Set();
 function insert(list){for(const b of list){if(!b.solid)continue;for(let gx=Math.floor(b.x0/CELL);gx<=Math.floor(b.x1/CELL);gx++)for(let gz=Math.floor(b.z0/CELL);gz<=Math.floor(b.z1/CELL);gz++){const k=gx+','+gz;let a=grid.get(k);if(!a){a=[];grid.set(k,a);}a.push(b);}}}
 function ensureChunk(cx,cz){
  const key=cx+','+cz;if(chunkDone.has(key))return;chunkDone.add(key);
  insert(chunkPlan(cx,cz).boxes);
  const x0=cx*CH,z0=cz*CH,rect={x0,x1:x0+CH,z0,z1:z0+CH};
  nearSB(x0+CH/2,z0+CH/2,CH,sb=>{for(const h of sb.halls)if(rectHit(h,rect)&&!seen.has(h.id)){seen.add(h.id);insert(hallPlan(h).boxes);}for(const pl of sb.plazas)if(rectHit(pl,rect)&&!seen.has(pl.id)){seen.add(pl.id);insert(plazaPlan(pl).boxes);}});
 }
 function near(x,z,r){
  ensureChunk(Math.floor(x/CH),Math.floor(z/CH));
  for(const dx of[-r,r])for(const dz of[-r,r])ensureChunk(Math.floor((x+dx)/CH),Math.floor((z+dz)/CH));
  const out=new Set();for(let gx=Math.floor((x-r)/CELL);gx<=Math.floor((x+r)/CELL);gx++)for(let gz=Math.floor((z-r)/CELL);gz<=Math.floor((z+r)/CELL);gz++){const a=grid.get(gx+','+gz);if(a)for(const b of a)out.add(b);}
  return out;
 }
 function support(x,z,feet,base,step=.38,r=.3){let top=base;for(const b of near(x,z,r))if(overlaps(b,x,z,r)&&b.y1<=feet+step+.00001)top=Math.max(top,b.y1);return top;}
 function blocked(x,z,feet,r=.3){for(const b of near(x,z,r))if(overlaps(b,x,z,r)&&b.y1>feet+.38001&&b.y0<feet+1.7-.02)return true;return false;}
 function ceiling(x,z,feet,nextFeet,r=.3){let top=nextFeet;for(const b of near(x,z,r))if(overlaps(b,x,z,r)&&b.y0>=feet+1.7-.001&&b.y0<top+1.7)top=b.y0-1.7;return top;}
 function addExtra(list){insert(list);}
 function hallsNear(x,z,r){const out=[];nearSB(x,z,r,sb=>{for(const h of sb.halls)if(rectHit(h,{x0:x-r,x1:x+r,z0:z-r,z1:z+r}))out.push(hallPlan(h));});return out;}
 function plazasNear(x,z,r){const out=[];nearSB(x,z,r,sb=>{for(const p of sb.plazas)if(rectHit(p,{x0:x-r,x1:x+r,z0:z-r,z1:z+r}))out.push(plazaPlan(p));});return out;}
 function zonesNear(x,z,r){
  const out=[];for(const h of hallsNear(x,z,r))out.push(...h.zones);for(const p of plazasNear(x,z,r))out.push(...p.zones);
  const C0x=Math.floor((x-r)/CH),C1x=Math.floor((x+r)/CH),C0z=Math.floor((z-r)/CH),C1z=Math.floor((z+r)/CH);
  for(let cx=C0x;cx<=C1x;cx++)for(let cz=C0z;cz<=C1z;cz++)out.push(...chunkPlan(cx,cz).zones);
  return out.filter(b=>rectHit(b,{x0:x-r,x1:x+r,z0:z-r,z1:z+r}));
 }
 function loopsNear(x,z){const out=[];for(const h of hallsNear(x,z,4))out.push(...h.loops);return out;}
 // Spawn on the boulevard just south of the origin crossing.
 function spawn(){const x=base(0,0,0)+shift(0,0,0,-30),z=base(1,0,0)-40;return{x,z,yaw:0};}
 function nearestHall(x,z){let best=null,bd=1e9;nearSB(x,z,SB*1.5,sb=>{for(const h of sb.halls){const d=Math.hypot((h.x0+h.x1)/2-x,(h.z0+h.z1)/2-z);if(d<bd){bd=d;best=h;}}});return best?hallPlan(best):null;}
 function nearestPlaza(x,z){let best=null,bd=1e9;nearSB(x,z,SB*1.5,sb=>{for(const p of sb.plazas){const d=Math.hypot(p.cx-x,p.cz-z);if(d<bd){bd=d;best=p;}}});return best?plazaPlan(best):null;}
 return{seed,SB,CH,LEVEL,addExtra,base,width,shift,present,superblock,hallAt,plazaAt,lineAt,roadAt,paved,reserved,placeName,hallPlan,plazaPlan,chunkPlan,hallsNear,plazasNear,zonesNear,loopsNear,support,blocked,ceiling,near,spawn,nearestHall,nearestPlaza,rectHit};
}
const api={create,PALETTE,h32};root.NovaSunnyLayout=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
