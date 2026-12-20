const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const {chromium,devices}=require('playwright'), root=path.join(__dirname,'..');
const type={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const me={username:'writer',numId:1,member:true}, peer={username:'friend',numId:2,member:true};
const thread={id:'fixture-solo',kind:'dm',members:[me,peer],lastTs:1};

async function check(browser,url,colorScheme){
 const c=await browser.newContext({...devices['iPhone 13'],colorScheme,serviceWorkers:'block'});
 const lookups=[];
 try{
  await c.route(/^https:/,async r=>{
   const u=new URL(r.request().url());
   if(u.hostname!=='api.misereperdue.com'&&u.hostname!=='itunes.apple.com')return r.abort();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
   const reply=json=>r.fulfill({status:200,headers,json});
   const query=u.hostname==='itunes.apple.com'?u.searchParams.get('term'):u.pathname==='/api/music/search'?u.searchParams.get('q'):null;
   if(query&&/^queue-smoke-/.test(query)){
    await new Promise(resolve=>lookups.push({query,host:u.hostname,resolve}));
    return reply(u.hostname==='itunes.apple.com'?{results:[]}:{ok:true,tracks:[]});
   }
   if(u.pathname==='/api/chat/disappearing')return reply({ok:true,disappearingV1:{dm:true}});
   return reply({ok:true,user:me,threads:[thread],thread,messages:[],posts:[],users:[],ticket:'fixture-only'});
  });
  const p=await c.newPage();
  await p.addInitScript(()=>{
   localStorage.setItem('chat_token','fixture-only');sessionStorage.setItem('mp-splash-shown','1');
   class Socket {constructor(){this.readyState=1;} send(){} close(){} addEventListener(){}}
   Socket.OPEN=1;window.WebSocket=Socket;
   Object.defineProperty(navigator,'standalone',{get:()=>true});
   const native=window.visualViewport,ev=new EventTarget();let height=0;
   Object.defineProperty(window,'visualViewport',{get:()=>({get height(){return height||native.height;},get width(){return native.width;},offsetTop:0,offsetLeft:0,scale:1,
    addEventListener:(...args)=>ev.addEventListener(...args),removeEventListener:(...args)=>ev.removeEventListener(...args)})});
   window.fixtureKeyboard=(h)=>{height=h;ev.dispatchEvent(new Event('resize'));};
  });
  await p.goto(url+'/#chat',{waitUntil:'domcontentloaded'});
  await p.locator('[data-open="fixture-solo"]').tap();
  const field=p.locator('#chat .chat-inputbar textarea');
  await field.focus();await p.evaluate(()=>fixtureKeyboard(530));
  await p.locator('.chat-command-hint').waitFor();
  for(let j=0;j<10;j++)await field.fill('+queue-smoke-'+j);
  const until=Date.now()+3000;
  while(lookups.length<6&&Date.now()<until)await p.waitForTimeout(30);
  await p.waitForTimeout(140);
  const names=()=>[...new Set(lookups.map(x=>x.query))].sort();
  const first=['queue-smoke-0','queue-smoke-1','queue-smoke-2'];
  assert.deepEqual(names(),first,'only three active queries may request providers');
  assert.equal(lookups.length,6,'two requests per active query');
  for(const q of lookups.filter(x=>x.query===first[0]))q.resolve();
  const next=Date.now()+3000;
  while(lookups.filter(x=>x.query==='queue-smoke-9').length<2&&Date.now()<next)await p.waitForTimeout(30);
  assert.deepEqual(names(),[...first,'queue-smoke-9'],'newest input runs next; stale prefixes never start');
  await field.fill('');
  lookups.forEach(q=>q.resolve());
  console.log(colorScheme,'music query budget and newest-first queue verified');
 }finally{lookups.forEach(q=>q.resolve());await c.close();}
}
(async()=>{
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
  res.setHeader('content-type',type[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let b;
 try{
  b=await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
  for(const theme of ['light','dark'])await check(b,'http://127.0.0.1:'+server.address().port,theme);
 }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
