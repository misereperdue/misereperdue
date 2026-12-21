// Actual inbox and dock with deferred mock responses. No live accounts or API writes.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com';
const out=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-inbox-wink';
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json'};
const me={username:'preview',numId:42,hasRecovery:true,hasPassword:true,status:'online'};
const dm={id:'inbox-fixture',kind:'dm',members:[me,{username:'friend'}],lastTs:0};
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
const engine=process.env.MP_BROWSER||'webkit';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{
  for(const theme of ['dark','light']){
   const reduce=theme==='light';
   const c=await browser.newContext({...pw.devices['iPhone 13'],viewport:{width:375,height:812},colorScheme:theme,reducedMotion:reduce?'reduce':'no-preference',serviceWorkers:'block'});
   let release,requests=0;
   const gate=new Promise(r=>{release=r;});
   await c.addInitScript(theme=>{
     Object.defineProperty(navigator,'standalone',{get:()=>true});
     localStorage.setItem('chat_token','fixture-only');localStorage.setItem('mp_theme',theme);localStorage.setItem('mp-dock-state','me');
     sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
     const animate=Element.prototype.animate;
     Element.prototype.animate=function(...args){
       const a=animate.apply(this,args);
       if(this.matches('.dmx-inbox-loading .mp-pr-eyes'))window.fixtureWink=a;
       return a;
     };
     const get=HTMLCanvasElement.prototype.getContext;
     HTMLCanvasElement.prototype.getContext=function(t,...args){return String(t).startsWith('webgl')?null:get.call(this,t,...args);};
   },theme);
   await c.routeWebSocket(/api\.misereperdue\.com/,ws=>setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:me,messages:[],caps:{}})),50));
   await c.route('**/*',async r=>{
     const u=new URL(r.request().url());
     if(u.origin===origin){
       const f=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
       return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});
     }
     if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
     if(u.pathname==='/api/dms'){
       if(++requests===1) {
         await gate;
         if(!reduce)return r.fulfill({status:503,json:{ok:false,error:'fixture'},headers});
       }
       return r.fulfill({json:{ok:true,threads:reduce?[]:[dm]},headers});
     }
     if(u.pathname==='/api/dms/inbox-fixture/messages')return r.fulfill({json:{ok:true,thread:dm,messages:[]},headers});
     return r.fulfill({json:{ok:true,user:me,ticket:'fixture',users:[],messages:[],posts:[],status:'online'},headers});
   });
   const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/#journal');
   const loading=page.locator('.dmx-inbox-loading');
   const eyes=loading.locator('.mp-pr-eyes');
   await eyes.waitFor();
   assert.equal(await loading.getAttribute('role'),'status');
   const styles=await eyes.evaluate(e=>({width:parseFloat(getComputedStyle(e).width),hidden:getComputedStyle(e.previousElementSibling).clipPath,decorative:e.getAttribute('aria-hidden')}));
   assert.equal(styles.width,36);assert.match(styles.hidden,/inset/);assert.equal(styles.decorative,'true');
   const status=page.locator('#mp-dock .nv-st');
   await status.waitFor();
   const type=await status.evaluate(e=>({caps:getComputedStyle(e).textTransform,font:getComputedStyle(e).fontFamily,size:getComputedStyle(e).fontSize,text:e.textContent}));
   assert.equal(type.caps,'uppercase');assert.match(type.font,/mono/i);assert.equal(type.size,'9px');assert.equal(type.text,'Online');
   await page.screenshot({path:path.join(out,engine+'-'+theme+'.png')});
   if(!reduce)await page.waitForFunction(()=>window.fixtureWink?.effect.getTiming().iterations===1,null,{polling:50,timeout:5000});
   else assert.equal(await eyes.evaluate(e=>e.getAnimations({subtree:true}).length),0);
   assert.equal(await page.evaluate(()=>MPStatus.set('dnd')),true);
   assert.equal(await status.textContent(),'Do Not Disturb');
   assert.ok(await status.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'longest status fits the nav pill at 375px');
   const animation=await page.evaluate(()=>!!window.fixtureWink);
   if(!reduce){
     assert.equal(animation,true);
     await page.evaluate(()=>window.fixtureWink.finished);
     assert.equal(await eyes.evaluate(e=>e.getAnimations({subtree:true}).length),0,'the wink rests after one cycle');
   }
   const position=await eyes.evaluate(e=>{
     const mark=e.getBoundingClientRect(),pills=document.querySelector('.dmx-inbox-filters').getBoundingClientRect();
     return {offset:Math.abs(mark.left+mark.width/2-pills.left-pills.width/2),gap:mark.top-pills.bottom};
   });
   assert.ok(position.offset<=1,'loader centers beneath the filters');
   assert.ok(position.gap>=12&&position.gap<=32,'loader sits just below the filters');
   release();
   if(reduce)await page.getByText('No conversations yet.').waitFor();
   else{
     await page.getByRole('button',{name:'Retry'}).waitFor();
     assert.equal(await loading.count(),0);
     assert.equal(animation,true);
     assert.ok(['idle','finished'].includes(await page.evaluate(()=>window.fixtureWink.playState)));
     await page.getByRole('button',{name:'Retry'}).click();
     await page.locator('[data-open="inbox-fixture"]').waitFor();
   }
   assert.equal(await loading.count(),0);
   const pull=async (surface,dx,dy)=>surface.evaluate((el,{dx,dy})=>{
     const box=el.getBoundingClientRect(),x=box.left+40,y=box.top+30;
     for(const [type,t] of [['touchstart',0],['touchmove',.5],['touchmove',1],['touchend',1]]){
       const touch={target:el,identifier:4,clientX:x+dx*t,clientY:y+dy*t};
       const event=new Event(type,{bubbles:true,cancelable:true});
       Object.defineProperties(event,{touches:{value:type==='touchend'?[]:[touch]},changedTouches:{value:[touch]}});
       el.dispatchEvent(event);
     }
   },{dx,dy});
   const count=requests;
   await pull(page.locator('.dmx-inbox'),24,6);
   await page.locator('#journal.on').waitFor();
   assert.equal(requests,count,'horizontal swipe is not a refresh');
   const refreshing=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/dms'&&r.request().method()==='GET',{timeout:6000});
   await pull(page.locator('.dmx-inbox'),2,125);
   await refreshing;
   await page.locator('.mp-pr.is-busy').waitFor({state:'detached'});
   assert.equal(requests,count+1,'vertical pull refreshes the inbox once');
   if(!reduce){
     await page.locator('[data-open="inbox-fixture"]').click();
     await page.locator('.dmx-pane > .dmx-head .dmx-head-avatar').waitFor();
     await pull(page.locator('#chat > .chat-msgs'),0,130);
     assert.equal(await page.locator('.mp-pr.is-busy').count(),0,'open conversations do not attach inbox refresh');
     assert.equal(requests,count+1);
   }
   assert.deepEqual(errors,[]);
   console.log(engine,theme,'centered one-shot wink, status typography, clean loader lifecycle');
   await c.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
