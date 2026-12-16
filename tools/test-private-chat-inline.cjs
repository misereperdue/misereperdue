// Isolated D1, synthetic identities, compiled real OpenMLS, no production writes.
const {Miniflare}=require('miniflare'),{buildSync}=require('esbuild'),{chromium,webkit}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const people=[{username:'alice',numId:0},{username:'bob',numId:2},{username:'other',numId:3}];
const direct={threads:[{kind:'dm',id:'abc123',members:people.slice(0,2)},{kind:'group',id:'group123',title:'Group test',members:people}]};
const code=buildSync({stdin:{contents:"import {onRequest} from './functions/api/private/[[path]].js'; export default{fetch(request,env){return onRequest({request,env})}}",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'}).outputFiles[0].text;
const mf=new Miniflare({modules:true,script:code,compatibilityDate:'2025-01-01',cf:false,d1Databases:['PRIVATE_BETA'],
 outboundService:async req=>{
   const me=people.find(u=>'Bearer '+u.username===req.headers.get('authorization'));
   return Response.json(!me?{}:req.url.endsWith('/me')?{user:me}:direct);
 }});
const main=`<!doctype html><html data-theme="light" data-private-chat-preview="1">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/site.css">
<div id="journal" class="on"><div id="chat"><div class="chat-msgs"><p>Ordinary DM history</p></div><div class="chat-inputrow"><form><textarea placeholder="Ordinary DM"></textarea><button>Send ordinary</button></form></div></div></div>
<script>
let people=${JSON.stringify(people)}, data=${JSON.stringify(direct)};
const me=people.find(u=>u.username===localStorage.getItem('chat_token'));
window.MPChat={getMe:()=>me,api:(url)=>url==='/api/dms'?Promise.resolve({ok:true,...data}):url.endsWith('/messages')?Promise.resolve({ok:true,thread:data.threads.find(t=>url.includes(t.id)),messages:[]}):Promise.resolve({ok:true})};
</script><script src="/js/dms.js"></script>`;
const payloads=[],routes=[],errors=[];
const server=http.createServer(async(req,res)=>{
 try{
  if(req.url.startsWith('/api/')){
   const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);
   payloads.push(body);routes.push(req.url);
   const r=await mf.dispatchFetch('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:body.length?body:undefined});
   res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text());return;
  }
  const key=req.url.split('?')[0];
  if(/avatarimg|default-avatar/.test(key)){res.writeHead(200,{'content-type':'image/svg+xml'});res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#152338"/><circle cx="16" cy="13" r="5" fill="#bbd6ea"/><path d="M6 28a10 10 0 0 1 20 0" fill="#bbd6ea"/></svg>');return;}
  if(key==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(main);return;}
  const path=key==='/chat-private-frame'?'chat-private-frame.html':key.slice(1);
  if(!/^(chat-private-frame\.html|js\/dms\.js|css\/site\.css|vendor\/private-v1\/[\w.-]+)$/.test(path)){res.writeHead(404);res.end();return;}
  if(path==='chat-private-frame.html')res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self' https://api.misereperdue.com; base-uri 'none'; frame-ancestors 'self'; form-action 'none'");
  res.setHeader('Content-Type',path.endsWith('html')?'text/html':path.endsWith('.wasm')?'application/wasm':path.endsWith('css')?'text/css':'text/javascript');
  res.end(fs.readFileSync(path));
 }catch(e){console.error(e);res.writeHead(500).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const db=await mf.getD1Database('PRIVATE_BETA');
 await db.exec(fs.readFileSync('tools/private-build/schema.sql','utf8'));
 const engine=process.env.MP_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{executablePath:process.env.WEBKIT_PATH});
 const frames=[];
 try{
  const pages=[];
  for(const [i,u] of people.entries()){
   const p=await browser.newPage({viewport:{width:i?375:320,height:780},colorScheme:i?'dark':'light',reducedMotion:'reduce'});
   pages.push(p);p.setDefaultTimeout(16000);
   await p.addInitScript(name=>localStorage.setItem('chat_token',name),u.username);
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('https://api.misereperdue.com/api/dms',r=>r.fulfill({json:direct,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization'}}));
   await p.goto(origin);
  }
  const [a,b,o]=pages;
  for(const p of [a,b]){
    await p.locator('[data-open="abc123"]').click();
    assert.equal(await p.locator('.chat-msgs').isVisible(),true,'ordinary history is visible before opting in');
    await p.getByRole('button',{name:'Turn on encrypted mode'}).click();
    assert.equal(await p.locator('.chat-inputrow').isVisible(),false,'plain composer is hidden immediately');
    assert.equal(await p.evaluate(()=>MPDM.isEncryptionMode('abc123')),true);
    frames.push(p.frameLocator('.dmx-private-frame'));
  }
  const [aa,bb]=frames;
  await aa.getByRole('button',{name:'Invite to encrypted chat'}).click();
  await aa.getByText(/Invitation sent/).waitFor();
  // Reopening does not change the account or add a participant by itself.
  await b.getByRole('button',{name:'Turn off encrypted mode'}).click();
  await b.getByRole('button',{name:'Turn on encrypted mode'}).click();
  await bb.getByRole('button',{name:'Accept on this device'}).click();
  await bb.getByLabel('Their full code').waitFor();
  await aa.getByLabel('Their full code').waitFor();
  const fullCode=await aa.locator('#code').innerText();
  assert.equal(fullCode,await bb.locator('#code').innerText());
  await aa.getByLabel('Their full code').fill('0'.repeat(64));
  await aa.getByRole('button',{name:'Verify and enable sending'}).click();
  await aa.getByText(/codes don’t match/).waitFor();
  assert.equal(await aa.getByLabel('Encrypted message').isVisible(),false);
  for(const f of frames){await f.getByLabel('Their full code').fill(fullCode);await f.getByRole('button',{name:'Verify and enable sending'}).click();await f.getByLabel('Encrypted message').waitFor();}
  const secret='synthetic inline secret 72051';
  await aa.getByLabel('Encrypted message').fill(secret);
  await aa.getByRole('button',{name:'Send',exact:true}).click();
  for(const f of frames){
    const bubble=f.locator('#messages article').filter({hasText:secret});
    await bubble.waitFor();assert.equal(await bubble.locator('small').innerText(),'Encrypted');
  }
  assert.equal(await a.getByText(secret).count(),0,'plaintext stays in the isolated frame UI');
  assert(!payloads.some(data=>data.includes(secret)));
  assert(routes.filter(x=>x.includes('/envelopes/')).length>=1);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM frames').first()).n,1);
  await a.getByRole('button',{name:'Turn off encrypted mode'}).click();
  assert.equal(await a.locator('.dmx-private-frame').count(),0);
  assert.equal(await a.locator('.chat-inputrow').isVisible(),true);
  await a.getByRole('button',{name:'Turn on encrypted mode'}).click();
  await aa.getByText(secret,{exact:true}).waitFor();
  await o.locator('[data-open="group123"]').click();
  assert.equal(await o.getByRole('button',{name:'Group encryption unavailable in beta'}).getAttribute('aria-disabled'),'true');
  assert.equal(await o.evaluate(()=>MPDM.isEncryptionMode('group123')),false);
  assert.equal(await o.locator('.dmx-private-frame').count(),0);
  const room=(await db.prepare('SELECT id FROM rooms').first()).id;
  assert.equal(await o.evaluate(async id=>(await fetch('/api/private/'+id+'/setup',{headers:{authorization:'Bearer other'}})).status,room),403);
  assert.deepEqual(errors,[]);
  if(process.env.MP_INLINE_SHOT)await a.screenshot({path:process.env.MP_INLINE_SHOT});
  console.log(engine.name(),'inline toggle, mismatched code blocked, encrypted two-way visibility and indicator, no plaintext payload, off/on, group fail-closed');
 }catch(e){for(const f of frames)try{console.log(await f.locator('#status').textContent({timeout:500}));}catch(_){}console.log(errors);throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{server.closeAllConnections();server.close();await mf.dispose()});
