// Verify the real Shop template, local assets, and synthetic public API data. No production writes.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),host='https://misereperdue.com',mode=process.env.MP_ENGINE||'webkit';
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
(async()=>{const b=await (mode==='webkit'?pw.webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}));
try{for(const theme of ['light','dark']){
 const c=await b.newContext({...pw.devices['iPhone 13'],viewport:{width:theme==='light'?360:390,height:844},colorScheme:theme,reducedMotion:theme==='light'?'reduce':'no-preference',serviceWorkers:'block'});
 await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
 await c.addInitScript(t=>{localStorage.setItem('mp_theme',t);sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');},theme);
 await c.route('**/*',r=>{const u=new URL(r.request().url());
 if(u.origin===host){const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:types[path.extname(f)]}):r.fulfill({status:404,body:''});}
 const data=u.pathname==='/api/feed'?{ok:true,posts:[]}:{ok:true,user:null,messages:[]};return r.fulfill({json:data,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});
 const p=await c.newPage();await p.goto(host+'/#shop');

 const grid=p.locator('#shop-grid'), card=grid.locator('.globe-promo');
 await grid.locator('[data-product]').first().waitFor();
 await p.waitForFunction(()=>!document.elementFromPoint(180,320)?.closest('#mp-splash')&&!document.documentElement.matches('.mp-loading,.mp-show-splash'));
 const outline=await grid.locator('.product-card.is-mask .tile-wrap').evaluate(el=>{
   const s=getComputedStyle(el,'::after');return {content:s.content,shadow:s.boxShadow};
 });
 if(theme==='light'){assert.notEqual(outline.content,'none');assert.match(outline.shadow,/inset/);}
 else assert.equal(outline.content,'none');
 const vipTile=grid.locator('.product-card.is-vip img');
 await vipTile.scrollIntoViewIfNeeded();
 const vipPhoto=await vipTile.evaluate(async img=>{
  await img.decode();
  const c=document.createElement('canvas');c.width=c.height=1;
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,1,1,0,0,1,1);
  return {url:img.getAttribute('src'),alpha:ctx.getImageData(0,0,1,1).data[3],tile:getComputedStyle(img.parentElement).backgroundColor};
 });
 if(theme==='dark'){
  assert.match(vipPhoto.url,/vip-pass-stage-studio[.]webp$/);
  assert.equal(vipPhoto.alpha,0,'dark VIP thumbnail comes from the transparent product photograph');
  assert.equal(vipPhoto.tile,'rgba(0, 0, 0, 0)','Shop tile adds no blue background or halo');
 }else{
  assert.match(vipPhoto.url,/vip-member-pass-light-tile[.]jpg$/);
  assert.equal(vipPhoto.alpha,255,'light photograph is unchanged');
 }
 assert.equal(await card.count(),0);
 assert.equal(await grid.getByText('A global community').count(),0);
 assert.ok(await grid.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 if(mode==='chromium' && process.env.MP_CHECK_LAYOUT) await require('./check-frame-layout.cjs')(p,false);
 if(process.env.MP_SHOTS){await p.waitForTimeout(1100);await p.screenshot({path:path.join(process.env.MP_SHOTS,mode+'-'+theme+'.png')});}
 const globe=p.locator('#mp-dock .nv-tab[data-view="forum"]');
 const land=()=>globe.locator('[data-glass="globe"]').evaluate(e=>getComputedStyle(e).getPropertyValue('--mp-jigg-metal').trim());
 const resting=await land();assert.equal(resting,theme==='light'?'#263c57':'#304969');
 await p.evaluate(()=>window.MPNav.show('forum'));await p.locator('#forum.on').waitFor();
 await p.waitForFunction(()=>document.querySelector('#mp-dock .nv-tab[data-view=forum]').getAttribute('aria-selected')==='true');
 assert.notEqual(await land(),resting,'selected icon still uses its own tone');
 const signUp=p.locator('#forum.on .fd-signup');
 await signUp.waitFor();
 assert.equal(await signUp.locator('p').innerText(),'Sign up to post, reply, and use chat features');
 assert.ok(await signUp.getByRole('button',{name:'Sign up',exact:true}).isVisible());
 assert.ok(await signUp.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await p.evaluate(()=>window.MPNav.show('journal'));await p.locator('#journal.on').waitFor();
 await p.evaluate(()=>window.MPNav.show('shop'));await p.locator('#shop.on').waitFor();
 assert.equal(await card.count(),0);
 console.log(mode,theme,'products fit, promo absent, Globe and Chat navigation retained');await c.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
