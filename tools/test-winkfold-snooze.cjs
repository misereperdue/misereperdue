const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const pw=require(process.env.MP_PLAYWRIGHT||"playwright");
const site=path.resolve(__dirname,"..");
const js=path.join(site,"js/chat-pocket.js"),css=path.join(site,"css/chat-pocket.css");
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});try{
for(const [theme,reduced] of [["dark",false],["light",false],["dark",true]]){
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion:reduced?"reduce":"no-preference"});
 const page=await c.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.route("**/*",r=>r.fulfill({json:{}}));
 await page.setContent(`<!doctype html><html data-theme="${theme}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:16px;background:${theme==="dark"?"#080f28":"#f5f6fa"}}
 form{position:relative;display:flex;align-items:center;margin:18px 0;min-height:54px;padding:0 12px;background:${theme==="dark"?"#152240":"#e5e8ef"};border-radius:24px}textarea{width:200px;height:30px}.fd-tool{border:0;background:none;display:grid;place-items:center;width:42px;height:42px}button{touch-action:manipulation}</style><section id="chat"><div class="chat-msgs"></div><div class="chat-inputrow"><form id="dm"><textarea></textarea><button class="chat-send" type="button">Send</button></form></div></section><section id="feed-root"><form class="fd-compose fd-cpill" id="post"><textarea></textarea><div class="toolbar"></div></form><form class="fd-compose fd-rbar" id="reply"><textarea></textarea><div class="toolbar"></div></form></section></html>`);
 await page.addStyleTag({path:css});await page.addScriptTag({path:js});
 await page.evaluate(()=>{MPChatEmoji.mount(document.querySelector("#chat"),document.querySelector("#dm textarea"));for(const id of ["post","reply"]){const row=document.getElementById(id),toolbar=row.querySelector(".toolbar");MPChatEmoji.mountGlobe(row.querySelector("textarea"),{toolbar,addButton(b){toolbar.append(b)},refresh(){}});}});
 for(const id of ["dm","post","reply"]){
  const scope=page.locator("#"+id), input=scope.locator("textarea"),button=scope.getByRole("button",{name:"Custom emoji"}),svg=button.locator("svg");
  const expected=id==="dm"&&theme==="dark"?"rgb(255, 255, 255)":theme==="light"?"rgb(109, 119, 136)":"rgb(166, 175, 190)";
  assert.equal(await svg.getAttribute("data-wf-id"),"blots/snooze");
  assert.equal(await svg.locator("circle").getAttribute("r"),"50");
  assert.equal(await svg.evaluate(e=>getComputedStyle(e).color),expected);
  const idle=await svg.locator('[data-part="mouth"]').evaluate(e=>{let s=getComputedStyle(e);return [s.animationName,s.animationDuration]});
  assert.deepEqual(idle,reduced?["none","0s"]:["blots-snooze-mouth","5.8s"]);
  await input.evaluate(e=>{e.value='draft';e.focus();e.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await input.inputValue(),'draft',id+' draft populated');
  await button.tap();assert.equal(await button.getAttribute("aria-expanded"),"true");
  assert.ok(await input.evaluate(e=>document.activeElement===e));
  assert.equal(await input.inputValue(),"draft",id+" preserves draft");
  assert.equal(await svg.getAttribute("data-wf-pop"),reduced?null:"true");
  if(!reduced){
   const tap=await svg.evaluate(e=>{let s=getComputedStyle(e);return [s.animationName,s.animationDuration]});
   assert.deepEqual(tap,["wf-avatar-pop","0.28s"]);
   await page.waitForTimeout(390);assert.equal(await svg.getAttribute("data-wf-pop"),null);
  }
  await button.tap();assert.equal(await button.getAttribute("aria-expanded"),"false");
  assert.ok(await input.evaluate(e=>document.activeElement===e));
 }
 if(process.env.SNOOZE_OUT&&!reduced)await page.screenshot({path:path.join(process.env.SNOOZE_OUT,theme+".png")});
 assert.deepEqual(errors,[]);await c.close();console.log(theme,reduced?"Reduce Motion":"native 5.8s idle and 280ms tap", "verified in DM, Globe post and Globe reply");
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
