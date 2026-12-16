// Opt-in, private beta for one-to-one and staged group DMs. Verification is required before delivery.
// Each state transition starts from a fresh snapshot. A losing tab must discard
// its tentative ratchet and MUST NOT transmit before the write commits.
import {FixtureDevice} from '../private-v1/mp_openmls_fixture.js';
import {signedRequest} from '../private-v1/proof.mjs';
import {verifyGroupRoster} from './group-roster.mjs';
const enc=new TextEncoder();
const fail=message=>{throw new Error(message)};
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const id=()=>Array.from(random(16),v=>v.toString(16).padStart(2,'0')).join('');
async function transaction(slot,write,history=[]){
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('mp-private-beta-v1',2);
    r.onupgradeneeded=()=>{
      if(!r.result.objectStoreNames.contains('sessions'))r.result.createObjectStore('sessions');
      r.result.createObjectStore('history');
    };
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(['sessions','history'],write?'readwrite':'readonly',{durability:'strict'});
      const store=tx.objectStore('sessions'), read=store.get(slot);
      read.onsuccess=()=>{
        if(!write)return;
        if((read.result?.revision??0)!==write.revision-1){tx.abort();return;}
        store.put(write,slot);
        for(const entry of history)tx.objectStore('history').add(entry,[slot,entry.sequence]);
      };
      tx.onabort=()=>reject(tx.error||new Error('Session changed in another tab'));
      tx.oncomplete=()=>resolve(read.result);
    });
  }finally{db.close();}
}
async function digest(bytes){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
    v=>v.toString(16).padStart(2,'0')).join('');
}
async function aad(slot,row){
  return enc.encode(JSON.stringify([slot,row.revision,row.generation,row.cursor,row.verified,row.sent,row.pending?.id,
    row.pending?.route,row.pending?Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",row.pending.frame))):null]));
}
const pack=bytes=>btoa(String.fromCharCode(...bytes));
const unpack=frame=>Uint8Array.from(atob(frame),c=>c.charCodeAt(0));
const deviceIdentity=value=>enc.encode('mp-device-v1:'+value);
export function session(thread,device,request,groupRevision=null){
  const group=Number.isSafeInteger(groupRevision)&&groupRevision>=0;
  if(!/^[a-z0-9]{1,32}$/.test(device)||!(group?/^[a-z0-9-]{6,40}$/:/^[a-z0-9]{1,32}$/).test(thread)||!isSecureContext)fail('Unsupported session');
  const slot=JSON.stringify(group?['mp-group-v1',thread,device,groupRevision]:['mp-v1',thread,device]);
  const identity=deviceIdentity(device),base=location.origin+(group?'/api/private-group/':'/api/private/')+thread+'/';
  async function groupPut(row,route,input){
    if(!group)fail('Not a verified group session');
    const res=await request(await signedRequest(base+route,device,row.signer,'PUT',
      enc.encode(JSON.stringify({revision:groupRevision,...input}))));
    if(![200,201].includes(res.status))fail('Encrypted delivery blocked');
    return res.json();
  }
  function pins(directory){
    return directory.map(({account,mls})=>({identity:deviceIdentity('u'+account),key:unpack(mls)}));
  }
  const receiptTime=ts=>Number.isSafeInteger(ts)&&ts>0?ts:0;
  const numericAuthor=id=>/^u\d+$/.test(id||'')?Number(id.slice(1)):null;
  const localAAD=(sequence,mine)=>enc.encode(JSON.stringify(['history',slot,sequence,!!mine]));
  const orderAAD=(sequence,mine)=>enc.encode(JSON.stringify(['history-order-v1',slot,sequence,!!mine]));
  const fingerprint=mls=>digest(enc.encode(JSON.stringify([...(group?['mp-group-roster-v1',thread,groupRevision]:['mp-roster-v1',thread]),...JSON.parse(new TextDecoder().decode(mls.roster()))])));
  async function verified(row,mls){
    if(!row.verified||row.verified!==await fingerprint(mls))fail('Verify conversation devices first');
  }
  // Recovery material belongs to exactly one pending ciphertext. Remove it on ACK.
  async function intentParams(pending,iv){
    return {name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify(
      ['pending-v1',slot,pending.id,pending.route,await digest(pending.frame)]))};
  }
  async function protect(row,pending,clear){
    const iv=random(12);
    try{
      const data=await crypto.subtle.encrypt(await intentParams(pending,iv),row.wrap,clear);
      return {...pending,iv,data};
    }finally{clear.fill(0);}
  }
  async function recover(row){
    const p=row.pending;
    return new Uint8Array(await crypto.subtle.decrypt(await intentParams(p,p.iv),row.wrap,p.data));
  }
  async function prepare(row,mls,payload,blob){
    const header=mls.seal(payload);
    if(header.length>16384)fail('Envelope too large');
    let frame=header,route='envelopes';
    if(blob){
      route='bundles';
      frame=new Uint8Array(4+header.length+blob.byteLength);
      new DataView(frame.buffer).setUint32(0,header.length);
      frame.set(header,4);
      frame.set(new Uint8Array(blob),4+header.length);
    }
    return protect(row,{id:id(),route,frame},payload);
  }
  async function persist(previous,mls,changes,messages=[]){
    const row={...previous,...changes,revision:previous.revision+1,iv:random(12)};
    const bytes=mls.snapshot();
    try{
      row.state=await crypto.subtle.encrypt({name:'AES-GCM',iv:row.iv,additionalData:await aad(slot,row)},row.wrap,bytes);
      const history=[];
      for(const {sequence,body,file,mine=false,ts=0,author=null} of messages){
        const clear=new Uint8Array(4+body.length+(file?.length||0));
        new DataView(clear.buffer).setUint32(0,body.length);
        clear.set(body,4);
        if(file)clear.set(file,4+body.length);
        const iv=random(12);
        try{
          const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:localAAD(sequence,mine)},row.wrap,clear);
          const record={sequence,iv,sealed,mine};
          // Keep the body AAD and payload format compatible with rollback.
          // Authenticate the new ordering metadata separately.
          if(ts||author!=null){
            const orderIv=random(12);
            const data=await crypto.subtle.encrypt({name:'AES-GCM',iv:orderIv,additionalData:orderAAD(sequence,mine)},
              row.wrap,enc.encode(JSON.stringify([ts,author])));
            record.order={iv:orderIv,data};
          }
          history.push(record);
        }finally{clear.fill(0);}
      }
      await transaction(slot,row,history);
    }finally{bytes.fill(0);}
  }
  async function use(fn){
    const row=await transaction(slot);
    if(!row)fail('Verified device required');
    const bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:await aad(slot,row)},row.wrap,row.state));
    let mls;
    try{mls=FixtureDevice.reopen(identity,bytes);return await fn(row,mls);}
    finally{bytes.fill(0);mls?.free();}
  }
  return {
    async create(mls,generation=1,packet=null){
      const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
      const wrap=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      const key=await crypto.subtle.exportKey('jwk',pair.publicKey);
      await persist({revision:0},mls,{setup:packet?{packet,key}:null,signer:pair.privateKey,wrap,generation,cursor:0,pending:null,verified:null,sent:{}});
      return key;
    },
    groupEnroll:()=>use((row,mls)=>{
      if(!row.setup?.key||!row.setup?.packet)fail('This device is not enrolled');
      return groupPut(row,'enroll',{key:row.setup.key,package:row.setup.packet,mls:pack(mls.public_key())});
    }),
    groupPublish:(directory,accounts)=>use(async(row,mls)=>{
      if(!group||!accounts.every(id=>directory.some(d=>d.account===id))||accounts.length!==directory.length)fail('Not all devices are enrolled');
      let manifest=row.manifest;
      const approvals=pins(directory);
      if(!manifest){
        mls.create_group();
        const welcome={};
        for(const member of directory){
          if('u'+member.account===device)continue;
          const [commit,joined]=mls.add(unpack(member.package),deviceIdentity('u'+member.account));
          for(const tail of Object.values(welcome))tail.push(pack(commit));
          welcome[member.account]=[pack(joined)];
        }
        verifyGroupRoster(mls.roster(),approvals);
        manifest={welcome,code:await fingerprint(mls)};
        await persist(row,mls,{manifest});
      }else verifyGroupRoster(mls.roster(),approvals);
      return groupPut(row,'publish',manifest);
    }),
    groupJoin:(welcome,owner,directory,code)=>use(async(row,mls)=>{
      if(!group||!Array.isArray(welcome)||!welcome.length)fail('Welcome missing');
      mls.join(unpack(welcome[0]));
      for(const frame of welcome.slice(1))mls.apply_from(unpack(frame),deviceIdentity('u'+owner));
      verifyGroupRoster(mls.roster(),pins(directory));
      if(code!==await fingerprint(mls))fail('Group code or roster changed');
      await persist(row,mls,{});
    }),
    // Controlled TOFU path: validate the exact local MLS roster before pinning
    // the authenticated directory. No code from the relay alone can approve it.
    groupConfirmDirectory:(directory,commitPins)=>use(async(row,mls)=>{
      if(!group||typeof commitPins!=='function')fail('Not a verified group session');
      verifyGroupRoster(mls.roster(),pins(directory));
      const expected=await fingerprint(mls);
      await commitPins();
      if(!row.verified)await persist(row,mls,{verified:expected});
      else if(row.verified!==expected)fail('Group code or roster changed');
    }),
    groupAcknowledge:()=>use(async(row,mls)=>{
      await verified(row,mls);
      return groupPut(row,'ack',{code:row.verified});
    }),
    setup:async()=>(await transaction(slot))?.setup,
    join:packet=>use(async(row,mls)=>{
      if(row.verified)fail('Already verified');
      mls.join(packet);
      await persist(row,mls,{});
    }),
    status:()=>use(async(row,mls)=>{
      let fingerprintValue;
      try{fingerprintValue=await fingerprint(mls);}catch{if(row.verified)fail('Device unavailable');}
      return {fingerprint:fingerprintValue,verified:!!row.verified&&row.verified===fingerprintValue,
        pending:!!row.pending,cursor:row.cursor};
    }),
    fingerprint:()=>use((_,mls)=>fingerprint(mls)),
    // Supply the value confirmed through an independent channel, never the relay.
    confirm:expected=>use(async(row,mls)=>{
      if(expected!==await fingerprint(mls))fail('Device fingerprint mismatch');
      await persist(row,mls,{verified:expected});
    }),
    queue:(bytes,file)=>use(async(row,mls)=>{
      await verified(row,mls);
      if(row.pending)fail('Finish the pending delivery first');
      if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>12000)fail('Invalid payload size');
      let pending;
      if(group&&file!==undefined)fail('Encrypted groups are text only');
      if(file===undefined){
        const payload=new Uint8Array(1+bytes.length);
        payload.set(bytes,1);
        pending=await prepare(row,mls,payload);
      }else{
        if(!(file instanceof Uint8Array)||!file.length||file.length>524288)fail('Invalid attachment size');
        const payload=new Uint8Array(45+bytes.length);
        payload[0]=1;
        payload.set(random(44),1);
        payload.set(bytes,45);
        try{
          const key=await crypto.subtle.importKey('raw',payload.subarray(1,33),'AES-GCM',false,['encrypt']);
          const blob=await crypto.subtle.encrypt({name:'AES-GCM',iv:payload.subarray(33,45),
            additionalData:enc.encode('mp-attachment-v1/'+thread)},key,file);
          pending=await prepare(row,mls,payload,blob);
        }finally{payload.fill(0);}
      }
      await persist(row,mls,{pending});
    }),
    rotate:()=>use(async(row,mls)=>{
      await verified(row,mls);
      if(group)fail('Group rotation is controlled by the membership revision');
      if(row.pending||Object.keys(row.sent).length)fail('Sync outstanding deliveries first');
      const frame=mls.begin_rotation();
      if(frame.length>16384)fail('Key update too large');
      // Persist OpenMLS's pending commit without rolling its sending ratchet back.
      await persist(row,mls,{pending:{id:id(),route:'updates',frame}});
    }),
    flush:()=>use(async(row,mls)=>{
      await verified(row,mls);
      if(!row.pending)return false;
      const {id,frame}=row.pending;
      const response=group?null:await request(await signedRequest(base+row.pending.route+'/'+id+'?after='+row.cursor,device,row.signer,'PUT',frame,row.generation));
      if(!group&&![200,201].includes(response.status))fail('Encrypted delivery blocked');
      const {sequence,ts}=group?await groupPut(row,'send',{id,ciphertext:pack(frame)}):await response.json();
      if(!Number.isSafeInteger(sequence)||sequence<1)fail('Invalid acknowledgement');
      if(sequence<=row.cursor||row.sent[sequence])fail('Conflicting acknowledgement');
      const header=row.pending.route==='bundles'?frame.subarray(4,4+new DataView(frame.buffer).getUint32(0)):frame;
      if(row.pending.route==='updates'){
        if(sequence!==row.cursor+1)fail('Key update out of order');
        mls.finish_rotation(true);
        await verified(row,mls);
        await persist(row,mls,{pending:null,cursor:sequence});
        return sequence;
      }
      const payload=await recover(row);
      try{
        const body=payload.slice(payload[0]===1?45:1);
        await persist(row,mls,{pending:null,sent:{...row.sent,[sequence]:await digest(header)}},[{sequence,body,mine:true,ts:receiptTime(ts),author:numericAuthor(device)}]);
      }finally{payload.fill(0);}
      return sequence;
    }),
    history:()=>use(async row=>{
      const db=await new Promise((resolve,reject)=>{
        const r=indexedDB.open('mp-private-beta-v1',2);
        r.onsuccess=()=>resolve(r.result);
        r.onerror=()=>reject(r.error);
      });
      try{
        const entries=await new Promise((resolve,reject)=>{
          const r=db.transaction('history').objectStore('history').getAll(IDBKeyRange.bound([slot,0],[slot,row.cursor]));
          r.onsuccess=()=>resolve(r.result);
          r.onerror=()=>reject(r.error);
        });
        const result=[];
        for(const {sequence,iv,sealed,mine,order} of entries){
          const clear=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:localAAD(sequence,mine)},row.wrap,sealed));
          try{
            const end=4+new DataView(clear.buffer).getUint32(0);
            let ts=0,author=null;
            if(order){
              const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:order.iv,additionalData:orderAAD(sequence,mine)},row.wrap,order.data);
              [ts,author]=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
            }
            result.push({sequence,mine,ts,author,body:clear.slice(4,end),file:end<clear.length?clear.slice(end):undefined});
          }finally{clear.fill(0);}
        }
        return result;
      }finally{db.close();}
    }),
    receive:({reconcile=false}={})=>use(async(row,mls)=>{
      await verified(row,mls);
      if(row.pending&&!reconcile)fail('Finish the pending delivery first');
      let refreshed=false;
      const sent={...row.sent};
      const route=group?'messages?revision='+groupRevision+'&after='+row.cursor:'envelopes?after='+row.cursor;
      const res=await request(await signedRequest(base+route,device,row.signer));
      if(!res.ok)fail('Encrypted inbox unavailable');
      const result=await res.json();
      const generation=group?groupRevision+1:result.generation;
      const envelopes=group?result.messages.map(m=>({...m,device:'u'+m.author,generation})):result.envelopes;
      if(generation!==row.generation)fail('Verified membership update required');
      if(!envelopes.length)return [];
      // Tentative changes are discarded if any competing event fails authentication.
      if(row.pending?.route==='updates')mls.finish_rotation(false);
      let cursor=row.cursor;
      const messages=[];
      for(const event of envelopes){
        if(event.sequence!==++cursor||event.generation!==generation)fail('Unexpected delivery order');
        const frame=Uint8Array.from(atob(event.ciphertext),c=>c.charCodeAt(0));
        if(event.device===device||sent[cursor]){
          if(event.device!==device||sent[cursor]!==await digest(frame))fail('Unverified sender echo');
          delete sent[cursor];
          continue;
        }
        if(!/^[a-z0-9]{1,32}$/.test(event.device))fail('Unknown device');
        if(event.update){
          refreshed=true;
          mls.apply_from(frame,enc.encode('mp-device-v1:'+event.device));
          await verified(row,mls);
          continue;
        }
        const payload=mls.open_from(frame,
          enc.encode('mp-device-v1:'+event.device));
        try{
          if(payload[0]===0){messages.push({sequence:cursor,body:payload.slice(1),ts:receiptTime(event.ts),author:numericAuthor(event.device)});continue;}
          if(payload[0]!==1||payload.length<=45)fail('Unknown encrypted content');
          const file=await request(await signedRequest(base+'attachments/'+cursor,device,row.signer));
          if(!file.ok)fail('Attachment unavailable');
          const key=await crypto.subtle.importKey('raw',payload.subarray(1,33),'AES-GCM',false,['decrypt']);
          const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:payload.subarray(33,45),
            additionalData:enc.encode('mp-attachment-v1/'+thread)},key,await file.arrayBuffer());
          messages.push({sequence:cursor,body:payload.slice(45),ts:receiptTime(event.ts),author:numericAuthor(event.device),file:new Uint8Array(clear)});
        }finally{payload.fill(0);}
      }
      let pending=row.pending;
      if(pending?.route==='updates'){
        // A verified competing event has occupied our reserved next sequence.
        // The old candidate must never be retransmitted against the new cursor.
        pending=null;
      }else if(pending&&refreshed){
        const payload=await recover(row);
        const frame=pending.frame;
        const blob=pending.route==='bundles'?frame.slice(4+new DataView(frame.buffer).getUint32(0)):null;
        try{pending=await prepare(row,mls,payload,blob);}finally{payload.fill(0);}
      }
      await persist(row,mls,{cursor,sent,pending},messages);
      return messages;
    })
  };
}

// Membership revocation always stops remote fetches. A currently verified
// member may still read earlier messages already decrypted on this browser.
// Never ask the relay for an earlier epoch or show it to a different account.
export async function localGroupArchive(thread,device,before){
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('mp-private-beta-v1',2);
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  let keys;
  try{
    keys=await new Promise((resolve,reject)=>{
      const r=db.transaction('sessions').objectStore('sessions').getAllKeys();
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
  }finally{db.close();}
  const revisions=[];
  for(const key of keys){
    if(typeof key!=='string')continue;
    let tag,id,actor,rev;
    try{[tag,id,actor,rev]=JSON.parse(key);}catch{continue;}
    if(tag==='mp-group-v1'&&id===thread&&actor===device&&Number.isSafeInteger(rev)&&rev>=0&&rev<before)revisions.push(rev);
  }
  const localOnly=()=>fail('Archived messages never use the network');
  const history=[];
  for(const rev of revisions.sort((a,b)=>a-b)){
    const prior=session(thread,device,localOnly,rev);
    if((await prior.status()).verified)history.push(...await prior.history());
  }
  return history;
}
