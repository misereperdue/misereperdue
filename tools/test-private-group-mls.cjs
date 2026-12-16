// Synthetic device integration test. No production endpoints or credentials.
const {chromium,webkit}=require('playwright');
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {deepEqual}=require('node:assert/strict');

(async()=>{
 const server=createServer((req,res)=>{
  if(req.url==='/')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>MLS group fixture</title>');
  if(!/^\/vendor\/private-v1\/[\w.-]+$/.test(req.url)&&req.url!=='/tools/private-build/group-roster.mjs')return res.writeHead(404).end();
  try{
   const body=readFileSync('.'+req.url);
   res.writeHead(200,{'content-type':req.url.endsWith('.wasm')?'application/wasm':'text/javascript'}).end(body);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const safari=process.env.MP_ENGINE==='webkit';
  browser=await (safari?webkit:chromium).launch(safari?{executablePath:process.env.WEBKIT_PATH}:{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  const result=await page.evaluate(async()=>{
   const {default:init,FixtureDevice:D}=await import('/vendor/private-v1/mp_openmls_fixture.js');
   const {verifyGroupRoster}=await import('/tools/private-build/group-roster.mjs');
   await init();
   const utf8=new TextEncoder(), str=new TextDecoder(), enc=x=>utf8.encode(x);
   const ids=['101','102','103','104'].map(enc);
   const [a,b,c,d]=ids.map(id=>new D(id));
   const approvals=[a,b,c,d].map((client,i)=>({identity:ids[i],key:client.public_key()}));
   const rejects=fn=>{try{fn();return false;}catch{return true;}};
   const open=(target,cipher)=>str.decode(target.open_from(cipher,ids[0]));
   const check=(device,pins,id)=>verifyGroupRoster(device.roster(),pins,id);
   a.create_group();
   const [,welcomeB]=a.add(b.key_package(),ids[1]);b.join(welcomeB);
   const [addC,welcomeC]=a.add(c.key_package(),ids[2]);b.apply_from(addC,ids[0]);c.join(welcomeC);
   const before=approvals.slice(0,3);
   const group=check(a,before);
   check(b,before,group);check(c,before,group);
   const initial=a.seal(enc('First three verified members'));
   const first=[open(b,initial),open(c,initial)];
   const commit=a.remove(ids[2]);b.apply_from(commit,ids[0]);
   const remaining=approvals.slice(0,2);
   check(a,remaining,group);check(b,remaining,group);
   const stale=rejects(()=>check(a,before,group));
   const fresh=a.seal(enc('After removal'));
   const removed=rejects(()=>open(c,fresh));
   const second=open(b,fresh);
   const [addD,welcomeD]=a.add(d.key_package(),ids[3]);b.apply_from(addD,ids[0]);d.join(welcomeD);
   const after=[...remaining,approvals[3]];
   check(d,after,group);
   const history=rejects(()=>open(d,fresh));
   const substituted=rejects(()=>check(d,[...remaining,{identity:ids[3],key:c.public_key()}],group));
   const next=a.seal(enc('After addition'));
   const third=[open(b,next),open(d,next)];
   const stranger=new D(ids[3]), guest=new D(ids[2]);stranger.create_group();
   stranger.add(guest.key_package(),ids[2]);
   const wrongGroup=rejects(()=>check(stranger,[{identity:ids[3],key:stranger.public_key()},{identity:ids[2],key:guest.public_key()}],group));
   return {first,second,third,removed,history,stale,substituted,wrongGroup};
  });
  deepEqual(result,{first:['First three verified members','First three verified members'],second:'After removal',third:['After addition','After addition'],removed:true,history:true,stale:true,substituted:true,wrongGroup:true});
  console.log((safari?'WebKit':'Chromium')+': verified MLS roster, removal, addition, prior-history isolation, wrong key and cross-group rejection.');
 }finally{if(browser)await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
