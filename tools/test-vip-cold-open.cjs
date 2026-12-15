const assert = require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const { chromium }=require(process.env.MP_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..'), host='https://misereperdue.com';
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.jpg':'image/jpeg'};
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [theme,member] of [['light',true],['dark',true],['light',false]]){
  const c=await b.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
  const user={username:'midnight',numId:248,vip:true}, errors=[];
  let modelSeen=false, releaseModel, releaseEntitlement;
  const model=new Promise(r=>releaseModel=r),entitlement=new Promise(r=>releaseEntitlement=r);
  await c.addInitScript(({theme,member})=>{localStorage.setItem('mp_theme',theme);sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');if(member)localStorage.setItem('chat_token','test-session');},{theme,member});
  await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin===host){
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
  if(member){
   assert.equal(await p.locator('.vip-3d-hint').isVisible(),false,'no hint while entitlement is unresolved');
   releaseEntitlement();
   await p.waitForFunction(()=>document.querySelector('#bag-action')?.getAttribute('aria-busy')!=='true');
   assert.equal(await p.locator('.vip-3d-hint').isVisible(),false,'no hint for a VIP member');
   assert.equal(await p.locator('#bag-action button').count(),0);
  }else{
   await p.locator('.vip-3d-hint').waitFor({state:'visible'});
   await p.getByRole('button',{name:'Sign in to upgrade'}).waitFor();
  }
  if(process.env.MP_SHOTS)await stage.screenshot({path:path.join(process.env.MP_SHOTS,`vip-${theme}-${member?'member':'guest'}-ready.png`)});
  assert.deepEqual(errors,[]);await c.close();console.log(theme,member?'member':'guest','cold-open passed');
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
