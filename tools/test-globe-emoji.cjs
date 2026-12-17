/* Offline Globe composer contract. No real accounts, requests or posts. */
const fs=require("node:fs"), http=require("node:http"), path=require("node:path");
const assert=require("node:assert/strict");
const {chromium,webkit}=require("playwright");
const root=path.resolve(__dirname,"..");
const mime={".js":"text/javascript",".css":"text/css",".json":"application/json",".woff":"font/woff",".webp":"image/webp"};
const fixture=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/site.css"><link rel="stylesheet" href="/css/chat-pocket.css"><div class="fd" id="feed-root"></div><script src="/src/js/chat-pocket.js"></script><script src="/src/js/feed.js"></script><script>
 MPAuthUser={username:"fixture"};
 window.sent=[]; window.fail=false;
 function build(reply){const form=FeedTest.composer({reply,bar:reply,target:{author:"sample",text:"Look :mp_cn:"},send:async body=>{sent.push(body);if(fail)throw Error("Fixture network failure");}}); document.getElementById("feed-root").replaceChildren(form);}
</script>`;
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,"http://localhost").pathname;
 if(p==="/fixture"){res.setHeader("content-type","text/html");res.end(fixture);return;}
 try{let data=fs.readFileSync(path.join(root,p));if(p==="/src/js/feed.js")data=data.toString().replace('  if (document.querySelector("#forum.on")) render();','  window.FeedTest={composer,textBox};');res.setHeader("content-type",mime[path.extname(p)]||"application/octet-stream");res.end(data);}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const engine=process.env.MP_ENGINE==="webkit"?webkit:chromium;
 const browser=await engine.launch(process.env.MP_CHROME?{executablePath:process.env.MP_CHROME,args:["--no-sandbox"]}:{});
 try{
 for(const theme of ["dark","light"]){
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(4500);const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.dismiss());
  await page.goto("http://127.0.0.1:"+server.address().port+"/fixture");await page.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);
  for(const reply of [false,true]){
   await page.evaluate(r=>{localStorage.setItem("mp-emoji-recents-v61",'["cn","yorkdale"]');build(r);},reply);
   const input=page.locator(".fd-c-text"),trigger=page.getByRole("button",{name:"Custom emoji",exact:true}), send=page.locator(".fd-c-post");
   if(!reply){await trigger.click();await page.keyboard.press("Escape");}
   await input.focus();
   const mouth=trigger.locator(".mp-ep-mouth");
   const flat=await mouth.getAttribute("d");
   assert.ok(flat&&!flat.includes("NaN"));
   await input.fill("Before after");await input.evaluate(e=>{e.focus();e.setSelectionRange(7,7);});
   await trigger.click();
   const panel=page.locator(".fd-compose .mp-ep-panel");await panel.waitFor();
   assert.equal(await panel.locator('button[data-category="Recents"]').getAttribute("aria-pressed"),"true");
   await page.waitForFunction(prev=>document.querySelector(".mp-ep-mouth")?.getAttribute("d")!==prev,flat);
   assert.equal(await trigger.getAttribute("aria-expanded"),"true");
   const grid=panel.locator(".mp-ep-grid");assert.ok(parseFloat(await grid.evaluate(e=>getComputedStyle(e).borderRadius))>0);
   assert.equal(await page.locator('[aria-label="Mention someone"],[aria-label="Add a tag"],.fd-ac,.mp-at-chip').count(),0);
   await panel.locator('[data-section="Recents"] button[data-emoji="cn"]').click();
   assert.equal(await input.evaluate(e=>document.activeElement===e),true,"emoji tap kept the draft focused");
   assert.equal(await input.evaluate(e=>MPChatEmoji.encode(e.value)),"Before :mp_cn:after");
   await input.fill("typed @sample #city");await page.waitForTimeout(200);
   assert.equal(await page.locator(".fd-ac,.mp-at-chip").count(),0);
   await input.fill("Look :mp_cn: and @sample #city");
   await send.click();await page.waitForFunction(()=>sent.length>0);
   assert.equal(await page.evaluate(()=>sent.pop().text),"Look :mp_cn: and @sample #city");
   await panel.waitFor({state:"hidden"});
   await page.evaluate(()=>{const p=FeedTest.textBox("Look :mp_cn::mp_yorkdale: @sample #city","sample",{});document.getElementById("feed-root").append(p);});
   await page.waitForFunction(()=>document.querySelectorAll(".fd-text .mp-ep-art-fit").length===2);
   assert.equal(await page.locator(".fd-text .fd-at").textContent(),"@sample");assert.equal(await page.locator(".fd-text .fd-tag").textContent(),"#city");
   await input.fill("x".repeat(reply?499:999));await trigger.click();
   await panel.locator('[data-section="Recents"] button[data-emoji="cn"]').click();
   assert.equal((await input.inputValue()).length,reply?499:999);
   assert.match(await panel.locator(".mp-ep-status").textContent(),/full/i);
   await page.evaluate(()=>{window.fail=true;});await input.fill("Save :mp_yorkdale:");await send.click();await page.waitForFunction(()=>document.querySelector(".fd-c-text").value==="Save :mp_yorkdale:");await page.evaluate(()=>{window.fail=false;sent.length=0;});
  }
  assert.deepEqual(errors,[]);
  await page.close(); console.log(theme+": post and reply, recents, caret, wire format, render, limits and failed-send recovery");
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
