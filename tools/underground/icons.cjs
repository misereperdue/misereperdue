// Run from site root while serving it over localhost:8714.
const {chromium}=require('playwright'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.goto('http://localhost:8714/underground/sim.mjs');
  const images=await page.evaluate(async()=>{
   const T=await import('/vendor/three-0.160.0/build/three.module.min.js');
   const {GLTFLoader}=await import('/underground/GLTFLoader.js');
   const {slots}=await import('/underground/sim.mjs');
   const camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
   renderer.setSize(192,192);
   const files={};
   for(const name of [...slots,'chain','bottle','lounge','resident']){
    const scene=new T.Scene(),model=(await new GLTFLoader().loadAsync('/underground/'+name+'.glb')).scene;
    model.traverse(n=>{
      if(n.isMesh){
       n.material.metalness=0;n.material.roughness=.79;
       if(/^(hair|cap|mane|shades|chain|base_leg|sock|fur|phones|jewel)/.test(n.name)&&name==='resident')n.visible=false;
      }
    });
    const bounds=new T.Box3().setFromObject(model),center=bounds.getCenter(new T.Vector3()),span=bounds.getSize(new T.Vector3());
    model.position.sub(center);scene.add(model);
    const key=new T.DirectionalLight(0xfff4f8,3.6);key.position.set(-1,3,2);
    const rim=new T.DirectionalLight(0xb19aff,6);rim.position.set(2,3,-2);
    scene.add(new T.HemisphereLight(0xf3edff,0xa49aca,1.7),key,rim);
    camera.zoom=1.49/Math.max(span.x,span.y,span.z);camera.updateProjectionMatrix();
    const strip=document.createElement('canvas');strip.width=192*8;strip.height=192;
    for(let i=0;i<8;i++){
      const angle=(i+.48)*Math.PI/4;camera.position.set(6*Math.sin(angle),1.44,6*Math.cos(angle));camera.lookAt(0,0,0);
      renderer.render(scene,camera);strip.getContext('2d').drawImage(renderer.domElement,192*i,0);
      if(!i)files[name]=renderer.domElement.toDataURL();
    }
    files[name+'-turn']=strip.toDataURL();
   }
   return files;
  });
  for(const [key,val] of Object.entries(images)){
   fs.writeFileSync((key.endsWith('-turn')?(process.env.UG_SOURCE||'/tmp/underground-master'):'underground')+'/'+key+'.png',Buffer.from(val.split(',')[1],'base64'));
  }
 }finally{await browser.close()}
})()
