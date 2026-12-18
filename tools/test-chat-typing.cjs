// Mocked live Globe Chat. No production writes or real user data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com';
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const me={username:'fixture',numId:1,hasRecovery:true,hasPassword:true},peer={username:'taylor',numId:2},room={id:'fixture-room',kind:'dm',members:[me,peer]};
const msg={id:'one',user:peer.username,text:'A seeded message',ts:Date.now()-10000};
(async()=>{
 const engine=process.env.MP_ENGINE;
 const browser=await (engine==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}));
 try{
  const c=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},serviceWorkers:'block'});
  const packets=[];let remote;
  await c.addInitScript(()=>{localStorage.setItem('chat_token','fixture');sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');localStorage.setItem('mp-inbox-actions-v1:id:1',JSON.stringify({pins:['fixture-room']}));});
  await c.routeWebSocket(/api\.misereperdue\.com/,ws=>{
   remote=ws;ws.onMessage(raw=>packets.push(JSON.parse(raw)));
   setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:me,messages:[msg],online:2,caps:{dm:1}})),30);
  });
  await c.route('**/*',r=>{
   const u=new URL(r.request().url()),p=u.pathname;
   if(u.origin===origin){const f=path.join(root,p==='/'?'index.html':decodeURIComponent(p));return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});}
   if(u.hostname!=='api.misereperdue.com')return r.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
   const send=json=>r.fulfill({status:200,headers,json});
   if(p==='/api/me')return send({ok:true,user:me});
   if(p==='/api/dms')return send({ok:true,threads:[room]});
   if(p==='/api/dms/fixture-room/messages')return send({ok:true,thread:room,messages:[]});
   if(p==='/api/messages')return send({ok:true,messages:[msg],caps:{dm:1}});
   return send({ok:true,ticket:'fixture',users:[me,peer],threads:[],posts:[],messages:[]});
  });
  const p=await c.newPage();await p.goto(origin+'/#journal');
  await p.locator('.dmx-pinned-tile[data-open="fixture-room"]').waitFor();
  for(let i=0;i<40&&!packets.some(x=>x.t==="chat_view"&&x.lane==="inbox");i++)await p.waitForTimeout(50);
  assert.deepEqual(packets.find(x=>x.t==="chat_view"&&x.lane==="inbox")?.pins,["fixture-room"],"socket subscribes only to pinned chats");
  remote.send(JSON.stringify({t:"dm_pin_typing",threadId:"fixture-room",user:peer.username}));
  await p.locator(".dmx-pinned-tile[data-open=fixture-room] .dmx-pinned-typing").waitFor();
  await p.locator('.dmx-globe-row').tap();
  const chat=p.locator('#chat.dmx-room'),input=chat.locator('textarea');await chat.waitFor();
  const typing=()=>packets.filter(x=>x.t==='typing');
  await input.fill('a private unsent draft');
  for(let i=0;i<20&&!typing().length;i++)await p.waitForTimeout(50);
  assert.deepEqual(typing(),[{t:'typing'}],'typing packets contain no draft content');
  await p.waitForTimeout(2150);await input.fill('continued draft');await p.waitForTimeout(100);
  assert.equal(typing().length,1,'no 2s burst that exhausts 10 packets/minute');
  const receive=()=>remote.send(JSON.stringify({t:'typing',user:peer.username}));
  receive();
  const dots=chat.getByRole('status',{name:'@taylor is typing'});await dots.waitFor({timeout:5000});
  await dots.evaluate(el=>el.dataset.reused='yes');
  receive();await p.waitForTimeout(175);assert.equal(await dots.getAttribute('data-reused'),'yes','heartbeats do not recreate or restart the dots');
  await p.waitForTimeout(4000);await input.fill('continued after the server budget');await p.waitForTimeout(75);
  assert.equal(typing().length,2,'the active draft still refreshes under the server rate budget');
  await dots.waitFor({state:'detached',timeout:6000});
  receive();await dots.waitFor({timeout:5000});
  await p.locator('.dmx-room-back').tap();
  await p.locator('[data-open="fixture-room"]').tap();
  const dm=p.locator('#chat.dmx-thread');await dm.waitFor();
  await dm.locator('textarea').fill('DM drafts must never broadcast publicly');
  receive();await p.waitForTimeout(200);
  assert.equal(await dm.locator('.chat-typing-msg').count(),0,'Globe typing stays out of DMs');
  assert.equal(typing().length,2,'typing in a DM sends no public typing packet');
  console.log('Globe typing: rate budget, stable render, expiry and DM isolation passed');
  await c.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
