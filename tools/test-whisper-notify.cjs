// Mocked regression (dc t757u): whispers notify the recipient in the app and open a whisper back.
// ?whisper=<user> (push tap) arms the reply; the live pop (Chat header or dock) opens it;
// hidden users stay quiet. Run: PW=/path/to/playwright node tools/test-whisper-notify.cjs
const {chromium}=require(process.env.PW||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const ROOT=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com';
const T={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
(async()=>{const b=await chromium.launch(Object.assign({args:['--no-sandbox']},process.env.CHROME?{executablePath:process.env.CHROME}:{}));
const me={username:'dc',points:5,hasRecovery:true,hasPassword:true,owner:true};let sock=null;
const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
await c.addInitScript(()=>{localStorage.setItem('chat_token','test-only');sessionStorage.setItem('rc_later','1');});
await c.routeWebSocket(/api\.misereperdue\.com/,s=>{sock=s;setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[{id:'m1',user:'spill',text:'Test',ts:Date.now()-60000}],online:2,caps:{private:1}})),40);});
await c.route('**/*',async r=>{const u=new URL(r.request().url());
 if(u.origin===ORIGIN){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:T[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
 if(!/misereperdue/.test(u.host))return r.fulfill({status:404,body:''});
 let d={ok:true,messages:[]};if(u.pathname==='/api/me')d={ok:true,user:me};else if(u.pathname==='/api/ws-ticket')d={ok:true,ticket:'t'};else if(u.pathname==='/api/notifications')d={ok:true,notifications:[{id:'w1',type:'whisper',kind:'whisper',from:'spill',preview:'yo',ts:Date.now()-5000,read:false}],unread:1};
 return r.fulfill({json:d,headers:{'access-control-allow-origin':'*'}});});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
const reply=async pop=>{const action=pop.getByRole('button',{name:'Reply'});await (await action.count()?action:pop).click();};
const ph=()=>p.locator('#chat .chat-inputbar textarea').first().getAttribute('placeholder');
// 1. push tap deep link
await p.goto(ORIGIN+'/?whisper=spill#journal');
await p.locator('#chat .chat-msg[data-id="m1"]').waitFor({timeout:10000});await p.waitForTimeout(300);
assert.match(await ph()||'',/Whisper to .*spill/i,'?whisper= arms a whisper back');
assert.equal(new URL(p.url()).search,'','?whisper= is stripped from the address');
await p.locator('#chat .chat-pm-x').first().click();await p.waitForTimeout(150);
assert.doesNotMatch(await ph()||'',/Whisper to/i,'whisper chip closes');
// 2. live pop on Chat, tap opens the whisper
const notif=(from,id)=>sock.send(JSON.stringify({t:'notif',n:{id,type:'whisper',kind:'whisper',from,preview:'yo',ts:Date.now(),read:false}}));
notif('spill','n1');const pop=p.locator('.mp-ntf:visible, .mp-toast:visible').filter({hasText:/whispered you/i});await pop.waitFor({timeout:3000});
assert.match(await pop.innerText(),/whispered you/i,'live pop says who whispered');
await reply(pop);await p.waitForTimeout(400);
assert.match(await ph()||'',/Whisper to .*spill/i,'tapping the pop arms a whisper back');
await p.locator('#chat .chat-pm-x').first().click();await p.waitForTimeout(2600);
// 3. hidden user stays quiet
await p.evaluate(()=>mpHide.hide('eve'));await p.waitForTimeout(3200);
notif('eve','n2');await p.waitForTimeout(600);
assert.equal(await p.locator('.mp-ntf:visible, .mp-toast:visible').filter({hasText:/whispered you/i}).count(),0,'hidden user whisper does not pop');
// 4. off Chat (Shop): the alert offers a reply; tapping it brings Chat up with the whisper armed
await p.evaluate(()=>{location.hash='#shop';});await p.waitForTimeout(1200);
notif('spill','n3');const dp=p.locator('.mp-ntf:visible, .mp-toast:visible').filter({hasText:/whispered you/i});await dp.waitFor({timeout:3000});
assert.match(await dp.innerText(),/whispered you/i,'pop off Chat');
await reply(dp);await p.waitForTimeout(900);
assert.ok(await p.locator('#journal.on').count(),'Reply brings Chat up');
assert.match(await ph()||'',/Whisper to .*spill/i,'Reply arms a whisper back');
await p.locator('#chat .chat-pm-x').first().click();await p.waitForTimeout(2600);
// 5. tray: a whisper row is tappable and opens the whisper back
await p.locator('.dmx-room-back').click();await p.evaluate(()=>MPForum.showNotifications());
const row=p.locator('.mp-ntf-row.is-link',{hasText:'whispered you'}).first();await row.waitFor({timeout:4000});
await row.click();await p.waitForTimeout(800);
assert.match(await ph()||'',/Whisper to .*spill/i,'tray whisper row arms a whisper back');
assert.deepEqual(errs,[],'no page errors');
console.log(JSON.stringify({passed:'whisper deep link, live pop tap, hidden user quiet, off-Chat alert opens whisper, tray row opens whisper'}));await b.close();})().catch(e=>{console.error(e);process.exit(1)});
