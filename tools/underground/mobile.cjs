const pw=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const engine=process.env.MP_ENGINE||'chromium';
 const opts=engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']}:{};
 if(process.env.UG_PROXY)opts.proxy={server:process.env.UG_PROXY};
 const b=await pw[engine].launch(opts);
 try{
  const p=await b.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,ignoreHTTPSErrors:!!process.env.UG_PROXY});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,180))});
  // Observe the real camera pose without adding test hooks to the game.
  await p.route('**/underground/camera.mjs',async route=>{
   const response=await route.fetch();
   const code=await response.text();
   await route.fulfill({response,body:code.replace('return [pose[0]', 'return window.__pose=[pose[0]')});
  });
  await p.goto(process.env.UG_PAGE||'http://localhost:8714/underground/');
  await p.locator('#loading').waitFor({state:'detached',timeout:20000});
  if(process.env.UG_PAGE)await p.locator('#room.live').waitFor({timeout:13000});
  await p.waitForTimeout(1800);
  const dir=process.env.UG_SHOTS||'/tmp';
  await p.screenshot({path:dir+'/'+engine+'-floor.png'});
  await p.locator('#bag').tap();
  await p.waitForFunction(()=>[...document.querySelectorAll('article img')].every(i=>i.naturalWidth));
  assert.equal(await p.locator('article .on').count(),4);
  for(const i of [0,1,2,3]){
   await p.locator('article button').nth(i).tap();
   await p.waitForFunction(n=>document.querySelectorAll('article .on').length===n,3-i);
   await p.waitForTimeout(300);
  }
  await p.screenshot({path:dir+'/'+engine+'-closet.png'});
  for(const i of [0,1,2,3]){
   await p.locator('article button').nth(i).tap();
   await p.waitForFunction(n=>document.querySelectorAll('article .on').length===n,1+i);
   await p.waitForTimeout(300);
  }
  await p.locator('#close').tap();await p.locator('#dance').tap();
  await p.locator('#dance.on').waitFor();
  const home=await p.evaluate(()=>window.__pose);
  assert.ok(home);
  await p.mouse.move(55,340);await p.mouse.down();await p.mouse.move(332,391,{steps:5});
  await p.waitForFunction(y=>Math.abs(window.__pose[0]-y)>1,home[0]);
  await p.waitForTimeout(450);
  assert.ok(await p.evaluate(y=>Math.abs(window.__pose[0]-y)>1,home[0]));
  await p.screenshot({path:dir+'/'+engine+'-held.png'});
  await p.mouse.up();
  const returned=()=>p.waitForFunction(h=>h.every((v,i)=>Math.abs(v-window.__pose[i])<.0001),home,{timeout:5000});
  await returned();
  if(engine==='chromium'){
   const cdp=await p.context().newCDPSession(p);
   for(const d of [38,54,76,97])await cdp.send('Input.dispatchTouchEvent',{type:d===38?'touchStart':'touchMove',touchPoints:[{x:183-d,y:301,id:1},{x:183+d,y:301,id:2}]});
   await p.waitForFunction(()=>window.__pose[2]<10);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await returned();
  }
 await p.waitForTimeout(500);
  await p.screenshot({path:dir+'/'+engine+'-orbit.png'});
  await p.locator('#home').tap();
  const r=await p.locator('#pad').boundingBox();
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width,r.y+15);
  await p.waitForTimeout(900);await p.mouse.up();assert.deepEqual(await p.evaluate(()=>window.__pose),home);
  await p.locator('#chat').tap();await p.locator('article button').first().tap();
  if(process.env.UG_PAGE)await p.waitForFunction(()=>document.querySelector('output').textContent.includes('Meet me'));
  await p.locator('#audio').tap();await p.locator('#audio.on').waitFor();await p.locator('#audio').tap();
  await p.locator('#settings').tap();console.log(engine,(await p.locator('article').innerText()).split('\n').slice(-3));
  assert.deepEqual(errors,[]);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
