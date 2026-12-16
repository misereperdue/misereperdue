// Mobile Settings accordion motion against the real UI with a mocked session.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'),origin='https://misereperdue.com';
const contentTypes={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.json':'application/json'};
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
const since=Date.now()-45*864e5, paidThrough=Date.now()+4.5*864e5;
const engine=process.env.MP_BROWSER||'chromium';
(async()=>{
 const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}:{executablePath:process.env.MP_WEBKIT_PATH});
 try{
  for(const [theme,mode,width] of [['dark','active',375],['light','active',320]]){
   const c=await browser.newContext({...pw.devices['iPhone 13'],viewport:{width,height:812},colorScheme:theme,reducedMotion:'no-preference',serviceWorkers:'block'});
   await c.addInitScript(theme=>{
    localStorage.setItem('mp_theme',theme);localStorage.setItem('chat_token','vip-fixture');
    sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
   },theme);
   const profile={username:'fixture',numId:1,member:mode!=='none',hasPassword:true,hasRecovery:true};
   const state={ok:true,vip:mode!=='none',source:mode==='active'?'subscription':mode==='granted'?'manual':null,since,...(mode==='active'?{paidThrough}:{})};
   await c.routeWebSocket(/api\.misereperdue\.com/,ws=>setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:profile,messages:[],online:1,caps:{dm:1}})),20));
   await c.route('**/*',async r=>{
    const u=new URL(r.request().url()),method=r.request().method();
    if(u.origin===origin){
     const p=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
     return fs.existsSync(p)&&fs.statSync(p).isFile()?r.fulfill({path:p,contentType:contentTypes[path.extname(p)]||'application/octet-stream'}):r.fulfill({status:404,body:''});
    }
    if(u.hostname!=='api.misereperdue.com')return r.abort();
    if(method==='OPTIONS')return r.fulfill({status:204,headers});
    if(method!=='GET')return r.fulfill({status:405,headers});
    if(u.pathname==='/api/vip')return r.fulfill({json:state,headers});
    return r.fulfill({json:{ok:true,user:profile,ticket:'fixture',messages:[],threads:[],users:[],posts:[],notifications:[]},headers});
   });
   const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
   await p.goto(origin+'/#journal');
   await p.waitForFunction(()=>window.MPChat?.getMe()?.username==='fixture');
   await p.evaluate(()=>MPChat.openUserSheet('fixture'));
   await p.locator('.mp-profile-summary-open').waitFor();
   await p.evaluate(()=>document.querySelector('.mp-profile-bar')._edit());

   const details=p.locator('.mp-settings-group[data-settings="Account"]');
   await details.locator('summary').waitFor();
   await details.locator("summary").scrollIntoViewIfNeeded();
   const trace=await details.evaluate(async d=>{
    const summary=d.querySelector('summary'),content=d.querySelector('.mp-settings-content');
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const h=()=>d.offsetHeight;
    function at(f){
      const motion=d.getAnimations()[0];motion.pause();
      motion.currentTime=motion.effect.getTiming().duration*f;
      return h();
    }
    async function settle(){d.getAnimations()[0].finish();await frame();await frame();}
    const a={closed:h()};
    summary.click();a.start=h();a.early=at(.24);a.mid=at(.55);
    await settle();a.open=h();
    summary.click();a.closing=h();a.exit=at(.40);a.inert=content.inert;
    await settle();a.end=h();a.isOpen=d.open;
    return a;
   });
   console.log(engine,theme,width,trace);
   assert.ok(Math.abs(trace.start-trace.closed)<4,'opening must not jump straight to full height');
   assert.ok(trace.early>trace.closed&&trace.mid<trace.open&&trace.mid>trace.early,'opening reveals real content progressively');
   assert.ok(trace.exit<trace.open&&trace.exit>trace.closed&&trace.inert,'closing retracts progressively and hides controls from keyboards');
   assert.equal(trace.isOpen,false);assert.ok(Math.abs(trace.end-trace.closed)<1);
   const reverse=await details.evaluate(async d=>{
    const summary=d.querySelector('summary'),h=()=>d.offsetHeight;
    function at(f){
      const motion=d.getAnimations()[0];motion.pause();
      motion.currentTime=motion.effect.getTiming().duration*f;
      return h();
    }
    summary.click();const before=at(.24);summary.click();const after=h();
    const beforeAgain=at(.30);summary.click();const afterAgain=h();
    return {before,after,beforeAgain,afterAgain};
   });
   assert.ok(Math.abs(reverse.before-reverse.after)<4&&Math.abs(reverse.beforeAgain-reverse.afterAgain)<4,JSON.stringify(reverse));
   await p.waitForFunction(()=>{const d=document.querySelector('.mp-settings-group[data-settings="Account"]');return d.open&&d.getAnimations().length===0;});
   assert.ok(Math.abs(await details.evaluate(d=>d.offsetHeight)-trace.open)<1);
   await details.evaluate(d=>{d.querySelector('summary').click();d.getAnimations()[0].pause();});
   await p.waitForFunction(()=>!document.querySelector('.mp-settings-group[data-settings="Account"]').open);
   await details.locator('summary').click();
   await p.waitForFunction(()=>document.querySelector('.mp-settings-group[data-settings="Account"]').getAnimations().length===0);
   if(process.env.MP_SETTINGS_SHOTS)await p.screenshot({path:path.join(process.env.MP_SETTINGS_SHOTS,engine+'-'+theme+'-expanded.png')});
   await p.emulateMedia({reducedMotion:'reduce'});
   await details.locator('summary').click();await p.waitForFunction(()=>!document.querySelector('.mp-settings-group[data-settings="Account"]').open);
   assert.deepEqual(await details.evaluate(d=>[d.getAnimations({subtree:true}).length,d.querySelector('.mp-settings-content').inert]),[0,false]);
   assert.deepEqual(errs,[]);await c.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
