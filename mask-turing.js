/* Episode RECHNER: nach der Trommel wird deren Filmrand zum Band einer Turingmaschine. Sie berechnet Scheibe für Scheibe die
   eigene Gestalt mit der GP-5. Die Scheiben stehen längs, von den Füßen bis zum Scheitel: zuerst entsteht an der Leuchtwand
   das Profil mit der Maske, von dieser Scheibe aus wächst die Gestalt nach beiden Seiten. Sie wird nie ganz. Sie bleibt ein
   Stapel, hebt Scheibe für Scheibe den Kopf, und der Blick geht zwischen zwei Scheiben durch ihr Augenglas in den Kopf zurück.
   Gebaut ist alles liegend (y = Stapelrichtung, x = Höhe der Gestalt); die Gruppe rig kippt es um 90° auf.
   Gerechnet wird wirklich: aus dem Modell der Gestalt wird für jede Scheibe der Umriss gelesen und als Lochmarken auf das
   Band geschrieben. Die Maschine (vier Zustände, sechs Zeichen, siehe RULES) füllt dazwischen. Was sie schreibt, ist die
   Scheibe. Gelochter Kinofilm als Band ist keine Erfindung, so speicherte Zuses Z3.
   Alles hängt nur von s.turT ab (Sekunden seit Beginn, NovaMaskState.TUR), darum lässt sich beliebig springen.
   Flächen: Fotos aus dem Spiel (RECHNER_CREDITS.txt), Teile der Maschine aus den Maskenfotos. Maße in Metern. */
