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
const user={username:'skeleton_test',numId:28,powers:[],badges:[]};
const make=(id, kind, ofs)=>({id,kind,title:kind==='group'?'Friends':'',members:[user,{username:'mika',numId:29}],lastTs:now+ofs});
const solo=make('solo-msgs','dm',3), group=make('group-msgs','group',2), empty=make('empty-msgs','dm',1), bad=make('error-msgs','group',0);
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
    const skeleton=p.locator('.dmx-history-skeleton');
    const busy=()=>p.locator('.chat-msgs').getAttribute('aria-busy');
    const open=(id)=>p.evaluate(id=>{const el=document.querySelector('[data-open="'+id+'"]'); if(!el?.isConnected)throw Error("Missing current inbox row: "+id); el.click();},id);
    const home=p.locator('#chat>.dmx-pane>.dmx-inbox');
    const inboxBack=async()=> {
      const state=await p.locator('.dmx-head [data-act="back"]').evaluate(el=>{
        el.click();
        const chat=document.querySelector('#chat');
        const inbox=chat.querySelector('.dmx-pane>.dmx-inbox');
        const animation=inbox?.getAnimations().find(a=>a.id==='dm-chat-return');
        const timing=animation?.effect.getTiming();
        return {visible:!!inbox&&!inbox.inert, current:MPDM.target(), ghost:!!chat.querySelector('.dmx-return-preview'), duration:timing?.duration??0, delay:timing?.delay??0};
      });
      assert.deepEqual(state,{visible:true,current:null,ghost:false,duration:reduce?0:236,delay:0});
      await home.waitFor();
    };
    // The shell can begin Globe history before the inbox opens. Let that
    // request complete rather than relying on the network abort clock here.
    gates.get('globe').release();
    await p.evaluate(()=>MPDM.open('room'));
    await p.getByText('Globe real message',{exact:true}).waitFor({state:'visible'});
    await skeleton.waitFor({state:"detached"});
    assert.equal(await busy(),null);
    await p.locator('.dmx-room-back').evaluate(el=>el.click());
    await p.locator('[data-open="solo-msgs"]').waitFor();
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const input=p.locator('[data-open="group-msgs"]');
    const hit=await input.boundingBox();
    await p.touchscreen.tap(hit.x+hit.width/2,hit.y+hit.height/2);
    const entry=await p.evaluate(()=>{
        const head=document.querySelector('.dmx-head-row'), list=document.querySelector('.chat-msgs');
        const timing=(el,id)=>{
          const effect=el?.getAnimations().find(a=>a.id===id)?.effect;
          return effect ? {duration:effect.getTiming().duration,delay:effect.getTiming().delay,
            opacity:Number(effect.getKeyframes()[0].opacity),scale:Number(effect.getKeyframes()[0].scale||1)} : null;
        };
        return {head:timing(head,'dm-chat-enter'),list:timing(list,'dm-chat-timeline'),
          active:MPDM.target()==='group-msgs', fixed:head && getComputedStyle(head.parentElement).position==='fixed'};
    });
    assert.deepEqual(entry,{active:true,fixed:true,head:reduce?null:{duration:256,delay:0,opacity:.52,scale:.95},
      list:reduce?null:{duration:256,delay:0,opacity:.62,scale:1}},'chat entry runs on tap without moving the fixed shell');
    await skeleton.waitFor({state:'visible'});
    assert.equal(await busy(),'true');
    assert.equal(await skeleton.getAttribute('aria-hidden'),'true');
    assert.equal(await p.locator('.chat-inputrow').isVisible(),true);
    assert.equal(await p.locator('.chat-inputrow textarea').isEnabled(),true);
    assert.equal(await p.locator('.chat-msgs').innerText(),'');
    const layout=skeleton.locator('.dmx-skeleton-bubbles');
    assert.equal(await layout.evaluate(e=>getComputedStyle(e).animationName),reduce?'none':'dmx-bubbles-appear, dmx-bubbles-wait');
    if (!reduce) {
      const sample=await layout.evaluate(e=>{
        const animations=e.getAnimations(), enter=animations.find(a=>a.animationName==='dmx-bubbles-appear');
        const wait=animations.find(a=>a.animationName==='dmx-bubbles-wait');
        return {delay:enter?.effect.getTiming().delay, cycles:wait?.effect.getTiming().iterations,
          keyframes:wait?.effect.getKeyframes().map(k=>Number(k.opacity))};
      });
      assert.equal(sample.delay,0,'entrance begins on the first frame');
      assert.equal(sample.cycles,Infinity,'pulse continues while history is pending');
      assert.deepEqual(sample.keyframes,[1,.58,1],'waiting pulse returns to full opacity smoothly');
    }
    assert.equal(await layout.evaluate(e=>getComputedStyle(e).transform),'none','placeholder geometry is never animated');
    assert.ok(await p.locator('.dmx-head-row').evaluate(e=>e.getAnimations().every(a=>!a.effect.getKeyframes().some(k=>k.translate||k.transform))), 'header stays in its fixed position');
    assert.ok(await p.locator('.chat-inputrow').evaluate(e=>e.getAnimations().every(a=>!a.effect.getKeyframes().some(k=>k.translate||k.transform))), 'composer stays in its fixed position');
    if(screenshots){await p.waitForTimeout(250);await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-skeleton.png')});}
    await inboxBack();
    await skeleton.waitFor({state:"detached"});
    assert.equal(await busy(),null);
    await open('solo-msgs');
    await skeleton.waitFor({state:'visible'});
    gates.get(group.id).release();
    await p.waitForTimeout(130);
    assert.equal(await busy(),'true','late previous chat must not clear this one');
    gates.get(solo.id).release();
    await p.getByText('solo-msgs real message',{exact:true}).waitFor({state:'visible',timeout:35000}).catch(async e=>{console.error(await p.evaluate(()=>({route:location.href, journal:document.querySelector('#journal')?.className,head:document.querySelector('.dmx-head-row')?.innerText, list:document.querySelector('.chat-msgs')?.className,busy:document.querySelector('.chat-msgs')?.getAttribute('aria-busy'),skeleton:document.querySelector('.dmx-history-skeleton')?.outerHTML,rows:[...document.querySelectorAll('.chat-msg')].map(el=>({dm:el.dataset.dm,visibility:getComputedStyle(el).visibility,display:getComputedStyle(el).display})),cur:window.MPDM?.state?.cur})));throw e;});
    await skeleton.waitFor({state:"detached"});
    assert.equal(await busy(),null);
    const distance=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight-scrollY);
    assert.ok(distance<4,'newest message anchored to the bottom: '+distance);
    if(screenshots){await p.waitForTimeout(250);await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-loaded.png')});}
    await inboxBack();
    const revalidate=later();
    gates.set(solo.id,revalidate);
    await open('solo-msgs');
    assert.equal(await skeleton.locator('.dmx-skeleton-bubbles').count(),0,'cached reopen has no visible loading bubbles');
    await p.getByText('solo-msgs real message',{exact:true}).waitFor({state:'visible',timeout:35000}).catch(async e=>{console.error(await p.evaluate(()=>({route:location.href, journal:document.querySelector('#journal')?.className,head:document.querySelector('.dmx-head-row')?.innerText, list:document.querySelector('.chat-msgs')?.className,busy:document.querySelector('.chat-msgs')?.getAttribute('aria-busy'),skeleton:document.querySelector('.dmx-history-skeleton')?.outerHTML,rows:[...document.querySelectorAll('.chat-msg')].map(el=>({dm:el.dataset.dm,visibility:getComputedStyle(el).visibility,display:getComputedStyle(el).display})),cur:window.MPDM?.state?.cur})));throw e;});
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
    await p.locator('.dmx-inbox').waitFor();
    assert.equal(await skeleton.count(),0,'failed open clears skeleton');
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
