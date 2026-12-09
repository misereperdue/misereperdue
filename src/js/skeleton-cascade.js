/* Cascade loading skeletons (dc picked style C, Dec 9): the placeholders light up one after another, top to bottom.
   The animation is all CSS; this only numbers each shape within its skeleton (--skn) so the wave runs in order across
   rows, whatever page drew it. New skeletons are picked up as they're added. */
(function () {
  "use strict";
  if (!window.MutationObserver) return;
  var SHAPES = ".fd-skel-row>i,.fd-skel-row b,.fd-skline,.fd-compose.is-pending .fd-skav,.chat-skel-av,.chat-skel-b,.dz-skel-av,.dz-skel-row>span>i,.dz-skel-chart,.mp-skel,.forum-skel-line,.forum-skel-pill,.forum-skel-tag,.forum-skel-media,.forum-skel-chip";
  var GROUP = ".fd-skel,.chat-skel,.dz-skel,.forum-skel,.fd-compose,ul,ol";
  /* each skeleton is numbered from 0 in page order every time shapes land in it (pages redraw their skeletons) */
  function take(root) {
    var list = root.matches && root.matches(SHAPES) ? [root] : [];
    if (root.querySelectorAll) list = list.concat([].slice.call(root.querySelectorAll(SHAPES)));
    var groups = [];
    list.forEach(function (el) {
      var g = el.parentElement && el.parentElement.closest(GROUP);
      if (!g) el.style.setProperty("--skn", "0");
      else if (groups.indexOf(g) < 0) groups.push(g);
    });
    groups.forEach(function (g) {
      [].forEach.call(g.querySelectorAll(SHAPES), function (el, i) { el.style.setProperty("--skn", String(i)); });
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
