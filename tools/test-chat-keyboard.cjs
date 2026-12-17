// Chat keyboard on iPhone (dc, Dec 6k, from a screen recording with the kb? readout): iOS 26 shrinks the window to the
// part above the keyboard and its bar but reports a visible-area offset as if it hadn't (window 407, visible 407, offset 355).
// In both compact and unshrunk layouts the iOS software keyboard leaves a 6px composer gap.
// WebKit, iPhone 15 profile, mocked APIs and WebSocket. Run: node tools/test-chat-keyboard.cjs
const {webkit,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');const assert=require('assert/strict');const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
async function run(mode,reply=false,whileTyping=false){const b=await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH});const c=await b.newContext({...devices['iPhone 15'],serviceWorkers:'block'});const p=await c.newPage();
await c.route('http://localhost:8811/**',r=>{let u=new URL(r.request().url()).pathname;if(u==='/')u='/index.html';const f=path.join(root,u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:{'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});});
await c.route(/^https:/,r=>{const H={'access-control-allow-origin':'*','access-control-allow-headers':'*'};if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:H});r.fulfill({status:200,headers:H,contentType:'application/json',body:JSON.stringify({ok:true,ticket:'t',user:{username:'dc'},messages:[],posts:[]})});});
await p.addInitScript(()=>{Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});Object.defineProperty(screen,'height',{get:()=>852});Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'});try{sessionStorage.setItem('mp-splash-shown','1')}catch(e){}localStorage.setItem('chat_token','t');
 const nativeRect=Element.prototype.getBoundingClientRect;
 Element.prototype.getBoundingClientRect=function(){
  const r=nativeRect.call(this),extra=window.__fixedOrigin||0;
  return extra&&this.matches('.chat-inputrow,.dmx-head,[data-chat-fixed-origin]') ?
    new DOMRect(r.x,r.y+extra,r.width,r.height) : r;
 };
 const real=window.visualViewport;let H=null;const ev=new EventTarget();const fake={get height(){return H==null?real.height:H},get width(){return real.width},get offsetTop(){return window.__ot||0},get offsetLeft(){return 0},get pageTop(){return real.pageTop},get scale(){return 1},addEventListener:(t,f)=>ev.addEventListener(t,f),removeEventListener:(t,f)=>ev.removeEventListener(t,f)};
 Object.defineProperty(window,'visualViewport',{get:()=>fake});window.__kb=(h,ot)=>{H=h;window.__ot=ot||0;ev.dispatchEvent(new Event('resize'));};
 const inner=Object.getOwnPropertyDescriptor(window,'innerHeight');
 window.__reportedHeight=(height)=>{
  if(height==null){Object.defineProperty(window,'innerHeight',inner);}
  else Object.defineProperty(window,'innerHeight',{configurable:true,get:()=>height});
  ev.dispatchEvent(new Event('resize'));
 };
 class FWS{constructor(){this.readyState=0;setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen({});setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify({t:'hello',you:{username:'dc',badges:[],powers:[]},messages:[{id:'reply-keyboard-fixture',user:'riley',text:'A message to reply to',ts:Date.now()-5000}],online:1,caps:{chatReply:1,dm:1}})}),30);},30);}send(){}close(){}addEventListener(t,f){this['on'+t]=f;}}FWS.OPEN=1;window.WebSocket=FWS;});
await p.goto('http://localhost:8811/#journal');
 await p.locator('.dmx-globe-row').click();
 await p.waitForTimeout(4000);
const read=()=>p.evaluate(()=>{const r=document.querySelector('#journal .chat-inputrow'),rr=r.getBoundingClientRect(),d=document.getElementById('mp-dock').getBoundingClientRect();return {focused:document.activeElement.tagName,view:visualViewport.height,inner:innerHeight,css:r.style.bottom,rowTop:Math.round(rr.top),rowBot:Math.round(rr.bottom),dockTop:Math.round(d.top),dockBot:Math.round(d.bottom),scrollY:Math.round(scrollY)}});

