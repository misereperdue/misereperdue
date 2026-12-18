const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const moduleBox={exports:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../js/chat-commands.js'),'utf8'),{module:moduleBox,crypto,Date},{filename:'chat-commands.js'});
const make=moduleBox.exports.make;
const support={ok:true,disappearingV1:{dm:true,group:true,globe:true,grim:true}};
const ts=Date.now(), row={id:'fixture-row',ts,expiresAt:ts+86400000,reply:'sure'};
const laneRoute={dm:'/api/dms/solo-1/disappearing',group:'/api/dms/group-1/disappearing',globe:'/api/chat/disappearing',grim:'/api/grim/dm/disappearing'};
test('parse commands precisely and escape literal prefix',()=>{
 const c=make();
 assert.deepEqual({...c.parse(' > hey ')},{action:'disappearing',text:'hey'});
 assert.deepEqual({...c.parse('  + song ')},{action:'music',text:'song'});
 assert.deepEqual({...c.parse('\\> hey')},{action:'message',text:'> hey'});
 assert.deepEqual({...c.parse('+1')},{action:'message',text:'+1'});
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
