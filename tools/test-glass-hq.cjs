// Verify Glass HQ configuration and the old-renderer removal without WebGL.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../src/vendor/hq-controls.jsx'),'utf8');
const shape=src.slice(src.indexOf('function shape(e)'),src.indexOf('\nfunction drop(e)'));
const context=vm.createContext({actionSelector:'action',badgeSelector:'badge',menuSelector:'menu',rowSelector:'row',categorySelector:'category',getComputedStyle:()=>({borderTopLeftRadius:'24px'}),theme:()=> 'dark',badgeTints:{}});
vm.runInContext(shape,context);
const row={classList:{contains:k=>k==='mine'},style:{getPropertyValue:()=>''}};
const fixture=(type,label)=>({classList:{contains:k=>type==='bubble'&&k==='chat-bubble'},closest:s=>s==='button'?{getAttribute:()=>label}:row,matches:s=>s===type,getAttribute:()=> 'true'});
test('action surfaces do not inherit outgoing message tint',()=>{
  assert.equal(context.shape(fixture('action','Reply')).tint,undefined);
  assert.equal(context.shape(fixture('action','Delete message')).tint,'#ef445b');
  assert.equal(context.shape(fixture('bubble','')).tint,'#a9d7f5');
});
test('menu and emoji category use independent optical tint',()=>{
  assert.equal(context.shape(fixture('menu','')).tint,'rgba(11,20,42,.50)');
  assert.equal(context.shape(fixture('category','')).tint,'rgba(169,215,245,.36)');
});
test('no superseded atlas, shelf dot, or badge animation markup is produced',()=>{
  const html=fs.readFileSync(require.resolve('../index.html'),'utf8'),chat=fs.readFileSync(require.resolve('../src/js/chat.js'),'utf8'),shelf=fs.readFileSync(require.resolve('../js/dock-shelves.js'),'utf8');
  assert.ok(!html.includes('mp-mini-library'));
  assert.ok(!chat.includes('everyPillStars')&&!chat.includes('pill-ring'));
  assert.ok(!shelf.includes('shelf-active-dot'));
  assert.match(src,/navFallback=document.createDocumentFragment\(\)/);
  assert.match(chat,/active\.rail\.setAttribute\("data-lg-ignore",""\)/);
});
