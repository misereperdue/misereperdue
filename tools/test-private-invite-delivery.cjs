// The relay is real; the isolated DM transport simulates a lost acknowledgement.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Miniflare}=require('miniflare'),{buildSync}=require('esbuild');
const script=buildSync({stdin:{contents:"import {onRequest} from './functions/api/private/[[path]].js'; export default{fetch(request,env){return onRequest({request,env})}}",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'}).outputFiles[0].text;
const users=[{numId:1,username:'alice'},{numId:2,username:'bob'},{numId:3,username:'other'}];
const thread={id:'abc123',kind:'dm',members:users.slice(0,2)},posted=new Map(),room='1'.repeat(32);
let failFirst=true,attempts=0, worker;
const mf=new Miniflare({modules:true,script,compatibilityDate:'2025-01-01',cf:false,d1Databases:['PRIVATE_BETA'],bindings:{MP_PRIVATE_DURABLE_INVITES:'1',...(process.env.MP_INVITES_OFF?{MP_PRIVATE_DIRECT_INVITES_OFF:'1'}:{})},outboundService:async request=>{
 const user=users.find(u=>'Bearer '+u.username===request.headers.get('authorization'));
 const path=new URL(request.url).pathname;
 if(path==='/api/me')return Response.json({user});
 if(path==='/api/dms')return Response.json({threads:user?.numId<3?[thread]:[]});
 if(path!=='/api/dms/abc123/messages'||!user)return new Response(null,{status:403});
 if(request.method==='GET')return worker?worker.dispatchFetch(request.url,{method:'GET',headers:request.headers}):Response.json({messages:[...posted.values()]});
 if(user.numId!==1)return new Response(null,{status:403});
 attempts++;
 const raw=await request.text(),m=JSON.parse(raw);
 assert.deepEqual(Object.keys(m).sort(),['cid','text']);
 assert.match(m.text,/encrypt/i);
 if(worker){
   const res=await worker.dispatchFetch(request.url,{method:'POST',headers:request.headers,body:raw});
   const data=await res.json();
   assert.equal(res.status,200,JSON.stringify(data));
   posted.set(m.cid,data.message);
 }else if(!posted.has(m.cid))posted.set(m.cid,{id:'stored-invite',ts:Date.now(),user:'alice',cid:m.cid,text:m.text,threadId:thread.id});
 if(failFirst){failFirst=false;return new Response(null,{status:503});}
 return Response.json({ok:true,message:posted.get(m.cid)});
}});
const call=(path,who='alice',data)=>mf.dispatchFetch('http://localhost/api/private/'+path,{
 headers:{authorization:'Bearer '+who,...(data?{'content-type':'application/json','content-length':String(Buffer.byteLength(JSON.stringify(data)))}:{})},
 method:data?'PUT':'GET',body:data?JSON.stringify(data):undefined
});
(async()=>{
 try{
  if(process.env.MP_WORKER_ROOT){
    const root=process.env.MP_WORKER_ROOT;
    const entry=`
      import worker,{ChatRoom} from './worker.js';
      export default {fetch(req,env,ctx){
        if(new URL(req.url).pathname==='/fixture')return env.CHAT_ROOM.getByName('global').fetch(req);
        return worker.fetch(req,env,ctx);
      }};
      export class FixtureChatRoom extends ChatRoom{
        async fetch(req){
          if(new URL(req.url).pathname==='/fixture'){
            const data={'dm:abc123':{id:'abc123',kind:'dm',members:['alice','bob'],createdBy:'alice',membersV:1}};
            for(const person of ${JSON.stringify(users)}){
              data['user:'+person.username]=person;
              data['sess:'+person.username]={username:person.username,createdAt:Date.now()};
            }
            await this.state.storage.put(data);return Response.json({});
          }
          return super.fetch(req);
        }
      }`;
    const names=['worker.js','fm-emoji.js','stripe.js','experiments/e2ee-transport/group-route.mjs','experiments/e2ee-transport/thread-journal.mjs','experiments/e2ee-transport/proof.mjs'];
    worker=new Miniflare({modules:[{type:'ESModule',path:'index.mjs',contents:entry},...names.map(file=>({type:'ESModule',path:file,contents:fs.readFileSync(path.join(root,file),'utf8')}))],compatibilityDate:'2026-08-06',durableObjects:{CHAT_ROOM:{className:'FixtureChatRoom',useSQLite:true}}});
    assert.equal((await worker.dispatchFetch('https://api.misereperdue.com/fixture')).status,200);
  }
  const db=await mf.getD1Database('PRIVATE_BETA');await db.exec(fs.readFileSync('tools/private-build/schema.sql','utf8'));
  const payload={thread:thread.id,key:{kty:'EC',crv:'P-256',x:'a'.repeat(43),y:'b'.repeat(43)},packet:'a'.repeat(48)};
  if(process.env.MP_INVITES_OFF){
    for(const [act,who] of [['invite','alice'],['deliver','alice'],['accept','bob']]){
      assert.equal((await call(room+'/'+act,who,payload)).status,410);
    }
    assert.equal(posted.size,0);
    // A previously accepted conversation still has the same authenticated room and setup.
    const old='2'.repeat(32);
    await db.prepare('INSERT INTO rooms(id,pair,a,b,offer,pinA,expires,welcome,pinB) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(old,'u1:alice|u2:bob','u1:alice','u2:bob','synthetic-offer','{}',Date.now()+60000,'synthetic-welcome','{}').run();
    const data=await call('rooms','alice').then(r=>r.json());
    assert.equal(data.rooms[0].id,old);
    assert.equal(data.rooms[0].ready,1);
    assert.equal((await call(old+'/setup','bob')).status,200);
    assert.equal((await call(old+'/setup','other')).status,403);
    console.log('New direct invites and acceptance disabled; accepted encrypted room preserved');
    return;
  }
  assert.equal((await call(room+'/invite','alice',payload)).status,201);
  assert.equal((await call(room+'/deliver','bob',{thread:thread.id})).status,403);
  assert.equal((await call(room+'/deliver','other',{thread:thread.id})).status,403);
  assert.equal((await call(room+'/deliver','alice',{thread:'wrong123'})).status,403);
  assert.equal((await call(room+'/deliver','alice',{thread:thread.id})).status,503);
  assert.equal(posted.size,1);
  assert.equal((await call('rooms','alice').then(r=>r.json())).rooms[0].deliveryPending,true);
  assert.equal((await call(room+'/deliver','alice',{thread:thread.id})).status,200);
  assert.equal((await call(room+'/deliver','alice',{thread:thread.id})).status,200);
  assert.equal(posted.size,1);assert(attempts<=2);
  for(const who of ['alice','bob']){
   const state=(await call('rooms',who).then(r=>r.json())).rooms[0];
   assert.equal(state.inviteMessageId,[...posted.values()][0].id);
   assert.equal(state.invitedAt,[...posted.values()][0].ts);
   assert.equal(state.deliveryPending,false);
  }
  assert.deepEqual((await call('rooms','other').then(r=>r.json())).rooms,[]);
  if(worker){
    const {messages}=await worker.dispatchFetch('https://api.misereperdue.com/api/dms/abc123/messages',{headers:{authorization:'Bearer bob'}}).then(r=>r.json());
    assert.equal(messages.length,1);
    assert.equal(messages[0].id,[...posted.values()][0].id);
    assert.equal(messages[0].threadId,thread.id);
    console.log('Verified with actual ChatRoom Worker: one durable recipient history row');
  }
  console.log('Private invite: normal DM stored, lost acknowledgement deduplicated, sender/thread authenticated, canonical timestamp shared');
 }finally{await mf.dispose();if(worker)await worker.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1});
