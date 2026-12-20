// Run against the actual chat UI with an iPhone browser profile and local fake
// data. Covers bounded reopening, history recovery and sending after restore.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const dir=path.join(__dirname,'..'),engine=process.env.MP_ENGINE||'webkit';
const me={username:'fixture_me',numId:1}, other={username:'fixture_friend',numId:2};
const thread={id:'long-test',kind:'group',title:'Studio',members:[me,other,{username:'fixture_third',numId:3}]};
if(process.env.MP_LOCAL_HISTORY)thread.lastTs=Date.now();
const N=Number(process.env.MP_ROWS)||140, now=Date.now(), lane='.chat-msg[data-dm="long-test"]';
const messages=Array.from({length:N},(_,i)=>({id:'long-'+i,user:i%7<4?other.username:me.username,ts:now-(140-i)*9e3,text:'Fixture message '+i+(i%9===0?' • '+('Room for one more line of chat. '.repeat(14)):''),
 ...((i%13===1||i%13===2)?{media:{id:'fixture'+i,kind:'image',width:i%2?180:300,height:i%2?300:180}}:{})
}));
const h={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
const ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
function gate(){let release; const wait=new Promise(r=>release=r);return{release,wait};}
async function run(browser, url, colorScheme) {
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme,serviceWorkers:'block'});
  let history=gate(), deleted=false, lateSnapshot=false; const requests=[], reads=[];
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
        if(lateSnapshot) return reply({ok:true,thread,messages:[...messages,{id:'late-back-snapshot',user:other.username,text:'Replay while leaving',ts:Date.now()}]});
        return reply({ok:true,thread,messages:deleted?messages.filter(m=>m.id!=="long-138"):messages,seen:{fixture_friend:messages[Math.min(32,N-1)].ts}});
      }
      if(/^\/api\/media\/fixture/.test(u.pathname)){
        const portrait=Number(u.pathname.split('fixture').at(-1))%2, w=portrait?180:300, nh=portrait?300:180;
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
    function metrics() { return p.evaluate(() => window.entry); }
    async function open() {
      await button.waitFor();
      await p.evaluate(()=>{
        const input=document.querySelector('[data-open="long-test"]');
        const start=performance.now();
        input.click();
        window.entry={sync:performance.now()-start,frames:[],timeline:null};
        function frame(ts) {
          window.entry.frames.push(performance.now()-start);
          if(!window.entry.timeline && document.querySelector('.chat-msgs').getAttribute('aria-busy')!=='true')
            window.entry.timeline=performance.now()-start;
          if(performance.now()-start<500) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      await p.waitForTimeout(575);
      return metrics();
    }
    function compact(m){
      return {sync:m.sync,first:m.frames[0],timeline:m.timeline,maxGap:Math.max(...m.frames.slice(1).map((v,i)=>v-m.frames[i]))};
    }
    history.release();
    await p.locator('[data-id="long-'+(N-1)+'"]').waitFor();
    const cold=await p.evaluate(()=>ingestTimes);
    await shell.waitFor({state:'detached'});
    let initial = await p.locator(lane).count();
    for(let cycle=0;initial<N&&cycle<12;cycle++){
      await p.evaluate(()=>{window.dispatchEvent(new Event('wheel'));window.scrollTo({top:0,behavior:'instant'});window.dispatchEvent(new Event('scroll'));});
      await p.waitForFunction(({sel,rows})=>document.querySelectorAll(sel).length>rows,{sel:lane,rows:initial});
      initial=await p.locator(lane).count();
    }
    assert.equal(initial,N);
    const mounted=await p.locator(lane).count();
    const photoWork=await p.evaluate(()=>{
      const ts=Date.now()+10, id='long-test', user='fixture_friend';
      const row=(suffix)=>document.querySelector('[data-id="photo-probe-'+suffix+'"]');
      const photos=['a','b'].map((suffix,i)=>({id:'photo-probe-'+suffix,ts:ts+i*2,user,text:'',
        media:{id:'fixture2',kind:'image',width:240,height:160}}));
      MPChat.dmIngest(id,photos,false);
      const stacked=!!row('a')?.classList.contains('chat-photo-stacked')&&!!row('b')?.classList.contains('chat-photo-follow');
      const query=Element.prototype.querySelector;
      let plainProbes=0, mediaProbes=0;
      const start=performance.now();
      Element.prototype.querySelector=function(selector){
        if(selector==='.chat-photo-only > .chat-photo-card'&&this.matches('.chat-msg')){
          if(query.call(this,'.chat-photo-only'))mediaProbes++;else plainProbes++;
        }
        return query.call(this,selector);
      };
      try {MPChat.dmIngest(id,[{id:'photo-probe-gap',user,ts:ts+1,text:'Text splitting the album'}],false);}
      finally {Element.prototype.querySelector=query;}
      const split=['a','b'].every(suffix=>{const card=row(suffix)?.querySelector('.chat-photo-card');return card?.tabIndex===0&&!card.hasAttribute('aria-hidden')&&!row(suffix).classList.contains('chat-photo-stacked');});
      return {stacked,split,plainProbes,mediaProbes,ms:performance.now()-start};
    });
    console.log(engine,colorScheme,'photo regrouping work',JSON.stringify(photoWork));
    assert.ok(photoWork.stacked&&photoWork.split,'text between two photos un-stacks both and restores keyboard access');
    assert.equal(photoWork.plainProbes,0,'photo regrouping must not examine text-only row contents in a long transcript');

    await p.evaluate(()=>{
      const socket=window.fixtureSocket;
      for(const suffix of ['a','b','gap']){
        socket.onmessage({data:JSON.stringify({t:'del',id:'photo-probe-'+suffix})});
      }
    });
    await p.evaluate(()=>{MPChat.scrollToLatest(true);window.scrollBy({top:-250,behavior:'instant'});});
    const probe=await p.evaluate(sel=>{
      const list=document.querySelector('#chat .chat-msgs');
      const inactive=document.createElement('div');inactive.className='chat-msg';inactive.dataset.dm='other-lane';inactive.dataset.id='inactive-anchor';
      list.children[110].before(inactive);
      const view=MPChat.transcriptVisibility();
      const expected=Array.from(list.querySelectorAll(sel)).find(n=>{const r=n.getBoundingClientRect();return r.height&&r.bottom>view.top+2&&r.top<view.bottom;});
      const bounds=Element.prototype.getBoundingClientRect;
      let count=0;
      Element.prototype.getBoundingClientRect=function(){if(this.matches('.chat-msg'))count++;return bounds.call(this);};
      try {const mark=MPChat.captureTranscriptPosition();return {count,actual:mark.anchor?.row.dataset.id,expected:expected?.dataset.id};}
      finally{Element.prototype.getBoundingClientRect=bounds;inactive.remove();}
    },lane);
    assert.ok(probe.expected);
    assert.equal(probe.actual,probe.expected,'history keeps the same visible scrollback anchor');
    history=gate();
    const before=requests.length;
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await p.waitForFunction(()=>!MPDM.isReturning());
    for(let retry=0;requests.length===before&&retry<70;retry++) await p.waitForTimeout(20);
    assert.ok(requests.length>before,'catch-up fetch has started before Back');
    await p.locator('.dmx-head [data-act="back"]').evaluate(x=>x.click());
    await p.waitForFunction(()=>MPDM.isReturning());
    lateSnapshot=true; history.release();
    await p.waitForFunction(()=>!MPDM.target());
    assert.equal(await p.locator('[data-id="late-back-snapshot"]').count(),0,'a late snapshot should not draw rows behind the outgoing animation');
    lateSnapshot=false;
    assert.ok(probe.count<=24,'anchor geometry should not scan long history: '+JSON.stringify(probe));
    if (N>36) await p.waitForFunction(sel=>document.querySelectorAll(sel).length<=36,lane,{timeout:7000});
    const parked=await p.locator(lane).count();
    const warm=[];
    for(let i=0;i<3;i++){
      warm.push(compact(await open()));
      await p.locator('.dmx-head [data-act="back"]').evaluate(x=>x.click());
      await p.waitForFunction(()=>!MPDM.target());
    }
    assert.ok(parked<=36 && parked>=28,'bounded warm lane '+parked);
    await open();
    let rows=await p.locator(lane).count();
    for(let cycle=0;rows<N&&cycle<10;cycle++){
      console.log(engine,colorScheme,'restore start',cycle,rows,await p.evaluate(()=>({y:scrollY,mode:MPDM.target(),busy:document.querySelector('.chat-msgs').getAttribute('aria-busy')})));
      await p.evaluate(()=>{window.dispatchEvent(new Event('wheel'));window.scrollTo({top:0,behavior:'instant'});window.dispatchEvent(new Event('scroll'));});
      await p.waitForFunction(({sel,rows})=>document.querySelectorAll(sel).length>rows,{sel:lane,rows},{timeout:10000});
      rows=await p.locator(lane).count();
    }
    assert.equal(rows,N);
    await p.locator('[data-id="long-1"] img.chat-media').first().waitFor({state:'attached'});
    assert.equal(await p.locator('[data-id="long-'+(N-1)+'"]').count(),1);
    await p.evaluate(()=>MPChat.scrollToLatest(true));
    await p.evaluate(()=>{
      const socket=window.fixtureSocket, send=socket.send.bind(socket);
      socket.send=raw=>{
        const m=JSON.parse(raw);
        if(m.t==='send')return setTimeout(()=>socket.onmessage({data:JSON.stringify({
          t:'dm_msg',threadId:m.dm,m:{id:'park-sent',user:'fixture_me',ts:Date.now(),cid:m.cid,text:m.text}
        })}),20);
        send(raw);
      };
    });
    const composer=p.locator('.chat-inputrow textarea');
    await composer.fill('message after scrollback restored');
    await p.locator('.chat-send').click();
    await p.locator('[data-id="park-sent"]').waitFor();
    assert.equal(await composer.inputValue(),'');
    assert.equal(await p.locator('[data-id^="opt-"]').count(),0);
    console.log(engine,colorScheme,JSON.stringify({N,mounted,parked,restored:rows,sent:true,cold,warm}));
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
    b=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
    const url='http://127.0.0.1:'+server.address().port;
    await run(b,url,'light');
    await run(b,url,'dark');
  }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
