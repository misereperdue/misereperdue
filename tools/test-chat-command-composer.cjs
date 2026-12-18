// Full-site browser fixture with four lanes and no real traffic or accounts.
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const pw=require('playwright'), root=path.join(__dirname,'..');
const engine=process.env.MP_ENGINE||'chromium';
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const once=86400000;
const member={username:'writer',numId:1,member:true}, peer={username:'reader',numId:2,member:true}, third={username:'third',numId:3,member:true};
const threads=[{id:'fixture-solo',kind:'dm',members:[member,peer],lastTs:1},{id:'fixture-group',kind:'group',title:'Test group',members:[member,peer,third],lastTs:1}];
const capability={ok:true,disappearingV1:{dm:true,group:true,globe:true,grim:true}};
async function exam(browser, base, theme, width){
 const context=await browser.newContext({...pw.devices['iPhone 13'], viewport:{width,height:844},colorScheme:theme,serviceWorkers:'block'});
 const posts=[], errors=[], sent={}, past={id:'past-expired',user:member.username,text:'Older timed content',ts:Date.now()-once-1000,expiresAt:Date.now()-1000};
 past.expiresAt=past.ts+once;
 let malformed=true, now;
 try{
  await context.route(/^https:/,async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.hostname!=='api.misereperdue.com')return route.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const ok=json=>route.fulfill({status:200,headers,json});
   if(req.method()==='POST'){
    posts.push({path:u.pathname,body:req.postDataJSON()});
    if(u.pathname.endsWith('/disappearing')){
     const ts=Date.now(), d={id:u.pathname.split('/').at(-2)+'-ack',user:member.username,ts,expiresAt:ts+once,text:req.postDataJSON().text};
     assert.equal(req.headers().authorization,'Bearer fixture-only');
     if(u.pathname.includes('fixture-solo')&&malformed){malformed=false;return ok({ok:true,message:{...d,expiresAt:0}});}
     now=ts;sent[u.pathname]=d;
     if(u.pathname.includes('/grim/'))return ok({ok:true,...d,reply:'A timed Grim answer.'});
     return ok({ok:true,message:d});
    }
   }
   if(u.pathname==='/api/chat/disappearing'&&req.method()==='GET')return ok(capability);
   if(u.pathname==='/api/grim/dm'&&req.method()==='GET')return ok({available:true,memory:true});
   if(u.pathname==='/api/grim/dm/history'){assert.equal(u.searchParams.get('disappearing'),'1');return ok({turns:[{...past,message:past.text,reply:'An expired Grim answer.'}]});}
   if(u.pathname.endsWith('/read'))assert.equal(u.searchParams.get('disappearing'),'1');
   if(u.pathname==='/api/dms')return ok({ok:true,threads});
   if(u.pathname.startsWith('/api/dms/')&&u.pathname.endsWith('/messages')){assert.equal(u.searchParams.get('disappearing'),'1');return ok({ok:true,thread:threads.find(t=>u.pathname.includes(t.id)),messages:[past]});}
   if(u.pathname==='/api/messages'){assert.equal(u.searchParams.get('disappearing'),'1');return ok({ok:true,messages:[past]});}
   return ok({ok:true,user:member,messages:[],threads,users:[],posts:[],ticket:'fixture-only'});
  });
  const p=await context.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.dismiss());
  p.setDefaultTimeout(11000);
  await p.addInitScript(theme=>{
   localStorage.setItem('chat_token','fixture-only');localStorage.setItem('mp_theme',theme);
   sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');
   class Socket{constructor(){this.readyState=1;}send(raw){window.fixturePackets.push(JSON.parse(raw));}close(){}addEventListener(){}}
   Socket.OPEN=1;window.WebSocket=Socket;window.fixturePackets=[];
   Object.defineProperty(navigator,'standalone',{get:()=>true});
   const native=window.visualViewport,ev=new EventTarget();
   let height=0;
   Object.defineProperty(window,'visualViewport',{get:()=>({
    get height(){return height||native.height;},get width(){return native.width;},offsetTop:0,offsetLeft:0,scale:1,
    addEventListener:(...args)=>ev.addEventListener(...args),removeEventListener:(...args)=>ev.removeEventListener(...args)
   })});
   window.keyboard=(next)=>{height=next;ev.dispatchEvent(new Event('resize'));};
   const real=Date.now;
   window.jumpToTime=time=>{Date.now=()=>time||real();dispatchEvent(new Event('pageshow'));};
  },theme);
  await p.goto(base+'/#chat',{waitUntil:'domcontentloaded'});
  await p.locator('[data-open="fixture-solo"]').waitFor();
  await p.locator('html.mp-show-splash,html.mp-loading').waitFor({state:'detached'});
  const hint=p.locator('.chat-command-hint'), bar=p.locator('#chat .chat-inputbar'), field=bar.locator('textarea');
  for (const [lane, open, endpoint] of [
   ['solo','[data-open="fixture-solo"]','/api/dms/fixture-solo/disappearing'],
   ['group','[data-open="fixture-group"]','/api/dms/fixture-group/disappearing'],
   ['globe','.dmx-inbox [data-act="room"]','/api/chat/disappearing'],
   ['grim','[data-open="grim:assistant"]','/api/grim/dm/disappearing']
  ]){
   await p.locator(open).tap();
   await field.waitFor();await p.waitForTimeout(400);
   assert.equal(await hint.isVisible(),false,'closed keyboard');
   await field.focus();await p.evaluate(()=>keyboard(560));await hint.waitFor();
   await p.waitForFunction(()=>{
    const form=document.querySelector('.chat-command-hint:not([hidden])');
    const log=document.querySelector('#chat .chat-msgs[data-chat-inner-scroll]');
    return !!log&&log.getBoundingClientRect().bottom<=form.getBoundingClientRect().top+1;
   },null,{timeout:6000});
   // Measure the resting pill after its entrance has played.
   await hint.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
   if(process.env.MP_TEST_ARTIFACTS&&lane==='solo')await p.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,engine+'-'+theme+'.png')});
   const geometry=await hint.evaluate(el=>{
    const box=el.getBoundingClientRect(), form=el.closest('form').getBoundingClientRect();
    const log=document.querySelector('#chat .chat-msgs').getBoundingClientRect(), style=getComputedStyle(el);
    return {gap:form.top-box.bottom, left:form.left-box.left, transcript:log.bottom-box.top, width:box.width, height:box.height, fill:style.backgroundColor, ink:style.color};
   });
   assert.ok(Math.abs(geometry.left)<2 && Math.abs(geometry.gap-4)<1,JSON.stringify({geometry,lane,theme,width}));
   assert.ok(geometry.transcript<=1,JSON.stringify({geometry,lane}));
   assert.equal(geometry.height,20);
   assert.ok(geometry.width<180,'the prefix bar is a compact pill');
   assert.equal(geometry.fill,theme==='dark'?'rgb(255, 255, 255)':'rgb(7, 8, 10)');
   assert.equal(geometry.ink,theme==='dark'?'rgb(16, 17, 20)':'rgb(246, 246, 248)');
   assert.equal(await hint.locator('[data-command-music]').isVisible(),lane!=='grim');
   assert.match(await hint.textContent(),/> disappearing/);
   assert.equal(await p.getByText('Older timed content',{exact:true}).count(),0);
   if(lane==='solo'){
    await field.fill('>');
    await bar.evaluate(f=>f.requestSubmit());
    assert.equal(await field.inputValue(),'>');
    assert.equal(posts.filter(x=>x.path.endsWith('/disappearing')).length,0);
    await field.fill('+ fixture song');
    await bar.evaluate(f=>f.requestSubmit());
    const picker=p.getByRole('dialog',{name:'Share music'});
    await picker.waitFor();
    await p.waitForFunction(()=>document.querySelector('.chat-music-q')?.value==='fixture song');
    assert.equal(await picker.locator('.chat-music-q').inputValue(),'fixture song');
    assert.equal(await field.inputValue(),'','music uses the song picker, not the send route');
    assert.equal(await p.evaluate(()=>document.activeElement.matches('.chat-inputbar textarea')),true);
    await picker.getByRole('button',{name:'Close',exact:true}).tap();
    await picker.waitFor({state:'hidden'});
   }
   const text='Only temporary: '+lane;
   await field.fill('> '+text);
   await bar.evaluate(f=>f.requestSubmit());
   if(lane==='solo'){
    await p.getByRole('status').filter({hasText:/delivery unconfirmed/}).waitFor();
    assert.equal(await field.inputValue(),'> '+text,'malformed receipt leaves draft');
    await bar.evaluate(f=>f.requestSubmit());
   }
   await p.waitForFunction(()=>document.querySelector('.chat-inputbar textarea').value==='');
   const wire=posts.filter(x=>x.path===endpoint);
   assert.ok(wire.length&&wire.every(x=>x.body.text===text&&typeof x.body.clientId==='string'));
   if(lane==='solo')assert.equal(wire[0].body.clientId,wire[1].body.clientId);
   const message=p.getByText(text,{exact:true});
   await message.waitFor();
   // Move the clock to the precise server deadline without waiting a day.
   await p.evaluate(t=>jumpToTime(t),now+once);
   await message.waitFor({state:'detached'});
   if(lane==='grim')assert.equal(await p.getByText('A timed Grim answer.',{exact:true}).count(),0);
   await p.evaluate(()=>{jumpToTime(0);keyboard(0);document.activeElement.blur();});
   await hint.waitFor({state:'hidden'});
   await p.getByRole('button',{name:'Back to Chats'}).tap();
   await p.locator('.dmx-inbox:not([inert])').waitFor();
  }
  assert.deepEqual(posts.filter(x=>x.path==='/api/send'||x.path==='/api/grim/dm'||/\/messages$/.test(x.path)),[]);
  assert.equal(await p.evaluate(()=>fixturePackets.filter(x=>x.t==='send').length),0);
  assert.deepEqual(errors,[]);
  console.log(engine,theme,width,'four lane routes, software keyboard/spacing, timed receipts and exact expiry passed');
 }finally{await context.close();}
}
(async()=>{
 const server=http.createServer((req,res)=>{
  const f=path.join(root,new URL(req.url,'http://localhost').pathname==='/'?'index.html':new URL(req.url,'http://localhost').pathname);
  if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
  res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let b;try{
  b=await pw[engine].launch(engine==='webkit'?{executablePath:process.env.MP_WEBKIT_PATH}:{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
  const url='http://127.0.0.1:'+server.address().port;
  await exam(b,url,'dark',320);await exam(b,url,'light',390);
 } finally {await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
