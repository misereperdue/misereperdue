// Forward only to the explicitly enabled encrypted group relay. Never
// rewrite the signed URL, fall back to an ordinary DM, or cache a response.
export async function onRequest({request,env}){
  const url=new URL(request.url);
  const deny=status=>new Response(null,{status,headers:{'cache-control':'private, no-store'}});
  const preview=url.hostname.endsWith('.pages.dev')&&env.MP_PRIVATE_CHAT_PREVIEW==='1'&&env.MP_PRIVATE_GROUP_PREVIEW==='1';
  const beta=url.hostname==='misereperdue.com'&&env.MP_PRIVATE_CHAT_BETA==='1'&&env.MP_PRIVATE_GROUP_BETA==='1';
  const worker=preview?env.PRIVATE_GROUP_PREVIEW_WORKER:beta?env.PRIVATE_GROUP_WORKER:null;
  if(!worker)return deny(404);
  if(!/^\/api\/private-group\/[a-z0-9-]{6,40}\/(state|enroll|publish|ack|send|messages)$/.test(url.pathname))return deny(404);
  if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return deny(403);
  // The signed request binds this public URL. Do not rewrite it.
  return worker.fetch(request);
}
