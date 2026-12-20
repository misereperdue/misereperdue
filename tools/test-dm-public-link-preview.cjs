// Use the real site and frontend with synthetic chats and an isolated lookup.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://misereperdue.com';
const me={username:'fixture',numId:1,member:true,hasPassword:true,hasRecovery:true},other={username:'friend',numId:2};
const threads=[{id:'solo',kind:'dm',members:[me,other]},{id:'group',kind:'group',title:'Studio',members:[me,other,{username:'third',numId:3}]}];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
const x='https://x.com/artist/status/1849353333222222222',spotify='https://open.spotify.com/track/2takcwOaAZWiXQijPHIx7B';
const xPhoto=x+'/photo/1?s=20', xAnon='https://x.com/i/web/status/1849353333222222222';
const yt='https://www.youtube.com/watch?v=dQw4w9WgXcQ',ytShort='https://youtu.be/dQw4w9WgXcQ?si=fixture',apple='https://music.apple.com/ca/song/1716096823';
const cases={
 solo:['https://not-public.invalid/invite/secret',xPhoto,spotify+'?si=tracking',x+'?token=do-not-send',x+'?s=21'],
 group:[spotify+'?si=another',x+'?s=22',xAnon,ytShort,apple]
};
const epoch=Date.now()-30000;
const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
async function run(browser,theme){
 const c=await browser.newContext({...devices['iPhone 13'],colorScheme:theme,reducedMotion:'reduce',serviceWorkers:'block'});
 try{
 const looked=[],external=[],errors=[];
 await c.addInitScript(theme=>{
   localStorage.setItem('chat_token','fake');
   localStorage.setItem('mp_theme',theme);
   sessionStorage.setItem('mp-splash-shown','1');
   class FixtureSocket{constructor(){this.readyState=3}close(){}addEventListener(){}}
   FixtureSocket.OPEN=1;window.WebSocket=FixtureSocket;
 },theme);
 await c.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin){
     const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
     if(fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream'});
     return route.fulfill({status:404,body:''});
   }
   if(u.hostname!=='api.misereperdue.com'){external.push(u.hostname);return route.abort();}
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const send=json=>route.fulfill({status:200,headers,json});
   if(u.pathname==='/api/me')return send({ok:true,user:me});
   if(u.pathname==='/api/dms')return send({ok:true,threads});
   if(u.pathname==='/api/unfurl'){
     const target=u.searchParams.get('url');looked.push(target);
     assert.equal(route.request().headers().authorization,'Bearer fake');
     if(target===x||target===xAnon)return send({ok:true,embed:{url:x,provider:'X',kind:'social',title:'X',author:'@artist',desc:'Actual post text'}});
     if(target===spotify)return send({ok:true,embed:{url:spotify,provider:'Spotify',kind:'music',title:'A song',desc:'The artist',thumb:'https://tracking.invalid/pixel.jpg'}});
     if(target===yt)return send({ok:true,embed:{url:yt,provider:'YouTube',title:'Video title',desc:'Creator',thumb:'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'}});
     if(target===apple)return send({ok:true,embed:{url:apple,provider:'Apple Music',kind:'music',title:'Apple song',desc:'Apple artist'}});
     return send({ok:true,embed:null});
   }
   const match=u.pathname.match(/^\/api\/dms\/(solo|group)\/messages$/);
   if(match){
     const id=match[1],thread=threads.find(t=>t.id===id);
     return send({ok:true,thread,messages:cases[id].map((text,i)=>({id:id+'-'+i,threadId:id,user:i%2?me.username:other.username,text,ts:epoch+i}))});
   }
   return send({ok:true,user:me,messages:[],posts:[],users:[],ticket:'fixture',caps:{dm:1,chatReply:1}});
 });
 const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/#chat');
 await p.locator('[data-open="solo"]').tap();
 const row=(id)=>p.locator('[data-id="'+id+'"]');
 await row('solo-1').getByText('Actual post text',{exact:true}).waitFor({timeout:7000});
 await row('solo-2').getByText('A song',{exact:true}).waitFor();
 await row('solo-2').getByText('The artist',{exact:true}).waitFor();
 await row('solo-4').getByText('Actual post text',{exact:true}).waitFor();
 assert.equal(await row('solo-1').locator('a.chat-embed').getAttribute('href'),xPhoto,'original tap URL is not replaced by the sanitized lookup URL');
 assert.deepEqual([...looked].sort(),[x,spotify].sort(),'public URLs only, once each; private and tokenized URLs never resolved');
 assert.equal(await row('solo-2').locator('.chat-embed-thumb').count(),0,'block external thumbnail on this DM');
 await p.locator('.dmx-head [data-act="back"]').tap();
 await p.locator('[data-open="group"]').tap();
 await row('group-0').getByText('The artist',{exact:true}).waitFor();
 await row('group-1').getByText('Actual post text',{exact:true}).waitFor();
 await row('group-2').getByText('Actual post text',{exact:true}).waitFor();
 await row('group-3').getByText('Video title',{exact:true}).waitFor({timeout:6500});
 await row('group-4').getByText('Apple song',{exact:true}).waitFor({timeout:6500});
 assert.equal(await row('group-3').locator('a.chat-embed').getAttribute('href'),ytShort);
 assert.equal(await row('group-3').locator('.chat-embed-thumb').count(),0,'no connection to external YouTube CDN in DMs');
 assert.deepEqual([...looked].sort(),[x,spotify,xAnon,yt,apple].sort(),'known public share formats resolve once without tracking data');
 assert.ok(!external.includes('tracking.invalid'));assert.deepEqual(errors,[]);
 console.log(theme+': DM and group previews, safe URL normalization, fallback and deduplication');
 }finally{await c.close();}
}
(async()=>{
 const b=await (process.env.MP_ENGINE==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}));
 try{await run(b,'light');await run(b,'dark');}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
