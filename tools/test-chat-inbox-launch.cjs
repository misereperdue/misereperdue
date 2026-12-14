// A Home Screen route restores Chat without ever switching tabs. Simulate
// WebKit restoring an old document offset after the splash has been removed.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {webkit,chromium,devices}=require('playwright');
const engine=process.env.MP_ENGINE||'webkit';
const app=path.join(__dirname,'..');
const ct={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json'};
const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
const me={username:'launch_demo',numId:91,member:true};
const member={username:'demo_friend',numId:92};
const threads=[{id:'launch-test',kind:'dm',members:[me,member],lastTs:0}];
async function run(browser,base,installed,engaged){
  const ctx=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},serviceWorkers:'block'});
  try {
    const page=await ctx.newPage();
    await ctx.route(/^https:/,r=>{
      const url=new URL(r.request().url());
      if(url.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
      const data=url.pathname==='/api/dms'?{ok:true,threads}:{ok:true,user:me,messages:[],posts:[],users:[],ticket:'test'};
      return r.fulfill({status:200,json:data,headers});
    });
    await page.addInitScript(({installed,engaged})=>{
      Object.defineProperty(navigator,'standalone',{get:()=>installed});
      try{localStorage.setItem('chat_token','test-only');localStorage.setItem('mp-last-view','journal');}catch{}
      class Socket {constructor(){this.readyState=1;}send(){}close(){}addEventListener(){}}
      Socket.OPEN=1; window.WebSocket=Socket;
      window.replay=[];
      document.addEventListener('mp-first-paint',()=>{
        if(engaged)window.dispatchEvent(new Event('touchstart'));
        // Give the mock a scroll range even before the inbox API has returned.
        const spacer=document.createElement('div');
        spacer.style.cssText='height:1600px;pointer-events:none;overflow-anchor:none';
        document.getElementById('journal').appendChild(spacer);
        // Replay after the splash observer has restored its own initial offset.
        setTimeout(()=>{
          window.scrollTo({top:140,left:0,behavior:'instant'});
          window.replay.push(scrollY);
          setTimeout(()=>{window.replay.push(scrollY);},240);
        },24);
      },{once:true});
    },{installed,engaged});
    await page.goto(base+'/#chat',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.replay?.length===2,null,{timeout:25000});
    const result=await page.evaluate(()=>({replay:window.replay,route:location.hash,on:document.querySelector('.panel.on')?.id}));
    assert.equal(result.on,'journal');
    assert.equal(result.replay[0],140,JSON.stringify(result));
    const expected=installed&&!engaged?0:140;
    assert.equal(result.replay[1],expected,JSON.stringify({installed,engaged,result}));
    if (installed && !engaged) {
      await page.locator('[data-open="launch-test"]').waitFor();
      const paints = await page.evaluate(async () => {
        const list = document.querySelector('.dmx-inbox-rows');
        let paints = 0;
        const observer = new MutationObserver(() => paints++);
        observer.observe(list, {childList:true});
        const now = Date.now();
        for (let i=0; i<125; i++) {
          const m = {id:'burst-'+i, user:'demo_friend', ts:now+i, text:'Message '+i};
          for (let retry=0; retry<2; retry++)
            document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_msg',threadId:'launch-test',m}}));
        }
        const synchronous = observer.takeRecords().length;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        observer.disconnect();
        return {synchronous, paints};
      });
      assert.deepEqual(paints, {synchronous:0, paints:1});
      const row = page.locator('[data-open="launch-test"]');
      assert.match(await row.textContent(), /Message 124/);
      assert.equal(await row.locator('.dmx-badge').getAttribute('aria-label'), '125 unread');
    }
    console.log(engine,'installed='+installed,'interacted='+engaged, result.replay.join(' → '));
  } finally {await ctx.close();}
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
    b=engine==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    const base='http://127.0.0.1:'+server.address().port;
    for(const [installed,engaged] of [[true,false],[true,true],[false,false]])await run(b,base,installed,engaged);
  }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
