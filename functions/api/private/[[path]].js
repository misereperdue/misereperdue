import {authorized} from '../../../vendor/private-v1/proof.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const error=status=>json({ok:false},status);
const INVITE_LIFETIME_MS=7*24*60*60*1000;
const device=u=>'u'+u.numId;
const identity=u=>Number.isSafeInteger(u?.numId)&&u.numId>=0&&typeof u.username==='string'?device(u)+':'+u.username.toLowerCase():null;
const pin=k=>k?.kty==='EC'&&k.crv==='P-256'&&[k.x,k.y].every(x=>typeof x==='string'&&/^[\w-]{43}$/.test(x))?JSON.stringify({kty:'EC',crv:'P-256',x:k.x,y:k.y}):null;
const b64=bytes=>{
  let s='';for(const n of new Uint8Array(bytes))s+=String.fromCharCode(n);
  return btoa(s);
};
export async function onRequest({request,env}){
 try{
  const db=env.PRIVATE_BETA,url=new URL(request.url),method=request.method;
  if(!db)return error(503);
  if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return error(403);
  const authorization=request.headers.get('authorization');
  if(!authorization?.startsWith('Bearer '))return error(401);
  const account=async path=>{
    const r=await fetch('https://api.misereperdue.com/api/'+path,{headers:{authorization},redirect:'manual',cf:{cacheTtl:0}});
    if(!r.ok&&r.status!==401&&r.status!==403)throw Error();
    return r.ok?r.json():{};
  };
  const me=(await account('me')).user,who=identity(me);
  if(!who||me.banned)return error(401);
  const now=Date.now(),path=url.pathname.slice('/api/private/'.length);
  const timed=env.MP_PRIVATE_MIXED_PREVIEW==='1'||(url.hostname==='misereperdue.com'&&env.MP_PRIVATE_CHAT_BETA==='1'&&env.MP_PRIVATE_MIXED_BETA==='1'), stamp=timed?',sent_at':'';
  const sql=(query,...args)=>db.prepare(query).bind(...args);
  const durable=env.MP_PRIVATE_DURABLE_INVITES==='1';
  if(path==='rooms'&&method==='GET'){
    await sql('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires<=? LIMIT 4)',now).run();
    const rows=durable
      ? await sql('SELECT r.id,r.a,r.b,r.expires,r.welcome IS NOT NULL AS ready,COALESCE(d.sent_at,r.expires-?) AS invitedAt,d.room AS delivery_room,d.message_id AS inviteMessageId FROM rooms r LEFT JOIN invite_delivery d ON d.room=r.id WHERE (r.a=? OR r.b=?) AND r.expires>? ORDER BY r.expires DESC LIMIT 100',INVITE_LIFETIME_MS,who,who,now).all()
      : await sql('SELECT id,a,b,expires,expires-? AS invitedAt,welcome IS NOT NULL AS ready FROM rooms WHERE (a=? OR b=?) AND expires>? ORDER BY expires DESC LIMIT 100',INVITE_LIFETIME_MS,who,who,now).all();
    return json({who,rooms:rows.results.map(({delivery_room,inviteMessageId,...r})=>({
      ...r,...(delivery_room?{inviteMessageId,deliveryPending:!inviteMessageId}:{})
    }))});
  }
  const [room,act,eid,extra]=path.split('/');
  if(!/^[a-f0-9]{32}$/.test(room)||extra!==undefined)return error(404);
  if(env.MP_PRIVATE_DIRECT_INVITES_OFF==='1'&&['invite','deliver','accept'].includes(act))return error(410);
  const size=Number(request.headers.get('content-length')||0);
  if(size>32000||method==='PUT'&&!size)return error(413);
  if(act==='deliver'){
    if(!durable||method!=='PUT'||eid||size>1024)return error(404);
    const {thread}=await request.json();
    if(typeof thread!=='string'||!/^[a-z0-9-]{6,40}$/.test(thread))return error(400);
    const queued=await sql('SELECT d.* FROM invite_delivery d JOIN rooms r ON r.id=d.room WHERE d.room=? AND d.thread=? AND r.a=? AND r.expires>?',room,thread,who,now).first();
    if(!queued)return error(403);
    if(queued.message_id)return json({ok:true,messageId:queued.message_id,ts:queued.sent_at});
    const lease=now+20000;
    const lock=await sql('UPDATE invite_delivery SET lease_until=? WHERE room=? AND lease_until<=? AND message_id IS NULL',lease,room,now).run();
    if(!lock.meta.changes)return error(409);
    const cid='mp-e2ee-invite:'+room,text='Invited you to try encrypted chat';
    const rel='https://api.misereperdue.com/api/dms/'+thread+'/messages';
    const signal=AbortSignal.timeout(12000);
    try{
      const valid=m=>m&&m.user===me.username&&m.threadId===thread&&m.cid===cid&&m.text===text&&
        typeof m.id==='string'&&m.id.length>0&&m.id.length<=64&&Number.isSafeInteger(m.ts)&&m.ts>0;
      let message;
      if(now-queued.queued_at>=20*60000){
        // An old ambiguous request must not blindly resend after the normal
        // DM dedupe window. Recover the existing receipt if it is still visible.
        const history=await fetch(rel,{headers:{authorization},redirect:'manual',signal});
        if(history.ok)message=(await history.json()).messages?.find(valid);
      }else{
        const response=await fetch(rel,{method:'POST',headers:{authorization,'content-type':'application/json'},
          body:JSON.stringify({text,cid}),redirect:'manual',signal});
        if(response.ok)message=(await response.json()).message;
      }
      if(!valid(message))return error(503);
      await sql('UPDATE invite_delivery SET message_id=?,sent_at=?,lease_until=0 WHERE room=? AND lease_until=?',message.id,message.ts,room,lease).run();
      return json({ok:true,messageId:message.id,ts:message.ts});
    }finally{
      await sql('UPDATE invite_delivery SET lease_until=0 WHERE room=? AND lease_until=?',room,lease).run();
    }
  }
  if(act==='invite'||act==='accept'){
    if(method!=='PUT'||eid||size>32000)return error(400);
    const {packet,key,thread}=await request.json(),p=pin(key);
    if(!p||typeof packet!=='string'||!/^[A-Za-z0-9+/]{40,28000}={0,2}$/.test(packet))return error(400);
    if(act==='invite'){
      const t=(await account('dms')).threads?.find(t=>t.id===thread&&t.kind==='dm'&&t.members.length===2);
      if(!t||!t.members.some(m=>identity(m)===who))return error(403);
      const other=identity(t.members.find(m=>identity(m)!==who));
      if(!other||other.split(':')[0]===device(me))return error(403);
      const statement=sql('INSERT OR IGNORE INTO rooms(id,pair,a,b,offer,pinA,expires) VALUES(?,?,?,?,?,?,?)',room,[who,other].sort().join('|'),who,other,packet,p,now+INVITE_LIFETIME_MS);
      const result=durable?(await db.batch([statement,
        sql('INSERT OR IGNORE INTO invite_delivery(room,thread,queued_at) SELECT id,?,? FROM rooms WHERE id=? AND a=? AND b=?',thread,now,room,who,other)
      ]))[0]:await statement.run();
      return result.meta.changes?json({ok:true},201):error(409);
    }
    const r=await sql('UPDATE rooms SET welcome=?,pinB=? WHERE id=? AND b=? AND welcome IS NULL AND expires>?',packet,p,room,who,now).run();
    return r.meta.changes?json({ok:true}):error(409);
  }
  const row=await sql('SELECT * FROM rooms WHERE id=? AND (a=? OR b=?) AND expires>?',room,who,who,now).first();
  if(!row)return error(403);
  if(act==='setup'&&method==='GET')return json({offer:row.offer,welcome:row.welcome});
  if(!row.welcome)return error(409);
  const actor=device(me),proof=request.headers.get('x-device');
  if(actor!==proof||request.headers.get('x-generation')&&request.headers.get('x-generation')!=='1')return error(401);
  const body=new Uint8Array(await request.arrayBuffer());
  if(!await authorized(request,body,{[actor]:JSON.parse(row.a===who?row.pinA:row.pinB)}))return error(401);
  const after=Number(url.searchParams.get('after')||0);
  if(!Number.isSafeInteger(after)||after<0)return error(400);
  if(method==='GET'&&act==='envelopes'&&!eid){
    const rows=await sql(`SELECT seq,device,kind,data${stamp} FROM frames WHERE room=? AND seq>? ORDER BY seq LIMIT 12`,room,after).all();
    return json({generation:1,envelopes:rows.results.map(r=>({sequence:r.seq,generation:1,device:r.device,update:r.kind==='updates',ciphertext:b64(r.data),...(r.sent_at?{ts:r.sent_at}:{})}))});
  }
  if(method!=='PUT'||!['updates','envelopes'].includes(act)||!/^[a-f0-9]{32}$/.test(eid))return error(404);
  const data=body;
  if(data.length<32||data.length>16384||data[0]||data[1]!==1||data[2]||data[3]!==2)return error(400);
  const hash=b64(await crypto.subtle.digest('SHA-256',body));
  // Compare and append in one statement. An acknowledged retry cannot advance the chain twice.
  const written=await sql(`INSERT OR IGNORE INTO frames(room,seq,device,eid,kind,data,file,digest${stamp})
    SELECT ?,last+1,?,?,?,?,?,?${timed?',?':''} FROM
    (SELECT COALESCE(MAX(seq),0) last,COALESCE(MAX(CASE WHEN kind='updates' THEN seq END),0) refreshed,
     COALESCE(SUM(length(data)+COALESCE(length(file),0)),0) total FROM frames WHERE room=?)
    WHERE last<500 AND total+?<=8388608 AND ? BETWEEN refreshed AND last AND (?!='updates' OR last=?)`,
    room,actor,eid,act,data.buffer,null,hash,...(timed?[now]:[]),room,body.length,after,act,after).run();
  const saved=await sql(`SELECT seq,kind,digest${stamp} FROM frames WHERE room=? AND device=? AND eid=?`,room,actor,eid).first();
  return saved?.digest===hash&&saved.kind===act?json({sequence:saved.seq,...(saved.sent_at?{ts:saved.sent_at}:{})},written.meta.changes?201:200):error(409);
 }catch{return error(503);}
}
