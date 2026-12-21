// Cold-start push route with a blocked inbox and isolated authorized DM rows.
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const src=fs.readFileSync('src/js/dms.js');
const people=[{username:'one',numId:1},{username:'two',numId:2},{username:'three',numId:3}];
const threads=[{id:'dm-one1',kind:'dm',members:people.slice(0,2)},{id:'dm-two2',kind:'group',members:people}];
const html=`<!doctype html><html>
<style>
.dmx-head{position:fixed;top:0;height:60px}.chat-msgs{padding:110px 0}.dmx-receipt{display:inline-block;width:13px;height:13px}.chat-msg{height:36px}.chat-inputrow{position:fixed;bottom:0;height:60px;}
</style><div id="journal" class="on"><div id="chat"><div class="chat-msgs"></div><div class="chat-inputrow"><textarea></textarea></div></div></div><script>
const me=${JSON.stringify(people[0])}, threads=${JSON.stringify(threads)};
window.reads=[];
window.MPChat={getMe:()=>me,api:async(url,opts={})=>{
 if(url==='/api/dms')return new Promise(()=>{}); // stall inbox indefinitely
 const t=threads.find(v=>url.includes(v.id));
 if(t&&url.split('?')[0].endsWith('/messages'))return {ok:true,thread:t,messages:[],seen:{two:1100}};
 if(t&&url.split('?')[0].endsWith('/read')){
   reads.push({id:t.id,body:opts.body});
   if(reads.length===1)throw Error('transient offline');
 }
 return {ok:true};
},dmIngest:id=>{
 const list=document.querySelector('.chat-msgs');
 if(list.querySelector('[data-dm="'+id+'"]'))return;
 for(const [k,username,time] of [['mine1','one',1100],['mine2','one',1200],['theirs','two',1300]]){
  const node=document.createElement('article');node.className='chat-msg';
  Object.assign(node.dataset,{dm:id,id:id+'-'+k,ts:time,user:username});
  node.innerHTML='<div class="chat-msg-main">'+k+'</div>';
  list.append(node);
 }
}};
</script><script src="/default-avatar.js"></script><script src="/dms.js"></script>`;
const server=http.createServer((req,res)=>{
 if(req.url==='/default-avatar.js'){res.setHeader('content-type','text/javascript');return res.end(fs.readFileSync('js/default-avatar.js'));}
 if(req.url==='/dms.js'){res.setHeader('content-type','text/javascript');return res.end(src);}
 if(req.url.startsWith('/?dm=')){res.setHeader('content-type','text/html');return res.end(html);}
 return res.end('{}');
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const webkitMode=process.env.MP_ENGINE==='webkit';
 const browser=await (webkitMode?webkit:chromium).launch(webkitMode?{executablePath:process.env.WEBKIT_PATH}:{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:375,height:780},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  await page.goto('http://127.0.0.1:'+server.address().port+'/?dm=dm-one1#journal');
  await page.waitForFunction(()=>MPDM.state.cur==='dm-one1' && reads.length>=2);
  assert.deepEqual(await page.evaluate(()=>reads.map(x=>x.body.messageId)),['dm-one1-theirs','dm-one1-theirs']);
  await page.waitForFunction(()=>MPDM.notificationReadThrough('dm-one1')===1300);
  assert.equal(await page.evaluate(()=>MPDM.notificationReadThrough('dm-two2')),0);
  assert.ok(page.url().endsWith('/#journal'));
  console.log('Cold DM notification route opens without inbox, retries a failed read, and acknowledges only the opened conversation');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
