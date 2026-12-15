// App Settings integration with mocked VIP state and cancellation; never calls live billing.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'),origin='https://misereperdue.com';
const contentTypes={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.json':'application/json'};
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
const since=Date.now()-45*864e5, paidThrough=Date.now()+4.5*864e5;
const engine=process.env.MP_BROWSER||'chromium';
(async()=>{
 const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{
  for(const [theme,mode,width] of [['dark','active',375],['light','active',320],['dark','granted',375],['light','none',320]]){
   const c=await browser.newContext({...pw.devices['iPhone 13'],viewport:{width,height:812},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
   await c.addInitScript(theme=>{
    localStorage.setItem('mp_theme',theme);localStorage.setItem('chat_token','vip-fixture');
    sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
   },theme);
   const profile={username:'fixture',numId:1,member:mode!=='none',hasPassword:true,hasRecovery:true};
   const state={ok:true,vip:mode!=='none',source:mode==='active'?'subscription':mode==='granted'?'manual':null,since,...(mode==='active'?{paidThrough}:{})};
   let getCount=0,cancels=0,rejectedWrites=0,letLoad;
   const gate=new Promise(r=>{letLoad=r;});
   await c.routeWebSocket(/api\.misereperdue\.com/,ws=>setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:profile,messages:[],online:1,caps:{dm:1}})),20));
   await c.route('**/*',async r=>{
    const u=new URL(r.request().url()),method=r.request().method();
    if(u.origin===origin){
     const p=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
     return fs.existsSync(p)&&fs.statSync(p).isFile()?r.fulfill({path:p,contentType:contentTypes[path.extname(p)]||'application/octet-stream'}):r.fulfill({status:404,body:''});
    }
    if(u.hostname!=='api.misereperdue.com')return r.abort();
    if(method==='OPTIONS')return r.fulfill({status:204,headers});
    if(u.pathname==='/api/vip'&&method==='GET'){getCount++;await gate;return r.fulfill({json:state,headers});}
    if(u.pathname==='/api/vip/cancel'&&method==='POST'){
     assert.equal(r.request().headers().authorization,'Bearer vip-fixture');
     cancels++;
     if(cancels===1)return r.fulfill({status:503,json:{ok:false,error:'Fixture retry'},headers});
     return r.fulfill({json:{...state,cancelled:true},headers});
    }
    if(method!=='GET'&&u.pathname.startsWith('/api/vip'))rejectedWrites++;
    return r.fulfill({json:{ok:true,user:profile,ticket:'fixture',messages:[],threads:[],users:[],posts:[],notifications:[]},headers});
   });
   const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
   await p.goto(origin+'/#journal');
   await p.waitForFunction(()=>window.MPChat?.getMe()?.username==='fixture');
   await p.evaluate(()=>MPChat.openUserSheet('fixture'));
   await p.locator('.mp-profile-summary-open').waitFor();
   await p.evaluate(()=>document.querySelector('.mp-profile-bar')._edit());
   const notice=p.locator('.mp-settings-group[data-settings="Notifications"]');
   await notice.locator('summary').click();
   await notice.locator('.mp-notice-row').waitFor({state:'visible'});
   const pushGap=await notice.evaluate(n=>n.querySelector('.mp-notice-row').getBoundingClientRect().top-n.querySelector('summary').getBoundingClientRect().bottom);
   assert.ok(Math.abs(pushGap)<=1,'push box sits directly below header');
   await notice.locator('summary').click();
   const vip=p.locator('.mp-settings-group[data-settings=VIP]');
   await vip.locator('summary').click();
   await vip.locator('.vipr-timeline-head').evaluate(e=>e.setAttribute('data-test-stable','1'));
   const response=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/vip'&&r.status()===200);
   letLoad();await response;
   await vip.locator('.vipr-timeline-head[data-test-stable]').waitFor();
   assert.equal(await vip.locator('.vipc').count(),0,'no artwork in Settings');
   const action=vip.getByRole('button',{name:'Cancel',exact:true});
   if(mode==='active'){
    await vip.getByText('VIP Monthly',{exact:true}).waitFor();
    assert.deepEqual(await vip.locator('.vip-row-timeline').evaluate(e=>[getComputedStyle(e).rowGap,getComputedStyle(e).paddingBottom,getComputedStyle(e.querySelector('.vipr-timeline-step:last-child')).paddingBottom,e.querySelector('.vip-row-cancel').getBoundingClientRect().height]),['4px','8px','4px',44]);
    assert.equal(await vip.locator('.vipr-timeline li').count(),3);
    const progress=await vip.locator('.vipr-bar i').evaluate(fill=>[getComputedStyle(fill).backgroundColor,getComputedStyle(fill).backgroundImage]);
    assert.deepEqual(progress,['rgb(47, 184, 106)','none']);
    for(const s of ['Member since','Current period','5 days left','Upcoming renewal','CA$4.99 / 30 days'])assert.equal(await vip.getByText(s,{exact:true}).count(),1);
    assert.equal(await vip.locator('.vipr-price').evaluate(e=>getComputedStyle(e).borderRadius),'999px');
    assert.ok(await action.evaluate(e=>e.offsetHeight>=44),JSON.stringify(await action.evaluate(e=>[e.offsetHeight,e.getBoundingClientRect().height,getComputedStyle(e).minHeight])));
    const fit=await vip.evaluate(e=>e.scrollWidth<=e.clientWidth+1);
    assert.ok(fit,'timeline fits without sideways scroll');
    if(process.env.MP_VIP_SHOTS)await vip.screenshot({path:path.join(process.env.MP_VIP_SHOTS,engine+'-'+theme+'.png')});
    const oldWidth=await action.evaluate(e=>e.offsetWidth), oldHeight=await vip.evaluate(e=>e.offsetHeight);
    assert.ok(oldWidth<=58,'idle pill is narrow');
    const px=Number.parseFloat(await action.evaluate(e=>getComputedStyle(e,'::before').blockSize));
    const priceH=await vip.locator('.vipr-price').evaluate(e=>e.getBoundingClientRect().height);
    assert.equal(px,priceH,'Cancel pill face has the same height as price');
    assert.ok(priceH<44,'the compact face does not shrink its hit target');
    assert.match(await vip.locator('.vipr-price').evaluate(e=>getComputedStyle(e).boxShadow),/inset/);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await action.click();
    assert.equal(cancels,0,'first tap never changes billing');
    await vip.getByRole('button',{name:'Yes, cancel',exact:true}).waitFor();
    assert.equal(await vip.getByText(/Cancel your VIP\?/).count(),0,'no explanatory confirmation block');
    assert.equal(await vip.evaluate(e=>e.offsetHeight),oldHeight,'confirmation does not push the footer down');
    const confirm=vip.getByRole('button',{name:'Yes, cancel',exact:true});
    assert.match(await confirm.evaluate(e=>getComputedStyle(e).transitionProperty),/inline-size/);
    await p.waitForFunction(()=>document.querySelector('.vip-row-cancel.is-armed')?.offsetWidth>=72);
    const footing=await vip.locator('.vip-row-btns').evaluate(e=>{
     const price=e.querySelector('.vipr-price'),button=e.querySelector('.vip-row-cancel');
     const p=price.getBoundingClientRect(),b=button.getBoundingClientRect();
     return [Math.abs((p.top+p.height/2)-(b.top+b.height/2)),p.right<=b.left,price.scrollWidth<=price.clientWidth+1];
    });
    assert.ok(footing[0]<1&&footing[1]&&footing[2],JSON.stringify(footing));
    assert.equal(await vip.evaluate(e=>e.offsetHeight),oldHeight,'fully expanded confirmation stays on one row');
    await p.emulateMedia({reducedMotion:'reduce'});
    await confirm.click();
    await vip.getByText(/Fixture retry/).waitFor();
    assert.equal(cancels,1);
    await confirm.click();
    await vip.getByText('Access ends',{exact:true}).waitFor();
    assert.equal(cancels,2); assert.equal(await action.count(),0);
    assert.equal(await vip.locator('.vipr-timeline-head[data-test-stable]').count(),1,'same header survives server repaint');
   }else if(mode==='granted'){
    await vip.getByText('No billing',{exact:true}).waitFor();
    assert.equal(await action.count(),0);assert.equal(await vip.locator('.vipr-price').count(),0);
   }else{
    await vip.getByRole('button',{name:'Become VIP',exact:true}).waitFor();
    assert.equal(await action.count(),0);assert.equal(await vip.locator('.vipr-timeline').count(),0);
   }
   assert.ok(getCount>0);assert.equal(rejectedWrites,0);assert.deepEqual(errs,[]);
   await c.close();console.log(engine,theme,mode,width,'timeline passed');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
