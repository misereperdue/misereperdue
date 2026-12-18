const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com',stamp=Date.now();
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const me={username:'fixture',numId:1,member:true,hasRecovery:true,hasPassword:true},other={username:'riley',numId:2},dm={id:'poof-room',kind:'dm',members:[me,other]};
const rows=Array.from({length:8},(_,i)=>({id:'line-'+i,user:i===6?'fixture':'riley',text:i===6?'This message is the one I am deleting.':'One of the messages nearby',ts:stamp-(8-i)*5000}));
const dms=rows.map(x=>({...x,id:'dm-'+x.id,threadId:dm.id}));
(async()=>{const b=await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
try{for(const mode of ['dark','light','reduced','leave','reduce-in-flight']){
 let pending,fail=false;
 const c=await b.newContext({...devices['iPhone 13'],viewport:{width:375,height:812},ignoreHTTPSErrors:true,serviceWorkers:'block',colorScheme:mode==='light'?'light':'dark',reducedMotion:mode==='reduced'?'reduce':'no-preference'});
 await c.addInitScript(mode=>{localStorage.setItem('chat_token','fixture');localStorage.setItem('mp_theme',mode==='light'?'light':'dark');sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');Object.defineProperty(navigator,'standalone',{get:()=>true});class TestSocket{readyState=3;close(){}addEventListener(){}}window.WebSocket=TestSocket;TestSocket.OPEN=1;new MutationObserver(items=>{for(const m of items)for(const node of m.addedNodes)if(node.classList?.contains('chat-delete-poof'))(window.poofEvents||=[]).push({text:node.textContent,hidden:node.getAttribute('aria-hidden')});}).observe(document,{subtree:true,childList:true});},mode);
 await c.route('**/*',async r=>{
 const u=new URL(r.request().url());const p=u.pathname;
 if(u.origin===origin){
  const local=path.join(root,p==='/'?'index.html':decodeURIComponent(p));
  if(fs.existsSync(local)&&fs.statSync(local).isFile())return r.fulfill({path:local,contentType:types[path.extname(local)]||'application/octet-stream'});
  return r.fulfill({status:404,body:''});
 }
 if(u.hostname!=='api.misereperdue.com')return r.abort();
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
 if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
 const j=x=>r.fulfill({json:x,headers});
 if(p==='/api/messages')return j({ok:true,messages:rows,caps:{private:1,dm:1,chatReply:1}});
 if(p==='/api/dms')return j({ok:true,threads:[dm]});
 if(p==='/api/dms/poof-room/messages')return j({ok:true,thread:dm,messages:dms});
 if(p==='/api/online')return j({ok:true,users:[me,other]});
 if(p==='/api/delete'){
  const msg=r.request().postDataJSON();A.ok(['line-6','dm-line-6'].includes(msg.id));
  await new Promise(resolve=>{pending=resolve});
  return j(fail?{ok:false,error:'Fixture declined'}:{ok:true});
 }
 if(p.startsWith('/api/user/'))return j({ok:true,user:other});
 return j({ok:true,user:me,ticket:'fixture',messages:[],threads:[],posts:[],users:[]});
 });
 const p=await c.newPage();await p.goto(origin+'/#journal',{waitUntil:'domcontentloaded'});
 if(mode==='light'){
  const g=p.locator('.dmx-globe-row');await g.waitFor();await g.evaluate(e=>e.click());
 } else {
  const g=p.locator('[data-open="poof-room"]');await g.waitFor();await p.waitForTimeout(400);await g.tap();
  await p.locator('#chat.dmx-thread').waitFor();await p.evaluate(rows=>MPChat.dmIngest('poof-room',rows,true),dms);
 }
 const id=(mode==='light'?'':'dm-')+'line-6',target=p.locator('.chat-msg[data-id="'+id+'"]');
 const choose=async ()=>{
  const bubble=target.locator('.chat-bubble');await bubble.waitFor();await bubble.scrollIntoViewIfNeeded();
  await bubble.evaluate(n=>{const r=n.getBoundingClientRect(),x=Math.floor(r.left+r.width/2),y=Math.floor(r.top+r.height/2);
   for(const [type,dx] of [['touchstart',0],['touchmove',-18],['touchmove',-72],['touchend',-72]]) {const e=new Event(type,{bubbles:true,cancelable:true});const t={identifier:1,target:n,clientX:x+dx,clientY:y};Object.defineProperties(e,{touches:{value:type==='touchend'?[]:[t]},changedTouches:{value:[t]}});n.dispatchEvent(e);}
  });
  await p.getByRole('button',{name:'Delete message'}).tap();
  for(let i=0;i<50&&!pending;i++)await p.waitForTimeout(20);
  A.ok(pending,'delete request missing');A.equal(await target.count(),1,'must not remove before confirmation');A.equal(await p.evaluate(()=>window.poofEvents?.length||0),0);
 };
 if(mode==='dark'){
  fail=true;await choose();pending();pending=null;
  await p.getByText('Fixture declined',{exact:false}).waitFor({timeout:4000,state:'attached'});A.equal(await p.evaluate(()=>window.poofEvents?.length||0),0);
  fail=false;await p.getByRole('button',{name:'Delete message'}).tap();
  for(let i=0;i<50&&!pending;i++)await p.waitForTimeout(20);A.ok(pending);
 }else await choose();
 pending();pending=null;
 await target.waitFor({state:'detached'});
 if(mode==='leave'||mode==='reduce-in-flight'){
  await p.locator('.chat-delete-poof').waitFor({state:'attached'});
  if(mode==='leave')await p.locator('.dmx-head [data-act="back"]').first().evaluate(b=>b.click());
  else await p.emulateMedia({reducedMotion:'reduce'});
  await p.locator('.chat-delete-poof').waitFor({state:'detached'});
  const pinned=await p.evaluate(()=>[...document.querySelectorAll('.chat-msg[data-id]')].some(n=>n.getAnimations().some(a=>a.playState==='paused')));
  A.equal(pinned,false,'leaving or enabling Reduce Motion releases held rows');
  await c.close();
  continue;
 }
 if(mode!=='reduced'){
  const read=()=>p.evaluate(()=>[...document.querySelectorAll('.chat-msg[data-id]')].flatMap(n=>n.getAnimations().filter(a=>a.effect?.getKeyframes().some(k=>k.translate!==undefined)).map(a=>({state:a.playState,time:a.currentTime}))));
  const first=await read();
  A.ok(first.length>0&&first.every(a=>a.state==='paused'&&a.time===0),'nearby messages must stay put while the puff plays');
  await p.waitForFunction(()=>{const puff=document.querySelector('.chat-delete-poof');return !puff||puff.lastElementChild.getAnimations()[0]?.currentTime>=260;});
  const held=await read();
  A.ok(held.length>0&&held.every(a=>a.state==='paused'&&a.time===0),'rows remain held through the visible puff');
  await p.locator('.chat-delete-poof').waitFor({state:'detached'});
  const glide=await read();
  A.ok(glide.length>0&&glide.every(a=>a.state==='running'),'glide starts only after puff completes');
 }
 const got=await p.evaluate(()=>window.poofEvents||[]);
 A.deepEqual(got,mode==='reduced'?[]:[{text:'',hidden:'true'}]);
 if(mode!=='reduced'){
  const fx=p.locator('.chat-delete-poof');
  A.equal(await fx.count(),0);
 }
 console.log(mode+': confirmed Delete, no early effects, effect is noninteractive and cleans up');
 await c.close();
}}
finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
