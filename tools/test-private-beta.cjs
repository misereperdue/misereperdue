// Local browser harness only. The standalone route has been retired.
const fixture=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>Private chat · Misère Perdue</title>
<link rel="stylesheet" href="/vendor/private-v1/private.css">
<script type="module" src="/vendor/private-v1/app.mjs"></script>
</head>
<body>
<main>
<header><a href="/chat" aria-label="Back to chats">‹</a><strong>Private chat</strong><span>Beta</span></header>
<section id="home">
<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="10" y="21" width="28" height="22" rx="8"/><path d="M16 21v-7a8 8 0 0 1 16 0v7M24 30v4"/></svg>
<h1>Just between you two</h1>
<p>Start a separate encrypted conversation with someone in your DMs. You’ll compare device codes before sending.</p>
<details open><summary>Before you start</summary>
<p>Experimental. Avoid sensitive information. One browser per person. Clearing site data or renaming your account may cost you access. Local history stays on this browser after rooms close. This beta has no recovery or independent security audit.</p>
<p>Rooms close after 7 days or stop accepting messages at 500 events or 8 MiB. The service sees participants, timing and sizes. Existing DMs remain server-readable.</p>
</details>
<div id="rooms"></div>
<form id="invite" hidden><select aria-label="Choose a direct message"></select><button>Invite</button></form>
</section>
<section id="room" hidden>
<button id="back" class="quiet">All private chats</button>
<h1 id="peer"></h1>
<p id="note"></p>
<button id="accept" hidden>Accept on this device</button>
<section id="verify" hidden>
<h2>Compare codes</h2>
<p>Call the other person on a number you trust or meet in person. Compare every group below. If any differ, stop.</p>
<code id="code"></code>
<button id="confirm">We compared all groups and they match</button>
</section>
<section id="chat" hidden>
<div id="messages" role="log"></div>
<form id="send"><textarea aria-label="Encrypted message" rows="2" maxlength="1800" placeholder="Encrypted message" required spellcheck="false" autocomplete="off"></textarea><button>Send</button></form>
<div class="actions"><button id="sync" class="quiet">Sync</button><button id="rotate" class="quiet">Refresh keys</button><button id="compare" class="quiet">View code</button></div>
</section>
</section>
<p id="status" role="status">Checking this device…</p>
</main>
</body></html>
`;
const {Miniflare}=require('miniflare'),{buildSync}=require('esbuild'),{chromium,webkit}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const people=[{username:'alice',numId:0},{username:'bob',numId:2},{username:'other',numId:3}];
const direct={threads:[{kind:'dm',id:'abc123',members:people.slice(0,2)}]};
const code=buildSync({stdin:{contents:"import {onRequest} from './functions/api/private/[[path]].js'; export default{fetch(request,env){return onRequest({request,env})}}",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'}).outputFiles[0].text;
const mf=new Miniflare({modules:true,script:code,compatibilityDate:'2025-01-01',cf:false,d1Databases:['PRIVATE_BETA'],
 outboundService:async req=>{
   const me=people.find(u=>'Bearer '+u.username===req.headers.get('authorization'));
   return Response.json(!me?{}:req.url.endsWith('/me')?{user:me}:direct);
 }});
const uploads=[],errors=[];
const server=http.createServer(async(req,res)=>{
 try{
  if(req.url.startsWith('/api/')){
   const chunks=[];for await(const c of req)chunks.push(c);
   const data=Buffer.concat(chunks);uploads.push(data);
   const r=await mf.dispatchFetch('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:data.length?data:undefined});
   res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text());return;
  }
  const path=req.url==='/private'?'private.html':req.url.slice(1).split('?')[0];
  if(!/^(private.html|vendor\/private-v1\/[\w.-]+)$/.test(path))return res.writeHead(404).end();
  if(path==='private.html')res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self' https://api.misereperdue.com; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  res.setHeader('Content-Type',path.endsWith('html')?'text/html':path.endsWith('.wasm')?'application/wasm':path.endsWith('css')?'text/css':'text/javascript');
  res.end(path==='private.html'?fixture:fs.readFileSync(path));
 }catch(e){console.error(e);res.writeHead(500).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const db=await mf.getD1Database('PRIVATE_BETA');
 await db.exec(fs.readFileSync('tools/private-build/schema.sql','utf8'));
 for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{}),pages=[];
 try{
  await db.exec('DELETE FROM rooms');
  for(const [i,u] of people.entries()){
   const p=await browser.newPage({viewport:{width:i?375:320,height:780},colorScheme:i?'dark':'light'});
   pages.push(p);p.setDefaultTimeout(18000);
   await p.addInitScript(name=>localStorage.setItem('chat_token',name),u.username);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(!r.ok()&&r.url().includes('/api/private/'))console.log(r.status(),r.url())});
   await p.route('https://api.misereperdue.com/api/dms',r=>r.fulfill({json:direct,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization'}}));
   await p.goto(origin+'/private');
  }
  const [a,b,o]=pages;
  await a.locator('#invite button').click();
  await a.locator('.row').waitFor();
  await a.reload();await b.reload();await b.locator('.row').click();await b.locator('#accept').click();
  await b.locator('#code').waitFor();await a.reload();await a.locator('.row').click();await a.locator('#code').waitFor();
  assert.equal(await a.locator('#code').innerText(),await b.locator('#code').innerText());
  const room=(await db.prepare('SELECT id FROM rooms').first()).id;
  assert.equal(await o.evaluate(async id=>(await fetch('/api/private/'+id+'/setup',{headers:{authorization:'Bearer other'}})).status,room),403);
  for(const p of [a,b]){
   assert.equal(await p.locator('#send').isVisible(),false);
   assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
   await p.screenshot({path:'/tmp/priv-'+engine.name()+'-'+pages.indexOf(p)+'.png'});
   await p.locator('#confirm').click();await p.locator('#status').getByText(/confirmed/).waitFor();
  }
  const secret='only-the-recipient-494121';
  await a.locator('textarea').fill(secret);await a.locator('#send button').click();
  await a.getByText(secret).waitFor();
  await b.locator('#sync').click();await b.getByText(secret).waitFor();
  await b.reload();await b.locator('.row').click();await b.getByText(secret).waitFor();
  await b.locator('#rotate').click();
  await b.waitForTimeout(800);
  await a.locator('#sync').click();await a.waitForTimeout(500);
  await b.locator('textarea').fill('reply');await b.locator('#send button').click();await b.getByText('reply',{exact:true}).waitFor();
  await a.locator('#sync').click();await a.getByText('reply',{exact:true}).waitFor();
  assert(!uploads.some(b=>b.includes(secret)));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM frames').first()).n,3);
  assert.deepEqual(errors,[]);
  console.log(engine.name(),'verified setup, outsider denial, reload, rotation and two-way encrypted delivery');
 }catch(e){for(const p of pages)console.log((await p.locator('#status').textContent()).slice(0,140));console.log(errors);throw e}
 finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{server.closeAllConnections();server.close();await mf.dispose()});
