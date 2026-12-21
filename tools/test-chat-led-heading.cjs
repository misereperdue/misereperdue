// Test the Chats LED wordmark from the installed mobile app route, with no real accounts.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {webkit,chromium,devices}=require('playwright');
const engine=process.env.MP_ENGINE||'webkit';
const app=path.join(__dirname,'..');
const ct={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json'};
const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
const me={username:'launch_demo',numId:91,member:true};
const member={username:'demo_friend',numId:92};
const threads=[{id:'launch-test',kind:'dm',members:[me,member],lastTs:0}];
async function run(browser,base,theme,reduced,width,standalone=true){
  const ctx=await browser.newContext({...devices['iPhone 13'],viewport:{width,height:844},
    serviceWorkers:'block',colorScheme:theme,reducedMotion:reduced});
  try{
    await ctx.route(/^https:/,r=>{
      const url=new URL(r.request().url());
      if(url.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
      const data=url.pathname==='/api/dms'?{ok:true,threads}:url.pathname==='/api/dms/launch-test/messages'?{ok:true,thread:threads[0],messages:[]}:{ok:true,user:me,messages:[],posts:[],users:[],ticket:'test'};
      return r.fulfill({status:200,json:data,headers});
    });
    const page=await ctx.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({theme,standalone})=>{
      Object.defineProperty(navigator,'standalone',{get:()=>standalone});
      localStorage.setItem('chat_token','test-only');
      localStorage.setItem('mp-last-view','journal');
      const apply=()=>document.documentElement.dataset.theme=theme;
      document.addEventListener('mp-first-paint',apply,{once:true});
      class Socket{constructor(){this.readyState=1;}send(){}close(){}addEventListener(){}}
      Socket.OPEN=1;window.WebSocket=Socket;
      if (standalone) {
        const NativeObserver = window.IntersectionObserver;
        window.IntersectionObserver = class extends NativeObserver {
          observe(element) { if (!element.matches('.dmx-chats-wordmark')) super.observe(element); }
        };
      }
    },{theme,standalone});
    const art=page.waitForResponse(r=>r.url().endsWith('/img/chats-led-v8.svg'),{timeout:12000}).catch(()=>null);
    await page.goto(base+'/#chat',{waitUntil:'domcontentloaded'});
    const h=page.getByRole('heading',{name:'Chats',exact:true});
    await h.waitFor({timeout:12000});
    await page.waitForFunction(()=>document.querySelector('.dmx-chats-wordmark')?.hasAttribute('data-art-ready'),null,{timeout:12000});
    const header=await h.evaluate(el=>{
      const art=el.querySelector('.dmx-chats-wordmark');
      return {groups:art?.querySelectorAll('use').length||0, width:art?.getBoundingClientRect().width||0,
        height:el.closest('.dmx-inbox-h').getBoundingClientRect().height, artHidden:art?.getAttribute('aria-hidden'),
        artPointer:art&&getComputedStyle(art).pointerEvents,
        newAfter:el.closest('.dmx-inbox-h').querySelector('.dmx-new').getBoundingClientRect().left>el.getBoundingClientRect().right};
    });
    assert.ok(header.groups===5,'the Chats heading renders the static dot base plus four overlapping highlights');
    assert.ok(Math.abs(header.width-112)<=.5 && header.height===52 && header.newAfter,JSON.stringify(header));
    assert.equal(header.artHidden,'true');
    assert.equal(header.artPointer,'none');
    const halo=await page.locator('.dmx-chats-base').evaluate(el=>{const s=getComputedStyle(el,'::before');return {background:s.backgroundImage,opacity:+s.opacity};});
    assert.match(halo.background,/radial-gradient/,'the bounded optical bloom renders from the HTML layer');
    assert.equal(halo.opacity,theme==='dark'?.91:.23);
    const response=await art;
    assert.ok(response?.ok(),'wordmark SVG loads from this origin');
    const source=await response.text();
    assert.match(source, /<radialGradient id="bead-reflection" cx="[.]3[0-9]" cy="[.]2[0-9]"/,'a shared upper-left reflection shapes the moving beads');
    assert.equal((source.match(/fill="url\(#bead-reflection\)"/g)||[]).length,4,'the reflection is baked into the four existing sweep bands');
    const baseDots=source.match(/<g id="base">([\s\S]*?)<\/g>/)?.[1]||'';
    const dots=baseDots.match(/<circle\b/g)||[];
    assert.equal(dots.length,548,'the Chats heading uses the luminous bead artwork');
    const beads=Array.from(baseDots.matchAll(/cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g),m=>m.slice(1).map(Number));
    assert.ok(beads.length===548 && Math.max(...beads.map(c=>c[2]))>9.8,'individual beads are larger than the previous artwork');
    const glyphs=new Map(beads.map(([x,y,r])=>[x+','+y,r]));
    const bands=Array.from(source.matchAll(/<g id="phase-\d">([\s\S]*?)<\/g>/g),g=>
      Array.from(g[1].matchAll(/cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g),m=>m.slice(1).map(Number)));
    assert.equal(bands.length,4);
    let peak=new Map();
    for (const band of bands) for(const [x,y,r] of band) {
      const key=x+','+y, start=glyphs.get(key);
      assert.ok(start && r>=start && r<=start*1.146+.01,'growing beads keep their center and stay capped');
      peak.set(key,Math.max(peak.get(key)||0,r));
    }
    const centers=bands.map(b=>b.reduce((s,[x])=>s+x,0)/b.length);
    assert.ok(centers.slice(1).every((x,i)=>x-centers[i]>200),'the highlights are ordered from left to right');
    assert.ok(beads.filter(([x,y,r])=>(peak.get(x+','+y)||0)>r*1.04).length>380,'most dots grow optically with the light');
    let peakGap=Infinity;
    for(let i=0;i<beads.length;i++)for(let j=0;j<i;j++){const a=beads[i],b=beads[j];peakGap=Math.min(peakGap,Math.hypot(a[0]-b[0],a[1]-b[1])-(peak.get(a[0]+','+a[1])||a[2])-(peak.get(b[0]+','+b[1])||b[2]));}
    assert.ok(peakGap>1,'bright beads remain separate');
    let gap=Infinity;
    for(let i=0;i<beads.length;i++)for(let j=0;j<i;j++){const a=beads[i],b=beads[j];gap=Math.min(gap,Math.hypot(a[0]-b[0],a[1]-b[1])-a[2]-b[2]);}
    assert.ok(gap>1.5,'bead boundaries stay separate at the title’s original scale');
    const phase=page.locator('.dmx-chats-phase').first();
    assert.ok(await phase.evaluate(el=>el.querySelector('use').getBBox().width>100),'the external SVG paints real dot geometry');
    await page.waitForFunction(()=>document.querySelector('.dmx-chats-wordmark')?.hasAttribute('data-visible'));
    const read=()=>phase.evaluate(el=>{const s=getComputedStyle(el);return {fill:getComputedStyle(el.querySelector('use')).fill,motion:s.animationName,state:s.animationPlayState,opacity:+s.opacity};});
    if(reduced!=='reduce' && !standalone)assert.deepEqual(await page.locator('.dmx-chats-phase').evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el);return [parseFloat(s.animationDelay),parseFloat(s.animationDuration)];})),[[-.68,4.4],[0,4.4],[-3.72,4.4],[-3.04,4.4]]);
    if (standalone && reduced!=='reduce') await page.evaluate(()=>document.documentElement.classList.add('mp-ios-scroll'));
    if(reduced!=='reduce')await page.waitForFunction(standalone=>{
      const phase=document.querySelector('.dmx-chats-phase');
      if (standalone) return phase.parentElement.hasAttribute('data-direct-pulse') && !!phase.style.opacity;
      return getComputedStyle(phase).animationPlayState==='running' && phase.getAnimations()[0]?.currentTime>30;
    },standalone,{timeout:14000});
    const one=await read();
    assert.equal(one.fill,theme==='dark'?'rgb(255, 255, 255)':'rgb(10, 18, 48)');
    if(reduced==='reduce'){await page.waitForTimeout(500);assert.equal(one.motion,'none');assert.equal((await read()).opacity,0);assert.equal(await page.locator('.dmx-chats-base').evaluate(el=>+getComputedStyle(el).opacity),1);}
    else {
      if(standalone) assert.equal(one.motion,'none');
      else assert.equal(one.state,'running');
      await page.waitForFunction(initial=>Math.abs(+getComputedStyle(document.querySelector('.dmx-chats-phase')).opacity-initial)>.045,one.opacity,{timeout:7000});
    }
    if (standalone && reduced!=='reduce') await page.evaluate(()=>document.documentElement.classList.remove('mp-ios-scroll'));
    if (process.env.MP_LED_SHOTS) {
      const crop=page.locator('.dmx-inbox-h');
      await page.addStyleTag({content:'.dmx-inbox-h{background:var(--bg)}'});
      await crop.screenshot({path:process.env.MP_LED_SHOTS+(standalone?'':'-tab')+'-'+theme+(reduced==='reduce'?'-reduced':'')+'.png'});
      if (reduced!=='reduce') {
        const before=await read();
        await page.waitForFunction(initial=>Math.abs(+getComputedStyle(document.querySelector('.dmx-chats-phase')).opacity-initial)>.08,before.opacity,{timeout:7000});
        await crop.screenshot({path:process.env.MP_LED_SHOTS+(standalone?'':'-tab')+'-'+theme+(reduced==='reduce'?'-reduced':'')+'-later.png'});
      }
    }
    await page.evaluate(()=>{
      document.querySelector('.dmx-inbox').style.minHeight='2000px';
      window.scrollTo(0,650);
    });
    await page.waitForFunction(()=>!document.querySelector('.dmx-chats-wordmark').hasAttribute('data-visible'));
    if(reduced!=='reduce' && !standalone)assert.equal((await read()).state,'paused');
    if(reduced!=='reduce' && standalone) {
      const offscreen=await read();
      await page.waitForTimeout(250);
      assert.equal((await read()).opacity,offscreen.opacity,'offscreen direct paint stops');
    }
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForFunction(()=>document.querySelector('.dmx-chats-wordmark').hasAttribute('data-visible'));
    if (standalone && reduced!=='reduce') {
      await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
      await page.waitForFunction(()=>!document.querySelector('.dmx-chats-wordmark').hasAttribute('data-visible'));
      const hidden=await read();
      await page.waitForTimeout(200);
      assert.equal((await read()).opacity,hidden.opacity,'backgrounded direct paint stops');
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await page.waitForFunction(el=>getComputedStyle(document.querySelector('.dmx-chats-phase')).opacity!==el,''+hidden.opacity);
    }
    await page.locator('[data-open="launch-test"]').tap();
    await page.locator('#chat.dmx-thread').waitFor();
    assert.equal(await h.isVisible(),false);
    assert.deepEqual(errors,[]);
    await page.route('**/img/chats-led-v8.svg',route=>route.abort());
    await page.reload({waitUntil:'domcontentloaded'});
    await h.waitFor();
    assert.ok(await h.locator('.dmx-chats-label').evaluate(el=>el.getBoundingClientRect().width>30),'failed art has a visible Chats fallback');
    console.log(engine,theme,width,reduced,'title, geometry, contrast, pulse, offscreen pause, DM navigation, fallback passed');
  }finally{await ctx.close();}
}
(async()=>{
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const f=path.join(app,url.pathname==='/'?'index.html':url.pathname);
    if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
    res.setHeader('content-type',ct[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let b;
  try{
    b=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    const base='http://127.0.0.1:'+server.address().port;
    for(const [theme,reduced,width,standalone] of [['dark','no-preference',390,true],['light','reduce',320,true],['light','no-preference',375,true],['dark','no-preference',390,false]])await run(b,base,theme,reduced,width,standalone);
  }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
