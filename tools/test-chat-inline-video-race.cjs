const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/js/chat.js'),'utf8');
function harness(){
  const start=source.indexOf('  var mpVidCur = null');
  const end=source.indexOf('  var mpStackCur',start);
  assert.ok(start>=0&&end>start);
  let intersection;
  const document=new EventTarget();
  const c={document, window:{IntersectionObserver:true}};
  c.IntersectionObserver=class{
    constructor(cb){intersection=cb;}
    observe(){}unobserve(){}
  };
  vm.runInNewContext(source.slice(start,end),c);
  return {...c,offscreen:card=>intersection([{isIntersecting:false,target:card}])};
}
function video(){
  const calls=[];
  const v={paused:true,muted:true,play(){
    const promise=new Promise((resolve,reject)=>calls.push({resolve,reject}));
    return promise;
  },pause(){this.paused=true;}};
  const state=new Set(['is-video']);
  const card={isConnected:true,querySelector:()=>v,classList:{contains:s=>state.has(s),add:s=>state.add(s),remove:s=>state.delete(s)}};
  return {v,card,calls};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('losing inline ownership prevents a rejected audio attempt from restarting the old video',async()=>{
  const h=harness(),old=video(),next=video();
  h.mpVidTap(old.card);
  h.mpVidTap(next.card);
  old.calls[0].reject(Error('audio not allowed'));
  await tick();
  assert.equal(old.calls.length,1,'the old card must not retry playback once another video owns inline playback');
  assert.equal(next.calls.length,1);
});
test('going offscreen invalidates the pending muted retry',async()=>{
  const h=harness(),old=video();
  h.mpVidTap(old.card);
  h.offscreen(old.card);
  old.calls[0].reject(Error('audio not allowed'));
  await tick();
  assert.equal(old.calls.length,1);
});
test('active card still retries muted when iOS rejects audio and a superseded attempt cannot stop it',async()=>{
  const h=harness(),old=video();
  h.mpVidTap(old.card);
  old.calls[0].reject(Error('audio not allowed'));
  await tick();
  assert.equal(old.calls.length,2);
  assert.equal(old.v.muted,true);
  h.mpVidTap(old.card);
  assert.equal(old.calls.length,3);
  old.calls[1].reject(Error('old attempt canceled'));
  await tick();
  assert.ok(old.card.classList.contains('is-playing'),'old rejection must not reset the current card');
  old.calls[2].reject(Error('same card, current audio not allowed'));
  await tick();
  assert.equal(old.calls.length,4,'the stale muted failure must not stop the current playback attempt');
});
