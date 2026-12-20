// Chat-only swipe actions, local assets and mocked APIs. No production posts or deletes.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-chat-react';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.avif':'image/avif'};
const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true},other={username:'other',points:12,member:true};
(async()=>{const webkit=process.env.MP_ENGINE==='webkit';const browser=webkit ? await pw.webkit.launch() : await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,colorScheme:process.env.MP_THEME||'light',serviceWorkers:'block'});const errors=[],reacts=[],deletes=[];
 await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');window.__shared=[];window.__copied=[];
 Object.defineProperty(navigator,'clipboard',{value:{writeText(text){
   if(window.__denyCopy)return Promise.reject(new Error('Permission denied'));
   if(navigator.userActivation&&!navigator.userActivation.isActive)return Promise.reject(new Error('Not a user gesture'));
   window.__copied.push(text);return Promise.resolve();
 }}});navigator.share=(d)=>{window.__shared.push(d);return Promise.resolve();};});
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hello there\n<b>& 🧊',reactions:{tester:'♥️'},ts:Date.now()-5000},{id:'m2',user:'tester',text:'mine',ts:Date.now()-2000},{id:'m3',user:'other',text:'This is a wide message with several words that wraps at phone width. '.repeat(2),ts:Date.now()-1000}],online:1,caps:{chatReply:1}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname.startsWith('/api/avatarimg/')||u.pathname.startsWith('/api/media/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};if(u.pathname==='/api/delete')deletes.push(r.request().postDataJSON());if(u.pathname==='/api/react'){reacts.push(r.request().postDataJSON());}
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
 const actions=p.getByRole('group',{name:'Message actions'});
 const mine=p.locator('#chat .chat-msg[data-id=m2] .chat-bubble');
 async function swipe(node,dx,dy=0){
  const b=await node.boundingBox(),x=b.x+b.width*.75,y=b.y+b.height/2;
  await touch('touchStart',x,y);
  for(let i=1;i<=5;i++)await touch('touchMove',x+dx*i/5,y+dy*i/5);
  await touch('touchEnd',x+dx,y+dy);
 }
 assert.equal(await p.locator('.chat-react-badge').count(),0,'old reactions never render');
 async function hold(node){
  const b=await node.boundingBox(),x=b.x+b.width*.55,y=b.y+b.height/2;
  await touch('touchStart',x,y);
  await p.waitForTimeout(550);
  await touch('touchEnd',x,y);
 }
 async function checkBeside(node,mine,checkCompact=false){
  const b=await node.boundingBox(),face=await copy.locator('.chat-action-face').boundingBox();
  const gap=mine?b.x-face.x-face.width:face.x-b.x-b.width;
  assert.ok(gap>=4&&gap<=17,'Copy sits close to the inside edge: '+gap);
  assert.ok(Math.abs(b.y+b.height/2-face.y-face.height/2)<2,'Copy is vertically centered');
  assert.ok(face.x>=0&&face.x+face.width<=(await p.viewportSize()).width,'Copy stays in the viewport');
  if(checkCompact)assert.ok(face.width<45,'wide bubble uses the compact Copy button');
 }
 const copy=actions.getByRole('button',{name:'Copy',exact:true});
 const initial=await bub.boundingBox();
 await hold(bub);
 await copy.tap({timeout:3000,trial:true});
 assert.equal(await actions.getByRole('button').count(),1,'hold only offers Copy');
 assert.equal((await bub.boundingBox()).x,initial.x,'a hold on a short bubble does not slide it');
 await checkBeside(bub,false);
 await copy.tap();
 await actions.waitFor({state:'detached'});
 assert.deepEqual(await p.evaluate(()=>window.__copied),['hello there\n<b>& 🧊']);
 await swipe(bub,-8,55);
 await p.waitForTimeout(520);
 assert.equal(await actions.count(),0,'vertical movement does not reveal actions');
 await swipe(bub,60);await actions.waitFor({timeout:4000});
 assert.equal(await copy.count(),0,'swiping no longer offers Copy');
 assert.equal(await actions.getByRole('button',{name:'Delete message'}).count(),0,'non-author cannot delete a peer');
 await actions.getByRole('button',{name:'Reply',exact:true}).tap();
 await p.locator('.chat-reply-tray:not([hidden])').waitFor();
 await p.getByRole('button',{name:'Cancel reply'}).tap();
 await p.locator('#chat textarea').blur();
 await swipe(mine,-65);await actions.getByRole('button',{name:'Delete message'}).waitFor();
 assert.equal(await copy.count(),0);
 await p.keyboard.press('Escape');
 await actions.waitFor({state:'detached'});
 await hold(mine);
 await copy.waitFor();
 await copy.tap({trial:true});
 await checkBeside(mine,true);
 await p.screenshot({path:path.join(OUT,'hold-copy.png')});
 await p.evaluate(()=>{window.__denyCopy=true;});
 await copy.tap();
 await p.getByText('Couldn’t copy message', {exact:true}).waitFor();
 assert.equal(await actions.count(),1,'denied clipboard leaves the actions open');
 await p.evaluate(()=>{window.__denyCopy=false;});
 await copy.tap();await actions.waitFor({state:'detached'});
 assert.deepEqual(await p.evaluate(()=>window.__copied),['hello there\n<b>& 🧊','mine']);
 await p.waitForFunction(()=>!document.querySelector('[data-id="m2"] .chat-action-surface'));
 await mine.locator('..').evaluate(node=>node.closest('.chat-msg').focus());
 await p.keyboard.press('Shift+F10');
 await actions.getByRole('button',{name:'Delete message'}).waitFor();
 await p.keyboard.press('Escape');await actions.waitFor({state:'detached'});
 await mine.locator('..').evaluate(node=>node.closest('.chat-msg').focus());
 await p.keyboard.press('Shift+F10');
 await actions.getByRole('button',{name:'Delete message'}).click();
 assert.equal(deletes[0].id,'m2');
 await actions.waitFor({state:'detached'});
 await p.setViewportSize({width:320,height:740});
 const wide=p.locator('[data-id="m3"] .chat-bubble');
 await wide.scrollIntoViewIfNeeded();
 await p.waitForTimeout(350);
 await hold(wide);
 await copy.tap({trial:true,timeout:4000});
 await checkBeside(wide,false,true);
 await p.keyboard.press('Escape');
 assert.deepEqual(reacts,[]);
 assert.deepEqual(errors,[]);
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
