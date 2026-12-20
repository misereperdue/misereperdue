// Full-site fixture: ordinary member, local mocked endpoints, no production writes.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com';
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif'};
let revisedFeed=false;
const size=+(process.env.MP_HEAVY_DM||70),end=Date.now();
const dmFixture=Array.from({length:size},(_,i)=>({id:'dm-'+(i+1),text:'Fixture '+i+' '+(i%3===0?'Longer text '.repeat(9):'short reply'),user:i%2?'tester':'other',ts:end-(size-i)*60000,...(size>20&&i%6===0?{media:{id:'fixture-'+i,kind:'image'}}:{})}));
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const webkit=process.env.MP_ENGINE==='webkit';const browser=webkit ? await pw.webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}) : await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const installed=!!process.env.MP_STANDALONE;
 const c=await browser.newContext({viewport:{width:installed?375:390,height:844},reducedMotion:process.env.MP_REDUCE?'reduce':'no-preference',deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});const errors=[],reacts=[];
 await c.addInitScript(installed=>{
 window.__backMotions=[];
 window.__olderBatches=[];
 document.addEventListener("mp-chat-older-dm",e=>window.__olderBatches.push({at:performance.now(),closing:!!window.__backMotions.some(x=>x.a.id==="dm-swipe-release"&&x.a.playState==="running"),thread:e.detail}));
 window.__inboxSync=[];
 const now=Date.now, fetcher=window.fetch;
 Date.now=()=>now()+(window.__staleInbox||0);
 window.fetch=function(url,...args){
   if(window.__staleInbox && String(url).endsWith('/api/dms')){
     const inbound=window.__backMotions.find(x=>x.a.id==='dm-chat-return');
     window.__inboxSync.push({at:performance.now(),inbound:inbound?.at??null});
   }
   return fetcher.call(this,url,...args);
 };
 const animate=Element.prototype.animate;
 Element.prototype.animate=function(...args){
   const a=animate.apply(this,args);
   if(this.matches('#chat .chat-msgs,#chat .chat-msgs > *,#chat .dmx-inbox,#mp-dock'))window.__backMotions.push({a,at:performance.now(),node:this,wasRow:this.matches('.chat-msgs > *'),flow:this.inert && getComputedStyle(this).position!=="fixed" && this.style.opacity!=="0",top:this.inert?this.getBoundingClientRect().top:null,staged:this.inert,chatActive:!!document.querySelector('#chat:is(.dmx-room,.dmx-thread)'),scroll:scrollY});
   return a;
 };
if(installed)Object.defineProperty(navigator,'standalone',{get:()=>true});localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');window.__shared=[];navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve();};},installed);
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hello there',ts:Date.now()-5000},{id:'m2',user:'tester',text:'mine',ts:Date.now()-2000}],online:1,caps:{}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(installed && u.pathname==='/css/site.css'){
    const body=fs.readFileSync(f,'utf8').replace(/env\(safe-area-inset-top[^)]*\)/g,'59px');
    return r.fulfill({body,contentType:'text/css'});
  }
  if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname.startsWith('/api/avatarimg/')||u.pathname.startsWith('/api/media/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};if(u.pathname==='/api/react'){reacts.push(r.request().postDataJSON());}
  if(u.pathname==='/api/feed/post/p1')d={ok:true,post:{id:'p1',author:'other',authorInfo:other,text:'Open post',createdAt:Date.now(),replies:[],stars:2,replyCount:3}};
  else if((process.env.MP_POST_RETURN || process.env.MP_GLOBE_ENTRY) && u.pathname==='/api/feed')d={ok:true,posts:revisedFeed?[{id:'p72',author:'other',authorInfo:other,text:'Fresh Globe post',createdAt:Date.now(),stars:0,replyCount:0}]:Array.from({length:60},(_,i)=>({id:'p'+(i+1),author:'other',authorInfo:other,text:'Post '+(i+1),...(process.env.MP_GLOBE_ENTRY && i===0?{media:['hero-photo']}:{}),createdAt:Date.now()-60000*i,stars:0,replyCount:0}))};
  else if(u.pathname==='/api/feed')d={ok:true,posts:[{id:'p1',author:'other',authorInfo:{username:'other'},text:'a photo',media:['m1'],createdAt:Date.now()-6e4,stars:0,starred:false,replyCount:0}],next:null};
  else if(u.pathname==='/api/dms')d={ok:true,threads:[{id:'test-dm',kind:'dm',members:[me,other]}]};
  else if(u.pathname==='/api/dms/test-dm/messages')d={ok:true,thread:{id:'test-dm',kind:'dm',members:[me,other]},messages:dmFixture};
  else if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/social')d={ok:true,isFollowing:false,followers:1,following:2};else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:other};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});

 const p=await c.newPage();p.setDefaultTimeout(14000);p.on('pageerror',e=>errors.push(e.message));const cdp=webkit?null:await c.newCDPSession(p);
 let touchX=0,touchY=0;
 const touch=(type,x,y)=>cdp?cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]}):p.evaluate(([type,x,y])=>{
  const event=new Event(type.toLowerCase(),{bubbles:true,cancelable:true});
  const changed=[{clientX:x,clientY:y,identifier:0}];
  Object.defineProperties(event,{touches:{value:type==='touchEnd'?[]:changed},changedTouches:{value:changed}});
  if(type==='touchStart')window.__mpTestTouchTarget=document.elementFromPoint(x,y);
  window.__mpTestTouchTarget.dispatchEvent(event);
 },[type,touchX=x??touchX,touchY=y??touchY]);

 const active=()=>p.locator('main.page > .panel.on').getAttribute('id');
 async function swipe(x,y,dx,dy){
  await touch('touchStart',x,y);
  for(let i=1;i<=7;i++)await touch('touchMove',x+dx*i/7,y+dy*i/7);
  await touch('touchEnd');
  const motion = await p.evaluate(()=>{
   const animates=e=>e.getAnimations().some(a=>a.effect.getKeyframes().some(f=>f.translate));
   return {content:[...document.querySelectorAll('main.page > .panel.on :is(.fd-pull-body,.dmx-inbox-rows)')].some(animates),tabs:[...document.querySelectorAll('.dmx-inbox-filters,.fd-tabs')].some(animates)};
  });
  await p.waitForTimeout(400);
  return motion;
 }
 async function chats(expected) {
  assert.equal(await active(),'journal');
  assert.equal(await p.locator('.dmx-inbox-filters [aria-pressed=true]').getAttribute('data-filter'),expected);
 }
 async function globe(expected) {
  assert.equal(await active(),'forum');
  assert.equal(await p.locator('.fd-tabs').getAttribute('data-active'),expected);
 }
 await p.goto(ORIGIN+'/#journal');await p.evaluate(theme=>{if(theme)document.documentElement.dataset.theme=theme;},process.env.MP_THEME);await p.locator('.dmx-inbox-filters').waitFor();
 await p.locator('html.mp-show-splash,html.mp-loading').waitFor({state:'detached'});
 await p.waitForFunction(()=>!document.elementFromPoint(200,435)?.closest('#mp-splash'));
 assert.equal(await p.evaluate(()=>!!navigator.standalone),installed);
 await chats('all');
 async function checkInset(selector,min){
   if(!installed)return;
   const rect=await p.locator(selector).first().boundingBox();
   assert.ok(rect?.y>=min,selector+' below Island fade '+JSON.stringify(rect));
 }
 await checkInset('.dmx-inbox-h',88);
 assert.ok(size>=60,'run this fixture with a long DM');
 const id='test-dm';
 const open=async()=>{
   await p.locator('[data-open="'+id+'"]').tap();
   await p.locator('#chat.dmx-thread .chat-msg[data-dm="'+id+'"][data-id="dm-'+size+'"]').waitFor({state:'attached'});
   await p.waitForFunction(()=>!document.querySelector('.dmx-history-skeleton'));
   await p.waitForTimeout(420);
 };
 await open();
 await p.evaluate(()=>{window.__olderBatches=[];window.__backMotions=[];MPChat.scrollToLatest(true);});
 const lastMine=dmFixture.findLast(m=>m.user===me.username);
 const outgoing=await p.evaluate(async ({id,ts,last})=>{
   document.querySelector('.dmx-head [data-act=back]').click();
   // Sample at receipt delivery. Two software-rendered frames can outlast
   // the entire animation, so also check the receipt after those paints.
   const closing=MPDM.isReturning();
   document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_read',threadId:id,user:'other',seenThrough:ts}}));
   const visible=()=>!!document.querySelector('[data-id="'+last+'"] .dmx-receipt');
   const changedDuringBack=visible();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   return {
     closing,
     receipt:changedDuringBack || visible(),
     remembered:MPDM.state.reads[id]?.other===ts
   };
 },{id,ts:lastMine.ts,last:lastMine.id});
 assert.deepEqual(outgoing,{closing:true,receipt:false,remembered:true},
   'receipts arriving during Back are remembered without changing the outgoing timeline');
 await p.locator('#chat.dmx-on:not(.dmx-thread) .dmx-inbox:not([inert])').waitFor();
 const outcome=await p.evaluate(()=>({
   transitions:window.__backMotions.filter(x=>x.a.id==='dm-swipe-release'||x.a.id==='dm-chat-return').map(x=>x.a.effect.getTiming().duration),
   older:window.__olderBatches
 }));
 assert.deepEqual(outcome.transitions,[340,340],'the original overlapping motion still plays in full');
 assert.deepEqual(outcome.older,[],'handoff to inbox scroll is not a request to prepend old messages');
 await open();
 await p.locator('[data-id="'+lastMine.id+'"] .dmx-receipt').waitFor();
 await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await p.waitForFunction(()=>window.__olderBatches.some(x=>!x.closing));
 // Use the Home Screen back gesture on a populated transcript, not the
 // header button: an offscreen history must never become a moving surface.
 if(installed){
   await p.evaluate(()=>{
     window.__backMotions=[];window.__olderBatches=[];
     // Warm caches can share one list across multiple rooms. Hidden items
     // interleaved with the active lane must not trip the geometry search.
     const list=document.querySelector('#chat .chat-msgs');
     for(const row of Array.from(list.children)){
       const hidden=document.createElement('div');
       hidden.className='chat-msg';hidden.dataset.dm='different-thread';
       list.insertBefore(hidden,row.nextSibling);
     }
   });
   await p.locator('#chat .dmx-inbox[inert][data-swipe-warming]').waitFor({state:'attached',timeout:2500});
   const range=await p.evaluate(()=>{
     const root=document.scrollingElement, inbox=document.querySelector('[data-swipe-warming]');
     const before=root.scrollHeight;
     inbox.style.minHeight=(before+innerHeight*2)+'px';
     const after=root.scrollHeight;
     inbox.style.removeProperty('min-height');
     return {before,after};
   });
   assert.equal(range.after,range.before,'a tall preloaded inbox cannot change the chat scroll range');
   await touch('touchStart',6,410);
   for(const x of [24,43,65,89,112])await touch('touchMove',x,410);
   await p.waitForTimeout(50);
   const drag=await p.evaluate(()=>{
     const list=document.querySelector('#chat .chat-msgs');
     return {parent:list.style.translate,rows:list.querySelectorAll(':scope > [data-dm="test-dm"]').length,scroll:scrollY,warmed:!!document.querySelector('#chat .dmx-inbox[inert][data-swipe-warming]'),
       moving:[...list.children].filter(n=>parseFloat(n.style.translate)>0).length};
   });
   assert.equal(drag.parent,'','long history must stay out of the drag layer');
   assert.equal(drag.warmed,true,'the inbox must be mounted inert/offscreen before finger-up');
   assert.ok(drag.moving>0&&drag.moving<drag.rows/2,JSON.stringify(drag));
   await touch('touchEnd');
   await p.locator('.dmx-inbox:not([inert])').waitFor();
   const release=await p.evaluate(()=>{
     const outgoing=window.__backMotions.filter(x=>x.a.id==='dm-swipe-release'||x.a.id==='dm-swipe-release-row');
     const inbox=window.__backMotions.find(x=>x.a.id==='dm-chat-return');
     const dock=window.__backMotions.find(x=>x.a.id==='dm-chat-return-dock');
     return {dock:!!dock, dockInert:dock?.staged, dockReal:dock?.node===document.getElementById('mp-dock'),
       dockSettled:!document.getElementById('mp-dock').inert, dockDuration:dock?.a.effect.getTiming().duration,dockDelay:dock?.a.effect.getKeyframes()[1].offset,n:outgoing.length,rows:outgoing.every(x=>x.wasRow),
       from:parseFloat(outgoing[0]?.a.effect.getKeyframes()[0].translate),
       scroll:outgoing[0]?.scroll,
       duration:outgoing[0]?.a.effect.getTiming().duration,
       drift:Math.abs(inbox.top-inbox.node.getBoundingClientRect().top)};
   });
   assert.deepEqual([release.dock,release.dockInert,release.dockReal,release.dockSettled,release.dockDuration,release.dockDelay],
     [true,true,true,true,340,.56],'the real dock fades in during the existing handoff and is inert only until commit');
   assert.equal(release.n,drag.moving,'only the dragged rows should animate on release');
   assert.equal(release.rows,true);
   assert.equal(release.scroll,drag.scroll,'do not jump the document to inbox scroll before the release has painted');
   assert.equal(release.duration,340,'release keeps the full timing');
   assert.ok(release.from>24,'no snap between drag and release');
   assert.ok(release.drift<1,'inbox stays in place at the handoff '+JSON.stringify(release));
   await open();
   await p.evaluate(()=>MPChat.scrollToLatest(true));
   await touch('touchStart',6,410);
   await touch('touchMove',36,410);
   await p.waitForTimeout(110);
   await touch('touchEnd');
   await p.waitForTimeout(260);
   assert.equal(await p.evaluate(()=>MPDM.target()),id,'an insufficient pull must leave the chat open');
   assert.equal(await p.locator('#chat .dmx-inbox:not([inert])').count(),0,'canceling does not expose the warmed inbox');
   assert.equal(await p.evaluate(()=>[...document.querySelector('#chat .chat-msgs').children].some(n=>!!n.style.translate)),false,'canceled swipe resets all row offsets');
   await p.locator('#chat .dmx-inbox[inert][data-swipe-warming]').waitFor({state:'attached',timeout:2500});
   const usedWarmWhileKeyboard=await p.evaluate(()=>{
     window.__backMotions=[];
     document.documentElement.classList.add('mp-chat-keyboard-transit');
     MPDM.finishSwipeBack();
     document.documentElement.classList.remove('mp-chat-keyboard-transit');
     return window.__backMotions.some(x=>x.a.id==='dm-chat-return'&&x.staged);
   });
   assert.equal(usedWarmWhileKeyboard,false,'do not reuse pre-keyboard geometry while the keyboard is moving');
   await p.locator('.dmx-inbox:not([inert])').waitFor();
 }
 assert.deepEqual(errors,[]);
 await browser.close();
 console.log('long DM Back avoids history during the animation, but real scrollback still works');
})().catch(e=>{console.error(e);process.exit(1)});
