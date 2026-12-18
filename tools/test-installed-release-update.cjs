const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const src = process.argv[2] || fs.readFileSync(require("node:path").join(__dirname, "../js/app.js"), "utf8");
const first = src.indexOf("(function () {", Math.max(src.indexOf("// Updates reach the home-screen app"),src.indexOf("// iOS can resume an old page")));
const end = src.indexOf('\nif ("serviceWorker" in navigator)', first);
assert.ok(first >= 0 && end > first);
const update = src.slice(first,end).trim();
function run({mine=1282,remote=1283,url="https://misereperdue.com/?dm=33&next=a%2Bb#chat",blocked=""}={}) {
  const listeners={}, timers=[], visits=[], replaces=[];
  let now=1770000000000, calls=0;
  const location={href:url,reload:()=>visits.push(["reload",url]),replace:u=>visits.push(["replace",u])};
  const doc={visibilityState:"visible",activeElement:blocked==="text"?{tagName:"TEXTAREA"}:null,
    querySelector:()=>blocked&&blocked!=="text"?{}:null,
    addEventListener:(key,fn)=>listeners[key]=fn};
  const history={state:{keep:1},replaceState:(state,title,u)=>replaces.push({state,u})};
  const box={location,history,document:doc,URL,MP_PIN:()=>"/sw.js?v="+mine,
    Date:{now:()=>now},setTimeout:fn=>timers.push(fn),addEventListener:(key,fn)=>listeners[key]=fn,
    fetch:()=>{calls++;return Promise.resolve({ok:true,text:()=>Promise.resolve("var SW_VERSION = "+remote+";")});},
    navigator:{serviceWorker:{getRegistration:()=>Promise.resolve({update:()=>Promise.resolve()})}},
    localStorage:{clear:()=>{throw Error("never clear app data");},removeItem:()=>{throw Error("never remove app data");}},
    sessionStorage:{setItem:()=>{throw Error("never persist success while updating");},getItem:()=>null}};
  box.window=box; vm.runInNewContext(update,box);
  const flush=()=>new Promise(r=>setImmediate(r));
  return {visits,replaces,doc,foreground:async()=>{now+=61000;listeners.visibilitychange();await flush();},start:async()=>{timers.shift()?.();await flush();},calls:()=>calls};
}
(async()=>{
  const cold=run();await cold.start();assert.equal(cold.visits.length,1);assert.equal(cold.visits[0][0],"replace","must bypass the stale shell, not just reload it");
  const u=new URL(cold.visits[0][1]);assert.equal(u.hash,"#chat");assert.equal(u.searchParams.get("dm"),"33");assert.equal(u.searchParams.get("next"),"a+b");assert.match(u.searchParams.get("mp-release"),/^1283\.\d+$/);
  const stale=run({url:u.href});await stale.start();assert.deepEqual(stale.visits,[]);assert.deepEqual(stale.replaces,[]);assert.equal(stale.calls(),0);
  await stale.foreground();assert.equal(stale.visits.length,1);assert.notEqual(stale.visits[0][1],u.href,"retry must use a fresh navigation URL");
  await stale.foreground();assert.equal(stale.visits.length,1,"one automatic navigation per boot");
  const fresh=run({mine:1283,url:u.href});await fresh.start();assert.deepEqual(fresh.visits,[]);assert.equal(fresh.replaces.length,1);assert.equal(fresh.replaces[0].u,"https://misereperdue.com/?dm=33&next=a%2Bb#chat");assert.equal(fresh.replaces[0].state.keep,1);
  for (const blocked of ["text","checkout","profile"]) {const busy=run({blocked});await busy.start();assert.deepEqual(busy.visits,[]);}
  console.log("Release navigation bypass, deep link, stale foreground retry, no loop, fresh cleanup and busy protection pass.");
})().catch(err=>{console.error(err);process.exitCode=1;});
