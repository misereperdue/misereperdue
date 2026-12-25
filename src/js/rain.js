/* Header weather (per dc): animated rain, drifting clouds, a faded moon and
 * periodic lightning behind the glass nav pill and the Chat/Globe top bars.
 * One <canvas class="hero-rain"> inside header.hero, drawn in a worker when supported.
 *  - DPR capped at 2, ~80 streaks batched into 3 strokes per frame.
 *  - Clouds: 3 periodic soft-noise textures generated once (small offscreen
 *    canvases, scaled up smoothly) and scrolled at different speeds. The moon
 *    sits behind them; its halo breathes slowly and brightens where the cloud
 *    cover over it thins. Fixed orientation (per dc 17:40/17:44): the original
 *    crescent turned a quarter-turn clockwise then mirrored left-right, lit
 *    limb low-right; the halo, inner glow and shine-through centre on the lit
 *    crescent and fade smoothly to nothing (no earthshine, no disc outline).
 *  - Lightning every ~8–20 s: a localized in-cloud flash and sometimes
 *    a thin branched channel. No full-header wash, shake or audio.
 *  - Paused when the tab is hidden or the header is offscreen; one static frame
 *    (moon, no lightning) under prefers-reduced-motion.
 *  - Re-themes when <html data-theme> changes. */
