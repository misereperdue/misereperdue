// Verify Glass HQ configuration and the old-renderer removal without WebGL.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../src/vendor/hq-controls.jsx'),'utf8');
const shape=src.slice(src.indexOf('function shape(e)'),src.indexOf('\nfunction drop(e)'));
const context=vm.createContext({actionSelector:'action',badgeSelector:'badge',menuSelector:'menu',rowSelector:'row',postSelector:'post',categorySelector:'category',getComputedStyle:()=>({borderTopLeftRadius:'24px'}),theme:()=> 'dark',badgeTints:{}});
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
test('light incoming bubbles keep a readable regular glass tint',()=>{
  const light=vm.createContext({actionSelector:'action',badgeSelector:'badge',menuSelector:'menu',rowSelector:'row',postSelector:'post',categorySelector:'category',getComputedStyle:()=>({borderTopLeftRadius:'24px'}),theme:()=> 'light',badgeTints:{}});
  vm.runInContext(shape,light);
  const bubble=fixture('bubble','');
  bubble.classList.contains=k=>k==='chat-bubble';
  bubble.closest=()=>null;
  assert.equal(light.shape(bubble).tint,'rgba(236,240,247,.78)');
  assert.equal(light.shape(bubble).material,'regular');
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
test('touch devices sleep Glass HQ for the whole scroll, even while the dock tab bar is driven',async()=>{
  const {touchEngineSleep,touchInteractive,glassBudget}=await import('./hq-render-budget.mjs');
  assert.equal(touchEngineSleep(true,true),true);
  assert.equal(touchEngineSleep(true,false),false);
  assert.equal(touchEngineSleep(false,true),false);
  assert.equal(touchInteractive(0),false);
  assert.equal(touchInteractive(1),true);
  assert.equal(glassBudget(true,3,touchInteractive(0)).frameMs,1000/15);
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

test('only repeated bubble and badge surfaces can use a neutral cached glass plate',async()=>{
 const {plateKind,plateBackdrop,plateKey,plateUsesThemeBackdrop}=await import('../src/vendor/hq-plate-cache.mjs');
 assert.equal(plateKind(true,false),'bubble');
 assert.equal(plateKind(false,true),'badge');
 assert.equal(plateKind(false,false),null);
 assert.equal(plateKind(false,false,true,false),'row');
 assert.equal(plateKind(false,false,false,true),'post');
 assert.equal(plateKind(false,false,false,false,true),'chrome');
 assert.equal(plateUsesThemeBackdrop('bubble'),true);
 assert.equal(plateUsesThemeBackdrop('badge'),true);
 assert.equal(plateUsesThemeBackdrop('row'),false);
 assert.equal(plateUsesThemeBackdrop('post'),false);
 assert.equal(plateUsesThemeBackdrop('chrome'),false);
 assert.deepEqual(plateBackdrop('dark'),[7/255,15/255,41/255,1]);
 assert.deepEqual(plateBackdrop('light'),[1,1,1,1]);
 const options={appearance:'dark',radius:19,material:'clear'};
 assert.notEqual(plateKey('dark',options,120,40),plateKey('light',options,120,40));
 assert.equal(plateKey('dark',options,120,40),plateKey('dark',options,121,40));
 assert.notEqual(plateKey('dark',options,120,40),plateKey('dark',options,128,40));
 assert.notEqual(plateKey('dark',options,120,40),plateKey('dark',{...options,tint:'#a9d7f5'},120,40));
});
test('glass plate cache is bounded and evicts hidden surfaces before visible ones',async()=>{
 const {plateEvictions}=await import('../src/vendor/hq-plate-cache.mjs');
 const list=Array.from({length:42},(_,i)=>({id:i,pixels:100000,visible:i%2===0,lastUsed:i}));
 const removed=plateEvictions(list);
 const remaining=list.filter(e=>!removed.includes(e.id));
 assert.ok(remaining.length<=36);
 assert.ok(remaining.reduce((s,e)=>s+e.pixels,0)<=2400000);
 assert.ok(removed.every(i=>i%2===1));
 assert.equal(removed[0],1);
});

test('a completed neutral shader frame leaves the live registry and becomes a retained DOM layer',async()=>{
  const {plateEvictions}=await import('../src/vendor/hq-plate-cache.mjs');
  const frame={width:200,height:60,hidden:false,style:{width:'200px'}};
  const layer={querySelector:()=>frame};
  let removed=0,retained=0,observed=0;
  const element={},host={querySelector:()=>layer,prepend:l=>{assert.equal(l,layer);retained++}};
  const h={plate:'bubble',state:'warming',surface:{remove:()=>removed++},host};
  const ctx=vm.createContext({handles:new Map([[element,h]]),visibleBubbles:new Set([element]),plateEvictions,plateClock:0,drop:()=>assert.fail('must not evict the only plate'),plateResize:{observe:()=>observed++},rememberPlate:()=>{}});
  vm.runInContext(src.slice(src.indexOf('function cacheFrame(e,h)'),src.indexOf('\nfunction markDrawn(e,h)')),ctx);
  ctx.cacheFrame(element,h);
  assert.equal(h.state,'cached');
  assert.equal(h.surface,null);
  assert.equal(h.layer,layer);
  assert.equal(h.pixels,12000);
  assert.equal(removed,1);
  assert.equal(retained,1);
  assert.equal(observed,1);
  ctx.cacheFrame(element,h);
  assert.equal(removed,1,'retained frame does not redraw');
});

test('legacy bubble sheen and menu frost are gone from the source surfaces',()=>{
  const css=fs.readFileSync(require.resolve('../src/css/site.css'),'utf8');
  assert.ok(!css.includes('--chat-bubble-night-sheen'));
  assert.ok(!css.includes('--chat-bubble-glass-shadow'));
  assert.match(css,/chat-msg:not\(\.mine\) \.chat-bubble[\s\S]{0,80}color-mix/);
  assert.match(css,/\.chat-reply-tray\{[^}]*background-image:none/);
  assert.match(css,/html\.mp-hq-ui #mp-dock \.nv-glass\{[^}]*backdrop-filter:none/);
  assert.match(css,/\.chat-sheet-blur\s*\{[^}]*backdrop-filter:\s*none/);
  assert.ok(!css.includes('.fm-sheet,.fm-edit,.fm-cf{background-image:linear-gradient'));
  assert.ok(!css.includes('background:linear-gradient(180deg,color-mix(in srgb,var(--dg-a) 79%,var(--bg))'));
  assert.match(css,/html\.mp-bnav #forum\.on \.gl-nav :is\(\.fd-tabs,\.gl-search\)\{[^}]*backdrop-filter:none/);
  const pocket=fs.readFileSync(require.resolve('../css/chat-pocket.css'),'utf8');
  assert.ok(!pocket.includes('background-image:var(--lg-sheen)'));
});
test('the new glass skin is present in the initial HTML and inbox hold tray is not an optical surface',()=>{
 const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 assert.match(html,/<html[^>]*class="[^"]*mp-hq-ui[^"]*"[^>]*data-hq-gpu="warming"/);
 const menu=src.match(/const menuSelector=\[([^\n]+)\]\.join/)[1];
 assert.ok(!menu.includes('.dmx-actions-tray'));
 assert.equal(context.shape(fixture('row','')).interactive,false);
 assert.equal(context.shape(fixture('post','')).interactive,false);
});
test('dock profile reveal starts next to the actual icon, not across an entire strip',()=>{
 const profile=fs.readFileSync(require.resolve('../src/js/profile-cards.js'),'utf8');
 const code=profile.slice(profile.indexOf('function dockRevealClip('),profile.indexOf('\n  function collapseToShelf('));
 const ctx=vm.createContext({});vm.runInContext(code,ctx);
 assert.equal(ctx.dockRevealClip({left:20,top:300,width:350,height:500},{x:340,y:776},40),'inset(456px 10px 4px 300px round 20px)');
});

test('initial fallback remains until a real optical canvas has dimensions',()=>{
 const element={classList:{add:()=>{element.rendered=true}}};
 const h={host:{querySelector:()=>({width:300,height:150,hidden:false,style:{width:''}})}};
 let cached=0;
 const ctx=vm.createContext({handles:new Map([[element,h]]),cacheFrame:()=>cached++});
 vm.runInContext(src.slice(src.indexOf('function markDrawn(e,h)'),src.indexOf('\nfunction activateBadge(e,h)')),ctx);
 ctx.markDrawn(element,h);
 assert.equal(element.rendered,undefined);
 assert.equal(cached,0);
 h.host.querySelector=()=>({width:300,height:150,hidden:false,style:{width:'300px'}});
 ctx.markDrawn(element,h);
 assert.equal(element.rendered,true);
 assert.equal(cached,1);
});
