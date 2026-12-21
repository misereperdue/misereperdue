// Runs the DM module on isolated fixture rows; no real accounts or network data.
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const baseline=!!process.env.MP_BASELINE;
const src=fs.readFileSync(baseline?'/tmp/mp-invites-off/src/js/dms.js':'src/js/dms.js');
const people=[{username:'one',numId:1},{username:'two',numId:2},{username:'three',numId:3}];
const threads=[{id:'dm-one1',kind:'dm',members:people.slice(0,2)},{id:'dm-two2',kind:'group',members:people}];
const html=`<!doctype html><html>
<style>
.dmx-head{position:fixed;top:0;height:60px}.chat-msgs{padding:110px 0}.dmx-receipt{display:inline-block;width:13px;height:13px}.chat-msg{height:36px}.chat-inputrow{position:fixed;bottom:0;height:60px;}
</style><div id="journal" class="on"><div id="chat"><div class="chat-msgs"></div><div class="chat-inputrow"><textarea></textarea></div></div></div><script>
const me=${JSON.stringify(people[0])}, threads=${JSON.stringify(threads)};
window.reads=[];
window.MPChat={getMe:()=>me,api:async(url,opts={})=>{
 if(url==='/api/dms')return {ok:true,threads};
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
 if(req.url==='/'){res.setHeader('content-type','text/html');return res.end(html);}
 return res.end('{}');
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const webkitMode=process.env.MP_ENGINE==='webkit';
 const browser=await (webkitMode?webkit:chromium).launch(webkitMode?{executablePath:process.env.WEBKIT_PATH}:{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:375,height:780},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.locator('[data-open=dm-one1]').waitFor();
  await page.evaluate(()=>MPDM.open('dms','dm-one1'));
  const early=page.locator('[data-id=dm-one1-mine1] .dmx-receipt'),latest=page.locator('[data-id=dm-one1-mine2] .dmx-receipt');
  await early.waitFor();assert.equal(await early.getAttribute('aria-label'),'Seen by @two');
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_read',threadId:'dm-one1',user:'three',seenThrough:1200}})));
  await page.waitForTimeout(100);assert.equal(await latest.count(),0);
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_read',threadId:'dm-one1',user:'two',seenThrough:1200}})));
  await latest.waitFor();assert.equal(await early.count(),0);
  await page.waitForFunction(()=>reads.length>=2);
  assert.deepEqual(await page.evaluate(()=>reads.map(x=>x.body.messageId)),['dm-one1-theirs','dm-one1-theirs']);
  await page.evaluate(()=>{
    const row=document.querySelector('[data-id=dm-one1-mine2]').cloneNode(true);
    row.querySelector('.dmx-receipt').remove();
    Object.assign(row.dataset,{id:'opt-test',ts:1400});
    document.querySelector('.chat-msgs').append(row);
    document.dispatchEvent(new CustomEvent('mp-dm',{detail:{t:'dm_read',threadId:'dm-one1',user:'two',seenThrough:1400}}));
  });
  await page.waitForTimeout(100);
  await page.evaluate(()=>{
    document.querySelector('[data-id=opt-test]').dataset.id='confirmed';
    document.dispatchEvent(new CustomEvent('mp-chat-row-confirmed',{detail:'dm-one1'}));
  });
  await page.locator('[data-id=confirmed] .dmx-receipt').waitFor();
  assert.equal(await latest.count(),0);
  await page.evaluate(()=>{
    const row=document.querySelector('[data-id=dm-one1-theirs]').cloneNode(true);
    Object.assign(row.dataset,{id:'covered',ts:1500});
    row.style.marginTop='900px';
    document.querySelector('.chat-msgs').append(row);
    window.dispatchEvent(new Event('resize'));
  });
  await page.waitForTimeout(240);
  assert.equal(await page.evaluate(()=>reads.some(r=>r.body.messageId==='covered')),false);
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await page.waitForFunction(()=>reads.some(r=>r.body.messageId==='covered'));
  await page.evaluate(()=>{window.scrollTo(0,0);MPDM.open('dms')});
  await page.evaluate(()=>MPDM.open('dms','dm-two2'));
  await page.waitForFunction(()=>window.reads.some(r=>r.id==='dm-two2'&&r.body.messageId==='dm-two2-theirs'));
  assert.equal(await page.locator('[data-id=dm-two2-mine1] .dmx-receipt').getAttribute('aria-label'),'Seen by @two');
  console.log('Regular receipts: solo history recovery, live receipt update and outsider rejection; group legacy read and display preserved');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
