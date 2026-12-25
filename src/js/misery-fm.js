/* misery fm (dc, 2026-11-09): owner-run live radio on every page. No mic, no recording.
   State lives in the chat Durable Object; this module keeps its own small socket (/api/fm/ws) so Shop,
   Globe, product and cart pages light up the top bar the moment the station goes live, without loading chat.
   Every listener derives the same position from startedAt (or pos while paused); iOS needs a tap to start audio.
   Pieces: state + socket, player (2 elements for crossfade, Media Session, heartbeat), top-bar live state + morph,
   chat live bar, listener sheet / owner studio, edit sheet, uploads (ID3/M4A tags, cover, loudness map). */
(function () {
  "use strict";
  var API = "https://api.misereperdue.com", WSU = "wss://api.misereperdue.com/api/fm/ws";
  var RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: !1 };
  var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var VOLOK = (function () { try { var a = document.createElement("audio"); a.volume = 0.5; return a.volume === 0.5 && !IOS; } catch (e) { return !1; } })();
  var EMO = ["\u{1F525}", "\u2764\uFE0F", "\u{1F62D}", "\u{1F64C}", "\u{1F480}", "\u{1F3B6}"];
  var DEFAULT_EMO=EMO.slice(), editingReactions=false, reactionDraft=null;
  function validReaction(e) { return typeof e==='string' && e.length<=64 && /^(?:\u{1F3F4}[\u{E0020}-\u{E007E}]+\u{E007F}|[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)$/u.test(e); }
  function reactionKey(){return 'mp-fm-reactions:'+(me&&me.username||'guest').toLowerCase();}
  function loadReactions(){try{var a=JSON.parse(localStorage.getItem(reactionKey()));EMO=Array.isArray(a)&&a.length===6&&a.every(validReaction)?a:DEFAULT_EMO.slice();}catch(e){EMO=DEFAULT_EMO.slice();}}
  function reactionEditor(){return '<section class="fm-reaction-editor" data-noswipe><div class="fm-reaction-slots">'+(reactionDraft||EMO).map(function(e,i){return '<label><span>Slot '+(i+1)+'</span><input aria-label="Reaction '+(i+1)+'" data-reaction-slot="'+i+'" value="'+e+'" maxlength="64" autocomplete="off" spellcheck="false"></label>';}).join('')+'</div><p class="fm-reaction-status" role="status"></p><div class="fm-edit-actions"><button type="button" data-a="reactions-cancel">Cancel</button><button type="button" data-a="reactions-reset">Reset</button><button type="button" data-a="reactions-save">Done</button></div></section>';}

  var S = null, off = 0, me = null, meP = null, ws = null, wsT = 0, wsN = 0, hideT = 0, pollT = 0;
  var on = !1, vol = 1, A = [], act = 0, hbT = 0, tickT = 0, tickN = 0, fadeT = 0, actx = null, waves = {}, lastReact = 0, sentE = {};
  var sheet = null, tab = "now", morph = null, hb = null, phT = 0, edit = null, ups = [], drag = null, dirty = !1;
  try { vol = Math.max(0, Math.min(1, +(localStorage.getItem("mp-fm-vol") || 1))); } catch (e) {}

  /* ---------- helpers ---------- */
  function tok() { try { return localStorage.getItem("chat_token") || ""; } catch (e) { return ""; } }
  function dev() { try { return localStorage.getItem("chat_device") || ""; } catch (e) { return ""; } }
  function hdr(isJson) {
    var h = {}, t = tok(), d = dev();
    isJson && (h["Content-Type"] = "application/json");
    t && (h.Authorization = "Bearer " + t);
    d && (h["X-Device-Id"] = d);
    return h;
  }
  function api(p, body) {
    var o = body === void 0 ? { headers: hdr() } : { method: "POST", headers: hdr(!0), body: JSON.stringify(body) };
    return fetch(API + p, o).then(function (r) { return r.json().catch(function () { return { ok: !1, error: "HTTP " + r.status }; }); }, function () { return { ok: !1, error: "Network error" }; });
  }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(s) { s = Math.max(0, Math.floor(+s || 0)); var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = ("0" + (s % 60)).slice(-2); return h ? h + ":" + ("0" + m).slice(-2) + ":" + x : m + ":" + x; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function countdown(){
    if(!S||live()||!S.sched)return '';
    var seconds=Math.max(0,Math.ceil((S.sched-now())/1000));if(!seconds)return '0 SEC';
    /* shown only in the nav's OFF AIR tag (dc, Dec 7): "3 DAYS", "5 HRS", "12 MIN" */
    var u=seconds>=86400?[Math.floor(seconds/86400),'DAY']:seconds>=3600?[Math.floor(seconds/3600),'HR']:seconds>=60?[Math.floor(seconds/60),'MIN']:[seconds,'SEC'];
    return u[0]+' '+u[1]+(u[0]===1||u[1]==='MIN'||u[1]==='SEC'?'':'S');
  }
  function menuStatus(){return {live:live(),scheduled:!!countdown(),when:countdown(),text:live()?'LIVE':''};}
  function live() { return !!(S && S.live && S.list && S.list.length); }
  function owner() { return !!(me && me.owner); }
  function now() { return Date.now() + off; }
  function durOf(t) { return Math.max(1, +(t && t.dur) || 180); }
  function eff(t) { return Math.max(1, durOf(t) - ((S && S.xf) || 0)); }
  function byId(id) { for (var i = 0; S && i < S.list.length; i++) if (S.list[i].id === id) return S.list[i]; return null; }
  function artUrl(t) { return t && t.art ? API + "/api/fm/art/" + encodeURIComponent(t.art) : ""; }
  var EMB = '<svg class="fm-emb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.6 7.6a4.8 4.8 0 0 1 6.8 0M6.1 5.1a8.3 8.3 0 0 1 11.8 0"/><circle cx="12" cy="10.1" r="1.1" fill="currentColor" stroke="none"/><path d="M3.6 13.3c2.4 2.7 5.3 4 8.4 4s6-1.3 8.4-4M7 16.1l-1.2 2.2M10.2 17.2l-.4 2.4M13.8 17.2l.4 2.4M17 16.1l1.2 2.2"/></svg>';
  function E(t) { return t && t.explicit ? '<span class="fm-e" role="img" aria-label="Explicit" title="Explicit">E</span>' : ""; }
  function art(t, cls) {
    cls = "fm-art " + (cls || "");
    if (t && t.art) return '<span class="' + cls + '"><img src="' + esc(artUrl(t)) + '" alt="" decoding="async"></span>';
    var h = hash((t && (t.id + (t.title || ""))) || "fm");
    return '<span class="' + cls + ' fm-gen" style="--h1:' + (h % 360) + ";--h2:" + ((h >>> 9) % 360) + '">' + EMB + "</span>";
  }
  function sub(t) { return [t.artist, t.album, t.year].filter(Boolean).map(esc).join(" · "); }
  var ICO = {
    queued: '<path d="M3 6h13M3 11h9M3 16h5M12 17l3 3 6-7"/>',
    play: '<path d="M15.026 8.128c2.017 1.645 3.023 2.466 3.023 3.872s-1.007 2.229-3.023 3.872q-.785.648-1.615 1.238c-.445.312-.948.635-1.47.952-2.012 1.223-3.016 1.834-3.917 1.158s-.984-2.092-1.147-4.923A41 41 0 0 1 6.8 12c0-.704.029-1.49.075-2.291.165-2.838.248-4.253 1.149-4.929.9-.676 1.905-.065 3.915 1.156.523.319 1.027.642 1.472.954q.83.59 1.615 1.238"/>',
    pause: '<path d="M5 5.497v13.037c0 2.016 4 1.892 4 0V5.497c0-1.949-4-1.836-4 0m10 0v13.037c0 2.016 4 1.892 4 0V5.497c0-2.015-4-1.977-4 0"/>',
    vol: '<path d="M18.778 19.778c4.295-4.296 4.295-11.26 0-15.556m-2.333 12.222c2.42-2.42 2.42-6.468 0-8.888M13 2v20c-3.889 0-3.6-3.843-6.667-5.089C4.715 16.253 2 16.333 2 16.333V7.667s2.713-.007 4.333-.661C9.384 5.773 9.112 2 13 2"/>',
    mute: '<path d="M13 2v20c-3.889 0-3.6-3.843-6.667-5.089C4.715 16.253 2 16.333 2 16.333V7.667s2.713-.007 4.333-.661C9.384 5.773 9.112 2 13 2m4 7.5 5 5m-5 0 5-5"/>',
    next: '<path d="M20 4v16M11.226 8.128c2.017 1.645 3.023 2.466 3.023 3.872s-1.007 2.229-3.023 3.872q-.785.648-1.615 1.238c-.445.312-.949.635-1.47.952-2.012 1.223-3.016 1.834-3.917 1.158s-.984-2.092-1.147-4.923A41 41 0 0 1 3 12c0-.704.029-1.49.075-2.291.165-2.838.248-4.253 1.149-4.929.9-.676 1.905-.065 3.915 1.156.523.319 1.027.642 1.472.954q.83.59 1.615 1.238"/>',
    prev: '<path d="M4 4v16m8.774-11.872C10.757 9.773 9.751 10.594 9.751 12s1.007 2.229 3.023 3.872q.785.648 1.615 1.238c.445.312.949.635 1.47.952 2.014 1.225 3.017 1.833 3.917 1.158.901-.676.984-2.092 1.147-4.923q.07-1.151.077-2.297c0-.704-.029-1.49-.075-2.291-.165-2.838-.248-4.253-1.149-4.929-.9-.676-1.904-.066-3.912 1.154-.526.321-1.03.644-1.475.956q-.83.59-1.615 1.238"/>',
    restart: '<path d="M20.722 7.5C19.142 3.968 16.127 2 11.926 2c-13.406 0-13.063 20 0 20 5.314 0 9.56-3.947 10.074-9m0-10a6.6 6.6 0 0 0 0 5 7.05 7.05 0 0 0-5.123 0"/>',
    shuffle: '<path d="M22 5h-3.5C14.911 5 12 8.134 12 12s-2.911 7-6.5 7H2M2 5h3.5C9.089 5 12 8.134 12 12s2.911 7 6.5 7H22"/><path d="M19 2c.5 1.5 1.71 2.227 2.98 2.989C20.71 5.774 19.5 6.5 19 8m0 8c.5 1.5 1.71 2.227 2.98 2.989C20.71 19.774 19.5 20.5 19 22"/>',
    repeat: '<path d="M6 15c-.76 1.937-2.256 3.08-4 3.5 1.744.42 3.24 1.563 4 3.5m-4-3.5h15.556c3.915 0 4.444-3.944 4.444-7M18 9c.76-1.937 2.256-3.08 4-3.5-1.744-.42-3.24-1.563-4-3.5m4 3.5H6.444C2.53 5.5 2 9.444 2 12.5"/>',
    x: '<path d="m18.5 5.5-13 13m13 0-13-13"/>',
    back: '<path d="M15.5 19a18 18 0 0 0-7-7 18 18 0 0 0 7-7"/>',
    up: '<path d="M5 15.5a18 18 0 0 0 7-7 18 18 0 0 0 7 7"/>',
    down: '<path d="M19 8.5a18 18 0 0 0-7 7 18 18 0 0 0-7-7"/>',
    more: '<path d="M5 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0m8 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m8 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0"/>',
    grip: '<path d="M4.5 6h15m-15 6h15m-15 6h15"/>',
    plus: '<path d="M19.5 12h-15m7.5 7.5v-15"/>',
    ear: '<path d="M12.5 2A6.5 6.5 0 0 0 6 8.5v10a3.5 3.5 0 0 0 7 0c0-1.6.3-2.5 1.7-3.8C16.3 13.2 19 12 19 8.5A6.5 6.5 0 0 0 12.5 2"/><path d="M10 9a2.5 2.5 0 0 1 5 0c0 1.5-1.2 2.3-2.5 2.7"/>',
    next1: '<path d="M13 6h8m-8 6h8m-8 6h8M9 4v13a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>',
    edit: '<path d="M3.344 15.404a10.97 10.97 0 0 1 5.278 5.25 2.88 2.88 0 0 1-2.038.846H2.5v-4.058c0-.764.304-1.497.844-2.038l11.45-11.462c.553-.554.829-.83 1.111-1.006a2.89 2.89 0 0 1 3.05 0c.281.176.558.452 1.111 1.006.552.552.828.828 1.003 1.11a2.89 2.89 0 0 1-.001 3.048c-.175.282-.452.558-1.005 1.11L8.622 20.655M19.15 10.122a10.98 10.98 0 0 0-5.267-5.268M22 21h-6.5"/>',
    expand: '<path d="M19 8.5a18 18 0 0 0-7 7 18 18 0 0 0-7-7"/>',
    golive: '<path d="m17 21-5-10a2 2 0 1 1 0-4 2 2 0 0 1 0 4L7 21m2-4h6m1.505-11.155a5.5 5.5 0 0 1 0 6.31m-9.01 0a5.5 5.5 0 0 1 0-6.31m11.991-2.694a9.5 9.5 0 0 1 0 11.698m-14.972 0a9.5 9.5 0 0 1 0-11.698"/>',
    radio: '<path d="M15.858 8.01c2.282 2.167 2.272 5.83 0 7.98M19.023 5c3.99 3.796 3.95 10.243-.001 14M8.376 15.99c-2.255-2.14-2.283-5.82 0-7.98M4.977 19C1.024 15.24.991 8.8 4.978 5m8.934 7c0-.88-.764-1.615-1.678-1.615s-1.678.735-1.678 1.615.764 1.615 1.678 1.615 1.678-.735 1.678-1.615"/>',
    clock: '<path d="M12 6.75v6l4 2"/><path d="M2 12a10 10 0 0 1 20 0c0 2.626-1.072 5.214-2.929 7.071A10.1 10.1 0 0 1 12 22a10.1 10.1 0 0 1-7.071-2.929A10.1 10.1 0 0 1 2 12"/>',
    msg: '<path d="M2 11.521c.05 1.974.228 3.305 1.623 5.324.468.816.16 1.833-.327 2.723-.352.64-.437 1.217-.296 1.448.571.938 2.893.299 3.5-.133 1.627-1.155 3.397-.81 5.5-.883h2c2.8 0 4.2 0 5.27-.545a5 5 0 0 0 2.185-2.185C22 16.2 22 14.3 22 11.5V11c0-2.8 0-4.2-.545-5.27a5 5 0 0 0-2.185-2.185C18.2 3 16.8 3 14 3h-3.6c-2.94 0-4.41 0-5.533.572a5.25 5.25 0 0 0-2.295 2.295C2 6.99 2 8.46 2 11.4ZM7 9h10M7 13h6"/>',
    xf: '<path d="M20 7H4m6 4a8.64 8.64 0 0 0-3.639-2.974L4 7l2.361-1.026A8.64 8.64 0 0 0 10 3M4 17h16m-6-4a8.64 8.64 0 0 0 3.639 2.974L20 17l-2.361 1.026A8.64 8.64 0 0 0 14 21"/>',
    send: '<path d="M12 21V5m-7 6.563a13.53 13.53 0 0 0 5.681-4.668L12 5l1.319 1.895A13.53 13.53 0 0 0 19 11.562"/>',
    check: '<path d="M21 6c-5.097 2.22-9.297 6.137-11.907 11.108L8.625 18l-.485-.862A9.35 9.35 0 0 0 3 12.858"/>'
  };
  /* Original filled transport glyphs (drawn for misery fm; rounded joins, Apple-player proportions). */
  var GLY = {
    play: '<path d="M15.026 8.128c2.017 1.645 3.023 2.466 3.023 3.872s-1.007 2.229-3.023 3.872q-.785.648-1.615 1.238c-.445.312-.948.635-1.47.952-2.012 1.223-3.016 1.834-3.917 1.158s-.984-2.092-1.147-4.923A41 41 0 0 1 6.8 12c0-.704.029-1.49.075-2.291.165-2.838.248-4.253 1.149-4.929.9-.676 1.905-.065 3.915 1.156.523.319 1.027.642 1.472.954q.83.59 1.615 1.238"/>',
    pause: '<path d="M5 5.497v13.037c0 2.016 4 1.892 4 0V5.497c0-1.949-4-1.836-4 0m10 0v13.037c0 2.016 4 1.892 4 0V5.497c0-2.015-4-1.977-4 0"/>',
    next: '<path d="M9.239 8.593c1.775 1.447 2.66 2.17 2.66 3.407s-.886 1.962-2.66 3.407q-.692.57-1.421 1.09c-.392.274-.835.559-1.294.838-1.77 1.076-2.654 1.613-3.447 1.019s-.866-1.841-1.009-4.333A36 36 0 0 1 2 12c0-.62.026-1.311.066-2.016.145-2.498.218-3.743 1.011-4.338s1.676-.058 3.443 1.016c.463.282.906.567 1.298.841q.73.52 1.421 1.09"/><path d="M19.138 8.593c1.775 1.447 2.66 2.17 2.66 3.407s-.886 1.962-2.66 3.407q-.692.57-1.421 1.09c-.392.274-.835.559-1.294.838-1.77 1.076-2.654 1.613-3.447 1.019s-.866-1.841-1.009-4.333A36 36 0 0 1 11.899 12c0-.62.026-1.311.066-2.016.145-2.498.218-3.743 1.011-4.338s1.676-.058 3.443 1.016c.463.282.906.567 1.298.841q.73.52 1.421 1.09"/>',
    prev: '<path d="M14.761 8.593c-1.775 1.447-2.66 2.17-2.66 3.407s.886 1.962 2.66 3.407q.692.57 1.421 1.09c.392.274.835.559 1.294.838 1.77 1.076 2.654 1.613 3.447 1.019s.866-1.841 1.009-4.333Q21.994 13.009 22 12c0-.62-.026-1.311-.066-2.016-.145-2.498-.218-3.743-1.011-4.338s-1.676-.058-3.443 1.016c-.463.282-.906.567-1.298.841q-.73.52-1.421 1.09m-9.899 0c-1.775 1.447-2.66 2.17-2.66 3.407s.886 1.962 2.66 3.407q.692.57 1.421 1.09c.392.274.835.559 1.294.838 1.77 1.076 2.654 1.613 3.447 1.019s.866-1.841 1.009-4.333q.062-1.012.068-2.021c0-.62-.026-1.311-.066-2.016-.145-2.498-.218-3.743-1.011-4.338s-1.676-.058-3.443 1.016c-.463.282-.906.567-1.298.841q-.73.52-1.421 1.09"/>'
  };
  function gly(k) { return '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + GLY[k] + "</svg>"; }
  function ico(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[k] + "</svg>"; }

  /* ---------- timeline (same rules as the Worker's fmAdvance / fmStep) ---------- */
  function calc() {
    if (!live()) return null;
    var L = S.list, ix = {}, i = S.idx >= L.length ? 0 : S.idx, up = (S.upNext || []).slice(), el;
    L.forEach(function (t, k) { ix[t.id] = k; });
    if (S.paused) el = S.pos || 0;
    else {
      el = (now() - S.startedAt) / 1e3;
      for (var n = 0; n < 50 && el >= eff(L[i]); n++) {
        if (!up.length || ix[up[0]] == null) { el = Math.min(el, durOf(L[i])); break; }
        el -= eff(L[i]); i = ix[up.shift()];
      }
    }
    var tr = L[i], d = durOf(tr);
    return { i: i, tr: tr, t: Math.max(0, Math.min(el, d)), d: d, up: up.map(function (id) { return L[ix[id]]; }).filter(Boolean), paused: !!S.paused };
  }

  /* ---------- state + socket ---------- */
  function set(fm) {
    if (!fm || !Array.isArray(fm.list)) return;
    if (S && fm.v < S.v && fm.now && S.now && fm.now <= S.now) return;
    S = fm;
    if (fm.now) off = fm.now - Date.now();
    if (!live() && on) listen(!1);
    if (!live() && morph) closeMorph(!0);
    render();
    sync();
  }
  function refresh() { return api("/api/fm/state").then(function (r) { r && r.ok && set(r.fm); }); }
  function connect() {
    if (ws || document.hidden || !window.WebSocket) return;
    try { ws = new WebSocket(WSU); } catch (e) { ws = null; return; }
    ws.onopen = function () { wsN = 0; clearInterval(pollT); pollT = 0; };
    ws.onmessage = function (ev) {
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === "fm") set(m.fm);
      else if (m.t === "fml" && S) { S.listeners = m.n; paint(); }
      else if (m.t === "fmr") { var k = m.e + "|"; if (me && m.u && m.u === me.username) return; if (!m.u && sentE[k] && Date.now() - sentE[k] < 2e3) return; float(m.e); }
    };
    ws.onclose = function () {
      ws = null;
      if (document.hidden && !on) return;
      wsN++;
      clearTimeout(wsT);
      wsT = setTimeout(connect, Math.min(3e4, 1e3 * Math.pow(2, wsN)));
      if (wsN > 2 && !pollT) { refresh(); pollT = setInterval(refresh, 3e4); }
    };
  }
  document.addEventListener("visibilitychange", function () {
    clearTimeout(hideT);
    if (document.hidden) hideT = setTimeout(function () { if (document.hidden && ws && !on) ws.close(); }, 6e4);
    else { connect(); refresh(); vizStart(); }
  });
  function getMe() {
    if (meP) return meP;
    if (!tok()) { me = null; loadReactions(); return (meP = Promise.resolve(null)); }
    meP = api("/api/me").then(function (r) { me = (r && r.user) || null; loadReactions(); return me; });
    return meP;
  }

  /* ---------- player ---------- */
  function el(k) {
    if (A[k]) return A[k];
    var a = document.createElement("audio");
    a.className = "fm-audio";
    a.preload = "auto";
    a.setAttribute("playsinline", "");
    if (!IOS) a.crossOrigin = "anonymous";
    a._f = 1;
    a.addEventListener("loadedmetadata", function () { var c = calc(); if (A[act] === a && c && c.tr.id === a._id) seek(a, c.t); });
    a.addEventListener("ended", function () { setTimeout(sync, 300); });
    document.body.appendChild(a);
    A[k] = a;
    graph(a);
    return a;
  }
  function graph(a) {
    // Real-time analyser where it is safe (not iOS: routing a media element through Web Audio stops
    // lock-screen playback there). iOS uses the uploaded loudness map instead.
    if (IOS || !actx || a._g) return;
    try { var s = actx.createMediaElementSource(a); a._g = actx.createGain(); s.connect(a._g); a._g.connect(actx._an); } catch (e) {}
  }
  function seek(a, t) { try { if (Math.abs(a.currentTime - t) > 0.25) a.currentTime = t; } catch (e) {} }
  function applyVol() {
    A.forEach(function (a) {
      if (!a) return;
      var v = Math.max(0, Math.min(1, vol * a._f));
      if (a._g) a._g.gain.value = v;
      else if (VOLOK) a.volume = v;
    });
  }
  function fade(a, to, secs, stopAfter) {
    a._fd = { from: a._f, to: to, t0: Date.now(), d: Math.max(0.2, secs) * 1e3, stop: stopAfter };
    if (!fadeT) fadeT = setInterval(function () {
      var any = !1;
      A.forEach(function (x) {
        if (!x || !x._fd) return;
        var f = x._fd, k = Math.min(1, (Date.now() - f.t0) / f.d);
        x._f = f.from + (f.to - f.from) * k;
        if (k >= 1) { x._fd = null; if (f.stop) { x.pause(); x._id = ""; } } else any = !0;
      });
      applyVol();
      if (!any) { clearInterval(fadeT); fadeT = 0; }
    }, 80);
  }
  function sync() {
    var c = calc(), a = A[act];
    if (!on || !c || c.paused) {
      A.forEach(function (x) { x && !x.paused && x.pause(); });
      media(c);
      return;
    }
    if (!a || a._id !== c.tr.id) {
      var old = a, xf = S.xf || 0;
      act = a ? 1 - act : 0;
      a = el(act);
      a._id = c.tr.id;
      a._fd = null;
      if (old && !old.paused && xf > 0 && (VOLOK || old._g)) { fade(old, 0, Math.min(xf, Math.max(0.3, (old.duration || 0) - old.currentTime || xf)), !0); a._f = 0; fade(a, 1, xf); }
      else { if (old) { old.pause(); old._id = ""; } a._f = 1; }
      a.src = API + "/api/fm/audio/" + encodeURIComponent(c.tr.id);
      wave(c.tr);
    } else if (a.readyState > 0 && Math.abs(a.currentTime - c.t) > 1.5 && c.t < c.d - 0.5) seek(a, c.t);
    if (a.paused && c.t < c.d - 0.3) {
      var p = a.play();
      p && p.catch && p.catch(function (e) { if (e && e.name === "NotAllowedError") listen(!1); });
    }
    applyVol();
    media(c);
  }
  function listen(v) {
    v = !!v && live();
    if (v === on) { if (v) sync(); return; }
    on = v;
    clearInterval(hbT); hbT = 0;
    if (on) {
      msHandlers();
      if (!IOS && !actx && (window.AudioContext || window.webkitAudioContext)) {
        try { actx = new (window.AudioContext || window.webkitAudioContext)(); actx._an = actx.createAnalyser(); actx._an.fftSize = 128; actx._an.smoothingTimeConstant = 0.78; actx._an.connect(actx.destination); A.forEach(function (a) { a && graph(a); }); } catch (e) { actx = null; }
      }
      actx && actx.state === "suspended" && actx.resume();
      sync();
      // iOS unlocks each <audio> on a tap: prime the second element now so crossfades/track changes can start it later.
      var b = el(1 - act), a = A[act];
      if (a && !b._id && !b._primed) { b._primed = 1; b.muted = !0; b.src = a.src; var pb = b.play(); pb && pb.then ? pb.then(function () { b.pause(); b.muted = !1; }, function () { b.muted = !1; }) : (b.muted = !1); }
      api("/api/fm/listen", { on: !0 });
      hbT = setInterval(function () { api("/api/fm/listen", { on: !0 }); }, 3e4);
    } else {
      A.forEach(function (x) { x && x.pause(); });
      api("/api/fm/listen", { on: !1 });
    }
    media(calc());
    render();
  }
  var msKey = "";
  function media(c) {
    if (!("mediaSession" in navigator)) return;
    var m = navigator.mediaSession;
    try {
      if (c && on) {
        var k = c.tr.id + "|" + c.tr.title + "|" + c.tr.artist + "|" + c.tr.art + "|" + live();
        if (k !== msKey && window.MediaMetadata) {
          msKey = k;
          m.metadata = new MediaMetadata({ title: c.tr.title || "misery fm", artist: live() ? "LIVE \u00b7 " + (c.tr.artist || "misery fm") : c.tr.artist || "misery fm", album: live() ? "misery fm" : c.tr.album || "misery fm \u00b7 Live",
            artwork: c.tr.art ? [{ src: artUrl(c.tr), sizes: "600x600", type: "image/jpeg" }] : [{ src: "/img/app-icon-tint-180.png", sizes: "180x180", type: "image/png" }, { src: "/img/icon-512.png", sizes: "512x512", type: "image/png" }] });
        }
        m.playbackState = c.paused ? "paused" : "playing";
        msControls(!live());
        if (live()) {
          /* Live (per dc): Control Center shows LIVE, not a scrubber or skip buttons. An infinite duration is
             the live signal; if the browser rejects it, clear the position so no scrubber shows. */
          try { m.setPositionState && m.setPositionState({ duration: Infinity, position: 0, playbackRate: 1 }); } catch (e1) { try { m.setPositionState && m.setPositionState(); } catch (e2) {} }
        } else m.setPositionState && m.setPositionState({ duration: c.d, position: Math.min(c.t, c.d), playbackRate: 1 });
      } else m.playbackState = "paused";
    } catch (e) {}
  }
  /* Track controls only when not live; live sessions get play/pause only (no skip, back or seeking). */
  var msTrack = null;
  function msControls(on2) {
    var MS = navigator.mediaSession;
    if (!MS || !MS.setActionHandler || msTrack === on2) return;
    msTrack = on2;
    var set = function (a, f) { try { MS.setActionHandler(a, f); } catch (e) {} };
    set("nexttrack", on2 ? function () { owner() && ctl({ action: "skip" }); } : null);
    set("previoustrack", on2 ? function () { owner() && ctl({ action: "prev" }); } : null);
    ["seekto", "seekbackward", "seekforward"].forEach(function (a) { set(a, null); });
  }
  /* play/pause handlers for the station; also re-set when listening starts, since a song preview
     clears them when it ends so the lock-screen player goes away (per dc). */
  function msHandlers() {
    try {
      var MS = navigator.mediaSession;
      if (MS && MS.setActionHandler) {
        MS.setActionHandler("play", function () { listen(!0); });
        MS.setActionHandler("pause", function () { listen(!1); });
        msTrack = null;
        msControls(!live());
      }
    } catch (e) {}
  }
  msHandlers();
  function wave(t) {
    if (!t || !t.wave || waves[t.id]) return;
    waves[t.id] = "loading";
    fetch(API + "/api/fm/wave/" + encodeURIComponent(t.id)).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (b) { waves[t.id] = b ? new Uint8Array(b) : null; }, function () { waves[t.id] = null; });
  }

  /* ---------- top bar: dotted ring + "misery fm IS LIVE" crossfade, tap to morph ---------- */
  function topBar() {
    // bottom dock (dock.js) is the bar when it is on
    // nav v3 shows misery fm in its own bubble (dock.js); no ring / "is live" crossfade on any bar
    if (document.documentElement.classList.contains("mp-bnav")) return null;
    var p = q(".panel.on"), h = p && p.querySelector(".chat-head");
    if (h && h.getClientRects().length) return h;
    var n = q(".nav");
    return n && n.getClientRects().length ? n : null;
  }
  function deco() {
    if (morph || document.querySelector(".is-profile-bar")) return;
    var bar = live() ? topBar() : null;
    if (hb && hb !== bar) undeco(hb);
    if (!bar) return;
    if (!bar._fm) {
      bar._fm = 1;
      if (getComputedStyle(bar).position === "static") { bar.style.position = "relative"; bar._fmPos = 1; }
      var o = document.createElement("span");
      o.className = "fm-hb";
      o.innerHTML = '<svg class="fm-ring" aria-hidden="true" focusable="false"><rect/></svg><span class="fm-hb-in" aria-hidden="true"><span class="fm-hb-is">misery fm is live</span></span><span class="fm-hb-np"></span>';
      bar.appendChild(o);
      bar.classList.add("fm-on");
      bar.setAttribute("aria-description", "misery fm is live. Tap the bar for now playing.");
      bar.addEventListener("click", barTap, !0);
      // the dock changes width (pill / tabs / menus): keep the dotted ring on its real shape
      if (window.ResizeObserver && !bar._fmRO) { bar._fmRO = new ResizeObserver(function () { bar._fm && ring(bar); }); bar._fmRO.observe(bar); }
      o.querySelector(".fm-hb-np").addEventListener("click", npTap);
      hb = bar;
    }
    ring(bar);
    if (!phT && !RM.matches) phT = setInterval(function () { if (hb && !morph) { hb.classList.toggle("is-fm"); } }, 4e3);
    if (RM.matches && phT) { clearInterval(phT); phT = 0; hb && hb.classList.remove("is-fm"); }
  }
  /* Dotted outline on the bar's own rounded shape. The rect sits half a stroke inside the edge (never
     clipped), uses the bar's real corner radius, and the dot pitch divides the perimeter exactly, so
     the dots are evenly spaced all the way round with no seam or doubled dot. */
  function ring(bar) {
    var svg = bar.querySelector(":scope > .fm-hb > .fm-ring"), rect = svg && svg.firstChild;
    if (!rect) return;
    var w = bar.offsetWidth, h = bar.offsetHeight;
    if (!w || !h || (svg._w === w && svg._h === h && svg._rm === RM.matches)) return;
    svg._rm = RM.matches;
    svg._w = w; svg._h = h;
    var sw = 1.5, i = sw / 2, rw = w - sw, rh = h - sw, cs = getComputedStyle(bar);
    var rad = Math.max(0, Math.min((parseFloat(cs.borderTopLeftRadius) || h / 2) - i, rh / 2, rw / 2));
    var per = 2 * (rw + rh) - (8 - 2 * Math.PI) * rad, n = Math.max(8, Math.round(per / 6)), pitch = per / n;
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("width", w); svg.setAttribute("height", h);
    rect.setAttribute("x", i); rect.setAttribute("y", i); rect.setAttribute("width", rw); rect.setAttribute("height", rh);
    rect.setAttribute("rx", rad); rect.setAttribute("ry", rad);
    rect.setAttribute("stroke-width", sw);
    rect.style.strokeDasharray = "0 " + pitch.toFixed(4);
    // cover the bar's border box exactly (the overlay is positioned inside the border otherwise)
    var o = svg.parentNode, bt = parseFloat(cs.borderTopWidth) || 0, bl = parseFloat(cs.borderLeftWidth) || 0;
    o.style.top = o.style.bottom = -bt + "px"; o.style.left = o.style.right = -bl + "px";
    o.style.setProperty("--fm-r", rad + "px");
    o.style.setProperty("--fm-R", (parseFloat(cs.borderTopLeftRadius) || h / 2) + "px");
    if (rect._an) { rect._an.cancel(); rect._an = null; }
    if (!RM.matches && rect.animate) rect._an = rect.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -pitch }], { duration: 1600, iterations: Infinity });
  }
  function undeco(bar) {
    if (!bar) return;
    if (morph === bar) closeMorph(!0);
    bar._fm = 0; bar._fmTy = 0;
    bar.classList.remove("fm-on", "is-fm", "is-np");
    bar.removeAttribute("aria-description");
    var o = bar.querySelector(":scope > .fm-hb");
    o && o.remove();
    if (bar._fmPos) { bar.style.position = ""; bar._fmPos = 0; }
    bar.removeEventListener("click", barTap, !0);
    if (bar._fmRO) { bar._fmRO.disconnect(); bar._fmRO = null; }
    if (hb === bar) { hb = null; clearInterval(phT); phT = 0; }
  }
  function barTap(e) {
    if (!live() || (e.currentTarget.classList.contains("is-profile-bar"))) return;
    var bar = e.currentTarget;
    if (e.target.closest(".chat-me, .mpd-me, .mpd-live, .mpd-back")) return; // avatar taps always reach the profile bar
    if (bar.id === "mp-dock" && bar.getAttribute("data-state") === "tabs") return; // tabs are open: they own every tap
    if (bar.classList.contains("is-np")) return; // the now-playing layer handles its own buttons
    var hit = e.target.closest("button, a, input, select, textarea, [role=button], [role=tab], label");
    if (bar.classList.contains("is-fm") || !hit) {
      e.preventDefault(); e.stopPropagation();
      openMorph(bar);
    }
  }

  /* ---------- morph: the bar keeps its exact shape and size; only its content crossfades
     into now playing (transform + opacity) and back ---------- */
  function morphHTML() {
    var c = calc();
    if (!c) return '<div class="fm-m-in"></div>';
    // dc (t517u): the whole bar is the progress bar; tapping it (anywhere but Listen) returns to the normal bar
    return '<div class="fm-m-in"><span class="fm-m-fill fm-pbar" aria-hidden="true"><i style="transform:scaleX(' + (c.t / c.d).toFixed(4) + ')"></i></span>' +
      '<button type="button" class="fm-m-x" data-a="collapse" aria-label="Back to the top bar">' + ico("back") + "</button>" +
      '<span class="fm-m-np">' + art(c.tr, "fm-m-art") +
      '<span class="fm-m-tx"><span class="fm-m-1"><b class="fm-m-t">' + esc(c.tr.title || "Untitled") + "</b>" + E(c.tr) + '</span><small class="fm-m-a">' + esc(c.tr.artist || (c.paused ? "Paused" : "misery fm")) + "</small></span></span>" +
      '<button type="button" class="fm-m-l fm-listen' + (on ? " is-on" : "") + '" data-a="listen" aria-pressed="' + on + '" aria-label="' + (on ? "Mute" : "Listen live") + '">' + ico(on ? "mute" : "play") + "</button></div>";
  }
  function openMorph(bar) {
    document.dispatchEvent(new CustomEvent('mp-topbar-claim',{detail:{owner:'fm'}}));
    if (morph || !live()) return;
    bar = bar || hb || topBar();
    if (!bar || !bar._fm) return;
    getMe();
    var np = bar.querySelector(":scope > .fm-hb > .fm-hb-np");
    np.innerHTML = morphHTML();
    np.setAttribute("role", "group");
    np.setAttribute("aria-label", "misery fm now playing");
    morph = bar;
    // lock the bar's box so nothing about its shape, size or position can move while morphed
    // (the dock sizes itself: it widens to full for now playing, see dock.js menuOpen)
    if (bar.id !== "mp-dock") { bar.style.width = bar.offsetWidth + "px"; bar.style.height = bar.offsetHeight + "px"; }
    bar.classList.remove("is-fm");
    bar.classList.add("is-np");
    setTimeout(function () { document.addEventListener("pointerdown", outside, !0); }, 0);
    document.addEventListener("keydown", escKey);
    window.addEventListener("resize", closeMorphNow);
    document.documentElement.classList.add("fm-morphing");
  }
  function npTap(e) {
    if (e.target.closest('[data-a="listen"]')) return onAct(e);
    e.preventDefault(); e.stopPropagation();
    closeMorph();
  }
  function closeMorphNow() { closeMorph(!0); }
  function outside(e) { if (morph && !morph.contains(e.target) && !(sheet && sheet.contains(e.target))) closeMorph(); }
  function escKey(e) { if (e.key === "Escape") { if (edit) closeEdit(); else if (sheet) closeSheet(); else if (morph) closeMorph(); } }
  function closeMorph(instant) {
    if (!morph) return;
    var bar = morph;
    morph = null;
    document.documentElement.classList.remove("fm-morphing");
    document.removeEventListener("pointerdown", outside, !0);
    window.removeEventListener("resize", closeMorphNow);
    bar.classList.remove("is-np");
    var np = bar.querySelector(":scope > .fm-hb > .fm-hb-np"), fin = function () { if (!bar.classList.contains("is-np")) { np && (np.innerHTML = ""); if (bar.id !== "mp-dock") { bar.style.width = ""; bar.style.height = ""; } } };
    if (instant) fin(); else setTimeout(fin, 380);
    deco();
  }

  /* ---------- chat live bar under the chat header ---------- */
  function chatBar() {
    // dc (t514u): no separate now-playing pill; the live top bar is the only surface
    var c = q("#chat"), bar = c && c.querySelector(".fm-bar");
    bar && bar.remove();
    c && c.classList.remove("chat-has-fm");
  }


  /* ---------- floating reactions (everyone sees them) ---------- */
  function float(e, fromX, fromY) {
    if (!validReaction(e)) return;
    var box = q(".fm-floats");
    if (!box) { box = document.createElement("div"); box.className = "fm-floats"; box.setAttribute("aria-hidden", "true"); document.body.appendChild(box); }
    if (box.childElementCount > 24) box.firstChild.remove();
    var s = document.createElement("span"), anchor = sheet && q(".fm-reacts", sheet), r = anchor ? anchor.getBoundingClientRect() : null;
    /* sheet closed: reactions shoot up out of the fm bar in the nav (per dc, Dec 4) */
    if (!r || !r.width) { var nv = document.querySelector("#mp-dock .nv-fm"); r = nv ? nv.getBoundingClientRect() : null; if (r && !r.width) r = null; }
    s.className = "fm-float";
    s.textContent = e;
    var x = fromX != null ? fromX - 15 + (Math.random() - 0.5) * 16 : r ? r.left + Math.random() * r.width : innerWidth - 40 - Math.random() * 60, y = fromY != null ? fromY - 30 : r ? r.top - (fromX != null ? 30 : 0) : innerHeight - 120;
    s.style.left = Math.round(x) + "px";
    s.style.top = Math.round(y) + "px";
    s.style.setProperty("--dx", Math.round((Math.random() - 0.5) * 70) + "px");
    s.style.setProperty("--rot", Math.round((Math.random() - 0.5) * 40) + "deg");
    box.appendChild(s);
    setTimeout(function () { s.remove(); }, RM.matches ? 1300 : 2600);
  }
  function pop(b) { b.classList.remove("is-pop"); void b.offsetWidth; b.classList.add("is-pop"); setTimeout(function () { b.classList.remove("is-pop"); }, 420); }
  function react(e, fromX, fromY) {
    if (Date.now() - lastReact < 650) return !1;
    lastReact = Date.now();
    sentE[e + "|"] = Date.now();
    float(e, fromX, fromY);
    api("/api/fm/react", { e: e }).then(function (r) { r && !r.ok && r.error && toast(r.error === "slow down" ? "Easy, one at a time" : r.error); });
    return !0;
  }
  /* dc t536u: press-and-slide reactions (iMessage tapback / Telegram style). Touch down anywhere on the
     pill, slide across: the emoji under the thumb lifts and magnifies on a spring, its neighbours lean in,
     each change gives a light tick. Release sends the hovered one (a plain tap sends too), release away
     from the pill cancels. The pill is touch-action:none and touchmove is cancelled, so neither the page
     nor the panel scrolls during the gesture; renders wait until it ends. */
  var rxG = null, rxAt = 0;
  function rxHit(x, y) {
    var g = rxG, r = g.r;
    if (y < r.top - 64 || y > r.bottom + 30 || x < r.left - 16 || x > r.right + 16) return -1;
    var bi = -1, bd = 1e9;
    for (var i = 0; i < g.cx.length; i++) { var d = Math.abs(x - g.cx[i]); if (d < bd) { bd = d; bi = i; } }
    return bi;
  }
  function rxSet(i) {
    var g = rxG;
    if (!g || i === g.i) return;
    g.i = i;
    g.btns.forEach(function (b, k) { b.classList.toggle("is-hov", k === i); b.classList.toggle("is-near", i >= 0 && Math.abs(k - i) === 1); });
    g.box.classList.toggle("is-sliding", i >= 0);
    if (i >= 0 && g.moved && window.haptic) window.haptic(5);
  }
  function rxStart(e) {
    var box = e.target.closest && e.target.closest(".fm-reacts");
    if (!box || rxG || (e.pointerType === "mouse" && e.button)) return;
    e.preventDefault();
    var btns = [].slice.call(box.querySelectorAll("button[data-e]"));
    rxG = { box: box, btns: btns, r: box.getBoundingClientRect(), cx: btns.map(function (b) { var r = b.getBoundingClientRect(); return r.left + r.width / 2; }), i: -2, id: e.pointerId, moved: !1, x0: e.clientX };
    try { box.setPointerCapture(e.pointerId); } catch (_) {}
    box.classList.add("is-press");
    rxSet(rxHit(e.clientX, e.clientY));
    box.addEventListener("pointermove", rxMove);
    box.addEventListener("pointerup", rxUp);
    box.addEventListener("pointercancel", rxCancel);
  }
  function rxMove(e) { if (!rxG || e.pointerId !== rxG.id) return; if (Math.abs(e.clientX - rxG.x0) > 4) rxG.moved = !0; rxSet(rxHit(e.clientX, e.clientY)); }
  function rxEnd(send) {
    var g = rxG;
    if (!g) return;
    rxG = null; rxAt = Date.now();
    g.box.removeEventListener("pointermove", rxMove); g.box.removeEventListener("pointerup", rxUp); g.box.removeEventListener("pointercancel", rxCancel);
    var b = send && g.i >= 0 ? g.btns[g.i] : null;
    g.btns.forEach(function (x) { x.classList.remove("is-near"); x !== b && x.classList.remove("is-hov"); });
    g.box.classList.remove("is-press", "is-sliding");
    if (b) rxSend(b); else g.box.setAttribute("data-rx", "cancel");
    b && setTimeout(function () { b.classList.remove("is-hov"); }, 30);
    if (dirty) setTimeout(function () { !rxG && dirty && renderSheet(); }, 0);
  }
  function rxUp(e) { if (rxG && e.pointerId === rxG.id) { rxSet(rxHit(e.clientX, e.clientY)); rxEnd(!0); } }
  function rxCancel() { rxEnd(!1); }
  function rxSend(b) {
    var e = b.getAttribute("data-e"), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    pop(b);
    if (!react(e, x)) return;
    var box = b.closest(".fm-reacts");
    box && box.setAttribute("data-rx", "sent:" + e);
    if (RM.matches || !document.body.animate) return;
    var fly = document.createElement("span"), ring = document.createElement("span");
    fly.className = "fm-rx-fly"; fly.textContent = e; ring.className = "fm-rx-ring";
    [fly, ring].forEach(function (n) { n.setAttribute("aria-hidden", "true"); n.style.left = Math.round(x) + "px"; n.style.top = Math.round(y) + "px"; document.body.appendChild(n); });
    var T = "translate(-50%,-50%) ";
    fly.animate([
      { transform: T + "translateY(-14px) scale(1.65)", opacity: 1 },
      { transform: T + "translateY(-30px) scale(2.25)", opacity: 1, offset: 0.3 },
      { transform: T + "translateY(-44px) scale(1.9) rotate(-6deg)", opacity: 1, offset: 0.55 },
      { transform: T + "translateY(-96px) scale(1.15) rotate(4deg)", opacity: 0 }
    ], { duration: 820, easing: "cubic-bezier(.22,.9,.3,1)" }).onfinish = function () { fly.remove(); };
    ring.animate([{ transform: T + "scale(.35)", opacity: 0.6 }, { transform: T + "scale(1.9)", opacity: 0 }], { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = function () { ring.remove(); };
  }

  /* ---------- visualizer: analyser (non-iOS) > uploaded loudness map > idle ---------- */
  var vizRaf = 0, vizE = 0;
  function viz() {
    vizRaf = 0;
    var cv = sheet && q(".fm-viz", sheet);
    if (!cv || !cv.isConnected) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, N = 28;
    if (!W || !H) { if(!document.hidden)vizRaf=requestAnimationFrame(viz);return; }
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var g = cv.getContext("2d"), c = calc(), t = performance.now() / 1e3, lv = [], src = "idle";
    if (on && c && !c.paused && actx && actx._an && actx.state === "running") {
      var fd = new Uint8Array(actx._an.frequencyBinCount);
      actx._an.getByteFrequencyData(fd);
      for (var i = 0; i < N; i++) { var a0 = Math.floor(Math.pow(i / N, 1.6) * (fd.length - 2)), a1 = Math.max(a0 + 1, Math.floor(Math.pow((i + 1) / N, 1.6) * (fd.length - 2))), sm = 0; for (var j = a0; j < a1; j++) sm += fd[j]; lv.push(sm / (a1 - a0) / 255); }
      src = "analyser";
    } else if (c && !c.paused && waves[c.tr.id] instanceof Uint8Array && waves[c.tr.id].length) {
      var wv = waves[c.tr.id], pt = c.t * 10, k0 = Math.min(wv.length - 1, Math.floor(pt)), amp = wv[k0] / 255;
      for (var b = 0; b < N; b++) { var wob = 0.55 + 0.45 * Math.sin(b * 1.9 + t * 7.3 + Math.sin(t * 2.1 + b)), tilt = 1 - Math.abs(b - N * 0.35) / N; lv.push(Math.max(0.04, amp * wob * (0.6 + 0.6 * tilt))); }
      src = on ? "map" : "map-idle";
    } else for (var n = 0; n < N; n++) lv.push(0.08 + 0.07 * (1 + Math.sin(t * 1.6 + n * 0.55)) * (c && !c.paused ? 1 : 0.5));
    if (cv.dataset.src !== src) cv.dataset.src = src;
    // dc (t521u): smooth layered waves instead of bars. Energy comes from the same sources (live
    // analyser, the song's loudness map, or a calm idle swell) and is eased so motion stays fluid.
    var en = 0;
    for (var m = 0; m < N; m++) en += Math.min(1, lv[m]);
    en = src === "idle" ? (c && !c.paused ? 0.3 : 0.12) : Math.min(1, en / N * 1.6);
    if(!Number.isFinite(vizE))vizE=0;
    vizE += (en - vizE) * (RM.matches ? 1 : 0.06);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var cs2 = getComputedStyle(cv), c1 = cs2.color, c2 = cs2.getPropertyValue("--fm-viz2").trim() || c1, mid = H / 2, tt = RM.matches ? 0 : t;
    var L = [[1, 1.15, 0.9, 1.9, 0.95], [0.72, 1.75, -1.25, 1.4, 0.55], [0.5, 2.6, 1.7, 1.1, 0.32]];
    var gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.18, c1); gr.addColorStop(0.6, c2); gr.addColorStop(0.85, c1); gr.addColorStop(1, "rgba(0,0,0,0)");
    for (var k = L.length - 1; k >= 0; k--) {
      var ly = L[k], A = (H * 0.46) * (0.34 + 0.66 * vizE) * ly[0], fr = ly[1] * Math.PI * 2 / Math.max(1, W), ph = tt * ly[2];

      g.beginPath();
      for (var x = 0; x <= W; x += 2) {
        var env = Math.pow(Math.sin(Math.PI * x / W), 1.4), y = mid + A * env * (Math.sin(fr * x + ph) * 0.78 + Math.sin(fr * 2.3 * x - ph * 1.6) * 0.22);
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.strokeStyle = gr; g.lineWidth = ly[3]; g.globalAlpha = ly[4]; g.lineCap = "round"; g.lineJoin = "round";
      g.stroke();
      if (!k) { g.lineTo(W, mid); g.lineTo(0, mid); g.closePath(); g.fillStyle = gr; g.globalAlpha = 0.12; g.fill(); }
    }
    g.globalAlpha = 1;
    if (!RM.matches && !document.hidden) vizRaf = requestAnimationFrame(viz);
  }
  function vizStart() { if (!vizRaf) vizRaf = requestAnimationFrame(viz); }

  /* ---------- sheet: listener view + owner studio (Now / Queue / Station) ---------- */
  function when(ts) {
    var d = new Date(ts), t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), td = new Date();
    return (d.toDateString() === td.toDateString() ? "today" : d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })) + " at " + t;
  }
  function li(t, extra, cls) {
    return '<li class="fm-li ' + (cls || "") + '" data-id="' + esc(t.id) + '">' + art(t, "fm-sm") + '<span class="fm-li-t"><span class="fm-li-1"><b>' + esc(t.title || "Untitled") + "</b>" + E(t) + "</span><small>" + (sub(t) || "&nbsp;") + "</small></span>" + (extra || "") + "</li>";
  }
  /* Compact layout (dc, 2026-11-09: "keep it more compact"): same panel, header, rows and dividers as the + menu's Music picker. */
  function heroHTML(c, o) {
    if (!c) {
      /* dc t532u: polished off-air card — logo, Off air status, one short line, owner entry points */
      var n = S && S.list ? S.list.length : 0, line = o ? (n ? n + (n === 1 ? " song" : " songs") + " ready to play" : "Add a few songs to start your station") : "Nothing playing right now. Check back soon.";
      return '<div class="fm-hero is-off"><div class="fm-off"><span class="fm-off-logo" role="img" aria-label="misery fm"></span>' +
        '<div class="fm-off-status"><span class="fm-off-st"><i aria-hidden="true"></i>Off air</span></div>' +
        '<p class="fm-off-l">' + line + "</p>" +
        '<canvas class="fm-viz" aria-hidden="true"></canvas>' +
        (o ? '<div class="fm-off-act"><button type="button" class="fm-btn fm-primary fm-golive" data-a="golive" aria-label="Go live" title="Go live"' + (n ? "" : " disabled") + ">" + ico("golive") + "</button>" +
          '<button type="button" class="fm-btn fm-off-add" data-a="add">' + ico("plus") + "Add songs</button></div>" : "") +
        "</div></div>";
    }
    var t = c.tr;
    return '<div class="fm-hero"><div class="fm-np"><div class="fm-cover">' + art(t, "fm-big") + (c.paused ? '<span class="fm-paused" aria-label="Paused">' + ico("pause") + "</span>" : "") + "</div>" +
      '<div class="fm-np-tx"><div class="fm-ttl"><b>' + esc(t.title || "Untitled") + "</b>" + E(t) + "</div>" +
      '<div class="fm-sub">' + (sub(t) || "misery fm") + "</div>" + (t.genre ? '<span class="fm-chip">' + esc(t.genre) + "</span>" : "") + "</div>" +
      (o ? '<button type="button" class="fm-ib" data-a="edit" data-id="' + esc(t.id) + '" aria-label="Edit this song">' + ico("edit") + "</button>" : "") +
      '<button type="button" class="fm-ib fm-listen' + (on ? " is-on" : "") + '" data-a="listen" aria-pressed="' + on + '" aria-label="' + (on ? "Mute" : "Listen live") + '">' + ico(on ? "mute" : "play") + "</button></div>" +
      '<canvas class="fm-viz" aria-hidden="true"></canvas>' +
      '<div class="fm-prog">' + (o ? '<input type="range" class="fm-scrub" min="0" max="' + Math.floor(c.d) + '" step="1" value="' + Math.floor(c.t) + '" aria-label="Seek the station">' : '<span class="fm-pbar fm-pbar-l"><i></i></span>') +
      '<div class="fm-times"><span class="fm-el">' + fmt(c.t) + '</span><span class="fm-rem">-' + fmt(c.d - c.t) + "</span></div></div>" +
      (t.notes ? '<p class="fm-tnote">' + esc(t.notes) + "</p>" : "") +
      "</div>";
  }
  function listenHTML() {
    return VOLOK && on ? '<label class="fm-vol">' + ico("vol") + '<input type="range" min="0" max="1" step="0.01" value="' + vol + '" data-a="vol" aria-label="Volume"></label>' : "";
  }
  function nowHTML() {
    var c = calc(), o = owner(), h = heroHTML(c, o);
    if (o) {
      if (c) {
        h += '<div class="fm-tp" role="group" aria-label="Station controls">' +
          '<button type="button" class="fm-ib fm-tog' + (S.shuffle ? " is-on" : "") + '" data-a="shuffle" aria-pressed="' + !!S.shuffle + '" aria-label="Shuffle">' + ico("shuffle") + "</button>" +
          '<button type="button" class="fm-tpb fm-tpb-s" data-a="prev" aria-label="Previous (restarts the song after 3 seconds)">' + gly("prev") + "</button>" +
          '<button type="button" class="fm-tpb fm-tpb-pp" data-a="' + (c.paused ? "resume" : "pause") + '" aria-label="' + (c.paused ? "Resume the station" : "Pause the station for everyone") + '">' + gly(c.paused ? "play" : "pause") + "</button>" +
          '<button type="button" class="fm-tpb fm-tpb-s" data-a="skip" aria-label="Skip">' + gly("next") + "</button>" +
          '<button type="button" class="fm-ib fm-tog' + (S.repeat !== "off" ? " is-on" : "") + '" data-a="repeat" aria-label="Repeat: ' + S.repeat + '">' + ico("repeat") + (S.repeat === "one" ? '<em class="fm-one">1</em>' : "") + "</button>" +
          "</div>";
      }
    }
    if (c) {
      h += listenHTML();
      h += '<div class="fm-reacts" role="group" aria-label="Send a reaction">' + EMO.map(function (e) { return '<button type="button" data-a="react" data-e="' + e + '" aria-label="React ' + e + '">' + e + "</button>"; }).join("") + "</div>";
      /* no Up next list on Now (per dc, Dec 4); the Queue tab has it */
    }
    if(editingReactions){return h.replace(/<div class="fm-reacts"[\s\S]*?<\/div>/,"")+reactionEditor();}
    if(S.customReactions)h+='<button type="button" class="fm-reaction-edit" data-a="reactions-edit">Customize reactions</button>';
    return h;
  }
  var addDraft=null, lookupEpoch=0, lookupAbort=null, pickMeta=null;
  function cancelLookup(){lookupEpoch++;if(lookupAbort)lookupAbort.abort();lookupAbort=null;}
  function beginAdd(){if(!owner())return;cancelLookup();pickMeta=null;addDraft={url:'',meta:null,status:'',busy:false};tab='queue';renderSheet();}
  function addFormHTML(){
    if(!addDraft)return '';
    var d=addDraft,m=d.meta;
    return '<section class="fm-add-song" aria-label="Add a song"><div class="fm-add-hd"><b>Add a song</b><button type="button" class="fm-ib" data-a="addcancel" aria-label="Cancel adding song">'+ico('x')+'</button></div><label class="fm-add-label">Apple Music song URL<input class="fm-apple-url" type="url" inputmode="url" maxlength="2048" autocomplete="off" placeholder="https://music.apple.com/…" value="'+esc(d.url)+'"></label><button type="button" class="fm-btn" data-a="applelookup"'+(d.busy?' disabled':'')+'>'+ (d.busy?'Finding song…':'Match song')+'</button>'+
      (m?'<div class="fm-match">'+(m.art?'<img src="'+esc(m.art)+'" alt="">':'')+'<span><strong>'+esc(m.title)+'</strong><small>'+esc(m.artist)+'</small><small>'+esc(m.album)+'</small></span></div>':'')+
      '<p class="fm-add-status" role="status" aria-live="polite">'+esc(d.status)+'</p><button type="button" class="fm-btn fm-add-audio" data-a="addaudio"'+(d.busy||(d.url.trim()&&!m)?' disabled':'')+'>'+ico('plus')+'Choose audio file'+(m?' & add song':'')+'</button><p class="fm-add-hint">'+(m?'Attach your audio file. The matched metadata and artwork will be applied.':'Match an Apple Music link, or choose your own audio file directly.')+' MP3, M4A, AAC · 25 MB.</p></section>';
  }
  function appleSongRef(value){
    try{var u=new URL(value.trim());if(u.protocol!=='https:'||u.hostname!=='music.apple.com'||u.port||u.username||u.password)return null;var id=u.searchParams.get('i')||(/\/song\/(?:[^/]+\/)?(\d+)\/?$/.exec(u.pathname)||[])[1];if(!/^\d{5,20}$/.test(id||''))return null;var country=(/^\/([a-z]{2})\//i.exec(u.pathname)||[])[1]||'us';return{id:id,country:country.toLowerCase()};}catch(e){return null;}
  }
  function catalogArt(value){try{var u=new URL(value);return u.protocol==='https:'&&/(^|\.)mzstatic\.com$/.test(u.hostname)?u.href.replace(/\/\d+x\d+bb\./,'/600x600bb.'):'';}catch(e){return '';}}
  async function matchApple(){
    if(!owner()||!addDraft)return;var input=q('.fm-apple-url',sheet);if(input){addDraft.url=input.value;input.blur();}
    cancelLookup();var epoch=lookupEpoch,d=addDraft,ref=appleSongRef(d.url);d.meta=null;
    if(!ref){d.status='Paste an Apple Music song link (album links need a selected song).';renderSheet();return;}
    d.busy=true;d.status='';renderSheet();var ac=new AbortController();lookupAbort=ac;var timer=setTimeout(function(){ac.abort();},10000);
    try{var response=await fetch('https://itunes.apple.com/lookup?id='+ref.id+'&entity=song&country='+ref.country,{signal:ac.signal});if(!response.ok)throw Error('Catalog unavailable. Try again.');var data=await response.json();if(epoch!==lookupEpoch||addDraft!==d)return;var track=(data.results||[]).find(function(t){return String(t.trackId)===ref.id&&t.trackName&&t.artistName;});if(!track)throw Error('Song not found in this storefront. Try another Apple Music song link.');
      d.meta={title:String(track.trackName).slice(0,120),artist:String(track.artistName).slice(0,120),album:String(track.collectionName||'').slice(0,120),year:String(track.releaseDate||'').slice(0,4),genre:String(track.primaryGenreName||'').slice(0,120),explicit:track.trackExplicitness==='explicit',dur:(+track.trackTimeMillis||0)/1000,art:catalogArt(track.artworkUrl100)};d.status='Song matched. Choose your audio file to add it.';
    }catch(e){if(epoch===lookupEpoch&&addDraft===d)d.status=e.name==='AbortError'?'Lookup timed out. Try again.':e.message||'Could not match this song. Try again.';}
    finally{clearTimeout(timer);if(epoch===lookupEpoch&&addDraft===d){d.busy=false;lookupAbort=null;renderSheet();}}
  }
  function chooseAddAudio(){if(!owner()||!addDraft||addDraft.busy||(addDraft.url.trim()&&!addDraft.meta))return;pickMeta=addDraft.meta?Object.assign({},addDraft.meta):null;var file=picker('audio');file.multiple=!pickMeta;file.click();}
  async function matchedCover(url){var ac=new AbortController(),timer=setTimeout(function(){ac.abort();},10000);try{var r=await fetch(url,{signal:ac.signal});return r.ok?await r.blob():null;}catch(e){return null;}finally{clearTimeout(timer);}}
  function queueHTML() {
    var c = calc(), L = S.list, Q = S.q || [];
    var h = '<div class="fm-upl">'+addFormHTML()+(addDraft?'':'<button type="button" class="fm-add" data-a="add">' + ico("plus") + "<span>Add songs</span><small>Apple Music link or audio file</small></button>") +
      (ups.length ? '<ul class="fm-ups">' + ups.map(function (u) { return '<li class="' + (u.err ? "is-err" : u.done ? "is-done" : "") + '"><span><b>' + esc(u.name) + "</b><small>" + esc(u.st) + '</small></span><span class="fm-upbar"><i style="transform:scaleX(' + (u.p || 0).toFixed(3) + ')"></i></span></li>'; }).join("") + "</ul>" : "") + "</div>";
    if (!L.length) return h + '<p class="fm-empty">No songs yet.</p>';
    var tot = L.reduce(function (s, t) { return s + durOf(t); }, 0);
    h += '<h3 class="fm-h">Library · ' + L.length + (L.length === 1 ? " song" : " songs") + " · " + fmt(tot) + '<small>Drag to reorder</small></h3><ol class="fm-list fm-q">';
    h += L.map(function (t, i) {
      var cur = c && c.i === i, qn = Q.indexOf(t.id);
      return li(t, '<span class="fm-dur">' + fmt(t.dur) + "</span>" +
        '<button type="button" class="fm-ib" data-a="playnow" aria-label="Play ' + esc(t.title) + ' now">' + ico(cur ? "restart" : "play") + "</button>" +
        '<button type="button" class="fm-ib'+(qn>=0?' is-queued':'')+'" data-a="playnext" aria-label="'+(qn>=0?'Queued '+esc(t.title):'Add '+esc(t.title)+' to queue')+'"'+(qn>=0?' disabled':'')+'>' + ico(qn>=0?'queued':'next1') + "</button>" +
        '<button type="button" class="fm-ib" data-a="edit" aria-label="Edit ' + esc(t.title) + '">' + ico("more") + "</button>", cur ? "is-cur" : "")
        .replace('<li class="fm-li', '<li class="fm-li fm-qi').replace(/(<li [^>]*>)/, '$1<button type="button" class="fm-drag" aria-label="Reorder ' + esc(t.title) + ' (arrow keys)">' + ico("grip") + "</button>");
    }).join("");
    return h + "</ol>";
  }
  function pad(n) { return ("0" + n).slice(-2); }
  function localIn(ts) { if (!ts) return ""; var d = new Date(ts); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  /* dc (t516u): Station reworked into grouped compact rows (icon, label + status, control),
     the same row rhythm and dividers as the + chat menu. */
  function srow(icon, label, sub, ctrl, cls) {
    return '<div class="fm-sr' + (cls ? " " + cls : "") + '"><span class="fm-sr-i">' + ico(icon) + '</span><span class="fm-sr-t"><b>' + label + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span>" + (ctrl || "") + "</div>";
  }
  var XF_MAX = 6;
  function xfLabel(v) { return v ? v + "s" : "Off"; }
  function stepHTML(v) {
    return '<span class="fm-step" role="group" aria-label="Crossfade"><button type="button" class="fm-step-b" data-a="xfm" aria-label="Less crossfade"' + (v <= 0 ? " disabled" : "") + '><svg ' + SV + '><path d="M19.5 12h-15"/></svg></button>' +
      '<output class="fm-xf-v" aria-live="polite">' + xfLabel(v) + '</output><button type="button" class="fm-step-b" data-a="xfp" aria-label="More crossfade"' + (v >= XF_MAX ? " disabled" : "") + '><svg ' + SV + '><path d="M19.5 12h-15m7.5 7.5v-15"/></svg></button></span>';
  }
  function stationHTML() {
    var st = S.stats || {}, c = calc(), lv = live(), up = c && st.since ? fmt((now() - st.since) / 1e3) : "–";
    var air = lv ? '<button type="button" class="fm-pill fm-pill-stop" data-a="stop">Stop</button>' : '<button type="button" class="fm-pill fm-pill-go fm-golive" data-a="golive" aria-label="Go live" title="Go live"' + (S.list.length ? "" : " disabled") + ">" + ico("golive") + "</button>";
    return '<h3 class="fm-h">Broadcast</h3><div class="fm-grp">' +
      srow("radio", lv ? (c && c.paused ? "Paused" : "On air") : "Off air", lv ? (S.listeners || 0) + " listening · " + up : S.list.length ? S.list.length + (S.list.length === 1 ? " song" : " songs") + " ready" : "Add songs in Queue first", air, lv ? "is-live" : "") +
      srow("xf", "Crossfade", "Blend between songs", stepHTML(Math.round(S.xf || 0))) +
      srow("clock", "Scheduled go-live", S.sched ? "Goes live " + esc(when(S.sched)) : "Not scheduled",
        '<span class="fm-sr-c"><input type="datetime-local" class="fm-sched-in" value="' + localIn(S.sched) + '" aria-label="Go-live time">' +
        '<button type="button" class="fm-sr-b" data-a="sched" aria-label="Schedule">' + ico("check") + "</button>" +
        (S.sched ? '<button type="button" class="fm-sr-b" data-a="schedclr" aria-label="Clear schedule">' + ico("x") + "</button>" : "") + "</span>", "fm-sr-sched") +
      "</div>" +
      '<h3 class="fm-h">Session</h3><dl class="fm-stats">' +
      [["Listening", S.listeners || 0], ["Peak", st.peak || 0], ["Played", st.played || 0], ["Reactions", st.reacts || 0], ["On air", up], ["Library", S.list.length]].map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl>";
  }
  /* Placeholder until the first state arrives (or if the station API is down), so the sheet is never blank. */
  var BLANK = { live: !1, paused: !1, pos: 0, idx: 0, startedAt: 0, v: -1, now: 0, list: [], q: [], upNext: [], hist: [], listeners: 0, shuffle: !1, repeat: "all", xf: 0, note: "", sched: 0, stats: { since: 0, played: 0, peak: 0, reacts: 0 } };
  function renderSheet() {
    if (!sheet) return;
    if (!S) { S = BLANK; try { renderSheet(); } finally { S = null; } return; }
    var ae = document.activeElement, body = q(".fm-sh-body", sheet);
    if (editingReactions && body.querySelector(".fm-reaction-editor")) return;
    if (drag || rxG || (ae && sheet.contains(ae) && /^(TEXTAREA|SELECT)$|^INPUT$/.test(ae.tagName) && ae.type !== "range" && ae.type !== "file" && !edit)) { dirty = !0; return; }
    dirty = !1;
    if (!owner() && tab !== "now") tab = "now";
    tabsSync();
    var swap = sheet.getAttribute("data-tab") && sheet.getAttribute("data-tab") !== tab, h0 = swap ? sheet.offsetHeight : 0;
    sheet.querySelectorAll(".fm-tab").forEach(function (b) { var s = b.getAttribute("data-tab") === tab; b.classList.toggle("is-on", s); b.setAttribute("aria-selected", s); });
    var st = body.scrollTop;
    body.innerHTML = tab === "queue" ? queueHTML() : tab === "station" ? stationHTML() : nowHTML();
    body.scrollTop = st;
    if(swap&&!RM.matches&&body.animate){body.getAnimations().forEach(function(a){a.cancel();});body.animate([{opacity:0,transform:"translateY(4px)"},{opacity:1,transform:"translateY(0)"}],{duration:250,easing:"cubic-bezier(.32,.72,0,1)"});}
    sheet.setAttribute("data-tab", tab);
    if (swap && !RM.matches && sheet.animate && !sheet.classList.contains("fm-dock")) { var h1 = sheet.offsetHeight; h1 !== h0 && sheet.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 260, easing: "cubic-bezier(.22,.8,.25,1)" }); }
    vizStart();
    if (sheet._mnt && sheet._mnt.fit) sheet._mnt.fit();
  }
  function lockScroll(v) {
    var de = document.documentElement;
    /* Do not use position:fixed + top:-scrollY on body: on iOS that jumps the fixed chat composer up. */
    if (v) { lockScroll.y = window.scrollY; de.classList.add("fm-lock"); }
    else { de.classList.remove("fm-lock"); window.scrollTo(0, lockScroll.y || 0); }
  }
  function lcEl() { return sheet && (q(".fm-lc", sheet) || (sheet._lc && sheet._lc.isConnected ? sheet._lc : null)); }
  /* the title shows only the misery fm logo: no Offline / Live text (per dc) */
  function lcText() { return ""; }
  /* Same spot as the + menu panels: above the composer on Chat, bottom-centred elsewhere. */
  function place() {
    if (!sheet) return;
    var vw = document.documentElement.clientWidth, vh = window.innerHeight, w = Math.min(360, vw - 24), plus = null;
    document.querySelectorAll(".chat-plus").forEach(function (b) { var r = b.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < vh) plus = b; });
    var row = plus && plus.parentNode, r = row && row.getBoundingClientRect(), left, bottom;
    if (r && r.width) { left = Math.max(12, Math.min(r.left, vw - w - 12)); bottom = Math.max(12, vh - r.top + 8); sheet.classList.add("is-anch"); }
    else { left = (vw - w) / 2; bottom = 0; sheet.classList.remove("is-anch"); }
    sheet.style.setProperty("--fm-l", left + "px");
    sheet.style.setProperty("--fm-w", w + "px");
    sheet.style.setProperty("--fm-b", bottom + "px");
    // never grow over the page's top bar (like the Music panel, which stays below the chat header)
    var top = 0;
    document.querySelectorAll(".panel.on .chat-head, .nav").forEach(function (h) { var hr = h.getBoundingClientRect(); if (hr.height && hr.bottom > top && hr.bottom < vh / 2) top = hr.bottom; });
    var room = vh - (bottom || 12) - top - 10 - (bottom ? 0 : (parseFloat(getComputedStyle(sheet).getPropertyValue("--fm-sab")) || 0));
    sheet.style.setProperty("--fm-mh", Math.max(260, Math.min(560, room)) + "px");
  }
  /* From the nav pill the menu is a real dock sheet: MPProfiles.openSheet grows it out of the pill (the shared morph). */
  function openDock() {
    var d = document.documentElement.classList.contains("mp-bnav") && document.getElementById("mp-dock");
    if (!d || !d.getClientRects().length || !window.MPProfiles || !MPProfiles.openSheet) return false;
    var ps = MPProfiles.openSheet({ title: "misery fm", owner: "fm", bodyClass: "fm-dock", maxHeight: 580, deferInitialSize: true, onClose: function () { if (sheet === ps.body) unmount(ps.body); } });
    if (!ps) return false;
    var last = 0, mounted = false;
    mount(ps.body, { close: function () { ps.close(); }, fit: function () { if (!mounted) return; var h = ps.body.offsetHeight; if (Math.abs(h - last) > 2) { last = h; ps.resize(); } } });
    var hd = q(".fm-hd-t", ps.body), t = q(".mp-profile-bar-head strong", ps.root);
    if (hd && t) { t.textContent = ""; t.appendChild(hd); ps.body._lc = q(".fm-lc", hd); }
    mounted = true; last = ps.body.offsetHeight; ps.resize();
    return true;
  }
  function openSheet(t) {
    if (t) tab = t;
    if (morph) closeMorph(!0);
    if (sheet && sheet._mnt && !sheet.isConnected) unmount(sheet);
    if (sheet) { renderSheet(); return; }
    if (openDock()) return;
    getMe().then(function () {
      if (sheet) return;
      if (!S) refresh();
      var back = document.createElement("div");
      back.className = "fm-scrim";
      sheet = document.createElement("div");
      sheet.className = "fm-sheet";
      sheet.setAttribute("role", "dialog");
      sheet.setAttribute("aria-modal", "true");
      sheet.setAttribute("aria-label", "misery fm");
      sheet._back = back;
      sheet.className = "fm-sheet fm-c fm-root";
      sheet.innerHTML = frameHTML();
      document.body.appendChild(back);
      document.body.appendChild(sheet);
      sheet.addEventListener("scroll", function () { if (sheet.scrollTop) sheet.scrollTop = 0; });
      lockScroll(!0);
      back.addEventListener("click", closeSheet);
      back.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: !1 });
      wire(sheet);
      swipe(sheet);
      document.addEventListener("keydown", escKey);
      renderSheet();
      paint();
      place();
      window.addEventListener("resize", place);
      // grows out of the + button like the other + menu panels
      if (RM.matches) sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
      else sheet.animate([{ transform: "scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.3,1.25,.5,1)" });
      var cl = q('[data-a="close"]', sheet);
      cl && cl.focus({ preventScroll: !0 });
    });
  }
  /* dc (t516u): the FM menu is a + menu sub-panel. Same header as the Music picker (Back, title, Close),
     with the real misery fm logo as the title. */
  var SV = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  function frameHTML() {
    return '<div class="chat-pbig-hd fm-sh-hd"><button type="button" class="chat-pbig-btn fm-back" data-a="back" aria-label="Back"><svg ' + SV + '><path d="M15.5 19a18 18 0 0 0-7-7 18 18 0 0 0 7-7"/></svg></button>' +
      '<div class="fm-hd-t"><span class="fm-hd-logo" role="img" aria-label="misery fm"></span><span class="fm-lc" aria-live="polite"></span></div>' +
      '<button type="button" class="chat-pbig-btn fm-x" data-a="close" aria-label="Close"><svg ' + SV + '><path d="m18.5 5.5-13 13m13 0-13-13"/></svg></button></div><div class="fm-sh-body"></div>';
  }
  function tabsSync() {
    var tb = q(".fm-tabs", sheet);
    if (owner() && !tb) {
      tb = document.createElement("div"); tb.className = "fm-tabs"; tb.setAttribute("role", "tablist"); tb.setAttribute("aria-label", "Studio");
      tb.innerHTML = [["now", "Now"], ["queue", "Queue"], ["station", "Station"]].map(function (x) { return '<button type="button" role="tab" class="fm-tab" data-a="tab" data-tab="' + x[0] + '">' + x[1] + "</button>"; }).join("");
      q(".fm-sh-hd", sheet).after(tb);
    } else if (!owner() && tb) tb.remove();
  }
  function wire(el) {
    el.addEventListener("click", onAct);
    el.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.classList.contains('fm-apple-url')){e.preventDefault();matchApple();}});
    el.addEventListener("input", onInput);
    el.addEventListener("change", onChange);
    el.addEventListener("focusout", function () { setTimeout(function () { dirty && renderSheet(); }, 0); });
    el.addEventListener("pointerdown", dragStart);
    el.addEventListener("pointerdown", rxStart);
    el.addEventListener("touchmove", function (e) { rxG && e.cancelable && e.preventDefault(); }, { passive: !1 });
    el.addEventListener("keydown", dragKey);
  }
  /* Mounted inside the + chat menu: chat.js morphs the menu exactly as for Music / Polls / Globe and
     hands the menu element over. o = { back, close } from chat.js. */
  function mount(m, o) {
    if (sheet && !sheet._mnt) closeSheet();
    if (morph) closeMorph(!0);
    sheet = m; m._mnt = o || {};
    m.classList.add("fm-c", "fm-root", "fm-mnt");
    m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "misery fm");
    m.innerHTML = frameHTML();
    wire(m);
    m._dispose = function () { unmount(m); };
    m._esc = function () { if (edit) { closeEdit(); return !0; } return !1; };
    if (!S) refresh();
    fitMnt();
    renderSheet(); paint();
    window.addEventListener("resize", fitMnt);
    if (!tickT) tickT = setInterval(tick, 1e3);
    var renderedMe = me;
    getMe().then(function () { if (sheet === m && me !== renderedMe) renderSheet(); });
  }
  function fitMnt() {
    if (!sheet || !sheet._mnt || sheet.classList.contains("fm-dock")) return;
    var row = sheet.parentNode, r = row && row.getBoundingClientRect(), top = 0, vh = window.innerHeight;
    document.querySelectorAll(".panel.on .chat-head, .nav").forEach(function (h) { var hr = h.getBoundingClientRect(); if (hr.height && hr.bottom > top && hr.bottom < vh / 2) top = hr.bottom; });
    sheet.style.setProperty("--fm-mh", Math.max(260, Math.min(540, (r ? r.top : vh) - 8 - top - 12)) + "px");
  }
  function unmount(m) {
    cancelLookup();if(addDraft)addDraft.busy=false;
    if (sheet !== m) return;
    closeEdit(!0);
    sheet = null;editingReactions=false;reactionDraft=null;
    window.removeEventListener("resize", fitMnt);
  }
  function closeSheet() {
    cancelLookup();if(addDraft)addDraft.busy=false;
    if (!sheet) return;
    if (sheet._mnt) { var mo = sheet._mnt; unmount(sheet); mo.close && mo.close(); return; }
    var sh = sheet, back = sh._back;
    sheet = null;
    closeEdit(!0);
    document.removeEventListener("keydown", escKey);
    window.removeEventListener("resize", place);
    var an = RM.matches ? sh.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 }) : sh.animate([{ transform: getComputedStyle(sh).transform === "none" ? "none" : getComputedStyle(sh).transform, opacity: 1 }, { transform: "scale(.7)", opacity: 0 }], { duration: 170, easing: "cubic-bezier(.4,0,.6,1)" });
    an.onfinish = function () { sh.remove(); back.remove(); };
    lockScroll(!1);
  }
  function swipe(sh) {
    var y0 = 0, dy = 0, live2 = !1;
    sh.addEventListener("pointerdown", function (e) {
      if (!e.target.closest(".fm-grab, .fm-sh-hd") || e.target.closest("button")) return;
      live2 = !0; y0 = e.clientY; dy = 0;
      try { sh.setPointerCapture(e.pointerId); } catch (_) {}
    });
    sh.addEventListener("pointermove", function (e) { if (!live2) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = dy ? "translateY(" + dy + "px)" : ""; });
    var end = function () { if (!live2) return; live2 = !1; if (dy > 110) closeSheet(); else { sh.style.transform = ""; } };
    sh.addEventListener("pointerup", end);
    sh.addEventListener("pointercancel", end);
  }

  /* ---------- drag to reorder (touch-friendly handle, arrow keys too) ---------- */
  function dragStart(e) {
    var h = e.target.closest(".fm-drag");
    if (!h || !owner()) return;
    e.preventDefault();
    var row = h.closest("li"), list = row.parentNode, rows = [].slice.call(list.children), from = rows.indexOf(row), r0 = row.getBoundingClientRect();
    var step = rows[1] ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : r0.height;
    drag = { row: row, rows: rows, from: from, to: from, y0: e.clientY, step: step, id: row.getAttribute("data-id") };
    row.classList.add("is-drag");
    try { h.setPointerCapture(e.pointerId); } catch (_) {}
    h.addEventListener("pointermove", dragMove);
    h.addEventListener("pointerup", dragEnd);
    h.addEventListener("pointercancel", dragEnd);
  }
  function dragMove(e) {
    if (!drag) return;
    var dy = e.clientY - drag.y0, to = Math.max(0, Math.min(drag.rows.length - 1, drag.from + Math.round(dy / drag.step)));
    drag.to = to;
    drag.row.style.transform = "translateY(" + dy + "px)";
    drag.rows.forEach(function (r, k) {
      if (r === drag.row) return;
      var s = drag.from < to && k > drag.from && k <= to ? -drag.step : to < drag.from && k >= to && k < drag.from ? drag.step : 0;
      r.style.transform = s ? "translateY(" + s + "px)" : "";
    });
  }
  function dragEnd(e) {
    var h = e.currentTarget;
    h.removeEventListener("pointermove", dragMove);
    h.removeEventListener("pointerup", dragEnd);
    h.removeEventListener("pointercancel", dragEnd);
    if (!drag) return;
    var d = drag;
    drag = null;
    d.rows.forEach(function (r) { r.style.transform = ""; });
    d.row.classList.remove("is-drag");
    if (d.to !== d.from) moveTo(d.id, d.to);
    else if (dirty) renderSheet();
  }
  function moveTo(id, to) {
    var L = S.list, at = L.findIndex(function (t) { return t.id === id; });
    if (at < 0) return;
    var cur = L[S.idx], t = L.splice(at, 1)[0];
    L.splice(to, 0, t);
    S.idx = Math.max(0, L.indexOf(cur));
    renderSheet();
    ctl({ action: "move", id: id, to: to });
  }
  function dragKey(e) {
    var h = e.target.closest && e.target.closest(".fm-drag");
    if (!h || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    var id = h.closest("li").getAttribute("data-id"), at = S.list.findIndex(function (t) { return t.id === id; }), to = at + (e.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= S.list.length) return;
    moveTo(id, to);
    var nh = sheet && sheet.querySelector('li[data-id="' + CSS.escape(id) + '"] .fm-drag');
    nh && nh.focus();
  }

  /* ---------- actions ---------- */
  function ctl(body) {
    return api("/api/fm/control", body).then(function (r) { if (r && r.ok) set(r.fm); else toast((r && r.error) || "Something went wrong"); return r; });
  }
  function toast(t) {
    var el2 = q(".fm-toast");
    if (!el2) { el2 = document.createElement("div"); el2.className = "fm-toast"; el2.setAttribute("role", "status"); document.body.appendChild(el2); }
    el2.textContent = t;
    el2.classList.add("is-on");
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el2.classList.remove("is-on"); }, 2600);
  }
  function confirmFM(msg, ok, cb, danger) {
    var cf = document.createElement("div");
    cf.className = "fm-cf-back";
    cf.innerHTML = '<div class="fm-cf" role="alertdialog" aria-modal="true" aria-label="' + esc(msg) + '"><p>' + esc(msg) + '</p><div class="fm-row"><button type="button" class="fm-btn" data-c="0">Cancel</button><button type="button" class="fm-btn ' + (danger ? "fm-danger" : "fm-primary") + '" data-c="1">' + esc(ok) + "</button></div></div>";
    document.body.appendChild(cf);
    cf.addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b && e.target !== cf) return; e.stopPropagation(); cf.remove(); b && b.getAttribute("data-c") === "1" && cb(); });
    var y = q('[data-c="1"]', cf);
    y && y.focus();
  }
  function onAct(e) {
    var b = e.target.closest("[data-a]");
    if (!b || b.disabled) return;
    var a = b.getAttribute("data-a"), row = b.closest("[data-id]"), id = b.getAttribute("data-id") || (row && row.getAttribute("data-id"));
    if (a === "vol" || a === "xf" || a === "noop") return;
    e.stopPropagation();
    if (a === "listen") listen(!on);
    else if (a === "sheet") openSheet("now");
    else if (a === "collapse") closeMorph();
    else if (a === "close") closeSheet();
    else if (a === "back") { if (sheet && sheet._mnt && sheet._mnt.back) { var bo = sheet._mnt; unmount(sheet); bo.back(); } else closeSheet(); }
    else if (a === "tab") { editingReactions=false; tab = b.getAttribute("data-tab"); renderSheet(); }
    else if (a === "reactions-edit") { reactionDraft=EMO.slice();editingReactions=true; renderSheet();sheet.querySelectorAll("[data-reaction-slot]").forEach(input=>input.onfocus=()=>input.select()); }
    else if (a === "reactions-cancel") { editingReactions=false;reactionDraft=null;renderSheet(); }
    else if (a === "reactions-reset") { reactionDraft=DEFAULT_EMO.slice();sheet.querySelectorAll("[data-reaction-slot]").forEach((input,index)=>input.value=reactionDraft[index]); }
    else if (a === "reactions-save") {
      var choices=Array.from(sheet.querySelectorAll('[data-reaction-slot]')).map(function(i){return i.value.trim();});
      if(choices.length!==6||!choices.every(validReaction)){q('.fm-reaction-status',sheet).textContent='Use one emoji in each slot.';return;}
      try{localStorage.setItem(reactionKey(),JSON.stringify(choices));}catch(err){q('.fm-reaction-status',sheet).textContent='Could not save. Check your browser storage and retry.';return;}
      EMO=choices;editingReactions=false;renderSheet();document.dispatchEvent(new CustomEvent('mp-fm-reactions'));
    }
    else if (a === "react") { if (Date.now() - rxAt > 700) rxSend(b); }
    else if (a === "prev") { var cc = calc(); ctl({ action: cc && cc.t > 3 ? "restart" : "prev" }); }
    else if (a === "restart" || a === "skip" || a === "pause" || a === "resume") ctl({ action: a });
    else if (a === "shuffle") ctl({ action: "shuffle", on: !S.shuffle });
    else if (a === "repeat") ctl({ action: "repeat", mode: { all: "one", one: "off", off: "all" }[S.repeat] || "all" });
    else if (a === "golive") ctl({ action: "live" }); // dc t536u: no confirmation, act immediately
    else if (a === "stop") ctl({ action: "stop" });
    else if (a === "add") { if (!tok()) toast("Sign in again to add songs"); else beginAdd(); }
    else if (a === "applelookup") matchApple();
    else if (a === "addaudio") chooseAddAudio();
    else if (a === "addcancel") {cancelLookup();pickMeta=null;addDraft=null;var url=q('.fm-apple-url',sheet);url&&url.blur();renderSheet();}
    else if (a === "playnow") { closeEdit(); ctl({ action: "play", id: id }); }
    else if (a === "playnext") { b.disabled=true; closeEdit(); ctl({ action: "next", id: id }).then(function (r) { if((!r||!r.ok)&&b.isConnected)b.disabled=false; }); }
    else if (a === "edit") openEdit(id);
    else if (a === "sched") {
      var si = q(".fm-sched-in", sheet), ts = si && si.value ? new Date(si.value).getTime() : 0;
      if (!ts || ts < Date.now()) return toast("Pick a time in the future");
      ctl({ action: "sched", at: ts });
    } else if (a === "schedclr") ctl({ action: "sched", at: 0 });
    else if (a === "xfm" || a === "xfp") {
      var xv = Math.max(0, Math.min(XF_MAX, Math.round(S.xf || 0) + (a === "xfp" ? 1 : -1))), st2 = b.closest(".fm-step");
      if (st2) st2.outerHTML = stepHTML(xv);
      S.xf = xv; ctl({ action: "xf", sec: xv });
    }
    else if (a === "edclose") closeEdit();
    else if (a === "edsave") saveEdit();
    else if (a === "cover") { pickFor = edit._id; picker("img").click(); }
    else if (a === "coverdel") ctl({ action: "artdel", id: edit._id }).then(function (r) { r && r.ok && fillEdit(); });
    else if (a === "remove") { var t = byId(id); confirmFM("Remove “" + ((t && t.title) || "this song") + "” from misery fm?", "Remove", function () { closeEdit(); ctl({ action: "remove", id: id }); }, !0); }
  }
  function onInput(e) {
    var a = e.target.getAttribute("data-a");
    if(e.target.classList.contains('fm-apple-url')&&addDraft){cancelLookup();addDraft.url=e.target.value;addDraft.meta=null;addDraft.busy=false;addDraft.status='';var match=q('.fm-match',sheet);match&&match.remove();var status=q('.fm-add-status',sheet);status&&(status.textContent='');var audio=q('[data-a="addaudio"]',sheet);audio&&(audio.disabled=!!addDraft.url.trim());var lookup=q('[data-a="applelookup"]',sheet);lookup&&(lookup.disabled=false,lookup.textContent='Match song');return;}
    if (a === "vol") { vol = +e.target.value; try { localStorage.setItem("mp-fm-vol", vol); } catch (_) {} applyVol(); }
    else if (a === "xf") { var v = q(".fm-xf-v", sheet); v && (v.textContent = e.target.value + " s"); }
    else if (e.target.classList.contains("fm-scrub")) { e.target._busy = 1; var c = calc(); if (c) { q(".fm-el", sheet).textContent = fmt(+e.target.value); q(".fm-rem", sheet).textContent = "-" + fmt(c.d - e.target.value); } }
  }
  function onChange(e) {
    var tg = e.target, a = tg.getAttribute("data-a");
    if (a === "xf") ctl({ action: "xf", sec: +tg.value });
    else if (tg.classList.contains("fm-scrub")) { tg._busy = 0; ctl({ action: "seek", pos: +tg.value }); }
  }

  /* ---------- edit sheet (per song) ---------- */
  function openEdit(id) {
    var t = byId(id);
    if (!t || !owner()) return;
    if (!sheet) { openSheet("queue"); setTimeout(function () { openEdit(id); }, 450); return; }
    closeEdit(!0);
    edit = document.createElement("div");
    edit.className = "fm-edit";
    edit.setAttribute("role", "dialog");
    edit.setAttribute("aria-label", "Edit song");
    edit._id = id;
    edit.addEventListener("click", onAct);
    edit.addEventListener("change", onChange);
    sheet.appendChild(edit);
    fillEdit();
    edGrow(1);
    RM.matches ? edit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }) : edit.animate([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,.85,.25,1)" });
    var f = q('[name="title"]', edit);
    f && f.focus({ preventScroll: !0 });
  }
  /* the mounted + menu panel grows to its full height while the edit form is open, so the form isn't
     squeezed into whatever height the Queue tab had; animated like the tab-switch height change */
  function edGrow(on, instant) {
    if (!sheet || !sheet._mnt) return;
    var h0 = sheet.offsetHeight;
    sheet.classList.toggle("fm-editing", !!on);
    if (sheet._mnt && sheet._mnt.fit) { sheet._mnt.fit(); return; }
    var h1 = sheet.offsetHeight;
    if (!instant && !RM.matches && Math.abs(h1 - h0) > 2 && sheet.animate) sheet.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  function fld(n, label, v, attrs) { return '<label class="fm-f"><span>' + label + '</span><input name="' + n + '" value="' + esc(v || "") + '" ' + (attrs || "") + "></label>"; }
  function fillEdit() {
    if (!edit) return;
    var t = byId(edit._id);
    if (!t) return closeEdit();
    var keep = {};
    edit.querySelectorAll("[name]").forEach(function (i) { keep[i.name] = i.type === "checkbox" ? i.checked : i.value; });
    var v = function (k) { return k in keep ? keep[k] : t[k]; }, queued=(S.q||[]).indexOf(t.id)>=0;
    edit.innerHTML = '<div class="chat-pbig-hd fm-ed-hd"><button type="button" class="chat-pbig-btn fm-back" data-a="edclose" aria-label="Back"><svg ' + SV + '><path d="M15.5 19a18 18 0 0 0-7-7 18 18 0 0 0 7-7"/></svg></button><b>Edit song</b><i class="fm-ed-sp" aria-hidden="true"></i></div>' +
      '<div class="fm-ed-body"><div class="fm-ed-art">' + art(t, "fm-ed-cover") + '<div class="fm-ed-artb"><b class="fm-ed-artt">Cover</b><div class="fm-ed-cb"><button type="button" class="fm-btn" data-a="cover">' + (t.art ? "Replace" : "Upload") + "</button>" +
      (t.art ? '<button type="button" class="fm-btn fm-ed-rm" data-a="coverdel">Remove</button>' : "") + '</div><small class="fm-hint">Square JPEG or PNG works best</small></div></div><div class="fm-ed-fs">' +
      fld("title", "Song name", v("title"), 'maxlength="120" autocomplete="off"') + fld("artist", "Artist", v("artist"), 'maxlength="120" autocomplete="off"') + fld("album", "Album", v("album"), 'maxlength="120" autocomplete="off"') +
      '<div class="fm-f2">' + fld("year", "Year", v("year"), 'inputmode="numeric" maxlength="4" pattern="[0-9]*"') + fld("genre", "Genre", v("genre"), 'maxlength="40" autocomplete="off"') + "</div>" +
      '<label class="fm-f"><span>Track notes</span><textarea name="notes" maxlength="280" rows="2" placeholder="Shown to listeners under the song">' + esc(v("notes") || "") + "</textarea></label>" +
      '<label class="fm-sw fm-ed-sw"><span class="fm-ed-swl"><span>Explicit <span class="fm-e" aria-hidden="true">E</span></span><small>Shows the E badge to listeners</small></span><input type="checkbox" name="explicit"' + (v("explicit") ? " checked" : "") + '><span class="fm-sw-k" aria-hidden="true"></span></label></div>' +
      '<div class="fm-row fm-ed-save"><button type="button" class="fm-btn fm-primary fm-wide" data-a="edsave">Save</button></div>' +
      '<div class="fm-row fm-ed-more" data-id="' + esc(t.id) + '"><button type="button" class="fm-btn" data-a="playnow">' + ico("play") + 'Play now</button><button type="button" class="fm-btn'+(queued?' is-queued':'')+'" data-a="playnext"'+(queued?' disabled':'')+'>' + ico(queued?"queued":"next1") + (queued?'Added to queue':'Add to queue')+'</button><button type="button" class="fm-btn fm-danger" data-a="remove">Remove</button></div></div>';
  }
  function saveEdit() {
    var b = { action: "edit", id: edit._id };
    edit.querySelectorAll("[name]").forEach(function (i) { b[i.name] = i.type === "checkbox" ? i.checked : i.value; });
    ctl(b).then(function (r) { if (r && r.ok) { toast("Saved"); closeEdit(); } });
  }
  function closeEdit(instant) {
    if (!edit) return;
    var e2 = edit;
    edit = null;
    edGrow(0, instant);
    if (instant || RM.matches) return e2.remove();
    e2.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(16px)" }], { duration: 200 }).onfinish = function () { e2.remove(); };
    setTimeout(function () { dirty && renderSheet(); }, 220);
  }

  /* ---------- tags: ID3v2.3/2.4 (MP3) and MP4 atoms (M4A/AAC) ---------- */
  function txt(b, enc) {
    try {
      if (enc === 0) return new TextDecoder("latin1").decode(b);
      if (enc === 3) return new TextDecoder("utf-8").decode(b);
      if (enc === 1) return new TextDecoder(b[0] === 0xfe ? "utf-16be" : "utf-16le").decode(b[0] === 0xff || b[0] === 0xfe ? b.subarray(2) : b);
      if (enc === 2) return new TextDecoder("utf-16be").decode(b);
    } catch (e) {}
    return "";
  }
  function clean(s) { return String(s || "").replace(/\u0000+$/g, "").split("\u0000")[0].trim(); }
  function id3(u) {
    var o = {};
    if (u[0] !== 0x49 || u[1] !== 0x44 || u[2] !== 0x33) return o;
    var v = u[3], ss = function (p) { return (u[p] << 21) | (u[p + 1] << 14) | (u[p + 2] << 7) | u[p + 3]; }, end = 10 + ss(6), p = 10;
    if (v < 3) return o;
    if (u[5] & 0x40) p += v === 4 ? ss(10) : ((u[10] << 24) | (u[11] << 16) | (u[12] << 8) | u[13]) + 4;
    end = Math.min(end, u.length);
    while (p + 10 < end) {
      var id = String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]), sz = v === 4 ? ss(p + 4) : ((u[p + 4] << 24) | (u[p + 5] << 16) | (u[p + 6] << 8) | u[p + 7]) >>> 0;
      if (!/^[A-Z0-9]{4}$/.test(id) || sz <= 0 || p + 10 + sz > end) break;
      var d = u.subarray(p + 10, p + 10 + sz), enc = d[0];
      if (id === "APIC") {
        var k = 1; while (k < d.length && d[k]) k++;
        var mime = new TextDecoder("latin1").decode(d.subarray(1, k)) || "image/jpeg", pt = d[k + 1]; k += 2;
        if (enc === 1 || enc === 2) { while (k + 1 < d.length && (d[k] || d[k + 1])) k += 2; k += 2; } else { while (k < d.length && d[k]) k++; k++; }
        if (!o.pic || pt === 3) o.pic = new Blob([d.subarray(k)], { type: /png/i.test(mime) ? "image/png" : "image/jpeg" });
      } else if (id === "TXXX") {
        var s = txt(d.subarray(1), enc).split("\u0000").filter(function (x) { return x !== ""; });
        if (s[0] && /ITUNESADVISORY|EXPLICIT/i.test(s[0]) && /^(1|4|explicit|yes|true)$/i.test((s[1] || "").trim())) o.explicit = !0;
      } else if (id.charAt(0) === "T") {
        var val = clean(txt(d.subarray(1), enc));
        if (id === "TIT2") o.title = val; else if (id === "TPE1") o.artist = val; else if (id === "TALB") o.album = val;
        else if (id === "TYER" || id === "TDRC" || id === "TORY") o.year = o.year || (val.match(/\d{4}/) || [""])[0];
        else if (id === "TCON") o.genre = val.replace(/^\(\d+\)/, "").trim() || "";
        else if (id === "TLEN") o.dur = (+val || 0) / 1e3;
      }
      p += 10 + sz;
    }
    return o;
  }
  function mp4(u) {
    var o = {}, dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    var name = function (p) { return String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]); };
    function walk(s, e, path) {
      for (var p = s; p + 8 <= e;) {
        var sz = dv.getUint32(p), ty = name(p + 4), h = 8;
        if (sz === 1) { sz = dv.getUint32(p + 12) + dv.getUint32(p + 8) * 4294967296; h = 16; } else if (sz === 0) sz = e - p;
        if (sz < 8 || p + sz > e) break;
        var cs = p + h, ce = p + sz;
        if (ty === "moov" || ty === "udta" || ty === "ilst" || ty === "trak" || ty === "mdia") walk(cs, ce, path + "/" + ty);
        else if (ty === "meta") walk(cs + 4, ce, path + "/meta");
        else if (ty === "mvhd") { var ver = u[cs], ts = dv.getUint32(cs + (ver ? 20 : 12)), du = ver ? dv.getUint32(cs + 24) * 4294967296 + dv.getUint32(cs + 28) : dv.getUint32(cs + 16); if (ts) o.dur = du / ts; }
        else if (/\/ilst$/.test(path)) {
          var dp = cs; if (name(dp + 4) !== "data") { p += sz; continue; }
          var dsz = dv.getUint32(dp), kind = dv.getUint32(dp + 8) & 0xffffff, pl = u.subarray(dp + 16, dp + dsz);
          var str = function () { return clean(new TextDecoder("utf-8").decode(pl)); };
          if (ty === "\u00a9nam") o.title = str(); else if (ty === "\u00a9ART") o.artist = str(); else if (ty === "aART" && !o.artist) o.artist = str();
          else if (ty === "\u00a9alb") o.album = str(); else if (ty === "\u00a9day") o.year = (str().match(/\d{4}/) || [""])[0];
          else if (ty === "\u00a9gen") o.genre = str(); else if (ty === "rtng") o.explicit = pl[0] === 1 || pl[0] === 4;
          else if (ty === "covr" && !o.pic) o.pic = new Blob([pl], { type: kind === 14 ? "image/png" : "image/jpeg" });
        }
        p += sz;
      }
    }
    try { walk(0, u.length, ""); } catch (e) {}
    return o;
  }
  function tags(buf) { var u = new Uint8Array(buf); return u[0] === 0x49 && u[1] === 0x44 && u[2] === 0x33 ? id3(u) : name4(u, 4) === "ftyp" ? mp4(u) : {}; }
  function name4(u, p) { return String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]); }
  // Decode once on the owner's phone: exact length + a 10 Hz loudness map the visualizer follows on iOS.
  function analyse(buf) {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return Promise.resolve(null);
    var ctx;
    try { ctx = new C(); } catch (e) { return Promise.resolve(null); }
    return new Promise(function (res) {
      var done = function (v) { try { ctx.close(); } catch (e) {} res(v); };
      try {
        var pr = ctx.decodeAudioData(buf, function (ab) { done(ab); }, function () { done(null); });
        pr && pr.catch && pr.catch(function () { done(null); });
      } catch (e) { done(null); }
    }).then(function (ab) {
      if (!ab) return null;
      var ch = ab.getChannelData(0), ch2 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null, win = Math.floor(ab.sampleRate / 10), n = Math.min(36000, Math.floor(ch.length / win)), rms = new Float32Array(n), mx = 1e-6;
      for (var i = 0; i < n; i++) { var s = 0; for (var j = i * win, e = j + win; j < e; j += 4) { var x = ch2 ? (ch[j] + ch2[j]) / 2 : ch[j]; s += x * x; } rms[i] = Math.sqrt(s / (win / 4)); if (rms[i] > mx) mx = rms[i]; }
      var w = new Uint8Array(n);
      for (var k = 0; k < n; k++) w[k] = Math.round(255 * Math.pow(rms[k] / mx, 0.8));
      return { dur: ab.duration, wave: w };
    });
  }
  function metaDur(f) {
    return new Promise(function (res) {
      var u = URL.createObjectURL(f), a = new Audio(), fin = function (v) { try { URL.revokeObjectURL(u); } catch (e) {} res(v); };
      a.preload = "metadata"; a.onloadedmetadata = function () { fin(isFinite(a.duration) ? a.duration : 0); }; a.onerror = function () { fin(0); };
      setTimeout(function () { fin(0); }, 8e3);
      a.src = u;
    });
  }
  function square(blob, size) {
    return new Promise(function (res) {
      var u = URL.createObjectURL(blob), img = new Image();
      img.onload = function () {
        try {
          var s = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement("canvas");
          cv.width = cv.height = size || 600;
          cv.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) { URL.revokeObjectURL(u); res(b); }, "image/jpeg", 0.88);
        } catch (e) { URL.revokeObjectURL(u); res(null); }
      };
      img.onerror = function () { URL.revokeObjectURL(u); res(blob.size <= 3 * 1024 * 1024 && /jpeg|png|webp/.test(blob.type) ? blob : null); };
      img.src = u;
    });
  }
  function xhr(path, body, type, prog) {
    return new Promise(function (res) {
      var x = new XMLHttpRequest(), h = hdr();
      x.open("POST", API + path);
      x.timeout = 5 * 60e3;
      x.ontimeout = function () { res({ ok: !1, error: "Upload timed out. Check your connection" }); };
      for (var k in h) x.setRequestHeader(k, h[k]);
      x.setRequestHeader("Content-Type", type);
      x.upload && (x.upload.onprogress = function (e) { e.lengthComputable && prog && prog(e.loaded / e.total); });
      x.onload = function () { var j; try { j = JSON.parse(x.responseText); } catch (e) { j = { ok: !1, error: "HTTP " + x.status }; } res(j); };
      x.onerror = function () { res({ ok: !1, error: "Network error. Check your connection" }); };
      // ArrayBuffer bodies (not Blob): same bytes, and every engine reports them reliably
      (body && body.arrayBuffer && !(body instanceof ArrayBuffer) ? body.arrayBuffer() : Promise.resolve(body)).then(function (b) { x.send(b); }, function () { res({ ok: !1, error: "Could not read the file" }); });
    });
  }
  function coverUpload(id, file) {
    toast("Uploading cover…");
    return square(file, 600).then(function (b) {
      if (!b) { toast("That image could not be read"); return; }
      return xhr("/api/fm/art?id=" + encodeURIComponent(id), b, b.type || "image/jpeg").then(function (r) { if (r.ok) { set(r.fm); fillEdit(); toast("Cover updated"); } else toast(r.error || "Cover upload failed"); });
    });
  }
  /* File pickers live outside the sheet. iOS hides the page while the Files picker is open; the
     state refresh on return re-renders the sheet, and a picker inside it would be detached, so its
     change event never reached the sheet (dc, 2026-11-09: "adding tracks doesn't work"). */
  var pickFor = "";
  function picker(kind) {
    var id = "fm-pick-" + kind, i = document.getElementById(id);
    if (i) return i;
    i = document.createElement("input");
    i.type = "file"; i.id = id; i.tabIndex = -1; i.setAttribute("aria-hidden", "true");
    i.className = kind === "audio" ? "fm-pick fm-file" : "fm-pick fm-cover-in";
    // audio/* first: iOS Files greys out files that only match a bare extension list
    i.accept = kind === "audio" ? "audio/*,.mp3,.m4a,.aac,.mp4" : "image/*";
    if (kind === "audio") i.multiple = !0;
    i.addEventListener("change", function () {
      var fs = [].slice.call(i.files || []);
      i.value = "";
      if (kind === "audio") { if (fs.length) {var meta=pickMeta;pickMeta=null;cancelLookup();addDraft=null;tab = "queue";addFiles(meta?fs.slice(0,1):fs,meta); } }
      else if (fs[0] && pickFor) coverUpload(pickFor, fs[0]);
    });
    document.body.appendChild(i);
    return i;
  }
  function within(pr, ms, v) { return Promise.race([pr, new Promise(function (r) { setTimeout(function () { r(v); }, ms); })]); }
  var OKT = { "audio/mpeg": 1, "audio/mp3": 1, "audio/mpeg3": 1, "audio/x-mpeg": 1, "audio/x-mpeg-3": 1, "audio/x-mp3": 1, "audio/mp4": 1, "audio/x-m4a": 1, "audio/m4a": 1, "audio/aac": 1, "audio/x-aac": 1 }, EXT = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", mp4: "audio/mp4" };
  var upBusy = !1;
  function addFiles(files, metadata) {
    [].slice.call(files || []).forEach(function (f) { ups.unshift({ f: f, meta: metadata?Object.assign({},metadata):null, name: f.name, st: "Waiting…", p: 0 }); });
    ups = ups.slice(0, 30);
    renderSheet();
    pump();
  }
  function upPaint() { if (sheet && tab === "queue" && !drag) { var box=q(".fm-ups",sheet),html=queueHTML().match(/<ul class="fm-ups">[\s\S]*?<\/ul>/);if(box){if(html)box.outerHTML=html[0];else box.remove();}else if(html)renderSheet(); } }
  function pump() {
    if (upBusy) return;
    var u = ups.filter(function (x) { return x.f && !x.done && !x.err && !x.run; }).pop();
    if (!u) return;
    upBusy = !0; u.run = 1;
    var f = u.f, ext = String(f.name || "").split(".").pop().toLowerCase(), ft = String(f.type || "").toLowerCase(),
      // iOS Files often reports "" or audio/mpeg3 for MP3s: trust the extension, then send a type the Worker accepts
      type = EXT[ext] || (OKT[ft] ? (/mp4|m4a/.test(ft) ? "audio/mp4" : /aac/.test(ft) ? "audio/aac" : "audio/mpeg") : "");
    var fin = function (st, err) {
      u.st = st; u.err = !!err; u.done = !err; u.f = null; u.meta = null; if(!err)ups=ups.filter(function(x){return x!==u;}); upBusy = !1; upPaint();
      if (err) toast((u.name || "Song") + ": " + st);
      pump();
    };
    if (!type) return fin("MP3, M4A or AAC only (this file is " + (ext && ext !== String(f.name) ? "." + ext : f.type || "an unknown type") + ")", 1);
    if (f.size > 25 * 1024 * 1024) return fin("Over 25 MB", 1);
    u.st = "Reading tags…"; upPaint();
    var tg = {}, an = null, raw = null;
    var big = IOS && f.size > 12 * 1024 * 1024;
    within(f.arrayBuffer(), 30e3, null).then(function (buf) {
      if (!buf || !buf.byteLength) throw new Error("the file is empty or could not be read");
      raw = buf;
      try { tg = tags(buf) || {}; } catch (e) { tg = {}; }
      if (tg.dur) return tg.dur;
      u.st = "Measuring…"; upPaint();
      // <audio> metadata can stall on iOS: give it 6 s, then let the server default (180 s) stand
      return within(metaDur(f), 6e3, 0).then(function (d) {
        if (d || big) return d;
        // last resort before upload: decode (copy, since raw is still needed)
        return within(analyse(raw.slice(0)), 20e3, null).then(function (r) { an = r; return r && r.dur; });
      });
    }).then(function (dur) {
      var base = String(f.name || "Untitled").replace(/\.[^.]+$/, "").replace(/_/g, " ").trim() || "Untitled", sp = base.split(/\s+[-–—]\s+/);
      var meta = { title: tg.title || (sp.length > 1 ? sp.slice(1).join(" - ") : base), artist: tg.artist || (sp.length > 1 ? sp[0] : ""), album: tg.album || "", year: tg.year || "", genre: tg.genre || "", explicit: tg.explicit ? "1" : "", dur: Math.round((+dur || 0) * 1e3) / 1e3 };
      if(u.meta){['title','artist','album','year','genre'].forEach(function(k){meta[k]=u.meta[k]||'';});meta.explicit=u.meta.explicit?'1':'';if(!meta.dur)meta.dur=u.meta.dur||0;}
      var qs = Object.keys(meta).filter(function (k) { return meta[k] !== "" && meta[k] != null; }).map(function (k) { return k + "=" + encodeURIComponent(String(meta[k]).slice(0, 120)); }).join("&");
      u.name = meta.title + (meta.artist ? " · " + meta.artist : "");
      u.st = "Uploading 0%"; upPaint();
      return xhr("/api/fm/upload?" + qs, raw, type, function (p) { u.p = p * 0.92; u.st = "Uploading " + Math.round(p * 100) + "%"; var bar = sheet && sheet.querySelector(".fm-ups li:nth-child(" + (ups.indexOf(u) + 1) + ") .fm-upbar i"); bar ? (bar.style.transform = "scaleX(" + u.p.toFixed(3) + ")", bar.parentNode.previousSibling.lastChild.textContent = u.st) : 0; });
    }).then(function (r) {
      if (!r || !r.ok) return fin(upErr(r), 1);
      set(r.fm);
      var id = r.id, extra = [];
      if(u.meta&&u.meta.art){u.st='Adding matched artwork…';upPaint();extra.push(matchedCover(u.meta.art).then(function(blob){return blob&&square(blob,600);}).then(function(blob){return blob&&xhr('/api/fm/art?id='+encodeURIComponent(id),blob,blob.type||'image/jpeg');}).catch(function(){return null;}));}
      else if (tg.pic) { u.st = "Adding cover…"; upPaint(); extra.push(within(square(tg.pic, 600), 15e3, null).then(function (b) { return b && xhr("/api/fm/art?id=" + id, b, b.type || "image/jpeg"); })); }
      // loudness map for the iOS visualizer: decode after the upload, without copying; skipped for big files on iOS (memory)
      if (!an && !big) extra.push(within(analyse(raw), 25e3, null).then(function (a2) { an = a2; }));
      return Promise.all(extra).then(function (rs) {
        rs.forEach(function (x) { x && x.ok && x.fm && set(x.fm); });
        return an && an.wave && an.wave.length ? xhr("/api/fm/wave?id=" + id, an.wave, "application/octet-stream") : null;
      }).then(function (x) {
        x && x.ok && x.fm && set(x.fm);
        u.p = 1;
        fin("Added"+(u.meta?" · Apple Music metadata":"") + (tg.pic ? " with cover" : "") + (tg.title ? " · tags read" : ""));
      });
    }).catch(function (e) { fin("Could not add: " + ((e && e.message) || "unreadable file"), 1); });
  }
  function upErr(r) {
    var e = (r && r.error) || "Upload failed";
    return e === "owner only" ? "Not signed in as the station owner. Sign in again." : e;
  }

  /* ---------- render / paint / tick ---------- */
  var lastKey = "";
  function menuPill() {
    var status=menuStatus();
    /* off air with a show booked: the same "OFF AIR · 3 DAYS" tag as the nav (per dc, Dec 8) */
    var tx=status.text||(status.when?'OFF AIR \u00b7 '+status.when:''),cl=status.text?'chat-fm-pill':status.when?'chat-fm-when':'';
    document.querySelectorAll('.chat-pmenu-row.chat-misery-fm em').forEach(function(em){if(em.textContent!==tx)em.textContent=tx;em.className=cl;});
    if (window.MPDock && MPDock.fm) MPDock.fm();
  }
  function render() {
    var c = calc();
    lastKey = c ? c.tr.id + "|" + c.paused + "|" + on : "";
    deco();
    chatBar();
    menuPill();
    window.MPDock && MPDock.fm && MPDock.fm();
    if (morph) { var inn = q(".fm-m-in", morph); if (inn) inn.outerHTML = morphHTML(); }
    renderSheet();
    if (sheet) { var lc = lcEl(); lc && (lc.innerHTML = lcText()); }
    if ((live() || (S && S.sched)) && !tickT) tickT = setInterval(tick, 1e3);
    if (!live() && !(S && S.sched) && tickT && !sheet) { clearInterval(tickT); tickT = 0; }
  }
  function paint() {
    menuPill();
    var c = calc();
    [morph, sheet].forEach(function (root) {
      if (!root || !c) return;
      var e1 = q(".fm-el", root), e2 = q(".fm-rem", root), sc = q(".fm-scrub", root), pb = q(".fm-pbar i", root);
      if (sc && !sc._busy) { sc.value = Math.floor(c.t); sc.style.setProperty("--p", (c.t / c.d * 100).toFixed(2) + "%"); }
      if (!sc || !sc._busy) { e1 && (e1.textContent = fmt(c.t)); e2 && (e2.textContent = "-" + fmt(c.d - c.t)); }
      if (pb) {
        var pv = c.t / c.d;
        if (pb._v != null && pv < pb._v - 0.002) { pb.style.transition = "none"; void pb.offsetWidth; } else pb.style.transition = "";
        pb._v = pv; pb.style.transform = "scaleX(" + pv.toFixed(4) + ")";
      }
    });
    if (sheet) { var lc = lcEl(); lc && (lc.innerHTML = lcText()); }
    if (morph) { var ml = q(".fm-lc", morph); ml && (ml.innerHTML = ico("ear") + ((S && S.listeners) || 0)); }
    chatBar();
  }
  function tick() {
    tickN++;
    var c = calc(), k = c ? c.tr.id + "|" + c.paused + "|" + on : "";
    if (k !== lastKey) { render(); sync(); }
    else { paint(); deco(); }
    if (tickN % 5 === 0) sync();
    if (RM.matches && sheet) viz();
    if (c && !c.paused && !S.paused && (now() - S.startedAt) / 1e3 > durOf(c.tr) + 4 && tickN % 10 === 0) refresh();
  }
  document.addEventListener('mp-topbar-release',deco);
  window.addEventListener("resize", function () { hb && (q(".fm-ring", hb)._w = 0, hb._fmTy = 0); deco(); });
  window.addEventListener("hashchange", function () { setTimeout(deco, 60); setTimeout(deco, 400); });
  document.addEventListener("click", function () { setTimeout(deco, 80); }, !0);

  window.MPFM = {
    /* Song previews (chat.js MPPreview) borrow the media session; this hands it back to FM. */
    mediaReset: function () {
      msKey = "";
      msHandlers();
      media(calc());
    },
    yieldBar: function () { closeMorph(true); },
    open: function () { openSheet("now"); },
    mount: mount,
    isLive: live,
    menuStatus:menuStatus, updateMenuStatus:menuPill,
    setMe: function (u) { me = u || null; loadReactions(); meP = Promise.resolve(me); sheet && renderSheet(); },
    state: function () { return S; },
    /* song previews pause the station while they play */
    listening: function () { return !!on; },
    listen: function (v) { listen(v); },
    /* the nav's fm bar sends reactions too (hold it for the picker) */
    emojis: function () { return EMO.slice(); },
    react: function (e, x, y) { return react(e, x, y); },
    artUrl: artUrl,
    _calc: calc
  };
  function init() { connect(); refresh(); }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
})();
