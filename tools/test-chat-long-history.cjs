// Run against the actual chat UI with an iPhone browser profile and local fake
// data. MP_BASELINE=1 documents the earlier behavior without expecting the fix.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const dir=path.join(__dirname,'..'),engine=process.env.MP_ENGINE||'webkit',baseline=!!process.env.MP_BASELINE;
const shots=process.env.MP_SHOTS;
const me={username:'fixture_me',numId:1}, other={username:'fixture_friend',numId:2};
const thread={id:'long-test',kind:'group',title:'Studio',members:[me,other,{username:'fixture_third',numId:3}]};
if(process.env.MP_LOCAL_HISTORY)thread.lastTs=Date.now();
const now=Date.now(), lane='.chat-msg[data-dm="long-test"]';
const messages=Array.from({length:140},(_,i)=>({id:'long-'+i,user:i%7<4?other.username:me.username,ts:now-(140-i)*9e3,text:'Fixture message '+i+(i%9===0?' • '+('Room for one more line of chat. '.repeat(14)):''),
 ...((i%13===1||i%13===2)?{media:{id:'fixture-'+i,kind:'image',width:i%2?180:300,height:i%2?300:180}}:{})
}));
const h={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
const ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
function gate(){let release; const wait=new Promise(r=>release=r);return{release,wait};}
async function run(browser, url, colorScheme) {
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme,serviceWorkers:'block'});
  let history=gate(), deleted=false; const requests=[], reads=[];
  try{
    await context.route(/^https:/,async r=>{
      const u=new URL(r.request().url());
      if(u.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
      const reply=json=>r.fulfill({status:200,headers:h,json});
      if(u.pathname==='/api/dms/'+thread.id+'/read'){
        reads.push(r.request().postDataJSON().messageId);
        return reply({ok:true});
      }
      if(u.pathname==='/api/me')return reply({ok:true,user:me});
      if(u.pathname==='/api/dms')return reply({ok:true,threads:[thread]});
      if(u.pathname==='/api/dms/'+thread.id+'/messages'){
        requests.push(u.pathname);
        await history.wait;
        return reply({ok:true,thread,messages:deleted?messages.filter(m=>m.id!=="long-138"):messages,seen:{fixture_friend:messages[32].ts}});
      }
      if(/^\/api\/media\/fixture-/.test(u.pathname)){
        const portrait=Number(u.pathname.split('-').at(-1))%2, w=portrait?180:300, nh=portrait?300:180;
        return r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+nh+'"><rect width="100%" height="100%" fill="#52698e"/></svg>'});
      }
      return reply({ok:true,user:me,threads:[],users:[],posts:[],messages:[],ticket:'fixture'});
    });
    const p=await context.newPage();p.setDefaultTimeout(25000);
    await p.addInitScript(theme=>{
      localStorage.setItem('chat_token',sessionStorage.getItem('newToken')?'different-token':'fixture-long-history');
      localStorage.setItem('mp_theme',theme);
      sessionStorage.setItem('mp-splash-shown','1');
      window.seenPackets=[];
      class Socket{
        constructor(){this.readyState=1;window.fixtureSocket=this;}
        send(raw){
          const packet=JSON.parse(raw);
          if(packet.t!=='public_seen')return;
          seenPackets.push(packet.id);
          if(seenPackets.length===1)return; // simulate a lost acknowledgment
          setTimeout(()=>this.onmessage({data:JSON.stringify({...packet,readers:[{name:'fixture_friend'}],total:1})}),10);
        }
        close(){}addEventListener(){}
      }
      Socket.OPEN=1;window.WebSocket=Socket;
    },colorScheme);
    if(process.env.MP_LOCAL_HISTORY)await p.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
    await p.goto(url+'/#chat',{waitUntil:'domcontentloaded'});
    const button=p.locator('[data-open="long-test"]');await button.waitFor();
    await p.evaluate(()=>{
      const actual=MPChat.dmIngest;
      window.ingestTimes=[];
      MPChat.dmIngest=function(id,messages,...args) {
        const t=performance.now(), result=actual.call(this,id,messages,...args);
        ingestTimes.push({id,input:messages.length,ms:Math.round((performance.now()-t)*10)/10});
        return result;
      };
    });
    await button.tap();
    const shell=p.locator('.dmx-history-skeleton:not(.is-anchor-only)');
    await shell.waitFor();
    // Test two mid-animation samples directly, rather than assuming a paced
    // Playwright screenshot always catches the first frame under CPU load.
    const geometry=await shell.evaluate(root=>{
      const samples=[];
      const snap=()=>[...root.querySelectorAll('span')].map(e=>e.getBoundingClientRect().width);
      const motions=root.getAnimations({subtree:true});motions.forEach(a=>{a.pause();a.currentTime=0;});
      samples.push(snap());motions.forEach(a=>a.currentTime=106);samples.push(snap()); motions.forEach(a=>a.play());
      return {motions:motions.map(a=>a.animationName),delta:Math.max(...samples[1].map((v,i)=>Math.abs(v-samples[0][i])))};
    });
    if(!baseline)assert.ok(geometry.delta<.5,'placeholder widths must not change across frames: '+JSON.stringify(geometry));
    assert.ok(requests.length>0,'the network request starts behind the interactive shell');
    if(shots){await p.waitForTimeout(220);await p.screenshot({path:path.join(shots,engine+'-'+colorScheme+'-loading.png')});}
    history.release();
    await p.getByText('Fixture message 139',{exact:true}).waitFor();
    if(process.env.MP_LOCAL_HISTORY){
      await p.waitForFunction(()=>localStorage.getItem("mp_recent_dm_v1"),null,{timeout:5000});
      const stored = await p.evaluate(()=>localStorage.getItem("mp_recent_dm_v1"));
      assert.ok(!stored.includes("Fixture message"));
      for (const sameSession of [true,false]){
        history=gate();
        if(!sameSession)await p.evaluate(stored=>{
          localStorage.setItem('mp_recent_dm_v1',stored);
          sessionStorage.setItem('newToken','1');
        },stored);
        await p.reload();await button.waitFor();await button.tap();
        if(sameSession){
          await p.locator('[data-id="long-139"]').waitFor({timeout:12000});
          await p.locator('[data-id="long-138"]').waitFor();
          deleted=true;history.release();
          await p.locator('[data-id="long-138"]').waitFor({state:'detached',timeout:5000});
          assert.equal(await p.locator('[data-id="long-139"]').count(),1);
        }else{
          await p.waitForTimeout(800);
          assert.equal(await p.locator(lane).count(),0);
          history.release();
        }
      }
      console.log('DM restored across reload, server deletion reconciled, other session denied');return;
    }
    await shell.waitFor({state:'detached'});
    const summary=await p.evaluate(sel=>({rows:document.querySelectorAll(sel).length, metrics:ingestTimes, busy:document.querySelector('.chat-msgs').getAttribute('aria-busy'), edge:MPChat.scrollRoot().scrollHeight-MPChat.scrollRoot().clientHeight-MPChat.scrollRoot().scrollTop}),lane);
    assert.ok(summary.edge<4,JSON.stringify(summary));
    assert.equal(summary.busy,null);
    if(baseline)assert.equal(summary.rows,140);
    else assert.equal(summary.rows,28,'first paint should not build all the older bubbles');
    if(shots)await p.screenshot({path:path.join(shots,engine+'-'+colorScheme+'-newest.png')});
    if(!baseline) {
      await p.waitForFunction(()=>MPDM.state.readSent['long-test']?.id==='long-139');
      await p.waitForFunction(()=>typeof window.fixtureSocket?.onmessage==='function');
      await p.waitForFunction(()=>{const row=document.querySelector('[data-id="long-139"]');return row.getAnimations().every(a=>a.playState!=="running") && MPChat.isNearLatest()});
      const gap=await p.evaluate(()=>document.querySelector('.chat-inputrow').getBoundingClientRect().top-
        document.querySelector('[data-id="long-139"]').getBoundingClientRect().bottom);
      assert.ok(gap>=9 && gap<=15,'composer gap '+gap);
      const reading=await p.evaluate(()=>{
        MPChat.scrollRoot().scrollBy({top:-60,behavior:'instant'});
        const y=document.querySelector('[data-id=long-139]').getBoundingClientRect().top;
        window.fixtureSocket.onmessage({data:JSON.stringify({t:'hello',messages:[]})});
        return y;
      });
      await p.waitForTimeout(420);
      assert.ok(Math.abs(await p.locator('[data-id=long-139]').evaluate(e=>e.getBoundingClientRect().top)-reading)<2,'reconnect moved DM history');
      assert.ok(reads.includes('long-139'),'latest message acknowledged');
      await p.evaluate(()=>window.fixtureSocket.onmessage({data:JSON.stringify({t:'del',id:'long-3'})}));
      let previous=await p.locator(lane).count();
      for(let loop=0;previous<139&&loop<12;loop++){
        const former=await p.locator(lane).first().getAttribute('data-id');
        const start=await p.evaluate(former=>{
          MPChat.scrollRoot().scrollTo({top:0,behavior:'instant'});
          const row=document.querySelector('[data-id="'+former+'"]');
          return row.getBoundingClientRect().top;
        },former);
        await p.waitForFunction(({sel,previous})=>document.querySelectorAll(sel).length>previous,{sel:lane,previous});
        const after=await p.locator('[data-id="'+former+'"]').evaluate(e=>e.getBoundingClientRect().top);
        // The main viewport must remain on the same row when older ones arrive.
        assert.ok(Math.abs(start-after)<5,JSON.stringify({former,start,after}));
        previous=await p.locator(lane).count();
      }
      assert.equal(previous,139,'older messages remain available except the deleted one');
      if (engine==='chromium' && process.env.MP_CHECK_LAYOUT) {
        await require('./check-frame-layout.cjs')(p,true);
        await p.waitForFunction(()=>{
          const motion=document.querySelector('.chat-inputbar .mp-ep-trigger').getAnimations({subtree:true});
          return motion.length && motion.every(a=>a.playState==='running');
        },null,{timeout:3000});
      }
      assert.equal(await p.locator('[data-id="long-3"]').count(),0,'a deleted queued message never reappears');
      assert.equal(await p.locator('[data-id="long-32"] .dmx-receipt').getAttribute('aria-label'),'Seen by @fixture_friend');
      await p.locator('.chat-inputrow textarea').fill('remember this draft');
    }
    const result=await p.locator('.dmx-head [data-act="back"]').evaluate(e=>{
      e.click();const now=document.querySelector('#chat>.dmx-pane>.dmx-inbox');
      const exit=document.querySelector('#chat .chat-msgs')?.getAnimations().find(a=>a.id==='dm-swipe-release');
      return{route:MPDM.target(),inbox:!!now,inert:!!now?.inert,ghost:!!document.querySelector('.dmx-return-preview'),duration:exit?.effect.getTiming().duration};
    });
    if(!baseline) {
      assert.equal(result.route,thread.id,'the outgoing chat stays active for the Back animation');
      assert.equal(result.ghost,false,'Back uses real UI, not a duplicate inbox preview');
      assert.equal(result.inbox,result.inert,'a staged inbox is not interactive');
      assert.equal(result.duration,result.inbox?340:168,'Back uses the appropriate staged or keyboard-safe handoff');
      const inbox=p.locator('#chat.dmx-on:not(.dmx-thread)>.dmx-pane>.dmx-inbox:not([inert])');
      await inbox.waitFor();
      assert.equal(await p.evaluate(()=>MPDM.target()),null,'Back settles in the inbox');
      await button.tap();
      await p.getByText('Fixture message 139',{exact:true}).waitFor();
      assert.equal(await p.locator('.chat-inputrow textarea').inputValue(),'remember this draft');
      await p.evaluate(()=>{
        MPDM.open('room');
        fixtureSocket.onmessage({data:JSON.stringify({t:'msg',m:{id:'public-one',ts:Date.now(),text:'Globe test',user:'fixture_me'}})});
      });
      const badge=p.locator('[data-id="public-one"] .chat-seen');
      await badge.waitFor({timeout:8000});
      assert.equal(await badge.getAttribute('aria-label'),'Seen by @fixture_friend');
      assert.deepEqual(await p.evaluate(()=>seenPackets),['public-one','public-one']);
      await p.evaluate(()=>fixtureSocket.onmessage({data:JSON.stringify({t:'msg',m:{id:'public-two',ts:Date.now()+1,text:'Next',user:'fixture_me'}})}));
      await p.locator('[data-id="public-two"] .chat-seen').waitFor({timeout:5000});
      assert.equal(await badge.count(),0);
    }
    console.log(engine,colorScheme,JSON.stringify({geometry,firstRows:summary.rows,historyTask:summary.metrics[0],backImmediately:result.inbox}));
  }finally{history.release();await context.close();}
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
    b=engine==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    const url='http://127.0.0.1:'+server.address().port;
    await run(b,url,'light');
    await run(b,url,'dark');
  }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
