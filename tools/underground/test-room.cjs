const WebSocket=require('ws'),assert=require('node:assert/strict');
const url=process.env.UG_URL||'ws://localhost:8791/room';
const origin='https://codex-underground-alpha.misereperdue.pages.dev';
async function join(login){
 const ws=new WebSocket(url,{origin}),log=[];
 const done=new Promise(resolve=>ws.once("close",resolve));
 ws.on('message',d=>log.push(JSON.parse(d)));
 await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej)});
 ws.send(JSON.stringify(login));let seq=0;
 return {log,ws,done,send:m=>ws.send(JSON.stringify({...m,seq:++seq})),wait:async test=>{
  for(let j=0;j<90;j++){const item=log.find(test);if(item)return item;await new Promise(r=>setTimeout(r,70))}
  throw Error('packet missing '+log.map(m=>m.op).slice(-3));
 }};
}
(async()=>{
 const a=await join({op:'join',guest:true}),b=await join({op:'join',guest:true});
 const {id,resume}=await a.wait(m=>m.op==='welcome');
 await b.wait(m=>m.people?.some(p=>p.id===id));
 const first=(await b.wait(m=>m.people?.some(p=>p.id===id))).people.find(p=>p.id===id);
 assert.ok(!('resume' in first));
 a.send({op:'move',x:.8,y:0,cash:9999});
 await b.wait(m=>m.people?.some(p=>p.id===id&&p.x>first.x+.12&&p.x<first.x+1&&!('cash' in p)));
 a.send({op:'dance'});a.send({op:'say',i:2});a.send({op:'wear',slot:1});
 await b.wait(m=>m.op==='say'&&m.id===id&&m.i===2);
 await b.wait(m=>m.people?.some(p=>p.id===id&&p.wear===13&&p.dance));
 a.ws.close();await b.wait(m=>m.people?.length===1&&!m.people.some(p=>p.id===id));const again=await join({op:'join',guest:true,resume});
 const hello=await again.wait(m=>m.op==='welcome');
 assert.equal(hello.resume,resume);
 await again.wait(m=>m.people?.some(p=>p.id===hello.id&&p.wear===13));
 again.ws.close();b.ws.close();
 const bad=await join({op:'join',token:'',guest:true});assert.equal(await bad.done,4001);
 process.exitCode=0;console.log('Two clients, movement, quick chat, dance, wardrobe, exit and empty credential rejection passed');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
