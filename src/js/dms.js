/* DMs and group DMs (dc t779u, Option 1 picked t780u).
   Globe · DMs pill at the top of Chat, DM in the avatar hold menu, a DMs inbox, 1:1 and group
   threads. Talks to /api/dms on the Worker. */
(function () {
  "use strict";
  if (window.MPDM) return;
  const GRIM_LANE = 'grim:assistant';
  function isGrim(){return S.mode==='dms'&&S.cur===GRIM_LANE;}
  var API = "https://api.misereperdue.com";
  var S = { mode: "dms", threads: [], cur: null, reads: Object.create(null), readSent: Object.create(null) };
  var historyRequest = null, lastHistorySync = 0, inboxSyncedAt = 0;
  var warmHistory = null, warmQueued = false, warmIdleKey = "", warmMaxAge = 6000;
  // One bounded recent window. Only open it after this session's inbox has
  // confirmed membership and the thread revision. Never cache API responses.
  var recentKey = "mp_recent_dm_v1", recentGeneration = 0, provisional = new Map();
  function clearRecent() {
    recentGeneration++;
    try { localStorage.removeItem(recentKey); } catch (_) {}
  }
  function revisionTag(owner, t) {
    return JSON.stringify([owner, t.id, t.lastTs, t.membersV || 0, t.clearedThrough || 0]);
  }
  async function rememberRecent(owner, j) {
    try {
      var t = j.thread, generation = ++recentGeneration;
      if (!t.lastTs || !j.messages?.length) return clearRecent();
      var rows = j.messages.slice(-28).filter(m => m?.id && !m.deleted && !m.private && !m.to && m.expiresAt==null &&
        (m.threadId==null || m.threadId===t.id) && (m.ts || 0) > (t.clearedThrough || 0));
      var bytes = new TextEncoder().encode(JSON.stringify({at:Date.now(), rows}));
      if (!rows.length || bytes.length > 32768) return clearRecent();
      var key = await C().recentHistoryKey(owner);
      if (!key) return;
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var additionalData = new TextEncoder().encode(revisionTag(owner,t));
      var cipher = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData},key,bytes);
      if (generation !== recentGeneration || account !== owner || revoked.has(t.id)) return;
      localStorage.setItem(recentKey, btoa(String.fromCharCode(...iv,...new Uint8Array(cipher))));
    } catch (_) { /* Storage and Web Crypto are optional. */ }
  }
  async function readRecent(owner, id) {
    try {
      var t = thread(id), generation = recentGeneration;
      if (!t?.lastTs || !inboxReady || loadError || Date.now()-inboxSyncedAt > 60000 || revoked.has(id)) return;
      var stored = localStorage.getItem(recentKey);
      if (!stored || stored.length > 45000) return;
      var bytes = Uint8Array.from(atob(stored), c => c.charCodeAt(0));
      var tag = revisionTag(owner,t), key = await C().recentHistoryKey(owner);
      if (!key) return;
      var data = await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),
        additionalData:new TextEncoder().encode(tag)},key,bytes.slice(12));
      var saved = JSON.parse(new TextDecoder().decode(data)), age = Date.now()-saved.at;
      if (age > 900000) { if (generation === recentGeneration) clearRecent(); return; }
      if (age >= 0 && generation === recentGeneration && !revoked.has(id) && tag === revisionTag(owner,thread(id))) return saved.rows.filter(row=>row?.expiresAt==null);
    } catch (_) { /* New account, revision or damaged data: use the server. */ }
  }
  document.addEventListener("mp-chat-reply-removed",clearRecent);
  window.addEventListener("storage",function(e){if(e.key==="chat_token")clearRecent();});
  function historyPath(id) { return "/api/dms/" + encodeURIComponent(id) + "/messages?disappearing=1"; }
  function usableWarm(id, owner) {
    var w = warmHistory, t = thread(id);
    return w && t && w.id === id && w.owner === owner && !revoked.has(id) &&
      Date.now() - w.at < warmMaxAge && w.membersV === (t.membersV || 0) && w.clearVersion === (t.clearVersion || 0) && w.lastTs === (t.lastTs || 0) ? w : null;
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
    var w = {id:id, owner:owner, membersV:t.membersV || 0, clearVersion:t.clearVersion || 0, lastTs:t.lastTs || 0, at:Date.now(), pending:true, abort:abort};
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
  var chat, pill, pane, loading=null, loadedUser="", loadError=false, threadEpoch=0, revision=0, readTimers=new Map(), versions=Object.create(null), account=null,pageObserver=null,observedPage=null;
  function C() { return window.MPChat || {}; }
  function me() { var m = C().getMe && C().getMe(); return m && m.username ? m : null; }
  function low(u) { return String(u || "").toLowerCase(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function api(p, body) { return C().api ? C().api(p, body ? { method: "POST", body: body } : {}) : Promise.reject(new Error("offline")); }
  function toast(m) { try { window.mpHide && window.mpHide.toast ? window.mpHide.toast(m) : console.warn(m); } catch (e) {} }
  function ago(ts) { var s = Math.max(0, (Date.now() - ts) / 1e3); return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : Math.floor(s / 86400) + "d"; }
  var I = {
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/></svg>',
    msg: '<svg viewBox="0 0 24 24"><path d="M20.5 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4.3A8 8 0 1 1 20.5 11.5z"/></svg>',
    deaf: '<svg viewBox="0 0 24 24"><path d="M11 5 6.5 8.5H3.5v7h3L11 19z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 19a18 18 0 0 0-7-7 18 18 0 0 0 7-7"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 4.5v15M4.5 12h15"/></svg>',
    addp: '<svg viewBox="0 0 24 24"><circle cx="9.5" cy="8" r="3.5"/><path d="M3 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/></svg>',
    group: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 4.9a3.3 3.3 0 0 1 0 6.3M17.5 13.8a6 6 0 0 1 3.5 5.7"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    recent: '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3 4.5v4h4M3.4 8.5A6.7 6.7 0 1 1 4.3 14M10 6.7v3.6l2.2 1.3"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 21V5m-7 6.563a13.53 13.53 0 0 0 5.681-4.668L12 5l1.319 1.895A13.53 13.53 0 0 0 19 11.562"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  function avUrl(m) { return m && m.hasAvatarImg ? API + "/api/avatarimg/" + encodeURIComponent(m.username) + "?v=" + (parseInt(m.avatarV, 10) || 0) : MPDefaultAvatar.url(m && m.username); }
  function av(m, size, extra) { return '<img class="dmx-av' + (extra ? " " + extra : "") + '" draggable="false" data-u="' + esc(low(m.username)) + '" alt="" src="' + esc(avUrl(m)) + '" style="width:' + size + "px;height:" + size + 'px" decoding="async"' + (extra === "dmx-preview-avatar" ? ' loading="lazy"' : "") + ">"; }
  function others(t) { var u = low((me() || {}).username); return (t.members || []).filter(function (m) { return low(m.username) !== u; }); }
  function title(t) { if (t.title) return t.title; var o = others(t).map(function (m) { return m.username; }); if (!o.length) return "just you"; if (o.length === 1) return o[0]; return o.slice(0, -1).join(", ") + " & " + o[o.length - 1]; }
  function headAvatars(t) {
    var group = t.kind === "group";
    var buttons = others(t).slice(0, 3).map(function (m) {
      var user = low(m.username);
      return '<button type="button" class="dmx-head-avatar" data-act="profile" data-user="' + esc(user) + '" aria-label="View @' + esc(user) + ' profile">' + av(m, group ? 40 : 54) + '</button>';
    });
    return buttons.length ? '<span class="dmx-head-avatars' + (group ? ' dmx-head-avatars-stack' : '') + '">' + buttons.join("") + '</span>' : "";
  }
  var presence = null, presenceRequest = null, presenceAt = 0, presenceTimer = 0;
  var globeMute, globeMuteRequest = null, mutePending = new Map(), muteRevision = new Map(), muteChecks = new Map();
  var BELL = '<svg class="dmx-bell-svg dmx-bell-on" viewBox="0 0 24 24" fill="none" aria-hidden="true" data-ph="skip"><path fill="currentColor" fill-rule="evenodd" d="M7.724 18.73q-.912-.003-1.517-.038-1.464-.086-2.373-.379-.649-.21-1.068-.54-.599-.473-.732-1.158t.243-1.432q.311-.617.999-1.311a1 1 0 0 1 .103-.09q.545-.417.906-1 .333-.538.54-1.264.182-.639.288-1.519.066-.548.147-1.683.059-.831.099-1.243.069-.705.167-1.248.26-1.44.86-2.396.756-1.203 2.111-1.807Q9.894 1 11.999 1t3.502.622q1.355.604 2.111 1.807.601.955.862 2.396.098.542.167 1.247.04.413.099 1.244.081 1.135.148 1.683.106.879.288 1.519.207.726.54 1.264.362.583.907 1a1 1 0 0 1 .104.09q.687.695.997 1.312.376.747.243 1.432-.134.685-.732 1.157-.42.331-1.069.54-.908.293-2.373.379-.605.035-1.517.038-.084.626-.276 1.189-.33.965-.952 1.673-.603.685-1.407 1.051Q12.857 23 12 23q-.856 0-1.641-.357-.804-.365-1.407-1.051Q8.33 20.884 8 19.92q-.193-.564-.276-1.19"/></svg>' +
    '<svg class="dmx-bell-svg dmx-bell-timer" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ph="skip"><path d="M15.34 17.726H8.659c-1.804 0-8.053.262-4.673-3.15C8.681 10.986 2.998 2 11.999 2s3.321 8.986 8.017 12.576c3.379 3.413-2.873 3.15-4.676 3.15.002 5.699-6.681 5.699-6.681 0"/></svg>' +
    '<svg class="dmx-bell-svg dmx-bell-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ph="skip"><path d="M12.776 17.726H8.659c0 4.851 4.842 5.573 6.283 2.166m6.033-3.866c-.084-.389-.38-.866-.959-1.45C15.32 10.986 21 2 11.999 2c-1.904 0-3.152.402-3.979 1.071m-2.036 7.863c-.258 1.41-.777 2.708-1.998 3.642-3.38 3.412 2.869 3.15 4.672 3.15M2 2l20 20"/></svg>';
  var muteExpiryTimer=0;
  var MUTE_STAGES=[
    {key:"on", muted:false, minutes:0, label:"Chat notifications on"},
    {key:"off", muted:true, minutes:0, label:"Chat notifications off"},
    {key:"30m", muted:true, minutes:30, label:"Chat notifications off for 30 minutes"},
    {key:"1h", muted:true, minutes:60, label:"Chat notifications off for 1 hour"},
    {key:"24h", muted:true, minutes:1440, label:"Chat notifications off for 24 hours"}
  ];
  function muteStage(state){
    if(state?.notificationMuteMinutes>0){
      var stage=MUTE_STAGES.find(function(item){return item.minutes===state.notificationMuteMinutes;});
      if(stage&&state.notificationsMutedUntil>Date.now())return stage;
      return MUTE_STAGES[0];
    }
    return MUTE_STAGES[state?.notificationsMuted===true?1:0];
  }
  function notifyBell(key,state){
    var stage=muteStage(state);
    return '<button type="button" class="dmx-ib dmx-notify fd-thb fd-thbell'+(!stage.muted?' is-on':'')+
      '" data-act="notifications" aria-label="'+stage.label+'" aria-pressed="'+stage.muted+'"'+
      (typeof state?.notificationsMuted!=="boolean"?" disabled":"")+'>'+BELL+
      '<svg class="dmx-notify-duration" viewBox="0 0 34 34" aria-hidden="true" data-ph="skip"><g></g></svg></button>';
  }
  function repaintMuteBell(key){
    if(key==="globe"){if(globeVisible())paintGlobeBell();}
    else if(S.cur===key&&S.mode==="dms")renderHead(true);
  }
  function paintNotifyBell(bell,key,state){
    if(!bell)return;
    var pending=mutePending.get(key), shown=pending?.desired||state, stage=muteStage(shown);
    bell.disabled=typeof state?.notificationsMuted!=="boolean";
    if(pending)bell.setAttribute("aria-busy","true");else bell.removeAttribute("aria-busy");
    bell.classList.toggle("is-on",!stage.muted);
    bell.dataset.muteStage=stage.key;
    bell.setAttribute("aria-pressed",String(stage.muted));
    bell.title=stage.label;
    bell.setAttribute("aria-label",stage.label);
    var glyphs=bell.querySelector(".dmx-notify-duration g"), duration=stage.minutes?stage.key:"";
    if(glyphs&&glyphs.textContent!==duration){
      // Explicit positions keep the label legible without an SVG fragment URL,
      // which can resolve differently after installing or navigating a PWA.
      glyphs.replaceChildren(...Array.from(duration,function(char,i){
        var text=document.createElementNS("http://www.w3.org/2000/svg","text");
        text.setAttribute("x","17");text.setAttribute("y","8.4");
        text.setAttribute("text-anchor","middle");
        text.setAttribute("transform","rotate("+((i-(duration.length-1)/2)*24)+" 17 20)");
        text.textContent=char;return text;
      }));
    }
    if(key==="globe"?S.mode!=="room":S.cur!==key||S.mode!=="dms")return;
    clearTimeout(muteExpiryTimer);muteExpiryTimer=0;
    if(duration){
      muteExpiryTimer=setTimeout(function(){repaintMuteBell(key);},Math.max(0,shown.notificationsMutedUntil-Date.now())+20);
    }
  }
  function paintGlobeBell(){
    paintNotifyBell(chat?.querySelector(".dmx-room-nav .dmx-notify"),"globe",globeMute);
  }
  // Same press, swing and clapper keyframes as the bell on a Globe post.
  function jingleChatBell(bell){
    if(!bell)return;
    try{window.haptic?window.haptic(8):navigator.vibrate?.(8);}catch(_){}
    clearTimeout(bell._dmxJingle);
    bell.classList.remove("is-jingle");void bell.offsetWidth;bell.classList.add("is-jingle");
    bell._dmxJingle=setTimeout(function(){bell.classList.remove("is-jingle");},1100);
  }
  function updateGlobeMute(refresh){
    var owner=low(me()?.username);
    if(!owner||globeMuteRequest||mutePending.has("globe")||(!refresh&&typeof globeMute?.notificationsMuted==="boolean"))return;
    var req=globeMuteRequest={};
    api("/api/chat/notifications").then(function(j){
      if(globeMuteRequest===req&&low(me()?.username)===owner&&typeof j?.notificationsMuted==="boolean"){
        if(!mutePending.has("globe")){globeMute=j;paintGlobeBell();}
      }
    }).catch(function(){}).finally(function(){if(globeMuteRequest===req)globeMuteRequest=null;});
  }
  function refreshPresence(force){
    var owner=low(me()?.username);
    if(!owner||presenceRequest||document.hidden||!observedPage?.classList.contains("on")||
       !(S.mode==="room"||(S.cur&&thread(S.cur))))return;
    if(Date.now()-presenceAt<5000){
      if(force&&!presenceTimer)presenceTimer=setTimeout(function(){presenceTimer=0;refreshPresence(true);},5000-(Date.now()-presenceAt));
      return;
    }
    if(!force&&Date.now()-presenceAt<40000)return;
    presenceAt=Date.now();var req=presenceRequest={};
    api("/api/online").then(function(j){
      if(presenceRequest!==req||low(me()?.username)!==owner||!Array.isArray(j?.users))return;
      presence=new Map(j.users.filter(function(m){return m?.username&&m.status!=="invisible";}).map(function(m){return [low(m.username),m];}));
      paintGlobePresence();if(S.cur&&thread(S.cur))renderHead(true);
    }).catch(function(){}).finally(function(){if(presenceRequest===req)presenceRequest=null;});
  }
  function unread() { var hidden = inboxPrefs(inboxPrefsKey()).removed; return S.threads.reduce(function (a, t) { return a + (isRemovedFromInbox(t, hidden) ? 0 : t.unread || 0); }, 0); }
  function thread(id) { return S.threads.find(function (t) { return t.id === id; }) || null; }
  function staleMembership(t) {
    return (revoked.has(t.id) && Number.isSafeInteger(t.membersV) && t.membersV <= revoked.get(t.id)) ||
      (t.membersV || 0) < (thread(t.id)?.membersV || 0) ||
      (t.clearVersion || 0) < (thread(t.id)?.clearVersion || 0) ||
      (t.clearedThrough || 0) < (thread(t.id)?.clearedThrough || 0);
  }
  function keepNewerPreview(t, previous) {
    if(previous && (previous.lastTs||0)>Math.max(t.lastTs||0,t.clearedThrough||0)){t.last=previous.last;t.lastTs=previous.lastTs;t.unread=previous.unread;}
    return t;
  }
  function noteUnreadSnapshot(t) { unreadSnapshot.set(t.id, Math.max(unreadSnapshot.get(t.id) || 0, t.lastTs || 0)); }
  function forgetClearedRows(t, previous) {
    if (!(t.clearedThrough > (previous?.clearedThrough || 0))) return;
    provisional.delete(t.id);
    clearRecent();
    if (warmHistory?.id === t.id) dropWarmThread();
    clearTimeout(readTimers.get(t.id)); readTimers.delete(t.id);
    delete S.readSent[t.id]; delete S.reads[t.id];
    historySeen.delete(t.id);
    if (S.cur === t.id) {
      threadEpoch++; historyRequest=null;
      clearChatSkeleton();
    }
    if(C().dmForget)C().dmForget(t.id);
  }
  function upsert(t) { if(staleMembership(t))return false;forgetClearedRows(t,thread(t.id));revoked.delete(t.id);versions[t.id]=++revision; var i = S.threads.findIndex(function (x) { return x.id === t.id; }); i >= 0 ? (S.threads[i] = t) : S.threads.unshift(t); S.threads.sort(function (a, b) { return (b.lastTs || 0) - (a.lastTs || 0); }); return true; }

  /* ---------- shell ---------- */
  var inboxTouchUntil = 0, inboxTouchRefresh = 0;
  var filt = null, inboxFilter = "all", inboxScroll = 0, inboxReady = false, savedInbox = null, savedInboxFrame = null;
  function saveInbox() {
    var el = pane && pane.firstElementChild;
    if (el?.classList.contains("dmx-inbox")) {
      savedInbox = el;
      var bounds=el.getBoundingClientRect();
      savedInboxFrame=bounds.width ? {bounds:bounds,viewport:innerWidth} : null;
    }
  }
  var inboxActions = null, inboxPressTimer = 0, suppressInboxClick = null;
  var inboxPressDelay = 330;
  function inboxPrefsKey() {
    var user = me();
    return user ? "mp-inbox-actions-v1:" + (user.numId != null ? "id:" + user.numId : "user:" + low(user.username)) : "";
  }
  function inboxPrefs(key) {
    try {
      var saved = JSON.parse(localStorage.getItem(key) || "{}");
      return {pins:Array.isArray(saved.pins) ? new Set(saved.pins) : new Set(), removed:new Map(Array.isArray(saved.removed) ? saved.removed : [])};
    } catch (_) { return {pins:new Set(), removed:new Map()}; }
  }
  function isRemovedFromInbox(t, removed) {
    const latest=Number(t.lastTs || t.last?.ts)||0;
    return (t.hiddenForMe && latest <= (t.clearedThrough || 0)) || (removed.has(t.id) && latest <= removed.get(t.id));
  }
  function saveInboxPrefs(key, prefs) {
    if (!key || key !== inboxPrefsKey()) return false;
    try {
      localStorage.setItem(key,JSON.stringify({pins:[...prefs.pins], removed:[...prefs.removed].slice(-200)}));
      return true;
    } catch (_) { toast("Couldn’t save this inbox change."); return false; }
  }
  function closeInboxActions() { if (inboxActions?.open) inboxActions.close(); }
  function dismissInboxActions(dialog) {
    if (dialog !== inboxActions || !dialog?.open || "closing" in dialog.dataset) return;
    var height = dialog.getBoundingClientRect().height;
    if (height < 2 || !dialog.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return dialog.close();
    dialog.dataset.closing = "";
    dialog.inert = true;
    var motion = dialog.animate([{height:height+"px",opacity:1},{height:"0px",opacity:0}],
      {duration:165,easing:"cubic-bezier(.4,0,.45,1)",fill:"both"});
    function finish() { if (dialog.open) dialog.close(); }
    var deadline = setTimeout(finish,225);
    motion.onfinish = finish;
    dialog.addEventListener("close",function(){clearTimeout(deadline);motion.cancel();},{once:true});
  }
  var solidInboxPin = '<g transform="rotate(32 12 12)"><path fill="currentColor" stroke="none" d="M8.3 3h7.4a1.2 1.2 0 0 1 .3 2.35v4.85l2.65 3.55a1.55 1.55 0 0 1-1.25 2.45H6.6a1.55 1.55 0 0 1-1.25-2.45L8 10.2V5.35A1.2 1.2 0 0 1 8.3 3Z"/><path d="M12 16v5"/></g>';
  var inboxActionGlyphs = {
    pin:solidInboxPin,
    tray:'<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M6.3 5.7h11.4c.7 0 1.3.4 1.55 1.05l2.03 5.45c.15.4.22.82.22 1.24v4.36a2.3 2.3 0 0 1-2.3 2.3H4.8a2.3 2.3 0 0 1-2.3-2.3v-4.36c0-.42.07-.84.22-1.24l2.03-5.45A1.65 1.65 0 0 1 6.3 5.7Zm.2 1.8-1.8 4.9h4.22c.36 0 .68.18.86.47l.61 1.03c.19.31.51.5.87.5h1.48c.36 0 .68-.19.87-.5l.61-1.03c.18-.29.5-.47.86-.47h4.22l-1.8-4.9Z"/>',
    delete:'<path d="M6 6l12 12M18 6 6 18"/>',
    leave:'<path d="M10 4H6a1.4 1.4 0 0 0-1.4 1.4v13.2A1.4 1.4 0 0 0 6 20h4m-.3-8H21m-4-4 4 4-4 4"/>',
    clear:'<path d="M12 4.8c-4.9 0-8.6 2.9-8.6 7.2 0 1.6.7 3.1 1.9 4.3l-.9 3.3 3.8-1.5c1.1.4 2.4.6 3.8.6 4.8 0 8.6-2.8 8.6-6.7S16.9 4.8 12 4.8ZM8.5 12h7"/>'
  };
  var inboxUnpinSerial = 0;
  function inboxGlyph(name) {
    var art = inboxActionGlyphs[name];
    if (name === "unpin") {
      var id = "dmx-unpin-mask-" + (++inboxUnpinSerial);
      art = '<defs><mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="white" stroke="none"/><path d="M4 4l16 16" stroke="black" stroke-width="4.8"/></mask></defs><g mask="url(#' + id + ')">' + solidInboxPin + '</g><path d="M4 4l16 16" stroke-width="1.7"/>';
    }
    return '<svg data-dmx-glyph="' + name + '" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (name === "pin" || name === "unpin" || name === "tray" ? 1.65 : 2) + '" stroke-linecap="round" stroke-linejoin="round">' + art + '</svg>';
  }
  function inboxAction(choice, label, glyph) {
    return '<button type="button" data-choice="' + choice + '" aria-label="' + label + '"><span class="dmx-action-puck">' + (glyph ? inboxGlyph(glyph) : label) + '</span></button>';
  }
  function inboxSectionLabel(section, text) {
    return '<h3 class="dmx-inbox-section-label" data-inbox-section="' + section + '">' + inboxGlyph(section === "pinned" ? "pin" : "tray") + '<span>' + text + '</span></h3>';
  }
  function showInboxActions(row, keyboard) {
    var id = row.dataset.open, grim = id === GRIM_LANE, t = grim ? null : thread(id), key = inboxPrefsKey(), inbox = pane?.querySelector(".dmx-inbox");
    if (!key || (grim ? !window.MPGrimDM?.canClearHistory?.() : !t) || !row.isConnected || !inbox?.contains(row) || S.cur || S.mode !== "dms") return false;
    if (inboxActions?.open && inboxActions.dataset.threadId === id && !("closing" in inboxActions.dataset)) return true;
    closeInboxActions();
    var prefs = inboxPrefs(key), group = t?.kind === "group", pinned = prefs.pins.has(id), dialog = document.createElement("dialog");
    var carrier = row.closest(".dmx-row-shell");
    if (!carrier) return false;
    dialog.className = "dmx-inbox-actions-menu";
    dialog.dataset.threadId = id;
    dialog.setAttribute("aria-label", "Chat actions for " + (grim ? "grim" : title(t)));
    dialog.innerHTML = '<div class="dmx-actions-tray">' + (grim
      ? inboxAction("remove","Clear chat","clear")
      : inboxAction("pin",pinned ? "Unpin" : "Pin",pinned ? "unpin" : "pin")
        + inboxAction("remove",group ? "Leave group" : "Delete",group ? "leave" : pinned ? "delete" : "")) + '</div>';
    inboxActions = dialog;
    carrier.appendChild(dialog);
    // Pinned tiles whose name is wider than the column lay their avatar and
    // name out around the wider title box; centre the actions under that.
    if (carrier.classList.contains("dmx-pinned-shell")) {
      var pinTitle = carrier.querySelector(".dmx-pinned-title");
      if (pinTitle) {
        var sr = carrier.getBoundingClientRect(), tr = pinTitle.getBoundingClientRect();
        var dx = (tr.left + tr.width / 2) - (sr.left + sr.width / 2);
        dialog.style.translate = Math.abs(dx) > 0.5 ? dx.toFixed(1) + "px 0" : "";
      }
    }
    function dismissTap(e){
      if (inboxActions !== dialog || dialog.contains(e.target)) return;
      var hit = e.target.closest?.("[data-open]");
      if (hit && suppressInboxClick?.id === hit.dataset.open && performance.now() < suppressInboxClick.until && e.detail !== 0) return;
      if (inbox.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }
      dismissInboxActions(dialog);
    }
    function dismissKey(e){
      if (inboxActions === dialog && e.key === "Escape") {
        e.preventDefault(); e.stopImmediatePropagation(); dismissInboxActions(dialog);
      }
    }
    dialog.addEventListener("close", function () {
      document.removeEventListener("click",dismissTap,true);
      document.removeEventListener("keydown",dismissKey,true);
      var wasCurrent = inboxActions === dialog;
      if (wasCurrent) inboxActions = null;
      dialog.remove();
      if (keyboard && wasCurrent && !S.cur && !document.activeElement?.closest(".dmx-inbox")) {
        (pane?.querySelector('[data-open="' + CSS.escape(id) + '"]') || pane?.querySelector(".dmx-new"))?.focus({preventScroll:true});
      }
    });
    dialog.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-choice]");
      if (!b) return dismissInboxActions(dialog);
      if (key !== inboxPrefsKey()) return dialog.close();
      if (grim) {
        dialog.close();
        window.MPGrimDM.clearHistory().then(function (cleared) {
          if (key === inboxPrefsKey()) toast(cleared ? "grim chat cleared." : "Couldn’t clear grim’s chat. Try again.");
        });
        return;
      }
      var current = thread(t.id);
      if (!current) return dialog.close();
      if (b.dataset.choice === "pin") {
        if (prefs.pins.has(t.id)) prefs.pins.delete(t.id); else prefs.pins.add(t.id);
      } else if (group) {
        dialog.close();
        return leaveGroup(current,b);
      } else {
        dialog.close();
        return clearSoloDM(current, key);
      }
      if (!saveInboxPrefs(key,prefs)) return;
      dialog.close();
      renderInbox();
      paintPill();
    });
    // The shell lives in the scrolling list. No fixed overlay or scroll
    // listener is needed; the actions travel with the row even during a pull.
    dialog.show();
    if (!keyboard) dialog.querySelector("button").blur();
    dialog.dataset.revealed = "";
    document.addEventListener("click",dismissTap,true);
    document.addEventListener("keydown",dismissKey,true);
    return true;
  }
  var pendingClear=new Set();
  function clearSoloDM(t, key) {
    if (!Number.isSafeInteger(t.clearVersion)) return toast("Clearing chats isn’t available yet.");
    if (pendingClear.has(t.id)) return;
    pendingClear.add(t.id);
    api("/api/dms/"+encodeURIComponent(t.id)+"/clear-for-me",{op:crypto.randomUUID(),version:t.clearVersion}).then(function(r){
      if(key!==inboxPrefsKey())return;
      if(!r?.ok || r.thread?.id!==t.id || !Number.isSafeInteger(r.thread.clearVersion)) {
        load();
        return toast("Couldn’t clear the chat. Try again.");
      }
      acceptClear(r.thread);
    }).catch(function(){if(key===inboxPrefsKey())toast("Couldn’t clear the chat. Try again.");}).finally(()=>pendingClear.delete(t.id));
  }
  function acceptClear(t) {
    const previous=thread(t.id), advanced=t.clearedThrough>(previous?.clearedThrough||0);
    if(!upsert(keepNewerPreview(t,previous)))return;
    const key=inboxPrefsKey(),prefs=inboxPrefs(key);
    if((advanced||t.hiddenForMe) && (prefs.pins.delete(t.id) || prefs.removed.has(t.id))){
      prefs.removed.delete(t.id);
      saveInboxPrefs(key,prefs);
    }
    if(S.cur===t.id)syncThread(t.id,false);
    else if(S.mode==="dms"&&!S.cur)renderInbox();
    paintPill();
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
    // Let the focused editor and existing overlays handle Escape first.
    // Otherwise use exactly the same return path as the chat Back button.
    window.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || e.repeat ||
          !chat.closest("#journal.on") || (S.mode !== "room" && !S.cur)) return;
      var focus = document.activeElement;
      if ((focus && focus !== document.body && !chat.contains(focus)) ||
          focus?.closest("input,textarea,select,[contenteditable]:not([contenteditable=false])") ||
          document.querySelector(".mp-profile-bar,.chat-sheet-backdrop,.chat-plus-menu.is-in,.dmx-scrim,[aria-modal=true]:not([hidden])")) return;
      e.preventDefault();
      requestBack();
    });
    pill.addEventListener("click", function (e) { var b = e.target.closest("button[data-m]"); b && setMode(b.getAttribute("data-m")); });
    ["click", "contextmenu", "touchstart", "pointerdown", "dblclick"].forEach(function (ev) { pane.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: ev === "touchstart" }); });
    pane.addEventListener("click", onPaneClick);
    // Safari may defer the compatibility click well past a completed touch.
    // Open directly on a confirmed stationary tap, not on touchstart: vertical
    // scrolls, swipes, edge-back, long presses and accessibility clicks still work.
    var tap = null, tapTarget = '[data-open],[data-act="room"],[data-act="back"]';
    var pressingRow = null;
    function cancelPress() {
      clearTimeout(inboxPressTimer); inboxPressTimer = 0;
      pressingRow?.classList.remove("dmx-is-pressing"); pressingRow = null;
    }
    function pressRow(row) {
      pressingRow = row;
      pressingRow.classList.add("dmx-is-pressing");
    }
    function showPress(row, keyboard) {
      cancelPress();
      if (!showInboxActions(row,keyboard)) return false;
      suppressInboxClick = {id:row.dataset.open,until:performance.now()+850};
      return true;
    }
    var mousePress = null;
    pane.addEventListener("pointerdown", function (e) {
      var row = e.target.closest("button[data-open]");
      if (e.pointerType !== "mouse" || e.button !== 0 || !row) return;
      suppressInboxClick = null;
      cancelPress();
      mousePress = {x:e.clientX,y:e.clientY};
      pressRow(row);
      inboxPressTimer=setTimeout(function(){ if(mousePress) showPress(row); },inboxPressDelay);
    });
    document.addEventListener("pointermove", function(e) {
      if (mousePress && (Math.abs(e.clientX-mousePress.x)>8 || Math.abs(e.clientY-mousePress.y)>8)) {
        mousePress=null; cancelPress();
      }
    },{passive:true});
    ["pointerup","pointercancel"].forEach(function(type){document.addEventListener(type,function(){
      if (mousePress) {mousePress=null; cancelPress();}
    }, {passive:true});});
    pane.addEventListener("contextmenu", function (e) {
      var row = e.target.closest("button[data-open]");
      if (!row || S.cur) return;
      e.preventDefault();
      if (showPress(row)) tap = null;
    });
    pane.addEventListener("keydown", function (e) {
      var row = e.target.closest("button[data-open]");
      if (row && (e.key === "ContextMenu" || e.shiftKey && e.key === "F10")) {
        e.preventDefault(); showPress(row,true);
      }
    });
    pane.addEventListener("touchstart", function (e) {
      cancelPress();
      suppressInboxClick = null;
      var node = e.target.closest(tapTarget), point = e.touches[0];
      tap = node && e.touches.length === 1 ? {node:node,id:point.identifier,x:point.clientX,y:point.clientY,at:performance.now()} : null;
      if (tap && node.hasAttribute("data-open")) {
        inboxTouchUntil=Date.now()+inboxPressDelay+85;
        pressRow(node);
        inboxPressTimer=setTimeout(function () {
          if (tap?.node === node && showPress(node)) tap = null;
        },inboxPressDelay);
      }
    }, {passive:true});
    pane.addEventListener("touchmove", function (e) {
      if (tap && (e.touches.length !== 1 || movedFromTap(e.touches[0]))) {cancelPress(); tap = null; inboxTouchUntil=0; }
    }, {passive:true});
    pane.addEventListener("touchcancel", function () {cancelPress(); tap = null; inboxTouchUntil=0;}, {passive:true});
    function movedFromTap(point) {
      return !point || point.identifier !== tap.id || Math.abs(point.clientX-tap.x)>8 || Math.abs(point.clientY-tap.y)>8;
    }
    pane.addEventListener("touchend", function (e) {
      cancelPress();
      if (suppressInboxClick && e.target.closest("[data-open]")?.dataset.open === suppressInboxClick.id) {
        tap = null; inboxTouchUntil=0;
        if (e.cancelable) e.preventDefault();
        return;
      }
      var accepted = tap && e.cancelable && !e.defaultPrevented && !e.touches.length &&
        !movedFromTap(e.changedTouches[0]) && tap.node.isConnected && performance.now()-tap.at<475 &&
        e.target.closest(tapTarget) === tap.node;
      var node = tap?.node;
      tap = null; inboxTouchUntil=0;
      if (!accepted || node.disabled) return;
      e.preventDefault(); // Suppress the delayed click; don't open twice.
      if (node.dataset.act === "back") return requestBack();
      if (inboxActions?.open) return dismissInboxActions(inboxActions);
      inboxScroll = window.scrollY;
      var id = node.getAttribute("data-open");
      if (id) { returnFocus=node; node.dataset.keyboardOpen="0"; openThread(id,true,node); } else setMode("room",null,node);
    }, {passive:false});
    pane.addEventListener("error", function (e) {
      var image = e.target;
      if (image.matches && image.matches("img.dmx-av[data-u]")) {
        var fallback = MPDefaultAvatar.url(image.dataset.u);
        if (image.getAttribute("src") !== fallback) image.src = fallback;
      }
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
      nav.innerHTML = '<div class="dmx-head-row dmx-globe-info"><button type="button" class="dmx-room-back dmx-ib dmx-ib-soft" aria-label="Back to Chats">' + I.back +
        '</button><div class="dmx-head-center dmx-room-center"><div class="dmx-head-avwrap"><span class="dmx-room-icon" aria-hidden="true">'+(window.MPGlassIcon?.("globe","dmx-globe-glass")||I.globe)+'</span><span class="dmx-room-online" hidden></span></div>'+
        '<span class="dmx-head-id dmx-name-pill"><span class="dmx-head-t"><b>Globe</b></span></span></div>'+
        notifyBell("globe",globeMute)+'</div>';
      nav.querySelector(".dmx-room-back").onclick = requestBack;
      nav.querySelector(".dmx-notify").onclick = function(){toggleNotifications(null);};
      chat.appendChild(nav);
      paintGlobeBell();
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
    var id = isGrim() ? GRIM_LANE : S.mode === "dms" && S.cur ? String(S.cur).replace(/[^a-z0-9-]/g, "") : "";
    var rules = id ? '#chat.dmx-on .chat-msgs>:not(.chat-msg[data-dm="' + id + '"],.dmx-history-skeleton){display:none!important}' : "#chat .chat-msgs>.chat-msg[data-dm]{display:none!important}";
    if(filt.textContent!==rules)filt.textContent=rules;
    chat && chat.classList.toggle("dmx-thread", !!id);
    chat && chat.classList.toggle("dmx-grim",isGrim());
    var viewKey = S.mode + ":" + id;
    if (paintFilter.viewKey !== viewKey) {
      paintFilter.viewKey = viewKey;
      document.dispatchEvent(new Event("mp-chat-view-change"));
    }
    var inp = chat && chat.querySelector(".chat-inputrow textarea");
    if (inp) { var t = id && thread(id); if (id || !inp.closest(".chat-pm-mode")) inp.placeholder = isGrim() ? "Message grim" : t?.kind==="group" ? "Message group" : t ? "Message @" + title(t).replace(/^@/,"") : S.mode==="room" ? "Message Globe" : "Message"; }
  }
  function paintPill() {
    if (!pill) return;
    var user=low((me()||{}).username),on=!!user;
    if(account!==null&&account!==user){
      clearRecent();
      provisional.clear(); pinTyping.clear(); clearTimeout(pinTypingTimer); watchedPinKey="";
      stopInboxWink();
      presence=null;presenceRequest=null;presenceAt=0;clearTimeout(presenceTimer);presenceTimer=0;globeMute=undefined;globeMuteRequest=null;mutePending.clear();muteRevision.clear();muteChecks.clear();clearTimeout(muteExpiryTimer);muteExpiryTimer=0;
      clearChatSkeleton();historySeen.clear();warmDMLanes.clear();dropWarmThread();warmIdleKey="";inboxSyncedAt=0;threadEpoch++;revision++;versions=Object.create(null);S.threads=[];S.cur=null;S.mode="dms";inboxFilter="all";inboxScroll=0;inboxReady=false;savedInbox=null;savedInboxFrame=null;cancelChatMotion();loading=null;loadError=false;
      S.reads=Object.create(null);S.readSent=Object.create(null);noticeReadThrough.clear();delivered.clear();revoked.clear();unreadSnapshot.clear();readTimers.forEach(clearTimeout);readTimers.clear();pane.replaceChildren();chat.classList.remove("dmx-on","dmx-thread");paintFilter();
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
      var root = C().scrollRoot?.() || document.scrollingElement || document.documentElement;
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
      if (S.cur) markRead(S.cur);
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
    var watchdog = setTimeout(stop, duration + 48), stopped = false;
    function stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(watchdog);
      chatMotions.delete(stop);
      motion.onfinish = motion.oncancel = null;
      motion.cancel();
    }
    chatMotions.add(stop);
    motion.onfinish = motion.oncancel = stop;
    return motion;
  }
  var pinPaintSerial=0;
  function captureChatTile(row) {
    if (!row?.isConnected || !row.matches(".dmx-row") || !canMoveChat()) return null;
    var stamp = row.matches(".grim-dm-tile") && row.querySelector(".grim-dm-stamp svg");
    var pin = stamp || row.querySelector(".dmx-pinned-avatar"), visual = pin || row;
    var rect = visual.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight) return null;
    var skin = getComputedStyle(visual), label = row.querySelector(".dmx-pinned-title,.dmx-row-m b");
    var identity = null;
    if (!pin && label?.textContent) {
      var style = getComputedStyle(label);
      identity={text:label.textContent,rect:label.getBoundingClientRect(),font:style.font,fontSize:parseFloat(style.fontSize),letterSpacing:style.letterSpacing,color:style.color};
    }
    var avatars = Array.from(row.querySelectorAll(".dmx-preview-avatar")).filter(function (img) {
      return img.complete && img.naturalWidth;
    }).slice(0,3).map(function (img) {
      return {user:img.dataset.u,src:img.currentSrc || img.src,rect:img.getBoundingClientRect()};
    });
    return {rect:rect,pin:!!pin,paired:!!pin?.classList.contains("dmx-pin-pair"),stamp:stamp?clonePinStamp(stamp):null,identity:identity,background:skin.backgroundColor,gradient:skin.backgroundImage,avatars:avatars,
      radius:Math.min(rect.height/2,parseFloat(skin.borderTopLeftRadius)||0)};
  }
  function clonePinStamp(source) {
    var ghost=source.cloneNode(true), prefix="dmx-flight-"+(++pinPaintSerial)+"-", ids=new Map();
    // The source inbox may remain mounted during the handoff. Give the SVG
    // mask its own ID and leave only the destination stamp's idle motion active.
    ghost.querySelectorAll("style").forEach(function(el){el.remove();});
    ghost.querySelectorAll("[id]").forEach(function(el){var old=el.id;el.id=prefix+old;ids.set(old,el.id);});
    ghost.querySelectorAll("[href],[clip-path]").forEach(function(el){
      ["href","clip-path"].forEach(function(attr){
        var value=el.getAttribute(attr), old=value?.match(/#([\w-]+)/)?.[1];
        if(ids.has(old))el.setAttribute(attr,value.replace("#"+old,"#"+ids.get(old)));
      });
    });
    ghost.classList.add("grim-dm-stamp","dmx-open-pin-stamp");
    ghost.removeAttribute("data-wf-motion");
    return ghost;
  }
  function morphChatTile(snapshot, head) {
    if (!snapshot || !head?.animate || !canMoveChat()) return null;
    var from = snapshot.rect, to = head.getBoundingClientRect();
    if (!to.width || !to.height) return null;
    var title = head.querySelector(".dmx-head-t b"), targetTitle = title?.getBoundingClientRect();
    var targetSize = title && parseFloat(getComputedStyle(title).fontSize);
    var avatarSlot = head.querySelector(".dmx-head-avatars");
    var targetFaces = avatarSlot?.querySelectorAll("img.dmx-av") || [];
    var targetStamp = snapshot.stamp && avatarSlot?.querySelector(".grim-dm-header-avatar svg");
    var stampSpot = targetStamp?.getBoundingClientRect();
    if(snapshot.stamp&&!stampSpot?.width)return null;
    var pinSpot = snapshot.pin && avatarSlot?.getBoundingClientRect();
    if (snapshot.pin && !pinSpot?.width) return null;
    var surface = getComputedStyle(head).getPropertyValue("--chat-frost-hi").trim() || "var(--fill)";
    var layer = document.createElement("div"), shell = document.createElement("div");
    layer.setAttribute("aria-hidden","true");
    if(snapshot.pin)layer.dataset.dmxPinFlight="";
    layer.inert = true;
    layer.style.cssText = "position:fixed;inset:0;z-index:48;pointer-events:none;overflow:hidden";
    shell.className = snapshot.pin ? "dmx-open-pin-frame" : "dmx-open-proxy";
    function place(node,r,extra) {
      Object.assign(node.style,{position:"absolute",width:r.width+"px",height:r.height+"px",left:r.left+"px",top:r.top+"px",
        transformOrigin:"0 0"},extra);
      layer.append(node);
    }
    // A single lightweight surface, name and matching loaded avatars. No old
    // preview message, duplicate controls, canvas, blur, or animated layout.
    var ink = snapshot.background;
    if (!snapshot.pin) place(shell,from,{background:ink && ink!=="transparent" && ink!=="rgba(0, 0, 0, 0)" ? ink : (getComputedStyle(document.documentElement).getPropertyValue("--hq-seat").trim() || surface),
      backgroundImage:"none",borderRadius:snapshot.radius+"px",boxShadow:"inset 0 0 0 1px var(--hairline)"});
    var label, faces=[];
    if (snapshot.identity && targetTitle?.height) {
      label=document.createElement("div");
      label.className="dmx-open-identity";
      label.textContent=snapshot.identity.text;
      place(label,snapshot.identity.rect,{font:snapshot.identity.font,letterSpacing:snapshot.identity.letterSpacing,
        color:snapshot.identity.color,whiteSpace:"nowrap",textOverflow:"ellipsis",overflow:"hidden"});
    }
    // A group stack can start and end in a different order. Never morph
    // one person's inbox avatar into somebody else's place in the pill.
    snapshot.avatars.forEach(function (avatar) {
      var dest=Array.from(targetFaces).find(function (img) { return img.dataset.u===avatar.user; });
      var bounds=dest?.getBoundingClientRect();
      if(!bounds?.width || !avatar.rect.width)return;
      var img=document.createElement("img"); img.src=avatar.src; img.alt=""; img.draggable=false;
      if (snapshot.pin) img.dataset.u=avatar.user;
      place(img,avatar.rect,{borderRadius:"50%",objectFit:"cover"});
      faces.push({node:img,from:avatar.rect,to:bounds,dest:dest});
    });
    if (snapshot.stamp) {
      place(snapshot.stamp,from,{display:"block"});
      faces.push({node:snapshot.stamp,from:from,to:stampSpot,dest:targetStamp});
    } else if (snapshot.pin && !snapshot.paired) {
      var single=faces.length===1 && targetFaces.length===1;
      place(shell,from,single ? {} : {background:ink});
      if(!single)layer.prepend(shell);
    }
    document.body.append(layer);
    var effects=[], motion, early, watchdog, stopped=false, resolve;
    var settled=new Promise(function(done){resolve=done;});
    var duration=352, seat=.81, landed=.985, pinSeat=.86;
    var curve="cubic-bezier(.24,.12,.27,1)", blend="cubic-bezier(.3,0,.7,1)";
    function stop() {
      if(stopped)return;
      stopped=true;
      clearTimeout(early); clearTimeout(watchdog);
      chatMotions.delete(stop);
      effects.forEach(function(a){a.onfinish=a.oncancel=null;a.cancel();});
      layer.remove();
      resolve();
    }
    function travel(node,a,b,sx,sy) {
      function pose(p) {
        return "translate3d("+((b.left-a.left)*p)+"px,"+((b.top-a.top)*p)+"px,0) scale("+(1+(sx-1)*p)+","+(1+(sy-1)*p)+")";
      }
      var anim=node.animate([
        {transform:pose(0),opacity:1,offset:0,easing:curve},
        {transform:pose(landed),opacity:1,offset:seat,easing:blend},
        {transform:pose(1),opacity:0,offset:1}
      ],{duration:duration,fill:"both"});
      effects.push(anim);
      return anim;
    }
    function pinTravel(node,a,b,isFrame) {
      // A continuous lift into the final box. The live pill stays stationary,
      // so an avatar can blend exactly in place instead of snapping at the end.
      var dx=b.left+b.width/2-a.left-a.width/2, dy=b.top+b.height/2-a.top-a.height/2;
      var steer=Math.max(-17,Math.min(17,dx*.16)) || (dx>=0?5:-5);
      var lift=Math.min(15,Math.abs(dy)*.09+5), scale=b.width/a.width;
      node.style.transformOrigin="center";
      function pose(x,y,s) {return "translate3d("+x+"px,"+y+"px,0) scale("+s+")";}
      var frames=[0,.2,.4,.6,.8,1].map(function(t){
        var arc=Math.sin(Math.PI*t), p=t+.29*arc;
        return {transform:pose(dx*p-steer*arc,dy*p-lift*arc,1+(scale-1)*p),
          opacity:isFrame ? 1-.76*p : 1,offset:t*pinSeat};
      });
      frames[frames.length-1].transform=pose(dx,dy,scale);
      frames.push({transform:pose(dx,dy,scale),opacity:0,offset:1});
      var anim=node.animate(frames,{duration:duration,fill:"both"});
      anim.id=isFrame?"dm-chat-pin-ring":"dm-chat-pin-face";
      effects.push(anim);
      return anim;
    }
    try {
      if (snapshot.pin) {
        if(!snapshot.stamp&&!snapshot.paired){
          var size=pinSpot.height;
          var ringTarget=targetFaces.length===1&&faces[0]?.to || {
            left:pinSpot.left+(pinSpot.width-size)/2,top:pinSpot.top,width:size,height:size
          };
          motion=pinTravel(shell,from,ringTarget,true);
        }
        faces.forEach(function(f){
          var arrival=pinTravel(f.node,f.from,f.to,false);
          motion ||= arrival;
          var reveal=f.dest.animate([
            {opacity:0,offset:0},{opacity:0,offset:pinSeat},{opacity:1,offset:1}
          ],{duration:duration,fill:"both"});
          reveal.id="dm-chat-pin-dock";effects.push(reveal);
        });
        var pill=head.animate([
          {opacity:0,offset:0},
          {opacity:0,offset:.19,easing:"cubic-bezier(.2,.74,.26,1)"},
          {opacity:1,offset:.78},
          {opacity:1,offset:1}
        ],{duration:duration,fill:"both"});
        pill.id="dm-chat-pin-handoff"; effects.push(pill);
        motion ||= pill;
      } else {
        motion=travel(shell,from,to,to.width/from.width,to.height/from.height);
        motion.id="dm-chat-tile-morph";
        if(label) {
          var scale=targetSize/snapshot.identity.fontSize || 1;
          travel(label,snapshot.identity.rect,targetTitle,scale,scale);
        }
        faces.forEach(function (f) { travel(f.node,f.from,f.to,f.to.width/f.from.width,f.to.height/f.from.height); });
        var reveal=head.animate([{opacity:0,offset:0},{opacity:0,offset:seat,easing:blend},{opacity:1,offset:1}],
          {duration:duration,fill:"both"});
        reveal.id="dm-chat-pill-handoff"; effects.push(reveal);
      }
    } catch (_) { stop();return null; }
    chatMotions.add(stop);
    motion.onfinish=motion.oncancel=stop;
    // A broken animation clock must not leave a floating row or hide Back.
    Promise.resolve().then(function(){ if(motion.playState==="paused")stop(); });
    // A slow first paint can leave a healthy animation pending for >92ms.
    // Count the stall interval from playback readiness, with a separate
    // ceiling for WebKit builds that never resolve ready or finish.
    watchdog=setTimeout(stop,duration+180);
    motion.ready.then(function(){
      if (stopped) return;
      early=setTimeout(function(){if(!(motion.currentTime>6))stop();},92);
    },stop);
    return settled;
  }
  function enterConversation(head, list, snapshot) {
    var ease = "cubic-bezier(.22,.58,.3,1)";
    var flight=morphChatTile(snapshot, head);
    if (!flight) enterChrome(head?.firstElementChild, 0, 0, 256, .52, "dm-chat-enter", ease, .95);
    enterChrome(list, 0, 0, 256, .62, "dm-chat-timeline", ease);
    return flight;
  }
  function nextChatPaint() {
    if (document.hidden || !window.requestAnimationFrame) return Promise.resolve();
    return new Promise(function (resolve) {
      // Let the browser paint the interactive shell before laying out an
      // immediately resolved history batch. The fetch still starts now.
      var frame = 0, settled = false, watchdog = setTimeout(done, 160);
      function done(){
        if (settled) return;
        settled = true;
        clearTimeout(watchdog);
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
    if (chatMotionWidth !== innerWidth) {
      chatMotionWidth = innerWidth;
      // A requested Back is already committed, even if the old animation
      // geometry stops being valid after rotation or a window resize.
      if (finishPendingBack) finishPendingBack();
      else cancelChatMotion();
    }
  });
  var chatBackPending = false, finishPendingBack = null, inboxReturnMotion = null, backSettled = null;
  function stageInboxReturn(warming) {
    var box=savedInbox, frame=savedInboxFrame;
    if(!box || box.isConnected || !frame || frame.viewport!==innerWidth ||
      document.documentElement.matches(".mp-kb,.mp-chat-keyboard-transit"))return null;
    // A long, invisible inbox must never enlarge the scroll range of the
    // active chat. Isolate its positioning context until the route commits.
    var previous=[];
    function override(node,styles){
      Object.keys(styles).forEach(function(key){
        var old=node.style[key];
        previous.push(function(){node.style[key]=old;});
        node.style[key]=styles[key];
      });
    }
    var bounds=frame.bounds;
    override(pane,{display:"block",position:"fixed",top:"0px",left:"0px",width:"100%",height:"0px",padding:"0",minHeight:"0"});
    override(box,{position:"absolute",top:bounds.top+"px",left:bounds.left+"px",width:bounds.width+"px",boxSizing:"border-box",margin:"0"});
    if (warming) {
      override(box,{opacity:"0",visibility:"hidden",pointerEvents:"none"});
      box.setAttribute("data-swipe-warming","");
    }
    box.inert=true;
    box.setAttribute("aria-hidden","true");
    pane.appendChild(box);

    return {node:box,restore:function(){
      previous.forEach(function(undo){undo();});
      box.inert=false;
      box.removeAttribute("aria-hidden");
      box.removeAttribute("data-swipe-warming");
    }};
  }
  function visibleTimelineRows(list) {
    if (!list || list.children.length < 16 || list.getAttribute("aria-busy")==="true") return null;
    // Other conversations can retain display:none rows in this same list.
    // Exclude those before the geometry search, since their boxes are zero.
    var lane = S.mode === "dms" && S.cur;
    var rows = list.querySelectorAll(lane ? ':scope > .chat-msg[data-dm="' + CSS.escape(lane) + '"]' : ':scope > .chat-msg:not([data-dm])');
    if (rows.length < 16) return null;
    var viewport = window.visualViewport, top = viewport?.offsetTop || 0;
    var height = viewport?.height || innerHeight;
    if (list.getBoundingClientRect().height < height * 2) return null;
    // The transcript is laid out in vertical order. Only rows in view, plus a
    // small allowance for overflowing charms and bubble shadows, should move.
    top -= 48;
    var bottom = top + height + 96, lo = 0, hi = rows.length;
    while (lo < hi) {
      var mid = (lo + hi) >>> 1;
      if (rows[mid].getBoundingClientRect().bottom <= top) lo = mid + 1;
      else hi = mid;
    }
    var visible = [];
    for (var i = lo; i < rows.length; i++) {
      var rect = rows[i].getBoundingClientRect();
      if (rect.top >= bottom) break;
      if (rect.height && rect.bottom > top) visible.push(rows[i]);
    }
    return visible.length ? visible : null;
  }
  var warmBack = null, warmBackTimer = 0, warmBackIdle = 0, lastBackTouch = 0, backTouching = false;
  document.addEventListener("touchstart",function(){backTouching=true;lastBackTouch=performance.now();},{capture:true,passive:true});
  function endBackTouch(event){backTouching=!!event.touches?.length;lastBackTouch=performance.now();}
  document.addEventListener("touchend",endBackTouch,{capture:true,passive:true});
  document.addEventListener("touchcancel",endBackTouch,{capture:true,passive:true});
  document.addEventListener("mp-chat-view-change",function(){
    clearTimeout(warmBackTimer);
    if (warmBackIdle) window.cancelIdleCallback?.(warmBackIdle);
    warmBackIdle=0;
    var epoch=threadEpoch;
    function prime(){
      warmBackIdle=0;
      if (epoch!==threadEpoch || document.hidden || !canMoveChat() || (S.mode!=="room"&&!S.cur)) return;
      if (backTouching || performance.now()-lastBackTouch<220 || window.MPMotion?.busy()) {
        warmBackTimer=setTimeout(schedule,240);return;
      }
      if (!warmBack) warmBack=warmSwipeBack();
    }
    function schedule(){
      if(window.requestIdleCallback)warmBackIdle=window.requestIdleCallback(prime);
      else prime();
    }
    if(S.mode==="room"||S.cur) warmBackTimer=setTimeout(schedule,560);
  });
  function warmSwipeBack() {
    if (chatBackPending || !canMoveChat()) return null;
    var list = chat?.querySelector(".chat-msgs");
    if (!list?.animate || (S.mode !== "room" && !S.cur)) return null;
    // Insert and lay out the saved inbox during an idle moment in the open
    // chat, not during the drag or release. It stays hidden and inert until
    // Back takes ownership, without disturbing the document's scroll.
    var stage = stageInboxReturn(true);
    if (!stage) return null;
    var prep = {stage:stage, list:list, epoch:threadEpoch, active:true};
    prep.discard = function () {
      if (!prep.active) return;
      prep.active = false;
      if(warmBack===prep)warmBack=null;
      chatMotions.delete(prep.discard);
      stage.node.remove();
      stage.restore();
    };
    chatMotions.add(prep.discard);
    return prep;
  }
  function animateBackToInbox(dragRows) {
    if (chatBackPending) return true;
    var list = chat?.querySelector(".chat-msgs");
    if (!canMoveChat() || !list?.animate || (S.mode !== "room" && !S.cur)) return false;
    var prepared = warmBack;
    var ready = prepared?.active && prepared.list===list && prepared.epoch===threadEpoch &&
      prepared.stage.node.isConnected && savedInboxFrame?.viewport===innerWidth &&
      !document.documentElement.matches(".mp-kb,.mp-chat-keyboard-transit") ? prepared.stage : null;
    if (ready) {
      prepared.active = false;
      warmBack = null;
      chatMotions.delete(prepared.discard);
      ready.node.removeAttribute("data-swipe-warming");
    } else prepared?.discard?.();
    cancelChatMotion();
    var epoch = threadEpoch, animations = [], timer, ended = false, resolveBack;
    var rows = dragRows?.filter(function(node){return node.parentNode===list;});
    if (!rows?.length) rows = visibleTimelineRows(list);
    var timeline = rows || [list];
    var x = Math.max(0, parseFloat(timeline[0].style.translate) || 0);
    var opacity = rows && rows.map(function(node){return getComputedStyle(node).opacity;});
    var stage=ready || stageInboxReturn(false), glide, duration=stage?340:168;
    var dock, dockWasInert;
    // Only the timeline travels. The real inbox begins its short glide on
    // release, before the chat disappears, and stays mounted at the swap.
    var nodes = timeline.concat(chat.querySelector(".chat-inputrow"), S.cur ? pane.querySelector(".dmx-head") : chat.querySelector(".dmx-room-nav"));
    function end(commit) {
      if (ended) return;
      ended = true; chatBackPending = false; finishPendingBack = null;
      clearTimeout(timer);
      chatMotions.delete(cancel);
      commit=commit && !document.hidden && threadEpoch===epoch && chat.closest("#journal.on");
      if (commit) backToInbox(true,stage);
      else if(stage) {
        stage.node.remove();
        stage.restore();
      }
      if (dock) {
        chat.removeAttribute("data-dmx-dock-return");
        dock.inert = dockWasInert;
      }
      animations.forEach(function(a){a.cancel();});
      backSettled = null;
      resolveBack?.();
      if (!commit && S.cur && threadEpoch === epoch && !document.hidden) scheduleLivePaint();
    }
    function cancel(){end(false);}
    try {
      nodes.forEach(function(node,i){
        if(!node?.animate)return;
        // Continue from the last painted drag. Use complementary curves for
        // both surfaces so even a slow frame never exposes an empty screen.
        var message=i<timeline.length, alpha=message && opacity ? Number(opacity[i]) : 1;
        var from=message?{translate:x+"px 0",opacity:alpha}:{opacity:1};
        var to={opacity:stage?0:alpha*.62};
        if(message)to.translate=(x+18)+"px 0";
        var a=node.animate([from,to],{duration:duration,easing:"cubic-bezier(.24,.58,.32,1)",fill:"both"});
        a.id = i===0 ? "dm-swipe-release" : message ? "dm-swipe-release-row" : "dm-swipe-release-chrome";
        animations.push(a);
      });
      if(stage) {
        // Replace the warm opacity with the WAAPI start value in this same
        // task. Never expose an intervening fully visible inbox frame.
        if (ready) { ready.node.style.opacity = ""; ready.node.style.visibility = ""; }
        // Reuse the already painted canvas through the glide. Mounting it
        // again would force layout between outgoing and incoming animations.
        if (!stage.node.querySelector(".dmx-world canvas[data-ready]")) mountInboxGlobe();
        glide=stage.node.animate([
          {opacity:0,translate:"-16px 0px"},
          {opacity:1,translate:"0px 0px"}
        ],{duration:duration,easing:"cubic-bezier(.24,.58,.32,1)",fill:"both"});
        glide.id="dm-chat-return";
        animations.push(glide);
        // Reveal the actual dock during the same handoff, not one full
        // animation later when the conversation flag finally clears.
        var nav=document.querySelector("html.mp-bnav #mp-dock.is-ready:not(.is-profile-bar)");
        if (nav?.animate) {
          dock=nav;
          dockWasInert=dock.inert;
          dock.inert=true;
          chat.setAttribute("data-dmx-dock-return","");
          var dockFade=dock.animate([
            {opacity:0},
            {opacity:0,offset:.56,easing:"cubic-bezier(.24,.58,.32,1)"},
            {opacity:1}
          ],{duration:duration,fill:"both"});
          dockFade.id="dm-chat-return-dock";
          animations.push(dockFade);
        }
      }
    } catch (_) { cancel(); return false; }
    chatBackPending = true;
    backSettled = new Promise(function(resolve){resolveBack = resolve;});
    finishPendingBack = function(){end(true);};
    chatMotions.add(cancel);
    Promise.all(animations.map(function(a){return a.finished;})).then(function(){end(true);},cancel);
    timer = setTimeout(function(){end(true);},duration+300);
    // Dismiss the native keyboard with a committed Back, not after the
    // inbox handoff. Canceled drags never start this release.
    blurDepartingComposer();
    return true;
  }
  function requestBack() {
    // Taps and keyboard activation start the same release as a committed
    // swipe, at the timeline's rest position if there was no finger drag.
    if (!animateBackToInbox()) backToInbox();
  }
  function blurDepartingComposer() {
    var active = document.activeElement;
    if (active?.closest(".chat-inputrow")) active.blur();
  }
  var warmDMLanes = new Set();
  function backToInbox(fromSwipe,stage) {
    blurDepartingComposer();
    var departed = S.mode==="dms" && S.cur!==GRIM_LANE ? S.cur : null;
    setMode("dms", null, null, fromSwipe === true,stage);
    if (!departed) return;
    var epoch=threadEpoch;
    warmDMLanes.delete(departed);
    warmDMLanes.add(departed);
    // Let two recent conversations stay warm. As more open, move old DOM
    // back into the same history store in small slices while in the inbox.
    var queue=[{id:departed,evict:false}];
    function collectOld() {
      var stale=Array.from(warmDMLanes).slice(0,-2);
      stale.forEach(function(id){queue.push({id:id,evict:true});});
    }
    collectOld();
    function park(){
      if (epoch!==threadEpoch || document.hidden || S.cur || S.mode!=="dms" || !chat?.closest("#journal.on")) return;
      if (document.documentElement.matches(".mp-kb,.mp-chat-keyboard-transit") || window.MPMotion?.busy()) {
        setTimeout(schedule,140);return;
      }
      var next=queue[0];
      if (!next) return;
      if (!C().parkInactiveDM?.(next.id,next.evict)) queue.shift();
      if (next.evict && !chat.querySelector('.chat-msg[data-dm="'+CSS.escape(next.id)+'"]')) warmDMLanes.delete(next.id);
      if (queue.length) schedule();
    }
    function schedule(){
      if (window.requestIdleCallback) requestIdleCallback(park,{timeout:580});
      else setTimeout(park,64);
    }
    setTimeout(schedule,245);
  }
  function setMode(m, id, origin, fromSwipe, stage) {
    if (!mount()) return;
    paintPill();
    var wasRoom = S.mode === "room", previous = S.cur;
    var returning = wasRoom || !!previous;
    cancelChatMotion();
    clearChatSkeleton();
    closeDrop(); closeInboxActions(); threadEpoch++;
    if (m === "room") saveInbox();
    S.mode = m === "dms" ? "dms" : "room";
    chat.classList.toggle("dmx-on", S.mode === "dms");
    if (S.mode === "room") {
      stopInboxWink();
      S.cur = null; markGlobeRead(); pane.replaceChildren(); paintFilter(); paintPill();
      document.dispatchEvent(new Event("mp-chat-open-room"));
      var list = chat.querySelector(".chat-msgs");
      var roomHead = chat.querySelector(".dmx-room-nav .dmx-globe-info");
      enterChrome(roomHead, 0, 8, 290, .25, "dm-chat-room-enter", "cubic-bezier(.22,.58,.3,1)", .98);
      enterChrome(list, 0, 0, 256, .62, "dm-chat-timeline", "cubic-bezier(.22,.58,.3,1)");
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
    if (reused) {
      if (stage && stage.node===savedInbox && savedInbox.parentNode===pane) {
        // Removing siblings does not detach the painted, animated inbox.
        Array.from(pane.children).forEach(function(node){if(node!==savedInbox)node.remove();});
        stage.restore();
      } else if (savedInbox.parentNode !== pane) pane.replaceChildren(savedInbox);
      savedInbox = null;
      savedInboxFrame = null;
      if (!fromSwipe) { paintGlobePresence(); mountInboxWink(); }
    }
    if (!returning || !reused) renderInbox();
    window.scrollTo({top:inboxScroll,left:0,behavior:"instant"});
    var deferRefresh = false;
    if (returning) {
      // Both paths use the real inbox at its original scroll position.
      var glide = !stage && enterChrome(pane.querySelector(".dmx-inbox"),-24,0,fromSwipe ? 324 : 236,fromSwipe ? .86 : .56,
        "dm-chat-return",fromSwipe ? "cubic-bezier(.22,.61,.36,1)" : "cubic-bezier(.22,.58,.3,1)");
      if (reused) {
        var returnEpoch = threadEpoch;
        function refresh() {
          if (inboxReturnMotion === glide) inboxReturnMotion = null;
          if (S.mode !== "dms" || S.cur || threadEpoch !== returnEpoch) return;
          renderInbox(); mountInboxGlobe();
          if (fromSwipe) refreshInboxIfStale();
        }
        // Don't rebuild the inbox underneath its final frames.
        if (stage) {
          nextChatPaint().then(refresh);
          deferRefresh = true;
        } else if (fromSwipe && glide) {
          inboxReturnMotion = glide;
          function afterPaint() { nextChatPaint().then(refresh); }
          glide.finished.then(afterPaint,afterPaint);
          deferRefresh = true;
        } else {
          if (fromSwipe) { paintGlobePresence(); mountInboxWink(); }
          setTimeout(refresh,245);
        }
      }
      var from = returnFocus;
      if (from && (from.matches("[data-open]") || from.matches(".dmx-globe-row")) &&
          from.isConnected && from.dataset.keyboardOpen === "1") from.focus({preventScroll:true});
      returnFocus = null;
    }
    if (!deferRefresh) refreshInboxIfStale();
  }
  function refreshInboxIfStale() {
    // The socket keeps a recently fetched inbox current; don't refetch on each Back.
    if (!inboxReady || loadError || Date.now() - inboxSyncedAt > 10000) load();
  }
  function load() {
    var user=low((me()||{}).username);
    if(!user){paintPill();return Promise.resolve();}
    if(account!==user)paintPill();
    if(loading&&loadedUser===user)return loading;
    if(loadedUser&&loadedUser!==user){S.threads=[];S.cur=null;}
    loadedUser=user;var rev=revision;
    var request=api("/api/dms").then(function(j){
      if(low((me()||{}).username)!==user)return;
      if(!j||!j.ok||!Array.isArray(j.threads))throw Error("unavailable");
      loadError=false;inboxReady=true;inboxSyncedAt=Date.now();
      // Merge around newer live events/read receipts rather than issuing another inbox fetch.
      var old=S.threads,seen=new Set();
      const previousById = new Map(old.map(item => [item.id, item]));
      S.threads=j.threads.filter(function(t){return !(revoked.has(t.id)&&Number.isSafeInteger(t.membersV)&&t.membersV<=revoked.get(t.id))&&!((versions[t.id]||0)>rev&&!previousById.has(t.id));}).map(function(t){seen.add(t.id);var newer=previousById.get(t.id);if(newer&&((versions[t.id]||0)>rev||(newer.membersV||0)>(t.membersV||0)||(newer.clearVersion||0)>(t.clearVersion||0)))return newer;forgetClearedRows(t,newer);revoked.delete(t.id);noteUnreadSnapshot(t);return keepNewerPreview(t,newer);});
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
  function markGlobeRead(through) {
    var g = globeState();
    if (!globeVisible() || (g.latest <= g.seen && !g.pending.size)) return false;
    if ((through || C().visiblePublicTail?.() || 0) < g.latest) return false;
    var ids = g.latest === g.seen && g.seenAt ? [...g.seenAt] : [];
    g.pending.forEach(function(ts,id) { if (ts === g.latest) ids.push(id); });
    g.seen = g.latest;
    g.seenAt = ids.length && ids.length < globeMaxUnread && g.pending.size < globeMaxUnread ? new Set(ids) : null;
    g.pending.clear();
    saveGlobeState(g);
    paintGlobePresence();
    return true;
  }
  document.addEventListener("mp-globe-tail-visible",function(event){markGlobeRead(event.detail);});
  function globeVisible() { return !document.hidden && !chatBackPending && S.mode === "room" && observedPage?.classList.contains("on"); }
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
    // This notification is emitted before inserting the new row. A tail
    // from the same timestamp may still be on screen; only the post-layout
    // visibility event is allowed to acknowledge the fresh IDs.
    saveGlobeState(g);
    paintGlobePresence();
    if (globeVisible()) C().refreshPublicSeen?.();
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
      var people = presence ? Array.from(presence.values()) : [];
      var visible = people.filter(function(m){return !window.mpHide?.is?.(m.username);});
      var shown=visible.slice(0,3), extra=visible.length-shown.length;
      room.hidden=!presence;
      var key=JSON.stringify([shown.map(function(m){return [m.username,avUrl(m)];}),extra]);
      if(room._dmxPresenceKey!==key){
        room._dmxPresenceKey=key;
        room.innerHTML='<i class="dmx-presence-dot'+(visible.length?' is-live':'')+'" aria-hidden="true"></i><span class="dmx-room-count">'+visible.length+'</span>';
        room.setAttribute("role","img");
        room.setAttribute("aria-label",visible.length+" online"+(shown.length?": "+shown.map(function(m){return "@"+m.username;}).join(", "):"")+(extra?" and "+extra+" others":""));
      }
    }
  }
  document.addEventListener("mp-chat-online-count",function(){paintGlobePresence();refreshPresence(true);});
  window.addEventListener("mp-hidden-change",function(){paintGlobePresence();paintPinnedBubbles();});
  document.addEventListener("mp-chat-view-change",function(){refreshPresence(false);if(S.mode==="room"){paintGlobeBell();updateGlobeMute(true);}});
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

  var CHATS_SWEEP_W = 336, CHATS_SWEEP_H = 90, CHATS_SWEEP_COLUMNS = 8, CHATS_SWEEP_FRAMES = 88;
  // Keep the prior canvas as a fallback if the new renderer cannot load.
  /* Regular text title (dc, Dec 24): the dotted Chats wordmark is reverted. */
  var CHATS_LED = '';
  var inboxTitleObserver = null, inboxTitleViewObserver = null, inboxTitle = null;
  var inboxTitleSettle = 0, inboxTitlePulse = 0, inboxTitleEpoch = 0, inboxTitleScrollUntil = 0, inboxTitleSuspended = false;
  var inboxTitleMotion = matchMedia("(prefers-reduced-motion: reduce)");
  var inboxTitleAtlas = null, inboxTitleCanvas = null, inboxTitleLastFrame = -1;
  function stopInboxTitlePulse() {
    clearTimeout(inboxTitlePulse);
    inboxTitlePulse = 0;
  }
  function paintInboxTitleFrame(frame) {
    if (frame === inboxTitleLastFrame || !inboxTitleAtlas?.ready || !inboxTitleCanvas) return;
    var x = (frame % CHATS_SWEEP_COLUMNS) * CHATS_SWEEP_W;
    var y = Math.floor(frame / CHATS_SWEEP_COLUMNS) * CHATS_SWEEP_H;
    inboxTitleCanvas.clearRect(0,0,CHATS_SWEEP_W,CHATS_SWEEP_H);
    inboxTitleCanvas.drawImage(inboxTitleAtlas.image,x,y,CHATS_SWEEP_W,CHATS_SWEEP_H,0,0,CHATS_SWEEP_W,CHATS_SWEEP_H);
    inboxTitleLastFrame = frame;
  }
  function stepInboxTitlePulse() {
    inboxTitlePulse = 0;
    var title = inboxTitle;
    if (inboxTitleSuspended || document.hidden || inboxTitleMotion.matches || !title?.isConnected ||
        !title.hasAttribute("data-visible") || !title.closest("#journal.on") ||
        performance.now() < inboxTitleScrollUntil) return;
    var elapsed = performance.now() - inboxTitleEpoch;
    paintInboxTitleFrame((Math.floor(elapsed/50)+15) % CHATS_SWEEP_FRAMES);
    // One tiny raster blit, capped at 20 fps, including inside iOS installed apps.
    inboxTitlePulse = setTimeout(stepInboxTitlePulse,50);
  }
  function readyInboxTitle() {
    var title = inboxTitle;
    if (!title?.isConnected || !inboxTitleAtlas?.ready || !inboxTitleCanvas) return;
    paintInboxTitleFrame(inboxTitleMotion.matches ? 0 : 15);
    title.setAttribute("data-art-ready","");
    title.parentNode?.classList.add("dmx-chats-art-ready");
    syncInboxTitle();
  }
  function loadInboxTitleAtlas() {
    var title = inboxTitle;
    if (!title?.isConnected || !inboxTitleCanvas) return;
    var theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    if (inboxTitleAtlas?.theme === theme) return readyInboxTitle();
    stopInboxTitlePulse();
    title.removeAttribute("data-art-ready");
    title.parentNode?.classList.remove("dmx-chats-art-ready");
    inboxTitleLastFrame = -1;
    var image = new Image();
    var request = inboxTitleAtlas = {theme:theme,image:image,ready:false};
    image.onload = function () {
      if (inboxTitleAtlas !== request) return;
      request.ready = image.naturalWidth === CHATS_SWEEP_W * CHATS_SWEEP_COLUMNS &&
        image.naturalHeight === CHATS_SWEEP_H * CHATS_SWEEP_FRAMES / CHATS_SWEEP_COLUMNS;
      if (request.ready) readyInboxTitle();
    };
    image.src = "/img/chats-sweep-v13-" + theme + ".webp";
  }
  function syncInboxTitle() {
    var title = inboxTitle;
    if (!title?.isConnected) { stopInboxTitlePulse(); return; }
    var visible = false;
    if (!inboxTitleSuspended && !document.hidden && title.hasAttribute("data-art-ready") && title.closest("#journal.on")) {
      var box = title.getBoundingClientRect();
      var viewport = window.visualViewport;
      var top = viewport ? viewport.offsetTop : 0, left = viewport ? viewport.offsetLeft : 0;
      visible = box.width > 0 && box.height > 0 && box.bottom > top && box.right > left &&
        box.top < top + (viewport ? viewport.height : window.innerHeight) &&
        box.left < left + (viewport ? viewport.width : window.innerWidth);
    }
    title.toggleAttribute("data-visible",visible);
    if (inboxTitleMotion.matches) {
      stopInboxTitlePulse();
      paintInboxTitleFrame(0);
    } else if (!visible || performance.now() < inboxTitleScrollUntil) stopInboxTitlePulse();
    else if (!inboxTitlePulse) stepInboxTitlePulse();
  }
  function queueInboxTitleSync() {
    if (!inboxTitle?.isConnected) return;
    clearTimeout(inboxTitleSettle);
    inboxTitleSettle = setTimeout(syncInboxTitle,185);
  }
  function settleInboxTitleAfterScroll() {
    if (!inboxTitle?.isConnected) return;
    inboxTitleScrollUntil = performance.now() + 170;
    queueInboxTitleSync();
  }
  function resumeInboxTitle() {
    inboxTitleSuspended = false;
    inboxTitleScrollUntil = 0;
    syncInboxTitle();
  }
  function suspendInboxTitle() {
    inboxTitleSuspended = true;
    stopInboxTitlePulse();
    clearTimeout(inboxTitleSettle);
    inboxTitle?.removeAttribute("data-visible");
  }
  function watchInboxTitle(title) {
    if (!title) return;
    stopInboxTitlePulse();
    inboxTitle = title;
    inboxTitleCanvas = title.getContext("2d");
    inboxTitleLastFrame = -1;
    inboxTitleEpoch = performance.now();
    loadInboxTitleAtlas();
    if (!inboxTitleViewObserver) {
      inboxTitleViewObserver = new MutationObserver(function(records){
        if (records.some(function(record){return record.attributeName === "data-theme";})) loadInboxTitleAtlas();
        else syncInboxTitle();
      });
      var journal = title.closest("#journal");
      if (journal) inboxTitleViewObserver.observe(journal,{attributes:true,attributeFilter:["class"]});
      inboxTitleViewObserver.observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
      document.addEventListener("visibilitychange",syncInboxTitle);
      window.addEventListener("pageshow",resumeInboxTitle);
      window.addEventListener("pagehide",suspendInboxTitle);
      window.addEventListener("resize",queueInboxTitleSync,{passive:true});
      window.addEventListener("scroll",settleInboxTitleAfterScroll,{capture:true,passive:true});
      window.visualViewport?.addEventListener("resize",queueInboxTitleSync,{passive:true});
      inboxTitleMotion.addEventListener("change",syncInboxTitle);
    }
    if (window.IntersectionObserver) {
      if (!inboxTitleObserver) inboxTitleObserver = new IntersectionObserver(syncInboxTitle);
      inboxTitleObserver.disconnect();
      inboxTitleObserver.observe(title);
    }
  }
  var inboxWinkStop = null;
  function stopInboxWink() {
    if (inboxWinkStop) inboxWinkStop();
    inboxWinkStop = null;
  }
  function mountInboxWink() {
    if (inboxWinkStop || !pane || S.mode !== "dms" || S.cur) return;
    var holder = pane.querySelector(".dmx-inbox-loading");
    if (holder && window.MPPullRefresh?.mountWink) inboxWinkStop = MPPullRefresh.mountWink(holder);
  }
  function canPullInbox() {
    return !!(chat?.closest("#journal.on") && me() && S.mode === "dms" && !S.cur &&
      (inboxReady || loadError) && pane?.querySelector(".dmx-inbox") &&
      !document.querySelector(".mp-profile-bar,.chat-sheet-backdrop,.dmx-scrim"));
  }
  var inboxPullHooked = false;
  function registerInboxPull() {
    mountInboxWink();
    if (inboxPullHooked || !window.MPPullRefresh?.attach) return;
    inboxPullHooked = true;
    MPPullRefresh.attach({
      isActive: canPullInbox,
      content: function () { return pane?.querySelector(".dmx-inbox"); },
      singleWink: true,
      refresh: function () { if (canPullInbox()) return load(); }
    });
  }
  document.addEventListener("mp-pull-refresh-ready", registerInboxPull);
  registerInboxPull();
  var pinTyping = new Map(), pinTypingTimer = 0, watchedPinKey = "";
  function watchedPins() {
    if(!me() || document.hidden || S.mode!=="dms" || S.cur || !chat?.closest("#journal.on")) return [];
    return Array.from(pane?.querySelectorAll(".dmx-pinned-tile[data-open]") || [],function(b){return b.dataset.open;})
      .filter(function(id){return /^[a-z0-9-]{6,40}$/.test(id);}).slice(0,24).sort();
  }
  function announceWatchedPins() {
    var key=watchedPins().join(",");
    if(key===watchedPinKey)return;
    watchedPinKey=key;
    document.dispatchEvent(new Event("mp-dm-pin-watch-change"));
  }
  function expirePinTyping() {
    clearTimeout(pinTypingTimer);
    var now=Date.now(), next=Infinity;
    pinTyping.forEach(function(users,id){
      users.forEach(function(until,user){if(until<=now)users.delete(user);else next=Math.min(next,until);});
      if(!users.size)pinTyping.delete(id);
    });
    paintPinnedBubbles();
    if(next<Infinity)pinTypingTimer=setTimeout(expirePinTyping,Math.max(1,next-now));
  }
  function receivePinTyping(id, user) {
    user=low(user);
    if(!user || user===low(me()?.username) || window.mpHide?.is?.(user) || !watchedPins().includes(id) ||
       !others(thread(id)||{}).some(function(member){return low(member.username)===user;}))return;
    var users=pinTyping.get(id)||new Map();
    users.set(user,Date.now()+7400);pinTyping.set(id,users);
    expirePinTyping();
  }
  function updatePinBubble(tile, kind, text) {
    var state = tile._mpPinBubble || (tile._mpPinBubble = {key:""});
    var key = kind+":"+text;
    if(state.key===key)return;
    state.key=key;state.nextKind=kind;state.nextText=text;
    var motion=tile.isConnected&&!tile.closest("[inert]")&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
    function show() {
      state.exit=null;state.bubble?.remove();state.bubble=null;
      if(!state.nextKind)return;
      var node=document.createElement("span"), inner=document.createElement("span");
      node.className="dmx-pinned-preview"+(state.nextKind==="typing"?" dmx-pinned-typing":"");
      node.setAttribute("aria-hidden","true");
      if(state.nextKind==="typing") { inner.className="dmx-pin-dots";inner.innerHTML="<i></i><i></i><i></i>"; }
      else inner.textContent=state.nextText;
      node.append(inner);tile.append(node);state.bubble=node;
      if(motion && node.animate) {
        var enter=node.animate([{opacity:0,translate:"0 5px",scale:.9},{opacity:1,translate:"0 0",scale:1}],
          {duration:220,easing:"cubic-bezier(.2,.68,.25,1)"});
        enter.id="dm-pin-bubble-in";
      }
    }
    if(!motion || !state.bubble?.animate){state.exit?.cancel();show();return;}
    if(state.exit)return;
    var old=state.bubble, opacity=getComputedStyle(old).opacity;
    old.getAnimations().forEach(function(a){a.cancel();});
    var exit=old.animate([{opacity:opacity},{opacity:0,translate:"0 4px",scale:.93}],
      {duration:145,easing:"cubic-bezier(.35,0,.35,1)",fill:"forwards"});
    exit.id="dm-pin-bubble-out";state.exit=exit;
    exit.finished.then(function(){if(state.exit===exit)show();},function(){});
  }
  function paintPinnedBubbles(root) {
    if(!me())return;
    var owner=low(me().username), now=Date.now();
    (root||pane)?.querySelectorAll(".dmx-pinned-tile[data-open]").forEach(function(tile){
      var id=tile.dataset.open,t=thread(id);
      if(!t)return;
      var count=Math.max(0,Number(t.unread)||0),last=t.last,sender=low(last?.user);
      var words=count&&sender&&sender!==owner?String(last.text||(last.media?"Attachment":"")).trim().split(/\s+/).filter(Boolean):[];
      var preview=words.slice(0,3).join(" ")+(words.length>3?"…":"");
      var typers=pinTyping.get(id), typing="";
      if(typers)for(var [user,until] of typers)if(until>now&&!window.mpHide?.is?.(user)&&others(t).some(function(m){return low(m.username)===user;})){typing=user;break;}
      var label=title(t)+(count?", "+count+" unread":"")+(typing?", "+typing+" is typing":preview?", "+preview:"");
      if(tile.getAttribute("aria-label")!==label)tile.setAttribute("aria-label",label);
      tile.classList.toggle("unread",!!count);
      updatePinBubble(tile,typing?"typing":preview?"preview":"",typing||preview);
    });
  }
  // Keep the actual pinned nodes mounted while inbox rows refresh. Moving or
  // replacing the avatar would cut off the bubble's exit animation.
  // Each container owns its own keyed views. Reuse the actual nodes, including
  // decoded avatars, gesture targets and hydrated badges. Never serialize
  // live DOM (a menu can be open inside a row).
  const inboxViews = new WeakMap();
  function reconcileInbox(parent, entries, first = null) {
    const previous = inboxViews.get(parent) || new Map();
    const next = new Map();
    // Remove obsolete nodes first. A stale first row must never cause
    // every following conversation to be moved around it.
    const desired = new Map(entries);
    for (const [key, view] of previous) {
      if (desired.get(key) !== view.markup && view.node.parentNode === parent) {
        view.node.remove();
      }
    }
    let cursor = first ? first.nextElementSibling : parent.firstElementChild;
    for (const [key, markup] of entries) {
      let view = previous.get(key);
      if (!view || view.markup !== markup) {
        const template = document.createElement("template");
        template.innerHTML = markup;
        view = {markup, node:template.content.firstElementChild};
      }
      if (cursor !== view.node) parent.insertBefore(view.node, cursor);
      cursor = view.node.nextElementSibling;
      next.set(key, view);
    }
    while (cursor) {
      const stale = cursor;
      cursor = cursor.nextElementSibling;
      stale.remove();
    }
    inboxViews.set(parent, next);
  }
  // The inbox API ships lightweight member cards. Only hydrate badges for
  // visible people, using the same public-profile cache as the DM info pill.
  var inboxBadgeObserver, inboxBadgeQueue=new Set(), inboxBadgeActive=0;
  function inboxBadgeMarkup(peer, boxed) {
    return peer?.username ? '<span class="dmx-inbox-badge'+(boxed?" mp-cd-box":"")+'" data-badge-user="'+esc(low(peer.username))+'" hidden></span>' : "";
  }
  function setInboxBadge(slot, html) {
    if(slot._badgeHTML===html)return;
    slot._badgeHTML=html;slot.innerHTML=html;slot.hidden=!html;
    slot.querySelectorAll("svg").forEach(function(svg){svg.setAttribute("data-ph","skip");});
  }
  function paintInboxBadge(name, html) {
    pane?.querySelectorAll('.dmx-inbox-badge[data-badge-user="'+CSS.escape(name)+'"]').forEach(function(slot){setInboxBadge(slot,html);});
  }
  function pumpInboxBadges() {
    if(document.hidden || S.cur || S.mode!=="dms" || !chat?.closest("#journal.on")){inboxBadgeQueue.clear();return;}
    while(inboxBadgeActive<3 && inboxBadgeQueue.size){
      var name=inboxBadgeQueue.values().next().value;inboxBadgeQueue.delete(name);
      if(!pane?.querySelector('.dmx-inbox-badge[data-badge-user="'+CSS.escape(name)+'"]'))continue;
      var entry=readPeerBadge({username:name});
      if(!entry)continue;
      paintInboxBadge(name,entry.html);
      if(!entry.pending)continue;
      inboxBadgeActive++;
      entry.promise.finally(function(){inboxBadgeActive--;pumpInboxBadges();});
    }
  }
  function trackInboxBadges() {
    if(!pane || S.cur || S.mode!=="dms" || !C().badgeFor)return;
    if(!inboxBadgeObserver && typeof IntersectionObserver==="function"){
      inboxBadgeObserver=new IntersectionObserver(function(records){
        records.forEach(function(record){
          if(!record.isIntersecting)return;
          inboxBadgeObserver.unobserve(record.target);
          var name=record.target.querySelector(".dmx-inbox-badge")?.dataset.badgeUser;
          if(name)inboxBadgeQueue.add(name);
        });
        pumpInboxBadges();
      });
    }
    inboxBadgeObserver?.disconnect();
    pane.querySelectorAll(".dmx-inbox-badge[data-badge-user]").forEach(function(slot){
      var name=slot.dataset.badgeUser,entry=soloBadges.get(name);
      if(entry)setInboxBadge(slot,entry.html);
      if(entry?.pending || (entry && entry.until>Date.now()))return;
      // Observe the portrait/name rather than the initially hidden badge.
      if(inboxBadgeObserver)inboxBadgeObserver.observe(slot.parentElement);
      else inboxBadgeQueue.add(name);
    });
    pumpInboxBadges();
  }
  function renderInbox() {
    if (!pane || !me() || inboxReturnMotion) return;
    // A live preview update must not remove Safari's touch target mid-tap.
    if (Date.now() < inboxTouchUntil) {
      clearTimeout(inboxTouchRefresh);
      inboxTouchRefresh=setTimeout(function(){if(S.mode==="dms"&&!S.cur)renderInbox();},inboxTouchUntil-Date.now()+12);
      return;
    }
    var active = document.activeElement;
    var key = pane.contains(active) ? active.getAttribute("data-open") || active.getAttribute("data-filter") || active.getAttribute("data-act") : null;
    var owner = low(me().username);
    var prefs = inboxPrefs(inboxPrefsKey());
    var filtered = S.threads.filter(function (t) {
      return !isRemovedFromInbox(t, prefs.removed) &&
        (inboxFilter === "all" || (inboxFilter === "groups" ? t.kind === "group" : t.kind !== "group"));
    });
    function row(t) {
      var faces = others(t), group = t.kind === "group";
      var last = t.last, sender = last && last.user;
      var prefix = sender && low(sender) === owner ? "You: " : sender && group ? sender + ": " : "";
      var snippet = last ? (last.text || (last.media ? "Attachment" : "New message")) : "Say hi";
      var time = last?.ts || t.lastTs, n = Math.max(0, Number(t.unread) || 0);
      var members = group ? [...faces, ...(t.members || []).filter(function (m) { return low(m.username) === owner; })] : [], first = members.slice(0,3);
      var icon = group ? '<span class="dmx-group-orb">' + (inboxGroupFaces(first, 24, false) || I.group) + '</span>' :
        '<span class="dmx-inbox-portrait">'+av(faces[0] || {username:"?"},44,"dmx-preview-avatar")+inboxBadgeMarkup(faces[0],true)+'</span>';
      var otherFaces = inboxGroupFaces(members.slice(3), 17, true);
      return '<div class="dmx-row-shell"><button type="button" class="dmx-row' + (n ? ' unread' : '') + '" aria-haspopup="dialog" aria-keyshortcuts="Shift+F10" data-open="' + esc(t.id) + '">' + icon
        + '<span class="dmx-row-m"><b>' + esc(title(t)) + '</b><small>' + esc(prefix) + previewText(snippet) + '</small>' + otherFaces + '</span><span class="dmx-row-r">'
        + (time ? '<small class="dmx-recent-time">' + I.recent + '<span>' + ago(time) + '</span></small>' : '') + (n ? '<span class="dmx-badge" aria-label="' + n + ' unread">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</span></button></div>';
    }
    function pinnedTile(t) {
      var faces = others(t), name = title(t), paired = t.kind === "group" && faces.length === 2;
      var icon = t.kind === "group" ? inboxGroupFaces(faces.slice(0,3), 27, false) || I.group :
        av(faces[0] || { username: "?" }, 80, "dmx-preview-avatar");
      return '<div class="dmx-row-shell dmx-pinned-shell"><button type="button" class="dmx-row dmx-pinned-tile" aria-label="' +
        esc(name) + '" aria-haspopup="dialog" aria-keyshortcuts="Shift+F10" data-open="' + esc(t.id) +
        '"><span class="dmx-pinned-avatar' + (paired ? " dmx-pin-pair" : "") + '" aria-hidden="true">' + icon + '</span><span class="dmx-pinned-title"><span class="dmx-pinned-name">' +
        esc(name) + '</span>' + (t.kind==="group"?"":inboxBadgeMarkup(faces[0])) + '</span></button></div>';
    }
    var pins = filtered.filter(t=>prefs.pins.has(t.id));
    var chats = filtered.filter(t=>!prefs.pins.has(t.id));
    var grim = inboxFilter !== "groups" && window.MPGrimDM?.makeTile?.();
    var hasPins = pins.length || grim;
    const entries = [];
    if (loadError) entries.push(["error", '<p class="dmx-empty" role="status">Couldn’t load your chats. <button type="button" data-act="retry">Retry</button></p>']);
    if (hasPins) {
      entries.push(["pins", inboxSectionLabel("pinned","PINNED")], ["grid", '<div class="dmx-pinned-grid"></div>']);
      if (chats.length) entries.push(["inbox", inboxSectionLabel("inbox","INBOX")]);
    }
    for (const item of chats) entries.push(["thread:" + item.id, row(item)]);
    if (!entries.length) entries.push(["empty", !inboxReady ?
      '<div class="dmx-inbox-loading" role="status" aria-label="Loading chats"></div>' :
      '<p class="dmx-empty">' + (inboxFilter === "groups" ? "No group chats yet." : inboxFilter === "dms" ? "No direct messages yet." : "No conversations yet.") + '</p>']);
    var list = pane.querySelector(".dmx-inbox-rows");
    if (!list) {
      var filters = [["all","All",I.globe],["dms","DMs",I.msg],["groups","Groups",I.group]].map(function (item) {
        return '<button type="button" data-filter="' + item[0] + '">' + item[2].replace("<svg ",'<svg aria-hidden="true" ') + '<span>' + item[1] + '</span></button>';
      }).join("");
      pane.innerHTML = '<div class="dmx-inbox"><div class="dmx-inbox-h"><div class="dmx-inbox-title"><h2><span class="dmx-chats-label">Chats</span>' + CHATS_LED + '</h2></div><div class="dmx-inbox-actions">'
        + '<button type="button" class="dmx-new" data-act="new" aria-label="New message">' + I.plus + 'New</button>'
        + '</div></div><button type="button" class="dmx-row dmx-globe-row" data-act="room"><span class="dmx-world"><canvas aria-hidden="true"></canvas>' + WORLD + '</span><span class="dmx-row-m"><b>Globe</b><small class="dmx-globe-status" hidden><span class="dmx-globe-unread" role="img" hidden><i aria-hidden="true"></i><span class="dmx-globe-unread-num"></span></span><span class="dmx-globe-count" hidden><i aria-hidden="true"></i><span class="dmx-online-count" role="img"></span></span></small></span>' + LIVE_WAVE + '<span class="dmx-globe-next" aria-hidden="true">' + I.back + '</span></button>'
        + '<div class="dmx-inbox-filters" role="group" aria-label="Filter conversations">' + filters + '</div><div class="dmx-inbox-rows"></div></div>';
      list = pane.querySelector(".dmx-inbox-rows");
      mountInboxGlobe();
      watchInboxTitle(pane.querySelector(".dmx-chats-wordmark"));
    }
    pane.querySelectorAll(".dmx-inbox-filters button").forEach(function (button) {
      var on = button.dataset.filter === inboxFilter;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", String(on));
    });
    const visibleLabels = new Set(Array.from(list.querySelectorAll("[data-inbox-section]"), el=>el.dataset.inboxSection));
    const tiles = pins.map(item=>[item.id, pinnedTile(item)]);
    if (inboxWinkStop && !entries.some(([key])=>key==="empty" && !inboxReady)) stopInboxWink();
    reconcileInbox(list, entries);
    const grid = list.querySelector(".dmx-pinned-grid");
    if (grid) {
      if (grid._grimTile !== (grim || null)) {
        grid._grimTile?.remove();
        if (grim) grid.prepend(grim);
        grid._grimTile = grim || null;
      }
      reconcileInbox(grid, tiles, grid._grimTile);
    }
    if (inboxActions?.open) {
      const anchor = list.querySelector('[data-open="' + CSS.escape(inboxActions.dataset.threadId) + '"]');
      if (!anchor) closeInboxActions();
      else if (anchor.parentNode !== inboxActions.parentNode) anchor.parentNode.appendChild(inboxActions);
    }
    list.querySelectorAll("[data-inbox-section]").forEach(el=>{
      if (!visibleLabels.has(el.dataset.inboxSection)) el.dataset.sectionArrival = "";
    });
    mountInboxWink();
    paintPinnedBubbles();
    trackInboxBadges();
    announceWatchedPins();
    paintGlobePresence();
    queueWarmThread();
    if (key && !active.isConnected) Array.from(pane.querySelectorAll('button')).find(function (b) { return b.dataset.open === key || b.dataset.filter === key || b.dataset.act === key; })?.focus({preventScroll:true});
  }

  document.addEventListener("mp-grim-dm-ready", function () {
    if (S.mode === "dms" && !S.cur) renderInbox();
  });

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
  var startSequence=0;
  function start(names, ttl, _removedCall, current) {
    const request=++startSequence, epoch=threadEpoch;
    var owner=low((me()||{}).username);
    return api("/api/dms", { members: names, title: ttl || undefined }).then(function (j) {
      if(request!==startSequence || epoch!==threadEpoch || low((me()||{}).username)!==owner||(current&&!current()))return false;
      if (!j || !j.ok) { toast((j && j.error) || "Couldn't start that DM"); return false; }
      const next=j.thread;
      if(!next || !Array.isArray(next.members) || pendingClear.has(next.id) ||
          !next.members.some(member=>low(member.username)===owner) ||
          !names.every(name=>next.members.some(member=>low(member.username)===low(name))) ||
          next.members.length!==names.length+1 || next.kind!==(names.length===1?"dm":"group") ||
          !upsert(next)) return false;
      var key = inboxPrefsKey(), prefs = inboxPrefs(key);
      if (prefs.removed.delete(j.thread.id)) saveInboxPrefs(key, prefs);
      setMode("dms", j.thread.id);
      return true;
    }).catch(function () { toast("Couldn't start that DM"); return false; });
  }

  /* ---------- thread ---------- */
  function openThread(id, animate, origin) {
    if(id===GRIM_LANE&&!window.MPGrimDM?.available?.())return;
    var tile = animate === false ? null : captureChatTile(origin);
    cancelChatMotion();
    clearChatSkeleton();
    closeDrop();
    ++threadEpoch;
    S.cur = id;
    stopInboxWink();
    saveInbox();
    pane.innerHTML = '<div class="dmx-head"><div class="dmx-head-row"><button type="button" class="dmx-ib dmx-ib-soft" data-act="back" aria-label="Back to Chats">' + I.back + '</button><div class="dmx-head-center"><div class="dmx-head-avwrap"></div><span class="dmx-head-id dmx-name-pill"><span class="dmx-head-t"><b>Chat</b></span></span></div></div><div id="dmx-group-panel" class="dmx-drop" aria-hidden="true" inert><div class="dmx-drop-in"></div></div></div>';
    var list = chat.querySelector(".chat-msgs");
    if(id===GRIM_LANE){
      renderHead(true);paintFilter();
      if(animate!==false)enterConversation(pane.querySelector(".dmx-head"),list,tile);
      requestAnimationFrame(()=>{if(isGrim())C().scrollToLatest?.(true);});
      return;
    }
    var cached = list?.querySelector('.chat-msg[data-dm="' + CSS.escape(id) + '"]');
    // Build and mask the interactive shell before changing lanes. History starts
    // now, but the tap can paint before cached scrolling or a large batch lays out.
    showChatSkeleton(list, !!cached || historySeen.has(id));
    renderHead(true);
    paintFilter();
    var flight = animate !== false && enterConversation(pane.querySelector(".dmx-head"), list, tile);
    // The warm timeline is already in memory; seat it now and reveal it on
    // the next layout frame, rather than waiting through the cold paint gate.
    if (cached) finishChatSkeleton(true);
    // Start the fetch now, but keep the layout-heavy history batch out of
    // the visible handoff. Cached rows can still show immediately.
    // WebKit may cancel a stalled tile before its first frame. Start the
    // request now but give the shell one paint even when that flight ends
    // synchronously. Both waits run concurrently and have watchdogs.
    const shell = nextChatPaint();
    syncThread(id,true,flight ? Promise.all([flight,shell]) : shell);
    thread(id) || load();
  }
  function syncThread(id, initial, arrival) {
    if(!id || id===GRIM_LANE || S.mode!=="dms" || S.cur!==id || (!initial&&!threadVisible(id))) return;
    var epoch=threadEpoch, owner=low((me()||{}).username);
    if(!owner)return;
    if(historyRequest&&historyRequest.epoch===epoch&&historyRequest.owner===owner)return historyRequest.promise;
    var hadRows = !!chat.querySelector('.chat-msg[data-dm="' + CSS.escape(id) + '"]');
    var req={epoch:epoch,owner:owner}, requestedMembersV=thread(id)?.membersV||0, requestedMuteRev=muteRevision.get(id)||0;
    function current(){return epoch===threadEpoch&&S.cur===id&&S.mode==="dms"&&low((me()||{}).username)===owner;}
    lastHistorySync=Date.now();
    var warm = initial && !hadRows ? usableWarm(id,owner)?.snapshot : null;
    if (initial) dropWarmThread();
    // An in-flight speculative request must never gate an explicit tap.
    var snapshot = warm ? Promise.resolve(warm) : api(historyPath(id));
    // Race local history against the normal fetch. Never delay a fast response,
    // a handoff to a different account, or the opening animation.
    var settled = false;
    if (initial && !hadRows && !warm) {
      Promise.all([readRecent(owner,id),arrival]).then(function (pair) {
        var rows = pair[0];
        if (!rows?.length || settled || !current() || !threadVisible(id) || hasConfirmedRow(id)) return;
        provisional.set(id, rows.map(m => ({id:m.id, reactions:m.reactions})));
        C().dmIngest(id,rows,true);
        finishChatSkeleton(true);
      }).catch(function () {});
    }
    req.promise=Promise.all([snapshot,arrival]).then(async function(result){
      settled = true;
      // A catch-up response may arrive at finger-up or while Back is
      // animating. Do not mutate the outgoing transcript or move its anchor.
      // If navigation is canceled and the same lane survives, apply it then.
      if (backSettled) await backSettled;
      var j = result[0];
      if(!current())return;
      if(!j||!j.ok||!j.thread){
        if(initial)clearChatSkeleton();
        if(j&&j.error==="not found")forgetGroup(id,requestedMembersV,"That DM isn’t available");
        else if(initial){toast("That DM isn’t available");setMode("dms");}
        return;
      }
      // A successful response is usable only for the exact requested lane.
      if (j.thread.id!==id) throw Error("DM history lane mismatch");
      // A socket event may have arrived after this request's snapshot.
      // Keep its newer preview and don't discard any message already drawn.
      var prev=thread(id), snapshotTs=j.thread.lastTs||0;
      keepNewerPreview(j.thread,prev);
      if(prev&&(muteRevision.get(id)||0)>requestedMuteRev)
        ["notificationsMuted","notificationMuteMinutes","notificationsMutedUntil"].forEach(function(key){j.thread[key]=prev[key];});
      if(!upsert(j.thread)){if(initial)clearChatSkeleton();return;}
      if (!hadRows && !j.messages?.length) historySeen.add(id);
      else historySeen.delete(id);
      noteUnreadSnapshot({id:id,lastTs:snapshotTs});
      // Sample when the response arrives, not when the request starts: the
      // reader can scroll during catch-up, and batch ingestion doesn't pin.
      // Keep IDs across navigation and retries until a successful sync.
      var restored = provisional.get(id);
      var reading = (!initial || hadRows || restored) && captureReadingPosition(id);
      if (restored) {
        provisional.delete(id);
        C().dmReconcileRecent(id,restored,j.messages || []);
      }
      if (initial || restored) rememberRecent(owner,j);
      if(C().dmIngest)C().dmIngest(id,j.messages||[],true);
      mergeReceipts(id,j.seen);paintReceipts(id, false);
      if(initial || (prev?.membersV||0)!==(j.thread.membersV||0) || prev?.notificationsMuted!==j.thread.notificationsMuted||
        prev?.notificationsMutedUntil!==j.thread.notificationsMutedUntil||prev?.notificationMuteMinutes!==j.thread.notificationMuteMinutes)renderHead();
      if(initial && chatSkeleton) finishChatSkeleton();
      else restoreReadingPosition(id, reading);
      paintPill();
      markRead(id);
    }).catch(function(){settled=true;if(initial&&current()){clearChatSkeleton();toast("Couldn’t load messages yet. Retrying…");}}).finally(function(){if(historyRequest===req)historyRequest=null;});
    historyRequest=req;return req.promise;
  }
  var soloBadges = new Map();
  function readPeerBadge(peer) {
    var name=low(peer?.username);
    if(!name || !C().badgeFor)return null;
    var last=soloBadges.get(name);
    if(last?.pending || (last && Date.now()<last.until))return last;
    var entry={html:last?last.html:C().badgeFor(peer),pending:true,until:0};
    soloBadges.set(name,entry);
    if(soloBadges.size>160)soloBadges.delete(soloBadges.keys().next().value);
    entry.promise=api("/api/user/"+encodeURIComponent(name)).then(function(r){
      if(!r?.ok || low(r.user?.username)!==name)throw Error();
      entry.html=C().badgeFor(r.user);
      entry.until=Date.now()+90e3;
    }).catch(function(){entry.until=Date.now()+30e3;}).finally(function(){
      entry.pending=false;
      if(soloBadges.get(name)===entry)paintInboxBadge(name,entry.html);
    });
    return entry;
  }
  function readSoloBadge(peer, threadId) {
    var entry=readPeerBadge(peer);
    if(entry?.pending && entry.renderThread!==threadId){
      entry.renderThread=threadId;
      entry.promise.then(function(){
        var t=thread(S.cur);
        if(S.cur===threadId && t?.kind!=="group" && low(others(t||{}).at(0)?.username)===low(peer.username))renderHead(true);
      });
    }
    return entry?.html||"";
  }
  var soloInkMetrics = new Map(), soloMeasure;
  function seatSoloName(name) {
    if(!name)return;
    // Name and ID share the pill’s geometric axis with the badge and dot.
    // Shift only text ink, not the accessory boxes, to account for each
    // platform’s actual font metrics (including short lowercase handles).
    var label = name.textContent, style = getComputedStyle(name),
      font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(" "),
      key=font+":"+label, shift=soloInkMetrics.get(key);
    if(shift===undefined){
      try {
        soloMeasure ||= document.createElement("canvas").getContext("2d");
        soloMeasure.font=font;soloMeasure.textBaseline="alphabetic";
        var metrics=soloMeasure.measureText(label);
        shift=(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent-metrics.fontBoundingBoxAscent+metrics.fontBoundingBoxDescent)/2;
      } catch (_) {}
      shift=Number.isFinite(shift)?Math.max(-3,Math.min(3,shift)):0;
      if(soloInkMetrics.size>=100)soloInkMetrics.delete(soloInkMetrics.keys().next().value);
      soloInkMetrics.set(key,shift);
    }
    name.style.setProperty("--dmx-ink-nudge",shift+"px");
  }
  function renderHead(skipFilter) {
    var t = thread(S.cur), h = pane && pane.querySelector(".dmx-head-row");
    if(isGrim()&&h){
      h.closest(".dmx-head").classList.add("dmx-solo-head");
      window.MPGrimDM?.mount?.(chat,h,I.back);
      seatSoloName(h.querySelector(".dmx-solo-name"));
      if(!skipFilter)paintFilter();
      return;
    }
    if (!t || !h) return;
    var peers=others(t), o1=peers[0], g=t.kind==="group", open=!!pane.querySelector(".dmx-head.open"),
      person=presence&&o1&&presence.get(low(o1.username)), status=person?(person.status||"online"):presence?"offline":"unknown";
    var label={online:"Online",idle:"Away",away:"Away",dnd:"Do not disturb",offline:"Offline"}[status]||(person?"Online":"Status unavailable");
    var members=t.members.length, memberText=members+(members===1?" member":" members");
    var online=presence||peers.every(function(m){return typeof m.online==="boolean";})
      ? peers.filter(function(m){return presence?presence.has(low(m.username)):m.online===true&&m.status!=="invisible";}).length : null;
    var groupStats=memberText+(online!==null?", "+online+" online":"");
    var nameBadge = !g && readSoloBadge(o1,t.id);
    var soloUser = o1 ? low(o1.username) : "";
    var nameInner = g ? '<span class="dmx-head-t"><b>'+esc(title(t))+'</b></span>' :
      '<span class="dmx-head-t dmx-solo-meta"><b class="dmx-solo-name">'+esc(title(t))+'</b></span>';
    var nameBtn = g ?
      '<button type="button" class="dmx-head-id dmx-name-pill" data-act="edit" aria-controls="dmx-group-panel" aria-label="Edit group: '+esc(title(t))+', '+groupStats+'" aria-expanded="'+open+'">'+nameInner+'</button>' :
      '<button type="button" class="dmx-head-id dmx-name-pill" data-act="profile" data-user="'+esc(soloUser)+'" aria-label="View @'+esc(soloUser)+' profile, '+label+'">'+nameInner+'</button>';
    var avHtml = headAvatars(t);
    var key=t.id+":"+avHtml+":"+nameBtn+":"+g+":"+open;
    var hParent=h.closest(".dmx-head");hParent?.classList.toggle("dmx-solo-head",!g);
    if(h._dmxHeadKey!==key){
      var focus=document.activeElement, old=h.querySelector(".dmx-notify");
      h._dmxHeadKey=key;
      h.innerHTML='<button type="button" class="dmx-ib dmx-ib-soft" data-act="back" aria-label="Back to Chats">'+I.back+'</button>'+
        '<div class="dmx-head-center'+(g?' dmx-group-center':' dmx-solo-center')+'">'+
          '<div class="dmx-head-avwrap">'+avHtml+(g?'':'<span class="dmx-solo-badge" hidden></span>')+'</div>'+
          nameBtn+
        '</div>'+
        notifyBell(t.id,t);
      if(!g){
        seatSoloName(h.querySelector(".dmx-solo-name"));
      }
      if(old===focus)h.querySelector(".dmx-notify")?.focus({preventScroll:true});
    }
    var badge = h.querySelector(".dmx-solo-badge");
    if (badge && badge._markup !== nameBadge) {
      badge._markup = nameBadge;
      badge.innerHTML = nameBadge || "";
      badge.querySelectorAll("svg").forEach(function (svg) { svg.setAttribute("data-ph","skip"); });
      badge.hidden = !nameBadge;
    }
    paintNotifyBell(h.querySelector(".dmx-notify"),t.id,t);
    var hd = pane.querySelector(".dmx-head.open");
    hd && renderDrop(t);
    if (!skipFilter) paintFilter();
  }
  function confirmedRows(id) {
    if (!chat || !/^[a-z0-9-]{6,40}$/.test(id || "")) return [];
    return chat.querySelectorAll('.chat-msg[data-dm="' + id + '"][data-id]:not([data-id^="opt-"])[data-ts]');
  }
  function hasConfirmedRow(id) {
    for (const row of confirmedRows(id)) if (+row.dataset.ts > 0) return true;
    return false;
  }
  function mergeReceipts(id, seen) {
    if (!seen || typeof seen !== "object") return;
    var known = S.reads[id] || (S.reads[id] = Object.create(null));
    Object.keys(seen).forEach(function(name) {
      var at = Number(seen[name]);
      if (Number.isFinite(at) && at > (known[low(name)] || 0)) known[low(name)] = at;
    });
  }
  function captureReadingPosition(id) {
    if (!threadVisible(id)) return;
    return C().captureTranscriptPosition?.();
  }
  function restoreReadingPosition(id, reading) {
    if (reading && threadVisible(id)) C().restoreTranscriptPosition?.(reading);
  }
  function paintReceipts(id, preserve = true) {
    var t = thread(id);
    if (S.cur !== id || !t || (t.kind !== "dm" && t.kind !== "group")) return;
    var mine = low((me() || {}).username), known = S.reads[id] || {};
    // Read each timestamp once. Only index outgoing messages and only
    // sort when older history has arrived out of order.
    const rows = [], targets = new Set();
    let ordered = true;
    for (const row of confirmedRows(id)) {
      const ts = Number(row.dataset.ts);
      if (!(ts > 0) || low(row.dataset.user) !== mine) continue;
      if (rows.length && rows[rows.length-1].ts > ts) ordered = false;
      rows.push({row, ts});
    }
    if (!ordered) rows.sort((a,b)=>a.ts-b.ts);
    const readers = new Map();
    for (const member of others(t)) {
      const at = known[low(member.username)] || 0;
      if (at <= 0) continue;
      let lo = 0, hi = rows.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (rows[mid].ts <= at) lo = mid + 1;
        else hi = mid;
      }
      if (!lo) continue;
      const row = rows[lo-1].row;
      if (!readers.has(row)) readers.set(row, []);
      readers.get(row).push(member);
      targets.add(row);
    }
    // Revisit old receipt owners to clear moved badges, leaving the
    // rest of the transcript untouched.
    for (const badge of chat.querySelectorAll(".dmx-receipt")) {
      const row = badge.closest(".chat-msg");
      if (row?.dataset.dm === id && low(row.dataset.user) === mine) targets.add(row);
    }
    let reading, changed = false;
    function beforeChange() {
      if (!changed && preserve) reading = captureReadingPosition(id);
      changed = true;
    }
    targets.forEach(function(row) {
      var main = row.querySelector(".chat-msg-main");
      if (!main) return;
      var badge = main.querySelector(".dmx-receipt"), faces = readers.get(row);
      if (!faces) { if (badge) { beforeChange(); badge.remove(); } return; }
      if (!badge) {
        beforeChange();
        badge = document.createElement("span");
        badge.className = "dmx-receipt";
        badge.setAttribute("role", "img");
        main.appendChild(badge);
      }
      var label = "Seen by " + faces.map(function(member) { return "@" + member.username; }).join(", ");
      var shown = faces.slice(0, 3), extra = faces.length - shown.length;
      var key = label + "|" + shown.map(avUrl).join("|");
      if (badge.dataset.readers === key) return;
      beforeChange();
      badge.dataset.readers = key;
      badge.setAttribute("aria-label", label);
      badge.title = label;
      badge.innerHTML = '<span class="dmx-receipt-faces" aria-hidden="true">' +
        shown.map(function(member) { return av(member, 13); }).join("") +
        (extra ? '<span class="dmx-receipt-count">+' + extra + '</span>' : "") + '</span>';
    });
    if (changed && preserve) restoreReadingPosition(id, reading);
  }
  document.addEventListener("mp-chat-older-dm",function(e){if(e.detail===S.cur)paintReceipts(e.detail, false);});
  function threadVisible(id){var page=document.getElementById("journal");return !document.hidden&&!chatBackPending&&S.mode==="dms"&&S.cur===id&&page&&page.classList.contains("on");}
  // Walk the active timeline newest-first, skipping pending local bubbles.
  // Stop at the last acknowledged row instead of sorting history on every scroll.
  function visibleReadRow(id, through) {
    var list = chat?.querySelector(".chat-msgs");
    if (!list || list.getAttribute("aria-busy") === "true") return;
    var view=C().transcriptVisibility?.();
    if (!view) {
      var vv=window.visualViewport, vtop=vv?.offsetTop||0;
      view={
        top:Math.max(vtop,pane?.querySelector(".dmx-head")?.getBoundingClientRect().bottom||0),
        bottom:Math.min(vtop+(vv?.height||innerHeight),chat.querySelector(".chat-inputrow")?.getBoundingClientRect().top??innerHeight)
      };
    }
    var top=view.top, floor=view.bottom;
    if (floor <= top) return;
    for (var row=list.lastElementChild; row; row=row.previousElementSibling) {
      if(row.dataset.dm!==id || !row.dataset.id || row.dataset.id.startsWith("opt-") || !(+row.dataset.ts>0))continue;
      if(+row.dataset.ts<=through)return;
      var bubble=row.querySelector(".chat-bubble")||row;
      var box=bubble.getBoundingClientRect();
      if(!box.height||!box.width)continue;
      if(box.bottom<=top)return;
      if(Math.min(box.bottom,floor)-Math.max(box.top,top)>=Math.min(12,box.height))return row;
    }
  }
  // Only a confirmed server receipt may clear a delivered notification.
  var noticeReadThrough = new Map();
  function notificationReadThrough(id) {
    var user=low(me()?.username), item=noticeReadThrough.get(id);
    return user && item?.owner===user ? item.ts : 0;
  }
  function markRead(id, attempt=0) {
    if(id===GRIM_LANE || !threadVisible(id) || provisional.has(id))return;
    if (readTimers.has(id)) return;
    var owner = low((me() || {}).username);
    readTimers.set(id, setTimeout(function() {
      readTimers.delete(id);
      if (!owner || low((me() || {}).username) !== owner || !threadVisible(id) || provisional.has(id)) return;
      var row=visibleReadRow(id,S.readSent[id]?.ts||0);
      if(!row)return;
      var messageId = row.dataset.id, t = thread(id), prev = t && t.unread || 0;
      S.readSent[id] = {id:messageId,ts:Number(row.dataset.ts)};
      // A partial read must not dismiss later, offscreen messages.
      var cleared = prev && Number(row.dataset.ts) >= (t.lastTs || 0);
      if (cleared) { t.unread = 0; versions[id] = ++revision; paintPill(); if(savedInbox)paintPinnedBubbles(savedInbox); }
      api("/api/dms/" + encodeURIComponent(id) + "/read?disappearing=1", { messageId: messageId }).then(function(j) {
        if (!j || !j.ok) throw Error("unread");
        if (low(me()?.username)!==owner) return;
        var through = Number(row.dataset.ts);
        if (notificationReadThrough(id) >= through) return;
        noticeReadThrough.delete(id);
        noticeReadThrough.set(id,{owner:owner,ts:through});
        if (noticeReadThrough.size > 200) noticeReadThrough.delete(noticeReadThrough.keys().next().value);
        document.dispatchEvent(new CustomEvent("mp-dm-read-confirmed",{detail:{id:id,through:through}}));
      }).catch(function() {
        if (low((me() || {}).username) !== owner || S.readSent[id]?.id !== messageId) return;
        delete S.readSent[id];
        var current = thread(id);
        if (current && cleared) { current.unread = Math.max(prev, current.unread || 0); versions[id] = ++revision; }
        paintPill();
        if (attempt<3 && threadVisible(id)) markRead(id,attempt+1);
      });
    }, attempt ? 350 * Math.pow(2,attempt-1) : 95));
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
      if (S.cur) {
        // Keep the merged receipt state, but don't reflow a departing stack.
        if (!chatBackPending) paintReceipts(S.cur);
      } else renderInbox();
    });
  }
  function addMsg(id, m) {
    if (!m?.id || m.private || m.to || (m.threadId!=null && m.threadId!==id)) return;
    if (m.expiresAt!=null&&!window.MPChatCommands?.live(m))return;
    if (!me() || !thread(id) || revoked.has(id) || (m.ts || 0) <= (thread(id)?.clearedThrough || 0)) return;
    if(m.id&&delivered.has(m.id))return;
    pinTyping.get(id)?.delete(low(m.user));
    if(m.id){delivered.add(m.id);if(delivered.size>512)delivered.delete(delivered.values().next().value);}
    var t = thread(id), mine = low(m.user) === low((me() || {}).username);
    if (t && (m.ts || 0) >= (t.lastTs || 0)) { t.last = { user: m.user, text: m.expiresAt!=null?"Disappearing message":m.text || (m.media ? "sent a photo" : ""), ts: m.ts }; t.lastTs = m.ts; }
    if (threadVisible(id) && !mine) markRead(id);
    if (t && !mine && (m.ts || 0) > (unreadSnapshot.get(id) || 0)) { t.unread = (t.unread || 0) + 1; }
    if (t) upsert(t);
    scheduleLivePaint();
  }
  function onPaneClick(e) {
    var o = e.target.closest("[data-open]");
    if (o && suppressInboxClick?.id === o.dataset.open && performance.now() < suppressInboxClick.until && e.detail !== 0) return;
    if (o && !S.cur) { inboxScroll = window.scrollY; returnFocus=o; o.dataset.keyboardOpen=String(e.detail===0?1:0); return openThread(o.getAttribute("data-open"), true, o); }
    var filter = e.target.closest("[data-filter]");
    if (filter) { inboxFilter = filter.dataset.filter; renderInbox(); return; }
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var a = b.getAttribute("data-act"), t = thread(S.cur);
    if (a === "retry") { loadError = false; renderInbox(); return load(); }
    if (a === "new") return newSheet("", false);
    if (a === "room") { inboxScroll = window.scrollY; return setMode("room", null, b); }
    if (a === "back") return requestBack();
    if (a === "profile" && t && b.dataset.user) {
      var avAnchor = b.matches(".dmx-head-avatar") ? b : (pane?.querySelector('.dmx-head-avatar[data-user="' + CSS.escape(low(b.dataset.user)) + '"]') || b);
      return C().openUserSheet?.(b.dataset.user, avAnchor);
    }
    if (a === "edit" && t) return toggleDrop(t);
    if (a === "notifications" && t && !b.disabled) return toggleNotifications(t);
    if (a === "remove-open" && t?.canRemoveMembers) {
      var roster=b.closest(".dmx-mems");
      if(!roster.dataset.removing)setRemoveTarget(roster,b.dataset.user);
      return;
    }
    if (a === "remove-now" && t?.canRemoveMembers && !b.disabled) return removeGroupMember(t,b);
    if (a === "leave" && t && !b.disabled) {b.disabled=true;return leaveGroup(t,b);}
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
  function toggleNotifications(t, checked) {
    var owner=low(me()?.username), key=t?t.id:"globe", state=t||globeMute;
    if(!owner||typeof state?.notificationsMuted!=="boolean")return;
    // An older Worker can still toggle permanently; don't send it a timed mute
    // it would interpret as permanent.
    var compatible=Number.isInteger(state.notificationMuteMinutes);
    var pending=mutePending.get(key), current=muteStage(pending?.desired||state);
    var route=t?"/api/dms/"+encodeURIComponent(t.id)+"/notifications":"/api/chat/notifications";
    // Older inbox snapshots lack the capability marker. Ask this conversation's
    // preference endpoint before interpreting Off → On as the legacy toggle.
    if(!compatible&&!pending&&!checked&&current.muted){
      if(muteChecks.has(key))return;
      var check={}, bell=t?pane?.querySelector(".dmx-head .dmx-notify"):chat?.querySelector(".dmx-room-nav .dmx-notify");
      muteChecks.set(key,check);
      bell?.setAttribute("aria-busy","true");jingleChatBell(bell);
      api(route+"?_mute="+Date.now()).then(function(j){
        if(low(me()?.username)!==owner||muteChecks.get(key)!==check)return;
        if(!j?.ok||typeof j.notificationsMuted!=="boolean"||!Number.isInteger(j.notificationMuteMinutes))return;
        var latest=t?thread(key):globeMute;
        if(latest)Object.assign(latest,{notificationsMuted:j.notificationsMuted,notificationMuteMinutes:j.notificationMuteMinutes,
          notificationsMutedUntil:j.notificationsMutedUntil});
      }).catch(function(){}).finally(function(){
        if(muteChecks.get(key)!==check)return;
        muteChecks.delete(key);bell?.removeAttribute("aria-busy");
        if(low(me()?.username)!==owner)return;
        if(t&&S.mode==="dms"&&S.cur===key&&thread(key))toggleNotifications(thread(key),true);
        else if(!t&&S.mode==="room")toggleNotifications(null,true);
      });
      return;
    }
    var next=MUTE_STAGES[(MUTE_STAGES.indexOf(current)+1)%(compatible?MUTE_STAGES.length:2)];
    var desired={
      notificationsMuted:next.muted,
      notificationMuteMinutes:next.minutes,
      notificationsMutedUntil:next.minutes?Date.now()+next.minutes*60000:0
    };
    var slot=pending||{owner:owner};
    slot.desired=desired;
    mutePending.set(key,slot);
    repaintMuteBell(key);
    if(!checked)jingleChatBell(t?pane?.querySelector(".dmx-head .dmx-notify"):chat?.querySelector(".dmx-room-nav .dmx-notify"));
    if(pending)return;
    if(!t)globeMuteRequest=null;
    function valid(){return low(me()?.username)===owner&&mutePending.get(key)===slot;}
    function save(){
      var sent=slot.desired, payload={muted:sent.notificationsMuted};
      if(sent.notificationMuteMinutes)payload.minutes=sent.notificationMuteMinutes;
      // Serialize writes per conversation while allowing the bell to respond
      // immediately to every tap. Only the most recent queued choice is sent.
      return api(route,payload).then(function(j){
        if(!valid())return;
        if(!j?.ok||typeof j.notificationsMuted!=="boolean"||
           (payload.minutes&&j.notificationMuteMinutes!==payload.minutes))throw Error("notification preference");
        if(t){
          var latest=thread(t.id);
          if(latest){
            latest.notificationsMuted=j.notificationsMuted;
            latest.notificationMuteMinutes=j.notificationMuteMinutes;
            latest.notificationsMutedUntil=j.notificationsMutedUntil;
            versions[t.id]=++revision;
            muteRevision.set(t.id,revision);
          }
        }else globeMute=j;
        if(slot.desired!==sent)return save();
        toast(muteStage(j).label);
      });
    }
    save().catch(function(){if(valid())toast("Couldn’t update chat notifications");}).finally(function(){
      if(!valid())return;
      mutePending.delete(key);repaintMuteBell(key);
    });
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
    clearRecent();
    provisional.delete(id);
    if (warmHistory?.id === id) dropWarmThread();
    revoked.set(id,Math.max(at,revoked.get(id)??0)); versions[id]=++revision;
    // The Back transition can reuse a detached inbox snapshot. Remove
    // revoked previews there immediately, even when another lane is open.
    savedInbox?.querySelectorAll('[data-open="'+id+'"]').forEach(row=>{
      (row.closest(".dmx-row-shell")||row).remove();
    });
    unreadSnapshot.delete(id);pinTyping.delete(id);
    S.threads=S.threads.filter(function(t){return t.id!==id;});
    delete S.reads[id];delete S.readSent[id];
    clearTimeout(readTimers.get(id));readTimers.delete(id);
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
      var key=inboxPrefsKey(), prefs=inboxPrefs(key);
      if (prefs.pins.delete(t.id)) saveInboxPrefs(key,prefs);
      forgetGroup(t.id,revoked.get(t.id)??((t.membersV||0)+1));
    }).catch(function(){if(low((me()||{}).username)===owner)toast("Couldn’t leave the group");}).finally(function(){if(b.isConnected)b.disabled=false;});
  }

  /* ---------- live events from the chat socket ---------- */
  document.addEventListener("mp-dm", function (ev) {
    var d = ev.detail || {};
    if (d.t === "dm_pin_typing") receivePinTyping(d.threadId,d.user);
    else if (d.t === "dm_msg" && d.m && !revoked.has(d.threadId)) {
      var owner=low((me()||{}).username);
      if(!owner)return;
      if(thread(d.threadId))addMsg(d.threadId,d.m);
      else load().then(function(){if(low((me()||{}).username)===owner)addMsg(d.threadId,d.m);});
    }
    else if (d.t === "dm_read" && d.user && d.threadId) {
      var t = thread(d.threadId);
      if (t && (t.kind === "dm" || t.kind === "group") && others(t).some(function(member) { return low(member.username) === low(d.user); })) {
        mergeReceipts(d.threadId, { [low(d.user)]: d.seenThrough });
        if (S.cur === d.threadId) scheduleLivePaint();
      }
    }
    else if (d.t === "dm_cleared" && d.thread && me() && Number.isSafeInteger(d.thread.clearVersion)) acceptClear(d.thread);
    else if (d.t === "dm_removed" && Number.isSafeInteger(d.membersV)) { forgetGroup(d.threadId,d.membersV,d.left?"":"You were removed from this group"); }
    else if (d.t === "dm_thread" && d.thread && !staleMembership(d.thread)) { noteUnreadSnapshot(d.thread); upsert(keepNewerPreview(d.thread,thread(d.thread.id))); paintPill(); S.mode === "dms" && !S.cur && renderInbox(); if (S.cur === d.thread.id) { renderHead(); paintReceipts(d.thread.id); } }
  });
  function catchUpDM(){if(S.cur){markRead(S.cur);syncThread(S.cur,false);}}
  document.addEventListener("mp-live-connected", function () {
    mount();load();catchUpDM();
    refreshPresence(true);if(S.mode==="room")updateGlobeMute();
  });
  window.addEventListener("online", catchUpDM);
  // iOS can leave the socket open on paper after suspending the Home Screen app.
  // Catch up while this conversation is actually on screen, without reopening it.
  setInterval(function(){
    if (!S.cur || !threadVisible(S.cur)) return;
    var age = Date.now()-lastHistorySync;
    if (age >= (C().hasLiveChatSocket?.() ? 45000 : 14000)) catchUpDM();
  },15000);
  window.addEventListener("pagehide",dropWarmThread);
  setInterval(function(){refreshPresence(false);if(S.mode==="room"&&!document.hidden)updateGlobeMute();},15000);

  /* ---------- boot + /?dm=<id> deep link (push notifications open here) ---------- */
  var want = null;
  try { want = new URLSearchParams(location.search).get("dm"); } catch (e) {}
  var tries = 0, boot = setInterval(function () {
    tries++;
    if (mount() && me()) {
      clearInterval(boot);
      paintPill();
      if (S.mode === "dms" && !S.cur) renderInbox();
      if (want && /^[a-z0-9-]{6,40}$/.test(want)) {
        // The authorized thread endpoint, not the inbox list, owns this open.
        // A slow/failed inbox request must not consume or delay the deep link.
        try {
          var route = new URL(location.href);
          route.searchParams.delete("dm");
          route.hash = "#journal";
          if (!document.querySelector("#journal.on")) window.MPNav?.show("journal");
          history.replaceState(null, "", route.pathname + route.search + route.hash);
        } catch (e) {}
        setMode("dms", want);
      } else load();
    } else if (tries > 60) clearInterval(boot);
  }, 500);
  document.addEventListener("visibilitychange",function(){if(!document.hidden){trackInboxBadges();catchUpDM();refreshPresence(false);if(globeVisible()){markGlobeRead();paintGlobeBell();updateGlobeMute(true);}
    else if(S.cur&&S.mode==="dms")renderHead(true);}});
  document.addEventListener("mp-chat-history-ready",function(){
    if (S.mode === "room" && chatSkeleton) finishChatSkeleton();
  });
  function recheckRead(){if(S.cur)markRead(S.cur);}
  window.addEventListener("scroll",function(e){
    if (e.target === document || e.target === window || e.target === C().scrollRoot?.()) recheckRead();
  },{passive:true,capture:true});
  window.addEventListener("resize",recheckRead);
  window.visualViewport?.addEventListener("resize",recheckRead);
  window.visualViewport?.addEventListener("scroll",recheckRead,{passive:true});
  document.addEventListener("visibilitychange",recheckRead);
  document.addEventListener("mp-chat-row-confirmed",function(event){
    if (S.cur && event.detail===S.cur) scheduleLivePaint();
  });
  document.addEventListener("mp-chat-reply-removed",function(){
    if(S.cur){scheduleLivePaint();recheckRead();}
  });
  document.addEventListener("mp-dismiss-menu",closeDrop);
  window.MPDM = { notificationReadThrough:notificationReadThrough, isClearedMessage:function(id, m){return !!thread(id)?.clearedThrough && (m?.ts || 0) <= thread(id).clearedThrough;}, isReturning:function(){return chatBackPending;}, watchedPins:watchedPins, finishSwipeBack:animateBackToInbox, visibleTimelineRows:visibleTimelineRows, dismiss:closeDrop, isRevoked:function(id){return revoked.has(id);}, open: setMode, start: start, state: S, isGrim: isGrim, target: function () { return S.mode === "dms" && S.cur && !isGrim() ? S.cur : null; }, dmUser: function (u) { return start([u]); } };
  mount();
  document.addEventListener("mp-auth", function () {
    closeInboxActions();
    if (!me() && account) clearRecent();
    if (!mount()) return;
    paintPill();
    if (me() && S.mode === "dms" && !S.cur) {
      renderInbox();
      load();
    }
  });
})();
