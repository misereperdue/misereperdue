// Full app: actual Globe composer and dock sheet; all catalog/accounts mocked.
const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),ORIGIN='https://misereperdue.com';
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2'};
const me={username:'fixture',numId:4,member:true,points:3,hasRecovery:true,hasPassword:true};
function tracks(n,prefix='Recent'){return Array.from({length:n},(_,i)=>({trackId:400+i,trackName:prefix+' '+(i+1),artistName:'Fixture artist',trackViewUrl:'https://music.apple.com/ca/album/example/100?i='+(400+i),artworkUrl100:ORIGIN+'/img/icon-192.png'}));}
async function run(browser,theme,width,height){
 const c=await browser.newContext({...devices['iPhone 13'],viewport:{width,height},isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion:theme==='light'?'reduce':'no-preference',serviceWorkers:'block'});
 try{
  await c.addInitScript(theme=>{localStorage.setItem('chat_token','fixture');localStorage.setItem('mp_theme',theme);sessionStorage.setItem('rc_later','1');sessionStorage.setItem('mp-splash-shown','1');},theme);
  await c.routeWebSocket(/api\.misereperdue\.com/,s=>s.send(JSON.stringify({t:'hello',you:me,messages:[],online:1,caps:{}})));
  await c.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===ORIGIN){
    const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
    if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'});
    return route.fulfill({status:404});
   }
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(u.hostname==='itunes.apple.com'){
    const term=u.searchParams.get('term');
    if(term==='offline query')return route.fulfill({status:503,headers,body:''});
    return route.fulfill({json:{results:term==='missing song'?[]:tracks(7,'Search')},headers});
   }
   if(u.hostname==='api.misereperdue.com')return route.fulfill({headers,json:{ok:true,ticket:'test',user:me,posts:[],messages:[],threads:[],users:[],unread:0}});
   return route.abort();
  });
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await p.goto(ORIGIN+'/#globe');
  const button=p.locator('#forum.on .fd-tool-music').first();
  const dialog=p.getByRole('dialog',{name:'Add a song',exact:true});
  const list=dialog.locator('.fd-mlist'),search=dialog.getByRole('searchbox',{name:'Search Apple Music'});
  const scroll=dialog.locator('.mp-profile-bar-scroll'),close=dialog.getByRole('button',{name:'Close',exact:true});
  const settled=()=>dialog.evaluate(el=>Promise.all(el.parentElement.getAnimations().map(a=>a.finished.catch(()=>{}))));
  async function open(n){
   await p.evaluate(songs=>localStorage.setItem('mp-music-recent-v1:fixture',JSON.stringify(songs)),tracks(n));
   await button.waitFor({state:'attached'});
   await button.evaluate(e=>e.click());
   await dialog.waitFor();
   await p.waitForFunction(()=>document.querySelector('.fd-pick-music'));
   await settled();
  }
  async function dismiss(){await close.evaluate(e=>e.click());await dialog.waitFor({state:'detached'});}
  const size=()=>dialog.evaluate(el=>{
   const list=el.querySelector('.fd-mlist'),box=list.getBoundingClientRect(),rows=[...list.querySelectorAll('.fd-mrow')].map(r=>r.getBoundingClientRect());
   const fully=rows.filter(r=>r.top>=box.top-.5&&r.bottom<=box.bottom+.5).length;
   const last=rows.at(-1);
   return {height:el.getBoundingClientRect().height,boxHeight:box.height,scrollHeight:list.scrollHeight,fully,
     first:rows[0]?.height,footer:last?el.getBoundingClientRect().bottom-last.bottom:null,top:el.getBoundingClientRect().top};
  });
  await open(1);await list.locator('.fd-mrow').first().waitFor();const one=await size();
  assert.equal(one.fully,1);
  assert.ok(one.footer>=0 && one.footer<=25,'one row must not leave an empty panel below it: '+JSON.stringify(one));
  await dismiss();
  await open(4);await list.locator('.fd-mrow').last().waitFor();const four=await size();
  assert.equal(four.fully,4);
  assert.ok(Math.abs(four.height-one.height-3*four.first)<=4,'sheet follows the four actual rows');
  assert.ok(four.footer<=25,'four rows use their own natural height');
  if(process.env.MP_SONG_SHOTS)await dialog.screenshot({path:process.env.MP_SONG_SHOTS+'-'+theme+'.png',animations:'disabled'});
  await dismiss();
  await open(8);await list.locator('.fd-mrow').last().waitFor({state:'attached'});let more=await size();
  assert.equal(more.fully,4,'Only four recents are visible before scrolling');
  assert.ok(more.scrollHeight>more.boxHeight&&Math.abs(more.height-four.height)<=3,'extra songs do not grow the sheet');
  await list.evaluate(e=>e.scrollTop=e.scrollHeight);
  assert.ok(await list.evaluate(e=>e.scrollTop>0&&e.lastElementChild.getBoundingClientRect().bottom<=e.getBoundingClientRect().bottom+1),'the rest of recents remain reachable');
  await search.fill('search fixture');await list.getByRole('button',{name:/Search 1/}).waitFor();await settled();
  assert.equal(await list.evaluate(e=>e.scrollTop),0,'new query starts at top of results');
  await search.fill('missing song');await dialog.getByText('No songs found',{exact:true}).waitFor();await settled();
  assert.ok((await size()).height<one.height+4,'no results contract to the message');
  await search.fill('');await list.getByRole('button',{name:/Recent 1/}).waitFor();await settled();
  assert.equal(await list.getAttribute('aria-busy'),null);
  assert.equal((await size()).fully,4);
  await p.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:290});visualViewport.dispatchEvent(new Event('resize'));});
  await p.waitForTimeout(500);await settled();
  const compact=await dialog.boundingBox();
  assert.ok(compact.height<four.height&&compact.y>=0&&compact.y+compact.height<=291,'keyboard keeps the compact sheet in the visible viewport: '+JSON.stringify(compact));
  assert.ok(await scroll.evaluate(e=>e.scrollHeight>=e.clientHeight),'contents can still scroll in a compact viewport');
  await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
  await search.fill('offline query');await dialog.getByText("Couldn't reach Apple Music. Try again.",{exact:true}).waitFor();await settled();
  assert.ok((await size()).height<one.height+4);
  await dismiss();
  await open(0);await dialog.getByText('Find a song to share',{exact:true}).waitFor();await settled();
  assert.ok((await size()).height<one.height+4);
  await dismiss();assert.deepEqual(errors,[]);
  console.log(theme,width,height,'content-fit song sheet, four recents, scroll, search, error, empty and keyboard cap');
 }finally{await c.close();}
}
(async()=>{
 const isWebKit=process.env.MP_ENGINE==='webkit', b=await(isWebKit?webkit.launch():chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}));
 try{await run(b,'dark',390,844);await run(b,'light',375,812);}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
