// Full-site browser fixture with four lanes and no real traffic or accounts.
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const pw=require('playwright'), root=path.join(__dirname,'..');
const engine=process.env.MP_ENGINE||'chromium';
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const once=86400000;
const globeMusicIcon=fs.readFileSync(path.join(root,'src/js/feed.js'),'utf8').match(/musicTool: '(<svg[^']*<\/svg>)'/)?.[1];
const member={username:'writer',numId:1,member:true}, peer={username:'reader',numId:2,member:true}, third={username:'third',numId:3,member:true};
const threads=[{id:'fixture-solo',kind:'dm',members:[member,peer],lastTs:1},{id:'fixture-group',kind:'group',title:'Test group',members:[member,peer,third],lastTs:1}];
const capability={ok:true,disappearingV1:{dm:true,group:true,globe:true,grim:true}};
async function exam(browser, base, theme, width){
 const context=await browser.newContext({...pw.devices['iPhone 13'], viewport:{width,height:844},colorScheme:theme,serviceWorkers:'block'});
 const posts=[], errors=[], sent={}, past={id:'past-expired',user:member.username,text:'Older timed content',ts:Date.now()-once-1000,expiresAt:Date.now()-1000};
 past.expiresAt=past.ts+once;
 let malformed=true, now; const asks=[], imageRequests=[], imageHistory=[];
 let releaseHeld; const held=new Promise(resolve=>releaseHeld=resolve);
 const heldSong='https://music.apple.com/ca/album/fixture/101?i=101';
 const nextSong='https://music.apple.com/ca/album/fixture/102?i=102';
 const visual={url:'https://cdn.marvel.com/fixture/iron-man.png',sourceUrl:'https://www.marvel.com/characters/iron-man',title:'Iron Man'};
 const broken={url:'https://cdn.marvel.com/fixture/unavailable.png',sourceUrl:'https://www.marvel.com/characters/iron-man',title:'Unavailable picture'};
 const visualBad={...visual,url:'https://unknown-image-host.invalid/test.png'};
 const wide=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAeAAAADwCAIAAABXFyDtAAACuElEQVR42u3WQQ2AMBBEUUqQUAdrYw1wQQ4ikMOl9uqi2TTvSZjDz7QeeQBQz2kCAIEGQKABBBoAgQYQaAAEGgCBBhBoAAQaQKABEGgABBpAoAEQaACBBkCgAQQaAIEGQKABBBoAgQYQaAAEGgCBBhBoAAQaQKABEGgAgQZAoAEQaACBBkCgAQQaAIEGQKABBBoAgQYQaAAEGkCgARBoAAQaQKABEGgAgQZAoAEQaACBBkCgAQQaAIEGQKABBBoAgQYQaAAEGkCgAajiMsEa3z+MwE7e5zaCBw0g0AAINAACDSDQAAg0gEADINAACDSAQAMg0AACDYBAAwg0AAINgEADCDQAAg0g0AAINAACDSDQAAg0gEADINAACDSAQAMg0AACDYBAAwg0AAINgEADCDQAAg0g0AAINAACDSDQAAg0gEADINAAAg2AQAMg0AACDYBAAwg0AAINgEADCDQAAg0g0AAINIBAAyDQAAg0gEADINAAAg2AQAMg0AACDYBAAwg0AAINgEADCDQAAg0g0AAINIBAAyDQAAg0gEADINAAAg2AQAMg0AACDYBAAwg0AAININAACDQAAg0g0AAINIBAAyDQAAg0gEADINAAAg2AQAMINAACDYBAAwg0AAININAACDQAAg0g0AAINIBAAyDQAAJtAgCBBkCgAQQaAIEGEGgABBoAgQYQaAAEGkCgARBoAAQaoLLWI60A4EEDINAAAg2AQAMINAACDYBAAwg0AAININAACDQAAg0g0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDYBAAwg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDSDQAAg0AAININAACDSAQAMg0AAINIBAAyDQAAINgEADINAAAg2AQAMINAACDSDQAJQwAQFPBcefjK5jAAAAAElFTkSuQmCC','base64');
 const tall=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAPAAAAHgCAIAAAAUlnfqAAADqElEQVR42u3UQQ3AIBBFQZZUAg6wgQEuyKkI5PRSe1VRQpsZBeTzslFqS/AX2QQIGgQNggZBI2gQNAgaBA2CRtAgaBA0CBoEjaBB0CBoEDQIGkGDoEHQIGgQNIIGQYOgQdAgaAQNggZBg6BB0AgaBA2CBkEjaBA0CBoEDYJG0CBoEDQIGgSNoEHQIGgQNAgaQYOgQdAgaBA0ggZBg6BB0CBoBA2CBkGDoEHQCBoEDYIGQYOgETQIGgQNgkbQIGgQNAgaBI2gQdAgaBA0CBpBg6BB0CBoEDSCBkGDoEHQIGgEDYIGQYOgQdAIGgQNggZBg6ARNAgaBA2CRtAgaBA0CBoEjaBB0LCX44uPntft59Y4R3ehQdAgaBA0ggZBg6BB0CBoBA2CBkGDoEHQCBoEDYIGQSNoEDQIGgQNgkbQIGgQNAgaBI2gQdAgaBA0CBpBg6BB0CBoEDSCBkGDoEHQIGgEDYIGQYOgQdAIGgQNggZBI2gQNAgaBA2CRtAgaBA0CBoEjaBB0CBoEDQIGkGDoEHQIGgQNIIGQYOgQdAgaAQNggZBg6BB0AgaBA2CBkGDoBE0CBoEDYJG0CBoEDQIGgSNoEHQIGgQNAgaQYOgQdAgaBA0ggZBg6BB0CBoBA2CBkGDoEHQCBoEDYIGQYOgETQIGgQNgkbQJkDQIGgQNAgaQYOgQdAgaBA0ggZBg6BB0CBoBA2CBkGDoEHQCBoEDYIGQYOgETQIGgQNggZBI2gQNAgaBA2CRtAgaBA0CBpBg6BB0CBoEDSCBkGDoEHQIGgEDYIGQYOgQdAIGgQNggZBg6ARNAgaBA2CBkEjaBA0CBoEDYJG0CBoEDQIGgSNoEHQIGgQNIIGQYOgQdAgaAQNggZBg6BB0AgaBA2CBkGDoBE0CBoEDYIGQSNoEDQIGgQNgkbQIGgQNAgaBI2gQdAgaBA0ggZBg6DhbVFqswIuNAgaBA2CRtAgaBA0CBoEjaBB0CBoEDQIGkGDoEHQIGgQNIIGQYOgQdAgaAQNggZBg6BB0AgaBA2CBkGDoBE0CBoEDYJG0CBoEDQIGgSNoEHQIGgQNAgaQYOgQdAgaBA0ggZBg6BB0CBoBA2CBkGDoEHQCBoEDYIGQYOgETQIGgQNgkbQIGgQNAgaBI2gQdAgaBA0CBpBg6BB0CBoEDSCBkGDoEHQIGgEDYIGQYOgQdAIGgQNggZBg6ARNAgaBA2CBkEjaBA0CBoEjaBB0CBoEDQIGkGDoGEjDwrbB6cIScBVAAAAAElFTkSuQmCC','base64');
 const portrait={...visual,url:'https://cdn.marvel.com/fixture/portrait.png'};
 async function checkPhoto(card,w,h){
   const photo=card.locator('img');
   await photo.evaluate(el=>{el.loading='eager';return el.decode();});
   assert.equal(await card.getAttribute('href'),null,'the image must not link out');
   assert.equal(await card.locator('a').count(),0,'no nested external links');
   const main=card.locator('..');
   assert.equal(await main.locator('.chat-text').count(),0,'do not display the API’s image caption');
   const rect=await photo.evaluate(el=>{const i=el.getBoundingClientRect(),c=el.parentElement.getBoundingClientRect();return {w:i.width,h:i.height,nw:el.naturalWidth,nh:el.naturalHeight,cw:c.width,ch:c.height};});
   assert.deepEqual([rect.nw,rect.nh],[w,h]);
   assert.ok(Math.abs(rect.w/rect.h-w/h)<.02,JSON.stringify(rect));
   assert.ok(Math.abs(rect.w-rect.cw)<1&&Math.abs(rect.h-rect.ch)<1,'the image fills its frame '+JSON.stringify(rect));
   assert.ok(rect.w<=width,JSON.stringify(rect));
 }
 try{
  await context.route(/^https:/,async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.hostname==='cdn.marvel.com'||u.hostname==='unknown-image-host.invalid'){
    imageRequests.push(req.url());
    if(req.url()===visual.url||req.url()===portrait.url)return route.fulfill({contentType:'image/png',body:req.url()===portrait.url?tall:wide});
    return route.fulfill({status:404,body:'Fixture image not available'});
   }
   if(u.hostname==='itunes.apple.com')return route.fulfill({json:{results:[
    {trackName:'Fixture Song',artistName:'Fixture Artist',trackId:111,trackViewUrl:'https://music.apple.com/ca/album/fixture/111?i=111'}
   ]},headers:{'access-control-allow-origin':'*'}});
   if(u.hostname!=='api.misereperdue.com')return route.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const ok=json=>route.fulfill({status:200,headers,json});
   if(req.method()==='POST'){
    posts.push({path:u.pathname,body:req.postDataJSON()});
    if(u.pathname==='/api/grim/dm'){
     const text=req.postDataJSON().message;
     const image=text==='Show me a picture of Iron Man'?portrait:text==='Show me a picture of an unsafe host'?visualBad:
       text==='Show me a picture with a missing thumbnail'?broken:null;
     if(image){
      const turn={id:'grim-img-'+posts.length,ts:Date.now(),message:text,reply:'Here’s an image I found. https://www.marvel.com/characters/iron-man',image};
      imageHistory.push(turn);return ok({ok:true,...turn});
     }
     return ok({ok:true,id:'grim-plain-'+posts.length,ts:Date.now(),reply:text.startsWith('https://')?'A private music answer.':text.startsWith('>')?'A private reply.':'A private slash answer.'});
    }
    if(/\/api\/dms\/fixture-(?:solo|group)\/messages$/.test(u.pathname)){
     const {text,cid}=req.postDataJSON();
     if(text===heldSong||text===nextSong){
      if(text===heldSong)await held;
      return ok({ok:true,message:{id:text===heldSong?'solo-song-race':'group-song-race',text,cid,user:member.username,ts:Date.now()}});
     }
    }
    if(u.pathname==='/api/dms/fixture-solo/messages'){
     const {text,cid}=req.postDataJSON();
     return ok({ok:true,message:{id:'music-fixture',text,cid,user:member.username,ts:Date.now()}});
    }
    if(u.pathname.endsWith('/ask-grim')){
     const body=req.postDataJSON(), id=u.pathname.split('/').at(-2), ts=Date.now();
     assert.equal(req.headers().authorization,'Bearer fixture-only');
     const prior=asks.find(a=>a.body.clientId===body.clientId), question=prior?.question||
       {id:id+'-question',cid:body.clientId,text:body.text,user:member.username,ts,grimAsk:true};
     await new Promise(finish=>asks.push({finish,body,question}));
     if(id==='fixture-solo'&&!body.retry)return ok({ok:false,question,canRetry:true});
     return ok({ok:true,question,reply:{id:id+'-reply',text:'Grim answer for '+body.text,
      user:'grim',ts:Date.now(),replyTo:question.id,grimAsk:true,actorId:'service:grim',...(body.text.includes('doctor doom')?{image:{...visual,title:'Doctor Doom'}}:{})}});
    }
    if(u.pathname.endsWith('/disappearing')){
     const content=req.postDataJSON().text;
     if(content==='Held in solo')await held;
     const ts=Date.now(), d={id:u.pathname.split('/').at(-2)+(content==='Held in solo'||content==='Independent in group'?'-cross':'-ack'),user:member.username,ts,expiresAt:ts+once,text:content};
     if(content==='Held in solo'||content==='Independent in group')return ok({ok:true,message:d});
     assert.equal(req.headers().authorization,'Bearer fixture-only');
     if(u.pathname.includes('fixture-solo')&&malformed){malformed=false;return ok({ok:true,message:{...d,expiresAt:0}});}
     now=ts;sent[u.pathname]=d;
     if(u.pathname.includes('/grim/'))return ok({ok:true,...d,reply:'A timed Grim answer.',image:{...visual,url:'https://cdn.marvel.com/fixture/timed.png'}});
     return ok({ok:true,message:d});
    }
   }
   if(u.pathname==='/api/chat/ask-grim'&&req.method()==='GET')return ok({ok:true,askGrimV1:{dm:true,group:true,globe:true}});
   if(u.pathname==='/api/chat/disappearing'&&req.method()==='GET')return ok(capability);
   if(u.pathname==='/api/grim/dm'&&req.method()==='GET')return ok({available:true,memory:true});
   if(u.pathname==='/api/grim/dm/history'){assert.equal(u.searchParams.get('disappearing'),'1');return ok({turns:[{...past,message:past.text,reply:'An expired Grim answer.'},...imageHistory]});}
   if(u.pathname.endsWith('/read'))assert.equal(u.searchParams.get('disappearing'),'1');
   if(u.pathname==='/api/dms')return ok({ok:true,threads});
   if(u.pathname.startsWith('/api/dms/')&&u.pathname.endsWith('/messages')){assert.equal(u.searchParams.get('disappearing'),'1');return ok({ok:true,thread:threads.find(t=>u.pathname.includes(t.id)),messages:[past]});}
   if(u.pathname==='/api/messages'){assert.equal(u.searchParams.get('disappearing'),'1');return ok({ok:true,messages:[past]});}
   return ok({ok:true,user:member,messages:[],threads,users:[],posts:[],ticket:'fixture-only'});
  });
  const p=await context.newPage();
  let inSoloTimed=false, viewportWarningCount=0;
  p.on('pageerror',e=>{
   // The existing, non-slash timed-message fixture can batch several
   // software-keyboard updates into one WebKit ResizeObserver frame.
   // Report it, and keep all errors outside that narrow fixture fatal.
   if(engine==='webkit'&&inSoloTimed&&e.message==='ResizeObserver loop completed with undelivered notifications.'){
    viewportWarningCount++;
    console.warn('WebKit deferred a ResizeObserver callback during the existing timed-message fixture.');
   }else errors.push(e.message);
  });
  p.on('dialog',d=>d.dismiss());
  p.setDefaultTimeout(11000);
  await p.addInitScript(theme=>{
   localStorage.setItem('chat_token','fixture-only');localStorage.setItem('mp_theme',theme);
   sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');
   class Socket{constructor(){this.readyState=1;window.fixtureSocket=this;}send(raw){window.fixturePackets.push(JSON.parse(raw));}close(){}addEventListener(){}}
   Socket.OPEN=1;window.WebSocket=Socket;window.fixturePackets=[];
   Object.defineProperty(navigator,'standalone',{get:()=>true});
   const native=window.visualViewport,ev=new EventTarget();
   let height=0;
   Object.defineProperty(window,'visualViewport',{get:()=>({
    get height(){return height||native.height;},get width(){return native.width;},offsetTop:0,offsetLeft:0,scale:1,
    addEventListener:(...args)=>ev.addEventListener(...args),removeEventListener:(...args)=>ev.removeEventListener(...args)
   })});
   window.keyboard=(next)=>{height=next;ev.dispatchEvent(new Event('resize'));};
   const real=Date.now;
   window.jumpToTime=time=>{Date.now=()=>time||real();dispatchEvent(new Event('pageshow'));};
  },theme);
  await p.goto(base+'/#chat',{waitUntil:'domcontentloaded'});
  await p.locator('[data-open="fixture-solo"]').waitFor();
  await p.locator('html.mp-show-splash,html.mp-loading').waitFor({state:'detached'});
  const hint=p.locator('.chat-command-hint'), bar=p.locator('#chat .chat-inputbar'), field=bar.locator('textarea');
  if(process.env.MP_DRAFT_RACE_ONLY){
   const waitForPost=async(text,limit=2400)=>{
    const stop=Date.now()+limit;
    while(!posts.some(x=>x.body?.text===text)&&Date.now()<stop)await p.waitForTimeout(40);
   };
   const open=async name=>{
    await p.locator('[data-open="fixture-'+name+'"]').tap();
    await field.waitFor();
    await p.waitForFunction(lane=>MPDM.target()===lane,'fixture-'+name);
   };
   const isMusic=process.env.MP_DRAFT_RACE_ONLY==='music';
   const previous=isMusic?heldSong:'Held in solo', next=isMusic?nextSong:'Independent in group';
   const prefix=isMusic?'+':'>';
   await open('solo');
   await field.fill(prefix+previous);
   await bar.evaluate(f=>f.requestSubmit());
   await waitForPost(previous);
   assert.equal(posts.filter(x=>x.body?.text===previous).length,1,'first lane must be waiting for its server receipt');
   await bar.evaluate(f=>f.requestSubmit());
   assert.equal(posts.filter(x=>x.body?.text===previous).length,1,'same-lane duplicate remains blocked while pending');
   await p.getByRole('button',{name:'Back to Chats'}).tap();
   await open('group');
   await field.fill(prefix+next);
   await bar.evaluate(f=>f.requestSubmit());
   await waitForPost(next);
   assert.equal(posts.filter(x=>x.body?.text===next).length,1,'pending send from solo must not silently block group');
   await p.waitForFunction(()=>document.querySelector('.chat-inputbar textarea').value==='');
   releaseHeld();
   console.log(engine,theme,isMusic?'music':'disappearing','one pending command cannot block another conversation');
   return;
  }
  for (const [lane, open, endpoint] of [
   ['solo','[data-open="fixture-solo"]','/api/dms/fixture-solo/disappearing'],
   ['group','[data-open="fixture-group"]','/api/dms/fixture-group/disappearing'],
   ['globe','.dmx-inbox [data-act="room"]','/api/chat/disappearing'],
   ['grim','[data-open="grim:assistant"]','/api/grim/dm/disappearing']
  ]){
   await p.locator(open).tap();
   await field.waitFor();await p.waitForTimeout(400);
   assert.equal(await hint.isVisible(),false,'closed keyboard');
   await field.focus();await p.evaluate(()=>keyboard(560));await hint.waitFor();
   await p.waitForFunction(()=>{
    const form=document.querySelector('.chat-command-hint:not([hidden])');
    const log=document.querySelector('#chat .chat-msgs[data-chat-inner-scroll]');
    return !!log&&log.getBoundingClientRect().bottom-parseFloat(getComputedStyle(log).paddingBottom)<=form.getBoundingClientRect().top+1;
   },null,{timeout:6000});
   // Measure the resting pill after its entrance has played.
   await hint.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
   if(process.env.MP_TEST_ARTIFACTS&&lane==='solo')await p.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,engine+'-'+theme+'.png')});
   const geometry=await hint.evaluate(el=>{
    const box=el.getBoundingClientRect(), form=el.closest('form').getBoundingClientRect();
    const log=document.querySelector('#chat .chat-msgs').getBoundingClientRect(), style=getComputedStyle(el.querySelector(".chat-command-menu")||el);
    return {gap:form.top-box.bottom, left:form.left-box.left, transcript:log.bottom-parseFloat(getComputedStyle(document.querySelector("#chat .chat-msgs")).paddingBottom)-box.top, width:box.width, height:box.height, fill:style.backgroundColor, ink:style.color,
     fits:box.right<=form.right+1&&[...el.children].every(child=>child.getBoundingClientRect().right<=box.right+1)};
   });
   assert.ok(Math.abs(geometry.left)<2 && Math.abs(geometry.gap-4)<1,JSON.stringify({geometry,lane,theme,width}));
   assert.ok(geometry.transcript<=1,JSON.stringify({geometry,lane}));
   assert.equal(geometry.height,20);
   assert.ok(geometry.fits&&geometry.width<225,'the prefix bar must fit at mobile widths '+JSON.stringify(geometry));
   assert.equal(geometry.fill,theme==='dark'?'rgb(255, 255, 255)':'rgb(7, 8, 10)');
   assert.equal(geometry.ink,theme==='dark'?'rgb(16, 17, 20)':'rgb(246, 246, 248)');
   assert.equal(await hint.locator('[data-command-music]').isVisible(),true);
   assert.equal(await hint.locator('[data-command-disappearing]').isVisible(),lane!=='grim');
   assert.equal(await hint.locator('[data-command-comma]').isVisible(),lane!=='grim');
   assert.equal(await hint.locator('[data-command-ask-grim]').isVisible(),lane!=='grim');
   if(lane!=='grim')assert.equal((await hint.locator('[data-command-ask-grim]').textContent()).trim(),'/ grim');
   const cue=hint.locator(".chat-command-cue");
   const cueState=async (value, expected)=>{
    await field.fill(value);
    assert.equal(await hint.getAttribute("data-cue"),expected);
    if(expected){
     const element=cue.locator('[data-cue-kind="'+expected+'"]');
     assert.equal(await element.evaluate(el=>el.classList.contains('mp-cd-box')),true,'active cue uses actual Shop countdown shell');
     await element.evaluate((el,theme)=>{
      const ref=document.createElement('span');ref.className='mp-cd-box';el.parentNode.append(ref);
      try{
       const cue=getComputedStyle(el),shop=getComputedStyle(ref);
       const expectedTint={music:theme==='dark'?'rgba(255, 69, 89, 0.24)':'rgba(230, 47, 69, 0.16)',grim:theme==='dark'?'rgba(169, 215, 245, 0.22)':'rgba(169, 215, 245, 0.48)',expiry:theme==='dark'?'rgba(255, 208, 64, 0.22)':'rgba(245, 190, 35, 0.27)'}[el.dataset.cueKind];
       if(!cue.backgroundImage.includes(expectedTint))throw Error('Incorrect prefix tint '+cue.backgroundImage);
       for(const key of ['backgroundColor','boxShadow','borderRadius'])
        if(cue[key]!==shop[key])throw Error('Shop countdown shell '+key+': '+cue[key]+' instead of '+shop[key]);
      }finally{ref.remove();}
     },theme);
     assert.equal(await cue.locator('[data-cue-kind="'+expected+'"]').getAttribute("aria-hidden"),"false");
     const box=await hint.boundingBox();
     assert.equal(box.height,20,"cue does not add space above composer");
     if(process.env.MP_TEST_ARTIFACTS&&lane==='solo'){
      await cue.locator('[data-cue-kind="'+expected+'"]').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
      await hint.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,engine+'-'+theme+'-'+expected+'.png')});
     }
    }
   };
   await cueState("+","music");
   const musicCue=cue.locator('[data-cue-kind="music"]');
   assert.equal((await musicCue.locator('.chat-music-cue-idle').textContent()).trim(),"Add music");
   assert.equal(await musicCue.locator('svg').evaluate((el,markup)=>{
    const ref=document.createElement("template");ref.innerHTML=markup;
    const expected=ref.content.firstElementChild;
    return ['viewBox','fill'].every(key=>el.getAttribute(key)===expected.getAttribute(key)) &&
      el.querySelector('path').getAttribute('d')===expected.querySelector('path').getAttribute('d');
   },globeMusicIcon),true,"uses the exact Globe post composer icon");
   assert.equal(await hint.locator('.chat-command-announcement').textContent(),"Add music");
   await cueState("+fixture song","music");
   await cueState(String.fromCharCode(92)+"+","");
   await cueState("chat + normal","");
   await cueState(">",lane==='grim'?'':'expiry');
   await cueState("/",lane==='grim'?'':'grim');
   await cueState(String.fromCharCode(92)+">","");
   await cueState(String.fromCharCode(92)+"/","");
   await cueState("chat / normal","");
   await cueState("","");
   assert.equal(await p.getByText('Older timed content',{exact:true}).count(),0);
   if(lane==='solo'){
    await field.fill('>');
    await bar.evaluate(f=>f.requestSubmit());
    assert.equal(await field.inputValue(),'>');
    assert.equal(posts.filter(x=>x.path.endsWith('/disappearing')).length,0);
    await field.fill('+Fixture Song Fixture Artist');
    await bar.evaluate(f=>f.requestSubmit());
    await p.waitForFunction(()=>document.querySelector('.chat-inputbar textarea').value==='');
    assert.equal(await p.getByRole('dialog',{name:'Share music'}).count(),0,'typed music sends without the picker');
    assert.equal(posts.at(-1).path,'/api/dms/fixture-solo/messages');
    assert.equal(posts.at(-1).body.text,'https://music.apple.com/ca/album/fixture/111?i=111');
    await p.locator('.chat-np-line').filter({hasText:'Fixture Song'}).waitFor();
    assert.equal(await p.evaluate(()=>document.activeElement.matches('.chat-inputbar textarea')),true);
   }
   inSoloTimed=lane==='solo';
   const text='Only temporary: '+lane;
   await field.fill('>'+text);
   await bar.evaluate(f=>f.requestSubmit());
   if(lane==='solo'){
    await p.getByRole('status').filter({hasText:/delivery unconfirmed/}).waitFor();
    assert.equal(await field.inputValue(),'>'+text,'malformed receipt leaves draft');
    await bar.evaluate(f=>f.requestSubmit());
   }
   await p.waitForFunction(()=>document.querySelector('.chat-inputbar textarea').value==='');
   assert.equal(await hint.getAttribute('data-cue'),'');
   if(lane==='grim'){
    await p.getByText('>'+text,{exact:true}).waitFor();
    assert.equal(posts.at(-1).path,'/api/grim/dm');
    assert.equal(posts.at(-1).body.message,'>'+text);
    assert.ok(!posts.some(x=>x.path==='/api/grim/dm/disappearing'));
    await p.getByText('A private reply.',{exact:true}).waitFor();
   }else{
   const wire=posts.filter(x=>x.path===endpoint);
   assert.ok(wire.length&&wire.every(x=>x.body.text===text&&typeof x.body.clientId==='string'));
   if(lane==='solo')assert.equal(wire[0].body.clientId,wire[1].body.clientId);
   const message=p.getByText(text,{exact:true});
   await message.waitFor();
   // Move the clock to the precise server deadline without waiting a day.
   await p.evaluate(t=>jumpToTime(t),now+once);
   await message.waitFor({state:'detached'});
    await p.evaluate(()=>jumpToTime(0));
   }
   inSoloTimed=false;
   const slash=lane==='grim'?'grim question?':lane==='solo'?'show pictures of doctor doom':lane==='group'?'show images of doctor doom':'show pictures of doctor doom?', submit=async value=>{
    await field.fill(value);await bar.evaluate(f=>f.requestSubmit());
   };
   await submit('/'+slash);
   if(lane==='grim'){
    await p.getByText('A private slash answer.',{exact:true}).waitFor();
    assert.equal(posts.at(-1).path,'/api/grim/dm');
    assert.equal(posts.at(-1).body.message,'/'+slash);
    await submit('+Fixture Song Fixture Artist');
    assert.equal(await p.getByRole('dialog',{name:'Share music'}).count(),0);
    await p.getByText('A private music answer.',{exact:true}).waitFor();
    assert.equal(posts.at(-1).path,'/api/grim/dm');
    assert.match(posts.at(-1).body.message,/^https:\/\/music\.apple\.com\//);
    await p.locator('.grim-dm-row.mine .chat-np-line').filter({hasText:'Fixture Song'}).waitFor();
    await submit('Show me a picture of Iron Man');
    const card=p.locator('.grim-dm-image-card').filter({has:p.getByRole('img',{name:'Iron Man'})});
    await card.waitFor();
    await checkPhoto(card,240,480);
    const image=card.getByRole('img',{name:'Iron Man'});
    assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer');
    await image.evaluate(el=>el.decode());
    if(process.env.MP_TEST_ARTIFACTS)await card.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,engine+'-'+theme+'-image.png')});
    await submit('Show me a picture of an unsafe host');
    await p.getByText('Here’s an image I found. https://www.marvel.com/characters/iron-man',{exact:true}).waitFor();
    assert.equal(await p.locator('.grim-dm-row .grim-dm-image-card').count(),1);
    assert.ok(!imageRequests.includes(visualBad.url));
    await submit('Show me a picture with a missing thumbnail');
    await p.locator('.grim-dm-image-card img[alt="Unavailable picture"]',{}).evaluate(el=>el.loading='eager');
    await p.locator('.grim-dm-image-fallback:not([hidden])').waitFor();
    await p.getByRole('button',{name:'Back to Chats'}).tap();
    await p.locator('.dmx-inbox:not([inert])').waitFor();
    await p.reload();
    await p.locator(open).tap();
    await card.waitFor();
    await checkPhoto(card,240,480);
    await p.locator('.grim-dm-row .grim-dm-image-card').last().scrollIntoViewIfNeeded();
    await p.locator('.grim-dm-image-fallback:not([hidden])').waitFor();
   }else{
    const typing=p.locator('.chat-typing-msg[aria-label="@grim is typing"]');
    let record=asks.at(-1);
    for(let i=0;(!record||record.body.text!==slash)&&i<50;i++){
     await new Promise(r=>setTimeout(r,50));record=asks.at(-1);
    }
    assert.equal(record.body.text,slash);
    const post=posts.findLast(x=>x.path.endsWith('/ask-grim'));
    assert.equal(post.path,endpoint.replace('/disappearing','/ask-grim'),'same origin lane');
    assert.equal(await typing.count(),0,'Grim does not show typing immediately');
    if(lane==='group'){
     await typing.waitFor();
     assert.equal(await typing.locator('.grim-dm-message-avatar svg').count(),1,'Grim typing uses the animated avatar');
     if(process.env.MP_GRIM_SCREENSHOTS) await typing.screenshot({path:process.env.MP_GRIM_SCREENSHOTS+'/typing-'+theme+'.png'});
    }
    record.finish();
    if(lane==='solo'){
     const retry=p.getByRole('button',{name:'Grim couldn’t reply · Retry',exact:true});
     await retry.tap();await typing.waitFor();
     let attempt=record;
     for(let i=0;attempt===record&&i<50;i++){await new Promise(r=>setTimeout(r,50));attempt=asks.at(-1);}
     assert.equal(attempt.body.retry,true);
     assert.equal(attempt.body.clientId,record.body.clientId);
     assert.equal(attempt.question.id,record.question.id);
     attempt.finish();
    }
    const response=p.locator('.chat-msg[data-grim-reply]').filter({has:p.getByRole('img',{name:'Doctor Doom'})});
    await response.waitFor();
    const image=response.getByRole('img',{name:'Doctor Doom'});
    await image.waitFor();
    assert.equal(await image.getAttribute('referrerpolicy'),'no-referrer');
    const imageCard=response.locator('.grim-dm-image-card');
    await checkPhoto(imageCard,480,240);
    if(process.env.MP_TEST_ARTIFACTS&&lane==='group')await imageCard.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,engine+'-'+theme+'-wide.png')});
    assert.equal(await p.locator('.chat-msg.mine .grim-dm-image-card').count(),0);
    assert.equal(await response.locator('.grim-dm-message-avatar svg').count(),1,'Grim replies use the animated avatar');
    assert.equal(await response.locator('[aria-label="View grim\'s profile"]').count(),0,'Grim reply does not open a normal user profile');
    if(process.env.MP_GRIM_SCREENSHOTS && lane==='group') await response.screenshot({path:process.env.MP_GRIM_SCREENSHOTS+'/reply-'+theme+'.png'});
    const badge=response.locator('.chat-msg-head > strong + .chat-badge-robot');
    assert.equal(await badge.count(),1,'one bot badge immediately after grim’s name');
    assert.equal(await badge.locator('[data-bot-badge="dome"]').count(),1,'uses the existing Dome artwork');
    assert.equal(await badge.evaluate(el=>getComputedStyle(el).position),'static');
    assert.equal(await response.locator('.chat-avatar-wrap .chat-badge-robot').count(),0);
    assert.equal(await p.locator('.chat-msg.mine .chat-msg-head .chat-badge-robot').count(),0);
    if(process.env.MP_TEST_ARTIFACTS&&lane==='group')await response.locator('.chat-msg-head').screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,engine+'-'+theme+'-dome.png')});
    const quote=response.locator('.chat-reply-quote');
    await quote.waitFor();
    assert.match(await quote.textContent(),new RegExp(slash.replace('?','')));
    await typing.waitFor({state:'detached'});
    assert.equal(await p.locator('.chat-msg.mine .chat-text').filter({hasText:slash}).count(),1);
   }
   await p.evaluate(()=>{jumpToTime(0);keyboard(0);document.activeElement.blur();});
   await hint.waitFor({state:'hidden'});
   await p.getByRole('button',{name:'Back to Chats'}).tap();
   await p.locator('.dmx-inbox:not([inert])').waitFor();
  }
  assert.deepEqual(posts.filter(x=>x.path==='/api/send'||/\/messages$/.test(x.path)).map(x=>x.path),['/api/dms/fixture-solo/messages']);
  assert.equal(await p.evaluate(()=>fixturePackets.filter(x=>x.t==='send').length),0);
  assert.ok(viewportWarningCount<=1,'Unexpected repeated WebKit viewport warnings');
  assert.deepEqual(errors,[]);
  console.log(engine,theme,width,'four lane routes, software keyboard/spacing, timed receipts and exact expiry passed');
 }finally{await context.close();}
}
(async()=>{
 const server=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  const f=path.join(root,route==='/'?'index.html':process.env.MP_READABLE_CHAT&&route==='/js/chat.js'?'src/js/chat.js':route);
  if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
  res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let b;try{
  b=await pw[engine].launch(engine==='webkit'?{executablePath:process.env.MP_WEBKIT_PATH}:{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
  const url='http://127.0.0.1:'+server.address().port;
  await exam(b,url,'dark',320);await exam(b,url,'light',390);
 } finally {await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
