// Full-site mock of the mobile chat avatar long-press. No real API calls.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-avatar-menu-shots';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif'};
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const webkit=process.env.MP_ENGINE==='webkit';const browser=webkit ? await pw.webkit.launch() : await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const desktop=!!process.env.MP_DESKTOP, reduce=!!process.env.MP_REDUCE, width=desktop?960:390;
 const c=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:2,hasTouch:!desktop,isMobile:!desktop,reducedMotion:reduce?'reduce':'no-preference',colorScheme:process.env.MP_THEME||'dark',serviceWorkers:'block'});const errors=[];
 await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');window.__shared=[];navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve();};});
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hello there',ts:Date.now()-5000},{id:'m2',user:'tester',text:'mine',ts:Date.now()-2000}],online:1,caps:{private:true}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname.startsWith('/api/avatarimg/')||u.pathname.startsWith('/api/media/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};
  if(u.pathname==='/api/feed')d={ok:true,posts:[{id:'p1',author:'other',authorInfo:{username:'other'},text:'a photo',media:['m1'],createdAt:Date.now()-6e4,stars:0,starred:false,replyCount:0}],next:null};
  else if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/social')d={ok:true,isFollowing:false,followers:1,following:2};else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:other};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});

 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));const cdp=webkit?null:await c.newCDPSession(p);
 let touchX=0,touchY=0;
 const touch=(type,x,y)=>cdp?cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]}):p.evaluate(([type,x,y])=>{
  const event=new Event(type.toLowerCase(),{bubbles:true,cancelable:true});
  const changed=[{clientX:x,clientY:y,identifier:0}];
  Object.defineProperties(event,{touches:{value:type==='touchEnd'?[]:changed},changedTouches:{value:changed}});
  if(type==='touchStart')window.__mpAvatarTouchNode=document.elementFromPoint(x,y);
  window.__mpAvatarTouchNode.dispatchEvent(event);
 },[type,touchX=x??touchX,touchY=y??touchY]);

 await p.goto(ORIGIN+'/#journal');await p.locator('.dmx-globe-row')[desktop?'click':'tap']();
 const avatar=p.locator('#chat .chat-msg[data-id=m1] .chat-avatar-click').first(),menu=p.getByRole('menu').and(p.locator('.mp-avatar-menu'));
 await avatar.waitFor();await p.waitForTimeout(500);
 async function hold(){
  const b=await avatar.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
  if(desktop){await p.mouse.move(x,y);await p.mouse.down();}else await touch('touchStart',x,y);
  await p.waitForTimeout(505);
  assert.equal(await p.locator('.mp-avatar-menu').evaluate(e=>getComputedStyle(e).animationName),reduce?'none':'mp-avatar-menu-in');
  if(desktop)await p.mouse.up();else await touch('touchEnd');
  await menu.waitFor();
 }
 await hold();
 const buttons=menu.getByRole('menuitem');
 assert.deepEqual(await buttons.allTextContents(),['DM','Whisper','Hide']);
 assert.equal(await menu.locator('[role=separator],.chat-pmenu-sep').count(),0);
 assert.equal(await p.locator('.chat-react-layer').count(),0);
 await menu.evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));
 const m=await menu.boundingBox();assert.ok(m.width<=145&&m.x>=7&&m.x+m.width<=width-7);
 assert.ok(await menu.evaluate(e=>{const css=getComputedStyle(e);return css.getPropertyValue('--menu-frost').trim() && css.backgroundColor!=='rgba(0, 0, 0, 0)' && (css.backdropFilter||css.webkitBackdropFilter||'').includes('blur');}),'translucent frost uses backdrop blur');
 for(const button of await buttons.all()){
  assert.ok((await button.evaluate(e=>e.offsetHeight))>=44);
  const icon=await button.locator('svg').boundingBox();
  assert.equal(Math.round(icon.width),32,'aligned icon tile');
 }
 if(desktop){
  const first=buttons.first(), next=buttons.nth(1);
  await first.hover();await p.waitForTimeout(130);
  const colour=e=>getComputedStyle(e).backgroundColor;
  assert.notEqual(await first.evaluate(colour),await next.evaluate(colour),'only the hovered row is softly highlighted');
  const b=await menu.boundingBox();await p.mouse.move(b.x+b.width+20,b.y+10);await p.waitForTimeout(130);
  await first.evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));
  assert.match(await first.evaluate(colour),/, 0\)$/,'hover tint clears on exit');
 }
 await p.screenshot({path:OUT+'/'+(desktop?'desktop-':'mobile-')+(process.env.MP_THEME||'dark')+'.png'});
 await p.keyboard.press('Escape');
 const closing=p.locator('.mp-avatar-menu.is-out');
 if(!reduce){
  assert.equal(await closing.evaluate(e=>getComputedStyle(e).animationName),'mp-avatar-menu-out');
  assert.equal(await closing.evaluate(e=>e.inert&&getComputedStyle(e).pointerEvents==='none'),true);
 }
 await p.locator('.mp-avatar-menu').waitFor({state:'detached'});
 await hold();
 await menu.getByRole('menuitem',{name:'Hide'})[desktop?'click':'tap']();
 await menu.waitFor({state:'detached'});await avatar.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
 console.log('chat avatar hold menu: title/actions, compact bounds, no separators, Escape and Hide');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
