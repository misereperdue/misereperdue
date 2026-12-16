// Chat integration of the existing, two-device OpenMLS beta. Plain DM
// transport and its DOM never see this composition or its decoded history.
import init,{FixtureDevice} from './mp_openmls_fixture.js';
import {session} from '../private-v2/session.mjs?v=4';
import {bridgeMixed} from '../private-v3/mixed-frame.mjs?v=4';
const $=id=>document.getElementById(id);
const bytes=value=>new TextEncoder().encode(value);
const asText=new TextDecoder('utf-8',{fatal:true});
const encode=value=>btoa(String.fromCharCode(...value));
const decode=value=>Uint8Array.from(atob(value),v=>v.charCodeAt(0));
const identity=value=>bytes('mp-device-v1:'+value);
const numericDevice=value=>/^u\d+$/.test(value||'');
const memberIdentity=user=>Number.isSafeInteger(user?.numId)&&user.numId>=0&&typeof user.username==='string'
  ? 'u'+user.numId+':'+user.username.toLowerCase():null;
const deviceOf=who=>String(who||'').split(':')[0];
const verifyError=message=>{
  $('verify-error').hidden=!message;
  $('verify-error').textContent=message;
  $('match').setAttribute('aria-invalid',String(!!message));
};
const textStatus=message=>$('status').textContent=message;
function invitesDisabled(){
  try{return parent.document.documentElement.dataset.privateDirectInvitesOff==='1';}catch{return false;}
}
const token=localStorage.getItem('chat_token');
const lifecycle=new AbortController();
const inbox=/^inbox\/(invite|accept)\/([a-z0-9-]{6,40})\/([a-f0-9]{32})$/.exec(location.hash.slice(1));
const mixedRoute=/^mixed\/(read|compose)\/(direct|group|duo)\/([a-z0-9-]{6,40})$/.exec(location.hash.slice(1));
const threadId=inbox?.[2]||mixedRoute?.[3]||location.hash.slice(1);
const mixed=mixedRoute?bridgeMixed(threadId,mixedRoute[1]):null;
let busy=false, who,device,peer,room,box,verified=false,renderedCursor=-1,lastRefresh=0, initialized=false;
function auth(){
  if(!token||token!==localStorage.getItem('chat_token')||lifecycle.signal.aborted)throw new Error('account');
}
async function relay(request){
  auth();
  const target=new URL(request.url);
  if(target.origin!==location.origin||!target.pathname.startsWith('/api/private/'))throw new Error('relay');
  request.headers.set('authorization','Bearer '+token);
  return fetch(new Request(request,{signal:lifecycle.signal,redirect:'error',credentials:'omit',cache:'no-store'}));
}
async function call(route,data){
  const response=await relay(new Request(location.origin+'/api/private/'+route,{
    method:data?'PUT':'GET',body:data?JSON.stringify(data):undefined,
    headers:data?{'content-type':'application/json'}:undefined
  }));
  if(!response.ok)throw new Error(response.status===401?'account':response.status===409?'conflict':'relay');
  return response.json();
}
function lockUI(){mixed?.ready(false);verified=false;$('conversation').hidden=true;$('verify').hidden=true;}
function unavailable(message){
  mixed?.clear();lockUI();$('invite').hidden=true;$('accept').hidden=true;
  $('retry').hidden=false;textStatus(message);
}
async function run(action){
  if(busy||lifecycle.signal.aborted)return;
  busy=true;$('send').querySelector('button').disabled=true;$('verify').querySelector('button').disabled=true;
  try{auth();await action();}
  catch(e){
    if(lifecycle.signal.aborted)return;
    if(e.message==='account')unavailable('Sign in again to use encrypted mode.');
    else if(e.message==='device')unavailable('Use the browser that joined this conversation. Lost keys cannot be restored in this beta.');
    else if(e.message==='Device fingerprint mismatch'){
      verifyError('The codes don’t match. Compare both codes again.');
    }else if(verified){
      $('retry').hidden=false;textStatus('Encrypted sync is blocked. Nothing was sent as an ordinary DM.');
    }else unavailable('Encrypted mode is unavailable right now. Nothing was sent as an ordinary DM.');
  }finally{
    busy=false;$('send').querySelector('button').disabled=!verified;$('verify').querySelector('button').disabled=false;
  }
}
async function discover(inboxOnly=false){
  $('retry').hidden=true;
  if(!initialized&&(!mixed||mixed.compose||inboxOnly)){await init();initialized=true;}
  const listing=await call('rooms');
  const account=listing.who, currentDevice=deviceOf(account);
  if(!numericDevice(currentDevice))throw new Error('account');
  if(who&&who!==account)throw new Error('account');
  who=account;device=currentDevice;
  const threadList=await fetch('https://api.misereperdue.com/api/dms',{
    headers:{authorization:'Bearer '+token},cache:'no-store',credentials:'omit',
    redirect:'error',signal:lifecycle.signal
  });
  if(!threadList.ok)throw new Error(threadList.status===401?'account':'relay');
  const t=(await threadList.json()).threads?.find(v=>v.id===threadId);
  const members=t?.members?.map(memberIdentity);
  if(t?.kind!=='dm'||members?.length!==2||!members.includes(who)){
    if(inboxOnly)throw new Error('thread');
    return unavailable('This beta only supports one-to-one DMs.');
  }
  peer=members.find(v=>v!==who);
  if(!peer||!numericDevice(deviceOf(peer))||deviceOf(peer)===device)throw new Error('relay');
  const matched=listing.rooms?.find(r=>/^[a-f0-9]{32}$/.test(r.id)&&
    ((r.a===who&&r.b===peer)||(r.b===who&&r.a===peer)));
  lastRefresh=Date.now();
  if(inboxOnly){room=matched||null;box=room?session(room.id,device,relay):null;return;}
  if(!matched){unavailable(invitesDisabled()?'Encrypted messaging isn’t set up for this chat yet.':'Return to Chats to invite the other person to encrypted mode.');$('retry').hidden=true;return;}
  if(mixed&&!mixed.compose&&!matched.ready)return;
  if(!initialized){await init();initialized=true;}
  await open(matched);
}
async function open(next){
  if(room?.id!==next.id)renderedCursor=-1;
  room=next;box=session(room.id,device,relay);
  $('invite').hidden=true;$('accept').hidden=true;$('limits').hidden=false;
  if(!room.ready){
    unavailable(invitesDisabled()?'Encrypted messaging isn’t set up for this chat yet.':room.a===who?'Invite sent. Return to Chats while you wait.':'Return to Chats to accept the invite.');
    $('retry').hidden=true;
    return;
  }
  let state;
  try{state=await box.status();}catch(_){throw new Error('device');}
  if(!state.fingerprint){
    const {welcome}=await call(room.id+'/setup');
    if(!welcome)throw new Error('relay');
    await box.join(decode(welcome));state=await box.status();
  }
  if(!state.verified){
    lockUI();
    if(invitesDisabled()){textStatus('Encrypted messaging isn’t set up on this device yet.');return;}
    $('code').textContent=state.fingerprint.toUpperCase().match(/.{4}/g).join(' ');
    $('verify').hidden=false;textStatus('Both people need to verify their device codes. Sending is off until you verify yours.');
    return;
  }
  verified=true;$('verify').hidden=true;$('limits').hidden=true;$('conversation').hidden=false;
  await sync();
}
async function invite(refresh=true){
  if(!who||!peer||room)return;
  const id=crypto.randomUUID().replaceAll('-',''),dev=new FixtureDevice(identity(device));
  try{
    const packet=encode(dev.key_package()),key=await session(id,device,relay).create(dev);
    await call(id+'/invite',{thread:threadId,key,packet}).catch(e=>{if(e.message!=='conflict')throw e;});
    if(refresh)await discover();
  }finally{dev.free();}
}
async function accept(refresh=true){
  if(!room||room.ready||room.b!==who)return;
  const saved=await box.setup();
  if(saved){await call(room.id+'/accept',saved);if(refresh)return discover();return;}
  const {offer}=await call(room.id+'/setup'),dev=new FixtureDevice(identity(device));
  try{
    dev.create_group();
    const [,welcome]=dev.add(decode(offer),identity(deviceOf(room.a)));
    const packet=encode(welcome),key=await box.create(dev,1,packet);
    await call(room.id+'/accept',{key,packet});
    if(refresh)await discover();
  }finally{dev.free();}
}
async function sync(){
  if(!verified||!room||!box)return;
  const state=await box.status();if(!state.verified)throw new Error('device');
  if(state.pending&&(!mixed||mixed.canSend())){
    try{await box.flush();}
    catch{
      await box.receive({reconcile:true});
      if((await box.status()).pending)await box.flush();
    }
  }
  await box.receive(mixed&&!mixed.compose?{reconcile:true}:undefined);
  const cursor=(await box.status()).cursor;
  if(cursor!==renderedCursor){
    const rows=await box.history(),fragment=document.createDocumentFragment();
    if(mixed){mixed.publish(rows);renderedCursor=cursor;}
    else for(const row of rows){
      // The only source of an encrypted indicator is locally decrypted MLS
      // history. Relay labels and plaintext DM metadata are never trusted.
      const item=document.createElement('article'),body=document.createElement('p'),marker=document.createElement('small');
      body.dir='auto';body.textContent=asText.decode(row.body);
      marker.textContent='Encrypted';item.classList.toggle('mine',!!row.mine);
      item.append(body,marker);fragment.append(item);
    }
    const log=$('messages');
    const bottom=document.scrollingElement,stay=bottom.scrollHeight-bottom.scrollTop-bottom.clientHeight<60 || renderedCursor<0;
    if(!mixed){log.replaceChildren(fragment);renderedCursor=cursor;if(stay)bottom.scrollTop=bottom.scrollHeight;}
  }
  $('retry').hidden=true;
  mixed?.ready(true);
  textStatus(mixed?'End-to-end encrypted · text only.':'End-to-end encrypted · text only. Ordinary DMs are separate.');
}
function start(groupId,duo=false){
  if(window.top===window||!/^[a-z0-9-]{6,40}$/.test(groupId||threadId)){
    unavailable('Open encrypted mode from a direct message.');$('retry').hidden=true;return;
  }
  try{
    const parentTheme=parent.document.documentElement;
    const paint=()=>{document.documentElement.dataset.theme=parentTheme.dataset.theme||'light';};
    paint();const observer=new MutationObserver(paint);observer.observe(parentTheme,{attributes:true,attributeFilter:['data-theme']});
    addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  }catch(_){}
  addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
  addEventListener('storage',event=>{
    if(event.key===null||event.key==='chat_token'){mixed?.clear();lifecycle.abort();$('messages').replaceChildren();$('send').reset();$('verify').reset();verifyError('');unavailable('Account changed. Close and reopen encrypted mode.');$('retry').hidden=true;}
  });
  if(groupId){import('../private-v2/group-chat.mjs?v=7').then(m=>m.mountGroup(groupId,mixed,duo),()=>{unavailable('The group beta could not load.');mixed?.loaded();});return;}
  $('invite').onclick=()=>run(invite);
  $('accept').onclick=()=>run(accept);
  $('retry').onclick=()=>run(discover);
  $('match').addEventListener('input',()=>verifyError(''));
  $('verify').onsubmit=e=>{
    e.preventDefault();const input=$('match');
    const expected=input.value.replace(/\s/g,'').toLowerCase();
    if(!/^[a-f0-9]{64}$/.test(expected)){verifyError('Enter the full code, with or without spaces.');return;}
    run(async()=>{await box.confirm(expected);input.value='';verifyError('');await open(room);});
  };
  $('send').onsubmit=e=>{
    e.preventDefault();
    const input=e.currentTarget.querySelector('textarea'),message=input.value.trim();
    if(!verified||!message||!room||!box||(mixed&&!mixed.canSend()))return;
    run(async()=>{
      if(mixed&&!mixed.canSend())return;
      await box.queue(bytes(message));
      if(input.value.trim()===message)input.value='';
      textStatus('Encrypted and queued on this device…');
      await sync();
    });
  };
  setInterval(()=>{
    if(document.hidden||busy)return;
    if(!room){if(mixed&&!mixed.compose)run(discover);return;}
    if(!verified||Date.now()-lastRefresh>45e3)run(discover);
    else run(sync);
  },6000);
  run(discover).finally(()=>mixed?.loaded());
}
if(inbox){
  // Reuse the existing authenticated MLS enrollment locally, without
  // exposing the composer, browser keys or tokens to the inbox page.
  const reply=ok=>parent.postMessage({type:'mp-private-inbox',nonce:inbox[3],ok},location.origin);
  if(window.top!==window){
    addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
    (async()=>{
      if(invitesDisabled())throw new Error('invites-disabled');
      await discover(true);
      if(inbox[1]==='invite'){
        if(!room){await invite(false);await discover(true);}
        if(room?.deliveryPending&&room.a===who)await call(room.id+'/deliver',{thread:threadId});
      }
      else if(inbox[1]==='accept'&&room&&!room.ready&&room.b===who)await accept(false);
      reply(true);
    })().catch(()=>reply(false));
  }
}else if(!mixedRoute||mixed)start(['group','duo'].includes(mixedRoute?.[2])?threadId:threadId.startsWith('group/')?threadId.slice(6):null,mixedRoute?.[2]==='duo');
