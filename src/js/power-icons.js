// Scalable molded badges for the Power catalog. The asset includes its own bevel and tilt.
// Unknown IDs keep the caller's original icon fallback (account badges are separate).
(function () {
  "use strict";
  // Intrinsic badge angles; the compact profile positions compensate for these.
  var artAngles = { aura: -4, bubble: -10, charm: -11, couture: -8, diamond: 6, echo: 5, emerald: -3, glitch: -6, glow: -7, halo: 7, hat: 9, heart: -12, ink: 8, louis: 4, melt: 11, rgb: -9, ruby: 10, sphere: -24 };
  var displayNames = { couture: "Chanel", louis: "Louis", heart: "Dark Ruby" };
  window.MPPowerName = function (id, fallback) {
    return Object.prototype.hasOwnProperty.call(displayNames, id) ? displayNames[id] : fallback;
  };
  window.MPPowerIcon = function (id, cls) {
    if (!Object.prototype.hasOwnProperty.call(artAngles, id)) return "";
    var suffix = cls && /^[a-zA-Z0-9 _-]+$/.test(cls) ? " " + cls : "";
    return '<img class="mp-pow-badge' + suffix + '" src="/img/powers/badges/' + id + '.svg?v=' + (id === "rgb" ? "3" : id === "hat" ? "2" : "1") + '" style="--power-art-angle:' + artAngles[id] + 'deg" width="128" height="128" alt="" decoding="async" draggable="false">';
  };
})();
