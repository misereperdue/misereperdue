/* Shared pull-to-refresh for Shop, product, Bag, Chats inbox and Globe in the home-screen app.
   rAF-throttled transform only while pulling, no layout work, refetch after the settle,
   and the grid is not rebuilt unless the catalog actually changed. */
(function () {
  "use strict";
  var hosts = [];

  function attach(opts) {
    if (!opts || typeof opts.refresh !== "function") return function () {};
    var host = {
      isActive: opts.isActive || function () { return true; },
      scroller: opts.scroller || function () { return window; },
      content: opts.content,
      chrome: opts.chrome,
      chromeGap: opts.chromeGap,
      singleWink: opts.singleWink === true,
      refresh: opts.refresh
    };
    hosts.push(host);
    if (!bound) bind();
    return function () {
      var i = hosts.indexOf(host);
      if (i >= 0) hosts.splice(i, 1);
    };
  }

  var bound = false, startY = null, startX = 0, dist = 0, locked = 0, armed = 0, busy = 0, raf = 0;
  var active = null, pullEl = null, THRESH = 64, REST = 44;
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  if (RM.addEventListener) RM.addEventListener("change", function (e) { RM = e.target; });
  var tip = null, eyes = null, lid = null, html = document.documentElement;
  var winkT = 0, busyAt = 0;

  /* The eyes logo (per dc, Dec 9). Pulling makes the right eye peek open; on refresh the mark turns
     left in perspective and winks, sampled from springs like the eyes mockup; it repeats while loading. */
  var EYES = '<svg class="mp-pr-eyes" viewBox="90 360 844 260"><g class="mp-pr-face"><path class="mp-pr-l" d="M115 425C113 425 110 427 110 428C107 431 106 436 107 440C108 442 121 459 128 467C134 474 135 477 132 480C131 482 126 488 121 493C108 507 107 509 107 514C107 518 110 522 114 523C116 524 117 524 120 523C123 522 123 522 136 509C149 495 151 494 154 495C157 496 165 502 166 505C167 508 166 512 162 519C154 531 148 540 148 542C146 546 148 551 151 553C153 554 154 555 156 555C160 555 163 554 166 551C168 549 177 537 180 531C182 527 185 524 188 524C193 522 199 525 202 530C205 534 205 539 202 549C198 561 197 566 197 570C197 574 197 575 198 577C200 579 201 580 202 581C204 582 205 582 206 582C208 582 212 580 214 578C217 574 221 564 225 550C227 544 228 542 232 540C234 539 240 540 244 541C250 544 250 548 250 566C250 579 251 584 253 587C257 593 265 592 268 585C269 584 270 580 270 577C271 574 271 569 272 566C272 564 273 560 273 557C274 550 276 547 279 545C280 544 281 544 286 544C291 544 293 544 295 547C298 549 298 552 300 563C301 573 301 577 304 580C306 583 312 585 315 583C317 582 320 579 321 576C322 575 322 573 322 568C322 564 322 560 321 558C321 556 321 552 320 550C320 543 323 540 330 538C333 537 337 537 339 538C341 539 344 542 345 545C350 558 356 562 364 559C367 558 370 556 371 552C373 549 372 542 368 532C367 528 367 526 369 524C370 522 374 519 379 517C382 515 383 515 385 515C388 515 389 516 395 521C397 523 400 526 401 526C403 527 404 528 408 527C412 527 415 526 417 522C420 516 419 510 413 503C411 501 410 498 409 497C408 494 410 490 417 484C420 481 426 476 430 472C437 465 437 464 439 461C441 455 440 450 437 447C434 445 430 445 427 446C426 447 419 454 410 462C392 480 382 489 370 496C366 498 361 501 360 501C360 502 358 502 358 503C357 504 346 508 342 510C338 511 324 516 321 516C315 518 312 519 308 520C302 521 296 522 280 522C260 522 260 522 241 517C234 515 220 510 210 505C205 503 194 496 188 492C178 485 175 482 168 476C164 473 159 468 156 465C154 463 149 458 146 455C143 451 139 446 137 444C135 442 132 438 130 436C124 426 119 424 115 425Z"/><path class="mp-pr-r" d="M905 425C901 427 898 429 891 439C890 440 887 443 886 445C884 447 881 451 878 454C875 458 870 463 868 465C865 468 860 473 856 476C849 482 846 485 836 492C830 496 819 503 814 505C804 510 790 515 783 517C764 521 764 522 744 522C728 522 722 521 716 520C712 519 709 518 703 516C700 516 686 511 682 510C678 508 667 504 666 503C666 502 664 502 664 501C662 501 658 498 654 496C642 489 632 480 614 462C605 454 598 447 597 446C594 445 590 445 588 447C584 450 583 455 585 461C587 464 588 465 594 472C598 476 604 481 607 484C614 490 616 494 615 497C614 498 613 501 611 503C605 510 604 516 607 522C609 526 612 527 617 527C620 528 621 528 623 526C624 526 627 523 629 521C635 516 636 515 639 515C641 515 642 515 645 517C650 519 654 522 655 524C657 526 657 528 656 532C652 542 652 549 653 552C654 556 657 558 660 559C668 562 674 558 679 545C680 542 683 539 685 538C687 537 691 537 695 538C701 540 704 543 704 550C704 552 703 556 703 558C702 560 702 564 702 568C702 573 702 575 703 576C704 579 707 582 709 583C712 585 718 583 720 580C723 577 724 573 724 563C726 552 726 549 729 547C731 544 733 544 738 544C743 544 744 544 745 545C748 547 750 550 751 557C751 560 752 564 752 566C753 569 753 574 754 577C754 580 755 584 756 585C759 592 768 593 771 587C773 584 774 579 774 566C774 548 774 544 780 541C784 540 790 539 792 540C796 542 797 544 799 550C803 564 807 574 810 578C812 580 816 582 818 582C819 582 820 582 822 581C823 580 824 579 826 577C827 575 827 574 827 570C827 565 826 561 822 549C819 539 819 534 822 530C824 527 826 525 831 524C833 523 834 523 836 524C839 524 842 527 844 531C848 537 856 549 858 551C861 554 864 555 868 555C870 555 871 554 873 553C877 551 878 546 876 542C876 540 870 531 862 519C858 512 857 508 858 505C859 502 867 496 870 495C874 494 875 495 888 509C901 522 901 522 904 523C907 524 908 524 910 523C914 522 917 518 917 514C917 509 916 507 903 493C898 488 893 482 892 480C889 476 890 474 896 467C903 459 916 442 917 440C918 436 917 431 915 428C912 425 908 424 905 425Z"/><path class="mp-pr-spark" d="M952 380c3 16 9 22 25 25-16 3-22 9-25 25-3-16-9-22-25-25 16-3 22-9 25-25Z"/></g></svg>';
  var PEEK = -0.4; /* the lid at full pull: flipped part way open, a peek */
  function spring(z, f) { var w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z); return function (t) { return t <= 0 ? 0 : 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t)); }; }
  function kick(f, d) { return function (t) { return t <= 0 ? 0 : Math.sin(2 * Math.PI * f * t) * Math.exp(-d * t); }; }
  var W_DUR = 1250, W_SNAP = 430, W_BACK = 640, WF = {};
  /* from: the lid it starts at (the peek after a pull, closed when it repeats) */
  function winkFrames(from, centered) {
    var key = from + (centered ? ":center" : "");
    if (WF[key]) return WF[key];
    var PEEK = from;
    var TIN = spring(.72, 2.3), TOUT = spring(.8, 2.1), OPEN = spring(.82, 3.4), SNAP = spring(.74, 4.4), PUNCH = kick(3.6, 12);
    var top = PEEK + (-0.85 - PEEK) * OPEN(W_SNAP / 1000), g = [], r = [], f = [], n = Math.round(W_DUR / 1000 * 90);
    for (var i = 0; i <= n; i++) {
      var ms = W_DUR * i / n, t = TIN(ms / 1000) - TOUT((ms - W_BACK) / 1000);
      var lv = ms < W_SNAP ? PEEK + (-0.85 - PEEK) * OPEN(ms / 1000) : top + (1 - top) * SNAP((ms - W_SNAP) / 1000);
      var p = PUNCH((ms - W_SNAP) / 1000);
      g.push({ transform: "perspective(46px) translateX(" + (centered ? 0 : -8 * t).toFixed(2) + "%) rotateY(" + (-34 * t).toFixed(2) + "deg) rotate(" + (-3 * t).toFixed(2) + "deg)" });
      r.push({ transform: "scaleY(" + lv.toFixed(4) + ")" });
      f.push({ transform: "translateY(" + (40 * p).toFixed(2) + "px) scale(" + (1 - .03 * p).toFixed(4) + ")" });
    }
    var o = function (ms) { return Math.min(1, ms / W_DUR); };
    var k = [{ opacity: 0, transform: "scale(0) rotate(-40deg)", offset: 0 }, { opacity: 0, transform: "scale(0) rotate(-40deg)", offset: o(W_SNAP + 40) }, { opacity: .9, transform: "scale(1) rotate(20deg)", offset: o(W_SNAP + 170), easing: "cubic-bezier(.2,.8,.2,1)" }, { opacity: 0, transform: "scale(.3) rotate(70deg)", offset: o(W_SNAP + 560) }, { opacity: 0, transform: "scale(0)", offset: 1 }];
    return WF[key] = { g: g, r: r, f: f, k: k };
  }
  function playWink(mark, from, duration, centered) {
    if (!mark || !mark.animate) return [];
    var targetLid = mark.querySelector(".mp-pr-r");
    var o = { duration: duration, easing: "linear" };
    var F = winkFrames(from, centered);
    return [mark.animate(F.g, o), targetLid.animate(F.r, o),
      mark.querySelector(".mp-pr-face").animate(F.f, o),
      mark.querySelector(".mp-pr-spark").animate(F.k, o)];
  }
  function wink(from) {
    if (!eyes || !eyes.animate) return;
    if (RM.matches) { eyes.animate([{ opacity: 1 }, { opacity: .45 }, { opacity: 1 }], { duration: 900, easing: "ease-in-out" }); return; }
    playWink(eyes, from, W_DUR);
  }
  function startWinks(repeat) {
    clearInterval(winkT); busyAt = Date.now(); wink(PEEK);
    if (repeat) winkT = setInterval(function () { if (busy) wink(1); }, W_DUR + 250);
  }
  var pendingY = 0, pendingP = 0;

  function isStandalone() {
    return html.classList.contains("mp-standalone") ||
      !!(navigator.standalone) ||
      !!(window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches));
  }

  function mountTip() {
    if (tip) return;
    tip = document.createElement("div");
    tip.className = "mp-pr";
    tip.setAttribute("aria-hidden", "true");
    tip.innerHTML = EYES;
    eyes = tip.firstElementChild;
    lid = eyes.querySelector(".mp-pr-r");
    (document.body || document.documentElement).appendChild(tip);
  }

  function current() {
    if (!isStandalone()) return null;
    for (var i = 0; i < hosts.length; i++) {
      try { if (hosts[i].isActive()) return hosts[i]; } catch (e) {}
    }
    return null;
  }

  function scrollTopOf(el) {
    if (!el || el === window) return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    return el.scrollTop || 0;
  }

  function isScrollable(el) {
    if (!el || el === document || el === document.documentElement || el === document.body) return false;
    try {
      var st = getComputedStyle(el);
      var oy = st.overflowY;
      if (oy !== "auto" && oy !== "scroll" && oy !== "overlay") return false;
      return el.scrollHeight > el.clientHeight + 1;
    } catch (e) { return false; }
  }

  function scrollerFrom(target, host) {
    if (host && host.scroller) {
      try {
        var s = host.scroller();
        if (s) return s;
      } catch (e) {}
    }
    var el = target;
    while (el && el !== document && el !== document.documentElement) {
      if (isScrollable(el)) return el;
      el = el.parentElement;
    }
    return window;
  }

  function contentEl(host) {
    if (host && typeof host.content === "function") {
      try { return host.content() || null; } catch (e) { return null; }
    }
    return document.querySelector("#product.on, #shop.on, #cart.on");
  }

  function sheetOpen() {
    return !!(html.classList.contains("mp-pay-open") || document.querySelector("#mp-dock.is-profile-bar"));
  }

  function isChrome(t) {
    /* Fixed directory search owns its touch stream, even at the top of its result list. */
    if (t && t.nodeType === 3) t = t.parentElement;
    return !!(t && t.closest && t.closest("#nav, .nav-wrap, #mp-dock, #mpd-scrim, .hero, .mp-pr, .chat-inputrow, .chat-inputbar, .chat-plus-menu, .mp-sheet, .mp-pay-sheet, .gl-nav, input, textarea, select"));
  }

  /* 1:1 for the first 24px, then rubber resistance. GPU transform only. */
  function resisted(dy) {
    if (dy <= 24) return dy;
    var extra = dy - 24, max = 140;
    return 24 + extra * (1 - extra / (extra + max));
  }

  var settleTimers = new WeakMap();
  function setY(el, y, dragging) {
    if (!el) return;
    /* The Shop footer is outside the pull target. Move it with the catalog
       so it never slides under the translucent VIP and Stars cards. */
    var footer = el.id === "shop" ? document.querySelector("footer.mp-end") : null;
    var transition = dragging || RM.matches ? "none" : "transform .38s cubic-bezier(.32,.86,.28,1)";
    var transform = y ? "translate3d(0," + y.toFixed(2) + "px,0)" : "";
    function apply(node) {
      clearTimeout(settleTimers.get(node));
      node.style.transition = transition;
      node.style.transform = transform;
      if (!y && !dragging && !RM.matches) {
        settleTimers.set(node, setTimeout(function () {
          node.style.transition = "";
          settleTimers.delete(node);
        }, 400));
      }
    }
    apply(el);
    if (footer) apply(footer);
  }

  function paintTip(p, y, dragging) {
    if (!tip) return;
    var reveal = natTop == null || !dragging ? p : Math.min(p, Math.max(0, Math.min(1, (natTop + y - pillBottom) / pocketGap)));
    tip.style.transform = "translate3d(0," + ((1 - reveal) * 5).toFixed(2) + "px,0) scale(" + (0.86 + 0.14 * reveal).toFixed(3) + ")";
    tip.style.opacity = String(reveal);
    /* the right eye peeks open over the last stretch of the pull */
    if (lid && !busy) lid.style.transform = "scaleY(" + (1 - (1 - PEEK) * Math.max(0, (p - 0.45) / 0.55)).toFixed(3) + ")";
  }

  function hide() {
    if (!busy && locked !== 1 && tip) {
      tip.classList.remove("is-on", "is-dragging", "is-busy");
      tip.style.transform = "";
      tip.style.opacity = "";
      if (lid) lid.style.transform = "";
    }
  }

  /* A single pocket: 12px from the status area or fixed Globe controls,
     then the wink, then 12px to the first painted content. Measure only
     once per gesture; moving frames still write transforms only. */
  var GAP = 12, pocketGap = GAP, natTop = null, pillBottom = 0, restY = REST;
  function seen(e) {
    var st = getComputedStyle(e);
    if (st.display === "none" || st.visibility === "hidden" || st.position === "fixed" || +st.opacity === 0) return 0;
    var r = e.getBoundingClientRect();
    if (!r.height || !r.width) return 0;
    if (/^(IMG|SVG|CANVAS|VIDEO|BUTTON|INPUT|TEXTAREA|H1|H2|H3|P)$/i.test(e.tagName)) return 2;
    if ((st.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor)) || st.backgroundImage !== "none" || parseFloat(st.borderTopWidth) > 0) return 2;
    for (var n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) return 2;
    return 1;
  }
  function firstSeenTop(root) {
    var stack = [].slice.call(root.children).reverse(), guard = 0;
    while (stack.length && guard++ < 400) {
      var e = stack.pop(), k = seen(e);
      // Grim's layout wrapper is clear; the incoming bubble is its visual edge.
      if (k && e.id === "mp-shop-ask") {
        var bubble = e.querySelector(".mp-ap-messages .mp-ap-bubble");
        if (bubble && seen(bubble)) return bubble.getBoundingClientRect().top;
      }
      if (k === 2) return e.getBoundingClientRect().top;
      if (k === 1) for (var i = e.children.length - 1; i >= 0; i--) stack.push(e.children[i]);
    }
    return null;
  }
  function measurePocket() {
    natTop = pullEl ? firstSeenTop(pullEl) : null;
    var rail = active.chrome && active.chrome(), bottom = rail && rail.getBoundingClientRect().bottom;
    pocketGap = bottom > 0 && active.chromeGap > 0 ? active.chromeGap : GAP;
    tip.style.setProperty("--mp-pr-gap", pocketGap + "px");
    if (bottom > 0) tip.style.setProperty("--mp-pr-anchor", bottom + "px");
    else tip.style.removeProperty("--mp-pr-anchor");
    pillBottom = parseFloat(getComputedStyle(tip).top) + tip.offsetHeight;
    restY = natTop == null ? REST : Math.max(0, pillBottom + pocketGap - natTop);
  }

  function settleMs() { return RM.matches ? 0 : 380; }

  function finish(el) {
    /* let the wink land and the eyes turn back before the page settles */
    var wait = RM.matches ? 0 : busyAt + W_DUR - 120 - Date.now();
    if (wait > 0) { setTimeout(function () { finish(el); }, wait); return; }
    busy = 0;
    clearInterval(winkT);
    html.classList.remove("mp-pr-hold");
    if (tip) tip.classList.remove("is-busy", "is-dragging");
    setY(el, 0, false);
    paintTip(0, 0, false);
    setTimeout(hide, settleMs());
  }

  function onStart(ev) {
    if (busy || !ev.touches || ev.touches.length !== 1) return;
    var host = current();
    if (!host || sheetOpen() || (ev.target && ev.target.closest && ev.target.closest(".mp-pay-sheet"))) {
      startY = null;
      return;
    }
    if (isChrome(ev.target)) { startY = null; return; }
    var sc = scrollerFrom(ev.target, host);
    if (scrollTopOf(sc) > 1) { startY = null; return; }
    active = host;
    pullEl = contentEl(host);
    startY = ev.touches[0].clientY;
    startX = ev.touches[0].clientX;
    locked = 0;
    dist = 0;
    armed = 0;
  }

  function onMove(ev) {
    if (busy || startY === null || !active) return;
    if (!ev.touches || !ev.touches.length) return;
    var y = ev.touches[0].clientY, x = ev.touches[0].clientX;
    var dy = y - startY, dx = x - startX;
    if (!locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (!(dy > 0 && dy > Math.abs(dx) * 1.25)) { locked = -1; startY = null; return; }
      locked = 1;
      mountTip();
      measurePocket();
      tip.classList.add("is-on", "is-dragging"); tip.classList.remove("is-busy");
      html.classList.add("mp-pr-hold");
      if (pullEl) { pullEl.style.transition = "none"; pullEl.style.willChange = "transform"; }
    }
    if (locked !== 1) return;
    if (ev.cancelable) ev.preventDefault();
    dist = Math.max(0, dy);
    // At the release threshold the pocket already fits, even under a tall rail.
    // On Reduce Motion, avoid elastically dragging beyond the settled distance.
    pendingY = RM.matches ? restY * Math.min(1, resisted(dist) / THRESH)
      : resisted(dist) * Math.max(1, restY / THRESH);
    pendingP = Math.max(0, Math.min(1, resisted(dist) / THRESH));
    if (!raf) {
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (busy || !active || locked !== 1) return;
        paintTip(pendingP, pendingY, true);
        setY(pullEl, pendingY, true);
      });
    }
    if (pendingP >= 1 && !armed) {
      armed = 1;
      try { navigator.vibrate && navigator.vibrate(10); } catch (e) {}
    }
    if (pendingP < 1) armed = 0;
  }

  function onEnd() {
    if (busy) return;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (tip) tip.classList.remove("is-dragging");
    var host = active, el = pullEl;
    if (startY === null || locked !== 1 || !host) {
      startY = null; locked = 0; active = null; pullEl = null;
      html.classList.remove("mp-pr-hold");
      hide();
      return;
    }
    var go = resisted(dist) >= THRESH && !sheetOpen() && host.isActive();
    startY = null; locked = 0; active = null; dist = 0;
    if (!go) {
      html.classList.remove("mp-pr-hold");
      if (el) el.style.willChange = "";
      setY(el, 0, false);
      paintTip(0, 0, false);
      pullEl = null;
      setTimeout(hide, settleMs());
      return;
    }
    busy = 1;
    mountTip();
    if (tip) { tip.classList.add("is-busy", "is-on"); tip.classList.remove("is-dragging"); }
    setY(el, restY, false);
    paintTip(1, restY, false);
    startWinks(!host.singleWink);
    /* Settle first, then refetch, so the spring is never blocked by a shop re-render. */
    setTimeout(function () {
      var done = false;
      function once() {
        if (done) return;
        done = true;
        if (el) el.style.willChange = "";
        finish(el);
        pullEl = null;
      }
      var p = null;
      try { p = host.refresh(); } catch (e) { once(); return; }
      if (p && typeof p.then === "function") p.then(once, once);
      else once();
    }, settleMs());
  }

  function bind() {
    if (bound) return;
    bound = true;
    var opts = { capture: true, passive: true };
    var move = { capture: true, passive: false };
    document.addEventListener("touchstart", onStart, opts);
    document.addEventListener("touchmove", onMove, move);
    document.addEventListener("touchend", onEnd, opts);
    document.addEventListener("touchcancel", onEnd, opts);
  }

  // Reuse the same mark and springs in a small inline loading state.
  var inboxWinkOnce = false;
  function mountWink(holder) {
    holder.insertAdjacentHTML("beforeend", EYES);
    var mark = holder.lastElementChild, motions = [], observer, visible = false, disposed = false;
    mark.setAttribute("aria-hidden", "true");
    mark.setAttribute("focusable", "false");
    function stop() { motions.forEach(function (a) { a.cancel(); }); motions = []; }
    function setVisible(next) {
      visible = next;
      if (disposed || RM.matches) return stop();
      if (!visible || holder.dataset.winkPlayed || inboxWinkOnce) return;
      holder.dataset.winkPlayed = "true";
      inboxWinkOnce = true;
      motions = playWink(mark, 1, W_DUR, true);
    }
    setVisible(holder.isConnected);
    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver(function (records) { setVisible(records[0].isIntersecting); });
      observer.observe(holder);
    }
    var preferenceChanged = function () { setVisible(visible); };
    RM.addEventListener?.("change", preferenceChanged);
    return function () { disposed = true; if (observer) observer.disconnect(); RM.removeEventListener?.("change", preferenceChanged); stop(); mark.remove(); };
  }
  window.MPPullRefresh = { attach: attach, isStandalone: isStandalone, mountWink: mountWink };
  document.dispatchEvent(new Event("mp-pull-refresh-ready"));

})();

/* Default hook: shop, product and Bag pages, home-screen app only. */
(function () {
  function whenReady(fn) {
    if (document.readyState === "complete" || document.readyState === "interactive") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }
  whenReady(function () {
    if (!window.MPPullRefresh) return;
    MPPullRefresh.attach({
      isActive: function () {
        return !!(window.MPPullRefresh.isStandalone && MPPullRefresh.isStandalone()) &&
          !!document.querySelector("#shop.on, #product.on, #cart.on");
      },
      content: function () { return document.querySelector("#product.on, #shop.on, #cart.on"); },
      refresh: function () {
        if (window.MPShop && typeof MPShop.refreshInPlace === "function") {
          var p = MPShop.refreshInPlace();
          if (p && typeof p.then === "function") return p;
        }
        return Promise.resolve();
      }
    });
  });
})();
