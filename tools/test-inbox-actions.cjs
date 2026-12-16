// Exercise the real inbox with mock participants and no real writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require('playwright');
const origin='https://misereperdue.com',root=path.join(__dirname,'..');
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const me={username:'fixture',numId:1,member:true,hasRecovery:true};
const peer={username:'solo',numId:2,member:true}, other={username:'peer',numId:3,member:true};
const now=Date.now();
const fixtures=[
 {id:'solo-1',kind:'dm',members:[me,peer],lastTs:now-1000,last:{text:'Hi!',user:'solo',ts:now-1000}},
 {id:'group-1',kind:'group',title:'Weekend',members:[me,peer,other],lastTs:now-2000,membersV:1}
];
(async()=>{
 const engine=process.env.MP_BROWSER||'chromium';
 const browser=await pw[engine].launch(engine==='webkit'?{executablePath:process.env.MP_WEBKIT_PATH}:{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  for(const theme of ['dark','light']){
   const c=await browser.newContext({...pw.devices['iPhone 13'],viewport:{width:375,height:812},colorScheme:theme,serviceWorkers:'block'});
   const leaves=[],openErrors=[];
   let threads=fixtures.slice();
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
   const hold=async (move=false)=>group.evaluate(async (row,move)=>{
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
    const motion=d?getComputedStyle(d.querySelector('button > span')||d.querySelector('button')).animationName:null;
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
   assert.equal(held.motion,'dmx-sticker-seat','sticker has an edge-first landing animation');
   assert.notEqual(held.origin,null);
   await menu.waitFor();
   assert.equal(await p.evaluate(()=>MPDM.target()),null,'hold does not enter thread');
   assert.equal(await menu.getByRole('button',{name:'Delete',exact:true}).count(),0);
   assert.ok(await menu.getByRole('button',{name:'Leave group',exact:true}).isVisible());
   assert.equal((await menu.textContent()).trim(),'');
   assert.ok(await menu.getByRole('button',{name:'Pin',exact:true}).locator('[data-inbox-icon="pin"]').count());
   const bare=await menu.evaluate(el=>[el,...el.querySelectorAll('button')].every(n=>getComputedStyle(n).backgroundColor==='rgba(0, 0, 0, 0)'));
   assert.ok(bare);
   const treatment=await menu.evaluate(el=>{
    const local=getComputedStyle(el,'::before');
    return {backdrop:getComputedStyle(el,'::backdrop').backgroundColor,gradient:local.backgroundImage,width:local.width,pointer:local.pointerEvents};
   });
   assert.equal(treatment.backdrop,'rgba(0, 0, 0, 0)');
   assert.match(treatment.gradient,/radial-gradient/);
   assert.equal(treatment.width,'142px');
   assert.equal(treatment.pointer,'none');
   const contour=await menu.evaluate(el=>{
    const row=el.parentElement.querySelector('[data-open]').getBoundingClientRect();
    const [pin,rim]=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
    const at=b=>[row.right-(b.left+b.width/2),(b.top+b.height/2)-row.top];
    return {pin:at(pin),rim:at(rim),safe:rim.right<=innerWidth-8,separate:rim.left>=pin.right};
   });
   assert.ok(contour.safe&&contour.separate,JSON.stringify(contour));
   assert.ok(contour.rim[0]>=10&&contour.rim[0]<=17,'outer sticker sits close to the right rim');
   assert.ok(contour.rim[1]-contour.pin[1]>=10,'outer sticker follows the corner down');
   assert.ok(Math.abs(contour.pin[1])<=3,'pin straddles the top edge');
   const stickerAssets=await menu.locator('img[data-inbox-icon]').evaluateAll(async images=>Promise.all(images.map(async img=>{
    await img.decode();
    return [img.dataset.inboxIcon,img.naturalWidth,img.alt,getComputedStyle(img).rotate];
   })));
   assert.deepEqual(stickerAssets,[['pin',128,'','-9deg'],['door',128,'','36deg']]);
   const pinButton=menu.getByRole('button',{name:'Pin',exact:true});
   const pinSticker=pinButton.locator('img');
   const pinBox=await pinButton.boundingBox();
   assert.equal(pinBox.width,44);
   const still=await pinSticker.evaluate(el=>getComputedStyle(el).transform);
   await p.mouse.move(pinBox.x+22,pinBox.y+22);
   await p.mouse.down();
   await p.waitForFunction(()=>document.querySelector('[data-inbox-icon="pin"]')?.dataset.peeking!==undefined);
   await p.waitForFunction(start=>getComputedStyle(document.querySelector('[data-inbox-icon="pin"]')).transform!==start,still);
   const pressed=await pinSticker.evaluate(el=>getComputedStyle(el).transform);
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+"-peek.png")});
   assert.notEqual(pressed,still,'only the pressed sticker lifts');
   assert.equal(await menu.getByRole('button',{name:'Leave group'}).locator('img').evaluate(el=>el.dataset.peeking),undefined);
   await pinButton.dispatchEvent('pointercancel');
   await p.waitForFunction(()=>!document.querySelector('[data-inbox-icon="pin"]')?.hasAttribute('data-peeking'));
   await p.mouse.move(5,5);await p.mouse.up();
   await menu.waitFor({state:"hidden"});
   await group.focus();await group.press("Shift+F10");await menu.waitFor();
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
    return {actual,same:Math.abs((after[0]-before[0])-(after[1]-before[1]))<1,delta:after[1]-after[0],
      sticker:!!dialog.querySelector('img[data-inbox-icon]'),parent:shell.className};
   });
   assert.ok(anchored.actual>50,JSON.stringify(anchored));
   assert.ok(anchored.same,JSON.stringify(anchored));
   assert.ok(Math.abs(anchored.delta+21)<1,JSON.stringify(anchored));
   assert.equal(anchored.parent,'dmx-row-shell');
   assert.ok(anchored.sticker);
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
   await p.evaluate(ts=>document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_msg',threadId:'solo-1',m:{id:'fresh',text:'New',ts,user:'solo'}}})),now+1000);
   await solo.waitFor();assert.match(await solo.textContent(),/New/);
   await group.focus();await group.press('Shift+F10');await menu.waitFor();
   const unpin=menu.getByRole('button',{name:'Unpin',exact:true});
   assert.equal(await unpin.locator('img[data-inbox-icon="unpin"]').evaluate(async el=>{await el.decode();return getComputedStyle(el).rotate;}),'7deg');
   if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-unpin.png')});
   await unpin.click();
   await pinned.waitFor({state:'hidden'});
   await p.emulateMedia({reducedMotion:'reduce'});
   await group.focus();await group.press('Shift+F10');await menu.waitFor();
   assert.equal(await menu.evaluate(el=>getComputedStyle(el.querySelector('button > span')).animationName),'none');
   await menu.getByRole('button',{name:'Leave group',exact:true}).click();
   await group.waitFor({state:'hidden'});
   assert.deepEqual(leaves,['/api/dms/group-1/leave']);
   assert.deepEqual(openErrors,[]);
   await c.close();
  }
  console.log(engine+': both themes, selected Globe preserved, hold and swipe separation, pin persistence, inbox delete, new message return, and group leave');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
