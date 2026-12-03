/* Checkout sheet (dc, Dec 2026: "Polar denied me so I can only do Stripe for all products. I also want to make a
 * fully custom checkout sheet"). One sheet for clothing, Stars and VIP. It opens from the nav like every other menu
 * (MPProfiles.openSheet) and is built from the site's own controls; only the card / Apple Pay / Google Pay box is
 * Stripe's Payment Element, styled with the same tokens. The Worker prices everything (api/stripe/*): the page never
 * decides an amount. Loaded on demand by shop.js (MPPay). */
(function () {
  "use strict";
  var API = "https://api.misereperdue.com/api/stripe/";
  var STRIPE_JS = "https://js.stripe.com/v3/";
  var cfgP = null, stripeP = null;

  function tok() { try { return localStorage.getItem("chat_token"); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(c) { var n = Math.round(Number(c) || 0) / 100; return "CA$" + (n % 1 ? n.toFixed(2) : String(n)); }
  function haptic(n) { try { window.haptic && window.haptic(n || 12); } catch (e) {} }

  function config() {
    return cfgP || (cfgP = fetch(API + "config", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : { enabled: false }; })
      .catch(function () { cfgP = null; return { enabled: false }; }));
  }
  function loadStripe(pk) {
    if (stripeP) return stripeP;
    stripeP = new Promise(function (resolve, reject) {
      if (window.Stripe) return resolve(window.Stripe(pk));
      var s = document.createElement("script");
      s.src = STRIPE_JS;
      s.async = true;
      s.onload = function () { window.Stripe ? resolve(window.Stripe(pk)) : reject(new Error("stripe")); };
      s.onerror = function () { s.remove(); reject(new Error("stripe")); };
      document.head.appendChild(s);
    }).catch(function (e) { stripeP = null; throw e; });
    return stripeP;
  }
  function call(path, body, auth) {
    var h = { "Content-Type": "application/json" };
    if (auth && tok()) h.Authorization = "Bearer " + tok();
    return fetch(API + path, { method: "POST", cache: "no-store", headers: h, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j || {} }; }); })
      .catch(function () { return { status: 0, j: { error: "You're offline. Check your connection and try again." } }; });
  }

  /* The Payment Element wears the site's tokens (light and dark), so the card box looks like our own fields. */
  function isDark() {
    var t = document.documentElement.getAttribute("data-theme");
    return t ? t === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function appearance() {
    var dark = isDark();
    var ink = dark ? "#f5f5f7" : "#1c1c1e", bg = dark ? "#0b1433" : "#ffffff", muted = dark ? "#b7bdd0" : "#636366";
    var fill = dark ? "rgba(255,255,255,0.07)" : "#f4f4f6", line = dark ? "rgba(245,245,247,0.14)" : "rgba(28,28,30,0.11)";
    return {
      theme: dark ? "night" : "stripe",
      labels: "floating",
      variables: {
        colorPrimary: ink, colorBackground: bg, colorText: ink, colorTextSecondary: muted, colorTextPlaceholder: muted,
        colorDanger: dark ? "#ff5a5f" : "#e5484d", colorIcon: muted,
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
        fontSizeBase: "16px", fontWeightNormal: "400", fontWeightMedium: "600", spacingUnit: "4px", borderRadius: "12px", gridRowSpacing: "12px", gridColumnSpacing: "8px"
      },
      rules: {
        ".Input": { backgroundColor: fill, border: "none", boxShadow: "none" },
        ".Input:focus": { boxShadow: "0 0 0 2px " + line },
        ".Input--invalid": { boxShadow: "0 0 0 2px " + (dark ? "#ff5a5f" : "#e5484d") },
        ".Tab": { backgroundColor: fill, border: "none", boxShadow: "none" },
        ".Tab:hover": { color: ink },
        ".Tab--selected, .Tab--selected:hover, .Tab--selected:focus": { backgroundColor: ink, color: bg, boxShadow: "none" },
        ".TabIcon--selected": { fill: bg },
        ".TabLabel--selected": { color: bg },
        ".Block": { backgroundColor: fill, border: "none", boxShadow: "none" },
        ".Label": { color: muted, fontWeight: "500" },
        ".AccordionItem": { backgroundColor: fill, border: "none", boxShadow: "none" }
      }
    };
  }

  /* ---- the sheet ---- */
  var X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7"/></svg>';
  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var current = null;

  function openSheet(title) {
    if (current) { try { current.close(true); } catch (e) {} current = null; }
    var sh = window.MPProfiles && MPProfiles.openSheet ? MPProfiles.openSheet({ title: title, owner: "pay", bodyClass: "pay", maxHeight: 720, onClose: function () { if (current === api) current = null; } }) : null;
    var api;
    if (sh) {
      api = { body: sh.body, close: sh.close, resize: sh.resize };
    } else {
      /* fallback (no nav on this page): a plain centred sheet */
      var wrap = document.createElement("div");
      wrap.className = "pay-fb";
      wrap.innerHTML = '<div class="pay-fb-card" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="pay-fb-head"><strong>' + esc(title) + '</strong><button type="button" class="mp-profile-control" aria-label="Close">' + X + '</button></div><div class="pay"></div></div>';
      document.body.appendChild(wrap);
      var close = function () { wrap.remove(); if (current === api) current = null; };
      wrap.querySelector(".pay-fb-head button").onclick = close;
      wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
      api = { body: wrap.querySelector(".pay"), close: close, resize: function () {} };
    }
    /* the Stripe box grows and shrinks (errors, Apple Pay row): keep the sheet fitted */
    var t = 0;
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { clearTimeout(t); t = setTimeout(function () { if (api.body.isConnected) api.resize(); else ro.disconnect(); }, 60); });
      ro.observe(api.body);
    }
    current = api;
    return api;
  }
  function loading(b, msg) {
    b.innerHTML = '<div class="pay-wait"><span class="btn-spin"></span><span>' + esc(msg || "Getting checkout ready…") + "</span></div>";
  }
  function failView(sh, msg) {
    sh.body.innerHTML = '<div class="pay-done is-fail"><p class="pay-done-h">Checkout isn’t available</p><p class="pay-done-s">' + esc(msg || "Please try again in a moment.") + '</p><button class="btn pay-close" type="button">Close</button></div>';
    sh.body.querySelector(".pay-close").onclick = function () { sh.close(); };
    sh.resize();
  }
  function doneView(sh, head, sub) {
    haptic(30);
    sh.body.innerHTML = '<div class="pay-done"><span class="pay-done-ico">' + CHECK + '</span><p class="pay-done-h">' + esc(head) + '</p><p class="pay-done-s">' + esc(sub) + '</p><button class="btn pay-close" type="button">Done</button></div>';
    sh.body.querySelector(".pay-close").onclick = function () { sh.close(); };
    sh.resize();
  }
  function row(k, v, cls) { return '<div class="pay-row' + (cls ? " " + cls : "") + '"><span>' + k + "</span><span>" + v + "</span></div>"; }
  function setBusy(btn, on, label) {
    btn.disabled = !!on;
    if (on) { btn.setAttribute("aria-busy", "true"); btn.innerHTML = '<span class="btn-spin"></span>'; }
    else { btn.removeAttribute("aria-busy"); btn.textContent = label; }
  }
  function returnUrl(kind) { return location.origin + location.pathname + "?paid=" + kind + location.hash; }
  function payError(e) {
    if (!e) return "Payment didn't go through. Please try again.";
    if (e.type === "card_error" || e.type === "validation_error") return e.message;
    return "Payment didn't go through. Please try again.";
  }

  /* ---- Stars and VIP (signed in; priced and taxed by the Worker) ---- */
  function digital(product, pack, onDone) {
    if (!tok()) { window.MPNav && MPNav.show && MPNav.show("journal"); return; }
    var vip = product === "vip";
    var sh = openSheet(vip ? "VIP" : "Stars");
    var b = sh.body;
    loading(b);
    Promise.all([config(), call("intent", vip ? { product: "vip" } : { product: "stars", pack: pack }, true)]).then(function (res) {
      var cfg = res[0], r = res[1];
      if (!b.isConnected) return;
      if (!cfg || !cfg.enabled) return failView(sh, "Payments are paused right now. Please try again later.");
      if (r.status !== 200 || !r.j.clientSecret) return failView(sh, r.status === 401 ? "Sign in, then try again." : r.j.error);
      return loadStripe(cfg.publishableKey).then(function (stripe) {
        if (!b.isConnected) return;
        var d = r.j, label = vip ? "Subscribe · " + money(d.total) : "Pay " + money(d.total);
        var title = vip ? "VIP" : Number(pack).toLocaleString("en-US") + " Stars";
        var sub = vip ? "Every 30 days until you cancel" : "Added to your account right away";
        b.innerHTML =
          '<div class="pay-sec"><div class="pay-item"><span class="pay-art ' + (vip ? "is-vip" : "is-stars") + '" aria-hidden="true"></span><span class="pay-item-t"><b>' + esc(title) + "</b><small>" + esc(sub) + "</small></span><span>" + money(d.subtotal) + "</span></div></div>" +
          '<div class="pay-sec pay-sum">' + row("Subtotal", money(d.subtotal)) + row("Tax", d.tax ? money(d.tax) : "None") + row(vip ? "Due today" : "Total", money(d.total), "is-total") + "</div>" +
          (vip ? '<p class="pay-fine">Renews automatically at ' + money(d.total) + " every 30 days. Cancel anytime from your profile; VIP stays on until the end of the period you paid for.</p>" : "") +
          '<div class="pay-sec"><div class="pay-pe"></div></div>' +
          '<p class="pay-err" role="alert"></p><button class="btn accent pay-go" type="button">' + esc(label) + "</button>" +
          '<p class="pay-note">' + LOCK + "<span>Secured by Stripe. Misère Perdue never sees your card.</span></p>";
        var elements = stripe.elements({ clientSecret: d.clientSecret, appearance: appearance() });
        var pe = elements.create("payment", { layout: { type: "tabs" }, business: { name: "Misère Perdue" } });
        pe.mount(b.querySelector(".pay-pe"));
        pe.on("ready", function () { sh.resize(); });
        var go = b.querySelector(".pay-go"), err = b.querySelector(".pay-err");
        go.onclick = function () {
          if (go.disabled) return;
          haptic(12);
          err.textContent = "";
          setBusy(go, true);
          stripe.confirmPayment({ elements: elements, confirmParams: { return_url: returnUrl(vip ? "vip" : "stars") }, redirect: "if_required" }).then(function (out) {
            if (out.error) { err.textContent = payError(out.error); setBusy(go, false, label); sh.resize(); return; }
            var st = out.paymentIntent && out.paymentIntent.status;
            if (st === "succeeded" || st === "processing") {
              doneView(sh, vip ? "Welcome to VIP" : title + " on the way", vip ? "Your VIP badge and perks turn on in a moment." : "They’ll appear on your account in a moment.");
              onDone && onDone(st);
              return;
            }
            err.textContent = "Payment didn't go through. Please try again.";
            setBusy(go, false, label);
          });
        };
        sh.resize();
      });
    }).catch(function () { if (b.isConnected) failView(sh, "Couldn't load the payment form. Check your connection and try again."); });
  }

  /* ---- clothing: bag, contact, delivery, shipping (from Stripe), tax (Stripe Tax), payment ---- */
  var COUNTRIES = ["CA", "US", "AU", "AT", "BE", "BR", "CH", "DE", "DK", "ES", "FI", "FR", "GB", "HK", "IE", "IT", "JP", "KR", "MX", "NL", "NO", "NZ", "PT", "SE", "SG"];
  var PROVINCES = { AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador", NS: "Nova Scotia", NT: "Northwest Territories", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec", SK: "Saskatchewan", YT: "Yukon" };
  function countryName(cc) {
    try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc) || cc; } catch (e) { return cc; }
  }
  function savedShip() { try { return JSON.parse(localStorage.getItem("mp_ship") || "null") || {}; } catch (e) { return {}; } }
  function saveShip(v) { try { localStorage.setItem("mp_ship", JSON.stringify(v)); } catch (e) {} }

  function clothing(onDone) {
    var lines = (window.MP && MP.readCart ? MP.readCart() : []).map(function (l) { return { id: l.id, size: l.size, qty: parseInt(l.qty, 10) || 0 }; }).filter(function (l) { return l.qty > 0; });
    if (!lines.length) return;
    var sh = openSheet("Checkout");
    var b = sh.body;
    loading(b);
    var st = { quote: null, rate: null, total: 0, seq: 0, stripe: null, elements: null, pe: null, busy: false };
    Promise.all([config(), call("quote", { lines: lines })]).then(function (res) {
      var cfg = res[0], r = res[1];
      if (!b.isConnected) return;
      if (!cfg || !cfg.enabled) return failView(sh, "Payments are paused right now. Please try again later.");
      if (r.status !== 200) return failView(sh, r.j.error);
      return loadStripe(cfg.publishableKey).then(function (stripe) {
        if (!b.isConnected) return;
        st.stripe = stripe;
        render(r.j);
      });
    }).catch(function () { if (b.isConnected) failView(sh, "Couldn't load the payment form. Check your connection and try again."); });

    function render(q0) {
      var saved = savedShip(), country = saved.country || "CA";
      var items = q0.items.map(function (it) {
        var p = window.MP && MP.PRODUCTS ? MP.PRODUCTS[it.id] : null, img = p && p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : "";
        return '<div class="pay-item"><span class="pay-art">' + img + (it.qty > 1 ? '<i class="pay-qty">' + it.qty + "</i>" : "") + '</span><span class="pay-item-t"><b>' + esc(it.title) + "</b>" + (it.size ? "<small>" + esc(it.size) + "</small>" : "") + "</span><span>" + money(it.unit * it.qty) + "</span></div>";
      }).join("");
      var opts = COUNTRIES.map(function (cc) { return '<option value="' + cc + '"' + (cc === country ? " selected" : "") + ">" + esc(countryName(cc)) + "</option>"; }).join("");
      b.innerHTML =
        '<div class="pay-sec pay-items">' + items + "</div>" +
        '<div class="pay-sec"><p class="pay-h">Contact</p><input class="pay-f" name="email" type="email" inputmode="email" autocomplete="email" placeholder="Email for your receipt" value="' + esc(saved.email || "") + '"></div>' +
        '<div class="pay-sec pay-addr"><p class="pay-h">Delivery</p>' +
          '<select class="pay-f" name="country" autocomplete="country" aria-label="Country">' + opts + "</select>" +
          '<input class="pay-f" name="name" autocomplete="name" placeholder="Full name" value="' + esc(saved.name || "") + '">' +
          '<input class="pay-f" name="line1" autocomplete="address-line1" placeholder="Address" value="' + esc(saved.line1 || "") + '">' +
          '<input class="pay-f" name="line2" autocomplete="address-line2" placeholder="Apartment, suite (optional)" value="' + esc(saved.line2 || "") + '">' +
          '<div class="pay-2"><input class="pay-f" name="city" autocomplete="address-level2" placeholder="City" value="' + esc(saved.city || "") + '"><span class="pay-state"></span></div>' +
          '<input class="pay-f" name="postal_code" autocomplete="postal-code" autocapitalize="characters" placeholder="Postal code" value="' + esc(saved.postal_code || "") + '">' +
        "</div>" +
        '<div class="pay-sec pay-ship" hidden><p class="pay-h">Shipping</p><div class="pay-rates" role="radiogroup" aria-label="Shipping"></div></div>' +
        '<div class="pay-sec pay-sum"></div>' +
        '<div class="pay-sec pay-pesec" hidden><p class="pay-h">Payment</p><div class="pay-pe"></div></div>' +
        '<p class="pay-err" role="alert"></p><button class="btn accent pay-go" type="button" disabled>Add your address</button>' +
        '<p class="pay-note">' + LOCK + "<span>Secured by Stripe. Misère Perdue never sees your card.</span></p>";
      stateField(country, saved.state || "");
      summary(q0.subtotal, null, null, null);
      var t = 0;
      b.querySelector(".pay-addr").addEventListener("input", function (e) {
        if (e.target.name === "country") stateField(e.target.value, "");
        clearTimeout(t); t = setTimeout(requote, 450);
      });
      b.querySelector(".pay-addr").addEventListener("change", function () { clearTimeout(t); t = setTimeout(requote, 50); });
      b.querySelector(".pay-go").onclick = pay;
      if (complete()) requote();
      sh.resize();
    }
    function field(n) { var el = b.querySelector('[name="' + n + '"]'); return el ? el.value.trim() : ""; }
    function stateField(cc, val) {
      var box = b.querySelector(".pay-state");
      if (cc === "CA") {
        box.innerHTML = '<select class="pay-f" name="state" autocomplete="address-level1" aria-label="Province"><option value="">Province</option>' +
          Object.keys(PROVINCES).map(function (k) { return '<option value="' + k + '"' + (k === val ? " selected" : "") + ">" + esc(PROVINCES[k]) + "</option>"; }).join("") + "</select>";
      } else {
        box.innerHTML = '<input class="pay-f" name="state" autocomplete="address-level1" placeholder="' + (cc === "US" ? "State" : "Region") + '" value="' + esc(val) + '">';
      }
    }
    function address() {
      return { name: field("name"), line1: field("line1"), line2: field("line2"), city: field("city"), state: field("state"), postal_code: field("postal_code"), country: field("country") };
    }
    function complete() {
      var a = address();
      return !!(a.name && a.line1 && a.city && a.country && (a.postal_code || !/^(CA|US|GB|AU)$/.test(a.country)) && (a.state || !/^(CA|US|AU)$/.test(a.country)));
    }
    function summary(sub, ship, tax, total) {
      var s = row("Subtotal", money(sub)) +
        row("Shipping", ship == null ? '<span class="pay-dim">After address</span>' : ship ? money(ship) : "Free") +
        row("Tax", tax == null ? '<span class="pay-dim">After address</span>' : tax ? money(tax) : "None") +
        row("Total", money(total == null ? sub : total), "is-total");
      b.querySelector(".pay-sum").innerHTML = s;
    }
    function rates(list, sel) {
      var box = b.querySelector(".pay-rates");
      box.innerHTML = list.map(function (r) {
        return '<button type="button" class="pay-rate' + (r.id === sel ? " is-on" : "") + '" role="radio" aria-checked="' + (r.id === sel) + '" data-rate="' + esc(r.id) + '"><span class="pay-dot" aria-hidden="true"></span><span class="pay-rate-t"><b>' + esc(r.name) + "</b>" + (r.eta ? "<small>" + esc(r.eta) + "</small>" : "") + "</span><span>" + (r.amount ? money(r.amount) : "Free") + "</span></button>";
      }).join("");
      box.querySelectorAll("[data-rate]").forEach(function (el) {
        el.onclick = function () { if (st.rate === el.dataset.rate) return; haptic(8); st.rate = el.dataset.rate; requote(); };
      });
      b.querySelector(".pay-ship").hidden = !list.length;
    }
    function requote() {
      if (!b.isConnected || st.busy) return;
      var go = b.querySelector(".pay-go"), err = b.querySelector(".pay-err");
      if (!complete()) { st.quote = null; go.disabled = true; go.textContent = "Add your address"; return; }
      var my = ++st.seq;
      st.quote = null;
      go.disabled = true;
      go.innerHTML = '<span class="btn-spin"></span>';
      call("quote", { lines: lines, address: address(), rate: st.rate }).then(function (r) {
        if (my !== st.seq || !b.isConnected) return;
        if (r.status !== 200) {
          err.textContent = r.j.error || "Couldn't price your order. Please try again.";
          rates([], null);
          summary(r.j.subtotal || 0, null, null, null);
          go.textContent = "Check your address";
          sh.resize();
          return;
        }
        err.textContent = "";
        var q = r.j;
        st.quote = q.quote; st.rate = q.rate; st.total = q.total;
        rates(q.rates, q.rate);
        summary(q.subtotal, q.shipping, q.tax, q.total);
        mountPayment(q.total);
        go.disabled = false;
        go.textContent = "Pay " + money(q.total);
        sh.resize();
      });
    }
    function mountPayment(total) {
      if (st.elements) { st.elements.update({ amount: total }); return; }
      st.elements = st.stripe.elements({ mode: "payment", amount: total, currency: "cad", appearance: appearance() });
      st.pe = st.elements.create("payment", { layout: { type: "tabs" }, business: { name: "Misère Perdue" }, fields: { billingDetails: { address: "auto" } } });
      b.querySelector(".pay-pesec").hidden = false;
      st.pe.mount(b.querySelector(".pay-pe"));
      st.pe.on("ready", function () { sh.resize(); });
    }
    function pay() {
      var go = b.querySelector(".pay-go"), err = b.querySelector(".pay-err");
      if (go.disabled || !st.quote || st.busy) return;
      var email = field("email");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = "Add your email for the receipt."; b.querySelector('[name="email"]').focus(); return; }
      haptic(12);
      err.textContent = "";
      st.busy = true;
      var label = "Pay " + money(st.total);
      setBusy(go, true);
      var a = address();
      saveShip({ email: email, name: a.name, line1: a.line1, line2: a.line2, city: a.city, state: a.state, postal_code: a.postal_code, country: a.country });
      function stop(msg) { st.busy = false; err.textContent = msg; setBusy(go, false, label); sh.resize(); }
      st.elements.submit().then(function (s) {
        if (s.error) return stop(payError(s.error));
        return call("intent", { quote: st.quote, email: email }, true).then(function (r) {
          if (r.status !== 200 || !r.j.clientSecret) {
            if (r.status === 409) { st.busy = false; setBusy(go, false, label); err.textContent = r.j.error || "Review your order again."; requote(); return; }
            return stop(r.j.error || "Couldn't start payment. Please try again.");
          }
          return st.stripe.confirmPayment({ elements: st.elements, clientSecret: r.j.clientSecret, confirmParams: { return_url: returnUrl("order") }, redirect: "if_required" }).then(function (out) {
            if (out.error) return stop(payError(out.error));
            var s2 = out.paymentIntent && out.paymentIntent.status;
            if (s2 !== "succeeded" && s2 !== "processing") return stop("Payment didn't go through. Please try again.");
            st.busy = false;
            try { MP.writeCart([]); } catch (e) {}
            doneView(sh, "Order confirmed", "A confirmation is on its way to " + email + ". We’ll email you again when it ships.");
            onDone && onDone(s2);
          });
        });
      }).catch(function () { stop("Payment didn't go through. Please try again."); });
    }
  }

  window.MPPay = {
    config: config,
    stars: function (pack, onDone) { digital("stars", pack, onDone); },
    vip: function (onDone) { digital("vip", null, onDone); },
    clothing: clothing
  };
})();
