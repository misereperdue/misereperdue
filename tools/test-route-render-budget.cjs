const {chromium,webkit,devices}=require(process.env.MP_PLAYWRIGHT||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.MP_ENGINE||'webkit';
const root=path.join(__dirname,'..'),origin='https://misereperdue.com';
const mimes={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
(async()=>{const b=engine==='webkit'?await webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{
 for(const route of ['shop','globe']){
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},deviceScaleFactor:3,serviceWorkers:'block',colorScheme:'light'});
  await c.addInitScript(()=>{
   sessionStorage.setItem('mp-splash-shown','1');sessionStorage.setItem('rc_later','1');localStorage.setItem('mp_theme','light');
   const Observer=window.IntersectionObserver;
   window.IntersectionObserver=class extends Observer {
    constructor(onChange,options){super(onChange,options);this.onChange=onChange;}
    observe(el){
     if(el.classList.contains("fd-sentinel"))window.fixtureSentinel=()=>this.onChange([{target:el,isIntersecting:true}]);
     super.observe(el);
    }
   };
   window.cardCommits=[];
   new MutationObserver(records=>{for(const r of records){
    if(r.target.classList?.contains('fd-list') && [...r.addedNodes].some(n=>n.matches?.('.fd-post')))
      cardCommits.push([...r.addedNodes].filter(n=>n.matches?.('.fd-post')).map(n=>n.dataset.id));
   }}).observe(document,{subtree:true,childList:true});
  });
  await c.routeWebSocket(/api\.misereperdue\.com/,()=>{});
  let page=0;
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin){const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:mimes[path.extname(f)]||'application/octet-stream'});return r.fulfill({status:404,body:''});}
   const d=u.pathname==='/api/feed'?{ok:true,posts:Array.from({length:15},(_,i)=>({id:'p'+(++page),author:'fixture',authorInfo:{username:'fixture'},text:'Synthetic Globe post '+i,createdAt:Date.now()-i*550000,replyCount:0,stars:0,...(i%3===0?{media:['photo'+i]}:{})})),next:page<60?'page'+page:null}:{ok:true,user:null,messages:[],posts:[]};
   if(u.pathname.startsWith('/api/media/'))return r.fulfill({path:root+'/img/icon-192.png',contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
   return r.fulfill({json:d,headers:{'access-control-allow-origin':'*'}});
  });
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/#'+route,{waitUntil:'domcontentloaded'});
  await p.locator(route==='shop'?'#shop.on #shop-grid':'#forum.on .fd-list').waitFor();
  if(route==='shop'){
   await p.addStyleTag({content:'#shop.on {min-height:1800px!important;}'});
   await p.locator('.mp-end[data-footer-idle]').waitFor({state:'attached'});
   const anim=p.locator('.mp-end-eyes');assert.equal(await anim.evaluate(e=>getComputedStyle(e).animationPlayState),'paused');
   await anim.scrollIntoViewIfNeeded();
   await p.waitForFunction(()=>getComputedStyle(document.querySelector('.mp-end-eyes')).animationPlayState==='running');
  }else{
   await p.waitForFunction(()=>document.querySelectorAll('#forum.on .fd-post').length>=15);
   const batches=await p.evaluate(()=>cardCommits.slice());
   assert.ok(batches.length>=3 && batches.every(r=>r.length<=5),'cards should arrive in small batches: '+JSON.stringify(batches.map(x=>x.length)));
   await p.locator('html.mp-show-splash,html.mp-loading').waitFor({state:'detached'});
   if(engine==='webkit'){
    // WPE has no touch-profile wheel support. Drive the observer boundary
    // directly here; Chromium below also covers the real document scroll.
    await p.evaluate(()=>window.fixtureSentinel());
   }else{
    await p.locator('#forum.on .fd-sentinel').scrollIntoViewIfNeeded();
   }
   await p.waitForFunction(()=>document.querySelectorAll('#forum.on .fd-post').length>=30);
   const keys=await p.locator('#forum.on .fd-post').evaluateAll(rows=>rows.map(r=>r.dataset.id));
   assert.equal(new Set(keys).size,keys.length,'no duplicate cards after pagination');
  }
  assert.deepEqual(errors,[]);
  console.log(engine,route,'render work guard verified');
  await c.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
