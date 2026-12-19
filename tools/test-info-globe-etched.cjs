// Verify the existing etch signature in both color schemes using synthetic posts.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), pw = require("playwright");
const root = path.resolve(__dirname, ".."), origin = "https://misereperdue.com", api = "https://api.misereperdue.com";
const mime={".html":"text/html",".js":"application/javascript",".css":"text/css",".png":"image/png",".svg":"image/svg+xml",".woff2":"font/woff2",".webp":"image/webp",".json":"application/json"};
const engine = process.env.MP_ENGINE || "chromium";
(async () => {
  const browser = await pw[engine].launch(engine === "chromium" ? {executablePath:process.env.MP_CHROMIUM_PATH,args:["--no-sandbox"]}: {});
  try {
    for (const theme of ["light", "dark"]) {
      const ctx = await browser.newContext({...pw.devices["iPhone 13"], colorScheme:theme, reducedMotion:"reduce", serviceWorkers:"block"});
      await ctx.addInitScript(theme=>{localStorage.setItem("mp_theme",theme);sessionStorage.setItem("rc_later","1");sessionStorage.setItem("mp-splash-shown","1");},theme);
      await ctx.routeWebSocket(/api\.misereperdue\.com/, s=>s.send(JSON.stringify({t:"hello",you:null,messages:[],online:1,caps:{}})));
      const post = {id:"p1",author:"fixture",authorInfo:{numId:204},text:"Synthetic Globe post",createdAt:Date.now()-60000,stars:0,replyCount:0};
      await ctx.route(/^https?:/, async route => {
        const url=new URL(route.request().url());
        if(url.origin===origin){
          const file=path.join(root, url.pathname==="/"?"index.html":url.pathname==="/info"?"info.html":decodeURIComponent(url.pathname));
          if(fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({path:file,contentType:mime[path.extname(file)]||"application/octet-stream"});
          return route.fulfill({status:404,body:""});
        }
        if(url.origin!==api) return route.abort();
        const headers={"access-control-allow-origin":"*","access-control-allow-headers":"*"};
        if(route.request().method()==="OPTIONS") return route.fulfill({status:204,headers});
        const data={ok:true,user:null,ticket:"fixture",messages:[],threads:[],users:[],posts:[]};
        if(url.pathname==="/api/feed") data.posts=[post];
        if(url.pathname==="/api/feed/post/p1") data.post=post;
        return route.fulfill({json:data,headers});
      });
      const page = await ctx.newPage();
      const measure = async (targets) => await Promise.all(targets.map(async (loc) => {
        await loc.waitFor({state:"visible",timeout:7000});
        return loc.evaluate(el=>{
          const style=getComputedStyle(el), r=el.getBoundingClientRect();
          return {shadow:style.textShadow, text:el.textContent, color:style.color, width:r.width,height:r.height,x:r.x,y:r.y};
        });
      }));
      await page.goto(origin+"/info");
      const info = await measure([page.locator("h1"),page.locator("h2").first(),page.locator(".updated")]);
      if(process.env.MP_ETCH_SCREENSHOTS) await page.screenshot({path:process.env.MP_ETCH_SCREENSHOTS+"/"+theme+"-info.png"});
      await page.goto(origin+"/#globe");
      const card = page.locator(".fd-post[data-id=p1]:not(.is-detail)");
      const feed = await measure([card.locator(".fd-id"),card.locator(".fd-time"),card.locator(".fd-name")]);
      if(process.env.MP_ETCH_SCREENSHOTS) await card.screenshot({path:process.env.MP_ETCH_SCREENSHOTS+"/"+theme+"-feed.png"});
      await page.evaluate(()=>{location.hash="#globe/p1"});
      const detail = page.locator(".fd-post.is-detail[data-id=p1]");
      const thread = await measure([detail.locator(".fd-id"),detail.locator(".fd-dtime"),detail.locator(".fd-name")]);
      if(process.env.MP_ETCH_SCREENSHOTS) await detail.screenshot({path:process.env.MP_ETCH_SCREENSHOTS+"/"+theme+"-detail.png"});
      if (process.env.MP_ETCH_BASELINE) {
        fs.writeFileSync(path.join(process.env.MP_ETCH_BASELINE,theme+".json"), JSON.stringify([info,feed,thread]));
      } else {
        for (const group of [info,feed,thread]) {
          for (const row of group.slice(0,2)) {
            assert.match(row.shadow,/0px -1px 0px.*0px 1px 0px/,theme+": "+row.text+" needs a recessed upper edge and lower highlight");
          }
          assert.equal(group[2].shadow,"none","untargeted copy must stay unchanged");
        }
        if(process.env.MP_ETCH_COMPARE){
          const baseline=JSON.parse(fs.readFileSync(path.join(process.env.MP_ETCH_COMPARE,theme+".json")));
          [info,feed,thread].forEach((g,i)=>g.forEach((row,j)=>{
            for(const key of ["width","height","x","y"]) assert.ok(Math.abs(row[key]-baseline[i][j][key])<=0.1,theme+" "+row.text+" "+key);
            assert.equal(row.color,baseline[i][j].color);
          }));
        }
      }
      await ctx.close();
      console.log(engine,theme,"Info titles + Globe ID and times verified");
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
