// Full-site fixture: ordinary member, local mocked endpoints, no production writes.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com';
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif','.woff':'font/woff'};
const emojiShort=['scale','purple_rocks','runtz','richard_mille','birkin','dior_bag','chanel_ball','ap_swatch','creed','lv_belt'].map(id=>':mp_'+id+':').join('');
const emojiCases=[
 {id:'short-emojis',text:emojiShort},
 {id:'long-emojis',text:emojiShort.repeat(4)},
 {id:'long-text',text:'An ordinary long message should still be collapsible. '.repeat(7)},
 {id:'short-mixed',text:'New drop '+emojiShort.slice(0,emojiShort.indexOf(':mp_runtz:'))+' tonight'},
];
const emojiSizes=[
 {id:'single-native',text:'👍🏽',large:true},
 {id:'pair-native',text:'🇨🇦 👨‍👩‍👧‍👦',large:true},
 {id:'single-custom',text:':mp_g_wagon:',large:true},
 {id:'pair-custom',text:' :mp_g_wagon: :mp_ap_swatch: ',large:true},
 {id:'pair-combined',text:'❤️ :mp_g_wagon:',large:true},
 {id:'three-custom',text:':mp_g_wagon: :mp_scale: :mp_ap_swatch:'},
 {id:'three-native',text:'🔥💯🙂'},
 {id:'caption-text',text:'1 ❤️ :mp_g_wagon:'},
 {id:'unknown-token',text:'🔥 :mp_not_a_real_emoji:'},
 {id:'caption-link',text:'🔥 https://example.com/deal'},
];
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const webkit=process.env.MP_ENGINE==='webkit';const browser=webkit ? await pw.webkit.launch() : await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const installed=!!process.env.MP_STANDALONE;
 const wrapFixture=process.env.MP_CHAT_WRAP?[
  {id:'wrapped',text:'I can try that later but troubleshooting needs time',user:'tester'},
  {id:'other-wrap',text:'Let me know when the synchronization can start',user:'other'},
  {id:'wrapped-long',text:'A long ordinary chat message should still have a working See more button. '.repeat(6),user:'tester'},
  {id:'link-wrap',text:'A quick look at something worth sharing https://example.com/hello',user:'other'},
 ]:[];
 let releaseCatalog;
 const catalogGate=new Promise(resolve=>{releaseCatalog=resolve;});
 const c=await browser.newContext({viewport:{width:installed?375:390,height:844},reducedMotion:process.env.MP_REDUCE?'reduce':'no-preference',deviceScaleFactor:Number(process.env.MP_EP_DPR)||2,hasTouch:true,isMobile:true,serviceWorkers:'block',userAgent:process.env.MP_EP_KEYBOARD?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1':undefined});const errors=[],reacts=[],packets=[];
 await c.addInitScript(({installed,keyboard})=>{
 if(keyboard){
   const real=window.visualViewport, source=new EventTarget();
   let height=null, offset=0;
   const fake={get height(){return height??real.height},get width(){return real.width},get offsetTop(){return offset},
     get offsetLeft(){return 0},get pageTop(){return window.scrollY+offset},get scale(){return 1},
     addEventListener:(...a)=>source.addEventListener(...a),removeEventListener:(...a)=>source.removeEventListener(...a)};
   Object.defineProperty(window,'visualViewport',{get:()=>fake});
   window.__epKeyboard=(h,y)=>{height=h;offset=y;source.dispatchEvent(new Event('resize'));};
 }
 const nativeScroll=window.scrollTo;
 window.scrollTo=function(...args){
   window.__epScrollCalls?.push(args);
   return nativeScroll.apply(this,args);
 };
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
   if(this.matches('#chat .chat-msgs,#chat .dmx-inbox'))window.__backMotions.push({a,at:performance.now(),node:this,staged:this.inert,chatActive:!!document.querySelector('#chat:is(.dmx-room,.dmx-thread)')});
   return a;
 };
if(installed)Object.defineProperty(navigator,'standalone',{get:()=>true});localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');window.__shared=[];navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve();};},{installed,keyboard:!!process.env.MP_EP_KEYBOARD});
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{s.onMessage(raw=>{try{const packet=JSON.parse(raw);if(packet.t==='send')packets.push(packet);}catch{}});setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hello there',ts:Date.now()-5000},{id:'m2',user:'tester',text:'mine',ts:Date.now()-2000}],online:1,caps:{}})),40);});
 await c.route(/^https?:/,async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){if(process.env.MP_EP_COLD_CLAMP&&u.pathname==='/emoji/misere/v61/catalog.json')await catalogGate;const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname==='/api/send' || /\/api\/dms\/[^/]+\/messages$/.test(u.pathname)&&r.request().method()==='POST'){const q=r.request().postDataJSON();packets.push({...q,dm:u.pathname.startsWith('/api/dms')?'test-dm':null});return r.fulfill({json:{ok:true,message:{...q,id:'posted',user:'tester',ts:Date.now()}},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});}
  if(u.pathname.startsWith('/api/avatarimg/')||u.pathname.startsWith('/api/media/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};if(u.pathname==='/api/react'){reacts.push(r.request().postDataJSON());}
  const group={id:'test-group',name:'Friends',kind:'group',members:[me,other,{username:'third'}]};
  if(process.env.MP_SURFACE && u.pathname==='/api/grim/dm')d={ok:true,available:true};
  else if(process.env.MP_SURFACE && u.pathname==='/api/chat/disappearing')d={ok:true,disappearingV1:{group:true,dm:true,globe:true}};
  else if(process.env.MP_SURFACE && u.pathname==='/api/dms/test-group/messages')
    d={ok:true,thread:group,messages:[{id:'group-one',text:'Group message',user:'other',ts:Date.now()}]};
  else if(u.pathname==='/api/feed')d={ok:true,posts:[{id:'p1',author:'other',authorInfo:{username:'other'},text:'a photo',media:['m1'],createdAt:Date.now()-6e4,stars:0,starred:false,replyCount:0}],next:null};
  else if(u.pathname==='/api/dms')d={ok:true,threads:[{id:'test-dm',kind:'dm',members:[me,other]},...(process.env.MP_SURFACE?[group]:[])]};
  else if(u.pathname==='/api/dms/test-dm/messages')d={ok:true,thread:{id:'test-dm',kind:'dm',members:[me,other]},messages:[...Array.from({length:process.env.MP_LONG_HISTORY?38:0},(_,i)=>({id:'old-'+i,text:'Earlier message '+i,user:i%2?'other':'tester',ts:Date.now()-(40-i)*60000})),...(process.env.MP_EP_CLAMP?emojiCases.map((msg,i)=>({...msg,user:'tester',ts:Date.now()-8000+i*1000})):[]),...(process.env.MP_EP_SIZE?emojiSizes.map((msg,i)=>({...msg,user:i%2?'other':'tester',ts:Date.now()-12500+i*1000})):[]),...wrapFixture.map((m,i)=>({...m,ts:Date.now()-16000+i*1000})),...(process.env.MP_EP_INLINE?[{id:'inline-emojis',text:'🎾:mp_cn::mp_rogers::mp_yorkdale: :mp_scale::mp_bic::mp_candle:',user:'tester',ts:Date.now()-1000}]:[]),{id:'dm-1',text:'Hello',user:'other',ts:Date.now()}]};
  else if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/social')d={ok:true,isFollowing:false,followers:1,following:2};else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:other};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});

 let uploads=0;
 if(process.env.MP_ATTACH_TEST) await c.route('**/api/media',r=>{
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
   return r.request().method()==='OPTIONS' ? r.fulfill({status:204,headers}) :
     r.fulfill({json:{ok:true,id:'attach'+(++uploads),kind:r.request().postDataJSON().kind},headers});
 });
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

 if(process.env.MP_SURFACE){
   await p.locator('[data-open="test-dm"]').waitFor();
   await p.evaluate(()=>window.savedRow=document.querySelector('[data-open="test-dm"]'));
   await p.locator('[data-filter="dms"]').tap();
   await p.waitForFunction(()=>document.querySelector('[data-filter="dms"]').getAttribute("aria-pressed")==="true");
   assert.ok(await p.evaluate(()=>savedRow.isConnected),'unaffected conversation stays mounted');
 }
 const dm=p.locator('[data-open="test-dm"]');
 if((process.env.MP_EP_CLAMP||process.env.MP_EP_SIZE)&&!process.env.MP_EP_COLD_CLAMP)await p.locator('#mp-emoji-pocket [data-emoji]').first().waitFor({state:'attached'});
 await dm.tap();
 await p.locator('#chat.dmx-thread [data-id="dm-1"]').waitFor();
 await p.waitForFunction(()=>!document.querySelector('.dmx-history-skeleton,.dmx-open-proxy'));
 if(process.env.MP_SURFACE){
   // Run with MP_EP_KEYBOARD=1 MP_LONG_HISTORY=1. Compare message coordinates
   // relative to the list, because iOS pans the entire visual viewport.
   await p.waitForFunction(()=>MPChat.scrollRoot().matches('.chat-msgs[data-chat-inner-scroll]'));
   const measure=()=>p.evaluate(()=>{
     const list=MPChat.scrollRoot(), top=list.getBoundingClientRect().top;
     return {offset:document.querySelector('[data-id="old-23"]').getBoundingClientRect().top-top,
       bottom:list.scrollHeight-list.clientHeight-list.scrollTop,doc:scrollY,
       gap:visualViewport.height+visualViewport.offsetTop-document.querySelector('.chat-inputrow').getBoundingClientRect().bottom};
   });
   await p.waitForTimeout(450);
   assert.ok(Math.abs((await measure()).bottom)<=2);
   await p.evaluate(()=>{window.originalList=MPChat.scrollRoot(); originalList.scrollTop-=410;});
   await p.waitForTimeout(400);
   const start=await measure();
   assert.ok(start.offset>0 && start.offset<400);
   await p.locator('.chat-inputbar textarea').tap();
   await p.evaluate(()=>window.__epKeyboard(470,92));
   await p.waitForTimeout(650);
   const raised=await measure();
   assert.ok(Math.abs(raised.offset-start.offset)<3,JSON.stringify({raised,start}));
   assert.ok(raised.gap>=0 && raised.gap<=18);
   await p.evaluate(()=>{document.activeElement.blur();window.__epKeyboard(844,0);});
   await p.waitForTimeout(800);
   const closed=await measure();
   assert.ok(Math.abs(closed.offset-start.offset)<3);
   assert.equal(closed.doc,0);
   assert.ok(await p.evaluate(()=>originalList===MPChat.scrollRoot()));
   await p.locator('.dmx-pane [data-act="back"]').first().tap();
   await p.locator('.dmx-globe-row').waitFor();
   await p.waitForFunction(()=>!document.documentElement.classList.contains('mp-chat-inner-scroll'));
   await p.waitForTimeout(550);
   await p.locator('[data-filter="all"]').tap();
   await p.locator('[data-open="test-group"]').tap();
   await p.locator('[data-id="group-one"]').waitFor();
   const input=p.locator('.chat-inputbar textarea');
   await input.tap();
   await p.evaluate(()=>window.__epKeyboard(470,92));
   for (const [value,cue] of [['>hello','expiry'],['/hello','grim'],['+hello','music']]){
     await input.fill(value);
     await p.locator('.chat-command-hint[data-cue="'+cue+'"]').waitFor();
   }
   await input.fill('');
   await p.locator('.dmx-pane [data-act="back"]').first().tap();
   await p.evaluate(()=>window.__epKeyboard(844,0));
   await p.waitForFunction(()=>!document.documentElement.classList.contains('mp-chat-inner-scroll'));
   await p.waitForTimeout(600);
   await p.locator('.grim-dm-tile').tap();
   await p.waitForFunction(()=>MPDM.isGrim() && MPChat.scrollRoot().matches('.chat-msgs'));
   await p.waitForTimeout(550);
   await p.locator('.dmx-pane [data-act="back"]').first().tap();
   await p.waitForTimeout(650);
   await p.locator('.dmx-globe-row').tap();
   await p.waitForFunction(()=>document.querySelector('#chat.dmx-room .chat-msgs[data-chat-inner-scroll]'));
   assert.deepEqual(errors,[]);
   console.log('PASS: inbox identity, DM, panned keyboard, reading anchor, group commands, keyboard Back, grim, Globe');
   await browser.close();
   return;
 }
 if(process.env.MP_EP_CARS){
   const field=p.locator('.chat-inputbar textarea');
   const toggle=p.locator('#chat .mp-ep-trigger');
   const panel=p.locator('#mp-emoji-pocket');
   const expected=JSON.parse(fs.readFileSync(path.join(ROOT,"emoji/misere/v61/catalog.json"))).map(row=>row[0]).filter(id=>!["king_von_no_smoke","birkin","cash_phone"].includes(id)).sort();
   await panel.locator("[data-section=Vehicles] [data-emoji]").first().waitFor({state:"attached"});
   assert.deepEqual(await panel.locator('.mp-ep-section:not([data-section="Recents"]) [data-emoji]').evaluateAll(nodes=>nodes.map(el=>el.dataset.emoji).sort()),expected);
   const vehicles=panel.locator('[data-section="Vehicles"]');
   const ids=['toronto_police_cruiser','bmw_750e','bentley_continental_gt','lamborghini_urus_se','porsche_911','range_rover_autobiography'];
   await toggle.tap();
   await panel.getByRole('button',{name:'Vehicles',exact:true}).click();
   const order=await vehicles.locator('[data-emoji]').evaluateAll(nodes=>nodes.map(n=>n.dataset.emoji));
   assert.deepEqual(order.slice(11,19),['hellcat','maybach_key','bmw_key','porsche_key','range_rover_key','rolls_royce_key','bentley_key','escalade_key']);
   if(process.env.MP_EMOJI_SHOTS)await panel.screenshot({path:'/tmp/emoji-group-vehicles-'+process.env.MP_THEME+'.png'});
   for(const id of ids)assert.equal(await vehicles.locator('[data-emoji="'+id+'"]').count(),1,id+' appears in Vehicles exactly once');
   assert.equal(await field.evaluate(()=>MPChatEmoji.encode(String.fromCharCode(0xe13d,0xe15b,0xe15c,0xe15d,0xe15e,0xe15f))),ids.map(id=>':mp_'+id+':').join(''),'cruiser slot is preserved and five new cars append');
   for(const id of ids){
     const item=vehicles.locator('[data-emoji="'+id+'"]');
     await item.scrollIntoViewIfNeeded();
     if(id==='toronto_police_cruiser'||id==='range_rover_autobiography'){
       const rendered=await item.locator('.mp-ep-art').evaluate(async e=>{
         const found=e.style.backgroundImage.match(/url\("?(.*?)"?\)/);
         if(!found)return 0;
         const img=new Image(); img.src=found[1];await img.decode();return img.naturalWidth;
       });
       assert.equal(rendered,448);
       if(process.env.MP_EMOJI_SHOTS)await panel.screenshot({path:'/tmp/mp-cars-'+id+'-'+process.env.MP_THEME+'.png'});
     }
     await item.tap();
   }
   await toggle.tap();
   await panel.waitFor({state:'hidden'});
   const tokens=ids.map(id=>':mp_'+id+':').join('');
   assert.equal(await field.evaluate(e=>MPChatEmoji.encode(e.value).replace(/\s/g,'')),tokens);
   await p.locator('.chat-inputbar').getByRole('button',{name:'Send',exact:true}).click();
   await p.waitForFunction(ids=>ids.every(id=>[...document.querySelectorAll('.chat-msgs .mp-ep-art[role="img"]')].some(e=>e.getAttribute('aria-label')===id)),['Toronto Police cruiser','BMW 750e','Bentley Continental GT','Lamborghini Urus SE','Porsche 911','Range Rover Autobiography']);
   assert.ok(packets.some(q=>q.dm==='test-dm'&&q.text?.replace(/\s/g,'')===tokens));
   assert.deepEqual(errors,[]);
   console.log('PASS: cruiser compatibility, five appended Vehicles, atlas decode and DM round trip');
   await browser.close();return;
 }
 if(process.env.MP_ATTACH_TEST){
   const input=p.locator('.chat-inputbar textarea'), row=p.locator('.chat-inputrow'), deck=p.locator('.chat-attach-deck');
   const make=async(width,height,color)=>Buffer.from(await p.evaluate(([w,h,c])=>{
     const cvs=document.createElement('canvas');cvs.width=w;cvs.height=h;
     const ctx=cvs.getContext('2d');ctx.fillStyle=c;ctx.fillRect(0,0,w,h);
     return cvs.toDataURL().split(',')[1];
   },[width,height,color]),'base64');
   const images=await Promise.all([[480,252,'#253857'],[240,304,'#604373'],[250,250,'#5c6c42']].map(async([w,h,c],i)=>({
     name:'photo-'+i+'.png', mimeType:'image/png',buffer:await make(w,h,c),
   })));
   if(process.env.MP_ATTACH_VIDEO) images[2]={name:'square.mp4',mimeType:'video/mp4',buffer:fs.readFileSync(process.env.MP_ATTACH_VIDEO)};
   await input.fill('My attachment caption');
   const postTop=async()=> (await row.boundingBox()).y;
   let before;
   if(process.env.MP_EP_KEYBOARD && !process.env.MP_ATTACH_VIDEO){
     await input.focus();
     await p.evaluate(()=>window.__epKeyboard(552,0));
     await p.waitForTimeout(240); before=await postTop();
     await input.evaluate((el,files)=>{
       const event=new Event('paste',{bubbles:true,cancelable:true});
       Object.defineProperty(event,'clipboardData',{value:{files:files.map(({name,bytes})=>new File([Uint8Array.from(bytes)],name,{type:'image/png'}))}});
       el.dispatchEvent(event);
     }, images.map(({name,buffer})=>({name,bytes:[...buffer]})));
   }else{
     before=await postTop();
     await p.locator('.chat-plus').tap();
     const chooser=p.waitForEvent('filechooser');
     await p.locator('.chat-plus-menu [data-act=media]').tap();
     const dir=fs.mkdtempSync(require('os').tmpdir()+'/mp-attachments-');
     const paths=images.map(x=>{const f=path.join(dir,x.name);fs.writeFileSync(f,x.buffer);return f});
     await (await chooser).setFiles(paths);
     await input.focus();
   }
   await deck.waitFor({timeout:3800});
   await p.waitForFunction(()=>document.querySelectorAll('.chat-attach-card[data-ready=true]').length===3).catch(async err=>{
     console.error({uploads,errors,status:await p.locator('.chat-attach-err').textContent()});console.dir(await deck.locator('.chat-attach-card').evaluateAll(nodes=>nodes.map(el=>({ready:el.dataset.ready, media:[...el.querySelectorAll('img,video')].map(m=>({tag:m.tagName,url:m.currentSrc,ready:m.readyState,network:m.networkState,error:m.error?.message,mp4:m.canPlayType?.('video/mp4; codecs="avc1.42E01E"')}))}))));
     throw err;
   });
   await p.waitForTimeout(300);
   const boxes=await deck.locator('.chat-attach-card').evaluateAll(ns=>ns.map(e=>{
     const r=e.getBoundingClientRect(), m=e.querySelector('img,video');
     return {x:r.left,b:r.bottom,y:r.top,w:r.width,h:r.height, ratio:m instanceof HTMLVideoElement?m.videoWidth/m.videoHeight:m.naturalWidth/m.naturalHeight};
   }));
   assert.equal(boxes.length,3);
   for(const r of boxes){
     assert.ok(Math.abs(r.x-boxes[0].x)<.6 && Math.abs(r.b-boxes[0].b)<.6,'cards share their bottom-left corner');
     assert.ok(Math.abs(r.w/r.h-r.ratio)<.025,'each card uses natural aspect without crop');
   }
   assert.ok(Math.abs(before-await postTop())<=1,'opening the tray does not move composer');
   const at=()=>deck.getAttribute('data-index');
   assert.equal(await at(),'0');
   const rail=deck.locator('.chat-attach-rail');
   assert.equal(await rail.getAttribute('aria-hidden'),'true');
   if(process.env.MP_ATTACH_SHOT)await p.screenshot({path:'/tmp/mp-chat-attachments-'+process.env.MP_THEME+'.png'});
   const front=deck.locator('.chat-attach-card[data-depth="0"]');
   async function drag(dx,dy){
     const b=await front.boundingBox(), x=b.x+b.width*.55,y=b.y+b.height*.65;
     await p.mouse.move(x,y);await p.mouse.down();
     await p.mouse.move(x+dx,y+dy,{steps:7});await p.mouse.up();
     await p.waitForTimeout(270);
   }
   await drag(-71,3);assert.equal(await at(),'1','swipe selects tall attachment');
   await drag(-6,42);assert.equal(await at(),'1','vertical drag does not select another attachment');
   await drag(71,3);assert.equal(await at(),'0','reverse swipe restores the wide attachment');
   await drag(65,1);assert.equal(await at(),'0','no wrap at first attachment');
   const remove=deck.getByRole('button',{name:'Remove attachment'});
   const g=await remove.evaluate(el=>{const b=el.getBoundingClientRect(), f=el.firstElementChild.getBoundingClientRect(), i=el.querySelector('svg').getBoundingClientRect();return [b.width,b.height,f.width,f.height,i.width,i.height,2*(f.x-i.x)+f.width-i.width,2*(f.y-i.y)+f.height-i.height]});
   assert.deepEqual(g,[44,44,19,19,9,9,0,0]);
   await input.focus();
   await remove.click();
   assert.equal(await input.evaluate(e=>e===document.activeElement),true,'remove keeps the keyboard and caption');
   assert.equal(await input.inputValue(),'My attachment caption');
   assert.equal(await deck.locator('.chat-attach-card').count(),2);
   await drag(-71,2);assert.equal(await at(),'1');
   await p.locator('.chat-send').click();
   await deck.waitFor({state:'hidden'});
   await p.waitForFunction(()=>!document.querySelector('.chat-send-busy'));
   assert.equal(await input.inputValue(),'');
   assert.equal(packets.filter(q=>q.dm==='test-dm'&&q.media).length,2,'only remaining media are sent to this DM');
   assert.deepEqual(errors,[]);
   console.log('PASS: media ratios, bottom-left, swipe/reverse/vertical, focus, removal, send');
   await browser.close();return;
 }
 if(process.env.MP_EP_INLINE){
   const text=p.locator('[data-id="inline-emojis"] .chat-text');
   await text.locator('.mp-ep-art').last().waitFor();
   const nodes=await text.locator('.mp-ep-art').evaluateAll(arts=>arts.map(a=>{
     const bounds=a.getBoundingClientRect(),sprite=getComputedStyle(a,'::after');
     return {id:a.getAttribute('aria-label'),left:bounds.left,y:bounds.top,w:bounds.width,h:bounds.height,sprite:sprite.width};
   }));
   assert.equal(nodes.length,6);
   assert.ok(nodes[0].w<nodes[1].w*.45,'the narrow CN Tower does not occupy an oversized square');
   assert.ok(nodes[4].w<nodes[3].w*.7,'the slim lighter does not add excess blank space');
   assert.equal(nodes[0].y,nodes[1].y,'Toronto landmarks use the same visual line');
   assert.equal(nodes[0].y,nodes[2].y,'Yorkdale shares the same visual line');
   assert.equal(nodes[0].sprite,nodes[1].sprite,'shorter advances never shrink the artwork');
   assert.ok(Math.abs(nodes[0].left+nodes[0].w-nodes[1].left)<1,'adjacent tokens stay directly next to each other');
   if(process.env.MP_EMOJI_SHOTS)await text.locator('..').screenshot({path:'/tmp/mp-inline-'+process.env.MP_THEME+'.png'});
   assert.deepEqual(errors,[]);
   console.log('PASS: inline emoji widths, visual line and uninterrupted mixed run');
   await browser.close();return;
 }
 if(process.env.MP_CHAT_WRAP){
   const measure=id=>p.locator(`[data-id="${id}"] .chat-text`).evaluate(text=>{
     const range=document.createRange();range.selectNodeContents(text);
     const lines=[...range.getClientRects()].filter(r=>r.width>0).map(r=>Math.round(r.width*100)/100);
     return {width:text.getBoundingClientRect().width,lines,gap:text.getBoundingClientRect().width-Math.max(...lines)};
   });
   for(const id of ['wrapped','other-wrap']){
     const m=await measure(id);
     console.log(id,m);
     assert.equal(m.lines.length,2,'message stays wrapped on two lines');
     assert.ok(m.gap<=3,id+' hugs its longest rendered line');
     if(process.env.MP_EMOJI_SHOTS)await p.locator(`[data-id="${id}"] .chat-bubble`).screenshot({path:`/tmp/mp-wrap-${process.env.MP_THEME}-${id}.png`});
   }
   assert.equal(await p.locator('[data-id="wrapped-long"] .chat-more').textContent(),'See more');
   assert.equal(await p.locator('[data-id="link-wrap"] .chat-embed').count(),1);
   const prior=await p.locator('[data-id="wrapped"] .chat-text').getAttribute('data-chat-fit');
   await p.setViewportSize({width:320,height:680});
   await p.waitForFunction(width=>{
     const text=document.querySelector('[data-id="wrapped"] .chat-text');
     return text.dataset.chatFit!==width;
   },prior);
   const narrow=await measure('wrapped');
   assert.ok(narrow.gap<=6,'resizing recalculates the fitted width');
   const narrowWidth=await p.locator('[data-id="wrapped"] .chat-text').getAttribute('data-chat-fit');
   await p.setViewportSize({width:540,height:844});
   await p.waitForFunction(width=>document.querySelector('[data-id="wrapped"] .chat-text').dataset.chatFit!==width,narrowWidth);
   assert.ok((await measure('wrapped')).gap<=6,'wider layout can grow naturally again');
   assert.deepEqual(errors,[]);
   console.log('PASS: fitted wrapped bubbles and responsive reflow');
   await browser.close();
   return;
 }
 if(process.env.MP_EP_SIZE){
   const message=id=>p.locator('#chat.dmx-thread [data-id="'+id+'"] .chat-text');
   if(process.env.MP_EP_COLD_CLAMP){
     assert.equal(await message('single-custom').textContent(),':mp_g_wagon:');
     assert.equal(await message('single-native').evaluate(e=>e.classList.contains('mp-ep-only')),true,'native sizing is independent of the catalogue');
     releaseCatalog();
   }
   await message('pair-custom').locator('.mp-ep-art').first().waitFor({state:'attached'});
   await p.waitForFunction(()=>!!document.querySelector('[data-id="pair-custom"] .chat-text[data-clamped]'));
   const sizes={};
   for(const {id,large=false} of emojiSizes){
     const style=await message(id).evaluate(text=>{
       const art=text.querySelector('.mp-ep-art');
       return {font:parseFloat(getComputedStyle(text).fontSize),art:art?parseFloat(getComputedStyle(art).width):null,expanded:text.classList.contains('mp-ep-only'),overflows:!!text.parentElement.querySelector('.chat-more')};
     });
     assert.equal(style.expanded,large,id+' should '+(large?'enlarge':'stay normal'));
     assert.equal(style.overflows,false,id+' needs no See more');
     if(large)assert.ok(style.font>=30,id+' should be visibly larger');
     sizes[id]=style;
   }
   assert.equal(sizes['three-custom'].art,sizes['caption-text'].art,'three custom emojis must use ordinary inline scale');
   assert.ok(sizes['single-custom'].art>sizes['three-custom'].art,'short custom art must be visibly larger');
   assert.equal(sizes['three-native'].font,sizes['caption-text'].font,'longer emoji rows use normal text size');
   if(process.env.MP_EMOJI_SHOTS){
     for(const id of ['single-custom','pair-custom','pair-native','three-custom','caption-text']){
       await p.locator('[data-id="'+id+'"] .chat-bubble').screenshot({path:'/tmp/mp-large-'+(process.env.MP_THEME||'default')+'-'+id+'.png'});
     }
   }
   assert.deepEqual(errors,[]);
   console.log('PASS: only one or two emoji enlarge, in native, custom and combined bubbles');
   await browser.close();
   return;
 }
 if(process.env.MP_EP_CLAMP){
   const message=id=>p.locator('#chat.dmx-thread [data-id="'+id+'"]');
   const short=message('short-emojis'),long=message('long-emojis'),plain=message('long-text'),mixed=message('short-mixed');
   if(process.env.MP_EP_COLD_CLAMP){
     const undecorated=await short.locator('.chat-text').textContent();
     assert.equal(undecorated,emojiShort,'history arrives before the catalogue');
     releaseCatalog();
   }
   await p.waitForFunction(()=>document.querySelectorAll('[data-id="short-emojis"] .mp-ep-art').length===10);
   await p.waitForFunction(()=>!!document.querySelector('[data-id="short-emojis"] .chat-text[data-clamped]'));
   assert.equal(await short.locator('.chat-more').count(),0,'ten visible emoji should not need See more');
   assert.equal(await mixed.locator('.chat-more').count(),0,'short mixed text should not need See more');
   assert.equal(await long.locator('.chat-more').textContent(),'See more','genuinely clipped artwork must still expand');
   assert.equal(await plain.locator('.chat-more').textContent(),'See more','long ordinary text must still expand');
   if(process.env.MP_EMOJI_SHOTS)await short.screenshot({path:'/tmp/mp-clamp-'+(process.env.MP_THEME||'default')+'.png'});
   await long.locator('.chat-more').tap();
   await p.waitForFunction(()=>!document.querySelector('[data-id="long-emojis"] .chat-text').classList.contains('clamped'));
   assert.equal(await long.locator('.chat-more').getAttribute('aria-expanded'),'true');
   assert.equal(await long.locator('.mp-ep-art').count(),40);
   assert.deepEqual(errors,[]);
   console.log('PASS: emoji and text clamp, expand and legacy fold state ('+(process.env.MP_EP_COLD_CLAMP?'cold':'warm')+' catalogue)');
   await browser.close();
   return;
 }
 const toggle=p.getByRole('button',{name:'Custom emoji'});
 const bar=p.locator('#chat .chat-inputrow');
 const field=bar.locator('textarea');
 const panel=p.locator('#mp-emoji-pocket');
 const row=p.locator('[data-id="dm-1"]');
 const send=bar.locator(".chat-send");
 const face=toggle.locator("svg");
 assert.equal(await face.evaluate(el=>getComputedStyle(el).color),await p.evaluate(()=>document.documentElement.dataset.theme==="light"?"rgb(10, 18, 48)":"rgb(255, 255, 255)"),"emoji face uses the theme foreground");
 assert.equal(await face.evaluate(el=>getComputedStyle(el).opacity),"1","the chat face is not dimmed");

 const iconGap=(await send.boundingBox()).x-((await toggle.locator("svg").boundingBox()).x+(await toggle.locator("svg").boundingBox()).width);
 assert.ok(iconGap>=0&&iconGap<=14,"emoji face stays right beside Send: "+iconGap);
 await field.fill('see you tonight ');
 await field.focus();
 if(process.env.MP_EP_KEYBOARD){
   await p.evaluate(()=>window.__epKeyboard(470,92));
   await p.waitForFunction(()=>{
     const row=document.querySelector('#chat .chat-inputrow');
     return Math.abs(visualViewport.offsetTop+visualViewport.height-row.getBoundingClientRect().bottom-6)<=3;
   });
   await p.waitForTimeout(300);
 }
 async function alignedComposerButtons(state){
   const drift=await face.evaluate(e=>{
     const centerY=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2;};
     return Math.abs(centerY(e)-centerY(e.closest('.chat-inputbar').querySelector('.chat-send')));
   });
   assert.ok(drift<1,`emoji face stays vertically centered with Send (${state}): ${drift}px`);
 }
 await alignedComposerButtons('single line');
 await field.fill('First line\nSecond line\nThird line');
 await p.waitForFunction(()=>document.querySelector('#chat .chat-inputbar textarea')?.clientHeight>=66);
 await alignedComposerButtons('multiline');
 await field.fill('see you tonight ');
 await p.waitForFunction(()=>document.querySelector('#chat .chat-inputbar textarea')?.clientHeight===36);
 await alignedComposerButtons('collapsed again');
 const b=await bar.boundingBox(), m=await row.boundingBox();
 const documentPosition=()=>p.evaluate(()=>{
   const d=document.scrollingElement;
   return {y:d.scrollTop,height:d.scrollHeight,header:document.querySelector('.dmx-pane > .dmx-head').getBoundingClientRect().top};
 });
 const closedPosition=await documentPosition();
 await toggle.evaluate(btn=>{
   window.__sawSobPop=false;
   new MutationObserver(records=>{if(records.length)window.__sawSobPop=true;}).observe(btn,{subtree:true,attributes:true,attributeFilter:['data-wf-pop']});
   window.__pocketTap=[];
   window.__backMotions=[];
   window.__epScrollCalls=[];
   for(const type of ['touchstart','touchend']){
     btn.addEventListener(type,e=>window.__pocketTap.push([type,e.defaultPrevented]),{once:true,passive:true});
   }
 });
 await toggle.tap();
 assert.equal(await p.evaluate(()=>window.__sawSobPop),!process.env.MP_REDUCE,'Sob animates only when motion is enabled');
 assert.equal(await toggle.locator('.mp-ep-confetti').count(),0);
 const smooth=await p.evaluate(()=>window.__epScrollCalls.filter(args=>args[0]?.behavior==='smooth').length);
 assert.equal(smooth,0,'the picker must not ask iOS to scroll the page under the open keyboard');
 const motionTargets=await p.evaluate(()=>window.__backMotions.filter(x=>x.node.matches('#chat>.chat-msgs')).length);
 assert.equal(motionTargets,0,'opening must never transform the chat list while the document scrolls');
 const consumed=await p.evaluate(()=>window.__pocketTap);
 assert.deepEqual(consumed,[['touchstart',true],['touchend',true]],'focused touch activation consumes the native focus-changing tap');
 assert.equal(await field.evaluate(e=>document.activeElement===e),true,'sparkle keeps the message field focused');
 await panel.waitFor({state:'visible'});
 assert.equal(await panel.locator('.mp-ep-search,input[type=search]').count(),0,'the category strip is the only way to browse');
 const categoryNames=['Recents','Vehicles','Style','Jewelry','City & Sport','Objects','Expressions','Drink','Lifestyles'];
 assert.deepEqual(await panel.locator('.mp-ep-cats button').evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label'))),categoryNames);
 assert.equal(await panel.locator('.mp-ep-cats button').first().locator('svg[data-category-icon="recents"]').count(),1);
 assert.equal(await panel.locator('.mp-ep-cats button').first().innerText(),'','Recents is visually a clock, not text');
 const available=JSON.parse(fs.readFileSync(path.join(ROOT,"emoji/misere/v61/catalog.json"))).filter(([id])=>!["king_von_no_smoke","birkin","cash_phone"].includes(id));
 await p.waitForFunction(n=>document.querySelectorAll('.mp-ep-section[data-section]:not([data-section="Recents"]) button').length===n,available.length);
 assert.equal(await panel.locator('.mp-ep-cats [data-category-emoji]').count(),8);
 assert.deepEqual(await panel.locator('.mp-ep-cats [data-category-emoji]').evaluateAll(icons=>
   icons.map(icon=>[icon.closest('button').getAttribute('aria-label'),icon.dataset.categoryEmoji])
 ),[['Vehicles','g_wagon'],['Style','lv_belt'],['Jewelry','royal_oak'],['City & Sport','yorkdale'],
    ['Objects','mavic'],['Expressions','black_heart'],['Drink','dusse'],['Lifestyles','blunt']]);
 assert.equal(await panel.locator('[data-category="All"],[data-section="All"]').count(),0,'no aggregate tab or hidden aggregate gallery');
 assert.equal(await panel.locator('.mp-ep-section:not([data-section="Recents"]) button').count(),available.length,'all active emoji remain in their named categories');
 const recentsTab=panel.getByRole('button',{name:'Recents',exact:true});
 const recentsSection=panel.locator('[data-section="Recents"]');
 assert.equal(await recentsTab.getAttribute('aria-pressed'),'true','a fresh picker opens on Recents, not All');
 assert.equal(await recentsSection.innerText(),'No recent emoji yet');
 assert.ok(await panel.locator('.mp-ep-grid').evaluate(grid=>{
   const r=grid.querySelector('[data-section="Recents"]').getBoundingClientRect(), g=grid.getBoundingClientRect();
   return r.left<=g.left+1&&r.right>=g.right-1&&grid.scrollLeft<2;
 }),'empty Recents shows its own viewport at the start of the rail');
 const allTiles=panel.locator('.mp-ep-section:not([data-section="Recents"]) [data-emoji]');
 await p.waitForTimeout(330);
 if(process.env.MP_EP_RECENT_SHOTS)await panel.screenshot({path:'/tmp/recents-empty-'+process.env.MP_THEME+'.png'});
 const openPosition=await documentPosition();
 for(const key of Object.keys(closedPosition))
   assert.ok(Math.abs(closedPosition[key]-openPosition[key])<2,'the document and header stay anchored: '+key+': '+JSON.stringify([closedPosition,openPosition]));
 if(process.env.MP_EP_KEYBOARD){
   const keyboardGap=await bar.evaluate(e=>visualViewport.offsetTop+visualViewport.height-e.getBoundingClientRect().bottom);
   assert.ok(keyboardGap>=-1&&keyboardGap<=60,'the composer clears the panned keyboard: '+keyboardGap);
 }
 if(!process.env.MP_REDUCE)assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('#chat>.chat-msgs')).transitionProperty),'height','picker resizes the transcript without translating the document');

 const scroll=await panel.locator('.mp-ep-grid').evaluate(el=>{
   const css=getComputedStyle(el);el.scrollLeft=240;
   const out={x:el.scrollWidth>el.clientWidth,y:el.scrollHeight>el.clientHeight,
     scrolled:el.scrollLeft>0,axis:css.touchAction};
   el.scrollLeft=0;return out;
 });
 assert.deepEqual(scroll,{x:true,y:false,scrolled:true,axis:'pan-x'},'the two-row picker scrolls horizontally only');
 await field.evaluate(e=>{
   e.value='💀💀 🍾\n'+String.fromCharCode(0xe100,0xe101,0xe102,0xe103);
   e.dispatchEvent(new Event('input',{bubbles:true}));
 });
 await p.waitForTimeout(260);
 if(await field.evaluate(e=>e.classList.contains('mp-ep-font'))) {
   await p.waitForFunction(()=>document.querySelector('#chat .chat-inputbar textarea').getAnimations().every(a=>a.playState!=='running'&&a.playState!=='pending'));
   const metric=await field.evaluate(e=>({pitch:parseFloat(getComputedStyle(e).lineHeight),height:e.clientHeight,scrollHeight:e.scrollHeight,style:e.style.height,value:e.value,cssHeight:getComputedStyle(e).height}));
   assert.ok(metric.pitch>=28&&metric.height>=62,'bitmap ink is shorter than the draft line pitch, including adjacent native emoji: '+JSON.stringify(metric));
 }
 await field.fill('see you tonight ');
 await p.waitForTimeout(260);
 await p.waitForFunction(()=>document.querySelector("#chat .chat-inputbar textarea").clientHeight===36);
 const widths=await panel.locator('.mp-ep-grid').evaluate(el=>{
   const g=el.querySelector('[data-section="Vehicles"]'), n=g.nextElementSibling;
   return {span:n.offsetLeft-g.offsetLeft, cells:Math.ceil(g.children.length/2)*g.firstElementChild.offsetWidth, art:g.querySelector('.mp-ep-art').offsetWidth};
 });
 assert.ok(Math.abs(widths.span-widths.cells)<8,'short categories use only their artwork columns, not a blank page: '+JSON.stringify(widths));
 assert.ok(widths.art>=35,'artwork uses more of the existing tile');
 const swatch=await allTiles.filter({hasText:':mp_ap_swatch:'}).locator('.mp-ep-art').evaluate(async el=>{
   const image=new Image();
   image.src=el.style.backgroundImage.slice(5,-2);
   await image.decode();
   return {version:new URL(image.src).searchParams.get('v'),pixels:image.naturalWidth,css:el.offsetWidth};
 });
 assert.deepEqual(swatch,{version:'7',pixels:448,css:36},'picker uses the sharper atlas without resizing the tile');
 const layout=await panel.evaluate(e=>({blur:getComputedStyle(e).backdropFilter,rows:getComputedStyle(e.querySelector('.mp-ep-section')).gridTemplateRows}));
 assert.equal(layout.blur,'none','no live re-blur on the animating WebKit surface');
 assert.equal(layout.rows,'46px 46px','picker separates the two rows without shrinking the art');
 const b1=await bar.boundingBox(), m1=await row.boundingBox();
 assert.ok(Math.abs(b1.y-b.y)<2,'picker leaves composer position unchanged');
 assert.ok(m.y-m1.y>=100,'latest bubble made room for the tray: '+JSON.stringify([m.y,m1.y]));
 const trayBox=await panel.boundingBox();
 assert.ok(m1.y+m1.height<=trayBox.y-4,'last bubble fully clears the tray: '+JSON.stringify([m1,trayBox]));
 assert.equal(await panel.getByRole('button',{name:/incense/i}).count(),0);
 assert.equal(await panel.getByRole('button',{name:'Vehicles'}).locator('.mp-cd-box').count(),1,'category reuses checkout material');
 const garage=panel.getByRole('button',{name:'Vehicles',exact:true});
 await garage.click();
 const garageTiles=panel.locator('.mp-ep-section[data-section="Vehicles"] [data-emoji]');
 assert.equal(await garageTiles.count(),25);
 const keyTypes=['maybach_key','bmw_key','porsche_key','range_rover_key','rolls_royce_key','bentley_key'];
 for(const k of keyTypes)assert.equal(await garageTiles.filter({has:p.locator('.mp-ep-art')}).evaluateAll((items,id)=>items.filter(e=>e.dataset.emoji===id).length,k),1);
 assert.equal(await p.evaluate(()=>window.MPChatEmoji.encode(String.fromCharCode(0xe14c,0xe14d,0xe14e,0xe14f,0xe150,0xe151))),
   ':mp_maybach_key::mp_bmw_key::mp_porsche_key::mp_range_rover_key::mp_rolls_royce_key::mp_bentley_key:');
 const savedBeforeKey=await field.inputValue();
 await panel.locator('[data-section="Vehicles"] [data-emoji="bentley_key"]').click();
 assert.ok((await field.evaluate(e=>window.MPChatEmoji.encode(e.value))).includes(':mp_bentley_key:'),'the sixth key inserts from the new sprite');
 await field.fill(savedBeforeKey);
 const sport=panel.getByRole('button',{name:'City & Sport',exact:true});
 assert.equal(await panel.locator('[data-section="City & Sport"]').getByRole('button',{name:'Yorkdale Mall',exact:true}).count(),1,'Yorkdale belongs to City & Sport');
 await p.waitForTimeout(580);
 await panel.locator('.mp-ep-grid').evaluate(el=>{
   const next=el.querySelector('[data-section="Vehicles"]').nextElementSibling;
   el.scrollLeft+=next.getBoundingClientRect().left-el.getBoundingClientRect().left;
 });
 await p.waitForFunction(()=>document.querySelector('.mp-ep-cats [aria-pressed="true"]')?.dataset.category==='Style');
 assert.equal(await panel.getByRole('button',{name:'Style',exact:true}).getAttribute('aria-pressed'),'true','swiping past Vehicles highlights Style');
 assert.equal(await p.evaluate(()=>document.querySelector('[data-section="City & Sport"] .mp-ep-art')
   .getAnimations().length),0,'crossing a category seam never animates or scales the artwork');
 // Dismiss, reverse the animation, and finish at the same dock position.
 await toggle.tap();
 if(!process.env.MP_REDUCE)assert.equal(await panel.isVisible(),true,'closing keeps the picker painted for its exit');
 await toggle.tap();
 await panel.waitFor({state:'visible'});
 await p.waitForTimeout(360);
 assert.equal(await toggle.getAttribute('aria-expanded'),'true','a quick reversal supersedes the old close animation');
 assert.equal(await panel.evaluate(e=>e.inert),false);
 assert.ok(Math.abs((await bar.boundingBox()).y-b.y)<2,'quick reversal does not move the composer');
 assert.equal(await recentsTab.getAttribute('aria-pressed'),'true','reopening resets the selected category');
 assert.equal(await field.evaluate(e=>document.activeElement===e),true);

 await panel.getByRole('button',{name:'Expressions',exact:true}).click();
 await panel.locator('[data-section="Expressions"]').getByRole('button',{name:'Black flaming heart',exact:true}).click();
 assert.equal(await field.evaluate(e=>window.MPChatEmoji.encode(e.value).replace(/\u00a0/g," ")),'see you tonight :mp_black_heart:');
 assert.equal(await field.evaluate(e=>document.activeElement===e),true,'tap returns to message field');
 await toggle.tap();
 await panel.waitFor({state:'hidden'});
 await toggle.tap();
 await panel.waitFor({state:'visible'});
 assert.equal(await recentsTab.getAttribute('aria-pressed'),'true','a populated picker also opens on Recents');
 assert.equal(await recentsSection.locator('button').first().getAttribute('data-emoji'),'black_heart','most recent emoji is first');
 assert.ok(await panel.locator('.mp-ep-grid').evaluate(grid=>
   grid.querySelector('[data-section="Vehicles"]').getBoundingClientRect().left>=grid.getBoundingClientRect().right-1
 ),'Vehicle tiles do not spill into the Recents viewport');
 if(process.env.MP_EP_RECENT_SHOTS)await panel.screenshot({path:'/tmp/recents-filled-'+process.env.MP_THEME+'.png'});
 const cruiser=panel.locator('[data-section="Vehicles"]').getByRole('button',{name:'Toronto Police cruiser',exact:true});
 assert.equal(await cruiser.count(),1,'the cruiser belongs to Vehicles');
 await field.fill('see you tonight ');
 await garage.click();
 await cruiser.click();
 await sport.click();
 await panel.locator('[data-section="City & Sport"]').getByRole('button',{name:'Yorkdale Mall',exact:true}).click();
 const draft=await field.inputValue();
 if(await field.evaluate(e=>e.classList.contains('mp-ep-font'))){
   assert.ok(draft.includes(String.fromCharCode(0xe13d,0xe14b)),'new bitmap glyphs are appended, never reindexed');
   assert.equal(await field.evaluate(e=>e.classList.contains('mp-ep-bitmap-draft')),true,'new glyphs get the same draft line spacing');
 }
 assert.equal(await field.evaluate(e=>window.MPChatEmoji.encode(String.fromCharCode(0xe100,0xe11c,0xe13d,0xe148,0xe14a,0xe14b))),':mp_g_wagon::mp_cuban::mp_toronto_police_cruiser::mp_cartier_love::mp_diamond_grillz::mp_yorkdale:');
 const additions=['chanel_belt','face_mask','fendi_belt','ferragamo_belt','gucci_belt','luxury_hanger','pyrex','russian_cream','sony_xplod'];
 assert.equal(await field.evaluate((_,length)=>window.MPChatEmoji.encode(String.fromCharCode(...Array.from({length},(_,i)=>0xe152+i))),additions.length),
   additions.map(id=>':mp_'+id+':').join(''),'new glyphs append after the six keys');
 for(const id of additions)assert.equal(await panel.locator('[data-emoji="'+id+'"]').count(),1);
 const beforeNewArt=await field.inputValue();
 await panel.getByRole('button',{name:'Objects',exact:true}).click();
 await panel.locator('[data-emoji="pyrex"]').click();
 assert.ok((await field.evaluate(e=>window.MPChatEmoji.encode(e.value))).endsWith(':mp_pyrex:'),'new artwork inserts like existing emojis');
 await field.fill(beforeNewArt);
 console.log('Native bitmap font:' ,await field.evaluate(e=>e.classList.contains('mp-ep-font')));
 if(process.env.MP_EMOJI_SHOTS) {
   await panel.getByRole('button',{name:'Expressions',exact:true}).click();
   await p.waitForTimeout(620);
   const original=await field.inputValue();
   await field.evaluate(e=>{
     // Compare the user’s screenshot lineup in the native text field.
     const picks=[32,9,25,5,11,2];
     if(e.classList.contains('mp-ep-font')){e.value='💀💀 '+String.fromCharCode(...picks.map(i=>0xe100+i));e.dispatchEvent(new Event('input',{bubbles:true}));}
   });
   await p.screenshot({path:'/tmp/mp-pocket-optics-'+process.env.MP_THEME+'.png',animations:'disabled'});
   await field.evaluate((e,value)=>{e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));},original);
 }
 await toggle.tap();
 await panel.waitFor({state:'hidden'});
 assert.equal(await field.evaluate(e=>document.activeElement===e),true,'closing also keeps the draft focused');
 await p.waitForTimeout(250);
 const restored=await row.boundingBox();
 const restoredBar=await bar.boundingBox();
 assert.ok(Math.abs((restoredBar.y-restored.y)-(b.y-m.y))<3,'closing restored the gap to the composer even if the new emoji wraps the draft');
 assert.deepEqual(await documentPosition(),closedPosition,'closing and composer growth do not move the document or header');
 assert.equal(await field.evaluate(e=>window.MPChatEmoji.encode(e.value).replace(/\u00a0/g," ")),'see you tonight :mp_toronto_police_cruiser::mp_yorkdale:');
 await bar.getByRole('button',{name:'Send',exact:true}).click();
 const bubble=p.locator('.chat-bubble').filter({has:p.getByRole('img',{name:'Toronto Police cruiser',exact:true})});
 await bubble.waitFor();
 await bubble.getByRole('img',{name:'Yorkdale Mall',exact:true}).waitFor();
 assert.ok((await bubble.innerText()).includes('see you tonight'));
 assert.ok(packets.some(q=>q.text.replace(/\u00a0/g,' ')==='see you tonight :mp_toronto_police_cruiser::mp_yorkdale:' && q.dm==='test-dm'),'emoji serializes normally, keeps DM route: '+JSON.stringify(packets));
 if(process.env.MP_LONG_HISTORY){
   const y=await p.evaluate(()=>{
     const root=MPChat.scrollRoot();
     root.scrollTo({top:root.scrollHeight-root.clientHeight-260,behavior:'instant'});
     return root.scrollTop;
   });
   await toggle.tap();
   await panel.waitFor({state:'visible'});
   await p.waitForTimeout(600);
   assert.ok(Math.abs(y-await p.evaluate(()=>MPChat.scrollRoot().scrollTop))<2,'opening while reading older messages preserves the reading position');
   await toggle.tap();
   await panel.waitFor({state:'hidden'});
   assert.ok(Math.abs(y-await p.evaluate(()=>MPChat.scrollRoot().scrollTop))<2,'closing also preserves the reading position');
 }
 assert.deepEqual(errors,[]);
 console.log(available.length,'custom emoji (stable v61 namespace), category pills, anchored document and composer, transcript lift/restore, inline DM send');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
