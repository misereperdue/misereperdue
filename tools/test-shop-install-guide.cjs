// Real Shop entry point, synthetic API replies only. No account, install or payment side effects.
const pw=require(process.env.MP_PLAYWRIGHT||"playwright");
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."), host="https://misereperdue.com";
const mode=process.env.MP_ENGINE||"webkit";
const UA="Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1";
const types={".html":"text/html",".css":"text/css",".js":"text/javascript",".svg":"image/svg+xml",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".woff2":"font/woff2"};
(async()=>{
const b=await (mode==="webkit"?pw.webkit.launch():pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}));
try{
 for(const test of [
  {name:"light 320",theme:"light",width:320,ua:UA,reduce:"reduce"},
  {name:"dark 375",theme:"dark",width:375,ua:UA,reduce:"no-preference"},
  {name:"iPhone installed",theme:"dark",width:375,ua:UA,installed:true},
  {name:"iOS alternate browser",theme:"dark",width:375,ua:UA.replace("Version/27.0","CriOS/140.0")},
  {name:"Android",theme:"light",width:360,ua:pw.devices["Pixel 7"].userAgent,native:true}
 ]){
  const c=await b.newContext({...pw.devices["iPhone 13"],viewport:{width:test.width,height:812},userAgent:test.ua,colorScheme:test.theme,reducedMotion:test.reduce||"reduce",serviceWorkers:"block"});
  await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
  await c.addInitScript(({theme,installed,native})=>{
   localStorage.setItem("mp_theme",theme);
   sessionStorage.setItem("mp-splash-shown","1");
   sessionStorage.setItem("rc_later","1");
   if(installed)Object.defineProperty(navigator,"standalone",{value:true,configurable:true});
   if(native)window.__calls=0;
  },test);
  await c.route("**/*",r=>{
   const u=new URL(r.request().url()),f=path.join(root,u.pathname==="/"?"/index.html":u.pathname);
   if(u.origin===host) return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:types[path.extname(f)]}):r.fulfill({status:404,body:""});
   return r.fulfill({json:{ok:true,posts:[],messages:[],user:null},headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"}});
  });
  const p=await c.newPage(),errors=[];p.setDefaultTimeout(8000);
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(host+"/#shop");
  const grid=p.locator("#shop-grid");
  await grid.locator("[data-product]").first().waitFor();
  await p.waitForFunction(()=>!document.documentElement.matches(".mp-loading,.mp-show-splash"));
  if(test.installed){assert.ok(await grid.locator(".a2hs").isHidden());assert.equal(await grid.locator(".st-install").count(),0);}
  else if(test.native){
   assert.equal(await grid.locator(".st-install").count(),0);
   await p.evaluate(()=>{const ev=new Event("beforeinstallprompt",{cancelable:true});ev.prompt=()=>{window.__calls++;};ev.userChoice=Promise.resolve({outcome:"accepted"});dispatchEvent(ev);});
   await grid.locator(".a2hs").tap();await grid.locator(".a2hs").waitFor({state:"hidden"});assert.equal(await p.evaluate(()=>window.__calls),1);
  }else if(test.ua.includes("CriOS")){
   assert.equal(await grid.locator(".st-install").count(),0);
   await grid.locator(".a2hs").tap();assert.match(await grid.locator(".a2hs-t").textContent(),/Tap Share/);
  }else{
   const guide=grid.locator(".st-install");assert.equal(await guide.count(),1);
   const summary=guide.locator("summary"), art=guide.locator(".st-guide-art");
   const dots=guide.getByRole("group",{name:"Install steps"});
   const productCount=await grid.locator("[data-product]").count();
   await summary.tap();await art.waitFor();
   assert.ok(await art.getAttribute("data-noswipe")!==null);
   assert.equal(await p.locator("html").getAttribute("data-theme"),test.theme);
   for(let step=1;step<=3;step++){
    const img=art.locator("img:visible");
    assert.match(await img.getAttribute("src"),new RegExp(test.theme+"-"+step+"\\.svg$"));
    assert.ok(await img.evaluate(i=>i.decode().then(()=>i.naturalWidth>0)));
    const marks=await dots.locator(".st-indicator-marks").boundingBox();
    const header=await summary.locator(".a2hs-ico").boundingBox();
    assert.equal(header.width,32);
    assert.equal(marks.width,36);
    assert.ok(Math.abs(marks.y+marks.height/2-header.y-header.height/2)<=1);
    assert.ok(marks.x>header.x+header.width);
    if(process.env.MP_SHOTS)await guide.screenshot({path:path.join(process.env.MP_SHOTS,mode+"-"+test.theme+"-"+step+".png")});
    if(step===1)await dots.getByRole("button",{name:/Step 2:/}).tap();
    if(step===2&&mode==="chromium"){
     await art.scrollIntoViewIfNeeded();
     const target=await art.boundingBox(),x=Math.round(target.x+target.width/2),y=Math.round(target.y+target.height/2);
     const cdp=await c.newCDPSession(p);
     await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
     for(const drag of [8,36,70])await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-drag,y}]});
     await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
     await cdp.detach();
    }else if(step===2)await art.evaluate(el=>{
     el.dispatchEvent(new PointerEvent("pointerdown",{pointerId:1,isPrimary:true,button:0,clientX:150,clientY:42}));
     el.dispatchEvent(new PointerEvent("pointerup",{pointerId:1,clientX:70,clientY:42}));
    });
    if(step===2)await p.waitForFunction(()=>document.querySelector(".st-guide-art")?.dataset.step==="3",null,{timeout:3500});

   }
   const other=test.theme==="dark"?"light":"dark";
   await p.evaluate(t=>document.documentElement.setAttribute("data-theme",t),other);
   assert.match(await art.locator("img:visible").getAttribute("src"),new RegExp(other+"-3\\.svg$"));
   await p.evaluate(t=>document.documentElement.setAttribute("data-theme",t),test.theme);
   // Flush the theme paint and finish any step animation before the next gesture.
   await art.locator("img:visible").evaluate(i=>i.decode());
   await art.evaluate(async e=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{})));
   });
   await summary.tap();await art.waitFor({state:"hidden"});await dots.waitFor({state:"hidden"});
   assert.equal(await grid.locator("[data-product]").count(),productCount);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
  }
  assert.deepEqual(errors,[]);
  console.log(mode,test.name,"passed");await c.close();
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
