// Exercise the shared inbox, header, composer and real rendered bubbles with fake accounts.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const root=path.join(__dirname,'..'),engine=process.env.MP_ENGINE||'webkit';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml'};
const me={username:'fixture_me',numId:17},other={username:'fixture_friend',numId:18};
const thread={id:'grim-fixture-real-dm',kind:'dm',members:[me,other],notificationsMuted:false,lastTs:Date.now()};
async function run(browser,url,colorScheme){
 const c=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme,serviceWorkers:'block'});
 const requests=[],sends=[]; let reply;
 const mockReply=new Promise(resolve=>reply=resolve);
 try{
  await c.route(/^https:/,async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.hostname!=='api.misereperdue.com')return route.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   requests.push([req.method(),u.pathname]);
   const ok=data=>route.fulfill({status:200,headers,json:data});
   if(u.pathname==='/api/grim/dm'){
    if(req.method()==='GET')return ok({available:true});
    sends.push(req.postDataJSON());
    await mockReply;
    return ok({reply:'A private test reply.'});
   }
   if(u.pathname==='/api/dms')return ok({ok:true,threads:[thread]});
   if(u.pathname==='/api/dms/'+thread.id+'/messages')return ok({ok:true,thread,messages:[]});
   if(u.pathname==='/api/messages')return ok({ok:true,messages:[],caps:{chatReply:1,dm:1}});
   return ok({ok:true,user:me,threads:[],users:[],posts:[],messages:[],ticket:'fixture'});
  });
  const p=await c.newPage();p.setDefaultTimeout(12000);
  await p.addInitScript(theme=>{
   localStorage.setItem('chat_token','not-a-real-token');
   localStorage.setItem('mp-inbox-actions-v1:id:17',JSON.stringify({pins:['grim-fixture-real-dm']}));localStorage.setItem('mp_theme',theme);
   sessionStorage.setItem('mp-splash-shown','1');
   window.socketPackets=[];
   class Socket{constructor(){this.readyState=1}send(raw){socketPackets.push(JSON.parse(raw))}close(){}addEventListener(){}}
   Socket.OPEN=1;window.WebSocket=Socket;
  },colorScheme);
  await p.goto(url+'/#chat',{waitUntil:'domcontentloaded'});
  const pinned=p.getByRole('button',{name:'grim, AI chat',exact:true});
  await pinned.waitFor();
  const badge=pinned.locator(".dmx-pinned-title > .dmx-inbox-badge.mp-cd-box");
  const dome=badge.locator("svg[data-bot-badge=dome]");
  await dome.waitFor({timeout:3000});
  const mark=await dome.evaluate(svg=>{
    const shell=svg.closest(".mp-cd-box"), name=shell.previousElementSibling;
    const reference=document.createElement("span");reference.className="mp-cd-box";document.body.append(reference);
    const cs=getComputedStyle(shell),expected=getComputedStyle(reference);
    const result={regularBadge:!!svg.closest(".chat-badge[aria-label='Bot badge']"),name:name.textContent,
      shell:cs.backgroundColor===expected.backgroundColor&&cs.boxShadow===expected.boxShadow,
      glyph:getComputedStyle(svg).color,accent:getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
      x:svg.getBoundingClientRect().width,
      eyes:svg.querySelectorAll("[data-dome-eye]").length};
    reference.remove();return result;
  });
  assert.deepEqual(mark,{regularBadge:true,name:"grim",shell:true,glyph:colorScheme==="dark"?"rgb(169, 215, 245)":"rgb(10, 18, 48)",accent:colorScheme==="dark"?"#a9d7f5":"#0a1230",x:14,eyes:2});
  if(process.env.MP_SHOTS) {
    fs.mkdirSync(process.env.MP_SHOTS,{recursive:true});
    await pinned.screenshot({path:path.join(process.env.MP_SHOTS,"dome-"+colorScheme+".png")});
  }
  const tapAndInspect=(name)=>p.evaluate(name=>{
    const source=document.querySelector(name==='Grim'?'.grim-dm-tile':'.dmx-pinned-grid [data-open="grim-fixture-real-dm"]');
    source.click();
    const layer=document.querySelector('[data-dmx-pin-flight]');
    const dest=document.querySelector(name==='Grim'?'.dmx-head .grim-dm-header-avatar svg':'.dmx-head .dmx-head-avatar img');
    const avatar=layer?.querySelector(name==='Grim'?'svg.dmx-open-pin-stamp':'img');
    const motion=avatar?.getAnimations().find(a=>a.id==='dm-chat-pin-face');
    const head=document.querySelector('.dmx-pane > .dmx-head');
    const handoff=head?.getAnimations().find(a=>a.id==='dm-chat-pin-handoff');
    const cross=dest?.getAnimations().find(a=>a.id==='dm-chat-pin-dock');
    return {layer:!!layer, avatar:!!avatar, fakeRow:!!layer?.querySelector('.dmx-open-proxy'),
      ring:!!layer?.querySelector('.dmx-open-pin-frame'),
      path:motion?.effect.getKeyframes().map(f=>f.transform).slice(0,6),
      reveal:handoff?.effect.getKeyframes(), docking:cross?.effect.getKeyframes().map(f=>[f.offset,f.opacity])};
  },name);
  const verify=(info,grim)=>{
    assert.ok(info.layer&&info.avatar&&!info.fakeRow,'the pinned artwork flies without a proxy row');
    assert.equal(info.ring,!grim,'only photo pins carry their rim, not Grim');
    assert.ok(new Set(info.path).size>=5,'avatar follows a continuous sampled arc');
    assert.ok(info.reveal.every(f=>f.translate===undefined),'pill never shifts the landing location');
    assert.deepEqual(info.docking,[[0,'0'],[.86,'0'],[1,'1']],'header avatar blends in where the pin lands');
  };
  verify(await tapAndInspect('Grim'),true);
  await p.locator('[data-dmx-pin-flight]').waitFor({state:'detached'});
  await p.getByRole('button',{name:'Back to Chats'}).tap();
  await pinned.waitFor();
  const contact=p.locator('.dmx-pinned-grid [data-open="grim-fixture-real-dm"]');
  await contact.locator('img').evaluate(img=>img.decode());
  verify(await tapAndInspect('Contact'),false);
  await p.locator('[data-dmx-pin-flight]').waitFor({state:'detached'});
  await p.getByRole('button',{name:'Back to Chats'}).tap();
  await pinned.waitFor();
  await p.emulateMedia({reducedMotion:'reduce'});
  const reduced=await tapAndInspect('Grim');
  assert.equal(reduced.layer,false,'Reduce Motion opens the view without a flight');
  assert.equal(reduced.reveal,undefined);
  console.log(engine,colorScheme,'Grim stamp, contact arc, exact docking and Reduce Motion pass');
 }finally{reply();await c.close();}
}
(async()=>{
 const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const s=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  if(route==='/'){res.setHeader('content-type','text/html');return res.end(index);}
  const f=path.join(root,route);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
  res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>s.listen(0,'127.0.0.1',r));let b;
 try{
  b=engine==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  for(const theme of ['dark','light'])await run(b,'http://127.0.0.1:'+s.address().port,theme);
 }finally{await b?.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
