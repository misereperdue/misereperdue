// Exercise the real shared dock morph and FM studio using synthetic API responses.
const {webkit,chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');const root=path.resolve(__dirname,'..'),host='https://misereperdue.com';
const mode=process.env.MP_ENGINE||'webkit';
(async()=>{const b=await (mode==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}));
try{for(const theme of ['light','dark']){const c=await b.newContext({...devices['iPhone 13'],colorScheme:theme,serviceWorkers:'block'});await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
await c.addInitScript(theme=>{localStorage.setItem('mp_theme',theme);localStorage.setItem('mp-icon-sounds','off');localStorage.setItem('chat_token','fixture');sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');const f=window.getComputedStyle;window.fmMeasures=0;window.getComputedStyle=function(n,...args){if(window.recordFm && n?.classList.contains('mp-profile-bar') && n.getAttribute('aria-label')==='misery fm') window.fmMeasures++;return f.call(window,n,...args);};},theme);
await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===host){const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);const ext=path.extname(f),types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:types[ext]}):r.fulfill({status:404,body:''});}return r.fulfill({json:{ok:true,user:{username:'fixture',owner:true,member:true,hasRecovery:true,hasPassword:true}},headers:{'access-control-allow-origin':'*'}});});
const p=await c.newPage();await p.goto(host+'/#shop');await p.waitForFunction(()=>window.MPFM?.open&&window.MPProfiles?.openSheet);
const result=await p.evaluate(()=>{window.recordFm=true;MPFM.open();window.recordFm=false;return {reads:fmMeasures,insideDock:!!document.querySelector('#mp-dock .fm-dock'),height:document.querySelector('#mp-dock')?.style.height};});
assert(result.insideDock,JSON.stringify(result));assert.equal(result.reads,1);
await p.waitForTimeout(550);await p.locator('#mp-dock .fm-dock').waitFor();
if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,mode+'-'+theme+'-fm.png')});

const art=[['queue','book'],['station','megaphone']];
for(const [tab,icon] of art){
 const svg=p.locator('#mp-dock .fm-tab[data-tab='+tab+'] svg[data-glass='+icon+']');
 await svg.waitFor();
 assert.ok(await svg.evaluate(e=>document.querySelector(e.querySelector('use').getAttribute('href'))?.querySelector('[data-rig-layer]')),icon+' uses catalogue artwork');
}
for(const key of ['queue','station','now']){const tab=p.locator('#mp-dock .fm-tab[data-tab='+key+']');await tab.evaluate(e=>e.click());await p.waitForFunction(key=>document.querySelector('#mp-dock .fm-dock')?.dataset.tab===key,key);} await p.locator('#mp-dock .mp-profile-control[aria-label=Close]').evaluate(e=>e.click());await p.locator('#mp-dock .fm-dock').waitFor({state:'detached'});console.log(mode,theme,result,'tabs and close pass');await c.close();}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
