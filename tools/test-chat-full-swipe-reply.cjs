const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../src/js/chat.js'),'utf8');
const helper=src.indexOf('  function mpReplyFromMessageAction(');
const from=src.indexOf('  if(!document._chatActionsDelegated)');
const to=src.indexOf('  function ke()',from);
assert.ok(from>=0&&to>from);
const gestures=(helper<0?'':src.slice(helper,src.indexOf('  function mpOpenMessageActions(',helper)))+src.slice(from,to);
function swipe({dx,dy=0,x=65,mine=false,canReply=true,cancel=false,retract=false,endDx,untrusted=false,remove=false}){
 const handlers={},classes=new Set(mine?['mine']:[]),state={reply:[],closed:0};
 const row={isConnected:true,classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},style:{removeProperty() {}}};
 const bubble={closest:()=>row};
 const target={closest:s=>s.startsWith('#chat')?bubble:null};
 const document={addEventListener:(name,fn)=>handlers[name]=fn,dispatchEvent:e=>state.reply.push(e.detail)};
 const ctx=vm.createContext({document,window:{addEventListener(){}},innerWidth:390,
  clearTimeout(){},setTimeout(){},cancelAnimationFrame(){},requestAnimationFrame:()=>1,
  mpActionDrag:null,mpMessageActions:null,
  mpMessageActionOptions:()=>({canReply,id:'message-9',mayDelete:()=>mine}),
  mpOpenMessageActions:()=>{if(!mine&&!canReply)return false;ctx.mpMessageActions={row,rail:{inert:true},dragDistance:44};return true;},
  mpCloseMessageActions:()=>{state.closed++;ctx.mpMessageActions=null;},
  CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},
  // Mirror CHAT action's synchronous composer event; focus is asserted below.
  });
 vm.runInContext(gestures,ctx);
 const point=(deltaX,deltaY)=>({identifier:4,clientX:x+deltaX,clientY:100+deltaY});
 const ev=(touches,changedTouches=touches)=>({touches,changedTouches,target,isTrusted:!untrusted,cancelable:true,preventDefault(){this.prevented=true;}});
 handlers.touchstart(ev([point(0,0)]));
 handlers.touchmove(ev([point(dx,dy)]));
 if(retract)handlers.touchmove(ev([point(42,0)]));
 if(remove)row.isConnected=false;
 if(cancel)handlers.touchcancel(ev([]));
 else handlers.touchend(ev([], [point(endDx??(retract?42:dx),dy)]));
 return {...state,open:classes.has('chat-actions-open')};
}
const incoming=swipe({dx:130});
assert.equal(incoming.reply.length,1,'full incoming swipe should use Reply without another tap');
assert.equal(incoming.reply[0].id,'message-9');
assert.equal(incoming.reply[0].focus,true,'trusted touchend opens the keyboard in the same event');
assert.equal(incoming.open,false,'no second action rail in committed reply');
assert.equal(swipe({dx:130,untrusted:true}).reply[0].focus,false,'synthetic swipe does not request native keyboard');
assert.equal(swipe({dx:49}).open,true,'short swipes retain the Reply button');
assert.equal(swipe({dx:-135,mine:true}).open,true,'outgoing delete swipe remains two steps');
for(const fixture of [{dx:-130},{dx:130,cancel:true},{dx:130,canReply:false},{dx:130,x:15},{dx:130,retract:true},{dx:130,endDx:40},{dx:32,dy:120},{dx:130,remove:true}]){
 assert.equal(swipe(fixture).reply.length,0,JSON.stringify(fixture));
}
assert.equal(swipe({dx:86,endDx:132}).reply.length,1,'end point counts even when the last move sample falls short');
console.log('chat full swipe reply: short action, outgoing delete, cancel, reversal, edge, vertical, and trust guards passed');
