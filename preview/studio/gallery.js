"use strict";
(function(){
 const products={
  vip:{name:"VIP Member Pass",global:"MPVip3D",file:"vip3d.js?v=23",caption:"Graphite metal, cleaner edge reflections, and the original engraved artwork."},
  mask:{name:"V_V Mask",global:"MPMask3D",file:"mask3d.js?v=12",caption:"Matte fabric, softer highlights, and the original embroidery and strap."},
  stars:{name:"Stars",global:"MPStars3D",file:"stars3d.js?v=24",caption:"Frosted glass over the original star inlays. Choose a pack to compare all five arrangements."}
 };
 const q=(s)=>document.querySelector(s);
 const mark=(key,value)=>document.querySelectorAll("[data-"+key+"]").forEach(b=>{
  if(b.tagName==="BUTTON")b.setAttribute("aria-pressed",String(b.getAttribute("data-"+key)===String(value)));
 });
 const fallback={vip:"VIP still",mask:"Mask still",stars:"Stars still"};
 const cache=new Map(), viewport=q("#viewport"), status=q("#status");
 let product="vip",version="studio",pack=1100,dispose,serial=0;
 const light=()=>document.documentElement.dataset.theme==="light";
 const labelTheme=()=>{
  const b=q("#theme");b.textContent=light()?"Dark mode":"Light mode";b.setAttribute("aria-pressed",String(light()));
 };
 function load(file,name){
  if(cache.has(file))return cache.get(file);
  const promise=new Promise((resolve,reject)=>{
   const tag=document.createElement("script");tag.src=file;
   tag.addEventListener("load",()=>window[name]?.mount?resolve(window[name]):reject(new Error("Viewer unavailable")),{once:true});
   tag.addEventListener("error",()=>{tag.remove();reject(new Error("Viewer failed to load"));},{once:true});
   document.head.append(tag);
  });
  cache.set(file,promise);promise.catch(()=>cache.delete(file));return promise;
 }
 function render(){
  const request=++serial,p=product,v=version,productInfo=products[p];
  dispose?.();dispose=null;
  viewport.querySelector(".stage")?.remove();
  const s=document.createElement("div");
  s.className="stage";
  if(p==="stars"){s.dataset.pack=pack;s.dataset.bg=light()?"#ffffff":"#101935";}
  viewport.prepend(s);
  q("#model").textContent=productInfo.name;
  q("#caption").textContent=productInfo.caption;
  q("#packs").hidden=p!=="stars";
  mark("product",p);mark("version",v);mark("pack",pack);
  status.hidden=false;status.textContent="Loading 3D preview…";
  const finish=()=>{
   if(request!==serial)return;
   const drawing=s.querySelector("canvas");
   if(drawing&&getComputedStyle(drawing).visibility!=="hidden"){status.textContent="Drag to turn";return;}
   if(s.querySelector("img"))status.textContent=fallback[p]+" · 3D is unavailable on this device";
  };
  const watch=new MutationObserver(finish);watch.observe(s,{childList:true,subtree:false});
  const stop=()=>watch.disconnect();
  const ready=()=>{if(request===serial&&s.querySelector("canvas"))finish();};
  window.addEventListener("mp-3d-ready",ready);
  let unmount;
  dispose=()=>{window.removeEventListener("mp-3d-ready",ready);stop();unmount?.();};
  const path=v==="studio"?"/js/"+productInfo.file:"/preview/studio/original-"+p+".js";
  load(path,productInfo.global).then(viewer=>{
   if(request!==serial)return;
   unmount=viewer.mount(s);
  }).catch(()=>{
   if(request!==serial)return;
   status.textContent="This preview couldn’t load. Try switching versions.";
  });
 }
 document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.product&&b.dataset.product!==product){product=b.dataset.product;render();}
  if(b.dataset.version&&b.dataset.version!==version){version=b.dataset.version;render();}
  if(b.dataset.pack&&+b.dataset.pack!==pack){pack=+b.dataset.pack;render();}
  if(b.id==="theme"){document.documentElement.dataset.theme=light()?"dark":"light";labelTheme();render();}
 });
 labelTheme();render();
})();
