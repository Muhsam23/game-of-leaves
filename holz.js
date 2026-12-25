/* Holz als Foto im richtigen Maßstab. Bisher lag überall dasselbe Foto verwitterter Rinde, auf jedes Teil gestaucht.
   Hier läuft die Maserung immer entlang der längsten Seite, und ein Meter Holz ist auf jedem Teil ein Meter Foto. */
window.NovaHolz=(()=>{
 'use strict';
 const hash=(a,b,c)=>{let h=Math.imul(Math.round(a*997)+17,374761393)^Math.imul(Math.round(b*991)+29,668265263)^Math.imul(Math.round(c*983)+53,1274126177);h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296;};
 // Kasten w × h × d um den Nullpunkt; su, sv: wie viele Meter das Foto längs und quer zur Maserung zeigt.
 function uv(geometry,w,h,d,su,sv,seed=0){
  const p=geometry.attributes.position,n=geometry.attributes.normal,t=geometry.attributes.uv,size=[w,h,d],a=hash(w+seed,h,d),b=hash(d,w+seed*3,h),v=[0,0,0];
  for(let i=0;i<p.count;i++){
   v[0]=p.getX(i);v[1]=p.getY(i);v[2]=p.getZ(i);
   const k=Math.abs(n.getX(i))>.5?0:Math.abs(n.getY(i))>.5?1:2,q=(k+1)%3,r=(k+2)%3,along=size[q]>=size[r]?q:r,across=along===q?r:q;
   t.setXY(i,v[along]/su+a,v[across]/sv+b+k*.31);
  }
  return geometry;
 }
 return{uv,hash,FURNIER:[1.2,.36],BRETT:[1.8,1.8],BODEN:2.03};
})();
