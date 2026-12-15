/* Bottom nav v3 (per dc, from his "nav.mp4" reference): liquid glass shapes that morph between three states.
     tabs : [ Shop · Globe · Chat ] (glass lens on the current page)   [ (bag) ]   [ fm · you ]
     fm   : [ page ]  [ misery fm · live / now playing ]  [ you ]
     me   : [ page ]  [ fm ]  [ you · name · status  (bell) (status) ]
   Every shape is one absolutely positioned element; a state change moves/resizes them (CSS transitions with a
   small spring overshoot) while their labels blur-crossfade, like the reference. The status button grows into
   the status menu. Profile, notifications and other menus still grow out of #mp-dock (profile-cards.js).
   The old #nav buttons stay hidden and remain the navigation path (app.js show(), swipe-tabs). */
(function () {
  "use strict";
  var dock = document.getElementById("mp-dock");
  if (!dock || !document.documentElement.classList.contains("mp-bnav")) return;
  var html = document.documentElement, nav = document.getElementById("nav");
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var q = function (s) { return dock.querySelector(s); };
  var el = { back: q(".nv-back"), tabs: q(".nv-tabs"), bag: q(".nv-tab-bag"), rg: q(".nv-rg"), home: q(".nv-home"), fm: q(".nv-fm"), me: q(".nv-me") };
  var lens = q(".nv-lens"), tabBtns = [].slice.call(dock.querySelectorAll(".nv-tab"));
  var homeIc = q(".nv-home-ic"), fmSub = q(".nv-fm-sub"), fmTag = q(".nv-fm-tag"), fmLive = q(".nv-live"), fmArt = q(".nv-fm-art"), fmIc = q(".nv-fm-ic"), fmEyes = q(".nv-fm-eyes"), fmLogo = q(".nv-fm-logo"), fmName = q(".nv-fm-name"), fmE = null;
  var meAv = q(".mpd-av"), meName = q(".nv-name"), meSt = q(".nv-st"), sBadge = q(".nv-sbadge"), sBtn = q(".nv-sbtn"), bell = q(".nv-bell"), unread = q(".mpd-unread");
  var menu = q(".nv-smenu"), rows = [].slice.call(dock.querySelectorAll(".nv-srow"));
  var onlineB = q(".nv-online"), bagCount = q(".nv-count");
  var scrim = document.getElementById("mpd-scrim");
  var STATUS = { online: "Online", idle: "Idle", dnd: "Do Not Disturb", invisible: "Invisible" };
  /* The pill keeps the shape the user last left it in (tabs / fm / you), across pages and reloads. No per-page rules. */
  var PREF_KEY = "mp-dock-state", pref = "tabs";
  try { pref = localStorage.getItem(PREF_KEY) || "tabs"; } catch (e) {}
  if (pref !== "fm" && pref !== "me") pref = "tabs";
  function hasToken() { try { return !!localStorage.getItem("chat_token"); } catch (e) { return false; } }
  var state = pref === "me" && !hasToken() ? "tabs" : pref, view = "", signedIn = false, onlineN = 0, unreadN = 0, kbLift = 0, away = false, lastBox = "";
  var H = 48, S = 44, G = 6, P = 4, C = 40;

  // Keep the profile slot's geometry while a saved session is being restored.
  function profileSlot() { return signedIn || hasToken(); }

  function panelView() { var p = document.querySelector("main.page > .panel.on"); return p ? p.id : "shop"; }
  function tabOf(v) { return v === "product" ? "shop" : v; }
  function menuOpen() { return dock.classList.contains("is-profile-bar"); }
  function cartCount() { try { return window.MP && MP.cartCount ? MP.cartCount() : 0; } catch (e) { return 0; } }
  function contentBack() {
    var p = document.querySelector("main.page > .panel.on");
    if (!p) return null;
    var list = p.querySelectorAll(".forum-head > .forum-back");
    for (var i = list.length - 1; i >= 0; i--) {
      var head = list[i].parentNode, host = head.parentElement;
      if (host && host.getClientRects().length && !head.closest("[hidden],[aria-hidden=true]")) return list[i];
    }
    return null;
  }

  /* ---------- layout: every shape's box for the current state ---------- */
  /* Nav rebuild (per dc, #466): shapes move with a GPU transform (no left/top animation, no relayout per frame); only
     the shape that changes size animates width/height. One curve and one timing for every shape (CSS). */
  function box(e, x, y, w, h, r, show) {
    var s = e.style;
    s.left = "0px"; s.top = "0px";
    s.transform = "translate3d(" + x + "px," + y + "px,0)";
    if (s.width !== w + "px") s.width = w + "px";
    if (s.height !== h + "px") { s.height = h + "px"; s.setProperty("--h", h + "px"); }
    s.borderRadius = (r == null ? h / 2 : r) + "px";
    e.classList.toggle("nv-off", !show);
    e.inert = !show;
  }
  /* the width you can actually see: on iPhone, anything poking past the right edge widens innerWidth, and the dock
     and every sheet that grows out of it came out too wide on the right (per dc, Dec 4) */
  function viewW() {
    var w = window.innerWidth, c = document.documentElement.clientWidth, v = window.visualViewport && visualViewport.width;
    if (c && c < w) w = c;
    if (v && v < w) w = v;
    return w;
  }
  function layout() {
    /* 88% of the screen width (per dc), the same as the chat bar under it. Under 90% matters in Safari: Safari 26
       treats a fixed element spanning 90%+ of the width at the bottom edge as a toolbar bar and fills the area
       behind its URL bar with a flat colour. */
    var W = Math.min(Math.floor(viewW() * 0.88), 430), y = (H - S) / 2;
    dock.style.width = W + "px";
    /* Keep width in sync while a sheet is open so the reverse morph does not jump after a resize. */
    if (menuOpen()) return;
    dock.style.height = H + "px";
    var hasBack = !el.back.hidden, showMe = profileSlot(), rgW = showMe ? P + C + P + C + P : P + C + P;
    dock.setAttribute("data-state", state);
    if (state === "me" && !showMe) { state = "tabs"; dock.setAttribute("data-state", state); }
    if (state === "tabs") {
      var x = 0;
      box(el.back, 0, 0, H, H, null, hasBack); if (hasBack) x = H + G;
      var right = W - rgW - G;
      box(el.tabs, x, 0, right - x, H, null, true);
      box(el.rg, W - rgW, 0, rgW, H, null, true);
      box(el.fm, W - rgW + P, P, C, C, null, true);
      box(el.me, showMe ? W - rgW + P + C + P : W - rgW + P, P, C, C, null, showMe);
      box(el.home, x, y, S, S, null, false);
    } else {
      box(el.back, 0, y, S, S, null, false);
      box(el.home, 0, y, S, S, null, true);
      box(el.tabs, 0, y, S, S, null, false);
      if (state === "fm") {
        box(el.fm, S + G, y, showMe ? W - 2 * S - 2 * G : W - S - 2 * G, S, null, true);
        box(el.me, W - S, y, S, S, null, showMe);
        box(el.rg, W - S, y, S, S, null, false);
      } else {
        box(el.fm, S + G, y, S, S, null, true);
        box(el.me, 2 * S + 2 * G, y, W - 2 * S - 2 * G, S, null, true);
        box(el.rg, W - S, y, S, S, null, false);
      }
    }
    el.me.inert = !signedIn;
    el.me.setAttribute("aria-hidden", signedIn ? "false" : "true");
    if (signedIn) el.me.removeAttribute("tabindex"); else el.me.setAttribute("tabindex", "-1");
    // fm/you sit inside the right group in tabs (no glass of their own), and are glass shapes otherwise
    [el.fm, el.me].forEach(function (e) { e.classList.toggle("nv-glass", state !== "tabs"); e.classList.toggle("nv-wide", e === (state === "fm" ? el.fm : state === "me" ? el.me : null)); });
    seat();
    lastBox = state + W + (signedIn ? "i" : "o");
    place();
  }

  /* Animate only the selected pill’s transform; a normal tap does no per-frame layout work.
     A drag still follows the finger using positions measured once when the drag starts. */
  var lensAnimation = null, drag = null, swallowClick = 0;
  function tabButtons() { return tabBtns.filter(function (b) { return !b.hidden; }); }
  function seat(from) {
    if (lensAnimation) { lensAnimation.cancel(); lensAnimation = null; }
    var tabs = tabButtons(), index = tabs.findIndex(function (b) { return b.classList.contains("on"); }), style = lens.style;
    style.transform = "";
    if (index < 0) { style.opacity = "0"; return; }
    style.opacity = "";
    style.left = "calc(3px + (100% - 6px) * " + index + " / " + tabs.length + ")";
    style.width = "calc((100% - 6px) / " + tabs.length + ")";
    style.top = "3px"; style.height = "calc(100% - 6px)";
    if (!from || !from.width || RM.matches || !lens.animate || state !== "tabs" || !dock.classList.contains("is-ready")) return;
    var to = lens.getBoundingClientRect();
    if (!to.width) return;
    var dx = from.left + from.width / 2 - to.left - to.width / 2, sx = from.width / to.width;
    if (Math.abs(dx) < .5 && Math.abs(sx - 1) < .01) return;
    // A short release settles quickly. Longer jumps glide and stretch in transit.
    var travel = Math.min(1, Math.abs(dx) / to.width);
    var duration = 180 + 150 * travel;
    var anim = lensAnimation = lens.animate([
      { transform: "translate3d(" + dx + "px,0,0) scaleX(" + sx + ")" },
      { transform: "translate3d(" + dx * .48 + "px,0,0) scaleX(" + (1 + .09 * travel) + ")", offset:.52 },
      { transform: "none" }
    ], {duration:duration,easing:"cubic-bezier(.22,.72,.26,1)"});
    anim.onfinish = function () { if (lensAnimation === anim) lensAnimation = null; };
  }
  el.tabs.addEventListener("pointerdown", function (e) {
    if (state !== "tabs" || e.button > 0 || RM.matches || drag) return;
    var t = e.target.closest(".nv-tab");
    if (!t || t.hidden) return;
    drag = {id:e.pointerId, x0:e.clientX, t:t, moved:false};
    try { el.tabs.setPointerCapture(e.pointerId); } catch (_) {}
  });
  el.tabs.addEventListener("pointermove", function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    var dx = e.clientX - drag.x0;
    if (!drag.moved) {
      if (Math.abs(dx) < 5) return;
      var old = lens.getBoundingClientRect(), bar = el.tabs.getBoundingClientRect();
      var bounds = {left:bar.left + 3, right:bar.right - 3};
      drag.positions = tabButtons().map(function (button) {
        var rect = button.getBoundingClientRect(); return {button:button,x:rect.left + rect.width / 2};
      });
      seat();
      drag.base = lens.getBoundingClientRect().left;
      drag.start = old.left - drag.base;
      drag.low = bounds.left - drag.base;
      drag.high = bounds.right - old.width - drag.base;
      drag.moved = true;
    }
    lens.style.transform = "translate3d(" + Math.max(drag.low, Math.min(drag.high, drag.start + dx)) + "px,0,0)";
  });
  function endPress(e, cancel) {
    if (!drag || drag.id !== e.pointerId) return;
    var d = drag; drag = null;
    swallowClick = Date.now() + 450;
    var from = d.moved ? lens.getBoundingClientRect() : null, t = d.t;
    if (d.moved) {
      var distance = Infinity;
      d.positions.forEach(function (point) {
        var diff = Math.abs(point.x - e.clientX);
        if (diff < distance) { t = point.button; distance = diff; }
      });
    }
    if (cancel || !t) { if (from) seat(from); return; }
    if (!go(t.getAttribute("data-view")) && d.moved) seat(from);
  }
  el.tabs.addEventListener("pointerup", function (e) { endPress(e, false); });
  el.tabs.addEventListener("pointercancel", function (e) { endPress(e, true); });
  el.tabs.addEventListener("lostpointercapture", function (e) { endPress(e, true); });
  window.addEventListener("pointerup", function (e) { if (drag) endPress(e, false); }, true);
  window.addEventListener("pointercancel", function (e) { if (drag) endPress(e, true); }, true);

  /* ---------- page state ---------- */
  /* sync runs for page, back-button, bag and sign-in changes. It does no work when nothing it shows has
     changed: it used to run (and force a layout) on every DOM change in the page, dozens of times per page
     switch, mid-animation. */
  var lastSig = "", needBack = true;
  function sync() {
    var v = panelView(), changed = v !== view, tv = tabOf(v), prev = null;
    var from = changed && state === "tabs" && view && tabOf(view) !== tv && !RM.matches ? lens.getBoundingClientRect() : null;
    tabBtns.forEach(function (b) { if (b.classList.contains("on")) prev = b; });
    view = v;
    if (changed) {
      html.setAttribute("data-mpd-view", v);
      needBack = true;
      tabBtns.forEach(function (b) {
        var on = b.getAttribute("data-view") === tv;
        b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
        if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
      });
    }
    var cur = tabBtns.filter(function (b) { return b.classList.contains("on"); })[0] || tabBtns[0];
    var ic = cur.querySelector("svg");
    if (ic && homeIc._v !== tv) { homeIc._v = tv; homeIc.innerHTML = ic.outerHTML; }
    el.home.setAttribute("aria-label", (cur.getAttribute("aria-label") || "Pages") + ". Show pages");
    var n = cartCount();
    el.bag.hidden = !(n > 0);
    var label = n > 99 ? "99+" : String(n);
    if (bagCount.textContent !== label) {
      bagCount.textContent = label;
      if (n && bagCount.animate && !RM.matches) bagCount.animate([{ transform: "scale(.82)", opacity: .6 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.32,.72,0,1)" });
    }
    el.bag.setAttribute("aria-label", "Bag, " + n + (n === 1 ? " item" : " items"));
    if (needBack) { needBack = false; el.back.hidden = !contentBack(); }
    onlineB.hidden = true;
    var sig = [state, el.back.hidden, el.bag.hidden, signedIn, profileSlot(), viewW()].join("|");
    if (changed || sig !== lastSig) { lastSig = sig; layout(); }
    if (from && cur !== prev) seat(from);
  }
  var syncFrame = 0;
  function soon() { if (!syncFrame) syncFrame = requestAnimationFrame(function () { syncFrame = 0; sync(); }); }

  function go(v) {
    var b = nav && nav.querySelector('button[data-view="' + v + '"]');
    if (v === panelView() && v !== "product") {
      if (v === "journal" && signedIn && window.MPOnlineList) return void MPOnlineList();
      return void window.scrollTo({ top: v === "journal" ? document.documentElement.scrollHeight : 0, behavior: RM.matches ? "auto" : "smooth" });
    }
    if (b) b.click(); else if (window.MPNav) MPNav.show(v);
    sync();
    return true;
  }

  /* ---------- states ---------- */
  function setState(s) {
    if (state === s || menuOpen()) return;
    closeMenu(true);
    state = s; pref = s;
    try { localStorage.setItem(PREF_KEY, s); } catch (e) {}
    window.haptic && haptic(6);
    layout();
    fmPaint();
  }

  /* ---------- you: avatar mirrors the chat header's, plus status ---------- */
  var PERSON = meAv.innerHTML;
  function srcMe() { return document.querySelector("#journal .chat-head .chat-me") || document.querySelector("#forum .chat-head .chat-me"); }
  function myStatus() { return window.MPStatus ? MPStatus.mine() : "online"; }
  function paintStatus() {
    var st = myStatus();
    [sBadge, sBtn.querySelector(".nv-sico")].forEach(function (i) { i.className = i.className.replace(/nv-s-\w+/g, "").trim() + " nv-s-" + st; });
    meSt.textContent = STATUS[st] || "Online";
    sBtn.setAttribute("aria-label", "Status: " + (STATUS[st] || "Online"));
    sBtn.className = sBtn.className.replace(/nv-sb-\w+/g, "").trim() + " nv-sb-" + st;
    rows.forEach(function (r) { var on = r.getAttribute("data-s") === st; r.classList.toggle("is-on", on); r.setAttribute("aria-checked", on ? "true" : "false"); });
  }
  var paintedProfileSlot = null;
  function avatar() {
    var src = srcMe(), user = window.MPAuthUser || (window.MPChat && MPChat.getMe && MPChat.getMe());
    var was = signedIn;
    signedIn = !!(user && src);
    dock.classList.toggle("is-signed-in", signedIn);
    bell.hidden = !signedIn; sBtn.hidden = !signedIn; sBadge.hidden = !signedIn;
    el.me.setAttribute("aria-label", signedIn ? "You" : "Sign in");
    meName.textContent = signedIn && user ? String(user.username || "").toLowerCase() : "Sign in";
    if (signedIn) {
      var face = src.querySelector(".chat-avatar-wrap") || src.firstElementChild;
      var key = face ? [].map.call(face.querySelectorAll("img"), function (i) { return i.getAttribute("src"); }).join("|") + "#" + face.textContent + "#" + face.className + "#" + face.querySelectorAll("*").length : "";
      if (key && meAv._key !== key) {
        meAv._key = key;
        var c = face.cloneNode(true);
        c.removeAttribute("id");
        [].forEach.call(c.querySelectorAll("[id]"), function (n) { n.removeAttribute("id"); });
        /* no badge on the nav pill (per dc): the avatar shows only the status dot */
        c.querySelectorAll(".chat-badge,.chat-badge-kitty,.chat-badge-mask,.chat-verified").forEach(function (n) { n.remove(); });
        meAv.replaceChildren(c);
      }
      window.MPPwDock && MPPwDock(); // hat, Sphere and other avatar powers on the nav avatar
    } else if (meAv._key !== "") { meAv._key = ""; meAv.innerHTML = PERSON; if (state === "me" && !profileSlot()) state = "tabs"; }
    unread.hidden = true;
    paintStatus();
    if (was !== signedIn) { if (!menuOpen() && signedIn && pref === "me" && state !== "me") state = "me"; fmPaint(); }
    var slot = profileSlot();
    if (was !== signedIn || slot !== paintedProfileSlot) { paintedProfileSlot = slot; sync(); }
  }
  var avFrame = 0;
  function avSoon() { if (!avFrame) avFrame = requestAnimationFrame(function () { avFrame = 0; avatar(); }); }

  /* ---------- misery fm bubble ---------- */
  function fmPaint() {
    var F = window.MPFM, st = F && F.menuStatus ? F.menuStatus() : null, live = !!(st && st.live);
    var c = live && F._calc ? F._calc() : null, tr = c && c.tr, n = (F && F.state && F.state() && F.state().listeners) || 0;
    var src = (tr && tr.art && F.artUrl) ? F.artUrl(tr) : "";
    /* live: the song (with its E tag) over the artist; off air it is just the OFF AIR tag, centred (per dc, Dec 3) */
    var name = live ? (tr && tr.title) || "misery fm" : "", sub = live ? (tr && tr.artist) || "misery fm" : "";
    if (fmName && fmName.textContent !== name) fmName.textContent = name;
    if (fmName && !fmE) { fmE = document.createElement("span"); fmE.className = "fm-e nv-fm-e"; /* the explicit icon used across the site */ fmE.setAttribute("role", "img"); fmE.setAttribute("aria-label", "Explicit"); fmE.textContent = "E"; fmName.insertAdjacentElement("afterend", fmE); }
    if (fmE) fmE.hidden = !(live && tr && tr.explicit);
    /* the live mark: a pill that bends around the top of the album circle with LIVE written along it */
    if (fmLive && !fmLive.querySelector("[font-style]")) fmLive.innerHTML = '<svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false" data-ph="skip"><path id="nv-live-arc" d="M-27.64 -32.94A43 43 0 0 1 27.64 -32.94" fill="none"/><use href="#nv-live-arc" class="nv-live-glow"/><use href="#nv-live-arc" class="nv-live-fill"/><path id="nv-live-base" d="M-30.42 -23.76A38.6 38.6 0 0 1 30.42 -23.76" fill="none"/><text class="nv-live-tx" style="font-family:var(--font)" font-size="12.5" font-weight="800" font-style="normal"><textPath href="#nv-live-base" startOffset="50%" text-anchor="middle">LIVE</textPath></text></svg>';
    if (fmSub.textContent !== sub) fmSub.textContent = sub;
    if (fmLogo) fmLogo.hidden = true;
    if (fmName) fmName.hidden = !live;
    /* a scheduled go-live shows here and nowhere else (dc, Dec 7): OFF AIR · 3 DAYS */
    var offTx = st && st.when ? "OFF AIR \u00b7 " + st.when : "OFF AIR";
    if (fmTag.textContent !== offTx) fmTag.textContent = offTx;
    fmTag.hidden = !!live;
    fmLive.hidden = !live;
    if (fmArt) {
      if (live && src) {
        if (fmArt.getAttribute("src") !== src) fmArt.src = src;
        fmArt.hidden = false;
      } else {
        if (fmArt.getAttribute("src")) fmArt.removeAttribute("src");
        fmArt.hidden = true;
      }
    }
    if (fmEyes) fmEyes.hidden = !!live;
    if (fmIc) fmIc.hidden = !live || !!src;
    el.fm.classList.toggle("is-live", live);
    el.fm.classList.toggle("is-off", !live);
    el.fm.classList.toggle("has-art", !!(live && src));
    var lis = live && !!(F && F.listening && F.listening());
    el.fm.classList.toggle("is-listening", lis);
    if (typeof fmPP !== "undefined" && fmPP && fmPP._s !== lis) {
      fmPP._s = lis;
      fmPP.innerHTML = lis ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1.3"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.3"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.6v12.8c0 .8.9 1.3 1.6.9l10-6.4c.6-.4.6-1.3 0-1.7l-10-6.4c-.7-.5-1.6 0-1.6.8z"/></svg>';
    }
    var aria = live ? "misery fm is live" + (tr && tr.title ? ". " + tr.title + (tr.artist ? " by " + tr.artist : "") : "") : (sub && sub !== "is off air" ? "misery fm is off air. " + sub : "misery fm is off air");
    el.fm.setAttribute("aria-label", aria + (live ? (lis ? ". Playing, tap to pause" : ". Tap to play") + ". Hold to react" : ""));
  }
  setInterval(fmPaint, 1500);

  /* the misery fm player opens through MPProfiles.openSheet (misery-fm.js), the same morph as the profile sheet */
  function openFm() { if (window.MPFM && MPFM.open) MPFM.open(); }

  /* ---------- status menu: grows out of the status button ---------- */
  var menuIsOpen = false;
  function openMenu() {
    if (menuIsOpen || !signedIn) return;
    menuIsOpen = true;
    menu.getAnimations().concat(menu.firstElementChild.getAnimations()).forEach(function (x) { x.cancel(); });
    paintStatus();
    var dr = dock.getBoundingClientRect(), br = sBtn.getBoundingClientRect();
    var mw = 214, mh = rows.length * 44 + 12, right = dr.right - br.right - 2;
    var x = dr.width - right - mw, y = -mh - 10;
    menu.hidden = false;
    Object.assign(menu.style, { left: x + "px", top: y + "px", width: mw + "px", height: mh + "px", borderRadius: "24px" });
    menu.classList.add("is-open");
    sBtn.setAttribute("aria-expanded", "true");
    html.classList.add("nv-menu-open");
    if (!RM.matches && menu.animate) {
      var bx = br.left - dr.left, by = br.top - dr.top;
      menu.animate([
        { left: bx + "px", top: by + "px", width: br.width + "px", height: br.height + "px", borderRadius: br.height / 2 + "px" },
        { left: x + "px", top: y + "px", width: mw + "px", height: mh + "px", borderRadius: "24px" }
      ], { duration: 520, easing: "cubic-bezier(.3,1.2,.4,1)" });
      menu.firstElementChild.animate([{ opacity: 0, filter: "blur(8px)", transform: "scale(.92)" }, { opacity: 1, filter: "blur(0)", transform: "none" }], { duration: 360, delay: 90, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
    }
    (rows.filter(function (r) { return r.classList.contains("is-on"); })[0] || rows[0]).focus({ preventScroll: true });
  }
  function closeMenu(fast, chosen) {
    if (!menuIsOpen) return;
    menuIsOpen = false;
    sBtn.setAttribute("aria-expanded", "false");
    html.classList.remove("nv-menu-open");
    var done = function () { menu.hidden = true; menu.classList.remove("is-open"); if (chosen) pop(); };
    if (fast || RM.matches || !menu.animate) return done();
    var dr = dock.getBoundingClientRect(), br = sBtn.getBoundingClientRect();
    // the rows fade first and stay faded; the glass shrinks back into the button and fades out as it lands,
    // then everything is hidden before any animation is released (releasing earlier flashed the rows back)
    var inner = menu.firstElementChild;
    menu.getAnimations().concat(inner.getAnimations()).forEach(function (x) { x.cancel(); });
    inner.animate([{ opacity: 1, filter: "blur(0)", transform: "none" }, { opacity: 0, filter: "blur(6px)", transform: "scale(.94)" }], { duration: 160, easing: "ease-out", fill: "forwards" });
    var a = menu.animate([
      { left: menu.style.left, top: menu.style.top, width: menu.style.width, height: menu.style.height, borderRadius: "24px", opacity: 1 },
      { opacity: 1, offset: 0.7 },
      { left: br.left - dr.left + "px", top: br.top - dr.top + "px", width: br.width + "px", height: br.height + "px", borderRadius: br.height / 2 + "px", opacity: 0 }
    ], { duration: 380, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" });
    var fin = false;
    a.onfinish = function () {
      if (fin || menuIsOpen) return; fin = true;
      done();
      menu.getAnimations().concat(inner.getAnimations()).forEach(function (x) { x.cancel(); });
    };
  }
  function pop() {
    var i = sBtn.querySelector(".nv-sico");
    if (i.animate && !RM.matches) i.animate([{ transform: "scale(.4) rotate(-40deg)", opacity: 0 }, { transform: "scale(1.18)", opacity: 1, offset: 0.6 }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,1.3,.4,1)" });
  }
  rows.forEach(function (r) {
    r.addEventListener("click", function (e) {
      e.stopPropagation();
      var st = r.getAttribute("data-s");
      window.haptic && haptic(10);
      rows.forEach(function (x) { x.classList.toggle("is-on", x === r); });
      setTimeout(function () { closeMenu(false, true); if (window.MPStatus) MPStatus.set(st); }, 120);
    });
  });
  /* status picker (per dc): a sheet that morphs out of the nav pill, like notifications and misery fm */
  /* the four statuses as a 2x2 grid of chips (per dc, #460) */
  function openStatusSheet() {
    if (!signedIn || !window.MPProfiles || !MPProfiles.openSheet) return false;
    /* the full header like notifications and activity (dc, Dec 3): round Back, centred title, round Close */
    var sheet = MPProfiles.openSheet({ title: "Status", owner: "status", bodyClass: "mp-st-sheet" });
    if (!sheet) return false;
    var cur = myStatus(), done = false;
    var list = document.createElement("div");
    list.className = "mp-st-grid"; list.setAttribute("role", "radiogroup"); list.setAttribute("aria-label", "Status");
    ["online", "idle", "dnd", "invisible"].forEach(function (st) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "mp-st-chip is-" + st + (st === cur ? " is-on" : "");
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", st === cur ? "true" : "false");
      b.innerHTML = '<i class="nv-sico nv-s-' + st + '" aria-hidden="true"></i><span></span>';
      b.querySelector("span").textContent = STATUS[st];
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (done) return; done = true;
        window.haptic && haptic(10);
        [].forEach.call(list.children, function (q) { var on = q === b; q.classList.toggle("is-on", on); q.setAttribute("aria-checked", on ? "true" : "false"); });
        if (window.MPStatus && st !== cur) MPStatus.set(st);
        setTimeout(function () { sheet.close(); setTimeout(pop, 380); }, 200);
      });
      list.appendChild(b);
    });
    sheet.body.append(list);
    sheet.resize && sheet.resize();
    var on = list.querySelector(".is-on") || list.firstChild; on && on.focus({ preventScroll: true });
    return true;
  }
  sBtn.addEventListener("click", function (e) { e.stopPropagation(); if (menuIsOpen) return closeMenu(); if (!openStatusSheet()) openMenu(); });
  menu.addEventListener("keydown", function (e) {
    var i = rows.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); rows[(i + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length].focus(); }
  });

  /* ---------- taps ---------- */
  tabBtns.forEach(function (b) {
    b.addEventListener("click", function (e) {
      if (Date.now() < swallowClick) return;
      go(b.getAttribute("data-view"));
    });
  });
  el.back.addEventListener("click", function () { var b = contentBack(); b && b.click(); });
  el.home.addEventListener("click", function () { setState("tabs"); });
  /* fm bar (per dc, Dec 4): when live, a tap plays / pauses the station for you (the round button on the right shows
     which), a tap on the album art opens misery fm, and holding the bar brings up the reaction picker. */
  var fmPP = document.createElement("span");
  fmPP.className = "nv-fm-pp";
  fmPP.setAttribute("aria-hidden", "true");
  el.fm.appendChild(fmPP);
  function fmOn() { return !!(window.MPFM && MPFM.listening && MPFM.listening()); }
  function fmIsLive() { var F = window.MPFM, st = F && F.menuStatus ? F.menuStatus() : null; return !!(st && st.live); }
  var fmHoldT = 0, fmHeld = 0, fmX0 = 0, fmY0 = 0;
  el.fm.addEventListener("click", function (e) {
    if (Date.now() < fmHeld) return;
    if (state !== "fm") { setState("fm"); return; }
    if (!fmIsLive() || e.target.closest(".nv-fm-in")) { openFm(); return; }
    MPFM.listen(!fmOn());
    window.haptic && window.haptic(8);
    fmPaint();
    fmPP.classList.remove("is-tap"); void fmPP.offsetWidth; fmPP.classList.add("is-tap");
  });
  el.fm.addEventListener("pointerdown", function (e) {
    if (state !== "fm" || !fmIsLive() || (e.pointerType === "mouse" && e.button)) return;
    fmX0 = e.clientX; fmY0 = e.clientY;
    clearTimeout(fmHoldT);
    fmHoldT = setTimeout(function () { fmHeld = Date.now() + 700; rxOpen(e.pointerId); }, 420);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { el.fm.addEventListener(t, function () { clearTimeout(fmHoldT); }); });
  el.fm.addEventListener("pointermove", function (e) { if (Math.abs(e.clientX - fmX0) + Math.abs(e.clientY - fmY0) > 10) clearTimeout(fmHoldT); });
  el.fm.addEventListener("contextmenu", function (e) { if (state === "fm") e.preventDefault(); });

  /* the picker: a glass pill of emoji over the fm bar. Keep the finger down and slide to one, let go to send;
     or lift and tap one. Tapping anywhere else closes it. */
  var rx = null;
  function rxOpen(pid) {
    if (rx || !window.MPFM || !MPFM.emojis) return;
    window.haptic && window.haptic(12);
    var r = el.fm.getBoundingClientRect(), box = document.createElement("div");
    box.className = "nv-rx";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "Send a reaction");
    box.innerHTML = MPFM.emojis().map(function (e) { return '<button type="button" data-e="' + e + '" aria-label="React ' + e + '">' + e + "</button>"; }).join("");
    document.body.appendChild(box);
    var w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.round(Math.min(viewW() - w - 12, Math.max(12, r.left + r.width / 2 - w / 2))) + "px";
    box.style.top = Math.round(r.top - h - 12) + "px";
    box.style.transformOrigin = Math.round(r.left + r.width / 2 - parseFloat(box.style.left)) + "px 100%";
    requestAnimationFrame(function () { box.classList.add("is-on"); });
    rx = { box: box, btns: [].slice.call(box.querySelectorAll("button")), i: -1, pid: pid, down: true };
    document.addEventListener("pointermove", rxMove, true);
    document.addEventListener("pointerup", rxUp, true);
    document.addEventListener("pointercancel", rxClose, true);
    document.addEventListener("pointerdown", rxDown, true);
  }
  function rxHit(x, y) {
    if (!rx) return -1;
    var r = rx.box.getBoundingClientRect();
    if (y < r.top - 50 || y > r.bottom + 16 || x < r.left - 10 || x > r.right + 10) return -1;
    var bi = -1, bd = 1e9;
    rx.btns.forEach(function (b, k) { var q = b.getBoundingClientRect(), d = Math.abs(x - (q.left + q.width / 2)); if (d < bd) { bd = d; bi = k; } });
    return bi;
  }
  function rxSet(i) {
    if (!rx || i === rx.i) return;
    rx.i = i;
    rx.btns.forEach(function (b, k) { b.classList.toggle("is-hov", k === i); b.classList.toggle("is-near", i >= 0 && Math.abs(k - i) === 1); });
    i >= 0 && window.haptic && window.haptic(5);
  }
  function rxMove(e) { if (rx && rx.down) rxSet(rxHit(e.clientX, e.clientY)); }
  function rxSend(b) {
    var q = b.getBoundingClientRect();
    MPFM.react(b.getAttribute("data-e"), q.left + q.width / 2, q.top);
    b.classList.add("is-sent");
    setTimeout(rxClose, 160);
  }
  function rxUp(e) {
    if (!rx || !rx.down) return;
    rx.down = false;
    var i = rxHit(e.clientX, e.clientY);
    e.preventDefault(); e.stopPropagation();
    if (i >= 0 && (rx.i >= 0)) rxSend(rx.btns[i]); else rxSet(-1);
  }
  function rxDown(e) {
    if (!rx || rx.down) return;
    var b = e.target.closest && e.target.closest(".nv-rx button");
    e.preventDefault(); e.stopPropagation();
    if (b) rxSend(b); else rxClose();
  }
  function rxClose() {
    if (!rx) return;
    var box = rx.box;
    rx = null;
    fmHeld = Date.now() + 400;
    document.removeEventListener("pointermove", rxMove, true);
    document.removeEventListener("pointerup", rxUp, true);
    document.removeEventListener("pointercancel", rxClose, true);
    document.removeEventListener("pointerdown", rxDown, true);
    box.classList.remove("is-on");
    setTimeout(function () { box.remove(); }, 260);
  }
  el.me.addEventListener("click", function (e) {
    if (e.target.closest(".nv-mini")) return;
    if (!signedIn) return void go("journal");
    if (state !== "me") return void setState("me");
    /* your own profile opens straight to the full view, morphing out of the bar; Back closes it (per dc, Dec 8) */
    var me = window.MPChat && MPChat.getMe && MPChat.getMe(), P = window.MPProfiles;
    if (me && me.username && P && P.morphFrom && MPChat.openUserSheet) {
      P.morphFrom({ phase: "full", back: function () { P.closeBar(); } });
      return void MPChat.openUserSheet(me.username, srcMe() || el.me);
    }
    var src = srcMe();
    if (src) src.click(); else if (window.MPOpenProfile) MPOpenProfile();
  });
  [el.fm, el.me].forEach(function (x) { x.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target === x) { e.preventDefault(); x.click(); } }); });
  document.addEventListener("pointerdown", function (e) {
    html.classList.remove("mp-kbd");
    if (menuIsOpen && !menu.contains(e.target) && !sBtn.contains(e.target)) closeMenu();
  }, true);
  // keyboard users get focus rings in the nav and its sheets; touch and mouse do not (no stray outline on open)
  document.addEventListener("keydown", function (e) { if (e.key === "Tab" || e.key.indexOf("Arrow") === 0) html.classList.add("mp-kbd"); }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (menuIsOpen) { e.preventDefault(); closeMenu(); sBtn.focus({ preventScroll: true }); }
    else if (state !== "tabs" && !menuOpen()) setState("tabs");
  });
  scrim && scrim.addEventListener("click", function () { closeMenu(); });

  /* The tabs belong to the device edge. Only a dock-owned sheet field
     may lift the expanded surface. The chat input is deliberately not a
     positioning anchor: it can be mounted before the inbox is restored. */
  function place() {
    if (html.classList.contains("fm-lock")) return;
    var focused = document.activeElement;
    var b = menuOpen() && dock.contains(focused) && isField(focused) ? kbLift : 0;
    var cur = parseFloat(html.style.getPropertyValue("--mpd-b")) || 0;
    if (b) { if (Math.abs(b - cur) > 1) html.style.setProperty("--mpd-b", b + "px"); }
    else if (cur) html.style.removeProperty("--mpd-b");
    if (!menuOpen() && !away) html.style.removeProperty("--mpd-clear");
  }

  /* ---------- typing: the bar steps aside ---------- */
  function isField(t) { return t && t.closest && t.closest('input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=file]),textarea,select,[contenteditable]:not([contenteditable=false])'); }
  var awayT = 0;
  function setAway(on) {
    clearTimeout(awayT);
    if (on === away) return;
    if (!on) place();
    away = on;
    var inChat = panelView() === "journal", pinned = inChat && document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 140;
    html.classList.toggle("mpd-typing", on && inChat);
    if (!on && pinned) [40, 300].forEach(function (d) { setTimeout(function () { if (document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 220) window.scrollTo(0, document.documentElement.scrollHeight); }, d); });
    dock.classList.toggle("mpd-away", on);
    dock.inert = on && !menuOpen();
    if (on) closeMenu(true);
  }
  /* keyboard background (per dc): the page is navy, not transparent, from the moment a field is focused */
  document.addEventListener("focusin", function (e) { if (isField(e.target)) { clearTimeout(kbT); html.classList.add("mp-kb"); } }, true);
  var kbT = 0;
  document.addEventListener("focusout", function (e) { if (!isField(e.target)) return; clearTimeout(kbT); kbT = setTimeout(function () { if (!isField(document.activeElement)) html.classList.remove("mp-kb"); }, 450); }, true);
  document.addEventListener("focusin", function (e) {
    if (!isField(e.target) || dock.contains(e.target) || e.target.closest(".mp-pay-sheet")) return;
    /* the nav stays put everywhere except Chat, where the message box takes its place (per dc) */
    if (panelView() !== "journal") return;
    clearTimeout(awayT);
    if (away) return;
    var t = e.target;
    /* Chat keeps the dock anchored and handles hiding it during keyboard transitions. */
    if (t.closest && t.closest("#journal .chat-inputbar")) { requestAnimationFrame(place); return; }
    awayT = setTimeout(function () { if (document.activeElement === t) setAway(true); }, 90);
  });
  document.addEventListener("focusout", function (e) {
    if (!isField(e.target)) return;
    /* Chat: back once the box has nearly finished sliding down (the nav already moved down with it, unseen) */
    var chat = panelView() === "journal";
    if (chat) requestAnimationFrame(place);
    awayT = setTimeout(function () { if (!isField(document.activeElement) || dock.contains(document.activeElement)) setAway(false); place(); }, chat ? 240 : 120);
  });
  // A fixed-position containing block can lag the visible viewport on launch
  // or after keyboard dismissal in the installed iOS app. Measure that edge
  // independently of the dock so the correction cannot feed back into itself.
  const installedIOS = (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) &&
    (navigator.standalone || html.classList.contains("mp-standalone"));
  let edgeProbe = null, edgeFrame = 0, edgeCorrection = 0, edgeRechecks = [];
  if (installedIOS && window.visualViewport) {
    edgeProbe = document.createElement("span");
    edgeProbe.setAttribute("aria-hidden", "true");
    edgeProbe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:0;visibility:hidden;pointer-events:none";
    dock.after(edgeProbe);
  }
  // Temporary, local-only viewport readout for the owner. The colored rule
  // shows where a fixed element actually paints, alongside WebKit's numbers.
  // No samples, network requests, storage or markup until explicitly opened.
  if (edgeProbe) {
    let debugAt = 0, debugTaps = 0, debugPanel;
    document.addEventListener("click", function (e) {
      if (!e.target.closest?.("#journal.on .dmx-inbox-h h2") || !window.MPChat?.getMe?.()?.owner) return;
      const now = performance.now();
      debugTaps = now - debugAt < 520 ? debugTaps + 1 : 1;
      debugAt = now;
      if (debugTaps < 3) return;
      debugTaps = 0;
      if (debugPanel?.isConnected) { debugPanel.remove(); return; }
      const v = window.visualViewport;
      if (!v) return;
      const root = html.getBoundingClientRect(), fixed = edgeProbe.getBoundingClientRect(), bar = dock.getBoundingClientRect();
      const round = Math.round, css = getComputedStyle(dock);
      const panel = document.createElement("aside");
      debugPanel = panel;
      panel.className = "mp-dock-readout";
      panel.setAttribute("aria-label", "Viewport check");
      const details = document.createElement("output");
      details.textContent = "Dock check · " + screen.width + "×" + screen.height + "\n" +
        "Layout " + innerHeight + " / " + html.clientHeight + " · visual " + round(v.height) + " + " + round(v.offsetTop) + "\n" +
        "Fixed " + round(fixed.bottom) + " · dock " + round(bar.bottom) + " · inset " + css.bottom + "\n" +
        "Root " + round(root.top) + " · scroll " + round(scrollY) + " · adjust " + edgeCorrection + " · " + state;
      panel.appendChild(details);
      document.body.appendChild(panel);
      setTimeout(function () { panel.remove(); }, 45000);
    }, {passive:true,capture:true});
  }
  function syncRestingEdge() {
    if (!edgeProbe || edgeFrame || document.hidden) return;
    edgeFrame = requestAnimationFrame(function () {
      edgeFrame = 0;
      const v = window.visualViewport;
      if (!v || document.hidden) return;
      if (v.scale !== 1 || isField(document.activeElement)) {
        if (edgeCorrection) {
          edgeCorrection = 0;
          html.style.removeProperty("--mpd-rest-edge-adjust");
        }
        return;
      }
      const layoutHeight = Math.max(innerHeight, html.clientHeight, v.height);
      // Ignore stale/panned offsets outside the layout bounds, and do not
      // mistake a keyboard-sized viewport deficit for a resting bottom edge.
      const visibleBottom = v.height + Math.max(0, Math.min(v.offsetTop || 0, layoutHeight - v.height));
      const keyboardSized = Math.max(layoutHeight, screen.height) - v.height > 95;
      const extra = Math.round(visibleBottom - edgeProbe.getBoundingClientRect().bottom);
      const correction = !keyboardSized && extra > 2 && extra <= 80 ? extra : 0;
      if (correction === edgeCorrection) return;
      edgeCorrection = correction;
      if (correction) html.style.setProperty("--mpd-rest-edge-adjust", correction + "px");
      else html.style.removeProperty("--mpd-rest-edge-adjust");
    });
  }
  function recheckRestingEdge() {
    edgeRechecks.forEach(clearTimeout);
    edgeRechecks = [];
    if (!edgeProbe || document.hidden) return;
    syncRestingEdge();
    // Installed WebKit can update fixed bounds after foregrounding or keyboard
    // dismissal without emitting another viewport event. Recheck briefly,
    // without changing scrolling or subtracting space outside the webview.
    edgeRechecks = [90, 260, 600].map(function (delay) { return setTimeout(syncRestingEdge, delay); });
  }
  if (edgeProbe) {
    window.addEventListener("pageshow", recheckRestingEdge);
    document.addEventListener("mp-first-paint", function () {
      // The cold inbox may have painted behind the launch splash. Refresh
      // after reveal, just as the dock is seated again on a page switch.
      if (panelView() === "journal" && document.querySelector("#chat.dmx-on:not(.dmx-thread)")) {
        place();
        recheckRestingEdge();
      }
    }, {once:true});
    window.addEventListener("resize", syncRestingEdge);
    window.addEventListener("orientationchange", recheckRestingEdge);
    document.addEventListener("visibilitychange", recheckRestingEdge);
    document.addEventListener("focusin", syncRestingEdge, true);
    document.addEventListener("focusout", recheckRestingEdge, true);
  }
  // Standalone WebKit can keep a keyboard-height scroll offset after a field
  // disappears. Reconcile the viewport after dismissal, preserving page position.
  let settleTimer = 0, keyboardWasOpen = false;
  function settleViewport() {
    clearTimeout(settleTimer);
    syncRestingEdge();
    if (!html.classList.contains("mp-standalone")) return;
    settleTimer = setTimeout(function () {
      const viewport = window.visualViewport;
      if (!viewport || viewport.scale !== 1 || isField(document.activeElement)) return;
      if (window.innerHeight - viewport.height > 80) return;
      const root = document.scrollingElement;
      const limit = Math.max(0, root.scrollHeight - root.clientHeight);
      const y = Math.min(limit, Math.max(0, window.scrollY));
      window.scrollTo({top:y,behavior:"instant"});
      html.classList.remove("mp-kb");
      kbLift = 0;
      syncRestingEdge();
      setAway(false);
      place();
    }, 320);
  }
  document.addEventListener("focusout", settleViewport, true);
  window.addEventListener("pageshow", settleViewport);
  let keyboardField = null;
  function vv() {
    var v = window.visualViewport;
    if (!v) return;
    syncRestingEdge();
    var hidden = Math.round(window.innerHeight - (Math.max(0, Math.min(v.offsetTop || 0, window.innerHeight - v.height)) + v.height));
    const focused = document.activeElement;
    // Chat owns its viewport and keeps the composer focused while sending.
    const composer=focused&&focused.matches("#journal .chat-inputbar textarea");
    const gap = window.innerHeight - v.height;
    if (gap > 110 && isField(focused)) keyboardWasOpen = true;
    if (keyboardWasOpen && gap <= 80) {
      keyboardWasOpen = false;
      settleViewport();
    }
    if(composer)keyboardField=null;
    else if(hidden > 110 && isField(focused))keyboardField=focused;
    if (keyboardField && gap <= 65) {
      const previous = keyboardField;
      keyboardField = null;
      if (previous === focused) previous.blur();
      requestAnimationFrame(place);
    }
    var lift = menuOpen() && hidden > 80 && dock.contains(document.activeElement) ? hidden + 10 : 0;
    if (lift !== kbLift) { kbLift = lift; place(); }
    if (Math.min(Math.floor(viewW() * 0.88), 430) + "px" !== dock.style.width) layout();
  }
  if (window.visualViewport) { visualViewport.addEventListener("resize", vv); visualViewport.addEventListener("scroll", vv); }

  /* ---------- watch ---------- */
  if (nav && window.MutationObserver) new MutationObserver(soon).observe(nav, { subtree: true, attributes: true, childList: true, characterData: true, attributeFilter: ["class", "style", "hidden"] });
  var page = document.querySelector("main.page");
  function backNode(n) { return n && n.nodeType === 1 && (n.matches(".forum-head, .forum-back") || !!n.querySelector(".forum-back")); }
  function pageMatters(ms) {
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], t = m.target;
      if (t === page || t.parentElement === page) { needBack = true; return true; } // a panel switched (.on)
      if (t.closest && t.closest(".forum-head")) { needBack = true; return true; } // Globe: its back button may have come or gone
      for (var j = 0; j < m.addedNodes.length; j++) if (backNode(m.addedNodes[j])) { needBack = true; return true; }
      for (j = 0; j < m.removedNodes.length; j++) if (backNode(m.removedNodes[j])) { needBack = true; return true; }
    }
    return false; // chat messages, effects and other page activity do not concern the pill
  }
  if (page && window.MutationObserver) new MutationObserver(function (ms) { if (pageMatters(ms)) soon(); }).observe(page, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden"] });
  [document.getElementById("journal"), document.getElementById("forum")].forEach(function (r) {
    if (r && window.MutationObserver) new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t === r || (t.closest && t.closest(".chat-head"))) return avSoon(); }
    }).observe(r, { subtree: true, childList: true, attributes: true, attributeFilter: ["src", "class", "style"] });
  });
  var wasMenu = false;
  new MutationObserver(function () {
    var m = menuOpen();
    if (m === wasMenu) return;
    wasMenu = m;
    html.classList.toggle("mpd-is-menu", m);
    if (m) { closeMenu(true); if (away) { dock.classList.remove("mpd-away"); dock.inert = false; } }
    else { if (away) dock.classList.add("mpd-away"); layout(); }
    vv();
  }).observe(dock, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("mp-auth", function () { avSoon(); setTimeout(avSoon, 300); });
  document.addEventListener("mp-status", function () { paintStatus(); });
  document.addEventListener("mp-unread", function (e) {
    unreadN = Math.max(0, Number(e.detail && e.detail.count) || 0);
    unread.hidden = true;
  });
  window.addEventListener("resize", function () { layout(); });
  window.addEventListener("orientationchange", function () { layout(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { seat(); });
  window.MPDock = {
    el: dock,
    sync: sync,
    expand: function () { setState("tabs"); },
    collapse: function () { setState("tabs"); },
    state: function (s) { if (s) setState(s); return state; },
    online: function (n) { onlineN = Math.max(0, Number(n) || 0); soon(); },
    fm: fmPaint,
    /* re-place the nav/sheet against the keyboard now (checkout calls this once the keyboard has settled) */
    kb: function () { vv(); place(); },
    topInset: function () { var p = document.getElementById("mpd-probe"); return p ? p.getBoundingClientRect().height : 0; }
  };
  avatar();
  // Page-specific Back transitions own their motion. Moving the entire panel
  // here as well made fixed chat chrome and Shop layouts jump a second time.
  sync();
  fmPaint();
  seat();
  // The Chats index does not need to wait for the composer or a network response to show the dock.
  recheckRestingEdge();
  requestAnimationFrame(function () {
    place();
    dock.classList.add("is-ready");
  });
})();
