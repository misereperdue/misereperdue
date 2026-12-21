// Cold and warm opens in the real site shell. The API gates use only synthetic accounts and data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.MP_ENGINE || 'webkit';
const screenshots=process.env.MP_SHOTS;
const dir=path.join(__dirname,'..');
let base;
const now=Date.now();
const user={username:'skeleton_test',numId:28,powers:['sphere'],powersOn:[],badges:[]};
const make=(id, kind, ofs)=>({id,kind,title:kind==='group'?'Friends':'',members:[user,{username:'mika',numId:29}],lastTs:now+ofs});
const solo=make('solo-msgs','dm',3), group=make('group-msgs','group',2), empty=make('empty-msgs','dm',1), bad=make('error-msgs','group',0);
group.members.push({username:'ari',numId:30},{username:'jules',numId:31});
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
const later=()=>{let release;const pending=new Promise(r=>release=r);return {pending,release};};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
async function run(browser, theme, reduce){
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:reduce?'reduce':'no-preference',serviceWorkers:'block'});
  const gates=new Map([['globe',later()],... [solo,group,empty,bad].map(t=>[t.id,later()])]);
  try{
    const p=await context.newPage();
    p.on('pageerror', e=>console.error('page error:',e.message));
    p.setDefaultTimeout(35000);
    await context.route(/^https:/,async r=>{
      const location=new URL(r.request().url());
      if(location.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
      const ans=o=>r.fulfill({status:200,headers,json:o});
      const url=location.pathname;
      if(url==='/api/me')return ans({ok:true,user});
      if(/^\/api\/user\/(mika|ari|jules)$/.test(url))return ans({ok:true,user:{username:url.split('/').pop(),numId:29,powers:['hat'],powersOn:['hat'],powerSettings:{hat:{style:'beanie'}},badges:[]}});
      if(url==='/api/online')return ans({ok:true,users:Array.from({length:7},(_,i)=>({username:i===0?'mika':'sample'+i,status:'online'}))});
      if(url==='/api/chat/notifications')return ans({ok:true,notificationsMuted:false});
      if(url==='/api/dms')return ans({ok:true,threads:[solo,group,empty,bad]});
      const t=[solo,group,empty,bad].find(x=>url==='/api/dms/'+x.id || url==='/api/dms/'+x.id+'/messages');
      if(t){await gates.get(t.id).pending;return ans(t===bad?{ok:false,error:'not found'}:{ok:true,thread:t,messages:t===empty?[]:[{id:t.id+'-real',user:'mika',text:t.id+' real message',ts:now}]});}
      if(url==='/api/messages'){await gates.get('globe').pending;return ans({ok:true,messages:[{id:'globe-real',user:'mika',text:'Globe real message',ts:now}]});}
      return ans({ok:true,user,ticket:'fake',threads:[],users:[],posts:[],messages:[]});
    });
    await p.addInitScript(theme=>{
      localStorage.setItem('chat_token','skeleton-test-token');
      localStorage.setItem('mp_theme',theme);sessionStorage.setItem('mp-splash-shown','1');
      class Socket{constructor(){this.readyState=1;}send(){}close(){}addEventListener(){}}
      Socket.OPEN=1;window.WebSocket=Socket;
    },theme);
    await p.goto(base+'/#journal',{waitUntil:'domcontentloaded'});
    await p.locator('[data-open="solo-msgs"]').waitFor({timeout:45000});
    console.log(engine,theme,'inbox ready');
    const waveform=await p.locator('.dmx-globe-row .dmx-signal-wave').evaluate(slot=>{
      const svg=slot.querySelector('svg'), tracer=svg.querySelector('.dmx-signal-tracer'), rect=svg.getBoundingClientRect();
      return {width:rect.width,slot:slot.getBoundingClientRect().width, height:rect.height,stroke:getComputedStyle(svg).strokeWidth,
        animation:getComputedStyle(tracer).animationName,hidden:getComputedStyle(tracer).display==='none'};
    });
    assert(waveform.width>100&&Math.abs(waveform.width-waveform.slot)<1,'Globe waveform fills the tile instead of rendering as an icon');
    assert.equal(waveform.height,22);
    assert.equal(waveform.stroke,'1.4px');
    assert.equal(waveform.animation,reduce?'none':'dmx-trace-glide');
    assert.equal(waveform.hidden,reduce);
    const skeleton=p.locator('.dmx-history-skeleton');
    const busy=()=>p.locator('.chat-msgs').getAttribute('aria-busy');
    const open=(id)=>p.evaluate(id=>{const el=document.querySelector('[data-open="'+id+'"]'); if(!el?.isConnected)throw Error("Missing current inbox row: "+id); el.click();},id);
    const home=p.locator('#chat.dmx-on:not(.dmx-thread)>.dmx-pane>.dmx-inbox:not([inert])');
    const inboxBack=async()=> {
      const state=await p.locator('.dmx-head [data-act="back"]').evaluate(el=>{
        el.click();
        const chat=document.querySelector('#chat');
        const inbox=chat.querySelector('.dmx-pane>.dmx-inbox');
        const animation=inbox?.getAnimations().find(a=>a.id==='dm-chat-return');
        const timing=animation?.effect.getTiming();
        return {inert:!!inbox?.inert, current:MPDM.target(), ghost:!!document.querySelector('.dmx-return-preview,.dmx-open-proxy'), duration:timing?.duration??0, delay:timing?.delay??0};
      });
      assert.deepEqual({inert:state.inert,chatOpen:!!state.current,ghost:state.ghost,duration:state.duration,delay:state.delay},
        {inert:!reduce,chatOpen:!reduce,ghost:false,duration:reduce?0:340,delay:0},'Back activation uses the same handoff, or goes straight back with Reduce Motion');
      await home.waitFor();
    };
    await open('group-msgs');
    await skeleton.waitFor({state:'visible'});
    await p.keyboard.press('Escape');
    await home.waitFor({timeout:2500});
    assert.equal(await busy(),null,'Escape cancels the pending cold open');
    // The shell can begin Globe history before the inbox opens. Let that
    // request complete rather than relying on the network abort clock here.
    async function profileFrom(trigger, host, back=false, name='mika'){
      await host.evaluate(bar=>{
        delete bar._testOpening;
        const obs=new MutationObserver(()=>{
          const el=bar.querySelector(':scope > .mp-profile-bar[data-phase="full"]');
          if(!el)return;
          obs.disconnect();
          const animations=bar.getAnimations(), reveal=animations.find(a=>a.effect.getKeyframes().some(k=>k.clipPath));
          const heightMotion=animations.some(a=>a.effect.getKeyframes().some(k=>k.height));
          if(!reveal){bar._testOpening={heightMotion,reveal:false,stable:true};return;}
          const header=el.querySelector('.mp-profile-bar-head');
          // A paused opening simulates Safari not delivering animation.finish.
          reveal.pause();
          el._refresh();
          bar._testOpening={heightMotion,reveal:true,stable:header===el.querySelector('.mp-profile-bar-head')};
        });
        obs.observe(bar,{childList:true,subtree:true});
      });
      await trigger.tap();
      const profile=host.locator(':scope > .mp-profile-bar');
      await profile.waitFor();
      assert.equal(await profile.getAttribute('aria-label'),`${name}'s profile`);
      assert.equal(await p.locator('#mp-dock > .mp-profile-bar').count(),0,'profile grows out of the info pill');
      assert.equal(await profile.getAttribute('data-phase'),'full','avatar goes straight to the expanded profile');
      assert.equal(await profile.locator('.mp-profile-summary-open').count(),0,'no compact stop');
      await profile.locator('.mp-profile-bar-head').waitFor();
      const opening=await host.evaluate(bar=>bar._testOpening);
      assert.deepEqual(opening,{heightMotion:false,reveal:!reduce,stable:true},'opening clips from the pill without relayout or rebuilding the moving card');
      await p.waitForFunction(el=>!el.parentElement.getAnimations().some(a=>a.effect.getKeyframes().some(k=>k.clipPath)),await profile.elementHandle());
      assert.equal(await profile.getAttribute('data-dismiss-direction'),'up','chat profile still closes upward');
      const hat=await profile.locator('.mp-pb-av > .mp-hat svg').evaluate(node=>{
        const bounds=el=>el.getBoundingClientRect();
        const art=bounds(node), slot=bounds(node.parentElement), av=bounds(node.closest('.mp-pb-av'));
        return {fitted:Math.abs(art.width-slot.width)<1, wide:art.width>av.width, centered:Math.abs(art.x+art.width/2-av.x-av.width/2)<8};
      });
      assert.deepEqual(hat,{fitted:true,wide:true,centered:true},'equipped hat stays full-size on the profile avatar');
      assert.equal(await p.locator('.mp-av-fly').count(),0,'only the info pill morphs; no detached avatar overlay');
      if(screenshots){await p.waitForTimeout(420);await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-'+(await host.getAttribute('class')).includes('dmx-room-nav')+'-profile.png')});}
      await profile.getByRole('button',{name:back?'Back':'Close profile',exact:true}).tap();
      await profile.waitFor({state:'detached'});
      assert.equal(await host.isVisible(),true,'closing restores the active conversation pill');
    }
    const globe = p.locator('.dmx-globe-row');
    await p.evaluate(()=>{
      const animate=Element.prototype.animate;
      window.roomEntrance=[];
      Element.prototype.animate=function(frames,options){
        if(this.matches('.dmx-room-nav .dmx-globe-info'))roomEntrance.push(options.duration);
        return animate.call(this,frames,options);
      };
    });
    const globeSource=await globe.boundingBox();
    await p.touchscreen.tap(globeSource.x+globeSource.width/2,globeSource.y+globeSource.height/2);
    const globePill=p.locator('#chat.dmx-room > .dmx-room-nav.dmx-head');
    await globePill.waitFor();
    assert.equal(await globePill.locator('.dmx-head-t b').textContent(),'Globe');
    assert.equal(await p.locator('.dmx-open-proxy').count(),0);
    assert.deepEqual(await p.evaluate(()=>roomEntrance),reduce?[]:[290],'Globe uses the real header for entry');
    gates.get('globe').release();
    await p.getByText('Globe real message',{exact:true}).waitFor({state:'visible'});
    await skeleton.waitFor({state:"detached"});
    assert.equal(await busy(),null);
    await p.evaluate(()=>{window.MPOnlineCount=7;document.dispatchEvent(new Event('mp-chat-online-count'));});
    const presence=globePill.locator('.dmx-room-online');
    await presence.waitFor();
    assert.equal(await presence.locator('img').count(),3);
    assert.equal((await presence.innerText()).trim(),'+4');
    assert.equal(await globePill.locator('.dmx-room-icon [data-glass="globe"]').count(),1);
    const arrangement=await globePill.evaluate(pill=>{
      const box=sel=>pill.querySelector(sel).getBoundingClientRect();
      const row=box('.dmx-globe-info'), title=box('.dmx-head-t b'), badge=box('.dmx-room-online');
      return {height:row.height,title:Math.round(title.right),presence:Math.round(badge.left),inset:Math.round(row.right-badge.right)};
    });
    assert.equal(arrangement.height,46,'Globe keeps the original compact header height');
    assert(arrangement.title<arrangement.presence&&arrangement.inset<=13,'presence sits on the right without clipping the title');
    assert.equal(await globePill.locator('.dmx-head-t small').count(),0,'Globe has a single-line title');
    assert((await globePill.boundingBox()).width<=327,'Globe fits on the narrow header rail');
    if(screenshots)await globePill.screenshot({path:path.join(screenshots,engine+'-'+theme+'-globe-header.png')});
    await profileFrom(p.locator('[data-id="globe-real"] .chat-avatar-click'),globePill);
    const swipeGlobe=async (dx,end)=>p.locator('.chat-msgs').evaluate((list,{dx,end})=>{
      function touch(type,x){
        const e=new Event(type,{bubbles:true,cancelable:true});
        const finger={identifier:1,clientX:x,clientY:260};
        Object.defineProperties(e,{touches:{value:type==='touchstart'||type==='touchmove'?[finger]:[]},changedTouches:{value:[finger]}});
        list.dispatchEvent(e);
      }
      touch('touchstart',120);
      touch('touchmove',120+dx);
      touch(end,120+dx);
    },{dx,end});
    await swipeGlobe(100,'touchcancel');
    assert.equal(await p.evaluate(()=>MPDM.state.mode),'room','cancelled swipe stays in Globe');
    await swipeGlobe(100,'touchend');
    await home.waitFor();
    await p.waitForFunction(()=>!document.querySelector('.dmx-inbox')?.getAnimations().some(a=>a.id==='dm-chat-return'));
    const input=p.locator('[data-open="group-msgs"]');
    const hit=await input.boundingBox();
    await p.touchscreen.tap(hit.x+hit.width/2,hit.y+hit.height/2);
    const entry=await p.evaluate(()=>{
      const head=document.querySelector('.dmx-pane>.dmx-head'), list=document.querySelector('.chat-msgs');
      const proxy=document.querySelector('.dmx-open-proxy');
      const duration=(el,id)=>el?.getAnimations().find(a=>a.id===id)?.effect.getTiming().duration || 0;
      const anim=proxy?.getAnimations().find(a=>a.id==='dm-chat-tile-morph');
      let endpoint=null;
      if(anim){
        const end=new DOMMatrix(anim.effect.getKeyframes().at(-1).transform);
        const target=head.getBoundingClientRect();
        endpoint=Math.max(Math.abs(parseFloat(proxy.style.left)+end.e-target.x),Math.abs(parseFloat(proxy.style.top)+end.f-target.y),
          Math.abs(parseFloat(proxy.style.width)*end.a-target.width),Math.abs(parseFloat(proxy.style.height)*end.d-target.height));
      }
      const seat=head?.getAnimations().find(a=>a.id==='dm-chat-pill-handoff');
      const name=document.querySelector('.dmx-open-identity');
      const f=anim?.effect.getKeyframes(), h=seat?.effect.getKeyframes();
      return {active:MPDM.target()==='group-msgs',fixed:head && getComputedStyle(head).position==='fixed',
        pill:duration(head,'dm-chat-pill-handoff'),flight:duration(proxy,'dm-chat-tile-morph'),list:duration(list,'dm-chat-timeline'),
        source:proxy&&{left:parseFloat(proxy.style.left),top:parseFloat(proxy.style.top),name:name?.textContent,start:Number(f?.[0].opacity)},
        maskedUntilArrival:h?.slice(0,-1).every(k=>Number(k.opacity)===0),
        endpoint,inert:proxy?.closest('[inert]')?.inert??false, delay:anim?.effect.getTiming().delay??0};
    });
    assert.deepEqual([entry.active,entry.fixed,entry.pill,entry.flight,entry.list,entry.delay],
      reduce?[true,true,0,0,0,0]:[true,true,352,352,256,0],'the real chat opens immediately and the pill gets one morph');
    if(!reduce){
      assert.match(entry.source.name,/Friends/,'the tapped conversation name travels');
      assert.equal(entry.source.start,1,'the row is visible before it starts moving');
      assert.equal(entry.maskedUntilArrival,true,'the pill reveals at the handoff, not at the tap');
      assert.ok(Math.abs(entry.source.left-hit.x)<2 && Math.abs(entry.source.top-hit.y)<2,'flies from the tapped geometry');
      assert.ok(entry.endpoint<1,'lands at the live info pill');
      assert.equal(entry.inert,true,'preview never intercepts touches');
    }
    await skeleton.waitFor({state:'visible'});
    assert.equal(await busy(),'true');
    assert.equal(await skeleton.getAttribute('aria-hidden'),'true');
    assert.equal(await p.locator('.chat-inputrow').isVisible(),true);
    assert.equal(await p.locator('.chat-inputrow textarea').isEnabled(),true);
    assert.equal(await p.locator('.chat-msgs').innerText(),'');
    const layout=skeleton.locator('.dmx-skeleton-bubbles');
    const bubbles=layout.locator('span');
    assert.equal(await bubbles.first().evaluate(e=>getComputedStyle(e).animationName),reduce?'none':'dmx-bubbles-appear, dmx-bubbles-wait');
    if (!reduce) {
      const sample=await bubbles.evaluateAll(nodes=>nodes.map(e=>{
        const animations=e.getAnimations(), enter=animations.find(a=>a.animationName==='dmx-bubbles-appear');
        const wait=animations.find(a=>a.animationName==='dmx-bubbles-wait');
        return {delay:enter?.effect.getTiming().delay, cycles:wait?.effect.getTiming().iterations,
          movement:enter?.effect.getKeyframes().map(k=>k.transform),
          keyframes:wait?.effect.getKeyframes().map(k=>Number(k.opacity))};
      }));
      assert.deepEqual(sample.map(n=>n.delay),[0,28,56,84,112],'placeholder rows rise immediately, then cascade');
      assert.deepEqual(sample[0].movement,['translateY(9px)','translateY(0px)'],'bubbles rise without scaling');
      assert.equal(sample[0].cycles,Infinity,'pulse continues while history is pending');
      assert.deepEqual(sample[0].keyframes,[1,.49,1],'waiting pulse returns to full opacity');
    }
    assert.equal(await layout.evaluate(e=>getComputedStyle(e).transform),'none','placeholder container is fixed');
    assert.ok(await p.locator('.dmx-pane .dmx-head-row').evaluate(e=>e.getAnimations().every(a=>!a.effect.getKeyframes().some(k=>k.translate||k.transform))), 'header stays in its fixed position');
    assert.ok(await p.locator('.chat-inputrow').evaluate(e=>e.getAnimations().every(a=>!a.effect.getKeyframes().some(k=>k.translate||k.transform))), 'composer stays in its fixed position');
    if(screenshots){await p.waitForTimeout(250);await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-skeleton.png')});}
    const groupPill=p.locator('.dmx-pane>.dmx-head');
    const groupStack=groupPill.locator('.dmx-head-avatars-stack');
    const stack=await groupStack.evaluate(el=>[...el.children].map(b=>{
      const hit=b.getBoundingClientRect(), face=b.firstElementChild.getBoundingClientRect();
      return [hit.width,face.width,document.elementFromPoint(hit.x+hit.width/2,hit.y+hit.height/2)?.closest('button')===b];
    }));
    assert.deepEqual(stack,[[12,24,true],[12,24,true],[24,24,true]],'three stacked inbox-style faces have separate tap areas');
    if(screenshots)await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-avatars.png')});
    for(const name of ['mika','ari','jules'])await profileFrom(groupPill.getByRole('button',{name:`View @${name} profile`}),groupPill,true,name);
    await inboxBack();
    await skeleton.waitFor({state:"detached"});
    assert.equal(await busy(),null);
    await open('solo-msgs');
    await skeleton.waitFor({state:'visible'});
    gates.get(group.id).release();
    await p.waitForTimeout(130);
    assert.equal(await busy(),'true','late previous chat must not clear this one');
    gates.get(solo.id).release();
    await p.getByText('solo-msgs real message',{exact:true}).waitFor({state:'visible',timeout:35000}).catch(async e=>{console.error(await p.evaluate(()=>({route:location.href, journal:document.querySelector('#journal')?.className,head:document.querySelector('.dmx-pane .dmx-head-row')?.innerText, list:document.querySelector('.chat-msgs')?.className,busy:document.querySelector('.chat-msgs')?.getAttribute('aria-busy'),skeleton:document.querySelector('.dmx-history-skeleton')?.outerHTML,rows:[...document.querySelectorAll('.chat-msg')].map(el=>({dm:el.dataset.dm,visibility:getComputedStyle(el).visibility,display:getComputedStyle(el).display})),cur:window.MPDM?.state?.cur})));throw e;});
    await skeleton.waitFor({state:"detached"});
    assert.equal(await busy(),null);
    const distance=await p.evaluate(()=>MPChat.scrollRoot().scrollHeight-MPChat.scrollRoot().clientHeight-MPChat.scrollRoot().scrollTop);
    assert.ok(distance<4,'newest message anchored to the bottom: '+distance);
    const dmPill=p.locator('.dmx-pane>.dmx-head');
    assert.equal(await dmPill.locator('.dmx-head-avatars-stack').count(),0,'solo DM keeps its original avatar style');
    await profileFrom(dmPill.getByRole('button',{name:'View @mika profile'}),dmPill,true);
    await profileFrom(p.locator('[data-id="solo-msgs-real"] .chat-avatar-click'),dmPill);
    const powers=await p.evaluate(()=>{
      const own=document.createElement('span'), friend=document.createElement('span');
      MPChat.pwApply(own,'SKELETON_TEST',{sphere:1});
      MPChat.pwApply(friend,'mika',{sphere:1});
      return [own.classList.contains('pw-sphere'),friend.classList.contains('pw-sphere')];
    });
    assert.deepEqual(powers,[false,true],'stale Sphere snapshots respect the signed-in user’s equipped powers only');

    if(screenshots){await p.waitForTimeout(250);await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-loaded.png')});}
    await inboxBack();
    const revalidate=later();
    gates.set(solo.id,revalidate);
    await open('solo-msgs');
    assert.equal(await skeleton.locator('.dmx-skeleton-bubbles').count(),0,'cached reopen has no visible loading bubbles');
    await p.getByText('solo-msgs real message',{exact:true}).waitFor({state:'visible',timeout:35000}).catch(async e=>{console.error(await p.evaluate(()=>({route:location.href, journal:document.querySelector('#journal')?.className,head:document.querySelector('.dmx-pane .dmx-head-row')?.innerText, list:document.querySelector('.chat-msgs')?.className,busy:document.querySelector('.chat-msgs')?.getAttribute('aria-busy'),skeleton:document.querySelector('.dmx-history-skeleton')?.outerHTML,rows:[...document.querySelectorAll('.chat-msg')].map(el=>({dm:el.dataset.dm,visibility:getComputedStyle(el).visibility,display:getComputedStyle(el).display})),cur:window.MPDM?.state?.cur})));throw e;});
    await skeleton.waitFor({state:"detached"});
    revalidate.release();
    await inboxBack();
    await open('empty-msgs');
    await skeleton.waitFor();
    gates.get(empty.id).release();
    await skeleton.waitFor({state:'detached'});
    await inboxBack();
    await open('empty-msgs');
    await skeleton.waitFor({state:'detached'});
    await inboxBack();
    await open('error-msgs');
    await skeleton.waitFor();
    gates.get(bad.id).release();
    await home.waitFor();
    assert.equal(await skeleton.count(),0,'failed open clears skeleton');
    assert.equal(await p.locator('.dmx-open-proxy').count(),0,'failed open removes its preview');
    const editComposer=p.locator('#chat .chat-inputrow textarea, #chat .chat-inputrow input').first();
    await open('group-msgs');
    await editComposer.focus();
    await editComposer.press('Escape');
    assert.equal(await p.evaluate(()=>MPDM.target()),group.id,'Escape in the composer keeps the conversation open');
    await p.locator('.dmx-head [data-act="back"]').evaluate(el=>el.click());
    await home.waitFor();
    if (!reduce) {
      await open('group-msgs');
      await p.locator('.dmx-head [data-act="back"]').evaluate(el=>{
        el.click();
        const width=innerWidth, descriptor=Object.getOwnPropertyDescriptor(window,'innerWidth');
        Object.defineProperty(window,'innerWidth',{configurable:true,value:width+1});
        dispatchEvent(new Event('resize'));
        if(descriptor)Object.defineProperty(window,'innerWidth',descriptor);
        else delete window.innerWidth;
        dispatchEvent(new Event('resize'));
      });
      await home.waitFor({timeout:2500});
      assert.equal(await p.locator('.dmx-inbox[inert]').count(),0,'resize commits rather than cancelling the requested return');
    }
    console.log(engine,theme,'cold / stale / warm / empty / failure / Globe passed');
  } finally {gates.forEach(g=>g.release());await context.close();}
}
(async()=>{
  const server=http.createServer((request,response)=>{
    const pathname=new URL(request.url,'http://localhost').pathname;
    const file=path.join(dir,pathname==='/'?'index.html':pathname);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { response.writeHead(404).end(); return; }
    response.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
  browser=await (engine==='chromium'?chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}):webkit.launch());
  await run(browser,'light',false);await run(browser,'dark',true);
  } finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
