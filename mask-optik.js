/* Maskenoptik: dieselbe Abfolge wie mask-effects.js, aber jede Erscheinung hat eine Ursache in Glas, Auge oder Raum.
   Gezeichnet wird nichts mehr über das Bild gelegt:
   - Maske: das echte GP-5-Modell im Licht des Ortes, von zwei Augen gesehen, so unscharf wie etwas 45 mm vor der Pupille.
   - Beschlag: Atem schlägt sich nieder, die Einatemluft bläst die Gläser wieder frei. Um helle Stellen steht eine Korona.
   - Konturen: Zerlegung in sechs Wellenlängen statt aufgemalter Regenbogenlinien.
   - Tunnel: Linsen aus dünner Haut, die im Raum hängen, gleich weit voneinander, mit Rand, Brechung und Interferenzfarben.
   - Kulissen: Pappe mit Schnittkante und Halbschatten. Riss: Fotopapier, das sich einrollt. Trommel: Rippen aus Glas.
   Gerechnet wird im linearen Licht (Näherung Gamma 2: lesen mit x*x, schreiben mit sqrt).
   Geometrie (Zug, Dehnung, stehender Boden) kommt unverändert aus mask-effects.js; dessen Instanz ist der host.
   v131, für alle Orte des Spiels (nicht nur das Zimmer mit dem Tisch):
   - Die Maske hat eine eigene kleine Szene mit immer denselben drei Lampen. Deren Farbe und Stärke werden aus den Lichtern des
     Ortes abgelesen, solange sie herankommt; sitzt sie, gilt überall das Licht des Zimmers, und wie hell das Gummi erscheint,
     kommt allein aus dem Bild. So ist sie nie schwarz oder leuchtend, und es gibt überall dieselben, schon übersetzten Programme.
   - render(...,o): o.depth Maßstab der Kulissen (1 Zimmer, 4 Wald), o.fold Maßstab der Bodenfalte, o.begin/o.end Einstellungen
     um das Zeichnen der Welt, o.linear Ziel erwartet lineares Licht (Päikeselinn). Alles andere läuft mit den Grundeinstellungen. */
