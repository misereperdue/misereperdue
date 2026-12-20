const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
let p={readyState:1}, d='token', s={username:'fixture'}, publicPolls=0, dmsPolls=0, reconnects=0;
let tick=0,lastPublicCatchUp=-Infinity,lastHistorySync=0,timers=[],hooks={};
const Date={now:()=>tick}, S={cur:"fixture-thread"};
const document={hidden:false,addEventListener:(type,f)=>hooks[type]=f};
const window={addEventListener:(type,f)=>hooks[type]=f};
const ut=()=>{publicPolls++;lastPublicCatchUp=tick;};
const ot=()=>{reconnects++;};
const catchUpDM=()=>{dmsPolls++;lastHistorySync=tick;};
const C=()=>({hasLiveChatSocket});
const threadVisible=()=>!document.hidden;
const setInterval=(fn,ms)=>timers.push({fn,ms});
const chat=fs.readFileSync(path.join(__dirname,'../src/js/chat.js'),'utf8');
const dms=fs.readFileSync(path.join(__dirname,'../src/js/dms.js'),'utf8');
const chatStart = chat.indexOf('  function hasLiveChatSocket');
const dmsEnd = dms.indexOf('  window.addEventListener("pagehide",dropWarmThread)');
const chatPart = chat.slice(chatStart).match(/^([\s\S]*?window.addEventListener\("pageshow", liveChatCatchUp\);)/)?.[1];
const dmsPart = dms.slice(dms.lastIndexOf('  setInterval(function()',dmsEnd),dmsEnd);
assert.ok(chatPart&&dmsPart,'test must exercise the actual scheduling functions');
const ctx=vm.createContext({
  p,d,s,get lastPublicCatchUp(){return lastPublicCatchUp;},get lastHistorySync(){return lastHistorySync;},
  Date,S,document,window,ut,ot,catchUpDM,C,threadVisible,setInterval
});
const hasLiveChatSocket=()=>ctx.hasLiveChatSocket();
vm.runInContext(chatPart+dmsPart,ctx);

function until(end) {
 while(tick<end) {
  tick+=1000;
  for(const timer of timers) if(tick%timer.ms===0) timer.fn();
 }
}
until(90000);
assert.equal(publicPolls,3);
assert.equal(dmsPolls,2);
assert.equal(reconnects,0);
document.hidden=true;until(125000);
assert.equal(publicPolls,3);
assert.equal(dmsPolls,2);
document.hidden=false;hooks.visibilitychange({type:'visibilitychange'});hooks.focus({type:'focus'});
assert.equal(publicPolls,4); // focus+resume events do not duplicate
ctx.p={readyState:3};until(140000);
assert.equal(publicPolls,7);assert.equal(dmsPolls,3);assert.equal(reconnects,3);
console.log('90 seconds healthy: 3 public + 2 DM catch-ups (was 18 + 6); hidden silent; resume/reconnect passes');
