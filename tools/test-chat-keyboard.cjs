// Chat keyboard on iPhone (dc, Dec 6k, from a screen recording with the kb? readout): iOS 26 shrinks the window to the
// part above the keyboard and its bar but reports a visible-area offset as if it hadn't (window 407, visible 407, offset 355).
// The box must stay at its resting spot there, and on a phone that doesn't shrink the window it must sit 12px above the keyboard.
// WebKit, iPhone 15 profile, mocked APIs and WebSocket. Run: node tools/test-chat-keyboard.cjs
const {webkit,devices}=require(process.env.MP_PLAYWRIGHT||'playwright');const assert=require('assert/strict');const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..');
async function run(mode){const b=await webkit.launch();const c=await b.newContext({...devices['iPhone 15'],serviceWorkers:'block'});const p=await c.newPage();
await c.route('http://localhost:8811/**',r=>{let u=new URL(r.request().url()).pathname;if(u==='/')u='/index.html';const f=path.join(root,u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:{'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});});
await c.route(/^https:/,r=>{const H={'access-control-allow-origin':'*','access-control-allow-headers':'*'};if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:H});r.fulfill({status:200,headers:H,contentType:'application/json',body:JSON.stringify({ok:true,ticket:'t',user:{username:'dc'},messages:[],posts:[]})});});
await p.addInitScript(()=>{Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});Object.defineProperty(screen,'height',{get:()=>852});Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'});try{sessionStorage.setItem('mp-splash-shown','1')}catch(e){}localStorage.setItem('chat_token','t');
 const real=window.visualViewport;let H=null;const ev=new EventTarget();const fake={get height(){return H==null?real.height:H},get width(){return real.width},get offsetTop(){return window.__ot||0},get offsetLeft(){return 0},get pageTop(){return real.pageTop},get scale(){return 1},addEventListener:(t,f)=>ev.addEventListener(t,f),removeEventListener:(t,f)=>ev.removeEventListener(t,f)};
 Object.defineProperty(window,'visualViewport',{get:()=>fake});window.__kb=(h,ot)=>{H=h;window.__ot=ot||0;ev.dispatchEvent(new Event('resize'));};
 class FWS{constructor(){this.readyState=0;setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen({});setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify({t:'hello',you:{username:'dc',badges:[],powers:[]},messages:[],online:1})}),30);},30);}send(){}close(){}addEventListener(t,f){this['on'+t]=f;}}FWS.OPEN=1;window.WebSocket=FWS;});
await p.goto('http://localhost:8811/#journal');
 await p.locator('.dmx-globe-row').click();
 await p.waitForTimeout(4000);
const read=()=>p.evaluate(()=>{const r=document.querySelector('#journal .chat-inputrow'),rr=r.getBoundingClientRect(),d=document.getElementById('mp-dock').getBoundingClientRect();return {focused:document.activeElement.tagName,view:visualViewport.height,inner:innerHeight,css:r.style.bottom,rowTop:Math.round(rr.top),rowBot:Math.round(rr.bottom),dockTop:Math.round(d.top),dockBot:Math.round(d.bottom),scrollY:Math.round(scrollY)}});

await p.evaluate(()=>document.querySelector('#journal .chat-inputbar textarea').focus());await p.waitForTimeout(200);
if(mode==='ios26'){await p.setViewportSize({width:393,height:407});await p.evaluate(()=>window.__kb(407,355));}
else {await p.evaluate(()=>window.__kb(480,0));}
await p.waitForTimeout(1500);const r=await read();await b.close();return r;}
(async()=>{
 const a=await run('ios26');
 assert.equal(a.css,'','iOS 26: the box is not moved '+JSON.stringify(a));
 assert.ok(a.rowBot<=a.inner-12&&a.rowBot>=a.inner-24,'iOS 26: the box rests just above the window bottom '+JSON.stringify(a));
 assert.ok(a.dockBot<=a.rowTop,'iOS 26: the nav sits above the box '+JSON.stringify(a));
 assert.equal(a.scrollY,0,'iOS 26: the page is not scrolled');
 const k=await run('classic');
 assert.ok(Math.abs(k.rowBot-(480-12))<=2,'classic: the box sits 12px above the keyboard '+JSON.stringify(k));
 console.log('chat keyboard: ok',JSON.stringify({ios26:a,classic:k}));
})().catch(e=>{console.error(e);process.exit(1);});
