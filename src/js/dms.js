/* DMs and group DMs (dc t779u, Option 1 picked t780u).
   Globe · DMs pill at the top of Chat, DM in the avatar hold menu, a DMs inbox, 1:1 and group
   threads. Talks to /api/dms on the Worker. */
(function () {
  "use strict";
  if (window.MPDM) return;
  var API = "https://api.misereperdue.com";
  var S = { mode: "dms", threads: [], cur: null, reads: Object.create(null), readSent: Object.create(null) };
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
    back: '<svg viewBox="0 0 24 24"><path d="M15 18.5 8.5 12 15 5.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 4.5v15M4.5 12h15"/></svg>',
    addp: '<svg viewBox="0 0 24 24"><circle cx="9.5" cy="8" r="3.5"/><path d="M3 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/></svg>',
    group: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 4.9a3.3 3.3 0 0 1 0 6.3M17.5 13.8a6 6 0 0 1 3.5 5.7"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    recent: '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3 4.5v4h4M3.4 8.5A6.7 6.7 0 1 1 4.3 14M10 6.7v3.6l2.2 1.3"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 5.5V19"/><path d="M18 11C18 11 13.6 5 12 5S6 11 6 11"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  function avUrl(m) { return m && m.hasAvatarImg ? API + "/api/avatarimg/" + encodeURIComponent(m.username) + "?v=" + (parseInt(m.avatarV, 10) || 0) : "img/default-avatar.jpg"; }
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
  var presence = null, presenceRequest = null, presenceAt = 0, presenceTimer = 0;
  var globeMute, globeMuteRequest = null, mutePending = new Map();
  var BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ph="skip"><path d="M5.16 11.49c-.07 1.4.01 2.88-1.24 3.82A2.3 2.3 0 0 0 3 17.14C3 18.17 3.8 19 4.8 19h14.4c1 0 1.8-.83 1.8-1.86 0-.72-.34-1.4-.92-1.83-1.25-.94-1.16-2.42-1.24-3.82a6.85 6.85 0 0 0-13.68 0Z"/><path d="M15 19a3 3 0 0 1-6 0"/></svg>';
  function notifyBell(key,state){
    var label=state===true?"Unmute chat notifications":"Mute chat notifications";
    return '<button type="button" class="dmx-ib dmx-notify fd-thb fd-thbell'+(state===false?' is-on':'')+'" data-act="notifications" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(state===true)+'"'+(typeof state!=="boolean"?" disabled":"")+'>'+BELL+'</button>';
  }
  function paintNotifyBell(bell,key,state){
    if(!bell)return;
    var pending=mutePending.has(key), muted=mutePending.get(key)??state;
    bell.disabled=typeof state!=="boolean";
    if(pending)bell.setAttribute("aria-busy","true");else bell.removeAttribute("aria-busy");
    bell.classList.toggle("is-on",muted===false);
    bell.setAttribute("aria-pressed",String(muted===true));
    bell.title=muted===true?"Unmute chat notifications":"Mute chat notifications";
    bell.setAttribute("aria-label",bell.title);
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
  function updateGlobeMute(){
    var owner=low(me()?.username);
    if(!owner||globeMuteRequest||typeof globeMute==="boolean")return;
    var req=globeMuteRequest={};
    api("/api/chat/notifications").then(function(j){
      if(globeMuteRequest===req&&low(me()?.username)===owner&&typeof j?.notificationsMuted==="boolean"){
        globeMute=j.notificationsMuted;paintGlobeBell();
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

  /* The OpenMLS beta owns a separate composer and history. Its UI never
     passes decrypted text to this ordinary DM module or the chat Worker. */
  var privateFrame=null, privateThread=null, privateChoice=new Map();
  var privateSpinnerUntil=0, privateSpinnerTimer=0, privateInviteSerial=0, privateInviteRow=null, privateGate=null, privateWarm=null;
  function privateAllowed(){return document.documentElement.dataset.privateChatPreview==="1";}
  function privateSupported(t){return !!(t && ((t.kind==="dm" && t.members?.length===2)||(t.kind==="group" && document.documentElement.dataset.privateGroupPreview==="1" && t.members?.length>=2)));}
  function privateAccount(){
    var u=me();return Number.isSafeInteger(u?.numId)&&u.numId>=0?String(u.numId):"";
  }
  function privateSelected(){
    var account=privateAccount(),key="mp-chat-private-mode:"+account;
    if(!privateAllowed()||!account)return false;
    if(privateChoice.has(key))return privateChoice.get(key);
    try{
      var saved=sessionStorage.getItem(key);
      if(saved!==null)return saved==="1";
      // Keep previously enabled conversations protected when the per-chat
      // switches move to the inbox, unless the person opts out explicitly.
      var prefix="mp-chat-private:"+account+":";
      for(var i=0;i<sessionStorage.length;i++){
        var k=sessionStorage.key(i);
        if(k?.startsWith(prefix)&&sessionStorage.getItem(k)==="1"){setPrivateChoice(true);return true;}
      }
    }catch(_){}
    return false;
  }
  function setPrivateChoice(on){
    var account=privateAccount();if(!account)return;
    var key="mp-chat-private-mode:"+account;privateChoice.set(key,on);
    try{sessionStorage.setItem(key,on?"1":"0");}catch(_){}
  }
  function paintPrivateToggle(button){
    if(!button)return;
    var on=privateSelected();
    button.setAttribute("aria-pressed",String(on));
    button.setAttribute("aria-label",on?"Turn off encrypted mode":"Turn on encrypted mode");
    var spinning=on&&Date.now()<privateSpinnerUntil;
    button.setAttribute("aria-busy",String(spinning));
    button.classList.toggle("is-loading",spinning);
    button.classList.toggle("is-on",on&&!spinning);
  }
  var mixedTimeline=null, privateLane=null;
  function autoDirectPreview(){return document.documentElement.dataset.privateDirectAuto==="1";}
  function openPrivateLane(id,t,on){
    if(!autoDirectPreview()||t.kind!=="dm"){openMixedTimeline(id,t,on);return;}
    var account=privateAccount(),token=localStorage.getItem("chat_token");
    if(privateLane?.id===id&&privateLane.account===account&&privateLane.token===token){
      if(privateLane.settled)openMixedTimeline(id,t,on,privateLane.duo);
      return;
    }
    if(on)chat.setAttribute("data-dmx-private","1");
    var lane=privateLane={id:id,account:account,token:token,settled:false,duo:false};
    privateDirectStatus(id,token).then(function(status){
      if(privateLane!==lane||id!==S.cur||account!==privateAccount()||token!==localStorage.getItem("chat_token"))return;
      lane.duo=status!=="ready";lane.settled=true;
      paintPrivateFrame();
    }).catch(function(){if(privateLane===lane)privateLane=null;});
  }

  function privateInvitesOff(){return document.documentElement.dataset.privateDirectInvitesOff==="1";}
  function mixedEnabled(){
    return privateAllowed()&&document.documentElement.dataset.privateMixedPreview==="1";
  }
  function clearInviteMessage(row){
    if(!row)return;
    row.classList.remove("dmx-durable-invite");
    row.querySelector(":scope > .dmx-secure-invite")?.remove();
  }
  function removeMixedTimeline(){
    if(!mixedTimeline)return;
    var prev=mixedTimeline;mixedTimeline=null;
    clearInterval(prev.timer);prev.observer?.disconnect();prev.sizeObserver?.disconnect();prev.stopSizing?.();
    prev.list.style.removeProperty("--dmx-mixed-gap");
    clearInviteMessage(prev.durableRow);
    prev.list.querySelectorAll(".dmx-secure-row").forEach(function(node){node.remove();});
  }
  function clearPrivateFrame(){
    removeMixedTimeline();
    privateFrame?.remove();privateFrame=null;privateThread=null;
    chat?.removeAttribute("data-dmx-private");
    chat?.removeAttribute("data-dmx-mixed");
    chat?.removeAttribute("data-dmx-mixed-view");
  }
  function mixedCurrent(m){
    return mixedTimeline===m&&m.list.isConnected&&S.cur===m.id&&S.mode==="dms"&&privateAccount()===m.account&&!revoked.has(m.id);
  }
  function layoutMixed(m){
    if(!mixedCurrent(m))return;
    var list=m.list;
    var plain=Array.from(list.children).filter(function(n){return n.classList.contains("chat-msg")&&n.dataset.dm===m.id&&!n.classList.contains("chat-typing-msg");});
    // Ordinary history is rendered in batches. Do not pin an old invite
    // to the start of the visible slice when its earlier messages are unloaded.
    var stamp=m.invite?.ts,first=Number(plain[0]?.dataset.ts||0);
    var showInvite=!m.invite?.messageId&&stamp>0&&(first>0||m.historyReady)&&
      !(stamp<first&&C().dmHasUnrenderedHistoryBefore?.(m.id,stamp));
    var entries=m.rows.concat(showInvite?[m.invite]:[]).sort(function(a,b){return a.ts-b.ts||a.order-b.order;});
    var bottom=document.scrollingElement,keep=bottom.scrollHeight-bottom.scrollTop-innerHeight<120;
    m.observer.disconnect();
    var mark=m.invite?.messageId?plain.find(function(node){
      return node.dataset.id===m.invite.messageId&&low(node.dataset.user)===m.invite.author;
    }):null;
    if(m.durableRow!==mark){clearInviteMessage(m.durableRow);m.durableRow=mark;}
    if(mark){
      mark.classList.add("dmx-durable-invite");
      if(m.invite.node.parentNode!==mark)mark.append(m.invite.node);
    }
    var keepNodes=new Set(entries.map(function(x){return x.node;}));
    if(mark)keepNodes.add(m.invite.node);
    list.querySelectorAll(".dmx-secure-row").forEach(function(node){if(!keepNodes.has(node))node.remove();});
    var cursor=0;
    var plan=entries.map(function(item){
      while(cursor<plain.length&&Number(plain[cursor].dataset.ts||0)<=item.ts)cursor++;
      item.node.dataset.dm=m.id;
      return {node:item.node,anchor:plain[cursor]||null};
    });
    for(var i=plan.length-1;i>=0;i--){
      var item=plan[i], next=plan[i+1];
      var before=next&&next.anchor===item.anchor?next.node:item.anchor;
      if(item.node.parentNode!==list||item.node.nextSibling!==before)list.insertBefore(item.node,before);
    }
    m.observer.observe(list,{childList:true});
    if(keep&&entries.length)bottom.scrollTop=bottom.scrollHeight;
  }
  async function refreshMixedInvite(m,fromClick){
    if(!mixedCurrent(m)||m.kind!=="dm")return;
    if(m.checking){if(fromClick)m.recheck=true;return;}
    m.checking=true;
    try{
      var state=await privateDirectStatus(m.id,localStorage.getItem("chat_token"),true);
      if(!mixedCurrent(m))return;
      if(state.status==="invite"||state.deliveryPending||!state.ts){if(m.invite){m.invite=null;layoutMixed(m);}return;}
      if(!fromClick&&m.invite?.room===state.room&&m.invite?.status===state.status&&m.invite?.ts===state.ts&&m.invite?.messageId===state.messageId)return;
      var card=m.invite?.room===state.room?m.invite.node:document.createElement("article");
      var box=document.createElement("div"), icon=document.createElement("span"), body=document.createElement("span");
      var headline=document.createElement("b"),details=document.createElement("span"),stamp=document.createElement("time");
      card.className="dmx-secure-row dmx-secure-invite"+(state.mine?" is-mine":"");
      card.dataset.ts=String(state.ts);
      var author=state.mine?me():thread(m.id)?.members?.find(function(member){return privateMember(member)===state.sender;});
      var avatar=card.querySelector(".dmx-invite-avatar");
      if(author&&!avatar){
        avatar=document.createElement("img");avatar.className="dmx-invite-avatar";
        avatar.alt="";avatar.src=avUrl(author);avatar.decoding="async";
      }
      box.className="chat-bubble dmx-invite-bubble";
      icon.className="dmx-invite-icon";icon.setAttribute("aria-hidden","true");
      icon.innerHTML='<svg viewBox="0 0 24 24" data-ph="skip"><rect x="5.5" y="10.5" width="13" height="10" rx="3"/><path d="M8.5 10.5v-3a3.5 3.5 0 1 1 7 0v3M12 14.5v2"/></svg>';
      body.className="dmx-invite-body";headline.textContent="Encrypted chat invite";
      details.className="dmx-invite-details";
      var sent=new Date(state.ts);
      stamp.dateTime=sent.toISOString();
      stamp.textContent=sent.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
      stamp.title=sent.toLocaleString();
      if(state.status!=="accept"){
        var label=document.createElement("span");label.className="dmx-invite-status";
        if(state.status==="ready"){
          label.innerHTML='<svg viewBox="0 0 16 16" data-ph="skip" aria-hidden="true"><path d="m3.5 8 3 3 6-6"/></svg>Accepted';
        }else label.textContent="Invite sent";
        details.append(label);
      }
      details.append(stamp);body.append(headline,details);box.append(icon,body);
      if(state.status==="accept"){
        var button=document.createElement("button");button.type="button";
        button.textContent="Accept";button.setAttribute("aria-label","Accept encrypted invite");
        button.onclick=async function(){
          if(button.disabled||!mixedCurrent(m))return;
          button.disabled=true;
          try{
            await privateInviteOperation(m.id,"accept");
            if(mixedCurrent(m))await refreshMixedInvite(m,true);
          }catch(_){if(mixedCurrent(m))toast("Couldn’t accept the encrypted invite. Try again.");}
          finally{button.disabled=false;}
        };box.append(button);
      }
      var oldBox=card.querySelector(".dmx-invite-bubble");
      if(oldBox){
        var focus=oldBox.contains(document.activeElement);
        oldBox.replaceWith(box);
        if(focus){box.tabIndex=-1;box.focus({preventScroll:true});}
      }else{if(avatar)card.append(avatar);card.append(box);}
      m.invite={room:state.room,node:card,ts:state.ts,order:-1,status:state.status,messageId:state.messageId,author:low(author?.username)};layoutMixed(m);
    }catch(_){/* A beta lookup never blocks ordinary chat. */}
    finally{m.checking=false;if(m.recheck){m.recheck=false;refreshMixedInvite(m,true);}}
  }
  function openMixedTimeline(id,t,compose,duo){
    var list=chat?.querySelector(".chat-msgs");
    if(!list||!privateSupported(t)){if(compose)chat?.setAttribute("data-dmx-private","1");return;}
    var key=privateAccount()+":"+id+":mixed:"+compose+":"+!!duo;
    if(privateThread===key&&privateFrame?.isConnected)return;
    clearPrivateFrame();
    chat.setAttribute("data-dmx-mixed-view","1");
    var frame=document.createElement("iframe");
    frame.className="dmx-private-frame dmx-mixed-frame";frame.title="Encrypted composer";frame.referrerPolicy="same-origin";
    frame.hidden=!compose;frame.src="/chat-private-frame#mixed/"+(compose?"compose":"read")+"/"+(duo?"duo":t.kind==="group"?"group":"direct")+"/"+encodeURIComponent(id);
    if(compose){
      if(document.activeElement?.closest(".chat-inputrow"))document.activeElement.blur();
      chat.setAttribute("data-dmx-private","1");chat.setAttribute("data-dmx-mixed","1");
    }
    var m={id:id,account:privateAccount(),kind:t.kind,list:list,frame:frame,rows:[],invite:null,checking:false,timer:0,observer:null};
    m.observer=new MutationObserver(function(){layoutMixed(m);});
    mixedTimeline=m;privateFrame=frame;privateThread=key;
    (chat.querySelector(".dmx-pane")||chat).append(frame);
    var dock=compose?frame:chat.querySelector(".chat-inputrow");
    if(dock){
      var seat=function(){
        if(!mixedCurrent(m))return;
        var rect=dock.getBoundingClientRect();
        // The stock bar can grow with multiline input. Its actual footprint
        // keeps newly arriving invite actions above it and still tappable.
        if(rect.height>0)list.style.setProperty("--dmx-mixed-gap",Math.max(100,Math.ceil(innerHeight-rect.top+14))+"px");
      };
      if(window.ResizeObserver){m.sizeObserver=new ResizeObserver(seat);m.sizeObserver.observe(dock);}
      var pending=0;
      var resize=function(){cancelAnimationFrame(pending);pending=requestAnimationFrame(function(){
        if(compose&&mixedCurrent(m)){
          var vv=window.visualViewport, covered=0;
          if(vv&&vv.scale===1&&document.activeElement===frame&&innerHeight-vv.height>100){
            var top=Math.max(0,Math.min(vv.offsetTop||0,innerHeight-vv.height));
            covered=Math.max(0,innerHeight-(vv.height+top));
          }
          if(covered)frame.style.setProperty("--dmx-encrypted-keyboard",Math.round(covered)+"px");
          else frame.style.removeProperty("--dmx-encrypted-keyboard");
        }
        seat();
      });};
      window.visualViewport?.addEventListener("resize",resize);
      window.visualViewport?.addEventListener("scroll",resize);
      window.addEventListener("resize",resize);
      m.stopSizing=function(){cancelAnimationFrame(pending);window.visualViewport?.removeEventListener("resize",resize);window.visualViewport?.removeEventListener("scroll",resize);window.removeEventListener("resize",resize);};
      seat();
    }
    if(t.kind==="dm"&&!privateInvitesOff()){refreshMixedInvite(m);m.timer=setInterval(function(){if(!document.hidden)refreshMixedInvite(m);},5000);}
  }
  function submitMixedNodes(source,id,entries){
    var m=mixedTimeline;
    if(!m||source!==m.frame.contentWindow||id!==m.id||!mixedCurrent(m)||!Array.isArray(entries))return false;
    m.rows=entries.filter(function(row){return row?.node?.classList?.contains("dmx-secure-row");}).map(function(row,i){
      if(m.kind==="group"&&!row.node.classList.contains("is-mine")&&Number.isSafeInteger(row.author)){
        var user=thread(id)?.members?.find(function(member){return member.numId===row.author;});
        if(user?.username){
          var name=document.createElement("b");name.className="dmx-secure-author";name.textContent=user.username;
          row.node.firstElementChild?.prepend(name);
        }
      }
      return {node:row.node,ts:Number.isFinite(row.ts)?row.ts:0,order:i};
    });
    layoutMixed(m);return true;
  }
  function mixedComposerReady(source,id,ready){
    var m=mixedTimeline;
    if(m&&source===m.frame.contentWindow&&id===m.id&&mixedCurrent(m))m.frame.classList.toggle("dmx-mixed-frame-ready",!!ready);
  }
  function mixedVerificationLayout(source,id,height){
    var m=mixedTimeline;
    if(!m||source!==m.frame.contentWindow||id!==m.id||m.frame.hidden||!mixedCurrent(m))return;
    if(Number.isFinite(height)&&height>0)m.frame.style.setProperty("--dmx-verify-height",Math.min(360,Math.ceil(height))+"px");
    else m.frame.style.removeProperty("--dmx-verify-height");
  }
  function paintPrivateFrame(){
    var id=S.cur,t=id&&thread(id);
    var on=!!(id && privateSelected() && !revoked.has(id) && S.mode==="dms");
    if(mixedEnabled()&&id&&S.mode==="dms"&&!revoked.has(id)&&chat?.closest("#journal.on")){
      if(privateSupported(t)){openPrivateLane(id,t,on);return;}
    }
    if(!on || !chat?.closest("#journal.on")){clearPrivateFrame();return;}
    var support=privateSupported(t),key=privateAccount()+":"+id+":"+(support?"frame":t?"unavailable":"loading");
    if(privateThread===key&&privateFrame?.isConnected)return;
    clearPrivateFrame();
    if(document.activeElement?.closest(".chat-inputrow"))document.activeElement.blur();
    chat.dataset.dmxPrivate="1";
    var frame=document.createElement(support?"iframe":"div");
    if(support){
      frame.className="dmx-private-frame";frame.title="Encrypted chat beta";frame.referrerPolicy="same-origin";
      frame.src="/chat-private-frame#"+(t.kind==="group"?"group/":"")+encodeURIComponent(id);
    }else{
      frame.className="dmx-private-frame dmx-private-unavailable";
      frame.setAttribute("role","status");
      frame.textContent=t?"Encrypted mode isn’t available in this chat. Go back to Chats to turn it off.":"Preparing encrypted chat…";
    }
    var host=chat.querySelector(".dmx-pane")||chat;
    host.append(frame);privateFrame=frame;privateThread=key;
  }
  function privateInboxControl(){
    if(!privateAllowed()||!privateAccount())return "";
    return '<button type="button" class="dmx-private-toggle" data-act="private-beta" aria-pressed="false" aria-label="Turn on encrypted mode">'+
      '<span class="mp-cd-box dmx-private-material" aria-hidden="true"><svg viewBox="0 0 24 24" data-ph="skip"><rect x="5.5" y="10.5" width="13" height="10" rx="3"/><path d="M8.5 10.5v-3a3.5 3.5 0 1 1 7 0v3M12 14.5v2"/></svg><i class="dmx-private-spin"></i><span class="dmx-private-label">Encrypted <small class="mp-cd-box">BETA</small></span></span></button>';
  }
  function privateMember(user){
    return Number.isSafeInteger(user?.numId)&&user.numId>=0&&typeof user.username==="string" ?
      "u"+user.numId+":"+low(user.username) : "";
  }
  async function privateRooms(token){
    var signal=new AbortController(), timer=setTimeout(function(){signal.abort();},7000);
    try{
      if(!token)throw Error("Account not ready");
      var response=await fetch("/api/private/rooms",{headers:{Authorization:"Bearer "+token},credentials:"omit",redirect:"error",cache:"no-store",signal:signal.signal});
      if(!response.ok)throw Error("Encryption not available");
      var list=await response.json();
      if(!Array.isArray(list.rooms))throw Error("Encryption not available");
      return list;
    }finally{clearTimeout(timer);}
  }
  function warmPrivateRooms(){
    var token=localStorage.getItem("chat_token"),who=privateMember(me());
    if(!token||!who)return;
    var warm={token:token,who:who,at:Date.now(),list:null};
    privateWarm=warm;
    privateRooms(token).then(function(list){if(privateWarm===warm&&list.who===who)warm.list=list;}).catch(function(){});
  }
  async function privateDirectStatus(id,token,detail,allowWarm){
    var t=thread(id), who=privateMember(me());
    var members=t?.members?.map(privateMember);
    if(t?.kind!=="dm"||members?.length!==2||!who||!members.includes(who))throw Error("Thread not ready");
    var peer=members.find(function(m){return m&&m!==who;});
    if(!peer||!token)throw Error("Account not ready");
    function match(list){return list?.rooms.find(function(r){return (r.a===who&&r.b===peer)||(r.a===peer&&r.b===who);});}
    var warm=privateWarm,room=allowWarm&&warm?.token===token&&warm.who===who&&Date.now()-warm.at<15000&&match(warm.list);
    // A cached yes can open the shell at once; the isolated frame still
    // authenticates the room and device before it enables the send action.
    if(!(room?.expires>Date.now()&&(room.ready===true||room.ready===1))){
      var list=await privateRooms(token);
      if(list.who!==who||localStorage.getItem("chat_token")!==token)throw Error("Account changed");
      room=match(list);
    }
      var status=!room?"invite":room.deliveryPending&&room.a===who?"deliver":room.ready===true||room.ready===1?"ready":room.b===who?"accept":"pending";
      if(!detail)return status;
      var stamp=room?.invitedAt??(Number(room?.expires)-604800000);
      var ts=Number.isSafeInteger(stamp)&&stamp>0&&stamp<8640000000000000?stamp:0;
      return {status:status,room:room?.id,ts:ts,mine:room?.a===who,sender:room?.a,messageId:room?.inviteMessageId,deliveryPending:room?.deliveryPending===true};
  }
  function privateInviteOperation(id,action){
    return new Promise(function(resolve,reject){
      var frame=document.createElement("iframe"), timer;
      var nonce=crypto.randomUUID().replaceAll("-","");
      frame.hidden=true;frame.title="Encrypted DM invitation";frame.referrerPolicy="same-origin";
      frame.src="/chat-private-frame#inbox/"+action+"/"+encodeURIComponent(id)+"/"+nonce;
      function done(error){
        clearTimeout(timer);window.removeEventListener("message",read);frame.remove();
        if(error)reject(error);else resolve();
      }
      function read(event){
        if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=="mp-private-inbox"||event.data.nonce!==nonce)return;
        done(event.data.ok===true?null:Error("Invitation unavailable"));
      }
      window.addEventListener("message",read);
      timer=setTimeout(function(){done(Error("Invitation timed out"));},12000);
      document.body.append(frame);
    });
  }
  var PRIVATE_ROW_LABELS={checking:"Checking…",invite:"Invite user",accept:"Accept invite",pending:"Invite sent",deliver:"Retry invite",ready:"Open encrypted DM",retry:"Try again"};
  function paintPrivateInviteRow(){
    pane?.querySelectorAll(".dmx-inbox-rows [data-open]").forEach(function(row){
      var selected=privateSelected()&&privateInviteRow?.id===row.dataset.open;
      var state=selected?privateInviteRow.state:"";
      var chip=row.querySelector(".dmx-private-row-state");
      if(!chip)return;
      if(row.dataset.privateInvite===(state||undefined))return;
      if(state){
        row.dataset.privateInvite=state;
        row.setAttribute("aria-label",(row.querySelector(".dmx-row-m b")?.textContent||"Direct message")+" · "+PRIVATE_ROW_LABELS[state]);
        chip.textContent=PRIVATE_ROW_LABELS[state];
      }else{
        delete row.dataset.privateInvite;
        row.removeAttribute("aria-label");
        chip.textContent="";
      }
    });
  }
  async function gatePrivateDirect(id,animate,origin){
    var account=privateAccount(),token=localStorage.getItem("chat_token");
    var prior=privateInviteRow?.id===id?privateInviteRow.state:"";
    if(privateGate?.id===id&&privateGate.serial===privateInviteSerial)return;
    var serial=++privateInviteSerial;privateGate={id:id,serial:serial};
    function current(){return serial===privateInviteSerial&&privateAccount()===account&&localStorage.getItem("chat_token")===token&&privateSelected()&&S.mode==="dms"&&!S.cur;}
    function state(value){privateInviteRow={id:id,state:value};paintPrivateInviteRow();}
    try{
      if(!thread(id))await load();
      if(!current())return;
      if(thread(id)?.kind==="group"){privateInviteRow=null;return openThread(id,animate,origin,true);}
      var result=await privateDirectStatus(id,token,false,true);
      if(!current())return;
      if(result==="ready"){
        privateInviteRow=null;
        return openThread(id,animate,origin,true);
      }
      if(privateInvitesOff()){
        privateInviteRow=null;paintPrivateInviteRow();
        toast("Encrypted messaging isn’t set up for this chat yet.");return;
      }
      if((result==="invite"||result==="accept"||result==="deliver")&&prior===result&&origin?.matches("[data-open]")){
        state("checking");
        await privateInviteOperation(id,result==="deliver"?"invite":result);
        if(!current())return;
        result=await privateDirectStatus(id,token);
        if(!current())return;
      }
      state(result);
      if(result==="pending")toast("Invite sent. They can accept from Chats with encryption on.");
    }catch(_){
      if(current()){
        if(!privateInvitesOff())state("retry");
        toast("Couldn’t check encryption. Tap the chat to try again.");
      }
    }finally{if(privateGate?.serial===serial)privateGate=null;}
  }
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
    var page=chat.closest('#journal');if(page&&page!==observedPage){if(pageObserver)pageObserver.disconnect();observedPage=page;pageObserver=new MutationObserver(function(){if(privateAllowed())paintPrivateFrame();if(S.cur&&threadVisible(S.cur))syncThread(S.cur,false);else queueWarmThread();});pageObserver.observe(page,{attributes:true,attributeFilter:['class']});}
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
      nav.innerHTML = '<div class="dmx-head-row dmx-globe-info"><button type="button" class="dmx-room-back dmx-ib dmx-ib-soft" aria-label="Back to Chats">' + I.back +
        '</button><span class="dmx-head-id"><span class="dmx-room-icon" aria-hidden="true">'+(window.MPGlassIcon?.("globe","dmx-globe-glass")||I.globe)+'</span><span class="dmx-head-t"><b>Globe</b></span></span>'+
        notifyBell("globe",globeMute)+'<span class="dmx-room-online" hidden></span></div>';
      nav.querySelector(".dmx-room-back").onclick = backToInbox;
      nav.querySelector(".dmx-notify").onclick = function(){toggleNotifications(null);};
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
    var rules = id ? '#chat.dmx-on .chat-msgs>:not(.chat-msg[data-dm="' + id + '"],.dmx-secure-row[data-dm="' + id + '"],.dmx-history-skeleton){display:none!important}' : "#chat .chat-msgs>:is(.chat-msg,.dmx-secure-row)[data-dm]{display:none!important}";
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
      clearPrivateFrame();privateWarm=null;
      stopInboxWink();
      presence=null;presenceRequest=null;presenceAt=0;clearTimeout(presenceTimer);presenceTimer=0;globeMute=undefined;globeMuteRequest=null;mutePending.clear();
      clearChatSkeleton();historySeen.clear();dropWarmThread();warmIdleKey="";inboxSyncedAt=0;threadEpoch++;revision++;versions=Object.create(null);S.threads=[];S.cur=null;S.mode="dms";inboxFilter="all";inboxScroll=0;inboxReady=false;savedInbox=null;cancelChatMotion();loading=null;loadError=false;
      S.reads=Object.create(null);S.readSent=Object.create(null);delivered.clear();revoked.clear();unreadSnapshot.clear();readTimers.forEach(clearTimeout);readTimers.clear();pane.replaceChildren();chat.classList.remove("dmx-on","dmx-thread");paintFilter();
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
  }
  function captureChatTile(row) {
    if (!row?.isConnected || !row.matches(".dmx-row") || !canMoveChat()) return null;
    var rect = row.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight) return null;
    return {rect:rect, radius:Math.min(rect.width/2,rect.height/2,parseFloat(getComputedStyle(row).borderTopLeftRadius)||0)};
  }
  function morphChatTile(snapshot, head) {
    if (!snapshot || !head?.animate || !canMoveChat()) return false;
    var from = snapshot.rect, to = head.getBoundingClientRect();
    if (!to.width || !to.height) return false;
    var proxy = document.createElement("div");
    proxy.className = "dmx-open-proxy";
    proxy.setAttribute("aria-hidden", "true");
    proxy.inert = true;
    Object.assign(proxy.style,{left:from.left+"px",top:from.top+"px",width:from.width+"px",height:from.height+"px",borderRadius:snapshot.radius+"px"});
    chat.append(proxy);
    var end = "translate3d("+(to.left-from.left)+"px,"+(to.top-from.top)+"px,0) scale("+to.width/from.width+","+to.height/from.height+")";
    var motion, watchdog, stopped = false;
    function stop() {
      if(stopped)return;
      stopped = true;
      clearTimeout(watchdog);
      chatMotions.delete(stop);
      if(motion){motion.onfinish=motion.oncancel=null;motion.cancel();}
      proxy.remove();
    }
    try {
      // A decorative silhouette, not a duplicate inbox row or a replacement
      // header. A stalled compositor starts it transparent; the real pill
      // is visible and interactive independently of animation and history.
      motion=proxy.animate([
        {transform:"translate3d(0,0,0)",opacity:0,offset:0},
        {transform:"translate3d("+((to.left-from.left)*.14)+"px,"+((to.top-from.top)*.14)+"px,0)",opacity:.48,offset:.14},
        {transform:end,opacity:0,offset:1}
      ],{duration:238,easing:"cubic-bezier(.22,.58,.3,1)",fill:"both"});
      motion.id="dm-chat-tile-morph";
    } catch (_) { stop();return false; }
    chatMotions.add(stop);
    motion.onfinish=motion.oncancel=stop;
    watchdog=setTimeout(stop,270);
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
    if(privateFrame)clearPrivateFrame();
    paintPill();
    var wasRoom = S.mode === "room", previous = S.cur, tile = m === "room" ? captureChatTile(origin) : null;
    var returning = wasRoom || !!previous;
    cancelChatMotion();
    clearChatSkeleton();
    closeDrop(); threadEpoch++;
    S.mode = m === "dms" ? "dms" : "room";
    chat.classList.toggle("dmx-on", S.mode === "dms");
    if (S.mode === "room") {
      stopInboxWink();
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
    if (reused) { if (savedInbox.parentNode !== pane) pane.replaceChildren(savedInbox); savedInbox = null; paintGlobePresence(); mountInboxWink(); }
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
    if(loadedUser&&loadedUser!==user){S.threads=[];S.cur=null;}
    loadedUser=user;var rev=revision;
    var request=api("/api/dms").then(function(j){
      if(low((me()||{}).username)!==user)return;
      if(!j||!j.ok||!Array.isArray(j.threads))throw Error("unavailable");
      loadError=false;inboxReady=true;inboxSyncedAt=Date.now();
      // Merge around newer live events/read receipts rather than issuing another inbox fetch.
      var old=S.threads,seen=new Set();
      S.threads=j.threads.filter(function(t){return !(revoked.has(t.id)&&Number.isSafeInteger(t.membersV)&&t.membersV<=revoked.get(t.id))&&!((versions[t.id]||0)>rev&&!old.some(function(x){return x.id===t.id;}));}).map(function(t){seen.add(t.id);var newer=old.find(function(x){return x.id===t.id;});if(newer&&((versions[t.id]||0)>rev||(newer.membersV||0)>(t.membersV||0)))return newer;revoked.delete(t.id);noteUnreadSnapshot(t);return keepNewerPreview(t,newer);});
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
      var people = presence ? Array.from(presence.values()) : [];
      var visible = people.filter(function(m){return !window.mpHide?.is?.(m.username);});
      var shown=visible.slice(0,3), extra=visible.length-shown.length;
      room.hidden=!presence;
      var key=JSON.stringify([shown.map(function(m){return [m.username,avUrl(m)];}),extra]);
      if(room._dmxPresenceKey!==key){
        room._dmxPresenceKey=key;
        room.innerHTML='<span class="dmx-room-faces" aria-hidden="true">'+shown.map(function(m){return av(m,22,"dmx-room-avatar");}).join("")+'</span>'+
          (extra>0?'<span class="dmx-room-extra" aria-hidden="true">+'+extra+'</span>':"")+
          '<i class="dmx-presence-dot'+(visible.length?' is-live':'')+'" aria-hidden="true"></i>';
        room.setAttribute("role","img");
        room.setAttribute("aria-label",visible.length+" online"+(shown.length?": "+shown.map(function(m){return "@"+m.username;}).join(", "):"")+(extra?" and "+extra+" others":""));
      }
    }
  }
  document.addEventListener("mp-chat-online-count",function(){paintGlobePresence();refreshPresence(true);});
  window.addEventListener("mp-hidden-change",paintGlobePresence);
  document.addEventListener("mp-chat-view-change",function(){refreshPresence(false);if(S.mode==="room")updateGlobeMute();});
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
      var faces = others(t), group = t.kind === "group";
      var last = t.last, sender = last && last.user;
      var prefix = sender && low(sender) === owner ? "You: " : sender && group ? sender + ": " : "";
      var snippet = last ? (last.text || (last.media ? "Attachment" : "New message")) : "Say hi";
      var time = last?.ts || t.lastTs, n = Math.max(0, Number(t.unread) || 0);
      var members = group ? [...faces, ...(t.members || []).filter(function (m) { return low(m.username) === owner; })] : [], first = members.slice(0,3);
      var icon = group ? '<span class="dmx-group-orb">' + (inboxGroupFaces(first, 24, false) || I.group) + '</span>' : av(faces[0] || { username: "?" }, 44, "dmx-preview-avatar");
      var otherFaces = inboxGroupFaces(members.slice(3), 17, true);
      return '<button type="button" class="dmx-row' + (n ? ' unread' : '') + '" data-open="' + esc(t.id) + '">' + icon
        + '<span class="dmx-row-m"><b>' + esc(title(t)) + '</b><small>' + esc(prefix) + previewText(snippet) + '</small>' + otherFaces + '</span><span class="dmx-row-r">'
        + (time ? '<small class="dmx-recent-time">' + I.recent + '<span>' + ago(time) + '</span></small>' : '') + (n ? '<span class="dmx-badge" aria-label="' + n + ' unread">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</span><span class="mp-cd-box dmx-private-row-state" role="status"></span></button>';
    }).join("");
    var list = pane.querySelector(".dmx-inbox-rows");
    if (!list) {
      var filters = [["all","All",I.globe],["dms","DMs",I.msg],["groups","Groups",I.group]].map(function (item) {
        return '<button type="button" data-filter="' + item[0] + '">' + item[2].replace("<svg ",'<svg aria-hidden="true" ') + '<span>' + item[1] + '</span></button>';
      }).join("");
      pane.innerHTML = '<div class="dmx-inbox"><div class="dmx-inbox-h"><div class="dmx-inbox-title"><h2>Chats</h2></div><div class="dmx-inbox-actions">'+privateInboxControl()
        + '<button type="button" class="dmx-new" data-act="new" aria-label="New message">' + I.plus + 'New</button>'
        + '</div></div><button type="button" class="dmx-row dmx-globe-row" data-act="room"><span class="dmx-world"><canvas aria-hidden="true"></canvas>' + WORLD + '</span><span class="dmx-row-m"><b>Globe</b><small class="dmx-globe-status" hidden><span class="dmx-globe-unread" role="img" hidden><i aria-hidden="true"></i><span class="dmx-globe-unread-num"></span></span><span class="dmx-globe-count" hidden><i aria-hidden="true"></i><span class="dmx-online-count" role="img"></span></span></small></span>' + LIVE_WAVE + '<span class="dmx-globe-next" aria-hidden="true">' + I.back + '</span></button>'
        + '<div class="dmx-inbox-filters" role="group" aria-label="Filter conversations">' + filters + '</div><div class="dmx-inbox-rows"></div></div>';
      list = pane.querySelector(".dmx-inbox-rows");
      mountInboxGlobe();
    }
    paintPrivateToggle(pane.querySelector(".dmx-private-toggle"));
    pane.querySelectorAll(".dmx-inbox-filters button").forEach(function (button) {
      var on = button.dataset.filter === inboxFilter;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", String(on));
    });
    var content = (loadError ? '<p class="dmx-empty" role="status">Couldn’t load your chats. <button type="button" data-act="retry">Retry</button></p>' : '')
      + (rows || (loadError ? '' : !inboxReady ? '<div class="dmx-inbox-loading" role="status"><span>Loading conversations…</span></div>' :
        '<p class="dmx-empty">' + (inboxFilter === "groups" ? "No group chats yet." : inboxFilter === "dms" ? "No direct messages yet." : "No conversations yet.") + '</p>'));
    if (list._lastMarkup !== content) { stopInboxWink(); list.innerHTML = content; list._lastMarkup = content; }
    paintPrivateInviteRow();
    mountInboxWink();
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
  function start(names, ttl, _removedCall, current) {
    var owner=low((me()||{}).username);
    return api("/api/dms", { members: names, title: ttl || undefined }).then(function (j) {
      if(low((me()||{}).username)!==owner||(current&&!current()))return false;
      if (!j || !j.ok) { toast((j && j.error) || "Couldn't start that DM"); return false; }
      upsert(j.thread);
      setMode("dms", j.thread.id);
      return true;
    }).catch(function () { toast("Couldn't start that DM"); return false; });
  }

  /* ---------- thread ---------- */
  function openThread(id, animate, origin, encryptedReady) {
    if(!encryptedReady&&!autoDirectPreview()&&privateSelected()&&thread(id)?.kind!=="group"){
      if(S.cur)setMode("dms");
      return gatePrivateDirect(id,animate,origin);
    }
    var tile = animate === false ? null : captureChatTile(origin);
    if(privateFrame)clearPrivateFrame();
    cancelChatMotion();
    clearChatSkeleton();
    closeDrop();
    ++threadEpoch;
    S.cur = id;
    stopInboxWink();
    saveInbox();
    pane.innerHTML = '<div class="dmx-head"><div class="dmx-head-row"><button type="button" class="dmx-ib dmx-ib-soft" data-act="back" aria-label="Back to Chats">' + I.back + '</button><span class="dmx-head-t"><b>Chat</b></span></div><div id="dmx-group-panel" class="dmx-drop" aria-hidden="true" inert><div class="dmx-drop-in"></div></div></div>';
    var list = chat.querySelector(".chat-msgs"), cached = list?.querySelector('.chat-msg[data-dm="' + CSS.escape(id) + '"]');
    // Build and mask the interactive shell before changing lanes. History starts
    // now, but the tap can paint before cached scrolling or a large batch lays out.
    showChatSkeleton(list, !!cached || historySeen.has(id));
    renderHead(true);
    if(privateAllowed())paintPrivateFrame();
    paintFilter();
    if (animate !== false) enterConversation(pane.querySelector(".dmx-head"), list, tile);
    // The warm timeline is already in memory; seat it now and reveal it on
    // the next layout frame, rather than waiting through the cold paint gate.
    if (cached) finishChatSkeleton(true);
    syncThread(id,true,nextChatPaint());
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
      noteUnreadSnapshot({id:id,lastTs:snapshotTs});
      var keepLatest = initial && hadRows && C().isNearLatest?.();
      if(C().dmIngest)C().dmIngest(id,j.messages||[],true);
      if(mixedTimeline?.id===id){mixedTimeline.historyReady=true;layoutMixed(mixedTimeline);}
      mergeReceipts(id,j.seen);paintReceipts(id);
      if(initial || (prev?.membersV||0)!==(j.thread.membersV||0) || prev?.notificationsMuted!==j.thread.notificationsMuted)renderHead();
      if(initial && chatSkeleton) finishChatSkeleton();
      else if(keepLatest) C().scrollToLatest?.(true);
      paintPill();
      markRead(id);
    }).catch(function(){if(initial&&current()){clearChatSkeleton();toast("Couldn’t load messages yet. Retrying…");}}).finally(function(){if(historyRequest===req)historyRequest=null;});
    historyRequest=req;return req.promise;
  }
  var soloBadges = new Map();
  function readSoloBadge(peer, threadId) {
    var name = low(peer && peer.username);
    if (!name || !C().badgeFor) return "";
    var entry = soloBadges.get(name);
    if (entry?.pending || (entry && Date.now() < entry.until)) return entry.html;
    var html = entry ? entry.html : C().badgeFor(peer);
    entry = {html:html,pending:true,until:0};
    soloBadges.set(name,entry);
    if (soloBadges.size > 80) soloBadges.delete(soloBadges.keys().next().value);
    api("/api/user/"+encodeURIComponent(name)).then(function (r) {
      if (!r?.ok || low(r.user?.username) !== name) throw Error();
      entry.html = C().badgeFor(r.user);
      entry.until = Date.now()+90e3;
    }).catch(function () { entry.until = Date.now()+30e3; }).finally(function () {
      entry.pending = false;
      // Update only the current single-peer header, never a thread that has since replaced it.
      var t = thread(S.cur);
      if (S.cur === threadId && t?.kind !== "group" && low(others(t||{}).at(0)?.username) === name) renderHead(true);
    });
    return html;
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
    if (!t || !h) return;
    var peers=others(t), o1=peers[0], g=t.kind==="group", open=!!pane.querySelector(".dmx-head.open"),
      person=presence&&o1&&presence.get(low(o1.username)), status=person?(person.status||"online"):presence?"offline":"unknown";
    var label={online:"Online",idle:"Away",away:"Away",dnd:"Do not disturb",offline:"Offline"}[status]||(person?"Online":"Status unavailable");
    var members=t.members.length, memberText=members+(members===1?" member":" members");
    var online=presence||peers.every(function(m){return typeof m.online==="boolean";})
      ? peers.filter(function(m){return presence?presence.has(low(m.username)):m.online===true&&m.status!=="invisible";}).length : null;
    var groupStats=memberText+(online!==null?", "+online+" online":"");
    var nameBadge = !g && readSoloBadge(o1,t.id);
    var heading=g?'<span class="dmx-head-t"><b>'+esc(title(t))+'</b><small class="dmx-group-counts" aria-label="'+groupStats+'">'+
      '<span class="dmx-count-members" aria-hidden="true">'+(window.MPGlassIcon?.('people')||I.group)+members+'</span>'+
      (online!==null?'<span class="dmx-count-online" aria-hidden="true"><i class="dmx-presence-dot'+(online>0?' is-live':'')+'"></i>'+online+'</span>':"")+'</small></span>':
      '<span class="dmx-head-t dmx-solo-meta"><b class="dmx-solo-name">'+esc(title(t))+'</b><span class="dmx-solo-badge" hidden></span>'+
        (o1?.numId!=null?'<small class="mp-cd-box dmx-solo-chip dmx-solo-id" aria-label="User ID '+esc(o1.numId)+'"><span class="dmx-solo-number">#'+esc(o1.numId)+'</span></small>':"")+
        '<span class="mp-cd-box dmx-solo-chip dmx-solo-status" role="img" aria-label="'+label+'" title="'+label+'"><i class="dmx-presence-dot'+(person?' is-live':'')+'" data-status="'+esc(status)+'" aria-hidden="true"></i></span></span>';
    var key=t.id+":"+headAvatars(t)+":"+heading+":"+g+":"+open;
    var hParent=h.closest(".dmx-head");hParent?.classList.toggle("dmx-solo-head",!g);
    if(h._dmxHeadKey!==key){
      var focus=document.activeElement, old=h.querySelector(".dmx-notify");
      h._dmxHeadKey=key;
      h.innerHTML='<button type="button" class="dmx-ib dmx-ib-soft" data-act="back" aria-label="Back to Chats">'+I.back+'</button>'+headAvatars(t)+
        (g?'<button type="button" class="dmx-head-id" data-act="edit" aria-controls="dmx-group-panel" aria-label="Edit group: '+esc(title(t))+', '+groupStats+'" aria-expanded="'+open+'">':'<span class="dmx-head-id">')+
        heading+(g?'</button>':'</span>')+
        (g?'<button type="button" class="dmx-ib dmx-more" data-act="edit" aria-controls="dmx-group-panel" aria-label="Group options" aria-expanded="'+open+'">'+I.down+'</button>':"")+
        notifyBell(t.id,t.notificationsMuted);
      if(!g){
        seatSoloName(h.querySelector(".dmx-solo-name"));
        seatSoloName(h.querySelector(".dmx-solo-number"));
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
    paintNotifyBell(h.querySelector(".dmx-notify"),t.id,t.notificationsMuted);
    if(privateAllowed())paintPrivateFrame();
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
    if (S.cur !== id || !t || (t.kind !== "dm" && t.kind !== "group")) return;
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
      var viewport=window.visualViewport, top=viewport?.offsetTop||0, floor=Math.min(window.innerHeight,top+(viewport?.height||window.innerHeight));
      // In mixed mode the normal composer has display:none; its top is zero.
      // Bound receipts by the composer that actually obscures the timeline.
      var composer=chat?.hasAttribute("data-dmx-mixed")?privateFrame:chat?.querySelector(".chat-inputrow");
      var dock=composer?.getBoundingClientRect();
      if(dock?.height>0)floor=Math.min(floor,dock.top);
      var rows=dmRows(id), row;
      for (var i=rows.length-1;i>=0;i--) {
        var rect=rows[i].getBoundingClientRect();
        if (rect.bottom>top&&rect.top<floor&&rect.height>0) {row=rows[i];break;}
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
    if (a === "retry") { loadError = false; renderInbox(); return load(); }
    if (a === "new") return newSheet("", false);
    if (a === "room") { inboxScroll = window.scrollY; return setMode("room", null, b); }
    if (a === "back") return backToInbox();
    if (a === "profile" && t && b.dataset.user) return C().openUserSheet?.(b.dataset.user, b);
    if (a === "edit" && t) return toggleDrop(t);
    if(a==="private-beta" && !S.cur && S.mode==="dms" && privateAllowed()){
      var turnOn=!privateSelected();
      clearTimeout(privateSpinnerTimer);
      privateSpinnerUntil=turnOn?Date.now()+900:0;
      ++privateInviteSerial;privateInviteRow=null;
      setPrivateChoice(turnOn);
      paintPrivateToggle(b);paintPrivateInviteRow();
      if(turnOn)warmPrivateRooms();else privateWarm=null;
      if(turnOn)privateSpinnerTimer=setTimeout(function(){paintPrivateToggle(pane?.querySelector(".dmx-private-toggle"));},920);
      return;
    }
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
  function toggleNotifications(t) {
    var owner=low(me()?.username), key=t?t.id:"globe", state=t?t.notificationsMuted:globeMute;
    if(!owner||typeof state!=="boolean"||mutePending.has(key))return;
    var route=t?"/api/dms/"+encodeURIComponent(t.id)+"/notifications":"/api/chat/notifications";
    mutePending.set(key,!state);
    if(t)renderHead(true);else paintGlobeBell();
    jingleChatBell(t?pane?.querySelector(".dmx-head .dmx-notify"):chat?.querySelector(".dmx-room-nav .dmx-notify"));
    api(route,{muted:!state}).then(function(j){
      if(low(me()?.username)!==owner)return;
      if(!j?.ok||typeof j.notificationsMuted!=="boolean")throw Error("notification preference");
      if(t){var current=thread(t.id);if(current){current.notificationsMuted=j.notificationsMuted;versions[t.id]=++revision;}}
      else globeMute=j.notificationsMuted;
      toast(j.notificationsMuted?"Chat notifications muted":"Chat notifications on");
    }).catch(function(){if(low(me()?.username)===owner) toast("Couldn’t update chat notifications");}).finally(function(){
      if(low(me()?.username)!==owner)return;
      mutePending.delete(key);if(t&&S.cur===t.id)renderHead(true);else if(!t)paintGlobeBell();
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
    if (warmHistory?.id === id) dropWarmThread();
    revoked.set(id,Math.max(at,revoked.get(id)??0)); versions[id]=++revision;
    unreadSnapshot.delete(id);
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
      forgetGroup(t.id,revoked.get(t.id)??((t.membersV||0)+1));
    }).catch(function(){if(low((me()||{}).username)===owner)toast("Couldn’t leave the group");}).finally(function(){if(b.isConnected)b.disabled=false;});
  }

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
      if (t && (t.kind === "dm" || t.kind === "group") && others(t).some(function(member) { return low(member.username) === low(d.user); })) {
        mergeReceipts(d.threadId, { [low(d.user)]: d.seenThrough });
        if (S.cur === d.threadId) scheduleLivePaint();
      }
    }
    else if (d.t === "dm_removed" && Number.isSafeInteger(d.membersV)) { forgetGroup(d.threadId,d.membersV,d.left?"":"You were removed from this group"); }
    else if (d.t === "dm_thread" && d.thread && !staleMembership(d.thread)) { noteUnreadSnapshot(d.thread); upsert(keepNewerPreview(d.thread,thread(d.thread.id))); paintPill(); S.mode === "dms" && !S.cur && renderInbox(); if (S.cur === d.thread.id) { renderHead(); paintReceipts(d.thread.id); } }
  });
  function catchUpDM(){if(S.cur)syncThread(S.cur,false);}
  document.addEventListener("mp-live-connected", function () {
    mount();load();catchUpDM();
    refreshPresence(true);if(S.mode==="room")updateGlobeMute();
  });
  window.addEventListener("online", catchUpDM);
  // iOS can leave the socket open on paper after suspending the Home Screen app.
  // Catch up while this conversation is actually on screen, without reopening it.
  setInterval(function(){if(Date.now()-lastHistorySync>=14e3)catchUpDM();},15e3);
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
      load().then(function () {
        if (want && /^[a-z0-9-]{6,40}$/.test(want)) {
          try { history.replaceState(null, "", location.pathname + (location.hash || "#journal")); } catch (e) {}
          setMode("dms", want);
        }
      });
    } else if (tries > 60) clearInterval(boot);
  }, 500);
  document.addEventListener("visibilitychange",function(){if(!document.hidden){catchUpDM();refreshPresence(false);if(globeVisible()){markGlobeRead();updateGlobeMute();}}});
  document.addEventListener("mp-chat-history-ready",function(){
    if (S.mode === "room" && chatSkeleton) finishChatSkeleton();
  });
  window.addEventListener("scroll",function(){if(S.cur)markRead(S.cur);},{passive:true});
  document.addEventListener("mp-dismiss-menu",closeDrop);
  window.MPDM = { submitMixedNodes:submitMixedNodes, mixedComposerReady:mixedComposerReady, mixedVerificationLayout:mixedVerificationLayout, isEncryptionMode:function(id){return S.mode==="dms"&&S.cur===id&&privateSelected();}, dismiss:closeDrop, isRevoked:function(id){return revoked.has(id);}, open: setMode, start: start, state: S, target: function () { return S.mode === "dms" && S.cur ? S.cur : null; }, dmUser: function (u) { return start([u]); } };
  mount();
  document.addEventListener("mp-auth", function () {
    if (!mount()) return;
    paintPill();
    if(privateAllowed())paintPrivateFrame();
    if (me() && S.mode === "dms" && !S.cur) {
      renderInbox();
      load();
    }
  });
})();
