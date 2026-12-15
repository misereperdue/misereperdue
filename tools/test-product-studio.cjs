// Actual Shop viewers, with local imagery and synthetic endpoint responses only.
const {chromium,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const host='https://misereperdue.com',root=path.resolve(__dirname,'..');
const entries=[['mask','gid://shopify/Product/8161016414310'],['vip','gid://shopify/Product/15416182014054'],['stars','gid://shopify/Product/15505333813350']];
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.avif':'image/avif'};
(async()=>{const b=await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const theme of ['light','dark']){
 const c=await b.newContext({...devices['iPhone 13'],viewport:{width:375,height:812},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
 const errors=[];let releaseMask,maskRequested=false;
 const gate=new Promise(r=>releaseMask=r);
 await c.addInitScript(theme=>{localStorage.setItem('mp_theme',theme);sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');window.productReady=0;addEventListener('mp-3d-ready',()=>window.productReady++);},theme);
 await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());
  if(u.origin===host){if(u.pathname.endsWith('/mask-3d-front.jpg')){maskRequested=true;await gate;}
   const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
   return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:mime[path.extname(f)]}):r.fulfill({status:404,body:''});
  }
  return r.fulfill({json:{ok:true,user:null,posts:[],messages:[]},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(host+'/#shop');
 for(const [type,id] of entries){
   const before=await p.evaluate(()=>productReady);
   await p.waitForFunction(()=>window.MPShop&&window.MP.PRODUCTS&&Object.keys(MP.PRODUCTS).length>0);
   await p.evaluate(id=>MPShop.openProduct(id),id);
   const stage=p.locator('.vip-3d-stage'),canvas=stage.locator('canvas');
   if(type==='mask'){
    const start=Date.now();while(!maskRequested&&Date.now()-start<8000)await p.waitForTimeout(40);
    assert.ok(maskRequested);
    await stage.locator('img[data-mask-still]').waitFor();
    assert.equal(await canvas.isVisible(),false,'no partially textured frame');
    releaseMask();
   }
   await p.waitForFunction(n=>productReady>n,before,{timeout:16000});
   await canvas.waitFor({state:'visible'});
   assert.ok((await canvas.boundingBox()).width>210);
   if(process.env.MP_SHOTS)await stage.screenshot({path:path.join(process.env.MP_SHOTS,`${theme}-${type}.png`)});
   const bb=await canvas.boundingBox();await p.mouse.move(bb.x+60,bb.y+90);await p.mouse.down();await p.mouse.move(bb.x+120,bb.y+100,{steps:6});await p.mouse.up();
   await p.locator('#shop-back').click();await p.locator('#shop.on').waitFor();
   await canvas.waitFor({state:'hidden',timeout:7000});
 }
 assert.deepEqual(errors,[]);await c.close();console.log(theme,'three Shop canvases, held Mask textures, interaction and cleanup passed');
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
