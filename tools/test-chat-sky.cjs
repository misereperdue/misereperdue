// Real site CSS and the real render loop; uses a minimal chat desktop/mobile fixture.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const css=fs.readFileSync(path.join(__dirname,'../css/site.css'),'utf8');
const rain=fs.readFileSync(path.join(__dirname,'../src/js/rain.js'),'utf8');
const engine=process.env.MP_ENGINE||'webkit';
function renderBudget(){
 const code=rain.slice(rain.indexOf('  var raf = 0;\n  function frame('),rain.indexOf('  return {\n    update: function (next)'));
 const sample=keyboard=>new Function('keyboard',`
  var scheduled,last=0,elapsed=0,painted=0;
  var state={visible:true,reduced:false,coarse:true,keyboard};
  var requestFrame=fn=>(scheduled=fn,1),draw=dt=>{painted++;elapsed+=dt};
  ${code}
  schedule();
  for(let i=1;i<=240;i++)scheduled(i*1000/60);
  return {painted,elapsed};
 `)(keyboard);
 const standard=sample(false),open=sample(true);
 assert.ok(open.painted>=70&&open.painted<=84,'keyboard still renders the sky, at roughly 20 Hz');
 assert.ok(open.painted<standard.painted*.75,'keyboard draws fewer frames while preserving visible motion');
 assert.ok(Math.abs(open.elapsed-standard.elapsed)<.08,'rain speed is not slowed');
 console.log('drawn frames over four seconds:',standard.painted,'→',open.painted);
}
(async()=>{
 renderBudget();
 const browser=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  for(const [theme,lane] of [['light','dmx-thread'],['light','dmx-room'],['dark','dmx-thread']]){
   const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme});
   const page=await context.newPage();
   await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body class="home"><div class="hero"><canvas class="hero-rain"></canvas><div class="hero-fade"></div></div><main id="journal" class="on"><div id="chat" class="${lane}"></div></main>`);
   const states=await page.evaluate(theme=>{
    const root=document.documentElement,hero=document.querySelector('.hero'),rain=hero.querySelector('.hero-rain');
    root.dataset.theme=theme;root.classList.add('mp-bnav');
    const read=()=>({height:hero.getBoundingClientRect().height,layer:getComputedStyle(hero,'::after').content,visible:getComputedStyle(rain).visibility,
      opacity:getComputedStyle(rain).opacity,canvas:rain.getBoundingClientRect().height});
    const closed=read();root.classList.add('mp-kb','mp-chat-keyboard-transit');const open=read();
    root.classList.remove('mp-kb');const holding=read();root.classList.remove('mp-chat-keyboard-transit');
    return {closed,open,holding,released:read()};
   },theme);
   assert.equal(states.closed.visible,'visible');
   assert.equal(states.closed.layer,'none');
   assert.deepEqual(states.open,states.closed,'no switch in visibility, opacity, or dimensions when the keyboard opens');
   assert.deepEqual(states.holding,states.closed);
   assert.deepEqual(states.released,states.closed,'no fade or resize when closing');
   await context.close();console.log(engine,theme,lane,'continuous sky verified');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
