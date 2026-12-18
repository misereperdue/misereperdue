// Full-site fixture: ordinary member, local mocked endpoints, no production writes.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com';
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif'};
let revisedFeed=false;
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const webkit=process.env.MP_ENGINE==='webkit';const browser=webkit ? await pw.webkit.launch() : await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const installed=!!process.env.MP_STANDALONE;
 const c=await browser.newContext({viewport:{width:installed?375:390,height:844},reducedMotion:process.env.MP_REDUCE?'reduce':'no-preference',deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});const errors=[],reacts=[];
 await c.addInitScript(installed=>{
 window.__backMotions=[];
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
   if(this.matches('#chat .chat-msgs,#chat .dmx-inbox'))window.__backMotions.push({a,at:performance.now(),node:this,flow:this.inert && getComputedStyle(this).position!=="fixed" && this.style.opacity!=="0",top:this.inert?this.getBoundingClientRect().top:null,staged:this.inert,chatActive:!!document.querySelector('#chat:is(.dmx-room,.dmx-thread)')});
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
  else if(u.pathname==='/api/dms/test-dm/messages')d={ok:true,thread:{id:'test-dm',kind:'dm',members:[me,other]},messages:[{id:'dm-1',text:'Hello',user:'other',ts:Date.now()}]};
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
 if(process.env.MP_GLOBE_ENTRY){
   // Profile the animation's actual targets, not a timing threshold from a fast
   // desktop. A long, warmed feed must not become one accelerated surface.
   await p.evaluate(()=>MPNav.show('forum'));
   await p.waitForFunction(()=>document.querySelectorAll('#forum.on .fd-list>.fd-post').length===60);
   const photo=p.locator('#forum .fd-post[data-id=p1] .fd-ph img');
   await photo.evaluate(e=>e.decode());
   const pill=p.locator('#forum .fd-post[data-id=p1] .fd-acts');
   const glow=e=>getComputedStyle(e).backdropFilter||getComputedStyle(e).webkitBackdropFilter;
   const resting=await pill.evaluate(glow);
   assert.match(resting,/blur/);
   await p.evaluate(()=>MPNav.show('journal'));
   await p.evaluate(()=>{
     window.__globeEntry=[];
     const animate=Element.prototype.animate;
     Element.prototype.animate=function(...args){
       const a=animate.apply(this,args);
       if(this.closest('#forum') && args[0].some(k=>k.translate)){
         const r=this.getBoundingClientRect();
         const actions=this.querySelector('.fd-acts');
         window.__globeEntry.push({node:this.className,height:r.height,top:r.top,duration:a.effect.getTiming().duration,
           hasOpacity:args[0].some(k=>k.opacity!==undefined),
           liveBlur:actions && (getComputedStyle(actions).backdropFilter||getComputedStyle(actions).webkitBackdropFilter),
           id:this.dataset.id||null});
       }
       return a;
     };
   });
   for(const bySwipe of [false,true]){
     await p.evaluate(()=>{window.__globeEntry=[];});
     if(bySwipe) await swipe(95,545,155,0);
     else await p.locator('#mp-dock').locator('button[data-view=forum]').tap();
     await globe('all');
     if(!process.env.MP_REDUCE)await p.waitForFunction(()=>window.__globeEntry.length>0);
     const result=await p.evaluate(()=>({moves:window.__globeEntry,viewport:innerHeight,
       rows:document.querySelectorAll('#forum.on .fd-list>.fd-post').length}));
     assert.equal(result.rows,60,'navigation keeps the real loaded feed');
     if(process.env.MP_REDUCE)assert.deepEqual(result.moves,[]);
     else {
       assert.ok(result.moves.some(m=>m.id),'the visible feed cards take part in the glide: '+JSON.stringify(result));
       assert.ok(result.moves.every(m=>m.height<=result.viewport+32 && m.duration>=250),
         'the existing glide stays visible without animating a feed-sized surface: '+JSON.stringify(result));
       assert.ok(result.moves.every(m=>!m.id||m.top<result.viewport+40),'offscreen cards are not promoted');
       assert.ok(!result.moves.some(m=>m.node.includes('gl-nav')),'the Globe controls remain anchored');
       const hero=result.moves.find(m=>m.id==='p1');
       assert.ok(hero && !hero.hasOpacity && hero.liveBlur==='none',
         'the media card translates without Group opacity or live backdrop filters: '+JSON.stringify(hero));
       console.log((bySwipe?'swipe':'tap')+': '+result.moves.length+' visible surfaces; largest '+Math.ceil(Math.max(...result.moves.map(m=>m.height)))+'px');
     }
     await p.waitForTimeout(350);
     assert.equal(await pill.evaluate(glow),resting,'original glass returns after the glide');
     assert.equal(await p.locator('#forum.mp-globe-flight').count(),0);
     await p.evaluate(()=>MPNav.show('journal'));
   }
   if(process.env.MP_SHOTS){await p.evaluate(()=>MPNav.show('forum'));await p.screenshot({path:process.env.MP_SHOTS});}
   assert.deepEqual(errors,[]);console.log('Globe nav tap/swipe: 60 warm rows, viewport-only glide, fixed header preserved');
   await browser.close();return;
 }
 if(process.env.MP_POST_RETURN){
   await p.evaluate(()=>MPNav.show('forum'));
   await p.waitForFunction(()=>document.querySelectorAll('#forum.on .fd-list>.fd-post').length===60);
   for(const method of ['button','swipe','history']){
     await p.evaluate(()=>{
       scrollTo(0,650);window.oldRows=new Set(document.querySelectorAll('.fd-list>.fd-post'));
       window.moves=[];
       if(window.watchFeed)window.watchFeed.disconnect();
       window.oldList=document.querySelector('.fd-list');
       window.feedMoves={removed:0,added:0};
       window.watchFeed=new MutationObserver(records=>{
         for(const r of records){
           feedMoves.removed+=r.removedNodes.length;
           feedMoves.added+=r.addedNodes.length;
         }
       });
       watchFeed.observe(oldList,{childList:true});
       const animate=Element.prototype.animate;
       if(!window.tracking)Element.prototype.animate=function(...args){
         const a=animate.apply(this,args);
         if(this.closest('#forum')){
           const r=this.getBoundingClientRect();
           const badge=this.querySelector('.fd-acts');
           window.moves.push({a,node:this,top:r.top,height:r.height,
             list:this.matches('.fd-pull-body,.fd-tabview'),insideFeed:!!this.closest('#feed-root'),
             inert:this.inert||!!this.closest('[inert]'),
             liveBlur:badge && getComputedStyle(badge).backdropFilter});
         }
         return a;
       };
       window.tracking=true;
       MPFeed.openPost('p1');
     });
     await p.locator('.fd-detail .is-detail').waitFor();
     const counts=await p.locator('.fd-detail .fd-acts.has-time').evaluate(el=>Array.from(el.querySelectorAll('.fd-n:not(:empty)'),n=>{
       const a=n.getBoundingClientRect(), i=n.parentElement.querySelector('svg').getBoundingClientRect();
       return {dx:Math.round(a.left+a.width/2-i.left-i.width/2),dy:Math.round(i.top+i.height/2-a.top-a.height/2)};
     }));
     if(process.env.MP_SHOTS && method==='button')await p.screenshot({path:process.env.MP_SHOTS.replace(/\.png$/,'-post.png')});
     const drag=method==='swipe';
     if(drag){
       const x=installed?7:78;
       await touch('touchStart',x,420);
       await touch('touchMove',x+57,420);
       await touch('touchMove',x+112,420);
       if(!process.env.MP_REDUCE)await p.waitForFunction(()=>parseFloat(document.querySelector('.fd-post-holder').style.translate)>20);
       await touch('touchEnd');
     } else if(method==='history') await p.evaluate(()=>history.back());
     else await p.locator('.fd-detail .fd-thback').tap();
     await p.locator('#feed-root .fd-list').waitFor();
     await p.locator('.fd-detail').waitFor({state:'detached'});
     const result=await p.evaluate(()=>{
       const motion=x=>({duration:x.a.effect.getTiming().duration,ease:x.a.effect.getTiming().easing,from:parseFloat(x.a.effect.getKeyframes()[0].translate),to:parseFloat(x.a.effect.getKeyframes().at(-1).translate),top:x.top,height:x.height,insideFeed:x.insideFeed,inert:x.inert,stillConnected:x.node.isConnected,list:x.list,liveBlur:x.liveBlur});
       return {y:scrollY,reused:[...document.querySelectorAll('.fd-list>.fd-post')].filter(n=>oldRows.has(n)).length,
         outgoing:moves.filter(x=>x.a.id==='fd-post-release'&&x.node.matches('.fd-post-holder')).map(motion),
         incoming:moves.filter(x=>x.a.id==='fd-list-return'&&x.a.effect.getKeyframes()[0].translate).map(motion),
         viewport:innerHeight,leaks:document.querySelectorAll('#forum .fd-tabview[inert],#forum.mp-globe-post-return').length};
     });
     const work=await p.evaluate(()=>({same:document.querySelector('#feed-root .fd-list')===oldList,...feedMoves}));
     console.log('warm feed work',work);
     assert.ok(work.same && work.removed<=1 && work.added<=1,'warm Back must not rebuild the list or reparent its unchanged cards');
     assert.ok(result.reused>=59);assert.equal(result.y,650);
     await p.waitForFunction(()=>document.querySelector(".fd-list>.fd-post:last-child.fd-distant"));
     if(process.env.MP_REDUCE){assert.deepEqual(result.incoming,[]);assert.deepEqual(result.outgoing,[]);}
     else {
       const out=result.outgoing[0],ins=result.incoming;
       assert.equal(result.outgoing.length,1);
       assert.ok(out.insideFeed&&out.inert,'post stays in the same feed until the release finishes');
       assert.equal(out.from>0,drag);assert.equal(out.to-out.from,18);
       assert.ok(ins.length>0&&ins.every(m=>!m.list&&m.height<=result.viewport+40&&m.top<result.viewport+40),'only visible rows move, not the whole feed');
       assert.ok(ins.every(m=>m.insideFeed&&m.inert&&m.stillConnected&&m.duration===340&&m.ease===out.ease&&m.from===-16&&m.to===0),'feed waits in its final layout and glides on the same curve');
       assert.ok(ins.some(m=>m.liveBlur==='none'),'animated cards avoid live blur during the handoff');
     }
     assert.equal(result.leaks,0);
     assert.equal(await p.locator('.fd-list [data-id=p1] .fd-reply .fd-n').first().textContent(),'3','updated post count survives the warm return');
     assert.ok(counts.length===2&&counts.every(({dx,dy})=>dx>=5&&dx<=10&&dy>=5&&dy<=8),'counts hug their icon: '+JSON.stringify(counts));
     console.log(method,result.y,result.reused,result.incoming.length,counts);
   }
   if(process.env.MP_SHOTS)await p.screenshot({path:process.env.MP_SHOTS});
   await p.evaluate(()=>MPFeed.openPost('p1'));
   await p.locator('.fd-detail .is-detail').waitFor();
   revisedFeed=true;
   await p.evaluate(()=>document.dispatchEvent(new CustomEvent('mp-feed',{detail:{t:'feed-refresh'}})));
   await p.waitForTimeout(200);
   await p.locator('.fd-detail .fd-thback').tap();
   await p.getByText('Fresh Globe post',{exact:true}).waitFor();
   await p.locator('.fd-detail').waitFor({state:'detached'});
   assert.equal(await p.locator('.fd-list [data-id=p1]').count(),0,'stale data never restores from the parked feed');
   revisedFeed=false;
   // A short, slow pull settles without navigating; a fresh deep link can
   // still Back to Globe even though there is no in-app history to pop.
   await p.evaluate(()=>MPFeed.openPost('p1'));
   await p.locator('.fd-detail .is-detail').waitFor();
   await touch('touchStart',78,420);
   await touch('touchMove',104,420);
   await p.waitForTimeout(135);
   await touch('touchEnd');
   await p.waitForFunction(()=>document.querySelector('.fd-post-holder')?.style.translate==='');
   assert.equal(new URL(p.url()).hash,'#globe/p1');
   await p.reload();
   await p.locator('.fd-detail .is-detail').waitFor();
   await p.locator('html.mp-show-splash,html.mp-loading').waitFor({state:'detached'});
   await p.locator('.fd-detail .fd-thback').tap();
   await p.locator('#feed-root .fd-list').waitFor();
   await p.locator('.fd-detail').waitFor({state:'detached'});
   assert.equal(new URL(p.url()).hash,'#globe');
   assert.deepEqual(errors,[]);await browser.close();return;
 }
 const motion=await swipe(300,545,-155,0);await chats('dms');assert.deepEqual(motion,{content:!process.env.MP_REDUCE,tabs:false});
 // Start a normal drag directly on a filter pill. A short horizontal swipe
 // should advance exactly one tab, not activate the tapped pill.
 const rail=await p.locator('.dmx-inbox-filters [data-filter=dms]').boundingBox();
 await swipe(rail.x+rail.width*.8,rail.y+rail.height/2,-78,5);await chats('groups');
 await swipe(100,545,155,0);await chats('dms');
 await swipe(100,545,10,145);await chats('dms');
 await swipe(8,545,155,0);await chats('dms');
 await p.waitForFunction(()=>!document.documentElement.classList.contains("mp-pr-hold"));
 await swipe(100,545,155,0);await chats('all');
 await swipe(100,545,155,0);await globe('all');await checkInset('.gl-nav',84);
 await swipe(300,430,-155,0);await globe('following');
 await swipe(300,430,-155,0);await globe('saved');
 await swipe(300,430,-155,0);await chats('all');
 await p.locator('.dmx-globe-row').tap();
 await p.locator('#chat.dmx-room').waitFor();
 const message=p.locator('#chat.dmx-room .chat-bubble:not(.chat-bubble-media)').first();
 await message.waitFor();
 await p.waitForFunction(()=>!document.querySelector('.dmx-history-skeleton') &&
   !document.querySelector('#chat .chat-msgs')?.getAnimations().some(a=>a.id==='dm-chat-timeline'));
 const bubble=await message.boundingBox();
 const startX=Math.max(24,Math.min(285,bubble.x+bubble.width*.22)),startY=bubble.y+bubble.height*.5;
 assert.equal(await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('.chat-bubble'),[startX,startY]),true,'swipe starts on real message text');
 const chrome=()=>p.evaluate(()=>['.dmx-room-nav','.chat-inputrow'].map(s=>{
   const r=document.querySelector('#chat '+s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];
 }));
 await checkInset('.dmx-room-nav',80);
 if(installed)assert.match(await p.locator('.dmx-room-nav').evaluate(e=>getComputedStyle(e).backdropFilter||getComputedStyle(e).webkitBackdropFilter),/blur\(12px\)/);
 const beforeTurn=await chrome();
 await touch('touchStart',startX,startY);
 for(let i=1;i<=6;i++)await touch('touchMove',startX+83*i/6,startY+6*i/6);
 const reduce=!!process.env.MP_REDUCE;
 if(!reduce){
   await p.waitForFunction(()=>parseFloat(document.querySelector('#chat .chat-msgs').style.translate)>20,null,{timeout:2000});
   assert.deepEqual(await chrome(),beforeTurn,'header and composer stay still during the original swipe');
   assert.equal(await p.locator('.dmx-back-under').count(),0,'the inbox is not revealed partway through a swipe');
 }
 if(!reduce && webkit) {
   // Safari can deliver several touch samples before a paint. The gesture may
   // resolve the route once for this frame, not once for every touch sample.
   const samples=await p.evaluate(([x,y])=>{
     const original=Element.prototype.querySelector;
     let lanes=0;
     Element.prototype.querySelector=function(selector){
       if(selector==='#chat:is(.dmx-room,.dmx-thread)')lanes++;
       return original.call(this,selector);
     };
     try {
       for(let i=0;i<18;i++){
         const t={identifier:0,clientX:x+i/10,clientY:y};
         const e=new Event('touchmove',{bubbles:true,cancelable:true});
         Object.defineProperties(e,{touches:{value:[t]},changedTouches:{value:[t]}});
         window.__mpTestTouchTarget.dispatchEvent(e);
       }
     } finally { Element.prototype.querySelector=original; }
     return {lanes,priority:document.documentElement.classList.contains('mp-morphing')};
   },[startX+83,startY+6]);
   assert.ok(samples.lanes<=1,'route scans do not grow with touch event count: '+JSON.stringify(samples));
   assert.equal(samples.priority,true,'interactive swipes get foreground motion priority before release');
 }
 await p.evaluate(()=>window.__staleInbox=15000);
 await touch('touchEnd');
 await p.locator('#chat.dmx-on:not(.dmx-thread) > .dmx-pane > .dmx-inbox:not([inert]) .dmx-inbox-filters').waitFor({state:'visible'});
 await chats('all');
 assert.equal(await p.locator('.dmx-back-under').count(),0,'only the live inbox remains after release');
 const release=await p.evaluate(()=>{
   const out=window.__backMotions.find(x=>x.a.id==='dm-swipe-release');
   const inbound=window.__backMotions.find(x=>x.a.id==='dm-chat-return');
   if(!out || !inbound)return {out:!!out,inbound:!!inbound};
   const f=out.a.effect.getKeyframes();
   return {out:true,inbound:true,duration:out.a.effect.getTiming().duration,
     flow:inbound.flow,
     drift:Math.abs(inbound.top-inbound.node.getBoundingClientRect().top),
     continuous:inbound.a.effect.getKeyframes().length===2 && inbound.a.effect.getTiming().easing===out.a.effect.getTiming().easing,
     elapsed:inbound.at-out.at,inDuration:inbound.a.effect.getTiming().duration,
     staged:inbound.staged&&inbound.chatActive, sameNode:inbound.node===document.querySelector('#chat .dmx-inbox'),
     overlap:inbound.at+inbound.a.effect.getTiming().delay<out.at+out.a.effect.getTiming().duration-65,
     finalOpacity:Number(inbound.a.effect.getKeyframes().at(-1).opacity),
     from:parseFloat(f[0].translate),to:parseFloat(f.at(-1).translate)};
 });
 if(!reduce){
   assert.ok(release.out && release.inbound,'release must animate both sides of the handoff: '+JSON.stringify(release));
   assert.ok(release.flow,"inbox is visible in normal flow before animation cleanup");
   assert.ok(release.drift<1,'inbox must stay put at handoff '+JSON.stringify(release));
   assert.ok(release.continuous,'the inbox starts fading in on the same curve without an empty interval');
   assert.ok(release.staged && release.overlap,'the inbox must begin presenting before chat disappears: '+JSON.stringify(release));
   assert.ok(release.sameNode && release.finalOpacity===1,'the same inbox becomes interactive at its settled pose: '+JSON.stringify(release));
   assert.ok(release.from>24 && release.to>release.from && release.to-release.from<=18,'release continues the existing drag without a page slide');
   assert.ok(release.inDuration>=300,'the inbox has enough time to settle visibly');
   await p.waitForFunction(()=>window.__inboxSync.length>0);
   const sync=await p.evaluate(()=>window.__inboxSync[0]);
   assert.ok(sync.inbound && sync.at-sync.inbound>=release.inDuration-16,'stale inbox sync waits until return settles: '+JSON.stringify(sync));
 }else assert.deepEqual(release,{out:false,inbound:false});

 await p.evaluate(()=>window.__staleInbox=0);
 await p.waitForTimeout(380);
 assert.equal(await p.locator('#chat .chat-msgs').evaluate(el=>el.style.translate),'','drag styles are removed after Back');
 // A canceled swipe settles without leaving the conversation.
 await p.locator('[data-open="test-dm"]').tap();
 const list=p.locator('#chat.dmx-thread .chat-msgs');
 await list.locator('[data-id="dm-1"]').waitFor();
 await p.waitForTimeout(400);
 await touch('touchStart',35,420);
 await touch('touchMove',70,420);
 if(!reduce)await p.waitForFunction(()=>parseFloat(document.querySelector('#chat .chat-msgs').style.translate)>20,null,{timeout:2000});
 await touch('touchMove',47,420);
 await touch('touchEnd');
 await p.waitForTimeout(280);
 assert.equal(await list.count(),1,'a retreating/canceled swipe stays in the DM');
 assert.equal(await p.locator('.dmx-back-under').count(),0,'canceled preview is removed');
 assert.equal(await list.evaluate(el=>el.style.translate),'','settling removes inline travel');
 await p.evaluate(()=>{window.__backMotions=[];});
 await p.locator('.dmx-head [data-act=back]').tap();
 await p.locator('#chat.dmx-on:not(.dmx-thread) > .dmx-pane > .dmx-inbox:not([inert])').waitFor();
 const tapped=await p.evaluate(()=>{
   const out=window.__backMotions.filter(x=>x.a.id==='dm-swipe-release');
   const incoming=window.__backMotions.filter(x=>x.a.id==='dm-chat-return');
   if(!out.length||!incoming.length)return null;
   return {count:out.length+incoming.length,duration:out[0].a.effect.getTiming().duration,
     glide:incoming[0].a.effect.getTiming().duration,initialDrag:parseFloat(out[0].a.effect.getKeyframes()[0].translate),
     staged:incoming[0].staged&&incoming[0].chatActive,
     sameInbox:incoming[0].node===document.querySelector('#chat .dmx-inbox')};
 });
 if(reduce)assert.equal(tapped,null);
 else assert.deepEqual(tapped,{count:2,duration:release.duration,glide:release.inDuration,initialDrag:0,staged:true,sameInbox:true},
   'tap Back runs the same release and handoff exactly once without finger drag');
 await chats('all');
 if(installed){
   await p.locator('.dmx-globe-row').tap();
   await p.locator('#chat.dmx-room').waitFor();
   await p.waitForTimeout(400);
   await swipe(7,425,126,4);
   await p.locator(".dmx-inbox:not([inert])").waitFor({timeout:1000});
   await chats('all');
   await p.locator('[data-open="test-dm"]').tap();
   await p.locator('#chat.dmx-thread [data-id="dm-1"]').waitFor();
   await p.waitForTimeout(380);
   await p.evaluate(()=>{window.__backMotions=[];});
   await swipe(6,410,105,8);
   await p.locator(".dmx-inbox:not([inert])").waitFor({timeout:1000});
   await chats('all');
   assert.equal(await p.evaluate(()=>document.querySelector('#chat .dmx-inbox').inert),false);
   if(!reduce)assert.ok(await p.evaluate(()=>window.__backMotions.some(x=>x.a.id==='dm-chat-return' && x.staged && x.chatActive && x.flow)),'the installed edge uses the same continuous release in a DM');
 }
 await p.goto(ORIGIN+'/#globe/tag/test');
 await p.locator('html.mp-show-splash,html.mp-loading').waitFor({state:'detached'});
 await p.waitForFunction(()=>!document.elementFromPoint(200,435)?.closest('#mp-splash'));
 await p.locator('.fd-taghead .fd-tagback').waitFor();
 await swipe(100,450,155,0);await globe('all');
 // A horizontally scrollable deck should own horizontal gestures.
 await p.evaluate(()=>{const e=document.createElement('div');e.className='fd-car-deck';e.style.cssText='position:fixed;top:390px;left:22px;width:340px;height:100px;z-index:800';document.querySelector('#forum').append(e);});
 const deck=p.locator('#forum > .fd-car-deck'),b=await deck.boundingBox();
 const x=b.x+b.width*.8,y=b.y+b.height/2;
 assert.equal(await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y).closest('.fd-car-deck'),[x,y]),true,'swipe starts on the carousel');
 await swipe(x,y,-155,0);await globe('all');
 assert.deepEqual(errors,[]);console.log('page swipe:',installed?'simulated Home Screen':'browser','Chats/Globe tabs, message Back, edge/vertical/carousel exclusions');await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
