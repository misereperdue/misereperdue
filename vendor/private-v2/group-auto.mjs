// Isolated staging experiment. Account-authenticated directory on first use;
// browser-local pins catch later replacement, but not a dishonest first lookup.
import {FixtureDevice} from '../private-v1/mp_openmls_fixture.js';
const encoder=new TextEncoder();
const identity=account=>encoder.encode('mp-device-v1:u'+account);
const basis=(thread,account)=>JSON.stringify(['group-auto-v1',thread,account]);
function database(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('mp-group-auto-v1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('trust');
  r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);
 });
}
async function record(key,update){
 const db=await database();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('trust',update?'readwrite':'readonly',{durability:'strict'});
  const store=tx.objectStore('trust'),get=store.get(key);let value,problem;
  get.onsuccess=()=>{
   value=get.result;
   try{if(update){value=update(value);store.put(value,key);}}
   catch(e){problem=e;tx.abort();}
  };
  tx.oncomplete=()=>resolve(value);
  tx.onabort=()=>reject(problem||tx.error||new Error('group-device-changed'));
 });}finally{db.close();}
}
export async function withGroupDevice(thread,account,fn){
 const key=basis(thread,account), slot=key+':key';
 let saved=await record(slot);
 if(!saved){
  const initial=new FixtureDevice(identity(account));let clear;
  try{
   clear=initial.snapshot();
   const wrap=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(key)},wrap,clear);
   saved=await record(slot,old=>old||{wrap,iv,sealed});
  }finally{clear?.fill(0);initial.free();}
 }
 const clear=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:saved.iv,additionalData:encoder.encode(key)},saved.wrap,saved.sealed));
 let dev;
 try{dev=FixtureDevice.reopen(identity(account),clear);return await fn(dev);}
 finally{clear.fill(0);dev?.free();}
}
export async function checkGroupPins(thread,account,directory,commit=false){
 const slot=basis(thread,account)+':pins';
 const compare=(old={})=>{
  const next={...old};
  for(const entry of directory){
   if(typeof entry.mls!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(entry.mls))throw new Error('group-device-changed');
   if(Object.hasOwn(old,entry.account)&&old[entry.account]!==entry.mls)throw new Error('group-device-changed');
   next[entry.account]=entry.mls;
  }
  return next;
 };
 if(commit)await record(slot,compare);
 else compare(await record(slot));
}
