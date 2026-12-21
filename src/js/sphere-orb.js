/* Sphere power (per dc): the avatar becomes the glowing glass orb from dc's Holo.mp4 reference.
   One hidden <video> (img/powers/sphere-orb.mp4, a seamless 13.5 s loop of the real orb) is decoded once;
   every visible Sphere avatar gets a small <canvas> that paints the current video frame. 20 orbs in chat
   cost one decode. The video only plays while an orb is on screen. Until a frame is ready, with Reduce
   motion, or if the browser refuses autoplay (Low Power Mode), the CSS still frame shows instead.
   It is a clear orb: no colour options (per dc). */
(function () {
  "use strict";
  var SEL = ".chat-msg.pw-sphere .chat-avatar-wrap, .mp-pb-av.pw-sphere .chat-avatar-wrap, .mpd-me.pw-sphere .chat-avatar-wrap, .fd-pwav.pw-sphere .chat-avatar-wrap";
  var POWER = ".chat-msg.pw-sphere,.mp-pb-av.pw-sphere,.mpd-me.pw-sphere,.fd-pwav.pw-sphere";
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var video = null, playing = false, failed = false, playingAttempt = 0, visible = new Set(), owned = new Set(), dirty = new Set(), io = null, frameCb = 0, raf = 0;

  function getVideo() {
    if (video) return video;
    video = document.createElement("video");
    video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true; video.preload = "auto";
    ["muted", "playsinline", "webkit-playsinline", "loop", "disablepictureinpicture", "disableremoteplayback"].forEach(function (a) { video.setAttribute(a, ""); });
    video.setAttribute("aria-hidden", "true"); video.tabIndex = -1;
    video.style.cssText = "position:fixed;left:-4px;top:-4px;width:2px;height:2px;opacity:0;pointer-events:none;z-index:-1";
    // H.264 where it plays (iPhone/Safari, Chrome), else VP9 WebM (builds without proprietary codecs)
    var mp4 = video.canPlayType('video/mp4; codecs="avc1.4D401E"');
    video.src = mp4 ? "img/powers/sphere-orb.mp4?v=1" : "img/powers/sphere-orb.webm?v=1";
    (document.body || document.documentElement).appendChild(video);
    video.addEventListener("error", function () { failed = true; stop(); });
    return video;
  }
  /* (Sphere is a clear orb with no colour options, per dc)
     Glass: each video frame is turned into white light whose opacity is the frame's brightness (dark glass
     becomes see-through), once, into a shared buffer; every orb canvas then draws that buffer. So the orb
     can be larger than the avatar with no dark band around it, on any background. */
  var buf = null, bctx = null, LUT = null;
  function glassFrame() {
    // Process only enough source pixels to fill the biggest visible canvas.
    // Small chat avatars usually fit a 96px working surface; keep full density
    // for a larger profile orb without decoding a second copy of the movie.
    var px = 0;
    visible.forEach(function (c) { px = Math.max(px, c.width); });
    var BUF = px <= 96 ? 96 : px <= 128 ? 128 : px <= 192 ? 192 : 256;
    if (!buf) {
      buf = document.createElement("canvas");
      bctx = buf.getContext("2d", { willReadFrequently: true });
      // brightness -> opacity, the same curve the CSS lift used (grayscale, contrast 2.4, brightness .6, 85%)
      LUT = new Uint8ClampedArray(256);
      for (var i = 0; i < 256; i++) LUT[i] = Math.max(0, Math.min(1, ((i / 255 - 0.5) * 2.4 + 0.5) * 0.6)) * 0.85 * 255;
    }
    if (!bctx) return false;
    if (buf.width !== BUF || buf.height !== BUF) buf.width = buf.height = BUF;
    // the filmed orb fills 286 of its 290 px frame: draw a hair larger so its glass edge meets the circle
    bctx.clearRect(0, 0, BUF, BUF);
    bctx.drawImage(video, -BUF * 0.007, -BUF * 0.007, BUF * 1.014, BUF * 1.014);
    var im = bctx.getImageData(0, 0, BUF, BUF), d = im.data;
    for (var k = 0; k < d.length; k += 4) {
      var a = LUT[(d[k] * 54 + d[k + 1] * 183 + d[k + 2] * 19) >> 8];
      d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * (d[k + 3] / 255);
    }
    bctx.putImageData(im, 0, 0);
    return true;
  }
  function draw() {
    frameCb = 0; raf = 0;
    if (!playing || !visible.size || document.hidden || RM.matches) { stop(); return; }
    if (!video || video.readyState < 2) return schedule();
    if (!glassFrame()) return schedule();
    visible.forEach(function (c) {
      if (!c.isConnected) { dispose(c); return; }
      var s = c.width, x = c._ctx || (c._ctx = c.getContext("2d"));
      if (!x) return;
      x.clearRect(0, 0, s, s);
      x.drawImage(buf, 0, 0, s, s);
      if (!c._live) { c._live = true; c.classList.add("is-live"); }
    });
    if (visible.size) schedule(); else stop();
  }
  function schedule() {
    if (!visible.size || !playing || document.hidden || RM.matches) return;
    if (video.requestVideoFrameCallback) { if (!frameCb) frameCb = video.requestVideoFrameCallback(draw); }
    else if (!raf) raf = requestAnimationFrame(draw);
  }
  function stop() {
    if (frameCb) video?.cancelVideoFrameCallback?.(frameCb);
    if (raf) cancelAnimationFrame(raf);
    frameCb = raf = 0;
    if (playing) { playing = false; playingAttempt++; video?.pause(); }
  }
  function update() {
    if (RM.matches || failed || document.hidden || !visible.size) { stop(); return; }
    if (playing) return;
    var v = getVideo(), attempt = ++playingAttempt;
    playing = true;
    var p = v.play();
    if (p && p.catch) p.catch(function () {
      // Ignore a rejection from a canceled play after the orb is visible again.
      if (attempt === playingAttempt) stop();
    });
    schedule();
  }

  function attach(wrap) {
    var c = wrap.querySelector(":scope > canvas.mp-sph-cv");
    if (RM.matches) { if (c) dispose(c); return; }
    if (!c) {
      c = document.createElement("canvas"); c.className = "mp-sph-cv"; c.setAttribute("aria-hidden", "true");
      wrap.appendChild(c);
    }
    if (owned.has(c)) return;
    owned.add(c);
    if (io) io.observe(c); else if (wrap.getClientRects().length) show(c, wrap.offsetWidth);
  }
  function show(c, width) {
    var px = Math.min(256, Math.max(48, Math.round((width || 36) * Math.min(3, window.devicePixelRatio || 1))));
    if (c.width !== px) {
      c.width = c.height = px;
      c._live = false;
      c.classList.remove("is-live");
    }
    visible.add(c);
  }
  function dispose(c) {
    io?.unobserve(c);
    visible.delete(c);
    owned.delete(c);
    c.remove();
  }
  function scan() {
    scanT = 0;
    owned.forEach(function (c) {
      if (RM.matches || !c.isConnected || !c.parentNode.matches(SEL)) dispose(c);
    });
    dirty.forEach(function (target) {
      if (!target.isConnected || RM.matches) return;
      if (target.matches(SEL)) attach(target);
      else target.querySelectorAll(SEL).forEach(attach);
    });
    dirty.clear();
    update();
  }
  var scanT = 0;
  function soon(target) {
    if (target) dirty.add(target);
    if (!scanT) scanT = requestAnimationFrame(scan);
  }

  if (window.IntersectionObserver) io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting && e.intersectionRatio > 0 && owned.has(e.target) && e.target.isConnected) show(e.target, e.boundingClientRect.width);
      else visible.delete(e.target);
    });
    update();
  });
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.type === "attributes") {
        if (m.target.classList.contains("pw-sphere") !== /(?:^|\s)pw-sphere(?:\s|$)/.test(m.oldValue || "")) soon(m.target);
      } else {
        for (var node of m.addedNodes) {
          if (node.nodeType === 1 && (node.matches(POWER) || node.querySelector(POWER))) soon(node);
          else if (node.nodeType === 1 && m.target.closest?.(POWER) &&
                   (node.matches(".chat-avatar-wrap") || node.querySelector(".chat-avatar-wrap"))) soon(node);
        }
        // The regular chat/avatar stream doesn't need a whole-document rescan.
        // Only a disconnected owned canvas needs cleanup on removal.
        if (m.removedNodes.length && owned.size) owned.forEach(function (c) { if (!c.isConnected) dispose(c); });
      }
    }
    if (!visible.size) stop();
  }).observe(document.documentElement, { subtree:true, childList:true, attributeFilter:["class"], attributeOldValue:true });
  document.addEventListener("visibilitychange", update);
  if (RM.addEventListener) RM.addEventListener("change", function () { if (RM.matches) stop(); soon(document.documentElement); });
  soon(document.documentElement);
})();
