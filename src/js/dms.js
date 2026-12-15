/* DMs + group DMs + voice calls (dc t779u, Option 1 picked t780u).
   Globe · DMs pill at the top of Chat, DM in the avatar hold menu, a DMs inbox, 1:1 and group
   threads, and WebRTC voice calls (full mesh) signalled over the chat socket. Talks to /api/dms on the Worker. */
(function () {
  "use strict";
  if (window.MPDM) return;
  var API = "https://api.misereperdue.com";
  var ICE = [{ urls: "stun:stun.cloudflare.com:3478" }, { urls: "stun:stun.l.google.com:19302" }];
  var S = { mode: "dms", threads: [], cur: null, reads: Object.create(null), readSent: Object.create(null), call: null, ring: null, calls: {}, speaking: Object.create(null), muted: Object.create(null) };
  var historyRequest = null, lastHistorySync = 0, inboxSyncedAt = 0;
  var warmHistory = null, warmQueued = false, warmIdleKey = "", warmMaxAge = 6000;
  function historyPath(id) { return "/api/dms/" + encodeURIComponent(id) + "/messages"; }
  function usableWarm(id, owner) {
    var w = warmHistory, t = thread(id);
    return w && t && w.id === id && w.owner === owner && !revoked.has(id) &&
      Date.now() - w.at < warmMaxAge && w.membersV === (t.membersV || 0) && w.lastTs === (t.lastTs || 0) ? w : null;
  }
  function dropWarmThread() {
    var w = warmHistory;
    warmHistory = null;
    if (w?.pending) w.abort?.abort();
  }
  function warmThread(id) {
    var owner = low(me()?.username), t = id && thread(id);
    if (!owner || !t || revoked.has(id) || document.hidden || !observedPage?.classList.contains("on") ||
        S.cur || S.mode !== "dms" || navigator.connection?.saveData || navigator.onLine === false || !C().api ||
        usableWarm(id, owner) || (warmHistory?.pending && Date.now() - warmHistory.at < warmMaxAge) ||
        chat?.querySelector('.chat-msg[data-dm="' + CSS.escape(id) + '"]')) return;
    dropWarmThread();
    var abort = window.AbortController ? new AbortController() : null;
    var expiry = abort && setTimeout(function(){abort.abort();},warmMaxAge);
    var w = {id:id, owner:owner, membersV:t.membersV || 0, lastTs:t.lastTs || 0, at:Date.now(), pending:true, abort:abort};
    warmHistory = w;
    C().api(historyPath(id), {priority:"low", quiet:true, signal:abort?.signal}).then(function (snapshot) {
      if (warmHistory === w && snapshot?.ok && snapshot.thread?.id === id && !staleMembership(snapshot.thread)) w.snapshot = snapshot;
    }).catch(function () {}).finally(function () { w.pending = false; clearTimeout(expiry); });
  }
  // Warm one visible inbox candidate, without rendering or marking messages read.
  function queueWarmThread() {
    if (warmQueued || !pane || S.cur || S.mode !== "dms" || document.hidden ||
        !observedPage?.classList.contains("on") || !pane.querySelector("[data-open]")) return;
    warmQueued = true;
    var run = function () {
      warmQueued = false;
      var id = pane?.querySelector("[data-open]")?.dataset.open;
      var key = low(me()?.username) + ":" + id;
      if (!id || key === warmIdleKey || !observedPage?.classList.contains("on")) return;
      warmIdleKey = key;
      warmThread(id);
    };
    if (window.requestIdleCallback) window.requestIdleCallback(run, {timeout:180});
    else setTimeout(run,80);
  }
  var delivered = new Set(), revoked = new Map(), unreadSnapshot = new Map();
  var chat, pill, pane, ringBar, loading=null, loadedUser="", loadError=false, threadEpoch=0, revision=0, readTimers=new Map(), versions=Object.create(null), account=null,pageObserver=null,observedPage=null;
  function C() { return window.MPChat || {}; }
  function me() { var m = C().getMe && C().getMe(); return m && m.username ? m : null; }
  function low(u) { return String(u || "").toLowerCase(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function api(p, body) { return C().api ? C().api(p, body ? { method: "POST", body: body } : {}) : Promise.reject(new Error("offline")); }
  function toast(m) { try { window.mpHide && window.mpHide.toast ? window.mpHide.toast(m) : console.warn(m); } catch (e) {} }
  function send(o) { return C().wsSend ? C().wsSend(o) : false; }
  function ago(ts) { var s = Math.max(0, (Date.now() - ts) / 1e3); return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : Math.floor(s / 86400) + "d"; }
  var I = {
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/></svg>',
    msg: '<svg viewBox="0 0 24 24"><path d="M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4.3A8 8 0 1 1 20.5 11.5z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M5.5 3.5h3l1.8 4.6-2.3 1.5a11.5 11.5 0 0 0 6.4 6.4l1.5-2.3 4.6 1.8v3a2 2 0 0 1-2.1 2A17 17 0 0 1 3.5 5.6a2 2 0 0 1 2-2.1z"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><path d="M8.5 6.5a3.5 3.5 0 0 1 7 0v5a3.5 3.5 0 0 1-7 0z"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22"/></svg>',
    micoff: '<svg viewBox="0 0 24 24"><path d="M8.5 6.5a3.5 3.5 0 0 1 7 0v5a3.5 3.5 0 0 1-7 0z"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22M4 3l16 18"/></svg>',
    spk: '<svg viewBox="0 0 24 24"><path d="M11 5 6.5 8.5H3.5v7h3L11 19z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.3 6.3a8.5 8.5 0 0 1 0 11.4"/></svg>',
    deaf: '<svg viewBox="0 0 24 24"><path d="M11 5 6.5 8.5H3.5v7h3L11 19z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 18.5 8.5 12 15 5.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 4.5v15M4.5 12h15"/></svg>',
    addp: '<svg viewBox="0 0 24 24"><circle cx="9.5" cy="8" r="3.5"/><path d="M3 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/></svg>',
    group: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 4.9a3.3 3.3 0 0 1 0 6.3M17.5 13.8a6 6 0 0 1 3.5 5.7"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></svg>',
    phoneF: '<svg viewBox="0 0 24 24" class="dmx-fill" aria-hidden="true" focusable="false"><path d="M7.08 2.7c.88-.18 1.75.29 2.1 1.11l1.58 3.68c.3.71.15 1.53-.4 2.08l-1.47 1.47a12.9 12.9 0 0 0 4.06 4.06l1.47-1.47c.55-.55 1.37-.7 2.08-.4l3.68 1.58c.82.35 1.29 1.22 1.11 2.1l-.49 2.42a2.4 2.4 0 0 1-2.6 1.91C10.12 20.36 3.64 13.88 2.76 5.8A2.4 2.4 0 0 1 4.67 3.2l2.41-.5Z"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    recent: '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3 4.5v4h4M3.4 8.5A6.7 6.7 0 1 1 4.3 14M10 6.7v3.6l2.2 1.3"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 5.5V19"/><path d="M18 11C18 11 13.6 5 12 5S6 11 6 11"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  function avUrl(m) { return m && m.hasAvatarImg ? API + "/api/avatarimg/" + encodeURIComponent(m.username) + "?v=" + (parseInt(m.avatarV, 10) || 0) : "img/default-avatar.jpg"; }
  function memberOf(t, u) { u = low(u); return (t && t.members || []).filter(function (m) { return low(m.username) === u; })[0] || { username: u }; }
  function av(m, size, extra) { return '<img class="dmx-av' + (extra ? " " + extra : "") + '" data-u="' + esc(low(m.username)) + '" alt="" src="' + esc(avUrl(m)) + '" style="width:' + size + "px;height:" + size + 'px" decoding="async"' + (extra === "dmx-preview-avatar" ? ' loading="lazy"' : "") + ">"; }
  function others(t) { var u = low((me() || {}).username); return (t.members || []).filter(function (m) { return low(m.username) !== u; }); }
  function title(t) { if (t.title) return t.title; var o = others(t).map(function (m) { return m.username; }); if (!o.length) return "just you"; if (o.length === 1) return o[0]; return o.slice(0, -1).join(", ") + " & " + o[o.length - 1]; }
  function headAvatars(t) {
    var group = t.kind === "group";
    var buttons = others(t).slice(0, 3).map(function (m) {
      var user = low(m.username);
      return '<button type="button" class="dmx-head-avatar" data-act="profile" data-user="' + esc(user) + '" aria-label="View @' + esc(user) + ' profile">' + av(m, group ? 24 : 26) + '</button>';
    });
    return buttons.length ? '<span class="dmx-head-avatars' + (group ? ' dmx-head-avatars-stack' : '') + '">' + buttons.join("") + '</span>' : "";
  }
  function unread() { return S.threads.reduce(function (a, t) { return a + (t.unread || 0); }, 0); }
  function thread(id) { return S.threads.filter(function (t) { return t.id === id; })[0] || null; }
  function staleMembership(t) {
    return (revoked.has(t.id) && Number.isSafeInteger(t.membersV) && t.membersV <= revoked.get(t.id)) ||
      (t.membersV || 0) < (thread(t.id)?.membersV || 0);
  }
  function keepNewerPreview(t, previous) {
    if(previous && (previous.lastTs||0)>(t.lastTs||0)){t.last=previous.last;t.lastTs=previous.lastTs;t.unread=previous.unread;}
    return t;
  }
  function noteUnreadSnapshot(t) { unreadSnapshot.set(t.id, Math.max(unreadSnapshot.get(t.id) || 0, t.lastTs || 0)); }
  function upsert(t) { if(staleMembership(t))return false;revoked.delete(t.id);versions[t.id]=++revision; var i = S.threads.findIndex(function (x) { return x.id === t.id; }); i >= 0 ? (S.threads[i] = t) : S.threads.unshift(t); S.threads.sort(function (a, b) { return (b.lastTs || 0) - (a.lastTs || 0); }); return true; }

  /* ---------- shell ---------- */
  var inboxTouchUntil = 0, inboxTouchRefresh = 0;
  var filt = null, inboxFilter = "all", inboxScroll = 0, inboxReady = false, savedInbox = null;
  function saveInbox() {
    var el = pane && pane.firstElementChild;
    if (el?.classList.contains("dmx-inbox")) savedInbox = el;
  }
  function mount() {
    chat = document.getElementById("chat");
    if (!chat) return !!pill;
    var page=chat.closest('#journal');if(page&&page!==observedPage){if(pageObserver)pageObserver.disconnect();observedPage=page;pageObserver=new MutationObserver(function(){if(S.cur&&threadVisible(S.cur))syncThread(S.cur,false);else queueWarmThread();});pageObserver.observe(page,{attributes:true,attributeFilter:['class']});}
    if (pill) { heal(); return true; }
    pill = document.createElement("div");
    pill.className = "dmx-pill";
    pill.innerHTML = '<button type="button" data-m="room">' + I.globe + '<span>Globe</span></button><button type="button" data-m="dms">' + I.msg + '<span>DMs</span><b class="dmx-badge" hidden></b></button>';
    pane = document.createElement("div");
    pane.className = "dmx-pane";
    chat.appendChild(pill);
    chat.appendChild(pane);
    filt = document.createElement("style");
    filt.id = "dmx-filter";
    document.head.appendChild(filt);
    paintFilter();
    pill.addEventListener("click", function (e) { var b = e.target.closest("button[data-m]"); b && setMode(b.getAttribute("data-m")); });
    ["click", "contextmenu", "touchstart", "pointerdown", "dblclick"].forEach(function (ev) { pane.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: ev === "touchstart" }); });
    pane.addEventListener("click", onPaneClick);
    // Safari may defer the compatibility click well past a completed touch.
    // Open directly on a confirmed stationary tap, not on touchstart: vertical
    // scrolls, swipes, edge-back, long presses and accessibility clicks still work.
    var tap = null, tapTarget = '[data-open],[data-act="room"],[data-act="back"]';
    pane.addEventListener("touchstart", function (e) {
      var node = e.target.closest(tapTarget), point = e.touches[0];
      tap = node && e.touches.length === 1 ? {node:node,id:point.identifier,x:point.clientX,y:point.clientY,at:performance.now()} : null;
      if (tap && node.hasAttribute("data-open")) inboxTouchUntil=Date.now()+500;
    }, {passive:true});
    pane.addEventListener("touchmove", function (e) {
      if (tap && (e.touches.length !== 1 || movedFromTap(e.touches[0]))) { tap = null; inboxTouchUntil=0; }
    }, {passive:true});
    pane.addEventListener("touchcancel", function () {tap = null; inboxTouchUntil=0;}, {passive:true});
    function movedFromTap(point) {
      return !point || point.identifier !== tap.id || Math.abs(point.clientX-tap.x)>8 || Math.abs(point.clientY-tap.y)>8;
    }
    pane.addEventListener("touchend", function (e) {
      var accepted = tap && e.cancelable && !e.defaultPrevented && !e.touches.length &&
        !movedFromTap(e.changedTouches[0]) && tap.node.isConnected && performance.now()-tap.at<480 &&
        e.target.closest(tapTarget) === tap.node;
      var node = tap?.node;
      tap = null; inboxTouchUntil=0;
      if (!accepted || node.disabled) return;
      e.preventDefault(); // Suppress the delayed click; don't open twice.
      if (node.dataset.act === "back") return backToInbox();
      inboxScroll = window.scrollY;
      var id = node.getAttribute("data-open");
      if (id) { returnFocus=node; node.dataset.keyboardOpen="0"; openThread(id,true,node); } else setMode("room",null,node);
    }, {passive:false});
    pane.addEventListener("error", function (e) {
      var image = e.target;
      if (image.matches && image.matches(".dmx-inbox img.dmx-av") && !image.src.endsWith("/default-avatar.jpg")) image.src = "img/default-avatar.jpg";
    }, true);
    pane.addEventListener("submit", onDropSubmit);
    try { new MutationObserver(heal).observe(chat, { childList: true }); } catch (e) {}
    return true;
  }
  /* Chat re-renders its whole #chat (sign-in / sign-out / reconnect), which wipes the pill + pane: put them back */
  function heal() {
    if (!chat || !pill || !pane) return;
    if (!chat.querySelector(".dmx-room-nav")) {
      var nav = document.createElement("div");
      nav.className = "dmx-head dmx-room-nav";
      nav.innerHTML = '<div class="dmx-head-row dmx-globe-info"><button type="button" class="dmx-room-back dmx-ib dmx-ib-soft" aria-label="Back to Chats">' + I.back + '</button><span class="dmx-head-id"><span class="dmx-room-icon" aria-hidden="true">' + WORLD + '</span><span class="dmx-head-t"><b>Globe</b></span></span><span class="dmx-room-online" hidden></span></div>';
      nav.querySelector(".dmx-room-back").onclick = backToInbox;
      chat.appendChild(nav);
      paintGlobePresence();
    }
    if (pill.parentNode !== chat) chat.appendChild(pill);
    if (pane.parentNode !== chat) { chat.appendChild(pane); S.mode === "dms" && (S.cur ? openThread(S.cur, false) : renderInbox()); }
    if (!filt.isConnected) document.head.appendChild(filt);
    paintPill();
  }
  /* DM threads render in the real Chat list (same bubbles, reactions, powers, + menu, mentions); this
     stylesheet shows only the open thread's messages there, and keeps DM messages out of Globe chat. */
  function paintFilter() {
    if (!filt) return;
    var id = S.mode === "dms" && S.cur ? String(S.cur).replace(/[^a-z0-9-]/g, "") : "";
    var rules = id ? '#chat.dmx-on .chat-msgs>:not(.chat-msg[data-dm="' + id + '"],.dmx-history-skeleton){display:none!important}' : "#chat .chat-msgs>.chat-msg[data-dm]{display:none!important}";
    if(filt.textContent!==rules)filt.textContent=rules;
    chat && chat.classList.toggle("dmx-thread", !!id);
    var viewKey = S.mode + ":" + id;
    if (paintFilter.viewKey !== viewKey) {
      paintFilter.viewKey = viewKey;
      document.dispatchEvent(new Event("mp-chat-view-change"));
    }
    var inp = chat && chat.querySelector(".chat-inputrow textarea");
    if (inp) { var t = id && thread(id); if (id || !inp.closest(".chat-pm-mode")) inp.placeholder = t?.kind==="group" ? "Message group" : t ? "Message @" + title(t).replace(/^@/,"") : S.mode==="room" ? "Message Globe" : "Message"; }
  }
  function paintPill() {
    if (!pill) return;
    var user=low((me()||{}).username),on=!!user;
    if(account!==null&&account!==user){
      clearCallProblem();
      clearChatSkeleton();historySeen.clear();dropWarmThread();warmIdleKey="";inboxSyncedAt=0;threadEpoch++;revision++;versions=Object.create(null);S.threads=[];S.cur=null;S.calls={};S.mode="dms";inboxFilter="all";inboxScroll=0;inboxReady=false;savedInbox=null;cancelChatMotion();loading=null;loadError=false;
      S.reads=Object.create(null);S.readSent=Object.create(null);delivered.clear();revoked.clear();unreadSnapshot.clear();readTimers.forEach(clearTimeout);readTimers.clear();if(S.call)leaveCall();hideRing();pane.replaceChildren();chat.classList.remove("dmx-on","dmx-thread");paintFilter();
    }
    account=user;
    chat.classList.toggle("dmx-on", on && S.mode === "dms");
    chat.classList.toggle("dmx-room", on && S.mode === "room");
    pill.hidden = !on;
    pill.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-m") === S.mode); });
    var n = unread(), b = pill.querySelector(".dmx-badge");
    b.hidden = !n; var count=n > 99 ? "99+" : String(n); if(b.textContent!==count)b.textContent=count;
    pill.querySelectorAll("button[data-m]").forEach(function(b){b.setAttribute("aria-pressed",String(b.classList.contains("on")));});
  }
  // Animate the real visible controls, not a detached empty tile. Keep the
  // document, composer layout, and message anchors fixed for iOS Safari.
  var chatMotions = new Set(), returnFocus = null;
  var loadingList = null, chatSkeleton = null, historySeen = new Set(), anchorFrame = 0, anchorDeadline = 0, skeletonExit = 0;
  function clearChatSkeleton() {
    cancelAnimationFrame(anchorFrame);
    clearTimeout(anchorDeadline);
    clearTimeout(skeletonExit);
    anchorFrame = anchorDeadline = skeletonExit = 0;
    chatSkeleton?.remove();
    loadingList?.removeAttribute("aria-busy");
    chatSkeleton = loadingList = null;
  }
  function showChatSkeleton(list, anchorOnly) {
    if (!list || chatSkeleton?.parentNode === list) return;
    clearChatSkeleton();
    loadingList = list;
    chatSkeleton = document.createElement("div");
    chatSkeleton.className = "dmx-history-skeleton" + (anchorOnly ? " is-anchor-only" : "");
    chatSkeleton.setAttribute("aria-hidden", "true");
    if (!anchorOnly) {
      chatSkeleton.innerHTML = '<div class="dmx-skeleton-bubbles"><span></span><span></span><span></span><span></span><span></span></div>';
    }
    list.setAttribute("aria-busy", "true");
    list.append(chatSkeleton);
  }
  function finishChatSkeleton(warmRows) {
    var shell = chatSkeleton, epoch = threadEpoch, steady = 0, attempts = 0;
    if (!shell || anchorFrame || skeletonExit) return;
    C().scrollToLatest?.(true);
    function verifyAnchor() {
      anchorFrame = 0;
      if (epoch !== threadEpoch || shell !== chatSkeleton) return;
      if (!chat.closest("#journal.on")) { clearChatSkeleton(); return; }
      var root = document.scrollingElement || document.documentElement;
      if (root.scrollHeight - root.clientHeight - root.scrollTop <= 2) steady++;
      else {
        steady = 0;
        C().scrollToLatest?.(true);
      }
      // Wait for two layout frames at the bottom. If WebKit has an
      // unscrollable root during a viewport change, don't trap the user.
      if (steady < (warmRows ? 1 : 2) && ++attempts < 8) {
        anchorFrame = requestAnimationFrame(verifyAnchor);
        return;
      }
      complete();
    }
    function complete() {
      if (epoch !== threadEpoch || shell !== chatSkeleton) return;
      clearTimeout(anchorDeadline);
      cancelAnimationFrame(anchorFrame);
      anchorFrame = anchorDeadline = 0;
      // Crossfade in place, only after anchoring. Don't move either chrome
      // bar, or let the overlay take focus or affect message layout.
      loadingList?.removeAttribute("aria-busy");
      if (canMoveChat() && !shell.classList.contains("is-anchor-only")) {
        shell.classList.add("is-leaving");
        skeletonExit = setTimeout(function(){if(chatSkeleton === shell) clearChatSkeleton();}, 148);
      } else clearChatSkeleton();
      C().refreshMessageFades?.();
    }
    anchorFrame = requestAnimationFrame(verifyAnchor);
    // If WebKit suspends animation frames during a viewport transition,
    // do not leave cached messages hidden indefinitely.
    anchorDeadline = setTimeout(function(){C().scrollToLatest?.(true);complete();}, 250);
  }
  function cancelChatMotion() {
    chatMotions.forEach(function (stop) { stop(); });
    chatMotions.clear();
  }
  function canMoveChat() {
    return !!chat?.closest("#journal.on") && !document.hidden &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function enterChrome(node, x, y, duration, opacity, id, easing, grow) {
    if (!node?.animate || !canMoveChat()) return;
    var motion;
    try {
      var frames = x || y ?
        [{opacity:opacity,translate:x+"px "+y+"px"},{opacity:1,translate:"0px 0px"}] :
        [{opacity:opacity},{opacity:1}];
      if (grow) { frames[0].scale = grow; frames[1].scale = 1; }
      motion = node.animate(
        frames,
        {duration:duration,easing:easing || "cubic-bezier(.2,.74,.26,1)",fill:"backwards"});
    } catch (_) { return; }
    motion.id = id || "dm-chat-enter";
    function stop() {
      chatMotions.delete(stop);
      motion.onfinish = motion.oncancel = null;
      motion.cancel();
    }
    chatMotions.add(stop);
    motion.onfinish = motion.oncancel = stop;
  }
  function captureChatTile(row) {
    if (!row?.isConnected || !row.matches(".dmx-row") || !canMoveChat()) return null;
    var rect = row.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight) return null;
    var copy = row.cloneNode(true), preview = document.createElement("span");
    preview.className = "dmx-open-preview-copy";
    while (copy.firstChild) preview.append(copy.firstChild);
    copy.append(preview);
    // Keep the actual preview, not a painted screenshot or a second live world.
    copy.querySelectorAll("canvas").forEach(function (node) { node.remove(); });
    copy.removeAttribute("data-open");
    copy.removeAttribute("data-act");
    copy.tabIndex = -1;
    return {rect:rect, copy:copy, preview:preview, radius:Math.min(rect.width/2,rect.height/2,parseFloat(getComputedStyle(row).borderTopLeftRadius)||0)};
  }
  function morphChatTile(snapshot, head) {
    var contents = head?.firstElementChild;
    if (!snapshot || !contents?.matches(".dmx-head-row") || !head.animate || !canMoveChat()) return false;
    var from = snapshot.rect, to = head.getBoundingClientRect();
    if (!to.width || !to.height) return false;
    var skin = getComputedStyle(head);
    var destRadius = Math.min(to.width/2,to.height/2,parseFloat(skin.borderTopLeftRadius)||0);
    var sx = to.width/from.width, sy = to.height/from.height;
    var proxy = document.createElement("div"), face = document.createElement("div"), row = contents.cloneNode(true);
    proxy.className = "dmx-open-proxy";
    proxy.setAttribute("aria-hidden", "true");
    proxy.inert = true;
    face.className = "dmx-open-destination";
    row.querySelectorAll("[id]").forEach(function (node) { node.removeAttribute("id"); });
    Object.assign(proxy.style,{left:from.left+"px",top:from.top+"px",width:from.width+"px",height:from.height+"px"});
    // The traveling shell shrinks around its contents. Lay the pill face out
    // at its real size so its controls, avatar and type land pixel-for-pixel.
    Object.assign(face.style,{width:to.width+"px",height:to.height+"px",
      transform:"scale("+(1/sx)+","+(1/sy)+")",background:skin.background,border:skin.border,boxShadow:skin.boxShadow});
    face.append(row);
    proxy.append(snapshot.copy, face);
    chat.append(proxy);
    var last = "translate3d("+(to.left-from.left)+"px,"+(to.top-from.top)+"px,0) scale("+sx+","+sy+")";
    var motions = [], flight, duration = 360;
    function start(element, id, frames, easing) {
      var motion = element.animate(frames,{duration:duration,easing:easing || "linear",fill:"both"});
      motion.id = id;
      motions.push(motion);
      return motion;
    }
    function stop() {
      chatMotions.delete(stop);
      if (flight) flight.onfinish = flight.oncancel = null;
      motions.forEach(function (motion) { motion.cancel(); });
      proxy.remove();
    }
    try {
      flight = start(proxy, "dm-chat-tile-morph", [
        {transform:"translate3d(0,0,0)",borderRadius:snapshot.radius+"px"},
        {transform:last,borderRadius:(destRadius/sx)+"px / "+(destRadius/sy)+"px"}
      ], "cubic-bezier(.32,.12,.22,1)");
      start(snapshot.copy,"dm-chat-preview-face",[{opacity:1},{opacity:1,offset:.22},{opacity:0,offset:.77},{opacity:0}]);
      start(face,"dm-chat-pill-face",[{opacity:0},{opacity:0,offset:.22},{opacity:1,offset:.77},{opacity:1}]);
      // Trade the text only once: no two copies of the name overlap in flight.
      start(snapshot.preview,"dm-chat-preview-content",[{opacity:1},{opacity:1,offset:.08},{opacity:0,offset:.43},{opacity:0}]);
      start(row,"dm-chat-pill-content",[{opacity:0},{opacity:0,offset:.43},{opacity:1,offset:.86},{opacity:1}]);
      // Keep one silhouette on screen. Reveal the already interactive real
      // pill in the same frame the matched shell is removed.
      start(head,"dm-chat-pill-seat",[{opacity:0},{opacity:0}]);
    } catch (_) { stop(); return false; }
    chatMotions.add(stop);
    flight.onfinish = flight.oncancel = stop;
    return true;
  }
  function enterConversation(head, list, snapshot) {
    var ease = "cubic-bezier(.22,.58,.3,1)";
    if (!morphChatTile(snapshot, head)) {
      enterChrome(head?.firstElementChild, 0, 0, 256, .52, "dm-chat-enter", ease, .95);
    }
    enterChrome(list, 0, 0, 256, .62, "dm-chat-timeline", ease);
  }
  function nextChatPaint() {
    if (document.hidden || !window.requestAnimationFrame) return Promise.resolve();
    return new Promise(function (resolve) {
      // Let the browser paint the interactive shell before laying out an
      // immediately resolved history batch. The fetch still starts now.
      var frame = 0;
      function done(){
        document.removeEventListener("visibilitychange", onVisibility);
        cancelAnimationFrame(frame);
        resolve();
      }
      function onVisibility(){if(document.hidden)done();}
      document.addEventListener("visibilitychange", onVisibility);
      frame = requestAnimationFrame(function(){frame = requestAnimationFrame(done);});
    });
  }
  window.addEventListener("pagehide",cancelChatMotion);
  document.addEventListener("mp-topbar-claim", function (event) {
    if (event.detail?.owner === "profile") cancelChatMotion();
  });
  // iOS resizes the viewport during a keyboard or toolbar change. That must
  // not cancel an active transition; these are offsets on the real controls.
  var chatMotionWidth = innerWidth;
  window.addEventListener("resize",function () {
    if (chatMotionWidth !== innerWidth) { chatMotionWidth = innerWidth; cancelChatMotion(); }
  });
  function backToInbox() {
    // Commit the real inbox on release; don't mount a second copy or make
    // Back wait for the old timeline to finish animating.
    var active = document.activeElement;
    if (active?.closest(".chat-inputrow")) active.blur();
    setMode("dms");
  }
  function setMode(m, id, origin) {
    if (!mount()) return;
    paintPill();
    var wasRoom = S.mode === "room", previous = S.cur, tile = m === "room" ? captureChatTile(origin) : null;
    var returning = wasRoom || !!previous;
    cancelChatMotion();
    clearChatSkeleton();
    closeDrop(); threadEpoch++;
    S.mode = m === "dms" ? "dms" : "room";
    chat.classList.toggle("dmx-on", S.mode === "dms");
    if (S.mode === "room") {
      S.cur = null; markGlobeRead(); saveInbox(); pane.replaceChildren(); paintFilter(); paintPill();
      document.dispatchEvent(new Event("mp-chat-open-room"));
      var list = chat.querySelector(".chat-msgs");
      enterConversation(chat.querySelector(".dmx-room-nav"), list, tile);
      if (me() && C().initialHistoryReady?.() === false &&
          !list?.querySelector(".chat-msg:not([data-dm],.chat-typing-msg)")) {
        showChatSkeleton(list);
      } else if (!wasRoom && me()) {
        showChatSkeleton(list,true);
        finishChatSkeleton();
      }
      return;
    }
    paintPill();
    if (id) return openThread(id,true,origin);
    S.cur = null;
    paintFilter();
    var reused = !!savedInbox;
    if (reused) { if (savedInbox.parentNode !== pane) pane.replaceChildren(savedInbox); savedInbox = null; paintGlobePresence(); }
    if (returning && reused) {
      // Paint the parked inbox before doing nonessential preview/canvas work.
      var returnEpoch = threadEpoch;
      setTimeout(function () {
        if (S.mode === "dms" && !S.cur && threadEpoch === returnEpoch) { renderInbox(); mountInboxGlobe(); }
      }, 245);
    } else {
      renderInbox();
    }
    window.scrollTo({top:inboxScroll,left:0,behavior:"instant"});
    if (returning) {
      // The route changes on release; let the real inbox glide to rest
      // without extending the tap response or animating the fixed dock.
      enterChrome(pane.querySelector(".dmx-inbox"),-24,0,236,.56,"dm-chat-return","cubic-bezier(.22,.58,.3,1)");
      var from = returnFocus;
      if (from && (from.matches("[data-open]") || from.matches(".dmx-globe-row")) &&
          from.isConnected && from.dataset.keyboardOpen === "1") from.focus({preventScroll:true});
      returnFocus = null;
    }
    // The socket keeps a recently fetched inbox current; don't refetch on each Back.
    if (!inboxReady || loadError || Date.now() - inboxSyncedAt > 10000) load();
  }
  function load() {
    var user=low((me()||{}).username);
    if(!user){paintPill();return Promise.resolve();}
    if(account!==user)paintPill();
    if(loading&&loadedUser===user)return loading;
    if(loadedUser&&loadedUser!==user){S.threads=[];S.cur=null;S.calls={};}
    loadedUser=user;var rev=revision;
    var request=api("/api/dms").then(function(j){
      if(low((me()||{}).username)!==user)return;
      if(!j||!j.ok||!Array.isArray(j.threads))throw Error("unavailable");
      loadError=false;inboxReady=true;inboxSyncedAt=Date.now();
      // Merge around newer live events/read receipts rather than issuing another inbox fetch.
      var old=S.threads,seen=new Set();
      S.threads=j.threads.filter(function(t){return !(revoked.has(t.id)&&Number.isSafeInteger(t.membersV)&&t.membersV<=revoked.get(t.id))&&!((versions[t.id]||0)>rev&&!old.some(function(x){return x.id===t.id;}));}).map(function(t){seen.add(t.id);var newer=old.find(function(x){return x.id===t.id;});if(newer&&((versions[t.id]||0)>rev||(newer.membersV||0)>(t.membersV||0)))return newer;revoked.delete(t.id);noteUnreadSnapshot(t);S.calls[t.id]=t.call||[];return keepNewerPreview(t,newer);});
      old.forEach(function(t){if(!seen.has(t.id)&&(versions[t.id]||0)>rev)S.threads.push(t);});
      S.threads.sort(function(a,b){return(b.lastTs||0)-(a.lastTs||0);});
      paintPill();
      if(S.mode==="dms"&&!S.cur)renderInbox();
      if(S.cur){renderHead();paintFilter();}
    }).catch(function(){if(low((me()||{}).username)===user){loadError=true;if(S.mode==="dms"&&!S.cur)renderInbox();}}).finally(function(){if(loading===request){loading=null;}});
    loading=request;return request;
  }

  /* ---------- inbox ---------- */
  function previewText(text) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    var parts = clean.split(/(^|[\s(])(@[A-Za-z0-9_](?:[A-Za-z0-9_.]{0,29}[A-Za-z0-9_])?)(?![A-Za-z0-9_])/);
    return parts.map(function (part, i) { return i % 3 === 2 ? '<span class="dmx-mention">' + esc(part) + '</span>' : esc(part); }).join("");
  }
  var globeActivity = {key:"",seen:0,latest:0,seenAt:null,pending:new Map(),ready:false};
  var globeMaxUnread = 100; // The tile formats 100 or more as 99+.
  function globeState() {
    var user = me();
    var key = user ? "mp-globe-unread-v1:" + (user.numId != null ? "#" + user.numId : low(user.username)) : "";
    if (key === globeActivity.key) return globeActivity;
    var g = {key:key,seen:0,latest:0,seenAt:null,pending:new Map(),ready:false};
    try {
      var cached = key && JSON.parse(localStorage.getItem(key));
      if (cached) mergeGlobeState(g,cached);
    } catch (e) {}
    return globeActivity = g;
  }
  function globeStamp(v) { return Number.isSafeInteger(v) && v >= 0 ? v : 0; }
  function noteGlobeEntries(g, entries) {
    var changed = false;
    if (!Array.isArray(entries)) return changed;
    entries.forEach(function(entry) {
      if (!Array.isArray(entry) || typeof entry[0] !== "string" || !entry[0] || entry[0].length > 192) return;
      var id=entry[0], ts=globeStamp(entry[1]);
      if (!ts || ts < g.seen || (ts === g.seen && (!g.seenAt || g.seenAt.has(id))) || g.pending.has(id)) return;
      g.latest = Math.max(g.latest,ts);
      if (g.pending.size < globeMaxUnread) g.pending.set(id,ts);
      changed = true;
    });
    return changed;
  }
  function mergeGlobeState(g, incoming) {
    var seen=globeStamp(incoming.seen), when=Array.isArray(incoming.seenAt) ? new Set(incoming.seenAt.slice(0,globeMaxUnread)) : null;
    if (!g.ready || seen > g.seen) { g.seen=seen; g.seenAt=when; }
    else if (seen === g.seen) g.seenAt=g.seenAt && when ? new Set([...g.seenAt,...when]) : null;
    g.ready = true;
    g.latest = Math.max(g.latest, g.seen, globeStamp(incoming.latest));
    g.pending.forEach(function(ts,id) {
      if (ts < g.seen || (ts === g.seen && (!g.seenAt || g.seenAt.has(id)))) g.pending.delete(id);
    });
    noteGlobeEntries(g,incoming.pending);
  }
  function saveGlobeState(g) {
    if (!g.key) return;
    try { localStorage.setItem(g.key, JSON.stringify({seen:g.seen,latest:g.latest,seenAt:g.seenAt ? [...g.seenAt] : null,pending:[...g.pending]})); } catch (e) {}
  }
  function markGlobeRead() {
    var g = globeState();
    if (g.latest <= g.seen && !g.pending.size) return;
    var ids = g.latest === g.seen && g.seenAt ? [...g.seenAt] : [];
    g.pending.forEach(function(ts,id) { if (ts === g.latest) ids.push(id); });
    g.seen = g.latest;
    g.seenAt = ids.length && ids.length < globeMaxUnread && g.pending.size < globeMaxUnread ? new Set(ids) : null;
    g.pending.clear();
    saveGlobeState(g);
    paintGlobePresence();
  }
  function globeVisible() { return !document.hidden && S.mode === "room" && observedPage?.classList.contains("on"); }
  document.addEventListener("mp-globe-activity", function(event) {
    var g=globeState(), entries=event.detail?.entries, history=event.detail?.history;
    if (!g.key || !Array.isArray(entries) || !entries.length) return;
    if (!g.ready) {
      g.ready=true;
      // Establish a baseline on first load, without calling old backlog unread.
      // If the live socket wins the race, keep that event but not older history.
      entries.forEach(function(entry) { g.seen=Math.max(g.seen,globeStamp(entry[1])-(history ? 0 : 1)); });
      g.latest=Math.max(g.latest,g.seen);
      saveGlobeState(g);
    }
    if (!noteGlobeEntries(g,entries)) return;
    if (globeVisible()) markGlobeRead();
    else { saveGlobeState(g); paintGlobePresence(); }
  });
  window.addEventListener("storage", function (event) {
    var g = globeState();
    if (!g.key || event.key !== g.key) return;
    try {
      var incoming = JSON.parse(event.newValue);
      if (incoming) mergeGlobeState(g,incoming);
    } catch (e) {}
    if (globeVisible()) markGlobeRead();
    paintGlobePresence();
  });
  function paintGlobePresence() {
    var tag = pane && pane.querySelector(".dmx-online-count"), room = chat?.querySelector(".dmx-room-online");
    var count = window.MPOnlineCount, n = Number(count);
    var known = count != null && Number.isFinite(n) && n >= 0;
    var digits = known ? n.toLocaleString() : "";
    var unread = globeState().pending.size;
    var dot = pane?.querySelector(".dmx-globe-unread"), status = dot?.parentElement;
    if (dot) {
      dot.hidden = !unread;
      var number = dot.querySelector(".dmx-globe-unread-num"), unreadText = unread >= globeMaxUnread ? "99+" : String(unread);
      if (number.textContent !== unreadText) number.textContent = unreadText;
      dot.setAttribute("aria-label", unread >= globeMaxUnread ? "100 or more new messages" : unread + (unread === 1 ? " new message" : " new messages"));
    }
    if (status) status.hidden = !known && !unread;
    if (tag) {
      tag.parentElement.hidden = !known;
      if (tag.textContent !== digits) tag.textContent = digits;
      tag.setAttribute("aria-label", digits + " online");
    }
    if (room) {
      room.hidden = !known;
      var label = known ? digits + " online" : "";
      if (room.textContent !== label) room.textContent = label;
    }
  }
  document.addEventListener("mp-chat-online-count", paintGlobePresence);
  function inboxGroupFaces(members, size, extra) {
    if (!members.length) return "";
    return '<span class="dmx-group-faces' + (extra ? " is-extra" : "") + '" role="img" aria-label="' + esc(members.map(function (m) { return m.username; }).join(", ")) + '">' +
      members.map(function (m) { return av(m, size, "dmx-preview-avatar"); }).join("") + '</span>';
  }
  var WORLD = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><ellipse cx="24" cy="24" rx="10" ry="20"/><path d="M4 24h40M8 14q16 7 32 0M8 34q16-7 32 0"/><path class="dmx-world-land" d="m15 9 7 1-2 4 3 3-5 3-2 5-4-2-4-6 3-5zm9 13 6 1 3 5-3 3-1 7-4 3-2-7-3-5zm9-9 5 2 4 6-5 3-3-3-5 1-2-4z"/></svg>';
  function mountInboxGlobe() {
    var canvas = pane && pane.querySelector(".dmx-world canvas");
    if (canvas && window.MPChatGlobeWire) MPChatGlobeWire(canvas);
  }
  document.addEventListener("mp-chat-globe-wire",mountInboxGlobe);
  var SIGNAL_PATH = "M1 12h31c9 0 12-6 22-6s12 6 22 6h15c9 0 12 4 22 4s12-4 22-4h44";
  var LIVE_WAVE = '<span class="dmx-signal-wave" aria-hidden="true"><svg viewBox="0 0 180 22" preserveAspectRatio="none" focusable="false"><path d="' + SIGNAL_PATH + '"/><path class="dmx-signal-tracer" pathLength="100" d="' + SIGNAL_PATH + '"/></svg></span>';
  function renderInbox() {
    if (!pane || !me()) return;
    // A live preview update must not remove Safari's touch target mid-tap.
    if (Date.now() < inboxTouchUntil) {
      clearTimeout(inboxTouchRefresh);
      inboxTouchRefresh=setTimeout(function(){if(S.mode==="dms"&&!S.cur)renderInbox();},inboxTouchUntil-Date.now()+12);
      return;
    }
    var active = document.activeElement;
    var key = pane.contains(active) ? active.getAttribute("data-open") || active.getAttribute("data-filter") || active.getAttribute("data-act") : null;
    var owner = low(me().username);
    var filtered = S.threads.filter(function (t) { return inboxFilter === "all" || (inboxFilter === "groups" ? t.kind === "group" : t.kind !== "group"); });
    var rows = filtered.map(function (t) {
      var call = (S.calls[t.id] || []).length, faces = others(t), group = t.kind === "group";
      var last = t.last, sender = last && last.user;
      var prefix = sender && low(sender) === owner ? "You: " : sender && group ? sender + ": " : "";
      var snippet = last ? (last.text || (last.media ? "Attachment" : "New message")) : "Say hi";
      var time = last?.ts || t.lastTs, n = Math.max(0, Number(t.unread) || 0);
      var members = group ? [...faces, ...(t.members || []).filter(function (m) { return low(m.username) === owner; })] : [], first = members.slice(0,3);
      var icon = group ? '<span class="dmx-group-orb">' + (inboxGroupFaces(first, 24, false) || I.group) + '</span>' : av(faces[0] || { username: "?" }, 44, "dmx-preview-avatar");
      var otherFaces = inboxGroupFaces(members.slice(3), 17, true);
      return '<button type="button" class="dmx-row' + (n ? ' unread' : '') + '" data-open="' + esc(t.id) + '">' + icon
        + '<span class="dmx-row-m"><b>' + esc(title(t)) + '</b><small>' + esc(prefix) + previewText(snippet) + '</small>' + otherFaces + '</span><span class="dmx-row-r">'
        + (time ? '<small class="dmx-recent-time">' + I.recent + '<span>' + ago(time) + '</span></small>' : '') + (call ? '<i class="dmx-oncall">' + I.phone + 'on call</i>' : n ? '<span class="dmx-badge" aria-label="' + n + ' unread">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</span></button>';
    }).join("");
    var list = pane.querySelector(".dmx-inbox-rows");
    if (!list) {
      var filters = [["all","All",I.globe],["dms","DMs",I.msg],["groups","Groups",I.group]].map(function (item) {
        return '<button type="button" data-filter="' + item[0] + '">' + item[2].replace("<svg ",'<svg aria-hidden="true" ') + '<span>' + item[1] + '</span></button>';
      }).join("");
      pane.innerHTML = '<div class="dmx-inbox"><div class="dmx-inbox-h"><h2>Chats</h2><div class="dmx-inbox-actions">'
        + '<button type="button" class="dmx-new" data-act="new" aria-label="New message">' + I.plus + 'New</button>'
        + '</div></div><button type="button" class="dmx-row dmx-globe-row" data-act="room"><span class="dmx-world"><canvas aria-hidden="true"></canvas>' + WORLD + '</span><span class="dmx-row-m"><b>Globe</b><small class="dmx-globe-status" hidden><span class="dmx-globe-unread" role="img" hidden><i aria-hidden="true"></i><span class="dmx-globe-unread-num"></span></span><span class="dmx-globe-count" hidden><i aria-hidden="true"></i><span class="dmx-online-count" role="img"></span></span></small></span>' + LIVE_WAVE + '<span class="dmx-globe-next" aria-hidden="true">' + I.back + '</span></button>'
        + '<div class="dmx-inbox-filters" role="group" aria-label="Filter conversations">' + filters + '</div><div class="dmx-inbox-rows"></div></div>';
      list = pane.querySelector(".dmx-inbox-rows");
      mountInboxGlobe();
    }
    pane.querySelectorAll(".dmx-inbox-filters button").forEach(function (button) {
      var on = button.dataset.filter === inboxFilter;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", String(on));
    });
    var content = (loadError ? '<p class="dmx-empty" role="status">Couldn’t load your chats. <button type="button" data-act="retry">Retry</button></p>' : '')
      + (rows || (loadError ? '' : '<p class="dmx-empty">' + (!inboxReady ? 'Loading conversations…' : inboxFilter === "groups" ? "No group chats yet." : inboxFilter === "dms" ? "No direct messages yet." : "No conversations yet.") + '</p>'));
    if (list._lastMarkup !== content) { list.innerHTML = content; list._lastMarkup = content; }
    paintGlobePresence();
    queueWarmThread();
    if (key) Array.from(pane.querySelectorAll('button')).find(function (b) { return b.dataset.open === key || b.dataset.filter === key || b.dataset.act === key; })?.focus({preventScroll:true});
  }

  /* ---------- new chat sheet ---------- */
  function newSheet(prefill, group) {
    const chosen=new Set(prefill?[low(prefill)]:[]),owner=low(me()?.username);
    const faces=new Map();
    let epoch=0,timer,closed=false,pending=false;
    const morph=MPProfiles.openSheet({title:group?"New group":"New message",owner:"dm",maxHeight:540,onClose(){closed=true;clearTimeout(timer);}});
    if(!morph)return;
    const w=document.createElement("div");
    w.className="dmx-scrim dmx-inline-sheet";
    w.innerHTML='<form class="dmx-sheet"><div class="dm-chosen"></div><div class="mp-at-field mp-at-recipient"><input name="to" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="@username" aria-label="Search people"><button type="button" class="mp-at-chip" hidden></button><button type="button" class="mp-at-next" aria-label="Next username suggestion" hidden>›</button><span class="gl-sr" role="status"></span></div><div class="dm-matches"></div><input name="title" maxlength="40" placeholder="Group name (optional)" aria-label="Group name" hidden><div class="dmx-sheet-b"><button type="submit" class="on">Start chat</button></div></form>';
    morph.body.append(w);
    const form=w.firstChild,input=form.elements.to,title=form.elements.namedItem("title"),results=w.querySelector(".dm-matches"),chips=w.querySelector(".dm-chosen"),submit=form.querySelector("button[type=submit]");
    const field=input.parentElement, chip=field.querySelector(".mp-at-chip"), next=field.querySelector(".mp-at-next"), announce=field.querySelector("[role=status]");
    let options=[], selected=0;
    function paintOption(){
      const name=options[selected];chip.hidden=!name;next.hidden=options.length<2;chip.textContent=name?"@"+name:"";
      announce.textContent=name?"@"+name+" suggested"+(options.length>1?", "+(selected+1)+" of "+options.length+"; use arrow keys for more":""):"";
    }
    function acceptOption(){
      const name=options[selected];if(!name)return;
      if(chosen.size>=12)return toast("Up to 12 people");
      chosen.add(name);input.value="";input.focus();search();
    }
    chip.onpointerdown=e=>e.preventDefault();
    chip.onclick=acceptOption;
    next.onpointerdown=e=>e.preventDefault();
    next.onclick=()=>{selected=(selected+1)%options.length;paintOption();};
    input.onkeydown=e=>{
      if(!options.length||e.isComposing)return;
      if(e.key==="ArrowDown"||e.key==="ArrowUp"){
        e.preventDefault();selected=(selected+(e.key==="ArrowDown"?1:options.length-1))%options.length;paintOption();
      }else if(e.key==="Enter"||(e.key==="Tab"&&!e.shiftKey)){
        e.preventDefault();acceptOption();
      }else if(e.key==="Escape"){options=[];++epoch;paintOption();e.stopPropagation();}
    };
    field.onfocusout=e=>{if(!field.contains(e.relatedTarget)){options=[];++epoch;paintOption();}};
    input.onfocus=()=>{if(input.value.trim())search();};
    function paint(){
      chips.replaceChildren();
      chosen.forEach(name=>{const b=document.createElement("button");b.type="button";b.textContent="@"+name+" ×";b.onclick=()=>{chosen.delete(name);paint();search();};chips.append(b);});
      title.hidden=!group&&chosen.size<2;submit.disabled=pending||chosen.size<(group?2:1);
      submit.textContent=pending?"Starting…":chosen.size>1?"Start group · "+chosen.size:"Start chat";
      if(chosen.size)submit.insertAdjacentHTML("afterbegin",'<span class="dmx-stack">'+[...chosen].slice(0,3).map(name=>av(faces.get(name)||{username:name},24)).join("")+"</span>");morph.resize();
    }
    async function search(){
      clearTimeout(timer);const q=input.value.trim().replace(/^@/, ""),version=++epoch;
      options=[];selected=0;paintOption();
      results.textContent=q?"Searching…":"";
      if(!q){
        const recent=new Map();
        S.threads.forEach(t=>others(t).forEach(u=>{if(!chosen.has(low(u.username)))recent.set(low(u.username),u);}));
        results.textContent=recent.size?"Recent":"";
        for(const [name,u] of [...recent].slice(0,4)){
          const b=document.createElement("button");b.type="button";b.className="gl-result";
          faces.set(name,u);b.innerHTML=av(u,36)+"<span>@"+esc(name)+"</span>"+I.plus;
          b.onclick=()=>{if(chosen.size<12){chosen.add(name);search();}};
          results.append(b);
        }
        return paint();
      }
      timer=setTimeout(async()=>{
        try{
          const r=await api("/api/feed/people?q="+encodeURIComponent(q));
          if(closed||version!==epoch)return;
          if(!r.ok)throw Error();
          results.replaceChildren();
          for(const user of r.users){
            const name=low(user.username);if(!name||owner===name||chosen.has(name)||options.includes(name))continue;
            faces.set(name,user);options.push(name);
          }
          options.sort((a,b)=>Number(b===low(q))-Number(a===low(q)));
          paintOption();
          if(!options.length)results.textContent="No matches";
        }catch(e){if(version===epoch)results.textContent="Couldn’t search. Try again.";}
        morph.resize();
      },200);
    }
    input.oninput=e=>{if(!e.isComposing)search();};
    input.oncompositionend=search;
    form.onsubmit=async e=>{e.preventDefault();if(chosen.size<(group?2:1)||pending)return;pending=true;paint();
      const ok=await start([...chosen],chosen.size>1?title.value.trim():"",false,()=>!closed&&w.isConnected);
      if(ok)morph.close();else{pending=false;paint();}
    };
    search();input.focus();
  }
  function start(names, ttl, thenCall, current) {
    var owner=low((me()||{}).username);
    return api("/api/dms", { members: names, title: ttl || undefined }).then(function (j) {
      if(low((me()||{}).username)!==owner||(current&&!current()))return false;
      if (!j || !j.ok) { toast((j && j.error) || "Couldn't start that DM"); return false; }
      upsert(j.thread);
      setMode("dms", j.thread.id);
      if (thenCall) joinCall(j.thread.id);
      return true;
    }).catch(function () { toast("Couldn't start that DM"); return false; });
  }

  /* ---------- thread ---------- */
  function openThread(id, animate, origin) {
    var tile = animate === false ? null : captureChatTile(origin);
    cancelChatMotion();
    clearChatSkeleton();
    closeDrop();
    ++threadEpoch;
    S.cur = id;
    saveInbox();
    pane.innerHTML = '<div class="dmx-head"><div class="dmx-head-row"><button type="button" class="dmx-ib dmx-ib-soft" data-act="back" aria-label="Back to Chats">' + I.back + '</button><span class="dmx-head-t"><b>Chat</b></span></div><div id="dmx-group-panel" class="dmx-drop" aria-hidden="true" inert><div class="dmx-drop-in"></div></div></div><div class="dmx-callbar" hidden></div>';
    var list = chat.querySelector(".chat-msgs"), cached = list?.querySelector('.chat-msg[data-dm="' + CSS.escape(id) + '"]');
    var epoch = threadEpoch, arrival = nextChatPaint();
    // Build and mask the interactive shell before changing lanes. History starts
    // now, but the tap can paint before cached scrolling or a large batch lays out.
    showChatSkeleton(list, !!cached || historySeen.has(id));
    renderHead(true);
    paintFilter();
    if (animate !== false) enterConversation(pane.querySelector(".dmx-head"), list, tile);
    // The warm timeline is already in memory; seat it now and reveal it on
    // the next layout frame, rather than waiting through the cold paint gate.
    if (cached) finishChatSkeleton(true);
    arrival.then(function() {
      if (threadEpoch !== epoch || S.cur !== id) return;
      if (S.call || callProblem) paintCall();
    });
    syncThread(id,true,arrival);
    thread(id) || load();
  }
  function syncThread(id, initial, arrival) {
    if(!id || S.mode!=="dms" || S.cur!==id || (!initial&&!threadVisible(id))) return;
    var epoch=threadEpoch, owner=low((me()||{}).username);
    if(!owner)return;
    if(historyRequest&&historyRequest.epoch===epoch&&historyRequest.owner===owner)return historyRequest.promise;
    var hadRows = !!chat.querySelector('.chat-msg[data-dm="' + CSS.escape(id) + '"]');
    var req={epoch:epoch,owner:owner}, requestedMembersV=thread(id)?.membersV||0;
    function current(){return epoch===threadEpoch&&S.cur===id&&S.mode==="dms"&&low((me()||{}).username)===owner;}
    lastHistorySync=Date.now();
    var warm = initial && !hadRows ? usableWarm(id,owner)?.snapshot : null;
    if (initial) dropWarmThread();
    // An in-flight speculative request must never gate an explicit tap.
    var snapshot = warm ? Promise.resolve(warm) : api(historyPath(id));
    req.promise=Promise.all([snapshot,arrival]).then(function(result){
      var j = result[0];
      if(!current())return;
      if(!j||!j.ok||!j.thread){
        if(initial)clearChatSkeleton();
        if(j&&j.error==="not found")forgetGroup(id,requestedMembersV,"That DM isn’t available");
        else if(initial){toast("That DM isn’t available");setMode("dms");}
        return;
      }
      // A socket event may have arrived after this request's snapshot.
      // Keep its newer preview and don't discard any message already drawn.
      var prev=thread(id), snapshotTs=j.thread.lastTs||0;
      keepNewerPreview(j.thread,prev);
      if(!upsert(j.thread)){if(initial)clearChatSkeleton();return;}
      if (!hadRows && !j.messages?.length) historySeen.add(id);
      else historySeen.delete(id);
      noteUnreadSnapshot({id:id,lastTs:snapshotTs});S.calls[id]=j.thread.call||[];
      var keepLatest = initial && hadRows && C().isNearLatest?.();
      if(C().dmIngest)C().dmIngest(id,j.messages||[],true);
      mergeReceipts(id,j.seen);paintReceipts(id);
      if(initial || (prev?.membersV||0)!==(j.thread.membersV||0))paintCall();
      if(initial && chatSkeleton) finishChatSkeleton();
      else if(keepLatest) C().scrollToLatest?.(true);
      paintPill();
      markRead(id);
    }).catch(function(){if(initial&&current()){clearChatSkeleton();toast("Couldn’t load messages yet. Retrying…");}}).finally(function(){if(historyRequest===req)historyRequest=null;});
    historyRequest=req;return req.promise;
  }
  function renderHead(skipFilter) {
    var t = thread(S.cur), h = pane && pane.querySelector(".dmx-head-row");
    if (!t || !h) return;
    var inCall = S.call && S.call.id === t.id, n = (S.calls[t.id] || []).length;
    var on = others(t).filter(function (m) { return m.online; }).length;
    var o1 = others(t)[0], g = t.kind === "group";
    var status = n ? n + " on call" : on ? "online" : o1 && o1.numId != null ? "#" + o1.numId : "";
    var sub = '<small>'+esc(status)+'</small>', describe = "";
    if(g&&!n){
      var count=t.members.length, members=count+(count===1?" member":" members"), online=on+" online";
      if(h._dmxPresenceThread!==t.id){h._dmxPresenceThread=t.id;h._dmxPresenceStart=performance.now();}
      // Keep the phase across header redraws for new presence and messages.
      var phase=(performance.now()-h._dmxPresenceStart)%8400;
      sub='<small class="dmx-head-presence" aria-hidden="true" style="--dmx-presence-delay:-'+Math.round(phase)+'ms"><span>'+esc(members)+'</span><span>'+esc(online)+'</span></small><span class="gl-sr" id="dmx-head-counts">'+esc(members+", "+online)+'</span>';
      describe=' aria-describedby="dmx-head-counts"';
    }
    var headMarkup = '<button type="button" class="dmx-ib dmx-ib-soft" data-act="back" aria-label="Back to Chats">' + I.back + "</button>" + headAvatars(t) + (g ? '<button type="button" class="dmx-head-id" data-act="edit" aria-controls="dmx-group-panel" aria-label="Edit group"' + describe + ' aria-expanded="' + (pane.querySelector(".dmx-head.open") ? "true" : "false") + '">' : '<span class="dmx-head-id">') + '<span class="dmx-head-t"><b>' + esc(title(t)) + "</b>" + sub + "</span>" + (g ? "</button>" : "</span>") + (g ? '<button type="button" class="dmx-ib dmx-more" data-act="edit" aria-controls="dmx-group-panel" aria-label="Group options" aria-expanded="' + (pane.querySelector(".dmx-head.open") ? "true" : "false") + '">' + I.down + "</button>" : "") + '<button type="button" class="dmx-ib dmx-call ' + (inCall || n ? "live" : "") + '" data-act="call" aria-label="' + (inCall ? "On call" : n ? "Join call" : "Start voice call") + '">' + I.phoneF + "</button>";
    // An unchanged snapshot should not rebuild the moving header or reset the presence text.
    var headKey = headMarkup.replace(/--dmx-presence-delay:-\d+ms/, "--dmx-presence-delay");
    if (h._dmxHeadKey !== headKey) { h._dmxHeadKey = headKey; h.innerHTML = headMarkup; }
    var hd = pane.querySelector(".dmx-head.open");
    hd && renderDrop(t);
    if (!skipFilter) paintFilter();
  }
  function dmRows(id) {
    if (!chat || !/^[a-z0-9-]{6,40}$/.test(id || "")) return [];
    return Array.from(chat.querySelectorAll('.chat-msg[data-dm="' + id + '"][data-id][data-ts]')).filter(function(row) {
      return row.dataset.id.indexOf("opt-") !== 0 && Number(row.dataset.ts) > 0;
    }).sort(function(a,b) { return Number(a.dataset.ts) - Number(b.dataset.ts); });
  }
  function mergeReceipts(id, seen) {
    if (!seen || typeof seen !== "object") return;
    var known = S.reads[id] || (S.reads[id] = Object.create(null));
    Object.keys(seen).forEach(function(name) {
      var at = Number(seen[name]);
      if (Number.isFinite(at) && at > (known[low(name)] || 0)) known[low(name)] = at;
    });
  }
  function paintReceipts(id) {
    var t = thread(id);
    if (S.cur !== id || !t || t.kind !== "group") return;
    var mine = low((me() || {}).username), known = S.reads[id] || {};
    var rows = dmRows(id).filter(function(row) { return low(row.dataset.user) === mine; });
    var readers = new Map();
    others(t).forEach(function(member) {
      var at = known[low(member.username)] || 0;
      for (var i = rows.length - 1; i >= 0 && at > 0; i--) {
        if (Number(rows[i].dataset.ts) > at) continue;
        var faces = readers.get(rows[i]) || [];
        faces.push(member);
        readers.set(rows[i], faces);
        break;
      }
    });
    rows.forEach(function(row) {
      var main = row.querySelector(".chat-msg-main");
      if (!main) return;
      var badge = main.querySelector(".dmx-receipt"), faces = readers.get(row);
      if (!faces) { if (badge) badge.remove(); return; }
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "dmx-receipt";
        badge.setAttribute("role", "img");
        main.appendChild(badge);
      }
      var label = "Seen by " + faces.map(function(member) { return "@" + member.username; }).join(", ");
      var shown = faces.slice(0, 3), extra = faces.length - shown.length;
      var key = label + "|" + shown.map(avUrl).join("|");
      if (badge.dataset.readers === key) return;
      badge.dataset.readers = key;
      badge.setAttribute("aria-label", label);
      badge.title = label;
      badge.innerHTML = '<span class="dmx-receipt-faces" aria-hidden="true">' +
        shown.map(function(member) { return av(member, 13); }).join("") +
        (extra ? '<span class="dmx-receipt-count">+' + extra + '</span>' : "") + '</span>';
    });
  }
  document.addEventListener("mp-chat-older-dm",function(e){if(e.detail===S.cur)paintReceipts(e.detail);});
  function threadVisible(id){var page=document.getElementById("journal");return !document.hidden&&S.mode==="dms"&&S.cur===id&&page&&page.classList.contains("on");}
  function markRead(id) {
    if(!threadVisible(id))return;
    if (readTimers.has(id)) return;
    var owner = low((me() || {}).username);
    readTimers.set(id, setTimeout(function() {
      readTimers.delete(id);
      if (!owner || low((me() || {}).username) !== owner || !threadVisible(id)) return;
      var composer=chat&&chat.querySelector(".chat-inputrow"), floor=Math.min(window.innerHeight,composer ? composer.getBoundingClientRect().top : window.innerHeight);
      var rows=dmRows(id), row;
      for (var i=rows.length-1;i>=0;i--) {
        var rect=rows[i].getBoundingClientRect();
        if (rect.bottom>0&&rect.top<floor&&rect.height>0) {row=rows[i];break;}
      }
      var sent=S.readSent[id];
      if(!row||(sent&&sent.ts>=Number(row.dataset.ts)))return;
      var messageId = row.dataset.id, t = thread(id), prev = t && t.unread || 0;
      S.readSent[id] = {id:messageId,ts:Number(row.dataset.ts)};
      if (prev) { t.unread = 0; versions[id] = ++revision; }
      paintPill();
      api("/api/dms/" + encodeURIComponent(id) + "/read", { messageId: messageId }).then(function(j) {
        if (!j || !j.ok) throw Error("unread");
      }).catch(function() {
        if (low((me() || {}).username) !== owner || S.readSent[id]?.id !== messageId) return;
        delete S.readSent[id];
        var current = thread(id);
        if (current && prev) { current.unread = Math.max(prev, current.unread || 0); versions[id] = ++revision; }
        paintPill();
      });
    }, 180));
  }

  // Merge socket bursts into one paint. Resolve the visible conversation
  // at paint time so an intervening switch cannot redraw the previous one.
  let liveFrame = 0;
  function scheduleLivePaint() {
    if (liveFrame) return;
    liveFrame = requestAnimationFrame(function () {
      liveFrame = 0;
      paintPill();
      if (S.mode !== "dms") return;
      if (S.cur) paintReceipts(S.cur);
      else renderInbox();
    });
  }
  function addMsg(id, m) {
    if (!me() || !thread(id) || revoked.has(id)) return;
    if(m.id&&delivered.has(m.id))return;
    if(m.id){delivered.add(m.id);if(delivered.size>512)delivered.delete(delivered.values().next().value);}
    var t = thread(id), mine = low(m.user) === low((me() || {}).username);
    if (t && (m.ts || 0) >= (t.lastTs || 0)) { t.last = { user: m.user, text: m.text || (m.media ? "sent a photo" : ""), ts: m.ts }; t.lastTs = m.ts; }
    if (threadVisible(id)) { if (!mine) markRead(id); }
    else if (t && !mine && (m.ts || 0) > (unreadSnapshot.get(id) || 0)) { t.unread = (t.unread || 0) + 1; }
    if (t) upsert(t);
    scheduleLivePaint();
  }
  function onPaneClick(e) {
    var o = e.target.closest("[data-open]");
    if (o && !S.cur) { inboxScroll = window.scrollY; returnFocus=o; o.dataset.keyboardOpen=String(e.detail===0?1:0); return openThread(o.getAttribute("data-open"), true, o); }
    var filter = e.target.closest("[data-filter]");
    if (filter) { inboxFilter = filter.dataset.filter; renderInbox(); return; }
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var a = b.getAttribute("data-act"), t = thread(S.cur);
    if (a === "retry") return load();
    if (a === "new") return newSheet("", false);
    if (a === "room") { inboxScroll = window.scrollY; return setMode("room", null, b); }
    if (a === "back") return backToInbox();
    if (a === "profile" && t && b.dataset.user) return C().openUserSheet?.(b.dataset.user, b);
    if (a === "edit" && t) return toggleDrop(t);
    if (a === "group-notifications" && t?.kind === "group" && !b.disabled) return toggleGroupNotifications(t,b);
    if (a === "remove-open" && t?.canRemoveMembers) {
      var roster=b.closest(".dmx-mems");
      if(!roster.dataset.removing)setRemoveTarget(roster,b.dataset.user);
      return;
    }
    if (a === "remove-now" && t?.canRemoveMembers && !b.disabled) return removeGroupMember(t,b);
    if (a === "leave" && t && !b.disabled) {b.disabled=true;return leaveGroup(t,b);}
    if (a === "call" && t) return S.call && S.call.id === t.id ? null : joinCall(t.id);
    if (a === "mute") return setMute(!S.call.muted);
    if (a === "deaf") return setDeaf(!S.call.deaf);
    if (a === "end") return leaveCall();
    if (a === "resume-audio") return resumeCallAudio();
    if (a === "dismiss-call-error") { clearCallProblem(); return paintCall(); }
  }
  function names(v) { return String(v || "").split(/[\s,]+/).map(function (s) { return s.replace(/^@/, "").toLowerCase(); }).filter(Boolean); }
  /* Edit group (dc t781u/t782u): a morph dropdown that grows out of the group header. */
  function renderDrop(t) {
    var box=pane&&pane.querySelector(".dmx-drop-in");
    if(!box||t.kind!=="group")return;
    var mine=low((me()||{}).username), members=t.members||[];
    if(box.dataset.group!==t.id){
      box.dataset.group=t.id;box.classList.add("dmx-group-edit");
      box.setAttribute("role","region");box.setAttribute("aria-label","Group settings");
      box.innerHTML=        '<form class="dmx-field" data-f="name"><label for="dmx-gname">Group name</label><div class="dmx-inline"><input id="dmx-gname" name="title" maxlength="40" autocomplete="off" enterkeyhint="done"><button type="submit" class="on" disabled>Save</button></div></form>'+
        '<form class="dmx-field" data-f="add"><label for="dmx-gadd">Add people</label><div class="dmx-inline"><div class="dmx-user-search"><input id="dmx-gadd" name="who" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="@user(s)"><span class="dmx-user-actions"><button type="button" class="dmx-user-next" aria-label="Next username suggestion" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button><button type="button" class="dmx-user-accept mp-at-chip" aria-label="Accept username suggestion" hidden></button></span></div><button type="submit" disabled>'+I.addp+'Add</button></div><p class="dmx-set-help">Separate usernames with commas to add several.</p><small class="dmx-username-notice gl-sr" role="status" aria-live="polite"></small></form>'+
        '<button type="button" class="dmx-set-notifications" data-act="group-notifications" role="switch" aria-checked="false" hidden><span>Mute notifications</span><i aria-hidden="true"></i></button>'+
        '<section class="dmx-field dmx-set-members" aria-label="Group members"><div class="dmx-set-section"><span class="dmx-set-count"></span><small class="dmx-set-online"></small></div><div class="dmx-mems"></div></section>'+
        '<footer class="dmx-set-footer"><button type="button" class="dmx-leave" data-act="leave">Leave group</button></footer>';
      var rename=box.querySelector("[data-f=name]"), add=box.querySelector("[data-f=add]");
      var name=rename.elements.namedItem("title"), input=add.elements.namedItem("who");
      name.value=t.title||"";
      name.oninput=function(){rename.querySelector("button").disabled=!!rename.dataset.working||!name.value.trim()||name.value.trim()===name.dataset.original;};
      var timer,epoch=0,lookup=null;
      var shell=add.querySelector(".dmx-user-search"), notice=add.querySelector(".dmx-username-notice");
      var next=shell.querySelector(".dmx-user-next"), accept=shell.querySelector(".dmx-user-accept");
      function valid(){return lookup&&input.value===lookup.value&&input.isConnected&&!!input.closest(".dmx-head.open");}
      function preferred(list, query) {return list.indexOf(query)>=0?query:query.length>1&&list.length===1?list[0]:"";}
      function paintCompletion(){
        var q=valid()?lookup:null, chosen=q&&q.options[q.index];
        next.hidden=!(chosen&&q.options.length>1);accept.hidden=!chosen;
        shell.dataset.complete=chosen?(q.options.length>1?"many":"one"):"";
        accept.textContent=chosen?"@"+chosen:"";
        accept.setAttribute("aria-label",chosen?"Accept @"+chosen:"Accept username suggestion");
        next.setAttribute("aria-label",q&&chosen?"Next username suggestion ("+(q.index+1)+" of "+q.options.length+")":"Next username suggestion");
        notice.textContent=chosen?("@"+chosen+(q.options.length>1?", suggestion "+(q.index+1)+" of "+q.options.length:" suggested")):"";
      }
      function cycle(step){
        if(!valid()||lookup.options.length<2)return;
        lookup.index=(lookup.index+step+lookup.options.length)%lookup.options.length;
        paintCompletion();
      }
      function take(name,separator){
        if(!valid()||!name)return false;
        var value=lookup.prefix+"@"+name+(separator?", ":"");
        input.value=value;input.oninput();
        if(separator){input.focus();input.setSelectionRange(value.length,value.length);}
        return true;
      }
      input._dmxTakeUnique=function(){return valid()&&take(preferred(lookup.options,lookup.query),false);};
      [next,accept].forEach(function(b){b.onpointerdown=function(e){e.preventDefault();};});
      next.onclick=function(){cycle(1);input.focus();};
      accept.onclick=function(){if(valid())take(lookup.options[lookup.index],true);};
      input.oninput=function(ev){
        var value=input.value, typedToken=value.match(/(^|[,\s])@?([a-z0-9_]{1,16})$/i), token=++epoch;
        lookup=null;clearTimeout(timer);paintCompletion();
        add.querySelector("button[type=submit]").disabled=!!add.dataset.working||!names(value).length;
        if(!typedToken||ev&&ev.isComposing)return;
        var query=typedToken[2].toLowerCase(), prefix=value.slice(0,typedToken.index+typedToken[1].length);
        var isCurrent=function(){return token===epoch&&box.dataset.group===t.id&&input.isConnected&&input.value===value&&!!input.closest(".dmx-head.open");};
        timer=setTimeout(function(){
          if(!isCurrent())return;
          api("/api/feed/people?q="+encodeURIComponent(query)).then(function(r){
            if(!isCurrent()||!r||!r.ok||!Array.isArray(r.users))return;
            var group=thread(t.id), existing=new Set(((group&&group.members)||[]).map(function(m){return low(m.username);}));
            var typed=new Set(names(prefix)), unique=new Set();
            r.users.forEach(function(u){
              var n=low(u.username);
              if(/^[a-z0-9_]{1,16}$/.test(n)&&n.indexOf(query)===0&&!existing.has(n)&&!typed.has(n))unique.add(n);
            });
            var options=Array.from(unique).slice(0,4);
            if(!options.length)return;
            lookup={value:value,prefix:prefix,query:query,options:options,index:Math.max(0,options.indexOf(preferred(options,query)))};
            paintCompletion();
          }).catch(function(){});
        },190);
      };
      input.onkeydown=function(e){
        if(!valid())return;
        if(e.key==="Escape"){e.preventDefault();e.stopPropagation();lookup=null;paintCompletion();}
        else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();cycle(e.key==="ArrowDown"?1:-1);}
        else if(e.key==="ArrowRight"&&input.selectionStart===input.value.length&&input.selectionEnd===input.value.length){
          e.preventDefault();take(lookup.options[lookup.index],true);
        }else if(e.key==="Tab"&&!e.shiftKey&&lookup.options.length===1){take(lookup.options[0],false);}
      };
      box.onkeydown=function(e){
        if(e.key!=="Escape")return;
        e.stopPropagation();
        var roster=box.querySelector(".dmx-mems"), active=roster.querySelector('[data-act="remove-now"]');
        if(active&&!roster.dataset.removing){
          e.preventDefault();setRemoveTarget(roster,"");active.focus({preventScroll:true});return;
        }
        closeDrop();pane.querySelector('.dmx-head [data-act="edit"]')?.focus({preventScroll:true});
      };
    }
    var nameField=box.querySelector("#dmx-gname"), roster=box.querySelector(".dmx-mems");
    var saved=String(t.title||"").trim(), old=nameField.dataset.original;
    if(old!==undefined&&old!==saved&&nameField.value.trim()===old)nameField.value=saved;
    nameField.dataset.original=saved;nameField.placeholder=title(t);nameField.oninput();
    var notifications=box.querySelector(".dmx-set-notifications");
    notifications.hidden=typeof t.notificationsMuted!=="boolean";
    notifications.setAttribute("aria-checked",String(t.notificationsMuted===true));
    var live=members.filter(function(m){return low(m.username)!==mine&&m.online;}).length;
    box.querySelector(".dmx-set-count").textContent=members.length+(members.length===1?" member":" members");
    box.querySelector(".dmx-set-online").textContent=live+" online";
    var mayRemove=t.canRemoveMembers===true;
    var key=JSON.stringify([mayRemove,members.map(function(m){return [m.username,m.avatarV,Boolean(m.hasAvatarImg),Boolean(m.online)];})]);
    if(roster.dataset.members!==key){
      roster.dataset.members=key;
      roster.innerHTML=members.map(function(m){
        var user=low(m.username), own=user===mine, removable=mayRemove&&!own;
        var attrs=' data-user="'+esc(user)+'"';
        var opt=removable?'<button type="button" class="dmx-mem-remove" data-act="remove-open"'+attrs+' aria-label="Remove @'+esc(user)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10"/></svg><span aria-hidden="true">Remove</span></button>':"";
        return '<div class="dmx-mem-wrap"><div class="dmx-mem">'+av(m,28)+'<b>@'+esc(user)+'</b>'+(own?'<small class="dmx-set-you">You</small>':'<small class="dmx-set-status'+(m.online?' online':'')+'"><i aria-hidden="true"></i>'+(m.online?'Online':'Offline')+'</small>')+opt+'</div></div>';
      }).join("");
      setRemoveTarget(roster,roster.dataset.remove||"");
    }
  }
  function setRemoveTarget(roster,user) {
    var found=false;
    roster.querySelectorAll(".dmx-mem-remove").forEach(function(b){
      var expanded=b.dataset.user===user;
      if(expanded)found=true;
      b.dataset.act=expanded?"remove-now":"remove-open";
      b.setAttribute("aria-label",(expanded?"Remove @":"Show remove action for @")+b.dataset.user);
      b.disabled=!!roster.dataset.removing;
    });
    if(found)roster.dataset.remove=user;
    else delete roster.dataset.remove;
  }
  function outside(e) {
    var h=pane&&pane.querySelector(".dmx-head.open");
    if(!h)return;
    if(!h.contains(e.target))return closeDrop();
    var roster=h.querySelector(".dmx-mems");
    if(roster?.dataset.remove&&!roster.dataset.removing&&!e.target.closest(".dmx-mem-remove"))setRemoveTarget(roster,"");
  }
  function closeDrop() {
    var h = pane && pane.querySelector(".dmx-head.open");
    document.removeEventListener("pointerdown", outside, true);
    if (!h) return;
    h.classList.remove("open");
    h.querySelector(".dmx-drop").setAttribute("aria-hidden", "true");
    h.querySelector(".dmx-drop").inert=true;
    var edit=h.querySelector(".dmx-drop-in");if(edit)delete edit.dataset.group;
    h.querySelectorAll("[data-act=edit]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
  }
  function toggleDrop(t) {
    var h = pane.querySelector(".dmx-head");
    if (h.classList.contains("open")) return closeDrop();
    renderDrop(t);
    h.classList.add("open");
    h.querySelector(".dmx-drop").setAttribute("aria-hidden", "false");
    h.querySelector(".dmx-drop").inert=false;
    h.querySelectorAll("[data-act=edit]").forEach(function (b) { b.setAttribute("aria-expanded", "true"); });
    setTimeout(function () { document.addEventListener("pointerdown", outside, true); }, 0);
  }
  function onDropSubmit(e) {
    var f=e.target,kind=f.getAttribute("data-f"),t=thread(S.cur);
    if(!kind||!t||t.kind!=="group")return;
    e.preventDefault();if(f.dataset.working)return;
    var control=f.querySelector("button[type=submit]"), input=f.querySelector("input");
    if(kind==="add"&&input._dmxTakeUnique)input._dmxTakeUnique();
    var value=input.value.trim(), owner=low((me()||{}).username), id=t.id, payload, path, err;
    if(kind==="name") {
      if(!value||value===String(t.title||"").trim())return;
      payload={title:value};path="/title";err="Couldn’t rename the group";
    }else if(kind==="add"){
      var existing=new Set((t.members||[]).map(function(m){return low(m.username);}));
      var n=Array.from(new Set(names(value))).filter(function(u){return !existing.has(u);});
      if(!n.length)return toast("Enter a username that isn’t already in the group");
      payload={members:n};path="/members";err="Couldn’t add those people";
    }else return;
    f.dataset.working="1";control.disabled=true;f.setAttribute("aria-busy","true");
    api("/api/dms/"+encodeURIComponent(id)+path,payload).then(function(j){
      if(low((me()||{}).username)!==owner)return;
      if(!j||!j.ok||!j.thread)return toast((j&&j.error)||err);
      upsert(j.thread);if(S.cur!==id||!f.isConnected)return;
      if(kind==="name"){input.value=j.thread.title||value;renderHead();toast("Group renamed");}
      else{input.value="";input.oninput();renderHead();toast("People added");}
    }).catch(function(){if(S.cur===id&&low((me()||{}).username)===owner)toast(err);}).finally(function(){
      delete f.dataset.working;f.removeAttribute("aria-busy");if(input.isConnected)input.oninput();
    });
  }
  function toggleGroupNotifications(t,b) {
    if(typeof t.notificationsMuted!=="boolean")return;
    var owner=low((me()||{}).username), muted=!t.notificationsMuted;
    b.disabled=true;
    api("/api/dms/"+encodeURIComponent(t.id)+"/notifications",{muted:muted}).then(function(j){
      if(low((me()||{}).username)!==owner)return;
      if(!j?.ok||typeof j.notificationsMuted!=="boolean")throw Error("notification preference");
      var current=thread(t.id);
      if(!current)return;
      current.notificationsMuted=j.notificationsMuted;
      versions[t.id]=++revision;
      if(S.cur===t.id)renderDrop(current);
    }).catch(function(){
      if(S.cur===t.id&&low((me()||{}).username)===owner)toast("Couldn’t update notifications");
    }).finally(function(){b.disabled=false;});
  }
  function removeGroupMember(t,b) {
    var user=b.dataset.user, roster=b.closest(".dmx-mems"), owner=low((me()||{}).username);
    if(!user||user===owner||!others(t).some(function(m){return low(m.username)===user;}))return;
    if(roster.dataset.removing||roster.dataset.remove!==user)return;
    roster.dataset.removing=user;setRemoveTarget(roster,user);
    api("/api/dms/"+encodeURIComponent(t.id)+"/remove-member",{username:user}).then(function(j){
      if(low((me()||{}).username)!==owner)return;
      if(!j||!j.ok||!j.thread)return toast((j&&j.error)||"Couldn’t remove that member");
      setRemoveTarget(roster,"");
      upsert(j.thread);
      if(S.cur===t.id){
        renderHead();paintReceipts(t.id);
        pane.querySelector(".dmx-head.open [data-act=remove-open],.dmx-head.open #dmx-gadd")?.focus({preventScroll:true});
      }else if(!S.cur&&S.mode==="dms")renderInbox();
      paintPill();toast("@"+user+" removed");
    }).catch(function(){if(low((me()||{}).username)===owner)toast("Couldn’t remove that member");}).finally(function(){delete roster.dataset.removing;setRemoveTarget(roster,roster.dataset.remove||"");});
  }
  function forgetGroup(id, at, notice) {
    if(!id || !/^[a-z0-9-]{6,40}$/.test(id) || (thread(id)?.membersV||0)>at)return;
    if (warmHistory?.id === id) dropWarmThread();
    revoked.set(id,Math.max(at,revoked.get(id)??0)); versions[id]=++revision;
    unreadSnapshot.delete(id);
    S.threads=S.threads.filter(function(t){return t.id!==id;});
    delete S.calls[id];delete S.reads[id];delete S.readSent[id];
    clearTimeout(readTimers.get(id));readTimers.delete(id);
    if(S.call&&S.call.id===id)leaveCall(true);
    if(S.ring===id)hideRing();
    if(S.cur===id){setMode("dms");if(notice)toast(notice);}
    else if(S.mode==="dms"&&!S.cur&&pane)renderInbox();
    if(C().dmForget)C().dmForget(id);
    else chat?.querySelectorAll('.chat-msg[data-dm="'+id+'"]').forEach(function(node){node.remove();});
    paintPill();
  }
  function leaveGroup(t,b) {
    var owner=low((me()||{}).username);
    api("/api/dms/"+encodeURIComponent(t.id)+"/leave",{}).then(function(j){
      if(low((me()||{}).username)!==owner)return;
      if(!j||!j.ok)return toast((j&&j.error)||"Couldn’t leave the group");
      forgetGroup(t.id,revoked.get(t.id)??((t.membersV||0)+1));
    }).catch(function(){if(low((me()||{}).username)===owner)toast("Couldn’t leave the group");}).finally(function(){if(b.isConnected)b.disabled=false;});
  }

  /* ---------- voice calls (WebRTC mesh) ---------- */
  var callProblem = null;
  function clearCallProblem() { callProblem = null; }
  function reportCallProblem(id, message) {
    if (S.cur !== id || S.mode !== "dms") return toast(message);
    callProblem = { id: id, message: message };
    paintCall();
  }
  function callPresentation(c, participants) {
    if (!c.stream) return { state:"mic", label:"Allow microphone", detail:"Waiting for permission" };
    var paths=Object.keys(c.pcs || {}).map(function(u) {
      var pc=c.pcs[u];
      return pc.connectionState && pc.connectionState!=="new" ? pc.connectionState : pc.iceConnectionState || "new";
    });
    var connected=paths.some(function(s) { return s==="connected" || s==="completed"; });
    if (connected && !c.uiConnectedAt) c.uiConnectedAt=Date.now();
    if (c.reconnecting || (!connected && (c.connectedAt || c.uiConnectedAt || paths.indexOf("disconnected")>=0))) {
      if (paths.length && paths.every(function(s) { return s==="failed" || s==="closed"; }) && !c.reconnecting) return { state:"failed", label:"Audio couldn’t connect", detail:c.issue || "End the call and try again" };
      return { state:"reconnecting", label:"Reconnecting…", detail:"Trying to restore audio" };
    }
    if (connected) {
      if (c.audioBlocked) return { state:"waiting", label:"Audio playback blocked", detail:"Tap the speaker to enable" };
      var seconds=Math.max(0,Math.floor((Date.now()-(c.connectedAt || c.uiConnectedAt))/1000));
      var elapsed=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
      return { state:"live", label:"Voice call", detail:elapsed+(participants>2?" · "+participants+" in call":"") };
    }
    if (paths.length && paths.every(function(s) { return s==="failed" || s==="closed"; })) return { state:"failed", label:"Audio couldn’t connect", detail:c.issue || "End the call and try again" };
    if (c.issue) return { state:"failed", label:"Call connection issue", detail:c.issue };
    if (participants>1 || paths.length) return { state:"waiting", label:"Connecting audio…", detail:"Getting the call ready" };
    return { state:"waiting", label:"Calling…", detail:"Waiting for someone to join" };
  }
  function paintCall() {
    var bar = pane && pane.querySelector(".dmx-callbar"), c = S.call;
    if (!bar) return;
    if (!c || c.id !== S.cur) {
      var problem=callProblem && callProblem.id===S.cur ? callProblem.message : "";
      bar.hidden=!problem;
      if (bar.dataset.callView!=="problem" && problem) {
        bar.innerHTML='<span class="dmx-callface dmx-callface-symbol" aria-hidden="true">'+I.phone+'</span><span class="dmx-callbar-t"><b>Call unavailable</b><small role="status"></small></span><button type="button" class="dmx-ib dmx-ib-soft" data-act="dismiss-call-error" aria-label="Dismiss call message">'+I.x+'</button>';
      } else if (!problem && bar.dataset.callView!=="idle") bar.replaceChildren();
      bar.dataset.callView=problem?"problem":"idle";
      bar.dataset.callState=problem?"failed":"idle";
      if (problem) { var note=bar.querySelector("small"); if (note.textContent!==problem) note.textContent=problem; }
      renderHead();
      return;
    }
    var t=thread(c.id), roster=S.calls[c.id] || [], mine=low((me() || {}).username);
    var ppl=roster.filter(function(p) { return low(p.user)!==mine; }).map(function(p) { return memberOf(t,p.user); }).slice(0,2);
    bar.hidden=false;
    if (bar.dataset.callView!==c.id) {
      bar.dataset.callView=c.id;
      bar.innerHTML='<span class="dmx-callface" aria-hidden="true"></span><span class="dmx-callbar-t"><b role="status"></b><small class="dmx-timer"></small></span><button type="button" class="dmx-ib dmx-ib-soft" data-act="mute"></button><button type="button" class="dmx-ib dmx-ib-soft dmx-call-sound" data-act="deaf"></button><button type="button" class="dmx-ib dmx-end" data-act="end" aria-label="End call">'+I.phone+'</button>';
    }
    var face=bar.querySelector(".dmx-callface"), facesKey=ppl.map(avUrl).join("|");
    if (face.dataset.faces!==facesKey) {
      face.dataset.faces=facesKey;
      face.classList.toggle("dmx-callface-symbol",!ppl.length);
      face.innerHTML=ppl.length?ppl.map(function(m) { return av(m,26); }).join(""):I.phone;
    }
    function control(name,active,label,icon) {
      var button=bar.querySelector('[data-act="'+name+'"]'), pressed=String(!!active);
      if (button.getAttribute("aria-pressed")!==pressed) {
        button.setAttribute("aria-pressed",pressed);
        button.setAttribute("aria-label",label);
        button.classList.toggle("on",!!active);
        button.innerHTML=icon;
      }
    }
    control("mute",c.muted,"Mute microphone",c.muted?I.micoff:I.mic);
    var sound=bar.querySelector(".dmx-call-sound"), waiting=!!c.audioBlocked;
    if (waiting) {
      if (sound.dataset.act!=="resume-audio") {
        sound.dataset.act="resume-audio";
        sound.removeAttribute("aria-pressed");
        sound.setAttribute("aria-label","Enable call audio");
        sound.classList.add("on");
        sound.innerHTML=I.spk;
      }
    } else {
      sound.dataset.act="deaf";
      control("deaf",c.deaf,"Turn call sound off",c.deaf?I.deaf:I.spk);
    }
    tick(); renderHead(); paintSpeaking();
  }
  function tick() {
    var bar=pane && pane.querySelector(".dmx-callbar"), c=S.call;
    if (!bar || !c || bar.hidden || bar.dataset.callView!==c.id) return;
    var status=callPresentation(c,(S.calls[c.id] || []).length), label=bar.querySelector(".dmx-callbar-t b"), detail=bar.querySelector(".dmx-timer");
    if (bar.dataset.callState!==status.state) bar.dataset.callState=status.state;
    if (label && label.textContent!==status.label) label.textContent=status.label;
    if (detail && detail.textContent!==status.detail) detail.textContent=status.detail;
  }
  function paintSpeaking() {
    document.querySelectorAll(".dmx-av[data-u]").forEach(function (i) { i.classList.toggle("dmx-spk", !!S.speaking[i.getAttribute("data-u")]); });
  }
  function callIce(id) {
    if(!C().api)return Promise.resolve(ICE);
    var ctrl=window.AbortController?new AbortController():null;
    var timer;
    return Promise.race([
      C().api("/api/dms/"+encodeURIComponent(id)+"/ice",ctrl?{signal:ctrl.signal}:{}).then(function(r){
        var relays=r&&r.ok&&Array.isArray(r.iceServers)?r.iceServers.filter(function(node){
          return node&&typeof node.username==="string"&&typeof node.credential==="string"&&
            (Array.isArray(node.urls)?node.urls:[node.urls]).some(function(url){return /^turns?:/.test(url||"");});
        }).slice(0,4):[];
        return relays.length?ICE.concat(relays):ICE;
      }).catch(function(){return ICE;}),
      new Promise(function(resolve){timer=setTimeout(function(){ctrl&&ctrl.abort();resolve(ICE);},2200);})
    ]).finally(function(){clearTimeout(timer);});
  }
  function navigateCall(id) {
    if(!/^#(?:chat|journal)(?:$|[/?])/.test(location.hash))location.hash="#journal";
    if(S.mode!=="dms"||S.cur!==id)setMode("dms",id);
  }
  function signalJoin(c) {
    if(!c||S.call!==c||!c.stream||!c.prepared)return;
    c.reconnecting=!send({t:"dm_call_join",threadId:c.id});
    paintCall();
  }
  function joinCall(id) {
    if(S.call){if(S.call.id===id)return;leaveCall();}
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.RTCPeerConnection)return toast("Voice calls aren’t supported in this browser.");
    var mine=low(me()?.username);if(!mine||!id)return;
    hideRing();clearCallProblem();
    var c=S.call={id:id,mine:mine,pcs:Object.create(null),audio:Object.create(null),an:Object.create(null),earlyIce:Object.create(null),
      blocked:new Set(),muted:false,deaf:false,start:Date.now(),connectedAt:0,stream:null,iceServers:ICE,reconnecting:false,issue:""};
    navigateCall(id);paintCall();
    try{primeCallAudio();}catch(_){}
    // Ask for the microphone directly in the tap gesture, not after a network request.
    var microphone;
    try{microphone=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});}
    catch(e){microphone=Promise.reject(e);}
    var acquired=Promise.resolve(microphone).then(function(stream){
      if(S.call!==c||low(me()?.username)!==mine){stream.getTracks().forEach(function(t){t.stop();});return null;}
      c.stream=stream;watch(mine,stream);paintCall();return stream;
    });
    Promise.all([acquired,callIce(id)]).then(function(result){
      if(S.call!==c||!result[0])return;
      c.iceServers=result[1];c.prepared=true;c.timer=setInterval(tick,1000);signalJoin(c);
      if(c.reconnecting)c.joinTimeout=setTimeout(function(){
        if(S.call===c&&c.reconnecting&&!c.connectedAt){leaveCall(true);callProblem(id,"Chat couldn’t reconnect. Try calling again.");}
      },15000);
    }).catch(function(e){
      if(S.call!==c)return;
      leaveCall(true);
      callProblem(id,e?.name==="NotAllowedError"?"Microphone access is off. Allow it in your browser or iPhone Settings.":"Couldn’t reach your microphone. Try again.");
    });
  }
  function callProblem(id, message) {
    if(typeof reportCallProblem==="function")reportCallProblem(id,message);else toast(message);
  }
  function primeCallAudio() {
    var A=window.AudioContext||window.webkitAudioContext;
    if(A&&!actx)actx=new A();
    if(actx&&actx.state==="suspended")actx.resume().catch(function(){});
  }
  function playPeer(c,u) {
    var a=c.audio[u];if(!a||c.deaf)return Promise.resolve();
    return a.play().then(function(){c.blocked.delete(u);},function(e){
      if(S.call===c&&c.audio[u]===a&&e?.name==="NotAllowedError")c.blocked.add(u);
    }).finally(function(){if(S.call===c){c.audioBlocked=c.blocked.size>0;paintCall();}});
  }
  function resumeCallAudio() {
    var c=S.call;if(!c)return;
    try{primeCallAudio();}catch(_){}
    Object.keys(c.audio).forEach(function(u){playPeer(c,u);});
  }
  function leaveCall(silent) {
    var c = S.call;
    if (!c) return;
    S.call = null;
    silent || send({ t: "dm_call_leave", threadId: c.id });
    Object.keys(c.pcs).forEach(function (u) { dropPeer(c, u); });
    c.stream && c.stream.getTracks().forEach(function (t) { t.stop(); });
    clearInterval(c.timer);clearTimeout(c.joinTimeout);
    Object.keys(c.an).forEach(function(u){unwatch(c,u);});
    clearInterval(loopId);loopId=0;
    if(actx){actx.close().catch(function(){});actx=null;}
    S.speaking = Object.create(null);
    paintCall();
  }
  function unwatch(c,u){var a=c.an[u];if(!a)return;try{a.src.disconnect();a.an.disconnect();}catch(e){}delete c.an[u];}
  function dropPeer(c, u) {
    unwatch(c,u);
    try { c.pcs[u] && c.pcs[u].close(); } catch (e) {}
    var peerState=c.pcs[u];if(peerState){clearTimeout(peerState._retry);clearTimeout(peerState._deadline);}
    delete c.pcs[u];delete c.earlyIce[u];c.blocked.delete(u);c.audioBlocked=c.blocked.size>0;
    c.audio[u] && c.audio[u].remove();
    delete c.audio[u];
    delete S.speaking[u];
  }
  function peerWork(c,u,pc,fn) {
    pc._tail=(pc._tail||Promise.resolve()).then(function(){
      if(S.call===c&&c.pcs[u]===pc&&pc.signalingState!=="closed")return fn();
    }).catch(function(){
      if(S.call===c&&c.pcs[u]===pc){c.issue="Connection interrupted";paintCall();}
    });
    return pc._tail;
  }
  function sendSDP(c,u,pc) {
    return pc.localDescription&&send({t:"dm_call_signal",threadId:c.id,to:u,signal:{
      type:pc.localDescription.type,sdp:pc.localDescription.sdp
    }});
  }
  function offerPeer(c,u,pc,restart) {
    return peerWork(c,u,pc,async function(){
      if(pc.signalingState!=="stable")return;
      var offer=await pc.createOffer(restart?{iceRestart:true}:undefined);
      await pc.setLocalDescription(offer);
      if(!sendSDP(c,u,pc)&&S.call===c){c.reconnecting=true;paintCall();}
    });
  }
  function drainIce(c,u,pc) {
    var list=c.earlyIce[u]||[];
    delete c.earlyIce[u];
    return list.reduce(function(p,candidate){return p.then(function(){return pc.addIceCandidate(candidate).catch(function(){});});},Promise.resolve());
  }
  function peer(c, u, initiator) {
    if(!u||u===c.mine||!c.stream)return null;
    if (c.pcs[u]) return c.pcs[u];
    var pc = new RTCPeerConnection({ iceServers: c.iceServers || ICE });
    c.pcs[u] = pc;
    c.hadPeer=true;
    c.stream.getAudioTracks().forEach(function (t) { pc.addTrack(t, c.stream); });
    pc.onicecandidate = function (e) {
      if(S.call!==c||c.pcs[u]!==pc||!e.candidate)return;
      send({t:"dm_call_signal",threadId:c.id,to:u,signal:{type:"ice",candidate:e.candidate.toJSON?e.candidate.toJSON():e.candidate}});
    };
    pc.ontrack = function (e) {
      if(S.call!==c||c.pcs[u]!==pc||e.track.kind!=="audio")return;
      var a = c.audio[u];
      if (!a) { a=c.audio[u]=document.createElement("audio");a.autoplay=true;a.playsInline=true;a.setAttribute("playsinline","");a.className="dmx-audio";document.body.appendChild(a); }
      var stream=(e.streams&&e.streams[0])||new MediaStream([e.track]);
      a.srcObject=stream;a.muted=c.deaf;
      playPeer(c,u);watch(u,stream);paintCall();
    };
    function connectionState() {
      if(S.call!==c||c.pcs[u]!==pc)return;
      var state=pc.connectionState;
      if(!state||state==="new"||state==="connecting")state=pc.iceConnectionState||state;
      if(state==="connected"||state==="completed"){
        clearTimeout(pc._retry);clearTimeout(pc._deadline);pc._retry=pc._deadline=0;c.issue="";c.reconnecting=false;
        if(!c.connectedAt)c.connectedAt=Date.now();
      }else if(state==="disconnected"||state==="failed"){
        c.reconnecting=true;
        if(!pc._retried&&!pc._retry&&c.mine<u){
          pc._retry=setTimeout(function(){
            pc._retry=0;
            if(S.call!==c||c.pcs[u]!==pc||pc.connectionState==="connected")return;
            pc._retried=true;offerPeer(c,u,pc,true);
          },state==="failed"?200:2400);
        }
        if(state==="failed")c.issue="Couldn’t connect to "+u;
      }
      paintCall();
    }
    pc.onconnectionstatechange=pc.oniceconnectionstatechange=connectionState;
    pc._deadline=setTimeout(function(){
      if(S.call!==c||c.pcs[u]!==pc||pc.connectionState==="connected"||pc.iceConnectionState==="connected"||pc.iceConnectionState==="completed")return;
      if(Object.values(c.pcs).some(function(p){return p.connectionState==="connected";}))return;
      dropPeer(c,u);c.reconnecting=false;c.connectedAt=0;c.uiConnectedAt=0;
      c.issue=c.iceServers.length===ICE.length?"No audio connection. Try another network.":"Couldn’t connect audio. Try calling again.";
      paintCall();
    },18000);
    if(initiator)offerPeer(c,u,pc,false);
    return pc;
  }
  function onSignal(d) {
    var c=S.call;
    if(!c||c.id!==d.threadId||!d.signal)return;
    var u=low(d.from),sig=d.signal,pc=c.pcs[u];
    if(!u||u===c.mine)return;
    if(sig.type==="ice"&&sig.candidate){
      if(!pc||!pc.remoteDescription){
        var list=c.earlyIce[u]||(c.earlyIce[u]=[]);
        if(list.length<64)list.push(sig.candidate);
        return;
      }
      return peerWork(c,u,pc,function(){return pc.addIceCandidate(sig.candidate);});
    }
    if(sig.type==="offer"){
      pc=peer(c,u,false);if(!pc)return;
      return peerWork(c,u,pc,async function(){
        if(pc.signalingState==="have-local-offer"){
          if(c.mine<u)return; // stable tie-break if both peers made a simultaneous offer
          await pc.setLocalDescription({type:"rollback"});
        }
        await pc.setRemoteDescription({type:"offer",sdp:sig.sdp});
        await drainIce(c,u,pc);
        await pc.setLocalDescription(await pc.createAnswer());
        sendSDP(c,u,pc);
      });
    }
    if(sig.type==="answer"&&pc)return peerWork(c,u,pc,async function(){
      if(pc.signalingState!=="have-local-offer")return;
      await pc.setRemoteDescription({type:"answer",sdp:sig.sdp});
      await drainIce(c,u,pc);
    });
  }
  var actx = null, loopId = 0;
  function watch(u, stream) {
    var c = S.call;
    if (!c) return;
    try {
      unwatch(c,u);
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      actx.state === "suspended" && actx.resume().catch(function(){});
      var src = actx.createMediaStreamSource(stream), an = actx.createAnalyser();
      an.fftSize = 512; src.connect(an);
      c.an[u] = { src: src, an: an, buf: new Uint8Array(an.fftSize) };
      loopId || (loopId = setInterval(speakLoop, 160));
    } catch (e) {}
  }
  function speakLoop() {
    var c = S.call;
    if (!c) { clearInterval(loopId); loopId = 0; return; }
    var ch = false, mine = low((me() || {}).username);
    Object.keys(c.an).forEach(function (u) {
      var x = c.an[u]; x.an.getByteTimeDomainData(x.buf);
      var sum = 0; for (var i = 0; i < x.buf.length; i++) { var v = (x.buf[i] - 128) / 128; sum += v * v; }
      var on = Math.sqrt(sum / x.buf.length) > 0.04 && !(u === mine && c.muted);
      if (!!S.speaking[u] !== on) { S.speaking[u] = on; ch = true; u === mine && send({ t: "dm_call_speaking", threadId: c.id, speaking: on }); }
    });
    if (ch) paintSpeaking();
  }
  function setMute(v) { var c = S.call; if (!c) return; c.muted = v; c.stream && c.stream.getAudioTracks().forEach(function (t) { t.enabled = !v; }); send({ t: "dm_call_mute", threadId: c.id, muted: v }); paintCall(); }
  function setDeaf(v) { var c = S.call; if (!c) return; c.deaf = v; Object.keys(c.audio).forEach(function (u) { c.audio[u].muted = v; }); paintCall(); }
  function showRing(d) {
    if (S.call) return;
    var t = thread(d.threadId);
    S.ring = d.threadId;
    hideRing(true);
    ringBar = document.createElement("div");
    ringBar.className = "dmx-ring";
    ringBar.setAttribute("role","group");
    ringBar.setAttribute("aria-label","Incoming voice call");
    ringBar.innerHTML = av(t ? memberOf(t, d.from) : { username: d.from }, 33) + '<span role="alert"><b>' + esc(d.from) + '</b><small>' + esc(t && t.kind === "group" ? "Incoming call · " + title(t) : "Incoming voice call") + '</small></span><button type="button" class="dmx-ib dmx-end" data-r="no" aria-label="Decline call">' + I.phone + '</button><button type="button" class="dmx-ib dmx-go" data-r="yes" aria-label="Answer call">' + I.phone + "</button>";
    document.body.appendChild(ringBar);
    ringBar.addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (!b) return; var id = S.ring; hideRing(); if (b.getAttribute("data-r") === "yes" && id) joinCall(id); });
    setTimeout(function () { S.ring === d.threadId && hideRing(); }, 45e3);
  }
  function hideRing(keep) { ringBar && ringBar.remove(); ringBar = null; keep || (S.ring = null); }

  /* ---------- live events from the chat socket ---------- */
  document.addEventListener("mp-dm", function (ev) {
    var d = ev.detail || {};
    if (d.t === "dm_msg" && d.m && !revoked.has(d.threadId)) {
      var owner=low((me()||{}).username);
      if(!owner)return;
      if(thread(d.threadId))addMsg(d.threadId,d.m);
      else load().then(function(){if(low((me()||{}).username)===owner)addMsg(d.threadId,d.m);});
    }
    else if (d.t === "dm_read" && d.user && d.threadId) {
      var t = thread(d.threadId);
      if (t && t.kind === "group" && others(t).some(function(member) { return low(member.username) === low(d.user); })) {
        mergeReceipts(d.threadId, { [low(d.user)]: d.seenThrough });
        if (S.cur === d.threadId) scheduleLivePaint();
      }
    }
    else if (d.t === "dm_removed" && Number.isSafeInteger(d.membersV)) { forgetGroup(d.threadId,d.membersV,d.left?"":"You were removed from this group"); }
    else if (d.t === "dm_thread" && d.thread && !staleMembership(d.thread)) { noteUnreadSnapshot(d.thread); upsert(keepNewerPreview(d.thread,thread(d.thread.id))); S.calls[d.thread.id] = d.thread.call || []; paintPill(); S.mode === "dms" && !S.cur && renderInbox(); if (S.cur === d.thread.id) { renderHead(); paintReceipts(d.thread.id); } }
    else if (d.t === "dm_call_ring") showRing(d);
    else if (d.t === "dm_call_state") {
      S.calls[d.threadId] = d.participants || [];
      var c = S.call, here = (d.participants || []).map(function (p) { return low(p.user); });
      if(c&&c.id===d.threadId){
        var reconnect=low(d.reconnected);
        Object.keys(c.pcs).forEach(function(u){if(here.indexOf(u)<0||(reconnect===u&&u!==c.mine))dropPeer(c,u);});
        if(here.includes(c.mine)){clearTimeout(c.joinTimeout);c.reconnecting=false;}
      }
      if (!here.length && S.ring === d.threadId) hideRing();
      S.cur === d.threadId && paintCall();
      S.mode === "dms" && !S.cur && renderInbox();
    }
    else if (d.t === "dm_call_peers" && S.call && S.call.id === d.threadId) {
      var active=S.call;
      if(d.resetPeers){Object.keys(active.pcs).forEach(function(u){dropPeer(active,u);});active.earlyIce=Object.create(null);}
      (d.peers||[]).forEach(function(u){peer(active,low(u),true);});
    }
    else if (d.t === "dm_call_signal") onSignal(d);
    else if (d.t === "dm_call_speaking" && S.call && S.call.id === d.threadId) { S.speaking[low(d.user)] = !!d.speaking; paintSpeaking(); }
  });
  function catchUpDM(){if(S.cur)syncThread(S.cur,false);}
  document.addEventListener("mp-live-connected", function () {
    mount();load();catchUpDM();
    var c=S.call;if(c&&c.prepared){Object.keys(c.pcs).forEach(function(u){dropPeer(c,u);});c.earlyIce=Object.create(null);signalJoin(c);}
  });
  window.addEventListener("online", catchUpDM);
  // iOS can leave the socket open on paper after suspending the Home Screen app.
  // Catch up while this conversation is actually on screen, without reopening it.
  setInterval(function(){if(Date.now()-lastHistorySync>=14e3)catchUpDM();},15e3);
  window.addEventListener("pagehide", function () { dropWarmThread(); S.call && leaveCall(); });

  /* ---------- boot + /?dm=<id> deep link (push notifications open here) ---------- */
  var want = null;
  try { want = new URLSearchParams(location.search).get("dm"); } catch (e) {}
  var tries = 0, boot = setInterval(function () {
    tries++;
    if (mount() && me()) {
      clearInterval(boot);
      paintPill();
      if (S.mode === "dms" && !S.cur) renderInbox();
      load().then(function () {
        if (want && /^[a-z0-9-]{6,40}$/.test(want)) {
          try { history.replaceState(null, "", location.pathname + (location.hash || "#journal")); } catch (e) {}
          setMode("dms", want);
        }
      });
    } else if (tries > 60) clearInterval(boot);
  }, 500);
  document.addEventListener("visibilitychange",function(){if(!document.hidden){catchUpDM();if(globeVisible())markGlobeRead();}});
  document.addEventListener("mp-chat-history-ready",function(){
    if (S.mode === "room" && chatSkeleton) finishChatSkeleton();
  });
  window.addEventListener("scroll",function(){if(S.cur)markRead(S.cur);},{passive:true});
  document.addEventListener("mp-dismiss-menu",closeDrop);
  window.MPDM = { dismiss:closeDrop, isRevoked:function(id){return revoked.has(id);}, open: setMode, start: start, call: joinCall, leave: leaveCall, state: S, target: function () { return S.mode === "dms" && S.cur ? S.cur : null; }, dmUser: function (u) { return start([u]); } };
  mount();
  document.addEventListener("mp-auth", function () {
    if (!mount()) return;
    paintPill();
    if (me() && S.mode === "dms" && !S.cur) {
      renderInbox();
      load();
    }
  });
})();
