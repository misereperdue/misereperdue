const fs=require('fs'), assert=require('node:assert/strict');
const pw=require('playwright');
const dir=require('path').resolve(__dirname,'..'),engine=process.env.MP_ENGINE||'chromium';
const src=fs.readFileSync(dir+'/src/js/chat.js','utf8'),feed=fs.readFileSync(dir+'/src/js/feed.js','utf8');
const slice=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+a.length));
(async()=>{
const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']}:{});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><div style="height:300px"></div><div id="chat" style="margin-top:700px;"><div class="chat-msgs" style="height:240px;overflow:auto;border:1px solid #555"><div style="height:700px"></div><div tabindex="-1" class="chat-msg" data-id="p">Original</div><div style="height:700px"></div></div></div>');
const result=await page.evaluate(({reply,mp,gest,hold})=>{
 const c=document.querySelector('#chat'), list=c.firstElementChild;
 let selected,offset,closed=0,canceled=0;
 let owned=list;
 const args={c, De:{p:{user:'alex',text:'Original'}}, mpName:(n)=>n, mpToast:()=>{}, mpReactTyping:()=>owned===list, mpChatScrollRoot:()=>owned, mpChatScroll:(top,behavior)=>(owned===list?list:window).scrollTo({top,behavior})};
 const quote=new Function(...Object.keys(args),reply+';return mpReplyQuote({replyTo:"p",id:"q"});')(...Object.values(args));
 c.append(quote);quote.click();
 const jumped=list.scrollTop>100, outer=window.scrollY;
 list.style.cssText='overflow:visible'; owned=document.scrollingElement;
 c.insertAdjacentHTML('beforeend','<div class="dmx-room-nav" style="position:fixed;top:0;height:120px"></div><div class="chat-inputrow" style="position:fixed;bottom:0;height:200px"></div>');
 quote.click();const windowCentered=Math.abs(c.querySelector('.chat-msg').getBoundingClientRect().top+9-(120+innerHeight-200)/2)<3;
 const start=new Function('Ve','MPMediaViewer',mp+'};return mpPhotoViewer;')(()=>{},(d,i)=>{selected=d.media[i];offset=d.createdAt;});
 window.MPMediaViewer=()=>{};
 const make=(src,i)=>{const el=document.createElement('div');el.setAttribute('data-user','alex');el.setAttribute('data-ts',100+i);el.innerHTML='<div class=chat-photo-card>'+(src?'<img class=chat-media src="'+src+'">':'')+'</div>';return el;};
 start([make('',0),make('/first.png',1),make('/second.png',2)],1);
 const v=document.createElement('div'),strip=document.createElement('div'),info=document.createElement('div');v.append(strip,info);document.body.append(v);
 new Function('v','strip','info','RM','close',gest)(v,strip,info,{matches:false},()=>closed++);
 function ev(type,x,y){let e=new Event(type,{bubbles:true,cancelable:true});Object.defineProperty(e,'touches',{value:type==='touchcancel'?[]:[{clientX:x,clientY:y}]});strip.dispatchEvent(e);}
 ev('touchstart',120,100);ev('touchmove',120,250);const moved=strip.style.transform.includes('150px');ev('touchcancel');const cancelRestores=strip.style.transform===''&&closed===0;
 ev('touchstart',120,100);ev('touchmove',120,250);ev('touchend');const releaseCloses=closed===(cancelRestores?1:2);
 new Function('pe','mpReactTypingHold','Nt',hold+';cancelReactionHoldOnScroll();')(1,false,()=>canceled++);
 return {jumped,outer,windowCentered,selected,offset,moved,cancelRestores,releaseCloses,canceled};
},{reply:slice(src,'  function mpChatReplyTarget','  function mpPlaceReply'), mp:slice(src,'  function mpPhotoViewer','    var n = e.map'), gest:slice(feed,'    (function () {\n      var sx = 0','\n  }\n  /* a 64-bit').trim(),hold:slice(src,'    function cancelReactionHoldOnScroll','    function Pt')}.valueOf()).catch(e=>{throw e});
console.log(result);assert.deepEqual(result,{jumped:true,outer:0,windowCentered:true,selected:'c1',offset:101,moved:true,cancelRestores:true,releaseCloses:true,canceled:1});
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
