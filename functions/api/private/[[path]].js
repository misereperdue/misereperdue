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
  if(path==='rooms'&&method==='GET'){
    await sql('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires<=? LIMIT 4)',now).run();
    const rows=await sql('SELECT id,a,b,expires,expires-? AS invitedAt,welcome IS NOT NULL AS ready FROM rooms WHERE (a=? OR b=?) AND expires>? ORDER BY expires DESC LIMIT 100',INVITE_LIFETIME_MS,who,who,now).all();
    return json({who,rooms:rows.results});
  }
  const [room,act,eid,extra]=path.split('/');
  if(!/^[a-f0-9]{32}$/.test(room)||extra!==undefined)return error(404);
  const size=Number(request.headers.get('content-length')||0);
  if(size>32000||method==='PUT'&&!size)return error(413);
  if(act==='invite'||act==='accept'){
    if(method!=='PUT'||eid||size>32000)return error(400);
    const {packet,key,thread}=await request.json(),p=pin(key);
    if(!p||typeof packet!=='string'||!/^[A-Za-z0-9+/]{40,28000}={0,2}$/.test(packet))return error(400);
    if(act==='invite'){
      const t=(await account('dms')).threads?.find(t=>t.id===thread&&t.kind==='dm'&&t.members.length===2);
      if(!t||!t.members.some(m=>identity(m)===who))return error(403);
      const other=identity(t.members.find(m=>identity(m)!==who));
      if(!other||other.split(':')[0]===device(me))return error(403);
      const result=await sql('INSERT OR IGNORE INTO rooms(id,pair,a,b,offer,pinA,expires) VALUES(?,?,?,?,?,?,?)',room,[who,other].sort().join('|'),who,other,packet,p,now+INVITE_LIFETIME_MS).run();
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
