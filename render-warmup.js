// Prepare first-visit GPU resources while the loading menu still owns the screen.
// v120: three.js r128 links one program at a time: right after linking it asks the driver for the
// program's uniforms, which waits for that link to finish (~0.9 s per program on the Intel/D3D11
// laptop, ~340 programs). Here every compile pass runs first with that question answered by a
// placeholder, so the driver gets all links at once and works on them in parallel
// (KHR_parallel_shader_compile). Once all report done, the real uniforms are read and the material
// lists rebuilt exactly as three would have; the normal jobs then find every program ready.
function novaPrelink(renderer,passes,roots,next,progress=()=>{}){
  const gl=renderer.getContext(),ext=gl.getExtension?.('KHR_parallel_shader_compile'),list=renderer.info?.programs,props=renderer.properties;
  if(!ext||!passes.length||!Array.isArray(list)||!props||!renderer.compile||!renderer.debug){next(0);return;}
  const pending=new Set(),keys=['linkProgram','getProgramParameter'],own=keys.map(k=>Object.getOwnPropertyDescriptor(gl,k));
  const link=gl.linkProgram,param=gl.getProgramParameter,checks=renderer.debug.checkShaderErrors;
  let fresh=[],Uniforms=null;
  gl.linkProgram=function(p){pending.add(p);return link.call(gl,p);};
  gl.getProgramParameter=function(p,n){return n===gl.ACTIVE_UNIFORMS&&pending.has(p)?0:param.call(gl,p,n);};
  renderer.debug.checkShaderErrors=false;const kick=performance.now();
  try{for(const pass of passes)pass();}
  catch(error){console.warn('Parallel shader preparation',error);}
  finally{
   try{
    fresh=list.filter(p=>p.program&&pending.has(p.program));
    // Swap the placeholder uniform table of each new program for one read on first use.
    for(const p of fresh){const empty=p.getUniforms();Uniforms=empty.constructor;let real;p.getUniforms=()=>real||(real=new Uniforms(gl,p.program));}
   }finally{
    keys.forEach((k,i)=>{if(own[i])Object.defineProperty(gl,k,own[i]);else delete gl[k];});
    renderer.debug.checkShaderErrors=checks;
   }
  }
  const total=fresh.length,start=performance.now();novaPrelink.last={programs:total,kick:Math.round(start-kick)};
  let left=fresh;
  function poll(){
   try{
    left=left.filter(p=>p.program&&!gl.getProgramParameter(p.program,ext.COMPLETION_STATUS_KHR));
    progress(total-left.length,total);
    if(left.length&&performance.now()-start<300000){setTimeout(poll,40);return;}
   }catch(error){console.warn('Parallel shader preparation',error);left=[];}
   try{finish();}catch(error){console.warn('Parallel shader preparation',error);}
   novaPrelink.last.link=Math.round(performance.now()-start);novaPrelink.last.unfinished=left.length;
   next(total);
  }
  function finish(){
   if(Uniforms?.seqWithValue)for(const root of roots)root.traverse(o=>{
    for(const m of [].concat(o.material||[])){
     const s=props.get(m),p=s.currentProgram;
     if(p?.program&&pending.has(p.program)&&s.uniforms)s.uniformsList=Uniforms.seqWithValue(p.getUniforms().seq,s.uniforms);
    }
   });
   for(const p of fresh)if(p.program&&gl.getProgramParameter(p.program,gl.LINK_STATUS)===false&&checks)
    console.error('THREE.WebGLProgram: shader error (parallel link)',p.name,gl.getProgramInfoLog(p.program));
  }
  setTimeout(poll,0);
}
window.NovaRenderWarmup={create(THREE,renderer){
 const jobs=[],compiles=[],textures=new Set(),target=new THREE.WebGLRenderTarget(4,4);
 target.texture.encoding=renderer.outputEncoding;
 function offscreen(draw){
  const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate;
  try{renderer.setRenderTarget(target);draw();}
  finally{renderer.setRenderTarget(previous);renderer.shadowMap.needsUpdate=shadow;}
 }
 function texture(t){
  if(!t?.isTexture||t.isCubeTexture||t.isDepthTexture||!t.image||textures.has(t))return;
  textures.add(t);jobs.push(()=>renderer.initTexture?.(t));
 }
 function material(m){
  if(!m)return;
  for(const v of Object.values(m))if(v?.isTexture)texture(v);
  for(const u of Object.values(m.uniforms||{}))for(const v of [].concat(u.value||[]))texture(v);
 }
 // compile:false skips renderer.compile(). It builds its programs for the clipping state of
 // whatever was rendered last, so a scene that sets its own (the night house) would get a
 // second, unused set of programs from it; the full render below compiles the right ones.
 function visit(scene,camera,roots=[scene],{compile=true}={}){
  for(const root of roots)root.traverse(o=>{for(const m of [].concat(o.material||[]))material(m);});
  // compile() includes culled meshes, but does not upload their textures/geometry.
  if(compile){compiles.push([scene,camera]);jobs.push(()=>offscreen(()=>renderer.compile?.(scene,camera)));}
  jobs.push(()=>offscreen(()=>{
   const saved=[];
   try{
    for(const root of roots)root.traverse(o=>{
     saved.push([o,o.visible,o.frustumCulled]);
     if(!o.isLight)o.visible=true;
     if(o.isMesh||o.isPoints||o.isLine)o.frustumCulled=false;
    });
    renderer.render(scene,camera);
   }finally{for(const [o,visible,culled]of saved){o.visible=visible;o.frustumCulled=culled;}}
  }));
 }
 function draw(fn){jobs.push(()=>offscreen(fn));}
 // v120: an extra pass for the parallel link, for a world whose own state (lights, fog, a global
 // clipping plane set in onBeforeRender) is only there while it is drawn: fn sets that state, calls
 // compile(scene,camera,planes) and restores it. With planes, an empty scene is drawn first so three's
 // clipping state is the one the real frame will have (compile() alone keeps the last frame's).
 const empty=new THREE.Scene(),links=[];
 function compileAs(scene,camera,planes){
  offscreen(()=>{
   if(!planes){renderer.compile(scene,camera);return;}
   const keep=renderer.clippingPlanes;
   try{renderer.clippingPlanes=planes;renderer.render(empty,camera);renderer.compile(scene,camera);}
   finally{renderer.clippingPlanes=keep;renderer.render(empty,camera);}
  });
 }
 function link(fn,roots){links.push([()=>fn(compileAs),roots]);}
 function run(done,progress=()=>{},failed=console.error){
  let index=0,before=0;const stats=window.NovaRenderWarmup.stats={start:performance.now(),prelink:null,jobs:[]};
  const count=()=>renderer.info?.programs?.length||0;
  function next(){
   try{
    if(index===jobs.length){stats.end=performance.now();target.dispose();done();return;}
    const t0=performance.now(),p0=count();
    jobs[index++]();progress(before+index,before+jobs.length);
    stats.jobs.push([Math.round(performance.now()-t0),count()-p0]);
    // Yield between uploads/scene passes so the menu can paint its progress.
    setTimeout(next,0);
   }catch(error){target.dispose();failed(error);}
  }
  setTimeout(()=>{
   const t0=performance.now();
   const passes=compiles.map(([scene,camera])=>()=>offscreen(()=>renderer.compile(scene,camera))).concat(links.map(l=>l[0]));
   try{novaPrelink(renderer,passes,compiles.map(c=>c[0]).concat(...links.map(l=>l[1])),n=>{before=n;stats.prelink=[Math.round(performance.now()-t0),n];setTimeout(next,0);},(k,n)=>progress(k,n+jobs.length));}
   catch(error){console.warn('Parallel shader preparation',error);setTimeout(next,0);}
  },0);
 }
 return{visit,draw,link,run};
},prelink:novaPrelink};
