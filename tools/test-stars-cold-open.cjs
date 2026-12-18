const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.MP_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..'),host='https://misereperdue.com';
const product={id:'gid://shopify/Product/15505333813350',name:'Stars',handle:'stars',price:4.99,sizes:['500','1,100'],priceBySize:{'500':4.99,'1,100':9.99}};
const script=process.env.MP_SHOP_SCRIPT||path.join(root,'js/shop.js');
const transparent='<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"/>';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 for(const [theme,broken] of [['dark',false],['light',false],['dark',true],['light',true]]){
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
 p.setDefaultTimeout(9000); const errors=[];p.on('pageerror',e=>errors.push(e.message));let release;const delayed=new Promise(r=>release=r);let requested=false;
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:`<html data-theme="${theme}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>.vip-3d-stage{position:relative;width:320px;height:200px}.vip-3d-stage canvas{width:320px;height:200px}</style><body><section id="shop" class="on"></section><section id="product"><div id="product-view"></div></section></body></html>`});
  if(u.pathname==='/js/stars3d.js'){requested=true;await delayed;
    if(broken)return r.abort();
    return r.fulfill({contentType:'text/javascript',body:'window.MPStars3D={mount(stage){stage.append(document.createElement("canvas"));return()=>stage.replaceChildren();}};'});
  }
  if(u.pathname.startsWith('/img/stars-'))return r.fulfill({contentType:'image/svg+xml',body:transparent});
  return r.fulfill({json:{enabled:true},headers:{'access-control-allow-origin':'*'}});
 });
 await p.goto(host);
 await p.evaluate(product=>{window.MP={PRODUCTS:{[product.id]:product},money:n=>'CA$'+n};window.MPNav={showProduct(){document.querySelector('#product').classList.add('on')},refreshTitle(){}};},product);
 await p.addScriptTag({path:script});await p.evaluate(id=>MPShop.openProduct(id),product.id);
 const stage=p.locator('#product .stars-3d .vip-3d-stage');await stage.waitFor();
 assert.equal(await stage.locator('img').count(),0,'no temporary Stars poster during cold open');
 assert.equal(await stage.getAttribute('data-pack'),'500');
 await p.locator('.stars-packs [data-size="1,100"]').tap();
 assert.equal(await stage.getAttribute('data-pack'),'1,100');
 assert.equal(await stage.locator('img').count(),0,'no poster during pack switch while the renderer starts');
 assert.ok(requested,'viewer starts at product entry');
 release();
 if(broken){
  const fail=stage.locator('img[data-stars-still]');await fail.waitFor();
  assert.match(await fail.getAttribute('src'),new RegExp('stars-1100-'+theme+'\\.avif'));
 }else{
  await stage.locator('canvas').waitFor();
  assert.equal(await stage.locator('img').count(),0,'canvas without still swap');
 }
 assert.deepEqual(errors,[]);await p.close();console.log(theme,broken?'failure fallback passed':'no startup flash passed');
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
