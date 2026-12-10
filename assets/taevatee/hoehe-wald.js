/* Unreal Nova 2000 · Taevatee. The coastal forest the fall ends in.
   Trees follow the recipe of the game's own conifers: photo bark trunk, layers of five boughs cut from the pine bough photo.
   Close to the landing point they stand as full models, further out as three plane stand-ins rendered from the same models,
   thinning toward 2.2 km where the canopy texture of the ground takes over. */
(() => {
'use strict';
const CELL=4.6,NEAR=120,FULL=300,REACH=2200,PAD=.56;
function hash2(i,j,s){let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263)^Math.imul(s|0,2246822519);h=Math.imul(h^h>>>13,1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

// Unit tree, 1 high. Returns trunk and bough geometry.
function unitTree(THREE,spruce,seed){
 const R=rng(seed),tp=[],tn=[],tu=[],bp=[],bn=[],bu=[],bc=[],lean=(R()-.5)*.04;
 const rad=y=>y<=.76?.023+(.008-.023)*y/.76:.008-.007*(y-.76)/.24,cx=y=>y<=.76?lean*y/.76:lean*(1+.5*(y-.76)/.24);
 const ys=[0,.12,.3,.52,.76,.9,1],S=7;
 for(let i=0;i<ys.length-1;i++)for(let k=0;k<S;k++){
  const a0=k/S*6.2832,a1=(k+1)/S*6.2832,y0=ys[i],y1=ys[i+1],r0=rad(y0),r1=rad(y1);
  const P=(a,y,r)=>[cx(y)+Math.cos(a)*r,y,Math.sin(a)*r],q=[P(a0,y0,r0),P(a1,y0,r0),P(a1,y1,r1),P(a0,y1,r1)],n=[[Math.cos(a0),0,Math.sin(a0)],[Math.cos(a1),0,Math.sin(a1)]];
  for(const[c,ni,u,v]of[[0,0,k/S,y0],[2,1,(k+1)/S,y1],[1,1,(k+1)/S,y0],[0,0,k/S,y0],[3,0,k/S,y1],[2,1,(k+1)/S,y1]]){tp.push(...q[c]);tn.push(...n[ni]);tu.push(u*2,v*9);}
 }
 const stem=[.02,.73],low=spruce?.13:.55,layers=spruce?8:5,q=new THREE.Quaternion(),e=new THREE.Euler(),v3=new THREE.Vector3();
 for(let l=0;l<layers;l++){
  const f=l/(layers-1),level=low+(.94-low)*f,radius=spruce?.27*(1-f*.86):.29*(1-f*.55),rotation=R()*6.28;
  for(let k=0;k<5;k++){
   const y=level+(R()-.5)*.04,a=rotation+k*6.283/5,h=radius*(spruce?.85:1.15),w=radius*1.63,baseY=Math.min(.97,y+.035+h*.23),root=[cx(baseY),baseY,0],tilt=-.2-R()*.45;
   q.setFromEuler(e.set(tilt,a-Math.PI/2,0,'YXZ'));
   const pt=(u,v)=>{v3.set((u-stem[0])*w,(v-stem[1])*h,(Math.sin(v*Math.PI)-Math.sin(stem[1]*Math.PI))*w*.09).applyQuaternion(q);return[v3.x+root[0],v3.y+root[1],v3.z+root[2]];};
   const shade=(.62+.42*f)*(.86+.28*R());
   for(let s=0;s<3;s++){
    const v0=s/3,v1=(s+1)/3,A=pt(0,v0),B=pt(1,v0),C=pt(1,v1),D=pt(0,v1);
    let nx=(B[1]-A[1])*(D[2]-A[2])-(B[2]-A[2])*(D[1]-A[1]),ny=(B[2]-A[2])*(D[0]-A[0])-(B[0]-A[0])*(D[2]-A[2]),nz=(B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0]);
    const len=Math.hypot(nx,ny,nz)||1,sg=ny<0?-1:1;nx=nx/len*sg;ny=ny/len*sg+.7;nz=nz/len*sg;const l2=Math.hypot(nx,ny,nz);nx/=l2;ny/=l2;nz/=l2;
    for(const[p,u,v]of[[A,0,v0],[B,1,v0],[C,1,v1],[A,0,v0],[C,1,v1],[D,0,v1]]){bp.push(...p);bn.push(nx,ny,nz);bu.push(u,v);bc.push(shade,shade,shade);}
   }
  }
 }
 const geo=(p,n,u,c)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));if(c)g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeBoundingSphere();return g;};
 return{trunk:geo(tp,tn,tu),boughs:geo(bp,bn,bu,bc),crown:spruce?.5:.74};
}
// Photo cut-outs get a one pixel alpha ramp and alpha to coverage, as the game does for its plants.
function smoothCut(material){
 material.alphaToCoverage=true;
 material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','#ifdef ALPHATEST\n\tfloat novaCover=(diffuseColor.a-ALPHATEST)/max(fwidth(diffuseColor.a),1e-4)+.5;\n\tif(novaCover<=0.)discard;\n\tdiffuseColor.a=clamp(novaCover,0.,1.);\n#endif');};
 material.customProgramCacheKey=()=>'hoehe-smooth-cut';return material;
}

