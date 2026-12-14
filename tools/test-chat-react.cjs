// Chat reaction picker (dc, Dec 6f, Dec 7): long press a bubble, the rest of the chat fades back, a small picker sits
// right on the bubble's edge; hold and slide onto a reaction and let go picks it (POST /api/react). Also: a tag page has its own Back.
// Chromium uses CDP touch; MP_ENGINE=webkit uses synthetic DOM touch events.
// Local assets, mocked APIs/WebSockets only.
// Run: node tools/test-chat-react.cjs
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-chat-react';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif'};
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const webkit=process.env.MP_ENGINE==='webkit';const browser=webkit ? await pw.webkit.launch() : await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});const errors=[],reacts=[];
 await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');window.__shared=[];navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve();};});
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hello there',ts:Date.now()-5000},{id:'m2',user:'tester',text:'mine',ts:Date.now()-2000}],online:1,caps:{}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname.startsWith('/api/avatarimg/')||u.pathname.startsWith('/api/media/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};if(u.pathname==='/api/react'){reacts.push(r.request().postDataJSON());}
  if(u.pathname==='/api/feed')d={ok:true,posts:[{id:'p1',author:'other',authorInfo:{username:'other'},text:'a photo',media:['m1'],createdAt:Date.now()-6e4,stars:0,starred:false,replyCount:0}],next:null};
  else if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/social')d={ok:true,isFollowing:false,followers:1,following:2};else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:other};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});

 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));const cdp=webkit?null:await c.newCDPSession(p);
 let touchX=0,touchY=0;
 const touch=(type,x,y)=>cdp?cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]}):p.evaluate(([type,x,y])=>{
  const event=new Event(type.toLowerCase(),{bubbles:true,cancelable:true});
  const changed=[{clientX:x,clientY:y,identifier:0}];
  Object.defineProperties(event,{touches:{value:type==='touchEnd'?[]:changed},changedTouches:{value:changed}});
  (type==='touchStart'?document.elementFromPoint(x,y):document).dispatchEvent(event);
 },[type,touchX=x??touchX,touchY=y??touchY]);
 await p.goto(ORIGIN+'/#journal');await p.locator('.dmx-globe-row').tap();const bub=p.locator('#chat .chat-msg[data-id=m1] .chat-bubble');await bub.waitFor({timeout:15000});await p.waitForTimeout(800);
 const b=await bub.boundingBox();await touch('touchStart',b.x+20,b.y+b.height/2);
 const selection=await p.evaluate(()=>{
  const transcript=document.querySelector('#chat .chat-msgs'),input=document.querySelector('#chat textarea');
  const maySelect=e=>e.dispatchEvent(new Event('selectstart',{bubbles:true,cancelable:true}));
  return {transcript:getComputedStyle(transcript).userSelect,selectRow:maySelect(transcript),selectInput:maySelect(input)};
 });
 assert.deepEqual(selection,{transcript:'none',selectRow:false,selectInput:true},'long press suppresses native transcript selection only');
 await p.waitForTimeout(650);
 const pk=p.locator('.chat-react-picker');await pk.waitFor({timeout:3000});await p.waitForTimeout(500);
 assert.equal(await p.locator('.chat-react-shade path').count(),1,'one dim layer with a cutout');
 const bb=await bub.boundingBox(),pb=await pk.boundingBox();const gap=bb.y-(pb.y+pb.height);assert(gap>=2&&gap<=12,'picker sits right above the bubble: '+gap);assert(pb.height<=42,'picker is small: '+pb.height);assert(Math.abs(pb.x-bb.x)<10,'picker lines up with the bubble edge: '+(pb.x-bb.x));
 const like=await pk.locator('.chat-react-opt').nth(1).boundingBox();
 for(let i=1;i<=8;i++){await touch('touchMove',b.x+20+(like.x+like.width/2-b.x-20)*i/8,b.y+b.height/2+(like.y+like.height/2-b.y-b.height/2)*i/8);await p.waitForTimeout(20);}
 assert.equal(await pk.locator('.chat-react-opt').nth(1).evaluate(e=>e.classList.contains('is-hover')),true,'reaction lifts under the finger');
 await p.screenshot({path:OUT+'/slide.png'});
 await touch('touchEnd');await p.waitForTimeout(700);
 assert.equal(reacts.length,1,'letting go reacts');assert.equal(reacts[0].id,'m1');assert.equal(reacts[0].emoji,'👍🏼');
 assert.equal(await pk.count(),0,'picker closed');await p.waitForTimeout(300);
 assert.equal(await p.locator('.chat-react-layer').count(),0,'dim layer removed');
 // let go on nothing: the picker stays for a tap
 await touch('touchStart',b.x+20,b.y+b.height/2);await p.waitForTimeout(650);await touch('touchEnd');await p.waitForTimeout(300);
 assert.equal(await pk.count(),1,'picker stays open after a plain long press');
 await pk.locator('.chat-react-opt').first().click();await p.waitForTimeout(600);assert.equal(reacts.length,2,'tap reacts');
 // tag page Back
 await p.goto(ORIGIN+'/#globe/tag/test');const tb=p.locator('.fd-taghead .fd-tagback');await tb.waitFor({timeout:15000});assert.equal(await tb.isVisible(),true,'tag page Back visible');
 await p.screenshot({path:OUT+'/tag.png'});await tb.click();await p.waitForFunction(()=>location.hash==='#globe');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:'react focus + slide-to-pick + tap, tag page Back'}));
 await browser.close();})().catch(e=>{console.error(e);process.exit(1)});
