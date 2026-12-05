// Game of Life on the GPU for the big tube: Paul Rendell's Turing machine (tm-pattern.js) runs
// generation by generation in two render targets (v119 in the game: 2 × 2 cells per texel, one in
// each of R, G, B, A, a quarter of the fragments per generation; same rule, same results). From the cell texture a
// view of the machine is drawn into the tube's picture: close up as single phosphor dots, from
// further away as the density of the cells. The picture goes through a phosphor buffer that keeps
// an afterglow, then a small blurred copy for the glow of the glass. turing.js draws the tube.
//
// NovaTuringLife.create(THREE, renderer, NOVA_TM) returns
//   load(gen)            sets the machine to generation gen (nearest stored phase, then computed)
//   step(n)              computes n generations
//   view(cx, cy, w)      centre and width of the view in cells
//   render(dt, hud)      view, afterglow and glow for this frame (hud: canvas texture or null)
//   phosphor, glow       textures for the screen shader
//   gen, read(x,y,w,h)   current generation; cells of a rectangle (for the checks)
(() => {
'use strict';
function decodeRLE(text,W,H,out,xor){
 let x=0,y=0,n=0;
 for(let i=0;i<text.length;i++){
  const c=text.charCodeAt(i);
  if(c>=48&&c<=57){n=n*10+c-48;continue;}
  const k=n||1;n=0;
  if(c===98){x+=k;}                                   // b
  else if(c===111){const row=y*W;for(let j=0;j<k;j++){const p=row+x+j;out[p]=xor?out[p]^1:1;}x+=k;}   // o
  else if(c===36){y+=k;x=0;}                          // $
  else if(c===33)break;                               // !
 }
 return out;
}
const QUAD_VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
function create(THREE,renderer,data){
 const W=(data.w+5)&~1,H=(data.h+5)&~1,OX=2,OY=2,TW=W/2,TH=H/2; // two dead cells round the pattern; even, for the 2 × 2 texels
 const rtOpts={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,format:THREE.RGBAFormat,type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false,generateMipmaps:false,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping};
 let src=new THREE.WebGLRenderTarget(TW,TH,rtOpts),dst=new THREE.WebGLRenderTarget(TW,TH,rtOpts);
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),scene=new THREE.Scene(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;scene.add(quad);
 const pass=(mat,target)=>{quad.material=mat;renderer.setRenderTarget(target);renderer.render(scene,cam);};
 // One generation: B3/S23. Each texel holds the 2 × 2 cells r (0,0), g (1,0), b (0,1), a (1,1); the
 // 3 × 3 texels round it give the 4 × 4 cells the four new cells need.
 const stepMat=new THREE.ShaderMaterial({uniforms:{s:{value:null},px:{value:new THREE.Vector2(1/TW,1/TH)}},vertexShader:QUAD_VS,depthTest:false,depthWrite:false,
  fragmentShader:`precision highp float;uniform sampler2D s;uniform vec2 px;
vec4 t(vec2 o){return texture2D(s,(gl_FragCoord.xy+o)*px);}
void main(){
 vec4 c=t(vec2(0.)),l=t(vec2(-1.,0.)),r=t(vec2(1.,0.)),d=t(vec2(0.,-1.)),u=t(vec2(0.,1.)),dl=t(vec2(-1.,-1.)),dr=t(vec2(1.,-1.)),ul=t(vec2(-1.,1.)),ur=t(vec2(1.,1.));
 // rows of the 4 × 4 window, x = -1 .. 2 in the components
 vec4 R0=vec4(dl.a,d.b,d.a,dr.b),R1=vec4(l.g,c.r,c.g,r.r),R2=vec4(l.a,c.b,c.a,r.b),R3=vec4(ul.g,u.r,u.g,ur.r);
 vec4 h0=vec4(R0.x+R0.y+R0.z,R1.x+R1.y+R1.z,R2.x+R2.y+R2.z,R3.x+R3.y+R3.z),h1=vec4(R0.y+R0.z+R0.w,R1.y+R1.z+R1.w,R2.y+R2.z+R2.w,R3.y+R3.z+R3.w);
 vec4 me=vec4(R1.y,R1.z,R2.y,R2.z);
 vec4 n=vec4(h0.x+h0.y+h0.z,h1.x+h1.y+h1.z,h0.y+h0.z+h0.w,h1.y+h1.z+h1.w)-me;
 vec4 born=step(2.5,n)*step(n,vec4(3.5)),stay=me*step(1.5,n)*step(n,vec4(2.5));
 gl_FragColor=min(born+stay,vec4(1.));}`});
 const copyMat=new THREE.ShaderMaterial({uniforms:{s:{value:null}},vertexShader:QUAD_VS,depthTest:false,depthWrite:false,
  fragmentShader:'precision highp float;uniform sampler2D s;varying vec2 vUv;void main(){gl_FragColor=texture2D(s,vUv);}'});

 // ---------- Stored phases ----------
 const CYCLE=data.cycle,PH=data.phases,STEP=CYCLE/PH,bases=[],cells=new Uint8Array(data.w*data.h),rgba=new Uint8Array(TW*TH*4);
 const dataTex=new THREE.DataTexture(rgba,TW,TH,THREE.RGBAFormat,THREE.UnsignedByteType);dataTex.minFilter=dataTex.magFilter=THREE.NearestFilter;dataTex.generateMipmaps=false;dataTex.flipY=false;
 const L={gen:0,pending:0,W,H};
 function upload(gen){
  const k=Math.min(data.diffs.length-1,Math.floor(gen/CYCLE)),p=Math.min(PH-1,Math.floor((gen-k*CYCLE)/STEP));
  if(!bases[p])bases[p]=decodeRLE(data.bases[p],data.w,data.h,new Uint8Array(data.w*data.h),false);
  cells.set(bases[p]);decodeRLE(data.diffs[k][p],data.w,data.h,cells,true);
  rgba.fill(0);
  for(let y=0;y<data.h;y++){const r=y*data.w,Y=y+OY,o=(Y>>1)*TW*4+(Y&1)*2;for(let x=0;x<data.w;x++)if(cells[r+x]){const X=x+OX;rgba[o+(X>>1)*4+(X&1)]=255;}}
  dataTex.needsUpdate=true;copyMat.uniforms.s.value=dataTex;pass(copyMat,src);renderer.setRenderTarget(null);
  return k*CYCLE+p*STEP;
 }
 // load(gen): the stored phase at or before gen; the rest is computed over the next frames
 // (L.pending), so a start somewhere in the middle of a run costs no long pause.
 L.load=gen=>{const at=upload(Math.max(0,gen));L.gen=at;L.pending=Math.max(0,gen-at);};
 L.step=n=>{
  for(let i=0;i<n;i++){stepMat.uniforms.s.value=src.texture;pass(stepMat,dst);const t=src;src=dst;dst=t;}
  L.gen+=n;renderer.setRenderTarget(null);
 };
 L.catchUp=max=>{const n=Math.min(L.pending,max);if(n>0){L.step(n);L.pending-=n;}return L.pending;};
 L.read=(x,y,w,h)=>{const X0=x+OX,Y0=y+OY,tx=X0>>1,ty=Y0>>1,tw=((X0+w-1)>>1)-tx+1,th=((Y0+h-1)>>1)-ty+1,b=new Uint8Array(tw*th*4);renderer.readRenderTargetPixels(src,tx,ty,tw,th,b);
  const o=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const X=X0+i,Y=Y0+j;o[j*w+i]=b[(((Y>>1)-ty)*tw+(X>>1)-tx)*4+(X&1)+2*(Y&1)]>127?1:0;}return o;};

 // ---------- The picture: view of the machine, afterglow, glow ----------
 const PW=1024,PHh=768,soft={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false,generateMipmaps:false};
 const viewRT=new THREE.WebGLRenderTarget(PW,PHh,soft);
 let phA=new THREE.WebGLRenderTarget(PW,PHh,soft),phB=new THREE.WebGLRenderTarget(PW,PHh,soft);
 const g1=new THREE.WebGLRenderTarget(256,192,soft),g2=new THREE.WebGLRenderTarget(256,192,soft);
 const blank=new THREE.DataTexture(new Uint8Array(4),1,1,THREE.RGBAFormat);blank.needsUpdate=true;
 const viewMat=new THREE.ShaderMaterial({vertexShader:QUAD_VS,depthTest:false,depthWrite:false,
  uniforms:{s:{value:null},grid:{value:new THREE.Vector2(W,H)},tgrid:{value:new THREE.Vector2(TW,TH)},off:{value:new THREE.Vector2(OX,OY)},center:{value:new THREE.Vector2(data.w/2,data.h/2)},span:{value:new THREE.Vector2(400,300)},
   hud:{value:blank},hudOn:{value:0},power:{value:1}},
  fragmentShader:`precision highp float;varying vec2 vUv;uniform sampler2D s,hud;uniform vec2 grid,tgrid,off,center,span;uniform float hudOn,power;
float cell(vec2 c){vec2 i=floor(c)+off;if(i.x<0.||i.y<0.||i.x>=grid.x||i.y>=grid.y)return 0.;vec2 t=floor(i*.5),f=i-2.*t,g=1.-f;return dot(texture2D(s,(t+.5)/tgrid),vec4(g.x*g.y,f.x*g.y,g.x*f.y,f.x*f.y));}
void main(){
 vec2 cp=center+vec2(vUv.x-.5,.5-vUv.y)*span;              // cell coordinates, row 0 at the top
 float cpp=span.x/${PW.toFixed(1)};                           // cells per picture pixel
 float v;
 if(cpp<1.){
  v=cell(cp);
  // Close up every cell is a round phosphor dot with dark gaps.
  vec2 f=fract(cp)-.5;float ppc=1./cpp;
  float dot=1.-smoothstep(.30,.48,length(f)*1.05);
  v*=mix(1.,dot,smoothstep(3.,7.,ppc));
 }else{
  // From further away: how densely the cells under the pixel are alive.
  float a=0.;for(int j=0;j<4;j++)for(int i=0;i<4;i++)a+=cell(cp+(vec2(float(i),float(j))+.5)/4.*cpp-.5*cpp);
  v=min(1.,a/16.*(1.6+.5*min(cpp,4.)));
 }
 vec4 h=texture2D(hud,vUv);v=mix(v,h.r,h.a*hudOn);
 gl_FragColor=vec4(v*power,0.,0.,1.);
}`});
 // Afterglow: the new picture where it is brighter, otherwise the old one fading.
 const phosMat=new THREE.ShaderMaterial({vertexShader:QUAD_VS,depthTest:false,depthWrite:false,uniforms:{now:{value:null},prev:{value:null},keep:{value:.8}},
  fragmentShader:'precision highp float;varying vec2 vUv;uniform sampler2D now,prev;uniform float keep;void main(){float a=texture2D(now,vUv).r,b=texture2D(prev,vUv).r*keep;gl_FragColor=vec4(max(a,b-.004),a,0.,1.);}'});
 const blurMat=new THREE.ShaderMaterial({vertexShader:QUAD_VS,depthTest:false,depthWrite:false,uniforms:{s:{value:null},dir:{value:new THREE.Vector2()}},
  fragmentShader:`precision highp float;varying vec2 vUv;uniform sampler2D s;uniform vec2 dir;
void main(){float w[5];w[0]=.227;w[1]=.195;w[2]=.122;w[3]=.054;w[4]=.016;float a=texture2D(s,vUv).r*w[0];
 for(int i=1;i<5;i++){a+=texture2D(s,vUv+dir*float(i)).r*w[i];a+=texture2D(s,vUv-dir*float(i)).r*w[i];}gl_FragColor=vec4(a,0.,0.,1.);}`});
 L.view=(cx,cy,w)=>{viewMat.uniforms.center.value.set(cx,cy);viewMat.uniforms.span.value.set(w,w*PHh/PW);};
 L.power=v=>{viewMat.uniforms.power.value=v;};
 L.render=(dt,hud,hudOn=1,tau=.11)=>{
  viewMat.uniforms.s.value=src.texture;viewMat.uniforms.hud.value=hud||blank;viewMat.uniforms.hudOn.value=hud?hudOn:0;pass(viewMat,viewRT);
  phosMat.uniforms.now.value=viewRT.texture;phosMat.uniforms.prev.value=phA.texture;phosMat.uniforms.keep.value=Math.exp(-dt/tau);pass(phosMat,phB);
  const t=phA;phA=phB;phB=t;
  blurMat.uniforms.s.value=phA.texture;blurMat.uniforms.dir.value.set(2/PW,0);pass(blurMat,g1);
  blurMat.uniforms.s.value=g1.texture;blurMat.uniforms.dir.value.set(0,2/192);pass(blurMat,g2);
  renderer.setRenderTarget(null);
  L.phosphor=phA.texture;L.glow=g2.texture;
 };
 L.phosphor=phA.texture;L.glow=g2.texture;L.size={w:data.w,h:data.h};
 return L;
}
window.NovaTuringLife={create,decodeRLE};
})();
