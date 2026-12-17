// Delayed photo bytes: exact Globe and DM sizing and stack keyboard cycling in the real app.
// Run with Playwright installed: node tools/test-chat-photo-aspect.cjs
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
const picture={id:'fixtureimage',kind:'image',width:120,height:240};
const svg=(w,h)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#494ca2"/></svg>`;
const dmPicture={id:'fixturedmimage',kind:'image',width:240,height:120};
const solo=make('solo-msgs','dm',3), group=make('group-msgs','group',2), empty=make('empty-msgs','dm',1), bad=make('error-msgs','group',0);
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
const later=()=>{let release;const pending=new Promise(r=>release=r);return {pending,release};};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
async function run(browser, theme, reduce){
  const img=later(), dmImg=later();
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:reduce?'reduce':'no-preference',serviceWorkers:'block'});
  const gates=new Map([['globe',later()],... [solo,group,empty,bad].map(t=>[t.id,later()])]);
  try{
    const p=await context.newPage();
    p.setDefaultTimeout(45000);
    await context.route(/^https:/,async r=>{
      const location=new URL(r.request().url());
      if(location.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
      const ans=o=>r.fulfill({status:200,headers,json:o});
      const url=location.pathname;
      if(url==='/api/media/fixtureimage'){await img.pending;return r.fulfill({status:200,contentType:'image/svg+xml',body:svg(120,240)});}
      if(url==='/api/media/fixturedmimage'){await dmImg.pending;return r.fulfill({status:200,contentType:'image/svg+xml',body:svg(240,120)});}
      if(url==='/api/media/fixturevideo')return r.fulfill({status:200,contentType:'video/mp4',body:fs.readFileSync(path.join(dir,'video/globe-banner.mp4'))});
      if(url==='/api/me')return ans({ok:true,user});
      if(url==='/api/dms')return ans({ok:true,threads:[solo,group,empty,bad]});
      const t=[solo,group,empty,bad].find(x=>url==='/api/dms/'+x.id || url==='/api/dms/'+x.id+'/messages');
      if(t){await gates.get(t.id).pending;return ans(t===bad?{ok:false,error:'not found'}:{ok:true,thread:t,messages:t===empty?[]:[{id:t.id+'-real',user:'mika',text:'',media:dmPicture,ts:now}]});}
      if(url==='/api/messages'){await gates.get('globe').pending;return ans({ok:true,messages:[{id:'globe-real',user:'mika',text:'Globe real message',ts:now},{id:'globe-image',user:'mika',text:'',media:picture,ts:now+1}]});}
      return ans({ok:true,user,ticket:'fake',threads:[],users:[],posts:[],messages:[]});
    });
    await p.addInitScript(theme=>{
      localStorage.setItem('chat_token','skeleton-test-token');
      localStorage.setItem('mp_theme',theme);sessionStorage.setItem('mp-splash-shown','1');
      class Socket{constructor(){this.readyState=1;}send(){}close(){}addEventListener(){}}
      Socket.OPEN=1;window.WebSocket=Socket;
    },theme);
    await p.goto(base+'/#journal',{waitUntil:'commit'});
    await p.locator('[data-open="solo-msgs"]').waitFor({timeout:60000});
    console.log(engine,theme,'inbox ready');
    await p.locator('.dmx-globe-row').evaluate(el=>el.click());
    gates.get('globe').release();
    const photo=p.locator('.chat-photo-card img[src*="fixtureimage"]');
    await photo.waitFor({state:'visible'});
    const before=await photo.boundingBox();
    assert.ok(Math.abs(before.width/before.height-0.5)<.01);
    assert.equal(await photo.evaluate(n=>n.naturalWidth),0);
    img.release();
    await p.waitForFunction(()=>document.querySelector('.chat-photo-card img[src*="fixtureimage"]')?.naturalWidth===120);
    const after=await photo.boundingBox();
    assert.deepEqual([after.width,after.height],[before.width,before.height]);
    if(screenshots)await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-photo-original.png')});
    const frameInset=await photo.evaluate(n=>n.getBoundingClientRect().left-n.parentNode.getBoundingClientRect().left);
    assert.ok(Math.abs(frameInset-4)<1);
    const globeAligned=await photo.evaluate(n=>{
      const b=document.querySelector('[data-id="globe-real"] .chat-bubble');
      return Math.abs(b.getBoundingClientRect().left-n.parentNode.getBoundingClientRect().left)<1;
    });
    assert.ok(globeAligned,'Globe photo shares left sender gutter');
    await p.locator('.dmx-room-back').evaluate(el=>el.click());
    await p.waitForFunction(()=>MPDM.state.mode==='dms'&&!MPDM.target()&&document.querySelector('.dmx-inbox:not([inert]) [data-open="solo-msgs"]'));
    await p.locator('[data-open="solo-msgs"]').evaluate(el=>el.click());
    gates.get('solo-msgs').release();
    const dmPhoto=p.locator('.chat-photo-card img[src*="fixturedmimage"]');
    await dmPhoto.waitFor({state:'visible'});
    const beforeDm=await dmPhoto.boundingBox();
    assert.ok(Math.abs(beforeDm.width/beforeDm.height-2)<.01);
    assert.equal(await dmPhoto.evaluate(n=>n.naturalWidth),0);
    dmImg.release();
    await p.waitForFunction(()=>document.querySelector('.chat-photo-card img[src*="fixturedmimage"]')?.naturalWidth===240);
    const afterDm=await dmPhoto.boundingBox();
    assert.deepEqual([afterDm.width,afterDm.height],[beforeDm.width,beforeDm.height]);
    await p.evaluate(({pic,ts})=>MPChat.dmIngest('solo-msgs',[{id:'stack-photo',user:'mika',media:pic,ts}]),{pic:picture,ts:now+100});
    const front=p.locator('.chat-photo-stacked[data-pos="0"] .chat-photo-card');
    await front.waitFor();
    assert.equal(await front.locator('img').evaluate(n=>getComputedStyle(n).objectFit),'contain');
    assert.match(await front.getAttribute('aria-label'), /1 of 2/);
    await front.evaluate(e=>e.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})));
    assert.match(await front.getAttribute('aria-label'), /2 of 2/);
    assert.equal(await front.locator('img').evaluate(n=>getComputedStyle(n).objectFit),'contain');
    await p.waitForFunction(()=>getComputedStyle(document.querySelector('.chat-photo-stacked[data-pos="0"] .chat-photo-card')).transform==='none');
    const stack=await front.evaluate(n=>{const a=n.getBoundingClientRect(),b=n.firstElementChild.getBoundingClientRect();return {inset:a.width-b.width,ratio:b.width/b.height,fit:getComputedStyle(n.firstElementChild).objectFit};});
    assert.ok(Math.abs(stack.inset-8)<1 && Math.abs(stack.ratio-0.5)<.01 && stack.fit==='contain', JSON.stringify(stack));
    await p.evaluate(({pic,ts})=>MPChat.dmIngest('solo-msgs',[
      {id:'mine-caption',user:'skeleton_test',text:'Here’s the portrait',media:pic,ts},
      {id:'mine-video',user:'skeleton_test',media:{id:'fixturevideo',kind:'video'},ts:ts+10}
    ]),{pic:picture,ts:now+500});
    const video=p.locator('[data-id="mine-video"] .chat-photo-card');
    await video.waitFor();
    assert.equal(await video.getAttribute('aria-label'),'Play video');
    assert.equal(await video.locator('video').evaluate(n=>getComputedStyle(n).objectFit),'contain');
    assert.deepEqual(await video.evaluate(n=>{
      const css=getComputedStyle(n,'::after');
      const atCenter=(v,size)=>v==='50%' || Math.abs(parseFloat(v)-size/2)<1;
      return [atCenter(css.left,n.clientWidth),atCenter(css.top,n.clientHeight),css.backgroundPosition,css.width,css.height,css.marginLeft,css.marginTop];
    }),[true,true,'50% 50%','40px','40px','-20px','-20px'],'video play circle and glyph are centered');
    const videoAndPhoto=await video.evaluate(n=>{
      const photo=document.querySelector('[data-id="mine-caption"] .chat-photo-card');
      const caption=document.querySelector('[data-id="mine-caption"] .chat-bubble');
      return [n,photo,caption].map(el=>el.getBoundingClientRect().right);
    });
    assert.ok(videoAndPhoto.every(x=>Math.abs(x-videoAndPhoto[0])<1),'mine: video, photo, and caption share right sender gutter');
    await p.evaluate(()=>document.activeElement?.blur());
    if(screenshots)await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-chat-media-bubbles.png')});
    const row=p.locator('[data-id="mine-caption"]');
    await row.scrollIntoViewIfNeeded();
    await row.focus();
    await p.keyboard.press('Shift+F10');
    const picker=p.locator('.chat-react-picker');
    await picker.waitFor();
    await p.waitForFunction(()=>document.querySelector('.chat-react-picker')?.getBoundingClientRect().height > 41.95);
    const pb=await picker.boundingBox();
    assert.ok(Math.abs(pb.height-42)<.1,'compact reaction pill');
    assert.ok(Math.abs(pb.width-166)<.2,'compact reaction pill with delete');
    assert.equal(await picker.getByRole('button',{name:'Delete message'}).count(),1);
    assert.equal(await p.locator('.chat-react-shade path').count(),1,'no extra bubble outline');
    const clipping=await row.locator('.chat-bubble').evaluate(el=>{
      const b=el.getBoundingClientRect(), shade=document.querySelector('.chat-react-shade path');
      const css=getComputedStyle(el);
      const inset=radius=>Math.min(b.height/2,b.width/2,parseFloat(radius)||0)*.32;
      const tl=inset(css.borderTopLeftRadius),tr=inset(css.borderTopRightRadius),bl=inset(css.borderBottomLeftRadius),br=inset(css.borderBottomRightRadius);
      return [[b.left+tl,b.top+tl],[b.right-tr,b.top+tr],[b.left+bl,b.bottom-bl],[b.right-br,b.bottom-br]].some(([x,y])=>shade.isPointInFill(new DOMPoint(x,y)));
    });
    assert.equal(clipping,false,'dim overlay leaves all four bubble corners untouched');
    if(screenshots)await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-reaction-pill.png')});
    await p.keyboard.press('Escape');
    await picker.waitFor({state:'detached'});
    console.log(engine, theme, 'Globe portrait + DM landscape preserve size', before.width, before.height, beforeDm.width, beforeDm.height);
  } finally {img.release();dmImg.release();gates.forEach(g=>g.release());await context.close();}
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
