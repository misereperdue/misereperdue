// Only synthetic accounts and in-process mocked requests are used.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { chromium, webkit } = require(process.env.MP_PLAYWRIGHT || "playwright");
const root = path.resolve(__dirname,".."), origin = "https://misereperdue.com", now=Date.now();
const me={username:"dmfixture",numId:1,member:true,hasRecovery:true,hasPassword:true}, peerA={username:"riley",numId:2}, peerB={username:"kai",numId:3};
const a={id:"lane-one",kind:"dm",members:[me,peerA],clearVersion:0}, b={id:"lane-two",kind:"dm",members:[me,peerB],clearVersion:0};
const types={".html":"text/html",".css":"text/css",".js":"application/javascript",".svg":"image/svg+xml",".png":"image/png",".woff2":"font/woff2",".json":"application/json"};
const row=(id,threadId,user,ts=now)=>({id,threadId,user,ts,text:id});
const aHistory=row("a-initial",a.id,peerA.username);
const bHistory=row("b-initial",b.id,peerB.username);
(async()=>{
 const browser=process.env.MP_ENGINE==="webkit" ? await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}) : await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:["--no-sandbox"]});
 try {
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block",reducedMotion:"reduce"});
 let sends=0;
 let socket, askingA=false, releaseA, sent, cleared=false, responseA=0;
 let holdA=new Promise(r=>{releaseA=r;});
 await ctx.addInitScript(()=>{
   localStorage.setItem("chat_token","fixture");sessionStorage.setItem("rc_later","1");
   sessionStorage.setItem("mp-splash-shown","1");
   Object.defineProperty(navigator,"connection",{value:{saveData:true}});
 });
 await ctx.routeWebSocket(/api\.misereperdue\.com/,ws=>{
   socket=ws;
   ws.send(JSON.stringify({t:"hello",you:me,messages:[],online:1,caps:{dm:1}}));
   ws.onMessage(raw=>{const packet=JSON.parse(raw);if(packet.t==="send"){sent=packet;sends++;}});
 });
 await ctx.route("**/*",async route=>{
   const req=route.request(), u=new URL(req.url());
   if (u.origin===origin) {
     const filename=path.resolve(root,"."+decodeURIComponent(u.pathname==="/" ? "/index.html" : u.pathname));
     return fs.existsSync(filename)&&fs.statSync(filename).isFile() ?
       route.fulfill({path:filename,contentType:types[path.extname(filename)]||"application/octet-stream"}) :
       route.fulfill({status:404,body:""});
   }
   if(u.hostname!=="api.misereperdue.com")return route.abort();
   const headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET, POST, OPTIONS"};
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
   const send=json=>route.fulfill({json,headers});
   if(u.pathname==="/api/dms" && req.method()==="POST"){
     const who=req.postDataJSON().members[0];
     return send({ok:true,thread:who===peerA.username?{...a,clearVersion:1,clearedThrough:now}:b});
   }
   if(u.pathname==="/api/dms")return send({ok:true,threads:[a,b]});
   if(u.pathname==="/api/dms/"+a.id+"/messages"){
     if(req.method()!=="GET")throw Error("Unexpected HTTP send");
     if(!askingA && !cleared){askingA=true;await holdA;}
     responseA++;
     return send({ok:true,thread:cleared?{...a,clearVersion:1,clearedThrough:now}:a,messages:[aHistory,...(cleared?[row("a-current",a.id,peerA.username,now+2)]:[])]});
   }
   if(u.pathname==="/api/dms/"+b.id+"/messages")return send({ok:true,thread:b,messages:[bHistory]});
   return send({ok:true,user:me,ticket:"fixture",messages:[],threads:[],users:[],posts:[]});
 });
 const page=await ctx.newPage(), errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 const until=async pred=>{for(let i=0;i<100;i++){if(pred())return;await page.waitForTimeout(29);}assert.fail("fixture event timed out");};
 const open=id=>page.evaluate(id=>MPDM.open("dms",id),id);
 const bubble=id=>page.locator('.chat-msg[data-id="'+id+'"]');
 const emit=(threadId,m)=>socket.send(JSON.stringify({t:"dm_msg",threadId,m}));
 await page.goto(origin+"/#journal");
 await page.locator('[data-open="'+a.id+'"]').waitFor();
 await until(()=>!!socket);
 await open(a.id);
 await until(()=>askingA);
 await open(b.id);
 await bubble("b-initial").waitFor();
 releaseA();
 await until(()=>responseA===1);
 await page.waitForTimeout(150);
 assert.equal(await bubble("a-initial").count(),0,"late history must not be consumed after switching");
 await open(a.id);
 await bubble("a-initial").waitFor();
 await page.locator(".chat-inputbar textarea").fill("message belongs to lane one");
 await page.locator(".chat-inputbar .chat-send").evaluate(el=>el.click());
 await until(()=>sent);
 assert.equal(sent.dm,a.id,"composer captured the originating lane");
 await open(b.id);
 emit(a.id,{...row("m-confirm",a.id,me.username,now+1),text:sent.text,cid:sent.cid});
 emit(a.id,row("m-inconsistent",b.id,peerA.username,now+1));
 emit(b.id,row("b-current",b.id,peerB.username,now+2));
 await bubble("b-current").waitFor();
 assert.equal(await bubble("m-confirm").isVisible(),false,"a late send confirmation stays in its original lane");
 assert.equal(await bubble("m-inconsistent").count(),0,"inconsistent event is discarded");
 const input=page.locator('.chat-inputbar textarea');
 await input.fill('B draft');
 await open(a.id);
 await input.fill('old A draft');
 await page.locator('.chat-send').dispatchEvent('pointerdown',{button:0});
 await open(b.id);
 await page.locator('.chat-send').dispatchEvent('click',{detail:1});
 await page.waitForTimeout(130);
 assert.equal(sends,1,'an old pointer release must not send the new conversation draft');
 assert.equal(await input.inputValue(),'B draft');
 await open(a.id);
 assert.equal(await input.inputValue(),'old A draft');
 cleared=true;
 socket.send(JSON.stringify({t:"dm_cleared",thread:{...a,clearedThrough:now,clearVersion:1}}));
 await page.waitForFunction(id=>MPDM.state.threads.find(x=>x.id===id)?.clearVersion===1,a.id);
 assert.equal(await input.inputValue(),'','a remote clear invalidates the active draft');
 await open(b.id);
 assert.equal(await input.inputValue(),'B draft','other drafts survive a clear');
 assert.equal(await page.evaluate(()=>MPDM.start(['wrong-peer'])),false,'reject a mismatched conversation response');
 assert.equal(await page.evaluate(()=>MPDM.target()),b.id);
 assert.equal(await page.evaluate(name=>MPDM.start([name]),peerA.username),true);
 assert.equal(await input.inputValue(),'');
 emit(a.id,row("stale-echo",a.id,peerA.username,now-1));
 socket.send(JSON.stringify({t:'msg',m:row("wrong-envelope",a.id,peerA.username,now+10)}));
 emit(a.id,{...row("whisper-in-dm",a.id,peerA.username,now+10),private:true,to:me.username});
 await bubble("a-current").waitFor();
 assert.equal(await bubble("a-initial").count(),0,"a clear cutoff also filters fetched history");
 for(const bad of ["stale-echo","wrong-envelope","whisper-in-dm"])assert.equal(await bubble(bad).count(),0,bad);
 assert.equal(await bubble("b-initial").isVisible(),false,"the other thread did not move");
 await open(b.id);
 await bubble("b-initial").waitFor();
 assert.deepEqual(errors,[]);
 console.log("DM isolation: late snapshots, outgoing lane, socket routing and clear/reopen passed");
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1);});