if(reply){
 const msg=p.locator('.chat-msg[data-id="reply-keyboard-fixture"]');
 await msg.waitFor();await msg.press('Shift+F10');
 await p.getByRole('button',{name:'Reply',exact:true}).tap();
 const state=await p.locator('.chat-inputbar textarea').evaluate(el=>({
  focus:document.activeElement===el,parked:el.hasAttribute('data-reply-focus-parked'),
  top:el.getBoundingClientRect().top
 }));
 assert.ok(state.focus&&state.parked&&state.top<190,'the same tap focuses the real composer in an unobstructed spot: '+JSON.stringify(state));
}else{
 await p.evaluate(()=>document.querySelector('#journal .chat-inputbar textarea').focus());
 await p.waitForTimeout(200);
}
if(mode==='ios26'){await p.setViewportSize({width:393,height:407});await p.evaluate(()=>window.__kb(407,355));}
else {await p.evaluate(()=>window.__kb(480,0));}
await p.waitForTimeout(850);
const skyLayers=()=>p.evaluate(()=>Array.from(document.querySelectorAll('.hero-rain,.hero-fade'),e=>getComputedStyle(e).visibility));
assert.deepEqual(await skyLayers(),['hidden','hidden'],'keyboard sky uses one continuous gradient');
if(whileTyping){
 const input=p.locator('.chat-inputbar textarea');
 const bubble=p.locator('.chat-msg[data-id="reply-keyboard-fixture"] .chat-bubble');
 await p.evaluate(theme=>document.documentElement.dataset.theme=theme,mode==='classic'?'light':'dark');
 await input.fill('Keep this unsent draft');
 await bubble.waitFor();
 const focus=()=>input.evaluate(el=>document.activeElement===el);
 const toolbar=p.getByRole('toolbar',{name:'Message actions'});
 async function hold(){
  const rect=await bubble.boundingBox();
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  await bubble.evaluate((el,point)=>{
   const event=new Event('touchstart',{bubbles:true,cancelable:true});
   Object.defineProperty(event,'touches',{value:[{clientX:point.x,clientY:point.y}]});
   Object.defineProperty(event,'changedTouches',{value:event.touches});
   el.dispatchEvent(event);
  },{x,y});
  await toolbar.waitFor({timeout:1800});
  await bubble.evaluate(el=>{
   const event=new Event('touchend',{bubbles:true,cancelable:true});
   Object.defineProperties(event,{touches:{value:[]},changedTouches:{value:[{clientX:0,clientY:0}]}});
   el.dispatchEvent(event);
  });
  assert.ok(await focus(),'holding a message does not blur the draft');
 }
 await hold();
 // Safari can report another keyboard viewport frame after the pill opens.
 await p.evaluate(({height,offset})=>window.__kb(height,offset),{height:mode==='ios26'?407:480,offset:mode==='ios26'?355:0});
 await p.waitForTimeout(200);
 assert.ok(await toolbar.isVisible(),'the open reaction pill survives a keyboard viewport update');
 const [actions,composer,header]=await Promise.all([toolbar.boundingBox(),p.locator('.chat-inputrow').boundingBox(),p.locator('.dmx-room-nav').boundingBox()]);
 assert.ok(actions.y>=header.y+header.height+4,'the reaction pill stays clear of the room header');
 assert.ok(actions.y+actions.height<=composer.y-4,'the reaction pill does not cover the composer');
 if(mode==='classic'){
  // A transient viewport height must not reset the composer just because
  // innerHeight and visualViewport.height temporarily agree.
  await p.evaluate(()=>window.__reportedHeight(480));
  await p.waitForTimeout(180);
  const during=await read();
  assert.ok(Math.abs(during.view-during.rowBot-6)<=2,
   'the focused composer stays above the keyboard when layout metrics disagree: '+JSON.stringify(during));
  assert.ok(await focus());
  await p.evaluate(()=>window.__reportedHeight(null));
  const yBefore=await toolbar.evaluate(el=>el.getBoundingClientRect().top);
  await p.evaluate(()=>{
   // Model a layout/visual fixed-origin disagreement without panning the CSS content.
   document.querySelector('.chat-react-layer').style.top='24px';
   window.__kb(480,0);
  });
  await p.waitForTimeout(180);
  const yAfter=await toolbar.evaluate(el=>el.getBoundingClientRect().top);
  assert.ok(Math.abs(yAfter-yBefore)<=2,'the reaction pill stays anchored when its fixed origin shifts: '+JSON.stringify({yBefore,yAfter}));
  await p.evaluate(()=>{document.querySelector('.chat-react-layer').style.top='';window.__kb(480,0);});
 }
 if(process.env.MP_PICKER_SCREENSHOTS)await p.screenshot({path:process.env.MP_PICKER_SCREENSHOTS+'-'+mode+'.png'});
 await toolbar.getByRole('button',{name:/^React /}).first().tap();
 await toolbar.waitFor({state:'detached',timeout:3000});
 await bubble.locator('.chat-react-badge').waitFor({timeout:3000});
 assert.ok(await focus(),'choosing a reaction keeps the real composer focused');
 await p.waitForTimeout(250);
 await hold();
 await toolbar.getByRole('button',{name:'Reply',exact:true}).tap();
 await p.locator('.chat-reply-tray').waitFor({timeout:3000});
 assert.ok(await focus(),'Reply does not blur the composer when already typing');
 assert.equal(await input.inputValue(),'Keep this unsent draft','Reply does not clear typed text');
 assert.equal(await input.getAttribute('data-reply-focus-parked'),null,'active composer is never parked for Reply');
 const beforeScroll=await read();
 const touch=(phase,dy=0)=>bubble.evaluate((el,[phase,dy])=>{
  const box=el.getBoundingClientRect(),point={identifier:1,clientX:box.left+12,clientY:box.top+8+dy};
  const event=new Event(phase,{bubbles:true,cancelable:true});
  Object.defineProperties(event,{touches:{value:phase==='touchend'?[]:[point]},changedTouches:{value:[point]}});
  return el.dispatchEvent(event);
 },[phase,dy]);
 for(const direction of [1,-1]){
  await touch('touchstart');
  assert.ok(await touch('touchmove',direction*75),'chat does not intercept vertical motion to dismiss the keyboard');
  await touch('touchend',direction*75);
  assert.ok(await focus(),'scrolling in either direction keeps the composer focused');
 }
 assert.ok(Math.abs((await read()).rowBot-beforeScroll.rowBot)<=1,'chat scrolling does not move the composer');
 assert.equal(await input.inputValue(),'Keep this unsent draft');
 assert.equal(await toolbar.isVisible(),false,'a scroll does not turn into a reaction hold');
 // A slow start to a scroll or a touch that interrupts inertia is not a hold.
 await touch('touchstart');await touch('touchmove',8);
 await p.waitForTimeout(690);
 assert.equal(await toolbar.isVisible(),false,'small scroll movement cancels a keyboard-open reaction hold');
 await touch('touchend',8);
 await touch('touchstart');
 await p.evaluate(()=>window.dispatchEvent(new Event('scroll')));
 await p.waitForTimeout(690);
 assert.equal(await toolbar.isVisible(),false,'history movement cancels a pending reaction even without another touch sample');
 await touch('touchend');
 assert.ok(await focus(),'the canceled holds do not close the keyboard');
}
if((mode==='classic'&&reply)||process.env.MP_TEST_REC_PAN){
 const readPan=()=>p.evaluate(()=>{
  const bounds=sel=>document.querySelector(sel).getBoundingClientRect();
  const top=Math.max(0,Math.min(visualViewport.offsetTop,innerHeight-visualViewport.height));
  const list=document.querySelector('#chat>.chat-msgs');
  const row=document.querySelector('.chat-inputrow');
  return {header:bounds('.dmx-room-nav').top-top,gap:top+visualViewport.height-bounds('.chat-inputrow').bottom,
   page:scrollY,focus:document.activeElement.tagName,room:document.scrollingElement.scrollHeight,
   padding:getComputedStyle(list).paddingBottom,layoutBottom:row.style.bottom};
 });
 const anchor=await readPan();
 for(const [offset,origin] of [[120,0],[165,46],[70,24],[0,0]]){
  await p.evaluate(([offset,origin])=>{window.__fixedOrigin=origin;window.__kb(480,offset);},[offset,origin]);
  await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  const curr=await readPan();
  assert.ok(Math.abs(curr.gap-6)<=2,'composer follows the keyboard during the pan: '+JSON.stringify(curr));
  assert.ok(Math.abs(curr.header-anchor.header)<=2,'room header stays visibly fixed: '+JSON.stringify(curr));
  assert.equal(curr.page,anchor.page,'native pan must not trigger extra root scrolling');
  assert.equal(curr.focus,'TEXTAREA');
  assert.equal(curr.room,anchor.room,'native pan must not resize chat scroll history');
  assert.equal(curr.padding,anchor.padding,'native pan must not change transcript clearance');
  assert.equal(curr.layoutBottom,anchor.layoutBottom,'only the visual composer layer moves during native pan');
 }
}
if(process.env.MP_TEST_REC_PAN){
 const bubbles=await p.evaluate(async()=>{
  const row=document.querySelector('.chat-msg[data-id="reply-keyboard-fixture"]');
  row.style.transform='translateY(-180px)';
  window.dispatchEvent(new Event('scroll'));
  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
  return {alpha:row.style.opacity,fade:row.hasAttribute('data-fade')};
 });
 assert.equal(bubbles.fade,false,'a keyboard-open transcript does not fade rows using moving viewport coordinates');
 assert.equal(bubbles.alpha,'');
}
assert.equal(await p.locator('.chat-inputbar textarea').getAttribute('data-reply-focus-parked'),null,'field is restored after the viewport settles');
const r=await read();
await p.evaluate(()=>{document.activeElement.blur();window.__kb(852,0)});
await p.setViewportSize({width:393,height:852});
await p.waitForFunction(()=>getComputedStyle(document.querySelector('.hero-rain')).visibility==='visible',null,{timeout:4000});
assert.deepEqual(await skyLayers(),['visible','visible'],'restore weather after dismissal');
await b.close();return r;}
(async()=>{
 if(process.env.MP_TEST_REC_PAN){await run('classic',true);console.log('keyboard pan regression: ok');return;}
 if(process.env.MP_TEST_PICKER_ONLY){await run('ios26',false,true);await run('classic',false,true);console.log('keyboard-open reaction picker: ok');return;}
 if(process.env.MP_TEST_CHAT_ACCESSORY){
  for(const mode of ['ios26','classic']){
   const r=await run(mode);
   assert.ok(Math.abs(r.view-r.rowBot-6)<=2,mode+' leaves 6px above the native accessory: '+JSON.stringify(r));
  }
  console.log('6px composer gap with both compact and unshrunk iOS viewport metrics');
  return;
 }
 const a=await run('ios26');
 assert.equal(a.css,'','iOS 26: the box is not moved '+JSON.stringify(a));
 assert.ok(Math.abs(a.inner-a.rowBot-6)<=2,'iOS 26: the box rests just above the window bottom '+JSON.stringify(a));
 assert.ok(a.dockBot<=a.rowTop,'iOS 26: the nav sits above the box '+JSON.stringify(a));
 assert.equal(a.scrollY,0,'iOS 26: the page is not scrolled');
 const k=await run('classic');
 assert.ok(Math.abs(k.rowBot-(480-6))<=2,'classic: the box sits 6px above the keyboard '+JSON.stringify(k));
 const q=await run('ios26',true), old=await run('classic',true);
 assert.equal(q.focused,'TEXTAREA');assert.equal(q.scrollY,0,'Reply in standalone does not move the page');
 assert.ok(Math.abs(q.inner-q.rowBot-6)<=2,'Reply composer is inside standalone viewport');
 assert.equal(old.focused,'TEXTAREA');assert.ok(Math.abs(old.rowBot-(480-6))<=2,'Reply sits above the classic keyboard');
 await run('ios26',false,true);await run('classic',false,true);
 console.log('chat keyboard: ok',JSON.stringify({ios26:a,classic:k,replyStandalone:q,replyClassic:old}));
})().catch(e=>{console.error(e);process.exit(1);});
