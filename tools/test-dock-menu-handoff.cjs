// Dock menu crossfade and return geometry using a synthetic signed-in profile.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');
const host='https://misereperdue.com',root=path.resolve(__dirname,'..');
const me={username:'atlas',numId:42,member:true,hasPassword:true,hasRecovery:true};
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  for(const [theme,width,height] of [['light',375,812],['dark',320,568],['dark',375,812]]){
   const c=await b.newContext({...devices['iPhone 13'],viewport:{width,height},deviceScaleFactor:2,colorScheme:theme,serviceWorkers:'block',reducedMotion:width===320?'reduce':'no-preference'});
   const photos=[],errors=[];
   await c.addInitScript(theme=>{localStorage.setItem('mp_theme',theme);localStorage.setItem('chat_token','avatar-fixture');sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');},theme);
   await c.routeWebSocket(/api\.misereperdue\.com/,s=>setTimeout(()=>s.send(JSON.stringify({t:'hello',you:me,messages:[],online:1,caps:{}})),25));
   await c.route('**/*',async r=>{
    const u=new URL(r.request().url()),method=r.request().method();
    if(u.origin===host){
     const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
     return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f,contentType:mime[path.extname(f)]}):r.fulfill({status:404,body:''});
    }
    if(u.hostname!=='api.misereperdue.com')return r.abort();
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
    if(method==='OPTIONS')return r.fulfill({status:204,headers});
    if(u.pathname==='/api/avatar'&&method==='POST'){
     photos.push(r.request().postDataJSON().image);
     return r.fulfill({json:{ok:true,avatarV:1},headers});
    }
    return r.fulfill({json:{ok:true,user:me,ticket:'fixture',posts:[],messages:[],threads:[],users:[]},headers});
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(host+'/#journal');
   await p.waitForFunction(()=>window.MPChat?.getMe()?.username==='atlas');

   const props=await p.evaluate(async()=>{
    const nav=document.querySelector('#mp-dock');
    const center=e=>{const r=e.getBoundingClientRect();return [(r.left+r.right)/2,(r.top+r.bottom)/2];};
    const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const summary={};
    const sheet=MPProfiles.openSheet({title:'Menu fixture',owner:'notifications',onClose:()=>summary.closed=(summary.closed||0)+1});
    const row=document.createElement('div');row.textContent='Test notifications menu';row.style.height='190px';sheet.body.append(row);sheet.resize();
    await new Promise(r=>setTimeout(r,430));
    sheet.close();
    const card=document.querySelector('.mp-dock-return-card');
    if(!card)return {immediate:!nav.classList.contains('is-profile-bar'),closed:summary.closed};
    summary.actualShelf=!nav.classList.contains('is-profile-bar');
    summary.inert=card.inert&&card.getAttribute('aria-hidden')==='true';
    const flight=card.getAnimations()[0],shelf=nav.getAnimations().find(x=>x.effect.getKeyframes().some(k=>k.offset===.68));
    flight.pause();shelf.pause();flight.currentTime=188;shelf.currentTime=188;
    await frames();
    summary.mid=[getComputedStyle(card).opacity,getComputedStyle(nav).opacity].map(Number);
    flight.currentTime=399;
    await frames();
    const here=center(card), wanted=center(nav.querySelector('#mp-dock-bell .mp-stack-face .mp-nav-art'));
    summary.distance=Math.hypot(here[0]-wanted[0],here[1]-wanted[1]);
    const next=MPProfiles.openSheet({title:'Replacement'});
    summary.cleaned=!document.querySelector('.mp-dock-return-card');
    summary.next=!!next.root.isConnected;
    next.close(true);
    return summary;
   });
   if(width===320){assert.deepEqual(props,{immediate:true,closed:1});}
   else {
    assert.ok(props.actualShelf&&props.inert&&props.cleaned&&props.next,JSON.stringify(props));
    assert.ok(props.mid[0]>.1&&props.mid[1]>.1,JSON.stringify(props));
    assert.ok(props.distance<8,JSON.stringify(props));
    assert.equal(props.closed,1);
   }

   await p.evaluate(()=>{MPProfiles.morphFrom({phase:'full',back:()=>MPProfiles.closeBar()});MPChat.openUserSheet('atlas');});
   await p.locator('#mp-dock #mp-profile-bar[data-phase=full]').waitFor();
   await p.evaluate(()=>new Promise(done=>setTimeout(done,470)));
   const own=await p.evaluate(async()=>{
     const nav=document.querySelector('#mp-dock'),root=nav.querySelector('#mp-profile-bar'),before=root.getBoundingClientRect();
     const close=root.querySelector('[aria-label="Close profile"]');
     if(close)close.click();
     const card=document.querySelector('.mp-dock-return-card');
     if(!card)return {immediate:!nav.querySelector('#mp-profile-bar')};
     const flight=card.getAnimations()[0];flight.pause();flight.currentTime=0;
     const original=card.querySelector('#mp-profile-bar')===root;
     const size=root.getBoundingClientRect();
     const after={original,position:Math.hypot(size.left-before.left,size.top-before.top),dimension:Math.max(Math.abs(size.width-before.width),Math.abs(size.height-before.height))};
     flight.finish();
     await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
     after.removed=!card.isConnected;
     return after;
   });
   if(width===320)assert.deepEqual(own,{immediate:true});
   else assert.ok(own.original&&own.removed&&own.position<3&&own.dimension<3,JSON.stringify(own));
   console.log('own',theme,width,JSON.stringify(own));
   assert.deepEqual(errors,[]);
   console.log(theme,width,JSON.stringify(props));
   await c.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
