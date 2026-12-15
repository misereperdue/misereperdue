// Mobile globe unread/presence regression with an isolated room socket.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com',engine=process.env.MP_ENGINE||'webkit';
const type={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.avif':'image/avif'};
const me={username:'tester',numId:27,points:4,hasRecovery:true,hasPassword:true,member:true};
const t=Date.now();
const message=(id,delta,extra)=>({id,user:'other',text:'test only',ts:t+delta,...extra});
(async()=>{
 const b=await (engine==='webkit'?pw.webkit.launch():pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}));
 try {for(const theme of ['light','dark']){
   const c=await b.newContext({...pw.devices['iPhone 13'],viewport:{width:theme==='light'?360:390,height:844},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
   let ws, backlog=[message('g-old',-1000)];
   await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');});
   await c.routeWebSocket(/api\.misereperdue\.com/,s=>{ws=s; s.send(JSON.stringify({t:'hello',you:me,messages:backlog,online:8,caps:{private:true}}));});
   await c.route('**/*',r=>{
     const u=new URL(r.request().url());
     if(u.origin===origin){const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:type[path.extname(f)]}):r.fulfill({status:404,body:''});}
     const data=u.pathname==='/api/me'?{ok:true,user:me}:u.pathname==='/api/dms'?{ok:true,threads:[]}:u.pathname==='/api/ws-ticket'?{ticket:'fixture'}:{ok:true,messages:backlog};
     return r.fulfill({json:data,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
   });
   const p=await c.newPage();
   await p.goto(origin+'/#journal');
   const tile=p.locator('.dmx-inbox .dmx-globe-row'),dot=tile.locator('.dmx-globe-unread'),count=tile.locator('.dmx-online-count');
   await tile.waitFor();
   await p.waitForFunction(()=>document.querySelector('.dmx-online-count')?.getAttribute('aria-label')==='8 online'&&localStorage.getItem('mp-globe-unread-v1:#27'));
   assert.equal(await dot.isVisible(),false,'old history starts read');
   ws.send(JSON.stringify({t:'msg',m:message('g-own',1000,{user:me.username})}));
   ws.send(JSON.stringify({t:'msg',m:message('g-private',2000,{private:true,to:'tester'})}));
   ws.send(JSON.stringify({t:'dm_msg',threadId:'fixture-dm',m:message('g-dm',3000)}));
   await p.waitForTimeout(250);
   assert.equal(await dot.isVisible(),false,'own, private and DM traffic do not light the dot');
   const unread=tile.locator('.dmx-globe-unread-num');
   const incoming=message('g-new',4000), sameTime=message('g-same-time',4000), outOfOrder=message('g-late',3500);
   backlog=[...backlog,incoming,sameTime,outOfOrder];
   for(const m of [incoming,incoming,sameTime,outOfOrder]) ws.send(JSON.stringify({t:'msg',m}));
   await p.waitForFunction(()=>document.querySelector('.dmx-globe-unread-num')?.textContent==='3');
   assert.equal(await dot.getAttribute('aria-label'),'3 new messages');
   assert.equal(await count.innerText(),'8');
   assert.ok((await unread.boundingBox()).x < (await count.boundingBox()).x,'unread number is to the left of online presence');
   assert.ok(Math.abs((await unread.boundingBox()).y-(await count.boundingBox()).y)<10,'signals share one row');
   if(process.env.MP_SHOTS)await tile.screenshot({path:path.join(process.env.MP_SHOTS,engine+'-'+theme+'.png')});
   await p.reload();
   await dot.waitFor();
   assert.equal(await unread.innerText(),'3','history and live deliveries are counted once across reload');
   await tile.tap();
   const head=p.locator('.dmx-room-nav');
   await head.waitFor();
   assert.equal(await head.locator('b').innerText(),'Globe');
   assert.equal(await head.getByText('Live chat',{exact:true}).count(),0);
   await head.getByRole('button',{name:'Back to Chats'}).tap();
   await tile.waitFor();
   await dot.waitFor({state:'hidden'});
   assert.equal(await count.getAttribute('aria-label'),'8 online');
   ws.send(JSON.stringify({t:'msg',m:incoming}));
   ws.send(JSON.stringify({t:'msg',m:sameTime}));
   await p.waitForTimeout(250);
   assert.equal(await dot.isVisible(),false,'duplicate messages at the read timestamp stay read');
   ws.send(JSON.stringify({t:'msg',m:message('g-at-read-cutoff',4000)}));
   await dot.waitFor();
   assert.equal(await unread.innerText(),'1','new ids at the same timestamp still count');
   ws.send(JSON.stringify({t:'online',count:15}));
   await p.waitForFunction(()=>document.querySelector('.dmx-online-count')?.textContent==='15');
   assert.equal(await unread.innerText(),'1','presence changes do not affect the unread count');
   console.log(engine,theme,'unread, online, reload, room header and clearing pass');
   await c.close();
 }}
 finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
