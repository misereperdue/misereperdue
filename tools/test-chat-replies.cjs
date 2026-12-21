// Exercise quoted replies with synthetic messages, through the real chat shell.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const root=path.resolve(__dirname,'..'),host='https://misereperdue.com';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const me={username:'fixture',numId:1,member:true,hasRecovery:true,hasPassword:true}, other={username:'riley',numId:2};
const threads=[{id:'solo-room',kind:'dm',members:[me,other]},{id:'group-room',kind:'group',title:'Friends',members:[me,other,{username:'lee',numId:3}]}];
const now=Date.now();
const item=(id,threadId)=>({id,user:'riley',text:'Original '+id,ts:now-4000,threadId});
const globe=item('globe-origin'), messages={ 'solo-room':[item('solo-origin','solo-room')], 'group-room':[item('group-origin','group-room')] };
for(const thread of threads){
 const list=messages[thread.id];
 for(let i=0;i<28;i++)list.push({...item(thread.id+'-history-'+i,thread.id),text:'Earlier message in the conversation '+i,ts:now-(32-i)*60000});
 list.sort((a,b)=>b.ts-a.ts);
}
(async()=>{
 const browser=await (process.env.MP_ENGINE==='webkit'?webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}));
 try{
  for (const [theme,enabled,socket] of [['light',true,false],['dark',true,true],['dark',false,false]]){
   const c=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
   const sends=[],errors=[],voiceRequests=[],mutedThreads=Object.create(null);
   await c.addInitScript(({theme,socket})=>{
    localStorage.setItem('chat_token','test');localStorage.setItem('mp_theme',theme);
    sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');
    Object.defineProperty(navigator,'standalone',{get:()=>true});
    const real=window.visualViewport, ev=new EventTarget();
    let shrink=0;
    Object.defineProperty(window,'visualViewport',{get:()=>({get height(){return shrink||real.height},get width(){return real.width},offsetTop:0,offsetLeft:0,scale:1,addEventListener:(...a)=>ev.addEventListener(...a),removeEventListener:(...a)=>ev.removeEventListener(...a)})});
    window.fixtureKeyboard=(height)=>{shrink=height;ev.dispatchEvent(new Event('resize'));};
    // Force HTTP recovery path; it must preserve the parent ID and never fall back to Globe for DMs.
    class TestSocket { readyState=3;close(){}addEventListener(){} };
    if(!socket){window.WebSocket=TestSocket;TestSocket.OPEN=1;}
   },{theme,socket});
   if(socket) await c.routeWebSocket(/api\.misereperdue\.com/,ws=>{
    setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:me,messages:[globe],online:1,caps:{private:1,dm:1,chatReply:1}})),40);
    ws.onMessage(raw=>{
     const packet=JSON.parse(raw);if(packet.t!=='send')return;
     const {dm:threadId,text,replyTo,cid}=packet;
     sends.push({path:threadId?'/api/dms/'+threadId+'/messages':'/api/send',body:{replyTo},socket:true});
     const m={id:'sent-'+sends.length,threadId,user:me.username,ts:now+sends.length,text,replyTo,cid};
     ws.send(JSON.stringify(threadId?{t:'dm_msg',threadId,m}:{t:'msg',m}));
    });
   });
   await c.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(/chat-voice\.js|\/api\/transcribe/.test(u.pathname))voiceRequests.push(u.pathname);
    if(u.origin===host){
     const f=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
     if(fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});
     return route.fulfill({status:404,body:''});
    }
    if(u.hostname!=='api.misereperdue.com')return route.abort();
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    const json=x=>route.fulfill({json:x,headers});
    const dm=threads.find(t=>u.pathname==='/api/dms/'+t.id+'/messages');
    if(route.request().method()==='POST' && (u.pathname==='/api/send'||dm)){
     const body=route.request().postDataJSON();sends.push({path:u.pathname,body});
     return json({ok:true,message:{id:'sent-'+sends.length,user:me.username,ts:now+sends.length,threadId:dm?.id,...body}});
    }
    const notify=threads.find(t=>u.pathname==='/api/dms/'+t.id+'/notifications');
    if(notify){if(route.request().method()==='POST')mutedThreads[notify.id]=!!route.request().postDataJSON().muted;return json({ok:true,notificationsMuted:!!mutedThreads[notify.id]});}
    if(dm)return json({ok:true,thread:{...dm,notificationsMuted:!!mutedThreads[dm.id]},messages:messages[dm.id]});
    if(u.pathname==='/api/online')return json({ok:true,users:[me,{...other,status:'online'}]});
    if(u.pathname==='/api/dms')return json({ok:true,threads:threads.map(t=>({...t,notificationsMuted:!!mutedThreads[t.id]}))});
    if(u.pathname==='/api/messages')return json({ok:true,messages:[globe],caps:{private:1,dm:1,chatReply:enabled?1:0}});
    if(u.pathname.startsWith('/api/user/'))return json({ok:true,user:other});
    return json({ok:true,user:me,ticket:'fixture',messages:[],threads:[],posts:[],users:[]});
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   const assertBackBubble=async back=>{
    const style=await back.evaluate(b=>{
     const ring=getComputedStyle(b,'::before');
     return [ring.content,ring.width,ring.height,ring.borderTopLeftRadius,Math.round(b.getBoundingClientRect().height)];
    });
    assert.deepEqual(style,['""','30px','30px','50%',44],'Back has a visible circle without shrinking the hit area');
   };
   await p.goto(host+'/#journal');
   const inbox=p.locator('.dmx-globe-row');
   await inbox.waitFor();await inbox.evaluate(b=>b.click());
   const globeBack=p.locator('.dmx-room-back');await globeBack.waitFor();await assertBackBubble(globeBack);
   if(enabled&&process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-globe-back.png')});
   const tray=p.locator('.chat-reply-tray'),text=p.locator('.chat-inputbar textarea');
   if(socket) await p.waitForTimeout(240);
   const menu=p.getByRole('group',{name:'Message actions'}), reply=menu.getByRole('button',{name:'Reply',exact:true});
   const row=id=>p.locator('.chat-msg[data-id="'+id+'"]');
   const open=async id=>{await row(id).waitFor();await p.waitForTimeout(250);await row(id).press('Shift+F10');if(enabled)await menu.waitFor();};
   await open(globe.id);
   if(!enabled){
    assert.equal(await reply.count(),0,'old Worker does not expose Reply');
    await c.close();
    continue;
   }
   await reply.tap();await tray.waitFor();
   assert.equal(await text.evaluate(el=>document.activeElement===el),true,'Reply focuses the actual message field on the same tap');
   assert.equal(await tray.locator('small').textContent(),'Original globe-origin');
   await tray.getByRole('button',{name:'Cancel reply'}).click();
   await tray.waitFor({state:'hidden'});
   await open(globe.id);await reply.click();
   await text.fill('Globe quote');
   await p.getByRole('button',{name:'Send',exact:true}).click();
   const quote=row('sent-1').locator('.chat-reply-quote');
   await quote.getByText('Original globe-origin',{exact:true}).waitFor();
   assert.equal(await quote.evaluate(el=>el.nextElementSibling?.matches('.chat-bubble')),true,'Thread Tag is above, not nested in, the outgoing bubble');
   assert.equal(sends[0].body.replyTo,globe.id);
   assert.equal(sends[0].path,'/api/send');
   await text.blur();
   await text.blur();
   await quote.click();
   assert.equal(await row(globe.id).evaluate(e=>document.activeElement===e),true);
   await tray.waitFor({state:'hidden'});
   await p.getByRole('button',{name:'Back to Chats'}).evaluate(b=>b.click());
   for(const [i,t] of threads.entries()){
    await p.locator('[data-open="'+t.id+'"]').evaluate(b=>b.click());
    const parent=messages[t.id][0];
    const header=p.locator('.dmx-pane>.dmx-head');
    await header.locator('.dmx-notify:not(:disabled)').waitFor();
    await assertBackBubble(header.getByRole('button',{name:'Back to Chats'}));
    assert.equal(await header.getByRole('button',{name:/voice call/i}).count(),0);
    if(t.kind==='dm'){
      await header.getByText('#2',{exact:true}).waitFor();
      const solo=header.locator('.dmx-solo-meta');
      const status=solo.getByRole('img',{name:'Online',exact:true});await status.waitFor();
      assert.equal(await solo.getByText('Online',{exact:true}).count(),0,'status is an icon only');
      const id=solo.locator('.dmx-solo-id');
      assert.equal(await id.textContent(),'#2');
      assert.equal(await status.evaluate((e)=>e.matches('.mp-cd-box')&&e.previousElementSibling?.matches('.dmx-solo-id.mp-cd-box')),true,'ID and presence use separate Shop-style boxes');
      const r=await solo.locator('b,.dmx-solo-chip').evaluateAll(e=>e.map(x=>{const r=x.getBoundingClientRect();return r.top+r.height/2}));
      assert.ok(Math.max(...r)-Math.min(...r)<3,'name, ID and status share one line');
      const bell=header.locator('.dmx-notify');
      await bell.evaluate(e=>e.click());await p.waitForFunction(()=>{const b=document.querySelector('.dmx-pane .dmx-notify');return b?.getAttribute('aria-pressed')==='true'&&!b.hasAttribute('aria-busy');});
      assert.equal(mutedThreads[t.id],true);assert.equal(!!mutedThreads['group-room'],false);
      const toast=p.locator('.mp-toast.is-chat-anchored');
      await toast.waitFor();
      const composer=p.locator('#chat > .chat-inputrow');
      await composer.evaluate(el=>{el.style.bottom="180px";window.dispatchEvent(new Event("resize"));});
      await p.waitForFunction(()=>{
        const t=document.querySelector('.mp-toast.is-in');
        const row=document.querySelector('#chat > .chat-inputrow');
        return t && row && Math.abs(row.getBoundingClientRect().top-t.getBoundingClientRect().bottom-10)<2;
      });
      assert.equal(await p.locator('#mp-dock').isVisible(),false,'regular nav stays hidden');
      if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-raised-popup.png')});
      await composer.evaluate(el=>{el.style.bottom='';});
      if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-solo-dm.png')});
    }else{
      const counts=header.locator('.dmx-group-counts');
      await counts.locator('span').nth(1).waitFor({state:'attached'});
      assert.match(await counts.getAttribute('aria-label'),/^3 members, 1 online$/);
      await p.emulateMedia({reducedMotion:'no-preference'});
      assert.equal(await counts.locator('.dmx-count-members svg[data-glass=people] use[href="#mp-ui-people"]').count(),1);
      assert.equal(await counts.locator('.dmx-count-online .dmx-presence-dot.is-live').count(),1);
      assert.deepEqual(await counts.locator(':scope > span').allTextContents(),['3','1']);
      const phase=ms=>counts.locator(':scope > span').evaluateAll((nodes,time)=>nodes.map(n=>{
       const a=n.getAnimations()[0];a.pause();a.currentTime=time;return getComputedStyle(n).opacity;
      }),ms);
      assert.deepEqual(await phase(200),['1','0'],'member phase shows first');
      if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-group-members.png')});
      assert.deepEqual(await phase(3100),['0','1'],'member count turns into online count');
      if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'-group-online.png')});
      await p.emulateMedia({reducedMotion:'reduce'});
    }
    await open(parent.id);await reply.tap();await tray.waitFor();
    assert.equal(await text.evaluate(el=>document.activeElement===el),true,'DM Reply focuses the message field immediately');
    await p.waitForFunction(()=>!document.querySelector('.chat-inputbar textarea').hasAttribute('data-reply-focus-parked'));
    assert.equal(await p.evaluate(()=>MPDM.target()),t.id,'Reply leaves the current conversation open');
    await p.waitForFunction(()=>{
     const tray=document.querySelector('.chat-reply-tray');
     const rows=Array.from(document.querySelectorAll('.chat-msg[data-dm] .chat-bubble'));
     const latest=rows.filter(node=>node.getClientRects().length).at(-1);
     return latest?.getBoundingClientRect().bottom <= tray.getBoundingClientRect().top;
    });
    await text.fill(t.kind==='dm'?'Solo quote':'Group quote');
    await p.getByRole('button',{name:'Send',exact:true}).click();
    await row('sent-'+(2+i)).locator('.chat-reply-quote').waitFor();
    assert.equal(sends[1+i].path,'/api/dms/'+t.id+'/messages');
    assert.equal(sends[1+i].body.replyTo,parent.id);
    const sentQuote=row('sent-'+(2+i)).locator('.chat-reply-quote');
    for(const inner of [false,true]){
      if(inner){await text.focus();await p.evaluate(()=>fixtureKeyboard(480));await p.waitForFunction(()=>MPChat.scrollRoot().matches('.chat-msgs[data-chat-inner-scroll]'));}
      else await p.waitForFunction(()=>MPChat.scrollRoot().matches(".chat-msgs") && !document.documentElement.classList.contains("mp-chat-keyboard-transit"));
      const jump=await sentQuote.evaluate((node,id)=>{
        const root=MPChat.scrollRoot();
        const target=document.querySelector('.chat-msg[data-id="'+id+'"]');
        root.scrollTop=0;
        const initial=root.scrollTop;
        const windowY=window.scrollY;
        const press=new MouseEvent('mousedown',{button:0,bubbles:true,cancelable:true});
        node.dispatchEvent(press);
        node.click();
        const rect=target.getBoundingClientRect();
        const inner=root!==document.scrollingElement;
        const viewport=inner ? root.getBoundingClientRect():null;
        const top=inner?viewport.top:document.querySelector('.dmx-pane > .dmx-head').getBoundingClientRect().bottom;
        const bottom=inner?viewport.bottom:document.querySelector('.chat-inputrow').getBoundingClientRect().top;
        return {initial,actual:root.scrollTop,windowY,endY:window.scrollY,visible:rect.top>=top-2&&rect.bottom<=bottom+2,pressPrevented:press.defaultPrevented,typing:document.activeElement.matches(".chat-inputbar textarea")};
      },parent.id);
      assert.ok(jump.actual>jump.initial+30&&jump.visible,JSON.stringify(jump));
      if(inner){assert.ok(jump.pressPrevented&&jump.typing);assert.equal(jump.windowY,jump.endY);await text.blur();await p.evaluate(()=>fixtureKeyboard(0));await p.waitForFunction(()=>MPChat.scrollRoot().matches(".chat-msgs") && !document.documentElement.classList.contains("mp-chat-keyboard-transit"));}
    }
    if(process.env.MP_REPLY_SHOT && t.kind==='group' && theme==='light')await p.screenshot({path:process.env.MP_REPLY_SHOT});
    const history=await p.evaluate(id=>{
      const root=MPChat.scrollRoot();
      root.scrollTo({top:Math.max(0,root.scrollHeight-root.clientHeight-180),behavior:'instant'});
      const top=root.scrollTop;
      document.dispatchEvent(new CustomEvent('mp-chat-compose-reply',{detail:id}));
      return Math.abs(top-root.scrollTop);
    },parent.id);
    await tray.waitFor();
    assert.ok(history<=2,'reading older messages is not interrupted');
    await tray.getByRole('button',{name:'Cancel reply'}).click();await tray.waitFor({state:'hidden'});
    // Read both edges in the same user action so pending fixture warm-up frames
    // cannot move the viewport between the near-latest setup and the click.
    const {near,after}=await p.evaluate(id=>{
      const root=MPChat.scrollRoot();
      const distance=()=>root.scrollHeight-root.clientHeight-root.scrollTop;
      root.scrollTo({top:root.scrollHeight-root.clientHeight-42,behavior:'instant'});
      const near=distance();
      document.dispatchEvent(new CustomEvent('mp-chat-compose-reply',{detail:id}));
      return {near,after:distance()};
    },parent.id);
    assert.ok(near>=26&&near<=55,'fixture is slightly off the live edge: '+near);
    await tray.waitFor();
    assert.ok(after<=2,'the reply must make room above the keyboard even if the chat was slightly off the live edge: '+after);
    await p.locator('.dmx-head [data-act="back"]').first().evaluate(b=>b.click());
    await tray.waitFor({state:'hidden'});
   }
   assert.equal(sends.length,3);
   assert.equal(sends.every(m=>!!m.socket===socket),true,'tested the requested transport');
   assert.deepEqual(errors,[]);
   assert.deepEqual(voiceRequests,[],'transcription script and endpoint are never requested');
   await c.close();
  }
  console.log('Quoted replies: Globe, solo DM, group DM, jump, cancel, lane switch, protocol gate');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
