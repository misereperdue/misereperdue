// Pinned conversations use contacts instead of inbox rows without losing navigation or actions.
const assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium, webkit, devices } = require(process.env.MP_PLAYWRIGHT || 'playwright');
const app = path.join(__dirname,'..');
const engine = process.env.MP_ENGINE || 'webkit';
const page = `<!doctype html><html data-theme="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/site.css"><body><div id="journal" class="panel on"><div id="chat"><div class="chat-msgs"></div>
<div class="chat-inputrow"><form class="chat-inputbar"><textarea aria-label="Message"></textarea></form></div></div></div>
<script>
const now = Date.now(), me = {username:'tester',numId:7};
function thread(id, user, text, unread, offset, group) {
  return {id:'fixture-'+id, kind:group?'group':'dm', title:group?'Group chat':'', unread, members:[me,{username:id},...(group?[{username:'member'}]:[])],
    last:{user,text,ts:now-offset},lastTs:now-offset};
}
const threads = [
  thread('amy','amy','let us meet at noon',2,0),
  thread('brad','tester','see you tomorrow',1,10),
  thread('casey','casey','already read',0,20),
  thread('group','member','another group message',1,30,true),
  thread('dan','dan','regular row stays',1,40)
];
Object.assign(threads[1],{notificationsMuted:true,notificationMuteMinutes:30,notificationsMutedUntil:now+360000});
localStorage.setItem('mp-inbox-actions-v1:id:7',JSON.stringify({pins:threads.slice(0,4).map(t=>t.id)}));
window.MPChat = { getMe:()=>me, dmIngest(){}, scrollToLatest(){},
  badgeFor:user=>user.activeBadge ? '<span class="chat-badge" title="'+user.activeBadge+'"><svg viewBox="0 0 24 24"><path d="M2 2h20v20H2z"/></svg></span>' : '',
  api(url) {
    if (url==='/api/dms') return Promise.resolve({ok:true,threads});
    if (url.startsWith('/api/user/')) {
      const username=url.split('/').pop();
      return Promise.resolve({ok:true,user:{username,activeBadge:username==='amy'?'verified':username==='dan'?'member':null}});
    }
    const t = threads.find(t=>url.includes('/'+t.id+'/'));
    return Promise.resolve({ok:true,thread:t,messages:[]});
  }
};
</script><script src="/js/default-avatar.js"></script><script src="/js/dms.js"></script></body>`;
(async()=>{
  if (process.env.MP_SHOTS) fs.mkdirSync(process.env.MP_SHOTS,{recursive:true});
  const mime={'.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if (url.pathname==='/') {res.setHeader('content-type','text/html');res.end(page);return;}
    const f=path.join(app,url.pathname);
    if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
    res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let b;
  try{
    b=engine==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
    for (const [width,theme] of [[320,'light'],[390,'dark']]) {
      const context=await b.newContext({...devices['iPhone 13'],viewport:{width,height:844},reducedMotion:'reduce'});
      const p=await context.newPage();
      p.on("pageerror",e=>console.error(e.message));
      await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
      const pin=id=>p.locator('.dmx-pinned-grid .dmx-pinned-tile[data-open="fixture-'+id+'"]');
      const amy=pin('amy');
      await amy.waitFor({timeout:10000});
      await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
      await p.evaluate(()=>document.fonts.ready);
      assert.equal(await p.locator('.dmx-pinned-grid .dmx-pinned-tile').count(),4);
      const composer=p.locator('.chat-inputbar textarea');
      assert.equal(await composer.evaluate(el=>getComputedStyle(el).borderRadius),'0px','textarea corners do not crop glyphs inside the glass shell');
      await p.emulateMedia({reducedMotion:'no-preference'});
      const globeMotion=await p.evaluate(()=>{
        document.querySelector('.dmx-globe-row').click();
        const name=document.querySelector('.dmx-globe-info .dmx-head-t b');
        const motion=document.querySelector('.dmx-globe-info').getAnimations().find(a=>a.id==='dm-chat-room-enter');
        return {name:name.textContent, duration:motion?.effect.getTiming().duration, clone:!!document.querySelector('.dmx-open-identity')};
      });
      assert.deepEqual(globeMotion,{name:'Globe',duration:290,clone:false},'real full Globe header glides in, without the inbox clone');
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.locator('.dmx-room-nav .dmx-room-back').tap();
      await amy.waitFor();
      const preview=amy.locator('.dmx-pinned-preview');
      assert.equal(await preview.textContent(),'let us meet…');
      const pinBadge=amy.locator('.dmx-pinned-title .dmx-inbox-badge .chat-badge');
      const rowBadge=p.locator('[data-open=fixture-dan] .dmx-inbox-portrait .dmx-inbox-badge .chat-badge');
      await pinBadge.waitFor({timeout:5000});
      await rowBadge.waitFor({timeout:5000});
      assert.equal(await pinBadge.getAttribute("title"),"verified");
      const dot=await amy.locator(".dmx-pinned-title").evaluate(el=>getComputedStyle(el,"::before").backgroundColor);
      assert.equal(dot,theme==="light"?"rgb(229, 72, 77)":"rgb(255, 90, 95)","unread pins use the theme's red instead of its accent");
      assert.equal(await rowBadge.getAttribute("title"),"member");
      const finishes=await p.evaluate(()=>{
        const reference=document.createElement("span");reference.className="mp-cd-box"; document.body.append(reference);
        const b=getComputedStyle(reference), p=document.querySelector('[data-open=fixture-amy] .dmx-inbox-badge'), r=document.querySelector('[data-open=fixture-dan] .dmx-inbox-badge');
        const x=getComputedStyle(p), y=getComputedStyle(r);
        const result={pinnedBare:!p.classList.contains("mp-cd-box")&&x.boxShadow==="none"&&x.backgroundColor==="rgba(0, 0, 0, 0)",
          rowCountdown:y.backgroundColor===b.backgroundColor&&y.boxShadow===b.boxShadow&&y.borderRadius===b.borderRadius};
        reference.remove();return result;
      });
      assert.deepEqual(finishes,{pinnedBare:true,rowCountdown:true},"only the avatar-corner badge uses the Shop countdown box");
      const line=await amy.locator(".dmx-pinned-title").evaluate(el=>{
        const mid=n=>{const r=n.getBoundingClientRect();return r.top+r.height/2;};
        const style=getComputedStyle(el), dot=getComputedStyle(el,"::before");
        return {centered:style.alignItems==="center"&&style.justifyContent==="center"&&style.flexWrap==="nowrap",
          dotWidth:dot.width,dotShrink:dot.flexShrink,
          nameOffset:mid(el.querySelector(".dmx-pinned-name"))-mid(el),
          badgeOffset:mid(el.querySelector(".dmx-inbox-badge"))-mid(el),
          nameEllipsis:getComputedStyle(el.querySelector(".dmx-pinned-name")).textOverflow};
      });
      assert.ok(line.centered&&line.dotWidth==="7px"&&line.dotShrink==="0"&&Math.abs(line.nameOffset+1.5)<.25&&Math.abs(line.badgeOffset)<.25&&line.nameEllipsis==="ellipsis","the lowercase glyph is lifted without moving the badge or wrapping the row");
      const corner=await rowBadge.evaluate(el=>{
        const b=el.getBoundingClientRect(), a=el.closest(".dmx-inbox-portrait").querySelector("img").getBoundingClientRect();
        return {right:(b.left+b.width/2)>(a.left+a.width*.65),bottom:(b.top+b.height/2)>(a.top+a.height*.65),size:b.width};
      });
      assert.deepEqual(corner,{right:true,bottom:true,size:14});
      assert.equal(await pin('brad').locator('.dmx-inbox-badge:not([hidden])').count(),0,"no placeholder badge for a user with None");
      assert.ok((await preview.boundingBox()).height >= 25,'preview is slightly taller and easier to read');
      await p.emulateMedia({reducedMotion:'no-preference'});
      await p.evaluate(packet => document.dispatchEvent(new CustomEvent("mp-dm",{detail:packet})), {t:"dm_pin_typing",threadId:"fixture-amy",user:"intruder"});
      assert.equal(await amy.locator(".dmx-pinned-typing").count(),0,"an unknown member never paints typing");
      const notify = (type, tid, user) => p.evaluate(detail => document.dispatchEvent(new CustomEvent("mp-dm",{detail})), {t:type,threadId:tid,user});
      await notify("dm_pin_typing","fixture-amy","amy");
      const typing = amy.locator(".dmx-pinned-typing");
      await typing.waitFor();
      assert.match(await amy.getAttribute("aria-label"),/amy is typing/);
      await typing.evaluate(node => node.dataset.reused = "yes");
      await notify("dm_pin_typing","fixture-amy","amy");
      assert.equal(await typing.getAttribute("data-reused"),"yes","typing heartbeats do not restart the bubble");
      const end = await p.evaluate(() => {
        const tile = document.querySelector('.dmx-pinned-tile[data-open=fixture-amy]');
        const seen=[], animate=Element.prototype.animate;
        Element.prototype.animate=function(...args){
          const a=animate.apply(this,args);
          if(this.matches(".dmx-pinned-typing"))seen.push(a);
          return a;
        };
        document.dispatchEvent(new CustomEvent("mp-dm",{detail:{t:"dm_msg",threadId:"fixture-amy",m:{id:"typing-reply",user:"amy",ts:Date.now()+5000,text:"The actual reply"}}}));
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
          Element.prototype.animate=animate;
          resolve({exit:seen.some(a=>a.id==="dm-pin-bubble-out"),
            stable:tile===document.querySelector('.dmx-pinned-tile[data-open=fixture-amy]')});
        })));
      });
      assert.deepEqual(end,{exit:true,stable:true},"typing animates out on the same pinned avatar");
      await typing.waitFor({state:"detached"});
      await preview.filter({hasText:"The actual reply"}).waitFor();
      assert.match(await amy.getAttribute("aria-label"),/amy, 3 unread/);
      await p.emulateMedia({reducedMotion:'reduce'});

      assert.equal(await pin('brad').locator('.dmx-pinned-preview').count(),0,'an outgoing message never produces a preview');
      assert.equal(await pin('casey').locator('.dmx-pinned-preview').count(),0,'an opened message never produces a preview');
      assert.equal(await pin('group').locator('.dmx-pinned-preview').textContent(),'another group message');
      const first = await amy.boundingBox(),second = await pin('brad').boundingBox(),third = await pin('casey').boundingBox();
      assert.ok(first.x<second.x && second.x<third.x && first.y===second.y,'contacts line up from the left');
      const icon=await amy.locator('.dmx-pinned-avatar').boundingBox();
      assert.equal(icon.width,icon.height,'avatar is a circle');
      assert.ok(icon.width>=56&&icon.width<=66,'pins stay compact rather than swelling to fill the inbox');
      const label=await p.locator('[data-inbox-section=pinned]').boundingBox();
      assert.ok(Math.abs(icon.x-label.x-12)<=1,'first avatar matches the left inset of PINNED text');
      for (const [section, glyph] of [['pinned','pin'],['inbox','tray']]) {
        const header=p.locator('[data-inbox-section='+section+']');
        const design=await header.evaluate(el=>{
          const svg=el.firstElementChild;
          const text=el.querySelector('span');
          return {name:svg?.dataset.dmxGlyph,hidden:svg?.getAttribute('aria-hidden'),size:svg?.getBoundingClientRect().width,font:parseFloat(getComputedStyle(el).fontSize),color:svg&&getComputedStyle(svg).color,headingColor:getComputedStyle(el).color,left:svg&&text&&svg.getBoundingClientRect().right<=text.getBoundingClientRect().left};
        });
        assert.deepEqual(design,{name:glyph,hidden:'true',size:design.font,font:design.font,color:design.headingColor,headingColor:design.headingColor,left:true});
      }
      assert.equal(await p.locator('[data-inbox-section=inbox] svg path[fill=currentColor][fill-rule=evenodd]').count(),1,'Inbox uses the filled tray with a cutout');
      const inboxLabel=await p.locator('[data-inbox-section=inbox]').boundingBox();
      const firstInbox=await p.locator('.dmx-inbox-rows > .dmx-row-shell > button.dmx-row').first().boundingBox();
      assert.ok(Math.abs((icon.y-label.y-label.height)-(firstInbox.y-inboxLabel.y-inboxLabel.height))<=1,'PINNED-to-avatar and INBOX-to-row gaps match');

      assert.ok(second.x-first.x<105,'pin columns stay grouped on the left');
      const bubble=await preview.boundingBox();
      assert.ok(bubble.y<icon.y && bubble.y+bubble.height>icon.y,'preview overlaps the upper edge of its avatar');
      assert.equal(await p.locator('[data-open="fixture-dan"] .dmx-row-m small').textContent(),'regular row stays');
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,'no horizontal overflow');
      if(process.env.MP_SHOTS)await p.locator('.dmx-inbox-rows').screenshot({path:path.join(process.env.MP_SHOTS,theme+'-pinned.png')});
      await amy.focus();
      await amy.press('Shift+F10');
      const actions=p.getByRole('dialog',{name:'Chat actions for amy'});
      const unpin=actions.getByRole('button',{name:'Unpin',exact:true});
      const del=actions.getByRole('button',{name:'Delete',exact:true});
      assert.equal(await unpin.locator('[data-dmx-glyph=unpin] path[fill=currentColor]').count(),1,'unpin uses the selected solid tack');
      const [unpinRect,deleteRect]=await Promise.all([unpin.boundingBox(),del.boundingBox()]);
      assert.equal(unpinRect.y,deleteRect.y,'pinned actions sit in the same row');
      assert.ok(unpinRect.x+unpinRect.width<=deleteRect.x,'tap targets do not overlap');
      assert.ok(unpinRect.width>=44 && deleteRect.width>=44 && unpinRect.height>=44,'compact visuals keep generous tap targets');
      const controls=await actions.locator('button').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,svg:n.querySelector('svg')?.getAttribute('aria-hidden')})));
      assert.deepEqual(controls,[{text:'',svg:'true'},{text:'',svg:'true'}],'visible icons retain their accessible button names');
      await unpin.tap();
      await p.locator('.dmx-inbox-rows > .dmx-row-shell [data-open="fixture-amy"]').waitFor();
      assert.equal(await amy.count(),0);
      const restored=p.locator('.dmx-inbox-rows > .dmx-row-shell [data-open="fixture-amy"]');
      await restored.focus();
      await restored.press('Shift+F10');
      assert.equal(await p.getByRole('button',{name:'Pin',exact:true}).locator('svg[data-dmx-glyph=pin] path[fill=currentColor]').count(),1,'regular Inbox also uses the solid pin');
      await p.keyboard.press('Escape');
      await pin('brad').tap();
      await p.waitForFunction(()=>window.MPDM.target()==='fixture-brad');
      const bell=p.getByRole('button',{name:'Chat notifications off for 30 minutes'});
      await bell.waitFor();
      assert.equal(await bell.locator('.dmx-notify-duration g').textContent(),'30m','timed mute duration stays visible');
      const glyphStyle=await bell.locator('.dmx-notify-duration text').first().evaluate(el=>{
        const s=getComputedStyle(el);return {font:s.fontSize,weight:s.fontWeight,stroke:s.stroke,fill:s.fill};
      });
      assert.equal(glyphStyle.font,'7px','timer size is unchanged');
      assert.equal(glyphStyle.weight,'650','timer weight sits closer to the bell line');
      assert.equal(glyphStyle.stroke,glyphStyle.fill,'timer strokes use the existing theme ink');

      assert.equal(await bell.evaluate(el=>getComputedStyle(el,'::before').content),'none','muted bell has no x overlay');
      await p.getByRole('button',{name:'Back to Chats'}).tap();
      await pin('brad').waitFor();
      console.log(engine,theme,width,'pinned avatars and inbox actions passed');
      await context.close();
    }
  } finally { await b?.close();server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
