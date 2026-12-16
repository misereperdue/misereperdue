/* Globe (per dc, #456, #458): a social feed. People post text and/or photos, like with Stars, reply, save posts,
   and use @mentions and #tags. Look per dc (#458): clean Threads/X, a flat list with hairline dividers, avatar
   rails into the reply stack, and refined type.
   Routes: #globe (Latest), #globe/saved, #globe/tag/<tag>, #globe/p<id> (a post).
   Likes are Stars: 1 of your Stars goes to the poster, once per post, never your own.
   Renders into #feed-root (the Globe panel). API: /api/feed (misery-worker). */
(function () {
  "use strict";
  var API = "https://api.misereperdue.com";
  var root = null, list = null, sentinel = null, io = null, pill = null, menuEl = null;
  /* one cache per feed: "all", "saved", "tag:<t>" */
  var F = {};
  var S = { view: "list", feed: "all", tag: "", brand: "", trendBrands: [], postId: null, post: null, trend: [], trendAt: 0 };
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  /* ---------- helpers ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function btn(cls, html, label) { var b = el("button", cls, html); b.type = "button"; if (label) b.setAttribute("aria-label", label); return b; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function me() { try { return window.MPAuthUser || (window.MPChat && MPChat.getMe && MPChat.getMe()) || null; } catch (e) { return null; } }
  /* signed in but chat hasn't said who yet (token stored, no "mp-auth" so far): show a placeholder, not "Sign in" */
  function authPending() { try { return !me() && window.MPAuthUser === undefined && !!localStorage.getItem("chat_token"); } catch (e) { return false; } }
  function meKey() { var u = me(); return u && u.username ? String(u.username).toLowerCase() : ""; }
  function isOwner() { var u = me(); return !!(u && u.owner); }
  var guestRemovals = new Set(), visibilityBusy = new Set(), feedRefreshTimer = 0;
  // Old cards may predate the visibility field. The signed-in account controls
  // whether the menu is shown; the Worker independently authorizes every change.
  function canSetVisibility(p) { return isOwner() && safeFeedId(p?.id) && p.canSetVisitorVisibility !== false; }
  function safeFeedId(id) { return typeof id === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(id); }
  function blockedForVisitor(id) { return !meKey() && guestRemovals.has(id); }
  function rememberVisitorRemoval(id) {
    if (meKey() || !safeFeedId(id)) return;
    guestRemovals.add(id);
    if (guestRemovals.size > 512) guestRemovals.delete(guestRemovals.values().next().value);
  }
  function lc(s) { return String(s || "").toLowerCase(); }
  function api(path, opts) {
    if (window.MPChat && MPChat.api) return MPChat.api(path, opts);
    return fetch(API + path, { method: (opts && opts.method) || "GET" }).then(function (r) { return r.json(); });
  }
  function media(id) { return API + "/api/media/" + encodeURIComponent(id); }
  function toast(t) { try { window.mpHide && mpHide.toast ? mpHide.toast(t) : alert(t); } catch (e) {} }
  function haptic(n) { try { window.haptic ? window.haptic(n) : navigator.vibrate && navigator.vibrate(n); } catch (e) {} }
  function ago(ts) {
    var s = Math.max(1, Math.floor((Date.now() - (ts || 0)) / 1000));
    if (s < 60) return s + "s"; var m = Math.floor(s / 60); if (m < 60) return m + "m";
    var h = Math.floor(m / 60); if (h < 24) return h + "h"; var d = Math.floor(h / 24); if (d < 7) return d + "d";
    var dt = new Date(ts), now = new Date();
    return dt.toLocaleDateString(void 0, dt.getFullYear() === now.getFullYear() ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  }
  function fullTime(ts) { var d = new Date(ts || 0); return d.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) + " · " + d.toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" }); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  /* Text: escaped, with links, @mentions and #tags made tappable and line breaks kept. One pass over the raw
     text, so a # inside a link never becomes a tag. */
  var TOKEN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])|@([A-Za-z0-9_]{1,16})(?![A-Za-z0-9_])|#([A-Za-z0-9_]{1,30})(?![A-Za-z0-9_])/g;
  function rich(text) {
    text = String(text || "");
    var out = "", last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(text))) {
      var pre = m.index ? text.charAt(m.index - 1) : "";
      if (!m[1] && pre && /[A-Za-z0-9_&#\/@.]/.test(pre)) continue;
      if (m[3] && /^\d+$/.test(m[3])) continue;
      out += esc(text.slice(last, m.index));
      if (m[1]) out += '<a href="' + esc(m[1]) + '" target="_blank" rel="noopener nofollow ugc">' + esc(m[1].replace(/^https?:\/\/(www\.)?/, "").slice(0, 38)) + (m[1].replace(/^https?:\/\/(www\.)?/, "").length > 38 ? "…" : "") + "</a>";
      else if (m[2]) out += '<button type="button" class="fd-at" data-u="' + lc(m[2]) + '">@' + esc(lc(m[2])) + "</button>";
      else out += '<button type="button" class="fd-tag" data-t="' + lc(m[3]) + '">#' + esc(m[3]) + "</button>";
      last = TOKEN.lastIndex;
    }
    return (out + esc(text.slice(last))).replace(/\n/g, "<br>");
  }
  var IC = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ph="skip"';
  /* post actions (star, reply, save, share): one 24 grid, the same optical size and stroke (dc, Dec 3) */
  var ACT = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ph="skip"';
  var I = {
    reply: '<svg ' + ACT + '><path d="M20 11.6a8 8 0 0 1-11.5 7.2L4.2 20l1.3-4.1A8 8 0 1 1 20 11.6Z"/></svg>',
    /* share (per dc, #462: nicer): the iOS share mark, a box with an arrow rising out of it */
    share: '<svg ' + ACT + '><path d="M9.39584 4.5H8.35417C5.40789 4.5 3.93475 4.5 3.01946 5.37868C2.10417 6.25736 2.10417 7.67157 2.10417 10.5V14.5C2.10417 17.3284 2.10417 18.7426 3.01946 19.6213C3.93475 20.5 5.40789 20.5 8.35417 20.5H12.5608C15.5071 20.5 16.9802 20.5 17.8955 19.6213C18.4885 19.052 18.6973 18.2579 18.7708 17"/><path d="M16.1667 7V3.85355C16.1667 3.65829 16.3316 3.5 16.535 3.5C16.6326 3.5 16.7263 3.53725 16.7954 3.60355L21.5275 8.14645C21.7634 8.37282 21.8958 8.67986 21.8958 9C21.8958 9.32014 21.7634 9.62718 21.5275 9.85355L16.7954 14.3964C16.7263 14.4628 16.6326 14.5 16.535 14.5C16.3316 14.5 16.1667 14.3417 16.1667 14.1464V11H13.1157C8.875 11 7.3125 14.5 7.3125 14.5V12C7.3125 9.23858 9.64435 7 12.5208 7H16.1667Z"/></svg>', /* same Share icon as the profile sheet (per dc) */
    gif: '<svg ' + IC + '><rect x="2.75" y="5" width="18.5" height="14" rx="4"/><path d="M9.5 10.25H8.4c-.9 0-1.4.6-1.4 1.75s.5 1.75 1.4 1.75h1.1V12.2H8.6"/><path d="M12 10.25v3.5"/><path d="M17 10.25h-2.25v3.5M14.75 12h1.75"/></svg>',
    poll: '<svg ' + IC + '><path d="M4 19.5h16"/><rect x="5" y="11" width="3.2" height="6" rx="1"/><rect x="10.4" y="5" width="3.2" height="12" rx="1"/><rect x="15.8" y="8.5" width="3.2" height="8.5" rx="1"/></svg>',
    music: '<svg ' + IC + '><path d="M4.25276 20.302C5.6554 21.5 7.77027 21.5 12 21.5C16.2297 21.5 18.3446 21.5 19.7472 20.302C19.9464 20.1319 20.1319 19.9464 20.302 19.7472C21.5 18.3446 21.5 16.2297 21.5 12C21.5 7.77027 21.5 5.6554 20.302 4.25276C20.1319 4.05358 19.9464 3.86808 19.7472 3.69797C18.3446 2.5 16.2297 2.5 12 2.5C7.77027 2.5 5.6554 2.5 4.25276 3.69797C4.05358 3.86808 3.86808 4.05358 3.69797 4.25276C2.5 5.6554 2.5 7.77027 2.5 12C2.5 16.2297 2.5 18.3446 3.69797 19.7472C3.86808 19.9464 4.05358 20.1319 4.25276 20.302Z"/><path d="M9.05181 16.0523L7.44711 16.6596C7.17802 16.7615 7 17.0193 7 17.3071C7 17.7968 7.49439 18.1317 7.94888 17.9498L8.87139 17.5806C9.25105 17.4287 9.5 17.0608 9.5 16.6517V9.5M15.5518 14.5517L13.9471 15.159C13.678 15.2608 13.5 15.5186 13.5 15.8064C13.5 16.2961 13.9944 16.631 14.4489 16.4491L15.3714 16.08C15.751 15.928 16 15.5602 16 15.1511V8.20125M9.5 9.5L16 8.20125M9.5 9.5V8.65872M16 8.20125V7.35063M16 7.35063V6.5L9.5 7.81743V8.65872M16 7.35063L9.5 8.65872"/></svg>', /* same note as the chat + menu's Music row (per dc) */
    search: '<svg ' + IC + '><circle cx="11" cy="11" r="7.25"/><path d="m20.5 20.5-4.25-4.25"/></svg>',
    back: '<svg ' + IC + '><path d="M15 5.5 8.5 12l6.5 6.5"/></svg>',
    bell: '<svg ' + IC + '><path d="M5.16 11.49c-.07 1.4.01 2.88-1.24 3.82A2.3 2.3 0 0 0 3 17.14C3 18.17 3.8 19 4.8 19h14.4c1 0 1.8-.83 1.8-1.86 0-.72-.34-1.4-.92-1.83-1.25-.94-1.16-2.42-1.24-3.82a6.85 6.85 0 0 0-13.68 0Z"/><path d="M15 19a3 3 0 0 1-6 0"/></svg>',
    save: '<svg ' + ACT + '><path d="M6.5 5.6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14.6l-5.5-3.7-5.5 3.7Z"/></svg>',
    visibility: '<svg ' + IC + '><path d="M2.5 12s3.3-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.3 5.5-9.5 5.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.35"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
    photo: '<svg ' + IC + '><rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="9.5" r="1.6"/><path d="M21 15.5l-4.6-4.6a1.6 1.6 0 0 0-2.3 0L6.6 18.4"/></svg>',
    at: '<svg ' + IC + '><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>',
    hash: '<svg ' + IC + '><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>',
    close: '<svg ' + IC + '><path d="M18 6 6 18M6 6l12 12"/></svg>',
    link: '<svg ' + IC + '><path d="M10 13.5a4.5 4.5 0 0 0 6.36.36l3-3a4.5 4.5 0 0 0-6.36-6.36l-1.5 1.5"/><path d="M14 10.5a4.5 4.5 0 0 0-6.36-.36l-3 3a4.5 4.5 0 0 0 6.36 6.36l1.5-1.5"/></svg>',
    trash: '<svg ' + IC + '><path d="m19.5 5.5-.62 10.06c-.16 2.57-.24 3.85-.88 4.77a4 4 0 0 1-1.2 1.13C15.84 22 14.55 22 11.98 22c-2.58 0-3.87 0-4.83-.54a4 4 0 0 1-1.2-1.13c-.64-.93-.72-2.21-.87-4.79L4.5 5.5"/><path d="M3 5.5h18M16.06 5.5l-.68-1.41c-.45-.93-.68-1.4-1.07-1.69a2 2 0 0 0-.27-.17C13.61 2 13.09 2 12.05 2c-1.07 0-1.6 0-2.04.24a2 2 0 0 0-.28.17c-.39.3-.61.78-1.06 1.75L8.06 5.5"/></svg>',
    trend: '<svg ' + IC + '><path d="M3 17 9 11l4 4 8-8"/><path d="M15 7h6v6"/></svg>',
    clock: '<svg ' + IC + '><circle cx="12" cy="12" r="9.25"/><path d="M12 7.5V12l3 2"/></svg>',
    /* a tag with a circular arrow: run the brand check again */
  };
  function star(cls) { return window.MPStar ? MPStar(cls) : '<span class="' + cls + '" aria-hidden="true">★</span>'; }
  function avatarNode(name, info, size) {
    try { if (window.MPChat && MPChat.avatarNode) return MPChat.avatarNode(name, info && info.avatar, size || "sm", info && info.hasAvatarImg ? info.avatarV : void 0); } catch (e) {}
    return el("span", "chat-avatar-wrap");
  }
  /* Search summaries can omit avatar metadata. The public avatar route is still
     authoritative, and rendering it here avoids depending on Chat's initialization. */
  function directoryAvatar(name, info) {
    var wrap=el("span","chat-avatar-wrap"), img=el("img","chat-avatar-img sm");
    var username=lc(name), fallback="/img/default-avatar.jpg", version=Number(info&&info.avatarV);
    img.alt="";img.decoding="async";img.loading="lazy";img.width=36;img.height=36;
    if (/^[a-z0-9_]{1,16}$/.test(username) && (!info || info.hasAvatarImg !== false)) {
      // Use the actual upload version when known. Unversioned search authors
      // share a short cache window rather than pinning a stale avatar at v=0.
      var v=version>0?String(version):"search-"+Math.floor(Date.now()/300000);
      img.onerror=function(){img.onerror=null;img.src=fallback;};
      img.src=API+"/api/avatarimg/"+encodeURIComponent(username)+"?v="+v;
    } else img.src=fallback;
    wrap.appendChild(img);return wrap;
  }
  function openProfile(name, anchor) { if (window.MPChat && MPChat.openUserSheet) MPChat.openUserSheet(name, anchor); }
  function signIn() { if (window.MPOpenSignUp) MPOpenSignUp(); else if (window.MPNav && MPNav.show) MPNav.show("journal"); else location.hash = "#chat"; }
  function canRemove(authorName, postAuthor) { var k = meKey(); return !!k && (k === lc(authorName) || (postAuthor && k === lc(postAuthor)) || isOwner()); }
  function postUrl(id) { return "https://misereperdue.com/globe/" + encodeURIComponent(id); } // crawlable share link: functions/globe/[id].js gives previewers the post's own title, text and image
  function feedState(key) { return F[key] || (F[key] = { posts: [], next: null, loading: false, done: false, error: false, y: 0, queued: [] }); }
  function curKey() { return S.feed === "tag" ? "tag:" + S.tag : S.feed === "brand" ? "brand:" + S.brand : S.feed === "place" ? "place:" + S.placeQ : S.feed; }
  function eachCopy(id, fn) { Object.keys(F).forEach(function (k) { F[k].posts.forEach(function (p) { if (p.id === id) fn(p); }); }); if (S.post && S.post.id === id) fn(S.post); }

  /* ---------- photos + videos ---------- */
  /* per dc, Dec 6: Globe posts carry videos too; more than one item swipes like an iMessage photo stack (the next one
     peeking, the rest settling back as you swipe); tapping opens the viewer with who posted it, its Stars, when it was
     first posted, and credit to the original post when the same photo was posted before. o = the post or reply. */
  function isVid(o, id) { return !!(o && o.mk && o.mk[id] === "video"); }
  function vidNode(id, cls) {
    var v = el("video", cls || "");
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
    v.preload = "metadata"; v._feedSrc = media(id) + "#t=0.1";
    return v;
  }
  var vio = null, videoNear = null;
  function loadVideo(v) {
    if (!v._feedSrc) return;
    v.src = v._feedSrc;
    v._feedSrc = "";
    videoNear && videoNear.unobserve(v);
  }
  function watchVideo(v) {
    if (!window.IntersectionObserver) { loadVideo(v); return; }
    videoNear = videoNear || new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.target.isConnected) videoNear.unobserve(entry.target);
        else if (entry.isIntersecting) loadVideo(entry.target);
      });
    }, { rootMargin: "160px 0px" });
    videoNear.observe(v);
    autoplay(v);
  }
  function autoplay(v) {
    if (RM.matches || !window.IntersectionObserver) return;
    vio = vio || new IntersectionObserver(function (es) {
      es.forEach(function (e) { var x = e.target; if (!x.isConnected) { vio.unobserve(x); x.pause(); return; } if (e.intersectionRatio >= 0.6) { loadVideo(x); var p = x.play(); p && p.catch && p.catch(function () {}); } else { x.pause(); x.muted = true; } });
    }, { threshold: [0, 0.6] });
    vio.observe(v);
  }
  /* ---------- brand tags (per dc, Dec 8) ---------- */
  /* photos can carry brand tags that Cloudflare's free vision model spots; logos are Simple Icons (CC0) plus marks
     traced from images dc supplied, loaded once from img/brands.json. */
  var BR = null, brWait = null;
  function brandList() {
    if (BR) return Promise.resolve(BR);
    return brWait || (brWait = fetch("/img/brands.json?v=19").then(function (r) { return r.json(); }).then(function (d) { BR = d || {}; return BR; }, function () { brWait = null; return {}; }));
  }
  function brandFace(k) {
    var b = BR && BR[k] || {}, nm = b.n || k;
    /* no free logo for it: its initials in a small round mark (LV, G, MM), plain type rather than a copy of the real mark */
    var ini = nm.replace(/[^A-Za-z0-9\u00c0-\u024f&\s.'-]/g, "").split(/[\s.-]+/).filter(function (w) { return w && !/^(&|and|of|des|de|the|co)$/i.test(w); }).map(function (w) { return w[0].toUpperCase(); }).join("").slice(0, 2) || "?";
    /* every mark sits in the same white circle; v is the logo's own viewBox, sized so each one looks the same weight in the circle */
    var mark = k === "misereperdue" ? '<span class="fd-br-logo is-mp" aria-hidden="true">' + EYES + "</span>" : b.p ? '<span class="fd-br-logo"><svg viewBox="' + esc(b.v || "-5 -5 34 34") + '" fill="currentColor" aria-hidden="true"><path d="' + esc(b.p) + '"/></svg></span>' : '<span class="fd-br-logo is-ini' + (ini.length > 1 ? " is-two" : "") + '" aria-hidden="true">' + esc(ini) + "</span>";
    return { name: nm, mark: mark, html: mark + "<span>" + esc(nm) + "</span>" };
  }
  /* the brand pills for one photo: glass on the tile; in the viewer each opens that brand's page.
     Tags can't be taken off (per dc, Dec 8). */
  function brandRow(o, id, inViewer, onPick) {
    var keys = o && o.brands && o.brands[id];
    if (!keys || !keys.length) return null;
    var row = el("div", inViewer ? "fd-v-brands" : "fd-ph-brands");
    if (!inViewer) row.setAttribute("aria-hidden", "true");
    brandList().then(function () {
      /* only the brands on the list (fashion and clothing, per dc Dec 8); anything else stays hidden */
      var shown = keys.filter(function (k) { return BR && Object.prototype.hasOwnProperty.call(BR, k); });
      if (!shown.length) { var host = row.parentNode; row.remove(); if (host && host.classList.contains("fd-v-tags") && !host.children.length) host.remove(); return; }
      /* on the photo: two brands, then a +N pill with the rest's logos peeking (per dc, Dec 9); the viewer shows them all */
      var rest = inViewer ? [] : shown.slice(2);
      if (!inViewer) shown = shown.slice(0, 2);
      shown.forEach(function (k) {
        var f = brandFace(k), pill;
        if (inViewer) {
          pill = btn("fd-brand", f.html, "Posts tagged " + f.name);
          pill.addEventListener("click", function (e) { e.stopPropagation(); onPick ? onPick(k) : openBrand(k); });
        } else pill = el("span", "fd-brand", f.html);
        row.appendChild(pill);
      });
      if (rest.length) {
        var more = el("span", "fd-brand fd-br-more", rest.slice(0, 3).map(function (k) { return brandFace(k).mark; }).join("") + "<b>+" + rest.length + "</b>");
        row.appendChild(more);
      }
    });
    return row;
  }
  function tile(o, id, i, n, onOpen) {
    var vid = isVid(o, id);
    var b = btn("fd-ph" + (vid ? " is-vid" : ""), "", "Open " + (vid ? "video " : "photo ") + (i + 1) + " of " + n);
    if (vid) {
      var v = vidNode(id);
      v.addEventListener("loadeddata", function () { b.classList.add("is-in"); if (n === 1 && v.videoWidth) b.style.aspectRatio = Math.max(0.8, Math.min(1.9, v.videoWidth / v.videoHeight)).toFixed(3); }, { once: true });
      b.appendChild(v); b.insertAdjacentHTML("beforeend", '<span class="fd-ph-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg></span>');
      watchVideo(v);
    } else {
      var img = el("img"); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = media(id);
      img.onload = function () { b.classList.add("is-in"); if (n === 1 && img.naturalWidth) b.style.aspectRatio = Math.max(0.8, Math.min(1.9, img.naturalWidth / img.naturalHeight)).toFixed(3); };
      b.appendChild(img);
      b.dataset.mid = id;
      var brs = brandRow(o, id); brs && b.appendChild(brs);
    }
    if (vid) {
      /* videos play right in the feed (per dc, Dec 6): a tap turns the sound on (or plays), the next tap pauses;
         the corner button opens it full screen */
      b.insertAdjacentHTML("beforeend", '<span class="fd-ph-snd" aria-hidden="true"></span><span class="fd-ph-exp" role="button" tabindex="0" aria-label="Full screen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/></svg></span>');
      var sound=b.querySelector(".fd-ph-snd");
      sound.removeAttribute("aria-hidden");sound.tabIndex=0;sound.setAttribute("role","button");
      sound.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();e.stopPropagation();sound.click();}};
      var paint = function () { sound.setAttribute("aria-label",v.muted?"Unmute":"Mute");b.classList.toggle("is-paused", v.paused); b.classList.toggle("is-sound", !v.muted); };
      ["play", "pause", "volumechange"].forEach(function (ev) { v.addEventListener(ev, paint); });
      b.setAttribute("aria-label", "Play video " + (i + 1) + " of " + n);
      b.querySelector(".fd-ph-exp").addEventListener("click", function (e) { e.stopPropagation(); if (b.closest(".fd-car") && b.closest(".fd-car")._dragged) return; v.pause(); onOpen(i); });
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (b.closest(".fd-car") && b.closest(".fd-car")._dragged) return;
        [].forEach.call(document.querySelectorAll(".fd-ph video"), function (o2) { o2 !== v && (o2.muted = true); });
        if(e.target.closest(".fd-ph-snd"))v.muted=!v.muted;
        else if(v.paused){loadVideo(v);v.play().catch(()=>{});}
        else v.pause();
        paint();
        b.setAttribute("aria-label",v.paused?"Play video":"Pause video");
        haptic(6);
      });
      paint();
      return b;
    }
    b.addEventListener("click", function (e) { e.stopPropagation(); if (b.closest(".fd-car") && b.closest(".fd-car")._dragged) return; onOpen(i); });
    return b;
  }
  function photoGrid(o, onOpen) {
    var ids = (o && o.media || []).slice(0, 4), n = ids.length;
    if (n < 2) { var g = el("div", "fd-media n1"); ids.forEach(function (id, i) { g.appendChild(tile(o, id, i, n, onOpen)); }); return g; }
    /* a fanned stack you flick through (per dc, Dec 6): the top photo follows your finger and flies off,
       the next one rises from underneath; swipe left for the next, right to bring the last one back */
    var car = el("div", "fd-car"), deck = el("div", "fd-car-deck"), cards = [], cur = 0;
    ids.forEach(function (id, i) { var c = el("div", "fd-car-cell"); c.appendChild(tile(o, id, i, n, onOpen)); deck.appendChild(c); cards.push(c); });
    /* the page's tab swipe leaves the stack alone (per dc, Dec 6) */
    car.setAttribute("data-noswipe", "");
    /* what says "swipe" (per dc, Dec 6b: the chevron bubble had to go): the photos underneath peek out on the right
       like a deck, a slim track beside them shows where you are and slides as you flick, and the top photo nudges
       once when it first comes into view */
    var peek = Math.min(n - 1, 3) * 10;
    var ind = el("span", "fd-car-ind"), fill = el("i");
    ind.appendChild(fill); ind.setAttribute("aria-hidden", "true");
    ind.style.right = -(peek + 14) + "px";
    fill.style.height = 100 / n + "%";
    car.append(deck, ind);
    var FAN = [[0, 1, 1], [10, 0.94, 0.9], [20, 0.88, 0.78], [30, 0.82, 0.66]];
    function lay(anim) {
      cards.forEach(function (c, i) {
        var d = (i - cur + n) % n, f = FAN[Math.min(d, 3)];
        c.style.transition = anim && !RM.matches ? "transform 420ms cubic-bezier(.32,.72,0,1), opacity 250ms ease" : "none";
        c.style.transform = "translateX(" + f[0] + "px) scale(" + f[1] + ")";
        c.style.zIndex = String(n - d);
        c.style.setProperty("--fd-dim", String(f[2]));
        c.style.opacity = d > 3 ? "0" : "1";
        c.classList.toggle("is-top", d === 0);
      });
      fill.style.transform = "translateY(" + cur * 100 + "%)";
    }
    if (window.IntersectionObserver && !RM.matches) {
      var seen = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        seen.disconnect();
        setTimeout(function () {
          var top = cards[cur];
          if (!top || drag || !top.animate) return;
          top.animate([{ transform: "translateX(0) rotate(0)" }, { transform: "translateX(-22px) rotate(-2.5deg)", offset: 0.4 }, { transform: "translateX(0) rotate(0)" }], { duration: 900, easing: "cubic-bezier(.32,.72,0,1)" });
        }, 450);
      }, { threshold: 0.7 });
      seen.observe(deck);
    }
    lay(false);
    var sx = 0, sy = 0, dx = 0, t0 = 0, drag = 0, pid = null;
    deck.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      sx = e.clientX; sy = e.clientY; dx = 0; t0 = e.timeStamp; drag = 0; pid = e.pointerId;
    });
    deck.addEventListener("pointermove", function (e) {
      if (pid !== e.pointerId) return;
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!drag) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { pid = null; return; }
        if (Math.abs(mx) < 8) return;
        drag = 1; car._dragged = true;
        try { deck.setPointerCapture(e.pointerId); } catch (x) {}
      }
      dx = mx;
      var top = cards[cur];
      top.style.transition = "none";
      top.style.transform = "translateX(" + dx + "px) rotate(" + (dx / 18).toFixed(2) + "deg)";
    });
    function end(e) {
      if (pid !== e.pointerId) return;
      pid = null;
      if (!drag) return;
      var v = dx / Math.max(1, e.timeStamp - t0), w = deck.clientWidth || 300, top = cards[cur];
      setTimeout(function () { car._dragged = false; }, 300);
      if (Math.abs(dx) < w * 0.22 && Math.abs(v) < 0.45) return lay(true);
      haptic && haptic(6);
      if (dx < 0) {
        /* next: the top photo flies off left, then tucks in at the back */
        top.style.transition = RM.matches ? "none" : "transform 250ms cubic-bezier(.32,.72,0,1)";
        top.style.transform = "translateX(" + -w * 1.15 + "px) rotate(-10deg)";
        cur = (cur + 1) % n;
        setTimeout(function () { lay(true); }, RM.matches ? 0 : 180);
      } else {
        /* previous: the last photo comes back on top */
        cur = (cur - 1 + n) % n;
        var back = cards[cur];
        back.style.transition = "none";
        back.style.transform = "translateX(" + -w * 1.15 + "px) rotate(-10deg)";
        back.style.zIndex = String(n + 1);
        back.getBoundingClientRect();
        lay(true);
      }
    }
    deck.addEventListener("pointerup", end);
    /* letting go after a flick is not a tap: don't open the photo or the post */
    car.addEventListener("click", function (e) { if (car._dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
    deck.addEventListener("pointercancel", function (e) { if (pid === e.pointerId) { pid = null; drag && lay(true); car._dragged = false; } });
    return car;
  }
  window.MPMediaViewer = function (o, start) { return viewer(o, start || 0); };
  function viewer(o, start) {
    var ids = (o && o.media || []).slice();
    var v = el("div", "fd-viewer"); v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Photo");
    var strip = el("div", "fd-v-strip");
    var frames = ids.map(function () { var frame = el("div", "fd-v-frame"); strip.appendChild(frame); return frame; });
    var cur = -1, closed = false;
    function loadFrame(i, foreground) {
      var frame = frames[i], id = ids[i];
      if (!frame || closed) return null;
      if (frame.firstElementChild) {
        var existing = frame.firstElementChild;
        if (foreground && existing.tagName === "IMG") existing.fetchPriority = "high";
        return existing;
      }
      var src = o.srcs && o.srcs[id] || media(id), kd = o.mk && o.mk[id], node;
      if (kd === "gif" || isVid(o, id)) {
        node = el("video");
        node.playsInline = true; node.setAttribute("playsinline", ""); node.preload = "metadata";
        if (kd === "gif") { node.muted = true; node.loop = true; node.setAttribute("muted", ""); }
        else node.controls = true;
        node.src = src;
        if (o.at && o.at[id]) node.currentTime = o.at[id];
      } else {
        node = el("img"); node.alt = ""; node.decoding = "async";
        node.fetchPriority = foreground ? "high" : "low";
        node.src = src;
      }
      frame.appendChild(node);
      return node;
    }
    function warmNeighbors(i, node) {
      function warm() {
        if (closed || cur !== i) return;
        [i + 1, i - 1].forEach(function (j) {
          var id = ids[j];
          if (id != null && o.mk?.[id] !== "gif" && !isVid(o, id)) loadFrame(j, false);
        });
      }
      if (node && node.tagName === "IMG" && !node.complete) {
        node.addEventListener("load", warm, {once:true});
        node.addEventListener("error", warm, {once:true});
      } else warm();
    }
    // Start the tapped item immediately. Distant slides cost nothing until approached.
    loadFrame(start, true);
    var x = btn("fd-v-x", I.close, "Close");
    var count = el("span", "fd-v-n");
    var dots = el("div", "fd-v-dots");
    if (ids.length > 1) ids.forEach(function () { dots.appendChild(el("i")); });
    var info = el("div", "fd-v-info");
    var download=btn("fd-v-x fd-download",'<svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3"/></svg>',"Download media");
    download.onclick=async function(e){
      e.stopPropagation();var node=strip.children[cur]?.firstElementChild;if(!node)return;
      download.disabled=true;
      try{
        var filename=ids[cur];var response=await fetch(node.currentSrc||node.src);
        if(!response.ok)throw Error();
        var blob=await response.blob(),a=el("a");
        a.href=URL.createObjectURL(blob);a.download="misere-"+filename+"."+(blob.type.split("/")[1]||"jpg").split(";")[0];
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      }catch(err){toast("Couldn’t download this file.");}finally{download.disabled=false;}
    };
    v.append(strip, x, download,count, dots, info); document.body.appendChild(v);
    function paintInfo(i) {
      var id = ids[i], cr = o.credit && o.credit[id];
      info.replaceChildren();
      var who = btn("fd-v-who", "", "Open " + lc(o.author) + "’s profile");
      who.appendChild(avatarNode(o.author, o.authorInfo, "sm"));
      who.appendChild(el("span", "fd-v-meta", "<b>" + esc(lc(o.author)) + "</b><small>" + esc(o.times ? "Sent " + fullTime(o.times[id] || o.createdAt) : (cr ? "Posted " : "First posted ") + fullTime(o.createdAt)) + "</small>"));
      who.addEventListener("click", function () { close(); openProfile(o.author); });
      info.append(who);
      /* Follow right in the viewer (per dc, Dec 6); the state is looked up when the post or chat didn't carry it */
      if (meKey() && lc(o.author) !== meKey()) {
        var fslot = el("span", "fd-v-follow"); info.appendChild(fslot);
        var putF = function () { o.authorInfo = o.authorInfo || {}; fslot.replaceChildren(followBtn(o.author, o.authorInfo)); var b0 = fslot.firstChild; o.authorInfo.following && (b0.classList.add("is-on"), b0.textContent = "Following"); };
        if (o.authorInfo && typeof o.authorInfo.following === "boolean") putF();
        else api("/api/social?user=" + encodeURIComponent(lc(o.author))).then(function (r) { if (r && r.ok) { o.authorInfo = Object.assign({}, o.authorInfo, { following: !!r.isFollowing }); fslot.isConnected && putF(); } }).catch(function () {});
      }
      if (o.stars != null) {
        var st = el("span", "fd-v-stars", star("fd-v-star") + "<b>" + (o.stars || 0) + "</b>");
        st.setAttribute("aria-label", plural(o.stars || 0, "Star", "Stars"));
        info.appendChild(st);
      }
      if (cr) {
        var c = btn("fd-v-credit", "", "Open the original post");
        c.innerHTML = "<span>Originally posted by <b>" + esc(lc(cr.author)) + "</b> · " + esc(fullTime(cr.at)) + "</span>" + I.back.replace("<svg ", '<svg style="transform:scaleX(-1)" ');
        c.addEventListener("click", function () { close(); openPost(cr.post); });
        info.appendChild(c);
      }
      /* this photo's brand tags sit in the info card itself (no divider, per dc, Dec 8); a photo with
         no brands gets no row at all, so there's never an empty gap (per dc, Dec 9) */
      var myBr = !isVid(o, id) && o.brands && o.brands[id] && o.brands[id].some(function (k) { return !BR || Object.prototype.hasOwnProperty.call(BR, k); });
      if (myBr) {
        var tg = el("div", "fd-v-tags"), vbr = !isVid(o, id) && brandRow(o, id, true, function (k) { close(); openBrand(k); });
        vbr && tg.appendChild(vbr);
        info.appendChild(tg);
      }
      /* the photo or video sits between the top buttons and the info card, so neither covers the video controls */
      requestAnimationFrame(function () { v.style.setProperty("--fd-v-ib", info.offsetHeight + "px"); });
      /* keep the room under the media right when the info card's height settles (fonts, Follow, wrapping) */
      if (!v._ibRO && window.ResizeObserver) { v._ibRO = new ResizeObserver(function () { info.offsetHeight && v.style.setProperty("--fd-v-ib", info.offsetHeight + "px"); }); v._ibRO.observe(info); }
    }
    function mark() {
      var i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
      if (!frames[i] || closed || i === cur) return; cur = i;
      warmNeighbors(i, loadFrame(i, true));
      [].forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j === i); });
      count.textContent = ids.length > 1 ? i + 1 + " of " + ids.length : "";
      [].forEach.call(strip.querySelectorAll("video"), function (vd) { var mine = vd.parentNode === strip.children[i]; if (!mine) vd.pause(); else if (!RM.matches) { var p = vd.play(); p && p.catch && p.catch(function () {}); } });
      paintInfo(i);
    }
    strip.addEventListener("scroll", mark, { passive: true });
    requestAnimationFrame(function () { strip.scrollLeft = start * strip.clientWidth; mark(); v.classList.add("is-in"); });
    v._close = function () { close(); };
    function close() { if (closed) return; closed = true; v._ibRO?.disconnect();v.classList.remove("is-in"); document.removeEventListener("keydown", key); [].forEach.call(strip.querySelectorAll("video"), function (vd) { vd.pause(); }); setTimeout(function () { v.remove(); }, RM.matches ? 0 : 220); }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    x.addEventListener("click", close);
    v.addEventListener("click", function (e) { if (e.target === v || e.target.classList.contains("fd-v-frame")) close(); });
    /* swipe down to close (per dc, Dec 6e): the photo follows the finger and the dark behind it fades; a short or slow
       pull springs back. Sideways swipes still move between photos. */
    (function () {
      var sx = 0, sy = 0, st = 0, axis = "x", dy = 0;
      function back() {
        strip.style.transition = "transform 280ms cubic-bezier(.32,.72,0,1)"; strip.style.transform = "";
        v.style.transition = "opacity 250ms ease, background-color 280ms ease"; v.style.backgroundColor = ""; info.style.opacity = "";
      }
      v.addEventListener("touchstart", function (e) {
        axis = "x";
        if (e.touches.length !== 1 || (e.target.closest && e.target.closest(".fd-v-info,.fd-v-x"))) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); axis = ""; dy = 0;
      }, { passive: true });
      v.addEventListener("touchmove", function (e) {
        if (axis === "x" || e.touches.length !== 1) return;
        var mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
        if (!axis) {
          if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
          axis = my > 0 && Math.abs(my) > Math.abs(mx) * 1.2 ? "y" : "x";
          if (axis === "x") return;
          strip.style.transition = "none"; v.style.transition = "none";
        }
        e.cancelable && e.preventDefault();
        dy = Math.max(0, my);
        var k = Math.min(1, dy / 420);
        strip.style.transform = "translate3d(0," + dy + "px,0) scale(" + (1 - k * 0.14).toFixed(3) + ")";
        v.style.backgroundColor = "rgba(0,0,0," + (0.94 * (1 - k * 0.85)).toFixed(3) + ")";
        info.style.opacity = String(Math.max(0, 1 - k * 2));
      }, { passive: false });
      function end() {
        if (axis !== "y") return;
        axis = "x";
        var fast = dy > 40 && dy / Math.max(1, Date.now() - st) > 0.55;
        if (dy > 110 || fast) {
          strip.style.transition = RM.matches ? "none" : "transform 220ms cubic-bezier(.4,0,1,1)";
          strip.style.transform = "translate3d(0," + Math.round(window.innerHeight * 0.55) + "px,0) scale(.82)";
          v.style.transition = "opacity 220ms ease";
          close();
        } else back();
      }
      v.addEventListener("touchend", end);
      v.addEventListener("touchcancel", end);
    })();
  }
  /* a 64-bit difference hash of a photo (9x8 greys, each pixel brighter than its right neighbour?): the same picture
     re-saved or resized gives the same hash, so the Globe can credit the first post of it */
  function dhash(img) {
    try {
      var c = document.createElement("canvas"); c.width = 9; c.height = 8;
      var x = c.getContext("2d"); x.drawImage(img, 0, 0, 9, 8);
      var d = x.getImageData(0, 0, 9, 8).data, bits = "", hex = "";
      for (var y = 0; y < 8; y++) for (var i = 0; i < 8; i++) {
        var a = (y * 9 + i) * 4, b = a + 4;
        bits += (d[a] * 0.299 + d[a + 1] * 0.587 + d[a + 2] * 0.114) > (d[b] * 0.299 + d[b + 1] * 0.587 + d[b + 2] * 0.114) ? "1" : "0";
      }
      for (var k = 0; k < 64; k += 4) hex += parseInt(bits.slice(k, k + 4), 2).toString(16);
      return hex;
    } catch (e) { return ""; }
  }
  /* same compression as chat photos: longest side 1600px, JPEG 0.85 */
  /* faster (per dc, Dec 9): the photo is decoded once, off the main thread where the browser can (createImageBitmap),
     and the hash comes from that same decoded picture instead of decoding the compressed copy again. Resolves { data, hash }. */
  function readPhoto(file) {
    if (!file || !/^image\//.test(file.type) || /svg/.test(file.type)) return Promise.reject(new Error("Photos and videos only"));
    var asUrl = function () { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onerror = function () { rej(new Error("Couldn't read that photo")); }; fr.onload = function () { res(String(fr.result || "")); }; fr.readAsDataURL(file); }); };
    var decode = window.createImageBitmap ? createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return null; }) : Promise.resolve(null);
    return decode.then(function (bm) {
      if (bm) return { img: bm, w: bm.width, h: bm.height };
      return asUrl().then(function (src) { return new Promise(function (res, rej) { var img = new Image(); img.onload = function () { res({ img: img, w: img.naturalWidth, h: img.naturalHeight, src: src }); }; img.onerror = function () { rej(new Error("Couldn't read that photo")); }; img.src = src; }); });
    }).then(function (d) {
      var hash = dhash(d.img), r = Math.min(1, 1600 / Math.max(d.w, d.h));
      /* a JPEG already small enough goes up as it is */
      if (r >= 1 && file.type === "image/jpeg") { d.img.close && d.img.close(); return (d.src ? Promise.resolve(d.src) : asUrl()).then(function (src) { return { data: src, hash: hash }; }); }
      var c = document.createElement("canvas"); c.width = Math.round(d.w * r); c.height = Math.round(d.h * r);
      c.getContext("2d").drawImage(d.img, 0, 0, c.width, c.height); d.img.close && d.img.close();
      return { data: c.toDataURL("image/jpeg", 0.85), hash: hash };
    });
  }
  /* videos go up as they are, within the upload limit (20 MB for VIP, 8 MB otherwise) */
  function readVideo(file) {
    return new Promise(function (res, rej) {
      var u = me(), mb = u && (u.member || u.owner) ? 20 : 8;
      if (file.size > mb * 1024 * 1024) return rej(new Error("Videos can be up to " + mb + " MB" + (mb < 20 ? " (20 MB with VIP)" : "")));
      var fr = new FileReader();
      fr.onerror = function () { rej(new Error("Couldn't read that video")); };
      fr.onload = function () { res(String(fr.result || "")); };
      fr.readAsDataURL(file);
    });
  }
  function upload(dataUrl, kind, ph) {
    var body = { dataUrl: dataUrl, kind: kind || "image" };
    ph && (body.ph = ph);
    return api("/api/media", { method: "POST", body: body }).then(function (r) {
      if (r && r.ok && r.id) return r.id; throw new Error((r && r.error) || "Upload failed");
    });
  }

  /* ---------- the ... menu ---------- */
  function closeMenu() {
    if (!menuEl) return;
    var m = menuEl; menuEl = null;
    m.classList.remove("is-in");
    if (m._anchor) { m._anchor.classList.remove("is-open"); m._anchor.setAttribute("aria-expanded", "false"); }
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", menuKey);
    window.removeEventListener("scroll", closeMenu, true);
    setTimeout(function () { m.remove(); }, RM.matches ? 0 : 180);
  }
  /* a tap outside only closes the menu (per dc, Dec 8): the same tap doesn't go on to open the post underneath or reopen the menu */
  function outside(e) {
    if (!menuEl || menuEl.contains(e.target) || menuEl._anchor.contains(e.target)) return;
    e.stopPropagation(); closeMenu();
    var eat = function (ev) { ev.preventDefault(); ev.stopPropagation(); }, done = function () { document.removeEventListener("click", eat, true); };
    document.addEventListener("click", eat, true);
    document.addEventListener("pointerup", function () { setTimeout(done, 0); }, { capture: true, once: true });
    setTimeout(done, 700);
  }
  function menuKey(e) { if (e.key === "Escape") closeMenu(); }
  function openMenu(anchor, items) {
    var same = menuEl && menuEl._anchor === anchor;
    closeMenu();
    if (same) return;
    var m = el("div", "fd-menu"); m.setAttribute("role", "menu");
    items.forEach(function (it) {
      var b = btn("fd-mi" + (it.danger ? " is-danger" : ""), '<i class="fd-mi-ic">' + it.icon + "</i><span>" + esc(it.label) + "</span>"); b.setAttribute("role", "menuitem");
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (it.danger) { closeMenu(); it.run(); return; } /* per dc, Dec 6: no second tap (only Sign out has one) */
        closeMenu(); it.run();
      });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    var top = r.bottom + 6; if (top + h > innerHeight - 90) top = Math.max(12, r.top - h - 6);
    m.style.top = Math.round(top) + "px";
    m.style.left = Math.round(Math.max(12, Math.min(innerWidth - w - 12, r.right - w))) + "px";
    m.style.transformOrigin = (r.top > top ? "bottom" : "top") + " right";
    menuEl = m; m._anchor = anchor; anchor.classList.add("is-open"); anchor.setAttribute("aria-expanded", "true");
    requestAnimationFrame(function () { m.classList.add("is-in"); });
    /* rows settle in one after another (per dc, Dec 6: a rounder, nicer menu) */
    RM.matches || [].forEach.call(m.querySelectorAll(".fd-mi"), function (b, i) { b.animate && b.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 250, delay: 30 + i * 30, easing: "cubic-bezier(.32,.72,0,1)", fill: "backwards" }); });
    document.addEventListener("pointerdown", outside, true); document.addEventListener("keydown", menuKey); window.addEventListener("scroll", closeMenu, true);
  }
  function postMenu(p, anchor) {
    var items = [
      { label: p.saved ? "Remove from saved" : "Save", icon: I.save, run: function () { toggleSave(p); } },
      { label: "Copy link", icon: I.link, run: function () { copy(postUrl(p.id)); } },
      { label: "Share", icon: I.share, run: function () { share(p); } }
    ];
    /* owner only (per dc, Dec 9): run the brand check again (a missed or wrong tag, or after the detector improves) */
    editAction(items,p);
    if (canSetVisibility(p)) items.push({
      label: p.visitorHidden ? "Show to visitors" : "Hide from visitors",
      icon: I.visibility, run: function () { toggleVisitorVisibility(p); }
    });
    if (canRemove(p.author)) items.push({ label: "Delete", icon: I.trash, danger: true, armed: "Tap again to delete", run: function () { removePost(p); } });
    openMenu(anchor, items);
  }

  function toggleVisitorVisibility(p) {
    if (!canSetVisibility(p) || !safeFeedId(p.id) || visibilityBusy.has(p.id)) return;
    var hidden = !p.visitorHidden, viewer = meKey();
    visibilityBusy.add(p.id);
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/visitor-visibility", {
      method: "POST", body: { hidden: hidden }
    }).then(function (r) {
      if (!r?.ok || typeof r.visitorHidden !== "boolean") throw new Error();
      if (meKey() !== viewer) return;
      p.visitorHidden = r.visitorHidden;
      eachCopy(p.id, function (copy) { copy.visitorHidden = p.visitorHidden; });
      paintAll(p.id);
      toast(p.visitorHidden ? "Hidden from visitors" : "Visible to visitors");
    }).catch(function () { if (meKey() === viewer) toast("Couldn’t change visibility. Try again."); })
      .finally(function () { visibilityBusy.delete(p.id); });
  }
  function paintVisibility(host, p) {
    var old = host.querySelector(":scope > .fd-visitor-hidden");
    if (!canSetVisibility(p) || !p.visitorHidden) { old?.remove(); return; }
    if (old) return;
    var head = host.querySelector(":scope > .fd-head, :scope > .fd-dhead");
    if (head) head.after(el("span", "fd-visitor-hidden", I.visibility + "<span>Hidden from visitors</span>"));
  }

  /* ---------- a post ---------- */
  /* Globe wears the same looks as chat (per dc, #460): badge on the avatar, hat and Sphere on the avatar, charms and
     name powers by the name. authorInfo.pw comes from the Worker; without it chat's own map is used. */
  function look(info) { return info && Object.prototype.hasOwnProperty.call(info, "pw") ? info.pw || null : void 0; }
  function wear(node, name, info) { try { if (window.MPChat && MPChat.pwApply) MPChat.pwApply(node, name, look(info)); } catch (e) {} }
  /* post and reply text wears the message powers too (dc, Dec 3): Bubble, Aura and Echo, as in chat */
  function textBox(t, name, info) { var d = el("div", "fd-text fd-pwtext", rich(t)); wear(d, name, info); return d; }
  /* Follow / Following pill, shared by post heads and the full-screen viewer */
  function followBtn(name, info) {
      var fb = btn("fd-follow", "Follow"); fb.dataset.u = lc(name);
    fb.addEventListener("click", function (e) {
      e.stopPropagation();
      if (fb._busy) return;
      /* optimistic: the button turns to Following straight away with its transition, and turns back if it fails */
      var on = !fb.classList.contains("is-on"), all = document.querySelectorAll('.fd-follow[data-u="' + lc(name) + '"]');
      function paint(v) { [].forEach.call(all, function (x) { window.MPFollowSwap ? MPFollowSwap(x, v) : (x.classList.toggle("is-on", v), x.textContent = v ? "Following" : "Follow"); }); }
      fb._busy = true; haptic(8); paint(on);
      api("/api/social/follow", { method: "POST", body: { username: name, follow: on } }).then(function (r) {
        if (r && r.ok === false) throw new Error(r.error || "");
        info.following = on;
        try { document.dispatchEvent(new CustomEvent("mp-social-updated")); } catch (e2) {}
      }).catch(function () { paint(!on); toast(on ? "Couldn't follow. Try again." : "Couldn't unfollow. Try again."); }).then(function () { fb._busy = false; });
    });
    return fb;
  }
  function head(name, info, ts, onMore, withFollow) {
    var hd = el("div", "fd-head fd-pwname");
    var nm = btn("fd-name"); nm.textContent = lc(name);
    nm.addEventListener("click", function (e) { e.stopPropagation(); openProfile(name, nm); });
    hd.appendChild(nm);
    /* Follow next to the name and gem (per dc, #467): only for people you don't follow yet */
    if (withFollow && info && info.following === false && meKey() && lc(name) !== meKey()) {
      var fb = followBtn(name, info);
      /* name · gem · #id · Follow · time */
      setTimeout(function () { var tm2 = hd.querySelector(".fd-time"); hd.insertBefore(fb, tm2 || null); }, 0);
    }
    /* user ID beside the name (per dc, #460) */
    if (info && info.numId != null) hd.appendChild(el("span", "fd-id", "#" + esc(info.numId)));
    var tm = el("time", "fd-time"); tm.textContent = ago(ts); tm.title = fullTime(ts); tm.dateTime = new Date(ts || 0).toISOString();
    hd.appendChild(tm);
    if (onMore) { var mo = btn("fd-more", I.more, "More"); mo.setAttribute("aria-haspopup", "menu"); mo.setAttribute("aria-expanded", "false"); mo.addEventListener("click", function (e) { e.stopPropagation(); onMore(mo); }); hd.appendChild(mo); }
    wear(hd, name, info);
    /* Melt (dc, Dec 3): the gooey copy of the name and its drips sit behind the post's text and pictures */
    if (hd.classList.contains("pw-melt")) { var mc = el("span", "fd-melt"); mc.setAttribute("aria-hidden", "true"); mc.textContent = lc(name); nm.appendChild(mc); }
    return hd;
  }
  function avButton(name, info, small) {
    var av = btn("fd-av fd-pwav" + (small ? " is-sm" : ""), "", lc(name) + "'s profile");
    av.dataset.pwUser = lc(name);
    var w = avatarNode(name, info, "sm");
    try { var bd = info && window.MPChat && MPChat.badgeFor ? MPChat.badgeFor(Object.assign({ username: name }, info)) : ""; if (bd) w.insertAdjacentHTML("beforeend", bd); } catch (e) {}
    av.appendChild(w);
    wear(av, name, info);
    av.addEventListener("click", function (e) { e.stopPropagation(); openProfile(name, av); });
    return av;
  }
  function starButton(p, reply) {
    var t = reply || p, mine = meKey() && meKey() === lc(t.author);
    var sb = btn("fd-act fd-star" + (t.starred ? " is-on" : "") + (mine ? " is-mine" : ""));
    sb.innerHTML = '<svg class="fd-star-ic" ' + ACT + '><path d="M12 3.7l2.5 5.1 5.6.8-4.05 3.95.95 5.55L12 16.5l-5 2.6.95-5.55L3.9 9.6l5.6-.8Z"/></svg><span class="fd-n">' + (t.stars || "") + "</span>";
    sb.setAttribute("aria-label", (t.stars || 0) + " Stars" + (mine ? "" : t.starred ? ", you gave a Star" : ", give a Star"));
    sb.addEventListener("click", function (e) { e.stopPropagation(); giveStar(p, reply, sb); });
    return sb;
  }
  function actions(p, onReply) {
    var row = el("div", "fd-acts");
    var rb = btn("fd-act fd-reply", I.reply + '<span class="fd-n">' + (p.replyCount || "") + "</span>", plural(p.replyCount || 0, "reply", "replies"));
    rb.addEventListener("click", function (e) { e.stopPropagation(); onReply(); });
    var sv = btn("fd-act fd-save" + (p.saved ? " is-on" : ""), I.save, p.saved ? "Remove from saved" : "Save");
    sv.addEventListener("click", function (e) { e.stopPropagation(); toggleSave(p); });
    var sh = btn("fd-act fd-share", I.share, "Share");
    sh.addEventListener("click", function (e) { e.stopPropagation(); share(p); });
    row.append(starButton(p, null), rb, sv, sh);
    return row;
  }
  /* Hold and slide on the action pill (per dc, Dec 6e): hold a moment, then slide across Star / Reply / Save / Share;
     the one under your finger lifts, and letting go picks it. Moving before the hold kicks in scrolls the page as usual. */
  (function () {
    var row = null, hov = null, timer = 0, sx = 0, sy = 0, on = false, eat = 0;
    function under(x, y) { var t = document.elementFromPoint(x, y), b = t && t.closest && t.closest(".fd-act"); return b && row && row.contains(b) && !b.disabled ? b : null; }
    function mark(b) {
      if (b === hov) return;
      hov && hov.classList.remove("is-hover");
      hov = b;
      if (b) { b.classList.add("is-hover"); haptic(8); }
    }
    function stop() {
      clearTimeout(timer);
      if (row) row.classList.remove("is-slide");
      hov && hov.classList.remove("is-hover");
      row = null; hov = null; on = false;
    }
    document.addEventListener("touchstart", function (e) {
      var r = e.target.closest && e.target.closest(".fd-acts");
      stop(); eat = 0;
      if (!r || e.touches.length !== 1) return;
      row = r; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
      timer = setTimeout(function () {
        if (!row) return;
        on = true; row.classList.add("is-slide");
        haptic(14);
        mark(under(sx, sy));
      }, 280);
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!row) return;
      var t = e.touches[0];
      if (!on) { if (Math.abs(t.clientX - sx) > 8 || Math.abs(t.clientY - sy) > 8) stop(); return; }
      e.cancelable && e.preventDefault(); // sliding: the page holds still
      mark(under(t.clientX, t.clientY));
    }, { passive: false });
    document.addEventListener("touchend", function (e) {
      if (!row) return;
      if (on) {
        var b = hov;
        e.cancelable && e.preventDefault(); // no extra tap on whatever the finger started on
        eat = Date.now();
        stop();
        b && b.click();
        return;
      }
      stop();
    }, { passive: false });
    document.addEventListener("touchcancel", stop, { passive: true });
    /* a long press must not also fire the button the finger started on, nor open the text menu */
    document.addEventListener("click", function (e) { if (eat && Date.now() - eat < 400 && e.isTrusted && e.target.closest && e.target.closest(".fd-acts")) { e.preventDefault(); e.stopPropagation(); eat = 0; } }, true);
    document.addEventListener("contextmenu", function (e) { if (e.target.closest && e.target.closest(".fd-acts")) e.preventDefault(); });
  })();
  /* attachments (per dc, #462): poll, GIF, music card, link embed */
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function musicProvider(u) { var h = hostOf(u); return h === "music.apple.com" ? "Apple Music" : h === "open.spotify.com" ? "Spotify" : /soundcloud\.com$/.test(h) ? "SoundCloud" : h; }
  function musicCard(m) {
    /* Minimal chip (dc picked it, Dec 6k): moving bars and "Title · Artist" on one line, scrolling only when it doesn't fit */
    var a = el("a", "fd-music"); a.href = m.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    var eq = el("span", "fd-music-eq", "<i></i><i></i><i></i><i></i>"); eq.setAttribute("aria-hidden", "true");
    var mq = el("span", "fd-music-mq"), line = el("span", "fd-music-line", "<b>" + esc(m.title) + "</b>" + (m.artist ? " · " + esc(m.artist) : ""));
    mq.appendChild(line);
    a.setAttribute("aria-label", [m.title, m.artist, musicProvider(m.url)].filter(Boolean).join(", "));
    a.append(eq, mq);
    a.addEventListener("click", function (e) { e.stopPropagation(); });
    requestAnimationFrame(function check() {
      if (!a.isConnected) return void setTimeout(function () { a.isConnected && check(); }, 300);
      var over = line.scrollWidth - mq.clientWidth;
      a.classList.toggle("is-long", over > 2);
      if (over > 2) { mq.style.setProperty("--fd-mq-d", Math.max(6, Math.round((line.scrollWidth + 40) / 30)) + "s"); line.setAttribute("data-copy", line.textContent); }
    });
    return a;
  }
  function embedCard(e) {
    if (!e || !e.url || !e.title || !/^https?:\/\//i.test(e.url)) return null;
    var a = el("a", "fd-embed" + (e.thumb ? " has-thumb" : "")); a.href = e.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    if (e.thumb && /^https:\/\//.test(e.thumb)) { var im = el("img"); im.src = e.thumb; im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer"; im.onerror = function () { a.classList.remove("has-thumb"); im.remove(); }; a.appendChild(im); }
    var tx = el("span", "fd-embed-tx");
    tx.append(el("span", "fd-embed-p", esc(e.provider || hostOf(e.url))), el("b", "", esc(e.title)));
    if (e.desc) tx.appendChild(el("span", "fd-embed-d", esc(e.desc)));
    a.appendChild(tx);
    a.addEventListener("click", function (ev) { ev.stopPropagation(); });
    return a;
  }
  function gifNode(url) {
    var g = el("div", "fd-gif");
    var m = window.MPChat && MPChat.gifEl ? MPChat.gifEl(url) : null;
    if (!m) return null;
    g.appendChild(m);
    return g;
  }
  function pollNode(p) {
    var po = p.poll; if (!po || !po.options) return null;
    var box = el("div", "fd-poll" + (po.mine >= 0 ? " is-voted" : ""));
    var total = po.total || 0;
    po.options.forEach(function (o, i) {
      var n = (po.counts && po.counts[i]) || 0, pct = total ? Math.round(n * 100 / total) : 0;
      var b = btn("fd-poll-o" + (po.mine === i ? " is-mine" : ""), '<i class="fd-poll-fill" style="width:' + (po.mine >= 0 ? pct : 0) + '%"></i><span class="fd-poll-l">' + esc(o) + '</span><span class="fd-poll-n">' + (po.mine >= 0 ? pct + "%" : "") + "</span>");
      b.setAttribute("aria-pressed", po.mine === i ? "true" : "false");
      b.addEventListener("click", function (e) { e.stopPropagation(); vote(p, i); });
      box.appendChild(b);
    });
    box.appendChild(el("div", "fd-poll-meta", plural(total, "vote", "votes") + (po.mine >= 0 ? " · tap your choice to undo" : "")));
    return box;
  }
  function paintPoll(id) {
    var p = null; eachCopy(id, function (x) { p = p || x; }); if (!p) return;
    document.querySelectorAll('.fd-post[data-id="' + id + '"] > .fd-body > .fd-poll, .fd-post.is-detail[data-id="' + id + '"] > .fd-poll').forEach(function (old) { var n = pollNode(p); n ? old.replaceWith(n) : old.remove(); });
  }
  function vote(p, i) {
    if (!meKey()) { toast("Sign in to vote"); return; }
    var po = p.poll, prev = JSON.parse(JSON.stringify(po));
    var next = { options: po.options, counts: (po.counts || []).slice(), total: po.total || 0, mine: po.mine };
    if (next.mine >= 0) { next.counts[next.mine]--; next.total--; }
    if (po.mine === i) next.mine = -1; else { next.counts[i] = (next.counts[i] || 0) + 1; next.total++; next.mine = i; }
    eachCopy(p.id, function (x) { x.poll = next; }); paintPoll(p.id);
    haptic(8);
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/vote", { method: "POST", body: { option: po.mine === i ? -1 : i } }).then(function (r) {
      if (!(r && r.ok && r.poll)) throw new Error();
      eachCopy(p.id, function (x) { x.poll = r.poll; }); paintPoll(p.id);
    }).catch(function () { eachCopy(p.id, function (x) { x.poll = prev; }); paintPoll(p.id); toast("Couldn't vote. Try again."); });
  }
  function attachments(p, into) {
    var pn = p.poll && pollNode(p); pn && into.appendChild(pn);
    var gn = p.gif && gifNode(p.gif); gn && into.appendChild(gn);
    if (p.music) into.appendChild(musicCard(p.music));
    var en = p.embed && !(p.music && p.embed.url === p.music.url) && embedCard(p.embed); en && into.appendChild(en);
  }
  /* thread rails (dc, Dec 3): one SVG per thread, drawn from avatar to avatar and stopping 6px short of each one.
     A reply to a reply branches off its parent's rail with a rounded elbow. Redrawn whenever the thread resizes. */
  var RAIL_GAP = 6, SVGNS = "http://www.w3.org/2000/svg";
  function railsMount(root, links) {
    var svg = root.querySelector(":scope > svg.fd-rails");
    if (!svg) { svg = document.createElementNS(SVGNS, "svg"); svg.setAttribute("class", "fd-rails"); svg.setAttribute("aria-hidden", "true"); svg.appendChild(document.createElementNS(SVGNS, "path")); root.appendChild(svg); }
    function draw() {
      if (!root.isConnected) return;
      var R = root.getBoundingClientRect(), d = "";
      links().forEach(function (k) {
        if (!k[0] || !k[1] || !k[0].isConnected || !k[1].isConnected) return;
        var a = k[0].getBoundingClientRect(), b = k[1].getBoundingClientRect();
        if (!a.width || !b.width) return;
        var x = Math.round(a.left + a.width / 2 - R.left), y1 = Math.round(a.bottom - R.top + RAIL_GAP);
        if (k[2]) {
          var cy = Math.round(b.top + b.height / 2 - R.top), x2 = Math.round(b.left - R.left - RAIL_GAP), r = Math.min(12, (x2 - x) / 2, (cy - y1) / 2);
          if (x2 - x < 6 || cy - y1 < 6) return;
          d += "M" + x + " " + y1 + "V" + (cy - r) + "Q" + x + " " + cy + " " + (x + r) + " " + cy + "H" + x2;
        } else {
          var y2 = Math.round(b.top - R.top - RAIL_GAP);
          if (y2 - y1 < 4) return;
          d += "M" + x + " " + y1 + "V" + y2;
        }
      });
      svg.firstChild.setAttribute("d", d);
    }
    if (!root._railRO && window.ResizeObserver) { root._railRO = new ResizeObserver(function () { requestAnimationFrame(draw); }); root._railRO.observe(root); }
    root._rails = draw;
    requestAnimationFrame(draw);
    return draw;
  }
  function avOf(row) { return row && row.querySelector(":scope > .fd-railcol > .fd-av"); }
  /* feed: the post's avatar to its top reply (and any replies you just sent) */
  function feedRails(a) {
    return railsMount(a, function () {
      var av = [avOf(a)].concat([].slice.call(a.querySelectorAll(":scope > .fd-tr")).map(avOf)), out = [];
      for (var i = 0; i + 1 < av.length; i++) out.push([av[i], av[i + 1]]);
      return out;
    });
  }
  /* post page: replies chain down the left; a reply that opens with @name sits under that person's latest reply */
  function placeReply(box, row, r) {
    var m = /^@([A-Za-z0-9_]{1,30})\b/.exec(String(r.text || "").trim()), parent = null;
    if (m) {
      var rows = box.querySelectorAll(":scope > .fd-r");
      for (var i = rows.length - 1; i >= 0; i--) if (rows[i]._author === lc(m[1])) { parent = rows[i]; break; }
    }
    if (!parent) { box.appendChild(row); return; }
    var top = parent._top || parent, at = top.nextElementSibling;
    while (at && at.classList.contains("is-child")) at = at.nextElementSibling;
    row.classList.add("is-child"); row._top = top;
    var av = avOf(row); av && av.classList.add("is-sm");
    box.insertBefore(row, at);
  }
  function replyRails(box) {
    return railsMount(box, function () {
      var rows = [].slice.call(box.querySelectorAll(":scope > .fd-r")), tops = rows.filter(function (x) { return !x.classList.contains("is-child"); }), out = [];
      for (var i = 0; i + 1 < tops.length; i++) out.push([avOf(tops[i]), avOf(tops[i + 1])]);
      rows.forEach(function (x) { if (x.classList.contains("is-child") && x._top && x._top.isConnected) out.push([avOf(x._top), avOf(x), 1]); });
      return out;
    });
  }
  /* a reply shown under its post in the feed (Threads style): the top reply, and replies you just sent */
  function feedReply(p, r, a) {
    var row = el("div", "fd-r fd-tr"); row.dataset.id = r.id; row.dataset.pid = p.id;
    var railc = el("div", "fd-railcol"); railc.appendChild(avButton(r.author, r.authorInfo, true));
    var body = el("div", "fd-body");
    body.appendChild(head(r.author, r.authorInfo, r.createdAt, null));
    if (r.text) body.appendChild(textBox(r.text, r.author, r.authorInfo));
    if (r.media && r.media.length) body.appendChild(photoGrid(r, function (i) { viewer(Object.assign({ author: r.author }, r), i); }));
    var ren = r.embed && embedCard(r.embed); ren && body.appendChild(ren);
    var acts = el("div", "fd-acts");
    var rb = btn("fd-act fd-reply", I.reply, "Reply to " + lc(r.author)); rb.addEventListener("click", function (e) { e.stopPropagation(); inlineReply(p, a, r.author); });
    acts.append(starButton(p, r), rb);
    body.appendChild(acts);
    row.append(railc, body);
    return row;
  }
  /* per dc, Dec 6: a post with replies always shows its thread rail and its most popular reply, never a bare
     "1 reply". The feed sends that reply (topReply), but a reply that arrives live, or one sent from the post page,
     leaves the copy here without it: fetch the post once and use its most-starred reply. */
  var topFetch = {};
  function fillTopReply(p) {
    if (topFetch[p.id]) return;
    topFetch[p.id] = 1;
    api("/api/feed/post/" + encodeURIComponent(p.id)).then(function (r) {
      delete topFetch[p.id];
      var rs = (r && r.ok && r.post && r.post.replies) || [], best = null;
      rs.forEach(function (q) { if (!best || (q.stars || 0) > (best.stars || 0)) best = q; });
      if (!best) return;
      eachCopy(p.id, function (x) { x.topReply = x.topReply || best; x.replyCount = r.post.replyCount; });
      document.querySelectorAll('.fd-post[data-id="' + p.id + '"]:not(.is-detail)').forEach(function (a) {
        if (a.querySelector(":scope > .fd-tr")) return;
        a.classList.add("has-thread");
        var rail = a.querySelector(":scope > .fd-railcol"); if (rail && !rail.querySelector(".fd-rail")) rail.appendChild(el("i", "fd-rail"));
        var row = feedReply(p, best, a), box = a.querySelector(":scope > .fd-inline, :scope > .fd-allr");
        box ? a.insertBefore(row, box) : a.appendChild(row);
        (a._rails || feedRails(a))();
        moreReplies(p, a);
      });
    }).catch(function () { delete topFetch[p.id]; });
  }
  function moreReplies(p, a) {
    var old = a.querySelector(":scope > .fd-allr"); old && old.remove();
    var shown = a.querySelectorAll(":scope > .fd-tr").length;
    if ((p.replyCount || 0) <= shown) return;
    if (!shown) { fillTopReply(p); return; }
    var more = btn("fd-allr"); more.textContent = shown ? "View all " + plural(p.replyCount, "reply", "replies") : plural(p.replyCount, "reply", "replies");
    more.addEventListener("click", function (e) { e.stopPropagation(); openPost(p.id); });
    var box = a.querySelector(":scope > .fd-inline");
    box ? a.insertBefore(more, box) : a.appendChild(more);
  }
  /* reply right from the feed (per dc, #460): a reply box opens under the post, no trip to the post page */
  function inlineReply(p, a, mention) {
    if (!meKey()) { if (authPending()) return; toast("Sign in to reply"); return; }
    var box = a.querySelector(":scope > .fd-inline");
    if (box) {
      if (mention && lc(mention) !== meKey()) { var ta = box.querySelector(".fd-c-text"), tag = "@" + lc(mention) + " "; if (ta && ta.value.indexOf(tag) < 0) { ta.value = tag + ta.value; ta.dispatchEvent(new Event("input")); } }
      box._focus(); return;
    }
    box = composer({ reply: true, inline: true, placeholder: "Reply to " + lc(p.author) + "…", prefill: mention && lc(mention) !== meKey() ? "@" + lc(mention) + " " : "",
      onCancel: function () { box.remove(); },
      send: function (body) {
        return api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies", { method: "POST", body: body }).then(function (x) {
          if (!(x && x.ok && x.reply)) throw new Error((x && x.error) || "Couldn't reply. Try again.");
          setReplyCount(p.id, x.replyCount);
          if (!p.topReply) eachCopy(p.id, function (q) { q.topReply = x.reply; });
          var row = feedReply(p, x.reply, a); row.classList.add("is-new");
          a.classList.add("has-thread");
          var rail = a.querySelector(":scope > .fd-railcol"); if (rail && !rail.querySelector(".fd-rail")) rail.appendChild(el("i", "fd-rail"));
          a.insertBefore(row, box);
          box.remove();
          (a._rails || feedRails(a))();
          moreReplies(p, a);
          toast("Reply sent");
        });
      } });
    box.classList.add("fd-inline");
    a.appendChild(box);
    box._focus();
  }
  /* per dc, Dec 8: the owner's posts carry a faint tilted CC monogram behind them in the feed (only that account; not on the post page) */
  function ccBg(a, p) { if (p && p.authorInfo && p.authorInfo.owner) { a.classList.add("is-cc"); a.appendChild(el("span", "fd-cc")); } }
  function card(p) {
    var t = p.topReply || null;
    var a = el("article", "fd-post" + (t ? " has-thread" : ""));
    a.dataset.id = p.id; a.tabIndex = 0;
    ccBg(a, p);
    var rail = el("div", "fd-railcol");
    rail.appendChild(avButton(p.author, p.authorInfo));
    if (t) rail.appendChild(el("i", "fd-rail"));
    var body = el("div", "fd-body");
    body.appendChild(head(p.author, p.authorInfo, p.createdAt, function (b) { postMenu(p, b); }, true));
    paintVisibility(body, p);
    if (p.text) body.appendChild(textBox(p.text, p.author, p.authorInfo));
    if (p.media && p.media.length) body.appendChild(photoGrid(p, function (i) { viewer(p, i); }));
    attachments(p, body);
    /* per dc, Dec 6: Reply in the feed opens the post page with its reply composer focused. iPhone only raises the
       keyboard for a focus inside the tap, so a throwaway field takes focus now and hands it to the composer. */
    body.appendChild(actions(p, function () { keyboardBridge(); openPost(p.id, true); }));
    a.append(rail, body);
    if (t) a.appendChild(feedReply(p, t, a));
    if (t) feedRails(a);
    moreReplies(p, a);
    a.addEventListener("click", function (e) {
      var at = e.target.closest(".fd-at"), tg = e.target.closest(".fd-tag");
      if (at) { e.stopPropagation(); openProfile(at.dataset.u, at); return; }
      if (tg) { e.stopPropagation(); openTag(tg.dataset.t); return; }
      if (e.target.closest("a,button,.fd-inline,textarea,input")) return;
      if (window.getSelection && String(getSelection()).length) return;
      openPost(p.id);
    });
    a.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target === a) openPost(p.id); });
    return a;
  }
  function paintAll(id) {
    document.querySelectorAll('.fd-post[data-id="' + id + '"]').forEach(function (c) {
      var p = null; eachCopy(id, function (x) { p = p || x; }); if (!p) return;
      var sv = c.querySelector(".fd-save"); if (sv) { sv.classList.toggle("is-on", !!p.saved); sv.setAttribute("aria-label", p.saved ? "Remove from saved" : "Save"); }
      var rn = c.querySelector(":scope > .fd-body .fd-reply .fd-n"); if (rn) rn.textContent = p.replyCount || "";
      var host = c.classList.contains("is-detail") ? c : c.querySelector(":scope > .fd-body");
      if (host) paintVisibility(host, p);
      if (c.classList.contains("is-detail")) return;
      moreReplies(p, c);
    });
  }
  /* per dc, Dec 6: giving a Star bursts: a gold ring swells out and small stars fly off and fade around the icon */
  function starBurst(sb) {
    if (RM.matches || !sb) return;
    var ic = sb.querySelector(".fd-star-ic") || sb, r = ic.getBoundingClientRect();
    var fx = el("span", "fd-burst"); fx.style.left = r.left + r.width / 2 + "px"; fx.style.top = r.top + r.height / 2 + "px";
    fx.appendChild(el("i", "fd-burst-ring"));
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2 + (i % 2 ? 0.2 : 0), d = i % 2 ? 18 : 26, sp = el("i", "fd-burst-p" + (i % 2 ? " is-dot" : ""));
      sp.innerHTML = i % 2 ? "" : star("fd-burst-s");
      fx.appendChild(sp);
      sp.animate && sp.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 1 }, { transform: "translate(calc(-50% + " + (Math.cos(a) * d).toFixed(1) + "px),calc(-50% + " + (Math.sin(a) * d).toFixed(1) + "px)) scale(1)", opacity: 1, offset: 0.6 }, { transform: "translate(calc(-50% + " + (Math.cos(a) * d * 1.25).toFixed(1) + "px),calc(-50% + " + (Math.sin(a) * d * 1.25).toFixed(1) + "px)) scale(.4)", opacity: 0 }], { duration: 620, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" });
    }
    document.body.appendChild(fx);
    setTimeout(function () { fx.remove(); }, 700);
  }
  function giveStar(p, reply, sb) {
    var target = reply || p, mine = meKey() && meKey() === lc(target.author);
    if (!meKey()) { toast("Sign in to give Stars"); return; }
    if (mine) { toast("Stars come from other people"); return; }
    /* tapping a Star you gave takes it back (per dc, #462) */
    var undo = !!target.starred;
    function set(on, n) {
      target.starred = on; target.stars = n;
      if (!reply) eachCopy(p.id, function (x) { x.starred = on; x.stars = n; });
      else eachCopy(p.id, function (x) { [x.topReply].concat(x.replies || []).forEach(function (q) { if (q && q.id === reply.id) { q.starred = on; q.stars = n; } }); });
      document.querySelectorAll(reply ? '.fd-r[data-pid="' + p.id + '"][data-id="' + reply.id + '"] .fd-star' : '.fd-post[data-id="' + p.id + '"] > .fd-body .fd-star').forEach(function (b) { b.classList.toggle("is-on", on); b.querySelector(".fd-n").textContent = n || ""; });
      var st = !reply && document.querySelector(".fd-stats-stars"); if (st) st.textContent = plural(n, "Star", "Stars");
    }
    var before = target.stars || 0;
    if (undo) set(false, Math.max(0, before - 1));
    else { set(true, before + 1); sb.classList.add("is-pop"); setTimeout(function () { sb.classList.remove("is-pop"); }, 700); starBurst(sb); }
    haptic(10);
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/star", { method: "POST", body: reply ? { replyId: reply.id } : {} }).then(function (r) {
      if (r && r.ok) { set(r.starred === void 0 ? !undo : !!r.starred, r.stars); return; }
      throw new Error((r && r.error) || "Couldn't update the Star");
    }).catch(function (e) {
      set(undo, before);
      var m = String(e && e.message || "");
      toast(m === "not enough stars" ? "You're out of Stars" : m === "star spent" ? "That Star was already spent, so it can't come back" : m === "already starred" ? "You already gave this a Star" : undo ? "Couldn't take the Star back. Try again." : "Couldn't give a Star. Try again.");
    });
  }
  function toggleSave(p) {
    if (!meKey()) { toast("Sign in to save posts"); return; }
    var on = !p.saved;
    eachCopy(p.id, function (x) { x.saved = on; }); p.saved = on; paintAll(p.id);
    var sv = F.saved;
    if (sv) { if (on) { if (!sv.posts.some(function (x) { return x.id === p.id; })) sv.posts.unshift(p); } else sv.posts = sv.posts.filter(function (x) { return x.id !== p.id; }); }
    haptic(8);
    toast(on ? "Saved" : "Removed from saved");
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/bookmark", { method: "POST", body: { on: on } }).then(function (r) {
      if (!(r && r.ok)) throw new Error();
      if (!on && S.view === "list" && S.feed === "saved") dropCard(p.id);
    }).catch(function () {
      eachCopy(p.id, function (x) { x.saved = !on; }); p.saved = !on; paintAll(p.id);
      if (sv) sv.loaded = false;
      toast("Couldn't save. Try again.");
    });
  }
  function copy(url) {
    try { navigator.clipboard.writeText(url).then(function () { toast("Link copied"); }, function () { toast(url); }); } catch (e) { toast(url); }
  }
  function share(p) {
    var url = postUrl(p.id), text = p.text ? p.text.slice(0, 120) : "A post on the Globe";
    if (navigator.share) { navigator.share({ title: "Misère Perdue · Globe", text: text, url: url }).catch(function () {}); return; }
    copy(url);
  }
  function removePost(p) {
    api("/api/feed/post/" + encodeURIComponent(p.id), { method: "DELETE" }).then(function (r) {
      if (!(r && r.ok)) throw new Error();
      dropPost(p.id);
      if (S.view === "post") goBack();
      toast("Post deleted");
    }).catch(function () { toast("Couldn't delete. Try again."); });
  }
  function dropCard(id) {
    var c = list && list.querySelector('.fd-post[data-id="' + id + '"]');
    if (c) { c.classList.add("is-out"); setTimeout(function () { c.remove(); emptyState(); }, RM.matches ? 0 : 260); }
  }
  function dropPost(id, immediate) {
    Object.keys(F).forEach(function (k) {
      F[k].posts = F[k].posts.filter(function (x) { return x.id !== id; });
      F[k].queued = F[k].queued.filter(function (x) { return x.id !== id; });
    });
    if (!immediate) return dropCard(id);
    if (list) { list.querySelector('.fd-post[data-id="' + id + '"]')?.remove(); emptyState(); }
    if (pill && S.view === "list") pill.hidden = !feedState(curKey()).queued.length;
    if (S.view === "post" && S.postId === id) {
      S.post = null; replyForm = null;
      if (root?.isConnected) renderPost(id);
    }
  }

  /* ---------- composer ---------- */
  var people = {};
  function lookupPeople(q, fresh) {
    if (!fresh && people[q]) return Promise.resolve(people[q]);
    return api("/api/feed/people?q=" + encodeURIComponent(q)).then(function (r) { if (!r || !r.ok || !Array.isArray(r.users)) return []; people[q] = r.users; return r.users; }, function () { return []; });
  }
  function ring(left, max) {
    var C = 2 * Math.PI * 9, used = Math.min(1, (max - left) / max);
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" class="bg"/><circle cx="12" cy="12" r="9" class="fg" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + (C * (1 - used)).toFixed(2) + '"/></svg>'; /* just the ring, no number inside (per dc, Dec 8) */
  }
  function composer(opts) {
    opts = opts || {};
    var u = me();
    if (!u && authPending()) {
      /* signed in, waiting for chat to say who: a quiet placeholder (never "Sign in") */
      return el("div", "fd-compose is-pending" + (opts.reply ? " is-reply" : ""), '<div class="fd-railcol"><span class="fd-av"><i class="fd-skav"></i></span></div><div class="fd-c-main"><b class="fd-skline"></b><b class="fd-skline is-2"></b></div>');
    }
    if (!u) {
      var so = el("div", "fd-signup", "<div><b>Join the conversation</b><p>Sign in to post, reply and save posts</p></div>");
      var b = btn("fd-btn", "Sign in"); b.addEventListener("click", signIn); so.appendChild(b);
      return so;
    }
    var maxPh = opts.reply ? 1 : 4, maxLen = opts.reply ? 500 : 1000;
    /* the feed composer (dc, Dec 3): a pill like the reply bar that opens into a card with labelled tools */
    var pm = !opts.reply && !opts.bar;
    var f = el("form", "fd-compose" + (opts.reply ? " is-reply" : "") + (opts.bar ? " fd-rbar" : "") + (pm ? " fd-cpill" : "")); f.noValidate = true;
    var railc = el("div", "fd-railcol"); var av = el("span", "fd-av"); av.appendChild(avatarNode(u.username, u, "sm")); railc.appendChild(av);
    var main = el("div", "fd-c-main");
    var nm = el("div", "fd-c-name"); nm.textContent = lc(u.username);
    var ta = el("textarea", "fd-c-text"); ta.rows = 1; ta.maxLength = maxLen;
    ta.placeholder = opts.placeholder || (opts.reply ? "Reply…" : "What's new?"); ta.setAttribute("aria-label", ta.placeholder);
    if (opts.prefill) ta.value = opts.prefill;
    var ac = el("div", "fd-ac"); ac.setAttribute("role", "listbox"); ac.hidden = true;
    var thumbs = el("div", "fd-c-thumbs");
    var bar = el("div", "fd-c-bar");
    var pick = btn("fd-tool", I.photo, opts.reply ? "Add a photo or video" : "Add photos or videos");
    var atb = btn("fd-tool", I.at, "Mention someone");
    var hsb = btn("fd-tool", I.hash, "Add a tag");
    var file = el("input"); file.type = "file"; file.accept = "image/*,video/*"; file.multiple = maxPh > 1; file.hidden = true;
    var count = el("span", "fd-ring");
    var post = el("button", "fd-c-post", opts.reply ? "Reply" : "Post"); post.type = "submit"; post.disabled = true;
    /* posts can carry a GIF, a poll or a song (per dc, #462); one of those at a time */
    var extra = { gif: null, music: null, poll: null }, extraBox = el("div", "fd-c-extra");
    var gifb = null, pollb = null, musb = null;
    if (!opts.reply) {
      gifb = btn("fd-tool", I.gif, "Add a GIF"); pollb = btn("fd-tool", I.poll, "Add a poll"); musb = btn("fd-tool", I.music, "Add a song");
      gifb.addEventListener("click", function () { openGifs(function (url) { setExtra("gif", url); }); });
      musb.addEventListener("click", function () { openMusic(function (m) { setExtra("music", m); }); });
      pollb.addEventListener("click", function () {
        if (extra.poll) { setExtra(null); return; }
        setExtra("poll", ["", ""]);
        /* straight to the question, or the first option when there already is one */
        if (!ta.value.trim()) ta.focus(); else { var first = extraBox.querySelector(".fd-poll-in"); first && first.focus(); }
      });
    }
    if (pm) {
      /* tools sit in a scrolling tray with labels; the hint, ring and send circle sit under them */
      var tray = el("div", "fd-c-tray");
      [[pick, "Photo"], [gifb, "GIF"], [pollb, "Poll"], [musb, "Song"], [atb, "Mention"], [hsb, "Tag"]].forEach(function (x) { if (!x[0]) return; x[0].appendChild(el("span", "fd-tool-l", x[1])); tray.appendChild(x[0]); });
      post.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
      post.setAttribute("aria-label", "Post");
      bar.append(tray, file, el("span", "fd-sp"), count);
    } else {
      bar.append(pick);
      if (gifb) bar.append(gifb, pollb, musb);
      bar.append(atb, hsb, file, el("span", "fd-sp"), count);
    }
    if (opts.onCancel) { var cancel = btn("fd-c-cancel", "Cancel"); cancel.addEventListener("click", function (e) { e.stopPropagation(); opts.onCancel(); }); bar.appendChild(cancel); }
    bar.appendChild(post);
    var atField = el("div", "mp-at-field mp-at-feed"), atChip = btn("mp-at-chip"), atNext = btn("mp-at-next", "›", "Next username suggestion"), atStatus = el("span", "gl-sr");
    atNext.hidden = atChip.hidden = true; atStatus.setAttribute("role", "status");
    atChip.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    atChip.addEventListener("click", function () { choose(acSel); });
    atNext.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    atNext.addEventListener("click", function () { acSel = (acSel + 1) % acItems.length; paintAc(); ta.focus(); });
    atField.append(ta, atChip, atNext, atStatus);
    main.append(nm, atField, ac, thumbs, extraBox, bar);
    f.append(railc, main);
    /* what you're replying to (per dc, #467): shown above the field while the pill is open */
    if (opts.bar || pm) {
      /* the closed pill is one target (dc, Dec 3): a tap anywhere on it, the send circle included, opens the reply */
      f.addEventListener("click", function (e) { if (!f.classList.contains("is-open") && e.target !== ta && !(pm && e.target.closest(".fd-tool"))) ta.focus(); });
      /* the reply menu grows out of its own bar (per dc): height animates from the pill, content fades in */
      var wasOpen = false;
      new MutationObserver(function () {
        var open = f.classList.contains("is-open");
        if (open === wasOpen) return;
        wasOpen = open;
        if (RM.matches || !f.animate) { grow(); return; }
        /* the observer runs after the class changed, so the old size is read by flipping it back for a moment
           (dc, Dec 3: it was read after the change, so nothing ever animated); all before the next paint */
        f.classList.toggle("is-open", !open); grow(); var from = f.offsetHeight;
        /* where the field, the avatar and each tool sit before the change, so they glide to their new places
           instead of jumping (per dc, Dec 9: the text jumped down and the pill's icons blinked out) */
        var movers = pm ? [].slice.call(f.querySelectorAll(".fd-c-text, .fd-railcol .fd-av, .fd-c-tray .fd-tool, .fd-c-post")) : [];
        var was = movers.map(function (n) { var r = n.getBoundingClientRect(); return r.width ? r : null; });
        f.classList.toggle("is-open", open);
        grow(); /* dc, Dec 3: the field kept its closed-pill height on opening, cutting off "Reply to …" */
        var to = f.offsetHeight;
        if (Math.abs(to - from) < 2) return;
        var EZ = "cubic-bezier(.32,.72,0,1)";
        if (pm) {
          /* the feed composer (dc, Dec 3): the pill springs open into the card, corners easing from round to soft,
             then the name, the field and the tool strip rise in one after another; closing runs it back */
          var dur = open ? 460 : 340, ez = open ? "cubic-bezier(.2,.9,.25,1.08)" : EZ;
          /* the card's real height animates (per dc, Dec 9: a clip-path reveal cut off its rim and shadow, and Safari drew the frosted
             backdrop as a square box while it ran); the glass, rim, shadow and corners stay whole the whole way, and the feed below follows */
          f.animate([{ height: from + "px" }, { height: to + "px" }], { duration: dur, easing: ez });
          /* the open tray scrolls sideways, which would clip the icons gliding down from the pill: unclipped while they move */
          var tr3 = f.querySelector(".fd-c-tray");
          if (tr3) tr3.style.overflow = "visible";
          var glided = [];
          movers.forEach(function (n, i) {
            var a = was[i], b2 = n.getBoundingClientRect();
            if (!a || !b2.width) return;
            var dx = a.left - b2.left, dy = a.top - b2.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            glided.push(n);
            var an = n.animate([{ transform: "translate3d(" + dx + "px," + dy + "px,0)" }, { transform: "none" }], { duration: dur, easing: ez });
            if (tr3 && tr3.contains(n)) { tr3._an = an; an.finished.then(function () { if (tr3._an === an) tr3.style.overflow = ""; }, function () { if (tr3._an === an) tr3.style.overflow = ""; }); }
          });
          if (tr3 && !glided.some(function (n) { return tr3.contains(n); })) tr3.style.overflow = "";
          if (open) {
            var nm2 = f.querySelector(".fd-c-name");
            nm2 && nm2.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 60, easing: EZ, fill: "backwards" });
            /* the tools that weren't in the pill pop in one after another; the ones that were just glide down */
            [].forEach.call(f.querySelectorAll(".fd-c-tray .fd-tool, .fd-c-post"), function (n, i) { if (glided.indexOf(n) < 0) n.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 120 + i * 28, easing: "cubic-bezier(.2,.9,.25,1.2)", fill: "backwards" }); });
          }
          return;
        }
        f.animate([{ height: from + "px" }, { height: to + "px" }], { duration: 320, easing: EZ });
        if (open) [].forEach.call(f.querySelectorAll(".fd-rprev,.fd-c-bar"), function (n) { n.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 80, easing: EZ, fill: "backwards" }); });
      }).observe(f, { attributes: true, attributeFilter: ["class"] });
    }
    if (opts.bar) {
      var prev = el("div", "fd-rprev");
      f._target = function (t) {
        t = t || opts.target;
        prev.innerHTML = "";
        if (!t) return;
        prev.append(el("small", "", 'Replying to <b>' + esc(lc(t.author)) + "</b>"), el("span", "", esc(String(t.text || "").replace(/\s+/g, " ").slice(0, 160))));
        /* cancel the reply (per dc, Dec 8): clears what you wrote and closes the bar */
        var cx = btn("fd-rprev-x", I.close, "Cancel reply");
        cx.addEventListener("pointerdown", function (e) { e.preventDefault(); });
        cx.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          ta.value = opts.prefill || ""; photos = []; thumbs.innerHTML = ""; setExtra(null); f._target(null); ta.blur(); grow(); refresh(); haptic(8);
        });
        prev.appendChild(cx);
      };
      f._target(null);
      f.insertBefore(prev, f.firstChild);
      f.addEventListener("focusout", function () { setTimeout(function () { if (!f.contains(document.activeElement) && !ta.value.trim()) f._target(null); }, 200); });
      /* the bar is fixed to the bottom, so on phones the keyboard covered it (dc, Dec 3): while it's focused
         it rides on top of the keyboard, measured from the visual viewport */
      var vv = window.visualViewport, kbOn = false;
      var lift = function () {
        var k = vv ? Math.round(window.innerHeight - vv.height - Math.max(0, Math.min(vv.offsetTop || 0, window.innerHeight - vv.height))) : 0;
        if (k > 80) { f.style.bottom = k + 8 + "px"; f.classList.add("is-kb"); }
        else { f.style.bottom = ""; f.classList.remove("is-kb"); }
      };
      f.addEventListener("focusin", function () {
        if (!vv || kbOn) return;
        kbOn = true; vv.addEventListener("resize", lift); vv.addEventListener("scroll", lift);
        lift(); setTimeout(lift, 300); setTimeout(lift, 700);
      });
      f.addEventListener("focusout", function () {
        setTimeout(function () {
          if (!kbOn || f.contains(document.activeElement)) return;
          kbOn = false; vv.removeEventListener("resize", lift); vv.removeEventListener("scroll", lift);
          f.style.bottom = ""; f.classList.remove("is-kb");
        }, 150);
      });
    }
    var photos = [];
    function setExtra(kind, val) {
      extra = { gif: null, music: null, poll: null };
      if (kind) extra[kind] = val;
      extraBox.innerHTML = "";
      ta.placeholder = extra.poll ? "Ask a question…" : (opts.placeholder || "What's new?");
      [gifb, pollb, musb].forEach(function (b) { b && b.classList.remove("is-on"); });
      if (extra.gif) {
        gifb.classList.add("is-on");
        var g = gifNode(extra.gif); if (g) { g.classList.add("is-draft"); var x = btn("fd-c-th-x", I.close, "Remove GIF"); x.addEventListener("click", function () { setExtra(null); }); g.appendChild(x); extraBox.appendChild(g); }
      } else if (extra.music) {
        musb.classList.add("is-on");
        var mc = musicCard(extra.music); mc.removeAttribute("href"); mc.classList.add("is-draft");
        var mx = btn("fd-c-th-x", I.close, "Remove song"); mx.addEventListener("click", function (e) { e.preventDefault(); setExtra(null); }); mc.appendChild(mx); extraBox.appendChild(mc);
      } else if (extra.poll) {
        pollb.classList.add("is-on");
        var pe = el("div", "fd-poll-edit");
        var draw = function () {
          pe.innerHTML = "";
          extra.poll.forEach(function (v, i) {
            var row = el("div", "fd-poll-er"), inp = el("input", "fd-poll-in"); inp.type = "text"; inp.maxLength = 60; inp.value = v; inp.placeholder = "Option " + (i + 1); inp.setAttribute("aria-label", "Option " + (i + 1));
            inp.addEventListener("input", function () { extra.poll[i] = inp.value; refresh(); });
            row.appendChild(inp);
            if (extra.poll.length > 2) { var rm = btn("fd-poll-rm", I.close, "Remove option " + (i + 1)); rm.addEventListener("click", function () { extra.poll.splice(i, 1); draw(); refresh(); }); row.appendChild(rm); }
            pe.appendChild(row);
          });
          var foot = el("div", "fd-poll-ef");
          if (extra.poll.length < 4) { var add = btn("fd-poll-add", "+ Add option"); add.addEventListener("click", function () { extra.poll.push(""); draw(); refresh(); var ins = pe.querySelectorAll(".fd-poll-in"); ins[ins.length - 1].focus(); }); foot.appendChild(add); }
          var drop = btn("fd-poll-drop", "Remove poll"); drop.addEventListener("click", function () { setExtra(null); }); foot.appendChild(drop);
          pe.appendChild(foot);
        };
        draw(); extraBox.appendChild(pe);
      }
      refresh();
    }
    function refresh() {
      var len = ta.value.trim().length, pend = photos.some(function (x) { return x.pending; }), have = photos.some(function (x) { return x.id; }) || !!extra.gif || !!extra.music;
      var pollBad = !!extra.poll && (!len || extra.poll.filter(function (v) { return v.trim(); }).length < 2);
      post.disabled = pend || pollBad || (!len && !have) || f.classList.contains("is-busy");
      var left = maxLen - ta.value.length;
      if (count._n !== ta.value.length) { count._n = ta.value.length; count.innerHTML = ta.value.length ? ring(left, maxLen) : ""; }
      count.classList.toggle("is-warn", left <= 40); count.classList.toggle("is-over", left <= 0);
      pick.disabled = photos.length >= maxPh;
      f.classList.toggle("is-open", !!(len || photos.length || extra.gif || extra.music || extra.poll || f.contains(document.activeElement) || !ac.hidden));
    }
    /* typing stays light (per dc, Dec 9): the field is only re-measured when its text could need another height,
       and at most once a frame */
    var lastH = 0, lastLen = -1;
    function grow() {
      var n = ta.value.length;
      if (n > lastLen && lastH && ta.scrollHeight <= lastH) { lastLen = n; return; } // grew but still fits
      lastLen = n; ta.style.height = "auto"; lastH = Math.min(ta.scrollHeight, 300); ta.style.height = lastH + "px";
    }
    var typed = 0;
    function onType() { if (typed) return; typed = requestAnimationFrame(function () { typed = 0; grow(); refresh(); suggest(); }); }
    /* @ and # autocomplete */
    var acItems = [], acSel = 0, acTok = null, acTimer = 0;
    function tokenAt() {
      var pos = ta.selectionStart, before = ta.value.slice(0, pos), m = /(^|[\s(])([@#])([A-Za-z0-9_]{0,30})$/.exec(before);
      return m ? { kind: m[2], q: m[3].toLowerCase(), start: pos - m[3].length - 1, end: pos } : null;
    }
    function hideAc() { clearTimeout(acTimer); atNext.hidden = atChip.hidden = true; atStatus.textContent = ""; ac.hidden = true; ac.innerHTML = ""; acItems = []; acTok = null; refresh(); }
    function paintAc() {
      ac.innerHTML = "";
      if (!acItems.length) { hideAc(); return; }
      if (acTok && acTok.kind === "@") {
        ac.hidden = true; atChip.hidden = false; atNext.hidden = acItems.length < 2;
        atChip.textContent = "@" + lc(acItems[acSel].user.username);
        atStatus.textContent = atChip.textContent + " suggested" + (acItems.length > 1 ? ", " + (acSel + 1) + " of " + acItems.length + "; use arrow keys for more" : "");
        refresh(); return;
      }
      atNext.hidden = atChip.hidden = true; atStatus.textContent = "";
      acItems.forEach(function (it, i) {
        var r = btn("fd-ac-row" + (i === acSel ? " on" : "")); r.setAttribute("role", "option"); r.setAttribute("aria-selected", i === acSel ? "true" : "false");
        if (it.user) { var a = el("span", "fd-ac-av"); a.appendChild(avatarNode(it.user.username, it.user, "sm")); r.append(a, el("span", "fd-ac-t", esc(lc(it.user.username)))); }
        else r.append(el("span", "fd-ac-hash", "#"), el("span", "fd-ac-t", esc(it.tag)));
        r.addEventListener("pointerdown", function (e) { e.preventDefault(); });
        r.addEventListener("click", function () { choose(i); });
        ac.appendChild(r);
      });
      ac.hidden = false; refresh();
    }
    function choose(i) {
      var it = acItems[i], t = acTok; if (!it || !t) return;
      var ins = (t.kind === "@" ? "@" + lc(it.user.username) : "#" + it.tag) + " ";
      ta.value = ta.value.slice(0, t.start) + ins + ta.value.slice(t.end);
      var c = t.start + ins.length; ta.focus(); ta.setSelectionRange(c, c);
      hideAc(); grow(); refresh();
    }
    function suggest() {
      var t = tokenAt();
      hideAc();
      if (!t) { hideAc(); return; }
      acTok = t;
      if (t.kind === "#") {
        acItems = S.trend.filter(function (x) { return x.tag.indexOf(t.q) === 0 && x.tag !== t.q; }).slice(0, 5).map(function (x) { return { tag: x.tag }; });
        acSel = 0; paintAc(); return;
      }
      if (!t.q) { hideAc(); return; }
      acTimer = setTimeout(function () {
        lookupPeople(t.q).then(function (us) {
          var now = tokenAt(); if (document.activeElement !== ta || acTok !== t || !now || now.start !== t.start || now.q !== t.q || now.kind !== "@") return;
          acItems = us.filter(function (x) { return lc(x.username) !== meKey(); }).slice(0, 5).map(function (x) { return { user: x }; });
          acSel = 0; paintAc();
        });
      }, 140);
    }
    ta.addEventListener("input", function (e) { if (!e.isComposing) onType(); else hideAc(); });
    ta.addEventListener("compositionend", onType);
    ta.addEventListener("click", suggest);
    ta.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", { cancelable: true })); return; }
      if ((ac.hidden && atChip.hidden) || !acItems.length || e.isComposing) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); acSel = (acSel + (e.key === "ArrowDown" ? 1 : acItems.length - 1)) % acItems.length; paintAc(); }
      else if (e.key === "Enter" || (e.key === "Tab" && !e.shiftKey)) { e.preventDefault(); choose(acSel); }
      else if (e.key === "Escape") hideAc();
    });
    ta.addEventListener("focus", refresh);
    ta.addEventListener("blur", function () { setTimeout(function () { if (!atField.contains(document.activeElement)) { hideAc(); } refresh(); }, 150); });
    function insertChar(ch) {
      var s = ta.selectionStart == null ? ta.value.length : ta.selectionStart, e2 = ta.selectionEnd == null ? s : ta.selectionEnd;
      var pre = ta.value.slice(0, s), add = (pre && !/\s$/.test(pre) ? " " : "") + ch;
      ta.value = pre + add + ta.value.slice(e2); var c = s + add.length;
      ta.focus(); ta.setSelectionRange(c, c); grow(); refresh(); suggest();
    }
    atb.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    hsb.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    atb.addEventListener("click", function () { insertChar("@"); });
    hsb.addEventListener("click", function () { insertChar("#"); if (!S.trend.length) loadTrend(); });
    pick.addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      [].slice.call(file.files || []).slice(0, maxPh - photos.length).forEach(function (fl) {
        var ph = { id: null, pending: true, el: el("div", "fd-c-th is-busy") };
        var x = btn("fd-c-th-x", I.close, "Remove photo");
        x.addEventListener("click", function () { photos = photos.filter(function (q) { return q !== ph; }); ph.el.remove(); refresh(); });
        ph.el.appendChild(x); thumbs.appendChild(ph.el); photos.push(ph); refresh();
        var vid = /^video\//.test(fl.type || "");
        /* the thumbnail shows at once from the file itself, while it's compressed and sent */
        if (!vid && window.URL && URL.createObjectURL) { ph.url = URL.createObjectURL(fl); ph.el.style.backgroundImage = "url(" + ph.url + ")"; }
        (vid ? readVideo(fl).then(function (d) {
          var pv = el("video", "fd-c-th-v"); pv.muted = true; pv.playsInline = true; pv.setAttribute("playsinline", ""); pv.preload = "metadata"; pv.src = URL.createObjectURL(fl) + "#t=0.1";
          ph.el.insertBefore(pv, x); ph.el.classList.add("is-vid");
          return upload(d, "video");
        }) : readPhoto(fl).then(function (d) { return upload(d.data, "image", d.hash); })).then(function (id) {
          ph.id = id; ph.pending = false; ph.el.classList.remove("is-busy"); refresh();
        }).catch(function (e) { toast(e && e.message ? e.message : "Upload failed"); photos = photos.filter(function (q) { return q !== ph; }); ph.el.remove(); refresh(); });
      });
      file.value = "";
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (post.disabled) return;
      var body = { text: ta.value.trim(), media: photos.filter(function (x) { return x.id; }).map(function (x) { return x.id; }) };
      if (extra.gif) body.gif = extra.gif;
      if (extra.music) body.music = extra.music;
      if (extra.poll) body.poll = { options: extra.poll.map(function (v) { return v.trim(); }).filter(Boolean) };
      /* faster (per dc, Dec 9): the composer clears and closes the moment you post; if sending fails, what you wrote
         (text, photos, GIF, song or poll) comes back so nothing is lost */
      var keep = { text: ta.value, photos: photos, thumbs: document.createDocumentFragment(), extra: extra };
      while (thumbs.firstChild) keep.thumbs.appendChild(thumbs.firstChild);
      hideAc(); ta.value = opts.prefill || ""; photos = []; setExtra(null); ta.blur(); grow(); haptic(10);
      f.classList.add("is-busy"); refresh();
      opts.send(body).then(function () {
        /* a song in the post becomes your profile's now playing too (per dc, Dec 6e) */
        try { body.music && body.music.url && window.MPChat && MPChat.listenFromSong && MPChat.listenFromSong(body.music.url); } catch (_) {}
        keep.photos.forEach(function (x) { x.url && URL.revokeObjectURL(x.url); });
      }).catch(function (er) {
        toast(er && er.message ? er.message : "Couldn't post. Try again.");
        if (!ta.value.trim() && !photos.length) {
          ta.value = keep.text; photos = keep.photos; thumbs.appendChild(keep.thumbs);
          var k = keep.extra; setExtra(k.gif ? "gif" : k.music ? "music" : k.poll ? "poll" : null, k.gif || k.music || k.poll);
          lastLen = -1; grow();
        }
      }).then(function () { f.classList.remove("is-busy"); refresh(); });
    });
    f._focus = function () { ta.focus(); var c = ta.value.length; try { ta.setSelectionRange(c, c); } catch (e) {} };
    setTimeout(function () { grow(); refresh(); }, 0);
    return f;
  }

  /* ---------- GIF and music pickers (sheets from the nav) ---------- */
  function sheet(title, cls) {
    if (!(window.MPProfiles && MPProfiles.openSheet)) return null;
    var sh = MPProfiles.openSheet({ title: title, owner: "fd-pick", bodyClass: "fd-pick " + cls, maxHeight: 600 });
    /* the sheet follows its content (dc, Dec 3: the GIF sheet kept the loading line's height once the GIFs came in) */
    if (sh && sh.resize && window.ResizeObserver) {
      var t = 0, ro = new ResizeObserver(function () { clearTimeout(t); t = setTimeout(function () { if (sh.body.isConnected) sh.resize(); else ro.disconnect(); }, 60); });
      ro.observe(sh.body); [].forEach.call(sh.body.children, function (c) { ro.observe(c); });
      new MutationObserver(function (m) { m.forEach(function (x) { [].forEach.call(x.addedNodes, function (n) { n.nodeType === 1 && ro.observe(n); }); }); }).observe(sh.body, { childList: true });
    }
    /* the keyboard (dc, Dec 3): the nav the sheet grows from rides on top of it (dock.js), so the sheet only
       has to refit its height whenever the visible area changes */
    var vv = window.visualViewport;
    if (sh && vv && sh.resize) {
      var raf = 0, refit = function () {
        if (!sh.body.isConnected) { vv.removeEventListener("resize", refit); vv.removeEventListener("scroll", refit); return; }
        cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { sh.resize(); });
      };
      vv.addEventListener("resize", refit); vv.addEventListener("scroll", refit);
    }
    return sh;
  }
  /* while searching (per dc, Dec 8): rows that shimmer where the results will land, not a line of text */
  function skelRows(n) {
    var f = document.createDocumentFragment();
    for (var i = 0; i < n; i++) f.appendChild(el("div", "mp-skel-row", '<i class="mp-skel mp-skel-art"></i><span><i class="mp-skel mp-skel-l1"></i><i class="mp-skel mp-skel-l2"></i></span>'));
    return f;
  }
  function openGifs(onPick) {
    if (!(window.MPChat && MPChat.gifPicker)) { toast("GIFs aren't ready yet. Try again in a moment."); return; }
    var sh = sheet("GIFs", "fd-pick-gif"); if (!sh) { toast("GIFs aren't available here"); return; }
    MPChat.gifPicker(sh.body, sh.close, function (url) { onPick(url); });
    sh.resize && sh.resize();
    setTimeout(function () { var q = sh.body.querySelector("input"); q && q.focus({ preventScroll: true }); }, 380);
  }
  function openMusic(onPick) {
    if (!(window.MPChat && MPChat.musicSearch)) { toast("Music isn't ready yet. Try again in a moment."); return; }
    var sh = sheet("Add a song", "fd-pick-music"); if (!sh) { toast("Music isn't available here"); return; }
    var lab = el("label", "fd-msearch", I.search), inp = el("input"); inp.type = "search"; inp.placeholder = "Search Apple Music"; inp.setAttribute("aria-label", "Search Apple Music"); inp.enterKeyHint = "search";
    lab.appendChild(inp);
    /* a fixed-height results box like the GIF grid (dc, Dec 6j), so the sheet doesn't jump when the keyboard opens */
    var st = el("p", "fd-mstatus"), ul = el("div", "fd-mlist"), box = el("div", "fd-mbox");
    box.append(st, ul); sh.body.append(lab, box);
    var t = 0, ac = null, epoch = 0;
    function row(m) {
      var b = btn("fd-mrow"), art = el("span", "fd-music-art", I.music);
      if (m.art) { var im = el("img"); im.src = m.art; im.alt = ""; im.loading = "lazy"; im.onerror = function () { im.remove(); }; art.appendChild(im); }
      var tx = el("span", "fd-music-tx"); tx.append(el("b", "", esc(m.title) + (m.explicit ? ' <i class="fd-e" aria-label="Explicit">E</i>' : "")), el("span", "", esc(m.artist || "") + (m.np ? " · Now Playing" : "")));
      b.append(art, tx);
      b.addEventListener("click", function () {
        MPChat.musicRecentAdd && MPChat.musicRecentAdd(m);
        onPick({ url: m.url, title: m.title, artist: m.artist || "", art: m.art || null }); sh.close();
      });
      return b;
    }
    /* before you type: the songs you picked lately, in Chat or as your Now Playing (dc, Dec 3) */
    function recent() {
      ul.innerHTML = "";
      var list = MPChat.musicRecent ? MPChat.musicRecent() : [];
      st.textContent = list.length ? "" : "Find a song to share";
      list.forEach(function (m) { ul.appendChild(row(m)); });
      sh.resize && sh.resize();
    }
    function find() {
      var q = inp.value.trim(), my = ++epoch;
      if (ac) { try { ac.abort(); } catch (e) {} }
      if (q.length < 2) { recent(); return; }
      ac = window.AbortController ? new AbortController() : null;
      st.textContent = ""; ul.innerHTML = ""; ul.appendChild(skelRows(6)); ul.setAttribute("aria-busy", "true");
      MPChat.musicSearch(q, ac && ac.signal).then(function (list) {
        if (my !== epoch) return;
        ul.innerHTML = ""; ul.removeAttribute("aria-busy");
        list = (list || []).filter(function (m) { return m.url && m.title; }).slice(0, 25);
        st.textContent = list.length ? "" : "No songs found";
        list.forEach(function (m) {
          ul.appendChild(row(m));
        });
        sh.resize && sh.resize();
      }).catch(function (e) { if (my === epoch && (!e || e.name !== "AbortError")) { ul.innerHTML = ""; ul.removeAttribute("aria-busy"); st.textContent = "Couldn't reach Apple Music. Try again."; } });
    }
    inp.addEventListener("input", function () { clearTimeout(t); t = setTimeout(find, 280); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); clearTimeout(t); find(); } });
    find();
    setTimeout(function () { inp.focus({ preventScroll: true }); }, 380);
  }


  /* ---------- trending ---------- */
  var trendRequest = null;
  function loadTrend() {
    if (trendRequest) return trendRequest;
    if (S.trendAt && Date.now() - S.trendAt < 60e3) return Promise.resolve(true);
    trendRequest = api("/api/feed/tags").then(function (r) {
      if (!r || !r.ok) { S.trendAt = 0; return false; }
      S.trendAt = Date.now();
      S.trend = r.tags || []; S.trendBrands = r.brands || []; S.place = r.place || null;
      paintTrend(); return true;
    }, function () { S.trendAt = 0; return false; }).finally(function () { trendRequest = null; });
    return trendRequest;
  }
  function paintTrend() {
    var box = root && root.querySelector(".fd-trend"); if (!box) return;
    box.innerHTML = "";
    var pl = S.place && /^[A-Z]{2}$/.test(S.place.cc) ? S.place : null;
    if (!S.trend.length && !S.trendBrands.length && !pl) { box.hidden = true; return; }
    box.hidden = false;
    box.appendChild(el("span", "fd-trend-lbl", I.trend + "<span>Trending</span>"));
    /* the most active place this week, with its flag (per dc, Dec 6): "City, Country", or the country alone */
    if (pl) {
      var cn = pl.cc; try { cn = new Intl.DisplayNames(["en"], { type: "region" }).of(pl.cc) || pl.cc; } catch (e) {}
      var fl = pl.cc.split("").map(function (ch) { return (127397 + ch.charCodeAt(0)).toString(16); }).join("-");
      /* city only (per dc, Dec 8); the flag waves (shop.js MPWaveFlag), the plain image if that isn't loaded */
      /* tapping it lists that place's posts (per dc, Dec 9), once the Worker says it can */
      var pcHtml = '<span class="fd-place-fl"><img src="/emoji/twemoji-17/' + fl + '.svg" alt="" width="16" height="16" decoding="async"></span><span>' + esc(pl.city || cn) + "</span>";
      var pc = pl.feed ? btn("fd-chip fd-place is-tap", pcHtml, "") : el("span", "fd-chip fd-place", pcHtml);
      if (pl.feed) pc.addEventListener("click", function () { openPlace(pl.city || "", pl.cc); });
      pc.title = (pl.city ? pl.city + ", " + cn : cn) + " \u00b7 most active on the Globe this week";
      pc.setAttribute("aria-label", pc.title);
      box.appendChild(pc);
      (function wave(n) { if (window.MPWaveFlag) return window.MPWaveFlag(pc.firstChild, pl.cc, 24, 20); if (n < 20 && pc.isConnected) setTimeout(function () { wave(n + 1); }, 300); })(0);
    }
    /* the week's brands, each with its logo, open that brand's page (per dc, Dec 8) */
    if (S.trendBrands.length) brandList().then(function () {
      var at = box.querySelector(".fd-chip:not(.fd-place)");
      S.trendBrands.slice(0, 6).forEach(function (t) {
        if (!BR || !Object.prototype.hasOwnProperty.call(BR, t.brand)) return;
        var f = brandFace(t.brand), b = btn("fd-chip fd-chip-br", f.html, "Posts tagged " + f.name);
        b.addEventListener("click", function () { openBrand(t.brand); });
        box.insertBefore(b, at);
      });
    });
    S.trend.slice(0, 8).forEach(function (t) {
      var b = btn("fd-chip", "#" + esc(t.tag)); b.addEventListener("click", function () { openTag(t.tag); }); box.appendChild(b);
    });
  }

  /* ---------- list views: Latest, Saved, a tag ---------- */
  function skeleton() { var s = el("div", "fd-skel"); for (var i = 0; i < 4; i++) s.appendChild(el("div", "fd-skel-row", '<i></i><span><b></b><b></b><b></b></span>')); return s; }
  function emptyState() {
    if (!list || S.view !== "list") return;
    var st = feedState(curKey()), e = list.querySelector(".fd-empty");
    if (!st.posts.length && st.done && !st.error) {
      if (e) return;
      var msg = S.feed==="following"?"<p>No posts from people you follow yet</p><small>Follow people from their profiles to see their posts here.</small>": S.feed === "saved" ? "<p>Nothing saved yet</p><small>Tap the bookmark on any post to keep it here.</small>"
        : S.feed === "tag" ? "<p>No posts in #" + esc(S.tag) + " yet</p><small>Start it off.</small>"
        : S.feed === "place" ? "<p>No posts from here yet</p><small>New posts from this place show up here.</small>"
        : S.feed === "brand" ? "<p>No " + esc(BR && BR[S.brand] ? BR[S.brand].n : "brand") + " posts yet</p><small>Photos with the logo show up here.</small>"
        : "<p>No posts yet</p><small>Be the first to post on the Globe.</small>";
      list.appendChild(el("div", "fd-empty", msg));
    } else if (e) e.remove();
  }
  /* Latest / Saved (per dc, #460): left-aligned pills with icons; the raised pill slides to the one you pick */
  function directory(t) {
    var nav=el("div","gl-nav"), search=el("div","gl-search"), field=el("input"), toggle=btn("gl-toggle",I.search,"Search directory");
    var out=el("div","gl-results"), filters=el("div","gl-filters"), results=el("div","gl-result-list"), status=el("span","gl-sr");
    var arrow='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    field.type="search";field.enterKeyHint="search";field.placeholder="Search Globe";field.setAttribute("aria-label","Search people, posts, replies and brands");
    status.setAttribute("role","status");out.id="gl-directory-results";out.setAttribute("role","region");out.setAttribute("aria-label","Search results");
    toggle.setAttribute("aria-controls",out.id);toggle.setAttribute("aria-expanded","false");filters.setAttribute("role","group");filters.setAttribute("aria-label","Filter search results");
    field.hidden=out.hidden=true;search.append(toggle,field);out.append(filters,status,results);nav.append(t,search,out);
    var epoch=0,timer,current=null,trendStatus="loading",active="All",buttons=[],recent=new Map();
    ["All","People","Posts","Replies","Brands"].forEach(function(name){
      var b=btn("gl-filter",name);buttons.push([name,b]);filters.append(b);
      b.onclick=function(){active=name;results.scrollTop=0;paint();};
    });
    var vv=window.visualViewport;
    function fitSearch(){
      if(!vv)return;
      if(!nav.isConnected||field.hidden){vv.removeEventListener("resize",fitSearch);vv.removeEventListener("scroll",fitSearch);return;}
      var room=vv.height+vv.offsetTop-out.getBoundingClientRect().top-48;
      out.style.setProperty("--gl-room",Math.max(96,Math.floor(room))+"px");
    }
    function close(restore){
      epoch++;clearTimeout(timer);nav.classList.remove("searching");field.hidden=out.hidden=true;t.inert=false;
      fitSearch();
      toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Search directory");toggle.innerHTML=I.search;
      if(restore)toggle.focus();
    }
    toggle.onclick=function(){
      if(!field.hidden)return close(true);
      nav.classList.add("searching");t.inert=true;field.hidden=out.hidden=false;
      toggle.setAttribute("aria-expanded","true");toggle.setAttribute("aria-label","Close search");toggle.textContent="×";field.focus();vv?.addEventListener("resize",fitSearch);vv?.addEventListener("scroll",fitSearch);requestAnimationFrame(fitSearch);queue();
    };
    nav.onkeydown=function(e){if(e.key==="Escape"&&!field.hidden){e.preventDefault();e.stopPropagation();close(true);}};
    nav.onfocusout=function(e){if(e.relatedTarget&&!nav.contains(e.relatedTarget))close(false);};
    field.oninput=queue;
    function state(title,hint,icon){
      var box=el("div","gl-state",icon||I.search), head=el("strong"), small=el("small");
      head.textContent=title;small.textContent=hint;box.append(head,small);results.append(box);
    }
    function section(name){
      var group=el("section","gl-result-group");group.setAttribute("aria-label",name);group.append(el("h3","gl-heading",name));results.append(group);return group;
    }
    function row(group,type,title,sub,meta,face,thumb,action){
      var b=btn("gl-result gl-row gl-row-"+type,""), copy=el("span","gl-row-copy"), head=el("strong"), detail=el("small");
      head.textContent=title;detail.textContent=sub;copy.append(head,detail);
      if(meta){var info=el("span","gl-row-meta");info.textContent=meta;copy.append(info);}
      b.append(face,copy);if(thumb)b.append(thumb);if(type!=="post")b.append(el("span","gl-row-arrow",arrow));
      b.onclick=function(){close(false);action(b);};group.append(b);
    }
    function showSkeleton(message) {
      status.textContent=message;
      var skel=el("div","gl-result-skeletons");skel.setAttribute("aria-hidden","true");
      for(var i=0;i<3;i++)skel.append(el("div","gl-result-skeleton","<i></i><span><b></b><b></b></span>"));
      results.append(skel);
    }
    function trendFace(label) {
      var face=el("span","gl-brand-face"), mark=el("span","fd-br-logo is-ini");
      mark.textContent=label;face.append(mark);face.setAttribute("aria-hidden","true");return face;
    }
    function paintTrending() {
      if(trendStatus==="loading"){showSkeleton("Loading what’s trending");return;}
      var tags=S.trend.filter(function(x){return x&&x.tag;}).slice(0,4);
      var brands=S.trendBrands.filter(function(x){return x&&x.brand;}).slice(0,3);
      var p=S.place&&S.place.feed&&/^[A-Z]{2}$/.test(S.place.cc)?S.place:null;
      if(!tags.length&&!brands.length&&!p){
        status.textContent=trendStatus==="ready"?"Nothing is trending yet":"Trending unavailable";
        state(status.textContent,"You can still search for people, posts, replies, or brands.",I.trend);return;
      }
      status.textContent="Trending on Globe";
      var group=section("Trending on Globe");
      tags.forEach(function(t){
        row(group,"topic","#"+t.tag,"Popular topic this week","",trendFace("#"),null,function(){openTag(t.tag);});
      });
      brands.forEach(function(b){
        var label=BR&&BR[b.brand]&&BR[b.brand].n||b.brand;
        row(group,"brand",label,"Popular brand this week","",BR&&BR[b.brand]?el("span","gl-brand-face",brandFace(b.brand).mark):trendFace(label.slice(0,2).toUpperCase()),null,function(){openBrand(b.brand);});
      });
      if(p){
        var country=p.cc;try{country=new Intl.DisplayNames(["en"],{type:"region"}).of(p.cc)||p.cc;}catch(_){}
        var flag=Array.from(p.cc).map(function(c){return String.fromCodePoint(c.charCodeAt(0)+127397);}).join("");
        row(group,"place",p.city||country,"Most active place this week","",trendFace(flag),null,function(){openPlace(p.city||"",p.cc);});
      }
    }
    function paint(){
      results.replaceChildren();
      if((!current||!current.repliesAvailable)&&active==="Replies")active="All";
      buttons.forEach(function(item){item[1].hidden=item[0]==="Replies"&&(!current||!current.repliesAvailable);item[1].setAttribute("aria-pressed",String(item[0]===active));});
      filters.hidden=!current;
      if(!current){paintTrending();return;}
      if(current.initial){showSkeleton("Searching");return;}
      if(current.error){status.textContent="Search unavailable";state("Search unavailable","Try again in a moment.");return;}
      var users=(active==="All"||active==="People")?current.people:[], posts=(active==="All"||active==="Posts")?current.posts.filter(p=>!blockedForVisitor(p.id)):[], replies=(active==="All"||active==="Replies")?current.replies.filter(r=>!blockedForVisitor(r.postId)):[], brands=(active==="All"||active==="Brands")?current.brands:[];
      var moreVisible=["All","Posts","Replies"].indexOf(active)>=0&&!!current.next, group, count=users.length+posts.length+replies.length+brands.length;
      status.textContent=count?count+(count===1?" result":" results"):"No matches in loaded results";
      if(users.length){
        group=section("People");users.forEach(function(u){
          row(group,"person","@"+u.username,u.numId==null?"Profile":"Profile · #"+u.numId,"",directoryAvatar(u.username,u),null,function(b){openProfile(u.username,b);});
        });
      }
      if(posts.length){
        group=section("Posts");posts.forEach(function(p){
          var photo=p.media&&(typeof p.media==="object"?p.media.id:p.media),thumb;
          if(photo&&p.media.kind!=="video"){
            thumb=el("img","gl-post-thumb");thumb.src=media(photo);thumb.alt="";thumb.loading="lazy";thumb.onerror=function(){thumb.remove();};
          }
          row(group,"post","@"+p.author,p.text||"Media post",p.stars?p.stars+(p.stars===1?" Star":" Stars"):"",directoryAvatar(p.author,p.authorInfo),thumb,function(){openPost(p.id);});
        });
      }
      if(replies.length){
        group=section("Replies");replies.forEach(function(r){
          var item=Array.isArray(r.media)?r.media[0]:r.media, photo=item&&(typeof item==="object"?item.id:item),thumb;
          if(photo&&r.mediaKind!=="video"&&item.kind!=="video"){
            thumb=el("img","gl-post-thumb");thumb.src=media(photo);thumb.alt="";thumb.loading="lazy";thumb.onerror=function(){thumb.remove();};
          }
          row(group,"post","@"+r.author,r.text||"Media reply",r.stars?r.stars+(r.stars===1?" Star":" Stars"):"Reply",directoryAvatar(r.author,r.authorInfo),thumb,function(){openPost(r.postId,false,r.replyId);});
        });
      }
      if(brands.length){
        group=section("Brands");brands.forEach(function(b){
          row(group,"brand",b.name,"Tagged posts","",el("span","gl-brand-face",brandFace(b.id).mark),null,function(){openBrand(b.id);});
        });
      }
      if(moreVisible){
        var kind=active==="Replies"?"replies":active==="Posts"||!current.repliesAvailable?"posts":"posts and replies";
        var more=btn("gl-more",(current.loading?"Searching older ":"Search older ")+kind+(current.loading?"…":""));
        more.disabled=current.loading;more.onclick=function(){loadMore(current);};results.append(more);
      }
      if(!count&&!moreVisible)state(active==="All"?"No results":"No "+active.toLowerCase()+" found","Try a different search.");
    }
    function pageFor(q,cursor){
      var page=typeof cursor==="string"?"&cursor="+encodeURIComponent(cursor):cursor?"&offset="+encodeURIComponent(cursor):"";
      return api("/api/directory?q="+encodeURIComponent(q)+"&includeReplies=1"+page).then(function(r){if(!r||!r.ok||!Array.isArray(r.posts))throw Error("directory unavailable");return r;});
    }
    function nextPage(page,previous){
      if(Object.prototype.hasOwnProperty.call(page,"nextCursor")){
        return typeof page.nextCursor==="string"&&page.nextCursor&&page.nextCursor!==previous?page.nextCursor:null;
      }
      return typeof page.next==="number"&&page.next>(Number(previous)||0)?page.next:null;
    }
    function mergeSearchHits(items, more, key){
      var seen=new Set(items.map(key));
      return items.concat((more||[]).filter(function(item){
        var id=key(item);if(!id||seen.has(id))return false;seen.add(id);return true;
      }));
    }
    function searchPostKey(item){return item&&item.id;}
    function searchReplyKey(item){return item&&item.postId&&item.replyId?item.postId+":"+item.replyId:null;}
    function still(r){return current===r&&r.epoch===epoch&&nav.isConnected;}
    async function loadMore(r){
      if(!r||!r.next||r.loading)return;
      r.loading=true;paint();
      try{
        var page=await pageFor(r.q,r.next);if(!still(r))return;
        r.posts=mergeSearchHits(r.posts,page.posts,searchPostKey);
        r.replies=mergeSearchHits(r.replies,Array.isArray(page.replies)?page.replies:[],searchReplyKey);
        r.next=nextPage(page,r.next);
      }catch(_){if(still(r))toast("Couldn't load more results. Try again.");}
      finally{if(still(r)){r.loading=false;paint();var next=results.querySelector(".gl-more");if(next)next.focus({preventScroll:true});}}
    }
    function queue(){
      var q=field.value.trim(),token=++epoch;clearTimeout(timer);results.scrollTop=0;
      current=q?{q:q,epoch:token,initial:true}:null;
      if(!q){
        // The visible feed and this menu share one request and the same real Globe rankings.
        trendStatus=S.trendAt?"ready":"loading";paint();
        loadTrend().then(async function(ok){
          if(ok&&S.trendBrands.length)try{await brandList();}catch(_){}
          if(token!==epoch||field.hidden||!nav.isConnected)return;
          trendStatus=ok?"ready":"unavailable";paint();
        }).catch(function(){
          if(token===epoch&&!field.hidden&&nav.isConnected){trendStatus="unavailable";paint();}
        });
        return;
      }
      paint();var r=current;
      timer=setTimeout(async function(){
        try{
          var hit=recent.get(q),reuse=hit&&Date.now()-hit.time<15000;
          var pair=await Promise.all([lookupPeople(q, true),reuse?hit.page:pageFor(q)]);
          if(!still(r))return;
          if(!reuse)recent.set(q,{time:Date.now(),page:pair[1]});if(recent.size>24)recent.delete(recent.keys().next().value);
          var data=pair[1],found=mergeSearchHits([],data.posts,searchPostKey),
            foundReplies=mergeSearchHits([],Array.isArray(data.replies)?data.replies:[],searchReplyKey),
            next=nextPage(data),checked=0;
          while(!found.length&&!foundReplies.length&&next&&checked++<3&&still(r)){
            var page=await pageFor(q,next);if(!still(r))return;
            found=mergeSearchHits(found,page.posts,searchPostKey);
            foundReplies=mergeSearchHits(foundReplies,Array.isArray(page.replies)?page.replies:[],searchReplyKey);
            next=nextPage(page,next);
          }
          if(data.brands&&data.brands.length)await brandList().catch(function(){});
          if(!still(r))return;
          Object.assign(r,{initial:false,people:pair[0]||[],posts:found,replies:foundReplies,repliesAvailable:Array.isArray(data.replies),brands:data.brands||[],next:next});paint();
        }catch(_){if(still(r)){r.initial=false;r.error=true;paint();}}
      },240);
    }
    nav._invalidateVisibility = function () {
      recent.clear();
      if (!field.hidden) queue();
    };
    nav._closeDirectory = function () { if (!field.hidden) close(false); };
    return nav;
  }
  function editAction(items,p,r){
    var item=r||p;
    if(meKey()!==lc(item.author)||(!me()?.member&&Date.now()-item.createdAt>=1800000))return;
    items.push({label:"Edit",icon:I.clock,run:function(){
      var sheet=MPProfiles.openSheet({title:r?"Edit reply":"Edit post"}),field=el("textarea","gl-edit"),save=btn("fd-btn","Save changes");
      field.maxLength=r?500:1000;field.value=item.text||"";sheet.body.append(field,save);sheet.resize();field.focus();
      save.onclick=async()=>{save.disabled=true;try{
        var res=await api("/api/feed/post/"+p.id+"/edit"+(r?"/"+r.id:""),{method:"POST",body:{text:field.value}});
        if(!res.ok)throw Error(res.error);
        eachCopy(p.id,x=>{var y=r?[x.topReply].concat(x.replies||[]).find(z=>z&&z.id===r.id):x;if(y){y.text=res.text;y.embed=null;}});
        sheet.close();if(S.view==="post")renderPost(p.id);else renderList();
      }catch(e){toast(e.message);save.disabled=false;}};
    }});
  }
  function tabs() {
    var t = el("div", "fd-tabs"); t.setAttribute("role", "tablist");
    var ink = el("i", "fd-tab-ink"); ink.setAttribute("aria-hidden", "true"); t.appendChild(ink);
    var items = {};
    [["all", "For You"], ["following", "Following"], ["saved", "Saved"]].forEach(function (d) {
      var b = btn("fd-tab", '<span class="fd-tab-c"><span>' + d[1] + "</span></span>");
      b.setAttribute("role", "tab");
      b.addEventListener("click", function () {
        if (S.feed === d[0]) { window.scrollTo({ top: 0, behavior: RM.matches ? "auto" : "smooth" }); return; }
        feedState(curKey()).y = window.scrollY;
        S.feed = d[0]; S.tag = ""; S.brand = "";
        try { history.replaceState(null, "", d[0] === "all" ? "#globe" : "#globe/" + d[0]); } catch (e) {}
        haptic(6);
        renderList(true);
      });
      items[d[0]] = b;
      t.appendChild(b);
    });
    t._select = function (feed) {
      t.dataset.active = feed;
      Object.keys(items).forEach(function (name) {
        var active = name === feed;
        items[name].classList.toggle("on", active);
        items[name].setAttribute("aria-selected", String(active));
      });
    };
    t._select(S.feed);
    return t;
  }
  /* Keep the connected glass/tab strip while replacing feed content. An interrupted
     slide then naturally continues from its displayed position, never from a rebuilt pill. */
  var mainFeedShell = null;
  function closeFeedDirectory() {
    if (mainFeedShell) mainFeedShell.nav._closeDirectory();
  }
  function prepareFeedShell(subpage) {
    if (subpage) {
      closeFeedDirectory();
      var nested = el("div", "fd fd-tagview");
      root.replaceChildren(nested);
      return nested;
    }
    var account = meKey();
    if (!mainFeedShell || mainFeedShell.account !== account) {
      closeFeedDirectory();
      var wrap = el("div", "fd fd-tabview"), strip = tabs(), nav = directory(strip);
      var content=el("div","fd-pull-body");
      wrap.append(nav,content);
      mainFeedShell = { wrap: wrap, strip: strip, nav: nav, content: content, account: account };
    }
    var shell = mainFeedShell;
    shell.strip._select(S.feed);
    if (shell.wrap.parentNode !== root) {
      closeFeedDirectory();
      root.replaceChildren(shell.wrap);
    }
    shell.content.replaceChildren();
    return shell.content;
  }
  function sendPost(body) {
    return api("/api/feed", { method: "POST", body: body }).then(function (r) {
      if (!(r && r.ok && r.post)) throw new Error((r && r.error) || "Couldn't post. Try again.");
      addTop(r.post, true);
      if (r.post.tags && r.post.tags.length) { S.trendAt = 0; loadTrend(); }
    });
  }
  function renderList(fromTab) {
    S.view = "list"; closeMenu(); S.authKey = meKey(); S.stale = false; S.pendingShown = authPending();
    var wrap = prepareFeedShell(S.feed === "tag" || S.feed === "brand" || S.feed === "place");
    if (S.feed === "place") {
      /* a place's page (per dc, Dec 9): its flag and name, every post from there since */
      var pq = S.placeQ.split("|"), pcity = pq[0], pcc = pq[1] || "", pcn = pcc;
      try { pcn = new Intl.DisplayNames(["en"], { type: "region" }).of(pcc) || pcc; } catch (e) {}
      var pfl = pcc.split("").map(function (ch) { return (127397 + ch.charCodeAt(0)).toString(16); }).join("-");
      var pbk = btn("fd-thb fd-thback fd-tagback", I.back, "Back"); pbk.addEventListener("click", goBack);
      var ph = el("div", "fd-taghead fd-placehead");
      ph.appendChild(pbk);
      var pbig = el("div", "fd-tag-big", '<span class="fd-place-flbig"><img src="/emoji/twemoji-17/' + pfl + '.svg" alt="" width="32" height="32" decoding="async"></span><span>' + esc(pcity || pcn) + "</span>");
      ph.append(el("div", "fd-tag-sub", "Posts from"), pbig);
      wrap.appendChild(ph);
      /* the flag waves here too, like the Trending pill (per dc, Dec 9); the plain image until shop.js has loaded */
      (function wave(n) { var fh = pbig.firstChild; if (window.MPWaveFlag) return window.MPWaveFlag(fh, pcc, 46, 38); if (n < 20 && fh.isConnected) setTimeout(function () { wave(n + 1); }, 300); })(0);
    } else if (S.feed === "brand") {
      /* a brand's page, like a #tag (per dc, Dec 8): its logo, its name, every photo it was found in */
      var bb = btn("fd-thb fd-thback fd-tagback", I.back, "Back"); bb.addEventListener("click", goBack);
      var bh = el("div", "fd-taghead fd-brandhead"), big = el("div", "fd-tag-big"), sub = el("div", "fd-tag-sub");
      bh.appendChild(bb); sub.textContent = "Posts tagged"; bh.append(sub, big); wrap.appendChild(bh);
      var want = S.brand;
      brandList().then(function () {
        if (S.brand !== want || !BR || !BR[want]) return;
        var f = brandFace(want); big.innerHTML = f.html;
      });
    } else if (S.feed === "tag") {
      /* a Back of its own (per dc, Dec 6f), the same circle as on a post page */
      var tb = btn("fd-thb fd-thback fd-tagback", I.back, "Back"); tb.addEventListener("click", goBack);
      var th = el("div", "fd-taghead");
      th.appendChild(tb);
      th.append(el("div", "fd-tag-sub", "Posts tagged"), el("div", "fd-tag-big", "#" + esc(S.tag)));
      wrap.appendChild(th);
    }
    if (S.feed === "all") { var tr = el("div", "fd-trend"); tr.hidden = true; wrap.appendChild(tr); }
    if (S.feed !== "saved" && S.feed !== "brand" && S.feed !== "place") wrap.appendChild(composer({ send: sendPost, prefill: S.feed === "tag" ? "#" + S.tag + " " : "", placeholder: S.feed === "tag" ? "Post in #" + S.tag : "" }));
    pill = btn("fd-newpill", "New posts"); pill.hidden = true;
    pill.addEventListener("click", function () { flushQueued(); window.scrollTo({ top: 0, behavior: RM.matches ? "auto" : "smooth" }); });
    wrap.appendChild(pill);
    list = el("div", "fd-list"); wrap.appendChild(list);
    sentinel = el("div", "fd-sentinel"); wrap.appendChild(sentinel);
    if (S.feed === "all") { paintTrend(); loadTrend(); }
    if(S.feed==="following"&&fromTab)delete F.following;
    var st = feedState(curKey());
    if(S.feed==="following"&&!meKey()){list.textContent="Sign in to see people you follow.";return;}
    if (S.feed === "saved" && !meKey()) {
      st.posts = []; st.done = true;
      var so = el("div", "fd-empty", "<p>Your saved posts</p><small>Sign in to save posts and find them here.</small>"), b = btn("fd-btn", "Sign in");
      b.addEventListener("click", signIn); so.appendChild(b); list.appendChild(so);
      return;
    }
    if (S.feed === "saved" && !st.loaded) { st.posts = []; st.next = null; st.done = false; }
    if (st.queued.length && pill) pill.hidden = false;
    if (st.posts.length) st.posts.forEach(function (p) { list.appendChild(card(p)); });
    else if (!st.done) list.appendChild(skeleton());
    emptyState();
    watch();
    if (!st.posts.length && !st.loading && !st.done) loadMore();
    if (fromTab) window.scrollTo(0, st.y || 0);
  }
  function addTop(p, mine) {
    var keys = ["all"].concat((p.tags || []).map(function (t) { return "tag:" + t; }));
    keys.forEach(function (k) { if (!F[k]) return; var st = F[k]; if (!st.posts.some(function (x) { return x.id === p.id; })) st.posts.unshift(p); });
    if (S.view !== "list" || !list || keys.indexOf(curKey()) < 0) return;
    if (list.querySelector('.fd-post[data-id="' + p.id + '"]')) return;
    var c = card(p); c.classList.add("is-new"); list.insertBefore(c, list.firstChild); emptyState();
    if (mine) setTimeout(function () { c.classList.remove("is-new"); }, 600);
  }
  function flushQueued() { var st = feedState(curKey()), q = st.queued; st.queued = []; if (pill) pill.hidden = true; q.reverse().forEach(function (p) { addTop(p); }); }
  function watch() {
    if (io) io.disconnect();
    if (!window.IntersectionObserver || !sentinel) return;
    io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) loadMore(); }, { rootMargin: "900px 0px" });
    io.observe(sentinel);
  }
  function feedQuery(st) {
    var q = "/api/feed?limit=15" + (st.next ? "&before=" + encodeURIComponent(st.next) : "");
    if (S.feed === "saved") q += "&saved=1"; else if (S.feed === "tag") q += "&tag=" + encodeURIComponent(S.tag); else if (S.feed === "brand") q += "&brand=" + encodeURIComponent(S.brand); else if (S.feed === "place") q += "&place=" + encodeURIComponent(S.placeQ);
    return q;
  }
  function loadMore() {
    var key = curKey(), st = feedState(key);
    if (st.loading || st.done || S.view !== "list") return;
    st.loading = true; st.error = false;
    return api(feedQuery(st)).then(function (r) {
      if (!(r && r.ok)) throw new Error();
      if(F[key]!==st)return;var live = S.view === "list" && curKey() === key && list;
      var sk = live && list.querySelector(".fd-skel"); sk && sk.remove();
      var batch=(r.posts||[]).filter(p=>!blockedForVisitor(p.id));
      if(key==="following")batch=batch.filter(p=>p.authorInfo?.following);
      if(key==="all"){
        const score=p=>(1+Math.log1p(p.stars+2*p.replyCount)+(p.authorInfo?.following?3:0)+(p.saved?1:0))/(1+Math.max(0,Date.now()-p.createdAt)/43200000)**.8;
        batch.sort((a,b)=>score(b)-score(a));
      }
      batch.forEach(function (p) {
        if (st.posts.some(function (x) { return x.id === p.id; })) return;
        st.posts.push(p); if (live) list.appendChild(card(p));
      });
      st.next = r.next; st.done = !r.next; st.loaded = true;
      if(live&&key==="following"&&r.next&&(st.posts.length<8||!batch.length)){
        st.scans=(st.scans||0)+1;
        if(st.scans<4)setTimeout(()=>{if(curKey()===key&&F[key]===st)loadMore();},30);
        else {
          const more=btn("fd-btn","Load older posts");
          more.onclick=()=>{more.remove();st.scans=0;loadMore();};list.append(more);
        }
      }
    }).catch(function () {
      st.error = true;
      if (list && S.view === "list" && curKey() === key) {
        var sk = list.querySelector(".fd-skel"); sk && sk.remove();
        if (!list.querySelector(".fd-err")) {
          var er = el("div", "fd-err", "<p>Couldn't load the Globe</p>"), b = btn("fd-btn", "Try again");
          b.addEventListener("click", function () { er.remove(); loadMore(); }); er.appendChild(b); list.appendChild(er);
        }
      }
    }).then(function () { st.loading = false; emptyState(); });
  }
  function reload() {
    var st = feedState(curKey());
    st.posts = []; st.next = null; st.done = false; st.queued = []; st.loading = false; st.loaded = false;
    if (S.view !== "list") return Promise.resolve();
    if (list) { list.innerHTML = ""; list.appendChild(skeleton()); }
    if (pill) pill.hidden = true;
    if (S.feed === "all") { S.trendAt = 0; loadTrend(); }
    return loadMore() || Promise.resolve();
  }

  /* ---------- a post with replies ---------- */
  var replyForm = null;
  function focusReply() { replyForm && replyForm._focus && replyForm._focus(); var kb = document.getElementById("fd-kb"); kb && setTimeout(function () { kb.remove(); }, 0); }
  function keyboardBridge() {
    var kb = document.getElementById("fd-kb") || el("input");
    kb.id = "fd-kb"; kb.setAttribute("aria-hidden", "true"); kb.tabIndex = -1;
    kb.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;pointer-events:none";
    document.body.appendChild(kb);
    try { kb.focus({ preventScroll: true }); } catch (e) {}
    setTimeout(function () { kb.isConnected && document.activeElement === kb && (kb.blur(), kb.remove()); }, 2500);
  }
  function replyRow(p, r) {
    var row = el("div", "fd-r"); row.dataset.id = r.id; row.dataset.pid = p.id; row._author = lc(r.author);
    var railc = el("div", "fd-railcol"); railc.appendChild(avButton(r.author, r.authorInfo));
    var body = el("div", "fd-body");
    body.appendChild(head(r.author, r.authorInfo, r.createdAt, function (b) {
      var items = [{ label: "Reply", icon: I.reply, run: function () { mentionReply(r.author, r); } }];
      editAction(items,p,r);if (canRemove(r.author, p.author)) items.push({ label: "Delete reply", icon: I.trash, danger: true, armed: "Tap again to delete", run: function () { removeReply(p, r, row); } });
      openMenu(b, items);
    }));
    if (r.text) body.appendChild(textBox(r.text, r.author, r.authorInfo));
    if (r.media && r.media.length) body.appendChild(photoGrid(r, function (i) { viewer(Object.assign({ author: r.author }, r), i); }));
    var ren2 = r.embed && embedCard(r.embed); ren2 && body.appendChild(ren2);
    var acts = el("div", "fd-acts");
    var rb = btn("fd-act fd-reply", I.reply, "Reply to " + lc(r.author)); rb.addEventListener("click", function () { mentionReply(r.author, r); });
    acts.append(starButton(p, r), rb);
    body.appendChild(acts);
    row.append(railc, body);
    row.addEventListener("click", function (e) {
      var at = e.target.closest(".fd-at"), tg = e.target.closest(".fd-tag");
      if (at) openProfile(at.dataset.u, at); else if (tg) openTag(tg.dataset.t);
    });
    return row;
  }
  function mentionReply(name, r) {
    if (!replyForm || !replyForm._focus) return;
    replyForm._target && replyForm._target(r ? { author: r.author, text: r.text || (r.media && r.media.length ? (isVid(r, r.media[0]) ? "a video" : "a photo") : "") } : null);
    var ta = replyForm.querySelector(".fd-c-text"), tag = "@" + lc(name) + " ";
    if (ta && lc(name) !== meKey() && ta.value.indexOf(tag) < 0) { ta.value = tag + ta.value; ta.dispatchEvent(new Event("input")); }
    focusReply();
  }
  function removeReply(p, r, row) {
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies/" + encodeURIComponent(r.id), { method: "DELETE" }).then(function (x) {
      if (!(x && x.ok)) throw new Error();
      p.replies = (p.replies || []).filter(function (q) { return q.id !== r.id; }); setReplyCount(p.id, p.replies.length);
      row.classList.add("is-out"); setTimeout(function () { var box = row.parentNode; row.remove(); box && box._rails && box._rails(); }, RM.matches ? 0 : 260);
    }).catch(function () { toast("Couldn't delete. Try again."); });
  }
  function setReplyCount(id, n) {
    eachCopy(id, function (x) { x.replyCount = n; }); paintAll(id);
    var s = document.querySelector(".fd-stats-replies"); if (s && S.post && S.post.id === id) s.textContent = plural(n, "reply", "replies");
  }
  function detail(p) {
    var a = el("article", "fd-post is-detail"); a.dataset.id = p.id;
    var top = el("div", "fd-dhead");
    top.appendChild(avButton(p.author, p.authorInfo));
    var who = el("div", "fd-dwho");
    who.appendChild(head(p.author, p.authorInfo, p.createdAt, function (b) { postMenu(p, b); }, true));
    top.append(who);
    a.appendChild(top);
    paintVisibility(a, p);
    if (p.text) a.appendChild(textBox(p.text, p.author, p.authorInfo));
    if (p.media && p.media.length) a.appendChild(photoGrid(p, function (i) { viewer(p, i); }));
    attachments(p, a);
    var tm = el("time", "fd-dtime"), dd = new Date(p.createdAt || 0); tm.dateTime = dd.toISOString(); tm.title = fullTime(p.createdAt);
    /* "Dec 3 · 11:58 AM" (the year joins when it isn't this year) in a capsule at the end of the bar (dc, Dec 3) */
    var dOpt = { month: "short", day: "numeric" }; if (dd.getFullYear() !== new Date().getFullYear()) dOpt.year = "numeric";
    tm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
    tm.appendChild(document.createTextNode(dd.toLocaleDateString(void 0, dOpt) + " · " + dd.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" })));
    /* the date and time ride in the actions bubble on the post page (dc, Dec 3) */
    var acts = actions(p, focusReply); acts.classList.add("has-time"); acts.appendChild(tm);
    a.appendChild(acts);
    a.addEventListener("click", function (e) {
      var at = e.target.closest(".fd-at"), tg = e.target.closest(".fd-tag");
      if (at) openProfile(at.dataset.u, at); else if (tg) openTag(tg.dataset.t);
    });
    return a;
  }
  function renderPost(id, focus, replyId) {
    document.dispatchEvent(new Event("mp-post-view-change"));
    S.view = "post"; closeMenu(); S.authKey = meKey(); S.stale = false; S.pendingShown = authPending();
    closeFeedDirectory();
    root.innerHTML = "";
    var wrap = el("div", "fd fd-detail");
    /* top bar (per dc, #467, after Threads): Back, a "Post" pill with the views under it, and a bell for replies.
       The page has its own Back, so the nav keeps its shape between the feed and a post. */
    var bar = el("div", "fd-thbar");
    var back = btn("fd-thb fd-thback", I.back, "Back"); back.addEventListener("click", goBack);
    var mid = el("div", "fd-thmid", "<b>Post</b><small>&nbsp;</small>");
    var bell = btn("fd-thb fd-thbell", I.bell, "Notify me about replies"); bell.disabled = true;
    bar.append(back, mid, bell); wrap.appendChild(bar);
    var holder = el("div", "fd-post-holder"); holder.appendChild(skeleton()); wrap.appendChild(holder);
    root.appendChild(wrap);
    window.scrollTo(0, 0);
    return api("/api/feed/post/" + encodeURIComponent(id)).then(function (r) {
      if (S.view !== "post" || S.postId !== id || !holder.isConnected) return;
      holder.innerHTML = "";
      if (blockedForVisitor(id) || !(r && r.ok && r.post)) { holder.appendChild(el("div", "fd-empty", "<p>This post isn't here anymore</p><small>It may have been deleted.</small>")); return; }
      var p = S.post = r.post;
      eachCopy(p.id, function (x) { if (x !== p) { x.stars = p.stars; x.starred = p.starred; x.saved = p.saved; x.replyCount = p.replyCount; } });
      mid.querySelector("small").textContent = compact(p.views || 0) + (p.views === 1 ? " view" : " views");
      paintBell(bell, p);
      holder.appendChild(detail(p));
      var replies = el("div", "fd-replies");
      replyForm = composer({ reply: true, bar: true, target: { author: p.author, text: p.text || (p.media && p.media.length ? (isVid(p, p.media[0]) ? "a video" : "a photo") : "") }, placeholder: "Reply to " + lc(p.author) + "…", send: function (body) {
        return api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies", { method: "POST", body: body }).then(function (x) {
          if (!(x && x.ok && x.reply)) throw new Error((x && x.error) || "Couldn't reply. Try again.");
          (p.replies = p.replies || []).push(x.reply); setReplyCount(p.id, x.replyCount);
          var rr = replyRow(p, x.reply); rr.classList.add("is-new"); placeReply(replies, rr, x.reply); replies._rails && replies._rails();
          var nr = holder.querySelector(".fd-noreplies"); nr && nr.remove();
        });
      } });
      wrap.appendChild(replyForm);
      replyBar(replyForm);
      (p.replies || []).forEach(function (x) { placeReply(replies, replyRow(p, x), x); });
      replyRails(replies);
      if (!(p.replies || []).length) replies.appendChild(el("div", "fd-noreplies", "No replies yet. Start the conversation."));
      holder.appendChild(replies);
      if (focus) setTimeout(focusReply, 80);
      if (replyId) requestAnimationFrame(function () {
        if (!holder.isConnected || S.view !== "post" || S.postId !== id) return;
        var row=Array.from(replies.querySelectorAll(".fd-r[data-id]")).find(function(node){return node.dataset.id===replyId;});
        if (!row) return toast("That reply is no longer available.");
        row.tabIndex=-1;
        row.focus({preventScroll:true});
        row.scrollIntoView({block:"center",behavior:"instant"});
      });
    }).catch(function () {
      holder.innerHTML = "";
      var er = el("div", "fd-err", "<p>Couldn't load this post</p>"), b = btn("fd-btn", "Try again");
      b.addEventListener("click", function () { renderPost(id, focus, replyId); }); er.appendChild(b); holder.appendChild(er);
    });
  }

  function compact(n) { try { return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n); } catch (e) { return String(n); } }
  function paintBell(b, p) {
    b.disabled = false;
    var on = !!p.watching;
    b.classList.toggle("is-on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("aria-label", on ? "Replies notify you. Turn off" : "Notify me about replies");
    b.onclick = function () {
      if (!meKey()) { toast("Sign in to get reply notifications"); return; }
      var next = !p.watching; p.watching = next; paintBell(b, p); haptic(8);
      b.classList.remove("is-jingle"); void b.offsetWidth; b.classList.add("is-jingle");
      setTimeout(function () { b.classList.remove("is-jingle"); }, 1100);
      toast(next ? "You'll be notified about replies" : "Reply notifications off");
      api("/api/feed/post/" + encodeURIComponent(p.id) + "/watch", { method: "POST", body: { on: next } }).then(function (r) {
        if (!(r && r.ok)) throw new Error();
      }).catch(function () { p.watching = !next; paintBell(b, p); toast("Couldn't update. Try again."); });
    };
  }
  /* the reply pill sits right above the nav, the nav's width and height (per dc, #467) */
  var barFrame = 0, barTimer = 0;
  function replyBar(f) {
    function place() {
      barFrame = 0;
      if (!f.isConnected) return;
      var d = document.getElementById("mp-dock"), dr = d && d.getClientRects().length ? d.getBoundingClientRect() : null;
      var w = dr && dr.width > 120 ? dr.width : Math.min(window.innerWidth - 32, 400);
      /* its height above the nav is set in CSS from the nav's own position (dc, Dec 3: measuring the nav while the page
         scrolled let the pill drift up); only the width is matched here */
      if (f._w === Math.round(w)) return;
      f._w = Math.round(w);
      f.style.setProperty("--rb-w", f._w + "px");
    }
    function soon() { if (!barFrame) barFrame = requestAnimationFrame(place); }
    function follow() { clearInterval(barTimer); var n = 0; barTimer = setInterval(function () { place(); if (++n > 20 || !f.isConnected) clearInterval(barTimer); }, 30); }
    place();
    window.addEventListener("resize", soon);
    if (window.visualViewport) { visualViewport.addEventListener("resize", soon); visualViewport.addEventListener("scroll", soon); }
    f.addEventListener("focusin", follow); f.addEventListener("focusout", function () { setTimeout(follow, 0); });
    document.addEventListener("mp-dock-moved", soon);
  }

  /* ---------- navigation ---------- */
  /* in-app navigation marks history as ours, so Back pops it instead of leaving the site */
  function push(hash) { try { if (location.hash !== hash) { history.pushState(null, "", hash); S.navved = true; } } catch (e) {} }
  function rememberY() { if (S.view === "list") feedState(curKey()).y = window.scrollY; }
  function openPost(id, focus, replyId) {
    if (!id) return;
    rememberY();
    S.postId = id;
    push("#globe/" + encodeURIComponent(id));
    ensureRoot();
    renderPost(id, focus, replyId);
  }
  function openTag(t) {
    t = lc(t).replace(/^#/, ""); if (!/^[a-z0-9_]{1,30}$/.test(t)) return;
    rememberY();
    S.feed = "tag"; S.tag = t; S.postId = null;
    push("#globe/tag/" + t);
    ensureRoot(); renderList(); window.scrollTo(0, 0);
  }
  function openBrand(k) {
    k = lc(k); if (!/^[a-z0-9]{1,30}$/.test(k)) return;
    rememberY();
    S.feed = "brand"; S.brand = k; S.tag = ""; S.postId = null;
    push("#globe/brand/" + k);
    ensureRoot(); renderList(); window.scrollTo(0, 0);
  }
  function openPlace(city, cc) {
    if (!/^[A-Z]{2}$/.test(cc)) return;
    rememberY();
    S.feed = "place"; S.placeQ = String(city || "").slice(0, 60) + "|" + cc; S.tag = ""; S.brand = ""; S.postId = null;
    push("#globe/place/" + cc + (city ? "/" + encodeURIComponent(city) : ""));
    ensureRoot(); renderList(); window.scrollTo(0, 0);
  }
  function goBack() {
    if (/^#globe\/./.test(location.hash) && history.length > 1 && S.navved) { history.back(); return; }
    S.feed = "all"; S.tag = ""; S.brand = ""; S.placeQ = ""; S.postId = null;
    try { history.replaceState(null, "", "#globe"); } catch (e) {}
    showFromHash();
  }
  function parse(h) {
    var m;
    if ((m = /^#globe\/(p\d+)$/.exec(h))) return { view: "post", id: m[1] };
    if(h==="#globe/following")return {view:"list",feed:"following"};
    if (h === "#globe/saved") return { view: "list", feed: "saved" };
    if ((m = /^#globe\/tag\/([A-Za-z0-9_]{1,30})$/.exec(h))) return { view: "list", feed: "tag", tag: m[1].toLowerCase() };
    if ((m = /^#globe\/brand\/([a-z0-9]{1,30})$/.exec(h))) return { view: "list", feed: "brand", brand: m[1] };
    if ((m = /^#globe\/place\/([A-Z]{2})(?:\/([^/]{1,200}))?$/.exec(h))) { var pc0 = ""; try { pc0 = decodeURIComponent(m[2] || ""); } catch (e) {} return { view: "list", feed: "place", placeQ: pc0.slice(0, 60) + "|" + m[1] }; }
    return { view: "list", feed: "all" };
  }
  function showFromHash() {
    ensureRoot(); if (!root) return;
    var r = parse(location.hash || "");
    if (r.view === "post") { S.postId = r.id; renderPost(r.id); return; }
    S.postId = null; S.post = null; replyForm = null;
    S.feed = r.feed; S.tag = r.tag || ""; S.brand = r.brand || ""; S.placeQ = r.placeQ || "";
    renderList();
    var y = feedState(curKey()).y || 0;
    requestAnimationFrame(function () { window.scrollTo(0, y); });
  }

  /* ---------- live ---------- */
  document.addEventListener("mp-feed", function (e) {
    var m = e.detail || {};
    if (m.t === "feed" && m.post) {
      if (blockedForVisitor(m.post.id)) return;
      if (lc(m.post.author) === meKey()) return; // your own arrives from the POST
      var all = feedState("all");
      if (all.posts.some(function (x) { return x.id === m.post.id; }) || all.queued.some(function (x) { return x.id === m.post.id; })) return;
      var here = S.view === "list" && (curKey() === "all" || (S.feed === "tag" && (m.post.tags || []).indexOf(S.tag) >= 0));
      if (here && window.scrollY < 120) addTop(m.post);
      else if (here) { feedState(curKey()).queued.unshift(m.post); if (pill) pill.hidden = false; }
      else all.queued.unshift(m.post);
      if (m.post.tags && m.post.tags.length) S.trendAt = 0;
    } else if (m.t === "feed-embed" && m.embed) {
      eachCopy(m.post, function (x) {
        if (!m.reply) x.embed = m.embed;
        else [x.topReply].concat(x.replies || []).forEach(function (r) { if (r && r.id === m.reply) r.embed = m.embed; });
      });
      var sel = m.reply ? '.fd-r[data-pid="' + m.post + '"][data-id="' + m.reply + '"] > .fd-body' : '.fd-post[data-id="' + m.post + '"] > .fd-body, .fd-post.is-detail[data-id="' + m.post + '"]';
      document.querySelectorAll(sel).forEach(function (host) {
        if (host.querySelector(":scope > .fd-embed")) return;
        var en = embedCard(m.embed); if (!en) return;
        var acts = host.querySelector(":scope > .fd-acts, :scope > .fd-dtime");
        acts ? host.insertBefore(en, acts) : host.appendChild(en);
      });
    } else if (m.t === "feed-poll" && m.counts) {
      eachCopy(m.post, function (x) { if (x.poll) { x.poll = { options: x.poll.options, counts: m.counts, total: m.total, mine: x.poll.mine }; } });
      paintPoll(m.post);
    } else if (m.t === "feed-visibility" && safeFeedId(m.post) && isOwner()) {
      if (typeof m.visitorHidden !== "boolean") return;
      eachCopy(m.post, function (x) { x.visitorHidden = m.visitorHidden; });
      paintAll(m.post);
    } else if (m.t === "feed-del" && safeFeedId(m.post)) {
      rememberVisitorRemoval(m.post);
      dropPost(m.post, true);
      if (!meKey()) { S.trendAt = 0; mainFeedShell?.nav._invalidateVisibility?.(); }
    } else if (m.t === "feed-refresh") {
      if (!meKey()) guestRemovals.clear();
      S.trendAt = 0;
      mainFeedShell?.nav._invalidateVisibility?.();
      clearTimeout(feedRefreshTimer);
      feedRefreshTimer = setTimeout(function () {
        if (!root || !document.getElementById("forum")?.classList.contains("on")) {
          F = {}; S.stale = true; return;
        }
        if (S.view === "post") {
          F = {};
          if (!meKey() && !S.post) showFromHash();
          return;
        }
        // A refresh hint never replaces a draft or dismisses an open keyboard.
        var input = root.querySelector(".fd-c-text"), scroll = window.scrollY;
        if (input?.value || (input && document.activeElement === input) ||
            root.querySelector(".fd-inline, .fd-c-th-x, .fd-compose .is-draft")) return;
        F = {};
        feedState(curKey()).y = scroll;
        showFromHash();
      }, 120);
    } else if (m.t === "feed-reply") {
      setReplyCount(m.post, m.replyCount);
    }
  });
  /* Sign-in / sign-out / account switch (chat fires "mp-auth" on every redraw, so act only when the person changes).
     If Globe isn't on screen it re-renders the next time it shows (bug #460: signed in, still saw "Sign in"). */
  document.addEventListener("mp-auth", function () {
    if (S.authKey === meKey() && !S.pendingShown) return;
    people = {}; F = {}; S.trendAt = 0; S.post = null; replyForm = null;
    closeFeedDirectory();
    if (root && document.getElementById("forum").classList.contains("on")) showFromHash();
    else S.stale = true;
  });
  window.addEventListener("popstate", function () {
    if (!document.querySelector("#forum.on") || !/^#globe/.test(location.hash || "")) return;
    var r = parse(location.hash || "");
    if (r.view === "post" && S.view === "post" && S.postId === r.id) return;
    if (r.view === "list" && S.view === "list" && S.feed === r.feed && S.tag === (r.tag || "")) return;
    showFromHash();
  });

  /* ---------- mount ---------- */
  function ensureRoot() { root = root || document.getElementById("feed-root"); return root; }
  function render() {
    if (!ensureRoot()) return;
    if (S.stale || (S.authKey !== void 0 && S.authKey !== meKey())) { S.stale = false; showFromHash(); return; }
    var r = parse(location.hash || "");
    if (!root.firstChild || r.view === "post" || S.view === "post" || r.feed !== S.feed || (r.tag || "") !== S.tag) showFromHash();
  }
  if (window.MPPullRefresh) MPPullRefresh.attach({
    /* the feed and, per dc (Dec 6), a post page too: pulling there reloads the post and its replies */
    isActive: function () { return !!document.querySelector("#forum.on") && (S.view === "list" || (S.view === "post" && !!S.postId)) && MPPullRefresh.isStandalone(); },
    // A transformed ancestor traps the fixed Globe pills. Move only their sibling.
    content: function () { return document.querySelector("#forum.on .fd-pull-body")||document.querySelector("#forum.on"); },
    chrome: function () { return document.querySelector("#forum.on .gl-nav"); },
    refresh: function () { return S.view === "post" ? (renderPost(S.postId) || Promise.resolve()) : reload(); }
  });
  window.MPFeed = {
    render: render, route: render, openPost: openPost, openTag: openTag, openBrand: openBrand, reload: reload,
    goHome: function () { S.feed = "all"; S.tag = ""; try { history.replaceState(null, "", "#globe"); } catch (e) {} showFromHash(); },
    compose: function () { S.feed = "all"; S.tag = ""; try { history.replaceState(null, "", "#globe"); } catch (e) {} showFromHash(); setTimeout(function () { var t = root && root.querySelector(".fd-c-text"); t && t.focus(); }, 60); }
  };
  if (document.querySelector("#forum.on")) render();
})();
