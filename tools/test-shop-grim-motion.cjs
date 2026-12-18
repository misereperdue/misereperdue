// Browser coverage: the old turn glides out without a final jump; the typing trail is one glass silhouette.
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium,webkit,devices}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{for(const theme of ['light','dark'])for(const reducedMotion of ['no-preference','reduce']){
 const p=await browser.newPage({...devices['iPhone 13'],colorScheme:theme,reducedMotion,viewport:{width:390,height:844}});
 await p.setContent('<html data-theme="'+theme+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html{--font:system-ui}body{padding:12px;background:linear-gradient(165deg,'+(theme==='light'?'#c0d5eb,#eee':'#192953,#0b142d')+');}*{box-sizing:border-box}</style><div id="shop-grid"><div class="mp-cd"></div></div>');
 await p.addStyleTag({content:fs.readFileSync('css/shop-ask.css','utf8')});await p.addScriptTag({content:fs.readFileSync('js/shop-ask.js','utf8')});
 const frames=await p.evaluate(async()=>{
   const row=document.querySelector('.mp-ap-messages'),button=document.querySelector('[data-ap-question]'), values=[];
   const t=performance.now();button.click();
   while(performance.now()-t<900){
    await new Promise(requestAnimationFrame);
    const exit=row.querySelector('.mp-ap-retiring'),sent=row.querySelector('.mp-ap-row--sent');
    const op=exit?Number(getComputedStyle(exit).opacity):0;
    values.push({time:performance.now()-t,y:sent.getBoundingClientRect().top,opacity:op,exit:!!exit,track:exit?.getAnimations().some(a=>a.id==='mp-ap-turn-exit'),dots:!!row.querySelector('.mp-ap-typing')});
   }
   return values;
 });
 assert.ok(frames.some(f=>f.dots&&!f.exit),'typing occupies its own row after the old bubble leaves');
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
 await p.getByText(/a clothing label with an online community/).waitFor();
 console.log(theme,reducedMotion,'smooth exit and natural reply order');
 await p.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
