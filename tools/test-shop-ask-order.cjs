
const {readFileSync}=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const sc={js:readFileSync(process.argv[2]||"src/js/shop-ask.js","utf8")};
class El{
 constructor(tag="",cls=""){Object.assign(this,{tag,cls,dataset:{},children:[],attrs:{},animation:null,style:{}})}
 set className(v){this.cls=v} get className(){return this.cls}
 get classList(){return {contains:v=>this.cls.split(" ").includes(v),add:v=>{if(!this.classList.contains(v))this.cls+=" "+v},toggle:(v,on)=>this.cls=this.cls.split(" ").filter(u=>u!==v).concat(on?[v]:[]).join(" ")}}
 get firstElementChild(){return this.children[0]}
 set innerHTML(v){if(this.tag!=="section")return;const surface=new El("div","mp-ap-surface"),messages=new El("div","mp-ap-messages"),prompts=new El("div","mp-ap-prompts");surface.append(messages,prompts);this.append(surface);}
 setAttribute(k,v){this.attrs[k]=v} removeAttribute(k){delete this.attrs[k]}
 append(...n){for(const e of n){e.parent=this;this.children.push(e)}}
 prepend(e){e.parent=this;this.children.unshift(e)}
 before(e){e.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this),0,e)}
 remove(){if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1);delete this.parent}
 replaceWith(e){this.before(e);this.remove()}
 replaceChildren(...n){for(const x of [...this.children])x.remove();this.append(...n)}
 contains(e){return e===this||this.children.some(x=>x.contains(e))}
 getBoundingClientRect(){return {height:this.children.length*33+3,width:70}}
 animate(frames,opts){const result={frames,opts,cancel(){},id:""};this.animation=result;return result}
 getAnimations(){return this.animation?[this.animation]:[]}
 insertAdjacentHTML(){this.append(new El("svg","mp-ap-tail"))}
 addEventListener(e,cb){this[e]=cb}
 querySelector(s){return this.querySelectorAll(s)[0]}
 querySelectorAll(sel){const selector=sel.split(" ").at(-1),matches=(e)=>selector[0]==="."?e.classList.contains(selector.slice(1)):selector[0]==="["?selector.slice(1,-1) in e.attrs:e.tag===selector; const flat=e=>e.children.flatMap(x=>[x,...flat(x)]);return flat(this).filter(matches)}
}
async function run(reduced){
 const shop=new El("main"),count=new El("div","mp-cd");shop.append(count);
 let next=0,timers=new Map(),now=0;
 const doc={documentElement:new El("html"),createElement:t=>new El(t),getElementById:()=>shop,addEventListener(){}};
 const win={addEventListener(){}};
 vm.runInNewContext(sc.js,{document:doc,window:win,matchMedia(){return {matches:reduced}},MutationObserver:class {observe(){}},setTimeout(fn,delay){timers.set(++next,{fn,t:now+delay});return next},clearTimeout(id){timers.delete(id)}});
 async function advance(t){let hit;while((hit=[...timers].sort((a,b)=>a[1].t-b[1].t)[0])&&hit[1].t<=t){timers.delete(hit[0]);now=hit[1].t;await hit[1].fn()}now=t;}
 const panel=shop.firstElementChild,m=panel.querySelector(".mp-ap-messages"),p=panel.querySelector(".mp-ap-prompts");
 const labels=()=>m.children.map(e=>e.querySelector(".mp-ap-content").textContent??"*typing*");
 assert.deepEqual(labels(),["Ask me a question"]);
 panel.click({target:{closest:()=>p.children[0].children[0]}});
 assert.deepEqual(labels(),["Ask me a question","What’s Misery?"],"user prompt follows the greeting");
 if(!reduced){
  await advance(245);
  const exit=m.children[0].animation;
  assert.equal(m.children[0].className,"mp-ap-retiring");
  assert.equal(exit.id,"mp-ap-turn-exit");
  assert.equal(exit.frames[1].opacity,0,"whole greeting exits");
  assert.equal(m.animation.frames[1].rowGap,"0px","no final jump from the parent grid gap");
  assert.equal(exit.frames[1].height,"0px","old row space closes continuously");
  assert.match(exit.frames[1].transform,/translateY\(calc\(-1/,"old turn climbs up and out");
  await advance(440);
  assert.deepEqual(labels(),["Ask me a question","What’s Misery?"],"rows persist through the exit transition");
 }
 await advance(605);
 assert.deepEqual(labels(),["What’s Misery?","*typing*"],"typing appears below user prompt");
 const typing=m.children.at(-1).querySelector(".mp-ap-bubble");assert.equal(typing.attrs["aria-label"],"Grim is typing");
 await advance(1530);
 assert.deepEqual(labels(),["What’s Misery?","Misery is Misère Perdue: a clothing label with an online community of its own."]);
 assert.equal(typing,m.children.at(-1).querySelector(".mp-ap-bubble"),"reply morph reuses fetched typing row");
 panel.click({target:{closest:()=>p.children[1].children[0]}});
 assert.equal(labels().at(-1),"What’s Globe?");
 await advance(2140);
 assert.deepEqual(labels(),["What’s Globe?","*typing*"]);
 await advance(3100);
 assert.equal(labels().length,2);assert.match(labels()[1],/^Globe is Misery/);
}
(async()=>{await run(false);await run(true);console.log("Grim Shop timeline, fade order, typing and reply reuse pass, standard and reduced motion.")})().catch(e=>{console.error(e.message);process.exit(1)});
