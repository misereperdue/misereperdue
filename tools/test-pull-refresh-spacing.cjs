// Site-level pull gesture, with mocked read-only APIs and a simulated iPhone safe area.
const pw = require("playwright"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, ".."), origin = "https://misereperdue.com";
const type = {".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg"};
const me = {username:"tester", member:true, hasRecovery:true, hasPassword:true}, other = {username:"other", member:true};
const post = {id:"p1", author:"other", authorInfo:other, text:"First post", createdAt:Date.now()};
const theme = process.env.MP_THEME || "light", engine = process.env.MP_ENGINE || "chromium";
const reducedMotion = process.env.MP_REDUCE ? "reduce" : "no-preference";
(async () => {
  const browser = await pw[engine].launch(engine === "chromium" ? {
    executablePath:process.env.MP_CHROMIUM_PATH || "/usr/bin/chromium", args:["--no-sandbox"]
  } : {});
  try {
    const ctx = await browser.newContext({viewport:{width:Number(process.env.MP_WIDTH || 390),height:844},colorScheme:theme,hasTouch:true,isMobile:true,reducedMotion,serviceWorkers:"block"});
    await ctx.addInitScript(() => {
      Object.defineProperty(navigator,"standalone",{get:()=>true});
      localStorage.setItem("chat_token","test-only");
      sessionStorage.setItem("mp-splash-shown","1");
      sessionStorage.setItem("rc_later","1");
    });
    await ctx.routeWebSocket(/api\.misereperdue\.com/, () => {});
    await ctx.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) {
        const file = path.join(root, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
        if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({status:404,body:""});
        if (url.pathname === "/css/site.css") return route.fulfill({
          contentType:"text/css",body:fs.readFileSync(file,"utf8").replace(/env\(safe-area-inset-top[^)]*\)/g,"59px")
        });
        return route.fulfill({path:file,contentType:type[path.extname(file)] || "application/octet-stream"});
      }
      const data = {
        "/api/me":{user:me},
        "/api/dms":{threads:[{id:"dm1",kind:"dm",members:[me,other]}]},
        "/api/feed":{posts:[post]},
        "/api/feed/post/p1":{post},
        "/api/feed/trending":{tags:[]}
      };
      return route.fulfill({json:{ok:true,messages:[],...data[url.pathname]},headers:{"access-control-allow-origin":"*"}});
    });
    const page = await ctx.newPage();
    await page.goto(origin+"/#shop");
    await page.evaluate(t => document.documentElement.dataset.theme = t,theme);
    await page.locator("html.mp-show-splash,html.mp-loading").waitFor({state:"detached"});
    await page.waitForFunction(() => !document.elementFromPoint(innerWidth/2,410)?.closest("#mp-splash"));
    async function check(name, first, rail, gap=12) {
      await page.locator(first).first().waitFor();
      await page.waitForTimeout(650);
      // The event target matches a real touch below the header. Synthetic WebKit touch
      // events let us hold a pull at deterministic points while layout is measured.
      const start = await page.evaluate(() => {
        window.ptrTarget = document.elementFromPoint(innerWidth/2,410);
        window.ptrEvent = (type, y) => {
          const ev = new Event(type,{bubbles:true,cancelable:true});
          Object.defineProperty(ev,"touches",{value:type==="touchend"?[]:[{clientX:innerWidth/2,clientY:y}]});
          return !window.ptrTarget.dispatchEvent(ev);
        };
        window.ptrEvent("touchstart",410);
        return window.ptrEvent("touchmove",505);
      });
      assert.ok(start,name+" accepted the pull");
      await page.waitForFunction(() => document.querySelector(".mp-pr")?.style.opacity === "1");
      if (reducedMotion !== "reduce") {
        await page.evaluate(() => window.ptrEvent("touchend",505));
        await page.locator(".mp-pr.is-busy").waitFor();
        await page.waitForTimeout(405);
      }
      const box = await page.evaluate(([first,rail]) => {
        const rect = e => e.getBoundingClientRect();
        const pill=rect(document.querySelector(".mp-pr")), content=rect(document.querySelector(first));
        const above=rail ? rect(document.querySelector(rail)).bottom : 59;
        return {above:pill.top-above,below:content.top-pill.bottom,pill:pill.top,content:content.top};
      },[first,rail]);
      console.log(engine,theme,name,JSON.stringify(box));
      assert.ok(Math.abs(box.above-gap)<1 && Math.abs(box.below-gap)<1,name+" should leave "+gap+"px above and below");
      if(process.env.MP_SHOTS) await page.screenshot({path:process.env.MP_SHOTS+"/"+engine+"-"+theme+"-"+name+".png"});
      if (reducedMotion === "reduce") await page.evaluate(() => window.ptrEvent("touchend",505));
      await page.locator(".mp-pr.is-on").waitFor({state:"detached"});
      assert.equal(await page.locator("html.mp-pr-hold").count(),0,name+" releases the pull");
      // A small pull must never leave a ghost pill or move the page after release.
      await page.evaluate(() => { window.ptrEvent("touchstart",410); window.ptrEvent("touchmove",424); window.ptrEvent("touchend",424); });
      await page.locator(".mp-pr.is-on").waitFor({state:"detached"});
      assert.equal(await page.locator("html.mp-pr-hold").count(),0,name+" releases an unarmed pull");
    }
    await check("shop","#shop .mp-ap-messages .mp-ap-bubble",null);
    await page.locator("#shop [data-product]").first().click();
    await check("product","#product .shop-back",null);
    await page.evaluate(() => MPNav.show("cart"));
    await check("bag","#cart .mp-page-title",null);
    await page.evaluate(() => MPNav.show("journal"));
    await check("chats",".dmx-inbox-h h2",null);
    await page.evaluate(() => MPNav.show("forum"));
    await check("globe","#forum .fd-pull-body :is(.fd-trend:not([hidden]),.fd-compose,.fd-post)","#forum .gl-nav",20);
    await page.evaluate(() => MPFeed.openPost("p1"));
    await check("post","#forum .fd-thback",null);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
