/* Globe feed (per dc, #456): a social feed where people post text and/or photos, like with Stars and reply.
   Mixed look (dc): text posts are compact (avatar left, like X); photo posts get a large, near full-width photo.
   One newest-first feed. Likes are Stars: one of your Stars goes to the poster, once per post, not your own.
   Renders into #feed-root (the Globe panel). API: /api/feed (misery-worker). */
(function () {
  "use strict";
  var API = "https://api.misereperdue.com";
  var root = null, list = null, sentinel = null, io = null, pill = null;
  var S = { posts: [], next: null, loading: false, done: false, error: false, view: "list", post: null, listY: 0, queued: [] };
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  /* ---------- helpers ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function me() { try { return window.MPAuthUser || (window.MPChat && MPChat.getMe && MPChat.getMe()) || null; } catch (e) { return null; } }
  function meKey() { var u = me(); return u && u.username ? String(u.username).toLowerCase() : ""; }
  function isOwner() { var u = me(); return !!(u && u.owner); }
  function api(path, opts) {
    if (window.MPChat && MPChat.api) return MPChat.api(path, opts);
    return fetch(API + path, { method: (opts && opts.method) || "GET" }).then(function (r) { return r.json(); });
  }
  function media(id) { return API + "/api/media/" + encodeURIComponent(id); }
  function toast(t) { try { window.mpHide && mpHide.toast ? mpHide.toast(t) : alert(t); } catch (e) {} }
  function ago(ts) {
    var s = Math.max(1, Math.floor((Date.now() - (ts || 0)) / 1000));
    if (s < 60) return s + "s"; var m = Math.floor(s / 60); if (m < 60) return m + "m";
    var h = Math.floor(m / 60); if (h < 24) return h + "h"; var d = Math.floor(h / 24); if (d < 7) return d + "d";
    var dt = new Date(ts), now = new Date();
    return dt.toLocaleDateString(void 0, dt.getFullYear() === now.getFullYear() ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" }).toLowerCase();
  }
  function fullTime(ts) { var d = new Date(ts || 0); return d.toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" }) + " · " + d.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }); }
  /* text: escaped, links and @mentions made tappable, line breaks kept */
  function rich(text) {
    var out = esc(text);
    out = out.replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener nofollow ugc">' + u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40) + (u.length > 48 ? "…" : "") + "</a>"; });
    out = out.replace(/(^|[^\w@])@([a-zA-Z0-9_]{2,20})\b/g, function (m, pre, n) { return pre + '<button type="button" class="fd-at" data-u="' + n + '">@' + n + "</button>"; });
    return out.replace(/\n/g, "<br>");
  }
  var IC = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var I = {
    reply: '<svg ' + IC + '><path d="M8.5 19H8C4 19 2 18 2 13V8C2 4 4 2 8 2H16C20 2 22 4 22 8V13C22 17 20 19 16 19H15.5C15.19 19 14.89 19.15 14.7 19.4L13.2 21.4C12.54 22.28 11.46 22.28 10.8 21.4L9.3 19.4C9.14 19.18 8.77 19 8.5 19Z"/></svg>',
    share: '<svg ' + IC + '><path d="M18 7C19.66 7 21 5.66 21 4C21 2.34 19.66 1 18 1"/><path d="M8.5 13.5L15.5 17.5M15.5 6.5L8.5 10.5"/><circle cx="18" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/></svg>',
    photo: '<svg ' + IC + '><path d="M2.5 12C2.5 7.52 2.5 5.28 3.89 3.89C5.28 2.5 7.52 2.5 12 2.5C16.48 2.5 18.72 2.5 20.11 3.89C21.5 5.28 21.5 7.52 21.5 12C21.5 16.48 21.5 18.72 20.11 20.11C18.72 21.5 16.48 21.5 12 21.5C7.52 21.5 5.28 21.5 3.89 20.11C2.5 18.72 2.5 16.48 2.5 12Z"/><circle cx="16.5" cy="7.5" r="1.5"/><path d="M16 22C15.38 19.22 13.92 16.75 11.89 14.92C9.38 12.67 6.07 11.6 2.5 12.01"/><path d="M13 18C14.7 16.31 16.95 15.26 19.42 15.26C20.13 15.26 20.83 15.35 21.5 15.51"/></svg>',
    close: '<svg ' + IC + '><path d="M18 6L6 18M6 6l12 12"/></svg>',
    trash: '<svg ' + IC + '><path d="M19.5 5.5L18.88 15.56C18.72 18.13 18.64 19.41 18 20.33C17.68 20.79 17.27 21.17 16.8 21.46C15.84 22 14.55 22 11.98 22C9.4 22 8.11 22 7.15 21.46C6.68 21.17 6.27 20.79 5.95 20.33C5.31 19.4 5.23 18.12 5.08 15.54L4.5 5.5"/><path d="M3 5.5H21M16.06 5.5L15.38 4.09C14.93 3.16 14.7 2.69 14.31 2.4C14.23 2.34 14.14 2.28 14.04 2.23C13.61 2 13.09 2 12.05 2C10.98 2 10.45 2 10.01 2.24C9.91 2.29 9.82 2.35 9.73 2.41C9.34 2.71 9.12 3.19 8.67 4.16L8.06 5.5"/></svg>'
  };
  function star(cls) { return window.MPStar ? MPStar(cls) : '<span class="' + cls + '" aria-hidden="true">★</span>'; }
  function avatarNode(name, info, size) {
    try { if (window.MPChat && MPChat.avatarNode) return MPChat.avatarNode(name, info && info.avatar, size || "sm", info && info.hasAvatarImg ? info.avatarV : void 0); } catch (e) {}
    var s = el("span", "chat-avatar-wrap"); return s;
  }
  function openProfile(name, anchor) { if (window.MPChat && MPChat.openUserSheet) MPChat.openUserSheet(name, anchor); }
  function signIn() { if (window.MPNav && MPNav.show) MPNav.show("journal"); else location.hash = "#chat"; }
  function canRemove(authorName, postAuthor) { var k = meKey(); return !!k && (k === String(authorName).toLowerCase() || (postAuthor && k === String(postAuthor).toLowerCase()) || isOwner()); }

  /* ---------- photos ---------- */
  function photoGrid(ids, onOpen) {
    var n = Math.min(4, ids.length), g = el("div", "fd-media n" + n);
    ids.slice(0, 4).forEach(function (id, i) {
      var b = el("button", "fd-ph"); b.type = "button"; b.setAttribute("aria-label", "Open photo " + (i + 1) + " of " + n);
      var img = el("img"); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = media(id);
      img.onload = function () { b.classList.add("is-in"); if (n === 1 && img.naturalWidth) b.style.aspectRatio = Math.max(0.75, Math.min(1.9, img.naturalWidth / img.naturalHeight)).toFixed(3); };
      b.appendChild(img); b.addEventListener("click", function (e) { e.stopPropagation(); onOpen(i); }); g.appendChild(b);
    });
    return g;
  }
  function viewer(ids, start) {
    var v = el("div", "fd-viewer"); v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Photo");
    var strip = el("div", "fd-v-strip");
    ids.forEach(function (id) { var f = el("div", "fd-v-frame"), img = el("img"); img.alt = ""; img.decoding = "async"; img.src = media(id); f.appendChild(img); strip.appendChild(f); });
    var x = el("button", "fd-v-x", I.close); x.type = "button"; x.setAttribute("aria-label", "Close");
    v.appendChild(strip); v.appendChild(x); document.body.appendChild(v);
    requestAnimationFrame(function () { strip.scrollLeft = start * strip.clientWidth; v.classList.add("is-in"); });
    function close() { v.classList.remove("is-in"); document.removeEventListener("keydown", key); setTimeout(function () { v.remove(); }, RM.matches ? 0 : 220); }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    x.addEventListener("click", close);
    v.addEventListener("click", function (e) { if (e.target === v || e.target.classList.contains("fd-v-frame")) close(); });
  }
  /* same compression as chat/Globe photos: longest side 1600px, JPEG 0.85 */
  function readPhoto(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type) || /svg/.test(file.type)) return rej(new Error("Photos only"));
      var fr = new FileReader();
      fr.onerror = function () { rej(new Error("Couldn't read that photo")); };
      fr.onload = function () {
        var src = String(fr.result || ""), img = new Image();
        img.onerror = function () { rej(new Error("Couldn't read that photo")); };
        img.onload = function () {
          try {
            var r = Math.min(1, 1600 / Math.max(img.width, img.height));
            if (r >= 1 && file.type === "image/jpeg") return res(src);
            var c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.85));
          } catch (e) { res(src); }
        };
        img.src = src;
      };
      fr.readAsDataURL(file);
    });
  }
  function upload(dataUrl) {
    return api("/api/media", { method: "POST", body: { dataUrl: dataUrl, kind: "image" } }).then(function (r) {
      if (r && r.ok && r.id) return r.id; throw new Error((r && r.error) || "Upload failed");
    });
  }

  /* ---------- a post ---------- */
  function actions(p, onReply) {
    var row = el("div", "fd-acts"), mine = meKey() && meKey() === String(p.author).toLowerCase();
    var sb = el("button", "fd-act fd-star" + (p.starred ? " is-on" : "")); sb.type = "button";
    sb.innerHTML = star("fd-star-ic") + '<span class="fd-n">' + (p.stars || "") + "</span>";
    sb.setAttribute("aria-label", (p.stars || 0) + " stars" + (mine ? "" : p.starred ? ", you starred this" : ", give a star"));
    if (mine) sb.classList.add("is-mine");
    sb.addEventListener("click", function (e) { e.stopPropagation(); giveStar(p, null, sb); });
    var rb = el("button", "fd-act fd-reply", I.reply + '<span class="fd-n">' + (p.replyCount || "") + "</span>"); rb.type = "button";
    rb.setAttribute("aria-label", (p.replyCount || 0) + " replies");
    rb.addEventListener("click", function (e) { e.stopPropagation(); onReply(); });
    var sh = el("button", "fd-act fd-share", I.share); sh.type = "button"; sh.setAttribute("aria-label", "Share post");
    sh.addEventListener("click", function (e) { e.stopPropagation(); share(p); });
    row.append(sb, rb, sh);
    return row;
  }
  function removeButton(label, run) {
    var b = el("button", "fd-del", I.trash); b.type = "button"; b.setAttribute("aria-label", label);
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      if (window.mpTwoTap) mpTwoTap(b, "Tap again to delete", run); else if (confirm("Delete?")) run();
    });
    return b;
  }
  function card(p, detail) {
    var a = el("article", "fd-post" + (p.media && p.media.length ? " has-media" : "") + (detail ? " is-detail" : ""));
    a.dataset.id = p.id;
    var av = el("button", "fd-av"); av.type = "button"; av.setAttribute("aria-label", String(p.author).toLowerCase() + "'s profile");
    av.appendChild(avatarNode(p.author, p.authorInfo, "sm"));
    av.addEventListener("click", function (e) { e.stopPropagation(); openProfile(p.author, av); });
    var hd = el("div", "fd-head");
    var nm = el("button", "fd-name"); nm.type = "button"; nm.textContent = String(p.author).toLowerCase();
    nm.addEventListener("click", function (e) { e.stopPropagation(); openProfile(p.author, av); });
    var tm = el("time", "fd-time"); tm.textContent = ago(p.createdAt); tm.title = fullTime(p.createdAt); tm.dateTime = new Date(p.createdAt || 0).toISOString();
    hd.append(nm, tm);
    if (canRemove(p.author)) hd.appendChild(removeButton("Delete post", function () { removePost(p); }));
    a.append(av, hd);
    if (p.text) { var tx = el("div", "fd-text", rich(p.text)); a.appendChild(tx); }
    if (p.media && p.media.length) a.appendChild(photoGrid(p.media, function (i) { viewer(p.media, i); }));
    a.appendChild(actions(p, function () { detail ? focusReply() : openPost(p.id); }));
    if (!detail) {
      a.tabIndex = 0;
      a.addEventListener("click", function (e) { if (e.target.closest("a,button")) return; openPost(p.id); });
      a.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target === a) openPost(p.id); });
    }
    a.addEventListener("click", function (e) { var at = e.target.closest(".fd-at"); if (at) { e.stopPropagation(); openProfile(at.dataset.u, at); } });
    return a;
  }
  function giveStar(p, reply, btn) {
    var target = reply || p, mine = meKey() && meKey() === String(target.author).toLowerCase();
    if (!meKey()) { toast("Sign in to give Stars"); return; }
    if (mine) { toast("Stars come from other people"); return; }
    if (target.starred) return;
    target.starred = true; target.stars = (target.stars || 0) + 1;
    btn.classList.add("is-on", "is-pop"); btn.querySelector(".fd-n").textContent = target.stars;
    setTimeout(function () { btn.classList.remove("is-pop"); }, 450);
    window.haptic && haptic(10);
    api("/api/feed/post/" + encodeURIComponent(p.id) + "/star", { method: "POST", body: reply ? { replyId: reply.id } : {} }).then(function (r) {
      if (r && r.ok) { target.stars = r.stars; btn.querySelector(".fd-n").textContent = r.stars || ""; return; }
      throw new Error((r && r.error) || "Couldn't give a Star");
    }).catch(function (e) {
      target.starred = false; target.stars = Math.max(0, (target.stars || 1) - 1);
      btn.classList.remove("is-on"); btn.querySelector(".fd-n").textContent = target.stars || "";
      var m = String(e && e.message || "");
      toast(m === "not enough stars" ? "You're out of Stars" : m === "already starred" ? "You already gave this a Star" : "Couldn't give a Star. Try again.");
    });
  }
  function share(p) {
    var url = "https://misereperdue.com/#globe/" + p.id, text = p.text ? p.text.slice(0, 120) : "A post on the Globe";
    if (navigator.share) { navigator.share({ title: "Misère Perdue · Globe", text: text, url: url }).catch(function () {}); return; }
    try { navigator.clipboard.writeText(url).then(function () { toast("Link copied"); }); } catch (e) { toast(url); }
  }
  function removePost(p) {
    api("/api/feed/post/" + encodeURIComponent(p.id), { method: "DELETE" }).then(function (r) {
      if (!(r && r.ok)) throw new Error();
      dropPost(p.id);
      if (S.view === "post") goList();
      toast("Post deleted");
    }).catch(function () { toast("Couldn't delete. Try again."); });
  }
  function dropPost(id) {
    S.posts = S.posts.filter(function (x) { return x.id !== id; });
    var c = list && list.querySelector('.fd-post[data-id="' + id + '"]');
    if (c) { c.classList.add("is-out"); setTimeout(function () { c.remove(); emptyState(); }, RM.matches ? 0 : 260); }
  }

  /* ---------- composer ---------- */
  function composer(opts) {
    opts = opts || {};
    var u = me();
    if (!u) {
      var so = el("div", "fd-signup", '<p>Sign in to post on the Globe</p>');
      var b = el("button", "fd-btn", "Sign in"); b.type = "button"; b.addEventListener("click", signIn); so.appendChild(b);
      return so;
    }
    var maxPh = opts.reply ? 1 : 4, maxLen = opts.reply ? 500 : 1000;
    var f = el("form", "fd-compose" + (opts.reply ? " is-reply" : "")); f.noValidate = true;
    var av = el("span", "fd-c-av"); av.appendChild(avatarNode(u.username, u, "sm"));
    var main = el("div", "fd-c-main");
    var ta = el("textarea", "fd-c-text"); ta.rows = 1; ta.maxLength = maxLen; ta.placeholder = opts.reply ? "Post your reply" : "What's happening?"; ta.setAttribute("aria-label", ta.placeholder);
    var thumbs = el("div", "fd-c-thumbs");
    var bar = el("div", "fd-c-bar");
    var pick = el("button", "fd-c-photo", I.photo); pick.type = "button"; pick.setAttribute("aria-label", "Add a photo");
    var file = el("input"); file.type = "file"; file.accept = "image/*"; file.multiple = maxPh > 1; file.hidden = true;
    var count = el("span", "fd-c-count");
    var post = el("button", "fd-c-post", opts.reply ? "Reply" : "Post"); post.type = "submit"; post.disabled = true;
    bar.append(pick, file, count, post);
    main.append(ta, thumbs, bar);
    f.append(av, main);
    var photos = []; // {id, pending, el}
    function refresh() {
      var len = ta.value.trim().length, pend = photos.some(function (x) { return x.pending; }), have = photos.some(function (x) { return x.id; });
      post.disabled = pend || (!len && !have) || f.classList.contains("is-busy");
      count.textContent = ta.value.length > maxLen - 120 ? String(maxLen - ta.value.length) : "";
      pick.disabled = photos.length >= maxPh;
      f.classList.toggle("is-open", !!(len || photos.length || document.activeElement === ta));
    }
    function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 260) + "px"; }
    ta.addEventListener("input", function () { grow(); refresh(); });
    ta.addEventListener("focus", refresh); ta.addEventListener("blur", function () { setTimeout(refresh, 150); });
    pick.addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      [].slice.call(file.files || []).slice(0, maxPh - photos.length).forEach(function (fl) {
        var ph = { id: null, pending: true, el: el("div", "fd-c-th is-busy") };
        var x = el("button", "fd-c-th-x", I.close); x.type = "button"; x.setAttribute("aria-label", "Remove photo");
        x.addEventListener("click", function () { photos = photos.filter(function (q) { return q !== ph; }); ph.el.remove(); refresh(); });
        ph.el.appendChild(x); thumbs.appendChild(ph.el); photos.push(ph); refresh();
        readPhoto(fl).then(function (d) { ph.el.style.backgroundImage = "url(" + d + ")"; return upload(d); }).then(function (id) {
          ph.id = id; ph.pending = false; ph.el.classList.remove("is-busy"); refresh();
        }).catch(function (e) { toast(e && e.message ? e.message : "Upload failed"); photos = photos.filter(function (q) { return q !== ph; }); ph.el.remove(); refresh(); });
      });
      file.value = "";
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (post.disabled) return;
      var body = { text: ta.value.trim(), media: photos.filter(function (x) { return x.id; }).map(function (x) { return x.id; }) };
      f.classList.add("is-busy"); refresh();
      opts.send(body).then(function () {
        ta.value = ""; grow(); photos = []; thumbs.innerHTML = ""; ta.blur();
      }).catch(function (er) { toast(er && er.message ? er.message : "Couldn't post. Try again."); }).then(function () { f.classList.remove("is-busy"); refresh(); });
    });
    f._focus = function () { ta.focus(); };
    return f;
  }

  /* ---------- list ---------- */
  function skeleton() { var s = el("div", "fd-skel"); for (var i = 0; i < 3; i++) s.appendChild(el("div", "fd-skel-row", '<i></i><span><b></b><b></b><b></b></span>')); return s; }
  function emptyState() {
    if (!list) return;
    var e = list.querySelector(".fd-empty");
    if (!S.posts.length && S.done && !S.error) { if (!e) list.appendChild(el("div", "fd-empty", "<p>No posts yet.</p><small>Be the first to post on the Globe.</small>")); }
    else if (e) e.remove();
  }
  function renderList() {
    S.view = "list";
    root.innerHTML = "";
    var wrap = el("div", "fd");
    var top = el("div", "fd-top", '<h1 class="mp-page-title">Globe</h1>');
    wrap.appendChild(top);
    wrap.appendChild(composer({ send: function (body) {
      return api("/api/feed", { method: "POST", body: body }).then(function (r) {
        if (!(r && r.ok && r.post)) throw new Error((r && r.error) || "Couldn't post. Try again.");
        addTop(r.post, true);
      });
    } }));
    pill = el("button", "fd-newpill", "New posts"); pill.type = "button"; pill.hidden = true;
    pill.addEventListener("click", function () { flushQueued(); window.scrollTo({ top: 0, behavior: RM.matches ? "auto" : "smooth" }); });
    wrap.appendChild(pill);
    list = el("div", "fd-list"); wrap.appendChild(list);
    sentinel = el("div", "fd-sentinel"); wrap.appendChild(sentinel);
    root.appendChild(wrap);
    if (S.posts.length) S.posts.forEach(function (p) { list.appendChild(card(p)); });
    else if (!S.done) list.appendChild(skeleton());
    emptyState();
    watch();
    if (!S.posts.length && !S.loading) loadMore();
  }
  function addTop(p, mine) {
    if (S.posts.some(function (x) { return x.id === p.id; })) return;
    S.posts.unshift(p);
    if (S.view !== "list" || !list) return;
    var c = card(p); c.classList.add("is-new"); list.insertBefore(c, list.firstChild); emptyState();
    if (mine) setTimeout(function () { c.classList.remove("is-new"); }, 600);
  }
  function flushQueued() { var q = S.queued; S.queued = []; if (pill) pill.hidden = true; q.reverse().forEach(function (p) { addTop(p); }); }
  function watch() {
    if (io) io.disconnect();
    if (!window.IntersectionObserver || !sentinel) return;
    io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) loadMore(); }, { rootMargin: "900px 0px" });
    io.observe(sentinel);
  }
  function loadMore() {
    if (S.loading || S.done) return;
    S.loading = true; S.error = false;
    var q = "/api/feed?limit=15" + (S.next ? "&before=" + encodeURIComponent(S.next) : "");
    return api(q).then(function (r) {
      if (!(r && r.ok)) throw new Error();
      var sk = list && list.querySelector(".fd-skel"); sk && sk.remove();
      (r.posts || []).forEach(function (p) {
        if (S.posts.some(function (x) { return x.id === p.id; })) return;
        S.posts.push(p); if (S.view === "list" && list) list.appendChild(card(p));
      });
      S.next = r.next; S.done = !r.next;
    }).catch(function () {
      S.error = true;
      if (list && S.view === "list") {
        var sk = list.querySelector(".fd-skel"); sk && sk.remove();
        if (!list.querySelector(".fd-err")) {
          var er = el("div", "fd-err", "<p>Couldn't load the Globe.</p>"), b = el("button", "fd-btn", "Try again"); b.type = "button";
          b.addEventListener("click", function () { er.remove(); loadMore(); }); er.appendChild(b); list.appendChild(er);
        }
      }
    }).then(function () { S.loading = false; emptyState(); });
  }
  function reload() {
    S.posts = []; S.next = null; S.done = false; S.queued = [];
    if (S.view !== "list") return Promise.resolve();
    if (list) { list.innerHTML = ""; list.appendChild(skeleton()); }
    if (pill) pill.hidden = true;
    S.loading = false;
    return loadMore() || Promise.resolve();
  }

  /* ---------- a post with replies ---------- */
  var replyForm = null;
  function focusReply() { replyForm && replyForm._focus && replyForm._focus(); }
  function replyRow(p, r) {
    var row = el("div", "fd-r"); row.dataset.id = r.id;
    var av = el("button", "fd-av"); av.type = "button"; av.setAttribute("aria-label", String(r.author).toLowerCase() + "'s profile");
    av.appendChild(avatarNode(r.author, r.authorInfo, "sm"));
    av.addEventListener("click", function () { openProfile(r.author, av); });
    var hd = el("div", "fd-head");
    var nm = el("button", "fd-name"); nm.type = "button"; nm.textContent = String(r.author).toLowerCase();
    nm.addEventListener("click", function () { openProfile(r.author, av); });
    var tm = el("time", "fd-time"); tm.textContent = ago(r.createdAt); tm.title = fullTime(r.createdAt);
    hd.append(nm, tm);
    if (canRemove(r.author, p.author)) hd.appendChild(removeButton("Delete reply", function () {
      api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies/" + encodeURIComponent(r.id), { method: "DELETE" }).then(function (x) {
        if (!(x && x.ok)) throw new Error();
        p.replies = (p.replies || []).filter(function (q) { return q.id !== r.id; }); p.replyCount = p.replies.length; syncCount(p);
        row.classList.add("is-out"); setTimeout(function () { row.remove(); }, RM.matches ? 0 : 260);
      }).catch(function () { toast("Couldn't delete. Try again."); });
    }));
    row.append(av, hd);
    if (r.text) row.appendChild(el("div", "fd-text", rich(r.text)));
    if (r.media && r.media.length) row.appendChild(photoGrid(r.media, function (i) { viewer(r.media, i); }));
    var sb = el("button", "fd-act fd-star" + (r.starred ? " is-on" : "")); sb.type = "button";
    sb.innerHTML = star("fd-star-ic") + '<span class="fd-n">' + (r.stars || "") + "</span>"; sb.setAttribute("aria-label", (r.stars || 0) + " stars");
    if (meKey() && meKey() === String(r.author).toLowerCase()) sb.classList.add("is-mine");
    sb.addEventListener("click", function () { giveStar(p, r, sb); });
    var acts = el("div", "fd-acts"); acts.appendChild(sb); row.appendChild(acts);
    row.addEventListener("click", function (e) { var at = e.target.closest(".fd-at"); if (at) openProfile(at.dataset.u, at); });
    return row;
  }
  function syncCount(p) {
    var l = S.posts.find(function (x) { return x.id === p.id; }); if (l) l.replyCount = p.replyCount;
    document.querySelectorAll('.fd-post[data-id="' + p.id + '"] .fd-reply .fd-n').forEach(function (n) { n.textContent = p.replyCount || ""; });
  }
  function renderPost(id) {
    S.view = "post";
    root.innerHTML = "";
    var wrap = el("div", "fd fd-detail");
    /* the nav pill's Back button appears for a .forum-head > .forum-back in the page (dock contentBack) */
    var head = el("div", "forum-head fd-backhead");
    var back = el("button", "forum-back", "Back"); back.type = "button"; back.addEventListener("click", goList);
    head.appendChild(back); wrap.appendChild(head);
    var holder = el("div", "fd-post-holder"); holder.appendChild(skeleton()); wrap.appendChild(holder);
    root.appendChild(wrap);
    window.scrollTo(0, 0);
    api("/api/feed/post/" + encodeURIComponent(id)).then(function (r) {
      if (S.view !== "post" || S.postId !== id) return;
      holder.innerHTML = "";
      if (!(r && r.ok && r.post)) { holder.appendChild(el("div", "fd-empty", "<p>This post isn't here anymore.</p>")); return; }
      var p = S.post = r.post;
      holder.appendChild(card(p, true));
      replyForm = composer({ reply: true, send: function (body) {
        return api("/api/feed/post/" + encodeURIComponent(p.id) + "/replies", { method: "POST", body: body }).then(function (x) {
          if (!(x && x.ok && x.reply)) throw new Error((x && x.error) || "Couldn't reply. Try again.");
          (p.replies = p.replies || []).push(x.reply); p.replyCount = x.replyCount; syncCount(p);
          var rr = replyRow(p, x.reply); rr.classList.add("is-new"); replies.appendChild(rr);
        });
      } });
      holder.appendChild(replyForm);
      var replies = el("div", "fd-replies");
      (p.replies || []).forEach(function (x) { replies.appendChild(replyRow(p, x)); });
      holder.appendChild(replies);
    }).catch(function () { holder.innerHTML = ""; holder.appendChild(el("div", "fd-err", "<p>Couldn't load this post.</p>")); });
  }
  function openPost(id) {
    if (!id) return;
    if (S.view === "list") S.listY = window.scrollY;
    S.postId = id;
    try { if (location.hash !== "#globe/" + id) history.pushState(null, "", "#globe/" + encodeURIComponent(id)); } catch (e) {}
    ensureRoot();
    renderPost(id);
  }
  function goList() {
    if (S.view === "post" && /^#globe\/p\d+/.test(location.hash)) { history.back(); return; }
    showList();
  }
  function showList() {
    ensureRoot();
    S.postId = null; S.post = null; replyForm = null;
    renderList();
    requestAnimationFrame(function () { window.scrollTo(0, S.listY || 0); });
  }

  /* ---------- live ---------- */
  document.addEventListener("mp-feed", function (e) {
    var m = e.detail || {};
    if (m.t === "feed" && m.post) {
      if (S.posts.some(function (x) { return x.id === m.post.id; }) || S.queued.some(function (x) { return x.id === m.post.id; })) return;
      if (String(m.post.author).toLowerCase() === meKey()) return; // your own arrives from the POST
      if (S.view === "list" && window.scrollY < 120) addTop(m.post);
      else { S.queued.unshift(m.post); if (pill) pill.hidden = false; }
    } else if (m.t === "feed-del") {
      dropPost(m.post);
    } else if (m.t === "feed-reply") {
      var p = S.posts.find(function (x) { return x.id === m.post; });
      if (p) { p.replyCount = m.replyCount; syncCount(p); }
    }
  });
  document.addEventListener("mp-auth", function () { if (root && document.getElementById("forum").classList.contains("on")) S.view === "list" ? renderList() : S.postId && renderPost(S.postId); });

  /* ---------- mount ---------- */
  function ensureRoot() { root = root || document.getElementById("feed-root"); return root; }
  function render() {
    if (!ensureRoot()) return;
    var m = /^#globe\/(p\d+)$/.exec(location.hash || "");
    if (m) { S.postId = m[1]; renderPost(m[1]); return; }
    if (S.view === "post" || !root.firstChild) showList();
  }
  if (window.MPPullRefresh) MPPullRefresh.attach({
    isActive: function () { return !!document.querySelector("#forum.on") && S.view === "list" && MPPullRefresh.isStandalone(); },
    content: function () { return document.querySelector("#forum.on"); },
    refresh: reload
  });
  window.addEventListener("popstate", function () { if (!document.querySelector("#forum.on")) return; var m = /^#globe\/(p\d+)$/.exec(location.hash || ""); if (m) { if (S.postId !== m[1]) { S.postId = m[1]; renderPost(m[1]); } } else if (S.view === "post") showList(); });
  window.MPFeed = { render: render, openPost: openPost, goHome: showList, reload: reload, compose: function () { showList(); setTimeout(function () { var t = root && root.querySelector(".fd-c-text"); t && t.focus(); }, 60); } };
  if (document.querySelector("#forum.on")) render();
})();
