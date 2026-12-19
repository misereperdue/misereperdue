// Local workerd only. Synthetic clients, never run a load test against staging or production.
const WebSocket=require('ws'),assert=require('node:assert/strict');
const clients=[],times=[];
function enter(){
 return new Promise((resolve,reject)=>{
  const start=performance.now(),s=new WebSocket('ws://localhost:8791/room',{origin:'https://codex-underground-alpha.misereperdue.pages.dev'});
  clients.push(s);s.on('error',reject);s.on('unexpected-response',(_,r)=>{r.resume();resolve(r.statusCode)});
  s.on('open',()=>s.send(JSON.stringify({op:'join',guest:true})));
  s.on('message',raw=>{
   const msg=JSON.parse(raw);
   if(msg.op==='welcome'){times.push(performance.now()-start);resolve(101)}
   if(msg.people)s.size=msg.people.length;
  });
 });
}
(async()=>{
 for(let i=0;i<24;i++)assert.equal(await enter(),101);
 assert.equal(await enter(),503);
 for(let seq=1;seq<24;seq++){
   for(const s of clients.slice(0,24))s.send(JSON.stringify({op:'move',x:.4,y:.4,seq}));
   await new Promise(r=>setTimeout(r,85));
 }
 assert.ok(clients.slice(0,24).every(s=>s.size===24));
 times.sort((a,b)=>a-b);
 console.log('24 moving clients, 25th refused. Local welcome median/p95 ms:',Math.round(times[12]),Math.round(times[22]));
 clients.forEach(s=>s.terminate());process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
