/* Misère Perdue · Streets — client. Server-authoritative; this file renders, predicts your own movement and sends input. */
(function () {
  "use strict";
  var API = "https://api.misereperdue.com", WS = "wss://api.misereperdue.com/api/streets/ws";
  var $ = function (id) { return document.getElementById(id); };
  var cv = $("st-c"), cx = cv.getContext("2d"), DPR = Math.min(2, window.devicePixelRatio || 1);
  var VW = 0, VH = 0, SC = 1;
  var MAP = null, ITEMS = { w: {}, u: {}, d: {} }, me = 0, you = null, players = {}, loot = {}, fx = [], snaps = [];
  var sock = null, joined = false, token = null, user = null, wantGuest = false, retry = 0;
  var inp = { mx: 0, my: 0, a: 0, f: false }, keys = {}, mouse = null, tapFire = 0;
  var pred = null, lastSnapT = 0, cam = { x: 1000, y: 700 }, rain = [], tiles = {}, tileOrder = [], TILE = 256;
  var RAR = ["#ffffff", "#e8eefc", "#6ebeff", "#b478ff", "#f5d27a"];
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  function device() { var d = lsGet("chat_device"); if (!d) { d = "d-" + Math.random().toString(36).slice(2) + Date.now().toString(36); lsSet("chat_device", d); } return d; }
  function resize() { VW = innerWidth; VH = innerHeight; cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); SC = Math.max(0.6, Math.min(1.25, Math.min(VW, VH) / 470)); if (SC * DPR !== resize.k) { tiles = {}; tileOrder = []; resize.k = SC * DPR; } }
  addEventListener("resize", resize); resize();
  for (var i = 0; i < 90; i++) rain.push([Math.random(), Math.random(), 0.6 + Math.random() * 0.6]);

  /* ---------- auth / entry ---------- */
  function showEntry() {
    $("st-entry").hidden = false;
    if (user) { $("st-in").hidden = false; $("st-form").hidden = true; $("st-me-name").textContent = "@" + String(user.username).toLowerCase(); $("st-me-vip").hidden = !user.member; }
    else { $("st-in").hidden = true; $("st-form").hidden = false; }
  }
  function checkMe() {
    token = lsGet("chat_token");
    if (!token) { user = null; showEntry(); return; }
    fetch(API + "/api/me", { headers: { Authorization: "Bearer " + token } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      user = j && (j.user || (j.username ? j : null)); if (!user) { token = null; } showEntry();
    }).catch(function () { user = null; showEntry(); });
  }
  $("st-form").addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, b = $("st-login"); $("st-err").textContent = ""; b.disabled = true;
    fetch(API + "/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: f.username.value.trim(), password: f.password.value, deviceId: device() }) })
      .then(function (r) { return r.json(); }).then(function (j) { b.disabled = false; if (j && j.ok) { lsSet("chat_token", j.token); token = j.token; user = j.user; f.password.value = ""; showEntry(); } else $("st-err").textContent = (j && j.error) || "Couldn't sign in."; })
      .catch(function () { b.disabled = false; $("st-err").textContent = "Couldn't reach Misère Perdue. Try again."; });
  });
  $("st-out").addEventListener("click", function () { user = null; token = null; showEntry(); });
  $("st-guest").addEventListener("click", function () { wantGuest = true; drop(); });
  $("st-drop").addEventListener("click", function () { wantGuest = false; drop(); });
  function drop() { $("st-entry").hidden = true; $("st-hud").hidden = false; acct(); connect(); }
  function acct() { var a = $("st-acct"); a.textContent = ""; if (user && !wantGuest) { a.textContent = "@" + String(user.username).toLowerCase(); if (user.member) { var b = document.createElement("b"); b.textContent = "VIP"; a.appendChild(b); } } else { a.textContent = "Sign in"; a.style.cursor = "pointer"; a.onclick = null; } }
  $("st-acct").addEventListener("click", function () { if (!user || wantGuest) { if (sock) { joined = false; try { sock.close(); } catch (e) {} sock = null; } $("st-hud").hidden = true; showEntry(); } });

  /* ---------- network ---------- */
  function connect() {
    if (sock) return; joined = false;
    var ws = new WebSocket(WS); sock = ws;
    ws.onopen = function () { retry = 0; ws.send(JSON.stringify({ t: "join", token: user && !wantGuest ? token : undefined })); };
    ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } onMsg(m); };
    ws.onclose = function () { if (sock !== ws) return; sock = null; joined = false; if (!$("st-hud").hidden) setTimeout(connect, Math.min(5000, 600 * ++retry)); };
  }
  function onMsg(m) {
    if (m.t === "w") { SG = null; MAP = m.map; ITEMS = m.items; me = m.id; you = m.you; EMO = m.emotes || EMO; DASHCD = m.dashCd || DASHCD; radarC = null; lastZone = ""; players = {}; loot = {}; tiles = {}; tileOrder = [];
      m.players.forEach(function (p) { players[p.id] = p; }); m.loot.forEach(function (l) { loot[l[0]] = l; }); joined = true; pred = null; snaps = []; hud(); return; }
    if (m.t === "s") { m.T = performance.now(); snaps.push(m); if (snaps.length > 30) snaps.shift();
      (m.la || []).forEach(function (l) { loot[l[0]] = l; }); (m.lr || []).forEach(function (id) { delete loot[id]; });
      (m.e || []).forEach(ev); m.p.forEach(function (r) { var p = players[r[0]]; if (p) { p.hp = r[4]; p.st = r[5]; p.ammo = r[6]; p.sx = r[1]; p.sy = r[2]; } });
      var mine = m.p.find(function (r) { return r[0] === me; });
      if (mine) { if (!pred || mine[5] & 1 || Math.hypot(pred.x - mine[1], pred.y - mine[2]) > 90) pred = { x: mine[1], y: mine[2] }; else { pred.x += (mine[1] - pred.x) * 0.12; pred.y += (mine[2] - pred.y) * 0.12; } }
      return; }
    if (m.t === "lb") { lbData = m; $("st-online").textContent = m.n + " online" + (m.b ? " · " + m.b + " bots" : ""); if (!$("st-lb").hidden) drawLb(); return; }
    if (m.t === "err" && m.m === "joined elsewhere") { feed("You joined from another tab"); }
  }
  var lbData = null, EMO = ["yo", "6ix", "pull up", "gg", "\u{1F480}", "\u{1F525}"], DASHCD = 3500, dashReady = 0, dashT = 0, dashV = [0, 0], lastZone = "", flare = null, shakeT = 0;
  function banner(t, gold) { var b = $("st-banner"); var d = document.createElement("div"); d.className = "st-bn st-glass" + (gold ? " gold" : ""); d.textContent = t; b.appendChild(d); while (b.children.length > 2) b.firstChild.remove(); setTimeout(function () { d.classList.add("out"); }, 2000); setTimeout(function () { d.remove(); }, 2500); }
  function toast(t) { var z = $("st-district"); z.textContent = t; z.classList.remove("on"); void z.offsetWidth; z.classList.add("on"); }
  function shake() { shakeT = performance.now(); document.body.classList.remove("st-shake"); void document.body.offsetWidth; document.body.classList.add("st-shake"); }
  function nm(id) { var p = players[id]; return p ? p.n : "?"; }
  function ev(e) {
    var k = e[0], now = performance.now();
    if (k === "m") { var o = players[e[1].id] || {}; for (var key in e[1]) o[key] = e[1][key]; players[e[1].id] = o; if (e[1].id === me) hud(); }
    else if (k === "x") delete players[e[1]];
    else if (k === "sh") fx.push({ k: "sh", id: e[1], w: e[2], x: e[3], y: e[4], hit: e[5], t: now });
    else if (k === "sl") fx.push({ k: "sl", id: e[1], w: e[2], t: now });
    else if (k === "h") { var p = players[e[1]]; if (p) fx.push({ k: "dmg", x: p.sx, y: p.sy - 26, n: e[2], t: now, mine: e[3] === me || e[1] === me }); if (e[1] === me) shake(); dmgNum(e[1], e[2], e[1] === me); }
    else if (k === "em") { var pe = players[e[1]]; if (pe) { pe.em = EMO[e[2]] || ""; pe.emT = now; } }
    else if (k === "ks") { if (e[1] === me) banner(e[2], true); else feed("@" + nm(e[1]) + " · " + e[2].toLowerCase()); }
    else if (k === "cr") { if (e[1] === me) banner("CROWN TAKEN · +2", true); feed("@" + nm(e[1]) + " took the 6ix crown from @" + nm(e[2])); }
    else if (k === "cw") { if (e[1] === me) banner("MOST WANTED", true); else if (e[1]) feed("@" + nm(e[1]) + " is most wanted \u{1F451}"); }
    else if (k === "df") { flare = { x: e[1], y: e[2], at: now + e[3] * 1000 }; banner("SUPPLY DROP INBOUND"); }
    else if (k === "da") { var pd = players[e[1]]; if (pd) pd.daT = now; }
    else if (k === "k") { feedKill(e[1], e[2], e[3]); var v = players[e[2]]; if (v) fx.push({ k: "boom", x: v.sx, y: v.sy, t: now }); }
    else if (k === "d") { fx.push({ k: "drop", x: e[1], y: e[2], t: now }); feed("Supply drop landed"); flare = null; }
  }
  function dmgNum(id, n, mine) { var d = document.createElement("div"); d.className = "st-dn" + (mine ? " me" : ""); d.textContent = "-" + n; var p = players[id], c = R3 && R3.project && p && p.sx != null ? R3.project(p.sx, 44, p.sy) : null; d.style.left = (c ? c[0] : VW / 2) + (Math.random() * 20 - 10) + "px"; d.style.top = (c ? c[1] : VH / 2 - 60) + "px"; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 750); }
  function feed(t) { var d = document.createElement("div"); d.textContent = t; var f = $("st-feed"); f.prepend(d); while (f.children.length > 4) f.lastChild.remove(); setTimeout(function () { d.remove(); }, 4100); }
  function feedKill(a, b, w) { var d = document.createElement("div"); var s1 = document.createElement("span"); s1.textContent = nm(a); var i = document.createElement("i"); i.textContent = (ITEMS.w[w] && ITEMS.w[w].n || w).toLowerCase(); var s2 = document.createElement("span"); s2.textContent = nm(b); d.append(s1, i, s2); var f = $("st-feed"); f.prepend(d); while (f.children.length > 4) f.lastChild.remove(); setTimeout(function () { d.remove(); }, 4100); }
  setInterval(function () {
    if (!sock || !joined || sock.readyState !== 1) return;
    var f = inp.f || tapFire > performance.now();
    sock.send(JSON.stringify({ t: "in", mx: +inp.mx.toFixed(3), my: +inp.my.toFixed(3), a: +inp.a.toFixed(3), f: f }));
  }, 50);
  function send(o) { if (sock && sock.readyState === 1) sock.send(JSON.stringify(o)); }

  /* ---------- input ---------- */
  var sticks = {};
  function nearestEnemy(range) { var s = self(); if (!s) return null; var best = null, bd = range; for (var id in players) { if (+id === me) continue; var p = players[id]; if (p.st & 1 || p.sx == null) continue; var d = Math.hypot(p.sx - s.x, p.sy - s.y); if (d < bd) { bd = d; best = p; } } return best; }
  function reach() { var s = players[me]; if (!s) return 60; if (s.act === "g" && s.g && ITEMS.w[s.g]) return ITEMS.w[s.g].rng * 0.9; return 90; }
  cv.addEventListener("touchstart", function (e) { e.preventDefault(); for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i], side = t.clientX < VW / 2 ? "L" : "R"; if (sticks[side]) continue; sticks[side] = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, t: performance.now(), moved: false }; } }, { passive: false });
  cv.addEventListener("touchmove", function (e) { e.preventDefault(); for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; for (var s in sticks) { var k = sticks[s]; if (k.id !== t.identifier) continue; k.x = t.clientX; k.y = t.clientY; var dx = k.x - k.x0, dy = k.y - k.y0, l = Math.hypot(dx, dy);
    if (s === "L") { if (l > 56) { k.x0 = k.x - dx / l * 56; k.y0 = k.y - dy / l * 56; dx = k.x - k.x0; dy = k.y - k.y0; l = 56; } inp.mx = l > 6 ? dx / 56 : 0; inp.my = l > 6 ? dy / 56 : 0; }
    else if (l > 14) { k.moved = true; inp.a = Math.atan2(dy, dx); inp.f = true; } } } }, { passive: false });
  function tend(e) { for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; for (var s in sticks) { var k = sticks[s]; if (k.id !== t.identifier) continue; if (s === "L") { inp.mx = inp.my = 0; } else { inp.f = false; if (!k.moved && performance.now() - k.t < 350) tapAttack(); } delete sticks[s]; } } }
  cv.addEventListener("touchend", tend); cv.addEventListener("touchcancel", tend);
  function tapAttack() { var t = nearestEnemy(reach()), s = self(); if (t && s) inp.a = Math.atan2(t.sy - s.y, t.sx - s.x); tapFire = performance.now() + 120; }
  addEventListener("keydown", function (e) { if (e.target.tagName === "INPUT") return; keys[e.key.toLowerCase()] = 1; if (e.key === "Shift" || e.key === "f" || e.key === "F") doDash(); if (e.key === "m" || e.key === "M") { var mm = $("st-map"); if (mm.hidden) openMap(); else mm.hidden = true; } if (e.key === "e" || e.key === "E" || e.key === " ") { send({ t: "pick" }); e.preventDefault(); } if (e.key === "1" || e.key === "2" || e.key === "q" || e.key === "Q") send({ t: "sw" }); keyMove(); });
  addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = 0; keyMove(); });
  function keyMove() { var x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0), l = Math.hypot(x, y) || 1; if (!sticks.L) { inp.mx = x / l; inp.my = y / l; } }
  cv.addEventListener("mousemove", function (e) { mouse = [e.clientX, e.clientY]; });
  cv.addEventListener("mousedown", function (e) { if (e.button === 0) { mouse = [e.clientX, e.clientY]; inp.f = true; } });
  addEventListener("mouseup", function () { if (!sticks.R) inp.f = false; });
  $("st-wep").addEventListener("click", function () { send({ t: "sw" }); });
  function doDash() { var n = performance.now(), s = players[me]; if (n < dashReady || !s || s.st & 1) return; var dx = inp.mx, dy = inp.my, l = Math.hypot(dx, dy); if (l < 0.2) { dx = Math.cos(inp.a); dy = Math.sin(inp.a); } else { dx /= l; dy /= l; } dashV = [dx, dy]; dashT = n + 220; dashReady = n + DASHCD; send({ t: "dash" }); var b = $("st-dash"); b.classList.remove("cd"); void b.offsetWidth; b.style.setProperty("--cd", DASHCD + "ms"); b.classList.add("cd"); }
  $("st-dash").addEventListener("click", doDash);
  $("st-emo-btn").addEventListener("click", function () { var m = $("st-emo"); m.hidden = !m.hidden; });
  EMO.forEach(function (t, i) { var b = document.createElement("button"); b.type = "button"; b.textContent = t; b.addEventListener("click", function () { send({ t: "em", i: i }); $("st-emo").hidden = true; var p = players[me]; if (p) { p.em = t; p.emT = performance.now(); } }); $("st-emo").appendChild(b); });
  $("st-radar").addEventListener("click", openMap); $("st-map-x").addEventListener("click", function () { $("st-map").hidden = true; });
  function openMap() { if (!MAP) return; var m = $("st-map"); m.hidden = false; var c = $("st-map-c"), W = Math.min(VW - 24, 520), H = W * MAP.h / MAP.w; c.style.width = W + "px"; c.style.height = H + "px"; c.width = W * DPR; c.height = H * DPR; var g = c.getContext("2d"), k = W / MAP.w * DPR; g.drawImage(radarBase(), 0, 0, c.width, c.height); g.save(); g.scale(k, k);
    g.textAlign = "center"; g.font = "700 " + Math.round(11 * DPR / k) + "px -apple-system,system-ui,sans-serif"; g.fillStyle = "rgba(232,240,255,.82)"; var LOFF = { "NATHAN PHILLIPS SQ": [-60, -70, "CITY HALL"], "EATON CENTRE": [0, 90], "CN TOWER": [40, 110], "ROGERS CENTRE": [-60, -60], "OSSINGTON": [0, -210], "SPADINA CIRCLE": [0, -150, "SPADINA CRES"], "QUEEN'S PARK": [0, 40], "THE ANNEX": [-300, 0], "TRINITY BELLWOODS": [0, 40], "YONGE & DUNDAS": [90, -40] };
    g.font = "700 " + Math.round(9.5 * DPR / k) + "px -apple-system,system-ui,sans-serif"; var pad = 10 * DPR / k; MAP.zones.forEach(function (z) { var o = LOFF[z[0]] || [0, 0], tx = o[2] || z[0], tw = g.measureText(tx).width, lx = clamp((z[1] + z[3]) / 2 + o[0], tw / 2 + pad, MAP.w - tw / 2 - pad), ly = clamp(Math.min((z[2] + z[4]) / 2, z[0] === "HARBOURFRONT" ? 3020 : 1e9) + o[1], 14 * DPR / k + pad, MAP.h - pad); g.fillStyle = "rgba(5,8,20,.55)"; g.fillText(tx, lx + 2 * DPR / k, ly + 2 * DPR / k); g.fillStyle = "rgba(232,240,255,.9)"; g.fillText(tx, lx, ly); });
    g.fillStyle = "#f5d27a"; g.font = "600 " + Math.round(9 * DPR / k) + "px -apple-system,system-ui,sans-serif"; (MAP.b || []).forEach(function (b) { if (b[6]) { g.beginPath(); g.arc(b[0] + b[2] / 2, b[1] + b[3] / 2, 3.2 * DPR / k, 0, 7); g.fill(); } });
    for (var id in players) { var q = players[id]; if (q.sx == null || q.st & 1) continue; g.fillStyle = +id === me ? "#a9d7f5" : q.st & 32 ? "#f5bf45" : q.k === "b" ? "#8e9ab5" : "#ff6b86"; g.beginPath(); g.arc(q.sx, q.sy, (+id === me ? 5 : 3.5) * DPR / k, 0, 7); g.fill(); if (q.st & 32) { g.font = Math.round(14 * DPR / k) + "px sans-serif"; g.fillText("\u{1F451}", q.sx, q.sy - 8 * DPR / k); } }
    if (flare) { g.strokeStyle = "#a9d7f5"; g.lineWidth = 2 * DPR / k; g.beginPath(); g.arc(flare.x, flare.y, 10 * DPR / k, 0, 7); g.stroke(); }
    g.restore(); }
  $("st-pick").addEventListener("click", function () { send({ t: "pick" }); });
  $("st-lb-btn").addEventListener("click", function () { var l = $("st-lb"); l.hidden = !l.hidden; if (!l.hidden) drawLb(); });
  $("st-lb-x").addEventListener("click", function () { $("st-lb").hidden = true; });
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function drawLb() { var l = $("st-lb-list"); l.textContent = "";
    (lbData && lbData.top || []).forEach(function (r, i) { var d = el("div", "st-lr" + (r[5] === me ? " me" : "") + (r[8] ? " crown" : "")); d.appendChild(el("b", "st-lr-k", r[8] ? "\u{1F451}" : String(i + 1)));
      var n = el("span", "st-lr-n", (r[3] === "b" ? "" : "@") + String(r[0]).toLowerCase()); if (r[3] === "b") n.appendChild(el("i", "st-bot", "bot")); if (r[7]) n.appendChild(el("i", "st-vf", "\u2713")); if (r[4]) n.appendChild(el("i", "st-vipb", "VIP")); d.appendChild(n);
      d.appendChild(el("span", "st-lr-s", r[1] + "")); d.appendChild(el("span", "st-lr-s dr", "\u25C6 " + r[2])); l.appendChild(d); });
    var me0 = players[me], lf = (me0 && me0.lf) || (you && you.life); var c = $("st-career"); c.textContent = "";
    if (you && you.kind === "u" && lf) { [["kills", lf.k || 0], ["best drip", lf.bd || 0], ["best streak", lf.bs || 0], ["deaths", lf.d || 0]].forEach(function (x) { var s = el("div", "st-cs"); s.appendChild(el("b", "", String(x[1]))); s.appendChild(el("span", "", x[0])); c.appendChild(s); }); }
    else c.appendChild(el("p", "st-cs-g", "Sign in with Misère Perdue to save your career stats.")); }

  /* ---------- movement prediction ---------- */
  // Collision rects rebuilt from the map (buildings, solid landmarks, park trees, lake under the shoreline, piers walkable).
  function solidsOf(M) { if (M.solids) return M.solids; var S = M.b.map(function (b) { return [b[0], b[1], b[2], b[3]]; }); (M.lm || []).forEach(function (l) { if (l[5]) S.push([l[1], l[2], l[3], l[4]]); }); (M.trees || []).forEach(function (t) { S.push([t[0] - 4, t[1] - 4, 8, 8]); });
    if (M.lk) { M.lk.forEach(function (r) { S.push(r); }); M.solids = S; return S; }
    var sh = M.shore || [], at = function (x) { for (var i = 1; i < sh.length; i++) if (x <= sh[i][0]) { var a = sh[i - 1], b = sh[i], k = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * k; } return M.lake; };
    for (var x = 0; x < M.w; x += 30) { var pier = (M.piers || []).find(function (p) { return x + 15 > p[0] && x + 15 < p[1]; }); var y = Math.round(pier ? pier[2] : Math.min(at(x), at(x + 30))); S.push([x, y, 30, M.h - y]); }
    M.solids = S; return S; }
  function hits(x, y, r) { if (x < r || y < r || x > MAP.w - r || y > MAP.h - r) return true; var S = solidsOf(MAP); for (var i = 0; i < S.length; i++) { var s = S[i], qx = Math.max(s[0], Math.min(x, s[0] + s[2])), qy = Math.max(s[1], Math.min(y, s[1] + s[3])); if ((x - qx) * (x - qx) + (y - qy) * (y - qy) < r * r) return true; } return (MAP.C || []).some(function (q) { return Math.hypot(x - q[0], y - q[1]) < r + q[2]; }); }
  // Same push-out as the server: the circle slides along walls and rounds corners instead of snagging.
  var SG = null;
  function slide(p, r) { var S = solidsOf(MAP); if (!SG) { SG = {}; S.forEach(function (s, i) { for (var gx = Math.floor(s[0] / 160); gx <= Math.floor((s[0] + s[2]) / 160); gx++) for (var gy = Math.floor(s[1] / 160); gy <= Math.floor((s[1] + s[3]) / 160); gy++) (SG[gx * 1000 + gy] = SG[gx * 1000 + gy] || []).push(i); }); }
    for (var pass = 0; pass < 3; pass++) { var mv = false; p.x = Math.max(r, Math.min(MAP.w - r, p.x)); p.y = Math.max(r, Math.min(MAP.h - r, p.y));
      for (var gx = Math.floor((p.x - r) / 160); gx <= Math.floor((p.x + r) / 160); gx++) for (var gy = Math.floor((p.y - r) / 160); gy <= Math.floor((p.y + r) / 160); gy++) { var a = SG[gx * 1000 + gy]; if (!a) continue;
        for (var j = 0; j < a.length; j++) { var s = S[a[j]], qx = Math.max(s[0], Math.min(p.x, s[0] + s[2])), qy = Math.max(s[1], Math.min(p.y, s[1] + s[3])), dx = p.x - qx, dy = p.y - qy, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue;
          if (d2 > 1e-6) { var d = Math.sqrt(d2), k = (r - d) / d + 1e-4; p.x += dx * k; p.y += dy * k; } else { var L = p.x - s[0], R = s[0] + s[2] - p.x, T = p.y - s[1], B = s[1] + s[3] - p.y, m = Math.min(L, R, T, B); if (m === L) p.x = s[0] - r; else if (m === R) p.x = s[0] + s[2] + r; else if (m === T) p.y = s[1] - r; else p.y = s[1] + s[3] + r; } mv = true; } }
      (MAP.C || []).forEach(function (q) { var dx = p.x - q[0], dy = p.y - q[1], d = Math.hypot(dx, dy), m = r + q[2]; if (d >= m) return; if (d < 1e-6) p.y = q[1] - m; else { var k = (m - d) / d + 1e-4; p.x += dx * k; p.y += dy * k; } mv = true; });
      if (!mv) break; } }
  function speed() { var p = players[me], s = 0; if (p && p.d) for (var k in p.d) { var it = p.d[k] && ITEMS.d[p.d[k]]; if (it && it.spd) s += it.spd; } s = Math.max(-0.05, Math.min(0.15, s)); return 215 * (1 + s) * (p && p.st & 8 ? 1.25 : 1); }
  function self() { var p = players[me]; if (!p || !pred) return null; return { x: pred.x, y: pred.y, p: p }; }

  /* ---------- drawing: map tiles ---------- */
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // Radar base: real district layout (roads, parks, lake shoreline, landmarks) drawn once at 1/10 scale.
  var RB = 0.1, radarC = null; function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function radarBase() {
    if (radarC) return radarC; radarC = document.createElement("canvas"); radarC.width = Math.ceil(MAP.w * RB); radarC.height = Math.ceil(MAP.h * RB); var g = radarC.getContext("2d"); g.scale(RB, RB);
    g.fillStyle = "#0b1533"; g.fillRect(0, 0, MAP.w, MAP.h);
    var gg = g.createLinearGradient(0, 0, 0, MAP.h); gg.addColorStop(0, "#0d1838"); gg.addColorStop(1, "#0a1430"); g.fillStyle = gg; g.fillRect(0, 0, MAP.w, MAP.h);
    (MAP.pk || []).forEach(function (p) { g.fillStyle = "#1f4a30"; g.beginPath(); if (p[6] === "oval") g.ellipse((p[1] + p[3]) / 2, (p[2] + p[4]) / 2, (p[3] - p[1]) / 2, (p[4] - p[2]) / 2, 0, 0, 7); else rr(g, p[1], p[2], p[3] - p[1], p[4] - p[2], p[5] ? 50 : 14); g.fill(); });
    if (MAP.rail) { g.strokeStyle = "rgba(120,110,95,.55)"; g.lineWidth = 64; g.lineJoin = "round"; g.beginPath(); MAP.rail.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke(); g.strokeStyle = "rgba(200,205,215,.4)"; g.lineWidth = 3; [-22, -8, 8, 22].forEach(function (o) { g.beginPath(); MAP.rail.forEach(function (q, i) { var y = q[1] + o * (q[0] > 2400 ? 0.6 : 1); if (i) g.lineTo(q[0], y); else g.moveTo(q[0], y); }); g.stroke(); }); }
    g.fillStyle = "rgba(130,150,220,.32)"; MAP.b.forEach(function (b) { g.fillRect(b[0], b[1], b[2], b[3]); });
    g.lineCap = "round"; g.lineJoin = "round"; if (MAP.P) MAP.P.forEach(function (r) { g.strokeStyle = r[3] === 3 ? "rgba(200,180,150,.4)" : r[3] === 2 ? "rgba(215,225,245,.55)" : "rgba(170,185,215,.42)"; g.lineWidth = r[2] * 0.75; g.beginPath(); r[1].forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke(); if (r[3] === 2) { g.strokeStyle = "rgba(60,120,80,.55)"; g.lineWidth = 10; g.stroke(); } });
    else (MAP.R || []).forEach(function (r) { g.strokeStyle = r[6] === 3 ? "rgba(200,180,150,.35)" : r[6] === 2 ? "rgba(215,225,245,.5)" : "rgba(170,185,215,.38)"; g.lineWidth = r[5] * 0.7; g.beginPath(); g.moveTo(r[1], r[2]); g.lineTo(r[3], r[4]); g.stroke(); });
    (MAP.C || []).forEach(function (q) { if (q[2] < 20) return; g.fillStyle = "rgba(200,205,220,.55)"; g.beginPath(); g.arc(q[0], q[1], q[2], 0, 7); g.fill(); });
    (MAP.bch || []).forEach(function (q) { g.fillStyle = "rgba(225,200,140,.55)"; g.fillRect(q[0], 2860, q[1] - q[0], 140); g.fillStyle = q[3]; for (var ux = q[0] + 20; ux < q[1] - 10; ux += 34) { g.beginPath(); g.arc(ux, 2905 + (ux % 3) * 14, 8, 0, 7); g.fill(); } });
    if (MAP.shore) { g.fillStyle = "#1e4f8f"; g.beginPath(); g.moveTo(0, MAP.h); MAP.shore.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(MAP.w, MAP.h); g.closePath(); g.fill(); g.strokeStyle = "rgba(169,215,245,.5)"; g.lineWidth = 6; g.beginPath(); MAP.shore.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); }
    (MAP.piers || []).forEach(function (p) { g.fillStyle = "#6a5440"; g.fillRect(p[0], 2860, p[1] - p[0], p[2] - 2860); });
    (MAP.lm || []).forEach(function (l) { if (l[0] === "npsq") { g.fillStyle = "#3a8ad0"; g.fillRect(l[1] + 20, l[2] + l[4] - 62, l[3] - 40, 34); } if (l[0] === "ydsq") { g.fillStyle = "#ff4fa3"; g.fillRect(l[1], l[2], l[3], l[4]); } if (l[0] === "eaton") { g.fillStyle = "#ffd38a"; g.fillRect(l[1], l[2], l[3], l[4]); } if (l[0] === "cn") { g.fillStyle = "#ff3a4a"; g.beginPath(); g.arc(l[1] + l[3] / 2, l[2] + l[4] / 2, 60, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(l[1] + l[3] / 2, l[2] + l[4] / 2, 26, 0, 7); g.fill(); } if (l[0] === "rogers") { g.strokeStyle = "#c8ccd6"; g.lineWidth = 16; g.beginPath(); g.ellipse(l[1] + l[3] / 2, l[2] + l[4] / 2, l[3] / 2, l[4] / 2, 0, 0, 7); g.stroke(); } });
    (MAP.b || []).forEach(function (b) { if (b[6]) { g.fillStyle = "#f5d27a"; g.fillRect(b[0], b[1], b[2], b[3]); } });
    return radarC;
  }
  function drawMap(c, X, Y, W, H) {
    c.fillStyle = "#07090f"; c.fillRect(X, Y, W, H);
    var bw = MAP.board, lk = MAP.lake;
    // lake
    var g = c.createLinearGradient(0, lk, 0, MAP.h); g.addColorStop(0, "#0b1a30"); g.addColorStop(1, "#050b16"); c.fillStyle = g; c.fillRect(0, lk, MAP.w, MAP.h - lk);
    c.strokeStyle = "rgba(169,215,245,.07)"; c.lineWidth = 1.5; for (var wy = lk + 14; wy < MAP.h; wy += 18) { c.beginPath(); for (var wx = 0; wx <= MAP.w; wx += 40) c.lineTo(wx, wy + Math.sin(wx * 0.03 + wy) * 3); c.stroke(); }
    // boardwalk
    c.fillStyle = "#1a1510"; c.fillRect(0, bw, MAP.w, lk - bw); c.strokeStyle = "rgba(255,210,150,.06)"; c.lineWidth = 1; for (var px = 0; px < MAP.w; px += 12) { c.beginPath(); c.moveTo(px, bw); c.lineTo(px, lk); c.stroke(); }
    c.fillStyle = "rgba(245,210,122,.5)"; for (px = 30; px < MAP.w; px += 90) { c.beginPath(); c.arc(px, lk - 4, 2.2, 0, 7); c.fill(); }
    // sidewalks under blocks
    c.fillStyle = "#11141d"; c.fillRect(0, 0, MAP.w, bw);
    // roads
    c.fillStyle = "#0c0f17";
    c.strokeStyle = "#0c0f17"; c.lineCap = "round"; MAP.R.forEach(function (r) { c.lineWidth = r[5]; c.beginPath(); c.moveTo(r[1], r[2]); c.lineTo(r[3], r[4]); c.stroke(); });
    c.setLineDash([16, 18]); c.strokeStyle = "rgba(245,210,122,.22)"; c.lineWidth = 2;
    MAP.H.forEach(function (h) { c.beginPath(); c.moveTo(0, h[1]); c.lineTo(MAP.w, h[1]); c.stroke(); });
    MAP.V.forEach(function (v) { if (v[0] === "Spadina Ave") return; c.beginPath(); c.moveTo(v[1], 0); c.lineTo(v[1], bw); c.stroke(); });
    c.setLineDash([]);
    // TTC streetcar rails
    c.strokeStyle = "rgba(169,215,245,.28)"; c.lineWidth = 1.2;
    function rails(x1, y1, x2, y2, o) { [-o - 3, -o + 3, o - 3, o + 3].forEach(function (d) { c.beginPath(); if (x1 === x2) { c.moveTo(x1 + d, y1); c.lineTo(x2 + d, y2); } else { c.moveTo(x1, y1 + d); c.lineTo(x2, y2 + d); } c.stroke(); }); }
    ["Queen St W", "King St W"].forEach(function (n) { var h = MAP.H.find(function (r) { return r[0] === n; }); if (h) rails(0, h[1], MAP.w, h[1], 10); });
    // crosswalks
    c.fillStyle = "rgba(255,255,255,.08)"; MAP.V.forEach(function (v) { MAP.H.forEach(function (h) { for (var k = -v[2] / 2 + 4; k < v[2] / 2 - 4; k += 8) { c.fillRect(v[1] + k, h[1] - h[2] / 2 - 10, 4, 8); c.fillRect(v[1] + k, h[1] + h[2] / 2 + 2, 4, 8); } }); });
    // zones floor
    var z = MAP.zones;
    function zone(n) { return z.find(function (r) { return r[0] === n; }); }
    var tb = zone("TRINITY BELLWOODS"); c.fillStyle = "#0b1712"; c.fillRect(tb[1], tb[2], tb[3] - tb[1], tb[4] - tb[2]);
    c.strokeStyle = "rgba(210,190,150,.12)"; c.lineWidth = 10; c.beginPath(); c.moveTo(tb[1] + 20, tb[2] + 20); c.lineTo(tb[3] - 20, tb[4] - 20); c.moveTo(tb[1] + 20, tb[4] - 20); c.lineTo(tb[3] - 20, tb[2] + 20); c.stroke();
    var yd = zone("YONGE & DUNDAS"); c.fillStyle = "#141020"; c.fillRect(1606, 250, 217, 126); c.strokeStyle = "rgba(255,80,160,.12)"; c.lineWidth = 1; for (var gx = 1606; gx < 1823; gx += 18) { c.beginPath(); c.moveTo(gx, 250); c.lineTo(gx, 376); c.stroke(); }
    var cn = zone("CN TOWER"); c.fillStyle = "#10131c"; c.fillRect(1012, 1242, 219, 144); c.strokeStyle = "rgba(169,215,245,.1)"; c.beginPath(); c.arc(1121, 1310, 70, 0, 7); c.stroke(); c.beginPath(); c.arc(1121, 1310, 52, 0, 7); c.stroke();
    // Eaton atrium skylight
    c.fillStyle = "rgba(169,215,245,.07)"; c.fillRect(1309, 534, 205, 50); c.strokeStyle = "rgba(169,215,245,.22)"; c.lineWidth = 1; for (gx = 1309; gx <= 1514; gx += 20) { c.beginPath(); c.moveTo(gx, 534); c.lineTo(gx, 584); c.stroke(); } c.beginPath(); c.moveTo(1309, 559); c.lineTo(1514, 559); c.stroke();
    // trees
    MAP.trees.forEach(function (t) { var tg = c.createRadialGradient(t[0] - 3, t[1] - 3, 2, t[0], t[1], t[2] + 4); tg.addColorStop(0, "#1d3b2c"); tg.addColorStop(1, "#0a1610"); c.fillStyle = tg; c.beginPath(); c.arc(t[0], t[1], t[2] + 3, 0, 7); c.fill(); c.strokeStyle = "rgba(120,220,170,.18)"; c.stroke(); });
    // buildings
    MAP.b.forEach(function (b) {
      if (b[0] > X + W || b[1] > Y + H || b[0] + b[2] < X || b[1] + b[3] < Y) return;
      var k = b[4], x = b[0], y = b[1], w = b[2], h = b[3];
      c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(x + 5, y + 6, w, h);
      var top = k === 2 ? "#141c2c" : k === 5 ? "#1a1620" : k === 6 ? "#101522" : ["#121624", "#151a2a", "#181d2e"][b[5] - 1] || "#131726";
      c.fillStyle = top; c.fillRect(x, y, w, h);
      c.strokeStyle = k === 1 ? "rgba(255,70,160,.55)" : k === 4 ? "rgba(169,215,245,.45)" : k === 2 ? "rgba(169,215,245,.5)" : "rgba(130,150,220,.28)"; c.lineWidth = 1.5; c.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
      c.fillStyle = "rgba(169,215,245,.06)"; c.fillRect(x, y, w, 3);
      if (k === 0 || k === 4) { c.fillStyle = "rgba(255,255,255,.035)"; for (var rx = x + 8; rx < x + w - 8; rx += 16) c.fillRect(rx, y + 8, 8, 4); }
      if (k === 5) { var cols = ["#ff6b86", "#f5d27a", "#5ee6a8", "#6ebeff"]; c.fillStyle = cols[(x + y) % 4]; c.globalAlpha = 0.5; c.fillRect(x, y + h - 6, w, 6); c.globalAlpha = 1; }
      if (k === 2) { c.strokeStyle = "rgba(169,215,245,.12)"; for (var gy = y + 10; gy < y + h; gy += 10) { c.beginPath(); c.moveTo(x, gy); c.lineTo(x + w, gy); c.stroke(); } }
      if (k === 6) { c.fillStyle = "#1a2236"; c.beginPath(); c.arc(x + w / 2, y + h / 2, 26, 0, 7); c.fill(); c.strokeStyle = "rgba(169,215,245,.6)"; c.lineWidth = 2; c.stroke(); c.fillStyle = "#2a3550"; c.beginPath(); c.arc(x + w / 2, y + h / 2, 12, 0, 7); c.fill(); }
    });
    // street labels
    c.font = "700 11px -apple-system,system-ui,sans-serif"; c.fillStyle = "rgba(169,215,245,.28)"; c.textAlign = "center";
    MAP.H.forEach(function (h) { for (var lx = 230; lx < MAP.w; lx += 600) c.fillText(h[0].toUpperCase(), lx, h[1] + 24); });
    MAP.V.forEach(function (v) { c.save(); c.translate(v[1] + 4, 0); c.rotate(-Math.PI / 2); for (var ly = -300; ly > -bw; ly -= 500) c.fillText(v[0].toUpperCase(), ly, 0); c.restore(); });
    c.fillStyle = "rgba(255,255,255,.16)"; c.font = "800 15px -apple-system,system-ui,sans-serif";
    z.forEach(function (r) { if (r[0] === "QUEEN WEST" || r[0] === "HARBOURFRONT") return; c.fillText(r[0], (r[1] + r[3]) / 2, r[0] === "YONGE & DUNDAS" ? 300 : r[0] === "EATON CENTRE" ? 564 : r[0] === "CN TOWER" ? 1385 : (r[2] + r[4]) / 2); });
    c.fillText("QUEEN WEST", 720, 742); c.fillText("HARBOURFRONT", 1500, 1452); c.fillText("LAKE ONTARIO", 1000, 1560);
  }
  function tile(tx, ty) {
    var key = tx + "," + ty; if (tiles[key]) return tiles[key];
    var s = SC * DPR, px = Math.ceil(TILE * s), t = document.createElement("canvas"); t.width = px; t.height = px; var c = t.getContext("2d");
    c.scale(s, s); c.translate(-tx * TILE, -ty * TILE); drawMap(c, tx * TILE, ty * TILE, TILE, TILE);
    tiles[key] = t; tileOrder.push(key); if (tileOrder.length > 40) delete tiles[tileOrder.shift()]; return t;
  }
  /* ---------- drawing: items & characters ---------- */
  var BR = { "Louis Vuitton": ["#5a3b22", "#d9b36a"], "Chrome Hearts": ["#16161a", "#d8dbe2"], "Chanel": ["#f1ece2", "#111111"], "Moncler": ["#1c2a4a", "#e8eefc"], "Rick Owens": ["#0d0d0f", "#8a8f99"], "Balenciaga": ["#e9e9ea", "#222"] };
  function col(it) { var d = ITEMS.d[it]; return d ? BR[d.b] || ["#333", "#999"] : ["#333", "#999"]; }
  function icon(c, it, s) {
    if (window.MPStreetsArt) return window.MPStreetsArt.icon(c, it, s);
    c.save(); c.scale(s / 24, s / 24); c.lineCap = c.lineJoin = "round"; c.lineWidth = 1.8;
    var w = ITEMS.w[it], u = ITEMS.u[it], d = ITEMS.d[it], cc = d ? col(it) : null;
    c.strokeStyle = "#e8eefc"; c.fillStyle = "#e8eefc";
    if (w && w.k === "gun") { c.fillStyle = "#cfd6e6"; if (it === "draco") { c.fillRect(2, 9, 18, 3.5); c.fillRect(8, 12, 3, 7); c.fillRect(13, 12, 3, 5); c.fillStyle = "#8a5a35"; c.fillRect(1, 9, 4, 5); } else if (it === "sawedoff") { c.fillRect(3, 9, 17, 2.4); c.fillRect(3, 11.6, 17, 2.4); c.fillStyle = "#8a5a35"; c.beginPath(); c.moveTo(3, 9); c.lineTo(1, 17); c.lineTo(5, 17); c.lineTo(7, 13); c.fill(); } else if (it === "mac10") { c.fillRect(4, 8, 13, 5); c.fillRect(15, 9, 6, 2); c.fillRect(9, 13, 3, 8); c.fillRect(5, 13, 3, 5); } else { c.fillRect(4, 8, 15, 4.5); c.fillRect(5, 12, 4, 8); c.strokeStyle = "#cfd6e6"; c.lineWidth = 1.2; c.beginPath(); c.arc(11, 14, 2, 0, 3.2); c.stroke(); } }
    else if (w && it === "bat") { c.strokeStyle = "#d8dbe2"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(4, 20); c.lineTo(19, 5); c.stroke(); c.lineWidth = 2; c.strokeStyle = "#7a8090"; c.beginPath(); c.moveTo(3, 21); c.lineTo(6, 18); c.stroke(); }
    else if (w && it !== "fists") { c.fillStyle = "#e8eefc"; c.beginPath(); c.moveTo(20, 4); c.lineTo(10, 14); c.lineTo(12, 16); c.closePath(); c.fill(); c.fillStyle = it === "butterfly" ? "#b478ff" : "#555b6a"; c.save(); c.translate(9, 16); c.rotate(-0.78); c.fillRect(-1.6, 0, 3.2, 8); c.restore(); }
    else if (w) { c.beginPath(); c.arc(12, 13, 6, 0, 7); c.stroke(); c.beginPath(); c.moveTo(8, 9); c.lineTo(8, 6); c.moveTo(11, 8); c.lineTo(11, 5); c.moveTo(14, 8); c.lineTo(14, 5); c.stroke(); }
    else if (u) { if (it === "medkit") { c.fillStyle = "#e8eefc"; rr(c, 4, 6, 16, 13, 3); c.fill(); c.fillStyle = "#ff4d6a"; c.fillRect(10.5, 8.5, 3, 8); c.fillRect(8, 11, 8, 3); } else if (it === "espresso") { c.fillStyle = "#e8eefc"; rr(c, 5, 9, 11, 10, 3); c.fill(); c.strokeStyle = "#e8eefc"; c.beginPath(); c.arc(17, 13, 2.5, -1.5, 1.5); c.stroke(); c.strokeStyle = "rgba(232,238,252,.6)"; c.beginPath(); c.moveTo(9, 7); c.quadraticCurveTo(8, 5, 10, 3); c.moveTo(12, 7); c.quadraticCurveTo(11, 5, 13, 3); c.stroke(); } else { c.fillStyle = "#5ee6a8"; rr(c, 8, 3, 8, 18, 2); c.fill(); c.fillStyle = "#07090f"; c.beginPath(); c.moveTo(13, 7); c.lineTo(10, 13); c.lineTo(12.5, 13); c.lineTo(11, 18); c.lineTo(14, 11); c.lineTo(11.5, 11); c.closePath(); c.fill(); } }
    else if (d) {
      c.fillStyle = cc[0]; c.strokeStyle = cc[1]; c.lineWidth = 1.4;
      if (d.s === "hat") { c.beginPath(); c.moveTo(4, 16); c.quadraticCurveTo(4, 5, 12, 5); c.quadraticCurveTo(20, 5, 20, 16); c.closePath(); c.fill(); c.stroke(); if (it !== "lv_bucket" && it !== "moncler_beanie") { c.beginPath(); c.ellipse(15, 17, 7, 2.2, 0, 0, 7); c.fill(); c.stroke(); } else { c.beginPath(); c.ellipse(12, 17, 10, 2.6, 0, 0, 7); c.fill(); c.stroke(); } mark(c, it, 12, 11, 1); }
      else if (d.s === "top") { c.beginPath(); c.moveTo(8, 4); c.lineTo(3, 7); c.lineTo(2, 15); c.lineTo(6, 15); c.lineTo(6, 21); c.lineTo(18, 21); c.lineTo(18, 15); c.lineTo(22, 15); c.lineTo(21, 7); c.lineTo(16, 4); c.quadraticCurveTo(12, 7, 8, 4); c.fill(); c.stroke(); if (it === "moncler_maya") { c.beginPath(); for (var yy = 9; yy < 21; yy += 3.5) { c.moveTo(6, yy); c.lineTo(18, yy); } c.stroke(); } if (it === "lv_varsity") { c.fillStyle = "#e9dcc0"; c.fillRect(2.5, 8, 3.5, 7); c.fillRect(18, 8, 3.5, 7); } mark(c, it, 12, 13, 0.9); }
      else if (d.s === "belt") { c.fillStyle = cc[0]; rr(c, 2, 9.5, 20, 5, 2); c.fill(); c.fillStyle = it === "ch_roller" ? "#d8dbe2" : "#e3c271"; rr(c, 8.5, 7.5, 7, 9, 2); c.fill(); if (it === "chanel_chain") { c.strokeStyle = "#e3c271"; for (var xx = 3; xx < 21; xx += 3) { c.beginPath(); c.arc(xx, 12, 1.3, 0, 7); c.stroke(); } } }
      else { c.beginPath(); c.moveTo(2, 15); c.quadraticCurveTo(3, 8, 9, 9); c.lineTo(14, 12); c.quadraticCurveTo(22, 13, 22, 17); c.lineTo(22, 19); c.lineTo(2, 19); c.closePath(); c.fill(); c.stroke(); c.fillStyle = it === "ro_geo" ? "#f1ece2" : it === "bal_track" ? "#9aa3b5" : cc[1]; c.fillRect(2, 18, 20, 2.4); if (it === "ro_geo") { c.fillStyle = "#f1ece2"; c.beginPath(); c.moveTo(4, 9); c.lineTo(8, 3); c.lineTo(10, 9); c.fill(); } }
    }
    c.restore();
  }
  function mark(c, it, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); var b = ITEMS.d[it].b; c.strokeStyle = col(it)[1]; c.fillStyle = col(it)[1]; c.lineWidth = 1.2;
    if (b === "Chrome Hearts") { c.fillRect(-0.8, -3.5, 1.6, 7); c.fillRect(-2.6, -1.6, 5.2, 1.6); }
    else if (b === "Chanel") { c.beginPath(); c.arc(-1, 0, 2.2, 0.7, 5.6); c.stroke(); c.beginPath(); c.arc(1, 0, 2.2, -2.45, 2.45); c.stroke(); }
    else if (b === "Louis Vuitton") { c.font = "700 4.5px serif"; c.textAlign = "center"; c.fillText("LV", 0, 1.6); }
    else if (b === "Moncler") { c.beginPath(); c.moveTo(-2.4, 2); c.lineTo(-1.2, -2); c.lineTo(0, 0.5); c.lineTo(1.2, -2); c.lineTo(2.4, 2); c.stroke(); }
    else if (b === "Rick Owens") { c.beginPath(); c.moveTo(-2.5, 2.5); c.lineTo(0, -2.5); c.lineTo(2.5, 2.5); c.stroke(); }
    c.restore();
  }
  function rarity(it) { var x = ITEMS.w[it] || ITEMS.u[it] || ITEMS.d[it]; return x ? x.r || 1 : 1; }
  function drawLoot(c, l, t) {
    var x = l[2], y = l[3], r = rarity(l[1]), cl = RAR[r], bob = Math.sin(t / 380 + l[0]) * 1.6;
    var g = c.createRadialGradient(x, y, 2, x, y, 24); g.addColorStop(0, hexA(cl, 0.35)); g.addColorStop(1, hexA(cl, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill();
    c.strokeStyle = hexA(cl, 0.85); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 13 + Math.sin(t / 300 + l[0]) * 0.8, 0, 7); c.stroke();
    c.fillStyle = "rgba(7,9,15,.75)"; c.beginPath(); c.arc(x, y, 11.5, 0, 7); c.fill();
    c.save(); c.translate(x - 9, y - 9 + bob); icon(c, l[1], 18); c.restore();
  }
  function hexA(h, a) { var n = parseInt(h.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; }
  function drawChar(c, p, x, y, a, t, moving) {
    var dd = p.d || {}, st = p.st || 0, step = moving ? Math.sin(t / 85 + p.id) : 0;
    c.save(); c.translate(x, y);
    c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(2, 4, 16, 12, 0, 0, 7); c.fill();
    if (p.v) { c.strokeStyle = "rgba(245,210,122,.35)"; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.stroke(); }
    c.rotate(a);
    // shoes
    var sc = dd.shoes ? col(dd.shoes) : ["#2a2f3a", "#555"];
    [[-1, step], [1, -step]].forEach(function (f) { c.fillStyle = sc[0]; c.beginPath(); c.ellipse(4 + f[1] * 6, f[0] * 6, 6, 3.4, 0, 0, 7); c.fill(); c.fillStyle = dd.shoes === "ro_geo" ? "#f1ece2" : dd.shoes === "bal_track" ? "#9aa3b5" : sc[1]; c.fillRect(-1 + f[1] * 6, f[0] * 6 - 0.8, 3, 1.6); });
    // weapon
    var gun = st & 4 && p.g, w = gun ? p.g : p.m;
    if (w && w !== "fists") { c.save(); c.translate(10, 7); if (gun) { c.fillStyle = "#cfd6e6"; var L = w === "draco" ? 22 : w === "sawedoff" ? 18 : w === "mac10" ? 12 : 11; c.fillRect(0, -2, L, 4); if (w === "draco" || w === "sawedoff") { c.fillStyle = "#8a5a35"; c.fillRect(-4, -2.5, 6, 5); } if (w === "mac10") { c.fillStyle = "#cfd6e6"; c.fillRect(4, 2, 2.5, 6); } } else if (w === "bat") { c.strokeStyle = "#d8dbe2"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(-2, 0); c.lineTo(22, -4); c.stroke(); } else { c.fillStyle = w === "butterfly" ? "#b478ff" : "#555b6a"; c.fillRect(-3, -1.5, 7, 3); c.fillStyle = "#e8eefc"; c.beginPath(); c.moveTo(4, -1.8); c.lineTo(15, 0); c.lineTo(4, 1.8); c.fill(); } c.restore(); }
    // arms / fists
    var tc = dd.top ? col(dd.top) : ["#2b3142", "#4a5268"];
    c.fillStyle = "#c99a7a"; c.beginPath(); c.arc(11, 7, 3.2, 0, 7); c.fill(); c.beginPath(); c.arc(9, -8, 3.2, 0, 7); c.fill();
    // torso / top
    c.fillStyle = tc[0]; c.beginPath(); c.ellipse(0, 0, 9, 13, 0, 0, 7); c.fill();
    c.strokeStyle = tc[1]; c.lineWidth = 1.2; c.stroke();
    if (dd.top === "moncler_maya") { c.strokeStyle = "rgba(232,238,252,.35)"; for (var k = -9; k <= 9; k += 4.5) { c.beginPath(); c.moveTo(-8, k); c.lineTo(8, k); c.stroke(); } }
    if (dd.top === "ro_moto") { c.fillStyle = "rgba(255,255,255,.18)"; c.beginPath(); c.ellipse(2, -5, 4, 2, 0.6, 0, 7); c.fill(); }
    if (dd.top === "ch_zip") { c.save(); c.translate(-5, 0); c.rotate(-a); mark(c, "ch_zip", 0, 0, 1.3); c.restore(); }
    if (dd.top === "lv_varsity") { c.fillStyle = "#e9dcc0"; c.fillRect(-3, -13, 6, 4); c.fillRect(-3, 9, 6, 4); }
    if (dd.top === "chanel_boucle") { c.fillStyle = "rgba(0,0,0,.25)"; for (var bx = -6; bx < 7; bx += 3) for (var by = -9; by < 10; by += 3) c.fillRect(bx, by, 1, 1); c.strokeStyle = "#111"; c.beginPath(); c.ellipse(0, 0, 8, 12, 0, 0, 7); c.stroke(); }
    // belt glint at the waist (back edge)
    if (dd.belt) { var bc = dd.belt === "ch_roller" ? "#d8dbe2" : "#e3c271"; c.strokeStyle = dd.belt === "chanel_chain" ? "#e3c271" : col(dd.belt)[0]; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 10.5, 2.2, 4.1); c.stroke(); c.fillStyle = bc; c.shadowColor = bc; c.shadowBlur = 6; c.fillRect(-11.5, -2, 3, 4); c.shadowBlur = 0; }
    // head
    c.fillStyle = "#c99a7a"; c.beginPath(); c.arc(1, 0, 6.6, 0, 7); c.fill();
    if (dd.hat) { var hc = col(dd.hat); c.fillStyle = hc[0]; c.strokeStyle = hc[1]; c.lineWidth = 1;
      if (dd.hat === "lv_bucket") { c.beginPath(); c.arc(1, 0, 9.2, 0, 7); c.fill(); c.stroke(); c.fillStyle = "#d9b36a"; for (var m = 0; m < 6; m++) { c.beginPath(); c.arc(1 + Math.cos(m) * 5, Math.sin(m) * 5, 0.9, 0, 7); c.fill(); } }
      else if (dd.hat === "moncler_beanie") { c.beginPath(); c.arc(1, 0, 7.4, 0, 7); c.fill(); c.strokeStyle = "rgba(232,238,252,.4)"; for (var rr2 = -5; rr2 <= 5; rr2 += 2.5) { c.beginPath(); c.moveTo(rr2 + 1, -6); c.lineTo(rr2 + 1, 6); c.stroke(); } c.fillStyle = "#c33"; c.fillRect(5, -1.5, 2, 3); }
      else { c.beginPath(); c.arc(0, 0, 7.4, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.ellipse(8, 0, 4.5, 6, 0, -1.6, 1.6); c.fill(); c.stroke(); c.save(); c.translate(-1, 0); c.rotate(-a); mark(c, dd.hat, 0, 0, 0.9); c.restore(); }
    } else { c.fillStyle = "#1b1b22"; c.beginPath(); c.arc(-0.5, 0, 6.2, 1.9, 4.4); c.fill(); }
    c.restore();
    if (st & 2) { c.strokeStyle = "rgba(169,215,245,.5)"; c.lineWidth = 1.5; c.setLineDash([3, 4]); c.beginPath(); c.arc(x, y, 20, 0, 7); c.stroke(); c.setLineDash([]); }
    // label + hp
    var hp = Math.max(0, p.hp == null ? 100 : p.hp);
    c.fillStyle = "rgba(0,0,0,.55)"; rr(c, x - 16, y - 27, 32, 4, 2); c.fill(); c.fillStyle = hp < 35 ? "#ff4d6a" : p.id === me ? "#5ee6a8" : "#e8eefc"; rr(c, x - 16, y - 27, 32 * hp / 100, 4, 2); c.fill();
    c.font = "700 10px -apple-system,system-ui,sans-serif"; c.textAlign = "center";
    var label = (p.k === "b" ? "[BOT] " : "") + p.n; c.fillStyle = "rgba(0,0,0,.6)"; c.fillText(label, x + 0.5, y - 31.5); c.fillStyle = p.id === me ? "#a9d7f5" : p.k === "b" ? "#8e9ab5" : "#e8eefc"; c.fillText(label, x, y - 32);
    var tw = c.measureText(label).width; if (p.v) { c.fillStyle = "#f5d27a"; c.font = "800 8px -apple-system,system-ui,sans-serif"; c.fillText("VIP", x + tw / 2 + 10, y - 32); }
    if (p.dr) { c.font = "700 8px -apple-system,system-ui,sans-serif"; c.fillStyle = "rgba(245,210,122,.85)"; c.fillText("◆ " + p.dr, x, y + 27); }
  }

  /* ---------- frame ---------- */
  function interp() {
    var out = {}, n = snaps.length; if (!n) return out; var rt = performance.now() - 100, a = snaps[0], b = snaps[n - 1];
    for (var i = n - 1; i > 0; i--) if (snaps[i - 1].T <= rt) { a = snaps[i - 1]; b = snaps[i]; break; }
    var f = b.T === a.T ? 1 : Math.max(0, Math.min(1, (rt - a.T) / (b.T - a.T))), A = {};
    a.p.forEach(function (r) { A[r[0]] = r; });
    b.p.forEach(function (r) { var q = A[r[0]] || r; var da = r[3] / 100 - q[3] / 100; out[r[0]] = { x: q[1] + (r[1] - q[1]) * f, y: q[2] + (r[2] - q[2]) * f, a: q[3] / 100 + da * f, mv: Math.abs(r[1] - q[1]) + Math.abs(r[2] - q[2]) > 1 }; });
    return out;
  }
  var lastF = performance.now(), hudT = 0, lastX0 = 0, lastY0 = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (t - lastF) / 1000); lastF = t;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (R3 && MAP) cx.clearRect(0, 0, VW, VH); else { cx.fillStyle = "#07090f"; cx.fillRect(0, 0, VW, VH); }
    if (!MAP) { if (R3 && EMAP) { cx.clearRect(0, 0, VW, VH); try { R3.render({ MAP: EMAP, items: { w: {}, u: {}, d: {} }, players: {}, loot: {}, pos: {}, me: 0, fx: [], t: t, dt: dt, VW: VW, VH: VH, px: null, py: null, cx: 2300 + Math.sin(t / 26000) * 700, cy: 2250 + Math.cos(t / 31000) * 250, pitch: 0.52, dist: 1500 }); } catch (e) { drawIdle(t); } } else drawIdle(t); return; }
    var pos = interp(), s = players[me], moving = false;
    if (pred && s && !(s.st & 1) && joined) {
      var sp = speed() * dt, ddx = inp.mx * sp, ddy = inp.my * sp; moving = !!(inp.mx || inp.my);
      if (dashT > t) { ddx = dashV[0] * 760 * dt; ddy = dashV[1] * 760 * dt; moving = true; }
      var nst = Math.max(1, Math.ceil(Math.hypot(ddx, ddy) / 6)); for (var si = 0; si < nst; si++) { pred.x += ddx / nst; pred.y += ddy / nst; slide(pred, 14); }
      if (mouse && !sticks.R) { if (R3) { var gp = R3.groundAt(mouse[0], mouse[1], VW, VH); if (gp) inp.a = Math.atan2(gp[1] - pred.y, gp[0] - pred.x); } else inp.a = Math.atan2(mouse[1] - (pred.y - lastY0) * SC, mouse[0] - (pred.x - lastX0) * SC); }
      cam.x += (pred.x - cam.x) * Math.min(1, dt * 10); cam.y += (pred.y - cam.y) * Math.min(1, dt * 10);
      pos[me] = { x: pred.x, y: pred.y, a: inp.a, mv: moving };
    }
    for (var id in pos) { var pp = players[id]; if (pp) { pp.sx = pos[id].x; pp.sy = pos[id].y; } }
    if (R3) {
      try { R3.render({ MAP: MAP, items: ITEMS, players: players, loot: loot, pos: pos, me: me, fx: fx, t: t, dt: dt, VW: VW, VH: VH, px: pred ? pred.x : null, py: pred ? pred.y : null, cx: Math.max(150, Math.min(MAP.w - 150, cam.x)), cy: Math.max(100, Math.min(MAP.h - 160, cam.y)) }); } catch (e) { if (!R3.err) { R3.err = 1; console.warn("streets 3d", e); } }
      fx = fx.filter(function (f) { return t - f.t < 700; });
      drawRain(t, dt); drawSticks();
      if (t - hudT > 120) { hudT = t; hud(); }
      return;
    }
    var ww = VW / SC, wh = VH / SC;
    var cxm = ww >= MAP.w ? MAP.w / 2 : Math.max(ww / 2, Math.min(MAP.w - ww / 2, cam.x)), cym = wh >= MAP.h ? MAP.h / 2 : Math.max(wh / 2, Math.min(MAP.h - wh / 2, cam.y));
    var X0 = cxm - ww / 2, Y0 = cym - wh / 2;
    lastX0 = X0; lastY0 = Y0;
    cx.save(); cx.scale(SC, SC); cx.translate(-X0, -Y0);
    var tx0 = Math.floor(X0 / TILE), ty0 = Math.floor(Y0 / TILE), tx1 = Math.floor((X0 + ww) / TILE), ty1 = Math.floor((Y0 + wh) / TILE);
    for (var tx = tx0; tx <= tx1; tx++) for (var ty = ty0; ty <= ty1; ty++) { if (tx < 0 || ty < 0 || tx * TILE >= MAP.w || ty * TILE >= MAP.h) continue; cx.drawImage(tile(tx, ty), tx * TILE, ty * TILE, TILE, TILE); }
    neon(t);
    for (var lid in loot) { var l = loot[lid]; if (l[2] > X0 - 30 && l[2] < X0 + ww + 30 && l[3] > Y0 - 30 && l[3] < Y0 + wh + 30) drawLoot(cx, l, t); }
    for (id in pos) { var p = players[id]; if (!p || p.st & 1) continue; drawChar(cx, p, pos[id].x, pos[id].y, pos[id].a, t, pos[id].mv); }
    drawFx(t, pos);
    cx.restore();
    drawRain(t, dt); drawSticks();
    if (t - hudT > 120) { hudT = t; hud(); }
  }
  function neon(t) {
    var f = 0.75 + Math.sin(t / 240) * 0.12 + (Math.sin(t / 37) > 0.97 ? -0.3 : 0);
    var signs = [[1606, 233, 100, 6, "#ff4fa3"], [1730, 233, 93, 6, "#4fd6ff"], [1606, 129, 6, 104, "#f5d27a"], [1817, 129, 6, 104, "#ff4fa3"]];
    signs.forEach(function (s) { cx.save(); cx.globalAlpha = f; cx.fillStyle = s[4]; cx.shadowColor = s[4]; cx.shadowBlur = 16; cx.fillRect(s[0], s[1], s[2], s[3]); cx.restore(); });
    var bx = 1121, by = 1310, pulse = (t % 2400) / 2400; cx.save(); cx.strokeStyle = "rgba(255,80,90," + (1 - pulse) * 0.6 + ")"; cx.lineWidth = 2; cx.beginPath(); cx.arc(bx, by, 14 + pulse * 60, 0, 7); cx.stroke(); cx.fillStyle = "#ff505a"; cx.shadowColor = "#ff505a"; cx.shadowBlur = 18; cx.beginPath(); cx.arc(bx, by, 5, 0, 7); cx.fill(); cx.restore();
  }
  function drawFx(t, pos) {
    fx = fx.filter(function (f) { return t - f.t < 700; });
    fx.forEach(function (f) { var age = t - f.t, p = players[f.id], ps = pos[f.id];
      if (f.k === "sh" && ps) { if (age > 140) return; var k = 1 - age / 140; cx.strokeStyle = "rgba(245,210,122," + k + ")"; cx.lineWidth = f.w === "draco" ? 2.2 : 1.4; cx.beginPath(); cx.moveTo(ps.x + Math.cos(ps.a) * 18, ps.y + Math.sin(ps.a) * 18); cx.lineTo(f.x, f.y); cx.stroke(); if (age < 60) { cx.fillStyle = "rgba(255,220,150," + k + ")"; cx.shadowColor = "#ffb84d"; cx.shadowBlur = 12; cx.beginPath(); cx.arc(ps.x + Math.cos(ps.a) * 24, ps.y + Math.sin(ps.a) * 24, 4, 0, 7); cx.fill(); cx.shadowBlur = 0; } if (f.hit) { cx.fillStyle = "rgba(255,77,106," + k + ")"; cx.beginPath(); cx.arc(f.x, f.y, 4, 0, 7); cx.fill(); } }
      else if (f.k === "sl" && ps) { if (age > 200) return; var w = ITEMS.w[f.w] || { rng: 40, arc: 1.3 }; cx.strokeStyle = "rgba(232,238,252," + (1 - age / 200) * 0.8 + ")"; cx.lineWidth = 3; cx.beginPath(); cx.arc(ps.x, ps.y, w.rng, ps.a - w.arc / 2 + age / 400, ps.a + w.arc / 2); cx.stroke(); }
      else if (f.k === "dmg") { cx.font = "800 12px -apple-system,system-ui,sans-serif"; cx.textAlign = "center"; cx.fillStyle = "rgba(255,107,134," + (1 - age / 700) + ")"; cx.fillText("-" + f.n, f.x, f.y - age / 25); }
      else if (f.k === "boom") { cx.strokeStyle = "rgba(255,77,106," + (1 - age / 700) + ")"; cx.lineWidth = 2; cx.beginPath(); cx.arc(f.x, f.y, 10 + age / 15, 0, 7); cx.stroke(); }
      else if (f.k === "drop") { cx.strokeStyle = "rgba(169,215,245," + (1 - age / 700) + ")"; cx.lineWidth = 3; cx.beginPath(); cx.arc(f.x, f.y, age / 6, 0, 7); cx.stroke(); }
    });
  }
  function drawRain(t, dt) { cx.strokeStyle = "rgba(169,215,245,.13)"; cx.lineWidth = 1; cx.beginPath(); rain.forEach(function (r) { r[1] += dt * r[2] * 1.1; r[0] += dt * 0.08; if (r[1] > 1) { r[1] = 0; r[0] = Math.random(); } if (r[0] > 1) r[0] = 0; var x = r[0] * VW, y = r[1] * VH; cx.moveTo(x, y); cx.lineTo(x + 3, y + 11 * r[2]); }); cx.stroke(); }
  function drawSticks() { for (var s in sticks) { var k = sticks[s]; cx.strokeStyle = "rgba(169,215,245,.35)"; cx.lineWidth = 2; cx.fillStyle = "rgba(14,18,32,.35)"; cx.beginPath(); cx.arc(k.x0, k.y0, 56, 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = s === "R" ? "rgba(255,107,134,.55)" : "rgba(169,215,245,.55)"; var dx = k.x - k.x0, dy = k.y - k.y0, l = Math.hypot(dx, dy), m = Math.min(l, 56) / (l || 1); cx.beginPath(); cx.arc(k.x0 + dx * m, k.y0 + dy * m, 24, 0, 7); cx.fill(); } }
  function drawIdle(t) { var g = cx.createRadialGradient(VW / 2, VH * 0.3, 10, VW / 2, VH * 0.3, VH); g.addColorStop(0, "#121a30"); g.addColorStop(1, "#07090f"); cx.fillStyle = g; cx.fillRect(0, 0, VW, VH); drawRain(t, 0.016); }
  /* ---------- HUD ---------- */
  var radar = $("st-radar"), rc = radar.getContext("2d");
  function hud() {
    var p = players[me]; if (!p || !MAP) return;
    var hp = Math.max(0, p.hp == null ? 100 : p.hp); var f = $("st-hp"); f.style.width = hp + "%"; f.classList.toggle("low", hp < 35); $("st-hp-n").textContent = Math.round(hp);
    $("st-drip").textContent = "◆ " + (p.dr || 0);
    var s = self(); if (s) { var z = MAP.zones.find(function (r) { return s.x >= r[1] && s.x <= r[3] && s.y >= r[2] && s.y <= r[4]; }); if (!z) { var best = null, bd = 1e9; MAP.H.forEach(function (h) { var d = Math.abs(s.y - h[1]); if (d < bd) { bd = d; best = h[0]; } }); MAP.V.forEach(function (v) { var d = Math.abs(s.x - v[1]); if (d < bd) { bd = d; best = v[0]; } }); $("st-zone").textContent = String(best).toUpperCase(); } else $("st-zone").textContent = z[0]; var zn = z ? z[0] : ""; if (zn && zn !== lastZone) { if (lastZone) toast(zn === "YORKVILLE" ? "YORKVILLE · MINK MILE" : zn); lastZone = zn; } }
    var dl = Math.max(0, dashReady - performance.now()); $("st-dash").classList.toggle("ready", dl <= 0);
    if (flare) { var fs = Math.ceil((flare.at - performance.now()) / 1000); $("st-flare").hidden = fs <= 0; $("st-flare").textContent = "supply drop · " + Math.max(0, fs) + "s"; } else $("st-flare").hidden = true;
    var gun = p.st & 4 && p.g, w = gun ? p.g : p.m || "fists", wb = $("st-wep"), wc = wb.querySelector("canvas").getContext("2d");
    if (wb.dataset.w !== w) { wb.dataset.w = w; wc.clearRect(0, 0, 96, 96); icon(wc, w, 96); wb.querySelector(".st-wep-n").textContent = (ITEMS.w[w] || {}).n || w; }
    wb.querySelector(".st-ammo").textContent = gun ? p.ammo : p.g ? "⇄" : "";
    document.querySelectorAll(".st-slot").forEach(function (el) { var it = p.d && p.d[el.dataset.s]; if (el.dataset.it === String(it)) return; el.dataset.it = String(it); var c = el.querySelector("canvas").getContext("2d"); c.clearRect(0, 0, 96, 96); el.className = "st-slot" + (it ? " r" + rarity(it) : ""); if (it) icon(c, it, 96); else { c.globalAlpha = 0.25; icon(c, { hat: "moncler_beanie", top: "ch_zip", belt: "lv_damier", shoes: "bal_track" }[el.dataset.s], 96); c.globalAlpha = 1; } el.title = it ? ITEMS.d[it].n : el.dataset.s; var lb = el.querySelector("b"); if (lb) lb.textContent = it ? ({ "Louis Vuitton": "LV", "Chrome Hearts": "CH", "Chanel": "CHANEL", "Moncler": "MONCLER", "Rick Owens": "RICK", "Balenciaga": "BAL" })[ITEMS.d[it].b] || "" : el.dataset.s; });
    var near = null; if (s) for (var id in loot) { var l = loot[id]; if (Math.hypot(l[2] - s.x, l[3] - s.y) < 34) { near = l; break; } }
    var pk = $("st-pick"); pk.hidden = !near || !!ITEMS.u[near[1]]; if (near && pk.dataset.it !== near[1]) { pk.dataset.it = near[1]; var nd = ITEMS.w[near[1]] || ITEMS.d[near[1]] || {}, pc = pk.querySelector("canvas").getContext("2d"); pc.clearRect(0, 0, 96, 96); icon(pc, near[1], 96); pk.querySelector(".st-pick-b").textContent = nd.b || (ITEMS.w[near[1]] ? "Weapon" : ""); pk.querySelector(".st-pick-n").textContent = nd.n || ""; pk.className = "st-pick st-glass r" + (nd.r || 1); }
    var dead = $("st-dead"); dead.hidden = !(p.st & 1); if (p.st & 1) dead.textContent = "WASTED · respawning";
    // radar
    rc.clearRect(0, 0, 128, 128); var ms = self(), RW = 1500, RH = RW, ox = ms ? clamp(ms.x - RW / 2, 0, MAP.w - RW) : 0, oy = ms ? clamp(ms.y - RH / 2, 0, MAP.h - RH) : 0, kx = 128 / RW, ky = 128 / RH; rc.drawImage(radarBase(), ox * RB, oy * RB, RW * RB, RH * RB, 0, 0, 128, 128);
    for (id in loot) { var r = rarity(loot[id][1]); if (r >= 3) { rc.fillStyle = RAR[r]; rc.fillRect((loot[id][2] - ox) * kx - 1, (loot[id][3] - oy) * ky - 1, 2, 2); } }
    for (id in players) { var q = players[id]; if (q.sx == null || q.st & 1) continue; rc.fillStyle = +id === me ? "#a9d7f5" : q.st & 32 ? "#f5bf45" : q.k === "b" ? "#8e9ab5" : "#ff6b86"; rc.beginPath(); rc.arc((q.sx - ox) * kx, (q.sy - oy) * ky, +id === me ? 2.6 : 2, 0, 7); rc.fill(); }
  }
  var R3 = null, EMAP = null;
  // The live 3D Toronto street pans slowly behind the sign-in card (same deterministic map the server builds).
  fetch("/data/streets-map.json?v=2").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.b) EMAP = j; }).catch(function () {});
  try {
    Promise.all([import("/vendor/three-0.160.0/build/three.module.min.js"), import("/vendor/three-0.160.0/examples/jsm/environments/RoomEnvironment.js?v=2")]).then(function (m) {
      if (window.MPStreets3D) { R3 = window.MPStreets3D(m[0], m[1].RoomEnvironment, cv); if (R3) document.body.classList.add("st-3d"); }
    }).catch(function (e) { console.warn("streets: 3d unavailable", e); });
  } catch (e) {}
  // Soft drifting misery clouds for the glass UI: each canvas gets a seamless strip twice its width, CSS scrolls it.
  function paintClouds(c) { var w = c.width = 640, h = c.height = Math.round(+c.dataset.h || 120), g = c.getContext("2d"), seed = +c.dataset.seed || 3, R = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (var layer = 0; layer < 3; layer++) { var n = 26 + layer * 8; for (var i = 0; i < n; i++) { var x = R() * w, y = h * (0.25 + R() * 0.6 - layer * 0.08), r = h * (0.18 + R() * 0.3) * (1 - layer * 0.2), a = 0.1 + layer * 0.07; [x - w, x, x + w].forEach(function (xx) { var gr = g.createRadialGradient(xx, y, 1, xx, y, r); gr.addColorStop(0, "rgba(" + (layer === 2 ? "200,218,245" : layer ? "120,146,196" : "70,92,146") + "," + a + ")"); gr.addColorStop(1, "rgba(60,84,138,0)"); g.fillStyle = gr; g.beginPath(); g.arc(xx, y, r, 0, 7); g.fill(); }); } } }
  document.querySelectorAll("canvas.st-cloud").forEach(paintClouds);
  checkMe(); requestAnimationFrame(frame);
})();
