// Browser coverage: the old turn glides out without a final jump; the typing trail is one glass silhouette.
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium,webkit,devices}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{for(const theme of ['light','dark'])for(const reducedMotion of ['no-preference','reduce']){
 const p=await browser.newPage({...devices['iPhone 13'],colorScheme:theme,reducedMotion,viewport:{width:390,height:844}});
 await p.setContent('<html data-theme="'+theme+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html{--font:system-ui}body{padding:12px;background:linear-gradient(165deg,'+(theme==='light'?'#c0d5eb,#eee':'#192953,#0b142d')+');}*{box-sizing:border-box}</style><div id="shop-grid" style="display:grid"><details class="st-install"><summary class="a2hs">Get the App</summary><p>Installation guide</p></details><div class="mp-cd"></div></div>');
 for(const f of ['css/site.css','css/shop-install-guide.css'])await p.addStyleTag({content:fs.readFileSync(f,'utf8')});
 await p.addStyleTag({content:fs.readFileSync('css/shop-ask.css','utf8')});await p.addScriptTag({content:fs.readFileSync('js/shop-ask.js','utf8')});
 for(const expanded of [false,true]){
  const gap=await p.evaluate(expanded=>{
    const install=document.querySelector('.st-install');install.open=expanded;
    return document.querySelector('#mp-shop-ask .mp-ap-messages').getBoundingClientRect().top-install.getBoundingClientRect().bottom;
  },expanded);
  assert.ok(gap>=12&&gap<=20,'Get the App to Grim keeps a compact visible gap, including when expanded: '+gap);
 }
 await p.locator('.st-install').evaluate(el=>el.open=false);
 const frames=await p.evaluate(async()=>{
   const row=document.querySelector('.mp-ap-messages'),button=document.querySelector('[data-ap-question]'), values=[];
   const t=performance.now();button.click();
   window.bubbleEntry={sent:getComputedStyle(row.querySelector('.mp-ap-row--sent>.mp-ap-bubble')).animationName,
      sentDuration:getComputedStyle(row.querySelector('.mp-ap-row--sent>.mp-ap-bubble')).animationDuration};

   while(performance.now()-t<900){
    await new Promise(requestAnimationFrame);
    const typing=row.querySelector('.mp-ap-typing');
    if(typing&&!window.bubbleEntry.typing){
      window.bubbleEntry.typing=getComputedStyle(typing).animationName;
      window.bubbleEntry.typingDuration=getComputedStyle(typing).animationDuration;
      window.bubbleEntry.incomingBubble=typing;
    }

    const exit=row.querySelector('.mp-ap-retiring'),sent=row.querySelector('.mp-ap-row--sent');
    const op=exit?Number(getComputedStyle(exit).opacity):0;
    values.push({time:performance.now()-t,y:sent.getBoundingClientRect().top,opacity:op,exit:!!exit,track:exit?.getAnimations().some(a=>a.id==='mp-ap-turn-exit'),dots:!!row.querySelector('.mp-ap-typing')});
   }
   return values;
 });
 assert.ok(frames.some(f=>f.dots&&!f.exit),'typing occupies its own row after the old bubble leaves');
 const entry=await p.evaluate(()=>{const {incomingBubble,...values}=window.bubbleEntry;return values;});
 assert.equal(entry.sent,'mpAPSentArrive');
 assert.equal(entry.typing,'mpAPReceivedArrive');
 if(reducedMotion==='reduce'){assert.equal(entry.sentDuration,'0s');assert.equal(entry.typingDuration,'0s');}

 if(reducedMotion==='no-preference'){
  const anim=frames.filter(f=>f.track);const ys=new Set(anim.map(f=>Math.round(f.y)));
  assert.ok(ys.size>=5,'the prompt moves through several real intermediary positions');
  assert.ok(anim.some(f=>f.opacity<.85&&f.opacity>.15),'old bubble fades across multiple frames');
  const end=frames.findIndex(f=>f.dots&&!f.exit);
  assert.ok(Math.abs(frames[end].y-frames[end-1].y)<4,'no jump when the old bubble is removed');
 }else assert.ok(!frames.some(f=>f.track),'Reduce Motion disables the exit animation');
 const frost=await p.getByRole('status',{name:'Grim is typing'}).evaluate(el=>{
   const shell=el.querySelector('.mp-ap-frost-shell'), style=getComputedStyle(shell);
   return {segments:(style.clipPath.split('M ').length-1), before:getComputedStyle(el,'::before').content, after:getComputedStyle(el,'::after').content};
 });
 assert.deepEqual(frost,{segments:3,before:'none',after:'none'},'one frost layer draws the body and both trail dots');
 if(process.env.MP_GRIM_SHOT)await p.locator('#mp-shop-ask').screenshot({path:'/tmp/grim-unified-'+theme+'.png'});
 const reply=p.getByText(/a clothing label with an online community/);await reply.waitFor();
 assert.ok(await reply.evaluate(el=>el.closest('.mp-ap-bubble')===window.bubbleEntry.incomingBubble),'the finished reply reuses the entering typing bubble');
 console.log(theme,reducedMotion,'smooth exit and natural reply order');
 await p.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
