/* Misère Perdue · Streets — art: designer textures, HUD illustrations and the Three.js 3D renderer (window.MPStreetsArt / MPStreets3D). */
(function () {
  "use strict";
  function cnv(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h || w; return c; }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function noise(g, w, h, n, cols, r0, r1, R) { for (var i = 0; i < n; i++) { g.fillStyle = cols[(R() * cols.length) | 0]; var r = r0 + R() * (r1 - r0); g.beginPath(); g.arc(R() * w, R() * h, r, 0, 7); g.fill(); } }
  // Chrome Hearts style fleur cross
  function chCross(g, x, y, s, fill, stroke) {
    g.save(); g.translate(x, y); g.scale(s / 20, s / 20); g.beginPath();
    g.moveTo(-2.4, -10); g.lineTo(2.4, -10); g.lineTo(2.4, -3); g.lineTo(9, -3); g.lineTo(9, 2); g.lineTo(2.4, 2); g.lineTo(2.4, 12); g.lineTo(-2.4, 12); g.lineTo(-2.4, 2); g.lineTo(-9, 2); g.lineTo(-9, -3); g.lineTo(-2.4, -3); g.closePath();
    [[0, -11.5], [0, 13.5], [10.5, -0.5], [-10.5, -0.5]].forEach(function (p) { g.moveTo(p[0] + 2.6, p[1]); g.arc(p[0], p[1], 2.6, 0, 7); });
    g.fillStyle = fill; g.fill(); if (stroke) { g.lineWidth = 1.4; g.strokeStyle = stroke; g.stroke(); } g.restore();
  }
  function quatre(g, x, y, s, col) { g.fillStyle = col; for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * s * 0.45, y + Math.sin(a) * s * 0.45, s * 0.42, 0, 7); g.fill(); } g.fillStyle = "rgba(60,38,22,1)"; g.beginPath(); g.arc(x, y, s * 0.22, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, s * 0.1, 0, 7); g.fill(); }
  function star4(g, x, y, s, col) { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.3, y - s * 0.3); g.lineTo(x + s, y); g.lineTo(x + s * 0.3, y + s * 0.3); g.lineTo(x, y + s); g.lineTo(x - s * 0.3, y + s * 0.3); g.lineTo(x - s, y); g.lineTo(x - s * 0.3, y - s * 0.3); g.closePath(); g.fill(); }
  function lvMark(g, x, y, s, col) { g.save(); g.fillStyle = col; g.font = "italic 700 " + s + "px Didot, 'Bodoni 72', Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("L", x - s * 0.14, y - s * 0.04); g.fillText("V", x + s * 0.16, y + s * 0.08); g.restore(); }
  function ccMark(g, x, y, s, col, lw) { g.save(); g.strokeStyle = col; g.lineWidth = lw || s * 0.16; g.lineCap = "butt"; g.beginPath(); g.arc(x - s * 0.22, y, s * 0.4, 0.75, 5.53); g.stroke(); g.beginPath(); g.arc(x + s * 0.22, y, s * 0.4, -2.39, 2.39); g.stroke(); g.restore(); }
  var T = {};
  function memo(k, f) { return T[k] || (T[k] = f()); }
  var TEX = {
    lv: function () { return memo("lv", function () { var c = cnv(256), g = c.getContext("2d"), R = rnd(3); g.fillStyle = "#4b301d"; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 900, ["rgba(0,0,0,.12)", "rgba(255,220,170,.05)"], 0.5, 1.6, R); var gold = "#d6b072";
      for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) { var cx = x * 64 + (y % 2 ? 32 : 0) + 16, cy = y * 64 + 16, k = (x + y) % 3; if (k === 0) lvMark(g, cx, cy, 22, gold); else if (k === 1) quatre(g, cx, cy, 11, gold); else { star4(g, cx, cy, 11, gold); g.fillStyle = "#4b301d"; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill(); } if (cx > 230) { if (k === 0) lvMark(g, cx - 256, cy, 22, gold); else quatre(g, cx - 256, cy, 11, gold); } } return c; }); },
    damier: function () { return memo("damier", function () { var c = cnv(128), g = c.getContext("2d"); for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#26272b" : "#45474d"; g.fillRect(x * 16, y * 16, 16, 16); } g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; for (var i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } g.font = "700 7px Georgia,serif"; g.fillStyle = "rgba(200,200,205,.5)"; g.fillText("L.V.", 20, 42); return c; }); },
    tweed: function () { return memo("tweed", function () { var c = cnv(256), g = c.getContext("2d"), R = rnd(9); g.fillStyle = "#151515"; g.fillRect(0, 0, 256, 256); for (var i = 0; i < 2600; i++) { var x = R() * 256, y = R() * 256, l = 3 + R() * 7, a = (R() < 0.5 ? 0 : Math.PI / 2) + (R() - 0.5) * 0.5; g.strokeStyle = R() < 0.42 ? "rgba(240,236,228," + (0.5 + R() * 0.5) + ")" : R() < 0.5 ? "rgba(90,90,95,.7)" : "rgba(0,0,0,.8)"; g.lineWidth = 1 + R() * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } noise(g, 256, 256, 300, ["rgba(255,255,255,.55)"], 0.8, 1.8, R); return c; }); },
    chzip: function () { return memo("chzip", function () { var c = cnv(256), g = c.getContext("2d"), R = rnd(5); g.fillStyle = "#121214"; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 1400, ["rgba(255,255,255,.025)", "rgba(0,0,0,.25)"], 0.6, 1.4, R);
      [[64, 70, 46], [192, 70, 46], [64, 190, 46], [192, 190, 46]].forEach(function (p) { chCross(g, p[0], p[1], p[2], "#060606", "rgba(220,224,232,.85)"); chCross(g, p[0] - 1, p[1] - 1, p[2] * 0.86, "rgba(40,30,28,1)"); });
      g.font = "700 18px 'Old English Text MT', 'UnifrakturMaguntia', Georgia, serif"; g.fillStyle = "rgba(225,228,235,.9)"; g.textAlign = "center"; g.fillText("Chrome Hearts", 128, 132); return c; }); },
    puffer: function () { return memo("puffer", function () { var c = cnv(128, 256), g = c.getContext("2d"); for (var y = 0; y < 256; y += 32) { var gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, "#050608"); gr.addColorStop(0.35, "#3b4150"); gr.addColorStop(0.55, "#1a1d25"); gr.addColorStop(1, "#040506"); g.fillStyle = gr; g.fillRect(0, y, 128, 32); } return c; }); },
    moto: function () { return memo("moto", function () { var c = cnv(256), g = c.getContext("2d"), R = rnd(11); g.fillStyle = "#2a2b2f"; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 1800, ["rgba(0,0,0,.25)", "rgba(255,255,255,.04)"], 0.5, 2.2, R); g.strokeStyle = "#cfd3da"; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 0); g.lineTo(150, 256); g.stroke(); g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(44, 0); g.lineTo(154, 256); g.stroke(); g.setLineDash([]); return c; }); },
    varsity: function () { return memo("varsity", function () { var c = cnv(256), g = c.getContext("2d"), R = rnd(13); g.fillStyle = "#1b2238"; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 2000, ["rgba(255,255,255,.04)", "rgba(0,0,0,.2)"], 0.5, 1.5, R); g.fillStyle = "#e9dcc0"; g.fillRect(0, 0, 256, 14); g.fillStyle = "#4b301d"; g.fillRect(0, 14, 256, 6); g.fillStyle = "#e9dcc0"; g.beginPath(); g.arc(70, 100, 34, 0, 7); g.fill(); g.fillStyle = "#4b301d"; g.beginPath(); g.arc(70, 100, 30, 0, 7); g.fill(); lvMark(g, 70, 100, 40, "#e9dcc0"); for (var x = 0; x < 256; x += 6) { g.fillStyle = x % 12 ? "#e9dcc0" : "#4b301d"; g.fillRect(x, 236, 6, 20); } return c; }); },
    hoodie: function () { return memo("hoodie", function () { var c = cnv(64), g = c.getContext("2d"), R = rnd(17); g.fillStyle = "#2a2f3c"; g.fillRect(0, 0, 64, 64); noise(g, 64, 64, 200, ["rgba(255,255,255,.04)", "rgba(0,0,0,.2)"], 0.5, 1.2, R); return c; }); },
    knit: function () { return memo("knit", function () { var c = cnv(128), g = c.getContext("2d"); g.fillStyle = "#121a33"; g.fillRect(0, 0, 128, 128); for (var x = 0; x < 128; x += 8) { g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(x, 0, 3, 128); } return c; }); },
    trucker: function () { return memo("trucker", function () { var c = cnv(256, 128), g = c.getContext("2d"); g.fillStyle = "#0c0c0e"; g.fillRect(0, 0, 256, 128); for (var y = 0; y < 128; y += 5) for (var x = 128; x < 256; x += 5) { g.fillStyle = "#2a2a2e"; g.fillRect(x + (y % 10 ? 2 : 0), y, 2.4, 2.4); } chCross(g, 64, 64, 60, "#e8eaef", "#8d929c"); g.font = "700 14px 'Old English Text MT', Georgia, serif"; g.fillStyle = "#e8eaef"; g.textAlign = "center"; g.fillText("Chrome Hearts", 64, 120); return c; }); },
    brick: function (k) { return memo("brick" + k, function () { var cols = ["#5a2c22", "#3a2a3e", "#2b3b3a", "#5b4422"], c = cnv(128), g = c.getContext("2d"), R = rnd(20 + k); g.fillStyle = cols[k % 4]; g.fillRect(0, 0, 128, 128); g.strokeStyle = "rgba(0,0,0,.35)"; for (var y = 0; y < 128; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); for (var x = (y / 8) % 2 ? 0 : 8; x < 128; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } }
      for (var wy = 18; wy < 128; wy += 54) for (var wx = 16; wx < 128; wx += 44) { var lit = R() < 0.7; g.fillStyle = lit ? "#ffcf80" : "#10131c"; g.fillRect(wx, wy, 18, 24); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(wx + 8, wy, 2, 24); } return c; }); },
    facade: function (k) { return memo("fac" + k, function () { var c = cnv(256), g = c.getContext("2d"), R = rnd(40 + k); g.fillStyle = k === 1 ? "#0d1220" : k === 2 ? "#10141c" : "#121520"; g.fillRect(0, 0, 256, 256); var w = k === 1 ? 10 : 14, h = k === 1 ? 14 : 18;
      for (var y = 6; y < 256; y += h + 8) for (var x = 5; x < 256; x += w + 6) { var r = R(), col = r < 0.42 ? "#0a0d14" : r < 0.72 ? (k === 1 ? "#8fd8ff" : "#ffc978") : r < 0.88 ? "#5fa8d8" : "#ffe7b0"; g.fillStyle = col; g.globalAlpha = r < 0.42 ? 1 : 0.55 + R() * 0.45; g.fillRect(x, y, w, h); } g.globalAlpha = 1; return c; }); },
    glow: function () { return memo("glow", function () { var c = cnv(128), g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c; }); },
    awning: function (k) { return memo("aw" + k, function () { var c = cnv(64), g = c.getContext("2d"), cols = [["#c8102e", "#f1ece2"], ["#1f6f4a", "#f1ece2"], ["#f5b83d", "#2a1a10"], ["#2b4eff", "#f1ece2"]][k % 4]; for (var x = 0; x < 64; x += 8) { g.fillStyle = cols[(x / 8) % 2]; g.fillRect(x, 0, 8, 64); } return c; }); },
    road: function () { return memo("road", function () { var c = cnv(256), g = c.getContext("2d"), R = rnd(77); g.fillStyle = "#0b0e15"; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 2200, ["rgba(255,255,255,.025)", "rgba(0,0,0,.35)", "rgba(120,150,220,.03)"], 0.5, 1.6, R); for (var i = 0; i < 10; i++) { g.fillStyle = "rgba(90,120,190,.06)"; g.beginPath(); g.ellipse(R() * 256, R() * 256, 10 + R() * 30, 4 + R() * 10, R() * 3, 0, 7); g.fill(); } return c; }); },
    side: function () { return memo("side", function () { var c = cnv(128), g = c.getContext("2d"); g.fillStyle = "#171b26"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = 1.5; for (var i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } return c; }); },
    medkit: function () { return memo("medkit", function () { var c = cnv(64), g = c.getContext("2d"); g.fillStyle = "#eef1f6"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#e0213f"; g.fillRect(26, 12, 12, 40); g.fillRect(12, 26, 40, 12); return c; }); }
  };
  /* ---------- HUD illustrations (2D) ---------- */
  function pat(g, t) { return g.createPattern(t, "repeat"); }
  function shape(g, fill, stroke, lw) { if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.2; g.stroke(); } }
  function icon(g, it, S) {
    g.save(); g.scale(S / 48, S / 48); g.lineJoin = g.lineCap = "round";
    var gold = "#e3c271", silver = "#d8dbe2";
    switch (it) {
      case "lv_bucket": g.beginPath(); g.moveTo(10, 30); g.quadraticCurveTo(12, 10, 24, 10); g.quadraticCurveTo(36, 10, 38, 30); g.closePath(); shape(g, pat(g, TEX.lv()), "#2a1a0e"); g.beginPath(); g.moveTo(3, 36); g.quadraticCurveTo(24, 26, 45, 36); g.quadraticCurveTo(24, 42, 3, 36); shape(g, pat(g, TEX.lv()), "#2a1a0e"); break;
      case "ch_trucker": g.beginPath(); g.moveTo(8, 32); g.quadraticCurveTo(8, 10, 24, 10); g.quadraticCurveTo(40, 10, 40, 32); g.closePath(); shape(g, "#0d0d0f", "#3a3a40"); g.beginPath(); g.ellipse(32, 34, 14, 4, -0.1, 0, 7); shape(g, "#0d0d0f", "#3a3a40"); chCross(g, 22, 22, 16, "#eceef2"); break;
      case "chanel_cap": g.beginPath(); g.moveTo(8, 32); g.quadraticCurveTo(8, 10, 24, 10); g.quadraticCurveTo(40, 10, 40, 32); g.closePath(); shape(g, pat(g, TEX.tweed()), "#000"); g.beginPath(); g.ellipse(32, 34, 14, 4, -0.1, 0, 7); shape(g, "#0d0d0d"); ccMark(g, 23, 22, 14, gold, 2.2); break;
      case "moncler_beanie": g.beginPath(); g.moveTo(9, 34); g.quadraticCurveTo(9, 8, 24, 8); g.quadraticCurveTo(39, 8, 39, 34); g.closePath(); shape(g, pat(g, TEX.knit()), "#060a18"); g.fillStyle = "#0f1730"; g.fillRect(8, 30, 32, 8); g.fillStyle = "#fff"; g.beginPath(); g.arc(24, 33, 4, 0, 7); g.fill(); g.fillStyle = "#c8102e"; g.fillRect(21.5, 30.5, 1.6, 5); g.fillStyle = "#1c3a8a"; g.fillRect(25, 30.5, 1.6, 5); break;
      case "ch_zip": case "moncler_maya": case "chanel_boucle": case "ro_moto": case "lv_varsity":
        g.beginPath(); g.moveTo(17, 6); g.lineTo(6, 11); g.lineTo(3, 32); g.lineTo(10, 33); g.lineTo(11, 43); g.lineTo(37, 43); g.lineTo(38, 33); g.lineTo(45, 32); g.lineTo(42, 11); g.lineTo(31, 6); g.quadraticCurveTo(24, 11, 17, 6); g.closePath();
        var f = it === "ch_zip" ? pat(g, TEX.chzip()) : it === "moncler_maya" ? pat(g, TEX.puffer()) : it === "chanel_boucle" ? pat(g, TEX.tweed()) : it === "ro_moto" ? pat(g, TEX.moto()) : pat(g, TEX.varsity());
        shape(g, f, "#000", 1);
        if (it === "lv_varsity") { g.fillStyle = "#e9dcc0"; g.beginPath(); g.moveTo(6, 11); g.lineTo(3, 32); g.lineTo(10, 33); g.lineTo(13, 13); g.fill(); g.beginPath(); g.moveTo(42, 11); g.lineTo(45, 32); g.lineTo(38, 33); g.lineTo(35, 13); g.fill(); lvMark(g, 18, 22, 9, "#e9dcc0"); }
        if (it === "chanel_boucle") { g.strokeStyle = "#f1ece2"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(17, 6); g.lineTo(24, 43); g.moveTo(31, 6); g.lineTo(24, 43); g.stroke(); g.fillStyle = gold; [[19, 22], [29, 22], [20, 32], [28, 32]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 1.4, 0, 7); g.fill(); }); }
        if (it === "ch_zip") { g.strokeStyle = silver; g.lineWidth = 1.2; g.beginPath(); g.moveTo(24, 10); g.lineTo(24, 43); g.stroke(); chCross(g, 15, 24, 11, "#050505", silver); chCross(g, 33, 24, 11, "#050505", silver); }
        if (it === "moncler_maya") { g.fillStyle = "#fff"; g.beginPath(); g.arc(8, 18, 3.2, 0, 7); g.fill(); g.fillStyle = "#c8102e"; g.fillRect(6, 15.5, 1.5, 5); g.fillStyle = "#1c3a8a"; g.fillRect(8.6, 15.5, 1.5, 5); }
        if (it === "ro_moto") { g.fillStyle = "#3a3b40"; g.beginPath(); g.moveTo(17, 6); g.lineTo(24, 4); g.lineTo(31, 6); g.lineTo(24, 12); g.fill(); }
        break;
      case "lv_damier": g.beginPath(); g.rect(2, 19, 44, 10); shape(g, pat(g, TEX.damier()), "#111"); g.beginPath(); g.rect(15, 15, 18, 18); shape(g, gold, "#9a7a30"); lvMark(g, 24, 24, 15, "#7a5a18"); break;
      case "ch_roller": g.beginPath(); g.rect(2, 19, 44, 10); shape(g, "#141414", "#333"); for (var x = 6; x < 46; x += 8) { g.fillStyle = silver; g.beginPath(); g.arc(x, 24, 1.4, 0, 7); g.fill(); } g.beginPath(); g.rect(14, 14, 20, 20); shape(g, silver, "#777", 1.4); g.strokeStyle = "#7d828c"; g.lineWidth = 1; g.strokeRect(17, 17, 14, 14); chCross(g, 24, 24, 9, "#6d727c"); break;
      case "chanel_chain": g.strokeStyle = gold; g.lineWidth = 2; for (var cx2 = 4; cx2 < 46; cx2 += 5) { g.beginPath(); g.ellipse(cx2, 22 + Math.sin(cx2 / 8) * 2, 3, 2, 0, 0, 7); g.stroke(); } g.strokeStyle = "#111"; g.lineWidth = 1.2; g.beginPath(); for (var lx = 4; lx < 46; lx += 2) g.lineTo(lx, 22 + Math.sin(lx / 8) * 2 + Math.sin(lx) * 1.2); g.stroke(); g.strokeStyle = gold; g.lineWidth = 1.2; g.beginPath(); g.moveTo(24, 24); g.lineTo(24, 32); g.stroke(); g.beginPath(); g.arc(24, 37, 5.5, 0, 7); shape(g, gold, "#9a7a30"); ccMark(g, 24, 37, 7, "#7a5a18", 1.2); break;
      case "ro_geo": g.beginPath(); g.moveTo(4, 40); g.lineTo(6, 14); g.quadraticCurveTo(12, 6, 20, 8); g.lineTo(22, 22); g.quadraticCurveTo(40, 26, 45, 36); g.lineTo(45, 40); g.closePath(); shape(g, "#0b0b0c", "#2b2b2e"); g.beginPath(); g.moveTo(10, 14); g.lineTo(16, 1); g.lineTo(22, 12); g.closePath(); shape(g, "#efe6d2"); g.fillStyle = "#efe6d2"; g.beginPath(); g.moveTo(3, 40); for (var sx = 3; sx < 46; sx += 4) { g.lineTo(sx + 2, 46); g.lineTo(sx + 4, 40); } g.lineTo(46, 38); g.closePath(); g.fill(); break;
      case "lv_trainer": g.beginPath(); g.moveTo(3, 38); g.quadraticCurveTo(4, 22, 15, 21); g.lineTo(25, 26); g.quadraticCurveTo(43, 27, 45, 35); g.lineTo(45, 38); g.closePath(); shape(g, "#f4f3ef", "#9a9aa0"); g.beginPath(); g.moveTo(10, 24); g.quadraticCurveTo(15, 22, 22, 27); g.lineTo(22, 35); g.lineTo(8, 35); g.closePath(); shape(g, pat(g, TEX.lv())); g.fillStyle = "#dfe0e4"; g.fillRect(3, 38, 42, 5); break;
      case "bal_track": g.beginPath(); g.moveTo(3, 37); g.quadraticCurveTo(5, 18, 17, 19); g.lineTo(27, 24); g.quadraticCurveTo(44, 26, 45, 35); g.lineTo(45, 37); g.closePath(); shape(g, "#2a2d34", "#9aa3b5"); g.strokeStyle = "#b9c2d4"; g.lineWidth = 1.6; for (var bi = 0; bi < 4; bi++) { g.beginPath(); g.moveTo(9 + bi * 8, 36); g.quadraticCurveTo(14 + bi * 7, 25, 22 + bi * 6, 26); g.stroke(); } g.fillStyle = "#c9d0dc"; g.beginPath(); g.moveTo(2, 37); g.lineTo(46, 37); g.lineTo(44, 45); g.lineTo(5, 45); g.closePath(); g.fill(); g.fillStyle = "#6c7486"; g.fillRect(5, 41, 38, 1.4); break;
      case "ch_boots": g.beginPath(); g.moveTo(8, 40); g.lineTo(9, 6); g.lineTo(22, 6); g.lineTo(23, 26); g.quadraticCurveTo(42, 27, 44, 36); g.lineTo(44, 40); g.closePath(); shape(g, "#0d0d0f", "#3a3a40"); g.fillStyle = "#1a1a1c"; g.fillRect(6, 40, 40, 6); for (var t2 = 8; t2 < 46; t2 += 5) { g.fillStyle = "#000"; g.fillRect(t2, 44, 2.5, 2); } chCross(g, 16, 20, 9, silver, "#555"); break;
      case "draco": g.fillStyle = "#1c1e22"; g.fillRect(10, 17, 26, 7); g.fillRect(36, 19, 10, 2.4); g.fillStyle = "#8a5228"; g.fillRect(30, 17.5, 10, 5.5); g.beginPath(); g.moveTo(13, 24); g.lineTo(18, 24); g.lineTo(15, 36); g.lineTo(10, 35); g.closePath(); shape(g, "#5e3a1c"); g.beginPath(); g.moveTo(21, 24); g.quadraticCurveTo(22, 36, 30, 42); g.lineTo(35, 39); g.quadraticCurveTo(28, 33, 27, 24); g.closePath(); shape(g, "#16181c", "#3a3d44"); g.fillStyle = "#5a3418"; g.fillRect(2, 18, 9, 5); break;
      case "mac10": g.fillStyle = "#1a1c20"; g.fillRect(8, 16, 26, 11); g.fillRect(33, 19, 10, 4); g.fillStyle = "#2c2f35"; g.fillRect(9, 17, 24, 3); g.fillStyle = "#131417"; g.fillRect(18, 27, 7, 19); g.fillRect(10, 27, 6, 9); break;
      case "glock": g.fillStyle = "#17181b"; g.fillRect(8, 15, 32, 9); g.fillStyle = "#2a2c31"; for (var gs = 10; gs < 18; gs += 2) g.fillRect(gs, 16, 1, 7); g.beginPath(); g.moveTo(10, 24); g.lineTo(20, 24); g.lineTo(18, 42); g.lineTo(9, 41); g.closePath(); shape(g, "#202226", "#3a3d44"); g.strokeStyle = "#202226"; g.lineWidth = 2; g.beginPath(); g.arc(22, 27, 3.5, 0, 3.2); g.stroke(); break;
      case "sawedoff": g.fillStyle = "#26282d"; g.fillRect(14, 16, 32, 4.4); g.fillRect(14, 20.6, 32, 4.4); g.fillStyle = "#44474e"; g.fillRect(14, 16, 32, 1.2); g.beginPath(); g.moveTo(15, 16); g.lineTo(4, 22); g.lineTo(2, 34); g.lineTo(9, 34); g.lineTo(16, 25); g.closePath(); shape(g, "#7a4a22", "#4a2a10"); g.fillStyle = "#8f5a2c"; g.fillRect(24, 25, 12, 4); break;
      case "switchblade": g.beginPath(); g.moveTo(22, 22); g.lineTo(46, 20); g.lineTo(22, 26); g.closePath(); shape(g, "#e6e9ef", "#9aa0ab", 0.8); g.fillStyle = "#1a1a1d"; g.fillRect(4, 21, 19, 6); g.fillStyle = silver; g.fillRect(4, 21, 2.5, 6); g.fillRect(20, 20, 2.5, 8); g.fillStyle = "#c33"; g.fillRect(12, 22.5, 3, 3); break;
      case "butterfly": g.beginPath(); g.moveTo(24, 22); g.lineTo(46, 20); g.lineTo(24, 26); g.closePath(); shape(g, "#e6e9ef", "#9aa0ab", 0.8); g.save(); g.translate(24, 24); g.rotate(0.35); g.fillStyle = "#8a6bd8"; g.fillRect(-22, -3, 22, 3); for (var h1 = -20; h1 < -2; h1 += 4) { g.fillStyle = "#000"; g.fillRect(h1, -2, 2, 1); } g.restore(); g.save(); g.translate(24, 24); g.rotate(-0.35); g.fillStyle = "#8a6bd8"; g.fillRect(-22, 0, 22, 3); g.restore(); break;
      case "bat": var bg = g.createLinearGradient(0, 18, 0, 30); bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.4, "#9aa3b5"); bg.addColorStop(0.6, "#eef2f8"); bg.addColorStop(1, "#5e6676"); g.save(); g.translate(24, 24); g.rotate(-0.6); g.beginPath(); g.moveTo(-22, -1.6); g.lineTo(6, -3.5); g.quadraticCurveTo(22, -5, 22, 0); g.quadraticCurveTo(22, 5, 6, 3.5); g.lineTo(-22, 1.6); g.closePath(); g.restore(); shape(g, bg, "#5e6676", 0.8); break;
      case "fists": g.beginPath(); g.moveTo(12, 30); g.quadraticCurveTo(10, 14, 22, 14); g.lineTo(34, 14); g.quadraticCurveTo(40, 15, 39, 24); g.lineTo(38, 34); g.quadraticCurveTo(30, 40, 18, 38); g.closePath(); shape(g, "#c99a7a", "#7a5340"); g.strokeStyle = "#7a5340"; g.lineWidth = 1.2; for (var fk = 20; fk < 38; fk += 6) { g.beginPath(); g.moveTo(fk, 14); g.lineTo(fk, 22); g.stroke(); } break;
      case "medkit": g.beginPath(); g.rect(6, 12, 36, 28); shape(g, "#eef1f6", "#9aa0ab"); g.fillStyle = "#e0213f"; g.fillRect(21, 16, 6, 20); g.fillRect(14, 23, 20, 6); g.fillStyle = "#9aa0ab"; g.fillRect(18, 8, 12, 4); break;
      case "espresso": g.beginPath(); g.moveTo(10, 18); g.lineTo(34, 18); g.lineTo(31, 40); g.lineTo(13, 40); g.closePath(); shape(g, "#f4f1ea", "#9a9aa0"); g.fillStyle = "#3a2214"; g.fillRect(11, 18, 22, 3); g.strokeStyle = "#f4f1ea"; g.lineWidth = 3; g.beginPath(); g.arc(35, 27, 5, -1.4, 1.4); g.stroke(); g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(18, 14); g.quadraticCurveTo(15, 9, 19, 4); g.moveTo(25, 14); g.quadraticCurveTo(22, 9, 26, 4); g.stroke(); break;
      case "energy": g.beginPath(); g.rect(15, 6, 18, 38); shape(g, "#1b2a22", "#5ee6a8"); g.fillStyle = "#5ee6a8"; g.beginPath(); g.moveTo(26, 12); g.lineTo(19, 26); g.lineTo(24, 26); g.lineTo(21, 38); g.lineTo(29, 22); g.lineTo(24, 22); g.closePath(); g.fill(); g.fillStyle = "#c9d0dc"; g.fillRect(15, 6, 18, 3); break;
    }
    g.restore();
  }
  var BRAND = { lv: "Louis Vuitton", chanel: "Chanel", ch: "Chrome Hearts", moncler: "Moncler", ro: "Rick Owens", bal: "Balenciaga" };
  window.MPStreetsArt = { tex: TEX, icon: icon, chCross: chCross, lvMark: lvMark, ccMark: ccMark };

  /* ---------- 3D renderer ---------- */
  window.MPStreets3D = function (THREE, RoomEnvironment, host) {
    var R;
    try { R = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); } catch (e) { return null; }
    if (!R || !R.getContext()) return null;
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
    var el = R.domElement; el.className = "st-gl"; host.parentNode.insertBefore(el, host);
    var scene = new THREE.Scene(); scene.background = new THREE.Color("#06080e"); scene.fog = new THREE.FogExp2("#070a12", 0.00055);
    var cam = new THREE.PerspectiveCamera(40, 1, 5, 4000);
    var pm = new THREE.PMREMGenerator(R), envTex = pm.fromScene(new RoomEnvironment(R), 0.04).texture; pm.dispose();
    scene.add(new THREE.HemisphereLight("#4a5a8e", "#07080c", 0.9));
    var moon = new THREE.DirectionalLight("#b8c8ff", 1.1); moon.position.set(-300, 800, 400); scene.add(moon);
    var rim = new THREE.DirectionalLight("#7fd4ff", 0.9); rim.position.set(200, 300, -700); scene.add(rim);
    var warm = new THREE.PointLight("#ffd2a0", 3.2, 320, 1.2); scene.add(warm);
    function ctex(c, rep) { var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (rep) t.repeat.set(rep[0], rep[1]); return t; }
    var M = {}; function mat(k, f) { return M[k] || (M[k] = f()); }
    function std(o) { return new THREE.MeshStandardMaterial(o); }
    var metalGold = function () { return mat("gold", function () { return std({ color: "#e3c271", metalness: 1, roughness: 0.22, envMap: envTex, envMapIntensity: 1.6 }); }); };
    var metalSilver = function () { return mat("silver", function () { return std({ color: "#e6e9ef", metalness: 1, roughness: 0.18, envMap: envTex, envMapIntensity: 1.8 }); }); };
    var chrome = function () { return mat("chrome", function () { return std({ color: "#ffffff", metalness: 1, roughness: 0.05, envMap: envTex, envMapIntensity: 2.4 }); }); };
    var steel = function () { return mat("steel", function () { return std({ color: "#1b1d22", metalness: 0.7, roughness: 0.4, envMap: envTex, envMapIntensity: 0.8 }); }); };
    var wood = function () { return mat("wood", function () { return std({ color: "#7a4520", roughness: 0.55 }); }); };
    var plain = function (c, r) { return mat("p" + c + (r || ""), function () { return std({ color: c, roughness: r == null ? 0.7 : r }); }); };
    var glowT = ctex(TEX.glow());
    function glowMat(c, o) { return new THREE.SpriteMaterial({ map: glowT, color: c, transparent: true, opacity: o == null ? 1 : o, blending: THREE.AdditiveBlending, depthWrite: false }); }
    var G = {}; function geo(k, f) { return G[k] || (G[k] = f()); }
    var B = function (w, h, d) { return geo("b" + w + "," + h + "," + d, function () { return new THREE.BoxGeometry(w, h, d); }); };
    var C = function (rt, rb, h, s) { return geo("c" + rt + "," + rb + "," + h + "," + (s || 12), function () { return new THREE.CylinderGeometry(rt, rb, h, s || 12); }); };
    var SPH = function (r, w, h) { return geo("s" + r + "," + w, function () { return new THREE.SphereGeometry(r, w || 16, h || 12); }); };
    function mesh(g, m, x, y, z) { var o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }

    /* drip materials */
    function topMat(it) { return mat("top" + it, function () {
      if (it === "lv_varsity") return std({ map: ctex(TEX.varsity()), roughness: 0.85 });
      if (it === "ch_zip") return std({ map: ctex(TEX.chzip(), [1, 1]), roughness: 0.9 });
      if (it === "moncler_maya") return std({ map: ctex(TEX.puffer(), [1, 1.2]), roughness: 0.18, metalness: 0.15, envMap: envTex, envMapIntensity: 1.2 });
      if (it === "chanel_boucle") return std({ map: ctex(TEX.tweed(), [1.5, 1.5]), roughness: 0.95 });
      if (it === "ro_moto") return std({ map: ctex(TEX.moto()), roughness: 0.42, metalness: 0.1, envMap: envTex, envMapIntensity: 0.6 });
      return std({ map: ctex(TEX.hoodie()), roughness: 0.9 }); }); }
    function sleeveMat(it) { if (it === "lv_varsity") return mat("cream", function () { return std({ color: "#e9dcc0", roughness: 0.45, envMap: envTex, envMapIntensity: 0.4 }); }); return topMat(it); }
    var skin = plain("#c58f6e", 0.6), pants = plain("#121318", 0.8);
    function hatMesh(it) {
      var g = new THREE.Group();
      if (it === "lv_bucket") { var m = mat("lvb", function () { return std({ map: ctex(TEX.lv(), [2, 1]), roughness: 0.7 }); }); g.add(mesh(C(5.6, 6.6, 5, 16), m, 0, 2.5, 0)); g.add(mesh(C(6.6, 10, 2.2, 20), m, 0, 0, 0)); var top = mesh(C(5.6, 5.6, 0.4, 16), m, 0, 5.1, 0); g.add(top); }
      else if (it === "moncler_beanie") { var k = mat("knit", function () { return std({ map: ctex(TEX.knit(), [2, 1]), roughness: 1 }); }); var dome = mesh(geo("beanie", function () { return new THREE.SphereGeometry(6.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); }), k); dome.scale.y = 1.25; g.add(dome); g.add(mesh(C(6.9, 6.9, 2.4, 16), k, 0, 0.3, 0)); var crest = mesh(C(1.4, 1.4, 0.6, 12), plain("#ffffff", 0.5), 6.6, 1, 0); crest.rotation.z = Math.PI / 2; g.add(crest); g.add(mesh(B(0.4, 1.8, 0.5), plain("#c8102e"), 7, 1, -0.4)); g.add(mesh(B(0.4, 1.8, 0.5), plain("#1c3a8a"), 7, 1, 0.4)); }
      else { var tm = it === "chanel_cap" ? mat("tweedcap", function () { return std({ map: ctex(TEX.tweed(), [2, 1]), roughness: 1 }); }) : plain("#0b0b0d", 0.8);
        var crown = mesh(geo("cap", function () { return new THREE.SphereGeometry(6.6, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); }), tm); crown.scale.y = 0.95; g.add(crown);
        var brim = mesh(B(8, 0.6, 10), it === "chanel_cap" ? plain("#0b0b0b") : plain("#0b0b0d"), 8.5, 0.4, 0); g.add(brim);
        if (it === "ch_trucker") { var mesh2 = mat("mesh", function () { return std({ map: ctex(TEX.trucker(), [1, 1]), roughness: 0.9 }); }); var front = mesh(B(0.4, 5.6, 7.6), mesh2, 5.4, 3, 0); g.add(front); var cross = crossMesh(4.2, metalSilver()); cross.position.set(5.9, 3.2, 0); cross.rotation.y = Math.PI / 2; g.add(cross); }
        else { var cc = ccMesh(3.4, metalGold()); cc.position.set(6, 3.2, 0); cc.rotation.y = Math.PI / 2; g.add(cc); } }
      return g;
    }
    function crossMesh(s, m) { var g = new THREE.Group(); g.add(mesh(B(s * 0.24, s, s * 0.12), m)); g.add(mesh(B(s * 0.8, s * 0.24, s * 0.12), m, 0, s * 0.15, 0)); [[0, s * 0.55], [0, -s * 0.55], [s * 0.45, s * 0.15], [-s * 0.45, s * 0.15]].forEach(function (p) { g.add(mesh(SPH(s * 0.14, 8, 6), m, p[0], p[1], 0)); }); return g; }
    function ccMesh(s, m) { var g = new THREE.Group(), tg = geo("cc" + s, function () { return new THREE.TorusGeometry(s * 0.38, s * 0.08, 6, 20, Math.PI * 1.55); }); var a = new THREE.Mesh(tg, m); a.position.x = -s * 0.2; a.rotation.z = Math.PI * 0.22 + Math.PI; var b = new THREE.Mesh(tg, m); b.position.x = s * 0.2; b.rotation.z = Math.PI * 0.22 + Math.PI * 0.0 - Math.PI * 0.0; b.rotation.z = -Math.PI * 0.78 + Math.PI; b.scale.x = -1; g.add(a, b); return g; }
    function beltMesh(it) {
      var g = new THREE.Group();
      var strapM = it === "lv_damier" ? mat("dam", function () { return std({ map: ctex(TEX.damier(), [4, 0.3]), roughness: 0.5 }); }) : it === "ch_roller" ? plain("#111113", 0.5) : plain("#0e0e0e", 0.4);
      g.add(mesh(C(8.1, 8.1, 2.2, 20), strapM));
      if (it === "lv_damier") { var bk = mesh(B(0.8, 3.6, 4.2), metalGold(), 8.3, 0, 0); g.add(bk); var l = mesh(B(0.9, 2.6, 0.7), metalGold(), 8.7, 0, -0.9); var v = mesh(B(0.9, 2.6, 0.7), metalGold(), 8.7, 0, 0.9); v.rotation.x = 0.35; l.rotation.x = -0.1; g.add(l, v); }
      else if (it === "ch_roller") { var fr = mesh(B(1, 4, 4.6), metalSilver(), 8.4, 0, 0); g.add(fr); var cr = crossMesh(2.6, plain("#5c616b", 0.3)); cr.position.set(9, 0, 0); cr.rotation.y = Math.PI / 2; g.add(cr); for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2 + 0.3; g.add(mesh(SPH(0.5, 6, 4), metalSilver(), Math.cos(a) * 8.3, 0, Math.sin(a) * 8.3)); } }
      else { var ch = geo("chain", function () { return new THREE.TorusGeometry(8.4, 0.55, 6, 40); }); g.add(mesh(ch, metalGold())); var med = mesh(C(1.8, 1.8, 0.4, 16), metalGold(), 9, -3.4, 0); med.rotation.z = Math.PI / 2; g.add(med); var lk = mesh(B(0.3, 3, 0.3), metalGold(), 8.8, -1.6, 0); g.add(lk); }
      return g;
    }
    function shoeMesh(it) {
      var g = new THREE.Group();
      if (it === "ro_geo") { g.add(mesh(B(9, 3.2, 4.6), plain("#0a0a0b", 0.4), 1, 2, 0)); g.add(mesh(B(4.4, 7, 4.4), plain("#0a0a0b", 0.4), -1.2, 5.5, 0)); var tg = mesh(B(1.2, 6, 3.6), plain("#efe6d2", 0.6), 1.6, 7, 0); tg.rotation.z = -0.35; g.add(tg); g.add(mesh(B(10, 1.6, 5), plain("#efe6d2", 0.6), 1, 0.4, 0)); }
      else if (it === "lv_trainer") { g.add(mesh(B(9.4, 3.4, 4.8), plain("#f4f3ef", 0.45), 1, 2.1, 0)); g.add(mesh(B(4.2, 2.6, 4.9), mat("lvshoe", function () { return std({ map: ctex(TEX.lv(), [0.6, 0.4]), roughness: 0.6 }); }), -0.5, 2.6, 0)); g.add(mesh(B(10, 1.2, 5.1), plain("#dfe0e4"), 1, 0.4, 0)); }
      else if (it === "bal_track") { g.add(mesh(B(9.4, 3.2, 4.8), plain("#2a2d34", 0.35), 1, 2.4, 0)); for (var i = 0; i < 3; i++) g.add(mesh(B(0.5, 3, 5.1), plain("#b9c2d4", 0.3), -2 + i * 2.6, 2.6, 0)); g.add(mesh(B(10.4, 2, 5.4), plain("#c9d0dc", 0.4), 1, 0.6, 0)); }
      else if (it === "ch_boots") { g.add(mesh(B(9.4, 3.4, 5), plain("#0b0b0d", 0.5), 1, 2.4, 0)); g.add(mesh(B(5, 8, 5), plain("#0b0b0d", 0.5), -1.2, 6, 0)); g.add(mesh(B(10.4, 1.8, 5.6), plain("#151515", 0.9), 1, 0.6, 0)); var c = crossMesh(2.2, metalSilver()); c.position.set(-1.2, 7, 2.6); g.add(c); }
      else { g.add(mesh(B(9, 3, 4.4), plain("#252a36", 0.6), 1, 2, 0)); g.add(mesh(B(9.4, 1.2, 4.6), plain("#dfe3ec", 0.6), 1, 0.4, 0)); }
      return g;
    }
    function jacketMesh(it) { var g = new THREE.Group(), t = mesh(C(8.5, 7, 14, 14), topMat(it), 0, 0, 0); t.scale.x = 0.7; g.add(t); [-1, 1].forEach(function (s) { var a = mesh(C(2.6, 2.3, 12, 8), sleeveMat(it), 0, -1, s * 10); a.rotation.x = s * 0.35; g.add(a); }); if (it === "moncler_maya") { var cr = mesh(C(1.4, 1.4, 0.5, 12), plain("#ffffff", 0.5), 0, 2, 11.6); cr.rotation.x = Math.PI / 2; g.add(cr); } if (it === "ch_zip" || it === "ro_moto") { var z = mesh(B(0.4, 13, 0.6), metalSilver(), 6, 0, it === "ro_moto" ? 2 : 0); if (it === "ro_moto") z.rotation.x = 0.3; g.add(z); } if (it === "chanel_boucle") { [[5.7, 3, -2.4], [5.7, 3, 2.4], [5.2, -3, -2.6], [5.2, -3, 2.6]].forEach(function (p) { g.add(mesh(SPH(0.6, 8, 6), metalGold(), p[0], p[1], p[2])); }); var tr = mesh(B(0.3, 14, 0.8), plain("#f1ece2"), 5.9, 0, 0); g.add(tr); } return g; }
    function weaponMesh(w) {
      var g = new THREE.Group();
      if (w === "draco") { g.add(mesh(B(16, 3, 2.2), steel(), 6, 0, 0)); g.add(mesh(B(8, 2.4, 2.6), wood(), 12, -0.2, 0)); g.add(mesh(C(0.5, 0.5, 8, 6), steel(), 19, 0.6, 0).rotateZ(Math.PI / 2)); var mag = mesh(geo("banana", function () { return new THREE.TorusGeometry(5, 1, 6, 12, 1.1); }), steel(), 6, -6, 0); mag.rotation.z = 1.6; g.add(mag); g.add(mesh(B(2, 5, 1.8), wood(), 0, -3, 0).rotateZ(0.3)); }
      else if (w === "mac10") { g.add(mesh(B(9, 4, 2.4), steel(), 3, 0, 0)); g.add(mesh(C(0.6, 0.6, 5, 6), steel(), 9, 0.6, 0).rotateZ(Math.PI / 2)); g.add(mesh(B(1.8, 9, 1.6), steel(), 2, -5.5, 0)); }
      else if (w === "glock") { g.add(mesh(B(8, 2.2, 1.6), plain("#16171a", 0.35), 3, 0.6, 0)); var gr = mesh(B(2.2, 5, 1.6), plain("#202226", 0.7), 0, -2.6, 0); gr.rotation.z = 0.2; g.add(gr); }
      else if (w === "sawedoff") { [-0.7, 0.7].forEach(function (z) { g.add(mesh(C(0.75, 0.75, 13, 8), steel(), 7, 0.4, z).rotateZ(Math.PI / 2)); }); g.add(mesh(B(6, 2.6, 2.4), wood(), -1, -0.8, 0).rotateZ(-0.4)); g.add(mesh(B(5, 1.4, 2), wood(), 5, -1.2, 0)); }
      else if (w === "switchblade") { g.add(mesh(B(6, 1.4, 1.2), plain("#151517", 0.5), 1, 0, 0)); g.add(mesh(B(8, 0.9, 0.3), chrome(), 8, 0.1, 0)); }
      else if (w === "butterfly") { g.add(mesh(B(6, 0.8, 0.8), plain("#6d55b8", 0.3), 1, 0, -0.5)); g.add(mesh(B(6, 0.8, 0.8), plain("#6d55b8", 0.3), 1, 0, 0.5)); g.add(mesh(B(7, 1, 0.3), chrome(), 7.5, 0, 0)); }
      else if (w === "bat") { var bt = mesh(C(1.6, 0.7, 24, 12), chrome(), 12, 0, 0); bt.rotation.z = -Math.PI / 2; g.add(bt); }
      return g;
    }
    function useMesh(it) { var g = new THREE.Group(); if (it === "medkit") g.add(mesh(B(9, 6, 6), mat("mk", function () { return std({ map: ctex(TEX.medkit()), roughness: 0.5 }); }))); else if (it === "espresso") { g.add(mesh(C(2.6, 2, 4.4, 14), plain("#f4f1ea", 0.3), 0, 0, 0)); g.add(mesh(C(2.5, 2.5, 0.3, 14), plain("#3a2214", 0.4), 0, 2.1, 0)); } else { g.add(mesh(C(2, 2, 8, 14), plain("#1b2a22", 0.25), 0, 0, 0)); g.add(mesh(C(2.05, 2.05, 3, 14), mat("can", function () { return std({ color: "#5ee6a8", emissive: "#1f8a5c", emissiveIntensity: 0.8 }); }), 0, 0, 0)); } return g; }
    function itemMesh(it, items) { if (items.w[it]) { var w = weaponMesh(it); w.scale.setScalar(it === "fists" ? 1 : 1.5); return w; } if (items.u[it]) { var u = useMesh(it); u.scale.setScalar(1.5); return u; } var d = items.d[it]; if (!d) return new THREE.Group(); var g = d.s === "hat" ? hatMesh(it) : d.s === "top" ? jacketMesh(it) : d.s === "belt" ? beltMesh(it) : (function () { var p = new THREE.Group(), a = shoeMesh(it), b = shoeMesh(it); a.position.z = -3.4; b.position.z = 3.4; p.add(a, b); return p; })(); g.scale.setScalar(d.s === "top" ? 1.2 : 1.6); return g; }

    /* ---------- characters ---------- */
    function buildChar(p) {
      var g = new THREE.Group(), body = new THREE.Group(); g.add(body);
      var sh = new THREE.Mesh(geo("shadow", function () { return new THREE.CircleGeometry(15, 24); }), mat("shadowM", function () { return new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.45, depthWrite: false }); })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.4; g.add(sh);
      var legs = [], arms = [];
      [-1, 1].forEach(function (s) { var hip = new THREE.Group(); hip.position.set(0, 16, s * 4); var leg = mesh(C(2.9, 2.5, 14, 10), pants, 0, -7, 0); hip.add(leg); var shoeHolder = new THREE.Group(); shoeHolder.position.set(-1, -15.6, 0); hip.add(shoeHolder); body.add(hip); legs.push({ hip: hip, shoe: shoeHolder }); });
      body.add(mesh(B(7, 5, 13), pants, 0, 17, 0));
      var torso = mesh(C(8.6, 6.8, 14, 16), topMat(null), 0, 24.5, 0); torso.scale.x = 0.68; body.add(torso);
      var jacketDeco = new THREE.Group(); body.add(jacketDeco);
      [-1, 1].forEach(function (s) { var sho = new THREE.Group(); sho.position.set(0, 30, s * 9.4); var ball = mesh(SPH(3.6, 12, 10), topMat(null)); sho.add(ball); var arm = mesh(C(2.5, 2.2, 12, 10), topMat(null), 0, -6, 0); sho.add(arm); var hand = mesh(SPH(2.1, 10, 8), skin, 0, -12.6, 0); sho.add(hand); var grip = new THREE.Group(); grip.position.set(0, -12.6, 0); sho.add(grip); body.add(sho); arms.push({ sho: sho, ball: ball, arm: arm, grip: grip }); });
      var neck = mesh(C(2.4, 2.6, 3, 10), skin, 0, 32.5, 0); body.add(neck);
      var head = new THREE.Group(); head.position.set(0, 38.5, 0); body.add(head);
      head.add(mesh(SPH(6.2, 20, 16), skin));
      var shades = mesh(B(1.6, 2.2, 9.2), mat("shades", function () { return std({ color: "#050507", metalness: 0.6, roughness: 0.08, envMap: envTex, envMapIntensity: 1.5 }); }), 5.4, 0.8, 0); head.add(shades);
      var hair = mesh(geo("hair", function () { return new THREE.SphereGeometry(6.5, 16, 10, Math.PI * 0.5, Math.PI, 0, Math.PI * 0.62); }), plain("#0d0d10", 0.9), -0.3, 0.4, 0); head.add(hair);
      var hatHolder = new THREE.Group(); hatHolder.position.set(0, 3.2, 0); head.add(hatHolder);
      var beltHolder = new THREE.Group(); beltHolder.position.set(0, 18.6, 0); beltHolder.scale.set(0.62, 1, 0.92); body.add(beltHolder);
      var ring = new THREE.Mesh(geo("vipring", function () { return new THREE.RingGeometry(16, 18, 40); }), mat("vipM", function () { return new THREE.MeshBasicMaterial({ color: "#f5d27a", transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }); })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.6; ring.visible = false; g.add(ring);
      var meRing = new THREE.Mesh(geo("mering", function () { return new THREE.RingGeometry(15, 16.4, 40); }), mat("meM", function () { return new THREE.MeshBasicMaterial({ color: "#a9d7f5", transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }); })); meRing.rotation.x = -Math.PI / 2; meRing.position.y = 0.5; meRing.visible = false; g.add(meRing);
      var flash = new THREE.Sprite(glowMat("#ff6b86", 0)); flash.scale.set(50, 50, 1); flash.position.y = 24; g.add(flash);
      scene.add(g);
      var tag = document.createElement("div"); tag.className = "st-tag"; tag.innerHTML = '<div class="st-tag-n"></div><div class="st-tag-hp"><i></i></div><div class="st-tag-d"></div>'; tags.appendChild(tag);
      return { g: g, body: body, legs: legs, arms: arms, torso: torso, jacketDeco: jacketDeco, hat: hatHolder, hair: hair, belt: beltHolder, ring: ring, meRing: meRing, flash: flash, tag: tag, sig: "", ang: 0, recoil: 0, swing: 0, stride: 0, hitT: -1e9 };
    }
    function clear(h) { while (h.children.length) h.remove(h.children[0]); }
    function dress(c, p) {
      var d = p.d || {}, gun = p.st & 4 && p.g, w = gun ? p.g : p.m || "fists";
      var sig = [d.hat, d.top, d.belt, d.shoes, w, p.v, p.n].join("|"); if (sig === c.sig) return; c.sig = sig;
      c.torso.material = topMat(d.top); c.arms.forEach(function (a) { a.arm.material = sleeveMat(d.top); a.ball.material = topMat(d.top); });
      clear(c.jacketDeco); if (d.top) { var j = jacketMesh(d.top); j.children[0].visible = false; j.children[1].visible = false; j.children[2].visible = false; j.position.set(0, 24.5, 0); j.scale.set(1, 1, 1); c.jacketDeco.add(j); if (d.top === "moncler_maya") { var cr = mesh(C(1.5, 1.5, 0.6, 12), plain("#ffffff", 0.5), 0, 27, 12.6); cr.rotation.x = Math.PI / 2; c.jacketDeco.add(cr); } if (d.top === "ch_zip") { var x = crossMesh(4, plain("#2a1d18", 0.5)); x.position.set(-6.2, 25, 0); x.rotation.y = -Math.PI / 2; c.jacketDeco.add(x); } }
      clear(c.hat); c.hair.visible = !d.hat; if (d.hat) c.hat.add(hatMesh(d.hat));
      clear(c.belt); if (d.belt) c.belt.add(beltMesh(d.belt));
      c.legs.forEach(function (l) { clear(l.shoe); l.shoe.add(shoeMesh(d.shoes)); });
      clear(c.arms[1].grip); if (w !== "fists") { var wm = weaponMesh(w); wm.rotation.z = -Math.PI / 2; wm.rotation.y = 0; c.arms[1].grip.add(wm); }
      c.ring.visible = !!p.v;
      c.tag.querySelector(".st-tag-n").textContent = (p.k === "b" ? "[BOT] " : "@") + String(p.n || "").toLowerCase(); c.tag.classList.toggle("vip", !!p.v); c.tag.classList.toggle("bot", p.k === "b");
    }
    var tags = document.createElement("div"); tags.className = "st-tags"; host.parentNode.insertBefore(tags, host.nextSibling);
    var chars = {}, lootObjs = {};

    /* ---------- city ---------- */
    var city = new THREE.Group(); scene.add(city); var anim = [];
    function buildCity(MAP) {
      var W = MAP.w, H = MAP.h, bw = MAP.board, lk = MAP.lake, R0 = rnd(99);
      var sideT = ctex(TEX.side(), [W / 64, bw / 64]); var ground = mesh(geo("gnd", function () { return new THREE.PlaneGeometry(W, bw); }), std({ map: sideT, roughness: 0.85 }), W / 2, 0, bw / 2); ground.rotation.x = -Math.PI / 2; city.add(ground);
      var roadM = std({ map: ctex(TEX.road(), [1, 1]), roughness: 0.28, metalness: 0.35, envMap: envTex, envMapIntensity: 0.35 });
      function plane(x, z, w, d, m, y) { var pg = new THREE.PlaneGeometry(w, d); var uv = pg.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 160, uv.getY(i) * d / 160); var o = mesh(pg, m, x, y || 0.2, z); o.rotation.x = -Math.PI / 2; city.add(o); return o; }
      MAP.H.forEach(function (h) { plane(W / 2, h[1], W, h[2], roadM); }); MAP.V.forEach(function (v) { plane(v[1], bw / 2, v[2], bw, roadM, 0.25); });
      // lane dashes / crosswalks / rails (instanced)
      var dash = [], cw = [], rail = [];
      MAP.H.forEach(function (h) { for (var x = 10; x < W; x += 34) if (!MAP.V.some(function (v) { return Math.abs(v[1] - x) < v[2] / 2 + 12; })) dash.push([x, h[1], 16, 1.6]); });
      MAP.V.forEach(function (v) { if (v[0] === "Spadina Ave") return; for (var z = 10; z < bw; z += 34) if (!MAP.H.some(function (h) { return Math.abs(h[1] - z) < h[2] / 2 + 12; })) dash.push([v[1], z, 1.6, 16]); });
      MAP.V.forEach(function (v) { MAP.H.forEach(function (h) { for (var k = -v[2] / 2 + 5; k < v[2] / 2 - 3; k += 7) { cw.push([v[1] + k, h[1] - h[2] / 2 - 7, 3.6, 10]); cw.push([v[1] + k, h[1] + h[2] / 2 + 7, 3.6, 10]); } for (var k2 = -h[2] / 2 + 5; k2 < h[2] / 2 - 3; k2 += 7) { cw.push([v[1] - v[2] / 2 - 7, h[1] + k2, 10, 3.6]); cw.push([v[1] + v[2] / 2 + 7, h[1] + k2, 10, 3.6]); } }); });
      ["Dundas St W", "Queen St W", "King St W"].forEach(function (n) { var h = MAP.H.find(function (r) { return r[0] === n; }); [-13, -7, 7, 13].forEach(function (o) { rail.push([W / 2, h[1] + o, W, 0.9]); }); });
      var sp = MAP.V.find(function (r) { return r[0] === "Spadina Ave"; }); [-21, -15, 15, 21].forEach(function (o) { rail.push([sp[1] + o, bw / 2, 0.9, bw]); });
      function inst(list, m, y, h) { var im = new THREE.InstancedMesh(B(1, 1, 1), m, list.length), o = new THREE.Object3D(); list.forEach(function (r, i) { o.position.set(r[0], y, r[1]); o.scale.set(r[2], h || 0.3, r[3]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); city.add(im); return im; }
      inst(dash, new THREE.MeshBasicMaterial({ color: "#c9a85a", transparent: true, opacity: 0.55 }), 0.35); inst(cw, new THREE.MeshBasicMaterial({ color: "#d5dbe8", transparent: true, opacity: 0.38 }), 0.35);
      inst(rail, std({ color: "#c9d6ea", metalness: 1, roughness: 0.15, envMap: envTex, envMapIntensity: 2, emissive: "#3a6a9a", emissiveIntensity: 0.6 }), 0.5, 0.6);
      // lake + boardwalk
      var lake = mesh(geo("lake", function () { return new THREE.PlaneGeometry(W + 800, H - lk + 600); }), std({ color: "#06121f", roughness: 0.06, metalness: 0.85, envMap: envTex, envMapIntensity: 0.9 }), W / 2, -1.5, lk + (H - lk + 600) / 2); lake.rotation.x = -Math.PI / 2; city.add(lake);
      var bwk = mesh(geo("bwk", function () { return new THREE.BoxGeometry(W, 2, lk - bw); }), std({ color: "#4a3626", roughness: 0.6 }), W / 2, -0.8, bw + (lk - bw) / 2); city.add(bwk);
      var pil = []; for (var px = 20; px < W; px += 70) pil.push([px, lk + 4]); var pim = new THREE.InstancedMesh(C(2.2, 2.2, 10, 8), plain("#2a2018", 0.7), pil.length), oo = new THREE.Object3D(); pil.forEach(function (p, i) { oo.position.set(p[0], 2, p[1]); oo.updateMatrix(); pim.setMatrixAt(i, oo.matrix); var s = new THREE.Sprite(glowMat("#ffcf80", 0.8)); s.position.set(p[0], 8, p[1]); s.scale.set(18, 18, 1); city.add(s); var rf = new THREE.Sprite(glowMat("#ffb060", 0.25)); rf.position.set(p[0], -1, p[1] + 26); rf.scale.set(10, 50, 1); city.add(rf); }); city.add(pim);
      // buildings: merged facades + roofs per style
      var lists = { warm: [], cool: [], brick0: [], brick1: [], brick2: [], brick3: [], glass: [] }, roofs = [], edges = [], heights = [];
      var special = {};
      // pick special footprints
      function within(b, x0, y0, x1, y1) { return b[0] >= x0 && b[1] >= y0 && b[0] + b[2] <= x1 && b[1] + b[3] <= y1; }
      var nps = MAP.b.filter(function (b) { return within(b, 998, 450, 1245, 668); }).sort(function (a, b) { return b[2] * b[3] - a[2] * a[3]; });
      var rog = MAP.b.filter(function (b) { return within(b, 498, 1228, 922, 1400); }).sort(function (a, b) { return b[2] * b[3] - a[2] * a[3]; })[0];
      MAP.b.forEach(function (b, i) {
        var k = b[4], x = b[0], z = b[1], w = b[2], d = b[3], hgt;
        if (k === 6) { heights[i] = 6; return; }
        if (b === rog || nps.indexOf(b) >= 0 && nps.indexOf(b) < 2) { heights[i] = 0; return; }
        if (k === 1) hgt = z < 200 ? 170 + R0() * 30 : 90 + R0() * 40; else if (k === 2) hgt = 64; else if (k === 5) hgt = 22 + R0() * 12; else if (k === 4) hgt = 28 + R0() * 16; else if (z < 70) hgt = 70 + R0() * 40; else hgt = 40 + R0() * 95;
        heights[i] = hgt;
        var style = k === 5 ? "brick" + (i % 4) : k === 4 ? (R0() < 0.5 ? "brick" + (i % 4) : "warm") : k === 1 ? "cool" : k === 2 ? "glass" : R0() < 0.5 ? "warm" : "cool";
        lists[style].push([x, z, w, d, hgt]); roofs.push([x, z, w, d, hgt]);
      });
      function boxSides(list, texScale) { var pos = [], nrm = [], uv = []; list.forEach(function (r) { var x0 = r[0], z0 = r[1], x1 = r[0] + r[2], z1 = r[1] + r[3], h = r[4];
        var faces = [[x0, z1, x1, z1, 0, 0, 1], [x1, z0, x0, z0, 0, 0, -1], [x1, z1, x1, z0, 1, 0, 0], [x0, z0, x0, z1, -1, 0, 0]];
        faces.forEach(function (f) { var L = Math.hypot(f[2] - f[0], f[3] - f[1]) / texScale, V = h / texScale; var A = [f[0], 0, f[1]], Bp = [f[2], 0, f[3]], Cp = [f[2], h, f[3]], D = [f[0], h, f[1]]; [A, Bp, Cp, A, Cp, D].forEach(function (p, j) { pos.push(p[0], p[1], p[2]); nrm.push(f[4], f[5], f[6]); var u = [0, L, L, 0, L, 0][j], v = [0, 0, V, 0, V, V][j]; uv.push(u, v); }); }); });
        var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); return g; }
      Object.keys(lists).forEach(function (s) { if (!lists[s].length) return; var t, m; if (s.indexOf("brick") === 0) { t = ctex(TEX.brick(+s.slice(5))); m = std({ map: t, emissiveMap: t, emissive: "#ffffff", emissiveIntensity: 0.35, roughness: 0.85 }); } else { t = ctex(TEX.facade(s === "cool" ? 1 : s === "glass" ? 2 : 0)); m = std({ map: t, emissiveMap: t, emissive: "#ffffff", emissiveIntensity: s === "glass" ? 0.9 : 0.75, roughness: s === "glass" ? 0.1 : 0.6, metalness: s === "glass" ? 0.6 : 0.2, envMap: envTex, envMapIntensity: 0.5 }); } city.add(new THREE.Mesh(boxSides(lists[s], s.indexOf("brick") === 0 ? 48 : 80), m)); });
      // roofs + edge rim lines + rooftop units
      var rp = [], ep = []; roofs.forEach(function (r) { var x0 = r[0], z0 = r[1], x1 = r[0] + r[2], z1 = r[1] + r[3], h = r[4]; rp.push(x0, h, z0, x1, h, z1, x1, h, z0, x0, h, z0, x0, h, z1, x1, h, z1); ep.push(x0, h, z0, x1, h, z0, x1, h, z0, x1, h, z1, x1, h, z1, x0, h, z1, x0, h, z1, x0, h, z0); });
      var rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rg.computeVertexNormals(); city.add(new THREE.Mesh(rg, std({ color: "#1a1e2b", roughness: 0.9 })));
      var eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3)); city.add(new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: "#7fb6e8", transparent: true, opacity: 0.55 })));
      var ac = []; roofs.forEach(function (r) { if (r[2] > 40 && r[3] > 40 && R0() < 0.6) ac.push([r[0] + 8 + R0() * (r[2] - 26), r[1] + 8 + R0() * (r[3] - 26), r[4]]); }); var aim = new THREE.InstancedMesh(B(12, 6, 10), plain("#2a3040", 0.6), ac.length), ao = new THREE.Object3D(); ac.forEach(function (a, i) { ao.position.set(a[0], a[2] + 3, a[1]); ao.updateMatrix(); aim.setMatrixAt(i, ao.matrix); }); city.add(aim);
      // streetlights + light pools
      var lamps = []; MAP.H.forEach(function (h) { for (var x = 60; x < W; x += 120) { lamps.push([x, h[1] - h[2] / 2 - 4, 0]); lamps.push([x + 60, h[1] + h[2] / 2 + 4, 1]); } }); MAP.V.forEach(function (v) { for (var z = 60; z < bw; z += 130) lamps.push([v[1] - v[2] / 2 - 4, z, (z / 130) % 2 | 0]); });
      lamps = lamps.filter(function (l) { return !MAP.solids.some(function (s) { return l[0] > s[0] - 1 && l[0] < s[0] + s[2] + 1 && l[1] > s[1] - 1 && l[1] < s[1] + s[3] + 1; }); });
      var pole = new THREE.InstancedMesh(C(0.8, 1, 34, 6), plain("#20242e", 0.5), lamps.length), lo = new THREE.Object3D(); lamps.forEach(function (l, i) { lo.position.set(l[0], 17, l[1]); lo.updateMatrix(); pole.setMatrixAt(i, lo.matrix); }); city.add(pole);
      var poolT = glowT, poolG = new THREE.PlaneGeometry(1, 1); [["#ffc070", 0], ["#8fd8ff", 1]].forEach(function (cfg) { var L = lamps.filter(function (l) { return l[2] === cfg[1]; }); var pm2 = new THREE.MeshBasicMaterial({ map: poolT, color: cfg[0], transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }); var im = new THREE.InstancedMesh(poolG, pm2, L.length), o2 = new THREE.Object3D(); L.forEach(function (l, i) { o2.position.set(l[0], 0.6, l[1]); o2.rotation.set(-Math.PI / 2, 0, 0); o2.scale.set(110, 110, 1); o2.updateMatrix(); im.setMatrixAt(i, o2.matrix); }); city.add(im);
        var hm = new THREE.InstancedMesh(SPH(2.4, 8, 6), new THREE.MeshBasicMaterial({ color: cfg[0] }), L.length); L.forEach(function (l, i) { o2.position.set(l[0], 34, l[1]); o2.rotation.set(0, 0, 0); o2.scale.set(1, 1, 1); o2.updateMatrix(); hm.setMatrixAt(i, o2.matrix); }); city.add(hm);
        var hg = new THREE.InstancedMesh(poolG, new THREE.MeshBasicMaterial({ map: poolT, color: cfg[0], transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), L.length); L.forEach(function (l, i) { o2.position.set(l[0], 34, l[1]); o2.rotation.set(-0.9, 0, 0); o2.scale.set(26, 26, 1); o2.updateMatrix(); hg.setMatrixAt(i, o2.matrix); }); city.add(hg); });
      // trees (Bellwoods)
      MAP.trees.forEach(function (t, i) { var tr = new THREE.Group(); tr.position.set(t[0], 0, t[1]); tr.add(mesh(C(1.6, 2.2, 14, 6), plain("#2a1e16"), 0, 7, 0)); [[0, 16, 1], [1.5, 24, 0.8], [-1, 30, 0.55]].forEach(function (c2) { var m = mesh(geo("leaf", function () { return new THREE.IcosahedronGeometry(1, 1); }), mat("leaf" + (i % 3), function () { return std({ color: ["#123826", "#0f2e20", "#18452f"][i % 3], roughness: 0.85, flatShading: true }); }), c2[0], c2[1], 0); m.scale.setScalar(t[2] * 1.05 * c2[2]); tr.add(m); }); city.add(tr); });
      var tb = MAP.zones.find(function (z) { return z[0] === "TRINITY BELLWOODS"; });
      // Bellwoods gate (on Queen side) + lamps
      var gate = new THREE.Group(); gate.position.set(250, 0, tb[4] - 6); var wm = plain("#eef0f4", 0.4); [-30, 30].forEach(function (x) { gate.add(mesh(B(4, 30, 4), wm, x, 15, 0)); gate.add(mesh(SPH(3, 10, 8), wm, x, 32, 0)); }); var arc2 = mesh(geo("gatearc", function () { return new THREE.TorusGeometry(30, 1.2, 6, 24, Math.PI); }), wm, 0, 28, 0); gate.add(arc2); for (var gx = -26; gx <= 26; gx += 4) gate.add(mesh(B(0.6, 26, 0.6), wm, gx, 13, 0)); city.add(gate);
      [[100, 520], [360, 520], [120, 630], [340, 630], [230, 575]].forEach(function (p) { city.add(mesh(C(0.7, 0.9, 20, 6), plain("#1d2420"), p[0], 10, p[1])); var s = new THREE.Sprite(glowMat("#f5e6b8", 0.9)); s.position.set(p[0], 21, p[1]); s.scale.set(20, 20, 1); city.add(s); });
      // CN Tower
      var cn = new THREE.Group(); cn.position.set(1121, 0, 1310); var conc = std({ color: "#c9c7c0", roughness: 0.7, emissive: "#4a5068", emissiveIntensity: 0.55 });
      for (var li = 0; li < 3; li++) { var leg = mesh(B(12, 70, 26), conc, 0, 35, 0); leg.rotation.y = li * Math.PI * 2 / 3; leg.translateX(12); cn.add(leg); }
      cn.add(mesh(C(9, 18, 330, 12), conc, 0, 165, 0));
      cn.add(mesh(C(34, 26, 22, 24), std({ color: "#5d6270", roughness: 0.4, metalness: 0.5, envMap: envTex }), 0, 300, 0));
      var pod = mesh(C(35, 35, 6, 32), std({ color: "#111", emissive: "#8fd8ff", emissiveIntensity: 1.6 }), 0, 300, 0); cn.add(pod);
      cn.add(mesh(geo("podring", function () { return new THREE.TorusGeometry(30, 3, 8, 32); }), std({ color: "#9aa", emissive: "#ff6aa8", emissiveIntensity: 1.2 }), 0, 312, 0).rotateX(Math.PI / 2));
      cn.add(mesh(C(9, 11, 10, 16), std({ color: "#5d6270", emissive: "#8fd8ff", emissiveIntensity: 0.8 }), 0, 360, 0));
      cn.add(mesh(C(1.2, 5, 130, 8), std({ color: "#d9dbe2", roughness: 0.3, metalness: 0.6, envMap: envTex }), 0, 430, 0));
      var bea = new THREE.Sprite(glowMat("#ff2a3a", 1)); bea.position.y = 498; bea.scale.set(46, 46, 1); cn.add(bea); var bc = mesh(SPH(2.2, 8, 6), new THREE.MeshBasicMaterial({ color: "#ff3040" }), 0, 496, 0); cn.add(bc);
      var podGlow = new THREE.Sprite(glowMat("#8fd8ff", 0.55)); podGlow.position.y = 300; podGlow.scale.set(150, 70, 1); cn.add(podGlow);
      cn.scale.setScalar(0.64); city.add(cn); anim.push(function (t) { var k = 0.5 + 0.5 * Math.sin(t / 420); bea.material.opacity = 0.35 + k * 0.65; bea.scale.setScalar(30 + k * 26); });
      // Rogers Centre dome
      if (rog) { var dome = mesh(geo("dome", function () { return new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2); }), std({ color: "#c9ccd4", roughness: 0.35, metalness: 0.6, envMap: envTex, envMapIntensity: 0.8 }), rog[0] + rog[2] / 2, 0, rog[1] + rog[3] / 2); dome.scale.set(rog[2] / 2 + 6, 46, rog[3] / 2 + 6); city.add(dome); var rib = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.SphereGeometry(1.01, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2)), new THREE.LineBasicMaterial({ color: "#8fd8ff", transparent: true, opacity: 0.45 })); rib.position.copy(dome.position); rib.scale.copy(dome.scale); city.add(rib); var ringB = mesh(C(1, 1, 0.08, 40, true), std({ color: "#111", emissive: "#8fd8ff", emissiveIntensity: 1.2 }), dome.position.x, 6, dome.position.z); ringB.scale.set(rog[2] / 2 + 6.2, 60, rog[3] / 2 + 6.2); city.add(ringB); }
      // City Hall (Nathan Phillips Square)
      if (nps.length >= 2) { var hallM = std({ color: "#d9d6cc", roughness: 0.7 }), winM = std({ color: "#1a2030", emissive: "#ffd38a", emissiveIntensity: 0.9 }); nps.slice(0, 2).forEach(function (b, i) { var hgt2 = i ? 110 : 140, cx3 = b[0] + b[2] / 2, cz = b[1] + b[3] / 2, rad = Math.max(b[2], b[3]) * 0.55; var seg = mesh(new THREE.CylinderGeometry(rad, rad, hgt2, 24, 1, true, i ? 0.15 : Math.PI + 0.15, Math.PI * 0.6), hallM, cx3 + (i ? -rad * 0.5 : rad * 0.5), hgt2 / 2, cz); seg.material = hallM; city.add(seg); var inner = mesh(new THREE.CylinderGeometry(rad - 3, rad - 3, hgt2 - 4, 24, 1, true, i ? 0.15 : Math.PI + 0.15, Math.PI * 0.6), winM, seg.position.x, hgt2 / 2, cz); inner.material.side = THREE.DoubleSide; city.add(inner); });
        var mid = nps[2] || nps[0]; var cd = mesh(geo("chdome", function () { return new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2); }), std({ color: "#e8e6df", roughness: 0.6 }), mid[0] + mid[2] / 2, 14, mid[1] + mid[3] / 2); cd.scale.set(Math.min(mid[2], mid[3]) / 2, 16, Math.min(mid[2], mid[3]) / 2); city.add(cd);
        var pool = mesh(geo("pool", function () { return new THREE.PlaneGeometry(90, 9); }), std({ color: "#0e3050", emissive: "#2a7ac0", emissiveIntensity: 0.7, roughness: 0.05, metalness: 0.6 }), 1121, 0.5, 659); pool.rotation.x = -Math.PI / 2; city.add(pool);
        var sc = cnv(512, 96), sg = sc.getContext("2d"); sg.font = "900 80px -apple-system,system-ui,'Helvetica Neue',sans-serif"; sg.textAlign = "center"; sg.textBaseline = "middle"; var tg2 = sg.createLinearGradient(0, 0, 512, 0); ["#ff3b6b", "#ffb347", "#5ee6a8", "#4fd6ff", "#b478ff"].forEach(function (c2, j) { tg2.addColorStop(j / 4, c2); }); sg.fillStyle = tg2; sg.fillText("TORONTO", 256, 52);
        var sign = mesh(new THREE.PlaneGeometry(80, 15), new THREE.MeshBasicMaterial({ map: ctex(sc), transparent: true, side: THREE.DoubleSide, toneMapped: false }), 1121, 9, 662); city.add(sign); var sgl = new THREE.Sprite(glowMat("#ff7ab0", 0.35)); sgl.position.set(1121, 9, 664); sgl.scale.set(120, 40, 1); city.add(sgl); }
      // Eaton Centre galleria vault
      var vault = mesh(new THREE.CylinderGeometry(25, 25, 205, 24, 1, true, 0, Math.PI), std({ color: "#9fd4ff", transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.4, emissive: "#3a8ac8", emissiveIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false }), 1411, 64, 559); vault.rotation.z = Math.PI / 2; vault.rotation.y = 0; city.add(vault);
      for (var vx = 1310; vx <= 1514; vx += 17) { var ribm = mesh(geo("rib", function () { return new THREE.TorusGeometry(25, 0.7, 4, 16, Math.PI); }), plain("#c8d0dc", 0.3), vx, 64, 559); ribm.rotation.y = Math.PI / 2; city.add(ribm); }
      var ecg = new THREE.Sprite(glowMat("#8fd8ff", 0.35)); ecg.position.set(1411, 70, 559); ecg.scale.set(260, 70, 1); city.add(ecg);
      // Yonge-Dundas LED billboards
      var ydB = MAP.b.filter(function (b) { return b[4] === 1 && b[1] < 200 && b[0] > 1590; });
      var bbs = []; ydB.forEach(function (b, i) { var c3 = cnv(256, 160), tx = ctex(c3); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; var m3 = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }); var pl = mesh(new THREE.PlaneGeometry(b[2] - 8, 70), m3, b[0] + b[2] / 2, 120, b[1] + b[3] + 0.8); city.add(pl); var side = mesh(new THREE.PlaneGeometry(b[3] - 10, 50), m3, i ? b[0] + b[2] + 0.8 : b[0] - 0.8, 60, b[1] + b[3] / 2); side.rotation.y = i ? Math.PI / 2 : -Math.PI / 2; city.add(side); var gl = new THREE.Sprite(glowMat(i ? "#4fd6ff" : "#ff4fa3", 0.45)); gl.position.set(b[0] + b[2] / 2, 120, b[1] + b[3] + 20); gl.scale.set(b[2] * 1.6, 110, 1); city.add(gl); bbs.push({ c: c3, t: tx, i: i }); });
      var ads = [["MISÈRE PERDUE", "#ff4fa3", "#14061a"], ["STREETS · LIVE", "#4fd6ff", "#04121c"], ["misery fm", "#f5d27a", "#140f04"], ["TORONTO AFTER DARK", "#b478ff", "#0c0618"]], lastAd = 0;
      anim.push(function (t) { if (t - lastAd < 450) return; lastAd = t; bbs.forEach(function (b) { var g = b.c.getContext("2d"), ad = ads[(Math.floor(t / 3500) + b.i * 2) % ads.length]; g.fillStyle = ad[2]; g.fillRect(0, 0, 256, 160); var gr = g.createLinearGradient(0, 0, 256, 160); gr.addColorStop(0, ad[1]); gr.addColorStop(1, "rgba(255,255,255,.1)"); g.globalAlpha = 0.35 + 0.15 * Math.sin(t / 300); g.fillStyle = gr; g.fillRect(0, 0, 256, 160); g.globalAlpha = 1; g.fillStyle = "#fff"; g.font = "900 " + (ad[0].length > 12 ? 22 : 30) + "px -apple-system,system-ui,sans-serif"; g.textAlign = "center"; g.fillText(ad[0], 128, 88); g.fillStyle = "rgba(0,0,0,.25)"; for (var y = 0; y < 160; y += 3) g.fillRect(0, y, 256, 1); b.t.needsUpdate = true; }); });
      var stage = new THREE.Group(); stage.position.set(1714, 0, 300); stage.add(mesh(B(80, 3, 30), plain("#15151c"), 0, 1.5, 0)); [-38, 38].forEach(function (x) { stage.add(mesh(C(1, 1, 40, 6), plain("#c8d0dc", 0.3), x, 20, -12)); }); stage.add(mesh(B(84, 1.4, 34), std({ color: "#111", emissive: "#ff4fa3", emissiveIntensity: 0.6, transparent: true, opacity: 0.8 }), 0, 40, -6)); city.add(stage);
      // Kensington awnings + string lights
      var kens = MAP.b.filter(function (b) { return b[4] === 5; }); kens.forEach(function (b, i) { var hh = heights[MAP.b.indexOf(b)] || 24; var aw = mesh(new THREE.PlaneGeometry(b[2] - 6, 9), std({ map: ctex(TEX.awning(i)), side: THREE.DoubleSide, roughness: 0.8, emissive: "#ffffff", emissiveMap: ctex(TEX.awning(i)), emissiveIntensity: 0.25 }), b[0] + b[2] / 2, 13, b[1] + b[3] + 3.5); aw.rotation.x = -0.6; city.add(aw); });
      var bulbs = []; for (var a = 0; a < kens.length; a++) { var b1 = kens[a], b2 = kens[(a + 1) % kens.length]; if (Math.hypot(b2[0] - b1[0], b2[1] - b1[1]) > 120) continue; var x1 = b1[0] + b1[2], z1 = b1[1] + b1[3] / 2, x2 = b2[0], z2 = b2[1] + b2[3] / 2; for (var s2 = 0; s2 <= 1; s2 += 0.1) bulbs.push(x1 + (x2 - x1) * s2, 26 - Math.sin(s2 * Math.PI) * 5, z1 + (z2 - z1) * s2); }
      var bg2 = new THREE.BufferGeometry(); bg2.setAttribute("position", new THREE.Float32BufferAttribute(bulbs, 3)); city.add(new THREE.Points(bg2, new THREE.PointsMaterial({ map: glowT, color: "#ffd48a", size: 9, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
      // TTC streetcars (decor)
      function car() { var g = new THREE.Group(), red = std({ color: "#c8102e", roughness: 0.35, metalness: 0.2, envMap: envTex, envMapIntensity: 0.5 }); [-24, 0, 24].forEach(function (x) { g.add(mesh(B(23, 12, 13), red, x, 7, 0)); g.add(mesh(B(23.2, 3, 13.2), plain("#f1f1f3", 0.4), x, 4, 0)); g.add(mesh(B(21, 3.6, 13.4), std({ color: "#0a0f18", emissive: "#ffe2a8", emissiveIntensity: 0.9 }), x, 10, 0)); }); g.add(mesh(B(70, 1.2, 12), plain("#2a2d34"), 0, 13.6, 0)); var hl = new THREE.Sprite(glowMat("#fff4d8", 0.9)); hl.position.set(37, 6, 0); hl.scale.set(20, 20, 1); g.add(hl); g.add(mesh(B(0.5, 10, 0.5), plain("#222"), 10, 19, 0)); city.add(g); return g; }
      var qn = MAP.H.find(function (r) { return r[0] === "Queen St W"; }), kg = MAP.H.find(function (r) { return r[0] === "King St W"; }), dn = MAP.H.find(function (r) { return r[0] === "Dundas St W"; });
      var cars = [[car(), qn[1] + 10, 0, 1, 0.022], [car(), kg[1] - 10, 0.5, -1, 0.018], [car(), dn[1] + 10, 0.25, 1, 0.016], [car(), sp[1] + 18, 0.6, 1, 0.02, true]];
      anim.push(function (t) { cars.forEach(function (c4) { var u = ((t / 1000 * c4[4] + c4[2]) % 1 + 1) % 1; if (c4[3] < 0) u = 1 - u; if (c4[5]) { c4[0].position.set(c4[1], 0, -40 + u * (bw + 80)); c4[0].rotation.y = -Math.PI / 2; } else { c4[0].position.set(-60 + u * (W + 120), 0, c4[1]); c4[0].rotation.y = c4[3] < 0 ? Math.PI : 0; } }); });
      // neon shop strips on Queen West
      MAP.b.filter(function (b) { return b[4] === 4; }).forEach(function (b, i) { var col2 = ["#ff4fa3", "#4fd6ff", "#f5d27a", "#b478ff"][i % 4]; var st = mesh(B(Math.max(6, b[2] - 10), 2.2, 0.6), new THREE.MeshBasicMaterial({ color: col2, toneMapped: false }), b[0] + b[2] / 2, 20, b[1] + b[3] + 0.6); city.add(st); var sg2 = new THREE.Sprite(glowMat(col2, 0.5)); sg2.position.set(st.position.x, 18, st.position.z + 6); sg2.scale.set(b[2] * 1.1, 26, 1); city.add(sg2); });
    }

    /* ---------- fx ---------- */
    var fxObjs = [];
    var tracerM = new THREE.MeshBasicMaterial({ color: "#ffd88a", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    function addFx(f, pos) {
      var ps = pos[f.id];
      if (f.k === "sh" && ps) { var x0 = ps.x + Math.cos(ps.a) * 20, z0 = ps.y + Math.sin(ps.a) * 20, L = Math.hypot(f.x - x0, f.y - z0); var tr = mesh(B(1, 1, 1), tracerM.clone(), (x0 + f.x) / 2, 25, (z0 + f.y) / 2); tr.scale.set(L, f.w === "draco" ? 1.4 : 0.9, f.w === "draco" ? 1.4 : 0.9); tr.rotation.y = -Math.atan2(f.y - z0, f.x - x0); scene.add(tr); var mf = new THREE.Sprite(glowMat("#ffcf70", 1)); mf.position.set(x0, 25, z0); mf.scale.set(26, 26, 1); scene.add(mf); fxObjs.push({ o: tr, t: f.t, d: 140 }, { o: mf, t: f.t, d: 70 }); if (f.hit) { var hs = new THREE.Sprite(glowMat("#ff4d6a", 1)); hs.position.set(f.x, 24, f.y); hs.scale.set(22, 22, 1); scene.add(hs); fxObjs.push({ o: hs, t: f.t, d: 200 }); } var c = chars[f.id]; if (c) c.recoil = 1; }
      else if (f.k === "sl" && ps) { var w = (window.__stItems && window.__stItems.w[f.w]) || { rng: 40, arc: 1.3 }; var ag = new THREE.RingGeometry(w.rng - 5, w.rng + 1, 24, 1, 0, w.arc); var am = new THREE.MeshBasicMaterial({ color: "#e8f4ff", transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); var arc = new THREE.Mesh(ag, am); arc.rotation.x = -Math.PI / 2; arc.rotation.z = -ps.a - w.arc / 2; arc.position.set(ps.x, 22, ps.y); scene.add(arc); fxObjs.push({ o: arc, t: f.t, d: 220, own: true }); var c2 = chars[f.id]; if (c2) c2.swing = 1; }
      else if (f.k === "dmg") { var vc = null; for (var id in chars) if (chars[id].lastPos && Math.abs(chars[id].lastPos.x - f.x) < 1 && Math.abs(chars[id].lastPos.y - f.y - 26) < 1) vc = chars[id]; if (vc) vc.hitT = f.t; }
      else if (f.k === "boom") { var bs = new THREE.Sprite(glowMat("#ff4d6a", 1)); bs.position.set(f.x, 20, f.y); bs.scale.set(30, 30, 1); scene.add(bs); fxObjs.push({ o: bs, t: f.t, d: 600, grow: 3 }); }
      else if (f.k === "drop") { var ds = new THREE.Mesh(new THREE.CylinderGeometry(6, 14, 400, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#a9d7f5", transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ds.position.set(f.x, 200, f.y); scene.add(ds); fxObjs.push({ o: ds, t: f.t, d: 2500, own: true }); }
    }
    function tickFx(now) { fxObjs = fxObjs.filter(function (e) { var k = (now - e.t) / e.d; if (k >= 1) { scene.remove(e.o); if (e.o.material) e.o.material.dispose(); if (e.own && e.o.geometry) e.o.geometry.dispose(); return false; } if (e.o.material) e.o.material.opacity = (e.o.material.opacity > 0 ? 1 : 1) * (1 - k); if (e.grow) e.o.scale.setScalar(30 + k * 60); return true; }); }

    /* ---------- loot ---------- */
    var RAR = ["#ffffff", "#e8eefc", "#6ebeff", "#b478ff", "#f5d27a"];
    function lootObj(l, items) { var x = items.w[l[1]] || items.u[l[1]] || items.d[l[1]] || {}, r = x.r || 1, col = RAR[r]; var g = new THREE.Group(); g.position.set(l[2], 0, l[3]);
      var ring = mesh(geo("lring", function () { return new THREE.RingGeometry(10, 13, 32); }), mat("lr" + r, function () { return new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }); }), 0, 0.7, 0); ring.rotation.x = -Math.PI / 2; g.add(ring);
      var ped = mesh(C(9, 10, 2, 20), mat("ped", function () { return std({ color: "#141824", metalness: 0.6, roughness: 0.3, envMap: envTex }); }), 0, 1, 0); g.add(ped);
      var beam = mesh(geo("beam", function () { return new THREE.CylinderGeometry(7, 9, 60, 16, 1, true); }), mat("bm" + r, function () { return new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: r >= 3 ? 0.16 : 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); }), 0, 30, 0); g.add(beam);
      var gl = new THREE.Sprite(mat("lg" + r, function () { return glowMat(col, 0.55); })); gl.position.y = 10; gl.scale.set(40, 40, 1); g.add(gl);
      var spin = new THREE.Group(); spin.position.y = 12; var im = itemMesh(l[1], items); spin.add(im); g.add(spin); g.userData.spin = spin; g.userData.ph = l[0]; g.scale.setScalar(1.35); scene.add(g); return g; }

    /* ---------- frame ---------- */
    var built = false, target = new THREE.Vector3(), tmpV = new THREE.Vector3(), ray = new THREE.Raycaster(), groundP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    function size(w, h) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    function render(s) {
      var MAP = s.MAP, now = s.t; window.__stItems = s.items;
      if (!built) { buildCity(MAP); built = true; }
      if (el.width !== Math.round(s.VW * R.getPixelRatio()) || el.height !== Math.round(s.VH * R.getPixelRatio())) size(s.VW, s.VH);
      var portrait = s.VH > s.VW, dist = portrait ? 800 : 640, pitch = 0.84;
      target.set(s.cx, 0, s.cy); cam.position.set(s.cx, Math.sin(pitch) * dist, s.cy + Math.cos(pitch) * dist); cam.lookAt(target.x, 10, target.z - (portrait ? 30 : 0));
      warm.position.set(s.cx - 40, 110, s.cy + 90);
      // fx
      s.fx.forEach(function (f) { if (!f.r3) { f.r3 = 1; addFx(f, s.pos); } }); tickFx(now);
      // loot sync
      for (var id in lootObjs) if (!s.loot[id]) { scene.remove(lootObjs[id]); delete lootObjs[id]; }
      for (id in s.loot) { if (!lootObjs[id]) lootObjs[id] = lootObj(s.loot[id], s.items); var lo = lootObjs[id], near = Math.abs(lo.position.x - s.cx) < 700 && Math.abs(lo.position.z - s.cy) < 800; lo.visible = near; if (near) { lo.userData.spin.rotation.y = now / 700 + lo.userData.ph; lo.userData.spin.position.y = 13 + Math.sin(now / 380 + lo.userData.ph) * 2; } }
      // players
      for (id in chars) if (!s.players[id]) { scene.remove(chars[id].g); chars[id].tag.remove(); delete chars[id]; }
      var half = new THREE.Vector3();
      for (id in s.players) { var p = s.players[id], ps = s.pos[id]; if (!chars[id]) chars[id] = buildChar(p); var c = chars[id]; dress(c, p); var dead = !ps || p.st & 1; c.g.visible = !dead; c.tag.style.display = dead ? "none" : ""; if (dead) continue;
        c.lastPos = { x: ps.x, y: ps.y - 26 };
        c.g.position.set(ps.x, 0, ps.y); c.g.scale.setScalar(1.75); var tgtA = -ps.a, da = Math.atan2(Math.sin(tgtA - c.ang), Math.cos(tgtA - c.ang)); c.ang += da * Math.min(1, s.dt * 16); c.g.rotation.y = c.ang;
        c.stride += (ps.mv ? s.dt * 11 : 0); var sw = ps.mv ? Math.sin(c.stride) * 0.6 : 0; c.legs[0].hip.rotation.z = sw; c.legs[1].hip.rotation.z = -sw; c.body.position.y = ps.mv ? Math.abs(Math.cos(c.stride)) * 1.2 : 0;
        c.recoil = Math.max(0, c.recoil - s.dt * 8); c.swing = Math.max(0, c.swing - s.dt * 5);
        var aim = (p.st & 4 && p.g) || (p.m && p.m !== "fists") ? 1 : 0.6; c.arms[1].sho.rotation.z = Math.PI / 2 * aim - c.recoil * 0.35 + (c.swing ? Math.sin(c.swing * Math.PI) * 0.9 : 0); c.arms[1].sho.rotation.x = c.swing ? -0.9 + c.swing * 1.6 : 0.12;
        c.arms[0].sho.rotation.z = ps.mv ? -sw * 0.8 : 0.15; c.arms[0].sho.rotation.x = -0.12;
        c.meRing.visible = +id === s.me; var hk = Math.max(0, 1 - (now - c.hitT) / 260); c.flash.material.opacity = hk * 0.8;
        if (p.st & 2) c.g.traverse(function () {});
        // overhead tag
        half.set(ps.x, 96, ps.y).project(cam); var sx = (half.x * 0.5 + 0.5) * s.VW, sy = (-half.y * 0.5 + 0.5) * s.VH;
        var tg = c.tag; tg.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) translate(-50%,-100%)";
        var hp = Math.max(0, p.hp == null ? 100 : p.hp); if (tg._hp !== hp) { tg._hp = hp; var bar = tg.querySelector("i"); bar.style.width = hp + "%"; bar.className = hp < 35 ? "low" : ""; } if (tg._dr !== p.dr) { tg._dr = p.dr; tg.querySelector(".st-tag-d").textContent = p.dr ? "◆ " + p.dr : ""; } tg.classList.toggle("me", +id === s.me);
      }
      anim.forEach(function (f) { f(now); });
      R.render(scene, cam);
    }
    function groundAt(mx, my, VW, VH) { ray.setFromCamera({ x: mx / VW * 2 - 1, y: -(my / VH) * 2 + 1 }, cam); var o = new THREE.Vector3(); return ray.ray.intersectPlane(groundP, o) ? [o.x, o.z] : null; }
    return { render: render, groundAt: groundAt, el: el };
  };
})();
