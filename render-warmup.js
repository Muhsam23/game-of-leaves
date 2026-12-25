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
// v121: the warm-up in stages. Until v120 every world (forest, factory backrooms, cellar, bunker with the
// algae hall, mask room, night flat: ~280 programs) was linked and uploaded before the menu let one play;
// the driver needs 0.3–10 s per program, so that was most of the wait. Now:
//  - stage('name') starts a new stage; visit/draw/link go to the stage that is open.
//  - run() hands ALL programs to three at once (cheap: text only), but gives the driver only those of the
//    first stage (the world one starts in). When they are linked and that stage's textures and geometry are
//    uploaded, done() is called: the menu is ready.
//  - The other stages follow in the background, in order: their programs go to the driver a few at a time
//    (two while one plays, so the game keeps its frame rate; more while the menu is up), which costs the
//    game's own thread nothing. Their uploads (blocking, 0.5–2 s per world) run only while one is not
//    playing, or when the stage is asked for.
//  - ensure(names) is the game's question "may I draw this world?": true when those stages are complete.
//    If not, they jump the queue and get the whole machine (the game shows its LADEN bar meanwhile).
// A program that is drawn before its turn (a material shared with a later stage) is linked on the spot,
// as three.js itself would have done. Without KHR_parallel_shader_compile everything runs before done(),
// as before.
window.NovaRenderWarmup={create(THREE,renderer){
 const gl=renderer.getContext?.(),ext=gl?.getExtension?.('KHR_parallel_shader_compile'),list=renderer.info?.programs,props=renderer.properties;
 // (?noparallel in the address: as in a browser without the extension, to try that path)
 const parallel=!!(ext&&Array.isArray(list)&&props&&renderer.compile&&renderer.debug)&&!(typeof location!=='undefined'&&/[?&]noparallel/.test(location.search));
 const stages=[],textures=new Set(),target=new THREE.WebGLRenderTarget(4,4);let open=null;
 target.texture.encoding=renderer.outputEncoding;
 // state: 0 recorded, 1 programs with the driver or waiting for it, 2 linked, 3 uniform tables read, 4 uploaded
 // lazy: without parallel linking this stage is not done before the menu but when it is asked for (ensure)
 function stage(name,{lazy=false}={}){open={name,lazy,index:stages.length,jobs:[],compiles:[],links:[],roots:[],fresh:[],queue:[],flying:[],tables:0,job:0,state:0,urgent:false,t0:0};stages.push(open);return api;}
 function offscreen(draw){
  const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate;
  try{renderer.setRenderTarget(target);draw();}
  finally{renderer.setRenderTarget(previous);renderer.shadowMap.needsUpdate=shadow;}
 }
 function texture(t){
  if(!t?.isTexture||t.isCubeTexture||t.isDepthTexture||!t.image||textures.has(t))return;
  textures.add(t);open.jobs.push({early:true,run:()=>renderer.initTexture?.(t)});
 }
 function material(m){
  if(!m)return;
  for(const v of Object.values(m))if(v?.isTexture)texture(v);
  for(const u of Object.values(m.uniforms||{}))for(const v of [].concat(u.value||[]))texture(v);
 }
 // compile:false skips renderer.compile(). It builds its programs for the clipping state of
 // whatever was rendered last, so a scene that sets its own (the night house) would get a
 // second, unused set of programs from it; the full render below compiles the right ones.
 // v121: around(fn,drawing) wraps the compile (drawing false) and the unseen frame (drawing true): the game
 // uses it to leave out the parts of a scene that belong to a later stage. show:false leaves what is
 // hidden under the roots hidden (only the culling by the view is lifted): what one could see gets uploaded.
 function visit(scene,camera,roots=[scene],{compile=true,around=null,show=true}={}){
  for(const root of roots)root.traverse(o=>{for(const m of [].concat(o.material||[]))material(m);});
  const build=()=>around?around(()=>renderer.compile?.(scene,camera),false):renderer.compile?.(scene,camera);
  // compile() includes culled meshes, but does not upload their textures/geometry.
  if(compile){open.compiles.push(build);open.roots.push(scene);open.jobs.push({run:()=>offscreen(build)});}
  open.jobs.push({run:()=>offscreen(()=>{
   const saved=[];
   try{
    for(const root of roots)root.traverse(o=>{
     saved.push([o,o.visible,o.frustumCulled]);
     if(show&&!o.isLight)o.visible=true;
     if(o.isMesh||o.isPoints||o.isLine)o.frustumCulled=false;
    });
    if(around)around(()=>renderer.render(scene,camera),true);else renderer.render(scene,camera);
   }finally{for(const [o,visible,culled]of saved){o.visible=visible;o.frustumCulled=culled;}}
  })});
 }
 function draw(fn){open.jobs.push({run:()=>offscreen(fn)});}
 // v120: an extra pass for the parallel link, for a world whose own state (lights, fog, a global
 // clipping plane set in onBeforeRender) is only there while it is drawn: fn sets that state, calls
 // compile(scene,camera,planes) and restores it. With planes, an empty scene is drawn first so three's
 // clipping state is the one the real frame will have (compile() alone keeps the last frame's).
 const empty=new THREE.Scene();
 function compileAs(scene,camera,planes){
  offscreen(()=>{
   if(!planes){renderer.compile(scene,camera);return;}
   const keep=renderer.clippingPlanes;
   try{renderer.clippingPlanes=planes;renderer.render(empty,camera);renderer.compile(scene,camera);}
   finally{renderer.clippingPlanes=keep;renderer.render(empty,camera);}
  });
 }
 function link(fn,roots){open.links.push(()=>fn(compileAs));open.roots.push(...roots);}

 // ---------- the programs ----------
 const realLink=gl?.linkProgram,owner=new Map(),waiting=new Set();let Uniforms=null,kicking=false,bulk=false;
 const hand=(s,p)=>{waiting.delete(p);s.flying.push({p,t:performance.now()});if(s.state>1&&s.state<4)s.state=1;realLink.call(gl,p);};
 // a program wanted before its turn: to the driver now (reading its uniforms then waits for it, as in three)
 function force(p){if(!waiting.has(p))return;const s=owner.get(p),i=s.queue.indexOf(p);if(i>=0)s.queue.splice(i,1);hand(s,p);}
 function lists(s,only=null){
  if(!Uniforms?.seqWithValue)return;
  // v131: the roots of every stage, not only of the one that brought the program in: cellar and bunker share their
  // concrete, and the bunker's walls stayed without their photographs when one went there before the cellar was linked.
  for(const root of new Set(stages.flatMap(x=>x.roots)))root.traverse(o=>{
   for(const m of [].concat(o.material||[])){
    const q=props.get(m),p=q.currentProgram;
    if(p?.program&&(only?p===only:owner.get(p.program)===s)&&p.novaReal&&q.uniforms)q.uniformsList=Uniforms.seqWithValue(p.getUniforms().seq,q.uniforms);
   }
  });
 }
 function wrap(s,p){
  // The placeholder uniform table three got during the hand-over is swapped for the real one on first use.
  const blank=p.getUniforms(),attributes=p.getAttributes;Uniforms=blank.constructor;let real=null;
  // (while later stages are handed over, a program that is still linking keeps answering with the placeholder:
  // asking the driver now would wait for it)
  p.getUniforms=()=>{if(!real){if(kicking)return blank;force(p.program);real=new Uniforms(gl,p.program);p.novaReal=true;if(s.state<3&&!bulk)lists(s,p);}return real;};
  p.getAttributes=()=>{force(p.program);return attributes.call(p);};
 }
 function kick(){
  const keys=['linkProgram','getProgramParameter'],own=keys.map(k=>Object.getOwnPropertyDescriptor(gl,k)),param=gl.getProgramParameter,checks=renderer.debug.checkShaderErrors,blank=new Set();
  let now=null;
  gl.linkProgram=function(p){blank.add(p);owner.set(p,now);if(now.index===0)hand(now,p);else{waiting.add(p);now.queue.push(p);}};
  gl.getProgramParameter=function(p,n){return n===gl.ACTIVE_UNIFORMS&&blank.has(p)?0:param.call(gl,p,n);};
  renderer.debug.checkShaderErrors=false;kicking=true;
  try{
   for(const s of stages){
    if(s.kicked&&!s.again)continue;
    now=s;if(!s.kicked)s.t0=performance.now();s.kicked=true;s.again=false;
    for(const pass of s.compiles.map(build=>()=>offscreen(build)).concat(s.links))
     try{pass();}catch(error){console.warn('Shader preparation',s.name,error);}
    if(s.state===0)s.state=1;
   }
  }finally{
   try{for(const p of list){const s=p.program&&owner.get(p.program);if(s&&blank.has(p.program)){s.fresh.push(p);wrap(s,p);}}}
   finally{
    keys.forEach((k,i)=>{if(own[i])Object.defineProperty(gl,k,own[i]);else delete gl[k];});
    renderer.debug.checkShaderErrors=checks;kicking=false;
   }
  }
 }
 // One step of a stage's background work; returns true when there was something to wait for or do.
 function advance(s,limit,work){
  if(s.state===0)s.state=1;
  if(s.state===1){
   while(s.queue.length&&s.flying.length<limit)hand(s,s.queue.shift());
   const t=performance.now();
   s.flying=s.flying.filter(f=>{try{return !gl.getProgramParameter(f.p,ext.COMPLETION_STATUS_KHR)&&t-f.t<300000;}catch(e){return false;}});
   if(!s.queue.length&&!s.flying.length){s.state=2;s.linked=Math.round(t-s.t0);}
  }
  if(s.state===2&&work){
   // the real uniform tables: a few GL questions per program (each waits for the frame the card is drawing,
   // so not while one plays)
   // (bulk: the materials' lists are rebuilt once for the whole stage below, not after every single program)
   bulk=true;try{for(let n=24;n>0&&s.tables<s.fresh.length;n--)try{s.fresh[s.tables++].getUniforms();}catch(error){console.warn('Shader preparation',s.name,error);}}finally{bulk=false;}
   if(s.tables>=s.fresh.length){
    lists(s);s.state=3;
    for(const p of s.fresh)if(p.program&&gl.getProgramParameter(p.program,gl.LINK_STATUS)===false)console.error('THREE.WebGLProgram: shader error (parallel link)',p.name,gl.getProgramInfoLog(p.program));
   }
  }
  // uploads: textures need no program, so (when work is allowed) they run while the driver still links
  if(work&&s.state<4){
   const j=s.jobs[s.job];
   if(j&&(s.state===3||j.early)){s.job++;const t0=performance.now(),n0=list.length;j.run();stats.jobs.push([Math.round(performance.now()-t0),list.length-n0,s.name]);}
   else if(!j&&s.state===3){s.state=4;s.done=Math.round(performance.now()-stats.start);}
  }
  return s.state<4;
 }
 const total=s=>s.fresh.length+s.jobs.length,made=s=>s.fresh.length-s.queue.length-s.flying.length+s.job;
 let stats=null,idle=()=>true,failed=console.error,timer=0,playLimit=2;const spare=[];
 function background(){
  timer=0;
  if(stages.every(x=>x.state===4)){stats.end=performance.now();target.dispose();return;}
  // asked for: first. Else in order; while one plays only the linking goes on, which costs the game's own
  // thread nothing (uniform tables and uploads wait for a pause, or for ensure()).
  const free=idle(),s=stages.find(x=>x.state<4&&x.urgent)||(parallel?stages.find(x=>x.state<(free?4:2)):null);
  if(!s){timer=setTimeout(background,400);return;}
  const work=s.urgent||free;
  try{advance(s,s.urgent?1e9:work?6:playLimit,work);}
  catch(error){console.warn('Shader preparation',s.name,error);if((s.errors=(s.errors||0)+1)>12)s.state=4;}
  timer=setTimeout(background,s.urgent?0:work?(s.state===1&&!(s.jobs[s.job]?.early)?60:4):120);
 }
 function run(done,progress=()=>{},fail=console.error,options={}){
  failed=fail;if(options.idle)idle=options.idle;if(Number.isFinite(options.playLimit))playLimit=options.playLimit;
  stats=window.NovaRenderWarmup.stats={start:performance.now(),prelink:null,jobs:[],stages};
  const first=stages[0];
  setTimeout(()=>{
   // options.during: work of the game's that only the later stages need (building their worlds, recording
   // their stages). It runs here, one piece per turn, while the driver links the first stage; a piece that
   // returns false is asked again. What it records is handed to three at once (not yet to the driver).
   // options.spare: work that needs no place in the order and need not be finished before done(): it gets the
   // turns in which there is only the driver to wait for; what is left of it when the first stage is complete
   // is the game's to finish (a piece returning false is asked again, true means it is through).
   const tasks=[...(options.during||[])],count=tasks.length;spare.push(...(options.spare||[]));
   const take=()=>{
    try{
     if(parallel)kick();
     // without the extension: every stage in order before the menu, each job linking what it needs (as before);
     // a lazy stage keeps its jobs until it is asked for
     else for(const s of stages){if(s.state<3)s.state=3;if(s!==first&&s.state===3&&!s.lazy){first.jobs.push(...s.jobs);s.jobs=[];s.state=4;}}
    }catch(error){console.warn('Shader preparation',error);}
   };
   if(!parallel)while(tasks.length)if(tasks[0]()!==false)tasks.shift();
   take();stats.kick=Math.round(performance.now()-stats.start);
   (function wait(){
    try{
     if(tasks.length){if(tasks[0]()!==false)tasks.shift();take();}
     else if(spare.length&&first.state===1&&!(first.jobs[first.job]?.early)&&spare[0]()!==false)spare.shift();
     const more=advance(first,1e9,true);
     if(more||tasks.length){progress(made(first)+count-tasks.length,total(first)+count);setTimeout(wait,!tasks.length&&!spare.length&&first.state===1&&!(first.jobs[first.job]?.early)?40:0);return;}
     stats.prelink=[first.linked||0,first.fresh.length];stats.ready=performance.now();spare.length=0;
     done();background();
    }catch(error){target.dispose();failed(error);}
   })();
  },0);
 }
 // v121: early() gives the first stage's programs to the driver at once, long before run(): the game calls
 // it the moment the forest stands, while pictures still load and the other worlds are still being built.
 // run() then goes through the same scene again; only what has changed or been added since is new work.
 function early(){if(!parallel||!stages[0]||stages[0].kicked)return false;try{kick();stages[0].again=true;return true;}catch(error){console.warn('Shader preparation',error);return false;}}
 // true when the named stages are complete; if not, they are worked on first and with everything
 function ensure(names,progress){
  let all=0,have=0,ok=true;
  for(const s of stages)if(names.includes(s.name)){all+=total(s);have+=made(s);if(s.state<4){ok=false;if(!s.urgent){s.urgent=true;if(timer){clearTimeout(timer);timer=setTimeout(background,0);}}}}
  progress?.(all?have/all:1);return ok;
 }
 const ready=names=>stages.every(s=>s.state===4||!names.includes(s.name));
 // linked: the programs are there (the world can be drawn); its uploads may still be to come
 const linked=names=>stages.every(s=>s.state>=3||!names.includes(s.name));
 const api={stage,visit,draw,link,run,early,ensure,ready,linked,
  // how much of everything (programs linked, uploads done) is through, 0..1
  // (without parallel linking nothing goes on in the background: a lazy stage waits until it is asked for)
  get progress(){let a=0,b=0;for(const s of stages){if(!parallel&&s.lazy&&!s.urgent)continue;a+=s.state===4?total(s):made(s);b+=total(s);}return b?a/b:1;},get state(){return stages.map(s=>({name:s.name,state:s.state,programs:s.fresh.length,waiting:s.queue.length,linking:s.flying.length,jobs:s.jobs.length,job:s.job,linked:s.linked,done:s.done,urgent:s.urgent}));}};
 stage('main');return api;
},prelink:novaPrelink};
