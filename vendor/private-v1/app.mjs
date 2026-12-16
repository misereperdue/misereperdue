import init,{FixtureDevice} from './mp_openmls_fixture.js';
import {session} from './client.mjs';
const $=id=>document.getElementById(id);
const bytes=s=>new TextEncoder().encode(s);
const identity=d=>bytes('mp-device-v1:'+d);
const encoded=b=>btoa(String.fromCharCode(...b));
const decoded=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const token=localStorage.getItem('chat_token');
const api='/api/private/';
let who,device,room,box,busy=false,lastCursor=-1;
const show=msg=>$('status').textContent=msg;
function authenticated(){
  if(!token||token!==localStorage.getItem('chat_token'))throw Error('account');
}
async function request(req){
  authenticated();
  if(new URL(req.url).origin!==location.origin)throw Error('origin');
  req.headers.set('authorization','Bearer '+token);
  return fetch(req);
}
async function call(path,data){
  const response=await request(new Request(api+path,{method:data?'PUT':'GET',body:data?JSON.stringify(data):undefined,
    headers:{'content-type':'application/json'},cache:'no-store',redirect:'error',credentials:'omit'}));
  if(!response.ok)throw Error(response.status===401?'account':response.status===409?'conflict':'unavailable');
  return response.json();
}
async function run(fn){
  if(busy)return;
  busy=true;
  try{authenticated();await fn();}
  catch(e){
    if(e.message==='account'){ $('room').hidden=true;show('Sign in through Chat, then reopen this page.');}
    else if(e.message==='conflict')show('A room already exists. Reload to see it.');
    else if(e.message==='device')show('Open this conversation on the browser that joined it. Lost keys cannot be restored.');
    else show('Could not complete the encrypted action. Check your connection and retry. No fallback to ordinary DMs.');
  }finally{busy=false;}
}
async function home(){
  room=box=null;
  $('room').hidden=true;$('home').hidden=false;
  $('messages').replaceChildren();$('code').textContent='';$('send').reset();
  const result=await call('rooms');
  who=result.who;device=who.split(':')[0];
  $('rooms').replaceChildren();
  const peers=new Set();
  for(const r of result.rooms){
    const peer=r.a===who?r.b:r.a;
    peers.add(peer);
    const button=document.createElement('button'),label=document.createElement('small');
    button.className='row';button.textContent='@'+peer.split(':')[1];
    label.textContent=r.ready?'Open ›':r.b===who?'Invitation ›':'Waiting ›';
    button.append(label);button.onclick=()=>run(()=>open(r));$('rooms').append(button);
  }
  const response=await fetch('https://api.misereperdue.com/api/dms',{headers:{authorization:'Bearer '+token},cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('unavailable');
  const list=$('invite').querySelector('select');
  list.replaceChildren();
  for(const thread of (await response.json()).threads||[]){
    if(thread.kind!=='dm'||thread.members.length!==2)continue;
    const other=thread.members.find(m=>m.numId!=null&&'u'+m.numId!==device);
    if(!other||peers.has('u'+other.numId+':'+other.username.toLowerCase()))continue;
    list.add(new Option('@'+other.username,thread.id));
  }
  $('invite').hidden=!list.length;
  show(!list.length&&!result.rooms.length?'Start a one-to-one DM in Chat first.':'');
}
async function invite(){
  const id=crypto.randomUUID().replaceAll('-',''),d=new FixtureDevice(identity(device));
  try{
    const packet=encoded(d.key_package()),key=await session(id,device,request).create(d);
    await call(id+'/invite',{thread:$('invite').querySelector('select').value,key,packet});
    await home();
    show('Invitation ready. Ask them to visit misereperdue.com/private while signed in.');
  }finally{d.free();}
}
async function open(r){
  room=r;lastCursor=-1;box=session(r.id,device,request);
  $('home').hidden=true;$('room').hidden=false;
  for(const key of ['chat','accept','verify'])$(key).hidden=true;
  $('peer').textContent='@'+(who===r.a?r.b:r.a).split(':')[1];show('');
  if(!r.ready){
    $('accept').hidden=who!==r.b;
    $('note').textContent=who===r.a?'Waiting for them to accept. Keep this browser’s site data.':'One browser per person. Compare codes before sharing messages.';
    return;
  }
  let state;
  try{state=await box.status();}catch{throw Error('device');}
  if(!state.fingerprint){
    const {welcome}=await call(r.id+'/setup');
    await box.join(decoded(welcome));state=await box.status();
  }
  $('note').textContent='Private beta · closes '+new Date(r.expires).toLocaleDateString();
  $('code').textContent=state.fingerprint.toUpperCase().match(/.{4}/g).join(' ');
  $('verify').hidden=state.verified;
  $('confirm').hidden=state.verified;
  $('chat').hidden=!state.verified;
  if(state.verified)await sync();
}
async function accept(){
  const saved=await box.setup();
  if(saved){
    await call(room.id+'/accept',saved);
    return open({...room,ready:true});
  }
  const {offer}=await call(room.id+'/setup'),d=new FixtureDevice(identity(device));
  try{
    d.create_group();
    const [,welcome]=d.add(decoded(offer),identity(room.a.split(':')[0]));
    const key=await box.create(d,1,encoded(welcome));
    await call(room.id+'/accept',{key,packet:encoded(welcome)});
    await open({...room,ready:true});
  }finally{d.free();}
}
async function sync(){
  let state=await box.status();
  if(state.pending){
    try{await box.flush();}
    catch{
      await box.receive({reconcile:true});
      if((await box.status()).pending)await box.flush();
    }
  }
  await box.receive();
  state=await box.status();
  if(state.cursor!==lastCursor){
    const items=await box.history(),messages=$('messages');
    messages.replaceChildren();
    for(const item of items){
      const p=document.createElement('p');p.dir='auto';
      p.textContent=new TextDecoder().decode(item.body);
      if(item.mine)p.className='mine';
      messages.append(p);
    }
    lastCursor=state.cursor;messages.scrollTop=messages.scrollHeight;
  }
  show('Device codes confirmed · encrypted text only');
}
$('invite').onsubmit=e=>{e.preventDefault();run(invite);};
$('accept').onclick=()=>run(accept);
$('back').onclick=()=>run(home);
$('confirm').onclick=()=>run(async()=>{
  await box.confirm($('code').textContent.replaceAll(' ','').toLowerCase());
  await open(room);
});
$('send').onsubmit=e=>{
  e.preventDefault();
  const input=$('send').querySelector('textarea'),message=input.value.trim();
  if(!message||busy)return;
  run(async()=>{
    await box.queue(bytes(message));
    if(input.value.trim()===message)input.value='';
    show('Queued on this device…');await sync();
  });
};
$('rotate').onclick=()=>run(async()=>{await sync();await box.rotate();await sync();});
$('compare').onclick=()=>{$('verify').hidden=!$('verify').hidden;};
$('sync').onclick=()=>run(sync);
addEventListener('storage',e=>{if(!e.key||e.key==='chat_token')location.reload();});
addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
setInterval(()=>{
  if(document.hidden||busy||!room)return;
  if(!room.ready&&who===room.a)run(async()=>{
    const added=(await call('rooms')).rooms.find(r=>r.id===room.id);
    if(added?.ready)await open(added);
  });
  else if(!$('chat').hidden)run(sync);
},12000);
run(async()=>{await init();await home();});
