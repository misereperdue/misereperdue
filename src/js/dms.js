/* DMs + group DMs + voice calls (dc t779u, Option 1 picked t780u).
   Globe · DMs pill at the top of Chat, a quick menu when you tap someone in Chat, a DMs inbox, 1:1 and group
   threads, and WebRTC voice calls (full mesh) signalled over the chat socket. Talks to /api/dms on the Worker. */
(function () {
  "use strict";
  if (window.MPDM) return;
  var API = "https://api.misereperdue.com";
  var ICE = [{ urls: "stun:stun.cloudflare.com:3478" }, { urls: "stun:stun.l.google.com:19302" }];
  var S = { mode: "room", threads: [], cur: null, msgs: {}, call: null, ring: null, calls: {}, speaking: {}, muted: {} };
  var chat, pill, pane, menu, ringBar;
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
    phoneF: '<svg viewBox="0 0 24 24" class="dmx-fill"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 5.5V19"/><path d="M18 11C18 11 13.6 5 12 5S6 11 6 11"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  function avUrl(m) { return m && m.hasAvatarImg ? API + "/api/avatarimg/" + encodeURIComponent(m.username) + "?v=" + (parseInt(m.avatarV, 10) || 0) : "img/default-avatar.jpg"; }
  function memberOf(t, u) { u = low(u); return (t && t.members || []).filter(function (m) { return low(m.username) === u; })[0] || { username: u }; }
  function av(m, size, extra) { return '<img class="dmx-av' + (extra ? " " + extra : "") + '" data-u="' + esc(low(m.username)) + '" alt="" src="' + esc(avUrl(m)) + '" style="width:' + size + "px;height:" + size + 'px" decoding="async">'; }
  function others(t) { var u = low((me() || {}).username); return (t.members || []).filter(function (m) { return low(m.username) !== u; }); }
  function title(t) { if (t.title) return t.title; var o = others(t).map(function (m) { return m.username; }); if (!o.length) return "just you"; if (o.length === 1) return o[0]; return o.slice(0, -1).join(", ") + " & " + o[o.length - 1]; }
  function stack(t, size) { return '<span class="dmx-stack">' + others(t).slice(0, 3).map(function (m) { return av(m, size); }).join("") + "</span>"; }
  function unread() { return S.threads.reduce(function (a, t) { return a + (t.unread || 0); }, 0); }
  function thread(id) { return S.threads.filter(function (t) { return t.id === id; })[0] || null; }
  function upsert(t) { var i = S.threads.findIndex(function (x) { return x.id === t.id; }); i >= 0 ? (S.threads[i] = t) : S.threads.unshift(t); S.threads.sort(function (a, b) { return (b.lastTs || 0) - (a.lastTs || 0); }); }

  /* ---------- shell ---------- */
  function mount() {
    chat = document.getElementById("chat");
    if (!chat || pill) return !!pill;
    pill = document.createElement("div");
    pill.className = "dmx-pill";
    pill.innerHTML = '<button type="button" data-m="room">' + I.globe + '<span>Globe</span></button><button type="button" data-m="dms">' + I.msg + '<span>DMs</span><b class="dmx-badge" hidden></b></button>';
    pane = document.createElement("div");
    pane.className = "dmx-pane";
    chat.appendChild(pill);
    chat.appendChild(pane);
    pill.addEventListener("click", function (e) { var b = e.target.closest("button[data-m]"); b && setMode(b.getAttribute("data-m")); });
    ["click", "contextmenu", "touchstart", "pointerdown", "dblclick"].forEach(function (ev) { pane.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: ev === "touchstart" }); });
    pane.addEventListener("click", onPaneClick);
    pane.addEventListener("submit", onSubmit);
    return true;
  }
  function paintPill() {
    if (!pill) return;
    var on = !!me();
    pill.hidden = !on;
    pill.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-m") === S.mode); });
    var n = unread(), b = pill.querySelector(".dmx-badge");
    b.hidden = !n; b.textContent = n > 99 ? "99+" : String(n);
  }
  function setMode(m, id) {
    if (!mount()) return;
    S.mode = m === "dms" ? "dms" : "room";
    chat.classList.toggle("dmx-on", S.mode === "dms");
    if (S.mode === "room") { S.cur = null; pane.innerHTML = ""; paintPill(); try { C().scrollToLatest && C().scrollToLatest(); } catch (e) {} return; }
    if (id) return openThread(id);
    S.cur = null;
    renderInbox();
    load();
  }
  function load() {
    if (!me()) return Promise.resolve();
    return api("/api/dms").then(function (j) {
      if (j && j.ok && Array.isArray(j.threads)) { S.threads = j.threads; j.threads.forEach(function (t) { S.calls[t.id] = t.call || []; }); }
      paintPill();
      if (S.mode === "dms" && !S.cur) renderInbox();
      if (S.cur) renderHead();
    }).catch(function () {});
  }

  /* ---------- inbox ---------- */
  function renderInbox() {
    var rows = S.threads.map(function (t) {
      var call = (S.calls[t.id] || []).length, last = t.last ? (t.kind === "group" ? t.last.user + ": " : "") + t.last.text : "say hi";
      var a = others(t).length > 1 ? '<span class="dmx-duo">' + others(t).slice(0, 2).map(function (m) { return av(m, 34); }).join("") + "</span>" : av(others(t)[0] || { username: "?" }, 50);
      return '<button type="button" class="dmx-row" data-open="' + esc(t.id) + '">' + a + '<span class="dmx-row-m"><b>' + esc(title(t)) + "</b><small>" + esc(last) + '</small></span><span class="dmx-row-r"><small>' + esc(t.last ? ago(t.last.ts) : "") + "</small>" + (call ? '<i class="dmx-oncall">' + I.phoneF + "on call</i>" : t.unread ? '<i class="dmx-badge">' + t.unread + "</i>" : "") + "</span></button>";
    }).join("");
    pane.innerHTML = '<div class="dmx-inbox"><div class="dmx-inbox-h"><b>Messages</b><button type="button" class="dmx-new" data-act="new">' + I.plus + "New</button></div>" + (rows || '<p class="dmx-empty">No DMs yet. Tap someone in Globe chat or hit New.</p>') + "</div>";
    paintPill();
  }

  /* ---------- new chat sheet ---------- */
  function newSheet(prefill, group) {
    closeMenu();
    var w = document.createElement("div");
    w.className = "dmx-scrim";
    w.innerHTML = '<form class="dmx-sheet" data-form="new"><div class="dmx-sheet-h"><b>' + (group ? "New group" : "New message") + '</b><button type="button" class="dmx-ib dmx-ib-soft" data-act="cancel" aria-label="Close">' + I.x + '</button></div><label>To<input name="to" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="usernames, comma separated" value="' + esc(prefill || "") + '"></label><label>Group name (optional)<input name="title" maxlength="40" autocomplete="off" placeholder="boutique"></label><div class="dmx-sheet-b"><button type="button" data-act="cancel">Cancel</button><button type="submit" class="on">' + I.msg + 'Start</button></div></form>';
    document.body.appendChild(w);
    w.addEventListener("click", function (e) { if (e.target === w || e.target.closest("[data-act=cancel]")) w.remove(); });
    w.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, names = f.to.value.split(/[\s,]+/).map(function (s) { return s.replace(/^@/, "").toLowerCase(); }).filter(Boolean);
      if (!names.length) return toast("Add someone to message");
      start(names, f.title.value.trim()).then(function (ok) { ok && w.remove(); });
    });
    setTimeout(function () { var i = w.querySelector("input"); i && i.focus(); }, 50);
  }
  function start(names, ttl, thenCall) {
    return api("/api/dms", { members: names, title: ttl || undefined }).then(function (j) {
      if (!j || !j.ok) { toast((j && j.error) || "Couldn't start that DM"); return false; }
      upsert(j.thread);
      setMode("dms", j.thread.id);
      if (thenCall) joinCall(j.thread.id);
      return true;
    }).catch(function () { toast("Couldn't start that DM"); return false; });
  }

  /* ---------- thread ---------- */
  function openThread(id) {
    S.cur = id;
    var t = thread(id);
    pane.innerHTML = '<div class="dmx-head"></div><div class="dmx-callbar" hidden></div><div class="dmx-msgs" aria-live="polite"></div><div class="chat-inputrow dmx-inrow"><form class="chat-inputbar" data-form="send"><input type="text" maxlength="500" autocomplete="off" aria-label="Message" placeholder="Message"><button type="submit" class="chat-send" aria-label="Send">' + I.send + "</button></form></div>";
    renderHead();
    renderMsgs();
    paintCall();
    api("/api/dms/" + encodeURIComponent(id) + "/messages").then(function (j) {
      if (!j || !j.ok) { toast("That DM isn't available"); return setMode("dms"); }
      upsert(j.thread); S.calls[id] = j.thread.call || []; S.msgs[id] = j.messages || [];
      if (S.cur !== id) return;
      renderHead(); renderMsgs(); paintCall(); markRead(id);
    }).catch(function () {});
    if (!t) load();
    window.scrollTo(0, document.documentElement.scrollHeight);
  }
  function renderHead() {
    var t = thread(S.cur), h = pane && pane.querySelector(".dmx-head");
    if (!t || !h) return;
    var inCall = S.call && S.call.id === t.id, n = (S.calls[t.id] || []).length;
    var on = others(t).filter(function (m) { return m.online; }).length;
    var sub = n ? n + " on call" : t.kind === "group" ? t.members.length + " members · " + on + " online" : on ? "online" : "#" + (memberOf(t, (others(t)[0] || {}).username).numId != null ? memberOf(t, others(t)[0].username).numId : "");
    h.innerHTML = '<button type="button" class="dmx-ib" data-act="back" aria-label="Back to DMs">' + I.back + "</button>" + (t.kind === "group" ? '<button type="button" class="dmx-head-id" data-act="edit" aria-label="Edit group">' : '<span class="dmx-head-id">') + stack(t, 32) + '<span class="dmx-head-t"><b>' + esc(title(t)) + "</b><small>" + esc(sub) + "</small></span>" + (t.kind === "group" ? "</button>" : "</span>") + (t.kind === "group" ? '<button type="button" class="dmx-ib dmx-ib-soft" data-act="edit" aria-label="Edit group">' + I.pen + "</button>" : "") + '<button type="button" class="dmx-ib dmx-call ' + (inCall || n ? "live" : "") + '" data-act="call" aria-label="' + (inCall ? "On call" : n ? "Join call" : "Start voice call") + '">' + I.phoneF + "</button>";
    var inp = pane.querySelector(".dmx-inrow input"); inp && (inp.placeholder = "Message " + title(t));
  }
  function msgHTML(t, m) {
    var mine = low(m.user) === low((me() || {}).username), a = '<span class="chat-avatar-wrap">' + av(memberOf(t, m.user), 36) + "</span>";
    return '<div class="chat-msg' + (mine ? " mine" : "") + '" data-dmu="' + esc(low(m.user)) + '">' + (mine ? "" : a) + '<div class="chat-msg-main' + (mine ? " is-mine" : "") + '"><div class="chat-msg-head"><strong>' + esc(m.user) + '</strong><span class="chat-time">' + esc(ago(m.ts)) + '</span></div><div class="chat-bubble"><div class="chat-text">' + esc(m.text) + "</div></div></div>" + (mine ? a : "") + "</div>";
  }
  function renderMsgs() {
    var t = thread(S.cur), box = pane && pane.querySelector(".dmx-msgs");
    if (!box) return;
    var list = S.msgs[S.cur] || [];
    box.innerHTML = list.length && t ? list.map(function (m) { return msgHTML(t, m); }).join("") : '<p class="dmx-empty">' + (t ? "This is the start of your DM with " + esc(title(t)) + "." : "Loading…") + "</p>";
    paintSpeaking();
    window.scrollTo(0, document.documentElement.scrollHeight);
  }
  function markRead(id) { var t = thread(id); t && (t.unread = 0); paintPill(); api("/api/dms/" + encodeURIComponent(id) + "/read", {}).catch(function () {}); }
  function onSubmit(e) {
    var f = e.target;
    if (f.getAttribute("data-form") !== "send") return;
    e.preventDefault();
    var inp = f.querySelector("input"), text = inp.value.trim(), id = S.cur;
    if (!text || !id) return;
    inp.value = "";
    api("/api/dms/" + encodeURIComponent(id) + "/messages", { text: text }).then(function (j) {
      if (!j || !j.ok) { toast((j && j.error) || "Couldn't send"); inp.value = inp.value || text; return; }
      addMsg(id, j.message);
    }).catch(function () { toast("Couldn't send. Try again."); inp.value = inp.value || text; });
  }
  function addMsg(id, m) {
    var list = S.msgs[id] || (S.msgs[id] = []);
    if (list.some(function (x) { return x.id === m.id; })) return;
    list.push(m);
    var t = thread(id);
    if (t) { t.last = { user: m.user, text: m.text, ts: m.ts }; t.lastTs = m.ts; }
    if (S.cur === id) { renderMsgs(); low(m.user) !== low((me() || {}).username) && markRead(id); }
    else if (t && low(m.user) !== low((me() || {}).username)) { t.unread = (t.unread || 0) + 1; }
    if (t) upsert(t);
    paintPill();
    if (S.mode === "dms" && !S.cur) renderInbox();
  }
  function onPaneClick(e) {
    var o = e.target.closest("[data-open]");
    if (o) return openThread(o.getAttribute("data-open"));
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var a = b.getAttribute("data-act"), t = thread(S.cur);
    if (a === "new") return newSheet("", false);
    if (a === "back") return setMode("dms");
    if (a === "edit" && t) return editSheet(t);
    if (a === "call" && t) return S.call && S.call.id === t.id ? null : joinCall(t.id);
    if (a === "mute") return setMute(!S.call.muted);
    if (a === "deaf") return setDeaf(!S.call.deaf);
    if (a === "end") return leaveCall();
  }
  function sheetWrap(html) {
    closeMenu();
    var w = document.createElement("div");
    w.className = "dmx-scrim";
    w.innerHTML = html;
    document.body.appendChild(w);
    w.addEventListener("click", function (e) { if (e.target === w || e.target.closest("[data-act=cancel]")) w.remove(); });
    return w;
  }
  function names(v) { return String(v || "").split(/[\s,]+/).map(function (s) { return s.replace(/^@/, "").toLowerCase(); }).filter(Boolean); }
  /* Edit group (dc t781u): rename, see members, add people, leave. */
  function editSheet(t) {
    var mine = low((me() || {}).username);
    var rows = (t.members || []).map(function (m) { return '<div class="dmx-mem">' + av(m, 36) + "<b>" + esc(m.username) + "</b><small>" + (low(m.username) === mine ? "you" : m.online ? "online" : "") + "</small></div>"; }).join("");
    var w = sheetWrap('<div class="dmx-sheet"><div class="dmx-sheet-h"><b>Edit group</b><button type="button" class="dmx-ib dmx-ib-soft" data-act="cancel" aria-label="Close">' + I.x + '</button></div><form class="dmx-field" data-f="name"><label for="dmx-gname">Group name</label><div class="dmx-inline"><input id="dmx-gname" name="title" maxlength="40" autocomplete="off" placeholder="' + esc(title(t)) + '" value="' + esc(t.title || "") + '"><button type="submit" class="on">Save</button></div></form><div class="dmx-field"><label>' + t.members.length + ' members</label><div class="dmx-mems">' + rows + '</div></div><form class="dmx-field" data-f="add"><label for="dmx-gadd">Add people</label><div class="dmx-inline"><input id="dmx-gadd" name="who" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="usernames"><button type="submit">' + I.addp + 'Add</button></div></form><button type="button" class="dmx-leave" data-act="leave">Leave group</button></div>');
    w.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, kind = f.getAttribute("data-f");
      if (kind === "name") {
        api("/api/dms/" + encodeURIComponent(t.id) + "/title", { title: f.title.value.trim() }).then(function (j) {
          if (!j || !j.ok) return toast((j && j.error) || "Couldn't rename");
          upsert(j.thread); renderHead(); w.remove(); toast("Group renamed");
        }).catch(function () { toast("Couldn't rename"); });
      } else if (kind === "add") {
        var n = names(f.who.value);
        if (!n.length) return toast("Type a username to add");
        api("/api/dms/" + encodeURIComponent(t.id) + "/members", { members: n }).then(function (j) {
          if (!j || !j.ok) return toast((j && j.error) || "Couldn't add them");
          upsert(j.thread); w.remove(); j.created ? openThread(j.thread.id) : (renderHead(), editSheet(j.thread));
        }).catch(function () { toast("Couldn't add them"); });
      }
    });
    w.addEventListener("click", function (e) {
      if (!e.target.closest("[data-act=leave]")) return;
      api("/api/dms/" + encodeURIComponent(t.id) + "/leave", {}).then(function (j) {
        if (!j || !j.ok) return toast((j && j.error) || "Couldn't leave");
        S.threads = S.threads.filter(function (x) { return x.id !== t.id; }); w.remove(); S.call && S.call.id === t.id && leaveCall(); setMode("dms");
      }).catch(function () {});
    });
  }
  /* ---------- quick menu when you tap someone in Globe chat ---------- */
  function closeMenu() { menu && menu.remove(); menu = null; }
  function openMenu(u, el) {
    closeMenu();
    var r = el.getBoundingClientRect();
    menu = document.createElement("div");
    menu.className = "dmx-scrim dmx-menu-wrap";
    menu.innerHTML = '<div class="dmx-menu" role="menu"><div class="dmx-menu-h">' + av({ username: u, hasAvatarImg: !!el.querySelector("img[src*='avatarimg']") }, 40) + "<b>" + esc(u) + '</b></div><button type="button" data-q="dm">' + I.msg + 'Message privately</button><button type="button" data-q="call">' + I.phone + 'Voice call</button><button type="button" data-q="group">' + I.group + "Start group with " + esc(u) + '</button><button type="button" data-q="profile">' + I.user + "View profile</button></div>";
    document.body.appendChild(menu);
    var m = menu.querySelector(".dmx-menu"), top = Math.max(12, Math.min(r.top - m.offsetHeight - 8, window.innerHeight - m.offsetHeight - 120));
    if (r.top - m.offsetHeight - 8 < 12) top = Math.min(r.bottom + 8, window.innerHeight - m.offsetHeight - 120);
    m.style.top = top + "px";
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("[data-q]");
      if (e.target !== menu && !b) return;
      var q = b && b.getAttribute("data-q");
      closeMenu();
      if (q === "dm") start([u]);
      else if (q === "call") start([u], "", true);
      else if (q === "group") newSheet(u + ", ", true);
      else if (q === "profile") C().openUserSheet && C().openUserSheet(u, el);
    });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("#chat .chat-msgs .chat-msg:not(.mine) .chat-avatar-click");
    if (!a || !me()) return;
    var row = a.closest(".chat-msg"), u = low(row && row.getAttribute("data-user"));
    if (!u || u === low(me().username)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openMenu(u, a);
  }, true);

  /* ---------- voice calls (WebRTC mesh) ---------- */
  function paintCall() {
    var bar = pane && pane.querySelector(".dmx-callbar"), c = S.call;
    if (!bar) return;
    if (!c || c.id !== S.cur) { bar.hidden = true; bar.innerHTML = ""; renderHead(); return; }
    var t = thread(c.id), ppl = (S.calls[c.id] || []).map(function (p) { return memberOf(t, p.user); });
    var who = Object.keys(S.speaking).filter(function (u) { return S.speaking[u]; })[0];
    bar.hidden = false;
    bar.innerHTML = '<span class="dmx-stack">' + ppl.slice(0, 4).map(function (m) { return av(m, 30); }).join("") + '</span><span class="dmx-callbar-t"><b>' + esc(who ? who + " is speaking" : ppl.length > 1 ? ppl.length + " on call" : "calling…") + '</b><small class="dmx-timer">0:00</small></span><button type="button" class="dmx-ib' + (c.muted ? " on" : "") + '" data-act="mute" aria-label="' + (c.muted ? "Unmute" : "Mute") + '">' + (c.muted ? I.micoff : I.mic) + '</button><button type="button" class="dmx-ib' + (c.deaf ? " on" : "") + '" data-act="deaf" aria-label="' + (c.deaf ? "Turn sound on" : "Turn sound off") + '">' + (c.deaf ? I.deaf : I.spk) + '</button><button type="button" class="dmx-ib dmx-end" data-act="end" aria-label="End call">' + I.phoneF + "</button>";
    tick(); renderHead(); paintSpeaking();
  }
  function tick() {
    var el = pane && pane.querySelector(".dmx-timer");
    if (!el || !S.call) return;
    var s = Math.floor((Date.now() - S.call.start) / 1e3);
    el.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function paintSpeaking() {
    document.querySelectorAll(".dmx-av[data-u]").forEach(function (i) { i.classList.toggle("dmx-spk", !!S.speaking[i.getAttribute("data-u")]); });
  }
  function joinCall(id) {
    if (S.call) { if (S.call.id === id) return; leaveCall(); }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) return toast("Voice calls aren't supported in this browser");
    hideRing();
    S.call = { id: id, pcs: {}, audio: {}, an: {}, muted: false, deaf: false, start: Date.now(), stream: null };
    var c = S.call;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      if (S.call !== c) return stream.getTracks().forEach(function (t) { t.stop(); });
      c.stream = stream;
      watch(low(me().username), stream);
      if (!send({ t: "dm_call_join", threadId: id })) { toast("Chat is reconnecting. Try again in a moment."); return leaveCall(true); }
      c.timer = setInterval(tick, 1e3);
      if (S.mode !== "dms" || S.cur !== id) setMode("dms", id); else paintCall();
    }).catch(function (e) {
      S.call = null;
      toast(e && e.name === "NotAllowedError" ? "Microphone is blocked. Allow mic access in Settings to call." : "Couldn't reach your microphone");
      paintCall();
    });
  }
  function leaveCall(silent) {
    var c = S.call;
    if (!c) return;
    S.call = null;
    silent || send({ t: "dm_call_leave", threadId: c.id });
    Object.keys(c.pcs).forEach(function (u) { dropPeer(c, u); });
    c.stream && c.stream.getTracks().forEach(function (t) { t.stop(); });
    clearInterval(c.timer);
    Object.keys(c.an).forEach(function (u) { try { c.an[u].src.disconnect(); } catch (e) {} });
    S.speaking = {};
    paintCall();
  }
  function dropPeer(c, u) {
    try { c.pcs[u] && c.pcs[u].close(); } catch (e) {}
    delete c.pcs[u];
    c.audio[u] && c.audio[u].remove();
    delete c.audio[u];
    delete S.speaking[u];
  }
  function peer(c, u, initiator) {
    if (c.pcs[u]) return c.pcs[u];
    var pc = new RTCPeerConnection({ iceServers: ICE });
    c.pcs[u] = pc;
    c.stream && c.stream.getTracks().forEach(function (t) { pc.addTrack(t, c.stream); });
    pc.onicecandidate = function (e) { e.candidate && send({ t: "dm_call_signal", threadId: c.id, to: u, signal: { type: "ice", candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate } }); };
    pc.ontrack = function (e) {
      var a = c.audio[u];
      if (!a) { a = c.audio[u] = document.createElement("audio"); a.autoplay = true; a.setAttribute("playsinline", ""); a.className = "dmx-audio"; document.body.appendChild(a); }
      a.srcObject = e.streams[0]; a.muted = c.deaf;
      a.play && a.play().catch(function () {});
      watch(u, e.streams[0]);
    };
    pc.onconnectionstatechange = function () { pc.connectionState === "failed" && S.call === c && toast("Lost the call with " + u); };
    if (initiator) pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { send({ t: "dm_call_signal", threadId: c.id, to: u, signal: { type: "offer", sdp: pc.localDescription.sdp } }); }).catch(function () {});
    return pc;
  }
  function onSignal(d) {
    var c = S.call;
    if (!c || c.id !== d.threadId || !d.signal) return;
    var u = low(d.from), s = d.signal, pc;
    if (s.type === "offer") {
      pc = peer(c, u, false);
      pc.setRemoteDescription({ type: "offer", sdp: s.sdp }).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(function () { send({ t: "dm_call_signal", threadId: c.id, to: u, signal: { type: "answer", sdp: pc.localDescription.sdp } }); }).catch(function () {});
    } else if (s.type === "answer" && c.pcs[u]) c.pcs[u].setRemoteDescription({ type: "answer", sdp: s.sdp }).catch(function () {});
    else if (s.type === "ice" && c.pcs[u] && s.candidate) c.pcs[u].addIceCandidate(s.candidate).catch(function () {});
  }
  var actx = null, loopId = 0;
  function watch(u, stream) {
    var c = S.call;
    if (!c) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      actx.state === "suspended" && actx.resume();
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
    if (ch) { paintSpeaking(); var b = pane && pane.querySelector(".dmx-callbar-t b"), who = Object.keys(S.speaking).filter(function (k) { return S.speaking[k]; })[0]; b && (b.textContent = who ? who + " is speaking" : (S.calls[c.id] || []).length + " on call"); }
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
    ringBar.innerHTML = av(t ? memberOf(t, d.from) : { username: d.from }, 34, "dmx-spk") + '<span><b>' + esc(d.from) + '</b><small>' + esc(t && t.kind === "group" ? "calling " + title(t) : "voice call") + '</small></span><button type="button" class="dmx-ib dmx-end" data-r="no" aria-label="Decline">' + I.phoneF + '</button><button type="button" class="dmx-ib dmx-go" data-r="yes" aria-label="Accept">' + I.phoneF + "</button>";
    document.body.appendChild(ringBar);
    ringBar.addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (!b) return; var id = S.ring; hideRing(); if (b.getAttribute("data-r") === "yes") { setMode("dms", id); joinCall(id); } });
    setTimeout(function () { S.ring === d.threadId && hideRing(); }, 45e3);
  }
  function hideRing(keep) { ringBar && ringBar.remove(); ringBar = null; keep || (S.ring = null); }

  /* ---------- live events from the chat socket ---------- */
  document.addEventListener("mp-dm", function (ev) {
    var d = ev.detail || {};
    if (d.t === "dm_msg" && d.m) { thread(d.threadId) ? addMsg(d.threadId, d.m) : load().then(function () { addMsg(d.threadId, d.m); }); }
    else if (d.t === "dm_thread" && d.thread) { upsert(d.thread); S.calls[d.thread.id] = d.thread.call || []; paintPill(); S.mode === "dms" && !S.cur && renderInbox(); S.cur === d.thread.id && renderHead(); }
    else if (d.t === "dm_call_ring") showRing(d);
    else if (d.t === "dm_call_state") {
      S.calls[d.threadId] = d.participants || [];
      var c = S.call, here = (d.participants || []).map(function (p) { return low(p.user); });
      if (c && c.id === d.threadId) Object.keys(c.pcs).forEach(function (u) { here.indexOf(u) < 0 && dropPeer(c, u); });
      if (!here.length && S.ring === d.threadId) hideRing();
      S.cur === d.threadId && paintCall();
      S.mode === "dms" && !S.cur && renderInbox();
    }
    else if (d.t === "dm_call_peers" && S.call && S.call.id === d.threadId) (d.peers || []).forEach(function (u) { peer(S.call, low(u), true); });
    else if (d.t === "dm_call_signal") onSignal(d);
    else if (d.t === "dm_call_speaking" && S.call && S.call.id === d.threadId) { S.speaking[low(d.user)] = !!d.speaking; paintSpeaking(); }
  });
  document.addEventListener("mp-live-connected", function () { mount(); load(); if (S.call) { send({ t: "dm_call_join", threadId: S.call.id }); } });
  window.addEventListener("pagehide", function () { S.call && leaveCall(); });

  /* ---------- boot + /?dm=<id> deep link (push notifications open here) ---------- */
  var want = null;
  try { want = new URLSearchParams(location.search).get("dm"); } catch (e) {}
  var tries = 0, boot = setInterval(function () {
    tries++;
    if (mount() && me()) {
      clearInterval(boot);
      paintPill();
      load().then(function () {
        if (want && /^[a-z0-9-]{6,40}$/.test(want)) {
          try { history.replaceState(null, "", location.pathname + (location.hash || "#journal")); } catch (e) {}
          setMode("dms", want);
        }
      });
    } else if (tries > 60) clearInterval(boot);
  }, 500);
  window.MPDM = { open: setMode, start: start, call: joinCall, leave: leaveCall, state: S };
})();
