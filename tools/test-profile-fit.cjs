// Verify full-profile height for a densely populated owner account.
// Browser and all APIs are mocked; no real profile, payments or purchases are used.
// Run with MP_CHROMIUM_PATH and Playwright available via NODE_PATH.
const {chromium,webkit,devices}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),HOST='https://misereperdue.com',DIR=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-power-badges';
const MIME={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2','.json':'application/json'};
const entries=[['glow','Glow'],['ink','Ink'],['bubble','Bubble'],['echo','Echo'],['glitch','Glitch'],['melt','Melt'],['aura','Aura'],['halo','Halo'],['rgb','RGB'],['sphere','Sphere'],['hat','Hat'],['couture','Chanel Beanie'],['louis','Louis Beanie'],['charm','Charms'],['diamond','Diamond'],['emerald','Emerald'],['ruby','Ruby'],['heart','Sacred Heart']];
const me={username:'badgefixture',numId:1,owner:true,points:110127,member:true,hasRecovery:true,hasPassword:true,status:'online',createdAt:'2026-10-09T12:00:00.000Z',badges:['verified','every','member'],shownBadges:['verified','every'],activeBadge:'verified',bio:'No Messages[English.] — A longer profile bio that takes up a few lines on a small iPhone but should stay fully readable.',followersCount:12,followingCount:3,listening:{title:'Sample Track',artist:'Sample Artist',explicit:true,album:'Demo',artistArt:''},powers:['glow','ink','halo','echo','bubble','glitch','melt','aura','rgb','sphere','diamond','emerald','ruby','charm','hat','heart'],powersOn:['ink','melt','hat','sphere'],powerSettings:{hat:{style:'beanie'}}};
const catalog=entries.map(([id,name])=>({id,name,icon:'✦',price:50,desc:'Synthetic fixture',kind:['couture','louis'].includes(id)?'hatstyle':['diamond','emerald','ruby','heart'].includes(id)?'charm':'effect'}));
fs.mkdirSync(DIR,{recursive:true});
const engine=process.env.MP_ENGINE||'chromium';
(async()=>{const b=await (engine==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));
try{for(const [theme,width] of [['light',375],['dark',375],['dark',320]]){
const c=await b.newContext({...devices['iPhone 13'],viewport:{width,height:width===320?667:812},deviceScaleFactor:2,reducedMotion:'reduce',colorScheme:theme,serviceWorkers:'block'});
await c.addInitScript(theme=>{
 localStorage.setItem('chat_token','fixture-only');localStorage.setItem('mp_theme',theme);
 localStorage.setItem('mp_taxloc',JSON.stringify({country:'CA',postal:'M5H 1A1'}));
 sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');
 const get=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(t,...args){return String(t).startsWith('webgl')?null:get.call(this,t,...args)};
},theme);
await c.routeWebSocket(/api\.misereperdue\.com/,ws=>setTimeout(()=>ws.send(JSON.stringify({t:'hello',you:me,messages:[],caps:{}})),45));
await c.route('**/*',async r=>{
 const u=new URL(r.request().url()),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
 if(u.origin===HOST){const f=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:MIME[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});}
 if(u.hostname==='js.stripe.com')return r.fulfill({body:'window.Stripe=function(){return {elements:function(){return {create:function(){return {on:function(){},mount:function(){},destroy:function(){}}},update:function(){}}}}}',contentType:'text/javascript'});
 if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
 const d=u.pathname==='/api/powers'?{ok:true,catalog,owned:me.powers,on:me.powersOn,stars:200}:{ok:true,user:me,ticket:'fixture',messages:[],threads:[],posts:[],users:[]};
 return r.fulfill({json:d,headers:h});
});
const p=await c.newPage();p.setDefaultTimeout(10000);await p.goto(HOST+'/#journal');await p.waitForFunction(()=>window.MPPowerIcon&&window.MPChat?.openUserSheet);
await p.evaluate(()=>MPChat.openUserSheet('badgefixture'));const compact=p.locator('.mp-profile-summary-open');await compact.waitFor();await compact.evaluate(e=>e.click());
const pill=p.locator('.mp-pb-pow-pill');await pill.waitFor();
await p.locator('#mp-profile-bar[data-phase=full] .mp-profile-song').waitFor();
const measure=()=>p.locator('#mp-profile-bar').evaluate(root=>{
  const s=root.querySelector('.mp-profile-bar-scroll');
  return {client:s.clientHeight,scroll:s.scrollHeight,root:root.offsetHeight};
});
const base=await measure();console.log(theme,width,'collapsed',JSON.stringify(base));await p.locator('#mp-profile-bar').screenshot({path:path.join(DIR,engine+'-'+theme+'-'+width+'-collapsed.png')});
await pill.evaluate(e=>e.click());await p.waitForTimeout(300);
const more=await measure();console.log(theme,width,'expanded',JSON.stringify(more));
await p.locator('#mp-profile-bar').screenshot({path:path.join(DIR,engine+'-'+theme+'-'+width+'-expanded.png')});
 assert.ok(base.scroll<=base.client+1,'collapsed profile has no overflow');
 if(width===375) assert.ok(more.scroll<=more.client+1,'all powers fit on the 12 mini layout');
 else {
   assert.ok(more.scroll>more.client,'short screens retain accessible overflow');
   assert.ok(await p.locator('.mp-profile-bar-scroll').evaluate(s=>{
     s.scrollTop=s.scrollHeight;
     return Math.abs(s.scrollHeight-s.clientHeight-s.scrollTop)<=1;
   }),'can reach the bottom of the card on shorter screens');
 }
 assert.equal(await p.locator('.mp-pb-pow-list .mp-pb-pow-item').count(),16);
 assert.ok(await p.locator('.mp-pb-act').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44)));
await c.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
