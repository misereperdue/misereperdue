// Chromium only. Sample stable frames after the real fixture has loaded.
// Allow occasional layout for timestamps, the countdown and network updates.
const assert = require('node:assert/strict');
module.exports = async function checkFrameLayout(page, scroll) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Performance.enable');
    const count = async () => (await cdp.send('Performance.getMetrics')).metrics
      .find(m => m.name === 'LayoutCount').value;
    await page.waitForTimeout(1300);
    const before = await count();
    await page.evaluate(async scroll => {
      const el = scroll ? MPChat.scrollRoot() : document.scrollingElement, start = el.scrollTop;
      for (let i = 0; i < 75; i++) {
        if (scroll) el.scrollTop = el.scrollHeight * (1 - (i % 40) / 45);
        await new Promise(requestAnimationFrame);
      }
      el.scrollTop = start;
    }, scroll);
    const layouts = await count() - before;
    console.log(scroll ? 'DM scroll' : 'Shop idle', layouts, 'layouts in 75 frames');
    assert.ok(layouts < 15, 'unexpected recurring layout');
  } finally {
    await cdp.detach();
  }
};
