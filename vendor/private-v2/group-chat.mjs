import init,{FixtureDevice} from '../private-v1/mp_openmls_fixture.js';
import {session,localGroupArchive} from './session.mjs?v=4';

import {checkGroupPins,withGroupDevice} from './group-auto.mjs?v=1';

export function mountGroup(thread,mixed=null,duo=false){
  const automatic=!!mixed&&(()=>{try{return duo?parent.document.documentElement.dataset.privateDirectAuto==='1':parent.document.documentElement.dataset.privateGroupAuto==='1';}catch{return false;}})();
  const $=id=>document.getElementById(id), lifecycle=new AbortController();
  const token=localStorage.getItem('chat_token'), input=$('send').querySelector('textarea');
  const submit=$('send').querySelector('button'), encode=new TextEncoder(),decode=new TextDecoder('utf-8',{fatal:true});
  const validRevision=v=>Number.isSafeInteger(v)&&v>=0;
  const code=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
  let state=null,box=null,busy=false,canSend=false,rendered=-1,initialized=false,archive=null,checkedDirectory='',pendingSubmit=null;
  const verifyError=message=>{
    $('verify-error').hidden=!message;$('verify-error').textContent=message;
    $('match').setAttribute('aria-invalid',String(!!message));
  };
  const status=text=>$('status').textContent=text;
  const manualSetupOff=()=>{try{return parent.document.documentElement.dataset.privateDirectInvitesOff==='1';}catch{return false;}};
  const conceal=()=>{mixed?.ready(false);canSend=false;submit.disabled=true;$('conversation').hidden=true;$('verify').hidden=true;};
  const show=()=>{canSend=!mixed||mixed.canSend();$('conversation').hidden=false;mixed?.ready(true);};
  const fail=message=>{throw Error(message);};
  async function request(r){
    const target=new URL(r.url);
    if(!token||token!==localStorage.getItem('chat_token')||lifecycle.signal.aborted||
       target.origin!==location.origin||!target.pathname.startsWith('/api/private-group/'+thread+'/'))fail('session');
    r.headers.set('authorization','Bearer '+token);
    return fetch(new Request(r,{credentials:'omit',cache:'no-store',redirect:'error',signal:lifecycle.signal}));
  }
  const use=async(action,passive=false)=>{
    if(busy||lifecycle.signal.aborted)return;
    busy=true;if(!automatic||!passive)submit.disabled=true;$('verify').querySelector('button').disabled=true;
    try{await action();}
    catch(e){
      if(lifecycle.signal.aborted)return;
      if(e.message==='mismatch')verifyError('The full codes must match. Compare again before sending.');
      else if(e.message==='group-device-changed'){
        mixed?.clear();$('messages').replaceChildren();input.value='';
        status('A group device key changed. Encrypted sending is locked.');
      }
      else if(e.message==='original')status('Open this group on the browser that registered. The beta can’t restore lost device keys.');
      else if(e.message==='removed'){mixed?.clear();$('messages').replaceChildren();input.value='';$('verify').reset();verifyError('');state=box=null;status('This account no longer has access to this group.');}
      else status('Encrypted delivery is paused. Nothing was sent as an ordinary DM.');
      conceal();$('retry').hidden=false;
      if(e.message==='mismatch')$('verify').hidden=false;
    }finally{
      busy=false;submit.disabled=!canSend;$('verify').querySelector('button').disabled=false;
      const queued=pendingSubmit;pendingSubmit=null;
      if(queued&&canSend&&state?.revision===queued.rev&&input.value.trim()===queued.message)sendDraft(queued);
    }
  };
  async function registerDevice(){
    if(!await box.setup()){
      const make=async dev=>box.create(dev,state.revision+1,btoa(String.fromCharCode(...dev.key_package())));
      if(automatic)await withGroupDevice(thread,state.account,make);
      else {
        const dev=new FixtureDevice(encode.encode('mp-device-v1:u'+state.account));
        try{await make(dev);}finally{dev.free();}
      }
    }
    await box.groupEnroll();
  }
  async function refresh(budget=3){
    if(!initialized){await init();initialized=true;}
    if(!budget)return;
    const response=await request(new Request(location.origin+'/api/private-group/'+thread+'/state'));
    if(response.status===403)fail('removed');
    if(!response.ok)fail('session');
    const next=await response.json();
    if(!validRevision(next.revision)||!validRevision(next.account)||!validRevision(next.owner)||
       !Array.isArray(next.accounts)||next.accounts.length<2||next.accounts.length>13||
       !next.accounts.every(validRevision)||new Set(next.accounts).size!==next.accounts.length||
       !next.accounts.includes(next.account)||!next.accounts.includes(next.owner)||
       !Array.isArray(next.directory)||next.directory.length>next.accounts.length||
       !next.directory.every(entry=>next.accounts.includes(entry.account))||
       new Set(next.directory.map(entry=>entry.account)).size!==next.directory.length||
       (state&&state.account!==next.account))fail('session');
    if(!state||state.revision!==next.revision){
      conceal();
      if(state){input.value='';$('verify').reset();verifyError('');mixed?.clear();} // Do not send an old draft to a changed audience.
      rendered=-1;archive=null;checkedDirectory='';$('messages').replaceChildren();
      box=session(thread,'u'+next.account,request,next.revision);
    }
    state=next;
    $('retry').hidden=true;$('accept').hidden=true;$('invite').hidden=true;
    if(!state.ready)conceal();
    if(!automatic&&manualSetupOff()&&!state.ready){status('Encrypted messaging isn’t ready for every group member yet.');return;}
    if(!state.enrolled){
      if(automatic){await registerDevice();return refresh(budget-1);}
      $('invite').hidden=false;$('invite').textContent='Set up this device';
      status('Use one verified browser per person. Group changes pause sending until everyone verifies again.');
      return;
    }
    if(!await box.setup())fail('original');
    if(state.directory.length!==state.accounts.length){
      status('Waiting for '+(state.accounts.length-state.directory.length)+' more group members to set up their devices.');
      return;
    }
    const directoryTag=automatic?JSON.stringify([state.revision,state.directory.map(({account,mls})=>[account,mls]),state.code]):'';
    if(automatic&&directoryTag!==checkedDirectory)await checkGroupPins(thread,state.account,state.directory);
    if(!state.published){
      if(automatic&&state.owner===state.account){await box.groupPublish(state.directory,state.accounts);return refresh(budget-1);}
      if(automatic){status('Waiting for the device that started encryption.');return;}
      if(state.owner===state.account){$('accept').hidden=false;$('accept').textContent='Prepare encrypted group';}
      status(state.owner===state.account?'All devices are ready. Prepare the group and compare the codes before sending.':'Waiting for the group owner to prepare the new encryption keys.');
      return;
    }
    if(!code(state.code))fail('session');
    let local=await box.status();
    if(!local.fingerprint&&state.welcome){
      await box.groupJoin(state.welcome,state.owner,state.directory,state.code);
      local=await box.status();
    }
    if(local.fingerprint!==state.code)fail('session');
    if(automatic&&(!local.verified||directoryTag!==checkedDirectory)){
      await box.groupConfirmDirectory(state.directory,()=>checkGroupPins(thread,state.account,state.directory,true));
      checkedDirectory=directoryTag;
      local=await box.status();
    }
    if(!local.verified){
      if(automatic)fail('group-device-changed');
      if(manualSetupOff()){status('Encrypted messaging isn’t set up on this device yet.');return;}
      $('code').textContent=local.fingerprint.toUpperCase().match(/.{4}/g).join(' ');
      $('verify').hidden=false;status('Compare the full code with every member through a trusted channel.');
      return;
    }
    if(!state.confirmed&&(automatic||!mixed||mixed.canSend()))await box.groupAcknowledge();
    if(!state.ready){status(automatic?'Waiting for every device. Encrypted sending stays locked.':'Waiting for every member to verify. Sending is paused.');return;}
    if(local.pending&&(!mixed||mixed.canSend()))await box.flush();
    await box.receive(mixed&&!mixed.compose?{reconcile:true}:undefined);
    const cursor=(await box.status()).cursor;
    if(cursor!==rendered){
      const log=$('messages'),bottom=document.scrollingElement;
      const stay=bottom.scrollHeight-bottom.scrollTop-bottom.clientHeight<60||rendered<0;
      if(!archive)archive=await localGroupArchive(thread,'u'+state.account,state.revision);
      const rows=[...archive,...await box.history()],frag=document.createDocumentFragment();
      if(lifecycle.signal.aborted||token!==localStorage.getItem('chat_token'))return;
      if(mixed)mixed.publish(rows);
      else for(const row of rows){
        const article=document.createElement('article'),p=document.createElement('p'),tag=document.createElement('small');
        p.dir='auto';p.textContent=decode.decode(row.body);tag.textContent='Encrypted';
        article.classList.toggle('mine',!!row.mine);article.append(p,tag);frag.append(article);
      }
      if(!mixed){log.replaceChildren(frag);if(stay)bottom.scrollTop=bottom.scrollHeight;}
      rendered=cursor;
    }
    status(mixed?'End-to-end encrypted · text only.':'End-to-end encrypted · text only. Ordinary group messages are separate.');
    show();
  }
  $('invite').onclick=()=>use(async()=>{
    if(!state||state.enrolled)return;
    if(!automatic){await registerDevice();await refresh();}
  });
  $('accept').onclick=()=>use(async()=>{
    if(automatic||!state||state.owner!==state.account||state.published)return;
    await box.groupPublish(state.directory,state.accounts);await refresh();
  });
  $('retry').onclick=()=>use(refresh);
  $('verify').querySelector('label').textContent='The group’s full code';
  $('match').placeholder='Enter the group code';
  $('verify-help').textContent='Compare with every member over a trusted channel, not in this chat.';
  $('match').addEventListener('input',()=>verifyError(''));
  $('verify').onsubmit=e=>{
    e.preventDefault();if(automatic)return;
    const expected=$('match').value.replace(/\s/g,'').toLowerCase();
    use(async()=>{
      if(!state||!box||!code(expected)||expected!==(await box.status()).fingerprint)fail('mismatch');
      await box.confirm(expected);$('match').value='';verifyError('');await refresh();
    });
  };
  function sendDraft({message,rev}){
    return use(async()=>{
      await refresh();
      if(!canSend||state.revision!==rev||(mixed&&!mixed.canSend()))return;
      await box.queue(encode.encode(message));
      if(input.value.trim()===message)input.value='';
      await refresh();
    });
  }
  $('send').onsubmit=e=>{
    e.preventDefault();
    const message=input.value.trim(),rev=state?.revision;
    if(!canSend||!message||!box)return;
    if(automatic&&busy){pendingSubmit??={message,rev};return;}
    sendDraft({message,rev});
  };
  addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
  addEventListener('storage',event=>{
    if(event.key!==null&&event.key!=='chat_token')return;
    mixed?.clear();lifecycle.abort();conceal();$('messages').replaceChildren();input.value='';$('verify').reset();verifyError('');status('Account changed. Close and reopen encrypted mode.');
  });
  const timer=setInterval(()=>{if(!document.hidden)use(refresh,true);},3500);
  lifecycle.signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
  use(refresh).finally(()=>mixed?.loaded());
}
