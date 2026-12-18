(function(root){
"use strict";
const guest=Object.freeze({id:"248",label:"#248",handle:""});
const symbols={0:"nnnwwnwnn",1:"wnnwnnnnw",2:"nnwwnnnnw",3:"wnwwnnnnn",4:"nnnwwnnnw",5:"wnnwwnnnn",6:"nnwwwnnnn",7:"nnnwnnwnw",8:"wnnwnnwnn",9:"nnwwnnwnn","*":"nwnnwnwnn"};
function identity(user){
 const n=user?.numId;
 if(!((typeof n==="number" && Number.isSafeInteger(n) && n>=0)||(typeof n==="string" && /^\d{1,16}$/.test(n)))) return guest;
 const id=String(n), h=typeof user.username==="string"?user.username.trim().replace(/^@+/,"").replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,"").slice(0,40):"";
 return {id,label:"#"+id,handle:h?"@"+h:""};
}
function barcode(id){
 if(!/^\d{1,16}$/.test(id)) throw new TypeError("Numeric member ID required");
 const pattern=Array.from("*"+id+"*",c=>symbols[c]).join("n");
 return Array.from(pattern,(c,i)=>({dark:i%2===0,width:c==="w"?3:1}));
}
function watch(win,paint){
 function onEvent(e){paint(identity(e.detail?.user||null));}
 function current(){paint(identity(("MPAuthUser" in win ? win.MPAuthUser : win.MPChat?.getMe?.()) || null));}
 win.document.addEventListener("mp-auth",onEvent);
 // Cross-tab auth key change: clear old personalization immediately and wait for verified self state.
 function storage(e){if(e.key==="chat_token"||e.key===null)paint(guest);}
 win.addEventListener("storage",storage);
 current();
 return ()=>{win.document.removeEventListener("mp-auth",onEvent);win.removeEventListener("storage",storage);};
}
function mountAnchors(THREE, card, opts={}){
 const win=opts.win||root,invalidate=opts.invalidate||(()=>{});
 const specs=[["vipIdAnchor",.98,.30],["vipHandleAnchor",3.12,.32],["vipBarcodeAnchor",2.05,.222],["vipLabelAnchor",.98,.30],["vipBarcodeAnchor",2.62,.27]];
 const anchors=specs.map(s=>card.getObjectByName(s[0]));
 if(anchors.some(a=>!a))throw new Error("VIP personalization anchor missing");
 const layers=specs.map(([,w,h],i)=>{
  const c=win.document.createElement("canvas");c.width=1024;c.height=Math.round(c.width*h/w);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const geometry=new THREE.PlaneGeometry(w,h);
  const material=new THREE.MeshPhysicalMaterial({map,transparent:true,alphaTest:.06,depthWrite:false,metalness:.22,roughness:.54,side:THREE.FrontSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.rotation.x=opts.blenderYUp?-Math.PI/2:0;
  // Offsetting this sibling in the card plane keeps the rear normal outward.
  if(i===4){if(opts.blenderYUp)mesh.position.z=-.34;else mesh.position.y=.34;}
  anchors[i].add(mesh);
  return {c,cx:c.getContext("2d"),map,geometry,material,mesh};
 });
 let last,identityNow=guest;
 function paint(){
  const info=identityNow, paid=info===guest?null:opts.readExpiry?.();
  const expiry=Number.isFinite(paid)&&paid>Date.now()?"Active until "+new Date(paid).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"";
  const key=info.label+"|"+info.handle+"|"+expiry;if(last===key)return;last=key;
  layers.forEach(({c,cx,map},i)=>{
   const w=c.width,h=c.height;
   cx.clearRect(0,0,w,h);
   cx.fillStyle=i===2?"#8d98a5":"#a7b2be";
   if(i===2){
    const bars=barcode(info.id),total=bars.reduce((n,b)=>n+b.width,20),s=w/total;
    let x=10*s;
    for(const b of bars){if(b.dark){const left=Math.round(x), width=Math.round(x+b.width*s)-left, radius=Math.min(3,width*.22);
      cx.fillStyle="#9ba9b8";
      if(cx.roundRect){cx.beginPath();cx.roundRect(left,h*.10,width,h*.8,radius);cx.fill();}
      else cx.fillRect(left,h*.10,width,h*.8);
     }x+=b.width*s;}
   }else{
    cx.textAlign="center";cx.textBaseline="middle";
    cx.font='600 '+Math.round(h*(i===1?.72:.56))+'px ui-rounded, -apple-system, system-ui, sans-serif';
    const t=i===0?info.label:i===1?info.handle:i===3?"VIP":expiry;
    if(t)cx.fillText(t,w*.5,h*.5,w*.92);
   }
   map.needsUpdate=true;
  });
  invalidate();
 }
 const unwatch=watch(win,info=>{identityNow=info;paint();});
 const unsubscribeExpiry=opts.watchExpiry?.(paint);
 return ()=>{unwatch();unsubscribeExpiry?.();layers.forEach((l,i)=>{anchors[i].remove(l.mesh);l.geometry.dispose();l.material.dispose();l.map.dispose();});};
}
root.MPVipIdentity={identity,barcode,watch,mountAnchors};
})(typeof window==="undefined"?globalThis:window);

var MPVip3D=(function(){
 "use strict";
 // The preview GLB is our fixed, uncompressed Blender mesh: no remote URIs, textures,
 // animations, skinning or extra loader. Reject any unsupported accessor rather than guessing.
 function readGLB(T,ab){
   const dv=new DataView(ab);
   if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==ab.byteLength)throw Error("Invalid VIP mesh");
   const len=dv.getUint32(12,true),bin=28+len;
   if(dv.getUint32(16,true)!==0x4e4f534a||dv.getUint32(24+len,true)!==0x004e4942)throw Error("Invalid VIP GLB chunks");
   const j=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,len)));
   if(j.buffers.length!==1||j.buffers[0].uri||j.images||j.extensionsRequired?.length)throw Error("Unsupported VIP mesh");
   const types={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array};
   function attr(i){
     const a=j.accessors[i],v=j.bufferViews[a.bufferView],Typed=types[a.componentType],size=a.type==="VEC3"?3:a.type==="SCALAR"?1:0;
     if(!v||v.buffer!==0||v.byteStride||a.sparse||!Typed||!size)throw Error("Unsupported VIP vertex format");
     return new T.BufferAttribute(new Typed(ab,bin+(v.byteOffset||0)+(a.byteOffset||0),a.count*size),size);
   }
   const materials=j.materials.map(m=>{
     const p=m.pbrMetallicRoughness,c=p.baseColorFactor;
     return new T.MeshStandardMaterial({name:m.name,color:new T.Color(c[0],c[1],c[2]),metalness:p.metallicFactor,roughness:p.roughnessFactor,side:T.FrontSide});
   });
   function node(i){
     const d=j.nodes[i],o=new T.Group();o.name=d.name||"";
     if(d.translation)o.position.fromArray(d.translation);
     if(d.rotation)o.quaternion.fromArray(d.rotation);
     if(d.scale)o.scale.fromArray(d.scale);
     if(d.mesh!=null)for(const p of j.meshes[d.mesh].primitives){
       if(p.mode!=null&&p.mode!==4)throw Error("Unsupported VIP primitive");
       const g=new T.BufferGeometry();g.setAttribute("position",attr(p.attributes.POSITION));g.setAttribute("normal",attr(p.attributes.NORMAL));g.setIndex(attr(p.indices));
       o.add(new T.Mesh(g,materials[p.material]));
     }
     for(const i of d.children||[])o.add(node(i));
     return o;
   }
   const model=new T.Group();for(const i of j.scenes[j.scene||0].nodes)model.add(node(i));
   return model;
 }
 function mount(host,options={}){
   let renderer,scene,card,env,unsubscribe,resize,frame=0,dead=false,dropHooks=()=>{};
   const still=host.hasAttribute("data-still");
   const lightTheme=document.documentElement.getAttribute("data-theme")==="light";
   const placeholder=host.querySelector("img")||host.appendChild(document.createElement("img"));
   if(!placeholder.getAttribute("src")){const t=document.documentElement.getAttribute("data-theme");placeholder.src="/img/vip-member-pass-"+((t?t==="light":matchMedia("(prefers-color-scheme: light)").matches)?"light":"navy")+".jpg";} placeholder.alt="VIP Member Pass";placeholder.draggable=false;placeholder.dataset.vipStill="";
   const cancel=new AbortController(),reduce=matchMedia("(prefers-reduced-motion: reduce)");
   let draw=()=>{};
   const paused=()=>document.hidden||document.documentElement.classList.contains("mp-pay-open");
   function kick(){if(!dead&&!paused()&&!frame)frame=requestAnimationFrame(draw);}
   function dispose(){
     if(dead)return;dead=true;cancel.abort();if(frame)cancelAnimationFrame(frame);
     unsubscribe?.();resize?.disconnect();dropHooks();
     const used=new Set();
     card?.traverse(o=>{o.geometry?.dispose();if(o.material)used.add(o.material);});used.forEach(m=>m.dispose());
     env?.dispose();renderer?.dispose();renderer?.domElement.remove();
   }
   Promise.all([
      import("/vendor/three-0.160.0/build/three.module.min.js"),
      import("/vendor/three-0.160.0/examples/jsm/environments/RoomEnvironment.js?v=2"),
      fetch("/img/vip-member-pass-preview.glb",{signal:cancel.signal}).then(r=>{if(!r.ok)throw Error("VIP artwork unavailable");return r.arrayBuffer();})
   ]).then(([T,R,ab])=>{
      if(dead)return;
      card=readGLB(T,ab);
      renderer=new T.WebGLRenderer({antialias:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:still});
      renderer.setPixelRatio(still?Math.max(1,window.devicePixelRatio):Math.min(window.devicePixelRatio||1,1.75));
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=lightTheme?1.0:1.10;
      renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.setClearColor(lightTheme?0xd8d9dd:0x0c1230,0);
      // Match the Stars studio chrome; lightly anisotropic satin titanium rather than gray plastic.
      const done=new Set();
      card.traverse(o=>{
       const m=o.material;if(!m||done.has(m))return;done.add(m);
       if(m.name==='Graphite satin'){
        m.color.setHex(lightTheme?0x536474:0x36495c);
        m.metalness=.78;m.roughness=.29;m.envMapIntensity=lightTheme?.78:.92;
        m.onBeforeCompile=function(sh){
         sh.vertexShader='varying vec3 vPass;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPass=position;');
         sh.fragmentShader='varying vec3 vPass;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat grain=sin(vPass.y*1820.0)*sin(vPass.y*639.0+vPass.x*9.0);roughnessFactor=clamp(roughnessFactor+grain*.035,.14,.92);');
        };
       }else if(m.name==='Polished edge'){m.color.setHex(0xadc2d3);m.metalness=.90;m.roughness=.19;m.envMapIntensity=1.2;}
       else if(m.name==='Pearl laser eyes'){m.color.setHex(0xc7d5e1);m.metalness=.24;m.roughness=.57;}
      });
      renderer.domElement.dataset.vipCanvas="";
      Object.assign(renderer.domElement.style,{position:"absolute",inset:"0",touchAction:"pan-y",visibility:"hidden"});
      const camera=new T.PerspectiveCamera(38,1,.1,100);scene=new T.Scene();scene.add(card);
      const pm=new T.PMREMGenerator(renderer),room=new R.RoomEnvironment();
      env=pm.fromScene(room,.04);room.dispose?.();pm.dispose();scene.environment=env.texture;
      const key=new T.DirectionalLight(0xffffff,lightTheme?1.6:1.8);
      key.position.set(2,4,7);scene.add(key);
      const rim=new T.DirectionalLight(lightTheme?0xcfe2ff:0xa9d7f5,lightTheme?1.6:2.2);
      rim.position.set(-5,3,-4);scene.add(rim);
      const spot=new T.PointLight(0xffffff,lightTheme?10:16,30);
      spot.position.set(2.5,1.5,4);scene.add(spot);
      host.appendChild(renderer.domElement);
      const sized=()=>{const w=host.clientWidth||300,h=host.clientHeight||375;camera.aspect=w/h;camera.position.z=Math.max(4.72,4.93/camera.aspect)/(2*Math.tan(19*Math.PI/180));camera.updateProjectionMatrix();renderer.setSize(w,h,false);renderer.domElement.style.width=w+"px";renderer.domElement.style.height=h+"px";kick();};
      let first=true,rx=reduce.matches?0:.07,ry=reduce.matches?0:-.14,speed=0,drag=null;
      if(still){const a=JSON.parse(host.dataset.angle||'[-0.18,-0.38,0.12]');rx=a[0];ry=a[1];}
      let rz=still?(JSON.parse(host.dataset.angle||'[-0.18,-0.38,0.12]')[2]||0):0;
      draw=()=>{
        frame=0;if(dead||paused())return;
        if(!drag&&!reduce.matches){ry+=speed;speed*=.93;}
        card.rotation.set(rx,ry,rz);renderer.render(scene,camera);if(still)host.dataset.ready="true";
        if(first){first=false;renderer.domElement.style.visibility="";placeholder.remove();window.dispatchEvent(new Event("mp-3d-ready"));}
        if(!drag&&!reduce.matches&&Math.abs(speed)>.001)kick();
      };
      unsubscribe=window.MPVipIdentity.mountAnchors(T,card,{...options,blenderYUp:true,invalidate:kick});
      const canvas=renderer.domElement;
      canvas.addEventListener("webglcontextlost",()=>{dispose();if(!placeholder.isConnected)host.appendChild(placeholder);},{signal:cancel.signal});
      canvas.addEventListener("pointerdown",e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};speed=0;try{canvas.setPointerCapture(e.pointerId);}catch(_){}},{signal:cancel.signal});
      canvas.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;ry+=dx*.012;rx=T.MathUtils.clamp(rx+dy*.007,-1.45,1.45);speed=T.MathUtils.clamp(dx*.009,-.07,.07);drag={id:e.pointerId,x:e.clientX,y:e.clientY};kick();},{signal:cancel.signal});
      window.addEventListener("pointerup",e=>{if(drag?.id===e.pointerId){drag=null;kick();}},{signal:cancel.signal});
      window.addEventListener("pointercancel",()=>{drag=null;speed=0;},{signal:cancel.signal});
      window.addEventListener("mp-pay-open",kick,{signal:cancel.signal});
      document.addEventListener("visibilitychange",kick,{signal:cancel.signal});
      if(window.ResizeObserver){resize=new ResizeObserver(sized);resize.observe(host);}
      sized();
      if (still) host.studioPose=(x,y,z)=>{rx=x;ry=y;rz=z;kick();};
      if (still) host.captureStudio=(x,y,z)=>{rx=x;ry=y;rz=z;draw();return renderer.domElement.toDataURL("image/png");};
   }).catch(err=>{if(!dead){console.warn("VIP card preview fell back to the still.",err);dispose();}});
   return ()=>{dispose();placeholder.remove();};
 }
 return {mount};
})();
