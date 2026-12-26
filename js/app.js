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
          if (src.indexOf("forum3.js") >= 0 && window.MPForum && !window.MPFeed) {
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
      var shop, forum;
      function loadShop() {
        return shop || (shop = Promise.all([
          loadOne(MP_PIN("js/catalog.js"), 0), window.MP ? Promise.resolve() : loadOne(MP_PIN("js/cart.js"), 0)
        ]).then(function () { return loadOne(MP_PIN("js/shop.js"), 0); }));
      }
      function loadForum() {
        return forum || (forum = loadOne(MP_PIN("js/forum3.js"), 0).then(function () { return loadOne(PATCH, 0); }));
      }
      window.MPWarmView = function (view) {
        if (view === "shop" || view === "cart" || view === "product") return loadShop();
        if (view === "forum") return loadForum();
      };
      // Let the first screen paint before the off-screen tabs compete for CPU or bandwidth.
      document.addEventListener("mp-first-paint", function () {
        setTimeout(loadForum, 300); // Notifications also use the forum module outside Globe.
        setTimeout(function () {
          var idle = window.requestIdleCallback || function (cb) { setTimeout(cb, 80); };
          idle(function () {
            loadOne(MP_PIN("js/dashboard-v2.js"), 0);
            loadOne(MP_PIN("js/social-logos.js"), 0);
            loadOne(MP_PIN("js/ph-icons.js"), 0);
          }, {timeout: 900});
        }, 500);
      }, {once:true});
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
    function isChatInbox() {
      return current.type === "journal" && window.MPDM?.state?.mode === "dms" && !MPDM.target() && !isAuthView();
    }
    function isInstalledIOS() {
      return (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) &&
        (navigator.standalone || document.documentElement.classList.contains("mp-standalone"));
    }
    function scrollDocumentTop() {
      window.scrollTo({top:0,left:0,behavior:"instant"});
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    function positionChat() {
      if (window.MPDM && MPDM.state.mode !== "room" && !MPDM.target()) return;
      if (window.MPChat && MPChat.scrollToLatest) MPChat.scrollToLatest(true);
      else window.scrollTo(0, document.documentElement.scrollHeight);
    }
    document.addEventListener("mp-chat-open-room", function () {
      if (current.type === "journal" && window.MPChat?.initialHistoryReady()) MPChat.catchUp();
    });
    function assertScroll() {
      // Single-shot scroll positioning. No polling intervals — those caused
      // the jitter by fighting image/font loads. Set once per lifecycle event.
      // Auth view is inside the journal panel but should be at TOP, not bottom.
      if (isInstalledIOS() && isChatInbox()) {
        if (!pinState.lastTouchAt) scrollDocumentTop();
      } else if (current.type === "journal" && !isAuthView()) {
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
      if (!(current.type === "journal" && !isAuthView()) || (isInstalledIOS() && isChatInbox())) {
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
        positionChat(true);
      }
    });
    window.addEventListener("load", function () { applyCropHero(); });
    document.addEventListener("DOMContentLoaded", function () {
      // Keep Safari’s scroll correction, but don’t make the whole app sit behind a timer.
      // The current view can paint immediately while its own payload is still coming in.
      assertScroll();
      var route = current.type;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          revealPage();
          document.dispatchEvent(new Event("mp-first-paint"));
          var inputAt = pinState.lastTouchAt, coldInbox = isInstalledIOS() && isChatInbox();
          // The inbox has the same top-anchored layout as Shop, not a chat
          // timeline. On an installed launch, repeat the page switch's scroll
          // reset once the splash and fixed bottom bar have both settled.
          if (coldInbox && !inputAt) [50, 135].forEach(function (delay) {
            setTimeout(function () {
              if (!document.hidden && !pinState.lastTouchAt && isChatInbox() &&
                  !document.activeElement?.matches("textarea,input,select,[contenteditable]") &&
                  (!window.visualViewport || (visualViewport.scale === 1 && innerHeight - visualViewport.height < 95))) {
                scrollDocumentTop();
              }
            }, delay);
          });
          // iOS can restore a position a frame after reload. Correct only on the same
          // top-anchored screen, and never fight a touch, wheel, or opening a product.
          [50, 135].forEach(function (delay) {
            setTimeout(function () {
              if (current.type === route && route !== "journal" && route !== "product" &&
                  inputAt === pinState.lastTouchAt && window.scrollY > 2) window.scrollTo(0, 0);
            }, delay);
          });
        });
      });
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
      var previousY = window.scrollY;
      var prevType = current.type;
      current = { type: view, id: id || "" };
      if (window.MPWarmView) MPWarmView(view);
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
        positionChat(true);
      } else {
        // Shop opens at the top (per dc); Back from a product returns to where you were in the grid.
        var y = view === "shop" && prevType !== "product" ? 0 : viewScroll[view] || 0;
        // Avoid a forced layout before Globe builds the list at the top.
        if (view !== "forum" || y || previousY) window.scrollTo(0, y);
      }
      // Switching back to chat: catch up any messages missed while on
      // another view (WS gaps don't self-heal until a fetch runs).
      if (view === "journal" && prevType !== "journal" && window.MPChat?.initialHistoryReady?.() && MPChat.catchUp) {
        MPChat.catchUp();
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
      if (/^#globe\/(p\d+|saved|tag\/[A-Za-z0-9_]{1,30}|brand\/[a-z0-9]{1,30})$/.test(h)) { show("forum"); return true; }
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
        var productLoad = window.MPWarmView && MPWarmView("product");
        var pid = decodeURIComponent(m[1]);
        var tryOpen = function () {
          if (location.hash !== h) return true;
          if (window.MPShop && MPShop.openProduct) { MPShop.openProduct(pid); return true; }
          return false;
        };
        if (!tryOpen()) {
          var iv = setInterval(function () { if (tryOpen()) clearInterval(iv); }, 500);
          if (productLoad) productLoad.then(function () { if (tryOpen()) clearInterval(iv); });
          setTimeout(function () { clearInterval(iv); }, 8000);
        }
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

// iOS can resume an old page with a service worker still serving its local root.
// A release-tagged navigation skips that root cache, without removing app data.
(function () {
  var mine = +(((typeof MP_PIN === "function" ? MP_PIN("sw.js") : "") || "").match(/v=(\d+)/) || [])[1] || 0;
  if (!mine || !window.fetch) return;
  var key = "mp-release", start = new URL(location.href);
  var tag = (start.searchParams.get(key) || "").match(/^(\d{1,8})(?:\.\d{1,15})?$/);
  var target = tag ? +tag[1] : 0, staleLanding = target > mine;
  if (target && !staleLanding) {
    // The new shell actually loaded. Keep the original query, fragment and history state.
    start.searchParams.delete(key);
    try { history.replaceState(history.state, "", start.href); } catch (e) {}
  }
  var last = 0, navigating = false;
  function busy() {
    var a = document.activeElement;
    return !!(document.querySelector(".mp-pay-sheet, .is-profile-bar, .nv-rx") || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (a && a.isContentEditable));
  }
  function check(foreground) {
    // If the edge supplied an older shell despite the tag, don't chain reloads on
    // startup and don't mark that release done. A later foreground event can retry.
    if (navigating || (staleLanding && !foreground) || Date.now() - last < 60000) return;
    last = Date.now();
    fetch("/sw.js?check=" + last, { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
      var m = t.match(/SW_VERSION = (\d+)/), v = m ? +m[1] : 0;
      if (!v || v <= mine || navigating) return;
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (g) { g && g.update(); }).catch(function () {});
      if (busy() || document.visibilityState !== "visible") { last = 0; return; }
      var url = new URL(location.href);
      url.searchParams.set(key, String(v) + "." + Date.now());
      navigating = true;
      location.replace(url.href);
    }).catch(function () {});
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") check(true); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { last = 0; check(true); } });
  setTimeout(function () { check(false); }, 5000);
})();

if ("serviceWorker" in navigator) { window.addEventListener("load", function () { navigator.serviceWorker.register(MP_PIN("sw.js")).catch(function () {}); }); }

// Only acknowledge alerts whose source is actually open in this installed app.
(function () {
  var installed = navigator.standalone ||
    (window.matchMedia && matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches);
  if (!installed || !("serviceWorker" in navigator)) return;
  var sw = navigator.serviceWorker, pending = false, again = false;
  function visible() { return document.visibilityState === "visible"; }
  function matches(notice) {
    var data = notice.data || {};
    if (!data.url) return false;
    var target = new URL(data.url, location.origin);
    if (target.origin !== location.origin) return false;
    if (document.querySelector("#forum.on"))
      return /^#globe\/p\d+$/.test(location.hash) && target.hash === location.hash;
    var dms = window.MPDM, state = dms?.state;
    if (!state || !document.querySelector("#journal.on")) return false;
    if (state.mode === "dms") {
      var id = dms.target?.(), noticeId = data.dmThreadId || target.searchParams.get("dm");
      var through = id && dms.notificationReadThrough?.(id);
      // Read cursor is account/lane scoped and acknowledged by the API. Older
      // delivered alerts have no timestamp; their exact thread still matches.
      return !!through && noticeId === id && (!data.ts || data.ts <= through);
    }
    return state.mode === "room" && !target.searchParams.has("dm") && (data.globeChat || target.searchParams.has("whisper") ||
      / - (?:🌍 )?Chat$| - Whisper$/.test(notice.title || ""));
  }
  function current() {
    if (!visible()) return;
    if (pending) { again = true; return; }
    pending = true;
    Promise.resolve().then(function () { return sw.getRegistration?.(); }).then(function (registration) {
      if (!visible() || !registration?.active || typeof registration.getNotifications !== "function") return;
      return registration.getNotifications().then(function (notifications) {
        if (!visible()) return;
        notifications.forEach(function (notice) { try { if (matches(notice)) notice.close(); } catch (_) {} });
      });
    }).catch(function () {}).finally(function () {
      pending = false;
      if (again) { again = false; current(); }
    });
  }
  for (var event of ["mp-chat-view-change", "mp-post-view-change", "mp-dm-read-confirmed", "visibilitychange"]) {
    document.addEventListener(event, current);
  }
  for (var event of ["hashchange", "pageshow", "focus"]) window.addEventListener(event, current);
  sw.addEventListener("message", function (e) {
    if (e.data?.type === "mp-alert-shown") current();
  });
  sw.addEventListener("controllerchange", current);
  // The first visit can precede service-worker registration. Don't block boot.
  sw.ready.then(current).catch(function () {});
  current();
})();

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
    if (!el || window.mpGlassTarget?.(e.target)) return;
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
