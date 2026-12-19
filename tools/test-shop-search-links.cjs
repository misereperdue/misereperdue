const {strict: assert} = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const pw = require('playwright');
const root = path.resolve(__dirname, '..'), origin = 'https://misereperdue.com';
const mime = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.avif':'image/avif'};
const products = ['membership','stars','misery-v_v-sleeping-mask'];
(async ()=>{
  const browser = await pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    for(const theme of ['light','dark']){
      const cx=await browser.newContext({...pw.devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,serviceWorkers:'block'});
      await cx.addInitScript(theme=>{localStorage.setItem('mp_theme',theme);sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');},theme);
      await cx.routeWebSocket(/api\.misereperdue\.com/,()=>{});
      await cx.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.origin===origin){
          const loc=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname);
          const f0=path.join(root,loc), f=fs.existsSync(f0)?f0:f0+'.html';
          if(fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});
          return route.fulfill({status:404,body:''});
        }
        return route.fulfill({json:{ok:true,posts:[],messages:[],user:null},headers:{'access-control-allow-origin':'*'}});
      });
      const p=await cx.newPage();
      await p.goto(origin+'/#shop');
      for(const key of products){
        const tile=p.locator('#shop-grid a.product-card[href="/p/'+key+'"]');
        await tile.waitFor({timeout:12000});
        assert.equal(await tile.count(),1);
        assert.equal(await tile.evaluate(e=>getComputedStyle(e).textDecorationLine),'none');
      }
      if(process.env.MP_SHOTS) await p.screenshot({path:path.join(process.env.MP_SHOTS,theme+'.png')});
      await p.locator('a[href="/p/membership"]').first().tap();
      await p.locator('#product.on #product-view .shop-product-head').waitFor({state:'attached'});
      assert.equal(new URL(p.url()).pathname,'/','normal tap keeps the in-app product transition');
      await p.goto(origin+'/p/misery-v_v-sleeping-mask');
      assert.match(await p.locator('article').innerText(),/Releases September 11, 2027/);
      await cx.close();
      console.log('Mobile '+theme+': all product links, in-app tap, and direct page passed');
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
