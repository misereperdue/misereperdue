// Independent preview binding. Never forward group ciphertext, accounts or
// session tokens to the normal production DM API.
export async function onRequest({request,env}){
  const url=new URL(request.url);
  const deny=status=>new Response(null,{status,headers:{'cache-control':'private, no-store'}});
  if(!url.hostname.endsWith('.pages.dev')||env.MP_PRIVATE_CHAT_PREVIEW!=='1'||
     env.MP_PRIVATE_GROUP_PREVIEW!=='1'||!env.PRIVATE_GROUP_PREVIEW_WORKER)return deny(404);
  if(!/^\/api\/private-group\/[a-z0-9-]{6,40}\/(state|enroll|publish|ack|send|messages)$/.test(url.pathname))return deny(404);
  if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return deny(403);
  // The signed request binds this public URL. Do not rewrite it.
  return env.PRIVATE_GROUP_PREVIEW_WORKER.fetch(request);
}
