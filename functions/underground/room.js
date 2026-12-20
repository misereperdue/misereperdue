// Only this staging alias can relay the isolated alpha.
export function onRequest({request}){
 const url=new URL(request.url);
 if(url.origin!=='https://codex-underground-alpha.misereperdue.pages.dev'||request.headers.get('Origin')!==url.origin||request.headers.get('Upgrade')!=='websocket')return new Response(null,{status:404});
 return fetch('https://mp-underground-alpha.freeglory416.workers.dev/room',{headers:{Upgrade:'websocket',Origin:url.origin}});
}
