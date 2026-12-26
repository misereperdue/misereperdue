// Misère Perdue — Service Worker
// Caches the app shell (HTML/CSS/JS/icons) for instant web app launches.
// API calls are never cached — they always go to the network.
// Cache-first for static assets, local launch for the current release, network-first for other pages.

/* P-H1: CACHE derives from a single version constant matching the sw.js ?v= in index.html */
var SW_VERSION = 1468
var CACHE = "mp-shell-v" + SW_VERSION;
// Emoji images (/emoji/<set>/<key>.svg, Twemoji, see js/emoji.js) live in
// their own cache: filled on first use (never precached: ~4,000 files), kept
// across SW updates, and capped so it can't grow without bound. v2 = Twemoji:
// renaming it makes activate delete v1 (the old Apple images) on every client.
var EMOJI_CACHE = "mp-emoji-v2";
var EMOJI_MAX = 800;
var SHELL = [
  "/css/header.css?v=2",
  "/js/glass-hover.js?v=2",
  "/",
  "/webapp.json?v=25",
  "/css/site.css?v=1567",
  "/css/shop-install-guide.css?v=1",
  "/css/shop-ask.css?v=16",
  "/js/shop-ask.js?v=9",
  "/js/theme.js?v=14",
  "/js/rain.js?v=34",
  "/js/emoji.js?v=2",
  "/js/boot-head.js?v=5",
  "/js/beacon.js?v=1",
  "/js/app.js?v=50",
  "/js/pull-refresh.js?v=18",
  "/js/feed.js?v=134",
  "/js/dock.js?v=75",
  "/js/dock-shelves.js?v=8",
  "/js/hq-controls.js?v=22",
  "/css/hq-vendor.css?v=6",
  "/css/hq-controls.css?v=14",
  "/js/skeleton-cascade.js?v=1",
  "/js/swipe-tabs.js?v=28",
  "/js/catalog.js?v=3",
  "/js/cart.js?v=3",
  "/js/pay.js?v=51",
  "/js/shop.js?v=257",
  "/js/social-logos.js?v=3",
  "/js/profile-cards.js?v=117",
  "/js/power-icons.js?v=17",
  "/js/default-avatar.js?v=2",
  "/js/chat-commands.js?v=3",
  "/js/chat.js?v=822",
  "/js/chat-pocket.js?v=43",
  "/css/chat-pocket.css?v=24",
  "/css/chat-keyboard-scroll.css?v=22",
  "/emoji/misere/v61/catalog.json?v=88",
  "/js/dotted-chats.js?v=3",
  "/js/dms.js?v=172",
  "/js/grim-dm.js?v=29",
  "/css/grim-dm.css?v=17",
  "/js/chat-globe-wire.js?v=5",
  "/js/social.js?v=32",
  "/js/menu-tabs.js?v=7",
  "/js/sphere-orb.js?v=10",
  "/js/misery-fm.js?v=47",
  "/js/dashboard-v2.js?v=87",
  "/js/forum3.js?v=1216",
  "/js/ui-glass.js?v=12",
  "/js/ui-icon-fx.js?v=6",
  "/js/ph-icons.js?v=16",
  "/js/forum-mount-patch.js?v=1086",
  "/img/vip-pass-stage-studio.webp",
  "/img/mask-stage-studio.webp",
  "/img/mask-stage-overhead-dark.webp",
  "/img/mask-stage-overhead-light.webp",
  "/img/default-avatar.jpg",
  "/img/default-avatar/beam-1.svg?v=2",
  "/img/default-avatar/beam-2.svg?v=2",
  "/img/default-avatar/beam-3.svg?v=2",
  "/img/default-avatar/beam-4.svg?v=2",
  "/img/default-avatar/beam-5.svg?v=2",
  "/img/default-avatar/beam-6.svg?v=2",
  "/img/default-avatar/beam-7.svg?v=2",
  "/img/default-avatar/beam-8.svg?v=2",
  "/img/default-avatar/beam-9.svg?v=2",
  "/img/default-avatar/beam-10.svg?v=2",
  "/img/default-avatar/beam-11.svg?v=2",
  "/img/default-avatar/beam-12.svg?v=2",
  "/img/app-icon-tint-192.png?v=23",
  "/img/app-icon-tint-512.png?v=23",
  "/img/app-icon-tint-maskable-512.png?v=23",
  "/img/icon-192.png",
  "/img/icon-512.png",
  "/img/splash-1290x2796.png?v=25",   "/img/splash-1179x2556.png?v=25",
  "/img/splash-1170x2532.png?v=25",
  "/img/splash-1284x2778.png?v=25",
  "/img/splash-750x1334.png?v=25",
  "/img/splash-1125x2436.png?v=25",
  "/img/splash-1242x2688.png?v=25",
  "/img/splash-1206x2622.png?v=25",
  "/img/splash-1320x2868.png?v=25",
  "/img/splash-1260x2736.png?v=25",
  "/offline",
  "/info",
  "/js/info.js?v=1",
  "/js/offline.js?v=2",
];
// Offline screen: precached at its clean URL (Pages 308s /offline.html -> /offline,
// and a redirected response cannot answer a navigation).
var OFFLINE_URL = "/offline";
// Pages and unpinned images cached as people browse are capped (oldest go first), so a long-lived
// home screen app can't pile up copies of every page and post it ever opened. The shell is never trimmed.
var DYN_MAX = 120;
function trimDynamic(cache) {
  var keep = {};
  SHELL.concat(OFFLINE_URL).forEach(function (u) { keep[new URL(u, self.location.href).href] = 1; });
  return cache.keys().then(function (keys) {
    var dyn = keys.filter(function (k) { return !keep[k.url]; });
    return Promise.all(dyn.slice(0, Math.max(0, dyn.length - DYN_MAX)).map(function (k) { return cache.delete(k); }));
  }).catch(function () {});
}
function canStore(res) {
  return res.ok && res.status !== 206 && !/(?:^|,)\s*(?:private|no-store)\b/i.test(res.headers.get("Cache-Control") || "");
}
function putDynamic(req, res) {
  return caches.open(CACHE).then(function (cache) {
    return cache.put(req, res).then(function () { return trimDynamic(cache); });
  }).catch(function () {});
}

