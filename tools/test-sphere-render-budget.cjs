// Run with node tools/test-sphere-render-budget.cjs [chromium|webkit]. Uses the
// shipped orb video and CSS in a synthetic document; standalone/visibility flags
// are simulated, not a physical iPhone or an installed web app.
const {chromium,webkit,devices}=require(process.env.MP_PLAYWRIGHT||'playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=process.env.MP_SPHERE_ROOT||path.join(__dirname,'..'), candidate=process.env.MP_SPHERE_SOURCE||root+'/src/js/sphere-orb.js';
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/site.css'){res.setHeader('Content-Type','text/css');return res.end(fs.readFileSync(root+'/css/site.css'));}
  if(url.pathname.endsWith('sphere-glass.webp')){res.setHeader('Content-Type','image/webp');return fs.createReadStream(root+'/img/powers/sphere-glass.webp').pipe(res);}
  if(url.pathname==='/sphere.js'){res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync(candidate));}
  if(url.pathname.match(/sphere-orb\.(webm|mp4)$/)){
    const ext=url.pathname.endsWith('.webm')?'webm':'mp4',f=root+'/img/powers/sphere-orb.'+ext,size=fs.statSync(f).size,r=/bytes=(\d+)-(\d*)/.exec(req.headers.range||'');
    const start=r?Number(r[1]):0,end=r?Math.min(r[2]?Number(r[2]):size-1,size-1):size-1;
    const h={'content-type':'video/'+ext,'accept-ranges':'bytes','content-length':end-start+1};
    if(r)h['content-range']='bytes '+start+'-'+end+'/'+size;
    res.writeHead(r?206:200,h); return fs.createReadStream(f,{start,end}).pipe(res);
  }
  res.setHeader('Content-Type','text/html');
  res.end('<!doctype html><meta name=viewport content="width=device-width, initial-scale=1"><link rel=stylesheet href=/site.css><style>body{height:3200px}.chat-avatar-wrap{position:relative;width:28px;height:28px}canvas.mp-sph-cv{position:absolute;inset:0;width:100%;height:100%}</style><main id="main"></main><script src="/sphere.js" defer></script>');
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const url='http://127.0.0.1:'+server.address().port, wk=process.argv[2]==='webkit';
 const browser=await (wk?webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}));
 try {
  const ctx=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},deviceScaleFactor:3});
  await ctx.addInitScript(()=>{
   const native=CanvasRenderingContext2D.prototype.getImageData;
   window.frameStats={pixels:0,frames:0,time:0}; window.__queries=[];
   CanvasRenderingContext2D.prototype.getImageData=function(...p){const t=performance.now(),v=native.apply(this,p);frameStats.frames++;frameStats.pixels+=p[2]*p[3];frameStats.time+=performance.now()-t;return v};
   let query=document.querySelectorAll; document.querySelectorAll=function(s){if(s.includes('pw-sphere')||s.includes('mp-sph-cv'))window.__queries.push(s);return query.call(this,s)};
   Object.defineProperty(navigator,'standalone',{get:()=>true}); Object.defineProperty(document,'hidden',{get:()=>window.__hidden===true});
  });
  const page=await ctx.newPage();
  const media=new Set, errors=[];
  page.on('request',r=>{if(r.url().includes('/sphere-orb.'))media.add(r.url())});page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.evaluate(theme=>document.documentElement.setAttribute('data-theme',theme),process.env.MP_THEME||'dark');await page.waitForTimeout(450);
  const snapshot=()=>page.evaluate(()=>({video:document.querySelectorAll('video').length,playing:!!document.querySelector('video:not([data-mock])')&&!document.querySelector('video').paused,frames:frameStats.frames,pixels:frameStats.pixels,queries:__queries.length}));
  const cold=await snapshot(), coldReq=media.size;
  await page.evaluate(async ()=>{for(let i=0;i<12;i++){const el=document.createElement('div');el.className='chat-msg';el.innerHTML='<div class="chat-avatar-wrap"></div>';document.querySelector('main').append(el);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}});
  const nonSphere=await snapshot();
  await page.evaluate(()=>{const el=document.createElement('div');el.className='chat-msg pw-sphere';el.innerHTML='<div class="chat-avatar-wrap"></div>';el.style.marginTop='2000px';document.querySelector('main').append(el)});
  await page.waitForTimeout(220); const offscreen=await snapshot(), offscreenReq=media.size;
  await page.evaluate(()=>{const orb=document.querySelector('.pw-sphere');orb.style.marginTop='';});
  const still=await page.locator('.chat-avatar-wrap').last().evaluate(el=>getComputedStyle(el,'::before').backgroundImage);
  assert.match(still,/sphere-glass[.]webp/,'still image remains until the first decoded frame');
  await page.locator('.mp-sph-cv.is-live').waitFor({timeout:5000});
  await page.waitForTimeout(600);const visible=await snapshot();
  await page.evaluate(()=>{window.__hidden=true;document.dispatchEvent(new Event('visibilitychange'));const el=document.querySelector('.pw-sphere');el.remove();setTimeout(()=>document.querySelector('main').append(el),60)});
  await page.waitForTimeout(260);const hidden=await snapshot();
  await page.evaluate(()=>{window.__hidden=false;document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForTimeout(300);const returned=await snapshot();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches && document.querySelector('video').paused);
  const reduced=await snapshot();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(frames=>!document.querySelector('video').paused && frameStats.frames>frames,reduced.frames);
  const unReduced=await snapshot();
  await page.evaluate(()=>window.scrollTo(0,1600));
  await page.waitForTimeout(250);const scrolledAway=await snapshot();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.waitForTimeout(250);const scrolledBack=await snapshot();
  await page.evaluate(()=>{const host=document.createElement('div');host.className='mpd-me pw-sphere';host.innerHTML='<div class="chat-avatar-wrap" style="width:84px;height:84px"></div>';document.querySelector('main').prepend(host)});
  await page.locator('.mpd-me .mp-sph-cv.is-live').waitFor({timeout:5000});
  const profileBackbuffer=await page.locator('.mpd-me .mp-sph-cv').evaluate(el=>el.width);
  const withProfile=await snapshot();
  await page.waitForTimeout(250);const profile=await snapshot();
  await page.evaluate(()=>document.querySelectorAll('.pw-sphere').forEach(el=>el.remove()));
  await page.waitForTimeout(220);const removed=await snapshot();
  console.log(JSON.stringify({engine:wk?'webkit':'chromium',standalone:await page.evaluate(()=>navigator.standalone),cold,coldReq,nonSphere,offscreen,offscreenReq,visible,hidden,returned,reduced,unReduced,scrolledAway,scrolledBack,withProfile,profile,profileBackbuffer,removed,errors}));
  assert.equal(cold.video,0,'ordinary launch must not preload Sphere media');
  assert.equal(coldReq,0);assert.equal(offscreen.video,0);assert.equal(offscreenReq,0);
  assert.equal(nonSphere.queries,cold.queries,'adding ordinary avatars must not trigger Sphere scans');
  assert.ok(visible.frames>0 && visible.pixels/visible.frames<=128**2,'tiny avatars must not process a 256px video buffer');
  assert.equal(hidden.playing,false,'a hidden document must not restart a visible orb');
  assert.ok(returned.playing&&returned.frames>hidden.frames);
  assert.equal(reduced.playing,false);
  assert.ok(unReduced.playing&&unReduced.frames>reduced.frames);
  assert.equal(scrolledAway.playing,false);
  assert.ok(scrolledBack.playing && scrolledBack.frames > scrolledAway.frames);
  assert.equal(profileBackbuffer,252);
  assert.equal((profile.pixels-withProfile.pixels)/(profile.frames-withProfile.frames),256**2);
  assert.equal(removed.playing,false);assert.deepEqual(errors,[]);
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
