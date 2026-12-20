// Local only. Synthetic API, no credentials or external accounts.
const {Miniflare,Response}=require('miniflare'),assert=require('node:assert/strict');
function outboundService(req){
 assert.equal(req.url,'https://api.misereperdue.com/api/me');
 const name=req.headers.get('authorization').slice(7);
 const id=new Map([['guestA',0],['guestB',2]]).get(name);
 return new Response(JSON.stringify({user:id==null?null:{numId:id,username:name}}),{status:id==null?401:200});
}
const mf=new Miniflare({modules:true,scriptPath:__dirname+'/room.mjs',modulesRoot:process.cwd(),durableObjects:{CLUB:{className:'Club',useSQLite:true}},outboundService,compatibilityDate:'2025-07-15'});
async function join(token){
 const r=await mf.dispatchFetch('https://localhost/room',{headers:{Upgrade:'websocket',Origin:'https://codex-underground-alpha.misereperdue.pages.dev'}});
 const s=r.webSocket;s.accept();const log=[];
 const closed=new Promise(resolve=>s.addEventListener('close',e=>resolve(e.code)));
 s.addEventListener('message',e=>log.push(JSON.parse(e.data)));
 s.send(JSON.stringify({op:'join',token,guest:true}));
 return {s,log,closed,async wait(fn){for(let i=0;i<60;i++){const d=log.find(fn);if(d)return d;await new Promise(r=>setTimeout(r,50))}throw Error('Missing packet')}};
}
(async()=>{
 try{
  const a=await join('guestA'),b=await join('guestB');
  const welcome=await a.wait(m=>m.op==='welcome');assert.equal(welcome.guest,false);
  const both=await b.wait(m=>m.people?.length===2);
  assert.deepEqual(both.people.map(p=>p.name).sort(),['@guestA','@guestB']);
  assert.ok(both.people.every(p=>!('key' in p)&&!('token' in p)));
  a.s.send(JSON.stringify({op:'wear',seq:1,slot:3}));
  await b.wait(m=>m.people?.some(p=>p.name==='@guestA'&&p.wear===7));
  a.s.close(1000);const re=await join('guestA');
  await re.wait(m=>m.people?.some(p=>p.name==='@guestA'&&p.wear===7));
  re.s.close(1000);b.s.close(1000);
  const bad=await join('invalid');assert.equal(await bad.closed,4001);
  console.log('Two mock Misery identities including ID 0, invalid auth rejection, no internal keys, persisted clothing passed');
 }finally{await mf.dispose()}
})().catch(e=>{console.error(e);process.exit(1)});
