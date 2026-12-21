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
          var row = document.querySelector("#journal.on #chat:is(.dmx-thread,.dmx-room) > .chat-inputrow");
          var cr = row && row.getClientRects().length ? row.getBoundingClientRect() : null;
          var top = r ? r.top : window.innerHeight; if (rr && rr.top < top) top = rr.top;
          if(cr){
            top = Math.min(top,cr.top);
            for(var tray of row.querySelectorAll(":scope > :is(.chat-reply-tray,.chat-attach,.chat-pm-chip,.chat-plus-menu,.chat-mention-menu,.chat-gp-prev):not([hidden])")){
              if(tray.getClientRects().length)top=Math.min(top,tray.getBoundingClientRect().top);
            }
          }
          t.classList.toggle("is-chat-anchored",!!cr);
          var b = Math.round(window.innerHeight - top + 10) + "px", w = cr ? Math.round(cr.width)+"px" : r && r.width > 120 ? Math.round(r.width) + "px" : "";
          if (!r && !rr && !cr) b = "";
          if (b !== lastB) { if (b) t.style.setProperty("--toast-lift", b); else t.style.removeProperty("--toast-lift"); lastB = b; }
          if (w !== lastW) { t.style.width = w; lastW = w; }
        } catch (e) {}
      }
      place();
      /* Follow the dock only while it is moving. A toast used to measure layout on every frame for as long as it stayed up. */
      var followRaf = 0, followUntil = 0;
      function stopFollow() {
        if (followRaf) cancelAnimationFrame(followRaf);
        followRaf = 0;
        window.removeEventListener("resize", kickFollow);
        window.removeEventListener("scroll", kickFollow, true);
        window.removeEventListener("hashchange", kickFollow);
        if (window.visualViewport) { visualViewport.removeEventListener("resize", kickFollow); visualViewport.removeEventListener("scroll", kickFollow); }
      }
      function follow() {
        followRaf = 0;
        if (t._gone || !t.isConnected && t._shown) { stopFollow(); return; }
        t._shown = t.isConnected || t._shown;
        place();
        if (Date.now() < followUntil) followRaf = requestAnimationFrame(follow);
      }
      function kickFollow(event) {
        if (t._gone) return;
        // Scrolling messages or a textarea cannot move the fixed composer.
        if (event?.type==="scroll" && event.target?.closest?.("#chat .chat-msgs,#chat .chat-inputrow")) return;
        followUntil = Date.now() + 520;
        if (!followRaf) followRaf = requestAnimationFrame(follow);
      }
      kickFollow();
      window.addEventListener("resize", kickFollow);
      window.addEventListener("scroll", kickFollow, { capture: true, passive: true });
      window.addEventListener("hashchange", kickFollow);
      if (window.visualViewport) { visualViewport.addEventListener("resize", kickFollow); visualViewport.addEventListener("scroll", kickFollow); }
      t._stopFollow = stopFollow;
      function finish(){
        if(t._done)return;t._done=true;if(t._stopFollow)t._stopFollow();t.remove();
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
    const binaryMedia = n.media && n.body instanceof Blob;
    if (binaryMedia) a["Content-Type"] = "application/octet-stream";
    var r = null,
      o = { method: n.method || "GET", headers: a, body: binaryMedia ? n.body : n.body ? JSON.stringify(n.body) : void 0 };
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
          }, n.media ? 120000 : 2e4)));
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
  const MEDIA_SEND_BYTES = 200_000_000;
  const MEDIA_SEND_NOTICE = "Photos and videos can total up to 200 MB per send.";
  function mediaFits(files, existing) {
    const used = existing.reduce((n,file)=>n+(file.uploadBytes||0),0);
    return files.reduce((n,file)=>n+(file?.size||0),used)<=MEDIA_SEND_BYTES;
  }
  async function sendBlobMedia(file, isActive, token) {
    let id;
    const request = async (path,body) => {
      const res=await E("/api/media/upload"+path,{method:"POST",media:true,token,body,quiet:true});
      if(!res?.ok)throw new Error(res?.error||"Media upload failed.");
      return res;
    };
    function active() {
      if(isActive && !isActive())throw new Error("Upload canceled.");
    }
    try {
      active();
      const start=await request("",{bytes:file.size,mime:file.type});
      id=start.id;
      const size=start.partBytes;
      if(!/^[a-z0-9]{4,64}$/i.test(id||"")||!Number.isSafeInteger(size)||size<1||size>16*1024*1024)
        throw new Error("Unexpected upload response.");
      const parts=[];
      for(let at=0,n=1;at<file.size;at+=size,n++){
        active();
        const p=await request("/"+id+"/"+n,file.slice(at,Math.min(file.size,at+size)));
        if(p.partNumber!==n || !p.etag)throw new Error("Upload part was not confirmed.");
        parts.push({partNumber:n,etag:p.etag});
      }
      active();
      return await request("/"+id+"/complete",{parts});
    } catch(error) {
      if(/^[a-z0-9]{4,64}$/i.test(id||""))request("/"+id+"/abort",{}).catch(()=>{});
      throw error;
    }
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
        ? '<span class="chat-badge chat-badge-robot" title="Bot" aria-label="Bot badge"><svg viewBox="0 0 24 24" data-bot-badge="dome" data-ph="skip" focusable="false" aria-hidden="true"><path d="M12 6.7V3.85" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="12" cy="3.45" r="1.43" fill="currentColor" stroke="none"/><path d="M4.25 13.3a7.75 7.75 0 0 1 15.5 0v2.2a4.25 4.25 0 0 1-4.25 4.25h-7A4.25 4.25 0 0 1 4.25 15.5z" fill="currentColor" stroke="none"/><g fill="var(--bg)" stroke="none"><rect data-dome-eye="" x="8.25" y="11.25" width="2.05" height="3.35" rx="1"/><rect data-dome-eye="" x="13.7" y="11.25" width="2.05" height="3.35" rx="1"/></g></svg></span>'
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
  /* Separate star shapes so glints never pulse the whole badge together. */
  var everyPillStars = (function () {
    var point = "M0 -1 .29 -.33 .95 -.31 .48 .16 .59 .81 0 .49 -.59 .81 -.48 .16 -.95 -.31 -.29 -.33Z";
    var glowBands = [
      [[7,6,1.1],[18,21,.9],[31,5,.8],[43,19,1.25],[59,4,1],[68,19,.85],[83,5,1],[94,22,1.15],[109,9,1.15]],
      [[4,16,1.5],[23,5,1.95],[49,22,1.6],[62,7,1.35],[77,20,2],[98,5,1.7],[114,19,1.35]]
    ];
    return '<svg class="mp-every-stars" data-ph="skip" viewBox="0 0 118 26" aria-hidden="true">' +
      glowBands.map(function (band, layer) {
        return '<g class="mp-every-drift ' + (layer ? "is-near" : "is-far") + '">' + band.map(function (p, i) {
          var duration = (2.4 + ((i * 13 + layer * 9) % 23) / 10).toFixed(1);
          var delay = ((i * 19 + layer * 11) % 41 + 2) / 10;
          return '<path class="mp-every-star" d="' + point + '" transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')" style="--tw:' + duration + 's;--t0:-' + delay + 's"/>';
        }).join("") + '</g>';
      }).join("") + '</svg>';
  })();
  function O(e) {
    var t = N(e),
      n = t && I[t];
    return t && n && A(e.username, t)
      ? '<div class="' +
          ("chat-badge-pill" + (q[t] ? " " + q[t] : "")) +
          '"><i class="pill-ring" aria-hidden="true">' + (t === "every" ? everyPillStars : "") + '</i>' +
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
        j(MPDefaultAvatar.url(t.username), !1),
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
          ((c.onerror = null), (c.src = MPDefaultAvatar.url(t)));
        }),
        o.appendChild(c));
    } else {
      var l = document.createElement("img");
      ((l.className = "chat-avatar-img" + (a ? " " + a : "")),
        (l.alt = ""),
        (l.decoding = "async"),
        (l.loading = "lazy"),
        (l.src = MPDefaultAvatar.url(t)),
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
                    '<img src="' + MPDefaultAvatar.url(n.username) + '" alt="" style="width:100%;height:100%;object-fit:cover;">'),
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
                  "joined " +
                  new Date(n.createdAt).toLocaleDateString(void 0, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).toLocaleLowerCase()),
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
    /* Share/Edit sit above the name; DM/Hide remain secondary actions. */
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
    if (!me && s && window.MPDM?.start)
      btn("DM", '<path d="M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4.3A8 8 0 1 1 20.5 11.5z"/>', function (button) {
        if (button.disabled) return;
        button.disabled = true;
        MPDM.start([n.username], "", false, function () { return mpPBel === b; }).then(function (opened) {
          if (!opened) { button.disabled = false; return; }
          if (mpPBel === b) mpPBclose(true);
          if (!document.querySelector("#journal.on")) {
            if (window.MPNav?.show) MPNav.show("journal");
            else location.hash = "#chat";
          }
        });
      });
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
  function mpBubbleInk(hex) {
    var channels = hex.slice(1).match(/../g).map(function (pair) {
      var v = parseInt(pair, 16) / 255;
      return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
    });
    // WCAG relative luminance. Compare black and white over the exact fill.
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722 >= .1791288 ? "#000" : "#fff";
  }
  function mpPwApply(el, user, look) {
    var pw = look !== void 0 ? look : PW[pwKey(user)] || null;
    var selfSphereOff = s?.username && pwKey(user) === pwKey(s.username) &&
      Array.isArray(s.powersOn) && !s.powersOn.includes("sphere");
    PW_KEYS.forEach(function (k) {
      var v = k === "sphere" && selfSphereOff ? null : pw && pw[k], c = typeof v === "string" && v.charAt(0) === "#" && !PW_NOCOLOR[k] ? v : null;
      if (k === "bubble" && c && !/^#[0-9a-f]{6}$/i.test(c)) c = null;
      el.classList.toggle("pw-" + k, !!v);
      c ? el.style.setProperty("--pw-" + k, c) : el.style.removeProperty("--pw-" + k);
    });
    if (el.classList.contains("chat-msg")) {
      if (pw?.bubble) el.style.setProperty("--pw-bubble-ink", mpBubbleInk(el.style.getPropertyValue("--pw-bubble") || "#a9d7f5"));
      else el.style.removeProperty("--pw-bubble-ink");
    }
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
    var ms = onlyDM === null ? list.querySelectorAll(".chat-msg:not(.chat-typing-msg,[data-dm])") : onlyDM ? list.querySelectorAll('.chat-msg[data-dm="' + CSS.escape(onlyDM) + '"]:not(.chat-typing-msg)') :
      list.querySelectorAll(".chat-msg:not(.chat-typing-msg)");
    var same = function (a, b) {
      return !!(a && b && a.getAttribute("data-user") && a.getAttribute("data-user") === b.getAttribute("data-user") &&
        a.hasAttribute("data-grim-reply") === b.hasAttribute("data-grim-reply") &&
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
  let seenFrame=0, seenRetry=0, seenAttempts=0, seenRetryId=null;
  function queueSeen(){
    if(!seenFrame)seenFrame=requestAnimationFrame(function(){seenFrame=0;trackSeen();});
  }
  function resetSeen(){
    clearTimeout(seenRetry);seenAttempts=0;seenId=null;queueSeen();
  }
  document.addEventListener("visibilitychange",resetSeen);
  document.addEventListener("mp-chat-view-change",resetSeen);
  document.addEventListener("mp-live-connected",resetSeen);
  window.addEventListener("scroll",queueSeen,{passive:true});
  window.visualViewport?.addEventListener("resize",queueSeen);
  function mpPublicRowVisible(row) {
    if (!row || row.parentElement?.getAttribute("aria-busy")==="true") return false;
    const box=(row.querySelector(".chat-bubble")||row).getBoundingClientRect();
    const {top,bottom}=mpTranscriptVisibility();
    return box.width && box.height && Math.min(box.bottom,bottom)-Math.max(box.top,top)>=Math.min(12,box.height);
  }
  function mpVisiblePublicTail() {
    const row=latestPublicRow();
    return mpPublicRowVisible(row) ? +row.dataset.ts || 0 : 0;
  }
  function trackSeen(){
    const viewer=String(s?.username||"").toLowerCase(), row=latestPublicRow();
    if(viewer!==seenViewer || (row && row!==seenRow)){
      seenRow?.querySelector(".chat-seen")?.remove();seenRow=row;seenViewer=viewer;
    }
    // Re-query after closing/reopening Globe or switching tabs; don't erase a valid badge on exit.
    if(!row || document.hidden || !viewer){clearTimeout(seenRetry);seenId=null;return;}
    if(!mpPublicRowVisible(row))return;
    document.dispatchEvent(new CustomEvent("mp-globe-tail-visible",{detail:+row.dataset.ts||0}));
    if(p?.readyState!==1 || (seenSocket===p && seenId===row.dataset.id))return;
    try{p.send(JSON.stringify({t:"public_seen",id:row.dataset.id}));}
    catch(_){return;}
    if(seenSocket!==p||seenRetryId!==row.dataset.id)seenAttempts=0;
    seenRetryId=row.dataset.id;
    seenSocket=p;seenId=row.dataset.id;
    clearTimeout(seenRetry);
    // A live socket can silently lose an update during an iOS suspend.
    if(++seenAttempts<4)seenRetry=setTimeout(function(){
      if(seenSocket!==p||seenId!==row.dataset.id||latestPublicRow()!==row)return;
      seenId=null;queueSeen();
    },1500*seenAttempts);
  }
  function paintSeen(packet){
    const row=latestPublicRow();if(!row||row.dataset.id!==packet.id||!s?.username)return;
    if(seenId===packet.id)clearTimeout(seenRetry);
    if(seenRow!==row){seenRow?.querySelector(".chat-seen")?.remove();seenRow=row;seenViewer=s.username.toLowerCase();}
    let line=row.querySelector(".chat-seen");
    const total=Math.max(0,Math.floor(Number(packet.total)||0)), viewer=s.username.toLowerCase();
    const named=(Array.isArray(packet.readers)?packet.readers:[]).filter(r=>r&&typeof r.name==="string"&&r.name);
    const namedOthers=named.filter(r=>r.name.toLowerCase()!==viewer);
    const others=Math.max(0,total-(named.length-namedOthers.length));
    if(!others){line?.remove();return;}
    const readers=namedOthers.slice(-3), remaining=Math.max(0,others-readers.length);
    const label="Seen by "+(readers.length?readers.map(r=>"@"+r.name).join(", ")+(remaining?" and "+remaining+" more":""):others+(others===1?" person":" people"));
    const follow = !line && Se();
    if(!line){line=document.createElement("small");line.className="chat-seen dmx-receipt-faces";line.setAttribute("role","img");(row.querySelector(".chat-msg-main")||row).append(line);}
    if(line.getAttribute("aria-label")===label&&line.dataset.pictureIds===JSON.stringify(readers))return;
    line.setAttribute("aria-label",label);line.title=label;line.dataset.pictureIds=JSON.stringify(readers);
    line.replaceChildren();
    readers.forEach(reader=>{
      const face=document.createElement("img");face.className="dmx-av";face.alt="";face.width=13;face.height=13;
      const version=Number(reader.av), profile=Je[reader.name.toLowerCase()];
      if(version>0 || profile?.hasImg){
        face.src=e+"/api/avatarimg/"+encodeURIComponent(reader.name)+"?v="+(version||profile.imgV||0);
        face.addEventListener("error",()=>{face.src=MPDefaultAvatar.url(reader.name);},{once:true});
      }else face.src=MPDefaultAvatar.url(reader.name);
      line.append(face);
    });
    if(remaining){const more=document.createElement("span");more.className="dmx-receipt-count";more.setAttribute("aria-hidden","true");more.textContent="+"+remaining;line.append(more);}
    if(follow) Ae(true);
  }
  function mpGroupNow(el) { var l = el && el.parentNode; l && l.classList && l.classList.contains("chat-msgs") && mpGroupMsgs(l); }
  // Attach once per mounted composer, with no timer on other tabs.
  function observeTranscript(list, signal) {
    if (!list) return;
    const observer = new MutationObserver(changes => {
      const lanes = new Set();
      for (const change of changes) {
        if (change.type === "attributes") { queueSeen(); continue; }
        for (const nodes of [change.addedNodes, change.removedNodes]) {
          for (const row of nodes) {
            if (row.matches?.(".chat-msg:not(.chat-typing-msg)")) lanes.add(row.dataset.dm || null);
          }
        }
      }
      for (const lane of lanes) mpGroupMsgs(list, lane);
      if (lanes.has(null)) queueSeen();
    });
    observer.observe(list, {childList:true, attributes:true, attributeFilter:["aria-busy"]});
    signal.addEventListener("abort", () => observer.disconnect(), {once:true});
    mpGroupMsgs(list);
    queueSeen();
  }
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
      own = s && pwKey(u) === pwKey(s.username);
    if (chatHost) window.MPDM?.dismiss();
    // The authenticated snapshot already has the fields this card uses.
    // Do not gate its first paint on a request for our own public profile,
    // or restart the morph when that redundant request returns.
    if (own) return mpPBshow(Object.assign({}, s), anchor, rq, !1, u);
    var cached = mpPBget(u);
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
    mpPM.on && s && c.matches("#journal.on #chat.dmx-room") && c.contains(el) && items.push({ label: "Whisper", icon: "<svg " + MP_IC + '><path d="M21.9918 12.8046C21.9851 13.0352 21.9745 13.2648 21.9598 13.4922C21.6856 17.7346 18.3536 21.1138 14.1706 21.3919C13.4574 21.4393 12.7285 21.5013 12 21.5013C10.4054 21.5013 8.95127 21.3641 7.44544 20.7906C7.44544 20.7906 5.56108 22.2592 3.69962 21.959H3.69961C3.31008 21.8962 3.11532 21.8648 3.00091 21.6347C2.8865 21.4046 3.00788 21.176 3.25063 20.7189C3.65964 19.9487 3.92248 19.174 3.80076 18.3309C3.73703 17.8895 3.50433 17.4977 3.27644 17.114L3.26529 17.0952C2.62637 16.0191 2.12462 14.7979 2.04024 13.4922C1.98659 12.662 1.98659 11.8023 2.04024 10.9721C2.31441 6.72972 5.64639 3.35048 9.8294 3.07242C11.1415 2.9852 12.5095 2.97817 13.8327 3.05179"/><path d="M16.75 5.50134V4.00134C16.75 2.89677 17.6454 2.00134 18.75 2.00134C19.8546 2.00134 20.75 2.89677 20.75 4.00134V5.50134M17.5 10.0013H20C20.9428 10.0013 21.4142 10.0013 21.7071 9.70845C22 9.41556 22 8.94415 22 8.00134V7.50134C22 6.55853 22 6.08713 21.7071 5.79424C21.4142 5.50134 20.9428 5.50134 20 5.50134H17.5C16.5572 5.50134 16.0858 5.50134 15.7929 5.79424C15.5 6.08713 15.5 6.55853 15.5 7.50134V8.00134C15.5 8.94415 15.5 9.41556 15.7929 9.70845C16.0858 10.0013 16.5572 10.0013 17.5 10.0013Z"/><path d="M8.75 15.0013H15.25M8.75 10.0013H12.25"/></svg>', run: function () { mpPMStart(u); } });
    s && items.push({ label: "Hide", danger: !0, icon: "<svg " + MP_IC + '><path d="M2.25 12C2.25 17.5228 6.72715 22 12.25 22C17.7728 22 22.25 17.5228 22.25 12C22.25 6.47715 17.7728 2 12.25 2C6.72715 2 2.25 6.47715 2.25 12Z"/><path d="M5.25 5L19.25 19"/></svg>', run: function () { mpHideUser(u); } });
    items.length && mpHide.menu(el, items, "avatar");
  }
  window.addEventListener("mp-hidden-change", function () {
    try { mpResyncQuotes(null,true); } catch (e) {}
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
        b = mpChatScrollRoot().scrollHeight - mpChatScrollRoot().scrollTop - mpChatScrollRoot().clientHeight < 200;
      (m && m.style.setProperty("--pm-h", "46px"), b && setTimeout(function () { mpChatScroll(mpChatScrollRoot().scrollHeight); }, 30));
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
  function ee(e, t, inChat) {
    function own() { return t && s && String(t).toLowerCase() === String(s.username).toLowerCase(); }
    if (inChat && own()) return;
    (e.classList.add("chat-avatar-click"),
      e.setAttribute("role", "button"),
      e.setAttribute("tabindex", "0"),
      e.setAttribute("aria-label", "View " + t + "'s profile"));
    var n = function (e) {
      if (inChat && own()) return;
      if (Date.now() - mpPM.lp < 700) return void (e && (e.stopPropagation(), e.preventDefault()));
      (e && e.stopPropagation(), mpPB(t, avEl));
    };
    /* long-press an avatar = whisper to that user (per dc; only once the Worker supports it) */
    var lpT = null,
      lpXY = null,
      avEl = e,
      lpGo = function (e) {
        if (own()) {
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
  var mpGlobeAuth = null, mpGlobeXReturn = null;
  var mpGlobeXKey = "mp-globe-reply-return";
  /* Move the one existing live auth card, not a clone. Its credential,
     security-check, recovery and X handlers are the same as in Chat. */
  function mpOpenGlobeReplyAuth(id) {
    if (s || !/^p\d{1,20}$/.test(id) || location.hash !== "#globe/" + id ||
        !document.querySelector("#forum.on")) return false;
    if (mpGlobeAuth && mpGlobeAuth.id === id && mpGlobeAuth.sheet.root.isConnected) return true;
    var card = c && c.querySelector(".chat-auth > .chat-card");
    if (!card || !window.MPProfiles?.openSheet) return false;
    var parent = card.parentNode, next = card.nextSibling, observer, originHash = location.hash;
    var user = card.querySelector('input[name="username"]'), oldName = user.value;
    var pwd = card.querySelector('input[name="password"]'), secret = card.querySelector('input[name="secret"]');
    var w = MPProfiles.openSheet({ title: "Sign in to reply", owner: "globe-reply-auth",
      bodyClass: "mp-ga-body", maxHeight: 560, deferInitialSize: true, onClose: function () {
        if (mpGlobeAuth?.sheet === w) mpGlobeAuth = null;
        document.removeEventListener("mp-post-view-change", dismiss);
        observer && observer.disconnect();
        pwd.value = ""; secret.value = ""; user.value = oldName;
        if (parent.isConnected) parent.insertBefore(card, next && next.parentNode === parent ? next : null);
        if (!s) card.querySelector('[data-tab="login"]').click();
      }});
    if (!w) return false;
    function dismiss() { w.close(true); }
    mpGlobeAuth = { id: id, sheet: w, card: card, hash: originHash };
    w.root.classList.add("mp-globe-sheet");
    document.addEventListener("mp-post-view-change", dismiss);
    w.body.append(card);
    // Start on Sign in regardless of the last standalone Chat tab selection.
    card.querySelector('[data-tab="login"]').click();
    if (window.ResizeObserver) { observer = new ResizeObserver(function () { w.resize(); }); observer.observe(card); }
    w.resize();
    return true;
  }
  function mpAuthEmit() {
    try {
      if (s && mpGlobeAuth) mpGlobeAuth.sheet.close(true);
      if (s && mpGlobeXReturn) {
        var post = mpGlobeXReturn;
        mpGlobeXReturn = null;
        // Same-tab X callbacks bootstrap Chat. Only replace that bootstrap
        // route if the visitor has not since selected a different screen.
        queueMicrotask(function () {
          if (location.hash !== "#chat" || !window.MPNav?.show) return;
          history.replaceState(null, "", "#globe/" + post);
          MPNav.show("forum");
        });
      }
      window.MPAuthUser = s || null;
      mpPwOwnGlobeSphere();
      document.dispatchEvent(new CustomEvent("mp-auth", { detail: { user: s || null } }));
    } catch (e) {}
  }
  var mpInitialHistoryReady = false, mpChatReplyEnabled = false;
  var mpReplyIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 6-6 6 6 6M4 12h9a6 6 0 0 1 6 6"/></svg>';
  function mpChatReplyTarget(id, threadId) {
    if(threadId==="grim:assistant")return window.MPGrimDM?.getReplyTarget?.(id) || null;
    const m = typeof id === "string" && De[id];
    return m && !m.deleted && m.expiresAt==null && !m.private && !m.to && (m.threadId || null) === (threadId || null) &&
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
    quote.addEventListener("mousedown",function(ev) {
      // Keep the focused composer and its keyboard-owned scroller on a tap.
      if (ev.button === 0 && mpChatTyping()) ev.preventDefault();
    });
    quote.addEventListener("click",function(ev) {
      ev.stopPropagation();
      if(!mpChatReplyTarget(m.replyTo,m.threadId))return;
      const current=window.MPDM?.isGrim?.() ? "grim:assistant" : window.MPDM?.target() || null;
      if ((m.threadId||null)!==current || (c.classList.contains("dmx-on") && !current)) return;
      const row=c.querySelector('.chat-msg[data-id="'+CSS.escape(m.replyTo)+'"]');
      if(!row?.getClientRects().length){mpToast("Scroll up to load the original message.");return;}
      const root = mpChatScrollRoot(), bounds = row.getBoundingClientRect();
      let top, bottom;
      if (root === row.closest(".chat-msgs")) {
        top = root.getBoundingClientRect().top + root.clientTop;
        bottom = top + root.clientHeight;
      } else {
        const visual = window.visualViewport;
        top = visual?.offsetTop || 0;
        bottom = top + (visual?.height || innerHeight);
        const header = c.querySelector(current ? ".dmx-pane > .dmx-head" : ".dmx-room-nav");
        const composer = c.querySelector(".chat-inputrow");
        const headerBottom = mpHeaderBox(header)?.bottom;
        const composerTop = composer?.getBoundingClientRect().top;
        if (headerBottom > top && headerBottom < bottom) top = headerBottom;
        if (composerTop > top && composerTop < bottom) bottom = composerTop;
      }
      mpChatScroll(root.scrollTop + (bounds.top + bounds.bottom - top - bottom)/2,
        matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth");
      if (!mpChatTyping()) row.focus({preventScroll:true});
      row.classList.remove("is-reply-target");
      requestAnimationFrame(()=>row.classList.add("is-reply-target"));
    });
    return quote;
  }
  function mpPlaceReply(row, message) {
    const quote = mpReplyQuote(message);
    const main = row.querySelector(".chat-msg-main");
    const body = main?.querySelector(":scope > :is(.chat-bubble,.chat-photo-card,.chat-photo-col,.grim-dm-image-card)");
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
    mpGlobeXReturn = null;
    if (mpGlobeAuth) mpGlobeAuth.sheet.close(true);
    mpInitialHistoryReady = false; mpChatReplyEnabled = false;
    mpGrimAsks?.clear();mpGrimTyping?.clear();clearTimeout(mpGrimAskWake);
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
        l.maxLength = a ? 14 : 16;
        (A && (A.hidden = !0),
          k.querySelectorAll("button[data-tab]").forEach(function (e) {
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
      if ((C(""), "register" !== e || /^[a-zA-Z0-9_]{3,14}$/.test(t) || "l" === t.toLowerCase()))
        if (t)
          if (!n || n.length < 8) C("Password must be at least 8 characters.");
          else {
            var a = { username: t, password: n, deviceId: i() };
            if ("register" === e) {
              ("dc" === t.toLowerCase() && (a.secret = y.value));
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
      else C("Username must be 3–14 characters: letters, numbers, _");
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
          var globeAttempt = mpGlobeAuth?.card.contains(O) ? mpGlobeAuth : null;
          if (A && e === "register") {
            A.hidden = !1;
            tsEnsure(A);
          }
          // Turnstile is lazy-loaded with the sign-in card, so give it up to
          // ~4 s to produce a token (new X accounts need one) before going.
          var tries = 0;
          (function waitTs() {
            var tk = "";
            try {
              window.turnstile && (tk = window.turnstile.getResponse() || "");
            } catch (e) {}
            if (!tk && tries++ < 16) return void setTimeout(waitTs, 250);
            if (globeAttempt && mpGlobeAuth !== globeAttempt) { O.disabled = !1; return; }
            startX(tk ? { turnstileToken: tk } : {}, globeAttempt);
          })();
        });
      function startX(e, globeAttempt) {
          E("/api/x/pkce-start", { method: "POST", body: e })
            .then(function (e) {
              if (globeAttempt && (mpGlobeAuth !== globeAttempt || location.hash !== globeAttempt.hash)) { O.disabled = !1; return; }
              if (e && e.ok) {
                try {
                  sessionStorage.removeItem(mpGlobeXKey);
                  if (globeAttempt) sessionStorage.setItem(mpGlobeXKey, JSON.stringify({ id: globeAttempt.id, at: Date.now() }));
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
  function mpChatTyping() {
    return !!document.activeElement?.matches("#chat .chat-inputbar textarea");
  }
  var mpMessageActions = null, mpActionDrag = null;
  const mpLocalDeletes=new Map();
  const mpDeletePuffs=new Map(), mpDeleteGlides=new Map();
  const mpDeleteMotionPref=matchMedia("(prefers-reduced-motion: reduce)");
  mpDeleteMotionPref.addEventListener("change",()=>{if(mpDeleteMotionPref.matches)mpClearDeletePuff();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)mpClearDeletePuff();});
  function mpClearDeletePuff() {
    for(const stop of mpDeletePuffs.values())stop(false);
    for(const animation of mpDeleteGlides.values())animation.cancel();
    mpDeleteGlides.clear();
  }
  function mpReadDeleteMotion(row) {
    if(!row?.closest("#journal.on")||document.hidden||mpDeleteMotionPref.matches)return null;
    const bubble=row.querySelector(".chat-bubble,.chat-photo-card,.grim-dm-image-card")||row;
    const rect=bubble.getBoundingClientRect(), visible=mpTranscriptVisibility();
    const left=Math.max(0,rect.left), right=Math.min(innerWidth,rect.right),
      top=Math.max(visible.top,rect.top), bottom=Math.min(visible.bottom,rect.bottom);
    if(right-left<8||bottom-top<8)return null;
    const nearby=[];
    for(const direction of ["previousElementSibling","nextElementSibling"]){
      for(let n=row[direction],checks=0;n&&checks<20;n=n[direction],checks++){
        if(!n.matches(".chat-msg[data-id]"))continue;
        const r=n.getBoundingClientRect();
        if(!r.height)continue;
        if(r.bottom<visible.top||r.top>visible.bottom)break;
        nearby.push([n,r.top]);
      }
    }
    return {left,right,top,bottom,nearby,mark:mpCaptureTranscriptPosition(row)};
  }
  function mpPlayDeleteMotion(motion) {
    const {left,right,top,bottom,nearby}=motion;
    const glides=[];
    for(const [row,y] of nearby){
      if(!row.isConnected)continue;
      // Preserve the actual visible position if a second deletion overlaps.
      mpDeleteGlides.get(row)?.cancel();
      const dy=y-row.getBoundingClientRect().top;
      if(Math.abs(dy)<1||!row.animate)continue;
      const animation=row.animate([{translate:`0 ${dy}px`},{translate:"0 0"}],
        {duration:280,easing:"cubic-bezier(.2,.72,.28,1)",fill:"backwards"});
      animation.pause();
      animation.currentTime=0;
      mpDeleteGlides.set(row,animation);
      glides.push([row,animation]);
      function forget(){if(mpDeleteGlides.get(row)===animation)mpDeleteGlides.delete(row);}
      animation.finished.then(forget,forget);
    }
    // An empty, decorative puff only: don't clone a deleted message or its media.
    const puff=document.createElement("div");
    puff.className="chat-delete-poof";puff.setAttribute("aria-hidden","true");
    puff.style.left=(left+right)/2+"px";puff.style.top=(top+bottom)/2+"px";
    puff.style.width=Math.max(22,Math.min(100,(right-left)*.54))+"px";
    const motes=[[-46,-15,10],[-34,13,13],[-12,-23,14],[11,18,13],[27,-19,11],[45,5,9]];
    motes.forEach(([x,y,size])=>{
      const mote=document.createElement("i");
      mote.style.setProperty("--puff-x",x+"px");mote.style.setProperty("--puff-y",y+"px");
      mote.style.setProperty("--puff-size",size+"px");puff.appendChild(mote);
    });
    function finish(glide) {
      if(!mpDeletePuffs.delete(puff))return;
      clearTimeout(timeout);
      puff.remove();
      const visible=glide&&!document.hidden&&!mpDeleteMotionPref.matches;
      for(const [row,animation] of glides){
        if(mpDeleteGlides.get(row)!==animation)continue;
        if(visible&&row.isConnected&&row.closest("#journal.on"))animation.play();
        else animation.cancel();
      }
    }
    // The final mote completes the effect, not the initial cloud. A fallback
    // handles interrupted CSS animation events without pinning the list.
    puff.lastElementChild.addEventListener("animationend",()=>finish(true),{once:true});
    const timeout=setTimeout(()=>finish(true),680);
    mpDeletePuffs.set(puff,finish);
    document.body.appendChild(puff);
  }
  function mpCloseMessageActions(restore) {
    const active=mpMessageActions;
    if(!active)return;
    mpMessageActions=null;
    const focus=restore&&active.rail.contains(document.activeElement);
    active.rail.inert=true;
    cancelAnimationFrame(active.frame);
    active.row.classList.remove("chat-actions-open","chat-actions-drag");
    active.row.style.removeProperty("--chat-action-progress");
    active.bubble.style.removeProperty("--chat-action-x");
    setTimeout(()=>{
      active.rail.remove();
      if(mpMessageActions?.bubble!==active.bubble)active.bubble.classList.remove("chat-action-surface");
    },260);
    if(focus&&active.row.isConnected&&!mpChatTyping())active.row.focus({preventScroll:true});
  }
  function mpMessageActionOptions(row,bubble) {
    const id=row?.dataset.id;
    if(!id||!s||/^opt-/.test(id))return null;
    const hasText=bubble?.classList.contains("chat-link-only")||bubble?.querySelector(".chat-text");
    if(row.dataset.dm==="grim:assistant"){
      const grim=window.MPGrimDM;
      const options=grim?.getActions?.(id);
      const text=hasText?grim?.getReplyTarget?.(id)?.text:null;
      const copyText=typeof text==="string"&&text.trim()?text:null;
      return copyText?{id,...options,copyText}:options||null;
    }
    const message=De[id],threadId=message?.threadId||row.dataset.dm;
    if(!message||message.deleted)return null;
    const privateMessage=message.private||message.to||row.classList.contains("chat-private");
    const mayDelete=()=>!!s&&(pwKey(message.user||row.dataset.user)===pwKey(s.username)||!!s.owner&&!threadId&&!privateMessage);
    const canReply=mpChatReplyEnabled&&!privateMessage&&message.expiresAt==null;
    const copyText=message.expiresAt==null&&hasText&&typeof message.text==="string"&&message.text.trim()?message.text:null;
    return canReply||copyText||mayDelete()?{id,threadId,mayDelete,canReply,copyText}:null;
  }
  function mpReplyFromMessageAction(id,focus) {
    mpCloseMessageActions();
    // Dispatch synchronously from the user's gesture so WebKit can open the keyboard.
    document.dispatchEvent(new CustomEvent("mp-chat-compose-reply",{detail:{id,focus}}));
  }
  function mpOpenMessageActions(row,bubble,keyboard,tracking,copyOnly=false) {
    const options=mpMessageActionOptions(row,bubble);
    if(!options||(copyOnly?!options.copyText:!keyboard&&!options.canReply&&!options.mayDelete?.()))return false;
    mpCloseMessageActions();
    // A plain status pill can cover Reply on the last row. Keep actionable
    // notifications (including Undo) and reserve their visible space below.
    const toast=document.querySelector(".mp-toast.is-chat-anchored");
    const actionToast=toast?.querySelector("button") ? toast : null;
    if(!actionToast) toast?._dismiss?.(true);
    const mine=row.classList.contains("mine");
    if (keyboard) {
      // Browser scrollIntoView ignores fixed chat chrome. Bring a keyboard
      // selection into the usable transcript before positioning actions.
      const clip=mpTranscriptVisibility(), rect=bubble.getBoundingClientRect();
      const center=rect.top+rect.height/2;
      if (center<clip.top+28 || center>clip.bottom-28)
        mpChatScrollBy(center-(clip.top+clip.bottom)/2);
    }
    row.querySelector(":scope > .chat-message-actions")?.remove();
    const rail=document.createElement("div");
    rail.className="chat-message-actions"+(copyOnly?" is-copy":mine?"":" is-leading");
    rail.setAttribute("role","group");rail.setAttribute("aria-label","Message actions");
    function button(label,icon,fn) {
      const b=document.createElement("button");
      b.type="button";b.setAttribute("aria-label",label);
      b.innerHTML='<span class="mp-cd-box chat-action-face" aria-hidden="true">'+icon+'</span>';
      b.addEventListener("click",fn);
      rail.appendChild(b);return b;
    }
    if(!copyOnly&&options.canReply)button("Reply",mpReplyIcon,event=>mpReplyFromMessageAction(options.id,event.isTrusted));
    if((copyOnly||keyboard)&&options.copyText)button("Copy",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 6V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H6"/></svg>'+(copyOnly?'<span>Copy</span>':""),async ()=>{
      if(mpMessageActions?.rail!==rail||!row.isConnected)return;
      const text=mpMessageActionOptions(row,bubble)?.copyText;
      if(!text)return;
      try{
        // Safari requires writeText to start in the tap, before any await.
        await navigator.clipboard.writeText(text);
        if(mpMessageActions?.rail===rail)mpCloseMessageActions(true);
        mpToast("Copied");
      }catch(_){mpToast("Couldn’t copy message");}
    });
    if(!copyOnly&&options.mayDelete?.())button("Delete message",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/></svg>',event=>{
      const control=event.currentTarget;
      if(control.disabled||!options.mayDelete())return;
      control.disabled=true;
      if(options.deleteOwn){
        options.deleteOwn().catch(error=>{control.disabled=false;mpToast(error.message);});
        return;
      }
      mpLocalDeletes.set(options.id,row);
      E("/api/delete",{method:"POST",body:{id:options.id,threadId:options.threadId}}).then(result=>{
        if(!result?.ok)throw Error(result?.error||"Couldn’t delete message");
        Ze(options.id);Ue=Ue.filter(message=>message.id!==options.id);
      }).catch(error=>{control.disabled=false;mpToast(error.message);}).finally(()=>{
        if(mpLocalDeletes.get(options.id)===row)mpLocalDeletes.delete(options.id);
      });
    });
    rail.addEventListener("mousedown",e=>{if(e.button===0&&mpChatTyping())e.preventDefault();});
    row.classList.add("chat-actions-anchor");
    row.appendChild(rail);
    const rowBox=row.getBoundingClientRect(), bubbleBox=bubble.getBoundingClientRect();
    // If the same row is reopened mid-close, measure its unshifted bounds.
    const shift=parseFloat(getComputedStyle(bubble).translate)||0;
    const bubbleLeft=bubbleBox.left-shift,bubbleRight=bubbleBox.right-shift;
    const listBox=row.closest(".chat-msgs").getBoundingClientRect();
    const actionGap=7;
    const leftEdge=Math.max(8,listBox.left+4),rightEdge=Math.min(innerWidth-8,listBox.right-4);
    // Keep the label on short bubbles and use the same small icon puck as the
    // swipe buttons on wide bubbles. Only nudge the message if the puck needs room.
    if(copyOnly&&(mine?bubbleLeft-leftEdge:rightEdge-bubbleRight)<rail.offsetWidth+actionGap){
      rail.classList.remove("is-copy");
      rail.style.setProperty("--chat-action-enter","0px");
      rail.querySelector(".chat-action-face > span").hidden=true;
    }
    const width=rail.offsetWidth, half=rail.offsetHeight/2;
    const view=mpTranscriptVisibility();
    const upper=view.top+half+4,
      lower=Math.min(view.bottom,actionToast?.getBoundingClientRect().top??Infinity)-half-4;
    const y=Math.min(lower,Math.max(upper,bubbleBox.top+bubbleBox.height/2));
    const railLeft=copyOnly
      ? Math.max(leftEdge,Math.min(rightEdge-width,mine?bubbleLeft-width-actionGap:bubbleRight+actionGap))
      : mine
      ? Math.max(8,listBox.left,bubbleRight-width)
      : Math.max(8,listBox.left,Math.min(bubbleLeft,listBox.right-width-8));
    rail.style.left=(railLeft-rowBox.left)+"px";
    rail.style.top=(y-rowBox.top)+"px";
    const travel=copyOnly
      ? mine?Math.max(0,railLeft+width+actionGap-bubbleLeft):Math.min(0,railLeft-actionGap-bubbleRight)
      : mine?Math.min(0,railLeft-actionGap-bubbleRight):Math.max(0,railLeft+width+actionGap-bubbleLeft);
    if(!copyOnly||travel){
      bubble.classList.add("chat-action-surface");
      bubble.style.setProperty("--chat-action-x",travel+"px");
    }
    mpMessageActions={row,bubble,rail,scroll:mpChatScrollRoot().scrollTop,frame:0,dragDistance:Math.max(44,Math.abs(travel))};
    if(tracking) {
      rail.inert=true;
      row.classList.add("chat-actions-drag");
      row.style.setProperty("--chat-action-progress","0");
    } else requestAnimationFrame(()=>{if(mpMessageActions?.rail===rail)row.classList.add("chat-actions-open");});
    if(keyboard)rail.firstElementChild?.focus({preventScroll:true});
    return true;
  }
  if(!document._chatActionsDelegated) {
    document._chatActionsDelegated=true;
    const hit=e=>e.target.closest?.("#chat :is(.chat-bubble,.chat-photo-card,.grim-dm-image-card)");
    const interactive=e=>e.target.closest?.("a,button,.chat-embed,.chat-inline-media,video");
    const cancelHold=()=>clearTimeout(mpActionDrag?.holdTimer);
    document.addEventListener("touchstart",e=>{
      cancelHold();
      if(mpActionDrag?.armed||mpActionDrag?.held)mpCloseMessageActions();
      mpActionDrag=null;
      const bubble=hit(e), t=e.touches[0], row=bubble?.closest(".chat-msg[data-id]");
      if(!row||e.touches.length!==1||interactive(e)||row.classList.contains("chat-photo-stacked"))return;
      const options=mpMessageActionOptions(row,bubble);
      if(!options)return;
      const d=mpActionDrag={row,bubble,touchId:t.identifier,x:t.clientX,y:t.clientY,direction:row.classList.contains("mine")?-1:1,armed:false,
        canSwipe:t.clientX>=26&&innerWidth-t.clientX>=26};
      if(options.copyText)d.holdTimer=setTimeout(()=>{
        if(mpActionDrag===d&&row.isConnected&&!document.hidden)d.held=mpOpenMessageActions(row,bubble,false,false,true);
      },440);
    },{passive:true,capture:true});
    document.addEventListener("touchmove",e=>{
      const d=mpActionDrag,t=e.touches[0];
      if(!d||e.touches.length!==1){cancelHold();if(d?.armed||d?.held)mpCloseMessageActions();mpActionDrag=null;return;}
      const dx=t.clientX-d.x,dy=t.clientY-d.y,pull=dx*d.direction;
      if(Math.hypot(dx,dy)>=8){
        cancelHold();
        if(d.held){mpCloseMessageActions();mpActionDrag=null;return;}
      }
      if(!d.canSwipe||d.held)return;
      if(!d.armed){
        if((Math.abs(dy)>10&&Math.abs(dx)<Math.abs(dy)*1.4)||pull<-12){mpActionDrag=null;return;}
        if(pull<10||pull<Math.abs(dy)*1.45)return;
        if(!mpOpenMessageActions(d.row,d.bubble,false,true)){mpActionDrag=null;return;}
        d.armed=true;
      }
      if(e.cancelable)e.preventDefault();
      e._mpMessageSwipe=true;
      d.pull=pull;
      const active=mpMessageActions;
      if(active?.row===d.row&&!active.frame)active.frame=requestAnimationFrame(()=>{
        active.frame=0;
        if(mpMessageActions===active)active.row.style.setProperty("--chat-action-progress",String(Math.max(0,Math.min(1,d.pull/active.dragDistance))));
      });
    },{passive:false,capture:true});
    document.addEventListener("touchend",e=>{
      const d=mpActionDrag;cancelHold();mpActionDrag=null;
      if(!d?.armed&&!d?.held)return;
      if(e.cancelable)e.preventDefault();
      e._mpMessageSwipe=true;
      if(d.held)return;
      const active=mpMessageActions;
      if(active?.row!==d.row)return;
      cancelAnimationFrame(active.frame);active.frame=0;
      d.row.classList.remove("chat-actions-drag");
      const end=e.changedTouches[0];
      const pull=end?.identifier===d.touchId?(end.clientX-d.x)*d.direction:d.pull;
      const fullReply=Math.max(84,Math.min(116,innerWidth*.28));
      if(d.row.isConnected&&d.direction===1&&end?.identifier===d.touchId&&
        pull>=fullReply&&pull>=Math.abs(end.clientY-d.y)*1.45){
        const options=mpMessageActionOptions(d.row,d.bubble);
        if(options?.canReply){
          mpReplyFromMessageAction(options.id,e.isTrusted);
          return;
        }
      }
      if(pull>=34&&d.row.isConnected){
        d.row.style.removeProperty("--chat-action-progress");
        active.rail.inert=false;
        d.row.classList.add("chat-actions-open");
      }
      else mpCloseMessageActions();
    },{passive:false,capture:true});
    document.addEventListener("touchcancel",()=>{cancelHold();if(mpActionDrag?.armed||mpActionDrag?.held)mpCloseMessageActions();mpActionDrag=null;},{passive:true});
    document.addEventListener("pointerdown",e=>{
      if(mpMessageActions&&!mpMessageActions.rail.contains(e.target))mpCloseMessageActions();
    },true);
    document.addEventListener("contextmenu",e=>{
      const bubble=hit(e),row=bubble?.closest(".chat-msg[data-id]");
      if(!row||interactive(e))return;
      if(!matchMedia("(pointer:fine)").matches){
        if(mpActionDrag?.row===row&&mpMessageActionOptions(row,bubble)?.copyText)e.preventDefault();
        return;
      }
      if(mpOpenMessageActions(row,bubble,true))e.preventDefault();
    });
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&mpMessageActions){e.preventDefault();e.stopPropagation();mpCloseMessageActions(true);return;}
      if(e.key!=="ContextMenu"&&!(e.shiftKey&&e.key==="F10"))return;
      const row=e.target.closest?.("#chat .chat-msg[data-id]"),bubble=row?.querySelector(".chat-bubble,.chat-photo-card,.grim-dm-image-card");
      if(bubble&&mpOpenMessageActions(row,bubble,true))e.preventDefault();
    },true);
    ["mp-auth","mp-chat-close-room","mp-chat-composer-leaving","mp-chat-view-change"].forEach(name=>document.addEventListener(name,()=>{cancelHold();mpActionDrag=null;mpCloseMessageActions();mpClearDeletePuff();}));
    window.addEventListener("scroll",event=>{
      if(!mpActionDrag && !mpMessageActions)return;
      const root=mpChatScrollRoot();
      if(event.target!==document && event.target!==window && event.target!==root)return;
      cancelHold();
      // A pending scroll event from keyboard focus can arrive after opening.
      if(mpMessageActions && root.scrollTop!==mpMessageActions.scroll && (!mpActionDrag||mpActionDrag.held))mpCloseMessageActions();
    },{capture:true,passive:true});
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
      (mpTimedRows?.clear(),clearTimeout(mpTimedWake)),
      (window.__chatMsgsLoaded = false),
      (window.__chatFromCache = false),
      (m = 0),
      (c.innerHTML =
        '<div class="chat-head glassbar"><div class="chat-title" style="display:flex;align-items:center;gap:6px;">Chat <span class="online-pill-wrap" style="position:relative;display:inline-flex;align-items:center;"><button type="button" class="easyui-live-badge chat-online" hidden style="cursor:pointer;font:inherit;color:inherit;display:inline-flex;align-items:center;gap:4px;animation:onlinePulse 2s ease-in-out infinite;box-shadow:0 0 4px 1px rgba(74,222,128,0.5);"><span class="live-dot"></span><span class="live-num chat-online-num"></span></button></span></div><div class="chat-head-right"><span class="chat-points" title="Your points"><span class="chat-star" aria-hidden="true">' + mpStar() + '</span> <span class="chat-points-num">0</span></span><button type="button" class="forum-bell" id="chat-bell" aria-label="Notifications" data-ph-bell="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" data-hi="wiggle"><path d="M15.5 18C15.5 19.933 13.933 21.5 12 21.5C10.067 21.5 8.5 19.933 8.5 18"/><path d="M19.2311 18H4.76887C3.79195 18 3 17.208 3 16.2311C3 15.762 3.18636 15.3121 3.51809 14.9803L4.12132 14.3771C4.68393 13.8145 5 13.0514 5 12.2558V9.5C5 5.63401 8.13401 2.5 12 2.5C15.866 2.5 19 5.634 19 9.5V12.2558C19 13.0514 19.3161 13.8145 19.8787 14.3771L20.4819 14.9803C20.8136 15.3121 21 15.762 21 16.2311C21 17.208 20.208 18 19.2311 18Z"/></svg><span id="chat-bell-badge" class="forum-bell-badge hidden"></span></button><span class="chat-me" role="img" aria-label="Your avatar"></span></div></div><div class="chat-msgs" role="log" aria-label="Messages" aria-live="polite" aria-relevant="additions"></div><div class="chat-attach" hidden></div><div class="chat-typing" hidden></div><div class="chat-inputrow"><button type="button" class="chat-plus" aria-label="Add to chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="rotate"><path d="M12.001 4.00101V20.001"/><path d="M20.001 12.001L4.00098 12.001"/></svg></button><form class="chat-inputbar"><textarea rows="1" maxlength="500" placeholder="Message" autocomplete="off" aria-label="Message"></textarea><button type="submit" class="chat-send" aria-label="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="float"><path d="M12 5.5V19"/><path d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11"/></svg></button></form></div><input type="file" class="chat-file" accept="image/*,video/*" hidden>'),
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
    var n = c.querySelector(".chat-inputbar"),
      a = n.querySelector("textarea");
    var commandHint=document.createElement("div");
    commandHint.className="chat-command-hint";
    commandHint.hidden=true;
    commandHint.dataset.cue="";
    commandHint.innerHTML='<span class="chat-command-menu"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3Z"/></svg><span data-command-music><b>+</b> music<span data-command-comma>,</span></span><span data-command-disappearing><b>&gt;</b> disappearing,</span><span data-command-ask-grim><b>/</b> grim</span></span><span class="chat-command-cue"><span class="mp-cd-box" data-cue-kind="music" aria-hidden="true"><span class="chat-music-cue-idle"><svg viewBox="81.9 88.9 153 153" aria-hidden="true" fill="currentColor"><path d="M138 123.9C138 122 139.2 120.4 141 119.7L207.4 95.8C209.4 95.1 211 96.3 211 98.5V177.8C211 186.2 210.3 194.2 205.1 201.2C200.4 207.5 192.6 212.2 184.8 212.8C177.7 213.4 171.9 210.3 170.3 204.7C167.4 194.4 176.4 183.7 187.2 180C191.5 178.5 195.6 178 199.8 177.9C200.9 177.9 201.5 177.4 201.5 176.2V134.1C201.5 133 200.6 132.6 199.6 133L149.6 150.4C147.9 151 147.1 152.2 147.1 153.9V202.8C147.1 211.2 145.7 217.2 141.2 223.2C135.8 230.5 126.5 235 119 235.3C111.8 235.6 106.2 231.8 105.9 225.3C105.5 215.9 113.2 206.5 122.8 203C127.7 201.2 132.6 200.8 136.7 200.3C137.5 200.2 138 199.5 138 198.6Z"/></svg>Add music</span><span class="chat-music-cue-hit" hidden><img class="chat-music-cue-art" alt="" decoding="async"><span class="chat-music-cue-line"><span class="chat-music-cue-title"></span><span class="chat-music-cue-by">by</span><span class="chat-music-cue-artist"></span></span></span></span><span class="mp-cd-box" data-cue-kind="expiry" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 2.7h5M12 2.7V6m5.9 1.5 1.4-1.4"/><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5"/></svg>Disappears in 24h</span><span class="mp-cd-box" data-cue-kind="grim" aria-hidden="true">Ask grim</span></span><span class="chat-command-announcement" role="status" aria-atomic="true"></span>';
    n.appendChild(commandHint);
    const commandComma=commandHint.querySelector("[data-command-comma]"),
      commandDisappearing=commandHint.querySelector("[data-command-disappearing]"),
      commandAskGrim=commandHint.querySelector("[data-command-ask-grim]");
    const commandMenu=commandHint.querySelector(".chat-command-menu"),
      commandMusicCue=commandHint.querySelector('[data-cue-kind="music"]'),
      commandExpiryCue=commandHint.querySelector('[data-cue-kind="expiry"]'),
      commandGrimCue=commandHint.querySelector('[data-cue-kind="grim"]'),
      commandAnnouncement=commandHint.querySelector(".chat-command-announcement");
    let commandKeyboard=false;
    const commandPending=new Map(), musicAttempts=new Map();
    function commandLane(){
      if(composerLane==="globe"||composerLane==="grim")return composerLane;
      if(!composerLane?.startsWith("dm:"))return "";
      const thread=window.MPDM?.state.threads.find(t=>t.id===composerLane.slice(3));
      return thread?.kind==="group"?"group":thread?.kind==="dm"?"dm":"";
    }
    function commandApi(path, options){return E(path,{...options, quiet:true});}
    function syncCommandCue(){
      // Let the visible cue finish fading with the pill when the keyboard closes.
      if(commandHint.hidden)return;
      let mode="";
      const inGrim=composerLane==="grim";
      const action=window.MPChatCommands?.parse(a.value,{ask:!inGrim,disappearing:!inGrim})?.action;
      if(action==="music")mode="music";
      else if(composerLane!=="grim"){
        if(action==="disappearing")mode="expiry";
        if(action==="askGrim")mode="grim";
      }
      if(commandHint.dataset.cue===mode){syncMusicPreview();return;}
      if(mode==="grim"&&!commandGrimCue.firstElementChild){
        const icon=window.MPGrimDM?.messageAvatar?.()?.firstElementChild;
        if(icon)commandGrimCue.prepend(icon);
      }
      commandHint.dataset.cue=mode;
      commandMenu.setAttribute("aria-hidden",String(!!mode));
      commandMusicCue.setAttribute("aria-hidden",String(mode!=="music"));
      commandExpiryCue.setAttribute("aria-hidden",String(mode!=="expiry"));
      commandGrimCue.setAttribute("aria-hidden",String(mode!=="grim"));
      commandAnnouncement.textContent=mode==="expiry"?"Disappears in 24 hours":mode==="grim"?"Ask grim":mode==="music"?"Add music":"";
      syncMusicPreview();
    }
    /* per dc: live "+song" preview. The red Add music pill turns into album art +
       "Song by Artist" for the most likely match, updated on every keystroke. */
    const musicCueIdle=commandMusicCue.querySelector(".chat-music-cue-idle"),
      musicCueHit=commandMusicCue.querySelector(".chat-music-cue-hit"),
      musicCueArt=musicCueHit.querySelector("img"),
      musicCueTitle=musicCueHit.querySelector(".chat-music-cue-title"),
      musicCueArtist=musicCueHit.querySelector(".chat-music-cue-artist");
    const musicPreviewCache=new Map();
    let musicPreview=null, musicPreviewKey="", musicPreviewTimer=0, musicPreviewAbort=null, musicPreviewSeq=0;
    function musicPreviewQuery(){
      if(commandHint.hidden||commandHint.dataset.cue!=="music")return "";
      const parsed=window.MPChatCommands?.parse(a.value,{ask:composerLane!=="grim",disappearing:composerLane!=="grim"});
      return parsed?.action==="music"?String(parsed.text||"").trim():"";
    }
    function showMusicPreview(hit){
      musicPreview=hit||null;
      if(!hit){
        musicCueHit.hidden=true;musicCueIdle.hidden=false;
        delete commandHint.dataset.musicPreview;
        if(commandHint.dataset.cue==="music")commandAnnouncement.textContent="Add music";
        return;
      }
      musicCueTitle.textContent=hit.title;
      musicCueArtist.textContent=hit.artist;
      if(hit.art&&musicCueArt.getAttribute("src")!==hit.art)musicCueArt.src=hit.art;
      musicCueArt.hidden=!hit.art;
      musicCueIdle.hidden=true;musicCueHit.hidden=false;
      commandHint.dataset.musicPreview="1";
      commandAnnouncement.textContent=hit.title+" by "+hit.artist;
    }
    function rememberMusicPreview(key,hit){
      if(musicPreviewCache.size>=80)musicPreviewCache.delete(musicPreviewCache.keys().next().value);
      musicPreviewCache.set(key,hit);
    }
    async function resolveMusicPreview(query,signal){
      const given=mpMusicRef(query);
      if(given){
        const n=await mpMusicLookup(given);
        return n&&n.title?{title:mpMusicTitle(n.title),artist:n.artist||"",art:n.art||"",ref:given}:null;
      }
      if(query.length>160)return null;
      const tracks=await mpMusicSearch(query,signal);
      const track=(tracks||[]).find(item=>mpMusicRef(item.trackViewUrl));
      if(!track)return null;
      const ref=mpMusicRef(track.trackViewUrl), out=mpNPOut(track);
      mpMusicRemember(ref,out);
      return {title:mpMusicTitle(out.title),artist:out.artist||"",art:out.art||"",ref:ref};
    }
    /* Fast typeahead starts immediately until providers are busy. Keep only
       the newest waiting query; earlier matching answers may still paint. */
    const musicPreviewPool=[], musicPreviewPending=new Map(), musicPreviewLimit=3;
    let musicPreviewShownSeq=0, musicPreviewActive=0;
    function musicPreviewHit(track){
      const ref=track&&mpMusicRef(track.trackViewUrl);
      if(!ref)return null;
      const out=mpNPOut(track);
      mpMusicRemember(ref,out);
      return {title:mpMusicTitle(out.title),artist:out.artist||"",art:String(track.artworkUrl100||out.art||"").replace(/\/\d+x\d+bb\./,"/100x100bb."),ref:ref};
    }
    function musicPreviewNorm(text){
      return String(text||"").toLowerCase().normalize("NFD").replace(/\p{M}+/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
    }
    function rememberMusicPool(tracks){
      tracks.forEach(function(t){
        if(!t||!t.trackViewUrl)return;
        const i=musicPreviewPool.findIndex(x=>x.trackViewUrl===t.trackViewUrl);
        if(i>=0)musicPreviewPool.splice(i,1);
        musicPreviewPool.unshift(t);
      });
      if(musicPreviewPool.length>240)musicPreviewPool.length=240;
    }
    /* Best cached candidate whose title/artist words cover every query word
       (the last word may be a prefix, still typing). Pool order keeps the
       most recently matched songs first. */
    function localMusicPreview(query){
      const words=musicPreviewNorm(query).split(" ").filter(Boolean);
      if(!words.length)return null;
      for(const t of musicPreviewPool){
        const tokens=musicPreviewNorm((t.trackName||"")+" "+(t.artistName||"")).split(" ");
        const ok=words.every(function(w,i){return tokens.some(function(tok){return tok===w||(i===words.length-1&&tok.indexOf(w)===0);});});
        if(ok)return musicPreviewHit(t);
      }
      return null;
    }
    /* Accurate + fast typeahead (per dc, Dec 19, after #1158): iTunes alone misses songs
       ("yfg fatso am I wrong", "lil durk opportunist") and ranks remixes first, while the
       Worker's /api/music/search (Deezer relevance mapped to Apple) finds them. Each keystroke
       asks both right away. Candidates are scored by how many query words appear in the
       title + artist, so a track matching artist AND title beats a title-only hit. The latest
       query always runs, even when earlier prefixes are still in flight. */
    const musicPreviewJobs=new Map();
    let musicPreviewLatest=null;
    function previewTokens(text){return musicPreviewNorm(String(text||"").replace(/[\u2019'!！.]/g,"")).split(" ").filter(Boolean);}
    function previewWordHit(tokens,w,last){
      return tokens.some(function(t){return t===w||(last&&w.length>=2&&t.indexOf(w)===0)||(w.length>=5&&t.length>=5&&w.indexOf(t)===0);});
    }
    const previewJunk=/\b(karaoke|originally performed|tribute|cover|instrumental|lullaby|8 bit|ringtone|made famous|kidz bop|in the style of|rendition|parody)\b/;
    const previewVariant=/\b(remix|mixed|live|acoustic|slowed|sped up|reverb|edit|demo|extended|instrumental|version)\b/;
    function previewScore(query,t){
      const words=previewTokens(query);
      if(!words.length)return {score:-1e9,full:false};
      const title=previewTokens(mpMusicTitle(t.trackName)), artist=previewTokens(t.artistName);
      const raw=musicPreviewNorm(String(t.trackName||"")+" "+String(t.artistName||""));
      const asked=words.join(" ");
      let matched=0,inTitle=0,inArtist=0;
      words.forEach(function(w,i){
        const last=i===words.length-1;
        const th=previewWordHit(title,w,last), ah=previewWordHit(artist,w,last);
        if(th)inTitle++;
        if(ah)inArtist++;
        if(th||ah)matched++;
      });
      let score=matched*10;
      const full=matched===words.length;
      if(full)score+=25;
      if(inTitle&&inArtist)score+=12;
      score+=inTitle*2+inArtist*2;
      if(title.join(" ")===asked)score+=6;
      if(previewJunk.test(raw)&&!previewJunk.test(asked))score-=30;
      if(previewVariant.test(musicPreviewNorm(t.trackName))&&!previewVariant.test(asked))score-=8;
      if(/\bmixed\b/.test(musicPreviewNorm(t.trackName)))score-=4;
      return {score:score,full:full,matched:matched};
    }
    function bestMusicPreview(query,tracks){
      let best=null,bs=null;
      tracks.forEach(function(t,i){
        if(!t||!mpMusicRef(t.trackViewUrl))return;
        const sc=previewScore(query,t);
        const order=t._mpWorker?i-100:i;
        if(!bs||sc.score>bs.score||(sc.score===bs.score&&order<bs.order)){best=t;bs={score:sc.score,full:sc.full,order:order};}
      });
      return best?{track:best,full:bs.full,score:bs.score}:null;
    }
    function previewCoversShown(query){
      if(!musicPreview)return true;
      const words=previewTokens(query);
      const tokens=previewTokens((musicPreview.title||"")+" "+(musicPreview.artist||""));
      return words.every(function(w,i){return previewWordHit(tokens,w,i===words.length-1);});
    }
    function mpMusicPreviewFetch(query){
      const key=query.toLowerCase();
      if(musicPreviewPending.has(key))return musicPreviewPending.get(key);
      const clean=function(list){return (list||[]).filter(function(t){return t&&t.trackId&&t.trackName&&t.artistName&&mpMusicRef(t.trackViewUrl);});};
      const timeout=new AbortController(), timer=setTimeout(function(){timeout.abort();},6000);
      const itunes=fetch("https://itunes.apple.com/search?entity=song&limit=20&country=ca&term="+encodeURIComponent(query),{signal:timeout.signal})
        .then(function(r){return r.ok?r.json():null;}).then(function(j){return clean(j&&j.results);}).catch(function(){return [];});
      const worker=fetch("https://api.misereperdue.com/api/music/search?q="+encodeURIComponent(query),{signal:timeout.signal})
        .then(function(r){return r.ok?r.json():null;}).then(function(j){return clean(j&&j.ok&&j.tracks).map(function(t){return Object.assign({},t,{_mpWorker:true});});}).catch(function(){return [];});
      const p={itunes:itunes,worker:worker};
      musicPreviewPending.set(key,p);
      Promise.all([itunes,worker]).finally(function(){clearTimeout(timer);musicPreviewPending.delete(key);});
      return p;
    }
    function startMusicPreview(job){
      musicPreviewActive++;
      const src=mpMusicPreviewFetch(job.query);
      const pool=[];
      let done=0, workerDone=false;
      const settle=function(tracks,isWorker){
        done++;
        if(isWorker)workerDone=true;
        tracks.forEach(function(t){pool.push(t);});
        rememberMusicPool(tracks);
        // Score against what is typed NOW, so a late prefix answer can only paint a
        // track that matches every word of the current query.
        const typed=musicPreviewQuery()||job.query;
        const best=bestMusicPreview(typed,pool);
        const current=job.key===musicPreviewKey;
        if(musicPreviewKey.indexOf(job.key)!==0)return;
        if(best&&best.full){
          const hit=musicPreviewHit(best.track);
          if(!hit)return;
          // Paint fast picks right away; the Worker answer re-ranks when it lands.
          if(current?job.seq>=musicPreviewShownSeq||workerDone:job.seq>=musicPreviewShownSeq){
            musicPreviewShownSeq=Math.max(musicPreviewShownSeq,job.seq);
            showMusicPreview(hit);
          }
          // Only the settled answer (Worker included) is what +query sends.
          if(current&&done===2)rememberMusicPreview(musicPreviewKey,hit);
          else if(current&&workerDone)rememberMusicPreview(musicPreviewKey,hit);
          return;
        }
        // Nothing matches every typed word. Once both sources answered the current
        // query, use the closest candidate (Worker order breaks ties), else clear a stale one.
        if(current&&done===2){
          if(best&&best.score>0){const hit=musicPreviewHit(best.track);if(hit){musicPreviewShownSeq=Math.max(musicPreviewShownSeq,job.seq);showMusicPreview(hit);rememberMusicPreview(job.key,hit);return;}}
          if(!previewCoversShown(musicPreviewKey))showMusicPreview(null);
        }
      };
      src.itunes.then(function(t){settle(t,false);});
      src.worker.then(function(t){settle(t,true);});
      Promise.all([src.itunes,src.worker]).catch(function(){}).finally(function(){
        musicPreviewActive--;
        // The newest query must never be dropped by the concurrency cap.
        const next=musicPreviewLatest;
        if(musicPreviewActive<musicPreviewLimit&&next&&!next.started&&next.key===musicPreviewKey){next.started=true;startMusicPreview(next);}
      });
    }
    function syncMusicPreview(){
      const query=musicPreviewQuery(), key=query.toLowerCase();
      if(key===musicPreviewKey)return;
      musicPreviewKey=key;
      clearTimeout(musicPreviewTimer);
      const seq=++musicPreviewSeq;
      if(!query){musicPreviewLatest=null;musicPreviewShownSeq=seq;showMusicPreview(null);return;}
      if(musicPreviewCache.has(key)){musicPreviewShownSeq=seq;showMusicPreview(musicPreviewCache.get(key));return;}
      const given=mpMusicRef(query);
      if(given||query.length>160){
        if(!given)return;
        resolveMusicPreview(query).then(function(hit){
          if(!hit)return;
          rememberMusicPreview(key,hit);
          if(seq>musicPreviewShownSeq&&key===musicPreviewKey){musicPreviewShownSeq=seq;showMusicPreview(hit);}
        }).catch(function(){});
        return;
      }
      const local=localMusicPreview(query);
      if(local){musicPreviewShownSeq=seq;showMusicPreview(local);}
      else if(!previewCoversShown(query)){musicPreviewShownSeq=seq;showMusicPreview(null);}
      const job={query:query,key:key,seq:seq,started:false};
      musicPreviewLatest=job;
      if(musicPreviewActive<musicPreviewLimit){job.started=true;startMusicPreview(job);}
    }
    function setCommandHint(visible, lane){
      if(visible)commandComma.hidden=commandDisappearing.hidden=commandAskGrim.hidden=lane==="grim";
      if(visible===!commandHint.hidden){syncCommandCue();return;}
      const atEdge=composerVisible()&&Se();
      if(mpKeyboardHistory&&atEdge)mpKeepKeyboardHistoryAtEnd();
      commandHint.hidden=!visible;
      syncCommandCue();
      c.classList.toggle("has-chat-command-hint",visible);
      if(mpKeyboardHistory)i();
      else if(atEdge)Ae(true);
      qe();
    }
    function commandKeyboardChanged(open){
      open=!!open;
      if(open===commandKeyboard)return;
      commandKeyboard=open;
      const commands=window.MPChatCommands, lane=commandLane(), before=composerLane, token=d;
      if(!open||!commands||!lane||!token){setCommandHint(false);return;}
      if(lane==="grim"){setCommandHint(true,lane);return;}
      commands.capability(commandApi,token).then(caps=>{
        if(a.isConnected&&commandKeyboard&&composerLane===before&&d===token)
          setCommandHint(caps?.[lane]===true,lane);
      });
    }
    const draftMin=36, draftMax=136;
    let draftHeight=draftMin, measuredDraft="", draftResize=null, draftShrinking=false;
    function grow(laneChange){
      syncCommandCue();
      const instant=laneChange===true, value=a.value;
      // An ordinary append cannot remove a line. Read the native textarea's
      // current scroll height without collapsing and repainting the composer.
      // Replacements, deletion and lane restores can shrink, so remeasure
      // from the minimum on those paths.
      const canShrink=instant || !value.startsWith(measuredDraft);
      measuredDraft=value;
      if(!instant && draftHeight===draftMin && !value)return;
      const resizing=draftResize?.playState==="running";
      const reset=!!value && ((resizing && draftShrinking) || (canShrink && draftHeight>draftMin));
      let before=draftHeight, atEdge=false;
      if(reset){
        if(!instant && mpSurface)atEdge=Se();
        if(resizing){before=a.getBoundingClientRect().height;draftResize.cancel();}
        a.style.height=draftMin+"px";
      }
      const target=value?Math.max(draftMin,Math.min(draftMax,a.scrollHeight)):draftMin;
      if(target===draftHeight && !reset && !instant)return;
      if(!instant && target!==draftHeight && (reset ? atEdge : mpSurface && Se()))mpKeepKeyboardHistoryAtEnd();
      if(resizing && !reset){before=a.getBoundingClientRect().height;draftResize.cancel();}
      if(target!==draftHeight || instant){
        a.classList.toggle("is-multiline",target>draftMin);
        c.style.setProperty("--draft-extra",(target-draftMin)+"px");
      }
      a.style.height=target+"px";
      draftHeight=target;
      if(!instant && before!==target){
        window.MPDock?.kb?.();
        if(a.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
          draftShrinking=before>target;
          draftResize=a.animate([{height:before+"px"},{height:target+"px"}],{duration:220,easing:"cubic-bezier(.32,.72,0,1)"});
        }
      }
    }
    a.addEventListener("input",grow);
    a.addEventListener("mp-chat-draft-restored",syncCommandCue);
    a.addEventListener("keydown",ev=>{if(ev.key==="Enter"&&!ev.isComposing&&!ev.shiftKey&&!ev.defaultPrevented&&!matchMedia("(pointer:coarse)").matches){ev.preventDefault();n.requestSubmit();}});
    a.addEventListener("input", rt);
    mpMention(a);
    window.MPChatEmoji?.mount(c,a);
    // The iOS keyboard drives the visual viewport. Use those frames directly;
    // a separate delayed CSS tween fights the native keyboard animation.
    /* The visible area's offset from the top of the window. iOS 26 (home-screen app) shrinks the window itself to the
       part above the keyboard and its ⌃ ⌄ ✓ bar, yet reports an offset as if it hadn't (measured on dc's phone,
       Dec 6k: window 407, visible area 407, offset 355). The offset can never be more than the window minus the
       visible area, so it is held to that. */
    // Native scrolling can also move the fixed layer itself. Measure its
    // unstyled origin independently of the header and composer offsets.
    var fixedOrigin = document.createElement("i");
    fixedOrigin.setAttribute("data-chat-fixed-origin", "");
    fixedOrigin.setAttribute("aria-hidden", "true");
    fixedOrigin.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none";
    c.appendChild(fixedOrigin);
    function vvTop(v) {
      // The fixed layer's measured origin can itself be in flight. It
      // corrects CSS positions, but cannot make an impossible viewport pan valid.
      return Math.max(0, Math.min(v.offsetTop || 0, window.innerHeight - v.height));
    }
    var r = 0,
      // Keep a small gap to the edge iOS reserves for the native accessory.
      // The closed composer and other keyboard layouts keep their spacing.
      KB = { shift: 0, room: 0, rest: 18, gap: 12, accessoryGap: 6, t: 0 };
    function kbRow() { return c.querySelector(".chat-inputrow"); }
    kbRow() && kbRow().setAttribute("data-rest", String(KB.rest));
    /* how far the box sits above its resting spot: the part of the screen hidden under the keyboard, plus a gap */
    function composerFocused() { return document.activeElement === a; }
    function kbMeasure(tracking, depth = 0) {
      var v = window.visualViewport, row = kbRow();
      var rest = { shift: 0, room: 0, pan: 0 };
      if (!v || !row || (!tracking && !composerFocused())) return rest;
      var full = Math.max(window.innerHeight, (window.screen && screen.height) || 0);
      if (!tracking && v.height > full - 150) return rest; // hardware keyboard or desktop
      var r = row.getBoundingClientRect(), cb = parseFloat((tracking && row.style.transition === "none" && row.style.bottom) || getComputedStyle(row).bottom) || 0;
      // Recover the fixed layout edge from the in-flow bottom inset.
      var origin = fixedOrigin.getBoundingClientRect().top;
      var edge = r.bottom + cb, pan = vvTop(v);
      // On standalone iOS the layout can already stop at the accessory,
      // so hidden may be zero. In that case still tighten the resting inset.
      // Blend back to the normal inset over the last bit of dismissal.
      const gap = tracking ? KB.rest - (KB.rest - KB.accessoryGap) * Math.min(1, depth / 32) : KB.gap;
      function lift(hidden) {
        if (!tracking && Math.abs(hidden) <= 2) return 0;
        var w = Math.round(hidden + gap - KB.rest);
        w = Math.max(-KB.rest - 40, Math.min(w, full));
        return Math.abs(w) <= 2 ? 0 : w;
      }
      // Physical keyboard depth determines transcript clearance. The visual
      // viewport's vertical pan only moves fixed chrome, not the transcript.
      return { shift: lift(edge - v.height - pan), room: Math.max(0, lift(edge - origin - v.height)), pan: pan - origin, origin: origin, visibleTop: pan };
    }
    function kbApply(shift, anim, followingKeyboard, room) {
      var row = kbRow(), list = Le();
      if (!row || !list) return;
      if (room == null) room = shift;
      var roomChanged = room !== KB.room, shiftChanged = shift !== KB.shift;
      if (!roomChanged && !shiftChanged) return;
      var pinned = !followingKeyboard && Se();
      var rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      row.style.transition = anim && !rm ? "bottom 250ms cubic-bezier(.32,.72,0,1)" : "none";
      // Keep visual-viewport pan in the real layout inset, not a transform
      // on the focused textarea's ancestor. iOS may paint the native caret
      // separately from a translated fixed layer.
      var bottom = Math.max(KB.rest + room, -40) - (room - shift);
      row.style.bottom = bottom === KB.rest ? "" : bottom + "px";
      if (roomChanged) {
        KB.room = room;
        list.style.transition = "none";
        // The fixed history viewport owns clearance once it is mounted; no
        // need to invalidate padding on every frame of the native keyboard.
        if (!followingKeyboard || !mpKeyboardHistory || !room) list.style.setProperty("--kb-shift", room + "px");
      }
      KB.shift = shift;
      // During iOS dismissal, scrolling the root while WebKit is still
      // panning can pin the app at the keyboard's old position.
      if (pinned) {
        if (!shift && iosAccessory && dockHold) dockPin = true;
        else if (!replyFocusTimer) mpChatScroll(mpChatScrollRoot().scrollHeight);
      }
      if (roomChanged && !followingKeyboard) window.MPDock?.kb?.();
      qe();
    }
    function chatKeyboardPan(offset) {
      if (offset === (KB.pan || 0)) return;
      KB.pan = offset;
      // Only the header needs pan compensation. Updating #chat would
      // invalidate inherited style across the entire conversation.
      var header=c.querySelector(c.classList.contains("dmx-thread") ? ".dmx-pane > .dmx-head" : ".dmx-room-nav");
      if (!offset || KB.panHeader!==header) KB.panHeader?.style.removeProperty("--chat-keyboard-pan");
      KB.panHeader=header;
      if (offset) header?.style.setProperty("--chat-keyboard-pan", offset + "px");
      qe();
    }
    /* iOS can pan the visual viewport independently of page scroll. Follow its
       edge on the next paint, not with a second composer animation. Settle
       the opening scroll and the parked Reply field only after the keyboard. */
    function i() {
      r ||
        (r = requestAnimationFrame(function () {
          r = 0;
          if (keyboardRestCandidate) return;
          var inChat = composerVisible() && c.matches(".dmx-thread,.dmx-room");
          var focused = composerFocused();
          var gap = keyboardGap();
          // Let WebKit accept the trusted focus before touching transcript layout.
          // If the first viewport change wins the race, that same frame stages it.
          var preflight = keyboardNeedsPreflight && focused;
          keyboardNeedsPreflight = false;
          if (preflight && gap <= 12 && prepareKeyboardOpening()) return;
          var tracking = iosAccessory && vv?.scale === 1 && inChat &&
            ((focused && (gap > 12 || mpKeyboardHistory)) || (keyboardDismiss && !!mpKeyboardHistory));
          var geometry = kbMeasure(tracking, gap), w = geometry.shift;
          clearTimeout(KB.t);
          var settlingReply = replyFocusTimer && vv && replyFocusHeight - vv.height > 90;
          if (tracking) {
            if (gap <= 8 && Math.abs(vv.offsetTop || 0) <= 2 && Math.abs(geometry.pan || 0) <= 2) {
              if (keyboardOpening) return; // A preflight may precede iOS's first keyboard event.
              finishKeyboardMotion(true);
              return;
            }
            holdChatDock();
            chatKeyboardPan(geometry.pan);
            kbApply(w, false, true, geometry.room);
            if (geometry.origin != null) {
              var header = c.querySelector(c.classList.contains("dmx-thread") ? ".dmx-pane > .dmx-head" : ".dmx-room-nav");
              mpKeyboardScrollLayout(header, geometry.origin, geometry.visibleTop, kbRow(), KB.pinOpening, KB.openMark);
              if (focused && gap > 110) settleOpeningCaret();
            }
            if (focused && (settlingReply || KB.pinOpening)) KB.t = setTimeout(function () {
              if (document.activeElement !== a) return;
              if (KB.pinOpening) {
                KB.pinOpening = false;
                // Touch, keyboard and assistive scrolling all move the
                // transcript. Never let a deferred keyboard-open pin undo it.
                if (!replyFocusTimer && (!mpKeyboardHistory || mpKeyboardStillFollows(mpKeyboardHistory) || Se())) Ae(true);
              }
              if (settlingReply) restoreReplyInput();
              qe();
            }, 180);
            return;
          }
          chatKeyboardPan(0);
          if (w === KB.shift && KB.room === w && !settlingReply) return;
          KB.t = setTimeout(function () {
            if (kbMeasure().shift !== w) { i(); return; }
            kbApply(w, !settlingReply);
            if (settlingReply) restoreReplyInput();
          }, 120);
        }));
    }
    function l() {
      // Never reinterpret a submit for a stale form as a send to its replacement.
      if (getComposerLane() !== composerLane) { switchComposerLane(); return; }
      if (!composerVisible() || window.MPDM?.isReturning?.()) return;
      const draft=a.value, commands=window.MPChatCommands;
      const isGrim=!!window.MPDM?.isGrim?.(), allowAsk=!isGrim&&!composerLane.startsWith("whisper:");
      const command=commands?.parse(draft,{ask:allowAsk,disappearing:!isGrim});
      // Never fall through to plain chat while the command module is missing.
      if(!command&&(/^\s*\+/.test(draft)||(!isGrim&&/^\s*>/.test(draft))||(allowAsk&&/^\s*\//.test(draft)))){y("Chat commands are unavailable right now.");return;}
      const e=(window.MPChatEmoji?.encode(command?.text??draft) ?? command?.text ?? draft).trim();
      if(command?.action==="music"){
        const query=command.text, target=mpShareTarget(true);
        if(!commandLane()||!target){y("Music isn’t available in this chat.");return;}
        if(!query){y("Type a song after +.");return;}
        if(H.length||mpReplyDraft){y("Remove attachments or the reply before sharing music.");return;}
        const given=mpMusicRef(query);
        if(!given&&query.length>160){y("Shorten the song and artist name.");return;}
        const generation=composerEpoch, lane=composerLane;
        const musicAttempt=musicAttempts.get(lane);
        if(musicAttempt?.pending)return;
        const live=()=>a.isConnected&&composerVisible()&&composerEpoch===generation&&composerLane===lane&&d===target.token;
        const key=JSON.stringify([generation,lane,query]);
        const attempt=musicAttempt?.key===key ? musicAttempt : {key,cid:crypto.randomUUID(),ref:null,pending:false};
        musicAttempts.set(lane,attempt);attempt.pending=true;
        Promise.resolve().then(async ()=>{
          if(!attempt.ref){
            if(given)attempt.ref=given;
            else {
              // Send exactly the song the live preview pill matched for this query.
              const previewed=musicPreviewCache.get(query.toLowerCase());
              if(previewed?.ref)attempt.ref=previewed.ref;
              else{
              const tracks=await mpMusicSearch(query,AbortSignal.timeout(7000));
              if(!live()||a.value!==draft)return;
              const track=tracks.find(item=>mpMusicRef(item.trackViewUrl));
              if(!track){y("No Apple Music match. Try the song and artist.");return;}
              const ref=mpMusicRef(track.trackViewUrl);
              mpMusicRemember(ref,mpNPOut(track));
              attempt.ref=ref;
              }
            }
          }
          if(!live()||a.value!==draft)return;
          const sent=await mpSendPickedShare(target,attempt.ref.url,attempt.cid);
          if(sent===false)return;
          if(musicAttempts.get(lane)===attempt)musicAttempts.delete(lane);
          if(live()&&a.value===draft){window.MPChatEmoji?.close();a.value="";grow();}
        }).catch(()=>{if(live()&&a.value===draft)y("Couldn’t send the Apple Music card. Try again.");})
          .finally(()=>{
            attempt.pending=false;
            if(!live()&&musicAttempts.get(lane)===attempt)musicAttempts.delete(lane);
          });
        return;
      }
      if(command?.action==="askGrim"){
        const lane=commandLane(), id=lane==="globe"?null:composerLane.slice(3), token=d, generation=composerEpoch;
        if(!lane||!token||!s?.username){y("Grim isn’t available in this chat.");return;}
        if(!e){y("Type a question after /.");return;}
        if(e.length>500){y("Shorten your question to 500 characters.");return;}
        if(H.length||mpReplyDraft){y("Remove attachments or the reply before asking Grim.");return;}
        const live=()=>a.isConnected&&composerVisible()&&composerEpoch===generation&&d===token;
        const accepted=()=>{if(live()&&a.value===draft){window.MPChatEmoji?.close();a.value="";grow();}};
        mpAskGrimStart({commands,lane,id,token,text:e,user:s.username,accepted,notice:msg=>{if(live())y(msg);}});
        return;
      }
      if(command?.action==="disappearing"){
        const lane=commandLane();
        if(!lane||!s?.username||!d){y("Disappearing messages aren’t available here.");return;}
        if(!e){y("Type a message after >.");return;}
        if(H.length||mpReplyDraft){y("Disappearing messages can’t include attachments or replies.");return;}
        if(e.length>500){y("Shorten the message to fit its custom emoji.");return;}
        if(commandPending.has(composerLane))return;
        const generation=composerEpoch, token=d, startedLane=composerLane;
        const threadId=startedLane.startsWith("dm:")?startedLane.slice(3):null;
        const canSend=()=>a.isConnected&&composerVisible()&&composerEpoch===generation&&d===token;
        const clear=()=>{if(canSend()&&a.value===draft){window.MPChatEmoji?.close();a.value="";grow();}};
        const pending={};
        commandPending.set(startedLane,pending);
        commands.send({lane,id:threadId,text:e,token,api:commandApi,canSend}).then(row=>{
          if(d!==token||(threadId&&window.MPDM?.isRevoked?.(threadId)))return;
          const message=threadId?mpScopedDMMessage(threadId,row):row;
          if(!message)return;
          if(threadId)document.dispatchEvent(new CustomEvent("mp-dm",{detail:{t:"dm_msg",threadId,m:message}}));
          if(!threadId||window.MPDM?.target?.()===threadId)Fe(message);
          clear();
        }).catch(error=>{if(canSend())y(/^(?:Disappearing|Chat changed|Too many)/.test(error.message)?error.message:"Disappearing message delivery unconfirmed. Try again.");})
          .finally(()=>{if(commandPending.get(startedLane)===pending)commandPending.delete(startedLane);});
        return;
      }
      if(isGrim){
        const replyId=mpReplyDraft, generation=composerEpoch;
        const stillHere=()=>generation===composerEpoch && composerLane==="grim" && getComposerLane()==="grim" && a.isConnected;
        window.MPGrimDM?.send?.(a,()=>{
          if (!stillHere() || a.value!==draft) return;
          window.MPChatEmoji?.close();setComposerReply(null);a.value="";grow();
        },text=>{if(stillHere()&&!a.value){a.value=text;setComposerReply(replyId);grow();}}, {message:e,replyId});
        return;
      }
      var dmT = composerLane.startsWith("dm:") ? composerLane.slice(3) : null,
        to = composerLane.startsWith("whisper:") ? composerLane.slice(8) : null;
      if(!s?.username||!d||composerLane==="inbox"||(dmT&&!/^[a-z0-9-]{6,40}$/.test(dmT)))return;
      if (H.some(function (e) { return e.uploading; })) return;
      if(e.length>500){a.setCustomValidity("Shorten the message to fit its custom emoji.");a.reportValidity();return;}
      if (e || h) {
        window.MPChatEmoji?.close();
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
            // Private conversations must never publish music to the public profile.
            if(!t && !dmT && !to)mpListenFromText(String(e).trim());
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
                if(!We[n]||!sameAccount()||attempt!==generation||(dmT&&window.MPDM?.isRevoked?.(dmT)))return;
                if(!j||!j.ok||!j.message){failed(j?.error ? j.error+" · Tap to retry" : undefined);return;}
                busy=false;
                var msg=Object.assign({},j.message,{cid:j.message.cid||n});
                if(dmT){
                  msg=mpScopedDMMessage(dmT,msg);
                  if(!msg){failed("Delivery unconfirmed · Tap to retry");return;}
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
    var keyboardCloseTimer=0, keyboardDismiss=0, keyboardOpening=0, keyboardNeedsPreflight=false, keepKeyboardUntil=0, lastSendPointer=-Infinity;
    function ownsKeyboardMotion() {
      return iosAccessory && vv?.scale === 1 && composerVisible() && c.matches(".dmx-thread,.dmx-room");
    }
    var openingCaret = null;
    function hideOpeningCaret() {
      if (openingCaret || !ownsKeyboardMotion() || keyboardGap() > 12) return;
      // iOS can draw the native caret at the resting field origin for a
      // frame after the keyboard covers it. Keep the field and selection.
      openingCaret = {
        value: a.style.getPropertyValue("caret-color"),
        priority: a.style.getPropertyPriority("caret-color"),
        timer: setTimeout(showOpeningCaret, 640)
      };
      a.style.setProperty("caret-color", "transparent");
    }
    function showOpeningCaret() {
      var saved = openingCaret;
      if (!saved) return;
      openingCaret = null;
      clearTimeout(saved.timer);
      if (saved.value) a.style.setProperty("caret-color", saved.value, saved.priority);
      else a.style.removeProperty("caret-color");
    }
    function settleOpeningCaret() {
      if (!openingCaret) return;
      clearTimeout(openingCaret.timer);
      openingCaret.timer = setTimeout(showOpeningCaret, 110);
    }
    function cancelKeyboardOpening() {
      clearTimeout(keyboardOpening);
      keyboardOpening=0;
    }
    function prepareKeyboardOpening() {
      if (!ownsKeyboardMotion() || mpKeyboardHistory || keyboardGap() > 12) return;
      // Stage the transcript on the first paint after native focus.
      const geometry=kbMeasure(true,0), row=kbRow();
      const header=c.querySelector(c.classList.contains("dmx-thread") ? ".dmx-pane > .dmx-head" : ".dmx-room-nav");
      if (!row || geometry.origin == null) return;
      holdChatDock();
      chatKeyboardPan(geometry.pan);
      kbApply(geometry.shift,false,true,geometry.room);
      mpKeyboardScrollLayout(header,geometry.origin,geometry.visibleTop,row,KB.pinOpening,KB.openMark);
      if (mpKeyboardHistory) keyboardOpening=setTimeout(function () {
        keyboardOpening=0;
        if (keyboardGap() <= 12) finishKeyboardMotion(composerVisible());
      },640); // Hardware keyboard or a focus that did not raise the keyboard.
      return !!mpKeyboardHistory;
    }
    function keyboardGap() {
      return vv ? Math.max(0, (KB.max || vv.height) - Math.min(vv.height, window.innerHeight)) : 0;
    }
    var topBarKeyboardPeak=0, topBarKeyboardGap=0, topBarSettle=0;
    function keyboardTopBar(retracting) {
      clearTimeout(topBarSettle);
      topBarSettle=0;
      c.classList.toggle("is-keyboard-retracting",retracting);
    }
    function holdKeyboardDismiss() {
      var edge = Math.round(vv.height) + ":" + Math.round(vv.offsetTop || 0);
      if (keyboardDismiss && edge === KB.dismissEdge) return;
      KB.dismissEdge = edge;
      clearTimeout(keyboardDismiss);
      // A quiet watchdog for missing native events, not a deadline for the
      // actual animation; keep observing while the keyboard is still moving.
      function recoverIfIdle() {
        // If a native frame is queued but WebKit has not let it paint, the
        // viewport is not idle. Do not unlock the page ahead of that frame.
        if (r && !document.hidden && composerVisible()) {
          keyboardDismiss = setTimeout(recoverIfIdle, 1250);
          return;
        }
        finishKeyboardMotion(composerVisible());
      }
      keyboardDismiss = setTimeout(recoverIfIdle, 1250);
    }
    function finishKeyboardMotion(restore) {
      cancelKeyboardOpening();
      showOpeningCaret();
      restoreReplyInput();
      clearTimeout(keyboardDismiss);
      keyboardDismiss = 0;
      chatKeyboardPan(0);
      kbApply(0, false, true);
      mpKeyboardScrollClose(restore);
      topBarKeyboardPeak=topBarKeyboardGap=0;
      keyboardTopBar(false);
      if (composerFocused() && !KB.seen) {
        dockPin = dockHold = false;
        html.classList.remove("mp-chat-keyboard-transit");
      } else {
        settleChatDock();
      }
      qe();
    }
    var vv = window.visualViewport, dockSettleTimer = 0, dockHold = false, dockPin = false, dockClosingAt = 0, dockRestSamples = 0, chatPanel = a.closest("#journal");
    var iosAccessory = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var html = document.documentElement, replyFocusTimer = 0, replyFocusHeight = 0;
    function restoreReplyInput() {
      clearTimeout(replyFocusTimer);
      replyFocusTimer = replyFocusHeight = 0;
    }
    // WebKit draws its insertion point independently of opacity and CSS
    // transforms. Never move a focused control away from its visible pill.
    function focusReplyInput(direct = false) {
      if (document.activeElement === a || a.disabled) return;
      if (!direct && iosAccessory && vv) {
        replyFocusHeight = vv.height;
        replyFocusTimer = setTimeout(restoreReplyInput, 640);
      }
      a.focus({preventScroll:true});
      if (document.activeElement !== a) restoreReplyInput();
    }
    // Preserve native selection for drafts, presses and drags.
    var composerTap=null;
    a.addEventListener("touchstart",function (e) {
      KB.touchPosition = ownsKeyboardMotion() && !composerFocused() ?
        {time:performance.now(), mark:mpCaptureTranscriptPosition()} : null;
      composerTap=ownsKeyboardMotion() && !composerFocused() && !a.value && e.touches.length===1 ?
        {x:e.touches[0].clientX,y:e.touches[0].clientY,at:performance.now()} : null;
    },{passive:true});
    a.addEventListener("touchmove",function (e) {
      if(composerTap && (e.touches.length!==1 || Math.hypot(e.touches[0].clientX-composerTap.x,e.touches[0].clientY-composerTap.y)>8)) composerTap=KB.touchPosition=null;
    },{passive:true});
    a.addEventListener("touchcancel",function(){composerTap=null;},{passive:true});
    function shortComposerTap() {
      return composerTap && performance.now()-composerTap.at<460 && !a.value && ownsKeyboardMotion();
    }
    a.addEventListener("touchend",function(e){
      if(!e.isTrusted || !e.cancelable || composerFocused() || !shortComposerTap())return;
      composerTap=null;
      // Keep focus in the trusted tap. If the platform declines, allow its
      // normal default instead of swallowing the keyboard request.
      hideOpeningCaret();
      focusReplyInput(true);
      if(composerFocused())e.preventDefault();
      else showOpeningCaret();
    },{passive:false});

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
        qe();
        topBarKeyboardPeak=topBarKeyboardGap=0;
        keyboardTopBar(false);
      }, dockRestSamples ? 32 : 90);
    }
    function releaseHiddenComposer() {
      if (!composerVisible()) { commandKeyboardChanged(false); cancelKeyboardOpening(); keyboardTopBar(false); }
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
      if (rememberKeyboardFrame() || !KB.seen || keyboardGap() > 75) return;
      var grace = keepKeyboardUntil - performance.now();
      if (grace > 0) { keyboardCloseTimer = setTimeout(settleKeyboardClose, grace + 30); return; }
      KB.seen = 0;
      // Only change focus after a real close. WebKit can keep the field and
      // the accessory controls active for the last 40–90px of retraction.
      if (iosAccessory) holdChatDock();
      a.blur();
    }
    var keyboardRestCandidate = 0;
    function cancelKeyboardRestCandidate() {
      clearTimeout(keyboardRestCandidate);
      keyboardRestCandidate = 0;
    }
    function keyboardFrame(confirmedRest) {
      releaseHiddenComposer();
      var open = rememberKeyboardFrame();
      var depth = keyboardGap();
      if (confirmedRest !== true && ownsKeyboardMotion() && composerFocused() && KB.seen &&
          depth <= 8 && topBarKeyboardGap > 110) {
        // A focused, fully open keyboard can briefly report the full viewport
        // during a system interruption. Do not collapse history or blur on
        // that single step. Real progressive dismissal already has samples
        // between the open and resting edges and does not take this path.
        if (!keyboardRestCandidate) keyboardRestCandidate = setTimeout(function () {
          keyboardRestCandidate = 0;
          keyboardFrame(true);
        }, 200);
        return;
      }
      cancelKeyboardRestCandidate();
      commandKeyboardChanged(open&&composerFocused()&&composerVisible());
      if (iosAccessory && vv?.scale === 1 && composerVisible() && c.matches(".dmx-thread,.dmx-room")) {
        if (depth > 12) cancelKeyboardOpening();
        // Native Done and blur enter the same soft, visible retraction state.
        if (composerFocused() && topBarKeyboardPeak > 110 && topBarKeyboardPeak - depth > 20)
          keyboardTopBar(true);
        if (composerFocused() && depth > topBarKeyboardGap + 24 && c.classList.contains("is-keyboard-retracting")) {
          topBarKeyboardPeak=0;
          keyboardTopBar(false);
        }
        if (composerFocused()) {
          topBarKeyboardPeak=Math.max(topBarKeyboardPeak,depth);
          // iOS can switch to a shorter keyboard without dismissing it.
          // Restore the header when that focused keyboard is stable again.
          if (depth > 110 && c.classList.contains("is-keyboard-retracting")) {
            topBarSettle=setTimeout(function () {
              if (!composerFocused() || !composerVisible() || keyboardGap() <= 110) return;
              topBarKeyboardPeak=topBarKeyboardGap=keyboardGap();
              keyboardTopBar(false);
            }, 360);
          }
        }
        topBarKeyboardGap=depth;
      }
      if (!a.isConnected || document.activeElement !== a) {
        cancelKeyboardClose();
        if (keyboardDismiss) {
          holdKeyboardDismiss();
          i();
        } else settleChatDock();
        return;
      }
      clearTimeout(dockSettleTimer);
      dockSettleTimer = 0;
      dockClosingAt = dockRestSamples = 0;
      if (iosAccessory && open) {
        if (composerVisible()) holdChatDock();
        KB.seen = 1;
        cancelKeyboardClose();
      } else if (KB.seen && keyboardGap() <= 75) {
        // WebKit can leave just the accessory strip. Release stale focus
        // only after a quiet interval, shorter once the full edge is back.
        cancelKeyboardClose();
        keyboardCloseTimer = setTimeout(settleKeyboardClose, keyboardGap() <= 8 ? 90 : 550);
      } else {
        cancelKeyboardClose();
      }
      i();
    }
    rememberKeyboardFrame();
    a.addEventListener("focus", function () {
      hideOpeningCaret();
      topBarKeyboardPeak=topBarKeyboardGap=0;
      keyboardTopBar(false);
      clearTimeout(keyboardDismiss); keyboardDismiss = 0;
      const tap=KB.touchPosition;
      KB.touchPosition=null;
      KB.openMark=iosAccessory && tap && performance.now()-tap.time<460 ? tap.mark : null;
      KB.pinOpening = iosAccessory && (KB.openMark ? !!KB.openMark.follow : Se());
      composerTap=null;
      keyboardNeedsPreflight = ownsKeyboardMotion();
      keyboardFrame();
    });
    a.addEventListener("blur", function () {
      showOpeningCaret();
      cancelKeyboardRestCandidate();
      commandKeyboardChanged(false);
      KB.openMark=null;
      keyboardNeedsPreflight = false;
      cancelKeyboardOpening();
      restoreReplyInput(); KB.seen = 0; KB.pinOpening = false;
      clearTimeout(KB.t); cancelKeyboardClose();
      if (iosAccessory && mpKeyboardHistory && composerVisible()) {
        // Focus can leave before the keyboard starts retracting. Do not
        // unlock the root or jump the message bar in the middle of that slide.
        if (keyboardGap() > 12 || Math.abs(vv.offsetTop || 0) > 2) keyboardTopBar(true);
        holdKeyboardDismiss();
        i();
      } else {
        keyboardTopBar(false);
        chatKeyboardPan(0); kbApply(0, !0);
        mpKeyboardScrollClose(composerVisible());
        settleChatDock();
      }
    });
    if (mpComposerViewport) mpComposerViewport.abort();
    mpComposerViewport = new AbortController();
    observeTranscript(Le(), mpComposerViewport.signal);
    function releaseDockPin(event) {
      dockPin = false; KB.pinOpening = false; KB.openMark=null;
      if (event.target?.nodeType && mpKeyboardHistory?.list.contains(event.target)) {
        mpKeyboardHistory.follow = Se();
      }
    }
    ["touchmove", "wheel"].forEach(function (type) {
      window.addEventListener(type, releaseDockPin, {passive:true, signal:mpComposerViewport.signal});
    });
    var kbWatch = {passive:true,signal:mpComposerViewport.signal};
    var composerVisibilityObserver = new MutationObserver(releaseHiddenComposer);
    var keyboardResize = window.ResizeObserver && new ResizeObserver(function () { if(mpKeyboardHistory) i(); });
    keyboardResize && keyboardResize.observe(kbRow());
    if (chatPanel) composerVisibilityObserver.observe(chatPanel, {attributes:true,attributeFilter:["class"]});
    composerVisibilityObserver.observe(c, {attributes:true,attributeFilter:["class"]});
    const mobileChat = matchMedia("(max-width: 767px), (pointer: coarse)");
    let surfaceFrame = 0;
    function syncSurface() {
      const active = composerVisible() && c.matches(".dmx-room,.dmx-thread");
      if (!active || !mobileChat.matches) {
        if (!mpKeyboardHistory || !active) mpReleaseSurface();
        return;
      }
      if (mpKeyboardHistory || vv?.scale > 1) return;
      const header = c.querySelector(c.classList.contains("dmx-thread") ? ".dmx-pane > .dmx-head" : ".dmx-room-nav");
      const origin = fixedOrigin.getBoundingClientRect().top;
      mpKeyboardScrollLayout(header,origin,vv?.offsetTop || 0,kbRow(),true,null,true);
      if (mpSurface) mpSurface.rest = syncSurface;
    }
    function scheduleSurface() {
      if (surfaceFrame) return;
      surfaceFrame = requestAnimationFrame(() => { surfaceFrame = 0; syncSurface(); });
    }
    const surfaceObserver = new MutationObserver(scheduleSurface);
    for (const node of [chatPanel,c]) if (node) surfaceObserver.observe(node,{attributes:true,attributeFilter:["class"]});
    const barObserver = window.ResizeObserver && new ResizeObserver(scheduleSurface);
    barObserver?.observe(kbRow());
    window.addEventListener("resize",scheduleSurface,kbWatch);
    window.addEventListener("pageshow",scheduleSurface,kbWatch);
    vv?.addEventListener("resize",scheduleSurface,kbWatch);
    document.addEventListener("mp-chat-view-change", () => {
      if (!composerVisible()) mpReleaseSurface();
      scheduleSurface();
    },kbWatch);
    scheduleSurface();
    kbWatch.signal.addEventListener("abort", () => {
      surfaceObserver.disconnect();
      barObserver?.disconnect();
      cancelAnimationFrame(surfaceFrame);
    },{once:true});
    kbWatch.signal.addEventListener("abort", function () {
      showOpeningCaret();
      composerVisibilityObserver.disconnect();
      commandKeyboardChanged(false);
      keyboardResize && keyboardResize.disconnect();
      mpKeyboardScrollClose(false);
      fixedOrigin.remove();
      chatKeyboardPan(0);
      restoreReplyInput();
      keyboardTopBar(false);
      clearTimeout(dockSettleTimer);
      clearTimeout(keyboardDismiss);
      cancelKeyboardOpening();
      cancelAnimationFrame(r);
      clearTimeout(KB.t);
      cancelKeyboardRestCandidate();
      cancelKeyboardClose();
      html.classList.remove("mp-chat-keyboard-transit");
    }, {once:true});
    window.addEventListener("resize", keyboardFrame, kbWatch);
    if (vv) {
      vv.addEventListener("resize", keyboardFrame, kbWatch);
      vv.addEventListener("scroll", function () {
        if (composerFocused() || KB.shift || html.classList.contains("mp-chat-keyboard-transit")) keyboardFrame();
      }, kbWatch);
    }
    i();
    window.addEventListener("pageshow", keyboardFrame, kbWatch);
    // Safari can resume with new viewport geometry but no resize notification.
    // Keep a live composer/history attached to the real viewport when visible.
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && composerVisible() && (composerFocused() || mpKeyboardHistory || KB.shift)) keyboardFrame();
    }, kbWatch);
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
      let pressedEpoch=null;
      sendBtn.addEventListener("pointerdown",e=>{
        pressedEpoch=composerEpoch;
        keepFocus(e);
      });
      sendBtn.addEventListener("click",e=>{
        const changed=pressedEpoch!==null && pressedEpoch!==composerEpoch;
        pressedEpoch=null;
        if(changed && e.detail>0){e.preventDefault();e.stopImmediatePropagation();}
      },true);
      sendBtn.addEventListener("mousedown",keepFocus);
      if (iosAccessory) {
        // WebKit can drop the compatibility click when the composer changes
        // height during a tap. Replace only a trusted, stationary touch with
        // one activation of the same submit button. Never submit a drag.
        let press=null;
        sendBtn.addEventListener("touchstart",e=>{
          press=e.isTrusted && e.touches.length===1 && !sendBtn.disabled ?
            {touch:e.touches[0],time:performance.now(),epoch:composerEpoch} : null;
        },{passive:true});
        function samePress(t){
          return press && t && t.identifier===press.touch.identifier &&
            Math.hypot(t.clientX-press.touch.clientX,t.clientY-press.touch.clientY)<10;
        }
        sendBtn.addEventListener("touchmove",e=>{
          if(e.touches.length!==1 || !samePress(e.touches[0])) press=null;
        },{passive:true});
        sendBtn.addEventListener("touchcancel",()=>{press=null;},{passive:true});
        sendBtn.addEventListener("touchend",e=>{
          if (press && press.epoch!==composerEpoch) {
            press=null;
            if(e.cancelable)e.preventDefault();
            return;
          }
          const t=e.changedTouches[0], activate=samePress(t) && performance.now()-press.time<500 &&
            !e.touches.length;
          press=null;
          if(!activate || !e.isTrusted || !e.cancelable || e.defaultPrevented || sendBtn.disabled) return;
          if(!sendBtn.contains(document.elementFromPoint(t.clientX,t.clientY))) return;
          e.preventDefault();
          sendBtn.click();
        },{passive:false});
      }
    }
    mpPushReconcile();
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
    function setComposerReply(id, preserveScroll = false) {
      const target = mpChatReplyTarget(id, composerLane==="grim" ? "grim:assistant" : composerLane.startsWith("dm:") ? composerLane.slice(3) : null);
      const parent = (composerLane==="grim" || composerLane==="globe" || composerLane.startsWith("dm:")) ? target : null;
      const changingHeight = !!parent !== !!mpReplyDraft;
      const root = mpChatScrollRoot();
      // At the newest message, iOS can leave a little distance between the
      // displayed conversation and the document bottom. Give that position
      // enough room for the quote, without pulling someone out of history.
      const pin = !preserveScroll && changingHeight && Te() && (Se() || (parent &&
        root.scrollHeight - root.clientHeight - root.scrollTop <= 64));
      mpReplyDraft = parent ? id : null; replyTray.hidden = !parent;
      if(parent){
        replyTray.querySelector("strong").textContent = "Replying to " + (mpName(parent.user) || "@"+parent.user);
        replyTray.querySelector("small").textContent = mpReplyText(parent);
      } else {
        replyTray.querySelector("strong").textContent = replyTray.querySelector("small").textContent = "";
      }
      if(pin) Ae(true);
      else if(changingHeight) qe();
    }
    document.addEventListener("mp-chat-compose-reply",function(ev) {
      if(!a.isConnected||(!mpChatReplyEnabled&&!window.MPDM?.isGrim?.()))return;
      var detail = ev.detail;
      switchComposerLane(); setComposerReply(typeof detail === "string" ? detail : detail?.id);
      if(mpReplyDraft && detail?.focus) focusReplyInput();
    },{signal:mpComposerViewport.signal});
    window.addEventListener("mp-hidden-change",()=>{if(mpReplyDraft)setComposerReply(mpReplyDraft);},{signal:mpComposerViewport.signal});
    a.addEventListener("keydown",function(ev){
      if(ev.key==="Escape"&&mpReplyDraft&&!ev.defaultPrevented){ev.preventDefault();setComposerReply(null);}
    });
    document.addEventListener("mp-chat-reply-removed",function(ev){
      if(mpReplyDraft===ev.detail)setComposerReply(null);
      // A removed parent must not return with an inactive conversation draft.
      for (const [lane,draft] of composerDrafts) {
        if (draft.replyId !== ev.detail) continue;
        if (!draft.text && !draft.media.length) composerDrafts.delete(lane);
        else draft.replyId = null;
      }
    },{signal:mpComposerViewport.signal});
    function getComposerLane() {
      if(window.MPDM?.isGrim?.())return "grim";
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
      var replyId = mpReplyDraft;
      if (replyId) setComposerReply(null, true);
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
      if (a.value || ready.length || replyId) {
        composerDrafts.delete(composerLane);
        composerDrafts.set(composerLane, {text:a.value, media:ready, selected:attachSelected, replyId});
        if (composerDrafts.size > 20) {
          var first = composerDrafts.keys().next().value;
          composerDrafts.get(first).media.forEach(releasePreview);
          composerDrafts.delete(first);
        }
      }
      var next = composerDrafts.get(to);
      composerDrafts.delete(to);
      if (!musicAttempts.get(composerLane)?.pending) musicAttempts.delete(composerLane);
      composerLane = to;
      composerEpoch++;
      commandKeyboardChanged(false);
      commandKeyboardChanged(rememberKeyboardFrame()&&composerFocused()&&composerVisible());
      a.value = next?.text || "";
      H = next?.media || [];
      // An empty-to-empty lane has no draft geometry or attachment tray to rebuild.
      // Navigation already animates the whole composer. Set its next height
      // before that handoff instead of running an independent resize tween.
      if (hadText || a.value) grow(true);
      attachDragReset();
      attachMotion?.cancel();
      clearTimeout(attachError); attachStatus.hidden = true; attachStatus.textContent = "";
      attachSelected = next?.selected || null; attachIndex = 0;
      if (hadAttachments || H.length || !v.hidden) b(true);
      // Revalidate the stored ID in the new lane, and leave scroll placement
      // to chat navigation rather than jumping there from the quote tray.
      if (next?.replyId) setComposerReply(next.replyId, true);
      a.dispatchEvent(new Event("mp-chat-draft-restored"));
    }
    document.addEventListener("mp-chat-view-change", switchComposerLane, {signal:mpComposerViewport.signal});
    document.addEventListener("mp-chat-recipient-change", switchComposerLane, {signal:mpComposerViewport.signal});
    document.addEventListener("mp-chat-dm-forgotten", function (event) {
      var lane="dm:"+event.detail, stale=composerDrafts.get(lane);
      stale?.media.forEach(releasePreview);
      composerDrafts.delete(lane);
      musicAttempts.delete(lane);
      commandPending.delete(lane);
      if (composerLane!==lane) return;
      // Another device can clear the DM while this composer is still live.
      // Invalidate in-flight pickers and never re-save its draft on Back.
      composerEpoch++;
      setComposerReply(null,true);
      if(mpGpDraft)mpGpClearPreview({instant:true});
      H.forEach(releasePreview);
      H=[]; attachSelected=null; attachIndex=0;
      attachDragReset(); attachMotion?.cancel();
      a.value=""; grow(true); b(true);
      a.dispatchEvent(new Event("mp-chat-draft-restored"));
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
          n?.style.setProperty("--tray-h", t + "px");
          v.parentElement?.style.setProperty("--tray-row-h", Math.max(0,t-8) + "px");
          e = t;
          if (a) Ae(true);
          else if (Te()) qe();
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
    var attachDeck = document.createElement("div"), attachRail = document.createElement("span");
    var attachRailThumb = document.createElement("i"), attachActions = document.createElement("div");
    var attachRemove = document.createElement("button"), attachStatus = document.createElement("span");
    var attachCards = new Map(), attachIndex = 0, attachSelected = null, attachDrag = null;
    var attachError = 0, attachClose = null, attachMotion = null;
    var attachRM = matchMedia("(prefers-reduced-motion: reduce)");
    var attachEase = "cubic-bezier(.22,.72,.24,1)";
    attachDeck.className = "chat-attach-deck"; attachDeck.tabIndex = 0; attachDeck.hidden = true;
    attachDeck.setAttribute("role", "group");
    attachRail.className = "chat-attach-rail"; attachRail.setAttribute("aria-hidden", "true");
    attachRail.appendChild(attachRailThumb);
    attachActions.className = "chat-attach-actions";
    attachRemove.className = "chat-attach-x"; attachRemove.type = "button";
    attachRemove.setAttribute("aria-label", "Remove attachment");
    attachRemove.innerHTML = '<span class="chat-attach-x-face"><svg viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg></span>';
    attachStatus.className = "chat-attach-err"; attachStatus.setAttribute("role", "status"); attachStatus.hidden = true;
    attachActions.append(attachRemove, attachRail); v.append(attachDeck, attachStatus);
    function attachAnimate(el, keyframes, duration) {
      if (attachRM.matches || !el.animate) return null;
      return el.animate(keyframes, {duration, easing:attachEase});
    }
    function attachHoldFocus(e) {
      if (document.activeElement === a && e.cancelable) e.preventDefault();
    }
    attachRemove.addEventListener("pointerdown", attachHoldFocus);
    attachRemove.addEventListener("mousedown", attachHoldFocus);
    attachRemove.addEventListener("click", function (ev) {
      ev.preventDefault();
      if (!H.includes(attachSelected)) return;
      var file = attachSelected;
      H = H.filter(t=>t !== file);
      attachSelected = null;
      b();
      releasePreview(file);
    });
    function attachStep(by) {
      var next = attachIndex + by;
      if (!H[next]) return false;
      attachSelected = H[next]; b(false, by);
      return true;
    }
    attachDeck.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      if (attachStep(ev.key === "ArrowRight" ? 1 : -1)) ev.preventDefault();
    });
    function attachDragReset() {
      var drag = attachDrag;
      attachDrag = null;
      if (!drag) return;
      if (drag.card.hasPointerCapture?.(drag.id)) drag.card.releasePointerCapture(drag.id);
      drag.card.classList.remove("is-dragging");
      drag.card.style.removeProperty("--attach-drag");
    }
    attachDeck.addEventListener("pointerdown", function (ev) {
      if (H.length < 2 || ev.button !== 0 || ev.isPrimary === false || ev.target.closest("button")) return;
      var card = ev.target.closest(".chat-attach-card[data-depth='0']");
      if (!card) return;
      attachHoldFocus(ev);
      attachDragReset();
      attachDrag = {card,id:ev.pointerId,x:ev.clientX,y:ev.clientY,dx:0,locked:false};
    });
    attachDeck.addEventListener("pointermove", function (ev) {
      var drag = attachDrag;
      if (!drag || ev.pointerId !== drag.id) return;
      var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (!drag.locked) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dy) >= Math.abs(dx)) return attachDragReset();
        drag.locked = true;
        attachMotion?.cancel();
        drag.card.setPointerCapture?.(drag.id);
        drag.card.classList.add("is-dragging");
      }
      drag.dx = dx;
      var atEnd = dx > 0 ? attachIndex === 0 : attachIndex === H.length - 1;
      if (!attachRM.matches) drag.card.style.setProperty("--attach-drag", Math.max(-80,Math.min(80,dx * (atEnd ? .2 : .72)))+"px");
    });
    attachDeck.addEventListener("pointerup", function (ev) {
      var drag = attachDrag;
      if (!drag || ev.pointerId !== drag.id) return;
      var step = drag.locked && Math.abs(drag.dx) >= 34 ? (drag.dx < 0 ? 1 : -1) : 0;
      attachDragReset();
      if (step) attachStep(step);
    });
    attachDeck.addEventListener("pointerleave", function () { if (attachDrag && !attachDrag.locked) attachDragReset(); });
    attachDeck.addEventListener("pointercancel", attachDragReset);
    attachDeck.addEventListener("lostpointercapture", attachDragReset);
    attachDeck.addEventListener("contextmenu", ev=>ev.preventDefault());
    function makeAttachCard(file) {
      var card = document.createElement("div"), isVideo = file.kind === "video";
      card.className = "chat-attach-card";
      var media = document.createElement(isVideo ? "video" : "img");
      media.draggable = false;
      var src = file.preview || (/^[A-Za-z0-9]+$/.test(file.id || "") ? e + "/api/media/" + file.id : "");
      function measured() {
        var size = isVideo ? [media.videoWidth, media.videoHeight] : [media.naturalWidth, media.naturalHeight];
        if (!mpValidPhotoSize(size) || !H.includes(file)) return;
        file.size = size; layoutAttachCard(card,file);
      }
      if (isVideo) {
        media.muted = true; media.playsInline = true; media.preload = "auto"; media.disablePictureInPicture = true;
        media.addEventListener("loadedmetadata", measured, {once:true});
        // Seek within the local file for a still frame; never play the draft.
        if (src) media.src = src + "#t=0.001";
        var play = document.createElement("span");
        play.className = "chat-attach-vid"; play.setAttribute("aria-hidden","true");
        play.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor"><path d="M5 3.6v8.8c0 .6.6.9 1.1.6l6.4-4.4c.4-.3.4-.9 0-1.2L6.1 3c-.5-.3-1.1 0-1.1.6"/></svg>';
        card.append(media,play);
      } else {
        media.alt = ""; media.decoding = "async";
        media.addEventListener("load", measured, {once:true});
        if (src) media.src = src;
        card.appendChild(media);
      }
      var spinner = document.createElement("span"); spinner.className = "lg-spin";
      spinner.setAttribute("role","status"); spinner.setAttribute("aria-label","Uploading");
      card.appendChild(spinner);
      return card;
    }
    function layoutAttachCard(card,file) {
      var size = file.size, ratio = mpValidPhotoSize(size) ? size[0] / size[1] : 1;
      card.style.setProperty("--attach-ratio", ratio);
      card.dataset.ready = String(!!size);
      card.classList.toggle("is-loading", !!file.uploading);
    }
    function discardAttachCards(keep) {
      attachCards.forEach(function (card,file) {
        if (keep.includes(file)) return;
        card.remove(); attachCards.delete(file);
        var video = card.querySelector("video");
        if (video) { video.removeAttribute("src"); video.load(); }
      });
    }
    function b(instant, direction) {
      hSync();
      var old = attachDeck.querySelector(".chat-attach-card[data-depth='0']");
      var from = !instant && direction && !attachRM.matches
        ? attachCards.get(attachSelected)?.getBoundingClientRect() : null;
      if (attachClose) { attachClose.cancel(); attachClose = null; }
      if (!H.length) {
        attachDragReset(); attachSelected = null; attachIndex = 0;
        attachActions.remove();
        var finish = function () {
          attachClose = null; attachDeck.hidden = true; discardAttachCards([]);
          v.hidden = attachStatus.hidden;
        };
        if (!instant && !attachDeck.hidden) {
          attachClose = attachAnimate(attachDeck,[{opacity:1,transform:"none"},{opacity:0,transform:"translateY(7px) scale(.98)"}],155);
          if (attachClose) { attachClose.onfinish = finish; return; }
        }
        finish(); return;
      }
      var index = H.indexOf(attachSelected);
      attachIndex = index < 0 ? Math.min(attachIndex,H.length-1) : index;
      attachSelected = H[attachIndex];
      var visible = Array.from({length:Math.min(3,H.length)},(_,i)=>H[(attachIndex+i)%H.length]);
      var entering = attachDeck.hidden, hadControl = document.activeElement === attachRemove;
      attachDeck.hidden = v.hidden = false;
      visible.forEach(function (file,depth) {
        var card = attachCards.get(file);
        if (!card) {
          card = makeAttachCard(file); attachCards.set(file,card); attachDeck.appendChild(card);
        }
        card.dataset.depth = depth;
        card.classList.toggle("is-video",file.kind === "video");
        card.setAttribute("aria-hidden",String(!!depth));
        layoutAttachCard(card,file);
      });
      var first = attachCards.get(attachSelected);
      if (attachActions.parentNode !== first) first.appendChild(attachActions);
      discardAttachCards(visible);
      if (hadControl && document.activeElement !== attachRemove) attachRemove.focus({preventScroll:true});
      attachRail.hidden = H.length < 2;
      attachRailThumb.style.height = (100 / H.length) + "%";
      attachRailThumb.style.transform = "translateY("+(attachIndex*100)+"%)";
      attachDeck.dataset.index = attachIndex;
      attachDeck.setAttribute("aria-label",(attachSelected.kind === "video" ? "Video " : "Photo ")+(attachIndex+1)+" of "+H.length+(H.length>1?". Swipe or use arrow keys to browse.":""));
      if (!instant && entering) attachAnimate(attachDeck,[{opacity:0,transform:"translateY(8px) scale(.97)"},{opacity:1,transform:"none"}],245);
      else if (!instant && old !== first) {
        attachMotion?.cancel();
        var rect = from ? first.getBoundingClientRect() : null;
        var scale = rect?.width ? from.width / rect.width : .96;
        var startX = (direction || 1) * 24, startY = rect ? from.bottom - rect.bottom : 0;
        attachMotion = attachAnimate(first,[{opacity:.72,transform:`translate(${startX}px,${startY}px) scale(${scale})`},
          {opacity:1,transform:"none"}],245);
      }
    }
    function y(message, file) {
      if (file) {
        releasePreview(file);
        H = H.filter(t=>t !== file);
      }
      clearTimeout(attachError);
      attachStatus.textContent = message; attachStatus.hidden = v.hidden = false;
      b();
      attachError = setTimeout(function () {
        attachStatus.hidden = true; attachStatus.textContent = "";
        if (!H.length && !attachClose) v.hidden = true;
      },2500);
    }
    // The native picker and paste share the same draft and upload pipeline.
    function queueChatMedia(files, epoch) {
      if(window.MPDM?.isGrim?.())return;
      if (epoch !== composerEpoch || !composerVisible() || !d || !s?.username) return;
      var token = d, username = s.username;
      var room = Math.max(0, 10 - H.length), entries = [], error = "";
      if (!mediaFits(files,H)) return y(MEDIA_SEND_NOTICE);
      for (var file of files.slice(0, room)) {
        if (!file) continue;
        var type = String(file.type || ""), isVideo = type.startsWith("video/");
        if (!isVideo && !type.startsWith("image/")) { error = "This type of file is not supported."; continue; }
        var entry = {key: ++hSeq, uploading: true, kind: isVideo ? "video" : "image",
          uploadBytes: file.size, preview: URL.createObjectURL(file)};
        H.push(entry);
        entries.push([entry, file]);
      }
      if (files.length > room) error = "You can attach up to 10 files.";
      if (error) y(error);
      else if (entries.length) b();
      entries.forEach(function (pair) {
        var entry = pair[0], file = pair[1];
        function active() {
          return epoch === composerEpoch && a.isConnected && getComposerLane() === composerLane &&
            token === d && s?.username === username && H.includes(entry);
        }
        function failed(message) { if (active()) y(message, entry); }
        function uploaded(res,size) {
          if (!active()) return;
          if (!res?.ok) return failed(res?.error || "Couldn't upload.");
          entry.uploading = false; entry.id = res.id; entry.kind = res.kind || entry.kind;
          if (!entry.size && size) entry.size = size;
          mpCachePhotoSize(entry.id, mpValidPhotoSize([res.width, res.height]) ? [res.width, res.height] : size);
          b();
        }
        function upload(dataUrl, size) {
          if (!active()) return;
          E("/api/media", {method: "POST", body: {dataUrl: dataUrl, kind: entry.kind, filename: ""}})
            .then(function (res) { uploaded(res,size); }).catch(function () { failed("Couldn't reach the chat server."); });
        }
        if (entry.kind === "video" || file.type === "image/gif") {
          sendBlobMedia(file,active,token).then(function (res) {
            uploaded(res, mpValidPhotoSize([res.width,res.height]) ? [res.width,res.height] : null);
          }).catch(function (e) { failed(e?.message || "Couldn't upload."); });
          return;
        }
        var img = new Image();
        img.onload = function () {
          if (!active()) return;
          try {
            entry.size = [img.naturalWidth, img.naturalHeight];
            var scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)),
              width = Math.max(1, Math.round(img.naturalWidth * scale)),
              height = Math.max(1, Math.round(img.naturalHeight * scale)), canvas = document.createElement("canvas");
            canvas.width = width; canvas.height = height;
            canvas.getContext("2d").drawImage(img, 0, 0, width, height);
            upload(canvas.toDataURL("image/jpeg", 0.82), [width, height]);
          } catch (_) { failed("Couldn't read that photo."); }
        };
        img.onerror = function () { failed("Couldn't read that photo."); };
        img.src = entry.preview;
      });
    }
    function openChatPicker(accept) {
      switchComposerLane();
      if (!f || !composerVisible() || !d || !s?.username) return;
      f.accept = accept; pickerEpoch = composerEpoch; f.click();
    }
    function plusJig(name, fallback) {
      return window.MPGlassIcon?.(name, "chat-plus-jig") || fallback || "";
    }
    f?.addEventListener("change", function () {
      var files = Array.from(f.files || []);
      f.value = "";
      queueChatMedia(files, pickerEpoch);
    });
    a.addEventListener("paste", function (ev) {
      if (!composerVisible() || !d || !s?.username || ev.defaultPrevented) return;
      var data = ev.clipboardData;
      var files = Array.from(data?.files || []).filter(function (f) { return f.type.startsWith("image/"); });
      if (!files.length) files = Array.from(data?.items || []).filter(function (i) {
        return i.kind === "file" && i.type.startsWith("image/");
      }).map(function (i) { return i.getAsFile(); }).filter(Boolean);
      if (!files.length) return;
      ev.preventDefault();
      switchComposerLane();
      queueChatMedia(files, composerEpoch);
    });
    (g && f && (function () {
        // Prevent compatibility mouse focus without canceling the touch/pointer
        // gesture: WebKit must still deliver the tap's click.
        g.addEventListener("mousedown", function (ev) {
          if (ev.button === 0 && composerFocused()) ev.preventDefault();
        }, {signal:kbWatch.signal});
        g.addEventListener("click", function (ev) {
          ev.stopPropagation();
          openPlus();
        });
        function openPlus() {
          if (!composerVisible() || !g.isConnected) return;
          mpGpClearPreview();
          var row = g.parentNode, m = row.querySelector(".chat-plus-menu");
          function close() {
            var mm = m;
            g.classList.remove("is-open"); g.setAttribute("aria-expanded", "false");
            document.removeEventListener("pointerdown", out, !0); document.removeEventListener("keydown", esc, !0); window.removeEventListener("hashchange", close);
            if (mpLock?.m === mm) mpScrollUnlock();
            if (mm && mm._dispose) mm._dispose();
            if (!mm || mm.classList.contains("is-out")) return;
            var moving = mm.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches;
            var style = moving && getComputedStyle(mm);
            var start = style && {transform: style.transform, opacity: style.opacity};
            mm.getAnimations?.().forEach(function (anim) { anim.cancel(); });
            mm.inert = true;
            mm.classList.remove("is-in"); mm.classList.add("is-out");
            if (!moving) return mm.remove();
            var exit = mm.animate([start, {transform:"scale(.28,.22)",opacity:0}], {
              duration:170,easing:"cubic-bezier(.4,0,.6,1)",fill:"forwards"
            });
            exit.finished.then(function () { mm.remove(); }, function () { mm.remove(); });
          }
          function out(e) { if (!e.target.closest(".chat-plus-menu,.chat-plus,.fm-cf-back,.fm-toast")) close(); }
          function esc(e) { if (e.key === "Escape") { e.preventDefault(); if (m && m._esc && m._esc()) return; var typing = composerFocused(); close(); if (!typing) g.focus({preventScroll:true}); } }
          if (m && !m.classList.contains("is-out")) return m._close ? m._close() : close();
          if (m) m.remove();
          var ico = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
          m = document.createElement("div"); m.className = "chat-plus-menu chat-plus-launch is-in"; m.setAttribute("role", "menu"); m._close = close;
          function fillPlus() {
          m.innerHTML = '<button type="button" role="menuitem" class="chat-pmenu-row" data-act="media">' + plusJig("camera", '<svg ' + ico + '><path d="M3 16L7.46967 11.5303C7.80923 11.1908 8.26978 11 8.75 11C9.23022 11 9.69077 11.1908 10.0303 11.5303L14 15.5M15.5 17L14 15.5M21 16L18.5303 13.5303C18.1908 13.1908 17.7302 13 17.25 13C16.7698 13 16.3092 13.1908 15.9697 13.5303L14 15.5"/><path d="M12 2.5C7.77027 2.5 5.6554 2.5 4.25276 3.69797C4.05358 3.86808 3.86808 4.05358 3.69797 4.25276C2.5 5.6554 2.5 7.77027 2.5 12C2.5 16.2297 2.5 18.3446 3.69797 19.7472C3.86808 19.9464 4.05358 20.1319 4.25276 20.302C5.6554 21.5 7.77027 21.5 12 21.5C16.2297 21.5 18.3446 21.5 19.7472 20.302C19.9464 20.1319 20.1319 19.9464 20.302 19.7472C21.5 18.3446 21.5 16.2297 21.5 12"/><path d="M21.5 6H18M18 6H14.5M18 6V2.5M18 6V9.5"/></svg>') + '<span>Add media</span></button>' +
            '<button type="button" role="menuitem" class="chat-pmenu-row" data-act="music">' + plusJig("music-note-2", mpMusicMenuIcon()) + '<span>Music</span></button>' +
            '<button type="button" role="menuitem" class="chat-pmenu-row" data-act="gif">' + plusJig("emoji-laugh", '<svg ' + ico.replace('0 0 24 24', '-9.6 -9.6 43.2 43.2') + '><path d="M6.66667 19.5H8V21C8 21.5523 7.55228 22 7 22H5C4.44772 22 4 21.5523 4 21V17C4 16.4477 4.44772 16 5 16H7C7.55228 16 8 16.4477 8 17M11 16H12.5M12.5 16H14M12.5 16V22M11 22H12.5M12.5 22H14M20 16H18C17.4477 16 17 16.4477 17 17V19M17 19V22M17 19H19.5"/><path d="M20 13V10.6569C20 9.83935 20 9.4306 19.8478 9.06306C19.6955 8.69552 19.4065 8.40649 18.8284 7.82843L14.0919 3.09188C13.593 2.593 13.3436 2.34355 13.0345 2.19575C12.9702 2.165 12.9044 2.13772 12.8372 2.11401C12.5141 2 12.1614 2 11.4558 2C8.21082 2 6.58831 2 5.48933 2.88607C5.26731 3.06508 5.06508 3.26731 4.88607 3.48933C4 4.58831 4 6.21082 4 9.45584V13M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5"/></svg>') + '<span>GIFs</span></button>' +
            '<div class="chat-pmenu-sep" role="separator"></div><button type="button" role="menuitem" class="chat-pmenu-row chat-misery-fm" aria-label="misery fm"><span class="chat-misery-fm-logo" role="img" aria-label="misery fm"></span><em' + (window.MPFM && MPFM.isLive() ? ' class="chat-fm-pill">LIVE' : ">") + "</em></button>";
          // Keep private media disabled until Grim has an authenticated
          // attachment route. Music and station playback use normal controls.
          const grimMenu=window.MPDM?.isGrim?.();
          if (grimMenu) {
            m.querySelectorAll('[data-act="media"],[data-act="gif"]').forEach(function (item) { item.disabled = true; });
            var emoji = document.createElement("button");
            emoji.type = "button"; emoji.className = "chat-pmenu-row";
            emoji.setAttribute("role", "menuitem"); emoji.dataset.act = "grim-emoji";
            emoji.innerHTML = plusJig("emoji-laugh", '<svg ' + ico + '><circle cx="12" cy="12" r="9"/><path d="M8 14c2 3 6 3 8 0M9 9h.01m6 0h.01"/></svg>') + "<span>Emoji</span>";
            var picker = row.querySelector(".mp-ep-trigger");
            emoji.disabled = !picker;
            emoji.addEventListener("click", function () {
              if (!window.MPDM?.isGrim?.() || !picker?.isConnected) return;
              close();
              if (picker.getAttribute("aria-expanded") !== "true") picker.click();
            });
            var caption = document.createElement("p");
            caption.id = "grim-plus-description"; caption.className = "grim-plus-note";
            caption.textContent = "Photo, video and GIF sharing aren’t available in this chat yet.";
            m.setAttribute("aria-describedby", caption.id);
            m.prepend(emoji); m.append(caption);
          }
          if(!grimMenu)m.querySelector('[data-act="media"]').addEventListener("click", function () { close(); openChatPicker("image/*,video/*"); });
          /* no Globe row in the + menu any more (per dc, Dec 3); Discuss on a Globe post still attaches it */
          m.querySelector('[data-act="music"]').addEventListener("click", function (e) { e.stopPropagation(); mpMorph(m, "music", close); });
          if(!grimMenu)m.querySelector('[data-act="gif"]').addEventListener("click", function (e) { e.stopPropagation(); mpMorph(m, "gif", close); });
          if(!grimMenu)m.querySelector('[data-act="gif"]').addEventListener("pointerdown", function () { mpGifKey(); }, { passive: !0 });
          m.querySelector('.chat-misery-fm').addEventListener('click', function (event) { event.stopPropagation(); if (window.MPFM && MPFM.mount) mpMorph(m, "fm", close); else { close(); window.MPFM && MPFM.open(); } });
            ["music","globe"].forEach(function (k) {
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
          // While the keyboard owns the viewport, the launcher follows the
          // composer without taking over the document or its scroll anchor.
          if (!composerFocused() && !mpKeyboardHistory) mpScrollLock(m);
          if (m.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
            var anchor = g.getBoundingClientRect(), panel = m.getBoundingClientRect();
            m.style.transformOrigin = (anchor.left + anchor.width / 2 - panel.left) + "px " +
              (anchor.top + anchor.height / 2 - panel.top) + "px";
            m._launchMotion = m.animate([
              {transform:"scale(.28,.22)",opacity:.12},
              {transform:"scale(1)",opacity:1}
            ], {duration:255,easing:"cubic-bezier(.2,.75,.22,1)"});
            [].forEach.call(m.querySelectorAll(":scope > .chat-pmenu-row"), function (item, index) {
              item.animate([{transform:"translateY(5px)",opacity:0},{transform:"none",opacity:1}], {
                duration:166,delay:30 + index * 12,easing:"cubic-bezier(.2,.75,.22,1)",fill:"backwards"
              });
            });
          }
          document.addEventListener("pointerdown", out, !0); document.addEventListener("keydown", esc, !0); window.addEventListener("hashchange", close);
        }
      })(),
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
      (bootTake("msgs") || E("/api/messages?disappearing=1&limit=200&_=" + Date.now()))
        .then(function (e) {
          if (historyToken !== d || !s) return;
          e && e.caps && e.caps.private && mpPMEnable();
          if (e?.caps?.chatReply) mpChatReplyEnabled = true;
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
      var keep = list.filter(function (m) { return m && m.id && m.expiresAt==null && String(m.id).indexOf("opt-") !== 0; }).slice(-40);
      localStorage.setItem(k, JSON.stringify({ at: Date.now(), messages: keep, pw: pw || null }));
    } catch (_) {}
  }
  function mpChatCacheLoad() {
    var k = mpChatCacheKey();
    if (!k) return null;
    try { var c = JSON.parse(localStorage.getItem(k) || "null"); if (c && Array.isArray(c.messages) && c.messages.length && Date.now() - (c.at || 0) < 14 * 864e5) return {...c,messages:c.messages.filter(m=>m?.expiresAt==null)}; } catch (_) {}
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
    list = (list || []).filter(function (message) {
      if (!message?.id || message.threadId!=null) return false;
      if(message?.expiresAt!=null){
        if(!window.MPChatCommands?.live(message))return false;
        mpTrackExpiry(message);
      }
      return !mpAcceptChatSend(message);
    });
    mpGlobeActivity(list, true);
    if (window.__chatMsgsLoaded) {
      // The overlap window normally yields only already-known rows. Do not
      // scan active transcript geometry/DOM for a no-op catch-up snapshot.
      list = list.filter(function (m) { return m?.id && !u[m.id] && !De[m.id]; });
      if (!list.length) return;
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
    if (!c.classList.contains("dmx-on")) Ae(!0);
    window.__chatBatchLoading = !1;
    qe();
    requestAnimationFrame(mpFillOlder);
  }
  /* Older history (per dc: faster and smoother): drawn about two screens before you reach the top, 30 at a time, and
     only while the scroll is resting, so the position fix never cuts off a flick. Wait through rubber-band scrolling at the top as well. */
  var mpLastScroll = 0;
  window.addEventListener("scroll", function () { mpLastScroll = Date.now(); }, { passive: !0 });
  function mpFillOlder() {
    if (ze || !Ue.length || window.__chatBatchLoading || c.classList.contains("dmx-on")) return;
    var e = document.getElementById("journal");
    if (!e || !e.classList.contains("on")) return;
    var ahead = Math.max(1200, window.innerHeight * 2);
    if (mpChatScrollRoot().scrollTop > ahead) return;
    var idle = Date.now() - mpLastScroll;
    if (idle < 140) { clearTimeout(mpFillOlder.t); mpFillOlder.t = setTimeout(mpFillOlder, 150 - idle); return; }
    ze = !0;
    window.__chatBatchLoading = !0;
    var anchor = Le()?.querySelector(".chat-msg:not([data-dm])");
    var before = anchor?.getBoundingClientRect().top;
    var n = Ue.splice(Math.max(0, Ue.length - 30), 30);
    try {
      for (var a = n.length - 1; a >= 0; a--) Fe(n[a], !0);
    } finally {
      window.__chatBatchLoading = !1;
    }
    /* group the older messages before measuring, so the scroll keeps its place in one step (no jump) */
    var gb = Le(); gb && mpGroupMsgs(gb);
    // Measure the remaining displacement after native scroll anchoring.
    if (anchor?.isConnected && Number.isFinite(before)) {
      var delta = anchor.getBoundingClientRect().top - before;
      if (Math.abs(delta) >= 1) mpChatScrollBy(delta);
    }
    qe();
    ze = !1;
    if (Ue.length && mpChatScrollRoot().scrollTop <= ahead) requestAnimationFrame(mpFillOlder);
  }
  function Le() {
    return c.querySelector(".chat-msgs");
  }
  // One scroll owner for the lifetime of a mobile conversation. Keyboard
  // tracking borrows the surface without moving rows or creating a flow spacer.
  var mpSurface = null, mpKeyboardHistory = null;
  function mpChatScrollRoot() {
    return mpSurface?.list.isConnected ? mpSurface.list : (document.scrollingElement || document.documentElement);
  }
  function mpChatScroll(top, behavior = "instant") {
    if (behavior === "smooth" && matchMedia("(prefers-reduced-motion: reduce)").matches) behavior = "instant";
    (mpSurface?.list.isConnected ? mpSurface.list : window).scrollTo({top, behavior});
  }
  function mpHeaderBox(header) {
    const rect = header?.getBoundingClientRect();
    return rect?.height ? rect : header?.querySelector(".dmx-head-row")?.getBoundingClientRect() || rect;
  }
  function mpChatScrollBy(delta, behavior = "instant") {
    mpChatScroll(mpChatScrollRoot().scrollTop + delta, behavior);
  }
  function mpHistoryAnchor(list, top, bottom = Infinity, ignore) {
    var lane = window.MPDM?.target?.();
    var selector = lane ? ':scope > .chat-msg[data-id][data-dm="' + CSS.escape(lane) + '"]:not([hidden])' :
      ':scope > :is(.chat-msg[data-id]:not([data-dm]),.grim-dm-row[data-ts]):not([hidden])';
    var rows = list.querySelectorAll(selector), start = 0;
    if (rows.length > 24 && !list.querySelector(selector + '.chat-photo-follow')) {
      // Normal bubbles are vertically ordered. Jump to the viewport rather
      // than asking WebKit to measure every earlier row during a handoff.
      // Leave room for the small translate/scale of an arriving live row.
      var end = rows.length;
      while (start < end) {
        var mid = (start + end) >>> 1;
        if (rows[mid].getBoundingClientRect().bottom <= top - 16) start = mid + 1;
        else end = mid;
      }
    }
    // Stacked photos overlap in layout, so keep chronological anchor
    // selection for those timelines rather than assuming ordered boxes.
    for (var i = start; i < rows.length; i++) {
      var row = rows[i];
      if (row === ignore) continue;
      var box = row.getBoundingClientRect();
      if (box.height && box.bottom > top + 2 && box.top < bottom) return {row, offset:box.top - top};
    }
    return null;
  }
  function mpTranscriptVisibility() {
    var current = mpSurface?.list;
    var vv = window.visualViewport, viewportTop = vv?.offsetTop || 0;
    var viewportBottom = viewportTop + (vv?.height || innerHeight);
    var row = c.querySelector(".chat-inputrow");
    var header = c.querySelector(c.classList.contains("dmx-thread") ? ".dmx-pane > .dmx-head" : ".dmx-room-nav");
    var head = mpHeaderBox(header), composer = row?.getBoundingClientRect();
    var reply = row?.querySelector(".chat-reply-tray:not([hidden])")?.getBoundingClientRect();
    var hint = row?.querySelector(".chat-command-hint:not([hidden])")?.getBoundingClientRect();
    var clip = current?.getBoundingClientRect();
    // The keyboard transcript is itself the clip; visualViewport offsetTop
    // can still be stale when the standalone layout has already moved.
    return {
      top: Math.max(clip?.top ?? viewportTop, head?.height ? head.bottom : 0),
      bottom: Math.min(clip?.bottom ?? viewportBottom, composer?.height ? composer.top : Infinity, reply?.height ? reply.top : Infinity, hint?.height ? hint.top : Infinity)
    };
  }
  function mpCaptureTranscriptPosition(ignore) {
    var list = Le();
    if (!list) return;
    var root = mpChatScrollRoot();
    if (Se()) return {root, follow:true};
    var view = mpTranscriptVisibility();
    return {root, anchor:mpHistoryAnchor(list, view.top, view.bottom, ignore)};
  }
  function mpRestoreTranscriptPosition(mark) {
    // Synchronous DOM updates only; an intervening keyboard or lane switch
    // owns its own anchor transfer.
    if (!mark || mark.root !== mpChatScrollRoot()) return;
    if (mark.follow) {
      if (!Se()) Ae(true);
    } else if (mark.anchor?.row.isConnected) {
      var shift = mark.anchor.row.getBoundingClientRect().top - mpTranscriptVisibility().top - mark.anchor.offset;
      // Compensate only for displacement the browser didn't already anchor.
      if (Math.abs(shift) >= 1) mpChatScrollBy(shift);
    }
  }
  function mpKeyboardStillFollows(state) {
    // A scroll can change scrollTop before WebKit delivers its scroll event.
    // A pending resize must not pull that reader back to the latest message.
    if (!state.follow) return false;
    if (Se()) return true;
    return Number.isFinite(state.followTop) && Math.abs(state.list.scrollTop - state.followTop) <= 2;
  }
  function mpPinKeyboardHistory(state) {
    mpChatScroll(state.list.scrollHeight);
    state.followTop=state.list.scrollTop;
  }
  function mpKeepKeyboardHistoryAtEnd() {
    if (!mpSurface) return;
    mpSurface.follow = true;
    mpSurface.followTop = mpSurface.list.scrollTop;
  }
  function mpChatHistoryScroll() {
    const state = mpSurface;
    if (!state) return;
    // A scroll event from the preceding resize can arrive after the next
    // height change. Only disengage if the reader moved the scroll offset.
    state.follow = Se() || mpKeyboardStillFollows(state);
    state.followTop = state.list.scrollTop;
    mpLastScroll = Date.now();
    Me = 0;
    if (state.scrollFrame) return;
    state.scrollFrame = requestAnimationFrame(() => {
      state.scrollFrame = 0;
      if (mpSurface !== state) return;
      qe(); queueSeen(); mpQueueOlderDM(); mpFillOlder();
    });
  }
  function mpReleaseSurface() {
    const state = mpSurface;
    if (!state) return;
    mpSurface = mpKeyboardHistory = null;
    cancelAnimationFrame(state.scrollFrame);
    state.resize?.disconnect();
    state.list.removeEventListener("scroll", mpChatHistoryScroll);
    state.list.removeAttribute("data-chat-inner-scroll");
    for (const prop of ["scroll-left","scroll-width","scroll-top","scroll-height","under"])
      state.list.style.removeProperty("--mp-chat-" + prop);
    document.documentElement.classList.remove("mp-chat-inner-scroll");
  }
  function mpKeyboardScrollLayout(header, origin, pan, row, openingAtEdge, mark, resting = false) {
    const list = Le();
    if (!list || !header || !row) return;
    const head = mpHeaderBox(header), bar = row.getBoundingClientRect();
    if (!head?.height || !bar.height) return;
    const upper = Math.max(pan, head.bottom + 4);
    const height = Math.floor(bar.top - upper);
    if (height < 70) return;
    if (mpSurface && mpSurface.list !== list) mpReleaseSurface();
    let state = mpSurface;
    const lane = window.MPDM?.target?.() || (c.classList.contains("dmx-grim") ? "grim" : "room");
    const y = Math.round(upper - origin), under = Math.round(bar.height);
    const geometry = [lane, y, height, under, innerWidth].join(":");
    if (!resting && state) mpKeyboardHistory = state;
    if (state?.geometry === geometry) return;
    const follow = !state ? (resting || (mark ? mark.follow : openingAtEdge || Se())) :
      state.lane !== lane || mpKeyboardStillFollows(state) || Se();
    const anchor = !follow && !state ? mark?.anchor || mpHistoryAnchor(list, upper) : null;
    if (!state) {
      const box = list.getBoundingClientRect();
      if (!box.width) return;
      state = mpSurface = { list, gutter: Math.max(0, (innerWidth - box.width) / 2) };
      list.setAttribute("data-chat-inner-scroll", "");
      document.documentElement.classList.add("mp-chat-inner-scroll");
      list.addEventListener("scroll", mpChatHistoryScroll, {passive:true});
      if (window.ResizeObserver) {
        state.resize = new ResizeObserver(() => {
          if (mpSurface === state && mpKeyboardStillFollows(state) && !Se()) mpPinKeyboardHistory(state);
        });
        state.resize.observe(list);
      }
    }
    if (!resting) mpKeyboardHistory = state;
    Object.assign(state, {geometry, follow, lane});
    const values = {"scroll-top":y, "scroll-height":height, under,
      "scroll-left":state.gutter, "scroll-width":innerWidth - 2 * state.gutter};
    for (const [key, value] of Object.entries(values))
      list.style.setProperty("--mp-chat-" + key, value + "px");
    if (follow) mpPinKeyboardHistory(state);
    else if (anchor?.row.isConnected) mpChatScrollBy(anchor.row.getBoundingClientRect().top - upper - anchor.offset);
    qe();
  }
  function mpKeyboardScrollClose(restore) {
    const state = mpKeyboardHistory;
    mpKeyboardHistory = null;
    if (!restore) { mpReleaseSurface(); return; }
    if (!state) return;
    if (state.rest) { state.rest(); return; }
    const follow = Se() || mpKeyboardStillFollows(state);
    const anchor = !follow && mpHistoryAnchor(state.list, state.list.getBoundingClientRect().top);
    mpReleaseSurface();
    if (follow) mpChatScroll(mpChatScrollRoot().scrollHeight);
    else if (anchor?.row.isConnected) mpChatScrollBy(anchor.row.getBoundingClientRect().top - mpTranscriptVisibility().top - anchor.offset);
  }
  function Se() {
    // Only follow incoming messages while actually resting at the live edge.
    var root = mpChatScrollRoot();
    return root.scrollHeight - root.clientHeight - root.scrollTop <= 12;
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
        ? mpChatScroll(mpChatScrollRoot().scrollHeight)
        : mpChatScroll(mpChatScrollRoot().scrollHeight,"smooth"),
        (Me = Date.now() + 5e3),
        qe());
    }
  }
  function Ne(e) {
    Te() && !c.matches(".dmx-on:not(.dmx-thread)") &&
      (e || Se()) &&
      (mpChatScroll(mpChatScrollRoot().scrollHeight,"smooth"), qe());
  }
  var fadeList, fadeWatch, fadeObserve, fadeNearby = new Set(), fadeLost = new Set();
  function keyboardOwnsFades() {
    return document.documentElement.classList.contains("mp-chat-keyboard-transit");
  }
  function writeChatFade(row, opacity) {
    var value = opacity.toFixed(2);
    if (row.dataset.fade !== value) {
      row.dataset.fade = value;
      row.style.setProperty("--mp-row-alpha",value);
      row.toggleAttribute("data-fade-blocked",opacity < .2);
    }
  }
  function resetChatFades() {
    fadeList?.removeAttribute("data-chat-fades");
    fadeWatch?.disconnect();
    fadeObserve?.disconnect();
    fadeList = null;
    fadeNearby.clear();
    fadeLost.clear();
  }
  document.addEventListener("mp-chat-view-change",function(){
    // A cached lane must never inherit zero opacity from its hidden phase.
    resetChatFades();
    qe();
  });
  function fadeCandidates(list) {
    if (list === fadeList) return fadeNearby;
    const lane=window.MPDM?.target?.();
    const selector=lane ? '.chat-msg[data-dm="'+CSS.escape(lane)+'"]' :
      window.MPDM?.isGrim?.() ? '.chat-msg[data-dm="grim:assistant"]' : '.chat-msg:not([data-dm])';
    if (!window.IntersectionObserver || !window.MutationObserver) return list.querySelectorAll(selector);
    resetChatFades();
    fadeList = list;
    fadeObserve = new IntersectionObserver(function(entries, observer) {
      if (fadeObserve !== observer || fadeList !== list) return;
      entries.forEach(function(entry) {
        if (entry.target.parentNode !== list) return;
        var row = entry.target;
        var near = entry.isIntersecting && entry.boundingClientRect.height > 0;
        // Keyboard transit temporarily leaves opacity to native clipping. Keep
        // distant decorative loops paused anyway, and resume them on scroll.
        if (row.matches(".owner-msg,.kitty-msg")) row.toggleAttribute("data-chat-decor-away", !near);
        if (near) {
          fadeNearby.add(row);
          fadeLost.delete(row);
        } else {
          fadeNearby.delete(row);
          if (keyboardOwnsFades()) {
            if (row.dataset.fade !== "0.00") fadeLost.add(row);
          } else {
            fadeLost.delete(row);
            writeChatFade(row,0);
          }
        }
      });
      qe();
    }, {rootMargin:"130px 0px"});
    function observe(row) { if(row.matches?.(selector))fadeObserve.observe(row); }
    list.querySelectorAll(selector).forEach(row=>fadeObserve.observe(row));
    fadeWatch = new MutationObserver(function(records) {
      records.forEach(function(record) {
        record.removedNodes.forEach(function(row) { if(row.parentNode !== list) { fadeNearby.delete(row); fadeLost.delete(row); if(row.nodeType===1)fadeObserve.unobserve(row); } });
        record.addedNodes.forEach(observe);
      });
      qe();
    });
    fadeWatch.observe(list,{childList:true});
    return fadeNearby;
  }
  var Pe = 0;
  function Ie() {
    Pe = 0;
    if (window.MPDM?.isReturning?.() || !c || !c.closest("#journal.on") || c.matches(".dmx-on:not(.dmx-thread)")) return;
    var list = Le();
    if (!list || list.getAttribute("aria-busy") === "true") return;
    if (keyboardOwnsFades()) {
      // Native clipping owns keyboard motion. Keep the intersection index
      // alive so a close doesn't register the entire history again at once.
      if (list.hasAttribute("data-chat-fades")) list.removeAttribute("data-chat-fades");
      return;
    }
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
      n = chatHeader ? mpHeaderBox(chatHeader).bottom : n;
    } else if (dk) {
      // per dc: the top fade starts a little below the status bar
      var dr = dk.getBoundingClientRect();
      n = (window.MPDock && MPDock.topInset ? MPDock.topInset() : 0) + 12;
      // per dc: bubbles start fading once they are halfway past the nav pill (its measured middle), gone 48px later
      if (dr.height && !dk.classList.contains("mpd-away") && !dk.classList.contains("is-profile-bar") && dr.top < a) a = dr.top + dr.height / 2 + 48;
    }
    var reply = t?.querySelector(".chat-reply-tray:not([hidden])");
    if (reply) a = Math.min(a, reply.getBoundingClientRect().top);
    var hint = t?.querySelector(".chat-command-hint:not([hidden])");
    if(hint)a=Math.min(a,hint.getBoundingClientRect().top);
    var d = mpChatScrollRoot().scrollHeight - mpChatScrollRoot().scrollTop - mpChatScrollRoot().clientHeight < 200;
    var clampFade = reply;
    var boxes = Array.from(fadeCandidates(list), function(row) { return [row,row.getBoundingClientRect()]; });
    fadeLost.forEach(function(row) { if (row.parentNode === list) writeChatFade(row,0); });
    fadeLost.clear();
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
      if (clampFade && i.bottom > a)
        u = Math.min(u, Math.max(0, (a - i.top) / Math.max(1, i.height)));
      writeChatFade(row, i.height ? Math.min(l,u) : 0);
    }
    // After keyboard close, apply fades only once fresh row positions exist.
    if (boxes.length && !list.hasAttribute("data-chat-fades")) list.setAttribute("data-chat-fades","");
  }
  function qe() {
    Pe || (Pe = requestAnimationFrame(Ie));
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
  var mpVidCur = null, mpVidIO = null, mpVidAttempt = null;
  function mpVidStop(c) {
    if (!c) return;
    var v = c.querySelector("video.chat-media");
    c.classList.remove("is-playing");
    if (mpVidCur === c) { mpVidCur = null; mpVidAttempt = null; }
    v && !v.paused && v.pause();
    mpVidIO && mpVidIO.unobserve(c);
  }
  function mpVidTap(c) {
    if (!c.classList.contains("is-video")) return !1;
    var v = c.querySelector("video.chat-media");
    if (!v) return !1;
    if (!v.paused && mpVidCur === c) { mpVidStop(c); return !1; }
    mpVidCur && mpVidCur !== c && mpVidStop(mpVidCur);
    mpVidCur = c;
    var attempt = mpVidAttempt = {};
    var ownsPlayback = function () { return mpVidCur === c && mpVidAttempt === attempt && c.isConnected; };
    c.classList.add("is-playing");
    v.playsInline = !0;
    v.muted = !1;
    v.onended = v.onpause = function () { if (ownsPlayback() && v.paused) mpVidStop(c); };
    var pr = v.play();
    // An older play() can reject after another video took over or this row went offscreen.
    pr && pr.catch && pr.catch(function () {
      if (!ownsPlayback()) return;
      v.muted = !0;
      var q = v.play();
      q && q.catch && q.catch(function () { if (ownsPlayback()) mpVidStop(c); });
    });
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
    // Text and captioned media rows have no carousel to reset. Visit only
    // photo-only bubbles and any former stack member still carrying state.
    // The sibling check below still treats intervening text (or another lane) as a boundary.
    var candidates = new Set();
    e.querySelectorAll(selector + " .chat-photo-only," + selector + ".chat-photo-stacked").forEach(function (node) {
      var row = node.closest(selector);
      if (row) candidates.add(row);
    });
    for (var t = Array.from(candidates), n = null, a = [], r = [], o = 0; o < t.length; o++) {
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
      var initial = -1;
      e.forEach(function (m, k) {
        var md = m.querySelector(".chat-photo-card .chat-media");
        var src = String(md?.getAttribute("src") || "").split("#")[0];
        if (!src) return;
        var key = "c" + k, isV = "VIDEO" === md.tagName;
        if (k <= t) initial = gv.media.length;
        gv.media.push(key);
        gv.srcs[key] = src;
        isV && (gv.mk[key] = md.classList.contains("chat-gif") ? "gif" : "video");
        isV && md.currentTime > 0.3 && (gv.at[key] = md.currentTime, md.pause());
        gv.times[key] = parseInt(m.getAttribute("data-ts") || "0", 10) || Date.now();
      });
      if (gv.media.length && gv.author) { gv.createdAt = gv.times[gv.media[0]]; return void MPMediaViewer(gv, Math.max(0, initial)); }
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
  /* Tap = viewer; horizontal flick on a photo stack = next/prev. */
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
        if ((e.preventDefault(), Date.now() - mpSuppressClick < 500)) return;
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
  // Capture the picker’s conversation before search/preview animations. Never infer
  // Globe when the original DM disappears, changes, or loses access.
  function mpShareTarget(allowGrim) {
    var dm = window.MPDM?.target(), isDM = window.MPDM?.state?.mode === "dms" || c?.classList.contains("dmx-on");
    if (!d || !s?.username || !c?.closest("#journal.on")) return null;
    if(allowGrim&&window.MPDM?.isGrim?.())return {token:d,user:s.username,grim:true};
    if (isDM || dm) return /^[a-z0-9-]{6,40}$/.test(dm || "") && !window.MPDM?.isRevoked?.(dm)
      ? {token:d, user:s.username, dm:dm} : null;
    return {token:d, user:s.username, to:mpPM.to || null};
  }
  function mpSendPickedShare(target, text, cid) {
    var current = mpShareTarget(target?.grim);
    if (!target || !current || current.token !== target.token || current.user !== target.user ||
        current.dm !== target.dm || current.to !== target.to || current.grim!==target.grim)
      return Promise.reject(new Error("This chat changed. Reopen the picker to send."));
    if(target.grim)return window.MPGrimDM.sendMusicLink(text);
    var endpoint = target.dm ? "/api/dms/" + encodeURIComponent(target.dm) + "/messages" : "/api/send";
    return E(endpoint, {method:"POST",token:target.token,body:{text:text,cid:cid,to:target.to || void 0}})
      .then(function (r) {
        if (!r?.ok || (target.dm && !r.message)) throw new Error(r?.error || "Couldn’t send. Try again.");
        if (d !== target.token || s?.username !== target.user || (target.dm && window.MPDM?.isRevoked?.(target.dm))) return false;
        if (r.message) {
          var msg = r.message;
          if (target.dm) {
            msg = mpScopedDMMessage(target.dm,msg);
            if (!msg) return false;
            document.dispatchEvent(new CustomEvent("mp-dm", {detail:{t:"dm_msg",threadId:target.dm,m:msg}}));
          }
          Fe(msg);
        }
        if (typeof r.points === "number") te(r.points);
        var active = mpShareTarget();
        if (active && active.dm === target.dm && active.to === target.to) Ne(true);
        if (!target.dm && !target.to && mpMusicRef(text)) mpListenFromSong(text);
        return true;
      });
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
        var songDraft = mpGpDraft;
        mpGpBusy = true; snd.disabled = true; row.classList.add("is-gp-sending");
        if (!songDraft.cid) songDraft.cid = "music-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2,8);
        mpSendPickedShare(songDraft.target, songDraft.url, songDraft.cid).then(function(sent){
          /* Listening is updated inside mpSendPickedShare for every lane. */
          if (mpGpDraft === songDraft) mpGpClearPreview();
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
      kind:t.kind, url:t.url, artist:t.artist, song:t.song, cid:t.cid, target:t.target,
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
    var shareTarget = mpShareTarget(kind==="music");
    m._launchMotion?.cancel();
    mpGpClearPreview();
    var r0 = m.getBoundingClientRect(), row = m.parentNode, red = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var back = function () {
      if (typeof m._rebuildPlus === "function") {
        if (m._dispose) { try { m._dispose(); } catch (e) {} m._dispose = null; }
        var rBig = m.getBoundingClientRect();
        m.classList.remove("chat-pbig", "chat-pbig-music", "chat-pbig-fm", "chat-pbig-globe", "chat-pbig-gif");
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
    m.classList.add("chat-pbig", kind === "music" ? "chat-pbig-music" : kind === "fm" ? "chat-pbig-fm" : kind === "gif" ? "chat-pbig-gif" : "chat-pbig-globe");
    var hd = '<div class="chat-pbig-hd"><button type="button" class="chat-pbig-btn" data-x="back" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6C15 6 9.00001 10.4189 9 12C8.99999 13.5812 15 18 15 18"/></svg></button><b>' + (kind === "poll" ? "New poll" : kind === "gif" ? "GIFs" : kind === "fm" ? "misery fm" : kind === "music" ? '<span class="chat-music-heading">Music</span>' : "Globe") + '</b><button type="button" class="chat-pbig-btn" data-x="close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18.9991 19L5 5.00098"/><path d="M19 5L5.00092 18.999"/></svg></button></div>';
    // misery fm renders its own body and the same header (Back, logo, Close) into the morphed menu
    if (kind === "fm") { m.innerHTML = ""; MPFM.mount(m, { back: back, close: close }); }
    else m.innerHTML = hd + (kind === "gif" ? mpGifForm() : kind === "music" ? mpMusicForm() : '<input class="chat-gp-q" type="search" placeholder="Search Globe posts" enterkeyhint="search" autocomplete="off"><div class="chat-gp-tabs glassbar" role="tablist" aria-label="Sort Globe posts"><span class="seg" aria-hidden="true"></span><button type="button" role="tab" data-s="active" class="is-on" aria-label="Active" title="Active" aria-selected="true"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="scale"><path d="M18.9658 10.8353C18.7328 14.4081 15.9006 17.2541 12.345 17.4883C11.7388 17.5282 11.1193 17.5805 10.5 17.5805C9.14461 17.5805 7.90858 17.4648 6.62862 16.9818C6.62862 16.9818 5.02692 18.2187 3.44468 17.9659C3.11357 17.913 2.94802 17.8866 2.85077 17.6928C2.75353 17.499 2.8567 17.3065 3.06304 16.9215C3.41069 16.2728 3.63411 15.6204 3.53064 14.9104C3.47647 14.5386 3.27868 14.2087 3.08497 13.8855L3.07549 13.8697C2.53241 12.9634 2.10593 11.9349 2.0342 10.8353C1.9886 10.1361 1.9886 9.41202 2.0342 8.71284C2.26725 5.13999 5.09943 2.29404 8.65499 2.05986C9.86553 1.98013 11.132 1.97997 12.345 2.05986C15.9006 2.29404 18.7328 5.13999 18.9658 8.71284C19.0114 9.41202 19.0114 10.1361 18.9658 10.8353Z"/><path d="M10.5306 20.5635C11.3773 21.1464 12.3875 21.5132 13.4806 21.5842C13.9798 21.6166 14.49 21.6591 15 21.6591C16.1162 21.6591 17.1341 21.5652 18.1882 21.1727C18.1882 21.1727 19.5072 22.1777 20.8103 21.9723C21.0829 21.9293 21.2193 21.9078 21.2994 21.7503C21.3794 21.5929 21.2945 21.4365 21.1246 21.1237C20.8383 20.5966 20.6543 20.0666 20.7395 19.4897C20.7841 19.1876 20.947 18.9195 21.1065 18.6569L21.1143 18.6441C21.5615 17.9077 21.9128 17.0721 21.9718 16.1786C22.0094 15.6105 22.0094 15.0222 21.9718 14.4542C21.9365 13.9192 21.8284 13.4042 21.6573 12.9189"/><path d="M7.7373 12.1062H13.2623M7.7373 7.89527H10.7123"/></svg></button><button type="button" role="tab" data-s="new" aria-label="Recent" title="Recent" aria-selected="false"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="rotate"><circle cx="12" cy="12" r="10"/><path d="M12 8V12L14 14"/></svg></button><button type="button" role="tab" data-s="pop" aria-label="Popular" title="Popular" aria-selected="false"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="float"><path d="M20 13V8H15"/><path d="M20 8L15 13C14.1174 13.8826 13.6762 14.3238 13.1346 14.3726C13.045 14.3807 12.955 14.3807 12.8654 14.3726C12.3238 14.3238 11.8826 13.8826 11 13C10.1174 12.1174 9.67615 11.6762 9.13457 11.6274C9.04504 11.6193 8.95496 11.6193 8.86543 11.6274C8.32385 11.6762 7.88256 12.1174 7 13L4 16"/></svg></button></div><div class="chat-gp-list" role="listbox"><div class="chat-gp-empty">Loading…</div></div>');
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
    if (kind === "music") { m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Share music"); afterOpen(function () { if (m.isConnected && m.classList.contains("chat-pbig-music")) mpMusicWire(m, close, shareTarget); }); }
    else if (kind !== "fm") afterOpen(function () { if (!m.isConnected || !m.classList.contains("chat-pbig")) return; kind === "gif" ? mpGifWire(m, close, null, shareTarget) : mpGpWire(m, close); });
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
  function mpGifWire(m, close, onPick, shareTarget) {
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
      mpSendPickedShare(shareTarget, text, cid).then(function () {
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
  function mpMusicWire(menu, close, shareTarget) {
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
          mpGpShowPreview({id:ref.key,kind:"music",url:ref.url,title:result.title,artist:result.artist,thumb:result.art,song:result,target:shareTarget},from);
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
    if(menu._mpCommandQuery){input.value=menu._mpCommandQuery;delete menu._mpCommandQuery;}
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
  var mpGeGlobeQueue=[];
  function mpGeMountGlobe(card){
    if(!card.isConnected)return;
    if(!window.MPShop || !MPShop.mountDecorativeGlobe){mpGeGlobeQueue=mpGeGlobeQueue.filter(function(el){return el.isConnected;});mpGeGlobeQueue.push(card);return;}
    var icon=card.querySelector('svg.chat-ge-ico');if(!icon || card.querySelector("canvas.chat-ge-globe"))return;
    var canvas=document.createElement('canvas');canvas.className='chat-ge-ico chat-ge-globe';canvas.setAttribute('aria-hidden','true');icon.remove();card.prepend(canvas);MPShop.mountDecorativeGlobe(canvas);
  }
  document.addEventListener('load',function(event){if(event.target.tagName==='SCRIPT'&&/\/js\/shop\.js(?:\?|$)/.test(event.target.src)){var cards=mpGeGlobeQueue;mpGeGlobeQueue=[];cards.forEach(mpGeMountGlobe);}},true);
  function mpGlobePostMatch(text) {
    text = String(text || "");
    var pattern = new RegExp(MP_GE_RE.source, "gi"), m;
    while ((m = pattern.exec(text))) {
      // Do not treat a foreign permalink which merely mentions our domain as a Globe post.
      if (m.index === 0 || /[\s(]/.test(text.charAt(m.index - 1))) return m;
    }
    return null;
  }
  function mpGlobeEmbed(b, t) {
    if (!b || !t || b.classList.contains("chat-np-bubble")) return;
    var m = mpGlobePostMatch(t);
    if (!m) return;
    var id = m[1], tx = b.querySelector(".chat-text");
    var rest = (tx?.textContent || "").replace(m[0], " ").trim();
    var only = !rest && !b.querySelector(".chat-embed,.chat-media");
    var c = document.createElement("a");
    c.className = "chat-ge is-loading"; c.href = "/#globe/" + id;
    c.innerHTML = '<span class="chat-ge-pic"></span><span class="chat-ge-tx"><span class="chat-ge-l1"><span class="chat-ge-who"></span><svg class="chat-ge-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 12C8 18 12 22 12 22C12 22 16 18 16 12C16 6 12 2 12 2C12 2 8 6 8 12Z"/><path d="M21 15H3"/><path d="M21 9H3"/></svg></span><span class="chat-ge-l2"></span></span>';
    c.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (location.pathname === "/" || /index\.html$/.test(location.pathname)) location.hash = "#globe/" + id; else location.href = "/#globe/" + id; });
    if (tx) { if (rest) tx.innerHTML = _e(rest); else tx.remove(); }
    if (only) { b.classList.add("chat-ge-bubble"); b.insertBefore(c, b.firstChild); }
    else { var firstLink = b.querySelector(".chat-embed"); firstLink ? b.insertBefore(c, firstLink) : b.appendChild(c); }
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
          window.open(n.url, "_blank", "noopener");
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
  function mpChatWebURL(value) {
    if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return null;
    try {
      var url = new URL(value);
      return !url.username && !url.password ? url : null;
    } catch (_) { return null; }
  }
  var MP_LINK_SOURCES = {
    "instagram.com": ["instagram","Instagram"], "tiktok.com": ["tiktok","TikTok"],
    "youtube.com": ["youtube","YouTube"], "m.youtube.com": ["youtube","YouTube"], "youtu.be": ["youtube","YouTube"],
    "x.com": ["x","X"], "twitter.com": ["x","X"], "open.spotify.com": ["spotify","Spotify"],
    "soundcloud.com": ["soundcloud","SoundCloud"], "vimeo.com": ["vimeo","Vimeo"],
    "music.apple.com": ["applemusic","Apple Music"], "itunes.apple.com": ["applemusic","Apple Music"],
    "m.soundcloud.com": ["soundcloud","SoundCloud"], "on.soundcloud.com": ["soundcloud","SoundCloud"],
    "spotify.link": ["spotify","Spotify"], "mobile.twitter.com": ["x","X"]
  };
  var MP_LINK_GLOBE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.3 2.5 3.5 5.5 3.5 9s-1.2 6.5-3.5 9c-2.3-2.5-3.5-5.5-3.5-9S9.7 5.5 12 3z"/></svg>';
  function mpChatLinkIcon(icon, key) {
    var logos = window.MPSocialLogos;
    var logo = logos && Object.hasOwn(logos,key) && logos[key];
    icon.innerHTML = (logo || MP_LINK_GLOBE).replace("<svg ", '<svg data-ph="skip" ');
  }
  document.addEventListener("load",function(event){
    if(event.target.tagName !== "SCRIPT" || !/\/js\/social-logos\.js(?:\?|$)/.test(event.target.src))return;
    document.querySelectorAll(".chat-embed-icon[data-link-brand]").forEach(function(icon){
      mpChatLinkIcon(icon,icon.dataset.linkBrand);
    });
  },true);
  function mpChatLinks(text, embed, arriving, privateChat) {
    text = String(text || "");
    if (!/(?:https?:\/\/|www\.)/i.test(text)) return null;
    var pattern = /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi, match, saved = mpChatWebURL(embed?.url);
    var globe = mpGlobePostMatch(text), last = 0, caption = "", cards = [], seen = new Set();
    while ((match = pattern.exec(text))) {
      var raw = match[0].replace(/[.,;:!?]+$/, ""), url = mpChatWebURL(/^www\./i.test(raw) ? "https://" + raw : raw);
      if (!url || (globe && globe.index === match.index)) continue;
      caption += text.slice(last, match.index);
      last = match.index + raw.length;
      if (seen.has(url.href)) continue;
      seen.add(url.href);
      var host = url.host.replace(/^www\./i, ""), meta = arriving?.get(url.href) || (saved?.href === url.href ? embed : null);
      var title = typeof meta?.title === "string" ? meta.title.trim().slice(0,160) : "";
      var shortHost = url.hostname.replace(/^www\./i, "");
      var source = Object.hasOwn(MP_LINK_SOURCES,shortHost) ? MP_LINK_SOURCES[shortHost] : null;
      if (!title && source) title = source[0] === "instagram" && /^\/reels?\//i.test(url.pathname) ? "Instagram Reel" : source[1];
      var desc = typeof meta?.desc === "string" ? meta.desc.trim().slice(0,220) : "";
      var kind = meta?.kind === "social" || meta?.kind === "music" ? meta.kind : "";
      var provider = typeof meta?.provider === "string" ? meta.provider.trim().slice(0,60) : "";
      var author = kind === "social" && typeof meta?.author === "string" ? meta.author.trim().slice(0,80) : "";
      var duplicate = function(a,b){ return a.toLowerCase() === b.toLowerCase(); };
      if (duplicate(desc,title) || (author && duplicate(desc,author))) desc = "";
      if (author && !duplicate(author,title) && (!title || title === source?.[1] || duplicate(title,provider) || duplicate(title,shortHost))) {
        title = author;
      }
      if (author && (duplicate(author,title) || duplicate(author,provider))) author = "";
      var thumb = meta && title ? mpChatWebURL(meta.thumb) : null;
      var local = thumb && (thumb.origin === location.origin && /^\/img\//.test(thumb.pathname) ||
          thumb.origin === "https://api.misereperdue.com" && (/^\/api\/media\/[A-Za-z0-9]+$/.test(thumb.pathname) ||
            !thumb.search && !thumb.hash && /^\/api\/preview-art\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(thumb.pathname)));
      // Public chat can show recognized media-CDN previews. DMs never contact
      // third parties merely to paint a link card; use metadata and local art.
      var publicMedia = !privateChat && thumb && !thumb.search && !thumb.hash && (
        source?.[0] === "youtube" && thumb.origin === "https://i.ytimg.com" && /^\/vi\/[A-Za-z0-9_-]{11}\/(?:mqdefault|hqdefault|sddefault|maxresdefault|default)\.jpg$/.test(thumb.pathname) ||
        source?.[0] === "spotify" && thumb.origin === "https://i.scdn.co" && /^\/image\/[a-f0-9]{40}$/.test(thumb.pathname));
      var date = kind === "social" && typeof meta?.publishedAt === "string" ? meta.publishedAt.trim().slice(0,45).replace(/^(\d{4}-\d{2}-\d{2})T.*$/, "$1") : "";
      cards.push({url:url.href, title:title || host, site:kind ? ((source?.[1] || provider || host) + (date ? " · " + date : "")) :
        title ? host : (url.pathname !== "/" ? url.pathname.slice(0,100) : "Open link"),
        desc:desc, author:author, kind:kind, brand:source?.[0], rich:!!(meta?.desc||meta?.author||meta?.thumb||meta?.title&&!duplicate(meta.title,source?.[1]||host)), thumb:local || publicMedia ? thumb.href : null});
    }
    if (!cards.length) return null;
    caption = (caption + text.slice(last)).replace(/[ \t]{2,}/g, " ").trim();
    return {cards:cards, text:/^[\s.,;:!?()–—-]*$/.test(caption) ? "" : caption};
  }
  // Resolve only recognizable public posts/tracks from DMs. Drop tracking,
  // fragments, and arbitrary query data before asking the first-party Worker.
  function mpDMPublicPreviewURL(value) {
    const u=mpChatWebURL(value);
    if(!u||u.protocol!=="https:"||u.port||u.hash||u.href.length>2048||
       [...u.searchParams.keys()].some(k=>/token|secret|password|signature|auth|^key$/i.test(k)))return null;
    const h=u.hostname.replace(/^(www|m)\./,""), p=u.pathname;
    let canonical=null;
    if(/^(x\.com|twitter\.com|mobile\.twitter\.com)$/.test(h)){
      // Accept copied post permalinks as well as links copied in X’s photo viewer.
      const post=/^\/(?:(?:([A-Za-z0-9_]{1,15})\/status)|i\/web\/status)\/(\d{5,25})(?:\/photo\/[1-4])?\/?$/i.exec(p);
      if(post)canonical="https://x.com/"+(post[1] ? post[1]+"/status/" : "i/web/status/")+post[2];
    }else if(h==="instagram.com"&&/^\/(?:p|reel|tv)\/[A-Za-z0-9_-]{5,32}\/?$/.test(p))
      canonical="https://www.instagram.com"+p.replace(/\/?$/,"/");
    else if(h==="youtube.com"||h==="youtu.be"){
      const video=h==="youtu.be" ? /^\/([A-Za-z0-9_-]{11})\/?$/.exec(p)?.[1] :
        p==="/watch" ? u.searchParams.get("v") : /^\/(?:shorts|live)\/([A-Za-z0-9_-]{11})\/?$/.exec(p)?.[1];
      if(/^[A-Za-z0-9_-]{11}$/.test(video||""))canonical="https://www.youtube.com/watch?v="+video;
    }else if(h==="music.apple.com"&&/^\/[a-z]{2}\/(?:song|album)\/(?:[^/%]{1,150}\/)?\d{5,18}\/?$/i.test(decodeURI(p))){
      const track=u.searchParams.get("i");
      if(/\/album\//i.test(p)&&!/^\d{5,18}$/.test(track||""))return null;
      canonical="https://music.apple.com"+p+(track&&/^\d{5,18}$/.test(track)?"?i="+track:"");
    }else if(h==="open.spotify.com"&&/^\/(?:intl-[a-z-]+\/)?track\/[A-Za-z0-9]{22}\/?$/.test(p))
      canonical="https://open.spotify.com"+p.replace(/^\/intl-[a-z-]+/,"").replace(/\/$/,"");
    else if((h==="spotify.link"||h==="on.soundcloud.com")&&/^\/[A-Za-z0-9]{4,32}\/?$/.test(p))
      canonical="https://"+h+p;
    else if(h==="soundcloud.com"&&/^\/[a-z0-9_-]{1,70}\/[a-z0-9_-]{1,140}\/?$/i.test(p))
      canonical="https://soundcloud.com"+p.replace(/\/$/,"");
    return canonical;
  }
  const mpDMPreviewWatch=new Map(), mpDMPreviewCache=new Map();
  let mpDMPreviewObserver,mpDMPreviewTimer=0,mpDMPreviewBusy=false,mpDMPreviewNext=0,mpDMPreviewToken=null;
  function mpWatchDMPreview(card,message,meta) {
    if(!window.IntersectionObserver||!message.threadId||!message.id||message.id.startsWith("opt-")||
       message.expiresAt!=null||message.private||message.to||meta.rich)return;
    let target;
    try{target=mpDMPublicPreviewURL(meta.url);}catch(_){return;}
    if(!target)return;
    if(!mpDMPreviewObserver)mpDMPreviewObserver=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const row=mpDMPreviewWatch.get(entry.target);
        if(row)row.visible=entry.isIntersecting;
      }
      mpQueueDMPreview();
    });
    // Bound references even when old history is paged out before intersection.
    while(mpDMPreviewWatch.size>=144){
      const oldest=mpDMPreviewWatch.keys().next().value;
      mpDMPreviewObserver.unobserve(oldest);mpDMPreviewWatch.delete(oldest);
    }
    mpDMPreviewWatch.set(card,{target,message,visible:false});
    mpDMPreviewObserver.observe(card);
  }
  function mpQueueDMPreview() {
    if(mpDMPreviewTimer||mpDMPreviewBusy||!mpDMPreviewWatch.size||!d||document.hidden)return;
    mpDMPreviewTimer=setTimeout(mpResolveDMPreview,Math.max(250,mpDMPreviewNext-Date.now()));
  }
  function mpDMPreviewActive(card,rec,token) {
    return !!token&&d===token&&!document.hidden&&card.isConnected&&
      mpCurrentTypingLane()===rec.message.threadId&&De[rec.message.id]===rec.message&&
      !rec.message.deleted&&!window.MPDM?.isRevoked?.(rec.message.threadId);
  }
  async function mpResolveDMPreview() {
    mpDMPreviewTimer=0;
    const token=d;
    for(const [card,rec] of mpDMPreviewWatch){
      if(!card.isConnected){mpDMPreviewObserver.unobserve(card);mpDMPreviewWatch.delete(card);continue;}
      if(!rec.visible||!mpDMPreviewActive(card,rec,token))continue;
      mpDMPreviewObserver.unobserve(card);mpDMPreviewWatch.delete(card);
      mpDMPreviewBusy=true;
      try{
        const now=Date.now();
        let result=mpDMPreviewCache.get(rec.target);
        if(!result||result.until<=now){
          mpDMPreviewNext=now+2250;
          try{
            const response=await E("/api/unfurl?url="+encodeURIComponent(rec.target),{token,priority:"low",quiet:true});
            if(response?.error==="slow down")mpDMPreviewNext=now+60000;
            result={embed:response?.ok?response.embed:null,until:now+(response?.embed?600000:120000)};
          }catch(error){
            if(error?.status===429)mpDMPreviewNext=now+60000;
            result={embed:null,until:now+120000};
          }
          if(d===token){
            mpDMPreviewCache.delete(rec.target);mpDMPreviewCache.set(rec.target,result);
            if(mpDMPreviewCache.size>96)mpDMPreviewCache.delete(mpDMPreviewCache.keys().next().value);
          }
        }
        if(result.embed&&mpDMPreviewActive(card,rec,token)){
          const message=rec.message;
          const embed={...result.embed,url:card.href};
          if(!message._linkPreviews)message._linkPreviews=new Map();
          message._linkPreviews.set(card.href,embed);
          const meta=mpChatLinks(message.text,message.embed,message._linkPreviews,true)?.cards.find(item=>item.url===card.href);
          const replacement=mpChatLinkCard(meta);
          if(replacement){
            const mark=mpCaptureTranscriptPosition(card.closest(".chat-msg"));
            replacement.style.display=card.style.display;
            card.replaceWith(replacement);
            mpRestoreTranscriptPosition(mark);
          }
        }
      }finally{
        mpDMPreviewBusy=false;
      }
      // Continue on a later tick even after a cache hit; don't lay out a burst
      // of cards during a scroll or navigation frame.
      for(const [next,entry] of mpDMPreviewWatch){
        if(entry.visible&&mpDMPreviewActive(next,entry,d)){mpQueueDMPreview();break;}
      }
      return;
    }
  }
  document.addEventListener("mp-auth",()=>{
    if(mpDMPreviewToken===d)return;
    mpDMPreviewToken=d;
    if(mpDMPreviewTimer)clearTimeout(mpDMPreviewTimer);
    mpDMPreviewTimer=0;mpDMPreviewNext=0;
    mpDMPreviewObserver?.disconnect();mpDMPreviewWatch.clear();mpDMPreviewCache.clear();
  });
  document.addEventListener("mp-chat-view-change",mpQueueDMPreview);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)mpQueueDMPreview();});
  function mpChatLinkCard(preview) {
    if (!preview) return null;
    var link = document.createElement("a");
    link.className = "chat-embed";
    if (preview.kind) link.dataset.embedKind = preview.kind;
    link.href = preview.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    var icon = document.createElement("span");
    icon.className = "chat-embed-icon";
    icon.setAttribute("aria-hidden", "true");
    if (preview.brand) icon.dataset.linkBrand = preview.brand;
    mpChatLinkIcon(icon,preview.brand);
    if (preview.thumb) {
      var img = document.createElement("img");
      link.classList.add("has-preview-art");
      img.className = "chat-embed-thumb";
      img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.onerror = function () { img.remove(); link.classList.remove("has-preview-art"); };
      img.src = preview.thumb;
      link.appendChild(img);
    }
    link.appendChild(icon);
    var copy = document.createElement("span");
    copy.className = "chat-embed-tx";
    var title = document.createElement("strong"), site = document.createElement("small");
    title.className = "chat-embed-t"; title.textContent = preview.title;
    site.className = "chat-embed-p"; site.textContent = preview.site;
    copy.appendChild(title);
    if (preview.author) {
      var author = document.createElement("span");
      author.className = "chat-embed-author"; author.textContent = preview.author;
      copy.appendChild(author);
    }
    if (preview.desc) {
      var desc = document.createElement("span");
      desc.className = "chat-embed-desc"; desc.textContent = preview.desc;
      copy.appendChild(desc);
    }
    copy.appendChild(site);
    link.appendChild(copy);
    return link;
  }
  var mpDMOlderHistory = new Map(), mpDeletedChatIds = new Set(), mpDMOlderFrame = 0, mpDMOlderTimer = 0;
  var Ue = [],
    De = Object.create(null),
    ze = !1;
  function plainChatText(text){return x(text);}
  var mpTimedRows=new Map(),mpTimedWake=0;
  function mpTrackExpiry(row) {
    if(mpTimedRows.has(row.id))return;
    mpTimedRows.set(row.id,row.expiresAt);mpScheduleExpiry();
  }
  function mpScheduleExpiry() {
    clearTimeout(mpTimedWake);
    let next=Infinity;
    for(const at of mpTimedRows.values())next=Math.min(next,at);
    if(Number.isFinite(next))mpTimedWake=setTimeout(mpExpireVisible,Math.max(0,next-Date.now()));
  }
  function mpExpireVisible() {
    const now=Date.now(), gone=[...mpTimedRows].filter(([,at])=>at<=now);
    if(gone.length){
      const list=Le(), mark=mpCaptureTranscriptPosition(list?.querySelector('.chat-msg[data-id="'+CSS.escape(gone[0][0])+'"]'));
      for(const [id] of gone)Ze(id);
      if(list)mpGroupMsgs(list,window.MPDM?.target?.());
      mpRestoreTranscriptPosition(mark);
      qe();
    }
    mpScheduleExpiry();
  }
  addEventListener("pageshow",mpExpireVisible);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)mpExpireVisible();});
  function mpIsGrimReply(row){
    return row?.grimAsk===true&&row.user?.toLowerCase()==="grim"&&!!row.replyTo;
  }
  // The HTTP request or socket envelope owns the lane, never a row's payload.
  function mpDMRowMatches(id,row) {
    return !!row?.id && !row.private && !row.to && (row.threadId==null || row.threadId===id) &&
      !window.MPDM?.isClearedMessage?.(id,row);
  }
  function mpScopedDMMessage(id,row) {
    if (!/^[a-z0-9-]{6,40}$/.test(id||"") || window.MPDM?.isRevoked?.(id) || !mpDMRowMatches(id,row)) return null;
    return row.threadId===id ? row : {...row,threadId:id};
  }
  function Fe(e, t, place) {
    if (e?.threadId && (!mpDMRowMatches(e.threadId,e) || window.MPDM?.isRevoked?.(e.threadId))) return;
    if(e?.grimAsk||e?.cid&&mpGrimAsks?.has(e.cid))mpObserveAskRow(e);
    if (e && e.id && !e.deleted && !u[e.id]) {
      const ephemeral=e.expiresAt!=null;
      const plain=ephemeral||e.grimAsk===true;
      if(ephemeral&&!window.MPChatCommands?.live(e))return;
      if(ephemeral)mpTrackExpiry(e);
      ((u[e.id] = !0), (De[e.id] = e));
      for (var n = 0; n < Ue.length; n++)
        if (Ue[n] && Ue[n].id === e.id) {
          Ue.splice(n, 1);
          break;
        }
      (e.user && (e.threadId||"room")===mpTypingLane && !e.private && !e.to && Ge[e.user] && (delete Ge[e.user], nt()),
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
          var gC = !plain && !e.media && mpGifEl(e.text);
          var linkMine = !plain && !gC && !e.poll && mpChatLinks(e.text, e.embed, e._linkPreviews, !!(e.threadId || e.private || e.to));
          var l = gC ? "" : linkMine ? linkMine.text : e.text;
          i.className = "chat-bubble" + (e.media ? " chat-bubble-media" : "");
          var c = gC || He(e.media),
            cP = mpPhotoCard(c);
          cP && !l && !linkMine ? ((i.className = "chat-bubble chat-photo-only"), i.appendChild(cP)) : !cP && c && i.appendChild(c);
          if (l) {
            var d = document.createElement("div");
            ((d.className = "chat-text"), (d.innerHTML = plain ? plainChatText(l) : _e(l)), i.appendChild(d));
          }
          if (linkMine) { if (!l && (!e.media || cP)) i.classList.add("chat-link-only"); linkMine.cards.forEach(function (card) { const node=mpChatLinkCard(card);i.appendChild(node);mpWatchDMPreview(node,e,card); }); }
          F(e.user) && Z(i); V(e.user) && W(i);
          if (cP && (l || linkMine)) {
            ((i.className = "chat-bubble"), o.classList.add("chat-photo-text"));
            var cW = document.createElement("div");
            ((cW.className = "chat-photo-col"), cW.appendChild(cP), cW.appendChild(i), mpMineMain(o, e).appendChild(cW));
          } else (!plain && !e.media && (!linkMine || mpMusicRef(e.text)) && mpNowListening(i, e.text, e.user, o), !plain && mpGlobeEmbed(i, e.text), mpMineMain(o, e).appendChild(i));
          var f = J(e.user, e.avatar, "sm", void 0 !== e.av ? e.av : X()),
            g = _(e);
          (g && f.insertAdjacentHTML("beforeend", g), ee(f, e.user, true), o.appendChild(f));
        } else {
          const grimReply=mpIsGrimReply(e);
          if(grimReply)o.setAttribute("data-grim-reply","");
          const botAvatar=grimReply&&window.MPGrimDM?.messageAvatar?.();
          const b=botAvatar||J(e.user,e.avatar,null,e.av);
          if(!grimReply){
            const badge=_(e);
            if(badge)b.insertAdjacentHTML("beforeend",badge);
            ee(b,e.user,true);
          }
          o.appendChild(b);
          var w = document.createElement("div");
          w.className = "chat-msg-main";
          var C = document.createElement("div");
          C.className = "chat-msg-head";
          var x = document.createElement("strong");
          ((x.textContent = mpName(e.user) || "?"), C.appendChild(x));
          if(grimReply)C.insertAdjacentHTML("beforeend",M("robot"));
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
          var gL = !plain && !e.media && mpGifEl(e.text);
          var linkPeer = !plain && !gL && !e.poll && mpChatLinks(e.text, e.embed, e._linkPreviews, !!(e.threadId || e.private || e.to));
          var S = gL ? "" : linkPeer ? linkPeer.text : e.text;
          k.className = "chat-bubble" + (e.media ? " chat-bubble-media" : "");
          var L = gL || He(e.media),
            LP = mpPhotoCard(L);
          LP && !S && !linkPeer ? ((k.className = "chat-bubble chat-photo-only"), k.appendChild(LP)) : !LP && L && k.appendChild(L);
          LP && (S || linkPeer) && ((k.className = "chat-bubble"), o.classList.add("chat-photo-text"), w.appendChild(LP));
          if (S) {
            const bodyText = document.createElement("div");
            ((bodyText.className = "chat-text"), (bodyText.innerHTML = plain ? plainChatText(S) : _e(S)), k.appendChild(bodyText));
          }
          if (linkPeer) { if (!S && (!e.media || LP)) k.classList.add("chat-link-only"); linkPeer.cards.forEach(function (card) { const node=mpChatLinkCard(card);k.appendChild(node);mpWatchDMPreview(node,e,card); }); }
          F(e.user) && Z(k); V(e.user) && W(k);
          (!plain && !e.media && (!linkPeer || mpMusicRef(e.text)) && mpNowListening(k, e.text, e.user, o), !plain && mpGlobeEmbed(k, e.text), w.appendChild(k), o.appendChild(w));
          if(grimReply&&e.actorId==="service:grim"&&!ephemeral&&!e.private&&!e.to){
            const card=window.MPGrimDM?.imageCard?.(e.image);
            if(card)k.replaceWith(card);
          }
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
          var lane = e.threadId ? '.chat-msg[data-dm="' + CSS.escape(e.threadId) + '"][data-id]' : ".chat-msg:not(.chat-typing-msg):not([data-dm])";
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
    var pending = [], deferred = [];
    rows.forEach(function (row) {
      row.querySelectorAll(".chat-text:not([data-clamped])").forEach(function (text) {
        text.dataset.clamped = "1";
        var ready = window.MPChatEmoji?.prepareMessage?.(text);
        if (ready) deferred.push(ready.then(function () { return text; }));
        else pending.push(text);
      });
    });
    mpMeasureClamp(pending);
    if (deferred.length) Promise.all(deferred).then(function (texts) {
      mpMeasureClamp(texts.filter(function (text) { return text.isConnected; }));
    });
  }
  var chatFitObserver, chatFitFrame=0;
  function chatFitCandidate(text) {
    return text.childNodes.length === 1 && text.firstChild.nodeType === Node.TEXT_NODE &&
      !text.classList.contains("mp-ep-only") &&
      !text.closest(".chat-bubble-media,.chat-bubble:has(.chat-media,.chat-photo-card,.chat-embed,.chat-np-card),.pw-echo");
  }
  function chatFittedWidth(text,range) {
    if (text.clientHeight < 30 || !text.offsetWidth) return 0;
    range.selectNodeContents(text);
    var rects=Array.from(range.getClientRects()).filter(function (r) { return r.width>0; });
    if (rects.length < 2 || rects.length > 3) return 0;
    // Leave mixed visual runs to native layout; ordinary wrapped text has one box per line.
    for (var i=1;i<rects.length;i++) if (rects[i].top < rects[i-1].bottom-1) return 0;
    var outer=text.getBoundingClientRect().width;
    if (!outer) return 0;
    var line=Math.max.apply(null,rects.map(function (r) { return r.width; }));
    var target=Math.ceil(line*text.offsetWidth/outer)+1;
    return text.clientWidth-target>=6 ? target : 0;
  }
  function chatFitOnResize() {
    if (!chatFitObserver && window.ResizeObserver) {
      function queue() {
        if (chatFitFrame) return;
        chatFitFrame=requestAnimationFrame(function () {
          chatFitFrame=0;
          var width=String(c.clientWidth);
          var stale=Array.from(c.querySelectorAll(".chat-text[data-chat-fit]:not(.clamped)")).filter(function (text) {
            return text.dataset.chatFit!==width && text.offsetWidth;
          });
          if (!stale.length) return;
          stale.forEach(function (text) { text.style.maxInlineSize=""; });
          var range=document.createRange(), sizes=stale.map(function (text) { return chatFittedWidth(text,range); });
          stale.forEach(function (text,i) {
            text.dataset.chatFit=width;
            if (sizes[i]) text.style.maxInlineSize=sizes[i]+"px";
          });
        });
      }
      chatFitObserver=new ResizeObserver(queue);
      chatFitObserver.observe(c);
      document.addEventListener("mp-chat-view-change",queue);
    }
  }
  function mpMeasureClamp(pending) {
    if (!pending.length) return;
    pending.forEach(function (text) { text.classList.add("clamped"); });
    // Read all line boxes in the same layout pass as the existing clamp check.
    var range=document.createRange(), width=String(c.clientWidth);
    var states=pending.map(function (text) {
      if (text.scrollHeight>text.clientHeight+4) return {overflow:true};
      if (!chatFitCandidate(text)) return {overflow:false};
      return {fit:true,width:chatFittedWidth(text,range)};
    });
    pending.forEach(function (text,i) {
      var state=states[i];
      if (state.overflow) inlineExpand(text);
      else {
        text.classList.remove("clamped");
        if (state.fit) {
          text.dataset.chatFit=width;
          if (state.width) text.style.maxInlineSize=state.width+"px";
          chatFitOnResize();
        }
      }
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
        if(bottom<=innerHeight&&delta>0)mpChatScrollBy(delta,matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth");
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
    if ((!pending && current.length < 4 && sorted.length > coldLimit) || (pending && !current.length)) {
      if (!pending) mpDMOlderHistory.set(id,pending=new Map());
      sorted.slice(0,-coldLimit).forEach(function(m){if(!known.has(String(m.id)))stash(m);});
      var latest = sorted.slice(-coldLimit);
      latest.forEach(function(m){pending.delete(String(m.id));});
      return latest;
    }
    if (!pending) return sorted;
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
  function mpParkInactiveDM(id, evict) {
    // The thread has closed. Keep a bounded warm DOM; its older messages
    // remain in the same authoritative model and anchored history pipeline.
    if (!id || window.MPDM?.target() || mpKeyboardHistory ||
        window.__chatBatchLoading || document.getSelection()?.isCollapsed === false ||
        document.activeElement?.closest(".chat-inputrow") || c?.querySelector("#msg-popup,.chat-zoom")) return false;
    var box=Le();
    if (!box) return false;
    var rows=Array.from(box.querySelectorAll('.chat-msg[data-dm="' + CSS.escape(id) + '"][data-id]'));
    if (rows.length <= (evict ? 0 : 36) || rows.some(row=>row.dataset.id.startsWith("opt-") ||
        row.contains(document.activeElement) || Array.from(row.querySelectorAll("video,audio")).some(media=>!media.paused))) return false;
    var cut=Math.min(32,rows.length-(evict ? 0 : 28));
    // Never split a visible photo stack at the new window boundary.
    while (cut>0 && rows[cut]?.classList.contains("chat-photo-follow")) cut--;
    if (!cut) return false;
    var older=rows.slice(0,cut), records=older.map(row=>De[row.dataset.id]);
    if (records.some((record,i)=>!record?.id || record.threadId!==id || record.id!==older[i].dataset.id)) return false;
    var queued=mpDMOlderHistory.get(id);
    if (!queued) mpDMOlderHistory.set(id,queued=new Map());
    older.forEach((row,i)=>{
      queued.set(row.dataset.id,records[i]); // Keep the live record; reactions/expiry still reconcile.
      row.remove();
    });
    // Its first retained text bubble may have belonged to a now-parked run.
    if (cut < rows.length) mpGroupMsgs(box,id);
    return rows.length-cut>(evict ? 0 : 36);
  }
  function mpQueueOlderDM() {
    if (window.MPDM?.isReturning?.()) return;
    if (!mpDMOlderFrame && window.MPDM?.target() && mpDMOlderHistory.get(MPDM.target())?.size)
      mpDMOlderFrame=requestAnimationFrame(mpFillOlderDM);
  }
  function mpFillOlderDM() {
    mpDMOlderFrame=0;
    // The outgoing route has re-seated the document to the inbox scroll
    // position. That artificial near-top is not a request to build history.
    if (window.MPDM?.isReturning?.()) return;
    var id=window.MPDM?.target(), pending=mpDMOlderHistory.get(id), box=Le();
    if (!id || !pending?.size || !box || !c.closest("#journal.on") ||
        box.getAttribute("aria-busy")==="true" || window.__chatBatchLoading ||
        mpChatScrollRoot().scrollTop > Math.max(450,innerHeight*.8)) return;
    var elapsed=Date.now()-mpLastScroll;
    if (elapsed<110) {
      clearTimeout(mpDMOlderTimer);
      mpDMOlderTimer=setTimeout(mpQueueOlderDM,115-elapsed);
      return;
    }
    var reading=mpCaptureTranscriptPosition();
    var batch=Array.from(pending.values()).sort(function(a,b){return(a.ts||0)-(b.ts||0);}).slice(-18).map(function(m){
      var latest=De[m.id];
      // A previously rendered row can receive a newer socket reaction while
      // parked, even after a snapshot replaced its staged record.
      return u[m.id] && latest?.threadId===id ? Object.assign({},m,{reactions:latest.reactions}) : m;
    });
    batch.forEach(function(m){pending.delete(String(m.id));});
    if (!pending.size) mpDMOlderHistory.delete(id);
    mpIngestDM(id,batch,false);
    document.dispatchEvent(new CustomEvent("mp-chat-older-dm",{detail:id}));
    mpRestoreTranscriptPosition(reading);
  }
  window.addEventListener("scroll",mpQueueOlderDM,{passive:true});
  function mpIngestDM(id, list, snapshot) {
    var bx = Le();
    if(!bx||window.MPDM?.isRevoked?.(id))return;
    var base='.chat-msg[data-dm="' + CSS.escape(id) + '"][data-id]';
    var current = Array.from(bx.querySelectorAll(base));
    var known = new Set(current.map(function (node) { return node.dataset.id; }));
    var sorted = (list || []).filter(function (m) { return mpDMRowMatches(id,m) && !m.deleted && (m.expiresAt==null||window.MPChatCommands?.live(m)) && !mpDeletedChatIds.has(String(m.id)); }).sort(function (x,y) { return (x.ts||0)-(y.ts||0); });
    if (snapshot) {
      sorted = mpStageOlderDM(id,sorted,current,known);
      if (mpDMOlderHistory.get(id)?.size === 0) mpDMOlderHistory.delete(id);
      else if (current.length) mpQueueOlderDM();
    }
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
        var message = m.threadId===id ? m : {...m,threadId:id};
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
    var visible = rec.lane ? window.MPDM?.target() === rec.lane : !c.classList.contains("dmx-on");
    // The server may seat this optimistic bubble at an earlier timestamp.
    // Its move can shift a visible neighbor even with no total-height change.
    var reading = node && visible && c.closest("#journal.on") && !window.__chatBatchLoading &&
      mpCaptureTranscriptPosition(node);
    delete We[e.cid];rec.settle();
    if(e.deleted){Ze(prev);mpRestoreTranscriptPosition(reading);return true;}
    if(!node){delete De[prev];delete u[prev];return false;}
    if(u[e.id]&&e.id!==prev){node.remove();delete De[prev];delete u[prev];mpGroupNow(Le()?.firstElementChild);mpRestoreTranscriptPosition(reading);return true;}
    node.setAttribute("data-id",e.id);if(e.ts)node.setAttribute("data-ts",String(e.ts));
    if(e.threadId)document.dispatchEvent(new CustomEvent("mp-chat-row-confirmed",{detail:e.threadId}));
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
    mpRestoreTranscriptPosition(reading);
    return true;
  }
  function Ze(e) {
    var key=String(e);
    if(mpTimedRows.delete(key))mpScheduleExpiry();
    mpDeletedChatIds.add(key);
    Ue=Ue.filter(row=>row?.id!==key);
    if (mpDeletedChatIds.size>512) mpDeletedChatIds.delete(mpDeletedChatIds.values().next().value);
    mpDMOlderHistory.forEach(function (rows) { rows.delete(key); });
    var t = c.querySelector('.chat-msg[data-id="' + CSS.escape(e) + '"]');
    // The HTTP acknowledgement and socket echo may arrive in either order.
    const local=t&&mpLocalDeletes.get(key)===t;
    const motion=local?mpReadDeleteMotion(t):null;
    const list=t?.parentElement;
    // Removing a photo changes an existing deck. Removing a row between
    // two photos may also make them adjacent for the first time.
    function neighbor(row, key) {
      for (var next=row?.[key];next;next=next[key]) {
        if (next.matches(".chat-msg:not(.chat-typing-msg)")) return next;
      }
    }
    const regroup=list&&(t.classList.contains("chat-photo-stacked")||
      (neighbor(t,"previousElementSibling")?.querySelector(".chat-photo-only")&&
       neighbor(t,"nextElementSibling")?.querySelector(".chat-photo-only")));
    if(local)mpLocalDeletes.delete(key);
    if(t&&mpMessageActions?.row===t)mpCloseMessageActions();
    (t && t.parentNode && t.parentNode.removeChild(t), u[e] && delete u[e], De[e] && delete De[e]);
    if(regroup)mpPhotoStack(list);
    if(c.querySelector(".chat-reply-quote"))mpResyncQuotes(key);
    document.dispatchEvent(new CustomEvent("mp-chat-reply-removed",{detail:key}));
    if(motion&&list?.isConnected){
      mpGroupMsgs(list,t.dataset.dm);
      mpRestoreTranscriptPosition(motion.mark);
      mpPlayDeleteMotion(motion);
    }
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
  // Match the Worker's 10/minute socket budget. Refresh before expiry
  // without exhausting the budget and disappearing during a long draft.
  const mpTypingInterval=6100, mpTypingLifetime=7400, mpGrimTypingDelay=650;
  let mpTypingLane=null, mpTypingCapSocket=null;
  var mpGrimAsks=new Map(),mpGrimTyping=new Map(),mpGrimAskWake=0;
  function mpAskGrimCurrent(id,token){
    return !!token&&d===token&&!mpPM.to&&!!c.closest("#journal.on")&&
      (id?window.MPDM?.target?.()===id&&!window.MPDM?.isRevoked?.(id):c.classList.contains("dmx-room"));
  }
  function mpAskGrimDots(key,lane,active,until){
    clearTimeout(mpGrimAskWake);
    if(active){
      if(mpGrimTyping.size>=64)mpGrimTyping.delete(mpGrimTyping.keys().next().value);
      const now=Date.now();
      mpGrimTyping.set(key,{lane,showAt:mpGrimTyping.get(key)?.showAt??now+mpGrimTypingDelay,until:Number.isFinite(until)?Math.min(now+60000,until):now+55000});
    }else mpGrimTyping.delete(key);
    function tick(){
      clearTimeout(mpGrimAskWake);
      let next=Infinity, now=Date.now();
      for(const [k,typing] of mpGrimTyping){
        if(typing.until<=now)mpGrimTyping.delete(k);
        else next=Math.min(next,typing.until,typing.showAt>now?typing.showAt:Infinity);
      }
      if(next<Infinity)mpGrimAskWake=setTimeout(tick,Math.max(1,next-now));
      queueMicrotask(nt);
    }
    tick();
  }
  function mpReceiveGrimTyping(evt){
    const id=evt.threadId||null;
    if(!d||!s||id&&window.MPDM?.isRevoked?.(id)||!/^[a-z0-9_-]{1,80}$/i.test(evt.questionId||"")||typeof evt.active!=="boolean")return;
    mpAskGrimDots("socket:"+(id||"room")+":"+evt.questionId,id||"room",evt.active,evt.until);
  }
  function mpObserveAskRow(row){
    if(mpIsGrimReply(row)){
      const id=row.threadId||"room";
      mpAskGrimDots("socket:"+id+":"+row.replyTo,id,false);
      for(const rec of mpGrimAsks.values())if(rec.laneKey===id&&rec.questionId===row.replyTo)mpFinishAskGrim(rec);
    }
    const rec=mpGrimAsks.get(row.cid);
    if(rec?.token===d&&rec.laneKey===(row.threadId||"room")&&row.user?.toLowerCase()===rec.user.toLowerCase()){
      rec.questionId=row.id;rec.accepted?.();rec.accepted=null;
      if(rec.status==="uncertain"||rec.status==="failed")queueMicrotask(()=>mpPaintAskFailure(rec));
    }
  }
  function mpFinishAskGrim(rec){
    if(rec.finished)return;
    rec.finished=true;
    mpGrimAsks.delete(rec.clientId);
    mpAskGrimDots("local:"+rec.clientId,rec.laneKey,false);
    rec.control?.remove();rec.control=null;
  }
  function mpPaintAskFailure(rec){
    if(rec.finished||!mpAskGrimCurrent(rec.id,rec.token)||!rec.questionId)return;
    const row=c.querySelector('.chat-msg[data-id="'+CSS.escape(rec.questionId)+'"].mine');
    if(!row)return;
    rec.control?.remove();
    const canRetry=rec.status==="uncertain"||rec.canRetry;
    const note=document.createElement(canRetry?"button":"span");
    note.className="chat-failed";
    note.textContent=rec.status==="uncertain"?"Grim delivery unconfirmed · Check again":
      rec.canRetry?"Grim couldn’t reply · Retry":"Grim couldn’t reply";
    const pin=Se();
    if(canRetry){
      note.type="button";
      note.addEventListener("mousedown",event=>{if(event.button===0&&mpChatTyping())event.preventDefault();});
      note.addEventListener("click",event=>{event.stopPropagation();mpRunAskGrim(rec,rec.canRetry);});
    }
    (row.querySelector(".chat-msg-main")||row).appendChild(note);rec.control=note;
    if(pin)Ae(true);
    else qe();
  }
  function mpAskGrimStart(args){
    let rec=[...mpGrimAsks.values()].find(r=>r.token===args.token&&r.id===args.id&&r.text===args.text);
    if(!rec){
      for(const [key,old] of mpGrimAsks)if(old.token!==args.token||!old.running&&Date.now()-old.at>24*3600000)mpGrimAsks.delete(key);
      if(mpGrimAsks.size>=32){args.notice("Too many unconfirmed Grim questions.");return;}
      rec={...args,clientId:crypto.randomUUID(),laneKey:args.id||"room",at:Date.now()};
      mpGrimAsks.set(rec.clientId,rec);
    }else{rec.accepted=args.accepted;rec.notice=args.notice;}
    mpRunAskGrim(rec,rec.canRetry);
  }
  async function mpRunAskGrim(rec,retry){
    if(rec.running||rec.finished||!mpAskGrimCurrent(rec.id,rec.token))return;
    const {commands,lane,id,text,token,clientId,laneKey}=rec;
    rec.running=true;rec.control?.remove();rec.control=null;
    const canSend=()=>mpAskGrimCurrent(id,token);
    const api=(path,opts)=>E(path,{...opts,quiet:true});
    const onStart=()=>mpAskGrimDots("local:"+clientId,laneKey,true);
    const valid=row=>typeof row?.id==="string"&&/^[a-z0-9_-]{1,80}$/i.test(row.id)&&typeof row.text==="string"&&Number.isSafeInteger(row.ts)&&
      (row.threadId==null||row.threadId===id)&&!row.private&&!row.to;
    const paint=row=>{
      const message=id?mpScopedDMMessage(id,row):row;
      if(!message)return;
      if(id&&!message.deleted)document.dispatchEvent(new CustomEvent("mp-dm",{detail:{t:"dm_msg",threadId:id,m:message}}));
      if(canSend())Fe(message);
    };
    try{
      let result=await commands.askGrim({lane,id,text,token,clientId,api,canSend,onStart,retry});
      // A reload/refresh is not itself permission to rerun the model.
      for(let poll=0;poll<8&&result?.pending===true&&!rec.finished&&canSend();poll++){
        await new Promise(resolve=>setTimeout(resolve,1800));
        if(!rec.finished&&canSend())result=await commands.askGrim({lane,id,text,token,clientId,api,canSend,onStart});
      }
      if(rec.finished||token!==d||id&&window.MPDM?.isRevoked?.(id))return;
      const q=result?.question;
      if(valid(q)&&q.cid===clientId&&q.user?.toLowerCase()===rec.user.toLowerCase()){
        rec.questionId=q.id;rec.accepted?.();rec.accepted=null;paint(q);
      }
      const reply=result?.reply;
      if(result?.ok===true&&rec.questionId&&valid(reply)&&reply.replyTo===rec.questionId&&mpIsGrimReply(reply)){
        paint(reply);mpFinishAskGrim(rec);return;
      }
      if(rec.questionId){
        rec.status=result?.pending===true?"uncertain":"failed";rec.canRetry=result?.canRetry===true;
        mpPaintAskFailure(rec);
      }else{
        rec.status="uncertain";
        rec.notice("Grim couldn’t confirm your question. Try again.");
      }
    }catch(error){
      if(!rec.finished&&token===d){
        rec.status="uncertain";rec.canRetry=false;
        if(rec.questionId)mpPaintAskFailure(rec);
        else rec.notice(/^Grim isn|^Chat changed/.test(error?.message||"")?error.message:"Grim delivery unconfirmed. Try again.");
      }
    }finally{
      rec.running=false;mpAskGrimDots("local:"+clientId,laneKey,false);
    }
  }
  function mpCurrentTypingLane() {
    if(!s||document.hidden||mpPM.to||!c.closest("#journal.on"))return null;
    if(c.classList.contains("dmx-room"))return "room";
    return c.classList.contains("dmx-thread")?window.MPDM?.target()||null:null;
  }
  function mpSwitchTypingLane() {
    const lane=mpCurrentTypingLane();
    if(lane===mpTypingLane)return;
    mpTypingLane=lane;Ge=Object.create(null);clearTimeout(Ye);nt();
  }
  function tt() {
    clearTimeout(Ye);
    const now=Date.now();
    let changed=false, next=Infinity;
    for(const name in Ge){
      const expiry=Ge[name]+mpTypingLifetime;
      if(expiry<=now){delete Ge[name];changed=true;}
      else next=Math.min(next,expiry);
    }
    if(changed)nt();
    if(next<Infinity)Ye=setTimeout(tt,Math.max(1,next-now));
  }
  function nt() {
    var e = Le();
    if (e) {
      // Don't let a typing row push the next arrival off the live edge.
      var root = mpChatScrollRoot();
      var pinned = !window.__chatBatchLoading && c.closest("#journal.on") && !!mpCurrentTypingLane() && Te() && Se();
      var oldHeight = pinned ? root.scrollHeight : 0;
      const lane=mpCurrentTypingLane();
      const names=lane&&lane===mpTypingLane?Object.keys(Ge).filter(name=>!window.mpHide?.is?.(name)).slice(0,3):[];
      const now=Date.now();
      const grimTyping=lane&&[...mpGrimTyping.values()].some(entry=>entry.lane===lane&&entry.showAt<=now&&entry.until>now);
      if(grimTyping&&!names.includes("grim")){
        if(names.length===3)names.pop();
        names.push("grim");
      }
      const rendered=Array.from(e.querySelectorAll(".chat-typing-msg"));
      if(rendered.length===names.length&&rendered.every((row,i)=>row.dataset.user===names[i]&&row.hasAttribute("data-grim-typing")===!!(grimTyping&&names[i]==="grim")))return;
      rendered.forEach(row=>row.remove());
      var t = names;
      t.length &&
        t.forEach(function (t) {
          var n = document.createElement("div");
          ((n.className = "chat-msg chat-typing-msg"), n.setAttribute("data-user", t));
          n.setAttribute("role","status");n.setAttribute("aria-label","@"+t+" is typing");
          if(lane!=="room")n.dataset.dm=lane;
          const isBot=grimTyping&&t==="grim";
          const a=Je[t.toLowerCase()];
          const r=(isBot&&window.MPGrimDM?.messageAvatar?.())||J(t,a?.avatar,null,a?.imgV);
          if(isBot)n.setAttribute("data-grim-typing","");
          else {
            const badge=_({user:t});
            if(badge)r.insertAdjacentHTML("beforeend",badge);
            ee(r,t,true);
          }
          n.appendChild(r);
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
      if (pinned && root.scrollHeight !== oldHeight) Ae(true);
      else qe();
    }
  }
  let mpTypingSocket=null, mpTypingSentAt=-Infinity;
  function rt(event) {
    const lane=mpCurrentTypingLane();
    if(!lane||!event?.target?.value?.trim()||!p||p.readyState!==1||
       (lane!=="room"&&p!==mpTypingCapSocket))return;
    const now=Date.now();
    if(p===mpTypingSocket&&now-mpTypingSentAt<mpTypingInterval)return;
    try {
      p.send(JSON.stringify(lane==="room"?{t:"typing"}:{t:"dm_typing",threadId:lane}));
      mpTypingSocket=p;mpTypingSentAt=now;
    } catch (_) {}
  }
  document.addEventListener("mp-chat-view-change",()=>queueMicrotask(mpSwitchTypingLane));
  document.addEventListener("mp-chat-composer-leaving",()=>queueMicrotask(mpSwitchTypingLane));
  document.addEventListener("visibilitychange",mpSwitchTypingLane);
  window.addEventListener("mp-hidden-change",nt);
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
              e.replace(/^http/, "ws") + "/api/ws?disappearing=1" + (t ? "&ticket=" + encodeURIComponent(t) : "")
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
          // Only an explicit DM envelope may introduce a DM into the socket stream.
          if (t?.t==="msg" && t.m?.threadId!=null) return;
          if (t && t.t && t.t!=="dm_typing" && /^dm_/.test(t.t)) {
            if ("dm_msg" !== t.t) {document.dispatchEvent(new CustomEvent("mp-dm", {detail:t}));return;}
            const message=mpScopedDMMessage(t.threadId,t.m);
            if(!message)return;
            if(!message.deleted)document.dispatchEvent(new CustomEvent("mp-dm",{detail:{...t,m:message}}));
            /* DM messages draw through the normal Chat path (reactions, powers, media); dms.js filters the list */
            t = { t: "msg", m: message };
          }
          if (t && t.t)
            if ("hello" === t.t) {
              var followHello = !c.classList.contains("dmx-on") && (Se() || !c.querySelector(".chat-msg"));
              ("number" == typeof t.online && Xe(t.online),
                "boolean" == typeof t.paused && st(t.paused),
                t.badges && (T = Object.assign(Object.create(null), t.badges)),
                t.you && te((s = rcKeep(t.you)).points || 0),
                t.pw && mpPwMerge(t.pw, !0),
                t.caps && t.caps.private && mpPMEnable(),
                t.caps?.chatReply && (mpChatReplyEnabled = true),
                (mpTypingCapSocket=t.caps?.dmTyping===1?p:null),
                Array.isArray(t.messages) && (mpIngestHistory(t.messages), mpInitialHistoryDone(d)),
                followHello && Ne(!0),
                window.MPFM && MPFM.setMe(s), mpStatusEmit());
            } else if ("grim_typing" === t.t) mpReceiveGrimTyping(t);
            else if ("status" === t.t && t.user) {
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
              var message = De[t.id];
              var bubble = c.querySelector('.chat-msg[data-id="' + CSS.escape(t.id) + '"] .chat-bubble');
              var destination = mpChatWebURL(t.embed.url);
              var previousLink = bubble && destination && Array.from(bubble.querySelectorAll("a.chat-embed"))
                .find(function (a) { return a.href === destination.href; });
              if (previousLink && message && !bubble.querySelector(".chat-poll")) {
                if (!message._linkPreviews) message._linkPreviews = new Map();
                message._linkPreviews.set(destination.href, t.embed);
                var data = mpChatLinks(message.text, message.embed, message._linkPreviews, !!(message.threadId || message.private || message.to))?.cards.find(function (card) { return card.url === destination.href; });
                var upgraded = mpChatLinkCard(data);
                if (upgraded) {
                  upgraded.style.display = previousLink.style.display;
                  previousLink.replaceWith(upgraded);
                  Ne(!1);
                }
              }
            } else if ("online" === t.t && "number" == typeof t.count) Xe(t.count);
            else if ("public_seen" === t.t) paintSeen(t);
            else if (("typing" === t.t || "dm_typing" === t.t) && t.user) {
              const lane=mpCurrentTypingLane();
              if(!lane||(t.t==="typing"?lane!=="room":p!==mpTypingCapSocket||lane!==t.threadId||window.MPDM?.isRevoked?.(lane)))return;
              mpSwitchTypingLane();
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
                  tt()));
            } else if ("err" === t.t) {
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
            } else if ("reaction" === t.t && t.id)
              De[t.id] && (De[t.id].reactions = t.reactions || {});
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
              if(mpTypingLane==="room"){Ge=Object.create(null);clearTimeout(Ye);}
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
            var status = function () { if (!document.hidden) lt(); };
            (e(), status(), (y = setInterval(e, 3e3)), (w = setInterval(status, 3e4)));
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
  var catchUpRequest = null, lastPublicCatchUp = -Infinity;
  function ut() {
    if (catchUpRequest) return catchUpRequest;
    var token = d;
    lastPublicCatchUp = Date.now();
    catchUpRequest = E("/api/messages?disappearing=1&since=" + Math.max(0, m - 1500) + "&limit=200")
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
  function hasLiveChatSocket() { return p?.readyState === 1; }
  function liveChatCatchUp(event) {
    if (document.hidden || !d || !s) return;
    var age = Date.now() - lastPublicCatchUp;
    // A network reconnect/resume is immediate. Healthy visible sockets keep
    // a slow reconciliation watchdog for native sockets that look OPEN
    // after suspension. The disconnected fallback remains fast.
    var threshold = event ? 1000 : hasLiveChatSocket() ? 30000 : 5000;
    if (age >= threshold) ut();
    if (!p || p.readyState > 1) ot();
  }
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
    var profileAvatar = J(s.username, s.avatar, "lg", X()),
      u = P(s);
    u && profileAvatar.insertAdjacentHTML("beforeend", u);
    (profileAvatar.classList.add("chat-avatar-click"),
      profileAvatar.setAttribute("role", "button"),
      profileAvatar.setAttribute("tabindex", "0"),
      profileAvatar.setAttribute("aria-label", "Change profile photo"));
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
    (profileAvatar.addEventListener("click", m),
      profileAvatar.addEventListener("keydown", function (e) {
        ("Enter" !== e.key && " " !== e.key) || (e.preventDefault(), m(e));
      }));
    var p = document.createElement("div");
    ((p.className = "chat-sheet-big"), p.appendChild(profileAvatar), p.appendChild(phActs), o.appendChild(p));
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
                ee(t, s.username, true),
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
      (y.maxLength = 14),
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
      if (v.length > 14) return "At most 14 characters";
      if (v.length < 3) return "At least 3 characters";
      if (/[^a-zA-Z0-9_]/.test(v)) return "Only letters, numbers and _";
      return "";
    };
    var unCheck = function () {
      var v = y.value.trim(), seq = ++unSeq;
      unCount.textContent = v.length + "/14";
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
            else if (r.state === "invalid") unSet("invalid", "3–14 letters, numbers or _", !1, "a–z 0–9 _");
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
    var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || !!navigator.standalone;
    var pushRow = document.createElement("div");
    pushRow.className = "mp-notice-row";
    pushRow.innerHTML = '<i class="mp-notice-icon" aria-hidden="true">'+(window.MPGlassIcon?.("bell")||
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 20a3 3 0 0 0 6 0M5 17h14c-2-2-2-3-2-7a5 5 0 0 0-10 0c0 4 0 5-2 7"/></svg>')+
      '</i><span><strong>Push (iOS)</strong></span>';
    o.appendChild(pushRow);
    if (!standalone) {
      var homeScreenHint = document.createElement("small");
      homeScreenHint.textContent = "Add to Home Screen, then open.";
      pushRow.querySelector("span").appendChild(homeScreenHint);
    } else {
      var pushToggle = document.createElement("button"), pushStatus = document.createElement("p");
      pushToggle.type = "button";
      pushToggle.className = "pw-switch mp-notice-switch";
      pushToggle.setAttribute("role","switch");
      pushToggle.setAttribute("aria-label","Push (iOS)");
      pushToggle.innerHTML = '<i aria-hidden="true"></i>';
      var pushOn = false, pushBusy = false, pushChanged = false;
      var pushChoices = document.createElement("div");
      pushChoices.className = "mp-push-categories";
      pushChoices.setAttribute("role", "group");
      pushChoices.setAttribute("aria-label", "Push categories");
      pushChoices.hidden = true;
      var pushChoiceBusy = false, pushChoiceEpoch = 0;
      var pushChoiceList = [
        ["chat", "Chat", "message"],
        ["globe", "Globe", "globe"],
        ["purchases", "Purchases", "shop-bag"],
        ["gifts", "Gifts", "star"],
        ["fm", "fm", "music-note-2"]
      ];
      pushChoiceList.forEach(function (entry) {
        var tile = document.createElement("button");
        tile.type = "button";
        tile.dataset.pushCategory = entry[0];
        tile.setAttribute("aria-pressed", "false");
        tile.innerHTML = '<i class="mp-push-category-icon" aria-hidden="true">' + (window.MPGlassIcon?.(entry[2]) || "") + '</i><span>' + entry[1] + '</span><i class="mp-push-category-check" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" focusable="false"><path d="m3.75 8.1 2.8 2.8 5.7-5.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></i>';
        pushChoices.appendChild(tile);
      });
      function showPushChoices(categories) {
        if (!categories || !pushOn) return false;
        [].forEach.call(pushChoices.children, function (tile) {
          tile.setAttribute("aria-pressed", String(categories[tile.dataset.pushCategory] === true));
        });
        pushChoices.hidden = false;
        return true;
      }
      async function loadPushChoices() {
        var epoch = ++pushChoiceEpoch;
        var data = await E("/api/push/preferences").catch(function () {});
        if (epoch !== pushChoiceEpoch || !pushOn) return;
        if (!data?.ok || !showPushChoices(data.categories)) pushStatus.textContent = "Push categories aren’t available right now.";
      }
      pushChoices.addEventListener("click", async function (e) {
        var tile = e.target.closest("button[data-push-category]");
        if (!tile || pushChoiceBusy || pushBusy || !pushOn) return;
        var epoch = pushChoiceEpoch;
        pushChoiceBusy = true;
        pushChoices.setAttribute("aria-busy", "true");
        pushStatus.textContent = "";
        try {
          var data = await E("/api/push/preferences", {method:"POST",body:{category:tile.dataset.pushCategory,enabled:tile.getAttribute("aria-pressed") !== "true"}});
          if (epoch !== pushChoiceEpoch) return;
          if (!data?.ok || !showPushChoices(data.categories)) throw new Error("Couldn’t save this push category.");
        } catch (_) {
          if (epoch === pushChoiceEpoch) pushStatus.textContent = "Couldn’t save this push category.";
        } finally {
          pushChoiceBusy = false;
          pushChoices.removeAttribute("aria-busy");
        }
      });
      pushStatus.className = "mp-notice-error"; pushStatus.setAttribute("role","status");
      function setPush(on) {
        pushOn = on;
        if (!on) { ++pushChoiceEpoch; pushChoices.hidden = true; }
        pushToggle.setAttribute("aria-checked",String(on));
      }
      setPush(false);
      pushRow.appendChild(pushToggle); o.appendChild(pushChoices); o.appendChild(pushStatus);
      Et().then(function (subscription) {
        if (pushChanged) return;
        var linked = subscription && mpPushDeviceAccount() === mpPushAccount() &&
          window.Notification?.permission === "granted";
        setPush(!!linked);
        if (linked) loadPushChoices();
        else if (window.Notification?.permission === "granted")
          pushStatus.textContent = "Turn on Push to connect this iPhone to your account.";
      });
      pushToggle.addEventListener("click", async function () {
        if (pushBusy) return;
        var token = d, account = mpPushAccount(), generation = mpPushGeneration;
        var on = !pushOn;
        pushChanged = true; pushBusy = true;
        pushStatus.textContent = ""; pushToggle.setAttribute("aria-busy","true");
        pushToggle.setAttribute("aria-disabled","true");
        setPush(on);
        try {
          if (!on) { await kt(); return; }
          if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
            throw new Error("Push isn’t supported here.");
          }
          if (await Notification.requestPermission() !== "granted") throw new Error("Allow notifications in device settings.");
          var registration = await navigator.serviceWorker.ready;
          if (!account || token !== d || account !== mpPushAccount() || generation !== mpPushGeneration) return;
          var subscription = await registration.pushManager.getSubscription() ||
            await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:xt(Ct)});
          if (!await mpPushRegister(subscription, account, token, generation, true)) return;
          loadPushChoices();
        } catch (error) {
          setPush(!on); if (pushOn) loadPushChoices(); pushStatus.textContent = error?.message || "Couldn’t update push settings.";
        } finally {
          pushBusy = false; pushToggle.removeAttribute("aria-busy");
          pushToggle.removeAttribute("aria-disabled");
        }
      });
    }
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
      try {
        var intent = JSON.parse(sessionStorage.getItem(mpGlobeXKey) || "null");
        sessionStorage.removeItem(mpGlobeXKey);
        if ((t?.xCode || (t?.token && !t.linked)) && !d && intent &&
            /^p\d{1,20}$/.test(intent.id) && Math.abs(Date.now() - intent.at) < 6e5)
          mpGlobeXReturn = intent.id;
      } catch (_) {}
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
    var authCard = mpGlobeAuth?.card || c;
    var hasX = !!authCard?.querySelector(".chat-xbtn"),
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
        var xb = (mpGlobeAuth?.card || c)?.querySelector(".chat-xbtn");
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
  /* VIP settings: reflect the account’s real billing timeline. */
  function vipSettingsRow() {
    var row = document.createElement("div");
    row.className = "chat-xbox vip-row vip-row-timeline";
    var fmt = function (t) { return new Date(t).toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" }); };
    var fmtShort = function (t) { return new Date(t).toLocaleDateString(void 0, { month: "short", day: "numeric" }); };
    var me = s || window.MPAuthUser || {}, numId = me.numId != null ? me.numId : null;
    var el = function (tag, cls, text) { var e = document.createElement(tag); cls && (e.className = cls); null != text && (e.textContent = text); return e; };
    var boxEl = null, headEl = null;
    function paint(v) {
      var sub = "subscription" === v.source, since = v.since || v.memberSince;
      /* Keep the status header anchored across cached and live repaints. */
      var box = boxEl || (boxEl = el("div", "vipr")), txt = el("div", "vipr-txt");
      var head = headEl || (headEl = el("div", "vipr-timeline-head"));
      if (head.parentNode !== box) box.prepend(head);
      head.replaceChildren();
      Array.prototype.slice.call(row.childNodes).forEach(function (n) { if (n !== box) row.removeChild(n); });
      Array.prototype.slice.call(box.childNodes).forEach(function (n) { if (n !== head) box.removeChild(n); });
      txt.appendChild(el("b", "vipr-h", v.vip && sub ? "VIP Monthly" : "VIP"));
      var nm = String(me.username || "").toLowerCase();
      if (nm) txt.appendChild(el("div", "vipr-id", nm + (numId != null ? " · #" + String(numId).padStart(4, "0") : "")));
      head.appendChild(txt);
      var pill = el("span", "vipr-pill", v.vip ? (v.cancelled ? "Cancelled" : sub ? "Active" : "Granted") : "Not a member");
      pill.classList.toggle("is-off", !v.vip || !!v.cancelled);
      head.appendChild(pill);
      if (v.vip) {
        var timeline = el("ol", "vipr-timeline");
        var step = function (label, value) {
          var item = el("li", "vipr-timeline-step");
          item.appendChild(el("span", "", label));
          item.appendChild(el("b", "", value));
          timeline.appendChild(item);
          return item;
        };
        if (since) step("Member since", fmt(since));
        if (sub && v.paidThrough) {
          var left = Math.max(0, Math.ceil((v.paidThrough - Date.now()) / 864e5));
          var period = step("Current period", left + (left === 1 ? " day left" : " days left"));
          period.classList.add("is-current");
          var bar = el("div", "vipr-bar"), fill = el("i");
          bar.setAttribute("aria-hidden", "true");
          fill.style.width = Math.round((30 - Math.min(30, left)) / 30 * 100) + "%";
          bar.appendChild(fill); period.appendChild(bar);
          step(v.cancelled ? "Access ends" : "Upcoming renewal", fmtShort(v.paidThrough));
        } else if (!sub) step("Billing", "No billing");
        if (timeline.childElementCount) box.appendChild(timeline);
      }
      box.parentNode !== row && row.appendChild(box);
      /* the price and the one action, each in its own bubble; every plan cancels in place through /api/vip/cancel */
      var foot = el("div", "vip-row-btns");
      row.appendChild(foot);
      if (v.vip && sub && v.cancelled) {
        foot.appendChild(el("p", "vip-row-note", "Cancelled. You won’t be charged again, and VIP stays on until " + (v.paidThrough ? fmt(v.paidThrough) : "the end of the month you paid for") + "."));
      } else if (v.vip && sub) {
        foot.appendChild(el("span", "vipr-price", "CA$4.99 / 30 days"));
        var cb = el("button", "vipr-bubble vip-row-cancel"), errorLine = el("p", "vip-row-note vipr-cancel-error");
        var armed = false;
        cb.type = "button";
        cb.setAttribute("aria-label", "Cancel");
        cb.innerHTML = '<span class="vipr-cancel-label is-idle" aria-hidden="true">Cancel</span><span class="vipr-cancel-label is-yes" aria-hidden="true">Yes, cancel</span><span class="btn-spin" aria-hidden="true"></span>';
        errorLine.hidden = true;
        errorLine.setAttribute("role", "status");
        foot.appendChild(cb); foot.appendChild(errorLine);
        function setArmed(on) {
          armed = on;
          cb.classList.toggle("is-armed", on);
          cb.setAttribute("aria-label", on ? "Yes, cancel" : "Cancel");
        }
        cb.addEventListener("click", function () {
          if (!armed) {
            setArmed(true);
            return;
          }
          cb.disabled = true;
          cb.classList.add("is-submitting");
          cb.setAttribute("aria-busy", "true");
          errorLine.hidden = true;
          fetch("https://api.misereperdue.com/api/vip/cancel", { method: "POST", headers: { Authorization: "Bearer " + tok } })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
            .then(function (x) {
              if (x.r.ok && x.j.ok) return void paint(last = x.j);
              throw new Error(x.j && x.j.error || "cancel");
            })
            .catch(function (e) {
              cb.disabled = false;
              cb.classList.remove("is-submitting");
              cb.removeAttribute("aria-busy");
              errorLine.hidden = false;
              errorLine.textContent = (e && e.message && "cancel" !== e.message ? e.message.charAt(0).toUpperCase() + e.message.slice(1) : "Couldn’t cancel") + ". Try again.";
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
    j && (j.catalog || []).forEach(function (p) {
      if (window.MPPowerName) {
        p.name = MPPowerName(p.id, p.name);
        if (p.id === "hat") (p.settings || []).forEach(function (setting) {
          (setting.options || []).forEach(function (option) {
            if (option.requires) option.label = MPPowerName(option.requires, option.label);
          });
        });
      }
      powMap[p.id] = p;
    });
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
    var fallback = (powMap[id] && powMap[id].name) || id;
    return window.MPPowerName ? MPPowerName(id, fallback) : fallback;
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
        ids.slice().sort(function (a, c) { return (on.indexOf(c) >= 0) - (on.indexOf(a) >= 0); }).slice(0, MAX).map(function (id) { return powIco(powMap[id] || { id: id }); }).join("") +
        (ids.length > MAX ? '<span class="mp-pb-pow-more" aria-label="' + (ids.length - MAX) + ' more">+' + (ids.length - MAX) + "</span>" : "") +
        '<svg class="mp-pb-pow-chev" ' + MP_IC + '><path d="M7 10c2 0 4 4 5 4s3-4 5-4"/></svg></span>';
      b.setAttribute("aria-label", ids.length + (ids.length === 1 ? " power" : " powers") + ", show all");
      list.innerHTML = ids
        .map(function (id) {
          return '<div class="mp-pb-pow-item' + (on.indexOf(id) >= 0 ? " on" : "") + '">' + powIco(powMap[id] || { id: id }) + "<span>" + x(powName(id)) + "</span></div>";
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
      couture:{ clash: { hat: "Worn instead of your Hat", louis: "Worn instead of Louis" }, special: { sphere: "Sits on top of the orb" } },
      louis:  { clash: { hat: "Worn instead of your Hat", couture: "Chanel is worn instead" }, special: { sphere: "Sits on top of the orb" } }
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
      if (!f || f.type !== "color") return "";
      var v = cur[f.key] != null ? cur[f.key] : f.def, o = (f.options || []).find(function (q) { return q.v === v; });
      var col = o ? o.color : /^#[0-9a-f]{6}$/i.test(v || "") ? v : "";
      if (!col) return "";
      return '<span class="pw-sub"><i class="pw-dot" aria-hidden="true" style="--sw:' + x(col) + '"></i>' +
        (o ? x(o.label) : '<code class="pw-hex">' + x(col.toUpperCase()) + '</code>') + "</span>";
    }
    function sw(p, on) {
      var locked = p.kind === "charm" && !st.on.includes("charm");
      return '<button type="button" class="pw-switch" role="switch" aria-checked="' + on + '" aria-label="' + x(p.name) + '" data-id="' + x(p.id) + '"' + (locked ? " disabled" : "") + '><i></i></button>';
    }
    function powerPageIcon(p, large) {
      var art = window.MPPowerIcon, main = art?.(p.id) || x(p.icon || "\u2726");
      var style = p.id === "hat" && (st.settings?.hat?.style ?? powSets(p).find(f => f.key === "style")?.def);
      var brand = style === "chanel" ? "couture" : style === "louis" ? "louis" : "";
      var overlay = brand && st.owned.includes(brand) && art?.(brand, "pw-ico-brand");
      return '<span class="pw-ico' + (large ? " pw-ico-lg" : "") + (overlay ? " is-hat-stack" : "") +
        '" data-pw="' + x(p.id) + '" aria-hidden="true">' + main + (overlay || "") + '</span>';
    }
    function row(p) {
      var on = st.on.indexOf(p.id) >= 0, sets = powSets(p);
      return '<div class="pw-row has-set' + (on ? " is-on" : "") + '" data-id="' + x(p.id) + '">' +
        '<button type="button" class="pw-open" data-id="' + x(p.id) + '" aria-label="' + x(p.name) + ' details">' +
        powerPageIcon(p, false) + '<span class="pw-copy"><b>' + x(p.name) + "</b>" + summary(p, sets) + "</span>" +
        '<span class="pw-chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6c0 0 6 4.4 6 6s-6 6-6 6"/></svg></span>' +
        "</button>" + sw(p, on) + "</div>";
    }
    function page(p) {
      var on = st.on.indexOf(p.id) >= 0;
      return '<div class="pw-page" data-id="' + x(p.id) + '">' +
'<div class="pw-hero">' + powerPageIcon(p, true) + '<div class="pw-hero-copy"><b>' + x(p.name) + '</b><span>' + x(p.desc || "") + "</span></div>" + sw(p, on) + "</div>" +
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
      var locked = !st.on.includes("charm");
      var charmEnable = locked && st.owned.includes("charm") ?
        '<button type="button" class="pw-charms-enable">' + (window.MPGlassIcon?.("lock-flat") || "") + '<span>Turn on Charms</span></button>' : "";
      var keepX = body.querySelector(".pw-shop") ? body.querySelector(".pw-shop").scrollLeft : 0;
      body.innerHTML = dp ? page(dp) :
        (mine.length ? "" : "<p class='pow-note'>You don't have any powers yet.</p>") +
        (minePow.length ? '<div class="pow-h">Your powers</div><div class="pw-list">' + minePow.map(row).join("") + "</div>" : "") +
        (mineCh.length ? '<div class="pw-list pw-charms-list' + (locked ? " is-charm-off" : "") + '">' + charmEnable + mineCh.map(row).join("") + "</div>" : "") +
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
      if (!swb && e.target.closest(".pw-charms-enable")) swb = body.querySelector('.pw-row[data-id="charm"] > .pw-switch');
      var openb = !swb && e.target.closest(".pw-open");
      if (openb) {
        var rr = openb.closest(".pw-row");
        if (rr && rr.classList.contains("has-set")) { detail = openb.getAttribute("data-id"); slideDir = 1; render(); return; }
        swb = rr && rr.querySelector(".pw-switch");
      }
      if (swb) {
        if (busy || swb.disabled) return;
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
    else wrap = J(name, null, "sm");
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
    var pins = window.MPDM?.watchedPins?.();
    return pins?.length ? {lane:"inbox",pins:pins} : null;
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
      var view = !away && mpChatView(), key = view ? view.lane + ":" + (view.threadId || "") + ":" + (view.pins || []).join(",") : "none";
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
    document.addEventListener("mp-dm-pin-watch-change",function () { report(false); });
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
    b.msgs = E("/api/messages?disappearing=1&limit=200&_=" + Date.now());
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
    if (!e?.token) mpGlobeXReturn = null;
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
  function mpPushAccount() {
    return s && (s.numId != null ? "id:" + s.numId : s.username ? "user:" + s.username.toLowerCase() : null);
  }
  var mpPushDeviceKey = "mp-push-device-v1", mpPushRepair = null, mpPushSynced = null, mpPushGeneration = 0;
  function mpPushDeviceAccount() {
    try { return localStorage.getItem(mpPushDeviceKey); } catch (e) { return null; }
  }
  function mpPushSetDeviceAccount(account) {
    try {
      if (account) localStorage.setItem(mpPushDeviceKey, account);
      else localStorage.removeItem(mpPushDeviceKey);
    } catch (e) {}
  }
  function mpPushStandalone() {
    return !!navigator.standalone || !!window.matchMedia?.("(display-mode: standalone)").matches;
  }
  async function mpPushRegister(subscription, account, token, generation, optedIn) {
    if (!token || d !== token || mpPushAccount() !== account || generation !== mpPushGeneration) return false;
    if (!optedIn && mpPushDeviceAccount() !== account) return false;
    const result = await E("/api/push/subscribe", {
      method: "POST", body: {subscription: subscription.toJSON()}, token
    });
    if (!result?.ok) throw new Error(result?.error || "Couldn’t save push settings.");
    if (d !== token || mpPushAccount() !== account || generation !== mpPushGeneration) return false;
    if (optedIn) mpPushSetDeviceAccount(account);
    mpPushSynced = { token, endpoint: subscription.endpoint, at: Date.now() };
    return true;
  }
  var pushRetryTimer=0;
  function mpPushReconcile(event, attempt=0) {
    const account=mpPushAccount(), token=d, generation=mpPushGeneration;
    function eligible(){
      return token && token===d && account && account===mpPushAccount() &&
        generation===mpPushGeneration && mpPushDeviceAccount()===account &&
        mpPushStandalone() && window.Notification?.permission==="granted" &&
        navigator.serviceWorker && !document.hidden;
    }
    if(!eligible() || mpPushRepair)return;
    clearTimeout(pushRetryTimer);
    mpPushRepair=(async function(){
      const manager=(await navigator.serviceWorker.ready).pushManager;
      let sub=await manager.getSubscription();
      const restored=!sub;
      if(!eligible())return;
      // Restore a lost iOS subscription only for the account that explicitly
      // opted in on this installation. Never request permission on resume.
      if(!sub) sub=await manager.subscribe({userVisibleOnly:true,applicationServerKey:xt(Ct)});
      if(!eligible())return;
      if(!restored && mpPushSynced?.token===token && mpPushSynced.endpoint===sub.endpoint &&
          Date.now()-mpPushSynced.at<300000)return;
      await mpPushRegister(sub,account,token,generation,false);
    })().catch(function(){
      if(eligible() && attempt<3)pushRetryTimer=setTimeout(function(){
        if(eligible())mpPushReconcile(null,attempt+1);
      },2000*Math.pow(3,attempt));
    }).finally(function(){mpPushRepair=null;});
  }
  document.addEventListener("mp-auth", mpPushReconcile);
  window.addEventListener("online", mpPushReconcile);
  window.addEventListener("pageshow", mpPushReconcile);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") mpPushReconcile();
  });
  function kt(tok) {
    ++mpPushGeneration;
    mpPushSynced = null;
    mpPushSetDeviceAccount(null);
    var token = tok !== void 0 ? tok : d;
    // Service worker readiness can remain pending; neither sign-out nor a
    // settings change may remove every subscription because this device lacks one.
    return Promise.race([Et(), new Promise(function (resolve) { setTimeout(resolve, 1500, null); })])
      .then(async function (sub) {
        if (!sub?.endpoint || !token) return;
        // Wait for any in-flight automatic registration before removing this
        // endpoint so it cannot resurrect after the user switched push off.
        if (mpPushRepair) await mpPushRepair;
        await sub.unsubscribe();
        await E("/api/push/unsubscribe", { method: "POST", body: { endpoint: sub.endpoint }, token });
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
          var ask, token = d, account = mpPushAccount(), generation = mpPushGeneration;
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
                if (!account || token !== d || account !== mpPushAccount() || generation !== mpPushGeneration) return null;
                return r.pushManager.getSubscription().then(function (sub) {
                  return sub || r.pushManager.subscribe({ userVisibleOnly: !0, applicationServerKey: xt(Ct) });
                });
              })
              .then(function (sub) {
                return sub && mpPushRegister(sub, account, token, generation, true);
              })
              .catch(function () {}));
        }));
    }
  })();
  var Lt = document.createElement("div");
  ((Lt.className = "mp-offline-banner"),
    (Lt.textContent = "You're offline — showing cached content"),
    (Lt.style.cssText =
      "position:fixed;left:50%;transform:translateX(-50%);z-index:9999;display:none;pointer-events:none;white-space:nowrap;"),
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
    (window.MPChat.openGlobeReplyAuth = mpOpenGlobeReplyAuth),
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
    (window.MPChat.hasLiveChatSocket = hasLiveChatSocket),
    (window.MPChat.media = { fits:mediaFits, notice:MEDIA_SEND_NOTICE, upload:sendBlobMedia }),
    // Bind the disk cache to the active authenticated session without passing
    // a bearer token to the DM module. This is local storage, not E2EE.
    (window.MPChat.recentHistoryKey = async function (owner) {
      if (!d || !owner || s?.username?.toLowerCase() !== owner || d !== localStorage.getItem(r)) return;
      var material = new TextEncoder().encode("mp/recent-history/v1:" + d);
      var digest = await crypto.subtle.digest("SHA-256",material);
      return crypto.subtle.importKey("raw",digest,"AES-GCM",false,["encrypt","decrypt"]);
    }),
    (window.MPChat.dmReconcileRecent = function (id, restored, messages) {
      // The local window already painted. Stage older server rows as on a
      // cold open, instead of inserting the whole transcript at once.
      if (!mpDMOlderHistory.has(id)) mpDMOlderHistory.set(id,new Map());
      var latest = new Map(messages.map(m => [m.id,m]));
      for (var saved of restored) {
        var key = saved.id, current = De[key], live = latest.get(key);
        if (current?.threadId !== id) continue;
        if (!live || live.deleted) { Ze(key); continue; }
        // Preserve any more recent optimistic or socket reaction.
        var old = JSON.stringify(saved.reactions || {});
        if (old === JSON.stringify(current.reactions || {}) && old !== JSON.stringify(live.reactions || {})) {
          current.reactions = live.reactions || {};
        }
      }
    }),
    (window.MPChat.parkInactiveDM = mpParkInactiveDM),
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
    (window.MPChat.grimSelfAvatar = function () { return s?.username ? J(s.username,s.avatar,"sm",X()) : null; }),
    (window.MPChat.grimRelativeTime = mpRelTime),
    (window.MPChat.placeGrimQuote = function(row,replyTo) {
      mpPlaceReply(row,{id:row.dataset.id,replyTo,threadId:"grim:assistant"});
    }),
    (window.MPChat.syncGrimQuotes = function() {
      if(window.MPDM?.isGrim?.())mpResyncQuotes(null,true);
    }),
    (window.MPChat.removeGrimRow = function(row,id) {
      if(!window.MPDM?.isGrim?.()||row.dataset.id!==id||row.dataset.dm!=="grim:assistant")return;
      const motion=mpReadDeleteMotion(row);
      const mark=motion?.mark || mpCaptureTranscriptPosition(row);
      mpCloseMessageActions();
      row.remove();
      mpRestoreTranscriptPosition(mark);
      if(motion)mpPlayDeleteMotion(motion);
    }),
    (window.MPChat.renderSharedSong = function(bubble, text, username, row) {
      if (mpMusicRef(text)) mpNowListening(bubble,text,username,row);
    }),
    (window.MPChat.wsSend = function (o) { try { if (p && 1 === p.readyState) { p.send(JSON.stringify(o)); return !0; } } catch (e) {} return !1; }),
    (window.MPChat.closeMsgPopup = Ve),
    (window.MPChat.setPaused = st),
    (window.MPChat.isPaused = function () {
      return l;
    }),
    (window.MPChat.refreshMessageFades = qe),
    (window.MPChat.isNearLatest = Se),
    (window.MPChat.scrollRoot = mpChatScrollRoot),
    (window.MPChat.transcriptVisibility = mpTranscriptVisibility),
    (window.MPChat.visiblePublicTail = mpVisiblePublicTail),
    (window.MPChat.refreshPublicSeen = queueSeen),
    (window.MPChat.captureTranscriptPosition = mpCaptureTranscriptPosition),
    (window.MPChat.restoreTranscriptPosition = mpRestoreTranscriptPosition),
    (window.MPChat.keepKeyboardHistoryAtEnd = mpKeepKeyboardHistoryAtEnd),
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

  /* iOS repaints every frosted card on each scroll frame. Drop the live blur
     while the page is moving, then put the resting glass back. */
  (function () {
    var root = document.documentElement, timer = 0, scrolling = false;
    function mark() {
      if (!scrolling) { scrolling = true; root.classList.add("mp-ios-scroll"); }
      clearTimeout(timer);
      timer = setTimeout(function () {
        scrolling = false;
        root.classList.remove("mp-ios-scroll");
      }, 140);
    }
    window.addEventListener("scroll", mark, { capture: true, passive: true });
  })();

})();
