const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const moduleBox={exports:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../js/chat-commands.js'),'utf8'),{module:moduleBox,crypto,Date,AbortSignal},{filename:'chat-commands.js'});
const make=moduleBox.exports.make;
const support={ok:true,disappearingV1:{dm:true,group:true,globe:true,grim:true}};
const ts=Date.now(), row={id:'fixture-row',ts,expiresAt:ts+86400000,reply:'sure'};
const laneRoute={dm:'/api/dms/solo-1/disappearing',group:'/api/dms/group-1/disappearing',globe:'/api/chat/disappearing',grim:'/api/grim/dm/disappearing'};
test('parse commands precisely and escape literal prefix',()=>{
 const c=make();
 assert.deepEqual({...c.parse(' > hey ')},{action:'disappearing',text:'hey'});
 assert.deepEqual({...c.parse('  + song ')},{action:'music',text:'song'});
 assert.deepEqual({...c.parse('\\> hey')},{action:'message',text:'> hey'});
 assert.deepEqual({...c.parse('+name artist')},{action:'music',text:'name artist'});
 assert.deepEqual({...c.parse('/who’s lil durk?')},{action:'askGrim',text:'who’s lil durk?'});
 assert.deepEqual({...c.parse('/ who’s lil durk?')},{action:'askGrim',text:'who’s lil durk?'});
 assert.deepEqual({...c.parse('/search artist',{ask:false})},{action:'message',text:'/search artist'});
 assert.deepEqual({...c.parse('\\/literal')},{action:'message',text:'/literal'});
 assert.deepEqual({...c.parse('>hello')},{action:'disappearing',text:'hello'});
 const grim={ask:false,disappearing:false};
 assert.deepEqual({...c.parse('>hello',grim)},{action:'message',text:'>hello'});
 assert.deepEqual({...c.parse('/hello',grim)},{action:'message',text:'/hello'});
 assert.deepEqual({...c.parse('+song',grim)},{action:'music',text:'song'});
});
test('use the exact authenticated lane and preserve retry identity',async()=>{
 for(const [lane,endpoint] of Object.entries(laneRoute)){
  const calls=[], c=make(), token='fixture', api=async (path,o)=>{
   calls.push({path,o});
   if(!o?.method)return support;
   if(calls.filter(c=>c.o?.method).length===1)throw Error('lost response');
   return lane==='grim'?{ok:true,...row}:{ok:true,message:row};
  };
  const opts={lane,id:(lane==='dm'?'solo':lane)+'-1',text:'hey',canSend:()=>true,token,api};
  await assert.rejects(c.send(opts));
  assert.equal((await c.send(opts)).id,row.id);
  assert.deepEqual(calls.map(x=>x.path),['/api/chat/disappearing',endpoint,endpoint]);
  assert.equal(calls[1].o.token,token);
  assert.deepEqual({...calls[1].o.body},{...calls[2].o.body});
  assert.match(calls[1].o.body.clientId,/^[a-z0-9-]{36}$/);
 }
});
test('unsupported server, obsolete lane and malformed receipt fail closed',async()=>{
 const c=make(), calls=[];
 let cap={ok:true}, current=true, receipt={ok:true,message:{id:'fake',ts}};
 const opts={lane:'dm',id:'solo-1',text:'hey',canSend:()=>current,token:'fixture',api:async(p,o)=>{calls.push(p);return o?.method?receipt:cap;}};
 await assert.rejects(c.send(opts),/unavailable/);
 assert.deepEqual(calls,['/api/chat/disappearing']);
 cap=support;opts.token='fixture2';current=false;
 await assert.rejects(c.send(opts),/draft/);
 assert.equal(calls.length,2);
 current=true;await assert.rejects(c.send(opts),/unconfirmed/);
 assert.equal(calls.at(-1),'/api/dms/solo-1/disappearing');
});
test('malformed and expired timed rows are never visible',()=>{
 const c=make();
 assert.equal(c.live({text:'untimed'},ts),true);
 assert.equal(c.live(row,row.expiresAt-1),true);
 assert.equal(c.live(row,row.expiresAt),false);
 assert.equal(c.live({...row,expiresAt:'tomorrow'},ts),false);
 assert.equal(c.live({...row,expiresAt:0},ts),false);
});

test('Grim uses only exact companion route and runs explicit retry on the same UUID',async()=>{
 const c=make(), calls=[], received={ok:true,question:{id:'q'},reply:{id:'a'}};
 const base={text:'Where is that?',token:'test',clientId:crypto.randomUUID(),canSend:()=>true,api:async(path,opts)=>{
  calls.push({path,opts});
  return opts.method?received:{ok:true,askGrimV1:{dm:true,group:true,globe:true}};
 }};
 assert.equal(await c.askGrim({...base,lane:'globe'}),received);
 assert.equal(await c.askGrim({...base,lane:'group',id:'fixture-group',retry:true}),received);
 await assert.rejects(c.askGrim({...base,lane:'grim'}),/unavailable/);
 await assert.rejects(c.askGrim({...base,lane:'dm',id:'fixture-dm',canSend:()=>false}),/changed/);
 assert.deepEqual(calls.map(x=>x.path),['/api/chat/ask-grim','/api/chat/ask-grim','/api/dms/fixture-group/ask-grim']);
 assert.deepEqual({...calls[2].opts.body},{text:base.text,clientId:base.clientId,retry:true});
});
