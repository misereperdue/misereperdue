// Checkout sheet (js/pay.js): Stars, VIP and clothing through the Stripe Payment Element. The Worker and Stripe.js are
// both mocked (no network, no real charges). Chromium, 390px, dark.
// node tools/test-pay-sheet.cjs
const pw = require(process.env.MP_PLAYWRIGHT || 'playwright'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..'), ORIGIN = 'https://misereperdue.com', OUT = process.env.MP_TEST_ARTIFACTS || '/tmp/mp-pay-sheet';
fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json' };
const me = { username: 'tester', numId: 7, points: 80, hasRecovery: true, hasPassword: true };
const STARS = 'gid://shopify/Product/15505333813350', VIP = 'gid://shopify/Product/15416182014054', MASK = 'gid://shopify/Product/8161016414310', SAMPLE = 'gid://shopify/Product/99999999999999';
const TITLES = { [MASK]: ['V_V Mask', 16000], [SAMPLE]: ['Sample Shirt', 4000] };
// A stand-in for Stripe.js: the Payment Element is a grey box, the Express Checkout Element a white "Apple Pay" pill
// (window.__wallets=false hides it, as on a browser with no wallet). Tapping the pill runs click -> confirm with the
// wallet's email (window.__walletEmail). Records what the page asks for.
const FAKE_STRIPE = `window.Stripe=function(pk){window.__pk=pk;return{elements:function(o){window.__el=o;return{create:function(type,opts){var h={};window['__'+type]=opts;return{mount:function(n){var d=document.createElement('div');if(type==='expressCheckout'){d.className='fake-ece';d.style.cssText='height:48px;border-radius:999px;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;font:600 17px -apple-system,sans-serif';d.textContent='\\uf8ff Pay';d.onclick=function(){h.click&&h.click({resolve:function(x){window.__resolve=x}});setTimeout(function(){h.confirm&&h.confirm({billingDetails:{email:window.__walletEmail||null},paymentFailed:function(){window.__failed=true}})},10)};setTimeout(function(){h.ready&&h.ready({availablePaymentMethods:window.__wallets===false?undefined:{applePay:true}})},10)}else{d.className='fake-pe';d.style.cssText='height:110px;border-radius:12px;background:rgba(127,127,127,.15)';d.textContent='card';setTimeout(function(){h.ready&&h.ready()},10)}n.appendChild(d)},on:function(k,f){h[k]=f}}},update:function(u){window.__amount=u.amount},submit:function(){return Promise.resolve({})}}},confirmPayment:function(o){window.__confirm=o;return Promise.resolve(window.__decline?{error:{type:'card_error',message:'Your card was declined.'}}:{paymentIntent:{id:'pi_3Qtest9ab12c',status:'succeeded'}})}}};`;
const calls = [];

async function context(browser, extraInit, arg) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', serviceWorkers: 'block' });
  await c.addInitScript(() => { localStorage.setItem('chat_token', 'test-only'); localStorage.setItem('mp_theme', 'dark'); localStorage.setItem('mp_receipt', 'buyer@example.com'); localStorage.setItem('mp_taxloc', JSON.stringify({ country: 'CA', postal: 'M5H 1A1' })); document.documentElement && document.documentElement.setAttribute('data-theme', 'dark'); });
  if (extraInit) await c.addInitScript(extraInit, arg);
  await c.routeWebSocket(/api\.misereperdue\.com/, (s) => { setTimeout(() => s.send(JSON.stringify({ t: 'hello', you: me, messages: [] })), 50); });
  await c.route('**/*', async (r) => {
    const u = new URL(r.request().url()), H = { 'access-control-allow-origin': '*' };
    if (u.origin === ORIGIN) {
      const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
      if(u.pathname.endsWith('.glb') && fs.existsSync(f)) return r.fulfill({path:f,contentType:'model/gltf-binary'});
      if (u.pathname === '/data/catalog.json' && arg?.cart?.some(line=>line.id===SAMPLE)) {
        const data = JSON.parse(fs.readFileSync(f,'utf8'));
        const mask = data.products.find(item=>item.id===MASK);
        data.products.push({...mask,id:SAMPLE,title:'Sample Shirt',handle:'sample-shirt'});
        return r.fulfill({json:data});
      }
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
    else if (u.pathname === '/api/powers') d={ok:true,catalog:['aura','halo','ink','echo','sphere','rgb','glitch'].map((id,i)=>({id,name:id,price:100+i*140})),owned:[]};
    else if (u.pathname === '/api/stripe/config') d = { ok: true, enabled: true, publishableKey: 'pk_live_test', currency: 'cad' };
    else if (u.pathname === '/api/stripe/intent' && body && body.product === 'stars') {
      const sub = { 500: 499, 1100: 999, 2400: 1999, 6500: 4999 }[body.pack] || 999;
      if(body.code&&body.code!=='DEMO'){status=400;d={promo:'invalid'};}
      else {const disc=body.code?100:0,tax=Math.round((sub-disc)*.13); d={ok:true,clientSecret:'pi_s_secret_'+body.pack,subtotal:sub,tax,total:sub-disc+tax,discount:disc,code:body.code,product:'stars_'+body.pack};}
    }
    else if (u.pathname === '/api/stripe/intent' && body && body.product === 'vip') d = { ok: true, clientSecret: 'pi_v_secret', subtotal: 499, tax: 65, total: 564, product: 'vip' };
    else if (u.pathname === '/api/stripe/intent' && body && body.quote) d = { ok: true, clientSecret: 'pi_c_secret', total: 19662 };
    else if (u.pathname === '/api/stripe/quote') {
      const items = body.lines.map((l) => ({ id: l.id, title: TITLES[l.id][0], size: null, qty: l.qty, unit: TITLES[l.id][1] }));
      const sub = items.reduce((t, x) => t + x.unit * x.qty, 0);
      if (!body.address) d = { ok: true, items, subtotal: sub, needsAddress: true };
      else if (body.address.country === 'FR') { status = 409; d = { ok: false, error: "We don't ship to that country yet", subtotal: sub }; }
      else {
        const rate = body.rate === 'shr_exp' ? 'shr_exp' : 'shr_free', ship = rate === 'shr_exp' ? 2000 : 0, tax = Math.round((sub + ship) * 0.13);
        d = { ok: true, quote: 'a'.repeat(32), items, subtotal: sub, rates: [{ id: 'shr_free', name: 'Free Standard', amount: 0, eta: '3–7 business days' }, { id: 'shr_exp', name: 'Express', amount: 2000, eta: '1–2 business days' }], rate, shipping: ship, tax, total: sub + ship + tax };
      }
    }
    else if (u.pathname.startsWith('/api/avatarimg/')) return r.fulfill({ path: path.join(ROOT, 'img/default-avatar.jpg'), contentType: 'image/jpeg' });
    return r.fulfill({ status, json: d, headers: H });
  });
  return c;
}
const sheet = (p) => p.locator('.mp-checkout-page .pay');
async function model(p, kind) {
  const art=sheet(p).locator('[data-checkout-model="'+kind+'"]');
  const box=await art.boundingBox();
  assert.ok(box && Math.abs(box.width-88)<1 && Math.abs(box.height-72)<1,'original checkout footprint');
  if(process.env.MP_ASSERT_3D) {
    await art.locator('canvas').waitFor({state:'visible',timeout:18000});
    await p.waitForFunction(k=>document.querySelector('[data-checkout-model="'+k+'"]')?.hasAttribute('data-checkout-model-ready'),kind);
    assert.equal(await art.locator('canvas').evaluate(e=>getComputedStyle(e).pointerEvents),'none','checkout 3D does not capture taps or drag');
    assert.equal(await art.locator('[data-checkout-poster]').evaluate(e=>getComputedStyle(e).visibility),'hidden','no product photo overlays the render');
    if(process.env.MP_ASSERT_SPIN) {
      const before=await art.screenshot();
      await p.waitForTimeout(320);
      const after=await art.screenshot();
      assert.notDeepEqual(before,after,'model rotates with no pointer input');
    }
  }
}

(async () => {
  const browser = process.env.MP_WEBKIT_PATH ? await pw.webkit.launch({executablePath:process.env.MP_WEBKIT_PATH}) : await pw.chromium.launch({ executablePath: process.env.MP_CHROMIUM_PATH || undefined, args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });

  const shot = async (p, name) => { await p.waitForTimeout(450); await p.screenshot({ path: OUT + '/' + name + '.png' }); };
  const ready = (p) => p.waitForFunction(() => window.MPShop && window.MP && MP.PRODUCTS && Object.keys(MP.PRODUCTS).length > 2, null, { timeout: 20000 });
  const big = async (l) => (await l.textContent()).trim();
  const text = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
  const errors = [];

  if (process.env.MP_TEST_VIP_COPY) {
    try {
      for (const theme of ['dark','light']) {
        const c=await context(browser);
        const page=await c.newPage();
        page.on('pageerror', e=>errors.push(e.message));
        await page.goto(ORIGIN+'/#shop');
        await ready(page);
        await page.evaluate(({id,theme})=>{
          document.documentElement.dataset.theme=theme;
          MPShop.openProduct(id);
        },{id:VIP,theme});
        const term=page.locator('#product .vt-when');
        await term.waitFor();
        assert.equal(await term.textContent(),'Renews automatically every 30 days - Cancel anytime');
        assert.equal(await page.locator('#product').getByText(/VIP only Misery Globe discussions/).count(),0);
        await page.locator('#vip-buy').click();
        const checkout=sheet(page);
        await checkout.locator('.fake-ece').waitFor();
        const perks=checkout.locator('.pay-vip-perks li');
        assert.deepEqual(await perks.locator('b').allTextContents(),['Early access to releases','VIP badge in Globe and Chat','Personalized VIP pass','Larger video uploads']);
        const details=await perks.locator('small').allTextContents();
        assert.equal(details[0],'Shop select releases before everybody else');
        assert.ok(details.every(x=>!x.trimEnd().endsWith('.')));
        assert.ok(await perks.nth(2).locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>0;}));
        const toggle=checkout.locator('.pay-promo-toggle'), field=checkout.getByRole('textbox',{name:'Promo code',exact:true});
        assert.equal(await toggle.textContent(),'Add promo code');
        await toggle.click();await field.waitFor();
        assert.equal(await toggle.textContent(),'Cancel');
        assert.equal(await toggle.getAttribute('aria-expanded'),'true');
        assert.notEqual(await field.evaluate(el=>document.activeElement===el),true,'no keyboard focus on disclosure');
        const red=await toggle.evaluate(el=>getComputedStyle(el).color.match(/\d+/g).map(Number));
        assert.ok(red[0]>red[1]*1.22&&red[0]>red[2]*1.12,'Cancel is visibly red');
        const gap=await field.evaluate(el=>el.getBoundingClientRect().top-el.closest('.pay-promo').querySelector('.mp-cd-box').getBoundingClientRect().bottom);
        assert.ok(gap>=0&&gap<=10,'compact spacing beneath Cancel: '+gap);
        await field.click();assert.equal(await field.evaluate(el=>document.activeElement===el),true);
        await field.fill('draft');
        await toggle.click();
        await field.waitFor({state:'hidden'});
        assert.equal(await toggle.textContent(),'Add promo code');
        assert.equal(await toggle.getAttribute('aria-expanded'),'false');
        await toggle.click();assert.equal(await field.inputValue(),'');
        assert.notEqual(await field.evaluate(el=>document.activeElement===el),true);
        assert.equal(await page.evaluate(()=>!!window.__confirm),false,'never submits payment');
        await shot(page,'vip-copy-'+theme);
        assert.deepEqual(errors,[]);
        await c.close();
        console.log('VIP terms, perks, checkout promo disclosure and keyboard: '+theme);
      }
    } finally { await browser.close(); }
    return;
  }

  // ---- Stars: Night glass, pack picker, card path, a decline then It's yours ----
  let c = await context(browser), p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e) + ' @ ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
  await p.goto(ORIGIN + '/#shop');
  await ready(p);
  await p.evaluate((id) => MPShop.openProduct(id), STARS);
  await p.locator('#stars-buy').waitFor({ timeout: 10000 });
  await p.locator('#product .size-opt, #product [data-size]').filter({ hasText: '1,100' }).first().click().catch(() => {});
  await p.locator('#stars-buy').click();
  await sheet(p).locator('.fake-ece').waitFor({ timeout: 10000 });
  assert.equal((await p.locator('.mp-checkout-head h1' ).innerText()).trim(), 'Checkout');
  assert.equal(await p.locator('.mp-ntf-morph').count(),0,'checkout must not open the dock morph');
  const page=p.locator('.mp-checkout-page');
  const bounds=await page.boundingBox();assert.ok(bounds.width>=389&&bounds.height>=800,'checkout owns the viewport');
  const entry=await p.evaluate(()=>history.state?.mpCheckoutPage);assert.ok(entry);
  await page.getByRole('button',{name:'Back',exact:true}).click();await page.waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>document.activeElement.id),'stars-buy');
  await p.locator('#stars-buy').click();await sheet(p).locator('.fake-ece').waitFor();
  await p.goBack();await page.waitFor({state:'detached'});
  await p.locator('#stars-buy').click();await sheet(p).locator('.fake-ece').waitFor();
  const postal=sheet(p).getByRole('textbox',{name:'Billing postal code'});
  await postal.evaluate(el=>{
    const {left,top}=el.getBoundingClientRect();
    const touch=(y)=>new Touch({target:el,identifier:1,clientX:left+10,clientY:y});
    const start=touch(top+10), end=touch(top-90);
    el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[start],changedTouches:[start]}));
    el.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,cancelable:true,touches:[end],changedTouches:[end]}));
    el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[end]}));
  });
  assert.equal(await postal.evaluate(el=>el===document.activeElement),false,'scroll starting over an input must not focus it');
  await postal.tap();await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Billing postal code',null,{timeout:1500});
  await postal.blur();
  const starsIntent = calls.find((x) => x.path === '/api/stripe/intent');
  assert.equal(starsIntent.auth, 'Bearer test-only'); assert.equal(starsIntent.body.product, 'stars'); assert.deepEqual(starsIntent.body.loc,{country:'CA',postal:'M5H 1A1'});
  const pack0 = starsIntent.body.pack;
  assert.match(await text(sheet(p).locator('.pay-hero')), /Stars/i);
  assert.equal(await sheet(p).locator('.pay-packs [aria-checked="true"]').count(), 1);
  assert.equal(await p.evaluate(() => window.__el.appearance.variables.fontSizeBase), '16px');
  assert.equal(await p.evaluate(() => window.__pk), 'pk_live_test');
  await sheet(p).locator('.pay-packs [data-pack="1100"]').click();
  if (pack0 !== 1100) await p.waitForFunction(() => window.__el && window.__el.clientSecret === 'pi_s_secret_1100');
  await sheet(p).locator('.pay-totals .pay-row', { hasText: 'CA$1.30' }).waitFor();
  assert.equal(await big(sheet(p).locator('.pay-big')), 'CA$11.29');
  assert.match(await sheet(p).locator('.pay-kick').innerText(), /^1,100 Stars$/i);
  await model(p,'stars');
  await shot(p, 'stars');
  const summary=sheet(p).getByRole('region',{name:'Order summary'});
  const promoBox=summary.getByRole('button',{name:'Add promo code'});
  assert.equal(await promoBox.evaluate(el=>{
    const sample=document.createElement('span');
    sample.className='mp-cd-box';el.parentElement.append(sample);
    const styles=getComputedStyle(sample), actual=getComputedStyle(el.querySelector(".mp-cd-box"));
    const same=styles.backgroundColor===actual.backgroundColor&&styles.boxShadow===actual.boxShadow;
    sample.remove();return same && el.getBoundingClientRect().height>=44 && el.querySelector(".mp-cd-box").getBoundingClientRect().height<40 && actual.boxShadow!=='none';
  }),true,'Add promo code reuses the Shop countdown material with a full touch target');
  await promoBox.hover();
  assert.equal(await promoBox.evaluate(el=>getComputedStyle(el).textDecorationLine),'none','promo label stays unlined when hovered');
  const powers=sheet(p).locator('.pay-powers-lead');
  const rail=powers.locator('.pay-pow-row');
  await powers.waitFor();
  await page.locator('.mp-checkout-scroll').evaluate(el=>{el.scrollTop=0;});
  await rail.scrollIntoViewIfNeeded();
  await p.mouse.move(1,1);
  assert.equal(await powers.evaluate(el=>el===el.parentElement.firstElementChild),true);
  assert.equal(await sheet(p).getByText('What you can unlock with Stars',{exact:true}).count(),0);
  const focusTile=rail.locator('.pay-pow-chip[data-current]');
  await focusTile.waitFor();
  const currentPower=await focusTile.getAttribute('data-pw');
  const across=await rail.evaluate(el=>el.scrollWidth>el.clientWidth);
  assert.equal(across,true);
  await p.waitForFunction(()=>document.querySelector('.pay-pow-row').scrollLeft>0,null,{timeout:5500});
  await p.waitForFunction(id=>document.querySelector('.pay-pow-chip[data-current]').dataset.pw!==id,currentPower);
  assert.equal(await focusTile.count(),1);
  await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.pay-pow-chip[data-current]')).scale)>1.04);
  assert.equal(await powers.getByRole('button',{name:/Pause Powers|Play Powers/}).count(),0,'no pause or play button');
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('.pay-pow-chip')).every(tile=>getComputedStyle(tile).boxShadow==='none'));
  assert.ok(await rail.locator('.pay-pow-chip:not([data-current])').count()>0,'borderless check includes unfocused cards');
  const headingBottom=(await page.locator('.mp-checkout-head').boundingBox());
  const railTop=(await rail.boundingBox()).y;
  assert.ok(railTop-(headingBottom.y+headingBottom.height)<=35,'tiles sit directly under checkout header');
  const checkoutScroll=page.locator('.mp-checkout-scroll'), heading=page.locator('.mp-checkout-head');
  const y=(await heading.boundingBox()).y;
  await checkoutScroll.evaluate(el=>{el.scrollTop=200;});
  assert.ok(await checkoutScroll.evaluate(el=>el.scrollTop>0),'checkout content scrolls');
  assert.equal((await heading.boundingBox()).y,y,'header never travels with scrolling content');
  const email=sheet(p).getByRole('textbox',{name:'Email for your receipt'});
  await email.fill('draft@example.com');
  await summary.getByRole('button',{name:'Add promo code'}).click();
  let promo=summary.getByRole('textbox',{name:'Promo code'});
  await promo.fill('NOPE');await summary.getByRole('button',{name:'Apply',exact:true}).click();
  await summary.getByRole('alert').filter({hasText:"That code isn't valid"}).waitFor();
  assert.equal(await promo.evaluate(e=>e===document.activeElement),false,'failed requote never summons keyboard');
  assert.equal(await email.inputValue(),'draft@example.com','unsaved receipt email survives requote');
  await promo.fill('demo');await summary.getByRole('button',{name:'Apply',exact:true}).click();
  await summary.locator('.is-discount').filter({hasText:'−CA$1'}).waitFor();
  assert.equal(await big(summary.locator('.pay-big')),'CA$10.16','discount changes the authoritative fixture total');
  await summary.getByRole('button',{name:'Remove',exact:true}).click();
  await summary.getByRole('button',{name:'Add promo code'}).waitFor();
  await sheet(p).locator('.pay-packs [data-pack="2400"]').click();
  await p.waitForFunction(() => window.__el.clientSecret === 'pi_s_secret_2400');
  await sheet(p).locator('.pay-totals .pay-row', { hasText: 'CA$19.99' }).waitFor();
  assert.equal(calls.filter((x) => x.path === '/api/stripe/intent').at(-1).body.pack, 2400);
  // card + other methods show straight away under the wallet button (per dc, Dec 3); "or pay with card" stays hidden
  assert.equal(await sheet(p).locator('.pay-cardbox').isVisible(), true, 'card form shows straight away');
  assert.equal(await sheet(p).locator('.pay-alt').isVisible(), false, 'no "or pay with card" link');
  await sheet(p).locator('.fake-pe').waitFor();
  assert.equal((await sheet(p).locator('.pay-go').innerText()).trim(), 'Pay CA$22.59');
  await p.evaluate(() => { window.__decline = true; });
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-err', { hasText: 'declined' }).waitFor();
  assert.equal((await sheet(p).locator('.pay-go').innerText()).trim(), 'Pay CA$22.59', 'button comes back after a decline');
  await p.evaluate(() => { window.__decline = false; });
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-yours-h').waitFor();
  assert.equal(await sheet(p).locator('.pay-yours-h').innerText(), 'It’s yours.');
  assert.match(await sheet(p).locator('.pay-yours-s').innerText(), /2,400 Stars/);
  assert.equal(await sheet(p).locator('.pay-ref').innerText(), 'ORDER MP-9AB12C · CA$22.59');
  assert.equal(await p.evaluate(() => window.__confirm.redirect), 'if_required');
  await shot(p, 'stars-done');
  await c.close();

  // ---- VIP: Night glass, paid with the wallet pill ----
  c = await context(browser); p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(ORIGIN + '/#shop');
  await ready(p);
  await p.evaluate((id) => MPShop.openProduct(id), VIP);
  await p.locator('#vip-buy').waitFor({ timeout: 10000 });
  await p.locator('#vip-buy').click();
  await sheet(p).locator('.fake-ece').waitFor({ timeout: 10000 });
  assert.equal(await big(sheet(p).locator('.pay-big')), 'CA$5.64');
  assert.equal(await sheet(p).locator('.pay-sub').innerText(), 'Membership');
  assert.match(await sheet(p).locator('.pay-vip-renewal').innerText(), /every 30 days/);
  assert.equal(await sheet(p).locator('.pay-vip-perks li').count(),4);
  await model(p,'vip');
  assert.equal(await sheet(p).locator('.pay-packs').count(), 0);
  assert.equal(await p.evaluate(() => window.__expressCheckout.buttonTheme.applePay), 'white', 'white Apple Pay on the dark sheet');
  await shot(p, 'vip');
  await sheet(p).locator('.fake-ece').click();
  await sheet(p).locator('.pay-yours-h').waitFor();
  assert.match(await sheet(p).locator('.pay-yours-s').innerText(), /VIP/);
  await shot(p, 'vip-done');
  await c.close();

  // ---- one clothing item: Showcase (after the drop: the clock is moved to Sep 12 2027) ----
  const afterDrop = (a) => {
    const off = Date.parse('2027-09-12T12:00:00-04:00') - Date.now(), RealDate = Date;
    Date.now = () => RealDate.prototype.getTime.call(new RealDate()) + off;
    localStorage.setItem('mp_cart', JSON.stringify(a.cart));
    if (a.ship) localStorage.setItem('mp_ship', JSON.stringify(a.ship));
  };
  const openBag = async (p) => {
    await p.goto(ORIGIN + '/#cart');
    await ready(p);
    await p.evaluate(() => { MPNav.show && MPNav.show('cart'); MPShop.renderCartPanel(); });
    await p.locator('#checkout-btn:not(.is-soon)').waitFor({ timeout: 10000 });
    /* the total bar floats at the bottom over the nav, never at the top (dc, Dec 6j) */
    const bar = await p.evaluate(() => { const r = document.getElementById('checkout-row').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; });
    assert.ok(bar.top > bar.vh / 2 && bar.bottom < bar.vh, 'total bar sits at the bottom: ' + JSON.stringify(bar));
    await p.locator('#checkout-btn').click();
  };
  c = await context(browser, afterDrop, { cart: [{ key: MASK + ':one', id: MASK, name: 'V_V Mask', price: 160, size: 'one', qty: 1 }] });
  p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await openBag(p);
  await sheet(p).locator('[name="line1"]').waitFor({ state: 'visible', timeout: 10000 });
  assert.equal((await p.locator('.mp-checkout-head h1').innerText()).trim(), 'Checkout');
  assert.equal(await sheet(p).locator('.pay-hero .pay-item').count(), 1);
  assert.equal(await sheet(p).locator('.pay-details .pay-dots').count(),0);
  assert.equal(await sheet(p).locator('.pay-details .pay-dgroup:visible').count(),2);
  assert.equal(await sheet(p).locator('.pay-details .pay-dgroup').filter({has:p.locator('[data-k="addr"]')}).locator('[name="line1"]').isVisible(),true);
  assert.equal(await sheet(p).locator('.pay-item img').getAttribute('src'),'/img/mask-stage-studio.webp');
  assert.equal(await sheet(p).locator('.pay-item-art').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)','transparent Mask cutout has no tile fill');
  assert.match(await text(sheet(p).locator('.pay-item')), /V_V Mask One size CA\$160/);
  assert.match(await text(sheet(p).locator('.pay-totals')), /Shipping After address/);
  assert.equal(await sheet(p).locator('.pay-wallet').evaluate((n) => n.classList.contains('is-off')), true, 'wallet waits for a price');
  await model(p,'mask');
  await shot(p, 'clothing-address');
  await sheet(p).locator('[name="name"]').fill('Ana B');
  await sheet(p).locator('[name="line1"]').fill('1 King St W');
  await sheet(p).locator('[name="city"]').fill('Toronto');
  await sheet(p).locator('select[name="state"]').selectOption('ON');
  await sheet(p).locator('[name="postal_code"]').fill('M5H 1A1');
  await sheet(p).locator('.pay-drow[data-k="ship"]:not([hidden])').waitFor({ timeout: 8000 });
  assert.equal(await sheet(p).locator('.pay-details').evaluate(el=>{
    const boxes=[...el.children].filter(node=>!node.hidden).map(node=>node.getBoundingClientRect());
    return boxes.length===3&&boxes.slice(1).every((r,i)=>r.top-boxes[i].bottom>=7);
  }),true,'delivery bubbles are visibly separated when a shipping rate is available');
  await sheet(p).locator('[name="line1"]').waitFor({ state: 'hidden' });
  assert.match(await text(sheet(p).locator('.pay-drow[data-k="addr"]')), /1 King St W Ana B · Toronto · ON · M5H 1A1 Edit/);
  assert.match(await text(sheet(p).locator('.pay-drow[data-k="ship"]')), /Free Standard 3–7 business days Free/);
  assert.equal(await big(sheet(p).locator('.pay-totals .is-total .pay-big')), 'CA$180.80');
  assert.equal(await p.evaluate(() => window.__el.mode), 'payment');
  await sheet(p).locator('.pay-drow[data-k="ship"]').click();
  await sheet(p).locator('.pay-rate', { hasText: 'Express' }).click();
  await sheet(p).locator('.pay-totals .is-total', { hasText: 'CA$203.40' }).waitFor();
  assert.equal(await p.evaluate(() => window.__amount), 20340, 'Payment Element amount follows the quote');
  assert.equal(calls.filter((x) => x.path === '/api/stripe/quote').at(-1).body.rate, 'shr_exp');
  await shot(p, 'clothing');
  await sheet(p).locator('.pay-drow[data-k="addr"]').click();
  await sheet(p).locator('select[name="country"]').selectOption('FR');
  await sheet(p).locator('[name="state"]').fill('IDF');
  await sheet(p).locator('.pay-err', { hasText: "don't ship" }).waitFor();
  assert.equal(await sheet(p).locator('.pay-wallet').evaluate((n) => n.classList.contains('is-off')), true);
  await sheet(p).locator('select[name="country"]').selectOption('CA');
  await sheet(p).locator('select[name="state"]').selectOption('ON');
  await sheet(p).locator('.pay-wallet:not(.is-off)').waitFor();
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-err', { hasText: 'email' }).waitFor();
  await sheet(p).locator('[name="email"]').fill('ana@example.com');
  await sheet(p).locator('.pay-go').click();
  await sheet(p).locator('.pay-yours-h').waitFor();
  const intent = calls.filter((x) => x.path === '/api/stripe/intent').at(-1);
  assert.deepEqual(intent.body, { quote: 'a'.repeat(32), email: 'ana@example.com' });
  assert.equal(await p.evaluate(() => window.__confirm.clientSecret), 'pi_c_secret');
  assert.match(await sheet(p).locator('.pay-yours-s').innerText(), /V_V Mask is yours and ships September 2027/);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('mp_cart')).length), 0, 'bag emptied');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('mp_ship')).postal_code), 'M5H 1A1', 'address remembered on this device');
  await shot(p, 'clothing-done');
  await p.locator('.mp-checkout-page .pay-close').click();
  await p.waitForTimeout(700);
  assert.equal(await p.locator('#checkout-btn').isVisible(), false, 'no Purchase button on an empty bag');
  await c.close();

  // ---- several items: Big number, saved address, paid with the wallet (email from the wallet) ----
  c = await context(browser, afterDrop, {
    cart: [{ key: MASK + ':one', id: MASK, name: 'V_V Mask', price: 160, size: 'one', qty: 1 }, { key: SAMPLE + ':one', id: SAMPLE, name: 'Sample Shirt', price: 40, size: 'one', qty: 2 }],
    ship: { name: 'Ana B', line1: '1 King St W', city: 'Toronto', state: 'ON', postal_code: 'M5H 1A1', country: 'CA' }
  });
  p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await openBag(p);
  await sheet(p).locator('.pay-wallet:not(.is-off)').waitFor({ timeout: 10000 });
  assert.equal(await sheet(p).locator('.pay-hero .pay-item').count(),2,'both products get their own line');
  assert.equal(await sheet(p).locator('.pay-totals').isVisible(),true);
  assert.equal(await sheet(p).locator('.pay-item img').count(),2);
  assert.match(await sheet(p).locator('.pay-order-head').innerText(),/3 items/i);
  assert.equal(await big(sheet(p).locator('.pay-big')),'CA$271.20');
  assert.match(await text(sheet(p).locator('.pay-hero')), /V_V Mask.*Sample Shirt.*Qty 2/);
  assert.equal(await sheet(p).locator('[name="line1"]').isVisible(), false, 'saved address: no editor');
  await shot(p, 'multi');
  await p.evaluate(() => { window.__walletEmail = 'ana@example.com'; });
  await sheet(p).locator('.fake-ece').click();
  assert.deepEqual(await p.evaluate(() => window.__resolve), { emailRequired: true }, 'wallet asks for the email when none is typed');
  await sheet(p).locator('.pay-yours-h').waitFor();
  assert.equal(calls.filter((x) => x.path === '/api/stripe/intent').at(-1).body.email, 'ana@example.com');
  assert.match(await sheet(p).locator('.pay-yours-s').innerText(), /3 pieces are yours/);
  await shot(p, 'multi-done');
  await c.close();

  // ---- light theme: art on its navy tile, black Apple Pay ----
  c = await context(browser, () => { localStorage.setItem('theme', 'light'); document.documentElement && document.documentElement.setAttribute('data-theme', 'light'); });
  p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await p.emulateMedia({ colorScheme: 'light' });
  await p.goto(ORIGIN + '/#shop');
  await ready(p);
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await p.evaluate((id) => MPShop.openProduct(id), STARS);
  await p.locator('#stars-buy').click();
  await sheet(p).locator('.fake-ece').waitFor({ timeout: 10000 });
  assert.equal(await p.evaluate(() => window.__expressCheckout.buttonTheme.applePay), 'black');
  await shot(p, 'stars-light');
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
