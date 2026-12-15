// Cart layout with the real catalog, images, and sandboxed local cart data. Never opens Checkout.
const pw=require(process.env.MP_PLAYWRIGHT||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),host='https://misereperdue.com',mode=process.env.MP_ENGINE||'webkit';
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const mask={id:'gid://shopify/Product/8161016414310',key:'demo-mask',name:'V_V Mask',size:'one',price:160,qty:2};
const stars={id:'gid://shopify/Product/15505333813350',key:'demo-stars',name:'Stars',size:'500',price:5,qty:1,image:'/img/stars-500-dark.avif'};
(async()=>{const b=await (mode==='webkit'?pw.webkit.launch():pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}));
try{for(const theme of ['light','dark']){
 const c=await b.newContext({...pw.devices['iPhone 13'],viewport:{width:theme==='light'?360:390,height:844},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
 await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
 await c.addInitScript(({theme,mask})=>{localStorage.setItem('mp_theme',theme);localStorage.setItem('mp_cart',JSON.stringify([mask]));sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');},{theme,mask});
 await c.route('**/*',r=>{const u=new URL(r.request().url());
 if(u.origin===host){const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:types[path.extname(f)]}):r.fulfill({status:404,body:''});}
 return r.fulfill({json:{ok:true,user:null,messages:[],country_code:'CA'},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});});
 const p=await c.newPage();await p.goto(host+'/#cart');
 const rail=p.locator('#cart.on .cg-rail'),card=rail.locator('.cg-card').first();
 await p.waitForFunction(()=>{const i=document.querySelector('#cart.on .cg-art>img');return i?.naturalWidth>0;});
 const geom=await card.evaluate(el=>{const a=el.querySelector('.cg-art'),i=a.querySelector('img'),r=el.parentNode;const box=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height];};return{art:box(a),img:box(i),card:box(el),rail:box(r),fit:getComputedStyle(i).objectFit};});
 console.log(mode,theme,JSON.stringify(geom));
 if(process.env.MP_SHOTS)await p.screenshot({path:path.join(process.env.MP_SHOTS,mode+'-'+theme+'-cart.png')});
 if(!process.env.MP_CART_BASELINE){
  assert.deepEqual(geom.art,geom.img,'photo box fills the fixed art frame exactly');
  assert.ok(Math.abs(await rail.evaluate(e=>e.firstElementChild.getBoundingClientRect().left-e.getBoundingClientRect().left-parseFloat(getComputedStyle(e).paddingLeft)))<1,'one item starts at the left gutter');
  const artFor=t=> t==='dark' ? 'img/products/vv-mask-front.png' : 'img/mask-front-light.jpg?v=8';
  assert.equal(await card.locator('img').getAttribute('src'),artFor(theme));
  assert.equal(geom.fit,'cover');
  const thumb=await card.locator('img').elementHandle();await card.getByRole('button',{name:'Increase',exact:true}).tap();
  assert.equal(await card.locator('.qty span').innerText(),'3');
  assert.equal(await thumb.evaluate(e=>e.isConnected),true,'quantity change retains the photo node');
  const nextTheme=theme==='light'?'dark':'light';
  await p.emulateMedia({colorScheme:nextTheme});
  await p.waitForFunction(src=>{const i=document.querySelector('#cart.on .cg-art>img');return i?.getAttribute('src')===src&&i.complete&&i.naturalWidth>0;},artFor(nextTheme));
  assert.equal(await thumb.evaluate(e=>e.isConnected),true,'switching themes updates the photo without replacing the card');
  await p.evaluate(stars=>{const lines=JSON.parse(localStorage.getItem('mp_cart'));localStorage.setItem('mp_cart',JSON.stringify([...lines,stars]));window.MPShop.renderCartPanel();},stars);
  await rail.locator('.cg-card').nth(1).waitFor();await p.locator('#cart.on .cg-dots i').nth(1).waitFor();
  assert.ok(await rail.evaluate(e=>e.scrollWidth>e.clientWidth),'multiple items remain a horizontal rail');
 }
 await c.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
