/* Phone interaction regressions; all API/socket traffic is mocked. Run against a local static server.
   MP_BASE=http://localhost:8811 MP_PLAYWRIGHT=/path/to/playwright node tools/test-interactions.cjs */
const {chromium,webkit}=require(process.env.MP_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const OUT=process.env.MP_SHOTS||'/tmp/mp-interactions';fs.mkdirSync(OUT,{recursive:true});
const BASE=process.env.MP_BASE||'http://localhost:8811';
(async()=>{
 const browser=await (process.env.MP_BROWSER==='webkit'?webkit:chromium).launch();
 for(const [theme,width,motion] of [['light',390,'no-preference'],['dark',360,'no-preference'],['dark',390,'reduce']]){
  const ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',colorScheme:theme,reducedMotion:motion});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const user={username:'tester',numId:0,points:500,badges:[],powers:[],powersOn:[],bio:'A small profile bio'},threads=['thread-a','thread-b'].map((id,i)=>({id,kind:'dm',members:[user,{username:i?'b':'a',numId:i+1}],unread:2,last:{text:'hello',ts:Date.now()},lastTs:Date.now()}));
  const fm={customReactions:true,live:true,paused:true,idx:0,pos:1,startedAt:Date.now(),now:Date.now(),v:1,list:[{id:'track',title:'Test song',artist:'Artist',dur:240}],q:[],upNext:[],hist:[],stats:{}};
  let avatar=null,reads=0,inboxes=0,holdInbox=null,holdA=null,holdCreate=null,creates=0;
  await ctx.route('https://api.misereperdue.com/**',async r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname,H={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
   const reply=o=>r.fulfill({contentType:'application/json',headers:H,body:JSON.stringify(o)});
   if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:H});
   if(path==='/api/avatar'&&req.method()==='POST'){avatar=req.postDataJSON().image;return reply({ok:true,avatarV:1});}
   if(path.endsWith('/read')){reads++;return reply({ok:true});}
   if(path==='/api/dms'&&req.method()==='POST'){creates++;assert.equal(req.postDataJSON().title,'New friends');if(holdCreate)await new Promise(resolve=>holdCreate=resolve);return reply({ok:true,thread:threads[1]});}
   if(path==='/api/dms'){inboxes++;if(holdInbox)await new Promise(resolve=>holdInbox=resolve);return reply({ok:true,threads});}
   if(path==='/api/dms/thread-a/messages'){if(holdA)await new Promise(resolve=>holdA=resolve);return reply({ok:false,error:'stale'});}
   if(path==='/api/ws-ticket')return reply({ok:true,ticket:'mock'});
   if(path==='/api/dms/thread-b/messages')return reply({ok:true,thread:threads[1],messages:[]});
   if(path==='/api/feed/people')return reply({ok:true,users:[{username:'b',numId:2},{username:'bob',numId:3}]});
   if(path==='/api/media/demo')return r.fulfill({headers:H,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')});
   if(path==='/api/feed')return reply({ok:true,posts:[{id:'p3',author:'b',authorInfo:{username:'b',following:true},text:'Followed',media:[],createdAt:Date.now(),replyCount:0,stars:1},{id:'p4',author:'bob',authorInfo:{username:'bob'},text:'Other',media:['video'],mk:{video:'video'},createdAt:Date.now(),replyCount:0,stars:0}]});
   if(path==='/api/directory')return reply({ok:true,brands:[{id:'nike',name:'Nike'}],posts:[{id:'p3',author:'b',text:'Nice',stars:2}]});
   if(path==='/api/me'||path.startsWith('/api/user/'))return reply({ok:true,user});
   if(path==='/api/fm')return reply({ok:true,fm});
   return reply({ok:true,messages:[],users:[],threads:[],fm});
  });
  await p.addInitScript(user=>{localStorage.setItem('chat_token','test');sessionStorage.setItem('mp-splash-shown','1');class WS{constructor(url){this.readyState=0;setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen({});if(!String(url).includes('/fm/'))setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify({t:'hello',you:user,messages:[{id:'seen-test',user:'a',text:'Hello',ts:Date.now()}],badges:{},pw:{},online:1,caps:{}})}),20);},20);}send(raw){const v=JSON.parse(raw);if(v.t==="public_seen")this.onmessage({data:JSON.stringify({t:v.t,id:v.id,readers:[{name:"tester",av:0}],total:1})});}close(){}addEventListener(t,f){this['on'+t]=f;}}WS.OPEN=1;window.WebSocket=WS;},user);
  await p.goto(BASE+'/#journal',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.MPChat&&window.MPProfiles&&window.MPDM&&MPChat.getMe());
  await p.waitForTimeout(600);
  p.setDefaultTimeout(5000);
  await p.locator('.chat-msg[data-id="seen-test"] .chat-seen img[alt="tester"]').waitFor();
  const inputBar=p.locator('.chat-inputbar textarea');
  await inputBar.fill('a long message '.repeat(20));await p.waitForTimeout(350);
  await p.waitForFunction(()=>document.querySelector(".chat-inputbar textarea").offsetHeight>60);
  await p.waitForTimeout(450);assert.equal(await p.locator('#mp-dock').evaluate(n=>getComputedStyle(n).opacity),'0');
  await inputBar.blur();await p.waitForTimeout(520);assert.equal(await p.locator('#mp-dock').evaluate(n=>getComputedStyle(n).opacity),'1');
  await p.screenshot({path:OUT+'/typing-'+theme+'.png'});
  await inputBar.fill('');await inputBar.blur();await p.waitForFunction(()=>document.querySelector('.chat-inputbar textarea').offsetHeight===36);
  await p.evaluate(()=>location.hash='#globe');await p.locator('.gl-toggle').waitFor();
  await p.waitForTimeout(500);await p.screenshot({path:OUT+'/feed-'+theme+'.png'});
  const sound=p.locator('.fd-ph-snd').first();
  await sound.evaluate(n=>{const video=n.parentElement.querySelector('video');const paused=video.paused,muted=video.muted;n.click();if(video.paused!==paused||video.muted===muted)throw Error('mute changed playback');});
  await p.evaluate(()=>MPMediaViewer({author:'b',media:['demo'],createdAt:Date.now()}));
  await p.waitForTimeout(300);
  assert(await p.locator('.fd-v-frame img').evaluate(n=>n.getBoundingClientRect().bottom<=document.querySelector('.fd-v-info').getBoundingClientRect().top));
  const file=p.waitForEvent('download');await p.locator('.fd-download').click();assert.match((await file).suggestedFilename(),/demo.png/);
  await p.locator('.fd-viewer').evaluate(n=>n._close());await p.waitForTimeout(280);
  await p.getByRole('tab',{name:'Following',exact:true}).click();
  await p.locator('.fd-post[data-id="p3"]').first().waitFor();assert.equal(await p.locator('.fd-post[data-id="p4"]').count(),0);
  await p.locator('.gl-toggle').click();await p.locator('.gl-search input').fill('b');
  await p.locator('.gl-result').first().waitFor();await p.waitForTimeout(300);
  await p.screenshot({path:OUT+'/directory-'+theme+'.png'});
  await p.evaluate(()=>location.hash='#journal');await inputBar.waitFor();
  // Exercise the real settings file input, preview, pinch/pan clamp and upload callback.
  await p.evaluate(()=>MPChat.openUserSheet('tester'));
  await p.locator('.mp-profile-summary-open').waitFor();
  await p.evaluate(()=>document.querySelector('.mp-profile-bar')._edit());
  const image=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=600;c.height=300;const x=c.getContext('2d');x.fillStyle='red';x.fillRect(0,0,300,300);x.fillStyle='blue';x.fillRect(300,0,300,300);return c.toDataURL('image/png').split(',')[1];});
  const input=p.locator('.chat-sheet input[type=file]').first();await input.setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
  await p.locator('.mp-avatar-crop').waitFor();await p.waitForTimeout(500);
  assert(await p.locator('.mp-avatar-frame').evaluate(n=>n.clientWidth>150));
  assert.equal(await p.locator('.mp-avatar-crop input[type=range]').count(),1);await p.locator('.mp-avatar-frame').dblclick();
  await p.locator('.mp-avatar-frame').evaluate(n=>{n.dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,clientX:100,clientY:100,bubbles:true}));n.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,clientX:1000,clientY:1000,bubbles:true}));n.dispatchEvent(new PointerEvent('pointerup',{pointerId:1,bubbles:true}));});
  await p.locator('.mp-avatar-frame').evaluate(n=>{const send=(type,id,x,y)=>n.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true}));send('pointerdown',2,50,50);send('pointerdown',3,150,50);send('pointermove',3,200,50);send('pointerup',2,50,50);send('pointerup',3,200,50);});
  assert.equal(await p.locator('.mp-avatar-frame').evaluate(n=>n.firstChild.offsetHeight/n.clientWidth),3,'pinch zoom');
  const bounds=await p.locator('.mp-avatar-frame').evaluate(n=>{const f=n.getBoundingClientRect(),i=n.querySelector('img').getBoundingClientRect();return i.left<=f.left+1&&i.top<=f.top+1&&i.right>=f.right-1&&i.bottom>=f.bottom-1;});assert(bounds,'crop cannot expose empty corners');
  await p.screenshot({path:`${OUT}/avatar-${theme}-${motion}.png`});
  await p.getByRole('button',{name:'Use photo',exact:true}).click();
  await p.waitForFunction(()=>!document.querySelector('.mp-avatar-crop'));
  await p.waitForTimeout(150);assert(avatar&&avatar.startsWith('data:image/jpeg;'),'cropped upload');
  assert.deepEqual(await p.evaluate(async data=>{const i=new Image();i.src=data;await i.decode();return [i.width,i.height]},avatar),[256,256]);
  await p.evaluate(()=>MPProfiles.closeBar(true));
  // One measured sliding indicator moves between unequal width tabs.
  await p.locator('.dmx-pill [data-m=dms]').click();await p.waitForTimeout(500);
  await p.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('.dmx-pill .mp-menu-tab-ind')).transform).m41>1);
  assert.equal(await p.locator('.dmx-pill button.on').getAttribute('data-m'),'dms');
  // Opening A then B: a late error from A must never kick the user out of B.
  holdA=true;await p.evaluate(()=>MPDM.open('dms','thread-a'));await p.waitForTimeout(60);
  await p.evaluate(()=>MPDM.open('dms','thread-b'));await p.waitForTimeout(120);if(typeof holdA==='function')holdA();holdA=null;await p.waitForTimeout(150);
  assert.equal(await p.evaluate(()=>MPDM.target()),'thread-b');
  await p.evaluate(()=>MPChat.dmIngest('thread-b',[{id:'long-text',text:'Long message '.repeat(30),user:'b',ts:Date.now()}]));
  const more=p.locator('.chat-more').first();await p.waitForTimeout(550);await p.screenshot({path:OUT+'/long.png'});await more.click();await p.waitForTimeout(350);
  assert.equal(await more.getAttribute('aria-expanded'),'true');assert.equal(await p.locator('.msg-popup').count(),0);
  await more.click();
  // A burst of incoming messages coalesces receipts.
  reads=0;await p.evaluate(()=>{for(let i=0;i<8;i++)document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_msg',threadId:'thread-b',m:{id:'m'+i,user:'b',text:'hi',ts:Date.now()}}}));});
  await p.waitForTimeout(300);assert(reads>=1&&reads<=2,'read receipts coalesced');
  reads=0;await p.evaluate(()=>{document.getElementById('journal').classList.remove('on');document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_msg',threadId:'thread-b',m:{id:'hidden',user:'b',text:'unseen',ts:Date.now()}}}));});
  await p.waitForTimeout(250);assert.equal(reads,0,'hidden chat is not marked read');assert((await p.evaluate(()=>MPDM.state.threads.find(t=>t.id==='thread-b').unread))>0);
  await p.evaluate(()=>document.getElementById('journal').classList.add('on'));for(let tries=0;tries<30&&!reads;tries++)await p.waitForTimeout(50);assert.equal(reads,1,'returning to chat marks read');
  await p.evaluate(()=>MPDM.open('dms'));await p.waitForTimeout(200);
  holdInbox=true;inboxes=0;await p.evaluate(()=>{for(let i=0;i<5;i++)document.dispatchEvent(new Event('mp-live-connected'));});await p.waitForTimeout(100);assert.equal(inboxes,1,'deduplicated inbox requests');if(typeof holdInbox==='function')holdInbox();holdInbox=null;await p.waitForTimeout(150);
  await p.screenshot({path:`${OUT}/dms-${theme}-${motion}.png`});
  // The new message composer uses the same morph and closes through its shared controls.
  await p.locator('[data-act=new]').click();await p.locator('.dmx-inline-sheet').waitFor();await p.waitForTimeout(500);assert(await p.locator('.mp-profile-bar').evaluate(n=>n.getBoundingClientRect().height>200),'new DM morph fits the form');
  await p.screenshot({path:`${OUT}/new-dm-${theme}-${motion}.png`});
  for(const name of ['b','bob']){
    await p.locator('.dmx-inline-sheet input[name=to]').fill(name);
    await p.locator('.dm-matches button').first().click();
  }
  await p.locator('.dmx-inline-sheet input[name=title]').fill('New friends');holdCreate=true;
  await p.locator('.dmx-inline-sheet form').evaluate(f=>{f.requestSubmit();f.requestSubmit();});await p.waitForTimeout(100);assert.equal(creates,1,'start submitted only once');
  await p.evaluate(()=>MPProfiles.closeBar(true));if(typeof holdCreate==='function')holdCreate();holdCreate=null;await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>MPDM.target()),null,'cancelled create does not reopen thread');
  // Call resources are released even when a peer disconnects or a call ends.
  await p.evaluate(()=>{window.callClean={stopped:0,disconnected:0,closed:0};const track={stop(){callClean.stopped++;}};const stream={getTracks:()=>[track],getAudioTracks:()=>[track]};Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>stream}});window.RTCPeerConnection=class{};window.AudioContext=class{createMediaStreamSource(){return {connect(){},disconnect(){callClean.disconnected++;}};}createAnalyser(){return {fftSize:32,disconnect(){callClean.disconnected++;},getByteTimeDomainData(a){a.fill(128);}};}close(){callClean.closed++;return Promise.resolve();}};MPChat.wsSend=()=>true;MPDM.call('thread-b');});
  await p.waitForTimeout(100);await p.evaluate(()=>MPDM.leave());assert.deepEqual(await p.evaluate(()=>callClean),{stopped:1,disconnected:2,closed:1});

  // Personal emoji choices, validation, storage and cross-account isolation.
  await p.evaluate(()=>MPFM.open());await p.locator('[data-a=reactions-edit]').waitFor();await p.locator('[data-a=reactions-edit]').click();
  await p.locator('[data-reaction-slot="0"]').fill('hello');await p.locator('[data-a=reactions-save]').click();assert.match(await p.locator('.fm-reaction-status').textContent(),/one emoji/);
  await p.locator('[data-reaction-slot="0"]').fill('🥹');await p.screenshot({path:`${OUT}/reactions-${theme}-${motion}.png`});await p.locator('[data-a=reactions-save]').click();
  assert.equal(await p.evaluate(()=>MPFM.emojis()[0]),'🥹');
  await p.evaluate(()=>MPFM.setMe({username:'other'}));assert.equal(await p.evaluate(()=>MPFM.emojis()[0]),'🔥');await p.evaluate(()=>MPFM.setMe({username:'tester'}));assert.equal(await p.evaluate(()=>MPFM.emojis()[0]),'🥹');
  await p.evaluate(()=>MPProfiles.closeBar(true));
  // Scroll guards, horizontal guards, cancellation, keyboard dismissal and menu dismissal.
  await p.evaluate(()=>{const s=MPProfiles.openSheet({title:'Gesture test'});s.body.innerHTML='<div style="height:700px">Scrollable content</div><input aria-label="Test keyboard">';window.testSheet=s;});
  await p.waitForTimeout(450);
  async function swipe(dx,dy,cancel=false){await p.evaluate(({dx,dy,cancel})=>{const n=document.querySelector('.mp-profile-bar-scroll');const at=(type,x,y)=>{const event=new Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'touches',{value:type==='touchend'||type==='touchcancel'?[]:[{identifier:1,target:n,clientX:x,clientY:y}]});n.dispatchEvent(event);};at('touchstart',100,100);at('touchmove',100+dx,100+dy);at(cancel?'touchcancel':'touchend',100+dx,100+dy);},{dx,dy,cancel});await p.waitForTimeout(500);}
  await p.locator('.mp-profile-bar-scroll').evaluate(n=>n.scrollTop=70);await swipe(0,100);assert.equal(await p.locator('.mp-profile-bar').count(),1,'inner scrolling retained');
  await p.locator('.mp-profile-bar-scroll').evaluate(n=>n.scrollTop=0);await swipe(100,10);assert.equal(await p.locator('.mp-profile-bar').count(),1,'horizontal movement retained');
  await swipe(0,100,true);assert.equal(await p.locator('.mp-profile-bar').count(),1,'cancel retains menu');
  await p.locator('[aria-label="Test keyboard"]').focus();await p.waitForTimeout(150);await p.locator('.mp-profile-bar-scroll').evaluate(n=>n.scrollTop=0);await swipe(0,100);assert.equal(await p.locator('.mp-profile-bar').count(),0,'down swipe closes menu: '+JSON.stringify(await p.evaluate(()=>{const a=[];let n=document.querySelector('.mp-profile-bar-scroll');while(n){if(n.scrollHeight>n.clientHeight)a.push({c:n.className,top:n.scrollTop});n=n.parentElement;}return a;})));assert(await p.evaluate(()=>document.activeElement.tagName!=='INPUT'),'down swipe blurs keyboard');
  assert.equal(await p.evaluate(async()=>{const bar=document.createElement('div');bar.className='fm-tabs';bar.innerHTML='<button class="is-on">One</button><button>Two</button>';document.body.append(bar);await new Promise(requestAnimationFrame);bar.remove();await new Promise(requestAnimationFrame);document.body.append(bar);await new Promise(requestAnimationFrame);const count=bar.querySelectorAll('.mp-menu-tab-ind').length;bar.remove();return count;}),1,'remounted pills retain exactly one slider');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'phone has no horizontal overflow');
  assert.deepEqual(errors,[]);console.log(`PASS ${theme} ${width}px ${motion}`);await ctx.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
