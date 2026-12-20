// These are isolated chat records; both the sender's and recipient's
// deletes are delivered through the same fixture websocket.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const origin='https://misereperdue.com', root=path.resolve(__dirname,'..');
const me={username:'test_m',numId:1,member:true,hasPassword:true,hasRecovery:true};
const peer={username:'test_p',numId:2};
const lane={id:'album-dm',kind:'dm',members:[me,peer]};
const now=Date.now(), model=[
  {id:'photo-a',user:peer.username,ts:now-4000,text:'',media:{id:'fixture1',kind:'image',width:180,height:300}},
  {id:'text-between',user:me.username,ts:now-3000,text:'A break between the album cards'},
  {id:'photo-b',user:peer.username,ts:now-2000,text:'',media:{id:'fixture2',kind:'image',width:300,height:180}}
];
const type={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const h={'access-control-allow-origin':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'*'};
(async()=>{
 const b=process.env.MP_ENGINE==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const c=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
  await c.addInitScript(()=>{
    localStorage.setItem('chat_token','fixture-photos');
    sessionStorage.setItem('mp-splash-shown','1');
    class TestSocket {constructor(){this.readyState=1;window.fixtureSocket=this;}close(){}addEventListener(){}send(){}}
    TestSocket.OPEN=1;window.WebSocket=TestSocket;
  });
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin){
      const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      if(fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file,contentType:type[path.extname(file)]||'application/octet-stream'});
      return r.fulfill({status:404,body:''});
    }
    if(u.hostname!=='api.misereperdue.com')return r.abort();
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
    const reply=json=>r.fulfill({status:200,headers:h,json});
    if(u.pathname==='/api/me')return reply({ok:true,user:me});
    if(u.pathname==='/api/dms')return reply({ok:true,threads:[lane]});
    if(u.pathname.endsWith('/album-dm/messages'))return reply({ok:true,thread:lane,messages:model});
    if(u.pathname.startsWith('/api/media/fixture'))return r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="360"><rect width="240" height="360"/></svg>'});
    return reply({ok:true,user:me,users:[],messages:[],posts:[],ticket:'fixture'});
  });
  const p=await c.newPage();
  await p.goto(origin+'/#chat');
  await p.locator('[data-open="album-dm"]').tap();
  await p.locator('[data-id="photo-b"] .chat-photo-card').waitFor({state:'attached'});
  await p.waitForFunction(()=>typeof window.fixtureSocket?.onmessage==='function');
  const remove=id=>p.evaluate(id=>window.fixtureSocket.onmessage({data:JSON.stringify({t:'del',id})}),id);
  const album=()=>p.locator('.chat-msg[data-dm="album-dm"]').evaluateAll(rows=>rows.map(row=>{
    const card=row.querySelector('.chat-photo-card');
    return {id:row.dataset.id,stacked:row.classList.contains('chat-photo-stacked'),tab:card?.tabIndex??null,hidden:card?.hasAttribute('aria-hidden')??null};
  }));
  assert.deepEqual((await album()).map(x=>x.stacked),[false,false,false]);
  await remove('text-between');
  assert.deepEqual(await album(),[{id:'photo-a',stacked:true,tab:0,hidden:false},{id:'photo-b',stacked:true,tab:-1,hidden:true}],
    'Removing the intervening message should create the same carousel as loading the remaining messages fresh');
  await remove('photo-a');
  assert.deepEqual(await album(),[{id:'photo-b',stacked:false,tab:0,hidden:false}],
    'The surviving photo should become an accessible standalone photo immediately');
  console.log('Photo carousel promptly reflows and restores tab/ARIA state after both delete cases.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
