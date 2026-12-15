// Globe mentions share the countdown treatment in both posts and replies.
// MP_ENGINE=webkit (default) or MP_ENGINE=chromium; MP_CHROMIUM_PATH overrides Chromium.
const { strict: assert } = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.MP_PLAYWRIGHT || 'playwright');
const ROOT = path.resolve(__dirname, '..'), ORIGIN = 'https://misereperdue.com';
const MIME = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2' };
const engine = process.env.MP_ENGINE || 'webkit';
const user = { username: 'fixture', member: true, owner: true, hasRecovery: true, hasPassword: true };
const reply = {id:'r1',author:'jules',text:'Thanks, @nova. I’ll send it to @riley.',createdAt:Date.now()-1000,stars:0};
const second = {id:'r2',author:'riley',text:'@jules, sounds good.',createdAt:Date.now(),stars:0};
const post = {id:'p1',author:'fixture',authorInfo:user,text:'Hey @nova and (@r), check this out. Email is a@studio.test. @abcdefghijklmnopz is too long. https://example.com/@path',createdAt:Date.now()-2000,stars:0,replyCount:2,topReply:reply,replies:[reply,second]};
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
        if (url.pathname === '/api/feed/post/p1') return r.fulfill({ json:{ok:true,post},headers:{'access-control-allow-origin':'*'} });
        if (url.pathname === '/api/feed') return r.fulfill({ json:{ ok:true, posts:[post], next:null }, headers:{'access-control-allow-origin':'*'} });
        return r.fulfill({ json:{ok:true,user,ticket:'fixture',messages:[],threads:[],users:[]}, headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'} });
      });
      const p = await c.newPage();
      await p.goto(ORIGIN + '/#globe');
      const article=p.locator('.fd-post[data-id="p1"]:not(.is-detail)').first();
      await article.waitFor();
      // Bubble is a chat-only fill even if older clients/data still apply the class here.
      const body=article.locator(':scope > .fd-body .fd-text').first();
      const normal=await body.evaluate(e=>getComputedStyle(e).backgroundColor);
      const offered=await body.evaluate(e=>{e.classList.add('fd-pwtext','pw-bubble');e.style.setProperty('--pw-bubble','#ac233f');return getComputedStyle(e).backgroundColor;});
      assert.equal(offered, normal);
      const postMentions=article.locator(':scope > .fd-body .fd-at');
      await postMentions.first().waitFor();
      assert.deepEqual(await postMentions.allTextContents(),['@nova','@r']);
      const inset=await postMentions.first().evaluate(el=>{const s=getComputedStyle(el);return {shadow:s.boxShadow,radius:s.borderTopLeftRadius,color:s.color};});
      assert.match(inset.shadow,/inset/);
      assert.ok(parseFloat(inset.radius)>=5&&parseFloat(inset.radius)<=12);
      assert.equal(inset.color,colorScheme==='dark'?'rgb(169, 215, 255)':'rgb(37, 92, 156)');
      const preview=article.locator('.fd-tr .fd-at');await preview.first().waitFor();
      assert.deepEqual(await preview.allTextContents(),['@nova','@riley']);
      if(process.env.MP_SHOTS&&width===390)await p.screenshot({path:path.join(process.env.MP_SHOTS,colorScheme+'-feed.png')});
      await article.getByRole('button',{name:'View all 2 replies'}).click();
      const replies=p.locator('.fd-detail .fd-r .fd-at');
      await replies.first().waitFor();
      assert.deepEqual(await replies.allTextContents(),['@nova','@riley','@jules']);
      await p.evaluate(()=>{
        window.fixtureMentionClick=[];
        if(MPChat.openUserSheet)MPChat.openUserSheet=(user)=>window.fixtureMentionClick.push(user);
      });
      await replies.first().click();
      assert.deepEqual(await p.evaluate(()=>window.fixtureMentionClick),['nova']);
      if(process.env.MP_SHOTS&&width===390)await p.screenshot({path:path.join(process.env.MP_SHOTS,colorScheme+'-detail.png')});
      console.log(engine,colorScheme,width,'Globe mentions passed');
      await c.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
