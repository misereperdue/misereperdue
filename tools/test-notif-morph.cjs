// Notification tray morphs out of the bottom dock (#mp-dock, html.mp-bnav) on every page and grows upward. Mocked data. Chromium.
// MP_PLAYWRIGHT=<playwright> MP_CHROMIUM_PATH=<chrome> node tools/test-notif-morph.cjs
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-notif-morph';
fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.woff2':'font/woff2'};
const me={username:'tester',status:'dnd',member:true,vip:true,points:80,hasRecovery:true,hasPassword:true};
let unread=3,readCalls=0,socket;
const now=Date.now();
const notices=[
  {id:'n1',type:'gift',kind:'stars',from:'eden',n:5,ts:now-4e4,read:false},
  {id:'n2',type:'reply',kind:'thread-reply',from:'rich',threadId:'t1',threadTitle:'Hello',preview:'nice post',ts:now-3.6e6,read:false},
  {id:'n3',type:'mention',kind:'chat',from:'mira',preview:'hey @tester',ts:now-8.64e7,read:true},
  {id:'n4',type:'power',kind:'charm',from:'MISERY',name:'Halo',ts:now-1.8e5,read:true},
  {id:'n5',type:'whisper',kind:'whisper',from:'eden',preview:'psst',ts:now-7200e3,read:true},
  {id:'n6',type:'vip',kind:'vip-upgrade',from:'MISERY',ts:now-8.64e7*3,read:true},
  {id:'n7',type:'reaction',kind:'thread',from:'ava',threadId:'t2',preview:'liked this',ts:now-9e5,read:false},
  {id:'n8',type:'follow',kind:'forum',from:'jules',text:'@jules followed you',ts:now-1.2e8,read:true},
  {id:'n9',type:'gift',kind:'stars',from:'rich',n:20,ts:now-2.5e5,read:true}
];
(async()=>{
  const browser=await pw.chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark',serviceWorkers:'block'});
  await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');localStorage.setItem('theme','dark');document.documentElement.setAttribute('data-theme','dark');sessionStorage.setItem('rc_later','1');});
  await c.routeWebSocket(/api\.misereperdue\.com/,s=>{if(!/\/api\/fm\//.test(s.url())){socket=s;setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m0',user:'eden',text:'hi',ts:Date.now()-3e4}],online:1,caps:{}})),40);}});
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url()),H={'access-control-allow-origin':'*'};
    if(u.origin===ORIGIN){
      const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
      if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});
      return r.fulfill({status:404,body:''});
    }
    if(u.hostname!=='api.misereperdue.com')return r.fulfill({status:204,body:''});
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:H});
    let d={ok:true};
    if(u.pathname==='/api/me')d={ok:true,user:me};
    else if(u.pathname==='/api/messages')d={ok:true,messages:[],badges:{}};
    else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};
    else if(u.pathname==='/api/notifications')d={ok:true,notifications:notices,unread};
    else if(u.pathname==='/api/notifications/read'){readCalls++;unread=0;d={ok:true};}
    else if(u.pathname==='/api/forum/threads')d={ok:true,threads:[]};
    else if(u.pathname.startsWith('/api/user/'))d={ok:true,user:{username:u.pathname.split('/').pop()}};
    else if(u.pathname.startsWith('/api/avatarimg/')){const def=path.join(ROOT,'img/default-avatar.jpg');return r.fulfill({path:def,contentType:'image/jpeg'});}
    return r.fulfill({json:d,headers:H});
  });
  const p=await c.newPage();
  await p.goto(ORIGIN+'/#journal');
  await p.waitForFunction(()=>window.MPForum&&MPForum.showNotifications&&document.querySelector('#journal #chat-bell')&&document.querySelector('#mp-dock.is-signed-in'),null,{timeout:20000});
  await p.locator('#chat-bell[data-notice-unread="3"]').waitFor({state:'attached'});await p.locator('#mp-dock-bell[data-notice-unread="3"]').waitFor({state:'attached'});/* the dock bell (inside the profile bubble) carries the count */assert.equal(await p.locator('#chat-bell').getAttribute('data-notice-unread'),'3');assert.equal(readCalls,0,'loading Chat must not mark notifications read');
  await p.evaluate(()=>MPNav.show('forum'));await p.locator('#feed-root .fd').waitFor({state:'attached'});assert.equal(readCalls,0,'rendering Globe (the feed, #456) must not mark notifications read');
  await p.evaluate(()=>MPNav.show('journal'));
  unread=4;socket.send(JSON.stringify({t:'notif',n:{id:'live',type:'gift',from:'eden',n:1,ts:Date.now()}}));await p.waitForFunction(()=>document.querySelector('#chat-bell')?.dataset.noticeUnread==='4');
  assert.equal(await p.locator('.mp-ntf,.mp-toast').count(),0,'DND keeps the notification silent');assert.equal(readCalls,0);
  assert.equal(await p.locator('#mp-dock-bell').getAttribute('data-notice-unread'),'4','dock bell mirrors the unread count');
  if(await p.locator('#mp-dock[data-state=me]').count()===0)await p.locator('#mp-dock .nv-me').click();await p.locator('#mp-dock[data-state=me]').waitFor();await p.waitForTimeout(600);
  const stack=p.locator('#mp-dock-bell');
  await stack.locator('.mp-stack-face [data-glass="bell"]').waitFor();
  assert.equal(await stack.locator('.mp-stack-peek [data-glass="clock"]').count(),1);
  await stack.press('ArrowDown');
  const picker=p.getByRole('menu',{name:'Choose notifications or activity'});
  try {
    await picker.getByRole('menuitemradio',{name:'Notifications'}).locator('[data-glass="bell"]').waitFor();
    await picker.getByRole('menuitemradio',{name:'Activity'}).locator('[data-glass="clock"]').waitFor();
  } finally { await p.keyboard.press('Escape'); }
  assert.equal(readCalls,0,'opening the switcher does not mark notifications as read');
  await stack.click();
  const menu=p.locator('#mp-dock.is-ntf-bar .mp-ntf-morph');
  await menu.waitFor({timeout:8000});
  assert.equal((await menu.locator('.mp-profile-bar-head>strong').innerText()).trim(),'Notifications');
  assert.equal(await menu.locator('.mp-profile-bar-head [aria-label="Back"]').count(),1);
  await menu.locator('.mp-ntf-row').first().waitFor({timeout:8000});
  await p.waitForFunction(()=>document.querySelector('#chat-bell')?.hasAttribute('data-notice-unread')===false);assert.equal(readCalls,1,'only opening notifications marks read');
  const chips=(await menu.locator('.mp-ntf-chip').allInnerTexts()).map(s=>s.trim());
  // Today newest-first, then Earlier: gift, gift, halo, globe-like, globe-reply, whisper / mention, follow, vip
  assert.deepEqual(chips,[],'no type chips on notifications (dc, Dec 3)');
  assert.deepEqual((await menu.locator('.mp-ntf-h').allTextContents()).map(s=>s.trim()),['Today','Earlier']);
  assert.ok(await menu.locator('.mp-ntf-row.is-unread').count()>=1);
  assert.equal(await p.locator('.nav.is-ntf-bar, .nav .mp-ntf-morph').count(),0,'not on the shop nav');
  // Same chrome as the other top-bar menus (profile, Powers): no leftover inline list padding (forum-mount-patch), rows inside
  // the slim content padding, 28px corners, and the sheet is tall enough for its list (no clipped last row).
  await p.waitForFunction(()=>{const b=document.querySelector('.is-ntf-bar');return b&&!b.getAnimations().some(a=>a.playState==='running');},null,{timeout:5000});
  await p.waitForTimeout(150);
  const fit=await p.evaluate(()=>{const r=document.querySelector('.mp-ntf-morph'),bar=r.parentElement,hd=r.querySelector('.mp-profile-bar-head'),l=r.querySelector('.mp-ntf-list'),sc=r.querySelector('.mp-profile-bar-scroll'),row=r.querySelector('.mp-ntf-row');
    return {inline:l.getAttribute('style'),hdLeft:hd.getBoundingClientRect().left,rowLeft:row.getBoundingClientRect().left,radius:getComputedStyle(bar).borderTopLeftRadius,clip:sc.scrollHeight-sc.clientHeight,capped:bar.getBoundingClientRect().height>=470,backFocused:document.activeElement&&document.activeElement.getAttribute('aria-label')==='Back'};});
  assert.equal(fit.inline,null,'no inline style left on the list');
  assert.ok(fit.rowLeft-fit.hdLeft>=4&&fit.rowLeft-fit.hdLeft<=20,'rows sit inside the content padding ('+fit.rowLeft+' vs '+fit.hdLeft+')');
  assert.ok(Math.abs(parseFloat(fit.radius)-28)<=1,'top-bar menu corner radius ('+fit.radius+')');
  assert.ok(fit.capped||fit.clip<=1,'list fits when under the cap (clipped '+fit.clip+'px)');
  assert.equal(fit.backFocused,false,'no focus ring on Back when opened by tap');
    await p.waitForFunction(()=>{const b=document.querySelector('#mp-dock.is-ntf-bar');return b&&b.getBoundingClientRect().height>120;},null,{timeout:5000});
  const barBox=await p.locator('#mp-dock.is-ntf-bar').boundingBox();
  const view=p.viewportSize();
  assert.ok(barBox.height<=520,'sheet stays at the #187-sized cap, not full screen ('+barBox.height+')');
  assert.ok(barBox.height<view.height-120,'sheet is not near full screen');
  assert.ok(barBox.y>=0 && barBox.y+barBox.height<=view.height,'tray fits the inbox viewport');
  assert.ok(barBox.width>=Math.floor(view.width*0.88)-1,'sheet keeps the top bar width like the other top-bar menus ('+barBox.width+')');
  await p.waitForTimeout(300);
  await p.screenshot({path:process.env.MP_SHOT||`${OUT}/notif-morph-v3-dark.png`,fullPage:false});
  // Shop: there is no top bar any more, the same sheet grows out of the dock at the bottom edge
  await p.locator('.mp-profile-bar-head [aria-label="Back"]').click();
  await p.waitForFunction(()=>!document.querySelector('.is-ntf-bar'),null,{timeout:5000});
  await p.evaluate(()=>document.querySelector('.nav [data-view=shop]').click());
  await p.locator('#shop.on').waitFor();await p.waitForTimeout(500);
  await p.evaluate(()=>window.MPForum&&MPForum.showNotifications());
  await p.locator('#mp-dock.is-ntf-bar .mp-ntf-morph').waitFor({timeout:5000});
  await p.waitForFunction(()=>{const b=document.querySelector('.is-ntf-bar');return b&&!b.getAnimations().some(a=>a.playState==='running');},null,{timeout:5000});
  const shopBox=await p.locator('#mp-dock.is-ntf-bar').boundingBox();
  assert.ok(view.height-(shopBox.y+shopBox.height)<60,'on Shop the sheet is anchored at the bottom ('+(shopBox.y+shopBox.height)+')');
  assert.equal(await p.locator('.nav.is-ntf-bar, .nav .mp-ntf-morph').count(),0,'the hidden old nav never morphs');
  await c.close();await browser.close();
  console.log('ok notif morph');
})().catch(e=>{console.error(e);process.exit(1);});
