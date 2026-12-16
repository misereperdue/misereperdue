// Isolated D1, synthetic identities, compiled real OpenMLS, no production writes.
const {Miniflare}=require('miniflare'),{buildSync}=require('esbuild'),{chromium,webkit}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const groupTrial=!!process.env.MP_GROUP_FIXTURE;
const duoTrial=process.env.MP_DIRECT_AUTO_TRIAL==='1';
const mixedTrial=process.env.MP_MIXED_TRIAL==='1';
const durableTrial=process.env.MP_DURABLE_INVITES==='1';
const invitesOff=process.env.MP_INVITES_OFF==='1';
const durableMessages=new Map();
const realWorker=groupTrial&&process.env.MP_GROUP_REAL_WORKER==='1';
const fakeOrigin='https://mp-private-preview.pages.dev';
const people=groupTrial?[{username:'alice',numId:10},{username:'bob',numId:11},{username:'carol',numId:12}]:[{username:'alice',numId:0},{username:'bob',numId:2},{username:'other',numId:3}];
const direct={threads:[{kind:'dm',id:'abc123',members:people.slice(0,2)},{kind:'group',id:groupTrial?'group-01':'group123',title:'Group test',members:people}]};
const code=buildSync({stdin:{contents:"import {onRequest} from './functions/api/private/[[path]].js'; export default{fetch(request,env){return onRequest({request,env})}}",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'}).outputFiles[0].text;
const mf=new Miniflare({modules:true,script:code,compatibilityDate:'2025-01-01',cf:false,d1Databases:['PRIVATE_BETA'],bindings:{...(mixedTrial?{MP_PRIVATE_MIXED_PREVIEW:'1'}:{}),...(invitesOff?{MP_PRIVATE_DIRECT_INVITES_OFF:'1'}:{}),...(durableTrial?{MP_PRIVATE_DURABLE_INVITES:'1'}:{})},
 outboundService:async req=>{
   const me=people.find(u=>'Bearer '+u.username===req.headers.get('authorization'));
   if(durableTrial&&req.url.endsWith('/api/dms/abc123/messages')&&me?.username==='alice'&&req.method==='POST'){
     const {text,cid}=await req.json();
     if(!durableMessages.has(cid))durableMessages.set(cid,{id:'journal-test-invite',user:'alice',threadId:'abc123',ts:Date.now(),text,cid});
     return Response.json({ok:true,message:durableMessages.get(cid)});
   }
   return Response.json(!me?{}:req.url.endsWith('/me')?{user:me}:direct);
 }});
let groupWorker;
const main=`<!doctype html><html data-theme="light" data-private-chat-preview="1" ${duoTrial?'data-private-direct-auto="1"':''} ${invitesOff?'data-private-direct-invites-off="1"':''} ${mixedTrial?'data-private-mixed-preview="1"':''} ${groupTrial?'data-private-group-preview="1"':''}>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/site.css"><script src="/js/ui-glass.js" defer></script>
<div id="journal" class="on"><div id="chat"><div class="chat-msgs"><div class="chat-msg" data-dm="abc123" data-ts="946684800000">Ordinary DM history</div></div><div class="chat-inputrow"><form class="chat-inputbar"><textarea placeholder="Ordinary DM"></textarea><button>Send ordinary</button></form></div></div></div>
<script>
let people=${JSON.stringify(people)}, data=${JSON.stringify(direct)};
window.mpHide={toast:text=>{const o=document.createElement('output');o.textContent=text;document.body.append(o);}};
const me=people.find(u=>u.username===localStorage.getItem('chat_token'));
window.MPChat={getMe:()=>me,api:(url)=>url==='/api/dms'?Promise.resolve({ok:true,...data}):url.endsWith('/messages')?Promise.resolve({ok:true,thread:data.threads.find(t=>url.includes(t.id)),messages:[]}):Promise.resolve({ok:true})};
</script><script src="/js/dms.js"></script>`;
const payloads=[],routes=[],errors=[];
const server=http.createServer(async(req,res)=>{
 try{
  if(req.url.startsWith('/api/')){
   const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);
   payloads.push(body);routes.push(req.url);
   const relay=req.url.startsWith('/api/private-group/')?groupWorker:mf;
   const workerOrigin=realWorker&&relay===groupWorker?fakeOrigin:'http://'+req.headers.host;
   const r=await relay.dispatchFetch(workerOrigin+req.url,{method:req.method,headers:req.headers,body:body.length?body:undefined});
   res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text());return;
  }
  const key=req.url.split('?')[0];
  if(/avatarimg|default-avatar/.test(key)){res.writeHead(200,{'content-type':'image/svg+xml'});res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#152338"/><circle cx="16" cy="13" r="5" fill="#bbd6ea"/><path d="M6 28a10 10 0 0 1 20 0" fill="#bbd6ea"/></svg>');return;}
  if(key==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end(main);return;}
  const path=key==='/chat-private-frame'?'chat-private-frame.html':key.slice(1);
  if(!/^(chat-private-frame\.html|js\/(?:dms|ui-glass)\.js|css\/site\.css|vendor\/private-v[123]\/[\w.-]+)$/.test(path)){res.writeHead(404);res.end();return;}
  if(path==='chat-private-frame.html')res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self' https://api.misereperdue.com; base-uri 'none'; frame-ancestors 'self'; form-action 'none'");
  res.setHeader('Content-Type',path.endsWith('html')?'text/html':path.endsWith('.wasm')?'application/wasm':path.endsWith('css')?'text/css':'text/javascript');
  res.end(fs.readFileSync(path));
 }catch(e){console.error(e);res.writeHead(500).end();}
});
(async()=>{
 if(groupTrial){
  const root=process.env.MP_GROUP_FIXTURE;
  const {fixtureEntry}=await import(require('node:url').pathToFileURL(require('node:path').join(root,'group-fixture.mjs')));
  const deps=['group-route.mjs','thread-journal.mjs','proof.mjs'].map(path=>({type:'ESModule',path,contents:fs.readFileSync(require('node:path').join(root,path),'utf8')}));
  if(realWorker){
   const {chatRoomFixtureEntry}=await import(require('node:url').pathToFileURL(require('node:path').join(root,'chatroom-fixture.mjs')));
   const modules=[...['worker.js','fm-emoji.js','stripe.js'].map(path=>({type:'ESModule',path,contents:fs.readFileSync(require('node:path').join(root,'../..',path),'utf8')})),
    ...deps.map(dep=>({...dep,path:'experiments/e2ee-transport/'+dep.path}))];
   groupWorker=new Miniflare({modules:[{type:'ESModule',path:'index.mjs',contents:chatRoomFixtureEntry},...modules],
    compatibilityDate:'2026-08-06',bindings:{MP_PRIVATE_GROUP_PREVIEW:'1',...(duoTrial?{MP_PRIVATE_DIRECT_AUTO_PREVIEW:'1'}:{})},durableObjects:{CHAT_ROOM:{className:'FixtureChatRoom',useSQLite:true}}});
  }else groupWorker=new Miniflare({modules:[{type:'ESModule',path:'index.mjs',contents:fixtureEntry},...deps],
   compatibilityDate:'2026-08-06',durableObjects:{CHAT:{className:'Chat',useSQLite:true}}});
  await groupWorker.dispatchFetch((realWorker?fakeOrigin:'http://localhost')+'/fixture');
 }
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
   if(realWorker)await p.route(fakeOrigin+'/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={...req.headers()};
    delete headers.host;delete headers['content-length'];
    const res=await fetch(origin+u.pathname+u.search,{method:req.method(),headers,body:req.postDataBuffer()||undefined});
    await route.fulfill({status:res.status,contentType:res.headers.get('content-type')||'text/plain',
      headers:res.headers.has('content-security-policy')?{'content-security-policy':res.headers.get('content-security-policy')}:undefined,
      body:Buffer.from(await res.arrayBuffer())});
   });
   await p.goto(realWorker?fakeOrigin:origin);
   await p.evaluate(theme=>document.documentElement.dataset.theme=theme,i?'dark':'light');
  }
  const [a,b,o]=pages;
  const inboxLock=(p,on)=>p.locator('.dmx-inbox-h').getByRole('button',{name:on?'Turn off encrypted mode':'Turn on encrypted mode'});
  const back=p=>p.getByRole('button',{name:'Back to Chats'}).click();
  const enable=async p=>{
    await inboxLock(p,false).click();
    await p.locator('.dmx-private-toggle.is-loading').waitFor({timeout:3000});
    await p.locator('.dmx-private-toggle.is-on .dmx-private-label').waitFor({timeout:4000});
    const name=p.locator('.dmx-private-toggle.is-on .dmx-private-label');
    assert.equal((await name.innerText()).replace(/\s+/g,' ').trim(),'Encrypted BETA');
    assert.equal(await name.locator('.mp-cd-box').innerText(),'BETA');
    const [pill,next]=await Promise.all([name.boundingBox(),p.getByRole('button',{name:'New message'}).boundingBox()]);
    assert(pill.x+pill.width<next.x,'the compact badge does not crowd New');
  };
  const row=(p,id='abc123')=>p.locator('[data-open="'+id+'"]');
  async function assertInviteAligned(p){
    const dm=row(p);
    const [name,action]=await Promise.all([dm.locator('.dmx-row-m b').boundingBox(),dm.locator('.dmx-private-row-state').boundingBox()]);
    assert(Math.abs(name.y+name.height/2-action.y-action.height/2)<=1,'username and invite action share a centerline');
    assert(name.x+name.width<action.x,'username and invite action do not overlap');
  }

  if(process.env.MP_INBOX_LOCK_ONLY){
    for(const [n,p] of pages.entries()){
      await p.evaluate(n=>document.documentElement.dataset.theme=n?'dark':'light',n);
      const lock=inboxLock(p,false);
      await lock.waitFor({timeout:3000});
      const [h,l,newButton]=await Promise.all([p.getByRole('heading',{name:'Chats',exact:true}).boundingBox(),lock.boundingBox(),p.getByRole('button',{name:'New message'}).boundingBox()]);
      assert(l.x>=h.x+h.width&&l.x+l.width<newButton.x);
      assert(l.width>=44&&l.height>=44,'inbox lock has a comfortable tap target');
      assert(Math.abs((h.y+h.height/2)-(l.y+l.height/2))<=1);
      const material=lock.locator('.dmx-private-material');
      const icon=material.locator('svg');
      const contrast = async () => p.locator('.dmx-private-toggle').evaluate(el => {
        const swatch=document.createElement('i');
        swatch.style.color='var(--ink)';
        el.append(swatch);
        const color=getComputedStyle(swatch).color;
        swatch.remove();
        return color;
      });
      const offBox=await material.boundingBox();
      assert.equal(offBox.width,newButton.height,'off circle matches New height');
      assert.equal(offBox.height,newButton.height);
      assert(newButton.x-offBox.x-offBox.width<=16,'lock sits next to New');
      assert.equal(await lock.evaluate(el=>el.parentElement.className),'dmx-inbox-actions');
      assert.equal(await icon.evaluate(el=>getComputedStyle(el).stroke),await contrast(),'lock stroke uses theme ink');
      const offIcon=await icon.boundingBox();
      assert(Math.abs(offIcon.x+offIcon.width/2-offBox.x-offBox.width/2)<=1,'off lock is centered');
      if(process.env.MP_INBOX_LOCK_SHOT&&n<2)await p.screenshot({path:process.env.MP_INBOX_LOCK_SHOT+'-off-'+n+'.png'});
      await enable(p);
      const on=inboxLock(p,true), active=on.locator('.dmx-private-material');
      await p.waitForFunction(()=>document.querySelector('.dmx-private-toggle.is-on').getBoundingClientRect().width>=136);
      const activeBox=await active.boundingBox(), label=active.locator('.dmx-private-label');
      assert.equal(activeBox.height,newButton.height,'active pill matches New height');
      assert(h.x+h.width<activeBox.x&&activeBox.x+activeBox.width<newButton.x,'active controls do not overlap title or New');
      const activeIcon=active.locator('svg');
      assert.equal(await activeIcon.evaluate(el=>getComputedStyle(el).visibility),'visible','active pill retains lock');
      assert((await on.boundingBox()).height>=44);
      const labelBox=await label.boundingBox();
      const betaBox=await label.locator('.mp-cd-box').boundingBox();
      const onIcon=await activeIcon.boundingBox();
      assert(onIcon.x>=activeBox.x+3&&onIcon.x+onIcon.width<labelBox.x,'active lock clears both the edge and label');
      assert(labelBox.x>=activeBox.x&&betaBox.x+betaBox.width<=activeBox.x+activeBox.width-3,JSON.stringify({activeBox,labelBox,betaBox}));
      assert.equal(await activeIcon.evaluate(el=>getComputedStyle(el).stroke),await contrast(),'active lock uses theme ink');
      assert.equal(await label.evaluate(el=>getComputedStyle(el).color),await contrast(),'active label uses theme ink');
      assert.equal(await inboxLock(p,true).getAttribute('aria-pressed'),'true');
      if(process.env.MP_INBOX_LOCK_SHOT&&n<2)await p.screenshot({path:process.env.MP_INBOX_LOCK_SHOT+'-'+n+'.png'});
    }
    await row(a).click();
    await row(a).getByText('Invite user',{exact:true}).waitFor({timeout:4000});
    await assertInviteAligned(a);
    assert.equal(await a.evaluate(()=>MPDM.target()),null,'the list should stay open before acceptance');
    assert.equal(await a.locator('.dmx-private-frame').count(),0);
    await a.locator('[data-open="group123"]').click();
    assert.equal(await a.evaluate(()=>MPDM.isEncryptionMode('group123')),true);
    assert.equal(await a.locator('.chat-inputrow').isVisible(),false,'an unsupported encrypted conversation cannot send ordinary messages');
    await back(a);await inboxLock(a,true).click();
    await a.locator('[data-open="abc123"]').click();
    assert.equal(await a.locator('.chat-inputrow').isVisible(),true);
    await a.evaluate(()=>{sessionStorage.removeItem('mp-chat-private-mode:0');sessionStorage.setItem('mp-chat-private:0:abc123','1');});
    await a.reload();
    assert.equal(await inboxLock(a,true).getAttribute('aria-pressed'),'true','a previously armed DM is not silently downgraded');
    console.log(engine.name(),'inbox lock alignment, tap target, cross-thread mode, fail-closed, legacy state');
    return;
  }

  if(invitesOff){
    await enable(a);
    await row(a).click();
    await a.getByText('Encrypted messaging isn’t set up for this chat yet.',{exact:true}).waitFor();
    assert.equal(await row(a).locator('.dmx-private-row-state:visible').count(),0);
    assert.equal(await a.locator('.dmx-private-frame').count(),0);
    assert.equal(await a.locator('.chat-inputrow').isVisible(),false);
    await inboxLock(a,true).click();await row(a).click();
    assert.equal(await a.locator('.chat-inputrow').isVisible(),true);
    assert.equal(await a.getByRole('button',{name:'Accept encrypted invite'}).count(),0);
    console.log(engine.name(),'direct invite controls absent, regular sending still available only after selecting regular mode');
    return;
  }
  if(mixedTrial&&!groupTrial){
    await row(b).click();
    assert.equal(await b.locator('.chat-inputrow').isVisible(),true);
    const restBottom=await b.locator('.chat-inputrow').evaluate(el=>el.getBoundingClientRect().bottom);
    await enable(a);
    await row(a).click();await row(a).getByText('Invite user',{exact:true}).waitFor();
    await row(a).click();await row(a).getByText('Invite sent',{exact:true}).waitFor();
    if(durableTrial){
      assert.equal(durableMessages.size,1,'sending produced a canonical ordinary DM');
      const delivered=[...durableMessages.values()][0];
      assert.equal(await b.locator('.dmx-secure-invite').count(),0,'no separate invitation card while its DM is not loaded');
      // The fixture’s boundary stands in for normal DM socket/history insertion.
      await b.evaluate(message=>{
        const row=document.createElement('div');
        row.className='chat-msg';row.dataset.dm=message.threadId;row.dataset.id=message.id;
        row.dataset.ts=String(message.ts);row.dataset.user=message.user;row.textContent=message.text;
        document.querySelector('.chat-msgs').append(row);
      },delivered);
      const message=b.locator('.chat-msg[data-id="journal-test-invite"]');
      const accept=message.getByRole('button',{name:'Accept encrypted invite'});
      await accept.waitFor();await accept.click();
      await message.getByText('Accepted',{exact:true}).waitFor();
      assert.equal(await b.locator('.dmx-secure-invite').count(),1);
      assert.equal(await message.locator('time').getAttribute('datetime'),new Date(delivered.ts).toISOString());
      assert.equal(durableMessages.size,1,'accepting updates the existing message and sends no duplicate');
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'invite is rendered on the actual DM row; accept stays in place');
      return;
    }
    const invite=b.locator('.chat-msgs').getByRole('button',{name:'Accept encrypted invite'});
    const stored=await db.prepare('SELECT expires FROM rooms WHERE a=? AND b=?').bind('u0:alice','u2:bob').first();
    const sentAt=stored.expires-604800000;
    const place=async(p,{defer=false,includeBefore=true}={})=>p.evaluate(({sentAt,defer,includeBefore})=>{
      const list=document.querySelector('.chat-msgs');
      window.MPChat.dmHasUnrenderedHistoryBefore=()=>defer;
      list.querySelectorAll('[data-timing-test]').forEach(n=>n.remove());
      for(const [label,ts] of [['Before invite',sentAt-15],['After invite',sentAt+15]]){
        if(label==='Before invite'&&!includeBefore)continue;
        const node=document.createElement('div');node.className='chat-msg';node.dataset.dm='abc123';
        node.dataset.ts=String(ts);node.dataset.timingTest='';node.textContent=label;
        list.append(node);
      }
    },{sentAt,defer,includeBefore});
    await invite.waitFor();
    await b.evaluate(()=>document.querySelector('.chat-msgs .chat-msg').remove());
    await place(b,{defer:true,includeBefore:false});
    await b.waitForFunction(()=>document.querySelector('.chat-msgs').textContent.includes('After invite'));
    assert.equal(await invite.count(),0,'an older invite does not appear as a top banner above an unloaded range');
    await place(b);
    await b.evaluate(()=>{
      const first=document.createElement('div');first.className='chat-msg';first.dataset.dm='abc123';
      first.dataset.ts='946684800000';first.textContent='Ordinary DM history';document.querySelector('.chat-msgs').prepend(first);
    });
    await invite.waitFor({timeout:8000});
    const inviteBubble=b.locator('.chat-msgs .dmx-secure-invite .chat-bubble');
    await inviteBubble.waitFor({timeout:1500});
    assert(await inviteBubble.getByRole('button',{name:'Accept encrypted invite'}).isVisible());
    const sent=inviteBubble.locator('time');
    assert.equal(await sent.getAttribute('datetime'),new Date(sentAt).toISOString());
    const timeline=async p=>p.locator('.chat-msgs').innerText();
    const between=async p=>{
      const content=await timeline(p);
      assert(content.indexOf('Before invite')<content.indexOf('Encrypted chat invite'));
      assert(content.indexOf('Encrypted chat invite')<content.indexOf('After invite'));
    };
    await between(b);
    const inviteBounds=await inviteBubble.boundingBox();
    assert(inviteBounds.width<255,'the invitation is a compact bubble, not a full-width banner');
    if(process.env.MP_INLINE_SHOT)await b.screenshot({path:process.env.MP_INLINE_SHOT+'-invite-dark.png'});
    await invite.click();
    const state=b.locator('.chat-msgs .dmx-secure-invite').getByText('Accepted',{exact:true});
    await state.waitFor();await between(b);
    assert.equal(await sent.getAttribute('datetime'),new Date(sentAt).toISOString());
    assert.equal(await invite.count(),0);
    if(process.env.MP_INLINE_SHOT)await b.screenshot({path:process.env.MP_INLINE_SHOT+'-accepted.png'});
    assert.equal(await b.locator('.chat-inputrow').isVisible(),true,'accepting does not turn on the secure composer');
    await back(b);await enable(b);
    let releaseCheck, checking=false;
    const hold=new Promise(resolve=>releaseCheck=resolve);
    await b.route('**/api/private/rooms',async route=>{
      if(route.request().frame().url().includes('#mixed/compose/')){checking=true;await hold;}
      await route.continue();
    });
    for(const p of [a,b]){
      await row(p).click();await p.locator('.dmx-private-frame').waitFor();
      await p.getByText('Ordinary DM history',{exact:true}).waitFor({state:'visible'});
      assert.equal(await p.locator('.chat-inputrow').isVisible(),false);
      frames.push(p.frameLocator('.dmx-private-frame'));
    }
    const deadline=Date.now()+10000;
    while(!checking&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
    assert(checking,'the secure device check is in progress');
    await frames[1].locator('#prepare-dock').waitFor({timeout:1500});
    assert.equal(await frames[1].getByRole('heading',{name:/Encrypted mode/}).isVisible(),false,'the old encryption sheet must not flash during checks');
    assert.equal(await b.locator('.chat-inputrow').isVisible(),false);
    releaseCheck();
    await place(a);
    await a.locator('.chat-msgs .dmx-secure-invite.is-mine').getByText('Accepted',{exact:true}).waitFor();
    await between(a);
    assert.equal(await a.locator('.chat-msgs .dmx-secure-invite time').getAttribute('datetime'),new Date(sentAt).toISOString());
    if(process.env.MP_INLINE_SHOT)await a.screenshot({path:process.env.MP_INLINE_SHOT+'-sender.png'});
    for(const f of frames)await f.getByLabel('Their full code').waitFor();
    const code=await frames[0].locator('#code').innerText();
    for(const [i,f] of frames.entries()){
      assert.equal(await f.locator('#code').innerText(),code);
      await f.getByText('Your code',{exact:true}).waitFor();
      assert.equal(await f.getByRole('heading',{name:'Compare device codes'}).isVisible(),false);
      const verifyBar=f.getByLabel('Their full code'), codeBox=await f.locator('#code').boundingBox();
      const barBox=await verifyBar.boundingBox(), frameBox=await [a,b][i].locator('.dmx-private-frame').boundingBox();
      assert(codeBox.y+codeBox.height<barBox.y,'the code is above the verification input');
      const native=p=>p.locator('#verify-bar').boundingBox();
      const verifyBox=await native(f);
      assert(frameBox.height<155,'the verification strip and composer fit in a compact dock');
      assert(Math.abs(verifyBox.y+verifyBox.height-restBottom)<=2,'verification cannot raise the message bar');
      assert(barBox.y+barBox.height<=780,'verification is in the viewport');
      if(process.env.MP_INLINE_SHOT)await [a,b][i].screenshot({path:process.env.MP_INLINE_SHOT+'-verify-'+i+'.png'});
      assert.equal(await f.getByLabel('Encrypted message').isVisible(),false);
      await verifyBar.fill('0'.repeat(64));
      await f.getByRole('button',{name:'Verify and enable sending'}).click();
      await f.getByText(/codes don’t match/).waitFor();
      assert.equal(await f.getByLabel('Encrypted message').isVisible(),false);
      assert(!payloads.some(data=>data.includes('0'.repeat(64))));
      await verifyBar.fill(code);
      await f.getByRole('button',{name:'Verify and enable sending'}).click();
      await f.locator('#send').getByText('Encrypted',{exact:true}).waitFor();
      assert.equal(await f.locator('#encrypted-composer-mode svg use').getAttribute('href'),'#mp-ui-lock');
      const glass=await f.locator('#send').evaluate(el=>getComputedStyle(el).backgroundColor);
      const ordinaryGlass=await [a,b][i].locator('.chat-inputrow .chat-inputbar').evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(glass,ordinaryGlass,'encrypted marker does not change the glass surface');
      assert(!payloads.some(data=>data.includes(code.replace(/\s/g,'').toLowerCase())));
    }
    const secret='Meet you after the show?';
    const field=await frames[0].getByLabel('Encrypted message').boundingBox();
    assert(field.y+field.height<=780,'encrypted composer remains in the viewport');
    await frames[0].getByLabel('Encrypted message').fill(secret);
    await frames[0].getByRole('button',{name:'Send',exact:true}).click();
    for(const p of [a,b]){
      const bubble=p.locator('.chat-msgs .dmx-secure-row').filter({hasText:secret});
      await bubble.waitFor();assert.equal((await bubble.locator('small').textContent()).trim(),'Encrypted');
      assert.equal(await bubble.locator('.dmx-encrypted-marker svg use').getAttribute('href'),'#mp-ui-lock');
      assert.equal(await bubble.locator('.dmx-encrypted-watermark').getAttribute('aria-hidden'),'true');
      await p.getByText('Ordinary DM history',{exact:true}).waitFor({state:'visible'});
      const order=await p.locator('.chat-msgs').innerText();
      assert(order.indexOf('Ordinary DM history')<order.indexOf(secret));
    }
    assert(!payloads.some(data=>data.includes(secret)));
    if(process.env.MP_INLINE_SHOT){
      await frames[1].getByLabel('Encrypted message').fill('Yeah. I’ll text you when I’m outside.');
      await frames[1].getByRole('button',{name:'Send',exact:true}).click();
      await b.getByText('Yeah. I’ll text you when I’m outside.',{exact:true}).waitFor();
      await b.evaluate(()=>{
        const list=document.querySelector('.chat-msgs');
        for(const node of list.querySelectorAll('.chat-msg')){
          const old=node.textContent, label={'Ordinary DM history':'Are you still coming tonight?', 'Before invite':'Yeah, just heading out.', 'After invite':'Perfect. See you in a bit.'}[old];
          if(!label)continue;
          const bubble=document.createElement('div');bubble.className='chat-bubble';bubble.textContent=label;
          if(old==='Before invite')node.classList.add('mine');
          node.replaceChildren(bubble);
        }
      });
      await frames[1].getByLabel('Encrypted message').fill('See you soon');
      await b.waitForTimeout(260);
      await b.screenshot({path:process.env.MP_INLINE_SHOT+'-full.png'});
    }
    await back(b);await inboxLock(b,true).click();await row(b).click();
    await b.getByText(secret,{exact:true}).waitFor();
    assert.equal(await b.locator('.chat-inputrow').isVisible(),true);
    // Simulate a new independent ordinary WebSocket delivery while the reader is mounted.
    await b.evaluate(()=>{
      const normal=document.createElement('div');
      normal.className='chat-msg';normal.dataset.dm='abc123';normal.dataset.ts=String(Date.now()+3000);
      normal.textContent='Ordinary newest message';document.querySelector('.chat-msgs').append(normal);
    });
    await b.waitForFunction(secret=>{
      const text=document.querySelector('.chat-msgs').innerText;
      return text.indexOf(secret)<text.indexOf('Ordinary newest message');
    },secret);
    assert.equal(await b.locator('.chat-msg').getByText('Encrypted',{exact:true}).count(),0);
    await back(b);
    assert.equal(await b.locator('.chat-msgs .dmx-secure-row').count(),0,'no decrypted DOM retained outside the thread');
    assert.deepEqual(errors,[]);
    if(process.env.MP_INLINE_SHOT)await a.screenshot({path:process.env.MP_INLINE_SHOT});
    console.log(engine.name(),'one mixed timeline, regular invite acceptance, mode-specific composer, decrypted markers, encrypted payload');
    return;
  }
  if(duoTrial){
   await enable(a);await row(a).click();
   const fa=a.frameLocator('.dmx-private-frame');
   await fa.getByText(/Waiting for 1 more/).waitFor();
   assert.equal(await fa.getByLabel('Encrypted message').isVisible(),false);
   assert.equal(await fa.getByLabel('The group’s full code').isVisible(),false);
   assert.equal(await a.locator('.chat-inputrow').isVisible(),false);
   await row(b).click();
   await fa.getByLabel('Encrypted message').waitFor({timeout:20000});
   assert.equal(await b.locator('.chat-inputrow').isVisible(),true);
   const secret='duo-auto payload';
   await fa.getByLabel('Encrypted message').fill(secret);
   await fa.getByRole('button',{name:'Send',exact:true}).click();
   for(const p of [a,b]){
    const bubble=p.locator('.dmx-secure-bubble').filter({hasText:secret});
    await bubble.waitFor({timeout:12000});
    assert.equal((await bubble.locator('small').textContent()).trim(),'Encrypted');
   }
   assert(!payloads.some(data=>data.includes(secret)));
   const access=await o.evaluate(async()=> (await fetch('/api/private-group/abc123/state',{headers:{authorization:'Bearer carol'}})).status);
   assert.equal(access,403);
   assert.deepEqual(errors,[]);
   console.log(engine.name(),'automatic two-party MLS, regular-mode receiver, no manual codes, ciphertext only');
   return;
  }
  if(groupTrial){
   for(const p of pages){
    await inboxLock(p,false).click();
    await p.locator('[data-open="group-01"]').click();
    assert.equal(await p.locator('.chat-inputrow').isVisible(),false);
    assert.equal(await p.evaluate(()=>MPDM.isEncryptionMode('group-01')),true);
    frames.push(p.frameLocator('.dmx-private-frame'));
   }
   for(const f of frames)await f.getByRole('button',{name:'Set up this device'}).click();
   await frames[0].getByRole('button',{name:'Prepare encrypted group'}).click();
   async function verify(members){
    for(const f of members)await f.getByLabel('The group’s full code').waitFor();
    const code=await members[0].locator('#code').innerText();
    for(const f of members)assert.equal(await f.locator('#code').innerText(),code);
    await members[0].getByLabel('The group’s full code').fill('0'.repeat(64));
    await members[0].getByRole('button',{name:'Verify and enable sending'}).click();
    await members[0].getByText(/full codes must match/).waitFor();
    assert.equal(await members[0].getByLabel('Encrypted message').isVisible(),false);
    for(const f of members){
     await f.getByLabel('The group’s full code').fill(code);
     await f.getByRole('button',{name:'Verify and enable sending'}).click();
    }
    for(const f of members)await f.getByLabel('Encrypted message').waitFor();
    return code;
   }
   async function sendText(text,members){
    await frames[0].getByLabel('Encrypted message').fill(text);
    await frames[0].getByRole('button',{name:'Send',exact:true}).click();
    for(const f of members){
     const source=mixedTrial?pages[frames.indexOf(f)].locator('.chat-msgs .dmx-secure-row'):f.locator('#messages article');
     const bubble=source.filter({hasText:text});
     await bubble.waitFor();
     assert.equal((await bubble.locator('small').textContent()).trim(),'Encrypted');
    }
    assert(!payloads.some(data=>data.includes(text)));
   }
   const before=await verify(frames);
   await sendText('isolated group mlstest message',frames);
   const removed=await groupWorker.dispatchFetch((realWorker?fakeOrigin:'http://localhost')+'/fixture/remove');
   assert.equal(removed.status,200);
   await frames[2].getByText(/no longer has access/).waitFor();
   assert.equal(await frames[2].getByLabel('Encrypted message').isVisible(),false);
   if(mixedTrial)assert.equal(await pages[2].locator('.chat-msgs .dmx-secure-row').count(),0,'removed devices no longer render decrypted history in the open thread');
   for(const f of frames.slice(0,2))await f.getByRole('button',{name:'Set up this device'}).click();
   await frames[0].getByRole('button',{name:'Prepare encrypted group'}).click();
   assert.notEqual(await verify(frames.slice(0,2)),before);
   await sendText('isolated group renewed secret',frames.slice(0,2));
   for(const [i,frame] of frames.slice(0,2).entries())await (mixedTrial?pages[i]:frame).getByText('isolated group mlstest message',{exact:true}).waitFor({timeout:3000});
   assert.equal(await (mixedTrial?pages[2]:frames[2]).getByText('isolated group renewed secret').count(),0);
   assert.deepEqual(errors,[]);
   if(process.env.MP_INLINE_SHOT)await pages[0].screenshot({path:process.env.MP_INLINE_SHOT});
   console.log(engine.name(),realWorker?'actual authenticated Worker:':'test relay:','group toggle, three verified devices, ciphertext only, immediate removal, fresh keys and encrypted indicator');
   return;
  }

  for(const p of [a,b])await enable(p);
  await row(a).click();
  await row(a).getByText('Invite user',{exact:true}).waitFor();
  await assertInviteAligned(a);
  assert.equal(await a.evaluate(()=>MPDM.target()),null);
  assert.equal(await a.locator('.dmx-private-frame').count(),0);
  if(process.env.MP_INVITE_SHOT)await a.screenshot({path:process.env.MP_INVITE_SHOT});
  await row(a).click();
  await row(a).getByText('Invite sent',{exact:true}).waitFor();
  await row(a).click();
  await row(a).getByText('Invite sent',{exact:true}).waitFor();
  assert.equal(await a.evaluate(()=>MPDM.target()),null);
  assert.equal(await a.locator('.dmx-private-frame').count(),0);
  await row(b).click();
  await row(b).getByText('Accept invite',{exact:true}).waitFor();
  await assertInviteAligned(b);
  if(process.env.MP_INVITE_SHOT)await b.screenshot({path:process.env.MP_INVITE_SHOT.replace(/\.png$/,'-dark.png')});
  assert.equal(await b.evaluate(()=>MPDM.target()),null);
  assert.equal(await b.locator('.dmx-private-frame').count(),0);
  await row(b).click();
  await row(b).getByText('Open encrypted DM',{exact:true}).waitFor();
  for(const p of [a,b]){
    await row(p).click();
    await p.locator('.dmx-private-frame').waitFor();
    assert.equal(await p.locator('.chat-inputrow').isVisible(),false);
    assert.equal(await p.evaluate(()=>MPDM.isEncryptionMode('abc123')),true);
    frames.push(p.frameLocator('.dmx-private-frame'));
  }
  const [aa,bb]=frames;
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
    await bubble.waitFor();assert.equal((await bubble.locator('small').textContent()).trim(),'Encrypted');
  }
  assert.equal(await a.getByText(secret).count(),0,'plaintext stays in the isolated frame UI');
  assert(!payloads.some(data=>data.includes(secret)));
  assert(routes.filter(x=>x.includes('/envelopes/')).length>=1);
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM frames').first()).n,1);
  await back(a);await inboxLock(a,true).click();
  await a.locator('[data-open="abc123"]').click();
  assert.equal(await a.locator('.dmx-private-frame').count(),0);
  assert.equal(await a.locator('.chat-inputrow').isVisible(),true);
  await back(a);await inboxLock(a,false).click();
  await a.locator('[data-open="abc123"]').click();
  await aa.getByText(secret,{exact:true}).waitFor();
  await o.locator('[data-open="group123"]').click();
  assert.equal(await o.locator('.dmx-private-toggle').count(),0);
  assert.equal(await o.evaluate(()=>MPDM.isEncryptionMode('group123')),false);
  assert.equal(await o.locator('.dmx-private-frame').count(),0);
  const room=(await db.prepare('SELECT id FROM rooms').first()).id;
  assert.equal(await o.evaluate(async id=>(await fetch('/api/private/'+id+'/setup',{headers:{authorization:'Bearer other'}})).status,room),403);
  assert.deepEqual(errors,[]);
  if(process.env.MP_INLINE_SHOT)await a.screenshot({path:process.env.MP_INLINE_SHOT});
  console.log(engine.name(),'inline toggle, mismatched code blocked, encrypted two-way visibility and indicator, no plaintext payload, off/on, group fail-closed');
 }catch(e){for(const f of frames)try{console.log(await f.locator('#status').textContent({timeout:500}));}catch(_){}console.log(errors);throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{server.closeAllConnections();server.close();await mf.dispose();if(groupWorker)await groupWorker.dispose()});
