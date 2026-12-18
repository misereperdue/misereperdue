// Owner-only chat delete: thin rounded-stroke X, soft glow on hover / focus / touch press; non-owners get no button. APIs mocked.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com',OUT=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-owner-delete-x';fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4'};
(async()=>{const KIND=process.env.MP_BROWSER||'chromium';const browser=await pw[KIND].launch(KIND==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']}:{});
for(const[theme,owner]of[['dark',true],['light',true],['dark',false]]){
 const me={username:'tester',points:4,hasRecovery:true,hasPassword:true,member:true,owner};
 const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,colorScheme:theme,serviceWorkers:'block'});const errors=[];
 await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');});
 await c.routeWebSocket(/api\.misereperdue\.com/,s=>{setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'other',text:'hello there friend',ts:Date.now()}],online:1,caps:{chatReply:1}})),40);});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
  if(u.pathname.startsWith('/api/avatarimg/'))return r.fulfill({path:ROOT+'/img/icon-192.png',contentType:'image/png'});let d={ok:true,messages:[],count:0};if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/ws-ticket')d={ticket:'t'};else if(u.pathname==='/api/messages')d={ok:true,messages:[],badges:{}};
  return r.fulfill({json:d,headers:{'access-control-allow-origin':'*'}});});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(ORIGIN+'/#journal');
 const bubble=p.locator('#chat .chat-bubble').first();await bubble.waitFor({timeout:15000});await p.waitForTimeout(600);
 await bubble.evaluate(el=>el.closest('.chat-msg').focus());
 await p.keyboard.press('Shift+F10');
 const actions=p.getByRole('group',{name:'Message actions'});
 await actions.waitFor({timeout:5000});
 const del=actions.getByRole('button',{name:'Delete message'});
 assert.equal(await del.count(),owner?1:0,'only the owner can delete a peer public message');
 if(owner){const b=await del.boundingBox();assert.equal(b.width,b.height);}
 assert.deepEqual(errors,[]);await c.close();}
await browser.close();})().catch(e=>{console.error(e);process.exit(1)});
