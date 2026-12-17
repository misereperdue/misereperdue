const assert = require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const { chromium }=require(process.env.MP_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..'), host='https://misereperdue.com';
const vipSource=process.env.MP_VIP_SOURCE || path.join(root,'src/js/vip3d.js');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.jpg':'image/jpeg'};
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const reducedMotion of ['no-preference','reduce']){
  const theme='dark',member=false;
  const c=await b.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion,serviceWorkers:'block'});
  const user={username:'midnight',numId:248,vip:true}, errors=[];
  let modelSeen=false, releaseModel, releaseEntitlement;
  const model=new Promise(r=>releaseModel=r),entitlement=new Promise(r=>releaseEntitlement=r);
  await c.addInitScript(({theme,member})=>{localStorage.setItem('mp_theme',theme);sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');if(member)localStorage.setItem('chat_token','test-session');},{theme,member});
  await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin===host){
      if(u.pathname==='/js/vip3d.js')return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(vipSource,'utf8').replace('card.rotation.set(rx,ry,0);','(window.vipFrames||=[]).push({rx,ry,now});card.rotation.set(rx,ry,0);')});
      if(u.pathname.endsWith('/vip-member-pass-preview.glb')){modelSeen=true;await model;}
      const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:mime[path.extname(f)]}):r.fulfill({status:404,body:''});
    }
    if(u.pathname==='/api/vip') await entitlement;
    return r.fulfill({json:u.pathname==='/api/vip'?{ok:true,vip:member,source:'subscription',paidThrough:new Date(Date.now()+86400000).toISOString()}:{ok:true,user:member?user:null,posts:[],messages:[]},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  });
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(host+'/#shop');
  await p.locator('#shop-grid .product-card.is-vip').click();
  const stage=p.locator('.vip-3d-stage'), still=stage.locator('[data-vip-still]');
  await still.waitFor();
  assert.equal(await p.locator('#bag-action .btn-spin').count(),0,'no phantom CTA spinner');
  assert.equal(await p.locator('.vip-3d-hint').isVisible(),false,'no hint while model is loading');
  await p.waitForFunction(()=>document.querySelector('[data-vip-still]')?.naturalWidth>0);
  assert.ok((await still.boundingBox()).width >= (await stage.boundingBox()).width*.96,'full-stage match');
  const start=performance.now();while(!modelSeen && performance.now()-start<5000)await p.waitForTimeout(35);
  assert.equal(modelSeen,true);
  if(process.env.MP_SHOTS)await stage.screenshot({path:path.join(process.env.MP_SHOTS,`vip-${theme}-before-model.png`)});
  releaseModel();await stage.locator('[data-vip-canvas]').waitFor({state:'visible',timeout:15000});
  assert.equal(await still.count(),0);
  const frames=()=>p.evaluate(()=>window.vipFrames);
  const first=(await frames())[0];
  await p.waitForTimeout(600);
  assert.ok(Math.abs((await frames()).at(-1).ry-first.ry)<.001,'opening should hold the initial yaw');
  if(reducedMotion==='no-preference'){
    await p.waitForFunction(initial=>Math.abs(window.vipFrames.at(-1).ry-initial)>.009,first.ry);
    assert.ok((await frames()).find(f=>Math.abs(f.ry-first.ry)>.001).now-first.now>=2590,'same idle gate as Mask and Stars');
  }
  await stage.locator('[data-vip-canvas]').evaluate(el=>{
    const evt=(type,y)=>el.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:100,clientY:y}));
    evt('pointerdown',100);evt('pointermove',190);
  });
  await p.waitForFunction(init=>window.vipFrames.at(-1).rx-init>.50,first.rx);
  const dragged=(await frames()).at(-1).rx;
  const releaseAt=await p.evaluate(()=>performance.now());
  await stage.locator('[data-vip-canvas]').evaluate(el=>el.dispatchEvent(new PointerEvent('pointerup',{pointerId:1,clientX:100,clientY:190})));
  if(reducedMotion==='no-preference'){
    await p.waitForFunction(init=>Math.abs(window.vipFrames.at(-1).rx-init)<.03,first.rx);
    const yaw=(await frames()).at(-1).ry;
    await p.waitForFunction(last=>Math.abs(window.vipFrames.at(-1).ry-last)>.01,yaw);
    assert.ok((await frames()).find(f=>f.now>=releaseAt && Math.abs(f.ry-yaw)>.002).now-releaseAt>=2590,'idle delay restarts on release');
  } else {
    await p.waitForTimeout(650);
    assert.equal((await frames()).at(-1).rx,dragged,'no automatic spring under reduced motion');
    assert.equal((await frames()).at(-1).ry,first.ry,'no automatic rotation under reduced motion');
  }
  assert.deepEqual(errors,[]);await c.close();console.log(reducedMotion,'product motion passed');
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
