// Render N style options for one part of the real site, in light and dark, and build one contact sheet.
// This is how dc picks designs: real UI, every option side by side, numbered.
//
// Usage: python3 -m http.server 8811 &   then
//   NODE_PATH=$(npm root -g) node tools/shot-variants.cjs config.json [outDir]
//
// config.json:
// {
//   "hash": "shop",                                  page to load (signed-in, API mocked)
//   "setup": "MPOpenProfile()",                      JS run once after load (open the thing)
//   "wait": ".mp-profile-bar .mp-settings-group",    selector to wait for after setup
//   "clip": ".mp-profile-bar .mp-settings-group",    every match is unioned into the screenshot box
//   "states": [{"name":"closed","js":"..."}, {"name":"open","js":"..."}],
//   "variants": [{"name":"Grouped list","css":"..."}, ...]   CSS injected per option ("" = current)
// }
// Writes <scheme>-<variant>-<state>.png and sheet-light.png / sheet-dark.png in outDir.
const { chromium } = require(process.env.MP_PLAYWRIGHT || 'playwright');
const fs = require('fs'), path = require('path');
const C = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const OUT = process.argv[3] || '/tmp/mp-variants';
const BASE = process.env.MP_BASE || 'http://localhost:8811';
const states = C.states && C.states.length ? C.states : [{ name: 'shot', js: '' }];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 1300 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: scheme, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    const me = { username: 'alex', points: 900, numId: 42, createdAt: Date.parse('2025-03-02'), badges: ['member'], activeBadge: 'member', member: true, hasRecovery: true, hasPassword: true, bio: '', powers: [], powersOn: [], powerSettings: {} };
    await ctx.route('https://api.misereperdue.com/**', r => {
      const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
      const u = r.request().url(), J = o => r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (/avatarimg|\/api\/media\//.test(u)) return r.fulfill({ status: 404, headers: H, body: '' });
      if (/\/api\/me|\/api\/user\//.test(u)) return J({ ok: true, user: me });
      return J({ ok: true, messages: [], users: [], threads: [] });
    });
    await p.addInitScript(([me]) => {
      localStorage.setItem('chat_token', 't'); try { sessionStorage.setItem('mp-splash-shown', '1'); sessionStorage.setItem('rc_later', '1'); } catch (e) {}
      class FWS { constructor() { this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ t: 'hello', you: me, messages: [], badges: {}, online: 1, caps: {} }) }), 30); }, 30); } send() {} close() {} addEventListener(t, f) { this['on' + t] = f; } }
      FWS.OPEN = 1; window.WebSocket = FWS;
    }, [me]);
    await p.goto(BASE + '/#' + (C.hash || ''), { waitUntil: 'load' }); await p.waitForTimeout(3000);
    if (C.setup) await p.evaluate(C.setup);
    if (C.wait) await p.waitForSelector(C.wait);
    await p.waitForTimeout(1200);
    for (let i = 0; i < C.variants.length; i++) {
      await p.evaluate(css => { let s = document.getElementById('mp-variant'); if (!s) { s = document.createElement('style'); s.id = 'mp-variant'; document.head.appendChild(s); } s.textContent = css; }, C.variants[i].css || '');
      for (const st of states) {
        if (st.js) await p.evaluate(st.js);
        await p.waitForTimeout(350);
        const r = await p.$$eval(C.clip, els => { const bs = els.map(e => e.getBoundingClientRect()); return [Math.min(...bs.map(b => b.top)), Math.max(...bs.map(b => b.bottom))]; });
        const y = Math.max(0, r[0] - 16);
        await p.screenshot({ path: path.join(OUT, `${scheme}-${i}-${st.name}.png`), clip: { x: 0, y, width: 390, height: Math.min(1300 - y, r[1] - r[0] + 32) } });
      }
    }
    await ctx.close();
    // contact sheet: one column per option, states stacked
    const sp = await b.newPage({ viewport: { width: 330 * C.variants.length + 20, height: 400 } });
    const img = f => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, f)).toString('base64');
    const dark = scheme === 'dark';
    await sp.setContent(`<body style="margin:0;padding:10px;display:flex;gap:10px;align-items:flex-start;background:${dark ? '#0e0e12' : '#fff'};color:${dark ? '#eee' : '#111'};font:700 15px -apple-system,system-ui,sans-serif">${C.variants.map((v, i) => `<div style="width:320px"><div style="padding:6px 4px 10px">${i + 1}. ${v.name || 'Option ' + (i + 1)}</div>${states.map(st => `<img src="${img(`${scheme}-${i}-${st.name}.png`)}" style="width:320px;display:block;margin-bottom:10px">`).join('')}</div>`).join('')}</body>`);
    await sp.screenshot({ path: path.join(OUT, `sheet-${scheme}.png`), fullPage: true }); await sp.close();
  }
  console.log('wrote', OUT, errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
