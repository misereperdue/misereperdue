// Cold and warm opens in the real site shell. The API gates use only synthetic accounts and data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium,webkit,devices}=require('playwright');
const engine=process.env.MP_ENGINE || 'webkit';
const screenshots=process.env.MP_SHOTS;
const dir=path.join(__dirname,'..');
let base;
const now=Date.now();
const user={username:'skeleton_test',numId:28,powers:['sphere'],powersOn:[],badges:[]};
const make=(id, kind, ofs)=>({id,kind,notificationsMuted:false,canRemoveMembers:true,title:kind==='group'?'Friends':'',members:[user,{username:'mika',numId:29}],lastTs:now+ofs});
const solo=make('solo-msgs','dm',3), group=make('group-msgs','group',2), empty=make('empty-msgs','dm',1), bad=make('error-msgs','group',0);
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
const later=()=>{let release;const pending=new Promise(r=>release=r);return {pending,release};};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
async function run(browser, theme, reduce){
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},colorScheme:theme,reducedMotion:reduce?'reduce':'no-preference',serviceWorkers:'block'});
  const gates=new Map([['globe',later()],... [solo,group,empty,bad].map(t=>[t.id,later()])]);
  try{
    const p=await context.newPage();
    p.on('pageerror', e=>console.error('page error:',e.message));
    p.setDefaultTimeout(35000);
    let removes=0;
    await context.route(/^https:/,async r=>{
      const location=new URL(r.request().url());
      if(location.hostname!=='api.misereperdue.com')return r.abort();
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
      const ans=o=>r.fulfill({status:200,headers,json:o});
      const url=location.pathname;
      if(url==='/api/me')return ans({ok:true,user});
      if(url==='/api/user/mika')return ans({ok:true,user:{username:'mika',numId:29,powers:[],powersOn:[],badges:[]}});
      if(url==='/api/dms')return ans({ok:true,threads:[solo,group,empty,bad]});
      if(url==='/api/dms/group-msgs/notifications'){
        assert.equal(r.request().method(),'POST');
        group.notificationsMuted=r.request().postDataJSON().muted;
        return ans({ok:true,notificationsMuted:group.notificationsMuted});
      }
      if(url==='/api/dms/group-msgs/remove-member'){
        assert.equal(r.request().method(),'POST');
        assert.equal(r.request().postDataJSON().username,'mika');
        removes++;
        group.members=[user];
        return ans({ok:true,thread:{...group,membersV:1}});
      }
      const t=[solo,group,empty,bad].find(x=>url==='/api/dms/'+x.id || url==='/api/dms/'+x.id+'/messages');
      if(t){await gates.get(t.id).pending;return ans(t===bad?{ok:false,error:'not found'}:{ok:true,thread:t,messages:t===empty?[]:[{id:t.id+'-real',user:'mika',text:t.id+' real message',ts:now}]});}
      if(url==='/api/messages'){await gates.get('globe').pending;return ans({ok:true,messages:[{id:'globe-real',user:'mika',text:'Globe real message',ts:now}]});}
      return ans({ok:true,user,ticket:'fake',threads:[],users:[],posts:[],messages:[]});
    });
    await p.addInitScript(theme=>{
      localStorage.setItem('chat_token','skeleton-test-token');
      localStorage.setItem('mp_theme',theme);sessionStorage.setItem('mp-splash-shown','1');
      class Socket{constructor(){this.readyState=1;}send(){}close(){}addEventListener(){}}
      Socket.OPEN=1;window.WebSocket=Socket;
    },theme);
    await p.goto(base+'/#journal',{waitUntil:'domcontentloaded'});
    await p.locator('[data-open="solo-msgs"]').waitFor({timeout:45000});
    console.log(engine,theme,'inbox ready');
    group.notificationsMuted=false;group.members=[user,{username:'mika',numId:29}];gates.forEach(g=>g.release());
    await p.locator('[data-open="group-msgs"]').tap();
    await p.getByText('group-msgs real message',{exact:true}).waitFor();
    await p.locator('[data-act=edit]').first().tap();
    const sw=p.locator('.dmx-pane .dmx-head [data-act="notifications"]');
    assert.equal(await p.locator('.dmx-group-edit [role="switch"]').count(),0,'group settings no longer repeats the bell');
    assert.equal(await p.getByRole('button',{name:/voice call/i}).count(),0,'no call control');
    await sw.waitFor();
    assert.equal(await sw.getAttribute('aria-pressed'),'false');
    await sw.tap();
    await p.waitForFunction(()=>document.querySelector('.dmx-pane [data-act=notifications]').getAttribute('aria-pressed')==='true');
    const rem=p.locator('.dmx-mem-remove');
    const buttonGeometry=()=>rem.evaluate(el=>{
      const rect=el.getBoundingClientRect(), bubble=getComputedStyle(el,'::before');
      return {hitWidth:rect.width,hitHeight:rect.height,shapeWidth:rect.width-parseFloat(bubble.left)-parseFloat(bubble.right),
        shapeHeight:rect.height-parseFloat(bubble.top)-parseFloat(bubble.bottom)};
    });
    assert.deepEqual(await buttonGeometry(),{hitWidth:44,hitHeight:44,shapeWidth:26,shapeHeight:26});
    const top=await p.locator('.dmx-drop-in').evaluate(el=>el.firstElementChild.getBoundingClientRect().top-el.getBoundingClientRect().top);
    assert.equal(top,5);
    if(screenshots){await p.waitForTimeout(400);await p.screenshot({path:path.join(screenshots,theme+'-group.png')});}
    await rem.tap();
    assert.equal(removes,0);
    assert.equal(await rem.getAttribute('aria-label'),'Remove @mika');
    await p.waitForFunction(()=>{const b=document.querySelector('.dmx-mem-remove');return b?.offsetWidth===64&&getComputedStyle(b,'::before').left==='3px';});
    assert.deepEqual(await buttonGeometry(),{hitWidth:64,hitHeight:44,shapeWidth:58,shapeHeight:26});
    assert.equal(await p.getByText('Remove @mika?',{exact:true}).count(),0);
    if(screenshots)await p.screenshot({path:path.join(screenshots,engine+'-'+theme+'-remove.png')});
    await rem.press('Escape');
    assert.equal(await rem.getAttribute('aria-label'),'Show remove action for @mika');
    await rem.tap();
    await p.locator('#dmx-gname').tap();
    assert.equal(await rem.getAttribute('aria-label'),'Show remove action for @mika');
    await rem.tap();
    await rem.tap();
    await rem.waitFor({state:'detached'});
    assert.equal(removes,1);
    await sw.tap();
    await p.waitForFunction(()=>document.querySelector('.dmx-pane [data-act=notifications]').getAttribute('aria-pressed')==='false');
    console.log(engine,theme,'group mute toggle, morph/remove and spacing pass');
  } finally {gates.forEach(g=>g.release());await context.close();}
}
(async()=>{
  const server=http.createServer((request,response)=>{
    const pathname=new URL(request.url,'http://localhost').pathname;
    const file=path.join(dir,pathname==='/'?'index.html':pathname);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { response.writeHead(404).end(); return; }
    response.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
  browser=await (engine==='chromium'?chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}):webkit.launch());
  await run(browser,'light',false);await run(browser,'dark',true);
  } finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
