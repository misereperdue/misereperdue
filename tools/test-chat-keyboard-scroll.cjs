// Real conversation, mocked API and keyboard geometry. The history, not the page, owns scrolling while typing.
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
  const quick={...thread,id:'short-test',title:'Short'};
  const messages=process.env.MP_CHAT_CYCLES?Array.from({length:140},(_,i)=>sample('dm-'+i,now-(140-i)*5000)):history.slice();
  const laneBudget=process.env.MP_LANE_BUDGET_ONLY==='1';
  const roomIds=['budget-a','budget-b','budget-c'];
  const rooms=roomIds.map((id,i)=>({...thread,id,title:'Studio '+i}));
  let heldSnapshot=null;
  const receipts=[];
  try{
    await context.route(/^https:/,async r=>{
      const u=new URL(r.request().url());
      if(u.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
      const reply=json=>r.fulfill({status:200,headers:h,json});
      if(u.pathname==='/api/dms/'+thread.id+'/read'){
        receipts.push(r.request().postDataJSON().messageId);
        return reply({ok:true});
      }
      if(u.pathname==='/api/me')return reply({ok:true,user:me});
      if(u.pathname==='/api/dms')return reply({ok:true,threads:laneBudget?rooms:process.env.MP_CHAT_CYCLES?[thread,quick]:[thread]});
      if(u.pathname==='/api/dms/short-test/messages')return reply({ok:true,thread:quick,messages:[sample('tiny',now)]});
      if(laneBudget && u.pathname.endsWith('/messages')){
        const lane=rooms.find(t=>u.pathname==='/api/dms/'+t.id+'/messages');
        if(lane)return reply({ok:true,thread:lane,messages:messages.map(m=>({...m,id:lane.id+'-'+m.id}))});
      }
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
      window.publicSeen=[];
      window.fixtureSends=[];
      class Socket{
        constructor(){this.readyState=1;window.fixtureSocket=this;}
        send(raw){const packet=JSON.parse(raw);if(packet.t==='public_seen')publicSeen.push(packet.id);if(packet.t==='send')fixtureSends.push(packet);}
        close(){} addEventListener(){}
      }
      Socket.OPEN=1;window.WebSocket=Socket;
      Object.defineProperty(navigator,'standalone',{get:()=>true});
      const real=window.visualViewport, ev=new EventTarget();
      let shrink=0,pan=0;
      Object.defineProperty(window,'visualViewport',{get:()=>({
       get height(){return shrink||real.height},get width(){return real.width},get offsetTop(){return pan},offsetLeft:0,scale:1,
       addEventListener:(...args)=>ev.addEventListener(...args),removeEventListener:(...args)=>ev.removeEventListener(...args)
      })});
      const bounds=Element.prototype.getBoundingClientRect;
      let fixedOffset=0;
      Element.prototype.getBoundingClientRect=function(){
        const r=bounds.call(this);
        return fixedOffset&&this.matches('.dmx-pane>.dmx-head,.dmx-room-nav,.chat-inputrow,[data-chat-fixed-origin],.chat-msgs[data-chat-inner-scroll]') ?
          new DOMRect(r.x,r.y+fixedOffset,r.width,r.height) : r;
      };
      window.fixtureKeyboard=(height,offset=0,origin=0,notify=true)=>{shrink=height;pan=offset;fixedOffset=origin;if(notify)ev.dispatchEvent(new Event('resize'));};
    },colorScheme);
    await p.goto(url+'/#chat',{waitUntil:'domcontentloaded'});
    const row=id=>p.locator('[data-id="'+id+'"]');
    if(laneBudget){
      for(const id of roomIds){
        await p.locator('[data-open="'+id+'"]').waitFor();
        await p.evaluate(id=>MPDM.open('dms',id),id);
        await row(id+'-dm-21').waitFor({state:'attached'});
        await p.locator('.dmx-history-skeleton').waitFor({state:'detached'});
        await p.locator('.dmx-head [data-act="back"]').evaluate(el=>el.click());
        await p.waitForFunction(()=>!MPDM.isReturning()&&!MPDM.target());
      }
      await p.waitForFunction(id=>!document.querySelector('.chat-msg[data-dm="'+id+'"]'),roomIds[0],{timeout:12000});
      assert.equal(await p.locator('.chat-msg[data-dm="'+roomIds[0]+'"]').count(),0,'old inactive transcript should release its mounted rows');
      assert.ok(await p.locator('.chat-msg[data-dm="'+roomIds[2]+'"]').count()>0,'most recent timeline should still reopen warm');
      await p.evaluate(id=>MPDM.open('dms',id),roomIds[0]);
      await row(roomIds[0]+'-dm-21').waitFor({state:'attached'});
      assert.equal(await p.locator('.chat-msg[data-dm="'+roomIds[0]+'"]').count(),messages.length,'old timeline must reopen with all its history');
      console.log(engine,colorScheme,'passed: least recent DM releases rows and restores full history');
      return;
    }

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
    if(process.env.MP_CHAT_CYCLES){
      const cycles=Number(process.env.MP_CHAT_CYCLES);
      const input=p.locator('.chat-inputbar textarea');
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      const frame=(h,pan=0)=>p.evaluate(async([h,pan])=>{
        fixtureKeyboard(h,pan);
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      },[h,pan]);
      for(let i=0;i<cycles;i++){
        const id=i%2?'short-test':'long-test';
        await p.locator('.dmx-inbox:not([inert]) [data-open="'+id+'"]').tap();
        await row(i%2?'tiny':'dm-139').waitFor();
        await p.waitForFunction(()=>!document.querySelector('.dmx-history-skeleton')&&MPChat.isNearLatest());
        await p.waitForTimeout(350);
        for(let pass=0;pass<3;pass++){
          await input.tap();
          await frame(615);await frame(460,30);
          await p.waitForFunction(()=>document.querySelector('[data-chat-inner-scroll]'));
          const initial=await p.evaluate(()=>MPChat.isNearLatest());
          assert.ok(initial,'opening should follow latest '+i+'/'+pass);
          if(!(i%2)){
            await p.evaluate(()=>MPChat.scrollRoot().scrollBy({top:-650,behavior:'instant'}));
            await flush();
            const top=await p.evaluate(()=>MPChat.scrollRoot().scrollTop);
            await frame(421,18);
            const after=await p.evaluate(()=>MPChat.scrollRoot().scrollTop);
            assert.ok(Math.abs(top-after)<3,JSON.stringify({i,pass,top,after}));
            if(pass===1){
              await p.setViewportSize({width:344,height:800});await frame(424);
              const width=await p.evaluate(()=>MPChat.scrollRoot().getBoundingClientRect().right-innerWidth);
              assert.ok(width<=1,'history clipped after resize by '+width+'px');
              await p.setViewportSize({width:390,height:844});await frame(460);
            }
            if(pass!==2)await pin();
          }
          await input.blur();await frame(660);await frame(0);
          await p.waitForFunction(()=>MPChat.scrollRoot().matches('.chat-msgs[data-chat-inner-scroll]') &&
            document.querySelector('.chat-inputrow').getBoundingClientRect().bottom>innerHeight-120 &&
            !document.documentElement.classList.contains('mp-chat-keyboard-transit'));
          if(pass===2 && !(i%2)){
            assert.equal(await p.evaluate(()=>MPChat.isNearLatest()),false,'dismissal respects scrollback');
            await pin();
          }
        }
        await p.locator('.dmx-head [data-act=back]').tap();
        await p.locator('.dmx-inbox:not([inert])').waitFor();
        assert.equal(await p.locator('.dmx-inbox').count(),1);
        console.log(engine,colorScheme,id,i+1,'3 keyboard cycles OK');
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if(process.env.MP_FADE_WORK_ONLY==='1')
      await p.locator('[data-open="long-test"]').evaluate(el=>el.click());
    else
      await p.locator('[data-open="long-test"]').tap();
    await row('dm-21').waitFor({state:'attached'});
    await p.locator('.dmx-history-skeleton').waitFor({state:'detached'});
    await p.waitForFunction(()=>typeof window.fixtureSocket?.onmessage==='function');
    await p.waitForTimeout(330);
    await pin();
    const input=p.getByRole('textbox',{name:'Message',exact:true});
    const log=p.locator('#chat>.chat-msgs');
    if(process.env.MP_FADE_WORK_ONLY==='1'){
      await p.waitForFunction(()=>document.querySelector('#chat>.chat-msgs').hasAttribute('data-chat-fades'));
      await p.evaluate(()=>{
        window.transcriptObserverRegistrations=0;
        const observe=IntersectionObserver.prototype.observe;
        IntersectionObserver.prototype.observe=function(node){
          if(node.matches('.chat-msg'))transcriptObserverRegistrations++;
          return observe.call(this,node);
        };
        document.querySelector('#chat .chat-inputrow textarea').focus();
      });
      await p.waitForFunction(()=>MPChat.scrollRoot()===document.querySelector('#chat>.chat-msgs'));
      await input.evaluate(el=>el.blur());
      await p.waitForFunction(()=>document.querySelector('#chat>.chat-msgs').hasAttribute('data-chat-fades'));
      const registered=await p.evaluate(()=>transcriptObserverRegistrations);
      assert.equal(registered,0,'keyboard cycle must keep the existing row observer');
      console.log(engine,colorScheme,'passed: keyboard cycle re-observes no message rows');
      return;
    }
    await input.evaluate(e=>{
      const list=document.querySelector('#chat>.chat-msgs');
      window.openingFadeRemovals=0;
      const watch=new MutationObserver(records=>{
        openingFadeRemovals+=records.filter(r=>r.oldValue!==null&&!r.target.hasAttribute('data-fade')).length;
      });
      watch.observe(list,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['data-fade']});
      document.addEventListener('focus',function capture(ev){
        if(ev.target!==e)return;
        document.removeEventListener('focus',capture,true);
        window.focusUsesDocument=MPChat.scrollRoot()===document.scrollingElement;
        // Simulate WebKit trying to reveal the field before focus handlers.
        window.scrollBy({top:-145,behavior:'instant'});
      },true);
      e.addEventListener('focus',()=>{window.focusParkedOnTap=e.hasAttribute('data-direct-focus-parked');window.parkedCaretColor=getComputedStyle(e).caretColor;},{once:true});
    });
    await input.tap();
    assert.equal(await p.evaluate(()=>focusParkedOnTap),false,'the native input stays inside the composer at focus');
    assert.equal(await p.evaluate(()=>parkedCaretColor),'rgba(0, 0, 0, 0)','hide stale iOS caret paint before keyboard motion');
    assert.equal(await p.evaluate(()=>focusUsesDocument),false,"focus retains the existing message list");
    await p.waitForFunction(()=>MPChat.scrollRoot()===document.querySelector('#chat>.chat-msgs'));
    assert.ok(await p.evaluate(()=>MPChat.isNearLatest()),'native reveal between touch and focus preserves the live edge');
    assert.equal(await p.evaluate(()=>openingFadeRemovals),0,'opening does not write every row to remove stale fade values');
    assert.equal(await input.evaluate(el=>document.activeElement===el),true,'the same textarea keeps native focus');
    await input.fill('hold this draft');
    assert.equal(await input.evaluate(e=>e.hasAttribute('data-reply-focus-parked')),false,'typing returns the real textarea to the composer');
    const keyboardFrames=(frames)=>p.evaluate(async frames=>{
      const result=[];
      for(const frame of frames){
        const requestedAt=performance.now();
        fixtureKeyboard(...(Array.isArray(frame)?frame:[frame]));
        // Capture the transition start at the event; a headless WebKit
        // paint can be delayed past the shorter-keyboard recovery timer.
        const retractStarted=document.querySelector('#chat').classList.contains('is-keyboard-retracting');
        await new Promise(done=>requestAnimationFrame(done));
        result.push({height:visualViewport.height,clock:Math.round(performance.now()),sinceEvent:Math.round(performance.now()-requestedAt),retractStarted,
          history:MPChat.scrollRoot()===document.querySelector('#chat>.chat-msgs'),
          header:(()=>{const el=document.querySelector('#chat.dmx-thread>.dmx-pane>.dmx-head,#chat.dmx-room>.dmx-room-nav');return el?{visibility:getComputedStyle(el).visibility,top:el.getBoundingClientRect().top}:null;})(),
          retracting:document.querySelector('#chat').classList.contains('is-keyboard-retracting'),
          bar:document.querySelector('.chat-inputrow').getBoundingClientRect().bottom,
          doc:scrollY,
          focused:document.activeElement.matches('#journal .chat-inputbar textarea')
        });
      }
      return result;
    },frames);
    const keyboardFrame=async height=>(await keyboardFrames([height]))[0];
    let opening=await keyboardFrame(790);
    assert.ok(opening.history && Math.abs(opening.bar-(790-6))<=3,
      'composer and history follow the first visible keyboard frame, before a 110px shrink: '+JSON.stringify(opening));
    const openingHeights=[736,668,590,520,475];
    const openingFrames=await keyboardFrames(openingHeights);
    await p.waitForFunction(()=>getComputedStyle(document.querySelector('#chat .chat-inputbar textarea')).caretColor!=='rgba(0, 0, 0, 0)');
    assert.equal(await input.evaluate(el=>document.activeElement===el),true,'caret returns on the same native field after keyboard settles');

    for(const [i,opening] of openingFrames.entries()){
      const height=openingHeights[i];
      assert.ok(opening.history && Math.abs(opening.bar-(height-6))<=3,
        'opening chrome tracks the reported keyboard edge: '+JSON.stringify(opening));
    }
    assert.equal(await log.evaluate(el=>getComputedStyle(el).overflowY),'auto',
      'with a keyboard, the transcript must be an independent native scrolling surface');
    await p.waitForTimeout(380);
    await input.fill('');
    const oneLineWrites=await input.evaluate(async el=>{
      const observer=new MutationObserver(()=>{});
      observer.observe(el,{attributes:true,attributeFilter:["style"]});
      for(const text of ["a","ab","abc","abcd","abcde","abcdef"]){
        el.value=text;
        el.dispatchEvent(new InputEvent("input",{bubbles:true,data:text.at(-1),inputType:"insertText"}));
      }
      const records=observer.takeRecords().length;
      observer.disconnect();
      return records;
    });
    assert.equal(oneLineWrites,0,'single-line typing should not relayout the composer by resetting its height');
    await input.fill('hold this draft');
    const before=await p.evaluate(()=>({doc:scrollY,scroll:MPChat.scrollRoot().scrollTop,
      bar:document.querySelector('.chat-inputrow').getBoundingClientRect().bottom}));
    assert.equal(await log.evaluate(el=>el===MPChat.scrollRoot()),true);
    assert.ok(Math.abs(475-before.bar-6)<=2,'a compact 6px gap keeps the composer clear of the iOS accessory bar');
    if(colorScheme==='dark'){
      for(const control of ['.chat-inputbar','.chat-plus']){
        const shadow=await p.locator('#chat>.chat-inputrow>'+control).evaluate(el=>getComputedStyle(el).boxShadow);
        assert.match(shadow,/ inset$/,'dark keyboard state uses an inset rim only, with no shadow band under '+control);
        assert.equal(shadow.split('inset').length,2);
        assert.ok(!/\)\s*,/.test(shadow),'no outer shadow is painted into the keyboard gap');
      }
    }
    if(process.env.MP_KEYBOARD_SHOTS)await p.screenshot({path:process.env.MP_KEYBOARD_SHOTS+'-'+colorScheme+'-open.png'});
    if(engine==='chromium'){
      const cdp=await context.newCDPSession(p);
      const box=await log.boundingBox(), x=Math.round(box.x+box.width/2), y=Math.round(box.y+32);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      for(let i=1;i<=8;i++){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+i*18}]});
        await p.waitForTimeout(17);
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      await log.evaluate(el=>el.scrollBy({top:-175,behavior:'instant'}));
    }
    await p.waitForFunction(y=>MPChat.scrollRoot().scrollTop<y-40,before.scroll);
    await p.waitForTimeout(350);
    const after=await p.evaluate(()=>({doc:scrollY,scroll:MPChat.scrollRoot().scrollTop,
      bar:document.querySelector('.chat-inputrow').getBoundingClientRect().bottom}));
    assert.equal(after.doc,before.doc,'scrolling chat cannot pan the document under the keyboard');
    assert.equal(after.bar,before.bar,'the composer stays in place during a scroll');
    assert.equal(await p.locator('.chat-react-layer').count(),0);
    assert.ok(await input.evaluate(el=>document.activeElement===el));
    await send({t:'dm_msg',threadId:'long-test',m:sample('during-scroll')});
    await row('during-scroll').waitFor({state:'attached'});await flush();
    assert.ok(Math.abs(await log.evaluate(el=>el.scrollTop)-after.scroll)<2,'arrival leaves scrollback in place');
    const holdSnapshot=()=>{
      let started,release;
      const received=new Promise(done=>{started=done;});
      const wait=new Promise(done=>{release=done;});
      heldSnapshot={started,wait};
      return {received,release:()=>{heldSnapshot=null;release();}};
    };
    // Catch-up begins on the live edge, but the user scrolls up mid-request.
    // A recovered message above their visible history must not displace it.
    await pin();
    const catchUp=holdSnapshot();
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await catchUp.received;
    await log.evaluate(el=>el.scrollBy({top:-215,behavior:'instant'}));
    await flush();
    const visibleAnchor=()=>log.evaluate(el=>{
      const top=el.getBoundingClientRect().top;
      const anchor=[...el.querySelectorAll('.chat-msg[data-dm="long-test"]')].find(row=>row.getBoundingClientRect().bottom>top+4);
      return {id:anchor.dataset.id,top:anchor.getBoundingClientRect().top};
    });
    const reading=await visibleAnchor();
    messages.push(sample('recovered-before-anchor',now-22e3));
    catchUp.release();
    await row('recovered-before-anchor').waitFor({state:'attached'});
    await flush();
    const afterCatchUp=await row(reading.id).evaluate(el=>el.getBoundingClientRect().top);
    assert.ok(Math.abs(afterCatchUp-reading.top)<2,
      'slow catch-up does not displace the message being read: '+JSON.stringify({before:reading.top,after:afterCatchUp}));
    await pin();await flush();
    const latest=await row('during-scroll').evaluate(e=>e.getBoundingClientRect().bottom);
    assert.ok(latest<before.bar,'latest message clears the composer');
    await send({t:'dm_msg',threadId:'long-test',m:sample('at-edge',Date.now()+20)});
    await row('at-edge').waitFor({state:'attached'});await p.waitForTimeout(500);
    assert.ok(await p.evaluate(()=>MPChat.isNearLatest()),'arrival follows the live edge in the inner scroller');
    const emoji=p.getByRole('button',{name:'Custom emoji',exact:true});
    const initialHeight=await log.evaluate(el=>el.clientHeight);
    await emoji.tap();
    await p.waitForFunction(h=>MPChat.scrollRoot().clientHeight<h-45,initialHeight);
    await p.waitForTimeout(350);
    assert.ok(await p.evaluate(()=>MPChat.isNearLatest()),'the last message stays above the opened emoji shelf');
    assert.ok(await input.evaluate(el=>document.activeElement===el),'the picker preserves keyboard focus');
    // An incoming short bubble can sit under the picker but above the
    // composer. Scroll it to that masked band and check it isn't "read".
    await log.evaluate(el=>el.scrollBy({top:-36,behavior:'instant'}));
    await flush();
    const covered=sample('covered-by-picker',Date.now()+100);
    covered.text='Under the shelf';
    await send({t:'dm_msg',threadId:'long-test',m:covered});
    await row(covered.id).waitFor({state:'attached'});
    const placement=await row(covered.id).evaluate(el=>{
      const list=el.parentElement, bubble=el.querySelector('.chat-bubble'), clip=list.getBoundingClientRect();
      list.scrollTop+=bubble.getBoundingClientRect().top-(clip.bottom+7);
      const box=bubble.getBoundingClientRect(), composer=document.querySelector('.chat-inputrow').getBoundingClientRect();
      return {top:box.top,clip:clip.bottom,end:composer.top};
    });
    assert.ok(placement.top>=placement.clip && placement.top+12<=placement.end,
      'fixture is below the visible history but above the composer: '+JSON.stringify(placement));
    await p.waitForTimeout(320);
    assert.ok(!receipts.includes(covered.id),'a message hidden under the emoji picker stays unread');
    await emoji.tap();
    await p.waitForFunction(h=>Math.abs(MPChat.scrollRoot().clientHeight-h)<=2,initialHeight);
    await pin();await flush();
    await p.waitForFunction(()=>MPDM.state.readSent['long-test']?.id==='covered-by-picker');
    assert.ok(receipts.includes(covered.id),'moving to latest acknowledges the now visible message');
    // Optimistic rows can move into earlier timestamp order on confirmation,
    // without changing the total history height. Keep the actual visible row.
    await input.fill('Same-height confirmation');
    await p.locator('.chat-send').tap();
    await p.waitForFunction(()=>fixtureSends.length===1);
    await log.locator('[data-id^="opt-"]').waitFor({state:'attached'});
    await p.waitForFunction(()=>!document.querySelector('.chat-inputbar textarea').getAnimations().length);
    await pin();
    await log.evaluate(el=>el.scrollBy({top:-215,behavior:'instant'}));
    await flush();
    const beforeAck=await log.evaluate((el,{user,ts})=>{
      const top=el.getBoundingClientRect().top;
      const anchor=[...el.querySelectorAll('.chat-msg[data-dm="long-test"]')].find(row=>row.getBoundingClientRect().bottom>top+4);
      const before={id:anchor.dataset.id,top:anchor.getBoundingClientRect().top};
      const cid=fixtureSends[0].cid;
      fixtureSocket.onmessage({data:JSON.stringify({t:'dm_msg',threadId:'long-test',m:{id:'confirmed-before-anchor',cid,user,text:'Same-height confirmation',ts}})});
      return before;
    },{user:me.username,ts:now-39e3});
    await row('confirmed-before-anchor').waitFor({state:'attached'});
    await flush();
    const afterAck=await row(beforeAck.id).evaluate(el=>el.getBoundingClientRect().top);
    assert.ok(Math.abs(afterAck-beforeAck.top)<2,'same-height confirmation preserves the visible anchor: '+JSON.stringify({before:beforeAck.top,after:afterAck}));
    await pin();await flush();
    await input.fill('First line\nSecond line\nThird line\nFourth line\nFifth line');
    await p.waitForFunction(()=>document.querySelector('.chat-inputbar textarea').getBoundingClientRect().height>=110);
    await p.waitForTimeout(330);
    assert.ok(await p.evaluate(()=>MPChat.isNearLatest()),'multiline growth does not lose the live edge');
    await log.evaluate(el=>el.scrollBy({top:-175,behavior:'instant'}));await flush();
    const anchor=await log.evaluate(el=>{
      const top=el.getBoundingClientRect().top;
      return [...el.querySelectorAll('.chat-msg[data-id]')].find(row=>row.getBoundingClientRect().bottom>top+4)?.dataset.id;
    });
    const closeStart=await keyboardFrame(475);
    await input.blur();
    await flush();
    const topBar=p.locator('#chat>.dmx-pane>.dmx-head');
    const visibility=()=>topBar.evaluate(el=>getComputedStyle(el).visibility);
    const restingTop=await topBar.evaluate(el=>el.getBoundingClientRect().top);
    assert.equal(await visibility(),'visible','blur preserves the header at the top instead of flashing it away');
    let closing=await keyboardFrame(475);
    assert.ok(closing.retracting && closing.history && closing.doc===closeStart.doc && Math.abs(closing.bar-closeStart.bar)<=1,
      'focus release must not hand off the scroll surface while the keyboard is still visible: '+JSON.stringify({closeStart,closing}));
    const partial=await p.evaluate(async ()=>{
      fixtureKeyboard(540);
      await new Promise(done=>requestAnimationFrame(done));
      await new Promise(done=>setTimeout(done,760));
      return {history:MPChat.scrollRoot()===document.querySelector('#chat>.chat-msgs'),
        bar:document.querySelector('.chat-inputrow').getBoundingClientRect().bottom,doc:scrollY};
    });
    assert.ok(partial.history && partial.doc===closeStart.doc && Math.abs(partial.bar-534)<=3,
      'a delayed native close frame must not let the composer jump to the document: '+JSON.stringify(partial));
    const queued=await p.evaluate(async ()=>{
      const schedule=window.requestAnimationFrame;
      const queuedFrames=[];
      window.requestAnimationFrame=(fn)=>{queuedFrames.push(fn);return 2147483000+queuedFrames.length;};
      try {fixtureKeyboard(600);} finally {window.requestAnimationFrame=schedule;}
      if (!queuedFrames.length) throw new Error('expected a queued native viewport paint');
      await new Promise(done=>setTimeout(done,1310));
      const kept=MPChat.scrollRoot()===document.querySelector('#chat>.chat-msgs');
      for(const paint of queuedFrames)paint(performance.now());
      return {kept,bar:document.querySelector('.chat-inputrow').getBoundingClientRect().bottom};
    });
    assert.ok(queued.kept && Math.abs(queued.bar-594)<=3,
      'the idle fallback cannot jump the composer while a viewport paint is queued: '+JSON.stringify(queued));
    const closingHeights=[615,700,765,810];
    const closingFrames=await keyboardFrames([...closingHeights,[0,38,38],0]);
    for(const [i,closing] of closingFrames.slice(0,-2).entries()){
      const height=closingHeights[i];
      assert.ok(closing.history && closing.doc===closeStart.doc && Math.abs(closing.bar-(height-6))<=3,
        'closing chrome follows the native edge without jumping the document: '+JSON.stringify(closing));
    }
    const stalePan=closingFrames.at(-2);
    assert.ok(stalePan.history && stalePan.doc===closeStart.doc,
      'full height does not end the handoff while WebKit still reports vertical pan');
    assert.ok(stalePan.retracting && stalePan.header.visibility==='visible' && Math.abs(stalePan.header.top-restingTop)<=2,
      'a false full-height offset never drags the header through the messages: '+JSON.stringify(stalePan));
    assert.ok(!closingFrames.at(-1).retracting && closingFrames.at(-1).header.visibility==='visible',
      'the same transition finishes as the visual viewport reaches rest');
    assert.equal(await p.evaluate(()=>MPChat.scrollRoot()===document.querySelector(".chat-msgs")),true,
      'after Done the message list still owns scrolling');
    assert.equal(await input.inputValue(),'First line\nSecond line\nThird line\nFourth line\nFifth line');
    const restored=await row(anchor).evaluate(e=>e.getBoundingClientRect().top);
    assert.ok(restored<320&&restored>-140,'the visible history anchor is restored when dismissing the keyboard: '+restored);
    if(process.env.MP_KEYBOARD_SHOTS)await p.screenshot({path:process.env.MP_KEYBOARD_SHOTS+'-'+colorScheme+'-closed.png'});
    const closedCatchUp=holdSnapshot();
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await closedCatchUp.received;
    const beforeClosed=(await bounds(anchor)).top;
    messages.push(sample('recovered-without-keyboard',now-28e3));
    closedCatchUp.release();
    await row('recovered-without-keyboard').waitFor({state:'attached'});
    await flush();
    assert.ok(Math.abs((await bounds(anchor)).top-beforeClosed)<2,'resting document keeps the same visible history on reconnect');
    // A single full-height viewport sample must not tear down a live keyboard
    // session before the viewport has a chance to report the open geometry again.
    await input.focus();
    const savedDraft = await input.inputValue();
    await input.fill('draft for interrupted viewport');
    const beforePause=await keyboardFrame(475);
    assert.ok(beforePause.focused && beforePause.history);
    const {premature,afterPause}=await p.evaluate(async()=>{
      const read=()=>({bar:document.querySelector('.chat-inputrow').getBoundingClientRect().bottom,
        history:MPChat.scrollRoot()===document.querySelector('#chat>.chat-msgs'),
        focused:document.activeElement.matches('#journal .chat-inputbar textarea')});
      fixtureKeyboard(0);
      const recovered=new Promise(resolve=>setTimeout(()=>{fixtureKeyboard(475);resolve();},120));
      const premature=await new Promise(resolve=>requestAnimationFrame(()=>resolve(read())));
      await recovered;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {premature,afterPause:read()};
    });
    assert.ok(premature.focused && premature.history && Math.abs(premature.bar-beforePause.bar)<=2,
      'one abrupt full-height sample must not snap the composer or transcript: '+JSON.stringify(premature));
    assert.ok(afterPause.focused && afterPause.history && Math.abs(afterPause.bar-beforePause.bar)<=2,
      'the same session recovers after an interruption: '+JSON.stringify({beforePause,premature,afterPause}));
    assert.equal(await input.inputValue(),'draft for interrupted viewport');
    // Suspended WebKit can resume with a changed visual viewport before any
    // resize event is delivered. Reconcile it on foreground visibility.
    const resumed=await p.evaluate(async()=> {
      fixtureKeyboard(530,0,0,false);
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {bar:document.querySelector('.chat-inputrow').getBoundingClientRect().bottom,
        focused:document.activeElement.matches('#journal .chat-inputbar textarea'),
        history:MPChat.scrollRoot()===document.querySelector('#chat>.chat-msgs')};
    });
    assert.ok(resumed.focused && resumed.history && Math.abs(resumed.bar-524)<=3,
      'foreground must reconcile silent viewport changes without losing focus/history: '+JSON.stringify(resumed));
    const pannedKeyboard=await keyboardFrame([475,25,0]);
    assert.ok(pannedKeyboard.focused);
    assert.equal(await p.locator('#chat>.chat-inputrow').evaluate(el=>getComputedStyle(el).translate),'none',
      'a focused iOS textarea must not inherit a paint-only viewport translation');
    await input.fill(savedDraft);
    await input.blur();await keyboardFrame(0);
    await p.waitForFunction(()=>MPChat.scrollRoot()===document.querySelector(".chat-msgs") && !document.documentElement.classList.contains("mp-chat-keyboard-transit"));
    // Native Done can leave the textarea focused until the viewport recovers.
    // A focus watchdog must not fire during normal keyboard retraction.
    await input.focus();
    await keyboardFrame(475);
    assert.ok(await input.evaluate(el=>document.activeElement===el));
    const nativeDoneHeights=[550,680,770,810];
    const nativeStart=await keyboardFrame(nativeDoneHeights[0]);
    assert.ok(nativeStart.retractStarted && nativeStart.header.visibility==='visible',
      'native Done enters the same visible retraction transition before blur');
    const nativeDoneFrames=[nativeStart,...await keyboardFrames(nativeDoneHeights.slice(1))];
    for(const [i,frame] of nativeDoneFrames.entries()){
      const height=nativeDoneHeights[i];
      assert.ok(frame.history && (height>=770 || frame.focused) && Math.abs(frame.bar-(height-6))<=3,
        'native Done follows the edge even while WebKit still reports focus: '+JSON.stringify(nativeDoneFrames));
    }
    await keyboardFrame(0);
    await p.waitForFunction(()=>!document.activeElement.matches('#journal .chat-inputbar textarea'));
    const plus=p.locator('#chat>.chat-inputrow>.chat-plus');
    const menu=p.locator('#chat>.chat-inputrow>.chat-plus-launch.is-in');
    await input.focus();
    await keyboardFrame(475);
    const beforeTap=await p.evaluate(()=>({root:MPChat.scrollRoot().scrollTop,page:scrollY}));
    await plus.tap();
    await menu.waitFor({timeout:1800});
    assert.equal(await input.evaluate(e=>document.activeElement===e),true,'Plus keeps the composer and keyboard active');
    assert.equal(await p.evaluate(()=>mpScrollLockState()),null,'Plus does not capture native viewport or page scroll');
    await p.waitForFunction(()=>{
      const panel=document.querySelector('.chat-plus-launch.is-in');
      const r=panel?.getBoundingClientRect(), composer=document.querySelector('.chat-inputrow').getBoundingClientRect();
      return r && r.height>=panel.offsetHeight-2 && r.bottom<=composer.top+1;
    },null,{timeout:3000});
    const panelBounds=await menu.evaluate(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,composer:document.querySelector('.chat-inputrow').getBoundingClientRect().top}));
    assert.ok(panelBounds.top>=0 && panelBounds.bottom<=panelBounds.composer+1,JSON.stringify(panelBounds));
    assert.deepEqual(await p.evaluate(()=>({root:MPChat.scrollRoot().scrollTop,page:scrollY})),beforeTap);
    await plus.tap();await menu.waitFor({state:'detached'});
    assert.equal(await input.evaluate(e=>document.activeElement===e),true,'toggle closes without hiding keyboard');
    await plus.tap();await menu.waitFor();await input.press('Escape');await menu.waitFor({state:'detached'});
    assert.equal(await input.evaluate(e=>document.activeElement===e),true,'Escape preserves composer');
    await plus.tap();await menu.waitFor();
    const chooser=p.waitForEvent('filechooser');
    await menu.getByRole('menuitem',{name:'Add media'}).tap();
    assert.ok(await chooser,'media action still opens file picker');
    await menu.waitFor({state:'detached'});
    await input.blur();await keyboardFrame(0);
    await p.waitForFunction(()=>MPChat.scrollRoot()===document.querySelector(".chat-msgs") && !document.documentElement.classList.contains("mp-chat-keyboard-transit"));
    await plus.tap();await menu.waitFor();assert.ok(await p.evaluate(()=>!!mpScrollLockState()));
    await plus.tap();await menu.waitFor({state:'detached'});assert.equal(await p.evaluate(()=>mpScrollLockState()),null);
    // Re-open before the native dismissal finishes; the obsolete close must not win.
    await input.focus();
    const reopenedBefore=await keyboardFrame(475);
    await input.blur();
    await keyboardFrame(650);
    await input.focus();
    const reopened=await keyboardFrame(475);
    await p.waitForTimeout(1320);
    assert.equal(await visibility(),'visible','rapid reopen restores the top bar');
    assert.ok(reopened.history && reopened.doc===reopenedBefore.doc && Math.abs(reopened.bar-469)<=3);
    assert.ok(await input.evaluate(el=>document.activeElement===el),'rapid reopen cancels the older close');
    assert.ok(await log.evaluate(el=>el===MPChat.scrollRoot()));
    // The native layout can get shorter without closing (e.g. keyboard switch).
    await keyboardFrame(550);
    await p.waitForFunction(()=>getComputedStyle(document.querySelector('#chat>.dmx-pane>.dmx-head')).visibility==='visible');
    assert.equal(await input.evaluate(el=>document.activeElement===el),true);
    await keyboardFrame(475);
    assert.equal(await input.inputValue(),'First line\nSecond line\nThird line\nFourth line\nFifth line');
    await input.blur();await keyboardFrame(0);
    await p.evaluate(()=>MPDM.open('room'));
    await row('globe-18').waitFor();
    await p.locator('.dmx-history-skeleton').waitFor({state:'detached'});
    await pin();await flush();
    for(const keyboardOpen of [false,true]){
      if(keyboardOpen){
        await input.focus();await keyboardFrame(475);
      }
      await p.evaluate(()=>{const root=MPChat.scrollRoot(); (root===document.scrollingElement?window:root).scrollBy({top:-375,behavior:'instant'});});
      await flush();
      assert.ok(await p.evaluate(()=>!MPChat.isNearLatest()),'opening geometry must not undo the immediate scroll away from Globe latest');
      const globeReading=(await bounds('globe-12')).top;
      const g=sample(keyboardOpen?'globe-unread-typing':'globe-unread-scroll');
      await send({t:'msg',m:g});
      await row(g.id).waitFor({state:'attached'});
      await flush();
      assert.ok(Math.abs((await bounds('globe-12')).top-globeReading)<2,'Globe arrival respects an intentional scrollback: '+JSON.stringify({keyboardOpen,before:globeReading,after:await bounds('globe-12'),state:await p.evaluate(()=>({inner:MPChat.scrollRoot().scrollTop,latest:MPChat.isNearLatest()}))}));
      const pending=()=>p.evaluate(id=>JSON.parse(localStorage.getItem('mp-globe-unread-v1:#1')||'{}').pending?.some(row=>row[0]===id),g.id);
      assert.equal(await pending(),true,'an offscreen Globe arrival should not clear unread just because the room is open');
      assert.equal(await p.evaluate(id=>publicSeen.includes(id),g.id),false,'an offscreen Globe arrival is not acknowledged');
      await pin();await p.waitForFunction(id=>publicSeen.includes(id),g.id);
      assert.equal(await pending(),false,'arriving at the live edge clears the Globe unread state');
    }
    // The settled conversation test above leaves Globe's keyboard open. A
    // committed Back must start dismissing it with the outgoing animation,
    // not at inbox handoff (which makes the keyboard visibly linger).
    const backState=await p.evaluate(()=>{
      const field=document.querySelector('.chat-inputrow textarea');
      const state={before:document.activeElement===field};
      state.started=MPDM.finishSwipeBack();
      state.after=document.activeElement===field;
      state.isReturning=MPDM.isReturning();
      return state;
    });
    assert.deepEqual(backState,{before:true,started:true,after:false,isReturning:true},
      'committed Back dismisses typing focus at the start of the transition');
    await keyboardFrame(0);
    await p.locator('.dmx-inbox:not([inert])').waitFor();
    await p.locator('[data-open="long-test"]').tap();
    await row('dm-21').waitFor({state:'attached'});
    await p.locator('.dmx-history-skeleton').waitFor({state:'detached'});
    assert.ok(await p.evaluate(()=>MPChat.isNearLatest()),'reopening after a keyboard Back sits at the live edge');
    assert.equal(await input.evaluate(el=>document.activeElement===el),false,'reopening is not a keyboard request');
    assert.equal(await input.inputValue(),'First line\nSecond line\nThird line\nFourth line\nFifth line');
    console.log(engine,colorScheme,'progressive keyboard open/close, history isolation, arrivals, draft and keyboard Back verified');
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
