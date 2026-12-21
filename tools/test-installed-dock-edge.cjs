const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const src = fs.readFileSync(require.resolve("../src/js/dock.js"), "utf8");
const piece = src.slice(src.indexOf("  const installedIOS ="),src.indexOf("  // Standalone WebKit can keep"));
function scenario(standalone) {
  let bottom = 844, correction = 0, id = 0;
  const timers = new Map(), frames = new Map();
  const viewport = {scale:1,height:844,offsetTop:0};
  const document = new EventTarget();
  document.activeElement = {};
  document.createElement = () => ({style:{},setAttribute(){},getBoundingClientRect:()=>({bottom})});
  const window = Object.assign(new EventTarget(), {visualViewport:viewport,scrollY:0});
  const html = {clientHeight:844,scrollHeight:1444,classList:{contains:()=>standalone},style:{
    setProperty(k,v){assert.equal(k,"--mpd-rest-edge-adjust");correction=parseInt(v,10);},
    removeProperty(){correction=0;}
  }};
  const context={window,document,html,navigator:{standalone,userAgent:"iPhone"},innerHeight:844,screen:{height:844},
    dock:{after(){}}, isField:el=>el.field === true,
    setTimeout:fn=>{timers.set(++id,fn);return id;}, clearTimeout:k=>timers.delete(k),
    requestAnimationFrame:fn=>{frames.set(++id,fn);return id;}
  };
  const frame=()=>{const run=[...frames.values()];frames.clear();run.forEach(fn=>fn());};
  const later=()=>{const run=[...timers.values()];timers.clear();run.forEach(fn=>fn());frame();};
  vm.runInNewContext(piece+"\nrecheckRestingEdge();",context);
  frame();
  assert.equal(correction,0);
  bottom=790; // fixed bounds lag, without a resize event
  later();
  assert.equal(correction,standalone?54:0);
  bottom=844;
  for(const rebound of [-16,635]){
    window.scrollY=rebound;
    window.dispatchEvent(new Event("resize"));
    frame();
    assert.equal(correction,standalone?54:0,"never reseat the fixed dock during native rebound");
  }
  window.scrollY=600;bottom=790;
  document.activeElement = {field:true};
  document.dispatchEvent(new Event("focusin"));
  frame();
  assert.equal(correction,0,"cannot carry a resting correction into typing");
  document.activeElement = {};
  document.dispatchEvent(new Event("focusout"));
  viewport.height = 680;
  frame();
  assert.equal(correction,0,"never offset a keyboard-sized viewport");
  viewport.height=844;
  later();
  assert.equal(correction,standalone?54:0,"late keyboard recovery is rechecked");
  document.dispatchEvent(new Event("visibilitychange"));
  frame();
  document.hidden=true;
  bottom=844;
  later();
  assert.equal(correction,standalone?54:0,"no writes while backgrounded");
  document.hidden=false;
  document.dispatchEvent(new Event("visibilitychange"));
  frame();
  assert.equal(correction,0,"clear compensation when edges agree");
}
scenario(true);scenario(false);
console.log("installed dock rest-edge lifecycle: pass");
