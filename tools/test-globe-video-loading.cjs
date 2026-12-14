// Mobile Globe fixture: measure video requests before and after scrolling.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-globe-gestures';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif'};
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const engine=process.env.MP_ENGINE || 'chromium';const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']}:{});
 const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});const errors=[], requests=new Set();
 await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');window.__shared=[];navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve();};});
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[],online:1,caps:{}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname.startsWith('/api/media/')) requests.add(u.pathname); if(u.pathname.startsWith('/api/avatarimg/')||u.pathname.startsWith('/api/media/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};
  if(u.pathname==='/api/feed')d={ok:true,posts:Array.from({length:15},(_,i)=>({id:'p'+i,author:'other',authorInfo:{username:'other'},text:'A video',media:['m'+i],mk:{['m'+i]:'video'},createdAt:Date.now()-6e4-i,stars:0,starred:false,replyCount:0})),next:null};
  else if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/social')d={ok:true,isFollowing:false,followers:1,following:2};else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:other};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(ORIGIN+'/#globe');const post=p.locator('#feed-root .fd-post').first();await post.waitFor({timeout:15000});await p.waitForTimeout(600);

 const before = requests.size;
 assert.equal(await p.locator('.fd-ph video').count(), 15);
 const last = p.locator('.fd-ph video').last();
 await last.scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>!!document.querySelector('.fd-post[data-id=p14] video').getAttribute('src'));
 await p.waitForTimeout(500);
 assert.deepEqual(errors,[]);
 console.log({engine,initialRequests:before,afterScrolling:requests.size,lastLoaded:[...requests].some(x=>x.endsWith('/m14'))});
 if(process.env.EXPECT_LAZY) {
   assert(before<8,'only nearby videos start loading');
   assert([...requests].some(x=>x.endsWith('/m14')),'last video loads on scrolling');
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
