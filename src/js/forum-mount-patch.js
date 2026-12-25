!(function () {
  /* Scope the patch observers (lag fix, Dec 18): instead of every subtree
     mutation on document.body, watch #forum and the other panels, the chat
     chrome outside the message list, and body-level portals. Incoming chat /
     DM messages land in #chat .chat-msgs, so they no longer wake these
     observers. Each callback still runs for additions in the watched areas. */
  function mpWatchScopes(o, cb) {
    var deep = { childList: !0, subtree: !0 },
      kids = { childList: !0, subtree: !1 },
      seen = "function" == typeof WeakSet ? new WeakSet() : null,
      list = [];
    function fresh(n) {
      if (seen) {
        if (seen.has(n)) return !1;
        seen.add(n);
        return !0;
      }
      if (-1 !== list.indexOf(n)) return !1;
      list.push(n);
      return !0;
    }
    function deepOn(n) {
      n && 1 === n.nodeType && fresh(n) && o.observe(n, deep);
    }
    function isMsgs(n) {
      return n.classList && n.classList.contains("chat-msgs");
    }
    function scanChat(c) {
      for (var i = 0; i < c.children.length; i++) isMsgs(c.children[i]) || deepOn(c.children[i]);
    }
    function chatOn(c) {
      if (!c || 1 !== c.nodeType) return;
      fresh(c) &&
        new MutationObserver(function (r) {
          (scanChat(c), cb(r));
        }).observe(c, kids);
      scanChat(c);
    }
    function panelOn(p) {
      if (!p || 1 !== p.nodeType) return;
      if ("journal" === p.id) {
        var c = p.querySelector("#chat");
        if (!c) return chatOn(p);
        for (var i = 0; i < p.children.length; i++) p.children[i] !== c && deepOn(p.children[i]);
        return chatOn(c);
      }
      deepOn(p);
    }
    function scanMain(m) {
      for (var i = 0; i < m.children.length; i++) panelOn(m.children[i]);
    }
    function mainOn(m) {
      fresh(m) &&
        new MutationObserver(function (r) {
          (scanMain(m), cb(r));
        }).observe(m, kids);
      scanMain(m);
    }
    function scanBody() {
      for (var i = 0, b = document.body.children; i < b.length; i++)
        "MAIN" === b[i].tagName ? mainOn(b[i]) : deepOn(b[i]);
      var f = document.getElementById("forum");
      f && deepOn(f);
    }
    new MutationObserver(function (r) {
      (scanBody(), cb(r));
    }).observe(document.body, kids);
    scanBody();
  }
  function t() {
    var t = document.querySelector("#forum-reply-editor .forum-editor-mount");
    t && (window.mount = t);
  }
  function e(t) {
    if (t && !t._spinnerFixed) {
      var e = t.textContent;
      ("Loading users..." !== e && "Loading..." !== e && "Loading…" !== e) ||
        0 !== t.children.length ||
        ((t._spinnerFixed = !0),
        (t.innerHTML = '<div class="mp-loading-bubble"><span class="mp-spinner"></span></div>'),
        (t.style.textAlign = "center"),
        (t.style.padding = "20px"),
        (t.style.opacity = "1"),
        (t.style.fontSize = ""));
    }
  }
  t();
  try {
    var r = document.getElementById("app");
    if (r) {
      for (; r.firstChild;) document.body.insertBefore(r.firstChild, r);
      r.remove();
    }
  } catch (t) {}
  try {
    var n = document.createElement("style");
    ((n.textContent =
      ".share-btn{background:var(--glass-clear-tint)!important;border:var(--glass-hairline)!important;color:var(--ink)!important;}"),
      document.head.appendChild(n));
  } catch (t) {}
  try {
    mpWatchScopes(new MutationObserver(function (r) {
      (!(function () {
        var t = document.querySelectorAll(".forum-notif-panel");
        if (t.length > 1) for (var e = 0; e < t.length - 1; e++) t[e].remove();
        var r = document.querySelector(".forum-notif-panel");
        if (r && !r._posFixed) {
          var n = Array.from(document.querySelectorAll(".chat-head")).find(function(el){var r=el.getBoundingClientRect();return r.width>0&&r.height>0;});
          if (n) {
            var i = n.getBoundingClientRect();
            ((r.style.top = i.bottom + 8 + "px"),
              (r.style.left = "auto"),
              (r.style.right = window.innerWidth - i.right + "px"),
              (r.style.width = "280px"),
              (r._posFixed = !0));
          }
        }
      })(),
        t(),
        (function (t) {
          for (var r = 0; r < t.length; r++)
            for (var n = t[r].addedNodes, i = 0; i < n.length; i++) {
              var a = n[i];
              if (a && 1 === a.nodeType && (e(a), a.querySelectorAll))
                for (var o = a.querySelectorAll("div"), l = 0; l < o.length; l++) e(o[l]);
            }
        })(r));
    }), function (r) {
      (!(function () {
        var t = document.querySelectorAll(".forum-notif-panel");
        if (t.length > 1) for (var e = 0; e < t.length - 1; e++) t[e].remove();
        var r = document.querySelector(".forum-notif-panel");
        if (r && !r._posFixed) {
          var n = Array.from(document.querySelectorAll(".chat-head")).find(function(el){var r=el.getBoundingClientRect();return r.width>0&&r.height>0;});
          if (n) {
            var i = n.getBoundingClientRect();
            ((r.style.top = i.bottom + 8 + "px"),
              (r.style.left = "auto"),
              (r.style.right = window.innerWidth - i.right + "px"),
              (r.style.width = "280px"),
              (r._posFixed = !0));
          }
        }
      })(),
        t(),
        (function (t) {
          for (var r = 0; r < t.length; r++)
            for (var n = t[r].addedNodes, i = 0; i < n.length; i++) {
              var a = n[i];
              if (a && 1 === a.nodeType && (e(a), a.querySelectorAll))
                for (var o = a.querySelectorAll("div"), l = 0; l < o.length; l++) e(o[l]);
            }
        })(r));
    });
  } catch (t) {}
  function i() {
    window.PHIcon &&
      document.querySelectorAll("svg:not([data-ph])").forEach(function (t) {
        if (!t.classList.contains("mark")) {
          var e = t.querySelectorAll("path");
          if (e.length) {
            var r = e[0].getAttribute("d") || "",
              n = null,
              i = t.getAttribute("class") || "";
            if (
              (-1 !== r.indexOf("M14.5 5.5L8 12l6.5 6.5")
                ? (n = "back")
                : -1 !== r.indexOf("M9.5 5.5L16 12l-6.5 6.5")
                  ? (n = "forward")
                  : -1 !== r.indexOf("M12 15V3")
                    ? (n = "share")
                    : (-1 === t.innerHTML.indexOf("star") && -1 === i.indexOf("star")) ||
                      (n = "star"),
              n)
            ) {
              var a = document.createElement("div");
              a.innerHTML = window.PHIcon(n, i);
              var o = a.firstChild;
              (o.setAttribute("data-ph", "1"), t.replaceWith(o));
            } else t.setAttribute("data-ph", "skip");
          }
        }
      });
  }
  setTimeout(i, 1e3);
  var a = setInterval(function () {
    i();
  }, 2e3);
  setTimeout(function () {
    clearInterval(a);
  }, 2e4);
  function o() {
    ["forum-bell", "chat-bell"].forEach(function (t) {
      var e = document.getElementById(t);
      if (e && !e.getAttribute("data-ph-bell")) {
        var r = e.querySelector("svg");
        r && !r.hasAttribute("data-glass") &&
          (r.setAttribute("viewBox", "0 0 24 24"),
          r.setAttribute("fill", "none"),
          r.setAttribute("stroke", "currentColor"),
          r.setAttribute("stroke-width", "1.8"),
          r.setAttribute("stroke-linecap", "round"),
          r.setAttribute("stroke-linejoin", "round"),
          (r.innerHTML =
            '<path d="M15.34 17.726H8.659c-1.804 0-8.053.262-4.673-3.15C8.681 10.986 2.998 2 11.999 2s3.321 8.986 8.017 12.576c3.379 3.413-2.873 3.15-4.676 3.15.002 5.699-6.681 5.699-6.681 0"/>'),
          e.setAttribute("data-ph-bell", "1"));
      }
    });
  }
  try {
    mpWatchScopes(new MutationObserver(function (t) {
      t.forEach(function (t) {
        t.addedNodes.forEach(function (t) {
          1 === t.nodeType &&
            ("forum-bell" === t.id ||
              "chat-bell" === t.id ||
              (t.querySelector &&
                (t.querySelector("#forum-bell") || t.querySelector("#chat-bell")))) &&
            o();
        });
      });
    }), function (t) {
      t.forEach(function (t) {
        t.addedNodes.forEach(function (t) {
          1 === t.nodeType &&
            ("forum-bell" === t.id ||
              "chat-bell" === t.id ||
              (t.querySelector &&
                (t.querySelector("#forum-bell") || t.querySelector("#chat-bell")))) &&
            o();
        });
      });
    });
  } catch (t) {}
  setTimeout(o, 100);
  var l = setInterval(function () {
    o();
  }, 2e3);
  function s() {
    document.querySelectorAll(".chat-title").forEach(function (t) {
      "Forum" === t.textContent.trim() && (t.textContent = "Globe");
    });
  }
  setTimeout(function () {
    clearInterval(l);
  }, 2e4);
  try {
    mpWatchScopes(new MutationObserver(function (t) {
      var e = !1;
      (t.forEach(function (t) {
        t.addedNodes.forEach(function (t) {
          1 === t.nodeType &&
            ((t.classList && t.classList.contains("chat-title")) ||
              (t.querySelector && t.querySelector(".chat-title"))) &&
            (e = !0);
        });
      }),
        e && s());
    }), function (t) {
      var e = !1;
      (t.forEach(function (t) {
        t.addedNodes.forEach(function (t) {
          1 === t.nodeType &&
            ((t.classList && t.classList.contains("chat-title")) ||
              (t.querySelector && t.querySelector(".chat-title"))) &&
            (e = !0);
        });
      }),
        e && s());
    });
  } catch (t) {}
  setTimeout(s, 100);
  function c() {
    document.querySelectorAll("button").forEach(function (t) {
      var e = t.querySelector("svg");
      if (e && !t.getAttribute("data-ph-dash")) {
        var r = e.outerHTML,
          n = (t.getAttribute("aria-label"), null);
        (-1 !== r.indexOf("M21 11.5a8.5 8.5")
          ? (n =
              '<path d="M21.998 11.92C22.1 6.54 17.524 2.03 12.003 2c-5.087-.027-10.13 4.442-10 9.92.049 2.1.228 2.983 1.623 5.13.467.867.158 1.95-.328 2.895-.351.682-.437 1.294-.296 1.54.571.998 2.893.318 3.5-.14 1.626-1.23 3.396.574 5.498.495 5.568-.208 9.906-5.004 9.998-9.92"/>')
          : -1 !== r.indexOf("M4 6a2 2 0 0 1 2-2h12")
            ? ((n =
                '<path d="M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0"/><path d="M12 2c5.33 5 5.33 15 0 20-5.33-5-5.33-15 0-20M2 12h20"/>'),
              t.setAttribute("aria-label", "Globe"))
            : -1 !== r.indexOf('cx="12" cy="12" r="3"') &&
              (n =
                '<path d="M14.75 12a2.75 2.75 0 1 0-5.5 0 2.75 2.75 0 0 0 5.5 0"/><path d="M9.75 4.1c0 1.595-2.027 2.816-3.458 1.991-2.555-1.359-4.496 2.384-2.239 3.885 1.377.793 1.378 3.2 0 3.994-2.433 1.457-.212 5.178 2.239 3.873 1.551-.893 3.46.57 3.46 2.174 0 2.678 4.477 2.61 4.477 0 0-1.635 1.879-3.084 3.458-2.174 2.52 1.341 4.69-2.569 2.239-3.873-1.38-.794-1.378-3.211 0-4.004 2.433-1.457.214-5.178-2.239-3.875-1.398.807-3.457-.403-3.458-1.99 0-2.845-4.478-2.756-4.478 0"/>'),
          n &&
            (e.setAttribute("viewBox", "0 0 24 24"),
            e.setAttribute("fill", "none"),
          e.setAttribute("stroke", "currentColor"),
          e.setAttribute("stroke-width", "1.8"),
          e.setAttribute("stroke-linecap", "round"),
          e.setAttribute("stroke-linejoin", "round"),
            e.setAttribute("width", "18"),
            e.setAttribute("height", "18"),
            (e.innerHTML = n),
            t.setAttribute("data-ph-dash", "1")));
      }
    });
  }
  setTimeout(c, 500);
  try {
    mpWatchScopes(new MutationObserver(function () {
      c();
    }), function () {
      c();
    });
  } catch (t) {}
  function u() {
    document.querySelectorAll("button").forEach(function (t) {
      var e = t.querySelector("svg");
      if (e && !t.getAttribute("data-ph-metric")) {
        var r = t.getAttribute("aria-label") || t.getAttribute("title") || "",
          n = e.outerHTML,
          i = null;
        ("Views" === r || -1 !== n.indexOf("M1 12s4-8 11-8")
          ? (i =
              '<path d="M2.55 13.406c-.272-.373-.408-.56-.502-.92a2.5 2.5 0 0 1 0-.971c.094-.361.23-.548.502-.92C4.04 8.55 7.303 5 12 5s7.961 3.55 9.45 5.594c.272.373.408.56.502.92.063.32.063.65 0 .971-.094.361-.23.548-.502.92C19.961 15.45 16.697 19 12 19s-7.96-3.55-9.45-5.594"/><path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4"/>')
          : "Visitors" === r || -1 !== n.indexOf("M17 21v-2a4 4 0 0 0-4-4H5")
            ? (i =
                '<path d="M15.183 3.096Q15.577 3.001 16 3a3.5 3.5 0 1 1-.817 6.904m2.26 4.826C19.9 15.065 22 16.37 22 18.5a2.5 2.5 0 0 1-2.5 2.5h-1.546M4.5 6.5a4 4 0 1 1 8 0 4 4 0 1 1-8 0m0 14.5A2.5 2.5 0 0 1 2 18.5c0-6 13-6 13 0a2.5 2.5 0 0 1-2.5 2.5Z"/>')
            : "Messages" === r || -1 !== n.indexOf("M21 15a2 2 0 0 1-2 2H7l-4 4V5")
              ? (i =
                  '<path d="M2 11.521c.05 1.974.228 3.305 1.623 5.324.468.816.16 1.833-.327 2.723-.352.64-.437 1.217-.296 1.448.571.938 2.893.299 3.5-.133 1.627-1.155 3.397-.81 5.5-.883h2c2.8 0 4.2 0 5.27-.545a5 5 0 0 0 2.185-2.185C22 16.2 22 14.3 22 11.5V11c0-2.8 0-4.2-.545-5.27a5 5 0 0 0-2.185-2.185C18.2 3 16.8 3 14 3h-3.6c-2.94 0-4.41 0-5.533.572a5.25 5.25 0 0 0-2.295 2.295C2 6.99 2 8.46 2 11.4ZM7 9h10M7 13h6"/>')
              : ("New Users" !== r && -1 === n.indexOf("M16 21v-2a4 4 0 0 0-4-4H5")) ||
                (i =
                  '<path d="M5.5 6.5a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M14.197 22H4.5A2.5 2.5 0 0 1 2 19.5c0-4.925 8.647-6.23 13.227-3.914M16 19h6m-3-3v6"/>'),
          i &&
            (e.setAttribute("viewBox", "0 0 24 24"),
            e.setAttribute("fill", "none"),
          e.setAttribute("stroke", "currentColor"),
          e.setAttribute("stroke-width", "1.8"),
          e.setAttribute("stroke-linecap", "round"),
          e.setAttribute("stroke-linejoin", "round"),
            e.setAttribute("style", "width:18px;height:18px;"),
            (e.innerHTML = i),
            t.setAttribute("data-ph-metric", "1")));
      }
    });
  }
  function d() {
    (document.querySelectorAll(".metric-label").forEach(function (t) {
      t.remove();
    }),
      document.querySelectorAll("button[aria-label]").forEach(function (t) {
        var e = t.getAttribute("aria-label");
        -1 !== ["Views", "Visitors", "Messages", "Posts", "New Users", "Users"].indexOf(e) &&
          ((t.style.flexDirection = ""), (t.style.gap = ""));
      }),
      document.querySelectorAll('button[aria-label="Messages"]').forEach(function (t) {
        (t.setAttribute("aria-label", "Posts"), t.setAttribute("title", "Posts"));
      }),
      document.querySelectorAll('button[aria-label="New Users"]').forEach(function (t) {
        (t.setAttribute("aria-label", "Users"), t.setAttribute("title", "Users"));
      }));
  }
  (setTimeout(u, 500), setTimeout(d, 500));
  var b = setInterval(function () {
    d();
  }, 2e3);
  function f() {
    var t = document.querySelectorAll(
      'button[aria-label="Views"], button[aria-label="Visitors"], button[aria-label="Posts"], button[aria-label="New Users"], button[aria-label="Users"]',
    );
    if (4 === t.length) {
      var e = t[0].parentElement;
      if (e && !e.getAttribute("data-reordered")) {
        t.forEach(function (t) {
          if ("New Users" === t.getAttribute("aria-label")) {
            (t.setAttribute("aria-label", "Users"), t.setAttribute("title", "Users"));
            var e = t.querySelector(".metric-label");
            e && (e.textContent = "Users");
          }
        });
        var r = document.querySelector('button[aria-label="Views"]'),
          n = document.querySelector('button[aria-label="Visitors"]'),
          i = document.querySelector('button[aria-label="Users"]'),
          a = document.querySelector('button[aria-label="Posts"]');
        r &&
          n &&
          i &&
          a &&
          (e.appendChild(r),
          e.appendChild(n),
          e.appendChild(i),
          e.appendChild(a),
          e.setAttribute("data-reordered", "1"));
      }
    }
  }
  (setTimeout(function () {
    clearInterval(b);
  }, 3e4),
    setTimeout(f, 1500));
  var m = setInterval(function () {
    f();
  }, 3e3);
  (setTimeout(function () {
    clearInterval(m);
  }, 3e4),
    window._metricTrackerSetup ||
      ((window._metricTrackerSetup = !0),
      (window._activeMetric = "Visitors"),
      document.addEventListener(
        "click",
        function (t) {
          var e = t.target.closest ? t.target.closest("button[aria-label]") : null;
          if (e) {
            var r = e.getAttribute("aria-label");
            -1 !== ["Views", "Visitors", "Users", "Posts"].indexOf(r) && (window._activeMetric = r);
          }
        },
        !0,
      )),
    (function () {
      function t() {
        for (var e = document.querySelectorAll("div"), r = null, n = 0; n < e.length; n++) {
          var i = e[n].textContent;
          if (
            -1 !== i.indexOf("total") &&
            -1 !== i.indexOf("/day avg") &&
            0 === e[n].children.length
          ) {
            r = e[n];
            break;
          }
        }
        if (r && !document.getElementById("chart-briefing")) {
          var a = document.querySelectorAll(
              'button[aria-label="Views"], button[aria-label="Visitors"], button[aria-label="Users"], button[aria-label="Posts"]',
            ),
            o = document.createElement("div");
          ((o.id = "chart-briefing"),
            (o.style.cssText =
              "margin-top:12px;padding:14px 16px;border-radius:14px;background:rgba(120,120,128,0.12);border:1px solid rgba(255,255,255,0.1);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:13px;line-height:1.5;text-align:left;"));
          var l = r.textContent,
            s = l.match(/([\d,]+) total/),
            c = l.match(/([\d.]+)\/day avg/),
            u = l.match(/peak ([\d,]+) on ([\d-]+)/),
            d = s ? s[1] : "0",
            b = c ? c[1] : "0",
            f = u ? u[1] : "0",
            m = u ? u[2] : "",
            h = "activity",
            p = document.querySelector('button[aria-label="Views"]');
          if (p) {
            var v = p.parentElement;
            if (v) Array.prototype.slice.call(v.querySelectorAll("button"));
          }
          var g = "visitors";
          "Views" === (h = window._activeMetric || "visitors")
            ? (g = "page views")
            : "Visitors" === h
              ? (g = "unique visitors")
              : "Users" === h
                ? (g = "new users")
                : "Posts" === h && (g = "posts & replies");
          var y =
            '<div style="font-weight:700;margin-bottom:6px;opacity:0.9;">What this shows</div>';
          y += '<div style="opacity:0.75;">';
          var A = parseInt(d.replace(/,/g, "")) || 0,
            x = parseInt(f.replace(/,/g, "")) || 0,
            w = (function (t) {
              if (!t || -1 === t.indexOf("-")) return t;
              var e = t.split("-"),
                r = parseInt(e[0]) - 1,
                n = parseInt(e[1]);
              if (r < 0 || r > 11 || !n) return t;
              var i = "th";
              return (
                1 === n || 21 === n || 31 === n
                  ? (i = "st")
                  : 2 === n || 22 === n
                    ? (i = "nd")
                    : (3 !== n && 23 !== n) || (i = "rd"),
                [
                  "January",
                  "February",
                  "March",
                  "April",
                  "May",
                  "June",
                  "July",
                  "August",
                  "September",
                  "October",
                  "November",
                  "December",
                ][r] +
                  " " +
                  n +
                  i
              );
            })(m);
          if (0 === A)
            y +=
              "No " +
              g +
              " yet in the last 30 days. Once activity picks up, you'll see the trend here.";
          else {
            if (
              ((y += "<strong>" + d + "</strong> " + g + " in the last 30 days"),
              (y += " (" + b + "/day avg)."),
              x > 0)
            ) {
              var M = Math.round((x / A) * 100);
              ((y += " Peak was <strong>" + f + "</strong> on <strong>" + w + "</strong>"),
                M >= 50
                  ? ((y +=
                      " — that's <strong>" + M + "%</strong> of all activity in a single day. "),
                    (y +=
                      "Something drove a spike then — check what you posted or shared that day."))
                  : (y += "."));
            }
            if (m)
              (m !== new Date().toISOString().slice(0, 10).slice(5) && "10-11" !== m) ||
                (y += " The spike is <strong>today</strong> — momentum is building right now.");
          }
          ((y += "</div>"),
            (o.innerHTML = y),
            (o.style.marginBottom = "2px"),
            (o.style.marginTop = "2px"),
            r.parentElement.insertBefore(o, r.nextSibling),
            a.forEach(function (e) {
              e.addEventListener("click", function () {
                setTimeout(function () {
                  var e = document.getElementById("chart-briefing");
                  (e && e.remove(), t());
                }, 300);
              });
            }));
        }
      }
      try {
        mpWatchScopes(new MutationObserver(function () {
          document.getElementById("chart-briefing") || t();
        }), function () {
          document.getElementById("chart-briefing") || t();
        });
      } catch (t) {}
      setTimeout(t, 2e3);
      var e = setInterval(function () {
        document.getElementById("chart-briefing") ? clearInterval(e) : t();
      }, 5e3);
    })(),
    (function () {
      if (!document.getElementById("dash-spacing-css")) {
        var t = document.createElement("style");
        ((t.id = "dash-spacing-css"),
          (t.textContent =
            "\n      /* Briefing box: tight spacing above and below */\n      #chart-briefing {\n        margin-top: 8px !important;\n        margin-bottom: 10px !important;\n      }\n      /* Countries section: flush left, tight to title */\n      #countries-section {\n        margin-top: 10px !important;\n        margin-left: 0 !important;\n        margin-right: 0 !important;\n        padding-left: 0 !important;\n        padding-right: 0 !important;\n        width: 100% !important;\n      }\n      #countries-section > div:first-child {\n        margin-bottom: 4px !important;\n        padding-left: 0 !important;\n      }\n      #countries-list {\n        padding: 0 !important;\n        margin: 0 !important;\n        width: 100% !important;\n      }\n      #countries-list > div {\n        margin-left: 0 !important;\n        margin-right: 0 !important;\n        width: 100% !important;\n        box-sizing: border-box !important;\n      }\n      /* Break out of parent padding to align flush left */\n      #countries-section.flush-fix {\n        margin-left: var(--parent-pad, 0) !important;\n        margin-right: var(--parent-pad, 0) !important;\n        width: calc(100% - 2 * var(--parent-pad, 0)) !important;\n      }\n    "),
          document.head.appendChild(t));
      }
    })());
  try {
    mpWatchScopes(new MutationObserver(function () {
      var t = !1;
      (document.querySelectorAll("div").forEach(function (e) {
        "Newest Users" === e.textContent.trim() && 0 === e.children.length && (t = !0);
      }),
        t &&
          !document.getElementById("countries-section") &&
          "function" == typeof addCountriesSection &&
          addCountriesSection());
    }), function () {
      var t = !1;
      (document.querySelectorAll("div").forEach(function (e) {
        "Newest Users" === e.textContent.trim() && 0 === e.children.length && (t = !0);
      }),
        t &&
          !document.getElementById("countries-section") &&
          "function" == typeof addCountriesSection &&
          addCountriesSection());
    });
  } catch (t) {}
  var h = null;
  try {
    mpWatchScopes(new MutationObserver(function () {
      (h && clearTimeout(h),
        (h = setTimeout(function () {
          u();
        }, 400)));
    }), function () {
      (h && clearTimeout(h),
        (h = setTimeout(function () {
          u();
        }, 400)));
    });
  } catch (t) {}
})();
