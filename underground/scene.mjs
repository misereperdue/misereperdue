import {makeCamera} from './camera.mjs';
import {mergeGeometries} from '../vendor/three-0.160.0/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from '../vendor/three-0.160.0/build/three.module.min.js';
import {GLTFLoader} from './GLTFLoader.js';
import {slots,staff} from './sim.mjs';
const loader=new GLTFLoader(), clock={value:0};
const {sin,cos,abs}=Math;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
function finish(model,actor=false){
 model.traverse(n=>{
  if(!n.isMesh)return;
  const glass=n.name==='glass',cutaway=/^(west|east|rear|canopy|gallery|glass)$/.test(n.name);
  n.material=new T.ShaderMaterial({
    uniforms:{reveal:{value:1},time:clock,actor:{value:+actor},flooring:{value:+(n.name==='floor')},skin:{value:new T.Color(1,1,1)},cloth:{value:new T.Color(1,1,1)}},
    side:glass?T.DoubleSide:T.FrontSide,vertexColors:true,transparent:cutaway,depthWrite:!glass,
    vertexShader:`
    varying vec3 c,w,n,v;
    void main(){
     c=pow(max(color.rgb,vec3(.0001)),vec3(.4545));
     w=(modelMatrix*vec4(position,1.)).xyz;
     n=normalize(mat3(modelMatrix)*normal);
     v=normalMatrix*normal;
     gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
    fragmentShader:`
    varying vec3 c,w,n,v;
    uniform float time,actor,flooring,reveal;
    uniform vec3 skin,cloth;
    float spot(vec2 p,float size){return 1./(1.+dot(p,p)*size);}
    void main(){
     vec3 N=normalize(n);
     float lit=.52+.39*max(0.,dot(N,normalize(vec3(-.42,.8,.51))));
     float rim=pow(1.-abs(normalize(v).z),3.);
     vec3 rgb=c*lit*vec3(.97,.85,1.13);
     vec3 purple=vec3(.57,.09,1.), rose=vec3(1.,.14,.58), blue=vec3(.14,.51,1.);
     float bright=step(.82,max(c.r,c.b));
     if(actor>.5){
       rgb*=c.r>c.b*1.42?skin:cloth;
       rgb+=vec3(.145,.125,.195)*max(0.,N.y)+rim*mix(blue,rose,smoothstep(-.7,.7,N.x))*.65;
       rgb+=pow(max(0.,dot(N,normalize(vec3(-.5,.62,-.57)))),12.)*vec3(.37,.21,.51);
     }else{
       rgb+=purple*.36*spot(vec2(w.x*.45,w.z+3.9),.55);
       rgb+=vec3(1.,.39,.06)*.36*spot(vec2(w.x+6.,w.z*.3),.6);
       rgb+=rose*.125*(.5+.5*sin(w.x*2.+w.z*1.6+time))*max(N.y,0.);
       rgb+=rim*.075*purple;
     }
     rgb=mix(rgb,c*1.24,bright*.93);
     if(flooring>.5 && N.y>.8){
       vec2 p=w.xz;
       float line=sin(p.x*91.+sin(p.y*31.))*.05;
       float f=spot(p+vec2(0.,1.5),.17);
       rgb*=.60;
       float reflection=spot(vec2(p.x*.27,(p.y+2.78)*1.24),.91);
       float stripe=pow(.5+.5*cos(p.x*23.+sin(p.y*88.)*.48),3.);
       rgb+=reflection*stripe*mix(blue,rose,sin(p.x*4.)*.5+.5)*.47;
       rgb+=vec3(1.,.6,.12)*spot(vec2((abs(p.x)-5.52)*2.,p.y-5.1),1.)*.44;
       float edge=min(abs(fract(p.x)-.5),abs(fract(p.y+.5)-.5));
       rgb+=vec3(.082,.033,.147)*step(.487,edge);
       rgb+=purple*f*(.17+.15*sin(4.*p.x+time)+.11*sin(5.*p.y));
       rgb+=vec3(1.,.47,.14)*spot(vec2(p.x+5.,p.y*.31),2.)*(.23+line+.12*sin(19.*p.x));
       rgb+=mix(rose,blue,.5+.5*sin(time*.7+p.x))*(.28+line)*spot(vec2(p.x*.25,p.y+2.8),1.);
       float beam=abs(fract((p.x+p.y*.46)*.43+time*.07)-.5);
       rgb+=purple*f*.24*smoothstep(.44,.5,beam);
       vec2 cell=fract(p*.53)-.5;
       rgb+=vec3(.92,.48,1.)*pow(max(0.,1.-dot(cell,cell)*9.),5.)*.5*f;
     }
     float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
     gl_FragColor=vec4(rgb+(grain-.5)*.041,reveal*${glass?'.27':'1.'});
    }`
  });
 });
}
function glowTexture(){
 const c=document.createElement('canvas');c.width=c.height=96;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
 [1,.54,.17,.052,0].forEach((a,i)=>g.addColorStop(i/4,'rgba(255,255,255,'+a+')'));
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96);return new T.CanvasTexture(c);
}
export async function start(canvas,bake=false){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:true,powerPreference:'low-power'});
 renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,7,-7,.1,90);
 const [club,master]=await Promise.all(['club','resident'].map(async name=>(await loader.loadAsync('./'+name+'.glb')).scene));
 finish(club);finish(master,true);scene.add(club);
 // At rest on lower tiers, preserve the opaque venue and its depth.
 // Characters, glass and moving lights still render in front or behind it.
 const stage=new T.Scene(),blit=new T.Scene();
 const baked=renderer.capabilities.isWebGL2?new T.WebGLRenderTarget(1,1,{
   depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),minFilter:T.NearestFilter,magFilter:T.NearestFilter
 }):null;
 if(baked){
   for(const mesh of [...club.children])if(mesh.name!=='glass')stage.add(mesh);
   const layer=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
     uniforms:{picture:{value:baked.texture},depth:{value:baked.depthTexture}},
     vertexShader:'varying vec2 at; void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:'uniform sampler2D picture,depth; varying vec2 at; void main(){gl_FragColor=texture2D(picture,at);gl_FragDepth=texture2D(depth,at).x;}'
   }));
   layer.frustumCulled=false;blit.add(layer);
   renderer.autoClear=false;renderer.info.autoReset=false;
 }
 const surfaces=baked?stage:club;
 let lastCamera='',previousCamera='';
 const tex=glowTexture(), lights=[];
 function glow(obj,x,y,h,w,d,color,opacity=.52){
   const node=new T.Sprite(new T.SpriteMaterial({map:tex,color,opacity,blending:T.AdditiveBlending,depthWrite:false}));
   node.scale.set(w,d,1);node.position.set(x,h,-y);obj.add(node);lights.push(node);return node;
 }
 for(let j=-3;j<=3;j++)glow(club,j,3.48,1.64,2.97,3.45,j%2?0xb800ff:0x3d4eff,.33);
 for(const s of [-1,1]){
   for(let j=0;j<5;j++)glow(club,s*5.03,-.5+j,.24+j*.55,1.5,1.34,0xc300ff,.36);
   glow(club,s*5.17,-4.79,.74,1.44,1.77,0xff8719,.52);
 }
 for(let j=-1;j<=3;j++)glow(club,-5.48,j,1.11,1.8,2.16,0xff8f21,.36);
 const ring=new T.Mesh(new T.RingGeometry(.42,.458,40),new T.MeshBasicMaterial({color:0xffcaff,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;scene.add(ring);
 const aura=glow(scene,0,0,0,2,.65,0xff19f9,.52);
 const people=new Map();
 const jointNames=['torso','head','armL','armR','legL','legR'];
 const clothMeshes=new Map();
 function person(id,kind=0){
   const node=new T.Group(),joints={};
   node.scale.set(1.17,1.065,1.17);
   for(const name of jointNames)joints[name]=master.getObjectByName(name).clone(false);
   const material=master.getObjectByName('base_head').material.clone();
   material.uniforms.pose={value:jointNames.map(name=>joints[name].matrix)};
   material.uniforms.time=clock;
   material.vertexShader='attribute float joint; uniform mat4 pose[6];\n'+material.vertexShader
      .replace('void main(){','void main(){mat4 bone=pose[int(joint)];vec3 pt=(bone*vec4(position,1.)).xyz;')
      .replace('modelMatrix*vec4(position','modelMatrix*vec4(pt')
      .replace('mat3(modelMatrix)*normal','mat3(modelMatrix*bone)*normal')
      .replace('normalMatrix*normal','normalMatrix*mat3(bone)*normal');
   if(kind)material.uniforms.skin.value.multiplyScalar(.72+(kind%4)*.145);
   const avatar=new T.Mesh(undefined,material);avatar.frustumCulled=false;node.add(avatar);
   joints.head.scale.setScalar(1.19);
   const shadow=new T.Mesh(new T.PlaneGeometry(1.86,1.45),new T.MeshBasicMaterial({map:tex,color:0x08020d,transparent:true,depthWrite:false}));
   shadow.rotation.x=-Math.PI/2;scene.add(shadow,node);
   const p={node,avatar,shadow,joints,age:0,kind};people.set(id,p);return p;
 }
 function wardrobe(p,mask){
   if(p.mask===mask)return;p.mask=mask;
   const key=p.kind+':'+mask;
   if(clothMeshes.has(key)){p.avatar.geometry=clothMeshes.get(key);return}
   const parts=[];
   master.traverse(n=>{
    if(!n.isMesh)return;
    const [group,bone]=n.name.split('_'),slot=slots.indexOf(group);
    n.visible=true;
    if(slot>=0)n.visible=!!(mask&(1<<slot));
    if(group==='chain')n.visible=p.kind>0;
    if(group==='phones')n.visible=p.kind===1;
    if(group==='jewel')n.visible=[3,5,8].includes(p.kind);
    if(group==='fur')n.visible=[3,6].includes(p.kind);
    if(group==='hair')n.visible=!(mask&4);
    if(group==='sock')n.visible=!(mask&8);
    if(group==='cap')n.visible=[1,4,7].includes(p.kind);
    if(group==='shades')n.visible=[1,3,4,6,8].includes(p.kind);
    if(group==='mane')n.visible=[3,5,8].includes(p.kind);
    if(group==='base'&&bone.startsWith('leg'))n.visible=!(mask&2);
    if(!n.visible)return;
    n.updateMatrix();
    const g=n.geometry.clone().applyMatrix4(n.matrix);
    g.setAttribute('joint',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(jointNames.indexOf(bone)),1));
    if(p.kind&&(group==='wind'||n.name==='base_torso')){
      const tint=new T.Color([0xffffff,0xefe7ff,0xa177c8,0xff4477,0x5a53a0,0xffdab2][p.kind%6]);
      tint.multiplyScalar(p.kind%3===0?9:1.9);
      const c=g.attributes.color;
      for(let i=0;i<c.count;i++)c.setXYZ(i,Math.min(1,c.getX(i)*tint.r),Math.min(1,c.getY(i)*tint.g),Math.min(1,c.getZ(i)*tint.b));
    }
    parts.push(g);
   });
   p.avatar.geometry=mergeGeometries(parts);
   clothMeshes.set(key,p.avatar.geometry);
 }
 const extras=staff.map(([name,x,y,h],i)=>({id:'staff'+i,x,y,h,yaw:i===1?1.5:i>3?Math.PI+i*.7:0,wear:i===3?15:i%3?11:10,dance:i===0||name==='Guest',kind:i+1}));
 const rig=makeCamera(reduced);
 function poseJoints(j,dance,phase,walking,t){
     const swing=walking?sin(t*11)*.56:dance?.21*sin(phase):0;
     for(const [i,k] of ['L','R'].entries()){
       const s=i?1:-1;
       j['leg'+k].rotation.x=s*swing;
       j['arm'+k].rotation.x=dance?-.95+sin(phase)*.55:-s*swing*.74;
       j['arm'+k].rotation.z=s*(dance?.77+cos(phase)*.29:.073);
     }
     j.torso.rotation.z=dance?.135*sin(phase):0;
     j.head.rotation.y=.1*sin(phase*.39);
     j.head.position.y=1.62+(dance?.054*Math.abs(sin(phase)):reduced?0:.009*sin(phase*.52));
     for(const name of jointNames)j[name].updateMatrix();
 }
 let count=0;
 for(const a of extras){a.row=count;count+=a.dance?8:1}
 if(count!==44)throw Error("Rebuild staff atlas after changing the cast");
 if(bake){
   const studio=new T.Scene(),lens=new T.OrthographicCamera(-1.25,1.25,1.875,-1.875,.1,20);
   renderer.setSize(64*32,96*22,false);
   renderer.autoClear=false;renderer.clear();
   lens.position.set(0,1.15+Math.sin(.58)*7,Math.cos(.58)*7);lens.lookAt(0,1.15,0);
   for(const a of extras){
     const p=person(a.id,a.kind);
     wardrobe(p,a.wear);studio.add(p.node);
     for(let k=0;k<(a.dance?8:1);k++){
       poseJoints(p.joints,a.dance,k*Math.PI/4,false,0);
       for(let d=0;d<16;d++){
         renderer.setViewport((d+(a.row+k>=22?16:0))*64,(21-(a.row+k)%22)*96,64,96);
         p.node.rotation.y=-d*Math.PI/8;
         renderer.render(studio,lens);
       }
     }
     studio.remove(p.node);
   }
   return canvas.toDataURL('image/webp',.92);
 }
 const quad=new T.PlaneGeometry(2.5,3.75);
 let atlas=null;
 new T.TextureLoader().load('./staff.webp',map=>{
   map.minFilter=map.magFilter=T.NearestFilter;map.generateMipmaps=false;atlas=map;
 });
 let [yaw,tilt,width]=rig.frame(0),quality=1.32,frames=0,last=performance.now(),fps=0;
 function project(){
  const aspect=canvas.clientHeight/Math.max(1,canvas.clientWidth);
  camera.left=-width/2;camera.right=width/2;camera.top=width*aspect/2;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();
 }
 const center=new T.Vector3(0,1,0);
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setSize(Math.floor(w*quality),Math.floor(h*quality),false);
  baked?.setSize(canvas.width,canvas.height);lastCamera='';
  project();
 }
 new ResizeObserver(resize).observe(canvas);resize();
 function render(chars,self,dt,t,elapsed=dt){
   const oldWidth=width;
   [yaw,tilt,width]=rig.frame(elapsed);
   if(width!==oldWidth)project();
   clock.value=reduced?0:t;
   const now=performance.now();frames++;
   if(now-last>1600){
     fps=Math.round(frames*1000/(now-last));frames=0;last=now;
     if(fps<28&&quality>.8){quality=Math.max(.8,quality-.22);resize()}
   }
   const live=new Set();
   for(const a of [...extras,...chars]){
     live.add(a.id);
     const p=people.get(a.id)||person(a.id,a.kind),n=p.node,j=p.joints;
     wardrobe(p,a.wear);
     const dest=new T.Vector3(a.x,a.h+.025,-a.y);
     if(!p.age)n.position.copy(dest);
     const walking=n.position.distanceTo(dest)>.025;
     n.position.lerp(dest,1-Math.exp(-dt*(a.id===self?24:13)));
     n.rotation.y+=Math.atan2(sin(a.yaw-n.rotation.y),cos(a.yaw-n.rotation.y))*Math.min(dt*15,1);
     p.shadow.position.copy(n.position);p.shadow.position.y+=.024;
     const dance=a.dance&&!reduced,phase=t*6.28+(a.kind||0)*2;
     p.age+=dt;
     const far=atlas && a.kind && width>9.5 && tilt<.81 && tilt>.41;
     p.avatar.visible=!far;
     if(far){
       if(!p.flat){
         const uniforms={sheet:{value:atlas},cell:{value:new T.Vector2()}};
         const mat=new T.ShaderMaterial({uniforms,
           vertexShader:`uniform vec2 cell; varying vec2 coord;
            void main(){
              coord=(cell+uv)/vec2(32.,22.);
              vec4 pt=modelViewMatrix*vec4(0.,1.08,0.,1.);
              pt.xy+=position.xy;
              gl_Position=projectionMatrix*pt;
            }`,
           fragmentShader:`uniform sampler2D sheet;varying vec2 coord;
             void main(){vec4 c=texture2D(sheet,coord);if(c.a<.48)discard;gl_FragColor=c;}`
         });
         p.flat=new T.Mesh(quad,mat);p.flat.frustumCulled=false;n.add(p.flat);
       }
       const dir=Math.round((yaw-n.rotation.y)*8/Math.PI);
       const row=a.row+(dance?Math.floor(phase*4/Math.PI)%8:0);
       p.flat.material.uniforms.cell.value.set((dir%16+16)%16+(row>=22?16:0),21-row%22);
     }else poseJoints(j,dance,phase,walking,t);
     if(p.flat)p.flat.visible=!!far;
     if(a.id===self){
        ring.position.copy(n.position);ring.position.y+=.043;aura.position.copy(ring.position);
        const follow=n.position.clone().multiplyScalar(.74);follow.y=n.position.y+1.95;
        center.lerp(follow,1-Math.exp(-dt*7));
     }
   }
   for(const [id,p] of people)if(!live.has(id)){
     scene.remove(p.node,p.shadow);p.shadow.material.dispose();p.shadow.geometry.dispose();
     p.node.traverse(n=>n.material?.dispose());people.delete(id);
   }
   camera.position.set(sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt)).multiplyScalar(40).add(center);
   camera.lookAt(center);
   for(let i=0;i<7;i++)lights[i].material.opacity=reduced?.33:.28+.14*sin(t*2.8+i);
   const side=sin(yaw),back=cos(yaw);
   // Feather cutaways across an angular interval, including direction reversals.
   const ramp=T.MathUtils.smoothstep;
   function reveal(obj,k){
     obj.visible=k>.001;
     obj.material.uniforms.reveal.value=k;
   }
   reveal(surfaces.getObjectByName('west'),ramp(side,-.29,-.015));
   reveal(surfaces.getObjectByName('east'),ramp(-side,-.29,-.015));
   reveal(surfaces.getObjectByName('rear'),ramp(back,-.27,.02));
   const upper=ramp(center.y,2.55,2.95);
   const sideClear=ramp(-side,.41,.68)*(1-ramp(center.x,-.38,.38));
   const gallery=upper+(1-upper)*ramp(back,-.29,-.01)*(1-sideClear);
   reveal(surfaces.getObjectByName('canopy'),gallery*ramp(center.z,-1.94,-1.36));
   reveal(surfaces.getObjectByName('gallery'),gallery);
   reveal(club.getObjectByName('glass'),gallery);
   if(baked){
     renderer.info.reset();
     const key=[yaw,tilt,width,center.x.toFixed(3),center.y.toFixed(3),center.z.toFixed(3)].join('/');
     // Moving cameras would invalidate a new depth target on the next frame.
     // Render directly during travel and cache only once we stop.
     if(key!==previousCamera||quality>1.2){
       lastCamera="";
       renderer.clear();renderer.render(stage,camera);
     }else{
       if(lastCamera!==key){
         lastCamera=key;
         renderer.setRenderTarget(baked);renderer.clear();renderer.render(stage,camera);renderer.setRenderTarget(null);
       }
       renderer.clear();renderer.render(blit,camera);
     }
     previousCamera=key;
   }
   renderer.render(scene,camera);
 }
 return {render,position(id){
   const node=people.get(id)?.node;if(!node)return;
   const p=node.position.clone();p.y+=2.52;p.project(camera);
   return [(p.x+1)*canvas.clientWidth/2,(1-p.y)*canvas.clientHeight/2];
 },stats:()=>({fps,quality,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}),
  direction:(x,y)=>[x*cos(yaw)+y*sin(yaw),x*sin(yaw)-y*cos(yaw)],
  orbit:rig.orbit,zoom:rig.zoom,grab:rig.grab,release:rig.release,reset:()=>rig.release()};
}
