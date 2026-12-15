// All 18 actual icon assets, profile pill, Powers catalog and Stars-sheet power chips.
// Browser and all APIs are mocked; no real profile, payments or purchases are used.
// Run with MP_CHROMIUM_PATH and Playwright available via NODE_PATH.
const {chromium,webkit,devices}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),HOST='https://misereperdue.com',DIR=process.env.MP_TEST_ARTIFACTS||'/tmp/mp-power-badges';
const MIME={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2','.json':'application/json'};
const entries=[['glow','Glow'],['ink','Ink'],['bubble','Bubble'],['echo','Echo'],['glitch','Glitch'],['melt','Melt'],['aura','Aura'],['halo','Halo'],['rgb','RGB'],['sphere','Sphere'],['hat','Hat'],['couture','Chanel Beanie'],['louis','Louis Beanie'],['charm','Charms'],['diamond','Diamond'],['emerald','Emerald'],['ruby','Ruby'],['heart','Sacred Heart']];
const me={username:'badgefixture',numId:1,points:200,member:true,hasRecovery:true,hasPassword:true,powers:['glow','ink','halo','echo','bubble','glitch','melt','aura','rgb','sphere','diamond','emerald','ruby','charm','hat','heart'],powersOn:['ink','melt','hat']};
const catalog=entries.map(([id,name])=>({id,name,icon:'✦',price:50,desc:'Synthetic fixture',kind:['couture','louis'].includes(id)?'hatstyle':['diamond','emerald','ruby','heart'].includes(id)?'charm':'effect'}));
const renamed={couture:'Chanel',louis:'Louis',heart:'Dark Ruby'};
fs.mkdirSync(DIR,{recursive:true});
const engine=process.env.MP_ENGINE||'chromium';
(async()=>{const b=await (engine==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));
try{for(const [theme,width] of [['light',320],['dark',375]]){
const c=await b.newContext({...devices['iPhone 13'],viewport:{width,height:812},deviceScaleFactor:2,reducedMotion:'reduce',colorScheme:theme,serviceWorkers:'block'});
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
 const d=u.pathname==='/api/powers'?{ok:true,catalog,owned:me.powers,on:me.powersOn,stars:200}:u.pathname==='/api/stripe/config'?{ok:true,enabled:true,publishableKey:'pk_test_fixture',currency:'cad'}:u.pathname==='/api/stripe/intent'?{ok:true,clientSecret:'pi_fixture_secret_test',subtotal:499,tax:0,total:499,product:'stars_500'}:{ok:true,user:me,ticket:'fixture',messages:[],threads:[],posts:[],users:[]};
 return r.fulfill({json:d,headers:h});
});
const p=await c.newPage();p.setDefaultTimeout(10000);await p.goto(HOST+'/#journal');await p.waitForFunction(()=>window.MPPowerIcon&&window.MPChat?.openUserSheet);
assert.equal(await p.evaluate(()=>MPPowerIcon('constructor')),'');
assert.deepEqual(await p.evaluate(ids=>ids.map(id=>MPPowerName(id,id)),Object.keys(renamed)),Object.values(renamed));
const angles=await p.evaluate(async ids=>Promise.all(ids.map(async id=>{const q=document.createElement('template');q.innerHTML=MPPowerIcon(id);const img=q.content.firstElementChild;document.body.append(img);await img.decode().catch(e=>{throw Error(id+": "+e.message)});img.remove();if(img.naturalWidth!==128)throw Error('invalid '+id);return (await (await fetch(img.src)).text()).match(/rotate\((-?\d+) 64 64\)/)[1];})),entries.map(e=>e[0]));
assert.equal(new Set(angles).size,18,'each power has a different tilt');
await p.evaluate(()=>MPChat.openUserSheet('badgefixture'));const compact=p.locator('.mp-profile-summary-open');await compact.waitFor();await compact.evaluate(e=>e.click());
const pill=p.locator('.mp-pb-pow-pill');await pill.waitFor();
assert.equal(await pill.locator('img.mp-pow-badge').count(),3);
const outlined=e=>{const s=getComputedStyle(e);return [s.borderTopWidth,s.boxShadow];};
assert.deepEqual(await pill.evaluate(outlined),['0px','none']);
const ids=['ink','melt','hat'];
const shownTilts=await pill.locator('img.mp-pow-badge').evaluateAll(images=>images.map(img=>{const s=getComputedStyle(img).transform;if(s==='none')return 0;const m=new DOMMatrixReadOnly(s);return Math.round(Math.atan2(m.b,m.a)*180/Math.PI);}));
assert.deepEqual(shownTilts.map((n,i)=>n+Number(angles[entries.findIndex(e=>e[0]===ids[i])])),[-14,3,15],'preview slots alternate by clearly different angles');
assert.deepEqual(await pill.locator('.mp-pb-pow-more').evaluate(outlined),['0px','none']);
assert.deepEqual(await pill.locator('.mp-pb-pow-more').evaluate(e=>{const s=getComputedStyle(e);return [s.fontSize,s.width,s.height,e.textContent];}),['9px','28px','28px','+13'],'smaller type without shrinking the count bubble');
await pill.click();
assert.ok((await p.locator('.mp-pb-pow-list .mp-pb-pow-item').evaluateAll(rows=>rows.every(e=>{const s=getComputedStyle(e);return s.borderTopWidth==='0px'&&s.boxShadow==='none';}))), 'all expanded pills are borderless');
const rgb=p.locator('.mp-pb-pow-list [data-pw=rgb] img');
assert.ok(await rgb.evaluate(async img=>{const s=await (await fetch(img.src)).text();return img.src.endsWith('?v=3')&&!s.includes('feDropShadow')&&getComputedStyle(img).display!=='none';}),'RGB uses the sharp, unfiltered artwork');
await p.locator('.mp-pb-pow').screenshot({path:path.join(DIR,engine+'-'+theme+'-expanded.png')});
const darkRuby=p.locator('.mp-pb-pow-list .mp-pb-pow-item').filter({hasText:'Dark Ruby'});await darkRuby.waitFor();
assert.equal(await darkRuby.locator('img').evaluate(e=>e.getBoundingClientRect().width),26);
await pill.screenshot({path:path.join(DIR,engine+'-'+theme+'-pill.png')});
await p.locator('.mp-pb-act').filter({hasText:'Powers'}).evaluate(e=>e.click());
const body=p.locator('.mp-profile-bar-scroll > .pow-page');await body.waitFor();
for(const [id,name] of Object.entries(renamed)){
  const row=body.locator(':is(.pw-row,.pow-tile)[data-id="'+id+'"]');await row.waitFor();
  assert.ok((await row.textContent()).includes(name));
  assert.equal(await row.locator('img.mp-pow-badge').count(),1);
}
await body.locator('.pw-row[data-id=ink] .pw-open').evaluate(e=>e.click());await body.locator('.pw-hero .mp-pow-badge').waitFor();
assert.equal(await body.locator('.pw-hero .mp-pow-badge').evaluate(e=>e.getBoundingClientRect().width),56);
await p.goto(HOST+'/#shop');
await p.waitForFunction(()=>window.MPShop&&window.MP?.PRODUCTS&&Object.keys(MP.PRODUCTS).length>2);
await p.evaluate(()=>MPShop.openProduct('gid://shopify/Product/15505333813350'));
const buy=p.locator('#stars-buy');await buy.waitFor();await buy.evaluate(e=>e.click());
for(const [id,name] of Object.entries(renamed)){
 const chip=p.locator('.pay-pow-chip[data-pw="'+id+'"]');await chip.waitFor();assert.equal(await chip.locator('b').textContent(),name);
 assert.ok(await chip.locator('img.mp-pow-badge').evaluate(e=>e.getBoundingClientRect().width>=20));
}
assert.equal(await p.locator('.pay-pow-chip .mp-pow-badge').count(),18);
console.log(engine,theme,width,'all assets, profile pill, catalog, detail and mocked checkout pass');await c.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
