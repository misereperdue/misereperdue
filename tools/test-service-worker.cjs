// Exercise the production service worker with isolated browser storage.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require.resolve('../sw.js'),'utf8');
function browser(){
  const handlers={}, writes=[], deleted=[], shown=[], opened=[], clients=[];
  const origin='https://misereperdue.com';
  const cache={put:async req=>writes.push(req.url),keys:async()=>[],match:async()=>undefined};
  const worker={
    URL, navigator:{onLine:true},
    self:{location:new URL('/sw.js',origin),addEventListener:(type,fn)=>handlers[type]=fn,
      registration:{showNotification:async (title,opt)=>shown.push(opt)},clients:{claim:async()=>{}}},
    clients:{matchAll:async()=>clients,openWindow:async url=>opened.push(url)},
    caches:{keys:async()=>['mp-shell-v1','mp-emoji-v1','unrelated'],delete:async k=>deleted.push(k),
      match:async()=>undefined,open:async()=>cache},
    fetch:async()=>new Response('ok')
  };
  vm.runInNewContext(source,worker);
  async function fire(type,fields={}){
    const tasks=[];
    handlers[type]({...fields,waitUntil:p=>tasks.push(p),respondWith:p=>tasks.push(p)});
    for(const p of tasks)await p;
    return tasks.length;
  }
  const get=(path,opts={})=>fire('fetch',{request:new Request(origin+path,opts)});
  const click=url=>fire('notificationclick',{notification:{close(){},data:{url}}});
  return {worker,fire,get,click,writes,deleted,shown,opened,clients};
}
test('activation leaves other storage alone',async()=>{
  const b=browser();await b.fire('activate');
  assert.deepEqual(b.deleted.sort(),['mp-emoji-v1','mp-shell-v1']);
});
test('queries and authenticated, range and no-store reads bypass storage',async()=>{
  const b=browser();
  for(const [path,opts] of [['/np-search?q=song'],['/api/me'],['/img/a',{headers:{Authorization:'test'}}],
    ['/video/x',{headers:{Range:'bytes=0-5'}}],['/img/a',{cache:'no-store'}]])
    assert.equal(await b.get(path,opts),0,path);
});
test('response privacy directives are honored and ordinary assets still cache',async()=>{
  const b=browser();
  for(const policy of ['private, max-age=86400','no-store','public, max-age=120']){
    b.worker.fetch=async()=>new Response('ok',{headers:{'Cache-Control':policy}});
    await b.get('/img/a');
  }
  assert.equal(b.writes.length,1);
});
test('notification routes preserve deep links and reject invalid destinations',async()=>{
  const b=browser();await b.click('/?dm=room-123#journal');await b.click('https://misereperdue.com/#globe/43');
  await b.click('https://example.org/');await b.click('/\n/other.invalid');
  assert.deepEqual(b.opened,['/?dm=room-123#journal','/#globe/43','/','/']);
});
test('a closed window cannot swallow a notification tap',async()=>{
  const b=browser();b.clients.push({navigate:async()=>null,focus:async()=>{}});
  await b.click('/#journal');assert.deepEqual(b.opened,['/#journal']);
});
test('delivery history remains bounded without forgetting the latest ID',async()=>{
  const b=browser();
  for(let i=0;i<202;i++)await b.worker.mpShowFromLatest({id:String(Math.min(i,200)),body:'ok'});
  assert.equal(b.shown.length,201);
});
test('failed or empty alerts can be redelivered',async()=>{
  const b=browser(), deliver=b.worker.self.registration.showNotification;
  await b.worker.mpShowFromLatest({id:'a',body:''});
  b.worker.self.registration.showNotification=async()=>{throw Error('unavailable')};
  await assert.rejects(b.worker.mpShowFromLatest({id:'b',body:'retry'}));
  b.worker.self.registration.showNotification=deliver;
  for(const id of ['a','b'])await b.worker.mpShowFromLatest({id,body:'retry'});
  assert.equal(b.shown.length,2);
});
test('structured DM pushes get an exact lane and usable route, including without a hash',async()=>{
  const b=browser();
  await b.fire('push',{data:{json:()=>({type:'dm',dmThreadId:'lane-111',body:'first',ts:123})}});
  await b.fire('push',{data:{json:()=>({notification:{navigate:'https://misereperdue.com/?dm=lane-222',body:'second'}})}});
  assert.equal(b.shown[0].data.dmThreadId,'lane-111');
  assert.equal(b.shown[0].data.ts,123);
  assert.equal(b.shown[0].data.url,'/?dm=lane-111#journal');
  assert.equal(b.shown[1].data.url,'/?dm=lane-222#journal');
  await b.click(b.shown[1].data.url);
  assert.deepEqual(b.opened,['/?dm=lane-222#journal']);
});
test('mutable WebKit push preserves proposed DM route and dismissal data rather than fetching a generic alert',async()=>{
  const b=browser();b.worker.fetch=async()=>{throw Error('must not fetch latest');};
  const url='/?dm=thread-888#journal', data={url,dmThreadId:'thread-888',ts:42};
  await b.fire('push',{notification:{title:'Alice',body:'New message',tag:'mp-888',data}});
  assert.equal(b.shown.length,1);
  assert.equal(b.shown[0].data.dmThreadId,'thread-888');
  assert.equal(b.shown[0].data.ts,42);
  assert.equal(b.shown[0].navigate,'https://misereperdue.com'+url);
  assert.equal(b.shown[0].tag,'mp-888');
});
test('installed shell caches the same Chats scripts as the live HTML',()=>{
  const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
  const {worker}=browser();
  for(const script of ['dotted-chats','dms']){
    const match=html.match(new RegExp('src="(js/'+script+'\\.js\\?v=\\d+)"'));
    assert.ok(match,'missing Chats script in HTML: '+script);
    assert.deepEqual(Array.from(worker.SHELL).filter(path=>path.startsWith('/js/'+script+'.js?')),['/'+match[1]]);
  }
  assert.equal(Number(html.match(/"sw\.js"\s*:\s*"\/?sw\.js\?v=(\d+)"/)[1]),worker.SW_VERSION);
});