window.NovaMaskTuring=(()=>{
 'use strict';
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},lerp=(a,b,t)=>a+(b-a)*t,fract=x=>x-Math.floor(x),hash=n=>{n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);};
 const COLS=256,ROWS=48,FINE=2,SLABS=37,GAP=.50,REST=.42,Y0=.40;

 // ---------- die Maschine ----------
 // Zeichen: 0 leer, 1 Loch (Rand), 2 gefüllt, 3 Loch geschlossen, 4 Ende der Zeile, 5 Ende des Bandes.
 // Zustände: А draußen, Б drinnen, В zurück, Г weiter zur nächsten Zeile. Eintrag: [schreiben, Schritt, Zustand].
 const NAMES=['А','Б','В','Г'],HALT=4,RULES=[
  [[0,1,0],[1,1,1],[2,1,0],[3,1,0],[4,-1,2],[5,-1,2]],
  [[2,1,1],[1,1,0],[2,1,1],[3,1,1],[4,-1,2],[5,-1,2]],
  [[0,-1,2],[3,-1,2],[2,-1,2],[3,-1,2],[4,1,3],[5,1,3]],
  [[0,1,3],[1,1,3],[2,1,3],[3,1,3],[4,1,0],[5,0,HALT]]];
 const LINE=COLS+1,TAPE=LINE*ROWS+1;
 function run(tape,trace=null){
  let i=1,q=0,n=0;
  while(q!==HALT&&n<2e5){const a=tape[i],r=RULES[q][a];if(trace){trace.pos.push(i);trace.state.push(q);trace.read.push(a);if(r[0]!==a)trace.write.push([n,i,r[0]]);}tape[i]=r[0];i+=r[1];q=r[2];n++;}
  return n;
 }
 // Das Band liegt in Schlangen auf dem Tisch: Zeile 0 vorn, jede zweite läuft zurück.
 const cellOf=i=>{if(i<=0)return[-1,0];const k=i-1,r=Math.floor(k/LINE),c=k%LINE;if(c===COLS)return[r%2?-1:COLS,r+.5];return[r%2?COLS-1-c:c,r];};

 function create(THREE,textures,figure,S=window.NovaMaskState){
  const T=S.TUR,P=textures.rechner||{},scene=new THREE.Scene();scene.name='Rechner';scene.background=new THREE.Color(0x0c0d0b);scene.fog=new THREE.FogExp2(0x191b17,.045);
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),rig=new THREE.Group();rig.name='Aufgekippt';rig.rotation.z=Math.PI/2;scene.add(rig);

  // ---------- Gestalt einlesen: Dreiecke in Ruhelage, Kopf gesenkt ----------
  const model=figure.userData.model||null,BOW=.36;if(figure.userData.animate)figure.userData.animate(0);
  if(model){model.bones.head.rotation.set(BOW,0,0);model.bones.neck.rotation.x+=.05;}
  figure.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(figure.matrixWorld).invert(),M=new THREE.Matrix4(),N=new THREE.Matrix3(),parts=[],lo=V(1e9,1e9,1e9),hi=V(-1e9,-1e9,-1e9),glasses=[];
  const OPEN=/lapel|pocket|bag_strap|satchel_flap|scarf_tail|^Glas$|Filterdeckel|Filterboden/,GLOSS=/Metallring|Rändelring|Anschluss|Gewinde|Filter|Kante/;
  figure.traverse(o=>{
   if(!o.isMesh||/innen/.test(o.name))return;for(let p=o;p&&p!==figure;p=p.parent)if(!p.visible)return;
   const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,mat=[].concat(o.material)[0];
   M.multiplyMatrices(inv,o.matrixWorld);N.getNormalMatrix(M);const pos=new Float32Array(p.count*3),nor=new Float32Array(p.count*3),uv=new Float32Array(p.count*2),v=V(0,0,0);
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(M);lo.min(v);hi.max(v);v.toArray(pos,i*3);v.fromBufferAttribute(n,i).applyMatrix3(N).normalize().toArray(nor,i*3);if(u){uv[i*2]=u.getX(i);uv[i*2+1]=u.getY(i);}}
   if(g!==o.geometry)g.dispose();
   const kind=o.name==='Glas'?'glas':mat.map&&mat.map===textures.maskAtlas?(GLOSS.test(o.name)?'glanz':'gummi'):mat.name==='Karin_black_wool'?'wolle':'stoff';
   if(kind==='glas'){const c=V(0,0,0);o.getWorldPosition(c).applyMatrix4(inv);glasses.push({c,n:V(0,0,1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).normalize()});}
   parts.push({pos,nor,uv,kind,closed:!OPEN.test(o.name),mat});
  });
  const midY=(lo.y+hi.y)/2,H=hi.x-lo.x,h=H/SLABS,midZ=(lo.z+hi.z)/2,CW=(hi.y-lo.y+.03)/COLS,CH=(hi.z-lo.z+.03)/ROWS,W=CW*COLS,D=CH*ROWS;
  const lay=(x,y,z)=>[y-midY,hi.x-x,z-midZ];
  for(const p of parts)for(let i=0;i<p.pos.length;i+=3){const a=lay(p.pos[i],p.pos[i+1],p.pos[i+2]),nx=p.nor[i],ny=p.nor[i+1];p.pos[i]=a[0];p.pos[i+1]=a[1];p.pos[i+2]=a[2];p.nor[i]=ny;p.nor[i+1]=-nx;}
  for(const g of glasses){g.c.set(...lay(g.c.x,g.c.y,g.c.z));g.n.set(g.n.y,-g.n.x,g.n.z);}glasses.sort((a,b)=>a.c.y-b.c.y);
  const pivot=V(W*.34,H*.5,0);if(model){model.bones.head.getWorldPosition(pivot).applyMatrix4(inv);pivot.set(...lay(pivot.x,pivot.y,pivot.z));}
  const cellX=c=>(c+.5)*CW-W/2,cellZ=r=>D/2-(r+.5)*CH;

  // ---------- Querschnitte: jede geschlossene Fläche wird für sich gefüllt, dann übereinandergelegt ----------
  const FC=COLS*FINE,FR=ROWS*FINE,SUB=2,SECTIONS=SLABS+1,TX=5,TY=Math.ceil(SECTIONS/TX),atlas=new Uint8Array(FC*TX*FR*TY*4),spanZ=[];
  const levelY=s=>clamp(s*h,.0031,H-.0031)+1.7e-5;
  const inputs=[],score=[];let steps=0,wrong=0,MID=SLABS>>1;const trace={pos:[],state:[],read:[],write:[]};
  {
   // Strahlen quer durch den Körper, von links nach rechts, vier je Bildpunkt. Je Fläche zählt, ob ein Schnitt zwischen
   // Eintritt und Austritt liegt. Nur in dieser Richtung sind alle Hüllen geschlossen (Maske, Jacke, Kapuze).
   const NX=FC*SUB,NZ=FR*SUB,bits=new Uint8Array(FC*FR*SECTIONS),deep=new Uint8Array(FC*FR*SECTIONS),first=new Int32Array(NX*NZ).fill(-1);
   for(const p of parts){
    if(!p.closed)continue;const q=p.pos,next=[],ys=[],seen=[];
    for(let i=0;i<q.length;i+=9){
     const X=e=>(q[i+e*3]+W/2)/W*NX-.5+1.3e-4,Z=e=>(q[i+e*3+2]+D/2)/D*NZ-.5+1.7e-4,t=[0,1,2].map(e=>[X(e),Z(e),q[i+e*3+1]]),z0=Math.min(t[0][1],t[1][1],t[2][1]),z1=Math.max(t[0][1],t[1][1],t[2][1]);
     for(let r=Math.max(0,Math.ceil(z0));r<z1&&r<NZ;r++){
      const c=[];for(let e=0;e<3;e++){let a=t[e],b=t[(e+1)%3];if((a[1]<=r)===(b[1]<=r))continue;if(a[1]>b[1])[a,b]=[b,a];const f=(r-a[1])/(b[1]-a[1]);c.push([a[0]+(b[0]-a[0])*f,a[2]+(b[2]-a[2])*f]);}
      if(c.length<2)continue;const [l,m]=c[0][0]<c[1][0]?c:[c[1],c[0]];
      for(let x=Math.max(0,Math.ceil(l[0]));x<m[0]&&x<NX;x++){const o=r*NX+x;if(first[o]<0)seen.push(o);ys.push(l[1]+(m[1]-l[1])*(x-l[0])/(m[0]-l[0]));next.push(first[o]);first[o]=ys.length-1;}
     }
    }
    for(const o of seen){
     const l=[];for(let k=first[o];k>=0;k=next[k])l.push(ys[k]);first[o]=-1;if(l.length%2)continue;l.sort((a,b)=>a-b);
     const x=o%NX,r=(o-x)/NX,sub=(r%SUB)*SUB+x%SUB,at=Math.floor(r/SUB)*FC+Math.floor(x/SUB);
     for(let k=0;k<l.length;k+=2)for(let s=Math.max(0,Math.floor(l[k]/h)-1);s<SECTIONS&&s*h<l[k+1]+h;s++){const y=levelY(s);if(y>l[k]&&y<=l[k+1]){const a=s*FC*FR+at;bits[a]|=1<<sub;if(!sub)deep[a]++;}}
    }
   }
   const cover=new Float32Array(FC*FR);
   for(let s=0;s<SECTIONS;s++){
    let z0=1e9,z1=-1e9;const nest=deep.subarray(s*FC*FR,(s+1)*FC*FR);
    for(let a=0;a<FC*FR;a++){let b=bits[s*FC*FR+a],n=0;while(b){n+=b&1;b>>=1;}cover[a]=n/4;if(n>1){const zz=(Math.floor(a/FC)+.5)/FR*D-D/2;z0=Math.min(z0,zz);z1=Math.max(z1,zz);}}
    spanZ.push(z1>z0?[z0-.012,z1+.012]:[-.03,.03]);
    // Aus dem Umriss die Lochmarken: erste und letzte Zelle jedes Stücks. Einzelne Zellen kann das Programm nicht unterscheiden.
    const tape=new Uint8Array(TAPE),want=new Uint8Array(TAPE);for(let r=0;r<=ROWS;r++)tape[r*LINE]=want[r*LINE]=r===ROWS?5:4;
    for(let r=0;r<ROWS;r++){
     const on=new Uint8Array(COLS+2);for(let c=0;c<COLS;c++){let m=0;const fr=FR-1-r*FINE;for(let a=0;a<FINE;a++)for(let b=0;b<FINE;b++)m+=cover[(fr-a)*FC+c*FINE+b];on[c+1]=m>FINE*FINE*.5?1:0;}
     for(let c=1;c<=COLS;c++)if(on[c]&&!on[c-1]&&!on[c+1])on[c]=0;
     for(let c=0;c<COLS;c++)if(on[c+1]){const i=1+r*LINE+(r%2?COLS-1-c:c),edge=!on[c]||!on[c+2];if(edge)tape[i]=1;want[i]=edge?3:2;}
    }
    inputs.push(tape.slice());steps+=run(tape);for(let i=0;i<TAPE;i++)if(tape[i]!==want[i])wrong++;
    {let head=0,leg=0,all=0;for(let i=1;i<TAPE;i++)if(tape[i]>1&&tape[i]<4){const c=cellOf(i)[0];all++;if(c>COLS*.86)head++;else if(c<COLS*.30)leg++;}score.push(Math.min(head/900,1)*Math.min(leg/1100,1)*all);}
    const ox=s%TX*FC,oy=Math.floor(s/TX)*FR;
    for(let r=0;r<FR;r++)for(let x=0;x<FC;x++){const o=r*FC+x,a=((oy+r)*FC*TX+ox+x)*4,cr=ROWS-1-(r>>1),cc=x>>1,i=1+cr*LINE+(cr%2?COLS-1-cc:cc);atlas[a]=Math.round(cover[o]*255);atlas[a+1]=Math.min(255,nest[o]*60);atlas[a+2]=tape[i]>1&&tape[i]<4?255:0;atlas[a+3]=255;}
   }
  }
  {const worth=s=>score[s]*(1-.03*Math.abs(s-SLABS/2));for(let s=8;s<SLABS-8;s++)if(worth(s)>worth(MID))MID=s;}run(inputs[MID],trace);
  const nHi=SLABS-1-MID,nLo=MID,LAYERS=Math.max(nHi,nLo)+1,EYE=glasses[0]||{c:V(W*.4,H*.45,.1),n:V(0,0,1)},eyeOther=glasses[1]||EYE,GLASS=Math.abs(EYE.c.y/h-MID)<Math.abs(eyeOther.c.y/h-MID)?EYE:eyeOther,SLIT=Math.round(GLASS.c.y/h);
  const tSec=new THREE.DataTexture(atlas,FC*TX,FR*TY,THREE.RGBAFormat,THREE.UnsignedByteType);tSec.magFilter=THREE.LinearFilter;tSec.minFilter=THREE.LinearMipmapLinearFilter;tSec.generateMipmaps=true;tSec.needsUpdate=true;

  // ---------- Gestalt in Scheiben schneiden ----------
  const shells={};
  for(const p of parts){
   const out=shells[p.kind]||(shells[p.kind]={pos:[],nor:[],uv:[],slab:[],map:p.mat.map});
   const put=(poly,k)=>{for(let j=1;j<poly.length-1;j++)for(const v of [poly[0],poly[j],poly[j+1]]){out.pos.push(v[0],v[1],v[2]);out.nor.push(v[3],v[4],v[5]);out.uv.push(v[6],v[7]);out.slab.push(k);}};
   const cut=(poly,y,keep)=>{const r=[];for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],da=(a[1]-y)*keep,db=(b[1]-y)*keep;if(da>=0)r.push(a);if((da>0&&db<0)||(da<0&&db>0)){const t=da/(da-db);r.push(a.map((v,m)=>v+(b[m]-v)*t));}}return r;};
   for(let i=0;i<p.pos.length/3;i+=3){
    const tri=[0,1,2].map(e=>{const a=(i+e)*3,b=(i+e)*2;return[p.pos[a],p.pos[a+1],p.pos[a+2],p.nor[a],p.nor[a+1],p.nor[a+2],p.uv[b],p.uv[b+1]];});
    const y0=Math.min(tri[0][1],tri[1][1],tri[2][1]),y1=Math.max(tri[0][1],tri[1][1],tri[2][1]),k0=clamp(Math.floor(y0/h+1e-6),0,SLABS-1),k1=clamp(Math.ceil(y1/h-1e-6)-1,k0,SLABS-1);
    if(k0===k1){put(tri,k0);continue;}
    for(let k=k0;k<=k1;k++){let q=tri;if(k>k0)q=cut(q,k*h,1);if(k<k1)q=cut(q,(k+1)*h,-1);if(q.length>2)put(q,k);}
   }
  }

  // ---------- gemeinsame Verformung: Stapel mit Lücken, Schließen, Kopf heben ----------
  const U={uCur:{value:0},uDev:{value:0},uH:{value:h},uMid:{value:MID},uBase:{value:Y0+h/2},uGap:{value:GAP},uSlit:{value:SLIT},uOpen:{value:0},uGrow:{value:0},uSweep:{value:new THREE.Vector2(1,0)},uLift:{value:0},uBow:{value:-BOW-.03},uWave:{value:0},uPivot:{value:pivot},uBreath:{value:0},uTime:{value:0},
   uMilk:{value:new THREE.Color(.86,.79,.64)},tSec:{value:tSec},uTiles:{value:new THREE.Vector2(TX,TY)},uGrid:{value:new THREE.Vector4(W,D,CW,CH)},tFrame:{value:textures.memory||null},uHot:{value:0}};
  const GLV=`
 uniform float uCur,uH,uMid,uBase,uGap,uSlit,uOpen,uGrow,uBreath,uLift,uBow,uWave,uTime;uniform vec2 uSweep;uniform vec3 uPivot;
 varying vec3 vFig;varying float vSlab,vOrd;
 float tHash(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
 // Jede Scheibe hebt den Kopf für sich, die äußeren etwas später.
 vec2 tTurn(float slab,float x){float u=clamp(uLift*1.7-.7*min(1.,abs(slab-uMid)/9.),0.,1.),a=uBow*u*u*(3.-2.*u)*smoothstep(uPivot.x-.05,uPivot.x+.05,x);return vec2(cos(a),sin(a));}
 vec3 tPlace(vec3 p,float slab){
  float d=slab-uMid,ord=abs(d),at=floor(uCur),inner=(d<-.5?slab+1.:slab)*uH,grow=ord<at-.5?1.:ord<.5?uGrow:smoothstep(0.,.045,(uSweep.y-p.z)*uSweep.x),e=slab+.5-uSlit;
  vFig=p;vSlab=slab;vOrd=ord;
  vec2 t=tTurn(slab,p.x);vec3 q=p-uPivot;q=vec3(q.x*t.x-q.z*t.y,0.,q.x*t.y+q.z*t.x)+uPivot;
  q.y=uBase+inner-(uMid+.5)*uH+(p.y-inner)*grow+d*uGap*uH+uOpen*sign(e)*exp(-(abs(e)-.5)/5.);
  q.x+=(tHash(slab+11.)-.5)*.0026+uWave*.0035*sin(slab*.41-uTime*.83+1.);q.z+=(tHash(slab+23.)-.5)*.0030+uWave*.0070*sin(slab*.62-uTime*1.13);
  float chest=exp(-pow((p.x-uPivot.x+.30)/.13,2.));q.z+=uBreath*.006*chest*smoothstep(-.05,.12,p.z);q.x+=uBreath*.003*smoothstep(uPivot.x-.45,uPivot.x-.1,p.x);
  return q;
 }`;
  const GLF=`
 uniform float uCur,uDev,uH,uTime,uHot,uGrow;uniform vec2 uSweep,uTiles;uniform vec3 uMilk;uniform vec4 uGrid;uniform sampler2D tSec;
 varying vec3 vFig;varying float vSlab,vOrd;const float vOpen=1.;
 void tExist(){float at=floor(uCur),k=floor(vOrd+.5);if(k>at+.5)discard;if(abs(k-at)<.5){if(k>.5){if((uSweep.y-vFig.z)*uSweep.x<0.)discard;}else if(uGrow<.002)discard;}}
 float tFresh(){return 1.-smoothstep(.25,2.6,uDev-floor(vOrd+.5)-1.);}`;
  const inject=(mat,frag,key,extra='')=>{
   mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader='attribute float aSlab;'+GLV+'\n'+extra+sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed=tPlace(position,aSlab);').replace('#include <beginnormal_vertex>','vec2 tN=tTurn(aSlab,position.x);vec3 objectNormal=vec3(normal.x*tN.x-normal.z*tN.y,normal.y,normal.x*tN.y+normal.z*tN.x);');
    sh.fragmentShader=GLF+'\n'+extra+sh.fragmentShader.replace('void main() {','void main() {\n tExist();');frag&&(sh.fragmentShader=frag(sh.fragmentShader));};
   mat.customProgramCacheKey=()=>'turing-'+key;return mat;
  };
  // Neue Scheiben sind erst rohes, milchiges Filmmaterial. Das Foto der Oberfläche entwickelt sich über die nächsten Scheiben.
  const skin=key=>f=>f.replace('#include <map_fragment>',`#include <map_fragment>
   {float yy=vFig.y/uH,e=min(fract(yy),1.-fract(yy))*uH,fresh=tFresh();
    float grey=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,uMilk*(.52+.75*grey),fresh*.9);
    diffuseColor.rgb*=mix(1.,.50+.50*smoothstep(0.,.0085,e),vOpen);
    diffuseColor.rgb=mix(diffuseColor.rgb,uMilk*mix(vec3(.42,.34,.25),vec3(.95),fresh),vOpen*(1.-smoothstep(.0007,.0016,e))*.8);}`);
  const env=new THREE.WebGLCubeRenderTarget(128,{format:THREE.RGBFormat,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});env.texture.encoding=THREE.sRGBEncoding;
  const Lam=o=>new THREE.MeshLambertMaterial(o),Pho=o=>new THREE.MeshPhongMaterial(o),Bas=o=>new THREE.MeshBasicMaterial(o);
  const LOOK={
   stoff:()=>Lam({map:shells.stoff.map||null,side:THREE.DoubleSide}),wolle:()=>Lam({map:shells.wolle.map||null,side:THREE.DoubleSide}),
   gummi:()=>Pho({map:textures.maskAtlas||null,color:0xcfcabd,shininess:22,specular:0x242320,side:THREE.DoubleSide}),
   glanz:()=>Pho({map:textures.maskAtlas||null,shininess:70,specular:0x8a8a84,envMap:env.texture,combine:THREE.MixOperation,reflectivity:.26,side:THREE.DoubleSide}),
   glas:()=>Pho({color:0x0a0d0c,shininess:160,specular:0xffffff,envMap:env.texture,combine:THREE.AddOperation,reflectivity:.55})};
  const body=new THREE.Group();body.name='Berechnete Gestalt';rig.add(body);
  const depthMat=inject(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),null,'tiefe');
  let triangles=0;
  for(const [kind,d]of Object.entries(shells)){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(d.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(d.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(d.uv,2));g.setAttribute('aSlab',new THREE.Float32BufferAttribute(d.slab,1));triangles+=d.slab.length/3;
   const m=new THREE.Mesh(g,inject(LOOK[kind](),skin(kind),kind));m.name='Scheiben '+kind;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=depthMat;body.add(m);
  }
  // Schnittflächen: je Scheibe oben und unten. Umriss aus dem Querschnitt, Fläche aus den Filmzeilen, die die Maschine geschrieben hat.
  {
   const pos=[],nor=[],uv=[],slab=[],sec=[];
   for(let k=0;k<SLABS;k++)for(const top of [0,1]){const y=clamp((k+top)*h,0,H)+(top?-1e-4:1e-4),s=k+top;for(let e=0;e<22;e++){const z0=-D/2+D*e/22,z1=z0+D/22,q=[[-W/2,z0],[W/2,z0],[W/2,z1],[-W/2,z1]];for(const j of top?[0,2,1,0,3,2]:[0,1,2,0,2,3]){pos.push(q[j][0],y,q[j][1]);nor.push(0,top?1:-1,0);uv.push(0,0);slab.push(k);sec.push(s);}}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('aSlab',new THREE.Float32BufferAttribute(slab,1));g.setAttribute('aSec',new THREE.Float32BufferAttribute(sec,1));
   const mat=Lam({color:0xffffff});
   mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader='attribute float aSlab,aSec;varying float vSec;'+GLV+'\n'+sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed=tPlace(position,aSlab);vSec=aSec;');
    sh.fragmentShader='varying float vSec;uniform float uMid;uniform sampler2D tFrame;'+GLF+`
 vec4 tCut(float s,vec2 p,float l){vec2 t=clamp(p,vec2(.004),vec2(.996));float c=mod(s+.5,uTiles.x);return texture2DLodEXT(tSec,(vec2(floor(c),floor((s+.5)/uTiles.x))+t)/uTiles,l);}
`+sh.fragmentShader.replace('void main() {','void main() {\n tExist();').replace('#include <map_fragment>',`
   vec2 p=vFig.xz/uGrid.xy+.5;float sec=floor(vSec+.5);vec4 a=tCut(sec,p,0.);if(a.r<.5||vOpen<.01)discard;
   vec2 c=p*vec2(${COLS}.,${ROWS}.),f=fract(c),fw=fwidth(c);
   float inner=smoothstep(.62,.99,tCut(sec,p,2.).r),line=(1.-smoothstep(.02,.05+fw.y,min(f.y,1.-f.y)))*(1.-smoothstep(.25,.8,fw.y)),bar=(1.-smoothstep(.015,.04+fw.x,min(f.x,1.-f.x)))*(1.-smoothstep(.25,.8,fw.x));
   vec3 pic=texture2D(tFrame,(vec2(.18,.12)+.64*f+floor(c)*vec2(.0011,.0023))).rgb;float show=(1.-smoothstep(.10,.45,fw.x))*.5;
   float layer=a.g*4.25,ring=smoothstep(.2,.5,abs(fract(layer+.5)-.5)*2.);
   vec3 milk=uMilk*mix(.70,1.12,inner)*(1.-.16*step(1.5,layer)*(1.-inner)-.10*ring);
   milk=mix(milk,milk*(.35+1.1*dot(pic,vec3(.33))),show);milk*=1.-.42*line-.22*bar;
   float way=vNormalY>0.?1.:-1.,no=vSlab+way,on=abs(no-uMid)-floor(uCur),above=(no<-.5||no>${SLABS}.-.5||on>.5?0.:on<-.5?1.:smoothstep(0.,.05,(uSweep.y-vFig.z)*uSweep.x))*tCut(clamp(sec+way,0.,${SECTIONS-1}.),p,3.).r;
   float old=1.-tFresh();milk*=mix(vec3(1.),vec3(.44,.36,.27),old);diffuseColor.rgb=milk*mix(1.,mix(.16,.10,old),above);`).replace('#include <emissivemap_fragment>',`
   {float fresh=tFresh(),edge=abs(floor(vOrd+.5)-floor(uCur))<.5&&vOrd>.5?exp(-max(0.,(uSweep.y-vFig.z)*uSweep.x)/.022):0.;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.52)*(uHot*fresh*.10+edge*.20);}`);
    sh.vertexShader='varying float vNormalY;\n'+sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvNormalY=normal.y;');sh.fragmentShader='varying float vNormalY;\n#if __VERSION__<300\n#ifndef GL_EXT_shader_texture_lod\n#define texture2DLodEXT(t,u,l) texture2D(t,u)\n#endif\n#endif\n'+sh.fragmentShader;};
   mat.customProgramCacheKey=()=>'turing-schnitt';mat.extensions={derivatives:true,shaderTextureLOD:true};
   const m=new THREE.Mesh(g,mat);m.name='Schnittflächen';m.frustumCulled=false;m.receiveShadow=true;body.add(m);
  }

  // ---------- das Band: Zellen der untersten Scheibe mit dem Schritt, in dem sie geschrieben werden ----------
  const marks=[];const cells=new Float32Array(COLS*ROWS*4).fill(1e9);
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)cells[(r*COLS+c)*4+2]=0;
  for(const [n,i,w]of trace.write){const [c,r]=cellOf(i),o=(r*COLS+c)*4;cells[o+(w===2?0:1)]=n;if(w===3)cells[o+2]=1;}
  trace.read.forEach((a,n)=>{if(a===1){const [c,r]=cellOf(trace.pos[n]);if(trace.state[n]<2)marks.push([n,r,c]);}});
  const tCell=new THREE.DataTexture(cells,COLS,ROWS,THREE.RGBAFormat,THREE.FloatType);tCell.minFilter=tCell.magFilter=THREE.NearestFilter;tCell.needsUpdate=true;
  // Beginn mitten in der Arbeit: eine Zeile im vorderen Drittel der Sohlen, drei Zellen vor dem ersten Loch.
  const rowsUsed=[...new Set(marks.map(m=>m[1]))],row0=(()=>{let r=rowsUsed[Math.floor(rowsUsed.length*.30)]||10;return r%2?r:r+1;})(),startMark=marks.find(m=>m[1]===row0)||marks[0]||[10,0,0],N0=Math.max(0,startMark[0]-3),N1=Math.min(trace.pos.length-2,(rowsUsed[rowsUsed.length-1]+1.5)*LINE*3|0);
  // Schritte über die Zeit: erst einzeln zum Mitlesen, dann immer schneller, bis die Zeilen verschwimmen.
  const SLOW=7,R0=1.25,R1=2.9,NS=R0*SLOW+(R1-R0)*SLOW/2,FAST=T.fill-SLOW;
  const RATE=(()=>{let a=.01,b=4;const need=Math.max(50,N1-N0-NS);for(let i=0;i<60;i++){const k=(a+b)/2;if(R1/k*(Math.exp(k*FAST)-1)<need)a=k;else b=k;}return(a+b)/2;})();
  const stepAt=t=>t<=0?N0:t<SLOW?N0+R0*t+(R1-R0)*t*t/(2*SLOW):N0+NS+R1/RATE*(Math.exp(RATE*Math.min(FAST,t-SLOW))-1);
  const rateAt=t=>t<SLOW?R0+(R1-R0)*Math.max(0,t)/SLOW:R1*Math.exp(RATE*Math.min(FAST,t-SLOW));
  const place=(n,out)=>{const k=clamp(Math.floor(n),0,trace.pos.length-2),[c0,r0]=cellOf(trace.pos[k]),[c1,r1]=cellOf(trace.pos[k+1]),f=n-k;out.x=cellX(lerp(c0,c1,f));out.z=cellZ(lerp(r0,r1,f));return out;};

  // ---------- Bauteile ----------
  const at=textures.maskAtlas||null,band=(g,a,b,u0=.25,u1=1)=>{const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,u0+(u1-u0)*uv.getX(i),1-(b-(b-a)*uv.getY(i))/2048);return g;};
  const boxM=(w,hh,d,k)=>{const g=new THREE.BoxGeometry(w,hh,d),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i));uv.setXY(i,(ax>.5?p.getZ(i):p.getX(i))/k+.13,(ay>.5?p.getZ(i):p.getY(i))/k+.27);}return g;};
  function merge(list){const src=list.map(g=>g.index?g.toNonIndexed():g),out=new THREE.BufferGeometry();for(const [name,size]of [['position',3],['normal',3],['uv',2]]){const a=new Float32Array(src.reduce((n,g)=>n+g.attributes[name].array.length,0));let o=0;for(const g of src){a.set(g.attributes[name].array,o);o+=g.attributes[name].array.length;}out.setAttribute(name,new THREE.BufferAttribute(a,size));}src.forEach(g=>g.dispose());out.computeBoundingSphere();return out;}
  const cyl=(r,l,n=16,r2=r)=>new THREE.CylinderGeometry(r2,r,l,n);
  const wear=textures.rust||null,steel=Pho({color:0x34342f,shininess:60,specular:0x4c4a44,envMap:env.texture,combine:THREE.MixOperation,reflectivity:.62}),ringMat=Pho({map:at,shininess:80,specular:0x9a9a94,envMap:env.texture,combine:THREE.MixOperation,reflectivity:.34,side:THREE.DoubleSide}),bakelite=Pho({map:at,shininess:45,specular:0x3a332c,envMap:env.texture,combine:THREE.MixOperation,reflectivity:.09}),sleeve=Pho({map:wear,color:0xb9b8b0,shininess:40,specular:0x55534c,envMap:env.texture,combine:THREE.MixOperation,reflectivity:.16}),
   paint=Pho({map:P['f-green']||null,color:0x9aa79a,shininess:30,specular:0x23261f}),rusty=Lam({map:textures.rust||null,color:0xa8a094}),spindle=Pho({color:0x565650,shininess:60,specular:0x8a887e,envMap:env.texture,combine:THREE.MixOperation,reflectivity:.55});
  // Gewinde der Spindeln: dreht sich beim Heben mit.
  const uSpin={value:0};spindle.onBeforeCompile=sh=>{sh.uniforms.uSpin=uSpin;sh.vertexShader='varying vec3 vL;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position;');sh.fragmentShader='uniform float uSpin;varying vec3 vL;\n'+sh.fragmentShader.replace('#include <map_fragment>','{float q=vL.y/.010+atan(vL.z,vL.x)/6.2831853+uSpin,w=fwidth(vL.y/.010)*1.5;diffuseColor.rgb*=mix(mix(.30,1.25,smoothstep(.15,.75,abs(fract(q)-.5)*2.)),.78,smoothstep(.25,.8,w));}');};
  spindle.customProgramCacheKey=()=>'turing-spindel';spindle.extensions={derivatives:true};
  const machine=new THREE.Group();machine.name='Turingmaschine';rig.add(machine);
  const add=(parent,g,mat,x=0,y=0,z=0,shadow=true)=>{const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;};
  const SX=W/2+.115,SZ=D/2+.085,HALF=(LAYERS-.5+(LAYERS-1)*GAP)*h,YC=Y0+HALF+.21,TOPY=YC+HALF+.62,FLOOR=W/2+.20;rig.position.set(YC,FLOOR,0);
  const toWorld=(v,o)=>{const x=YC-v.y,y=v.x+FLOOR;return o.set(x,y,v.z);};
  {
   // Sockel mit Lichttisch
   const green=[boxM(W+.34,Y0-.13,D+.26,.9).translate(0,(Y0-.13)/2+.05,0),boxM(W+.42,.05,D+.34,.9).translate(0,.025,0),boxM(W+.36,.022,.07,.9).translate(0,Y0-.045,D/2+.105),boxM(W+.36,.022,.07,.9).translate(0,Y0-.045,-D/2-.105),boxM(.09,.022,D+.14,.9).translate(W/2+.125,Y0-.045,0),boxM(.09,.022,D+.14,.9).translate(-W/2-.125,Y0-.045,0)];
   // Rahmen oben und Säulenfüße
   green.push(boxM(SX*2+.12,.08,.08,.9).translate(0,TOPY,-SZ));
   green.push(boxM(.05,TOPY,.16,.9).translate(-W/2-.18,TOPY/2,-SZ));
   add(machine,merge(green),paint);
   const iron=[],feet=[];for(const x of [-SX,SX])for(const z of [-SZ]){feet.push(cyl(.030,.05,20).translate(x,Y0-.012,z),cyl(.024,.03,20).translate(x,TOPY-.05,z));}
   for(const s of [-1,1])iron.push(boxM(W+.05,.012,.012,.3).translate(0,Y0-.006,s*(D/2+.018)),boxM(.012,.012,D+.05,.3).translate(s*(W/2+.018),Y0-.006,0));
   add(machine,merge(iron),steel);add(machine,merge(feet),sleeve);
   const rods=[];for(const x of [-SX,SX])for(const z of [-SZ]){const m=add(machine,cyl(.0145,TOPY-Y0,18),spindle,x,(TOPY+Y0)/2,z);rods.push(m);}
  }
  // Drei Achsen, auf denen die Scheiben sitzen: Nacken, Brust, Becken. Sichtbar nur in den Lücken.
  const inside=(s,x,z)=>{const c=clamp(Math.floor((x+W/2)/W*FC),0,FC-1),q=clamp(Math.floor((z+D/2)/D*FR),0,FR-1);return atlas[((Math.floor(s/TX)*FR+q)*FC*TX+s%TX*FC+c)*4]>128;};
  const axles=[[pivot.x,pivot.z],[W*.17,null],[W*.045,null]].map(([x,z])=>{if(z===null){let a=0,n=0;for(let q=0;q<FR;q++){const zz=(q+.5)/FR*D-D/2;if(inside(MID,x,zz)){a+=zz;n++;}}z=n?a/n:0;}let up=0,down=0;while(up<nHi&&inside(MID+up+1,x,z))up++;while(down<nLo&&inside(MID-down,x,z))down++;const m=add(machine,cyl(.0055,1,14),steel,x,0,z);m.visible=false;return{m,up,down};});
  // Lichttisch mit dem Film darauf: das Licht kommt von unten durch Löcher und Bild.
  const FU={tCell:{value:tCell},tFrame:U.tFrame,uN:{value:0},uTable:{value:1},uClear:{value:0},uLamp:{value:1},uGrid:U.uGrid,uHead:{value:V(0,0,0)}};
  const filmMat=new THREE.ShaderMaterial({uniforms:FU,extensions:{derivatives:true},vertexShader:'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 precision highp float;uniform sampler2D tCell,tFrame;uniform float uN,uTable,uClear,uLamp;uniform vec4 uGrid;uniform vec3 uHead;varying vec2 vP;
 float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
 void main(){
  vec2 c=vec2(vP.x+uGrid.x*.5,uGrid.y*.5-vP.y)/uGrid.zw,id=floor(c),f=c-id,m=(f-.5)*uGrid.zw*1000.;vec2 fw=fwidth(c);float px=max(fw.x*uGrid.z,fw.y*uGrid.w)*1000.*.8+.02;
  vec3 glow=vec3(1.,.90,.73)*(.82+.18*exp(-dot(vP,vP)*5.));vec3 t=vec3(.012);float gloss=.022;{vec2 o=abs(vP)-uGrid.xy*.5;float e=max(o.x,o.y)*1000.;t=mix(vec3(.85),t,smoothstep(.55,.55+px,e));}
  if(id.x>=0.&&id.y>=0.&&id.x<${COLS}.&&id.y<${ROWS}.){
   vec4 d=texture2D(tCell,(id+.5)/vec2(${COLS}.,${ROWS}.));
   // Träger braun, Bild dunkel und durchscheinend wie alter Kinofilm. Jede Zelle ist ein Bild, die Bilder laufen weiter.
   float detail=1.-smoothstep(.22,.7,fw.x);
   vec2 q=vec2(f.x,1.-f.y);vec3 pic=texture2D(tFrame,vec2(.20+.60*q.x+.0016*id.x,.10+.72*q.y+.0007*id.y)).rgb;
   float frame=1.-smoothstep(-px,px,rbox(m+vec2(0.,-.35),uGrid.zw*1000.*vec2(.435,.385),.5)),l=dot(pic,vec3(.35,.5,.15));
   vec3 stock=vec3(.115,.050,.018),image=pic*pic*vec3(.62,.40,.24)*.62+vec3(.020,.009,.004);
   t=mix(stock,mix(vec3(.105,.055,.026),image,detail),mix(.8,frame,detail));
   t*=.86+.28*h2(id+3.);
   // Perforation am Rand der Zeile, Stoß zwischen den Zeilen
   float hole=1.-smoothstep(-px,px,rbox(vec2(min(f.x,1.-f.x)*uGrid.z*1000.,m.y+uGrid.w*1000.*.435),vec2(.62,.42),.22));
   t=mix(t,vec3(.93),hole*detail);t+=vec3(.05,.028,.012)*(1.-detail);
   float seam=1.-smoothstep(.05,.05+px,min(f.y,1.-f.y)*uGrid.w*1000.);t=mix(t,vec3(.40,.26,.13),seam*detail*.7);
   float fill=smoothstep(d.r,d.r+.22,uN)*step(d.r,1e8),shut=smoothstep(d.g,d.g+.22,uN)*step(d.g,1e8);
   // Randloch: rund gestanzt, mit einer Lichtkante im Schnitt
   if(d.b>.5){float sd=length(m)-2.05,o=1.-smoothstep(-px,px,sd);t=mix(t,vec3(1.25),o*(1.-shut));t+=vec3(.5,.3,.14)*exp(-pow(max(sd,0.)/.55,2.))*(1.-shut)*.55*detail;}
   // Geschrieben: die Bildschicht ist weg, übrig bleibt milchiges Zelluloid.
   float cell=1.-smoothstep(-px,px,rbox(m,uGrid.zw*1000.*.5-.16,.7));
   vec3 milk=vec3(.74,.665,.50)*(.93+.10*h2(id*1.7+9.));
   t=mix(t,milk,max(fill,shut)*mix(1.,cell,detail));
   if(d.b>.5&&detail>.01){float sd=abs(length(m)-2.05);t*=1.-.30*shut*detail*(1.-smoothstep(0.,.18+px,sd));}
   gloss=mix(.012,.05,max(fill,shut));
   float open=1.-max(fill,shut);float front=length((id+.5)/vec2(${COLS}.,${ROWS}.)-.5);t=mix(t,vec3(.95),open*smoothstep(front*.75,front*.75+.35,uClear*1.15)*step(d.b,.5));
  }
  float shade=1.-.55*exp(-pow(length(vP-uHead.xz)/.016,2.))*uHead.y;
  vec3 col=t*glow*uTable+(t*.55+gloss)*uLamp*.32*shade*vec3(1.,.88,.70);
  gl_FragColor=vec4(col,1.);
  #include <encodings_fragment>
 }`});
  {const g=new THREE.PlaneGeometry(W+.032,D+.032).rotateX(-Math.PI/2);const m=add(machine,g,filmMat,0,Y0+.0006,0,false);m.name='Film auf dem Lichttisch';}

  // Köpfe: Fuß ist ein Metallring wie am Augenglas der Maske, darin ein Stempel mit Feder. Einer liest, später eine ganze Reihe.
  const HEADS=80,PITCH=W/HEADS;
  const kinds={};
  {
   const ring=new THREE.LatheGeometry([[.0060,.0004],[.0060,.0018],[.0066,.0026],[.0078,.0029],[.0086,.0022],[.0088,.0010],[.0086,.0002]].map(([r,y])=>new THREE.Vector2(r,y)),44);
   {const p=ring.attributes.position,uv=ring.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getZ(i),r=Math.hypot(x,y),a=Math.atan2(y,x),rp=(60+(r-.0060)/.0028*32)*256/96;uv.setXY(i,(256+rp*Math.cos(a))/2048,1-(1280-rp*Math.sin(a))/2048);}}
   const collar=band(cyl(.0056,.0062,40),1280,1344).translate(0,.0248,0),cap=band(cyl(.0044,.005,32),1280,1344).translate(0,.0580,-.004);
   kinds.ring=[merge([ring,collar,cap]),ringMat];
   const strut=s=>cyl(.0010,.0222,10).rotateZ(s*-.10).translate(s*.0062,.0128,-.0046);
   const bits=[strut(1),strut(-1),boxM(.0150,.0120,.0010,.05).translate(0,.0335,.0095)];
   for(const x of [-.0060,.0060])for(const y of [.0290,.0380])bits.push(cyl(.0010,.0010,10).rotateX(Math.PI/2).translate(x,y,.0103));
   kinds.steel=[merge(bits),steel];
   const block=new THREE.BoxGeometry(.0160,.0310,.0250);{const uv=block.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.30+uv.getX(i)*.12,1-(1470-uv.getY(i)*122)/2048);}
   const lid=new THREE.BoxGeometry(.0146,.0135,.0300);{const uv=lid.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.52+uv.getX(i)*.10,1-(1466-uv.getY(i)*110)/2048);}
   kinds.body=[merge([block.translate(0,.0425,-.0035),lid.translate(0,.0645,-.0050)]),bakelite];
   kinds.pin=[merge([cyl(.0021,.0270,18).translate(0,.0165,0),cyl(.0026,.0016,18).translate(0,.0026,0)]),steel];
   const pts=[];for(let i=0;i<=84;i++){const a=i/84*Math.PI*2*6;pts.push(V(Math.cos(a)*.0031,i/84,Math.sin(a)*.0031));}
   kinds.spring=[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),100,.00042,4),steel];
   // Zustandsrad: vier Stellungen mit einem bis vier Stiften
   const wheel=[cyl(.0078,.0052,36).rotateZ(Math.PI/2)];for(let q=0;q<4;q++)for(let j=0;j<=q;j++){const a=q*Math.PI/2+(j-q/2)*.27;wheel.push(cyl(.00085,.0014,8).rotateX(a).translate((j%2?1:-1)*(q>1?.0012:0),Math.cos(a)*.0081,Math.sin(a)*.0081));}
   kinds.wheel=[merge(wheel),steel];
   const gear=[cyl(.0068,.0035,28).rotateX(Math.PI/2)];for(let i=0;i<16;i++)gear.push(new THREE.BoxGeometry(.0013,.0022,.0035).translate(0,.0075,0).rotateZ(i/16*Math.PI*2));
   kinds.gear=[merge(gear),steel];
  }
  // Der eine Kopf der Nahaufnahme hat alle Einzelheiten, die Reihe daneben dieselben Teile mit wenig Flächen.
  const lean={body:kinds.body};
  {
   const ring=new THREE.LatheGeometry([[.0060,.0004],[.0078,.0029],[.0088,.0008]].map(([r,y])=>new THREE.Vector2(r,y)),14);{const p=ring.attributes.position,uv=ring.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getZ(i),q=Math.hypot(x,y),a=Math.atan2(y,x),rp=(60+(q-.0060)/.0028*32)*256/96;uv.setXY(i,(256+rp*Math.cos(a))/2048,1-(1280-rp*Math.sin(a))/2048);}}
   lean.ring=[merge([ring,band(new THREE.CylinderGeometry(.0056,.0056,.0062,10,1,true),1280,1344).translate(0,.0248,0)]),ringMat];
   lean.steel=[merge([boxM(.0150,.0120,.0010,.05).translate(0,.0335,.0095),new THREE.BoxGeometry(.0018,.0222,.0018).rotateZ(-.10).translate(.0062,.0128,-.0046),new THREE.BoxGeometry(.0018,.0222,.0018).rotateZ(.10).translate(-.0062,.0128,-.0046)]),steel];
   lean.pin=[new THREE.CylinderGeometry(.0021,.0021,.0270,6,1).translate(0,.0165,0),steel];
   const pts=[];for(let i=0;i<=30;i++){const a=i/30*Math.PI*2*5;pts.push(V(Math.cos(a)*.0031,i/30,Math.sin(a)*.0031));}lean.spring=[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),30,.0005,3),steel];
   lean.wheel=[new THREE.CylinderGeometry(.0078,.0078,.0052,12).rotateZ(Math.PI/2),steel];lean.gear=[new THREE.CylinderGeometry(.0072,.0072,.0035,12).rotateX(Math.PI/2),steel];
  }
  const hero={};
  // Filmmaterial auf Rolle und Bahn
  const webMat=Pho({color:0x2a150a,shininess:80,specular:0x4a3a2c,envMap:env.texture,combine:THREE.MixOperation,reflectivity:.16,transparent:true,opacity:.93,side:THREE.DoubleSide,map:textures.memory||null}),uRun={value:0};
  webMat.onBeforeCompile=sh=>{sh.uniforms.uRun=uRun;sh.fragmentShader='uniform float uRun;\n'+sh.fragmentShader.replace('#include <map_fragment>',`{vec2 c=vec2(vUv.x/${CW.toFixed(6)},vUv.y/${CH.toFixed(6)}+uRun),f=fract(c),w=fwidth(c);float fine=1.-smoothstep(.2,.7,max(w.x,w.y));
    vec3 pic=texture2D(map,vec2(.2+.6*f.x,.1+.72*f.y)).rgb;float frame=step(.07,f.x)*step(f.x,.93)*step(.13,f.y)*step(f.y,.9),hole=step(abs(f.x-.5),.0)+(1.-smoothstep(.08,.08+w.x,min(f.x,1.-f.x)))*(1.-smoothstep(.05,.05+w.y,abs(f.y-.065)));
    diffuseColor.rgb*=mix(1.,.72+.9*dot(pic,vec3(.33)),frame*fine)*(1.-.35*(1.-smoothstep(.03,.03+w.y,min(f.y,1.-f.y)))*fine);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.30,.18),hole*fine*.8);}`);};
  webMat.customProgramCacheKey=()=>'turing-film';webMat.extensions={derivatives:true};
  const arm=()=>{const gantry=new THREE.Group(),bridge=new THREE.Group();machine.add(gantry);gantry.add(bridge);
  if(!hero.ring)for(const [k,[g,mat]]of Object.entries(kinds)){const m=hero[k]=new THREE.Mesh(g,mat);m.name='Lesekopf '+k;m.matrixAutoUpdate=false;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;bridge.add(m);}
  const inst={};for(const [k,[g,mat]]of Object.entries(lean)){const m=new THREE.InstancedMesh(g,mat,HEADS);m.name='Kopf '+k;m.castShadow=k==='body';m.receiveShadow=true;m.frustumCulled=false;bridge.add(m);inst[k]=m;}
  {
   const rods=[];for(const z of [-.0125,.0035])rods.push(cyl(.0036,SX*2,14).rotateZ(Math.PI/2).translate(0,.0640,z));
   rods.push(boxM(SX*2,.006,.004,.2).translate(0,.0835,-.0195));const teeth=Math.round(SX*2/.0046);for(let i=0;i<teeth;i++)rods.push(new THREE.CylinderGeometry(.0016,.0016,.004,3,1,true).rotateX(Math.PI/2).translate(-SX+(i+.5)*SX*2/teeth,.0796,-.0195));
   add(bridge,merge(rods),steel);
   const ends=[];for(const s of [-1,1])ends.push(boxM(.05,.075,.085,.9).translate(s*SX,.068,-.02));add(bridge,merge(ends),paint);
   const side=[];for(const s of [-1,1])side.push(cyl(.0085,SZ*2,16).rotateX(Math.PI/2).translate(s*SX,.115,0),cyl(.0085,SZ*2,16).rotateX(Math.PI/2).translate(s*SX,.020,0));
   add(gantry,merge(side),steel);const col4=[];for(const x of [-SX,SX]){col4.push(cyl(.027,.15,24).translate(x,.068,-SZ),cyl(.033,.014,24).translate(x,.002,-SZ),cyl(.033,.014,24).translate(x,.134,-SZ));for(const y of [.115,.020])col4.push(cyl(.0125,.016,18).rotateX(Math.PI/2).translate(x,y,SZ));}add(gantry,merge(col4),sleeve);
   const yoke=[];yoke.push(boxM(SX*2,.030,.030,.9).translate(0,.150,-SZ));add(gantry,merge(yoke),paint);
  }
  // Filmrolle über die ganze Breite und die Bahn, die von ihr zu den Köpfen läuft
  const wound=(g,len)=>{const uv=g.attributes.uv,p=g.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)+W/2,uv.getX(i)*len);return g;},roll=add(bridge,wound(cyl(.034,W+.004,48),0).rotateZ(Math.PI/2),webMat,0,.128,-.056);{const uv=roll.geometry.attributes.uv,p=roll.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)+W/2,(Math.atan2(p.getZ(i),p.getY(i))/6.2831853+.5)*CH*29);const ix=roll.geometry.index;for(let i=0;i<ix.count;i+=3){const v=[ix.getX(i),ix.getX(i+1),ix.getX(i+2)].map(j=>uv.getY(j)),m=Math.max(...v);if(m-Math.min(...v)>CH*15)for(const e of [0,1,2]){const j=ix.getX(i+e);if(uv.getY(j)<CH*5)uv.setY(j,uv.getY(j)+CH*29);}}}
  {const caps=[];for(const s of [-1,1])caps.push(cyl(.041,.005,36).rotateZ(Math.PI/2).translate(s*(W/2+.007),.128,-.056),cyl(.008,.05,14).rotateZ(Math.PI/2).translate(s*(W/2+.03),.128,-.056));add(bridge,merge(caps),steel);}
  const web=(()=>{const g=new THREE.PlaneGeometry(W,1,1,18),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const t=.5-p.getY(i),a=V(0,.128,-.090),b=V(0,.040,-.094),c=V(0,.002,-.040),d=V(0,.0012,-.010),q=1-t;const y=q*q*q*a.y+3*q*q*t*b.y+3*q*t*t*c.y+t*t*t*d.y,z=q*q*q*a.z+3*q*q*t*b.z+3*q*t*t*c.z+t*t*t*d.z;uv.setXY(i,p.getX(i)+W/2,t*.17);p.setXYZ(i,p.getX(i),y,z);}g.computeVertexNormals();return add(bridge,g,webMat);})();
  return{gantry,bridge,inst,roll,web};};
  // Zwei Ausleger, spiegelbildlich: einer schreibt auf der Seite der Wand, einer auf der anderen. Der zweite wartet im Gehäuse.
  const A1=arm(),A2=arm();A2.gantry.scale.y=-1;

  // Konsole der Elektronika-100 vor dem Sockel. АДРЕС zeigt die Stelle auf dem Band, ДАННЫЕ das gelesene Zeichen und den Zustand.
  const PW=.62,PH=PW*520/1200,panel=new THREE.Group(),desk=new THREE.Group();desk.position.set(YC-Y0/2+.02,0,D/2+.36);scene.add(desk);panel.position.set(0,.80,.03);panel.rotation.x=-.62;desk.add(panel);
  add(panel,new THREE.PlaneGeometry(PW,PH),Lam({map:P['e100-panel']||null,color:0xe6e6e6}));add(panel,boxM(PW+.02,PH+.02,.05,.9),paint,0,0,-.0262);
  add(desk,boxM(PW+.02,.66,.26,.9),paint,0,.33,0);
  const LAMPS=[[53,115],[110,114],[165,112],[216,111],[268,110],[318,108],[368,106],[416,104],[462,102],[507,101],[551,99],[595,97],[638,95],[679,93],[719,92],[758,91],[797,89],[835,88],[162,233],[213,232],[265,231],[315,229],[363,227],[410,225],[457,224],[501,222],[545,220],[588,219],[630,215],[671,214],[711,211],[749,210],[788,208],[825,206],[917,157]];
  const lampGeo=new THREE.CircleGeometry(1,20),lamps=new THREE.InstancedMesh(lampGeo,Bas({color:0xffffff,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false}),LAMPS.length*2),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),v3=V(0,0,0),s3=V(1,1,1),e3=new THREE.Euler(),col=new THREE.Color();
  lamps.frustumCulled=false;lamps.name='Lampen';panel.add(lamps);
  LAMPS.forEach(([x,y],i)=>{for(const g of [0,1]){m4.compose(v3.set((x/1200-.5)*PW,(.5-y/520)*PH,.0012+g*.0006),q4.identity(),s3.setScalar(g?.0115:.0052));lamps.setMatrixAt(i*2+g,m4);lamps.setColorAt(i*2+g,col.setRGB(0,0,0));}});
  const lampNow=new Float32Array(LAMPS.length);
  function setLamps(){LAMPS.forEach((_,i)=>{const a=lampNow[i];lamps.setColorAt(i*2,col.setRGB(1.5*a,.62*a,.20*a));lamps.setColorAt(i*2+1,col.setRGB(.20*a,.065*a,.015*a));});lamps.instanceColor.needsUpdate=true;}

  // ---------- die Halle: grün gestrichene Wände aus der Fabrik, Schränke der BESM-6 ----------
  const hall=new THREE.Group();hall.name='Halle';scene.add(hall);
  {
   const rep=(t,x,y)=>t?Object.assign(t,{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping}):null,X=5.6,Z=4.9,HH=4.7;
   const wall=(w,hh,x,y,z,ry,mat,k)=>{const g=new THREE.PlaneGeometry(w,hh,8,4),uv=g.attributes.uv,p=g.attributes.position,c=[];for(let i=0;i<uv.count;i++){uv.setXY(i,uv.getX(i)*w/k,uv.getY(i)*hh/k);const yy=y+p.getY(i),q=(.34+.66*smooth(0,1.6,w/2-Math.abs(p.getX(i))))*(1-.62*smooth(1.6,HH,yy))*(.55+.45*smooth(0,.7,yy));c.push(q,q,q);}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.y=ry;m.receiveShadow=false;hall.add(m);return m;};
   rep(P['f-green']);rep(P['f-wall']);rep(P['f-floor']);
   const green=Lam({map:P['f-green']||null,color:0xaab0a6,vertexColors:true}),plain=Lam({map:P['f-wall']||null,color:0x9a9888,vertexColors:true}),floorM=Pho({map:P['f-floor']||null,color:0xb9b2a6,shininess:18,specular:0x1a1a18}),ceil=Lam({map:P['f-wall']||null,color:0x5d5c54});
   for(const [w,x,z,ry]of [[X*2,0,-Z,0],[X*2,0,Z,Math.PI],[Z*2,-X,0,Math.PI/2],[Z*2,X,0,-Math.PI/2]]){wall(w,1.75,x,.875,z,ry,green,2.6);wall(w,HH-1.75,x,1.75+(HH-1.75)/2,z,ry,plain,3.1);}
   const fl=new THREE.Mesh(new THREE.PlaneGeometry(X*2,Z*2).rotateX(-Math.PI/2),floorM);{const uv=fl.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*X*2/3,uv.getY(i)*Z*2/3);}fl.receiveShadow=true;hall.add(fl);
   const ce=new THREE.Mesh(new THREE.PlaneGeometry(X*2,Z*2).rotateX(Math.PI/2),ceil);ce.position.y=HH;{const uv=ce.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3.6,uv.getY(i)*3.2);}hall.add(ce);
   const beams=[];for(const z of [-3.2,-1.1,1.1,3.2])beams.push(boxM(X*2,.30,.24,1.4).translate(0,HH-.15,z));hall.add(new THREE.Mesh(merge(beams),ceil));
   const pipes=[];for(const [z,r]of [[-4.6,.06],[-4.42,.035]])pipes.push(cyl(r,X*2,12).rotateZ(Math.PI/2).translate(0,3.55,z));for(const x of [-5.3,5.25])pipes.push(cyl(.05,Z*2,12).rotateX(Math.PI/2).translate(x,3.4,0));hall.add(new THREE.Mesh(merge(pipes),rusty));
   // Schränke: Vorderseite Foto der BESM-6, Seiten blau wie im Foto
   const front=Lam({map:P['besm6-rack']||null,color:0x6c6a62}),blue=Lam({map:P['besm6-side']||null,color:0x474e54}),fr=[],bl=[],con=[];
   const rack=(x,z,ry,w=1.42,hh=2.06,d=.62)=>{const place=g=>g.rotateY(ry).translate(x,0,z);const crop=(g,m)=>{const uv=g.attributes.uv;for(let i=0;i<uv.count;i++){const u=.075+.86*uv.getX(i);uv.setXY(i,m?1-u:u,.03+.93*uv.getY(i));}return g;},no=fr.length;for(let i=0;i<8;i++)fr.push(place(crop(new THREE.PlaneGeometry(w/2-.03,hh*.2425),hash(no+i+.5)>.5).translate((i%2?.25:-.25)*w,hh*(.128+.248*(i>>1)),d/2+.002)));bl.push(place(new THREE.BoxGeometry(w,hh,d).translate(0,hh/2,0)));con.push(place(new THREE.PlaneGeometry(w,w*308/1024*.62).translate(0,hh+w*308/1024*.31+.0,d/2-.06)),place(new THREE.BoxGeometry(w,w*308/1024*.62,.3).translate(0,hh+w*308/1024*.31,d/2-.213)));};
   for(let i=0;i<5;i++)rack(-3.1+i*1.55,-3.9,0);for(let i=0;i<4;i++)rack(-4.7,-2.2+i*1.55,Math.PI/2);for(let i=0;i<5;i++)rack(-3.1+i*1.55,4.0,Math.PI);
   hall.add(new THREE.Mesh(merge(fr),front),new THREE.Mesh(merge(bl),blue),new THREE.Mesh(merge(con),Lam({map:P['besm6-console']||null,color:0x74746f})));
   // Fenster zur rechten Seite: Himmel vor staubigem Glas
   const sky=Bas({map:(textures.block||{}).himmel||null,color:0x9aa09a,fog:false}),frames=[],gl=[];
   for(const z of [-2.7,0,2.7]){const pane=new THREE.PlaneGeometry(1.7,2.3);{const uv=pane.attributes.uv,u0=.10+(z+2.7)*.11;for(let i=0;i<uv.count;i++)uv.setXY(i,u0+uv.getX(i)*.12,.30+uv.getY(i)*.62);}gl.push(pane.rotateY(-Math.PI/2).translate(X-.03,2.75,z));const w=(a,b,c,d2)=>frames.push(window.NovaHolz?window.NovaHolz.uv(new THREE.BoxGeometry(.09,b,c),.09,b,c,1.8,1.8,a+d2).translate(X-.05,a,z+d2):new THREE.BoxGeometry(.09,b,c).translate(X-.05,a,z+d2));w(3.93,.09,1.84,0);w(1.57,.11,1.94,0);w(2.75,2.4,.09,-.88);w(2.75,2.4,.09,.88);w(2.75,2.4,.055,0);w(3.25,.05,1.7,0);}
   hall.add(new THREE.Mesh(merge(gl),sky),new THREE.Mesh(merge(frames),Lam({map:textures.bretter||null,color:0xb9b4a4})));
  }
  // Licht: eine Lampe über der Maschine, Tageslicht vom Fenster, der Lichttisch von unten.
  const hemi=new THREE.HemisphereLight(0xb4c2c2,0x443d32,.42),key=new THREE.SpotLight(0xffdfae,1.5,9,.62,.75,1.1),day=new THREE.DirectionalLight(0xbfd6e6,.62),table=new THREE.PointLight(0xffd9a4,.5,1.4,1.6);
  key.position.set(-1.25,4.3,2.15);key.target.position.set(0,1.15,0);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.near=.9;key.shadow.camera.far=5.4;key.shadow.bias=-.0006;key.shadow.normalBias=.006;key.shadow.radius=2.2;day.position.set(5,2.8,-1);scene.add(hemi,key,key.target,day);rig.add(table);
  // Die Lampe selbst: Blechschirm an der Decke. Für die Spiegelungen kommt beim Aufnehmen eine helle Fläche dazu.
  const shade=new THREE.Group();shade.position.copy(key.position);shade.lookAt(0,1.2,0);shade.position.y+=.02;hall.add(shade);
  {const g=new THREE.LatheGeometry([[.045,-.16],[.05,-.10],[.13,-.03],[.21,.03]].map(([a,b])=>new THREE.Vector2(a,b)),36).rotateX(Math.PI/2),m=new THREE.Mesh(g,Pho({map:P['f-green']||null,color:0x7f8d80,shininess:40,specular:0x333630,side:THREE.DoubleSide}));shade.add(m);const bulb=new THREE.Mesh(new THREE.CircleGeometry(.12,28),Bas({color:0xfff0cf,fog:false,side:THREE.DoubleSide}));bulb.position.z=-.03;shade.add(bulb);}
  const soft1=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.55),Bas({color:0xfff1d6,fog:false,side:THREE.DoubleSide}));soft1.position.set(-1.0,3.5,1.9);soft1.lookAt(0,1.2,0);

  // ---------- Zeitplan der Scheiben: eine löst sich von der Wand, dann kommt links und rechts je eine dazu ----------
  const OUT=2.4,GO=T.rise+OUT,time=[0];{let sum=0;const w=[];for(let i=1;i<LAYERS;i++){const u=(i-.5)/(LAYERS-1);w.push(.62+.75*(1-smooth(0,.30,u))+.22*smooth(.8,1,u));}w.forEach(d=>sum+=d);let a=0;for(const d of w){a+=d;time.push(a/sum*(T.top-GO));}}
  const layersAt=tt=>{if(tt<=GO)return 1;const t=tt-GO;if(t>=T.top-GO)return LAYERS;let i=0;while(i<LAYERS-2&&time[i+1]<=t)i++;return 1+i+(t-time[i])/(time[i+1]-time[i]);};
  const face=(n,side)=>{n=Math.min(n,side>0?nHi:nLo);return U.uBase.value+side*((n+.5)*h+n*U.uGap.value*h);};

  // ---------- Kamera ----------
  const cam=new THREE.PerspectiveCamera(36,1.6,.008,40),lens={focus:1,k:.006},pos=V(0,0,0),aim=V(0,0,0),hp=V(0,0,0),tmp=V(0,0,0),pa=V(0,0,0),pb=V(0,0,0),up=V(0,1,0),look=new THREE.Matrix4();
  const key1=(list,t)=>{if(t<=list[0][0])return list[0][1];for(let i=1;i<list.length;i++)if(t<list[i][0]){const [t0,a]=list[i-1],[t1,b]=list[i],p=i>1?list[i-2]:list[i-1],n=i<list.length-1?list[i+1]:list[i],d=t1-t0,m0=i>1?(b-p[1])/(t1-p[0]):0,m1=i<list.length-1?(n[1]-a)/(n[0]-t0):0,u=(t-t0)/d,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*a+(u3-2*u2+u)*d*m0+(-2*u3+3*u2)*b+(u3-u2)*d*m1;}return list[list.length-1][1];};
  // Das Augenglas liegt genau in der Fuge, durch die der Blick am Ende geht.
  const nose=(out,dir)=>{const d=SLIT-.5-MID,q=clamp(U.uLift.value*1.7-.7*Math.min(1,Math.abs(d)/9)),a=U.uBow.value*q*q*(3-2*q),c=Math.cos(a),n=Math.sin(a);if(dir){out.copy(GLASS.n);return out.set(0,out.x*c-out.z*n,out.x*n+out.z*c).normalize();}const x=GLASS.c.x-pivot.x,z=GLASS.c.z-pivot.z;tmp.set(x*c-z*n+pivot.x,U.uBase.value+d*h+d*U.uGap.value*h,x*n+z*c+pivot.z);return toWorld(tmp,out);};
  function camera(tt,aspect,time_){
   // Nah am Kopf liegt „oben“ noch in der Wand; beim Zurückweichen richtet sich der Blick auf, und der Tisch wird zur Wand.
   const follow=1-smooth(8.6,10.9,tt);hp.set(0,0,0);for(let i=0;i<9;i++){place(stepAt(tt-i*.11),tmp);hp.x+=tmp.x/9;hp.z+=tmp.z/9;}hp.x=lerp(W*.30,hp.x,follow);hp.z=lerp(.02,hp.z,follow);
   const a=smooth(0,9,tt);tmp.set(hp.x+lerp(.062,-.050,a),Y0+lerp(.046,.074,a),hp.z+lerp(.092,.128,a));toWorld(tmp,pa);tmp.set(hp.x-.002,Y0+lerp(.0085,.010,a),hp.z-.002);toWorld(tmp,pb);
   const phi=key1([[9,-.62],[14,-1.02],[17.4,-1.08],[21,-.86],[26,-.30],[30.5,.34],[34.6,.20],[38.5,-.20],[42,.02],[46,0]],tt),R=key1([[9,1.2],[14,2.25],[17.4,2.30],[21,1.62],[26,1.42],[30.5,1.72],[34.6,2.35],[38.5,2.45],[42,1.75],[45,1.0]],tt);
   aim.set(key1([[12,.50],[15,.46],[18.6,.02],[24,0]],tt),key1([[10,1.25],[14,1.05],[17.4,1.06],[21,1.38],[26,1.46],[30.5,1.22],[34.6,1.05],[38.5,1.04],[42,1.34]],tt),0);
   pos.set(aim.x+Math.sin(phi)*R,aim.y+key1([[10,.12],[14,.06],[20,.16],[26,.20],[31,.32],[38,.10],[42,.02]],tt),Math.cos(phi)*R);
   const w=smooth(8.4,14.2,tt);pos.lerpVectors(pa,pos,w);aim.lerpVectors(pb,aim,smooth(8.4,13.6,tt));
   {const q=smooth(8.8,14.4,tt)*Math.PI/2;up.set(-Math.cos(q),Math.sin(q),0);}
   // Zum Gesicht, durch das Augenglas, zwischen zwei Scheiben hindurch
   const near=smooth(T.closed-.2,T.near+1.2,tt),e=smooth(T.near-.4,T.total,tt);
   if(near>0){nose(pa,false);nose(pb,true);tmp.set(pa.x*.35,pa.y+.012,pa.z);aim.lerp(tmp,near);aim.lerp(pa,e);tmp.copy(pa).addScaledVector(pb,lerp(.85,.018,Math.pow(e,.8)));tmp.y+=.05*(1-e);pos.lerp(tmp,near*smooth(T.closed,T.near+2.5,tt));}
   const sway=Math.min(1,R*w*.5);cam.position.copy(pos);cam.position.x+=.0016*Math.sin(time_*.83)*(sway+.12);cam.position.y+=.0012*Math.sin(time_*1.07+1)*(sway+.12);
   look.lookAt(cam.position,aim,up);cam.quaternion.setFromRotationMatrix(look);
   cam.fov=key1([[0,33],[9,36],[14,47],[18,46],[26,43],[34,45],[38,44],[44,38],[T.total,52]],tt);if(aspect<1.3)cam.fov=Math.min(80,cam.fov*Math.pow(1.3/aspect,.8));
   cam.aspect=aspect;const dist=cam.position.distanceTo(aim);cam.near=clamp(dist*.05,.0035,.05);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   lens.focus=Math.max(.02,dist-.10*smooth(18,22,tt)*(1-smooth(T.near,T.near+3,tt)));lens.k=key1([[0,.0052],[9,.0062],[14,.012],[20,.021],[34,.021],[42,.028],[46,.018],[T.total,.004]],tt);
   return cam;
  }

  // ---------- Ablauf ----------
  let lastN=null,lastLayer=null,lastGap=null,lastT=-1,info='';const events=[];
  const none=new THREE.Matrix4().makeScale(0,0,0);
  // Aus einem Kopf wird die Reihe: An der Stelle HX bleibt er stehen, von dort läuft nach links und rechts je einer weiter
  // und lässt an jedem Platz einen zurück. Danach steht die Reihe still, auch wenn das Programm über das Band rast.
  const slotAt=i=>(i-HEADS/2+.5)*PITCH,HERO=clamp(Math.round((.384+W/2)/PITCH-.5),0,HEADS-1),HX=slotAt(HERO);let SPLIT=9;while(SPLIT<11){place(stepAt(SPLIT),hp);if(hp.x<=HX)break;SPLIT+=.005;}
  const reachAt=tt=>{const u=tt-SPLIT;return u<=0?0:.52*u+.22*u*u;};
  function heads(A,side,tt,fan,state,s){
   const {inst}=A,reach=side>0?reachAt(tt):9,sec=clamp(side>0?MID+1+s.layer:MID-s.layer,0,SECTIONS-1),busy=tt>GO&&tt<T.top&&s.layer<=(side>0?nHi:nLo);
   for(let i=0;i<HEADS;i++){
    const slot=slotAt(i),b=side>0&&i===HERO,away=Math.abs(slot-HX),x=b?s.hx:side<0||away<=reach?slot:HX+Math.sign(slot-HX)*reach,show=side<0||b||away-PITCH<reach?1:0;let pin=b?s.press*(1-fan):0;
    if(busy){const sx=clamp(Math.floor((slot+W/2)/W*FC),0,FC-1),sz=clamp(Math.floor((s.zf+D/2)/D*FR),0,FR-1);pin=atlas[((Math.floor(sec/TX)*FR+sz)*FC*TX+sec%TX*FC+sx)*4]/255*.9;}
    else if(side>0&&fan>.01&&tt<T.fill){const c=clamp(Math.floor((slot+W/2)/CW),0,COLS-1),o=(clamp(Math.floor(s.n/(LINE*3)),0,ROWS-1)*COLS+c)*4;pin=Math.max(pin,fan*(cells[o]<1e8||cells[o+2]>.5?.8:0));}
    m4.compose(v3.set(x,0,0),q4.identity(),s3.setScalar(show));for(const kk of ['ring','steel','body'])inst[kk].setMatrixAt(i,m4);
    const d=pin*.0030;m4.compose(v3.set(x,.0032-d,0),q4.identity(),s3.setScalar(show));inst.pin.setMatrixAt(i,m4);
    m4.compose(v3.set(x,.0052-d,0),q4.identity(),s3.set(show,(.0165+d)*show,show));inst.spring.setMatrixAt(i,m4);
    m4.compose(v3.set(x,.0505,.0085),q4.setFromEuler(e3.set(-(b?s.turn:hash(i)*6.28+s.time*.8*fan),0,0)),s3.setScalar(show));inst.wheel.setMatrixAt(i,m4);
    m4.compose(v3.set(x,.0705,-.0195),q4.setFromEuler(e3.set(0,0,-x/.0078)),s3.setScalar(show));inst.gear.setMatrixAt(i,m4);
   }
   if(side>0){const o=HERO;for(const [k,m]of Object.entries(hero)){inst[k].getMatrixAt(o,m.matrix);m.matrixWorldNeedsUpdate=true;inst[k].setMatrixAt(o,none);}}
   // Solange nur ein Kopf arbeitet, wird die Reihe gar nicht gezeichnet.
   for(const m of Object.values(inst)){m.visible=side<0||tt>SPLIT;if(m.visible)m.instanceMatrix.needsUpdate=true;}
  }
  function update(s,base_,aspect=1.6){
   const tt=Math.max(0,s.turT),n=stepAt(tt),rate=rateAt(tt),k=clamp(Math.floor(n),0,trace.pos.length-2),fr=n-k,cur=tt<T.fill?0:layersAt(tt),layer=Math.floor(cur),part=cur-layer,time_=s.time||0;
   // Die erste Scheibe löst sich von der Wand und fährt in die Mitte. Am Ende wird der Stapel enger, aber nie ein Ganzes.
   const out=smooth(T.rise-.1,GO-.1,tt),rest=smooth(T.shut-.6,T.closed,tt),e=smooth(T.near-.6,T.total-1.2,tt);
   U.uTime.value=time_;U.uCur.value=tt<T.fill?0:cur;U.uDev.value=cur+Math.max(0,tt-T.top)*1.4;U.uGrow.value=smooth(T.fill-.1,T.rise+.35,tt);U.uHot.value=1-smooth(T.top,T.top+2,tt);
   U.uBase.value=lerp(Y0+h/2,YC,out);U.uGap.value=lerp(GAP,REST,rest);U.uOpen.value=.021*e;U.uWave.value=smooth(T.top-.5,T.shut+1.5,tt)*(1-.75*e);
   U.uLift.value=smooth(T.closed-.6,T.near+.4,tt);U.uBreath.value=smooth(T.wake-.8,T.wake+.4,tt)*(.5-.5*Math.cos((tt-T.wake+.8)*1.55));
   // Schritt: lesen, stempeln, weiter. Wird es schnell, geht das Rucken in gleichmäßigen Lauf über.
   const jerk=1-smooth(5,16,rate),go=lerp(fr,smooth(.52,1,fr),jerk);place(k+go,hp);FU.uN.value=k+lerp(fr,clamp((fr-.18)/.3),jerk);
   const fan=smooth(9.2,12.8,tt),dir=layer%2?1:-1,sa=spanZ[Math.min(SECTIONS-1,MID+1+layer)]||[-.1,.1],sb=spanZ[Math.max(0,MID-layer)]||sa,z0=Math.min(sa[0],sb[0]),z1=Math.max(sa[1],sb[1]),zf=dir>0?lerp(z0,z1+.05,part):lerp(z1,z0-.05,part);
   U.uSweep.value.set(dir,layer>=1?zf:0);
   const state=trace.state[k],nextState=trace.state[k+1],turn=lerp(state,nextState+(nextState<state?4:0),smooth(.42,.8,fr))*Math.PI/2,wrote=trace.read[k]===1&&state===2||trace.read[k]===0&&state===1,press=jerk*Math.max(0,Math.sin(Math.PI*clamp((fr-.10)/.40)))*(wrote?1:.35),info_={layer,zf,n,press,turn,time:time_,hx:tt<SPLIT?hp.x:HX},hx=info_.hx;
   // Ausleger: vor den Scheiben her nach außen, danach weg
   const lift=smooth(T.top+.1,T.shut+1.6,tt),step=smooth(0,.16,part),grown=layer<1?0:layer-1+step,park=-SZ+.06,rowZ=cellZ(clamp(n/(LINE*3)-.5,0,ROWS)),first=lerp(lerp(hp.z,rowZ,fan),z0-.03,smooth(T.fill-.1,T.rise+.4,tt)),zs=clamp(zf,-SZ+.05,SZ-.03);
   A1.gantry.position.y=lerp(tt<T.fill?Y0:lerp(Y0+(h+.004)*U.uGrow.value,face(grown+.0,1)+(tt>GO?(1+U.uGap.value)*h*(grown<nHi?1:0):(1+U.uGap.value)*h*out)+.004,smooth(T.fill,T.rise+.4,tt)),TOPY-.20,lift);
   A1.bridge.position.z=lerp(lerp(first,zs,smooth(GO,GO+.3,tt)),park,lift);
   const come=smooth(T.rise+.7,GO-.1,tt)*(1-smooth(T.top+.2,T.shut+1.4,tt));A2.gantry.position.y=lerp(Y0-.03,face(grown,-1)-(grown<nLo?(1+U.uGap.value)*h:0)-.004,come);A2.bridge.position.z=lerp(park,zs,smooth(GO-.4,GO+.3,tt)*(1-smooth(T.top,T.top+.9,tt)));A2.gantry.visible=come>.001;
   uSpin.value=-A1.gantry.position.y/.010;heads(A1,1,tt,fan,state,info_);if(A2.gantry.visible)heads(A2,-1,tt,1,state,info_);
   for(const A of [A1,A2]){A.roll.rotation.x=tt<GO?0:cur*2.2;A.web.visible=tt>GO-.6&&tt<T.top+.2;}
   for(const a of axles){const hi=face(Math.min(a.up,Math.max(0,layer-1)),1)-.002,lo=face(Math.min(a.down,Math.max(0,layer-1)),-1)+.002;a.m.visible=layer>1;a.m.position.y=(hi+lo)/2;a.m.scale.y=Math.max(.001,hi-lo);}
   // Licht der Wand: hell, solange gelesen wird, dann zurückgenommen
   FU.uClear.value=smooth(T.fill-.5,T.rise+.9,tt);const glow=1-.80*smooth(T.fill,GO+.8,tt);FU.uTable.value=glow;FU.uHead.value.set(hx,1-fan,hp.z);table.intensity=.16+.62*glow;table.position.set(tt<T.fill?hx*(1-fan):0,Y0+lerp(.035,.16,fan),(tt<T.fill?hp.z*(1-fan):0)+.02);
   // Lampen: Bandstelle in Binärziffern. Was schneller wechselt, als man sehen kann, glüht halb.
   {const p=tt<T.fill?trace.pos[k]:Math.floor((TAPE-1)*part),speed=tt<T.fill?rate:TAPE*2.4,word=tt<T.fill?trace.read[k]|(1<<(4+state)):layer|1<<7;
    for(let i=0;i<18;i++){const bit=17-i,f=speed/(2<<bit);lampNow[i]=lerp(p>>bit&1,p>0&&(TAPE>>bit)>0?.42:0,smooth(3,9,f));}
    for(let i=0;i<16;i++){const bit=15-i;lampNow[18+i]=lerp(word>>bit&1,bit<8?.40:0,tt<T.fill?smooth(4,12,rate):0);}
    lampNow[34]=tt<T.top?1:1-smooth(T.top,T.top+.6,tt);setLamps();}
   // Geräusche
   if(lastT>=0&&Math.abs(tt-lastT)<.4){
    if(tt<T.fill&&lastN!==null&&k!==lastN){if(rate<15){events.push('turStep');if(trace.state[k]!==trace.state[lastN])events.push('turState');if(wrote)events.push('turWrite');}else if(cellOf(trace.pos[k])[1]!==cellOf(trace.pos[lastN])[1])events.push('turRow');}
    if(tt>T.rise&&lastLayer!==null&&layer!==lastLayer&&layer<=LAYERS)events.push('turLayer');const c=Math.floor(rest*17.9);if(lastGap!==null&&c!==lastGap)events.push('turShut');lastGap=c;
   }
   lastN=k;lastLayer=layer;lastT=tt;
   info=tt<T.fill?`ZUSTAND ${NAMES[state]}  STELLE ${trace.pos[k]}`:`SCHEIBE ${1+Math.min(nHi,Math.max(0,layer-(tt<T.top?1:0)))+Math.min(nLo,Math.max(0,layer-(tt<T.top?1:0)))}/${SLABS}`;
   return camera(tt,aspect,time_);
  }
  // Spiegelungen: die Halle einmal aus der Mitte aufnehmen, sobald die Fotos da sind.
  let ready=false;
  function prepare(renderer){
   if(ready)return;ready=true;
   const c=new THREE.CubeCamera(.05,30,env);c.position.set(-.1,1.45,.8);const a=machine.visible,b=body.visible,auto=renderer.autoClear,hi0=hemi.intensity;machine.visible=body.visible=false;scene.add(soft1);hemi.intensity=.75;renderer.autoClear=true;scene.add(c);c.update(renderer,scene);scene.remove(c);scene.remove(soft1);hemi.intensity=hi0;machine.visible=a;body.visible=b;renderer.autoClear=auto;
  }
  return{scene,camera:cam,lens,update,prepare,report:()=>info,drainEvents(){return events.splice(0);},stats:{steps,wrong,triangles,height:H,slab:h,cell:[CW,CH],width:W,depth:D,rate:RATE,start:N0,end:N1,rows:rowsUsed.length,time,mid:MID,layers:LAYERS,slit:SLIT,glass:GLASS.c.toArray(),score},parts:{machine,body,hall,key,hemi,day,table,film:FU,U,steel}};
 }
 return{create,run,RULES,NAMES,COLS,ROWS,SLABS};
})();
