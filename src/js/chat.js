/* mpTwoTap: the Sign out pattern (per dc), shared with the dashboard. First tap arms the button
   ("Tap again to …", .is-confirm), a second tap runs go(); a tap anywhere else resets it. */
(function () {
  /* per dc (t648u): a sent GIF is a bare KLIPY media link; text-only places (notifications, activity) say "GIF" */
  window.mpMediaText = function (t) { return String(t == null ? "" : t).replace(/https:\/\/static\d?\.klipy\.com\/[^\s]+/g, "GIF"); };
  if (window.mpTwoTap) return;
  window.mpTwoTap = function (k, armed, go) {
    var t = k.querySelector("span") || k;
    /* per dc, Dec 6 (polish): the label cross-fades, the pill fills red and a bar along its foot counts the 3s down */
    function swap(txt, html) {
      var rm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      html ? (t.innerHTML = txt) : (t.textContent = txt);
      !rm && t.animate && t.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 250, easing: "cubic-bezier(.32,.72,0,1)" });
    }
    /* per dc, Dec 6c: no countdown; it stays armed until a second tap, or a tap anywhere else puts it back */
    function off() { document.removeEventListener("pointerdown", k._mpOut, true); k._mpOut = null; }
    if (!k.classList.contains("is-confirm")) {
      k._mpIdle = t.innerHTML; k.classList.add("is-confirm"); swap(armed); clearTimeout(k._t);
      try { window.haptic && window.haptic(8); } catch (e) {}
      k._mpOut = function (e) {
        if (k.contains(e.target)) return;
        off();
        if (k.classList.contains("is-confirm")) { k.classList.remove("is-confirm"); k.isConnected && swap(k._mpIdle, !0); }
      };
      document.addEventListener("pointerdown", k._mpOut, true);
      return;
    }
    off(); clearTimeout(k._t); k.classList.remove("is-confirm"); t.innerHTML = k._mpIdle; go();
  };
})();
/* mpHide: per-viewer hidden users (localStorage; no Worker prefs endpoint exists) */
(function () {
  if (window.mpHide) return;
  var KEY = "mp_hidden_v1";
  function all() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function vk() { return H.viewer || "anon"; }
  function load() { var a = all()[vk()]; return Array.isArray(a) ? a : []; }
  function save(a) { try { var o = all(); o[vk()] = a; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function low(u) { return String(u || "").replace(/^@/, "").toLowerCase(); }
  var H = {
    viewer: null,
    list: load,
    is: function (u) { if (!H.viewer) return !1; u = low(u); return !!u && load().some(function (x) { return x.u === u; }); },
    hide: function (u, id) { if (!H.viewer) return; u = low(u); if (!u) return; var a = load().filter(function (x) { return x.u !== u; }); a.push({ u: u, id: id != null && id !== "" ? id : null, at: Date.now() }); save(a); H.emit(); },
    unhide: function (u) { if (!H.viewer) return; u = low(u); save(load().filter(function (x) { return x.u !== u; })); H.emit(); },
    /* rename-safe: if a stored entry has this numeric id under an old handle, move it to the new handle */
    seen: function (u, id) { if (!H.viewer || id == null || id === "") return; u = low(u); var a = load(), ch = !1; a.forEach(function (x) { x.id != null && String(x.id) === String(id) && x.u !== u && ((x.u = u), (ch = !0)); }); ch && (save(a), H.emit()); },
    setViewer: function (v) { v = low(v) || null; if (v === H.viewer) return; H.viewer = v; try { v && localStorage.setItem("mp_hide_viewer", v); } catch (e) {} H.emit(); },
    filt: function (r) { if (!r) return r; var o = {}, any = !1; Object.keys(r).forEach(function (k) { H.is(k) ? (any = !0) : (o[k] = r[k]); }); return any ? o : r; },
    css: function () {
      var st = document.getElementById("mp-hide-css");
      st || ((st = document.createElement("style")), (st.id = "mp-hide-css"), document.head.appendChild(st));
      st.textContent = H.viewer ? load().map(function (x) { var q = '"' + x.u.replace(/["\\]/g, "\\$&") + '" i'; return '.chat-msg[data-user=' + q + '],.chat-typing-user[data-user=' + q + ']{display:none!important}'; }).join("\n") : "";
    },
    emit: function () { H.css(); try { window.dispatchEvent(new CustomEvent("mp-hidden-change")); } catch (e) {} },
    /* Toast (per dc, #462): a slim glass pill the width of the nav, just above it, with an info bubble on the
       left; it pops in, and fades away (tap to dismiss). */
    toast: function (msg, undo, label, options) {
      options=options||{};
      var old = document.querySelector(".mp-toast");
      if(old&&old._dismiss)old._dismiss(true);
      else if(old){clearTimeout(old._t);old.remove();}
      var t = document.createElement("div"); t.className = "mp-toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite");
      var ic = document.createElement("i"); ic.className = "mp-toast-i"; ic.setAttribute("aria-hidden", "true");
      ic.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7.1" r="1.55"/><path d="M10.1 10.4h2.6c.44 0 .8.36.8.8v5.6h.9a.85.85 0 0 1 0 1.7h-4.3a.85.85 0 0 1 0-1.7h.9v-4.7h-.9a.85.85 0 0 1 0-1.7Z"/></svg>';
      var sp = document.createElement("span"); sp.className = "mp-toast-t"; sp.textContent = msg;
      if(options.icon){ic.replaceChildren(options.icon);ic.classList.add("is-avatar");}
      t.append(ic,sp);
      if(options.onTap){
        t.classList.add("is-action");
        var hit=document.createElement("button");hit.type="button";hit.className="mp-toast-hit";hit.setAttribute("aria-label",options.actionLabel||msg);
        hit.addEventListener("click",function(e){e.stopPropagation();hide();options.onTap();});
        t.appendChild(hit);
      }
      if (undo) { var b = document.createElement("button"); b.type = "button"; b.textContent = label || "Undo"; b.addEventListener("click", function (e) { e.stopPropagation(); undo(); hide(); }); t.appendChild(b); }
      /* match the nav: its width, sitting just above it (or near the bottom edge when the nav is away), and above
         the Globe reply pill when it is on screen (#467). It follows whichever bar is there while it shows, so it
         glides to the new spot when the page changes under it (dc, Dec 3). */
      var lastB = "", lastW = "";
      function place() {
        try {
          var d = document.getElementById("mp-dock"), r = d && d.getClientRects().length && !d.classList.contains("mpd-away") ? d.getBoundingClientRect() : null;
          var rb = document.querySelector(".fd-rbar") || document.querySelector("body:has(#cart.on)>#checkout-row"), rr = rb && rb.isConnected && rb.getClientRects().length ? rb.getBoundingClientRect() : null;
          if (rr && (rr.width < 2 || rr.top >= window.innerHeight)) rr = null;
          var top = r ? r.top : window.innerHeight; if (rr && rr.top < top) top = rr.top;
          var b = Math.round(window.innerHeight - top + 10) + "px", w = r && r.width > 120 ? Math.round(r.width) + "px" : "";
          if (!r && !rr) b = "";
          if (b !== lastB) { t.style.bottom = b; lastB = b; }
          if (w !== lastW) { t.style.width = w; lastW = w; }
        } catch (e) {}
      }
      place();
      (function follow() { if (t._gone || !t.isConnected && t._shown) return; t._shown = t.isConnected || t._shown; place(); requestAnimationFrame(follow); })();
      function finish(){
        if(t._done)return;t._done=true;t.remove();
        if(options.onDismiss)setTimeout(options.onDismiss,0);
      }
      function hide(immediate){
        if(t._gone){if(immediate===true)finish();return;}
        t._gone=true;clearTimeout(t._t);
        if(immediate===true){finish();return;}
        t.classList.remove("is-in");t.classList.add("is-out");setTimeout(finish,320);
      }
      t._dismiss=hide;
      t.addEventListener("click",function(){hide();});
      document.body.appendChild(t);
      requestAnimationFrame(function(){requestAnimationFrame(function(){if(!t._gone)t.classList.add("is-in");});});
      t._t=setTimeout(hide,options.duration||(undo?4200:2800));
    },
    /* small glass action menu anchored to an element */
    menu: function (anchor, items, variant) {
      var prev = document.querySelector(".mp-ctx-menu");
      var same = prev && prev._ctxAnchor === anchor && !prev.classList.contains("is-out");
      if (prev) prev._close(true);
      if (same) return;
      var avatar = variant === "avatar";
      var m = document.createElement("div"), closed = false;
      m.className = "chat-plus-menu mp-ctx-menu" + (avatar ? " mp-avatar-menu" : ""); m.setAttribute("role", "menu"); m._ctxAnchor = anchor;
      function close(immediate) {
        if (closed) { if (immediate) m.remove(); return; }
        closed = true;
        document.removeEventListener("pointerdown", out, true); document.removeEventListener("keydown", esc, true);
        window.removeEventListener("scroll", scroll, true); window.removeEventListener("resize", resize);
        window.removeEventListener("hashchange", resize);
        anchor.setAttribute("aria-expanded", "false");
        if (immediate || avatar && matchMedia("(prefers-reduced-motion: reduce)").matches) m.remove();
        else {
          if (avatar) { m.inert = true; m.setAttribute("aria-hidden", "true"); }
          m.classList.remove("is-in"); m.classList.add("is-out");
          setTimeout(function () { m.remove(); }, 180);
        }
      }
      function out(e) { if (!m.contains(e.target) && !anchor.contains(e.target)) close(); }
      function esc(e) { if (e.key === "Escape") { e.preventDefault(); close(); if (anchor.isConnected) anchor.focus({preventScroll:true}); } }
      function scroll(e) { if (!(e.target instanceof Node) || !m.contains(e.target)) close(true); }
      function resize() { close(true); }
      m._close = close;
      items.forEach(function (it, i) {
        if (i && variant !== "avatar") { var sp = document.createElement("div"); sp.className = "chat-pmenu-sep"; m.appendChild(sp); }
        var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem");
        b.className = "chat-pmenu-row" + (it.danger ? " is-danger" : "");
        b.innerHTML = (it.icon || "") + "<span></span>"; b.querySelector("span").textContent = it.label;
        b.addEventListener("click", function (e) { e.stopPropagation(); close(true); it.run(); }); m.appendChild(b);
      });
      document.body.appendChild(m);
      var r = anchor.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
      m.style.maxWidth = Math.max(0,vw-16) + "px"; m.style.maxHeight = Math.max(80,vh-160) + "px"; m.style.overflowY = "auto";
      var h = m.offsetHeight, w = m.offsetWidth, up = r.top-h-8 >= 80;
      var left = Math.max(8,Math.min(avatar ? r.left+(r.width-w)/2 : r.left,vw-w-8)), top = Math.max(80,Math.min(up?r.top-h-8:r.bottom+8,vh-h-8));
      m.style.position="fixed"; m.style.left=left+"px"; m.style.top=top+"px"; m.style.bottom="auto"; m.style.zIndex="2147483000";
      m.style.transformOrigin=(r.left+r.width/2-left)+"px "+(up?"100%":"0");
      anchor.setAttribute("aria-expanded","true");
      if (avatar) { m.dataset.avatarPlacement = up ? "above" : "below"; m.classList.add("is-in"); }
      else requestAnimationFrame(function () { if (!closed) m.classList.add("is-in"); });
      document.addEventListener("pointerdown",out,true); document.addEventListener("keydown",esc,true);
      window.addEventListener("scroll",scroll,true); window.addEventListener("resize",resize); window.addEventListener("hashchange",resize);
      return m;
    },
  };
  window.mpHide = H;
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", H.css) : H.css();
})();
!(function () {
  "use strict";
  // CSP: no inline handlers. Inputs rendered readonly (autofill guard) unlock on focus.
  document.addEventListener(
    "focusin",
    function (ev) {
      var x = ev.target;
      x && x.hasAttribute && x.hasAttribute("data-ro-unlock") && x.removeAttribute("readonly");
    },
    !0,
  );
  // X sign-in/link return (#x_code= / #x_error= / #x_link_confirm=):
  // capture the hash NOW, while this script evaluates. app.js routes
  // "#x_..." to the chat view and rewrites the URL to "#chat" before
  // DOMContentLoaded, so reading location.hash later lost the code.
  var xReturnHash = (function () {
    try {
      var h = location.hash || "";
      return /(^#|&)x_(code|error|token|link_confirm|linked)=/.test(h) ? h : "";
    } catch (e) {
      return "";
    }
  })();
  var e = "https://api.misereperdue.com",
    t = "Rkc1RmlJQWwtdFJTOVhudlczanc6MTpjaQ",
    n = "https://api.misereperdue.com/api/x/callback",
    a =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
    r = "chat_token",
    o = "chat_device";
  function i() {
    try {
      var e = localStorage.getItem(o);
      return (
        e ||
          ((e = "d-" + Math.random().toString(36).slice(2) + Date.now().toString(36)),
          localStorage.setItem(o, e)),
        e
      );
    } catch (e) {
      return "";
    }
  }
  var c = null,
    s = null,
    l = !1,
    d = null,
    u = Object.create(null),
    m = 0,
    p = null,
    h = 0,
    v = !1,
    f = !1,
    g = null,
    b = null,
    y = null,
    w = null,
    C = !1;
  function x(e) {
    return String(null == e ? "" : e)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function E(t, n) {
    n = n || {};
    var a = { "Content-Type": "application/json" },
      tk = n.token !== void 0 ? n.token : d; // n.token: explicit token (sign-out runs after d is cleared)
    tk && (a.Authorization = "Bearer " + tk);
    try {
      var did = i();
      did && (a["X-Device-Id"] = did);
    } catch (e) {}
    var r = null,
      o = { method: n.method || "GET", headers: a, body: n.body ? JSON.stringify(n.body) : void 0 };
    if (n.priority === "low") o.priority = "low";
    try {
      if(n.signal){o.signal=n.signal;}
      else if (window.AbortController) {
        var i = new AbortController();
        ((o.signal = i.signal),
          (r = setTimeout(function () {
            try {
              i.abort();
            } catch (e) {}
          }, 2e4)));
      }
    } catch (e) {}
    function c() {
      r && (clearTimeout(r), (r = null));
    }
    return fetch(e + t, o).then(
      function (e) {
        (c(), n.quiet || Mt(!1));
        var t = "";
        try {
          t = e.headers.get("content-type") || "";
        } catch (e) {}
        if (t.indexOf("application/json") < 0) {
          var responseError = new Error("Request failed" + (e.status ? " (" + e.status + ")" : ""));
          throw ((responseError.status = e.status || 0), responseError);
        }
        return e.json();
      },
      function (e) {
        throw (c(), !n.quiet && e && !e.status && Mt(!0), e);
      },
    );
  }
  function k(e, t) {
    t = t || {};
    var n = document.querySelector(".mp-dialog-back");
    n && n.parentNode && n.parentNode.removeChild(n);
    var a = document.createElement("div");
    a.className = "mp-dialog-back";
    var r = document.createElement("div");
    ((r.className = "mp-dialog"), r.setAttribute("role", "dialog"));
    var o = document.createElement("div");
    ((o.className = "mp-dialog-title"),
      (o.textContent = String(null == e ? "" : e)),
      r.appendChild(o));
    var i = document.createElement("div");
    i.className = "mp-dialog-actions";
    var c = function () {
      a.parentNode && a.parentNode.removeChild(a);
    };
    if (t.cancelText) {
      var s = document.createElement("button");
      ((s.type = "button"),
        (s.className = "mp-dialog-cancel"),
        (s.textContent = t.cancelText),
        s.addEventListener("click", function () {
          (c(), t.onCancel && t.onCancel());
        }),
        i.appendChild(s));
    }
    var l = document.createElement("button");
    return (
      (l.type = "button"),
      (l.className = "mp-dialog-grant"),
      (l.textContent = t.okText || "OK"),
      l.addEventListener("click", function () {
        (c(), t.onOk && t.onOk());
      }),
      i.appendChild(l),
      r.appendChild(i),
      a.appendChild(r),
      a.addEventListener("click", function (e) {
        e.target === a && (c(), t.onCancel && t.onCancel());
      }),
      document.body.appendChild(a),
      a
    );
  }
  var L =
      "M22.1 12.0L21.7 12.9L21.0 13.6L20.3 14.2L20.0 14.9L20.1 15.8L20.4 16.8L20.2 17.8L19.6 18.3L18.5 18.5L17.6 18.6L16.9 18.9L16.4 19.7L16.0 20.6L15.4 21.4L14.6 21.6L13.6 21.2L12.8 20.7L12.0 20.4L11.2 20.7L10.4 21.2L9.4 21.6L8.6 21.4L8.0 20.6L7.6 19.7L7.1 18.9L6.4 18.6L5.5 18.5L4.4 18.3L3.8 17.8L3.6 16.8L3.9 15.8L4.0 14.9L3.7 14.2L3.0 13.6L2.3 12.9L1.9 12.0L2.3 11.1L3.0 10.4L3.7 9.8L4.0 9.1L3.9 8.2L3.6 7.2L3.8 6.2L4.4 5.7L5.5 5.5L6.4 5.4L7.1 5.1L7.6 4.3L8.0 3.4L8.6 2.6L9.4 2.4L10.4 2.8L11.2 3.3L12.0 3.6L12.8 3.3L13.6 2.8L14.6 2.4L15.4 2.6L16.0 3.4L16.4 4.3L16.9 5.1L17.6 5.4L18.5 5.5L19.6 5.7L20.2 6.2L20.4 7.2L20.1 8.2L20.0 9.1L20.3 9.8L21.0 10.4L21.7 11.1Z",
    S =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="seal" d="' +
      L +
      '"/><path class="vcheck" d="M8.5 12.3l2.1 2 4.9-5.2" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function M(e) {
    return "robot" === e
        ? '<span class="chat-badge" title="Bot" aria-label="Bot badge">🤖</span>'
        : "member" === e
          ? '<span class="chat-badge chat-badge-member" title="VIP" aria-label="VIP badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4h11l4 5.2h-19Z" fill="#ffe08a"/><path d="M9 4h6l1.8 5.2H7.2Z" fill="#fff4cc"/><path d="M2.5 9.2h4.7L12 21Z" fill="#f5b82e"/><path d="M7.2 9.2h9.6L12 21Z" fill="#ffcf4d"/><path d="M16.8 9.2h4.7L12 21Z" fill="#d98a0b"/><path d="M6.5 4h11l4 5.2L12 21 2.5 9.2Z" fill="none" stroke="#a86400" stroke-width=".8" stroke-linejoin="round"/></svg></span>'
          : "kitty" === e
              ? '<span class="chat-badge-kitty" title="Hello Kitty" aria-label="Hello Kitty badge"><img src="img/badge-kitty.png?v=2" alt=""></span>'
              : "mask" === e
                ? '<span class="chat-badge-mask" title="Sleep Mask" aria-label="Sleep Mask badge"><img src="img/badge-mask.png?v=2" alt=""></span>'
                : "every" === e
                  ? '<span class="chat-badge chat-badge-every" title="Everypower" aria-label="Everypower badge"><i class="cbe"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" fill-rule="evenodd" d="M6.6 6.4c2.6 0 4.1 2 5.4 3.8 1.3-1.8 2.8-3.8 5.4-3.8a5.6 5.6 0 0 1 0 11.2c-2.6 0-4.1-2-5.4-3.8-1.3 1.8-2.8 3.8-5.4 3.8a5.6 5.6 0 0 1 0-11.2Zm0 3.2a2.4 2.4 0 0 0 0 4.8c1.1 0 2-1 3.5-2.4-1.5-1.4-2.4-2.4-3.5-2.4Zm10.8 0c-1.1 0-2 1-3.5 2.4 1.5 1.4 2.4 2.4 3.5 2.4a2.4 2.4 0 0 0 0-4.8Z"/></svg></i></span>'
                : "verified" === e
                  ? '<span class="chat-verified" title="Verified" aria-label="Verified">' +
                    S +
                    "</span>"
                  : "";
  }
  var T = Object.create(null);
  function A(e, t) {
    return "robot" !== t || "grim" === e;
  }
  function N(e) {
    return e ? e.activeBadge === null ? null : e.activeBadge || (e.verified ? "verified" : null) : null;
  }
  function P(e) {
    var t = N(e);
    return t && !A(e.username, t) ? "" : t ? M(t) : "";
  }
  var I = { member: "VIP", verified: "07", kitty: "<3", every: "Everypower", mask: "V_V", robot: "Bot" },
    q = {
      member: "chat-badge-pill-vip",
      verified: "chat-badge-pill-07",
      kitty: "chat-badge-pill-kitty",
      every: "chat-badge-pill-every",
      mask: "chat-badge-pill-mask",
      robot: "chat-badge-pill-bot",
    };
  function O(e) {
    var t = N(e),
      n = t && I[t];
    return t && n && A(e.username, t)
      ? '<div class="' +
          ("chat-badge-pill" + (q[t] ? " " + q[t] : "")) +
          '"><i class="pill-ring" aria-hidden="true"></i>' +
          M(t) +
          "<span>" +
          x(n) +
          "</span></div>"
      : "";
  }
  function _(e) {
    var t = (e.user && T[e.user]) || e.badge || (e.verified ? "verified" : null);
    return t && !A(e.user, t) ? "" : t ? M(t) : "";
  }
  var H = "https://misereperdue.com";
  function j(e, t) {
    return new Promise(function (n) {
      var a = new Image();
      (t && (a.crossOrigin = "anonymous"),
        (a.onload = function () {
          n(a);
        }),
        (a.onerror = function () {
          n(null);
        }),
        (a.src = e));
    });
  }
  function R(e, t, n) {
    for (
      var a = String(t || "")
          .split(/\s+/)
          .filter(function (e) {
            return e;
          }),
        r = [],
        o = "",
        i = 0;
      i < a.length;
      i++
    ) {
      var c = o ? o + " " + a[i] : a[i];
      e.measureText(c).width <= n ? (o = c) : (o && r.push(o), (o = a[i]));
    }
    return (o && r.push(o), r);
  }
  function B(e, t, n) {
    var a, r, o;
    if (0 === t) a = r = o = n;
    else {
      var i = function (e, t, n) {
          return (
            n < 0 && (n += 1),
            n > 1 && (n -= 1),
            n < 1 / 6
              ? e + 6 * (t - e) * n
              : n < 0.5
                ? t
                : n < 2 / 3
                  ? e + (t - e) * (2 / 3 - n) * 6
                  : e
          );
        },
        c = n < 0.5 ? n * (1 + t) : n + t - n * t,
        s = 2 * n - c;
      ((a = i(s, c, e + 1 / 3)), (r = i(s, c, e)), (o = i(s, c, e - 1 / 3)));
    }
    return { r: Math.round(255 * a), g: Math.round(255 * r), b: Math.round(255 * o) };
  }
  function U(e) {
    var t = (function (e) {
      if (!e) return null;
      var t = 50,
        n = document.createElement("canvas");
      ((n.width = t), (n.height = t));
      var a,
        r = n.getContext("2d");
      r.drawImage(e, 0, 0, t, t);
      try {
        a = r.getImageData(0, 0, t, t).data;
      } catch (e) {
        return null;
      }
      for (var o = {}, i = null, c = 0, s = 0; s < a.length; s += 4)
        if (!(a[s + 3] < 128)) {
          var l = ((a[s] >> 4) << 8) | ((a[s + 1] >> 4) << 4) | (a[s + 2] >> 4);
          ((o[l] = (o[l] || 0) + 1), o[l] > c && ((c = o[l]), (i = l)));
        }
      if (null === i) return null;
      for (var d = 0, u = 0, m = 0, p = 0, h = 0; h < a.length; h += 4)
        a[h + 3] < 128 ||
          ((((a[h] >> 4) << 8) | ((a[h + 1] >> 4) << 4) | (a[h + 2] >> 4)) === i &&
            ((d += a[h]), (u += a[h + 1]), (m += a[h + 2]), p++));
      return p ? { r: d / p, g: u / p, b: m / p } : null;
    })(e);
    if (!t) return { base: { r: 10, g: 18, b: 48 }, mid: { r: 16, g: 30, b: 70 } };
    var n = (function (e, t, n) {
        var a = Math.max(e, t, n),
          r = Math.min(e, t, n),
          o = 0,
          i = 0,
          c = (a + r) / 2;
        if (a !== r) {
          var s = a - r;
          ((i = c > 0.5 ? s / (2 - a - r) : s / (a + r)),
            (o =
              a === e
                ? (t - n) / s + (t < n ? 6 : 0)
                : a === t
                  ? (n - e) / s + 2
                  : (e - t) / s + 4),
            (o /= 6));
        }
        return { h: o, s: i, l: c };
      })(t.r / 255, t.g / 255, t.b / 255),
      a = Math.min(0.45, Math.max(1.8 * n.s, 0.22));
    return { base: B(n.h, a, 0.16), mid: B(n.h, a, 0.26) };
  }
  function D(t) {
    return (function (t) {
      var n = t.hasAvatarImg
        ? e +
          "/api/avatarimg/" +
          encodeURIComponent(t.username) +
          "?v=" +
          (t.avatarV || 0) +
          "&size=512"
        : null;
      return Promise.all([
        n ? j(n, !0) : Promise.resolve(null),
        j("img/favicon.png", !1),
        j("img/default-avatar.jpg", !1),
      ]).then(function (e) {
        var n = e[0] || e[2],
          a = e[1],
          r = 1080,
          o = 1350,
          i = document.createElement("canvas");
        ((i.width = r), (i.height = o));
        var c = i.getContext("2d"),
          s = getComputedStyle(document.body).fontFamily,
          l = U(n),
          d = function (e) {
            return "rgb(" + e.r + "," + e.g + "," + e.b + ")";
          },
          u = c.createLinearGradient(0, 0, r, 675);
        (u.addColorStop(0, d(l.base)),
          u.addColorStop(0.5, d(l.mid)),
          u.addColorStop(1, d(l.base)),
          (c.fillStyle = u),
          c.fillRect(0, 0, r, o),
          a && c.drawImage(a, 940, 44, 96, 96),
          c.save(),
          (c.strokeStyle = "rgba(255,255,255,0.16)"),
          (c.lineWidth = 1),
          (function (e, t, n, a, r, o) {
            (e.beginPath(),
              e.moveTo(t + o, n),
              e.lineTo(t + a - o, n),
              e.arcTo(t + a, n, t + a, n + o, o),
              e.lineTo(t + a, n + r - o),
              e.arcTo(t + a, n + r, t + a - o, n + r, o),
              e.lineTo(t + o, n + r),
              e.arcTo(t, n + r, t, n + r - o, o),
              e.lineTo(t, n + o),
              e.arcTo(t, n, t + o, n, o),
              e.closePath());
          })(c, 940, 44, 96, 96, 22),
          c.stroke(),
          c.restore());
        var m = 72;
        for (
          c.font = "700 " + m + "px " + s;
          m > 40 && c.measureText(t.username || "").width > 900;
        )
          ((m -= 4), (c.font = "700 " + m + "px " + s));
        var p = m;
        c.font = "400 34px " + s;
        var h = R(c, t.bio || "", 800).slice(0, 2);
        if (h.length > 1 && R(c, t.bio || "", 800).length > 2) {
          for (var v = h[1]; v.length > 0 && c.measureText(v + "...").width > 800;)
            v = v.slice(0, -1);
          h[1] = v + "...";
        }
        var f = h.length > 0,
          g = 330,
          b = 540,
          y = 840 - (366 + p + (f ? 24 + 42 * h.length : 0)) / 2;
        if (
          (c.save(),
          c.beginPath(),
          c.arc(b, y, 165, 0, 2 * Math.PI),
          c.clip(),
          n
            ? c.drawImage(n, 375, y - 165, g, g)
            : ((c.fillStyle = "#1a2a55"), c.fillRect(375, y - 165, g, g)),
          c.restore(),
          "verified" === N(t))
        ) {
          var w = 3.5,
            C = y + 118.8;
          (c.save(),
            c.translate(616.8, C - 42),
            c.scale(w, w),
            (c.fillStyle = "#ffffff"),
            c.fill(new Path2D(L)),
            (c.strokeStyle = "#000000"),
            (c.lineWidth = 2.6),
            (c.lineCap = "round"),
            (c.lineJoin = "round"),
            c.beginPath(),
            c.moveTo(8.5, 12.3),
            c.lineTo(10.6, 14.3),
            c.lineTo(15.5, 9.1),
            c.stroke(),
            c.restore());
        }
        ((c.font = "700 " + m + "px " + s),
          (c.fillStyle = "#ffffff"),
          (c.textAlign = "center"),
          (c.textBaseline = "top"));
        var x = y + 165 + 36;
        if ((c.fillText(t.username || "", b, x), f)) {
          ((c.font = "400 34px " + s), (c.fillStyle = "#d3d3d3"));
          for (var E = x + p + 24, k = 0; k < h.length; k++) c.fillText(h[k], b, E + 42 * k);
        }
        return (
          (c.font = "400 20px " + s),
          (c.fillStyle = "#ffffff"),
          c.fillText("www.misereperdue.com", 540, 1238),
          i
        );
      });
    })(t)
      .then(function (e) {
        var n = function (e) {
          var n = {
            title: "Misère Perdue",
            text: "Check out " + (t.username || "") + " on Misère Perdue",
            url: H,
          };
          if (
            (e &&
              window.navigator &&
              navigator.share &&
              (!navigator.canShare || navigator.canShare({ files: [e] })) &&
              (n.files = [e]),
            window.navigator && navigator.share)
          )
            return navigator.share(n).catch(function () {});
          if (e) {
            var a = document.createElement("a");
            if (
              ((a.href = URL.createObjectURL(e)),
              (a.download = (t.username || "profile") + "-misereperdue.png"),
              document.body.appendChild(a),
              a.click(),
              a.remove(),
              window.navigator && navigator.clipboard)
            )
              return navigator.clipboard.writeText(H).catch(function () {});
          } else window.open(H, "_blank");
          return Promise.resolve();
        };
        return e.toBlob
          ? new Promise(function (a) {
              try {
                e.toBlob(function (e) {
                  a(
                    n(
                      e
                        ? new File(
                            [e],
                            (String(t.username || "profile").replace(/[^A-Za-z0-9_-]/g, "") ||
                              "profile") + "-misereperdue.png",
                            { type: "image/png" },
                          )
                        : null,
                    ),
                  );
                }, "image/png");
              } catch (e) {
                a(n(null));
              }
            })
          : n(null);
      })
      .catch(function () {
        return window.navigator && navigator.share
          ? navigator
              .share({
                title: "Misère Perdue",
                text: "Check out " + (t.username || "") + " on Misère Perdue",
                url: H,
              })
              .catch(function () {})
          : Promise.resolve();
      });
  }
  function z(e) {
    var t = document.createElement("button");
    return (
      (t.type = "button"),
      (t.className = "chat-sheet-share"),
      t.setAttribute("aria-label", "Share profile"),
      (t.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block" width="14" height="14" data-hi="float"><path d="M9.39584 4.5H8.35417C5.40789 4.5 3.93475 4.5 3.01946 5.37868C2.10417 6.25736 2.10417 7.67157 2.10417 10.5V14.5C2.10417 17.3284 2.10417 18.7426 3.01946 19.6213C3.93475 20.5 5.40789 20.5 8.35417 20.5H12.5608C15.5071 20.5 16.9802 20.5 17.8955 19.6213C18.4885 19.052 18.6973 18.2579 18.7708 17"/><path d="M16.1667 7V3.85355C16.1667 3.65829 16.3316 3.5 16.535 3.5C16.6326 3.5 16.7263 3.53725 16.7954 3.60355L21.5275 8.14645C21.7634 8.37282 21.8958 8.67986 21.8958 9C21.8958 9.32014 21.7634 9.62718 21.5275 9.85355L16.7954 14.3964C16.7263 14.4628 16.6326 14.5 16.535 14.5C16.3316 14.5 16.1667 14.3417 16.1667 14.1464V11H13.1157C8.875 11 7.3125 14.5 7.3125 14.5V12C7.3125 9.23858 9.64435 7 12.5208 7H16.1667Z"/></svg>'),
      (t.style.cssText =
        "position:absolute;top:10px;left:12px;width:32px;height:32px;flex:none;border-radius:999px;border:1px solid var(--stroke);background:var(--fill);color:var(--ink);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;"),
      t.addEventListener("click", function (n) {
        (n.stopPropagation(),
          t.disabled ||
            ((t.disabled = !0),
            (t.style.opacity = "0.5"),
            D(e).then(
              function () {
                ((t.disabled = !1), (t.style.opacity = ""));
              },
              function () {
                ((t.disabled = !1), (t.style.opacity = ""));
              },
            )));
      }),
      t
    );
  }
  function F(e) {
    return (
      (function (e) {
        return e && "dc" === e.toLowerCase();
      })(e) ||
      (function (e) {
        return !!e && "member" === T[e];
      })(e)
    );
  }
  function V(e) {
    return !!e && "kitty" === T[e];
  }
  function W(e, t) {
    if (e) {
      for (var n = e.querySelectorAll(".kitty-heart"), a = 0; a < n.length; a++) n[a].remove();
      t = t || 8;
      for (var r = 0; r < t; r++) {
        var o = document.createElement("div");
        ((o.className = "kitty-heart"),
          o.setAttribute("aria-hidden", "true"),
          (o.textContent = "♥"));
        var i = Math.floor(4 * Math.random()),
          c = 10 + 80 * Math.random();
        (0 === i
          ? ((o.style.top = "-5px"), (o.style.left = c + "%"))
          : 1 === i
            ? ((o.style.right = "-5px"), (o.style.top = c + "%"))
            : 2 === i
              ? ((o.style.bottom = "-5px"), (o.style.left = c + "%"))
              : ((o.style.left = "-5px"), (o.style.top = c + "%")),
          (o.style.fontSize = 7 + 5 * Math.random() + "px"),
          (o.style.animationDelay = 1.8 * Math.random() + "s"),
          (o.style.animationDuration = 1.5 + Math.random() + "s"),
          e.appendChild(o));
      }
    }
  }
  function Z(e, t, n) {
    if (e) {
      for (var a = e.querySelectorAll(".owner-sparkle-star"), r = 0; r < a.length; r++)
        a[r].remove();
      t = t || 8;
      for (var o = 0; o < t; o++) {
        var i,
          c,
          s = document.createElement("div");
        if (
          ((s.className = "owner-sparkle-star"),
          s.setAttribute("aria-hidden", "true"),
          (s.textContent = "✦"),
          n)
        ) {
          i = o % 4;
          var l = Math.ceil(t / 4);
          c = ((Math.floor(o / 4) + 1) / (l + 1)) * 100;
        } else ((i = Math.floor(4 * Math.random())), (c = 10 + 80 * Math.random()));
        (0 === i
          ? ((s.style.top = "-5px"), (s.style.left = c + "%"))
          : 1 === i
            ? ((s.style.right = "-5px"), (s.style.top = c + "%"))
            : 2 === i
              ? ((s.style.bottom = "-5px"), (s.style.left = c + "%"))
              : ((s.style.left = "-5px"), (s.style.top = c + "%")),
          (s.style.fontSize = 7 + 5 * Math.random() + "px"),
          (s.style.animationDelay = 1.8 * Math.random() + "s"),
          (s.style.animationDuration = 1.5 + Math.random() + "s"),
          e.appendChild(s));
      }
    }
  }
  var G = null;
  function Y() {
    G ||
      (G = setInterval(function () {
        !document.hidden &&
          Te() &&
          (function () {
            if (!document.hidden) {
              for (
                var e = document.querySelectorAll(".chat-msg.owner-msg .chat-bubble"), t = 0;
                t < e.length;
                t++
              )
                e[t].querySelector(".owner-sparkle-star") || Z(e[t]);
              for (
                var n = document.querySelectorAll(".chat-msg.kitty-msg .chat-bubble"), a = 0;
                a < n.length;
                a++
              )
                n[a].querySelector(".kitty-heart") || W(n[a]);
            }
          })();
      }, 2e3));
  }
  function J(t, n, a, r) {
    var o = document.createElement("span");
    if (
      ((o.className = "chat-avatar-wrap"),
      t && s && t.toLowerCase() === String(s.username).toLowerCase() && window._myAvatarDataUrl)
    ) {
      var i = document.createElement("img");
      return (
        (i.className = "chat-avatar-img" + (a ? " " + a : "")),
        (i.alt = t),
        (i.decoding = "async"),
        (i.src = window._myAvatarDataUrl),
        o.appendChild(i),
        o
      );
    }
    if (null != r) {
      var c = document.createElement("img");
      ((c.className = "chat-avatar-img" + (a ? " " + a : "")),
        (c.alt = ""),
        (c.decoding = "async"),
        (c.loading = "lazy"),
        (c.src = (function (t, n) {
          return e + "/api/avatarimg/" + encodeURIComponent(t) + "?v=" + (parseInt(n, 10) || 0);
        })(t, r)),
        (c.onerror = function () {
          ((c.onerror = null), (c.src = "img/default-avatar.jpg"));
        }),
        o.appendChild(c));
    } else {
      var l = document.createElement("img");
      ((l.className = "chat-avatar-img" + (a ? " " + a : "")),
        (l.alt = ""),
        (l.decoding = "async"),
        (l.loading = "lazy"),
        (l.src = "img/default-avatar.jpg"),
        o.appendChild(l));
    }
    return o;
  }
  function X() {
    return s && s.hasAvatarImg ? s.avatarV : void 0;
  }
  function Q(e) {
    e.style.opacity = "0";
    var t = null;
    requestAnimationFrame(function n(a) {
      if (e.isConnected) {
        t || (t = a);
        var r = Math.min((a - t) / 400, 1),
          o = r < 0.5 ? 4 * r * r * r : 1 - Math.pow(-2 * r + 2, 3) / 2;
        ((e.style.opacity = String(o)), r < 1 && requestAnimationFrame(n));
      }
    });
  }
  function $(e, t) {
    var n = document.createElement("div");
    ((n.className = "chat-sheet-blur"),
      n.setAttribute("aria-hidden", "true"),
      e.appendChild(n),
      e.appendChild(t));
  }
  function K(t) {
    t &&
      E("/api/user/" + encodeURIComponent(t))
        .then(function (t) {
          if (t && t.ok && t.user) {
            var n = t.user;
            mpPBput(n);
            gt();
            var a = document.createElement("div");
            a.className = "chat-sheet-backdrop backdrop-enter";
            var r = document.createElement("div");
            r.className = "chat-sheet chat-user-sheet";
            var o = document.createElement("div");
            ((o.className = "chat-sheet-anim"),
              r.setAttribute("role", "dialog"),
              r.setAttribute("aria-label", "User profile"));
            var i = document.createElement("button");
            ((i.type = "button"),
              (i.className = "chat-sheet-x"),
              i.setAttribute("aria-label", "Close"),
              (i.innerHTML =
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block" width="14" height="14" data-hi="fade"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg>'),
              (i.style.cssText =
                "position:absolute;top:10px;right:12px;width:32px;height:32px;flex:none;border-radius:999px;border:1px solid var(--stroke);background:var(--fill);color:var(--ink);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;"),
              i.addEventListener("click", gt),
              r.appendChild(i),
              r.appendChild(z(n)));
            var c = document.createElement("div");
            c.className = "chat-sheet-big";
            var l = J(n.username, n.avatar, "lg", n.hasAvatarImg ? n.avatarV : void 0),
              d = O(n);
            if (!d) {
              var u = P(n);
              u && l.insertAdjacentHTML("beforeend", u);
            }
            (l.classList.add("chat-avatar-click"),
              l.setAttribute("role", "button"),
              l.setAttribute("tabindex", "0"),
              l.setAttribute("aria-label", "View larger avatar"));
            var m = function (t) {
              t && t.stopPropagation();
              var a = document.createElement("div");
              a.className = "avatar-expand-overlay";
              var r = n.hasAvatarImg
                ? e +
                  "/api/avatarimg/" +
                  encodeURIComponent(n.username) +
                  "?v=" +
                  (n.avatarV || 0) +
                  "&size=512"
                : null;
              if (r) {
                var o = document.createElement("img");
                ((o.className = "avatar-expand-img"),
                  (o.src = r),
                  (o.alt = n.username + "'s avatar"),
                  a.appendChild(o));
              } else {
                var i = document.createElement("div");
                ((i.className = "avatar-expand-img"),
                  (i.style.fontSize = "120px"),
                  (i.style.display = "flex"),
                  (i.style.alignItems = "center"),
                  (i.style.justifyContent = "center"),
                  (i.innerHTML =
                    '<img src="img/default-avatar.jpg" alt="" style="width:100%;height:100%;object-fit:cover;">'),
                  a.appendChild(i));
              }
              var c = function () {
                a.parentNode && a.parentNode.removeChild(a);
              };
              (a.addEventListener("click", c),
                a.addEventListener("keydown", function (e) {
                  "Escape" === e.key && c();
                }),
                a.setAttribute("tabindex", "0"),
                document.body.appendChild(a),
                a.focus());
            };
            (l.addEventListener("click", m),
              l.addEventListener("keydown", function (e) {
                ("Enter" !== e.key && " " !== e.key) || (e.preventDefault(), m(e));
              }),
              c.appendChild(l),
              d && c.insertAdjacentHTML("beforeend", d),
              r.appendChild(c));
            var p = document.createElement("div");
            if (
              ((p.className = "chat-user-name"),
              (p.textContent = mpName(n.username)),
              r.appendChild(p),
              n.numId != null)
            ) {
              var h = document.createElement("div");
              ((h.className = "chat-user-joined"),
                (h.textContent = "#" + n.numId),
                r.appendChild(h));
            }
            var v = document.createElement("div");
            if (
              ((v.className = "chat-sheet-points"),
              (v.innerHTML =
                mpStar() + ' <span>' + x(n.points || 0) + "</span> stars"),
              r.appendChild(v),
              n.createdAt)
            ) {
              var f = document.createElement("div");
              ((f.className = "chat-user-joined"),
                (f.textContent =
                  "Joined " +
                  new Date(n.createdAt).toLocaleDateString(void 0, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })),
                r.appendChild(f));
            }
            if (n.bio) {
              var g = document.createElement("div");
              ((g.className = "chat-bio-view"), (g.textContent = n.bio), r.appendChild(g));
            }
            if (window.mpHide && s && String(n.username).toLowerCase() !== String(s.username).toLowerCase()) {
              mpHide.seen(n.username, n.numId);
              var hb = document.createElement("button");
              hb.type = "button";
              hb.className = "chat-hide-btn";
              var hl = function () { var h = mpHide.is(n.username); hb.textContent = h ? "Unhide" : "Hide user"; hb.classList.toggle("is-hidden", h); };
              hl();
              hb.addEventListener("click", function (e) {
                e.stopPropagation();
                mpHide.is(n.username) ? (mpHide.unhide(n.username), mpHide.toast(mpAt(n.username) + " is visible again"), hl()) : (mpHideUser(n.username, n.numId), gt());
              });
              r.appendChild(hb);
            }
            var b = !(!s || !s.owner || n.username === s.username);
            if (!b && n.badges && n.badges.length) {
              var y = document.createElement("div");
              ((y.className = "chat-pw-title"), (y.textContent = "Badges"), r.appendChild(y));
              var w = document.createElement("div");
              ((w.className = "chat-badge-row"),
                n.badges.forEach(function (e) {
                  if (
                    A(n.username, e) &&
                    (!s || !s.owner || n.username !== s.username || "verified" === e)
                  ) {
                    var t = document.createElement("span");
                    ((t.className =
                      "chat-badge-opt" + ((n.activeBadge || null) === e ? " on" : "")),
                      (t.innerHTML = M(e)),
                      w.appendChild(t));
                  }
                }),
                r.appendChild(w));
            }
            if (b) {
              var C = document.createElement("div");
              ((C.className = "chat-pw-title"), (C.textContent = "Badges"), r.appendChild(C));
              var L = document.createElement("div");
              if (((L.className = "chat-badge-row"), "grim" === n.username)) {
                var S = document.createElement("span");
                ((S.className = "chat-badge-opt has on"),
                  (S.innerHTML = M("robot")),
                  (S.title = "Bot badge (permanent)"),
                  L.appendChild(S));
              } else
                ["member", "kitty", "mask"].forEach(function (e) {
                  var t = document.createElement("button");
                  t.type = "button";
                  var a = n.badges && -1 !== n.badges.indexOf(e);
                  ((t.className =
                    "chat-badge-opt" +
                    ((n.activeBadge || null) === e ? " on" : "") +
                    (a ? " has" : " not-has")),
                    (t.innerHTML = M(e)),
                    t.setAttribute("aria-label", "Give " + e + " badge to " + mpName(n.username)),
                    t.addEventListener("click", function () {
                      ((t.disabled = !0),
                        E("/api/badge", {
                          method: "POST",
                          body: { username: n.username, badge: e },
                        })
                          .then(function (e) {
                            if (((t.disabled = !1), e && e.ok && e.user)) {
                              var a = (n = e.user).badges || [];
                              L.querySelectorAll(".chat-badge-opt").forEach(function (e, n) {
                                var r = ["member", "kitty", "mask"][n],
                                  o = -1 !== a.indexOf(r);
                                (e.classList.toggle("on", e === t && o),
                                  e.classList.toggle("has", o),
                                  e.classList.toggle("not-has", !o));
                              });
                              var r = c.querySelector(".chat-avatar-wrap");
                              if (r) {
                                var o = J(
                                    n.username,
                                    n.avatar,
                                    "lg",
                                    n.hasAvatarImg ? n.avatarV : void 0,
                                  ),
                                  i = O(n);
                                if (!i) {
                                  var s = P(n);
                                  s && o.insertAdjacentHTML("beforeend", s);
                                }
                                r.parentNode.replaceChild(o, r);
                                var l = c.querySelector(".chat-badge-pill");
                                (l && l.parentNode.removeChild(l),
                                  i && o.insertAdjacentHTML("afterend", i));
                              }
                            } else k((e && e.error) || "Couldn't grant badge.");
                          })
                          .catch(function () {
                            ((t.disabled = !1), k("Couldn't reach the chat server."));
                          }));
                    }),
                    L.appendChild(t));
                });
              r.appendChild(L);
              var T = document.createElement("button");
              ((T.type = "button"),
                (T.className = "btn chat-banbtn" + (n.banned ? " on" : "")),
                (T.textContent = n.banned ? "Unban" : "Ban"),
                T.addEventListener("click", function () {
                  ((T.disabled = !0),
                    E("/api/ban", {
                      method: "POST",
                      body: { username: n.username, banned: !n.banned },
                    })
                      .then(function (e) {
                        ((T.disabled = !1),
                          e &&
                            e.ok &&
                            ((n.banned = e.banned),
                            (T.textContent = n.banned ? "Unban" : "Ban"),
                            T.classList.toggle("on", n.banned)));
                      })
                      .catch(function () {
                        T.disabled = !1;
                      }));
                }),
                r.appendChild(T));
            }
            ($(o, r),
              a.addEventListener("click", function (e) {
                e.target === a && gt();
              }),
              document.body.appendChild(a),
              document.body.appendChild(o),
              Q(r));
          }
        })
        .catch(function () {});
  }
  // Avatar profiles share the active status bar through summary, details and editing.
  var mpPBel = null, mpPBreq = 0, mpPBcache = Object.create(null);
  function mpPBclose(fast) {
    var b = mpPBel;
    if (!b) return;
    mpPBel = null;
    ++mpPBreq;
    if (b._close) b._close(fast);
  }
  document.addEventListener("mp-chat-view-change",function(){
    if (mpPBel?.parentElement?.classList.contains("dmx-head")) mpPBclose(true);
  });
  function mpPBput(u) {
    if (u && u.username) mpPBcache[String(u.username).toLowerCase()] = { t: Date.now(), u: u };
  }
  function mpProfileSynced(user) {
    s = user;
    mpPBput(user);
    if(mpPBel && mpPBel._me){mpPBel._profile=user;mpPBel._refresh && mpPBel._refresh();}
    return user;
  }
  function mpPBget(name) {
    var c = mpPBcache[String(name).toLowerCase()];
    return c && Date.now() - c.t < 18e4 ? c.u : null;
  }
  function mpPBshow(n, anchor, rq, fromCache, key) {
    /* the tapped row can leave the page while the profile loads (follower lists, the dashboard): fall back to the nav pill */
    if ((!anchor || !anchor.isConnected) && window.MPProfiles && MPProfiles.topBar) anchor = MPProfiles.topBar();
    if (rq !== mpPBreq || !n || !anchor || !anchor.isConnected) return;
    key = key || n.username;
    if (mpPBel && mpPBel._u === key && mpPBel._a === anchor) {
      if (mpPBel._fromCache && !fromCache) {
        mpPBel._fromCache = !1;
        Object.assign(mpPBel._profile, n);
        mpPBel._refresh && mpPBel._refresh();
        try {
          var pts = mpPBel.querySelector(".mp-pb-pts b");
          if (pts && n.points != null) pts.textContent = x(n.points || 0);
        } catch (e) {}
      }
      return;
    }
    if (mpPBel) { var previous = mpPBel; mpPBel = null; previous._close && previous._close(true); }
    var me = !!(s && String(n.username).toLowerCase() === String(s.username).toLowerCase()),
      b = document.createElement("div");
    b.className = "mp-pb";
    b.setAttribute("role", "dialog");
    b.setAttribute("aria-label", mpName(n.username) + "'s profile");
    b.tabIndex = -1;
    b._u = key;
    b._me = me;
    b._profile = n;
    b._a = anchor;
    b._fromCache = !!fromCache;
    b._openedAt = Date.now();
    var body = document.createElement("div");
    body.className = "mp-pb-body";
    var hd = document.createElement("div");
    hd.className = "mp-pb-hd";
    /* Grim t537u redesign: avatar sits in a ring (accent; VIP gold, owner shimmer), with a soft aura of the
       avatar itself behind the header; name, @handle + meta, then chips, bio, actions. */
    var av = J(n.username, n.avatar, "lg", n.hasAvatarImg ? n.avatarV : void 0),
      pill = pbPill(n);
    var bd = pill ? "" : P(n),
      isOwn = String(n.username).toLowerCase() === "dc",
      avw = document.createElement("div");
    avw.className = "mp-pb-av" + (isOwn ? " is-owner" : pbRing(n));
    avw.innerHTML = '<i class="mp-pb-ring" aria-hidden="true"></i>';
    mpPwApply(avw, n.username, mpPwFromProfile(n));
    avw.appendChild(av);
    /* status (per dc t700u): sits beside the username on the same line (invisible people show none) */
    var pst = window.MPStatus ? MPStatus.of(n.username) : null;
    if (pst === null && n.status) pst = n.status;
    var sb = null;
    if (pst && pst !== "invisible" && (n.status || isOwn || pwKey(n.username) === pwKey((s && s.username) || ""))) {
      /* status as a pill on the username line (per dc): dot + label */
      var stLabel = { online: "Online", idle: "Idle", dnd: "Do Not Disturb" }[pst] || pst;
      sb = document.createElement("span"); sb.className = "mp-pb-stpill is-" + pst; /* icon only (per dc) */
      sb.setAttribute("role", "img"); sb.setAttribute("aria-label", stLabel); sb.title = stLabel;
      sb.innerHTML = '<i class="nv-sico nv-s-' + pst + '" aria-hidden="true"></i>';
    }
    hd.appendChild(avw);
    var avImg = av.querySelector("img");
    if (avImg && avImg.src && !/default-avatar/.test(avImg.src)) {
      var aura = document.createElement("div");
      aura.className = "mp-pb-aura";
      aura.setAttribute("aria-hidden", "true");
      var ai = document.createElement("img");
      ai.alt = ""; ai.decoding = "async"; ai.src = avImg.src;
      ai.onerror = function () { aura.remove(); };
      aura.appendChild(ai);
      body.appendChild(aura);
    }
    var nm = document.createElement("div");
    nm.className = "mp-pb-nm";
    var n1 = document.createElement("div");
    n1.className = "mp-pb-name";
    var n1t = document.createElement("span");
    n1t.className = "mp-pb-name-t";
    n1t.textContent = mpName(n.username);
    n1.appendChild(n1t);
    /* user ID beside the username (per dc, #460) */
    if (n.numId != null) { var nid = document.createElement("span"); nid.className = "mp-pb-id"; nid.textContent = "#" + n.numId; n1.appendChild(nid); }
    if (sb) n1.appendChild(sb);
    mpPwApply(n1, n.username, mpPwFromProfile(n));
    /* badges sit on the avatar, not next to the name (per dc) */
    bd && avw.insertAdjacentHTML("beforeend", '<span class="mp-pb-ib mp-pb-av-badge">' + bd + "</span>");
    nm.appendChild(n1);
    var n2 = document.createElement("div");
    n2.className = "mp-pb-sub";
    // Avoid repeating the username beneath the name line.
    var meta = [n.createdAt ? "joined " + new Date(n.createdAt).toLocaleDateString(void 0, { month: "short", year: "numeric" }).toLowerCase() : ""].filter(Boolean).join(" · ");
    meta && n2.insertAdjacentHTML("beforeend", '<span class="mp-pb-meta"></span>');
    meta && (n2.lastChild.textContent = meta);
    /* profile redesign (per dc, Dec 3): no joined line; badge pill under the name, then followers / following / stars */
    var n3 = document.createElement("div");
    n3.className = "mp-pb-starsline mp-pb-meta-row";
    n3.innerHTML = mpPbStars(n);
    nm.appendChild(n3);
    hd.appendChild(nm);
    body.appendChild(hd);
    var st = document.createElement("div");
    st.className = "mp-pb-stats";
    st.innerHTML = pbAllPills(n);
    if (n.badges && n.badges.length) {
      var br = document.createElement("span");
      br.className = "mp-pb-badges";
      n.badges.forEach(function (e) {
        if (A(n.username, e) && !((bd || pill) && e === pbPillBadge(n))) {
          var i = document.createElement("span");
          i.className = "mp-pb-badge" + ((n.activeBadge || null) === e ? " on" : "");
          i.innerHTML = M(e);
          br.appendChild(i);
        }
      });
      br.childNodes.length && st.appendChild(br);
    }
    n3.before(st);
    var pw = powRow(n);
    pw && body.appendChild(pw);
    var bio = document.createElement("div");
    bio.className = "mp-pb-bio" + (n.bio ? "" : " is-empty");
    if (n.bio) bio.textContent = n.bio;
    else bio.setAttribute("hidden", "");
    nm.appendChild(bio);
    /* dotted divider between the bio and the rest of the profile (per dc) */
    if (n.bio) { var bioDiv = document.createElement("div"); bioDiv.className = "mp-pb-dotdiv"; bioDiv.setAttribute("aria-hidden", "true"); nm.appendChild(bioDiv); }
    var ac = document.createElement("div");
    ac.className = "mp-pb-acts";
    /* Share/Edit sit above the name; Whisper/Hide remain secondary actions. */
    var tools = document.createElement("div");
    tools.className = "mp-pb-tools";
    /* Settings and Share are labelled pills (per dc, #460) */
    function tool(label, icon, run, text) {
      var k = document.createElement("button");
      k.type = "button";
      k.className = "mp-pb-tool mp-pb-pill";
      k.setAttribute("aria-label", label);
      k.innerHTML = "<svg " + MP_IC + ">" + icon + "</svg><span></span>";
      k.querySelector("span").textContent = text || label;
      k.addEventListener("click", function (e) { e.stopPropagation(); run(k); });
      tools.appendChild(k);
      return k;
    }
    function btn(label, icon, run, cls) {
      var k = document.createElement("button");
      k.type = "button";
      k.className = "mp-pb-act" + (cls ? " " + cls : "");
      k.innerHTML = "<svg " + MP_IC + (/mp-star-p/.test(icon) ? ' data-ph="1"' : "") + ">" + icon + "</svg><span></span>";
      k.querySelector("span").textContent = label;
      k.addEventListener("click", function (e) { e.stopPropagation(); run(k); });
      ac.appendChild(k);
      return k;
    }
    if (!me && mpPM.on && s)
      btn("Whisper", '<path d="M21.9918 12.8046C21.9851 13.0352 21.9745 13.2648 21.9598 13.4922C21.6856 17.7346 18.3536 21.1138 14.1706 21.3919C13.4574 21.4393 12.7285 21.5013 12 21.5013C10.4054 21.5013 8.95127 21.3641 7.44544 20.7906C7.44544 20.7906 5.56108 22.2592 3.69962 21.959H3.69961C3.31008 21.8962 3.11532 21.8648 3.00091 21.6347C2.8865 21.4046 3.00788 21.176 3.25063 20.7189C3.65964 19.9487 3.92248 19.174 3.80076 18.3309C3.73703 17.8895 3.50433 17.4977 3.27644 17.114L3.26529 17.0952C2.62637 16.0191 2.12462 14.7979 2.04024 13.4922C1.98659 12.662 1.98659 11.8023 2.04024 10.9721C2.31441 6.72972 5.64639 3.35048 9.8294 3.07242C11.1415 2.9852 12.5095 2.97817 13.8327 3.05179"/><path d="M16.75 5.50134V4.00134C16.75 2.89677 17.6454 2.00134 18.75 2.00134C19.8546 2.00134 20.75 2.89677 20.75 4.00134V5.50134M17.5 10.0013H20C20.9428 10.0013 21.4142 10.0013 21.7071 9.70845C22 9.41556 22 8.94415 22 8.00134V7.50134C22 6.55853 22 6.08713 21.7071 5.79424C21.4142 5.50134 20.9428 5.50134 20 5.50134H17.5C16.5572 5.50134 16.0858 5.50134 15.7929 5.79424C15.5 6.08713 15.5 6.55853 15.5 7.50134V8.00134C15.5 8.94415 15.5 9.41556 15.7929 9.70845C16.0858 10.0013 16.5572 10.0013 17.5 10.0013Z"/><path d="M8.75 15.0013H15.25M8.75 10.0013H12.25"/>', function () { mpPBclose(); mpPMStart(n.username); });
    /* Settings (per dc, #460): gear icon, was "Edit profile"; a classic eight-tooth gear (dc, Dec 3: the old one looked lumpy) */
    me && tool("Settings", '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>', function () { b._edit && b._edit(); });
    tool("Share profile", '<path d="M9.39584 4.5H8.35417C5.40789 4.5 3.93475 4.5 3.01946 5.37868C2.10417 6.25736 2.10417 7.67157 2.10417 10.5V14.5C2.10417 17.3284 2.10417 18.7426 3.01946 19.6213C3.93475 20.5 5.40789 20.5 8.35417 20.5H12.5608C15.5071 20.5 16.9802 20.5 17.8955 19.6213C18.4885 19.052 18.6973 18.2579 18.7708 17"/><path d="M16.1667 7V3.85355C16.1667 3.65829 16.3316 3.5 16.535 3.5C16.6326 3.5 16.7263 3.53725 16.7954 3.60355L21.5275 8.14645C21.7634 8.37282 21.8958 8.67986 21.8958 9C21.8958 9.32014 21.7634 9.62718 21.5275 9.85355L16.7954 14.3964C16.7263 14.4628 16.6326 14.5 16.535 14.5C16.3316 14.5 16.1667 14.3417 16.1667 14.1464V11H13.1157C8.875 11 7.3125 14.5 7.3125 14.5V12C7.3125 9.23858 9.64435 7 12.5208 7H16.1667Z"/>', function (k) {
      k.disabled || ((k.disabled = !0), D(n).then(function () { k.disabled = !1; }, function () { k.disabled = !1; }));
    }, "Share");
    /* your own Settings and Share pills replace the "Profile" title at the top (per dc, #460); on other people's
       profiles Share stays a pill next to Follow */
    var headPills = null;
    if (me) { headPills = document.createElement("div"); headPills.className = "mp-pb-headpills"; [].slice.call(tools.children).forEach(function (k) { headPills.appendChild(k); }); }
    !me && s && d && btn("Gift", STAR_ICON, function () { giftOpen(b._profile || n, b); });
    if (!me && s && window.mpHide) {
      mpHide.seen(n.username, n.numId);
      var hideK = document.createElement("button");
      hideK.type = "button";
      hideK.className = "mp-pb-hide" + (mpHide.is(n.username) ? " is-on" : "");
      hideK.setAttribute("aria-label", (mpHide.is(n.username) ? "Unhide " : "Hide ") + mpName(n.username));
      hideK.title = mpHide.is(n.username) ? "Unhide" : "Hide";
      hideK.innerHTML = '<svg ' + MP_IC + '><path d="M2.25 12C2.25 17.5228 6.72715 22 12.25 22C17.7728 22 22.25 17.5228 22.25 12C22.25 6.47715 17.7728 2 12.25 2C6.72715 2 2.25 6.47715 2.25 12Z"/><path d="M5.25 5L19.25 19"/></svg>';
      hideK.addEventListener("click", function (ev) {
        ev.stopPropagation();
        mpHide.is(n.username) ? (mpHide.unhide(n.username), mpHide.toast(mpAt(n.username) + " is visible again")) : mpHideUser(n.username, n.numId);
        mpPBclose();
      });
      n1.appendChild(hideK);
    }
    if(me){
      btn("Powers",POW_ICON,function(){powOpen();});
      btn("Stars",STAR_ICON,function(){starsOpen();});
      if(s && s.owner)btn("Dashboard",'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',function(){dashOpen();});
    }
    ac.childNodes.length && body.appendChild(ac);
    nm.appendChild(tools);
    if(window.MPSocial)MPSocial.mountProfile({avatar:avw,root:b,username:n.username,own:me,tools:tools,statsRow:n3});
    /* other people's profiles: Follow and Share take the place of the "Profile" title too (per dc) */
    if (!me && tools.childElementCount) { headPills = document.createElement("div"); headPills.className = "mp-pb-headpills is-other"; [].slice.call(tools.children).forEach(function (k) { headPills.appendChild(k); }); }
    hd.classList.add("has-tools-" + tools.childNodes.length);
    mpPBel = b;
    MPProfiles.openBar(b, body, n, {
      origin:e, me:me, anchor:anchor, resolve:mpProfileMusicResolve, headPills:headPills,
      /* Sign out under the Listening box (per dc): first tap asks, second signs out. */
      signout: me ? function(k){
        mpTwoTap(k,"Tap again to sign out",function(){mpPBclose(true);ft();});
      } : null,
      avatar:function(user,size){return J(user.username,user.avatar,size||"sm",user.hasAvatarImg ? user.avatarV : void 0);},
      current:function(){return me && s ? s : b._profile;},
      edit:function(show, back){mpProfileSheet(false,{show:show,back:back});},
      close:function(fast){mpPBclose(fast);},
      sync:function(user){
        var opw=body.querySelector('.mp-pb-pow'),npw=powRow(user);opw&&opw.remove();var npx=body.querySelector(':scope>.mp-profile-np-wrap');npw&&hd.parentNode&&hd.parentNode.insertBefore(npw,(npx||hd).nextSibling);
        mpPwApply(n1,user.username,mpPwFromProfile(user));var ib=avw.querySelector('.mp-pb-ib')||n1.querySelector('.mp-pb-ib');if(ib)ib.remove();var pill=pbPill(user),badge=pill?'':P(user);if(badge)avw.insertAdjacentHTML('beforeend','<span class="mp-pb-ib mp-pb-av-badge">'+badge+'</span>');
        st.innerHTML=pbAllPills(user);var sl=body.querySelector('.mp-pb-starsline');if(sl){var op=sl.querySelector('.mp-pb-pts');op&&op.remove();sl.insertAdjacentHTML('beforeend',mpPbStars(user));}
        if(user.badges&&user.badges.length){var badges=document.createElement('span');badges.className='mp-pb-badges';user.badges.forEach(function(id){if(A(user.username,id)&&!((badge||pill)&&id===pbPillBadge(user))){var mark=document.createElement('span');mark.className='mp-pb-badge'+(user.activeBadge===id?' on':'');mark.innerHTML=M(id);badges.appendChild(mark);}});if(badges.childElementCount)st.appendChild(badges);}
        mpPwApply(avw,user.username,mpPwFromProfile(user));if(!avw.classList.contains('is-owner')){var ring=pbRing(user);['is-vip','is-kitty','is-verified'].forEach(function(c){avw.classList.toggle(c,ring===' '+c);});}
      },
      manage:!me && s && s.owner ? function(){return mpOwnerPowers(b, MPProfiles.management(b._profile,{api:E,art:M,allowed:A,active:N,avatar:function(user){return J(user.username,user.avatar,'sm',user.hasAvatarImg?user.avatarV:void 0);},changed:function(user){mpPBput(user);b._profile=user;T[user.username]=N(user);},extra:window.MPDash&&MPDash.userActions?function(user){return MPDash.userActions(user,{noOpen:!0,changed:function(){mpPBput(user);b._profile=user;},renamed:function(){mpPBput(user);b._profile=user;},removed:function(){setTimeout(function(){mpPBclose(true);},700);}});}:null}));} : null
    });
  }
  /* Profile view rings and pill (per dc): VIP keeps its gold ring and VIP pill whatever badge is
     displayed; Hello Kitty badge holders get a pink ring; otherwise the verified ring. */
  /* VIP outranks other badges, except 07 (verified), which outranks VIP when displayed (per dc). */
  function pbHas07(u) { return !!(u && (u.verified || (u.badges || []).indexOf("verified") >= 0)); }
  function pbVip(u) { return !!(u && (u.member || (u.badges || []).indexOf("member") >= 0)) && !pbHas07(u); }
  function pbPillBadge(u) { return pbVip(u) ? "member" : N(u); }
  function mpPbStars(u) { var n = u.points || 0; return '<span class="mp-pb-pts" role="img" aria-label="' + x(n) + (n === 1 ? " star" : " stars") + '">' + mpStar() + '<b>' + x(n) + "</b></span>"; }
  /* Everypower pill (per dc): shown next to the other pill whenever the badge is earned */
  /* all badge pills (per dc): 07, VIP, <3, then Everypower; one per badge the user has */
  function pbAllPills(u) {
    if (!u) return "";
    var have = (u.badges || []).slice(), out = "";
    u.verified && have.indexOf("verified") < 0 && have.push("verified");
    u.member && have.indexOf("member") < 0 && have.push("member");
    /* no VIP pill on dc's own profile (per dc) */
    var noVip = u.owner || String(u.username || "").toLowerCase() === "dc";
    /* the badges you picked, in your order, main first (per dc, Dec 8) */
    if (Array.isArray(u.shownBadges)) {
      var main = N(u), pick = main ? [main].concat(u.shownBadges) : [];
      pick.forEach(function (id, i) { pick.indexOf(id) === i && have.indexOf(id) >= 0 && !(noVip && id === "member") && A(u.username, id) && (out += O(Object.assign({}, u, { activeBadge: id }))); });
      return out;
    }
    ["verified", "member", "kitty", "mask", "robot", "every"].forEach(function (id) { have.indexOf(id) >= 0 && !(noVip && id === "member") && A(u.username, id) && (out += O(Object.assign({}, u, { activeBadge: id }))); });
    return out;
  }
  function pbPill(u) { return pbVip(u) ? O(Object.assign({}, u, { activeBadge: "member" })) : pbHas07(u) && (N(u) === "member" || N(u) === "every" || !N(u)) ? O(Object.assign({}, u, { activeBadge: "verified" })) : O(u); }
  function pbRing(u) {
    return pbVip(u) ? " is-vip" : u && ((u.badges || []).indexOf("kitty") >= 0 || N(u) === "kitty") ? " is-kitty" : N(u) === "verified" ? " is-verified" : "";
  }
  /* Powers (per dc): Glow (glow around your name), Ink (name colour), Bubble (bubble tint). The
     Worker sends each user's active looks as colours: maps on hello / message history, m.pw on
     each message, and live {t:"pw"} events when someone changes a power. */
  var PW = Object.create(null),
    PW_COLORS = { ice: "#a9d7f5", pink: "#ff7fb8", gold: "#f5bf45", mint: "#5fe3b0", violet: "#b18cff", red: "#ff5a5f" };
  function pwKey(u) { return String(u || "").toLowerCase(); }
  var PW_KEYS = ["glow", "ink", "bubble", "echo", "glitch", "melt", "aura", "halo", "rgb", "sphere", "hat", "couture", "louis", "diamond", "emerald", "ruby", "heart"];
  /* Hats (per dc): drawn over the avatar. The box is 140x145 with the avatar circle at (70,95) r50, so a hat
     can rise above the head. Couture Beanie is its own power (quilted, pearl-chain cuff, gold pearl). */
  var HAT_SVG = {
    /* plain black beanie with a ribbed cuff (per dc) */
    beanie: hatBeanie(),
    /* party hat: purple cone, gold dots, white zigzag trim and a pink pompom (per dc) */
    party: '<path d="M45 64 71 6l25 58c-16 7-35 7-51 0Z" fill="#6f4dff"/><path d="M71 6 96 64c-6 2.5-12 4-18 4.6Z" fill="#5a3be0" opacity=".55"/><circle cx="66" cy="30" r="3" fill="#ffd36b"/><circle cx="77" cy="40" r="3" fill="#ffd36b"/><circle cx="60" cy="46" r="3" fill="#ffd36b"/><circle cx="72" cy="53" r="3" fill="#ffd36b"/><circle cx="85" cy="54" r="2.6" fill="#ffd36b"/><path d="M46 60l5-5 5 5 5-5 5 5 5-5 5 5 5-5 5 5 5-5 5 5" stroke="#fff" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M45 64c16 7 35 7 51 0" stroke="#4a2fc4" stroke-width="2.5" fill="none" stroke-linecap="round"/><g fill="#ff6fa5"><circle cx="71" cy="6" r="7"/><circle cx="64" cy="3" r="3.2"/><circle cx="78" cy="3" r="3.2"/><circle cx="71" cy="-1" r="3.2"/><circle cx="66" cy="10" r="3"/><circle cx="76" cy="10" r="3"/></g><circle cx="69" cy="4" r="1.8" fill="#ffd0e2"/>',
    /* horns curving inward toward each other (per dc) */
    /* horns (per dc): realistic keratin horns, slender and sharp, charcoal-brown at the base fading to bone at the
       tip, fine growth rings and a soft sheen; curling inward */
    horns: '<linearGradient id="mp-hn-g" x1=".2" y1="1" x2=".7" y2="0"><stop offset="0" stop-color="#1f1612"/><stop offset=".45" stop-color="#4a362b"/><stop offset=".8" stop-color="#9c8670"/><stop offset="1" stop-color="#e4d6bd"/></linearGradient>' +
      '<g id="mp-hn-l"><path d="M36 65C31 52 32 39 40 29c5-6 11-10 19-12-6 5-9 11-9.5 18-.5 9 2.5 18 8.5 26Z" fill="url(#mp-hn-g)"/>' +
      '<path d="M37.0 60.0q4.2 -1.4 8.6 0.6M37.9 54.4q4.0 -1.3 7.7 0.6M38.8 48.8q3.7 -1.3 6.8 0.6M39.7 43.2q3.5 -1.2 5.9 0.6M40.6 37.6q3.2 -1.2 5.0 0.6M41.5 32.0q3.0 -1.1 4.1 0.6M42.4 26.4q2.7 -1.1 3.2 0.6M43.3 20.8q2.5 -1.0 2.3 0.6" stroke="rgba(0,0,0,.32)" stroke-width=".8" fill="none" stroke-linecap="round"/>' +
      '<path d="M39.5 58c-3-9-2-18 3-25.5" stroke="rgba(255,240,220,.22)" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>' +
      '<use href="#mp-hn-l" transform="matrix(-1 0 0 1 140 0)"/>',
    bunny: '<g transform="rotate(-13 52 54)"><ellipse cx="52" cy="24" rx="11" ry="30" fill="#f7f3f8" stroke="#dcd2df" stroke-width="2"/><ellipse cx="52" cy="27" rx="5.5" ry="21" fill="#ffb5cb"/></g><g transform="rotate(13 88 54)"><ellipse cx="88" cy="24" rx="11" ry="30" fill="#f7f3f8" stroke="#dcd2df" stroke-width="2"/><ellipse cx="88" cy="27" rx="5.5" ry="21" fill="#ffb5cb"/></g>',
    /* over-ear headphones (per dc): rendered image; steel frame, knit canopy on the head, aluminium cups, knit cushions */
    headphones: '<image href="/img/hats/headphones.webp?v=5" width="140" height="145"/>'
  };
  /* Black beanie (per dc): shaded knit dome with ribbed columns curving to the crown, folded ribbed cuff, small woven tag. */
  function hatBeanie() {
    var cols = "", hi = "";
    for (var k = 28; k <= 112; k += 6) {
      var tx = 70 + (k - 70) * 0.16, qx = k + (70 - k) * 0.1;
      cols += "M" + k + " 86Q" + qx + " 52 " + tx + " 34";
      hi += "M" + (k + 2) + " 86Q" + (qx + 1.6) + " 52 " + (tx + 0.4) + " 34";
    }
    var rib = "";
    for (var j = 25; j <= 115; j += 3.6) rib += "M" + j.toFixed(1) + " 76.5v15";
    return '<g transform="translate(5.6 -13) scale(.92 1)"><radialGradient id="mp-bn-g" cx=".36" cy=".26" r=".8"><stop offset="0" stop-color="#43434c"/><stop offset=".55" stop-color="#1d1d22"/><stop offset="1" stop-color="#0c0c0f"/></radialGradient>' +
      '<linearGradient id="mp-bn-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d2d34"/><stop offset="1" stop-color="#141418"/></linearGradient>' +
      '<clipPath id="mp-bn-d"><path d="M26 86A44 54 0 0 1 114 86Z"/></clipPath>' +
      '<path d="M26 86A44 54 0 0 1 114 86Z" fill="url(#mp-bn-g)"/>' +
      '<g clip-path="url(#mp-bn-d)" fill="none" stroke-linecap="round"><path d="' + cols + '" stroke="rgba(0,0,0,.42)" stroke-width="1.7"/><path d="' + hi + '" stroke="rgba(255,255,255,.06)" stroke-width="1.2"/></g>' +
      '<ellipse cx="70" cy="35" rx="7" ry="3" fill="rgba(0,0,0,.35)"/>' +
      '<path d="M24 75.5Q70 70 116 75.5" stroke="rgba(0,0,0,.5)" stroke-width="3" fill="none"/>' +
      '<rect x="21" y="74" width="98" height="20" rx="7" fill="url(#mp-bn-c)"/>' +
      '<path d="' + rib + '" stroke="rgba(0,0,0,.45)" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M24 76.2h92" stroke="rgba(255,255,255,.1)" stroke-width="1"/>' +
      '<rect x="62" y="78.5" width="16" height="10" rx="1.4" fill="#0b0b0d" stroke="rgba(255,255,255,.16)" stroke-width=".8"/><path d="M65.5 83.5h9" stroke="rgba(255,255,255,.35)" stroke-width="1" stroke-linecap="round"/></g>';
  }

  /* ring segment for the CC: angles in degrees, clockwise on screen, a0 < a1 */
  function ccRing(cx, cy, R, r, a0, a1) {
    var p = function (rad, a) { a = a * Math.PI / 180; return (cx + rad * Math.cos(a)).toFixed(2) + " " + (cy + rad * Math.sin(a)).toFixed(2); };
    var big = a1 - a0 > 180 ? 1 : 0;
    return "M" + p(R, a0) + "A" + R + " " + R + " 0 " + big + " 1 " + p(R, a1) + "L" + p(r, a1) + "A" + r + " " + r + " 0 " + big + " 0 " + p(r, a0) + "Z";
  }
  /* Chanel Tweed and Trapper (per dc, from his reference photos): rendered images so the mohair, tweed weave,
     rib knit, knitted CCs and pompoms read like the real material. Source: tools/build-chanel-hats.py. */
  function hatTweed() { return '<image href="/img/hats/tweed.webp?v=5" width="140" height="145"/>'; }
  function hatTrapper() { return '<image href="/img/hats/trapper.webp?v=2" width="140" height="145"/>'; }
  /* Chanel Beanie (per dc, from his reference): slouchy knit, big interlocking CC, ribbed cuff with stripes. */
  var COUTURE = { ivory: ["#efe9de", "#151517", "#e3dccf"], noir: ["#1a1a1e", "#f1ebdf", "#232328"], rose: ["#f2bccb", "#161618", "#e7aabb"] };
  function hatSvg(key) {
    var m = /^(hat|couture|louis):(\w+)$/.exec(key || "");
    if (!m) return "";
    if (m[1] === "hat") return HAT_SVG[m[2]] || "";
    if (m[1] === "louis") {
      /* Louis Beanie (per dc, from his reference): checkered knit in black and charcoal with stitch texture and
         shading, ribbed checkered cuff, black patch reading MAISON / L.VUITTON / PARIS in crystal-white letters. */
      var sq = "";
      for (var y = 22; y < 74; y += 11) for (var x = 14; x < 126; x += 11) if ((Math.round((x - 14) / 11) + Math.round((y - 22) / 11)) % 2 === 0) sq += '<rect x="' + x + '" y="' + y + '" width="11" height="11"/>';
      var st = "";
      for (var yy = 25; yy < 86; yy += 3.3) { st += "M14 " + yy.toFixed(1); for (var xx = 14; xx < 126; xx += 3) st += "l1.5 1.6l1.5 -1.6"; }
      var cq = "";
      for (var cx = 21, i = 0; cx < 119; cx += 11, i++) cq += '<rect x="' + cx + '" y="' + (i % 2 ? 74 : 84) + '" width="11" height="10"/>';
      var rb = "";
      for (var q = 23; q < 118; q += 3) rb += "M" + q + " 75v18";
      return '<g transform="translate(5.6 -13) scale(.92 1)"><radialGradient id="mp-lv-s" cx=".4" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>' +
        '<clipPath id="mp-lv-d"><path d="M26 86A44 54 0 0 1 114 86Z"/></clipPath><clipPath id="mp-lv-c"><rect x="21" y="74" width="98" height="20" rx="7"/></clipPath>' +
        '<path d="M26 86A44 54 0 0 1 114 86Z" fill="#1b1b1f"/><g clip-path="url(#mp-lv-d)"><g fill="#4a4a52">' + sq + '</g><path d="' + st + '" stroke="rgba(255,255,255,.07)" stroke-width=".8" fill="none"/><path d="M26 86A44 54 0 0 1 114 86Z" fill="url(#mp-lv-s)"/></g>' +
        '<path d="M24 75.5Q70 70 116 75.5" stroke="rgba(0,0,0,.55)" stroke-width="3" fill="none"/>' +
        '<rect x="21" y="74" width="98" height="20" rx="7" fill="#1b1b1f"/><g clip-path="url(#mp-lv-c)"><g fill="#4a4a52">' + cq + '</g><path d="' + rb + '" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/><rect x="21" y="74" width="98" height="20" fill="url(#mp-lv-s)" opacity=".6"/></g>' +
        '<rect x="86" y="75.6" width="29" height="16.6" rx="1.6" fill="#0b0b0d" stroke="rgba(255,255,255,.18)" stroke-width=".7"/>' +
        '<g fill="#eef1f6" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="3.9" text-anchor="middle" letter-spacing=".25"><text x="100.5" y="80.6">MAISON</text><text x="100.5" y="85.4">L.VUITTON</text><text x="100.5" y="90.2">PARIS</text></g></g>';
    }
    if (m[1] === "couture" && m[2] === "tweed") return hatTweed();
    if (m[1] === "couture" && m[2] === "trapper") return hatTrapper();
    var c = COUTURE[m[2]] || COUTURE.ivory, knit = "";
    for (var k = 34; k <= 106; k += 8) knit += "M" + k + " 84V" + (k < 70 ? 40 + (70 - k) * 0.55 : 40 + (k - 70) * 0.55);
    var rib = "";
    for (var j = 27; j <= 113; j += 5) rib += "M" + j + " 79v11";
    return '<g transform="translate(5.6 -15) scale(.92 1.02)"><clipPath id="mp-cc-' + m[2] + '"><path d="M26 86C24 52 40 26 70 24s48 28 44 62Z"/></clipPath>' +
      '<path d="M26 86C24 52 40 26 70 24s48 28 44 62Z" fill="' + c[0] + '"/>' +
      '<path d="' + knit + '" stroke="' + c[2] + '" stroke-width="2.2" stroke-linecap="round" clip-path="url(#mp-cc-' + m[2] + ')"/>' +
      /* interlocking back-to-back CC: right C, then left C over it at the top, then the right C over it at the bottom */
      /* CC measured from dc's reference (2000px): outer radius 551, inner 376, centres 541 apart, openings
         29.5 degrees either side of horizontal with radial cuts, drawn as one solid silhouette (no weave). Scaled
         to a 25-unit tall mark. */
      '<g fill="' + c[1] + '"><path d="' + ccRing(76.14, 56, 12.5, 8.53, 29.5, 330.5) + '"/><path d="' + ccRing(63.86, 56, 12.5, 8.53, 209.5, 510.5) + '"/></g>' +
      '<rect x="22" y="74" width="96" height="20" rx="4" fill="' + c[0] + '"/><path d="' + rib + '" stroke="' + c[2] + '" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="22" y="74" width="96" height="3.6" fill="' + c[1] + '"/><rect x="22" y="91" width="96" height="3" rx="1.5" fill="' + c[1] + '"/></g>';
  }
  function mpHatInto(w, key) {
    if (!w) return;
    var old = w.querySelector(":scope > .mp-hat");
    if (!key) { old && old.remove(); return; }
    if (old && old.getAttribute("data-hat") === key) return;
    old && old.remove();
    var svg = hatSvg(key);
    if (!svg) return;
    var h = document.createElement("i");
    h.className = "mp-hat";
    h.setAttribute("data-hat", key);
    h.setAttribute("aria-hidden", "true");
    h.innerHTML = '<svg viewBox="0 0 140 145" focusable="false">' + svg + "</svg>";
    w.appendChild(h);
  }
  function mpPwApply(el, user, look) {
    var pw = look !== void 0 ? look : PW[pwKey(user)] || null;
    var selfSphereOff = s?.username && pwKey(user) === pwKey(s.username) &&
      Array.isArray(s.powersOn) && !s.powersOn.includes("sphere");
    PW_KEYS.forEach(function (k) {
      var v = k === "sphere" && selfSphereOff ? null : pw && pw[k], c = typeof v === "string" && v.charAt(0) === "#" && !PW_NOCOLOR[k] ? v : null;
      el.classList.toggle("pw-" + k, !!v);
      c ? el.style.setProperty("--pw-" + k, c) : el.style.removeProperty("--pw-" + k);
    });
    pw && pw.rgb ? el.setAttribute("data-rgb", pw.rgb) : el.removeAttribute("data-rgb");
    var ch = (pw && pw.charms) || [];
    var hatKey = pw && pw.couture ? "couture:" + pw.couture : pw && pw.louis ? "louis:1" : pw && pw.hat ? "hat:" + pw.hat : "";
    if (el.classList.contains("mp-pb-av")) mpHatInto(el, hatKey);
    else if (el.classList.contains("mpd-me")) mpHatInto(el.querySelector(".chat-avatar-wrap"), hatKey);
    /* Globe (#460): posts wear the same looks: hat and Sphere on the avatar, charms and name powers by the name */
    else if (el.classList.contains("fd-pwav")) mpHatInto(el.querySelector(".chat-avatar-wrap"), hatKey);
    pw && pw.melt && mpMeltFilter();
    if (el.classList.contains("mp-pb-name")) { mpCharmsInto(el, el.querySelector(".mp-pb-name-t"), ch); mpMeltText(el.querySelector(".mp-pb-name-t")); }
    else if (el.classList.contains("fd-pwname")) { mpCharmsInto(el, el.querySelector(".fd-name"), ch); mpMeltText(el.querySelector(".fd-name")); }
    else if (el.classList.contains("chat-msg")) {
      var put = function () { var h = el.querySelector(".chat-msg-head"); h && (mpCharmsInto(h, h.querySelector("strong"), ch), mpMeltText(h.querySelector("strong"))); mpHatInto(el.querySelector(".chat-avatar-wrap"), hatKey); };
      el.querySelector(".chat-msg-head") ? put() : setTimeout(put, 0);
    }
  }
  var PW_NOCOLOR = { echo: 1, sphere: 1 }; /* Sphere is a clear orb, no colour (per dc) */
  function mpMeltText(n) { n && n.setAttribute("data-text", n.textContent || ""); }
  /* Melt: an SVG noise filter wobbles the letters while a stretched, masked copy drips below them. */
  function mpMeltFilter() {
    if (document.getElementById("mp-melt-f")) return;
    var d = document.createElement("div");
    d.innerHTML = '<svg id="mp-melt-f" width="0" height="0" style="position:absolute;width:0;height:0" aria-hidden="true" focusable="false"><filter id="mp-goo" x="-20%" y="-40%" width="140%" height="260%"><feGaussianBlur in="SourceGraphic" stdDeviation="1.3" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="mp-melt" x="-10%" y="-30%" width="120%" height="220%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.11" numOctaves="2" seed="7" result="n"><animate attributeName="baseFrequency" dur="7s" values="0.012 0.11;0.018 0.16;0.012 0.11" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter></svg>';
    document.body.appendChild(d.firstChild);
  }
  /* Charms (per dc, replacing badges): next to the name in chat and the profile view. */
  var GEM = { diamond: ["#a8e8ff", "#5cc3ef"], emerald: ["#3fd98a", "#169b57"], ruby: ["#ff4f86", "#d0104f"], heart: ["#ff5a6e", "#a70b27"] };
  /* Charms (per dc, 2026-11-15): 3D-rendered gems (brilliant diamond, step-cut emerald, heart ruby; per dc 2026-11-17 a faceted red crystal sacred heart in a gothic silver frame) that spin and
     glint next to the name. Each is one 120-frame sprite strip (img/charms/*.webp) played by CSS (.mp-gem). */
  function mpCharm(id) {
    var g = GEM[id], t = { verified: "07", member: "VIP", kitty: "Hello Kitty", mask: "Sleep mask", robot: "Bot", diamond: "Diamond", emerald: "Emerald", ruby: "Ruby", heart: "Sacred heart" }[id] || id, inner;
    if (g) inner = '<i class="mp-gem" aria-hidden="true" style="background-image:url(/img/charms/' + id + '.webp?v=' + (id === "heart" ? 5 : 2) + ')"></i>';
    else if (id === "member") inner = '<svg viewBox="2.3 2.3 19.4 18.5" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" fill="#f5bf45" stroke="#f5bf45" stroke-width="2" stroke-linejoin="round"/></svg>';
    else inner = M(id);
    return '<span class="mp-charm mp-charm-' + x(id) + '" title="' + x(t) + '" role="img" aria-label="' + x(t) + ' charm">' + inner + "</span>";
  }
  function mpCharmsInto(host, after, list) {
    var old = host.querySelector(":scope > .mp-charms");
    old && old.remove();
    /* only gem charms by the name; badges stay on the avatar (per dc) */
    list = (list || []).filter(function (c) { return !!GEM[c]; }).slice(0, 1); /* one charm at a time (per dc) */
    if (!list || !list.length) return;
    var w = document.createElement("span");
    w.className = "mp-charms";
    w.innerHTML = list.map(mpCharm).join("");
    after && after.nextSibling ? host.insertBefore(w, after.nextSibling) : host.appendChild(w);
  }
  /* App feel (per dc, 2026-11-18): a run of messages from the same person within 5 minutes is grouped: later ones
     hide the repeated name and time, and only the last one in the run shows the avatar (iMessage style). */
  function mpGroupMsgs(list, onlyDM) {
    var ms = onlyDM ? list.querySelectorAll('.chat-msg[data-dm="' + CSS.escape(onlyDM) + '"]:not(.chat-typing-msg)') :
      list.querySelectorAll(".chat-msg:not(.chat-typing-msg)");
    var same = function (a, b) {
      return !!(a && b && a.getAttribute("data-user") && a.getAttribute("data-user") === b.getAttribute("data-user") &&
        Math.abs((+b.getAttribute("data-ts") || 0) - (+a.getAttribute("data-ts") || 0)) < 3e5);
    };
    var lanes = new Map();
    ms.forEach(function(row) {
      var lane=row.getAttribute("data-dm") || (row.classList.contains("chat-private") ? "whisper" : "public");
      var prev=lanes.get(lane), grouped=same(prev,row);
      row.classList.toggle("is-cont",grouped);
      if(prev)prev.classList.toggle("has-next",grouped);
      lanes.set(lane,row);
    });
    lanes.forEach(function(last){last.classList.remove("has-next");});
  }
  let seenRow=null, seenSocket=null, seenId=null, seenViewer="";
  function latestPublicRow(){
    if(!c?.closest("#journal.on")||c.classList.contains("dmx-on"))return null;
    const list=Le();
    // Read backwards: unrelated DM rows and typing/optimistic placeholders are not eligible.
    for(let row=list?.lastElementChild;row;row=row.previousElementSibling){
      if(row.matches('.chat-msg[data-id]:not(.chat-private,.chat-typing-msg,[data-dm],[data-id^="opt-"])'))return row;
    }
    return null;
  }
  function trackSeen(){
    const viewer=String(s?.username||"").toLowerCase(), row=latestPublicRow();
    if(viewer!==seenViewer || (row && row!==seenRow)){
      seenRow?.querySelector(".chat-seen")?.remove();seenRow=row;seenViewer=viewer;
    }
    // Re-query after closing/reopening Globe or switching tabs; don't erase a valid badge on exit.
    if(!row || document.hidden || !viewer){seenId=null;return;}
    if(p?.readyState!==1 || (seenSocket===p && seenId===row.dataset.id))return;
    const box=(row.querySelector(".chat-bubble")||row).getBoundingClientRect(), vv=window.visualViewport;
    const viewportTop=vv?.offsetTop||0, viewportBottom=viewportTop+(vv?.height||innerHeight);
    const header=c.querySelector(".dmx-room-nav"), composer=c.querySelector(".chat-inputrow");
    const top=Math.max(viewportTop,header?.getBoundingClientRect().bottom||0), bottom=Math.min(viewportBottom,composer?.getBoundingClientRect().top||viewportBottom);
    if(!box.width||!box.height||Math.min(box.bottom,bottom)-Math.max(box.top,top)<Math.min(12,box.height))return;
    try{p.send(JSON.stringify({t:"public_seen",id:row.dataset.id}));}
    catch(_){return;}
    seenSocket=p;seenId=row.dataset.id;
  }
  function paintSeen(packet){
    const row=latestPublicRow();if(!row||row.dataset.id!==packet.id||!s?.username)return;
    if(seenRow!==row){seenRow?.querySelector(".chat-seen")?.remove();seenRow=row;seenViewer=s.username.toLowerCase();}
    let line=row.querySelector(".chat-seen");
    const total=Math.max(0,Math.floor(Number(packet.total)||0)), viewer=s.username.toLowerCase();
    const named=(Array.isArray(packet.readers)?packet.readers:[]).filter(r=>r&&typeof r.name==="string"&&r.name);
    const namedOthers=named.filter(r=>r.name.toLowerCase()!==viewer);
    const others=Math.max(0,total-(named.length-namedOthers.length));
    if(!others){line?.remove();return;}
    const readers=namedOthers.slice(-3), remaining=Math.max(0,others-readers.length);
    const label="Seen by "+(readers.length?readers.map(r=>"@"+r.name).join(", ")+(remaining?" and "+remaining+" more":""):others+(others===1?" person":" people"));
    if(!line){line=document.createElement("small");line.className="chat-seen dmx-receipt-faces";line.setAttribute("role","img");(row.querySelector(".chat-msg-main")||row).append(line);}
    if(line.getAttribute("aria-label")===label&&line.dataset.pictureIds===JSON.stringify(readers))return;
    line.setAttribute("aria-label",label);line.title=label;line.dataset.pictureIds=JSON.stringify(readers);
    line.replaceChildren();
    readers.forEach(reader=>{
      const face=document.createElement("img");face.className="dmx-av";face.alt="";face.width=13;face.height=13;
      const version=Number(reader.av), profile=Je[reader.name.toLowerCase()];
      if(version>0 || profile?.hasImg){
        face.src=e+"/api/avatarimg/"+encodeURIComponent(reader.name)+"?v="+(version||profile.imgV||0);
        face.addEventListener("error",()=>{face.src="img/default-avatar.jpg";},{once:true});
      }else face.src="img/default-avatar.jpg";
      line.append(face);
    });
    if(remaining){const more=document.createElement("span");more.className="dmx-receipt-count";more.setAttribute("aria-hidden","true");more.textContent="+"+remaining;line.append(more);}
  }
  function mpGroupNow(el) { var l = el && el.parentNode; l && l.classList && l.classList.contains("chat-msgs") && mpGroupMsgs(l); }
  (function () {
    var watched = null, obs = null;
    setInterval(function hook() {
      trackSeen();
      var l = document.querySelector(".chat-msgs");
      if (!l || l === watched) return;
      obs && obs.disconnect();
      watched = l;
      /* MutationObserver callbacks run before the next paint, so grouping never shows a frame of ungrouped messages */
      obs = new MutationObserver(function (changes) {
        if (!watched) return;
        var lanes = new Set(), full = false;
        changes.forEach(function (change) {
          [change.addedNodes, change.removedNodes].forEach(function(nodes) {
            nodes.forEach(function(row) {
              if (!row.matches?.(".chat-msg:not(.chat-typing-msg)")) return;
              if (row.dataset.dm) lanes.add(row.dataset.dm); else full = true;
            });
          });
        });
        if (full) mpGroupMsgs(watched);
        else lanes.forEach(function(id) { mpGroupMsgs(watched,id); });
      });
      obs.observe(l, { childList: true });
      mpGroupMsgs(l);
    }, 700);
  })();
  function mpPwRefresh(user) {
    document.querySelectorAll(".chat-msg[data-user]").forEach(function (m) {
      var u = m.getAttribute("data-user");
      (!user || pwKey(u) === pwKey(user)) && mpPwApply(m, u);
    });
    if (!user || pwKey(user) === pwKey(s?.username)) mpPwOwnGlobeSphere();
    mpPwDock();
  }
  function mpPwOwnGlobeSphere() {
    if (s?.username && Array.isArray(s.powersOn)) {
      var self = CSS.escape(pwKey(s.username)), equipped = s.powersOn.includes("sphere");
      document.querySelectorAll('.fd-pwav[data-pw-user="' + self + '"]').forEach(function (avatar) {
        avatar.classList.toggle("pw-sphere", equipped);
      });
    }
  }
  /* Bottom dock (per dc): your avatar in the nav pill wears the same avatar powers (hat, Sphere, ...) */
  function mpPwDock() {
    var d = document.querySelector("#mp-dock .mpd-me");
    if (!d) return;
    if (s && s.username && d.querySelector(".chat-avatar-wrap")) mpPwApply(d, s.username);
    else PW_KEYS.forEach(function (k) { d.classList.remove("pw-" + k); });
  }
  window.MPPwDock = mpPwDock;
  function mpPwMerge(map, reset) {
    reset && (PW = Object.create(null));
    for (var k in map) PW[pwKey(k)] = map[k];
    mpPwRefresh();
  }
  function mpPwTake(e) { e && e.user && "pw" in e && (PW[pwKey(e.user)] = e.pw || null); }
  function mpPwSet(user, pw) { PW[pwKey(user)] = pw || null; mpPwRefresh(user); }
  function mpPwFromProfile(u) {
    var out = {}, st = (u && u.powerSettings) || {};
    ((u && u.powersOn) || []).forEach(function (id) {
      var s1 = st[id] || {}, c = s1.color ? PW_COLORS[s1.color] || (/^#[0-9a-f]{6}$/i.test(s1.color) ? s1.color : null) : null;
      out[id] = id === "hat" ? s1.style || "beanie" : id === "couture" ? s1.color || "ivory" : c || (id === "rgb" ? s1.speed || "slow" : 1);
    });
    /* Hat style can pick Chanel / Louis once unlocked (same rule as the Worker) */
    if (out.hat === "chanel" || out.hat === "louis") {
      var want = out.hat, own = (u && u.powers) || [], hs = st.hat || {};
      delete out.hat; delete out.couture; delete out.louis;
      if (want === "chanel" && own.indexOf("couture") >= 0) out.couture = hs.chanel || (st.couture || {}).color || "ivory";
      else if (want === "louis" && own.indexOf("louis") >= 0) out.louis = 1;
      else out.hat = "beanie";
    }
    out.couture && (delete out.hat, delete out.louis);
    out.louis && delete out.hat;
    out.aura && st.aura && st.aura.match === "bubble" && out.bubble && (out.aura = out.bubble);
    var ch = ((u && u.badges) || []).filter(function (b) { return ["verified", "member", "kitty", "mask", "robot"].indexOf(b) >= 0; });
    u && u.verified && ch.indexOf("verified") < 0 && ch.unshift("verified");
    /* one gem charm at a time (per dc), the same rule as the Worker's powerStyle */
    var gem = ["diamond", "emerald", "ruby", "heart"].filter(function (g) { return out[g]; })[0];
    ["diamond", "emerald", "ruby", "heart"].forEach(function (g) { g !== gem && delete out[g]; });
    gem && ch.push(gem);
    ch.length && (out.charms = ch);
    return out;
  }
  window.MPOpenMyProfileView = function () {
    if (!s) return !1;
    vt();
    var n = 0;
    (function expand() {
      var o = document.querySelector(".mp-profile-summary-open");
      if (o) return void o.click();
      ++n < 30 && setTimeout(expand, 80);
    })();
    return !0;
  };
  /* Own messages show your name and time above the bubble, like everyone else's (per dc). */
  function mpRelTime(ts) {
    if (!ts) return "";
    var t = Math.max(1, Math.floor((Date.now() - ts) / 1e3));
    if (t < 60) return t + "s";
    var n = Math.floor(t / 60);
    if (n < 60) return n + "m";
    var a = Math.floor(n / 60);
    if (a < 24) return a + "h";
    var r = Math.floor(a / 24);
    return r < 7 ? r + "d" : new Date(ts).toLocaleDateString();
  }
  function mpMineMain(o, e) {
    var w = document.createElement("div"), h = document.createElement("div"), nm = document.createElement("strong"), tm = document.createElement("span");
    w.className = "chat-msg-main is-mine";
    h.className = "chat-msg-head";
    nm.textContent = mpName(e.user) || "";
    tm.className = "chat-time";
    tm.textContent = mpRelTime(e.ts);
    h.appendChild(nm);
    h.appendChild(tm);
    w.appendChild(h);
    o.appendChild(w);
    return w;
  }
  function mpStar(c) { return window.MPStar ? MPStar(c) : '<span class="mp-star' + (c ? " " + c : "") + '" aria-hidden="true">★</span>'; }
  /* Tapping an @mention in a chat bubble opens that person's compact profile card in the top bar (per dc). */
  function mpMentionOpen(e) {
    var m = e.target && e.target.closest && e.target.closest(".chat-msg .chat-mention[data-u]");
    if (!m) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    mpPB(m.getAttribute("data-u"), window.MPProfiles && MPProfiles.topBar ? MPProfiles.topBar() : null);
  }
  document.addEventListener("click", mpMentionOpen, true);
  document.addEventListener("keydown", mpMentionOpen, true);
  function mpPB(u, anchor) {
    if (!u) return;
    if (!anchor || !anchor.isConnected) anchor = MPProfiles.topBar();
    if (!anchor) return;
    if (mpPBel && String(mpPBel._u).toLowerCase() === String(u).toLowerCase()) return mpPBclose();
    mpPBclose(!0);
    var route = location.hash, rq = ++mpPBreq,
      host = MPProfiles.topBar(), chatHost = host?.classList.contains("dmx-head") ? host : null,
      cached = mpPBget(u);
    if (chatHost) window.MPDM?.dismiss();
    if (cached) mpPBshow(cached, anchor, rq, !0, u);
    E("/api/user/" + encodeURIComponent(u))
      .then(function (t) {
        if (rq !== mpPBreq || route !== location.hash || (chatHost && MPProfiles.topBar() !== chatHost) || !(t && t.ok && t.user)) return;
        mpPBput(t.user);
        mpPBshow(t.user, anchor, rq, !1, u);
      })
      .catch(function () {});
  }
  var mpPM = { on: !1, to: null, lp: 0 };
  function mpPMEnable() {
    mpPM.on = !0;
    /* a whisper alert opened before the socket said hello: arm the reply now */
    if (mpPM.want && s) { var w = mpPM.want; mpPM.want = null; mpPMStart(w); }
  }
  function mpPMRow() {
    return document.querySelector("#chat .chat-inputrow");
  }
  var MP_IC = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  /* Typing !username mutes or unmutes that user (per dc); nothing is sent. */
  function mpBangMute(text) {
    var m = /^!([a-z0-9_]{1,16})$/i.exec(text);
    if (!m || !window.mpHide || !s) return !1;
    var u = m[1].toLowerCase();
    if (s && u === String(s.username).toLowerCase()) return mpHide.toast("You can't mute yourself"), !0;
    mpHide.is(u) ? (mpHide.unhide(u), mpHide.toast(mpAt(u) + " is unmuted")) : mpHideUser(u);
    return !0;
  }
  function mpHideUser(u, id) {
    mpHide.hide(u, id);
    window.haptic && window.haptic(12);
    mpPM.to && String(mpPM.to).toLowerCase() === String(u).toLowerCase() && mpPMStop();
    mpHide.toast(mpAt(u) + " is hidden", function () { mpHide.unhide(u); mpHide.toast(mpAt(u) + " is visible again"); });
  }
  function mpAvMenu(el, u) {
    var items = [];
    /* DM (dc t783u): open or start a private DM from the avatar hold menu */
    s && window.MPDM && items.push({ label: "DM", icon: "<svg " + MP_IC + '><path d="M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4.3A8 8 0 1 1 20.5 11.5z"/></svg>', run: function () { MPDM.dmUser(u); } });
    mpPM.on && s && items.push({ label: "Whisper", icon: "<svg " + MP_IC + '><path d="M21.9918 12.8046C21.9851 13.0352 21.9745 13.2648 21.9598 13.4922C21.6856 17.7346 18.3536 21.1138 14.1706 21.3919C13.4574 21.4393 12.7285 21.5013 12 21.5013C10.4054 21.5013 8.95127 21.3641 7.44544 20.7906C7.44544 20.7906 5.56108 22.2592 3.69962 21.959H3.69961C3.31008 21.8962 3.11532 21.8648 3.00091 21.6347C2.8865 21.4046 3.00788 21.176 3.25063 20.7189C3.65964 19.9487 3.92248 19.174 3.80076 18.3309C3.73703 17.8895 3.50433 17.4977 3.27644 17.114L3.26529 17.0952C2.62637 16.0191 2.12462 14.7979 2.04024 13.4922C1.98659 12.662 1.98659 11.8023 2.04024 10.9721C2.31441 6.72972 5.64639 3.35048 9.8294 3.07242C11.1415 2.9852 12.5095 2.97817 13.8327 3.05179"/><path d="M16.75 5.50134V4.00134C16.75 2.89677 17.6454 2.00134 18.75 2.00134C19.8546 2.00134 20.75 2.89677 20.75 4.00134V5.50134M17.5 10.0013H20C20.9428 10.0013 21.4142 10.0013 21.7071 9.70845C22 9.41556 22 8.94415 22 8.00134V7.50134C22 6.55853 22 6.08713 21.7071 5.79424C21.4142 5.50134 20.9428 5.50134 20 5.50134H17.5C16.5572 5.50134 16.0858 5.50134 15.7929 5.79424C15.5 6.08713 15.5 6.55853 15.5 7.50134V8.00134C15.5 8.94415 15.5 9.41556 15.7929 9.70845C16.0858 10.0013 16.5572 10.0013 17.5 10.0013Z"/><path d="M8.75 15.0013H15.25M8.75 10.0013H12.25"/></svg>', run: function () { mpPMStart(u); } });
    s && items.push({ label: "Hide", danger: !0, icon: "<svg " + MP_IC + '><path d="M2.25 12C2.25 17.5228 6.72715 22 12.25 22C17.7728 22 22.25 17.5228 22.25 12C22.25 6.47715 17.7728 2 12.25 2C6.72715 2 2.25 6.47715 2.25 12Z"/><path d="M5.25 5L19.25 19"/></svg>', run: function () { mpHideUser(u); } });
    items.length && mpHide.menu(el, items, "avatar");
  }
  window.addEventListener("mp-hidden-change", function () {
    try { Object.keys(De).forEach(function (id) { De[id] && De[id].reactions && we(id, De[id].reactions); }); mpResyncQuotes(null,true); } catch (e) {}
  });
  function mpPMStart(e) {
    if (window.MPDM && !c.classList.contains("dmx-room")) MPDM.open("room");
    mpPM.to = e;
    document.dispatchEvent(new Event("mp-chat-recipient-change"));
    // A profile on Globe must reveal Chat before focusing its private composer.
    if (!document.querySelector('#journal.on')) {
      if (window.MPNav && MPNav.show) MPNav.show('journal');
      else location.hash = '#chat';
    }
    var t = mpPMRow();
    if (t) {
      var n = t.querySelector(".chat-pm-chip");
      (n ||
        (((n = document.createElement("div")).className = "chat-pm-chip"),
        (n.innerHTML =
          '<svg class="chat-pm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M12 14.5V17.5M13 14.5C13 15.0523 12.5523 15.5 12 15.5C11.4477 15.5 11 15.0523 11 14.5C11 13.9477 11.4477 13.5 12 13.5C12.5523 13.5 13 13.9477 13 14.5Z"/><path d="M16.5 9V6.5C16.5 4.01472 14.4853 2 12 2C9.51471 2 7.49999 4.01472 7.49999 6.5V9"/><path d="M4.2678 18.8447C4.49268 20.515 5.87612 21.8235 7.55965 21.9009C8.97627 21.966 10.4153 22 12 22C13.5847 22 15.0237 21.966 16.4403 21.9009C18.1239 21.8235 19.5073 20.515 19.7322 18.8447C19.8789 17.7547 20 16.6376 20 15.5C20 14.3624 19.8789 13.2453 19.7322 12.1553C19.5073 10.485 18.1239 9.17649 16.4403 9.09909C15.0237 9.03397 13.5847 9 12 9C10.4153 9 8.97627 9.03397 7.55965 9.09909C5.87612 9.17649 4.49268 10.485 4.2678 12.1553C4.12104 13.2453 3.99999 14.3624 3.99999 15.5C3.99999 16.6376 4.12104 17.7547 4.2678 18.8447Z"/></svg><span class="chat-pm-txt"></span><button type="button" class="chat-pm-x" aria-label="Cancel private message"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="11" height="11"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg></button>'),
        n.querySelector(".chat-pm-x").addEventListener("click", function (e) {
          (e.preventDefault(), mpPMStop());
        }),
        t.appendChild(n)),
        (n.querySelector(".chat-pm-txt").textContent = "Only " + mpAt(e) + " can see this message"),
        t.classList.add("chat-pm-mode"));
      var m = document.querySelector("#chat .chat-msgs"),
        b = document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 200;
      (m && m.style.setProperty("--pm-h", "46px"), b && setTimeout(function () { window.scrollTo(0, document.documentElement.scrollHeight); }, 30));
      var a = t.querySelector(".chat-inputbar textarea");
      a && (a.setAttribute("placeholder", "Whisper to " + mpAt(e)), a.focus());
    }
  }
  function mpPMStop() {
    mpPM.to = null;
    document.dispatchEvent(new Event("mp-chat-recipient-change"));
    var e = mpPMRow();
    if (e) {
      var t = e.querySelector(".chat-pm-chip");
      (t && t.remove(), e.classList.remove("chat-pm-mode"));
      var m = document.querySelector("#chat .chat-msgs");
      m && m.style.setProperty("--pm-h", "0px");
      var n = e.querySelector(".chat-inputbar textarea");
      n && n.setAttribute("placeholder", "Message");
    }
  }  /* Whisper alerts (push, tray, live pop) open Chat with a whisper back to the sender armed. */
  function mpWhisperTo(u) {
    u = String(u || "").replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{1,16}$/.test(u) || (s && u === String(s.username).toLowerCase())) return !1;
    if (mpPM.on && s) return mpPMStart(u), !0;
    mpPM.want = u;
    return !0;
  }
  window.MPChat = window.MPChat || {};
  window.MPChat.whisper = mpWhisperTo;
  (function () {
    try {
      var q = new URLSearchParams(location.search || ""), w = q.get("whisper");
      if (!w) return;
      q.delete("whisper");
      var rest = q.toString();
      history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
      mpWhisperTo(w);
    } catch (e) {}
  })();

  function mpPMCaption(e, t) {
    if (!e.querySelector(".chat-pm-cap")) {
      var n = document.createElement("div");
      n.className = "chat-pm-cap";
      var a = s && t.to && String(t.to).toLowerCase() === String(s.username).toLowerCase();
      n.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="10" height="10" aria-hidden="true"><path d="M12 14.5V17.5M13 14.5C13 15.0523 12.5523 15.5 12 15.5C11.4477 15.5 11 15.0523 11 14.5C11 13.9477 11.4477 13.5 12 13.5C12.5523 13.5 13 13.9477 13 14.5Z"/><path d="M16.5 9V6.5C16.5 4.01472 14.4853 2 12 2C9.51471 2 7.49999 4.01472 7.49999 6.5V9"/><path d="M4.2678 18.8447C4.49268 20.515 5.87612 21.8235 7.55965 21.9009C8.97627 21.966 10.4153 22 12 22C13.5847 22 15.0237 21.966 16.4403 21.9009C18.1239 21.8235 19.5073 20.515 19.7322 18.8447C19.8789 17.7547 20 16.6376 20 15.5C20 14.3624 19.8789 13.2453 19.7322 12.1553C19.5073 10.485 18.1239 9.17649 16.4403 9.09909C15.0237 9.03397 13.5847 9 12 9C10.4153 9 8.97627 9.03397 7.55965 9.09909C5.87612 9.17649 4.49268 10.485 4.2678 12.1553C4.12104 13.2453 3.99999 14.3624 3.99999 15.5C3.99999 16.6376 4.12104 17.7547 4.2678 18.8447Z"/></svg>';
      var r = document.createElement("span");
      ((r.textContent = a ? "Only visible to you" : "Only visible to " + mpAt(t.to || "")), n.appendChild(r));
      var o = e.querySelector(".chat-msg-main") || e.querySelector(".chat-photo-col") || e;
      if (o === e) {
        var i = e.querySelector(".chat-bubble");
        i && i.parentNode === e ? i.appendChild(n) : e.appendChild(n);
      } else o.appendChild(n);
    }
  }
  function ee(e, t) {
    (e.classList.add("chat-avatar-click"),
      e.setAttribute("role", "button"),
      e.setAttribute("tabindex", "0"),
      e.setAttribute("aria-label", "View " + t + "'s profile"));
    var n = function (e) {
      if (Date.now() - mpPM.lp < 700) return void (e && (e.stopPropagation(), e.preventDefault()));
      (e && e.stopPropagation(), mpPB(t, avEl));
    };
    /* long-press an avatar = whisper to that user (per dc; only once the Worker supports it) */
    var lpT = null,
      lpXY = null,
      avEl = e,
      lpGo = function (e) {
        if (t && s && t.toLowerCase() === String(s.username).toLowerCase()) {
          /* own avatar: long-press does nothing (and must not fall through to the profile tap) */
          clearTimeout(lpT);
          lpT = setTimeout(function () { mpPM.lp = Date.now(); }, 480);
          return;
        }
        if (t) {
          var n = (e.touches && e.touches[0]) || e;
          ((lpXY = [n.clientX, n.clientY]),
            clearTimeout(lpT),
            (lpT = setTimeout(function () {
              ((mpPM.lp = Date.now()), window.haptic && window.haptic(20), mpAvMenu(avEl, t));
            }, 480)));
        }
      },
      lpMv = function (e) {
        var t = (e.touches && e.touches[0]) || e;
        lpXY && (Math.abs(t.clientX - lpXY[0]) > 10 || Math.abs(t.clientY - lpXY[1]) > 10) && clearTimeout(lpT);
      },
      lpEnd = function () {
        clearTimeout(lpT);
      };
    (e.addEventListener("touchstart", lpGo, { passive: !0 }),
      e.addEventListener("touchmove", lpMv, { passive: !0 }),
      e.addEventListener("touchend", lpEnd),
      e.addEventListener("touchcancel", lpEnd),
      e.addEventListener("mousedown", lpGo),
      e.addEventListener("mouseup", lpEnd),
      e.addEventListener("contextmenu", function (e) {
        e.preventDefault();
      }),
      e.addEventListener("click", n),
      e.addEventListener("keydown", function (e) {
        ("Enter" !== e.key && " " !== e.key) || (e.preventDefault(), n(e));
      }));
  }
  function te(e) {
    var t = c.querySelector(".chat-points-num");
    t && (t.textContent = e);
  }
  function ne(e) {
    if (e) {
      var t = e.querySelector(".chat-avatar-wrap");
      if (t) {
        var n = t.querySelector(".chat-badge, .chat-verified, .chat-badge-kitty, .chat-badge-mask");
        n && n.remove();
        var a = P(s);
        a && t.insertAdjacentHTML("beforeend", a);
      }
      mpAuthEmit();
    }
  }
  /* Auth state for other modules (shop Globe tile): window.MPAuthUser is the
     signed-in user or null, and "mp-auth" fires on every sign-in/out render. */
  function mpAuthEmit() {
    try {
      window.MPAuthUser = s || null;
      mpPwOwnGlobeSphere();
      document.dispatchEvent(new CustomEvent("mp-auth", { detail: { user: s || null } }));
    } catch (e) {}
  }
  var mpInitialHistoryReady = false, mpChatReplyEnabled = false;
  var mpReplyIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 6-6 6 6 6M4 12h9a6 6 0 0 1 6 6"/></svg>';
  function mpChatReplyTarget(id, threadId) {
    const m = typeof id === "string" && De[id];
    return m && !m.deleted && !m.private && !m.to && (m.threadId || null) === (threadId || null) &&
      !window.mpHide?.is?.(m.user) ? m : null;
  }
  function mpReplyText(m) {
    if (!m) return "Original message unavailable";
    const text = typeof m.text === "string" ? m.text.trim() : "";
    if (text && !m.media && /^https:\/\/(?:[^/]*\.)?giphy\.com\//i.test(text)) return "GIF";
    return text.slice(0,140) || (m.media ? m.media.kind === "video" ? "Video" : "Photo" : "Message");
  }
  function mpReplyPaint(node, id, threadId) {
    const parent = mpChatReplyTarget(id,threadId);
    node.firstElementChild.textContent = parent ? (mpName(parent.user) || "@"+parent.user) : "Reply";
    node.lastElementChild.textContent = mpReplyText(parent);
    node.setAttribute("aria-disabled",String(!parent));
  }
  function mpReplyQuote(m) {
    if (typeof m.replyTo !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(m.replyTo) || m.replyTo === m.id || m.private || m.to) return null;
    const quote=document.createElement("button");
    quote.type="button"; quote.className="chat-reply-quote"; quote.dataset.replyId=m.replyTo;
    quote.append(document.createElement("strong"),document.createElement("span"));
    mpReplyPaint(quote,m.replyTo,m.threadId);
    quote.addEventListener("click",function(ev) {
      ev.stopPropagation();
      if(!mpChatReplyTarget(m.replyTo,m.threadId))return;
      const current=window.MPDM?.target() || null;
      if ((m.threadId||null)!==current || (c.classList.contains("dmx-on") && !current)) return;
      const row=c.querySelector('.chat-msg[data-id="'+CSS.escape(m.replyTo)+'"]');
      if(!row?.getClientRects().length){mpToast("Scroll up to load the original message.");return;}
      row.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
      row.focus({preventScroll:true});
      row.classList.remove("is-reply-target");
      requestAnimationFrame(()=>row.classList.add("is-reply-target"));
    });
    return quote;
  }
  function mpPlaceReply(row, message) {
    const quote = mpReplyQuote(message);
    const main = row.querySelector(".chat-msg-main");
    const body = main?.querySelector(":scope > :is(.chat-bubble,.chat-photo-card,.chat-photo-col)");
    if (quote && body) body.before(quote);
  }
  function mpResyncQuotes(id, all) {
    const selectors = id ? '.chat-reply-quote[data-reply-id="'+CSS.escape(id)+'"]' : all ? ".chat-reply-quote" : '.chat-reply-quote[aria-disabled="true"]';
    c.querySelectorAll(selectors).forEach(quote=>mpReplyPaint(quote,quote.dataset.replyId,quote.closest(".chat-msg")?.dataset.dm));
  }
  var mpComposerViewport = null;
  function mpInitialHistoryDone(token) {
    if (token !== d || !s || mpInitialHistoryReady) return;
    mpInitialHistoryReady = true;
    document.dispatchEvent(new Event("mp-chat-history-ready"));
  }
  function ae() {
    mpInitialHistoryReady = false; mpChatReplyEnabled = false;
    if (mpComposerViewport) { mpComposerViewport.abort(); mpComposerViewport = null; }
    (mt(),
      (s = null),
      window.mpHide && mpHide.setViewer(null),
      mpAuthEmit(),
      (c.innerHTML =
        '<div class="chat-head glassbar"><div class="chat-title">Chat</div><div class="chat-head-right"><button type="button" class="btn chat-topbar-signin" id="chat-signin-top">Sign in</button></div></div><div class="chat-auth"><div class="chat-auth-head"><div class="chat-auth-title">Your account gets you exclusive access to everything Misery</div><div class="chat-auth-sub">Don\'t want to sign in or sign up? <a href="#" class="chat-auth-forum">Browse the forum</a> or <a href="#" class="chat-auth-shop">view our webstore</a> instead.</div></div><div class="chat-card"><div class="chat-tabs" data-active="login"><span class="chat-tabs-slider"></span><button type="button" class="on" data-tab="login">Sign in</button><button type="button" data-tab="register">Sign up</button></div><label class="chat-field"><span>Username</span><input type="text" name="username" maxlength="16" autocomplete="off" autocapitalize="none" spellcheck="false" readonly data-ro-unlock></label><label class="chat-field"><span>Password</span><input type="password" name="password" maxlength="72" autocomplete="off" readonly data-ro-unlock></label><div class="pwd-strength" hidden><div class="pwd-bars"><span></span><span></span><span></span><span></span></div><div class="pwd-labels"><span>Strength</span><span class="pwd-level"></span></div></div><label class="chat-field chat-secret hidden"><span>Owner secret</span><input type="password" name="secret" autocomplete="off"></label><div class="chat-err" role="alert"></div><div class="cf-turnstile-wrap" hidden><div class="cf-turnstile" data-sitekey="0x4AAAAAAFV46HnTH3nPGGRk" data-theme="auto"></div></div><button type="button" class="btn accent chat-submit">Sign in</button><button type="button" class="btn chat-xbtn"><span class="chat-xlogo">' +
        a +
        "</span>Continue with X</button><button type='button' class='chat-forgot'>Forgot password?</button></div></div>"));
    var e = "login",
      o = c.querySelector(".chat-err"),
      l = c.querySelector('input[name="username"]'),
      u = c.querySelector('input[name="password"]'),
      m = c.querySelector(".pwd-strength"),
      p = m ? m.querySelectorAll(".pwd-bars span") : [],
      h = m ? m.querySelector(".pwd-level") : null,
      v = ["Weak", "Fair", "Good", "Strong"],
      f = ["#FF7A7A", "#F59E0B", "#38BDF8", "#6EE7B7"];
    function g() {
      if (m) {
        var t = "register" === e,
          n = u.value;
        if (t && n) {
          m.hidden = !1;
          for (
            var a = (function (e) {
                if (!e) return 0;
                var t = 0;
                return (
                  e.length >= 8 && (t += 1),
                  /[A-Z]/.test(e) && (t += 1),
                  /[0-9]/.test(e) && (t += 1),
                  /[^A-Za-z0-9]/.test(e) && (t += 1),
                  t
                );
              })(n),
              r = 0;
            r < p.length;
            r++
          )
            p[r].style.background = r < a ? f[a - 1] : "";
          h && ((h.textContent = v[a - 1] || "Weak"), (h.style.color = a > 0 ? f[a - 1] : ""));
        } else m.hidden = !0;
      }
    }
    u.addEventListener("input", g);
    var b = c.querySelector(".chat-secret"),
      y = c.querySelector('input[name="secret"]'),
      w = c.querySelector(".chat-submit");
    function C(e) {
      o.textContent = e || "";
    }
    function x() {
      var t = "register" === e && "dc" === l.value.trim().toLowerCase();
      b.classList.toggle("hidden", !t);
    }
    var k = c.querySelector(".chat-tabs"),
      L = c.querySelector(".chat-tabs-slider");
    var slideLayout="";
    function S(animate) {
      if(!k||!L)return false;
      var button=k.querySelector('button.on')||k.querySelector('button'),width=button&&button.offsetWidth;
      if(!width)return false;
      var height=button.offsetHeight,left=button.offsetLeft,top=button.offsetTop;
      var layout=[width,height,left,top].join('|');
      if(layout===slideLayout)return true;slideLayout=layout;
      if(!animate)L.classList.add('no-anim');
      L.style.width=width+'px';L.style.height=height+'px';
      L.style.transform='translate3d('+(left-3)+'px,'+(top-3)+'px,0)';
      if(!animate){void L.offsetWidth;L.classList.remove('no-anim');}
      return true;
    }
    if (
      (S(false),
      window.ResizeObserver && k
        ? new ResizeObserver(function () { S(false); }).observe(k)
        : (window.addEventListener("resize",function(){S(false);}),
          new MutationObserver(function(){S(false);}).observe(document.getElementById('journal'),{attributes:true,attributeFilter:['class']})),
      !document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]'))
    ) {
      // Turnstile loads only once the sign-in card is actually on screen
      // (Chat tab open), not on every page load / every tab.
      var T = function () {
          if (document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) return;
          var t = document.createElement("script");
          ((t.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"),
            (t.async = !0),
            (t.defer = !0),
            document.head.appendChild(t));
        },
        Tc = c.querySelector(".chat-card") || c;
      if (window.IntersectionObserver) {
        var To = new IntersectionObserver(function (t) {
          t.some(function (e) {
            return e.isIntersecting;
          }) && (To.disconnect(), T());
        });
        To.observe(Tc);
      } else T();
    }
    var A = c.querySelector(".cf-turnstile-wrap");
    /* Turnstile only auto-renders when its script first loads. After sign-out the card is rebuilt and the
       script is already there, so render the widget ourselves whenever Sign up shows it empty. */
    function tsEnsure(wrap, tries) {
      var el = wrap && wrap.querySelector(".cf-turnstile");
      if (!el || el.querySelector("iframe") || el.getAttribute("data-mp-rendered") === "1") return;
      if (!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) {
        var t0 = document.createElement("script");
        t0.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
        t0.async = !0;
        document.head.appendChild(t0);
      }
      if (!window.turnstile || !window.turnstile.render) {
        (tries || 0) < 40 && setTimeout(function () { tsEnsure(wrap, (tries || 0) + 1); }, 150);
        return;
      }
      if (el.querySelector("iframe")) return;
      try {
        el.setAttribute("data-mp-rendered", "1");
        window.turnstile.render(el, { sitekey: el.getAttribute("data-sitekey"), theme: el.getAttribute("data-theme") || "auto" });
      } catch (e) { el.removeAttribute("data-mp-rendered"); }
    }
    c.querySelectorAll(".chat-tabs button").forEach(function (t) {
      t.addEventListener("click", function () {
        var n,
          a = "register" === (e = t.getAttribute("data-tab"));
        (A && (A.hidden = !a), a && tsEnsure(A),
          c.querySelectorAll(".chat-tabs button").forEach(function (e) {
            e.classList.toggle("on", e === t);
          }),
          (n = a),
          k && k.setAttribute("data-active", n ? "register" : "login"),
          S(!0),
          (w.textContent = a ? "Sign up" : "Sign in"),
          Fg && (Fg.hidden = a),
          C(""),
          x(),
          g());
      });
    });
    var N = c.querySelector(".chat-auth-forum");
    N &&
      N.addEventListener("click", function (e) {
        e.preventDefault();
        var t = document.querySelector('[data-view="forum"]');
        t && t.click();
      });
    var P = c.querySelector(".chat-auth-shop");
    P &&
      P.addEventListener("click", function (e) {
        e.preventDefault();
        var t = document.querySelector('[data-view="shop"]');
        t && t.click();
      });
    var I = c.querySelector("#chat-signin-top"),
      Fg = c.querySelector(".chat-forgot");
    Fg &&
      Fg.addEventListener("click", function () {
        rcOpenRecover(l.value.trim());
      });
    function q() {
      var t = l.value.trim(),
        n = u.value;
      if ((C(""), "register" !== e || /^[a-zA-Z0-9_]{3,16}$/.test(t) || "l" === t.toLowerCase()))
        if (t)
          if (!n || n.length < 8) C("Password must be at least 8 characters.");
          else {
            var a = { username: t, password: n, deviceId: i() };
            if ("register" === e) {
              ("dc" === t.toLowerCase() && (a.secret = y.value));
              try {
                document.querySelector(".cf-turnstile-wrap:not([hidden]) iframe");
                if (window.turnstile) {
                  var o = window.turnstile.getResponse();
                  o && (a.turnstileToken = o);
                }
              } catch (e) {}
              if (!a.turnstileToken) return void C("Please complete the security check.");
            }
            ((w.disabled = !0),
              E("login" === e ? "/api/login" : "/api/register", { method: "POST", body: a })
                .then(function (e) {
                  if (((w.disabled = !1), e && e.ok)) {
                    d = e.token;
                    try {
                      localStorage.setItem(r, d);
                    } catch (e) {}
                    ((s = e.user), window.mpHide && mpHide.setViewer(s.username), ke());
                    e.recoveryCode
                      ? rcShowCode(e.recoveryCode, s.username, {
                          eyebrow: "",
                        })
                      : (rcResetNotice(e.pwResetAt), rcMaybePrompt());
                  } else {
                    C((e && e.error) || "Something went wrong.");
                    try {
                      window.turnstile && window.turnstile.reset();
                    } catch (e) {}
                  }
                })
                .catch(function () {
                  ((w.disabled = !1), C("Couldn't reach the chat server. Try again."));
                }));
          }
        else C("Enter your username.");
      else C("Username must be 3–16 characters: letters, numbers, _");
    }
    (I &&
      I.addEventListener("click", function () {
        var e = c.querySelector('[data-tab="login"]');
        (e && e.click(), l && l.focus());
      }),
      l.addEventListener("input", x),
      w.addEventListener("click", q));
    var O = c.querySelector(".chat-xbtn");
    if (O) {
        O.addEventListener("click", function () {
          O.disabled = !0;
          // Turnstile is lazy-loaded with the sign-in card, so give it up to
          // ~4 s to produce a token (new X accounts need one) before going.
          var tries = 0;
          (function waitTs() {
            var tk = "";
            try {
              window.turnstile && (tk = window.turnstile.getResponse() || "");
            } catch (e) {}
            if (!tk && tries++ < 16) return void setTimeout(waitTs, 250);
            startX(tk ? { turnstileToken: tk } : {});
          })();
        });
      function startX(e) {
          E("/api/x/pkce-start", { method: "POST", body: e })
            .then(function (e) {
              if (e && e.ok) {
                try {
                  sessionStorage.setItem("x_state", e.state);
                } catch (e) {}
                try {
                  localStorage.setItem("x_state", e.state);
                } catch (e) {}
                if (e.pollKey)
                  try {
                    localStorage.setItem(
                      "x_poll",
                      JSON.stringify({ state: e.state, pollKey: e.pollKey, ts: Date.now() }),
                    );
                  } catch (e) {}
                var a = e.state + "." + i(),
                  r =
                    "https://x.com/i/oauth2/authorize?response_type=code&client_id=" +
                    encodeURIComponent(t) +
                    "&redirect_uri=" +
                    encodeURIComponent(n) +
                    "&scope=" +
                    encodeURIComponent("users.read tweet.read") +
                    "&state=" +
                    encodeURIComponent(a) +
                    "&code_challenge=" +
                    encodeURIComponent(e.codeChallenge) +
                    "&code_challenge_method=S256";
                location.href = r;
              } else O.disabled = !1;
            })
            .catch(function () {
              O.disabled = !1;
            });
      }
    }
    if (
      (u.addEventListener("keydown", function (e) {
        "Enter" === e.key && q();
      }),
      l.addEventListener("keydown", function (e) {
        "Enter" === e.key && (e.preventDefault(), u.focus());
      }),
      window.MPNav && MPNav.refreshTitle)
    )
      try {
        MPNav.refreshTitle();
      } catch (e) {}
    if (window.__mpOpenSignup) {
      window.__mpOpenSignup = !1;
      var su = c.querySelector('[data-tab="register"]');
      su && su.click();
    }
  }
  (Y(),
    document._chatBellDelegated ||
      ((document._chatBellDelegated = !0),
      document.addEventListener("click", function (e) {
        e.target &&
          e.target.closest &&
          e.target.closest("#chat-bell") &&
          (e.stopPropagation(),
          (function () {
            if (window.MPForum && MPForum.showNotifications)
              return void MPForum.showNotifications();
            if (!document.querySelector('script[src*="forum3.js"]')) {
              var e = document.createElement("script");
              ((e.src = "js/forum3.js"), (e.async = !1), document.head.appendChild(e));
            }
            var t = 0,
              n = setInterval(function () {
                (t++,
                  window.MPForum && MPForum.showNotifications
                    ? (clearInterval(n), MPForum.showNotifications())
                    : t > 50 && clearInterval(n));
              }, 200);
          })());
      })));
  var re = ["♥️", "👍🏼", "👎🏼"],
    oe = { "♥️": "Love", "👍🏼": "Like", "👎🏼": "Dislike" };
  function ie(e, t) {
    return "♥️" === e
      ? t
        ? "/img/react-heart-navy.svg?v=1"
        : "/img/react-heart.svg?v=1"
      : "👍🏼" === e
        ? t
          ? "/img/react-thumbsup-navy.png?v=1"
          : "/img/react-thumbsup-white.png?v=1"
        : "👎🏼" === e
          ? t
            ? "/img/react-thumbsdown-navy.png?v=1"
            : "/img/react-thumbsdown-white.png?v=1"
          : "";
  }
  function ce() {
    try {
      return "light" === document.documentElement.getAttribute("data-theme");
    } catch (e) {
      return !1;
    }
  }
  function se(e, t) {
    var n = ie(e, ce());
    return n
      ? '<img class="chat-react-ico" data-react="' +
          ("♥️" === e ? "heart" : "👍🏼" === e ? "up" : "down") +
          '" src="' +
          n +
          '" width="' +
          t +
          '" height="' +
          t +
          '" alt="" draggable="false">'
      : "";
  }
  (!(function () {
    try {
      var e = { heart: "♥️", up: "👍🏼", down: "👎🏼" };
      new MutationObserver(function () {
        var t = ce();
        document.querySelectorAll("img.chat-react-ico[data-react]").forEach(function (n) {
          var a = ie(e[n.getAttribute("data-react")] || "", t);
          a && n.getAttribute("src") !== a && n.setAttribute("src", a);
        });
      }).observe(document.documentElement, { attributes: !0, attributeFilter: ["data-theme"] });
    } catch (e) {}
  })(),
    [
      "react-heart.svg?v=1",
      "react-heart-navy.svg?v=1",
      "react-thumbsup-white.png?v=1",
      "react-thumbsup-navy.png?v=1",
      "react-thumbsdown-white.png?v=1",
      "react-thumbsdown-navy.png?v=1",
    ].forEach(function (e) {
      try {
        new Image().src = "/img/" + e;
      } catch (e) {}
    }));
  var le = null,
    pe = null,
    he = null,
    ve = 0,
    fe = 0,
    ge = !1;
  function be(e) {
    if (!e) return "";
    e = window.mpHide ? mpHide.filt(e) : e;
    var t = {};
    Object.keys(e).forEach(function (n) {
      var a = e[n];
      t[a] = (t[a] || 0) + 1;
    });
    var n = [];
    return (
      re.forEach(function (e) {
        t[e] &&
          n.push(
            '<span class="chat-react-group">' +
              se(e, 14) +
              (t[e] > 1 ? '<span class="chat-react-count">' + t[e] + "</span>" : "") +
              "</span>",
          );
      }),
      n.join("")
    );
  }
  function ye(e, t) {
    if (!be(t)) return null;
    var n = document.createElement("button");
    return (
      (n.type = "button"),
      (n.className = "chat-react-badge"),
      n.setAttribute("aria-label", "Reactions"),
      (n.innerHTML = be(t)),
      n.addEventListener("click", function (t) {
        (t.stopPropagation(),
          (function (e) {
            Ce();
            var t = De[e],
              n = window.mpHide ? mpHide.filt((t && t.reactions) || {}) : (t && t.reactions) || {},
              a = Object.keys(n);
            if (!a.length) return;
            var r = document.createElement("div");
            ((r.className = "msg-popup"), (r.id = "react-sheet"));
            var o = document.createElement("div");
            o.className = "msg-popup-inner";
            var i = document.createElement("div");
            ((i.style.cssText = "font-size:15px;font-weight:700;margin-bottom:10px;"),
              (i.textContent = "Reactions"),
              o.appendChild(i),
              a.forEach(function (e) {
                var t = document.createElement("div");
                t.style.cssText =
                  "display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-top:var(--glass-hairline);";
                var a = document.createElement("span");
                ((a.style.cssText = "font-size:14px;font-weight:600;"), (a.textContent = e));
                var r = document.createElement("span");
                ((r.style.cssText = "display:inline-flex;"),
                  (r.innerHTML = se(n[e], 22)),
                  t.appendChild(a),
                  t.appendChild(r),
                  o.appendChild(t));
              }));
            var c = document.createElement("button");
            ((c.className = "msg-popup-close"),
              (c.textContent = "Close"),
              (c.onclick = function (e) {
                (e.stopPropagation(), Ce());
              }),
              o.appendChild(c),
              r.appendChild(o),
              (r.onclick = function (e) {
                e.target === r && Ce();
              }),
              document.body.appendChild(r));
          })(e));
      }),
      n.addEventListener("pointerdown", function (e) {
        e.stopPropagation();
      }),
      n.addEventListener(
        "touchstart",
        function (e) {
          e.stopPropagation();
        },
        { passive: !0 },
      ),
      n
    );
  }
  function we(e, t) {
    var n = c.querySelector('.chat-msg[data-id="' + CSS.escape(e) + '"]');
    if (n) {
      var a = n.querySelector(".chat-bubble");
      if (a) {
        /* the badge pops in, bumps when it changes and shrinks away when the last reaction goes (dc, Dec 7) */
        var r = a.querySelector(".chat-react-badge:not(.out)"),
          o = ye(e, t);
        if (r && o) {
          if (r.innerHTML === o.innerHTML) return;
          r.innerHTML = o.innerHTML;
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
            r._reactBump?.cancel();
            r._reactBump = r.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: .35 }, { transform: "scale(1)" }], {duration:190, easing:"ease-out"});
          }
        } else if (r) {
          r.classList.add("out"); setTimeout(function () { r.remove(); }, 210);
        } else if (o) a.appendChild(o);
      }
    }
  }
  function Ce() {
    var e = document.getElementById("react-sheet");
    e && e.remove();
  }
  /* One portal and one spotlight. Leave every message in its original layer. */
  var mpReactPortal = null, mpRSlide = false, mpRHov = null, mpRBusy = new Set();
  function xe(restore) {
    if (!mpReactPortal) return;
    var current = mpReactPortal;
    mpReactPortal = null; le = null; mpRSlide = false; mpRHov = null;
    var restoreFocus = restore && current.portal.contains(document.activeElement);
    current.observer?.disconnect();
    current.portal.remove();
    if (restoreFocus && current.row.isConnected) current.row.focus({ preventScroll: true });
  }
  function mpReactViewport(bubble, row, width) {
    var vv = window.visualViewport;
    var usable = vv && vv.scale === 1;
    var left = usable ? Math.max(0, vv.offsetLeft || 0) : 0;
    var top = usable ? Math.max(0, Math.min(vv.offsetTop || 0, Math.max(0, innerHeight - vv.height))) : 0;
    var right = left + (usable ? vv.width : innerWidth), bottom = top + (usable ? vv.height : innerHeight);
    var status = window.MPDock?.topInset?.() || 0;
    var minY = top + Math.max(12, status + 6), maxY = bottom - 12;
    var composer = c.querySelector(".chat-inputrow");
    var composerTop = composer && composer.getBoundingClientRect().top;
    if (composerTop > minY && composerTop < maxY) maxY = composerTop - 6;
    var b = bubble.getBoundingClientRect(), h = 42, gap = 7;
    if (!b.width || !b.height || b.bottom < minY || b.top > maxY || maxY - minY < h) return null;
    var above = b.top - h - gap, below = b.bottom + gap;
    var useBelow = above < minY && (below + h <= maxY || maxY - b.bottom > b.top - minY);
    return {
      left: Math.round(Math.max(left + 8, Math.min(right - width - 8, row.classList.contains("mine") ? b.right - width : b.left))),
      top: Math.round(Math.max(minY, Math.min(maxY - h, useBelow ? below : above))),
      below: useBelow, rect: b
    };
  }
  function mpReactCutout(bubble, box) {
    var pad = 3, x = box.left - pad, y = box.top - pad, right = box.right + pad, bottom = box.bottom + pad;
    var style = getComputedStyle(bubble);
    function radius(value) { return Math.min((parseFloat(value) || 0) + pad, box.width / 2 + pad, box.height / 2 + pad); }
    var tl = radius(style.borderTopLeftRadius), tr = radius(style.borderTopRightRadius);
    var br = radius(style.borderBottomRightRadius), bl = radius(style.borderBottomLeftRadius);
    return ["M",x+tl,y,"H",right-tr,"Q",right,y,right,y+tr,"V",bottom-br,"Q",right,bottom,right-br,bottom,"H",x+bl,"Q",x,bottom,x,bottom-bl,"V",y+tl,"Q",x,y,x+tl,y,"Z"].join(" ");
  }
  function mpReactChoose(id, emoji) {
    var n = De[id], user = pwKey(s?.username);
    if (!n || !user || mpRBusy.has(id)) return;
    var old = n.reactions?.[user], value = old === emoji ? undefined : emoji;
    function put(next) {
      var reactions = Object.assign({}, n.reactions);
      if (next) reactions[user] = next; else delete reactions[user];
      n.reactions = reactions; we(id, reactions);
    }
    mpRBusy.add(id); xe(true); put(value);
    E("/api/react", { method: "POST", body: { id: id, emoji: emoji } }).then(function (result) {
      if (!result?.ok) throw Error(result?.error || "Couldn’t react");
    }).catch(function (error) {
      if (De[id] === n && pwKey(s?.username) === user && n.reactions?.[user] === value) put(old);
      if (pwKey(s?.username) === user) mpToast(error.message);
    }).finally(function () { mpRBusy.delete(id); });
  }
  function Ee(bubble, keyboard) {
    xe();
    var row = bubble.closest(".chat-msg"), id = row?.dataset.id;
    if (!id || !De[id] || !s || /^opt-/.test(id)) return false;
    var message = De[id], threadId = message.threadId || row.dataset.dm;
    function mayDelete() {
      if (!s) return false;
      if (pwKey(message.user || row.dataset.user) === pwKey(s.username)) return true;
      return !!s.owner && !threadId && !message.private && !message.to && !row.classList.contains("chat-private");
    }
    var canReply = mpChatReplyEnabled && !message.private && !message.to && !row.classList.contains("chat-private"),
      canDelete = mayDelete(), width = (canDelete ? 166 : 122) + (canReply ? 40 : 0);
    var layout = mpReactViewport(bubble, row, width);
    if (!layout) return false;
    var old = De[id].reactions?.[pwKey(s.username)];
    var portal = document.createElement("div");
    portal.className = "chat-react-layer";
    portal.innerHTML = '<svg class="chat-react-shade" aria-hidden="true"><path fill-rule="evenodd"/></svg><div class="chat-react-picker" role="toolbar" aria-label="Message actions"></div>';
    var picker = portal.lastElementChild, shade = portal.firstElementChild.firstElementChild;
    // Keep the original bubble and its glass edge clear of the shade.
    var box = layout.rect, cutout = mpReactCutout(bubble, box);
    shade.setAttribute("d","M0 0H" + Math.max(innerWidth, box.right + width) + "V" + Math.max(innerHeight, box.bottom + 80) + "H0Z " + cutout);
    picker.style.cssText = "width:" + width + "px;left:" + layout.left + "px;top:" + layout.top + "px";
    picker.dataset.below = String(layout.below);
    re.forEach(function (emoji) {
      var button = document.createElement("button");
      button.type = "button"; button.className = "chat-react-opt" + (old === emoji ? " on" : "");
      button.setAttribute("aria-label", "React " + (oe[emoji] || ""));
      button.setAttribute("aria-pressed", String(old === emoji)); button.innerHTML = se(emoji, 19);
      button.disabled = mpRBusy.has(id);
      button.addEventListener("click", function () { mpReactChoose(id, emoji); });
      picker.appendChild(button);
    });
    if (canReply) {
      var reply = document.createElement("button");
      reply.type = "button"; reply.className = "chat-react-reply";
      reply.setAttribute("aria-label", "Reply"); reply.innerHTML = mpReplyIcon;
      reply.addEventListener("click",function () {
        xe();
        document.dispatchEvent(new CustomEvent("mp-chat-compose-reply",{detail:id}));
      });
      picker.appendChild(reply);
    }
    if (canDelete) {
      var divider = document.createElement("span");
      divider.className = "chat-react-divider"; divider.setAttribute("aria-hidden", "true"); picker.appendChild(divider);
      var del = document.createElement("button");
      del.type = "button"; del.className = "chat-react-delete"; del.setAttribute("aria-label", "Delete message");
      del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5M6.5 6.5l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12M10 10.5v6M14 10.5v6"/></svg>';
      del.addEventListener("click",function () {
        if (del.disabled || !mayDelete()) return;
        del.disabled = true;
        E("/api/delete", { method: "POST", body: { id: id, threadId: threadId } }).then(function (result) {
          if (!result?.ok) throw Error(result?.error || "Couldn’t delete message");
          if (mpReactPortal?.portal === portal) xe(true);
          Ze(id); Ue = Ue.filter(function (message) { return message.id !== id; });
        }).catch(function (error) { del.disabled = false; mpToast(error.message); });
      });
      picker.appendChild(del);
    }
    portal.addEventListener("click", function (event) {
      event.stopPropagation();
      if (!picker.contains(event.target)) xe();
    });
    picker.addEventListener("keydown", function (event) {
      if (!["ArrowRight", "ArrowLeft", "Home", "End", "Tab"].includes(event.key)) return;
      var controls = Array.from(picker.querySelectorAll("button:not(:disabled)")), n = controls.length;
      if (!n) return;
      var at = controls.indexOf(document.activeElement);
      if (event.key === "Tab") {
        if ((event.shiftKey && at === 0) || (!event.shiftKey && at === n - 1)) {
          event.preventDefault(); xe(true);
        }
        return;
      }
      event.preventDefault(); event.stopPropagation();
      controls[event.key === "Home" ? 0 : event.key === "End" ? n - 1 : (at + (event.key === "ArrowRight" ? 1 : n - 1)) % n].focus({preventScroll:true});
    });
    var observer = new MutationObserver(function (records) {
      if (!row.isConnected || (records.some(function (rec) { return rec.type === "attributes"; }) && !row.getClientRects().length)) xe();
    });
    if (row.parentNode) observer.observe(row.parentNode, {childList:true});
    var panel = row.closest("#journal");
    if (panel) observer.observe(panel, {attributes:true, attributeFilter:["class"]});
    observer.observe(c, {attributes:true, attributeFilter:["class"], childList:true});
    mpReactPortal = { portal: portal, row: row, observer: observer }; le = picker;
    document.body.appendChild(portal);
    if (keyboard) picker.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
    return true;
  }
  if (!document._chatReactDelegated) {
    var lastReactTouch = -Infinity, mpReactTouchHold = false;
    function Tt(e, t) {
      if (!e.target.closest("a, button, .chat-embed, .chat-react-badge")) {
        (Ce(), (he = t), (ge = !1));
        mpReactTouchHold = !!e.touches;
        var n = (e.touches && e.touches[0]) || e;
        ((ve = n.clientX),
          (fe = n.clientY),
          pe && clearTimeout(pe),
          (pe = setTimeout(function () {
            ((pe = null), !ge && he && Ee(he) && ((mpRSlide = !!e.touches), window.haptic && window.haptic(12)));
          }, 450)));
      }
    }
    function At(e) {
      if (pe) {
        var t = (e.touches && e.touches[0]) || e;
        (Math.abs(t.clientX - ve) > 10 || Math.abs(t.clientY - fe) > 10) &&
          ((ge = !0), clearTimeout(pe), (pe = null));
      }
    }
    function Nt() {
      mpReactTouchHold = false;
      (pe && (clearTimeout(pe), (pe = null)), (he = null));
    }
    function Pt(e) {
      if (!e.target || !e.target.closest) return null;
      var t = e.target.closest("#chat .chat-bubble");
      if (!t) return null;
      var n = t.closest(".chat-msg");
      return n && n.getAttribute("data-id") ? t : null;
    }
    ((document._chatReactDelegated = !0),
      document.addEventListener(
        "touchstart",
        function (e) {
          lastReactTouch = performance.now();
          var t = Pt(e);
          if (t && e.touches.length === 1 && !e.target.closest(".chat-reply-quote")) Tt(e, t); else Nt();
        },
        { passive: !0 },
      ),
      document.addEventListener("selectstart", function (e) {
        // Keep the native iOS selection gesture from racing a reaction hold.
        // Never cancel selection in the composer or other pages.
        if ((he && mpReactTouchHold) || mpRSlide) {
          var target = e.target.nodeType === 1 ? e.target : e.target.parentElement;
          if (target?.closest("#chat .chat-msgs")) e.preventDefault();
        }
      }, true),
      document.addEventListener("touchmove", At, { passive: !0 }),
      /* hold and slide (per dc, Dec 6f): after the long press, slide onto a reaction and let go to pick it */
      document.addEventListener("touchmove", function (e) {
        if (!mpRSlide || !le || e.touches.length !== 1) return;
        e.cancelable && e.preventDefault();
        var tt = e.touches[0], hit = document.elementFromPoint(tt.clientX, tt.clientY);
        hit = hit && hit.closest && hit.closest(".chat-react-opt,.chat-react-reply,.chat-react-delete");
        hit = hit && le.contains(hit) ? hit : null;
        if (hit === mpRHov) return;
        mpRHov && mpRHov.classList.remove("is-hover");
        mpRHov = hit;
        hit && (hit.classList.add("is-hover"), window.haptic && window.haptic(8));
      }, { passive: !1 }),
      document.addEventListener("touchend", function (e) {
        if (!mpRSlide) return;
        mpRSlide = !1;
        var h = mpRHov; mpRHov = null;
        e.cancelable && e.preventDefault();
        if (!h) return; // let go on nothing: the picker stays open for a tap
        h.classList.remove("is-hover");
        h.classList.contains("chat-react-delete") ? h.focus() : h.click(); // delete still wants its own tap
      }, { passive: !1 }),
      document.addEventListener("touchend", Nt, { passive: !0 }),
      document.addEventListener("touchcancel", function () { Nt(); mpRSlide = false; mpRHov?.classList.remove("is-hover"); mpRHov = null; }, { passive: true }),
      document.addEventListener("mousedown", function (e) {
        if (0 === e.button && performance.now() - lastReactTouch > 800) {
          var t = Pt(e);
          t && !e.target.closest(".chat-reply-quote") && Tt(e, t);
        }
      }),
      document.addEventListener("mousemove", At),
      document.addEventListener("mouseup", Nt),
      document.addEventListener("contextmenu", function (e) {
        var bubble = Pt(e);
        if (!bubble || e.target.closest("a, button, .chat-embed, .chat-react-badge")) return;
        e.preventDefault();
        if (matchMedia("(pointer:fine)").matches) { Nt(); Ee(bubble, true); }
      }),
      window.addEventListener("scroll", function () { if (le) xe(); }, { passive: true, capture: true }),
      window.addEventListener("resize", function () { if (le) xe(); }),
      window.visualViewport?.addEventListener("resize", function () { if (le) xe(); }),
      document.addEventListener("mp-auth", function () { xe(); }),
      document.addEventListener("mp-chat-close-room", function () { xe(); }),
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          if (le) { e.preventDefault(); e.stopPropagation(); xe(true); }
          Ce(); return;
        }
        if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
        var row = e.target.closest?.("#chat .chat-msg[data-id]");
        var bubble = row?.querySelector(".chat-bubble");
        if (bubble && Ee(bubble, true)) e.preventDefault();
      }, true));
  }
  function ke() {
    mpInitialHistoryReady = false;
    var historyToken = d;
    mpAuthEmit();
    if (
      (mt(),
      (Object.values(We).forEach(function(rec){rec.settle();})),
      (We = Object.create(null)),
      Y(),
      (u = Object.create(null)),
      (De = Object.create(null)),
      (Ue = []),
      (mpDMOlderHistory.clear()),
      (mpDeletedChatIds.clear()),
      (window.__chatMsgsLoaded = false),
      (window.__chatFromCache = false),
      (m = 0),
      (c.innerHTML =
        '<div class="chat-head glassbar"><div class="chat-title" style="display:flex;align-items:center;gap:6px;">Chat <span class="online-pill-wrap" style="position:relative;display:inline-flex;align-items:center;"><button type="button" class="easyui-live-badge chat-online" hidden style="cursor:pointer;font:inherit;color:inherit;display:inline-flex;align-items:center;gap:4px;animation:onlinePulse 2s ease-in-out infinite;box-shadow:0 0 4px 1px rgba(74,222,128,0.5);"><span class="live-dot"></span><span class="live-num chat-online-num"></span></button></span></div><div class="chat-head-right"><span class="chat-points" title="Your points"><span class="chat-star" aria-hidden="true">' + mpStar() + '</span> <span class="chat-points-num">0</span></span><button type="button" class="forum-bell" id="chat-bell" aria-label="Notifications" data-ph-bell="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" data-hi="wiggle"><path d="M15.5 18C15.5 19.933 13.933 21.5 12 21.5C10.067 21.5 8.5 19.933 8.5 18"/><path d="M19.2311 18H4.76887C3.79195 18 3 17.208 3 16.2311C3 15.762 3.18636 15.3121 3.51809 14.9803L4.12132 14.3771C4.68393 13.8145 5 13.0514 5 12.2558V9.5C5 5.63401 8.13401 2.5 12 2.5C15.866 2.5 19 5.634 19 9.5V12.2558C19 13.0514 19.3161 13.8145 19.8787 14.3771L20.4819 14.9803C20.8136 15.3121 21 15.762 21 16.2311C21 17.208 20.208 18 19.2311 18Z"/></svg><span id="chat-bell-badge" class="forum-bell-badge hidden"></span></button><button type="button" class="chat-me" aria-label="Profile"></button></div></div><div class="chat-msgs" aria-live="polite"></div><div class="chat-attach" hidden></div><div class="chat-typing" hidden></div><div class="chat-inputrow"><button type="button" class="chat-plus" aria-label="Add to chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="rotate"><path d="M12.001 4.00101V20.001"/><path d="M20.001 12.001L4.00098 12.001"/></svg></button><form class="chat-inputbar"><textarea rows="1" maxlength="500" placeholder="Message" autocomplete="off" aria-label="Message"></textarea><button type="submit" class="chat-send" aria-label="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="float"><path d="M12 5.5V19"/><path d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11"/></svg></button></form></div><input type="file" class="chat-file" accept="image/*,video/*" hidden>'),
      window.MPForum && MPForum.updateBellBadge)
    )
      try {
        MPForum.updateBellBadge(!0);
      } catch (e) {}
    var t = c.querySelector(".chat-me");
    if (
      (t.appendChild(J(s.username, s.avatar, "sm", X())),
      ne(t),
      te(s.points || 0),
      window.MPNav && MPNav.refreshTitle)
    )
      try {
        MPNav.refreshTitle();
      } catch (e) {}
    t.addEventListener("click", function (e) {
      (e.stopPropagation(), vt());
    });
    var n = c.querySelector(".chat-inputbar"),
      a = n.querySelector("textarea");
    function grow(){
      const before=a.getBoundingClientRect().height;
      a.getAnimations().forEach(x=>x.cancel());
      a.style.height="36px";
      const target=a.value?Math.max(36,Math.min(136,a.scrollHeight)):36;
      a.classList.toggle("is-multiline",target>36);
      c.style.setProperty("--draft-extra",(target-36)+"px");
      a.style.height=target+"px";
      if(before!==target)window.MPDock?.kb?.();
      if(before!==target&&a.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
        a.getAnimations().forEach(x=>x.cancel());
        a.animate([{height:before+"px"},{height:target+"px"}],{duration:220,easing:"cubic-bezier(.32,.72,0,1)"});
      }
    }
    a.addEventListener("input",grow);
    a.addEventListener("keydown",ev=>{if(ev.key==="Enter"&&!ev.isComposing&&!ev.shiftKey&&!ev.defaultPrevented&&!matchMedia("(pointer:coarse)").matches){ev.preventDefault();n.requestSubmit();}});
    a.addEventListener("input", rt);
    mpMention(a);
    /* Keyboard in chat (per dc, Dec 6d, from the screen recording). On the iPhone the page slides up by itself when
       the keyboard opens (iOS pans the screen to the field) and that slide can't be switched off. Lifting the box
       ourselves on top of that slide threw it to the top of the screen and then back down, and the old offset put
       it behind the bar above the keyboard. Now iOS's own slide does the work: the box follows the real keyboard
       edge (what the visual viewport reports, pan included), only once that edge has settled (no chasing the
       in-between values), and the messages keep their bottom room by the same amount. */
    /* The visible area's offset from the top of the window. iOS 26 (home-screen app) shrinks the window itself to the
       part above the keyboard and its ⌃ ⌄ ✓ bar, yet reports an offset as if it hadn't (measured on dc's phone,
       Dec 6k: window 407, visible area 407, offset 355). The offset can never be more than the window minus the
       visible area, so it is held to that. */
    function vvTop(v) { return Math.max(0, Math.min(v.offsetTop || 0, window.innerHeight - v.height)); }
    var r = 0,
      /* gap: the box sits 12px above the keyboard's top edge (the ⌃ ⌄ ✓ bar on an iPhone sits outside the visible
         area, so that edge is the bar's), the same as between the nav and the box */
      KB = { shift: 0, rest: 18, gap: 12, t: 0, last: -1 };
    function kbRow() { return c.querySelector(".chat-inputrow"); }
    kbRow() && kbRow().setAttribute("data-rest", String(KB.rest));
    /* how far the box sits above its resting spot: the part of the screen hidden under the keyboard, plus a gap */
    function kbWant() {
      var v = window.visualViewport, row = kbRow();
      if (!v || !row || document.activeElement !== a) return 0;
      /* no on-screen keyboard (hardware keyboard, desktop) */
      var full = Math.max(window.innerHeight, (window.screen && screen.height) || 0);
      if (v.height > full - 150) return 0;
      /* Measured on screen, not worked out from window sizes (per dc, Dec 6i: the box never moved on the iPhone, the
         window numbers there don't add up the way they do elsewhere). The bottom edge of the area the box is pinned
         to = the box's bottom on screen + its current CSS bottom (true mid-slide too); the keyboard's top edge (the
         iOS bar over it included) = the visible area's bottom. The box sits KB.gap above that edge, the same gap as
         between the nav and the box. */
      var r = row.getBoundingClientRect(), cb = parseFloat(getComputedStyle(row).bottom) || 0;
      var edge = r.bottom + cb, kbTop = vvTop(v) + v.height;
      /* the window already ends at the keyboard (iOS 26 shrinks it): the box's resting spot is above it, so it stays */
      if (kbTop >= window.innerHeight - 1) return 0;
      var w = Math.round(edge - kbTop + KB.gap - KB.rest);
      w = Math.max(-KB.rest - 40, Math.min(w, full));
      return Math.abs(w) <= 2 ? 0 : w;
    }
    function kbApply(shift, anim) {
      var row = kbRow(), list = Le();
      if (!row || !list || shift === KB.shift) return;
      var pinned = Se();
      KB.shift = shift;
      var rm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
      row.style.transform = "";
      row.style.transition = anim && !rm ? "bottom 250ms cubic-bezier(.32,.72,0,1)" : "none";
      row.style.bottom = shift ? Math.max(KB.rest + shift, -40) + "px" : "";
      list.style.transition = "none";
      list.style.transform = "";
      list.style.setProperty("--kb-shift", shift + "px");
      // During iOS dismissal, scrolling the root while WebKit is still panning
      // can pin the app at the keyboard's old position. Settle the scroll first.
      if (pinned && !shift && iosAccessory && dockHold) dockPin = true;
      else if (pinned) window.scrollTo(0, document.documentElement.scrollHeight);
      window.MPDock && MPDock.kb && MPDock.kb();
    }
    /* wait until the keyboard edge reads the same twice in a row (about 120 ms) before moving anything */
    function i() {
      r ||
        (r = requestAnimationFrame(function () {
          r = 0;
          var w = kbWant();
          clearTimeout(KB.t);
          if (w === KB.shift) { KB.last = w; return; }
          KB.last = w;
          KB.t = setTimeout(function () { if (kbWant() === w) kbApply(w, !0); else i(); }, 120);
        }));
    }
    function l() {
      switchComposerLane();
      var e = a.value.trim(), dmT = composerLane.startsWith("dm:") ? composerLane.slice(3) : null,
        to = composerLane.startsWith("whisper:") ? composerLane.slice(8) : null;
      if(!s?.username||!d||composerLane==="inbox"||(dmT&&!/^[a-z0-9-]{6,40}$/.test(dmT)))return;
      if (H.some(function (e) { return e.uploading; })) return;
      if (e || h) {
        var replyTo = !to && mpChatReplyEnabled && mpReplyDraft;
        setComposerReply(null);
        a.value = "";grow();
        var tL = h ? h.map(function (e) { return { id: e.id, kind: e.kind }; }) : [null];
        H.forEach(releasePreview);
        ((H = []), b());
        var r = n.querySelector(".chat-send");
        r && (r.classList.remove("holo"), r.offsetWidth, r.classList.add("holo"));
        for (var tI = 0; tI < tL.length; tI++) {
          var t = tL[tI];
          /* one message per photo (the Worker takes one media each); the text rides on the last */
          (function (e, t, quoted) {
            if (!dmT && !to && !t && mpBangMute(String(e || "").trim())) return;
            window.haptic && window.haptic(15);
            var n = "c-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
              packet = { t: "send", text: e, cid: n },
              owner = s && s.username, ownerToken=d, attempt=0, busy=false, timeout;
            dmT ? (packet.dm = dmT) : to && (packet.to = to);
            t && (packet.media = t);
            if (quoted) packet.replyTo = quoted;
            !dmT && !to && !t && mpListenFromText(String(e).trim());
            if(!owner)return;
            var tempId="opt-"+n, pending={id:tempId,user:owner,avatar:s.avatar,text:e,ts:Date.now()+tI};
            if(dmT)pending.threadId=dmT;
            else if(to){pending.to=to;pending.private=true;}
            if(t)pending.media=t;
            if(quoted)pending.replyTo=quoted;
            We[n]={tempId:tempId,ts:pending.ts,lane:dmT||null,to:to||null,token:ownerToken,fail:failed,settle:function(){clearTimeout(timeout);busy=false;}};
            Fe(pending);Ne(!0);
            function sameAccount(){return s&&s.username===owner&&d===ownerToken;}
            function failed(label){
              clearTimeout(timeout);busy=false;
              if(!We[n]||!sameAccount())return;
              var el=c.querySelector('.chat-msg[data-id="'+CSS.escape(tempId)+'"]');
              if(!el){delete We[n];delete De[tempId];delete u[tempId];return;}
              el.classList.add("is-failed");
              var main=el.querySelector(".chat-msg-main")||el,note=el.querySelector(".chat-failed");
              if(!note){note=document.createElement("button");note.type="button";note.className="chat-failed";main.appendChild(note);}
              note.textContent=label||"Not sent · Tap to retry";
              note.onclick=function(){if(busy||!sameAccount())return;note.remove();el.classList.remove("is-failed");transmit();};
            }
            function transmit(){
              if(!We[n]||busy||!sameAccount())return;
              busy=true;
              var generation=++attempt;
              if(p&&p.readyState===1){
                try{p.send(JSON.stringify(packet));timeout=setTimeout(function(){if(attempt===generation&&We[n])failed("Delivery unconfirmed · Tap to retry");},10000);return;}
                catch(_){}
              }
              // A DM never falls back to the public send route, including during a socket reconnect.
              var endpoint=dmT?"/api/dms/"+encodeURIComponent(dmT)+"/messages":"/api/send";
              E(endpoint,{method:"POST",token:ownerToken,body:{text:e,media:t||null,cid:n,to:dmT?void 0:to||void 0,replyTo:quoted||void 0}}).then(function(j){
                if(!sameAccount()||attempt!==generation||(dmT&&window.MPDM?.isRevoked?.(dmT)))return;
                if(!j||!j.ok||!j.message){failed(j?.error ? j.error+" · Tap to retry" : undefined);return;}
                busy=false;
                var msg=Object.assign({},j.message,{cid:j.message.cid||n});
                if(dmT){
                  msg.threadId=dmT;
                  if(!msg.deleted)document.dispatchEvent(new CustomEvent("mp-dm",{detail:{t:"dm_msg",threadId:dmT,m:msg}}));
                }
                mpAcceptChatSend(msg)||Fe(msg);
                if(typeof j.points==="number")te(j.points);
              }).catch(function(){if(attempt===generation)failed("Delivery unconfirmed · Tap to retry");});
            }
            transmit();
          })(tI === tL.length - 1 ? e : "", t, tI === tL.length - 1 ? replyTo : null);
        }
      }
    }
    /* iOS owns the form-assistant toolbar. If the keyboard retracts but the field keeps
       focus, iOS can leave that toolbar floating over the Send button. Detect the open
       phase on viewport events (not after a debounce that can miss a quick open/close).
       Release stale focus only after the viewport is full again, never while typing. */
    var keyboardCloseTimer=0, keepKeyboardUntil=0, lastSendPointer=-Infinity;
    var vv = window.visualViewport, dockSettleTimer = 0, dockHold = false, dockPin = false, dockClosingAt = 0, dockRestSamples = 0, chatPanel = a.closest("#journal");
    var iosAccessory = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var html = document.documentElement;
    function composerVisible() {
      return a.isConnected && (!chatPanel || chatPanel.classList.contains("on")) &&
        !(c.classList.contains("dmx-on") && !c.classList.contains("dmx-thread"));
    }
    function holdChatDock() {
      if (dockHold) return;
      dockHold = true;
      html.classList.add("mp-chat-keyboard-transit");
    }
    function settleChatDock() {
      if (!dockHold || dockSettleTimer) return;
      if (!dockClosingAt) dockClosingAt = performance.now();
      dockSettleTimer = setTimeout(function () {
        dockSettleTimer = 0;
        if (document.activeElement === a && composerVisible()) return;
        // height can recover before offsetTop (or with only the accessory
        // strip left). Both the document and the visual viewport must settle
        // before the dock reappears. Don't block navigation on a stale offset
        // forever if both height readings already show the restored window.
        var age = performance.now() - dockClosingAt;
        var offset = vv && vv.scale === 1 ? Math.abs(vv.offsetTop || 0) : 0;
        var gap = vv ? (KB.max || vv.height) - Math.min(vv.height, window.innerHeight) : 0;
        if (gap > 16 || offset > 2) {
          dockRestSamples = 0;
          if (age < 1350 || (gap > 95 && age < 2100)) { settleChatDock(); return; }
        } else if (++dockRestSamples < 2) {
          settleChatDock();
          return;
        }
        if (dockPin && composerVisible()) {
          var root = document.scrollingElement || html;
          window.scrollTo({top:Math.max(0, root.scrollHeight - root.clientHeight),behavior:"instant"});
        }
        dockPin = dockHold = false;
        dockClosingAt = dockRestSamples = 0;
        window.MPDock?.kb?.();
        html.classList.remove("mp-chat-keyboard-transit");
      }, dockClosingAt && performance.now() - dockClosingAt > 100 ? 90 : 180);
    }
    function releaseHiddenComposer() {
      if (!composerVisible() && document.activeElement === a) {
        keepKeyboardUntil = 0;
        lastSendPointer = -Infinity;
        a.blur();
      }
    }
    function rememberKeyboardFrame() {
      if (!vv) return false;
      if (!KB.w || Math.abs(vv.width - KB.w) > 4) {
        KB.w = vv.width; KB.max = 0; KB.seen = 0;
      }
      KB.max = Math.max(KB.max || 0, vv.height, window.innerHeight);
      return KB.max - vv.height > 110;
    }
    function cancelKeyboardClose() {
      clearTimeout(keyboardCloseTimer);
      keyboardCloseTimer = 0;
    }
    function settleKeyboardClose() {
      keyboardCloseTimer = 0;
      if (!a.isConnected || document.activeElement !== a || !KB.seen || !vv) return;
      if (rememberKeyboardFrame() || !KB.seen || KB.max - vv.height > 95) return;
      var grace = keepKeyboardUntil - performance.now();
      if (grace > 0) { keyboardCloseTimer = setTimeout(settleKeyboardClose, grace + 30); return; }
      KB.seen = 0;
      // Only change focus after a real close. WebKit can keep the field and
      // the accessory controls active for the last 40–90px of retraction.
      if (iosAccessory) holdChatDock();
      a.blur();
    }
    function keyboardFrame() {
      var open = rememberKeyboardFrame();
      releaseHiddenComposer();
      if (!a.isConnected || document.activeElement !== a) { cancelKeyboardClose(); settleChatDock(); return; }
      clearTimeout(dockSettleTimer);
      dockSettleTimer = 0;
      dockClosingAt = dockRestSamples = 0;
      if (iosAccessory && open) {
        if (composerVisible()) holdChatDock();
        KB.seen = 1;
        cancelKeyboardClose();
      } else if (KB.seen && KB.max - vv.height <= 95 && !keyboardCloseTimer) {
        keyboardCloseTimer = setTimeout(settleKeyboardClose, 135);
      }
      i();
    }
    rememberKeyboardFrame();
    a.addEventListener("focus", keyboardFrame);
    a.addEventListener("blur", function () {
      KB.seen = 0; clearTimeout(KB.t); cancelKeyboardClose(); kbApply(0, !0); settleChatDock();
    });
    if (mpComposerViewport) mpComposerViewport.abort();
    mpComposerViewport = new AbortController();
    var kbWatch = {passive:true,signal:mpComposerViewport.signal};
    var composerVisibilityObserver = new MutationObserver(releaseHiddenComposer);
    if (chatPanel) composerVisibilityObserver.observe(chatPanel, {attributes:true,attributeFilter:["class"]});
    composerVisibilityObserver.observe(c, {attributes:true,attributeFilter:["class"]});
    kbWatch.signal.addEventListener("abort", function () {
      composerVisibilityObserver.disconnect();
      clearTimeout(dockSettleTimer);
      clearTimeout(KB.t);
      cancelKeyboardClose();
      html.classList.remove("mp-chat-keyboard-transit");
    }, {once:true});
    window.addEventListener("resize", keyboardFrame, kbWatch);
    if (vv) {
      vv.addEventListener("resize", keyboardFrame, kbWatch);
      vv.addEventListener("scroll", function () {
        if (document.activeElement === a || KB.shift || html.classList.contains("mp-chat-keyboard-transit")) keyboardFrame();
      }, kbWatch);
    }
    i();
    window.addEventListener("pageshow", keyboardFrame, kbWatch);
    n.addEventListener("submit", function (e) {
        e.preventDefault();
        var focused=document.activeElement;
        var preserve=focused===a||(performance.now()-lastSendPointer<700&&(focused===sendBtn||focused===document.body));
        lastSendPointer=-Infinity;
        if(preserve){
          keepKeyboardUntil=performance.now()+620;
          if(focused!==a&&!a.disabled)a.focus({preventScroll:true});
        }
        l();
      });
    var sendBtn=n.querySelector(".chat-send");
    if(sendBtn){
      // Cancel the press's focus transfer, not the click. Only the form submits,
      // so a tap, a mouse click, or keyboard activation still sends exactly once.
      var keepFocus=function(e){
        if(document.activeElement!==a||(e.button!=null&&e.button!==0))return;
        lastSendPointer=performance.now();
        keepKeyboardUntil=lastSendPointer+620;
        if(e.cancelable)e.preventDefault();
      };
      sendBtn.addEventListener("pointerdown",keepFocus);
      sendBtn.addEventListener("mousedown",keepFocus);
    }
    Et().then(function (e) {
      if (e) E("/api/push/subscribe", { method: "POST", body: { subscription: e.toJSON() } }).catch(function () {});
    });
    /* Composer tray (per dc): thumbnails of every picked photo/video with a
       remove (x) each and an upload spinner; send works with photos only. */
    var H = [],
      h = null,
      v = c.querySelector(".chat-attach"),
      f = c.querySelector(".chat-file"),
      g = c.querySelector(".chat-plus"),
      hSeq = 0;
    // Globe, every DM, and whispers share the textarea and tray, not their drafts.
    var composerDrafts = new Map(), composerLane = getComposerLane(), composerEpoch = 0, pickerEpoch = 0;
    var mpReplyDraft = null, replyTray = document.createElement("div");
    replyTray.className = "chat-reply-tray"; replyTray.hidden = true;
    replyTray.innerHTML = '<span class="chat-reply-blurb" aria-live="polite"><strong></strong><small></small></span><button type="button" aria-label="Cancel reply"><span aria-hidden="true">×</span></button>';
    a.closest(".chat-inputrow").appendChild(replyTray);
    var replyCancel = replyTray.querySelector("button");
    replyCancel.addEventListener("pointerdown",e=>e.preventDefault());
    replyCancel.addEventListener("click",()=>setComposerReply(null));
    function setComposerReply(id) {
      const target = mpChatReplyTarget(id, composerLane.startsWith("dm:") ? composerLane.slice(3) : null);
      const parent = (composerLane==="globe" || composerLane.startsWith("dm:")) ? target : null;
      const pin = !!parent !== !!mpReplyDraft && Te() && Se();
      mpReplyDraft = parent ? id : null; replyTray.hidden = !parent;
      if(parent){
        replyTray.querySelector("strong").textContent = "Replying to " + (mpName(parent.user) || "@"+parent.user);
        replyTray.querySelector("small").textContent = mpReplyText(parent);
      } else {
        replyTray.querySelector("strong").textContent = replyTray.querySelector("small").textContent = "";
      }
      if(pin) Ae(true);
    }
    document.addEventListener("mp-chat-compose-reply",function(ev) {
      if(!a.isConnected||!mpChatReplyEnabled)return;
      switchComposerLane(); setComposerReply(ev.detail);
      if(mpReplyDraft) a.focus({preventScroll:true});
    },{signal:mpComposerViewport.signal});
    window.addEventListener("mp-hidden-change",()=>{if(mpReplyDraft)setComposerReply(mpReplyDraft);},{signal:mpComposerViewport.signal});
    a.addEventListener("keydown",function(ev){
      if(ev.key==="Escape"&&mpReplyDraft&&!ev.defaultPrevented){ev.preventDefault();setComposerReply(null);}
    });
    document.addEventListener("mp-chat-reply-removed",function(ev){
      if(mpReplyDraft===ev.detail)setComposerReply(null);
    },{signal:mpComposerViewport.signal});
    function getComposerLane() {
      var id = window.MPDM?.target();
      return id ? "dm:" + id : c.classList.contains("dmx-on") ? "inbox" :
        mpPM.to ? "whisper:" + String(mpPM.to).toLowerCase() : "globe";
    }
    function releasePreview(file) {
      if (file.preview && file.preview.startsWith("blob:")) URL.revokeObjectURL(file.preview);
    }
    function switchComposerLane() {
      if (!a.isConnected) return;
      var to = getComposerLane();
      if (to === composerLane) return;
      if(mpReplyDraft)setComposerReply(null);
      document.dispatchEvent(new Event("mp-chat-composer-leaving"));
      c.querySelector(".chat-plus-menu.is-in")?._close?.();
      if (mpGpDraft) mpGpClearPreview({instant:true});
      var row = a.closest(".chat-inputrow"), chip = row?.querySelector(".chat-pm-chip");
      if (chip) {
        var whisper = to.startsWith("whisper:");
        chip.hidden = !whisper;
        chip.style.display = whisper ? "" : "none";
        row.classList.toggle("chat-pm-mode", whisper);
        Le()?.style.setProperty("--pm-h", whisper ? "46px" : "0px");
      }
      var hadText = !!a.value, hadAttachments = H.length > 0;
      var ready = H.filter(function(file) {
        if (!file.uploading) return true;
        releasePreview(file); return false;
      });
      if (a.value || ready.length) {
        composerDrafts.delete(composerLane);
        composerDrafts.set(composerLane, {text:a.value, media:ready});
        if (composerDrafts.size > 20) {
          var first = composerDrafts.keys().next().value;
          composerDrafts.get(first).media.forEach(releasePreview);
          composerDrafts.delete(first);
        }
      }
      var next = composerDrafts.get(to);
      composerDrafts.delete(to);
      composerLane = to;
      composerEpoch++;
      a.value = next?.text || "";
      H = next?.media || [];
      // An empty-to-empty lane has no draft geometry or attachment tray to rebuild.
      if (hadText || a.value) grow();
      if (hadAttachments || H.length) b();
      a.dispatchEvent(new Event("mp-chat-draft-restored"));
    }
    document.addEventListener("mp-chat-view-change", switchComposerLane, {signal:mpComposerViewport.signal});
    document.addEventListener("mp-chat-recipient-change", switchComposerLane, {signal:mpComposerViewport.signal});
    document.addEventListener("mp-chat-dm-forgotten", function (event) {
      var lane="dm:"+event.detail, stale=composerDrafts.get(lane);
      stale?.media.forEach(releasePreview);
      composerDrafts.delete(lane);
    }, {signal:mpComposerViewport.signal});
    try {
      var sharedText = sessionStorage.getItem("mp-share-draft");
      if (sharedText) {
        sessionStorage.removeItem("mp-share-draft");
        if (composerLane === "globe") { a.value = sharedText; grow(); }
        else composerDrafts.set("globe", {text:sharedText, media:[]});
      }
    } catch (_) {}
    f && f.setAttribute("multiple", "");
    (function () {
      var e = c.querySelector(".chat-inputrow");
      e && v && e.appendChild(v); // tray floats just above the input and follows the keyboard
    })();
    /* Grow the list's bottom padding by the tray's real height so messages
       aren't hidden behind it; stay pinned to the bottom if we were there. */
    (function () {
      if (!v || !window.ResizeObserver) return;
      var e = -1;
      function t() {
        var t = v.hidden ? 0 : Math.round(v.getBoundingClientRect().height + 8);
        if (t !== e) {
          /* only follow the tray while Chat is on screen, and not on the first measure:
             on a deep-linked Globe post this pulled the page to the bottom (per dc) */
          var n = Le(),
            f0 = e === -1,
            a = !f0 && Te() && Se();
          if ((n && n.style.setProperty("--tray-h", t + "px"), (e = t), a)) {
            var r = Date.now();
            (function o() {
              (window.scrollTo(0, document.documentElement.scrollHeight), Date.now() - r < 320 && requestAnimationFrame(o));
            })();
          }
        }
      }
      (new ResizeObserver(t).observe(v), new MutationObserver(t).observe(v, { attributes: !0, attributeFilter: ["hidden"] }));
    })();
    function hSync() {
      var e = H.filter(function (e) {
        return e.id;
      });
      h = e.length ? e : null;
      var t = n.querySelector(".chat-send");
      t && t.classList.toggle("chat-send-busy", H.some(function (e) { return e.uploading; }));
    }
    function b() {
      (hSync(), (v.innerHTML = ""));
      if (!H.length) return void (v.hidden = !0);
      v.hidden = !1;
      H.forEach(function (t) {
        var a = document.createElement("span");
        a.className = "chat-tray-item" + (t.uploading ? " is-loading" : "");
        var r;
        ("video" === t.kind
          ? (((r = document.createElement("span")).className = "chat-attach-vid"),
            (r.textContent = "▶"))
          : ((r = document.createElement("img")),
            (r.alt = ""),
            t.preview
              ? (r.src = t.preview)
              : /^[A-Za-z0-9]+$/.test(t.id || "") && (r.src = e + "/api/media/" + t.id)),
          a.appendChild(r));
        if (t.uploading) {
          var o = document.createElement("span");
          ((o.className = "lg-spin"), o.setAttribute("aria-label", "Uploading"), a.appendChild(o));
        }
        var i = document.createElement("button");
        ((i.type = "button"),
          (i.className = "chat-attach-x"),
          i.setAttribute("aria-label", "Remove attachment"),
          (i.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block" width="12" height="12" data-hi="fade"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg>'),
          i.addEventListener("click", function (e) {
            (e.preventDefault(),
              (H = H.filter(function (e) {
                return e !== t;
              })),
              t.preview && 0 === t.preview.indexOf("blob:") && URL.revokeObjectURL(t.preview),
              b());
          }),
          a.appendChild(i),
          v.appendChild(a));
      });
    }
    function y(e, t) {
      (t &&
        (H = H.filter(function (e) {
          return e !== t;
        })),
        b(),
        (v.hidden = !1));
      var n = document.createElement("span");
      ((n.className = "chat-attach-err"),
        (n.textContent = e),
        v.appendChild(n),
        setTimeout(function () {
          (n.remove(), H.length || (v.hidden = !0));
        }, 2500));
    }
    function w(e, t, n, a, size) {
      var r = { key: ++hSeq, uploading: !0, kind: t, preview: a || (t === "image" ? e : "") };
      (H.push(r),
        b(),
        E("/api/media", { method: "POST", body: { dataUrl: e, kind: t, filename: n || "" } })
          .then(function (e) {
            H.indexOf(r) < 0 ||
              (e && e.ok
                ? ((r.uploading = !1), (r.id = e.id), (r.kind = e.kind), mpCachePhotoSize(r.id, mpValidPhotoSize([e.width, e.height]) ? [e.width, e.height] : size), b())
                : y((e && e.error) || "Couldn't upload.", r));
          })
          .catch(function () {
            if (H.includes(r)) y("Couldn't reach the chat server.", r);
          }));
    }
    (g &&
      f &&
      (f.addEventListener("change", function () {
        var epoch = pickerEpoch;
        if (epoch !== composerEpoch) { f.value = ""; return; }
        function upload() { if (epoch === composerEpoch && a.isConnected) w.apply(null, arguments); }
        function failed() { if (epoch === composerEpoch && a.isConnected) y.apply(null, arguments); }
        var eL = Array.prototype.slice.call(f.files || [], 0, 10);
        f.value = "";
        eL.forEach(function (e) {
        if (e) {
          var t = 0 === e.type.indexOf("video/"),
            n = "image/gif" === e.type,
            a = s && (s.member || s.owner) ? 20 : 8; // matches the Worker /api/media caps
          if (e.size > 1024 * a * 1024) failed("That file is too big (" + a + " MB max).");
          else if (t || n) {
            if (n) {
              var r = new FileReader();
              return (
                (r.onload = function () {
                  for (
                    var t = new Uint8Array(r.result || []), n = "", a = 0;
                    a < 4 && a < t.length;
                    a++
                  )
                    n += String.fromCharCode(t[a]);
                  if ("GIF8" === n) {
                    var o = new FileReader(), size = t.length >= 10 ? [t[6] + t[7] * 256, t[8] + t[9] * 256] : null;
                    ((o.onload = function () {
                      upload(o.result, "image", void 0, void 0, size);
                    }),
                      (o.onerror = function () {
                        failed("Couldn't read that file.");
                      }),
                      o.readAsDataURL(e));
                  } else failed("That file isn't a real GIF.");
                }),
                (r.onerror = function () {
                  failed("Couldn't read that file.");
                }),
                void r.readAsArrayBuffer(e.slice(0, 10))
              );
            }
            var o = new FileReader();
            ((o.onload = function () {
              upload(o.result, t ? "video" : "image");
            }),
              (o.onerror = function () {
                failed("Couldn't read that file.");
              }),
              o.readAsDataURL(e));
          } else
            0 === e.type.indexOf("image/")
              ? (function (e) {
                  var t = URL.createObjectURL(e),
                    n = new Image();
                  ((n.onload = function () {
                    var e = n.width,
                      a = n.height;
                    if (Math.max(e, a) > 1600) {
                      var r = 1600 / Math.max(e, a);
                      ((e = Math.round(e * r)), (a = Math.round(a * r)));
                    }
                    var o = document.createElement("canvas");
                    ((o.width = e),
                      (o.height = a),
                      o.getContext("2d").drawImage(n, 0, 0, e, a),
                      URL.revokeObjectURL(t),
                      upload(o.toDataURL("image/jpeg", 0.82), "image", void 0, void 0, [e, a]));
                  }),
                    (n.onerror = function () {
                      (URL.revokeObjectURL(t), failed("Couldn't read that photo."));
                    }),
                    (n.src = t));
                })(e)
              : failed("This type of file is not supported.");
        }
        });
      }),
      g &&
        g.addEventListener("click", function (ev) {
          ev.stopPropagation();
          mpGpClearPreview();
          var row = g.parentNode, m = row.querySelector(".chat-plus-menu");
          function close() {
            var mm = m;
            g.classList.remove("is-open"); g.setAttribute("aria-expanded", "false");
            document.removeEventListener("pointerdown", out, !0); document.removeEventListener("keydown", esc, !0); window.removeEventListener("hashchange", close);
            mpScrollUnlock();
            if (mm && mm._dispose) mm._dispose();
            if (mm) { mm.classList.remove("is-in"); mm.classList.add("is-out"); setTimeout(function () { mm.remove(); }, 180); }
          }
          function out(e) { if (!e.target.closest(".chat-plus-menu,.chat-plus,.fm-cf-back,.fm-toast")) close(); }
          function esc(e) { if (e.key === "Escape") { e.preventDefault(); if (m && m._esc && m._esc()) return; close(); g.focus(); } }
          if (m && !m.classList.contains("is-out")) return m._close ? m._close() : close();
          if (m) m.remove();
          var ico = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
          m = document.createElement("div"); m.className = "chat-plus-menu"; m.setAttribute("role", "menu"); m._close = close;
          function fillPlus() {
          m.innerHTML = '<button type="button" role="menuitem" class="chat-pmenu-row" data-act="media"><svg ' + ico + '><path d="M3 16L7.46967 11.5303C7.80923 11.1908 8.26978 11 8.75 11C9.23022 11 9.69077 11.1908 10.0303 11.5303L14 15.5M15.5 17L14 15.5M21 16L18.5303 13.5303C18.1908 13.1908 17.7302 13 17.25 13C16.7698 13 16.3092 13.1908 15.9697 13.5303L14 15.5"/><path d="M12 2.5C7.77027 2.5 5.6554 2.5 4.25276 3.69797C4.05358 3.86808 3.86808 4.05358 3.69797 4.25276C2.5 5.6554 2.5 7.77027 2.5 12C2.5 16.2297 2.5 18.3446 3.69797 19.7472C3.86808 19.9464 4.05358 20.1319 4.25276 20.302C5.6554 21.5 7.77027 21.5 12 21.5C16.2297 21.5 18.3446 21.5 19.7472 20.302C19.9464 20.1319 20.1319 19.9464 20.302 19.7472C21.5 18.3446 21.5 16.2297 21.5 12"/><path d="M21.5 6H18M18 6H14.5M18 6V2.5M18 6V9.5"/></svg><span>Add media</span></button>' +
            '<button type="button" role="menuitem" class="chat-pmenu-row" data-act="music">' + mpMusicMenuIcon() + '<span>Music</span></button>' +
            '<button type="button" role="menuitem" class="chat-pmenu-row" data-act="gif"><svg ' + ico.replace('0 0 24 24', '-9.6 -9.6 43.2 43.2') + '><path d="M6.66667 19.5H8V21C8 21.5523 7.55228 22 7 22H5C4.44772 22 4 21.5523 4 21V17C4 16.4477 4.44772 16 5 16H7C7.55228 16 8 16.4477 8 17M11 16H12.5M12.5 16H14M12.5 16V22M11 22H12.5M12.5 22H14M20 16H18C17.4477 16 17 16.4477 17 17V19M17 19V22M17 19H19.5"/><path d="M20 13V10.6569C20 9.83935 20 9.4306 19.8478 9.06306C19.6955 8.69552 19.4065 8.40649 18.8284 7.82843L14.0919 3.09188C13.593 2.593 13.3436 2.34355 13.0345 2.19575C12.9702 2.165 12.9044 2.13772 12.8372 2.11401C12.5141 2 12.1614 2 11.4558 2C8.21082 2 6.58831 2 5.48933 2.88607C5.26731 3.06508 5.06508 3.26731 4.88607 3.48933C4 4.58831 4 6.21082 4 9.45584V13M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5"/></svg><span>GIFs</span></button>' +
            (window.mpPollOn
              ? mpIsVip()
                ? '<button type="button" role="menuitem" class="chat-pmenu-row" data-act="poll"><svg ' + ico + '><path d="M21 21H10C6.70017 21 5.05025 21 4.02513 19.9749C3 18.9497 3 17.2998 3 14V3"/><path d="M13 10L13 21"/><path d="M18 13L18 21"/><path d="M8 13L8 20"/><path d="M21 7.98693C19.16 7.98693 17.1922 8.24252 15.8771 6.49346C14.3798 4.50218 11.6202 4.50218 10.1229 6.49346C8.80782 8.24252 6.84003 7.98693 5 7.98693H3"/></svg><span>Poll</span></button>'
                : '<button type="button" role="menuitem" class="chat-pmenu-row is-locked" data-act="poll-locked" aria-disabled="true"><svg ' + ico + '><path d="M21 21H10C6.70017 21 5.05025 21 4.02513 19.9749C3 18.9497 3 17.2998 3 14V3"/><path d="M13 10L13 21"/><path d="M18 13L18 21"/><path d="M8 13L8 20"/><path d="M21 7.98693C19.16 7.98693 17.1922 8.24252 15.8771 6.49346C14.3798 4.50218 11.6202 4.50218 10.1229 6.49346C8.80782 8.24252 6.84003 7.98693 5 7.98693H3"/></svg><span>Poll</span><em>VIP</em></button>'
              : '') +
            '<div class="chat-pmenu-sep" role="separator"></div><button type="button" role="menuitem" class="chat-pmenu-row chat-misery-fm" aria-label="misery fm"><span class="chat-misery-fm-logo" role="img" aria-label="misery fm"></span><em' + (window.MPFM && MPFM.isLive() ? ' class="chat-fm-pill">LIVE' : ">") + "</em></button>";
          m.querySelector('[data-act="media"]').addEventListener("click", function () { close(); f.setAttribute("accept", "image/*,video/*"); pickerEpoch = composerEpoch; f.click(); });
          /* no Globe row in the + menu any more (per dc, Dec 3); Discuss on a Globe post still attaches it */
          m.querySelector('[data-act="music"]').addEventListener("click", function (e) { e.stopPropagation(); mpMorph(m, "music", close); });
          m.querySelector('[data-act="gif"]').addEventListener("click", function (e) { e.stopPropagation(); mpMorph(m, "gif", close); });
          m.querySelector('[data-act="gif"]').addEventListener("pointerdown", function () { mpGifKey(); }, { passive: !0 });
          m.querySelector('.chat-misery-fm').addEventListener('click', function (event) { event.stopPropagation(); if (window.MPFM && MPFM.mount) mpMorph(m, "fm", close); else { close(); window.MPFM && MPFM.open(); } });
          var pq = m.querySelector('[data-act="poll"]');
          pq && pq.addEventListener("click", function (e) { e.stopPropagation(); if (!mpIsVip()) return mpToast("Polls are a VIP perk"); mpMorph(m, "poll", close); });
          var plk = m.querySelector('[data-act="poll-locked"]');
          plk && plk.addEventListener("click", function (e) { e.stopPropagation(); mpToast("Polls are a VIP perk"); });
            ["music","globe","poll"].forEach(function (k) {
              var b = m.querySelector('[data-act="' + k + '"]');
              if (b) b.addEventListener("pointerdown", function () { prefetchKind(k); }, { passive: !0 });
            });
            var fmBtn = m.querySelector(".chat-misery-fm");
            if (fmBtn) fmBtn.addEventListener("pointerdown", function () { prefetchKind("fm"); }, { passive: !0 });
            window.MPFM && MPFM.updateMenuStatus && MPFM.updateMenuStatus();
          }
          function prefetchKind(kind) {
            if (kind === "music" && !window.__mpMusicPrefetch) {
              window.__mpMusicPrefetch = 1;
              ["/assets/apple-music/official-icon-still.webp?v=1","/assets/apple-music/official-icon-loop.mp4?v=1"].forEach(function (src) {
                var l = document.createElement("link"); l.rel = "preload"; l.as = /\.mp4$/.test(src) ? "video" : "image"; l.href = src; document.head.appendChild(l);
              });
            }
          }
          fillPlus(); m._rebuildPlus = fillPlus;
          row.appendChild(m); window.MPFM && MPFM.updateMenuStatus && MPFM.updateMenuStatus(); g.classList.add("is-open"); g.setAttribute("aria-expanded", "true");
          mpScrollLock(m);
          requestAnimationFrame(function () { m.classList.add("is-in"); });
          document.addEventListener("pointerdown", out, !0); document.addEventListener("keydown", esc, !0); window.addEventListener("hashchange", close);
        })),
      window.__olderScrollWired ||
        ((window.__olderScrollWired = !0),
        window.addEventListener(
          "scroll",
          function () {
            requestAnimationFrame(mpFillOlder);
          },
          { passive: !0 },
        )),
      (function () {
        if (window.__chatMsgsLoaded) return;
        var c = mpChatCacheLoad();
        if (!c) return;
        c.pw && mpPwMerge(c.pw, !0);
        mpIngestHistory(c.messages);
        window.__chatFromCache = !0;
        var b = Le();
        b && b.querySelectorAll(".chat-msg").forEach(function (n) { n.setAttribute("data-cached", "1"); });
      })(),
      (bootTake("msgs") || E("/api/messages?limit=200&_=" + Date.now()))
        .then(function (e) {
          if (historyToken !== d || !s) return;
          e && e.caps && e.caps.private && mpPMEnable();
          if (e?.caps?.chatReply) mpChatReplyEnabled = true;
          e && e.caps && e.caps.poll && (window.mpPollOn = !0);
          e && e.badges && (T = Object.assign(Object.create(null), e.badges));
          e && e.pw && mpPwMerge(e.pw, !0);
          if(!e||!Array.isArray(e.messages))throw Error("History unavailable");
          mpIngestFull(e.messages);
          mpChatCacheSave(e.messages,e.pw);
        })
        .catch(function () {
          if (historyToken !== d || !s) return;
          var e = Le();
          if (e && !e.querySelector(".chat-msg:not([data-dm],.chat-typing-msg),.chat-load-err")) {
            var t = document.createElement("div");
            ((t.className = "chat-load-err"),
              (t.style.cssText = "text-align:center;padding:20px;color:#888;font-size:14px;"),
              (t.textContent = "Couldn't load messages. Pull to refresh or try again."),
              e.appendChild(t));
          }
        })
        .finally(function () { mpInitialHistoryDone(historyToken); }),
      ot(),
      window.__chatFadeHook ||
        ((window.__chatFadeHook = !0),
        window.addEventListener("scroll", qe, { passive: !0 }),
        window.addEventListener("resize", qe),
        document.addEventListener(
          "load",
          function (e) {
            var media = e.target, row = media?.closest?.(".chat-msg");
            if (!row || !c.contains(row) || Date.now() > Me || (media.tagName !== "IMG" && media.tagName !== "VIDEO") ||
                !media.closest(".chat-bubble-media,.chat-photo-card") || !Te() ||
                (row.dataset.dm || null) !== (window.MPDM?.target() || null) || mediaPinFrame) return;
            mediaPinFrame = requestAnimationFrame(function () {
              mediaPinFrame = 0;
              if (Date.now() <= Me && row.isConnected && (row.dataset.dm || null) === (window.MPDM?.target() || null)) Ae(true);
            });
          },
          !0,
        ),
        window.addEventListener(
          "touchmove",
          function () {
            Me = 0;
          },
          { passive: !0 },
        ),
        window.addEventListener(
          "wheel",
          function () {
            Me = 0;
          },
          { passive: !0 },
        )),
      qe());
  }

  /* Instant chat (per dc, 2026-11-18): the last 40 messages are kept on this device, keyed to the signed-in session,
     and shown the moment chat opens. The server's list then adds anything new and removes anything deleted since.
     With nothing cached yet, the conversation route shows placeholder bubbles. */
  function mpChatCacheKey() {
    var t = ""; try { t = localStorage.getItem("chat_token") || ""; } catch (_) {}
    if (!t) return null;
    for (var h = 0, i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
    return "mp_chat_cache_v1:" + (h >>> 0).toString(36);
  }
  function mpChatCacheSave(list, pw) {
    var k = mpChatCacheKey();
    if (!k || !list || !list.length) return;
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) { var kk = localStorage.key(i); kk && kk.indexOf("mp_chat_cache_v1:") === 0 && kk !== k && localStorage.removeItem(kk); }
      var keep = list.filter(function (m) { return m && m.id && String(m.id).indexOf("opt-") !== 0; }).slice(-40);
      localStorage.setItem(k, JSON.stringify({ at: Date.now(), messages: keep, pw: pw || null }));
    } catch (_) {}
  }
  function mpChatCacheLoad() {
    var k = mpChatCacheKey();
    if (!k) return null;
    try { var c = JSON.parse(localStorage.getItem(k) || "null"); if (c && Array.isArray(c.messages) && c.messages.length && Date.now() - (c.at || 0) < 14 * 864e5) return c; } catch (_) {}
    return null;
  }
  /* A full history list (the socket's hello or the history request): when the screen was filled from the device
     cache, drop cached messages the server no longer has (deleted meanwhile). */
  function mpIngestFull(list) {
    list = list || [];
    if (window.__chatFromCache) {
      window.__chatFromCache = !1;
      var bx = Le(), ids = {};
      list.forEach(function (mm) { mm && mm.id && (ids[mm.id] = 1); });
      bx && bx.querySelectorAll('.chat-msg[data-cached="1"]').forEach(function (n) { var id = n.getAttribute("data-id"); if (!ids[id]) { n.remove(); delete u[id]; delete De[id]; } n.removeAttribute("data-cached"); });
    }
    mpIngestHistory(list);
  }
  // Count Globe activity without sending message content or private metadata to the inbox.
  function mpGlobeActivity(list, history) {
    if (!s?.username) return;
    var entries = [], own = pwKey(s.username);
    (list || []).forEach(function (msg) {
      if (!msg?.id || !msg.user || msg.deleted || msg.private || msg.to || msg.threadId ||
          pwKey(msg.user) === own || String(msg.id).indexOf("opt-") === 0) return;
      var ts = Number(msg.ts);
      if (Number.isSafeInteger(ts) && ts > 0) entries.push([String(msg.id),ts]);
    });
    if (entries.length || history) document.dispatchEvent(new CustomEvent("mp-globe-activity", {detail:{entries:entries,history:history}}));
  }
  function mpIngestHistory(list) {
    mpGlobeActivity(list, true);
    list = (list || []).filter(function (message) { return !mpAcceptChatSend(message); });
    if (window.__chatMsgsLoaded) {
      var bx0 = Le(), oldest = Infinity;
      bx0 && bx0.querySelectorAll(".chat-msg[data-ts]:not([data-dm])").forEach(function (n) { var ts = +n.getAttribute("data-ts") || 0; ts && ts < oldest && (oldest = ts); });
      var older = [];
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (!(m && m.id) || u[m.id] || De[m.id]) continue;
        // older than everything on screen goes to the lazy history; with nothing on screen yet, draw it
        if (m.ts && oldest !== Infinity && m.ts < oldest) { older.push(m); De[m.id] = m; continue; }
        Fe(m);
      }
      if (older.length) { var have = {}; Ue.forEach(function (q) { q && q.id && (have[q.id] = 1); }); Ue = Ue.concat(older.filter(function (q) { return !have[q.id]; })).sort(function (x, y) { return (x.ts || 0) - (y.ts || 0); }); }
      return;
    }
    window.__chatMsgsLoaded = !0;
    window.__chatBatchLoading = !0;
    var box = Le(),
      vis = list.slice(-20),
      frag = box && !box.querySelector(".chat-msg") ? document.createDocumentFragment() : null;
    Ue = list.slice(0, Math.max(0, list.length - 20));
    list.forEach(function (e) {
      e && e.id && (De[e.id] = e);
      e && e.ts && e.ts > m && 0 !== String(e.id).indexOf("opt-") && (m = e.ts);
    });
    if (frag) window.__chatBatchRoot = frag;
    try {
      vis.forEach(function (e) {
        Fe(e);
      });
      if (frag && box) box.appendChild(frag);
    } finally {
      window.__chatBatchRoot = null;
    }
    if (box) {
      mpClampBatch(box.querySelectorAll(".chat-msg"));
      mpPhotoStack(box);
      mpGroupMsgs(box);
    }
    Ae(!0);
    window.__chatBatchLoading = !1;
    qe();
    requestAnimationFrame(mpFillOlder);
  }
  /* Older history (per dc: faster and smoother): drawn about two screens before you reach the top, 30 at a time, and
     only while the scroll is resting, so the position fix never cuts off a flick. Right at the top it loads at once. */
  var mpLastScroll = 0;
  window.addEventListener("scroll", function () { mpLastScroll = Date.now(); }, { passive: !0 });
  function mpFillOlder() {
    if (ze || !Ue.length || window.__chatBatchLoading || c.classList.contains("dmx-on")) return;
    var e = document.getElementById("journal");
    if (!e || !e.classList.contains("on")) return;
    var ahead = Math.max(1200, window.innerHeight * 2);
    if (window.scrollY > ahead) return;
    var idle = Date.now() - mpLastScroll;
    if (window.scrollY > 80 && idle < 140) { clearTimeout(mpFillOlder.t); mpFillOlder.t = setTimeout(mpFillOlder, 150 - idle); return; }
    ze = !0;
    window.__chatBatchLoading = !0;
    var t = document.documentElement.scrollHeight,
      n = Ue.splice(Math.max(0, Ue.length - 30), 30);
    try {
      for (var a = n.length - 1; a >= 0; a--) Fe(n[a], !0);
    } finally {
      window.__chatBatchLoading = !1;
    }
    /* group the older messages before measuring, so the scroll keeps its place in one step (no jump) */
    var gb = Le(); gb && mpGroupMsgs(gb);
    var r = document.documentElement.scrollHeight;
    window.scrollTo(0, window.scrollY + (r - t));
    qe();
    ze = !1;
    if (Ue.length && window.scrollY <= ahead) requestAnimationFrame(mpFillOlder);
  }
  function Le() {
    return c.querySelector(".chat-msgs");
  }
  function Se() {
    return document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 200;
  }
  var Me = 0, mediaPinFrame = 0;
  function Te() {
    var e = window.location.hash || "";
    if (
      0 === e.indexOf("#globe") ||
      0 === e.indexOf("#global") ||
      0 === e.indexOf("#forum") ||
      0 === e.indexOf("#shop") ||
      0 === e.indexOf("#cart")
    )
      return !1;
    var t = document.getElementById("forum");
    if (t && t.classList.contains("on")) return !1;
    var n = document.getElementById("shop");
    return !n || !n.classList.contains("on");
  }
  function Ae(e) {
    if (Te() && !c.matches(".dmx-on:not(.dmx-thread)")) {
      var t = document.documentElement.classList.contains("mp-loading");
      (e || t
        ? window.scrollTo({top:(document.scrollingElement || document.documentElement).scrollHeight, behavior:"instant"})
        : window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }),
        (Me = Date.now() + 5e3),
        qe());
    }
  }
  function Ne(e) {
    Te() && !c.matches(".dmx-on:not(.dmx-thread)") &&
      (e || Se()) &&
      (window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }), qe());
  }
  var fadeList, fadeWatch, fadeObserve, fadeNearby = new Set();
  function writeChatFade(row, opacity) {
    var value = opacity.toFixed(2);
    if (row.dataset.fade !== value) {
      row.dataset.fade = value;
      row.style.opacity = value;
      row.style.pointerEvents = opacity < .2 ? "none" : "";
    }
  }
  function fadeCandidates(list) {
    if (!window.IntersectionObserver || !window.MutationObserver) return list.querySelectorAll(".chat-msg");
    if (list === fadeList) return fadeNearby;
    fadeWatch?.disconnect();
    fadeObserve?.disconnect();
    fadeList = list;
    fadeNearby.clear();
    fadeObserve = new IntersectionObserver(function(entries) {
      if (fadeList !== list) return;
      entries.forEach(function(entry) {
        if (entry.target.parentNode !== list) return;
        if (entry.isIntersecting && entry.boundingClientRect.height) fadeNearby.add(entry.target);
        else { fadeNearby.delete(entry.target); writeChatFade(entry.target,0); }
      });
      qe();
    }, {rootMargin:"130px 0px"});
    function observe(row) { if(row.matches?.(".chat-msg"))fadeObserve.observe(row); }
    list.querySelectorAll(".chat-msg").forEach(observe);
    fadeWatch = new MutationObserver(function(records) {
      records.forEach(function(record) {
        record.removedNodes.forEach(function(row) { if(row.parentNode !== list) { fadeNearby.delete(row); if(row.nodeType===1)fadeObserve.unobserve(row); } });
        record.addedNodes.forEach(observe);
      });
      qe();
    });
    fadeWatch.observe(list,{childList:true});
    return fadeNearby;
  }
  var Pe = 0;
  function Ie() {
    if (((Pe = 0), !c) || !c.closest("#journal.on") || c.matches(".dmx-on:not(.dmx-thread)")) return;
    /* Speed: measure every message first, then write. Reading a box right after writing a style on
       the previous message made the browser redo layout once per message on every scroll frame. */
    var e = c.querySelector(".fm-bar:not([hidden])") || c.querySelector(".chat-head"),
      t = c.querySelector(".chat-inputrow"),
      n = e ? e.getBoundingClientRect().bottom : 120,
      a = t ? t.getBoundingClientRect().top : window.innerHeight - 90,
      dk = document.documentElement.classList.contains("mp-bnav") && document.getElementById("mp-dock");
    /* Bottom dock: messages fade under the slim sky band at the top and just before the dock above the box. */
    if (c.matches(".dmx-thread,.dmx-room")) {
      var chatHeader = c.querySelector(c.classList.contains("dmx-thread") ? ".dmx-pane > .dmx-head" : ".dmx-room-nav");
      n = chatHeader ? chatHeader.getBoundingClientRect().bottom : n;
    } else if (dk) {
      // per dc: the top fade starts a little below the status bar
      var dr = dk.getBoundingClientRect();
      n = (window.MPDock && MPDock.topInset ? MPDock.topInset() : 0) + 12;
      // per dc: bubbles start fading once they are halfway past the nav pill (its measured middle), gone 48px later
      if (dr.height && !dk.classList.contains("mpd-away") && !dk.classList.contains("is-profile-bar") && dr.top < a) a = dr.top + dr.height / 2 + 48;
    }
    var list = Le();
    if (!list || list.getAttribute("aria-busy") === "true") return;
    var d = document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 200;
    var boxes = Array.from(fadeCandidates(list), function(row) { return [row,row.getBoundingClientRect()]; });
    for (var o = 0; o < boxes.length; o++) {
      var row = boxes[o][0], i = boxes[o][1],

        s = (i.top + i.bottom) / 2,
        l = 1;
      i.bottom < n ? (l = 0) : s < n + 44 && (l = Math.max(0, (s - n) / 44));
      var u = 1;
      if (i.top > a) u = 0;
      else if (!d) {
        s > a - 48 && (u = Math.max(0, (a - s) / 48));
      }
      writeChatFade(row, i.height ? Math.min(l,u) : 0);
    }
  }
  function qe() {
    Pe || (Pe = requestAnimationFrame(Ie));
  }
  function Oe(e) {
    return String(e || "")
      .replace(/https?:\/\/[^\s<>"')]+/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function _e(e) {
    return x(String(e || "")).replace(/https?:\/\/[^\s<>"')]+/gi, function (e) {
      var t = e.replace(/[.,;:!?]+$/, "");
      return (
        '<a href="' +
        t +
        '" target="_blank" rel="noopener noreferrer">' +
        t +
        "</a>" +
        e.slice(t.length)
      );
    }).replace(/(^|[\s(])@([A-Za-z0-9_](?:[A-Za-z0-9_.]{0,29}[A-Za-z0-9_])?)(?![A-Za-z0-9_])/g, function (_m, a, u) { return a + '<span class="chat-mention" role="button" tabindex="0" data-u="' + String(u).toLowerCase() + '">@' + String(u).toLowerCase() + '</span>'; });
  }
  /* @mentions autocomplete (per dc): users from chat authors seen (Je) + /api/online.
     The Worker's full user lists are owner-only, so this is client-side. */
  var mpMnOn = null, mpMnAt = 0;
  function mpMention(inp) {
    var items = [], sel = 0, tok = null;
    var field = document.createElement("div"), chip = document.createElement("button"), next = document.createElement("button"), status = document.createElement("span");
    field.className = "mp-at-field mp-at-chat"; chip.className = "mp-at-chip"; chip.type = "button"; chip.hidden = true;
    status.className = "gl-sr"; status.setAttribute("role", "status");
    next.className = "mp-at-next"; next.type = "button"; next.hidden = true; next.textContent = "›";
    next.setAttribute("aria-label", "Next username suggestion");
    inp.before(field); field.append(inp, chip, next, status);
    next.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    next.addEventListener("click", function () { sel = (sel + 1) % items.length; paint(); inp.focus(); });
    chip.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    chip.addEventListener("click", function () { if (items[sel]) pick(items[sel]); });
    function me() { return (s && s.username ? s.username : "").toLowerCase(); }
    function pool() {
      var m = Object.create(null);
      Object.keys(Je || {}).forEach(function (k) { var u = Je[k]; u && u.username && (m[k] = { username: u.username, avatar: u.avatar, v: u.hasImg ? u.imgV : void 0 }); });
      (mpMnOn || []).forEach(function (u) { var n = "string" == typeof u ? u : u && u.username; if (!n) return; var k = n.toLowerCase(); m[k] || (m[k] = { username: n, avatar: u.avatar, v: u.hasAvatarImg ? u.avatarV : void 0 }); });
      var id = window.MPDM?.target(), threads = window.MPDM?.state?.threads || [];
      if (id) {
        var group = threads.find(function (t) { return t.id === id; });
        if (group) {
          m = Object.create(null);
          group.members.forEach(function (u) { m[u.username.toLowerCase()] = u; });
        }
      }
      return Object.keys(m).filter(function (k) { return k !== me() && !(window.mpHide && mpHide.is(m[k].username)); }).map(function (k) { return m[k]; });
    }
    function loadOnline() {
      if (Date.now() - mpMnAt < 60000) return; mpMnAt = Date.now();
      try { E("/api/online").then(function (r) { r && r.ok && Array.isArray(r.users) && ((mpMnOn = r.users), document.activeElement === inp && update()); }).catch(function () {}); } catch (_) {}
    }
    function token() {
      var v = inp.value, c = inp.selectionStart == null ? v.length : inp.selectionStart;
      var m = /(^|\s)@([A-Za-z0-9_.]{0,30})$/.exec(v.slice(0, c));
      return m ? { start: c - m[2].length - 1, end: c, q: m[2].toLowerCase() } : null;
    }
    function close() { next.hidden = chip.hidden = true; status.textContent = ""; items = []; tok = null; }
    function pick(u) {
      if (!tok) return;
      var v = inp.value, after = v.slice(tok.end).replace(/^[A-Za-z0-9_.]*/, "");
      var ins = mpAt(u.username) + " ";
      inp.value = v.slice(0, tok.start) + ins + after.replace(/^ /, "");
      var c = tok.start + ins.length; close(); inp.focus();
      try { inp.setSelectionRange(c, c); } catch (_) {}
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function paint() {
      var name = mpAt(items[sel].username);
      chip.textContent = name; chip.hidden = false; next.hidden = items.length < 2;
      status.textContent = name + " suggested" + (items.length > 1 ? ", " + (sel + 1) + " of " + items.length + "; use arrow keys for more" : "");
    }
    function update() {
      tok = token();
      if (!tok) return close();
      loadOnline();
      var q = tok.q, all = pool();
      var pre = all.filter(function (u) { return u.username.toLowerCase().indexOf(q) === 0; });
      var con = all.filter(function (u) { var i = u.username.toLowerCase().indexOf(q); return i > 0; });
      pre.sort(function (a, b) { return a.username.localeCompare(b.username); });
      items = pre.concat(con).slice(0, 30);
      if (!items.length) return close();
      sel = Math.min(sel, items.length - 1);
      paint();
    }
    inp.addEventListener("input", function (e) { sel = 0; if (e.isComposing) close(); else update(); });
    inp.addEventListener("compositionend", update);
    inp.addEventListener("mp-chat-draft-restored", close);
    inp.addEventListener("click", update);
    inp.addEventListener("keyup", function (e) { /^Arrow(Left|Right)$|^Home$|^End$/.test(e.key) && update(); });
    field.addEventListener("focusout", function (e) { if (!field.contains(e.relatedTarget)) close(); });
    inp.addEventListener("keydown", function (e) {
      if (chip.hidden || e.isComposing) return;
      if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % items.length; paint(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; paint(); }
      else if ((e.key === "Enter" || (e.key === "Tab" && !e.shiftKey)) && items[sel]) { e.preventDefault(); e.stopImmediatePropagation(); pick(items[sel]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    }, true);
  }
  /* Back-to-back photo-only messages from one person
     (within 2 min) fan into an iMessage-style stack you can flick through in
     place; tap opens the viewer, long-press reacts like any bubble. */
  function mpPhotoCard(e) {
    if (!e || ("IMG" !== e.tagName && "VIDEO" !== e.tagName)) return null;
    var t = document.createElement("div"), vid = "VIDEO" === e.tagName && !e.classList.contains("chat-gif");
    return (
      (t.className = "chat-photo-card" + (vid ? " is-video" : "")),
      t.setAttribute("role", "button"),
      t.tabIndex = 0,
      t.dataset.mediaLabel = vid ? "Play video" : "Open photo",
      t.setAttribute("aria-label", t.dataset.mediaLabel),
      (e.draggable = !1),
      t.appendChild(e),
      t
    );
  }
  /* per dc (t649u): first tap plays a chat video inline in its card (sound if iOS allows, else muted),
     a tap while playing opens the viewer. One inline video at a time; it pauses offscreen. */
  var mpVidCur = null, mpVidIO = null;
  function mpVidStop(c) {
    if (!c) return;
    var v = c.querySelector("video.chat-media");
    c.classList.remove("is-playing");
    v && !v.paused && v.pause();
    mpVidIO && mpVidIO.unobserve(c);
    mpVidCur === c && (mpVidCur = null);
  }
  function mpVidTap(c) {
    if (!c.classList.contains("is-video")) return !1;
    var v = c.querySelector("video.chat-media");
    if (!v) return !1;
    if (!v.paused && mpVidCur === c) { mpVidStop(c); return !1; }
    mpVidCur && mpVidCur !== c && mpVidStop(mpVidCur);
    mpVidCur = c;
    c.classList.add("is-playing");
    v.playsInline = !0;
    v.muted = !1;
    v.onended = v.onpause = function () { mpVidCur === c && v.paused && mpVidStop(c); };
    var pr = v.play();
    pr && pr.catch && pr.catch(function () { v.muted = !0; var q = v.play(); q && q.catch && q.catch(function () { mpVidStop(c); }); });
    if (window.IntersectionObserver) {
      mpVidIO = mpVidIO || new IntersectionObserver(function (es) { es.forEach(function (x) { x.isIntersecting || mpVidStop(x.target); }); }, { threshold: 0.2 });
      mpVidIO.observe(c);
    }
    return !0;
  }
  var mpStackCur = Object.create(null);
  function mpStackGroup(e) {
    if (!e || !e.classList.contains("chat-photo-stacked")) return e ? [e] : [];
    for (var t = e; t.classList.contains("chat-photo-follow") && t.previousElementSibling; ) t = t.previousElementSibling;
    for (var n = [t], a = t; (a = a.nextElementSibling) && a.classList.contains("chat-photo-follow"); ) n.push(a);
    return n;
  }
  function mpStackLayout(e) {
    var t = e[0] && e[0].getAttribute("data-id"),
      n = e.length,
      a = ((mpStackCur[t] || 0) % n + n) % n;
    var heights = e.map(function (row) {
      var image = row.querySelector(".chat-layout-image.has-known-size"), style = image?.style;
      var ratio = Number(style?.getPropertyValue("--chat-photo-ratio-number"));
      if (!ratio) return "";
      return "min(180px,50vw," + Math.min(180 / ratio, Number(style.getPropertyValue("--chat-photo-native-height"))) + "px," + 50 / ratio + "vw)";
    });
    var deckHeight = heights.every(Boolean) ? "max(" + heights.join(",") + ")" : "";
    e.forEach(function (e, t) {
      if (deckHeight) e.style.setProperty("--chat-deck-height", deckHeight);
      else e.style.removeProperty("--chat-deck-height");
      var r = (t - a + n) % n;
      (e.setAttribute("data-pos", String(Math.min(r, 3))), (e.style.zIndex = String(10 + n - r)));
      var o = e.querySelector(".chat-photo-card");
      if (o) {
        o.style.transform = "";
        o.tabIndex = r ? -1 : 0;
        if (r) o.setAttribute("aria-hidden", "true");
        else {
          o.removeAttribute("aria-hidden");
          o.setAttribute("aria-label", (o.dataset.mediaLabel || "Open media") + " " + (a + 1) + " of " + n);
        }
      }
      var i = e.querySelector(".chat-stack-dots");
      i && i.remove();
    });
    e[n - 1].classList.add("chat-photo-tail");
    var r = e[a].querySelector(".chat-photo-only");
    if (r) {
      var o = document.createElement("div");
      o.className = "chat-stack-dots";
      for (var i = 0; i < n; i++) {
        var c = document.createElement("i");
        (i === a && (c.className = "on"), o.appendChild(c));
      }
      r.appendChild(o);
    }
  }
  function mpPhotoStack(e, onlyDM) {
    var selector = onlyDM ? '.chat-msg[data-dm="' + CSS.escape(onlyDM) + '"]:not(.chat-typing-msg)' : ".chat-msg:not(.chat-typing-msg)";
    for (var t = e.querySelectorAll(selector), n = null, a = [], r = [], o = 0; o < t.length; o++) {
      var i = t[o],
        c = !i.classList.contains("chat-private") && !i.querySelector(".chat-reply-quote") && !!i.querySelector(".chat-photo-only"),
        lane = i.getAttribute("data-dm") || "",
        l = i.getAttribute("data-user") || "",
        d = parseInt(i.getAttribute("data-ts") || "0", 10) || 0;
      (i.classList.remove("chat-photo-stacked", "chat-photo-follow", "chat-photo-tail"), i.removeAttribute("data-pos"), (i.style.zIndex = ""));
      if (i.style.getPropertyValue("--chat-deck-height")) i.style.removeProperty("--chat-deck-height");
      var s = i.querySelector(".chat-stack-dots");
      s && s.remove();
      var card = i.querySelector(".chat-photo-only > .chat-photo-card");
      if (card) {
        card.tabIndex = 0; card.removeAttribute("aria-hidden");
        card.setAttribute("aria-label", card.dataset.mediaLabel || "Open media");
      }
      // The carousel walks neighboring rows; another conversation between
      // two cards is still a boundary even when doing a DM-only layout pass.
      var next = n?.el.nextElementSibling;
      while (next && !next.matches(".chat-msg:not(.chat-typing-msg)")) next = next.nextElementSibling;
      c && n && next === i && n.u === l && n.lane === lane && Math.abs(d - n.ts) < 12e4
        ? (n.el.classList.add("chat-photo-stacked"), i.classList.add("chat-photo-stacked", "chat-photo-follow"), a.push(i), (n = { el: i, u: l, ts: d, lane: lane }))
        : (a.length > 1 && r.push(a), (a = c ? [i] : []), (n = c ? { el: i, u: l, ts: d, lane: lane } : null));
    }
    (a.length > 1 && r.push(a), r.forEach(mpStackLayout));
  }
  function mpTime(e) {
    if (!e) return "";
    var t = new Date(e);
    return t.toLocaleDateString(void 0, { month: "short", day: "numeric" }) + " · " + t.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" });
  }
  function mpPhotoViewer(e, t) {
    Ve();
    /* chat opens the same full-screen viewer as the Globe (per dc, Dec 6): who sent it, when, Follow */
    if (window.MPMediaViewer) {
      var gv = { media: [], srcs: {}, mk: {}, at: {}, times: {}, author: (e[0] && e[0].getAttribute("data-user")) || "" };
      e.forEach(function (m, k) {
        var md = m.querySelector(".chat-photo-card .chat-media");
        if (!md) return;
        var key = "c" + k, isV = "VIDEO" === md.tagName;
        gv.media.push(key);
        gv.srcs[key] = String(md.getAttribute("src") || "").split("#")[0];
        isV && (gv.mk[key] = md.classList.contains("chat-gif") ? "gif" : "video");
        isV && md.currentTime > 0.3 && (gv.at[key] = md.currentTime, md.pause());
        gv.times[key] = parseInt(m.getAttribute("data-ts") || "0", 10) || Date.now();
      });
      if (gv.media.length && gv.author) { gv.createdAt = gv.times.c0; return void MPMediaViewer(gv, Math.min(t, gv.media.length - 1)); }
    }
    var n = e.map(function (e) {
        var t = e.querySelector(".chat-photo-card .chat-media");
        return t ? { src: String(t.getAttribute("src") || "").split("#")[0], v: "VIDEO" === t.tagName, gif: t.classList.contains("chat-gif"), at: "VIDEO" === t.tagName && t.currentTime > 0.3 ? t.currentTime : 0 } : { src: "" };
      }),
      a = t,
      r = document.createElement("div");
    ((r.className = "msg-popup chat-photo-viewer"), (r.id = "msg-popup"));
    var o = document.createElement("div");
    o.className = "chat-pv-bg";
    var i = document.createElement("div");
    ((i.className = "chat-photo-track"),
      n.forEach(function (e) {
        var t = document.createElement("div");
        t.className = "chat-pv-slide";
        var n = document.createElement(e.v ? "video" : "img");
        e.v
          ? ((n.playsInline = !0), n.setAttribute("playsinline", ""), (n.autoplay = !0), e.gif ? ((n.muted = n.loop = !0), n.setAttribute("muted", "")) : (n.controls = !0), (n.preload = "auto"))
          : (n.alt = "");
        ((n.src = e.src + (e.at ? "#t=" + e.at.toFixed(2) : "")), (n.draggable = !1), t.appendChild(n), i.appendChild(t));
      }));
    var c = document.createElement("div");
    c.className = "chat-pv-top";
    var l = document.createElement("div");
    l.className = "chat-pv-meta";
    var d = document.createElement("strong"),
      s = document.createElement("span");
    (l.appendChild(d), l.appendChild(s));
    var u = document.createElement("button");
    ((u.type = "button"),
      (u.className = "chat-pv-close"),
      u.setAttribute("aria-label", "Close"),
      (u.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg>'),
      c.appendChild(l),
      c.appendChild(u));
    var m = document.createElement("div");
    m.className = "chat-pv-count";
    (r.appendChild(o), r.appendChild(i), r.appendChild(c), n.length > 1 && r.appendChild(m), document.body.appendChild(r));
    function p() {
      var t = e[a];
      ((d.textContent = (t && t.getAttribute("data-user")) || ""),
        (s.textContent = mpTime(parseInt((t && t.getAttribute("data-ts")) || "0", 10))),
        (m.textContent = a + 1 + " / " + n.length));
    }
    function f() {
      var t = e[a] && e[a].querySelector(".chat-photo-card .chat-media"),
        n = i.children[a] && i.children[a].querySelector("img,video"),
        nw = n && (n.naturalWidth || n.videoWidth),
        nh = n && (n.naturalHeight || n.videoHeight);
      if (!t || !n || !nw || !nh) return null;
      var r = t.getBoundingClientRect(),
        o = window.innerWidth,
        c = window.innerHeight,
        l = Math.min(o / nw, c / nh),
        d = nw * l,
        s = nh * l,
        u = Math.max(r.width / d, r.height / s);
      return { n: n, t: "translate(" + (r.left + r.width / 2 - o / 2) + "px," + (r.top + r.height / 2 - c / 2) + "px) scale(" + u + ")" };
    }
    (p(),
      (i.scrollLeft = i.clientWidth * a),
      requestAnimationFrame(function () {
        i.scrollLeft = i.clientWidth * a;
        var e = f();
        (e && ((e.n.style.transition = "none"), (e.n.style.transform = e.t), e.n.offsetWidth, (e.n.style.transition = ""), (e.n.style.transform = "")),
          r.classList.add("on"));
      }),
      i.addEventListener(
        "scroll",
        function () {
          var e = Math.round(i.scrollLeft / Math.max(1, i.clientWidth));
          e !== a && e >= 0 && e < n.length && (y(), (a = e), p());
        },
        { passive: !0 },
      ));
    var g = !1;
    function h() {
      if (!g) {
        g = !0;
        var e = f();
        (r.classList.remove("on"),
          r.classList.add("closing"),
          e && ((e.n.style.transform = e.t)),
          setTimeout(function () {
            r.remove();
          }, 300));
      }
    }
    u.addEventListener("click", function (e) {
      (e.stopPropagation(), h());
    });
    /* zoom: pinch, double-tap; pan while zoomed; swipe down to dismiss */
    var v = 1, b = 0, x = 0, w = null, k = 0;
    function C() {
      return i.children[a] && i.children[a].querySelector("img,video");
    }
    function E() {
      var e = C();
      e && (e.style.transform = 1 === v ? "" : "translate(" + b + "px," + x + "px) scale(" + v + ")");
      i.style.overflowX = v > 1 ? "hidden" : "";
    }
    function y() {
      ((v = 1), (b = x = 0), E());
    }
    (r.addEventListener(
      "touchstart",
      function (e) {
        var t = e.touches;
        2 === t.length
          ? (w = { pinch: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), v: v })
          : 1 === t.length && (w = { x: t[0].clientX, y: t[0].clientY, b: b, ty: x, dir: 0 });
      },
      { passive: !0 },
    ),
      r.addEventListener(
        "touchmove",
        function (e) {
          if (w) {
            var t = e.touches;
            if (w.pinch && 2 === t.length)
              return (e.preventDefault(), (v = Math.max(1, Math.min(4, (w.v * Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)) / w.pinch))), void E());
            if (1 === t.length && !w.pinch) {
              var n = t[0].clientX - w.x,
                a = t[0].clientY - w.y;
              if (v > 1) return (e.preventDefault(), (b = w.b + n), (x = w.ty + a), void E());
              if ((w.dir || (Math.abs(a) > 8 && Math.abs(a) > Math.abs(n) ? (w.dir = "v") : Math.abs(n) > 8 && (w.dir = "h")), "v" === w.dir)) {
                e.preventDefault();
                var r = C(),
                  i = Math.max(0, a);
                (r && ((r.style.transition = "none"), (r.style.transform = "translateY(" + a + "px) scale(" + (1 - i / 1500) + ")")),
                  (o.style.opacity = String(Math.max(0.2, 1 - i / 400))),
                  (w.dy = a));
              }
            }
          }
        },
        { passive: !1 },
      ),
      r.addEventListener("touchend", function (e) {
        if (w && "v" === w.dir) {
          var t = C();
          (t && (t.style.transition = ""), (o.style.opacity = ""), (w.dy || 0) > 110 ? h() : t && (t.style.transform = ""));
        }
        e.touches.length || (w = null);
      }),
      r.addEventListener("click", function (e) {
        if (!e.target.closest(".chat-pv-top")) {
          var t = Date.now();
          if (t - k < 300) {
            if (((k = 0), v > 1)) y();
            else {
              var n = C(),
                a = n && n.getBoundingClientRect();
              ((v = 2.5), a && ((b = (a.left + a.width / 2 - e.clientX) * 1.5), (x = (a.top + a.height / 2 - e.clientY) * 1.5)), E());
            }
            return;
          }
          ((k = t),
            setTimeout(function () {
              k === t && 1 === v && !e.target.closest("img,video") && h();
            }, 300));
        }
      }));
  }
  /* tap = viewer, long-press = reactions (shared delegate), horizontal flick on a stack = next/prev */
  var mpPress = null;
  function mpPressStart(e) {
    var t = e.target.closest && e.target.closest("#chat .chat-photo-card");
    if (!t) return void (mpPress = null);
    var n = (e.touches && e.touches[0]) || e;
    mpPress = { card: t, msg: t.closest(".chat-msg"), x: n.clientX, y: n.clientY, t: Date.now(), dx: 0, h: !1, moved: !1 };
  }
  function mpPressMove(e) {
    if (mpPress) {
      var t = (e.touches && e.touches[0]) || e,
        n = t.clientX - mpPress.x,
        a = t.clientY - mpPress.y;
      if (!mpPress.h && (Math.abs(n) > 10 || Math.abs(a) > 10)) {
        mpPress.moved = !0;
        if (!(mpPress.msg && mpPress.msg.classList.contains("chat-photo-stacked") && Math.abs(n) > Math.abs(a))) return;
        mpPress.h = !0;
        mpPress.group = mpStackGroup(mpPress.msg);
        var r = mpPress.group[0].getAttribute("data-id"),
          o = mpStackCur[r] || 0;
        mpPress.top = mpPress.group[((o % mpPress.group.length) + mpPress.group.length) % mpPress.group.length].querySelector(".chat-photo-card");
      }
      if (mpPress.h) {
        (e.cancelable && e.preventDefault(), (mpPress.dx = n));
        var i = mpPress.top;
        i && ((i.style.transition = "none"), (i.style.transform = "translateX(" + n + "px) rotate(" + n / 18 + "deg)"));
      }
    }
  }
  function mpPressEnd(event) {
    var e = mpPress;
    if (((mpPress = null), e)) {
      if (e.h) {
        var t = e.top,
          n = e.group,
          a = n[0].getAttribute("data-id"),
          r = e.dx;
        if (((t.style.transition = "transform .32s cubic-bezier(.2,.8,.2,1)"), event?.type !== "touchcancel" && Math.abs(r) > 50)) {
          ((t.style.transform = "translateX(" + (r > 0 ? 130 : -130) + "%) rotate(" + (r > 0 ? 14 : -14) + "deg)"), window.haptic && window.haptic(8));
          var o = r < 0 ? 1 : -1;
          setTimeout(function () {
            ((t.style.transition = ""), (mpStackCur[a] = (mpStackCur[a] || 0) + o), mpStackLayout(n));
          }, 220);
        } else
          ((t.style.transform = ""),
            setTimeout(function () {
              t.style.transition = "";
            }, 340));
        return void (mpSuppressClick = Date.now());
      }
      Date.now() - e.t > 420 && (mpSuppressClick = Date.now());
    }
  }
  var mpSuppressClick = 0;
  (document.addEventListener("touchstart", mpPressStart, { passive: !0 }),
    document.addEventListener("touchmove", mpPressMove, { passive: !1 }),
    document.addEventListener("touchend", mpPressEnd, { passive: !0 }),
    document.addEventListener("touchcancel", mpPressEnd, { passive: !0 }),
    document.addEventListener("mousedown", function (e) {
      0 === e.button && mpPressStart(e);
    }),
    document.addEventListener("mousemove", function (e) {
      mpPress && mpPressMove(e);
    }),
    document.addEventListener("mouseup", mpPressEnd),
    document.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest("#chat .chat-photo-card");
      if (t) {
        if ((e.preventDefault(), Date.now() - mpSuppressClick < 500 || document.querySelector(".chat-react-picker"))) return;
        if (mpVidTap(t)) return;
        var n = t.closest(".chat-msg"),
          a = mpStackGroup(n),
          r = a.indexOf(n);
        mpPhotoViewer(a, Math.max(0, r));
      }
    }));
  document.addEventListener("keydown", function (event) {
    var card = event.target.closest("#chat .chat-photo-card");
    if (!card || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); card.click(); return; }
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    var group = mpStackGroup(card.closest(".chat-msg"));
    if (group.length < 2) return;
    event.preventDefault();
    var id = group[0].getAttribute("data-id"), next = (mpStackCur[id] || 0) + (event.key === "ArrowRight" ? 1 : -1);
    mpStackCur[id] = (next % group.length + group.length) % group.length;
    mpStackLayout(group);
    group[mpStackCur[id]].querySelector(".chat-photo-card")?.focus({preventScroll:true});
  });
  /* "Now listening" (per dc): a message like "+frank ocean nights" becomes a
     glass card with the song resolved client-side via the iTunes Search API.
     Derived from the text, so it looks the same for everyone. */
  var mpNP = Object.create(null);
  var mpNPv = Object.create(null); // resolved results, so re-renders paint the card instantly
  function mpNPq(e) {
    return String(e || "").toLowerCase().replace(/\s*[(\[].*$/, "").split(" / ")[0].replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
  }
  function mpNPSearch(e, options) {
    options = options || {};
    return fetch("https://itunes.apple.com/search?entity=song&limit=" + (options.limit || 25) + "&term=" + encodeURIComponent(e) + (options.country ? "&country=" + encodeURIComponent(options.country) : ""), { signal:options.signal })
      .then(function (e) {
        if (!e.ok) throw new Error("Catalog unavailable");
        return e.json();
      })
      .then(function (e) {
        return (e && e.results) || [];
      });
  }
  // Hugeicons AppleMusic (free, MIT), dc's pick (t654u); catalog fallbacks retain mpMusicIcon().
  function mpMusicMenuIcon() {
    return '<svg class="chat-music-menu-icon" viewBox="-9.6 -9.6 43.2 43.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.25276 20.302C5.6554 21.5 7.77027 21.5 12 21.5C16.2297 21.5 18.3446 21.5 19.7472 20.302C19.9464 20.1319 20.1319 19.9464 20.302 19.7472C21.5 18.3446 21.5 16.2297 21.5 12C21.5 7.77027 21.5 5.6554 20.302 4.25276C20.1319 4.05358 19.9464 3.86808 19.7472 3.69797C18.3446 2.5 16.2297 2.5 12 2.5C7.77027 2.5 5.6554 2.5 4.25276 3.69797C4.05358 3.86808 3.86808 4.05358 3.69797 4.25276C2.5 5.6554 2.5 7.77027 2.5 12C2.5 16.2297 2.5 18.3446 3.69797 19.7472C3.86808 19.9464 4.05358 20.1319 4.25276 20.302Z"/><path d="M9.05181 16.0523L7.44711 16.6596C7.17802 16.7615 7 17.0193 7 17.3071C7 17.7968 7.49439 18.1317 7.94888 17.9498L8.87139 17.5806C9.25105 17.4287 9.5 17.0608 9.5 16.6517V9.5M15.5518 14.5517L13.9471 15.159C13.678 15.2608 13.5 15.5186 13.5 15.8064C13.5 16.2961 13.9944 16.631 14.4489 16.4491L15.3714 16.08C15.751 15.928 16 15.5602 16 15.1511V8.20125M9.5 9.5L16 8.20125M9.5 9.5V8.65872M16 8.20125V7.35063M16 7.35063V6.5L9.5 7.81743V8.65872M16 7.35063L9.5 8.65872"/></svg>';
  }
  function mpMusicIcon() {
    /* per dc (t646u): loading/no-art placeholder uses the same Apple Music-style note as the + menu */
    return mpMusicMenuIcon().replace('class="chat-music-menu-icon" viewBox="-9.6 -9.6 43.2 43.2"', 'class="chat-music-note" viewBox="0 0 24 24"');
  }
  // Shared URLs carry the song ID, never a fuzzy artist/title match.
  function mpMusicRef(text) {
    try {
      var raw = String(text || "").trim().replace(/&amp;/g, "&");
      if (!/^https:\/\/(music|itunes)\.apple\.com\/[^\s]+$/.test(raw)) return null;
      var url = new URL(raw), id = url.searchParams.get("i");
      if (!id && /\/song\//.test(url.pathname)) id = (url.pathname.match(/\/(?:id)?(\d+)\/?$/) || [])[1];
      if (!/^\d{1,18}$/.test(id || "")) return null;
      var country = (url.pathname.match(/^\/([a-z]{2})\//i) || [])[1] || "ca";
      return { id:id, country:country.toLowerCase(), key:"apple:" + country.toLowerCase() + ":" + id, url:url.href };
    } catch (_) { return null; }
  }
  var mpMusicAlbums = Object.create(null), mpMusicArtists = Object.create(null);
  function mpMusicSearch(query, signal) {
    var fold = function (text) { return mpNPq(text).normalize("NFD").replace(/\p{M}+/gu, ""); },
      words = fold(query).split(" ").filter(Boolean), last = words[words.length - 1] || "",
      asked = " " + words.join(" ") + " ",
      /* covers/karaoke and alternate versions sink unless the query asks for them */
      junk = /\b(karaoke|originally performed|tribute|cover|instrumental|lullaby|8 bit|ringtone|string quartet|made famous|kidz bop|in the style of|rendition|parody|originally by)\b/,
      variant = /\b(remix|mix|version|live|acoustic|slowed|sped up|reverb|edit|session|demo|extended|rework|bootleg|nightcore|workout|bpm)\b/,
      pop = Object.create(null), split = null, titleQuery = !1;
    function lower(text) { return String(text || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase(); }
    function flat(text) { return lower(text).replace(/[^\p{L}\p{N} ]+/gu, " ").split(" ").filter(Boolean); }
    function primary(track) { return fold(String(track.artistName || "").split(/\s*(?:&|,|\bx\b|\bfeat\.?|\bwith\b)\s*/i)[0]); }
    function core(track) { return fold(String(track.trackName || "").split(/\s+-\s+/)[0]); }
    /* whole words, except the last query word may be a prefix (still typing) */
    function hit(tokens, word) { return tokens.some(function (t) { return t === word || (word === last && word.length > 1 && t.indexOf(word) === 0); }); }
    function unasked(re, text) { var m = text.match(new RegExp(re.source, "g")) || []; return m.some(function (w) { return asked.indexOf(" " + w + " ") < 0; }); }
    function score(track) {
      var title = core(track).split(" "), full = flat(track.trackName), artist = fold(track.artistName).split(" "),
        main = primary(track).split(" "), album = flat(track.collectionName), total = 0, inTitle = 0, inArtist = 0;
      words.forEach(function (w) {
        if (hit(title, w)) { total += 5; inTitle++; }
        else if (hit(full, w)) total += 4;
        else if (hit(artist, w)) { total += 5; inArtist++; }
        else if (hit(album, w)) total += 1;
      });
      if (inTitle && inArtist) total += 3;
      /* the query names the artist: songs BY them beat songs titled after them */
      if (primary(track) === words.join(" ")) total += 16;
      else if (words.every(function (w) { return hit(main, w); })) total += main.every(function (t) { return words.indexOf(t) >= 0; }) ? 10 : 4;
      /* exact title, or the query as a leading title prefix ("pink pony" → Pink Pony Club).
         Keep these tied so Apple's own order can prefer the well-known recording. */
      if (title.join(" ") === words.join(" ") || (words.length && title.length >= words.length && title.slice(0, words.length).join(" ") === words.join(" "))) total += 8;
      else if (inTitle && title.every(function (t) { return words.indexOf(t) >= 0 || (t.indexOf(last) === 0 && last.length > 1); })) total += 6;
      else if (inTitle && (" " + title.join(" ")).indexOf(" " + words.filter(function (w) { return !hit(main, w) || hit(title, w); }).join(" ")) === 0) total += 2;
      var text = lower(track.trackName + " " + track.artistName + " " + track.collectionName);
      if (unasked(junk, text)) total -= 8;
      if (unasked(variant, lower(String(track.trackName).replace(/^[^(\[-]*/, "")))) total -= 4;
      /* the artist Apple keeps returning for this query is the original */
      if ((pop[primary(track)] || 0) >= 6) total += 3;
      /* "future some more" / "some more future": artist part + title part, in either order */
      if (split && primary(track) === split.artist) {
        if (split.title.every(function (w) { return hit(title, w); })) total += 12;
        else if (!titleQuery && !split.paired) total += 10;
      }
      return total;
    }
    /* score first, then Apple's own relevance order (best position across storefronts) */
    function rank(tracks) { var seen = Object.create(null); return tracks.map(function (t, i) { return { t:t, s:score(t), p:t._mpPos == null ? 1e3 + i : t._mpPos }; }).sort(function (a, b) { return b.s - a.s || a.p - b.p; }).map(function (x) { return x.t; }).filter(function (t) { var k = songKey(t); if (seen[k]) return !1; seen[k] = 1; return !0; }); }
    function songKey(t) { return fold(t.trackName) + "|" + fold(t.artistName) + "|" + (t.trackExplicitness === "explicit" ? 1 : 0); }
    /* Canadian storefront first (dc), merged with the US catalog for songs the CA index ranks low or misses */
    function store(country) { return mpNPSearch(query, { signal:signal, country:country, limit:50 }).catch(function (error) { if (error.name === "AbortError") throw error; return null; }); }
    /* Deezer's relevance mapped to Apple tracks by our Worker (finds songs the iTunes index misses);
       any failure or timeout falls back to the iTunes CA+US search below */
    function deezer() {
      var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 4500);
      if (signal) signal.addEventListener("abort", function () { ac.abort(); });
      return fetch("https://api.misereperdue.com/api/music/search?q=" + encodeURIComponent(query), { signal:ac.signal })
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(function (data) { clearTimeout(to); return data && data.ok && Array.isArray(data.tracks) ? data.tracks.filter(function (t) { return t && t.trackId && t.trackName && t.artistName && t.trackViewUrl; }) : null; })
        .catch(function () { clearTimeout(to); return null; });
    }
    return Promise.all([store("ca"), store("us"), deezer()]).then(function (both) {
      var dz = both[2];
      /* one storefront failing still shows the other; both failing is a catalog error */
      if (!both[0] && !both[1] && !(dz && dz.length)) throw new Error("Catalog unavailable");
      both = [both[0] || [], both[1] || []];
      var byKey = Object.create(null), ids = Object.create(null), tracks = [];
      [both[0], both[1]].forEach(function (list, store) {
        list.forEach(function (t, i) {
          if (!t || !t.trackId) return;
          pop[primary(t)] = (pop[primary(t)] || 0) + 1;
          var pos = i + store * 0.5, key = songKey(t), had = byKey[key];
          if (had) { had._mpPos = Math.min(had._mpPos, pos); return; }
          if (ids[t.trackId]) return;
          ids[t.trackId] = 1; t._mpPos = pos; byKey[key] = t; tracks.push(t);
        });
      });
      if (dz && dz.length) {
        /* Merge Worker tracks into the same pool and re-rank everything so an exact
           iTunes title+artist can beat a sparse or wrong Worker lead (dc t554u). */
        dz.forEach(function (t, i) {
          if (!t || !t.trackId) return;
          t.artistName = String(t.artistName || "").replace(/^(Song|Album|Single|EP|Music Video|Playlist|Artist|Compilation)\s*[\u00b7\u2022\u2027\u2219.•.\-–—]\s*/i, "").replace(/\s+/g, " ").trim();
          pop[primary(t)] = (pop[primary(t)] || 0) + 1;
          var key = songKey(t), had = byKey[key];
          if (had) {
            had._mpPos = Math.min(had._mpPos, i * 0.25);
            if (!had.collectionName && t.collectionName) had.collectionName = t.collectionName;
            return;
          }
          if (ids[t.trackId]) return;
          ids[t.trackId] = 1; t._mpPos = i * 0.25; byKey[key] = t; tracks.push(t);
        });
      }
      /* split the query into an artist (a leading or trailing run of words that is exactly a returned
         artist's name) and a title (the rest), so either order and short names like "Future" work */
      for (var k = words.length - 1; k >= 1 && !split; k--) [words.slice(0, k), words.slice(words.length - k)].forEach(function (a, lead) {
        if (split) return;
        var name = a.join(" "), rest = lead ? words.slice(0, words.length - k) : words.slice(k),
          by = tracks.filter(function (t) { return primary(t) === name; });
        if (by.length) split = { artist:name, title:rest, id:by[0].artistId };
      });
      titleQuery = tracks.some(function (t) { var c = core(t).split(" "); return words.every(function (w) { return hit(c, w); }) && c.every(function (w) { return words.indexOf(w) >= 0; }); });
      var paired = split && tracks.some(function (t) { return primary(t) === split.artist && split.title.every(function (w) { return hit(core(t).split(" "), w); }); });
      /* the named artist's song isn't in Apple's plain search: ask for that artist's own top songs */
      var artistSongs = split && !paired && /^\d+$/.test(String(split.id || "")) ? (mpMusicArtists[split.id] || (mpMusicArtists[split.id] = fetch("https://itunes.apple.com/lookup?id=" + split.id + "&entity=song&country=ca&limit=200", { signal:signal })
        .then(function (response) { if (!response.ok) throw new Error("Catalog unavailable"); return response.json(); })
        .then(function (data) { return (data.results || []).filter(function (track) { return !!track.trackId; }); })
        .catch(function (error) { delete mpMusicArtists[split.id]; if (error.name === "AbortError") throw error; return []; }))).then(function (list) {
          return list.filter(function (t) { return !ids[t.trackId] && split.title.every(function (w) { return hit(core(t).split(" "), w); }); });
        }) : Promise.resolve([]);
      if (split) split.paired = paired;
      return artistSongs.then(function (found) {
      found.forEach(function (t) { ids[t.trackId] = 1; t._mpPos = 0; tracks.push(t); });
      /* a real title+artist match: every query word found and the whole title asked for */
      var exact = tracks.some(function (track) { var title = fold(track.trackName), text = title + " " + fold(track.artistName); return words.every(function (word) { return text.includes(word); }) && title.split(" ").every(function (w) { return words.indexOf(w) >= 0; }); });
      if (exact || words.length < 2) return rank(tracks);
      var albums = [];
      /* albums by the artist the query names come first (e.g. Blonde for "frank ocean nights") */
      var byArtist = rank(tracks).filter(function (t) { var a = fold(t.artistName); return words.some(function (w) { return a.split(" ").indexOf(w) >= 0; }); });
      byArtist.concat(rank(tracks)).forEach(function (track) { var id = String(track.collectionId || ""); if (/^\d+$/.test(id) && albums.indexOf(id) < 0 && albums.length < 2) albums.push(id); });
      return Promise.all(albums.map(function (id) {
        if (mpMusicAlbums[id]) return mpMusicAlbums[id];
        return fetch("https://itunes.apple.com/lookup?id=" + id + "&entity=song&country=ca&limit=200", { signal:signal })
          .then(function (response) { if (!response.ok) throw new Error("Catalog unavailable"); return response.json(); })
          .then(function (data) { return (mpMusicAlbums[id] = (data.results || []).filter(function (track) { return !!track.trackId; })); })
          .catch(function (error) { if (error.name === "AbortError") throw error; return []; });
      })).then(function (extra) { return rank(tracks.concat.apply(tracks, extra)); });
      });
    });
  }
  function mpMusicRemember(ref, result) {
    mpNPv[ref.key] = result;
    mpNP[ref.key] = Promise.resolve(result);
    try { localStorage.setItem("mp-music-v1:" + ref.key, JSON.stringify(result)); } catch (_) {}
    return result;
  }
  function mpMusicLookup(ref) {
    if (mpNP[ref.key]) return mpNP[ref.key];
    try {
      var cached = JSON.parse(localStorage.getItem("mp-music-v1:" + ref.key) || "null");
      if (cached && cached.title && cached.artist && mpMusicRef(cached.url)?.key === ref.key) return Promise.resolve(mpMusicRemember(ref, cached));
    } catch (_) {}
    return (mpNP[ref.key] = fetch("https://itunes.apple.com/lookup?id=" + ref.id + "&entity=song&country=" + ref.country)
      .then(function (response) { if (!response.ok) throw new Error("Catalog unavailable"); return response.json(); })
      .then(function (data) {
        var track = (data.results || []).find(function (track) { return String(track.trackId) === ref.id && track.trackName && track.artistName; });
        if (!track) { delete mpNP[ref.key]; return null; }
        var result = mpNPOut(track); result.url = ref.url;
        return mpMusicRemember(ref, result);
      }).catch(function () { delete mpNP[ref.key]; return null; }));
  }
  function mpNPPick(e, t) {
    var n = " " + mpNPq(t) + " ",
      a = null,
      r = -1;
    return (
      e.forEach(function (e) {
        var t = mpNPq(e.trackName),
          o = mpNPq(e.artistName),
          i = (t && n.indexOf(" " + t + " ") >= 0 ? 2 : 0) + (o && n.indexOf(" " + o + " ") >= 0 ? 3 : 0);
        i > r && ((r = i), (a = e));
      }),
      { r: a, s: r }
    );
  }
  function mpMusicTitle(title) {
    return String(title || "").replace(/\s*[([]\s*(?:feat(?:uring)?\.?|ft\.?)\s+[^)\]]*[)\]]/gi, "").replace(/\s+(?:[-–—]\s*)?(?:feat(?:uring)?\.?|ft\.?)\s+.+$/i, "").trim();
  }
  function mpNPOut(e, t) {
    return { title: t || e.trackName, artist: e.artistName, art: String(e.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/300x300bb."), url: t ? e.artistViewUrl || "" : e.trackViewUrl || "", preview: t ? "" : e.previewUrl || "" };
  }
  /* "+song" catalog search: the Worker's /api/music/search first (server-side, same results as the + Music picker),
     then iTunes from the browser if the Worker is unreachable or finds nothing. */
  function mpNPFind(q) {
    return E("/api/music/search?q=" + encodeURIComponent(q))
      .then(function (j) { var t = j && j.ok && Array.isArray(j.tracks) ? j.tracks : []; if (!t.length) throw new Error("empty"); return t; })
      .catch(function () { return mpNPSearch(q); });
  }
  function mpNPLookup(e) {
    if (mpNP[e]) return mpNP[e];
    var t = "mp-np4:" + e.toLowerCase();
    try {
      var n = JSON.parse(localStorage.getItem(t) || "null");
      /* a miss is only trusted for a day (it used to stick forever, so one failed lookup kept that "+song" plain) */
      if (n && (n.r || (n.at && Date.now() - n.at < 864e5))) return ((mpNPv[e] = n.r || null), (mpNP[e] = Promise.resolve(n.r || null)));
    } catch (e) {}
    return (mpNP[e] = mpNPFind(e)
      .then(function (t) {
        var n = mpNPPick(t, e);
        if (n.r && n.s >= 5) return mpNPOut(n.r);
        var nF = n.r && n.s >= 2 ? mpNPOut(n.r) : null;
        /* not on iTunes: MusicBrainz + Cover Art Archive, exact title + artist only */
        return fetch("https://musicbrainz.org/ws/2/recording?fmt=json&limit=15&query=" + encodeURIComponent(e))
          .then(function (e) {
            return e.json();
          })
          .then(function (t) {
            var n = ((t && t.recordings) || []).map(function (e) {
                return { trackName: e.title, artistName: (e["artist-credit"] || []).map(function (e) { return e.name + (e.joinphrase || ""); }).join("") || "", rel: (e.releases || []).map(function (e) { return e.id; }) };
              }),
              a = mpNPPick(n, e);
            return a.r && a.s >= 5
              ? {
                  title: a.r.trackName,
                  artist: a.r.artistName,
                  arts: a.r.rel.slice(0, 4).filter(function (e) { return /^[0-9a-f-]{36}$/.test(e); }).map(function (e) { return "https://coverartarchive.org/release/" + e + "/front-250"; }),
                  url: "https://music.apple.com/search?term=" + encodeURIComponent(a.r.artistName + " " + a.r.trackName),
                }
              : null;
          })
          .catch(function () {
            return null;
          })
          .then(function (t) {
            return t || mpNPArtist(e, nF);
          });
      })
      .then(function (n) {
        return n && (n.art || (n.arts && n.arts.length)) ? n : mpNPDz(e, n);
      })
      .then(function (n) {
        mpNPv[e] = n;
        try {
          localStorage.setItem(t, JSON.stringify({ r: n, at: Date.now() }));
        } catch (e) {}
        return n;
      })
      .catch(function () {
        return (delete mpNP[e], null);
      }));
  }
  /* Deezer fallback (same-origin proxy, functions/np-search.js): many indie
     tracks (e.g. Lil Speedy "Pain") are on Deezer but not Apple Music. */
  function mpNPDz(e, n) {
    return fetch("/np-search?q=" + encodeURIComponent(e))
      .then(function (e) {
        return e.ok ? e.json() : [];
      })
      .then(function (t) {
        var a = mpNPPick(t || [], e);
        if (a.r && a.s >= 5 && a.r.art)
          return { title: a.r.trackName, artist: a.r.artistName, art: a.r.art, url: (n && n.url) || "https://music.apple.com/search?term=" + encodeURIComponent(a.r.artistName + " " + a.r.trackName) };
        if (n && a.r && a.r.art && mpNPq(a.r.artistName) === mpNPq(n.artist)) n.art = a.r.art;
        return n;
      })
      .catch(function () {
        return n;
      });
  }
  /* Cover gradient (per dc): 3 vibrant colours from a 24px canvas sample, cached per cover. */
  var mpNPgc = Object.create(null);
  window.mpNPGrad = function (u, cb) { return mpNPGrad(u, cb); };
  function mpNPGrad(u, cb) {
    var k = "mp-npg:" + u;
    if (mpNPgc[u]) return cb(mpNPgc[u]);
    try {
      var c0 = localStorage.getItem(k);
      if (c0) return cb((mpNPgc[u] = c0));
    } catch (e) {}
    var im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = function () {
      try {
        var S = 24, cv = document.createElement("canvas");
        cv.width = cv.height = S;
        var x = cv.getContext("2d", { willReadFrequently: !0 });
        x.drawImage(im, 0, 0, S, S);
        var d = x.getImageData(0, 0, S, S).data, bk = {};
        for (var i = 0; i < d.length; i += 4) {
          var r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, l = (mx + mn) / 510;
          var key = (r >> 5) + "," + (g >> 5) + "," + (b >> 5), w = 0.25 + sat * 2 * (1 - Math.abs(l - 0.5));
          (bk[key] || (bk[key] = { n: 0, r: 0, g: 0, b: 0 }), (bk[key].n += w), (bk[key].r += r * w), (bk[key].g += g * w), (bk[key].b += b * w));
        }
        var L = Object.keys(bk).map(function (k) { var o = bk[k]; return [o.r / o.n, o.g / o.n, o.b / o.n, o.n]; }).sort(function (a, b) { return b[3] - a[3]; }), P = [];
        L.forEach(function (c) {
          P.length < 3 && P.every(function (p) { return Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) > 90; }) && P.push(c);
        });
        for (; P.length < 3; ) P.push(P[0] || [70, 80, 110]);
        var f = function (c) { var m = Math.max(c[0], c[1], c[2]), s = m > 200 ? 200 / m : m < 115 && m ? 115 / m : 1; return "rgb(" + c.slice(0, 3).map(function (v) { return Math.round(v * s); }).join(",") + ")"; };
        var gr = "radial-gradient(120% 140% at 0% 0%," + f(P[0]) + " 0%,transparent 65%),radial-gradient(120% 140% at 100% 100%," + f(P[2]) + " 0%,transparent 70%),linear-gradient(135deg," + f(P[0]) + "," + f(P[1]) + " 55%," + f(P[2]) + ")";
        mpNPgc[u] = gr;
        try { localStorage.setItem(k, gr); } catch (e) {}
        cb(gr);
      } catch (e) {
        cb("");
      }
    };
    im.onerror = function () { cb(""); };
    im.src = u;
  }
  function mpNPArtist(e, nF) {
    var a = e.split(/\s+/);
    {
        /* forgiving: find the artist from the first words, then match the song
           from the rest; if the song isn't in Apple's catalog keep the typed title */
        var r = [];
        for (var o = Math.min(3, a.length - 1); o >= 1; o--) r.push(o);
        return (function t(n) {
          if (!r.length) return n && n.s >= 3 ? n : null;
          var o = r.shift(),
            i = a.slice(0, o).join(" "),
            c = a.slice(o).join(" ");
          return mpNPSearch(i + " " + c.split(" ")[0]).then(function (a) {
            return mpNPSearch(i).then(function (r) {
              var o = a.concat(r),
                l = mpNPPick(o, e);
              if (l.r && l.s >= 5) return mpNPOut(l.r);
              var d = o.filter(function (e) {
                return mpNPq(e.artistName) === mpNPq(i) || (" " + mpNPq(e.artistName) + " ").indexOf(" " + mpNPq(i) + " ") >= 0;
              })[0];
              return d
                ? { s: 3, v: { title: c.replace(/(^|\s)\p{L}/gu, function (e) { return e.toUpperCase(); }), artist: d.artistName, art: "", url: d.artistViewUrl || "" } }
                : t(n);
            });
          });
        })(null).then(function (e) {
          return e && e.v ? e.v : e && e.title ? e : nF;
        });
    }
  }
  /* Globe post embeds (per dc): compact one-row card for misereperdue.com/t/<id> or /#globe/<id>.
     Data from the public GET /api/forum/thread/<id>?limit=1, cached per id. */
  var mpGeCache = Object.create(null);
  var MP_GE_RE = /(?:https?:\/\/)?(?:www\.)?misereperdue\.com\/+(?:t\/|#\/?globe\/|globe(?:\.html)?(?:\/|#\/?(?:globe\/)?|\?(?:[^\s#]*&)?(?:t|id|thread)=))(t\d+)\b[^\s<>"']*/i;
  function mpGeAgo(ts) {
    var d = Math.max(0, (Date.now() - ts) / 1000);
    return d < 60 ? "now" : d < 3600 ? Math.floor(d / 60) + "m" : d < 86400 ? Math.floor(d / 3600) + "h" : d < 604800 ? Math.floor(d / 86400) + "d" : new Date(ts).toLocaleDateString(void 0, { month: "short", day: "numeric" });
  }
  function mpToast(t) { try { window.mpHide && mpHide.toast ? mpHide.toast(t) : alert(t); } catch (_) {} }
  /* VIP = member badge or owner (per dc). Owner always counts. */
  /* Display-only lowercase usernames (per dc). Does not rename accounts. */
  function mpName(u) {
    return String(u == null ? "" : u).replace(/^@+/, "").toLowerCase();
  }
  function mpAt(u) {
    var n = mpName(u);
    return n ? "@" + n : "";
  }
  try {
    window.mpName = mpName;
    window.mpAt = mpAt;
  } catch (_) {}

  function mpIsVip() { return !!(s && (s.member || s.owner)); }

  /* Globe embed composer preview (per dc): FLIP from tapped row into the
     message-bar slot (same radius/height/width as .chat-inputbar). X occupies
     the + slot; Send occupies the send slot. */
  var mpGpPickEpoch = 0, mpGpKeyboardPickUntil = 0;
  document.addEventListener('pointerdown',function(event){var active=document.activeElement;if(event.target.closest&&event.target.closest('.chat-music-track,.chat-gp-row')&&active&&/^(INPUT|TEXTAREA)$/.test(active.tagName))mpGpKeyboardPickUntil=performance.now()+600;},true);
  var mpGpDraft = null, mpGpBusy = !1, mpGpFlyer = null, mpGpAnim = null, mpGpResize = null;
  function mpGpReduced() {
    return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function mpGpThumbUrl(thumb) {
    if (!thumb) return "";
    if (/^(https?:|\/|data:)/i.test(thumb)) return thumb;
    if (/^[A-Za-z0-9_-]+$/.test(thumb)) return e + "/api/media/" + thumb;
    return "";
  }
  function mpGpMeasure() {
    var row = document.querySelector("#chat .chat-inputrow");
    var plus = row && row.querySelector(".chat-plus");
    var bar = row && row.querySelector(".chat-inputbar");
    var send = bar && bar.querySelector(".chat-send");
    if (!row || !bar) return null;
    var bcs = getComputedStyle(bar);
    return {
      row: row,
      plus: plus,
      bar: bar,
      send: send,
      rowR: row.getBoundingClientRect(),
      plusR: plus ? plus.getBoundingClientRect() : null,
      barR: bar.getBoundingClientRect(),
      sendR: send ? send.getBoundingClientRect() : null,
      radius: bcs.borderRadius,
      height: bar.offsetHeight,
      padL: bcs.paddingLeft,
      padR: bcs.paddingRight,
      padT: bcs.paddingTop,
      padB: bcs.paddingBottom,
      gap: getComputedStyle(row).gap || "8px",
    };
  }
  function mpGpKillFlyer() {
    if (mpGpAnim) {
      try { mpGpAnim.cancel(); } catch (_) {}
      mpGpAnim = null;
    }
    if (mpGpFlyer && mpGpFlyer.parentNode) mpGpFlyer.parentNode.removeChild(mpGpFlyer);
    mpGpFlyer = null;
  }
  function mpGpUnbindResize() {
    if (!mpGpResize) return;
    window.removeEventListener("resize", mpGpResize);
    window.visualViewport && window.visualViewport.removeEventListener("resize", mpGpResize);
    mpGpResize = null;
  }
  function mpGpApplyBarMetrics(card, m) {
    if (!card || !m) return;
    card.style.height = m.height + "px";
    card.style.borderRadius = m.radius;
    card.style.boxSizing = "border-box";
    if (m.padL) card.style.paddingLeft = m.padL;
    if (m.padR) card.style.paddingRight = m.padR;
    if (m.padT) card.style.paddingTop = m.padT;
    if (m.padB) card.style.paddingBottom = m.padB;
  }
  function mpGpBuildCard(t) {
    var card = document.createElement("div");
    card.className = "chat-gp-prev-card" + (t.kind === "music" ? " is-music" : "");
    card.setAttribute("aria-hidden", "true");
    card.innerHTML =
      '<span class="chat-gp-prev-pic"></span>' +
      '<span class="chat-gp-prev-tx">' +
        '<span class="chat-gp-prev-who"></span>' +
        '<span class="chat-gp-prev-title"></span>' +
      '</span>';
    card.querySelector(".chat-gp-prev-who").textContent =
      (t.kind === "music" ? t.artist : mpAt(t.author || "unknown")) + (t.createdAt ? " · " + mpGeAgo(t.createdAt) : "");
    card.querySelector(".chat-gp-prev-title").textContent = t.kind === "music" ? mpMusicTitle(t.title) : t.title || t.excerpt || "Globe post";
    var pic = card.querySelector(".chat-gp-prev-pic");
    var srcThumb = mpGpThumbUrl(t.thumb);
    if (srcThumb) {
      var im = document.createElement("img");
      im.alt = "";
      im.draggable = !1;
      im.src = srcThumb;
      im.onerror = function () { im.remove(); pic.classList.add("is-glyph"); pic.textContent = (t.title || "G").replace(/[^A-Za-z0-9\u00C0-\u024F]+/g, " ").trim().charAt(0).toUpperCase() || "G"; };
      pic.appendChild(im);
    } else {
      try {
        var av = J(t.author, t.authorAvatar, "xs", t.hasAvatarImg ? t.avatarV : void 0);
        if (av) { pic.appendChild(av); pic.classList.add("is-av"); }
        else {
          pic.classList.add("is-glyph");
          var letters = String(t.title || "G").replace(/[^A-Za-z0-9\u00C0-\u024F]+/g, " ").trim();
          pic.textContent = (letters ? letters.charAt(0) : "G").toUpperCase();
        }
      } catch (_) {
        pic.classList.add("is-glyph");
        pic.textContent = "G";
      }
    }
    return card;
  }
  function mpGpClearPreview(opts) {
    opts = opts || {};
    mpGpPickEpoch++;
    mpGpBusy = !1;
    mpGpDraft = null;
    mpGpKillFlyer();
    mpGpUnbindResize();
    var row = document.querySelector("#chat .chat-inputrow");
    if (!row) return;
    row.classList.remove("is-gp-prev", "is-gp-prev-pending", "is-gp-sending");
    var p = row.querySelector(".chat-gp-prev");
    if (!p) return;
    if (opts.instant || mpGpReduced()) { p.remove(); return; }
    p.classList.remove("is-in");
    p.classList.add("is-out");
    setTimeout(function () { p.parentNode && p.remove(); }, 240);
  }
  function mpGpMountSettled(t, m) {
    var row = m.row;
    var existing = row.querySelector(".chat-gp-prev");
    existing && existing.remove();
    var prev = document.createElement("div");
    prev.className = "chat-gp-prev is-in";
    prev.setAttribute("role", "group");
    prev.setAttribute("aria-label", t.kind === "music" ? "Music preview" : "Globe post preview");
    var x = document.createElement("button");
    x.type = "button";
    x.className = "chat-gp-prev-x";
    x.setAttribute("aria-label", "Cancel");
    x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg>';
    if (m.plus) {
      x.style.width = m.plus.offsetWidth + "px";
      x.style.height = m.plus.offsetHeight + "px";
    }
    var card = mpGpBuildCard(t);
    card.removeAttribute("aria-hidden");
    mpGpApplyBarMetrics(card, m);
    var snd = document.createElement("button");
    snd.type = "button";
    snd.className = "chat-send chat-gp-prev-send";
    snd.setAttribute("aria-label", t.kind === "music" ? "Send song" : "Send");
    snd.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5.5V19"/><path d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11"/></svg>';
    /* Send lives inside the pill (same as the real composer). */
    card.appendChild(snd);
    prev.appendChild(x);
    prev.appendChild(card);
    x.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (mpGpBusy) return;
      window.haptic && window.haptic(8);
      mpGpClearPreview();
    });
    function doSend(ev) {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      if (mpGpBusy || !mpGpDraft) return;
      if (mpGpDraft.kind === "music") {
        var songDraft = mpGpDraft, songPublic = !mpPM.to;
        mpGpBusy = true; snd.disabled = true; row.classList.add("is-gp-sending");
        if (!songDraft.cid) songDraft.cid = "music-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2,8);
        E("/api/send", {method:"POST",body:{text:songDraft.url,cid:songDraft.cid,to:mpPM.to || void 0}}).then(function(response){
          if (!response || !response.ok) throw new Error(response && response.error || "Couldn’t send. Try again.");
          if (response.message) Fe(response.message);
          if (typeof response.points === "number") te(response.points);
          songPublic && mpListenFromSong(songDraft.url);
          Ne(true); if (mpGpDraft === songDraft) mpGpClearPreview();
        }).catch(function(error){if(mpGpDraft!==songDraft)return;mpGpBusy=false;snd.disabled=false;row.classList.remove("is-gp-sending");mpToast(error.message);});
        return;
      }
      var inp = document.querySelector("#chat .chat-inputbar textarea");
      var realSend = document.querySelector("#chat .chat-inputbar .chat-send");
      if (!inp || !realSend) return;
      var url = "https://misereperdue.com/t/" + mpGpDraft.id;
      var draft = mpGpDraft;
      mpGpBusy = !0;
      row.classList.add("is-gp-sending");
      inp.value = url;
      try { inp.dispatchEvent(new Event("input", { bubbles: !0 })); } catch (_) {}
      window.haptic && window.haptic(15);
      /* Quick send: fade preview, restore bar, fire real send. On failure, restore preview. */
      var red = mpGpReduced();
      function fire() {
        mpGpDraft = null;
        row.classList.remove("is-gp-prev", "is-gp-prev-pending", "is-gp-sending");
        prev.remove();
        mpGpUnbindResize();
        mpGpBusy = !1;
        try { realSend.click(); } catch (_) {}
      }
      if (red) return fire();
      prev.classList.add("is-sending");
      setTimeout(fire, 180);
      /* If the toast/error path fires soon after, re-offer the draft. */
      setTimeout(function () {
        try {
          var err = document.querySelector(".mp-toast, .chat-attach-err");
          if (err && /couldn|fail|try again|connection/i.test(err.textContent || "")) {
            mpGpShowPreview(draft, null);
          }
        } catch (_) {}
      }, 900);
    }
    snd.addEventListener("click", doSend);
    /* Use click only — touchstart+click double-fired send on some WebKit builds. */
    row.appendChild(prev);
    row.classList.add("is-gp-prev");
    mpGpResize = function () {
      if (!mpGpDraft) return;
      var nm = mpGpMeasure();
      nm && mpGpApplyBarMetrics(card, nm);
    };
    window.addEventListener("resize", mpGpResize);
    window.visualViewport && window.visualViewport.addEventListener("resize", mpGpResize);
  }
  function mpGpShowPreview(t, fromRect, keyboardSettled, opts) {
    if (!t || !t.id) return;
    if (mpGpDraft && mpGpDraft.id === t.id && document.querySelector("#chat .chat-gp-prev")) return;
    var pickEpoch=++mpGpPickEpoch,active=document.activeElement;
    if(!keyboardSettled && window.visualViewport && matchMedia('(pointer:coarse)').matches && (performance.now()<mpGpKeyboardPickUntil || (active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) || visualViewport.height<innerHeight-90)){
      if(active&&active.blur)active.blur();setTimeout(function(){if(pickEpoch===mpGpPickEpoch && document.querySelector('#journal.on'))mpGpShowPreview(t,fromRect,true,opts);},300);return;
    }
    /* Detach handlers before kill so cancel doesn't clobber the new draft. */
    if (mpGpAnim) {
      try { mpGpAnim.onfinish = null; mpGpAnim.oncancel = null; } catch (_) {}
    }
    mpGpKillFlyer();
    /* Blur keyboard so the bar is in its resting rect. */
    try {
      var ae = document.activeElement;
      ae && ae.blur && ae.blur();
    } catch (_) {}
    var m = mpGpMeasure();
    if (!m) { mpGpBusy = !1; return; }
    mpGpClearPreview({ instant: !0 });
    mpGpDraft = {
      id: t.id,
      kind:t.kind, url:t.url, artist:t.artist, song:t.song, cid:t.cid,
      title: t.title || "",
      author: t.author || "",
      authorAvatar: t.authorAvatar,
      hasAvatarImg: t.hasAvatarImg,
      avatarV: t.avatarV,
      thumb: t.thumb || "",
      createdAt: t.createdAt || 0,
      excerpt: t.excerpt || "",
    };
    var red = mpGpReduced();
    var dest = m.barR;
    if (red || !fromRect || !dest.width) {
      mpGpMountSettled(mpGpDraft, m);
      return;
    }
    mpGpBusy = !0;
    /* FLIP flyer: place at DESTINATION size, invert with transform only (GPU). */
    var flyer = document.createElement("div");
    flyer.className = "chat-gp-flyer";
    flyer.setAttribute("aria-hidden", "true");
    var flyerCard = mpGpBuildCard(mpGpDraft);
    flyer.appendChild(flyerCard);
    document.body.appendChild(flyer);
    mpGpFlyer = flyer;
    var x0 = fromRect.left, y0 = fromRect.top, w0 = Math.max(1, fromRect.width), h0 = Math.max(1, fromRect.height);
    var x1 = dest.left, y1 = dest.top, w1 = Math.max(1, dest.width), h1 = Math.max(1, dest.height);
    var r1 = (parseFloat(m.radius) || (h1 / 2));
    flyer.style.left = x1 + "px";
    flyer.style.top = y1 + "px";
    flyer.style.width = w1 + "px";
    flyer.style.height = h1 + "px";
    flyer.style.borderRadius = r1 + "px";
    flyer.style.transformOrigin = "top left";
    flyer.style.zIndex = "2147483000";
    flyer.style.pointerEvents = "none";
    flyer.style.overflow = "hidden";
    flyerCard.style.width = "100%";
    flyerCard.style.height = "100%";
    flyerCard.style.borderRadius = "inherit";
    mpGpApplyBarMetrics(flyerCard,m);flyerCard.style.height='100%';
    var ghostSend=document.createElement('span');ghostSend.className='chat-send chat-gp-prev-send';ghostSend.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5.5V19"/><path d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11"/></svg>';flyerCard.appendChild(ghostSend);

    /* From a pill (Globe "Discuss", per dc): the pill itself lifts off, stretches into the card's shape and
       crossfades into it, so the button visibly becomes the embed. */
    var face = opts && opts.face, dur = face ? 560 : 360;
    if (face) {
      face.removeAttribute("id"); face.setAttribute("aria-hidden", "true"); face.tabIndex = -1;
      face.style.cssText = "position:absolute;inset:0;width:100%;height:100%;margin:0;box-sizing:border-box;border-radius:inherit;display:flex;align-items:center;justify-content:center;z-index:3;pointer-events:none;transform:none;white-space:nowrap";
      flyer.appendChild(face);
      face.animate([{ opacity: 1 }, { opacity: 1, offset: .18 }, { opacity: 0, offset: .55 }, { opacity: 0 }], { duration: dur, fill: "forwards" });
      flyerCard.animate([{ opacity: 0 }, { opacity: 0, offset: .25 }, { opacity: 1, offset: .7 }, { opacity: 1 }], { duration: dur, fill: "forwards" });
    }
    // Animate the container geometry; never stretch text or cover artwork.
    var anim = flyer.animate(face ? [
      {left:x0+'px',top:y0+'px',width:w0+'px',height:h0+'px',borderRadius:(h0/2)+'px',boxShadow:'0 0 0 rgba(0,0,0,0)'},
      {left:(x0-4)+'px',top:(y0-6)+'px',width:(w0+8)+'px',height:(h0+4)+'px',borderRadius:((h0+4)/2)+'px',boxShadow:'0 14px 30px rgba(0,0,0,.35)',offset:.16},
      {left:x1+'px',top:y1+'px',width:w1+'px',height:h1+'px',borderRadius:r1+'px',boxShadow:'0 6px 18px rgba(0,0,0,.18)'}
    ] : [
      {left:x0+'px',top:y0+'px',width:w0+'px',height:h0+'px',borderRadius:'14px',opacity:.9},
      {left:x1+'px',top:y1+'px',width:w1+'px',height:h1+'px',borderRadius:r1+'px',opacity:1}
    ],{duration:dur,easing:face?'cubic-bezier(.3,.7,.1,1)':'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
    mpGpAnim = anim;
    m.row.classList.add("is-gp-prev-pending");
    function finish(ok) {
      mpGpAnim = null;
      m.row.classList.remove("is-gp-prev-pending");
      mpGpKillFlyer();
      mpGpBusy = !1;
      if (!ok) {
        /* Cancelled mid-flight (route change, + reopen, etc.): drop draft, restore bar. */
        if (mpGpDraft) { mpGpDraft = null; }
        return;
      }
      if (!mpGpDraft) return;
      var m2 = mpGpMeasure() || m;
      mpGpMountSettled(mpGpDraft, m2);
    }
    anim.onfinish = function () { finish(!0); };
    anim.oncancel = function () { finish(!1); };
  }
  try {
    window.MPChat = window.MPChat || {};
    window.MPChat.clearGlobePreview = function () { mpGpClearPreview({ instant: !0 }); };
    /* per dc (t645u): Globe thread "Discuss" pill: open Chat with that thread attached to the composer (sends as /t/<id>, which chat renders as a Globe embed) */
    window.MPChat.discussThread = function (t) {
      if (!t || !t.id) return;
      if (!window.MPAuthUser && !(window.MPChat.getMe && window.MPChat.getMe())) {
        if (window.MPOpenSignUp) MPOpenSignUp();
        else if (window.MPNav && MPNav.show) MPNav.show("journal");
        else location.hash = "#chat";
        return;
      }
      /* the Discuss pill flies into the composer and becomes the embed (per dc) */
      var pill = document.querySelector("#forum.on #forum-discuss"), from = null, face = null;
      if (pill && pill.getClientRects().length && !mpGpReduced()) {
        var pr = pill.getBoundingClientRect();
        if (pr.bottom > 0 && pr.top < innerHeight) { from = { left: pr.left, top: pr.top, width: pr.width, height: pr.height }; face = pill.cloneNode(true); }
      }
      if (!document.querySelector("#journal.on")) {
        if (window.MPNav && MPNav.show) MPNav.show("journal");
        else location.hash = "#chat";
      }
      window.MPDM?.open("room");
      var n = 0;
      (function tryIt() {
        var m = document.querySelector("#journal.on") && mpGpMeasure();
        if (m && m.barR.width && !mpGpBusy) return mpGpShowPreview(t, from, false, face ? { face: face } : null);
        if (++n < 40) setTimeout(tryIt, 100);
      })();
    };
  } catch (_) {}

  /* + menu morph (per dc): the small glass menu grows into a Globe post picker or a poll composer. */
  var mpGpCache = null, mpGpAt = 0;
  /* dc: the chat must not scroll behind the + menu or any of its panels (Music, misery fm, Polls,
     Globe). iOS PWA safe: no overflow/position tricks on the page (they jump on iOS); instead touch,
     wheel and key scrolling outside the panel is cancelled, scroll chaining out of the panel's own
     scrollers is stopped at their edges, any stray page scroll is pinned back, and the position is
     restored on close (or the bottom kept, if the chat was at the bottom when the menu opened). */
  var mpLock = null;
  function mpCanScroll(el, dx, dy, root) {
    var hz = Math.abs(dx) > Math.abs(dy);
    for (; el && el.nodeType === 1; el = el.parentElement) {
      var cs = getComputedStyle(el);
      if (hz) { if (/auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && (dx < 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 0)) return !0; }
      else if (/auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && (dy < 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return !0;
      if (el === root) break;
    }
    return !1;
  }
  function mpScrollLock(m) {
    if (mpLock) { mpLock.m = m; return; }
    var de = document.documentElement, L = { m: m, y: window.scrollY, x0: 0, y0: 0 };
    L.end = L.y + window.innerHeight >= de.scrollHeight - 8;
    function inPanel(t) { return L.m && t && t.nodeType === 1 && L.m.contains(t); }
    function typing() { var a = document.activeElement; return inPanel(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "range"; }
    function st(e) { var t = e.touches && e.touches[0]; if (t) { L.x0 = t.clientX; L.y0 = t.clientY; } }
    function mv(e) {
      if (!e.touches || e.touches.length !== 1) return;
      var t = e.touches[0], dx = t.clientX - L.x0, dy = t.clientY - L.y0, tg = e.target;
      if (inPanel(tg)) {
        if (tg.closest('input[type="range"], textarea, .fm-drag')) return;
        if (mpCanScroll(tg, dx, dy, L.m)) { L.x0 = t.clientX; L.y0 = t.clientY; return; }
      }
      e.cancelable && e.preventDefault();
    }
    function wh(e) { if (inPanel(e.target) && mpCanScroll(e.target, -e.deltaX, -e.deltaY, L.m)) return; e.cancelable && e.preventDefault(); }
    function ky(e) {
      if (!/^( |PageUp|PageDown|Home|End|ArrowUp|ArrowDown|Spacebar)$/.test(e.key)) return;
      var t = e.target; if (inPanel(t) || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)))) return;
      e.preventDefault();
    }
    function sc() { if (!typing() && Math.abs(window.scrollY - L.y) > 1) window.scrollTo(0, L.y); }
    // typing lets the page drift (iOS reveals the field); once focus leaves the field, put the page back
    function fo() { setTimeout(function () { if (mpLock === L) sc(); }, 0); }
    document.addEventListener("touchstart", st, { passive: !0, capture: !0 });
    document.addEventListener("focusout", fo, !0);
    document.addEventListener("touchmove", mv, { passive: !1, capture: !0 });
    document.addEventListener("wheel", wh, { passive: !1, capture: !0 });
    document.addEventListener("keydown", ky, !0);
    window.addEventListener("scroll", sc, { passive: !0 });
    de.classList.add("mp-noscroll");
    L.off = function () {
      document.removeEventListener("touchstart", st, { passive: !0, capture: !0 });
      document.removeEventListener("touchmove", mv, { passive: !1, capture: !0 });
      document.removeEventListener("wheel", wh, { passive: !1, capture: !0 });
      document.removeEventListener("keydown", ky, !0);
      window.removeEventListener("scroll", sc, { passive: !0 });
      document.removeEventListener("focusout", fo, !0);
      de.classList.remove("mp-noscroll");
    };
    mpLock = L;
  }
  function mpScrollUnlock() {
    if (!mpLock) return;
    var L = mpLock, de = document.documentElement; mpLock = null; L.off();
    var y = L.end ? de.scrollHeight : L.y;
    if (Math.abs(window.scrollY - y) > 1) { try { window.scrollTo({ top: y, behavior: "instant" }); } catch (_) { window.scrollTo(0, y); } }
  }
  window.mpScrollLockState = function () { return mpLock ? { y: mpLock.y, end: mpLock.end } : null; };
  function mpMorph(m, kind, close) {
    mpGpClearPreview();
    var r0 = m.getBoundingClientRect(), row = m.parentNode, red = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var back = function () {
      if (typeof m._rebuildPlus === "function") {
        if (m._dispose) { try { m._dispose(); } catch (e) {} m._dispose = null; }
        var rBig = m.getBoundingClientRect();
        m.classList.remove("chat-pbig", "chat-pbig-poll", "chat-pbig-music", "chat-pbig-fm", "chat-pbig-globe", "chat-pbig-gif");
        m.style.height = ""; m.style.width = ""; m.style.maxHeight = ""; m.style.bottom = ""; m.style.transformOrigin = "";
        m.setAttribute("role", "menu"); m.removeAttribute("aria-label");
        m._rebuildPlus();
        if (!red) {
          var rSmall = m.getBoundingClientRect(), easeB = window.MP_EASE || "cubic-bezier(.32,.72,0,1)";
          m.style.transformOrigin = "0 100%";
          m.animate([{ width: rBig.width + "px", height: rBig.height + "px" }, { width: rSmall.width + "px", height: rSmall.height + "px" }], { duration: 440, easing: easeB });
          [].forEach.call(m.children, function (c) { c.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 70, fill: "backwards", easing: easeB }); });
        }
        return;
      }
      close(); setTimeout(function () { var g = row.querySelector(".chat-plus"); g && g.click(); }, 200);
    };
    m.classList.add("chat-pbig", kind === "poll" ? "chat-pbig-poll" : kind === "music" ? "chat-pbig-music" : kind === "fm" ? "chat-pbig-fm" : kind === "gif" ? "chat-pbig-gif" : "chat-pbig-globe");
    var hd = '<div class="chat-pbig-hd"><button type="button" class="chat-pbig-btn" data-x="back" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6C15 6 9.00001 10.4189 9 12C8.99999 13.5812 15 18 15 18"/></svg></button><b>' + (kind === "poll" ? "New poll" : kind === "gif" ? "GIFs" : kind === "fm" ? "misery fm" : kind === "music" ? '<span class="chat-music-heading">Music</span>' : "Globe") + '</b><button type="button" class="chat-pbig-btn" data-x="close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg></button></div>';
    // misery fm renders its own body and the same header (Back, logo, Close) into the morphed menu
    if (kind === "fm") { m.innerHTML = ""; MPFM.mount(m, { back: back, close: close }); }
    else m.innerHTML = hd + (kind === "poll" ? mpPollForm() : kind === "gif" ? mpGifForm() : kind === "music" ? mpMusicForm() : '<input class="chat-gp-q" type="search" placeholder="Search Globe posts" enterkeyhint="search" autocomplete="off"><div class="chat-gp-tabs glassbar" role="tablist" aria-label="Sort Globe posts"><span class="seg" aria-hidden="true"></span><button type="button" role="tab" data-s="active" class="is-on" aria-label="Active" title="Active" aria-selected="true"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="scale"><path d="M18.9658 10.8353C18.7328 14.4081 15.9006 17.2541 12.345 17.4883C11.7388 17.5282 11.1193 17.5805 10.5 17.5805C9.14461 17.5805 7.90858 17.4648 6.62862 16.9818C6.62862 16.9818 5.02692 18.2187 3.44468 17.9659C3.11357 17.913 2.94802 17.8866 2.85077 17.6928C2.75353 17.499 2.8567 17.3065 3.06304 16.9215C3.41069 16.2728 3.63411 15.6204 3.53064 14.9104C3.47647 14.5386 3.27868 14.2087 3.08497 13.8855L3.07549 13.8697C2.53241 12.9634 2.10593 11.9349 2.0342 10.8353C1.9886 10.1361 1.9886 9.41202 2.0342 8.71284C2.26725 5.13999 5.09943 2.29404 8.65499 2.05986C9.86553 1.98013 11.132 1.97997 12.345 2.05986C15.9006 2.29404 18.7328 5.13999 18.9658 8.71284C19.0114 9.41202 19.0114 10.1361 18.9658 10.8353Z"/><path d="M10.5306 20.5635C11.3773 21.1464 12.3875 21.5132 13.4806 21.5842C13.9798 21.6166 14.49 21.6591 15 21.6591C16.1162 21.6591 17.1341 21.5652 18.1882 21.1727C18.1882 21.1727 19.5072 22.1777 20.8103 21.9723C21.0829 21.9293 21.2193 21.9078 21.2994 21.7503C21.3794 21.5929 21.2945 21.4365 21.1246 21.1237C20.8383 20.5966 20.6543 20.0666 20.7395 19.4897C20.7841 19.1876 20.947 18.9195 21.1065 18.6569L21.1143 18.6441C21.5615 17.9077 21.9128 17.0721 21.9718 16.1786C22.0094 15.6105 22.0094 15.0222 21.9718 14.4542C21.9365 13.9192 21.8284 13.4042 21.6573 12.9189"/><path d="M7.7373 12.1062H13.2623M7.7373 7.89527H10.7123"/></svg></button><button type="button" role="tab" data-s="new" aria-label="Recent" title="Recent" aria-selected="false"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="rotate"><circle cx="12" cy="12" r="10"/><path d="M12 8V12L14 14"/></svg></button><button type="button" role="tab" data-s="pop" aria-label="Popular" title="Popular" aria-selected="false"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="float"><path d="M20 13V8H15"/><path d="M20 8L15 13C14.1174 13.8826 13.6762 14.3238 13.1346 14.3726C13.045 14.3807 12.955 14.3807 12.8654 14.3726C12.3238 14.3238 11.8826 13.8826 11 13C10.1174 12.1174 9.67615 11.6762 9.13457 11.6274C9.04504 11.6193 8.95496 11.6193 8.86543 11.6274C8.32385 11.6762 7.88256 12.1174 7 13L4 16"/></svg></button></div><div class="chat-gp-list" role="listbox"><div class="chat-gp-empty">Loading…</div></div>');
    if (kind !== "fm") {
      m.querySelector('[data-x="back"]').addEventListener("click", function (e) { e.stopPropagation(); back(); });
      m.querySelector('[data-x="close"]').addEventListener("click", function (e) { e.stopPropagation(); close(); });
    }
    if (!red) {
      var r1 = m.getBoundingClientRect();
      m.style.transformOrigin = "0 100%";
      var ease = window.MP_EASE || "cubic-bezier(.32,.72,0,1)";
      m.animate([{ width:r0.width + "px", height:r0.height + "px" }, { width:r1.width + "px", height:r1.height + "px" }], { duration:440, easing:ease });
      [].forEach.call(m.children, function (c) { c.animate([{ opacity:0, transform:"translateY(6px)" }, { opacity:1, transform:"none" }], { duration:320, delay:70, fill:"backwards", easing:ease }); });
    }
    function afterOpen(fn) { red ? fn() : setTimeout(fn, 40); }
    if (kind === "music") { m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Share music"); afterOpen(function () { if (m.isConnected && m.classList.contains("chat-pbig-music")) mpMusicWire(m, close); }); }
    else if (kind !== "fm") afterOpen(function () { if (!m.isConnected || !m.classList.contains("chat-pbig")) return; kind === "poll" ? mpPollWire(m, close) : kind === "gif" ? mpGifWire(m, close) : mpGpWire(m, close); });
  }
  /* per dc (t646u): GIFs from KLIPY (Tenor's API shut down Jun 30 2026; GIPHY production keys cost money).
     KLIPY's app key is a client key by design and its terms want searches and media to go browser -> KLIPY, so the
     Worker only hands the key out (GET /api/gif/config, secret KLIPY_API_KEY). Chat renders only static*.klipy.com media. */
  var MP_GIF_RE = /^https:\/\/static\d?\.klipy\.com\/[A-Za-z0-9_\-\/.]+\.(mp4|webp|gif)(?:#w=(\d{1,4})&h=(\d{1,4}))?$/;
  var mpGifKeyP = null;
  function mpGifKey() {
    if (!mpGifKeyP)
      mpGifKeyP = E("/api/gif/config")
        .then(function (r) { return r && typeof r.key === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(r.key) ? r.key : null; }, function () { return null; })
        .then(function (k) { if (!k) mpGifKeyP = null; return k; });
    return mpGifKeyP;
  }
  function mpGifCid() {
    try { var c = localStorage.getItem("mp-gif-cid"); if (!c) { c = "u" + Math.random().toString(36).slice(2, 12); localStorage.setItem("mp-gif-cid", c); } return c; } catch (e) { return "u0"; }
  }
  function mpGifPick(f, sizes, types) {
    for (var i = 0; i < sizes.length; i++) for (var j = 0; j < types.length; j++) {
      var v = f && f[sizes[i]] && f[sizes[i]][types[j]];
      if (v && typeof v.url === "string" && MP_GIF_RE.test(v.url)) return v;
    }
    return null;
  }
  function mpGifEl(text) {
    var m = MP_GIF_RE.exec(String(text || "").trim());
    if (!m) return null;
    var el, url = m[0].split("#")[0];
    if (m[1] === "mp4") {
      el = document.createElement("video");
      el.muted = el.loop = el.autoplay = el.playsInline = !0;
      ["muted", "loop", "autoplay", "playsinline"].forEach(function (a) { el.setAttribute(a, ""); });
      el.disablePictureInPicture = !0;
      el.preload = "auto";
    } else {
      el = document.createElement("img");
      el.loading = "lazy";
      el.alt = "GIF";
    }
    el.src = url;
    el.className = "chat-media chat-gif";
    if (m[2] && m[3] && +m[2] > 0 && +m[3] > 0) el.style.aspectRatio = +m[2] + " / " + +m[3];
    return el;
  }
  function mpGifForm() {
    return '<label class="chat-gif-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 17L21 21"/><path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z"/></svg><input class="chat-gif-q" type="search" maxlength="80" placeholder="Search GIFs" aria-label="Search GIFs" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false"></label>' +
      '<p class="chat-gif-status" role="status" aria-live="polite" hidden></p><div class="chat-gif-grid" aria-label="GIFs"></div>';
  }
  function mpGifWire(m, close, onPick) {
    var q = m.querySelector(".chat-gif-q"), st = m.querySelector(".chat-gif-status"), grid = m.querySelector(".chat-gif-grid");
    if (!q || !grid) return;
    var cols = [0, 1].map(function () { var c = document.createElement("div"); c.className = "chat-gif-col"; grid.appendChild(c); return c; });
    var hts = [0, 0], term = "", page = 1, more = !0, busy = !1, epoch = 0, timer = 0, sending = !1, ac = null;
    function status(t) { st.textContent = t || ""; st.hidden = !t; }
    function reset() {
      epoch++; page = 1; more = !0; busy = !1; hts = [0, 0];
      cols.forEach(function (c) { c.innerHTML = ""; });
      grid.scrollTop = 0;
      if (ac) { try { ac.abort(); } catch (e) {} ac = null; }
    }
    function add(it) {
      if (!it || it.type === "ad" || !it.file) return;
      var pv = mpGifPick(it.file, ["sm", "xs", "md"], ["webp", "gif"]), sv = mpGifPick(it.file, ["md", "sm", "hd"], ["mp4", "webp", "gif"]);
      if (!pv || !sv) return;
      var w = +pv.width || 1, h = +pv.height || 1, ci = hts[0] <= hts[1] ? 0 : 1;
      hts[ci] += h / w;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chat-gif-item";
      b.style.aspectRatio = w + " / " + h;
      b.setAttribute("aria-label", "Send GIF" + (it.title ? ": " + String(it.title).slice(0, 60) : ""));
      var im = document.createElement("img");
      im.loading = "lazy"; im.decoding = "async"; im.alt = ""; im.draggable = !1; im.src = pv.url;
      b.appendChild(im);
      b.addEventListener("click", function (e) { e.stopPropagation(); send(sv, b); });
      cols[ci].appendChild(b);
    }
    function load() {
      if (busy || !more) return;
      busy = !0;
      var my = epoch;
      /* the first page: tiles that shimmer in the grid (per dc, Dec 8), not "Loading…" */
      if (page === 1) { status(""); [[1.3, 0.8, 1.1], [0.9, 1.25, 0.75]].forEach(function (rs, ci) { rs.forEach(function (r) { var k = document.createElement("i"); k.className = "mp-skel chat-gif-skel"; k.style.aspectRatio = "1 / " + r; cols[ci].appendChild(k); }); }); }
      mpGifKey().then(function (key) {
        if (my !== epoch) return;
        if (!key) { busy = !1; more = !1; [].forEach.call(grid.querySelectorAll(".chat-gif-skel"), function (k) { k.remove(); }); status("GIFs are almost ready. Check back soon."); return; }
        ac = window.AbortController ? new AbortController() : null;
        var u = "https://api.klipy.com/api/v1/" + encodeURIComponent(key) + "/gifs/" + (term ? "search" : "trending") + "?page=" + page + "&per_page=24&customer_id=" + encodeURIComponent(mpGifCid()) + "&content_filter=medium" + (term ? "&q=" + encodeURIComponent(term) : "");
        return fetch(u, ac ? { signal: ac.signal } : {}).then(function (r) { if (!r.ok) throw new Error("gif " + r.status); return r.json(); }).then(function (j) {
          if (my !== epoch) return;
          var d = (j && j.data) || {}, list = Array.isArray(d.data) ? d.data : [];
          more = !!d.has_next && list.length > 0; page++;
          [].forEach.call(grid.querySelectorAll(".chat-gif-skel"), function (k) { k.remove(); });
          list.forEach(add);
          busy = !1;
          status(grid.querySelector(".chat-gif-item") ? "" : term ? "No GIFs found" : "No GIFs right now");
        });
      }).catch(function (e) {
        if (my !== epoch) return;
        busy = !1;
        [].forEach.call(grid.querySelectorAll(".chat-gif-skel"), function (k) { k.remove(); });
        if (!e || e.name !== "AbortError") status(grid.querySelector(".chat-gif-item") ? "" : "Couldn\u2019t load GIFs. Try again.");
      });
    }
    function send(v, b) {
      if (sending) return;
      sending = !0; b.classList.add("is-sending");
      window.haptic && window.haptic(12);
      var text = v.url + (+v.width > 0 && +v.height > 0 ? "#w=" + Math.round(v.width) + "&h=" + Math.round(v.height) : "");
      /* Globe (#462) picks a GIF for a post instead of sending it to chat */
      if (onPick) { onPick(text); close(); return; }
      var cid = "gif-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      E("/api/send", { method: "POST", body: { text: text, cid: cid, to: mpPM.to || void 0 } }).then(function (r) {
        if (!r || !r.ok) throw new Error((r && r.error) || "Couldn\u2019t send. Try again.");
        if (r.message) Fe(r.message);
        if (typeof r.points === "number") te(r.points);
        Ne(!0);
        close();
      }).catch(function (e) { sending = !1; b.classList.remove("is-sending"); mpToast((e && e.message) || "Couldn\u2019t send. Try again."); });
    }
    q.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { var t = q.value.trim(); if (t === term) return; term = t; reset(); load(); }, 320);
    });
    q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); q.blur(); } });
    grid.addEventListener("scroll", function () { if (grid.scrollTop + grid.clientHeight > grid.scrollHeight - 400) load(); }, { passive: !0 });
    m._dispose = function () { epoch++; clearTimeout(timer); if (ac) { try { ac.abort(); } catch (e) {} } };
    load();
  }
  function mpMusicForm() {
    return '<label class="chat-music-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 17L21 21"/><path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z"/></svg><input class="chat-music-q" type="search" maxlength="120" placeholder="Songs, artists, or albums" aria-label="Search Apple Music" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false"></label>' +
      '<p class="chat-music-status" role="status" aria-live="polite"></p><ul class="chat-music-results" aria-label="Songs"></ul>' +
      '';
  }
  /* Recently picked songs, per user, most recent first, deduped by track id, max 10 (per dc). */
  function mpMusicRecentKey() { return "mp-music-recent-v1:" + String((s && s.username) || "guest").toLowerCase(); }
  function mpMusicRecent() {
    try {
      var list = JSON.parse(localStorage.getItem(mpMusicRecentKey()) || "[]");
      return Array.isArray(list) ? list.filter(function (t) { return t && t.trackName && t.artistName && mpMusicRef(t.trackViewUrl); }).slice(0, 10) : [];
    } catch (e) { return []; }
  }
  function mpMusicRecentAdd(track) {
    try {
      var id = String(track.trackId || (mpMusicRef(track.trackViewUrl) || {}).key || ""), keep = {};
      if (!id) return;
      ["trackId", "trackName", "artistName", "collectionName", "trackViewUrl", "artworkUrl100", "artworkUrl60", "previewUrl", "trackTimeMillis", "trackExplicitness"].forEach(function (k) { if (track[k] != null) keep[k] = track[k]; });
      var list = mpMusicRecent().filter(function (t) { return String(t.trackId || (mpMusicRef(t.trackViewUrl) || {}).key || "") !== id; });
      list.unshift(keep);
      localStorage.setItem(mpMusicRecentKey(), JSON.stringify(list.slice(0, 10)));
    } catch (e) {}
  }
  function mpMusicWire(menu, close) {
    var input = menu.querySelector(".chat-music-q"), list = menu.querySelector(".chat-music-results"), status = menu.querySelector(".chat-music-status"),
      timer = null, controller = null, epoch = 0, dead = false, branding = null, brandIO = null, brandRun = function () {};
    function mountBrand() {
      if (!branding) {
        branding=document.createElement('span');branding.className='chat-music-branding';
        branding.innerHTML='<span class="chat-music-orb"><img class="chat-music-poster" src="/assets/apple-music/official-icon-still.webp?v=1" alt="Apple Music"><video class="chat-music-official" muted playsinline loop preload="auto" src="/assets/apple-music/official-icon-loop.mp4?v=1" aria-hidden="true"></video><canvas class="chat-music-key" width="112" height="112" aria-hidden="true"></canvas></span><span class="chat-music-brand-copy"><span class="chat-music-powered">Powered by</span><span class="chat-music-provider">Apple Music</span></span>';
        var film=branding.querySelector('video'),poster=branding.querySelector('img'),key=branding.querySelector('canvas'),orb=branding.querySelector('.chat-music-orb');
        film.muted=true;film.playsInline=true;film.loop=true;
        // The official film is art on black: key it to real alpha so only the icon shows.
        mpAmKeyWire(orb,key,film,poster);
        film.addEventListener('playing',function(){branding.classList.add('is-playing');});
        film.addEventListener('error',function(){branding.classList.remove('is-playing');});
        var seen=false;
        brandRun=function(){
          if(dead||!branding.isConnected||!seen||document.hidden||mpGpReduced()){film.pause();return;}
          var playing=film.play();if(playing)playing.catch(function(){});
        };
        try{brandIO=new IntersectionObserver(function(ents){seen=!!(ents[0]&&ents[0].isIntersecting);brandRun();});brandIO.observe(orb);}catch(_){seen=true;}
        document.addEventListener('visibilitychange',brandRun);
      }
      if(!branding.isConnected)menu.appendChild(branding);
      brandRun();
    }
    var brandLater = 0;
    function mountBrandLater() {
      if (brandLater) return;
      brandLater = setTimeout(function () { if (!dead) mountBrand(); }, 420);
    }
    /* while searching: rows that shimmer where the songs will land (per dc, Dec 8), not a line of text */
    function loading() {
      menu.classList.remove("has-results"); status.textContent = "";
      var h = ""; for (var i = 0; i < 5; i++) h += '<li class="mp-skel-row" aria-hidden="true"><i class="mp-skel mp-skel-art"></i><span><i class="mp-skel mp-skel-l1"></i><i class="mp-skel mp-skel-l2"></i></span></li>';
      list.innerHTML = h; fit();
    }
    function state(title, detail, retry) {
      menu.classList.remove("has-results");fit();
      list.innerHTML = '<li class="chat-music-empty"><span class="chat-music-idle-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><strong></strong><span class="chat-music-detail"></span></li>';
      mountBrandLater();
      list.querySelector("strong").textContent = title;
      list.querySelector("strong").hidden = !title;
      list.querySelector(".chat-music-detail").textContent = detail;
      if (retry) {
        var button = document.createElement("button"); button.type = "button"; button.className = "chat-music-retry"; button.textContent = "Try again";
        button.addEventListener("click", search); list.firstChild.appendChild(button);
      }
    }
    function invalidate() { epoch++; clearTimeout(timer); if (controller) controller.abort(); list.removeAttribute("aria-busy"); }
    function render(tracks) {
      list.innerHTML = "";
      var seen = Object.create(null);
      tracks = tracks.filter(function (track) {
        var ref = mpMusicRef(track.trackViewUrl);
        if (!ref || seen[ref.key] || !track.trackName || !track.artistName) return false;
        seen[ref.key] = true; return true;
      }).slice(0, 50);
      menu.classList.toggle("has-results",tracks.length>0);fit();
      status.textContent = tracks.length ? tracks.length + " SONGS" : "";
      if (!tracks.length) return state("No songs found", "Try another title, artist, or album.");
      rows(tracks);
    }
    function idle() {
      var recent = mpMusicRecent();
      if (!recent.length) { status.textContent = ""; return state("No recently played songs", ""); }
      list.innerHTML = ""; menu.classList.add("has-results"); menu.classList.add("is-recent"); fit(); mountBrand();
      status.textContent = ""; // no "Recent" label over the list (per dc, Dec 4)
      rows(recent);
    }
    function rows(tracks) {
      tracks.forEach(function (track) {
        var item = document.createElement("li"), button = document.createElement("button"), ref = mpMusicRef(track.trackViewUrl), result = mpNPOut(track);
        button.type = "button"; button.className = "chat-music-track"; button.setAttribute("aria-label", "Add " + track.trackName + " by " + track.artistName);
        button.innerHTML = '<span class="chat-music-art">' + mpMusicIcon() + '</span><span class="chat-music-copy"><span class="chat-music-title"><strong></strong></span><span class="chat-music-artist"></span></span><span class="chat-music-choice" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.001 4.00101V20.001"/><path d="M20.001 12.001L4.00098 12.001"/></svg></span>';
        button.querySelector("strong").textContent = track.trackName;
        if (track.trackExplicitness === "explicit") {
          var badge = document.createElement("span");
          badge.className = "fm-e";
          badge.setAttribute("role", "img");
          badge.setAttribute("aria-label", "Explicit");
          badge.title = "Explicit";
          badge.textContent = "E";
          button.querySelector(".chat-music-title").appendChild(badge);
        }
        var sub = [track.artistName, track.collectionName].filter(Boolean);
        button.querySelector(".chat-music-artist").textContent = sub.join(" \u00b7 ");
        button.setAttribute("aria-label", "Add " + track.trackName + " by " + track.artistName + (track.collectionName ? " from " + track.collectionName : "") + (track.trackExplicitness === "explicit" ? ", explicit" : ""));
        if (/^https:\/\//.test(result.art || "")) {
          var image = document.createElement("img"); image.src = result.art; image.alt = ""; image.loading = "lazy"; image.decoding = "async";
          image.addEventListener("error", function () { image.remove(); }); button.querySelector(".chat-music-art").appendChild(image);
        }
        button.addEventListener("click", function () {
          if (dead || mpGpBusy) return;
          var from = button.getBoundingClientRect();
          mpMusicRemember(ref, result);
          mpMusicRecentAdd(track);
          close();
          mpGpShowPreview({id:ref.key,kind:"music",url:ref.url,title:result.title,artist:result.artist,thumb:result.art,song:result},from);
        });
        item.appendChild(button); list.appendChild(item);
      });
    }
    function search() {
      if (dead) return;
      invalidate();
      var query = input.value.trim(), version = epoch;
      menu.classList.remove("is-recent");
      if (query.length < 2) return idle();
      controller = new AbortController(); list.setAttribute("aria-busy", "true");
      loading();
      mpMusicSearch(query, controller.signal).then(function (tracks) {
        if (dead || version !== epoch || !menu.isConnected || input.value.trim() !== query) return;
        list.removeAttribute("aria-busy"); render(tracks);
      }).catch(function (error) {
        if (dead || version !== epoch || error.name === "AbortError") return;
        list.removeAttribute("aria-busy"); status.textContent = "";
        state("Couldn’t reach the catalog", "Your search is still here. Give it another try.", true);
      });
    }
    input.addEventListener("input", function () {
      invalidate();
      if (input.value.trim().length < 2) return search();
      loading();
      timer = setTimeout(search, 280);
    });
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter") { event.preventDefault(); search(); }
      if (event.key === "ArrowDown") { var first = list.querySelector("button.chat-music-track"); if (first) { event.preventDefault(); first.focus(); } }
    });
    var sizeFrame = 0;
    function fit() {
      cancelAnimationFrame(sizeFrame);
      sizeFrame = requestAnimationFrame(function () {
        if (dead || !menu.isConnected) return;
        var viewport = window.visualViewport, top = viewport ? Math.max(0, Math.min(viewport.offsetTop || 0, window.innerHeight - viewport.height)) : 0;
        var parent = menu.parentElement.getBoundingClientRect();
        // sit above the dock like the other + panels (--cr-up), not on top of it
        var lift = parseFloat(getComputedStyle(menu).getPropertyValue("--cr-up")) || 8;
        var bottom = Math.min(parent.top - lift, top + (viewport ? viewport.height : window.innerHeight) - 12);
        var space = bottom - top - 16;
        // The search input owns the keyboard, so the ordinary chat input's
        // keyboard lift may be inactive. Anchor directly to the visible viewport.
        menu.style.bottom = Math.max(parent.height + lift, parent.bottom - bottom) + "px";
        menu.classList.toggle("is-compact", space < 300);
        menu.style.maxHeight = Math.max(140,space) + "px";
        menu.style.height = Math.min(menu.classList.contains("has-results") ? 460 : 340, Math.max(140, space)) + "px";
      });
    }
    function dispose() {
      if (dead) return; dead = true; if (brandLater) clearTimeout(brandLater); if(branding)branding.querySelector("video").pause(); if(brandIO)brandIO.disconnect(); document.removeEventListener("visibilitychange",brandRun); invalidate(); cancelAnimationFrame(sizeFrame);
      window.removeEventListener("resize", fit); if (window.visualViewport) { window.visualViewport.removeEventListener("resize", fit); window.visualViewport.removeEventListener("scroll", fit); }
      observer.disconnect();
    }
    var observer = new MutationObserver(function () { if (!menu.isConnected) dispose(); });
    observer.observe(menu.parentElement, { childList:true }); menu._dispose = dispose;
    window.addEventListener("resize", fit); if (window.visualViewport) { window.visualViewport.addEventListener("resize", fit); window.visualViewport.addEventListener("scroll", fit); }
    search(); fit();
  }
  function mpGpWire(m, close) {
    var sort = "active", list = m.querySelector(".chat-gp-list"), q = m.querySelector(".chat-gp-q");
    function paint() {
      var all = (mpGpCache || []).filter(function (t) {
        if (t.author && window.mpHide && mpHide.is(t.author)) return !1;
        if ((t.membersOnly || t.ownerOnly) && !(s && (s.member || s.owner))) return !1;
        return !0;
      });
      var k = q.value.trim().toLowerCase();
      k && (all = all.filter(function (t) { return ((t.title || "") + " " + (t.excerpt || "") + " @" + (t.author || "") + " " + (t.tags || []).join(" ")).toLowerCase().indexOf(k) !== -1; }));
      sort === "new" ? all.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }) : sort === "pop" && all.sort(function (a, b) { return (b.replies || 0) - (a.replies || 0) || (b.lastActivity || 0) - (a.lastActivity || 0); });
      list.innerHTML = "";
      if (!all.length) { list.innerHTML = '<div class="chat-gp-empty">' + (mpGpCache ? "No posts found" : "Loading…") + "</div>"; return; }
      all.slice(0, 60).forEach(function (t) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "chat-gp-row" + (t.thumb ? " has-thumb" : " no-thumb") + (t.pinned ? " is-pinned" : "");
        b.setAttribute("role", "option");
        b.innerHTML =
          '<span class="chat-gp-bg" aria-hidden="true"></span>' +
          '<span class="chat-gp-body">' +
            '<span class="chat-gp-pic" aria-hidden="true"></span>' +
            '<span class="chat-gp-tx">' +
              '<span class="chat-gp-kicker" hidden>Pinned</span>' +
              '<span class="chat-gp-title"></span>' +
              '<span class="chat-gp-meta">' +
                '<span class="chat-gp-who"></span>' +
                '<span class="chat-gp-m chat-gp-ago" hidden><span class="chat-gp-n"></span></span>' +
              '</span>' +
            '</span>' +
            '<svg class="chat-gp-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18"/></svg>' +
          '</span>' +
          (t.pinned ? '<span class="chat-gp-pin" aria-hidden="true"><span class="chat-gp-pin-lab">PINNED</span></span>' : "");
        var title = t.title || "Untitled";
        b.querySelector(".chat-gp-title").textContent = title;
        b.querySelector(".chat-gp-who").textContent = mpAt(t.author || "unknown");
        if (t.pinned) {
          var kick = b.querySelector(".chat-gp-kicker");
          kick.hidden = !1;
        }
        var ago = t.createdAt ? mpGeAgo(t.createdAt) : "";
        if (ago) {
          var ag = b.querySelector(".chat-gp-ago");
          ag.hidden = !1;
          ag.querySelector(".chat-gp-n").textContent = ago;
        }
        var pic = b.querySelector(".chat-gp-pic");
        var thumbSrc = "";
        if (t.thumb) {
          if (/^(https?:|\/|data:)/i.test(t.thumb)) thumbSrc = t.thumb;
          else if (/^[A-Za-z0-9_-]+$/.test(t.thumb)) thumbSrc = e + "/api/media/" + t.thumb;
        }
        if (thumbSrc) {
          var im = document.createElement("img");
          im.alt = "";
          im.loading = "lazy";
          im.decoding = "async";
          im.src = thumbSrc;
          pic.appendChild(im);
          var bg = b.querySelector(".chat-gp-bg");
          var bim = document.createElement("img");
          bim.alt = "";
          bim.loading = "lazy";
          bim.decoding = "async";
          bim.src = thumbSrc;
          bg.appendChild(bim);
        } else {
          /* Letter initial for S2 artwork / R glyph — never category emoji. */
          var g = document.createElement("span");
          g.className = "chat-gp-glyph";
          var letters = String(title).replace(/[^A-Za-z0-9\u00C0-\u024F]+/g, " ").trim();
          g.textContent = (letters ? letters.charAt(0) : "M").toUpperCase();
          pic.appendChild(g);
          pic.classList.add("is-glyph");
        }
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          ev.preventDefault();
          if (mpGpBusy || mpGpDraft) return;
          mpGpBusy = !0;
          var from = b.getBoundingClientRect();
          close();
          /* Let the sheet start closing, then FLIP into the bar.
             Defer one more frame after blur/keyboard so dest rect is resting. */
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              mpGpShowPreview(t, from);
            });
          });
        });
        list.appendChild(b);
      });
    }
    var tabs = m.querySelector(".chat-gp-tabs"), tbs = [].slice.call(tabs.querySelectorAll("button")), red2 = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var thumb = tabs.querySelector(".seg"), _seated = !1;
    /* Seat like #nav .seg (app.js refreshSeg). First paint: no transition so it doesn't
       animate from 0 while the morph sheet is still laying out (per dc). */
    function place(k, instant) {
      var btn = tbs[k];
      if (!btn || !thumb) return;
      var run = function () {
        /* offset* ignores parent morph transform (getBoundingClientRect does not) */
        if (!btn.offsetWidth || !tabs.offsetWidth) return !1;
        thumb.style.width = btn.offsetWidth + "px";
        thumb.style.height = btn.offsetHeight + "px";
        var x = btn.offsetLeft + (btn.offsetWidth - thumb.offsetWidth) / 2 - thumb.offsetLeft;
        if (instant || !_seated) {
          var prev = thumb.style.transition;
          thumb.style.transition = "none";
          thumb.style.transform = "translateX(" + Math.round(x * 4) / 4 + "px)";
          void thumb.offsetWidth;
          thumb.style.transition = prev || "";
          _seated = !0;
        } else {
          thumb.style.transform = "translateX(" + Math.round(x * 4) / 4 + "px)";
        }
        return !0;
      };
      if (!run()) requestAnimationFrame(function () { run() || requestAnimationFrame(run); });
      else requestAnimationFrame(function () { run(); });
    }
    function curIdx() { var i = tbs.findIndex(function (x) { return x.classList.contains("is-on"); }); return i < 0 ? 0 : i; }
    place(0, !0);
    /* after morph open (~320ms) + layout: re-seat without anim */
    setTimeout(function () { place(curIdx(), !0); }, 340);
    try {
      new ResizeObserver(function () { place(curIdx(), !_seated); }).observe(tabs);
    } catch (_) {}
    function go(k) {
      var cur = curIdx();
      if (k < 0 || k >= tbs.length || k === cur) return;
      sort = tbs[k].getAttribute("data-s");
      tbs.forEach(function (x, n) {
        var on = n === k;
        x.classList.toggle("is-on", on);
        x.setAttribute("aria-selected", on ? "true" : "false");
      });
      place(k, !1);
      window.haptic && window.haptic(8);
      paint(); list.scrollTop = 0;
      red2 || list.animate([{ transform: "translateX(" + (k > cur ? 28 : -28) + "px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.3,1.15,.5,1)" });
    }
    tbs.forEach(function (b, k) { b.addEventListener("click", function (e) { e.stopPropagation(); go(k); }); });
    window.addEventListener("resize", function () { place(curIdx(), !0); });
    var sx = 0, sy = 0;
    list.addEventListener("touchstart", function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: !0 });
    list.addEventListener("touchend", function (e) {
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) { var cur = tbs.findIndex(function (x) { return x.classList.contains("is-on"); }); go(cur + (dx < 0 ? 1 : -1)); }
    }, { passive: !0 });
    q.addEventListener("input", paint);
    q.addEventListener("keydown", function (e) { e.key === "Enter" && (e.preventDefault(), q.blur()); });
    paint();
    if (!mpGpCache || Date.now() - mpGpAt > 60000) E("/api/forum/threads").then(function (r) { r && r.ok && Array.isArray(r.threads) && ((mpGpCache = r.threads), (mpGpAt = Date.now())); paint(); }).catch(function () { list.innerHTML = '<div class="chat-gp-empty">Couldn\u2019t load Globe posts</div>'; });
  }
  /* Polls (per dc): the Poll row only appears once the Worker advertises caps.poll. */
  function mpPollForm() {
    return '<div class="chat-poll-f">' +
      '<label class="chat-poll-qi-wrap"><span class="chat-poll-lbl">Question</span><input class="chat-poll-qi" maxlength="140" placeholder="Ask something\u2026" autocomplete="off" enterkeyhint="next"></label>' +
      '<div class="chat-poll-os" role="group" aria-label="Poll options"></div>' +
      '<button type="button" class="chat-poll-add"><span aria-hidden="true">+</span> Add option</button>' +
      '<label class="chat-poll-multi mp-check" for="chat-poll-multi"><input type="checkbox" id="chat-poll-multi" class="chat-poll-cb mp-check-cb"><span class="chat-poll-box mp-check-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 14L8.5 17.5L19 6.5"/></svg></span><span class="chat-poll-mt">Allow multiple answers</span></label>' +
      '<button type="button" class="chat-poll-go" disabled>Create poll</button>' +
      '</div>';
  }
  function mpPollWire(m, close) {
    if (!mpIsVip()) { mpToast("Polls are a VIP perk"); close(); return; }
    var os = m.querySelector(".chat-poll-os"), add = m.querySelector(".chat-poll-add"), go = m.querySelector(".chat-poll-go"), qi = m.querySelector(".chat-poll-qi");
    var red = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    function vals() { return [].map.call(os.querySelectorAll("input"), function (i) { return i.value.trim(); }); }
    function chk() {
      var v = vals().filter(Boolean);
      go.disabled = !qi.value.trim() || v.length < 2;
      add.hidden = os.children.length >= 4;
      [].forEach.call(os.querySelectorAll(".chat-poll-rm"), function (b) { b.hidden = os.children.length <= 2; });
    }
    function renum() {
      [].forEach.call(os.querySelectorAll(".chat-poll-o input"), function (inp, i) {
        inp.placeholder = "Option " + (i + 1);
      });
    }
    function opt(focus) {
      var d = document.createElement("div");
      d.className = "chat-poll-o" + (red ? "" : " is-in");
      d.innerHTML = '<span class="chat-poll-o-dot" aria-hidden="true"></span><input maxlength="60" placeholder="Option" autocomplete="off" enterkeyhint="next"><button type="button" class="chat-poll-rm" aria-label="Remove option">\u00d7</button>';
      d.querySelector("input").addEventListener("input", chk);
      d.querySelector(".chat-poll-rm").addEventListener("click", function (e) {
        e.stopPropagation();
        if (os.children.length <= 2) return;
        function done() { d.remove(); renum(); chk(); }
        if (red) return done();
        d.classList.remove("is-in");
        d.classList.add("is-out");
        setTimeout(done, 180);
      });
      os.appendChild(d);
      renum();
      chk();
      if (focus) setTimeout(function () { d.querySelector("input").focus(); }, 30);
      return d;
    }
    opt(); opt();
    qi.addEventListener("input", chk);
    qi.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); var first = os.querySelector("input"); first && first.focus(); }
    });
    add.addEventListener("click", function (e) { e.stopPropagation(); if (os.children.length >= 4) return; opt(!0); });
    go.addEventListener("click", function (e) {
      e.stopPropagation();
      if (!mpIsVip()) return mpToast("Polls are a VIP perk");
      go.disabled = !0;
      var body = { poll: { q: qi.value.trim(), o: vals().filter(Boolean), multi: !!m.querySelector(".chat-poll-multi input").checked }, cid: "p" + Date.now().toString(36) };
      E("/api/send", { method: "POST", body: body }).then(function (r) {
        if (r && r.ok) close();
        else { go.disabled = !1; mpToast((r && r.error) || "Couldn\u2019t send poll"); }
      }).catch(function () { go.disabled = !1; mpToast("Couldn\u2019t send poll"); });
    });
    setTimeout(function () { qi.focus(); }, 60);
  }
  /* poll card style (per dc): "p1" frosted + animated border, "p2" indigo glass, "p3" ticket */
  var MP_POLL_STYLE = "q3d";
  var mpPolls = Object.create(null);
  function mpPollRender(b, e) {
    if (!b || !e || !e.poll || !Array.isArray(e.poll.o)) return;
    var tx = b.querySelector(".chat-text"); tx && (tx.hidden = !0);
    var ex = b.querySelector(".chat-embed"); ex && ex.remove();
    b.classList.add("chat-poll-bubble", "chat-poll-" + MP_POLL_STYLE);
    var c = document.createElement("div"); c.className = "chat-poll"; c.setAttribute("data-poll", e.id);
    b.insertBefore(c, b.firstChild);
    mpPolls[e.id] = { q: e.text, poll: e.poll };
    mpPollPaint(c, e.id);
  }
  function mpPollUpdate(id, poll) {
    var p = mpPolls[id]; if (!p) return; p.poll = poll;
    document.querySelectorAll('.chat-poll[data-poll="' + CSS.escape(id) + '"]').forEach(function (c) { mpPollPaint(c, id); });
  }
  function mpPollPaint(c, id) {
    var p = mpPolls[id], pl = p.poll, v = pl.v || {}, me = s && s.username ? s.username.toLowerCase() : "";
    var red = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var counts = pl.o.map(function () { return 0; }), voters = 0;
    Object.keys(v).forEach(function (k) { if (window.mpHide && mpHide.is(k)) return; var a = Array.isArray(v[k]) ? v[k] : []; a.length && voters++; a.forEach(function (i) { counts[i] != null && counts[i]++; }); });
    var mine = (me && v[me]) || [], tot = counts.reduce(function (a, b) { return a + b; }, 0), show = !!(mine.length || tot);
    /* build once, then update in place so votes animate (per dc) */
    if (c.getAttribute("data-n") !== String(pl.o.length)) {
      c.setAttribute("data-n", pl.o.length);
      c.innerHTML = '<div class="chat-poll-tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 21H10C6.70017 21 5.05025 21 4.02513 19.9749C3 18.9497 3 17.2998 3 14V3"/><path d="M13 10L13 21"/><path d="M18 13L18 21"/><path d="M8 13L8 20"/><path d="M21 7.98693C19.16 7.98693 17.1922 8.24252 15.8771 6.49346C14.3798 4.50218 11.6202 4.50218 10.1229 6.49346C8.80782 8.24252 6.84003 7.98693 5 7.98693H3"/></svg>Poll</div><div class="chat-poll-q"></div><div class="chat-poll-list"></div><div class="chat-poll-ft"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 21H10C6.70017 21 5.05025 21 4.02513 19.9749C3 18.9497 3 17.2998 3 14V3"/><path d="M13 10L13 21"/><path d="M18 13L18 21"/><path d="M8 13L8 20"/><path d="M21 7.98693C19.16 7.98693 17.1922 8.24252 15.8771 6.49346C14.3798 4.50218 11.6202 4.50218 10.1229 6.49346C8.80782 8.24252 6.84003 7.98693 5 7.98693H3"/></svg><span></span></div>';
      c.querySelector(".chat-poll-q").textContent = p.q || "Poll";
      var L = c.querySelector(".chat-poll-list");
      pl.o.forEach(function (o, i) {
        var b = document.createElement("button"); b.type = "button"; b.className = "chat-poll-opt";
        b.innerHTML = '<svg class="chat-poll-ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14L8.5 17.5L19 6.5"/></svg><svg class="chat-poll-ring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" class="bg"/><circle cx="12" cy="12" r="9.5" class="fg" style="stroke-dasharray:0 59.7"/><circle cx="12" cy="12" r="3.2" class="dot"/></svg><span class="chat-poll-bar"></span><span class="chat-poll-lbl"></span><span class="chat-poll-voters"></span><span class="chat-poll-pct"></span>';
        b.querySelector(".chat-poll-lbl").textContent = o;
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          if (!s) return mpToast("Log in to vote");
          var P = mpPolls[id], cur = P.poll, cv = cur.v || {}, cm = (me && cv[me]) || [], on = cm.indexOf(i) !== -1;
          var nx = cur.multi ? (on ? cm.filter(function (x) { return x !== i; }) : cm.concat([i])) : (on ? [] : [i]);
          var nv = Object.assign({}, cv); nx.length ? (nv[me] = nx) : delete nv[me];
          window.haptic && window.haptic(10);
          if (!red) { var bub = c.closest(".chat-bubble") || c, br = bub.getBoundingClientRect(); bub._dots && bub._dots.drop((e.clientX || br.left + br.width / 2) - br.left, (e.clientY || br.top + br.height / 2) - br.top); }
          if (!red) {
          }
          var prev = cur;
          mpPollUpdate(id, Object.assign({}, cur, { v: nv }));
          E("/api/poll/vote", { method: "POST", body: { id: id, choices: nx } }).then(function (r) { r && r.ok && r.poll ? mpPollUpdate(id, r.poll) : (mpPollUpdate(id, prev), mpToast((r && r.error) || "Vote failed")); }).catch(function () { mpPollUpdate(id, prev); });
        });
        L.appendChild(b);
      });
      mpPollWatch(c);
    }
    var rows = c.querySelectorAll(".chat-poll-opt");
    pl.o.forEach(function (o, i) {
      var b = rows[i]; if (!b) return;
      var pct = tot ? Math.round((counts[i] / tot) * 100) : 0, on = mine.indexOf(i) !== -1, w1 = show ? pct : 0;
      b.classList.toggle("is-mine", on);
      b.querySelector(".chat-poll-bar").style.width = w1 + "%";
      b.querySelector(".fg").style.strokeDasharray = (w1 * 0.597).toFixed(1) + " 59.7";
      var pe = b.querySelector(".chat-poll-pct"), from = parseInt(pe.getAttribute("data-v") || "0", 10) || 0;
      pe.setAttribute("data-v", w1);
      if (!show) pe.textContent = "";
      else if (red || from === w1 || !pe.textContent) pe.textContent = w1 + "%";
      else { var t0 = performance.now(); (function tick(t) { var k = Math.min(1, (t - t0) / 600), e2 = 1 - Math.pow(1 - k, 3); pe.textContent = Math.round(from + (w1 - from) * e2) + "%"; k < 1 && requestAnimationFrame(tick); })(t0); }
      b.setAttribute("data-pct", show ? w1 + "%" : "");
      /* voter avatars (Globe-style), after you've voted: 3 + "+N"; new faces slide in */
      var vw = b.querySelector(".chat-poll-voters"), keep = {}, shown = 0;
      [].forEach.call(vw.querySelectorAll("[data-u]"), function (x) { keep[x.getAttribute("data-u")] = x; });
      var nxt = [];
      if (mine.length) Object.keys(v).forEach(function (k) { if (shown < 3 && !(window.mpHide && mpHide.is(k)) && Array.isArray(v[k]) && v[k].indexOf(i) !== -1) { nxt.push(k); shown++; } });
      /* Reorder in place — never vw.innerHTML="" (that flashed avatars / more-badge). */
      var frag = document.createDocumentFragment(), seen = Object.create(null);
      nxt.forEach(function (k) {
        var sp = keep[k];
        if (!sp) {
          var info = (Je && Je[k]) || null; sp = document.createElement("span");
          sp.className = "poll-voter-avatar" + (red ? "" : " is-new"); sp.setAttribute("data-u", k); sp.title = mpName(info && info.username ? info.username : k);
          try { var av = J(info && info.username ? info.username : k, info && info.avatar, "xs", info && info.hasImg ? info.imgV : void 0); av && sp.appendChild(av); } catch (_) {}
        } else {
          sp.classList.remove("is-new");
        }
        seen[k] = 1;
        frag.appendChild(sp);
      });
      Object.keys(keep).forEach(function (k) { if (!seen[k] && keep[k].parentNode === vw) keep[k].remove(); });
      [].forEach.call(vw.querySelectorAll(".poll-voter-more"), function (x) { x.remove(); });
      vw.appendChild(frag);
      counts[i] > shown && shown && vw.insertAdjacentHTML("beforeend", '<span class="poll-voter-avatar poll-voter-more">+' + (counts[i] - shown) + "</span>");
    });
    var ft = c.querySelector(".chat-poll-ft span"), txt = voters + (voters === 1 ? " vote" : " votes") + (pl.multi ? " \u00b7 Multiple answers" : "");
    if (ft.textContent && ft.textContent !== txt && !red) { ft.classList.remove("is-tick"); void ft.offsetWidth; ft.classList.add("is-tick"); }
    ft.textContent = txt;
  }
  /* pause the ambient dot ripple when the card is off screen */
  var mpPollIO = window.IntersectionObserver ? new IntersectionObserver(function (es) { es.forEach(function (e) { var b = e.target.closest(".chat-bubble"); if (!b) return; b.classList.toggle("is-off", !e.isIntersecting); b._dots && b._dots.vis(e.isIntersecting); }); }) : null;
  function mpPollWatch(c) {
    var b = c.closest(".chat-bubble");
    if (b && !b._dots && b.classList.contains("chat-poll-q3d")) try { b._dots = mpDots(b); } catch (_) {}
    try { mpPollIO && mpPollIO.observe(c); } catch (_) {}
  }
  /* Dot matrix with a water-drop ripple (per dc). Static grid at rest; a tap sends a crisp Gaussian
     wavefront (ease-out expo, ~0.7s to cover the card, gone by ~1.1s) plus a faint echo 120ms behind.
     Crest dots lift (up to ~2.2x, ~80% white, faint blue), nudge outward ~3px, soft trough behind.
     rAF runs only during a ripple and only while on screen. */
  function mpDots(host) {
    var red = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cv = document.createElement("canvas"); cv.className = "chat-poll-cv"; cv.setAttribute("aria-hidden", "true");
    host.insertBefore(cv, host.firstChild);
    var x = cv.getContext("2d"), W = 0, H = 0, dpr = 1, drops = [], seen = !0, raf = 0, last = 0, G = 8, DUR = 2500, light = !1;
    function theme() { light = document.documentElement.getAttribute("data-theme") === "light"; }
    theme();
    function size() {
      var r = host.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      cv.width = W * dpr; cv.height = H * dpr; cam(); draw(performance.now());
    }
    /* genuine 3D water surface (per dc): dots on a plane, tilted perspective camera, height-field + normal shading */
    var PH = 0.61, CF = Math.cos(PH), SF = Math.sin(PH), F = 1, CAMY = 0, CAMZ = 0, Y0 = 0, Y1 = 1, GW = 9;
    function cam() {
      F = Math.max(W, 240) * 1.05; CAMZ = 150; CAMY = -CAMZ / Math.tan(PH) + 10; /* centre ray hits plane near the bottom edge */
      var lo = 1e9, hi = -1e9;
      for (var Y = -400; Y < 3000; Y += 4) { var sy = proj(W / 2, Y, 0); if (!sy) continue; sy = sy[1]; sy < H + 16 && sy > -16 && ((lo = Math.min(lo, Y)), (hi = Math.max(hi, Y))); }
      Y0 = lo - GW * 2; Y1 = hi + GW * 3;
    }
    function proj(X, Y, Z) {
      var vx = X - W / 2, vy = Y - CAMY, vz = Z - CAMZ, zc = vy * CF - vz * SF;
      if (zc < 20) return null;
      var yc = vy * SF + vz * CF;
      return [W / 2 + F * vx / zc, H * 0.72 - F * yc / zc + 0, F / zc];
    }
    function unproj(sx, sy) { /* screen -> plane point (z=0) by bisection along depth */
      var a = Y0, b = Y1;
      for (var i = 0; i < 30; i++) { var m = (a + b) / 2, p = proj(W / 2, m, 0); p && p[1] > sy ? (a = m) : (b = m); }
      var Y = (a + b) / 2, p2 = proj(W / 2, Y, 0); return [W / 2 + (sx - W / 2) / (p2 ? p2[2] : 1), Y];
    }
    var rings = [], cents = [], T = 0;
    function hgt(X, Y) {
      var h = 3.4 * Math.sin(X * 0.034 + Y * 0.022 - T * 1.46) + 2.4 * Math.sin(-X * 0.021 + Y * 0.038 - T * 1.06 + 1.7) + 1.6 * Math.sin(X * 0.028 - Y * 0.015 - T * 0.88 + 4.1);
      for (var i = 0; i < rings.length; i++) {
        var R = rings[i], dist = Math.hypot(X - R.x, Y - R.y), u = dist - R.r;
        h += (Math.exp(-(u * u) / 90) - (u < 0 ? 0.35 * Math.exp(-((u + 15) * (u + 15)) / 140) : 0)) * R.s * 9 / Math.sqrt(1 + dist / 30);
      }
      for (var j = 0; j < cents.length; j++) { var C = cents[j], cd = Math.hypot(X - C.x, Y - C.y); h += C.s * 6 * Math.exp(-(cd * cd) / 160); }
      return h;
    }
    function flat() {
      x.fillStyle = light ? "#0a1230" : "#a9d7f5";
      for (var gy = 4; gy < H; gy += G) for (var gx = 4; gx < W; gx += G) { x.globalAlpha = (light ? 0.12 : 0.16) * Math.max(0.18, 1 - ((gx / W) + (gy / H)) * 0.45); x.beginPath(); x.arc(gx, gy, 0.95, 0, 6.2832); x.fill(); }
    }
    function draw(now) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.fillStyle = light ? "#0a1230" : "#fff";
      if (red) { flat(); x.globalAlpha = 1; return; }
      /* calm water drop: ~80px/s rings, 3 rings 160ms apart, small centre dip, ~2.5s life */
      drops = drops.filter(function (d) { return now - d.t < DUR; });
      rings = []; cents = []; T = now / 1000;
      drops.forEach(function (d) {
        var age = (now - d.t) / 1000;
        age < 0.45 && cents.push({ x: d.x, y: d.y, s: Math.sin(Math.min(1, age / 0.45) * Math.PI) * (age < 0.15 ? -0.5 : 0.6) });
        [[0, 1], [0.16, 0.62], [0.32, 0.36]].forEach(function (e) {
          var a = age - e[0]; if (a <= 0) return;
          var fade = Math.max(0, 1 - a / (DUR / 1000 - e[0])), s0 = e[1] * Math.pow(fade, 1.4) * Math.min(1, a / 0.12);
          s0 > 0.01 && rings.push({ x: d.x, y: d.y, r: 80 * a * (1 - 0.12 * Math.min(1, a / 2.4)) + 2, s: s0 });
        });
      });
      var LX = -0.45, LY = 0.55, LZ = 0.7, Ln = Math.hypot(LX, LY, LZ); LX /= Ln; LY /= Ln; LZ /= Ln;
      for (var Y = Y1; Y >= Y0; Y -= GW) { /* far to near */
        var e0 = proj(W / 2, Y, 0); if (!e0) continue;
        var half = (W / 2 + 24) / e0[2], X0 = W / 2 - Math.ceil(half / GW) * GW;
        for (var X = X0; X <= W / 2 + half; X += GW) {
          var h = hgt(X, Y), p = proj(X, Y, h); if (!p || p[1] < -6 || p[1] > H + 6 || p[0] < -6 || p[0] > W + 6) continue;
          var hx = (hgt(X + 2, Y) - h) / 2, hy = (hgt(X, Y + 2) - h) / 2, nn = Math.hypot(hx, hy, 1);
          var dif = (-hx * LX - hy * LY + LZ) / nn - LZ; /* >0 facing light, <0 facing away */
          var glint = Math.max(0, dif) * 2.2, k = p[2], depth = Math.min(1, k * 1.1);
          var al = Math.max(0.03, Math.min(0.6, (0.13 + glint * 0.55 + Math.min(0, dif) * 0.35 + Math.max(0, h) * 0.006) * (0.45 + 0.55 * depth)));
          var r = Math.max(0.35, Math.min(2.6, 0.95 * k * (1 + Math.max(0, h) * 0.03)));
          x.globalAlpha = al;
          var tint = Math.min(1, glint * 1.4) * (rings.length ? 1 : 0.35); /* toward --accent light blue #a9d7f5 */
          if (light) {
            /* ink navy dots that lift toward accent blue */
            x.fillStyle = tint > 0.05
              ? "rgb(" + Math.round(10 + (79 - 10) * tint) + "," + Math.round(18 + (140 - 18) * tint) + "," + Math.round(48 + (255 - 48) * tint) + ")"
              : "rgba(10,18,48," + (0.35 + 0.45 * Math.min(1, al * 2)).toFixed(3) + ")";
          } else {
            x.fillStyle = tint > 0.05 ? "rgb(" + Math.round(255 - 86 * tint) + "," + Math.round(255 - 40 * tint) + "," + Math.round(255 - 10 * tint) + ")" : "#fff";
          }
          x.beginPath(); x.arc(p[0], p[1], r, 0, 6.2832); x.fill();
        }
      }
      x.globalAlpha = 1;
    }
    function loop(now) {
      raf = 0;
      if (!seen || document.hidden || !host.isConnected) return;
      now - last >= 15 && ((last = now), draw(now));
      drops.length || !red ? (raf = requestAnimationFrame(loop)) : draw(now);
    }
    function kick() { !raf && seen && !document.hidden && (drops.length || !red) && (raf = requestAnimationFrame(loop)); }
    document.addEventListener("visibilitychange", kick);
    window.ResizeObserver ? new ResizeObserver(size).observe(host) : setTimeout(size, 50);
    try {
      new MutationObserver(function () {
        var was = light; theme();
        if (was !== light) draw(performance.now());
      }).observe(document.documentElement, { attributes: !0, attributeFilter: ["data-theme"] });
    } catch (_) {}
    size(); kick();
    return {
      drop: function (dx, dy) {
        if (red) return;
        var R = Math.max(Math.hypot(dx, dy), Math.hypot(W - dx, dy), Math.hypot(dx, H - dy), Math.hypot(W - dx, H - dy)) + 20;
        var w = unproj(dx, dy); drops.push({ x: w[0], y: w[1], t: performance.now(), R: R }); kick();
      },
      vis: function (v) { seen = v; v ? kick() : draw(performance.now()); }
    };
  }
  var mpGeGlobeQueue=[];
  function mpGeMountGlobe(card){
    if(!card.isConnected)return;
    if(!window.MPShop || !MPShop.mountDecorativeGlobe){mpGeGlobeQueue=mpGeGlobeQueue.filter(function(el){return el.isConnected;});mpGeGlobeQueue.push(card);return;}
    var icon=card.querySelector('svg.chat-ge-ico');if(!icon || card.querySelector("canvas.chat-ge-globe"))return;
    var canvas=document.createElement('canvas');canvas.className='chat-ge-ico chat-ge-globe';canvas.setAttribute('aria-hidden','true');icon.remove();card.prepend(canvas);MPShop.mountDecorativeGlobe(canvas);
  }
  document.addEventListener('load',function(event){if(event.target.tagName==='SCRIPT'&&/\/js\/shop\.js(?:\?|$)/.test(event.target.src)){var cards=mpGeGlobeQueue;mpGeGlobeQueue=[];cards.forEach(mpGeMountGlobe);}},true);
  function mpGlobeEmbed(b, t) {
    if (!b || !t || b.classList.contains("chat-np-bubble")) return;
    var m = MP_GE_RE.exec(String(t));
    if (!m) return;
    var id = m[1], rest = String(t).replace(m[0], " ").replace(/\s+/g, " ").trim(), only = !rest;
    var ge = b.querySelector(".chat-embed"), gb = b.querySelector(".chat-embed-badge");
    ge && ge.remove(); gb && gb.remove();
    var c = document.createElement("a");
    c.className = "chat-ge is-loading"; c.href = "/#globe/" + id;
    c.innerHTML = '<span class="chat-ge-pic"></span><span class="chat-ge-tx"><span class="chat-ge-l1"><span class="chat-ge-who"></span><svg class="chat-ge-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 12C8 18 12 22 12 22C12 22 16 18 16 12C16 6 12 2 12 2C12 2 8 6 8 12Z"/><path d="M21 15H3"/><path d="M21 9H3"/></svg></span><span class="chat-ge-l2"></span></span>';
    c.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (location.pathname === "/" || /index\.html$/.test(location.pathname)) location.hash = "#globe/" + id; else location.href = "/#globe/" + id; });
    var tx = b.querySelector(".chat-text");
    if (only) { b.classList.add("chat-ge-bubble"); tx && (tx.hidden = !0); b.insertBefore(c, b.firstChild); }
    else { tx && (tx.innerHTML = _e(rest)); tx ? tx.insertAdjacentElement("afterend", c) : b.appendChild(c); }
    requestAnimationFrame(function(){mpGeMountGlobe(c);});
    var who = c.querySelector(".chat-ge-who"), l2 = c.querySelector(".chat-ge-l2"), pic = c.querySelector(".chat-ge-pic");
    function fail() { c.classList.remove("is-loading"); c.classList.add("is-na"); who.textContent = "Globe"; l2.textContent = "Post unavailable"; }
    var pr = mpGeCache[id] || (mpGeCache[id] = E("/api/forum/thread/" + encodeURIComponent(id) + "?limit=1").catch(function () { delete mpGeCache[id]; return null; }));
    pr.then(function (r) {
      var th = r && r.ok && r.thread;
      if (!th) return fail();
      c.classList.remove("is-loading");
      if (r.locked) { who.textContent = "Globe"; l2.textContent = "Members-only post"; return; }
      if (th.author && window.mpHide && mpHide.is(th.author)) { c.classList.add("is-na"); who.textContent = "Globe"; l2.textContent = "Post made by a hidden user"; return; }
      who.textContent = mpAt(th.author || "unknown") + (th.createdAt ? " \u00b7 " + mpGeAgo(th.createdAt) : "");
      var body = String(th.content || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
      l2.textContent = th.title ? th.title + (body ? " \u2014 " + body : "") : body;
      var img = mpGpThumbUrl(th.thumb);
      if (img && /^(https?:|\/|data:image)/i.test(img)) { var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.src = img; im.onerror = function () { im.remove(); }; pic.appendChild(im); }
      else { try { var av = J(th.author, th.authorAvatar, "xs", th.hasAvatarImg ? th.avatarV : void 0); av && (pic.appendChild(av), pic.classList.add("is-av")); } catch (_) {} }
      c.setAttribute("aria-label", "Globe post by " + mpAt(th.author) + ": " + (th.title || ""));
    });
  }

  /* Official Apple Music excerpt: play once, then hold the final wordmark. */
  var mpAmSeq = 0;
  function mpAmStart(card) {
    if (!card || card._mpAmOn) return;
    card._mpAmOn = !0;
    try {
      if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    } catch (_) {}
    var showing = !1,
      timer = null,
      xfTimer = null,
      onScreen = !0,
      pageOn = !document.hidden,
      stagger = (mpAmSeq++ % 8) * 480,
      first = !0,
      playbackEpoch = 0;
    function clear() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }
    function xfEnd() {
      if (xfTimer) {
        clearTimeout(xfTimer);
        xfTimer = null;
      }
      card.classList.remove("is-xf");
    }
    async function flip() {
      var epoch = ++playbackEpoch;
      var video = card.querySelector(".chat-np-official");
      if (!showing && video) {
        video.classList.remove("is-playing");
        try {
          mpAmWarm();
          if (video.currentTime && video.readyState < 2) video.currentTime = 0;
          else if (video.readyState >= 2 && video.currentTime > 0.04) video.currentTime = 0;
          // Keep the text visible until a solid keyed frame is on the canvas, so
          // a black/empty first film frame cannot flash through the crossfade.
          var playing = video.play();
          var started = await Promise.race([
            Promise.resolve(playing).then(function () { return true; }, function () { return false; }),
            new Promise(function (resolve) { setTimeout(function () { resolve(false); }, 1500); })
          ]);
          if (epoch !== playbackEpoch || !onScreen || !pageOn || !card.isConnected) return;
          var keyed = card.querySelector(".chat-np-official-key"),
            host = card.querySelector(".chat-np-am-mark");
          if (started) {
            await new Promise(function (resolve) {
              // A stalled decoder may never issue another video frame.
              var done = false, deadline = setTimeout(finish, 1500);
              function finish() {
                done = true;
                clearTimeout(deadline);
                resolve();
              }
              function check() {
                if (done) return;
                if (epoch !== playbackEpoch) return finish();
                if (keyed && video.readyState >= 2 && mpAmKey(keyed, video) && keyed._mpCover >= 0.035) {
                  host && host.classList.add("is-keyed");
                  video.classList.add("is-playing");
                  return finish();
                }
                video.requestVideoFrameCallback ? video.requestVideoFrameCallback(check) : requestAnimationFrame(check);
              }
              check();
            });
          }
          if (epoch !== playbackEpoch || !onScreen || !pageOn || !card.isConnected) return;
          if (!video.classList.contains("is-playing")) {
            video.pause();
            keyed && keyed._mpStill && keyed._mpStill();
          }
        } catch (_) { video.pause(); }
      } else if (video) video.pause();
      if (epoch !== playbackEpoch || !onScreen || !pageOn || !card.isConnected) return;
      var keyed = card.querySelector(".chat-np-official-key");
      if (keyed && keyed._mpInk !== mpAmKeyInk(keyed)) mpAmKeyRedraw(keyed);
      if (!showing && keyed) {
        /* prewarm: key the current film frame and let it composite before the fade-in */
        try { if (video && video.classList.contains("is-playing") && video.readyState >= 2 && mpAmKey(keyed, video)) { var host = card.querySelector(".chat-np-am-mark"); host && host.classList.add("is-keyed"); } } catch (_) {}
        card.classList.add("is-xf");
        await new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); });
        if (epoch !== playbackEpoch || !onScreen || !pageOn || !card.isConnected) { card.classList.remove("is-xf"); return; }
      }
      showing = !showing;
      if (xfTimer) clearTimeout(xfTimer);
      card.classList.add("is-xf");
      card.classList.toggle("show-am", showing);
      /* will-change only while the ~510ms crossfade runs */
      xfTimer = setTimeout(xfEnd, 560);
    }
    function arm() {
      clear();
      if (!onScreen || !pageOn) return;
      var wait = showing ? 2500 : first ? 5000 + stagger : 5000;
      timer = setTimeout(function () {
        first = !1;
        flip().then(function () { if (onScreen && pageOn && card.isConnected) arm(); });
      }, wait);
    }
    function pauseOff() {
      playbackEpoch++;
      var video = card.querySelector(".chat-np-official");
      if (video) video.pause();
      clear();
      xfEnd();
      if (showing) {
        showing = !1;
        card.classList.remove("show-am");
      }
    }
    try {
      var io = new IntersectionObserver(
        function (ents) {
          onScreen = !!(ents[0] && ents[0].isIntersecting);
          onScreen && pageOn ? arm() : pauseOff();
        },
        { threshold: 0.2 }
      );
      io.observe(card);
    } catch (_) {
      onScreen = !0;
    }
    document.addEventListener("visibilitychange", function () {
      pageOn = !document.hidden;
      pageOn && onScreen ? arm() : pauseOff();
    });
    arm();
  }
  function mpAmWarm() {
    if (window.__mpAmWarm) return;
    window.__mpAmWarm = 1;
    ["/assets/apple-music/official-wordmark.webp?v=2", "/assets/apple-music/official-icon-still.webp?v=1"].forEach(function (src) {
      var img = new Image();
      img.decoding = "async";
      img.src = src;
      if (img.decode) img.decode().catch(function () {});
    });
    ["/assets/apple-music/official-wordmark.mp4?v=1", "/assets/apple-music/official-icon-loop.mp4?v=1"].forEach(function (src) {
      var v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.src = src;
      try { v.load(); } catch (_) {}
    });
  }
  function mpAmBuildMark() {
    mpAmWarm();
    var mark = document.createElement("span");
    mark.className = "chat-np-am-mark";
    var poster = document.createElement("img");
    poster.className = "chat-np-official-still";
    poster.src = "/assets/apple-music/official-wordmark.webp?v=2";
    poster.alt = "";
    mark.appendChild(poster);
    var video = document.createElement("video");
    video.className = "chat-np-official";
    video.muted = true;
    video.playsInline = true;
    video.loop = false;
    video.preload = "auto";
    video.poster = "/assets/apple-music/official-wordmark.webp?v=2";
    video.src = "/assets/apple-music/official-wordmark.mp4?v=1";
    video.setAttribute("aria-hidden", "true");
    mark.appendChild(video);
    var key = document.createElement("canvas");
    key.className = "chat-np-official-key";
    key.width = 384;
    key.height = 124;
    key.setAttribute("aria-hidden", "true");
    mark.appendChild(key);
    mpAmKeyWire(mark, key, video, poster);
    return mark;
  }
  // Apple's films are bright artwork on black. Blend modes on video layers are
  // unreliable on iOS (a translucent box shows), so convert the black to real
  // alpha in a small canvas. Light text colour gets a hue-kept dark version.
  var mpAmKeys = [], mpAmKeyObs = null;
  function mpAmKeyInk(canvas) {
    var m = /(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)/.exec(getComputedStyle(canvas).color || "");
    return !!m && 0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3] < 128;
  }
  function mpAmKey(canvas, source) {
    var ctx = canvas._mpCtx || (canvas._mpCtx = canvas.getContext("2d", { willReadFrequently: true }));
    if (!ctx || !source) return false;
    var w = canvas.width, h = canvas.height;
    try {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(source, 0, 0, w, h);
      var img = ctx.getImageData(0, 0, w, h), d = img.data, ink = mpAmKeyInk(canvas), K = 20, S = 255 / (255 - K), edge = canvas._mpEdge;
      if (!edge) {
        // Feather the outer edge so the film's frame can never read as a box.
        var e = Math.max(2, Math.round(Math.min(w, h) * 0.06));
        edge = canvas._mpEdge = new Float32Array(w * h);
        for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) edge[y * w + x] = Math.min(1, Math.min(x, y, w - 1 - x, h - 1 - y) / e);
      }
      var cover = 0, px = d.length / 4;
      for (var i = 0; i < d.length; i += 4) {
        var r = d[i], g = d[i + 1], b = d[i + 2], hi = r > g ? (r > b ? r : b) : (g > b ? g : b);
        if (hi <= K) { d[i + 3] = 0; continue; }
        var f = 255 / (hi - K);
        r = r > K ? (r - K) * f : 0; g = g > K ? (g - K) * f : 0; b = b > K ? (b - K) * f : 0;
        if (ink) { var lo = r < g ? (r < b ? r : b) : (g < b ? g : b); r -= lo; g -= lo; b -= lo; }
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = (hi - K) * S * edge[i >> 2];
        if (d[i + 3] > 12) cover++;
      }
      canvas._mpCover = cover / px;
      // A fade-to-black or a loop reset would flash an empty canvas; keep the last solid frame.
      if (canvas._mpCover < 0.035 && canvas._mpGood) {
        ctx.putImageData(canvas._mpGood, 0, 0);
        canvas._mpLast = source;
        canvas._mpInk = ink;
        return true;
      }
      ctx.putImageData(img, 0, 0);
      if (canvas._mpCover >= 0.035) canvas._mpGood = ctx.getImageData(0, 0, w, h);
      canvas._mpLast = source;
      canvas._mpInk = ink;
      return true;
    } catch (_) { return false; }
  }
  function mpAmKeyRedraw(canvas) { return !!(canvas && canvas._mpLast) && mpAmKey(canvas, canvas._mpLast); }
  function mpAmKeyWire(host, canvas, video, still) {
    function ready() {
      if (!canvas._mpLast || canvas._mpLast === still) { if (mpAmKey(canvas, still)) host.classList.add("is-keyed"); }
    }
    still.complete && still.naturalWidth ? ready() : still.addEventListener("load", ready);
    var pumping = false, lastTime = -1;
    function tick() {
      if (video.readyState >= 2 && video.currentTime !== lastTime) { lastTime = video.currentTime; if (mpAmKey(canvas, video)) host.classList.add("is-keyed"); }
      if (video.paused || video.ended || !canvas.isConnected) { pumping = false; return; }
      video.requestVideoFrameCallback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    }
    function pump() { if (!pumping) { pumping = true; lastTime = -1; tick(); } }
    video.addEventListener("playing", pump);
    video.addEventListener("seeked", function () { if (video.paused && canvas._mpLast === video) { lastTime = -1; tick(); } });
    video.addEventListener("ended", function () { lastTime = -1; tick(); });
    canvas._mpStill = function () { mpAmKey(canvas, still); };
    mpAmKeys.push(canvas);
    if (!mpAmKeyObs && window.MutationObserver) {
      // Theme switches change the text colour; re-key paused frames to match.
      var rekey = function () {
        mpAmKeys = mpAmKeys.filter(function (c) { return c.isConnected || !c._mpSeen; });
        mpAmKeys.forEach(function (c) { if (c.isConnected) { c._mpSeen = 1; if (c._mpInk !== mpAmKeyInk(c)) mpAmKeyRedraw(c); } });
      };
      var again = function () { requestAnimationFrame(rekey); setTimeout(rekey, 500); };
      mpAmKeyObs = new MutationObserver(again);
      mpAmKeyObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
      document.body && mpAmKeyObs.observe(document.body, { attributes: true, attributeFilter: ["data-theme", "class"] });
    }
  }
  function mpAmWire(card) {
    if (!card || card.querySelector(".chat-np-meta")) return;
    var tx = card.querySelector(".chat-np-tx");
    var who = card.querySelector(".chat-np-who");
    var lines = card.querySelectorAll(".chat-np-line");
    if (!tx || lines.length < 2) return;
    var meta = document.createElement("span");
    meta.className = "chat-np-meta";
    var info = document.createElement("span");
    info.className = "chat-np-info";
    // Keep the compact text and provider mark aligned to the cover-side edge.
    if (who) info.appendChild(who);
    var body = document.createElement("span");
    body.className = "chat-np-body";
    body.appendChild(lines[0]);
    body.appendChild(lines[1]);
    info.appendChild(body);
    tx.insertBefore(meta, tx.firstChild);
    meta.appendChild(info);
    var am = document.createElement("span");
    am.className = "chat-np-am";
    am.setAttribute("aria-hidden", "true");
    am.appendChild(mpAmBuildMark());
    meta.appendChild(am);
    var sr = document.createElement("span");
    sr.className = "chat-np-am-sr";
    sr.textContent = "Powered by Apple Music";
    tx.appendChild(sr);
    mpAmStart(card);
  }

  /* Song previews (per dc): a play button on the cover of song cards in chat and the profile
     "Listening" card plays Apple's 30-second preview. One preview at a time; misery fm pauses
     while it plays and picks back up after. Tap only, never auto-play. */
  var MPPreview = (function () {
    var memo = Object.create(null), audio = null, cur = null, raf = 0, fmWas = false, fadeT = 0;
    /* Web Audio path (per dc): iOS attaches a lock-screen player to any page that played an <audio>
       element and keeps it after the clip ends. Clips decoded and played through Web Audio don't get
       one. Bytes come through the Worker (/api/preview) because Web Audio needs CORS; until that route
       answers, the <audio> element below is used. */
    var ac = null, node = null, gainN = null, t0 = 0, dur = 30, seq = 0, mode = "", bufs = Object.create(null), bufKeys = [];
    var PROXY = e + "/api/preview?u=";
    function probe(src) {
      if (mode || !(window.AudioContext || window.webkitAudioContext)) { mode = mode || "el"; return; }
      mode = "probing";
      fetch(PROXY + encodeURIComponent(src), { method: "HEAD" }).then(function (r) { mode = r.ok ? "wa" : "el"; }, function () { mode = "el"; });
    }
    function getBuf(src) {
      if (bufs[src]) return bufs[src];
      bufKeys.push(src);
      while (bufKeys.length > 4) delete bufs[bufKeys.shift()];
      return (bufs[src] = fetch(PROXY + encodeURIComponent(src))
        .then(function (r) { if (!r.ok) throw new Error("preview " + r.status); return r.arrayBuffer(); })
        .then(function (b) { return new Promise(function (res, rej) { var q = ac.decodeAudioData(b, res, rej); q && q.then && q.then(res, rej); }); })
        .catch(function (er) { delete bufs[src]; throw er; }));
    }
    function waSession(on) {
      try { navigator.audioSession && (navigator.audioSession.type = on ? "playback" : "auto"); } catch (er) {}
    }
    function playWA(btn) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!ac) ac = new AC();
      waSession(true);
      try { ac.resume && ac.resume(); } catch (er) {}
      /* a silent one-sample buffer inside the tap unlocks Web Audio on iOS */
      try { var sb = ac.createBuffer(1, 1, 22050), s0 = ac.createBufferSource(); s0.buffer = sb; s0.connect(ac.destination); s0.start(0); } catch (er) {}
      var my = ++seq;
      getBuf(btn._src).then(function (buf) {
        if (my !== seq || cur !== btn) return;
        var g = ac.createGain(), n = ac.createBufferSource(), now = ac.currentTime;
        n.buffer = buf;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.9, now + 0.25);
        n.connect(g); g.connect(ac.destination);
        n.onended = function () { node === n && stop(); };
        node = n; gainN = g; dur = buf.duration || 30; t0 = now;
        n.start(now);
        paint(btn, "play");
        raf || (raf = requestAnimationFrame(tick));
      }, function () {
        if (my !== seq || cur !== btn) return;
        mode = "el"; /* next tap uses the element */
        stop();
      });
    }
    var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.6v12.8c0 .9 1 1.4 1.7.9l9.4-6.4c.6-.4.6-1.4 0-1.8l-9.4-6.4c-.7-.5-1.7 0-1.7.9Z" fill="currentColor"/></svg>';
    var PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.4" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.4" fill="currentColor"/></svg>';
    var C = 2 * Math.PI * 15;
    function okUrl(u) {
      try { var x = new URL(u); return x.protocol === "https:" && /(^|\.)(apple\.com|mzstatic\.com)$/.test(x.hostname) ? x.href : ""; } catch (e) { return ""; }
    }
    function keyOf(song) {
      var ref = mpMusicRef(song.url);
      return ref ? ref.key : "q:" + mpNPq(song.title + " " + song.artist);
    }
    function find(song) {
      if (!song || !song.title || !song.artist) return Promise.resolve("");
      if (song.preview && okUrl(song.preview)) return Promise.resolve(okUrl(song.preview));
      var k = keyOf(song), lk = "mp-pv1:" + k;
      if (memo[k]) return memo[k];
      try {
        var hit = JSON.parse(localStorage.getItem(lk) || "null");
        if (hit && Date.now() - hit.t < 7 * 864e5) return (memo[k] = Promise.resolve(hit.u || ""));
      } catch (e) {}
      var ref = mpMusicRef(song.url), q = song.title + " " + song.artist;
      var req = ref
        ? fetch("https://itunes.apple.com/lookup?id=" + ref.id + "&entity=song&country=" + ref.country)
            .then(function (r) { return r.json(); })
            .then(function (d) { var tr = (d.results || []).find(function (x) { return String(x.trackId) === ref.id; }); return tr && tr.previewUrl; })
        : mpNPSearch(q, { limit: 10 }).then(function (list) { var m = mpNPPick(list || [], q); return m.r && m.s >= 5 ? m.r.previewUrl : ""; });
      return (memo[k] = req.then(function (u) {
        u = okUrl(u || "");
        try { localStorage.setItem(lk, JSON.stringify({ u: u, t: Date.now() })); } catch (e) {}
        return u;
      }, function () { delete memo[k]; return ""; }));
    }
    function paint(btn, state) {
      btn.classList.toggle("is-playing", state === "play");
      btn.classList.toggle("is-loading", state === "load");
      btn.setAttribute("aria-label", (state === "idle" ? "Play preview of " : "Pause preview of ") + btn._title);
      btn.setAttribute("aria-pressed", state === "idle" ? "false" : "true");
      if (state === "idle") btn._arc.style.strokeDashoffset = C;
    }
    function tick() {
      raf = 0;
      if (!cur || !(audio || node)) return;
      if (!cur.isConnected) return stop();
      var k = node ? Math.min(1, (ac.currentTime - t0) / dur) : Math.min(1, (audio.currentTime || 0) / (audio.duration || 30));
      cur._arc.style.strokeDashoffset = C * (1 - k);
      raf = requestAnimationFrame(tick);
    }
    function fmPause() {
      try { if (window.MPFM && MPFM.listening && MPFM.listening()) { fmWas = true; MPFM.listen(false); } } catch (e) {}
    }
    function fmResume() {
      if (!fmWas) return;
      fmWas = false;
      try { window.MPFM && MPFM.listen && MPFM.listen(true); } catch (e) {}
    }
    function stop(keepFm) {
      clearInterval(fadeT);
      cancelAnimationFrame(raf); raf = 0;
      seq++;
      if (node) { var n0 = node; node = null; try { n0.onended = null; n0.stop(); } catch (er) {} try { n0.disconnect(); } catch (er) {} }
      if (gainN) { try { gainN.disconnect(); } catch (er) {} gainN = null; }
      if (ac && !keepFm) { try { ac.state === "running" && ac.suspend(); } catch (er) {} waSession(false); }
      /* release the element completely so iOS drops its lock-screen player */
      if (audio) { var a0 = audio; audio = null; try { a0.pause(); } catch (e) {} a0.removeAttribute("src"); try { a0.load(); } catch (e) {} }
      var was = cur;
      cur = null;
      if (was) { paint(was, "idle"); was.closest(".mp-pv-host") && was.closest(".mp-pv-host").classList.remove("is-pv-playing"); keepFm || msOff(fmWas); }
      keepFm || fmResume();
    }
    /* iOS Control Center / lock screen (per dc): show the song and artist, not the page title and site icon.
       On stop the session goes back to misery fm (MPFM.mediaReset) so its own controls work again. */
    function msOn(btn) {
      var M = navigator.mediaSession, s = btn._song || {};
      if (!M) return;
      try {
        var art = s.art ? String(s.art).replace(/\/\d+x\d+bb\./, "/600x600bb.") : "";
        window.MediaMetadata && (M.metadata = new MediaMetadata({ title: mpMusicTitle(s.title) || s.title || "", artist: s.artist || "", album: s.album || "", artwork: art ? [{ src: art, sizes: "600x600" }] : [] }));
        M.playbackState = "playing";
        ["nexttrack", "previoustrack", "seekto", "seekbackward", "seekforward", "play"].forEach(function (a) { try { M.setActionHandler(a, null); } catch (e) {} });
        M.setActionHandler("pause", function () { stop(); });
      } catch (e) {}
    }
    /* After a preview: hand the session back to misery fm only if it was playing; otherwise clear it
       (no metadata, no handlers) so the lock-screen / Control Center player disappears (per dc). */
    function msOff(toFm) {
      var M = navigator.mediaSession;
      if (!M) return;
      try { M.metadata = null; M.playbackState = "none"; } catch (e) {}
      if (toFm) { try { window.MPFM && MPFM.mediaReset && MPFM.mediaReset(); } catch (e) {} return; }
      ["play", "pause", "nexttrack", "previoustrack", "seekto", "seekbackward", "seekforward"].forEach(function (a) { try { M.setActionHandler(a, null); } catch (e) {} });
      try { M.setPositionState && M.setPositionState(); } catch (e) {}
    }
    function play(btn) {
      if (cur === btn) return stop();
      stop(true);
      if (mode !== "wa" && !audio) {
        audio = new Audio();
        audio.preload = "none";
        audio.setAttribute("playsinline", "");
        /* events from an element that was already released (a new preview started) are ignored */
        audio.addEventListener("ended", function () { this === audio && stop(); });
        audio.addEventListener("error", function () { this === audio && cur && stop(); });
        audio.addEventListener("playing", function () { this === audio && cur && (paint(cur, "play"), raf || (raf = requestAnimationFrame(tick))); });
        audio.addEventListener("waiting", function () { this === audio && cur && paint(cur, "load"); });
      }
      cur = btn;
      paint(btn, "load");
      var host = btn.closest(".mp-pv-host");
      host && host.classList.add("is-pv-playing");
      fmPause();
      msOn(btn);
      if (mode === "wa") return playWA(btn);
      audio.src = btn._src;
      audio.volume = 0;
      var p = audio.play();
      p && p.catch && p.catch(function () { cur === btn && stop(); });
      /* short fade-in so the clip doesn't start with a click */
      var v = 0;
      fadeT = setInterval(function () { v = Math.min(1, v + 0.1); try { audio.volume = v * 0.9; } catch (e) {} v >= 1 && clearInterval(fadeT); }, 25);
    }
    document.addEventListener("visibilitychange", function () { document.hidden && cur && stop(); });
    /* host = the cover element; the button appears once a preview is known to exist */
    function attach(host, song) {
      if (!host || host.querySelector(".mp-pv")) return;
      find(song).then(function (src) {
        if (!src || !host.isConnected || host.querySelector(".mp-pv")) return;
        probe(src);
        var b = document.createElement("button");
        b.type = "button";
        b.className = "mp-pv";
        b._src = src;
        b._title = mpMusicTitle(song.title) + " by " + song.artist;
        b._song = song;
        /* both glyphs stay in the DOM so play <-> pause cross-fades instead of swapping */
        b.innerHTML = '<span class="mp-pv-disc"><svg class="mp-pv-ring" viewBox="0 0 34 34" aria-hidden="true"><circle class="mp-pv-track" cx="17" cy="17" r="15"/><circle class="mp-pv-arc" cx="17" cy="17" r="15"/></svg><span class="mp-pv-g mp-pv-play">' + PLAY + '</span><span class="mp-pv-g mp-pv-pause">' + PAUSE + "</span></span>";
        b._arc = b.querySelector(".mp-pv-arc");
        b._arc.style.strokeDasharray = C;
        paint(b, "idle");
        ["click", "pointerdown", "touchstart", "mousedown"].forEach(function (ev) {
          b.addEventListener(ev, function (e) { e.stopPropagation(); ev === "click" && (e.preventDefault(), play(b)); }, ev === "touchstart" ? { passive: true } : false);
        });
        b.addEventListener("keydown", function (e) { e.stopPropagation(); });
        host.classList.add("mp-pv-host");
        host.appendChild(b);
        requestAnimationFrame(function () { b.classList.add("is-in"); });
      });
    }
    return { attach: attach, find: find, stop: stop };
  })();
  window.MPPreview = MPPreview;

  /* "+artist song" lines (per dc: make + reliable): iOS/paste can bring a full-width or heavy plus, a zero-width
     or no-break space, or several spaces; normalise those first. "+1 ..." (numbers/phones) and anything where
     + isn't the first character stay plain text. */
  function mpPlusQuery(t) {
    var v = String(t == null ? "" : t).replace(/[\u200b-\u200d\u2060\ufeff]/g, "").replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, " ").replace(/&amp;/g, "&").trim();
    v = v.replace(/^[\uff0b\ufe62\u2795]/, "+");
    var r = /^\+(?!\d)[ \t]*([^\s+][^\n]{0,159})$/.exec(v);
    if (!r) return null;
    var q = r[1].replace(/\s+/g, " ").trim();
    return q.length >= 2 ? q : null;
  }
  function mpNowListening(e, t, n, a) {
    var ref = mpMusicRef(t), pq = ref ? null : mpPlusQuery(t), r = pq ? [null, pq] : null;
    if (!ref && !r) return;
    if (e.querySelector(".chat-np")) return;
    var o = ref ? ref.key : r[1],
      i = e.querySelector(".chat-text"),
      c = document.createElement("div");
    ((c.className = "chat-np is-loading"),
      (c.innerHTML =
        '<span class="chat-np-grad"></span><span class="chat-np-glow"></span><span class="chat-np-halo"></span><span class="chat-np-art"></span><span class="chat-np-tx"><span class="chat-np-who"></span><span class="chat-np-line"></span><span class="chat-np-line s"></span></span>'),
      e.classList.add("chat-np-bubble"),
      i && (i.hidden = !0),
      e.insertBefore(c, e.firstChild));
    var originalEmbeds = ref ? Array.from(e.querySelectorAll(".chat-embed,.chat-embed-badge")) : [];
    originalEmbeds.forEach(function (node) { node.style.display = "none"; });
    var l = c.querySelector(".chat-np-who"),
      d = document.createElement("span");
    function s() {
      var e = a && a.querySelector(".chat-avatar-img, .avatar img, img[class*=avatar]");
      if (e) {
        var t = e.cloneNode(!0);
        ((t.className = "chat-np-av"), t.removeAttribute("style"), l.insertBefore(t, l.firstChild));
      }
    }
    ((d.textContent = (n ? mpName(n) : "Someone") + " is listening to"), l.appendChild(d));
    function g(n) {
      if (ref) originalEmbeds = Array.from(e.querySelectorAll(".chat-embed,.chat-embed-badge"));
      if (!n) { originalEmbeds.forEach(function (node) { node.style.display = ""; }); c.remove(); e.classList.remove("chat-np-bubble"); if (i) i.hidden = false; return; }
      originalEmbeds.forEach(function (node) { node.remove(); });
      (s(), c.classList.remove("is-loading"));
      var a = c.querySelector(".chat-np-art"),
        r = document.createElement("img");
      var aL = (n.arts || [n.art]).filter(Boolean),
        gl = c.querySelector(".chat-np-glow");
      function ph() {
        (r.remove(), c.classList.add("no-art"), (a.innerHTML = mpMusicIcon()), (gl.style.backgroundImage = ""), (c.querySelector(".chat-np-halo").style.backgroundImage = ""), sg("linear-gradient(135deg,#3a4a6b,#5b4a7a 55%,#2f5d6e)"));
      }
      function sg(gr) {
        gr && (c.style.setProperty("--np-g", gr), requestAnimationFrame(function () { c.classList.add("has-grad"); }));
      }
      function nx() {
        var e = aL.shift();
        e
          ? ((r.src = e), (gl.style.backgroundImage = c.querySelector(".chat-np-halo").style.backgroundImage = "url(" + JSON.stringify(e) + ")"))
          : ph();
      }
      ((r.alt = ""), (r.draggable = !1), (r.onerror = nx), (r.onload = function () { mpNPGrad(r.src, function (gr) { sg(gr || "linear-gradient(135deg,#3a4a6b,#5b4a7a 55%,#2f5d6e)"); }); }), a.appendChild(r), nx());
      var d = c.querySelectorAll(".chat-np-line");
      ((d[0].textContent = mpMusicTitle(n.title)), (d[1].textContent = "by " + n.artist));
      mpAmWire(c);
      MPPreview.attach(a, n);
      if (n.url && /^https:\/\/(music|itunes)\.apple\.com\//.test(n.url)) {
        c.setAttribute("role", "link"); c.tabIndex = 0;
        function openSong(event) {
          event.stopPropagation();
          if (!document.querySelector(".chat-react-picker")) window.open(n.url, "_blank", "noopener");
        }
        c.addEventListener("click", openSong);
        c.addEventListener("keydown", function (event) { if (event.key === "Enter") { event.preventDefault(); openSong(event); } });
      }
    }
    o in mpNPv ? g(mpNPv[o]) : (ref ? mpMusicLookup(ref) : mpNPLookup(o)).then(function (e) {
      g(e);
    });
  }
  // Only remember thumbnail geometry in memory, not private media in storage.
  var mpPhotoSizes = new Map();
  function mpFitChatPhoto(node, size) {
    if (!mpValidPhotoSize(size)) return;
    var width = Math.min(200, size[0], 260 * size[0] / size[1]);
    node.classList.add("has-known-size");
    node.style.setProperty("--chat-photo-width", "min(" + width + "px, 56vw)");
    node.style.setProperty("--chat-photo-ratio", size[0] + " / " + size[1]);
    node.style.setProperty("--chat-photo-ratio-number", size[0] / size[1]);
    node.style.setProperty("--chat-photo-native-height", size[1]);
  }
  function mpValidPhotoSize(size) {
    return !!size && size.every(function (n) { return Number.isInteger(n) && n > 0 && n <= 32768; });
  }
  function mpCachePhotoSize(id, size) {
    if (!id || !mpValidPhotoSize(size)) return;
    mpPhotoSizes.delete(id);
    if (mpPhotoSizes.size >= 150) mpPhotoSizes.delete(mpPhotoSizes.keys().next().value);
    mpPhotoSizes.set(id, size);
  }
  function mpRememberPhotoSize(node, id) {
    mpCachePhotoSize(id, [node.naturalWidth, node.naturalHeight]);
  }
  function He(t) {
    return t && t.id && /^[A-Za-z0-9]+$/.test(t.id)
      ? "video" === t.kind
        ? (((n = document.createElement("video")).src = e + "/api/media/" + t.id + "#t=0.1"),
          (n.muted = !0),
          n.setAttribute("muted", ""),
          (n.playsInline = !0),
          n.setAttribute("playsinline", ""),
          (n.disablePictureInPicture = !0),
          (n.preload = "metadata"),
          (n.className = "chat-media"),
          n)
        : "image" === t.kind
          ? ((n = document.createElement("img")),
            (n.loading = "lazy"),
            (n.decoding = "async"),
            (n.alt = ""),
            (n.className = "chat-media chat-layout-image"),
            mpFitChatPhoto(n, mpPhotoSizes.get(t.id) || [t.width, t.height]),
            n.addEventListener("load", function () { mpRememberPhotoSize(n, t.id); }, { once: true }),
            (n.onerror = function () {
              var e = document.createElement("div");
              ((e.className = "chat-unsupported chat-media chat-layout-image is-unavailable"),
                (e.textContent = "Photo unavailable."),
                mpFitChatPhoto(e, mpPhotoSizes.get(t.id) || [t.width, t.height]),
                n.parentNode && n.parentNode.replaceChild(e, n));
            }),
            (n.src = e + "/api/media/" + t.id),
            n)
          : (((n = document.createElement("div")).className = "chat-unsupported"),
            (n.textContent = "This type of file is not supported."),
            n)
      : null;
    var n;
  }
  function je(e) {
    if (!e || !e.title || !e.url) return null;
    if (MP_GE_RE.test(e.url)) return null;
    if (!/^https?:\/\//i.test(e.url)) return null;
    var t = document.createElement("a");
    if (
      ((t.className = "chat-embed"),
      (t.href = e.url),
      (t.target = "_blank"),
      (t.rel = "noopener noreferrer"),
      e.thumb)
    ) {
      var n = document.createElement("img");
      ((n.src = e.thumb),
        (n.loading = "lazy"),
        (n.alt = ""),
        (n.referrerPolicy = "no-referrer"),
        t.appendChild(n));
    }
    var a = document.createElement("span");
    a.className = "chat-embed-tx";
    var r = document.createElement("span");
    ((r.className = "chat-embed-t"), (r.textContent = e.title), a.appendChild(r));
    var o = document.createElement("span");
    return (
      (o.className = "chat-embed-p"),
      (o.textContent = e.provider || ""),
      a.appendChild(o),
      t.appendChild(a),
      t
    );
  }
  var Re = {
    "music.apple.com": "#fa243c",
    "open.spotify.com": "#1db954",
    "youtube.com": "#ff0000",
    "www.youtube.com": "#ff0000",
    "youtu.be": "#ff0000",
    "x.com": "#e7e9ea",
    "twitter.com": "#1d9bf0",
    "instagram.com": "#e1306c",
    "www.instagram.com": "#e1306c",
    "tiktok.com": "#fe2c55",
    "www.tiktok.com": "#fe2c55",
    "soundcloud.com": "#ff5500",
    "genius.com": "#ffff64",
    "www.genius.com": "#ffff64",
  };
  function Be(e) {
    if (!e || !e.url) return null;
    if (MP_GE_RE.test(e.url)) return null;
    var t = "";
    try {
      t = new URL(e.url).hostname;
    } catch (e) {
      return null;
    }
    if (!t) return null;
    var n = document.createElement("span");
    n.className = "chat-embed-badge";
    var a = Re[t] || Re[t.replace(/^www\./, "")];
    if (a) {
      var r = parseInt(a.slice(1, 3), 16),
        o = parseInt(a.slice(3, 5), 16),
        i = parseInt(a.slice(5, 7), 16);
      n.style.setProperty("--badge-glow", "rgba(" + r + "," + o + "," + i + ",0.35)");
    }
    var c = document.createElement("img");
    return (
      (c.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(t) + "&sz=64"),
      (c.alt = ""),
      (c.loading = "lazy"),
      (c.referrerPolicy = "no-referrer"),
      n.appendChild(c),
      n
    );
  }
  var mpDMOlderHistory = new Map(), mpDeletedChatIds = new Set(), mpDMOlderFrame = 0, mpDMOlderTimer = 0;
  var Ue = [],
    De = Object.create(null),
    ze = !1;
  function Fe(e, t, place) {
    if (e && e.id && !e.deleted && !u[e.id]) {
      ((u[e.id] = !0), (De[e.id] = e));
      for (var n = 0; n < Ue.length; n++)
        if (Ue[n] && Ue[n].id === e.id) {
          Ue.splice(n, 1);
          break;
        }
      (e.user && Ge[e.user] && (delete Ge[e.user], nt()),
        !e.threadId && e.ts && e.ts > m && 0 !== String(e.id).indexOf("opt-") && (m = e.ts));
      var a = window.__chatBatchRoot || Le();
      if (a) {
        /* Speed: "am I at the bottom" forces a layout; it is only used outside batch loads. */
        var dmView = window.MPDM && MPDM.target ? MPDM.target() : null;
        var inView = e.threadId ? e.threadId === dmView : !(window.MPDM && MPDM.state.mode === "dms");
        var r = !window.__chatBatchLoading && inView && Se(),
          o = document.createElement("div");
        if (
          ((o.className =
            "chat-msg" +
            (s && e.user === s.username ? " mine" : "") +
            (F(e.user) ? " owner-msg" : "") +
            (V(e.user) ? " kitty-msg" : "")),
          e.private && o.classList.add("chat-private"),
          o.setAttribute("data-id", e.id),
          o.tabIndex = 0,
          o.setAttribute("data-user", e.user || ""),
          e.threadId && o.setAttribute("data-dm", e.threadId),
          mpPwTake(e),
          mpPwApply(o, e.user),
          e.ts && o.setAttribute("data-ts", String(e.ts)),
          e.user &&
            (Je[e.user.toLowerCase()] = {
              avatar: e.avatar,
              hasImg: !(void 0 === e.av && (e.user !== (s && s.username) || void 0 === X())),
              imgV: void 0 !== e.av ? e.av : e.user === (s && s.username) ? X() : void 0,
              username: e.user,
            }),
          o.classList.contains("mine"))
        ) {
          var i = document.createElement("div");
          var gC = !e.media && mpGifEl(e.text);
          var l = gC ? "" : e.embed ? Oe(e.text) : e.text;
          i.className = "chat-bubble" + (e.media ? " chat-bubble-media" : "");
          var c = gC || He(e.media),
            cP = mpPhotoCard(c);
          cP && !l ? ((i.className = "chat-bubble chat-photo-only"), i.appendChild(cP)) : !cP && c && i.appendChild(c);
          if (l) {
            var d = document.createElement("div");
            ((d.className = "chat-text"), (d.innerHTML = _e(l)), i.appendChild(d));
          }
          var p = gC ? null : je(e.embed);
          p && i.appendChild(p);
          var h = gC ? null : Be(e.embed);
          if ((h && i.appendChild(h), F(e.user) && Z(i), V(e.user) && W(i), e.reactions)) {
            var v = ye(e.id, e.reactions);
            v && i.appendChild(v);
          }
          if (cP && l) {
            ((i.className = "chat-bubble"), o.classList.add("chat-photo-text"));
            var cW = document.createElement("div");
            ((cW.className = "chat-photo-col"), cW.appendChild(cP), cW.appendChild(i), mpMineMain(o, e).appendChild(cW));
          } else (!e.media && mpNowListening(i, mpMusicRef(e.text) ? e.text : l, e.user, o), mpGlobeEmbed(i, e.text), mpPollRender(i, e), mpMineMain(o, e).appendChild(i));
          var f = J(e.user, e.avatar, "sm", void 0 !== e.av ? e.av : X()),
            g = _(e);
          (g && f.insertAdjacentHTML("beforeend", g), ee(f, e.user), o.appendChild(f));
        } else {
          var b = J(e.user, e.avatar, null, void 0 !== e.av ? e.av : void 0),
            y = _(e);
          (y && b.insertAdjacentHTML("beforeend", y), ee(b, e.user), o.appendChild(b));
          var w = document.createElement("div");
          w.className = "chat-msg-main";
          var C = document.createElement("div");
          C.className = "chat-msg-head";
          var x = document.createElement("strong");
          ((x.textContent = mpName(e.user) || "?"), C.appendChild(x));
          var E = document.createElement("span");
          ((E.className = "chat-time"),
            (E.textContent = e.ts
              ? (function (e) {
                  var t = Math.max(1, Math.floor((Date.now() - e) / 1e3));
                  if (t < 60) return t + "s";
                  var n = Math.floor(t / 60);
                  if (n < 60) return n + "m";
                  var a = Math.floor(n / 60);
                  if (a < 24) return a + "h";
                  var r = Math.floor(a / 24);
                  return r < 7 ? r + "d" : new Date(e).toLocaleDateString();
                })(e.ts)
              : ""),
            C.appendChild(E),
            w.appendChild(C));
          var k = document.createElement("div");
          var gL = !e.media && mpGifEl(e.text);
          var S = gL ? "" : e.embed ? Oe(e.text) : e.text;
          k.className = "chat-bubble" + (e.media ? " chat-bubble-media" : "");
          var L = gL || He(e.media),
            LP = mpPhotoCard(L);
          LP && !S ? ((k.className = "chat-bubble chat-photo-only"), k.appendChild(LP)) : !LP && L && k.appendChild(L);
          LP && S && ((k.className = "chat-bubble"), o.classList.add("chat-photo-text"), w.appendChild(LP));
          if (S) {
            var M = document.createElement("div");
            ((M.className = "chat-text"), (M.innerHTML = _e(S)), k.appendChild(M));
          }
          var T = gL ? null : je(e.embed);
          T && k.appendChild(T);
          var A = gL ? null : Be(e.embed);
          if ((A && k.appendChild(A), F(e.user) && Z(k), V(e.user) && W(k), e.reactions)) {
            var N = ye(e.id, e.reactions);
            N && k.appendChild(N);
          }
          (!e.media && mpNowListening(k, mpMusicRef(e.text) ? e.text : S, e.user, o), mpGlobeEmbed(k, e.text), mpPollRender(k, e), w.appendChild(k), o.appendChild(w));
        }
        if(e.replyTo) mpPlaceReply(o, e);
        if (
          (!window.__chatBatchLoading && e.ts && Date.now() - e.ts < 2e3 && o.classList.add("chat-msg-in"),
          (place ? place(o) : (function () {
            for (
              var t = e.ts || 0, n = a.querySelectorAll(".chat-msg:not(.chat-typing-msg)"), r = 0;
              r < n.length;
              r++
            ) {
              if ((parseInt(n[r].getAttribute("data-ts") || "0", 10) || 0) > t)
                return void a.insertBefore(o, n[r]);
            }
            a.appendChild(o);
          })()),
          !window.__chatBatchLoading && mpPhotoStack(a, e.threadId),
          e.private && mpPMCaption(o, e),
          !window.__chatBatchLoading &&
          a.querySelectorAll(".chat-typing-msg").forEach(function (e) {
            a.appendChild(e);
          }),
          !window.__chatBatchLoading && mpClampMsg(o),
          !t && !window.__chatBatchLoading && r)
        ) {
          var lane = e.threadId ? '.chat-msg[data-dm="' + CSS.escape(e.threadId) + '"]' : ".chat-msg:not(.chat-typing-msg):not([data-dm])";
          for (var P = a.querySelectorAll(lane); P.length > 100;) {
            var I = P[0],
              q = I.getAttribute("data-id");
            (q && De[q] && Ue.push(De[q]),
              q && delete u[q],
              I.remove(),
              (P = a.querySelectorAll(lane)));
          }
        }
        // Never issue smooth and instant scrolls in the same message update.
        if (r && Te()) Ae(true);
        if (!window.__chatBatchLoading) {
          if (a.querySelector('.chat-reply-quote[aria-disabled="true"]')) mpResyncQuotes(e.id);
          qe();
        }
      }
    }
  }
  function mpClampMsg(row) {
    if (row) mpClampBatch([row]);
  }
  function mpClampBatch(rows) {
    var pending = [];
    rows.forEach(function (row) {
      row.querySelectorAll(".chat-text:not([data-clamped])").forEach(function (text) {
        text.dataset.clamped = "1";
        text.classList.add("clamped");
        pending.push(text);
      });
    });
    // One layout for a history batch, not a forced layout between every bubble.
    var overflow = pending.map(function (text) { return text.scrollHeight > text.clientHeight + 4; });
    pending.forEach(function (text, i) {
      if (overflow[i]) inlineExpand(text);
      else text.classList.remove("clamped");
    });
  }
  var chatExpandSeq=0;
  function inlineExpand(text){
    const more=document.createElement("button"),label=document.createElement("span");
    const chevron=document.createElementNS("http://www.w3.org/2000/svg","svg"),path=document.createElementNS("http://www.w3.org/2000/svg","path");
    more.type="button";more.className="chat-more";label.textContent="See more";
    chevron.setAttribute("viewBox","0 0 12 12");chevron.setAttribute("aria-hidden","true");
    path.setAttribute("d","m3 4.5 3 3 3-3");chevron.appendChild(path);more.append(label,chevron);
    text.id=text.id||"chat-more-text-"+(++chatExpandSeq);
    more.setAttribute("aria-controls",text.id);more.setAttribute("aria-expanded","false");
    text.after(more);
    function toggle(e){
      if(e.target.closest("a")||window.getSelection()?.toString())return;
      e.stopPropagation();
      const from=text.getBoundingClientRect().height;
      const bottom=more.getBoundingClientRect().bottom;
      function reveal(){
        const dock=document.querySelector("#mp-dock");
        const limit=Math.min(innerHeight,dock?.getBoundingClientRect().top||innerHeight)-12;
        const delta=more.getBoundingClientRect().bottom-limit;
        if(bottom<=innerHeight&&delta>0)window.scrollBy({top:delta,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
      }
      text.getAnimations().forEach(a=>a.cancel());
      const folded=more.getAttribute("aria-expanded")==="true";text.classList.toggle("clamped",folded);
      label.textContent=folded?"See more":"See less";more.setAttribute("aria-expanded",String(!folded));
      const to=text.offsetHeight;
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
        text.classList.remove("clamped");
        const anim=text.animate([{height:from+"px"},{height:to+"px"}],{duration:300,easing:"cubic-bezier(.32,.72,0,1)"});
        anim.onfinish=()=>{text.classList.toggle("clamped",folded);reveal();};
      }else reveal();
    }
    more.onclick=toggle;text.addEventListener("click",toggle);
  }
  // Draw only the newest screenfuls for a cold DM. Keep the rest in memory
  // and prepend it when needed, restoring the visible row's screen position.
  // No message is discarded, and no extra history request is required.
  function mpStageOlderDM(id, sorted, current, known) {
    var pending = mpDMOlderHistory.get(id), coldLimit = 28;
    if (!pending && current.length < 4 && sorted.length > coldLimit) {
      pending = new Map();
      mpDMOlderHistory.set(id,pending);
      sorted.slice(0,-coldLimit).forEach(function(m){if(!known.has(String(m.id)))stash(m);});
      return sorted.slice(-coldLimit);
    }
    if (!pending?.size) return sorted;
    var floor = Number(current[0]?.dataset.ts) || 0;
    return sorted.filter(function(m) {
      if (!known.has(String(m.id)) && (pending.has(String(m.id)) || (floor && m.ts < floor))) {
        stash(m);
        return false;
      }
      return true;
    });
    function stash(m) {
      var key=String(m.id), item=Object.assign({},m,{threadId:id});
      pending.set(key,item);
      if (!u[key]) De[key]=item;
    }
  }
  function mpQueueOlderDM() {
    if (!mpDMOlderFrame && window.MPDM?.target() && mpDMOlderHistory.get(MPDM.target())?.size)
      mpDMOlderFrame=requestAnimationFrame(mpFillOlderDM);
  }
  function mpFillOlderDM() {
    mpDMOlderFrame=0;
    var id=window.MPDM?.target(), pending=mpDMOlderHistory.get(id), box=Le();
    if (!id || !pending?.size || !box || !c.closest("#journal.on") ||
        box.getAttribute("aria-busy")==="true" || window.__chatBatchLoading ||
        window.scrollY > Math.max(450,innerHeight*.8)) return;
    var elapsed=Date.now()-mpLastScroll;
    if (window.scrollY>24 && elapsed<110) {
      clearTimeout(mpDMOlderTimer);
      mpDMOlderTimer=setTimeout(mpQueueOlderDM,115-elapsed);
      return;
    }
    var first=box.querySelector('.chat-msg[data-dm="'+CSS.escape(id)+'"]'), top=first?.getBoundingClientRect().top;
    var batch=Array.from(pending.values()).sort(function(a,b){return(a.ts||0)-(b.ts||0);}).slice(-18);
    batch.forEach(function(m){pending.delete(String(m.id));});
    if (!pending.size) mpDMOlderHistory.delete(id);
    mpIngestDM(id,batch,false);
    document.dispatchEvent(new CustomEvent("mp-chat-older-dm",{detail:id}));
    if(first?.isConnected && Number.isFinite(top)) {
      var delta=first.getBoundingClientRect().top-top;
      if(delta>0)window.scrollBy({top:delta,behavior:"instant"});
    }
  }
  window.addEventListener("scroll",mpQueueOlderDM,{passive:true});
  function mpIngestDM(id, list, snapshot) {
    var bx = Le();
    if(!bx)return;
    var base='.chat-msg[data-dm="' + CSS.escape(id) + '"]';
    var current = Array.from(bx.querySelectorAll(base));
    var known = new Set(current.map(function (node) { return node.dataset.id; }));
    var sorted = (list || []).filter(function (m) { return m?.id && !m.deleted && !mpDeletedChatIds.has(String(m.id)); }).sort(function (x,y) { return (x.ts||0)-(y.ts||0); });
    if (snapshot) sorted = mpStageOlderDM(id,sorted,current,known);
    var added = [], cursor = 0, wasBatching = window.__chatBatchLoading, fragment = null, anchor = null;
    var typing = bx.querySelector(".chat-typing-msg");
    function flush() {
      if (!fragment) return;
      bx.insertBefore(fragment,anchor?.parentNode===bx?anchor:null);
      fragment = null;
    }
    // The snapshot is sorted; walk existing rows once and lay out new bubbles as one batch.
    window.__chatBatchLoading = true;
    try {
      sorted.forEach(function (m) {
        if (!m?.id || known.has(String(m.id))) return;
        var message = Object.assign({}, m, {threadId:id});
        if (mpAcceptChatSend(message)) return;
        while (cursor < current.length && (current[cursor].parentNode !== bx || (+current[cursor].dataset.ts || 0) <= (m.ts || 0))) cursor++;
        delete u[m.id];
        Fe(message, true, function (node) {
          // A recent snapshot row is history here, not a second live
          // pop animation running underneath the conversation handoff.
          node.classList.remove("chat-msg-in");
          var next = current[cursor] || typing;
          if (fragment && anchor !== next) flush();
          if (!fragment) { fragment=document.createDocumentFragment(); anchor=next; }
          fragment.append(node);
          known.add(String(m.id));
          added.push(node);
        });
      });
    } finally {
      flush();
      window.__chatBatchLoading = wasBatching;
    }
    if (added.length) {
      mpClampBatch(added);
      mpPhotoStack(bx,id);
      mpGroupMsgs(bx,id);
      if(bx.querySelector('.chat-reply-quote[aria-disabled="true"]')) mpResyncQuotes();
      qe();
    }
  }
  function Ve() {
    var e = document.getElementById("msg-popup");
    e && e.parentNode && e.parentNode.removeChild(e);
  }
  var We = Object.create(null);
  function mpAcceptChatSend(e) {
    if(!e||!s||pwKey(e.user)!==pwKey(s.username)||!e.cid||!e.id)return false;
    var rec=We[e.cid];if(!rec||rec.token!==d)return false;
    if(!e.deleted&&((e.threadId||null)!==rec.lane||(e.to?pwKey(e.to):null)!==rec.to))return false;
    var prev=rec.tempId,node=c.querySelector('.chat-msg[data-id="'+CSS.escape(prev)+'"]');
    delete We[e.cid];rec.settle();
    if(e.deleted){Ze(prev);return true;}
    if(!node){delete De[prev];delete u[prev];return false;}
    if(u[e.id]&&e.id!==prev){node.remove();delete De[prev];delete u[prev];mpGroupNow(Le()?.firstElementChild);return true;}
    node.setAttribute("data-id",e.id);if(e.ts)node.setAttribute("data-ts",String(e.ts));
    if (e.threadId && e.ts && node.parentElement) {
      var prior = null, later = null, crossed = false, misplaced = false;
      for (var peer = node.parentElement.firstElementChild; peer; peer = peer.nextElementSibling) {
        if (peer === node) { crossed = true; continue; }
        if (peer.dataset.dm !== e.threadId || !peer.dataset.ts) continue;
        if (+peer.dataset.ts > e.ts) { later = peer; misplaced = misplaced || !crossed; break; }
        prior = peer;
        misplaced = misplaced || crossed;
      }
      if (misplaced) { if (later) later.before(node); else if (prior) prior.after(node); }
    }
    node.classList.remove("is-failed");node.querySelector(".chat-failed")?.remove();
    mpGroupNow(node);if("pw" in e)mpPwSet(e.user,e.pw);
    if((De[prev]?.replyTo||null)!==(e.replyTo||null)){
      node.querySelector(".chat-reply-quote")?.remove();
      mpPlaceReply(node, e);
    }
    De[e.id]=e;delete De[prev];u[e.id]=true;delete u[prev];if(!e.threadId&&e.ts&&e.ts>m)m=e.ts;
    return true;
  }
  function Ze(e) {
    var key=String(e);
    mpDeletedChatIds.add(key);
    if (mpDeletedChatIds.size>512) mpDeletedChatIds.delete(mpDeletedChatIds.values().next().value);
    mpDMOlderHistory.forEach(function (rows) { rows.delete(key); });
    var t = c.querySelector('.chat-msg[data-id="' + CSS.escape(e) + '"]');
    (t && t.parentNode && t.parentNode.removeChild(t), u[e] && delete u[e], De[e] && delete De[e]);
    if(c.querySelector(".chat-reply-quote"))mpResyncQuotes(key);
    document.dispatchEvent(new CustomEvent("mp-chat-reply-removed",{detail:key}));
  }
  var Ge = Object.create(null),
    Ye = null,
    Je = Object.create(null);
  function Xe(e) {
    var changed = window.MPOnlineCount !== e;
    window.MPOnlineCount = e;
    if (changed) document.dispatchEvent(new Event("mp-chat-online-count"));
    var t = document.querySelector(".dashboard-online-badge .live-num");
    t && (t.textContent = e);
    var n = document.querySelector(".dashboard-online-badge");
    n && (n.hidden = !(e > 0));
    if (window.MPDock && MPDock.online) MPDock.online(s ? Math.max(1, e) : 0);
    var a = c.querySelector(".chat-online");
    if (a) {
      var r = e;
      if ((s && r < 1 && (r = 1), r > 0)) {
        a.hidden = !1;
        var o = a.querySelector(".chat-online-num");
        (o && (o.textContent = r),
          a.dataset.bound || ((a.dataset.bound = "1"), a.addEventListener("click", et)));
      } else a.hidden = !0;
    }
  }
  !(function () {
    if (!document.getElementById("onlinePulseStyle")) {
      var e = document.createElement("style");
      ((e.id = "onlinePulseStyle"),
        (e.textContent =
          "@keyframes onlinePulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.06);opacity:.85}}@keyframes onlineDotPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.3);opacity:.7}}"),
        document.head.appendChild(e));
    }
  })();
  var Qe = null;
  function $e() {
    if (Qe && Qe._sheet) { var sh = Qe._sheet; Qe = null; sh.close(); return; }
    (Qe && Qe.parentNode && Qe.parentNode.removeChild(Qe),
      (Qe = null),
      document.removeEventListener("click", Ke));
  }
  function Ke(e) {
    if (Qe && !Qe.contains(e.target)) {
      var t = c.querySelector(".chat-online");
      if (t && (e.target === t || t.contains(e.target))) return;
      $e();
    }
  }
  function et() {
    if ((ht(), Qe)) $e();
    else {
      var e = c.querySelector(".chat-online"),
        dock = document.documentElement.classList.contains("mp-bnav") && window.MPProfiles && MPProfiles.openSheet && document.getElementById("mp-dock");
      if (dock) {
        /* Bottom dock: the online list grows out of the dock like the other menus. */
        var sheet = MPProfiles.openSheet({ title: "Online now", owner: "online", bodyClass: "mp-online-list", onClose: function () { if (Qe && Qe._sheet === sheet) Qe = null; } });
        if (!sheet) return;
        Qe = sheet.body;
        Qe._sheet = sheet;
        var r = document.createElement("div");
        ((r.style.cssText = "font-size:13px;opacity:.6;text-align:center;padding:16px;"), (r.textContent = "Loading…"), Qe.appendChild(r));
        var o = Qe;
      }
      if (!dock && e) {
        (Qe = document.createElement("div")).className = "chat-me-menu online-dropdown";
        var t = c.querySelector(".chat-head"),
          n = e.getBoundingClientRect(),
          a = 8;
        if (t) a = t.getBoundingClientRect().bottom + 8;
        else a = n.bottom + 8;
        ((Qe.style.cssText =
          "position:fixed;left:" +
          Math.max(8, n.left) +
          "px;top:" +
          a +
          "px;min-width:200px;max-width:280px;max-height:300px;overflow-y:auto;z-index:300;"),
          (Qe.innerHTML = ""));
        var r = document.createElement("div");
        ((r.style.cssText = "font-size:13px;opacity:.6;text-align:center;padding:16px;"),
          (r.textContent = "Loading…"),
          Qe.appendChild(r),
          document.body.appendChild(Qe),
          setTimeout(function () {
            document.addEventListener("click", Ke);
          }, 10));
        var o = Qe;
      }
      if (o) {
        E("/api/online")
          .then(function (e) {
            if (o === Qe)
              if (((o.innerHTML = ""), e && e.ok && Array.isArray(e.users) && e.users.length))
                e.users.forEach(function (e) {
                  var t = "string" == typeof e ? e : e.username || e.name || "Unknown",
                    n = document.createElement("button");
                  ((n.type = "button"),
                    (n.style.cssText =
                      "display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 12px;border:none;background:transparent;color:var(--ink);font-size:13px;font-weight:500;border-radius:9px;cursor:pointer;"));
                  var a = document.createElement("span");
                  window.MPStatus && e.username && MPStatus.note(e.username, e.status || "online");
                  /* status (per dc): the online list shows each person's status */
                  ((a.className = "nv-sico nv-s-" + (e.status || "online")), (a.style.cssText = "width:10px;height:10px;flex:none;"),
                    n.appendChild(a));
                  var r = document.createElement("span");
                  ((r.className = "chat-avatar-wrap"),
                    (r.style.cssText = "position:relative;flex:none;display:inline-flex;"));
                  try {
                    var i = J(t, e.avatar, "xs", e.avatarV);
                    if (i) {
                      var c = i.querySelector("img"),
                        s = i.querySelector("span.chat-avatar");
                      (c
                        ? (c.style.cssText =
                            "width:28px;height:28px;object-fit:cover;border-radius:50%;flex:none;display:block;")
                        : s &&
                          (s.style.cssText = "width:28px;height:28px;font-size:14px;flex:none;"),
                        r.appendChild(i));
                    }
                  } catch (e) {}
                  try {
                    var l = "object" == typeof e ? e : { username: t };
                    l.activeBadge ||
                      l.verified ||
                      !T[t] ||
                      (l = { username: t, activeBadge: T[t] });
                    var d = P(l);
                    d && r.insertAdjacentHTML("beforeend", d);
                  } catch (e) {}
                  n.appendChild(r);
                  var u = document.createElement("span");
                  ((u.style.fontWeight = "600"),
                    (u.textContent = t),
                    n.appendChild(u),
                    n.addEventListener("click", function () {
                      // from the dock's online menu the profile grows out of the same shape (morph hand-off)
                      if (o._sheet) { Qe = null; window.MPProfiles && MPProfiles.morphFrom && MPProfiles.morphFrom({}); }
                      else $e();
                      window.MPChat && MPChat.openUserSheet && MPChat.openUserSheet(t);
                    }),
                    n.addEventListener("mouseenter", function () {
                      n.style.background = "rgba(255,255,255,.06)";
                    }),
                    n.addEventListener("mouseleave", function () {
                      n.style.background = "transparent";
                    }),
                    o.appendChild(n));
                });
              else {
                var t = document.createElement("div");
                ((t.style.cssText = "font-size:13px;opacity:.6;text-align:center;padding:16px;"),
                  (t.textContent = (window.MPOnlineCount || 0) + " user(s) online"),
                  o.appendChild(t));
              }
          })
          .catch(function () {
            o.innerHTML = "";
            var e = document.createElement("div");
            ((e.style.cssText = "font-size:13px;opacity:.6;text-align:center;padding:16px;"),
              (e.textContent = (window.MPOnlineCount || 0) + " user(s) online"),
              o.appendChild(e));
          })
          .then(function () { o._sheet && o._sheet.resize(); });
      }
    }
  }
  function tt() {
    var e = Date.now(),
      t = !1;
    for (var n in Ge) e - Ge[n] > 3e3 && (delete Ge[n], (t = !0));
    (t && nt(), Object.keys(Ge).length > 0 && (clearTimeout(Ye), (Ye = setTimeout(tt, 3e3))));
  }
  function nt() {
    var e = Le();
    if (e) {
      e.querySelectorAll(".chat-typing-msg").forEach(function (e) {
        e.remove();
      });
      var t = Object.keys(Ge).slice(0, 3);
      t.length &&
        t.forEach(function (t) {
          var n = document.createElement("div");
          ((n.className = "chat-msg chat-typing-msg"), n.setAttribute("data-user", t));
          var a = Je[t.toLowerCase()],
            r = J(t, a && a.avatar, null, a ? a.imgV : void 0),
            o = _({ user: t });
          (o && r.insertAdjacentHTML("beforeend", o), ee(r, t), n.appendChild(r));
          var i = document.createElement("div");
          i.className = "chat-msg-main";
          var c = document.createElement("div");
          c.className = "chat-bubble";
          var s = document.createElement("span");
          ((s.className = "chat-typing-dots"),
            (s.innerHTML = "<i></i><i></i><i></i>"),
            c.appendChild(s),
            i.appendChild(c),
            n.appendChild(i),
            e.appendChild(n));
        });
    }
  }
  var at = 0;
  function rt() {
    if(mpPM.to||c.classList.contains("dmx-on"))return;
    var e = Date.now();
    if (!(e - at < 2e3) && ((at = e), p && 1 === p.readyState))
      try {
        p.send(JSON.stringify({ t: "typing" }));
      } catch (e) {}
  }
  function ot() {
    ((v = !1),
      (!p || (0 !== p.readyState && 1 !== p.readyState)) &&
        (f ||
          (d
            ? ((f = !0),
              (bootTake("ticket") || E("/api/ws-ticket", { method: "POST", body: {} }))
                .then(function (e) {
                  ((f = !1), v || (e && e.ticket ? it(e.ticket) : ct()));
                })
                .catch(function () {
                  ((f = !1), v || ct());
                }))
            : it(null))));
  }
  function it(t) {
    if (!v) {
      try {
        p = new WebSocket(
          (function (t) {
            return (
              e.replace(/^http/, "ws") + "/api/ws" + (t ? "?ticket=" + encodeURIComponent(t) : "")
            );
          })(t),
        );
      } catch (e) {
        return void ct();
      }
      ((p.onopen = function () {
        ((h = 0),
          dt(),
          document.dispatchEvent(new Event("mp-live-connected")),
          clearInterval(b),
          (b = setInterval(function () {
            p && 1 === p.readyState && p.send(JSON.stringify({ t: "ping" }));
          }, 25e3)),
          ut());
      }),
        (p.onmessage = function (e) {
          var t, n, a, o;
          try {
            t = JSON.parse(e.data);
          } catch (e) {
            return;
          }
          if (t && t.t && /^dm_/.test(t.t)) {
            if(!t.m?.deleted)document.dispatchEvent(new CustomEvent("mp-dm", { detail: t }));
            /* DM messages draw through the normal Chat path (reactions, powers, media); dms.js filters the list */
            if ("dm_msg" !== t.t || !t.m || window.MPDM?.isRevoked?.(t.threadId)) return;
            t = { t: "msg", m: Object.assign({ threadId: t.threadId }, t.m) };
          }
          if (t && t.t)
            if ("hello" === t.t) {
              var followHello = Se() || !c.querySelector(".chat-msg");
              ("number" == typeof t.online && Xe(t.online),
                "boolean" == typeof t.paused && st(t.paused),
                t.badges && (T = Object.assign(Object.create(null), t.badges)),
                t.you && te((s = rcKeep(t.you)).points || 0),
                t.pw && mpPwMerge(t.pw, !0),
                t.caps && t.caps.private && mpPMEnable(), t.caps && t.caps.poll && (window.mpPollOn = !0),
                t.caps?.chatReply && (mpChatReplyEnabled = true),
                Array.isArray(t.messages) && (mpIngestHistory(t.messages), mpInitialHistoryDone(d)),
                followHello && Ne(!0),
                window.MPFM && MPFM.setMe(s), mpStatusEmit());
            } else if ("status" === t.t && t.user) {
              /* status (per dc): yours from another device, or anyone's for open profiles / online list */
              if (s && s.username && pwKey(t.user) === pwKey(s.username) && t.status) s.status = t.status;
              mpStatusMap[pwKey(t.user)] = t.status || null;
              mpStatusEmit(t.user);
            } else if ("badge" === t.t && t.user) {
              t.badge ? (T[t.user] = t.badge) : delete T[t.user];
              var i = '.chat-msg[data-user="' + CSS.escape(t.user) + '"]';
              c.querySelectorAll(i).forEach(function (e) {
                !(function (e, t) {
                  var n = e.querySelector(".chat-avatar-wrap");
                  if (n) {
                    var a = n.querySelector(
                      ".chat-badge, .chat-verified, .chat-badge-kitty, .chat-badge-mask",
                    );
                    a && a.remove();
                    var r = _({ user: t });
                    r && n.insertAdjacentHTML("beforeend", r);
                  }
                })(e, t.user);
              });
            } else if ("social" === t.t) document.dispatchEvent(new Event("mp-social-updated"));
            else if (/^feed/.test(String(t.t))) document.dispatchEvent(new CustomEvent("mp-feed", { detail: t }));
            else if ("notif" === t.t && t.n) mpNotifPop(t.n);
            else if ("pw" === t.t && t.user) mpPwSet(t.user, t.pw);
            else if ("points" === t.t && t.user) s && t.user === s.username && te(t.points || 0);
            else if ("paused" === t.t && "boolean" == typeof t.paused) st(t.paused);
            else if ("ban" === t.t && t.user) {
              if (s && t.user === s.username && t.banned) {
                try {
                  localStorage.removeItem(r);
                } catch (e) {}
                ((d = null), gt(), ae());
              }
            } else if ("reload" === t.t) {
              if (
                (t.user &&
                  E("/api/user/" + encodeURIComponent(t.user))
                    .then(function (e) {
                      var n = e && e.user;
                      n &&
                        c.querySelectorAll(".chat-msg[data-user]").forEach(function (e) {
                          if (
                            e.getAttribute("data-user").toLowerCase() ===
                            String(t.user).toLowerCase()
                          ) {
                            if (n.username !== e.getAttribute("data-user")) {
                              e.setAttribute("data-user", n.username);
                              var a = e.querySelector(".chat-msg-head strong");
                              a && (a.textContent = mpName(n.username));
                            }
                            var r = e.querySelector(".chat-avatar-wrap");
                            if (r) {
                              var o = J(
                                n.username,
                                n.avatar,
                                r.classList.contains("sm") ? "sm" : null,
                                n.hasAvatarImg ? n.avatarV : void 0,
                              );
                              r.parentNode.replaceChild(o, r);
                            }
                          }
                        });
                    })
                    .catch(function () {}),
                E("/api/online")
                  .then(function (e) {
                    if (e && e.users) {
                      var t = {};
                      (e.users.forEach(function (e) {
                        t[e.username.toLowerCase()] = e;
                      }),
                        c.querySelectorAll(".chat-msg[data-user]").forEach(function (e) {
                          var n = e.getAttribute("data-user"),
                            a = t[n.toLowerCase()];
                          if (a) {
                            if (a.username !== n) {
                              e.setAttribute("data-user", a.username);
                              var r = e.querySelector(".chat-msg-head strong");
                              r && (r.textContent = mpName(a.username));
                            }
                            var o = e.querySelector(".chat-avatar-wrap");
                            if (o) {
                              var i = J(
                                a.username,
                                a.avatar,
                                o.classList.contains("sm") ? "sm" : null,
                                a.hasAvatarImg ? a.avatarV : void 0,
                              );
                              o.parentNode.replaceChild(i, o);
                            }
                          }
                        }));
                    }
                  })
                  .catch(function () {}),
                window.MPForum && MPForum.onAvatarReload)
              )
                try {
                  MPForum.onAvatarReload();
                } catch (e) {}
            } else if ("embed" === t.t && t.id && t.embed) {
              var l = c.querySelector('.chat-msg[data-id="' + CSS.escape(t.id) + '"] .chat-bubble');
              // a late link preview must not reappear under a song card, Globe card or poll that replaced it
              var npL = l && l.querySelector(".chat-np"), npWait = npL && npL.classList.contains("is-loading");
              if (l && !l.querySelector(".chat-embed") && !l.querySelector(".chat-ge,.chat-poll") && (!npL || npWait)) {
                var p = je(t.embed);
                if (p) {
                  var h = l.querySelector(".chat-text");
                  if (h) {
                    var v = Oe(h.textContent);
                    v ? (h.innerHTML = _e(v)) : h.parentNode.removeChild(h);
                  }
                  l.appendChild(p);
                  var f = Be(t.embed);
                  f && !l.querySelector(".chat-embed-badge") && l.appendChild(f);
                  // song card still looking up: keep the preview hidden; it is shown only if the lookup fails
                  npWait && [p, f].forEach(function (x) { x && (x.style.display = "none"); });
                  Ne(!1);
                }
              }
            } else if ("online" === t.t && "number" == typeof t.count) Xe(t.count);
            else if ("public_seen" === t.t) paintSeen(t);
            else if ("typing" === t.t && t.user)
              ((n = t.user),
                (a = t.avatar),
                (o = t.av),
                s &&
                  n !== s.username &&
                  ((Ge[n] = Date.now()),
                  (void 0 === a && void 0 === o) ||
                    (Je[n.toLowerCase()] = {
                      avatar: a,
                      hasImg: !(!o || 0 === o),
                      imgV: o,
                      username: n,
                    }),
                  nt(),
                  clearTimeout(Ye),
                  (Ye = setTimeout(tt, 3e3))));
            else if ("err" === t.t) {
              var g = String((t && (t.error || t.message)) || "Something went wrong.");
              // A correlated error belongs to that bubble, not a blocking global dialog.
              if(t.cid&&We[t.cid])We[t.cid].fail(g+" · Tap to retry");
              else if(!t.cid)k(g);
            } else if ("msg" === t.t) {
              mpGlobeActivity([t.m], false);
              var x = s && t.m && pwKey(t.m.user)===pwKey(s.username);
              (mpAcceptChatSend(t.m) || Fe(t.m),
                x &&
                  E("/api/me")
                    .then(function (e) {
                      e && e.user && te((s = rcKeep(e.user)).points || 0);
                    })
                    .catch(function () {}));
            } else if ("poll" === t.t && t.id && t.poll) mpPollUpdate(t.id, t.poll);
            else if ("reaction" === t.t && t.id)
              (De[t.id] && (De[t.id].reactions = t.reactions || {}), we(t.id, t.reactions || {}));
            else if ("forum" === t.t)
              document.dispatchEvent(
                new CustomEvent("mp-forum-update", {
                  detail: { kind: t.kind, threadId: t.threadId },
                }),
              );
            else if ("del" === t.t)
              !(function (e) {
                Ze(e);
                for (var t = 0; t < Ue.length; t++)
                  if (Ue[t] && Ue[t].id === e) {
                    Ue.splice(t, 1);
                    break;
                  }
              })(t.id);
            else if ("clear" === t.t) {
              // The room clear does not delete DMs on the server; leave those lanes alone.
              Ue=Ue.filter(function(msg){return msg&&msg.threadId;});
              Object.keys(De).forEach(function(key){if(!De[key]?.threadId){delete De[key];delete u[key];}});
              Object.keys(We).forEach(function(key){if(!We[key]?.lane){We[key].settle();delete We[key];}});
              Ge=Object.create(null);clearTimeout(Ye);
              c.querySelectorAll(".chat-msg:not([data-dm])").forEach(function(row){row.remove();});
              qe();
            }
        }),
        (p.onclose = ct),
        (p.onerror = function () {
          try {
            p.close();
          } catch (e) {}
        }));
    }
  }
  function ct() {
    (clearInterval(b),
      (p = null),
      v ||
        (++h >= 3 &&
          !C &&
          (function () {
            if (C) return;
            C = !0;
            var e = function () { if (!document.hidden) ut(); };
            (e(), lt(), (y = setInterval(e, 3e3)), (w = setInterval(lt, 3e4)));
          })(),
        clearTimeout(g),
        (g = setTimeout(ot, Math.min(1e3 * Math.pow(2, h), 3e4)))));
  }
  function st(e) {
    l = !!e;
    var t = c.querySelector(".chat-inputbar textarea"),
      n = c.querySelector(".chat-send"),
      a = c.querySelector(".chat-plus"),
      r = s && s.owner;
    l && !r
      ? (t && ((t.disabled = !0), (t.placeholder = "Chat is paused")),
        n && (n.style.opacity = ".4"),
        a && (a.style.opacity = ".4"),
        c.classList.add("chat-is-paused"))
      : (t && ((t.disabled = !1), (t.placeholder = "Message")),
        n && (n.style.opacity = ""),
        a && (a.style.opacity = ""),
        c.classList.remove("chat-is-paused"));
  }
  function lt() {
    E("/api/chat/status")
      .then(function (e) {
        e && "boolean" == typeof e.paused && st(e.paused);
      })
      .catch(function () {});
  }
  function dt() {
    ((C = !1), clearInterval(y), clearInterval(w));
  }
  var catchUpRequest = null;
  function ut() {
    if (catchUpRequest) return catchUpRequest;
    var token = d;
    catchUpRequest = E("/api/messages?since=" + Math.max(0, m - 1500) + "&limit=200")
      .then(function (e) {
        if (token !== d) return;
        if (e && e.badges) for (var t in e.badges) T[t] = e.badges[t];
        mpIngestHistory(e && e.messages);
      })
      .catch(function () {})
      .finally(function () { catchUpRequest = null; });
    return catchUpRequest;
  }
  function mt() {
    if (
      ((v = !0),
      (f = !1),
      clearTimeout(g),
      clearInterval(b),
      dt(),
      clearInterval(G),
      (G = null),
      (Ge = Object.create(null)),
      clearTimeout(Ye),
      p)
    ) {
      try {
        ((p.onclose = null), (p.onerror = null), p.close());
      } catch (e) {}
      p = null;
    }
    h = 0;
  }
  function liveChatCatchUp() {
    if (document.hidden || !d || !s) return;
    ut();
    if (!p || p.readyState > 1) ot();
  }
  // WebSocket is primary. A visible-page catch-up also heals missed events
  // and mobile sockets which appear OPEN after the phone resumes.
  setInterval(liveChatCatchUp, 5000);
  document.addEventListener("visibilitychange", liveChatCatchUp);
  window.addEventListener("online", liveChatCatchUp);
  window.addEventListener("focus", liveChatCatchUp);
  window.addEventListener("pageshow", liveChatCatchUp);
  var pt = null;
  function ht() {
    (pt && pt.parentNode && pt.parentNode.removeChild(pt),
      (pt = null),
      document.removeEventListener("click", ht));
  }
  /* Profile settings sheet (opened from the profile menu and, per dc, from the
     shop Globe tile via window.MPOpenProfile). */
  /* Sharing a song in public chat updates your profile's Listening to that song (per dc). */
  /* A song link, or a "+song name" line (the + prefix embed), shared publicly updates Listening. */
  function mpListenFromText(text){
    if(window.MPProfiles&&MPProfiles.songUrl&&MPProfiles.songUrl(text))return mpListenFromSong(text);
    var pq=mpPlusQuery(text);
    if(!pq)return;
    mpNPLookup(pq).then(function(n){/* only a real track link (not the search fallback) */n&&n.url&&/^https:\/\/(music|itunes)\.apple\.com\/.*([?&]i=\d+|\/song\/)/.test(n.url)&&mpListenFromSong(n.url);}).catch(function(){});
  }
  function mpListenFromSong(url){
    if(!s||!d||!url)return;
    mpProfileMusicResolve(url).then(function(r){var g=r.listening;if(!g||!g.title||!g.artist||!g.url)return null;
      if(s.listening&&s.listening.url===g.url)return null;
      return E('/api/profile',{method:'POST',body:{listening:{title:g.title,artist:g.artist,album:g.album||'',url:g.url,art:g.art||null,artistArt:g.artistArt||null,explicit:typeof g.explicit==='boolean'?g.explicit:null,provider:g.provider||null}}});
    }).then(function(r){r&&r.ok&&r.user&&(s=mpProfileSynced(rcKeep(r.user)));}).catch(function(){});
  }
  function mpProfileMusicResolve(url,signal){return E('/api/profile/music?url='+encodeURIComponent(url),{signal:signal}).then(function(r){if(!r||!r.ok||!r.listening)throw Error(r&&r.error||'Music metadata unavailable. Try again.');return r;});}
  function mpProfileSheet(e, inline) {
    if (!s) return;
    if (!inline && window.MPProfiles && MPProfiles.topBar()) {
      mpPBclose(true);
      mpPBshow(s, MPProfiles.topBar(), ++mpPBreq, false, s.username);
      mpPBel && mpPBel._edit && mpPBel._edit();
      return;
    }
    if (!inline) gt();
    var r = document.createElement("div");
    r.className = "chat-sheet-backdrop" + (e ? " backdrop-enter" : "");
    var o = document.createElement("div");
    o.className = "chat-sheet";
    var i = document.createElement("div");
    ((i.className = "chat-sheet-anim"),
      o.setAttribute("role", "dialog"),
      o.setAttribute("aria-label", "Profile"));
    var l = document.createElement("button");
    ((l.type = "button"),
      (l.className = "chat-sheet-x"),
      l.setAttribute("aria-label", "Close"),
      (l.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block" width="14" height="14" data-hi="fade"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg>'),
      (l.style.cssText =
        "position:absolute;top:10px;right:12px;width:32px;height:32px;flex:none;border-radius:999px;border:1px solid var(--stroke);background:var(--fill);color:var(--ink);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;"),
      l.addEventListener("click", inline ? inline.back : gt),
      o.appendChild(l),
      o.appendChild(z(s)));
    var d = J(s.username, s.avatar, "lg", X()),
      u = P(s);
    u && d.insertAdjacentHTML("beforeend", u);
    (d.classList.add("chat-avatar-click"),
      d.setAttribute("role", "button"),
      d.setAttribute("tabindex", "0"),
      d.setAttribute("aria-label", "Change profile photo"));
    /* the photo row (dc picked the inline chip, Dec 8): tapping the avatar or "Change" opens the picker straight away,
       and a bin beside it removes the photo with a second tap; no popup menu any more */
    var m = function (e) {
      e && e.stopPropagation();
      v.click();
    };
    /* feedback lives on the avatar itself (per dc, Dec 8): a ring spins while it uploads, then a check pops;
       removing is one tap and the avatar swaps straight away (put back if the server says no) */
    var phAv = function () { return p && p.querySelector(".chat-avatar-wrap"); };
    /* upload status rides in the bin's spot (per dc, Dec 8): it grows into an "Uploading" pill, turns into a green
       "Updated" pill, then shrinks back into the bin; the width eases between each */
    var BIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
    var phMorph = function (fn) {
      var w0 = phRm.hidden ? 0 : phRm.offsetWidth; fn(); var w1 = phRm.hidden ? 0 : phRm.offsetWidth;
      if (!phRm.animate || !w1 || Math.abs(w1 - w0) < 2 || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
      phRm.animate(w0 ? [{ width: w0 + "px" }, { width: w1 + "px" }] : [{ width: "0px", opacity: 0 }, { width: w1 + "px", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.3,1.25,.4,1)" });
      var kid = phRm.firstElementChild; kid && kid.animate && kid.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
    };
    var phT = 0;
    var phFx = function (st) {
      clearTimeout(phT);
      phMorph(function () {
        phRm.classList.remove("is-busy", "is-done");
        phRm.disabled = !1;
        phActs.classList.toggle("is-status", st === "busy" || st === "done");
        if (st === "busy") { phRm.hidden = !1; phRm.disabled = !0; phRm.classList.add("is-busy"); phRm.innerHTML = '<span class="mp-photo-spin"></span><span>Uploading</span>'; }
        else if (st === "done") { phRm.hidden = !1; phRm.classList.add("is-done"); phRm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>Updated</span>'; }
        else { phRm.innerHTML = BIN; phSync(); }
      });
      if (st === "done") phT = setTimeout(function () { phFx(null); }, 1600);
    };
    var phErr = function (msg) {
      window.mpHide && mpHide.toast ? mpHide.toast(msg) : (be.textContent = msg);
      var a = p; a && a.animate && a.animate([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "none" }], { duration: 300 });
    };
    var rmPhoto = function () {
      var keep = { hasAvatarImg: s.hasAvatarImg, avatarV: s.avatarV, url: window._myAvatarDataUrl };
      be.textContent = "";
      s.hasAvatarImg = !1; window._myAvatarDataUrl = null; h(); phSync();
      var a = phAv(); a && a.animate && a.animate([{ transform: "scale(.7)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: .6 }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.8,.3,1)" });
      E("/api/profile", { method: "POST", body: { removeAvatar: !0 } })
        .then(function (e) {
          if (e && e.ok && e.user) { window._myAvatarDataUrl = null; s = mpProfileSynced(rcKeep(e.user)); h(); phSync(); }
          else { s.hasAvatarImg = keep.hasAvatarImg; s.avatarV = keep.avatarV; window._myAvatarDataUrl = keep.url; h(); phSync(); phErr((e && e.error) || "Couldn't remove your photo"); }
        })
        .catch(function () { s.hasAvatarImg = keep.hasAvatarImg; s.avatarV = keep.avatarV; window._myAvatarDataUrl = keep.url; h(); phSync(); phErr("Couldn't reach the server"); });
    };
    var phActs = document.createElement("div");
    phActs.className = "mp-photo-acts";
    var phChange = document.createElement("button");
    phChange.type = "button"; phChange.className = "mp-photo-change";
    phChange.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.8A2.3 2.3 0 0 1 5.8 6.5h1.6l1.5-2.2h6.2l1.5 2.2h1.6a2.3 2.3 0 0 1 2.3 2.3v8.4a2.3 2.3 0 0 1-2.3 2.3H5.8a2.3 2.3 0 0 1-2.3-2.3Z"/><circle cx="12" cy="12.8" r="3.4"/></svg><span>Change</span>';
    phChange.addEventListener("click", m);
    var phRm = document.createElement("button");
    phRm.type = "button"; phRm.className = "mp-photo-rm"; phRm.setAttribute("aria-label", "Remove photo");
    phRm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
    phRm.addEventListener("click", function (e) { e.stopPropagation(); if (phRm.classList.contains("is-busy") || phRm.classList.contains("is-done")) return; rmPhoto(); });
    phActs.append(phChange, phRm);
    var phSync = function () { if (!phRm.classList.contains("is-busy") && !phRm.classList.contains("is-done")) phRm.hidden = !s.hasAvatarImg; };
    phSync();
    (d.addEventListener("click", m),
      d.addEventListener("keydown", function (e) {
        ("Enter" !== e.key && " " !== e.key) || (e.preventDefault(), m(e));
      }));
    var p = document.createElement("div");
    ((p.className = "chat-sheet-big"), p.appendChild(d), p.appendChild(phActs), o.appendChild(p));
    var h = function () {
        var e = p.querySelector(".chat-avatar-wrap");
        if (e) {
          var t = J(s.username, s.avatar, "lg", X()),
            n = P(s);
          (n && t.insertAdjacentHTML("beforeend", n),
            e.parentNode.replaceChild(t, e),
            t.classList.add("chat-avatar-click"),
            t.setAttribute("role", "button"),
            t.setAttribute("tabindex", "0"),
            t.setAttribute("aria-label", "Change avatar"),
            t.addEventListener("click", m),
            t.addEventListener("keydown", function (e) {
              ("Enter" !== e.key && " " !== e.key) || (e.preventDefault(), m(e));
            }));
        }
        var a = c.querySelector(".chat-me");
        (a &&
          ((a.innerHTML = ""),
          a.appendChild(J(s.username, s.avatar, "sm", X())),
          ne(a)),
          c
            .querySelectorAll(
              '.chat-msg[data-user="' + CSS.escape(s.username) + '"] .chat-avatar-wrap',
            )
            .forEach(function (e) {
              var t = J(s.username, s.avatar, "sm", X()),
                n = _({ user: s.username });
              (n && t.insertAdjacentHTML("beforeend", n),
                ee(t, s.username),
                e.parentNode.replaceChild(t, e));
            }));
      },
      v = document.createElement("input");
    ((v.type = "file"),
      (v.accept = "image/*"),
      (v.style.display = "none"),
      v.addEventListener("change", function () {
        var e = v.files && v.files[0];
        if (e)
          if (
            ((v.value = ""),
            ["image/jpeg", "image/png", "image/webp", "image/gif"].indexOf(e.type) < 0)
          )
            k("Choose a JPEG, PNG, WebP, or GIF image.");
          else if (e.size > 10485760) k("That image is too big (10 MB max).");
          else {
            var t = function () {
              MPProfiles.cropAvatar(o, e, function(i) {
                ((be.textContent = ""),
                  phFx("busy"),
                  E("/api/avatar", { method: "POST", body: { image: i } })
                    .then(function (e) {
                      e && e.ok
                        ? ((s.hasAvatarImg = !0),
                          (s.avatarV = e.avatarV),
                          (window._myAvatarDataUrl = i),
                          h(),
                          phSync(),
                          phFx("done"))
                        : (phFx(null), phErr((e && e.error) || "Couldn't upload your photo"));
                    })
                    .catch(function () {
                      phFx(null); phErr("Couldn't reach the server");
                    }));
              }, function(message) { be.textContent = message; });
            };
            if ("image/gif" === e.type) {
              var n = new FileReader();
              ((n.onload = function () {
                for (
                  var e = new Uint8Array(n.result || []), a = "", r = 0;
                  r < 4 && r < e.length;
                  r++
                )
                  a += String.fromCharCode(e[r]);
                "GIF8" === a ? t() : k("That file isn't a real GIF.");
              }),
                (n.onerror = function () {
                  k("Couldn't read that image.");
                }),
                n.readAsArrayBuffer(e.slice(0, 4)));
            } else t();
          }
      }));
    var f = document.createElement("div");
    ((f.className = "chat-upload-msg"), o.appendChild(f), o.appendChild(v));
    /* the username field (per dc, Dec 8): checks as you type and says why a name can't be used
       (too short, bad characters, reserved, taken) or that it's free; a change costs 500 Stars and confirms with a second tap */
    var g = document.createElement("div");
    g.className = "chat-field mp-un";
    var b = document.createElement("span");
    ((b.textContent = "Username"), g.appendChild(b));
    var unBox = document.createElement("div");
    unBox.className = "mp-un-box";
    var y = document.createElement("input");
    ((y.type = "text"),
      (y.maxLength = 16),
      (y.autocapitalize = "none"),
      (y.autocomplete = "off"),
      (y.spellcheck = !1),
      (y.value = s.username),
      y.setAttribute("aria-label", "Username"),
      y.setAttribute("aria-describedby", "mp-un-msg"));
    /* everything lives inside the field (per dc, Dec 8): a small tag on the right says why a name can't be used,
       and when it can, that tag is the compact ★ 500 button; the full sentence is kept for screen readers */
    var unTag = document.createElement("span");
    unTag.className = "mp-un-tag"; unTag.setAttribute("aria-hidden", "true");
    var unGo = document.createElement("button");
    unGo.type = "button"; unGo.className = "mp-un-go"; unGo.hidden = !0;
    var unMsg = document.createElement("span");
    unMsg.className = "mp-sr"; unMsg.id = "mp-un-msg"; unMsg.setAttribute("aria-live", "polite");
    var unCount = document.createElement("small");
    unCount.className = "mp-un-count";
    unBox.append(y, unCount, unTag, unGo, unMsg);
    g.append(unBox);
    o.appendChild(g);
    var UN_COST = 500, unT = 0, unSeq = 0, unState = "same";
    var UN_TAG = { checking: "", invalid: "", taken: "Taken", same: "", done: "" };
    var unSet = function (st, msg, html, tag) {
      unState = st; g.dataset.state = st;
      html ? (unMsg.innerHTML = msg) : (unMsg.textContent = msg);
      unTag.textContent = tag != null ? tag : UN_TAG[st] || "";
      if (st === "done") setTimeout(function () { unState === "done" && unCheck(); }, 1400);
      var can = st === "available";
      unGo.hidden = !can;
      if (can) {
        var free = y.value.trim().toLowerCase() === s.username.toLowerCase(), pts = s.points || 0, short = !free && pts < UN_COST;
        unGo.disabled = short;
        unGo.classList.remove("is-confirm");
        unGo.innerHTML = free ? "<span>Save</span>" : "<span>" + mpStar() + " " + UN_COST + "</span>";
        unGo.setAttribute("aria-label", free ? "Save" : short ? "You need " + UN_COST + " Stars to change your name" : "Change your name for " + UN_COST + " Stars");
      }
    };
    var unWhy = function (v) {
      if (v.length < 3) return "At least 3 characters";
      if (/[^a-zA-Z0-9_]/.test(v)) return "Only letters, numbers and _";
      return "";
    };
    var unCheck = function () {
      var v = y.value.trim(), seq = ++unSeq;
      unCount.textContent = v.length + "/16";
      clearTimeout(unT);
      if (v.toLowerCase() === s.username.toLowerCase()) return unSet(v === s.username ? "same" : "available", v === s.username ? "Your current name" : "Change the capitals (free)");
      var why = unWhy(v);
      if (why) return unSet("invalid", why, !1, v.length < 3 ? "3+ letters" : "a–z 0–9 _");
      if (["dc", "l", "grim", "admin", "support", "misery", "system"].indexOf(v.toLowerCase()) >= 0) return unSet("taken", "That name is reserved", !1, "Reserved");
      unSet("checking", "Checking…");
      unT = setTimeout(function () {
        E("/api/username-check?u=" + encodeURIComponent(v))
          .then(function (r) {
            if (seq !== unSeq) return;
            if (!r || !r.ok) return unSet("available", "@" + esc(mpName(v)) + " looks free", !0);
            if (typeof r.points === "number") s.points = r.points;
            if (r.state === "taken") unSet("taken", "@" + esc(mpName(v)) + " is taken", !0);
            else if (r.state === "reserved") unSet("taken", "That name is reserved", !1, "Reserved");
            else if (r.state === "invalid") unSet("invalid", "3–16 letters, numbers or _", !1, "a–z 0–9 _");
            else if (r.state === "same") unSet("same", "This is your name");
            else unSet("available", "@" + esc(mpName(v)) + " is available", !0);
          })
          .catch(function () { seq === unSeq && unSet("available", "@" + esc(mpName(v)) + " looks free", !0); });
      }, 350);
    };
    var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
    var w = function () {
      var e = y.value.trim();
      if (e === s.username) return;
      be.textContent = "";
      unGo.disabled = !0;
      unSet("checking", "Changing…");
      E("/api/profile", { method: "POST", body: { username: e } })
          .then(function (e) {
            if (e && e.ok && e.user) {
              var t = s.username;
              ((s = mpProfileSynced(rcKeep(e.user))),
                h(),
                typeof s.points === "number" && te(s.points),
                (y.value = s.username),
                unSet("done", "Name changed to @" + esc(mpName(s.username)), !0),
                window.mpHide && mpHide.toast && mpHide.toast("You're now @" + mpName(s.username)),
                t !== s.username &&
                  c.querySelectorAll(".chat-msg[data-user]").forEach(function (e) {
                    if (e.getAttribute("data-user") === t) {
                      (e.setAttribute("data-user", s.username),
                        e.classList.add("mine"));
                      var n = e.querySelector(".chat-msg-head strong");
                      n && (n.textContent = mpName(s.username));
                      var a = e.querySelector(".chat-avatar");
                      a &&
                        (a.textContent =
                          s.avatar || s.username.charAt(0).toUpperCase());
                    }
                  }));
            } else {
              var er = (e && e.error) || "Couldn't save.";
              /taken|reserved/.test(er) ? unSet("taken", er, !1, /reserved/.test(er) ? "Reserved" : "Taken") : /stars/.test(er) ? (unCheck(), window.mpHide && mpHide.toast && mpHide.toast("You need " + UN_COST + " Stars to change your name")) : (unCheck(), (be.textContent = er));
            }
          })
          .catch(function () {
            ((be.textContent = "Couldn't reach the chat server."), unCheck());
          });
    };
    unGo.addEventListener("click", function () {
      if (unState !== "available" || unGo.disabled) return;
      var v = y.value.trim();
      if (v.toLowerCase() === s.username.toLowerCase()) return w();
      mpTwoTap(unGo, "Confirm", w);
    });
    y.addEventListener("input", unCheck);
    y.addEventListener("keydown", function (e) {
      "Enter" === e.key && (e.preventDefault(), unState === "available" && !unGo.disabled ? unGo.click() : y.blur());
    });
    y.addEventListener("blur", function () {
      setTimeout(function () {
        if (document.activeElement === y || g.contains(document.activeElement)) return;
        if (unState !== "available" && unState !== "checking" && y.value.trim() !== s.username && !unGo.classList.contains("is-confirm")) { y.value = s.username; unCheck(); }
      }, 200);
    });
    unCheck();
    var C = document.createElement("div");
    ((C.className = "chat-sheet-points"),
      (C.innerHTML =
        mpStar() + ' <span>' +
        x(s.points || 0) +
        "</span> stars"),
      o.appendChild(C));
    o.appendChild(MPProfiles.badgePicker(s,{api:E,art:M,allowed:function(user,id){return id!=='robot'||user==='grim';},active:N,changed:function(user){s=mpProfileSynced(rcKeep(user));T[user.username]=N(user);h();}}));
    var A = document.createElement("div");
    ((A.className = "chat-pw-title"), (A.textContent = "Bio"), o.appendChild(A));
    var I = document.createElement("textarea");
    ((I.className = "chat-bio"),
      I.setAttribute("aria-label", "Bio"),
      (I.maxLength = 250),
      (I.rows = 3),
      (I.placeholder = "Tell the chat a little about yourself…"),
      (I.value = s.bio || ""),
      o.appendChild(I));
    var q = document.createElement("div");
    ((q.className = "chat-bio-count"), o.appendChild(q));
    var O = function () {
      q.textContent = I.value.length + "/250";
    };
    (I.addEventListener("input", O), O());
    var H = function () {
      var e = I.value.trim().slice(0, 250);
      e !== (s.bio || "") &&
        E("/api/profile", { method: "POST", body: { bio: e } })
          .then(function (e) {
            e && e.ok && e.user
              ? (s = mpProfileSynced(rcKeep(e.user)))
              : (be.textContent = (e && e.error) || "Couldn't save bio.");
          })
          .catch(function () {
            be.textContent = "Couldn't reach the chat server.";
          });
    };
    I.addEventListener("blur", H);
    window.MPProfiles && MPProfiles.editor(o, s, {origin:"https://api.misereperdue.com", api:E, resolve:mpProfileMusicResolve,
      saved:function(user){s=mpProfileSynced(rcKeep(user));window.MPAuthUser=s;}
    });
    var j = document.createElement("div");
    ((j.className = "chat-pw-title"),
      (j.textContent = "Notifications"),
      o.appendChild(j));
    var R = document.createElement("p"),
      B = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || !!navigator.standalone;
    R.className = "mp-notice-help";
    R.textContent = "Add Misère Perdue to your Home Screen, then open it from there to turn on push notifications.";
    if (!B) o.appendChild(R);
    var pushStatus = document.createElement("p");
    pushStatus.className = "mp-notice-error";
    pushStatus.setAttribute("role", "status");
    var U = (function (e, t) {
        var n = document.createElement("div");
        n.className = "mp-notice-row";
        var a = document.createElement("span"), title = document.createElement("strong"), help = document.createElement("small");
        title.textContent = "Push notifications";
        help.textContent = "Get alerts for messages, mentions and replies.";
        a.append(title, help);
        var r = document.createElement("button");
        r.type = "button";
        r.className = "mp-notice-switch";
        r.setAttribute("role", "switch");
        r.setAttribute("aria-label", "Push notifications");
        var i = !!e,
          c = function () {
            r.setAttribute("aria-checked", String(i));
          };
        return (
          c(),
          r.addEventListener("click", function () {
            ((i = !i), c());
            try {
              t(i);
            } catch (e) {}
          }),
          n.appendChild(a),
          n.appendChild(r),
          {
            el: n,
            set: function (e) {
              ((i = !!e), c());
            },
          }
        );
      })(!1, function (e) {
        pushStatus.textContent = "";
        e
          ? ("Notification" in window
              ? Notification.requestPermission()
                  .then(function (e) {
                    if ("granted" !== e) throw new Error("Permission denied");
                    return navigator.serviceWorker.ready;
                  })
                  .then(function (e) {
                    return e.pushManager.subscribe({
                      userVisibleOnly: !0,
                      applicationServerKey: xt(Ct),
                    });
                  })
                  .then(function (e) {
                    return E("/api/push/subscribe", {
                      method: "POST",
                      body: { subscription: e.toJSON() },
                    }).then(function (e) {
                      if (!e || !e.ok)
                        throw new Error(
                          (e && e.error) || "Couldn't save subscription.",
                        );
                    });
                  })
              : Promise.reject(new Error("Notifications not supported on this browser"))
            ).catch(function (e) {
              (U.set(!1),
                (pushStatus.textContent =
                  (e && e.message) || "Couldn't enable notifications."));
            })
          : kt().catch(function () {});
      });
    var F = document.createElement("p");
    if (B) o.append(U.el, pushStatus, F);
    F.className = "mp-notice-device";
    F.hidden = true;
    function V(e, t, n, a) {
      var r = document.createElement(e);
      return (
        t && (r.className = t),
        null != a && (r.textContent = a),
        n && n.appendChild(r),
        r
      );
    }
    (Et().then(function (e) {
      if ((U.set(!!e), e))
        try {
          var t = e.toJSON(),
            n =
              (t.keys && t.keys.p256dh ? t.keys.p256dh : "") +
              "|" +
              (t.keys && t.keys.auth ? t.keys.auth : "");
          window.crypto &&
            crypto.subtle &&
            crypto.subtle.digest &&
            crypto.subtle
              .digest("SHA-256", new TextEncoder().encode(n))
              .then(function (e) {
                var t = Array.from(new Uint8Array(e))
                  .map(function (e) {
                    return e.toString(16).padStart(2, "0");
                  })
                  .join("")
                  .slice(0, 12);
                F.textContent = "Device ID: " + t;
                F.hidden = false;
              })
              .catch(function () {});
        } catch (e) {}
    }),
      V("div", "chat-pw-title", o, "Signature"));
    var W = !(!s.member && !s.owner);
    V(
      "div",
      null,
      o,
      W
        ? "Shows under your forum posts. You can add photos and embeds."
        : "Shows under your forum posts. Members can also add photos and embeds.",
    ).style.cssText = "font-size:13px;opacity:.55;margin:0;";
    var Z = V("div", "sig-bubble", o),
      G = V("div", "sig-mount", Z),
      Y = V("div", "sig-embeds", Z),
      K = V("div", "chat-bio-count", o),
      te = [],
      ae = null,
      re = null,
      oe = null;
    function ie(e) {
      return (window.MPSocialLogos || {})[e] || "";
    }
    function ce(e) {
      var t,
        n,
        a,
        r = String(e || "").trim();
      if (
        (t = r.match(
          /^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,30})/i,
        ))
      )
        ((n = "x"), (a = t[1]));
      else if (
        (t = r.match(/^https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9_.]{1,30})/i))
      )
        ((n = "instagram"), (a = t[1]));
      else if (
        (t = r.match(/^https?:\/\/(?:www\.)?tiktok\.com\/@([A-Za-z0-9_.]{1,30})/i))
      )
        ((n = "tiktok"), (a = "@" + t[1]));
      else {
        if (
          !(t = r.match(
            /^https?:\/\/(?:www\.)?youtube\.com\/((?:@|channel\/|c\/|user\/)[A-Za-z0-9_.\/-]{1,40})/i,
          ))
        )
          return null;
        ((n = "youtube"), (a = t[1]));
      }
      return {
        kind: "social",
        network: n,
        handle: "x" === n || "instagram" === n ? "@" + a : a,
        url:
          {
            x: "https://x.com",
            instagram: "https://instagram.com",
            tiktok: "https://tiktok.com",
            youtube: "https://youtube.com",
          }[n] +
          "/" +
          a,
      };
    }
    function se(e) {
      if (!e) return "🔗 Embed";
      if ("social" === e.kind) return ie(e.network) + " " + x(e.handle);
      var t = e.src || "";
      return /spotify/i.test(t)
        ? ie("spotify") + " Spotify"
        : /soundcloud/i.test(t)
          ? ie("soundcloud") + " SoundCloud"
          : /vimeo/i.test(t)
            ? ie("vimeo") + " Vimeo"
            : "🔗 Embed";
    }
    function le() {
      ((Y.innerHTML = ""),
        te.forEach(function (e, t) {
          var n = V("span", "sig-chip", Y);
          n.insertAdjacentHTML("afterbegin", se(e) + " ");
          var a = V("button", "sig-chip-x", n);
          a.innerHTML = '<svg class="mp-x-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg>';
          ((a.type = "button"),
            a.setAttribute("aria-label", "Remove embed"),
            a.addEventListener("click", function () {
              (te.splice(t, 1), le(), pe());
            }));
        }));
    }
    function de(e) {
      try {
        var t = new URL(e);
        return (
          "https:" === t.protocol &&
          ("open.spotify.com" === t.hostname
            ? 0 === t.pathname.indexOf("/embed/")
            : "player.vimeo.com" === t.hostname
              ? 0 === t.pathname.indexOf("/video/")
              : "w.soundcloud.com" === t.hostname
                ? 0 === t.pathname.indexOf("/player/")
                : ("www.youtube.com" === t.hostname ||
                    "www.youtube-nocookie.com" === t.hostname) &&
                  0 === t.pathname.indexOf("/embed/"))
        );
      } catch (e) {
        return !1;
      }
    }
    function ue(e) {
      var t = ce(e);
      if (t) return t;
      var n = String(e || "").trim(),
        a =
          n.match(/<iframe[^>]*src\s*=\s*"([^"]+)"/i) ||
          n.match(/<iframe[^>]*src\s*=\s*'([^']+)'/i),
        r = function (e) {
          return { kind: "iframe", src: e };
        },
        o = (n = a ? a[1] : n).match(
          /open\.spotify\.com\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/i,
        );
      if (o) return r("https://open.spotify.com/embed/" + o[1] + "/" + o[2]);
      var i = n.match(/vimeo\.com\/(\d+)/i);
      if (i) return r("https://player.vimeo.com/video/" + i[1]);
      if (de(n)) return r(n);
      try {
        var c = new URL(-1 === n.indexOf("://") ? "https://" + n : n);
        if ("soundcloud.com" === c.hostname || c.hostname.endsWith(".soundcloud.com"))
          return r("https://w.soundcloud.com/player/?url=" + encodeURIComponent(n));
      } catch (e) {}
      return null;
    }
    function me() {
      var e = "";
      return (
        ae
          ? (e = ae.getHTML())
          : re &&
            (e = re.value
              .split(/\n\s*\n/)
              .map(function (e) {
                return "<p>" + x(e).replace(/\n/g, "<br>") + "</p>";
              })
              .join("")),
        te.forEach(function (t) {
          "social" === t.kind
            ? (e +=
                '<div class="sig-social"><a href="' +
                String(t.url).replace(/"/g, "%22") +
                '">' +
                ie(t.network) +
                " " +
                x(t.handle) +
                "</a></div>")
            : t.src &&
              de(t.src) &&
              (e +=
                '<div class="sig-embed"><iframe src="' +
                t.src.replace(/"/g, "%22") +
                '" allowfullscreen loading="lazy" sandbox="allow-scripts"></iframe></div>');
        }),
        "<p></p>" === e && (e = ""),
        e
      );
    }
    function pe() {
      E("/api/profile", { method: "POST", body: { signature: me() } })
        .then(function (e) {
          e && e.ok && e.user
            ? ((s = mpProfileSynced(rcKeep(e.user))),
              (K.textContent = "Saved ✓"),
              setTimeout(function () {
                "Saved ✓" === K.textContent && (K.textContent = "");
              }, 2e3))
            : (K.textContent = (e && e.error) || "Couldn't save signature.");
        })
        .catch(function () {
          K.textContent = "Couldn't reach the server.";
        });
    }
    function he() {
      ((K.textContent = ""), clearTimeout(oe), (oe = setTimeout(pe, 1200)));
    }
    !(function () {
      var e = s.signature || "";
      try {
        var t = new DOMParser().parseFromString(e, "text/html");
        (t.querySelectorAll("iframe").forEach(function (e) {
          var t = e.getAttribute("src") || "";
          (t && de(t) && te.length < 2 && te.push({ kind: "iframe", src: t }),
            ((e.closest && e.closest(".sig-embed")) || e).remove());
        }),
          t.querySelectorAll(".sig-social").forEach(function (e) {
            var t = e.querySelector("a"),
              n = ce((t && t.getAttribute("href")) || "");
            (n && te.length < 2 && te.push(n), e.remove());
          }),
          (e = t.body.innerHTML));
      } catch (e) {}
      if ((le(), window.MPSigEditor)) {
        if (window.__mpSigEd) {
          try {
            window.__mpSigEd.destroy();
          } catch (e) {}
          window.__mpSigEd = null;
        }
        window.MPSigEditor.mount(G, {
          html: e,
          member: W,
          placeholder: "Your signature…",
        }).then(function (t) {
          ((ae = t),
            (window.__mpSigEd = t),
            t
              ? t.on("update", he)
              : (((re = V("textarea", "chat-bio", G)).rows = 3),
                (re.value = e.replace(/<[^>]*>/g, "")),
                re.addEventListener("blur", pe)));
        });
      }
      if (W) {
        /* Add embed opens a picker: choose a service, then fill in a handle or paste a link (per dc, Dec 6) */
        var n = V("button", "btn sig-embed-btn", Z, "＋ Add embed");
        n.type = "button";
        var a = V("div", "sig-embed-bar sig-ep hidden", Z),
          EP = [
            ["x", "X", "x.com/", "username"],
            ["instagram", "Instagram", "instagram.com/", "username"],
            ["tiktok", "TikTok", "tiktok.com/@", "username"],
            ["youtube", "YouTube", "youtube.com/@", "channel"],
            ["spotify", "Spotify", "", "Paste a Spotify song, album or playlist link"],
            ["soundcloud", "SoundCloud", "", "Paste a SoundCloud track or playlist link"],
            ["vimeo", "Vimeo", "", "Paste a Vimeo video link"],
          ],
          epK = null;
        a.innerHTML =
          '<div class="sig-ep-grid">' +
          EP.map(function (q) {
            return '<button type="button" class="sig-ep-opt" data-k="' + q[0] + '"><i class="sig-ep-ic is-' + q[0] + '">' + ie(q[0]) + "</i><span>" + q[1] + "</span></button>";
          }).join("") +
          '</div><div class="sig-ep-form" hidden><div class="sig-ep-head"><i class="sig-ep-ic"></i><b></b></div><label class="sig-ep-field"><span class="sig-ep-pre"></span><input type="text" class="sig-embed-input" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label><div class="sig-ep-acts"><button type="button" class="btn sig-ep-back">Back</button><button type="button" class="btn accent sig-embed-add">Add</button></div></div>';
        var epGrid = a.querySelector(".sig-ep-grid"),
          epForm = a.querySelector(".sig-ep-form"),
          epIn = a.querySelector(".sig-embed-input");
        function epReset() {
          epK = null;
          epGrid.hidden = !1;
          epForm.hidden = !0;
          epIn.value = "";
        }
        n.addEventListener("click", function () {
          if (a.classList.contains("hidden") && te.length >= 2) return void (K.textContent = "Two embeds max. Remove one to add another.");
          K.textContent = "";
          epReset();
          a.classList.toggle("hidden");
        });
        a.querySelectorAll(".sig-ep-opt").forEach(function (b) {
          b.addEventListener("click", function () {
            var q = EP.filter(function (x) { return x[0] === b.dataset.k; })[0];
            epK = q;
            epGrid.hidden = !0;
            epForm.hidden = !1;
            var hd = epForm.querySelector(".sig-ep-head");
            hd.querySelector("i").className = "sig-ep-ic is-" + q[0];
            hd.querySelector("i").innerHTML = ie(q[0]);
            hd.querySelector("b").textContent = q[1];
            epForm.querySelector(".sig-ep-pre").textContent = q[2];
            epForm.querySelector(".sig-ep-pre").hidden = !q[2];
            epIn.placeholder = q[3];
            epIn.inputMode = q[2] ? "text" : "url";
            epIn.focus({ preventScroll: !0 });
          });
        });
        a.querySelector(".sig-ep-back").addEventListener("click", function () { K.textContent = ""; epReset(); });
        function epAdd() {
          if (!epK) return;
          var v = epIn.value.trim(), t = null;
          if (!v) return void epIn.focus();
          if (epK[2]) {
            var h = v.replace(/^https?:\/\/(www\.)?[^\/]+\//i, "").replace(/^@/, "").replace(/[\/?#].*$/, "");
            t = h ? ue("https://" + epK[2] + h) : null;
          } else {
            t = ue(v);
            var ok = { spotify: /spotify/i, soundcloud: /soundcloud/i, vimeo: /vimeo/i }[epK[0]];
            t && ok && !ok.test(t.src || "") && (t = null);
          }
          if (!t) return void (K.textContent = epK[2] ? "That doesn't look like a " + epK[1] + " " + epK[3] + "." : "That isn't a " + epK[1] + " link.");
          if (te.length >= 2) return void (K.textContent = "Two embeds max.");
          te.push(t);
          K.textContent = "";
          a.classList.add("hidden");
          epReset();
          le();
          pe();
        }
        a.querySelector(".sig-embed-add").addEventListener("click", epAdd);
        epIn.addEventListener("keydown", function (e) { "Enter" === e.key && (e.preventDefault(), epAdd()); });
      }
    })();
    var ve = V("div", "sig-show-row", o);
    V("span", null, ve, "Show signatures");
    var fe = V("button", "btn", ve, "On");
    function ge() {
      var e = !0;
      try {
        e = "0" !== localStorage.getItem("mp_show_sigs");
      } catch (e) {}
      fe.textContent = e ? "On" : "Off";
    }
    ((fe.type = "button"),
      fe.addEventListener("click", function () {
        try {
          var e = "0" !== localStorage.getItem("mp_show_sigs");
          localStorage.setItem("mp_show_sigs", e ? "0" : "1");
        } catch (e) {}
        ge();
      }),
      ge());
    var be = document.createElement("div");
    ((be.className = "chat-err"), be.setAttribute("role", "alert"), o.appendChild(be));
    var ye = document.createElement("div");
    ((ye.className = "chat-pw-title"),
      (ye.textContent = "Change password"),
      o.appendChild(ye));
    var we = document.createElement("label");
    we.className = "chat-field";
    var Ce = document.createElement("span");
    ((Ce.textContent = "Current password"), we.appendChild(Ce));
    var xe = document.createElement("input");
    ((xe.type = "password"),
      (xe.autocomplete = "current-password"),
      we.appendChild(xe),
      o.appendChild(we));
    var Ee = document.createElement("label");
    Ee.className = "chat-field";
    var ke = document.createElement("span");
    ((ke.textContent = "New password"), Ee.appendChild(ke));
    var Le = document.createElement("input");
    ((Le.type = "password"),
      (Le.autocomplete = "new-password"),
      Ee.appendChild(Le),
      o.appendChild(Ee));
    var Se = document.createElement("div");
    ((Se.className = "pwd-strength"),
      (Se.hidden = !0),
      (Se.innerHTML =
        '<div class="pwd-bars"><span></span><span></span><span></span><span></span></div><div class="pwd-level"></div>'),
      o.appendChild(Se));
    var Me = Se.querySelectorAll(".pwd-bars span"),
      Te = Se.querySelector(".pwd-level"),
      Ae = ["Weak", "Fair", "Good", "Strong"],
      Ne = ["#FF7A7A", "#F59E0B", "#38BDF8", "#6EE7B7"];
    function Pe(e) {
      if (!e) return 0;
      var t = 0;
      return (
        e.length >= 8 && (t += 1),
        /[A-Z]/.test(e) && (t += 1),
        /[0-9]/.test(e) && (t += 1),
        /[^A-Za-z0-9]/.test(e) && (t += 1),
        t
      );
    }
    function Ie() {
      var e = Le.value;
      if (e) {
        Se.hidden = !1;
        for (var t = Pe(e), n = 0; n < Me.length; n++)
          Me[n].style.background = n < t ? Ne[t - 1] : "";
        ((Te.textContent = Ae[t - 1] || "Weak"),
          (Te.style.color = t > 0 ? Ne[t - 1] : ""),
          je());
      } else Se.hidden = !0;
    }
    Le.addEventListener("input", Ie);
    var qe = document.createElement("label");
    qe.className = "chat-field";
    var Oe = document.createElement("span");
    ((Oe.textContent = "Confirm new password"), qe.appendChild(Oe));
    var _e = document.createElement("input");
    ((_e.type = "password"),
      (_e.autocomplete = "new-password"),
      qe.appendChild(_e),
      o.appendChild(qe));
    var He = document.createElement("div");
    function je() {
      var e = Le.value,
        t = _e.value;
      t
        ? ((He.hidden = !1),
          e === t
            ? ((He.textContent = "✓ Passwords match"), (He.style.color = "#6EE7B7"))
            : ((He.textContent = "✗ Passwords do not match"),
              (He.style.color = "#FF7A7A")))
        : (He.hidden = !0);
    }
    ((He.className = "pwd-match"),
      (He.hidden = !0),
      o.appendChild(He),
      _e.addEventListener("input", je));
    var Re = document.createElement("button");
    ((Re.type = "button"),
      (Re.className = "btn chat-pw"),
      (Re.textContent = "Change password"),
      Re.addEventListener("click", function () {
        ((be.textContent = ""),
          !xe.value || Le.value.length < 4
            ? (be.textContent = "Enter your current password and a new one (min 4).")
            : Le.value === _e.value
              ? ((Re.disabled = !0),
                E("/api/password", {
                  method: "POST",
                  body: { current: xe.value, new: Le.value },
                })
                  .then(function (e) {
                    ((Re.disabled = !1),
                      e && e.ok
                        ? ((xe.value = ""),
                          (Le.value = ""),
                          (_e.value = ""),
                          (be.textContent = "Password changed."))
                        : (be.textContent = (e && e.error) || "Couldn't change it."));
                  })
                  .catch(function () {
                    ((Re.disabled = !1),
                      (be.textContent = "Couldn't reach the chat server."));
                  }))
              : (be.textContent = "New passwords do not match."));
      }),
      o.appendChild(Re));
    var Be = document.createElement("div");
    if (((Be.style.marginTop = "18px"), (Be.className = "chat-xbox"), s.xUsername)) {
      Be.innerHTML =
        '<span class="chat-xlogo">' +
        a +
        '</span><span class="chat-xhandle">@' +
        x(s.xUsername) +
        '</span><span class="chat-xstatus">Connected</span>';
      var Ue = document.createElement("button");
      ((Ue.type = "button"),
        (Ue.className = "btn chat-xunlink"),
        (Ue.textContent = "Unlink"),
        Ue.addEventListener("click", function () {
          k("Unlink your X account?", {
            okText: "Unlink",
            cancelText: "Cancel",
            onOk: function () {
              ((Ue.disabled = !0),
                E("/api/x/unlink", { method: "POST", body: {} })
                  .then(function (e) {
                    e && e.ok
                      ? ((s.xUsername = null), location.reload())
                      : ((Ue.disabled = !1), k("Couldn't unlink."));
                  })
                  .catch(function () {
                    Ue.disabled = !1;
                  }));
            },
          });
        }),
        Be.appendChild(Ue));
    } else {
      Be.innerHTML =
        '<span class="chat-xlogo">' +
        a +
        '</span><span class="chat-xstatus dim">Not connected</span>';
      var De = document.createElement("button");
      ((De.type = "button"),
        (De.className = "btn chat-xlink"),
        (De.textContent = "Connect"),
        De.addEventListener("click", function () {
          ((De.disabled = !0),
            (De.textContent = "Connecting..."),
            E("/api/x/link-start", { method: "POST", body: {} })
              .then(function (e) {
                if (e && e.ok && e.linkToken) {
                  try {
                    sessionStorage.setItem("x_link_token", e.linkToken);
                  } catch (e) {}
                  try {
                    localStorage.setItem("x_link_token", e.linkToken);
                  } catch (e) {}
                  try {
                    localStorage.setItem("x_link_pending", String(Date.now()));
                  } catch (e) {}
                  var a =
                    "https://x.com/i/oauth2/authorize?response_type=code&client_id=" +
                    encodeURIComponent(t) +
                    "&redirect_uri=" +
                    encodeURIComponent(n) +
                    "&scope=" +
                    encodeURIComponent("users.read tweet.read") +
                    "&state=" +
                    encodeURIComponent("link-" + e.linkToken) +
                    (e.codeChallenge
                      ? "&code_challenge=" +
                        encodeURIComponent(e.codeChallenge) +
                        "&code_challenge_method=S256"
                      : "");
                  location.href = a;
                } else
                  ((De.disabled = !1),
                    (De.textContent = "Connect"),
                    alert((e && e.error) || "Couldn't start X link."));
              })
              .catch(function () {
                ((De.disabled = !1), (De.textContent = "Connect"));
              }));
        }),
        Be.appendChild(De));
    }
    o.appendChild(Be);
    o.appendChild(rcSettingsRow());
    var vt = document.createElement("p");
    vt.className = "chat-pw-title";
    vt.textContent = "VIP";
    o.appendChild(vt);
    o.appendChild(vipSettingsRow());
    var ze = document.createElement("button");
    ze.type = "button";
    /* same pill as Sign out on the profile: red tint, icon, tap twice (per dc, Dec 8) */
    ze.className = "chat-logout mp-profile-manage-link mp-profile-signout";
    ze.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 17.6c-.1 2-1.7 3.7-3.7 3.7c-.4 0-.9 0-1.4-.1c-3.3-.3-6-3.1-6.2-6.5c-.1-.9-.1-1.8-.1-2.7s0-1.8.1-2.7c.2-3.4 2.9-6.2 6.2-6.5c.5-.1 1-.1 1.4-.1c2 0 3.6 1.7 3.7 3.7M21 12H10M21 12c0-.7-1.9-2.1-2.5-2.7M21 12c0 .7-1.9 2.1-2.5 2.7"/></svg><span>Sign out</span>';
    ze.addEventListener("click", function () { mpTwoTap(ze, "Tap again to sign out", ft); });
    o.appendChild(ze);
    if (inline) { l.hidden = true; MPProfiles.settings(o); inline.show(o); return; }
    $(i, o);
    r.addEventListener("click", function(event){if(event.target===r)gt();});
    document.body.appendChild(r);
    document.body.appendChild(i);
    e && Q(o);
  }
  function vt(anchor) {
    ht();
    if(s)mpPB(s.username,anchor||MPProfiles.topBar());
  }
  function ft() {
    // Sign out: with the token captured first, drop this device's push
    // subscription and end the session on the server (/api/logout), then
    // clear the token locally. The UI signs out right away; the two requests
    // finish in the background with the captured token.
    var tok = d;
    try {
      kt(tok)
        .catch(function () {})
        .then(function () {
          return tok ? E("/api/logout", { method: "POST", body: {}, token: tok }) : null;
        })
        .catch(function () {});
    } catch (e) {}
    try {
      localStorage.removeItem(r);
    } catch (e) {}
    if (((d = null), gt(), ht(), ae(), window.MPNav && MPNav.show))
      try {
        MPNav.show("journal");
      } catch (e) {}
    if (window.MPForum && MPForum.onLogout)
      try {
        MPForum.onLogout();
      } catch (e) {}
  }
  function gt() {
    if (mpPBel && mpPBel.dataset.phase === "edit") mpPBclose(true);
    var e = document.querySelector(".chat-sheet-backdrop");
    e && e.parentNode && e.parentNode.removeChild(e);
    var t = document.querySelector(".chat-sheet-anim");
    t && t.parentNode && t.parentNode.removeChild(t);
  }
  var bt = null;
  function yt() {
    if ((c = document.getElementById("chat"))) {
      try {
        d || (d = localStorage.getItem(r));
      } catch (e) {
        d = null;
      }
      var t = (function () {
        var e,
          t,
          n,
          a,
          r,
          o = xReturnHash || location.hash || "";
        xReturnHash = "";
        try {
          if (
            o.indexOf("x_token=") < 0 &&
            o.indexOf("x_error=") < 0 &&
            o.indexOf("x_link_confirm=") < 0 &&
            o.indexOf("x_code=") < 0 &&
            o.indexOf("x_linked=") < 0
          )
            return null;
          var xl = o.match(/x_linked=([^&]*)/);
          if (xl) {
            try {
              history.replaceState(null, "", location.pathname + location.search + "#chat");
            } catch (e) {}
            try {
              localStorage.removeItem("x_link_pending");
            } catch (e) {}
            var xh = "";
            try {
              xh = decodeURIComponent(xl[1] || "");
            } catch (e) {}
            return { xLinked: xh || "1" };
          }
          ((e = o.match(/x_token=([^&]+)/)),
            (t = o.match(/x_error=([^&]+)/)),
            (n = o.match(/x_state=([^&]+)/)),
            (a = o.match(/x_link_confirm=([^&]+)/)),
            (r = o.match(/x_code=([^&]+)/)));
          try {
            /^#x_/.test(location.hash || "") &&
              history.replaceState(null, "", location.pathname + location.search + "#chat");
          } catch (e) {}
        } catch (e) {
          return null;
        }
        if (a)
          try {
            return { linkConfirm: decodeURIComponent(a[1]) };
          } catch (e) {
            return { error: "Couldn't confirm the X link." };
          }
        if (r)
          try {
            return { xCode: decodeURIComponent(r[1]) };
          } catch (e) {
            return { error: "Sign-in failed." };
          }
        if (t)
          try {
            return { error: decodeURIComponent(t[1]) };
          } catch (e) {
            return { error: "Sign-in failed." };
          }
        if (!e) return null;
        var i = null;
        try {
          i = sessionStorage.getItem("x_state");
        } catch (e) {}
        if (!i)
          try {
            i = localStorage.getItem("x_state");
          } catch (e) {}
        var c = "";
        try {
          c = n ? decodeURIComponent(n[1]) : "";
        } catch (e) {}
        if ("linked" === c) {
          var s = null;
          try {
            s = sessionStorage.getItem("x_link_token");
          } catch (e) {}
          if (!s)
            try {
              s = localStorage.getItem("x_link_token");
            } catch (e) {}
          try {
            sessionStorage.removeItem("x_state");
          } catch (e) {}
          try {
            localStorage.removeItem("x_state");
          } catch (e) {}
          try {
            sessionStorage.removeItem("x_link_token");
          } catch (e) {}
          try {
            localStorage.removeItem("x_link_token");
          } catch (e) {}
          if (!s) return { error: "Sign-in didn't verify. Try again." };
          try {
            return { token: decodeURIComponent(e[1]), linked: !0 };
          } catch (e) {
            return { error: "Sign-in failed." };
          }
        }
        if (!i || c.split(".")[0] !== i) return { error: "Sign-in didn't verify. Try again." };
        try {
          sessionStorage.removeItem("x_state");
        } catch (e) {}
        try {
          localStorage.removeItem("x_state");
        } catch (e) {}
        try {
          return { token: decodeURIComponent(e[1]) };
        } catch (e) {
          return { error: "Sign-in failed." };
        }
      })();
      t && t.xLinked
        ? (k("X account linked" + ("1" !== t.xLinked ? ": @" + t.xLinked : ".")), wt(null))
        : t && t.error && d
        ? ((function () {
            try {
              localStorage.removeItem("x_link_pending");
            } catch (e) {}
          })(),
          k(t.error),
          wt(null))
        : t && t.linkConfirm
        ? E("/api/x/link-confirm", { method: "POST", body: { code: t.linkConfirm } })
            .then(function (e) {
              (e && e.ok
                ? k("X account linked.")
                : k((e && e.error) || "Couldn't link your X account."),
                wt(null));
            })
            .catch(function () {
              (k("Couldn't link your X account."), wt(null));
            })
        : t && t.xCode
          ? fetch(e + "/api/x/exchange", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: t.xCode }),
            })
              .then(function (e) {
                return e.json();
              })
              .then(function (e) {
                e && e.ok && e.token
                  ? (wt({ token: e.token }), e.recoveryCode && rcXNewCode(e.recoveryCode))
                  : (k("Sign-in expired. Please try again."), wt(null));
              })
              .catch(function () {
                (k("Sign-in failed."), wt(null));
              })
          : wt(t);
    }
  }
  /* ---------- Recovery codes (replace email recovery) ---------- */
  var rcOpen = null,
    rcPrompted = !1;
  function rcEsc(t) {
    return String(null == t ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function rcClose() {
    if (rcOpen) {
      var b = rcOpen;
      rcOpen = null;
      b.classList.add("out");
      setTimeout(function () {
        b.parentNode && b.parentNode.removeChild(b);
      }, 220);
      document.documentElement.classList.remove("rc-lock");
    }
  }
  function rcLayer(inner, cls) {
    rcOpen && rcOpen.parentNode && rcOpen.parentNode.removeChild(rcOpen);
    var b = document.createElement("div");
    b.className = "rc-back" + (cls ? " " + cls : "");
    b.setAttribute("role", "dialog");
    b.setAttribute("aria-modal", "true");
    b.innerHTML = '<div class="rc-card">' + inner + "</div>";
    document.body.appendChild(b);
    document.documentElement.classList.add("rc-lock");
    rcOpen = b;
    return b;
  }
  function rcCodeHTML(code) {
    return String(code)
      .split("-")
      .map(function (g) {
        return '<span class="rc-g">' + rcEsc(g) + "</span>";
      })
      .join('<span class="rc-dash" aria-hidden="true">-</span>');
  }
  function rcFont() {
    try {
      return document.fonts && document.fonts.load
        ? Promise.race([
            document.fonts.load('64px "Space Age"'),
            new Promise(function (r) {
              setTimeout(r, 1200);
            }),
          ])
        : Promise.resolve();
    } catch (e) {
      return Promise.resolve();
    }
  }
  // Simple navy card (PNG): eyes, border, code.
  function rcRender(code, user) {
    return rcFont().then(function () {
      return new Promise(function (res) {
        var W = 1080,
          H = 1350,
          cv = document.createElement("canvas");
        cv.width = W;
        cv.height = H;
        var x = cv.getContext("2d"),
          family = getComputedStyle(document.body).fontFamily;
        x.fillStyle = "#0a1230";
        x.fillRect(0, 0, W, H);
        x.strokeStyle = "rgba(169,215,245,0.22)";
        x.lineWidth = 2;
        if (x.roundRect) {
          x.beginPath();
          x.roundRect(60, 60, W - 120, H - 120, 56);
          x.stroke();
        } else x.strokeRect(60, 60, W - 120, H - 120);
        function done() {
          x.textBaseline = "alphabetic";
          x.textAlign = "left";
          x.fillStyle = "#e6f3fd";
          x.font = "600 84px " + family;
          var parts = String(code).split("-"),
            gap = 26;
          // draw each character with extra space so the code is easy to read
          [
            [parts.slice(0, 2).join("-"), 760],
            [parts.slice(2).join("-"), 890],
          ].forEach(function (ln) {
            var ch = ln[0].split(""),
              tw = 0;
            ch.forEach(function (c) {
              tw += x.measureText(c).width;
            });
            tw += gap * (ch.length - 1);
            var cx = (W - tw) / 2;
            ch.forEach(function (c) {
              x.fillText(c, cx, ln[1]);
              cx += x.measureText(c).width + gap;
            });
          });
          cv.toBlob(function (b) {
            res(b);
          }, "image/png");
        }
        var im = new Image();
        im.onload = function () {
          var w = 420,
            h = (im.height / im.width) * w;
          x.globalAlpha = 0.95;
          x.drawImage(im, (W - w) / 2, 420, w, h);
          x.globalAlpha = 1;
          done();
        };
        im.onerror = done;
        im.src = "/img/splash-eyes.png";
      });
    });
  }
  function rcShowCode(code, user, o) {
    o = o || {};
    var b = rcLayer(
        (o.eyebrow ? '<div class="rc-eyebrow">' + rcEsc(o.eyebrow) + "</div>" : "") +
          '<h2 class="rc-title">' +
          rcEsc(o.title || "Your recovery code") +
          '</h2><p class="rc-sub">' +
          rcEsc(
            o.sub ||
              "This code is the only way you can reset a lost password. Keep it safe.",
          ) +
          '</p><div class="rc-code" aria-label="Recovery code ' +
          rcEsc(code) +
          '">' +
          rcCodeHTML(code) +
          '</div><div class="rc-actions"><button type="button" class="btn rc-copy">Copy</button><button type="button" class="btn rc-save">Save as image</button></div><label class="rc-check mp-check"><input type="checkbox" class="mp-check-cb"><span class="mp-check-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 14L8.5 17.5L19 6.5"/></svg></span><span>I saved my recovery code</span></label><button type="button" class="btn accent rc-continue" disabled>Continue</button>',
        "rc-showcode",
      ),
      cp = b.querySelector(".rc-copy"),
      sv = b.querySelector(".rc-save"),
      ck = b.querySelector(".rc-check input"),
      go = b.querySelector(".rc-continue"),
      blob = null;
    rcRender(code, user).then(function (bl) {
      blob = bl;
    });
    cp.addEventListener("click", function () {
      var ok = function () {
        cp.textContent = "Copied";
        setTimeout(function () {
          cp.textContent = "Copy";
        }, 1600);
      };
      try {
        navigator.clipboard.writeText(code).then(ok, function () {
          cp.textContent = code;
        });
      } catch (e) {
        cp.textContent = code;
      }
    });
    sv.addEventListener("click", function () {
      function give(bl) {
        var name = "misere-perdue-recovery-" + user + ".png";
        try {
          var f = new File([bl], name, { type: "image/png" });
          if (navigator.canShare && navigator.canShare({ files: [f] })) {
            navigator.share({ files: [f], title: "Misère Perdue recovery code" }).catch(function () {});
            return;
          }
        } catch (e) {}
        var u = URL.createObjectURL(bl),
          a = document.createElement("a");
        a.href = u;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () {
          URL.revokeObjectURL(u);
        }, 4e3);
      }
      blob ? give(blob) : rcRender(code, user).then(give);
    });
    ck.addEventListener("change", function () {
      go.disabled = !ck.checked;
    });
    go.addEventListener("click", function () {
      if (!ck.checked) return;
      rcClose();
      o.onDone && o.onDone();
    });
    return b;
  }
  function rcSignedIn(res, code, opts) {
    d = res.token;
    try {
      localStorage.setItem(r, d);
    } catch (e) {}
    s = res.user;
    ke();
    code && rcShowCode(code, s.username, opts);
  }
  function rcOpenRecover(prefill) {
    var hasX = !!(c && c.querySelector(".chat-xbtn")),
      b = rcLayer(
        '<button type="button" class="rc-x-close" aria-label="Close"><svg class="mp-x-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg></button><h2 class="rc-title">Forgot your password?</h2><p class="rc-sub">Enter your username and the recovery code you saved when you signed up.</p><label class="chat-field"><span>Username</span><input type="text" name="rc-user" maxlength="16" autocomplete="username" autocapitalize="none" spellcheck="false"></label><label class="chat-field"><span>Recovery code</span><input type="text" name="rc-code" class="rc-codein" maxlength="29" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><label class="chat-field"><span>New password</span><input type="password" name="rc-new" maxlength="72" autocomplete="new-password"></label><label class="chat-field"><span>Confirm new password</span><input type="password" name="rc-new2" maxlength="72" autocomplete="new-password"></label><div class="chat-err rc-err" role="alert"></div><button type="button" class="btn accent rc-go">Reset password</button>' +
          (hasX
            ? '<div class="rc-or"><span>or</span></div><button type="button" class="btn chat-xbtn rc-xrec"><span class="chat-xlogo">' +
              a +
              "</span>Recover with X</button>"
            : "") +
          '<p class="rc-fine">No code and no linked X account? There is no email reset. Message @lonerlife on X.</p>',
        "rc-recover",
      ),
      U = b.querySelector('[name="rc-user"]'),
      Cd = b.querySelector('[name="rc-code"]'),
      N1 = b.querySelector('[name="rc-new"]'),
      N2 = b.querySelector('[name="rc-new2"]'),
      Er = b.querySelector(".rc-err"),
      Go = b.querySelector(".rc-go");
    prefill && (U.value = prefill);
    b.querySelector(".rc-x-close").addEventListener("click", rcClose);
    Cd.addEventListener("input", function () {
      var raw = Cd.value.toUpperCase().replace(/[^0-9A-Z]/g, "");
      raw.length === 20 && 0 === raw.indexOf("MPRD") && (raw = raw.slice(4));
      raw = raw.slice(0, 16);
      var f = raw.match(/.{1,4}/g);
      Cd.value = f ? f.join("-") : "";
    });
    Go.addEventListener("click", function () {
      Er.textContent = "";
      var un = U.value.trim(),
        cd = Cd.value.replace(/[^0-9A-Za-z]/g, "");
      if (!un) return void (Er.textContent = "Enter your username.");
      if (cd.length !== 16) return void (Er.textContent = "Recovery codes are 16 characters.");
      if (N1.value.length < 8) return void (Er.textContent = "New password must be at least 8 characters.");
      if (N1.value !== N2.value) return void (Er.textContent = "New passwords do not match.");
      Go.disabled = !0;
      Go.textContent = "Checking…";
      E("/api/recovery/reset", { method: "POST", body: { username: un, code: cd, password: N1.value } })
        .then(function (j) {
          Go.disabled = !1;
          Go.textContent = "Reset password";
          j && j.ok && j.token
            ? rcSignedIn(j, j.recoveryCode, {
                eyebrow: "",
                title: "You're back in",
                sub: "Your password is changed and every other device was signed out. Your old code is used up. Here's your new one, save it now.",
              })
            : (Er.textContent = (j && j.error) || "Couldn't reset your password.");
        })
        .catch(function () {
          Go.disabled = !1;
          Go.textContent = "Reset password";
          Er.textContent = "Couldn't reach the chat server. Try again.";
        });
    });
    var Xr = b.querySelector(".rc-xrec");
    Xr &&
      Xr.addEventListener("click", function () {
        try {
          localStorage.setItem("x_recover", String(Date.now()));
        } catch (e) {}
        rcClose();
        var xb = c && c.querySelector(".chat-card .chat-xbtn");
        xb && xb.click();
      });
    setTimeout(function () {
      try {
        (prefill ? Cd : U).focus({ preventScroll: !0 });
      } catch (e) {}
    }, 260);
  }
  // After an X sign-in started from "Recover with X": set a new password.
  function rcAfterX() {
    var t = 0;
    try {
      t = +localStorage.getItem("x_recover") || 0;
      localStorage.removeItem("x_recover");
    } catch (e) {}
    if (!t || Date.now() - t > 9e5 || !d || !s) return;
    var b = rcLayer(
        '<h2 class="rc-title">Set a new password</h2><p class="rc-sub">Signed in with X as @' +
          rcEsc(s.username) +
          '. Choose a new password. Other devices will be signed out.</p><label class="chat-field"><span>New password</span><input type="password" name="rc-new" maxlength="72" autocomplete="new-password"></label><label class="chat-field"><span>Confirm new password</span><input type="password" name="rc-new2" maxlength="72" autocomplete="new-password"></label><div class="chat-err rc-err" role="alert"></div><button type="button" class="btn accent rc-go">Set password</button><button type="button" class="btn rc-later">Not now</button>',
        "rc-recover",
      ),
      N1 = b.querySelector('[name="rc-new"]'),
      N2 = b.querySelector('[name="rc-new2"]'),
      Er = b.querySelector(".rc-err"),
      Go = b.querySelector(".rc-go");
    b.querySelector(".rc-later").addEventListener("click", rcClose);
    Go.addEventListener("click", function () {
      Er.textContent = "";
      if (N1.value.length < 8) return void (Er.textContent = "New password must be at least 8 characters.");
      if (N1.value !== N2.value) return void (Er.textContent = "New passwords do not match.");
      Go.disabled = !0;
      E("/api/recovery/x-reset", { method: "POST", body: { password: N1.value } })
        .then(function (j) {
          Go.disabled = !1;
          j && j.ok && j.token
            ? rcSignedIn(j, j.recoveryCode, {
                eyebrow: "",
                title: "You're back in",
                sub: "New password set and other devices signed out. Here's your new recovery code, save it now.",
              })
            : (Er.textContent = (j && j.error) || "Couldn't set your password.");
        })
        .catch(function () {
          Go.disabled = !1;
          Er.textContent = "Couldn't reach the chat server. Try again.";
        });
    });
  }
  // Create / replace the code while signed in (settings row + prompt).
  function rcCreate(mode) {
    if (!s) return;
    var needPw = s.hasPassword !== false,
      replace = "regen" === mode,
      b = rcLayer(
        (replace ? '<button type="button" class="rc-x-close" aria-label="Close"><svg class="mp-x-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg></button>' : "") +
          
          '<h2 class="rc-title">' +
          (replace ? "Make a new recovery code" : "Create your recovery code") +
          '</h2><p class="rc-sub">' +
          (replace
            ? "Your current code stops working as soon as the new one is made."
            : "Misery doesn’t verify with your email. The only way to reset a lost password is with your secret code.") +
          "</p>" +
          (needPw
            ? '<label class="chat-field"><span>Current password</span><input type="password" name="rc-pw" maxlength="72" autocomplete="current-password"></label>'
            : "") +
          '<div class="chat-err rc-err" role="alert"></div><button type="button" class="btn accent rc-go">' +
          (replace ? "Make new code" : "Create code") +
          "</button>" +
          (replace ? "" : '<button type="button" class="btn rc-later">Later</button>'),
        replace ? "rc-regen" : "rc-prompt",
      ),
      Pw = b.querySelector('[name="rc-pw"]'),
      Er = b.querySelector(".rc-err"),
      Go = b.querySelector(".rc-go"),
      X = b.querySelector(".rc-x-close"),
      La = b.querySelector(".rc-later");
    X && X.addEventListener("click", rcClose);
    La &&
      La.addEventListener("click", function () {
        try {
          sessionStorage.setItem("rc_later", "1");
        } catch (e) {}
        rcClose();
      });
    Go.addEventListener("click", function () {
      Er.textContent = "";
      if (Pw && !Pw.value) return void (Er.textContent = "Enter your current password.");
      Go.disabled = !0;
      E("/api/recovery/regenerate", { method: "POST", body: Pw ? { password: Pw.value } : {} })
        .then(function (j) {
          Go.disabled = !1;
          if (j && j.ok && j.recoveryCode) {
            j.user && (s.hasRecovery = !0, s.recoveryCreatedAt = j.user.recoveryCreatedAt);
            rcShowCode(j.recoveryCode, s.username, {
              title: replace ? "Your new recovery code" : "Your recovery code",
              sub: replace
                ? "Your old code no longer works. This one is shown only once, so save it now."
                : undefined,
              onDone: function () {
                var row = document.querySelector(".rc-row .rc-row-status");
                row && (row.textContent = "Saved · " + new Date().toLocaleDateString());
              },
            });
          } else Er.textContent = (j && j.error) || "Couldn't make a code.";
        })
        .catch(function () {
          Go.disabled = !1;
          Er.textContent = "Couldn't reach the chat server. Try again.";
        });
    });
    Pw &&
      setTimeout(function () {
        try {
          Pw.focus({ preventScroll: !0 });
        } catch (e) {}
      }, 260);
  }
  function rcMaybePrompt() {
    if (rcPrompted || !s || !d || s.hasRecovery !== !1) return;
    try {
      if (sessionStorage.getItem("rc_later")) return;
    } catch (e) {}
    rcPrompted = !0;
    setTimeout(function () {
      s && !s.hasRecovery && !rcOpen && rcCreate("create");
    }, 1400);
  }
  // Profile/socket replies carry the public user only, so keep the
  // signed-in-only fields (recovery status, has-password) we already know.
  function rcKeep(n) {
    if (s && n) ["hasRecovery", "recoveryCreatedAt", "hasPassword"].forEach(function (k) {
      !(k in n) && k in s && (n[k] = s[k]);
    });
    return n;
  }
  /* VIP in profile settings (#133): membership length, renewal, and Cancel,
     which opens the Seal subscription portal (cancellation is confirmed there). */
  function vipSince(ms) {
    var d = Math.max(0, Math.floor((Date.now() - ms) / 864e5));
    if (d < 1) return "Joined today";
    if (d < 31) return "VIP for " + d + (1 === d ? " day" : " days");
    var m = Math.floor(d / 30.44);
    if (m < 12) return "VIP for " + m + (1 === m ? " month" : " months");
    var y = Math.floor(m / 12), r = m % 12;
    return "VIP for " + y + (1 === y ? " year" : " years") + (r ? " " + r + (1 === r ? " month" : " months") : "");
  }
  /* VIP in Settings (per dc, Dec 9: style M4, sized for the menu): plan, name and #ID on the left, the VIP card peeking in from the right
     (engraved with your name, with a real cut-out slot), a green bar filling toward renewal, and Cancel VIP in its own bubble.
     The card drops in, floats, catches a sweep of light, tilts under your finger and flips when tapped. */
  function vipSettingsRow() {
    var row = document.createElement("div");
    row.className = "chat-xbox vip-row";
    var fmt = function (t) { return new Date(t).toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" }); };
    var fmtShort = function (t) { return new Date(t).toLocaleDateString(void 0, { month: "short", day: "numeric" }); };
    var me = s || window.MPAuthUser || {}, numId = me.numId != null ? me.numId : null;
    var el = function (tag, cls, text) { var e = document.createElement(tag); cls && (e.className = cls); null != text && (e.textContent = text); return e; };
    /* one card per section: paint() runs up to three times on open (cached status, live status, member number), and rebuilding it each time restarted the slide-in mid-flight */
    var cardEl = null, boxEl = null, barPct = null;
    function card(v) {
      if (cardEl) { cardEl.classList.toggle("is-off", !v.vip); return cardEl; }
      var c = cardEl = el("div", "vipc" + (v.vip ? "" : " is-off"));
      c.setAttribute("role", "img");
      c.innerHTML = '<div class="vipc-in"><div class="vipc-face"><span class="vipc-name"></span><span class="vipc-shine"></span></div><div class="vipc-back"><b>VIP</b><span class="vipc-back-t">misère perdue</span></div></div>';
      var nm = String(me.username || "").toLowerCase();
      c.querySelector(".vipc-name").textContent = nm;
      c.setAttribute("aria-label", "VIP card" + (nm ? " for " + nm : ""));
      /* the card slides out of its slot each time the VIP section comes into view (it starts closed, so a first-paint animation was never seen) */
      if ("IntersectionObserver" in window) {
        var shown = !1;
        new IntersectionObserver(function (es) {
          var on = es[0].isIntersecting;
          if (on && !shown) { c.classList.remove("is-enter"); void c.offsetWidth; c.classList.add("is-enter"); }
          shown = on;
        }).observe(c);
      }
      var raf = 0;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        /* tilt toward the finger or pointer; let go and it settles back into its float */
        c.addEventListener("pointermove", function (e) {
          var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(function () { c.style.setProperty("--rx", (-y * 22).toFixed(1) + "deg"); c.style.setProperty("--ry", (x * 26).toFixed(1) + "deg"); c.style.setProperty("--gx", (50 + x * 90).toFixed(0) + "%"); c.classList.add("is-tilt"); });
        });
        var settle = function () { cancelAnimationFrame(raf); c.classList.remove("is-tilt"); c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); };
        c.addEventListener("pointerleave", settle);
        c.addEventListener("pointercancel", settle);
        c.addEventListener("click", function () { c.classList.toggle("is-flip"); });
      }
      return c;
    }
    function paint(v) {
      var sub = "subscription" === v.source, since = v.since || v.memberSince;
      /* keep the box and its card attached across repaints so their animations never restart; clear everything else */
      var box = boxEl || (boxEl = el("div", "vipr")), txt = el("div", "vipr-txt");
      Array.prototype.slice.call(row.childNodes).forEach(function (n) { n !== box && row.removeChild(n); });
      Array.prototype.slice.call(box.childNodes).forEach(function (n) { n !== cardEl && box.removeChild(n); });
      box.firstChild !== card(v) && box.insertBefore(cardEl, box.firstChild);
      txt.appendChild(el("b", "vipr-h", v.vip && sub ? "VIP · Monthly" : "VIP"));
      var nm = String(me.username || "").toLowerCase();
      nm && txt.appendChild(el("div", "vipr-id", nm + (numId != null ? " · #" + String(numId).padStart(4, "0") : "")));
      var pill = el("span", "vipr-pill", v.vip ? (v.cancelled ? "Cancelled" : sub ? "Active" : "Granted") : "Not a member");
      pill.classList.toggle("is-off", !v.vip || !!v.cancelled);
      txt.appendChild(pill);
      var line = function (a, b, c) { var d = el("div", "vipr-line", a); b && d.appendChild(el("b", "", b)); c && d.appendChild(document.createTextNode(c)); txt.appendChild(d); };
      v.vip && since && line("Since ", fmt(since));
      var left = null;
      if (v.vip && sub && v.paidThrough) {
        left = Math.max(0, Math.min(30, Math.ceil((v.paidThrough - Date.now()) / 864e5)));
        line(v.cancelled ? "Ends " : "Renews ", fmtShort(v.paidThrough));
      }
      v.vip && !sub && line("No billing");
      box.appendChild(txt);
      if (null != left) {
        box.appendChild(el("div", "vipr-left", left + (1 === left ? " day" : " days") + " left"));
        var bar = el("div", "vipr-bar"), fill = el("i");
        var pct = Math.round((30 - left) / 30 * 100) + "%";
        bar.appendChild(fill); box.appendChild(bar);
        /* fill once; a repaint starts at the width it already showed instead of sweeping up from zero again */
        if (null != barPct) fill.style.width = barPct;
        barPct = pct;
        requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.width = pct; }); });
      }
      box.parentNode !== row && row.appendChild(box);
      /* the price and the one action, each in its own bubble; every plan cancels in place through /api/vip/cancel */
      var foot = el("div", "vip-row-btns");
      row.appendChild(foot);
      if (v.vip && sub && v.cancelled) {
        foot.appendChild(el("p", "vip-row-note", "Cancelled. You won’t be charged again, and VIP stays on until " + (v.paidThrough ? fmt(v.paidThrough) : "the end of the month you paid for") + "."));
      } else if (v.vip && sub) {
        foot.appendChild(el("span", "vipr-price", "CA$4.99 / 30 days"));
        var cb = el("button", "vipr-bubble vip-row-cancel", "Cancel VIP"), note = el("p", "vip-row-note", "Cancel your VIP? You won’t be charged again and VIP stays on until " + (v.paidThrough ? fmt(v.paidThrough) : "the end of the month you paid for") + ".");
        cb.type = "button"; note.hidden = !0;
        foot.appendChild(cb); foot.appendChild(note);
        cb.addEventListener("click", function () {
          if (note.hidden) {
            note.hidden = !1;
            cb.textContent = "Yes, cancel";
            return;
          }
          cb.disabled = !0;
          cb.innerHTML = '<span class="btn-spin"></span>';
          fetch("https://api.misereperdue.com/api/vip/cancel", { method: "POST", headers: { Authorization: "Bearer " + tok } })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
            .then(function (x) {
              if (x.r.ok && x.j.ok) return void paint(last = x.j);
              throw new Error(x.j && x.j.error || "cancel");
            })
            .catch(function (e) {
              cb.disabled = !1;
              cb.textContent = "Yes, cancel";
              note.textContent = (e && e.message && "cancel" !== e.message ? e.message.charAt(0).toUpperCase() + e.message.slice(1) : "Couldn’t cancel") + ". Try again.";
            });
        });
      } else if (!v.vip) {
        foot.appendChild(el("span", "vipr-price", "CA$4.99 / 30 days"));
        var jb = el("button", "vipr-bubble is-join", "Become VIP");
        jb.type = "button";
        jb.addEventListener("click", function () { location.hash = "#product/gid://shopify/Product/15416182014054"; });
        foot.appendChild(jb);
      }
    }
    var tok = null, last = { vip: !!(s && s.member), source: null };
    try { tok = localStorage.getItem("chat_token"); } catch (e) {}
    paint(last);
    tok && fetch("https://api.misereperdue.com/api/vip", { headers: { Authorization: "Bearer " + tok } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) { v && row.isConnected && paint(last = v); })
      .catch(function () {});
    /* the #ID beside your name, when the signed-in record doesn't carry it */
    numId == null && me.username && fetch("https://api.misereperdue.com/api/user/" + encodeURIComponent(me.username))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { var n = j && (j.numId != null ? j.numId : j.user && j.user.numId); if (n != null) { numId = n; row.isConnected && paint(last); } })
      .catch(function () {});
    return row;
  }
  function rcSettingsRow() {
    var row = document.createElement("div");
    row.className = "chat-xbox rc-row";
    var has = s && s.hasRecovery;
    row.innerHTML =
      '<span class="rc-row-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" data-hi="fade"><path d="M14 21L18 3"/><path d="M6 21L10 3"/><path d="M5 8H21"/><path d="M3 16H19"/></svg></span><span class="rc-row-text"><span class="rc-row-title">Recovery code</span><span class="rc-row-status">' +
      (has
        ? "Saved · " + (s.recoveryCreatedAt ? new Date(s.recoveryCreatedAt).toLocaleDateString() : "")
        : "Not set up") +
      '</span></span><button type="button" class="btn chat-xlink rc-row-btn">' +
      (has ? "New code" : "Create") +
      "</button>";
    row.querySelector(".rc-row-btn").addEventListener("click", function () {
      rcCreate(s && s.hasRecovery ? "regen" : "create-row");
    });
    return row;
  }
  /* ---------- Powers & Stars (per dc) ----------
     Stars are the existing points balance. Powers are bought with Stars in the
     Powers sheet and switched on/off there. The Stars sheet shows the balance,
     recent purchases and gifts, and a Get stars button to the shop's Stars packs.
     API: GET /api/powers, POST /api/powers/buy|set, GET /api/stars (misery-worker). */
  var POW_ICON = '<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z"/>',
    STAR_ICON = '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>',
    POW_X = "<button type='button' class='rc-x-close' aria-label='Close'><svg class='mp-x-ico' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='M18.9991 19L5 5.00098'/><path d='M19 5L5.00092 18.999'/></svg></button>",
    /* Tight viewBox around the star so its drawn height equals the CSS box (sized to the digits' cap height). */
    STARS_SVG = "<svg data-ph='1' class='stars-ico mp-star' viewBox='2.3 2.3 19.4 18.5' aria-hidden='true'><path fill='currentColor' stroke='currentColor' stroke-width='2.4' stroke-linejoin='round' d='M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z'/></svg>",
    powMap = {},
    powCat = null;
  function powKeep(j) {
    j && (j.catalog || []).forEach(function (p) { powMap[p.id] = p; });
    return j;
  }
  function powCatalog() {
    powCat ||
      ((powCat = E("/api/powers").then(function (j) {
        if (!j || !j.ok) throw j;
        return powKeep(j);
      })),
      powCat.catch(function () { powCat = null; }));
    return powCat;
  }
  function powIco(p) {
    var ico=(window.MPPowerIcon && p && MPPowerIcon(p.id)) || x((p && p.icon) || "✦");
    return '<span class="pow-ico" data-pw="' + x((p && p.id) || "") + '" aria-hidden="true">' + ico + "</span>";
  }
  function powName(id) {
    return (powMap[id] && powMap[id].name) || id;
  }
  /* Pill under the stars/badges row: 3 power bubbles (switched-on first) and a round +N bubble for the
     rest; tap to list them all (per dc). */
  function powRow(user) {
    /* Chanel / Louis are Hat styles, not powers of their own (per dc) */
    var ids = ((user && user.powers) || []).filter(function (id) { return id !== "couture" && id !== "louis"; });
    if (!ids.length) return null;
    var on = user.powersOn || [],
      w = document.createElement("div"),
      b = document.createElement("button"),
      list = document.createElement("div"),
      MAX = 3;
    w.className = "mp-pb-pow";
    b.type = "button";
    b.className = "mp-pb-pow-pill";
    b.setAttribute("aria-expanded", "false");
    list.className = "mp-pb-pow-list";
    list.hidden = !0;
    w.appendChild(b);
    w.appendChild(list);
    function paint() {
      b.innerHTML =
        '<span class="mp-pb-pow-k"><svg ' + MP_IC + ">" + POW_ICON + '</svg>Powers</span><span class="mp-pb-pow-icons">' +
        ids.slice().sort(function (a, c) { return (on.indexOf(c) >= 0) - (on.indexOf(a) >= 0); }).slice(0, MAX).map(function (id) { return powIco(powMap[id]); }).join("") +
        (ids.length > MAX ? '<span class="mp-pb-pow-more" aria-label="' + (ids.length - MAX) + ' more">+' + (ids.length - MAX) + "</span>" : "") +
        '<svg class="mp-pb-pow-chev" ' + MP_IC + '><path d="M7 10c2 0 4 4 5 4s3-4 5-4"/></svg></span>';
      b.setAttribute("aria-label", ids.length + (ids.length === 1 ? " power" : " powers") + ", show all");
      list.innerHTML = ids
        .map(function (id) {
          return '<div class="mp-pb-pow-item' + (on.indexOf(id) >= 0 ? " on" : "") + '">' + powIco(powMap[id]) + "<span>" + x(powName(id)) + "</span></div>";
        })
        .join("");
    }
    paint();
    powCatalog().then(function () { w.isConnected && paint(); }, function () {});
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = list.hidden;
      list.hidden = !open;
      w.classList.toggle("is-open", open);
      b.setAttribute("aria-expanded", String(open));
    });
    return w;
  }
  /* Powers/Stars pages: the open profile morphs into them (Back returns to the
     profile). Opened without a profile (MPOpenPowers/MPOpenStars), they fall
     back to a sheet. */
  function powSheet(title, cls, inner) {
    var w = document.createElement("div");
    w.className = "pow-page " + cls;
    w.innerHTML = inner;
    if (mpPBel && mpPBel.isConnected && mpPBel._page) {
      mpPBel._page(title, w);
      return w;
    }
    var b = rcLayer(POW_X + "<h2 class='rc-title'>" + title + "</h2>", cls);
    b.querySelector(".rc-card").classList.add("pow-sheet");
    b.querySelector(".rc-card").appendChild(w);
    b.querySelector(".rc-x-close").addEventListener("click", rcClose);
    b.addEventListener("click", function (e) { e.target === b && rcClose(); });
    return w;
  }
  function powStars(n) {
    s && ((s.points = n), te(n));
  }
  function starsGo() {
    rcClose();
    var packs = [], P = (window.MP && MP.PRODUCTS) || {};
    Object.keys(P).forEach(function (k) { var p = P[k], nm = p && String(p.name || "").trim(), m = p && /^(\d+)\s+stars?$/i.exec(nm); p && ("stars" === p.handle || /^stars$/i.test(nm)) ? packs.push([0, p.id]) : m && packs.push([+m[1], p.id]); });
    packs.sort(function (a, b) { return a[0] - b[0]; });
    if (packs.length) {
      mpPBel && mpPBel.isConnected && mpPBclose(!0);
      return void (location.hash = "#product/" + packs[0][1]);
    }
    mpPBel && mpPBel.isConnected && mpPBel._page && mpPBclose(!0);
    location.hash = "#product/gid://shopify/Product/15505333813350"; // Stars; the page loads products itself
  }
  function powOpen() {
    if (!s || !d) return;
    var b = powSheet("Powers", "pow-back", "<div class='stars-bal pow-sum' role='img'></div><div class='pow-body'><p class='pow-note'>Loading…</p></div><button type='button' class='pow-get'>Buy stars</button>"),
      body = b.querySelector(".pow-body"),
      st = null,
      busy = !1;
    b.querySelector(".pow-get").addEventListener("click", starsGo);
    /* Square tiles in a 2-column grid. Owned powers select like badges (tap to
       highlight, tap again to clear; several can be active); others show a price
       and buy on a second tap. */
    /* Hugeicons Pipette (stroke), MIT. Ink flips by swatch luminance so it stays legible. */
    var POW_PICKER = '<svg class="pow-sw-pick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15.586 12.463l-5.68 5.68l-.09.09a4.06 4.06 0 0 1-1.968 1.052l-.125.026l-.207.041a3.57 3.57 0 0 0-1.826.978l-.25.25a1.435 1.435 0 0 1-2.028-2.03l.249-.25a3.57 3.57 0 0 0 .977-1.826l.042-.207l.025-.124a4.06 4.06 0 0 1 1.143-2.058l5.68-5.68"/><path d="m11.168 7.8l5.021 5.021a1.522 1.522 0 1 0 2.152-2.152L13.32 5.648A1.522 1.522 0 1 0 11.168 7.8Zm2.898-1.93l2.029-2.03a2.87 2.87 0 1 1 4.058 4.058l-2.03 2.03"/></svg>';
    function powSwInk(hex) {
      if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return "#fff";
      function lin(c) { c = c / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
      var r = lin(parseInt(hex.slice(1, 3), 16)), g = lin(parseInt(hex.slice(3, 5), 16)), b = lin(parseInt(hex.slice(5, 7), 16));
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 0.55 ? "#111" : "#fff";
    }
    /* Settings (per dc): a selected power that has settings opens into a full-width box with its
       options (colour swatches, choices) selected like badges. */
    function setPanel(p) {
      var cur = (st.settings && st.settings[p.id]) || {};
      return '<div class="pow-set">' + p.settings.filter(function (f) {
        if (PW_NOCOLOR[p.id] && f.type === "color") return false;
        /* Chanel colours only while Chanel is the chosen hat (per dc) */
        return !(p.id === "hat" && f.key === "chanel" && (cur.style || "beanie") !== "chanel");
      }).map(function (f) {
        var val = cur[f.key] != null ? cur[f.key] : f.def;
        return '<div class="pow-set-row"><span class="pow-set-k">' + x(f.label) + '</span><div class="pow-set-opts" role="group" aria-label="' + x(p.name + " " + f.label) + '">' +
          f.options.filter(function (o) { return !o.requires || st.owned.indexOf(o.requires) >= 0; }).map(function (o) {
            var on = o.v === val;
            return f.type === "color"
              ? '<button type="button" class="pow-sw' + (on ? " is-on" : "") + '" data-k="' + x(f.key) + '" data-v="' + x(o.v) + '" style="--sw:' + x(o.color) + '" aria-pressed="' + on + '" aria-label="' + x(o.label) + '"></button>'
              : '<button type="button" class="pow-ch' + (on ? " is-on" : "") + '" data-k="' + x(f.key) + '" data-v="' + x(o.v) + '" aria-pressed="' + on + '">' + x(o.label) + "</button>";
          }).join("") +
          (f.type === "color" && f.custom ? (function () {
            var hex = /^#[0-9a-f]{6}$/i.test(val || "");
            return '<button type="button" class="pow-sw pow-sw-custom' + (hex ? " is-on" : "") + '" data-k="' + x(f.key) + '" data-v="' + x(hex ? val : "") + '" style="--picker-ink:' + powSwInk(hex ? val : "") + (hex ? ';--sw:' + x(val) : "") + '" aria-label="Custom colour" aria-expanded="false"' + (hex ? ' aria-pressed="true"' : "") + '>' + POW_PICKER + "</button>";
          })() : "") + "</div></div>";
      }).join("") + "</div>";
    }
    function reqName(p) { var q = (st.catalog || []).find(function (c) { return c.id === p.requires; }); return (q && q.name) || "another power"; }
    function tile(p, mine) {
      var on = mine && st.on.indexOf(p.id) >= 0,
        locked = !mine && p.requires && st.owned.indexOf(p.requires) < 0,
        poor = !mine && (locked || st.stars < p.price);
      var sets = powSets(p);
      if (on && sets.length)
        return (
          '<div class="pow-tile is-owned is-selected has-set' + (justOpened === p.id ? " is-new" : "") + '" data-id="' + x(p.id) + '">' +
          '<button type="button" class="pow-tile-main" aria-pressed="true" aria-label="' + x(p.name) + ', on">' + powIco(p) +
          '<span class="pow-tile-copy"><b class="pow-tn">' + x(p.name) + '</b><span class="pow-td">' + x(p.desc || "") + "</span></span></button>" +
          setPanel({ id: p.id, name: p.name, settings: sets }) + "</div>"
        );
      return (
        '<button type="button" class="pow-tile' + (mine ? " is-owned" : " is-shop") + (locked ? " is-locked" : !mine && p.requires && st.on.indexOf(p.requires) < 0 ? " is-dim" : "") + (on ? " is-selected" : "") + '" data-id="' + x(p.id) + '"' +
        (mine ? ' aria-pressed="' + on + '" aria-label="' + x(p.name) + (on ? ", on" : ", off") + '"' : ' aria-label="' + (locked ? x(p.name) + ", needs the " + x(reqName(p)) + " power" : "Buy " + x(p.name) + " for " + x(p.price) + " stars") + '"' + (poor ? " disabled" : "")) +
        ">" + powIco(p) + '<b class="pow-tn">' + x(p.name) + "</b>" +
        (mine ? '<span class="pow-td">' + x(p.desc || "") + "</span>" : '<span class="pow-price">' + (locked ? '<svg class="pow-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg> ' + x(reqName(p)) : mpStar() + " " + x(p.price)) + "</span>") +
        "</button>"
      );
    }
    /* Layout v2 (per dc): owned powers and charms are fixed-height rows with a switch (nothing reflows);
       a power's settings live on its own page that slides in; the shop is a sideways row of cards. */
    var detail = null, slideDir = 0;
    /* Which powers stack (per dc), measured by rendering every pair with the live CSS:
       name effects compete (one animation, one fill colour), bubble and avatar effects mostly stack.
       clash: id -> what happens when both are on. */
    var COMBO = {
      glow:   { clash: { glitch: "Glitch replaces the glow", melt: "Melt replaces the glow" } },
      ink:    { clash: { rgb: "RGB colours your name instead" } },
      glitch: { clash: { glow: "Glitch replaces the glow", melt: "Melt runs instead", rgb: "RGB runs instead" } },
      melt:   { clash: { glow: "Melt replaces the glow", glitch: "Melt runs instead" }, special: { rgb: "Drips take RGB's colours" } },
      rgb:    { clash: { ink: "RGB colours your name instead", glitch: "RGB runs instead" }, special: { melt: "Drips take RGB's colours" } },
      halo:   { clash: { sphere: "In chat the orb covers the ring; your profile ring stays" } },
      sphere: { clash: { halo: "In chat the orb covers the ring; your profile ring stays" } },
      bubble: { special: { aura: "Aura can match your bubble colour" } },
      aura:   { special: { bubble: "Can match your bubble colour" } },
      hat:    { special: { sphere: "Sits on top of the orb" } },
      couture:{ clash: { hat: "Worn instead of your Hat", louis: "Worn instead of the Louis Beanie" }, special: { sphere: "Sits on top of the orb" } },
      louis:  { clash: { hat: "Worn instead of your Hat", couture: "Chanel Beanie is worn instead" }, special: { sphere: "Sits on top of the orb" } }
    };
    function combos(p) {
      var cat = (st.catalog || []).filter(function (q) { return q.id !== p.id; });
      var c = COMBO[p.id] || {}, clash = c.clash || {}, special = c.special || {};
      /* charms combine with every power (and need Charms on); powers combine with every charm */
      /* Hat styles (Chanel / Louis) aren't powers you stack, so they never appear as chips */
      cat = cat.filter(function (q) { return q.kind !== "hatstyle"; });
      var good = cat.filter(function (q) { return q.kind !== "charm" && !clash[q.id]; }),
        bad = cat.filter(function (q) { return clash[q.id]; });
      var chip = function (q, note) {
        var on = st.on.indexOf(q.id) >= 0, own = st.owned.indexOf(q.id) >= 0;
        return '<span class="pw-chip' + (on ? " is-on" : own ? "" : " is-locked") + '"><i data-pw="' + x(q.id) + '">' + ((window.MPPowerIcon && MPPowerIcon(q.id)) || x(q.icon || "\u2726")) + "</i><b>" + x(q.name) + "</b>" + (note ? "<small>" + x(note) + "</small>" : "") + "</span>";
      };
      return '<div class="pw-combo"><div class="pw-combo-h">Combines with</div><div class="pw-chips">' +
        good.map(function (q) { return chip(q, special[q.id] || ""); }).join("") +
        '<span class="pw-chip is-note"><i>\ud83d\udc8e</i><b>All charms</b></span></div>' +
        (bad.length ? '<div class="pw-combo-h">Doesn\u2019t stack with</div><div class="pw-chips is-clash">' + bad.map(function (q) { return chip(q, clash[q.id]); }).join("") + "</div>" : "") +
        "</div>";
    }
    b._back = function () {
      if (!detail) return !1;
      detail = null;
      slideDir = -1;
      render();
      return !0;
    };
    function powSets(p) { return (p.settings || []).filter(function (f) { return !(PW_NOCOLOR[p.id] && f.type === "color") && (!f.requires || st.owned.indexOf(f.requires) >= 0); }); }
    function summary(p, sets) {
      var cur = (st.settings && st.settings[p.id]) || {}, f = sets[0];
      if (!f) return "";
      var v = cur[f.key] != null ? cur[f.key] : f.def, o = (f.options || []).find(function (q) { return q.v === v; });
      if (f.type === "color") {
        var col = o ? o.color : /^#[0-9a-f]{6}$/i.test(v || "") ? v : "";
        return '<span class="pw-sub"><i class="pw-dot" style="--sw:' + x(col) + '"></i>' + x(o ? o.label : "Custom") + "</span>";
      }
      return '<span class="pw-sub">' + x(f.label) + ": " + x(o ? o.label : v) + "</span>";
    }
    function sw(p, on) {
      return '<button type="button" class="pw-switch" role="switch" aria-checked="' + on + '" aria-label="' + x(p.name) + '" data-id="' + x(p.id) + '"><i></i></button>';
    }
    function row(p) {
      var on = st.on.indexOf(p.id) >= 0, sets = powSets(p);
      return '<div class="pw-row has-set' + (on ? " is-on" : "") + '" data-id="' + x(p.id) + '">' +
        '<button type="button" class="pw-open" data-id="' + x(p.id) + '" aria-label="' + x(p.name) + ' details">' +
        '<span class="pw-ico" data-pw="' + x(p.id) + '">' + ((window.MPPowerIcon && MPPowerIcon(p.id)) || x(p.icon || "\u2726")) + '</span><span class="pw-copy"><b>' + x(p.name) + "</b>" + summary(p, sets) + "</span>" +
        '<span class="pw-chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6c0 0 6 4.4 6 6s-6 6-6 6"/></svg></span>' +
        "</button>" + sw(p, on) + "</div>";
    }
    function page(p) {
      var on = st.on.indexOf(p.id) >= 0;
      return '<div class="pw-page" data-id="' + x(p.id) + '">' +
'<div class="pw-hero"><span class="pw-ico pw-ico-lg" data-pw="' + x(p.id) + '">' + ((window.MPPowerIcon && MPPowerIcon(p.id)) || x(p.icon || "\u2726")) + '</span><div class="pw-hero-copy"><b>' + x(p.name) + '</b><span>' + x(p.desc || "") + "</span></div>" + sw(p, on) + "</div>" +
        (powSets(p).length ? '<div class="pow-tile pw-set-card" data-id="' + x(p.id) + '">' + setPanel({ id: p.id, name: p.name, settings: powSets(p) }) + "</div>" : "") +
        combos(p) +
        '<p class="pow-status" role="status" aria-live="polite"></p></div>';
    }
    function render(msg) {
      var sum = b.querySelector(".pow-sum");
      sum.innerHTML = STARS_SVG + "<b>" + x(st.stars) + "</b>";
      sum.setAttribute("aria-label", st.stars + " stars");
      starsFit(sum);
      var cat = st.catalog || [],
        mine = cat.filter(function (p) { return st.owned.indexOf(p.id) >= 0; }),
        rest = cat.filter(function (p) { return st.owned.indexOf(p.id) < 0; }),
        dp = detail && mine.find(function (p) { return p.id === detail; });
      if (!dp) detail = null;
      /* Chanel / Louis (kind hatstyle) are picked in Hat's settings, so they get no row or switch (per dc) */
      var minePow = mine.filter(function (p) { return p.kind !== "charm" && p.kind !== "hatstyle"; }), mineCh = mine.filter(function (p) { return p.kind === "charm"; });
      var keepX = body.querySelector(".pw-shop") ? body.querySelector(".pw-shop").scrollLeft : 0;
      body.innerHTML = dp ? page(dp) :
        (mine.length ? "" : "<p class='pow-note'>You don't have any powers yet.</p>") +
        (minePow.length ? '<div class="pow-h">Your powers</div><div class="pw-list">' + minePow.map(row).join("") + "</div>" : "") +
        (mineCh.length ? (mineCh.length > 1 ? "<p class='pow-note'>One charm shows by your name at a time. Switching one on swaps it in.</p>" : "") + '<div class="pw-list' + (st.on.indexOf("charm") < 0 ? " is-charm-off" : "") + '">' + mineCh.map(row).join("") + "</div>" : "") +
        '<p class="pow-status" role="status" aria-live="polite">' + x(msg || "") + "</p>" +
        (rest.length ? '<div class="pow-h">Get more</div><div class="pw-shop">' + rest.map(function (p) { return tile(p, !1); }).join("") + "</div>" : "");
      if (dp && msg) status(msg);
      var shop = body.querySelector(".pw-shop");
      shop && keepX && (shop.scrollLeft = keepX);
      if (slideDir && body.firstElementChild && body.animate && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        body.animate([{ transform: "translateX(" + 28 * slideDir + "px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.32,.72,0,1)" });
      }
      slideDir = 0;
    }
    function status(t) {
      var el = body.querySelector(".pow-status");
      el && (el.textContent = t);
    }
    /* Your profile view reads your account object: keep its powers in step (per dc). */
    function powMe() {
      if (!s) return;
      s.powers = st.owned.slice();
      s.powersOn = st.on.slice();
      s.powerSettings = Object.assign({}, st.settings || {});
      mpPBput(s);
      /* Your own chat name follows the change right away; the Worker's {t:"pw"} and the next message's m.pw confirm it. */
      mpPwSet(s.username, mpPwFromProfile(s));
    }
    var confirmT = 0, justOpened = null;
    function saveSetting(opt) {
      var t = opt.closest("[data-id]"),
        id = t.getAttribute("data-id"),
        k = opt.getAttribute("data-k"),
        v = opt.getAttribute("data-v"),
        patch = {};
      patch[k] = v;
      busy = !0;
      /* Optimistic: highlight now, roll back if the save fails. */
      opt.parentNode.querySelectorAll("button").forEach(function (o) { var on = o === opt; o.classList.toggle("is-on", on); o.setAttribute("aria-pressed", String(on)); });
      status("Saving\u2026");
      E("/api/powers/settings", { method: "POST", body: { id: id, settings: patch } })
        .then(function (j) {
          busy = !1;
          if (!j || !j.ok) throw j;
          st.settings = st.settings || {};
          st.settings[id] = j.settings;
          /* picking a plain Hat style switches the Chanel/Louis beanies off on the server (per dc) */
          if (Array.isArray(j.powersOn)) st.on = j.powersOn.slice();
          powMe();
          justOpened = null;
          b.isConnected && render("Saved.");
        })
        .catch(function (j) {
          busy = !1;
          b.isConnected && render((j && j.error) || "Couldn't save that setting.");
        });
    }
    /* Custom colour (per dc): an instant inline picker (hue + lightness + preview), no native dialog. */
    function cpHex(h, l) {
      var s1 = 0.85, L = l / 100, a = s1 * Math.min(L, 1 - L), f = function (n) { var k = (n + h / 30) % 12, c = L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ("0" + Math.round(c * 255).toString(16)).slice(-2); };
      return "#" + f(0) + f(8) + f(4);
    }
    function cpPaint(cp) {
      var h = +cp.querySelector(".pow-cp-h").value, l = +cp.querySelector(".pow-cp-l").value, hex = cpHex(h, l);
      cp.setAttribute("data-hex", hex);
      cp.style.setProperty("--cp", hex);
      cp.style.setProperty("--cp-mid", cpHex(h, 52));
    }
    body.addEventListener("input", function (e) {
      var cp = e.target.closest(".pow-cp");
      cp && cpPaint(cp);
    });
    body.addEventListener("click", function (e) {
      var use = e.target.closest(".pow-cp-use");
      if (use) {
        var cp = use.closest(".pow-cp"), cb = cp.parentNode.querySelector(".pow-sw-custom");
        if (busy || !cb) return;
        cb.setAttribute("data-v", cp.getAttribute("data-hex"));
        saveSetting(cb);
        return;
      }
      var cbtn = e.target.closest(".pow-sw-custom");
      if (cbtn) {
        var row = cbtn.closest(".pow-set-row"), open = row.querySelector(".pow-cp");
        if (open) { open.remove(); cbtn.setAttribute("aria-expanded", "false"); return; }
        var p0 = document.createElement("div");
        p0.className = "pow-cp";
        p0.innerHTML = '<span class="pow-cp-prev" aria-hidden="true"></span><div class="pow-cp-sl"><input type="range" class="pow-cp-h" min="0" max="359" value="200" aria-label="Hue"><input type="range" class="pow-cp-l" min="28" max="78" value="58" aria-label="Lightness"></div><button type="button" class="pow-ch pow-cp-use">Use</button>';
        row.appendChild(p0);
        cbtn.setAttribute("aria-expanded", "true");
        cpPaint(p0);
        return;
      }
      if (e.target.closest(".pow-cp")) return;
      var opt = e.target.closest(".pow-sw,.pow-ch");
      if (opt) {
        if (!busy && !opt.classList.contains("is-on")) saveSetting(opt);
        return;
      }
      var swb = e.target.closest(".pw-switch");
      var openb = !swb && e.target.closest(".pw-open");
      if (openb) {
        var rr = openb.closest(".pw-row");
        if (rr && rr.classList.contains("has-set")) { detail = openb.getAttribute("data-id"); slideDir = 1; render(); return; }
        swb = rr && rr.querySelector(".pw-switch");
      }
      if (swb) {
        if (busy) return;
        var sid = swb.getAttribute("data-id"), nextOn = st.on.indexOf(sid) < 0;
        busy = !0;
        /* Optimistic: flip now, confirm with the server, roll back on failure. */
        swb.setAttribute("aria-checked", String(nextOn));
        var hostRow = swb.closest(".pw-row");
        hostRow && hostRow.classList.toggle("is-on", nextOn);
        E("/api/powers/set", { method: "POST", body: { id: sid, on: nextOn } })
          .then(function (j) {
            if (!j || !j.ok) throw j;
            st.owned = j.owned;
            st.on = j.on;
            busy = !1;
            powMe();
            b.isConnected && render();
          })
          .catch(function (j) {
            busy = !1;
            var m0 = (j && j.error) || "Couldn't update powers.";
            m0 = m0.replace(/\bCharm\b/, "Charms");
            b.isConnected && render(m0.charAt(0).toUpperCase() + m0.slice(1) + (/charm/i.test(m0) ? "." : ""));
          });
        return;
      }
      var btn = e.target.closest(".pow-tile-main") ? e.target.closest(".pow-tile") : e.target.closest(".pow-tile");
      if (!btn || busy || btn.disabled || btn.classList.contains("pw-set-card")) return;
      var id = btn.getAttribute("data-id");
      if (btn.classList.contains("is-owned")) {
        var next = st.on.indexOf(id) < 0;
        busy = !0;
        body.querySelectorAll(".pow-tile,.pow-tile-main").forEach(function (t) { t.disabled = !0; });
        status("Saving…");
        E("/api/powers/set", { method: "POST", body: { id: id, on: next } })
          .then(function (j) {
            if (!j || !j.ok) throw j;
            st.owned = j.owned;
            st.on = j.on;
            busy = !1;
            powMe();
            justOpened = next ? id : null;
            b.isConnected && render();
            var opened = next && body.querySelector('.pow-tile.has-set[data-id="' + id + '"]');
            opened && setTimeout(function () { try { opened.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {} }, 60);
          })
          .catch(function (j) {
            busy = !1;
            b.isConnected && render((j && j.error) || "Couldn't update powers.");
          });
        return;
      }
      /* one tap buys (per dc, Dec 6: only Sign out asks twice) */
      clearTimeout(confirmT);
      busy = !0;
      btn.disabled = !0;
      btn.querySelector(".pow-price").innerHTML = '<span class="btn-spin"></span>';
      E("/api/powers/buy", { method: "POST", body: { id: id } })
        .then(function (j) {
          busy = !1;
          if (!j || !j.ok) return void (b.isConnected && render(j && j.error === "not enough stars" ? "Not enough stars." : j && /^buy the .+ power first$/.test(j.error || "") ? ("B" + j.error.slice(1) + ".").replace("Charm power", "Charms power") : "Couldn't buy that power."));
          st.stars = j.stars;
          st.owned = j.owned;
          st.on = j.on;
          powStars(j.stars);
          powMe();
          b.isConnected && render();
        })
        .catch(function () {
          busy = !1;
          b.isConnected && render("Couldn't buy that power.");
        });
    });
    E("/api/powers")
      .then(function (j) {
        if (!b.isConnected) return;
        if (!j || !j.ok) throw j;
        powKeep(j);
        st = { catalog: j.catalog || [], owned: j.owned || [], on: j.on || [], settings: j.settings || {}, stars: j.stars || 0 };
        render();
      })
      .catch(function () {
        b.isConnected && (body.innerHTML = "<p class='pow-note'>Couldn't load powers. Try again soon.</p>");
      });
  }
  function starsWho(e) {
    return e.t === "gift-out" ? e.to : e.t === "gift-in" || e.t === "grant" ? e.from : "";
  }
  function starsAv(name) {
    var info = (Je && Je[String(name).toLowerCase()]) || {},
      wrap;
    if (info.hasImg || info.imgV != null) wrap = J(name, info.avatar, "sm", info.imgV);
    else if (s && String(name).toLowerCase() === String(s.username).toLowerCase() && X() != null)
      wrap = J(name, s.avatar, "sm", X());
    else {
      wrap = document.createElement("span");
      wrap.className = "chat-avatar-wrap";
      var i = document.createElement("span");
      i.className = "chat-avatar sm";
      i.textContent = String(name || "?").replace(/^@/, "").charAt(0).toUpperCase() || "?";
      wrap.appendChild(i);
    }
    ee(wrap, name);
    return wrap;
  }
  function starsLine(e) {
    var row = document.createElement("div");
    row.className = "stars-row";
    var lead = document.createElement("span");
    lead.className = "stars-lead";
    lead.setAttribute("aria-hidden", "true");
    var who = starsWho(e);
    if (who) lead.appendChild(starsAv(who));
    else if (e.t === "buy" && e.power) lead.innerHTML = powIco(powMap[e.power]);
    else {
      lead.innerHTML = '<span class="stars-lead-ico"><svg ' + MP_IC + ">" + STAR_ICON + "</svg></span>";
    }
    row.appendChild(lead);
    var what = document.createElement("span");
    what.className = "stars-what";
    var prefix = { buy: "Bought ", "gift-in": "Gift from ", "gift-out": "Gift to ", pack: "Stars pack", grant: "Added by ", refund: "Refund" }[e.t] || "Stars";
    if (e.t === "buy") what.appendChild(document.createTextNode(prefix + powName(e.power)));
    else if (who) {
      what.appendChild(document.createTextNode(prefix));
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stars-who";
      btn.textContent = mpAt(who) || "someone";
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        mpPB(who);
      });
      what.appendChild(btn);
    } else what.appendChild(document.createTextNode(prefix));
    row.appendChild(what);
    var when = document.createElement("span");
    when.className = "stars-when";
    when.textContent = e.at ? new Date(e.at).toLocaleDateString(void 0, { month: "short", day: "numeric" }) : "";
    row.appendChild(when);
    var n = Number(e.n) || 0,
      amt = document.createElement("b");
    amt.className = "stars-n" + (n > 0 ? " is-plus" : "");
    amt.textContent = (n > 0 ? "+" : "−") + String(Math.abs(n));
    row.appendChild(amt);
    return row;
  }
  /* Size the star to the drawn height of the digits (ascent+descent of the
     actual glyphs), so icon and number are exactly the same height. */
  function starsFit(row) {
    try {
      var n = row.querySelector("b"),
        i = row.querySelector(".stars-ico"),
        cs = getComputedStyle(n),
        c = document.createElement("canvas").getContext("2d");
      c.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      var m = c.measureText(n.textContent || "0"),
        h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      h > 0 && ((i.style.height = h + "px"), (i.style.width = h * (19.4 / 18.5) + "px"), (i.style.marginBottom = -m.actualBoundingBoxDescent + "px"));
    } catch (e) {}
  }
  function starsOpen() {
    if (!s || !d) return;
    var b = powSheet("Stars", "stars-back", "<div class='stars-bal' role='img' aria-label='" + x(s.points || 0) + " stars'>" + STARS_SVG + "<b>" + x(s.points || 0) + "</b></div><button type='button' class='pow-get stars-get'>Buy stars</button><div class='pow-h'>Recent</div><div class='stars-log'><p class='pow-note'>Loading…</p></div>"),
      log = b.querySelector(".stars-log"),
      row = b.querySelector(".stars-bal");
    b.querySelector(".stars-get").addEventListener("click", starsGo);
    starsFit(row);
    document.fonts && document.fonts.ready && document.fonts.ready.then(function () { row.isConnected && starsFit(row); });
    Promise.all([E("/api/stars"), powCatalog().catch(function () {})])
      .then(function (r) {
        var j = r[0];
        if (!b.isConnected) return;
        if (!j || !j.ok) throw j;
        b.querySelector(".stars-bal b").textContent = j.stars || 0;
        b.querySelector(".stars-bal").setAttribute("aria-label", (j.stars || 0) + " stars");
        starsFit(row);
        powStars(j.stars || 0);
        var items = j.log || [];
        if (!items.length) log.innerHTML = "<p class='pow-note'>Power purchases and gifted stars show up here.</p>";
        else {
          log.innerHTML = "";
          items.forEach(function (e) { log.appendChild(starsLine(e)); });
        }
      })
      .catch(function () {
        b.isConnected && (log.innerHTML = "<p class='pow-note'>Couldn't load your stars. Try again soon.</p>");
      });
  }
  /* Gift stars (others' profiles): pick an amount like a badge, then send. */
  function giftOpen(user, bar) {
    if (!s || !d || !user) return;
    var AMTS = [1, 5, 10, 25, 50, 100],
      pick = 0,
      busy = !1,
      w = powSheet("Gift stars", "gift-page",
        "<p class='pow-bal'></p><p class='gift-to'></p><div class='pow-grid gift-grid'></div><label class='gift-custom'><span>Custom</span><input type='number' inputmode='numeric' min='1' step='1' placeholder='20' aria-label='Custom amount'></label><p class='pow-status' role='status' aria-live='polite'></p><button type='button' class='pow-get gift-send' disabled>Choose an amount</button>"),
      grid = w.querySelector(".gift-grid"),
      send = w.querySelector(".gift-send"),
      st = w.querySelector(".pow-status");
    w.querySelector(".gift-to").textContent = "to " + mpAt(user.username);
    function paint() {
      w.querySelector(".pow-bal").innerHTML = mpStar("pow-star") + ' <b>' + x(s.points || 0) + "</b> stars to give";
      grid.innerHTML = AMTS.map(function (n) {
        var on = n === pick;
        return '<button type="button" class="pow-tile gift-amt' + (on ? " is-selected" : "") + '" data-n="' + n + '" aria-pressed="' + on + '"' + ((s.points || 0) < n || busy ? " disabled" : "") + '><span class="gift-n">' + mpStar() + " " + n + "</span></button>";
      }).join("");
      send.disabled = busy || !pick;
      send.textContent = pick ? "Send " + pick + (pick === 1 ? " star" : " stars") : "Choose an amount";
    }
    var custom = w.querySelector(".gift-custom input");
    custom.addEventListener("input", function () {
      var n = Math.floor(Number(custom.value));
      pick = n >= 1 && n <= (s.points || 0) ? n : 0;
      st.textContent = custom.value && !pick ? (n > (s.points || 0) ? "Not enough stars." : "Choose an amount.") : "";
      paint();
    });
    grid.addEventListener("click", function (e) {
      var t = e.target.closest(".gift-amt");
      if (!t || t.disabled || busy) return;
      var n = +t.getAttribute("data-n");
      pick = pick === n ? 0 : n;
      custom.value = "";
      st.textContent = "";
      paint();
    });
    send.addEventListener("click", function () {
      if (!pick || busy) return;
      busy = !0;
      paint();
      send.innerHTML = '<span class="btn-spin"></span>';
      st.textContent = "Sending…";
      E("/api/stars/gift", { method: "POST", body: { to: user.username, n: pick } })
        .then(function (j) {
          busy = !1;
          if (!j || !j.ok) {
            st.textContent = j && j.error === "not enough stars" ? "Not enough stars." : (j && j.error) || "Couldn't send stars.";
            return void (w.isConnected && paint());
          }
          powStars(j.stars);
          user.points = j.theirStars;
          bar && bar._profile && (bar._profile.points = j.theirStars);
          mpPBput(user);
          var sent = pick;
          pick = 0;
          paint();
          st.textContent = "Sent " + sent + (sent === 1 ? " star" : " stars") + " to " + mpAt(user.username) + ".";
          setTimeout(function () { w.isConnected && bar && bar._back && bar._back(); }, 1100);
        })
        .catch(function () {
          busy = !1;
          st.textContent = "Couldn't send stars.";
          w.isConnected && paint();
        });
    });
    paint();
  }
  /* Dashboard (owner): the profile morphs into it like Powers/Stars (per dc). */
  function dashOpen() {
    var w = powSheet("Dashboard", "dash-page", "<p class='pow-note'>Loading\u2026</p>"),
      inBar = !w.closest(".rc-card");
    if (inBar) {
      window.MPDashHost = function () { return w.isConnected ? w : (window.MPDashHost = null, false); };
    } else {
      rcClose();
      window.MPDashHost = null;
    }
    window.openAnalytics && window.openAnalytics();
  }
  /* Owner (per dc): give / remove powers, switch them, set colours for another user, in Manage user. */
  function mpOwnerPowers(bar, root) {
    var sec = document.createElement("section");
    sec.className = "mp-own-pw";
    sec.innerHTML = '<div class="pow-h">Powers</div><div class="mp-own-pw-list"><p class="pow-note">Loading\u2026</p></div><p class="pow-status" role="status" aria-live="polite"></p>';
    var list = sec.querySelector(".mp-own-pw-list"), status = sec.querySelector(".pow-status");
    function u() { return bar._profile || {}; }
    function paint() {
      var cat = powCat && powMap ? Object.keys(powMap).map(function (k) { return powMap[k]; }) : [];
      var owned = u().powers || [], on = u().powersOn || [], st = u().powerSettings || {};
      list.innerHTML = cat.map(function (p) {
        var has = owned.indexOf(p.id) >= 0, act = on.indexOf(p.id) >= 0, col = !PW_NOCOLOR[p.id] && p.settings && p.settings[0] && p.settings[0].type === "color";
        var cur = (st[p.id] && st[p.id].color) || (col ? p.settings[0].def : ""), hex = PW_COLORS[cur] || (/^#[0-9a-f]{6}$/i.test(cur) ? cur : "#ffffff");
        return '<div class="mp-own-row" data-id="' + x(p.id) + '">' + powIco(p) + '<b>' + x(p.name) + "</b>" +
          (has && col ? '<input type="color" class="mp-own-col" value="' + x(hex) + '" aria-label="' + x(p.name) + ' colour">' : "") +
          (has ? '<button type="button" class="pow-ch mp-own-on' + (act ? " is-on" : "") + '" aria-pressed="' + act + '">' + (act ? "On" : "Off") + "</button>" : "") +
          '<button type="button" class="pow-ch mp-own-give">' + (has ? "Remove" : "Give") + "</button></div>";
      }).join("") || "<p class='pow-note'>No powers yet.</p>";
    }
    function send(id, body) {
      status.textContent = "Saving\u2026";
      body.id = id;
      return E("/api/user/" + encodeURIComponent(u().username) + "/powers", { method: "POST", body: body })
        .then(function (j) {
          if (!j || !j.ok || !j.user) throw j;
          bar._profile = Object.assign({}, u(), j.user);
          mpPBput(bar._profile);
          status.textContent = "Saved.";
          paint();
        })
        .catch(function (j) { status.textContent = (j && j.error) || "Couldn't save."; });
    }
    sec.addEventListener("click", function (e) {
      var r = e.target.closest(".mp-own-row"), id = r && r.getAttribute("data-id");
      if (!id) return;
      if (e.target.closest(".mp-own-give")) send(id, { owned: (u().powers || []).indexOf(id) < 0 });
      else if (e.target.closest(".mp-own-on")) send(id, { on: (u().powersOn || []).indexOf(id) < 0 });
    });
    sec.addEventListener("change", function (e) {
      var c = e.target.closest(".mp-own-col"), r = c && c.closest(".mp-own-row");
      r && send(r.getAttribute("data-id"), { settings: { color: c.value } });
    });
    powCatalog().then(paint, function () { list.innerHTML = "<p class='pow-note'>Couldn't load powers.</p>"; });
    root && root.appendChild(sec);
    return root;
  }
  /* Notification popup (per dc): a visible Chat or Globe header morphs for 2 s into the notification
     (who it's from or the Misery eyes for site notices, what happened, and its kind), then morphs
     back. Never the nav pill (shop, etc.). Tap opens the tray. */
  var ntfQ = [], ntfBusy = !1;
  function mpNotifInfo(n) {
    var who = n.from && n.from !== "MISERY" ? mpAt(n.from) : "", name = n.name || powName(n.power || "");
    var k = n.type, t = "", chip = "";
    if (k === "reply") t = who + " replied to you";
    else if (k === "reaction") t = who + (n.kind === "chat" ? " reacted to your message" : " liked your post");
    else if (k === "mention") t = who + " mentioned you" + (n.kind === "chat" ? " in Chat" : " on the Globe");
    else if (k === "dm") t = who + (n.kind === "group" ? " sent a group message" : " sent you a message");
    else if (k === "whisper" || n.kind === "whisper") t = who + " whispered you";
    else if (k === "vip") t = "You're VIP now";
    else if (k === "milestone") t = n.text || "You hit a milestone";
    else if (k === "follow") t = who + " followed you";
    else if (k === "like") t = who + " liked your post";
    else if (k === "repost") t = who + " reposted your post";
    else if (k === "quote") t = who + " quoted your post";
    else if (k === "gift") t = who + " gifted you " + (n.n || 0) + (n.n === 1 ? " star" : " stars");
    else if (k === "power") t = "You got " + (name || "a power");
    else if (k === "purchase") t = n.kind === "stars" ? (n.n || 0) + " stars added" : (name || "Your power") + " is yours";
    else if (k === "fm" || k === "live" || n.kind === "fm-live") t = "misery fm is live";
    else if (k === "badge") t = name ? "You got the " + name + " badge" : "You got a new badge";
    else t = mpMediaText(n.text || n.preview) || "New notification";
    /* Pills: every gift is "Gift"; everything from the Globe/forum is "Globe". Body text stays. */
    var gift = k === "gift" || k === "power" || /gift/i.test(String(k || "")) || /gift/i.test(String(n.kind || ""));
    var globe = k === "reply" || k === "repost" || k === "follow" || k === "quote" || k === "like" ||
      ((k === "reaction" || k === "mention") && n.kind !== "chat");
    chip = gift ? "Gift" : globe ? "Globe" : k === "reaction" ? "Reaction" : k === "mention" ? "Mention" :
      k === "dm" ? "DM" : (k === "whisper" || n.kind === "whisper") ? "Whisper" : k === "vip" ? "VIP" : k === "milestone" && /^(power-new|everypower)/.test(String(n.kind || "")) ? "Powers" : k === "milestone" ? "Milestone" :
      k === "purchase" ? "Purchase" : k === "fm" || n.kind === "fm-live" ? "FM" : k === "badge" ? "Badge" : "Notification";
    return { title: t, sub: n.preview && k !== "milestone" ? mpMediaText(n.preview) : "", chip: chip, site: !who };
  }
  function mpIsWhisper(n) { return !!n && (n.type === "whisper" || n.kind === "whisper"); }
  window.mpOpenDmNotification = function (n) {
    if (!n || n.type !== "dm" || !/^[a-z0-9-]{6,40}$/.test(n.dmThreadId || "") || !window.MPDM) return false;
    if (!/^#(?:chat|journal)(?:$|[/?])/.test(location.hash)) location.hash = "#journal";
    requestAnimationFrame(function () { MPDM.open("dms", n.dmThreadId); });
    return true;
  };
  function mpChatView() {
    if (document.hidden || !s || !c || !c.closest("#journal.on")) return null;
    var id = window.MPDM && MPDM.target();
    if (id && c.classList.contains("dmx-thread")) return {lane:"dm",threadId:id};
    if (c.classList.contains("dmx-room")) return {lane:"room"};
    return null;
  }
  function mpViewingNotificationSource(n) {
    var view = mpChatView();
    if (!view || !n) return false;
    if (n.type === "dm") return view.lane === "dm" && view.threadId === n.dmThreadId;
    return view.lane === "room" && n.kind === "chat" && (n.type === "mention" || n.type === "reaction");
  }
  // This only describes the authenticated socket's foreground view. Expiry belongs to the Worker.
  (function () {
    var previous = null;
    function report(force, away) {
      var view = !away && mpChatView(), key = view ? view.lane + ":" + (view.threadId || "") : "none";
      if ((key !== previous || force) && window.MPChat && MPChat.wsSend &&
          MPChat.wsSend(Object.assign({t:"chat_view"},view || {lane:"none"}))) previous = key;
    }
    var chatRoot = document.getElementById("chat"), panel = chatRoot && chatRoot.closest("#journal");
    if (panel && window.MutationObserver) {
      var watch = new MutationObserver(function () { report(false); });
      watch.observe(panel,{attributes:true,attributeFilter:["class"]});
      watch.observe(chatRoot,{attributes:true,attributeFilter:["class"]});
    }
    document.addEventListener("mp-chat-view-change",function () { report(false); });
    document.addEventListener("visibilitychange",function () { report(true); });
    document.addEventListener("mp-live-connected",function () { report(true); });
    window.addEventListener("pageshow",function () { report(true); });
    window.addEventListener("pagehide",function () { report(true,true); });
    setInterval(function () { if (mpChatView()) report(true); },15000);
  })();
  function mpNotifPop(n) {
    // Do Not Disturb silences the popup, but the bell still tracks unread items.
    if (mpViewingNotificationSource(n)) return;
    try { window.MPForum && MPForum.refreshNotifs && MPForum.refreshNotifs(); } catch (_) {}
    if (s && s.status === "dnd") return;
    if (mpIsWhisper(n) && n.from && window.mpHide && mpHide.is(n.from)) return; /* hidden users stay quiet */
    ntfQ.push(n);
    ntfBusy || mpNotifNext();
  }
  function mpNotifNext() {
    var n;
    do { n = ntfQ.shift(); } while (n && mpViewingNotificationSource(n));
    if (!n) return void (ntfBusy = !1);
    // Chat alerts use the info toast; the old header is no longer shown in open chats.
    var publicChat = n.kind === "chat" && (n.type === "mention" || n.type === "reaction");
    if((n.type==="dm"||publicChat)&&!document.hidden&&window.mpHide&&mpHide.toast){
      ntfBusy=true;
      var sender=String(n.from||"").toLowerCase(), known=Je[sender]||{}, info=mpNotifInfo(n);
      var version=Number(n.fromAvatarV||n.avatarV||known.imgV)||0;
      var face=J(sender,known.avatar,"sm",/^[a-z0-9_]{1,16}$/.test(sender)?version:void 0);
      var picture=face.querySelector("img");if(picture)picture.loading="eager";
      mpHide.toast(info.title,null,null,{
        icon:face, duration:3200, actionLabel:info.title+". Open chat",
        onTap:function(){
          if (publicChat && window.MPNav && window.MPDM) { MPNav.show("journal"); MPDM.open("room"); }
          else if(!window.mpOpenDmNotification(n)&&window.MPForum) MPForum.showNotifications();
        },
        onDismiss:mpNotifNext
      });
      return;
    }
    var bar, heads = document.querySelectorAll(".panel.on .chat-head"), i;
    for (i = 0; i < heads.length; i++) if (heads[i].getClientRects().length) { bar = heads[i]; break; }
    if (!bar && window.MPProfiles && MPProfiles.chatHead) bar = MPProfiles.chatHead(); // bottom dock
    if (bar && bar.classList.contains("mpd-away")) bar = null;
    if (!bar || bar.classList.contains("is-profile-bar") || document.hidden) {
      /* off Chat/Globe (Shop, a profile...) a whisper still surfaces: a toast with Reply */
      if (!document.hidden && window.mpHide && mpHide.toast) {
        if (mpIsWhisper(n) && n.from) mpHide.toast(mpNotifInfo(n).title, function () { mpWhisperTo(n.from); }, "Reply");
      }
      if (ntfQ.length) { ntfBusy = !0; setTimeout(mpNotifNext, 0); }
      else ntfBusy = !1;
      return;
    }
    ntfBusy = !0;
    var info = mpNotifInfo(n), lay = document.createElement("button"), av;
    lay.type = "button";
    lay.className = "mp-ntf";
    lay.setAttribute("aria-live", "polite");
    if (info.site) av = '<span class="mp-ntf-av is-site"><img src="/img/favicon-eyes-96.png?v=17" alt=""></span>';
    else { var c = Je[String(n.from).toLowerCase()] || {}, a = J(n.from, c.avatar, "sm", c.hasImg ? c.imgV : void 0); av = '<span class="mp-ntf-av"></span>'; }
    lay.innerHTML = av + '<span class="mp-ntf-tx"><b></b><small></small></span>';
    if (!info.site) lay.querySelector(".mp-ntf-av").appendChild(a);
    lay.querySelector("b").textContent = info.title;
    lay.querySelector("small").textContent = info.sub;
    lay.querySelector("small").hidden = !info.sub;
    lay.addEventListener("click", function (e) {
      e.stopPropagation();
      var bell = document.querySelector(".panel.on #chat-bell, .panel.on #forum-bell, #chat-bell, #forum-bell");
      done();
      if (window.mpOpenDmNotification(n)) return;
      if (mpIsWhisper(n) && n.from && mpWhisperTo(n.from)) return;
      bell && bell.click();
    });
    var pos = getComputedStyle(bar).position, setPos = pos === "static";
    setPos && (bar.style.position = "relative");
    bar.appendChild(lay);
    requestAnimationFrame(function () { bar.classList.add("is-ntf"); });
    var tmr = setTimeout(done, 2000), fin = !1;
    function done() {
      if (fin) return;
      fin = !0;
      clearTimeout(tmr);
      bar.classList.remove("is-ntf");
      setTimeout(function () { lay.remove(); setPos && (bar.style.position = ""); mpNotifNext(); }, 360);
    }
  }
  window.MPNotifInfo = mpNotifInfo;
  /* ---------- Status (per dc): Online / Idle / Do Not Disturb / Invisible ---------- */
  var mpStatusMap = Object.create(null);
  function mpStatusEmit(user) { try { document.dispatchEvent(new CustomEvent("mp-status", { detail: { user: user || (s && s.username) || null } })); } catch (e) {} }
  window.MPStatus = {
    mine: function () { return (s && s.status) || "online"; },
    of: function (u) { var k = pwKey(u); if (s && s.username && k === pwKey(s.username)) return (s.status === "invisible" ? "invisible" : s.status) || "online"; return k in mpStatusMap ? mpStatusMap[k] : null; },
    note: function (u, st) { if (u) mpStatusMap[pwKey(u)] = st || null; },
    set: function (st) {
      if (!s || ["online", "idle", "dnd", "invisible"].indexOf(st) < 0) return Promise.resolve(!1);
      var prev = s.status; s.status = st; mpStatusEmit();
      return E("/api/status", { method: "POST", body: { status: st } }).then(function (r) {
        if (!r || !r.ok) { s.status = prev; mpStatusEmit(); return !1; }
        return !0;
      }).catch(function () { s.status = prev; mpStatusEmit(); return !1; });
    }
  };
  window.MPOnlineList = function () { et(); };
  window.MPNotifPop = mpNotifPop;
  document.addEventListener("click", function (e) {
    var pill = e.target.closest && e.target.closest(".chat-points");
    if (!pill || !s) return;
    e.preventDefault();
    if (mpPBel && mpPBel.isConnected && mpPBel._page) return void starsOpen();
    window.MPOpenMyProfileView && MPOpenMyProfileView();
    var n = 0;
    (function wait() {
      if (document.querySelector(".mp-pb-acts")) return void starsOpen();
      ++n < 40 && setTimeout(wait, 80);
    })();
  });
  window.MPOpenPowers = powOpen;
  window.MPOpenStars = starsOpen;
  window.MPOpenProfile = function () {
    mpProfileSheet(!0);
  };
  // New account made with X: show its code once /api/me has loaded.
  function rcXNewCode(code) {
    var n = 0;
    (function w() {
      s && s.username
        ? rcShowCode(code, s.username, { eyebrow: "" })
        : ++n < 40 && setTimeout(w, 150);
    })();
  }
  function rcResetNotice(ts) {
    ts &&
      k(
        "Your password was reset on " +
          new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) +
          ". If that wasn't you, use your recovery code now.",
      );
  }
  /* Speed: the first history load and the socket ticket used to wait for /api/me to answer. They
     only need the same token, so they start alongside it and chat is on screen a round trip sooner.
     Each result is used once, only for the token it was fetched with, and only while fresh (the
     ticket lives 60s on the Worker). */
  var bootPre = null;
  function bootPrefetch() {
    if (!d || (p && p.readyState <= 1)) return;
    var b = { at: Date.now(), tok: d };
    b.msgs = E("/api/messages?limit=200&_=" + Date.now());
    b.ticket = E("/api/ws-ticket", { method: "POST", body: {} });
    b.msgs.catch(function () {});
    b.ticket.catch(function () {});
    bootPre = b;
  }
  function bootTake(k) {
    var b = bootPre, v;
    if (!b || b.tok !== d || Date.now() - b.at > 15e3 || !b[k]) return null;
    v = b[k];
    b[k] = null;
    return v;
  }
  function wt(e) {
    if (e && e.token) {
      try {
        localStorage.setItem(r, e.token);
      } catch (e) {}
      d = e.token;
    } else e && e.error && (bt = e.error);
    try {
      d || (d = localStorage.getItem(r));
    } catch (e) {
      d = null;
    }
    if (d)
      (bootPrefetch(), E("/api/me"))
        .then(function (e) {
          if (e && e.user) ((s = e.user), window.mpHide && mpHide.setViewer(s.username), ke(), rcAfterX(), rcMaybePrompt());
          else {
            d = null;
            try {
              localStorage.removeItem(r);
            } catch (e) {}
            ae();
          }
        })
        .catch(function () {
          ae();
        });
    else if ((ae(), bt)) {
      var t = c.querySelector(".chat-err");
      (t && (t.textContent = bt), (bt = null));
    }
  }
  // X handoff for the iOS home-screen app: X can finish in Safari (separate
  // storage). The page that started the flow picks the result up here:
  // sign-in via /api/x/poll (secret pollKey), link by re-reading /api/me.
  var xHandoffBusy = !1;
  function xHandoff() {
    if (xHandoffBusy || document.hidden) return;
    var pend = null,
      lp = 0;
    try {
      pend = JSON.parse(localStorage.getItem("x_poll") || "null");
    } catch (e) {}
    try {
      lp = +localStorage.getItem("x_link_pending") || 0;
    } catch (e) {}
    if (pend && (!pend.ts || Date.now() - pend.ts > 6e5 || d)) {
      try {
        localStorage.removeItem("x_poll");
      } catch (e) {}
      pend = null;
    }
    if (lp && (Date.now() - lp > 6e5 || !d)) {
      try {
        localStorage.removeItem("x_link_pending");
      } catch (e) {}
      lp = 0;
    }
    if (pend && pend.state && pend.pollKey) {
      xHandoffBusy = !0;
      fetch(e + "/api/x/poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: pend.state, pollKey: pend.pollKey }),
      })
        .then(function (r) {
          return r.json();
        })
        .then(function (j) {
          xHandoffBusy = !1;
          if (j && j.pending) return;
          try {
            localStorage.removeItem("x_poll");
          } catch (e) {}
          j && j.ok && j.token
            ? (wt({ token: j.token }), j.recoveryCode && rcXNewCode(j.recoveryCode))
            : j && j.error && (d ? k(j.error) : wt({ error: j.error }));
        })
        .catch(function () {
          xHandoffBusy = !1;
        });
    } else if (lp && d) {
      xHandoffBusy = !0;
      E("/api/me")
        .then(function (j) {
          xHandoffBusy = !1;
          if (j && j.user && j.user.xUsername) {
            try {
              localStorage.removeItem("x_link_pending");
            } catch (e) {}
            s && (s.xUsername = j.user.xUsername);
            k("X account linked: @" + j.user.xUsername);
          }
        })
        .catch(function () {
          xHandoffBusy = !1;
        });
    }
  }
  (document.addEventListener("visibilitychange", xHandoff),
    window.addEventListener("focus", xHandoff),
    window.addEventListener("pageshow", xHandoff),
    setInterval(function () {
      try {
        localStorage.getItem("x_poll") && xHandoff();
      } catch (e) {}
    }, 3e3));
  ("loading" === document.readyState ? document.addEventListener("DOMContentLoaded", yt) : yt(),
    (window.MPChat = window.MPChat || {}),
    (function () {
      try {
        var v = localStorage.getItem("mp-gprows") || "s1";
        -1 === ["s1", "s2", "s3", "r1", "r2", "r3"].indexOf(v) && (v = "s1");
        document.documentElement.setAttribute("data-gprows", v);
      } catch (_) {
        document.documentElement.setAttribute("data-gprows", "s1");
      }
    })(),
    (function () {
      try {
        var e = new URLSearchParams(location.search || "");
        if ("1" !== e.get("share")) return;
        var t = (e.get("title") || "").trim(),
          n = (e.get("text") || "").trim(),
          a = (e.get("url") || "").trim(),
          r = [];
        (t && t !== n && r.push(t), n && r.push(n), !a || (n && -1 !== n.indexOf(a)) || r.push(a));
        var o = r.join(" ").trim().slice(0, 500);
        if (o)
          try {
            sessionStorage.setItem("mp-share-draft", o);
          } catch (e) {}
        try {
          history.replaceState(null, "", location.pathname + location.hash);
        } catch (e) {}
      } catch (e) {}
    })());
  var Ct =
    "BGl9veZq0tPwGIzjQb-hOmA7ZGSpQbuzinB_z-9xBGyAGWY5ZhBLBox4gjAR39hZF9I6Z_UoRQzmM7qLlBNwvtY";
  function xt(e) {
    for (
      var t = (e + "=".repeat((4 - (e.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"),
        n = window.atob(t),
        a = new Uint8Array(n.length),
        r = 0;
      r < n.length;
      ++r
    )
      a[r] = n.charCodeAt(r);
    return a;
  }
  function Et() {
    return "serviceWorker" in navigator && "PushManager" in window
      ? navigator.serviceWorker.ready
          .then(function (e) {
            return e.pushManager.getSubscription();
          })
          .catch(function () {
            return null;
          })
      : Promise.resolve(null);
  }
  function kt(tok) {
    // tok given (sign-out): only this device's subscription is removed on the
    // server, using the captured token. No tok: the notifications toggle (all subs).
    // serviceWorker.ready never settles without a registered SW, so sign-out
    // waits at most 1.5 s for it (then /api/logout still runs).
    var sub =
      tok !== void 0
        ? Promise.race([
            Et(),
            new Promise(function (t) {
              setTimeout(function () {
                t(null);
              }, 1500);
            }),
          ])
        : Et();
    return sub.then(function (e) {
      var t = Promise.resolve(),
        ep = e && e.endpoint;
      if (tok !== void 0 && !ep) return null;
      return (
        e && (t = e.unsubscribe()),
        t
          .catch(function () {})
          .then(function () {
            return tok !== void 0
              ? E("/api/push/unsubscribe", { method: "POST", body: { endpoint: ep }, token: tok })
              : E("/api/push/unsubscribe", { method: "POST", body: {} });
          })
      );
    });
  }
  // Home-screen app only: one soft ask for push after sign-in (subscriptions are
  // per account: /api/push/subscribe needs the bearer token). Never in Safari tabs,
  // never once the user has answered the system prompt; "Not now" snoozes 14 days.
  (function pushAsk() {
    var SNOOZE = "mp-push-ask-until";
    function standalone() {
      try {
        return (
          !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
          !!navigator.standalone
        );
      } catch (e) {
        return !1;
      }
    }
    function eligible() {
      if (!standalone()) return !1;
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window))
        return !1;
      if (Notification.permission !== "default") return !1;
      try {
        if (Date.now() < +(localStorage.getItem(SNOOZE) || 0)) return !1;
      } catch (e) {}
      return !0;
    }
    if (!eligible()) return;
    var tries = 0,
      shown = !1,
      poll = setInterval(function () {
        if (++tries > 300 || shown) return clearInterval(poll);
        if (!(d && s)) return;
        (clearInterval(poll), setTimeout(show, 4e3));
      }, 2e3);
    function show() {
      if (shown || !(d && s) || !eligible() || document.getElementById("mp-push-ask")) return;
      shown = !0;
      var card = document.createElement("div");
      ((card.id = "mp-push-ask"),
        (card.className = "mp-push-ask"),
        card.setAttribute("role", "dialog"),
        card.setAttribute("aria-label", "Notifications"),
        (card.innerHTML =
          '<span class="mp-push-ask-eyes" aria-hidden="true"></span>' +
          '<p class="mp-push-ask-text">Get notified about future updates</p>' +
          '<div class="mp-push-ask-row"><button type="button" class="mp-push-ask-no">Not now</button>' +
          '<button type="button" class="mp-push-ask-yes">Allow</button></div>'),
        document.body.appendChild(card),
        requestAnimationFrame(function () {
          card.classList.add("on");
        }));
      function hide() {
        (card.classList.remove("on"),
          setTimeout(function () {
            card.remove();
          }, 400));
      }
      (card.querySelector(".mp-push-ask-no").addEventListener("click", function () {
        try {
          localStorage.setItem(SNOOZE, String(Date.now() + 14 * 864e5));
        } catch (e) {}
        hide();
      }),
        card.querySelector(".mp-push-ask-yes").addEventListener("click", function () {
          // requestPermission must run synchronously inside the tap (iOS requires a gesture).
          var ask;
          try {
            ask = Notification.requestPermission();
          } catch (e) {
            ask = Promise.reject(e);
          }
          (hide(),
            Promise.resolve(ask)
              .then(function (p) {
                if ("granted" !== p) throw new Error("Permission " + p);
                return navigator.serviceWorker.ready;
              })
              .then(function (r) {
                return r.pushManager.getSubscription().then(function (sub) {
                  return sub || r.pushManager.subscribe({ userVisibleOnly: !0, applicationServerKey: xt(Ct) });
                });
              })
              .then(function (sub) {
                return E("/api/push/subscribe", { method: "POST", body: { subscription: sub.toJSON() } });
              })
              .catch(function () {}));
        }));
    }
  })();
  var Lt = document.createElement("div");
  ((Lt.className = "mp-offline-banner"),
    (Lt.textContent = "You're offline — showing cached content"),
    (Lt.style.cssText =
      "position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);z-index:9999;display:none;pointer-events:none;white-space:nowrap;"),
    document.body.appendChild(Lt));
  var St = !1;
  function Mt(e) {
    if (("boolean" == typeof e && (St = e), void 0 !== Lt && Lt)) {
      var t = St || !navigator.onLine;
      Lt.style.display = t ? "block" : "none";
    }
  }
  (window.addEventListener("online", function () {
    Mt(!1);
  }),
    window.addEventListener("offline", function () {
      Mt(!0);
    }),
    Mt(),
    (function () {
        /* Pull-to-refresh on the store pages (PWA + Safari).
         * Only arms at the TRUE top of the scroller under the finger
         * (scrollTop<=1). Never at the bottom edge — in Chat a downward
         * drag there is normal scrolling toward older messages (per dc).
         * Capture-phase + scrollable-ancestor walk; #chat no longer sets
         * overscroll-behavior:none so Safari isn't blocked either. */
        var startY = null,
          startX = 0,
          dist = 0,
          locked = 0,
          armed = 0,
          busy = 0,
          raf = 0,
          gen = 0,
          activeScroller = null,
          THRESH = 100,
          RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
        var tip = document.createElement("div");
        tip.className = "mp-pull-indicator";
        tip.setAttribute("aria-hidden", "true");
        tip.innerHTML =
          '<span class="mp-pull-indicator-ico">' +
          '<svg class="mp-pull-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 18.502V5.00195"/><path d="M18 13.002C18 13.002 13.5811 19.0019 12 19.002C10.4188 19.002 6 13.002 6 13.002"/></svg>' +
          '<span class="mp-pull-indicator-spin"></span></span>' +
          '<span class="mp-pull-indicator-txt">Pull to refresh</span>';
        var label = tip.querySelector(".mp-pull-indicator-txt");
        function mountTip() {
          if (!tip.parentNode && document.body) document.body.appendChild(tip);
        }
        if (document.body) mountTip();
        else document.addEventListener("DOMContentLoaded", mountTip);

        function onLivePage() {
          // Globe owns pull-to-post; Chat and thread detail update themselves.
          return !!document.querySelector("#journal.on, #forum.on");
        }
        function onShopOrProduct() {
          // Shop, product and Bag use the shared MPPullRefresh module instead.
          return !!document.querySelector("#shop.on, #product.on, #cart.on");
        }
        function clearStuckClaim() {
          if (!onLivePage() && window.__mpPullToPost) {
            try { window.__mpPullToPost = !1; } catch (e) {}
            document.documentElement.classList.remove("mp-globe-pull");
          }
        }
        function scrollTopOf(el) {
          if (!el || el === window) {
            return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
          }
          return el.scrollTop || 0;
        }
        function isScrollable(el) {
          if (!el || el === document || el === document.documentElement || el === document.body) return false;
          try {
            var st = getComputedStyle(el);
            var oy = st.overflowY;
            if (oy !== "auto" && oy !== "scroll" && oy !== "overlay") return false;
            return el.scrollHeight > el.clientHeight + 1;
          } catch (e) {
            return false;
          }
        }
        function scrollerFrom(target) {
          var el = target;
          while (el && el !== document && el !== document.documentElement) {
            if (isScrollable(el)) return el;
            el = el.parentElement;
          }
          return window;
        }
        // Only the real top. A downward drag at the bottom of Chat is
        // "scroll toward older messages" and must never arm PTR.
        function edgeAllowsPull(scroller) {
          return scrollTopOf(scroller) <= 1;
        }
        function paint(p, dragging) {
          tip.classList.toggle("is-dragging", !!dragging);
          tip.style.setProperty("--ptr", String(p));
          tip.classList.toggle("is-on", p > 0.02);
          tip.classList.toggle("is-armed", p >= 1);
          if (!busy) label.textContent = p >= 1 ? "Release to refresh" : "Pull to refresh";
        }
        function hide() {
          gen++;
          tip.classList.remove("is-on", "is-armed", "is-dragging");
          if (!busy) {
            tip.style.setProperty("--ptr", "0");
            label.textContent = "Pull to refresh";
          }
        }
        function shiftContent(px, dragging) {
          var msgs = document.querySelector("#journal.on #chat .chat-msgs");
          var panel = document.querySelector(".panel.on");
          var el =
            msgs ||
            (panel && panel.id !== "forum"
              ? panel.querySelector(".grid, #shop-grid, #cart-view, #product-view, .cart") || null
              : null);
          if (!el) return null;
          if (px) {
            el.style.transition = dragging || RM ? "none" : "transform .32s cubic-bezier(.32,.72,0,1)";
            el.style.transform = "translate3d(0," + px.toFixed(2) + "px,0)";
          } else {
            el.style.transition = RM ? "none" : "transform .32s cubic-bezier(.32,.72,0,1)";
            el.style.transform = "";
            setTimeout(function () {
              if (el) el.style.transition = "";
            }, 340);
          }
          return el;
        }
        function softRefresh() {
          try {
            if (document.querySelector("#shop.on") && window.MPShop && typeof MPShop.refreshInPlace === "function") {
              var shop = MPShop.refreshInPlace();
              if (shop && typeof shop.then === "function") return shop;
            }
          } catch (e) {}
          try {
            if (window.MPForum && typeof MPForum.refreshInPlace === "function") {
              var forum = MPForum.refreshInPlace();
              if (forum && typeof forum.then === "function") return forum;
            }
          } catch (e) {}
          return null;
        }
        function finishPull(reloaded) {
          busy = 0;
          document.documentElement.classList.remove("mp-ptr-hold");
          tip.classList.remove("is-busy", "is-armed");
          tip.classList.add("is-on");
          tip.style.setProperty("--ptr", "0");
          label.textContent = "Pull to refresh";
          shiftContent(0, false);
          setTimeout(function () {
            tip.classList.remove("is-on");
            hide();
          }, RM ? 0 : 320);
        }
        function isChrome(t) {
          if (!t || !t.closest) return false;
          // Narrow: real chrome only. Do NOT skip product-card / role=button content.
          return !!t.closest(
            "#nav, .nav-wrap, #mp-dock, #mpd-scrim, .chat-head, .forum-topbar, .chat-inputrow, .chat-inputbar, .chat-plus-menu, .mp-sheet, .mp-pay-sheet, .chat-sheet, .chat-sheet-blur, .mp-pull-indicator, input, textarea, select",
          );
        }
        function sheetOpen() {
          return document.documentElement.classList.contains("mp-pay-open") || !!document.querySelector(".mp-pay-sheet");
        }
        function onStart(ev) {
          if (busy) return;
          clearStuckClaim();
          locked = 0;
          dist = 0;
          armed = 0;
          activeScroller = null;
          if (sheetOpen() || (ev.target && ev.target.closest && ev.target.closest(".mp-pay-sheet")) || onLivePage() || onShopOrProduct() || window.__mpPullToPost) {
            startY = null;
            return;
          }
          if (!ev.touches || ev.touches.length !== 1) {
            startY = null;
            return;
          }
          var t = ev.target;
          if (isChrome(t)) {
            startY = null;
            return;
          }
          var sc = scrollerFrom(t);
          if (!edgeAllowsPull(sc)) {
            startY = null;
            return;
          }
          activeScroller = sc;
          startY = ev.touches[0].clientY;
          startX = ev.touches[0].clientX;
        }
        function onMove(ev) {
          if (busy || null === startY) return;
          if (sheetOpen() || onLivePage() || onShopOrProduct() || window.__mpPullToPost) {
            startY = null;
            locked = 0;
            dist = 0;
            hide();
            document.documentElement.classList.remove("mp-ptr-hold");
            shiftContent(0, false);
            return;
          }
          if (!ev.touches || !ev.touches.length) return;
          var y = ev.touches[0].clientY,
            x = ev.touches[0].clientX;
          var dy = y - startY,
            dx = x - startX;
          if (!locked) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            // Vertical pull only — leave horizontal to swipe-tabs.
            if (!(dy > 0 && dy > Math.abs(dx) * 1.25)) {
              locked = -1;
              startY = null;
              return;
            }
            if (!edgeAllowsPull(activeScroller || window)) {
              startY = null;
              return;
            }
            locked = 1;
          }
          if (locked !== 1) return;
          if (ev.cancelable) ev.preventDefault();
          dist = Math.max(0, dy);
          var resisted = Math.min(96, dist * 0.48 + Math.pow(Math.max(0, dist - 36), 0.82) * 0.26);
          if (RM) resisted = Math.min(48, dist * 0.3);
          var p = Math.max(0, Math.min(1, dist / THRESH));
          var g = ++gen;
          document.documentElement.classList.add("mp-ptr-hold");
          if (!raf) {
            raf = requestAnimationFrame(function () {
              raf = 0;
              if (g !== gen || busy || onLivePage() || onShopOrProduct()) return;
              paint(p, true);
              shiftContent(resisted, true);
            });
          }
          if (p >= 1 && !armed) {
            armed = 1;
            try {
              navigator.vibrate && navigator.vibrate(10);
            } catch (err) {}
          }
          if (p < 1) armed = 0;
        }
        function onEnd() {
          if (busy) return;
          tip.classList.remove("is-dragging");
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          if (null === startY || locked !== 1) {
            startY = null;
            locked = 0;
            activeScroller = null;
            document.documentElement.classList.remove("mp-ptr-hold");
            hide();
            return;
          }
          var go = dist >= THRESH && !sheetOpen() && !onLivePage() && !onShopOrProduct() && !window.__mpPullToPost;
          startY = null;
          locked = 0;
          activeScroller = null;
          if (go) {
            busy = 1;
            tip.classList.add("is-busy", "is-on", "is-armed");
            tip.classList.remove("is-dragging");
            tip.style.setProperty("--ptr", "1");
            label.textContent = "Refreshing";
            /* Settle the page at a rest offset while we refresh — don't snap to 0 then reload. */
            shiftContent(Math.min(56, Math.max(36, dist * 0.35)), false);
            var soft = softRefresh();
            if (soft && typeof soft.then === "function") {
              soft.then(function () { finishPull(); }).catch(function () { finishPull(); });
            } else {
              /* Other pages: still a full reload, but only after the spinner has settled. */
              try { sessionStorage.setItem("mp-refreshing", "1"); } catch (e) {}
              setTimeout(function () {
                document.documentElement.classList.add("mp-show-splash");
                window.scrollTo(0, 0);
                location.reload();
              }, RM ? 0 : 180);
            }
          } else {
            document.documentElement.classList.remove("mp-ptr-hold");
            shiftContent(0, false);
            setTimeout(hide, RM ? 0 : 320);
            tip.style.setProperty("--ptr", "0");
            tip.classList.remove("is-armed");
          }
        }
        document.addEventListener("touchstart", onStart, { passive: true, capture: true });
        document.addEventListener("touchmove", onMove, { passive: false, capture: true });
        document.addEventListener("touchend", onEnd, { passive: true, capture: true });
        document.addEventListener("touchcancel", onEnd, { passive: true, capture: true });
      })(),
    (window.MPChat.catchUp = function () {
      return d && s ? ut() : Promise.resolve();
    }),
    (window.MPOpenSignUp = function () {
      window.__mpOpenSignup = !0;
      if (window.MPNav && MPNav.show) MPNav.show("journal");
      else location.hash = "#chat";
      var tab = document.querySelector('#chat [data-tab="register"]');
      if (tab) {
        tab.click();
        window.__mpOpenSignup = !1;
      }
    }),
    (window.MPChat.openUserSheet = function (u, el) { return mpPB(u, el); }),
    (window.MPChat.openFullProfile = K),
    (window.MPChat.fadeSheetIn = Q),
    (window.MPChat.addBorderSparkles = Z),
    (window.MPChat.hasSparkles = F),
    document.addEventListener("mp-open-user-sheet", function (e) {
      e.detail && e.detail.username && mpPB(e.detail.username, e.detail.anchor);
    }),
    (window.MPChat.toggleMeMenu = vt),
    (window.MPChat.badgeHTML = M),
    (window.MPChat.avatarNode = J),
    (window.MPChat.badgeFor = P),
    (window.MPChat.pwApply = function (el, user, look) { try { mpPwApply(el, user, look); } catch (e) {} }),
    /* Globe composer (#462): the chat GIF picker and music search, reused */
    (window.MPChat.gifPicker = function (box, close, onPick) { box.innerHTML = mpGifForm(); mpGifWire(box, close, onPick); }),
    (window.MPChat.gifEl = mpGifEl),
    (window.MPChat.listenFromSong = function (url) { mpListenFromSong(url); }),
    (window.MPChat.musicSearch = function (q, signal) { return mpMusicSearch(q, signal).then(function (list) { return (list || []).map(function (t) { var o = mpNPOut(t); o.explicit = t.trackExplicitness === "explicit"; return o; }); }); }),
    /* recently picked songs for other pickers (Globe): what you shared in Chat, then your Now Playing; a pick there joins the list */
    (window.MPChat.musicRecent = function () {
      var out = [], seen = {};
      function add(o) { if (o && o.url && o.title && !seen[o.url]) { seen[o.url] = 1; out.push(o); } }
      var np = s && s.listening;
      if (np && np.url && np.title && /music\.apple\.com/.test(np.url)) {
        var npArt = np.art || "";
        try { var ref = mpMusicRef(np.url), c = ref && JSON.parse(localStorage.getItem("mp-music-v1:" + ref.key) || "null"); if (!npArt && c && c.art) npArt = c.art; } catch (e) {}
        add({ title: np.title, artist: np.artist || "", art: npArt, url: np.url, explicit: !!np.explicit, np: true });
      }
      mpMusicRecent().forEach(function (t) { var o = mpNPOut(t); o.explicit = t.trackExplicitness === "explicit"; add(o); });
      return out.slice(0, 10);
    }),
    (window.MPChat.musicRecentAdd = function (m) {
      if (m && m.url && m.title) mpMusicRecentAdd({ trackName: m.title, artistName: m.artist || "", trackViewUrl: m.url, artworkUrl100: m.art || "", trackExplicitness: m.explicit ? "explicit" : "notExplicit" });
    }),
    (window.MPChat.getMe = function () {
      return s;
    }),
    (window.MPChat.api = E),
    (window.MPChat.dmIngest = function (id, list, snapshot) {
      mpIngestDM(id,list,snapshot);
    }),
    (window.MPChat.dmForget = function (id) {
      mpDMOlderHistory.delete(id);
      Ue=Ue.filter(function(msg){return msg?.threadId!==id;});
      Object.keys(De).forEach(function(key){if(De[key]?.threadId===id){delete De[key];delete u[key];}});
      Object.keys(We).forEach(function(key){if(We[key]?.lane===id){We[key].settle();delete We[key];}});
      document.dispatchEvent(new CustomEvent("mp-chat-dm-forgotten",{detail:id}));
      Le()?.querySelectorAll('.chat-msg[data-dm="' + CSS.escape(id) + '"]').forEach(function(node){node.remove();});
    }),
    (window.MPChat.wsSend = function (o) { try { if (p && 1 === p.readyState) { p.send(JSON.stringify(o)); return !0; } } catch (e) {} return !1; }),
    (window.MPChat.closeMsgPopup = Ve),
    (window.MPChat.setPaused = st),
    (window.MPChat.isPaused = function () {
      return l;
    }),
    (window.MPChat.refreshMessageFades = qe),
    (window.MPChat.isNearLatest = Se),
    (window.MPChat.initialHistoryReady = function () { return mpInitialHistoryReady; }),
    (window.MPChat.scrollToLatest = function (instant) {
      var e = document.getElementById("journal");
      (e && !e.classList.contains("on")) || Ae(instant);
    }),
    (window.MPChat.setGpRows = function (v) {
      v = String(v || "s1").toLowerCase();
      -1 === ["s1", "s2", "s3", "r1", "r2", "r3"].indexOf(v) && (v = "s1");
      try { localStorage.setItem("mp-gprows", v); } catch (_) {}
      document.documentElement.setAttribute("data-gprows", v);
    }));

  (function () {
    function wipe() { try { mpGpClearPreview({ instant: !0 }); } catch (_) {} }
    window.addEventListener("hashchange", wipe);
    window.addEventListener("popstate", wipe);
    window.addEventListener("pagehide", wipe);
    /* Mid-animation: kill flyer on hide so it can't stick above other UI; keep draft if still in chat. */
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) mpGpKillFlyer();
    });
    var obs = null;
    try {
      obs = new MutationObserver(function () {
        var j = document.getElementById("journal");
        if (j && !j.classList.contains("on")) wipe();
      });
      var j0 = document.getElementById("journal");
      j0 && obs.observe(j0, { attributes: !0, attributeFilter: ["class"] });
    } catch (_) {}
  })();

})();
/* Voice typing lives in js/chat-voice.js (per dc's speed pass): it loads the first time the Chat tab
   is open, so Home, Globe and Shop skip its code, its /api/transcribe probe and its page-wide observer. */
(function () {
  var done = false, j = null, mo = null;
  function load() {
    if (done) return; done = true;
    if (mo) mo.disconnect();
    var s = document.createElement("script");
    s.src = "js/chat-voice.js?v=4"; /* bump ?v= when src/js/chat-voice.js changes */
    s.async = true;
    document.head.appendChild(s);
  }
  function check() { j = j || document.getElementById("journal"); if (j && j.classList.contains("on")) load(); return j; }
  function watch() {
    if (!check()) return void setTimeout(watch, 500);
    if (!done && window.MutationObserver) { mo = new MutationObserver(check); mo.observe(j, { attributes: true, attributeFilter: ["class"] }); }
  }
  watch();
})();
