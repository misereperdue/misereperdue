// Globe header: crisp controls with stable, 44px touch targets and a clear safe area.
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
      const controls=nav.locator('.fd-tab,.gl-toggle');
      const read=()=>nav.evaluate(el=>{
        const tabs=el.querySelector('.fd-tabs'),search=el.querySelector('.gl-search'),head=el.getBoundingClientRect();
        const inset=document.getElementById('mpd-probe')?.getBoundingClientRect().height||0;
        const heights=Array.from(el.querySelectorAll('.fd-tab,.gl-toggle'),button=>[button.getBoundingClientRect().width,button.getBoundingClientRect().height]);
        const blur=[tabs,search].map(n=>getComputedStyle(n).backdropFilter||getComputedStyle(n).webkitBackdropFilter);
        const gap=(tabs.getBoundingClientRect().right+search.getBoundingClientRect().left)/2;
        return {heights,blur,top:head.top,inset,gapIntercepted:!!document.elementFromPoint(gap,head.top+22)?.closest('.gl-nav')};
      });
      const state=await read();
      assert.ok(state.heights.every(([w,h])=>w>=44&&h>=44),'each tab and Search has a 44px touch target: '+JSON.stringify(state));
      assert.ok(state.top>=state.inset+8,'controls sit below the status-bar safe area');
      assert.deepEqual(state.blur,['none','none'],'no live blur on the tap surfaces');
      assert.equal(state.gapIntercepted,false,'the transparent gap does not capture taps');
      for(const [index,label] of ['Following','Saved','For You'].entries()){
        const tab=nav.getByRole('tab',{name:label,exact:true}), r=await tab.boundingBox();
        await p.touchscreen.tap(r.x+r.width/2,index===0?r.y+2:r.y+r.height-2);
        await p.waitForFunction(label=>Array.from(document.querySelectorAll('.gl-nav .fd-tab')).some(b=>b.textContent.trim()===label&&b.getAttribute('aria-selected')==='true'),label);
      }
      const search=controls.last(), r=await search.boundingBox();
      if(process.env.MP_GLOBE_TOP_SHOTS) await p.screenshot({path:process.env.MP_GLOBE_TOP_SHOTS+'-'+colorScheme+'-'+width+'.png'});
      await p.touchscreen.tap(r.x+r.width/2,r.y+2);
      await nav.getByRole('searchbox').waitFor();
      assert.equal(await search.getAttribute('aria-expanded'),'true');
      await p.keyboard.press('Escape');
      await nav.getByRole('searchbox').waitFor({state:'hidden'});
      console.log(engine,colorScheme,width,'passed',JSON.stringify(state));
      await c.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