(function () {
  "use strict";
  var workerSide = typeof document === "undefined";
  var root = workerSide ? null : document.documentElement;
  // Same paint routine on both paths; workers use OffscreenCanvas only for
  // scratch textures and the transferred display canvas.
  function renderer(cv, makeCanvas, requestFrame, cancelFrame) {
    var ctx = cv.getContext("2d", { alpha: false });
    if (!ctx) return null;
    var state = null;

  var PAL = {
    dark: {
      sky: ["#040a1f", "#0a1636", "#0d1b40"],
      cloud: [[44, 62, 108], [60, 84, 138], [84, 110, 166]],
      cloudA: [0.62, 0.55, 0.45],
      rain: "190,214,245",
      rainA: [0.13, 0.19, 0.26],
      mist: "120,150,200",
      stars: 1, moon: [222, 234, 250], moonA: 0.36, halo: "170,200,240", haloA: 0.18,
      flash: "205,222,255", flashA: 0.21, bolt: "232,240,255",
    },
    light: {
      sky: ["#b7c3d3", "#cdd6e2", "#dfe5ee"],
      cloud: [[126, 139, 160], [158, 171, 192], [246, 248, 252]],
      cloudA: [0.62, 0.62, 0.7],
      rain: "52,70,104",
      rainA: [0.095, 0.14, 0.21],
      mist: "255,255,255",
      stars: 0, moon: [255, 255, 255], moonA: 0.48, halo: "120,138,166", haloA: 0.145,
      flash: "255,255,255", flashA: 0.125, bolt: "255,255,255",
    },
  };

  // ---- periodic value noise (wraps horizontally so clouds scroll forever) ----
  function rng(seed) {
    return function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function sm(t) { return t * t * (3 - 2 * t); }
  function cloudTex(seed, w, h, cells, color, alpha, top, bottom) {
    var r = rng(seed), oct = [], o, i, j;
    for (o = 0; o < 4; o++) {
      var cx = cells << o, cy = Math.max(2, Math.round((cells << o) * h / w)) + 1, g = [];
      for (i = 0; i < cx * cy; i++) g.push(r());
      oct.push({ cx: cx, cy: cy, g: g });
    }
    function val(n, x, y) {
      var fx = x * n.cx, fy = y * (n.cy - 1), x0 = Math.floor(fx), y0 = Math.floor(fy),
        tx = sm(fx - x0), ty = sm(fy - y0), x1 = (x0 + 1) % n.cx, y1 = Math.min(y0 + 1, n.cy - 1);
      x0 %= n.cx;
      var a = n.g[y0 * n.cx + x0], b = n.g[y0 * n.cx + x1], c = n.g[y1 * n.cx + x0], d = n.g[y1 * n.cx + x1];
      return a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty;
    }
    var c = makeCanvas();
    c.width = w; c.height = h;
    var x2 = c.getContext("2d"), img = x2.createImageData(w, h), d = img.data, p = 0, cover = new Float32Array(w * h);
    for (j = 0; j < h; j++) {
      var yy = j / (h - 1), band = Math.min(1, Math.max(0, (yy - top) / 0.25)) * Math.min(1, Math.max(0, (bottom - yy) / 0.3));
      for (i = 0; i < w; i++) {
        var xx = i / w, n = 0, amp = 0.5;
        for (o = 0; o < 4; o++) { n += val(oct[o], xx, yy) * amp; amp *= 0.5; }
        n = (n / 0.9375 - 0.42) / 0.38;
        n = n < 0 ? 0 : n > 1 ? 1 : sm(n);
        var a = n * alpha * band;
        cover[j * w + i] = a;
        d[p++] = color[0]; d[p++] = color[1]; d[p++] = color[2];
        d[p++] = Math.round(255 * a);
      }
    }
    x2.putImageData(img, 0, 0);
    c.cover = cover;
    return c;
  }
  // Moon: a crescent (lit limb, faint maria; dark side fully clear, per dc 17:52),
  // softened once in a padded texture; the halo is a live gradient.
  // Orientation (per dc 17:40/17:44): the original crescent (shadow disc
  // up-left of centre) turned 90 deg clockwise, then mirrored horizontally, so
  // the shadow disc sits up-left and the lit limb faces low-right (MOON_LIT).
  // Fixed, no live rotation.
  var MOON_LIT = [0.507, 0.862]; // unit vector, screen coords (y down)
  // glows centre on the lit crescent's centroid (0.49 r along MOON_LIT), start
  // at their peak (no flat inner disc) and ease out to exactly 0, so no layer
  // ever shows a circular edge
  var GLOW_FALL = [[0, 1], [0.12, 0.72], [0.28, 0.42], [0.48, 0.19], [0.7, 0.06], [0.86, 0.015], [1, 0]];
  function moonGlow(cx, cy, R, peak) {
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    for (var i = 0; i < GLOW_FALL.length; i++)
      g.addColorStop(GLOW_FALL[i][0], "rgba(" + pal.halo + "," + (peak * GLOW_FALL[i][1]).toFixed(4) + ")");
    ctx.fillStyle = g;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  }
  function moonTex(col, alpha) {
    var s = 128, c = makeCanvas();
    c.width = c.height = s;
    var m = c.getContext("2d"), img = m.createImageData(s, s), d = img.data, r = rng(5), spots = [], i, x, y, p = 0;
    for (i = 0; i < 7; i++) spots.push([0.25 + r() * 0.5, 0.25 + r() * 0.5, 0.08 + r() * 0.12, 0.1 + r() * 0.12]);
    for (y = 0; y < s; y++) for (x = 0; x < s; x++) {
      var dx = (x + 0.5) / s - 0.5, dy = (y + 0.5) / s - 0.5, dd = Math.sqrt(dx * dx + dy * dy) / 0.5;
      // Base crescent mask, softened below before drawing.
      var edge = 1 - sm(Math.min(1, Math.max(0, (dd - 0.94) / 0.06))), shade = 1 - 0.12 * dd * dd;
      // shadow disc: original offset (-0.17,-0.1) turned 90 deg cw -> (0.1,-0.17),
      // then mirrored left-right -> (-0.1,-0.17)
      var ox = dx + 0.1, oy = dy + 0.17, od = Math.sqrt(ox * ox + oy * oy) / 0.45;
      var lit = sm(Math.min(1, Math.max(0, (od - 0.94) / 0.1)));
      for (i = 0; i < spots.length; i++) {
        var sx = (x + 0.5) / s - spots[i][0], sy = (y + 0.5) / s - spots[i][1], q = Math.sqrt(sx * sx + sy * sy) / spots[i][2];
        if (q < 1) shade -= spots[i][3] * 0.6 * (1 - sm(q));
      }
      // a touch brighter along the sunlit limb
      shade += 0.08 * lit * sm(Math.min(1, Math.max(0, (dd - 0.6) / 0.35)));
      var a = lit, tone = shade * (0.82 + 0.18 * lit);
      d[p++] = Math.min(255, col[0] * tone); d[p++] = Math.min(255, col[1] * tone); d[p++] = Math.min(255, col[2] * tone);
      d[p++] = Math.round(255 * alpha * edge * a);
    }
    // Bake a Gaussian alpha blur once, including on iOS canvas implementations
    // without ctx.filter. Padding lets the limb fade without clipped edges.
    var size = s + 32, soft = makeCanvas();
    soft.width = soft.height = size;
    var smoothed = soft.getContext("2d"), out = smoothed.createImageData(size, size);
    var horizontal = new Float32Array(size * size), weights = [], sum = 0;
    for (i = -20; i <= 20; i++) { var weight = Math.exp(-i * i / 128); weights.push(weight); sum += weight; }
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) {
      var value = 0, sy = y - 16;
      if (sy >= 0 && sy < s) for (i = -20; i <= 20; i++) {
        var sx = x + i - 16;
        if (sx >= 0 && sx < s) value += d[(sy * s + sx) * 4 + 3] * weights[i + 20];
      }
      horizontal[y * size + x] = value / sum;
    }
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) {
      var value = 0;
      for (i = -20; i <= 20; i++) {
        var sy = y + i;
        if (sy >= 0 && sy < size) value += horizontal[sy * size + x] * weights[i + 20];
      }
      var offset = (y * size + x) * 4;
      out.data[offset] = col[0]; out.data[offset + 1] = col[1]; out.data[offset + 2] = col[2];
      out.data[offset + 3] = Math.round(value / sum);
    }
    smoothed.putImageData(out, 0, 0);
    return soft;
  }

  var W = 0, H = 0, HF = 0, dpr = 1, pal, clouds = [], moon, skyGrad, mistGrad, drops = [];
  var LAYERS = [ // far, mid, near
    { speed: 7, scale: 1.0, y: -0.08, h: 0.95 },
    { speed: 13, scale: 1.25, y: -0.02, h: 0.9 },
    { speed: 22, scale: 1.6, y: 0.04, h: 0.85 },
  ];
  var TW = 192, TH = 48;

  function theme() { return state.theme; }

  function build() {
    pal = PAL[theme()];
    clouds = [];
    for (var k = 0; k < 3; k++) clouds.push(cloudTex(11 + k * 37, TW, TH, 3 + k, pal.cloud[k], pal.cloudA[k], 0, 0.9 - k * 0.12));
    moon = moonTex(pal.moon, pal.moonA);
    paint();
  }
  function paint() {
    if (!W) return;
    skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, pal.sky[0]);
    skyGrad.addColorStop(0.55, pal.sky[1]);
    skyGrad.addColorStop(1, pal.sky[2]);
    mistGrad = ctx.createLinearGradient(0, H * 0.45, 0, H);
    mistGrad.addColorStop(0, "rgba(" + pal.mist + ",0)");
    mistGrad.addColorStop(1, "rgba(" + pal.mist + ",0.10)");
  }

  function seedDrops() {
    var n = Math.min(140, Math.round((W * HF) / 900)), r = rng(7);
    drops = [];
    for (var i = 0; i < n; i++) {
      var layer = i % 3; // 0 far, 1 mid, 2 near
      drops.push({
        l: layer,
        x: r() * (W + 60) - 30,
        y: r() * HF,
        v: (360 + layer * 180) * (0.76 + r() * 0.49), // CSS px / s
        len: (6 + layer * 6) * (0.62 + r() * 0.80),
        slant: 0.115 + layer * 0.027 + r() * 0.095,
      });
    }
  }

  // Stars (dark sky only): a few dozen tiny points, fixed per size, gentle twinkle.
  var stars = [];
  function seedStars() {
    var r = rng(29), n = Math.round(Math.min(56, Math.max(28, W * 0.11)));
    stars = [];
    for (var i = 0; i < n; i++) {
      var big = i < 2;
      stars.push({
        x: r() * W, y: 4 + r() * (H * 0.8), s: big ? 1.2 + r() * 0.3 : 0.45 + r() * r() * 0.65,
        a: big ? 0.95 : 0.4 + r() * 0.45, f: 0.35 + r() * 0.9, ph: r() * 6.283,
      });
    }
  }
  function drawStars(t, offs, wash) {
    var k, i, st, cv2, a, tw;
    ctx.fillStyle = "#f2f6ff";
    for (i = 0; i < stars.length; i++) {
      st = stars[i]; cv2 = 0;
      for (k = 0; k < 3; k++) {
        var L = LAYERS[k];
        cv2 += coverAt(k, st.x, st.y, offs[k], Math.max(W, 390) * L.scale, H * L.h, H * L.y);
      }
      tw = 0.72 + 0.28 * Math.sin(t * st.f + st.ph);
      a = st.a * tw * Math.max(0, 1 - cv2 * 1.4) * wash;
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(st.x, st.y, st.s, 0, 6.283); ctx.fill();
      if (st.s > 1) { // brighter ones: a faint soft glow
        ctx.globalAlpha = a * 0.18;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.s * 3, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(img, mp) {
    var radius = mp.r * img.width / 128;
    ctx.drawImage(img, mp.x - radius, mp.y - radius, radius * 2, radius * 2);
  }
  function resize() {
    var w = state.w, h = state.h, ext = state.ext;
    dpr = Math.min(state.coarse ? 1.25 : 2, state.dpr);
    if (w === W && h === HF && H === Math.max(1, h - ext) && cv.width === Math.round(w * dpr)) return;
    W = w; HF = h; H = Math.max(1, h - ext);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(HF * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    paint();
    seedDrops();
    seedStars();
    draw(0);
  }

  // ---- moon placement + cloud cover over it ----
  function moonPos() {
    // upper right, clear of the centred nav pill; nudged 8px right and 8px down
    // (per dc 17:48), still >= 18px from the right edge
    var r = Math.max(10, Math.min(16, W * 0.034));
    return { x: Math.min(W - r - 18, W * 0.5 + 126), y: Math.max(r + 8, H * 0.2) + 8, r: r };
  }
  function coverAt(k, px, py, off, tw, th, y0) {
    var u = (px - off) / tw; u -= Math.floor(u);
    var v = (py - y0) / th;
    if (v < 0 || v >= 1) return 0;
    return clouds[k].cover[Math.floor(v * TH) * TW + Math.floor(u * TW)];
  }

  // ---- lightning ----
  var flashAt = -1, nextFlash = 6 + Math.random() * 6, returnStroke = false, bolt = null, flashX = 0, flashY = 0;
  function scheduleFlash(t) { nextFlash = t + 8 + Math.random() * 12; }
  function trigger(t) {
    flashAt = t;
    flashX = W * (0.15 + Math.random() * 0.7);
    flashY = H * (0.13 + Math.random() * 0.13);
    returnStroke = Math.random() < 0.24;
    bolt = null;
    if (Math.random() < 0.32) {
      var x = flashX - 12, y = flashY - 5, points = [[x, y]], branches = [], drift = (Math.random() - 0.5) * 15;
      for (var i = 0; i < 12 && y < H * 0.63; i++) {
        x += (Math.random() - 0.5) * 14 + drift * 0.22;
        y += 2 + Math.random() * (i % 3 ? 8 : 17);
        points.push([x, y]);
        if ((i === 3 || i === 6) && Math.random() < 0.77) {
          var side = i === 3 ? -1 : 1, bx = x + side * (5 + Math.random() * 7);
          branches.push([[x,y],[bx,y + 4],[bx + side * 4,y + 13],[bx + side * 11,y + 24]]);
        }
      }
      bolt = { points: points, branches: branches };
    }
    scheduleFlash(t);
  }
  function flashLevel(t) {
    var age = t - flashAt;
    if (flashAt < 0 || age < 0 || age > 0.38) return 0;
    // Quick onset, longer cloud afterglow; on the occasional return only
    // a small, weaker pulse, rather than multiple equal flashes.
    var glow = Math.min(1, age / 0.021) * Math.exp(-Math.max(0, age - 0.021) / 0.074);
    if (returnStroke && age > 0.148) glow += 0.20 * Math.min(1, (age - 0.148) / 0.016) * Math.exp(-Math.max(0, age - 0.164) / 0.047);
    return glow;
  }
  function cloudFlash(level) {
    var radius = Math.min(W * 0.58, H * 1.45), a = pal.flashA * level;
    ctx.save();
    ctx.translate(flashX, flashY);
    ctx.scale(1, 0.51);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    g.addColorStop(0, "rgba(" + pal.flash + "," + a.toFixed(3) + ")");
    g.addColorStop(0.34, "rgba(" + pal.flash + "," + (a * 0.48).toFixed(3) + ")");
    g.addColorStop(1, "rgba(" + pal.flash + ",0)");
    ctx.fillStyle = g;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  var t0 = 0, last = 0;
  // Each tile is at least as wide as the viewport. Only draw the wrapped copy
  // when it can touch the canvas; don't enqueue offscreen bitmap work alongside chat.
  function drawCloud(k, x, y, w, h) {
    var tile = clouds[k];
    ctx.drawImage(tile, x, y, w, h);
    if (x + w < W) ctx.drawImage(tile, x + w, y, w, h);
  }
  function draw(dt) {
    if (!W) return;
    var t = (t0 += dt), k, i, still = state.reduced;
    // Keep the weather continuous through chat navigation. Skip scheduled
    // lightning here, without replaying overdue flashes on the next page.
    if (!still && dt > 0 && t >= nextFlash) {
      if (state.chat) scheduleFlash(t);
      else trigger(t);
    }
    var fl = still || state.chat ? 0 : flashLevel(t);

    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, HF);

    // moon + halo (behind clouds); halo breathes and grows where clouds thin
    var mp = moonPos(), offs = [], cover = 0;
    for (k = 0; k < 3; k++) {
      var L = LAYERS[k], tw = Math.max(W, 390) * L.scale;
      offs.push(-((t * L.speed) % tw));
      cover += coverAt(k, mp.x, mp.y, offs[k], tw, H * L.h, H * L.y);
    }
    if (pal.stars) drawStars(t, offs, 1 - fl * 0.38);
    var clear = Math.max(0, 1 - cover * 1.1), breathe = 0.82 + 0.18 * Math.sin(t * 0.9);
    // layered glow centred on the lit crescent: wide breathing halo + tight glow
    var lx = mp.x + MOON_LIT[0] * mp.r * 0.49, ly = mp.y + MOON_LIT[1] * mp.r * 0.49;
    var ha = pal.haloA * breathe * (0.45 + 0.55 * clear);
    moonGlow(lx, ly, mp.r * (4.2 + 1.2 * clear), ha);
    moonGlow(lx, ly, mp.r * 2, ha * 0.75);
    ctx.globalAlpha = 0.75 + 0.25 * clear;
    drawMoon(moon, mp);
    ctx.globalAlpha = 1;

    // clouds: each texture spans a tile of (W*scale) and wraps horizontally;
    // a lightning bolt (if any) sits between the far and mid layers
    for (k = 0; k < 3; k++) {
      var L2 = LAYERS[k], tw2 = Math.max(W, 390) * L2.scale, th2 = H * L2.h, y = H * L2.y, off = offs[k];
      drawCloud(k, off, y, tw2, th2);
      if (k === 0 && fl > 0.025) {
        cloudFlash(fl);
        if (bolt && fl > 0.10) drawBolt(fl);
      }
    }

    // the moon shines through passing cloud: soft glow + crescent re-drawn on top
    var thru = Math.min(1, cover * 1.6);
    if (thru > 0.02) {
      moonGlow(lx, ly, mp.r * 2.6, 0.32 * thru * breathe);
      ctx.globalAlpha = thru * (0.62 + 0.08 * breathe);
      drawMoon(moon, mp);
      ctx.globalAlpha = 1;
    }

    // Rain: finer, variable streaks sharing a wind direction. Keep one
    // stroke per depth, including on the main-thread fallback.
    ctx.lineCap = "butt";
    for (k = 0; k < 3; k++) {
      ctx.beginPath();
      for (i = k; i < drops.length; i += 3) {
        var d = drops[i];
        d.y += d.v * dt;
        d.x += d.v * d.slant * dt;
        if (d.y - d.len > HF) { d.y = -Math.random() * 20; d.x = Math.random() * (W + 60) - 30; }
        if (d.x > W + 30) d.x -= W + 60;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * d.slant, d.y - d.len);
      }
      ctx.strokeStyle = "rgba(" + pal.rain + "," + pal.rainA[k] + ")";
      ctx.lineWidth = 0.52 + k * 0.18;
      ctx.stroke();
    }
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);
  }
  function drawBolt(fl) {
    function trace(points) {
      ctx.moveTo(points[0][0], points[0][1]);
      for (var i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    ctx.beginPath();
    trace(bolt.points);
    ctx.strokeStyle = "rgba(" + pal.bolt + "," + (0.39 * fl).toFixed(3) + ")";
    ctx.lineWidth = 0.72;
    ctx.stroke();
    if (bolt.branches.length) {
      ctx.beginPath();
      bolt.branches.forEach(trace);
      ctx.strokeStyle = "rgba(" + pal.bolt + "," + (0.22 * fl).toFixed(3) + ")";
      ctx.lineWidth = 0.46;
      ctx.stroke();
    }
  }

  var raf = 0, paintTimer = 0;
  function frame(ts) {
    raf = 0;
    if (!running()) return;
    var dt = last ? Math.min(0.075, (ts - last) / 1000) : 0;
    last = ts;
    draw(dt);
    schedule();
  }
  function running() { return state.visible && !state.reduced; }
  function stop() {
    if (paintTimer) clearTimeout(paintTimer);
    if (raf) cancelFrame(raf);
    paintTimer = raf = last = 0;
  }
  function schedule() {
    if (!running()) { stop(); return; }
    if (raf || paintTimer) return;
    // Reuse the same weather layers and elapsed-time motion. On a phone,
    // sleep between paints instead of waking every 60/120 Hz display tick.
    var step = state.keyboard ? 49 : state.coarse ? 48 : 0;
    var delay = step && last ? last + step - performance.now() - 5 : 0;
    if (delay > 1) paintTimer = setTimeout(function () {
      paintTimer = 0;
      if (running()) raf = requestFrame(frame);
    }, delay);
    else raf = requestFrame(frame);
  }

  return {
    update: function (next) {
      var prev = state;
      state = next;
      if (!prev || prev.theme !== state.theme) build();
      resize();
      if (!prev || prev.reduced !== state.reduced) { if (state.reduced) draw(0.6); }
      else if (state.reduced && prev.theme !== state.theme) draw(0);
      schedule();
    },
    flash: function () { if (state && !state.reduced) trigger(t0); }
  };
  }
  // ---- real moon numbers (MPRain.moonAt only; the drawn moon no longer follows
  // them, per dc 17:40). Zenith angle of the bright limb = illumination angle -
  // parallactic angle, measured from straight up (SunCalc-style math, inlined).
  // Location is guessed from the timezone (no geolocation prompt).
  var RAD = Math.PI / 180, OBL = RAD * 23.4397;
  function raOf(l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); }
  function decOf(l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); }
  function moonSky(date, lat, lon) {
    var d = date.valueOf() / 864e5 - 0.5 + 2440588 - 2451545;
    var M = RAD * (357.5291 + 0.98560028 * d), C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    var sl = M + C + RAD * 102.9372 + Math.PI, sDec = decOf(sl, 0), sRa = raOf(sl, 0);
    var mL = RAD * (218.316 + 13.176396 * d), mM = RAD * (134.963 + 13.064993 * d), mF = RAD * (93.272 + 13.22935 * d);
    var ml = mL + RAD * 6.289 * Math.sin(mM), mb = RAD * 5.128 * Math.sin(mF), mDist = 385001 - 20905 * Math.cos(mM);
    var mDec = decOf(ml, mb), mRa = raOf(ml, mb), sDist = 149598000;
    var phi = Math.acos(Math.sin(sDec) * Math.sin(mDec) + Math.cos(sDec) * Math.cos(mDec) * Math.cos(sRa - mRa));
    var inc = Math.atan2(sDist * Math.sin(phi), mDist - sDist * Math.cos(phi));
    var ang = Math.atan2(Math.cos(sDec) * Math.sin(sRa - mRa), Math.sin(sDec) * Math.cos(mDec) - Math.cos(sDec) * Math.sin(mDec) * Math.cos(sRa - mRa));
    var ph = RAD * lat, Hh = RAD * (280.16 + 360.9856235 * d) + RAD * lon - mRa;
    var pa = Math.atan2(Math.sin(Hh), Math.tan(ph) * Math.cos(mDec) - Math.sin(mDec) * Math.cos(Hh));
    var alt = Math.asin(Math.sin(ph) * Math.sin(mDec) + Math.cos(ph) * Math.cos(mDec) * Math.cos(Hh));
    return { zenith: ang - pa, fraction: (1 + Math.cos(inc)) / 2, alt: alt, angle: ang, parallactic: pa };
  }
  var ZONES = {
    "America/Toronto": [43.65, -79.38], "America/Montreal": [45.5, -73.57], "America/New_York": [40.71, -74.01],
    "America/Detroit": [42.33, -83.05], "America/Chicago": [41.88, -87.63], "America/Winnipeg": [49.9, -97.14],
    "America/Denver": [39.74, -104.99], "America/Edmonton": [53.55, -113.49], "America/Phoenix": [33.45, -112.07],
    "America/Los_Angeles": [34.05, -118.24], "America/Vancouver": [49.28, -123.12], "America/Halifax": [44.65, -63.57],
    "America/Mexico_City": [19.43, -99.13], "America/Sao_Paulo": [-23.55, -46.63], "America/Bogota": [4.71, -74.07],
    "America/Argentina/Buenos_Aires": [-34.6, -58.38], "Europe/London": [51.51, -0.13], "Europe/Dublin": [53.35, -6.26],
    "Europe/Paris": [48.86, 2.35], "Europe/Berlin": [52.52, 13.4], "Europe/Madrid": [40.42, -3.7], "Europe/Rome": [41.9, 12.5],
    "Europe/Amsterdam": [52.37, 4.9], "Europe/Brussels": [50.85, 4.35], "Europe/Stockholm": [59.33, 18.07],
    "Europe/Moscow": [55.76, 37.62], "Europe/Istanbul": [41.01, 28.98], "Africa/Lagos": [6.52, 3.38], "Africa/Cairo": [30.04, 31.24],
    "Africa/Johannesburg": [-26.2, 28.05], "Asia/Dubai": [25.2, 55.27], "Asia/Kolkata": [28.61, 77.21], "Asia/Singapore": [1.35, 103.82],
    "Asia/Hong_Kong": [22.32, 114.17], "Asia/Shanghai": [31.23, 121.47], "Asia/Tokyo": [35.68, 139.69], "Asia/Seoul": [37.57, 126.98],
    "Australia/Sydney": [-33.87, 151.21], "Australia/Melbourne": [-37.81, 144.96], "Pacific/Auckland": [-36.85, 174.76],
  };
  function where() {
    var tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    if (ZONES[tz]) return ZONES[tz];
    if (!tz) return [43.65, -79.38]; // Toronto
    // unknown zone: longitude from the UTC offset (15 deg/hour), mid-latitude
    return [45, Math.max(-180, Math.min(180, -new Date().getTimezoneOffset() / 4))];
  }
  var LOC = where(), moonForced = null;
  function moonAim() { return moonSky(moonForced || new Date(), LOC[0], LOC[1]); }

  function moonAt(date) {
    moonForced = date ? new Date(date) : null;
    var m = moonAim();
    var deg = function (x) { return Math.round(x / RAD * 10) / 10; };
    return { zenithDeg: deg(m.zenith), rotDeg: 90, mirrored: true, angleDeg: deg(m.angle), parallacticDeg: deg(m.parallactic), altitudeDeg: deg(m.alt), illuminated: Math.round(m.fraction * 1000) / 1000, lat: LOC[0], lon: LOC[1] };
  }

  if (workerSide) {
    var engine = null;
    self.onmessage = function (event) {
      var msg = event.data;
      if (msg.type === "init") {
        try {
          engine = renderer(msg.canvas, function () { return new OffscreenCanvas(1, 1); }, function (callback) {
            if (self.requestAnimationFrame && self.cancelAnimationFrame) {
              try { return self.requestAnimationFrame(callback); } catch (_) {}
            }
            // Negative IDs distinguish timer fallback from animation frame IDs.
            return -setTimeout(function () { callback(performance.now()); }, 16);
          }, function (id) {
            if (id < 0) clearTimeout(-id);
            else self.cancelAnimationFrame(id);
          });
          if (!engine) throw Error("Rain canvas unavailable");
          engine.update(msg.state);
          self.postMessage("drawn");
        } catch (_) { self.postMessage("unavailable"); }
      } else if (msg.type === "update") engine?.update(msg.state);
      else if (msg.type === "flash") engine?.flash();
    };
    try { self.postMessage(new OffscreenCanvas(1, 1).getContext("2d") ? "ready" : "unavailable"); }
    catch (_) { self.postMessage("unavailable"); }
    return;
  }

  var cv = document.querySelector("canvas.hero-rain");
  if (!cv) return;
  var scriptURL = document.currentScript?.src;
  var touch = window.matchMedia?.("(pointer: coarse)");
  var rm = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  var visible = true, local = null, worker = null, transferred = false, timer = 0;
  var ro, io, lastState, previousKey;
  function state() {
    var box = cv.getBoundingClientRect(), style = getComputedStyle(cv);
    return {
      w: Math.max(1, Math.round(box.width)), h: Math.max(1, Math.round(box.height)),
      dpr: devicePixelRatio || 1, ext: parseFloat(style.getPropertyValue("--sky-ext")) || 0,
      theme: root.getAttribute("data-theme") === "light" ? "light" : "dark",
      visible: visible && !document.hidden && style.visibility === "visible" && !root.classList.contains("mp-ios-scroll"),
      reduced: !!rm?.matches, coarse: !!touch?.matches,
      chat: !!document.querySelector("#journal.on #chat"),
      keyboard: root.matches(".mp-kb,.mp-chat-keyboard-transit") && !!document.querySelector("#journal.on #chat:is(.dmx-thread,.dmx-room)")
    };
  }
  function update() {
    var next = state(), key = JSON.stringify(next);
    if (key === previousKey) return;
    previousKey = key; lastState = next;
    if (local) local.update(next);
    else if (transferred) worker?.postMessage({type:"update",state:next});
  }
  function observeCanvas() {
    ro?.disconnect(); io?.disconnect();
    if (window.ResizeObserver) (ro = new ResizeObserver(update)).observe(cv);
    if (window.IntersectionObserver) {
      io = new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        update();
      });
      io.observe(cv);
    }
  }
  function fallback() {
    clearTimeout(timer);
    worker?.terminate(); worker = null;
    if (local) return;
    if (transferred) {
      var replacement = cv.cloneNode();
      cv.replaceWith(replacement);
      cv = replacement;
      observeCanvas();
    }
    transferred = false;
    local = renderer(cv, function () { return document.createElement("canvas"); }, requestAnimationFrame.bind(window), cancelAnimationFrame.bind(window));
    if (local) local.update(lastState || state());
  }
  function start() {
    update();
    observeCanvas();
    if (!window.ResizeObserver) window.addEventListener("resize", update);
    rm?.addEventListener?.("change", update);
    touch?.addEventListener?.("change", update);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    // IntersectionObserver still intersects a visibility:hidden canvas.
    // Follow keyboard paint visibility changes once, not each resize frame.
    var keyboardFlags = () => root.matches(".mp-kb,.mp-chat-keyboard-transit");
    var keyboard = keyboardFlags();
    if (window.MutationObserver) new MutationObserver(function (records) {
      var next = keyboardFlags(), changed = keyboard !== next;
      keyboard = next;
      if (changed || records.some(record => record.attributeName === "data-theme")) update();
    }).observe(root, {attributes:true,attributeFilter:["data-theme","class"]});
    var journal = document.getElementById("journal");
    if (journal && window.MutationObserver)
      new MutationObserver(update).observe(journal,{attributes:true,attributeFilter:["class"]});
    document.addEventListener("mp-chat-view-change",update);
    if (!scriptURL || !window.Worker || !cv.transferControlToOffscreen) return fallback();
    try {
      worker = new Worker(scriptURL);
      timer = setTimeout(fallback, 1800);
      worker.onerror = fallback;
      worker.onmessageerror = fallback;
      worker.onmessage = function (event) {
        if (!worker) return;
        if (event.data === "ready") {
          try {
            var surface = cv.transferControlToOffscreen();
            transferred = true;
            worker.postMessage({type:"init",canvas:surface,state:lastState},[surface]);
          } catch (_) { fallback(); }
        } else if (event.data === "drawn") clearTimeout(timer);
        else if (event.data === "unavailable") fallback();
      };
    } catch (_) { fallback(); }
  }
  window.MPRain = {
    flash: function () { if (local) local.flash(); else if (transferred) worker?.postMessage({type:"flash"}); },
    moonAt: moonAt
  };
  var started = false;
  function once() { if (!started) { started = true; start(); } }
  if (root.classList.contains("mp-loading") && window.MutationObserver) {
    var wait = new MutationObserver(function () {
      if (!root.classList.contains("mp-loading")) { wait.disconnect(); requestAnimationFrame(once); }
    });
    wait.observe(root, {attributes:true,attributeFilter:["class"]});
    setTimeout(function () { wait.disconnect(); once(); }, 3000);
  } else once();
})();
