// Verify the actual Settings sheet without registering a real push endpoint.
const pw=require('playwright'),{devices}=pw, assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'),origin='https://misereperdue.com';
const contentTypes={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.json':'application/json'};
const iconBundle=fs.readFileSync(path.join(root,'js/ui-icon-fx.js'),'utf8');
assert.doesNotMatch(iconBundle,/AudioContext|createOscillator|\.wav|\.mp3|mp-icon-sounds/,'no icon audio engine or toggle ships');
const me={username:'fixture',numId:1,member:true,hasRecovery:true,hasPassword:true,signature:'<p>Existing signature</p>'};
(async()=>{
 const engine=process.env.MP_BROWSER||'chromium'; const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}:{executablePath:process.env.MP_WEBKIT_PATH});
 try{
 for(const theme of ['light','dark'])for(const installed of [false,true]){
  const c=await browser.newContext({...devices['iPhone 13'],viewport:{width:installed&&theme==='dark'?375:320,height:812},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
  const requests=[],errors=[], categories={chat:true,globe:true,purchases:true,gifts:true,fm:true}; let rejectNext=false;
  await c.addInitScript(({theme,installed})=>{
   localStorage.setItem('mp_theme',theme);localStorage.setItem('chat_token','fixture');localStorage.setItem('mp-icon-sounds','on');
   sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
   Object.defineProperty(navigator,'standalone',{value:installed});
   if(installed){
    window.fixturePushPermission='granted';let sub=null;
    window.loseSubscription=()=>{sub=null;};
    if(!('PushManager' in window))Object.defineProperty(window,'PushManager',{value:function FixturePushManager(){}});
    if(!('Notification' in window))Object.defineProperty(window,'Notification',{value:function FixtureNotification(){}});
    if(!navigator.serviceWorker)Object.defineProperty(navigator,'serviceWorker',{value:{}});
    Object.defineProperty(Notification,'permission',{configurable:true,get:()=>window.fixturePushPermission});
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
   if(u.pathname==='/api/push/preferences'){
    if(r.request().method()==='POST'){
     if(rejectNext){rejectNext=false;return r.fulfill({status:503,json:{ok:false},headers});}
     const {category,enabled}=r.request().postDataJSON();
     assert.ok(Object.hasOwn(categories,category));
     categories[category]=enabled;
    }
    return r.fulfill({json:{ok:true,categories},headers});
   }
   return r.fulfill({json:{ok:true,user:me,ticket:'fixture',messages:[],threads:[],users:[],posts:[],notifications:[],unread:0},headers});
  });
  const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/#journal');
  await p.waitForFunction(()=>window.MPChat?.getMe()?.username==='fixture');
  const title=p.getByRole('heading',{name:'Chats',exact:true,level:2});
  await title.waitFor();
  assert.equal(await title.textContent(),'Chats');
  assert.equal(await title.locator('img,svg').count(),0);
  const brand=await title.evaluate(h=>{
   const row=h.closest('.dmx-inbox-h'),newButton=row.querySelector('.dmx-new');
   const a=h.getBoundingClientRect(),b=newButton.getBoundingClientRect(),c=row.getBoundingClientRect();
   return {font:getComputedStyle(h).fontSize,rowHeight:c.height,gap:b.left-a.right};
  });
  assert.equal(brand.font,'28px');
  assert.ok(brand.rowHeight===52&&brand.gap>0,JSON.stringify(brand));
  assert.ok(await p.getByRole('button',{name:'New message',exact:true}).isVisible());
  if(process.env.MP_SHOTS&&installed)await p.locator('.dmx-inbox').screenshot({path:path.join(process.env.MP_SHOTS,theme+'-inbox.png')});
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
  const push=notices.getByRole('switch',{name:'Push (iOS)',exact:true});
  const tiles=notices.getByRole('group',{name:'Push categories'});
  if(installed){
   await push.waitFor();
   assert.equal(await tiles.count(),0,'only revealed after subscription');
   assert.equal(await push.getAttribute('aria-checked'),'false');
   assert.ok(await push.evaluate(e=>e.classList.contains('pw-switch') && e.offsetWidth===46 && e.offsetHeight===28));
   assert.equal(await push.locator('i').count(),1);
   assert(!requests.includes('/api/push/unsubscribe'));
   await push.click();
   await p.locator('.mp-notice-switch:not([aria-busy])[aria-checked="true"]').waitFor().catch(async e=>{
    throw new Error(await notices.locator('.mp-notice-error').textContent()+' '+JSON.stringify(requests)+' '+e.message);
   });
   assert(requests.includes('/api/push/subscribe'));
   const renewed=p.waitForRequest(r=>r.method()==='POST'&&r.url().endsWith('/api/push/subscribe'),{timeout:5000});
   await p.evaluate(()=>{loseSubscription();window.dispatchEvent(new Event('online'));});
   await renewed;
   assert.equal(await push.locator('i').evaluate(e=>getComputedStyle(e).transform),'matrix(1, 0, 0, 1, 18, 0)');
   assert((await notices.locator('.mp-notice-row strong').boundingBox()).height<25,'Push label fits on one line at iPhone width');
   await tiles.waitFor();
   assert.equal(await tiles.locator('button').first().evaluate(e=>getComputedStyle(e).animationName),'none','reduced motion skips the tile animation');
   const labels=['Chat','Globe','Purchases','Gifts','fm'];
   assert.deepEqual(await tiles.getByRole('button').allTextContents(),labels);
   const chat=tiles.getByRole('button',{name:'Chat',exact:true});
   const onFill=await chat.evaluate(e=>getComputedStyle(e).backgroundColor);
   const a=await chat.boundingBox();
   assert.ok(a.width>=44&&a.height>=44);
   const look=await tiles.evaluate(e=>{
    const all=[...e.children], ds=all.map(b=>b.querySelector('svg[data-glass]')?.dataset.glass);
    const boxes=all.map(b=>({x:b.offsetLeft,y:b.offsetTop,w:b.clientWidth,h:b.clientHeight}));
    const fits=all.every(b=>{
     const row=b.getBoundingClientRect(),check=b.querySelector('.mp-push-category-check').getBoundingClientRect(),label=b.querySelector('span').getBoundingClientRect();
     return Math.abs((check.top+check.height/2)-(row.top+row.height/2))<1 && label.right<=check.left-2 && check.right<=row.right-5 && b.querySelector('span').scrollWidth<=b.querySelector('span').clientWidth+1;
    });
    return {ds,boxes,fits,columns:getComputedStyle(e).gridTemplateColumns.split(' ').length,borders:all.map(b=>getComputedStyle(b).borderTopWidth)};
   });
   assert.deepEqual(look.ds,['message','globe','shop-bag','star','music-note-2']);
   assert.equal(look.columns,2);
   const details=await tiles.evaluate(e=>{
    const toggle=e.previousElementSibling.getBoundingClientRect();
    const tile=e.querySelector('button').getBoundingClientRect();
    const globe=e.querySelector('[data-glass="globe"]'), c=getComputedStyle(globe);
    const tick=e.querySelector('.mp-push-category-check');
    return {gap:tile.top-toggle.bottom,land:c.getPropertyValue('--mp-jigg-metal').trim(),sea:c.getPropertyValue('--mp-jigg-face').trim(),round:tick.querySelector('path').getAttribute('stroke-linecap'),tileRadius:getComputedStyle(e.querySelector('button')).borderRadius,badgeRadius:getComputedStyle(tick).borderRadius,badgeBackground:getComputedStyle(tick).backgroundColor};
   });
   assert.ok(details.gap>=4&&details.gap<=10,JSON.stringify(details));
   assert.equal(details.round,'round');
   assert.equal(details.tileRadius,'16px');
   assert.equal(details.badgeRadius,'50%');
   assert.notEqual(details.badgeBackground,'rgba(0, 0, 0, 0)');
   assert.deepEqual([details.land,details.sea],theme==='light'?['#243e60','#b3cbe2']:['#ebf6ff','#6b99c4']);
   assert.ok(look.fits,'category labels and checks fit inside the tiles: '+JSON.stringify(look.boxes));
   assert.deepEqual(look.borders,['0px','0px','0px','0px','0px']);
   assert.equal(look.boxes[0].y,look.boxes[1].y);
   assert.equal(look.boxes[2].y,look.boxes[3].y);
   assert.ok(look.boxes[2].y>look.boxes[0].y&&look.boxes[4].y>look.boxes[2].y);
   if(process.env.MP_SHOTS)await notices.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-push-grid.png')});
   await chat.click();
   await p.locator('[data-push-category="chat"][aria-pressed="false"]').waitFor();
   assert.equal(categories.chat,false);
   assert.notEqual(await chat.evaluate(e=>getComputedStyle(e).backgroundColor),onFill);
   rejectNext=true;
   await chat.click();
   await notices.getByText('Couldn’t save this push category.').waitFor();
   assert.equal(await chat.getAttribute('aria-pressed'),'false');
   assert.equal(categories.chat,false);

   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-installed.png')});
   await push.click();
   await p.locator('.mp-notice-switch:not([aria-busy])[aria-checked="false"]').waitFor();
   assert(requests.includes('/api/push/unsubscribe'));
   await tiles.waitFor({state:'hidden'});
   await push.click();
   await tiles.waitFor();
   assert.equal(await chat.getAttribute('aria-pressed'),'false','preferences survive master disable and resubscribe');
   await push.click();
   await p.locator('.mp-notice-switch:not([aria-busy])[aria-checked="false"]').waitFor();
   await p.evaluate(()=>window.fixturePushPermission='denied');await push.click();
   await notices.getByText('Allow notifications in device settings.',{exact:true}).waitFor();
   assert.equal(await push.getAttribute('aria-checked'),'false');
  }else{
   assert.equal(await push.count(),0);
   assert.equal(await tiles.count(),0);
   await notices.getByText('Add to Home Screen, then open.',{exact:true}).waitFor();
   assert(!requests.some(x=>x.startsWith('/api/push/')));
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-browser.png')});
  }
  assert.equal(await notices.locator('.mp-notice-row').count(),1);
  if(installed){
   const accordion=await notices.evaluate(async el=>{
    const content=el.querySelector('.mp-settings-content'), summary=el.querySelector('summary');
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    summary.click();await frame();
    const reduced=getComputedStyle(content).animationName;
    return {reduced,closed:!el.open};
   });
   assert.deepEqual(accordion,{reduced:'none',closed:true});
   await p.emulateMedia({reducedMotion:'no-preference'});
   const motion=await notices.evaluate(async el=>{
    const panel=el.closest('.mp-profile-bar').parentElement;
    const content=el.querySelector('.mp-settings-content'), summary=el.querySelector('summary');
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const tracks=node=>node.getAnimations().filter(a=>a.effect.getKeyframes().some(k=>'height' in k));
    const height=()=>el.offsetHeight;
    function at(f){const a=tracks(el)[0];a.pause();a.currentTime=a.effect.getTiming().duration*f;return height();}
    async function finish(){tracks(el)[0].finish();await frame();await frame();}
    const collapsed=height();
    summary.click();
    const opened=el.open, openStart=height(), openMid=at(.4);
    await finish();
    const openFull=height();
    summary.click();
    const closing=el.open&&el.classList.contains('is-closing')&&content.inert;
    const closeMid=at(.4), outerTracks=tracks(panel).length;
    summary.click();
    const reopened=el.open&&!el.classList.contains('is-closing')&&!content.inert;
    await finish();
    summary.click();
    await finish();
    return {opened,closing,reopened,closed:!el.open,collapsed,openStart,openMid,openFull,closeMid,outerTracks};
   });
   assert.ok(motion.opened&&motion.closing&&motion.reopened&&motion.closed,JSON.stringify(motion));
   assert.ok(Math.abs(motion.openStart-motion.collapsed)<4&&motion.openMid>motion.collapsed&&motion.openMid<motion.openFull,JSON.stringify(motion));
   assert.ok(motion.closeMid>motion.collapsed&&motion.closeMid<motion.openFull&&motion.outerTracks===0,JSON.stringify(motion));
   await p.emulateMedia({reducedMotion:'reduce'});
   await noticeHeading.click();
  }
  if(installed){
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.evaluate(()=>{
    window.pushTileStarts=[];
    document.addEventListener('animationstart',e=>{
     if(e.animationName==='mp-push-tile-in')window.pushTileStarts.push(e.target.dataset.pushCategory);
    });
    window.fixturePushPermission='granted';
   });
   await push.click();
   await tiles.waitFor();
   await p.waitForFunction(()=>window.pushTileStarts.length===5,undefined,{timeout:1500});
   assert.deepEqual(await p.evaluate(()=>window.pushTileStarts),['chat','globe','purchases','gifts','fm']);
   assert.equal(await tiles.locator('button').first().evaluate(el=>getComputedStyle(el).animationDuration),'0.42s');
   assert.deepEqual(await tiles.locator('button').evaluateAll(els=>els.map(el=>getComputedStyle(el).animationDelay)),
    ['0s','0s','0.065s','0.065s','0.13s']);
   await tiles.getByRole('button',{name:'Chat',exact:true}).click();
   await tiles.getByRole('button',{name:'Chat',exact:true,pressed:true}).waitFor();
   assert.equal(await p.evaluate(()=>window.pushTileStarts.length),5,'editing a category does not replay the reveal');
   await push.click();
   await tiles.waitFor({state:'hidden'});
  }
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
