// v126: whatever the game loads over the network is asked for again when the request fails.
//
// The web version (GitHub Pages) fetches about 670 pictures while the world loads, all over one
// connection. One hiccup on that connection (the network changes, the browser renews its certificate
// data, a proxy or virus scanner resets it) fails every request that is under way at that moment,
// several hundred at once. Until v125 only the textures made by texture() in game.js were tried again;
// the pictures of Päikeselinn, the sky, the barks, Ina, Karin and the face tree were not, so the menu
// said "EINIGE TEXTUREN FEHLEN", and the pictures of Keller, bunker and Algenraum, the models of the
// machine hall and sounds stayed away silently. A browser that still had the files in its cache never
// saw this, a first visit on a slower line did.
//
// Pictures: TextureLoader and CubeTextureLoader fetch through ImageLoader, so this one place covers
// them all. The loading manager's item stays open across the attempts: the loading screen waits, and a
// picture only counts as missing (manager.onError) once every attempt has failed.
// Data (models, sounds, the Xen level): NovaLoadRetry.fetch, same waits.
(()=>{
'use strict';
const THREE=window.THREE;
if(!THREE||!THREE.ImageLoader||window.NovaLoadRetry)return;
// Waits before the 1st … 6th new attempt, about 36 s in all: a dropped connection needs a moment to
// come back. A file that is really missing costs this long once before the menu reports it.
const WAITS=[600,1500,3000,6000,10000,15000];
// A picture embedded in the offline file (data:) fails for good if it fails; two tries, then report.
const EMBEDDED_TRIES=2;
const stats={retried:0,recovered:0,lost:0};
const embeddedUrl=u=>typeof u==='string'&&/^(data|blob):/.test(u);
const marked=(url,n)=>url+(url.includes('?')?'&':'?')+'retry='+n+'-'+Date.now();
// While the browser reports no network at all an attempt is wasted: wait for it, 30 s at most.
function whenOnline(run){
 if(typeof navigator==='undefined'||navigator.onLine!==false){run();return;}
 let done=false;
 const go=()=>{if(done)return;done=true;window.removeEventListener('online',go);clearTimeout(timer);run();};
 const timer=setTimeout(go,30000);window.addEventListener('online',go);
}
const later=(n,run)=>setTimeout(()=>whenOnline(run),WAITS[n-1]+Math.random()*300);

THREE.ImageLoader.prototype.load=function(url,onLoad,onProgress,onError){
 if(this.path!==undefined)url=this.path+url;
 url=this.manager.resolveURL(url);
 const manager=this.manager,cached=THREE.Cache.get(url);
 if(cached!==undefined){manager.itemStart(url);setTimeout(()=>{if(onLoad)onLoad(cached);manager.itemEnd(url);},0);return cached;}
 // The same <img> is used for every attempt, so the element this call returns is the one that loads.
 const image=document.createElementNS('http://www.w3.org/1999/xhtml','img');
 const embedded=embeddedUrl(url),limit=embedded?EMBEDDED_TRIES:WAITS.length;
 let tries=0;
 const stop=()=>{image.removeEventListener('load',loaded,false);image.removeEventListener('error',failed,false);};
 function loaded(){stop();if(tries)stats.recovered++;THREE.Cache.add(url,image);if(onLoad)onLoad(image);manager.itemEnd(url);}
 function failed(event){
  if(tries<limit){
   const n=++tries;stats.retried++;
   // The first new attempt asks for the same address, so the browser cache keeps the file under its
   // own name; later ones add a marker, in case the browser held on to the failed answer.
   const next=embedded||n===1?url:marked(url,n);
   later(n,()=>{image.src=next;});
   return;
  }
  stop();stats.lost++;
  if(onError)onError(event);
  manager.itemError(url);manager.itemEnd(url);
 }
 image.addEventListener('load',loaded,false);image.addEventListener('error',failed,false);
 if(!embedded&&this.crossOrigin!==undefined)image.crossOrigin=this.crossOrigin;
 manager.itemStart(url);image.src=url;
 return image;
};

// fetch with the same patience. A network error and an answer that says "try again" (5xx, 408, 429)
// are retried; every other answer goes back to the caller, who decides (a 404 stays a missing file).
function fetchRetry(input,init){
 const embedded=embeddedUrl(input);let tries=0;
 const again=()=>new Promise(resolve=>{const n=++tries;stats.retried++;later(n,()=>resolve(attempt()));});
 const attempt=()=>fetch(input,init).then(r=>{
  const busy=r&&!r.ok&&(r.status>=500||r.status===408||r.status===429);
  if(busy&&!embedded&&tries<WAITS.length)return again();
  if(tries)stats[r&&r.ok?'recovered':'lost']++;
  return r;
 },e=>{
  if(embedded||tries>=WAITS.length||e?.name==='AbortError'){if(tries)stats.lost++;throw e;}
  return again();
 });
 return attempt();
}
window.NovaLoadRetry={stats,waits:WAITS,fetch:fetchRetry};
})();
