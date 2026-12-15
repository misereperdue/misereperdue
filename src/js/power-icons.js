// Scalable molded badges for the Power catalog. The asset includes its own bevel and tilt.
// Unknown IDs keep the caller's original icon fallback (account badges are separate).
(function () {
  "use strict";
  var ids = ["glow", "ink", "bubble", "echo", "glitch", "melt", "aura", "halo", "rgb", "sphere", "hat", "couture", "louis", "charm", "diamond", "emerald", "ruby", "heart"];
  var displayNames = { couture: "Chanel", louis: "Louis", heart: "Dark Ruby" };
  window.MPPowerName = function (id, fallback) {
    return Object.prototype.hasOwnProperty.call(displayNames, id) ? displayNames[id] : fallback;
  };
  window.MPPowerIcon = function (id, cls) {
    if (ids.indexOf(id) === -1) return "";
    var suffix = cls && /^[a-zA-Z0-9 _-]+$/.test(cls) ? " " + cls : "";
    return '<img class="mp-pow-badge' + suffix + '" src="/img/powers/badges/' + id + '.svg?v=1" width="128" height="128" alt="" decoding="async" draggable="false">';
  };
})();
