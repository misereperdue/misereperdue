/* DMs + group DMs + voice calls (dc t779u, Option 1 picked t780u).
   Globe · DMs pill at the top of Chat, DM in the avatar hold menu, a DMs inbox, 1:1 and group
   threads, and WebRTC voice calls (full mesh) signalled over the chat socket. Talks to /api/dms on the Worker. */
(function () {
  "use strict";
  if (window.MPDM) return;
  var API = "https://api.misereperdue.com";
  var ICE = [{ urls: "stun:stun.cloudflare.com:3478" }, { urls: "stun:stun.l.google.com:19302" }];
  var S = { mode: "room", threads: [], cur: null, reads: Object.create(null), readSent: Object.create(null), call: null, ring: null, calls: {}, speaking: {}, muted: {} };
  var historyRequest = null, lastHistorySync = 0;
  var delivered = new Set();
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
  function upsert(t) { versions[t.id]=++revision; var i = S.threads.findIndex(function (x) { return x.id === t.id; }); i >= 0 ? (S.threads[i] = t) : S.threads.unshift(t); S.threads.sort(function (a, b) { return (b.lastTs || 0) - (a.lastTs || 0); }); }

  /* ---------- shell ---------- */
  var filt = null;
  function mount() {
    chat = document.getElementById("chat");
    if (!chat) return !!pill;
    var page=chat.closest('#journal');if(page&&page!==observedPage){if(pageObserver)pageObserver.disconnect();observedPage=page;pageObserver=new MutationObserver(function(){if(S.cur&&threadVisible(S.cur))syncThread(S.cur,false);});pageObserver.observe(page,{attributes:true,attributeFilter:['class']});}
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
    pane.addEventListener("submit", onDropSubmit);
    try { new MutationObserver(heal).observe(chat, { childList: true }); } catch (e) {}
    return true;
  }
  /* Chat re-renders its whole #chat (sign-in / sign-out / reconnect), which wipes the pill + pane: put them back */
  function heal() {
    if (!chat || !pill || !pane) return;
    if (pill.parentNode !== chat) chat.appendChild(pill);
    if (pane.parentNode !== chat) { chat.appendChild(pane); S.mode === "dms" && (S.cur ? openThread(S.cur) : renderInbox()); }
    if (!filt.isConnected) document.head.appendChild(filt);
    paintPill();
  }
  /* DM threads render in the real Chat list (same bubbles, reactions, powers, + menu, mentions); this
     stylesheet shows only the open thread's messages there, and keeps DM messages out of Globe chat. */
  function paintFilter() {
    if (!filt) return;
    var id = S.mode === "dms" && S.cur ? String(S.cur).replace(/[^a-z0-9-]/g, "") : "";
    var rules = id ? '#chat.dmx-on .chat-msgs>:not(.chat-msg[data-dm="' + id + '"]){display:none!important}' : "#chat .chat-msgs>.chat-msg[data-dm]{display:none!important}";
    if(filt.textContent!==rules)filt.textContent=rules;
    chat && chat.classList.toggle("dmx-thread", !!id);
    var inp = chat && chat.querySelector(".chat-inputrow textarea");
    if (inp) { var t = id && thread(id); inp.placeholder = t?.kind==="group" ? "Message group" : t ? "Message @" + title(t).replace(/^@/,"") : "Message"; }
  }
  function paintPill() {
    if (!pill) return;
    var user=low((me()||{}).username),on=!!user;
    if(account!==null&&account!==user){
      threadEpoch++;revision++;versions=Object.create(null);S.threads=[];S.cur=null;S.calls={};S.mode="room";loading=null;loadError=false;
      S.reads=Object.create(null);S.readSent=Object.create(null);delivered.clear();readTimers.forEach(clearTimeout);readTimers.clear();if(S.call)leaveCall();hideRing();pane.replaceChildren();chat.classList.remove("dmx-on","dmx-thread");paintFilter();
    }
    account=user;
    pill.hidden = !on;
    pill.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-m") === S.mode); });
    var n = unread(), b = pill.querySelector(".dmx-badge");
    b.hidden = !n; var count=n > 99 ? "99+" : String(n); if(b.textContent!==count)b.textContent=count;
    pill.querySelectorAll("button[data-m]").forEach(function(b){b.setAttribute("aria-pressed",String(b.classList.contains("on")));});
  }
  function setMode(m, id) {
    if (!mount()) return;
    paintPill();
    closeDrop(); threadEpoch++;
    S.mode = m === "dms" ? "dms" : "room";
    chat.classList.toggle("dmx-on", S.mode === "dms");
    if (S.mode === "room") { S.cur = null; pane.innerHTML = ""; paintFilter(); paintPill(); try { C().scrollToLatest && C().scrollToLatest(); } catch (e) {} return; }
    paintPill();
    if (id) return openThread(id);
    S.cur = null;
    paintFilter();
    renderInbox();
    window.scrollTo(0, 0);
    load();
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
      loadError=false;
      // Merge around newer live events/read receipts rather than issuing another inbox fetch.
      var old=S.threads,seen=new Set();
      S.threads=j.threads.filter(function(t){return !((versions[t.id]||0)>rev&&!old.some(function(x){return x.id===t.id;}));}).map(function(t){seen.add(t.id);var newer=old.find(function(x){return x.id===t.id;});if((versions[t.id]||0)>rev&&newer)return newer;S.calls[t.id]=t.call||[];return t;});
      old.forEach(function(t){if(!seen.has(t.id)&&(versions[t.id]||0)>rev)S.threads.push(t);});
      S.threads.sort(function(a,b){return(b.lastTs||0)-(a.lastTs||0);});
      paintPill();
      if(S.mode==="dms"&&!S.cur)renderInbox();
      if(S.cur){renderHead();paintFilter();}
    }).catch(function(){if(low((me()||{}).username)===user){loadError=true;if(S.mode==="dms"&&!S.cur)renderInbox();}}).finally(function(){if(loading===request){loading=null;}});
    loading=request;return request;
  }

  /* ---------- inbox ---------- */
  function renderInbox() {
    if(!pane)return;
    var scroll=pane.scrollTop;
    var rows = S.threads.map(function (t) {
      var call = (S.calls[t.id] || []).length, last = t.last ? (t.kind === "group" ? t.last.user + ": " : "") + t.last.text : "say hi";
      var a = others(t).length > 1 ? '<span class="dmx-duo">' + others(t).slice(0, 2).map(function (m) { return av(m, 34); }).join("") + "</span>" : av(others(t)[0] || { username: "?" }, 50);
      return '<button type="button" class="dmx-row' + (t.unread?" unread":"") + '" data-open="' + esc(t.id) + '">' + a + '<span class="dmx-row-m"><b>' + esc(title(t)) + "</b><small>" + esc(last) + '</small></span><span class="dmx-row-r"><small>' + esc(t.last ? ago(t.last.ts) : "") + "</small>" + (call ? '<i class="dmx-oncall">' + I.phone + "on call</i>" : t.unread ? '<i class="dmx-badge">' + t.unread + "</i>" : "") + "</span></button>";
    }).join("");
    pane.innerHTML = '<div class="dmx-inbox"><div class="dmx-inbox-h"><strong>Messages</strong><button type="button" class="dmx-new" data-act="new">' + I.plus + "New</button></div>" + (loadError?'<p class="dmx-empty" role="status">Couldn’t load your DMs. <button type="button" data-act="retry">Retry</button></p>'+rows:rows || '<p class="dmx-empty">No DMs yet. Tap someone in Globe chat or hit New.</p>') + "</div>";
    pane.scrollTop=scroll;
    paintPill();
  }

  /* ---------- new chat sheet ---------- */
  function newSheet(prefill, group) {
    const chosen=new Set(prefill?[low(prefill)]:[]),owner=low(me()?.username);
    const faces=new Map();
    let epoch=0,timer,closed=false,pending=false;
    const morph=MPProfiles.openSheet({title:"New message",owner:"dm",maxHeight:540,onClose(){closed=true;clearTimeout(timer);}});
    if(!morph)return;
    const w=document.createElement("div");
    w.className="dmx-scrim dmx-inline-sheet";
    w.innerHTML='<form class="dmx-sheet"><div class="dm-chosen"></div><input name="to" type="search" autocomplete="off" placeholder="Search people" aria-label="Search people"><div class="dm-matches"></div><input name="title" maxlength="40" placeholder="Group name (optional)" aria-label="Group name" hidden><div class="dmx-sheet-b"><button type="submit" class="on">Start chat</button></div></form>';
    morph.body.append(w);
    const form=w.firstChild,input=form.elements.to,title=form.elements.namedItem("title"),results=w.querySelector(".dm-matches"),chips=w.querySelector(".dm-chosen"),submit=form.querySelector("button");
    function paint(){
      chips.replaceChildren();
      chosen.forEach(name=>{const b=document.createElement("button");b.type="button";b.textContent="@"+name+" ×";b.onclick=()=>{chosen.delete(name);paint();search();};chips.append(b);});
      title.hidden=chosen.size<2;submit.disabled=pending||!chosen.size;
      submit.textContent=pending?"Starting…":chosen.size>1?"Start group · "+chosen.size:"Start chat";
      if(chosen.size)submit.insertAdjacentHTML("afterbegin",'<span class="dmx-stack">'+[...chosen].slice(0,3).map(name=>av(faces.get(name)||{username:name},24)).join("")+"</span>");morph.resize();
    }
    async function search(){
      clearTimeout(timer);const q=input.value.trim(),version=++epoch;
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
            const name=low(user.username);if(owner===name||chosen.has(name))continue;
            const b=document.createElement("button");b.type="button";b.className="gl-result";
            faces.set(name,user);b.innerHTML=av(user,36)+"<span>@"+esc(name)+"<small>#"+esc(user.numId)+"</small></span>"+I.plus;
            b.onclick=()=>{if(chosen.size>=12)return toast("Up to 12 people");chosen.add(name);input.value="";search();input.focus();};results.append(b);
          }
          if(!results.children.length)results.textContent="No matches";
        }catch(e){if(version===epoch)results.textContent="Couldn’t search. Try again.";}
        morph.resize();
      },200);
    }
    input.oninput=search;
    form.onsubmit=async e=>{e.preventDefault();if(!chosen.size||pending)return;pending=true;paint();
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
  function openThread(id) {
    closeDrop();
    ++threadEpoch;
    S.cur = id;
    pane.innerHTML = '<div class="dmx-head"><div class="dmx-head-row"></div><div class="dmx-drop" aria-hidden="true"><div class="dmx-drop-in"></div></div></div><div class="dmx-callbar" hidden></div>';
    paintFilter();
    renderHead();
    paintCall();
    syncThread(id,true);
    thread(id) || load();
  }
  function syncThread(id, initial) {
    if(!id || S.mode!=="dms" || S.cur!==id || (!initial&&!threadVisible(id))) return;
    var epoch=threadEpoch, owner=low((me()||{}).username);
    if(!owner)return;
    if(historyRequest&&historyRequest.epoch===epoch&&historyRequest.owner===owner)return historyRequest.promise;
    var req={epoch:epoch,owner:owner}, started=revision;
    function current(){return epoch===threadEpoch&&S.cur===id&&S.mode==="dms"&&low((me()||{}).username)===owner;}
    lastHistorySync=Date.now();
    req.promise=api("/api/dms/"+encodeURIComponent(id)+"/messages").then(function(j){
      if(!current())return;
      if(!j||!j.ok||!j.thread){
        if(initial){toast("That DM isn’t available");setMode("dms");}
        return;
      }
      // A socket event may have arrived after this request's snapshot.
      // Keep its newer preview and don't discard any message already drawn.
      var prev=thread(id);
      if(prev&&(versions[id]||0)>started&&(prev.lastTs||0)>(j.thread.lastTs||0)){
        j.thread.last=prev.last;j.thread.lastTs=prev.lastTs;j.thread.unread=prev.unread;
      }
      upsert(j.thread);S.calls[id]=j.thread.call||[];
      if(C().dmIngest)C().dmIngest(id,j.messages||[]);
      mergeReceipts(id,j.seen);paintReceipts(id);
      if(initial){renderHead();paintFilter();paintCall();if(C().scrollToLatest)C().scrollToLatest();}
      paintPill();
      markRead(id);
    }).catch(function(){if(initial&&current())toast("Couldn’t load messages yet. Retrying…");}).finally(function(){if(historyRequest===req)historyRequest=null;});
    historyRequest=req;return req.promise;
  }
  function renderHead() {
    var t = thread(S.cur), h = pane && pane.querySelector(".dmx-head-row");
    if (!t || !h) return;
    var inCall = S.call && S.call.id === t.id, n = (S.calls[t.id] || []).length;
    var on = others(t).filter(function (m) { return m.online; }).length;
    var o1 = others(t)[0], sub = n ? n + " on call" : t.kind === "group" ? t.members.length + " members · " + on + " online" : on ? "online" : o1 && o1.numId != null ? "#" + o1.numId : "";
    var g = t.kind === "group";
    h.innerHTML = '<button type="button" class="dmx-ib dmx-ib-soft" data-act="back" aria-label="Back to DMs">' + I.back + "</button>" + (g ? '<button type="button" class="dmx-head-id" data-act="edit" aria-label="Edit group" aria-expanded="' + (pane.querySelector(".dmx-head.open") ? "true" : "false") + '">' : '<span class="dmx-head-id">') + stack(t, 32) + '<span class="dmx-head-t"><b>' + esc(title(t)) + "</b><small>" + esc(sub) + "</small></span>" + (g ? "</button>" : "</span>") + (g ? '<button type="button" class="dmx-ib dmx-ib-soft" data-act="edit" aria-label="Edit group">' + I.pen + "</button>" : "") + '<button type="button" class="dmx-ib dmx-call ' + (inCall || n ? "live" : "") + '" data-act="call" aria-label="' + (inCall ? "On call" : n ? "Join call" : "Start voice call") + '">' + I.phone + "</button>";
    var hd = pane.querySelector(".dmx-head.open");
    hd && renderDrop(t);
    paintFilter();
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
  function threadVisible(id){var page=document.getElementById("journal");return !document.hidden&&S.mode==="dms"&&S.cur===id&&page&&page.classList.contains("on");}
  function markRead(id) {
    if(!threadVisible(id))return;
    if (readTimers.has(id)) return;
    var owner = low((me() || {}).username);
    readTimers.set(id, setTimeout(function() {
      readTimers.delete(id);
      if (!owner || low((me() || {}).username) !== owner || !threadVisible(id)) return;
      var composer=chat&&chat.querySelector(".chat-inputrow"), floor=Math.min(window.innerHeight,composer ? composer.getBoundingClientRect().top : window.innerHeight);
      var rows=dmRows(id).filter(function(row){var r=row.getBoundingClientRect();return r.bottom>0&&r.top<floor&&r.height>0;});
      var row=rows[rows.length-1], sent=S.readSent[id];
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

  function addMsg(id, m) {
    if(m.id&&delivered.has(m.id))return;
    if(m.id){delivered.add(m.id);if(delivered.size>512)delivered.delete(delivered.values().next().value);}
    var t = thread(id), mine = low(m.user) === low((me() || {}).username);
    if (t && (m.ts || 0) >= (t.lastTs || 0)) { t.last = { user: m.user, text: m.text || (m.media ? "sent a photo" : ""), ts: m.ts }; t.lastTs = m.ts; }
    if (threadVisible(id)) { mine || markRead(id); requestAnimationFrame(function() { paintReceipts(id); }); }
    else if (t && !mine) { t.unread = (t.unread || 0) + 1; }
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
    if (a === "retry") return load();
    if (a === "new") return newSheet("", false);
    if (a === "back") return setMode("dms");
    if (a === "edit" && t) return toggleDrop(t);
    if (a === "leave" && t) return leaveGroup(t);
    if (a === "call" && t) return S.call && S.call.id === t.id ? null : joinCall(t.id);
    if (a === "mute") return setMute(!S.call.muted);
    if (a === "deaf") return setDeaf(!S.call.deaf);
    if (a === "end") return leaveCall();
  }
  function names(v) { return String(v || "").split(/[\s,]+/).map(function (s) { return s.replace(/^@/, "").toLowerCase(); }).filter(Boolean); }
  /* Edit group (dc t781u/t782u): a morph dropdown that grows out of the group header. */
  function renderDrop(t) {
    var box = pane && pane.querySelector(".dmx-drop-in");
    if (!box) return;
    var mine = low((me() || {}).username);
    var rows = (t.members || []).map(function (m) { return '<div class="dmx-mem">' + av(m, 34) + "<b>" + esc(m.username) + "</b><small>" + (low(m.username) === mine ? "you" : m.online ? "online" : "") + "</small></div>"; }).join("");
    var keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : "";
    var selection=keep?[document.activeElement.selectionStart,document.activeElement.selectionEnd]:null;
    var vals = {}; box.querySelectorAll("input").forEach(function (i) { vals[i.id] = i.value; });
    box.innerHTML = '<form class="dmx-field" data-f="name"><label for="dmx-gname">Group name</label><div class="dmx-inline"><input id="dmx-gname" name="title" maxlength="40" autocomplete="off" placeholder="' + esc(title(t)) + '" value="' + esc(t.title || "") + '"><button type="submit" class="on">Save</button></div></form><div class="dmx-field"><label>' + t.members.length + ' members</label><div class="dmx-mems">' + rows + '</div></div><form class="dmx-field" data-f="add"><label for="dmx-gadd">Add people</label><div class="dmx-inline"><input id="dmx-gadd" name="who" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="usernames"><button type="submit">' + I.addp + 'Add</button></div></form><button type="button" class="dmx-leave" data-act="leave">Leave group</button>';
    Object.keys(vals).forEach(function (k) { var i = document.getElementById(k); i && (i.value = vals[k]); });
    if(keep&&document.getElementById(keep)){var input=document.getElementById(keep);input.focus({preventScroll:true});if(selection&&selection[0]!=null)input.setSelectionRange(selection[0],selection[1]);}
  }
  function outside(e) { var h = pane && pane.querySelector(".dmx-head"); h && !h.contains(e.target) && closeDrop(); }
  function closeDrop() {
    var h = pane && pane.querySelector(".dmx-head.open");
    document.removeEventListener("pointerdown", outside, true);
    if (!h) return;
    h.classList.remove("open");
    h.querySelector(".dmx-drop").setAttribute("aria-hidden", "true");
    h.querySelectorAll("[data-act=edit]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
  }
  function toggleDrop(t) {
    var h = pane.querySelector(".dmx-head");
    if (h.classList.contains("open")) return closeDrop();
    renderDrop(t);
    h.classList.add("open");
    h.querySelector(".dmx-drop").setAttribute("aria-hidden", "false");
    h.querySelectorAll("[data-act=edit]").forEach(function (b) { b.setAttribute("aria-expanded", "true"); });
    setTimeout(function () { document.addEventListener("pointerdown", outside, true); }, 0);
  }
  function onDropSubmit(e) {
    var f = e.target, kind = f.getAttribute("data-f"), t = thread(S.cur);
    if (!kind || !t) return;
    e.preventDefault();
    if (kind === "name") {
      api("/api/dms/" + encodeURIComponent(t.id) + "/title", { title: f.elements.namedItem("title").value.trim() }).then(function (j) {
        if (!j || !j.ok) return toast((j && j.error) || "Couldn't rename");
        upsert(j.thread); closeDrop(); renderHead(); toast("Group renamed");
      }).catch(function () { toast("Couldn't rename"); });
    } else if (kind === "add") {
      var n = names(f.who.value);
      if (!n.length) return toast("Type a username to add");
      api("/api/dms/" + encodeURIComponent(t.id) + "/members", { members: n }).then(function (j) {
        if (!j || !j.ok) return toast((j && j.error) || "Couldn't add them");
        upsert(j.thread); f.who.value = ""; j.created ? (closeDrop(), openThread(j.thread.id)) : renderHead();
      }).catch(function () { toast("Couldn't add them"); });
    }
  }
  function leaveGroup(t) {
    api("/api/dms/" + encodeURIComponent(t.id) + "/leave", {}).then(function (j) {
      if (!j || !j.ok) return toast((j && j.error) || "Couldn't leave");
      versions[t.id]=++revision;S.threads = S.threads.filter(function (x) { return x.id !== t.id; }); S.call && S.call.id === t.id && leaveCall(); setMode("dms");
    }).catch(function () {});
  }

  /* ---------- voice calls (WebRTC mesh) ---------- */
  function paintCall() {
    var bar = pane && pane.querySelector(".dmx-callbar"), c = S.call;
    if (!bar) return;
    if (!c || c.id !== S.cur) { bar.hidden = true; bar.innerHTML = ""; renderHead(); return; }
    var t = thread(c.id), ppl = (S.calls[c.id] || []).map(function (p) { return memberOf(t, p.user); });
    var who = Object.keys(S.speaking).filter(function (u) { return S.speaking[u]; })[0];
    bar.hidden = false;
    bar.innerHTML = '<span class="dmx-stack">' + ppl.slice(0, 4).map(function (m) { return av(m, 30); }).join("") + '</span><span class="dmx-callbar-t"><b>' + esc(who ? who + " is speaking" : ppl.length > 1 ? ppl.length + " on call" : "calling…") + '</b><small class="dmx-timer">0:00</small></span><button type="button" class="dmx-ib' + (c.muted ? " on" : "") + '" data-act="mute" aria-label="' + (c.muted ? "Unmute" : "Mute") + '">' + (c.muted ? I.micoff : I.mic) + '</button><button type="button" class="dmx-ib' + (c.deaf ? " on" : "") + '" data-act="deaf" aria-label="' + (c.deaf ? "Turn sound on" : "Turn sound off") + '">' + (c.deaf ? I.deaf : I.spk) + '</button><button type="button" class="dmx-ib dmx-end" data-act="end" aria-label="End call">' + I.phone + "</button>";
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
      if(S.call!==c)return;
      leaveCall(true);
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
    Object.keys(c.an).forEach(function(u){unwatch(c,u);});
    clearInterval(loopId);loopId=0;
    if(actx){actx.close().catch(function(){});actx=null;}
    S.speaking = {};
    paintCall();
  }
  function unwatch(c,u){var a=c.an[u];if(!a)return;try{a.src.disconnect();a.an.disconnect();}catch(e){}delete c.an[u];}
  function dropPeer(c, u) {
    unwatch(c,u);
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
      unwatch(c,u);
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
    ringBar.innerHTML = av(t ? memberOf(t, d.from) : { username: d.from }, 34, "dmx-spk") + '<span><b>' + esc(d.from) + '</b><small>' + esc(t && t.kind === "group" ? "calling " + title(t) : "voice call") + '</small></span><button type="button" class="dmx-ib dmx-end" data-r="no" aria-label="Decline">' + I.phone + '</button><button type="button" class="dmx-ib dmx-go" data-r="yes" aria-label="Accept">' + I.phone + "</button>";
    document.body.appendChild(ringBar);
    ringBar.addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (!b) return; var id = S.ring; hideRing(); if (b.getAttribute("data-r") === "yes") { setMode("dms", id); joinCall(id); } });
    setTimeout(function () { S.ring === d.threadId && hideRing(); }, 45e3);
  }
  function hideRing(keep) { ringBar && ringBar.remove(); ringBar = null; keep || (S.ring = null); }

  /* ---------- live events from the chat socket ---------- */
  document.addEventListener("mp-dm", function (ev) {
    var d = ev.detail || {};
    if (d.t === "dm_msg" && d.m) { thread(d.threadId) ? addMsg(d.threadId, d.m) : load().then(function () { addMsg(d.threadId, d.m); }); }
    else if (d.t === "dm_read" && d.user && d.threadId) {
      var t = thread(d.threadId);
      if (t && t.kind === "group" && others(t).some(function(member) { return low(member.username) === low(d.user); })) {
        mergeReceipts(d.threadId, { [low(d.user)]: d.seenThrough });
        paintReceipts(d.threadId);
      }
    }
    else if (d.t === "dm_thread" && d.thread) { upsert(d.thread); S.calls[d.thread.id] = d.thread.call || []; paintPill(); S.mode === "dms" && !S.cur && renderInbox(); if (S.cur === d.thread.id) { renderHead(); paintReceipts(d.thread.id); } }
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
  function catchUpDM(){if(S.cur)syncThread(S.cur,false);}
  document.addEventListener("mp-live-connected", function () { mount(); load(); catchUpDM(); if (S.call) { send({ t: "dm_call_join", threadId: S.call.id }); } });
  window.addEventListener("online", catchUpDM);
  // iOS can leave the socket open on paper after suspending the Home Screen app.
  // Catch up while this conversation is actually on screen, without reopening it.
  setInterval(function(){if(Date.now()-lastHistorySync>=14e3)catchUpDM();},15e3);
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
  document.addEventListener("visibilitychange",function(){if(!document.hidden)catchUpDM();});
  window.addEventListener("scroll",function(){if(S.cur)markRead(S.cur);},{passive:true});
  document.addEventListener("mp-dismiss-menu",closeDrop);
  window.MPDM = { dismiss:closeDrop, open: setMode, start: start, call: joinCall, leave: leaveCall, state: S, target: function () { return S.mode === "dms" && S.cur ? S.cur : null; }, dmUser: function (u) { return start([u]); } };
})();
