const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
function read(path){return fs.readFileSync(path,'utf8');}
test('ordinary DM send returns before touching plaintext transport in locked mode',()=>{
  const src=read('src/js/chat.js');
  assert.match(src,/if\(dmT&&window\.MPDM\?\.isEncryptionMode\?\.\(dmT\)\)return;/);
  assert.ok(src.indexOf('isEncryptionMode')<src.indexOf('var endpoint=dmT?'));
});
test('encrypted mode is selected in the inbox and remains scoped to private conversations',()=>{
  const src=read('src/js/dms.js');
  assert.match(src,/\.dataset\.privateChatPreview/);
  assert.match(src,/t\.kind==="dm"[^\n]*t\.members\?\.length===2/);
  assert.match(src,/<h2>Chats<\/h2>'\+privateInboxControl\(\)/);
  assert.match(src,/S\.mode==="dms"&&S\.cur===id&&privateSelected\(\)/);
  assert.doesNotMatch(src,/heading[^\n]*privateInboxControl/);
});
test('private composer uses the MLS queue and only labels decoded history',()=>{
  const src=read('vendor/private-v1/chat-embed.mjs');
  assert.match(src,/box\.queue\(bytes\(message\)\)/);
  assert.match(src,/row\.body/);
  assert.match(src,/marker\.textContent='Encrypted'/);
  assert.doesNotMatch(src,/\/api\/send|\/api\/dms\/\S*\/messages|WebSocket/);
  assert.match(src,/box\.confirm\(expected\)/);
});
test('the frame and scoped WASM policy require opt-in in either environment',async()=>{
  const {onRequest}=await import('../functions/_middleware.js');
  const configured={MP_PRIVATE_CHAT_PREVIEW:'1',PRIVATE_BETA:{}};
  const next=()=>new Response('frame',{headers:{'Content-Type':'text/html','X-Frame-Options':'DENY'}});
  async function frame(host,env,dest='iframe'){return onRequest({request:new Request('https://'+host+'/chat-private-frame',{headers:{'sec-fetch-dest':dest}}),env,next});}
  assert.equal((await frame('misereperdue.com',configured)).status,404);
  assert.equal((await frame('scope.misereperdue.pages.dev',{})).status,404);
  assert.equal((await frame('scope.misereperdue.pages.dev',configured,'document')).status,404);
  assert.equal((await frame('misereperdue.com',{...configured,MP_PRIVATE_CHAT_BETA:'1'})).status,200);
  assert.equal((await frame('misereperdue.com',{...configured,MP_PRIVATE_CHAT_BETA:'1'},'document')).status,404);
  const ok=await frame('scope.misereperdue.pages.dev',configured);
  assert.equal(ok.status,200);
  assert.equal(ok.headers.get('X-Frame-Options'),'SAMEORIGIN');
  assert.match(ok.headers.get('Content-Security-Policy'),/wasm-unsafe-eval.*frame-ancestors 'self'/);
  assert.doesNotMatch(read('_headers'),/wasm-unsafe-eval/);
});

test('group relay forwards the signed URL only when that environment opted in', async()=>{
  const {onRequest}=await import('../functions/api/private-group/[[path]].js');
  const events=[];
  const env={MP_PRIVATE_CHAT_PREVIEW:'1',MP_PRIVATE_GROUP_PREVIEW:'1',PRIVATE_GROUP_PREVIEW_WORKER:{fetch(req){
    events.push(req);
    return new Response(null,{status:204});
  }}};
  const path='/api/private-group/group-01/state';
  assert.equal((await onRequest({request:new Request('https://misereperdue.com'+path),env})).status,404);
  const request=new Request('https://sample.pages.dev'+path);
  assert.equal((await onRequest({request,env:{...env,MP_PRIVATE_GROUP_PREVIEW:'0'}})).status,404);
  assert.equal((await onRequest({request:new Request(request,{headers:{origin:'https://other.test'}}),env})).status,403);
  assert.equal(events.length,0);
  assert.equal((await onRequest({request,env})).status,204);
  const live=new Request('https://misereperdue.com'+path);
  assert.equal((await onRequest({request:live,env:{MP_PRIVATE_CHAT_BETA:'1',MP_PRIVATE_GROUP_BETA:'1',PRIVATE_GROUP_WORKER:env.PRIVATE_GROUP_PREVIEW_WORKER}})).status,204);
  assert.deepEqual(events,[request,live]);
});
