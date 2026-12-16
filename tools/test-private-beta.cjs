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
  res.end(fs.readFileSync(path));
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
