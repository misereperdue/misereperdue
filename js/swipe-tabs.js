/* Installed app: interior horizontal gestures move between the app's pages,
   with a rightward swipe leaving a subpage before it changes tabs. Fixed chrome stays put. */
(function () {
  "use strict";
  var standalone = navigator.standalone || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
  if (!standalone && !new URLSearchParams(location.search).has("swipetest")) return;
  var page = document.querySelector("main.page"), nav = document.getElementById("nav");
  if (!page || !nav) return;
  var RM = matchMedia("(prefers-reduced-motion: reduce)");
  var SKIP = "input,textarea,select,[contenteditable]:not([contenteditable=false]),canvas,video,iframe,[role=slider],.chat-bubble,.chat-photo-card,.chat-photo-stacked,.no-swipe,[data-noswipe],[data-social-stack],.mp-notice-picker,.gl-nav,[role=tablist],.dash-tabs,.chat-tabs,.dmx-inbox-filters,.dmx-head,.dmx-room-nav,.carousel,.fd-car-deck,.fd-v-strip,.vip-3d,.vipc,.fd-rbar,.chat-inputrow,.chat-plus-menu";
  var MODAL = "dialog[open],[aria-modal=true]:not([hidden]),.sheet.open,.sheet.on,.modal.open,.modal.on,#mp-dock.is-profile-bar,.fm-scrim,.chat-zoom";
  var EASE = "cubic-bezier(.22,.72,.24,1)";
  var active = null, pending = 0, frame = 0, watchdog = 0, effects = [];
  document.documentElement.classList.add("mp-page-swipe");

  function edge(x) { return x <= 18 || x >= document.documentElement.clientWidth - 18; }
  // Safari can claim edge input before touchmove. Consume only the outer gutter
  // and don't remap these gestures to Back. Keep browser Back and in-app buttons intact.
  document.addEventListener("touchstart", function (e) {
    if (e.touches.length === 1 && edge(e.touches[0].clientX) && e.cancelable) e.preventDefault();
  }, {capture:true, passive:false});
  function panel() { return page.querySelector(":scope > .panel.on"); }
  function route(p) { return p.id === "product" ? "shop" : p.id; }
  function subpage(p) {
    if (p.id === "product") return "product";
    if (p.id === "journal") {
      var c = p.querySelector("#chat:is(.dmx-room,.dmx-thread)");
      if (c) return c.classList.contains("dmx-room") ? "room" : "dm";
    }
    if (p.id === "forum" && /^#(?:globe|thread)\/.+/.test(location.hash)) return "feed";
    return "";
  }
  function key(p) {
    var detail = subpage(p);
    return location.hash + "|" + detail + (detail === "dm" ? "|" + (window.MPDM?.target?.() || "") : "");
  }
  function backOne(p, detail) {
    var selector = {product:"#shop-back",room:".dmx-room-nav button",dm:".dmx-head [data-act=back]",feed:"button.fd-thback,button.forum-back"}[detail];
    var button = selector && Array.from(p.querySelectorAll(selector)).find(function (b) {
      return !b.disabled && !b.closest('[hidden],[aria-hidden="true"]') && b.getClientRects().length;
    });
    // Reuse the visible Back action so scroll restoration, nested feeds and
    // chat history use exactly the same route as a tap.
    if (button) { button.click(); return false; }
    // A deep link can still be rendering, and Saved/Following use a tab rail
    // instead of a Back control. Don't let these fall through to a different tab.
    if (detail === "product" && window.MPNav) MPNav.show("shop");
    else if ((detail === "dm" || detail === "room") && window.MPDM) MPDM.open("dms");
    else if (detail === "feed" && window.MPFeed) MPFeed.goHome();
    return true;
  }
  function tabs(current) {
    return Array.from(nav.querySelectorAll("button[data-view]:not(#post-btn)")).filter(function (b) {
      return b.dataset.view !== "cart" || current === "cart" || !!(window.MP && MP.cartCount && MP.cartCount());
    });
  }
  function hScroll(el) {
    for (; el && el !== page; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2 && /^(auto|scroll)$/.test(getComputedStyle(el).overflowX)) return true;
    }
    return false;
  }
  function blocked() {
    var html = document.documentElement;
    if (html.matches(".mp-pr-hold,.sheet-open,.mp-kb,.mpd-is-menu,.fm-lock,.mp-noscroll") || document.body.classList.contains("sheet-open")) return true;
    var selection = window.getSelection && getSelection();
    if (selection && !selection.isCollapsed) return true;
    return Array.from(document.querySelectorAll(MODAL)).some(function (el) { return el.getClientRects().length > 0; });
  }
  function movers(p) {
    // Only move content; no fixed/anchored nav, chat composer, or Globe search rail.
    if (p.id === "shop") return Array.from(p.querySelectorAll("#shop-grid"));
    if (p.id === "cart") return Array.from(p.children);
    if (p.id === "product") return Array.from(p.querySelectorAll("#product-view > .article-card"));
    if (p.id === "journal") {
      var main = p.querySelector("#chat");
      if (!main) return [];
      var good = Array.from(main.querySelectorAll(".dmx-inbox,.chat-msgs")).filter(function (el) { return el.getClientRects().length; });
      if (good.length) return good;
      return Array.from(main.children).filter(function (el) { return !el.matches(".chat-head,.chat-inputrow,.dmx-pill,.dmx-room-nav,.dmx-pane,.chat-typing,.chat-attach") && getComputedStyle(el).position !== "fixed"; });
    }
    var feed = p.querySelector(".fd-pull-body");
    if (feed) return [feed];
    var inner = p.querySelector("#feed-root > .fd") || p.querySelector("#feed-root");
    return inner ? Array.from(inner.children).filter(function (el) {
      return !el.matches(".gl-nav,.fd-thread-head,.fd-thbar,.fd-rbar") && !/^(fixed|sticky)$/.test(getComputedStyle(el).position);
    }) : [];
  }
  function animate(el, from, to, opacity, ms, fill) {
    if (!el.animate) return;
    var frames = [{translate:from+"px 0"},{translate:to+"px 0"}];
    if (opacity) { frames[0].opacity = opacity[0]; frames[1].opacity = opacity[1]; }
    var anim = el.animate(frames,{duration:ms,easing:EASE,fill:fill || "none"});
    effects.push(anim);
    anim.onfinish = function () {
      if (fill) return;
      var i = effects.indexOf(anim); if (i >= 0) effects.splice(i,1);
    };
  }
  function clearEffects() { effects.splice(0).forEach(function (a) { a.cancel(); }); }
  function detach(st) {
    clearTimeout(watchdog);
    if (frame) cancelAnimationFrame(frame); frame = 0;
    if (!st) return;
    st.target.removeEventListener("touchmove", move);
    st.target.removeEventListener("touchend", end);
    st.target.removeEventListener("touchcancel", cancel);
  }
  function clearDrag(st) {
    if (st && st.movers) st.movers.forEach(function (m) { m.el.style.translate = m.original; });
  }
  function abandon() {
    clearTimeout(pending); pending = 0;
    detach(active); clearDrag(active); active = null; clearEffects();
  }
  function settle(st) {
    clearDrag(st);
    if (!st || RM.matches || !st.movers) return;
    st.movers.forEach(function (m) { animate(m.el, st.x, 0, null, 180); });
  }
  function kickWatch() {
    clearTimeout(watchdog);
    // A feed redraw or native interruption may swallow touchend. Never turn
    // a missing touchend into a route change; simply settle in place.
    watchdog = setTimeout(cancel, 900);
  }
  function paint(st) {
    frame = 0;
    if (active !== st || !st.movers || RM.matches) return;
    st.movers.forEach(function (m) { m.el.style.translate = st.x + "px 0"; });
  }
  document.addEventListener("touchstart", function (e) {
    if (active || pending) { abandon(); return; }
    if (e.defaultPrevented || e.touches.length !== 1 || blocked()) return;
    var t = e.touches[0], el = e.target;
    if (!page.contains(el) && el !== document.body && el !== document.documentElement) return;
    if (edge(t.clientX) || !el.closest || el.closest(SKIP) || hScroll(el)) return;
    var p = panel(); if (!p) return;
    var current = route(p), list = tabs(current), i = list.findIndex(function (b) { return b.dataset.view === current; });
    if (i < 0) return;
    clearEffects();
    var now = performance.now();
    active = { p:p,pageKey:key(p),detail:subpage(p),list:list,i:i,target:el,id:t.identifier,start:t.clientX,y:t.clientY,last:t.clientX,at:now,velocity:0,dx:0,x:0,locked:false,movers:null };
    // The touched node can still receive the end of the gesture if a feed
    // refresh removes it from the page before the finger lifts.
    el.addEventListener("touchmove",move,{passive:false});
    el.addEventListener("touchend",end,{passive:true});
    el.addEventListener("touchcancel",cancel,{passive:true});
    kickWatch();
  },{capture:true,passive:true});
  function move(e) {
    var st = active;
    if (!st || e._mpPageMove) return;
    e._mpPageMove = true;
    var t = e.touches[0];
    if (e.touches.length !== 1 || t.identifier !== st.id || panel() !== st.p || key(st.p) !== st.pageKey) { cancel(); return; }
    var dx = t.clientX - st.start, dy = t.clientY - st.y;
    if (!st.locked) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.45) { cancel(); return; }
      st.locked = true;
      if (!RM.matches) st.movers = movers(st.p).map(function (el) { return {el:el,original:el.style.translate}; });
    }
    if (e.cancelable) e.preventDefault();
    var now = performance.now();
    if (t.clientX !== st.last) {
      st.velocity = (t.clientX - st.last) / Math.max(8, now - st.at);
      st.at = now; st.last = t.clientX;
    }
    st.dx = dx;
    var boundary = (dx > 0 && st.i === 0 && !st.detail) || (dx < 0 && st.i === st.list.length - 1);
    st.x = Math.sign(dx) * (boundary ? Math.min(25, Math.abs(dx)*.16) : Math.min(106,Math.abs(dx)*.68));
    if (!frame && !RM.matches) frame = requestAnimationFrame(function () { paint(st); });
    kickWatch();
  }
  function end(e) {
    var st = active;
    if (!st || !Array.from(e.changedTouches).some(function (t) { return t.identifier === st.id; })) return;
    detach(st); active = null;
    var dir = st.dx < 0 ? 1 : -1, back = dir < 0 && st.detail, target = st.list[st.i + dir];
    var width = document.documentElement.clientWidth;
    var flick = performance.now() - st.at < 95 && Math.abs(st.velocity) > .44 && Math.sign(st.velocity) === Math.sign(st.dx);
    if (!st.locked || (!back && !target) || panel() !== st.p || key(st.p) !== st.pageKey || (Math.abs(st.dx) < width*.26 && !(Math.abs(st.dx) >= 32 && flick))) { settle(st); return; }
    function commit() {
      pending = 0;
      clearDrag(st); clearEffects();
      if (panel() !== st.p || key(st.p) !== st.pageKey || blocked()) return;
      if (back) {
        if (!backOne(st.p, st.detail)) return; // the destination's Back animation takes over
      } else {
        if (!tabs(route(st.p)).includes(target)) return;
        target.click();
      }
      var next = panel();
      if (next && (next !== st.p || back) && !RM.matches) movers(next).forEach(function (el) {
        animate(el,dir*Math.min(70,width*.17),0,[.68,1],220);
      });
    }
    if (RM.matches || !st.movers || !st.movers.length) { commit(); return; }
    var endX = -dir*Math.max(Math.abs(st.x)+14,Math.min(126,width*.30));
    st.movers.forEach(function (m) {
      m.el.style.translate = m.original;
      animate(m.el,st.x,endX,[1,.63],85,"both");
    });
    pending = setTimeout(commit,85);
  }
  function cancel() {
    var st = active;
    detach(st); active = null; settle(st);
  }
  page.addEventListener("touchmove",move,{passive:false});
  page.addEventListener("touchend",end,{passive:true});
  page.addEventListener("touchcancel",cancel,{passive:true});
  nav.addEventListener("click",function () { if (active || pending) abandon(); },true);
  document.addEventListener("visibilitychange",function () { if (document.hidden) abandon(); });
  window.addEventListener("hashchange",abandon);
  window.addEventListener("resize",abandon);
})();
