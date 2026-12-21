// Verifies the delivery ordering and native touch route without loading Shop assets.
const assert=require('node:assert/strict');
const fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const {chromium,webkit,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');
const code=fs.readFileSync(path.join(__dirname,'../js/dms.js'),'utf8');
const engine=process.env.MP_ENGINE||'webkit';
const page=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body{touch-action:manipulation}.dmx-row{display:block;width:100%;height:62px}
  .dmx-on:not(.dmx-thread) .chat-msgs,.dmx-on:not(.dmx-thread) .chat-inputrow{display:none}
  .dmx-history-skeleton{position:fixed;bottom:95px;width:180px;height:180px;display:grid}
  .chat-msgs[aria-busy="true"] .chat-msg{visibility:hidden}
  .chat-msg{height:1000px}
  .dmx-history-skeleton span{height:16px;background:#bbb}
</style>
<div id="journal" class="on"><div id="chat"><div class="chat-msgs"></div>
<div class="chat-inputrow"><textarea aria-label="Message"></textarea></div></div></div>
<script>
let real, events=[], requests=[], scrolls=0, visibleFlight=null;
const me={username:'tester'},thread={id:'test-dm',kind:'dm',members:[me,{username:'friend'}]};
window.MPChat={
 getMe:()=>me,
 api:(url,opts)=>{
  if(url==='/api/dms')return Promise.resolve({ok:true,threads:[thread]});
  if(!url.includes('/messages'))return Promise.resolve({ok:true});
  const spec=opts?.priority==='low';
  requests.push({spec,abort:false});
  const request=requests.at(-1);
  if(spec)return new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>{request.abort=true;reject(new Error('canceled'));}));
  return new Promise(resolve=>{real=()=>resolve({ok:true,thread,messages:[{id:'fresh',text:'hello'}]});});
 },
 dmIngest:(id,msg)=>{
  events.push('history painted');
  const row=document.createElement('div');row.className='chat-msg';row.dataset.dm=id;row.dataset.id='fresh';
  row.innerHTML='<span class="chat-bubble">'+msg[0].text+'</span>';
  document.querySelector('.chat-msgs').append(row);
 },
 scrollToLatest:()=>{
   const row=document.querySelector('.chat-msg');
   if(row)events.push(getComputedStyle(row).visibility==='hidden'?'masked scroll':'visible scroll');
   if(++scrolls>1)scrollTo({top:document.scrollingElement.scrollHeight,behavior:'instant'});
 },
};
// Reproduce an iOS compositor that starts the proxy effect, then stops
// advancing its clock or emitting its finish event while messages are pending.
const originalAnimate=Element.prototype.animate;
Element.prototype.animate=function(frames,options){
 const flight=originalAnimate.call(this,frames,options);
 if(this.classList.contains('dmx-open-proxy')){
  if(window.normalFlight){
   visibleFlight={flight,identity:document.querySelector('.dmx-open-identity')?.textContent,affected:this.getBoundingClientRect().toJSON()};
   flight.finished.then(()=>events.push('flight finished'),()=>{});
  }else{
   flight.pause();
   flight.currentTime=0;
   events.push('proxy frozen');
  }
 }
 return flight;
};
const nativeRAF=window.requestAnimationFrame;
window.requestAnimationFrame=function(callback){
 if(window.suspendChatFrames)return 0;
 return nativeRAF(timestamp=>{
  if(document.querySelector('.dmx-history-skeleton')&&!events.includes('placeholder frame'))events.push('placeholder frame');
  callback(timestamp);
 });
};
document.addEventListener('touchend',()=>{events.push('touchend');},{capture:true,passive:true});
document.addEventListener('click',e=>{if(e.target.closest('[data-open]'))events.push('click');},{capture:true});
</script><script src="/default-avatar.js"></script><script src="/dms.js"></script>`;
(async()=>{
 const server=http.createServer((req,res)=>{
   if(req.url==='/default-avatar.js'){res.setHeader('content-type','text/javascript');return res.end(fs.readFileSync('js/default-avatar.js'));}
 res.setHeader('content-type',req.url==='/dms.js'?'text/javascript':'text/html');res.end(req.url==='/dms.js'?code:page);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try {
  browser=await (engine==='chromium'?chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}):webkit.launch());
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844}});
  const p=await context.newPage();
  await p.goto('http://127.0.0.1:'+server.address().port,{timeout:50000});
  await p.waitForFunction(()=>requests.some(r=>r.spec),{},{timeout:50000});
  const box=await p.locator('[data-open="test-dm"]').boundingBox();
  await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  await p.waitForFunction(()=>typeof real==='function',{},{timeout:30000});
  assert.ok(await p.evaluate(()=>events.includes('proxy frozen')),'test must freeze the actual traveling tile');
  const first=await p.evaluate(()=>{
    const head=document.querySelector('.dmx-pane > .dmx-head');
    const proxy=document.querySelector('.dmx-open-proxy');
    return { opacity:getComputedStyle(head).opacity, stale:!!proxy?.querySelector('.dmx-row'), ghost:proxy?getComputedStyle(proxy).opacity:'0' };
  });
  assert.equal(first.opacity,'1','a frozen animation must never hide the interactive header');
  assert.equal(first.stale,false,'a frozen animation must not paint the old inbox row');
  assert.equal(first.ghost,'0','a stalled effect at the source never leaves a floating tile');
  await p.locator('.dmx-open-proxy').waitFor({state:'detached',timeout:850});
  assert.equal(await p.locator('.dmx-pane > .dmx-head').evaluate(e=>getComputedStyle(e).opacity),'1');
  await p.locator('.dmx-history-skeleton').waitFor({state:'visible'});
  assert.equal(await p.locator('.chat-msgs').getAttribute('aria-busy'),'true','history is masked while the real header stays interactive');
  await p.evaluate(()=>real());
  await p.getByText('hello',{exact:true}).waitFor({timeout:30000});
  const result=await p.evaluate(()=>({requests,events,target:MPDM.target(),distance:document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight-scrollY,busy:document.querySelector('.chat-msgs').getAttribute('aria-busy')}));
  assert.deepEqual(result.requests,[{spec:true,abort:true},{spec:false,abort:false}]);
  assert.equal(result.target,'test-dm');
  assert.equal(result.busy,null);
  assert.ok(result.events.includes('touchend'),JSON.stringify(result.events));
  assert.ok(!result.events.includes('click'),JSON.stringify(result.events));
  assert.ok(result.events.indexOf('placeholder frame')>=0,JSON.stringify(result.events));
  // WPE may suppress every RAF while WAAPI is frozen. In that case the
  // watchdog may lay out history, but the skeleton was already visible and
  // the history must stay masked until it anchors (asserted below).
  if(engine!=='webkit')assert.ok(result.events.indexOf('placeholder frame')<result.events.indexOf('history painted'),JSON.stringify(result.events));
  assert.equal(result.distance,0,JSON.stringify(result));
  assert.ok(result.events.filter(e=>e==='masked scroll').length>=2,JSON.stringify(result.events));
  assert.ok(!result.events.includes('visible scroll'),JSON.stringify(result.events));
  assert.ok(result.events.indexOf('masked scroll')>result.events.indexOf('history painted'),JSON.stringify(result.events));
  console.log(engine,'native tap, canceled speculative fetch, placeholder frame, anchored history:',result.events.join(' > '));
  await p.reload({timeout:50000});
  await p.waitForFunction(()=>requests.some(r=>r.spec),{},{timeout:50000});
  const again=await p.locator('[data-open="test-dm"]').boundingBox();
  await p.evaluate(()=>window.suspendChatFrames=true);
  await p.touchscreen.tap(again.x+again.width/2,again.y+again.height/2);
  await p.waitForFunction(()=>typeof real==='function',{},{timeout:3000,polling:30});
  await p.evaluate(()=>real());
  await p.getByText('hello',{exact:true}).waitFor({timeout:2000});
  assert.equal(await p.locator('.dmx-open-proxy').count(),0);
  await p.locator('.dmx-history-skeleton').waitFor({state:'detached',timeout:2000});
  console.log(engine,'both a frozen proxy and suspended animation frames recover');
  await p.reload({timeout:50000});
  await p.waitForFunction(()=>requests.some(r=>r.spec),{},{timeout:50000});
  await p.evaluate(()=>window.normalFlight=true);
  const tile=await p.locator('[data-open="test-dm"]').boundingBox();
  await p.touchscreen.tap(tile.x+tile.width/2,tile.y+tile.height/2);
  await p.waitForFunction(()=>typeof real==='function' && visibleFlight,{},{timeout:3000});
  await p.evaluate(()=>real());
  const normal=await p.evaluate(()=>{
   const k=visibleFlight.flight.effect.getKeyframes();
   return {first:k[0].opacity,last:k.at(-1).opacity,identity:visibleFlight.identity||'',from:visibleFlight.affected,solidThrough:k.filter(f=>Number(f.opacity)===1).at(-1).offset,duration:visibleFlight.flight.effect.getTiming().duration};
  });
  assert.ok(+normal.first>=.75 && +normal.last===0,'the source capsule must be visible and hand off to the pill: '+JSON.stringify(normal));
  assert.match(normal.identity,/friend/i,'the tapped conversation name travels with the capsule');
  assert.ok(normal.duration>=320);
  assert.ok(normal.solidThrough>=.8,'the moving capsule stays solid until it is nearly seated');
  await p.getByText('hello',{exact:true}).waitFor({timeout:2000});
  assert.ok(await p.evaluate(()=>events.indexOf('flight finished')>=0 && events.indexOf('flight finished')<events.indexOf('history painted')),'history rendering must not interrupt the visible morph');
  assert.equal(await p.locator('.dmx-open-proxy').count(),0);
  console.log(engine,'visible identity and capsule, with history painted after handoff');


 } finally { await browser?.close();server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
