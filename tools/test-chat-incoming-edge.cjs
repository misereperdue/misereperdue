// Real mobile chat shell, mocked API and Socket: follow arrivals only when at the live edge.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const dir=path.join(__dirname,'..'),engine=process.env.MP_ENGINE||'webkit';
const me={username:'fixture_me',numId:1}, other={username:'fixture_friend',numId:2};
const room={id:'long-test',kind:'group',title:'Studio',members:[me,other,{username:'fixture_third',numId:3}]};
const now=Date.now(), lane='.chat-msg[data-dm="long-test"]';
const sample=(id,ts=Date.now(),user=other.username)=>({id,user,ts,text:'Fixture '+id+' '+(' Chat message text '.repeat(7))});
const history=Array.from({length:22},(_,i)=>sample('dm-'+i,now-(22-i)*5e3,i%3===0?me.username:other.username));
const globe=Array.from({length:19},(_,i)=>sample('globe-'+i,now-(19-i)*5e3,i%3===0?me.username:other.username));
const h={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
const ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
async function run(browser, url, colorScheme) {
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme,serviceWorkers:'block'});
  const thread=colorScheme==='light'?room:{...room,kind:'dm',members:[me,other]};
  const messages=history.slice();
  let heldSnapshot=null;
  try{
    await context.route(/^https:/,async r=>{
      const u=new URL(r.request().url());
      if(u.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
      const reply=json=>r.fulfill({status:200,headers:h,json});
      if(u.pathname==='/api/dms/'+thread.id+'/read'){
        return reply({ok:true});
      }
      if(u.pathname==='/api/me')return reply({ok:true,user:me});
      if(u.pathname==='/api/dms')return reply({ok:true,threads:[thread]});
      if(u.pathname==='/api/dms/'+thread.id+'/messages'){
        if(heldSnapshot){heldSnapshot.started();await heldSnapshot.wait;}
        return reply({ok:true,thread,messages});
      }
      if(/^\/api\/media\/fixture-/.test(u.pathname)){
        const portrait=Number(u.pathname.split('-').at(-1))%2, w=portrait?180:300, nh=portrait?300:180;
        return r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+nh+'"><rect width="100%" height="100%" fill="#52698e"/></svg>'});
      }
      if(u.pathname==='/api/messages')return reply({ok:true,messages:globe,caps:{chatReply:1,dm:1}});
      return reply({ok:true,user:me,threads:[],users:[],posts:[],messages:[],ticket:'fixture'});
    });
    const p=await context.newPage();p.setDefaultTimeout(25000);
    await p.addInitScript(theme=>{
      localStorage.setItem('chat_token','fixture-long-history');
      localStorage.setItem('mp_theme',theme);
      sessionStorage.setItem('mp-splash-shown','1');
      class Socket{
        constructor(){this.readyState=1;window.fixtureSocket=this;}
        send(){} close(){} addEventListener(){}
      }
      Socket.OPEN=1;window.WebSocket=Socket;
    },colorScheme);
    await p.goto(url+'/#chat',{waitUntil:'domcontentloaded'});
    const row=id=>p.locator('[data-id="'+id+'"]');
    const flush=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const send=async packet=>p.evaluate(packet=>window.fixtureSocket.onmessage({data:JSON.stringify(packet)}),packet);
    const bounds=id=>row(id).evaluate(e=>{
      const root=MPChat.scrollRoot();
      const bar=document.querySelector('.chat-reply-tray:not([hidden]), .chat-inputrow');
      const reply=document.querySelector('.chat-reply-tray:not([hidden])');
      const box=e.querySelector('.chat-bubble').getBoundingClientRect();
      return {top:box.top,bottom:box.bottom,composer:(reply||bar).getBoundingClientRect().top,y:root.scrollTop,end:root.scrollHeight-root.clientHeight-root.scrollTop};
    });
    const pin=()=>p.evaluate(()=>MPChat.scrollToLatest(true));
    const scrollBack=()=>p.evaluate(()=>MPChat.scrollRoot().scrollBy({top:-175,behavior:'instant'}));
    await p.locator('[data-open="long-test"]').tap();
    await row('dm-21').waitFor({state:'attached'});
    await p.locator('.dmx-history-skeleton').waitFor({state:'detached'});
    await p.waitForFunction(()=>typeof window.fixtureSocket?.onmessage==='function');
    await p.waitForTimeout(330);
    await pin();
    const prior=await bounds('dm-21');
    assert.ok(prior.end<=2,'fixture starts at the end: '+JSON.stringify(prior));
    await send({t:'dm_read',threadId:'long-test',user:other.username,seenThrough:history[21].ts});
    await row('dm-21').locator('.dmx-receipt').waitFor({state:'attached',timeout:5000});
    await flush();
    assert.ok((await bounds('dm-21')).end<=2,'receipt height keeps the live edge');
    messages.push(sample('dm-caught-up'));
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await row('dm-caught-up').waitFor({state:'attached'});
    await flush();
    const latest=await bounds('dm-caught-up'), moved=await bounds('dm-21');
    assert.ok(latest.bottom<=latest.composer&&latest.end<=2,'reconnect rows are above the composer at the live edge: '+JSON.stringify(latest));
    assert.ok(moved.top<prior.top-20,'new batches push the preceding rows up');
    let started, release;
    const requestStarted=new Promise(ok=>started=ok);
    heldSnapshot={started,wait:new Promise(ok=>release=ok)};
    messages.push(sample('dm-caught-up-reading',Date.now()+10));
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await Promise.race([requestStarted,new Promise((_,reject)=>setTimeout(()=>reject(new Error('catch-up did not start')),3000))]);
    await scrollBack();await flush();
    const reading=await bounds('dm-21');
    heldSnapshot=null;release();
    await row('dm-caught-up-reading').waitFor({state:'attached'});
    await flush();
    const after=await bounds('dm-21');
    assert.ok(Math.abs(after.y-reading.y)<2&&Math.abs(after.top-reading.top)<2,'catch-up respects intentional scrollback');
    await pin();
    await send({t:'dm_msg',threadId:'long-test',m:sample('dm-direct-live',Date.now()+30)});
    await row('dm-direct-live').waitFor({state:'attached'});await p.waitForTimeout(500);
    const live=await bounds('dm-direct-live');
    assert.ok(live.bottom<=live.composer&&live.end<=2,'a live DM socket row is above the composer: '+JSON.stringify(live));
    await p.evaluate(()=>MPDM.open('room'));
    await row('globe-18').waitFor({state:'attached'});
    await p.waitForTimeout(450);
    await pin();await flush();
    await send({t:'typing',user:'fixture_third'});
    await p.locator('.chat-typing-msg').waitFor({state:'attached'});
    await send({t:'msg',m:sample('globe-incoming')});
    await row('globe-incoming').waitFor({state:'attached'});await p.waitForTimeout(500);
    const global=await bounds('globe-incoming');
    assert.ok(global.bottom<=global.composer&&global.end<=2,'typing rows do not lose the live edge before a Globe arrival: '+JSON.stringify(global));
    await scrollBack();await flush();
    const old=await bounds('globe-18');
    await send({t:'msg',m:sample('globe-incoming-reading',Date.now()+20)});
    await row('globe-incoming-reading').waitFor({state:'attached'});await flush();
    const next=await bounds('globe-18');
    assert.ok(Math.abs(next.y-old.y)<2&&Math.abs(next.top-old.top)<2,'Globe socket arrival respects scrollback');
    console.log(engine,colorScheme,'DM catch-up and live DM / Globe arrivals stay above composer without interrupting history');
  }finally{await context.close();}
}
(async()=>{
  const server=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://localhost');
    const f=path.join(dir,u.pathname==='/'?'index.html':u.pathname);
    if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
    res.setHeader('content-type',ct[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let b;
  try{
    b=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    const url='http://127.0.0.1:'+server.address().port;
    await run(b,url,'light');
    await run(b,url,'dark');
  }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
