// Signed-in Settings flow with synthetic profile and local photo; no real avatar writes.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');
const host='https://misereperdue.com',root=path.resolve(__dirname,'..');
const me={username:'atlas',numId:42,member:true,hasPassword:true,hasRecovery:true};
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  for(const [theme,width,height] of [['light',375,812],['dark',320,568],['dark',375,812]]){
   const c=await b.newContext({...devices['iPhone 13'],viewport:{width,height},deviceScaleFactor:2,colorScheme:theme,serviceWorkers:'block',reducedMotion:'reduce'});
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
   await p.evaluate(()=>MPChat.openUserSheet('atlas'));
   await p.locator('.mp-profile-summary-open').waitFor();
   await p.evaluate(()=>document.querySelector('.mp-profile-bar')._edit());
   const editor=p.locator('.mp-profile-bar .chat-sheet'),file=editor.locator('input[type=file][accept="image/*"]').first();
   const crop=editor.locator('.mp-avatar-crop'),frame=crop.locator('.mp-avatar-frame'),zoom=crop.getByRole('slider',{name:'Zoom photo'});
   const save=crop.getByRole('button',{name:'Use photo'}),reset=crop.getByRole('button',{name:'Reset'}),cancel=crop.getByRole('button',{name:'Cancel'});
   const plus=crop.getByRole('button',{name:'Zoom in'}),minus=crop.getByRole('button',{name:'Zoom out'});
   async function pick(){await file.setInputFiles(path.join(root,'img/mask-front-light.jpg'));await crop.getByRole('heading',{name:'Adjust',exact:true}).waitFor({timeout:4000});}
   await pick();
   assert.equal(await zoom.inputValue(),'1');
   for(const control of [plus,minus,reset,save,cancel]){
    const r=await control.boundingBox();assert.ok(r.width>=44&&r.height>=44,'44px tap targets');
   }
   assert.ok(await crop.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   assert.ok(await save.evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),'save fits on short phones');
   await plus.click();assert.equal(await zoom.inputValue(),'1.25');
   await minus.click();assert.equal(await zoom.inputValue(),'1');
   await frame.press('+');assert.equal(await zoom.inputValue(),'1.25');
   await frame.press('ArrowRight');assert.notEqual(await frame.locator('img').evaluate(e=>e.style.transform),'translate(0px, 0px)');
   await frame.evaluate(e=>{
    const send=(type,id,x,y)=>e.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true}));
    send('pointerdown',1,30,55);send('pointerdown',2,70,55);
    send('pointermove',2,90,55);send('pointerup',2,90,55);send('pointerup',1,30,55);
   });
   assert.ok(Number(await zoom.inputValue())>1.25,'pinch zoom retains its existing behavior');
   await reset.click();assert.equal(await zoom.inputValue(),'1');
   assert.equal(await frame.locator('img').evaluate(e=>e.style.transform),'translate(0px, 0px)');
   await plus.click();
   if(process.env.MP_SHOTS) await p.locator('#mp-dock').screenshot({path:path.join(process.env.MP_SHOTS,`lens-${theme}-${width}.png`)});
   await cancel.click();await crop.waitFor({state:'detached'});assert.equal(photos.length,0);
   await pick();await plus.click();const upload=p.waitForResponse(r=>r.url().endsWith('/api/avatar')&&r.request().method()==='POST');
   await save.click();await upload;
   await crop.waitFor({state:'detached'});
   assert.equal(photos.length,1);
   assert.match(photos[0],/^data:image\/jpeg;base64,/);
   const dimensions=await p.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();return [i.naturalWidth,i.naturalHeight];},photos[0]);
   assert.deepEqual(dimensions,[256,256]);
   assert.deepEqual(errors,[]);await c.close();
   console.log(theme,width,height,'Lens Dock title, sizing, zoom, drag, pinch, reset, cancel and mock save passed');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
