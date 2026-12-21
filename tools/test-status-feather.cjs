// Full app shell with local fixture API and browser-emulated iOS safe areas.
const fs=require('fs'),path=require('path'),http=require('http'),{chromium,webkit,devices}=require('playwright'),assert=require('node:assert/strict');
const root=process.env.MP_ROOT||path.resolve(__dirname,'..');
const candidate=process.env.MP_INDEX||path.join(root,'index.html');
const boot=process.env.MP_BOOT||path.join(root,'js/boot-head.js');
const csp=fs.readFileSync(path.join(root,'_headers'),'utf8').match(/^  Content-Security-Policy: (.+)$/m)[1];
const engine=process.env.MP_ENGINE||'chromium';
const types={html:'text/html',css:'text/css',js:'application/javascript',svg:'image/svg+xml',webp:'image/webp',png:'image/png',woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',json:'application/json'};
const n=()=>Date.now(), me={username:'local_preview',numId:91,member:true}, friends=[{username:'studio',numId:92},{username:'nightshift',numId:93}];
const threads=friends.map((member,i)=>({id:'local-demo-'+i,kind:'dm',members:[me,member],lastTs:n()-60000*(i+1),lastText:i?'': 'Sample preview'}));
const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
function simulateInset(source,inset){return source.replace(/env\(safe-area-inset-top(?:,\s*[^)]*)?\)/g,inset+'px').replace(/env\(safe-area-inset-bottom(?:,\s*[^)]*)?\)/g,'34px');}
function getServer(inset){
 return http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'), name=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),f=path.join(root,name), ext=path.extname(f).slice(1);
 // WPE upgrades this local HTTP server's resources unless the fixture alone
 // omits upgrade-insecure-requests; keep production script/style rules intact.
 if(name==='index.html'){res.setHeader('content-type','text/html');res.setHeader('Content-Security-Policy',engine==='webkit'?csp.replace(/;\s*upgrade-insecure-requests(?=;|$)/,''):csp);return res.end(simulateInset(fs.readFileSync(candidate,'utf8'),inset));}
 if(name==='js/boot-head.js'){res.setHeader('content-type','text/javascript');return res.end(fs.readFileSync(boot));}
 if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.setHeader('content-type',types[ext]||'application/octet-stream');
 if(name==='js/rain.js'){
  // Use the actual renderer and palette. Only the local fixture asks it to
  // hold the same frame for both screenshots and to trigger a real bolt.
  const src=fs.readFileSync(root+'/src/js/rain.js','utf8')
   .replace('if (!scriptURL || !window.Worker || !cv.transferControlToOffscreen)', 'if (true)')
   .replace('    flash: function () { if (state && !state.reduced) trigger(t0); }','    fixtureShot: function (lightning) {\n      const reduced = state.reduced;\n      state.reduced = false;\n      nextFlash = Infinity;\n      for (let i=0;i<24;i++) draw(.023);\n      if (lightning) {\n        const saved = Math.random, random=[.68,.54,.13,.21]; \n        Math.random = () => random.length ? random.shift() : saved();\n        try { trigger(t0); draw(.026); } finally { Math.random = saved; }\n      }\n      state.reduced = reduced;\n    },\n    flash: function () { if (state && !state.reduced) trigger(t0); }')
   .replace('  window.MPRain = {', '  window.MPRain = { fixtureShot: function (lightning) { local?.fixtureShot(lightning); },');
  return res.end(src);
 }

 if(ext==='css'){
  // Approximate only the platform's env values. All assets and UI rendering remain the current checkout.
  res.end(simulateInset(fs.readFileSync(f,'utf8'),inset));return;
 }
 fs.createReadStream(f).pipe(res);
 });
}
async function contrast(p,shot,width,inset){return p.evaluate(async({data,width,inset})=>{
      const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();
      const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
      const ctx=c.getContext('2d');ctx.drawImage(i,0,0);
      const scale=i.width/width;
      const channel=c=>{c=c/255;return c<=0.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)};
      const sample=(x,y,w,h)=>{
       const {data}=ctx.getImageData(Math.floor(x*scale),Math.floor(y*scale),Math.floor(w*scale),Math.floor(h*scale));
       let min=22, max=0, av=0;
       for(let p=0;p<data.length;p+=4){const l=.2126*channel(data[p])+.7152*channel(data[p+1])+.0722*channel(data[p+2]);const ratio=1.05/(l+.05);min=Math.min(ratio,min);max=Math.max(ratio,max);av+=l;}
       return {min,max,av:av/(data.length/4)};
      };
      return {clock:sample(18,18,56,28),signal:sample(width-91,18,76,28),sky:sample(82,9,40,inset)};
    },{data:shot.toString('base64'),width,inset});
}
(async()=>{
 const b=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const [key,width,inset] of [['notch',390,47],['island',402,62]]){
  for(const [theme,mode] of [['dark','installed'],['light','installed'],['dark','browser'],['light','browser'],['dark','other-standalone']]){
  const server=getServer(inset);await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width,height:844},deviceScaleFactor:2,serviceWorkers:'block',colorScheme:theme,reducedMotion:'reduce'});
  try{
   await c.route(/^https:/,r=>{
    const url=new URL(r.request().url());
    if(url.hostname!=='api.misereperdue.com')return r.abort();
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    const d=url.pathname==='/api/dms'?{ok:true,threads}:url.pathname==='/api/dms/pinned'?{ok:true,pinned:[]}:{ok:true,user:me,messages:[],posts:[],users:[],ticket:'synthetic-fixture'};
    return r.fulfill({status:200,json:d,headers});
   });
   await c.addInitScript(({me,theme,mode})=>{
    Object.defineProperty(navigator,'standalone',{get:()=>mode==='installed'});
    if(mode==='other-standalone'){
      const mm=matchMedia.bind(window);window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:true}:mm(q);
    }
    localStorage.setItem('chat_token','test-only');
    localStorage.setItem('mp_theme',theme);
    localStorage.setItem('mp-last-view','journal');
    sessionStorage.setItem('mp-splash-shown','1');
    sessionStorage.setItem('rc_later','1');
    class Socket{
      constructor(){this.readyState=1;this.events={};setTimeout(()=>{const data=JSON.stringify({t:'hello',you:me,online:2,messages:[],caps:{chatReply:1}});this.onmessage?.({data});for(const fn of this.events.message||[])fn({data})},90)}
      send(){} close(){} addEventListener(event,fn){(this.events[event]||=[]).push(fn)}
    }
    Socket.OPEN=1;window.WebSocket=Socket;
    // Repeatable capture; no production changes.
    let seed=193; Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
   },{me,theme,mode});
   const p=await c.newPage();p.on('pageerror',e=>console.log('page error',e.message));
   await p.goto('http://127.0.0.1:'+server.address().port+'/#chat',{waitUntil:'domcontentloaded'});
   await p.getByRole('heading',{name:'Chats',exact:true}).waitFor({timeout:14000});
   await p.locator('.dmx-chats-wordmark[data-art-ready]').waitFor({state:'attached',timeout:14000});
   await p.locator('html.mp-loading,html.mp-show-splash').waitFor({state:'detached',timeout:12000});
   await p.waitForTimeout(450);
   await p.evaluate(()=>MPRain.fixtureShot(false));
   const status=()=>p.locator('#mp-status-fade').evaluate(el=>{
      const s=getComputedStyle(el),r=el.getBoundingClientRect();
      return {bg:s.backgroundImage,color:s.backgroundColor,position:s.position,pointer:s.pointerEvents,z:s.zIndex,top:r.top,left:r.left,width:r.width,height:r.height};
   });
   const calc=()=>p.evaluate(()=>{
      const box=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
      const button=document.querySelector('.dmx-inbox-h .dmx-new');
      const b=button.getBoundingClientRect();
      return {heading:box(document.querySelector('.dmx-inbox-h')),button:box(button),hero:box(document.querySelector('.hero-rain')),
       scroll:scrollY,bodyHeight:document.scrollingElement.scrollHeight,
       hit:document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)?.closest('button')===button,
       meta:document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content,
       cover:document.querySelector('meta[name=viewport]').content.includes('viewport-fit=cover')};
   });
   const current=await status(), geometry=await calc();
   const installedDark=mode==='installed'&&theme==='dark';
   assert.equal(current.height,inset+(installedDark?53:8),key+' '+theme+' '+mode+' status overlay height');
   assert.equal(current.pointer,'none');assert.equal(current.z,'46');assert.equal(current.position,'fixed');
   assert.equal(current.top,0);assert.equal(current.left,0);assert.equal(current.width,width);
   assert.ok(current.color==='rgba(0, 0, 0, 0)'||current.color==='transparent','no opaque status color');
   assert.equal(geometry.meta,'black-translucent');assert.equal(geometry.cover,true);assert.equal(geometry.hit,true);
   if(installedDark)assert.match(current.bg,/0[.]46.*0[.]29.*0[.]13.*0[.]035/);
   const folder=process.env.MP_SHOTS;
   const name=key+'-'+theme+'-'+mode;
   const shot=await p.screenshot({...(folder?{path:path.join(folder,name+'.png')}:{}),clip:{x:0,y:0,width,height:275}});
   if(installedDark){
    const stats=await contrast(p,shot,width,inset);
    assert.ok(stats.clock.min>4.5&&stats.signal.min>4.5,'white status glyph contrast on sampled dark sky');
    await p.evaluate(()=>document.documentElement.classList.remove('mp-ios-installed'));
    assert.equal((await status()).height,inset+8);
    const fallbackGeometry=await calc();
    assert.deepEqual(fallbackGeometry,geometry,'safe area, visual header position and touch target unchanged');
    await p.evaluate(()=>document.documentElement.classList.add('mp-ios-installed'));
    console.log(name,'contrast',stats.clock.min.toFixed(1),stats.signal.min.toFixed(1),'unchanged geometry + hit target');
   }else{
    assert.match(current.bg,/62%/,'browser/default gradient unchanged');
    console.log(name,'existing tint unchanged');
   }
   if(mode==='installed'){
    await p.evaluate(()=>location.hash='#globe');
    await p.locator('#forum.on .gl-nav').first().waitFor({timeout:12000});
    const globeGeometry=await p.locator('#forum.on .gl-nav').first().boundingBox();
    assert.ok(globeGeometry.y>=inset,'Globe controls remain below unsafe area');
    if(installedDark){
     await p.evaluate(()=>MPRain.fixtureShot(true));
     await p.screenshot({...(folder?{path:path.join(folder,key+'-globe-bolt.png')}:{}),clip:{x:0,y:0,width,height:205}});
     await p.evaluate(()=>document.documentElement.classList.remove('mp-ios-installed'));
     assert.deepEqual(await p.locator('#forum.on .gl-nav').first().boundingBox(),globeGeometry);
     await p.evaluate(()=>document.documentElement.classList.add('mp-ios-installed'));
    }
    await p.evaluate(()=>location.hash='#shop');
    await p.locator('#shop.on #shop-grid').waitFor({timeout:12000});
    assert.ok(await p.locator('#shop.on #shop-grid').isVisible(),'Shop still opens with veil active');
    await p.evaluate(()=>{
     const shop=document.querySelector('#shop.on'), card=document.createElement('div');
     card.innerHTML='<strong>Sample Shop text</strong>';card.style.cssText='font-size:32px;color:white;min-height:1600px;';
     shop.prepend(card);
    });
    const headingTop=await p.getByText('Sample Shop text').evaluate(el=>el.getBoundingClientRect().top);
    for(const y of [Math.max(44,headingTop-20),160,240]){
     await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);
     await p.waitForTimeout(90);
     assert.ok(await p.evaluate(()=>scrollY>0),'Shop scrolls with veil active');
     if(installedDark){
      await p.waitForFunction(()=>document.documentElement.classList.contains('mp-status-over-content'));
      assert.match((await status()).bg,/0[.]94.*0[.]93.*0[.]79.*0[.]24/);
      const scrollShot=await p.screenshot({...(folder?{path:path.join(folder,key+'-shop-scroll-'+Math.round(y)+'.png')}:{}),clip:{x:0,y:0,width,height:200}});
      const scrolled=await contrast(p,scrollShot,width,inset);
      assert.ok(scrolled.clock.min>=4.5&&scrolled.signal.min>=4.5,'white native controls keep contrast over scrolled content');
      console.log(name,'scrolled contrast at',Math.round(y),scrolled.clock.min.toFixed(1),scrolled.signal.min.toFixed(1));
     }
    }
    if(installedDark){
     await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
     await p.waitForFunction(()=>!document.documentElement.classList.contains('mp-status-over-content'));
     assert.match((await status()).bg,/0[.]46.*0[.]29.*0[.]13.*0[.]035/,'approved feather returns at top');
     await p.evaluate(()=>document.documentElement.classList.add('mp-kb'));
     assert.equal((await status()).height,inset+8,'keyboard retains original status treatment');
    }
   }
  }finally{await c.close();server.close();}
 }}
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
