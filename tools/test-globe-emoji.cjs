/* Offline Globe composer contract. No real accounts, requests or posts. */
const fs=require("node:fs"), http=require("node:http"), path=require("node:path");
const assert=require("node:assert/strict");
const {chromium,webkit}=require("playwright");
const root=path.resolve(__dirname,"..");
const mime={".js":"text/javascript",".css":"text/css",".json":"application/json",".woff":"font/woff",".webp":"image/webp"};
const fixture=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/site.css"><link rel="stylesheet" href="/css/chat-pocket.css"><div class="feed fd" id="feed-root"></div><script src="/src/js/chat-pocket.js"></script><script src="/src/js/feed.js"></script><script>
 MPAuthUser={username:"fixture"};
 window.sent=[]; window.fail=false;
 const fixtureGif="https://static.klipy.com/example/loop.webp#w=130&h=90";
 MPProfiles={openSheet:()=>{const body=document.createElement("div");document.body.append(body);return {body,close:()=>body.remove()};}};
 MPChat={gifPicker:(body,close,pick)=>{const b=document.createElement("button");b.textContent="Choose fixture GIF";b.onclick=()=>{pick(fixtureGif);close();};body.append(b);},gifEl:url=>{if(url!==fixtureGif)return null;const img=document.createElement("img");img.className="chat-media";img.alt="Fixture GIF";return img;}};

 function build(reply){const form=FeedTest.composer({reply,bar:reply,target:{author:"sample",text:"Look :mp_cn:"},send:async body=>{sent.push(body);if(fail)throw Error("Fixture network failure");}}); document.getElementById("feed-root").replaceChildren(form);}
