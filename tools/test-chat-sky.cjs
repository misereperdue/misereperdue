// Real site CSS over a minimal chat fixture. No API or real chat data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const css=fs.readFileSync(path.join(__dirname,'../css/site.css'),'utf8');
const engine=process.env.MP_ENGINE||'webkit';
(async()=>{
 const browser=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  for(const [theme,motion,lane] of [['light','no-preference','dmx-thread'],['light','no-preference','dmx-room'],['light','reduce','dmx-thread'],['dark','no-preference','dmx-thread']]){
   const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:motion});
   const page=await context.newPage();
   await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body class="home"><div class="hero"><canvas class="hero-rain"></canvas><div class="hero-fade"></div></div><main id="journal" class="on"><div id="chat" class="${lane}"></div></main>`);
   const setup=await page.evaluate(theme=>{
    const root=document.documentElement,hero=document.querySelector('.hero'),rain=hero.querySelector('.hero-rain');
    root.dataset.theme=theme;
    root.classList.add('mp-bnav');
    const read=()=>({opacity:+getComputedStyle(hero,'::after').opacity,layer:getComputedStyle(hero,'::after').content,
      duration:getComputedStyle(hero,'::after').transitionDuration,visible:getComputedStyle(rain).visibility,canvas:rain.getBoundingClientRect().height});
    window.sky=read;
    const closed=read();
    root.classList.add('mp-kb','mp-chat-keyboard-transit');
    return {closed,open:read()};
   },theme);
   if(theme==='dark'){
    assert.equal(setup.open.visible,'visible');
    assert.equal(setup.open.layer,'none','do not cover the sky that already stays visible');
   }else{
    assert.equal(setup.open.visible,'hidden','keep the hidden-rain performance guard');
    assert.equal(setup.open.opacity,1,'static sky plate covers the settled keyboard state');
    assert.equal(setup.open.canvas,setup.closed.canvas,'no resizing the rain canvas during the keyboard transition');
    const result=await page.evaluate(async()=>{
     const root=document.documentElement;
     for(let i=0;i<3;i++)await new Promise(done=>requestAnimationFrame(done));
     root.classList.remove('mp-kb');const holding=sky();
     root.classList.remove('mp-chat-keyboard-transit');
     const frames=[];let start=performance.now();
     const sample=()=>new Promise(done=>requestAnimationFrame(done));
     do {await sample();frames.push(sky());}while(performance.now()-start<490);
     root.classList.add('mp-chat-keyboard-transit');
     return {holding,frames,reopen:sky()};
    });
    assert.equal(result.holding.visible,'hidden','one still-active keyboard flag keeps the static sky');
    assert.equal(result.holding.opacity,1);
    assert.equal(result.frames.at(-1).opacity,0);
    assert.ok(result.frames.every(f=>f.canvas===setup.closed.canvas),'return is opacity-only');
    assert.equal(result.frames[0].visible,'visible','rain resumes behind the fading cover');
    if(motion==='reduce')assert.ok(result.frames.every(f=>f.opacity===0),'Reduce Motion skips the fade');
    else assert.ok(result.frames.filter(f=>f.opacity>0.06&&f.opacity<0.94).length>=2,'keyboard release has visible in-between frames '+JSON.stringify(result.frames.slice(0,5)));
    assert.equal(result.reopen.opacity,1,'reopening the keyboard immediately restores its static sky');
    assert.equal(result.reopen.visible,'hidden');
   }
   await context.close();console.log(engine,theme,motion,lane,'keyboard sky verified');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
