// Verify the actual Settings sheet without registering a real push endpoint.
const {chromium,devices}=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'),origin='https://misereperdue.com';
const contentTypes={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.json':'application/json'};
const iconBundle=fs.readFileSync(path.join(root,'js/ui-icon-fx.js'),'utf8');
assert.doesNotMatch(iconBundle,/AudioContext|createOscillator|\.wav|\.mp3|mp-icon-sounds/,'no icon audio engine or toggle ships');
const me={username:'fixture',numId:1,member:true,hasRecovery:true,hasPassword:true,signature:'<p>Existing signature</p>'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const theme of ['light','dark'])for(const installed of [false,true]){
  const c=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
  const requests=[],errors=[];
  await c.addInitScript(({theme,installed})=>{
   localStorage.setItem('mp_theme',theme);localStorage.setItem('chat_token','fixture');localStorage.setItem('mp-icon-sounds','on');
   sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
   Object.defineProperty(navigator,'standalone',{value:installed});
   if(installed){
    window.fixturePushPermission='granted';let sub=null;
    Object.defineProperty(Notification,'requestPermission',{value:()=>Promise.resolve(window.fixturePushPermission)});
    Object.defineProperty(navigator.serviceWorker,'ready',{value:Promise.resolve({pushManager:{
     getSubscription:async()=>sub,subscribe:async()=>sub={endpoint:'https://example.invalid/fixture',toJSON(){return {endpoint:this.endpoint,keys:{p256dh:'stub',auth:'stub'}};},unsubscribe:async()=>{sub=null;return true;}}
    }})});
   }
  },{theme,installed});
  await c.routeWebSocket(/api\.misereperdue\.com/,ws=>setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:me,messages:[],online:1,caps:{dm:1}})),30));
  await c.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin===origin){
    const f=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
    if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:contentTypes[path.extname(f)]||'application/octet-stream'});
    return r.fulfill({status:404,body:''});
   }
   if(u.hostname!=='api.misereperdue.com')return r.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
   if(r.request().method()==='POST')requests.push(u.pathname);
   return r.fulfill({json:{ok:true,user:me,ticket:'fixture',messages:[],threads:[],users:[],posts:[],notifications:[],unread:0},headers});
  });
  const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/#journal');
  await p.waitForFunction(()=>window.MPChat?.getMe()?.username==='fixture');
  await p.evaluate(()=>MPChat.openUserSheet('fixture'));
  await p.locator('.mp-profile-summary-open').waitFor();
  await p.evaluate(()=>document.querySelector('.mp-profile-bar')._edit());
  const sheet=p.locator('.mp-profile-bar .chat-sheet');
  const profile=sheet.locator('[data-settings=Profile]');
  await profile.waitFor();
  assert.equal(await sheet.locator('[data-settings="Signature"], .sig-bubble, .sig-show-row').count(),0);
  const glyphs={Profile:'person',Notifications:'bell',Account:'lock',VIP:'star'};
  for(const [section,icon] of Object.entries(glyphs)){
   const slot=sheet.locator('[data-settings="'+section+'"] > summary > .mp-set-ic');
   assert.equal(await slot.locator('svg[data-glass="'+icon+'"]').count(),1);
   assert.equal(await slot.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
   const skin=await slot.evaluate(el=>{
    const card=getComputedStyle(el.closest('details')), bubble=getComputedStyle(el.parentElement.querySelector(':scope > svg'));
    return {border:card.borderTopWidth,shadow:card.boxShadow,blur:card.backdropFilter||card.webkitBackdropFilter,fill:card.backgroundImage,radius:bubble.borderTopLeftRadius,bubble:bubble.backgroundColor};
   });
   assert.equal(skin.border,'0px');
   assert.doesNotMatch(skin.shadow,/inset/,'only an outer shadow, no card rim');
   assert.equal(skin.blur,'none');
   assert.equal(skin.fill,'none');
   assert.equal(skin.radius,'50%');
   assert.notEqual(skin.bubble,'rgba(0, 0, 0, 0)');
  }
  await profile.locator('summary').click();
  const notices=sheet.locator('[data-settings=Notifications]');
  const noticeHeading=notices.locator('summary');
  await noticeHeading.click();
  assert.equal(await notices.evaluate(el=>el.open),true);
  await noticeHeading.click();
  assert.equal(await notices.evaluate(el=>el.open),false);
  await noticeHeading.click();
  assert.equal(await notices.getByText('Icon sounds',{exact:true}).count(),0);
  const pushIcon=notices.locator('.mp-notice-icon');
  assert.equal(await pushIcon.locator('[data-glass="bell"]').count(),1);
  assert.equal(await pushIcon.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  const push=notices.getByRole('group',{name:'Push notifications',exact:true});
  if(installed){
   const off=push.getByRole('button',{name:'Off',exact:true}),on=push.getByRole('button',{name:'On',exact:true});
   const selected=p.locator('.mp-notice-segments button[aria-pressed="true"]');
   await off.click();
   assert.equal(await selected.textContent(),'Off');
   assert(!requests.includes('/api/push/unsubscribe'),'selecting the current state does not submit');
   await on.click();
   await p.locator('.mp-notice-segments:not([aria-busy]) [data-push-choice="on"][aria-pressed="true"]').waitFor();
   assert(requests.includes('/api/push/subscribe'));
   assert.equal(await selected.count(),1);
   assert((await notices.locator('.mp-notice-row strong').boundingBox()).height<25,'Push label fits on one line at iPhone width');
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-installed.png')});
   await off.click();
   await p.locator('.mp-notice-segments:not([aria-busy]) [data-push-choice="off"][aria-pressed="true"]').waitFor();
   assert(requests.includes('/api/push/unsubscribe'));
   await p.evaluate(()=>window.fixturePushPermission='denied');await on.click();
   await notices.getByText('Allow notifications in device settings.',{exact:true}).waitFor();
   assert.equal(await selected.textContent(),'Off');
   assert.equal(await selected.count(),1);
  }else{
   assert.equal(await push.count(),0);
   await notices.getByText('Add to Home Screen, then open.',{exact:true}).waitFor();
   assert(!requests.some(x=>x.startsWith('/api/push/')));
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-browser.png')});
  }
  assert.equal(await notices.locator('.mp-notice-row').count(),1);
  if(installed&&theme==='light'){
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.evaluate(()=>{
    const b=document.createElement('button');
    b.id='fixture-glass-motion'; b.type='button';
    b.style.cssText='position:fixed;top:4px;left:4px;width:44px;height:44px;z-index:2147483647';
    b.innerHTML=MPGlassIcon('bell');document.body.appendChild(b);
   });
   const tap=p.locator('#fixture-glass-motion');
   await tap.click();
   await tap.locator('svg [data-rig-layer]').first().waitFor({state:'attached'});
   await tap.locator('svg > use').waitFor({state:'attached'});
   await p.emulateMedia({reducedMotion:'reduce'});
   await tap.click();
   assert.equal(await tap.locator('svg [data-rig-layer]').count(),0);
  }
  assert.deepEqual(errors,[]);
  await c.close();
 }
 console.log('Notification settings: both themes, Home Screen guidance, push toggling and errors; no Signature editor or icon-sounds toggle');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
