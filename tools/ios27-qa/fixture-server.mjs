import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
const root=resolve(process.argv[2]||'.');
const port=Number(process.env.QA_PORT||8791);
const asset={'html':'text/html','js':'application/javascript','css':'text/css','svg':'image/svg+xml','png':'image/png','jpg':'image/jpeg','webp':'image/webp','json':'application/json','woff2':'font/woff2'};
const fixture=await readFile(new URL('./fixture.cjs',import.meta.url));
createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://127.0.0.1');
    const pathname=decodeURIComponent(url.pathname);
    let file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+sep)||pathname.includes('/.')){res.writeHead(404).end();return;}
    if(pathname==='/__ios_qa__.js'){res.writeHead(200,{'Content-Type':asset.js}).end(fixture);return;}
    if(pathname.startsWith('/api/media/fixture')){res.writeHead(200,{'Content-Type':asset.svg}).end('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="360"><rect width="240" height="360" fill="#52698e"/></svg>');return;}
    let body=await readFile(file);
    if(pathname==='/')body=body.toString().replace(/<head>/i,'<head><script src="/__ios_qa__.js"></script>').replace('name="apple-mobile-web-app-title" content="Misery"','name="apple-mobile-web-app-title" content="Misery QA"');
    if(pathname==='/webapp.json')body=JSON.stringify({...JSON.parse(body),name:'Misery QA',short_name:'Misery QA'});

    res.writeHead(200,{'Content-Type':asset[extname(file).slice(1)]||'application/octet-stream',
      'Content-Security-Policy':"default-src 'self' blob: data:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-src 'none'",
      'Cache-Control':'no-store'}).end(body);
  }catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log('Isolated fixture ready'));
