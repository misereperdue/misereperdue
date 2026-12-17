// Synthetic credentials and responses only; never touches production auth.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),pw=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com',api='https://api.misereperdue.com';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
(async()=>{
 const eng=process.env.MP_ENGINE||'chromium',b=await pw[eng].launch(eng==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}:{});try{
 for(const [theme,mode] of [['dark','login'],['light','register'],['dark','x']]){
  let user=null,calls=0,replyWrites=0,hidden=false;
  const pData={id:'p1',author:'someone',text:'Fixture post',createdAt:Date.now()-25000,stars:0,replyCount:0};
  const signedUser={username:'fixture',member:true,hasRecovery:true,hasPassword:true};
  const c=await b.newContext({...pw.devices['iPhone 13'],viewport:{width:theme==='dark'?375:320,height:812},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
  await c.addInitScript(theme=>{localStorage.setItem('mp_theme',theme);sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');},theme);
  await c.routeWebSocket(/api\.misereperdue\.com/,s=>s.send(JSON.stringify({t:'hello',you:user,messages:[],online:1,caps:{}})));
  await c.route(/^https?:/,async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin===origin){const f=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));return fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'}):route.fulfill({status:404,body:''});}
    if(u.origin==='https://challenges.cloudflare.com')return route.fulfill({contentType:'text/javascript',body:`window.turnstile={render(el){el.textContent='Fixture verification'},getResponse(){return 'fixture-verified'},reset(){}};`});
    if(u.hostname==='x.com')return route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(origin+'/#x_code=fixture-code')+')</script>'});
    if(u.origin!==api)return route.abort();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    let d={ok:true,user,ticket:'fixture',messages:[],threads:[],users:[],posts:[]};
    if(u.pathname==='/api/feed')d.posts=[pData];
    if(u.pathname==='/api/feed/post/p1')d=hidden?{ok:false}:{ok:true,post:pData};
    if(/\/replies$/.test(u.pathname)&&req.method()==='POST')replyWrites++;
    if(u.pathname==='/api/x/pkce-start')d={ok:true,state:'fixture-state',codeChallenge:'fixture-challenge'};
    if(u.pathname==='/api/x/exchange'){assert.equal(req.postDataJSON().code,'fixture-code');user=signedUser;d={ok:true,token:'fixture'};}
    if(u.pathname==='/api/login'||u.pathname==='/api/register'){
      calls++;assert.equal(req.postDataJSON().username,'fixture');
      if(u.pathname.endsWith('register'))assert.equal(req.postDataJSON().turnstileToken,'fixture-verified');
      if(calls===1)d={ok:false,error:'Incorrect password'};
      else {user=signedUser;d={ok:true,token:'fixture',user};}
    }
    return route.fulfill({json:d,headers});
  });
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
  await p.goto(origin+'/#globe');
  const banner=p.locator('.fd-signup.mp-cd-box');
  await banner.waitFor();
  if(mode==='login'){
    await banner.getByRole('button',{name:'Sign up',exact:true}).tap();
    const register=p.locator('#journal.on #chat .chat-tabs button.on[data-tab="register"]');
    await register.waitFor();
    assert.equal(await register.innerText(),'Sign up');
  }
  await p.goto(origin+'/#globe/p1');
  const trigger=p.getByRole('button',{name:'Sign in to reply'});
  await trigger.waitFor();assert.equal(await p.locator('.fd-detail .fd-signup').count(),0);
  await trigger.tap();
  const dialog=p.getByRole('dialog',{name:'Sign in to reply'});
  await dialog.waitFor();
  assert.equal(new URL(p.url()).hash,'#globe/p1');
  if(process.env.MP_GLOBE_SHOTS&&mode!=='x')await p.screenshot({path:'/tmp/globe-live-auth-'+theme+'.png'});
  if(mode==='x'){
    await dialog.getByRole('button',{name:'Continue with X'}).tap();
    await p.waitForURL('**/#globe/p1');
    await p.locator('.fd-detail textarea.fd-c-text').waitFor();
    assert.equal(await p.evaluate(()=>sessionStorage.getItem('mp-globe-reply-return')),null);
    assert.equal(replyWrites,0);assert.equal(calls,0);assert.deepEqual(errors,[]);
    await c.close();console.log('X same-tab callback returned to the post');continue;
  }
  const pass=dialog.getByLabel('Password',{exact:true}),name=dialog.getByLabel('Username',{exact:true});
  await name.tap();await name.fill('fixture');await pass.tap();await pass.fill('invalid123');
  await dialog.locator('button.chat-submit').tap();
  await dialog.getByText('Incorrect password').waitFor();
  await dialog.getByRole('button',{name:'Forgot password?'}).tap();
  await p.locator('.rc-recover').waitFor();
  assert.equal(await p.locator('.rc-recover input[name="rc-user"]').inputValue(),'fixture');
  await p.locator('.rc-recover .rc-x-close').tap();
  await dialog.getByRole('button',{name:'Close'}).tap();
  await dialog.waitFor({state:'detached'});assert.equal(new URL(p.url()).hash,'#globe/p1');
  await trigger.tap();assert.equal(await dialog.getByLabel('Password',{exact:true}).inputValue(),'');
  if(mode==='register'){
    await dialog.getByRole('button',{name:'Sign up',exact:true}).tap();
    assert.equal(await dialog.locator('.chat-tabs button.on').innerText(),'Sign up');
    await dialog.getByText('Fixture verification').waitFor();
    assert.equal(await dialog.locator('.chat-forgot').count(),1);
    assert.equal(await dialog.locator('.chat-forgot').isVisible(),false);
    hidden=true;
  }
  await name.tap();await name.fill('fixture');await pass.tap();await pass.fill('valid123!');
  await dialog.locator('button.chat-submit').tap();await dialog.waitFor({state:'detached'});
  if(hidden){await p.getByText("This post isn't here anymore").waitFor();assert.equal(await p.locator('.fd-detail .fd-c-text').count(),0);}
  else {await p.locator('.fd-detail textarea.fd-c-text').waitFor();assert.equal(await p.locator('.fd-detail textarea.fd-c-text').evaluate(n=>document.activeElement===n),false);}
  assert.equal(new URL(p.url()).hash,'#globe/p1');
  assert.equal(calls,2);assert.equal(replyWrites,0);assert.deepEqual(errors,[]);
  await c.close();console.log(theme,'guest reply, credentials, recovery, cancellation and authenticated return pass');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