function create({THREE,renderer,scene,textures,landAt,satAt}){
 const bark=textures.bark,bough=textures.bough;
 bark.wrapS=bark.wrapT=THREE.RepeatWrapping;bark.encoding=THREE.sRGBEncoding;bark.needsUpdate=true;
 bough.encoding=THREE.sRGBEncoding;bough.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());bough.needsUpdate=true;
 const TINT=[0x9db086,0x93a685],species=[unitTree(THREE,false,11),unitTree(THREE,true,23)];
 const group=new THREE.Group();group.name='Rannamets';group.visible=false;scene.add(group);

 // ---- stand-ins: side and top view of each model, rendered once into one atlas ----
 const atlas=new THREE.WebGLRenderTarget(1024,512,{format:THREE.RGBAFormat,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,depthBuffer:true});
 atlas.texture.encoding=THREE.sRGBEncoding;atlas.scissorTest=true;
 {
  const prevColor=new THREE.Color();renderer.getClearColor(prevColor);const prevAlpha=renderer.getClearAlpha(),prevTarget=renderer.getRenderTarget();
  const side=new THREE.OrthographicCamera(-PAD,PAD,1.06,-.06,.1,10);side.position.set(0,0,4);side.lookAt(0,0,0);
  const top=new THREE.OrthographicCamera(-PAD,PAD,PAD,-PAD,.1,10);top.position.set(0,4,0);top.up.set(0,0,-1);top.lookAt(0,0,0);
  renderer.setClearColor(0x39452f,0);
  species.forEach((sp,i)=>{
   const s=new THREE.Scene();
   s.add(new THREE.Mesh(sp.trunk,new THREE.MeshBasicMaterial({map:bark,color:0xb0a69c,toneMapped:false,side:THREE.DoubleSide})));
   s.add(new THREE.Mesh(sp.boughs,new THREE.MeshBasicMaterial({map:bough,color:TINT[i],vertexColors:true,alphaTest:.42,side:THREE.DoubleSide,toneMapped:false})));
   for(const[cam,x,y,w,h]of[[side,i*256,0,256,512],[top,512,i*256,256,256]]){atlas.viewport.set(x,y,w,h);atlas.scissor.set(x,y,w,h);renderer.setRenderTarget(atlas);renderer.clear();renderer.render(s,cam);}
  });
  renderer.setRenderTarget(prevTarget);renderer.setClearColor(prevColor,prevAlpha);
 }
 function standIn(i){
  const p=[],n=[],u=[],quad=(a,b,c,d,ua,ub,uc,ud)=>{for(const[q,t]of[[a,ua],[b,ub],[c,uc],[a,ua],[c,uc],[d,ud]]){p.push(...q);n.push(0,1,0);u.push(...t);}};
  const u0=i*.25,u1=u0+.25,v0=0,v1=1,P=PAD;
  quad([-P,-.06,0],[P,-.06,0],[P,1.06,0],[-P,1.06,0],[u0,v0],[u1,v0],[u1,v1],[u0,v1]);
  quad([0,-.06,P],[0,-.06,-P],[0,1.06,-P],[0,1.06,P],[u0,v0],[u1,v0],[u1,v1],[u0,v1]);
  const y=species[i].crown,tv0=i*.5,tv1=tv0+.5;
  quad([-P,y,P],[P,y,P],[P,y,-P],[-P,y,-P],[.5,tv0],[.75,tv0],[.75,tv1],[.5,tv1]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));return g;
 }
 const FAR_MAX=58000,NEAR_MAX=2600,far=[],trunks=[],boughs=[];
 const farMaterial=smoothCut(new THREE.MeshLambertMaterial({map:atlas.texture,alphaTest:.34,side:THREE.DoubleSide}));
 const barkMaterial=new THREE.MeshLambertMaterial({map:bark,color:0xc4bab0,side:THREE.DoubleSide});
 species.forEach((sp,i)=>{
  const f=new THREE.InstancedMesh(standIn(i),farMaterial,FAR_MAX);f.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(FAR_MAX*3),3);
  const t=new THREE.InstancedMesh(sp.trunk,barkMaterial,NEAR_MAX),b=new THREE.InstancedMesh(sp.boughs,smoothCut(new THREE.MeshLambertMaterial({map:bough,color:TINT[i],vertexColors:true,alphaTest:.42,side:THREE.DoubleSide})),NEAR_MAX);
  for(const m of[f,t,b]){m.frustumCulled=false;m.count=0;group.add(m);}
  far.push(f);trunks.push(t);boughs.push(b);
 });

 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),P=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0),C=new THREE.Color();
 let built=null;
 function build(cx,cz,withModels=true){
  const n=Math.ceil(REACH/CELL),ci=Math.round(cx/CELL),cj=Math.round(cz/CELL),nf=[0,0],nn=[0,0];
  for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
   const d2=(i*i+j*j)*CELL*CELL;if(d2>REACH*REACH)continue;
   const gi=ci+i,gj=cj+j,d=Math.sqrt(d2),keep=(d<FULL?1:(FULL/d)*(FULL/d))*(d<REACH*.8?1:(REACH-d)/(REACH*.2));
   if(hash2(gi,gj,1)>keep)continue;
   const x=(gi+(hash2(gi,gj,2)-.5)*.9)*CELL,z=(gj+(hash2(gi,gj,3)-.5)*.9)*CELL,k=landAt(x,z),dens=k.kind==='forest'?.92:k.kind==='bog'?.1:k.kind==='field'?.02:0;
   if(hash2(gi,gj,4)>dens)continue;
   const sp=hash2(gi,gj,5)<(k.kind==='bog'?.95:.62)?0:1,u=hash2(gi,gj,6),h=k.kind==='bog'?4+u*4:sp?12+u*11:16+u*9,wide=d<FULL?1:Math.min(2.6,Math.pow(d/FULL,.75));
   Q.setFromAxisAngle(UP,hash2(gi,gj,7)*6.2832);
   if(withModels&&Math.hypot(x-cx,z-cz)<NEAR){
    if(nn[sp]>=NEAR_MAX)continue;M.compose(P.set(x,0,z),Q,S.set(h,h,h));trunks[sp].setMatrixAt(nn[sp],M);boughs[sp].setMatrixAt(nn[sp],M);nn[sp]++;
   }else{
    if(nf[sp]>=FAR_MAX)continue;M.compose(P.set(x,0,z),Q,S.set(h*wide,h*(1+.15*(wide-1)),h*wide));far[sp].setMatrixAt(nf[sp],M);
    const c=satAt(x,z),lum=c?Math.pow(Math.max(.3,Math.min(2.2,(c[0]*.3+c[1]*.59+c[2]*.11)/43)),.7):1,v=2.9*lum*(.9+.2*hash2(gi,gj,8));
    far[sp].setColorAt(nf[sp],C.setRGB(v*.92,v,v*.74));nf[sp]++;
   }
  }
  for(let s=0;s<2;s++){far[s].count=nf[s];far[s].instanceMatrix.needsUpdate=true;far[s].instanceColor.needsUpdate=true;for(const m of[trunks[s],boughs[s]]){m.count=nn[s];m.instanceMatrix.needsUpdate=true;}}
  group.visible=true;built={x:cx,z:cz,near:nn[0]+nn[1],far:nf[0]+nf[1]};return built;
 }
 function grow(k){group.scale.y=Math.max(.05,Math.min(1,k));}
 function hide(){group.visible=false;built=null;}
 return{build,grow,hide,group,atlas,get built(){return built;},NEAR,REACH};
}
window.NovaHoeheWald={create};
})();
