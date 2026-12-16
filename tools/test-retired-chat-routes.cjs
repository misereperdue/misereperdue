const assert=require('node:assert/strict'), fs=require('node:fs');
(async()=>{
 const {onRequest}=await import('../functions/_middleware.js');
 for(const path of ['/private','/chat-private-frame','/chat-private-frame.html','/api/private/rooms','/api/private-group/abc123/state','/vendor/private-v1/chat-embed.mjs']){
  const r=await onRequest({request:new Request('https://misereperdue.com'+path,{headers:{'sec-fetch-dest':'iframe'}}),env:{MP_PRIVATE_CHAT_BETA:'1',PRIVATE_BETA:{}},next:()=>Response.json({bad:true})});
  assert.equal(r.status,410,path);
  assert.equal(r.headers.get('Cache-Control'),'no-store',path);
 }
 for(const asset of ['src/js/dms.js','src/js/chat.js','src/css/site.css','js/dms.js','js/chat.js','css/site.css']){
  assert(!/isEncryptionMode|dmx-secure-row|privateInviteOperation|mixedVerificationLayout|chat-private-frame/.test(fs.readFileSync(asset,'utf8')),asset);
 }
 assert(!fs.existsSync('vendor/private-v1'));
 const exclusions=JSON.parse(fs.readFileSync('_routes.json','utf8')).exclude;
 assert(!exclusions.includes('/vendor/*'),'retired asset URLs must reach the route that refuses them');
 assert(exclusions.includes('/vendor/three-0.160.0/*')&&exclusions.includes('/vendor/tiptap-2.11.5/*'),'live modules continue to bypass middleware');
 console.log('Retired chat mode routes closed, assets and controls removed');
})().catch(e=>{console.error(e);process.exitCode=1});
