// Returning from Following or Saved preserves unchanged For You cards.
// MP_ENGINE=webkit (default) or MP_ENGINE=chromium; MP_CHROMIUM_PATH overrides Chromium.
const { strict: assert } = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.MP_PLAYWRIGHT || 'playwright');
const ROOT = path.resolve(__dirname, '..'), ORIGIN = 'https://misereperdue.com';
const MIME = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2' };
const engine = process.env.MP_ENGINE || 'webkit';
const user = { username: 'fixture', member: true, owner: true, hasRecovery: true, hasPassword: true };
const post = {id:'p1',author:'fixture',authorInfo:user,text:'Sample post',createdAt:Date.now()-2000,stars:0,replyCount:0};
(async () => {
  const browser = await pw[engine].launch(engine === 'chromium' ? { executablePath:process.env.MP_CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox'] } : {executablePath:process.env.MP_WEBKIT_PATH});
  try {
    for (const [colorScheme,width] of [['dark',390], ['light',390], ['dark',320]]) {
      const c = await browser.newContext({ viewport:{width,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:1, colorScheme, reducedMotion:'reduce', serviceWorkers:'block' });
      await c.addInitScript(theme => {
        localStorage.setItem('chat_token','fixture');
        localStorage.setItem('mp-dash-range','24h');
        localStorage.setItem('mp_theme',theme);
        sessionStorage.setItem('rc_later','1');
        sessionStorage.setItem('mp-splash-shown','1');
      }, colorScheme);
      await c.routeWebSocket(/api\.misereperdue\.com/, s => setTimeout(() => s.send(JSON.stringify({ t:'hello', you:user, messages:[], badges:{}, online:1, caps:{} })),40));
      await c.route('**/*', async r => {
        const url = new URL(r.request().url());
        if (url.origin === ORIGIN) {
          const f = path.join(ROOT, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
          return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path:f, contentType:MIME[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({status:404,body:''});
        }
        if (!url.hostname.endsWith('.misereperdue.com')) return r.abort();
        if (url.pathname === '/api/feed') return r.fulfill({ json:{ ok:true, posts:[post], next:null }, headers:{'access-control-allow-origin':'*'} });
        return r.fulfill({ json:{ok:true,user,ticket:'fixture',messages:[],threads:[],users:[]}, headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'} });
      });
      const p = await c.newPage();
      await p.goto(ORIGIN + '/#globe');
      const nav=p.locator('#forum.on .gl-nav');
      await nav.waitFor();
      await p.waitForFunction(()=>window.MPChat?.getMe()?.username==='fixture');
      // The cached, media-heavy For You card should survive a round trip.
      const forYouCard=p.locator('#forum .fd-list .fd-post').first();
      await forYouCard.waitFor();
      await forYouCard.evaluate(node=>{window.firstForYouCard=node;});
      for(const [index,label] of ['Following','Saved','For You'].entries()){
        const tab=nav.getByRole('tab',{name:label,exact:true}), r=await tab.boundingBox();
        await p.touchscreen.tap(r.x+r.width/2,index===0?r.y+2:r.y+r.height-2);
        await p.waitForFunction(label=>Array.from(document.querySelectorAll('.gl-nav .fd-tab')).some(b=>b.textContent.trim()===label&&b.getAttribute('aria-selected')==='true'),label);
      }
      await forYouCard.waitFor();
      assert.equal(await forYouCard.evaluate(node=>window.firstForYouCard===node),true,'For You keeps the unchanged card on the return transition');
      console.log(engine,colorScheme,width,'passed: cached For You card survives tab round trip');
      await c.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
