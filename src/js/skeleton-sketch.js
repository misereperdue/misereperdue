/* Sketch loading skeletons (dc picked style H, Dec 9): every placeholder shape gets a hairline outline that a
   glowing pen draws like ink, the shape fills in softly, then everything fades and it starts again.
   The fill is pure CSS on the shape itself, so a shape still breathes before (or without) this script; this file
   only adds the drawn outline. Each shape is watched with one ResizeObserver: drawn when it first has a size,
   redrawn if it changes, and let go once it leaves the page. Shapes within one skeleton draw one after another. */
(function () {
  "use strict";
  if (!window.ResizeObserver || !window.MutationObserver) return;
  var SHAPES = ".fd-skel-row>i,.fd-skel-row b,.fd-skline,.fd-compose.is-pending .fd-skav,.chat-skel-av,.chat-skel-b,.dz-skel-av,.dz-skel-row>span>i,.dz-skel-chart,.mp-skel,.forum-skel-line,.forum-skel-pill,.forum-skel-tag,.forum-skel-media,.forum-skel-chip";
  var GROUP = ".fd-skel,.chat-skel,.dz-skel,.forum-skel,.fd-compose,ul,ol";
  var NS = "http://www.w3.org/2000/svg";
  var seen = new WeakSet();

  function outline(w, h, r) {
    r = Math.max(0, Math.min(r, h / 2, w / 2));
    var a = " A " + r + " " + r + " 0 0 1 ";
    return "M " + r + " .5 H " + (w - r) + a + (w - .5) + " " + r + " V " + (h - r) + a + (w - r) + " " + (h - .5) +
      " H " + r + a + ".5 " + (h - r) + " V " + r + a + r + " .5 Z";
  }
  function draw(el, w, h) {
    if (w < 2 || h < 2) return;
    var old = el.querySelector(":scope>.mp-sk-out");
    if (old && old._w === w && old._h === h) return;
    old && old.remove();
    var r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, d = outline(w, h, r);
    var s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    s.setAttribute("class", "mp-sk-out"); s.setAttribute("aria-hidden", "true");
    s.setAttribute("viewBox", "0 0 " + w + " " + h); s.setAttribute("width", w); s.setAttribute("height", h);
    p.setAttribute("d", d); p.setAttribute("pathLength", "100");
    s.appendChild(p); s._w = w; s._h = h;
    el.appendChild(s);
    /* the pen tip rides the first shape of each skeleton */
    if (el.style.getPropertyValue("--skn") === "0") {
      var pen = el.querySelector(":scope>.mp-sk-pen") || document.createElement("i");
      pen.className = "mp-sk-pen"; pen.setAttribute("aria-hidden", "true");
      pen.style.offsetPath = 'path("' + d + '")';
      pen.parentNode || el.appendChild(pen);
    }
  }
  var ro = new ResizeObserver(function (es) {
    es.forEach(function (e) {
      var el = e.target;
      if (!el.isConnected) { ro.unobserve(el); seen.delete(el); return; }
      var b = e.borderBoxSize && e.borderBoxSize[0], w = b ? b.inlineSize : el.offsetWidth, h = b ? b.blockSize : el.offsetHeight;
      draw(el, Math.round(w), Math.round(h));
    });
  });
  function take(root) {
    var list = root.matches && root.matches(SHAPES) ? [root] : [];
    if (root.querySelectorAll) list = list.concat([].slice.call(root.querySelectorAll(SHAPES)));
    list.forEach(function (el) {
      if (seen.has(el)) return;
      seen.add(el);
      var g = el.parentElement && el.parentElement.closest(GROUP);
      var n = g ? (g._skn = (g._skn || 0) + 1) - 1 : 0;
      el.style.setProperty("--skn", String(n));
      ro.observe(el);
    });
  }
  function start() {
    take(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { n.nodeType === 1 && take(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  document.body ? start() : document.addEventListener("DOMContentLoaded", start);
})();
