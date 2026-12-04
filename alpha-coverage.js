// v117: smooth edges for alpha-cut foliage (the forest plants). Leaves are photo cut-outs drawn with
// alphaTest, and multisampling only smooths the edges of triangles, never the cut inside a texture,
// so the leaves stayed jagged. With alpha-to-coverage the leaf's alpha chooses how many of the four
// samples a pixel covers. The alpha is first sharpened to a one-pixel ramp around the old cut-off
// (alpha minus cut-off, divided by its screen-space change), so leaves keep their shape and size and
// only the edge pixel blends. Where nothing is multisampled the ramp only widens the leaf by half a
// pixel. Materials keep their alphaTest (other code reads it to tell foliage apart).
(() => {
'use strict';
const CHUNK='#ifdef ALPHATEST\n\tfloat novaCover=(diffuseColor.a-ALPHATEST)/max(fwidth(diffuseColor.a),1e-4)+.5;\n\tif(novaCover<=0.)discard;\n\tdiffuseColor.a=clamp(novaCover,0.,1.);\n#endif';
function apply(material){
 if(!material||material.userData.alphaCoverage||!(material.alphaTest>0))return material;
 material.userData.alphaCoverage=true;material.alphaToCoverage=true;
 const before=material.onBeforeCompile,prior=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  before?.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',CHUNK);
 };
 material.customProgramCacheKey=()=>prior+'|alpha-coverage-v117';material.needsUpdate=true;return material;
}
window.NovaAlphaCoverage={apply};
})();
