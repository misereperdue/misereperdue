// Isolated staging delivery. Provision the public pins out of band, never from a request.
const utf8=new TextEncoder();
const signature={name:'ECDSA',hash:'SHA-256'};
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
async function canonical(url,method,headers,body){
  const digest=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',body)));
  return utf8.encode(JSON.stringify(['mp-delivery-v1',url.origin,url.pathname,url.search,method,
    ...['x-device','x-time','x-nonce','x-generation','content-type'].map(h=>headers.get(h)),digest]));
}
export async function signedRequest(url,device,key,method='GET',body=new Uint8Array(),generation,now=Date.now()){
  const headers=new Headers({'x-device':device,'x-time':String(now),
    'x-nonce':hex(crypto.getRandomValues(new Uint8Array(16)))});
  if(method==='PUT')headers.set('content-type',generation===undefined?'application/json':'application/octet-stream');
  if(generation!==undefined)headers.set('x-generation',String(generation));
  const payload=await canonical(new URL(url),method,headers,body);
  headers.set('x-proof',hex(new Uint8Array(await crypto.subtle.sign(signature,key,payload))));
  return new Request(url,{headers,method,body:method==='GET'?undefined:body,
    cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
}
export async function authorized(request,body,pins){
  const h=request.headers, id=h.get('x-device'), proof=h.get('x-proof');
  if(!id||!/^[a-z0-9]{1,32}$/.test(id)||!Object.hasOwn(pins||{},id)||
    !/^[a-f0-9]{128}$/.test(proof)||!/^[a-f0-9]{32}$/.test(h.get('x-nonce'))||
    !/^\d{13}$/.test(h.get('x-time'))||Math.abs(Date.now()-Number(h.get('x-time')))>60000)return false;
  try{
    const key=await crypto.subtle.importKey('jwk',pins[id],{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    return await crypto.subtle.verify(signature,key,unhex(proof),await canonical(new URL(request.url),request.method,h,body));
  }catch{return false;}
}
