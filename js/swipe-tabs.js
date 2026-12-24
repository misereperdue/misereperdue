/* Interior swipes step through local tabs before moving to another page. Rightward
   swipes leave a subpage first. Browser edge gestures and fixed chrome stay put. */
(function () {
  "use strict";
  var standalone = navigator.standalone || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
  var page = document.querySelector("main.page"), nav = document.getElementById("nav");
  if (!page || !nav) return;
  var RM = matchMedia("(prefers-reduced-motion: reduce)");
  // A page swipe may start on the inbox filter rail or blank transcript space.
  // Message bubbles reserve their interior for their own directional actions.
  // Links, media and message actions retain their own gesture handling.
  var SKIP = "input,textarea,select,[contenteditable]:not([contenteditable=false]),canvas,video,audio,iframe,[role=slider],.chat-bubble,.chat-photo-card,.grim-dm-image-card,.chat-photo-stacked,.chat-avatar-click,.chat-reply-quote,.chat-mention,.chat-msg a,.chat-msg button,.no-swipe,[data-noswipe],[data-social-stack],.mp-notice-picker,.gl-nav,[role=tablist],.dash-tabs,.chat-tabs,.dmx-head,.dmx-room-nav,.carousel,.fd-car-deck,.fd-v-strip,.vip-3d,.vipc,.fd-rbar,.chat-inputrow,.chat-plus-menu";
  var MODAL = "dialog[open],[aria-modal=true]:not([hidden]),.sheet.open,.sheet.on,.modal.open,.modal.on,#mp-dock.is-profile-bar,.fm-scrim,.chat-zoom,.chat-react-layer";
  var EASE = "cubic-bezier(.22,.72,.24,1)";
  var active = null, swiping = false, frame = 0, watchdog = 0, effects = [];
  if (standalone) document.documentElement.classList.add("mp-page-swipe");

  function edge(x) { return x <= 18 || x >= document.documentElement.clientWidth - 18; }
  function conversation() {
    return page.querySelector("#journal.on #chat:is(.dmx-thread,.dmx-room)");
  }
  function globePost() { return page.querySelector("#forum.on #feed-root > .fd-detail:not([inert])"); }
  // Reserve the installed app's left edge for conversation and post Back. Other
  // panels retain the existing gutter and Safari keeps its native gesture.
  document.addEventListener("touchstart", function (e) {
    if (e.touches[0]?.clientX <= 18 && (conversation() || globePost())) return;
    if (standalone && e.touches.length === 1 && edge(e.touches[0].clientX) && e.cancelable) e.preventDefault();
  }, {capture:true, passive:false});
  function panel() { return page.querySelector(":scope > .panel.on"); }
  function route(p) { return p.id === "product" ? "shop" : p.id; }
  function subpage(p) {
    if (p.id === "product") return "product";
    if (p.id === "journal") {
      var c = p.querySelector("#chat:is(.dmx-room,.dmx-thread)");
      if (c) return c.classList.contains("dmx-room") ? "room" : "dm";
    }
    if (p.id === "forum" && /^#(?:globe|thread)\/.+/.test(location.hash) && !/^#globe\/(?:following|saved)\/?$/.test(location.hash)) return "feed";
    return "";
  }
  function localTabs(p, detail) {
    if (detail) return [];
    if (p.id === "journal") return Array.from(p.querySelectorAll(".dmx-inbox-filters button[data-filter]"));
    if (p.id === "forum") return Array.from(p.querySelectorAll(".fd-tabview .fd-tabs button[role=tab]"));
    return [];
  }
  function selected(btn) {
    return btn.matches('[aria-pressed="true"],[aria-selected="true"]');
  }
  function key(p) {
    var detail = subpage(p);
    var local = localTabs(p, detail), index = local.findIndex(selected);
    return location.hash + "|" + detail + "|" + index + (detail === "dm" ? "|" + (window.MPDM?.target?.() || "") : "");
  }
  function destination(st, dir) {
    if (dir < 0 && st.detail) return {back:true};
    var local = localTabs(st.p, st.detail), i = local.findIndex(selected);
    var button = i >= 0 && local[i + dir];
    if (button && !button.disabled) return {button:button, local:true};
    var tab = st.list[st.i + dir];
    return tab && tabs(route(st.p)).includes(tab) ? {button:tab} : null;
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
  function blocked(chatBack) {
    var html = document.documentElement;
    if (html.matches(".mp-pr-hold,.sheet-open,.mpd-is-menu,.fm-lock,.mp-noscroll") || document.body.classList.contains("sheet-open")) return true;
    if (!chatBack && html.classList.contains("mp-kb")) return true;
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
      var good = Array.from(main.querySelectorAll(".dmx-inbox:not([inert]) .dmx-inbox-rows,.chat-msgs")).filter(function (el) { return el.getClientRects().length; });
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
  function animate(el, from, opacity, ms, ease) {
    if (!el.animate) return;
    var frames = [{translate:from+"px 0"},{translate:"0px 0"}];
    if (opacity !== null) { frames[0].opacity = opacity; frames[1].opacity = 1; }
    var anim = el.animate(frames,{duration:ms,easing:ease || EASE});
    effects.push(anim);
    anim.onfinish = anim.oncancel = function () {
      var i = effects.indexOf(anim); if (i >= 0) effects.splice(i,1);
    };
    return anim;
  }
  var globeFlight = null;
  function prepareGlobe(p) {
    if (!p || RM.matches || document.hidden) return null;
    if (globeFlight?.panel === p) return globeFlight;
    globeFlight?.finish();
    // Stage the cheap material before the first visible paint, not partway
    // through the glide. The original tint, border and shadow never move.
    p.classList.add("mp-globe-flight");
    var token = {panel:p,finish:function () {
      if (globeFlight !== token) return;
      clearTimeout(token.watch);
      globeFlight = null;
      p.classList.remove("mp-globe-flight");
    }};
    globeFlight = token;
    token.watch = setTimeout(token.finish, 550);
    return token;
  }
  function visibleFeedMovers(body) {
    var v = window.visualViewport, top = (v?.offsetTop || 0) - 32;
    var bottom = top + (v?.height || window.innerHeight) + 64, nodes = [];
    function visible(el) {
      var r = el.getBoundingClientRect();
      if (r.height && r.bottom > top && r.top < bottom) nodes.push(el);
    }
    for (var child = body.firstElementChild; child; child = child.nextElementSibling) {
      if (!child.classList.contains("fd-list")) { visible(child); continue; }
      // The list is in vertical DOM order. Find the first visible row without
      // reading the geometry of an entire paginated feed on entry.
      var rows = child.children, lo = 0, hi = rows.length;
      while (lo < hi) {
        var mid = (lo + hi) >>> 1;
        if (rows[mid].getBoundingClientRect().bottom <= top) lo = mid + 1;
        else hi = mid;
      }
      for (var i = lo; i < rows.length; i++) {
        var r = rows[i].getBoundingClientRect();
        if (r.top >= bottom) break;
        if (r.height && r.bottom > top) nodes.push(rows[i]);
      }
    }
    return nodes;
  }
  function enter(p, from, velocity, routeEntry) {
    if (RM.matches || document.hidden) return;
    // Carry the flick into the destination, then let it settle without an
    // intermediate, almost-blank page. Only the content pieces move.
    var duration = velocity > .7 ? 255 : 300;
    var targets = movers(p);
    // A single translated/translucent feed can promote every loaded photo
    // and video at once. On tab entry keep the same easing and distance, but
    // move only the visible pieces, leaving the fixed Globe controls alone.
    var token = null;
    if (routeEntry && p.id === "forum") {
      token = prepareGlobe(p);
      var body = targets[0];
      // Keep the cold skeleton attached to its parent animation if real
      // posts replace it while the transition is still running.
      if (body?.classList.contains("fd-pull-body") && body.querySelector(".fd-post")) targets = visibleFeedMovers(body);
    }
    // Globe's tall, photo-led cards don't need a translucent group layer
    // over their own glass controls. Translate in one pass, at the same pace.
    var motions = targets.map(function (el) {
      return animate(el,from,token ? null : .82,duration,"cubic-bezier(.16,.70,.24,1)");
    }).filter(Boolean);
    if (token) Promise.allSettled(motions.map(function (a) { return a.finished; })).then(token.finish);
  }
  function clearEffects() {
    effects.splice(0).forEach(function (a) { a.cancel(); });
    globeFlight?.finish();
  }
  function detach(st) {
    clearTimeout(watchdog);
    if (frame) cancelAnimationFrame(frame); frame = 0;
    if (!st) return;
    st.releaseMotion?.();
    st.target.removeEventListener("touchmove", move);
    st.target.removeEventListener("touchend", end);
    st.target.removeEventListener("touchcancel", cancel);
  }
  function clearDrag(st) {
    if (st && st.movers) st.movers.forEach(function (m) { m.el.style.translate = m.original; });
  }
  function abandon() {
    detach(active); clearDrag(active); active = null; clearEffects();
  }
  function settle(st) {
    clearDrag(st);
    if (!st || RM.matches || !st.movers) return;
    st.movers.forEach(function (m) { animate(m.el, st.x, st.timelineRows ? null : 1, 220); });
  }
  function kickWatch() {
    clearTimeout(watchdog);
    // A feed redraw or native interruption may swallow touchend. Never turn
    // a missing touchend into a route change; simply settle in place.
    watchdog = setTimeout(cancel, 900);
  }
  function paint(st) {
    frame = 0;
    if (active !== st || RM.matches) return;
    if (key(st.p) !== st.pageKey) { cancel(); return; }
    if (!st.movers) return;
    st.movers.forEach(function (m) { m.el.style.translate = st.x + "px 0"; });
  }
  document.addEventListener("touchstart", function (e) {
    if (active) { abandon(); return; }
    if (e.defaultPrevented || e.touches.length !== 1) return;
    var t = e.touches[0], el = e.target;
    if (!page.contains(el) && el !== document.body && el !== document.documentElement) return;
    var p = panel(); if (!p) return;
    var detail = subpage(p), chatBack = detail === "room" || detail === "dm";
    if (blocked(chatBack)) return;
    var fromEdge = standalone && (chatBack || detail === "feed" && globePost()) && t.clientX <= 18;
    if (!el.closest || (!fromEdge && (edge(t.clientX) || el.closest(SKIP) || hScroll(el)))) return;
    if (fromEdge && el.closest(".chat-inputrow,input,textarea,[contenteditable=true]")) return;
    var current = route(p), list = tabs(current), i = list.findIndex(function (b) { return b.dataset.view === current; });
    if (i < 0) return;
    if (fromEdge && e.cancelable) e.preventDefault();
    clearEffects();
    var now = performance.now();
    active = { backOnly:fromEdge || (chatBack && document.documentElement.classList.contains("mp-kb")),p:p,hash:location.hash,pageKey:key(p),detail:detail,list:list,i:i,target:el,id:t.identifier,start:t.clientX,y:t.clientY,last:t.clientX,at:now,velocity:0,dx:0,x:0,locked:false,movers:null };
    // The touched node can still receive the end of the gesture if a feed
    // refresh removes it from the page before the finger lifts.
    el.addEventListener("touchmove",move,{passive:false});
    el.addEventListener("touchend",end,{passive:true});
    el.addEventListener("touchcancel",cancel,{passive:true});
    kickWatch();
  },{capture:true,passive:false});
  function move(e) {
    var st = active;
    if (!st || e._mpPageMove) return;
    if (e._mpMessageSwipe) { cancel(); return; }
    e._mpPageMove = true;
    var t = e.touches[0];
    // The live route is checked once per animation frame and again on release.
    // Don't walk the panel and tab DOM for every coalesced finger sample.
    if (e.touches.length !== 1 || t.identifier !== st.id || !st.p.classList.contains("on") || location.hash !== st.hash) { cancel(); return; }
    var dx = t.clientX - st.start, dy = t.clientY - st.y;
    if (!st.locked) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.45) { cancel(); return; }
      if (st.backOnly && dx < 0) {cancel();return;}
      st.locked = true;
      if (!RM.matches) st.releaseMotion = window.MPMotion?.hold();
      st.canNext = !!destination(st, 1);
      st.canPrev = !!destination(st, -1);
      if (!RM.matches) {
        if (st.detail === "room" || st.detail === "dm")
          st.timelineRows = window.MPDM?.visibleTimelineRows?.(st.p.querySelector("#chat .chat-msgs"));
        st.movers = (st.timelineRows || movers(st.p)).map(function (el) { return {el:el,original:el.style.translate}; });
      }
    }
    if (e.cancelable) e.preventDefault();
    var now = performance.now();
    if (t.clientX !== st.last) {
      st.velocity = (t.clientX - st.last) / Math.max(8, now - st.at);
      st.at = now; st.last = t.clientX;
    }
    st.dx = dx;
    var boundary = dx < 0 ? !st.canNext : !st.canPrev;
    st.x = Math.sign(dx) * (boundary ? Math.min(25, Math.abs(dx)*.16) : Math.min(106,Math.abs(dx)*.68));
    if (!frame && !RM.matches) frame = requestAnimationFrame(function () { paint(st); });
    kickWatch();
  }
  function end(e) {
    var st = active;
    if (st && e._mpMessageSwipe) { cancel(); return; }
    if (!st || !Array.from(e.changedTouches).some(function (t) { return t.identifier === st.id; })) return;
    detach(st); active = null;
    var dir = st.dx < 0 ? 1 : -1, target = destination(st, dir);
    var width = document.documentElement.clientWidth;
    // Chat commonly leaves less horizontal travel beside bubbles and on the filter rail.
    var threshold = st.p.id === "journal" ? Math.max(55,Math.min(80,width*.18)) : width*.26;
    var flick = performance.now() - st.at < 95 && Math.abs(st.velocity) > .44 && Math.sign(st.velocity) === Math.sign(st.dx);
    if (!st.locked || !target || panel() !== st.p || key(st.p) !== st.pageKey || (Math.abs(st.dx) < threshold && !(Math.abs(st.dx) >= 32 && flick))) { settle(st); return; }
    if ((st.backOnly && !target.back) || blocked(target.back && (st.detail==="room" || st.detail==="dm"))) { settle(st); return; }
    if (target.back && (st.detail === "room" || st.detail === "dm") && !RM.matches && window.MPDM?.finishSwipeBack?.(st.timelineRows)) {
      clearDrag(st); clearEffects();
      return;
    }
    if (target.back && st.detail==="feed" && st.p.querySelector("#feed-root > .fd-detail:not([inert])") && !RM.matches) {
      // history.back is asynchronous. Preserve the last rendered offset
      // until the feed takes over, even if the pop takes another frame.
      clearEffects();
      backOne(st.p,st.detail);
      setTimeout(function(){clearDrag(st);},650);
      return;
    }
    clearDrag(st); clearEffects();
    swiping = true;
    try {
      if (target.back) {
        if (!backOne(st.p, st.detail)) return; // use the matching nested Back animation
      } else {
        target.button.click();
      }
      var next = panel(), velocity = flick ? Math.abs(st.velocity) : 0;
      if (next && (next !== st.p || target.back || target.local)) {
        var distance = target.local ? Math.min(62, 26 + Math.abs(st.x)*.38) : Math.min(132,width*.34,56+Math.abs(st.x)*.52+velocity*18);
        enter(next,dir*distance,velocity,!target.local && !target.back);
      }
    } finally { swiping = false; }
  }

  function cancel() {
    var st = active;
    detach(st); active = null; settle(st);
  }
  page.addEventListener("touchmove",move,{passive:false});
  page.addEventListener("touchend",end,{passive:true});
  page.addEventListener("touchcancel",cancel,{passive:true});
  nav.addEventListener("click",function (e) {
    var before = panel(), button = e.target.closest("button[data-view]:not(#post-btn)");
    if (!before || !button || route(before) === button.dataset.view || before.id === "product") return;
    if (!swiping) abandon();
    if (button.dataset.view === "forum") prepareGlobe(document.getElementById("forum"));
    if (swiping) return;
    var ordered = tabs(route(before));
    var direction = Math.sign(ordered.indexOf(button) - ordered.findIndex(function (tab) { return tab.dataset.view === route(before); })) || 1;
    requestAnimationFrame(function () {
      var after = panel();
      if (after && after !== before && route(after) === button.dataset.view) enter(after,direction*34,0,true);
    });
  },true);
  // A browser Back fires popstate before the route changes which panel is on.
  // Wait for that synchronous route render, not for a network request. The
  // product and Chats Back buttons own their more specific transitions.
  var historyFrame = 0;
  function reverseFrom(before, onlyIfChanged) {
    if (!before || RM.matches || before.id === "product" || historyFrame) return;
    if (active) abandon();
    if (before.id==="forum" && before.querySelector("#feed-root > .fd-detail:not([inert])") &&
        (onlyIfChanged || /^#globe(?:$|\/(?!p\d+$))/.test(location.hash))) return;
    var oldFeed = before.id === "forum" && before.querySelector("#feed-root > .fd");
    historyFrame = requestAnimationFrame(function () {
      historyFrame = 0;
      var after = panel();
      if (!after || after.id === "product") return;
      if (after.id === "forum" && after.querySelector(".fd-detail[inert]")) return;
      if (onlyIfChanged && after === before && oldFeed && oldFeed === after.querySelector("#feed-root > .fd")) return;
      clearEffects();
      enter(after,-Math.min(78,document.documentElement.clientWidth*.18),0,after !== before);
    });
  }
  window.addEventListener("popstate",function () { reverseFrom(panel(),false); },true);
  // A deep-linked Globe post may have no earlier in-app entry: its Back
  // replaces the hash and paints synchronously, so it has no popstate.
  page.addEventListener("click",function (e) {
    var back = e.target.closest("#forum.on .fd-thback,#forum.on .forum-back");
    if (back) reverseFrom(panel(),true);
  },true);
  document.addEventListener("visibilitychange",function () { if (document.hidden) abandon(); });
  window.addEventListener("hashchange",function () { if (active) abandon(); });
  window.addEventListener("resize",abandon);
})();
