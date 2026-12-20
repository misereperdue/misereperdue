const {chromium,webkit}=require('playwright');
(async()=>{
 const engine=process.env.MP_ENGINE==='webkit'?webkit:chromium;
 const b=await engine.launch(engine===webkit?{}:{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 const page=await b.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
 page.on('pageerror',console.error);
 await page.goto('http://localhost:'+(process.argv[2]||8714)+'/underground/sim.mjs');
 console.log(await page.evaluate(async()=>{
   const {start}=await import('./scene.mjs');
   const view=document.createElement('canvas');view.style='width:375px;height:532px';document.body.replaceChildren(view);
   const world=await start(view),person={x:0,y:-2.6,h:0,yaw:0,id:'self',wear:15};
   const data=[];
   for(const test of ['warm','idle','orbit']){
     let t=performance.now(),last=t,frames=[];
     do{
       const now=await new Promise(requestAnimationFrame);
       if(test==='orbit')world.orbit((now-last)*.14,0);
       world.render([person],'self',Math.min(.08,(now-last)/1000),now/1000);
       frames.push(now-last);last=now;
     }while(last-t<6000);
     frames.sort((a,b)=>a-b);
     data.push([test,Math.round(frames.length*10000/(last-t))/10,Math.round(frames[Math.floor(frames.length*.95)]),world.stats()]);
   }return data;
 }));
 }finally{await b.close()}
})();
