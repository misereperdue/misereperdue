const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../js/dock-shelves.js'),'utf8');
const code=src.slice(src.indexOf('    let lastY ='),src.indexOf("    window.addEventListener('scroll'"));
let now=1000, hidden=false, writes=0, modal=false;
const window={scrollY:0,visualViewport:{scale:1}};
const root={matches:()=>false,classList:{
 add(){hidden=true;writes++},remove(){hidden=false;writes++}
}};
const context={window,root,dock:{matches:()=>modal},performance:{now:()=>now},
 document:{scrollingElement:{scrollHeight:1000,clientHeight:600},querySelector:()=>null}};
vm.createContext(context);
vm.runInContext(code,context);
const sample=(y,ms=16)=>{window.scrollY=y;now+=ms;vm.runInContext('trackPage()',context);return hidden;};
assert.equal(sample(90),true,'substantial forward scroll tucks the dock');
assert.equal(sample(83),true,'small reverse jitter does not reveal');
assert.equal(sample(71),false,'deliberate upward scroll reveals');
assert.equal(sample(115),false,'rebound cannot reverse a reveal in flight');
assert.equal(sample(140,200),true,'a fresh down scroll can tuck after recovery');
assert.equal(sample(408),true,'ignore rubber-band beyond bottom');
assert.equal(sample(400),true,'coming back to bottom edge does not reveal');
assert.equal(sample(385),false,'actual upward scrolling reveals');
assert.equal(sample(-18),false,'top rubber-band always settles visible');
assert.equal(sample(2),false);
assert.equal(sample(8),false);
assert.equal(writes,4,'only two deliberate hide/reveal cycles');
modal=true;assert.equal(sample(180,500),false,'a menu keeps the dock available');
assert.match(src,/translate:0 20px/,'do not sweep the full dock through the safe area');
console.log('Dock scroll: reverse jitter, rebound, overscroll, and menu guard verified');
