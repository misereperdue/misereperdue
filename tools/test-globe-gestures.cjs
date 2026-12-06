// Globe touch gestures (dc, Dec 6e): Follow shows in the photo viewer for someone else's photo, a swipe down closes
// the viewer (a short pull springs back), and hold-and-slide on the action pill picks the button you let go on.
// Chromium with touch (CDP touch events). Local assets, mocked APIs/WebSockets only.
// Run: node tools/test-globe-gestures.cjs
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-globe-gestures';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif'};
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const browser=await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});const errors=[];
 await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');window.__shared=[];navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve();};});
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[],online:1,caps:{}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname.startsWith('/api/avatarimg/')||u.pathname.startsWith('/api/media/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};
  if(u.pathname==='/api/feed')d={ok:true,posts:[{id:'p1',author:'other',authorInfo:{username:'other'},text:'a photo',media:['m1'],createdAt:Date.now()-6e4,stars:0,starred:false,replyCount:0}],next:null};
  else if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/social')d={ok:true,isFollowing:false,followers:1,following:2};else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:other};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));const cdp=await c.newCDPSession(p);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const drag=async(x,y0,y1,steps=10,dt=16)=>{await touch('touchStart',x,y0);for(let i=1;i<=steps;i++){await touch('touchMove',x,y0+(y1-y0)*i/steps);await p.waitForTimeout(dt);}await touch('touchEnd');};
 await p.goto(ORIGIN+'/#globe');const post=p.locator('#feed-root .fd-post').first();await post.waitFor({timeout:15000});await p.waitForTimeout(600);
 // viewer: Follow for someone else's photo
 await post.locator('.fd-media img,.fd-media .fd-tile').first().click();const v=p.locator('.fd-viewer');await v.waitFor();
 await p.locator('.fd-v-follow .fd-follow').waitFor({timeout:5000});assert.equal((await p.locator('.fd-v-follow .fd-follow').innerText()).trim(),'Follow','Follow in the viewer');
 await p.waitForTimeout(400);await p.screenshot({path:OUT+'/viewer.png'});
 // short pull springs back; a long pull closes
 await drag(195,300,360);await p.waitForTimeout(450);assert.equal(await v.count(),1,'short pull keeps the viewer');
 assert.equal(await p.locator('.fd-v-strip').evaluate(e=>e.style.transform),'','springs back');
 await drag(195,300,520);await v.waitFor({state:'detached',timeout:3000});
 // hold and slide: start on Star, slide to Share, let go -> Share
 const acts=post.locator('.fd-acts');const star=await acts.locator('.fd-act').first().boundingBox(),sh=await acts.locator('.fd-share').boundingBox();
 await touch('touchStart',star.x+star.width/2,star.y+star.height/2);await p.waitForTimeout(400);
 assert.equal(await acts.evaluate(e=>e.classList.contains('is-slide')),true,'hold starts sliding');
 for(let i=1;i<=8;i++){await touch('touchMove',star.x+star.width/2+(sh.x-star.x)*i/8,star.y+star.height/2);await p.waitForTimeout(20);}
 assert.equal(await acts.locator('.fd-share').evaluate(e=>e.classList.contains('is-hover')),true,'Share lifts under the finger');
 await p.screenshot({path:OUT+'/slide.png'});
 await touch('touchEnd');await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>window.__shared.length),1,'letting go on Share shares');
 assert.equal(await acts.locator('.fd-star.is-on,.fd-act.is-on').count(),0,'the Star you started on was not pressed');
 // a quick tap still works as a tap
 await touch('touchStart',sh.x+sh.width/2,sh.y+sh.height/2);await touch('touchEnd');await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>window.__shared.length),2,'a tap still taps');
 assert.equal(await p.evaluate(()=>!!(window.MPChat&&MPChat.listenFromSong)),true,'posting a song can set now playing');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:'viewer Follow, swipe-down close + spring back, hold-and-slide action pill, tap'}));
 await browser.close();})().catch(e=>{console.error(e);process.exit(1)});
