// Profiles respond to real touch taps and direction-specific dismissal (iPhone emulation):
// repeated taps (cache path), dark/light. Local assets, mocked APIs/WebSockets only.
// MP_PLAYWRIGHT=<playwright or playwright-core> MP_BROWSER=webkit node tools/test-profile-tap-touch.cjs
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-profile-tap-touch';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4'};
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true,bio:'Hello there',createdAt:Date.now()-9e9};
other.powersOn=['heart'];
const dm={id:'swipe-dm',kind:'dm',members:[me,other],lastTs:0};
const th={id:'t1',title:'Hello',pinned:false,content:'<p>x</p>',author:'other',createdAt:Date.now()-9e4,lastActivity:Date.now()-3e3,category:'general',tags:[],excerpt:'x',replies:[]};
(async()=>{const KIND=process.env.MP_BROWSER||'webkit';const browser=await pw[KIND].launch(KIND==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']}:{});
for(const theme of ['dark','light']){
 const dev=KIND==='webkit'?pw.devices['iPhone 14']:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true};
 const c=await browser.newContext({...dev,viewport:{width:375,height:812},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});const errors=[];
 await c.addInitScript(theme=>{
  localStorage.setItem('chat_token','test-only');localStorage.setItem('mp_theme',theme);
  sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(t,...a){return String(t).startsWith('webgl')?null:get.call(this,t,...a);};
 },theme);
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hi there',ts:Date.now()-1000},{id:'m2',user:'tester',text:'my message',ts:Date.now()}],online:1,caps:{}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'}});
  if(u.pathname.startsWith('/api/avatarimg/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};
  if(u.pathname==='/api/dms')d=r.request().method()==='POST'?{ok:true,thread:dm}:{ok:true,threads:[dm]};
  else if(u.pathname==='/api/online')d={ok:true,users:[other,me,{username:'sample3'},{username:'sample4'}]};
  else if(u.pathname==='/api/dms/swipe-dm/messages')d={ok:true,thread:dm,messages:[]};
  else if(u.pathname==='/api/feed')d={ok:true,posts:[{id:'p1',author:'other',authorInfo:{username:'other'},text:'hello from the feed',media:[],createdAt:Date.now()-6e4,stars:0,starred:false,replyCount:0}],next:null};else if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:u.pathname.endsWith('/tester')?me:{...other,activeBadge:theme==='dark'?'verified':'member',verified:true}};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};else if(u.pathname==='/api/forum/categories')d={ok:true,categories:[{id:'general',name:'General'}]};else if(u.pathname==='/api/forum/threads')d={ok:true,threads:[th,{...th,id:'t2',title:'Two'}]};else if(u.pathname.startsWith('/api/forum/thread/'))d={ok:true,thread:th,replies:[]};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 const tap=el=>el.tap();
 const root=p.locator('#mp-profile-bar'),head=root.locator('.mp-profile-bar-head');
 // Dispatch a touch sequence to the real rendered surface: Playwright's touch
 // API sends native taps but only Chromium CDP supports continuous touch moves.
 const swipe=async(el,dy,dx=0)=>el.evaluate((el,{dy,dx})=>{
  const b=el.getBoundingClientRect(),x=b.left+b.width*.5,y=b.top+b.height*.5;
  const emit=(type,m)=>{
    const touch={target:el,identifier:2,clientX:x+dx*m,clientY:y+dy*m};
    const event=new Event(type,{bubbles:true,cancelable:true});
    const touches=type==='touchend'?[]:[touch];
    Object.defineProperties(event,{touches:{value:touches},targetTouches:{value:touches},changedTouches:{value:[touch]}});
    el.dispatchEvent(event);
  };
  emit('touchstart',0);emit('touchmove',.5);emit('touchmove',1);emit('touchend',1);
 },{dy,dx});
 await p.goto(ORIGIN+'/#journal');
 await p.locator('.dmx-globe-row').click();
 const globeFaces=p.locator('.dmx-room-faces .dmx-room-avatar');
 await globeFaces.nth(2).waitFor();
 assert.equal(await p.locator('.dmx-room-extra').innerText(),'+1');
 const faceRects=await globeFaces.evaluateAll(nodes=>nodes.map(e=>[e.getBoundingClientRect().x,e.getBoundingClientRect().right]));
 assert.ok(faceRects[1][0]<faceRects[0][1]&&faceRects[2][0]<faceRects[1][1]);
 await p.locator('.dmx-room-nav').screenshot({path:`${OUT}/globe-stack-${theme}.png`});
 const own=p.locator('#chat .chat-msg[data-user=tester] .chat-avatar-wrap').first();
 await own.waitFor();assert.equal(await own.getAttribute('role'),null);
 await tap(own);
 assert.equal(await root.count(),0,'own message avatar is inert');
 const peer=p.locator('#chat .chat-msg[data-user=other] .chat-avatar-click').first();
 for(let i=0;i<2;i++){
   await tap(peer);await head.waitFor();
   assert.equal(await root.getAttribute('data-dismiss-direction'),'up');
   assert.match(await root.textContent(),/other/);
   await swipe(head,90);assert.equal(await root.count(),1,'down does not dismiss chat profile');
   await swipe(head,-30);assert.equal(await root.count(),1,'sub-threshold swipe does not dismiss chat profile');
   await swipe(head,-85,110);assert.equal(await root.count(),1,'horizontal intent does not dismiss chat profile');
   if(i===0)await root.screenshot({path:`${OUT}/chat-profile-${theme}.png`});
   await swipe(head,-85);await root.waitFor({state:'detached'});
 }
 await tap(p.locator('.dmx-room-back'));
 await tap(p.locator('[data-open="swipe-dm"]'));
 const dmAvatar=p.locator('.dmx-head-avatar[data-user=other]');
 const badge=p.locator('.dmx-solo-meta > b + .dmx-solo-badge');
 const seal=badge.locator(theme==='dark'?'.chat-verified':'.chat-badge-member');
 await seal.waitFor({timeout:5000});
 assert.equal(await badge.locator('.mp-charm').count(),0,'an equipped charm does not replace the primary badge');
 assert.equal(await seal.evaluate(el=>getComputedStyle(el).position),'static');
 const metrics=await seal.evaluate(el=>{
   const a=el.getBoundingClientRect(), name=el.closest('.dmx-solo-meta').querySelector('b').getBoundingClientRect();
   const chip=el.closest('.dmx-solo-meta').querySelector('.dmx-solo-chips').getBoundingClientRect();
   return {delta: Math.abs(a.top+a.height/2-chip.top-chip.height/2), horizontal:a.left>=name.right};
 });
 assert.ok(metrics.delta<.6&&metrics.horizontal,'badge stays inline with the name and other details');
 if(theme==='light'){
  const facets=await seal.locator('svg path').evaluateAll(paths=>paths.map(el=>[getComputedStyle(el).fill,getComputedStyle(el).stroke]));
  assert.deepEqual(facets[0],['rgb(255, 224, 138)','none'],'VIP retains the gold facets without the nav icon outline');
  assert.equal(facets.at(-1)[1],'rgb(168, 100, 0)','the VIP artwork keeps only its own edge');
 }
 assert.equal(await p.evaluate(()=>MPChat.badgeFor({username:'other',activeBadge:null,verified:true,powersOn:['heart']})),'','explicit no-primary selection stays empty');
 await p.locator('.dmx-solo-head').screenshot({path:`${OUT}/solo-badge-${theme}.png`});
 assert.equal(await p.locator('.dmx-head-avatar[data-user=tester]').count(),0);
 await tap(dmAvatar);await head.waitFor();
 assert.equal(await root.getAttribute('data-dismiss-direction'),'up');
 await swipe(head,-85);await root.waitFor({state:'detached'});
 await dmAvatar.waitFor();
 await p.goto(ORIGIN+'/#globe');
 const author=p.locator('#feed-root .fd-post .fd-av').first();
 await tap(author);
 const summary=root.locator('.mp-profile-summary-open');await summary.waitFor();
 assert.equal(await root.getAttribute('data-dismiss-direction'),null);
 await swipe(summary,-85);assert.equal(await root.count(),1,'up does not dismiss dock profile');
 await swipe(summary,85);await root.waitFor({state:'detached'});
 await tap(author);await summary.waitFor();await tap(summary);
 const dmAction=root.getByRole('button',{name:'DM',exact:true});
 await dmAction.waitFor({timeout:3500});
 assert.equal(await root.getByRole('button',{name:'Whisper',exact:true}).count(),0);
 await root.screenshot({path:`${OUT}/profile-dm-${theme}.png`});
 const request=p.waitForRequest(req=>new URL(req.url()).pathname==='/api/dms'&&req.method()==='POST');
 await tap(dmAction);
 assert.deepEqual((await request).postDataJSON().members,['other']);
 await p.locator('#journal.on .dmx-head-avatar[data-user=other]').waitFor();
 assert.equal(await p.evaluate(()=>MPDM.target()),'swipe-dm');
 assert.equal(await p.locator('.chat-pm-chip:visible').count(),0,'opens a DM, not a Globe whisper');
 await root.waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({kind:KIND,theme,passed:'own avatar inert; peer taps; chat up; dock down; short and horizontal swipes ignored'}));
await c.close();}
await browser.close();})().catch(e=>{console.error(e);process.exit(1)});
