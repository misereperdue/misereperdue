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

test('Glass HQ uses a bounded mobile raster budget while desktop retains native quality',async()=>{
  const {glassBudget}=await import('./hq-render-budget.mjs');
  const mobile=glassBudget(true,3,false),gesture=glassBudget(true,3,true),desktop=glassBudget(false,3,false);
  assert.equal(mobile.dpr,1.5);
  assert.equal(mobile.frameMs,1000/15);
  assert.equal(mobile.captureMs,100);
  assert.equal(gesture.frameMs,0);
  assert.equal(gesture.captureMs,50);
  assert.equal(desktop.dpr,3);
  assert.equal(desktop.frameMs,0);
  assert.equal(desktop.captureMs,0);
});
test('scene budget reduces real shader work without dropping newly added or first-ready surfaces',async()=>{
  const {shouldCapture,shouldDraw}=await import('./hq-render-budget.mjs');
  assert.equal(shouldDraw(16,0,1000/15,false),false);
  assert.equal(shouldDraw(16,0,1000/15,true),true);
  assert.equal(shouldDraw(70,0,1000/15,false),true);
  assert.equal(shouldCapture(true,false,20,0,100,false),false);
  assert.equal(shouldCapture(true,false,100,0,100,false),true);
  assert.equal(shouldCapture(false,true,20,0,100,false),true);
  assert.equal(shouldCapture(true,false,20,0,100,true),true);
  assert.equal(shouldCapture(false,false,100,0,100,false),false);
});

test('a 60 Hz passive mobile session budgets shader frames and DOM captures independently',async()=>{
  const {glassBudget,shouldDraw,shouldCapture}=await import('./hq-render-budget.mjs');
  let lastDraw=-Infinity,lastCapture=-Infinity,draws=0,captures=0;
  const budget=glassBudget(true,3,false);
  for(let i=0;i<600;i++){
    const now=i*1000/60;
    if(!shouldDraw(now,lastDraw,budget.frameMs,false))continue;
    lastDraw=now;draws++;
    if(shouldCapture(true,false,now,lastCapture,budget.captureMs,false)){
      lastCapture=now;captures++;
    }
  }
  assert.ok(draws<=150&&draws>100,{draws});
  assert.ok(captures<=100&&captures>60,{captures});
  assert.equal((budget.dpr/3)**2,.25);
});
