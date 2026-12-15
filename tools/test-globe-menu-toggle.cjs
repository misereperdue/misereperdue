// Globe More: second tap/press closes, and outside taps still dismiss.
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
  const browser = await pw[engine].launch(engine === 'chromium' ? { executablePath:process.env.MP_CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox'] } : {});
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
      const more = p.locator('.fd-more').first(), menu = p.locator('.fd-menu');
      await more.waitFor();
      await more.tap();
      await menu.waitFor();
      assert.equal(await more.getAttribute('aria-expanded'),'true');
      await more.tap();
      await menu.waitFor({state:'detached'});
      assert.equal(await more.getAttribute('aria-expanded'),'false');
      await more.press('Enter');
      await menu.waitFor();
      await more.press('Enter');
      await menu.waitFor({state:'detached'});
      await more.tap();
      await menu.waitFor();
      await p.touchscreen.tap(16,100);
      await menu.waitFor({state:'detached'});
      assert.equal(await more.getAttribute('aria-expanded'),'false');
      const search = p.getByRole('button',{name:'Search directory'});
      await search.tap();
      const results = p.getByRole('region',{name:'Search results'});
      await results.waitFor();
      assert.equal(await results.evaluate(e=>getComputedStyle(e).animationName),'none','reduced motion disables the search entrance');
      const r = await results.boundingBox();
      assert.ok(r.x>=0 && r.x+r.width<=width,'search stays inside the viewport');
      assert.equal(await results.evaluate(e=>getComputedStyle(e).getPropertyValue('--menu-frost').trim()!==''),true);
      if(process.env.MP_SHOTS && width===390)
        await p.screenshot({path:path.join(process.env.MP_SHOTS,engine+'-'+colorScheme+'-globe-search.png')});
      await p.getByRole('searchbox').press('Escape');
      await results.waitFor({state:'hidden'});
      assert.equal(await search.evaluate(e=>e===document.activeElement),true,'Escape restores focus');
      console.log(engine,colorScheme,width,'post menu and search passed');
      await c.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
