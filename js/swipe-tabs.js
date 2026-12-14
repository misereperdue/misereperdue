/* Swipe between navbar tabs in the installed web app only (per dc).
   Uses the nav buttons' own click so the orb slide/bounce and panel switch match a tap.
   Order = visible nav buttons left to right (Bag included only when it has items). */
(function () {
  var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || !!navigator.standalone;
  if (!standalone && !/[?&]swipetest\b/.test(location.search)) return;
  var page = document.querySelector("main.page"), nav = document.getElementById("nav");
  if (!page || !nav) return;
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var SKIP = "input,textarea,select,[contenteditable]:not([contenteditable=false]),canvas,video,iframe,[role=slider],.chat-bubble,.chat-photo-card,.chat-photo-stacked,.no-swipe,[data-noswipe],[data-social-stack],.mp-notice-picker,.gl-nav,[role=tablist],.dash-tabs,.chat-tabs";
  function tabs() {
    return [].filter.call(nav.querySelectorAll("button[data-view]"), function (b) {
      // Bag joins the swipe order only when it holds something (per dc)
      if (b.id === "post-btn") return false;
      // the bottom dock (html.mp-bnav) hides this bar but keeps its buttons as the navigation path
      var dock = document.documentElement.classList.contains("mp-bnav");
      if (b.getAttribute("data-view") === "cart") return !!(window.MP && MP.cartCount && MP.cartCount() > 0) && (dock || !!b.offsetWidth);
      return dock || !!b.offsetWidth;
    });
  }
  function hScroll(el) {
    for (; el && el !== page; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2) {
        var o = getComputedStyle(el).overflowX;
        if (o === "auto" || o === "scroll") return true;
      }
    }
    return false;
  }
  function modalOpen() {
    return !!document.querySelector("dialog[open],[aria-modal=true]:not([hidden]),.sheet.open,.sheet.on,.modal.open,.modal.on") ||
      document.documentElement.classList.contains("sheet-open") || document.body.classList.contains("sheet-open");
  }
  var s = null; // swipe state
  function panel() { return page.querySelector(".panel.on"); }
  /* The Chat/Globe glass top bar (.chat-head, position:fixed) lives inside the panel.
     Transforming the panel re-anchors fixed children to it, so the bar slid and jumped.
     Slide only the panel's content and leave fixed/sticky parts where they are. */
  function pinned(el) { var q = getComputedStyle(el).position; return q === "fixed" || q === "sticky"; }
  function movers(p) {
    // The Globe rail is a sibling of this surface; keep the entire rail out of every swipe animation.
    var feed=p.id==="forum"&&p.querySelector(".fd-pull-body");
    if(feed)return [feed];
    var out = [];
    (function walk(el, d) {
      [].forEach.call(el.children, function (c) {
        if (pinned(c)) return;
        var has = d < 4 && [].some.call(c.querySelectorAll(".chat-head,.glassbar"), function (x) { return pinned(x); });
        if (has) walk(c, d + 1); else out.push(c);
      });
    })(p, 0);
    return out;
  }
  function setX(list, x, tr, op) {
    list.forEach(function (el) {
      el.style.transition = tr || "";
      el.style.transform = x ? "translate3d(" + x + "px,0,0)" : "";
      el.style.opacity = op == null ? "" : op;
    });
  }
  function reset(p, anim) {
    var m = p && p._mv; if (!m) return;
    setX(m, 0, anim ? "transform .28s cubic-bezier(.2,.8,.2,1)" : "");
    setTimeout(function () {
      if(p._mv!==m)return;
      setX(m,0);m.forEach(function(el){el.style.willChange="";});p._mv=null;
    },anim?300:0);
  }
  /* a slide left behind (the finger lifted on a post the feed had just re-drawn, so the page never heard it) is put
     straight back: the Globe stayed half off screen when changing pages (dc, Dec 9) */
  function clearAll() {
    moved = false;
    [].forEach.call(page.querySelectorAll(".panel"), function (p) { if (p._mv) { setX(p._mv, 0); p._mv.forEach(function (el) { el.style.willChange = ""; }); p._mv = null; } });
  }
  /* a swipe the page stops hearing about (a second finger, iOS taking the gesture, the finger lifting on a node the feed
     re-drew) is settled anyway: a new touch, a scroll, or a short pause with no movement puts the page back (dc, Dec 9) */
  var dog = 0, moved = false;
  function drop() { clearTimeout(dog); var st = s; s = null; unhook(st); clearAll(); }
  function watch() {
    clearTimeout(dog);
    dog = setTimeout(function () { if (s && s.lock === 1) end(); }, 700);
  }
  page.addEventListener("touchstart", function (e) {
    if (s) { drop(); return; }
    if (document.documentElement.classList.contains("mp-pr-hold")) return;
    clearAll();
    if (e.touches.length !== 1) return;
    var t = e.touches[0], el = e.target;
    if (t.clientX < 20 || t.clientX > innerWidth - 8) return;
    if (el.closest && el.closest(SKIP)) return;
    if (hScroll(el) || modalOpen()) return;
    var p = panel(); if (!p || p.id === "product") return;
    var list = tabs(), cur = nav.querySelector("button[data-view].on:not(#post-btn)");
    var i = list.indexOf(cur); if (i < 0) return;
    s = { x: t.clientX, y: t.clientY, t: Date.now(), lock: 0, dx: 0, p: p, list: list, i: i, lx: t.clientX, lt: Date.now(), v: 0 };
    /* the touched node keeps getting this touch's events even if the feed re-draws and removes it, while the page
       stops hearing them; so listen on the node too */
    if (el !== page && el.addEventListener) {
      el.addEventListener("touchmove", move, { passive: false });
      el.addEventListener("touchend", end, { passive: true });
      el.addEventListener("touchcancel", cancel, { passive: true });
      s.el = el;
    }
  }, { passive: true });
  function unhook(st) {
    var el = st && st.el; if (!el) return;
    el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", cancel);
  }
  page.addEventListener("touchmove", move, { passive: false });
  function move(e) {
    if (e._mpSw) return; e._mpSw = 1; // heard on the node and again on the page
    if (!s || s.lock < 0) return;
    var t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.lock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.6) { s.lock = 1; s.p._mv = movers(s.p); if (!RM.matches) s.p._mv.forEach(function (el) { el.style.willChange = "transform"; }); }
      else { s.lock = -1; return; }
    }
    if (e.cancelable) e.preventDefault();
    var now = Date.now(); s.v = (t.clientX - s.lx) / Math.max(1, now - s.lt); s.lx = t.clientX; s.lt = now;
    s.dx = dx;
    if (RM.matches) return;
    var edge = (dx > 0 && s.i === 0) || (dx < 0 && s.i === s.list.length - 1);
    var x = edge ? dx / (1 + Math.abs(dx) / 60) / 2 : dx;
    setX(s.p._mv, x); moved = true;
    watch();
  }
  function end() {
    clearTimeout(dog);
    unhook(s);
    if (!s || s.lock !== 1) { s = null; return; }
    var st = s; s = null;
    var dir = st.dx < 0 ? 1 : -1, j = st.i + dir, w = innerWidth;
    var go = j >= 0 && j < st.list.length && (Math.abs(st.dx) > w * 0.3 || (Math.abs(st.v) > 0.45 && Math.abs(st.dx) > 30 && (st.v < 0) === (dir > 0)));
    if (!go) return reset(st.p, !RM.matches);
    if (RM.matches) { reset(st.p); st.list[j].click(); return; }
    var outgoing=st.p._mv||[];
    setX(outgoing, -dir * w * 0.6, "transform .18s ease-out, opacity .18s ease-out", "0");
    setTimeout(function () {
      st.list[j].click();               // same path as a tap: orb slide, bounce, header classes
      if(st.p._mv===outgoing){setX(outgoing,0);outgoing.forEach(function(el){el.style.willChange="";});st.p._mv=null;}
      var np = panel();
      if (np && np !== st.p) movers(np).forEach(function (el) {
        el.animate && el.animate([{ transform: "translate3d(" + (dir * 40) + "px,0,0)", opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
      });
    }, 170);
  }
  function cancel() { clearTimeout(dog); unhook(s); if (s && s.lock === 1) reset(s.p, true); s = null; }
  page.addEventListener("touchend", end, { passive: true });
  page.addEventListener("touchcancel", cancel, { passive: true });
  nav.addEventListener("click", function () { if (!s) setTimeout(clearAll, 400); }, true);
  document.addEventListener("visibilitychange", function () { if (document.hidden) drop(); });
  addEventListener("scroll", function () { if (moved && !s) clearAll(); }, { passive: true, capture: true });
})();
