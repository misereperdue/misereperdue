// Checkout sheet (js/pay.js): Stars, VIP and clothing through the Stripe Payment Element. The Worker and Stripe.js are
// both mocked (no network, no real charges). Chromium, 390px, dark.
// node tools/test-pay-sheet.cjs
const pw = require(process.env.MP_PLAYWRIGHT || 'playwright'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..'), ORIGIN = 'https://misereperdue.com', OUT = process.env.MP_TEST_ARTIFACTS || '/tmp/mp-pay-sheet';
fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json' };
const me = { username: 'tester', numId: 7, points: 80, hasRecovery: true, hasPassword: true };
const STARS = 'gid://shopify/Product/15505333813350', VIP = 'gid://shopify/Product/15416182014054', MASK = 'gid://shopify/Product/8161016414310';
// A stand-in for Stripe.js: renders a box where the Payment Element goes and records what the page asks for.
const FAKE_STRIPE = `window.Stripe=function(pk){window.__pk=pk;return{elements:function(o){window.__el=o;return{create:function(){var h={};return{mount:function(n){var d=document.createElement('div');d.className='fake-pe';d.style.cssText='height:110px;border-radius:12px;background:rgba(127,127,127,.15)';d.textContent='card / Apple Pay';n.appendChild(d);setTimeout(function(){h.ready&&h.ready()},10)},on:function(k,f){h[k]=f}}},update:function(u){window.__amount=u.amount},submit:function(){return Promise.resolve({})}}},confirmPayment:function(o){window.__confirm=o;return Promise.resolve(window.__decline?{error:{type:'card_error',message:'Your card was declined.'}}:{paymentIntent:{status:'succeeded'}})}}};`;
const calls = [];

async function context(browser, extraInit, arg) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', serviceWorkers: 'block' });
  await c.addInitScript(() => { localStorage.setItem('chat_token', 'test-only'); localStorage.setItem('theme', 'dark'); document.documentElement && document.documentElement.setAttribute('data-theme', 'dark'); });
  if (extraInit) await c.addInitScript(extraInit, arg);
  await c.routeWebSocket(/api\.misereperdue\.com/, (s) => { setTimeout(() => s.send(JSON.stringify({ t: 'hello', you: me, messages: [] })), 50); });
  await c.route('**/*', async (r) => {
    const u = new URL(r.request().url()), H = { 'access-control-allow-origin': '*' };
    if (u.origin === ORIGIN) {
      const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f, contentType: T[path.extname(f)] || 'application/octet-stream' });
      return r.fulfill({ status: 404, body: '' });
    }
    if (u.hostname === 'js.stripe.com') return r.fulfill({ body: FAKE_STRIPE, contentType: 'application/javascript' });
    if (u.hostname !== 'api.misereperdue.com') return r.fulfill({ status: 204, body: '' });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    let d = { ok: true }, status = 200;
    const body = r.request().postDataJSON ? (() => { try { return r.request().postDataJSON(); } catch (e) { return null; } })() : null;
    if (u.pathname.startsWith('/api/stripe/')) calls.push({ path: u.pathname, body, auth: r.request().headers().authorization || null });
    if (u.pathname === '/api/me') d = { ok: true, user: me };
    else if (u.pathname === '/api/messages') d = { ok: true, messages: [], badges: {} };
    else if (u.pathname === '/api/vip') d = { ok: true, vip: false, status: null, checkoutProvider: 'stripe' };
    else if (u.pathname === '/api/stripe/config') d = { ok: true, enabled: true, publishableKey: 'pk_live_test', currency: 'cad' };
    else if (u.pathname === '/api/stripe/intent' && body && body.product === 'stars') d = { ok: true, clientSecret: 'pi_s_secret', subtotal: 999, tax: 130, total: 1129, product: 'stars_1100' };
    else if (u.pathname === '/api/stripe/intent' && body && body.product === 'vip') d = { ok: true, clientSecret: 'pi_v_secret', subtotal: 499, tax: 65, total: 564, product: 'vip' };
    else if (u.pathname === '/api/stripe/intent' && body && body.quote) d = { ok: true, clientSecret: 'pi_c_secret', total: 19662 };
    else if (u.pathname === '/api/stripe/quote') {
      const items = [{ id: MASK, title: 'V_V Mask', size: null, qty: 1, unit: 16000 }];
      if (!body.address) d = { ok: true, items, subtotal: 16000, needsAddress: true };
      else if (body.address.country === 'FR') { status = 409; d = { ok: false, error: "We don't ship to that country yet", subtotal: 16000 }; }
      else {
        const rate = body.rate === 'shr_exp' ? 'shr_exp' : 'shr_free', ship = rate === 'shr_exp' ? 2000 : 0, tax = Math.round((16000 + ship) * 0.13);
        d = { ok: true, quote: 'a'.repeat(32), items, subtotal: 16000, rates: [{ id: 'shr_free', name: 'Free Standard', amount: 0, eta: '3–7 business days' }, { id: 'shr_exp', name: 'Express', amount: 2000, eta: '1–2 business days' }], rate, shipping: ship, tax, total: 16000 + ship + tax };
      }
    }
    else if (u.pathname.startsWith('/api/avatarimg/')) return r.fulfill({ path: path.join(ROOT, 'img/default-avatar.jpg'), contentType: 'image/jpeg' });
    return r.fulfill({ status, json: d, headers: H });
  });
  return c;
}
const sheet = (p) => p.locator('.mp-ntf-morph .pay');

