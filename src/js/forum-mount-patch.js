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
            '<path d="M15.5 18C15.5 19.933 13.933 21.5 12 21.5C10.067 21.5 8.5 19.933 8.5 18"/><path d="M19.2311 18H4.76887C3.79195 18 3 17.208 3 16.2311C3 15.762 3.18636 15.3121 3.51809 14.9803L4.12132 14.3771C4.68393 13.8145 5 13.0514 5 12.2558V9.5C5 5.63401 8.13401 2.5 12 2.5C15.866 2.5 19 5.634 19 9.5V12.2558C19 13.0514 19.3161 13.8145 19.8787 14.3771L20.4819 14.9803C20.8136 15.3121 21 15.762 21 16.2311C21 17.208 20.208 18 19.2311 18Z"/>'),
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
              '<path d="M12 21.5C17.2467 21.5 21.5 17.2467 21.5 12C21.5 6.75329 17.2467 2.5 12 2.5C6.75329 2.5 2.5 6.75329 2.5 12C2.5 13.3377 2.66372 14.5604 3.1189 15.6954C3.81756 17.4374 3.68195 18.9241 2.5 20.5C3.86146 21.1644 5.86811 21.1419 7 20.0725C8.45323 20.9748 10.1636 21.5 12 21.5Z" stroke-linecap="square"/><path d="M12.2 12.0002H12M7.69961 11.9999H7.49961M16.6996 11.9999H16.4996M12.4 12.0002C12.4 12.2212 12.2209 12.4002 12 12.4002C11.7791 12.4002 11.6 12.2212 11.6 12.0002C11.6 11.7793 11.7791 11.6002 12 11.6002C12.2209 11.6002 12.4 11.7793 12.4 12.0002ZM7.89961 11.9999C7.89961 12.2208 7.72052 12.3999 7.49961 12.3999C7.2787 12.3999 7.09961 12.2208 7.09961 11.9999C7.09961 11.7789 7.2787 11.5999 7.49961 11.5999C7.72052 11.5999 7.89961 11.7789 7.89961 11.9999ZM16.8996 11.9999C16.8996 12.2208 16.7205 12.3999 16.4996 12.3999C16.2787 12.3999 16.0996 12.2208 16.0996 11.9999C16.0996 11.7789 16.2787 11.5999 16.4996 11.5999C16.7205 11.5999 16.8996 11.7789 16.8996 11.9999Z"/>')
          : -1 !== r.indexOf("M4 6a2 2 0 0 1 2-2h12")
            ? ((n =
                '<circle cx="12" cy="12" r="10"/><path d="M8 12C8 18 12 22 12 22C12 22 16 18 16 12C16 6 12 2 12 2C12 2 8 6 8 12Z"/><path d="M21 15H3"/><path d="M21 9H3"/>'),
              t.setAttribute("aria-label", "Globe"))
            : -1 !== r.indexOf('cx="12" cy="12" r="3"') &&
              (n =
                '<path d="M3.95631 10.5829L3.03254 9.07084C2.74505 8.60024 2.7389 8.00978 3.01652 7.5333L3.63533 6.47124C3.90953 6.00064 4.41721 5.71571 4.96162 5.7269L6.69131 5.76245C6.92616 5.76728 7.15379 5.68727 7.34333 5.54846C7.79531 5.21745 8.28334 4.93276 8.80042 4.70139C9.01191 4.60675 9.19222 4.45165 9.30469 4.24903L10.1203 2.77965C10.3847 2.30328 10.8865 2.00781 11.4312 2.00781H12.6937C13.2384 2.00781 13.7403 2.30329 14.0047 2.77966L14.8202 4.24902C14.9327 4.45165 15.113 4.60675 15.3245 4.70139C15.8416 4.93274 16.3296 5.2174 16.7815 5.54838C16.9711 5.68718 17.1987 5.76718 17.4336 5.76235L19.1634 5.72676C19.7078 5.71557 20.2155 6.00049 20.4897 6.47111L21.1085 7.53314C21.3862 8.00963 21.38 8.60009 21.0925 9.07068L20.1687 10.5828C20.0481 10.7803 20.002 11.0134 20.0235 11.2439C20.0707 11.7486 20.0707 12.267 20.0235 12.7717C20.002 13.0022 20.0481 13.2353 20.1687 13.4329L21.0924 14.9448C21.3799 15.4154 21.3861 16.0058 21.1084 16.4823L20.4896 17.5444C20.2154 18.015 19.7077 18.2999 19.1633 18.2887L17.4338 18.2531C17.1989 18.2483 16.9713 18.3283 16.7817 18.4671C16.3297 18.7982 15.8416 19.0829 15.3245 19.3142C15.113 19.4089 14.9327 19.564 14.8202 19.7666L14.0047 21.236C13.7403 21.7123 13.2384 22.0078 12.6937 22.0078H11.4312C10.8866 22.0078 10.3847 21.7123 10.1203 21.236L9.30468 19.7665C9.19222 19.5639 9.01191 19.4088 8.80042 19.3142C8.28329 19.0828 7.79519 18.798 7.34316 18.467C7.15362 18.3282 6.92597 18.2482 6.69111 18.253L4.96175 18.2886C4.41733 18.2998 3.90963 18.0148 3.63543 17.5442L3.01663 16.4822C2.739 16.0057 2.74515 15.4152 3.03264 14.9446L3.95631 13.4327C4.07699 13.2351 4.12309 13.002 4.10154 12.7715C4.05437 12.267 4.05438 11.7486 4.10154 11.244C4.12308 11.0135 4.07699 10.7805 3.95631 10.5829Z"/><circle cx="12.0625" cy="12.0078" r="3.5"/>'),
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
              '<path d="M21.544 11.045C21.848 11.4713 22 11.6845 22 12C22 12.3155 21.848 12.5287 21.544 12.955C20.1779 14.8706 16.6892 19 12 19C7.31078 19 3.8221 14.8706 2.45604 12.955C2.15201 12.5287 2 12.3155 2 12C2 11.6845 2.15201 11.4713 2.45604 11.045C3.8221 9.12944 7.31078 5 12 5C16.6892 5 20.1779 9.12944 21.544 11.045Z"/><path d="M15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15C13.6569 15 15 13.6569 15 12Z"/>')
          : "Visitors" === r || -1 !== n.indexOf("M17 21v-2a4 4 0 0 0-4-4H5")
            ? (i =
                '<path d="M18.4995 20.5C18.2663 17.5685 15.8417 15.2477 12.808 15.0521L11.9995 15C11.7107 15.0076 11.4416 15.0178 11.1877 15.0298C8.18075 15.1723 5.7304 17.5974 5.49951 20.5"/><path d="M15.2495 9.25C15.2495 11.0449 13.7944 12.5 11.9995 12.5C10.2046 12.5 8.74952 11.0449 8.74952 9.25C8.74952 7.45507 10.2046 6 11.9995 6C13.7944 6 15.2495 7.45507 15.2495 9.25Z"/><path d="M5.50249 8.5C5.17908 7.99485 4.99158 7.39432 4.99158 6.75C4.99158 4.95507 6.44665 3.5 8.24157 3.5C8.68752 3.5 9.1125 3.58982 9.49939 3.75235"/><path d="M18.4963 8.5C18.8197 7.99485 19.0072 7.39432 19.0072 6.75C19.0072 4.95507 17.5521 3.5 15.7572 3.5C15.3113 3.5 14.8863 3.58982 14.4994 3.75235"/><path d="M22.0007 17.9996C21.8208 15.7374 19.9995 13.5 17.9995 13"/><path d="M1.99927 17.9996C2.17923 15.7374 4.00049 13.5 6.00049 13"/>')
            : "Messages" === r || -1 !== n.indexOf("M21 15a2 2 0 0 1-2 2H7l-4 4V5")
              ? (i =
                  '<path d="M21.9598 12.9919C21.6856 17.2342 18.3536 20.6134 14.1706 20.8915C13.4574 20.9389 12.7285 21.001 12 21.001C10.4054 21.001 8.95127 20.8637 7.44544 20.2902C7.44544 20.2902 5.56108 21.7589 3.69962 21.4587C3.31009 21.3959 3.11532 21.3644 3.00091 21.1343C2.8865 20.9042 3.00788 20.6756 3.25063 20.2185C3.65964 19.4483 3.92248 18.6737 3.80076 17.8306C3.73703 17.3892 3.50433 16.9974 3.27644 16.6136L3.26529 16.5948C2.62637 15.5188 2.12462 14.2975 2.04024 12.9919C1.98659 12.1617 1.98659 11.3019 2.04024 10.4717C2.31441 6.22935 5.64639 2.85011 9.8294 2.57205C11.2536 2.47738 12.7435 2.47719 14.1706 2.57205C18.3536 2.85011 21.6856 6.22935 21.9598 10.4717C22.0134 11.3019 22.0134 12.1617 21.9598 12.9919Z"/><path d="M8.75 14.501H15.25M8.75 9.50098H12.25"/>')
              : ("New Users" !== r && -1 === n.indexOf("M16 21v-2a4 4 0 0 0-4-4H5")) ||
                (i =
                  '<path d="M3 20.5002C3.28417 16.8058 6.3 13.7193 10.0008 13.5379C10.3134 13.5226 10.6446 13.5097 11 13.5L11.995 13.5663C12.6939 13.6129 13.3665 13.7543 14 13.9777"/><path d="M18 15.5V21.5M21 18.5L15 18.5"/><circle cx="11" cy="6.5" r="4"/>'),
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
