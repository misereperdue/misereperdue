// Synthetic mobile Grim DM. Do not send actual messages or game answers.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const base=path.resolve(__dirname,'..');
const engine=process.env.MP_ENGINE||'chromium';
const me={username:'dc',numId:17},friend={username:'friend',numId:18};
const dm={id:'test-dm-room',kind:'dm',members:[me,friend],lastTs:Date.now()};
const games=[
 {status:'active',score:160,total:5,index:4,round:{roundId:'round-4',prompt:'Name a TTC station on Line 1.',category:'Toronto',expiresAt:Date.now()+30000},lastResult:null},
 {status:'active',score:240,total:5,index:5,round:{roundId:'round-5',prompt:'Name an artist associated with Toronto hip hop.',category:'Hip Hop',expiresAt:Date.now()+30000},lastResult:{roundId:'round-4',outcome:'correct',points:80}},
 {status:'complete',score:240,total:5,index:5,round:null,lastResult:{roundId:'round-5',outcome:'incorrect',points:0}}
];
async function fixture(b,url,{reducedMotion='no-preference',colorScheme='dark',legacy=false,expiry=false,holdAnswer=false}={}){
 const c=await b.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme,reducedMotion,serviceWorkers:'block'});
 const calls=[];let step=-1,expires=0,releaseAnswer;
 const gate=new Promise(r=>releaseAnswer=r);
 const allowed='https://api.misereperdue.com';
 await c.route(/^https:/,async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==allowed)return route.abort();
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,DELETE,OPTIONS','access-control-allow-headers':'*'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  calls.push({method:req.method(),path:u.pathname,body:req.postDataJSON(),auth:req.headers().authorization});
  const ok=(data,status=200)=>route.fulfill({status,headers,json:data});
  const activeGame=()=>{const g=games[Math.min(2,step)];
   if(step===0)return {...g,round:{...g.round,expiresAt:expires}};
   if(step===1)return {...g,round:{...g.round,expiresAt:expires},...(expiry?{score:160,lastResult:{roundId:'round-4',outcome:'timeout',points:0}}:{})};
   return g;
  };
  const info=()=>({ok:true,day:'2026-12-20',serverNow:Date.now(),game:step<0?null:activeGame(),leaderboard:step===2?[{rank:1,handle:'northstar',score:400},{rank:2,handle:'afterhours',score:300}]:[],rank:step===2?12:null});
  if(u.pathname.startsWith('/api/grim/game')){
   if(legacy)return ok({error:'Not found'},404);
   if(u.pathname==='/api/grim/game/start'){step=0;expires=Date.now()+(expiry?410:30000);}
   if(expiry&&u.pathname==='/api/grim/game'&&step===0&&Date.now()>=expires){step=1;expires=Date.now()+30000;}
   if(u.pathname==='/api/grim/game/answer'){if(holdAnswer)await gate;step++;expires=Date.now()+30000;}
   return ok(info()).catch(e=>{if(!holdAnswer)throw e;});
  }
  if(u.pathname==='/api/grim/dm/history')return ok({turns:[{id:'11111111-1111-4111-8111-000000000001',ts:Date.now(),message:'An earlier DM',reply:'Still here.'}]});
  if(u.pathname==='/api/grim/dm'&&req.method()==='GET')return ok({available:true,memory:true,clearHistory:true,replyQuotes:true,deleteMessage:true});
  if(u.pathname==='/api/grim/dm'&&req.method()==='POST')return ok({id:'11111111-1111-4111-8111-000000000002',ts:Date.now(),reply:'Regular reply.'});
  if(u.pathname==='/api/dms')return ok({ok:true,threads:[dm]});
  if(u.pathname==='/api/dms/'+dm.id+'/messages')return ok({ok:true,thread:dm,messages:[]});
  if(u.pathname==='/api/chat/disappearing')return ok({ok:true,disappearingV1:{dm:true,group:true,globe:true,grim:false}});
  return ok({ok:true,user:me,threads:[dm],users:[],posts:[],messages:[],ticket:'fixture'});
 });
 const p=await c.newPage();p.setDefaultTimeout(6000);
 await p.addInitScript(theme=>{
  localStorage.setItem('chat_token','test-only');
  localStorage.setItem('mp_theme',theme);
  sessionStorage.setItem('mp-splash-shown','1');
  class Socket{constructor(){this.readyState=1}send(){}close(){}addEventListener(){}}
  Socket.OPEN=1;window.WebSocket=Socket;
  const native=window.visualViewport,ev=new EventTarget();let keyboard=null;
  Object.defineProperty(window,'visualViewport',{get:()=>({
    get height(){return keyboard??native.height;},get width(){return native.width;},
    get offsetTop(){return 0;},get offsetLeft(){return 0;},get pageTop(){return native.pageTop;},get scale(){return 1;},
    addEventListener:(...args)=>ev.addEventListener(...args),removeEventListener:(...args)=>ev.removeEventListener(...args)
  })});
  window.fixtureKeyboard=n=>{keyboard=n;ev.dispatchEvent(new Event('resize'));};
 },colorScheme);
 await p.goto(url+'/#chat',{waitUntil:'domcontentloaded'});
 const pinned=p.getByRole('button',{name:'grim, AI chat',exact:true});
 await pinned.tap();
 const chat=p.locator('#chat.dmx-grim'),field=chat.locator('.chat-inputbar textarea'),button=chat.locator('.chat-send');
 await chat.getByText('Still here.',{exact:true}).waitFor();
 const send=async v=>{await field.fill(v);await button.tap();};
 return {c,p,chat,calls,send,releaseAnswer};
}
async function run(b,url){
 const f=await fixture(b,url);
 try{
  const {p,chat,calls,send}=f;
  const input=chat.locator('.chat-inputbar textarea');
  await input.fill('/');await p.evaluate(()=>window.fixtureKeyboard(530));
  const play=chat.locator('.chat-command-hint[data-cue="play"] [data-cue-kind="play"]');
  await play.waitFor();
  assert.equal(await play.textContent(),'Play');
  assert.equal(await play.locator('svg').count(),1);
  assert.equal(calls.filter(x=>x.path.startsWith('/api/grim/game')).length,0,'typing only does not start a run');
  await input.fill('+');
  await chat.locator('.chat-command-hint[data-cue="music"]').waitFor();
  await p.evaluate(()=>window.fixtureKeyboard(null));
  await send('/play later');
  await chat.getByText('Regular reply.',{exact:true}).waitFor();
  assert.equal(calls.filter(x=>x.path==='/api/grim/game').length,0);
  assert.equal(await chat.locator('.grim-game-sky').count(),0);
  await send('/play');
  await chat.getByText('Your score appears on today’s board. Your answers stay private.',{exact:true}).waitFor();
  assert.equal(calls.filter(x=>x.path==='/api/grim/game/start').length,0);
  await chat.getByRole('button',{name:'Start challenge',exact:true}).tap();
  await chat.getByText(games[0].round.prompt,{exact:true}).waitFor();
  assert.equal(await chat.locator('.grim-game-sky').count(),1);
  assert.equal(await chat.getByText('Still here.',{exact:true}).count(),1);
  await send('Rosedale');
  await chat.getByText(games[1].round.prompt,{exact:true}).waitFor();
  await send('wrong answer');
  await chat.getByText('Today’s leaderboard',{exact:true}).waitFor();
  assert.deepEqual(calls.filter(x=>x.path==='/api/grim/game/answer').map(x=>x.body),[{roundId:'round-4',answer:'Rosedale'},{roundId:'round-5',answer:'wrong answer'}]);
  assert.deepEqual(calls.filter(x=>x.path==='/api/grim/dm'&&x.method==='POST').map(x=>x.body.message),['/play later']);
  assert.ok(calls.filter(x=>x.path.startsWith('/api/grim/game')).every(x=>x.auth==='Bearer test-only'));
  assert.equal(await chat.locator('.grim-game-score b').textContent(),'240');
  assert.equal(await chat.locator('.grim-game-leader-you').textContent(),'12You240');
  const sky=chat.locator('.grim-game-sky');
  assert.equal(await sky.count(),1,'result keeps the background');
  await p.waitForTimeout(2750);const still=await sky.evaluate(e=>e.toDataURL());
  await p.waitForTimeout(180);assert.equal(await sky.evaluate(e=>e.toDataURL()),still,'result settles to a still background');
  if(process.env.MP_TEST_ARTIFACTS)await p.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,'Grim-Game-Board.png')});
  await chat.getByRole('button',{name:'Leave challenge',exact:true}).tap();
  assert.equal(await chat.getByText('Today’s leaderboard',{exact:true}).count(),0);
  assert.equal(await chat.getByText('Still here.',{exact:true}).count(),1);
  const ordinary=p.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/grim/dm');
  await send('/exit');await ordinary;
  assert.equal(calls.filter(x=>x.path==='/api/grim/dm'&&x.method==='POST').at(-1).body.message,'/exit','/exit is not special outside the game');
 }finally{await f.c.close();}
 const light=await fixture(b,url,{colorScheme:'light',reducedMotion:'reduce'});
 try{
  await light.send('/play');
  await light.chat.getByRole('button',{name:'Start challenge',exact:true}).tap();
  await light.chat.getByText(games[0].round.prompt,{exact:true}).waitFor();
  const canvas=light.chat.locator('.grim-game-sky');
  await canvas.waitFor();
  const a=await canvas.evaluate(e=>e.toDataURL());await light.p.waitForTimeout(200);
  assert.equal(await canvas.evaluate(e=>e.toDataURL()),a,'reduced motion frame is static');
  if(process.env.MP_TEST_ARTIFACTS)await light.p.screenshot({path:path.join(process.env.MP_TEST_ARTIFACTS,'Grim-Game-Light.png')});
  await light.chat.getByRole('button',{name:'Back to Chats',exact:true}).tap();
  await canvas.waitFor({state:'detached'});
 }finally{await light.c.close();}
 const navigation=await fixture(b,url,{holdAnswer:true});
 try{
  await navigation.send('/play');
  await navigation.chat.getByRole('button',{name:'Start challenge',exact:true}).tap();
  await navigation.chat.getByText(games[0].round.prompt,{exact:true}).waitFor();
  const accepted=navigation.p.waitForRequest(req=>req.method()==='POST'&&req.url().endsWith('/api/grim/game/answer'));
  await navigation.send('a delayed answer');await accepted;
  await navigation.chat.getByRole('button',{name:'Back to Chats',exact:true}).tap();
  await navigation.p.locator('[data-open="test-dm-room"]').tap();
  const regular=navigation.p.locator('#chat:not(.dmx-grim)');
  const input=regular.locator('.chat-inputbar textarea');
  await input.fill('/');await navigation.p.evaluate(()=>window.fixtureKeyboard(530));
  await regular.locator('.chat-command-hint[data-cue="grim"]').waitFor();
  assert.equal(await regular.locator('.chat-command-hint[data-cue="play"]').count(),0);
  navigation.releaseAnswer();
  await navigation.p.waitForTimeout(200);
  assert.equal(await regular.locator('.grim-game-row,.grim-game-score,.grim-game-sky').count(),0);
  assert.equal(await regular.getByText(games[1].round.prompt,{exact:true}).count(),0);
 }finally{navigation.releaseAnswer();await navigation.c.close();}
 const timed=await fixture(b,url,{expiry:true});
 try{
  await timed.send('/play');
  await timed.chat.getByRole('button',{name:'Start challenge',exact:true}).tap();
  await timed.chat.getByText(games[1].round.prompt,{exact:true}).waitFor();
  assert.ok(await timed.chat.getByText('Time ran out',{exact:true}).isVisible());
  assert.equal(timed.calls.filter(x=>x.path==='/api/grim/game/answer').length,0);
 }finally{await timed.c.close();}
 const older=await fixture(b,url,{legacy:true});
 try{
  await older.send('/play');
  await older.chat.getByText('The daily challenge is unavailable right now.',{exact:true}).waitFor();
  assert.equal(await older.chat.locator('.grim-game-sky').count(),0);
  assert.equal(older.calls.filter(x=>x.path==='/api/grim/dm'&&x.method==='POST').length,0);
 }finally{await older.c.close();}
}
(async()=>{
 const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),file=path.join(base,u.pathname==='/'?'index.html':u.pathname);
  if(!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let b;
 try{
  b=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  await run(b,'http://127.0.0.1:'+server.address().port);
  console.log(engine,'grim daily game routing, score, leaderboard, reduced-motion, teardown, and old API fallback passed');
 }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
