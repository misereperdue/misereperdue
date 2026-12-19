// Exercise the shared inbox, header, composer and real rendered bubbles with fake accounts.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const root=path.join(__dirname,'..'),engine=process.env.MP_ENGINE||'webkit';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml'};
const me={username:'fixture_me',numId:17},other={username:'fixture_friend',numId:18};
const thread={id:'grim-fixture-real-dm',kind:'dm',members:[me,other],notificationsMuted:false,lastTs:Date.now()};
async function run(browser,url,colorScheme){
 const c=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme,serviceWorkers:'block'});
 const requests=[],sends=[],persisted=[]; let reply, generation, rejectClear=true;
 const mockReply=new Promise(resolve=>reply=resolve);
 try{
  await c.route(/^https:/,async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.hostname!=='api.misereperdue.com')return route.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,DELETE,OPTIONS','access-control-allow-headers':'*'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   requests.push([req.method(),u.pathname]);
   const ok=data=>route.fulfill({status:200,headers,json:data});
   if(/^\/api\/grim\/dm\/history\/[^/]+\/message$/.test(u.pathname)){
    assert.equal(req.method(),'DELETE');
    assert.equal(req.headers().authorization,'Bearer not-a-real-token');
    const id=u.pathname.split('/').at(-2), turn=persisted.find(x=>x.id===id);
    assert.ok(turn);
    turn.sentDeleted=true;turn.message='';
    generation='9a43a983-76ac-4ebc-9b0b-c7295683223d';
    return ok({deleted:true,id,generation});
   }
   if(u.pathname==='/api/grim/dm/history'){
    assert.equal(req.headers().authorization,'Bearer not-a-real-token','history uses the active account');
    if(req.method()==='DELETE'){
     if(rejectClear){rejectClear=false;return route.fulfill({status:503,headers,json:{error:'Unavailable'}});}
     persisted.length=0;generation='186dfe89-001c-4b11-a1fd-daf20d406e6f';
     return ok({cleared:true,generation});
    }
    return ok({turns:persisted,generation});
   }
   if(u.pathname==='/api/grim/dm'){
    if(req.method()==='GET')return ok({available:true,memory:true,webSearch:true,automaticSearch:true,clearHistory:true,replyQuotes:true,deleteMessage:true});
    sends.push(req.postDataJSON());
    await mockReply;
    const message=req.postDataJSON().message;
    const search=message.startsWith('/search ');
    const replyTo=req.postDataJSON().replyTo;
    const turn={id:'11111111-1111-4111-8111-'+String(sends.length).padStart(12,'0'),ts:Date.now(),message,
      reply:replyTo?'Quoted response.':search?'The exhibit is open. [1]':sends.length===1?'A private test reply.':'That emoji came through.',...(replyTo?{replyTo}:{})};
    if(search)turn.sources=[{number:1,title:'Public exhibit page',url:'https://public.example/exhibit'}, {number:2,title:'Unsafe result',url:'javascript:alert(1)'}];
    persisted.push(turn);
    return ok({reply:turn.reply,id:turn.id,ts:turn.ts,sources:turn.sources,replyTo:turn.replyTo});
   }
   if(u.pathname==='/api/dms')return ok({ok:true,threads:[thread]});
   if(u.pathname==='/api/dms/'+thread.id+'/messages')return ok({ok:true,thread,messages:[{id:'fixture-peer-message',user:other.username,text:'An ordinary DM reply.',ts:thread.lastTs}]});
   if(u.pathname==='/api/messages')return ok({ok:true,messages:[],caps:{chatReply:1,dm:1}});
   return ok({ok:true,user:me,threads:[],users:[],posts:[],messages:[],ticket:'fixture'});
  });
  const p=await c.newPage();p.setDefaultTimeout(12000);
  await p.addInitScript(theme=>{
   localStorage.setItem('chat_token','not-a-real-token');
   localStorage.setItem('mp-inbox-actions-v1:id:17',JSON.stringify({pins:['grim-fixture-real-dm']}));localStorage.setItem('mp_theme',theme);
   sessionStorage.setItem('mp-splash-shown','1');
   window.socketPackets=[];
   class Socket{constructor(){this.readyState=1}send(raw){socketPackets.push(JSON.parse(raw))}close(){}addEventListener(){}}
   Socket.OPEN=1;window.WebSocket=Socket;
  },colorScheme);
  await p.goto(url+'/#chat',{waitUntil:'domcontentloaded'});
  const pinned=p.getByRole('button',{name:'grim, AI chat',exact:true});
  await pinned.waitFor();
  assert.equal(await pinned.locator(".dmx-pinned-title").textContent(),"grim");
  const themeInk=colorScheme==='dark'?'rgb(169, 215, 245)':'rgb(10, 18, 48)';
  assert.equal(await pinned.locator('.grim-dm-stamp').evaluate(el=>getComputedStyle(el).color),themeInk,'inbox Grim matches the DM theme');
  const pinContact=p.locator('.dmx-pinned-grid [data-open="'+thread.id+'"] .dmx-pinned-avatar');
  await pinContact.waitFor();
  const [pinGrim,otherPin]=await Promise.all([pinned.locator('.grim-dm-stamp svg').boundingBox(),pinContact.boundingBox()]);
  assert.ok(Math.abs(pinGrim.y+pinGrim.height/2-otherPin.y-otherPin.height/2)<1,'Grim and contact pins share the same visual centerline');

  await pinned.tap();
  const head=p.locator('#chat.dmx-grim .dmx-head.dmx-solo-head');
  const text=p.locator('#chat.dmx-grim .chat-inputbar textarea');
  assert.equal(await text.getAttribute("placeholder"),"Message grim","grim is lowercase in the message bar");
  await head.getByText('grim',{exact:true}).waitFor();
  assert.equal(await p.locator('dialog.grim-dm-dialog').count(),0,'Grim uses the regular DM view');
  assert.equal(await p.evaluate(()=>MPDM.target()),null,'AI thread is never a real message target');
  const note=p.locator('.grim-dm-notice'); await note.waitFor();
  assert.equal(await note.textContent(),'Grim is in beta\nand may make mistakes');
  await p.setViewportSize({width:320,height:740});
  const noticeLines=await note.locator('.chat-text').evaluate(el=>{
   const range=document.createRange();
   range.selectNodeContents(el);
   return new Set([...range.getClientRects()].filter(rect=>rect.width>0).map(rect=>rect.top)).size;
  });
  assert.equal(noticeLines,2,'beta notice fits in two visible lines at 320px');
  await p.setViewportSize({width:390,height:844});
  if(process.env.MP_TEST_ARTIFACTS)await note.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,'grim-beta-'+colorScheme+'.png')});
  const composerMetrics=()=>p.locator('#chat .chat-inputrow').evaluate(el=>{
    const bounds=selector=>{const b=el.querySelector(selector).getBoundingClientRect();return {left:b.left,width:b.width};};
    return [bounds('.chat-plus'),bounds('.chat-inputbar'),bounds('textarea'),bounds('.chat-send')];
  });
  const plus=p.locator('#chat .chat-inputrow .chat-plus');
  await plus.waitFor();
  const grimMetrics=await composerMetrics();
  await plus.tap();
  const menu=p.locator('#chat .chat-plus-launch.is-in');
  await menu.waitFor();
  for(const title of ['Add media','GIFs'])assert.ok(await menu.getByRole('menuitem',{name:title,exact:true}).isDisabled());
  const music=menu.getByRole('menuitem',{name:'Music',exact:true});
  assert.ok(await music.isEnabled());
  assert.ok(await menu.getByRole('menuitem',{name:'misery fm',exact:true}).isEnabled());
  await music.tap();
  const musicPicker=p.getByRole('dialog',{name:'Share music'});
  await musicPicker.waitFor();
  await musicPicker.getByRole('button',{name:'Close',exact:true}).tap();
  await musicPicker.waitFor({state:'hidden'});
  if(!await menu.isVisible()){await plus.tap();await menu.waitFor();}
  const menuEmoji=menu.getByRole('menuitem',{name:'Emoji',exact:true});
  assert.ok(await menuEmoji.isEnabled());
  await menuEmoji.tap();
  await p.locator('#mp-emoji-pocket').waitFor();
  await p.evaluate(()=>MPChatEmoji.close());
  await menu.waitFor({state:'detached'});
  const avatar=head.locator('.grim-dm-header-avatar svg');
  assert.equal((await avatar.boundingBox()).width,26,'Grim header stamp fills the normal avatar slot');
  assert.equal(await avatar.evaluate(el=>getComputedStyle(el).color),themeInk);
  assert.equal(await avatar.getAttribute('viewBox'),'0 0 128 128','the DM header artwork stays unchanged');
  const grimHeaderSize=await avatar.boundingBox();

  await text.fill('A private question.');
  await p.locator('#chat.dmx-grim .chat-send').tap();
  const dots=p.getByRole('status',{name:'grim is typing'});
  await dots.waitFor();
  const face=head.locator('[data-ap-thinking-face]');
  await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.dmx-grim .grim-dm-header-avatar [data-ap-thinking-face]')).opacity)>.9);
  assert.equal(await face.locator('[data-ap-gaze]').evaluate(el=>getComputedStyle(el).animationName),'mpAPConsider');
  assert.equal(await dots.locator('[data-ap-thinking-face]').evaluate(el=>getComputedStyle(el).opacity),'1','typing avatar shares the Shop thinking expression');
  assert.equal(await p.locator('.grim-dm-row.mine .chat-bubble').textContent(),'A private question.');
  reply();
  const answer=p.getByText('A private test reply.',{exact:true});await answer.waitFor();
  const receivedAvatar=p.locator('.grim-dm-message-avatar svg');
  assert.equal(await p.locator('.grim-dm-row:not(.mine) .chat-msg-head strong').textContent(),'grim');
  const ownAvatar=p.locator('.grim-dm-row.mine .chat-avatar-wrap');
  const [sentSize,receivedSize]=await Promise.all([ownAvatar.boundingBox(),receivedAvatar.boundingBox()]);
  assert.equal(sentSize.width,32,'the outgoing avatar keeps its regular size');
  assert.equal(receivedSize.width,28,'Grim’s visible DM message avatar is 28 px');
  assert.equal(receivedSize.height,28,'Grim stays square and undistorted');
  assert.equal(await receivedAvatar.getAttribute('viewBox'),'4 4 120 120','transparent margins are not part of the visible icon size');
  await dots.waitFor({state:'detached'});
  await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.dmx-grim .grim-dm-header-avatar [data-ap-thinking-face]')).opacity)<.1);
  assert.deepEqual(sends,[{message:'A private question.',context:true,automaticSearch:true}],'client opts into bounded server-side memory without sending history');
  assert.equal(requests.filter(([m,u])=>m==='POST'&&(/\/api\/send|\/api\/dms\//).test(u)).length,0);
  assert.ok(!(await p.evaluate(()=>socketPackets.some(packet=>packet.t==='send'))),'no public socket send');
  await head.getByRole('button',{name:'Back to Chats'}).tap();
  await pinned.waitFor();
  await p.locator('[data-open="'+thread.id+'"]').tap();
  await p.waitForFunction(id=>window.MPDM.target()===id,thread.id);
  assert.equal(await p.locator('.grim-dm-row').count(),0,'Grim DOM leaves with its lane');
  const regularMessage=p.locator('#chat .chat-msg[data-dm="'+thread.id+'"] .chat-avatar-img');
  await regularMessage.waitFor();
  const realHeader=p.locator('#chat .dmx-solo-head .dmx-head-avatar .dmx-av');
  await realHeader.waitFor();
  const [regularSize,regularHeaderSize]=await Promise.all([regularMessage.boundingBox(),realHeader.boundingBox()]);
  for(const axis of ['width','height']){
   assert.equal(regularSize[axis],34,'regular incoming DM avatars are unchanged');
   assert.ok(Math.abs(regularHeaderSize[axis]-grimHeaderSize[axis])<.5,'Grim keeps the same DM info pill size '+axis);
  }
  const dmMetrics=await composerMetrics();
  for(let i=0;i<grimMetrics.length;i++)for(const metric of ['left','width'])assert.ok(Math.abs(grimMetrics[i][metric]-dmMetrics[i][metric])<1,'Grim and regular DM composer align');
  await plus.tap();
  assert.ok(await menu.getByRole('menuitem',{name:'Add media',exact:true}).isEnabled(),'normal attachments remain available in DMs');
  await p.keyboard.press('Escape');
  await menu.waitFor({state:'detached'});

  assert.equal(await p.locator('.chat-inputbar textarea').inputValue(),'','Grim draft stays out of regular DMs');
  await p.getByRole('button',{name:'Back to Chats'}).tap();await pinned.tap();
  await answer.waitFor();
  await p.reload({waitUntil:'domcontentloaded'});
  await pinned.waitFor();
  await pinned.tap();
  await answer.waitFor();
  assert.equal(await answer.count(),1,'server-loaded DM appears once after reload');
  assert.equal(await p.getByText('A private question.',{exact:true}).count(),1);
  assert.equal(sends.length,1,'opening DM history does not call the model');
  const special=String.fromCharCode(0xe100);
  await p.waitForFunction(value=>window.MPChatEmoji?.encode(value)?.startsWith(':mp_'),special);
  const encoded=await p.evaluate(value=>MPChatEmoji.encode(value),special);
  await text.fill(special);
  await p.locator('#chat.dmx-grim .chat-send').tap();
  await p.getByText('That emoji came through.',{exact:true}).waitFor();
  assert.deepEqual(sends[1],{message:encoded,context:true,automaticSearch:true},'Grim sends the stable emoji token, not the private-use font character');
  const emoji=p.locator('.grim-dm-row.mine .chat-bubble .mp-ep-art');
  await emoji.waitFor();
  assert.ok(await emoji.getAttribute('aria-label'),'custom emoji renders with its catalog label');
  persisted.push({id:'legacy-extra',ts:Date.now()+1,message:special,reply:'Saved before the emoji fix.'});
  await p.reload({waitUntil:'domcontentloaded'});
  await pinned.waitFor();await pinned.tap();
  await p.getByText('Saved before the emoji fix.',{exact:true}).waitFor();
  await p.waitForFunction(()=>document.querySelectorAll('.grim-dm-row.mine .mp-ep-art').length===2);
  assert.equal(sends.length,2,'reload restores both types of saved emoji without another AI send');

  assert.equal(await note.textContent(),'Grim is in beta\nand may make mistakes','the beta notice persists after reloading chat history');
  await text.fill('/search penguin exhibit');
  await p.locator('#chat.dmx-grim .chat-send').tap();
  const searchReply=p.getByText('The exhibit is open.',{exact:true});
  const sources=p.locator('.grim-dm-sources');
  await p.locator('.grim-dm-row .chat-text').filter({hasText:'The exhibit is open.'}).waitFor();
  assert.equal(await sources.count(),0,'fresh web replies do not render source links');
  await searchReply.waitFor();
  await p.reload({waitUntil:'domcontentloaded'});
  await pinned.waitFor(); await pinned.tap(); await p.getByText('/search penguin exhibit',{exact:true}).waitFor();
  assert.equal(await sources.count(),0,'saved web replies do not render source links');
  await searchReply.waitFor();
  assert.equal(sends.length,3);
  const firstId=persisted[0].id, firstSent=p.locator('[data-id="grimrow-'+firstId+'-sent"]'), firstReply=p.locator('[data-id="grimrow-'+firstId+'-received"]');
  const rail=p.getByRole('group',{name:'Message actions',exact:true});
  await firstReply.press('Shift+F10');
  await rail.getByRole('button',{name:'Reply',exact:true}).waitFor();
  assert.equal(await rail.getByRole('button',{name:'Delete message',exact:true}).count(),0,'cannot delete the bot reply');
  await p.keyboard.press('Escape');
  await firstSent.press('Shift+F10');
  await firstSent.getByRole('button',{name:'Reply',exact:true}).tap();
  await p.locator(".chat-reply-tray:not([hidden])").getByText(/Replying to/).waitFor();
  await text.fill('Follow up on this');
  await p.locator('#chat.dmx-grim .chat-send').tap();
  await p.getByText('Quoted response.',{exact:true}).waitFor();
  assert.deepEqual(sends.at(-1).replyTo,{id:firstId,side:'sent'},'quote sends only an id and side');
  assert.match(await p.locator('.grim-dm-row .chat-reply-quote').textContent(),/A private question/);
  // The action rail belongs to a visible bubble. Finish scrolling before
  // opening it so WebKit does not dismiss it on the next scroll event.
  await text.blur();
  await firstSent.scrollIntoViewIfNeeded();
  await p.waitForTimeout(350);
  await firstSent.press('Shift+F10');
  await firstSent.getByRole('button',{name:'Delete message',exact:true}).tap();
  await firstSent.waitFor({state:'detached'});
  await firstReply.waitFor();
  await p.locator('.grim-dm-row .chat-reply-quote').getByText('Original message unavailable').waitFor();
  await p.reload({waitUntil:'domcontentloaded'});await pinned.waitFor();await pinned.tap();
  await firstReply.waitFor();
  assert.equal(await firstSent.count(),0,'only the own bubble stays deleted after reload');
  assert.equal(await p.getByText('A private question.',{exact:true}).count(),0);
  const clear=p.getByRole('button',{name:'Clear chat',exact:true});
  const holdMenu=p.getByRole('dialog',{name:'Chat actions for grim'});
  await p.getByRole('button',{name:'Back to Chats'}).tap();
  await pinned.press('Shift+F10');
  await clear.waitFor();
  const clearGlyph=clear.locator('svg[data-dmx-glyph=clear]');
  assert.equal(await clearGlyph.count(),1,'Clear chat uses the selected bubble-minus glyph');
  assert.equal(await clear.textContent(),'','only the icon is visible');
  assert.equal(await clear.getAttribute('aria-label'),'Clear chat','accessible text still describes the destructive action');
  assert.ok((await clear.boundingBox()).height>=44,'the hold menu icon preserves a 44px touch target');
  assert.equal(await holdMenu.getByRole('button').count(),1,'Grim cannot be unpinned or removed');
  assert.equal(requests.filter(([m,u])=>m==='DELETE'&&u==='/api/grim/dm/history').length,0,'opening the action never clears history');
  await p.keyboard.press('Escape');await holdMenu.waitFor({state:'detached'});
  await pinned.tap();await searchReply.waitFor();
  await p.getByRole('button',{name:'Back to Chats'}).tap();
  await pinned.dispatchEvent('contextmenu');await clear.waitFor();await clear.tap();
  await holdMenu.waitFor({state:'detached'});
  await pinned.tap();await searchReply.waitFor();
  assert.equal(persisted.length,5,'failed clear keeps history');
  await p.getByRole('button',{name:'Back to Chats'}).tap();
  await pinned.press('Shift+F10');await clear.tap();
  await holdMenu.waitFor({state:'detached'});
  await pinned.tap();await note.waitFor();
  assert.equal(await searchReply.count(),0,'successful clear removes saved messages');
  assert.equal(persisted.length,0);
  const regularPin=p.locator('.dmx-pinned-grid [data-open="'+thread.id+'"]');
  await p.getByRole('button',{name:'Back to Chats'}).tap();
  assert.ok(await regularPin.isVisible(),'other pinned chats remain');
  await pinned.tap();await note.waitFor();
  await text.fill('Starting a new conversation');
  await p.getByRole('button',{name:'Send',exact:true}).tap();
  await p.getByText('Starting a new conversation',{exact:true}).waitFor();
  await p.getByText('That emoji came through.',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Back to Chats'}).tap();
  persisted.length=0;generation='f06d3cd6-23e9-415c-9e66-d8d46316801d';
  await pinned.tap();await note.waitFor();
  await p.getByText('Starting a new conversation',{exact:true}).waitFor({state:'detached'});

  assert.ok(requests.some(([m,u])=>m==='GET'&&u==='/api/grim/dm/history'));
  console.log(engine,colorScheme,'Grim DM reuse, request isolation, typing and history pass');
 }finally{reply();await c.close();}
}
(async()=>{
 const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const s=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  if(route==='/'){res.setHeader('content-type','text/html');return res.end(index);}
  const f=path.join(root,route);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
  res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>s.listen(0,'127.0.0.1',r));let b;
 try{
  b=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  for(const theme of ['dark','light'])await run(b,'http://127.0.0.1:'+s.address().port,theme);
 }finally{await b?.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
