// Browser UI and public share router. All post data, identities and writes are synthetic.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),pw=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com',api='https://api.misereperdue.com';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
const engine=process.env.MP_ENGINE||'chromium';
(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{
  for(const [role,theme,width] of [['owner','dark',375],['member','light',320],['guest','dark',375]]){
   const user=role==='guest'?null:{username:role,hasRecovery:true,hasPassword:true,member:true,owner:role==='owner'};
   let socket,hidden=false;const changes=[];
   const pData=()=>({id:'p1',author:'other',text:'Synthetic Globe post',createdAt:Date.now()-1500,stars:0,replyCount:0,canSetVisitorVisibility:role==='owner',visitorHidden:hidden});
   const c=await b.newContext({...pw.devices['iPhone 13'],viewport:{width,height:812},colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
   await c.addInitScript(({theme,user})=>{
    if(user)localStorage.setItem('chat_token','synthetic');localStorage.setItem('mp_theme',theme);
    sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');
   },{theme,user});
   await c.routeWebSocket(/api\.misereperdue\.com/,s=>{socket=s;s.send(JSON.stringify({t:'hello',you:user,messages:[],online:1,caps:{}}));});
   await c.route(/^https?:/,async route=>{
    const u=new URL(route.request().url());
    if(u.origin===origin){
     const file=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
     return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
    }
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    const d={ok:true,user,ticket:'fixture',messages:[],threads:[],users:[],posts:[]};
    if(u.origin!==api)return route.abort();
    if(u.pathname==='/api/feed'){
      const cached=pData();
      // An owner may have loaded the feed before the Worker gained visibility.
      if(role==='owner'){delete cached.canSetVisitorVisibility;delete cached.visitorHidden;}
      const photo={...pData(),id:'p2',text:'',media:['fixturephoto'],visitorHidden:true};
      d.posts=hidden&&!user?[]:[cached].concat(role==='owner'?[photo]:[]);
    }
    if(u.pathname==='/api/media/fixturephoto')return route.fulfill({path:path.join(root,'img/icon-192.png'),contentType:'image/png',headers});
    if(u.pathname==='/api/feed/post/p1')return hidden&&!user?route.fulfill({status:404,json:{ok:false},headers}):route.fulfill({json:{ok:true,post:pData()},headers});
    if(u.pathname==='/api/feed/post/p1/visitor-visibility'){
     const body=route.request().postDataJSON();changes.push(body);
     if(role!=='owner'||typeof body.hidden!=='boolean')return route.fulfill({status:403,json:{ok:false},headers});
     hidden=body.hidden;return route.fulfill({json:{ok:true,visitorHidden:hidden},headers});
    }
    return route.fulfill({json:d,headers});
   });
   const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(origin+'/#globe');
   const post=p.locator('.fd-post[data-id="p1"]');
   await post.waitFor();
   if(user)await p.waitForFunction(()=>!!window.MPAuthUser?.username);
   const more=p.locator('.fd-post[data-id="p1"] .fd-more').first();
   if(role==='owner'){
    await more.tap();
    const hide=p.getByRole('menuitem',{name:'Hide from visitors',exact:true});
    assert.equal(await hide.locator('svg circle').count(),1);
    assert.equal(await hide.locator('svg rect').count(),0);
    await hide.tap({timeout:3500});
    await post.getByText('Hidden from visitors',{exact:true}).waitFor();
    assert.equal(await post.locator('.fd-visitor-hidden svg circle').count(),1);
    async function checkPillSpacing(pill,label,opticalInset=0) {
      await pill.waitFor();
      const [above, below]=await pill.evaluate(e=>{
        const r=e.getBoundingClientRect(),h=e.previousElementSibling.getBoundingClientRect(),c=e.nextElementSibling.getBoundingClientRect();
        return [r.top-h.bottom,c.top-r.bottom];
      });
      assert.ok(Math.abs((above+opticalInset)-below)<.55&&above>=3.5,label+': '+above+'/'+below);
    }
    await checkPillSpacing(post.locator('.fd-visitor-hidden'),'text card');
    const mediaCard=p.locator('.fd-post[data-id="p2"]');
    await checkPillSpacing(mediaCard.locator('.fd-visitor-hidden'),'photo card',6);
    assert.deepEqual(changes,[{hidden:true}]);
    await p.evaluate(()=>location.hash='#globe/p1');
    await p.locator('.fd-post.is-detail').getByText('Hidden from visitors',{exact:true}).waitFor();
    await checkPillSpacing(p.locator('.fd-post.is-detail .fd-visitor-hidden'),'detail');
    await more.tap();
    await p.getByRole('menuitem',{name:'Show to visitors',exact:true}).tap();
    await post.getByText('Hidden from visitors',{exact:true}).waitFor({state:'detached'});
    assert.deepEqual(changes,[{hidden:true},{hidden:false}]);
   } else if(role==='member'){
    hidden=true;await p.evaluate(()=>location.hash='#globe/p1');await p.locator('.fd-post.is-detail').waitFor();
    await more.tap();
    assert.equal(await p.getByRole('menuitem',{name:/visitors/}).count(),0);
    assert.equal(await post.getByText('Hidden from visitors',{exact:true}).count(),0);
    assert.deepEqual(changes,[]);
   } else {
    await p.evaluate(()=>location.hash='#globe/p1');
    await p.locator('.fd-post.is-detail').waitFor();
    hidden=true;
    await p.evaluate(()=>document.dispatchEvent(new CustomEvent('mp-feed',{detail:{t:'feed-del',post:'p1'}})));
    await post.waitFor({state:'detached'});
    await p.reload();
    await p.locator('.fd-post-holder .fd-empty').waitFor();
    assert.equal(await post.count(),0);
    hidden=false;
    await p.evaluate(()=>document.dispatchEvent(new CustomEvent('mp-feed',{detail:{t:'feed-refresh'}})));
    await p.locator('.fd-post.is-detail').waitFor();
   }
   assert.deepEqual(errors,[]);
   console.log(engine,role,'visitor controls pass');
   await c.close();
  }
 }finally{await b.close();}
 const f=path.join(root,'functions/globe/[id].js');
 const mod=await import('data:text/javascript;base64,'+fs.readFileSync(f).toString('base64'));
 Object.defineProperty(globalThis,'caches',{configurable:true,get:()=>{throw Error('must not read stale previews');}});
 globalThis.fetch=async(_,opts)=>{assert.equal(opts.cache,'no-store');return new Response(JSON.stringify({post:{id:'p1',text:'SECRET FIXTURE',visitorHidden:true}}));};
 const response=await mod.onRequestGet({request:new Request(origin+'/globe/p1',{headers:{'user-agent':'previewbot'}}),params:{id:'p1'}});
 assert.equal(response.status,404);assert.match(response.headers.get('cache-control'),/no-store/);assert.doesNotMatch(await response.text(),/SECRET FIXTURE/);
 for(const f of ['sitemap.xml','home.html','globe.html'])assert.doesNotMatch(fs.readFileSync(path.join(root,f),'utf8'),/\/globe\/p\d+/);
})().catch(e=>{console.error(e);process.exitCode=1;});
