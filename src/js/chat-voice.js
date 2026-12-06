/* Voice typing (per dc): mic left of Send, recording bar morph, Whisper via /api/transcribe. Hidden until the Worker route is live. */
(function () {
  var API = "https://api.misereperdue.com/api/transcribe", ready = false, st = null;
  function toast(t) { try { window.mpHide && mpHide.toast ? mpHide.toast(t) : alert(t); } catch (_) {} }
  function hap(n) { try { window.haptic && window.haptic(n); } catch (_) {} }
  var red = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var prog = false, IOSW = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || (/Safari/.test(navigator.userAgent) && !/Chrome|CriOS|Chromium|Edg|Firefox|FxiOS/.test(navigator.userAgent));
  fetch(API, { method: "GET" }).then(function (r) { if (r.status === 200 || r.status === 405) { window.MP_VOICE_READY = ready = true; mount(); r.json().then(function (j) { prog = !!(j && j.progressive); }).catch(function () {}); } }).catch(function () {});
  var MIC = '<span class="chat-mic-g"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 6.5C7 4.01472 9.01472 2 11.5 2C13.9853 2 16 4.01472 16 6.5V11.5C16 13.9853 13.9853 16 11.5 16C9.01472 16 7 13.9853 7 11.5V6.5Z"/><path d="M11.5 19H11.0828C7.57267 19 4.57706 16.4623 4 13M11.5 19H11.9172C15.4273 19 18.4229 16.4623 19 13M11.5 19V22"/></svg></span>';
  function mount() {
    if (!ready) return;
    var f = document.querySelector("#chat .chat-inputbar"); if (!f) return void setTimeout(mount, 800);
    if (f.querySelector(".chat-mic")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "chat-mic"; b.setAttribute("aria-label", "Voice typing"); b.innerHTML = MIC;
    f.insertBefore(b, f.querySelector(".chat-send"));
    b.addEventListener("click", function (e) { e.preventDefault(); st ? stop() : start(f); });
  }
  new MutationObserver(function () { ready && mount(); }).observe(document.documentElement, { childList: true, subtree: true });
  /* iOS records AAC in mp4, which Whisper turbo chokes on (30-90s fallbacks, empty text): send 16kHz mono PCM WAV instead */
  function toWav(blob) {
    return blob.arrayBuffer().then(function (ab) {
      var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
      return new Promise(function (ok, no) { ac.decodeAudioData(ab, ok, no); }).then(function (buf) {
        try { ac.close(); } catch (e) {}
        var R = 16000, n = Math.ceil(buf.duration * R), OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(1, n, R), src = oc.createBufferSource();
        src.buffer = buf; src.connect(oc.destination); src.start(0);
        return new Promise(function (ok) { var pr = oc.startRendering(); pr && pr.then ? pr.then(ok) : (oc.oncomplete = function (e) { ok(e.renderedBuffer); }); });
      }).then(function (r) {
        var d = r.getChannelData(0), out = new DataView(new ArrayBuffer(44 + d.length * 2)), rms = 0;
        function w(o, t) { for (var i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); }
        w(0, "RIFF"); out.setUint32(4, 36 + d.length * 2, !0); w(8, "WAVEfmt "); out.setUint32(16, 16, !0); out.setUint16(20, 1, !0); out.setUint16(22, 1, !0);
        out.setUint32(24, 16000, !0); out.setUint32(28, 32000, !0); out.setUint16(32, 2, !0); out.setUint16(34, 16, !0); w(36, "data"); out.setUint32(40, d.length * 2, !0);
        for (var i = 0; i < d.length; i++) { var v = Math.max(-1, Math.min(1, d[i])); rms += v * v; out.setInt16(44 + i * 2, v < 0 ? v * 32768 : v * 32767, !0); }
        return { blob: new Blob([out], { type: "audio/wav" }), rms: Math.sqrt(rms / Math.max(1, d.length)), dur: r.duration };
      });
    });
  }
  function pickType() {
    var t = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
    for (var i = 0; i < t.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t[i])) return t[i];
    return "";
  }
  function bar(f) {
    var o = document.createElement("div"); o.className = "chat-vrec";
    o.innerHTML = '<button type="button" class="chat-vrec-x" aria-label="Cancel recording"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg></button><span class="chat-vrec-dot"></span><span class="chat-vrec-t">0:00</span><canvas class="chat-vrec-wv" aria-hidden="true"></canvas><span class="chat-vrec-hint">Can\'t hear you, check mic</span><span class="chat-vrec-busy">Transcribing…</span><button type="button" class="chat-vrec-ok" aria-label="Stop and transcribe"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14L8.5 17.5L19 6.5"/></svg></button>';
    var row = f.parentNode, mic = f.querySelector(".chat-mic");
    row.appendChild(o);
    if (mic) { var rr = row.getBoundingClientRect(), mr = mic.getBoundingClientRect(); o.style.transformOrigin = Math.round(mr.left + mr.width / 2 - rr.left) + "px 100%"; }
    o.offsetWidth; o.classList.add("in"); f.classList.add("is-rec");
    var m = document.querySelector("#chat .chat-msgs"), at = row.querySelector(".chat-attach:not([hidden])");
    at && (o.style.bottom = "calc(100% + " + Math.round(at.getBoundingClientRect().height + 16) + "px)");
    if (m) { var near = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80; m.style.setProperty("--vr-h", "64px"); near && setTimeout(function () { window.scrollTo(0, document.documentElement.scrollHeight); }, 30); }
    o.querySelector(".chat-vrec-x").onclick = function (e) { e.preventDefault(); cancel(); };
    o.querySelector(".chat-vrec-ok").onclick = function (e) { e.preventDefault(); stop(); };
    return o;
  }
  function start(f) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return toast("Voice typing isn't supported on this browser");
    if (!localStorage.getItem("chat_token")) return toast("Log in to use voice typing");
    var inp0 = f.querySelector("input"), ca = inp0.selectionStart != null ? inp0.selectionStart : inp0.value.length, cb = inp0.selectionEnd != null ? inp0.selectionEnd : ca;
    var AC0 = window.AudioContext || window.webkitAudioContext, ac0 = null;
    try { ac0 = new AC0(); ac0.resume && ac0.resume(); } catch (e) {} /* iOS: create + resume inside the tap, or the analyser reads flat */
    st = { f: f, ac: ac0, sid: Math.random().toString(36).slice(2) + Date.now().toString(36), chunks: [], t0: 0, pending: true, inp: inp0, orig: inp0.value, pre: inp0.value.slice(0, ca), post: inp0.value.slice(cb), live: "" };
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (s) {
      if (!st || !st.pending) return void s.getTracks().forEach(function (t) { t.stop(); });
      st.pending = false; st.s = s; var ty = pickType();
      try { st.rec = ty ? new MediaRecorder(s, { mimeType: ty }) : new MediaRecorder(s); } catch (e) { st.rec = new MediaRecorder(s); }
      st.type = st.rec.mimeType || ty || "audio/webm";
      st.rec.ondataavailable = function (e) { e.data && e.data.size && st && st.chunks.push(e.data); };
      st.rec.start(250); st.t0 = performance.now(); st.o = bar(f); hap(12);
      try { st.ac = st.ac || new (window.AudioContext || window.webkitAudioContext)(); st.ac.state === "suspended" && st.ac.resume(); st.an = st.ac.createAnalyser(); st.an.fftSize = 256; st.an.smoothingTimeConstant = 0.75; st.ac.createMediaStreamSource(s).connect(st.an); } catch (e) {}
      st.lv = []; loop();
      /* iOS WebKit: SpeechRecognition fights getUserMedia for the mic (flat audio, no words) - skip it there; live text comes from progressive Whisper when the Worker supports it */
      IOSW ? prog && progressive(st) : listen(st);
    }).catch(function () { st = null; toast("Microphone access was denied. Allow it in Settings to use voice typing."); });
  }
  /* V3 dot-column waveform (per dc): timeline of smoothed levels as columns of small dots, soft fade, tapered ends */
  function wave(x, w, h, d, L, T, lite) {
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    var G = 6, rows = 6, n = Math.floor(w / G), oy = (h - (rows - 1) * 5.2) / 2, ox = (w - (n - 1) * G) / 2;
    st.hist = st.hist || []; st.acc = (st.acc || 0) + (st.dtw || 0);
    while (st.acc >= 0.07) { st.acc -= 0.07; st.hist.push(L); st.hist.length > n && st.hist.shift(); } /* new column every 70ms */
    var col = lite ? "20,22,28" : "255,255,255", base = lite ? 0.16 : 0.14, hi = lite ? 0.85 : 0.95;
    for (var i = 0; i < n; i++) {
      var u = i / Math.max(1, n - 1) * 2 - 1, env = Math.exp(-u * u * 1.2), v = st.hist[st.hist.length - n + i] || 0;
      var br = red ? 0 : 0.5 + 0.5 * Math.sin(T * 2.2 - i * 0.18), lit = v * env * (rows / 2) + 0.35 + br * 0.25;
      for (var r = 0; r < rows; r++) {
        var k = Math.abs(r - (rows - 1) / 2) + 0.5, f = Math.max(0, Math.min(1, lit - k + 1));
        if (k < 1) f = Math.max(f, 0.3 + (red ? 0 : br * 0.25)); /* quiet: dim breathing centre rows */
        x.fillStyle = "rgba(" + col + "," + (base + (hi - base) * f * (0.55 + 0.45 * env)).toFixed(3) + ")";
        x.beginPath(); x.arc(ox + i * G, oy + r * 5.2, 1.3, 0, 6.2832); x.fill();
      }
    }
  }
  /* live text while speaking: browser SpeechRecognition for interim words; Whisper replaces it on stop */
  function put(s, t, cls) {
    var i = s.inp, pre = s.pre, post = s.post; t = String(t || "").replace(/\s+/g, " ").trim();
    var mid = t ? (pre && !/\s$/.test(pre) ? " " : "") + t + (post && !/^\s/.test(post) ? " " : "") : "";
    i.value = (pre + mid + post).slice(0, i.maxLength > 0 ? i.maxLength : 500);
    i.classList.toggle("is-live", cls === "live" && !!t);
    try { i.setSelectionRange(pre.length + mid.length, pre.length + mid.length); i.scrollLeft = i.scrollWidth; } catch (e) {}
    return mid;
  }
  function progressive(s) {
    var busy = 0;
    s.pt = setInterval(function () {
      if (st !== s || s.stopping || busy || !s.chunks.length) return;
      busy = 1;
      toWav(new Blob(s.chunks, { type: s.type.split(";")[0] })).then(function (a) {
        if (a.rms < 0.002 || a.blob.size > 2 * 1024 * 1024) return;
        return fetch(API, { method: "POST", headers: { "Content-Type": "audio/wav", "X-Voice-Session": s.sid, Authorization: "Bearer " + localStorage.getItem("chat_token") }, body: a.blob })
          .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.text && st === s && !s.stopping) { s.live = String(j.text).trim(); put(s, s.live, "live"); } });
      }).catch(function () {}).then(function () { busy = 0; });
    }, 3000);
  }
  function listen(s) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    try {
      var r = new SR(); r.continuous = true; r.interimResults = true; r.lang = navigator.language || "en-US";
      var fin = "";
      r.onresult = function (e) {
        if (st !== s) return; var tmp = "";
        for (var i = e.resultIndex; i < e.results.length; i++) e.results[i].isFinal ? (fin += e.results[i][0].transcript + " ") : (tmp += e.results[i][0].transcript);
        s.live = (fin + tmp).trim(); put(s, s.live, "live");
      };
      r.onerror = function () {}; r.onend = function () { st === s && !s.stopping && s.sr === r && setTimeout(function () { if (st === s && !s.stopping) try { r.start(); } catch (e) {} }, 120); };
      s.sr = r; r.start();
    } catch (e) { s.sr = null; }
  }
  function loop() {
    if (!st || !st.o) return;
    var el = (performance.now() - st.t0) / 1000;
    st.o.querySelector(".chat-vrec-t").textContent = Math.floor(el / 60) + ":" + ("0" + Math.floor(el % 60)).slice(-2);
    if (el >= 60) { toast("Stopped at 60 seconds"); return void stop(); }
    if (el > 1.5 && !st.heard && (st.pk || 0) < 0.012) { st.o.classList.add("is-deaf"); } else if ((st.pk || 0) >= 0.012 && !st.heard) { st.heard = 1; st.o.classList.remove("is-deaf"); }
    var cv = st.o.querySelector(".chat-vrec-wv"), w = cv.clientWidth, h = cv.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    var lvl = 0, now = performance.now(), dt = Math.min(0.1, (now - (st.tl || now)) / 1000); st.tl = now;
    if (st.an) { var a = new Uint8Array(st.an.fftSize); st.an.getByteTimeDomainData(a); for (var i = 0; i < a.length; i++) { var v = (a[i] - 128) / 128; lvl += v * v; } lvl = Math.min(1, Math.sqrt(lvl / a.length) * 4.5); }
    /* smoothed level: fast attack (~60ms), slow release (~250ms) */
    st.dtw = dt; st.pk = Math.max(st.pk || 0, lvl); st.sm = st.sm || 0; st.sm += (lvl - st.sm) * (1 - Math.exp(-dt / (lvl > st.sm ? 0.06 : 0.25)));
    wave(cv.getContext("2d"), w, h, d, st.sm, now / 1000, document.documentElement.getAttribute("data-theme") === "light");
    st.raf = requestAnimationFrame(loop);
  }
  function release() {
    if (!st) return;
    st.raf && cancelAnimationFrame(st.raf); st.stopping = true; st.pt && clearInterval(st.pt);
    try { st.sr && st.sr.abort(); } catch (e) {}
    st.s && st.s.getTracks().forEach(function (t) { t.stop(); });
    try { st.ac && st.ac.close(); } catch (e) {}
  }
  function close(s) {
    var f = s.f, o = s.o; f.classList.remove("is-rec"); s.inp && s.inp.classList.remove("is-live", "is-busy");
    var m = document.querySelector("#chat .chat-msgs"); m && m.style.setProperty("--vr-h", "0px");
    o && (o.classList.add("out"), setTimeout(function () { o.remove(); }, 260));
  }
  function cancel() { if (!st) return; var s = st; release(); try { s.rec && s.rec.state !== "inactive" && s.rec.stop(); } catch (e) {} st = null; s.inp && (s.inp.value = s.orig); s.o && close(s); hap(8); }
  function stop() {
    if (!st || !st.rec) return cancel();
    var s = st; release(); hap(12); s.o && s.o.classList.add("is-busy"); s.inp.classList.add("is-busy");
    function keep(msg) { st = null; close(s); if (s.live) { put(s, s.live); s.inp.focus(); s.inp.dispatchEvent(new Event("input", { bubbles: true })); } else msg && toast(msg); }
    s.rec.onstop = function () {
      var raw = new Blob(s.chunks, { type: s.type.split(";")[0] });
      if (raw.size < 800) return keep("Didn't catch that, try again");
      /* silent capture (e.g. iOS speech recognition holding the mic) but live text exists: keep it, skip Whisper */
      if (s.live && (s.pk || 0) < 0.02) return keep("");
      toWav(raw).catch(function () { return { blob: raw, rms: 1 }; }).then(function (a) {
        if (a.rms < 0.002 && s.live) return keep("");
        if (a.rms < 0.002) return keep(s.heard ? "Didn't catch that, try again" : "Couldn't hear you. Check the mic isn't in use by another app.");
        var body = a.blob.size <= 2 * 1024 * 1024 ? a.blob : raw.size <= 2 * 1024 * 1024 ? raw : null;
        if (!body) return keep("Recording too long");
        function send(n) {
          return fetch(API, { method: "POST", headers: (function () { var h = { "Content-Type": body.type || "audio/wav", Authorization: "Bearer " + localStorage.getItem("chat_token") }; prog && (h["X-Voice-Session"] = s.sid); return h; })(), body: body })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status >= 500 && n < 1) return send(n + 1); if (!r.ok) throw new Error(j.error || "Couldn't transcribe, try again"); return j; }); }, function (e) { if (n < 1) return send(n + 1); throw e; });
        }
        send(0).then(function (j) {
          var t = String(j.text || "").trim();
          if (!t) return keep("Didn't catch that, try again");
          st = null; close(s); put(s, t); var i = s.inp;
          i.classList.remove("is-swap"); i.offsetWidth; i.classList.add("is-swap");
          i.dispatchEvent(new Event("input", { bubbles: true })); i.focus();
        }).catch(function (e) { keep(e.message || "Couldn't transcribe, try again"); });
      });
    };
    try { s.rec.state === "recording" && s.rec.requestData && s.rec.requestData(); } catch (e) {}
    try { s.rec.stop(); } catch (e) { keep("Couldn't transcribe, try again"); }
  }
  document.addEventListener("visibilitychange", function () { document.hidden && st && cancel(); });
  window.addEventListener("pagehide", function () { st && cancel(); });
})();
