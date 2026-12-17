// Draft isolation and quote restoration through the real chat UI; synthetic accounts only.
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
  for (const [theme,enabled,socket] of [['light',true,false],['dark',true,true]]){
   const c=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
   const sends=[],errors=[];
   await c.addInitScript(({theme,socket})=>{
    localStorage.setItem('chat_token','test');localStorage.setItem('mp_theme',theme);
    sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');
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
    if(dm)return json({ok:true,thread:dm,messages:messages[dm.id]});
    if(u.pathname==='/api/online')return json({ok:true,users:[me,{...other,status:'online'}]});
    if(u.pathname==='/api/dms')return json({ok:true,threads});
    if(u.pathname==='/api/messages')return json({ok:true,messages:[globe],caps:{private:1,dm:1,chatReply:enabled?1:0}});
    if(u.pathname.startsWith('/api/user/'))return json({ok:true,user:other});
    return json({ok:true,user:me,ticket:'fixture',messages:[],threads:[],posts:[],users:[]});
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   try {
    await p.goto(host+'/#journal');
    const tray=p.locator('.chat-reply-tray'),field=p.locator('.chat-inputbar textarea');
    const row=id=>p.locator('.chat-msg[data-id="'+id+'"]');
    const open=async(kind,id)=>{
     const tile=kind==='globe'?p.locator('.dmx-globe-row'):p.locator('[data-open="'+kind+'"]');
     await tile.waitFor(); await tile.evaluate(b=>b.click());
     await row(id).waitFor();
     await field.waitFor();
    };
    const back=async()=>{
     const button=p.getByRole('button',{name:'Back to Chats'});
     await button.waitFor();await button.evaluate(b=>b.click());
     await p.waitForFunction(()=>MPDM.state.mode==='dms' && !MPDM.target() &&
       !!document.querySelector('.dmx-inbox:not([inert]) .dmx-globe-row'));
    };
    const quote=async id=>{
     await row(id).evaluate(el=>document.dispatchEvent(new CustomEvent('mp-chat-compose-reply',{detail:{id:el.dataset.id}})));
     await tray.waitFor();
     assert.equal(await tray.locator('small').textContent(),'Original '+id);
    };
    await open('solo-room','solo-origin');
    await quote('solo-origin');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(()=>{
      window.draftResizeMotions=[];
      const native=Element.prototype.animate;
      Element.prototype.animate=function(frames,options){
        if(this.matches('#chat textarea')&&frames.some?.(f=>f.height)) draftResizeMotions.push(frames);
        return native.call(this,frames,options);
      };
    });
    const draft='Remember what I was replying to\nA second line\nA third line';
    await field.fill(draft);
    assert.ok(await p.evaluate(()=>draftResizeMotions.length),'typing still animates draft growth');
    await p.evaluate(()=>{draftResizeMotions.length=0;});
    await back();
    await open('group-room','group-origin');
    assert.equal(await field.inputValue(),'','solo text never travels to group');
    assert.equal(await tray.isVisible(),false,'solo quote never travels to group');
    await quote('group-origin'); // Keep a quote-only draft.
    await back();
    await open('globe','globe-origin');
    assert.equal(await field.inputValue(),'','solo text never travels to Globe');
    assert.equal(await tray.isVisible(),false,'group quote never travels to Globe');
    await field.fill('Globe draft');
    await p.evaluate(()=>{draftResizeMotions.length=0;});
    await back();
    await open('solo-room','solo-origin');
    assert.equal(await field.inputValue(),draft);
    assert.equal(await p.evaluate(()=>draftResizeMotions.length),0,'the composer does not start a second resize while navigating between chats');
    assert.equal(await tray.isVisible(),true,'returning preserves the intended reply instead of silently sending a standalone message');
    assert.equal(await tray.locator('small').textContent(),'Original solo-origin');
    await p.getByRole('button',{name:'Send',exact:true}).click();
    await p.waitForFunction(()=>document.querySelector('.chat-msg[data-id="sent-1"]'));
    assert.equal(sends[0].path,'/api/dms/solo-room/messages');
    assert.equal(sends[0].body.replyTo,'solo-origin');
    await back();
    await open('group-room','group-origin');
    assert.equal(await field.inputValue(),'','quote-only draft retains no text');
    assert.equal(await tray.isVisible(),true,'quote-only drafts restore too');
    assert.equal(await tray.locator('small').textContent(),'Original group-origin');
    await back();
    await p.evaluate(()=>document.dispatchEvent(new CustomEvent('mp-chat-reply-removed',{detail:'group-origin'})));
    await open('group-room','group-origin');
    assert.equal(await tray.isVisible(),false,'removed parent is not restored from an inactive draft');
    await back();
    await open('globe','globe-origin');
    assert.equal(await field.inputValue(),'Globe draft');
    assert.equal(await tray.isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log(theme+': quote and text stay in their conversation, including outgoing reply wire and removed parent');
   }finally{await c.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
