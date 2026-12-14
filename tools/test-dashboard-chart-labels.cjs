// Real owner dashboard, with local static assets and synthetic metrics only.
// MP_ENGINE=webkit (default) or MP_ENGINE=chromium; MP_CHROMIUM_PATH overrides Chromium.
const { strict: assert } = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.MP_PLAYWRIGHT || 'playwright');
const ROOT = path.resolve(__dirname, '..'), ORIGIN = 'https://misereperdue.com';
const MIME = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2' };
const engine = process.env.MP_ENGINE || 'webkit', out = process.env.MP_TEST_ARTIFACTS;
const user = { username: 'fixture', member: true, owner: true, hasRecovery: true, hasPassword: true };
const end = Date.UTC(2026, 11, 14, 15);
const hours = Array.from({ length:24 }, (_, i) => ({ t: new Date(end - i * 3600000).toISOString(), visitors: i === 13 || i === 12 ? 23 : i === 11 ? 20 : i === 0 ? 0 : 2, active: i === 16 ? 2 : 0 }));
const days = Array.from({ length:365 }, (_, i) => ({ date: new Date(end - i * 86400000).toISOString().slice(0,10), visitors: i === 3 ? 37 : 5, active: i === 4 ? 6 : 0, messages: i % 7, newUsers: i === 3 ? 1 : 0 }));
(async () => {
  const browser = await pw[engine].launch(engine === 'chromium' ? { executablePath:process.env.MP_CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox'] } : {});
  try {
    for (const [colorScheme,width] of [['dark',390], ['light',390]]) {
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
        if (url.pathname === '/api/analytics/stats') return r.fulfill({ json:{ ok:true, stats:{ range:url.searchParams.get('range'), hours, days, summary:{members:17}, prev:{visitors:31} } }, headers:{'access-control-allow-origin':'*'} });
        return r.fulfill({ json:{ok:true,user,ticket:'fixture',messages:[],threads:[],users:[]}, headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'} });
      });
      const p = await c.newPage();
      await p.goto(ORIGIN + '/#chat');
      await p.waitForFunction(() => window.MPChat?.openUserSheet && window.openAnalytics);
      await p.evaluate(() => MPChat.openUserSheet('fixture'));
      await p.locator('.mp-profile-summary-open').tap();
      await p.locator('.mp-pb-act', { hasText:'Dashboard' }).tap();
      await p.locator('.dz-chart').first().waitFor();
      await p.evaluate(theme => document.documentElement.setAttribute('data-theme',theme),colorScheme);
      const visitors = p.locator('.dz-chart').filter({ has:p.locator('.dz-ch-h', {hasText:'Visitors'}) });
      const svg = visitors.locator('.dz-ch-svg'), peak = svg.locator('.dz-ch-peak');
      const visibleLabels = () => svg.locator('.dz-ch-pv').evaluateAll(nodes => nodes.filter(n => getComputedStyle(n).visibility !== 'hidden' && n.textContent).map(n => n.textContent));
      await svg.scrollIntoViewIfNeeded();
      await p.waitForFunction(() => document.querySelector('.dz-chart .dz-ch-pv')?.textContent === '23');
      assert.deepEqual(await visibleLabels(), ['23'], 'idle peak');
      const pb = await peak.boundingBox(), sb = await svg.boundingBox();
      // Select the peak, then the equal-valued adjacent point and the ends.
      const y = pb.y + pb.height/2;
      for (const [x,value] of [[pb.x + pb.width/2,'23'],[pb.x + pb.width/2 + (sb.width-36)/23,'23'],[sb.x+2,'2'],[sb.x+sb.width-37,'0']]) {
        await p.touchscreen.tap(x,y);
        assert.deepEqual(await visibleLabels(),[value],'exactly one value while scrubbing');
        const box = await svg.locator('.dz-ch-pv').boundingBox();
        assert(box.x >= sb.x && box.x+box.width <= sb.x+sb.width-36 && box.y >= sb.y,'value fits the plot');
      }
      await p.touchscreen.tap(pb.x + pb.width/2, y);
      if (out) { fs.mkdirSync(out,{recursive:true}); await p.screenshot({path:path.join(out,engine+'-'+colorScheme+'-'+width+'.png')}); }
      await p.waitForFunction(() => !document.querySelector('.dz-chart')?.classList.contains('is-scrub') && document.querySelector('.dz-chart .dz-ch-pv')?.textContent === '23');
      assert.deepEqual(await visibleLabels(), ['23'], 'restores the peak after touch release');
      for (const name of ['Week','Month','Year','All']) {
        await p.getByRole('tab',{name,exact:true}).tap();
        await p.waitForFunction(() => document.querySelector('.dz-chart .dz-ch-svg'));
        assert((await visibleLabels()).length <= 1,name + ' uses at most one value label');
      }
      console.log(engine,colorScheme,width,'passed');
      await c.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
