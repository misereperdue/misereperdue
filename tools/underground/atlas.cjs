// Sample all staff poses from the actual wearable meshes, using the game shader.
const fs=require('node:fs'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage();
  await p.goto('http://localhost:8714/underground/sim.mjs');
  const uri=await p.evaluate(async()=> (await import('./scene.mjs')).start(document.createElement('canvas'),true));
  fs.writeFileSync('underground/staff.webp',Buffer.from(uri.split(',')[1],'base64'));
 }finally{await b.close()}
})();