(async () => {
  const browser = await pw.chromium.launch({ executablePath: process.env.MP_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });

  // ---- Stars ----
  let c = await context(browser), p = await c.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(String(e) + ' @ ' + String(e.stack).split('\n').slice(1,3).join(' ')));
  await p.goto(ORIGIN + '/#shop');
  await p.waitForFunction(() => window.MPShop && window.MP && MP.PRODUCTS && Object.keys(MP.PRODUCTS).length > 2, null, { timeout: 20000 });
  await p.evaluate((id) => MPShop.openProduct(id), STARS);
  await p.locator('#stars-buy').waitFor({ timeout: 10000 });
  await p.locator('#product .size-opt, #product [data-size]').filter({ hasText: '1,100' }).first().click().catch(() => {});
  await p.locator('#stars-buy').click();
  await sheet(p).locator('.pay-go').waitFor({ timeout: 10000 });
  assert.equal((await p.locator('.mp-ntf-morph .mp-profile-bar-head>strong').innerText()).trim(), 'Stars');
  const starsIntent = calls.find((x) => x.path === '/api/stripe/intent');
  assert.equal(starsIntent.auth, 'Bearer test-only'); assert.equal(starsIntent.body.product, 'stars');
  assert.match(await sheet(p).locator('.pay-sum').innerText(), /CA\$9\.99[\s\S]*CA\$1\.30[\s\S]*CA\$11\.29/);
  assert.equal((await sheet(p).locator('.pay-go').innerText()).trim(), 'Pay CA$11.29');
  assert.equal(await p.evaluate(() => window.__pk), 'pk_live_test');
  assert.equal(await p.evaluate(() => window.__el.clientSecret), 'pi_s_secret');
  assert.equal(await p.evaluate(() => window.__el.appearance.variables.fontSizeBase), '16px');
  await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '/stars.png' });
  await p.evaluate(() => { window.__decline = true; });
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-err', { hasText: 'declined' }).waitFor();
  assert.equal((await sheet(p).locator('.pay-go').innerText()).trim(), 'Pay CA$11.29', 'button comes back after a decline');
  await p.evaluate(() => { window.__decline = false; });
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-done-h').waitFor();
  assert.match(await sheet(p).locator('.pay-done-h').innerText(), /Stars on the way/);
  assert.equal(await p.evaluate(() => window.__confirm.redirect), 'if_required');
  await p.screenshot({ path: OUT + '/stars-done.png' });
  await c.close();

  // ---- VIP ----
  c = await context(browser); p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(ORIGIN + '/#shop');
  await p.waitForFunction(() => window.MPShop && window.MP && MP.PRODUCTS && Object.keys(MP.PRODUCTS).length > 2, null, { timeout: 20000 });
  await p.evaluate((id) => MPShop.openProduct(id), VIP);
  await p.locator('#vip-buy').waitFor({ timeout: 10000 });
  await p.locator('#vip-buy').click();
  await sheet(p).locator('.pay-go').waitFor({ timeout: 10000 });
  assert.equal((await sheet(p).locator('.pay-go').innerText()).trim(), 'Subscribe · CA$5.64');
  assert.match(await sheet(p).locator('.pay-fine').innerText(), /every 30 days/);
  await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '/vip.png' });
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-done-h', { hasText: 'Welcome to VIP' }).waitFor();
  await c.close();

  // ---- clothing (after the drop: the clock is moved to Sep 12 2027) ----
  c = await context(browser, (mask) => {
    const off = Date.parse('2027-09-12T12:00:00-04:00') - Date.now(), RealDate = Date;
    Date.now = () => RealDate.prototype.getTime.call(new RealDate()) + off;
    localStorage.setItem('mp_cart', JSON.stringify([{ key: mask + ':one', id: mask, name: 'V_V Mask', price: 160, size: 'one', qty: 1 }]));
  }, MASK);
  p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(ORIGIN + '/#cart');
  await p.waitForFunction(() => window.MPShop && window.MP && MP.PRODUCTS && Object.keys(MP.PRODUCTS).length > 2, null, { timeout: 20000 });
  await p.evaluate(() => { MPNav.show && MPNav.show('cart'); MPShop.renderCartPanel(); });
  await p.locator('#checkout-btn:not(.is-soon)').waitFor({ timeout: 10000 });
  await p.locator('#checkout-btn').click();
  await sheet(p).locator('[name="email"]').waitFor({ timeout: 10000 });
  assert.equal((await p.locator('.mp-ntf-morph .mp-profile-bar-head>strong').innerText()).trim(), 'Checkout');
  assert.match(await sheet(p).locator('.pay-items').innerText(), /V_V Mask[\s\S]*CA\$160/);
  assert.equal((await sheet(p).locator('.pay-go').innerText()).trim(), 'Add your address');
  await sheet(p).locator('[name="email"]').fill('ana@example.com');
  await sheet(p).locator('[name="name"]').fill('Ana B');
  await sheet(p).locator('[name="line1"]').fill('1 King St W');
  await sheet(p).locator('[name="city"]').fill('Toronto');
  await sheet(p).locator('select[name="state"]').selectOption('ON');
  await sheet(p).locator('[name="postal_code"]').fill('M5H 1A1');
  await sheet(p).locator('.pay-rate.is-on').waitFor({ timeout: 8000 });
  assert.equal((await sheet(p).locator('.pay-go').innerText()).trim(), 'Pay CA$180.80');
  assert.equal(await p.evaluate(() => window.__el.mode), 'payment');
  await sheet(p).locator('.pay-rate', { hasText: 'Express' }).click();
  await sheet(p).locator('.pay-go', { hasText: 'CA$203.40' }).waitFor();
  assert.equal(await p.evaluate(() => window.__amount), 20340, 'Payment Element amount follows the quote');
  assert.equal(calls.filter((x) => x.path === '/api/stripe/quote').at(-1).body.rate, 'shr_exp');
  await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '/clothing.png' });
  await sheet(p).locator('select[name="country"]').selectOption('FR');
  await sheet(p).locator('[name="state"]').fill('IDF');
  await sheet(p).locator('.pay-err', { hasText: "don't ship" }).waitFor();
  assert.equal(await sheet(p).locator('.pay-go').isDisabled(), true);
  await sheet(p).locator('select[name="country"]').selectOption('CA');
  await sheet(p).locator('select[name="state"]').selectOption('ON');
  await sheet(p).locator('.pay-go:not([disabled])').waitFor();
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-done-h', { hasText: 'Order confirmed' }).waitFor();
  const intent = calls.filter((x) => x.path === '/api/stripe/intent').at(-1);
  assert.deepEqual(intent.body, { quote: 'a'.repeat(32), email: 'ana@example.com' });
  assert.equal(await p.evaluate(() => window.__confirm.clientSecret), 'pi_c_secret');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('mp_cart')).length), 0, 'bag emptied');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('mp_ship')).postal_code), 'M5H 1A1', 'address remembered on this device');
  await p.waitForTimeout(700);
  assert.equal(await p.locator('#checkout-btn').isVisible(), false, 'no Purchase button on an empty bag');
  await p.screenshot({ path: OUT + '/clothing-done.png' });
  await c.close();

  // ---- clothing before the drop: the bag button stays a countdown, no sheet ----
  c = await context(browser, (mask) => { localStorage.setItem('mp_cart', JSON.stringify([{ key: mask + ':one', id: mask, name: 'V_V Mask', price: 160, size: 'one', qty: 1 }])); }, MASK);
  p = await c.newPage();
  await p.goto(ORIGIN + '/#cart');
  await p.waitForFunction(() => window.MPShop && window.MP && MP.PRODUCTS && Object.keys(MP.PRODUCTS).length > 2, null, { timeout: 20000 });
  await p.evaluate(() => { MPNav.show && MPNav.show('cart'); MPShop.renderCartPanel(); });
  await p.locator('#checkout-btn.is-soon').waitFor({ timeout: 10000 });
  await c.close();

  await browser.close();
  assert.deepEqual(errors, [], 'no page errors');
  console.log('pay sheet: ok (' + OUT + ')');
})().catch((e) => { console.error(e); process.exit(1); });
