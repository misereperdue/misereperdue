// App boot (was inline in index.html; moved out so the CSP can drop 'unsafe-inline').
// Module version pins live in index.html <script type="application/json" id="mp-pins">,
// so bumping a module only touches index.html (+ sw.js), not this file.
var MP_PINS = (function () { try { return JSON.parse(document.getElementById("mp-pins").textContent); } catch (e) { return {}; } })();
function MP_PIN(f) { return MP_PINS[f] || f; }

    // Lazy-load non-critical modules (shop, forum, dashboard, icons) after the
    // chat is up. Parallel via Promise.allSettled, except two ordering
    // dependencies: shop.js needs MP (cart.js) + MPCatalog (catalog.js) at
    // render time, and forum-mount-patch rewrites forum3's icons, so it
    // loads after forum3.js. Each module renders its view on arrival if
    // the user is already looking at it.
    (function () {
      var PATCH = MP_PIN("js/forum-mount-patch.js");
      function afterLoad(src) {
        try {
          if (src.indexOf("cart.js") >= 0 && window.MPNav) {
            if (MPNav.refreshPostBtn) MPNav.refreshPostBtn();
          }
          if (src.indexOf("forum3.js") >= 0 && window.MPForum) {
            // Plain Globe view (not a deep-linked thread — routeFromHash polls for those)
            var h = location.hash || "#";
            if (h === "#globe" || h === "#global" || h === "#forum") {
              if (MPForum.goHome) MPForum.goHome(); else MPForum.render();
            }
          }
          if (src.indexOf("shop.js") >= 0 && window.MPShop) {
            if (window.current && current.type === "shop" && MPShop.renderShop) MPShop.renderShop();
            if (window.current && current.type === "cart" && MPShop.renderCartPanel) MPShop.renderCartPanel();
          }
        } catch (e) {}
      }
      function loadOne(src, retries) {
        return new Promise(function (resolve) {
          var s = document.createElement("script");
          s.src = src;
          s.async = true;
          s.onload = function () { afterLoad(src); resolve(); };
          s.onerror = function () {
            if (retries < 1) setTimeout(function () { loadOne(src, retries + 1).then(resolve); }, 3000);
            else resolve(); // skip a failed module; chat still works
          };
          document.head.appendChild(s);
        });
      }
      /* Snappy boot (per dc): shop + forum first (visible tabs), defer dashboard/icons to idle */
      var jobs = [];
      // Shop chain: shop.js renders with MP + MPCatalog.
      jobs.push(Promise.all([
        loadOne(MP_PIN("js/catalog.js"), 0),
        loadOne(MP_PIN("js/cart.js"), 0)
      ]).then(function () { return loadOne(MP_PIN("js/shop.js"), 0); }));
      // vip3d.js / mask3d.js are loaded on demand by shop.js (lazy3d).
      // Forum chain: patch after forum3.js.
      jobs.push(loadOne(MP_PIN("js/forum3.js"), 0).then(function () { return loadOne(PATCH, 0); }));
      function loadSecondary() {
        return Promise.all([
          loadOne(MP_PIN("js/dashboard-v2.js"), 0),
          loadOne(MP_PIN("js/social-logos.js"), 0),
          loadOne(MP_PIN("js/ph-icons.js"), 0)
        ]);
      }
      var boot = (window.Promise && Promise.allSettled) ? Promise.allSettled(jobs) : Promise.all(jobs);
      boot.then(function () {
        var ric = window.requestIdleCallback || function (cb) { setTimeout(cb, 200); };
        ric(function () { loadSecondary(); }, { timeout: 1500 });
      });
    })();
  

    var nav = document.getElementById("nav");
    var current = { type: "shop", id: "" };
    // Apply crop-hero on initial load too (show() doesn't run on fresh load)
    function applyCropHero() {
      var isAuth = typeof isAuthView === "function" && isAuthView();
      var isShop = current.type === "shop";
      document.body.classList.toggle("crop-hero", isShop || (current.type === "journal" && isAuth));
      document.body.classList.toggle("crop-hero-auth", current.type === "journal" && isAuth);
      document.body.classList.toggle("crop-hero-shop", isShop);
    }

    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
        return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c];
      });
    }
    function refreshSeg() {
      requestAnimationFrame(function () {
        var t = current.type === "product" ? "shop" : current.type;
        var btn = nav.querySelector('button[data-view="' + t + '"]') ||
                  nav.querySelector('button[data-view="journal"]');
        var seg = nav.querySelector(".seg");
        if (!btn || !seg || !btn.offsetWidth) return;
        // centre the orb on the tab with sub-pixel rects (offsetLeft rounds, and Safari
        // lays the centred bar out on half pixels); seg is absolutely placed at its CSS left
        var b = btn.getBoundingClientRect(), n = nav.getBoundingClientRect();
        var x = (b.left - n.left - nav.clientLeft) + (b.width - seg.offsetWidth) / 2 - seg.offsetLeft;
        seg.style.transform = "translateX(" + (Math.round(x * 4) / 4) + "px)";
      });
    }
    // re-seat after anything that can move the tabs: resize/rotate, web fonts, bar size changes
    window.addEventListener("resize", refreshSeg);
    window.addEventListener("orientationchange", refreshSeg);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshSeg);
    if (window.ResizeObserver) new ResizeObserver(function () { refreshSeg(); }).observe(nav);
    function refreshPostBtn() {
      var btn = document.getElementById("post-btn");
      var badge = document.getElementById("post-badge");
      var cartBtn = document.getElementById("cart-btn");
      var split = nav.querySelector(".split");
      if (!btn || !window.MP) return;
      var onProduct = current.type === "product";
      var n = MP.cartCount();
      // fluid bar (per dc): the bar is as wide as its tabs; when the cart tab appears or leaves, the
      // width animates between the old and new size and the cart + divider scale in
      var w0 = nav.getBoundingClientRect().width, hadCart = cartBtn && !cartBtn.classList.contains("hidden") || btn.style.display === "grid";
      // the bag always lives in the sectioned area; on product pages the sectioned slot becomes the bag
      var bagMode = onProduct && n > 0;
      var showSplit = bagMode || n > 0;
      btn.classList.toggle("bag-mode", bagMode);
      btn.style.display = bagMode ? "grid" : "none";
      if (split) split.style.display = showSplit ? "block" : "none";
      btn.setAttribute("aria-label", "Bag");
      if (badge) {
        badge.classList.toggle("hidden", !bagMode || n === 0);
        badge.textContent = n > 99 ? "99+" : String(n);
        badge.style.fontSize = n > 99 ? "7px" : "";
      }
      // the sectioned bag replaces the regular cart tab on product pages
      if (cartBtn) cartBtn.classList.toggle("hidden", bagMode ? true : n === 0);
      // Sync the cart count badge here too (not just in shop.js) — view
      // switches otherwise showed the pill with the count still hidden.
      var cartBadge = document.getElementById("cart-badge");
      if (cartBadge) {
        cartBadge.classList.toggle("hidden", bagMode || n === 0);
        cartBadge.textContent = n > 99 ? "99+" : String(n);
        cartBadge.style.fontSize = n > 99 ? "7px" : "";  // "99+" fits inside the basket
      }
      // the cart tab may only just have appeared (fresh load on #cart): re-seat the orb on it
      refreshSeg();
      var hasCart = cartBtn && !cartBtn.classList.contains("hidden") || btn.style.display === "grid";
      var w1 = nav.getBoundingClientRect().width;
      var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (navSized && !still && nav.animate && Math.abs(w1 - w0) > 1) {
        var ease = "cubic-bezier(.32,.72,0,1)";
        nav.animate([{ width: w0 + "px" }, { width: w1 + "px" }], { duration: 460, easing: ease });
        if (hasCart && !hadCart) {
          // entrance (per dc): the divider grows from its middle, the cart springs in from the left with a
          // small overshoot and tilt, then its count pops in
          var tab = [cartBtn, btn].filter(function (el) { return el && getComputedStyle(el).display !== "none"; })[0];
          if (split && getComputedStyle(split).display !== "none")
            split.animate([{ opacity: 0, transform: "scaleY(0)" }, { opacity: .35, transform: "scaleY(1)" }], { duration: 360, delay: 80, easing: ease, fill: "backwards" });
          if (tab) {
            tab.animate([
              { opacity: 0, transform: "translateX(-16px) scale(.35) rotate(-16deg)" },
              { opacity: 1, transform: "translateX(2px) scale(1.12) rotate(5deg)", offset: .55 },
              { transform: "translateX(-1px) scale(.97) rotate(-2deg)", offset: .78 },
              { opacity: 1, transform: "none" }
            ], { duration: 680, delay: 120, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
            var count = tab.querySelector(".badge:not(.hidden)");
            if (count) count.animate([
              { opacity: 0, transform: "translate(-50%,-50%) scale(0)" },
              { opacity: 1, transform: "translate(-50%,-50%) scale(1.35)", offset: .6 },
              { opacity: 1, transform: "translate(-50%,-50%) scale(1)" }
            ], { duration: 380, delay: 520, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
          }
        }
      }
      navSized = true;
    }
    var navSized = false;
    var viewScroll = {};
    var pinState = { until: 0, enteredAt: 0, lastTouchAt: 0, running: false, observer: null };
    ["touchstart", "touchmove", "wheel"].forEach(function (ev) {
      window.addEventListener(ev, function () { pinState.lastTouchAt = Date.now(); }, { passive: true });
    });
    function pinTop(ms) {
      pinState.enteredAt = Date.now();
      pinState.lastTouchAt = 0;
      pinState.until = Date.now() + (ms || 1500);
      // Async DOM changes (content painting in) extend the guard briefly
      if (pinState.observer) pinState.observer.disconnect();
      var panel = document.querySelector(".panel.on");
      if (panel && window.MutationObserver) {
        pinState.observer = new MutationObserver(function () {
          var cap = pinState.enteredAt + 5000;
          pinState.until = Math.min(Date.now() + 500, cap);
        });
        pinState.observer.observe(panel, { childList: true, subtree: true });
        setTimeout(function () { if (pinState.observer) pinState.observer.disconnect(); }, 5200);
      }
      if (pinState.running) return;
      pinState.running = true;
      var step = function () {
        if (Date.now() > pinState.until || pinState.lastTouchAt > pinState.enteredAt) {
          pinState.running = false;
          return;
        }
        if (window.scrollY > 2) window.scrollTo(0, 0);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    window.MPScroll = { pinTop: pinTop };
    function isAuthView() {
      return !!document.querySelector(".chat-auth");
    }
    var chatCover = null;
    function closeChatCover() {
      if (!chatCover) return;
      clearTimeout(chatCover.timer);
      clearTimeout(chatCover.finishTimer);
      chatCover.node.remove();
      chatCover = null;
      document.documentElement.classList.remove("mp-chat-loading");
      document.getElementById("journal").removeAttribute("aria-busy");
    }
    function positionChat() {
      if (window.MPDM && MPDM.state.mode !== "room") return;
      if (window.MPChat && MPChat.scrollToLatest) MPChat.scrollToLatest(true);
      else window.scrollTo(0, document.documentElement.scrollHeight);
    }
    function finishChatCover(state, timedOut) {
      if (chatCover !== state || state.finishing) return;
      state.finishing = true;
      clearTimeout(state.timer);
      var reveal = function () {
        if (chatCover !== state || state.revealing) return;
        state.revealing = true;
        clearTimeout(state.finishTimer);
        positionChat();
        // Keep Safari’s last layout pass behind the logo as well.
        requestAnimationFrame(function () {
          if (chatCover !== state) return;
          positionChat();
          requestAnimationFrame(function () {
            if (chatCover !== state) return;
            positionChat();
            if (timedOut && state.initial && !MPChat.initialHistoryReady() && !document.querySelector(".chat-msg,.chat-load-err")) {
              var list = document.querySelector("#chat .chat-msgs");
              if (list) {
                var notice = document.createElement("p");
                notice.className = "chat-load-err mp-chat-load-note";
                notice.textContent = "Chat is taking longer than usual to load.";
                list.appendChild(notice);
                document.addEventListener("mp-chat-history-ready", function () { notice.remove(); }, { once: true });
              }
            }
            closeChatCover();
          });
        });
      };
      positionChat();
      state.finishTimer = setTimeout(reveal, 1000);
      if (window.MPEyes && !timedOut) MPEyes.finish(state.node).then(reveal, reveal);
      else reveal();
    }
    function openChatCover(initial) {
      if (!window.MPEyes || !window.MPChat || !MPChat.initialHistoryReady || (window.MPDM && MPDM.state.mode !== "room")) return null;
      if (chatCover) return chatCover;
      var node = document.createElement("div");
      node.className = "mp-chat-load-logo";
      node.setAttribute("role", "status");
      node.setAttribute("aria-label", "Loading chat");
      MPEyes.mount(node);
      node.firstElementChild.setAttribute("aria-hidden", "true");
      var state = chatCover = { node: node, initial: initial };
      document.documentElement.classList.add("mp-chat-loading");
      document.getElementById("journal").setAttribute("aria-busy", "true");
      document.body.appendChild(node);
      state.timer = setTimeout(function () { finishChatCover(state, true); }, initial ? 8000 : 2200);
      return state;
    }
    document.addEventListener("mp-auth", function (e) {
      if (current.type !== "journal") return;
      if (e.detail && e.detail.user) openChatCover(true);
      else closeChatCover();
    });
    document.addEventListener("mp-chat-close-room", closeChatCover);
    document.addEventListener("mp-chat-open-room", function () {
      if (current.type !== "journal") return;
      var initial = !MPChat.initialHistoryReady(), state = openChatCover(initial);
      positionChat();
      if (!initial && state) MPChat.catchUp().then(function () { finishChatCover(state); });
    });
    document.addEventListener("mp-chat-history-ready", function () {
      if (chatCover && chatCover.initial) finishChatCover(chatCover);
    });
    function assertScroll() {
      // Single-shot scroll positioning. No polling intervals — those caused
      // the jitter by fighting image/font loads. Set once per lifecycle event.
      // Auth view is inside the journal panel but should be at TOP, not bottom.
      if (current.type === "journal" && !isAuthView()) {
        positionChat();
      } else {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    }
    // Option H: Reveal page once positioned. Runs on load + after view switches.
    // No artificial waits: no splash floor, no message-batch wait.
    // The splash shows for exactly the load time (however fast that is).
    function revealPage() {
      assertScroll();
      // Simultaneous reveal: splash background + content crossfade (0.5s).
      // The logo fades out fast (0.15s, CSS) so it never ghosts over the
      // content. Sequencing (400ms delay) left a blank gap; this doesn't.
      document.documentElement.classList.remove("mp-loading");
      document.documentElement.classList.remove("mp-show-splash");
      try { sessionStorage.removeItem("mp-refreshing"); } catch (e) {}
    }
    // While hidden (mp-loading), Safari may restore scroll async AFTER our
    // reveal timing. Hold scroll at 0 until reveal — invisible since hidden.
    // Keep the loop running even on chat view: the view may switch to
    // Globe/Shop before load fires, and a dead loop can't catch that.
    function holdScrollAtTop() {
      if (!document.documentElement.classList.contains("mp-loading")) return;
      if (!(current.type === "journal" && !isAuthView())) {
        if (window.scrollY > 0) {
          window.scrollTo(0, 0);
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
        }
      }
      requestAnimationFrame(holdScrollAtTop);
    }
    // Start holding immediately
    requestAnimationFrame(holdScrollAtTop);
    // bfcache restore (back/forward, tab restore): re-assert position
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted) {
        // Fresh load: rely on scrollRestoration="manual" — no timed pins
        // (they caused the flash). Chat goes to bottom, others stay at top.
        if (current.type === "journal" && !isAuthView()) {
          setTimeout(assertScroll, 60);
        }
        return;
      }
      // bfcache restore: Safari restores old scroll position. Re-hide,
      // reset to top, then reveal. This is why it worked fresh but broke
      // after browsing for a few minutes.
      if (current.type !== "journal" || isAuthView()) {
        document.documentElement.classList.add("mp-loading");
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        setTimeout(function () {
          window.scrollTo(0, 0);
          document.documentElement.classList.remove("mp-loading");
        }, 100);
      } else {
        var cover = openChatCover(false);
        if (cover) finishChatCover(cover);
        else positionChat();
      }
    });
    // Reveal on DOMContentLoaded (HTML parsed), NOT window load — load
    // waits for every image/video on the page, which made the splash
    // linger. Images now have reserved boxes (no jump), so they can
    // finish loading after the reveal. applyCropHero stays on load
    // (it needs the hero video metadata).
    window.addEventListener("load", function () { applyCropHero(); });
    document.addEventListener("DOMContentLoaded", function () {
      if (current.type === "journal" && !isAuthView()) {
        setTimeout(revealPage, 60);
      } else {
        // Non-chat + auth: scroll to top first, then reveal.
        // Wait 500ms to let Safari's async restoration fire (and be held
        // at 0 by holdScrollAtTop) before revealing.
        window.scrollTo(0, 0);
        // Speed: the 500ms wait is for Safari's scroll restoration, which only happens on
        // reload / back-forward. A fresh open has nothing to restore, so the Store reveals
        // as soon as it has drawn its products (never later than the old 500ms).
        var fresh = false;
        try {
          var ne = performance.getEntriesByType("navigation")[0];
          fresh = ne ? ne.type === "navigate" : performance.navigation.type === 0;
        } catch (e) {}
        if (!fresh) { setTimeout(revealPage, 500); return; }
        // fresh open of Globe / signed-out Chat / anything but the Store: nothing to restore, so no 500ms
        // wait (speed pass; same reveal, ~0.45s sooner). The Store still waits for its products below.
        if (current.type !== "shop") { setTimeout(revealPage, 60); return; }
        var t0 = Date.now();
        (function waitShop() {
          var el = Date.now() - t0, g = document.getElementById("shop-grid");
          var ready = !!(g && g.firstElementChild && !g.querySelector(".lg-spin-wrap"));
          if (el >= 500 || (el >= 60 && ready)) revealPage();
          else setTimeout(waitShop, 30);
        })();
      }
    });
    // Disable bfcache entirely: Safari's scroll restoration is tied to it.
    // With bfcache off, every load is fresh and starts at top.
    window.addEventListener("unload", function () {});
    // Also reset scroll on hide/unload as a backup.
    window.addEventListener("pagehide", function () {
      try { window.scrollTo(0, 0); } catch (e) {}
    });
    window.addEventListener("beforeunload", function () {
      try { window.scrollTo(0, 0); } catch (e) {}
    });
    // If Safari restored to bottom anyway, correct when page becomes visible.
    // Only for non-chat views, and only if user hasn't scrolled.
    // Removed: visibilitychange scroll correction (was another flash source).
    // Relying purely on scrollRestoration="manual" now.
    function show(view, id) {
      // Close the notification tray on view switch: it lives in document.body
      // (not inside a view panel), so a stale one survives tab switches and
      // the bell's toggle then closes it instead of opening a fresh tray.
      document.querySelectorAll(".forum-notif-panel").forEach(function (p) { p.remove(); });
      // Reinforce manual scroll restoration on every view switch
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      // Save scroll before leaving. Don't overwrite shop's saved Y while on a product.
      if (current.type && current.type !== "product") viewScroll[current.type] = window.scrollY;
      var prevType = current.type;
      current = { type: view, id: id || "" };
      if (view !== "journal") closeChatCover();
      var signedIn = window.MPAuthUser;
      if (!signedIn && !isAuthView()) {
        try { signedIn = localStorage.getItem("chat_token"); } catch (_) {}
      }
      var waitingHistory = !!(window.MPChat && MPChat.initialHistoryReady && !MPChat.initialHistoryReady());
      var cover = view === "journal" && signedIn && prevType !== "journal" ? openChatCover(waitingHistory) : chatCover;
      try { localStorage.setItem("mp-last-view", view === "product" ? "shop" : view); } catch (e) {}
      var reading = view === "product";
      refreshTitle();
      // Restore default site hero when not viewing a product with custom header
      if (view !== "product") restoreHero();
      // Panel switching via class (CSS handles display)
      document.getElementById("journal").classList.toggle("on", view === "journal");
      document.getElementById("shop").classList.toggle("on", view === "shop");
      document.getElementById("product").classList.toggle("on", view === "product");
      document.getElementById("cart").classList.toggle("on", view === "cart");
      document.getElementById("forum").classList.toggle("on", view === "forum");
      nav.classList.toggle("shop", view === "shop");
      nav.classList.toggle("cart", view === "cart");
      nav.classList.toggle("reading", reading);
      // Crop hero fade on shop + auth views (header blocks content)
      applyCropHero();
      nav.querySelectorAll("button").forEach(function (b) {
        var active = b.dataset.view === view ||
          (view === "product" && b.dataset.view === "shop");
        b.classList.toggle("on", active);
      });
      // Predictable scroll, set in the same frame as the panel switch:
      // chat restores its reading position (or jumps to the latest message
      // on a fresh session); every other view starts at the top.
      if (reading) {
        window.scrollTo(0, 0);
        
      } else if (view === "journal" && !isAuthView()) {
        // Chat always lands on the latest message when switching back —
        // restoring the saved scroll put it up at old messages.
        // Auth view stays at top even though it's in the journal panel.
        positionChat();
      } else {
        // Shop opens at the top (per dc); Back from a product returns to where you were in the grid.
        var y = view === "shop" && prevType !== "product" ? 0 : viewScroll[view] || 0;
        window.scrollTo(0, y);
      }
      // Switching back to chat: catch up any messages missed while on
      // another view (WS gaps don't self-heal until a fetch runs).
      if (view === "journal" && prevType !== "journal" && !waitingHistory && window.MPChat && MPChat.catchUp) {
        MPChat.catchUp().then(function () {
          if (current.type !== "journal") return;
          if (cover) finishChatCover(cover);
          else positionChat();
        });
      }
      if (view === "shop" && window.MPShop) MPShop.renderShop();
      if (view === "cart" && window.MPShop) MPShop.renderCartPanel();
      /* Globe is the social feed (per dc, #456) */
      if (view === "forum" && window.MPFeed) MPFeed.render();
      refreshSeg();
      refreshPostBtn();
      var hash = "#";
      if (view === "shop") hash = "#shop";
      else if (view === "cart") hash = "#cart";
      else if (view === "forum") hash = "#globe";
      else if (view === "journal") hash = "#chat";
      else if (view === "product" && id) hash = "#product/" + id;
      var keepThreadLink = view === "forum" && /^#(thread|globe)\//.test(location.hash || "");
      if (!keepThreadLink && location.hash !== hash) history.pushState(null, "", hash);
    }
    function refreshTitle() {
      // Per view, same format as the pages search engines read (per dc): "Shop | Misère Perdue (Misery)";
      // a product shows its product name.
      var base = "Misère Perdue (Misery)";
      var names = { shop: "Shop", journal: "Chat", forum: "Globe", cart: "Cart" };
      var t = base;
      if (current.type === "product") {
        var h = document.querySelector("#product h1");
        if (h && h.textContent) t = h.textContent.trim() + " | " + base;
      } else if (names[current.type]) {
        t = names[current.type] + " | " + base;
      }
      document.title = t;
      var ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute("content", t);
      var twTitle = document.querySelector('meta[name="twitter:title"]');
      if (twTitle) twTitle.setAttribute("content", t);
    }
    window.MPNav = {
      show: show,
      refreshSeg: refreshSeg,
      refreshPostBtn: refreshPostBtn,
      refreshTitle: refreshTitle,
      showProduct: function (id) { show("product", id); },
      reopen: function () {
        if (current.type === "product" && current.id) MPShop.openProduct(current.id);
      }
    };

    var X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';

    var defaultHeroHTML = null;
    function saveDefaultHero() {
      if (defaultHeroHTML === null) {
        var h = document.querySelector("header.hero");
        if (h) defaultHeroHTML = h.innerHTML;
      }
    }
    function restoreHero() {
      saveDefaultHero();
      var h = document.querySelector("header.hero");
      if (!h || h.getAttribute("data-custom") !== "1") return;
      // Crossfade back to default
      var layer = document.createElement("div");
      layer.className = "hero-cross";
      layer.innerHTML = defaultHeroHTML;
      h.appendChild(layer);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { layer.classList.add("in"); });
      });
      setTimeout(function () {
        h.innerHTML = defaultHeroHTML;
        h.removeAttribute("data-custom");
      }, 950);
    }
    nav.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () {
        show(b.dataset.view);
      };
    });

    // Opening a #shop link made the browser jump to the #shop element (~92px down) after load; put the shop back at
    // the top once loading settles, unless you have already started scrolling.
    window.addEventListener("load", function () {
      var y0 = window.scrollY;
      [0, 120].forEach(function (d) { setTimeout(function () { if (current.type === "shop" && window.scrollY === y0 && y0 > 0) window.scrollTo(0, 0); }, d); });
    });
    function routeFromHash() {
      var h = location.hash || "#";
      var m;
      if (/^#globe\/(p\d+|saved|tag\/[A-Za-z0-9_]{1,30}|brand\/[a-z0-9]{1,30})$/.test(h)) { show("forum"); if (window.MPFeed) MPFeed.route(); return true; }
      if ((m = h.match(/^#globe\/(.+)$/)) || (m = h.match(/^#thread\/(.+)$/))) {
        var tid = decodeURIComponent(m[1]);
        show("forum");
        var tryThread = function () {
          if (window.MPForum && MPForum.openThread) { MPForum.openThread(tid); return true; }
          return false;
        };
        if (!tryThread()) {
          var tiv = setInterval(function () { if (tryThread()) clearInterval(tiv); }, 200);
          setTimeout(function () { clearInterval(tiv); }, 8000);
        }
        return true;
      }
      if ((m = h.match(/^#product\/(.+)$/))) {
        var pid = decodeURIComponent(m[1]);
        var tryOpen = function () {
          if (window.MPShop && MPShop.openProduct) { MPShop.openProduct(pid); return true; }
          return false;
        };
        tryOpen();
        // Retry once products load (the catalog fetch is async)
        var iv = setInterval(function () {
          if (tryOpen()) { clearInterval(iv); }
        }, 500);
        setTimeout(function () { clearInterval(iv); }, 8000);
        return true;
      }
      if (h === "#shop") { show("shop"); return true; }
      if (h === "#cart") { show("cart"); return true; }
      if (h === "#globe" || h === "#global" || h === "#forum") { show("forum"); return true; }
      if (h === "#journal" || h === "#chat") { show("journal"); return true; }
      // X return: chat.js already captured the payload at load; swap it for
      // "#chat" in place so the one-time code never stays in history.
      if (h.indexOf("#x_") === 0) { try { history.replaceState(null, "", "#chat"); } catch (e) {} show("journal"); return true; }
      if (h === "#" || h === "") {
        // The app reopens on the page you were last on (per dc); a first visit opens the shop.
        var last = ""; try { last = localStorage.getItem("mp-last-view") || ""; } catch (e) {}
        if (!/^(shop|cart|forum|journal)$/.test(last)) last = "shop";
        show(last);
        try { history.replaceState(null, "", { shop: "#shop", cart: "#cart", forum: "#globe", journal: "#chat" }[last]); } catch (e) {}
        return true;
      }
      return false;
    }
    routeFromHash();
    window.addEventListener("hashchange", routeFromHash);

    if (window.MPShop) MPShop.updateCartBadge();
  

(function(){
  var badges = {
    applepay: "images/pay-applepay.png?v=1",
    googlepay: "images/pay-googlepay.png?v=1",
    visa: "images/pay-visa.png?v=1",
    mastercard: "images/pay-mastercard.png?v=1",
    amex: "images/pay-amex.png?v=1",
    discover: "images/pay-discover.png?v=1",
    jcb: "images/pay-jcb.png?v=1",
    diners: "images/pay-diners.png?v=1",
    link: "images/pay-link.png?v=1",
    klarna: "images/pay-klarna.png?v=1",
    afterpay: "images/pay-afterpay.png?v=1"
  };
  // Load Bag-only artwork on entry, including pushState/programmatic routes.
  var done = false, badgeObserver, bag = document.getElementById("cart");
  function go(){if(done||!bag||!bag.classList.contains("on"))return;done=true;if(badgeObserver)badgeObserver.disconnect();Object.keys(badges).forEach(load);}
  if(bag){badgeObserver=new MutationObserver(go);badgeObserver.observe(bag,{attributes:true,attributeFilter:["class"]});go();}
  function load(k){
    [].forEach.call(document.querySelectorAll('img[data-paybadge="' + k + '"]'), function (el) { el.decoding = "async"; el.src = badges[k]; });
  }
})();

// Cart: the payment methods card unfolds into the full list (per dc, Dec 4, style C)
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest(".pay-sk");
  if (!b) return;
  var open = b.getAttribute("aria-expanded") !== "true", all = document.getElementById("pay-all");
  b.setAttribute("aria-expanded", open ? "true" : "false");
  all && all.classList.toggle("is-open", open);
  window.haptic && window.haptic(6);
});

// Updates reach the home-screen app (per dc, Dec 4): iOS resumes the app from memory instead of reloading it, so a
// new release could stay hidden for days. Whenever the app comes back to the front (and once after launch), ask the
// server for the current release; if it is newer than this page, reload into it, unless you are mid-checkout or typing.
(function () {
  var mine = +(((typeof MP_PIN === "function" ? MP_PIN("sw.js") : "") || "").match(/v=(\d+)/) || [])[1] || 0;
  if (!mine || !window.fetch) return;
  var last = 0;
  function busy() {
    var a = document.activeElement;
    return !!(document.querySelector(".mp-pay-sheet, .is-profile-bar, .nv-rx") || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (a && a.isContentEditable));
  }
  function check() {
    if (Date.now() - last < 60000) return;
    last = Date.now();
    fetch("/sw.js?check=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
      var m = t.match(/SW_VERSION = (\d+)/), v = m ? +m[1] : 0;
      if (!v || v <= mine) return;
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (g) { g && g.update(); }).catch(function () {});
      if (busy()) { last = 0; return; }
      try { if (sessionStorage.getItem("mp-upd") === String(v)) return; sessionStorage.setItem("mp-upd", String(v)); } catch (e) {}
      location.reload();
    }).catch(function () {});
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") check(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { last = 0; check(); } });
  setTimeout(check, 5000);
})();

if ("serviceWorker" in navigator) { window.addEventListener("load", function () { navigator.serviceWorker.register(MP_PIN("sw.js")).catch(function () {}); }); }

// Footer links are real URLs for crawlers (static pages); in the app they
// switch views in place instead of leaving for the plain static page.
document.addEventListener("click", function (e) {
  var a = e.target.closest && e.target.closest("a[data-spa]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  location.hash = a.getAttribute("data-spa");
  window.scrollTo(0, 0);
});

// Heroicons Animated: play an icon's motion once on tap/press, and once when a nav tab becomes active.
(function () {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function play(svg) {
    svg.classList.remove("hi-play");
    void svg.getBoundingClientRect();
    svg.classList.add("hi-play");
  }
  document.addEventListener("animationend", function (e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains("hi-play")) t.classList.remove("hi-play");
  }, true);
  document.addEventListener("pointerdown", function (e) {
    var el = e.target.closest && e.target.closest('button,a,[role="button"],label,.forum-search');
    if (!el) return;
    var s = el.matches("svg[data-hi]") ? [el] : el.querySelectorAll("svg[data-hi]");
    for (var i = 0; i < s.length; i++) play(s[i]);
  }, { passive: true, capture: true });
  var nav = document.getElementById("nav");
  if (nav && window.MutationObserver) {
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        var b = m.target;
        if (b.tagName === "BUTTON" && b.classList.contains("on") && !(m.oldValue || "").split(" ").includes("on")) {
          var s = b.querySelector("svg[data-hi]");
          if (s) play(s);
        }
      });
    }).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  }
})();
