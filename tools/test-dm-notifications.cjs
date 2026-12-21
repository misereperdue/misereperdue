const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const app=readFileSync(require.resolve('../js/app.js'),'utf8');
const source=app.slice(app.indexOf('// Only acknowledge alerts'),app.indexOf('// Footer links'));
const settle=()=>new Promise(setImmediate);
test('launch and foreground do not clear unrelated alerts; a confirmed DM clears only that thread through the read cursor',async()=>{
  const doc=new EventTarget(), win=new EventTarget(), sw=new EventTarget(), closed=[];
  const lane=id=>({url:'/?dm='+id+'#journal'});
  const notices=[{data:{...lane('friend-a'),ts:90}},{data:{...lane('friend-a'),ts:110}},
    {data:lane('friend-a')},{data:lane('friend-b')},{data:{url:'/#globe/p12'}}].map((n,i)=>({...n,close(){closed.push(i);}}));
  Object.assign(sw,{ready:Promise.resolve(),getRegistration:async()=>({active:{},getNotifications:async()=>notices})});
  let view='shop',confirmed=0;
  Object.assign(doc,{visibilityState:'visible',querySelector(selector){return selector==='#'+view+'.on'?{}:null;}});
  win.MPDM={target:()=>view==='journal'?'friend-a':null,state:{mode:'dms'},notificationReadThrough:()=>confirmed};
  const ctx={document:doc,window:win,navigator:{standalone:true,serviceWorker:sw},URL,location:new URL('https://misereperdue.com/')};
  vm.runInNewContext(source,ctx);
  await settle();
  assert.deepEqual(closed,[]);
  view='journal'; doc.dispatchEvent(new Event('mp-chat-view-change'));await settle();
  assert.deepEqual(closed,[]);
  confirmed=100;doc.dispatchEvent(new Event('mp-dm-read-confirmed'));await settle();
  assert.deepEqual(closed,[0,2]);
  closed.length=0;view='shop';doc.dispatchEvent(new Event('visibilitychange'));await settle();
  assert.deepEqual(closed,[]);
});
