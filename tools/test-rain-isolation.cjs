const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const {chromium,webkit,devices}=require('playwright');
const kind=process.argv[2]||'chromium';
const src=fs.readFileSync('src/js/rain.js','utf8').replace('if (!W) return;\n    var t = (t0 += dt)', 'if (!W) return;\n    if (workerSide) self.postMessage({tick:performance.timeOrigin+performance.now()}); else (window.__ticks ||= []).push(performance.timeOrigin+performance.now());\n    var t = (t0 += dt)').replace('  var workerSide','  var seed=123; Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);\n  var workerSide');
const server=http.createServer((req,res)=>{
 if(req.url.includes('.js')){res.setHeader('Content-Type','text/javascript');res.end(src);return;}
 const fallback=req.url.includes('fallback');
 res.setHeader('Content-Type','text/html');
 res.end(`<!doctype html><html data-theme="light"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0} canvas{display:block;width:390px;height:130px;--sky-ext:16px;background:#b7c3d3}[data-theme="light"].mp-chat-keyboard-transit canvas.hero-rain{visibility:hidden}</style><script>
 let Native=window.Worker, workingTicks=[];
 window.Worker=function(...args){ ${fallback?"throw Error('fixture blocked worker');":""} var w=new Native(...args);w.addEventListener('message',e=>{if(e.data?.tick)workingTicks.push(e.data.tick);if(e.data==='drawn')window.__drawn=true;});return w;};
 window.__workingTicks=workingTicks;
 </script><script defer src="/rain.js?v=test"></script></head><body><canvas class="hero-rain"></canvas></body></html>`);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const url='http://127.0.0.1:'+server.address().port;
 const b=kind==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 const context=await b.newContext({...devices['iPhone 13'],viewport:{width:390,height:844}});
 var reports=[];
 for(const fallback of [false,true]){
  const p=await context.newPage();
  await p.goto(url+(fallback?'/?fallback=1':'/'),{waitUntil:'commit'});
  await p.waitForFunction(f=>f?window.__ticks?.length>3:window.__workingTicks?.length>3,fallback,{timeout:15000});
  const {start,end}=await p.evaluate(()=>{const start=performance.timeOrigin+performance.now();while(performance.timeOrigin+performance.now()-start<320){}return {start,end:performance.timeOrigin+performance.now()};});
  await p.waitForTimeout(100);
  const data=await p.evaluate(({start,end,fallback})=>{
    const actual=fallback?window.__ticks:window.__workingTicks;
    return{total:actual.length,during:actual.filter(t=>t>start&&t<end).length,drawn:!!window.__drawn};
  },{start,end,fallback});
  assert.ok(fallback?data.during===0:data.during>=2,JSON.stringify(data));reports.push({fallback,...data});
  const ticks=()=>p.evaluate(f=>(f?window.__ticks:window.__workingTicks).length,fallback);
  await p.evaluate(()=>document.documentElement.classList.add('mp-chat-keyboard-transit'));
  await p.waitForTimeout(140);
  const paused=await ticks();
  await p.waitForTimeout(160);
  assert.equal(await ticks(),paused,'a CSS-hidden rain canvas must stop drawing behind the keyboard');
  await p.evaluate(()=>document.documentElement.classList.remove('mp-chat-keyboard-transit'));
  await p.waitForFunction(({fallback,paused})=>(fallback?window.__ticks:window.__workingTicks).length>paused+2,{fallback,paused});
  await p.close();
 }
 console.log(kind,JSON.stringify(reports));
 const reduced=await b.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},reducedMotion:'reduce'});
 const captures=[];
 for(const fallback of [false,true]){
  const p=await reduced.newPage();await p.goto(url+(fallback?'/?fallback=1':'/'),{waitUntil:'commit'});
  await p.waitForFunction(f=>f?window.__ticks?.length===2:window.__drawn,fallback,{timeout:15000});
  await p.waitForTimeout(100);
  const ticksBefore=await p.evaluate(f=> (f?window.__ticks:window.__workingTicks).length,fallback);
  await p.waitForTimeout(160);
  assert.equal(await p.evaluate(f=> (f?window.__ticks:window.__workingTicks).length,fallback),ticksBefore);
  captures.push(await p.locator('canvas').screenshot());await p.close();
 }
 assert.deepEqual(captures[0],captures[1]);
 console.log(kind,'reduced motion holds static and Worker/fallback pixels identical');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
