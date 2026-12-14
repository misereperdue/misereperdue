/* Owner dashboard (redesign #383, per dc): only the numbers that matter, every admin action in one place.
   Tabs: Overview (status + key stats + recent signups, orders, activity), People (search + per-user
   actions), Forum (categories), Tools (Yell, FM, chat, media); tab bar: Overview / Categories / People / Tools.
   Every request goes through MPChat.api with the owner's session; the Worker checks owner on each
   endpoint, and this file only runs for the owner (the Dashboard pill/hash are owner-only).
   Sections whose endpoint isn't live yet (/api/admin/orders, /api/admin/log) stay hidden. */
!(function () {
  "use strict";
  function M() { return window.MPChat || {}; }
  function api(path, opt) { return M().api(path, opt); }
  function nm(u) { return (window.mpName || function (x) { return String(x == null ? "" : x).replace(/^@+/, "").toLowerCase(); })(u); }
  function at(u) { var n = nm(u); return n ? "@" + n : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(v) { return Math.round(Number(v) || 0).toLocaleString("en-US"); }
  function el(tag, cls, html) { var e = document.createElement(tag); cls && (e.className = cls); html != null && (e.innerHTML = html); return e; }
  function btn(label, cls, fn) { var b = el("button", "dz-btn" + (cls ? " " + cls : "")); b.type = "button"; b.textContent = label; fn && b.addEventListener("click", fn); return b; }
  function ago(ts) {
    var s = Math.max(0, (Date.now() - (Number(ts) || 0)) / 1e3);
    return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 2592e3 ? Math.floor(s / 86400) + "d" : new Date(ts).toLocaleDateString(void 0, { month: "short", day: "numeric" });
  }
  function money(v, cur) {
    try { return new Intl.NumberFormat(void 0, { style: "currency", currency: (cur || "CAD").toUpperCase(), currencyDisplay: "narrowSymbol", maximumFractionDigits: v >= 1e3 ? 0 : 2 }).format(v || 0); }
    catch (e) { return "$" + Math.round(v || 0); }
  }
  /* per dc, Dec 6: only Sign out asks for a second tap; dashboard actions run on the first */
  function twoTap(b, armed, go) { go(); }
  /* Runs an action on a button: spinner text, then the result in the shared status line. */
  function run(b, status, req, okMsg, after) {
    if (b.disabled) return;
    var label = b.textContent;
    b.disabled = !0; b.textContent = "\u2026";
    return Promise.resolve(req()).then(function (j) {
      if (!j || j.ok === !1 || j.error) throw new Error((j && j.error) || "Didn't work");
      status && (status.textContent = typeof okMsg === "function" ? okMsg(j) : okMsg || "Done.");
      after && after(j);
      return j;
    }).catch(function (e) {
      status && (status.textContent = (e && e.message) || "Didn't work");
    }).finally(function () { b.disabled = !1; b.textContent === "\u2026" && (b.textContent = label); });
  }
  function host() { try { return window.MPDashHost ? window.MPDashHost() : null; } catch (e) { return null; } }

  var TITLE = "Mis\u00e8re Perdue \u00b7 Dashboard", prevTitle = null, titleTimer = 0;
  function holdTitle(root) {
    prevTitle == null && (prevTitle = document.title);
    document.title = TITLE;
    clearInterval(titleTimer);
    titleTimer = setInterval(function () {
      if (root.isConnected) return;
      clearInterval(titleTimer);
      document.title === TITLE && prevTitle != null && (document.title = prevTitle);
      prevTitle = null;
    }, 800);
  }

  /* ---------- Charts (per dc, Dec 6: in the style of the energy-app cards he sent) ----------
     One card per metric, one accent each: the range's total (or average) big on the left with its change against
     the span before, dashed guides with their values on the right edge, the past solid with a soft fill, the next
     days dotted (a forecast from the same weekday over the past four weeks; day views only), a ringed dot on the
     latest point and a hollow marker on the peak. Drag across a chart to read any point; let go and it settles.
     A range switch above (24H / Week / Month / Year / All) drives every chart and number at once (per dc, Dec 6). */
  var SVGNS = "http://www.w3.org/2000/svg";
  function sv(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) attrs[k] != null && n.setAttribute(k, attrs[k]);
    parent && parent.appendChild(n);
    return n;
  }
  function still() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  var EASE = "cubic-bezier(.32,.72,0,1)";
  function niceCeil(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10) * p;
  }
  function short(v) {
    v = Number(v) || 0;
    return Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + "k" : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : v % 1 ? v.toFixed(1) : String(Math.round(v));
  }
  function forecast(vals, n) {
    var out = [];
    for (var i = 1; i <= n; i++) {
      var s = 0, c = 0;
      for (var w = 1; w <= 4; w++) { var j = vals.length - 1 + i - 7 * w; j >= 0 && j < vals.length - 1 && (s += vals[j], c++); }
      out.push(c ? s / c : vals[vals.length - 1] || 0);
    }
    return out;
  }
  function pct(sorted, q) { if (!sorted.length) return 0; var i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); }
  /* numbers count up to their value */
  function countTo(node, to, fmt, animate) {
    var from = Number(node._v) || 0;
    node._v = to;
    cancelAnimationFrame(node._raf || 0);
    if (!animate || still() || from === to) { node.textContent = fmt(to); return; }
    var t0 = performance.now(), D = 650;
    (function step(t) {
      var k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
      node.textContent = fmt(from + (to - from) * e);
      k < 1 && (node._raf = requestAnimationFrame(step));
    })(t0);
  }
  function deltaHtml(d, vs) {
    if (d == null || !isFinite(d)) return "";
    var r = Math.round(d);
    return '<i class="dz-delta ' + (r > 0 ? "is-up" : r < 0 ? "is-down" : "") + '" title="vs ' + esc(vs) + '">' + (r > 0 ? "▲" : r < 0 ? "▼" : "") + Math.abs(r) + "%</i>";
  }
  /* o: { accent, title, kind: "step"|"smooth"|"line"|"dash", pts [{v, label, long}] oldest first, fut (forecast count),
          avg, band [lo, hi, label], region [count, label], marks [idx], marksLabel, under (grey vals), lo ("auto"),
          big, sub, delta, vs, fmt } */
  function chartCard(o) {
    var card = el("section", "dz-chart");
    card.style.setProperty("--ac", o.accent);
    card.innerHTML = '<div class="dz-ch-top"><div class="dz-ch-big"><b></b><small><span></span></small></div><div class="dz-ch-h"></div></div><div class="dz-ch-plot"></div>';
    var plot = card.querySelector(".dz-ch-plot"), bigB = card.querySelector(".dz-ch-big b"), bigS = card.querySelector(".dz-ch-big small span"), hT = card.querySelector(".dz-ch-h");
    var fmt = o.fmt || function (v) { return num(v); }, pts = [];
    hT.textContent = o.title;
    /* what the band and the markers mean sits in a small key under the chart, not on top of the line (per dc, Dec 6) */
    if (o.band || o.marks) {
      card.insertAdjacentHTML("beforeend", '<div class="dz-ch-key">' + (o.band ? '<span><i class="dz-ch-sw"></i>' + esc(o.band[2]) + "</span>" : "") + (o.marks ? '<span><i class="dz-ch-tri"></i>' + esc(o.marksLabel) + "</span>" : "") + "</div>");
    }
    card.querySelector(".dz-ch-big small").insertAdjacentHTML("beforeend", deltaHtml(o.delta, o.vs));
    function big(i, animate) {
      var latest = i == null;
      if (latest) countTo(bigB, o.big, fmt, animate); else { cancelAnimationFrame(bigB._raf || 0); bigB.textContent = fmt(pts[i].v); bigB._v = pts[i].v; }
      bigS.textContent = latest ? o.sub : pts[i].long;
      card.classList.toggle("is-scrub", !latest);
    }
    function draw(animate) {
      var W = Math.round(plot.clientWidth) || 320, H = 120, R = 36, T = 20, B = H - 24, L = 0, PW = W - R - L;
      var n = o.pts.length, vals = o.pts.map(function (p) { return p.v; });
      var fut = o.fut ? forecast(vals, o.fut) : [];
      var slots = n + fut.length, step = PW / Math.max(1, slots - 1);
      var all = vals.concat(fut), hi = Math.max.apply(null, all.concat(o.band ? [o.band[1]] : [], o.avg != null ? [o.avg] : [], [0]));
      var lo = 0;
      if (o.lo === "auto") { var mn = Math.min.apply(null, all); lo = Math.max(0, Math.floor(mn - (hi - mn) * 0.35)); }
      var top = o.lo === "auto" ? Math.ceil(hi + Math.max(1, (hi - lo) * 0.15)) : niceCeil(hi * 1.08);
      if (top <= lo) top = lo + 1;
      var X = function (i) { return L + i * step; }, Y = function (v) { return B - (v - lo) / (top - lo) * (B - T); };
      plot.replaceChildren();
      var svg = sv("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, class: "dz-ch-svg", role: "img", "aria-label": o.title }, plot);
      var mid = lo + (top - lo) / 2;
      sv("line", { x1: L, x2: L + PW, y1: Y(top), y2: Y(top), class: "dz-ch-grid" }, svg);
      sv("line", { x1: L, x2: L + PW, y1: Y(mid), y2: Y(mid), class: "dz-ch-grid" }, svg);
      sv("line", { x1: L, x2: L + PW, y1: B, y2: B, class: "dz-ch-floor" }, svg);
      var used = [];
      var lab = function (y, t, cls) { if (used.some(function (u) { return Math.abs(u - y) < 14; })) return; used.push(y); var e = sv("text", { x: W - 2, y: y + 5, class: "dz-ch-ax" + (cls ? " " + cls : ""), "text-anchor": "end" }, svg); e.textContent = t; };
      lab(Y(top), short(top)); lab(B, short(lo));
      o.avg == null && !o.band && lab(Y(mid), short(mid));
      var deco = sv("g", { class: "dz-ch-deco" }, svg);
      if (o.band) {
        sv("rect", { x: L, y: Y(o.band[1]), width: PW, height: Math.max(1, Y(o.band[0]) - Y(o.band[1])), class: "dz-ch-band" }, deco);
        lab(Y((o.band[0] + o.band[1]) / 2), short((o.band[0] + o.band[1]) / 2));
      }
      if (o.region && n > o.region[0]) {
        var rx = X(n - o.region[0] - 0.5);
        sv("rect", { x: rx, y: Y(top), width: X(n - 1) - rx, height: B - Y(top), class: "dz-ch-region" }, deco);
        var rl = sv("text", { x: rx + (X(n - 1) - rx) / 2, y: Y(mid) + 16, class: "dz-ch-acl", "text-anchor": "middle" }, deco); rl.textContent = o.region[1];
      }
      if (o.avg != null) {
        sv("line", { x1: L, x2: L + PW, y1: Y(o.avg), y2: Y(o.avg), class: "dz-ch-avg" }, deco);
        lab(Y(o.avg), "avg", "is-avg");
      }
      if (o.under) {
        var um = Math.max.apply(null, o.under.concat([1])), UY = function (v) { return B - v / um * (B - T) * 0.55; }, ud = "";
        o.under.forEach(function (v, i) { var x0 = i ? X(i - 0.5) : X(0), x1 = i === n - 1 ? X(i) : X(i + 0.5); ud += (i ? "L" : "M") + x0 + " " + UY(v) + "L" + x1 + " " + UY(v); });
        sv("path", { d: ud, class: "dz-ch-under" }, deco);
      }
      pts = o.pts.map(function (p, i) { return { x: X(i), y: Y(p.v), v: p.v, long: p.long }; });
      var futPts = fut.map(function (v, i) { return { x: X(n + i), y: Y(v), v: v }; });
      function path(p, kind) {
        if (!p.length) return "";
        if (kind === "step") {
          var d = "M" + p[0].x + " " + p[0].y;
          for (var i = 1; i < p.length; i++) { var mx = (p[i - 1].x + p[i].x) / 2; d += "H" + mx + "V" + p[i].y; }
          return d + "H" + p[p.length - 1].x;
        }
        if (kind === "smooth") {
          var s = "M" + p[0].x + " " + p[0].y;
          for (var j = 0; j < p.length - 1; j++) {
            var p0 = p[j - 1] || p[j], p1 = p[j], p2 = p[j + 1], p3 = p[j + 2] || p2;
            var c1y = p1.y + (p2.y - p0.y) / 6, c2y = p2.y - (p3.y - p1.y) / 6, ylo = Math.min(p1.y, p2.y), yhi = Math.max(p1.y, p2.y);
            c1y = Math.max(ylo, Math.min(yhi, c1y)); c2y = Math.max(ylo, Math.min(yhi, c2y));
            s += "C" + (p1.x + (p2.x - p0.x) / 6) + " " + c1y + " " + (p2.x - (p3.x - p1.x) / 6) + " " + c2y + " " + p2.x + " " + p2.y;
          }
          return s;
        }
        return p.map(function (q, i) { return (i ? "L" : "M") + q.x + " " + q.y; }).join("");
      }
      var kind = o.kind === "dash" ? "line" : o.kind, line = path(pts, kind);
      var fill = o.kind !== "dash" && o.kind !== "line" ? sv("path", { d: line + "L" + pts[n - 1].x + " " + B + "L" + pts[0].x + " " + B + "Z", class: "dz-ch-fill" }, svg) : null;
      var stroke = sv("path", { d: line, class: "dz-ch-line" + (o.kind === "dash" ? " is-dash" : "") }, svg);
      var futP = futPts.length ? sv("path", { d: path([pts[n - 1]].concat(futPts), kind), class: "dz-ch-fut" }, svg) : null;
      var marks = sv("g", {}, svg);
      (o.marks || []).forEach(function (i) {
        sv("path", { d: "M" + (X(i) - 6) + " " + B + "L" + X(i) + " " + (B - 10) + "L" + (X(i) + 6) + " " + B + "Z", class: "dz-ch-mark" }, marks);
      });
      var peakG = sv("g", {}, svg);
      if (pts.length > 2) {
        var pk = 0; pts.forEach(function (q, i) { q.v > pts[pk].v && (pk = i); });
        if (pk < pts.length - 2 && pts[pk].v > 0 && o.kind !== "dash") {
          sv("circle", { cx: pts[pk].x, cy: pts[pk].y, r: 5, class: "dz-ch-peak" }, peakG);
          var pl = sv("text", { x: Math.max(14, pts[pk].x), y: pts[pk].y - 11, class: "dz-ch-pv", "text-anchor": "middle" }, peakG); pl.textContent = short(pts[pk].v);
        }
      }
      var nowG = sv("g", { class: "dz-ch-now" }, svg);
      sv("line", { y1: T - 8, y2: B, class: "dz-ch-nowl" }, nowG);
      var halo = sv("circle", { r: 13, class: "dz-ch-halo" }, nowG), dot = sv("circle", { r: 6, class: "dz-ch-dot" }, nowG);
      var nl = sv("text", { class: "dz-ch-pv", "text-anchor": "middle" }, nowG);
      /* x labels: about five, the latest last and brightest */
      var every = Math.max(1, Math.ceil(n / 5));
      for (var k = n - 1; k >= 0; k -= every) {
        if (k !== n - 1 && X(n - 1) - X(k) < 34) continue;
        var edge = k !== n - 1 && X(k) < 24;
        var t = sv("text", { x: k === n - 1 ? Math.min(X(k) + 10, L + PW + 4) : edge ? 0 : X(k), y: H - 6, class: "dz-ch-ax" + (k === n - 1 ? " is-now" : ""), "text-anchor": k === n - 1 ? "end" : edge ? "start" : "middle" }, svg);
        t.textContent = o.pts[k].label;
      }
      function place(i, scrub) {
        var q = pts[i];
        nowG.setAttribute("transform", "translate(" + q.x + " 0)");
        halo.setAttribute("cy", q.y); dot.setAttribute("cy", q.y);
        nl.setAttribute("y", q.y - 20); nl.setAttribute("x", Math.max(14 - q.x, Math.min(0, L + PW - 8 - q.x)));
        nl.textContent = scrub ? short(q.v) : "";
        big(scrub ? i : null, !scrub && animate);
      }
      place(n - 1, !1);
      var back = 0;
      function idx(e) {
        var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width);
        return Math.max(0, Math.min(n - 1, Math.round((x - L) / step)));
      }
      svg.addEventListener("pointerdown", function (e) { clearTimeout(back); svg.setPointerCapture && svg.setPointerCapture(e.pointerId); place(idx(e), !0); });
      svg.addEventListener("pointermove", function (e) { if (e.buttons || e.pointerType === "touch") { clearTimeout(back); place(idx(e), !0); } });
      var settle = function () { clearTimeout(back); back = setTimeout(function () { animate = !1; place(n - 1, !1); }, 1400); };
      svg.addEventListener("pointerup", settle); svg.addEventListener("pointercancel", settle); svg.addEventListener("pointerleave", settle);
      /* draw-in: the line traces left to right, the fill and markers fade up behind it, the dot lands last */
      if (animate && !still() && stroke.getTotalLength && stroke.animate) {
        var len = stroke.getTotalLength(), dash = o.kind === "dash";
        if (!dash) {
          stroke.style.strokeDasharray = len; stroke.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 900, easing: EASE, fill: "backwards" })
            .onfinish = function () { stroke.style.strokeDasharray = ""; };
        } else {
          stroke.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 900, easing: EASE, fill: "backwards" });
        }
        fill && fill.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 250, easing: "ease-out", fill: "backwards" });
        [deco, marks, peakG].forEach(function (g, j) { g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 350 + j * 80, easing: "ease-out", fill: "backwards" }); });
        futP && futP.animate([{ opacity: 0 }, { opacity: 0.75 }], { duration: 400, delay: 850, easing: "ease-out", fill: "backwards" });
        nowG.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 800, easing: "ease-out", fill: "backwards" });
        dot.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 450, delay: 800, easing: "cubic-bezier(.3,1.25,.4,1)", fill: "backwards" });
      }
    }
    card._draw = draw;
    return card;
  }

  /* ---------- Ranges ---------- */
  var RANGES = [["24h", "24H", "the 24 hours before"], ["7d", "Week", "the week before"], ["30d", "Month", "the 30 days before"], ["1y", "Year", "the year before"], ["all", "All", ""]];
  var RANGE_SUB = { "24h": "24 hours", "7d": "7 days", "30d": "30 days", "1y": "12 months", all: "all time" };
  var MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dlong(ds) { var d = new Date(ds + "T12:00:00Z"); return MO[d.getUTCMonth()] + " " + d.getUTCDate() + (d.getUTCFullYear() !== new Date().getUTCFullYear() ? ", " + d.getUTCFullYear() : ""); }
  function hourLabel(h) { return (h % 12 || 12) + (h < 12 ? "am" : "pm"); }
  var F = ["views", "visitors", "messages", "newUsers", "active", "forumPosts", "revenue", "orders"];
  function zero() { var o = {}; F.forEach(function (f) { o[f] = 0; }); return o; }
  function addTo(o, d) { F.forEach(function (f) { o[f] += Number(d[f]) || 0; }); o.n = (o.n || 0) + 1; return o; }
  /* the stats for a range as buckets, oldest first: hours (24H), days (Week, Month, short All), weeks (Year), months (long All) */
  function series(s, range) {
    var days = (s && s.days || []).slice(), served = s && s.range;
    var out = { pts: [], unit: "day", cur: zero(), prev: null, note: "" };
    if (range === "24h" && s && Array.isArray(s.hours) && s.hours.length) {
      out.unit = "hour";
      s.hours.slice().reverse().forEach(function (h) {
        var d = new Date(h.t), b = addTo(zero(), h);
        b.label = hourLabel(d.getHours()); b.long = hourLabel(d.getHours()) + ", " + dlong(d.toISOString().slice(0, 10));
        out.pts.push(b); addTo(out.cur, h);
      });
      out.pts[out.pts.length - 1].label = "Now";
      out.prev = s.prev || null;
      s.hoursSince && Date.parse(s.hoursSince) > Date.now() - 864e5 && (out.note = "Hourly numbers started " + ago(Date.parse(s.hoursSince)) + " ago.");
      return out;
    }
    var want = range === "24h" ? 7 : range === "7d" ? 7 : range === "30d" ? 30 : range === "1y" ? 365 : days.length;
    if (range === "24h") out.note = "The 24-hour view starts after the next server update. Showing this week.";
    else if (range !== "all" && served !== range && days.length < want) out.note = "Longer history arrives with the next server update. Showing " + days.length + " days.";
    var cur = days.slice(0, want), prev = served === range ? null : days.slice(want, want * 2);
    cur.forEach(function (d) { addTo(out.cur, d); });
    out.prev = served === range ? s.prev : prev && prev.length === want ? prev.reduce(addTo, zero()) : null;
    var asc = cur.slice().reverse();
    var by = range === "1y" && asc.length > 60 ? "week" : range === "all" && asc.length > 180 ? "month" : range === "all" && asc.length > 60 ? "week" : "day";
    out.unit = by;
    if (by === "day") {
      asc.forEach(function (d, i) { var b = addTo(zero(), d); b.label = i === asc.length - 1 ? "Today" : String(new Date(d.date + "T12:00:00Z").getUTCDate()); b.long = dlong(d.date); b.date = d.date; out.pts.push(b); });
      if (asc.length > 7) out.pts.forEach(function (b, i) { i === 0 && (b.label = dlong(b.date).replace(/, \d+$/, "")); });
      return out;
    }
    var cur2 = null, key = null;
    asc.forEach(function (d) {
      var dt = new Date(d.date + "T12:00:00Z"), k;
      if (by === "week") { var mon = new Date(dt); mon.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7)); k = mon.toISOString().slice(0, 10); }
      else k = d.date.slice(0, 7);
      if (k !== key) { cur2 && out.pts.push(cur2); key = k; cur2 = zero(); cur2.date = k; }
      addTo(cur2, d);
    });
    cur2 && out.pts.push(cur2);
    var full = by === "week" ? 7 : 28;
    out.pts.length > 3 && out.pts[0].n < full && out.pts.shift();
    out.perDay = !0;
    out.pts.forEach(function (b, i) {
      if (by === "week") { b.label = MO[+b.date.slice(5, 7) - 1]; b.long = "Week of " + dlong(b.date); }
      else { b.label = MO[+b.date.slice(5, 7) - 1] + (b.date.slice(5, 7) === "01" || i === 0 ? " ’" + b.date.slice(2, 4) : ""); b.long = MO[+b.date.slice(5, 7) - 1] + " " + b.date.slice(0, 4); }
    });
    out.pts[out.pts.length - 1].label = by === "week" ? "This wk" : "Now";
    return out;
  }
  function chg(cur, prev) { return prev > 0 ? (cur - prev) * 100 / prev : null; }

  /* builds the chart cards for one range */
  function paintCharts(box, s, range, animate) {
    var se = series(s, range), P = se.pts, n = P.length;
    if (n < 2) { box.replaceChildren(); return; }
    /* week and month buckets plot a day's average, so this week or month (still partial) sits fairly beside full ones */
    var col = function (k) { return P.map(function (b) { return { v: se.perDay ? (b[k] || 0) / Math.max(1, b.n) : b[k] || 0, label: b.label, long: se.perDay ? b.long + " · a day" : b.long }; }); };
    var sum = function (k) { return se.cur[k] || 0; }, prev = se.prev || {}, vs = (RANGES.filter(function (r) { return r[0] === range; })[0] || [])[2] || "";
    var unitWord = se.unit === "hour" ? "an hour" : "a day";
    var mean = function (k) { var c = col(k); return c.length ? c.reduce(function (a, q) { return a + q.v; }, 0) / c.length : 0; };
    var dayFut = se.unit === "day" && (range === "7d" || range === "30d") ? Math.min(4, Math.max(2, Math.round(n / 7))) : 0;
    var members = Number(s && s.summary && s.summary.members) || 0, cum = [], m = members;
    for (var i = n - 1; i >= 0; i--) { cum[i] = { v: m, label: P[i].label, long: P[i].long }; m -= P[i].newUsers || 0; }
    var msgs = col("messages"), srt = msgs.slice(0, -1).map(function (q) { return q.v; }).sort(function (a, b) { return a - b; });
    var marks = []; P.forEach(function (b, j) { b.forumPosts > 0 && marks.push(j); });
    var recentN = se.unit === "hour" ? 6 : se.unit === "day" ? Math.min(7, Math.floor(n / 2)) : Math.min(4, Math.floor(n / 2));
    var recentNew = P.slice(-recentN).reduce(function (a, b) { return a + (b.newUsers || 0); }, 0);
    var recentWord = se.unit === "hour" ? "6h" : se.unit === "day" ? (recentN === 7 ? "this week" : recentN + "d") : se.unit === "week" ? recentN + " wks" : recentN + " mo";
    var cards = [
      chartCard({ accent: "#ff7a45", title: "Visitors", kind: "step", pts: col("visitors"), fut: dayFut, avg: mean("visitors"), big: sum("visitors"), sub: RANGE_SUB[range], delta: chg(sum("visitors"), prev.visitors), vs: vs }),
      chartCard({ accent: "#ffc542", title: "Active", kind: "smooth", pts: col("active"), fut: dayFut, big: se.unit === "hour" ? sum("active") : mean("active"), sub: se.unit === "hour" ? "members · 24 hours" : "members " + unitWord + ", on average", delta: chg(sum("active"), prev.active), vs: vs, fmt: function (v) { return se.unit === "hour" || v >= 100 ? num(v) : (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, ""); } }),
      chartCard({ accent: "#ff7fc8", title: "Members", kind: "dash", pts: cum, under: P.map(function (b) { return b.newUsers || 0; }), lo: "auto", region: recentNew ? [recentN, "+" + recentNew + " " + recentWord] : null, big: sum("newUsers"), sub: "new · " + RANGE_SUB[range], delta: chg(sum("newUsers"), prev.newUsers), vs: vs, fmt: function (v) { return (v > 0 ? "+" : "") + num(v); } }),
      chartCard({ accent: "#c4f25a", title: "Messages", kind: "line", pts: msgs, band: srt.length > 3 ? [pct(srt, 0.25), pct(srt, 0.75), "usual range"] : null, marks: marks.length ? marks : null, marksLabel: "Globe posts", big: sum("messages"), sub: RANGE_SUB[range], delta: chg(sum("messages"), prev.messages), vs: vs })
    ];
    if (s.shop && s.shop.connected) {
      cards.push(chartCard({ accent: "#5ac8fa", title: "Revenue", kind: "step", pts: col("revenue"), avg: mean("revenue"), big: sum("revenue"), sub: num(sum("orders")) + " orders · " + RANGE_SUB[range], delta: chg(sum("revenue"), prev.revenue), vs: vs, fmt: function (v) { return money(v, s.shop.currency); } }));
    }
    var kids = cards.slice();
    se.note && kids.unshift(el("p", "dz-note", esc(se.note)));
    box.replaceChildren.apply(box, kids);
    var redraw = function (a) { cards.forEach(function (c) { c.isConnected && c._draw(a); }); };
    /* each chart draws itself in as it scrolls into view (per dc, Dec 6: animated), not all at once off screen */
    box._io && box._io.disconnect();
    requestAnimationFrame(function () {
      if (!animate || still() || !window.IntersectionObserver) return redraw(animate);
      redraw(!1);
      cards.forEach(function (c) { c.classList.add("is-wait"); });
      box._io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          box._io.unobserve(e.target); e.target.classList.remove("is-wait");
          e.target.isConnected && e.target._draw(!0);
        });
      }, { rootMargin: "0px 0px -12% 0px" });
      cards.forEach(function (c) { box._io.observe(c); });
    });
    box._ro && box._ro.disconnect();
    if (window.ResizeObserver) { var lw = box.clientWidth; box._ro = new ResizeObserver(function () { var w = box.clientWidth; w && w !== lw && (lw = w, redraw(!1)); }); box._ro.observe(box); }
  }
  /* "Where members are" and "Powers": compact bar lists (right now, not per range) */
  function flag(cc) { return /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint.apply(null, cc.split("").map(function (c) { return 127397 + c.charCodeAt(0); })) : "🌐"; }
  function ccName(cc) { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc) || cc; } catch (e) { return cc; } }
  function bars(rows, total, animate) {
    var list = el("div", "dz-bars");
    rows.forEach(function (r, i) {
      var w = total ? Math.max(4, Math.round(r[2] * 100 / total)) : 0;
      var row = el("div", "dz-bar", '<span class="dz-bar-l">' + r[0] + " " + esc(r[1]) + '</span><span class="dz-bar-t"><i style="width:' + w + '%"></i></span><b>' + num(r[2]) + "</b>");
      list.appendChild(row);
      var bar = row.querySelector(".dz-bar-t>i");
      animate && !still() && bar.animate && bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 80 * i, easing: EASE, fill: "backwards" });
    });
    return list;
  }
  function paintMore(box, s, animate) {
    box.replaceChildren();
    var mc = (s && s.summary && s.summary.memberCountries) || {}, keys = Object.keys(mc).sort(function (a, b) { return mc[b] - mc[a]; });
    if (keys.length) {
      var c = section("Where members are", "<small>" + num(keys.length) + (keys.length === 1 ? " country" : " countries") + "</small>");
      c.appendChild(bars(keys.slice(0, 5).map(function (k) { return [flag(k), ccName(k), mc[k]]; }), mc[keys[0]], animate));
      box.appendChild(c);
    }
    var f = s && s.features;
    if (f && f.owned) {
      var ok = Object.keys(f.owned).sort(function (a, b) { return f.owned[b] - f.owned[a]; });
      var p = section("Powers & Stars");
      /* two by two, big numbers that fit (per dc, Dec 6: "119k" ran out of its box) */
      var tile = function (v, l) { return "<span><b>" + v + "</b><small>" + l + "</small></span>"; };
      p.appendChild(el("div", "dz-mini", tile(short(f.stars), "Stars held") + tile(short(f.spentStars), "Stars spent") + tile(short(f.packs), "Packs bought") + tile(short(f.gifts), "Gifts sent")));
      ok.length && p.appendChild(bars(ok.slice(0, 5).map(function (k) {
        var ico = window.MPPowerIcon ? MPPowerIcon(k) : "";
        return ['<i class="dz-bar-ico">' + ico + "</i>", k.charAt(0).toUpperCase() + k.slice(1).replace(/[-_]/g, " "), f.owned[k]];
      }), f.owned[ok[0]], animate));
      box.appendChild(p);
    }
  }

  /* ---------- Overview ---------- */
  function section(title, extra) {
    var s = el("section", "dz-card");
    s.innerHTML = '<div class="dz-h"><span>' + esc(title) + "</span>" + (extra || "") + "</div>";
    return s;
  }
  function userRow(u, meta) {
    var r = el("div", "dz-row");
    var av = M().avatarNode ? M().avatarNode(u.username, u.avatar, "sm", u.hasAvatarImg ? u.avatarV : void 0) : el("span", "chat-avatar-wrap");
    r.appendChild(av);
    r.appendChild(el("span", "dz-row-main", "<b>" + esc(nm(u.username)) + "</b><small>" + esc(meta || "") + "</small>"));
    return r;
  }
  /* placeholder rows while a list loads: avatar disc + two bars, shimmering */
  function skel(n, cls) {
    var w = el("div", "dz-skel" + (cls ? " " + cls : ""));
    w.setAttribute("aria-hidden", "true");
    for (var i = 0; i < n; i++) w.appendChild(el("div", "dz-skel-row", '<i class="dz-skel-av"></i><span><i style="width:' + [46, 62, 38, 54, 42][i % 5] + '%"></i><i style="width:' + [28, 22, 34, 26, 30][i % 5] + '%"></i></span>'));
    return w;
  }
  function segment(items, sel, onPick, cls) {
    var seg = el("div", "dz-segc" + (cls ? " " + cls : ""));
    seg.setAttribute("role", "tablist");
    seg.style.setProperty("--n", items.length);
    var ind = el("span", "dz-segc-ind");
    seg.appendChild(ind);
    function mark(id, anim) {
      items.forEach(function (it, i) {
        var b = seg.children[i + 1], on = it[0] === id;
        b.classList.toggle("is-sel", on); b.setAttribute("aria-selected", String(on));
        on && (ind.style.transform = "translateX(" + i * 100 + "%)");
      });
      anim || (ind.style.transition = "none", ind.offsetWidth, ind.style.transition = "");
    }
    items.forEach(function (it) {
      var b = el("button", "dz-segc-b", it[3] || esc(it[1]));
      b.type = "button"; b.setAttribute("role", "tab"); it[3] && b.setAttribute("aria-label", it[1]);
      b.addEventListener("click", function () { mark(it[0], !0); onPick(it[0]); });
      seg.appendChild(b);
    });
    mark(sel, !1);
    seg._mark = mark;
    return seg;
  }
  function overview(pane, ctx) {
    /* the range switch: every chart and total below follows it */
    var rangeSeg = segment(RANGES, ctx.range, function (r) { ctx.setRange(r); }, "dz-range");
    /* headline: the numbers that are "now", once */
    var head = el("section", "dz-card dz-head");
    head.innerHTML = '<div class="dz-kpis"><div><small>Members</small><b data-k="members">–</b></div><div><small>VIP</small><b data-k="vip">–</b></div><div><small><i class="dz-dot"></i>Online</small><b data-k="online">–</b></div></div><div class="dz-status"></div>';
    var top = head.querySelector(".dz-status");
    var chatB = btn("Chat …", "dz-chip");
    var fmB = btn("FM …", "dz-chip");
    top.append(chatB, fmB);
    /* the "now" box first, then the range switch right above the charts it drives (per dc, Dec 6b) */
    pane.appendChild(head);
    pane.appendChild(rangeSeg);
    var charts = el("div", "dz-charts"), more = el("div", "dz-more");
    pane.append(charts, more);
    var painted = {};
    ctx.paint = function (s, range, animate) {
      if (!s) { charts.replaceChildren(skel(0, "dz-skel-chart"), skel(0, "dz-skel-chart")); return; }
      var sm = s.summary || {}, on = typeof window.MPOnlineCount === "number" ? window.MPOnlineCount : sm.online || 0;
      countTo(head.querySelector('[data-k="members"]'), sm.members || 0, num, animate);
      countTo(head.querySelector('[data-k="vip"]'), sm.vip || 0, num, animate);
      countTo(head.querySelector('[data-k="online"]'), on, num, animate);
      head.querySelector(".dz-dot").classList.toggle("is-on", on > 0);
      paintCharts(charts, s, range || ctx.range, animate);
      if (!painted.more || animate) { painted.more = 1; paintMore(more, s, animate); }
    };
    ctx.paint(ctx.stats, ctx.range, !0);
    var status = el("p", "pow-status"); status.setAttribute("role", "status");
    pane.appendChild(status);
    function paintChat(p) { chatB.textContent = p ? "Chat paused" : "Chat open"; chatB.classList.toggle("is-warn", !!p); chatB.setAttribute("aria-pressed", String(!!p)); }
    paintChat(M().isPaused ? M().isPaused() : !1);
    chatB.addEventListener("click", function () {
      var p = M().isPaused ? M().isPaused() : !1;
      run(chatB, status, function () { return api(p ? "/api/chat/unpause" : "/api/chat/pause", { method: "POST", body: {} }); },
        p ? "Chat resumed." : "Chat paused.", function (j) { M().setPaused && M().setPaused(!!j.paused); paintChat(!!j.paused); });
    });
    api("/api/fm/state").then(function (j) {
      var f = j && j.fm;
      fmB.textContent = !f ? "FM off" : f.live ? (f.paused ? "FM paused" : "FM live · " + num(f.listeners)) : "FM off";
      fmB.classList.toggle("is-on", !!(f && f.live && !f.paused));
    }).catch(function () { fmB.textContent = "FM"; });
    fmB.addEventListener("click", function () { ctx.go("fm"); });

    var recent = section("New members", '<button type="button" class="dz-link">All</button>');
    recent.querySelector(".dz-link").onclick = function () { ctx.go("people"); };
    var rl = el("div", "dz-list");
    rl.appendChild(skel(3));
    recent.appendChild(rl);
    pane.appendChild(recent);
    api("/api/users/recent").then(function (j) {
      var kids = [];
      (j && j.users || []).slice(0, 5).forEach(function (u) {
        var r = userRow(u, "joined " + ago(u.createdAt) + (u.points ? " · ★ " + num(u.points) : ""));
        r.classList.add("is-tap"); r.tabIndex = 0;
        r.onclick = function () { ctx.go("people", u.username); };
        kids.push(r);
      });
      rl.replaceChildren.apply(rl, kids);
      fadeIn(kids);
      kids.length || (rl.innerHTML = '<p class="pow-note">No members yet.</p>');
    }).catch(function () { rl.innerHTML = '<p class="pow-note">Couldn’t load.</p>'; });

    /* Orders + preorders (needs Worker /api/admin/orders; hidden until it's live) */
    var ord = section("Orders");
    ord.hidden = !0;
    pane.appendChild(ord);
    api("/api/admin/orders").then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.orders)) return;
      var t = j.totals || {};
      ord.querySelector(".dz-h").insertAdjacentHTML("beforeend", "<small>" + num(t.paid) + " paid" + (t.refunded ? " · " + num(t.refunded) + " refunded" : "") + "</small>");
      var list = el("div", "dz-list");
      j.orders.slice(0, 6).forEach(function (o) {
        var what = o.item || (o.items || []).map(function (i) { return (i.qty > 1 ? i.qty + "× " : "") + (i.title || i.name || "Item"); }).join(", ") || "Order";
        var ship = o.address || (o.ship ? [o.ship.name, o.ship.line1, o.ship.city, o.ship.region, o.ship.postal, o.ship.country].filter(Boolean).join(", ") : "");
        var amt = o.total && o.total.amount != null ? money(Number(o.total.amount), o.total.currency) : "";
        var r = el("details", "dz-order" + (o.status === "refunded" ? " is-refunded" : ""));
        r.innerHTML = '<summary><span class="dz-row-main"><b>' + esc(what) + "</b><small>" + esc((o.kind === "preorder" ? "Preorder" : "Order") + " · " + ago(o.createdAt) + (o.username ? " · " + at(o.username) : "") + (o.status === "refunded" ? " · refunded" : "")) +
          '</small></span><span class="dz-amt">' + esc(amt) + "</span></summary>" + '<p class="dz-ship">' + esc(ship || "No shipping address on file.") + "</p>";
        list.appendChild(r);
      });
      list.children.length || (list.innerHTML = '<p class="pow-note">No orders yet.</p>');
      ord.appendChild(list);
      ord.hidden = !1;
    }).catch(function () {});

    /* Recent admin activity (needs Worker /api/admin/log) */
    var log = section("Recent activity");
    log.hidden = !0;
    pane.appendChild(log);
    api("/api/admin/log").then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.entries) || !j.entries.length) return;
      var list = el("div", "dz-list dz-log");
      j.entries.slice(0, 8).forEach(function (e) {
        var who = e.by && e.by !== "owner-secret" ? at(e.by) : e.by || "";
        var what = String(e.action || "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
        list.appendChild(el("div", "dz-log-row", "<span>" + esc(what + (e.target ? " " + at(e.target) : "")) + "</span><small>" + esc((who ? who + " · " : "") + ago(e.ts)) + "</small>"));
      });
      log.appendChild(list);
      log.hidden = !1;
    }).catch(function () {});
  }
  /* rows that arrive after a skeleton fade up in a short stagger */
  function fadeIn(nodes) {
    if (still()) return;
    nodes.forEach(function (n, i) { n.animate && n.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: Math.min(i, 8) * 35, easing: EASE, fill: "backwards" }); });
  }

  /* ---------- People ---------- */
  /* Member controls, shared by the dashboard People bubble and the profile Manage view (per dc, t636u).
     o: { cats (owner-only categories; fetched when omitted), noOpen, changed(), renamed(v), removed() } */
  function userActions(u, o) {
    o = o || {};
    var p = el("div", "dz-acts"), st = el("p", "pow-status");
    st.setAttribute("role", "status");
    var name = function () { return encodeURIComponent(nm(u.username)); };
    /* Stars */
    var sr = el("div", "dz-line");
    sr.appendChild(el("span", "dz-line-l", "Stars"));
    var amt = el("input", "dz-in dz-in-num");
    amt.type = "number"; amt.inputMode = "numeric"; amt.min = "1"; amt.max = "1000"; amt.value = "10"; amt.setAttribute("aria-label", "Stars amount");
    function stars(sign) {
      return function (e) {
        var n = Math.max(1, Math.min(1e3, Math.round(Number(amt.value) || 0)));
        run(e.currentTarget, st, function () { return api("/api/user/stars", { method: "POST", body: { username: u.username, delta: sign * n } }); },
          function (j) { return at(u.username) + " now has \u2605 " + num(j.points) + "."; }, function (j) { u.points = j.points; o.changed && o.changed(); });
      };
    }
    sr.append(amt, btn("Remove", "", stars(-1)), btn("Add", "is-primary", stars(1)));
    p.appendChild(sr);
    /* Rename */
    var rr = el("div", "dz-line");
    rr.appendChild(el("span", "dz-line-l", "Name"));
    var rn = el("input", "dz-in");
    rn.value = nm(u.username); rn.autocapitalize = "none"; rn.autocomplete = "off"; rn.spellcheck = !1; rn.setAttribute("aria-label", "New username");
    rn.addEventListener("input", function () { var v = rn.value.toLowerCase(); v !== rn.value && (rn.value = v); });
    rr.append(rn, btn("Rename", "", function (e) {
      var v = nm(rn.value.trim());
      if (!v || v === nm(u.username)) return;
      run(e.currentTarget, st, function () { return api("/api/user/" + name() + "/rename", { method: "POST", body: { newUsername: v } }); },
        "Renamed to @" + v + ".", function () { u.username = v; o.renamed && o.renamed(v); });
    }));
    p.appendChild(rr);
    /* Main actions */
    var g = el("div", "dz-grid"), dg = el("div", "dz-grid dz-danger");
    /* per dc (t648u): Open profile closes the dashboard and opens the nav pill profile view */
    o.noOpen || g.appendChild(btn("Open profile", "", function () { M().closeMsgPopup && M().closeMsgPopup(); M().openUserSheet && M().openUserSheet(u.username, null); }));
    g.appendChild(btn(u.member ? "Remove VIP" : "Make VIP", "", function (e) {
      var b = e.currentTarget, mk = !u.member;
      b.classList.toggle("is-gold", mk); /* per dc (t648u): Make VIP arms gold, not red */
      twoTap(b, mk ? "Tap again to give VIP" : "Tap again to remove VIP", function () {
        run(b, st, function () { return api("/api/user/" + name() + "/member", { method: "POST", body: { member: mk, amount: null } }); },
          mk ? "VIP on." : "VIP removed.", function (j) { u.member = !!j.member; o.changed && o.changed(); });
      });
    }));
    dg.appendChild(btn(u.banned ? "Unban" : "Ban", u.banned ? "" : "is-danger", function (e) {
      var b = e.currentTarget, ban = !u.banned;
      twoTap(b, ban ? "Tap again to ban" : "Tap again to unban", function () {
        run(b, st, function () { return api("/api/ban", { method: "POST", body: { username: u.username, banned: ban } }); },
          ban ? "Banned." : "Unbanned.", function () { u.banned = ban; o.changed && o.changed(); });
      });
    }));
    dg.appendChild(btn("Clear messages", "is-danger", function (e) {
      var b = e.currentTarget;
      twoTap(b, "Tap again to clear", function () {
        run(b, st, function () { return api("/api/user/" + name() + "/clear-messages", { method: "POST", body: {} }); },
          function (j) { return "Removed " + num(j.removed) + " messages."; });
      });
    }));
    dg.appendChild(btn("Clear Globe posts", "is-danger", function (e) {
      var b = e.currentTarget;
      twoTap(b, "Tap again to clear", function () {
        run(b, st, function () { return api("/api/user/" + name() + "/clear-forum", { method: "POST", body: {} }); },
          function (j) { return "Removed " + num(j.threadsRemoved) + " posts and " + num(j.repliesRemoved) + " replies."; });
      });
    }));
    dg.appendChild(btn("Delete account", "is-danger", function (e) {
      var b = e.currentTarget;
      twoTap(b, "Tap again to delete", function () {
        run(b, st, function () { return api("/api/user/" + name(), { method: "DELETE" }); },
          "Deleted.", function () { o.removed && o.removed(); });
      });
    }));
    p.appendChild(g);
    /* Private categories */
    function access(cats) {
      if (!cats.length) return;
      var ca = el("div", "dz-line dz-wrap");
      ca.appendChild(el("span", "dz-line-l", "Access"));
      cats.forEach(function (c) {
        var has = (u.catAccess || []).indexOf(c.id) >= 0;
        var b = btn(c.name, "dz-chip" + (has ? " is-sel" : ""), function () {
          var give = (u.catAccess || []).indexOf(c.id) < 0;
          run(b, st, function () { return api("/api/forum/category-access", { method: "POST", body: { username: u.username, categoryId: c.id, access: give } }); },
            function (j) { return (j.access ? "Can now see " : "Can no longer see ") + c.name; },
            function (j) {
              u.catAccess = (u.catAccess || []).filter(function (x) { return x !== c.id; });
              j.access && u.catAccess.push(c.id);
              b.classList.toggle("is-sel", !!j.access); b.setAttribute("aria-pressed", String(!!j.access));
            });
        });
        b.setAttribute("aria-pressed", String(has));
        ca.appendChild(b);
      });
      dg.before(ca);
    }
    p.appendChild(dg);
    p.appendChild(st);
    if (o.cats) access(o.cats);
    else {
      /* profile Manage view: categories (and this member's access, when the profile lacks it) come from the dashboard endpoints */
      Promise.all([api("/api/forum/categories"), u.catAccess ? null : api("/api/users").catch(function () { return null; })]).then(function (r) {
        var me = r[1] && (r[1].users || []).filter(function (x) { return nm(x.username) === nm(u.username); })[0];
        me && (u.catAccess = me.catAccess || []);
        access(((r[0] && r[0].categories) || []).filter(function (c) { return c.ownerOnly; }));
      }).catch(function () {});
    }
    return p;
  }

  function people(pane, ctx) {
    var bar = el("div", "dz-search");
    var q = el("input", "dz-in");
    q.type = "search"; q.placeholder = "Search members"; q.setAttribute("aria-label", "Search members");
    q.autocapitalize = "none"; q.autocomplete = "off"; q.spellcheck = !1;
    bar.appendChild(q);
    pane.appendChild(bar);
    var F = "all";
    pane.appendChild(segment([["all", "All"], ["vip", "VIP"], ["banned", "Banned"]], F, function (v) { F = v; draw(); }, "dz-range"));
    var count = el("div", "dz-count");
    var list = el("div", "dz-people");
    list.appendChild(skel(6, "dz-skel-people"));
    pane.append(count, list);
    var users = [], cats = [], open = null, drawn = !1;
    function load() {
      return Promise.all([api("/api/users"), api("/api/forum/categories").catch(function () { return null; })]).then(function (r) {
        users = (r[0] && r[0].users) || [];
        cats = ((r[1] && r[1].categories) || []).filter(function (c) { return c.ownerOnly; });
        draw();
      }).catch(function () { list.innerHTML = '<p class="pow-note">Couldn\u2019t load members.</p>'; });
    }
    function draw() {
      var s = nm(q.value.trim());
      var shown = users.filter(function (u) {
        return (!s || nm(u.username).indexOf(s) >= 0) && (F === "all" || (F === "vip" ? u.member : u.banned));
      });
      count.textContent = num(shown.length) + (shown.length === 1 ? " member" : " members") + (s || F !== "all" ? " of " + num(users.length) : "");
      var first = !drawn; drawn = !0;
      list.replaceChildren();
      var rows = shown.slice(0, 80).map(function (u) { var r = row(u); list.appendChild(r); return r; });
      first && fadeIn(rows);
      shown.length || (list.innerHTML = '<p class="pow-note">No one matches.</p>');
      shown.length > 80 && list.appendChild(el("p", "pow-note", "Showing 80. Search to narrow it down."));
    }
    function row(u) {
      var wrap = el("div", "dz-person" + (open === nm(u.username) ? " is-open" : ""));
      var head = userRow(u, (u.points ? "\u2605 " + num(u.points) + " \u00b7 " : "") + "joined " + ago(u.createdAt));
      head.classList.add("is-tap");
      head.tabIndex = 0;
      head.setAttribute("role", "button");
      head.setAttribute("aria-expanded", String(open === nm(u.username)));
      var tags = el("span", "dz-tags");
      u.member && tags.appendChild(el("span", "dz-tag", "VIP"));
      u.banned && tags.appendChild(el("span", "dz-tag is-warn", "Banned"));
      head.appendChild(tags);
      function toggle() {
        var me = nm(u.username), was = open === me;
        list.querySelectorAll(".dz-person.is-open").forEach(collapse);
        open = was ? null : me;
        if (!was) {
          wrap.classList.add("is-open"); head.setAttribute("aria-expanded", "true");
          var box = el("div", "dz-acts-box");
          box.appendChild(actions(u));
          wrap.appendChild(box);
          morph(box, !0);
        }
      }
      head.addEventListener("click", toggle);
      head.addEventListener("keydown", function (e) { (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle()); });
      wrap.appendChild(head);
      if (open === nm(u.username)) { var box = el("div", "dz-acts-box"); box.appendChild(actions(u)); wrap.appendChild(box); }
      return wrap;
    }
    /* Bubble dropdown morph (per dc): height 0 <-> content with a fade; instant under reduced motion. */
    var EASE = "cubic-bezier(.32,.72,0,1)";
    function still() { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }
    function morph(box, opening, done) {
      if (still() || !box.animate) return void (done && done());
      var h = box.scrollHeight;
      box.style.overflow = "hidden";
      var a = box.animate(opening ? [{ height: "0px", opacity: 0 }, { height: h + "px", opacity: 1 }] : [{ height: h + "px", opacity: 1 }, { height: "0px", opacity: 0 }],
        { duration: opening ? 280 : 220, easing: EASE });
      var inner = box.firstChild;
      opening && inner && inner.animate && inner.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 280, delay: 60, easing: "ease-out", fill: "backwards" });
      a.onfinish = a.oncancel = function () { box.style.overflow = ""; done && done(); };
    }
    function collapse(w) {
      w.classList.remove("is-open");
      var hd = w.querySelector(".dz-row"); hd && hd.setAttribute("aria-expanded", "false");
      var box = w.querySelector(".dz-acts-box");
      box && morph(box, !1, function () { box.remove(); });
    }
    function actions(u) {
      return userActions(u, {
        cats: cats,
        changed: function () { setTimeout(draw, 700); },
        renamed: function (v) { open = v; setTimeout(draw, 900); },
        removed: function () { users = users.filter(function (x) { return x !== u; }); open = null; setTimeout(draw, 700); }
      });
    }
    q.addEventListener("input", draw);
    ctx.focusUser = function (u) { q.value = ""; open = nm(u); users.length && draw(); };
    return load();
  }

  /* ---------- Forum categories ---------- */
  var ACCESS = [["public", "Public"], ["members", "VIP only"], ["private", "Private"]];
  function forum(pane) {
    var card = section("Categories");
    var list = el("div", "dz-list dz-cats");
    list.appendChild(skel(4, "dz-skel-plain"));
    var st = el("p", "pow-status"); st.setAttribute("role", "status");
    var add = el("div", "dz-line");
    var nin = el("input", "dz-in"); nin.placeholder = "New category"; nin.setAttribute("aria-label", "New category name"); nin.maxLength = 40;
    var addB = btn("Add", "is-primary", function () {
      var v = nin.value.trim();
      v && run(addB, st, function () { return api("/api/forum/categories", { method: "POST", body: { name: v } }); }, "Added " + v + ".", function () { nin.value = ""; load(); });
    });
    nin.addEventListener("keydown", function (e) { e.key === "Enter" && addB.click(); });
    add.append(nin, addB);
    card.append(list, add, st);
    pane.appendChild(card);
    var cats = [];
    function save(before) {
      var order = cats.map(function (c) { return c.id; });
      return api("/api/forum/categories/reorder", { method: "POST", body: { order: order } }).then(function (j) {
        if (!j || !j.ok) throw new Error((j && j.error) || "Reorder failed");
        st.textContent = "Order saved.";
      }).catch(function (e) { cats = before; draw(); st.textContent = (e && e.message) || "Reorder failed"; });
    }
    function move(i, d) {
      var j = i + d;
      if (j < 0 || j >= cats.length) return;
      var before = cats.slice();
      var c = cats.splice(i, 1)[0]; cats.splice(j, 0, c);
      draw();
      var b = list.querySelector('[data-cat-id="' + CSS.escape(c.id) + '"] .dz-mv[data-d="' + d + '"]');
      b && !b.disabled && b.focus();
      save(before);
    }
    function draw() {
      list.replaceChildren();
      cats.forEach(function (c, i) {
        var r = el("div", "dz-cat");
        r.dataset.catId = c.id;
        var mv = el("span", "dz-mvs");
        [[-1, "Move up", "M6 15l6-6 6 6"], [1, "Move down", "M6 9l6 6 6-6"]].forEach(function (m) {
          var b = el("button", "dz-mv", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + m[2] + '"/></svg>');
          b.type = "button"; b.dataset.d = m[0]; b.setAttribute("aria-label", m[1] + ": " + c.name);
          b.disabled = (m[0] < 0 && i === 0) || (m[0] > 0 && i === cats.length - 1);
          b.onclick = function () { move(cats.indexOf(c), m[0]); };
          mv.appendChild(b);
        });
        var inp = el("input", "dz-in dz-cat-in");
        inp.value = c.name; inp.maxLength = 40; inp.setAttribute("aria-label", "Rename " + c.name);
        function rename() {
          var v = inp.value.trim();
          if (!v) return void (inp.value = c.name);
          v !== c.name && api("/api/forum/categories/" + encodeURIComponent(c.id), { method: "PUT", body: { name: v } }).then(function (j) {
            if (!j || !j.ok) throw new Error((j && j.error) || "Rename failed");
            c.name = v; st.textContent = "Renamed.";
          }).catch(function (e) { inp.value = c.name; st.textContent = e.message; });
        }
        inp.addEventListener("blur", rename);
        inp.addEventListener("keydown", function (e) { e.key === "Enter" && inp.blur(); });
        var mode = c.ownerOnly ? "private" : c.membersOnly ? "members" : "public";
        var acc = btn(ACCESS.filter(function (a) { return a[0] === mode; })[0][1], "dz-chip" + (mode !== "public" ? " is-sel" : ""), function () {
          var nx = ACCESS[(ACCESS.map(function (a) { return a[0]; }).indexOf(mode) + 1) % 3][0];
          run(acc, st, function () { return api("/api/forum/categories/" + encodeURIComponent(c.id), { method: "PUT", body: { ownerOnly: nx === "private", membersOnly: nx === "members" } }); },
            c.name + " is now " + ACCESS.filter(function (a) { return a[0] === nx; })[0][1].toLowerCase() + ".",
            function () { c.ownerOnly = nx === "private"; c.membersOnly = nx === "members"; draw(); });
        });
        acc.setAttribute("aria-label", "Who can see " + c.name);
        r.append(mv, inp, acc);
        if (c.id !== "general") {
          var del = el("button", "dz-mv dz-del", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" data-ph="skip" data-glass="dismiss" aria-hidden="true"><use href="#mp-ui-dismiss"/></svg>');
          del.type = "button"; del.setAttribute("aria-label", "Delete " + c.name);
          del.onclick = function () {
            twoTap(del, "Tap again to delete", function () {
              run(del, st, function () { return api("/api/forum/categories/" + encodeURIComponent(c.id), { method: "DELETE" }); }, "Deleted " + c.name + ".", load);
            });
          };
          r.appendChild(del);
        }
        list.appendChild(r);
      });
      cats.length || (list.innerHTML = '<p class="pow-note">No categories.</p>');
    }
    function load() {
      return api("/api/forum/categories").then(function (j) { cats = (j && j.categories) || []; draw(); })
        .catch(function () { list.innerHTML = '<p class="pow-note">Couldn\u2019t load categories.</p>'; });
    }
    return load();
  }

  /* ---------- Tools ---------- */
  function tools(pane) {
    /* Notification to everyone or one member */
    var nc = section("Yell");
    var tt = el("input", "dz-in"); tt.placeholder = "Title"; tt.maxLength = 100; tt.setAttribute("aria-label", "Notification title");
    var bd = el("textarea", "dz-in dz-ta"); bd.placeholder = "Message"; bd.maxLength = 200; bd.rows = 2; bd.setAttribute("aria-label", "Notification message");
    var to = el("input", "dz-in"); to.placeholder = "To: everyone, or a username"; to.autocapitalize = "none"; to.autocomplete = "off"; to.spellcheck = !1; to.setAttribute("aria-label", "Recipient");
    to.addEventListener("input", function () { var v = to.value.toLowerCase(); v !== to.value && (to.value = v); });
    var nst = el("p", "pow-status"); nst.setAttribute("role", "status");
    var send = btn("Send", "is-primary dz-wide", function () {
      var title = tt.value.trim(), body = bd.value.trim(), who = nm(to.value.trim());
      if (!title || !body) return void (nst.textContent = "Add a title and a message.");
      twoTap(send, who ? "Tap again to send to @" + who : "Tap again to send to everyone", function () {
        run(send, nst, function () { return api("/api/push/send", { method: "POST", body: { to: who || "all", title: title, body: body } }); },
          function (j) { return "Sent" + (j.sent != null ? " to " + num(j.sent) + " devices" : "") + "."; }, function () { tt.value = bd.value = ""; });
      });
    });
    nc.append(tt, bd, to, send, nst);
    pane.appendChild(nc);

    /* misery fm */
    var fc = section("FM");
    fc.classList.add("dz-fm");
    var fs = el("p", "dz-fm-now", "Loading\u2026");
    var fg = el("div", "dz-grid");
    var fst = el("p", "pow-status"); fst.setAttribute("role", "status");
    fc.append(fs, fg, fst);
    pane.appendChild(fc);
    function fmPaint(f) {
      fg.replaceChildren();
      if (!f) return void (fs.textContent = "Couldn\u2019t load FM.");
      var cur = f.live && f.list && f.list[f.idx];
      fs.innerHTML = f.live ? "<b>" + esc(f.paused ? "Paused" : "Live") + "</b> \u00b7 " + esc(cur ? cur.title + (cur.artist ? " \u2014 " + cur.artist : "") : "") + " \u00b7 " + num(f.listeners) + " listening"
        : "<b>Off air</b> \u00b7 " + num((f.list || []).length) + " songs ready";
      function act(label, a, cls) {
        fg.appendChild(btn(label, cls, function (e) {
          var b = e.currentTarget, go = function () { run(b, fst, function () { return api("/api/fm/control", { method: "POST", body: { action: a } }); }, "Done.", function (j) { fmPaint(j.fm); }); };
          a === "stop" ? twoTap(b, "Tap again to stop", go) : go();
        }));
      }
      if (!f.live) act("Go live", "live", "is-primary");
      else {
        f.paused ? act("Resume", "resume", "is-primary") : act("Pause", "pause");
        act("Skip", "skip");
        act("Stop", "stop", "is-danger");
      }
      window.MPFM && MPFM.open && fg.appendChild(btn("Open FM", "", function () { MPFM.open(); }));
    }
    api("/api/fm/state").then(function (j) { fmPaint(j && j.fm); }).catch(function () { fmPaint(null); });

    /* Chat + media */
    var cc = section("Chat & storage");
    var cg = el("div", "dz-grid");
    var cst = el("p", "pow-status"); cst.setAttribute("role", "status");
    var purge = null;
    var scan = btn("Clear media", "", function () {
      run(scan, cst, function () { return api("/api/media/cleanup", { method: "POST", body: { confirm: !1 } }); }, function (j) {
        var n = (j.candidates || []).length;
        purge && purge.remove(); purge = null;
        if (n) {
          /* per dc: two taps instead of a popup */
          purge = btn("Delete " + num(n) + " unused files", "is-danger", function () {
            twoTap(purge, "Tap again to delete", function () {
              run(purge, cst, function () { return api("/api/media/cleanup", { method: "POST", body: { confirm: !0 } }); }, function (k) { purge && purge.remove(); purge = null; return "Deleted " + num(k.deleted) + " files."; });
            });
          });
          scan.after(purge);
        }
        return n ? num(n) + " unused files found." : "Nothing to clean up.";
      });
    });
    var clear = btn("Clear all chat", "is-danger", function () {
      twoTap(clear, "Tap again to clear", function () {
        run(clear, cst, function () { return api("/api/clear", { method: "POST", body: {} }); }, "Chat cleared.");
      });
    });
    cg.append(scan, clear);
    cc.append(cg, cst);
    pane.appendChild(cc);
  }

  /* ---------- Shell ---------- */
  /* tab bar: text labels in the shared segmented style (per dc, Dec 6; was icons only) */
  /* tab bar: icons only (per dc, Dec 6), Hugeicons from js/ph-icons.js, in the shared segmented style */
  var TABS = [["overview", "Overview", "dashboard"], ["forum", "Categories", "layers"], ["people", "People", "users"], ["tools", "Tools", "wrench"]];
  function tabIcon(k) { var h = window.PHIcon ? window.PHIcon(k, "dz-tab-ico") : ""; return h.replace("<svg ", '<svg width="18" height="18" style="display:block" '); }

  function build(stats) {
    var h = host();
    if (h === !1) return null;
    var root = el("div", "dz");
    root.setAttribute("data-dz", "1");
    var ctx = { stats: stats, paint: null, range: savedRange() };
    /* menus (per dc, Dec 6): one segmented control style for the tabs and the range switch, labels not bare icons */
    var panes = {}, made = {};
    var seg = segment(TABS.map(function (t) { return [t[0], t[1], "", tabIcon(t[2])]; }), "overview", function (id) { ctx.go(id); }, "dz-tabs");
    TABS.forEach(function (t) {
      var p = el("div", "dz-pane");
      p.setAttribute("role", "tabpanel"); p.hidden = !0;
      panes[t[0]] = p;
    });
    root.appendChild(seg);
    TABS.forEach(function (t) { root.appendChild(panes[t[0]]); });
    ctx.go = function (id, user) {
      var toFm = id === "fm";
      toFm && (id = "tools");
      seg._mark(id, !0);
      TABS.forEach(function (t) { panes[t[0]].hidden = t[0] !== id; });
      root.dataset.tab = id;
      if (!made[id]) {
        made[id] = !0;
        ({ overview: overview, forum: forum, people: people, tools: tools })[id](panes[id], ctx);
      }
      user && ctx.focusUser && ctx.focusUser(user);
      if (toFm) {
        var tt = panes.tools.querySelector(".dz-fm");
        tt && setTimeout(function () { tt.scrollIntoView({ block: "start", behavior: "smooth" }); }, 50);
        return;
      }
      var sc = root.closest(".pow-page, .mp-pb-scroll, .msg-popup-inner");
      sc && sc.scrollTop > 0 && root.getBoundingClientRect().top < 0 && root.scrollIntoView({ block: "start" });
    };
    ctx.go("overview");
    holdTitle(root);
    if (h) {
      h.replaceChildren(root);
    } else {
      M().closeMsgPopup && M().closeMsgPopup();
      var d = el("div", "msg-popup"); d.id = "msg-popup";
      var inner = el("div", "msg-popup-inner dz-sheet");
      var head = el("div", "dz-sheet-head", '<h3>Dashboard</h3>');
      var x = el("button", "dz-x", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="16" height="16" data-ph="skip" data-glass="dismiss" aria-hidden="true"><use href="#mp-ui-dismiss"/></svg>');
      x.type = "button"; x.setAttribute("aria-label", "Close dashboard");
      x.onclick = function () { M().closeMsgPopup && M().closeMsgPopup(); };
      head.appendChild(x);
      inner.append(head, root);
      d.appendChild(inner);
      d.addEventListener("click", function (e) { e.target === d && M().closeMsgPopup && M().closeMsgPopup(); });
      document.body.appendChild(d);
      M().fadeSheetIn && M().fadeSheetIn(inner);
    }
    root._ctx = ctx;
    return root;
  }
  window.MPDash = { userActions: userActions };
  /* per-range cache: the last numbers show at once, fresh ones swap in (per dc, Dec 6: the range switch) */
  var CK = "mp-dash-cache-v2";
  function savedRange() { try { var r = localStorage.getItem("mp-dash-range"); return RANGES.some(function (x) { return x[0] === r; }) ? r : "30d"; } catch (e) { return "30d"; } }
  function cacheGet(r) { try { var c = JSON.parse(localStorage.getItem(CK) || "{}"); return c[r] && c[r].stats || null; } catch (e) { return null; } }
  function cachePut(r, st) {
    try {
      var c = JSON.parse(localStorage.getItem(CK) || "{}");
      c[r] = { ts: Date.now(), stats: r === "1y" || r === "all" ? Object.assign({}, st, { days: (st.days || []).map(function (d) { var o = Object.assign({}, d); delete o.countries; return o; }) }) : st };
      localStorage.setItem(CK, JSON.stringify(c));
    } catch (e) {}
  }
  window.openAnalytics = function () {
    var r0 = savedRange();
    var root = build(cacheGet(r0));
    if (!root) return;
    var ctx = root._ctx, seq = 0;
    function load(r, animate) {
      var my = ++seq, had = cacheGet(r);
      if (had) { ctx.stats = had; ctx.paint && ctx.paint(had, r, animate); }
      else if (animate) ctx.paint && ctx.paint(null, r);
      return api("/api/analytics/stats?range=" + r).then(function (j) {
        if (!j || !j.ok) throw new Error((j && j.error) || "not allowed");
        cachePut(r, j.stats);
        if (my !== seq || !root.isConnected) return;
        ctx.stats = j.stats;
        ctx.paint && ctx.paint(j.stats, r, !had);
      }).catch(function () {
        if (my !== seq || !root.isConnected || had) return;
        r === r0 && !ctx.stats ? root.replaceChildren(el("p", "pow-note", "Couldn\u2019t load the dashboard. Try again soon.")) : ctx.paint && ctx.paint(ctx.stats, ctx.range, !1);
      });
    }
    ctx.setRange = function (r) {
      if (r === ctx.range) return;
      ctx.range = r;
      try { localStorage.setItem("mp-dash-range", r); } catch (e) {}
      load(r, !0);
    };
    load(r0, !1);
  };
  (function () {
    function check() {
      "#analytics" === location.hash && (history.replaceState(null, "", location.pathname), window.openAnalytics());
    }
    window.addEventListener("hashchange", check);
    "loading" === document.readyState ? document.addEventListener("DOMContentLoaded", check) : check();
  })();
})();
