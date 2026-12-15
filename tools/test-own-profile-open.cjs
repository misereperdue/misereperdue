// Own profile opens from the dock with a slow public profile endpoint.
// Real touch taps, local assets, mocked APIs and WebSockets.
// MP_PLAYWRIGHT=<playwright or playwright-core> MP_BROWSER=webkit node tools/test-own-profile-open.cjs
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-profile-tap-touch';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4'};
const me={username:'tester',numId:42,points:4,hasRecovery:true,hasPassword:true,member:true,owner:true,bio:'Signed-in profile bio',hasAvatarImg:true,avatarV:3,createdAt:Date.now()-9e9,powers:['hat','halo','sphere'],powersOn:['hat'],powerSettings:{hat:{style:'beanie'}}},other={username:'other',points:12,member:true,bio:'Hello there',createdAt:Date.now()-9e9};
(async()=>{const KIND=process.env.MP_BROWSER||'webkit';const browser=await pw[KIND].launch(KIND==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']}:{});
for(const theme of ['dark','light']){
 const dev=KIND==='webkit'?pw.devices['iPhone 14']:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true};
 const c=await browser.newContext({...dev,viewport:{width:375,height:812},colorScheme:theme,reducedMotion:KIND==='webkit'?'reduce':'no-preference',serviceWorkers:'block'});const errors=[];let ownRequests=0;
 await c.addInitScript(theme=>{
  localStorage.setItem('chat_token','test-only');localStorage.setItem('mp_theme',theme);localStorage.setItem('mp-dock-state','me');
  document.addEventListener('click',e=>{if(e.target.closest('#mp-dock .nv-me')){window.openAt=performance.now();window.fullAt=null;}},true);
  new MutationObserver(()=>{
    const card=document.querySelector('#mp-profile-bar[data-phase=full]');
    if(window.openAt==null||window.fullAt!=null||!card)return;
    window.fullAt=performance.now();
    window.profileMotion={
      height:card.parentElement.offsetHeight,
      frames:card.parentElement.getAnimations().flatMap(a=>a.effect.getKeyframes())
    };
  }).observe(document,{childList:true,subtree:true});
  sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(t,...a){return String(t).startsWith('webgl')?null:get.call(this,t,...a);};
 },theme);
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hi there',ts:Date.now()-1000},{id:'m2',user:'tester',text:'my message',ts:Date.now()}],online:1,caps:{}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'}});
  if(u.pathname.startsWith('/api/avatarimg/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};
  if(u.pathname==='/api/me')d={ok:true,user:me};
  if(u.pathname==='/api/user/tester'){++ownRequests;await new Promise(r=>setTimeout(r,450));d={ok:true,user:me};}
  if(u.pathname==='/api/ws-ticket')d={ok:true,ticket:'fixture'};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(ORIGIN+'/#journal');
 await p.waitForFunction(()=>window.MPChat?.getMe()?.username==='tester');
 const meDock=p.locator('#mp-dock .nv-me');
 const card=p.locator('#mp-profile-bar[data-phase=full]');
 await meDock.tap();
 await card.waitFor({timeout:3000});
 const tapToMount=await p.evaluate(()=>Math.round(window.fullAt-window.openAt));
 console.log({kind:KIND,theme,tapToMount,ownRequests});
 if(!process.env.MP_CAPTURE_BASELINE){
   assert.equal(ownRequests,0,'must not wait for or duplicate-render from the public endpoint');
   assert.ok(tapToMount<350,'mount should not be gated on the slow public endpoint');
   const motion=await p.evaluate(()=>window.profileMotion);
   if(KIND==='chromium')assert.ok(motion.frames.some(k=>k.clipPath?.startsWith('inset(')),'the sheet reveals from the dock');
   assert.ok(motion.frames.every(k=>!('height'in k)),'the dock must not animate layout height');
   await p.waitForTimeout(400);
   assert.equal(await card.evaluate(e=>e.parentElement.offsetHeight),motion.height,'the sheet has its final layout from its first frame');
 }
 await card.getByText('Signed-in profile bio').waitFor();
 await card.getByRole('button',{name:'Dashboard'}).waitFor();
 await card.getByRole('button',{name:'Sign out'}).waitFor();
 await card.screenshot({path:`${OUT}/own-profile-${theme}.png`});
 await card.getByRole('button',{name:'Settings'}).tap();
 await p.locator('#mp-profile-bar[data-phase=edit]').waitFor();
 await p.locator('#mp-profile-bar').getByRole('button',{name:'Back',exact:true}).tap();
 await card.waitFor();
 await card.getByRole('button',{name:'Close profile'}).tap();
 await card.waitFor({state:'detached'});
 await meDock.tap();
 await card.waitFor({timeout:3000});
 if(!process.env.MP_CAPTURE_BASELINE)assert.equal(ownRequests,0,'reopen stays local');
 assert.deepEqual(errors,[]);
await c.close();}
await browser.close();})().catch(e=>{console.error(e);process.exit(1)});
