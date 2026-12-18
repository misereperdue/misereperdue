// Keep the same choice on every viewer and surface. Some historic payloads have
// only an account name, so use that identity everywhere rather than mix IDs.
(function () {
  "use strict";
  var count = 12;
  function slot(name) {
    var key = String(name || "").trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{1,16}$/.test(key)) return 1;
    var h = 0x811c9dc5;
    for (var i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    // Avalanche the trailing bits before bucketing short and related names.
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    return ((h ^ (h >>> 16)) >>> 0) % count + 1;
  }
  function url(name) { return "/img/default-avatar/beam-" + slot(name) + ".svg?v=2"; }
  window.MPDefaultAvatar = Object.freeze({ url: url, slot: slot, count: count });
})();
