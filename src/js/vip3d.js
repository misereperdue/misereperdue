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
    const fontPx=Math.round(h*(i===1?.72:i===4?.56:.62));
    cx.font=(i===4?'600 ':'650 ')+fontPx+'px ui-rounded, -apple-system, system-ui, sans-serif';
    const t=i===0?info.label:i===1?info.handle:i===3?"VIP":expiry;
    if(t){
      // A laser recess catches light along its lower lip; the shadow belongs inside
      // the upper edge. Keep the relief under a glyph stroke so it stays readable.
      const x=w*.5,y=h*.49,depth=Math.max(2,Math.round(fontPx*(i===4?.023:.038)));
      const cut=cx.createLinearGradient(0,y-fontPx*.40,0,y+fontPx*.33);
      cut.addColorStop(0,i===4?"#a2adbb":"#6f7d8e");
      cut.addColorStop(.36,i===4?"#c2ccd8":"#a6b4c5");
      cut.addColorStop(1,i===4?"#cad6e1":"#c5d0de");
      cx.fillStyle="#d0deed";cx.fillText(t,x,y+depth,w*.93);
      if(i!==4){cx.fillStyle="#121a26";cx.fillText(t,x,y-depth*.65,w*.93);}
      cx.fillStyle=cut;cx.fillText(t,x,y,w*.93);
    }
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
 // One small roughness atlas, not an image on the metal. Finger oil changes
 // how the reflection spreads; the body color and etched marks stay untouched.
 function fingerFinish(T){
   const w=512,h=128,data=new Uint8Array(w*h).fill(238);
   function trace(side,cx,cy,rx,ry,angle,strength,style){
     cy*=h/160;ry*=h/160;
     const co=Math.cos(angle),si=Math.sin(angle);
     for(let y=Math.max(0,Math.floor(cy-ry*1.35));y<Math.min(h,cy+ry*1.35);y++){
       for(let x=Math.max(2,Math.floor(cx-ry*1.35));x<Math.min(w/2-2,cx+ry*1.35);x++){
         const dx=x-cx,dy=y-cy,p=(co*dx+si*dy)/rx,q=(-si*dx+co*dy)/ry;
         const d=Math.hypot(p+.21*q*q,q-.08);
         if(d>=1)continue;
         // Whorls, partial loops, a curved thumb arch, and less defined wiped marks.
         const band=style===1?Math.hypot(p+.28,q*.9)+.2*p:style===2?q-.64*p*p:style===3?q-.24*p:d;
         const ridge=.5+.5*Math.cos((style===3?19:49)*band+2*p+1.65*Math.sin(5*q));
         const contact=(1-d*d)**1.65*(.72+.28*Math.sin(3*p-2*q));
         const wear=.65+.35*Math.cos(12*p+8*q)*(style===3?.35:1);
         const index=y*w+x+side*w/2;
         const oil=Math.round(strength*contact*wear*(style===3?.70+.30*ridge:.45+.55*ridge));
         data[index]=Math.max(153,data[index]-oil);
       }
     }
   }
   trace(0,215,46,27,39,-.39,48,0);trace(0,184,63,12,22,-.70,29,1);
   trace(0,33,110,21,34,.71,38,2);trace(0,47,131,26,11,-.44,26,3);
   trace(0,35,23,11,17,.55,22,1);
   trace(1,199,106,29,38,.54,46,1);trace(1,218,125,17,23,.78,26,3);
   trace(1,43,29,24,28,-.55,38,2);trace(1,69,41,13,22,.27,24,0);
   trace(1,139,46,25,10,.42,19,3);
   // Three samples the green channel for roughness, so replicate the value into RGB.
   const rgb=new Uint8Array(w*h*4);
   for(let i=0;i<data.length;i++){const j=i*4;rgb[j]=rgb[j+1]=rgb[j+2]=data[i];rgb[j+3]=255;}
   const map=new T.DataTexture(rgb,w,h,T.RGBAFormat);
   map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
   map.needsUpdate=true;
   return map;
 }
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
     // Satin-machined trim: soften specular hot spots without changing either marked face.
     const rim=m.name==="Polished edge",face=m.name==="Graphite satin";
     // The GLB's graphite slot is shared by the face planes (normal Y=1)
     // and the flat perimeter spine (normal Y=0). Limit only the edge's
     // brightest grazing pixels, not fingerprint/etching or face lighting.
     function tameTrim(material, graphite){
       material.onBeforeCompile=shader=>{
         if(graphite){
           shader.vertexShader="varying float vMpSatinSpine;\n"+shader.vertexShader.replace("#include <beginnormal_vertex>", `
             #include <beginnormal_vertex>
             vMpSatinSpine = 1.0 - step(0.35, abs(normal.y));
           `);
           shader.fragmentShader="varying float vMpSatinSpine;\n"+shader.fragmentShader;
         }
         shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>", `
           float trimLum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
           float trimPeak = max(trimLum - 0.19, 0.0);
           float trimMapped = min(trimLum, 0.19) + trimPeak / (1.0 + 4.4 * trimPeak);
           float trimRatio = trimMapped / max(trimLum, 0.00001);
           outgoingLight *= mix(1.0, trimRatio, ${graphite?"vMpSatinSpine":"1.0"});
           #include <opaque_fragment>
         `);
       };
       material.customProgramCacheKey=()=>graphite?"vip-satin-spine-1":"vip-satin-trim-1";
       return material;
     }
     if(rim)return tameTrim(new T.MeshPhysicalMaterial({color:new T.Color(c[0],c[1],c[2]).multiplyScalar(.66),metalness:.43,roughness:.69,specularIntensity:.36,envMapIntensity:.74,emissive:new T.Color(.008,.010,.013),side:T.FrontSide}),false);
     const base = new T.MeshStandardMaterial({color:new T.Color(c[0],c[1],c[2]),metalness:p.metallicFactor,roughness:face?p.roughnessFactor*255/238:p.roughnessFactor,roughnessMap:face?fingerFinish(T):null,envMapIntensity:face?1.42:1.07,side:T.FrontSide});
     return face?tameTrim(base,true):base;
   });
   function node(i){
     const d=j.nodes[i],o=new T.Group();o.name=d.name||"";
     if(d.translation)o.position.fromArray(d.translation);
     if(d.rotation)o.quaternion.fromArray(d.rotation);
     if(d.scale)o.scale.fromArray(d.scale);
     if(d.mesh!=null)for(const p of j.meshes[d.mesh].primitives){
       if(p.mode!=null&&p.mode!==4)throw Error("Unsupported VIP primitive");
       const g=new T.BufferGeometry();g.setAttribute("position",attr(p.attributes.POSITION));g.setAttribute("normal",attr(p.attributes.NORMAL));g.setIndex(attr(p.indices));
       const material=materials[p.material];
       if(material.roughnessMap){
         const pos=g.attributes.position,normal=g.attributes.normal,uv=new Float32Array(pos.count*2);
         for(let i=0;i<pos.count;i++){
           const u=T.MathUtils.clamp((pos.getX(i)+2.14)/4.28,.006,.994);
           uv[i*2]=((normal.getY(i)<0?1:0)+u)*.5;
           uv[i*2+1]=T.MathUtils.clamp((pos.getZ(i)+1.35)/2.7,0,1);
         }
         g.setAttribute("uv",new T.BufferAttribute(uv,2));
       }
       o.add(new T.Mesh(g,material));
     }
     for(const i of d.children||[])o.add(node(i));
     return o;
   }
   const model=new T.Group();for(const i of j.scenes[j.scene||0].nodes)model.add(node(i));
   return model;
 }
 function mount(host,options={}){
   let renderer,scene,card,env,unsubscribe,resize,intersection,frame=0,dead=false,dropHooks=()=>{};
   const mini=host.hasAttribute("data-checkout-model");
   const placeholder=host.querySelector("img")||document.createElement("img");
   function showFallback(){
     if(!placeholder.getAttribute("src"))placeholder.src="/img/vip-pass-stage-studio.webp";
     placeholder.alt="VIP Member Pass";placeholder.draggable=false;placeholder.dataset.vipStill="";
     if(!placeholder.isConnected)host.appendChild(placeholder);
   }
   // Checkout retains its existing thumb behavior. The full product stage
   // shows the first completed WebGL frame, never a temporary photograph.
   if(mini)showFallback();
   const cancel=new AbortController(),reduce=matchMedia("(prefers-reduced-motion: reduce)");
   let draw=()=>{};
   let onScreen=true,lastFrame=0,nextMini=0;
   const paused=()=>!onScreen||document.hidden||(!mini&&document.documentElement.classList.contains("mp-pay-open"));
   function kick(){if(!dead&&!paused()&&!frame)frame=requestAnimationFrame(draw);}
   function dispose(){
     if(dead)return;dead=true;cancel.abort();if(frame)cancelAnimationFrame(frame);
     unsubscribe?.();resize?.disconnect();intersection?.disconnect();dropHooks();
     const used=new Set();
     card?.traverse(o=>{o.geometry?.dispose();if(o.material)used.add(o.material);});used.forEach(m=>{m.roughnessMap?.dispose();m.dispose();});
     env?.dispose();renderer?.dispose();if(mini)renderer?.forceContextLoss();renderer?.domElement.remove();
   }
   Promise.all([
      import("/vendor/three-0.160.0/build/three.module.min.js"),
      import("/vendor/three-0.160.0/examples/jsm/environments/RoomEnvironment.js?v=2"),
          import("/js/product-overhead-page.js?v=1"),
      fetch("/img/vip-member-pass-preview.glb",{signal:cancel.signal}).then(r=>{if(!r.ok)throw Error("VIP artwork unavailable");return r.arrayBuffer();})
   ]).then(([T,R,studio,ab])=>{
      if(dead)return;
      card=readGLB(T,ab);
      renderer=new T.WebGLRenderer({antialias:true,alpha:true});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
      renderer.domElement.dataset.vipCanvas="";
      Object.assign(renderer.domElement.style,{position:"absolute",inset:"0",touchAction:"pan-y",visibility:"hidden"});
      const camera=new T.PerspectiveCamera(38,1,.1,100);scene=new T.Scene();scene.add(card);
      const pm=new T.PMREMGenerator(renderer),room=studio.overheadRoom(new R.RoomEnvironment(),"satin-metal");
      env=pm.fromScene(room,.04);room.dispose?.();pm.dispose();scene.environment=env.texture;
      // Fixed overhead key; two quiet bounces keep the engraving legible on either face.
      const key=new T.DirectionalLight(0xfff0e4,2.35),fill=new T.DirectionalLight(0xe1edff,1.31);
      const returnFill=new T.DirectionalLight(0xebefff,1.36);
      const sky=new T.HemisphereLight(0xe2edff,0x8490ac,.82);
      key.position.set(0,9,3.2);fill.position.set(0,4.6,6.7);returnFill.position.set(0,5.0,-6.6);
      scene.add(key,fill,returnFill,sky);
      host.appendChild(renderer.domElement);
      const sized=()=>{const w=host.clientWidth||300,h=host.clientHeight||375;camera.aspect=w/h;camera.position.z=Math.max(4.72,4.93/camera.aspect)/(2*Math.tan(19*Math.PI/180));camera.updateProjectionMatrix();renderer.setSize(w,h,false);renderer.domElement.style.width=w+"px";renderer.domElement.style.height=h+"px";kick();};
      const basePitch=.07;
      let first=true,rx=reduce.matches?0:basePitch,ry=reduce.matches?0:-.14,speed=0,pitchSpeed=0,drag=null,resumeAt=performance.now(),lastTouch=resumeAt;
      draw=()=>{
        frame=0;if(dead||paused()){lastFrame=0;return;}
        const now=performance.now();
        if(mini&&!reduce.matches&&now+2<nextMini){kick();return;}
        if(mini)nextMini=now+1000/24;
        const dt=lastFrame?Math.min(mini?55:32,now-lastFrame):16.7;lastFrame=now;
        if(!drag&&!reduce.matches){
          const step=dt/16.7;
          if(mini){
            const resume=Math.max(0,Math.min(1,(now-resumeAt)/650));
            ry+=(speed+.0048*resume)*step;
            speed*=Math.pow(.85,step);if(Math.abs(speed)<.0004)speed=0;
          }else{
            // Match the Stars/Mask product turntable, including its pitch spring.
            ry+=speed*step;
            speed*=Math.pow(.955,step);
            pitchSpeed=Math.pow(.9,step)*(pitchSpeed+.045*(basePitch-rx)*step);
            rx+=pitchSpeed*step;
            if(now-lastTouch>2600&&Math.abs(speed)<.002){
              ry+=.0035*step;
            }
          }
        }
        card.rotation.set(rx,ry,0);renderer.render(scene,camera);
        if(first){first=false;if(!mini&&!drag)lastTouch=now;renderer.domElement.style.visibility="";if(mini){host.setAttribute("data-checkout-model-ready","");host.dispatchEvent(new Event("mp-checkout-model-ready"));}else placeholder.remove();host.setAttribute("data-vip-ready","");host.dispatchEvent(new Event("mp-vip-ready"));window.dispatchEvent(new Event("mp-3d-ready"));}
        if(!drag&&!reduce.matches)kick();
      };
      unsubscribe=window.MPVipIdentity.mountAnchors(T,card,{...options,blenderYUp:true,invalidate:kick});
      const canvas=renderer.domElement;
      canvas.addEventListener("webglcontextlost",()=>{dispose();host.removeAttribute("data-checkout-model-ready");if(mini)host.setAttribute("data-checkout-model-failed","");host.removeAttribute("data-vip-ready");host.dispatchEvent(new Event("mp-vip-ready"));showFallback();},{signal:cancel.signal});
      canvas.addEventListener("pointerdown",e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};speed=pitchSpeed=0;try{canvas.setPointerCapture(e.pointerId);}catch(_){}},{signal:cancel.signal});
      canvas.addEventListener("pointermove",e=>{
        if(!drag||drag.id!==e.pointerId)return;
        const now=performance.now(),dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(mini){
          ry+=dx*.012;rx=T.MathUtils.clamp(rx+dy*.007,-1.45,1.45);speed=T.MathUtils.clamp(dx*.009,-.07,.07);
        }else{
          const step=16.7/Math.max(1,now-drag.time);
          ry+=dx*.0085;rx=T.MathUtils.clamp(rx+dy*.006,-1.1,1.1);
          speed=dx*.0085*step;pitchSpeed=dy*.006*step;
        }
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:now};kick();
      },{signal:cancel.signal});
      function finish(e){
        if(drag?.id!==e.pointerId)return;
        const now=performance.now();
        if(e.type!=="pointerup"||now-drag.time>80)speed=pitchSpeed=0;
        drag=null;
        if(mini)resumeAt=now+3800;else lastTouch=now;
        kick();
      }
      for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,finish,{signal:cancel.signal});
      reduce.addEventListener?.("change",kick,{signal:cancel.signal});
      if(window.IntersectionObserver){intersection=new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;if(onScreen)kick();});intersection.observe(host);}
      window.addEventListener("mp-pay-open",kick,{signal:cancel.signal});
      document.addEventListener("visibilitychange",kick,{signal:cancel.signal});
      if(window.ResizeObserver){resize=new ResizeObserver(sized);resize.observe(host);}
      sized();
   }).catch(err=>{if(!dead){console.warn("VIP card preview fell back to the still.",err);dispose();if(mini)host.setAttribute("data-checkout-model-failed","");showFallback();}});
   return ()=>{dispose();placeholder.remove();};
 }
 return {mount};
})();
