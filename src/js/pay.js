/* Full-page Shop checkout. Stripe mounts the same wallet and card elements; the Worker still quotes and prices all orders. */
(function () {
  "use strict";
  var API = "https://api.misereperdue.com/api/stripe/";
  var STRIPE_JS = "https://js.stripe.com/v3/";
  var PACKS = [500, 1100, 2400, 6500];
  var cfgP = null, stripeP = null, current = null;

  function tok() { try { return localStorage.getItem("chat_token"); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(c) { var n = Math.round(Number(c) || 0) / 100; return "CA$" + (n % 1 ? n.toFixed(2) : String(n)); }
  function haptic(n) { try { window.haptic && window.haptic(n || 12); } catch (e) {} }
  function isDark() {
    var t = document.documentElement.getAttribute("data-theme");
    return t ? t === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }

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

  /* Stripe's boxes wear the site's tokens, light and dark. colorBackground is tuned, not the sheet colour: Stripe derives
     the Link box's "Optional" tag border from it (no rule reaches that tag), and these values make that border land on
     the sheet's own colour so it disappears (per dc, Dec 4; retuned Dec 6 against the real sheet). Every visible surface sets its own background below. */
  function appearance() {
    var dark = isDark();
    var ink = dark ? "#f5f5f7" : "#1c1c1e", bg = dark ? "#0b1433" : "#ffffff", muted = dark ? "#b7bdd0" : "#636366";
    var fill = dark ? "rgba(255,255,255,0.07)" : "#f4f4f6", line = dark ? "rgba(245,245,247,0.16)" : "rgba(28,28,30,0.12)";
    return {
      theme: dark ? "night" : "stripe",
      labels: "floating",
      variables: {
        colorPrimary: ink, colorBackground: dark ? "#050816" : "#fdfdfe", colorText: ink, colorTextSecondary: muted, colorTextPlaceholder: muted,
        colorDanger: dark ? "#ff5a5f" : "#e5484d", colorIcon: muted,
        fontFamily: getComputedStyle(document.body).fontFamily,
        fontSizeBase: "16px", fontWeightNormal: "400", fontWeightMedium: "600", spacingUnit: "4px", borderRadius: "14px", gridRowSpacing: "12px", gridColumnSpacing: "8px"
      },
      rules: {
        /* a transparent border, not "none": Stripe's Link sign-up box otherwise draws its own blue outline (per dc, Dec 3) */
        ".Input": { backgroundColor: fill, border: "1px solid transparent", boxShadow: "none" },
        ".Input:focus": { border: "1px solid transparent", boxShadow: "0 0 0 2px " + line },
        ".Input--invalid": { border: "1px solid transparent", boxShadow: "0 0 0 2px " + (dark ? "#ff5a5f" : "#e5484d") },
        ".Tab": { backgroundColor: fill, border: "none", boxShadow: "none" },
        ".Tab--selected, .Tab--selected:hover, .Tab--selected:focus": { backgroundColor: ink, color: bg, boxShadow: "none" },
        ".TabIcon--selected": { fill: bg },
        ".TabLabel--selected": { color: bg },
        /* the Link box: no fill so its Email field (same fill as every other field) shows inside it (per dc, Dec 4) */
        ".Block": { backgroundColor: "transparent", border: "1px solid " + line, boxShadow: "none" },
        /* the Link box's row dividers came out as thin navy lines (per dc, Dec 4) */
        ".BlockDivider": { backgroundColor: "transparent" },
        ".Label": { color: muted, fontWeight: "500" },
        ".AccordionItem": { backgroundColor: fill, border: "none", boxShadow: "none" }
      }
    };
  }

  /* ---- icons ---- */
  function ico(d, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  var I = {
    x: ico('<path d="M7 7L17 17M17 7L7 17"/>'),
    check: ico('<path d="M5 12L9.66667 17L19 7"/>', 2.6),
    lock: ico('<path d="M7.5 10V6.5C7.5 4.01472 9.51472 2 12 2C14.4853 2 16.5 4.01472 16.5 6.5V10M4 13V19C4 20.6569 5.34315 22 7 22H17C18.6569 22 20 20.6569 20 19V13C20 11.3431 18.6569 10 17 10H7C5.34315 10 4 11.3431 4 13Z"/><path d="M13.5 16C13.5 16.8284 12.8284 17.5 12 17.5C11.1716 17.5 10.5 16.8284 10.5 16C10.5 15.1716 11.1716 14.5 12 14.5C12.8284 14.5 13.5 15.1716 13.5 16Z" fill="currentColor" stroke="none"/>'),
    pin: ico('<path d="M17.962848 15.333333L12 22L6.037152 15.333333C4.725272 13.866607 4 11.96782 4 10C4 5.581722 7.581722 2 12 2C16.418278 2 20 5.581722 20 10C20 11.96782 19.274728 13.866607 17.962848 15.333333ZM15 10C15 11.6569 13.6569 13 12 13C10.3431 13 9 11.6569 9 10C9 8.3431 10.3431 7 12 7C13.6569 7 15 8.3431 15 10Z"/>'),
    truck: ico('<path d="M14 18V7C14 5.34315 12.6569 4 11 4H5C3.34315 4 2 5.34315 2 7V17C2 17.5523 2.44772 18 3 18H4M10 18H14M20 18H21C21.5523 18 22 17.5523 22 17V13C22 12.4696 21.7893 11.9609 21.4142 11.5858L18.4142 8.58579C18.0391 8.21071 17.5304 8 17 8H14M9 18C9 19.1046 8.1046 20 7 20C5.8954 20 5 19.1046 5 18C5 16.8954 5.8954 16 7 16C8.1046 16 9 16.8954 9 18ZM19 18C19 19.1046 18.1046 20 17 20C15.8954 20 15 19.1046 15 18C15 16.8954 15.8954 16 17 16C18.1046 16 19 16.8954 19 18Z"/>'),
    mail: ico('<path d="M5 4H19C20.6569 4 22 5.34315 22 7V17C22 18.6569 20.6569 20 19 20H5C3.34315 20 2 18.6569 2 17V7C2 5.34315 3.34315 4 5 4ZM2 7L11.2929 11C11.7154 11.2817 12.2846 11.2817 12.7071 11L22 7"/>')
  };

  /* The full-page route owns its own scroll and a browser-history entry. */
  function openCheckoutPage(title, trigger) {
    var page=document.createElement("section"), headingId="mp-checkout-title";
    var previousFocus=trigger||document.activeElement, state=history.state||{};
    var routeId="checkout-"+Date.now(), didPush=false, leaving=false, closed=false;
    var held=Array.from(document.querySelectorAll("main.page,#mp-dock,#nav")).map(function(el){return [el,el.inert];});
    var reduced=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
    var back=ico('<path d="M15 6L9 12L15 18"/>');
    page.className="mp-checkout-page";
    page.setAttribute("aria-labelledby",headingId);
    page.dataset.product=title.toLowerCase();
    page.innerHTML='<header class="mp-checkout-head"><button type="button" aria-label="Back">'+back+'</button><h1 id="'+headingId+'" tabindex="-1">Checkout</h1><span aria-hidden="true"></span></header><div class="mp-checkout-scroll"><div class="pay"></div></div>';
    var body=page.querySelector(".pay"), heading=page.querySelector("h1"), button=page.querySelector("button");
    document.body.appendChild(page);
    held.forEach(function(entry){entry[0].inert=true;});
    document.documentElement.classList.add("mp-pay-open","mp-pay-page-open");
    window.dispatchEvent(new Event("mp-pay-open"));
    var api={body:body, close:close, resize:fitViewport, onClose:null};
    var models=checkoutModels(body);
    api.refreshModels=models.refresh;api.stopModels=models.stop;
    current=api;
    var detachKeyboard=keepFieldInView(api);
    function fitViewport() {
      var v=window.visualViewport;
      if(v){var t=Math.max(0,Math.min(v.offsetTop||0,innerHeight-v.height));page.style.setProperty("--checkout-vp",v.height+"px");page.style.setProperty("--checkout-top",t+"px");}
    }
    function finished(){
      if(closed)return;closed=true;
      window.removeEventListener("popstate",pop);window.removeEventListener("hashchange",pop);window.removeEventListener("resize",fitViewport);
      if(window.visualViewport){visualViewport.removeEventListener("resize",fitViewport);visualViewport.removeEventListener("scroll",fitViewport);}
      document.removeEventListener("keydown",key,true);
      detachKeyboard();api.stopModels();if(api.onClose)api.onClose();page.remove();
      held.forEach(function(e){e[0].inert=e[1];});
      document.documentElement.classList.remove("mp-pay-open","mp-pay-page-open");
      window.dispatchEvent(new Event("mp-pay-open"));
      if(current===api)current=null;
      if(previousFocus&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});
    }
    function exit(fast){
      if(leaving)return;leaving=true;
      page.inert=true;
      page.getAnimations?.().forEach(function(animation){animation.cancel();});
      if(fast||reduced||!page.animate){finished();return;}
      var animation=page.animate([{opacity:1,transform:"none"},{opacity:0,transform:"translateY(18px)"}],
        {duration:190,easing:"cubic-bezier(.4,0,.6,1)",fill:"forwards"});
      animation.finished.then(finished,finished);
    }
    function pop(){if(!history.state||history.state.mpCheckoutPage!==routeId)exit(false);}
    function close(){
      if(leaving)return;
      if(didPush&&history.state?.mpCheckoutPage===routeId){history.back();return;}
      exit(false);
    }
    function key(e){if(e.key==="Escape"&&!e.defaultPrevented){e.preventDefault();e.stopImmediatePropagation();close();}}
    button.addEventListener("click",close);
    document.addEventListener("keydown",key,true);
    try {history.pushState(Object.assign({},state,{mpCheckoutPage:routeId}),"",location.href);didPush=true;} catch(_){}
    window.addEventListener("popstate",pop);window.addEventListener("hashchange",pop);
    window.addEventListener("resize",fitViewport);
    if(window.visualViewport){visualViewport.addEventListener("resize",fitViewport);visualViewport.addEventListener("scroll",fitViewport);}
    fitViewport();heading.focus({preventScroll:true});
    if(!reduced&&page.animate){
      var source=previousFocus?.getBoundingClientRect?.(),lift=source?Math.max(8,Math.min(22,source.top*.065)):14;
      var easing="cubic-bezier(.22,.75,.18,1)";
      // The surface is opaque from the first frame; only the contents travel.
      body.animate([{opacity:.35,transform:"translateY("+Math.round(lift)+"px)"},{opacity:1,transform:"none"}],{duration:270,easing:easing});
    }
    return api;
  }
  /* Leave tap-versus-scroll recognition and focus to the browser. Adjust visibility only after actual focus. */
  function keepFieldInView(api) {
    var body = api.body, FIELD = "input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,iframe";
    var y0 = window.scrollY, timers = [];
    function typing() { var a = document.activeElement; return !!a && body.isConnected && body.contains(a) && a.matches(FIELD); }
    function scroller(el) { var n = el.parentElement; while (n && n !== document.body) { var o = getComputedStyle(n).overflowY; if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n; n = n.parentElement; } return null; }
    function pin() { if (Math.abs(window.scrollY - y0) > 1) window.scrollTo(0, y0); }
    function fit() {
      if (!typing()) return;
      pin();
      /* sheet first: sit on the keyboard and take all the room above it, then bring the field into view */
      if (window.MPDock && MPDock.kb) MPDock.kb();
      window.dispatchEvent(new Event("resize"));
      var el = document.activeElement, sc = scroller(el); if (!sc) return;
      var r = el.getBoundingClientRect(), s = sc.getBoundingClientRect(), vv = window.visualViewport;
      /* iOS 26 can report an offset larger than the window allows (it shrinks the window for the keyboard); hold it to that */
      var vt = vv ? Math.max(0, Math.min(vv.offsetTop || 0, innerHeight - vv.height)) : 0;
      var top = Math.max(s.top, vt) + 16, bottom = Math.min(s.bottom, vv ? vt + vv.height : innerHeight) - 16;
      if (r.bottom > bottom) sc.scrollTop += Math.min(r.bottom - bottom, r.top - top);
      else if (r.top < top) sc.scrollTop -= top - r.top;
    }
    function settle() { timers.forEach(clearTimeout); timers = [40, 200, 420, 750].map(function (ms) { return setTimeout(fit, ms); }); }
    body.addEventListener("touchstart", function () { if (!typing()) y0 = window.scrollY; }, { passive: true });
    body.addEventListener("focusin", settle);
    body.addEventListener("focusout", function () { setTimeout(function () { if (!typing()) { if (window.MPDock && MPDock.kb) MPDock.kb(); window.dispatchEvent(new Event("resize")); } }, 120); });
    function onVV(e) {
      if(!typing())return;
      if(e.type==="scroll")pin();
      settle();
    }
    if(window.visualViewport){
      visualViewport.addEventListener("resize",onVV);
      visualViewport.addEventListener("scroll",onVV);
    }
    return function(){
      timers.forEach(clearTimeout);
      if(window.visualViewport){visualViewport.removeEventListener("resize",onVV);visualViewport.removeEventListener("scroll",onVV);}
    };
  }
  function loading(b) { b.innerHTML = '<div class="pay-wait"><span class="btn-spin"></span><span>Getting checkout ready…</span></div>'; }
  function failView(sh, msg) {
    sh.stopModels();
    sh.body.innerHTML = '<div class="pay-done is-fail"><p class="pay-done-h">Checkout isn’t available</p><p class="pay-done-s">' + esc(msg || "Please try again in a moment.") + '</p><button class="btn pay-close" type="button">Close</button></div>';
    sh.body.querySelector(".pay-close").onclick = function () { sh.close(); };
    sh.resize();
  }
  /* "It's yours." (design 6): the product settles into a glowing ring and a check lands on it. */
  function doneView(sh, o) {
    sh.stopModels();
    haptic(30);
    sh.body.innerHTML = '<div class="pay-yours">' +
      '<div class="pay-ring">' + (o.img ? stage(o.img, "pay-ring-img" + (o.cut ? " is-cut" : "")) : "") + '<span class="pay-ok">' + I.check + "</span></div>" +
      '<p class="pay-yours-h">It’s yours.</p><p class="pay-yours-s">' + esc(o.text) + "</p>" +
      (o.ref ? '<p class="pay-ref">ORDER ' + esc(o.ref) + (o.total != null ? " · " + esc(money(o.total)) : "") + "</p>" : "") +
      '<button class="btn pay-close" type="button">Done</button></div>';
    sh.body.querySelector(".pay-close").onclick = function () { sh.close(); };
    sh.resize();
  }
  function orderRef(pi) { var id = String(pi && pi.id || ""); return id ? "MP-" + id.slice(-6).toUpperCase() : null; }
  /* Product art is shot on navy, so it always sits on its own navy tile. */
  function stage(src, cls) { return '<span class="pay-stage ' + (cls || "") + '"><img src="' + esc(src) + '" alt="" decoding="async"></span>'; }
  /* Plain price, e.g. CA$5.24 (per dc, Dec 3: no raised cents or tiny currency) */
  function bigNum(c) {
    var n = Math.round(Number(c) || 0) / 100;
    return '<span class="pay-big is-plain">CA$' + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "</span>";
  }
  /* Where the buyer is (tax follows it): a flag next to the price line. /api/geo (functions/api/geo.js) reads the
     country from Cloudflare's request data, so the visitor's IP never goes to a third party. */
  var geoP = null;
  function flagOf(cc) { return /^[A-Z]{2}$/.test(cc || "") ? String.fromCodePoint.apply(null, cc.split("").map(function (ch) { return 127397 + ch.charCodeAt(0); })) : ""; }
  function geo() {
    if (geoP) return geoP;
    try { var c = sessionStorage.getItem("mp-geo-cc"); if (c) return (geoP = Promise.resolve(c)); } catch (e) {}
    geoP = new Promise(function (res) {
      var t = setTimeout(function () { res(""); }, 5000);
      fetch("/api/geo").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        clearTimeout(t);
        var cc = j && typeof j.country_code === "string" ? j.country_code.toUpperCase() : "";
        if (cc) try { sessionStorage.setItem("mp-geo-cc", cc); } catch (e) {}
        res(cc);
      }).catch(function () { clearTimeout(t); res(""); });
    });
    return geoP;
  }
  /* the flag waves (shop.js's MPWaveFlag, per dc, Dec 8); plain emoji where it can't */
  function setFlag(el, cc, w, h) { if (!el) return; if (window.MPWaveFlag) window.MPWaveFlag(el, cc, w, h); else el.textContent = flagOf(cc); }
  function row(k, v, cls) { return '<div class="pay-row' + (cls ? " " + cls : "") + '"><span>' + k + "</span><span>" + v + "</span></div>"; }
  function returnUrl(kind) { return location.origin + location.pathname + "?paid=" + kind + location.hash; }
  function payError(e) {
    if (!e) return "Payment didn't go through. Please try again.";
    if (e.type === "card_error" || e.type === "validation_error") return e.message;
    return "Payment didn't go through. Please try again.";
  }
  function setBusy(btn, on, label) {
    btn.disabled = !!on;
    if (on) { btn.setAttribute("aria-busy", "true"); btn.innerHTML = '<span class="btn-spin"></span>'; }
    else { btn.removeAttribute("aria-busy"); btn.textContent = label; }
  }

  /* Payment block: Apple Pay / Google Pay first (Express Checkout Element); "or pay with card" opens the card form.
     Where no wallet is available the card form shows straight away. opts.pay(kind, event) returns Promise<bool>. */
  var PAY_HTML =
    '<h2 class="pay-section-title pay-payment-title">Payment</h2><div class="pay-wallet"><div class="pay-ece"></div><button class="pay-alt" type="button">or <u>pay with card</u></button></div>' +
    '<div class="pay-cardbox" hidden><div class="pay-pe"></div><button class="btn accent pay-go" type="button">Pay</button></div>' +
    '<p class="pay-err" role="alert"></p>' +
    '<p class="pay-note">' + I.lock + "<span>Secured by Stripe. Misère Perdue never sees your card.</span></p>";
  function payBlock(b, sh, elements, opts) {
    var wallet = b.querySelector(".pay-wallet"), alt = b.querySelector(".pay-alt"), box = b.querySelector(".pay-cardbox"), go = b.querySelector(".pay-go");
    var pe = null;
    function showCard() {
      box.hidden = false;
      alt.hidden = true;
      if (!pe) {
        pe = elements.create("payment", { layout: { type: "tabs" }, wallets: { applePay: "never", googlePay: "never" }, business: { name: "Misère Perdue" } });
        pe.mount(b.querySelector(".pay-pe"));
        pe.on("ready", function () { sh.resize(); });
      }
      sh.resize();
    }
    var ece = elements.create("expressCheckout", {
      buttonHeight: 48,
      buttonType: { applePay: "plain", googlePay: "plain" },
      buttonTheme: { applePay: isDark() ? "white" : "black", googlePay: isDark() ? "white" : "black" },
      /* overflow must be "auto" with a row limit: Stripe rejects "never" + maxRows and then never draws the buttons (Apple Pay missing, Dec 3) */
      layout: { maxColumns: 1, maxRows: 2, overflow: "auto" },
      /* "always": show Apple Pay / Google Pay even where the browser can't run them natively (home-screen web app, Chrome on iPhone);
         Stripe then hands off (QR code to pay on the iPhone, or a Google sign-in window) instead of hiding the button */
      paymentMethods: { applePay: "always", googlePay: "always" }
    });
    ece.mount(b.querySelector(".pay-ece"));
    wallet.classList.add("is-wait"); // rendered but out of the flow (no empty gap) while Stripe checks for Apple Pay / Google Pay
    var eceT = setTimeout(function () { if (wallet.classList.contains("is-wait")) { wallet.classList.remove("is-wait"); wallet.hidden = true; sh.resize(); } }, 12000);
    ece.on("ready", function (e) {
      clearTimeout(eceT);
      var m = e && e.availablePaymentMethods, any = !!m && Object.keys(m).some(function (k) { return m[k]; });
      wallet.classList.remove("is-wait");
      wallet.hidden = !any;
      if (!any) showCard();
      sh.resize();
    });
    ece.on("click", function (e) { e.resolve(opts.clickOptions ? opts.clickOptions() : {}); });
    ece.on("confirm", function (e) {
      opts.pay("express", e).then(function (ok) { if (!ok && e.paymentFailed) try { e.paymentFailed({ reason: "fail" }); } catch (x) {} });
    });
    alt.onclick = function () { haptic(8); showCard(); };
    /* Card and the other methods show straight away (per dc, Dec 3: the sheet looked empty while waiting on wallets) */
    alt.hidden = true;
    showCard();
    ece.on("loaderror", function () { clearTimeout(eceT); wallet.classList.remove("is-wait"); wallet.hidden = true; sh.resize(); });
    go.onclick = function () { if (!go.disabled) opts.pay("card"); };
    return {
      label: function (txt) { if (!go.getAttribute("aria-busy")) go.textContent = txt; go.dataset.label = txt; },
      ready: function (on) { wallet.classList.toggle("is-off", !on); go.disabled = !on; },
      busy: function (on) { setBusy(go, on, go.dataset.label || "Pay"); wallet.classList.toggle("is-off", !!on); },
      showCard: showCard
    };
  }

  /* ---- Stars and VIP: "Night glass" ---- */
  /* Cut-out renders of the real 3D models, no backdrop (per dc, Dec 3); tools: render from js/stars3d.js + js/vip3d.js */
  /* "Enough to purchase these powers": what a pack's Stars can buy, from the live powers catalogue (owned ones left out). */
  var powP = null;
  function powersCat() {
    if (powP) return powP;
    var h = tok() ? { Authorization: "Bearer " + tok() } : {};
    powP = fetch(API.replace(/stripe\/$/, "powers"), { headers: h, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (!j || !j.ok || !Array.isArray(j.catalog)) throw 0; return j; })
      .catch(function () { powP = null; return null; });
    setTimeout(function () { powP = null; }, 120e3);
    return powP;
  }
  /* every power the pack's Stars could buy; ones already owned stay in the row, marked Owned */
  function powHtml(stars, j) {
    if (!j) return "";
    var owned = {};
    (j.owned || []).forEach(function (id) { owned[typeof id === "string" ? id : id && id.id] = 1; });
    var can = j.catalog.filter(function (x) { return Number(x.price) <= stars; })
      .sort(function (a, b) { return (owned[a.id] ? 1 : 0) - (owned[b.id] ? 1 : 0) || a.price - b.price; });
    if (!can.length) return "";
    var left = j.catalog.filter(function (x) { return !owned[x.id]; }).length;
    var buy = can.filter(function (x) { return !owned[x.id]; }).length;
    var count = !left ? "" : buy === left ? "All " + left : buy + " of " + left;
    var star = '<svg viewBox="2.3 2.3 19.4 18.5" aria-hidden="true"><path fill="currentColor" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/></svg>';
    var tick = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" data-keyline="check"><path d="M5 12L9.66667 17L19 7"/></svg>';
    return '<div class="pay-pow-head"><h2 class="pay-pow-h" id="pay-pow-title">Powers you can buy' + (count ? " <span>· " + count + "</span>" : "") + '</h2></div>' +
      '<div class="pay-pow-row" tabindex="0" role="group" aria-label="Swipe to browse affordable Powers">' + can.map(function (x) {
        var ico = (window.MPPowerIcon && MPPowerIcon(x.id)) || esc(x.icon || ""), own = !!owned[x.id];
        return '<span class="pay-pow-chip' + (own ? " is-own" : "") + '" data-pw="' + esc(x.id) + '"><span class="pay-pow-ico">' + ico + "</span><b>" + esc(window.MPPowerName ? MPPowerName(x.id, x.name) : x.name) + "</b><small>" +
          (own ? tick + "Owned" : star + Number(x.price).toLocaleString("en-US")) + "</small></span>";
      }).join("") + "</div>";
  }
  function wirePowersRoll(zone) {
    var track = zone.querySelector(".pay-pow-row");
    if (!track) return function () {};
    var mq = matchMedia("(prefers-reduced-motion: reduce)"), hover = false, resumeAt = 0;
    var visible = true, timer = 0, direction = 1, focused = null, ro, io;
    function edges() {
      var at = track.scrollLeft, width = track.clientWidth, max = Math.max(0, track.scrollWidth - width);
      var middle = at + width / 2, nearest = null, distance = Infinity;
      for (var i = 0; i < track.children.length; i++) {
        var tile = track.children[i], delta = Math.abs(tile.offsetLeft + tile.offsetWidth / 2 - middle);
        if (delta < distance) { nearest = tile; distance = delta; }
      }
      track.toggleAttribute("data-before", at > 5);
      track.toggleAttribute("data-after", at < max - 5);
      if (nearest !== focused) {
        focused?.removeAttribute("data-current");
        nearest?.setAttribute("data-current","");
        focused = nearest;
      }
    }
    function update() {
      var canMove = !mq.matches && track.scrollWidth > track.clientWidth + 2;
      edges();
      clearTimeout(timer);
      if (canMove && visible && !document.hidden) timer = setTimeout(advance, 1650);
    }
    function advance() {
      if (!zone.isConnected) return stop();
      if (!hover && document.activeElement !== track && Date.now() >= resumeAt) {
        var max = track.scrollWidth - track.clientWidth, at = track.scrollLeft;
        var stops = Array.from(track.children).map(function (node) { return Math.min(max, node.offsetLeft); });
        if (at >= max - 6) direction = -1;
        else if (at <= 6) direction = 1;
        var next = direction > 0 ? stops.find(function (left) { return left > at + 6; })
          : stops.reverse().find(function (left) { return left < at - 6; });
        if (next != null) track.scrollTo({left:next, behavior:"smooth"});
      }
      update();
    }
    function stop() {
      clearTimeout(timer); if (io) io.disconnect(); if (ro) ro.disconnect();
      mq.removeEventListener?.("change",update);
      document.removeEventListener("visibilitychange",update);
    }
    track.addEventListener("scroll",edges,{passive:true});
    track.addEventListener("pointerdown",function () { resumeAt = Date.now() + 8000; },{passive:true});
    track.addEventListener("pointerenter",function (e) { hover = e.pointerType === "mouse"; });
    track.addEventListener("pointerleave",function () { hover = false; });
    if (window.IntersectionObserver) { io = new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; update(); }); io.observe(zone); }
    if (window.ResizeObserver) { ro = new ResizeObserver(update); ro.observe(track); }
    mq.addEventListener?.("change",update);
    document.addEventListener("visibilitychange",update);
    update();
    return stop;
  }
  function cutImg(name) { return "/img/products/cut/" + name + "-" + (isDark() ? "dark" : "light") + ".webp?v=1"; }
  function starsImg(pack) { return cutImg("stars-" + pack); }
  function digitalArt(vip, pack) { return vip ? "/img/vip-pass-stage-studio.webp" : starsImg(pack); }
  // The existing Shop models render in the original thumbnail footprint. Wait
  // for visible checkout content; WebGL never blocks quotes or payment controls.
  function checkoutModels(body) {
    var active={}, dead=false;
    var specs={vip:["MPVip3D","vip3d.js?v=23"],mask:["MPMask3D","mask3d.js?v=12"],stars:["MPStars3D","stars3d.js?v=24"]};
    function enqueue(entry, spec) {
      function fail() {
        if (dead || entry.closed || entry.el.hasAttribute("data-checkout-model-ready")) return;
        // A still is reserved for unavailable WebGL, not used as a temporary
        // placeholder. Commit to the fallback so it cannot swap later.
        entry.closed=true;
        clearTimeout(entry.deadline);
        entry.abort?.abort();
        entry.events?.abort();
        entry.dispose?.();
        entry.dispose=null;
        entry.el.replaceChildren(entry.poster);
        entry.el.setAttribute("data-checkout-model-failed","");
      }
      function load() {
        clearTimeout(entry.timer);
        entry.observer?.disconnect();
        if (dead || !entry.el.isConnected) return;
        entry.events=new AbortController();
        entry.el.addEventListener("mp-checkout-model-ready",function(){clearTimeout(entry.deadline);},{once:true,signal:entry.events.signal});
        entry.deadline=setTimeout(fail,8500);
        function mount() {
          if (dead || entry.closed || !entry.el.isConnected) return;
          try { if (!window[spec[0]]?.mount) return fail(); entry.dispose=window[spec[0]].mount(entry.el); }
          catch (_) { fail(); }
        }
        if (window[spec[0]]) { mount(); return; }
        var script=document.querySelector('script[data-lazy3d="'+spec[0]+'"]');
        if (!script) {
          script=document.createElement("script");script.async=true;script.src="/js/"+spec[1];
          script.dataset.lazy3d=spec[0];
          script.addEventListener("error",function(){script.remove();},{once:true});
          document.head.appendChild(script);
        }
        entry.abort=new AbortController();
        script.addEventListener("load",mount,{once:true,signal:entry.abort.signal});
        script.addEventListener("error",fail,{once:true,signal:entry.abort.signal});
      }
      function queue() { if (!entry.timer) entry.timer=setTimeout(load,0); }
      if(window.IntersectionObserver){
        entry.observer=new IntersectionObserver(function(items){
          if(items.some(function(e){return e.isIntersecting;}))queue();
          else if(entry.timer){clearTimeout(entry.timer);entry.timer=0;}
        });
        entry.observer.observe(entry.el);
      } else queue();
    }
    function refresh() {
      body.querySelectorAll("[data-checkout-model]").forEach(function(el){
        var kind=el.dataset.checkoutModel, spec=specs[kind], entry=active[kind];
        if(!spec || entry?.el===el) return;
        if(entry){
          if(entry.el.isConnected) return; // only one live model per product
          if(el.dataset.pack) {
            entry.el.dataset.pack=el.dataset.pack;
            var still=entry.el.querySelector("img"), next=el.querySelector("img");
            if(still && next) still.src=next.src;
          }
          el.replaceWith(entry.el);
        } else {
          active[kind]={el:el,poster:el.querySelector("[data-checkout-poster]")};
          enqueue(active[kind],spec);
        }
      });
    }
    function stop(){dead=true;Object.values(active).forEach(function(e){clearTimeout(e.timer);clearTimeout(e.deadline);e.observer?.disconnect();e.abort?.abort();e.events?.abort();e.dispose?.();});active={};}
    return {refresh:refresh,stop:stop};
  }
  function orderItem(name, detail, src, amount, kind, pack) {
    var model={"is-vip-preview":"vip","is-mask-preview":"mask","is-stars-preview":"stars"}[kind];
    var art=src ? stage(src,"pay-item-art " + (kind || "")) : '<span class="pay-item-art" aria-hidden="true"></span>';
    if(model) art=art.replace(/^<span /,'<span aria-hidden="true" data-checkout-model="'+model+'"' +
      (model==="stars"?' data-pack="'+Number(pack)+'"':'')+' ').replace('<img ','<img data-checkout-poster '+(model==="mask"?'data-mask-still ':''));
    return '<div class="pay-item">' + art +
      '<div class="pay-item-copy"><b class="pay-kick">' + esc(name) + '</b><p class="pay-sub">' + esc(detail) + '</p></div>' +
      (amount ? '<span class="pay-item-price">' + amount + '</span>' : '') + '</div>';
  }
  function orderOpen(count) {
    return '<section class="pay-order" aria-labelledby="pay-order-title"><div class="pay-order-head"><h2 id="pay-order-title" class="pay-section-title">Order summary</h2>' +
      (count ? '<span>' + count + (count === 1 ? ' item' : ' items') + '</span>' : '') + '</div>';
  }
  function totalRow(total, label) { return '<div class="pay-row is-total"><span>' + (label || 'Total') + '</span>' + bigNum(total) + '</div>'; }
  function digital(product, pack, onDone, trigger) {
    if(current)return;
    if (!tok()) { window.MPNav && MPNav.show && MPNav.show("journal"); return; }
    var vip = product === "vip";
    var sh = openCheckoutPage(vip ? "VIP" : "Stars",trigger);
    var b = sh.body;
    var labelFor = function (p) { return vip ? "VIP" : Number(p).toLocaleString("en-US") + " Stars"; };
    var detail = vip ? "Membership" : "Digital delivery to your account";
    b.innerHTML = orderOpen(1) + '<div class="pay-hero">' + orderItem(labelFor(pack), detail, digitalArt(vip, pack), '', vip ? 'is-vip-preview' : 'is-stars-preview', pack) +
      '</div><div class="pay-row is-total"><span>Total</span><span class="pay-big is-wait"><span class="btn-spin"></span></span></div></section>';
    sh.refreshModels();
    var stripe = null, sp = null, gen = 0, seen = {}, holdT = 0, powJ = null, emailDraft = savedMail(), quotePending = true;
    /* Tax follows the buyer's billing country + postal code (IP location is unreliable, e.g. iCloud Private Relay).
       Remembered on this device; paying waits until it is filled in. */
    var loc = savedLoc(), code = "", codeErr = "", codeBad = "";
    var stopRoll = function () {};
    sh.onClose = function () { stopRoll(); clearTimeout(holdT); };
    function paintPowers(p) {
      var zone = b.querySelector(".pay-powers-lead");
      if (!zone) return;
      stopRoll();
      var html = powHtml(p,powJ);
      zone.innerHTML = html;
      zone.hidden = !html;
      if (html) stopRoll = wirePowersRoll(zone);
    }
    if (!vip) powersCat();
    /* Stripe's script (after the config) and the server's quote load side by side */
    sp = config().then(function (cfg) {
      if (!cfg || !cfg.enabled) { var off = new Error("off"); off.off = true; throw off; }
      return loadStripe(cfg.publishableKey);
    }).then(function (s) { stripe = s; return s; });
    start(pack).catch(function (e) {
      if (b.isConnected) failView(sh, e && e.off ? "Payments are paused right now. Please try again later." : "Couldn't load the payment form. Check your connection and try again.");
    });

    function start(p) {
      quotePending = true;
      var go = b.querySelector(".pay-go"), wallet = b.querySelector(".pay-wallet");
      if (go) go.disabled = true;
      if (wallet) { wallet.inert = true; wallet.classList.add("is-off"); }
      var my = ++gen, body = vip ? { product: "vip" } : { product: "stars", pack: p };
      if (locOk(loc)) body.loc = loc;
      if (code) body.code = code;
      /* a pack/location/code already quoted in this sheet comes back instantly (the server reuses the same payment) */
      var key = JSON.stringify(body), q = seen[key] || call("intent", body, true).then(function (r) { if (r.status !== 200) delete seen[key]; return r; });
      seen[key] = q;
      return Promise.all([q, sp]).then(function (all) {
        var r = all[0];
        if (my !== gen || !b.isConnected) return;
        if (r.status === 400 && r.j && r.j.promo === "invalid") { codeErr = "That code isn't valid"; codeBad = code; code = ""; return start(p); }
        if (r.status !== 200 || !r.j.clientSecret) { stopRoll(); return failView(sh, r.status === 401 ? "Sign in, then try again." : r.j.error); }
        render(r.j, p);
      });
    }
    function render(d, p) {
      quotePending = false;
      stopRoll();
      var name = labelFor(p), have = locOk(loc);
      /* Keep the scroll height while Stripe remounts on a quote change. */
      if (b.querySelector(".pay-wallet")) { clearTimeout(holdT); b.style.minHeight = b.offsetHeight + "px"; holdT = setTimeout(function () { b.style.minHeight = ""; }, 1200); }
      b.innerHTML = (vip ? "" : '<section class="pay-powers-lead" aria-labelledby="pay-pow-title" hidden></section>') + orderOpen(1) +
        '<div class="pay-hero">' + orderItem(name, detail, digitalArt(vip, p), '', vip ? 'is-vip-preview' : 'is-stars-preview', p) + '</div>' +
        (vip ? "" : '<div class="pay-packs" role="radiogroup" aria-label="Pack">' + PACKS.map(function (n) {
          return '<button type="button" role="radio" aria-checked="' + (n === p) + '" class="' + (n === p ? "is-on" : "") + '" data-pack="' + n + '">' + n.toLocaleString("en-US") + "</button>";
        }).join("") + "</div>") +
        '<div class="pay-totals">' + row("Subtotal", money(d.subtotal)) +
        (d.discount ? row("Discount", "−" + money(d.discount), "is-discount") : "") +
        row("Tax", have ? money(d.tax) : '<span class="pay-dim">After billing details</span>') + '</div>' +
        codeHtml(d.code || "", codeErr, codeBad) +
        totalRow(d.total, have ? "Total" : "Estimated total") + '</section>' +
        (vip ? vipPerksHtml() : "") +
        '<section class="pay-billing" aria-labelledby="pay-billing-title"><h2 id="pay-billing-title" class="pay-section-title">Billing details</h2>' + locHtml(loc, emailDraft) + '</section>' +
        PAY_HTML;
      sh.refreshModels();
      if (!vip) {
        if (powJ) paintPowers(p);
        else {
          var zone = b.querySelector(".pay-powers-lead");
          powersCat().then(function (j) {
            powJ = j;
            if (zone && zone.isConnected) {
              var selected = b.querySelector(".pay-packs [data-pack].is-on");
              paintPowers(selected ? +selected.dataset.pack : p);
            }
          });
        }
      }
      codeErr = ""; codeBad = "";
      wireCode(b, function (c) { code = c; var big = b.querySelector(".pay-big"); if (big) big.outerHTML = '<span class="pay-big is-wait"><span class="btn-spin"></span></span>'; start(p); });
      wireLoc(b, loc, function (next) { loc = next; saveLoc(next); var big = b.querySelector(".pay-big"); if (big) big.outerHTML = '<span class="pay-big is-wait"><span class="btn-spin"></span></span>'; start(p); });
      b.querySelectorAll(".pay-packs [data-pack]").forEach(function (el) {
        el.onclick = function () {
          var n = +el.dataset.pack;
          if (n === p) return;
          haptic(8);
          b.querySelectorAll(".pay-packs [data-pack]").forEach(function (x) { x.classList.toggle("is-on", x === el); x.setAttribute("aria-checked", x === el); });
          if (powJ) paintPowers(n);
          b.querySelector(".pay-big").outerHTML = '<span class="pay-big is-wait"><span class="btn-spin"></span></span>';
          start(n);
        };
      });
      var elements = stripe.elements({ clientSecret: d.clientSecret, appearance: appearance() });
      var label = vip ? "Subscribe · " + money(d.total) : "Pay " + money(d.total);
      var err = b.querySelector(".pay-err");
      var mailIn = b.querySelector(".pay-mail");
      if (mailIn) {
        mailIn.addEventListener("input", function () { emailDraft = mailIn.value; });
        mailIn.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); mailIn.blur(); } });
      }
      var block = payBlock(b, sh, elements, {
        clickOptions: function () { return okMail(mailIn && mailIn.value.trim()) ? {} : { emailRequired: true }; },
        pay: function (kind, ev) {
          if (quotePending) return Promise.resolve(false);
          err.textContent = "";
          var mail = (mailIn && mailIn.value.trim()) || (ev && ev.billingDetails && ev.billingDetails.email) || "";
          if (!okMail(mail)) {
            err.textContent = "Add your email for the receipt.";
            if (mailIn) { mailIn.classList.add("is-bad"); mailIn.focus({ preventScroll: true }); }
            sh.resize();
            return Promise.resolve(false);
          }
          if (mailIn) mailIn.classList.remove("is-bad");
          saveMail(mail);
          haptic(12);
          block.busy(true);
          /* the receipt address is saved first; a hiccup there never blocks the payment */
          return call("receipt", { email: mail }, true).then(function () {
            return stripe.confirmPayment({ elements: elements, confirmParams: { return_url: returnUrl(vip ? "vip" : "stars") }, redirect: "if_required" });
          }).then(function (out) {
            if (out.error) { err.textContent = payError(out.error); block.busy(false); sh.resize(); return false; }
            var st = out.paymentIntent && out.paymentIntent.status;
            if (st === "succeeded" || st === "processing") {
              doneView(sh, { cut: true, img: digitalArt(vip, p), text: (vip ? "Your VIP badge and perks turn on in a moment." : name + " land on your account in a moment.") + " Your receipt is on its way to " + mail + ".", ref: orderRef(out.paymentIntent), total: d.total });
              onDone && onDone(st);
              return true;
            }
            err.textContent = "Payment didn't go through. Please try again.";
            block.busy(false);
            return false;
          });
        }
      });
      block.label(have ? label : "Add your postal code");
      block.ready(have);
      sh.resize();
    }
  }
  function codeHtml(applied, msg, bad) {
    if (applied) return '<div class="pay-promo is-applied"><p><b>' + esc(applied) + '</b> applied</p><button type="button" class="pay-promo-action" data-promo-remove>Remove</button></div>';
    return '<div class="pay-promo"><button type="button" class="pay-promo-action pay-promo-toggle" aria-controls="pay-promo-fields" aria-expanded="' + !!msg + '"><span class="mp-cd-box">' + (msg ? 'Cancel' : 'Add promo code') + '</span></button>' +
      '<div id="pay-promo-fields" class="pay-promo-fields"' + (msg ? '' : ' hidden') + '><input class="pay-f" type="text" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="40" aria-label="Promo code" placeholder="Promo code" value="' + esc(bad || '') + '"' +
      (msg ? ' aria-invalid="true" aria-describedby="pay-promo-error"' : '') + '><button class="pay-promo-action" type="button" data-promo-apply>Apply</button>' +
      '<p class="pay-promo-error" id="pay-promo-error" role="alert">' + esc(msg || '') + '</p></div></div>';
  }
  function wireCode(b, onSet) {
    var remove = b.querySelector("[data-promo-remove]");
    if (remove) { remove.onclick = function () { remove.disabled = true; onSet(""); }; return; }
    var button = b.querySelector(".pay-promo-toggle"), fields = b.querySelector(".pay-promo-fields");
    if (!button || !fields) return;
    var input = fields.querySelector("input"), apply = fields.querySelector("button"), error = fields.querySelector(".pay-promo-error");
    var label = button.querySelector(".mp-cd-box");
    function clearCodeError() { input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby"); error.textContent = ""; }
    button.onclick = function () {
      var opening = fields.hidden;
      if (!opening) {
        if (document.activeElement === input) input.blur();
        input.value = "";
        clearCodeError();
      }
      fields.hidden = !opening;
      button.setAttribute("aria-expanded", String(opening));
      label.textContent = opening ? "Cancel" : "Add promo code";
    };
    input.oninput = clearCodeError;
    function commit() {
      if (apply.disabled) return;
      var code = input.value.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
        error.textContent = "Enter a valid promo code."; input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", error.id); return;
      }
      apply.disabled = true; input.readOnly = true; apply.textContent = "Applying…"; input.blur(); onSet(code);
    }
    apply.onclick = commit;
    input.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); commit(); } };
  }

  function savedLoc() { try { var v = JSON.parse(localStorage.getItem("mp_taxloc") || "null"); return v && typeof v === "object" ? { country: String(v.country || ""), postal: String(v.postal || "") } : { country: "", postal: "" }; } catch (e) { return { country: "", postal: "" }; } }
  function saveLoc(v) { try { localStorage.setItem("mp_taxloc", JSON.stringify(v)); } catch (e) {} }
  function locOk(v) {
    if (!v || !/^[A-Z]{2}$/.test(v.country || "")) return false;
    var pc = String(v.postal || "").toUpperCase().trim();
    if (v.country === "CA") return /^[ABCEGHJ-NPRSTVXY]\d[A-Z] ?\d[A-Z]\d$/.test(pc);
    if (v.country === "US") return /^\d{5}(-\d{4})?$/.test(pc);
    return pc.replace(/[^A-Z0-9]/g, "").length >= 3;
  }
  function locHtml(v, email) {
    var cc = v.country || "CA";
    return '<div class="pay-locbox"><div class="pay-loc"><label class="pay-loc-c"><span class="pay-loc-flag" aria-hidden="true"></span><select aria-label="Billing country">' +
      COUNTRIES.map(function (c) { return '<option value="' + c + '"' + (c === cc ? " selected" : "") + ">" + esc(countryName(c)) + "</option>"; }).join("") +
      '</select></label><input class="pay-loc-p" type="text" inputmode="text" autocomplete="postal-code" autocapitalize="characters" spellcheck="false" maxlength="10" placeholder="Postal code" aria-label="Billing postal code" value="' + esc(v.postal || "") + '"></div>' +
      '<input class="pay-loc-p pay-mail" type="email" inputmode="email" autocomplete="email" spellcheck="false" maxlength="200" placeholder="Email for your receipt" aria-label="Email for your receipt" value="' + esc(email) + '">' +
      '<p class="pay-loc-note">Tax is based on your billing postal code. Your receipt goes to this email.</p></div>';
  }
  function wireLoc(b, v, onSet) {
    var sel = b.querySelector(".pay-loc select"), inp = b.querySelector(".pay-loc-p"), fl = b.querySelector(".pay-loc-flag"), t = 0, fired = false;
    if (!sel || !inp) return;
    setFlag(fl, sel.value, 28, 22);
    if (!v.country) geo().then(function (cc) { if (cc && COUNTRIES.indexOf(cc) >= 0 && !sel.dataset.touched) { sel.value = cc; setFlag(fl, cc, 28, 22); } });
    function check(now) {
      if (fired || !inp.isConnected) return;
      clearTimeout(t);
      var next = { country: sel.value, postal: inp.value.toUpperCase().trim() };
      inp.classList.toggle("is-bad", !!next.postal && next.postal.length >= 5 && !locOk(next));
      if (!locOk(next) || (next.country === v.country && next.postal.replace(/\s/g, "") === String(v.postal || "").replace(/\s/g, ""))) return;
      t = setTimeout(function () { if (fired) return; fired = true; onSet(next); }, now ? 0 : 450);
    }
    sel.onchange = function () { sel.dataset.touched = "1"; setFlag(fl, sel.value, 28, 22); check(true); };
    inp.oninput = function () { check(false); };
    inp.onblur = function () { check(true); };
  }

  function vipPerksHtml() {
    return '<section class="pay-vip-perks" aria-labelledby="pay-vip-perks-title"><h2 id="pay-vip-perks-title" class="pay-section-title">Perks</h2><div class="pay-vip-perks-card"><ul><li><img class="pay-perk-icon" src="/img/checkout/cart.svg" width="28" height="28" alt=""><span><b>Early access to releases</b><small>Shop select releases before everybody else</small></span></li><li><img class="pay-perk-icon" src="/img/checkout/diamond.svg" width="28" height="28" alt=""><span><b>VIP badge in Globe and Chat</b><small>Show your membership next to your name</small></span></li><li><img class="pay-perk-icon" src="/img/checkout/member-pass.svg" width="28" height="28" alt=""><span><b>Personalized VIP pass</b><small>See your handle and member number on your digital pass</small></span></li><li><img class="pay-perk-icon" src="/img/checkout/upload.svg" width="28" height="28" alt=""><span><b>Larger video uploads</b><small>Post Globe videos up to 20 MB</small></span></li></ul><div class="pay-vip-renewal"><strong>Renewal</strong><p>Renews automatically every 30 days. Cancel anytime from your profile and keep VIP through the end of your paid period.</p></div></div></section>';
  }

  /* ---- clothing: "Showcase" for one item, "Big number" for several ---- */
  var COUNTRIES = ["CA", "US", "AU", "AT", "BE", "BR", "CH", "DE", "DK", "ES", "FI", "FR", "GB", "HK", "IE", "IT", "JP", "KR", "MX", "NL", "NO", "NZ", "PT", "SE", "SG"];
  var PROVINCES = { AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador", NS: "Nova Scotia", NT: "Northwest Territories", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec", SK: "Saskatchewan", YT: "Yukon" };
  function countryName(cc) { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc) || cc; } catch (e) { return cc; } }
  /* the receipt address for Stars / VIP (the clothing checkout's saved email counts too) */
  function okMail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e || ""); }
  function savedMail() { try { return localStorage.getItem("mp_receipt") || savedShip().email || ""; } catch (e) { return ""; } }
  function saveMail(v) { try { localStorage.setItem("mp_receipt", v); } catch (e) {} }
  function savedShip() { try { return JSON.parse(localStorage.getItem("mp_ship") || "null") || {}; } catch (e) { return {}; } }
  function saveShip(v) { try { localStorage.setItem("mp_ship", JSON.stringify(v)); } catch (e) {} }
  function shipsLabel(p) {
    var d = p && p.shipsAt ? new Date(p.shipsAt + "T12:00:00") : null;
    return d && !isNaN(d) ? "ships " + d.toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "ships at launch";
  }

  function clothing(onDone,trigger) {
    if(current)return;
    var lines = (window.MP && MP.readCart ? MP.readCart() : []).map(function (l) { return { id: l.id, size: l.size, qty: parseInt(l.qty, 10) || 0 }; }).filter(function (l) { return l.qty > 0; });
    if (!lines.length) return;
    var sh = openCheckoutPage("Checkout",trigger);
    var b = sh.body;
    loading(b);
    var st = { q0: null, quote: null, rate: null, total: 0, tax: null, ship: null, rates: [], seq: 0, stripe: null, elements: null, block: null, busy: false, open: null };
    Promise.all([config(), call("quote", { lines: lines })]).then(function (res) {
      var cfg = res[0], r = res[1];
      if (!b.isConnected) return;
      if (!cfg || !cfg.enabled) return failView(sh, "Payments are paused right now. Please try again later.");
      if (r.status !== 200) return failView(sh, r.j.error);
      return loadStripe(cfg.publishableKey).then(function (stripe) {
        if (!b.isConnected) return;
        st.stripe = stripe;
        st.q0 = r.j;
        render();
      });
    }).catch(function () { if (b.isConnected) failView(sh, "Couldn't load the payment form. Check your connection and try again."); });

    function prod(it) { return window.MP && MP.PRODUCTS ? MP.PRODUCTS[it.id] : null; }
    function itemsHtml() {
      var items = st.q0.items;
      return orderOpen(items.reduce(function (n,it) { return n + it.qty; }, 0)) + '<div class="pay-hero">' +
        items.map(function (it) {
          var p = prod(it), mask = p && p.handle === "misery-v_v-sleeping-mask";
          return orderItem(it.title, [it.size || "One size", it.qty > 1 ? "Qty " + it.qty : ""].filter(Boolean).join(" · "),
            mask ? "/img/mask-stage-studio.webp" : (p && p.image), money(it.unit * it.qty), mask ? "is-mask-preview" : "");
        }).join("") + '</div><div class="pay-totals"></div></section>';
    }

    function render() {
      var saved = savedShip(), country = saved.country || "CA";
      var opts = COUNTRIES.map(function (cc) { return '<option value="' + cc + '"' + (cc === country ? " selected" : "") + ">" + esc(countryName(cc)) + "</option>"; }).join("");
      b.innerHTML =
        itemsHtml() +
        '<h2 class="pay-section-title pay-delivery-title">Delivery &amp; contact</h2><div class="pay-details"><div class="pay-dgroup">' +
          '<button type="button" class="pay-drow" data-k="addr" aria-controls="pay-address-editor"><img class="pay-drow-icon" src="/img/checkout/pin.svg" width="24" height="24" alt=""><span class="pay-drow-t"><b></b><small></small></span><em></em></button>' +
          '<div class="pay-ed" id="pay-address-editor" data-ed="addr" hidden>' +
            '<select class="pay-f" name="country" autocomplete="country" aria-label="Country">' + opts + "</select>" +
            '<input class="pay-f" name="name" autocomplete="name" placeholder="Full name" value="' + esc(saved.name || "") + '">' +
            '<input class="pay-f" name="line1" autocomplete="address-line1" placeholder="Address" value="' + esc(saved.line1 || "") + '">' +
            '<input class="pay-f" name="line2" autocomplete="address-line2" placeholder="Apartment, suite (optional)" value="' + esc(saved.line2 || "") + '">' +
            '<div class="pay-2"><input class="pay-f" name="city" autocomplete="address-level2" placeholder="City" value="' + esc(saved.city || "") + '"><span class="pay-state"></span></div>' +
            '<input class="pay-f" name="postal_code" autocomplete="postal-code" autocapitalize="characters" placeholder="Postal code" value="' + esc(saved.postal_code || "") + '">' +
            '<button type="button" class="pay-ed-done"><span class="mp-cd-box"><span class="pay-done-label">Done</span></span></button>' +
          '</div></div><div class="pay-dgroup" data-delivery="shipping" hidden>' +
          '<button type="button" class="pay-drow" data-k="ship" aria-controls="pay-shipping-editor"><img class="pay-drow-icon" src="/img/checkout/scooter.svg" width="24" height="24" alt=""><span class="pay-drow-t"><b></b><small></small></span><em></em></button>' +
          '<div class="pay-ed" id="pay-shipping-editor" data-ed="ship" hidden><div class="pay-rates" role="radiogroup" aria-label="Shipping"></div></div>' +
          '</div><div class="pay-dgroup">' +
          '<button type="button" class="pay-drow" data-k="email" aria-controls="pay-email-editor"><img class="pay-drow-icon" src="/img/checkout/mail.svg" width="24" height="24" alt=""><span class="pay-drow-t"><b></b><small></small></span><em></em></button>' +
          '<div class="pay-ed" id="pay-email-editor" data-ed="email" hidden><input class="pay-f" name="email" type="email" inputmode="email" autocomplete="email" placeholder="Email for your receipt" value="' + esc(saved.email || "") + '"><button type="button" class="pay-ed-done"><span class="mp-cd-box"><span class="pay-done-label">Done</span></span></button></div>' +
        "</div></div>" +
        PAY_HTML;
      sh.refreshModels();
      stateField(country, saved.state || "");
      st.elements = st.stripe.elements({ mode: "payment", amount: Math.max(50, st.q0.subtotal), currency: "cad", appearance: appearance() });
      st.block = payBlock(b, sh, st.elements, {
        clickOptions: function () { return field("email") ? {} : { emailRequired: true }; },
        pay: pay
      });
      st.block.ready(false);
      st.block.label("Add your address");
      b.querySelectorAll(".pay-drow").forEach(function (el) { el.onclick = function () { haptic(6); toggle(el.dataset.k); }; });
      b.querySelectorAll(".pay-ed-done").forEach(function (el) { el.onclick = function () { toggle(null); requote(); }; });
      var ed = b.querySelector('[data-ed="addr"]'), t = 0;
      ed.addEventListener("input", function (e) {
        if (e.target.name === "country") stateField(e.target.value, "");
        paint();
        clearTimeout(t); t = setTimeout(requote, 500);
      });
      ed.addEventListener("change", function () { clearTimeout(t); t = setTimeout(requote, 60); });
      b.querySelector('[name="email"]').addEventListener("input", paint);
      b.querySelector('[name="email"]').addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); toggle(null); } });
      paint();
      if (complete()) requote(); else toggle("addr");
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
    function address() { return { name: field("name"), line1: field("line1"), line2: field("line2"), city: field("city"), state: field("state"), postal_code: field("postal_code"), country: field("country") }; }
    function complete() {
      var a = address();
      return !!(a.name && a.line1 && a.city && a.country && (a.postal_code || !/^(CA|US|GB|AU)$/.test(a.country)) && (a.state || !/^(CA|US|AU)$/.test(a.country)));
    }
    function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }
    function toggle(k) {
      st.open = st.open === k ? null : k;
      b.querySelectorAll(".pay-ed").forEach(function (ed) { ed.hidden = ed.dataset.ed !== st.open; });
      b.querySelectorAll(".pay-drow").forEach(function (r) { r.setAttribute("aria-expanded", r.dataset.k === st.open); });
      if (st.open === "email") { var el = b.querySelector('[name="email"]'); el && el.focus({ preventScroll: true }); }
      sh.resize();
    }
    function setRow(k, title, sub, act) {
      var r = b.querySelector('.pay-drow[data-k="' + k + '"]');
      r.querySelector("b").textContent = title;
      r.querySelector("small").textContent = sub || "";
      r.querySelector("small").hidden = !sub;
      r.querySelector("em").textContent = act || "";
    }
    /* repaint the hero, the details rows and the totals from the latest numbers */
    function paint() {
      if (!b.isConnected) return;
      var q0 = st.q0, priced = st.quote != null, total = priced ? st.total : q0.subtotal;
      var a = address(), email = field("email");
      if (complete()) setRow("addr", a.line1 + (a.line2 ? ", " + a.line2 : ""), [a.name, a.city, a.state, a.postal_code].filter(Boolean).join(" · "), "Edit");
      else setRow("addr", "Add your address", "Where should it go?", "Add");
      var rate = st.rates.filter(function (x) { return x.id === st.rate; })[0];
      b.querySelector('.pay-drow[data-k="ship"]').hidden = !rate;
      b.querySelector('[data-delivery="shipping"]').hidden = !rate;
      if (rate) setRow("ship", rate.name, rate.eta || "", rate.amount ? money(rate.amount) : "Free");
      setRow("email", validEmail(email) ? email : "Add your email", validEmail(email) ? "Your receipt goes here" : "For your receipt and shipping updates", validEmail(email) ? "Edit" : "Add");
      var tot = b.querySelector(".pay-totals");
      tot.innerHTML = row("Subtotal", money(q0.subtotal)) +
        row("Shipping", priced ? (st.ship ? money(st.ship) : "Free") : '<span class="pay-dim">After address</span>') +
        row("Tax", priced ? money(st.tax) : '<span class="pay-dim">After address</span>') +
        totalRow(total, priced ? "Total" : "Estimated total");
    }
    function rates() {
      var box = b.querySelector(".pay-rates");
      box.innerHTML = st.rates.map(function (r) {
        return '<button type="button" class="pay-rate' + (r.id === st.rate ? " is-on" : "") + '" role="radio" aria-checked="' + (r.id === st.rate) + '" data-rate="' + esc(r.id) + '"><span class="pay-rate-check" aria-hidden="true"></span><span class="pay-rate-t"><b>' + esc(r.name) + "</b>" + (r.eta ? "<small>" + esc(r.eta) + "</small>" : "") + '</span><span class="pay-rate-cost">' + (r.amount ? money(r.amount) : "Free") + "</span></button>";
      }).join("");
      box.querySelectorAll("[data-rate]").forEach(function (el) {
        el.onclick = function () { if (st.rate === el.dataset.rate) return toggle(null); haptic(8); st.rate = el.dataset.rate; toggle(null); requote(); };
      });
    }
    function requote() {
      if (!b.isConnected || st.busy) return;
      var err = b.querySelector(".pay-err");
      if (!complete()) { st.quote = null; st.block.ready(false); st.block.label("Add your address"); paint(); return; }
      var my = ++st.seq;
      st.quote = null;
      st.block.ready(false);
      st.block.label("Updating…");
      call("quote", { lines: lines, address: address(), rate: st.rate }).then(function (r) {
        if (my !== st.seq || !b.isConnected) return;
        if (r.status !== 200) {
          err.textContent = r.j.error || "Couldn't price your order. Please try again.";
          st.rates = []; st.rate = null; paint();
          st.block.label("Check your address");
          if (st.open !== "addr") toggle("addr");
          sh.resize();
          return;
        }
        err.textContent = "";
        var q = r.j;
        st.quote = q.quote; st.rate = q.rate; st.total = q.total; st.tax = q.tax; st.ship = q.shipping; st.rates = q.rates;
        st.rateName = (q.rates.filter(function (x) { return x.id === q.rate; })[0] || {}).name;
        rates();
        paint();
        st.elements.update({ amount: q.total });
        st.block.ready(true);
        st.block.label("Pay " + money(q.total));
        if (st.open === "addr") toggle(null);
        sh.resize();
      });
    }
    function pay(kind, ev) {
      var err = b.querySelector(".pay-err");
      if (!st.quote || st.busy) return Promise.resolve(false);
      var email = field("email") || (ev && ev.billingDetails && ev.billingDetails.email) || "";
      if (!validEmail(email)) {
        err.textContent = "Add your email for the receipt.";
        if (st.open !== "email") toggle("email");
        return Promise.resolve(false);
      }
      haptic(12);
      err.textContent = "";
      st.busy = true;
      st.block.busy(true);
      var a = address();
      saveShip({ email: email, name: a.name, line1: a.line1, line2: a.line2, city: a.city, state: a.state, postal_code: a.postal_code, country: a.country });
      function stop(msg) { st.busy = false; err.textContent = msg; st.block.busy(false); sh.resize(); return false; }
      return st.elements.submit().then(function (s) {
        if (s.error) return stop(payError(s.error));
        return call("intent", { quote: st.quote, email: email }, true).then(function (r) {
          if (r.status !== 200 || !r.j.clientSecret) {
            if (r.status === 409) { stop(r.j.error || "Review your order again."); requote(); return false; }
            return stop(r.j.error || "Couldn't start payment. Please try again.");
          }
          return st.stripe.confirmPayment({ elements: st.elements, clientSecret: r.j.clientSecret, confirmParams: { return_url: returnUrl("order") }, redirect: "if_required" }).then(function (out) {
            if (out.error) return stop(payError(out.error));
            var s2 = out.paymentIntent && out.paymentIntent.status;
            if (s2 !== "succeeded" && s2 !== "processing") return stop("Payment didn't go through. Please try again.");
            st.busy = false;
            try { MP.writeCart([]); } catch (e) {}
            var first = st.q0.items[0], p = prod(first), n = st.q0.items.reduce(function (t, x) { return t + x.qty; }, 0);
            var what = n === 1 ? first.title : n + " pieces";
            doneView(sh, { img: p && p.image, text: what + " " + (n === 1 ? "is" : "are") + " yours and " + shipsLabel(p) + ". Your receipt is on its way to " + email + ".", ref: orderRef(out.paymentIntent), total: st.total });
            onDone && onDone(s2);
            return true;
          });
        });
      }).catch(function () { return stop("Payment didn't go through. Please try again."); });
    }
  }

  /* Get checkout ready before the tap: Stripe's script, the config and a warm connection to Stripe (per dc, Dec 3: faster). */
  var warmed = false;
  function warm() {
    if (warmed) return;
    warmed = true;
    ["https://js.stripe.com", "https://api.stripe.com", API.replace(/^(https:\/\/[^/]+).*$/, "$1")].forEach(function (h) {
      if (document.querySelector('link[rel="preconnect"][href="' + h + '"]')) return;
      var l = document.createElement("link"); l.rel = "preconnect"; l.href = h; l.crossOrigin = "anonymous"; document.head.appendChild(l);
    });
    config().then(function (cfg) { if (cfg && cfg.enabled) loadStripe(cfg.publishableKey).catch(function () {}); });
  }
  window.MPPay = {
    warm: warm,
    config: config,
    stars: function (pack, onDone,trigger) { digital("stars", PACKS.indexOf(+pack) >= 0 ? +pack : 1100, onDone,trigger); },
    vip: function (onDone,trigger) { digital("vip", null, onDone,trigger); },
    clothing: clothing
  };
})();
