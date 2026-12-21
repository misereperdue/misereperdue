// Synthetic users only. Verifies common accessory centres and optical text alignment.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const {chromium,webkit,devices}=require('playwright');
const css=fs.readFileSync('css/site.css'),js=fs.readFileSync('js/dms.js');
const bg='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="32" height="32"%3E%3Ccircle cx="16" cy="16" r="16" fill="black"/%3E%3C/svg%3E';
const html=`<!doctype html><html data-theme="light"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body style="padding-top:0"><div id="journal" class="on"><div id="chat"><div class="chat-msgs"></div><div class="chat-inputrow"><textarea></textarea></div></div></div>
<script>
const me={username:'tester'}, name=new URLSearchParams(location.search).get('peer')||'x', who={username:name,numId:name==='x'?2:421928,avatar:${JSON.stringify(bg)}};
const thread={id:'test-dm',kind:'dm',members:[me,who]};
window.MPChat={
 getMe:()=>me, badgeFor:u=>u?.activeBadge?'<span class="chat-badge chat-badge-member"><svg viewBox="0 0 24 24"><path d="M6 4h12l4 5-10 12L2 9Z" fill="#ebb24e"/></svg></span>':'',
 api:(url)=>url==='/api/dms'?Promise.resolve({ok:true,threads:[thread]}):url.startsWith('/api/user/')?new Promise(r=>window.lateBadge=()=>r({ok:true,user:{...who,activeBadge:'vip'}})):url.includes('/messages')?new Promise(()=>{}):Promise.resolve({ok:true}),
};
</script><script src="/default-avatar.js"></script><script src="/dms.js"></script></body></html>`;
(async()=>{const server=http.createServer((req,res)=>{
  if(req.url==='/default-avatar.js'){res.writeHead(200,{'content-type':'text/javascript'});res.end(fs.readFileSync('js/default-avatar.js'));return;}
  if(/avatarimg|default-avatar/.test(req.url)){res.writeHead(200,{'content-type':'image/svg+xml'});res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#152338"/><circle cx="16" cy="13" r="5" fill="#bbd6ea"/><path d="M6 28a10 10 0 0 1 20 0" fill="#bbd6ea"/></svg>');return;}
  let resource=req.url==='/style.css'?['text/css',css]:req.url==='/dms.js'?['text/javascript',js]:['text/html',html];
  res.writeHead(200,{'content-type':resource[0]});res.end(resource[1]);
});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const engine=process.env.MP_ENGINE==='webkit'?webkit:chromium;
let b;try {
  b=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:undefined);
  for(const [width,theme,peer] of [[390,'light','x'],[320,'dark','several-descenders-verylong']]){
    const c=await b.newContext({...devices['iPhone 13'],viewport:{width,height:844},reducedMotion:'reduce'});
    const p=await c.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/?peer='+peer);
    await p.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);
    const row=p.locator('[data-open="test-dm"]');
    await row.waitFor();await row.tap();
    await p.locator('.dmx-solo-number').waitFor();
    await p.waitForFunction(()=>window.lateBadge);await p.evaluate(()=>window.lateBadge());await p.locator('.dmx-solo-badge svg').waitFor();
    const v=await p.evaluate(()=>{
      const meta=document.querySelector('.dmx-solo-meta');
      const rect=e=>e.getBoundingClientRect(), y=e=>rect(e).top+rect(e).height/2;
      const mid=y(meta);
      const canvas=document.createElement('canvas').getContext('2d');
      function ink(e){
        const t=getComputedStyle(e);canvas.font=[t.fontStyle,t.fontWeight,t.fontSize,t.fontFamily].join(' ');
        const m=canvas.measureText(e.textContent);
        return y(e)+(m.fontBoundingBoxAscent-m.fontBoundingBoxDescent-m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)/2;
      }
      const name=meta.querySelector('.dmx-solo-name'), number=meta.querySelector('.dmx-solo-number'),badge=meta.querySelector('.dmx-solo-badge'),
        id=meta.querySelector('.dmx-solo-id'),status=meta.querySelector('.dmx-solo-status'),dot=status.querySelector('i');
      return {delta:[ink(name),y(badge),y(id),ink(number),y(status),y(dot)].map(v=>v-mid),
        inside:rect(status).right<=rect(meta).right+1,visibleName:rect(name).width>5, nameWidth:rect(name).width, label:name.textContent};
    });
    if(process.env.MP_CHAT_SHOTS)await p.screenshot({path:process.env.MP_CHAT_SHOTS+'/'+theme+'.png'});
    assert.ok(v.delta.every(n=>Math.abs(n)<0.8),JSON.stringify({width,theme,v}));
    assert.ok(v.inside&&v.visibleName,JSON.stringify(v));
    console.log(width,theme,'badge, ID, status and rendered username aligned',v.delta);
    await c.close();
  }
}finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