// Only clean public launch HTML from this release can start the app locally.
// Never replay a redirect, a checkout return, or a signed-in API response.
async function saveLaunch(cache, res) {
  if (!canStore(res) || res.status !== 200 || res.redirected ||
      !/^text\/html\b/i.test(res.headers.get("content-type") || "")) return;
  var match = (await res.clone().text()).match(/"sw\.js"\s*:\s*"\/?sw\.js\?v=(\d+)"/);
  if (match && +match[1] === SW_VERSION) await cache.put("/", res);
  else if (match && +match[1] > SW_VERSION) await cache.delete("/");
}
function pinned(url) {
  return /^\?v=\d+$/.test(url.search) && /^\/(js|css|img|fonts|emoji)\//.test(url.pathname);
}
self.addEventListener("install", function (e) {
  e.waitUntil((async function () {
    var cache = await caches.open(CACHE);
    var old = (await caches.keys()).filter(function (key) {
      return /^mp-shell-v\d+$/.test(key) && key !== CACHE;
    }).pop();
    // Reuse exact immutable pins. Limit install traffic alongside the first page.
    var queue = SHELL.slice();
    async function fill() {
      while (queue.length) {
        var path = queue.shift();
        try {
          var url = new URL(path, self.location.href);
          var hit = old && pinned(url) && await caches.match(path, {cacheName:old});
          if (hit) await cache.put(path, hit);
          else if (path === "/") await saveLaunch(cache, await fetch("/", {cache:"no-cache"}));
          else {
            var res = await fetch(path);
            if (canStore(res) && !res.redirected &&
                (!pinned(url) || !/text\/html/i.test(res.headers.get("content-type") || ""))) await cache.put(path,res);
          }
        } catch (_) { /* A missing asset is retried on demand. */ }
      }
    }
    await Promise.all([fill(),fill(),fill(),fill()]);
    return self.skipWaiting();
  })());
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (/^mp-(shell|emoji)-v\d+$/.test(k) && k !== CACHE && k !== EMOJI_CACHE) return caches.delete(k);
      }));
    }).then(function () {
      // Speed: let the browser start fetching the page while this worker is still booting.
      var np = self.registration.navigationPreload;
      return np ? np.enable().catch(function () {}) : null;
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  // Never cache API, WebSocket, or cross-origin requests
  if (url.pathname.indexOf("/api/") === 0) return;
  if (e.request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;
  // the app's update check reads the live worker file; never answer it from a cache
  if (url.pathname === "/sw.js" || url.pathname === "/np-search") return;
  if (e.request.cache === "no-store" || e.request.headers.has("authorization") || e.request.headers.has("range")) return;

  // Emoji images: the set folder is immutable, so cache-first with no
  // background revalidation (one network fetch per emoji, ever).
  if (url.pathname.indexOf("/emoji/") === 0 && e.request.destination === "image") {
    e.respondWith(
      caches.open(EMOJI_CACHE).then(function (cache) {
        return cache.match(e.request).then(function (hit) {
          if (hit) return hit;
          return fetch(e.request).then(function (res) {
            if (canStore(res)) {
              e.waitUntil(cache.put(e.request, res.clone()).then(function () {
                return cache.keys();
              }).then(function (keys) {
                return Promise.all(keys.slice(0, Math.max(0, keys.length - EMOJI_MAX)).map(function (k) { return cache.delete(k); }));
              }).catch(function () {}));
            }
            return res;
          });
        });
      })
    );
    return;
  }

  // Navigation preload refreshes the shell in parallel. Explicit reloads,
  // callback URLs and other documents always reach the network.
  if (e.request.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith(".html")) {
    // Opening the app with no connection shows the offline screen (per dc),
    // not a stale cached copy of the site.
    var isNav = e.request.mode === "navigate";
    var offline = function () {
      if (isNav) return caches.match(OFFLINE_URL).then(function (o) { return o || caches.match(e.request); });
      return caches.match(e.request);
    };
    if (isNav && self.navigator && self.navigator.onLine === false) { e.respondWith(offline()); return; }
    // Navigation preload: use the response the browser already started fetching, if any.
    var pre = isNav && e.preloadResponse ? Promise.resolve(e.preloadResponse).catch(function () {}) : Promise.resolve();
    var launch = isNav && url.pathname === "/" && !url.search;
    var network = pre.then(function (hit) { return hit || fetch(e.request); });
    if (launch) {
      var local = caches.open(CACHE).then(function (cache) { return cache.match("/"); }).catch(function () {});
      e.waitUntil(network.then(function (res) {
        var copy = res.clone();
        return caches.open(CACHE).then(function (cache) { return saveLaunch(cache, copy); });
      }).catch(function () {}));
      var fallback = network.catch(offline);
      e.respondWith(local.then(function (hit) {
        var age = hit && Date.now() - Date.parse(hit.headers.get("date"));
        return hit && age >= -60000 && age < 86400000 &&
          !/^(reload|no-cache)$/.test(e.request.cache) ? hit : fallback;
      }));
    } else {
      e.respondWith(network.then(function (res) {
        if (canStore(res) && !url.search && url.pathname !== "/") e.waitUntil(putDynamic(e.request, res.clone()));
        return res;
      }).catch(offline));
    }
    return;
  }

  if (url.searchParams.has("v")) {
    e.respondWith(caches.match(e.request, {cacheName:CACHE}).catch(function () {}).then(async function (hit) {
      if (hit) return hit;
      var res = await fetch(e.request);
      if (pinned(url) && canStore(res) && !res.redirected && !/text\/html/i.test(res.headers.get("content-type") || "")) {
        e.waitUntil(putDynamic(e.request, res.clone()));
      }
      return res;
    }));
    return;
  }

  // Static assets: cache first, update in background
  e.respondWith(
    caches.match(e.request).then(function (cached) {
      var network = fetch(e.request).then(function (res) {
        if (canStore(res)) {
          var write = putDynamic(e.request, res.clone());
          if (cached) return write;
          e.waitUntil(write);
        }
        return res;
      }).catch(function () { return cached; });
      if (cached) e.waitUntil(network);
      return cached || network;
    })
  );
});

// ---------- Push notifications ----------
function mpNotifSender(d) {
  if (!d) return null;
  if (d.subtitle) return d.subtitle;
  if (d.title && d.title !== "Misery") return d.title;
  var who = d.from && String(d.from).toLowerCase() !== "misery" ? d.from : "";
  if (!who) return d.type === "milestone" ? "Milestone" : null;
  if (d.type === "whisper" || d.kind === "whisper") return who + " - Whisper";
  if (d.kind === "chat" || (d.type === "reaction" && !d.threadId)) return who + " - 🌍 Chat";
  if (d.type === "follow" || d.type === "gift") return who;
  if (d.threadId || d.type === "reply" || d.type === "mention" || d.type === "like" || d.type === "repost" || d.type === "quote") return who + " - Globe";
  return who;
}
function mpNotifBody(n) {
  if (!n) return "You have a new notification";
  var preview = String(n.preview || "").trim();
  var name = n.name || "";
  if (n.type === "milestone") return n.text || n.preview || "You hit a milestone";
  if (n.type === "mention") {
    if (n.kind === "chat") return preview || "Mentioned you in Chat";
    return preview || (n.threadTitle ? "Mentioned you in \"" + n.threadTitle + "\"" : "Mentioned you on the Globe");
  }
  if (n.type === "reply") return preview || "Replied to you";
  if (n.type === "whisper" || n.kind === "whisper") return preview || "Whispered you";
  if (n.type === "reaction") {
    var emoji = n.emoji || "";
    if (n.kind === "chat" || !n.threadId) return emoji ? "Reacted " + emoji + " to your message" : "Reacted to your message";
    return emoji ? "Reacted " + emoji + " to your post" : "Liked your post";
  }
  if (n.type === "like") return "Liked your post";
  if (n.type === "repost") return "Reposted your post";
  if (n.type === "quote") return preview || "Quoted your post";
  if (n.type === "follow") return "Followed you";
  if (n.type === "gift") {
    if (n.kind === "stars" || n.n != null) return "Gifted you " + (n.n || 0) + (n.n === 1 ? " star" : " stars") + "!";
    return "Gifted you " + (name || "a gift") + "!";
  }
  if (n.type === "purchase") return n.kind === "stars" ? (n.n || 0) + ((n.n === 1) ? " star added" : " stars added") : (name || "Your power") + " is yours";
  if (n.type === "power") return "You got " + (name || "a power") + "!";
  if (n.type === "vip") return "You're VIP now";
  if (n.type === "fm" || n.type === "live" || n.kind === "fm-live") return "misery fm is live";
  if (n.type === "badge") return name ? "You got the " + name + " badge!" : "You got a new badge!";
  if (n.body) return n.body;
  if (preview) return preview;
  if (n.text) return n.text;
  return "You have a new notification";
}
function mpSafeNotificationUrl(raw) {
  try {
    if (typeof raw !== "string" || /[\\\x00-\x1f\x7f]/.test(raw) || !/^(?:\/(?!\/)|https:\/\/)/i.test(raw)) return null;
    var target = new URL(raw, self.location.origin);
    if (target.origin !== self.location.origin || target.pathname.startsWith("//")) return null;
    var dm = target.searchParams.get("dm");
    if (target.searchParams.has("dm")) {
      if (!/^[a-z0-9-]{6,40}$/.test(dm || "")) return null;
      return "/?dm=" + encodeURIComponent(dm) + "#journal";
    }
    return target.pathname + target.search + target.hash;
  } catch (_) { return null; }
}
function mpNotifUrl(n) {
  if (!n) return "/";
  var dm = n.dmThreadId || n.data?.dmThreadId;
  if ((n.type === "dm" || !!n.data?.dmThreadId) && /^[a-z0-9-]{6,40}$/.test(dm || "")) return "/?dm=" + encodeURIComponent(dm) + "#journal";
  var explicit = mpSafeNotificationUrl(n.url || n.navigate || n.notification?.navigate);
  if (explicit) return explicit;
  if ((n.type === "mention" || n.type === "reply" || n.type === "milestone" || n.type === "like" || n.type === "repost" || n.type === "quote" || n.type === "reaction") && /^[a-z0-9-]{1,80}$/i.test(n.threadId || "")) return "/#globe/" + n.threadId;
  return n.type || n.body || n.notification?.body ? "/#journal" : "/";
}
function mpNotificationData(n) {
  var url = mpNotifUrl(n), target = new URL(url, self.location.origin);
  return {url: url, dmThreadId: target.searchParams.get("dm") || null, ts: Number.isSafeInteger(n?.ts) ? n.ts : null};
}
function mpUsefulPayload(data) {
  if (!data || typeof data !== "object") return false;
  var body = data.body || (data.notification && data.notification.body) || "";
  return !!String(body).trim();
}
// No auth token is ever stored in the SW. Bare-push content is fetched via
// endpoint-auth (POST /api/push/latest with the subscription endpoint).
// Push grouping + burst control: each shown notification id is recorded
// so a redelivered/queued push never shows the same notification twice.
// Grouping = one tag per notification (tag "mp-<id>"): notifications
// stack grouped under the app instead of every push replacing the last
// (the old shared tag "mp" collapsed everything to one).
var shownPushIds = new Set();
async function mpDisplayAlert(title, options) {
  options.data.globeChat = / - (?:🌍 )?Chat$| - Whisper$/.test(title) && !/[?&]dm=/.test(options.data.url);
  // New WebKit can navigate natively even when notificationclick is lost.
  // Older browsers ignore this option and use our notificationclick handler.
  options.navigate = new URL(options.data.url, self.location.origin).href;
  await self.registration.showNotification(title, options);
  try {
    const pages = await clients.matchAll({type:"window", includeUncontrolled:true});
    for (const page of pages) if (page.visibilityState === "visible") page.postMessage({type:"mp-alert-shown"});
  } catch (_) {}
}
async function mpShowFromLatest(d) {
  try {
    if ("setAppBadge" in navigator && d && typeof d.unread === "number") {
      if (d.unread > 0) navigator.setAppBadge(d.unread);
      else if ("clearAppBadge" in navigator) navigator.clearAppBadge();
    }
  } catch (e) {}
  var nts = (d && typeof d.ts === "number") ? d.ts : -1;
  if (nts !== -1 && (!nts || Date.now() - nts > 15 * 60 * 1000)) return;
  var body = (d && d.body) || (d && d.type ? mpNotifBody(d) : "");
  if (!String(body).trim()) return;
  var nid = (d && d.id) || "";
  if (nid) {
    if (shownPushIds.has(nid)) return;
    shownPushIds.add(nid);
    if (shownPushIds.size > 200) shownPushIds.delete(shownPushIds.values().next().value);
  }
  var notifOpts = {
    body: body,
    icon: "/img/icon-192.png",
    badge: "/img/icon-192.png",
    data: mpNotificationData(d),
    tag: "mp-" + (nid || ("t" + Date.now()))
  };
  // iOS ignores the subtitle option for web push and always shows
  // "from <app name>" on that line. So the sender goes in the TITLE
  // (first line) — the only line we control besides the body.
  var sender = mpNotifSender(d);
  try {
    await mpDisplayAlert(sender || "Misery", notifOpts);
  } catch (error) {
    if (nid) shownPushIds.delete(nid);
    throw error;
  }
}
function mpFetchLatestAndShow() {
  return self.registration.pushManager.getSubscription().then(function (sub) {
    var ep = (sub && sub.endpoint) || "";
    return fetch("https://api.misereperdue.com/api/push/latest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: ep })
    });
  }).then(function (r) {
    return r.json();
  }).then(mpShowFromLatest).catch(function () {
    // Last resort only: the latest-notification fetch failed.
    return self.registration.showNotification("Misery", {
      body: "You have a new notification",
      icon: "/img/icon-192.png",
      badge: "/img/icon-192.png",
      data: { url: "/" },
      tag: "mp"
    });
  });
}
self.addEventListener("push", function (e) {
  // Bare or empty payload: fetch the latest notification and show it
  // with the sender in the title. Generic copy is only used if that fetch fails.
  var data = null;
  if (e.data) {
    try { data = e.data.json(); } catch (_) { data = null; }
  }
  if (e.notification) {
    // Mutable Declarative Web Push supplies a proposed Notification rather
    // than raw JSON on WebKit. Preserve its target and dismissal metadata.
    var proposed = e.notification, nd = proposed.data;
    if (!nd || !/^[a-z0-9-]{6,40}$/.test(nd.dmThreadId || "")) return;
    data = {type: "dm", dmThreadId: nd.dmThreadId, ts: nd.ts, url: nd.url,
      body: proposed.body, title: proposed.title, tag: proposed.tag};
    if (!mpUsefulPayload(data)) return;
  }
  if (!mpUsefulPayload(data)) {
    e.waitUntil(mpFetchLatestAndShow());
    return;
  }
  try {
    if ("setAppBadge" in navigator) {
      if (typeof data.badge === "number" && data.badge > 0) navigator.setAppBadge(data.badge);
      else if (typeof data.badge === "number" && data.badge === 0 && "clearAppBadge" in navigator) navigator.clearAppBadge();
    }
  } catch (err) {}
  var options = {
    body: String(data.body || (data.notification && data.notification.body) || "").replace(/https:\/\/static\d?\.klipy\.com\/[^\s]+/g, "GIF"),
    icon: "/img/icon-192.png",
    badge: "/img/icon-192.png",
    data: mpNotificationData(data),
    tag: data.tag || (data.notification && data.notification.tag) || "mp"
  };
  // Same title rule as the bare path: sender first, never a blank "Misery" title
  // when the payload named the person.
  var sender = mpNotifSender(data) || (data.notification && data.notification.title && data.notification.title !== "Misery" ? data.notification.title : null);
  e.waitUntil(mpDisplayAlert(sender || "Misery", options));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var data = e.notification.data || {};
  var url = mpSafeNotificationUrl(data.url || data.navigate) ||
    (data.dmThreadId ? mpNotifUrl({type:"dm", dmThreadId:data.dmThreadId}) : "/");
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(async function (list) {
    for (var i = 0; i < list.length; i++) {
      try {
        var client = await list[i].navigate(url);
        if (client) return await client.focus();
      } catch (_) { /* A tab may have closed during navigation. */ }
    }
    if (clients.openWindow) return clients.openWindow(url);
  }));
});
