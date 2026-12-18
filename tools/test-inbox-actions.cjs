// Exercise the real inbox with mock participants and no real writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require('playwright');
const origin='https://misereperdue.com',root=path.join(__dirname,'..');
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const me={username:'fixture',numId:1,member:true,hasRecovery:true};
const peer={username:'solo',numId:2,member:true}, other={username:'peer',numId:3,member:true};
const now=Date.now();
const fixtures=[
 {id:'solo-1',kind:'dm',members:[me,peer],clearVersion:0,clearedThrough:0,lastTs:now-1000,last:{text:'Hi!',user:'solo',ts:now-1000}},
 {id:'group-1',kind:'group',title:'Weekend',members:[me,peer,other],lastTs:now-2000,membersV:1}
];
(async()=>{
 const engine=process.env.MP_BROWSER||'chromium';
 const browser=await pw[engine].launch(engine==='webkit'?{executablePath:process.env.MP_WEBKIT_PATH}:{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  for(const theme of ['dark','light']){
   const c=await browser.newContext({...pw.devices['iPhone 13'],viewport:{width:375,height:812},colorScheme:theme,serviceWorkers:'block'});
   const leaves=[],openErrors=[],clears=[];
   let threads=structuredClone(fixtures);
   await c.addInitScript(theme=>{
    localStorage.setItem('mp_theme',theme);localStorage.setItem('chat_token','fixture');
    sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
    Object.defineProperty(navigator,'standalone',{value:true});
    class Socket{constructor(){this.readyState=1;}send(){}close(){}addEventListener(){}}
    Socket.OPEN=1;window.WebSocket=Socket;
   },theme);
   await c.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin){
     const f=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
     return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});
    }
    if(u.hostname!=='api.misereperdue.com')return r.abort();
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    const soloThread=threads.find(t=>t.id==='solo-1');
    const old={id:'old-solo-test',text:'An old message before Delete',user:'solo',ts:now-1000};
    if(u.pathname.endsWith('/clear-for-me')){
     const data=r.request().postDataJSON();clears.push(data);
     assert.equal(data.version,soloThread.clearVersion);
     Object.assign(soloThread,{clearVersion:1,clearedThrough:now-1000,last:null,hiddenForMe:true});
     return r.fulfill({json:{ok:true,thread:soloThread},headers});
    }
    if(u.pathname==='/api/dms'&&r.request().method()==='POST'){
     if(soloThread.hiddenForMe)Object.assign(soloThread,{hiddenForMe:false,clearVersion:2});
     return r.fulfill({json:{ok:true,thread:soloThread},headers});
    }
    if(u.pathname==='/api/dms/solo-1/messages')return r.fulfill({json:{ok:true,thread:soloThread,messages:soloThread.clearedThrough?[]:[old]},headers});
    if(u.pathname.endsWith('/leave')){
     leaves.push(u.pathname);
     threads=threads.filter(t=>t.id!=='group-1');
    }
    return r.fulfill({json:{ok:true,user:me,threads,thread:threads.find(t=>u.pathname.includes('/'+t.id+'/')),ticket:'test',messages:[],posts:[],notifications:[],unread:0},headers});
   });
   const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>openErrors.push(e.message));
   await p.goto(origin+'/#journal',{waitUntil:'domcontentloaded'});
   const solo=p.locator('[data-open="solo-1"]'), group=p.locator('[data-open="group-1"]'), menu=p.getByRole('dialog',{name:/Chat actions for/});
   const pinned=p.getByRole('heading',{name:'PINNED',exact:true});
   const chats=p.getByRole('heading',{name:'INBOX',exact:true,level:3});
   function sectionOrder(){
    return p.locator('.dmx-inbox-rows').evaluate(el=>Array.from(el.children,n=>n.querySelector('[data-open]')?.dataset.open||n.textContent.trim()));
   }
   await solo.waitFor();
   await chats.waitFor({state:'hidden'});
   assert.deepEqual(await sectionOrder(),['solo-1','group-1']);
   await p.waitForFunction(()=>!!document.querySelector('#mp-dock [data-view="forum"] [data-glass="globe"]'));
   const globe=p.locator('#mp-dock [data-view="forum"] [data-glass="globe"]');
   assert.equal(await globe.evaluate(el=>getComputedStyle(el).getPropertyValue('--mp-jigg-metal').trim()),theme==='dark'?'#304969':'#263c57');
   const all=p.locator('.dmx-inbox-filters [data-filter="all"] [data-glass="globe"]');
   assert.equal(await all.evaluate(el=>getComputedStyle(el).getPropertyValue('--mp-jigg-metal').trim()),theme==='dark'?'#263e67':'#9aadc6','selected palette unchanged');
   const hold=async (move=false,target=group)=>target.evaluate(async (row,move)=>{
    function event(type,x,end){
     const point={identifier:1,target:row,clientX:x,clientY:250};
     const e=new Event(type,{bubbles:true,cancelable:true});
     Object.defineProperties(e,{touches:{value:end?[]:[point]},changedTouches:{value:[point]}});
     row.dispatchEvent(e);
    }
    event('touchstart',50,false);
    const feedback=row.classList.contains('dmx-is-pressing');
    if(move)event('touchmove',80,false);
    await new Promise(r=>setTimeout(r,390));
    const d=document.querySelector('.dmx-inbox-actions-menu[open]');
    const motion=d?getComputedStyle(d).animationName:null;
    const origin=d?getComputedStyle(d).transformOrigin:null;
    event('touchend',move?80:50,true);
    return {feedback,shown:!!d,motion,origin};
   },move);
   const swiped=await hold(true);
   assert.equal(swiped.shown,false,'swipe does not open menu');
   assert.equal(await menu.count(),0);
   const held=await hold();
   assert.equal(held.feedback,true,'press feedback is immediate');
   assert.equal(held.shown,true,'menu shows before the former 475ms threshold');
   assert.equal(held.motion,'dmx-actions-reveal','action pills animate below the row');
   assert.notEqual(held.origin,null);
   await menu.waitFor();
   assert.equal(await p.evaluate(()=>MPDM.target()),null,'hold does not enter thread');
   assert.equal(await menu.getByRole('button',{name:'Delete',exact:true}).count(),0);
   const leave=menu.getByRole('button',{name:'Leave group',exact:true});
   assert.ok(await leave.isVisible());
   assert.equal(await leave.locator('svg[data-dmx-glyph=leave] path').getAttribute('d',{timeout:1000}),'M10 4H6a1.4 1.4 0 0 0-1.4 1.4v13.2A1.4 1.4 0 0 0 6 20h4m-.3-8H21m-4-4 4 4-4 4');

   assert.equal(await menu.locator('img').count(),0,'stickers are no longer shown');
   assert.equal(await menu.getByRole('button',{name:'Pin',exact:true}).locator('.dmx-action-puck svg[data-dmx-glyph=pin]').count(),1,'the pin remains inside the action pill');
   assert.deepEqual(await menu.getByRole('button').evaluateAll(buttons=>buttons.map(button=>button.getAttribute('aria-label'))),['Pin','Leave group']);
   await menu.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));
   const avatar=await solo.locator('.dmx-av').first().evaluate(img=>{
    const rect=img.getBoundingClientRect(), hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
    return [img.draggable,getComputedStyle(img).pointerEvents,getComputedStyle(img).getPropertyValue('-webkit-touch-callout')||'none',!!hit?.closest('button[data-open]')];
   });
   assert.deepEqual(avatar,[false,'none','none',true],'decorative avatar cannot trigger the native image hold');
   const replacement=await hold(false,solo);
   assert.equal(replacement.shown,true);
   await p.getByRole('dialog',{name:'Chat actions for solo',exact:true}).waitFor();
   assert.equal(await menu.count(),1,'holding a different row transfers the menu');
   assert.equal(await menu.getByRole('button',{name:'Delete',exact:true}).count(),1);
   assert.equal(await p.evaluate(()=>MPDM.target()),null);
   await menu.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));
   await solo.click();
   const closing=await menu.evaluate(el=>{
    const a=el.getAnimations().find(x=>x.effect.getKeyframes().some(k=>k.height==='0px'));
    if(!a)return false;
    const from=el.offsetHeight;a.pause();a.currentTime=a.effect.getTiming().duration*.48;
    const mid=el.offsetHeight;a.finish();
    return el.inert&&mid>0&&mid<from;
   });
   assert.equal(closing,true,'tapping the held chat stows its menu progressively');
   await menu.waitFor({state:'hidden'});
   assert.equal(await p.evaluate(()=>MPDM.target()),null,'outside tap closes the menu without opening the chat');
   await hold();
   await menu.waitFor();
   await menu.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));
   const alignedDuringHold=await menu.evaluate(el=>{
    const row=el.parentElement.querySelector('[data-open]'), puck=el.querySelector('.dmx-action-puck');
    row.classList.add('dmx-is-pressing');
    const x=row.getBoundingClientRect().left, px=puck.getBoundingClientRect().left;
    const isFlat=getComputedStyle(row).transform==='none';
    row.classList.remove('dmx-is-pressing');
    return isFlat&&Math.abs(x-px)<1;
   });
   assert.equal(alignedDuringHold,true,'pills stay flush with the held bubble even before the finger lifts');
   const placement=await menu.evaluate(el=>{
    const row=el.parentElement.querySelector('[data-open]').getBoundingClientRect();
    const buttons=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
    const fills=[...el.querySelectorAll('button>span')].map(b=>({rect:b.getBoundingClientRect().toJSON(),radius:getComputedStyle(b).borderRadius}));
    return {below:buttons[0].top>=row.bottom-1, left:Math.abs(fills[0].rect.left-row.left)<1,
     sameLine:buttons[0].top===buttons[1].top, touch:buttons.every(b=>b.width>=44&&b.height>=44),
     roomy:buttons[0].right<buttons[1].left, rounded:fills.every(b=>parseFloat(b.radius)>=b.rect.height/2),
     backdrop:getComputedStyle(el,'::backdrop').backgroundColor};
   });
   assert.deepEqual(placement,{below:true,left:true,sameLine:true,touch:true,roomy:true,rounded:true,backdrop:'rgba(0, 0, 0, 0)'});
   const sharedFinish=await menu.evaluate(el=>{
    const shopBox=document.createElement('span');
    shopBox.className='mp-cd-box';
    el.append(shopBox);
    const a=getComputedStyle(el.querySelector('.dmx-action-puck'));
    const b=getComputedStyle(shopBox);
    const same=[a.backgroundColor,a.boxShadow].join('|')===[b.backgroundColor,b.boxShadow].join('|');
    shopBox.remove();
    return same;
   });
   assert.equal(sharedFinish,true,'pill uses the exact Shop countdown background and etched shadow');
   const anchored=await menu.evaluate(async dialog=>{
    const shell=dialog.parentNode, row=shell.querySelector('[data-open]');
    const spacer=document.createElement('div');
    spacer.style.height='1550px';document.querySelector('#journal').appendChild(spacer);
    function offsets(){return [row.getBoundingClientRect().top,dialog.getBoundingClientRect().top];}
    const before=offsets(), start=scrollY;
    scrollTo({top:start+94,behavior:'instant'});
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const after=offsets(), actual=scrollY-start;
    scrollTo({top:start,behavior:'instant'});spacer.remove();
    return {actual,same:Math.abs((after[0]-before[0])-(after[1]-before[1]))<1,delta:after[1]-after[0]-row.getBoundingClientRect().height,
      pills:dialog.querySelectorAll('button>span').length,parent:shell.className};
   });
   assert.ok(anchored.actual>50,JSON.stringify(anchored));
   assert.ok(anchored.same,JSON.stringify(anchored));
   assert.ok(Math.abs(anchored.delta)<1,JSON.stringify(anchored));
   assert.equal(anchored.parent,'dmx-row-shell');
   assert.equal(anchored.pills,2);
   await p.evaluate(ts=>document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_msg',threadId:'group-1',m:{id:'group-live-update',text:'Live preview',ts,user:'peer'}}})),now-1500);
   await p.locator('[data-open="group-1"]').getByText('Live preview',{exact:false}).waitFor({state:'attached'});
   assert.ok(await menu.evaluate(el=>el.parentElement.querySelector('[data-open]').dataset.open==='group-1'),'menu survives a live row refresh');
   await p.evaluate(()=>document.body.click());
   await menu.waitFor({state:'hidden'});
   await group.focus();await group.press('Shift+F10');await menu.waitFor();
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-hold-menu.png')});
   await menu.getByRole('button',{name:'Pin',exact:true}).click();
   await pinned.waitFor();
   assert.deepEqual(await sectionOrder(),['PINNED','group-1','INBOX','solo-1']);
   assert.equal(await chats.evaluate(el=>getComputedStyle(el).animationName),'dmx-inbox-section-in');
   assert.equal(await pinned.evaluate(el=>getComputedStyle(el).animationName),'dmx-inbox-section-in');
   assert.equal((await chats.boundingBox()).x,(await pinned.boundingBox()).x);
   const headingStyle=el=>{
    const c=getComputedStyle(el);
    return [c.fontSize,c.fontWeight,c.color,c.letterSpacing,c.textShadow,c.paddingInlineStart];
   };
   assert.deepEqual(await chats.evaluate(headingStyle),await pinned.evaluate(headingStyle));
   assert.equal(await p.locator('.dmx-inbox-rows [data-open]').first().getAttribute('data-open'),'group-1');
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-pinned.png')});
   await p.reload({waitUntil:'domcontentloaded'});await pinned.waitFor();
   assert.equal(await p.locator('.dmx-inbox-rows [data-open]').first().getAttribute('data-open'),'group-1');
   await p.getByRole('button',{name:'DMs',exact:true}).filter({visible:true}).last().click();
   await pinned.waitFor({state:'hidden'});
   await solo.focus();await solo.press('Shift+F10');await menu.waitFor();
   assert.equal(await menu.getByRole('button',{name:'Leave group',exact:true}).count(),0);
   await menu.getByRole('button',{name:'Delete',exact:true}).click();
   await menu.waitFor({state:'hidden'});
   await solo.waitFor({state:'hidden'});
   await chats.waitFor({state:'hidden'});
   assert.deepEqual(leaves,[]);
   await p.reload({waitUntil:'domcontentloaded'});await group.waitFor();
   assert.equal(await solo.count(),0,'deleted row stays out of inbox after reload');
   assert.equal(clears.length,1,'frontend persisted Delete once');
   assert.equal(await p.evaluate(()=>MPDM.dmUser('solo')),true,'starting a new DM opens the canonical thread');
   await p.locator('#chat.dmx-thread .dmx-solo-name').waitFor();
   await p.waitForFunction(()=>!document.querySelector('.dmx-history-skeleton'));
   assert.equal(await p.locator('#chat .chat-msg[data-dm="solo-1"]').count(),0,'reopened DM starts without old messages');
   assert.equal(await p.evaluate(ts=>MPDM.isClearedMessage('solo-1',{ts}),now-1000),true,'a delayed old socket message is also blocked');
   await p.locator('.dmx-head [data-act=back]').tap();
   await solo.waitFor();
   await p.evaluate(ts=>document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_msg',threadId:'solo-1',m:{id:'fresh',text:'New',ts,user:'solo'}}})),now+1000);
   await solo.waitFor();await solo.getByText('New',{exact:true}).waitFor();
   await group.focus();await group.press('Shift+F10');await menu.waitFor();
   const unpin=menu.getByRole('button',{name:'Unpin',exact:true});
   assert.equal(await unpin.getAttribute('aria-label'),'Unpin');
   assert.equal(await unpin.locator('svg[aria-hidden=true]').count(),1);
   const leavePinned=menu.getByRole('button',{name:'Leave group',exact:true});
   assert.equal(await leavePinned.locator('svg[data-dmx-glyph=leave][aria-hidden=true]').count(),1);
   await unpin.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
   await leavePinned.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
   assert.equal((await unpin.boundingBox()).y,(await leavePinned.boundingBox()).y);
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-unpin.png')});
   await unpin.click();
   await pinned.waitFor({state:'hidden'});
   await p.emulateMedia({reducedMotion:'reduce'});
   await group.focus();await group.press('Shift+F10');await menu.waitFor();
   assert.equal(await menu.evaluate(el=>getComputedStyle(el).animationName),'none');
   await menu.getByRole('button',{name:'Leave group',exact:true}).click();
   await group.waitFor({state:'hidden'});
   assert.deepEqual(leaves,['/api/dms/group-1/leave']);
   assert.deepEqual(openErrors,[]);
   await c.close();
  }
  console.log(engine+': both themes, selected Globe preserved, hold and swipe separation, pin persistence, inbox delete, new message return, and group leave');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
