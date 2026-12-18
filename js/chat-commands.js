/* Chat composer prefixes. Timed writes have no persistent-message fallback. */
(function (root) {
  'use strict';
  const ttl = 86400000, capabilityPath = '/api/chat/disappearing';
  const supported = new Set(['dm','group','globe','grim']);
  function make(){
    const retries=new Map();
    let state=null;
    function parse(raw){
      const text=String(raw??'').trim();
      if(/^\\[+>]/.test(text))return {action:'message',text:text.slice(1)};
      if(text[0]==='>')return {action:'disappearing',text:text.slice(1).trim()};
      if(/^\+(?:\s|$)/.test(text))return {action:'music',text:text.slice(1).trim()};
      return {action:'message',text};
    }
    function timed(row){return row?.expiresAt!==undefined&&row.expiresAt!==null;}
    function deadline(row){
      return Number.isSafeInteger(row?.ts)&&row.ts>0&&Number.isSafeInteger(row.expiresAt)&&row.expiresAt-row.ts===ttl?row.expiresAt:0;
    }
    function live(row,now=Date.now()){return !timed(row)||deadline(row)>now;}
    function capability(api,token){
      if(state?.token===token&&(state.pending||state.until>Date.now()))return state.promise;
      if(state?.token!==token)retries.clear();
      const current={token,pending:true,until:0};
      state=current;
      current.promise=Promise.resolve().then(()=>api(capabilityPath,{token})).catch(()=>null).then(cap=>{
        current.caps=cap?.ok===true?cap.disappearingV1:null;
        current.pending=false;
        current.until=Date.now()+(current.caps?60000:2500);
        return current.caps;
      });
      return current.promise;
    }
    async function send({lane,id,text,token,api,canSend}){
      if(!supported.has(lane)||!token||!text||((lane==='dm'||lane==='group')&&!id))throw Error('Disappearing messages are unavailable here.');
      const caps=await capability(api,token);
      if(caps?.[lane]!==true)throw Error('Disappearing messages are unavailable right now.');
      if(!canSend())throw Error('Chat changed. Your draft wasn’t sent.');
      const endpoint=lane==='grim'?'/api/grim/dm/disappearing':lane==='globe'?capabilityPath:'/api/dms/'+encodeURIComponent(id)+'/disappearing';
      const key=JSON.stringify([lane,id,text]);
      // An ambiguous send must keep the same id, even if the user leaves and
      // returns to the draft. Hold these only in memory (no expiring text on disk).
      for(const [k,value] of retries)if(value.until<=Date.now())retries.delete(k);
      const prior=retries.get(key);
      if(prior?.pending)throw Error('That disappearing message is still sending.');
      if(!prior&&retries.size>=32)throw Error('Too many unconfirmed messages. Try again later.');
      const attempt=prior||{id:crypto.randomUUID(),until:Date.now()+ttl*2};
      attempt.pending=true;retries.set(key,attempt);
      try{
        const data=await api(endpoint,{token,method:'POST',body:{text,clientId:attempt.id}});
        const row=lane==='grim'?data:data?.message;
        if(data?.ok!==true||typeof row?.id!=='string'||!row.id||!deadline(row)||!live(row)||(lane==='grim'&&(typeof row.reply!=='string'||!row.reply.trim())))
          throw Error('Disappearing message delivery unconfirmed. Try again.');
        if(retries.get(key)===attempt)retries.delete(key);
        return row;
      }finally{attempt.pending=false;}
    }
    return {parse,timed,deadline,live,capability,send};
  }
  if(typeof module==="object"&&module.exports)module.exports={make};
  if(root.document)root.MPChatCommands=make();
})(globalThis);