window.NovaMaskOptik=(()=>{
 'use strict';
 const VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const LOD=`
 #if __VERSION__<300
 #ifndef GL_EXT_shader_texture_lod
 #define texture2DLodEXT(t,u,l) texture2D(t,u)
 #endif
 #endif
 `;
 // Zufall ohne sin(): auf D3D11 zerfällt sin(großer Wert) in Streifen.
 const NOISE=`
 float h11(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
 float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
 float n11(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h11(i),h11(i+1.),f);}
 float vn(vec2 p){p+=61.;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
 float fbm1(float x){return .5*n11(x)+.25*n11(x*2.07+1.3)+.125*n11(x*4.13+2.1)+.0625*n11(x*8.3+5.);}
 float mir(float x){return 1.-abs(1.-mod(x,2.));}
 vec2 mir2(vec2 p){return vec2(mir(p.x),mir(p.y));}
 `;
 // Interferenzfarbe einer dünnen Haut aus der Tabelle (Gangunterschied in Nanometern) und ihre Dicke: oben dünn, nach
 // unten ablaufend (darum Bänder, ganz oben fast schwarz), von langsamen Wirbeln und feinen Schlieren verzogen.
 const FILM=`
 vec3 newton(float opd){vec3 c=texture2DLodEXT(tFilm,vec2(clamp(opd/2400.,0.,.999),.5),0.).rgb;return c*c;}
 float filmOPD(vec2 p,float seed,float t){
  vec2 q=p*1.2+vec2(seed*7.3,seed*3.1);
  q+=.55*vec2(vn(q*1.3+t*.10),vn(q*1.3+9.-t*.08))-.27;
  q+=.22*vec2(vn(q*3.1-t*.15),vn(q*3.1+4.+t*.12));
  float fall=smoothstep(1.12,-1.2,p.y);
  return max(15.,70.+980.*fall*(.45+.55*fall)+400.*(vn(q*1.5)-.42)+250.*(vn(q*vec2(2.7,5.9)+t*.05)-.5)+130.*(vn(q*vec2(6.1,14.7)-t*.07)-.5));
 }
 `;
 const COMMON=`
 precision highp float;
 ${LOD}
 #include <packing>
 varying vec2 vUv;
 uniform sampler2D tWorld,tDepth,tOther,tPrev,tMem,tFilm;
 uniform vec2 pixelSize,tunnelAim;uniform mat3 portalH;uniform float portal,droste,hinge,hingePh,memFront,memMix,behindMem;
 uniform float clock,aspect,nearZ,farZ,depthScale,dir,pull,flatAmt,mis,gapB,seam,drum,offset,scatter,otherShare,grain,feedback,tanH,fovH,tearVis,tunnel,tunnelBreak,contour,tunnelAlign,smear,film,paper,ribs,dofK,dofZ;
 ${NOISE}${FILM}
 vec3 dec(vec3 c){return c*c;}
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 vec3 W(vec2 s,float l){return dec(texture2DLodEXT(tWorld,s,l).rgb);}
 // Licht aus einer Richtung: das Bild selbst, sehr weich gelesen. Dient als Umgebung für Spiegelungen und Kanten.
 vec3 env(vec2 s){return W(clamp(s,.06,.94),5.6);}
 float depthAt(vec2 uv){return -perspectiveDepthToViewZ(texture2DLodEXT(tDepth,uv,0.).x,nearZ,farZ);}
`;
 const FRAG=COMMON+`
 float layerOf(float z){z/=depthScale;return z<1.2?0.:z<2.2?1.:z<3.4?2.:z<5.?3.:4.;}
 // Kulissen: jede Tafel hängt an Seilen und schwingt für sich, zwei Eigenfrequenzen statt eines gemeinsamen Sinus.
 vec2 layerOff(float k){
  float s=flatAmt*(.006+.016*k)*dir,wob=flatAmt*(.0036*sin(clock*(.47+.05*k)+k*1.9)+.0016*sin(clock*(1.13+.07*k)+k*4.1));
  vec2 o=vec2(s+wob,flatAmt*.0026*sin(clock*.41+k*2.3));
  o.x+=mis*.05*dir*step(1.5,k)*step(k,2.5);
  return o;
 }
 float layerScale(float k){return 1.+flatAmt*.022*k;}
 vec4 depthCross(vec2 s,float px){vec2 q=px*pixelSize;return vec4(depthAt(s+vec2(q.x,0.)),depthAt(s-vec2(q.x,0.)),depthAt(s+vec2(0.,q.y)),depthAt(s-vec2(0.,q.y)));}
 // Bild an der Wand: lebendige Wiese (tMem) oder der Raum selbst aus dem letzten Bild (tPrev), unendlich ineinander.
 // Tiefenschärfe für die Nahaufnahme am Band: Zerstreuungskreis aus dem Kehrwert der Entfernung. Scharfes davor läuft nicht
 // in Unscharfes dahinter, Unscharfes davor legt sich weich darüber.
 float coc(float z){return min(.024,dofK*abs(1./dofZ-1./max(z,.004)));}
 vec3 lensBlur(vec2 s){
  float z0=depthAt(s),c0=coc(z0),R=c0;
  for(int i=0;i<5;i++){float a=float(i)*2.5133+.4,zi=depthAt(s+vec2(cos(a)/aspect,sin(a))*(i<2?.006:.014));if(zi<z0*.985)R=max(R,min(coc(zi),i<2?1.:.9));}
  if(R<pixelSize.y*.7)return W(s,0.);
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831,l=max(0.,log2(R/pixelSize.y*.52)),ws=.001;vec3 sum=W(s,min(l,1.))*.001;
  for(int i=0;i<14;i++){
   float q=sqrt((float(i)+.5)/14.)*R,b=a+float(i)*2.39996;vec2 p=s+vec2(cos(b)/aspect,sin(b))*q;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)continue;
   float z=depthAt(p),c=coc(z);if(z>z0*1.015)c=min(c,c0);float w=smoothstep(q-pixelSize.y*1.5,q+pixelSize.y*.5,c+pixelSize.y*.25);sum+=W(p,l)*w;ws+=w;
  }
  return sum/ws;
 }
 vec3 worldTex(vec2 s){
  if(dofK>0.)return lensBlur(s);
  vec3 c=W(s,0.);
  if(portal+droste<.001)return c;
  vec3 p=portalH*vec3(s,1.);if(p.z<=0.)return c;
  vec2 f=p.xy/p.z;if(f.x<0.||f.x>1.||f.y<0.||f.y>1.)return c;
  if(portal>.001)c=mix(c,dec(texture2DLodEXT(tMem,f,0.).rgb),portal);
  if(droste>.001)c=mix(c,texture2DLodEXT(tPrev,mix(vec2(.5),f,.995),0.).rgb*.95,droste);
  return c;
 }
 // Prisma: sechs Wellenlängen, jede ein Stück weiter abgelenkt. Die Gewichte ergeben zusammen Weiß, darum bleibt jede
 // gleichmäßige Fläche unverändert und nur Helligkeitssprünge laufen in Farben auseinander.
 vec3 prism(vec2 s,vec2 o){
  return W(s-o,0.)*vec3(.36,.02,.00)+W(s-o*.55,0.)*vec3(.42,.18,.00)+W(s-o*.18,0.)*vec3(.20,.36,.01)
   +W(s+o*.18,0.)*vec3(.00,.34,.06)+W(s+o*.55,0.)*vec3(.00,.10,.35)+W(s+o,0.)*vec3(.02,.00,.58)-W(s,0.);
 }
 vec2 prismDir(vec2 s){vec2 r=(s-.5)*vec2(aspect,1.),w=vec2(dir*.85,.38+.2*sin(clock*.09));return normalize(w+r*1.4);}
 vec3 worldDisp(vec2 s,float z0){
  vec3 c=worldTex(s);
  if(contour>.002){
   vec4 zc=depthCross(s,.0052/pixelSize.y);
   float e=(abs(zc.x-zc.y)+abs(zc.z-zc.w))/max(min(z0,min(min(zc.x,zc.y),min(zc.z,zc.w))),.05),k=smoothstep(.05,.3,e)*contour;
   if(k>.02)c=max(c+prism(s,prismDir(s)*vec2(1./aspect,1.)*.0042*k),0.);
  }
  return c;
 }
 // Hinter den Kulissen: unbeleuchtete Hinterbühne mit etwas Streulicht, dann der andere Ort.
 vec3 behind(vec2 uv){
  vec3 b=env(uv)*.055*(.7+.6*vn(vec2(uv.x*9.,uv.y*2.)))+vec3(.0012);
  if(gapB>.001)b=mix(b,dec(texture2DLodEXT(tOther,uv,0.).rgb),gapB);
  if(behindMem>.001)b=mix(b,dec(texture2DLodEXT(tMem,uv,0.).rgb),behindMem);
  return b;
 }
 vec3 hingeMap(vec2 s,float k){
  float cyc=.5+.5*sin(hingePh+k*2.39+1.1),th=hinge*1.2*smoothstep(.42,.95,cyc);
  if(th<.002)return vec3(s,1.);
  float sgn=mod(k,2.)<.5?1.:-1.,hx=sgn>0.?.03:.97,X=(s.x-hx)*aspect,d=1.5;
  float den=d*cos(th)-sgn*X*sin(th);
  if(den<.05)return vec3(0.,0.,-1.);
  float a=X*d/den;
  if(sgn*a<0.)return vec3(0.,0.,-1.);
  float depth=d+sgn*a*sin(th);
  return vec3(hx+a/aspect,.5+(s.y-.5)*depth/d,1.-.45*sin(th)*smoothstep(0.,.3,abs(a)));
 }
 vec2 gS;bool gHit;
 vec3 sampleWorld(vec2 uv){
  gHit=false;gS=uv;
  bool flats=flatAmt>.002||mis>.002||hinge>.002;
  float edgeAmt=clamp(max(flatAmt,mis),0.,1.),k=0.,shade=1.,z0=1.;vec2 s=uv;bool found=!flats;
  if(!flats){if(contour>.002)z0=depthAt(uv);}
  else for(int i=0;i<5;i++){
   k=float(i);s=(uv-.5)*layerScale(k)+.5-layerOff(k);shade=1.;
   if(hinge>.002){vec3 hm=hingeMap(s,k);if(hm.z<0.)continue;s=hm.xy;shade=hm.z;}
   if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)continue;
   z0=depthAt(s);
   if(abs(layerOf(z0)-k)<.5){found=true;break;}
  }
  if(!found)return behind(uv);
  gS=s;gHit=true;
  vec3 c=worldDisp(s,z0)*shade;
  if(!flats||paper<.01)return c;
  // Schnittkante der Pappe: heller Kern, im Licht von links oben hell, gegenüber im Schatten.
  vec4 zc=depthCross(s,.0021/pixelSize.y);
  vec4 far=vec4(step(k+.5,layerOf(zc.x)),step(k+.5,layerOf(zc.y)),step(k+.5,layerOf(zc.z)),step(k+.5,layerOf(zc.w)));
  float cut=dot(far,vec4(1.));
  if(cut>.5){
   vec2 n=normalize(vec2(far.x-far.y,far.z-far.w)+1e-4);float lit=.5+.5*dot(n,normalize(vec2(-.6,.8)));
   vec3 core=(env(uv)*.8+.012)*mix(.16,1.25,lit*lit)*vec3(1.,.97,.90)*(.82+.36*vn(s/pixelSize*.5));
   c=mix(c,core,edgeAmt*paper*.72*min(1.,cut*.5));
  }
  // Halbschatten der Tafel davor: je größer der Abstand, desto weicher.
  if(k>.5){
   float occ=0.,kf=k-1.,j=h21(gl_FragCoord.xy)*6.2831;
   for(int m=0;m<6;m++){
    float a=j+float(m)*2.39996,r=.0095*sqrt((float(m)+.5)/6.);
    vec2 sf=(uv+(vec2(-dir*.011,.013)+vec2(cos(a),sin(a)*aspect)*r)*edgeAmt-.5)*layerScale(kf)+.5-layerOff(kf);
    occ+=step(layerOf(depthAt(clamp(sf,0.,1.))),k-.5);
   }
   c*=1.-.62*edgeAmt*paper*occ/6.;
  }
  // Fotopapier: feine Fasern, die an der Tafel haften und mit ihr wandern.
  if(grain>.001){vec2 p=s/pixelSize;float f=vn(p*vec2(.16,.55)+k*13.)+vn(p*vec2(.62,.21)+k*7.)-1.;c*=1.+.085*f*grain*paper;}
  return c;
 }
 // Trommel und Streifen: Rippen aus Glas wie in einer Zimmertür. Jede Rippe ist eine stehende Zylinderlinse, sie staucht einen breiteren
 // Ausschnitt in ihre Breite, spiegelt an den Flanken und trägt eine Lichtkante. Aus der Fläche lösen sie sich zur Trommel.
 void main(){
  vec2 uv=vUv;
  float xr0=dir>0.?uv.x:1.-uv.x;
  uv.x+=dir*pull*.018*sin(xr0*3.14159);
  float xr=dir>0.?uv.x:1.-uv.x,on=step(.0001,seam),xs=mix(1.05,-.08,seam);
  float jag=on>.5?(fbm1(uv.y*13.+3.)-.47)*.07+(fbm1(uv.y*70.)-.47)*.012+(fbm1(uv.y*340.)-.47)*.0035:0.,d=xr-(xs+jag);
  bool torn=on>.5&&d>0.;
  // Streifen: Lage der Rippe und wohin ihre Linse blickt.
  float th=0.,c=0.,i=0.,t=0.,gap=0.,bar=0.,vScale=1.,onset=0.,wB=0.;vec2 look=uv;
  // Eingerolltes Papier vor dem Riss: auf dem Zylinder ist der Bogen länger als seine Projektion.
  float u=-d,rho=.052*(.55+.8*n11(uv.y*3.1+clock*.05))*tearVis*paper,ct=0.,nz=1.;bool curled=false;
  if(torn){
   float xn=uv.x*2.-1.;th=atan(xn*tanH)/fovH;float xd=mix(uv.x-.5,th,drum);
   c=(xd-offset)*15.;i=floor(c);float s=fract(c);
   float h1=h11(i*1.37+203.1),h2=h11(i*2.71+200.7),h3=h11(i*.91+205.3);
   float spread=clamp(d*3.,0.,1.)*(1.-drum),gapF=mix(.0,.13,spread)+drum*.12;onset=mix(clamp(d*6.,0.,1.),1.,drum)*ribs;
   t=(s-.5)/(.5-.5*gapF);float soft=(1.5*pixelSize.x*15.+smear)/(.5-.5*gapF);
   gap=smoothstep(1.-soft*.5,1.+soft*.5,abs(t))*step(.001,gapF);bar=(s<.5?1.:-1.)*clamp((.5-abs(s-.5))/max(.5*gapF,.001),0.,1.);t=clamp(t,-1.,1.);
   vScale=mix(1.,cos(th*fovH*1.2),drum);float lens=onset*mix(1.1,1.9,drum),bend=t*(.42+.58*t*t);
   float sx=xd-offset+(h1-.5)*scatter*.9-dir*spread*.05*h2+bend*lens*.5/15.;
   float sy=.5+(uv.y-.5)*vScale+(h2-.5)*(.07*spread+.12*scatter)+drum*.012*sin(clock*.9+i)+t*(h3-.5)*.01*onset;
   look=mir2(vec2(sx+.5,sy));wB=clamp(otherShare*2.,0.,1.)*smoothstep(.25,.75,.5+.5*sin(clock*.18+h3*6.2831));
  }else if(on>.5&&u<rho){
   curled=true;ct=clamp(1.-u/rho,0.,.995);float a=asin(ct);nz=cos(a);look=clamp(uv+vec2(dir*rho*(a-ct),0.),0.,1.);
  }
  vec3 col=sampleWorld(look);
  if(torn){
   if(wB>.001)col=mix(col,dec(texture2DLodEXT(tOther,look,0.).rgb),wB);
   if(onset>.01){
    float at=abs(t);
    if(at>.3&&gHit){float o=t*smoothstep(.3,1.,at)*.0050*onset,l=log2(1.+abs(o)/pixelSize.x)*.8;vec3 w0=W(gS,l);col.r=max(0.,col.r+(W(gS-vec2(o,0.),l).r-w0.r)*(1.-wB));col.b=max(0.,col.b+(W(gS+vec2(o*1.25,0.),l).b-w0.b)*(1.-wB));}
    vec3 side=env(vec2(uv.x+t*.34,look.y)),up=env(vec2(uv.x-dir*.18,.80));
    float fr=.03+.72*pow(at,7.);
    col*=mix(vec3(1.),vec3(.80,.90,.84),onset*at*at);
    col=mix(col,side*.8,fr*onset);
    col*=1.-.55*onset*pow(at,11.);
    float hl=exp(-pow((t+.52)/.055,2.))+.45*exp(-pow((t-.66)/.035,2.));
    col+=hl*onset*(up*.34+side*.10)*(.55+.45*vn(vec2(i*3.,uv.y*5.)));
   }
   col*=mix(1.,.42+.58*cos(th*fovH*1.5),drum*.85);
   // Filmrand: braunschwarzer Träger, durchscheinend, mit gestanzten, gerundeten Löchern, durch die das Licht von hinten kommt.
   float yy=abs(uv.y-.5)*vScale,band=smoothstep(.417,.422,yy)*drum;
   if(band>0.){
    vec2 hp=vec2((fract(c*3.)-.5)/3.*(1./15.)*aspect,yy-.4585),hs=abs(hp)-vec2(.0068,.0128)+.0045;
    float sd=length(max(hs,0.))+min(max(hs.x,hs.y),0.)-.0045,px=1.2*pixelSize.y+smear*.06;
    float hole=1.-smoothstep(-px,px,sd),lip=exp(-pow(sd/.0016,2.));
    vec3 back=env(vec2(uv.x,.5))*1.1+vec3(.02,.016,.010),stock=vec3(.022,.0105,.004)+back*vec3(.10,.045,.016)+back*.05*vn(vec2(c*2.,uv.y*60.));
    col=mix(col,mix(stock+lip*back*.25,back,hole),band);
   }
   vec3 rod=env(vec2(uv.x+bar*.30,.55))*(.022+.13*pow(abs(bar),4.))+env(vec2(uv.x-dir*.18,.80))*.085*exp(-pow((bar+dir*.38)/.17,2.))+vec3(.0008);
   vec3 bk=mix(behind(uv),rod,drum*.95);
   col=mix(col,bk,gap);
   // Schatten des eingerollten Papiers auf dem, was dahinter liegt.
   col*=1.-tearVis*(.62*exp(-pow(d/.030,1.4))+.25*exp(-d/.09));
  }else if(curled){
   col*=mix(1.,.30+.70*nz,smoothstep(0.,1.,ct));
   col+=(env(vec2(.5-dir*.2,.8))*.32+.004)*exp(-pow((ct-.62)/.13,2.))*smoothstep(0.,.3,ct);
   // Abgerissene Kante: die Bildschicht endet früher als der weiße, faserige Papierkern.
   float w=.0030+.0105*pow(n11(uv.y*26.),2.)+.003*n11(uv.y*150.),m=smoothstep(w,w*.72,u);
   if(m>0.){float fib=vn(vec2(u*900.,uv.y*260.))*.6+vn(vec2(u*300.,uv.y*900.))*.4;col=mix(col,(env(uv)*1.15+.02)*vec3(1.,.965,.89)*(.45+.6*fib)*(.55+.45*nz),m*tearVis);}
  }
  if(memMix>.001)col=mix(col,dec(texture2DLodEXT(tMem,uv,0.).rgb),memMix);
  // Trägheit der Netzhaut: helles Licht klingt nach, Blau am längsten. Mit Tunnel erst nach ihm.
  if(feedback>.001&&tunnel<.001){vec3 p=texture2DLodEXT(tPrev,vUv,0.).rgb;col=mix(col,p,feedback*vec3(.86,.94,1.08));}
  gl_FragColor=vec4(max(col,0.),1.);
 }`;
 const TUNNEL=COMMON+`
 uniform sampler2D tSrc;
 // Tunnel. Die Linsen stehen gleich weit voneinander im Raum und kommen mit gleichbleibender Geschwindigkeit näher; ihre Größe
 // folgt darum der Perspektive (1/Abstand), ebenso die Breite ihrer Ränder. Zuerst sind sie nur klare Häute, die im Raum hängen und
 // von den Möbeln und Bäumen verdeckt werden. Dann wächst ihre Brechkraft: jede verkleinert, was hinter ihr liegt, das ganze Bild
 // steht noch einmal in ihr, und in ihr die nächste. Es wird nirgends überblendet, darum gibt es keine Doppelbilder.
 // Hat die Haut Löcher, wachsen sie rund von einzelnen Punkten aus, mit dickem Randwulst, wie bei einer sehr zähen Seifenhaut:
 // auf halbem Weg steht noch gut die Hälfte. Das Tempo ist das der alten Membranen: am Auge wächst eine Linse um ein Zehntel je Sekunde.
 const vec2 LENS=vec2(.635,.5);
 float lensScale(float k){return 1./(1.+.5*k+.035*k*k);}
 vec2 lensCentre(float k,float sc){
  float kd=clamp(k/15.,0.,1.),n=clamp(k/2.,0.,1.);
  vec2 c=vec2(dir*.08*pull*aspect+.022*sin(clock*.23),.014*sin(clock*.31))*n+vec2(.10*sin(clock*.071)+.04*sin(clock*.13),.05*cos(clock*.059))*kd*(2.-kd);
  return mix(c,(tunnelAim-.5)*vec2(aspect,1.)*(1.-min(sc,1.)),tunnelAlign);
 }
 float holes(vec2 p,float seed){
  vec2 w=p+.10*vec2(vn(p*2.7+seed*5.),vn(p*2.7+seed*3.+8.))-.05,c=floor(w),f=fract(w);float d=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 g=vec2(float(x),float(y)),r=h22(c+g+seed*31.+50.);
   float t0=.62*h21(c+g+seed*17.+90.),grow=1.45*pow(clamp((tunnelBreak-t0)/.8,0.,1.),1.6);
   d=min(d,length(g+.15+.7*r-f)-grow+.16*exp(-grow*22.));
  }
  return d;
 }
 vec3 lensTunnel(vec3 col){
  float cyc=clock*.214,ph=fract(cyc),base=floor(cyc),on=smoothstep(0.,.35,tunnel),open=max(smoothstep(.45,.92,tunnel),tunnelAlign),power=smoothstep(.3,.92,tunnel),skin=smoothstep(0.,.9,tunnel),turn=smoothstep(.2,.8,tunnel);
  vec2 P=(vUv-.5)*vec2(aspect,1.);float zs=depthAt(vUv);
  vec3 haze=W(vec2(.5),7.)*1.25+.01;
  for(int i=0;i<16;i++){
   float fi=float(i),k=fi+.1-ph,sc=lensScale(k),w=on*smoothstep(15.2,11.5,k)*smoothstep(1.72,1.35,sc);
   if(w<.004)continue;
   vec2 cc=lensCentre(k,sc);
   vec2 q=(P-cc)/sc;
   if(abs(q.x)>LENS.x*1.25||abs(q.y)>LENS.y*1.25)continue;
   float id=h11(base+fi+3.),far=clamp(k/3.,0.,1.),a=(dir*.03*max(k,0.)*tunnel+.02*sin(clock*.2+id*6.)*far)*(1.-tunnelAlign);
   q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
   vec2 e=q/LENS;float ang=atan(e.y,e.x);
   // Haut in einem weichen Ring: der Umriss atmet ein wenig, jeder anders.
   float r=length(e)/(1.+.016*sin(ang*2.+clock*.7+id*9.)+.010*sin(ang*3.-clock*.9+id*17.));
   float zi=.9*mix(1.,2.2,smoothstep(1.,3.,depthScale))/sc;
   // Schärfe: scharf gestellt ist auf etwa drei Meter, was nah vorbeizieht, wird weich.
   float coc=(1.1*pixelSize.y+.010*max(0.,1./zi-.38))/(sc*.5);
   float in0=1.-smoothstep(1.-coc,1.+coc,r);
   // Lage im Raum: am Anfang verdecken Gegenstände die Häute, die dahinter hängen.
   float clear_=smoothstep(-.02*zi,.03*zi,zs-zi),vis=mix(clear_,1.,open),keep=1.,hd=9.;
   if(tunnelBreak>.001){hd=holes(e*2.1,id*9.+fi);keep=smoothstep(-coc*.6,coc*.6,hd);}
   float cover=w*in0*vis*keep;
   vec2 n=e/max(length(e),1e-4),nU=normalize(n*LENS)*vec2(1./aspect,1.);
   // Licht auf dem Rand: kommt aus der Richtung, in die die Randfläche zeigt.
   vec3 rimLight=env(vec2(.5)+n*vec2(.40,.36));
   if(cover>.002){
    // Liegt die nächste Linse deckend darüber, bleibt von dieser nur der Glanz.
    float sn=lensScale(k+1.);vec2 cn=lensCentre(k+1.,sn);float rn=length((P-cn)/sn/LENS);
    bool hidden=open>.99&&tunnelBreak<.001&&rn<.9&&k<11.;
    if(!hidden){
     float small=1.-smoothstep(.8,1.15,sc),wr=.085,m=smoothstep(1.-wr,1.,r);
     vec2 T=q*max(sc,1.);T*=mix(1.,.87+.13*r*r,small);
     vec2 src=mix(P,T,power);
     // Randwulst: starke Brechung, das Bild kippt am Rand um.
     vec2 bend=normalize(n*LENS)*(.30*m*m*m*min(sc,1.)*(.35*skin+.65*power));
     vec2 s0=mir2((src-bend)/vec2(aspect,1.)+.5);
     float lod=max(0.,log2(1./max(mix(1.,min(sc,1.),power),.02))-.35);
     vec3 c=W(s0,lod);
     if(m>.02){vec2 o=nU*.016*m*skin;c.r=W(mir2(s0-o),lod).r;c.b=W(mir2(s0+o*1.25),lod).b;}
     if(memFront<20.){float mm=smoothstep(memFront-.7,memFront+.7,k);if(mm>.001)c=mix(c,dec(texture2DLodEXT(tMem,s0,lod).rgb),mm);}
     c=mix(c,haze,(1.-exp(-.055*max(k,0.)))*power);
     // Beim Kommen zeigt die Linse zuerst genau das Bild, das schon da ist (auch zerschnitten oder als Trommel), und löst es langsam ab.
     if(turn<.999)c=mix(texture2DLodEXT(tSrc,s0,0.).rgb,c,turn);
     col=mix(col,c,cover);
    }
    // Spiegelung der Haut: vier bis fünf Prozent in der Mitte, am Rand viel mehr, gefärbt nach der Dicke.
    float sheen=.050+.26*pow(clamp(r,0.,1.),8.),front=exp(-.16*max(k,0.));
    if(film>.01&&front>.12){
     vec3 inter=newton(filmOPD(e,id*5.,clock+id*40.)*(1.-.18*r*r));
     vec3 re=env(vec2(.5)-e*vec2(.30,.26)+vec2(0.,.12))*1.35+.022;
     float a2=sheen*film*front*cover*skin;
     col=col*(1.-a2*.75)+re*inter*a2*1.8;
    }
   }
   // Rand: dunkle Brechungslinie, daneben die gebündelte helle; Breite in Linsenmaß, also perspektivisch.
   float rw=.011+coc*.6,edge=w*skin*vis*mix(1.,.0,smoothstep(.55,1.,tunnelBreak))*exp(-.05*max(k,0.));
   float dk=exp(-pow((r-1.004)/rw,2.)),br=exp(-pow((r-.977)/(rw*.8),2.));
   if(dk+br>.01){
    float eq=.011/rw;
    col*=1.-.62*edge*keep*dk*eq;
    col+=edge*keep*br*eq*(rimLight*1.15+.004)*(.35+.65*pow(.5+.5*dot(n,normalize(vec2(-.55,.83))),2.));
   }
   // Randwulst der Löcher.
   if(tunnelBreak>.001&&in0>.01&&hd<.2){
    float hw=.022+coc*.8,b=exp(-pow((hd-.03)/hw,2.)),b2=exp(-pow((hd+.012)/(hw*.7),2.));
    col*=1.-.45*w*in0*vis*b2;col+=w*in0*vis*b*(rimLight*.55+haze*.12);
   }
   // Wo die Haut einen Gegenstand berührt, zieht sie sich zu einer feinen Kehle hoch.
   if(open<.98){float me=exp(-pow((zs-zi)/(.016*zi),2.))*in0*w*skin*(1.-open)*keep;col=mix(col,col*.6+rimLight*.45,me*.75);}
  }
  return col;
 }
 void main(){
  vec3 col=lensTunnel(texture2DLodEXT(tSrc,vUv,0.).rgb);
  if(feedback>.001){vec3 p=texture2DLodEXT(tPrev,vUv,0.).rgb;col=mix(col,p,feedback*vec3(.86,.94,1.08));}
  gl_FragColor=vec4(max(col,0.),1.);
 }`;
 // Fraktale Blasen: dieselben Kreisinversionen, aber als Seifenschaum. Keine Ränder; die Haut spiegelt dort, wo sie schräg steht.
 const FRACTAL=`
 precision highp float;
 ${LOD}
 uniform sampler2D tSrc,tWorld,tFilm;uniform vec2 pixelSize;uniform float amount,spread,aspect,clock,film;varying vec2 vUv;
 ${NOISE}${FILM}
 void main(){
  vec3 base=texture2DLodEXT(tSrc,vUv,0.).rgb;
  vec2 p=(vUv-.5)*vec2(aspect,1.);
  float t=clock*.02,s=spread;
  vec2 cc=vec2(.06*sin(t*1.3),.04*cos(t*.9));
  vec3 C[7];
  C[0]=vec3(cc,(.2+.2*s)*(1.+.05*sin(clock*.06)));
  for(int i=1;i<7;i++){
   float fi=float(i),a=fi*1.0472+.3+t*(mod(fi,2.)<.5?.6:-.6),d=(.13+.37*s)*(1.+.12*sin(fi*2.1));
   C[i]=vec3(cc+vec2(cos(a),sin(a))*d*vec2(1.25,1.),(.17+.03*sin(fi*1.3))*(1.+.75*s)*(1.+.06*sin(clock*.07+fi*1.7)));
  }
  float mag=1.,slope=0.,seed=0.;bool any=false;vec2 loc=vec2(0.);
  for(int n=0;n<9;n++){
   bool hit=false;
   for(int i=0;i<7;i++){
    float r=C[i].z;vec2 d=p-C[i].xy;float dd=dot(d,d);
    if(dd<r*r){float f=r*r/max(dd,1e-6);if(!any){loc=d/r;seed=float(i)*.37+.2;slope=sqrt(dd)/r;}p=C[i].xy+d*f;mag*=f;hit=true;any=true;break;}
   }
   if(!hit)break;
  }
  if(!any){gl_FragColor=vec4(base,1.);return;}
  vec2 m=mir2(p/vec2(aspect,1.)+.5);
  float lm=log2(mag);
  vec3 near=texture2DLodEXT(tSrc,m,0.).rgb,deep=texture2DLodEXT(tWorld,m,clamp(lm-.3,0.,9.)).rgb;deep*=deep;
  vec3 c=mix(near,deep,smoothstep(.15,1.2,lm))*(1.-.16*smoothstep(1.,7.,lm));
  if(film>.01){
   // Zur Kreislinie hin läuft der Glanz auf null aus, damit dort keine Linie entsteht.
   float k=film*smoothstep(1.,.78,slope)*(.035+.115*smoothstep(.15,.85,slope));
   vec3 e=texture2DLodEXT(tWorld,clamp(vec2(.5)-loc*.32+vec2(0.,.1),.05,.95),5.6).rgb;
   c=c*(1.-k*.7)+(e*e*1.35+.015)*newton(filmOPD(loc,seed,clock))*k*1.7;
  }
  gl_FragColor=vec4(mix(base,c,amount),1.);
 }`;
 const DOWN=`
 precision highp float;uniform sampler2D tSrc;uniform vec2 pixelSize;varying vec2 vUv;
 void main(){vec2 o=pixelSize;gl_FragColor=vec4(min(.25*(texture2D(tSrc,vUv+o).rgb+texture2D(tSrc,vUv-o).rgb+texture2D(tSrc,vUv+vec2(o.x,-o.y)).rgb+texture2D(tSrc,vUv+vec2(-o.x,o.y)).rgb),vec3(4.)),1.);}`;
 // Nur was wirklich hell ist, streut sichtbar.
 const BRIGHT=`
 precision highp float;uniform sampler2D tSrc;varying vec2 vUv;
 void main(){vec3 c=texture2D(tSrc,vUv).rgb;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.16,.62,m),1.);}`;
 const CUBIC=`
 // lod muss ganzzahlig sein: das Gewicht passt nur zum Raster genau einer Stufe.
 vec3 cub(sampler2D t,vec2 uv,vec2 size,float lod){
  vec2 sz=max(floor(size/exp2(lod)),vec2(1.)),p=uv*sz-.5,i=floor(p),f=p-i,f2=f*f,f3=f2*f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;
  vec2 a=(i-.5+w1/g0)/sz,b=(i+1.5+w3/g1)/sz;
  return g0.y*(g0.x*texture2DLodEXT(t,a,lod).rgb+g1.x*texture2DLodEXT(t,vec2(b.x,a.y),lod).rgb)+g1.y*(g0.x*texture2DLodEXT(t,vec2(a.x,b.y),lod).rgb+g1.x*texture2DLodEXT(t,b,lod).rgb);
 }`;
 // Streulicht im Auge und im Glas: ein weiter Schleier mit steilem Abfall und, bei beschlagenen Gläsern, die Korona kleiner Tröpfchen:
 // eine helle Scheibe um die Lichtquelle, außen ein rötlicher Ring, weil langwelliges Licht weiter gebeugt wird.
 const GLARE=`
 precision highp float;
 ${LOD}
 uniform sampler2D tBright,tMask;uniform vec2 size,slip;uniform float aspect,corona,scratch,fog,moist,inhale;uniform vec3 lensL,lensR;varying vec2 vUv;
 ${NOISE}${CUBIC}
 // Beschlag eines Glases in Glaskoordinaten (Radius 1 am Rand): setzt unten und am Rand an, der Luftkanal von der Nase her bläst frei.
 float mist(vec2 q,float side){
  float n=vn(q*1.6+side*5.+3.)*.6+vn(q*3.4-side*3.)*.4,rim=smoothstep(.25,1.1,length(q)),low=smoothstep(.55,-1.,q.y);
  float jet=1.-smoothstep(.15,1.45,length((q-vec2(-side*.42,-.72))*vec2(1.,.8)));
  float cover=.50*rim+.34*low+.46*(n-.45)-jet*(.30+.55*inhale);
  return smoothstep(.62-moist*.85,1.10-moist*.55,cover);
 }
 void main(){
  vec3 veil=.34*cub(tBright,vUv,size,2.)+.24*cub(tBright,vUv,size,3.)+.18*cub(tBright,vUv,size,4.)+.14*cub(tBright,vUv,size,5.)+.10*cub(tBright,vUv,size,6.);
  vec3 cor=vec3(0.),norm=vec3(0.);
  if(corona>.002){
   float j=h21(gl_FragCoord.xy)*6.2831;
   for(int i=0;i<28;i++){
    float f=(float(i)+.5)/28.,r=.150*sqrt(f),a=j+float(i)*2.39996;
    vec3 x=r/vec3(.074,.061,.050),w=exp(-x*x*2.6)+.17*exp(-pow((x-1.62)/.30,vec3(2.)));
    cor+=texture2DLodEXT(tBright,vUv+vec2(cos(a)/aspect,sin(a))*r,1.6).rgb*w;norm+=w;
   }
   cor/=norm;
  }
  // Wischspuren laufen rund um das Glas; sie streuen quer zu sich, also auf die Mitte des Glases zu.
  vec3 st=vec3(0.);
  if(scratch>.002){
   vec2 c=vUv.x<.5?lensL.xy:lensR.xy,dv=(vUv-c)*vec2(aspect,1.);vec2 n=dv/max(length(dv),.05);
   for(int i=1;i<=6;i++){float r=.018*float(i);vec2 o=n*r/vec2(aspect,1.);float w=exp(-float(i)*.42);st+=(texture2DLodEXT(tBright,vUv+o,1.2).rgb+texture2DLodEXT(tBright,vUv-o,1.2).rgb)*w;}
   st*=.16;
  }
  // Beschlag, wie ihn beide Augen zusammen sehen, in den vierten Kanal: er ist weich genug für diese Auflösung.
  float f=0.;
  if(fog>.001){
   vec2 mu=vUv+slip;float x=clamp(mu.x,.003,.997)*.5,oa=1.-texture2DLodEXT(tMask,vec2(x,mu.y),0.).a,ob=1.-texture2DLodEXT(tMask,vec2(.5+x,mu.y),0.).a,wa=oa*oa+.13,wb=ob*ob+.13;
   f=fog*(mist((mu-lensL.xy)*vec2(aspect,1.)/lensL.z,-1.)*oa*wa+mist((mu-lensR.xy)*vec2(aspect,1.)/lensR.z,1.)*ob*wb)/(wa+wb);
  }
  gl_FragColor=vec4(veil+cor*corona+st*scratch,f);
 }`;
 // Weite Unschärfe des Raums, klein vorgerechnet: Beschlag, Tropfen und das Licht im Maskeninneren lesen sie nur noch ab.
 const SOFT=`
 precision highp float;
 ${LOD}
 uniform sampler2D tQ;uniform vec2 size;varying vec2 vUv;
 ${CUBIC}
 void main(){gl_FragColor=vec4(.5*cub(tQ,vUv,size,3.)+.5*cub(tQ,vUv,size,5.),1.);}`;
 // Unschärfe der Maske vor dem Auge: Scheibe in der Größe des Zerstreuungskreises, zwei Durchgänge gegen Rauschen.
 const MASKBLUR=`
 precision highp float;uniform sampler2D tSrc;uniform vec2 radius;uniform float turn,part;varying vec2 vUv;
 void main(){
  float half_=step(.5,vUv.x)*.5;vec4 sum=vec4(0.);
  for(int i=0;i<20;i++){float f=sqrt((float(i)+.5)/20.),a=float(i)*2.39996+turn;vec2 q=vUv+vec2(cos(a),sin(a))*f*radius;q.x=half_+clamp(q.x-half_,.0012,.4988)*part;q.y=clamp(q.y,.002,.998)*part;sum+=texture2D(tSrc,q);}
  gl_FragColor=sum/20.;
 }`;
 const FINAL=`
 precision highp float;
 ${LOD}
 uniform sampler2D tComp,tQ,tSoft,tGlare,tMask;uniform vec2 pixelSize,qSize,slip;uniform vec3 lensL,lensR;
 uniform float aspect,clock,frame,sharpen,fringe,dirX,glare,fog,moist,defocus,maskOn,rimFade,worn,shade,noise,glass,outLinear;varying vec2 vUv;
 ${NOISE}${CUBIC}
 vec3 tap(vec2 uv){return sqrt(max(texture2DLodEXT(tComp,uv,0.).rgb,0.));}
 const vec3 L=vec3(.2126,.7152,.0722);
 vec3 smoothEdges(vec2 uv){
  vec3 center=tap(uv),cnw=tap(uv+vec2(-1.,1.)*pixelSize),cne=tap(uv+pixelSize),csw=tap(uv-pixelSize),cse=tap(uv+vec2(1.,-1.)*pixelSize);
  float nw=dot(cnw,L),ne=dot(cne,L),sw=dot(csw,L),se=dot(cse,L),m=dot(center,L),lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se)));
  if(hi-lo<max(.05,hi*.15)){
   if(sharpen<.001)return center;
   vec3 mn=min(center,min(min(cnw,cne),min(csw,cse))),mx=max(center,max(max(cnw,cne),max(csw,cse)));
   return clamp(center+(center-.25*(cnw+cne+csw+cse))*sharpen*(1.-smoothstep(.02,.12,hi-lo)*.5),mn,mx);
  }
  vec2 dr=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float red=max((nw+ne+sw+se)*.03125,.0078125);
  dr=clamp(dr/(min(abs(dr.x),abs(dr.y))+red),vec2(-4.),vec2(4.))*pixelSize;
  vec3 a=.5*(tap(uv-dr/6.)+tap(uv+dr/6.)),b=a*.5+.25*(tap(uv-dr*.5)+tap(uv+dr*.5));float lb=dot(b,L);
  return mix(center,(lb<lo||lb>hi)?a:b,.8);
 }
 // Tropfen auf dem Glas liegen weit vor dem Schärfebereich: weiche Scheiben, in denen das Bild kopfsteht.
 vec2 drops(vec2 q,float side){
  vec2 g=q*2.3+vec2(side*7.+20.,20.);g.y+=clock*.006;vec2 c=floor(g),f=fract(g)-.5,r=h22(c+side*3.);
  float ex=step(.60,h21(c+side*11.)),R=.13+.13*r.x,d=length(f-(r-.5)*.45);
  return vec2(ex*(1.-smoothstep(R*.55,R*1.25,d)),ex*exp(-pow((d-R*1.0)/(R*.30),2.)));
 }
 void main(){
  vec2 uv=vUv,ce=(vUv-.5)*vec2(aspect,1.);
  // Planglas vor dem Auge: zum Rand hin schräger Durchblick, das Bild rückt dort ein wenig nach innen.
  float r2=dot(ce,ce);uv-=(vUv-.5)*glass*.010*r2;
  vec3 g=smoothEdges(uv);
  if(fringe>.001){vec2 o=(normalize(vec2(dirX*.7,.35)+ce*1.6)*(.0010+.0017*r2)*fringe)/vec2(aspect,1.);vec3 c0=tap(uv);g.r=max(0.,g.r+tap(uv-o).r-c0.r);g.b=max(0.,g.b+tap(uv+o*1.35).b-c0.b);}
  vec3 col=g*g;
  if(defocus>.002)col=mix(col,cub(tQ,uv,qSize,0.),smoothstep(0.,.6,defocus));
  vec4 gl=texture2DLodEXT(tGlare,vUv,0.);
  float see=1.;vec3 rubber=vec3(0.);
  if(maskOn>.001||fog>.001){
   vec2 mu=vUv+slip;vec4 a=vec4(0.),b=vec4(0.);
   if(maskOn>.001){a=texture2DLodEXT(tMask,vec2(clamp(mu.x,.003,.997)*.5,mu.y),0.);b=texture2DLodEXT(tMask,vec2(.5+clamp(mu.x,.003,.997)*.5,mu.y),0.);}
   // Zwei Augen: wo nur eines durch sein Glas sieht, gewinnt es fast, das Gummi vor dem anderen bleibt als Schatten stehen.
   float oa=1.-a.a,ob=1.-b.a,wa=oa*oa+.13,wb=ob*ob+.13,sw=1./(wa+wb);
   vec2 qa=(mu-lensL.xy)*vec2(aspect,1.)/lensL.z,qb=(mu-lensR.xy)*vec2(aspect,1.)/lensR.z;
   if(fog>.001){
    float f=gl.a;
    vec3 wide=texture2D(tSoft,vUv).rgb;
    if(f>.004)col=mix(col,mix(cub(tQ,uv,qSize,1.),wide,.55),min(.86,f*1.05));
    vec2 da=drops(qa,-1.),db=drops(qb,1.),dr=(da*wa*oa+db*wb*ob)*sw*fog*smoothstep(.25,.7,moist);
    col=mix(col,texture2D(tSoft,mir2(1.-uv+vec2(0.,.06))).rgb,.36*dr.x);col*=1.+.16*dr.y-.05*dr.x;
   }
   if(maskOn>.001){
    float open=(oa*wa+ob*wb)*sw;float la=mix(1.,.32+.68*exp(-2.2*max(0.,length(qa)-1.02)),shade),lb=mix(1.,.32+.68*exp(-2.2*max(0.,length(qb)-1.02)),shade);
    vec3 m=(a.rgb*la*wa+b.rgb*lb*wb)*sw/max(1.-open,.0001);
    m=pow(max(m,0.),vec3(.909));m=mix(m,vec3(dot(m,L))*vec3(1.03,1.,.93),.45*shade);
    // Je näher sie kommt, desto mehr verdeckt der eigene Kopf das Licht. Getragen bekommt das Gummi nur noch Licht durch die Gläser: Farbe und Helligkeit des Ortes, am Glasrand am meisten.
    vec3 room=texture2DLodEXT(tQ,vec2(.5),8.).rgb,spill=mix(room,texture2D(tSoft,mix(vUv,vec2(.5),.22)).rgb,worn);
    vec3 lit=m*mix(vec3(1.),room*1.55+spill*1.35+.008,shade);
    // Was am Gesichtsfeldrand stillsteht, blendet das Auge aus: erst nimmt der Rand die Farbe der Umgebung an, dann ist er weg.
    float fade=smoothstep(.0,.55,rimFade),fill=smoothstep(.35,1.,rimFade);
    lit=mix(texture2D(tSoft,mix(vUv,vec2(.5),.12)).rgb*.75,lit,fill);
    see=mix(1.,open,fade*maskOn);rubber=lit*(1.-see);
   }
  }
  col=col*see+gl.rgb*glare*see*(1.-min(col,1.)*.75)+rubber;
  // Rauschen des Sehens im Dunkeln: Photonen, nicht Raster; pro Bild neu, in hellen Flächen fast weg.
  vec3 o=sqrt(max(col,0.));
  vec2 np=gl_FragCoord.xy+vec2(h11(frame),h11(frame+31.))*617.;float n1=h21(np)+h21(np+97.)-1.,n2=h21(np*.5+13.)-.5;
  o+=noise*(.62*n1+.35*n2)*(.020-.012*min(1.,dot(o,L)*1.3));
  if(outLinear>.5)o=mix(o/12.92,pow((max(o,0.)+.055)/1.055,vec3(2.4)),step(vec3(.04045),o));
  gl_FragColor=vec4(o+(h21(np+41.)-.5)/255.*(1.-.8*outLinear),1.);
 }`;
 // Welt, die ihr Ziel linear erwartet (Päikeselinn): einmal in die übliche Kodierung umrechnen.
 const ENCODE=`
 precision highp float;uniform sampler2D tSrc;varying vec2 vUv;
 void main(){vec3 c=clamp(texture2D(tSrc,vUv).rgb,0.,1.);gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);}`;
 // Übergang von einem Ort in den anderen, ohne Dunkel dazwischen: das letzte Bild des alten Ortes liegt noch über dem neuen, rückt
 // näher, gerät aus dem Schärfebereich und wird fleckig durchsichtig wie Papier vor Licht. Dient auch zum Umkopieren.
 const HOLD=`
 precision highp float;
 ${LOD}
 uniform sampler2D tHeld;uniform vec2 size;uniform float amount,aspect,since,delays[12];varying vec2 vUv;
 ${NOISE}
 ${CUBIC}
 void main(){
  if(amount>=1.){gl_FragColor=vec4(texture2DLodEXT(tHeld,vUv,0.).rgb,1.);return;}
  float a=amount,zoom=.20*(1.-amount),l=5.*sqrt(1.-amount);
  // Zwölf Fenster: jedes scheint zu seiner Zeit durch die Wand. Die Fahrt läuft dabei weich aus.
  if(since>=0.){
   vec2 c=min(floor(vUv*vec2(4.,3.)),vec2(3.,2.));float id=c.y*4.+c.x,d=0.;for(int i=0;i<12;i++)if(abs(float(i)-id)<.5)d=delays[i];
   a=1.-clamp((since-d)/1.8,0.,1.);zoom=.5*(1.-exp(-1.1*since));l=min(5.,3.2*sqrt(since));
  }
  float f=floor(l);vec2 uv=(vUv-.5)*(1.-zoom)+.5,p=vUv*vec2(aspect,1.);
  float n=.6*vn(p*2.3)+.4*vn(p*5.7+9.);
  gl_FragColor=vec4(mix(cub(tHeld,uv,size,f),cub(tHeld,uv,size,f+1.),l-f),smoothstep(.35*n,.65+.35*n,a));
 }`;
 // Newtonsche Farbreihe: sin² des Gangunterschieds über das sichtbare Spektrum, gewichtet mit den Normspektralwerten
 // (Näherung von Wyman, Sloan und Shirley 2013) und Tageslicht. Gespeichert als Wurzel, damit acht Bit reichen.
 function filmTable(THREE){
  const N=512,data=new Uint8Array(N*4),g=(x,m,a,b)=>{const t=(x-m)*(x<m?a:b);return Math.exp(-.5*t*t);};
  const X=l=>.362*g(l,442,.0624,.0374)+1.056*g(l,599.8,.0264,.0323)-.065*g(l,501.1,.0490,.0382),Y=l=>.821*g(l,568.8,.0213,.0247)+.286*g(l,530.9,.0613,.0322),Z=l=>1.217*g(l,437,.0845,.0278)+.681*g(l,459,.0385,.0725);
  const rgb=(x,y,z)=>[3.2406*x-1.5372*y-.4986*z,-.9689*x+1.8758*y+.0415*z,.0557*x-.2040*y+1.0570*z];
  let wx=0,wy=0,wz=0;for(let l=390;l<=720;l+=5){wx+=X(l);wy+=Y(l);wz+=Z(l);}const white=rgb(.9505,1,1.089);
  for(let i=0;i<N;i++){
   const opd=i/(N-1)*2400;let x=0,y=0,z=0;for(let l=390;l<=720;l+=5){const s=Math.pow(Math.sin(Math.PI*opd/l),2);x+=s*X(l);y+=s*Y(l);z+=s*Z(l);}
   const c=rgb(x/wx*.9505,y/wy,z/wz*1.089);for(let k=0;k<3;k++)data[i*4+k]=Math.round(255*Math.sqrt(Math.max(0,Math.min(1,c[k]/white[k]))));data[i*4+3]=255;
  }
  const t=new THREE.DataTexture(data,N,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
 }
 const OPTICS=['maske','beschlag','blendung','spektrum','film','papier','rippen','rauschen','schaerfe'];
 function create(THREE,host){
  const U=host.warpUniforms,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const optics=Object.fromEntries(OPTICS.map(n=>[n,1]));
  const LF=THREE.LinearFilter,MIP=THREE.LinearMipmapLinearFilter,opts={minFilter:LF,magFilter:LF,depthBuffer:true};
  const A=new THREE.WebGLRenderTarget(8,8,{...opts,minFilter:MIP,generateMipmaps:true}),B=new THREE.WebGLRenderTarget(8,8,opts),C=new THREE.WebGLRenderTarget(8,8,{...opts,minFilter:MIP,generateMipmaps:true});
  A.texture.encoding=B.texture.encoding=C.texture.encoding=THREE.sRGBEncoding;
  let depthType=THREE.UnsignedIntType,floatType=THREE.HalfFloatType,checked=false;
  function attachDepth(w,h){if(A.depthTexture)A.depthTexture.dispose();A.depthTexture=new THREE.DepthTexture(w,h);A.depthTexture.type=depthType;}
  attachDepth(8,8);
  const plain=(mip=false)=>new THREE.WebGLRenderTarget(8,8,{minFilter:mip?MIP:LF,magFilter:LF,generateMipmaps:mip,depthBuffer:false,type:floatType});
  let comp,N,F,Q,H,K,S,M0,M1,M2,current=0;
  let halle=null;function targets(){halle=plain(true);comp=[plain(),plain()];N=plain(true);F=plain();Q=plain(true);H=plain(true);K=plain();S=plain();M0=new THREE.WebGLRenderTarget(8,8,{minFilter:LF,magFilter:LF,depthBuffer:true,type:floatType});M1=plain();M2=plain();}
  targets();
  const tFilm={value:filmTable(THREE)},px={value:new THREE.Vector2()},asp={value:1},clk={value:0},lensL={value:new THREE.Vector3(.4,.5,.5)},lensR={value:new THREE.Vector3(.6,.5,.5)};
  const shader=(fragmentShader,uniforms)=>{const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader,uniforms,depthTest:false,depthWrite:false});m.extensions.shaderTextureLOD=true;return m;};
  const names=['nearZ','farZ','depthScale','dir','pull','flatAmt','mis','gapB','seam','drum','offset','scatter','otherShare','grain','feedback','tanH','fovH','tearVis','tunnel','tunnelBreak','contour','tunnelAlign','smear','film','paper','ribs','portal','droste','hinge','hingePh','memFront','memMix','behindMem','dofK','dofZ'];
  const u={tWorld:{value:A.texture},tDepth:{value:A.depthTexture},tOther:{value:B.texture},tPrev:{value:null},tMem:{value:C.texture},tFilm,portalH:{value:new THREE.Matrix3()},pixelSize:px,aspect:asp,clock:clk,tunnelAim:{value:new THREE.Vector2(.5,.5)}};
  for(const n of names)u[n]={value:0};
  u.tSrc={value:null};const scenePass=shader(FRAG,u),tunnelPass=shader(TUNNEL,u),fu={tSrc:{value:null},tWorld:{value:A.texture},tFilm,pixelSize:px,amount:{value:0},spread:{value:0},film:{value:1},aspect:asp,clock:clk},fracPass=shader(FRACTAL,fu);
  const du={tSrc:{value:null},pixelSize:px},downPass=shader(DOWN,du),bu={tSrc:{value:null}},brightPass=shader(BRIGHT,bu);
  const gu={tBright:{value:null},size:{value:new THREE.Vector2()},aspect:asp,corona:{value:0},scratch:{value:0},fog:{value:0},moist:{value:0},inhale:{value:0},tMask:{value:null},slip:{value:new THREE.Vector2()},lensL,lensR},glarePass=shader(GLARE,gu);
  const su={tQ:{value:null},size:gu.size},softPass=shader(SOFT,su);
  const mu={tSrc:{value:null},radius:{value:new THREE.Vector2()},turn:{value:0},part:{value:1}},blurPass=shader(MASKBLUR,mu);
  const nu={tSrc:{value:null}},encodePass=shader(ENCODE,nu);
  const eu={tComp:{value:null},tQ:{value:null},tSoft:{value:null},tGlare:{value:null},tMask:{value:null},pixelSize:px,qSize:gu.size,slip:{value:new THREE.Vector2()},lensL,lensR,aspect:asp,clock:clk};
  for(const n of ['frame','sharpen','fringe','dirX','glare','fog','moist','defocus','maskOn','rimFade','worn','shade','noise','glass','outLinear'])eu[n]={value:0};
  const finalPass=shader(FINAL,eu);
  const hu={tHeld:{value:null},size:{value:new THREE.Vector2()},amount:{value:1},since:{value:-1},delays:{value:new Array(12).fill(0)},aspect:asp},holdPass=shader(HOLD,hu);holdPass.transparent=true;
  const quadScene=new THREE.Scene(),quadMesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),scenePass),quadCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);quadMesh.frustumCulled=false;quadScene.add(quadMesh);
  let L=null;function linearTarget(){
   if(!L){L=new THREE.WebGLRenderTarget(8,8,{...opts,type:floatType});L.texture.encoding=THREE.LinearEncoding;}
   if(L.width!==w||L.height!==h){L.setSize(w,h);L.depthTexture?.dispose();L.depthTexture=new THREE.DepthTexture(w,h);L.depthTexture.type=depthType;}return L;
  }
  function pass(renderer,material,target){quadMesh.material=material;renderer.setRenderTarget(target);renderer.render(quadScene,quadCam);}
  function copy(renderer,from,to){hu.tHeld.value=from.texture;hu.amount.value=1;pass(renderer,holdPass,to);}
  const HOLD_SECONDS=2.2,PANE_SECONDS=4.4,ENTER_SECONDS=4.2,LEAVE_SECONDS=3.6;let hold=0,byPane=false,late=false,inner=false,tunneled=false,held=0,place=0,worn_=0;
  // Beim Wechsel des Ortes liegt das alte Bild unter der Maskenoptik (der Tunnel läuft weiter), bei den Fenstern fertig gerechnet darüber.
  function overlay(renderer,target,from=N){if(hold<=0)return;const auto=renderer.autoClear;renderer.autoClear=false;hu.tHeld.value=from.texture;hu.amount.value=Math.min(.9999,hold/held);hu.since.value=byPane?held-hold:-1;pass(renderer,holdPass,target);renderer.autoClear=auto;}
  const eye=new THREE.PerspectiveCamera(),otherEye=new THREE.PerspectiveCamera(),targetEye=new THREE.PerspectiveCamera(),lampEye=new THREE.PerspectiveCamera(),wallEye=new THREE.Object3D(),aimP=new THREE.Vector3(),direction=new THREE.Vector3(),right=new THREE.Vector3(),size=new THREE.Vector2(),headQ=new THREE.Quaternion(),LAMP=new THREE.Vector3(0,2.6,.2);
  let w=0,h=0,tick=0,composing=false,fresh=0,lastOff=0,frame=0;
  // Bild an der Wand, wie in mask-effects.js: Ecken wie im Vertex-Shader verbogen.
  const corner=new THREE.Vector3(),viewP=new THREE.Vector3(),flyPos=new THREE.Vector3(),flyQ=new THREE.Quaternion(),normal=new THREE.Vector3(),quad=[[0,0],[0,0],[0,0],[0,0]],Hm=new THREE.Matrix3();
  function warpPoint(p){
   const pull=U.uMaskPull.value,split=U.uMaskSplit.value,stretch=U.uMaskStretch.value,t=U.uMaskTime.value;if(pull<=.0001&&stretch<=.0001)return p;
   const o=U.uMaskOrigin.value,R=U.uMaskRight.value,Fw=U.uMaskForward.value,rx=p.x-o.x,ry=p.y-o.y,rz=p.z-o.z;
   const x=rx*R.x+ry*R.y+rz*R.z,z=rx*Fw.x+ry*Fw.y+rz*Fw.z,y=ry,local=1-sm(28,95,Math.hypot(rx,ry,rz));
   const layer=Math.floor((x+z*.13)/.68),shift=Math.sin(layer*1.71+t*.34)*split*.18,ang=Math.max(-2,Math.min(2,x/17))*pull;
   const bentX=x+(Math.sin(ang)*17/Math.max(pull,.0001)-x)*pull*.6,bentY=y+(1-Math.cos(ang))*12*pull;
   const dx=(bentX-x+shift+pull*.27)*local,dy=(bentY-y+Math.cos(layer*.91+t*.2)*split*.08)*local,dz=-z*pull*.2*local+Math.max(z,0)*stretch*local;
   p.x+=R.x*dx+Fw.x*dz;p.y+=dy+R.y*dx+Fw.y*dz;p.z+=R.z*dx+Fw.z*dz;return p;
  }
  function pictureQuad(pic,cam){
   pic.mesh.updateWorldMatrix(true,false);const m=pic.mesh.matrixWorld,hw=pic.w/2,hh=pic.h/2,pts=[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]];
   for(let i=0;i<4;i++){corner.set(pts[i][0],pts[i][1],0).applyMatrix4(m);warpPoint(corner);viewP.copy(corner).applyMatrix4(cam.matrixWorldInverse);if(viewP.z>-cam.near*1.02)return false;corner.project(cam);quad[i][0]=corner.x*.5+.5;quad[i][1]=corner.y*.5+.5;}
   const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=quad,dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3,den=dx1*dy2-dx2*dy1;
   if(Math.abs(den)<1e-12)return false;
   const g=(dx3*dy2-dx2*dy3)/den,hh2=(dx1*dy3-dx3*dy1)/den;
   Hm.set(x1-x0+g*x1,x3-x0+hh2*x3,x0,y1-y0+g*y1,y3-y0+hh2*y3,y0,g,hh2,1);u.portalH.value.copy(Hm).invert();return true;
  }
  function pictureTarget(pic,cam,aspect){
   pic.mesh.updateWorldMatrix(true,false);flyPos.setFromMatrixPosition(pic.mesh.matrixWorld);pic.mesh.getWorldQuaternion(flyQ);normal.set(0,0,1).applyQuaternion(flyQ);
   const tanV=Math.tan(cam.fov*Math.PI/360),dz=Math.max(pic.h/2/tanV,pic.w/2/(tanV*aspect))*.998;flyPos.addScaledVector(normal,dz);
  }
  // ---- Maske am Gesicht ------------------------------------------------------------------------------------------------
  // Eigenes Exemplar der GP-5 in einer eigenen Szene: nur die beiden Augenkameras sehen es, das Licht wird vom Ort abgelesen.
  let model=null,panes=[],home=null,innerMat=null;const mcam=new THREE.PerspectiveCamera(),clearColor=new THREE.Color();
  const rig=new THREE.Scene(),rigSky=new THREE.HemisphereLight(0xffffff,0xffffff,1),rigSun=new THREE.DirectionalLight(0xffffff,1),rigLamp=new THREE.PointLight(0xffffff,1,10,1.4);
  rig.name='Maske am Gesicht';rig.add(rigSky,rigSun,rigSun.target,rigLamp);
  const found=new WeakMap(),lum=c=>.2126*c.r+.7152*c.g+.0722*c.b,cA=new THREE.Color(),lp=new THREE.Vector3(),lq=new THREE.Vector3(),lampP=new THREE.Vector3(),lampC=new THREE.Color();
  // Das Zimmer mit dem Tisch: Himmel, Boden und Lampe aus mask-world.js. Sitzt die Maske, wird sie überall so beleuchtet.
  const ROOM={sky:new THREE.Color(0xbfc9b6).multiplyScalar(.8),ground:new THREE.Color(0x3a3227).multiplyScalar(.8),lamp:new THREE.Color(0xf5ddb0),k:.55,up:.92,ahead:.35};
  const reach=(l,at)=>{l.getWorldPosition(lp);const d=lp.distanceTo(at);let k=l.distance>0?Math.pow(clamp(1-d/l.distance),l.decay||1):1;
   if(l.isSpotLight&&l.target){l.target.getWorldPosition(lq).sub(lp).normalize();const c=tmpP3.copy(at).sub(lp).normalize().dot(lq);k*=sm(Math.cos(l.angle),Math.cos(l.angle*(1-(l.penumbra||0)))+1e-4,c);}return k;};
  // exact: das Zimmer selbst, seine Lichter unverändert. Sonst: die Lichter des Ortes, nach share zum Licht des Zimmers hin.
  function lightMask(scene,at,share,exact){
   const sky=rigSky.color.setRGB(0,0,0),ground=rigSky.groundColor.setRGB(0,0,0);let sun=null,sunE=0,lamp=null,lampE=0,lampK=0;
   if(share<.999||exact){
    let c=found.get(scene);if(!c||c.tick<=tick){found.set(scene,c={tick:tick+20,list:[]});scene.traverse(o=>{if(o.isLight)c.list.push(o);});}
    for(const l of c.list){
     if(!(l.intensity>0))continue;let top=l,on=true;for(let p=l;p;p=p.parent){if(!p.visible){on=false;break;}top=p;}if(!on||top!==scene)continue;
     if(l.isHemisphereLight){sky.add(cA.copy(l.color).multiplyScalar(l.intensity));ground.add(cA.copy(l.groundColor).multiplyScalar(l.intensity));continue;}
     if(l.isAmbientLight){cA.copy(l.color).multiplyScalar(l.intensity);sky.add(cA);ground.add(cA);continue;}
     const far=l.isPointLight||l.isSpotLight?reach(l,at):1,e=lum(l.color)*l.intensity*far;if(!(e>.001))continue;let rest=l;
     if(l.isDirectionalLight){if(e>sunE){rest=sun;sun=l;sunE=e;}}else if(e>lampE){rest=lamp;lamp=l;lampE=e;lampK=far;}
     // Nur die stärkste Sonne und die stärkste Lampe bleiben gerichtet, der Rest zählt als Streulicht.
     if(rest){cA.copy(rest.color).multiplyScalar(rest.intensity*.3*(rest.isDirectionalLight?1:reach(rest,at)));sky.add(cA);ground.add(cA);}
    }
   }
   let glow=1;const down=exact?0:share;
   if(!exact){
    // Auch in tiefer Nacht soll man sie noch als Maske erkennen.
    const e=.5*(lum(sky)+lum(ground))+.4*sunE+.5*lampE,miss=Math.max(0,.13-e);sky.add(cA.setRGB(.95,1,1.06).multiplyScalar(miss*1.25));ground.add(cA.multiplyScalar(.45));
    glow=clamp(Math.max(e,.13)/.62,.2,1.15);glow+=(1-glow)*down;sky.lerp(ROOM.sky,down);ground.lerp(ROOM.ground,down);
   }
   rigSun.intensity=sun?sun.intensity*(1-down):0;if(sun){rigSun.color.copy(sun.color);sun.getWorldPosition(lp);sun.target.getWorldPosition(lq);rigSun.target.position.copy(at);rigSun.position.copy(at).add(lp.sub(lq));}
   lampP.copy(at);lampP.y+=ROOM.up;lampP.addScaledVector(direction,ROOM.ahead);lampC.copy(ROOM.lamp);let k=exact?0:ROOM.k*down;rigLamp.distance=10;rigLamp.decay=1.4;
   if(lamp){
    if(exact){lamp.getWorldPosition(lampP);lampC.copy(lamp.color);k=lamp.intensity;rigLamp.distance=lamp.distance;rigLamp.decay=lamp.decay;}
    // Reichweite ist schon eingerechnet: die Lampe steht in ihrer Richtung, höchstens zwei Meter weit weg.
    else{lamp.getWorldPosition(lp).sub(at);const d=lp.length()||1;lp.multiplyScalar(Math.min(1,2/d)).add(at);const own=lamp.intensity*lampK*1.4*(1-down);lampP.lerpVectors(lp,lampP,own+k>0?k/(own+k):1);lampC.copy(lamp.color).lerp(ROOM.lamp,down);k+=own;}
   }
   rigLamp.position.copy(lampP);rigLamp.color.copy(lampC);rigLamp.intensity=k;if(innerMat)innerMat.emissiveIntensity=.5*glow;
  }
  const tmpP3=new THREE.Vector3();
  const EYE_X=.0445,EYE_BACK=.045,PUPIL=.0028;
  // Stationen des Aufsetzens in Kamerakoordinaten: [Zeit, x, y, z, Neigung]. Kinn zuerst, dann über die Stirn gezogen, sitzt mit einem kleinen Nachgeben.
  const KEYS=[[0,0,-.62,-.34,1.0],[.30,0,-.205,-.27,.67],[.56,0,-.098,-.105,.60],[.78,0,-.012,.020,.14],[.90,0,.004,.0455,-.025],[1,0,0,.039,0]];
  const poseP=new THREE.Vector3(),poseQ=new THREE.Quaternion(),tmpP=new THREE.Vector3(),tmpQ=new THREE.Quaternion(),tmpE=new THREE.Euler(),homeP=new THREE.Vector3(),homeQ=new THREE.Quaternion(),inv=new THREE.Matrix4();
  function key(t,i){let k=0;while(k<KEYS.length-2&&t>KEYS[k+1][0])k++;const p0=KEYS[Math.max(0,k-1)],p1=KEYS[k],p2=KEYS[k+1],p3=KEYS[Math.min(KEYS.length-1,k+2)],s=p2[0]-p1[0],x=clamp((t-p1[0])/s),m1=(p2[i]-p0[i])/(p2[0]-p0[0]||1)*s,m2=(p3[i]-p1[i])/(p3[0]-p1[0]||1)*s,x2=x*x,x3=x2*x;return(2*x3-3*x2+1)*p1[i]+(x3-2*x2+x)*m1+(-2*x3+3*x2)*p2[i]+(x3-x2)*m2;}
  function build(spaces){
   const tex={};spaces.mask.traverse(o=>{if(o.name==='Gummihaube innen')tex.maskInner=o.material.map;if(o.name==='Gummihaube außen')tex.maskAtlas=o.material.map;});
   model=window.NovaMaskModel.create(THREE,tex);model.name='GP-5 am Gesicht';model.scale.setScalar(spaces.mask.scale.x);panes=[];
   model.traverse(o=>{o.frustumCulled=false;if(o.name==='Glas')panes.push(o);if(o.name==='Gummihaube innen')innerMat=o.material;});rig.add(model);
   panes.sort((a,b)=>a.parent.position.x-b.parent.position.x);home={p:spaces.mask.position.clone(),q:spaces.mask.quaternion.clone(),parent:spaces.mask.parent};
  }
  const breath={phase:0,on:false,moist:.12,inhale:0,yaw:0,pitch:0,x:0,y:0,vx:0,vy:0};
  function breathe(dt,s){
   // Gleicher Takt wie der Atemton in mask-audio.js: 1,6 s ein, Pause, 2 s aus, Pause.
   if(s.maskOn&&!breath.on&&(s.wear||0)<.5)breath.phase=2.6;breath.on=!!s.maskOn;breath.phase=(breath.phase+dt)%4.6;
   const body=s.maskOn?sm(.8,1,s.wear||0)*(s.body??1):0,p=breath.phase,i=p<1.6?Math.sin(Math.PI*p/1.6):0,e=p>2&&p<4?Math.sin(Math.PI*(p-2)/2):0;
   breath.inhale=i*body;breath.moist=clamp(breath.moist+dt*(e*body*.62*(1-breath.moist)-i*body*.42*breath.moist-(s.maskOn?.012:.25)*breath.moist));
   // Die Haube hängt träge am Kopf: beim schnellen Drehen rutscht sie ein wenig nach und schwingt zurück.
   const cy=eye.rotation.y,cp=eye.rotation.x;let dy=cy-breath.yaw;dy-=Math.round(dy/(2*Math.PI))*2*Math.PI;const dp=cp-breath.pitch;breath.yaw=cy;breath.pitch=cp;
   if(dt>0&&Math.abs(dy)<.5){const n=Math.max(1,Math.ceil(dt/.012)),st=dt/n;for(let k=0;k<n;k++){breath.vx+=((dy/dt)*.55-95*breath.x-13*breath.vx)*st;breath.vy+=((-dp/dt)*.45-95*breath.y-13*breath.vy)*st;breath.x+=breath.vx*st;breath.y+=breath.vy*st;}breath.x=clamp(breath.x,-.03,.03);breath.y=clamp(breath.y,-.03,.03);}
  }
  function pose(s,indoorTable){
   const t=s.wear;poseP.set(key(t,1),key(t,2),key(t,3));tmpE.set(-key(t,4),0,0);poseQ.setFromEuler(tmpE);tmpQ.setFromAxisAngle(eye.up,Math.PI);poseQ.multiply(tmpQ);
   if(indoorTable){
    // Vom Tisch: Lage im Raum in Kamerakoordinaten umrechnen und in die Bahn einlaufen lassen.
    home.parent.updateWorldMatrix(true,false);inv.copy(eye.matrixWorld).invert();homeP.copy(home.p).applyMatrix4(home.parent.matrixWorld).applyMatrix4(inv);homeQ.copy(eye.quaternion).invert().multiply(home.q);
    const k=sm(0,.30,t),lift=Math.sin(Math.PI*Math.min(1,t/.30))*.10;poseP.set(0,-.205,-.27);if(t<.30){poseP.lerpVectors(homeP,poseP,k);poseP.y+=lift*(1-k);}else poseP.set(key(t,1),key(t,2),key(t,3));
    if(t<.30){tmpE.set(-.67,0,0);tmpQ.setFromEuler(tmpE).multiply(tmpP2.setFromAxisAngle(eye.up,Math.PI));poseQ.copy(homeQ).slerp(tmpQ,sm(.03,.27,t));}
   }
   const settle=sm(.85,1,t),r=-s.dir*s.pull*.035*settle;tmpQ.setFromAxisAngle(tmpP.set(0,0,1),r);poseQ.premultiply(tmpQ);
   poseP.z+=.0016*breath.inhale*settle;poseP.y-=.0008*breath.inhale*settle;
  }
  const tmpP2=new THREE.Quaternion(),paneP=new THREE.Vector3();
  let step=0,settled=0,seen=null;
  function drawMask(renderer,scene,s,table,exact){
   if(!model)return false;
   // Sitzt die Maske, bewegt sie sich nur noch mit dem Atem: linkes Auge, rechtes Auge, zwei Unschärfen auf vier Bilder verteilt.
   if(s.wear<.9999||scene!==seen)settled=0;else settled++;seen=scene;const calm=settled>8;step=calm?(step+1)&3:0;
   pose(s,table);const t=s.wear,split=sm(.42,.86,t);
   model.position.copy(poseP).applyMatrix4(eye.matrixWorld);model.quaternion.copy(eye.quaternion).multiply(poseQ);
   const cut=model.userData.cut,top=model.userData.cutTop;cut.value=-.2+.150*sm(.04,.34,t);top.value=.2-.112*sm(.12,.34,t);
   for(const p of panes)p.material.opacity=.32*(1-sm(.2,.6,t))+.02;
   const alpha=renderer.getClearAlpha(),halfW=M0.width/2,part=s.wear>.55?.5:1,vw=Math.round(halfW*part),vh=Math.round(M0.height*part);renderer.getClearColor(clearColor);
   // Wo das Spiel weitwinklig schaut (Xen, Taevatee beim Laufen), sitzt die Maske trotzdem so nah wie überall sonst.
   mcam.fov=Math.min(eye.fov,67);mcam.aspect=eye.aspect;mcam.near=.003;mcam.far=6;mcam.updateProjectionMatrix();mcam.quaternion.copy(eye.quaternion);
   if(!calm||step<2)try{
    lightMask(scene,model.position,sm(.40,.94,t),exact);renderer.setClearColor(0,0);
    for(const e of calm?[step?1:-1]:[-1,1]){
     mcam.position.set(e*EYE_X*split,0,0).applyMatrix4(eye.matrixWorld);mcam.updateMatrixWorld(true);
     const x=e<0?0:halfW;M0.viewport.set(x,0,vw,vh);M0.scissor.set(x,0,vw,vh);M0.scissorTest=true;
     renderer.setRenderTarget(M0);renderer.render(rig,mcam);
     const pane=panes[e<0?0:1];pane.getWorldPosition(paneP);const dist=Math.max(.012,-tmpP.copy(paneP).applyMatrix4(mcam.matrixWorldInverse).z);paneP.project(mcam);
     (e<0?lensL:lensR).value.set(paneP.x*.5+.5,paneP.y*.5+.5,.0222*model.scale.x/dist/(2*Math.tan(mcam.fov*Math.PI/360)));
    }
   }finally{renderer.setClearColor(clearColor,alpha);}
   // Zerstreuungskreis: Pupille durch Abstand. Beim Aufheben schaut man die Maske an, dann stellt sich das Auge wieder auf den Raum ein.
   const dist=Math.max(.02,-(poseP.z-.084*1)),focus=1-sm(.30,.62,t),ang=PUPIL/dist*(1-focus),r=optics.schaerfe*.5*ang/(2*Math.tan(mcam.fov*Math.PI/360));
   mu.part.value=vw/halfW;if(!calm||step===2){mu.tSrc.value=M0.texture;const least=1.1/M1.height,q=Math.max(r,least);mu.radius.value.set(.5*q/asp.value,q);mu.turn.value=0;pass(renderer,blurPass,M1);}
   mu.part.value=1;if(!calm||step===3){mu.tSrc.value=M1.texture;mu.radius.value.multiplyScalar(.32);mu.turn.value=1.3;pass(renderer,blurPass,M2);}
   eu.defocus.value=optics.schaerfe*sm(.06,.24,t)*(1-sm(.40,.66,t))*.55;
   return true;
  }
  // ---- Bild -----------------------------------------------------------------------------------------------------------
  function resize(renderer){
   renderer.getDrawingBufferSize(size);if(size.x===w&&size.y===h)return;
   w=size.x;h=size.y;settled=0;if(!composing)hold=0;
   // Regelt die Station im Lauf die Auflösung nach, geht das letzte Bild mit; sonst zuckt das Nachbild.
   if(composing){const last=1-current,big=plain(),target=renderer.getRenderTarget();big.setSize(w,h);copy(renderer,comp[last],big);renderer.setRenderTarget(target);comp[last].dispose();comp[last]=big;comp[current].setSize(w,h);
    // Auch eine laufende Überblendung wird mitgenommen, sie bräche sonst mitten im Bild ab.
    if(hold>0){const carry=t=>{const b=plain(true);b.setSize(w,h);copy(renderer,t,b);t.dispose();return b;};N=carry(N);if(inner)halle=carry(halle);renderer.setRenderTarget(target);}}else{fresh=2;comp.forEach(c=>c.setSize(w,h));}
   A.setSize(w,h);attachDepth(w,h);B.setSize(w,h);C.setSize(w,h);F.setSize(w,h);N.setSize(w,h);halle.setSize(w,h);hu.size.value.set(w,h);
   const qw=Math.max(8,w>>2),qh=Math.max(8,h>>2);Q.setSize(qw,qh);H.setSize(qw,qh);K.setSize(qw,qh);S.setSize(Math.max(8,qw>>2),Math.max(8,qh>>2));const mw=Math.max(8,w>>1),mh=Math.max(8,h>>1),bw=Math.max(8,Math.round(w/3)),bh=Math.max(8,Math.round(h/3));M0.setSize(mw*2,mh);M1.setSize(bw*2,bh);M2.setSize(bw*2,bh);
   px.value.set(1/w,1/h);gu.size.value.set(qw,qh);asp.value=w/h;
  }
  function render(renderer,world,base,s,spaces,dt=0,o={}){
   if(!checked){checked=true;if(!renderer.capabilities.isWebGL2){depthType=THREE.UnsignedShortType;attachDepth(8,8);floatType=renderer.extensions.has('OES_texture_half_float')?THREE.HalfFloatType:THREE.UnsignedByteType;for(const t of [...comp,N,F,Q,H,K,S,M0,M1,M2])t.dispose();targets();}}
   if(++tick%40===1){host.prepare(world);host.prepare(spaces.replacement);}
   if(!model&&spaces.mask)build(spaces);
   const calm=s.calm||0,mem=spaces.memory||null,inMem=!!(mem&&s.memWorld),bau=spaces.bau||null,inBau=!inMem&&!!(bau&&s.bauWorld),tur=spaces.tur||null,inTur=!!(tur&&s.turWorld),pic=o.indoor?spaces.picture:null;
   U.uMaskPull.value=s.pull*.55*(1-calm);U.uMaskSplit.value=s.flat*.3;U.uMaskStretch.value=s.stretch||0;U.uMaskCurl.value=o.indoor?0:s.curl||0;U.uMaskFlow.value=s.flow||0;U.uMaskFoldK.value=o.fold||1;U.uMaskTime.value=s.time;U.uMaskOrigin.value.copy(base.position);
   base.getWorldDirection(direction);direction.y=0;direction.normalize();right.crossVectors(direction,base.up).normalize();U.uMaskRight.value.copy(right);U.uMaskForward.value.copy(direction);
   {const c=Math.cos(s.driftYaw||0),n=Math.sin(s.driftYaw||0),Fd=U.uMaskFoldF.value,R=U.uMaskFoldR.value;Fd.set(direction.x*c+direction.z*n,0,direction.z*c-direction.x*n);R.crossVectors(Fd,base.up).normalize();}
   if(!s.active||(s.amount<.0005&&s.seal<.001&&s.wear<.001)){composing=false;hold=place=0;late=tunneled=inner=false;breath.moist=.12;U.uMaskPull.value=U.uMaskSplit.value=U.uMaskStretch.value=U.uMaskCurl.value=U.uMaskFlow.value=0;const previous=renderer.getRenderTarget();try{renderer.setRenderTarget(o.output||previous);o.begin?.();renderer.render(world,base);}finally{o.end?.();renderer.setRenderTarget(previous);}return;}
   resize(renderer);
   let scene=world,depthScale=o.indoor?1:o.depth||4;
   if(inMem){eye.copy(mem.update(s,base,w/h,false));scene=mem.scene;depthScale=6;}
   else if(inBau){eye.copy(bau.update({...s,calmBlock:true},base,w/h));scene=bau.scene;depthScale=6;}
   else if(inTur){eye.copy(tur.update(s,base,w/h));scene=tur.scene;depthScale=6;}
   else{
    // (in engen Räumen schwenkt der Blick im Freien weniger weit, sonst stünde nur noch die Wand vor einem)
    eye.copy(base);eye.rotation.set(Math.min(1.45,base.rotation.x+(o.indoor?0:s.tilt||0)),base.rotation.y+s.driftYaw+(s.sweep||0)*sm(.4,1,o.fold||1),s.roll,'YXZ');eye.position.addScaledVector(right,s.driftSide);
    if(o.indoor&&s.object>0){
     const e=s.object<.5?4*s.object**3:1-Math.pow(-2*s.object+2,3)/2;headQ.copy(eye.quaternion);
     lampEye.position.copy(LAMP);lampEye.up.set(0,1,0);lampEye.lookAt(base.position.x,1.05,base.position.z);
     eye.position.lerp(lampEye.position,e);eye.quaternion.copy(headQ).slerp(lampEye.quaternion,e);
    }
    if(pic&&s.fly>0){const f=s.fly,e=f*f*(3-2*f);pictureTarget(pic,eye,w/h);eye.position.lerp(flyPos,e);eye.quaternion.slerp(flyQ,e);}
    if(o.indoor&&(s.bauWall||0)>0){const e=s.bauWall,side=s.dir<0?-1:1;wallEye.position.set(side*3.455,1.56,-.6);wallEye.rotation.set(0,-side*Math.PI/2,0,'YXZ');eye.position.lerp(wallEye.position,e);eye.quaternion.slerp(wallEye.quaternion,e);}
   }
   eye.updateMatrixWorld(true);breathe(dt,s);
   let align=s.tunnelAlign||0;
   if(align>.001&&mem&&mem.aim){const mc=inMem?eye:mem.update(s,base,w/h,false);aimP.copy(mem.aim).applyMatrix4(mc.matrixWorldInverse);if(aimP.z<-mc.near){aimP.applyMatrix4(mc.projectionMatrix);u.tunnelAim.value.set(clamp(aimP.x*.5+.5,.15,.85),clamp(aimP.y*.5+.5,.15,.85));}else align=0;}else align=0;
   const pictureOn=!inMem&&pic&&(s.portal>.001||s.droste>.001)&&pictureQuad(pic,eye);
   otherEye.copy(base);otherEye.aspect=base.aspect;otherEye.near=.04;otherEye.far=140;otherEye.fov=base.fov*(1-.22*s.object+.15*s.wheel);otherEye.position.set(.14*Math.sin(s.time*.21),1.60+.06*Math.sin(s.time*.16),1.7-(s.time%5.4)*.11*s.replace);otherEye.rotation.set(-.055,-.10*Math.sin(s.time*.13),-.05*s.split,'YXZ');
   targetEye.position.set(.70,.86,-.96);targetEye.up.set(0,1,0);targetEye.lookAt(.5*s.wheel,1.55+3.65*s.wheel,1.7+10.3*s.wheel);targetEye.rotateZ(.42-.27*s.wheel);
   otherEye.position.lerp(targetEye.position,s.object);otherEye.quaternion.slerp(targetEye.quaternion,s.object);otherEye.updateProjectionMatrix();otherEye.updateMatrixWorld(true);spaces.updatePresence(otherEye,s);
   const previous=renderer.getRenderTarget(),out=comp[current],prev=comp[1-current],tableMask=spaces.mask,tableVisible=tableMask.visible;
   // Die Maske ist zu sehen, solange sie nicht sitzt; sitzt sie, verschwindet ihr Rand mit s.rimFade aus der Wahrnehmung.
   const rim=Math.max((s.rimFade??1)*(1-s.drum),1-sm(.8,.97,s.wear)),showMask=optics.maske>0&&s.wear>.0005&&rim>.003;
   // Die Durchgänge laufen immer mit den Grundeinstellungen des Spiels, sonst müsste ein Ort mit eigenen (Taevatee, die Augenräume)
   // sie alle noch einmal übersetzen. Nur die Welt selbst wird gezeichnet, wie sie ohne Maske auf ihr Ziel käme.
   const tone=renderer.toneMapping,coding=renderer.outputEncoding,neutral=()=>{renderer.toneMapping=THREE.NoToneMapping;renderer.outputEncoding=THREE.sRGBEncoding;};let depth=A.depthTexture;
   try{
    neutral();
    if(showMask)tableMask.visible=false;
    // Ortswechsel in den Wohnblock und zurück (auch beim Abnehmen): das letzte Bild festhalten. Sprünge im Laborfeld schneiden hart.
    const here=inMem?2:inTur?4:inBau?bau.paned?3:1:0,block=here===1||here===3||here===4||place===1||place===3||place===4;
    if(Math.abs((s.wornT||0)-worn_)>.5||!composing)hold=0;else if(here!==place&&!(place===3&&here===1)&&(block||s.returning)){
     // Rechner: das fertige Bild samt Trommel bleibt liegen, aber ohne den Tunnel, der darüber weiterläuft.
     byPane=here===3&&place===1;late=byPane||here===4||place===4;copy(renderer,late?(tunneled?F:prev):A,N);hold=held=byPane?PANE_SECONDS:late?(here===4?ENTER_SECONDS:LEAVE_SECONDS):HOLD_SECONDS;
     // Zurück durch das Augenglas: auch in den Linsen des Tunnels bleibt die Halle liegen und löst sich ins Zimmer auf.
     inner=place===4&&tunneled;if(inner)copy(renderer,A,halle);if(byPane)hu.delays.value=bau.delays;}
    place=here;worn_=s.wornT||0;
    if(inTur){tur.prepare(renderer);renderer.shadowMap.needsUpdate=true;}
    if(scene===world){
     const linear=!!o.linear,to=linear?linearTarget():A;if(!linear)A.texture.encoding=previous?previous.texture.encoding:coding;
     renderer.toneMapping=tone;renderer.outputEncoding=coding;renderer.setRenderTarget(to);
     try{o.begin?.();renderer.render(scene,eye);}finally{o.end?.();A.texture.encoding=THREE.sRGBEncoding;neutral();}
     if(linear){nu.tSrc.value=L.texture;pass(renderer,encodePass,A);depth=L.depthTexture;}
    }else{renderer.setRenderTarget(A);if(inBau&&bau.paned)bau.renderPanes(renderer,A,w,h);else renderer.render(scene,eye);}
    if(hold>0)hold=Math.max(0,hold-dt);else inner=false;if(!late)overlay(renderer,A);else if(inner)overlay(renderer,A,halle);
    const memSide=!inMem&&mem&&((s.memMix||0)>.001||(s.memFront??99)<17||(s.behindMem||0)>.001);
    if(pictureOn&&mem&&s.portal>.001){renderer.setRenderTarget(C);renderer.render(mem.scene,mem.update(s,base,w/h,true));}
    else if(memSide){renderer.setRenderTarget(C);renderer.render(mem.scene,mem.update(s,base,w/h,false));}
    if(!composing){composing=true;for(const c of comp){renderer.setRenderTarget(c);renderer.clear();}}
    if(s.gapB>.001||s.seam>0||s.drum>0){U.uMaskPull.value=U.uMaskSplit.value=U.uMaskCurl.value=0;renderer.setRenderTarget(B);renderer.render(spaces.replacement,otherEye);U.uMaskCurl.value=o.indoor?0:s.curl||0;}
    const fovH=2*Math.atan(Math.tan(eye.fov*Math.PI/360)*eye.aspect),v=dt>0?clamp((s.drumOff-lastOff)/dt,-2,2):0;lastOff=s.drumOff;
    const val={nearZ:eye.near,farZ:eye.far,depthScale,dir:s.dir,pull:s.pull,flatAmt:s.flat,mis:s.mis,gapB:s.gapB,seam:s.seam,drum:s.drum,offset:s.drumOff,scatter:s.scatter,otherShare:s.otherShare,grain:s.grain,feedback:s.feedback>0?Math.pow(s.feedback,Math.max(.4,(dt||.0167)*60)):0,tanH:Math.tan(fovH/2),fovH,tearVis:s.tearVis,tunnel:s.tunnel,tunnelBreak:s.tunnelBreak,contour:s.contour*(1-calm)*optics.spektrum*(inMem?.45:1),tunnelAlign:align,
     smear:Math.min(.12,Math.abs(v)*15/50),film:optics.film,paper:optics.papier,ribs:optics.rippen,portal:pictureOn?s.portal:0,droste:pictureOn&&fresh===0?s.droste:0,hinge:s.hinge||0,hingePh:s.hingePh||0,memFront:memSide?s.memFront:99,memMix:memSide?s.memMix:0,behindMem:memSide?s.behindMem||0:0,dofK:inTur?tur.lens.k*optics.schaerfe:0,dofZ:inTur?tur.lens.focus:1};
    for(const n of names)u[n].value=val[n];if(fresh>0){fresh--;u.feedback.value=0;}
    clk.value=s.time;u.tDepth.value=depth;u.tPrev.value=prev.texture;
    const stage=s.tunnel>.001?F:out;pass(renderer,scenePass,stage);if(late)overlay(renderer,stage);tunneled=stage===F&&!((s.fractal||0)>.001);if(stage===F){u.tSrc.value=F.texture;pass(renderer,tunnelPass,out);}
    let shown=out;
    if((s.fractal||0)>.001){fu.tSrc.value=out.texture;fu.amount.value=s.fractal;fu.spread.value=s.fractalSpread||0;fu.film.value=optics.film;pass(renderer,fracPass,F);shown=F;}
    // Streulicht: verkleinern, nur das Helle behalten, in Stufen verteilen.
    const worn=sm(.84,1,s.wear),on=Math.max(sm(.5,1,s.wear),sm(0,.3,s.level));
    du.tSrc.value=shown.texture;pass(renderer,downPass,Q);bu.tSrc.value=Q.texture;pass(renderer,brightPass,H);su.tQ.value=Q.texture;pass(renderer,softPass,S);
    const fog=optics.beschlag*worn*optics.maske*(1-sm(.62,.95,s.level)*.75)*(inMem||inBau||inTur?0:1)*sm(0,.4,rim+.35*(1-s.drum));
    gu.tBright.value=H.texture;gu.tMask.value=M2.texture;gu.fog.value=fog;gu.moist.value=breath.moist;gu.inhale.value=breath.inhale;gu.slip.value.set(breath.x*worn,breath.y*worn);gu.corona.value=optics.blendung*fog*(.18+.85*breath.moist);gu.scratch.value=optics.blendung*worn*.55*(1-.6*s.drum);pass(renderer,glarePass,K);
    eu.defocus.value=0;const masked=showMask&&drawMask(renderer,scene,s,!!(o.indoor&&o.table!==false),!!(o.indoor&&scene===world));
    eu.tComp.value=shown.texture;eu.tQ.value=Q.texture;eu.tSoft.value=S.texture;eu.tGlare.value=K.texture;eu.tMask.value=M2.texture;
    eu.frame.value=(frame=(frame+1)%977);eu.sharpen.value=(o.sharpen||0)*Math.min(1,(s.wear||0)*1.4);eu.fringe.value=optics.spektrum*(inMem?.5:1)*(s.filmPost||0)*(1-.8*(s.fractal||0));eu.dirX.value=s.dir;
    eu.glare.value=optics.blendung*on*.62;eu.fog.value=fog;eu.moist.value=breath.moist;eu.maskOn.value=masked?1:0;eu.rimFade.value=rim;eu.worn.value=worn;eu.shade.value=sm(.40,.94,s.wear);eu.noise.value=optics.rauschen*on;eu.glass.value=worn;eu.slip.value.set(breath.x*worn,breath.y*worn);
    eu.outLinear.value=o.linear?1:0;pass(renderer,finalPass,o.output||previous);
    current=1-current;
   }finally{tableMask.visible=tableVisible;quadMesh.material=scenePass;U.uMaskPull.value=s.pull*.55*(1-calm);U.uMaskSplit.value=s.flat*.3;renderer.toneMapping=tone;renderer.outputEncoding=coding;renderer.setRenderTarget(previous);}
  }
  // Alle Durchgänge übersetzen, jeder für das Ziel, in das er zeichnet. Gibt die Träger der Materialien zurück.
  let carriers=null;
  function compile(renderer,spaces){
   // Maske am Gesicht: eigenes Zielformat, also eigene Programme; ihre Lampen sind immer dieselben drei.
   if(!model&&spaces&&spaces.mask)build(spaces);
   if(model){const before=renderer.getRenderTarget();renderer.setRenderTarget(M0);renderer.compile(rig,mcam);renderer.setRenderTarget(before);}
   if(!carriers){carriers=[new THREE.Scene(),new THREE.Scene(),new THREE.Scene()];for(const i of [0,2])carriers[i].add(new THREE.Mesh(quadMesh.geometry,holdPass));carriers[2].add(new THREE.Mesh(quadMesh.geometry,encodePass));carriers[0].add(new THREE.Mesh(quadMesh.geometry,finalPass));for(const m of [scenePass,tunnelPass,fracPass,downPass,brightPass,glarePass,softPass,blurPass,finalPass])carriers[m===finalPass?1:0].add(new THREE.Mesh(quadMesh.geometry,m));}
   const previous=renderer.getRenderTarget();renderer.setRenderTarget(comp[0]);renderer.compile(carriers[0],quadCam);renderer.setRenderTarget(null);renderer.compile(carriers[1],quadCam);renderer.setRenderTarget(A);renderer.compile(carriers[2],quadCam);renderer.setRenderTarget(previous);return model?[...carriers,model]:carriers;
  }
  // v131: ein Ding, das erst später in einer Welt auftaucht (die Maschine), für genau diese Welt übersetzen: ihre Lichter, ihr
  // Nebel, ihre Schnittebenen, ihr Ziel. Aufzurufen in NovaRenderWarmup.prelink, damit der Treiber es nebenher erledigt.
  const none=new THREE.Scene();
  function compileIn(renderer,world,object,camera,o={}){
   const only=Object.create(world),before=renderer.getRenderTarget(),planes=renderer.clippingPlanes;only.traverse=f=>object.traverse(f);
   try{
    if(!o.linear)A.texture.encoding=before?before.texture.encoding:renderer.outputEncoding;renderer.setRenderTarget(o.linear?linearTarget():A);o.begin?.();
    world.onBeforeRender?.(renderer,world,camera,A);if(renderer.clippingPlanes.length){const p=renderer.clippingPlanes;renderer.render(none,camera);renderer.clippingPlanes=p;}
    renderer.compile(only,camera);world.onAfterRender?.(renderer,world,camera);
   }finally{o.end?.();A.texture.encoding=THREE.sRGBEncoding;renderer.setRenderTarget(before);renderer.clippingPlanes=planes;}
  }
  return{compile,compileIn,passes:{szene:scenePass,tunnel:tunnelPass,blasen:fracPass,klein:downPass,hell:brightPass,streulicht:glarePass,weich:softPass,maskenschaerfe:blurPass,auge:finalPass,uebergang:holdPass,kodierung:encodePass},prepare:host.prepare,hook:host.hook,unhook:host.unhook,hookShader:host.hookShader,warpUniforms:U,uniforms:u,material:scenePass,optics,breath,render,
   reset(){host.reset();composing=false;hold=place=0;late=tunneled=inner=false;fresh=2;breath.x=breath.y=breath.vx=breath.vy=0;},
   get carriers(){return carriers||[];},get model(){return model;},
   dispose(){L?.dispose();for(const t of [A,B,C,F,N,halle,Q,H,K,S,M0,M1,M2,...comp])t.dispose();for(const m of [holdPass,encodePass,scenePass,tunnelPass,fracPass,downPass,brightPass,glarePass,softPass,blurPass,finalPass])m.dispose();tFilm.value.dispose();quadMesh.geometry.dispose();}};
 }
 return{create,OPTICS,filmTable};
})();
