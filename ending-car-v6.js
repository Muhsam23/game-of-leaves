/* Abspann Test v6: Limousine und Laterne aus Blender (ending-car-data.js, assets/ending/car-atlas.webp).
   Gleiche Achsen und Maße wie ending-car.js: Front -Z, Fahrerseite -X, Türscharnier an derselben Stelle.
   Ein Texturatlas mit eingebrannter Verschattung, Schmutz und Rost. Flache Schattierung, Lambert. */
(function(root){'use strict';
function decode(s,A){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new A(u.buffer);}
root.NovaEndingCarV6=function(T,atlas){
 const D=root.NOVA_ENDING_CAR_DATA,M=D.meta,cache={};
 function geometry(name){if(cache[name])return cache[name];const p=D.parts[name],g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(decode(p.p,Float32Array),3));g.setAttribute('normal',new T.BufferAttribute(decode(p.n,Float32Array),3));
  g.setAttribute('uv',new T.BufferAttribute(decode(p.uv,Float32Array),2));g.setIndex(new T.BufferAttribute(decode(p.i,Uint16Array),1));g.computeBoundingSphere();return cache[name]=g;}
 atlas.anisotropy=4;
 const paint=new T.MeshLambertMaterial({map:atlas}),basic=c=>new T.MeshBasicMaterial({map:atlas,color:c});
 const mesh=(name,m=paint)=>{const o=new T.Mesh(geometry(name),m);o.name='Sedan '+name;return o;};
 const car=new T.Group();car.name='EndingSedanV6';car.add(mesh('body'));
 // Staubige Scheiben. Auf der Windschutzscheibe haben die Wischer zwei Bögen frei gewischt.
 function canvasTexture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}
 let seed=4117;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function dust(c,w,h,alpha){c.clearRect(0,0,w,h);c.fillStyle='rgba(126,128,112,'+alpha+')';c.fillRect(0,0,w,h);
  for(let i=0;i<900;i++){c.fillStyle='rgba('+(90+rnd()*60|0)+','+(92+rnd()*55|0)+','+(78+rnd()*40|0)+','+(.03+rnd()*.10)+')';const x=rnd()*w,y=rnd()*h,s=1+rnd()*5;c.fillRect(x,y,s,s*(1+rnd()*5));}
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(60,62,52,.10)');g.addColorStop(.75,'rgba(60,62,52,0)');g.addColorStop(1,'rgba(52,48,38,.42)');c.fillStyle=g;c.fillRect(0,0,w,h);}
 const sideDust=canvasTexture(128,64,(c,w,h)=>dust(c,w,h,.15));
 const screenDust=canvasTexture(256,128,(c,w,h)=>{dust(c,w,h,.26);c.globalCompositeOperation='destination-out';
  for(const [px,r]of [[.30,.50],[.74,.50]]){c.fillStyle='rgba(0,0,0,.80)';c.beginPath();c.moveTo(px*w,h*1.02);c.arc(px*w,h*1.02,r*w*.62,Math.PI*1.08,Math.PI*1.92);c.closePath();c.fill();}
  c.globalCompositeOperation='source-over';});
 const glassMat=map=>new T.MeshLambertMaterial({map,color:0x6f7872,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false});
 const side=glassMat(sideDust),screen=glassMat(screenDust);
 function quad(parent,p,m,name){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const o=new T.Mesh(g,m);o.name=name;o.renderOrder=3;parent.add(o);return o;}
 quad(car,[[-.80,1.058,-.985],[.80,1.058,-.985],[.688,1.588,-.702],[-.688,1.588,-.702]],screen,'Windscreen');
 quad(car,[[.80,1.058,1.295],[-.80,1.058,1.295],[-.688,1.588,1.022],[.688,1.588,1.022]],side,'RearScreen');
 quad(car,[[.838,1.05,-.955],[.838,1.05,.228],[.722,1.585,.228],[.722,1.585,-.685]],side,'GlassFrontRight');
 for(const s of [-1,1])quad(car,[[s*.838,1.05,.305],[s*.836,1.05,1.215],[s*.722,1.585,.975],[s*.722,1.585,.305]],side,'GlassRear');
 const door=new T.Group();door.name='DriverDoor';door.position.fromArray(M.door);door.add(mesh('door'));car.add(door);
 const h=M.door;quad(door,[[-.840-h[0],1.05,-.878-h[2]],[-.840-h[0],1.05,.224-h[2]],[-.733-h[0],1.572,.224-h[2]],[-.733-h[0],1.572,-.632-h[2]]],side,'DoorGlass');
 const wheels=[];for(const [x,y,z]of M.wheels){const w=new T.Group();w.position.set(x,y,z);const m=mesh('wheel');if(x<0)m.rotation.y=Math.PI;w.add(m);w.userData.side=x<0?-1:1;car.add(w);wheels.push(w);}
 const steer=mesh('steer');steer.position.fromArray(M.steer);const steerAxis=new T.Vector3(0,-Math.sin(M.steerTilt),Math.cos(M.steerTilt)).normalize();car.add(steer);
 const headLens=basic(0x6e7064),tailLens=basic(0x5a5a5a);
 car.add(mesh('headlens',headLens),mesh('taillens',tailLens),mesh('dials'));
 // Instrumente: zwei Rundanzeigen, dazwischen Kontrollleuchten. Die Beleuchtung schaltet der Abspann.
 const dialTex=canvasTexture(256,64,(c,w,h)=>{c.fillStyle='#050605';c.fillRect(0,0,w,h);
  for(const [cx,max,red]of [[62,180,0],[194,8,1]]){c.fillStyle='#0b0d0b';c.beginPath();c.arc(cx,34,27,0,7);c.fill();c.strokeStyle='#cfe3c4';c.lineWidth=1.3;
   for(let i=0;i<=12;i++){const a=Math.PI*(.85+1.3*i/12),r0=i%2?22:19;c.strokeStyle=red&&i>9?'#e5563c':'#cfe3c4';c.beginPath();c.moveTo(cx+Math.cos(a)*r0,34+Math.sin(a)*r0);c.lineTo(cx+Math.cos(a)*25,34+Math.sin(a)*25);c.stroke();}
   c.strokeStyle='#f2a04a';c.lineWidth=1.6;const a=Math.PI*(red?.98:.87);c.beginPath();c.moveTo(cx,34);c.lineTo(cx+Math.cos(a)*21,34+Math.sin(a)*21);c.stroke();c.fillStyle='#1a1c19';c.beginPath();c.arc(cx,34,3.4,0,7);c.fill();}
  c.fillStyle='#b9d2ad';for(let i=0;i<4;i++)c.fillRect(110+i*10,46,6,3);});
 const dialMat=new T.MeshBasicMaterial({map:dialTex,color:0x161614}),warnMat=new T.MeshBasicMaterial({color:0x1a0605});
 const dials=new T.Mesh(new T.PlaneGeometry(.30,.075),dialMat);dials.position.set(-.40,1.0565,-.7215);dials.rotation.x=-.25;car.add(dials);
 for(const dx of [-.012,.012]){const lampDot=new T.Mesh(new T.PlaneGeometry(.012,.008),warnMat);lampDot.position.set(-.40+dx,1.062,-.7195);lampDot.rotation.x=-.25;car.add(lampDot);}
 const wipers=[];for(const k of ['L','R']){const w=mesh('wiper'+k);w.position.fromArray(M.wipers[k]);car.add(w);wipers.push(w);}
 const wiperAxis=new T.Vector3().fromArray(M.wipers.axis).normalize();
 function lamp(){const g=new T.Group();g.name='Laterne';g.add(mesh('lamp'));const lens=basic(0x6b6654);g.add(mesh('lamplens',lens));return{group:g,lens,lensAt:new T.Vector3().fromArray(M.lampLens)};}
 return{car,door,wheels,steer,steerAxis,wipers,wiperAxis,headLens,tailLens,dialMat,warnMat,lamp,meta:M,materials:{paint,side,screen}};
};
})(window);
