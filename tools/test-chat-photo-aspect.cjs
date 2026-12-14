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
    await p.locator('.dmx-room-back').evaluate(el=>el.click());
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