</script>`;
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,"http://localhost").pathname;
 if(p==="/fixture"){res.setHeader("content-type","text/html");res.end(fixture);return;}
 try{let data=fs.readFileSync(path.join(root,p));if(p==="/src/js/feed.js")data=data.toString().replace('  if (document.querySelector("#forum.on")) render();','  window.FeedTest={composer,textBox,replyRow,feedReply};');res.setHeader("content-type",mime[path.extname(p)]||"application/octet-stream");res.end(data);}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const engine=process.env.MP_ENGINE==="webkit"?webkit:chromium;
 const browser=await engine.launch(process.env.MP_CHROME?{executablePath:process.env.MP_CHROME,args:["--no-sandbox"]}:{});
 try{
 for(const theme of ["dark","light"]){
  const reduced=!!process.env.MP_REDUCE;
  const page=await browser.newPage({viewport:{width:theme==="light"?320:375,height:812},isMobile:true,hasTouch:true,reducedMotion:reduced?"reduce":"no-preference"});
  page.setDefaultTimeout(4500);const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.dismiss());
  await page.goto("http://127.0.0.1:"+server.address().port+"/fixture");await page.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);
  for(const reply of [false,true]){
   await page.evaluate(r=>{localStorage.setItem("mp-emoji-recents-v61",'["cn","king_von_no_smoke","birkin","yorkdale"]');build(r);},reply);
   const input=page.locator(".fd-c-text"),trigger=page.getByRole("button",{name:"Custom emoji",exact:true}), send=page.locator(".fd-c-post");
   if(!reply){
    // A collapsed-to-picker tap has one height owner; a growing tray inside a
    // growing fixed-height card used to clip then jump at the handoff.
    await page.evaluate(()=>{
      const orig=Element.prototype.animate;
      window.layoutMotions=[];
      Element.prototype.animate=function(frames,opts){
        if(this.closest(".fd-cpill"))layoutMotions.push({role:this.matches(".fd-compose")?"card":this.matches(".mp-ep-panel")?"picker":this.matches(".fd-tool,.fd-c-post,.fd-c-name,.fd-av,.fd-c-text")?"child":"effect",height:frames.some(f=>f.height!=null),delay:opts?.delay||0,starts:frames[0]?.height,ends:frames.at(-1)?.height});
        return orig.call(this,frames,opts);
      };
    });
    await trigger.click();
    if(!reduced){
      const changes=await page.evaluate(()=>layoutMotions);
      assert.equal(changes.filter(x=>x.role==="card"&&x.height).length,1,JSON.stringify(changes));
      assert.equal(changes.filter(x=>x.role==="picker"&&x.height).length,0,JSON.stringify(changes));
      assert.ok(changes.every(x=>x.role==="effect"||!x.delay),"composer tools transition together");
      assert.ok(parseFloat(changes.find(x=>x.role==="card").ends)>180,"the shell measures the fully expanded picker");
    }
    // Escape during entry must reverse from the current height, without leaving a picker behind.
    await page.keyboard.press("Escape");
    await page.locator(".fd-compose .mp-ep-panel").waitFor({state:"hidden"});
    await page.evaluate(()=>document.activeElement?.blur());
    await page.waitForFunction(()=>!document.querySelector(".fd-cpill").classList.contains("is-open"));
   }
   if(!reply)await page.evaluate(()=>{layoutMotions.length=0;});
   await input.focus();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   // The existing opening morph staggers tools. Compare their settled layout.
   await page.waitForFunction(()=>[...document.querySelectorAll(".fd-compose .fd-tool")]
     .every(tool=>tool.getAnimations().every(a=>a.playState!=="running"&&a.playState!=="pending")));
   if(!reply&&!reduced){
    const result=await page.evaluate(()=>({
      card:layoutMotions.filter(x=>x.role==="card"&&x.height),
      delayed:layoutMotions.filter(x=>x.role==="child"&&x.delay),
      height:document.querySelector(".fd-cpill").getBoundingClientRect().height
    }));
    assert.equal(result.card.length,1,"focusing the composer starts one shell morph");
    assert.equal(result.delayed.length,0,"tools move together when the keyboard opens");
    assert.ok(Math.abs(parseFloat(result.card[0].ends)-result.height)<1,"no height jump after the focus morph");
   }
   const mouth=trigger.locator(".mp-ep-mouth");
   assert.equal(await trigger.locator(".mp-ep-gloom-eyes").getAttribute("data-expression"),"pensive");
   assert.equal(await trigger.locator(".mp-ep-gloom-eyes ellipse").count(),2,"two readable resting eyes");
   assert.equal(await trigger.locator(".mp-ep-cheek-tears").count(),0,"no fixed tear is part of the face");
   assert.equal(await trigger.locator(".mp-ep-gloom-eyes").evaluate(el=>Number(el.style.opacity)),1,"closed face is gloomy");
   const normal=await mouth.getAttribute("d");
   assert.ok(normal&&!normal.includes("NaN"));
   const media=page.getByRole("button",{name:reply?"Add a photo or video":"Add photos or videos",exact:true});
   const geometry=await trigger.evaluate((button,selector)=>{
     const icon=button.querySelector("svg"),other=document.querySelector(selector).querySelector("svg");
     const a=icon.getBoundingClientRect(),b=other.getBoundingClientRect();
     const w=a.width*23.3/24;
     const mediaWidth=(other.getBBox().width+parseFloat(other.getAttribute("stroke-width")||"1.8"))*b.width/24;
     const neighbors=[...button.parentElement.querySelectorAll("button.fd-tool:not(.mp-ep-trigger) svg")].map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
     const mediaButton=other.closest("button"),avatar=button.form.querySelector(".fd-railcol .fd-av").getBoundingClientRect();
     return {leads:mediaButton.parentElement.firstElementChild===mediaButton&&mediaButton.nextElementSibling===button,
       avatarX:Math.abs(b.left+b.width/2-avatar.left-avatar.width/2),
       size:Math.abs(w-mediaWidth),toolCount:neighbors.length,maxY:Math.max(...neighbors.map(r=>Math.abs(a.top+a.height/2-(r.top+r.height/2)))),sameTint:getComputedStyle(icon).color===getComputedStyle(other).color,sameOpacity:getComputedStyle(icon).opacity===getComputedStyle(other).opacity,y:Math.abs((a.top+a.height/2)-(b.top+b.height/2))};
   },await media.getAttribute("aria-label").then(label=>'[aria-label="'+label+'"]'));
   assert.ok(geometry.leads&&geometry.avatarX<=1.5&&geometry.sameTint&&geometry.sameOpacity&&geometry.maxY<=1&&(reply||geometry.size<=2)&&geometry.toolCount===(reply?2:3),JSON.stringify(geometry));
   const mediaGlyph=media.locator("svg");
   const frame=mediaGlyph.locator("rect");
   assert.equal(await frame.count(),1,"one photo frame in both composers");
   assert.ok(Number(await frame.getAttribute("rx"))>=5,"the photo frame has visibly softer corners");
   assert.equal(await mediaGlyph.locator("path").count(),1,"no second frame crowds the landscape");
   const [chooser]=await Promise.all([page.waitForEvent("filechooser"),media.click()]);
   assert.equal(await chooser.element().getAttribute("accept"),"image/*,video/*");
   assert.equal(chooser.isMultiple(),!reply);
   assert.equal(await page.getByRole("button",{name:"Add a poll",exact:true}).count(),0);
   assert.equal(await page.getByRole("button",{name:"Add a song",exact:true}).count(),reply?0:1);
   if(!reply){
     const note=page.getByRole("button",{name:"Add a song",exact:true}).locator("svg");
     assert.equal(await note.locator("path").count(),1,"the note has no frame");
     const art=await note.locator("path").evaluate(path=>{
       const b=path.getBBox(),style=getComputedStyle(path),view=path.ownerSVGElement.viewBox.baseVal;
       return {ratio:b.width/b.height,fill:style.fill,ink:style.color,stroke:style.stroke,
         centered:Math.abs(b.x+b.width/2-view.x-view.width/2)<1&&Math.abs(b.y+b.height/2-view.y-view.height/2)<1};
     });
     assert.equal(art.fill,art.ink,"the isolated note is filled with the theme's foreground");
     assert.equal(art.stroke,"none","no overlaid stroke distorts the note's edges");
     assert.ok(art.centered&&Math.abs(art.ratio-.75)<.025,JSON.stringify(art));
   }
   assert.equal(await page.getByRole("button",{name:"Add a GIF",exact:true}).count(),1);
   if(process.env.MP_FACE_SHOTS)await page.screenshot({path:"/tmp/mp-face-"+theme+"-"+reply+"-rest.png"});
   await input.fill("Before after");await input.evaluate(e=>{e.focus();e.setSelectionRange(7,7);});
   await trigger.click();
   const panel=page.locator(".fd-compose .mp-ep-panel");await panel.waitFor();
   assert.equal(await panel.locator('button[data-category="Recents"]').getAttribute("aria-pressed"),"true");
   assert.deepEqual(await panel.locator('.mp-ep-cats button').evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label'))),
     ['Recents','Vehicles','Style','Jewelry','City & Sport','Objects','Expressions','Drink','Lifestyles']);
   assert.equal(await panel.locator('.mp-ep-cats [data-category-emoji]').count(),8);
   assert.equal(await panel.getByRole('button',{name:'Recents',exact:true}).locator('svg[data-category-icon="recents"]').count(),1);
   assert.equal(await panel.locator('[data-category="All"],[data-section="All"]').count(),0);

   await panel.locator('[data-section="Style"] [data-emoji]').first().waitFor({state:"attached"});
   assert.equal(await panel.locator('.mp-ep-section:not([data-section="Recents"]) [data-emoji]').count(),143);
   assert.equal(await panel.locator('[data-section="City & Sport"] [data-emoji="misery_2027"]').count(),1);
   assert.equal(await panel.locator('[data-emoji="king_von_no_smoke"],[data-emoji="birkin"]').count(),0,"retired art is omitted even from saved Recents");
   assert.deepEqual(await panel.locator('[data-section="Style"] [data-emoji]').evaluateAll(nodes=>nodes.slice(0,5).map(n=>n.dataset.emoji)),
      ['lv_belt','chanel_belt','fendi_belt','ferragamo_belt','gucci_belt'],'Globe posts and replies share the grouped emoji order');
   assert.deepEqual(await panel.locator('[data-section="Recents"] [data-emoji]').evaluateAll(nodes=>nodes.map(n=>n.dataset.emoji)),
      ['cn','yorkdale'],'Recents still reflects the most recently used order');

   await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('.fd-compose .mp-ep-cats [aria-pressed="true"] .mp-cd-box')).scale)>1.04);
   assert.equal(await panel.locator('.mp-ep-cats button[data-category="Vehicles"] .mp-cd-box').evaluate(el=>getComputedStyle(el).scale),"none");
   const bounce=await panel.locator('.mp-ep-cats [aria-pressed="true"] .mp-cd-box').evaluate(e=>getComputedStyle(e).transitionTimingFunction);
   if(!reduced)assert.match(bounce,/1\.65/,"selection has a soft spring");
   await page.waitForFunction(prev=>document.querySelector(".mp-ep-mouth")?.getAttribute("d")!==prev,normal);
   const bits=trigger.locator(".mp-ep-tears i");
   assert.equal(await bits.count(),reduced?0:2,"opening has two falling tears unless reduced motion is enabled");
   if(process.env.MP_FACE_SHOTS){await page.waitForTimeout(105);await page.screenshot({path:"/tmp/mp-face-"+theme+"-"+reply+"-pop.png"});}
   if(!reduced)assert.ok(await bits.first().evaluate(el=>el.getAnimations()[0].effect.getKeyframes().at(-1).transform.includes("11px")),"tears travel downward without dropping far into the composer");
   if(!reduced)assert.equal(await bits.evaluateAll(els=>[...new Set(els.map(e=>getComputedStyle(e).backgroundColor))].join()),await media.locator("svg").evaluate(el=>getComputedStyle(el).color),"Globe tears match its gray media tint");
   await trigger.locator(".mp-ep-tears").waitFor({state:"detached"});
   const activeEyes=trigger.locator(".mp-ep-cry-eyes");
   assert.equal(await activeEyes.evaluate(e=>Number(e.style.opacity)),1);
   const eyeWidths=await activeEyes.locator("path").evaluateAll(paths=>paths.map(path=>path.getBBox().width));
   assert.equal(eyeWidths.length,2,"each open-state eye is drawn separately");
   assert.ok(eyeWidths.every(w=>w>=2.5&&w<=3.5),"both eyes have a legible, compact downcast opening");
   assert.equal(await trigger.getAttribute("aria-expanded"),"true");
   assert.equal(await trigger.locator("svg").evaluate(el=>getComputedStyle(el).color),await media.locator("svg").evaluate(el=>getComputedStyle(el).color),"expanded picker keeps the media tint");
   const grid=panel.locator(".mp-ep-grid");assert.ok(parseFloat(await grid.evaluate(e=>getComputedStyle(e).borderRadius))>0);
   assert.equal(await page.locator('[aria-label="Mention someone"],[aria-label="Add a tag"],.fd-ac,.mp-at-chip').count(),0);
   await panel.locator('[data-section="Recents"] button[data-emoji="cn"]').click();
   assert.equal(await input.evaluate(e=>document.activeElement===e),true,"emoji tap kept the draft focused");
   assert.equal(await input.evaluate(e=>MPChatEmoji.encode(e.value)),"Before :mp_cn:after");
   await input.fill("typed @sample #city");await page.waitForTimeout(200);
   assert.equal(await page.locator(".fd-ac,.mp-at-chip").count(),0);
   await input.fill("Look :mp_cn::mp_pyrex::mp_porsche_911: and @sample #city");
   await send.click();await page.waitForFunction(()=>sent.length>0);
   assert.equal(await page.evaluate(()=>sent.pop().text),"Look :mp_cn::mp_pyrex::mp_porsche_911: and @sample #city");
   await panel.waitFor({state:"hidden"});
   await page.evaluate(()=>{const p=FeedTest.textBox("Look :mp_cn::mp_yorkdale::mp_pyrex::mp_porsche_911: @sample #city","sample",{});document.getElementById("feed-root").append(p);});
   await page.waitForFunction(()=>document.querySelectorAll(".fd-text .mp-ep-art-fit").length===4);
   assert.match(await page.locator('.fd-text .mp-ep-art-fit[aria-label="Pyrex glass measuring cup"]').evaluate(el=>el.style.backgroundImage),/art-5\.webp\?v=5/);
   await page.locator('.fd-text .mp-ep-art-fit[aria-label="Porsche 911"]').waitFor();
   assert.equal(await page.locator(".fd-text .fd-at").textContent(),"@sample");assert.equal(await page.locator(".fd-text .fd-tag").textContent(),"#city");
   await input.fill(reply?"A caption":"");
   await page.getByRole("button",{name:"Add a GIF",exact:true}).click();
   await page.getByRole("button",{name:"Choose fixture GIF"}).click();
   await page.locator(".fd-c-extra .fd-gif.is-draft").waitFor();
   assert.equal(await send.isEnabled(),true);
   await send.click();
   const gifWire=await page.evaluate(()=>sent.pop());
   const url="https://static.klipy.com/example/loop.webp#w=130&h=90";
   if(reply){
    assert.equal(gifWire.text,"A caption\n"+url);
    assert.equal(gifWire.gif,undefined);
    assert.deepEqual(await page.evaluate(text=>[FeedTest.replyRow,FeedTest.feedReply].map(render=>{
      const n=render({id:"p1"}, {id:"r1",author:"sample",text,createdAt:Date.now()});
      return [n.querySelector(".fd-text").textContent,n.querySelector(".fd-gif img").alt];
    }),gifWire.text),[["A caption","Fixture GIF"],["A caption","Fixture GIF"]]);
    await input.fill("");
    await page.getByRole("button",{name:"Add a GIF",exact:true}).click();
    await page.getByRole("button",{name:"Choose fixture GIF"}).click();
    await page.evaluate(()=>{window.fail=true;});
    await send.click();
    await page.locator(".fd-c-extra .fd-gif.is-draft").waitFor();
    assert.equal((await page.evaluate(()=>sent.pop())).text,url,"a GIF can be sent without a caption");
    await page.evaluate(()=>{window.fail=false;});
    await page.getByRole("button",{name:"Remove GIF"}).click();
    assert.equal(await page.locator(".fd-c-extra .fd-gif").count(),0);
   }else assert.equal(gifWire.gif,url);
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
