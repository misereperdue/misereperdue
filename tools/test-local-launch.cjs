// Real worker, isolated local origin. No account or production traffic.
const {chromium,webkit}=require('playwright'), assert=require('node:assert/strict');
const http=require('node:http'), fs=require('node:fs');
const worker=fs.readFileSync('sw.js','utf8');
let pin=fs.readFileSync('index.html','utf8').match(/"sw\.js"\s*:\s*"[^"]+"/)[0];
const script=worker.match(/\/js\/chat\.js\?v=\d+/)[0];
const counts={};
let slow=false, version='first';
const server=http.createServer((req,res)=>{
  const path=req.url;
  counts[path]=(counts[path]||0)+1;
  res.setHeader('Cache-Control','no-cache');
  if(path==='/sw.js'){res.setHeader('Content-Type','application/javascript');return res.end(worker);}
  if(path===script && counts[path]===1)return res.writeHead(503).end();
  if(path.startsWith('/js/')){res.setHeader('Content-Type','application/javascript');return res.end('/*ok*/');}
  res.setHeader('Content-Type','text/html');
  const html='<body>'+version+'<script type="application/json">{'+pin+'}</script></body>';
  if(path==='/'&&slow)return setTimeout(()=>res.end(html),2200);
  res.end(html);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const b=process.env.MP_ENGINE==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    const p=await b.newPage();
    await p.goto(origin+'/setup');
    await p.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await p.waitForFunction(async()=>!!await caches.match('/'));
    await p.evaluate(async script=>{
      for(const path of [script,'/api/messages']){
        await fetch(path);
        await new Promise(r=>setTimeout(r,200));
        await fetch(path);
      }
    },script);
    assert.equal(counts[script],2);
    assert.equal(counts['/api/messages'],2);
    slow=true;version='next';
    const t=Date.now();
    await p.goto(origin+'/#chat',{waitUntil:'domcontentloaded'});
    assert.equal(await p.locator('body').innerText(),'first');
    console.log('Cached launch with 2200ms network delay:',Date.now()-t,'ms');
    await p.waitForFunction(async()=>(await (await caches.match('/')).text()).includes('next'));
    slow=false;
    await p.goto(origin+'/?paid=fixture');
    assert.equal(await p.locator('body').innerText(),'next');
    assert.equal(await p.evaluate(async()=>!!await caches.match('/?paid=fixture')),false);
    version='fresh';
    await p.goto(origin+'/');
    await p.reload();
    assert.equal(await p.locator('body').innerText(),'fresh');
    await p.waitForFunction(async()=>(await (await caches.match('/')).text()).includes('fresh'));
    pin=pin.replace(/v=(\d+)/,(_,n)=>'v='+(Number(n)+1));
    version='updated';
    await p.goto(origin+'/setup');
    await p.goto(origin+'/');
    await p.waitForFunction(async()=>!await caches.match('/'));
    await p.goto(origin+'/setup');
    await p.goto(origin+'/');
    assert.equal(await p.locator('body').innerText(),'updated');
    console.log('Cache repair, API bypass, background refresh, payment return and reload passed');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
