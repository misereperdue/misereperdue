// Test the shipped CSS transition using the same hidden attribute as the composer.
const assert = require('node:assert/strict');
const path = require('node:path');
const pw = require('playwright');
const engine = process.env.MP_ENGINE || 'chromium';
const stylesheet = path.join(__dirname, '../css/chat-keyboard-scroll.css');
async function inspect(browser, theme, reducedMotion) {
  const page = await browser.newPage({viewport:{width:320,height:680},reducedMotion});
  try {
    await page.setContent(`<!doctype html><html style="--font:system-ui" data-theme="${theme}"><main id="chat">
      <form style="position:relative;margin:70px 16px"><div class="chat-command-hint" data-cue="" hidden><span class="chat-command-menu">
      <svg width="15" height="15"></svg><span><b>+</b> music,</span><span><b>&gt;</b> disappearing</span></span><span class="chat-command-cue"><span data-cue-kind="expiry">Disappears in 24h</span><span data-cue-kind="grim">Ask grim</span></span></div><textarea></textarea></form></main>`);
    await page.addStyleTag({path:stylesheet});
    const pill=page.locator('.chat-command-hint');
    async function transition(hide){
      return pill.evaluate(async (node, hide)=>{
        node.hidden=hide;
        const properties=node.getAnimations().map(a=>a.transitionProperty);
        const launchDisplay=getComputedStyle(node).display;
        // Move to halfway. A real visual transition must be neither fully
        // transparent nor fully opaque, and must keep the outgoing glyphs.
        const active=node.getAnimations();
        for(const anim of active){
          anim.pause();anim.currentTime=anim.effect.getTiming().duration/2;
        }
        const opacity=Number(getComputedStyle(node).opacity), midDisplay=getComputedStyle(node).display;
        active.forEach(a=>a.finish());
        await new Promise(requestAnimationFrame);
        const end=getComputedStyle(node), box=node.getBoundingClientRect(), form=node.parentElement.getBoundingClientRect();
        return {properties,launchDisplay,opacity,midDisplay,endDisplay:end.display,fill:getComputedStyle(node.querySelector(".chat-command-menu")).backgroundColor,
          opacityEnd:Number(end.opacity),left:box.left-form.left,gap:form.top-box.bottom,width:box.width,height:box.height};
      },hide);
    }
    const opened=await transition(false);
    const swaps=await pill.evaluate(node=>{
      const widths=[], phases=[];
      for(const mode of ['expiry','grim','']){
        node.dataset.cue=mode;
        const top=node.querySelector(mode?'[data-cue-kind="'+mode+'"]':'.chat-command-menu');
        // Force the computed transition to resolve against the new state.
        getComputedStyle(top).opacity;
        const nodes=[...node.querySelectorAll('.chat-command-menu,[data-cue-kind]')];
        const own=top.getAnimations();
        phases.push(own.map(a=>a.transitionProperty));
        nodes.flatMap(el=>el.getAnimations()).forEach(a=>a.finish());
        widths.push([node.offsetWidth,node.offsetHeight,Number(getComputedStyle(top).opacity)]);
      }
      return {widths,phases};
    });
    assert.ok(swaps.widths.every(([w,h,opacity])=>w===swaps.widths[0][0]&&h===20&&opacity===1));
    for(const phase of swaps.phases){
      if(reducedMotion==='reduce')assert.deepEqual(phase,[]);
      else assert.ok(phase.includes('opacity')&&phase.includes('transform'),JSON.stringify(phase));
    }
    const closed=await transition(true);
    assert.equal(opened.endDisplay,'flex');assert.equal(closed.endDisplay,'none');
    assert.equal(opened.height,20);assert.ok(opened.width<180);
    assert.equal(opened.left,0);assert.equal(opened.gap,4);
    assert.equal(opened.fill,theme==='dark'?'rgb(255, 255, 255)':'rgb(7, 8, 10)');
    if(reducedMotion==='reduce'){
      assert.deepEqual(opened.properties,[]);assert.deepEqual(closed.properties,[]);
      assert.equal(opened.opacity,1);assert.equal(closed.launchDisplay,'none');
    }else{
      for(const phase of [opened,closed]){
        assert.ok(phase.properties.includes('opacity')&&phase.properties.includes('transform'),JSON.stringify(phase));
        assert.equal(phase.midDisplay,'flex');
        assert.ok(phase.opacity>0 && phase.opacity<1, JSON.stringify(phase));
      }
    }
  }finally{await page.close();}
}
(async()=>{
  const options=engine==='webkit'?{executablePath:process.env.MP_WEBKIT_PATH}:{executablePath:process.env.MP_CHROMIUM_PATH,args:['--no-sandbox']};
  const browser=await pw[engine].launch(options);
  try {
    await inspect(browser,'light','no-preference');
    await inspect(browser,'dark','no-preference');
    await inspect(browser,'dark','reduce');
    console.log(engine+': opening, closing, no-movement preference, unchanged colors and dimensions');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
