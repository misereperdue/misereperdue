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
  /* Sign out's two-tap confirm (window.mpTwoTap in chat.js), per dc: no popups. */
  function twoTap(b, armed, go) { window.mpTwoTap && window.mpTwoTap(b, armed, go); } /* never runs an action without its confirm tap */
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
     A black card per metric, one accent each: a big current value on the left, "30 days · what ›" on the right,
     dashed guides with their values on the right edge, the past drawn solid with a soft fill, the next days
     dotted (a forecast from the same weekday over the past four weeks), a ringed dot on today and a hollow
     marker with its value on the peak. Drag across a chart to read any day; let go and it settles back on today. */
  var SVGNS = "http://www.w3.org/2000/svg";
  function sv(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) attrs[k] != null && n.setAttribute(k, attrs[k]);
    parent && parent.appendChild(n);
    return n;
  }
  function niceCeil(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10) * p;
  }
  function short(v) {
    v = Number(v) || 0;
    return Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + "k" : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : v % 1 ? v.toFixed(1) : String(Math.round(v));
  }
  function dayLabel(ds, withMonth) {
    var d = new Date(ds + "T12:00:00Z");
    return withMonth ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : String(d.getUTCDate());
  }
  /* the next n days: the mean of the same weekday over the past four weeks */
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
  /* o: { key, accent, title, unit, kind: "step"|"smooth"|"line"|"dash", vals (oldest first, last = today), dates,
          fut (forecast count), avg, band: [lo, hi, label], region: [fromIdx, label], marks: [idx], under (grey step vals),
          lo (axis floor), peak (bool), endLabel (bool), big, bigSub, fmt } */
  function chartCard(o) {
    var card = el("section", "dz-chart");
    card.style.setProperty("--ac", o.accent);
    card.innerHTML = '<div class="dz-ch-top"><div class="dz-ch-big"><b></b><small></small></div><button type="button" class="dz-ch-h"><span></span>' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div><div class="dz-ch-plot"></div>';
    var plot = card.querySelector(".dz-ch-plot"), bigB = card.querySelector(".dz-ch-big b"), bigS = card.querySelector(".dz-ch-big small"), hT = card.querySelector(".dz-ch-h span");
    var range = 30, svg = null, nowG = null, pts = [], fmt = o.fmt || function (v) { return num(v); };
    function head() { hT.innerHTML = esc(range + " days \u00b7 ") + (o.marks ? '<i class="dz-ch-tri"></i> ' + esc(o.marksLabel) : esc(o.title)); }
    function big(i) {
      var today = i == null || i === pts.length - 1;
      bigB.textContent = fmt(today ? o.big : pts[i].v);
      bigS.textContent = today ? o.bigSub : dayLabel(pts[i].d, !0);
      card.classList.toggle("is-scrub", !today);
    }
    function draw() {
      var W = Math.round(plot.clientWidth) || 320, H = 168, R = 40, T = 26, B = H - 30, L = 0, PW = W - R - L;
      var n = Math.min(range, o.vals.length), vals = o.vals.slice(-n), dates = o.dates.slice(-n), under = o.under ? o.under.slice(-n) : null;
      var fut = o.fut ? forecast(o.vals, o.fut) : [];
      var slots = n + fut.length, step = PW / Math.max(1, slots - 1);
      var all = vals.concat(fut), hi = Math.max.apply(null, all.concat(o.band ? [o.band[1]] : [], o.avg != null ? [o.avg] : []));
      var lo = o.lo != null ? o.lo : 0;
      if (o.lo === "auto") { var mn = Math.min.apply(null, all); lo = Math.max(0, Math.floor((mn - (hi - mn) * 0.35) / 1) ); }
      var top = o.lo === "auto" ? Math.ceil(hi + (hi - lo) * 0.15) : niceCeil(hi * 1.08);
      if (top <= lo) top = lo + 1;
      var X = function (i) { return L + i * step; }, Y = function (v) { return B - (v - lo) / (top - lo) * (B - T); };
      plot.replaceChildren();
      svg = sv("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, class: "dz-ch-svg", role: "img", "aria-label": o.title + " over the last " + n + " days" }, plot);
      /* guides: top and middle dashed, the floor solid */
      var mid = lo + (top - lo) / 2;
      sv("line", { x1: L, x2: L + PW, y1: Y(top), y2: Y(top), class: "dz-ch-grid" }, svg);
      sv("line", { x1: L, x2: L + PW, y1: Y(mid), y2: Y(mid), class: "dz-ch-grid" }, svg);
      sv("line", { x1: L, x2: L + PW, y1: B, y2: B, class: "dz-ch-floor" }, svg);
      var lab = function (y, t, cls) { var e = sv("text", { x: W - 2, y: y + 5, class: "dz-ch-ax" + (cls ? " " + cls : ""), "text-anchor": "end" }, svg); e.textContent = t; };
      lab(Y(top), short(top)); lab(B, short(lo));
      if (o.avg == null && !o.band) lab(Y(mid), short(mid));
      /* band (normal range) */
      if (o.band) {
        sv("rect", { x: L, y: Y(o.band[1]), width: PW, height: Math.max(1, Y(o.band[0]) - Y(o.band[1])), class: "dz-ch-band" }, svg);
        var bl = sv("text", { x: L + 4, y: Y(o.band[0]) - 6, class: "dz-ch-acl" }, svg); bl.textContent = o.band[2] || "normal";
        lab(Y((o.band[0] + o.band[1]) / 2), short((o.band[0] + o.band[1]) / 2));
      }
      /* region (e.g. this week) */
      if (o.region && n > o.region[0]) {
        var rx = X(n - o.region[0] - 0.5);
        sv("rect", { x: rx, y: Y(top), width: X(n - 1) - rx, height: B - Y(top), class: "dz-ch-region" }, svg);
        var rl = sv("text", { x: rx + (X(n - 1) - rx) / 2, y: Y(mid) + 16, class: "dz-ch-acl", "text-anchor": "middle" }, svg); rl.textContent = o.region[1];
      }
      /* average */
      if (o.avg != null) {
        sv("line", { x1: L, x2: L + PW, y1: Y(o.avg), y2: Y(o.avg), class: "dz-ch-avg" }, svg);
        lab(Y(o.avg), "avg", "is-avg");
      }
      /* grey companion (daily signups under the members line), scaled to its own height */
      if (under) {
        var um = Math.max.apply(null, under.concat([1])), UY = function (v) { return B - v / um * (B - T) * 0.55; }, ud = "";
        under.forEach(function (v, i) { var x0 = i ? X(i - 0.5) : X(0), x1 = i === n - 1 ? X(i) : X(i + 0.5); ud += (i ? "L" : "M") + x0 + " " + UY(v) + "L" + x1 + " " + UY(v); });
        sv("path", { d: ud, class: "dz-ch-under" }, svg);
      }
      pts = vals.map(function (v, i) { return { x: X(i), y: Y(v), v: v, d: dates[i] }; });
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
            var c1y = p1.y + (p2.y - p0.y) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
            var ylo = Math.min(p1.y, p2.y), yhi = Math.max(p1.y, p2.y);
            c1y = Math.max(ylo, Math.min(yhi, c1y)); c2y = Math.max(ylo, Math.min(yhi, c2y));
            s += "C" + (p1.x + (p2.x - p0.x) / 6) + " " + c1y + " " + (p2.x - (p3.x - p1.x) / 6) + " " + c2y + " " + p2.x + " " + p2.y;
          }
          return s;
        }
        return p.map(function (q, i) { return (i ? "L" : "M") + q.x + " " + q.y; }).join("");
      }
      var kind = o.kind === "dash" ? "line" : o.kind;
      var line = path(pts, kind);
      o.kind !== "dash" && o.kind !== "line" && sv("path", { d: line + "L" + pts[pts.length - 1].x + " " + B + "L" + pts[0].x + " " + B + "Z", class: "dz-ch-fill" }, svg);
      sv("path", { d: line, class: "dz-ch-line" + (o.kind === "dash" ? " is-dash" : "") }, svg);
      futPts.length && sv("path", { d: path([pts[pts.length - 1]].concat(futPts), kind), class: "dz-ch-fut" }, svg);
      /* markers on the floor */
      (o.marks || []).forEach(function (i) {
        var k = i - (o.vals.length - n); if (k < 0 || k >= n) return;
        sv("path", { d: "M" + (X(k) - 6) + " " + B + "L" + X(k) + " " + (B - 10) + "L" + (X(k) + 6) + " " + B + "Z", class: "dz-ch-mark" }, svg);
      });
      /* peak */
      if (o.peak !== !1 && pts.length > 2) {
        var pk = 0; pts.forEach(function (q, i) { q.v > pts[pk].v && (pk = i); });
        if (pk < pts.length - 2) {
          sv("circle", { cx: pts[pk].x, cy: pts[pk].y, r: 6, class: "dz-ch-peak" }, svg);
          var pl = sv("text", { x: Math.max(14, pts[pk].x), y: pts[pk].y - 14, class: "dz-ch-pv", "text-anchor": "middle" }, svg); pl.textContent = short(pts[pk].v);
        }
      }
      if (o.endLabel && futPts.length) {
        var lp = futPts[futPts.length - 1];
        sv("circle", { cx: lp.x, cy: lp.y, r: 6, class: "dz-ch-peak" }, svg);
      }
      /* today (or the scrubbed day) */
      nowG = sv("g", { class: "dz-ch-now" }, svg);
      sv("line", { y1: T - 8, y2: B, class: "dz-ch-nowl" }, nowG);
      sv("circle", { r: 18, class: "dz-ch-halo" }, nowG);
      sv("circle", { r: 7, class: "dz-ch-dot" }, nowG);
      var nl = sv("text", { class: "dz-ch-pv dz-ch-nowv", "text-anchor": "middle" }, nowG);
      /* x labels: every 7 days back from today, today last and brightest */
      for (var k = n - 1; k >= 0; k -= range > 7 ? 7 : 2) {
        var t = sv("text", { x: Math.min(X(k), L + PW - 4), y: H - 6, class: "dz-ch-ax" + (k === n - 1 ? " is-now" : ""), "text-anchor": k === n - 1 ? "end" : "middle" }, svg);
        t.textContent = k === n - 1 ? "Today" : dayLabel(dates[k], k - (range > 7 ? 7 : 2) < 0);
      }
      function place(i, scrub) {
        var q = pts[i];
        nowG.setAttribute("transform", "translate(" + q.x + " 0)");
        nowG.querySelector(".dz-ch-halo").setAttribute("cy", q.y);
        nowG.querySelector(".dz-ch-dot").setAttribute("cy", q.y);
        nl.setAttribute("y", q.y - 26); nl.setAttribute("x", Math.max(14 - q.x, 0));
        nl.textContent = scrub ? short(q.v) : "";
        big(scrub ? i : null);
      }
      place(pts.length - 1, !1);
      var back = 0;
      function at(e) {
        var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width);
        return Math.max(0, Math.min(pts.length - 1, Math.round((x - L) / step)));
      }
      svg.addEventListener("pointerdown", function (e) { clearTimeout(back); svg.setPointerCapture && svg.setPointerCapture(e.pointerId); place(at(e), !0); });
      svg.addEventListener("pointermove", function (e) { if (e.buttons || e.pointerType === "touch") { clearTimeout(back); place(at(e), !0); } });
      var settle = function () { clearTimeout(back); back = setTimeout(function () { place(pts.length - 1, !1); }, 1400); };
      svg.addEventListener("pointerup", settle); svg.addEventListener("pointercancel", settle); svg.addEventListener("pointerleave", settle);
    }
    card.querySelector(".dz-ch-h").addEventListener("click", function () { range = range === 30 ? 7 : 30; head(); draw(); });
    head();
    card._draw = draw;
    return card;
  }
  /* builds the chart cards from /api/analytics/stats (days newest first) */
  function paintCharts(box, s) {
    var days = (s && s.days || []).slice().reverse();
    if (days.length < 3) { box.replaceChildren(); return; }
    var col = function (k) { return days.map(function (d) { return Number(d[k]) || 0; }); };
    var dates = days.map(function (d) { return d.date; });
    var visitors = col("visitors"), active = col("active"), msgs = col("messages"), signups = col("newUsers");
    var mean = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / (a.length || 1); };
    var members = Number(s.summary && s.summary.members) || 0, cum = [], m = members;
    for (var i = days.length - 1; i >= 0; i--) { cum[i] = m; m -= signups[i]; }
    var srt = msgs.slice(0, -1).sort(function (a, b) { return a - b; });
    var week = signups.slice(-7).reduce(function (a, b) { return a + b; }, 0);
    var marks = []; days.forEach(function (d, i) { (Number(d.forumPosts) || 0) > 0 && marks.push(i); });
    var cards = [
      chartCard({ key: "visitors", accent: "#ff7a45", title: "visitors", kind: "step", vals: visitors, dates: dates, fut: 4, avg: mean(visitors.slice(0, -1)), big: visitors[visitors.length - 1], bigSub: "visitors today" }),
      chartCard({ key: "active", accent: "#ffc542", title: "active members", kind: "smooth", vals: active, dates: dates, fut: 4, big: active[active.length - 1], bigSub: "active today" }),
      chartCard({ key: "members", accent: "#ff7fc8", title: "members", kind: "dash", vals: cum, dates: dates, under: signups, lo: "auto", peak: !1, region: [7, week ? "+" + week : "none new"], big: members, bigSub: week ? "+" + week + " this week" : "members" }),
      chartCard({ key: "messages", accent: "#c4f25a", title: "messages", kind: "line", vals: msgs, dates: dates, band: [pct(srt, 0.25), pct(srt, 0.75), "normal"], marks: marks, marksLabel: "posts", big: msgs[msgs.length - 1], bigSub: "messages today" })
    ];
    if (s.shop && s.shop.connected) {
      var rev = col("revenue");
      cards.push(chartCard({ key: "revenue", accent: "#5ac8fa", title: "revenue", kind: "step", vals: rev, dates: dates, avg: mean(rev), big: rev.reduce(function (a, b) { return a + b; }, 0), bigSub: "revenue · 30 days", fmt: function (v) { return money(v, s.shop.currency); } }));
    }
    box.replaceChildren.apply(box, cards);
    var redraw = function () { cards.forEach(function (c) { c.isConnected && c._draw(); }); };
    requestAnimationFrame(redraw);
    box._ro && box._ro.disconnect();
    if (window.ResizeObserver) { var lw = 0; box._ro = new ResizeObserver(function () { var w = box.clientWidth; w && w !== lw && (lw = w, redraw()); }); box._ro.observe(box); }
  }
  /* "Where members are" and "Powers": compact bar lists */
  function flag(cc) { return /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint.apply(null, cc.split("").map(function (c) { return 127397 + c.charCodeAt(0); })) : "🌐"; }
  function ccName(cc) { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc) || cc; } catch (e) { return cc; } }
  function bars(rows, total) {
    var list = el("div", "dz-bars");
    rows.forEach(function (r) {
      var w = total ? Math.max(4, Math.round(r[2] * 100 / total)) : 0;
      list.appendChild(el("div", "dz-bar", '<span class="dz-bar-l">' + r[0] + " " + esc(r[1]) + '</span><span class="dz-bar-t"><i style="width:' + w + '%"></i></span><b>' + num(r[2]) + "</b>"));
    });
    return list;
  }
  function paintMore(box, s) {
    box.replaceChildren();
    var mc = (s && s.summary && s.summary.memberCountries) || {}, keys = Object.keys(mc).sort(function (a, b) { return mc[b] - mc[a]; });
    if (keys.length) {
      var c = section("Where members are", '<small>' + num(keys.length) + " countries</small>"), top = mc[keys[0]];
      c.appendChild(bars(keys.slice(0, 5).map(function (k) { return [flag(k), ccName(k), mc[k]]; }), top));
      box.appendChild(c);
    }
    var f = s && s.features;
    if (f && f.owned) {
      var ok = Object.keys(f.owned).sort(function (a, b) { return f.owned[b] - f.owned[a]; });
      var p = section("Powers", '<small>★ ' + num(f.stars) + " in circulation</small>");
      p.appendChild(el("div", "dz-mini", '<span><b>' + num(f.packs) + "</b>packs sold</span><span><b>" + num(f.spentStars) + "</b>Stars spent</span><span><b>" + num(f.gifts) + "</b>gifts</span>"));
      ok.length && p.appendChild(bars(ok.slice(0, 5).map(function (k) {
        var ico = window.MPPowerIcon ? MPPowerIcon(k) : "";
        return ['<i class="dz-bar-ico">' + ico + "</i>", k.charAt(0).toUpperCase() + k.slice(1).replace(/[-_]/g, " "), f.owned[k]];
      }), f.owned[ok[0]]));
      box.appendChild(p);
    }
  }

  /* ---------- Overview ---------- */
  /* d: change vs the 30 days before, in % (null hides it) */
  function statTile(label, value, sub, d) {
    var t = el("div", "dz-stat");
    var chip = d == null || !isFinite(d) ? "" : '<i class="dz-delta ' + (d > 0 ? "is-up" : d < 0 ? "is-down" : "") + '">' + (d > 0 ? "\u25b2" : d < 0 ? "\u25bc" : "") + Math.abs(Math.round(d)) + "%</i>";
    t.innerHTML = '<span class="dz-stat-l"><span>' + esc(label) + "</span>" + chip + '</span><b class="dz-stat-v">' + esc(value) + '</b><span class="dz-stat-s">' + esc(sub || "") + "</span>";
    return t;
  }
  function paintStats(box, s) {
    s = s || {};
    var days = s.days || [], sm = s.summary || {}, today = days[0] || {}, pv = s.prev || {};
    var sum = function (k, n) { return days.slice(0, n || 30).reduce(function (a, d) { return a + (Number(d[k]) || 0); }, 0); };
    var dl = function (k, pk) { var b = Number(pv[pk || k]); return b > 0 ? (sum(k) - b) * 100 / b : null; };
    var act7 = sum("active", 7) / 7, new7 = sum("newUsers", 7);
    box.replaceChildren(
      statTile("Members", num(sm.members), new7 ? "+" + num(new7) + " this week" : "none new this week", dl("newUsers")),
      statTile("VIP", num(sm.vip), sm.members ? Math.round((sm.vip || 0) * 100 / sm.members) + "% of members" : ""),
      statTile("Active", num(today.active), "today \u00b7 7-day avg " + act7.toFixed(1), dl("active")),
      s.shop && s.shop.connected
        ? statTile("Revenue", money(sum("revenue"), s.shop.currency), num(sum("orders")) + " orders \u00b7 30d", dl("revenue"))
        : statTile("Visitors", num(sum("visitors")), num(sum("views")) + " views \u00b7 30d", dl("visitors"))
    );
  }
  function liveLine(box, s) {
    var on = typeof window.MPOnlineCount === "number" ? window.MPOnlineCount : (s && s.summary && s.summary.online) || 0;
    box.innerHTML = '<span class="dz-dot' + (on ? " is-on" : "") + '"></span>' + num(on) + " online";
  }
  function section(title, extra) {
    var s = el("section", "dz-card");
    s.innerHTML = '<div class="dz-h"><span>' + esc(title) + "</span>" + (extra || "") + "</div>";
    return s;
  }
  function userRow(u, meta) {
    var r = el("div", "dz-row");
    var av = M().avatarNode ? M().avatarNode(u.username, u.avatar, "sm", u.hasAvatarImg ? u.avatarV : void 0) : el("span", "chat-avatar-wrap");
    r.appendChild(av);
    r.appendChild(el("span", "dz-row-main", '<b>' + esc(nm(u.username)) + "</b><small>" + esc(meta || "") + "</small>"));
    return r;
  }
  function overview(pane, ctx) {
    var top = el("div", "dz-status");
    var live = el("span", "dz-live");
    var chatB = btn("Chat \u2026", "dz-chip");
    var fmB = btn("FM \u2026", "dz-chip");
    top.append(live, chatB, fmB);
    pane.appendChild(top);
    var stats = el("div", "dz-stats");
    pane.appendChild(stats);
    var charts = el("div", "dz-charts"), more = el("div", "dz-more");
    pane.append(charts, more);
    ctx.paint = function (s) { paintStats(stats, s); liveLine(live, s); paintCharts(charts, s); paintMore(more, s); };
    ctx.paint(ctx.stats);
    var status = el("p", "pow-status"); status.setAttribute("role", "status");
    pane.appendChild(status);
    /* Chat pause toggle */
    function paintChat(p) { chatB.textContent = p ? "Chat paused" : "Chat open"; chatB.classList.toggle("is-warn", !!p); chatB.setAttribute("aria-pressed", String(!!p)); }
    paintChat(M().isPaused ? M().isPaused() : !1);
    chatB.addEventListener("click", function () {
      var p = M().isPaused ? M().isPaused() : !1;
      run(chatB, status, function () { return api(p ? "/api/chat/unpause" : "/api/chat/pause", { method: "POST", body: {} }); },
        p ? "Chat resumed." : "Chat paused.", function (j) { M().setPaused && M().setPaused(!!j.paused); paintChat(!!j.paused); });
    });
    /* misery fm status: tap jumps to Tools */
    api("/api/fm/state").then(function (j) {
      var f = j && j.fm;
      fmB.textContent = !f ? "FM off" : f.live ? (f.paused ? "FM paused" : "FM live \u00b7 " + num(f.listeners)) : "FM off";
      fmB.classList.toggle("is-on", !!(f && f.live && !f.paused));
    }).catch(function () { fmB.textContent = "FM"; });
    fmB.addEventListener("click", function () { ctx.go("fm"); });

    var recent = section("New members", '<button type="button" class="dz-link">All</button>');
    recent.querySelector(".dz-link").onclick = function () { ctx.go("people"); };
    var rl = el("div", "dz-list", '<p class="pow-note">Loading\u2026</p>');
    recent.appendChild(rl);
    pane.appendChild(recent);
    api("/api/users/recent").then(function (j) {
      rl.replaceChildren();
      (j && j.users || []).forEach(function (u) {
        var r = userRow(u, ago(u.createdAt) + (u.points ? " \u00b7 \u2605 " + num(u.points) : ""));
        r.classList.add("is-tap"); r.tabIndex = 0;
        r.onclick = function () { ctx.go("people", u.username); };
        rl.appendChild(r);
      });
      rl.children.length || (rl.innerHTML = '<p class="pow-note">No members yet.</p>');
    }).catch(function () { rl.innerHTML = '<p class="pow-note">Couldn\u2019t load.</p>'; });

    /* Orders + preorders (needs Worker /api/admin/orders; hidden until it's live) */
    var ord = section("Orders");
    ord.hidden = !0;
    pane.appendChild(ord);
    api("/api/admin/orders").then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.orders)) return;
      var t = j.totals || {};
      ord.querySelector(".dz-h").insertAdjacentHTML("beforeend", '<small>' + num(t.paid) + " paid" + (t.refunded ? " \u00b7 " + num(t.refunded) + " refunded" : "") + "</small>");
      var list = el("div", "dz-list");
      j.orders.slice(0, 6).forEach(function (o) {
        var what = o.item || (o.items || []).map(function (i) { return (i.qty > 1 ? i.qty + "\u00d7 " : "") + (i.title || i.name || "Item"); }).join(", ") || "Order";
        var ship = o.address || (o.ship ? [o.ship.name, o.ship.line1, o.ship.city, o.ship.region, o.ship.postal, o.ship.country].filter(Boolean).join(", ") : "");
        var amt = o.total && o.total.amount != null ? money(Number(o.total.amount), o.total.currency) : "";
        var r = el("details", "dz-order" + (o.status === "refunded" ? " is-refunded" : ""));
        r.innerHTML = "<summary><span class=\"dz-row-main\"><b>" + esc(what) + "</b><small>" + esc((o.kind === "preorder" ? "Preorder" : "Order") + " \u00b7 " + ago(o.createdAt) + (o.username ? " \u00b7 " + at(o.username) : "") + (o.status === "refunded" ? " \u00b7 refunded" : "")) +
          "</small></span><span class=\"dz-amt\">" + esc(amt) + "</span></summary>" + '<p class="dz-ship">' + esc(ship || "No shipping address on file.") + "</p>";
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
        list.appendChild(el("div", "dz-log-row", "<span>" + esc(what + (e.target ? " " + at(e.target) : "")) + "</span><small>" + esc((who ? who + " \u00b7 " : "") + ago(e.ts)) + "</small>"));
      });
      log.appendChild(list);
      log.hidden = !1;
    }).catch(function () {});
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
    var filt = el("div", "dz-filters");
    var F = "all";
    [["all", "All"], ["vip", "VIP"], ["banned", "Banned"]].forEach(function (f) {
      var b = btn(f[1], "dz-chip" + (f[0] === F ? " is-sel" : ""), function () {
        F = f[0];
        filt.querySelectorAll(".dz-chip").forEach(function (c) { c.classList.toggle("is-sel", c === b); });
        draw();
      });
      filt.appendChild(b);
    });
    bar.appendChild(filt);
    pane.appendChild(bar);
    var count = el("div", "dz-count");
    var list = el("div", "dz-people", '<p class="pow-note">Loading\u2026</p>');
    pane.append(count, list);
    var users = [], cats = [], open = null;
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
      list.replaceChildren();
      shown.slice(0, 80).forEach(function (u) { list.appendChild(row(u)); });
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
    var list = el("div", "dz-list dz-cats", '<p class="pow-note">Loading\u2026</p>');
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
          var del = el("button", "dz-mv dz-del", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>');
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
    var scan = btn("Find unused media", "", function () {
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
  /* Restored tab bar (per dc); icons are real Hugeicons (per dc, t635u) from js/ph-icons.js:
     DashboardSquare01, Layers01, UserMultiple, Wrench01 (Hugeicons Free, stroke rounded, MIT). */
  var TABS = [["overview", "Overview", "dashboard"], ["forum", "Categories", "layers"], ["people", "People", "users"], ["tools", "Tools", "wrench"]];
  function tabIcon(k) { var h = window.PHIcon ? window.PHIcon(k, "dz-tab-ico") : ""; return h.replace("<svg ", '<svg width="18" height="18" style="display:block" '); }

  function build(stats) {
    var h = host();
    if (h === !1) return null;
    var root = el("div", "dz");
    root.setAttribute("data-dz", "1");
    var ctx = { stats: stats, paint: null };
    var seg = el("div", "dash-tabs");
    seg.setAttribute("role", "tablist");
    seg.style.cssText = "position:relative;display:flex;gap:4px;background:rgba(120,120,128,0.12);backdrop-filter:blur(16px) saturate(160%);-webkit-backdrop-filter:blur(16px) saturate(160%);border-radius:999px;padding:4px;border:var(--glass-hairline);";
    var ind = el("span", "dash-tab-ind");
    ind.style.cssText = "position:absolute;top:3px;bottom:3px;border-radius:999px;background:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.25);box-shadow:inset 0 1px 0 rgba(255,255,255,0.35),0 2px 8px rgba(0,0,0,0.25);pointer-events:none;left:3px;width:calc(25% - 3px);";
    setTimeout(function () { ind.style.transition = "transform 0.35s cubic-bezier(0.32,0.72,0,1)"; }, 100);
    seg.appendChild(ind);
    var panes = {}, made = {};
    TABS.forEach(function (t) {
      var b = el("button");
      b.type = "button"; b.innerHTML = tabIcon(t[2]); b.setAttribute("aria-label", t[1]); b.setAttribute("role", "tab"); b.dataset.tab = t[0];
      b.style.cssText = "position:relative;z-index:1;flex:1;display:flex;align-items:center;justify-content:center;padding:8px 16px;border:none;border-radius:999px;cursor:pointer;background:transparent;color:var(--muted);transition:color .25s ease;";
      b.onclick = function () { ctx.go(t[0]); };
      seg.appendChild(b);
      var p = el("div", "dz-pane");
      p.setAttribute("role", "tabpanel"); p.hidden = !0;
      panes[t[0]] = p;
    });
    root.appendChild(seg);
    TABS.forEach(function (t) { root.appendChild(panes[t[0]]); });
    ctx.go = function (id, user) {
      var toFm = id === "fm";
      toFm && (id = "tools");
      TABS.forEach(function (t, i) {
        var on = t[0] === id, b = seg.querySelector('[data-tab="' + t[0] + '"]');
        b.setAttribute("aria-selected", String(on));
        b.style.color = on ? "var(--ink)" : "var(--muted)";
        panes[t[0]].hidden = !on;
        on && (ind.style.transform = "translateX(" + i * 100 + "%)");
      });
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
      var x = el("button", "dz-x", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" width="16" height="16"><path d="M18 6L6 18M6 6l12 12"/></svg>');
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
  window.openAnalytics = function () {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem("mp-analytics-cache") || "null"); } catch (e) {}
    var root = build(cached && cached.stats && typeof cached.stats === "object" ? cached.stats : null);
    if (!root) return;
    api("/api/analytics/stats").then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.error) || "not allowed");
      try { localStorage.setItem("mp-analytics-cache", JSON.stringify({ ts: Date.now(), stats: j.stats })); } catch (e) {}
      /* Fresh numbers swap into the tiles in place; tabs, forms and scroll stay put. */
      root._ctx.stats = j.stats;
      root.isConnected && root._ctx.paint && root._ctx.paint(j.stats);
    }).catch(function () {
      if (!root.isConnected || (cached && cached.stats)) return;
      root.replaceChildren(el("p", "pow-note", "Couldn\u2019t load the dashboard. Try again soon."));
    });
  };
  (function () {
    function check() {
      "#analytics" === location.hash && (history.replaceState(null, "", location.pathname), window.openAnalytics());
    }
    window.addEventListener("hashchange", check);
    "loading" === document.readyState ? document.addEventListener("DOMContentLoaded", check) : check();
  })();
})();
