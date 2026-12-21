// Test the Chats LED wordmark from the installed mobile app route, with no real accounts.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {webkit,chromium,devices}=require('playwright');
const engine=process.env.MP_ENGINE||'webkit';
const app=path.join(__dirname,'..');
const ct={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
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
    await page.addInitScript(({theme,standalone,injectStaleObserver})=>{
      Object.defineProperty(navigator,'standalone',{get:()=>standalone});
      localStorage.setItem('chat_token','test-only');
      localStorage.setItem('mp-last-view','journal');
      const apply=()=>document.documentElement.dataset.theme=theme;
      document.addEventListener('mp-first-paint',apply,{once:true});
      class Socket{constructor(){this.readyState=1;}send(){}close(){}addEventListener(){}}
      Socket.OPEN=1;window.WebSocket=Socket;
      // Fault injection is only relevant to the moving renderer. The static
      // Reduce Motion case uses native WebKit intersection notifications.
      if (injectStaleObserver) {
        const NativeObserver = window.IntersectionObserver;
        window.IntersectionObserver = class extends NativeObserver {
          observe(element) { if (!element.matches('.dmx-chats-wordmark')) super.observe(element); }
        };
      }
    },{theme,standalone,injectStaleObserver:standalone&&reduced!=='reduce'});
    const runtimeFetches=[];
    const observeArt=r=>{const hit=r.url().match(/\/img\/chats-sweep-v13-(dark|light)\.webp$/);if(hit)runtimeFetches.push(hit[1]);};
    page.on('request',observeArt);
    const art=page.waitForResponse(r=>r.url().endsWith('/img/chats-sweep-v13-'+theme+'.webp'),{timeout:12000}).catch(()=>null);
    await page.goto(base+'/#chat',{waitUntil:'domcontentloaded'});
    const h=page.getByRole('heading',{name:'Chats',exact:true});
    await h.waitFor({timeout:12000});
    const canvas=h.locator('.dmx-chats-wordmark');
    await page.waitForFunction(()=>document.querySelector('.dmx-chats-wordmark')?.hasAttribute('data-art-ready'),null,{timeout:12000});
    const header=await h.evaluate(el=>{
      const art=el.querySelector('canvas');
      return {nodes:el.querySelectorAll('canvas,svg').length,width:art?.getBoundingClientRect().width||0,
        height:el.closest('.dmx-inbox-h').getBoundingClientRect().height, artHidden:art?.getAttribute('aria-hidden'),
        artPointer:art&&getComputedStyle(art).pointerEvents,
        newAfter:el.closest('.dmx-inbox-h').querySelector('.dmx-new').getBoundingClientRect().left>el.getBoundingClientRect().right};
    });
    assert.ok(header.nodes===1 && Math.abs(header.width-112)<=.5 && header.height===52 && header.newAfter,JSON.stringify(header));
    assert.equal(header.artHidden,'true');
    assert.equal(header.artPointer,'none');
    const response=await art;
    page.off('request',observeArt);
    assert.deepEqual(runtimeFetches,[theme],'runtime loads only the active theme atlas once');
    assert.ok(response?.ok() && response.headers()['content-type']==='image/webp','theme sprite loads from this origin');
    assert.ok((await response.body()).length<160000,'no large animated asset');
    const stats=await canvas.evaluate(async (el,theme)=>{
      const img=new Image();
      img.src='/img/chats-sweep-v13-'+theme+'.webp';
      await img.decode();
      const sample=document.createElement('canvas');
      sample.width=336;sample.height=90;
      const g=sample.getContext('2d',{willReadFrequently:true});
      const read=i=>{
        g.clearRect(0,0,336,90);
        g.drawImage(img,(i%8)*336,Math.floor(i/8)*90,336,90,0,0,336,90);
        return g.getImageData(0,0,336,90).data;
      };
      const corners=data=>[data[3],data[(336-1)*4+3],data[(336*89)*4+3],data[data.length-1]];
      const base=read(0);
      const cleanCorners=corners(base).concat(...[23,37,51,65].map(i=>corners(read(i)))).every(a=>a===0);
      const centers=[[55,24],[33,66],[108,34],[92,66],[187,40],[161,71],[224,34],[240,66],[277,45],[304,71]];
      const solid=centers.filter(([x,y])=>base[(y*336+x)*4+3]>130).length;
      let sum=0,b=0;
      for(let i=0;i<base.length;i+=4)if(base[i+3]>=150){sum+=base[i];b++;}
      const phases=[23,37,51,65].map(frame=>{
        const peak=read(frame);
        let centroid=0, total=0;
        for(let i=0;i<peak.length;i+=4){
          const gain=Math.max(0,peak[i+3]-base[i+3]);
          total+=gain;
          centroid+=gain*Math.floor(i/(4*336));
        }
        const center=centroid/total;
        let busy=0, resting=0;
        for(let i=0;i<peak.length;i+=4){
          if(Math.abs(Math.floor(i/(4*336))-center)>12)continue;
          if(peak[i+3]>155)busy++;
          if(base[i+3]>155)resting++;
        }
        return {center,ratio:busy/resting};
      });
      return {ink:sum/b,phases,cleanCorners,solid};
    },theme);
    assert.ok(theme==='dark'?stats.ink>200:stats.ink<60,'resting bead bodies use clean theme ink');
    assert.ok(stats.cleanCorners,'the transparent strip background is zero-alpha, not a tinted rectangle');
    assert.equal(stats.solid,10,'bead centers stay solid at rest');
    assert.ok(stats.phases.slice(1).every((p,i)=>stats.phases[i].center-p.center>10),'the actual glow moves bottom to top '+JSON.stringify(stats));
    assert.ok(stats.phases.every(p=>p.ratio>=1.15),JSON.stringify(stats)+' peak must occupy more area');
    const read=()=>canvas.evaluate(el=>el.toDataURL());
    const varying=initial=>page.waitForFunction(prev=>document.querySelector('.dmx-chats-wordmark').toDataURL()!==prev,initial,{timeout:7000});
    await page.waitForFunction(()=>document.querySelector('.dmx-chats-wordmark')?.hasAttribute('data-visible'));
    if (standalone && reduced!=='reduce') await page.evaluate(()=>document.documentElement.classList.add('mp-ios-scroll'));
    if(reduced==='reduce') {
      const one=await read();
      await page.waitForTimeout(350);
      assert.equal(await read(),one,'Reduce Motion freezes the quiet frame');
    } else await varying(await read());
    if (standalone && reduced!=='reduce') await page.evaluate(()=>document.documentElement.classList.remove('mp-ios-scroll'));
    if (process.env.MP_LED_SHOTS) {
      const crop=page.locator('.dmx-inbox-h');
      const path=process.env.MP_LED_SHOTS+(standalone?'':'-tab')+'-'+theme+(reduced==='reduce'?'-reduced':'');
      await page.addStyleTag({content:'.dmx-inbox-h{background:var(--bg)}'});
      await crop.screenshot({path:path+'.png'});
      if(reduced!=='reduce'){
        await page.waitForTimeout(700);
        await crop.screenshot({path:path+'-later.png'});
      }
    }
    // In WebKit, a height mutation and scrollTo in the same JavaScript turn
    // can silently clamp to the previous scroll range. Wait for the range and
    // actual offscreen geometry before testing the app's visibility handling.
    await page.evaluate(()=>{document.querySelector('.dmx-inbox').style.minHeight='2000px';});
    await page.waitForFunction(()=>document.scrollingElement.scrollHeight-innerHeight>=650,null,{polling:100,timeout:12000});
    const markScroll=()=>page.evaluate(()=>{
      window.__testTitleScrollSeen=false;
      window.addEventListener('scroll',()=>{window.__testTitleScrollSeen=true;},{capture:true,once:true,passive:true});
    });
    const notifyMissingScroll=()=>page.evaluate(()=>{
      if (!window.__testTitleScrollSeen) window.dispatchEvent(new Event('scroll'));
    });
    const visibility=expected=>page.waitForFunction(
      expected=>document.querySelector('.dmx-chats-wordmark')?.hasAttribute('data-visible')===expected,
      expected,{polling:100,timeout:12000});
    await markScroll();
    await page.waitForFunction(()=>{
      const root=document.scrollingElement;
      if (root.scrollTop<640) root.scrollTop=650;
      const box=document.querySelector('.dmx-chats-wordmark').getBoundingClientRect();
      return box.bottom<=(window.visualViewport?.offsetTop||0);
    },null,{polling:100,timeout:12000});
    await notifyMissingScroll();
    await visibility(false);
    const offscreen=await read();
    await page.waitForTimeout(250);
    assert.equal(await read(),offscreen,'offscreen canvas paint stops');
    await markScroll();
    await page.waitForFunction(()=>{
      const root=document.scrollingElement;
      if (root.scrollTop>0) root.scrollTop=0;
      const box=document.querySelector('.dmx-chats-wordmark').getBoundingClientRect();
      return root.scrollTop===0 && box.bottom>(window.visualViewport?.offsetTop||0);
    },null,{polling:100,timeout:12000});
    await notifyMissingScroll();
    await visibility(true);
    if (reduced!=='reduce') {
      await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
      await visibility(false);
      const hidden=await read();
      await page.waitForTimeout(200);
      assert.equal(await read(),hidden,'backgrounded canvas paint stops');
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await varying(hidden);
    }
    await page.locator('[data-open="launch-test"]').tap();
    await page.locator('#chat.dmx-thread').waitFor();
    assert.equal(await h.isVisible(),false);
    assert.deepEqual(errors,[]);
    await page.route('**/img/chats-sweep-v13-*.webp',route=>route.abort());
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
